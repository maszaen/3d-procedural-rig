/**
 * takes.ts — Take (rekaman gerak procedural dari Playtest) → dipasang di timeline aktor → di-Bake jadi pose key.
 *
 *  • Klip take = pose per frame 24 fps: manusia 42 float (WorldPose inti), kuda 34 float (parameter IK model)
 *    + opsional 13 float ragdoll kuda per frame (`horseRag`: mode + 4 lutut dunia) bila kuda sempat ragdoll.
 *  • Take terpasang = potongan klip + frame mulai di film + transform dunia (geser + putar yaw) agar sejajar aktor.
 *  • Bake = take → pose key jarang (reduksi: error interpolasi < toleransi) yang bisa digeser/dihapus di timeline.
 *  • Urutan pose dasar aktor per frame: take terpasang > pose key bake > procedural/film. Offset kontrol (Fase 1) di atasnya.
 */
import * as THREE from 'three';
import { blendWorldPoses, copyWorldPose, createWorldPose, rebuildDerivedJoints, type WorldPose } from '../../sim/worldPose';
import { bodyYawQuat, layersOf, sampleTrack, unwrapLaps, type ActorAnimTrack, type HorseIKParams } from './animRig';
import { ROUTE_LENGTH } from '../../sim/railway';

export const TAKE_FPS = 24;
export const HUMAN_FLOATS = 42;
export const HORSE_FLOATS = 34;
/** Ragdoll kuda per frame: [mode (0 = IK biasa, 1 = ragdoll, 2 = bangkit), 4 × lutut xyz]. */
export const HORSE_RAG_FLOATS = 13;

/* ═══════════════════════ 1. FORMAT ═══════════════════════ */

export interface TakeClip {
  id: string;
  name: string;
  createdAt: string;
  /** jumlah frame (24 fps) */
  n: number;
  /** n × 42 (atau kosong bila manusia tidak tampil saat merekam) */
  human?: number[];
  /** n × 34 (kuda playtest) */
  horse?: number[];
  /** n × 13: pose ragdoll kuda per frame (mode + lutut). Hanya ada bila kuda sempat ragdoll saat merekam. */
  horseRag?: number[];
  /** kuda ditunggangi saat merekam (take manusia+kuda saling terkait) */
  mounted?: boolean;
  /** posisi kereta No. 27 per frame (m sepanjang rute) */
  train?: number[];
  /** kereta dikemudikan manual saat merekam → saat dipasang, gerak kereta ikut jadi key */
  trainDriven?: boolean;
}

export type TakeSummary = Pick<TakeClip, 'id' | 'name' | 'createdAt' | 'n' | 'mounted' | 'trainDriven'> & { hasHuman: boolean; hasHorse: boolean };
export const summarizeTake = (c: TakeClip): TakeSummary => ({
  id: c.id,
  name: c.name,
  createdAt: c.createdAt,
  n: c.n,
  mounted: c.mounted,
  trainDriven: c.trainDriven,
  hasHuman: !!c.human?.length,
  hasHorse: !!c.horse?.length,
});

/** Transform dunia take: putar yaw di sekitar titik asal take (ox, oz) lalu geser. */
export interface TakeXf {
  yaw: number;
  ox: number;
  oz: number;
  dx: number;
  dy: number;
  dz: number;
}
export const IDENTITY_XF: TakeXf = { yaw: 0, ox: 0, oz: 0, dx: 0, dy: 0, dz: 0 };

export interface PlacedTake {
  id: string;
  clip: string;
  name: string;
  part: 'human' | 'horse';
  /** frame film tempat frame klip `inF` diputar */
  f0: number;
  inF: number;
  /** frame klip terakhir (inklusif) */
  outF: number;
  xf: TakeXf;
  /** id bersama untuk pasangan penunggang + kuda (dipindah / di-bake bersama) */
  link?: string;
  /** Frame blend masuk: pose di bawahnya (take lama / procedural) berpindah mulus ke take ini. */
  blendIn?: number;
  /** Frame blend keluar: di ujung take, pose berpindah mulus ke isi sesudahnya (take/pose key/procedural). */
  blendOut?: number;
  /** Sesudah take berakhir, tahan pose frame terakhir sampai take berikutnya mulai (tidak kembali ke gerak lama). */
  hold?: boolean;
  /** Asal take: 'scene' = direkam langsung di scene (Rekam), selain itu dipasang dari pustaka. */
  source?: 'scene' | 'library';
}
export const takeEnd = (t: PlacedTake) => t.f0 + (t.outF - t.inF);

/** Pose key hasil bake: pose lengkap di satu frame (format packed sesuai rig). */
export interface PoseKey {
  f: number;
  p: number[];
  /** 1 = pose ini ditahan sesudah key terakhir (hasil bake take yang menahan pose). */
  h?: 1;
  /**
   * Bobot pose ini terhadap gerak di bawahnya (0..1, default 1). < 1 = hasil bake jendela blend take yang
   * bersambung ke gerak procedural (hanya diketahui saat tampil): pose key dicampur dengan pose di bawahnya.
   */
  w?: number;
}

/* ═══════════════════════ 2. PACK / UNPACK ═══════════════════════ */

const r4 = (n: number) => Math.round(n * 10000) / 10000;

export function packHuman(wp: WorldPose, out: number[] = []): number[] {
  const v = (x: THREE.Vector3) => out.push(r4(x.x), r4(x.y), r4(x.z));
  const q = (x: THREE.Quaternion) => out.push(r4(x.x), r4(x.y), r4(x.z), r4(x.w));
  v(wp.pelvis);
  q(wp.torsoQ);
  q(wp.headQ);
  out.push(r4(wp.groundY));
  for (const a of [wp.knee, wp.ankle, wp.toe, wp.elbow, wp.hand]) {
    v(a[0]);
    v(a[1]);
  }
  return out;
}

export function unpackHuman(a: ArrayLike<number>, o: number, out: WorldPose): WorldPose {
  out.pelvis.set(a[o], a[o + 1], a[o + 2]);
  out.torsoQ.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]).normalize();
  out.headQ.set(a[o + 7], a[o + 8], a[o + 9], a[o + 10]).normalize();
  out.groundY = a[o + 11];
  let k = o + 12;
  for (const arr of [out.knee, out.ankle, out.toe, out.elbow, out.hand]) {
    for (let s = 0; s < 2; s++) {
      arr[s].set(a[k], a[k + 1], a[k + 2]);
      k += 3;
    }
  }
  rebuildDerivedJoints(out);
  return out;
}

const HORSE_SCALARS = [
  'x',
  'z',
  'groundY',
  'heading',
  'barrelY',
  'bodyPitchDeg',
  'bodyRollDeg',
  'neckPitchDeg',
  'neckYawDeg',
  'headPitchDeg',
  'headYawDeg',
  'headRollDeg',
  'earPerkDeg',
  'tailLiftDeg',
  'tailSwishDeg',
  'blink',
  'stirrupSwingRad',
  'spineBendDeg',
] as const;

export function packHorse(p: HorseIKParams, out: number[] = []): number[] {
  for (const k of HORSE_SCALARS) out.push(r4(Number(p[k] ?? 0)));
  for (let i = 0; i < 4; i++) {
    const h = p.hoovesWorld[i] ?? { x: p.x, y: p.groundY, z: p.z, pitchRad: 0 };
    out.push(r4(h.x), r4(h.y), r4(h.z), r4(h.pitchRad));
  }
  return out;
}

/** Bagian ragdoll (13 float) dari parameter kuda: mode + lutut, atau nol bila pose IK biasa. */
export function packHorseRag(p: HorseIKParams, out: number[] = []): number[] {
  const r = p.rag;
  out.push(r ? r.mode : 0);
  for (let i = 0; i < 4; i++) {
    const m = r?.mids[i];
    out.push(m ? r4(m.x) : 0, m ? r4(m.y) : 0, m ? r4(m.z) : 0);
  }
  return out;
}

/** Frame packed kuda di buffer membawa pose ragdoll (float ke-35 = mode > 0). Hanya untuk buffer satu frame. */
const ragMode = (a: ArrayLike<number>, o: number) => (a.length > o + HORSE_FLOATS ? a[o + HORSE_FLOATS] || 0 : 0);

/** Salin satu frame packed kuda (termasuk bagian ragdoll bila ada) ke buffer. */
function copyHorsePacked(src: ArrayLike<number>, dst: number[]) {
  const n = ragMode(src, 0) ? HORSE_FLOATS + HORSE_RAG_FLOATS : HORSE_FLOATS;
  for (let k = 0; k < n; k++) dst[k] = src[k];
  dst.length = n;
}

/** Bangun parameter IK kuda dari data packed, menimpa `base` (field lain tetap). */
export function unpackHorse<P extends HorseIKParams>(a: ArrayLike<number>, o: number, base: P): P {
  const out = { ...base } as Record<string, unknown>;
  HORSE_SCALARS.forEach((k, i) => (out[k] = a[o + i]));
  const hv = [];
  for (let i = 0; i < 4; i++) {
    const b = o + 18 + i * 4;
    hv.push({ x: a[b], y: a[b + 1], z: a[b + 2], pitchRad: a[b + 3] });
  }
  out.hoovesWorld = hv;
  const mode = ragMode(a, o);
  if (mode) {
    const mids = [];
    for (let i = 0; i < 4; i++) {
      const b = o + HORSE_FLOATS + 1 + i * 3;
      mids.push({ x: a[b], y: a[b + 1], z: a[b + 2] });
    }
    out.rag = { mode: mode >= 1.5 ? 2 : 1, mids };
  } else delete out.rag;
  return out as P;
}

/* ═══════════════════════ 3. TRANSFORM & INTERPOLASI PACKED ═══════════════════════ */

const _q = new THREE.Quaternion();
const _qy = new THREE.Quaternion();
const _UP = new THREE.Vector3(0, 1, 0);

/** Terapkan transform dunia ke satu frame packed (in place). */
export function xfHuman(a: number[], o: number, xf: TakeXf) {
  if (!xf.yaw && !xf.dx && !xf.dy && !xf.dz) return;
  const c = Math.cos(xf.yaw);
  const s = Math.sin(xf.yaw);
  const pt = (k: number) => {
    const x = a[k] - xf.ox;
    const z = a[k + 2] - xf.oz;
    a[k] = xf.ox + x * c + z * s + xf.dx;
    a[k + 1] += xf.dy;
    a[k + 2] = xf.oz - x * s + z * c + xf.dz;
  };
  pt(o);
  _qy.setFromAxisAngle(_UP, xf.yaw);
  for (const qo of [o + 3, o + 7]) {
    _q.set(a[qo], a[qo + 1], a[qo + 2], a[qo + 3]).premultiply(_qy);
    a[qo] = _q.x;
    a[qo + 1] = _q.y;
    a[qo + 2] = _q.z;
    a[qo + 3] = _q.w;
  }
  a[o + 11] += xf.dy;
  for (let k = o + 12; k < o + HUMAN_FLOATS; k += 3) pt(k);
}

/** Move dan Rekam sudah menangkap posisi dunia. Kembalikan ke ruang sebelum Root agar saat diputar
 * offset layer tidak dijumlahkan dua kali. Key asli tetap bisa diedit dan blend memakai ruang yang sama. */
export function rebaseHumanRoot(samples: number[], track: ActorAnimTrack, f0: number) {
  if (!layersOf(track).some((l) => Object.keys(l.ch).some((id) => id.startsWith('root.')))) return;
  const yawQ = new THREE.Quaternion();
  const delta = new THREE.Vector3();
  for (let i = 0; i < samples.length; i += HUMAN_FLOATS) {
    const v = sampleTrack(track, f0 + i / HUMAN_FLOATS);
    const yaw = -(v['root.ry'] ?? 0) * Math.PI / 180;
    delta.set(v['root.tx'] ?? 0, v['root.ty'] ?? 0, v['root.tz'] ?? 0);
    if (!yaw && !delta.lengthSq()) continue;
    xfHuman(samples, i, { ...IDENTITY_XF, yaw, ox: samples[i], oz: samples[i + 2] });
    yawQ.fromArray(samples, i + 3).normalize();
    delta.applyQuaternion(bodyYawQuat(yawQ, yawQ));
    xfHuman(samples, i, { ...IDENTITY_XF, dx: -delta.x, dy: -delta.y, dz: -delta.z });
  }
}

/** Undo Root kuda dalam ruang lokal. Pelana dan penunggang harus tetap pada transform yang sama. */
export function rebaseHorseRoot(clip: TakeClip, track: ActorAnimTrack, f0: number) {
  if (!clip.horse || !layersOf(track).some((l) => Object.keys(l.ch).some((id) => id.startsWith('root.')))) return;
  for (let i = 0; i < clip.n; i++) {
    const v = sampleTrack(track, f0 + i);
    const yaw = -(v['root.ry'] ?? 0) * Math.PI / 180;
    const tx = v['root.tx'] ?? 0, tz = v['root.tz'] ?? 0, dy = -(v['root.ty'] ?? 0);
    if (!yaw && !tx && !tz && !dy) continue;
    const o = i * HORSE_FLOATS;
    const r = i * HORSE_RAG_FLOATS;
    // xfHorse menerima satu frame, dengan data ragdoll opsional di belakangnya.
    const p = clip.horse.slice(o, o + HORSE_FLOATS);
    if (clip.horseRag) p.push(...clip.horseRag.slice(r, r + HORSE_RAG_FLOATS));
    const c = Math.cos(p[3] + yaw), s = Math.sin(p[3] + yaw);
    const xf = { yaw, ox: p[0], oz: p[1], dx: -tx * c - tz * s, dy, dz: tx * s - tz * c };
    xfHorse(p, 0, xf);
    for (let j = 0; j < HORSE_FLOATS; j++) clip.horse[o + j] = p[j];
    if (clip.horseRag) for (let j = 0; j < HORSE_RAG_FLOATS; j++) clip.horseRag[r + j] = p[HORSE_FLOATS + j];
    if (clip.human && clip.mounted) xfHuman(clip.human, i * HUMAN_FLOATS, xf);
  }
}

export function xfHorse(a: number[], o: number, xf: TakeXf) {
  if (!xf.yaw && !xf.dx && !xf.dy && !xf.dz) return;
  const c = Math.cos(xf.yaw);
  const s = Math.sin(xf.yaw);
  const pt = (kx: number, kz: number) => {
    const x = a[kx] - xf.ox;
    const z = a[kz] - xf.oz;
    a[kx] = xf.ox + x * c + z * s + xf.dx;
    a[kz] = xf.oz - x * s + z * c + xf.dz;
  };
  pt(o, o + 1);
  a[o + 2] += xf.dy;
  a[o + 3] += xf.yaw;
  a[o + 4] += xf.dy;
  for (let i = 0; i < 4; i++) {
    const b = o + 18 + i * 4;
    pt(b, b + 2);
    a[b + 1] += xf.dy;
  }
  if (ragMode(a, o)) {
    for (let i = 0; i < 4; i++) {
      const b = o + HORSE_FLOATS + 1 + i * 3;
      pt(b, b + 2);
      a[b + 1] += xf.dy;
    }
  }
}

const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const wrapDeg = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

/** Interpolasi linear dua frame packed (quaternion manusia: nlerp jalur terpendek; heading kuda: wrap). */
export function lerpPacked(rig: 'human' | 'horse', a: ArrayLike<number>, oa: number, b: ArrayLike<number>, ob: number, t: number, out: number[]) {
  const n = rig === 'human' ? HUMAN_FLOATS : HORSE_FLOATS;
  for (let i = 0; i < n; i++) out[i] = a[oa + i] + (b[ob + i] - a[oa + i]) * t;
  if (rig === 'human') {
    for (const qo of [3, 7]) {
      const dot = a[oa + qo] * b[ob + qo] + a[oa + qo + 1] * b[ob + qo + 1] + a[oa + qo + 2] * b[ob + qo + 2] + a[oa + qo + 3] * b[ob + qo + 3];
      if (dot < 0) for (let j = 0; j < 4; j++) out[qo + j] = a[oa + qo + j] + (-b[ob + qo + j] - a[oa + qo + j]) * t;
    }
  } else {
    out[3] = a[oa + 3] + wrap(b[ob + 3] - a[oa + 3]) * t;
    // guling badan (ragdoll bisa melewati ±180°) → jalur terpendek; gerak biasa (|guling| kecil) tidak berubah
    out[6] = a[oa + 6] + wrapDeg(b[ob + 6] - a[oa + 6]) * t;
    const ma = ragMode(a, oa);
    const mb = ragMode(b, ob);
    if (ma && mb && Math.round(ma) === Math.round(mb)) {
      out[HORSE_FLOATS] = ma;
      for (let k = HORSE_FLOATS + 1; k < HORSE_FLOATS + HORSE_RAG_FLOATS; k++) out[k] = a[oa + k] + (b[ob + k] - a[oa + k]) * t;
    } else {
      // pergantian ragdoll ↔ IK (atau ragdoll ↔ bangkit): kaki mengikuti frame yang lebih dekat
      const src = t < 0.5 ? a : b;
      const os = t < 0.5 ? oa : ob;
      if (ragMode(src, os)) for (let k = HORSE_FLOATS; k < HORSE_FLOATS + HORSE_RAG_FLOATS; k++) out[k] = src[os + k];
      else out.length = HORSE_FLOATS;
    }
  }
  return out;
}

/* ═══════════════════════ 4. SAMPLING POSE DASAR ═══════════════════════ */

const _A = createWorldPose();
const _B = createWorldPose();
const _fa: number[] = [];
const _fb: number[] = [];

/** Frame klip `i` (lokal) dengan transform, ke buffer. */
function clipFrame(clip: TakeClip, part: 'human' | 'horse', i: number, xf: TakeXf, out: number[]) {
  const src = part === 'human' ? clip.human! : clip.horse!;
  const n = part === 'human' ? HUMAN_FLOATS : HORSE_FLOATS;
  const j = Math.max(0, Math.min(clip.n - 1, i));
  for (let k = 0; k < n; k++) out[k] = src[j * n + k];
  if (part === 'horse') {
    const rag = clip.horseRag;
    if (rag && rag[j * HORSE_RAG_FLOATS]) for (let k = 0; k < HORSE_RAG_FLOATS; k++) out[n + k] = rag[j * HORSE_RAG_FLOATS + k];
    else out.length = n;
  } else out.length = n;
  if (part === 'human') xfHuman(out, 0, xf);
  else xfHorse(out, 0, xf);
  return out;
}

/** Cari take terpasang yang menutupi frame film `f` (take terakhir di daftar menang bila tumpang tindih). */
export function takeAt(takes: PlacedTake[] | undefined, f: number): PlacedTake | undefined {
  if (!takes) return undefined;
  for (let i = takes.length - 1; i >= 0; i--) {
    const t = takes[i];
    if (f >= t.f0 && f <= takeEnd(t)) return t;
  }
  return undefined;
}

const hasPart = (t: PlacedTake, clips: Record<string, TakeClip> | undefined) => {
  const c = clips?.[t.clip];
  return !!c && !!(t.part === 'human' ? c.human : c.horse);
};

function coveringTake(takes: PlacedTake[] | undefined, clips: Record<string, TakeClip> | undefined, f: number, skip: PlacedTake[]) {
  if (!takes) return undefined;
  for (let i = takes.length - 1; i >= 0; i--) {
    const t = takes[i];
    if (f >= t.f0 && f <= takeEnd(t) && !skip.includes(t) && hasPart(t, clips)) return t;
  }
  return undefined;
}

/**
 * Take ber-`hold` yang masih menahan pose di frame `f`: sudah berakhir sebelum `f` dan belum ada take lain yang
 * mulai di antara akhirnya dan `f`. Yang berakhir paling akhir menang.
 */
export function heldTakeAt(takes: PlacedTake[] | undefined, f: number, clips?: Record<string, TakeClip>, skip: PlacedTake[] = []): PlacedTake | undefined {
  if (!takes) return undefined;
  let best: PlacedTake | undefined;
  for (const t of takes) {
    if (!t.hold || skip.includes(t) || (clips && !hasPart(t, clips))) continue;
    const e = takeEnd(t);
    if (e >= f) continue;
    if (best && takeEnd(best) >= e) continue;
    best = t;
  }
  if (!best) return undefined;
  const e = takeEnd(best);
  for (const t of takes) if (t !== best && !skip.includes(t) && t.f0 > e && t.f0 <= f) return undefined;
  return best;
}

/** Bobot take di frame `f` (0..1) dari blend masuk/keluar, kurva halus (smoothstep). */
export function takeWeight(t: PlacedTake, f: number): number {
  let w = 1;
  const sm = (x: number) => {
    const u = Math.max(0, Math.min(1, x));
    return u * u * (3 - 2 * u);
  };
  if (t.blendIn && t.blendIn > 0) w = Math.min(w, sm((f - t.f0 + 1) / (t.blendIn + 1)));
  if (t.blendOut && t.blendOut > 0) w = Math.min(w, sm((takeEnd(t) - f + 1) / (t.blendOut + 1)));
  return w;
}

/** Frame `f` sedang berada di jendela blend masuk/keluar sebuah take (pose campuran dua sumber). */
export function takeBlendingAt(takes: PlacedTake[] | undefined, clips: Record<string, TakeClip> | undefined, f: number): boolean {
  const t = coveringTake(takes, clips, f, []);
  return !!t && takeWeight(t, f) < 0.999;
}

/** Bobot pose key (blend hasil bake) di frame `f`; 1 di luar rentang pose key. */
export function poseKeyWeightAt(poseKeys: PoseKey[] | undefined, f: number): number {
  if (!poseKeys || !poseKeys.length || f < poseKeys[0].f || f > poseKeys[poseKeys.length - 1].f) return 1;
  let lo = 0;
  let hi = poseKeys.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (poseKeys[m].f <= f) lo = m;
    else hi = m;
  }
  const ka = poseKeys[lo];
  const kb = poseKeys[hi];
  const u = kb.f > ka.f ? Math.max(0, Math.min(1, (f - ka.f) / (kb.f - ka.f))) : 0;
  return (ka.w ?? 1) + ((kb.w ?? 1) - (ka.w ?? 1)) * u;
}

/**
 * Pose dasar frame `f` sedang dicampur dengan isi di bawahnya: jendela blend take, atau pose key hasil bake blend.
 * Frame seperti ini bergantung pada pose procedural (hasil simulasi) → dicek live saat tampil, bukan saat scan.
 */
export function baseBlendingAt(
  takes: PlacedTake[] | undefined,
  poseKeys: PoseKey[] | undefined,
  clips: Record<string, TakeClip> | undefined,
  f: number
): boolean {
  const t = coveringTake(takes, clips, f, []);
  if (t) return takeWeight(t, f) < 0.999;
  return poseKeyWeightAt(poseKeys, f) < 0.999;
}

/** Sumber gerak yang menentukan pose dasar di frame `f` (untuk label/tampilan timeline). */
export type BaseSource = 'take' | 'pose' | 'hold' | 'procedural';
export function baseSourceAt(
  takes: PlacedTake[] | undefined,
  poseKeys: PoseKey[] | undefined,
  clips: Record<string, TakeClip> | undefined,
  f: number
): { kind: BaseSource; take?: PlacedTake } {
  const t = coveringTake(takes, clips, f, []);
  if (t) return { kind: 'take', take: t };
  if (poseKeys && poseKeys.length && f >= poseKeys[0].f && f <= poseKeys[poseKeys.length - 1].f) return { kind: 'pose' };
  const h = heldTakeAt(takes, f, clips);
  if (h) return { kind: 'hold', take: h };
  const lk = poseKeys && poseKeys.length ? poseKeys[poseKeys.length - 1] : null;
  if (lk && lk.h === 1 && f > lk.f && !takes?.some((t) => t.f0 > lk.f && t.f0 <= f)) return { kind: 'hold' };
  return { kind: 'procedural' };
}

/** Pose di bawah take/pose key (procedural) — dipakai untuk blend masuk/keluar ke/dari gerak procedural. */
export interface BaseUnder {
  wp?: WorldPose | null;
  packed?: ArrayLike<number> | null;
}

const MAX_DEPTH = 4;
const _layWP = Array.from({ length: MAX_DEPTH + 1 }, () => createWorldPose());
const _layTake = Array.from({ length: MAX_DEPTH + 1 }, () => createWorldPose());
const _layPk: number[][] = Array.from({ length: MAX_DEPTH + 1 }, () => []);
const _layPkTake: number[][] = Array.from({ length: MAX_DEPTH + 1 }, () => []);

/** Satu frame take (pecahan) → pose manusia / packed kuda. */
function sampleTakeRaw(rig: 'human' | 'horse', t: PlacedTake, clip: TakeClip, local: number, outWP: WorldPose | null, outPacked: number[] | null) {
  const i = Math.floor(local);
  const u = local - i;
  const a = clipFrame(clip, t.part, i, t.xf, _fa);
  const b = clipFrame(clip, t.part, i + 1, t.xf, _fb);
  writePose(rig, a, b, u, outWP, outPacked);
}

function writePose(rig: 'human' | 'horse', a: ArrayLike<number>, b: ArrayLike<number>, u: number, outWP: WorldPose | null, outPacked: number[] | null) {
  if (rig === 'human') {
    if (!outWP) return;
    if (u < 1e-4) {
      unpackHuman(a, 0, outWP);
      return;
    }
    unpackHuman(a, 0, _A);
    unpackHuman(b, 0, _B);
    blendWorldPoses(_A, _B, u, outWP);
    return;
  }
  if (outPacked) lerpPacked('horse', a, 0, b, 0, u, outPacked);
}

function sampleLayer(
  rig: 'human' | 'horse',
  takes: PlacedTake[] | undefined,
  poseKeys: PoseKey[] | undefined,
  clips: Record<string, TakeClip> | undefined,
  f: number,
  outWP: WorldPose | null,
  outPacked: number[] | null,
  under: BaseUnder | null,
  skip: PlacedTake[],
  depth: number
): boolean {
  const t = coveringTake(takes, clips, f, skip);
  if (t) {
    if (rig === 'human' && !outWP) return true;
    const clip = clips![t.clip];
    const w = takeWeight(t, f);
    if (w >= 0.999 || depth >= MAX_DEPTH) {
      sampleTakeRaw(rig, t, clip, t.inF + (f - t.f0), outWP, outPacked);
      return true;
    }
    // take di atas pose di bawahnya (take lain / pose key / tahan / procedural)
    const tw = _layTake[depth];
    const tp = _layPkTake[depth];
    sampleTakeRaw(rig, t, clip, t.inF + (f - t.f0), rig === 'human' ? tw : null, rig === 'horse' ? tp : null);
    skip.push(t);
    const uw = _layWP[depth];
    const up = _layPk[depth];
    let ok = sampleLayer(rig, takes, poseKeys, clips, f, rig === 'human' ? uw : null, rig === 'horse' ? up : null, under, skip, depth + 1);
    skip.pop();
    if (!ok && under) {
      if (rig === 'human' && under.wp) {
        copyWorldPose(uw, under.wp);
        ok = true;
      } else if (rig === 'horse' && under.packed) {
        copyHorsePacked(under.packed, up);
        ok = true;
      }
    }
    if (rig === 'human') {
      if (ok) blendWorldPoses(uw, tw, w, outWP!);
      else copyWorldPose(outWP!, tw);
    } else if (outPacked) {
      if (ok) lerpPacked('horse', up, 0, tp, 0, w, outPacked);
      else copyHorsePacked(tp, outPacked);
    }
    return true;
  }
  if (poseKeys && poseKeys.length && f >= poseKeys[0].f && f <= poseKeys[poseKeys.length - 1].f) {
    if (rig === 'human' && !outWP) return true;
    let lo = 0;
    let hi = poseKeys.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (poseKeys[m].f <= f) lo = m;
      else hi = m;
    }
    const ka = poseKeys[lo];
    const kb = poseKeys[hi];
    const u = kb.f > ka.f ? Math.max(0, Math.min(1, (f - ka.f) / (kb.f - ka.f))) : 0;
    const w = (ka.w ?? 1) + ((kb.w ?? 1) - (ka.w ?? 1)) * u;
    if (w >= 0.999 || depth >= MAX_DEPTH) {
      writePose(rig, ka.p, kb.p, u, outWP, outPacked);
      return true;
    }
    // pose key hasil bake jendela blend → dicampur dengan isi di bawahnya (tahan pose take / gerak procedural)
    const tw = _layTake[depth];
    const tp = _layPkTake[depth];
    writePose(rig, ka.p, kb.p, u, rig === 'human' ? tw : null, rig === 'horse' ? tp : null);
    const uw = _layWP[depth];
    const up = _layPk[depth];
    const hb = heldTakeAt(takes, f, clips, skip);
    let ok = false;
    if (hb) {
      sampleTakeRaw(rig, hb, clips![hb.clip], hb.outF, rig === 'human' ? uw : null, rig === 'horse' ? up : null);
      ok = true;
    } else if (under) {
      if (rig === 'human' && under.wp) {
        copyWorldPose(uw, under.wp);
        ok = true;
      } else if (rig === 'horse' && under.packed) {
        copyHorsePacked(under.packed, up);
        ok = true;
      }
    }
    if (rig === 'human') {
      if (ok) blendWorldPoses(uw, tw, w, outWP!);
      else copyWorldPose(outWP!, tw);
    } else if (outPacked) {
      if (ok) lerpPacked('horse', up, 0, tp, 0, w, outPacked);
      else copyHorsePacked(tp, outPacked);
    }
    return true;
  }
  const h = heldTakeAt(takes, f, clips, skip);
  const lastKey = poseKeys && poseKeys.length ? poseKeys[poseKeys.length - 1] : null;
  const keyHold = !!lastKey && lastKey.h === 1 && f > lastKey.f && !takes?.some((t) => !skip.includes(t) && t.f0 > lastKey.f && t.f0 <= f);
  if (keyHold && (!h || lastKey!.f >= takeEnd(h))) {
    if (rig === 'human' && !outWP) return true;
    writePose(rig, lastKey!.p, lastKey!.p, 0, outWP, outPacked);
    return true;
  }
  if (h) {
    if (rig === 'human' && !outWP) return true;
    sampleTakeRaw(rig, h, clips![h.clip], h.outF, outWP, outPacked);
    return true;
  }
  return false;
}

/**
 * Pose dasar dari take / pose key di frame `f` (pecahan). Manusia → ditulis ke `outWP` (panjang tulang eksak
 * via IK). Kuda → array packed `outPacked`. Mengembalikan false bila frame tak tertutup take / pose key / tahan.
 * `under` = pose procedural di bawahnya, dipakai saat take sedang blend masuk/keluar dari gerak procedural.
 * Urutan: take (terakhir di daftar menang, dengan blend) > pose key bake > tahan pose take sebelumnya > procedural.
 */
export function sampleBase(
  rig: 'human' | 'horse',
  takes: PlacedTake[] | undefined,
  poseKeys: PoseKey[] | undefined,
  clips: Record<string, TakeClip> | undefined,
  f: number,
  outWP: WorldPose | null,
  outPacked: number[] | null,
  under: BaseUnder | null = null
): boolean {
  return sampleLayer(rig, takes, poseKeys, clips, f, outWP, outPacked, under, [], 0);
}

/**
 * Kosongkan rentang [f0, f1] untuk rekaman baru. Take lama yang tertutup penuh dibuang, yang menyeberang dipotong
 * atau dipecah. Sisa kiri diperpanjang `blend` frame ke dalam rentang (sumber blend masuk take baru), sisa kanan
 * dimulai `blend` frame sebelum f1 (sumber blend keluar). Mengembalikan daftar baru + apakah ada isi sesudah f1.
 */
export function carveTakes(
  takes: PlacedTake[],
  f0: number,
  f1: number,
  blend: number,
  newId: () => string
): { takes: PlacedTake[]; hasBefore: boolean; hasAfter: boolean } {
  const out: PlacedTake[] = [];
  let hasBefore = false;
  let hasAfter = false;
  for (const t of takes) {
    const a = t.f0;
    const b = takeEnd(t);
    if (b < f0 || a > f1) {
      out.push(t);
      continue;
    }
    if (a < f0) {
      hasBefore = true;
      const keepTo = Math.min(b, f0 + blend - 1);
      out.push({ ...t, outF: t.inF + (keepTo - a), hold: false, blendOut: 0 });
    }
    if (b > f1) {
      hasAfter = true;
      const from = Math.max(a, f1 + 1 - blend);
      out.push({ ...t, id: newId(), f0: from, inF: t.inF + (from - a), blendIn: 0 });
    }
  }
  return { takes: out, hasBefore, hasAfter };
}

/* ═══════════════════════ 5. PEREKAM ═══════════════════════ */

interface RawSample {
  t: number;
  h: number[] | null;
  k: number[] | null;
  tr?: { s: number; manual: boolean } | null;
  mounted: boolean;
}

export class TakeRecorder {
  private samples: RawSample[] = [];
  private t0 = 0;
  active = false;
  startedAtMs = 0;

  start(simTime: number) {
    this.samples = [];
    this.t0 = simTime;
    this.active = true;
    this.startedAtMs = performance.now();
  }

  get seconds() {
    const s = this.samples;
    return s.length ? s[s.length - 1].t - this.t0 : 0;
  }

  sample(simTime: number, human: WorldPose | null, horse: HorseIKParams | null, mounted: boolean, train: { s: number; manual: boolean } | null = null) {
    if (!this.active) return;
    const last = this.samples[this.samples.length - 1];
    if (last && simTime <= last.t + 1e-6) return; // sim dijeda → jangan dobel
    // kuda ragdoll: bagian ragdoll (mode + lutut) ikut di belakang 34 float IK
    const k = horse ? (horse.rag ? packHorseRag(horse, packHorse(horse)) : packHorse(horse)) : null;
    this.samples.push({ t: simTime, h: human ? packHuman(human) : null, k, mounted, tr: train });
  }

  /** Hentikan & resample ke 24 fps. null bila terlalu pendek. `maxSec` = potong rekaman di detik ini. */
  stop(name: string, id: string, maxSec?: number): TakeClip | null {
    this.active = false;
    const s = this.samples;
    this.samples = [];
    if (s.length < 2) return null;
    const dur = Math.min(s[s.length - 1].t - s[0].t, maxSec ?? Infinity);
    const n = Math.floor(dur * TAKE_FPS) + 1;
    if (n < 2) return null;
    const anyHuman = s.every((x) => x.h);
    const anyHorse = s.every((x) => x.k);
    const anyTrain = s.every((x) => x.tr);
    const anyRag = anyHorse && s.some((x) => ragMode(x.k!, 0));
    const human: number[] = [];
    const horse: number[] = [];
    const horseRag: number[] = [];
    const train: number[] = [];
    const buf: number[] = [];
    // posisi kereta mentah disambung dulu (loncatan putaran rute) sebelum diinterpolasi antar sampel
    const trS = anyTrain ? unwrapLaps(s.map((x) => x.tr!.s), ROUTE_LENGTH) : [];
    let j = 0;
    for (let i = 0; i < n; i++) {
      const t = s[0].t + i / TAKE_FPS;
      while (j < s.length - 2 && s[j + 1].t < t) j++;
      const A = s[j];
      const B = s[j + 1];
      const u = B.t > A.t ? Math.max(0, Math.min(1, (t - A.t) / (B.t - A.t))) : 0;
      if (anyHuman) {
        lerpPacked('human', A.h!, 0, B.h!, 0, u, buf);
        for (let k = 0; k < HUMAN_FLOATS; k++) human.push(r4(buf[k]));
      }
      if (anyHorse) {
        lerpPacked('horse', A.k!, 0, B.k!, 0, u, buf);
        for (let k = 0; k < HORSE_FLOATS; k++) horse.push(r4(buf[k]));
        if (anyRag) {
          const m = ragMode(buf, 0);
          for (let k = 0; k < HORSE_RAG_FLOATS; k++) horseRag.push(m ? r4(buf[HORSE_FLOATS + k]) : 0);
        }
      }
      if (anyTrain) train.push(r4(trS[j] + (trS[j + 1] - trS[j]) * u));
    }
    return {
      id,
      name,
      createdAt: new Date().toISOString(),
      n,
      human: anyHuman ? human : undefined,
      horse: anyHorse ? horse : undefined,
      horseRag: anyRag ? horseRag : undefined,
      mounted: s.some((x) => x.mounted),
      train: anyTrain ? train : undefined,
      trainDriven: anyTrain && s.some((x) => x.tr!.manual),
    };
  }
}

/**
 * Kurva skalar per frame → key linear sesedikit mungkin (Ramer–Douglas–Peucker, galat ≤ `tol`).
 * Dipakai untuk posisi kereta dari take: rel sudah memberi bentuk lintasan, cukup posisi-vs-waktu.
 */
export function reduceScalarKeys(vals: number[], f0: number, tol: number): Array<{ f: number; v: number; i: 'linear' }> {
  const n = vals.length;
  if (!n) return [];
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack: Array<[number, number]> = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let worst = -1;
    let wd = tol;
    for (let i = a + 1; i < b; i++) {
      const lin = vals[a] + ((vals[b] - vals[a]) * (i - a)) / (b - a);
      const d = Math.abs(vals[i] - lin);
      if (d > wd) {
        wd = d;
        worst = i;
      }
    }
    if (worst > 0) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  const out: Array<{ f: number; v: number; i: 'linear' }> = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push({ f: f0 + i, v: +vals[i].toFixed(3), i: 'linear' });
  return out;
}

/* ═══════════════════════ 6. BAKE + REDUKSI KEY ═══════════════════════ */

/** Indeks titik pada pose packed manusia (pelvis + 10 sendi) dan offset quaternion. */
const HUMAN_PTS = [0, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39];
const HUMAN_QS = [3, 7];

function frameError(rig: 'human' | 'horse', fr: number[][], a: number, b: number, i: number, tmp: number[], tolM: number, tolDeg: number) {
  lerpPacked(rig, fr[a], 0, fr[b], 0, (i - a) / (b - a), tmp);
  const x = fr[i];
  if (rig === 'human') {
    for (const p of HUMAN_PTS) {
      const d = Math.hypot(tmp[p] - x[p], tmp[p + 1] - x[p + 1], tmp[p + 2] - x[p + 2]);
      if (d > tolM) return false;
    }
    for (const q of HUMAN_QS) {
      const len = Math.hypot(tmp[q], tmp[q + 1], tmp[q + 2], tmp[q + 3]) || 1;
      const dot = Math.abs((tmp[q] * x[q] + tmp[q + 1] * x[q + 1] + tmp[q + 2] * x[q + 2] + tmp[q + 3] * x[q + 3]) / len);
      if (2 * Math.acos(Math.min(1, dot)) * (180 / Math.PI) > tolDeg) return false;
    }
    return true;
  }
  // kuda: frame ragdoll selalu jadi key (lutut tidak ikut direduksi); posisi & kuku (m), sudut (derajat)
  if (ragMode(x, 0) || ragMode(fr[a], 0) || ragMode(fr[b], 0)) return false;
  if (Math.hypot(tmp[0] - x[0], tmp[1] - x[1]) > tolM || Math.abs(tmp[2] - x[2]) > tolM || Math.abs(tmp[4] - x[4]) > tolM) return false;
  if (Math.abs(wrap(tmp[3] - x[3])) * (180 / Math.PI) > tolDeg) return false;
  for (let k = 5; k < 18; k++) {
    const lim = k === 15 ? 0.2 : k === 16 ? (tolDeg * Math.PI) / 180 : tolDeg;
    if (Math.abs(tmp[k] - x[k]) > lim) return false;
  }
  for (let h = 0; h < 4; h++) {
    const b = 18 + h * 4;
    if (Math.hypot(tmp[b] - x[b], tmp[b + 1] - x[b + 1], tmp[b + 2] - x[b + 2]) > tolM) return false;
  }
  return true;
}

/** Isi tumpukan take/pose key (tanpa simulasi) yang dipakai bake untuk ikut membakar jendela blend. */
export interface BakeContext {
  takes?: PlacedTake[];
  poseKeys?: PoseKey[];
  clips?: Record<string, TakeClip>;
}

const _bkU = createWorldPose();
const _bkT = createWorldPose();
const _bkO = createWorldPose();

/**
 * Take terpasang → pose key (frame film). Reduksi serakah: dari key terakhir, perpanjang selama semua frame antara
 * masih bisa ditebak dengan interpolasi linear di bawah toleransi (cm & derajat).
 *
 * Jendela blend masuk/keluar ikut di-bake (`ctx` = isi track saat ini):
 *  • isi di bawah take diketahui tanpa simulasi (sisa take lama / pose key / tahan pose) → pose campuran di-bake penuh;
 *  • isi di bawahnya gerak procedural → pose take disimpan dengan bobot `w` per frame; dicampur saat tampil.
 * Frame ber-bobot selalu jadi key (tidak direduksi) agar kurva blend tetap persis.
 */
export function bakeTakeToPoseKeys(t: PlacedTake, clip: TakeClip, tolCm: number, tolDeg = 3, ctx?: BakeContext): PoseKey[] {
  const count = t.outF - t.inF + 1;
  const fr: number[][] = [];
  const wt: number[] = [];
  for (let i = 0; i < count; i++) {
    const f = t.f0 + i;
    let raw = clipFrame(clip, t.part, t.inF + i, t.xf, []);
    let w = takeWeight(t, f);
    if (w < 0.999 && ctx) {
      if (coveringTake(ctx.takes, ctx.clips, f, []) !== t) w = 1; // take lain menutupi frame ini → key tak terlihat di sini
      else if (t.part === 'human') {
        if (sampleLayer('human', ctx.takes, ctx.poseKeys, ctx.clips, f, _bkU, null, null, [t], 1)) {
          unpackHuman(raw, 0, _bkT);
          blendWorldPoses(_bkU, _bkT, w, _bkO);
          raw = packHuman(_bkO, []);
          w = 1;
        }
      } else {
        const up: number[] = [];
        if (sampleLayer('horse', ctx.takes, ctx.poseKeys, ctx.clips, f, null, up, null, [t], 1)) {
          const o: number[] = [];
          lerpPacked('horse', up, 0, raw, 0, w, o);
          raw = o;
          w = 1;
        }
      }
    }
    fr.push(raw.map(r4));
    wt.push(w < 0.999 ? Math.round(w * 10000) / 10000 : 1);
  }
  const tolM = tolCm / 100;
  const tmp: number[] = [];
  const forced = (i: number) => wt[i] < 1 || (t.part === 'horse' && ragMode(fr[i], 0) > 0);
  const keep = [0];
  let a = 0;
  while (a < count - 1) {
    let b = a + 1;
    // perpanjang segmen selama semua frame di antaranya lolos (tidak melewati frame ber-bobot blend)
    if (!forced(a) && !forced(b)) {
      for (let c = a + 2; c < count; c++) {
        if (forced(c)) break;
        let ok = true;
        for (let i = a + 1; i < c && ok; i++) ok = frameError(t.part, fr, a, c, i, tmp, tolM, tolDeg);
        if (!ok) break;
        b = c;
      }
    }
    keep.push(b);
    a = b;
  }
  return keep.map((i) => (wt[i] < 1 ? { f: t.f0 + i, p: fr[i], w: wt[i] } : { f: t.f0 + i, p: fr[i] }));
}

/**
 * Take `t` di-bake → take lain yang ia tutupi (sisa take lama yang tumpang tindih selebar blend) dipangkas dari
 * frame-frame tempat `t` tampil, supaya pose key hasil bake (yang sudah membawa campuran blend) benar-benar tampil
 * di sana — take selalu menang atas pose key. Mengembalikan daftar take tanpa `t`.
 */
export function releaseBakedTake(takes: PlacedTake[], t: PlacedTake, clips: Record<string, TakeClip> | undefined, newId: () => string): PlacedTake[] {
  const top: number[] = [];
  for (let f = t.f0; f <= takeEnd(t); f++) if (coveringTake(takes, clips, f, []) === t) top.push(f);
  const idx = takes.indexOf(t);
  const out: PlacedTake[] = [];
  takes.forEach((o, j) => {
    if (o === t) return;
    // take sesudah `t` di daftar berada DI ATAS `t` → tidak tersentuh
    if (j > idx || !top.length) return void out.push(o);
    const a = o.f0;
    const b = takeEnd(o);
    const inside = top.filter((f) => f >= a && f <= b);
    if (!inside.length) return void out.push(o);
    const lo = inside[0];
    const hi = inside[inside.length - 1];
    // sisa kiri: tahan pose hanya bila tidak ada sisa kanan (tahan pose milik ujung asli take)
    if (a < lo) out.push({ ...o, outF: o.inF + (lo - 1 - a), blendOut: 0, hold: b > hi ? false : o.hold });
    if (b > hi) out.push({ ...o, id: a < lo ? newId() : o.id, f0: hi + 1, inF: o.inF + (hi + 1 - a), blendIn: 0 });
  });
  return out;
}
