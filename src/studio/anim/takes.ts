/**
 * takes.ts — Take (rekaman gerak procedural dari Playtest) → dipasang di timeline aktor → di-Bake jadi pose key.
 *
 *  • Klip take = pose per frame 24 fps: manusia 42 float (WorldPose inti), kuda 34 float (parameter IK model).
 *  • Take terpasang = potongan klip + frame mulai di film + transform dunia (geser + putar yaw) agar sejajar aktor.
 *  • Bake = take → pose key jarang (reduksi: error interpolasi < toleransi) yang bisa digeser/dihapus di timeline.
 *  • Urutan pose dasar aktor per frame: take terpasang > pose key bake > procedural/film. Offset kontrol (Fase 1) di atasnya.
 */
import * as THREE from 'three';
import { blendWorldPoses, createWorldPose, rebuildDerivedJoints, type WorldPose } from '../../sim/worldPose';
import type { HorseIKParams } from './animRig';

export const TAKE_FPS = 24;
export const HUMAN_FLOATS = 42;
export const HORSE_FLOATS = 34;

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
  /** kuda ditunggangi saat merekam (take manusia+kuda saling terkait) */
  mounted?: boolean;
}

export type TakeSummary = Pick<TakeClip, 'id' | 'name' | 'createdAt' | 'n' | 'mounted'> & { hasHuman: boolean; hasHorse: boolean };
export const summarizeTake = (c: TakeClip): TakeSummary => ({
  id: c.id,
  name: c.name,
  createdAt: c.createdAt,
  n: c.n,
  mounted: c.mounted,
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
}
export const takeEnd = (t: PlacedTake) => t.f0 + (t.outF - t.inF);

/** Pose key hasil bake: pose lengkap di satu frame (format packed sesuai rig). */
export interface PoseKey {
  f: number;
  p: number[];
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
}

const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));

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
  if (part === 'human') xfHuman(out, 0, xf);
  else xfHorse(out, 0, xf);
  return out;
}

/** Cari take terpasang yang menutupi frame film `f`. */
export function takeAt(takes: PlacedTake[] | undefined, f: number): PlacedTake | undefined {
  if (!takes) return undefined;
  for (let i = takes.length - 1; i >= 0; i--) {
    const t = takes[i];
    if (f >= t.f0 && f <= takeEnd(t)) return t;
  }
  return undefined;
}

/**
 * Pose dasar dari take / pose key di frame `f` (pecahan). Manusia → ditulis ke `outWP` (panjang tulang eksak
 * via IK). Kuda → array packed `outPacked`. Mengembalikan false bila frame tak tertutup take / pose key.
 */
export function sampleBase(
  rig: 'human' | 'horse',
  takes: PlacedTake[] | undefined,
  poseKeys: PoseKey[] | undefined,
  clips: Record<string, TakeClip> | undefined,
  f: number,
  outWP: WorldPose | null,
  outPacked: number[] | null
): boolean {
  const t = takeAt(takes, f);
  const clip = t ? clips?.[t.clip] : undefined;
  let a: number[] | null = null;
  let b: number[] | null = null;
  let u = 0;
  if (t && clip && (t.part === 'human' ? clip.human : clip.horse)) {
    const local = t.inF + (f - t.f0);
    const i = Math.floor(local);
    u = local - i;
    a = clipFrame(clip, t.part, i, t.xf, _fa);
    b = clipFrame(clip, t.part, i + 1, t.xf, _fb);
  } else if (poseKeys && poseKeys.length && f >= poseKeys[0].f && f <= poseKeys[poseKeys.length - 1].f) {
    let lo = 0;
    let hi = poseKeys.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (poseKeys[m].f <= f) lo = m;
      else hi = m;
    }
    const ka = poseKeys[lo];
    const kb = poseKeys[hi];
    a = ka.p;
    b = kb.p;
    u = kb.f > ka.f ? Math.max(0, Math.min(1, (f - ka.f) / (kb.f - ka.f))) : 0;
  } else return false;

  if (rig === 'human') {
    if (!outWP) return true;
    unpackHuman(a, 0, _A);
    if (u < 1e-4) {
      unpackHuman(a, 0, outWP);
      return true;
    }
    unpackHuman(b, 0, _B);
    blendWorldPoses(_A, _B, u, outWP);
    return true;
  }
  if (outPacked) lerpPacked('horse', a, 0, b, 0, u, outPacked);
  return true;
}

/* ═══════════════════════ 5. PEREKAM ═══════════════════════ */

interface RawSample {
  t: number;
  h: number[] | null;
  k: number[] | null;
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

  sample(simTime: number, human: WorldPose | null, horse: HorseIKParams | null, mounted: boolean) {
    if (!this.active) return;
    const last = this.samples[this.samples.length - 1];
    if (last && simTime <= last.t + 1e-6) return; // sim dijeda → jangan dobel
    this.samples.push({ t: simTime, h: human ? packHuman(human) : null, k: horse ? packHorse(horse) : null, mounted });
  }

  /** Hentikan & resample ke 24 fps. null bila terlalu pendek. */
  stop(name: string, id: string): TakeClip | null {
    this.active = false;
    const s = this.samples;
    this.samples = [];
    if (s.length < 2) return null;
    const dur = s[s.length - 1].t - s[0].t;
    const n = Math.floor(dur * TAKE_FPS) + 1;
    if (n < 2) return null;
    const anyHuman = s.every((x) => x.h);
    const anyHorse = s.every((x) => x.k);
    const human: number[] = [];
    const horse: number[] = [];
    const buf: number[] = [];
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
      }
    }
    return {
      id,
      name,
      createdAt: new Date().toISOString(),
      n,
      human: anyHuman ? human : undefined,
      horse: anyHorse ? horse : undefined,
      mounted: s.some((x) => x.mounted),
    };
  }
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
  // kuda: posisi & kuku (m), sudut (derajat)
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

/**
 * Take terpasang → pose key (frame film). Reduksi serakah: dari key terakhir, perpanjang selama semua frame antara
 * masih bisa ditebak dengan interpolasi linear di bawah toleransi (cm & derajat).
 */
export function bakeTakeToPoseKeys(t: PlacedTake, clip: TakeClip, tolCm: number, tolDeg = 3): PoseKey[] {
  const count = t.outF - t.inF + 1;
  const fr: number[][] = [];
  for (let i = 0; i < count; i++) fr.push(clipFrame(clip, t.part, t.inF + i, t.xf, []).map(r4));
  const tolM = tolCm / 100;
  const tmp: number[] = [];
  const keep = [0];
  let a = 0;
  while (a < count - 1) {
    let b = a + 1;
    // perpanjang segmen selama semua frame di antaranya lolos
    for (let c = a + 2; c < count; c++) {
      let ok = true;
      for (let i = a + 1; i < c && ok; i++) ok = frameError(t.part, fr, a, c, i, tmp, tolM, tolDeg);
      if (!ok) break;
      b = c;
    }
    keep.push(b);
    a = b;
  }
  return keep.map((i) => ({ f: t.f0 + i, p: fr[i] }));
}
