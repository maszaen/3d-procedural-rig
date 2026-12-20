/**
 * animRig.ts — Control rig + keyframe animasi buatan USER untuk aktor film (manusia & kuda).
 *
 * Model: setiap aktor punya track berisi channel `<kontrol>.<sumbu>` → daftar key. Nilai channel adalah OFFSET
 * (additive) di atas pose dasar aktor (procedural/sim/film set). Semua channel 0 = pose dasar persis apa adanya,
 * jadi animasi tangan tidak pernah merusak hasil procedural, dan menghapus key = kembali ke procedural.
 */
import * as THREE from 'three';
import { DIM } from '../../sim/dims';
import { solveTwoBone } from '../../sim/mathx';
import { copyWorldPose, rebuildDerivedJoints, type WorldPose } from '../../sim/worldPose';
import { YOKE_N } from '../../sim/rig';
import type { PlacedTake, PoseKey, TakeClip } from './takes';
import type { HorseRagLegs } from '../../sim/horseModel';

/* ═══════════════════════ 1. FORMAT DATA ═══════════════════════ */

export type AnimRigKind = 'human' | 'horse' | 'train';
/** Id track kereta No. 27 di `actorAnim.tracks` (bukan aktor cast). */
export const TRAIN_ID = '__train';
/** Kanal posisi kereta: jarak sepanjang rute (m), nilai ABSOLUT (bukan offset). Tanpa key = ikut jadwal. */
export const TRAIN_CH = 'train.s';
/** Interpolasi dari key ini ke key berikutnya. `auto` = kurva halus auto-clamped (tanpa overshoot).
 *  `easeOut` = mulai cepat lalu melambat masuk ke key berikutnya (cubic out).
 *  `easeInOut` = mulai pelan, akhir pelan (cubic in-out). Ease In murni sengaja tidak disediakan. */
export type AnimInterp = 'auto' | 'linear' | 'step' | 'easeOut' | 'easeInOut';
export const ANIM_INTERPS: AnimInterp[] = ['auto', 'easeOut', 'easeInOut', 'linear', 'step'];
export const ANIM_INTERP_LABEL: Record<AnimInterp, { label: string; hint: string }> = {
  auto: { label: 'Halus', hint: 'Halus otomatis lewat semua key (tanpa overshoot)' },
  easeOut: { label: 'Ease Out', hint: 'Mulai cepat, melambat masuk ke key berikutnya' },
  easeInOut: { label: 'Ease In-Out', hint: 'Mulai pelan, akhir pelan' },
  linear: { label: 'Linear', hint: 'Kecepatan tetap' },
  step: { label: 'Tahan', hint: 'Diam, lalu lompat di key berikutnya' },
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
  /** true = sudah diedit user → build ulang dari kode tidak pernah menimpanya. */
  userEdited?: boolean;
  savedAt?: string;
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

export const HUMAN_CONTROLS: AnimControlDef[] = [
  { id: 'root', label: 'Root (seluruh badan)', kind: 'moveRotate', channels: [...T, ...R] },
  { id: 'hips', label: 'Pinggul (kaki tetap)', kind: 'move', channels: T },
  { id: 'chest', label: 'Dada', kind: 'rotate', channels: R },
  { id: 'head', label: 'Kepala', kind: 'rotate', channels: R },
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
  {
    id: 'neck',
    label: 'Leher',
    kind: 'rotate',
    channels: [
      { id: 'rx', label: 'Pitch (turun +)', unit: 'deg', axis: 'x' },
      { id: 'ry', label: 'Toleh', unit: 'deg', axis: 'y' },
    ],
  },
  { id: 'head', label: 'Kepala', kind: 'rotate', channels: R },
  { id: 'ears', label: 'Telinga', kind: 'rotate', channels: [{ id: 'rx', label: 'Siaga (+) / rebah (−)', unit: 'deg', axis: 'x' }] },
  {
    id: 'tail',
    label: 'Ekor',
    kind: 'rotate',
    channels: [
      { id: 'rx', label: 'Angkat', unit: 'deg', axis: 'x' },
      { id: 'ry', label: 'Kibas', unit: 'deg', axis: 'y' },
    ],
  },
  { id: 'hoof_FL', label: 'Kuku Depan Kiri', kind: 'move', channels: T },
  { id: 'hoof_FR', label: 'Kuku Depan Kanan', kind: 'move', channels: T },
  { id: 'hoof_HL', label: 'Kuku Belakang Kiri', kind: 'move', channels: T },
  { id: 'hoof_HR', label: 'Kuku Belakang Kanan', kind: 'move', channels: T },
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
}
export function createHumanFrames(): HumanFrames {
  return { root: new THREE.Quaternion(), body: new THREE.Quaternion(), chest: new THREE.Quaternion() };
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
    _qR.setFromEuler(_e.set(cx * DEG, cy * DEG, cz * DEG, 'YXZ'));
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
  if (hx || hy || hz) {
    _qR.setFromEuler(_e.set(hx * DEG, hy * DEG, hz * DEG, 'YXZ'));
    _qR.premultiply(_qChest).multiply(_qRinv.copy(_qChest).invert());
    out.headQ.premultiply(_qR);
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

  rebuildDerivedJoints(out);
  if (chestRot) keepHips(out, _qHip);
  return out;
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
  return out.copy(wp.pelvis);
}

/** Frame orientasi gizmo per kontrol manusia. */
export function humanControlFrame(fr: HumanFrames, control: string): THREE.Quaternion {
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
  hoovesWorld: ReadonlyArray<{ x: number; y: number; z: number; pitchRad: number }>;
  /** Pose ragdoll terekam (lutut dunia + mode kaki); tidak ada = pose IK biasa. */
  rag?: HorseRagLegs;
  [k: string]: unknown;
}

export const HOOF_IDS = ['hoof_FL', 'hoof_FR', 'hoof_HL', 'hoof_HR'] as const;

/** Salinan parameter kuda dengan offset kontrol. Tidak memutasi `p` (bisa berasal dari cache/sim). */
export function applyHorseAnim<P extends HorseIKParams>(p: P, v: ChannelValues): P {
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
  out.neckPitchDeg = p.neckPitchDeg + g(v, 'neck', 'rx');
  out.neckYawDeg = p.neckYawDeg + g(v, 'neck', 'ry');
  out.headPitchDeg = p.headPitchDeg + g(v, 'head', 'rx');
  out.headYawDeg = p.headYawDeg + g(v, 'head', 'ry');
  out.headRollDeg = p.headRollDeg + g(v, 'head', 'rz');
  out.earPerkDeg = p.earPerkDeg + g(v, 'ears', 'rx');
  out.tailLiftDeg = p.tailLiftDeg + g(v, 'tail', 'rx');
  out.tailSwishDeg = p.tailSwishDeg + g(v, 'tail', 'ry');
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
const swapHoof = (s: string) => s.replace(/^hoof_(F|H)L$/, 'hoof_$1__').replace(/^hoof_(F|H)R$/, 'hoof_$1L').replace(/^hoof_(F|H)__$/, 'hoof_$1R');
const MIRROR_NEG = new Set(['tx', 'ry', 'rz', 'sw']);

/** Cermin kiri↔kanan nilai kontrol (geser X, toleh, miring, arah siku/lutut dibalik; kontrol _L ↔ _R ditukar). */
export function mirrorValues(rig: AnimRigKind, v: ChannelValues): ChannelValues {
  const out: ChannelValues = {};
  for (const id in v) {
    const [ctl, ch] = id.split('.');
    const c2 = rig === 'human' ? swapLR(ctl) : swapHoof(ctl);
    out[`${c2}.${ch}`] = MIRROR_NEG.has(ch) ? -v[id] : v[id];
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
