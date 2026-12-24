/**
 * Mengatur kamera drone dan klip rekamannya: setelan, memasang rekaman, menggeser, memotong, dan menjadikannya key.
 * Menerbangkannya ada di dronePilot.ts.
 */
import { DRONE_LIMITS, DRONE_PRESETS, type DroneTune } from '../sim/drone';
import { carve, joinTake, setupOf, takeAt, takeLast, takeToKeys, tidy, type CameraTake, type DroneSetup } from './cameraTake';
import { evalRawTransformAt } from './cameraEval';
import { rigmoId, type RigmoCamera } from './rigmoFormat';
import type { RigmoSession } from './rigmoSession';
import type { V3 } from './scene';

/** Kebiasaan terbang yang tersimpan di komputer ini, bukan di project. */
export interface FlyingHabits {
  /** Laju film selama merekam. 0.5 = filmnya diputar setengah kecepatan, hasilnya tetap normal. */
  rate: 1 | 0.5 | 0.25;
  /** `game`: stik kiri bergerak, stik kanan melihat. `drone`: kiri naik turun dan berputar, kanan bergerak. */
  stick: 'game' | 'drone';
  /** Kepekaan mouse, 1 = biasa. */
  mouse: number;
  invert: boolean;
}
const STORE = 'rigmo.drone.v1';

export interface FlightState {
  cameraId: string;
  /** `hover`: terbang bebas tanpa merekam. */
  phase: 'hover' | 'countdown' | 'recording';
  /** Frame mulai dan frame terakhir rekamannya. */
  f0: number;
  last: number;
  countdownEndsAt: number;
  /** Klip yang dilanjutkan dari tengahnya. */
  joins: string | null;
}

export class TakeEdit {
  /** Kamera yang sedang diterbangkan. */
  flight: FlightState | null = null;
  /** Angka terbang untuk bar atas: m/s, meter di atas tanah, meter ke subjeknya. */
  readonly readout = { speed: 0, height: 0, away: null as number | null };
  habits: FlyingHabits = { rate: 1, stick: 'game', mouse: 1, invert: false };

  constructor(private readonly session: RigmoSession) {
    try {
      Object.assign(this.habits, JSON.parse(localStorage.getItem(STORE) ?? '{}'));
    } catch {
      // penyimpanan rusak: pakai bawaan
    }
  }

  setHabits(patch: Partial<FlyingHabits>) {
    Object.assign(this.habits, patch);
    try {
      localStorage.setItem(STORE, JSON.stringify(this.habits));
    } catch {
      // kuota penuh
    }
    this.session.notify();
  }

  private camera(id: string): RigmoCamera | undefined {
    return this.session.cameras.find((c) => c.id === id);
  }

  /* ───────── setelan ───────── */

  setup(cam: RigmoCamera): DroneSetup {
    return setupOf(cam.drone, DRONE_PRESETS.normal.tune);
  }

  /** Kamera ini jadi drone, atau kembali jadi kamera biasa. Key dan klipnya tidak disentuh. */
  makeDrone(cameraId: string, on = true) {
    const cam = this.camera(cameraId);
    if (!cam || cam.locked) return;
    this.session.pushUndoSnapshot();
    if (on) cam.drone = this.setup(cam);
    else delete cam.drone;
    this.session.commit();
  }

  /** Snapshot undo urusan pemanggil: slider cukup sekali, saat mulai diseret. */
  set(cameraId: string, patch: Partial<DroneSetup>) {
    const cam = this.camera(cameraId);
    if (!cam || cam.locked) return;
    cam.drone = { ...this.setup(cam), ...patch };
    this.session.commit(false);
  }
  tune(cameraId: string, patch: Partial<DroneTune>) {
    const cam = this.camera(cameraId);
    if (!cam) return;
    const next = { ...this.setup(cam).tune, ...patch };
    for (const k of Object.keys(DRONE_LIMITS) as Array<keyof DroneTune>) next[k] = Math.max(DRONE_LIMITS[k].min, Math.min(DRONE_LIMITS[k].max, next[k]));
    this.set(cameraId, { tune: next });
  }

  /* ───────── klip ───────── */

  find(cameraId: string, takeId: string): CameraTake | undefined {
    return this.camera(cameraId)?.takes?.find((t) => t.id === takeId);
  }
  /** Klip yang dipilih di timeline, atau yang sedang dilewati playhead. */
  current(cam: RigmoCamera): CameraTake | undefined {
    const s = this.session.selectedItem;
    return (s?.kind === 'take' && s.cameraId === cam.id && cam.takes?.find((t) => t.id === s.takeId)) || takeAt(cam, this.session.frame);
  }

  private store(cam: RigmoCamera, takes: CameraTake[]) {
    if (takes.length) cam.takes = takes.sort((a, b) => a.f0 - b.f0);
    else delete cam.takes;
  }

  /**
   * Pasang rekaman baru mulai frame `f0`. Klip lain yang dilewatinya terpotong. `over` = klip yang diterbangkan ulang: mulai
   * dari sini seluruh sisanya diganti. `join` = disambung menjadi satu klip dengan bagian awalnya.
   */
  place(cameraId: string, f0: number, path: number[], id: string, over: string | null = null, join = false): CameraTake | null {
    const cam = this.camera(cameraId), last = f0 + path.length / 6 - 1;
    if (!cam || last - f0 < 2) return null;
    this.session.pushUndoSnapshot();
    const { tune, smooth } = this.setup(cam), old = over ? this.find(cameraId, over) : undefined, newId = () => rigmoId('fly');
    const rest = carve((cam.takes ?? []).filter((t) => t !== old), f0, last, newId);
    const n = Math.max(0, ...(cam.takes ?? []).map((t) => Number(/^Flight (\d+)$/.exec(t.name)?.[1] ?? 0))) + 1;
    if (old && !join) rest.push(...carve([old], f0, Infinity, newId));
    const take: CameraTake = old && join && f0 > old.f0
      ? { ...joinTake(old, f0, path), bank: tune.bank, wind: tune.wind }
      : { id, name: `Flight ${n}`, f0, inF: 0, outF: path.length / 6 - 1, path: path.map(tidy), smooth, bank: tune.bank, wind: tune.wind };
    this.store(cam, [...rest, take]);
    this.session.selectedCameraId = cam.id;
    this.session.selectedItem = { kind: 'take', cameraId: cam.id, takeId: take.id };
    this.session.commit();
    return take;
  }

  /** Snapshot undo urusan pemanggil. */
  update(cameraId: string, takeId: string, patch: Partial<Omit<CameraTake, 'id' | 'path'>>) {
    const t = this.find(cameraId, takeId);
    if (!t || this.camera(cameraId)?.locked) return;
    Object.assign(t, patch);
    for (const k of Object.keys(patch) as Array<keyof typeof patch>) if (patch[k] === undefined) delete t[k];
    this.session.commit(false);
  }

  /** Geser klip, atau tarik ujungnya. Tidak pernah menimpa klip di sebelahnya, dan tidak melebihi rekamannya. */
  move(cameraId: string, takeId: string, next: { f0: number; f1: number }, edge: 'move' | 'start' | 'end') {
    const cam = this.camera(cameraId), t = this.find(cameraId, takeId);
    if (!cam || !t || cam.locked) return;
    const others = (cam.takes ?? []).filter((x) => x !== t), end = takeLast(t), n = t.path.length / 6;
    const from = Math.max(0, ...others.filter((x) => takeLast(x) < t.f0).map((x) => takeLast(x) + 1)), to = Math.min(this.session.project.duration, ...others.filter((x) => x.f0 > end).map((x) => x.f0 - 1));
    if (edge === 'move') t.f0 = Math.max(from, Math.min(to - (t.outF - t.inF), next.f0));
    else if (edge === 'start') {
      const d = Math.max(from - t.f0, -t.inF, Math.min(t.outF - t.inF - 2, next.f0 - t.f0));
      t.f0 += d;
      t.inF += d;
    } else t.outF = Math.max(t.inF + 2, Math.min(n - 1, t.inF + to - t.f0, t.inF + next.f1 - t.f0));
    this.session.commit(false);
  }

  remove(cameraId: string, takeId: string) {
    const cam = this.camera(cameraId);
    if (!cam || cam.locked) return;
    this.session.pushUndoSnapshot();
    this.store(cam, (cam.takes ?? []).filter((t) => t.id !== takeId));
    this.session.selectedItem = null;
    this.session.commit();
  }

  /** Belah klip di playhead. */
  split(cameraId: string, takeId: string, f = this.session.frame) {
    const cam = this.camera(cameraId), t = this.find(cameraId, takeId);
    if (!cam || !t || cam.locked || f <= t.f0 + 1 || f >= takeLast(t) - 1) return;
    this.session.pushUndoSnapshot();
    const right = { ...structuredClone(t), id: rigmoId('fly'), f0: f, inF: t.inF + f - t.f0 };
    t.outF = right.inF - 1;
    this.store(cam, [...(cam.takes ?? []), right]);
    this.session.selectTimelineItem({ kind: 'take', cameraId, takeId: right.id });
    this.session.commit();
  }

  /** Tempel salinan klip di playhead. */
  paste(cameraId: string, from: CameraTake) {
    const cam = this.camera(cameraId), f0 = this.session.frame;
    if (!cam || cam.locked) return;
    const len = Math.min(from.outF - from.inF, this.session.project.duration - f0);
    if (len < 2) return;
    this.session.pushUndoSnapshot();
    const copy = { ...structuredClone(from), id: rigmoId('fly'), f0, outF: from.inF + len };
    this.store(cam, [...carve(cam.takes ?? [], f0, f0 + len, () => rigmoId('fly')), copy]);
    this.session.selectTimelineItem({ kind: 'take', cameraId, takeId: copy.id });
    this.session.commit();
  }

  /** Klip menjadi key Position dan Aim biasa, supaya bisa dibentuk di Graph Editor. */
  toKeys(cameraId: string, takeId: string) {
    const cam = this.camera(cameraId), t = this.find(cameraId, takeId);
    if (!cam || !t || cam.locked) return;
    this.session.pushUndoSnapshot();
    const made = takeToKeys(t, (k) => rigmoId(k === 'position' ? 'cpk' : 'cak')), end = takeLast(t), free = <K extends { frame: number }>(keys: K[]) => keys.filter((k) => k.frame < t.f0 || k.frame > end);
    cam.positionKeys = [...free(cam.positionKeys), ...made.positionKeys].sort((a, b) => a.frame - b.frame);
    if (made.aimKeys.length) {
      // Satu kamera satu cara membidik: key Aim yang sudah ada ikut menjadi rotasi.
      this.session.aimAsRotation(cam);
      cam.aimKeys = [...free(cam.aimKeys), ...made.aimKeys].sort((a, b) => a.frame - b.frame);
      cam.aimMode = 'rotation';
    }
    this.store(cam, (cam.takes ?? []).filter((x) => x !== t));
    this.session.selectedItem = null;
    this.session.setSelectedKeys([...made.positionKeys.map((k) => ({ cameraId, channel: 'position' as const, keyId: k.id })), ...made.aimKeys.map((k) => ({ cameraId, channel: 'aim' as const, keyId: k.id }))]);
    this.session.commit();
  }

  /** Kamera digeser atau diputar dengan tangan di dalam klip: seluruh jalurnya yang ikut, bukan satu frame saja. */
  nudge(cam: RigmoCamera, take: CameraTake, eye: V3 | undefined, rot: V3 | undefined) {
    const now = evalRawTransformAt(cam, this.session.exactFrame), turn = (d: number) => ((((d % 360) + 540) % 360) - 180);
    if (eye) take.offset = eye.map((v, i) => tidy(v - now.eye[i] + (take.offset?.[i] ?? 0))) as V3;
    if (rot) take.turn = [tidy(rot[0] - now.rot[0] + (take.turn?.[0] ?? 0)), tidy(turn(rot[1] - now.rot[1]) + (take.turn?.[1] ?? 0))];
  }

  /** Kunci untuk menyegarkan layar. */
  get uiKey() {
    const f = this.flight;
    return `${f ? `${f.cameraId}${f.phase}${f.f0}` : ''}|${JSON.stringify(this.habits)}`;
  }
}
