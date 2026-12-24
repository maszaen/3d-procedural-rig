/**
 * Keadaan timeline: editor mana yang terbuka (Kamera, Gerak, Look), Dope Sheet atau Graph Editor, rentang waktu yang
 * terlihat, dan titik yang dipilih. Pasang, hapus, salin, dan tempel key selalu berlaku di editor yang terlihat.
 */
import { layerCh, TRAIN_ID, type AnimKey } from '../anim/animRig';
import { CAM_CHANNELS, camKeysOf, rigmoId, type AnyCamKey, type CamChannel, type CurveSpec } from '../rigmoFormat';
import type { RigmoSession } from '../rigmoSession';
import type { LookId } from '../../look/params';
import type { LookKey } from '../../look/look';
import type { CameraTake } from '../cameraTake';
import { cameraSource, lookSource, motionSource, setHandles, type ChannelSource, type PointRef } from './channels';
import { TimelineView } from './view';

export type TimelineEditor = 'camera' | 'motion' | 'look';
export type TimelineMode = 'dope' | 'graph';
export const EDITORS: Array<{ id: TimelineEditor; label: string; about: string }> = [
  { id: 'camera', label: 'Camera', about: 'Shots, camera moves, lens, focus and slow motion' },
  { id: 'motion', label: 'Motion', about: 'Animation of people, horses and the train' },
  { id: 'look', label: 'Look', about: 'Light, sky, fog and color filters' },
];
/** Baris tambahan yang bisa disembunyikan lewat menu Tampilan. */
export type RowId = 'speed' | 'story' | 'graphics' | 'sound' | 'dialog';

interface Saved {
  editor: TimelineEditor;
  mode: TimelineMode;
  allCameras: boolean;
  hidden: RowId[];
  magnet: boolean;
  normalize: boolean;
}
const STORE = 'rigmo.max.timeline.v1';

type Clip =
  | { kind: 'camera'; keys: Array<{ channel: CamChannel; df: number; key: AnyCamKey }>; take?: CameraTake }
  | { kind: 'motion'; rig: string; keys: Array<{ ch: string; df: number; key: AnimKey }> }
  | { kind: 'look'; keys: Array<{ id: LookId; df: number; key: LookKey }> };

export class TimelineEdit {
  readonly view = new TimelineView(() => this.session.notify());
  /** Titik terpilih di Graph Editor. */
  points: PointRef[] = [];
  /** Gagang terpilih: milik titik mana, dan ke arah mana (0 = keluar ke kanan, 1 = masuk dari kiri). */
  handle: (PointRef & { side: 0 | 1 }) | null = null;
  /** Key look terpilih di Dope Sheet, dan klip filter terpilih. */
  lookKeys: Array<{ id: LookId; key: string }> = [];
  lookClip: string | null = null;
  private saved: Saved = { editor: 'camera', mode: 'dope', allCameras: false, hidden: [], magnet: true, normalize: true };
  private clip: Clip | null = null;

  constructor(private readonly session: RigmoSession) {
    try {
      Object.assign(this.saved, JSON.parse(localStorage.getItem(STORE) ?? '{}'));
    } catch {
      // penyimpanan rusak: pakai bawaan
    }
  }

  get editor() { return this.saved.editor; }
  get mode() { return this.saved.mode; }
  get allCameras() { return this.saved.allCameras; }
  get magnet() { return this.saved.magnet; }
  get normalize() { return this.saved.normalize; }
  shows(row: RowId) { return !this.saved.hidden.includes(row); }

  /** Untuk snapshot React: berubah bila ada yang tampil berubah. */
  get uiKey() {
    const { view: v, saved: s } = this;
    return `${s.editor}|${s.mode}|${s.allCameras}|${s.hidden}|${s.magnet}|${s.normalize}|${v.f0.toFixed(2)}|${v.f1.toFixed(2)}|${this.points.map((p) => p.ch + p.id)}|${this.handle ? this.handle.ch + this.handle.id + this.handle.side : ''}|${this.lookKeys.map((k) => k.key)}|${this.lookClip}`;
  }

  set(patch: Partial<Omit<Saved, 'hidden'>>) {
    Object.assign(this.saved, patch);
    if (patch.editor || patch.mode) {
      this.points = [];
      this.handle = null;
    }
    this.store();
  }
  toggleRow(row: RowId) {
    const { hidden } = this.saved;
    this.saved.hidden = hidden.includes(row) ? hidden.filter((r) => r !== row) : [...hidden, row];
    this.store();
  }
  open(editor: TimelineEditor, mode: TimelineMode = this.mode) {
    this.set({ editor, mode });
  }
  private store() {
    try {
      localStorage.setItem(STORE, JSON.stringify(this.saved));
    } catch {
      // kuota penuh
    }
    this.session.notify();
  }

  /* ───────── kanal untuk Graph Editor ───────── */

  private memo: { key: string; source: ChannelSource } | null = null;
  source(): ChannelSource {
    const s = this.session, actor = s.animSel?.actorId ?? this.firstActor();
    const key = `${s.editRev}|${s.project.id}|${this.editor}|${s.selectedCamera.id}|${actor}|${s.animControl}|${s.animLayerId}`;
    if (this.memo?.key !== key) {
      const source = this.editor === 'camera' ? cameraSource(s, s.selectedCamera)
        : this.editor === 'look' ? lookSource(s) : motionSource(s, actor ?? '', s.animSel ? s.animControl : null);
      this.memo = { key, source };
    }
    return this.memo.source;
  }
  /** Aktor pertama yang punya animasi, bila belum ada yang dipilih. */
  firstActor(): string | null {
    return Object.keys(this.session.project.actorAnim?.tracks ?? {})[0] ?? null;
  }

  /** Pilih titik di Graph Editor. Inspector dan Dope Sheet ikut memilih key yang sama. */
  pick(refs: PointRef[]) {
    this.points = refs;
    this.handle = null;
    const s = this.session;
    if (this.editor === 'camera') {
      const track = (id: string) => CAM_CHANNELS.filter((c) => camKeysOf(s.selectedCamera, c).some((k) => k.id === id));
      s.setSelectedKeys(refs.flatMap((r) => track(r.id).map((channel) => ({ cameraId: s.selectedCamera.id, channel, keyId: r.id }))));
    } else if (this.editor === 'look') this.lookKeys = refs.map((r) => ({ id: r.ch as LookId, key: r.id }));
    s.notify();
  }

  setCurve(curve: CurveSpec) {
    if (!this.points.length) return;
    this.session.pushUndoSnapshot();
    this.source().setCurve(this.points, curve);
  }

  /* ───────── perintah keyboard ───────── */

  /** I: key di playhead untuk yang sedang dikerjakan. */
  insertKey() {
    const s = this.session;
    if (this.editor === 'camera') return s.insertFullKeyframeOnSelected();
    if (this.editor === 'motion') {
      if (s.animSel) s.keyAnimControl(s.animSel.actorId, s.animControl);
      return;
    }
    const { look } = s, picked = new Set(this.lookKeys.map((k) => k.id));
    const ids = picked.size ? [...picked] : ([...new Set([...Object.keys(look.data.keys ?? {}), ...Object.keys(look.data.values)])] as LookId[]);
    if (!ids.length) return;
    s.pushUndoSnapshot();
    const now = look.at(s.frame);
    for (const id of ids) look.putKey(id, s.frame, now[id]);
    s.commit();
  }

  /** Gagang di kedua sisi titik yang dipilih, dihapus atau dikembalikan. */
  handles(on: boolean, side?: 0 | 1, refs = this.points) {
    this.session.pushUndoSnapshot();
    this.handle = null;
    setHandles(this.source(), refs, on, side);
    this.session.commit(false);
  }

  remove() {
    const s = this.session;
    if (this.mode === 'graph' && this.handle) return this.handles(false, this.handle.side, [this.handle]);
    if (this.mode === 'graph' && this.points.length) {
      const refs = this.points;
      this.points = [];
      s.pushUndoSnapshot();
      this.source().remove(refs);
      return;
    }
    if (this.editor === 'look') {
      if (this.lookClip) {
        s.look.removeClip(this.lookClip);
        this.lookClip = null;
      } else if (this.lookKeys.length) {
        s.pushUndoSnapshot();
        const gone = this.lookKeys;
        this.lookKeys = [];
        s.look.removeKeys(gone);
      }
      return;
    }
    if (this.editor === 'motion') {
      if (s.animSelTake) s.removeSelectedTake();
      else if (s.animSelContact && !s.animSelKeys.length) s.deleteAnimContact(s.animSelContact.actorId, s.animSelContact.contactId);
      else s.deleteAnimKeys();
      return;
    }
    if (s.selectedKeys.length || s.selectedItem) s.deleteSelectedTimelineItem();
  }

  copy() {
    const s = this.session, base = (fs: number[]) => Math.min(...fs);
    if (this.editor === 'camera') {
      const it = s.selectedItem, take = it?.kind === 'take' ? s.drone.find(it.cameraId, it.takeId) : undefined;
      if (take) return void (this.clip = { kind: 'camera', keys: [], take: structuredClone(take) });
      const keys = s.selectedKeys.flatMap((r) => {
        const key = s.findCamKey(r.cameraId, r.channel, r.keyId);
        return key ? [{ channel: r.channel, key: structuredClone(key) }] : [];
      });
      if (!keys.length) return;
      const f = base(keys.map((k) => k.key.frame));
      this.clip = { kind: 'camera', keys: keys.map((k) => ({ ...k, df: k.key.frame - f })) };
    } else if (this.editor === 'look') {
      const keys = this.lookKeys.flatMap((r) => s.look.keys(r.id).filter((k) => k.id === r.key).map((key) => ({ id: r.id, key: structuredClone(key) })));
      if (!keys.length) return;
      const f = base(keys.map((k) => k.key.f));
      this.clip = { kind: 'look', keys: keys.map((k) => ({ ...k, df: k.key.f - f })) };
    } else if (s.animSelKeys.length > 1) {
      const actor = s.animSelKeys[0].actorId, tr = s.animTrack(actor);
      if (!tr) return;
      const ch = layerCh(tr, s.activeLayer(tr));
      const keys = s.animSelKeys.filter((x) => x.actorId === actor).flatMap((x) =>
        Object.keys(ch).filter((id) => !x.control || id.startsWith(`${x.control}.`)).flatMap((id) => ch[id].filter((k) => k.f === x.frame && !k.pin).map((key) => ({ ch: id, key: { ...key } }))));
      if (!keys.length) return;
      const f = base(keys.map((k) => k.key.f));
      this.clip = { kind: 'motion', rig: tr.rig, keys: keys.map((k) => ({ ...k, df: k.key.f - f })) };
    } else if (s.animSel && s.copyAnimPose(s.animSel.actorId)) this.clip = null;
  }

  paste(mirror = false) {
    const s = this.session, { clip } = this, at = s.frame, dur = s.project.duration;
    if (this.editor === 'motion' && (!clip || clip.kind !== 'motion' || mirror)) {
      if (s.animSel) s.pasteAnimPose(s.animSel.actorId, mirror);
      return;
    }
    if (!clip || clip.kind !== this.editor || s.playing) return;
    if (clip.kind === 'camera') {
      const cam = s.selectedCamera;
      if (cam.locked) return;
      if (clip.take) return s.drone.paste(cam.id, clip.take);
      s.pushUndoSnapshot();
      const refs = clip.keys.filter((k) => at + k.df <= dur).map(({ channel, df, key }) => {
        const arr = camKeysOf(cam, channel), next = { ...structuredClone(key), id: rigmoId('key'), frame: at + df };
        const old = arr.findIndex((k) => k.frame === next.frame);
        if (old >= 0) arr.splice(old, 1);
        arr.push(next);
        arr.sort((a, b) => a.frame - b.frame);
        return { cameraId: cam.id, channel, keyId: next.id };
      });
      s.setSelectedKeys(refs);
    } else if (clip.kind === 'look') {
      s.pushUndoSnapshot();
      for (const k of clip.keys) if (at + k.df <= dur) {
        s.look.putKey(k.id, at + k.df, k.key.v);
        s.look.keyAt(k.id, at + k.df)!.curve = structuredClone(k.key.curve);
      }
    } else {
      const actor = s.animSel?.actorId, tr = actor ? s.animTrack(actor) : undefined;
      if (!tr || tr.rig !== clip.rig || actor === TRAIN_ID) return;
      s.pushUndoSnapshot();
      const ch = layerCh(tr, s.activeLayer(tr));
      for (const k of clip.keys) if (at + k.df <= dur) ch[k.ch] = [...(ch[k.ch] ?? []).filter((x) => x.f !== at + k.df), { ...k.key, f: at + k.df }].sort((a, b) => a.f - b.f);
    }
    s.commit();
  }

  selectAll() {
    const s = this.session;
    if (this.mode === 'graph') return this.pick(this.source().channels.flatMap((c) => c.points.map((p) => ({ ch: c.id, id: p.id }))));
    if (this.editor === 'camera') {
      const cam = s.selectedCamera;
      return s.setSelectedKeys(CAM_CHANNELS.flatMap((channel) => camKeysOf(cam, channel).map((k) => ({ cameraId: cam.id, channel, keyId: k.id }))));
    }
    if (this.editor === 'look') {
      this.lookKeys = Object.entries(s.look.data.keys ?? {}).flatMap(([id, ks]) => (ks ?? []).map((k) => ({ id: id as LookId, key: k.id })));
      return s.notify();
    }
    const actor = s.animSel?.actorId, tr = actor ? s.animTrack(actor) : undefined;
    if (!actor || !tr) return;
    const frames = new Set(Object.values(layerCh(tr, s.activeLayer(tr))).flat().map((k) => k.f));
    s.setAnimSelKeys([...frames].map((frame) => ({ actorId: actor, control: null, frame })));
  }

  stepKey(dir: 1 | -1) {
    const s = this.session;
    if (this.editor === 'camera') return s.stepToAdjacentKey(dir);
    if (this.editor === 'motion') return void s.stepAnimKey(dir);
    const { keys = {}, clips = [] } = s.look.data;
    const fs = [...new Set([...Object.values(keys).flatMap((ks) => (ks ?? []).map((k) => k.f)), ...clips.flatMap((c) => [c.f0, c.f1])])].sort((a, b) => a - b);
    const to = dir > 0 ? fs.find((f) => f > s.frame) : fs.reverse().find((f) => f < s.frame);
    if (to !== undefined) s.seek(to);
  }

  /** Esc: lepas pilihan. false = tidak ada yang dipilih. */
  clear(): boolean {
    const s = this.session;
    if (this.handle) {
      this.handle = null;
      s.notify();
      return true;
    }
    if (this.points.length || this.lookKeys.length || this.lookClip) {
      this.points = [];
      this.lookKeys = [];
      this.lookClip = null;
      s.clearSelectedKeys();
      s.notify();
      return true;
    }
    if (s.selectedKeys.length || s.selectedItem) {
      s.selectTimelineItem(null);
      return true;
    }
    if (s.animSelKeys.length) s.setAnimSelKeys([]);
    else if (s.animSelTake) s.selectTake(null);
    else if (s.animControl) s.selectAnimControl(null);
    else if (s.animSel) s.selectAnimActor(null);
    else return false;
    return true;
  }
}
