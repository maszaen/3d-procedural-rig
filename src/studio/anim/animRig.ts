/**
 * animRig.ts — Control rig + keyframe animasi buatan USER untuk aktor film (manusia & kuda).
 *
 * Model: setiap aktor punya track berisi channel `<kontrol>.<sumbu>` → daftar key. Nilai channel adalah OFFSET
 * (additive) di atas pose dasar aktor (procedural/sim/film set). Semua channel 0 = pose dasar persis apa adanya,
 * jadi animasi tangan tidak pernah merusak hasil procedural, dan menghapus key = kembali ke procedural.
 */
import { evalCubicBezier, type BezierTuple } from '../curves';
import * as THREE from 'three';
import { DIM } from '../../sim/dims';
import { solveTwoBone } from '../../sim/mathx';
import { copyWorldPose, rebuildDerivedJoints, type WorldPose } from '../../sim/worldPose';
import { YOKE_N } from '../../sim/rig';
import type { PlacedTake, PoseKey, TakeClip } from './takes';
import type { HorseRagLegs } from '../../sim/horseModel';
import { horseAngle, HORSE_LIMITS, LEG_SIDES, type HorseJoints } from '../../sim/horseFK';

/* ═══════════════════════ 1. FORMAT DATA ═══════════════════════ */

export type AnimRigKind = 'human' | 'horse' | 'train';
/** Id track kereta No. 27 di `actorAnim.tracks` (bukan aktor cast). */
export const TRAIN_ID = '__train';
/** Kanal posisi kereta: jarak sepanjang rute (m), nilai ABSOLUT (bukan offset). Tanpa key = ikut jadwal. */
export const TRAIN_CH = 'train.s';
/** Interpolasi dari key ini ke key berikutnya. `auto` = kurva halus auto-clamped (tanpa overshoot).
 *  `easeOut` = mulai cepat lalu melambat masuk ke key berikutnya (cubic out).
 *  `easeInOut` = mulai pelan, akhir pelan (cubic in-out). Ease In murni sengaja tidak disediakan. */
export type AnimInterp = 'auto' | 'linear' | 'step' | 'easeOut' | 'easeInOut' | 'bezier';
export const ANIM_INTERPS: AnimInterp[] = ['auto', 'easeOut', 'easeInOut', 'linear', 'step'];
export const ANIM_INTERP_LABEL: Record<AnimInterp, { label: string; hint: string }> = {
  auto: { label: 'Halus', hint: 'Halus otomatis lewat semua key (tanpa overshoot)' },
  easeOut: { label: 'Ease Out', hint: 'Mulai cepat, melambat masuk ke key berikutnya' },
  easeInOut: { label: 'Ease In-Out', hint: 'Mulai pelan, akhir pelan' },
  linear: { label: 'Linear', hint: 'Kecepatan tetap' },
  step: { label: 'Tahan', hint: 'Diam, lalu lompat di key berikutnya' },
  bezier: { label: 'Bebas', hint: 'kurva yang diatur sendiri di Graph Editor' },
};
/** Fungsi easing 0..1 → 0..1 untuk mode ease. */
export function easeT(mode: 'easeOut' | 'easeInOut', t: number): number {
  if (mode === 'easeOut') return 1 - (1 - t) ** 3;
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

export interface AnimKey {
  f: number;
  v: number;
  i?: AnimInterp;
  /** Kurva bebas ke key berikutnya, untuk `i: 'bezier'` (diatur di Graph Editor). */
  c?: BezierTuple;
  /** key penahan otomatis (batas jangkauan edit lokal) — dihapus otomatis saat key baru dibuat melewatinya */
  pin?: boolean;
}

/** Layer animasi tambahan (additive) di atas layer dasar `ch`. */
export interface AnimLayer {
  id: string;
  name: string;
  ch: Record<string, AnimKey[]>;
  muted?: boolean;
  solo?: boolean;
  /** 0..1 (default 1) */
  weight?: number;
}

/** Sifat layer dasar (`ch`, bernama "Edit"). */
export interface BaseLayerProps {
  name?: string;
  muted?: boolean;
  solo?: boolean;
  weight?: number;
}

export type ContactControl = 'hand_L' | 'hand_R' | 'foot_L' | 'foot_R';
/**
 * Kontak = tangan/kaki dikunci ke titik di DUNIA (mis. kaki menapak, tangan di pagar) atau di KUDA (tangan di tali
 * kekang/pelana) selama [f0, f1], dengan transisi halus `blend` frame di kedua ujung.
 */
export interface AnimContact {
  id: string;
  control: ContactControl;
  f0: number;
  f1: number;
  space: 'world' | 'horse';
  horseId?: string;
  /** titik dunia (space world) atau titik lokal kuda tanpa skala (space horse) */
  p: [number, number, number];
  blend?: number;
}

export interface ActorAnimTrack {
  rig: AnimRigKind;
  /** `<kontrol>.<channel>` → key terurut menurut frame */
  ch: Record<string, AnimKey[]>;
  muted?: boolean;
  /** rekaman procedural yang dipasang (belum di-bake) */
  takes?: PlacedTake[];
  /** pose lengkap hasil bake (lapisan dasar; offset `ch` di atasnya) */
  poseKeys?: PoseKey[];
  /** sifat layer dasar `ch` */
  base?: BaseLayerProps;
  /** layer additive tambahan (urutan = urutan tumpuk) */
  layers?: AnimLayer[];
  /** kontak tangan/kaki (space switching) */
  contacts?: AnimContact[];
  /**
   * Track kereta: apakah key menahan nilainya sebelum key pertama / sesudah key terakhir (default ya).
   * Rekaman kereta pertama menyetel `before: false` agar gerak asli (jadwal / film set) sebelum rekaman tetap utuh.
   */
  keyHold?: { before?: boolean; after?: boolean };
}

export const BASE_LAYER = 'edit';

/** Daftar layer efektif (dasar + tambahan) dengan sifatnya. */
export function layersOf(t: ActorAnimTrack): Array<{ id: string; name: string; ch: Record<string, AnimKey[]>; muted: boolean; solo: boolean; weight: number }> {
  return [
    { id: BASE_LAYER, name: t.base?.name ?? 'Edit', ch: t.ch, muted: !!t.base?.muted, solo: !!t.base?.solo, weight: t.base?.weight ?? 1 },
    ...(t.layers ?? []).map((l) => ({ id: l.id, name: l.name, ch: l.ch, muted: !!l.muted, solo: !!l.solo, weight: l.weight ?? 1 })),
  ];
}

/** Record channel layer `id` (fallback ke dasar). */
export function layerCh(t: ActorAnimTrack, id: string): Record<string, AnimKey[]> {
  if (id === BASE_LAYER) return t.ch;
  return t.layers?.find((l) => l.id === id)?.ch ?? t.ch;
}

/** Bobot efektif layer (0 bila di-mute / tidak termasuk solo). */
export function layerWeight(t: ActorAnimTrack, id: string): number {
  const ls = layersOf(t);
  const anySolo = ls.some((l) => l.solo && !l.muted);
  const l = ls.find((x) => x.id === id) ?? ls[0];
  if (l.muted || (anySolo && !l.solo)) return 0;
  return l.weight;
}

export interface ProjectActorAnim {
  tracks: Record<string, ActorAnimTrack>;
  /** klip take yang dipakai take terpasang di proyek ini (salinan, agar file proyek mandiri) */
  clips?: Record<string, TakeClip>;
}

/* ═══════════════════════ 2. DEFINISI KONTROL ═══════════════════════ */

export type AnimUnit = 'm' | 'deg';
export interface AnimChannelDef {
  id: string;
  label: string;
  unit: AnimUnit;
  axis?: 'x' | 'y' | 'z';
  /** Batas anatomi sudut sendi akhir (derajat), lihat docs/ux-rebuild/SENDI.md. */
  lim?: [number, number];
  /** Arah cincin gizmo: putaran +1° di sumbu frame = channel bertambah `sign`°. */
  sign?: number;
}
export type AnimControlKind = 'move' | 'rotate' | 'moveRotate';
export interface AnimControlDef {
  id: string;
  label: string;
  kind: AnimControlKind;
  channels: AnimChannelDef[];
}

const T: AnimChannelDef[] = [
  { id: 'tx', label: 'Geser X (kiri/kanan)', unit: 'm', axis: 'x' },
  { id: 'ty', label: 'Geser Y (naik/turun)', unit: 'm', axis: 'y' },
  { id: 'tz', label: 'Geser Z (maju/mundur)', unit: 'm', axis: 'z' },
];
const R: AnimChannelDef[] = [
  { id: 'rx', label: 'Putar X (angguk)', unit: 'deg', axis: 'x' },
  { id: 'ry', label: 'Putar Y (toleh)', unit: 'deg', axis: 'y' },
  { id: 'rz', label: 'Putar Z (miring)', unit: 'deg', axis: 'z' },
];

const jd = (id: string, label: string, axis: 'x' | 'y' | 'z', lim: [number, number], sign = 1): AnimChannelDef => ({ id, label, unit: 'deg', axis, lim, sign });
/** Bahu / paha (sendi peluru): fleksi di sumbu X frame badan, abduksi di Z, rotasi di sepanjang tulang. */
const ballJoint = (side: 1 | -1, flex: [number, number], abd: [number, number], rot: [number, number]): AnimChannelDef[] => [
  jd('rx', 'Fleksi (+) / ekstensi (−)', 'x', flex, -1),
  jd('rz', 'Abduksi (+) / adduksi (−)', 'z', abd, side),
  jd('ry', 'Rotasi internal (+) / eksternal (−)', 'y', rot, -side),
];
export const HUMAN_CONTROLS: AnimControlDef[] = [
  { id: 'root', label: 'Root (seluruh badan)', kind: 'moveRotate', channels: [...T, ...R] },
  { id: 'hips', label: 'Pinggul (kaki tetap)', kind: 'move', channels: T },
  {
    id: 'chest',
    label: 'Tulang belakang',
    kind: 'rotate',
    channels: [jd('rx', 'Fleksi / bungkuk (+) / ekstensi (−)', 'x', [-30, 80]), jd('ry', 'Rotasi kiri (+) / kanan (−)', 'y', [-45, 45]), jd('rz', 'Lateral kanan (+) / kiri (−)', 'z', [-35, 35])],
  },
  {
    id: 'head',
    label: 'Kepala & leher',
    kind: 'rotate',
    channels: [jd('rx', 'Fleksi / tunduk (+) / ekstensi (−)', 'x', [-60, 50]), jd('ry', 'Rotasi kiri (+) / kanan (−)', 'y', [-80, 80]), jd('rz', 'Lateral kanan (+) / kiri (−)', 'z', [-45, 45])],
  },
  { id: 'shoulder_L', label: 'Bahu Kiri', kind: 'rotate', channels: ballJoint(1, [-60, 180], [-45, 90], [-90, 70]) },
  { id: 'shoulder_R', label: 'Bahu Kanan', kind: 'rotate', channels: ballJoint(-1, [-60, 180], [-45, 90], [-90, 70]) },
  { id: 'elbow_L', label: 'Siku Kiri', kind: 'rotate', channels: [jd('rx', 'Fleksi', 'x', [0, 150])] },
  { id: 'elbow_R', label: 'Siku Kanan', kind: 'rotate', channels: [jd('rx', 'Fleksi', 'x', [0, 150])] },
  { id: 'thigh_L', label: 'Paha Kiri (sendi pinggul)', kind: 'rotate', channels: ballJoint(1, [-30, 120], [-30, 45], [-45, 45]) },
  { id: 'thigh_R', label: 'Paha Kanan (sendi pinggul)', kind: 'rotate', channels: ballJoint(-1, [-30, 120], [-30, 45], [-45, 45]) },
  { id: 'knee_L', label: 'Lutut Kiri', kind: 'rotate', channels: [jd('rx', 'Fleksi', 'x', [0, 135])] },
  { id: 'knee_R', label: 'Lutut Kanan', kind: 'rotate', channels: [jd('rx', 'Fleksi', 'x', [0, 135])] },
  {
    id: 'ankle_L',
    label: 'Pergelangan Kaki Kiri',
    kind: 'rotate',
    channels: [jd('rx', 'Dorsofleksi (+) / plantarfleksi (−)', 'x', [-50, 20]), jd('ry', 'Telapak ke dalam (+) / luar (−)', 'y', [-20, 20], -1)],
  },
  {
    id: 'ankle_R',
    label: 'Pergelangan Kaki Kanan',
    kind: 'rotate',
    channels: [jd('rx', 'Dorsofleksi (+) / plantarfleksi (−)', 'x', [-50, 20]), jd('ry', 'Telapak ke dalam (+) / luar (−)', 'y', [-20, 20], 1)],
  },
  { id: 'hand_L', label: 'Tangan Kiri', kind: 'move', channels: [...T, { id: 'sw', label: 'Arah siku', unit: 'deg' }] },
  { id: 'hand_R', label: 'Tangan Kanan', kind: 'move', channels: [...T, { id: 'sw', label: 'Arah siku', unit: 'deg' }] },
  {
    id: 'foot_L',
    label: 'Kaki Kiri',
    kind: 'move',
    channels: [...T, { id: 'sw', label: 'Arah lutut', unit: 'deg' }, { id: 'pitch', label: 'Tekuk telapak', unit: 'deg' }],
  },
  {
    id: 'foot_R',
    label: 'Kaki Kanan',
    kind: 'move',
    channels: [...T, { id: 'sw', label: 'Arah lutut', unit: 'deg' }, { id: 'pitch', label: 'Tekuk telapak', unit: 'deg' }],
  },
];

function horseChannel(part: string, axis: 'x' | 'y' | 'z', label: string, sign = 1) {
  const id = 'r' + axis;
  return jd(id, label, axis, HORSE_LIMITS[part + '.' + id], sign);
}
function horseLegControls(s: typeof LEG_SIDES[number]): AnimControlDef[] {
  const front = s[0] === 'F', left = s[1] === 'L';
  const limb = (front ? ' Depan' : ' Belakang') + (left ? ' Kiri' : ' Kanan');
  const top = front ? 'shoulder' : 'hip';
  const mid = front ? 'carpus' : 'hock';
  return [
    { id: top + '_' + s, label: (front ? 'Bahu' : 'Panggul') + limb, kind: 'rotate', channels: [
      horseChannel(top, 'x', 'Ayun maju', -1), horseChannel(top, 'z', 'Buka ke samping', left ? 1 : -1),
    ] },
    { id: mid + '_' + s, label: (front ? 'Karpus' : 'Hock') + limb, kind: 'rotate',
      channels: [horseChannel(mid, 'x', 'Tekuk', front ? 1 : -1)] },
    { id: 'fetlock_' + s, label: 'Fetlock' + limb, kind: 'rotate', channels: [horseChannel('fetlock', 'x', 'Dorsofleksi', -1)] },
    { id: 'hoof_' + s, label: 'Kuku' + limb, kind: 'moveRotate', channels: [...T, horseChannel('hoof', 'x', 'Tekuk kuku', -1)] },
  ];
}
export const HORSE_CONTROLS: AnimControlDef[] = [
  { id: 'root', label: 'Root (seluruh kuda)', kind: 'moveRotate', channels: [...T, { id: 'ry', label: 'Putar Y (arah hadap)', unit: 'deg', axis: 'y' }] },
  {
    id: 'body',
    label: 'Badan',
    kind: 'moveRotate',
    channels: [
      { id: 'ty', label: 'Angkat badan', unit: 'm', axis: 'y' },
      { id: 'rx', label: 'Pitch (mendongak/rear)', unit: 'deg', axis: 'x' },
      { id: 'rz', label: 'Roll (miring)', unit: 'deg', axis: 'z' },
    ],
  },
  { id: 'spine', label: 'Tulang belakang', kind: 'rotate', channels: [horseChannel('spine', 'y', 'Lengkung')] },
  { id: 'neck', label: 'Leher', kind: 'rotate', channels: [
    horseChannel('neck', 'x', 'Turun'), horseChannel('neck', 'y', 'Toleh'), horseChannel('neck', 'z', 'Miring'),
  ] },
  { id: 'head', label: 'Kepala', kind: 'rotate', channels: [
    horseChannel('head', 'x', 'Angguk', -1), horseChannel('head', 'y', 'Toleh'), horseChannel('head', 'z', 'Miring'),
  ] },
  { id: 'ears', label: 'Kedua telinga', kind: 'rotate', channels: [horseChannel('ears', 'x', 'Siaga / rebah')] },
  ...['L', 'R'].map((side): AnimControlDef => ({
    id: 'ear_' + side, label: 'Telinga ' + (side === 'L' ? 'Kiri' : 'Kanan'), kind: 'rotate',
    channels: [horseChannel('ear', 'x', 'Siaga / rebah'), horseChannel('ear', 'y', 'Putar')],
  })),
  { id: 'tail', label: 'Ekor', kind: 'rotate', channels: [horseChannel('tail', 'x', 'Angkat'), horseChannel('tail', 'y', 'Kibas')] },
  ...LEG_SIDES.flatMap(horseLegControls),
];

export const TRAIN_CONTROLS: AnimControlDef[] = [
  { id: 'train', label: 'Kereta di rel', kind: 'move', channels: [{ id: 's', label: 'Jarak di rel', unit: 'm' }] },
];

export function controlsOf(rig: AnimRigKind) {
  return rig === 'human' ? HUMAN_CONTROLS : rig === 'train' ? TRAIN_CONTROLS : HORSE_CONTROLS;
}
export function controlDef(rig: AnimRigKind, id: string) {
  return controlsOf(rig).find((c) => c.id === id);
}
export const chKey = (control: string, channel: string) => `${control}.${channel}`;

/* ═══════════════════════ 3. EVALUASI KURVA ═══════════════════════ */

/** Kemiringan monotone (Fritsch–Carlson) di key `i`: 0 di ujung & di puncak/lembah → tak pernah overshoot. */
function slopeAt(k: AnimKey[], i: number): number {
  if (i <= 0 || i >= k.length - 1) return 0;
  const a = k[i - 1];
  const b = k[i];
  const c = k[i + 1];
  const s0 = (b.v - a.v) / Math.max(1e-6, b.f - a.f);
  const s1 = (c.v - b.v) / Math.max(1e-6, c.f - b.f);
  if (s0 * s1 <= 0) return 0;
  const m = (c.v - a.v) / Math.max(1e-6, c.f - a.f);
  const lim = 3 * Math.min(Math.abs(s0), Math.abs(s1));
  return Math.sign(m) * Math.min(Math.abs(m), lim);
}

export function evalKeys(k: AnimKey[] | undefined, f: number): number {
  if (!k || k.length === 0) return 0;
  if (f <= k[0].f) return k[0].v;
  const n = k.length;
  if (f >= k[n - 1].f) return k[n - 1].v;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (k[mid].f <= f) lo = mid;
    else hi = mid;
  }
  const a = k[lo];
  const b = k[hi];
  const mode = a.i ?? 'auto';
  if (mode === 'step') return a.v;
  const dt = Math.max(1e-6, b.f - a.f);
  const t = (f - a.f) / dt;
  if (mode === 'linear') return a.v + (b.v - a.v) * t;
  if (mode === 'bezier' && a.c) return a.v + (b.v - a.v) * evalCubicBezier(t, a.c);
  if (mode === 'easeOut' || mode === 'easeInOut') return a.v + (b.v - a.v) * easeT(mode, t);
  const m0 = slopeAt(k, lo) * dt;
  const m1 = slopeAt(k, hi) * dt;
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a.v + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b.v + (t3 - t2) * m1;
}

/**
 * Posisi kereta per sampel (rekaman): loncatan ≥ setengah rute antar sampel berurutan bukan gerak, melainkan
 * putaran rute (jadwal memakai jam engine: `s = awal + putaran × panjang rute`) → disambung jadi kurva kontinu.
 */
export function unwrapLaps(vals: number[], L: number): number[] {
  const out = vals.slice();
  let shift = 0;
  for (let i = 1; i < vals.length; i++) {
    const d = vals[i] + shift - out[i - 1];
    if (Math.abs(d) >= L / 2) shift -= Math.round(d / L) * L;
    out[i] = vals[i] + shift;
  }
  return out;
}

/**
 * Key kereta: selisih antar key yang mustahil secara fisik (> `vMax` m/s) tapi hilang bila digeser kelipatan
 * panjang rute = loncatan putaran → key sesudahnya digeser. Mengembalikan null bila tidak ada yang diubah.
 * Tanpa ini, dua key berbeda putaran membuat kereta menempuh beberapa putaran rute (ribuan km/h, muter terus).
 */
export function fixTrainLaps(keys: AnimKey[], L: number, fps: number, vMax = 40): AnimKey[] | null {
  if (keys.length < 2) return null;
  const out = keys.map((k) => ({ ...k }));
  let shift = 0;
  let changed = false;
  for (let i = 1; i < out.length; i++) {
    const dtS = Math.max(1, out[i].f - out[i - 1].f) / fps;
    let v = keys[i].v + shift;
    const d = v - out[i - 1].v;
    if (Math.abs(d) > vMax * dtS + 1) {
      const n = Math.round(d / L);
      if (n !== 0 && Math.abs(d - n * L) < Math.abs(d)) {
        shift -= n * L;
        v = keys[i].v + shift;
      }
    }
    if (v !== keys[i].v) {
      out[i].v = +v.toFixed(3);
      changed = true;
    }
  }
  return changed ? out : null;
}

/**
 * Posisi kereta (m di rel) dari key di frame `f`, dengan aturan tahan hasil rekam di scene (`keyHold`):
 *  • `before === false` dan `f` sebelum key pertama → null (kereta ikut gerak aslinya: jadwal / kurva film set);
 *  • `after === false` dan `f` sesudah key terakhir → null (kembali ke gerak asli);
 *  • `after === true` → kereta meneruskan kecepatan di ujung rekaman (kereta tak bisa berhenti seketika; bila
 *    rekaman diakhiri dalam keadaan berhenti, kecepatan itu ≈ 0 sehingga kereta tetap diam di tempat).
 * Tanpa `keyHold` (key manual): ditahan di key pertama/terakhir (satu key = parkir).
 */
export function trainKeyedS(keys: AnimKey[] | undefined, hold: { before?: boolean; after?: boolean } | undefined, f: number): number | null {
  if (!keys || !keys.length) return null;
  const n = keys.length;
  if (hold?.before === false && f < keys[0].f) return null;
  if (f > keys[n - 1].f) {
    if (hold?.after === false) return null;
    if (hold?.after === true && n >= 2) {
      const a = keys[n - 2];
      const b = keys[n - 1];
      const v = (b.v - evalKeys(keys, b.f - Math.min(1, b.f - a.f))) / Math.min(1, b.f - a.f);
      return b.v + v * (f - b.f);
    }
  }
  return evalKeys(keys, f);
}

/** Nilai semua channel track di frame `f` (+ override pratinjau yang belum di-key). */
export type ChannelValues = Record<string, number>;
export function sampleTrack(track: ActorAnimTrack | undefined, f: number, preview?: ChannelValues): ChannelValues {
  const out: ChannelValues = {};
  if (track && !track.muted) {
    const ls = layersOf(track);
    const anySolo = ls.some((l) => l.solo && !l.muted);
    for (const l of ls) {
      if (l.muted || (anySolo && !l.solo) || l.weight <= 0) continue;
      for (const id in l.ch) out[id] = (out[id] ?? 0) + l.weight * evalKeys(l.ch[id], f);
    }
  }
  if (preview) Object.assign(out, preview);
  return out;
}

/** Nilai satu layer saja di frame `f`. */
export function sampleLayer(track: ActorAnimTrack | undefined, layerId: string, f: number): ChannelValues {
  const out: ChannelValues = {};
  if (!track) return out;
  const ch = layerCh(track, layerId);
  for (const id in ch) out[id] = evalKeys(ch[id], f);
  return out;
}

export function trackHasAnyValue(v: ChannelValues) {
  for (const k in v) if (Math.abs(v[k]) > 1e-7) return true;
  return false;
}

/* ═══════════════════════ 4. PENERAPAN — MANUSIA ═══════════════════════ */

const DEG = Math.PI / 180;
const _qYaw = new THREE.Quaternion();
const _qR = new THREE.Quaternion();
const _qRinv = new THREE.Quaternion();
const _qFrame = new THREE.Quaternion();
const _qChest = new THREE.Quaternion();
const _e = new THREE.Euler();
const _d = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _tgt = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _pv = new THREE.Vector3();
const _UP = new THREE.Vector3(0, 1, 0);

/** Yaw badan dari torsoQ (arah depan +Z diproyeksikan ke lantai). */
export function bodyYawQuat(torsoQ: THREE.Quaternion, out: THREE.Quaternion) {
  _fwd.set(0, 0, 1).applyQuaternion(torsoQ);
  if (_fwd.x * _fwd.x + _fwd.z * _fwd.z < 1e-4) _fwd.set(0, 1, 0).applyQuaternion(torsoQ).negate();
  return out.setFromAxisAngle(_UP, Math.atan2(_fwd.x, _fwd.z));
}

function g(v: ChannelValues, c: string, ch: string) {
  return v[`${c}.${ch}`] ?? 0;
}

/** Rotasi `R` (sudah di ruang dunia) di sekitar `pivot` untuk titik `p`. */
function rotAbout(p: THREE.Vector3, pivot: THREE.Vector3, q: THREE.Quaternion) {
  p.sub(pivot).applyQuaternion(q).add(pivot);
}

function forUpper(wp: WorldPose, fn: (p: THREE.Vector3) => void) {
  fn(wp.neckBase);
  fn(wp.neckTop);
  fn(wp.headC);
  for (let i = 0; i < 2; i++) {
    fn(wp.shoulder[i]);
    fn(wp.elbow[i]);
    fn(wp.hand[i]);
    for (let k = 0; k < YOKE_N; k++) fn(wp.yoke[i][k]);
  }
}
function forLower(wp: WorldPose, fn: (p: THREE.Vector3) => void) {
  for (let i = 0; i < 2; i++) {
    fn(wp.hip[i]);
    fn(wp.knee[i]);
    fn(wp.ankle[i]);
    fn(wp.soleAnkle[i]);
    fn(wp.soleHeel[i]);
    fn(wp.soleToe[i]);
    fn(wp.toe[i]);
    fn(wp.heel[i]);
  }
}

/** Frame acuan kontrol (untuk gizmo & konversi delta dunia → channel). */
export interface HumanFrames {
  /** frame root (yaw badan dasar) */
  root: THREE.Quaternion;
  /** frame badan setelah root (dipakai pinggul & kaki) */
  body: THREE.Quaternion;
  /** frame dada setelah putaran dada (dipakai tangan & kepala) */
  chest: THREE.Quaternion;
  /** frame gizmo per sendi FK (bahu, siku, paha, lutut, pergelangan kaki); sumbu X = sumbu fleksi */
  joint: Record<string, THREE.Quaternion>;
  /** rentang offset yang sah per channel `kontrol.channel` (derajat) agar sudut akhir di dalam batas anatomi */
  range: Record<string, [number, number]>;
  /** sudut sendi akhir per channel yang terukur (derajat) */
  angle: Record<string, number>;
}
export function createHumanFrames(): HumanFrames {
  return { root: new THREE.Quaternion(), body: new THREE.Quaternion(), chest: new THREE.Quaternion(), joint: {}, range: {}, angle: {} };
}

/**
 * Terapkan offset kontrol ke pose dasar → `out`. Panjang tulang tetap eksak (Two-Bone IK), kaki tetap menapak
 * saat pinggul/dada digerakkan (kecuali root yang memang memindahkan seluruh badan).
 */
export function applyHumanAnim(base: WorldPose, v: ChannelValues, out: WorldPose, frames?: HumanFrames): WorldPose {
  copyWorldPose(out, base);
  bodyYawQuat(base.torsoQ, _qYaw);
  if (frames) frames.root.copy(_qYaw);

  // 1) ROOT — seluruh badan (termasuk kaki) diputar di pelvis lalu digeser
  const rx = g(v, 'root', 'rx');
  const ry = g(v, 'root', 'ry');
  const rz = g(v, 'root', 'rz');
  _qFrame.copy(_qYaw);
  if (rx || ry || rz) {
    _qR.setFromEuler(_e.set(rx * DEG, ry * DEG, rz * DEG, 'YXZ'));
    _qR.premultiply(_qYaw).multiply(_qRinv.copy(_qYaw).invert()); // R dunia = yaw · R · yaw⁻¹
    const piv = _pv.copy(out.pelvis);
    forUpper(out, (p) => rotAbout(p, piv, _qR));
    forLower(out, (p) => rotAbout(p, piv, _qR));
    out.torsoQ.premultiply(_qR);
    out.headQ.premultiply(_qR);
    _qFrame.premultiply(_qR);
  }
  _d.set(g(v, 'root', 'tx'), g(v, 'root', 'ty'), g(v, 'root', 'tz'));
  if (_d.lengthSq() > 0) {
    _d.applyQuaternion(_qYaw);
    out.groundY += _d.y;
    out.pelvis.add(_d);
    forUpper(out, (p) => p.add(_d));
    forLower(out, (p) => p.add(_d));
  }
  if (frames) frames.body.copy(_qFrame);

  // 2) PINGGUL — badan atas ikut, telapak tetap di tempat (IK kaki diselesaikan ulang di bawah)
  _d.set(g(v, 'hips', 'tx'), g(v, 'hips', 'ty'), g(v, 'hips', 'tz'));
  const hipsMoved = _d.lengthSq() > 0;
  if (hipsMoved) {
    _d.applyQuaternion(_qFrame);
    out.pelvis.add(_d);
    forUpper(out, (p) => p.add(_d));
    for (let i = 0; i < 2; i++) out.hip[i].add(_d);
  }

  // 3) DADA — badan atas berputar di pelvis (garis pinggul TIDAK ikut berputar)
  _qHip.copy(out.torsoQ);
  const cx = g(v, 'chest', 'rx');
  const cy = g(v, 'chest', 'ry');
  const cz = g(v, 'chest', 'rz');
  const chestRot = !!(cx || cy || cz);
  _qChest.copy(_qFrame);
  if (chestRot) {
    // tulang belakang: panggul = orientasi badan dasar, jadi offset = sudut tulang belakang langsung
    const L = limOf('chest');
    _qR.setFromEuler(_e.set(clampKeep(0, cx, L.rx) * DEG, clampKeep(0, cy, L.ry) * DEG, clampKeep(0, cz, L.rz) * DEG, 'YXZ'));
    _qR.premultiply(_qFrame).multiply(_qRinv.copy(_qFrame).invert());
    forUpper(out, (p) => rotAbout(p, out.pelvis, _qR));
    out.torsoQ.premultiply(_qR);
    out.headQ.premultiply(_qR);
    _qChest.premultiply(_qR);
  }
  if (frames) frames.chest.copy(_qChest);

  // 4) KEPALA
  const hx = g(v, 'head', 'rx');
  const hy = g(v, 'head', 'ry');
  const hz = g(v, 'head', 'rz');
  if (frames || hx || hy || hz) relEuler(out.torsoQ, out.headQ, _eB);
  if (hx || hy || hz) {
    // sudut kepala terhadap badan sebelum & sesudah offset; hasil akhir dibatasi (dasar di luar batas tidak meloncat)
    _qR.setFromEuler(_e.set(hx * DEG, hy * DEG, hz * DEG, 'YXZ'));
    _qR.premultiply(_qChest).multiply(_qRinv.copy(_qChest).invert());
    out.headQ.premultiply(_qR);
    relEuler(out.torsoQ, out.headQ, _eA);
    const L = limOf('head');
    _eA.set(clampKeepRad(_eB.x, _eA.x, L.rx), clampKeepRad(_eB.y, _eA.y, L.ry), clampKeepRad(_eB.z, _eA.z, L.rz), 'YXZ');
    out.headQ.copy(out.torsoQ).multiply(_qR.setFromEuler(_eA));
  }

  rebuildDerivedJoints(out);
  if (chestRot) keepHips(out, _qHip);

  // 5) TANGAN — target IK (ruang dada) + putar arah siku
  for (let i = 0; i < 2; i++) {
    const c = i === 0 ? 'hand_L' : 'hand_R';
    _d.set(g(v, c, 'tx'), g(v, c, 'ty'), g(v, c, 'tz'));
    const sw = g(v, c, 'sw');
    if (_d.lengthSq() === 0 && !sw) continue;
    _tgt.copy(out.hand[i]).add(_d.applyQuaternion(_qChest));
    _mid.addVectors(out.shoulder[i], out.hand[i]).multiplyScalar(0.5);
    _pole.subVectors(out.elbow[i], _mid);
    if (_pole.lengthSq() < 1e-8) _pole.set(i === 0 ? 0.35 : -0.35, -0.75, -0.55).applyQuaternion(out.torsoQ);
    if (sw) {
      _axis.subVectors(_tgt, out.shoulder[i]);
      if (_axis.lengthSq() > 1e-8) _pole.applyAxisAngle(_axis.normalize(), sw * DEG);
    }
    solveTwoBone(out.shoulder[i], _tgt, DIM.upperArm, DIM.foreArm, _pole, out.elbow[i], out.hand[i]);
  }

  // 6) KAKI — target IK (ruang badan), arah lutut, tekuk telapak
  for (let i = 0; i < 2; i++) {
    const c = i === 0 ? 'foot_L' : 'foot_R';
    _d.set(g(v, c, 'tx'), g(v, c, 'ty'), g(v, c, 'tz'));
    const sw = g(v, c, 'sw');
    const pitch = g(v, c, 'pitch');
    const moved = _d.lengthSq() > 0;
    if (!moved && !sw && !pitch && !hipsMoved && !chestRot) continue;
    _fwd.subVectors(out.toe[i], out.ankle[i]);
    _tgt.copy(out.ankle[i]);
    if (moved) _tgt.add(_d.applyQuaternion(_qFrame));
    _mid.addVectors(out.hip[i], out.ankle[i]).multiplyScalar(0.5);
    _pole.subVectors(out.knee[i], _mid);
    if (_pole.lengthSq() < 1e-8) _pole.set(0, 0, 1).applyQuaternion(_qFrame);
    if (sw) {
      _axis.subVectors(_tgt, out.hip[i]);
      if (_axis.lengthSq() > 1e-8) _pole.applyAxisAngle(_axis.normalize(), sw * DEG);
    }
    solveTwoBone(out.hip[i], _tgt, DIM.thigh, DIM.shin, _pole, out.knee[i], out.ankle[i]);
    if (_fwd.lengthSq() < 1e-8) _fwd.set(0, 0, 1).applyQuaternion(_qFrame);
    if (pitch) {
      _right.crossVectors(_UP, _fwd);
      if (_right.lengthSq() > 1e-8) _fwd.applyAxisAngle(_right.normalize(), -pitch * DEG);
    }
    out.toe[i].copy(out.ankle[i]).add(_fwd);
  }

  // 7) SENDI (FK) — di atas hasil IK: bahu → siku, paha → lutut → pergelangan kaki, dengan batas anatomi
  applyJointFK(out, v, frames);
  if (frames) {
    relEuler(out.torsoQ, out.headQ, _eA);
    for (const axis of ['x', 'y', 'z'] as const) {
      const ch = 'r' + axis;
      setRange(frames, 'chest.' + ch, 0, limOf('chest')[ch], false);
      frames.angle['chest.' + ch] = clampKeep(0, g(v, 'chest', ch), limOf('chest')[ch]);
      setRange(frames, 'head.' + ch, _eB[axis] / DEG, limOf('head')[ch], true);
      frames.angle['head.' + ch] = _eA[axis] / DEG;
    }
  }

  rebuildDerivedJoints(out);
  if (chestRot) keepHips(out, _qHip);
  return out;
}

/* ───────── FK sendi & batas anatomi ───────── */

const _eB = new THREE.Euler();
const _eA = new THREE.Euler();
const _qT = new THREE.Quaternion();
const _qTi = new THREE.Quaternion();
const _qS = new THREE.Quaternion();
const _ja = new THREE.Vector3();
const _jb = new THREE.Vector3();
const _jc = new THREE.Vector3();
const _jn = new THREE.Vector3();
const _jm = new THREE.Matrix4();
const limCache = new Map<string, Record<string, [number, number]>>();
/** Batas anatomi per channel kontrol manusia (derajat). */
function limOf(control: string): Record<string, [number, number]> {
  let m = limCache.get(control);
  if (!m) {
    m = {};
    for (const c of HUMAN_CONTROLS.find((d) => d.id === control)?.channels ?? []) if (c.lim) m[c.id] = c.lim;
    limCache.set(control, m);
  }
  return m;
}
/** `want` dibatasi ke [lo, hi], diperlebar sampai nilai dasar `base` (pose dasar di luar batas tidak meloncat). */
function clampKeep(base: number, want: number, lim?: [number, number]) {
  if (!lim) return want;
  return Math.max(Math.min(lim[0], base), Math.min(Math.max(lim[1], base), want));
}
const clampKeepRad = (base: number, want: number, lim?: [number, number]) =>
  lim ? clampKeep(base / DEG, want / DEG, lim) * DEG : want;
/** Euler YXZ orientasi `q` relatif terhadap `parent` (X = angguk, Y = toleh, Z = miring). */
function relEuler(parent: THREE.Quaternion, q: THREE.Quaternion, out: THREE.Euler) {
  return out.setFromQuaternion(_qS.copy(parent).invert().multiply(q), 'YXZ');
}
/** Sudut fleksi & abduksi arah tulang `uL` (ruang lokal badan, netral = (0,-1,0)), derajat. */
function swingAngles(uL: THREE.Vector3, side: number): [number, number] {
  return [Math.atan2(uL.z, -uL.y) / DEG, Math.atan2(side * uL.x, Math.hypot(uL.y, uL.z)) / DEG];
}
/** Frame gizmo dengan sumbu X = `x`, Y ≈ `y` (diortogonalkan). */
function frameOf(x: THREE.Vector3, y: THREE.Vector3, out: THREE.Quaternion) {
  _ja.copy(x).normalize();
  _jb.copy(y).addScaledVector(_ja, -y.dot(_ja));
  if (_jb.lengthSq() < 1e-8) _jb.set(0, 1, 0).addScaledVector(_ja, -_ja.y);
  _jb.normalize();
  _jc.crossVectors(_ja, _jb);
  return out.setFromRotationMatrix(_jm.makeBasis(_ja, _jb, _jc));
}
/** Sumbu engsel: tekukan yang sudah ada, atau `u × ref` bila lurus (fleksi menggerakkan segmen ke arah `ref`). */
function hingeAxis(u: THREE.Vector3, f: THREE.Vector3, ref: THREE.Vector3, out: THREE.Vector3) {
  out.crossVectors(u, f);
  if (out.lengthSq() > 1e-6) return out.normalize();
  out.crossVectors(u, ref);
  if (out.lengthSq() < 1e-8) out.set(1, 0, 0);
  return out.normalize();
}
const _rotQ = new THREE.Quaternion();
function rotPts(pivot: THREE.Vector3, q: THREE.Quaternion, ...pts: THREE.Vector3[]) {
  for (const p of pts) p.sub(pivot).applyQuaternion(q).add(pivot);
}
function setRange(fr: HumanFrames | undefined, key: string, base: number, lim: [number, number], absolute: boolean) {
  if (!fr) return;
  fr.range[key] = absolute ? [Math.min(lim[0], base) - base, Math.max(lim[1], base) - base] : [lim[0], lim[1]];
}

/**
 * Putaran sendi FK di atas pose (sesudah IK). Sendi peluru (bahu, paha): offset diterapkan sebagai putaran di
 * frame badan, lalu sudut fleksi / abduksi akhir dibatasi; rotasi internal / eksternal = putar di sepanjang tulang
 * (dibatasi pada offset). Engsel (siku, lutut, pergelangan kaki): sudut tekuk akhir dibatasi.
 */
const FK_PREFIX = /^(shoulder|elbow|thigh|knee|ankle)_[LR]\./;
function applyJointFK(out: WorldPose, v: ChannelValues, fr?: HumanFrames) {
  // tanpa offset sendi & tanpa gizmo yang perlu frame → tidak ada yang dihitung (aktor lain per frame)
  if (!fr) {
    let any = false;
    for (const k in v) if (v[k] && FK_PREFIX.test(k)) any = true;
    if (!any) return;
  } else {
    fr.range = {};
    fr.angle = {};
  }
  const torso = out.torsoQ;
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? 1 : -1;
    const sfx = i === 0 ? '_L' : '_R';
    // lengan: bahu (frame badan atas), siku
    ballFK(out, v, fr, 'shoulder' + sfx, s, torso, out.shoulder[i], out.elbow[i], [out.hand[i]]);
    hingeFK(out, v, fr, 'elbow' + sfx, out.shoulder[i], out.elbow[i], [out.hand[i]], _jn.set(0, 0, 1).applyQuaternion(torso).clone(), torso);
    // tungkai: paha (frame panggul), lutut, pergelangan kaki
    ballFK(out, v, fr, 'thigh' + sfx, s, _qHip, out.hip[i], out.knee[i], [out.ankle[i], out.toe[i]]);
    hingeFK(out, v, fr, 'knee' + sfx, out.hip[i], out.knee[i], [out.ankle[i], out.toe[i]], _jn.set(0, 0, -1).applyQuaternion(_qHip).clone(), _qHip);
    ankleFK(out, v, fr, 'ankle' + sfx, s, i);
  }
}

function ballFK(
  _out: WorldPose,
  v: ChannelValues,
  fr: HumanFrames | undefined,
  c: string,
  side: number,
  parentQ: THREE.Quaternion,
  joint: THREE.Vector3,
  child: THREE.Vector3,
  rest: THREE.Vector3[]
) {
  const fx = g(v, c, 'rx');
  const fz = g(v, c, 'rz');
  const fy = g(v, c, 'ry');
  const L = limOf(c);
  _qTi.copy(parentQ).invert();
  const u0 = _ja.subVectors(child, joint);
  const len = u0.length();
  const uL0 = u0.clone().applyQuaternion(_qTi).normalize();
  const [flex0, abd0] = swingAngles(uL0, side);
  const flex = clampKeep(flex0, flex0 + fx, L.rx);
  const abd = clampKeep(abd0, abd0 + fz, L.rz);
  if (fx || fz) {
    // Batasi sudut sebelum rotasi. atan2 sesudah rotasi bisa melompat dari +180 ke −180.
    // R(akhir) · R(awal)⁻¹ membawa tekukan siku/lutut tanpa mengubah putaran sepanjang tulang.
    _qT.setFromEuler(_e.set(-flex * DEG, 0, side * abd * DEG, 'XYZ'));
    _qT.multiply(_rotQ.setFromEuler(_e.set(-flex0 * DEG, 0, side * abd0 * DEG, 'XYZ')).invert());
    _qS.copy(parentQ).multiply(_qT).multiply(_qTi);
    rotPts(joint, _qS, child, ...rest);
    child.sub(joint).setLength(len).add(joint);
  }
  if (fy) {
    // rotasi internal (+) memutar segmen bawah ke arah tengah badan di sepanjang tulang
    const tw = clampKeep(0, fy, L.ry) * side * DEG;
    _rotQ.setFromAxisAngle(_jn.subVectors(child, joint).normalize(), tw);
    rotPts(joint, _rotQ, ...rest);
  }
  if (fr) {
    fr.angle[c + '.rx'] = flex;
    fr.angle[c + '.rz'] = abd;
    if (L.rx) setRange(fr, c + '.rx', flex0, L.rx, true);
    if (L.rz) setRange(fr, c + '.rz', abd0, L.rz, true);
    if (L.ry) setRange(fr, c + '.ry', 0, L.ry, false);
    (fr.joint[c] ??= new THREE.Quaternion()).copy(parentQ);
  }
}

function hingeFK(
  _out: WorldPose,
  v: ChannelValues,
  fr: HumanFrames | undefined,
  c: string,
  parent: THREE.Vector3,
  joint: THREE.Vector3,
  rest: THREE.Vector3[],
  ref: THREE.Vector3,
  frameQ: THREE.Quaternion
) {
  const d = g(v, c, 'rx');
  const L = limOf(c);
  const u = _ja.subVectors(joint, parent).normalize().clone();
  const f = _jb.subVectors(rest[0], joint).normalize().clone();
  const flex0 = Math.acos(Math.max(-1, Math.min(1, u.dot(f)))) / DEG;
  const n = hingeAxis(u, f, ref.projectOnPlane(u), new THREE.Vector3());
  if (d) {
    const flex = clampKeep(flex0, flex0 + d, L.rx);
    if (flex !== flex0) {
      _rotQ.setFromAxisAngle(n, (flex - flex0) * DEG);
      rotPts(joint, _rotQ, ...rest);
    }
  }
  if (fr) {
    const f1 = _jb.subVectors(rest[0], joint).normalize();
    fr.angle[c + '.rx'] = Math.acos(Math.max(-1, Math.min(1, u.dot(f1)))) / DEG;
    if (L.rx) setRange(fr, c + '.rx', flex0, L.rx, true);
    // frame: X = sumbu engsel, Y = arah tulang atas (ke sendi induk)
    frameOf(n, u.clone().negate(), (fr.joint[c] ??= new THREE.Quaternion()));
    void frameQ;
  }
}

function ankleFK(out: WorldPose, v: ChannelValues, fr: HumanFrames | undefined, c: string, side: number, i: number) {
  const dx = g(v, c, 'rx');
  const dy = g(v, c, 'ry');
  const L = limOf(c);
  const ankle = out.ankle[i];
  const toe = out.toe[i];
  const up = _jc.subVectors(out.knee[i], ankle).normalize().clone();
  const ft = _ja.subVectors(toe, ankle).clone();
  const len = ft.length();
  const ftN = ft.clone().normalize();
  const dorsi0 = 90 - Math.acos(Math.max(-1, Math.min(1, ftN.dot(up)))) / DEG;
  const n = hingeAxis(ftN, up, new THREE.Vector3(0, 1, 0), new THREE.Vector3());
  if (dx) {
    const dorsi = clampKeep(dorsi0, dorsi0 + dx, L.rx);
    if (dorsi !== dorsi0) {
      _rotQ.setFromAxisAngle(n, (dorsi - dorsi0) * DEG);
      rotPts(ankle, _rotQ, toe);
    }
  }
  if (dy) {
    // telapak ke dalam (+): ujung kaki berputar ke arah tengah badan di sumbu tulang kering
    _rotQ.setFromAxisAngle(up, -side * clampKeep(0, dy, L.ry) * DEG);
    rotPts(ankle, _rotQ, toe);
  }
  toe.sub(ankle).setLength(len).add(ankle);
  if (fr) {
    const f1 = _jb.subVectors(toe, ankle).normalize();
    fr.angle[c + '.rx'] = 90 - Math.acos(Math.max(-1, Math.min(1, f1.dot(up)))) / DEG;
    if (L.rx) setRange(fr, c + '.rx', dorsi0, L.rx, true);
    if (L.ry) setRange(fr, c + '.ry', 0, L.ry, false);
    frameOf(hingeAxis(f1, up, new THREE.Vector3(0, 1, 0), new THREE.Vector3()), up, (fr.joint[c] ??= new THREE.Quaternion()));
  }
}

const _qHip = new THREE.Quaternion();
function keepHips(wp: WorldPose, q: THREE.Quaternion) {
  for (let i = 0; i < 2; i++) wp.hip[i].set(i === 0 ? DIM.hipHalf : -DIM.hipHalf, 0, 0).applyQuaternion(q).add(wp.pelvis);
}

/** Selesaikan ulang IK satu tungkai/lengan ke target baru (arah tekuk dipertahankan). */
export function reachLimb(wp: WorldPose, control: ContactControl, target: THREE.Vector3) {
  const i = control.endsWith('_L') ? 0 : 1;
  if (control.startsWith('hand')) {
    _mid.addVectors(wp.shoulder[i], wp.hand[i]).multiplyScalar(0.5);
    _pole.subVectors(wp.elbow[i], _mid);
    if (_pole.lengthSq() < 1e-8) _pole.set(i === 0 ? 0.35 : -0.35, -0.75, -0.55).applyQuaternion(wp.torsoQ);
    solveTwoBone(wp.shoulder[i], target, DIM.upperArm, DIM.foreArm, _pole, wp.elbow[i], wp.hand[i]);
  } else {
    _fwd.subVectors(wp.toe[i], wp.ankle[i]);
    _mid.addVectors(wp.hip[i], wp.ankle[i]).multiplyScalar(0.5);
    _pole.subVectors(wp.knee[i], _mid);
    if (_pole.lengthSq() < 1e-8) _pole.set(0, 0, 1).applyQuaternion(wp.torsoQ);
    solveTwoBone(wp.hip[i], target, DIM.thigh, DIM.shin, _pole, wp.knee[i], wp.ankle[i]);
    wp.toe[i].copy(wp.ankle[i]).add(_fwd);
  }
}

/** Titik efektor kontrol kontak (pergelangan tangan / pergelangan kaki). */
export function effectorOf(wp: WorldPose, control: ContactControl): THREE.Vector3 {
  const i = control.endsWith('_L') ? 0 : 1;
  return control.startsWith('hand') ? wp.hand[i] : wp.ankle[i];
}

/** Posisi dunia pegangan kontrol manusia (untuk gizmo). */
export function humanControlPos(wp: WorldPose, control: string, out: THREE.Vector3) {
  switch (control) {
    case 'root':
      return out.set(wp.pelvis.x, wp.groundY + 0.02, wp.pelvis.z);
    case 'hips':
      return out.copy(wp.pelvis);
    case 'chest':
      return out.copy(wp.neckBase).lerp(wp.pelvis, 0.35);
    case 'head':
      // cincin di leher (tidak menutupi wajah)
      return out.copy(wp.neckTop).lerp(wp.neckBase, 0.25);
    case 'hand_L':
      return out.copy(wp.hand[0]);
    case 'hand_R':
      return out.copy(wp.hand[1]);
    case 'foot_L':
      return out.copy(wp.ankle[0]);
    case 'foot_R':
      return out.copy(wp.ankle[1]);
  }
  const m = /^(shoulder|elbow|thigh|knee|ankle)_([LR])$/.exec(control);
  if (m) {
    const i = m[2] === 'L' ? 0 : 1;
    switch (m[1]) {
      case 'shoulder':
        return out.copy(wp.shoulder[i]);
      case 'elbow':
        return out.copy(wp.elbow[i]);
      case 'thigh':
        // sedikit di bawah sendi pinggul agar tidak menumpuk dengan pegangan Pinggul
        return out.copy(wp.hip[i]).lerp(wp.knee[i], 0.18);
      case 'knee':
        return out.copy(wp.knee[i]);
      case 'ankle':
        // di punggung telapak (pegangan IK kaki ada di pergelangan)
        return out.copy(wp.ankle[i]).lerp(wp.toe[i], 0.45);
    }
  }
  return out.copy(wp.pelvis);
}

/** Frame orientasi gizmo per kontrol manusia. */
export function humanControlFrame(fr: HumanFrames, control: string): THREE.Quaternion {
  if (fr.joint[control]) return fr.joint[control];
  if (control === 'root') return fr.root;
  if (control === 'head' || control === 'hand_L' || control === 'hand_R') return fr.chest;
  if (control === 'chest') return fr.body;
  return fr.body;
}

/* ═══════════════════════ 5. PENERAPAN — KUDA ═══════════════════════ */

/** Bentuk parameter `HorseModel.applyLocomotionWorldIK` yang disentuh animasi. */
export interface HorseIKParams {
  x: number;
  z: number;
  groundY: number;
  heading: number;
  barrelY: number;
  bodyPitchDeg: number;
  bodyRollDeg: number;
  neckPitchDeg: number;
  neckYawDeg: number;
  headPitchDeg: number;
  headYawDeg: number;
  headRollDeg: number;
  earPerkDeg: number;
  tailLiftDeg: number;
  tailSwishDeg: number;
  spineBendDeg?: number;
  joints?: HorseJoints;
  hoovesWorld: ReadonlyArray<{ x: number; y: number; z: number; pitchRad: number }>;
  /** Pose ragdoll terekam (lutut dunia + mode kaki); tidak ada = pose IK biasa. */
  rag?: HorseRagLegs;
  [k: string]: unknown;
}

export const HOOF_IDS = ['hoof_FL', 'hoof_FR', 'hoof_HL', 'hoof_HR'] as const;

/** Salinan parameter kuda dengan offset kontrol. Tidak memutasi `p` (bisa berasal dari cache/sim). */
export function applyHorseAnim<P extends HorseIKParams>(p: P, v: ChannelValues, inspect = false): P {
  const out = { ...p } as P;
  const ry = g(v, 'root', 'ry') * DEG;
  const cs0 = Math.cos(p.heading);
  const sn0 = Math.sin(p.heading);
  const tx = g(v, 'root', 'tx');
  const ty = g(v, 'root', 'ty');
  const tz = g(v, 'root', 'tz');
  // geser root di ruang hadap kuda
  const dx = tx * cs0 + tz * sn0;
  const dz = -tx * sn0 + tz * cs0;
  out.x = p.x + dx;
  out.z = p.z + dz;
  out.groundY = p.groundY + ty;
  out.heading = p.heading + ry;
  out.barrelY = p.barrelY + ty + g(v, 'body', 'ty');
  out.bodyPitchDeg = p.bodyPitchDeg + g(v, 'body', 'rx');
  out.bodyRollDeg = p.bodyRollDeg + g(v, 'body', 'rz');
  delete out.joints;
  if (inspect || trackHasAnyValue(v)) {
    const j: HorseJoints = { offsets: v, range: {}, angle: {} };
    out.joints = j;
    out.spineBendDeg = horseAngle(j, 'spine.ry', p.spineBendDeg ?? 0);
    out.neckPitchDeg = horseAngle(j, 'neck.rx', p.neckPitchDeg);
    out.neckYawDeg = horseAngle(j, 'neck.ry', p.neckYawDeg);
    out.headPitchDeg = horseAngle(j, 'head.rx', p.headPitchDeg);
    out.headYawDeg = horseAngle(j, 'head.ry', p.headYawDeg);
    out.headRollDeg = horseAngle(j, 'head.rz', p.headRollDeg);
    out.earPerkDeg = horseAngle(j, 'ears.rx', p.earPerkDeg);
    out.tailLiftDeg = horseAngle(j, 'tail.rx', p.tailLiftDeg);
    out.tailSwishDeg = horseAngle(j, 'tail.ry', p.tailSwishDeg);
  }
  // kuku: ikut putaran root (di sekitar titik kuda asli) + geser root + offset per kuku (ruang hadap baru)
  const cr = Math.cos(ry);
  const sr = Math.sin(ry);
  const cs1 = Math.cos(out.heading);
  const sn1 = Math.sin(out.heading);
  out.hoovesWorld = p.hoovesWorld.map((h, k) => {
    const rx0 = h.x - p.x;
    const rz0 = h.z - p.z;
    const hx = rx0 * cr + rz0 * sr;
    const hz = -rx0 * sr + rz0 * cr;
    const c = HOOF_IDS[k];
    const ox = g(v, c, 'tx');
    const oz = g(v, c, 'tz');
    return {
      x: out.x + hx + ox * cs1 + oz * sn1,
      y: h.y + ty + g(v, c, 'ty'),
      z: out.z + hz - ox * sn1 + oz * cs1,
      pitchRad: h.pitchRad,
    };
  });
  // lutut ragdoll ikut putaran & geser root (tanpa offset per kuku)
  if (p.rag) {
    out.rag = {
      mode: p.rag.mode,
      mids: p.rag.mids.map((m) => {
        const rx0 = m.x - p.x;
        const rz0 = m.z - p.z;
        return { x: out.x + rx0 * cr + rz0 * sr, y: m.y + ty, z: out.z - rx0 * sr + rz0 * cr };
      }),
    };
  }
  return out;
}

/** Quaternion hadap kuda (frame gizmo root/kuku). */
export function horseHeadingQuat(heading: number, out: THREE.Quaternion) {
  return out.setFromAxisAngle(_UP, heading);
}

/* ═══════════════════════ 6. EDIT KEY ═══════════════════════ */

/** Set/ganti key di frame `f` (dibulatkan) pada channel. Mengembalikan array baru terurut. */
export function upsertKey(keys: AnimKey[] | undefined, f: number, v: number): AnimKey[] {
  const fr = Math.round(f);
  const arr = keys ? keys.slice() : [];
  const i = arr.findIndex((k) => k.f === fr);
  const val = +v.toFixed(5);
  if (i >= 0) arr[i] = { ...arr[i], v: val, pin: undefined };
  else {
    arr.push({ f: fr, v: val });
    arr.sort((a, b) => a.f - b.f);
  }
  return arr;
}

export function framesOfControl(track: ActorAnimTrack | undefined, control: string, ch?: Record<string, AnimKey[]>): number[] {
  if (!track) return [];
  const src = ch ?? track.ch;
  const s = new Set<number>();
  const pre = control + '.';
  for (const id in src) if (id.startsWith(pre)) for (const k of src[id]) s.add(k.f);
  return [...s].sort((a, b) => a - b);
}

export function framesOfTrack(track: ActorAnimTrack | undefined): number[] {
  if (!track) return [];
  const s = new Set<number>();
  for (const l of layersOf(track)) for (const id in l.ch) for (const k of l.ch[id]) s.add(k.f);
  for (const k of track.poseKeys ?? []) s.add(k.f);
  return [...s].sort((a, b) => a - b);
}

/** true bila semua key kontrol di frame ini hanyalah key penahan otomatis (batas edit lokal). */
export function isPinFrame(track: ActorAnimTrack | undefined, control: string | null, f: number, ch?: Record<string, AnimKey[]>): boolean {
  if (!track) return false;
  if (!control && track.poseKeys?.some((k) => k.f === f)) return false;
  let any = false;
  const sets = ch ? [ch] : layersOf(track).map((l) => l.ch);
  for (const src of sets) {
    for (const id in src) {
      if (control && !id.startsWith(control + '.')) continue;
      for (const k of src[id]) {
        if (k.f !== f) continue;
        if (!k.pin) return false;
        any = true;
      }
    }
  }
  return any;
}

/**
 * Edit lokal: sebelum key BARU ditulis di frame `F`, pasang key penahan (pin) di `F±R` dengan nilai kurva lama
 * bila di sisi itu belum ada key nyata — sehingga perubahan hanya memudar di sekitar `F`, bukan menggeser
 * seluruh animasi. Pin yang berada di antara `F` dan key nyata terdekat dibuang (pose-ke-pose tetap mulus).
 */
export function pinAround(arr: AnimKey[], F: number, R: number, maxF: number): AnimKey[] {
  if (R <= 0 || arr.some((k) => k.f === F)) return arr;
  let keys = arr.slice();
  for (const side of [-1, 1] as const) {
    const near = keys.filter((k) => (side < 0 ? k.f < F : k.f > F)).sort((a, b) => (side < 0 ? b.f - a.f : a.f - b.f));
    let real = false;
    for (const k of near) {
      if (!k.pin) {
        real = true;
        break;
      }
      keys = keys.filter((x) => x !== k);
    }
    if (real) continue;
    const pf = F + side * R;
    if (pf < 0 || pf > maxF) continue;
    if (keys.some((k) => k.f === pf)) continue;
    keys.push({ f: pf, v: +evalKeys(arr, pf).toFixed(5), pin: true });
  }
  return keys.sort((a, b) => a.f - b.f);
}


/* ═══════════════════════ 7. FRAME BADAN KUDA (tanpa skala) ═══════════════════════ */

export interface HorseBodyState {
  x: number;
  z: number;
  groundY: number;
  heading: number;
  barrelY: number;
  bodyPitchDeg: number;
  bodyRollDeg: number;
}
export const horseBodyState = (p: HorseBodyState): HorseBodyState => ({
  x: p.x,
  z: p.z,
  groundY: p.groundY,
  heading: p.heading,
  barrelY: p.barrelY,
  bodyPitchDeg: p.bodyPitchDeg,
  bodyRollDeg: p.bodyRollDeg,
});

const _hm1 = new THREE.Matrix4();
const _hm2 = new THREE.Matrix4();
const _he = new THREE.Euler();
/** Matriks dunia badan kuda tanpa skala — sama dengan susunan `group` × `bodyGroup` di HorseModel. */
export function horseBodyMatrix(p: HorseBodyState, out = new THREE.Matrix4()): THREE.Matrix4 {
  out.makeRotationY(p.heading).setPosition(p.x, p.groundY, p.z);
  _hm1.makeRotationFromEuler(_he.set(-p.bodyPitchDeg * DEG, 0, p.bodyRollDeg * DEG, 'YXZ')).setPosition(0, p.barrelY - p.groundY, 0);
  return out.multiply(_hm1);
}

/** Transform kaku yang memindahkan badan kuda dari keadaan `a` ke `b` (dipakai agar penunggang ikut kuda). */
export function horseDelta(a: HorseBodyState, b: HorseBodyState, out = new THREE.Matrix4()): THREE.Matrix4 {
  horseBodyMatrix(b, out);
  return out.multiply(horseBodyMatrix(a, _hm2).invert());
}

const _dq = new THREE.Quaternion();
const _dp = new THREE.Vector3();
const _ds = new THREE.Vector3();
/** Terapkan transform kaku ke seluruh WorldPose (in place). */
export function transformWorldPose(wp: WorldPose, m: THREE.Matrix4) {
  m.decompose(_dp, _dq, _ds);
  const pt = (v: THREE.Vector3) => v.applyMatrix4(m);
  pt(wp.pelvis);
  forUpper(wp, pt);
  forLower(wp, pt);
  wp.torsoQ.premultiply(_dq);
  wp.headQ.premultiply(_dq);
}

/** Apakah pelvis penunggang berada di atas pelana kuda ini? */
export function isRiding(pelvis: THREE.Vector3, h: HorseBodyState): boolean {
  _dp.set(0, 0.3, -0.03).applyMatrix4(horseBodyMatrix(h, _hm2));
  const dxz = Math.hypot(pelvis.x - _dp.x, pelvis.z - _dp.z);
  const dy = pelvis.y - _dp.y;
  return dxz < 0.7 && dy > -0.3 && dy < 0.85;
}

/** Bobot kontak di frame `f`: naik halus `blend` frame sebelum f0, penuh sampai f1, turun halus sesudahnya. */
export function contactWeight(c: AnimContact, f: number): number {
  const b = Math.max(0, c.blend ?? 4);
  if (f >= c.f0 && f <= c.f1) return 1;
  const ss = (x: number) => x * x * (3 - 2 * x);
  if (b > 0 && f < c.f0 && f > c.f0 - b) return ss((f - (c.f0 - b)) / b);
  if (b > 0 && f > c.f1 && f < c.f1 + b) return ss(1 - (f - c.f1) / b);
  return 0;
}

/* ═══════════════════════ 8. MIRROR ═══════════════════════ */

const swapLR = (s: string) => s.replace(/_L$/, '__T').replace(/_R$/, '_L').replace(/__T$/, '_R');
const swapHoof = (s: string) => s.replace(/(_[FH]?)([LR])$/, (_, prefix, side) => prefix + (side === 'L' ? 'R' : 'L'));
const MIRROR_NEG = new Set(['tx', 'ry', 'rz', 'sw']);

/** Cermin kiri↔kanan nilai kontrol (geser X, toleh, miring, arah siku/lutut dibalik; kontrol _L ↔ _R ditukar). */
export function mirrorValues(rig: AnimRigKind, v: ChannelValues): ChannelValues {
  const out: ChannelValues = {};
  for (const id in v) {
    const [ctl, ch] = id.split('.');
    const c2 = rig === 'human' ? swapLR(ctl) : swapHoof(ctl);
    // Abduksi dan rotasi internal sudah memakai tanda relatif sisi masing-masing.
    const relative = /^(shoulder|hip|thigh|ankle)_[FH]?[LR]$/.test(ctl);
    out[`${c2}.${ch}`] = !relative && MIRROR_NEG.has(ch) ? -v[id] : v[id];
  }
  return out;
}

/** Cermin pose manusia packed (42 float) terhadap bidang tengah badannya sendiri. */
export function mirrorPackedHuman(a: number[]): number[] {
  const o = a.slice();
  const px = a[0];
  const pz = a[2];
  const tq = new THREE.Quaternion(a[3], a[4], a[5], a[6]);
  const qy = bodyYawQuat(tq, new THREE.Quaternion());
  const qi = qy.clone().invert();
  const v = new THREE.Vector3();
  const mp = (k: number, dst: number) => {
    v.set(a[k] - px, a[k + 1], a[k + 2] - pz).applyQuaternion(qi);
    v.x = -v.x;
    v.applyQuaternion(qy);
    o[dst] = px + v.x;
    o[dst + 1] = v.y;
    o[dst + 2] = pz + v.z;
  };
  const mq = (k: number) => {
    const q = new THREE.Quaternion(a[k], a[k + 1], a[k + 2], a[k + 3]).premultiply(qi);
    q.set(q.x, -q.y, -q.z, q.w).premultiply(qy);
    o[k] = q.x;
    o[k + 1] = q.y;
    o[k + 2] = q.z;
    o[k + 3] = q.w;
  };
  mp(0, 0);
  mq(3);
  mq(7);
  // pasangan sendi [L, R] mulai indeks 12: knee, ankle, toe, elbow, hand
  for (let j = 0; j < 5; j++) {
    const L = 12 + j * 6;
    const R = L + 3;
    mp(L, R);
    mp(R, L);
  }
  return o;
}
