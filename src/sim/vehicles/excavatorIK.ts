/**
 * excavatorIK.ts — IK lengan excavator berbasis titik ujung gigi bucket.
 *
 * Alur kerja: tentukan PATH titik ujung gigi bucket (dunia) + sudut serang bucket → solver menghitung swing/boom/stick/bucket
 * secara analitik (2-link + orientasi bucket), dibatasi ROM sendi. Bila target di luar jangkauan (alat kejauhan / kedekatan),
 * driver otomatis memajukan / memundurkan rantai sampai target masuk jangkauan nyaman.
 *
 * Konvensi rig (lihat vehicleModels.buildExcavator):
 *   house.rotation.y = swing (rad) · boom.rotation.x = −boom° · stick.rotation.x = −stick° (relatif boom) ·
 *   bucket.rotation.x = +bucket° (+ = MENEKUK ke arah mesin; − = MEMBUKA/curah). ROM asli ±175°: −170 (buka penuh, gigi searah
 *   ujung stick) … +5 (tekuk penuh, gigi menghadap atas/ke stick). Pose gali normal (mulut menghadap BAWAH, gigi = titik paling ujung)
 *   ≈ −130 … −90 saat stick tegak.
 *   Sudut absolut bidang lengan (positif = naik dari horizontal): boom = ψ1, stick = ψ1+stick, bucket = ψ1+stick−bucket.
 */
import * as THREE from 'three';
import { EXC, BUCKET_TIP, type ExcavatorModel } from './vehicleModels';

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

/** ROM sendi (derajat) — sama dengan batas di ExcavatorVehicle.step. */
export const EXC_LIMITS = {
  boom: [-40, 62] as const,
  stick: [-155, -28] as const,
  bucket: [-170, 5] as const,
};

/** Panjang & sudut offset link (bidang lengan). */
const L1 = Math.hypot(EXC.boomL, 0.1);
const D1 = Math.atan2(-0.1, EXC.boomL); // titik pin stick sedikit di bawah sumbu boom
const L2 = EXC.stickL;
const REACH_MAX = L1 + L2 - 0.25;
const REACH_MIN = Math.abs(L1 - L2) + 0.6;

export interface ArmAngles {
  swing: number; // rad
  boom: number; // deg
  stick: number; // deg
  bucket: number; // deg
}

export interface IKResult extends ArmAngles {
  /** true bila target tercapai tanpa clamp ROM */
  reachable: boolean;
  /** jarak maju (+) / mundur (−) rantai (m, sepanjang heading) yang dibutuhkan agar target nyaman dijangkau */
  travel: number;
  /** jarak horizontal target dari pusat putar house (m) */
  radius: number;
}

export type V3 = [number, number, number];

/** Offset ujung gigi relatif pin bucket di bidang lengan untuk sudut absolut bucket ψ (rad). */
function tipOffset(psi: number): [number, number] {
  const y = BUCKET_TIP.y;
  const z = BUCKET_TIP.z;
  return [-y * Math.sin(psi) + z * Math.cos(psi), y * Math.cos(psi) + z * Math.sin(psi)];
}

const _lp = new THREE.Vector3();

/**
 * Solve IK untuk titik ujung gigi `world`.
 * - `attack` (deg): sudut absolut bingkai bucket (ψ3). Bila tidak diberikan, dipakai `curl` (sudut bucket relatif stick).
 * - `curl` (deg, default 40): sudut sendi bucket yang diinginkan (dipakai bila `attack` kosong; diselesaikan iteratif).
 */
function solveCore(model: ExcavatorModel, world: THREE.Vector3, opts: { attack?: number; curl?: number } = {}): IKResult {
  const root = model.root;
  root.updateMatrixWorld(true);
  _lp.copy(world);
  root.worldToLocal(_lp);
  const hx = _lp.x - EXC.boomPivot.x;
  const hz = _lp.z;
  const swing = Math.atan2(hx, hz);
  const radius = Math.hypot(hx, hz);
  const u = radius - EXC.boomPivot.z;
  const v = _lp.y - EXC.housePivotY - EXC.boomPivot.y;

  const curl = opts.curl ?? 40;
  let psi3 = opts.attack !== undefined ? opts.attack * D2R : -60 * D2R;
  let psi1 = 0;
  let psi2 = 0;
  let D = 0;
  let wu = 0;
  let wv = 0;
  const iters = opts.attack !== undefined ? 1 : 6;
  for (let k = 0; k < iters; k++) {
    const [ou, ov] = tipOffset(psi3);
    wu = u - ou;
    wv = v - ov;
    D = Math.hypot(wu, wv);
    const Dc = Math.min(REACH_MAX, Math.max(REACH_MIN, D));
    const alpha = Math.atan2(wv, wu);
    const cb = (L1 * L1 + Dc * Dc - L2 * L2) / (2 * L1 * Dc);
    const beta = Math.acos(Math.max(-1, Math.min(1, cb)));
    const a1 = alpha + beta; // siku di atas (lengan /\ khas excavator)
    psi1 = a1 - D1;
    const eu = L1 * Math.cos(a1);
    const ev = L1 * Math.sin(a1);
    const wcu = Math.cos(alpha) * Dc;
    const wcv = Math.sin(alpha) * Dc;
    psi2 = Math.atan2(wcv - ev, wcu - eu);
    if (opts.attack === undefined) psi3 = psi2 - curl * D2R;
  }
  let boom = psi1 * R2D;
  let stick = (psi2 - psi1) * R2D;
  let bucket = (psi2 - psi3) * R2D;
  let reachable = D <= REACH_MAX && D >= REACH_MIN;
  const cl = (x: number, r: readonly [number, number]) => {
    const c = Math.max(r[0], Math.min(r[1], x));
    if (Math.abs(c - x) > 0.01) reachable = false;
    return c;
  };
  boom = cl(boom, EXC_LIMITS.boom);
  stick = cl(stick, EXC_LIMITS.stick);
  bucket = cl(bucket, EXC_LIMITS.bucket);

  // Kebutuhan maju/mundur: jaga jarak pergelangan (pin bucket) di pita nyaman 55–88 % jangkauan
  const near = REACH_MIN + 1.4;
  const far = REACH_MAX - 2.3; // postur /\ natural: stick tidak pernah lurus penuh
  let dRad = 0;
  if (D > far) dRad = D - far;
  else if (D < near || u < 1.2) dRad = Math.min(D - near, u - 1.2);
  // rantai hanya bergerak sepanjang heading undercarriage → proyeksikan ke arah swing
  const c = Math.cos(swing);
  const travel = Math.abs(c) > 0.35 ? dRad / c : 0;
  return { swing, boom, stick, bucket, reachable, travel, radius };
}

/** Permukaan tanah untuk pemilihan sudut bucket otomatis. */
export interface IKGround {
  heightAt(x: number, z: number): number;
}

/** Titik lambung bucket (lokal) — gigi, bibir samping, dasar, punggung, & pin. */
const SHELL_PROBES = [
  new THREE.Vector3(0, -0.85, 0.55),
  new THREE.Vector3(0.85, -0.65, 0.45),
  new THREE.Vector3(-0.85, -0.65, 0.45),
  new THREE.Vector3(0, -0.2, 0.9),
  new THREE.Vector3(0.8, -1.05, -0.55),
  new THREE.Vector3(-0.8, -1.05, -0.55),
  new THREE.Vector3(0, -0.45, -0.2),
  new THREE.Vector3(0, 0.15, 0.3),
];
const _pq = new THREE.Vector3();
/** Arah gigi (lokal bucket): dari pangkal gigi ke ujung — gigi menunjuk −Z (arah tarikan ke mesin). */
const TOOTH_DIR = new THREE.Vector3(0, -0.03, -1).normalize();
const _td = new THREE.Vector3();
const _tn = new THREE.Vector3();
const _tm = new THREE.Vector3();
const _tw = new THREE.Vector3();
const _pv = new THREE.Vector3();

function surfNormal(ground: IKGround, x: number, z: number, out: THREE.Vector3) {
  const e = 0.5;
  const hx = ground.heightAt(x + e, z) - ground.heightAt(x - e, z);
  const hz = ground.heightAt(x, z + e) - ground.heightAt(x, z - e);
  return out.set(-hx, 2 * e, -hz).normalize();
}

/**
 * Evaluasi pose bucket terhadap permukaan:
 * - `pen`: penetrasi tegak lurus maksimum lambung (bukan gigi) ke permukaan.
 * - `toothErr`: 1 − cos(sudut) antara arah gigi aktual dan arah gali ideal = menusuk ke dalam material dengan sudut
 *   serang `attackDeg` sambil mengarah ke tarikan (ke mesin / turun di muka tegak). 0 = sempurna, 2 = kebalik total.
 */
export function evalBucketPose(model: ExcavatorModel, a: ArmAngles, ground: IKGround, attackDeg = 35): { pen: number; toothErr: number } {
  const sv = [model.house.rotation.y, model.boom.rotation.x, model.stick.rotation.x, model.bucket.rotation.x];
  model.house.rotation.y = a.swing;
  model.boom.rotation.x = -a.boom * D2R;
  model.stick.rotation.x = -a.stick * D2R;
  model.bucket.rotation.x = a.bucket * D2R;
  model.root.updateMatrixWorld(true);
  let worst = -1e9;
  for (const q of SHELL_PROBES) {
    _pq.copy(q).applyMatrix4(model.bucket.matrixWorld);
    const ny = surfNormal(ground, _pq.x, _pq.z, _tn).y;
    worst = Math.max(worst, (ground.heightAt(_pq.x, _pq.z) - _pq.y) * ny);
  }
  // arah gigi aktual (dunia)
  _td.copy(TOOTH_DIR).transformDirection(model.bucket.matrixWorld);
  // arah gali ideal di titik ujung gigi
  _tw.copy(BUCKET_TIP).applyMatrix4(model.bucket.matrixWorld);
  surfNormal(ground, _tw.x, _tw.z, _tn);
  _pv.set(EXC.boomPivot.x, EXC.housePivotY, 0).applyMatrix4(model.root.matrixWorld);
  _tm.set(_pv.x - _tw.x, 0, _pv.z - _tw.z);
  _tm.addScaledVector(_tn, -_tm.dot(_tn)); // tarikan ke mesin, diproyeksikan ke bidang permukaan
  const hm = _tm.length();
  if (hm > 1e-4) _tm.multiplyScalar(1 / hm);
  _tw.set(0, -1, 0).addScaledVector(_tn, _tn.y); // arah turun-lereng di bidang permukaan
  _tm.addScaledVector(_tw, 0.6);
  if (_tm.lengthSq() < 1e-6) _tm.set(0, -1, 0);
  _tm.normalize();
  const ar = attackDeg * D2R;
  _tm.multiplyScalar(Math.cos(ar)).addScaledVector(_tn, -Math.sin(ar)).normalize();
  const toothErr = 1 - _td.dot(_tm);
  model.house.rotation.y = sv[0];
  model.boom.rotation.x = sv[1];
  model.stick.rotation.x = sv[2];
  model.bucket.rotation.x = sv[3];
  model.root.updateMatrixWorld(true);
  return { pen: worst, toothErr };
}

/** Penetrasi tegak lurus maksimum lambung bucket untuk pose sendi tertentu (pose model dipulihkan setelahnya). */
export function bucketPenetration(model: ExcavatorModel, a: ArmAngles, ground: IKGround): number {
  return evalBucketPose(model, a, ground).pen;
}

/** Sudut arah gigi (deg, bidang lengan: 0 = keluar menjauhi mesin, +90 = atas, −90 = bawah) saat ψ3 = 0. */
const TEETH0 = Math.atan2(TOOTH_DIR.y, TOOTH_DIR.z) * R2D; // ≈ −178.3 (gigi menunjuk balik sepanjang −z lokal)
const BUCKET_MID = (EXC_LIMITS.bucket[0] + EXC_LIMITS.bucket[1]) / 2;
const wrapNear = (x: number, c: number) => x - 360 * Math.round((x - c) / 360);

/** Pelanggaran ROM (deg) total. */
function romExcess(a: { boom: number; stick: number; bucket: number }) {
  const ex = (x: number, r: readonly [number, number]) => Math.max(0, r[0] - x, x - r[1]);
  return ex(a.boom, EXC_LIMITS.boom) + ex(a.stick, EXC_LIMITS.stick) + ex(a.bucket, EXC_LIMITS.bucket);
}

/**
 * IK posisi + ARAH GIGI. `teeth` = sudut arah gigi di bidang lengan (lihat TEETH0). Semua sendi ikut bermain:
 * dicari kombinasi jarak rantai (maju/mundur sepanjang heading) & toleransi arah gigi (±30°) yang membuat
 * boom, stick, DAN bucket berada di dalam ROM — bukan memaksa satu sendi lalu di-clamp.
 */
export function solveTeethIK(
  model: ExcavatorModel,
  world: THREE.Vector3,
  teeth: number,
  opts: { allowTravel?: boolean; maxTravel?: number; teethTol?: number } = {}
): IKResult & { teeth: number } {
  const root = model.root;
  root.updateMatrixWorld(true);
  _lp.copy(world);
  root.worldToLocal(_lp);
  const hx = _lp.x - EXC.boomPivot.x;
  const v = _lp.y - EXC.housePivotY - EXC.boomPivot.y;
  const maxT = opts.allowTravel === false ? 0 : opts.maxTravel ?? 6;
  const tol = opts.teethTol ?? 30;
  let best: (IKResult & { teeth: number }) | null = null;
  let bestCost = 1e9;
  for (let s = -maxT; s <= maxT + 1e-6; s += 0.25) {
    const hz = _lp.z - s; // alat maju s m → target mendekat
    const swing = Math.atan2(hx, hz);
    const radius = Math.hypot(hx, hz);
    const u = radius - EXC.boomPivot.z;
    for (let dt = -tol; dt <= tol + 1e-6; dt += 5) {
      const th = teeth + dt;
      const psi3 = (th - TEETH0) * D2R;
      const [ou, ov] = tipOffset(psi3);
      const wu = u - ou;
      const wv = v - ov;
      const D = Math.hypot(wu, wv);
      const reachEx = Math.max(0, D - (L1 + L2 - 0.05), REACH_MIN - D);
      const Dc = Math.min(L1 + L2 - 0.05, Math.max(REACH_MIN, D));
      const alpha = Math.atan2(wv, wu);
      const cb = (L1 * L1 + Dc * Dc - L2 * L2) / (2 * L1 * Dc);
      const a1 = alpha + Math.acos(Math.max(-1, Math.min(1, cb)));
      const psi1 = a1 - D1;
      const psi2 = Math.atan2(Math.sin(alpha) * Dc - L1 * Math.sin(a1), Math.cos(alpha) * Dc - L1 * Math.cos(a1));
      const boom = psi1 * R2D;
      const stick = (psi2 - psi1) * R2D;
      const bucket = wrapNear((psi2 - psi3) * R2D, BUCKET_MID);
      const ex = romExcess({ boom, stick, bucket });
      // postur /\ natural: pergelangan tidak di batas jangkauan
      const comfort = Math.max(0, D - (REACH_MAX - 2.3)) + Math.max(0, REACH_MIN + 1.4 - D);
      const cost = ex * 60 + reachEx * 400 + Math.abs(dt) * 0.6 + Math.abs(s) * 3 + comfort * 2;
      if (cost < bestCost) {
        bestCost = cost;
        const cl = (x: number, r: readonly [number, number]) => Math.max(r[0], Math.min(r[1], x));
        best = {
          swing,
          boom: cl(boom, EXC_LIMITS.boom),
          stick: cl(stick, EXC_LIMITS.stick),
          bucket: cl(bucket, EXC_LIMITS.bucket),
          reachable: ex < 0.5 && reachEx < 0.01,
          travel: s,
          radius,
          teeth: th,
        };
      }
    }
  }
  return best!;
}

/**
 * Solve IK ujung gigi. `teeth` (arah gigi) → solver posisi+orientasi dengan semua sendi; `curl` (legacy) → sudut sendi bucket tetap.
 * Default: gigi menghadap bawah (−100°) — mulut bucket ke bawah, gigi titik paling ujung.
 */
export function solveExcavatorIK(
  model: ExcavatorModel,
  world: THREE.Vector3,
  opts: { teeth?: number; attack?: number; curl?: number; allowTravel?: boolean } = {}
): IKResult {
  if (opts.curl !== undefined || opts.attack !== undefined) return solveCore(model, world, opts);
  return solveTeethIK(model, world, opts.teeth ?? -100, { allowTravel: opts.allowTravel });
}

/**
 * Posisikan alat otomatis agar titik `world` (dengan arah gigi) bisa dicapai dengan semua sendi di dalam ROM,
 * maju/mundur sepanjang heading. `place(x, z)` = callback penempatan fisika.
 */
export function autoPlaceForTip(model: ExcavatorModel, world: THREE.Vector3, heading: number, x: number, z: number, place: (x: number, z: number) => void, opts: { teeth?: number; curl?: number } = {}): [number, number] {
  for (let k = 0; k < 6; k++) {
    place(x, z);
    const r = solveExcavatorIK(model, world, opts);
    if (Math.abs(r.travel) < 0.05) break;
    x += Math.sin(heading) * r.travel;
    z += Math.cos(heading) * r.travel;
  }
  return [x, z];
}

/** Keyframe path ujung gigi bucket. */
export interface TipKey {
  /** detik */
  at: number;
  /** titik ujung gigi (dunia) */
  p: V3;
  /** arah gigi (deg, bidang lengan: 0 = keluar, −90 = bawah, ±180 = ke arah mesin, +90 = atas). Boleh di luar ±180 agar interpolasi kontinu. */
  teeth?: number;
  /** legacy: sudut sendi bucket tetap */
  curl?: number;
}

/** Interpolasi Catmull-Rom (sentripetal sederhana) antar keyframe ujung bucket. */
function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export interface ArmServoTarget {
  armTarget: ArmAngles | null;
  driveCmd: { throttle: number; steer: number } | null;
  model: ExcavatorModel;
}

/**
 * Driver path ujung bucket → target sendi + perintah rantai otomatis.
 * Pakai: `drv.update(exc, t)` tiap step (exc = ExcavatorVehicle).
 */
export class TipPathDriver {
  keys: TipKey[];
  autoTravel: boolean;
  ground?: IKGround;
  last: IKResult | null = null;
  private _p = new THREE.Vector3();
  constructor(keys: TipKey[], opts: { autoTravel?: boolean; ground?: IKGround } = {}) {
    this.keys = [...keys].sort((a, b) => a.at - b.at);
    this.autoTravel = opts.autoTravel ?? true;
    this.ground = opts.ground;
  }
  get t0() {
    return this.keys[0].at;
  }
  get t1() {
    return this.keys[this.keys.length - 1].at;
  }
  /** Sampel path pada waktu t. */
  sample(t: number, out: THREE.Vector3): { teeth?: number; curl?: number } {
    const K = this.keys;
    if (t <= K[0].at) {
      out.set(...K[0].p);
      return { teeth: K[0].teeth, curl: K[0].curl };
    }
    if (t >= K[K.length - 1].at) {
      const k = K[K.length - 1];
      out.set(...k.p);
      return { teeth: k.teeth, curl: k.curl };
    }
    let i = 0;
    while (i < K.length - 2 && t > K[i + 1].at) i++;
    const a = K[i];
    const b = K[i + 1];
    const p0 = K[Math.max(0, i - 1)];
    const p3 = K[Math.min(K.length - 1, i + 2)];
    const s = (t - a.at) / Math.max(1e-6, b.at - a.at);
    out.set(
      catmull(p0.p[0], a.p[0], b.p[0], p3.p[0], s),
      catmull(p0.p[1], a.p[1], b.p[1], p3.p[1], s),
      catmull(p0.p[2], a.p[2], b.p[2], p3.p[2], s)
    );
    const lerp = (x?: number, y?: number) => (x === undefined || y === undefined ? (s < 0.5 ? x : y) : x + (y - x) * s);
    return { teeth: lerp(a.teeth, b.teeth), curl: lerp(a.curl, b.curl) };
  }
  /** Hitung target sendi & perintah rantai untuk waktu t, lalu tulis ke kendaraan. */
  update(exc: ArmServoTarget, t: number): IKResult {
    const o = this.sample(t, this._p);
    const r = solveExcavatorIK(exc.model, this._p, { ...o, allowTravel: this.autoTravel });
    this.last = r;
    exc.armTarget = { swing: r.swing, boom: r.boom, stick: r.stick, bucket: r.bucket };
    if (this.autoTravel && Math.abs(r.travel) > 0.15) {
      exc.driveCmd = { throttle: Math.max(-1, Math.min(1, r.travel * 1.6)), steer: 0 };
    } else {
      exc.driveCmd = { throttle: 0, steer: 0 };
    }
    return r;
  }
}

/** Key pose sendi (swing rad; boom/stick/bucket derajat) pada detik `at`. */
export interface JointKey {
  at: number;
  j: ArmAngles;
}

/**
 * Driver siklus kerja di RUANG SENDI: semua sendi bergerak bersamaan (seperti operator memainkan 2 joystick sekaligus).
 * Karena sudut absolut bucket = kombinasi linear boom+stick+bucket, dua key dengan orientasi bucket sama → bucket tetap
 * sejajar sepanjang segmen (mis. diangkat & diayun dengan mulut tetap menghadap atas).
 */
export class JointPathDriver {
  keys: JointKey[];
  constructor(keys: JointKey[]) {
    this.keys = [...keys].sort((a, b) => a.at - b.at);
  }
  get t1() {
    return this.keys[this.keys.length - 1].at;
  }
  sample(t: number): ArmAngles {
    const K = this.keys;
    if (t <= K[0].at) return { ...K[0].j };
    if (t >= K[K.length - 1].at) return { ...K[K.length - 1].j };
    let i = 0;
    while (i < K.length - 2 && t > K[i + 1].at) i++;
    const a = K[i];
    const b = K[i + 1];
    const h = Math.max(1e-6, b.at - a.at);
    const s = (t - a.at) / h;
    // Hermite MONOTON (tanpa overshoot): kemiringan 0 di titik balik / segmen datar, jadi sendi tidak kebablasan
    const val = (k: keyof ArmAngles, key: JointKey) =>
      k === 'swing' ? a.j.swing + Math.atan2(Math.sin(key.j.swing - a.j.swing), Math.cos(key.j.swing - a.j.swing)) : key.j[k];
    const slope = (k: keyof ArmAngles, idx: number) => {
      if (idx <= 0 || idx >= K.length - 1) return 0;
      const dPrev = (val(k, K[idx]) - val(k, K[idx - 1])) / Math.max(1e-6, K[idx].at - K[idx - 1].at);
      const dNext = (val(k, K[idx + 1]) - val(k, K[idx])) / Math.max(1e-6, K[idx + 1].at - K[idx].at);
      if (dPrev * dNext <= 0) return 0;
      return (2 * dPrev * dNext) / (dPrev + dNext);
    };
    const f = (k: keyof ArmAngles) => {
      const y0 = val(k, a);
      const y1 = val(k, b);
      const m0 = slope(k, i);
      const m1 = slope(k, i + 1);
      const s2 = s * s;
      const s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * h * m0 + (-2 * s3 + 3 * s2) * y1 + (s3 - s2) * h * m1;
    };
    return { swing: f('swing'), boom: f('boom'), stick: f('stick'), bucket: f('bucket') };
  }
  update(exc: ArmServoTarget, t: number): ArmAngles {
    const j = this.sample(t);
    exc.armTarget = j;
    exc.driveCmd = { throttle: 0, steer: 0 };
    return j;
  }
}

/** Getaran hidrolik saat stall (relief valve chatter): offset sudut (deg) deterministik dari waktu & amplitudo 0..1. */
export function stallJitter(t: number, amp: number): [number, number, number, number] {
  if (amp <= 1e-3) return [0, 0, 0, 0];
  const n = (f: number, p: number) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 1.73 + p * 2.1) * 0.4;
  return [n(31, 0.3) * 0.0012 * amp, n(17, 1.1) * 0.2 * amp, n(23, 2.3) * 0.28 * amp, n(29, 0.7) * 0.5 * amp];
}
