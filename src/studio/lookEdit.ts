/** Mengedit look scene aktif: slider, preset, key, dan klip filter. Data dan hitungannya di src/look. */
import type { LookId, LookValues } from '../look/params';
import { lookParam } from '../look/params';
import { evaluateLook, lookKeyAt, lookPreset, setCustomPresets, type LookClip, type LookValue, type SceneLook } from '../look/look';
import type { LookPreset } from '../look/presets';
import { Library } from './library';
import { makeCurve, rigmoId, type CurveSpec } from './rigmoFormat';
import type { RigmoSession } from './rigmoSession';

export type SavedLook = LookPreset & { savedAt: string };

export class LookEdit {
  /** Preset buatan user (folder `looks/`), dipakai bersama semua project. */
  readonly lib = new Library<SavedLook>('looks');
  /** Cahaya asli map yang terbuka. Diisi stage setelah map dimuat. */
  map: Partial<LookValues> = {};

  constructor(private readonly session: RigmoSession) {
    this.refreshPresets();
  }

  refreshPresets() {
    setCustomPresets(this.lib.items);
  }

  /** Look scene ini. Scene yang belum pernah diatur memakai preset bawaan map-nya. */
  get data(): SceneLook {
    return this.session.project.look ?? { preset: this.session.map.look ?? 'map', values: {} };
  }

  private edit(): SceneLook {
    return (this.session.project.look ??= structuredClone(this.data));
  }

  at(frame = this.session.exactFrame): LookValues {
    return evaluateLook(this.data, frame, this.map);
  }

  /** Nilai sebelum digeser: dari preset, atau dari map. */
  original(id: LookId): LookValue {
    return evaluateLook({ preset: this.data.preset, values: {} }, 0, this.map)[id];
  }

  keys(id: LookId) {
    return this.data.keys?.[id] ?? [];
  }

  keyAt(id: LookId, frame = this.session.frame) {
    return this.keys(id).find((k) => k.f === frame);
  }

  isChanged(id: LookId) {
    return id in this.data.values || this.keys(id).length > 0;
  }

  /** Geser slider. Yang sudah punya key ditulis sebagai key di playhead, selain itu berlaku sepanjang scene. */
  set(id: LookId, value: LookValue, undo = true) {
    if (undo) this.session.pushUndoSnapshot();
    const look = this.edit(), p = lookParam[id];
    const v = p.kind === 'number' ? Math.max(p.min, Math.min(p.max, value as number)) : value;
    if (look.keys?.[id]?.length) this.putKey(id, this.session.frame, v);
    else look.values = { ...look.values, [id]: v };
    this.session.commit();
  }

  putKey(id: LookId, frame: number, v: LookValue) {
    const look = this.edit(), keys = [...(look.keys?.[id] ?? [])];
    const old = keys.find((k) => k.f === frame);
    if (old) old.v = v;
    else keys.push({ id: rigmoId('lk'), f: frame, v, curve: makeCurve(lookParam[id].kind === 'number' || lookParam[id].kind === 'color' ? 'cubicInOut' : 'hold') });
    keys.sort((a, b) => a.f - b.f);
    look.keys = { ...look.keys, [id]: keys };
  }

  /** ◆ di samping slider: pasang atau cabut key di playhead. Key terakhir yang dicabut menyisakan nilainya. */
  toggleKey(id: LookId) {
    this.session.pushUndoSnapshot();
    const look = this.edit(), f = this.session.frame, now = this.at(f)[id];
    if (this.keyAt(id, f)) this.dropKeys(id, (k) => k.f === f, now);
    else this.putKey(id, f, look.keys?.[id]?.length ? lookKeyAt(id, look.keys[id]!, f) : now);
    this.session.commit();
  }

  dropKeys(id: LookId, gone: (k: { id: string; f: number }) => boolean, last: LookValue) {
    const look = this.edit(), left = (look.keys?.[id] ?? []).filter((k) => !gone(k));
    const keys = { ...look.keys };
    if (left.length) keys[id] = left;
    else {
      delete keys[id];
      look.values = { ...look.values, [id]: last };
    }
    look.keys = Object.keys(keys).length ? keys : undefined;
  }

  /** Geser key dari posisi awalnya. Key lain yang tertimpa mengalah. */
  moveKeys(start: Array<{ ch: LookId; key: string; f: number; v: LookValue }>, df: number, dv: (id: string) => number = () => 0) {
    const look = this.edit(), dur = this.session.project.duration;
    for (const id of new Set(start.map((s) => s.ch))) {
      const p = lookParam[id], mine = new Map(start.filter((s) => s.ch === id).map((s) => [s.key, s]));
      const moved = (look.keys?.[id] ?? []).filter((k) => mine.has(k.id)).map((k) => {
        const s = mine.get(k.id)!;
        return {
          ...k,
          f: Math.max(0, Math.min(dur, Math.round(s.f + df))),
          v: p.kind === 'number' ? Math.max(p.min, Math.min(p.max, (s.v as number) + dv(id))) : s.v,
        };
      });
      const taken = new Set(moved.map((k) => k.f));
      const rest = (look.keys?.[id] ?? []).filter((k) => !mine.has(k.id) && !taken.has(k.f));
      look.keys = { ...look.keys, [id]: [...rest, ...moved].sort((a, b) => a.f - b.f) };
    }
    this.session.commit();
  }

  setCurve(refs: Array<{ id: LookId; key: string }>, curve: CurveSpec) {
    const look = this.edit();
    for (const { id, key } of refs) look.keys = { ...look.keys, [id]: (look.keys?.[id] ?? []).map((k) => (k.id === key ? { ...k, curve: structuredClone(curve) } : k)) };
    this.session.commit();
  }

  removeKeys(refs: Array<{ id: LookId; key: string }>) {
    for (const id of new Set(refs.map((r) => r.id))) {
      const gone = new Set(refs.filter((r) => r.id === id).map((r) => r.key));
      this.dropKeys(id, (k) => gone.has(k.id), this.at()[id]);
    }
    this.session.commit();
  }

  /** Kembalikan ke nilai preset. */
  reset(id: LookId) {
    this.session.pushUndoSnapshot();
    const look = this.edit(), values = { ...look.values }, keys = { ...look.keys };
    delete values[id];
    delete keys[id];
    look.values = values;
    look.keys = Object.keys(keys).length ? keys : undefined;
    this.session.commit();
  }

  /** Ganti suasana. Slider yang pernah digeser dilepas, key dan klip filter tetap. */
  setPreset(id: string) {
    const p = lookPreset(id);
    if (!p) return;
    this.session.pushUndoSnapshot();
    const look = this.edit();
    if (p.kind === 'filter') look.values = { ...look.values, ...p.values };
    else Object.assign(look, { preset: id, values: {} });
    this.session.commit();
  }

  /** Simpan tampilan di playhead sebagai preset yang bisa dipakai di project mana pun. */
  async savePreset(name: string, about = '') {
    const { preset, values } = this.data;
    const now = this.at(), base = lookPreset(preset)?.values ?? {};
    const own = Object.fromEntries([...new Set([...Object.keys(base), ...Object.keys(values), ...Object.keys(this.data.keys ?? {})])].map((k) => [k, now[k as LookId]]));
    const item: SavedLook = { id: rigmoId('look'), kind: 'suasana', name, about, values: own, savedAt: new Date().toISOString() };
    const saved = this.lib.save(item);
    this.refreshPresets();
    this.setPreset(item.id);
    await saved;
  }

  async deletePreset(id: string) {
    const used = this.data.preset === id;
    if (used) {
      const values = lookPreset(id)!.values;
      this.session.pushUndoSnapshot();
      Object.assign(this.edit(), { preset: this.session.map.look ?? 'map', values: { ...values, ...this.data.values } });
    }
    const gone = this.lib.remove(id);
    this.refreshPresets();
    this.session.commit();
    await gone;
  }

  /* ───────── klip filter di timeline ───────── */

  addClip(preset: string, f0 = this.session.frame, f1 = Math.min(this.session.project.duration, f0 + 72)): LookClip | null {
    const p = lookPreset(preset);
    if (!p || f1 <= f0) return null;
    this.session.pushUndoSnapshot();
    const clip: LookClip = { id: rigmoId('lc'), preset, name: p.name, f0, f1, fadeIn: 6, fadeOut: 6, strength: 1 };
    const look = this.edit();
    look.clips = [...(look.clips ?? []), clip];
    this.session.commit();
    return clip;
  }

  updateClip(id: string, patch: Partial<LookClip>, undo = false) {
    if (undo) this.session.pushUndoSnapshot();
    const c = this.edit().clips?.find((x) => x.id === id);
    if (!c) return;
    Object.assign(c, patch);
    c.f0 = Math.max(0, Math.round(c.f0));
    c.f1 = Math.max(c.f0 + 1, Math.round(c.f1));
    this.session.commit();
  }

  removeClip(id: string) {
    this.session.pushUndoSnapshot();
    const look = this.edit();
    look.clips = look.clips?.filter((c) => c.id !== id);
    if (!look.clips?.length) delete look.clips;
    this.session.commit();
  }
}
