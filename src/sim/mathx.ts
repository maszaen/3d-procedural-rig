/**
 * mathx.ts — Kumpulan fungsi matematika dasar yang dipakai seluruh simulasi.
 * Semuanya fungsi murni / state kecil yang DETERMINISTIK (tanpa Math.random, tanpa waktu jam dinding).
 */
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const saturate = (x: number) => clamp(x, 0, 1);

/**
 * smoothstep(e0,e1,x) = 3t² − 2t³ , t = saturate((x−e0)/(e1−e0))
 * Kurva-S dengan turunan nol di kedua ujung → transisi tanpa "patah".
 * Dipakai untuk memadukan (blend) rezim gerak (jalan → lari, diam → bergerak).
 */
export const smoothstep = (e0: number, e1: number, x: number) => {
  const t = saturate((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/** Bungkus sudut ke rentang [−π, π] supaya selisih sudut selalu lewat jalur terpendek. */
export const wrapAngle = (a: number) => {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
};

export const frac = (x: number) => x - Math.floor(x);

/**
 * Spring teredam kritis (critically damped) skalar.
 *
 *   x'' = −2ω·x' − ω²·(x − target)
 *
 * Solusi tertutupnya (closed-form) dipakai, BUKAN integrasi numerik, sehingga:
 *  - stabil tanpa syarat (tidak meledak berapapun dt),
 *  - 100% deterministik,
 *  - tidak ada overshoot (damping ratio ζ = 1).
 * Dengan e = exp(−ω·dt), d = x − target, c = v + ω·d :
 *   x(t+dt) = target + (d + c·dt)·e
 *   v(t+dt) = (v − ω·c·dt)·e
 * Ini BUKAN simulasi fisika jatuh; hanya "penghalus" gerak yang predictable.
 */
export class Spring {
  value: number;
  vel = 0;
  constructor(v = 0) {
    this.value = v;
  }
  update(target: number, omega: number, dt: number) {
    const e = Math.exp(-omega * dt);
    const d = this.value - target;
    const c = this.vel + omega * d;
    this.value = target + (d + c * dt) * e;
    this.vel = (this.vel - omega * c * dt) * e;
    return this.value;
  }
  reset(v: number) {
    this.value = v;
    this.vel = 0;
  }
}

/** Spring 2D (dipakai untuk vektor lean di bidang tanah XZ). */
export class Spring2 {
  x = new Spring();
  z = new Spring();
  update(tx: number, tz: number, omega: number, dt: number) {
    this.x.update(tx, omega, dt);
    this.z.update(tz, omega, dt);
  }
}

/**
 * Solver IK dua-tulang analitik (hukum cosinus).
 *
 * Diberikan akar R (pinggul/bahu), target T (pergelangan/tangan), panjang tulang l1,l2, dan arah
 * "pole" P (ke mana sendi tengah — lutut/siku — mengarah):
 *
 *   d      = |T − R|           (dijepit ke [|l1−l2|+ε , l1+l2−ε])
 *   cos α  = (l1² + d² − l2²) / (2·l1·d)      α = sudut di akar antara garis R→T dan tulang-1
 *   mid    = R + l1·( û·cos α + p̂⊥·sin α )   û = arah R→T,  p̂⊥ = komponen P ⟂ û (dinormalkan)
 *
 * Karena p̂⊥ selalu di sisi yang sama, sendi hanya bisa menekuk SATU ARAH (seperti lutut/siku manusia):
 * tidak ada kemungkinan "terbalik". Tekukan juga patah dan tegas (dua batang lurus bertemu di satu titik).
 */
const _u = new THREE.Vector3();
const _p = new THREE.Vector3();
export function solveTwoBone(
  root: THREE.Vector3,
  target: THREE.Vector3,
  l1: number,
  l2: number,
  pole: THREE.Vector3,
  outMid: THREE.Vector3,
  outEnd: THREE.Vector3,
  maxExtRatio = 0.99998,
  softSpanRatio = 0.00018
) {
  _u.subVectors(target, root);
  let d = _u.length();
  if (d < 1e-6) {
    _u.set(0, -1, 0);
    d = 1e-6;
  } else _u.multiplyScalar(1 / d);
  const L = l1 + l2;
  const dMin = Math.abs(l1 - l2) + 0.02;
  const dLim = L * maxExtRatio;
  const dSoft = Math.max(dMin + 1e-4, dLim - L * softSpanRatio);
  if (d < dMin) {
    d = dMin;
  } else if (d > dSoft) {
    // Saturasi Soft-IK C∞: menjaga turunan kontinu & memungkinkan lutut berdiri lurus (~1°) saat idle namun tetap empuk saat lari!
    const span = Math.max(1e-5, dLim - dSoft);
    d = dSoft + span * (1 - Math.exp(-(d - dSoft) / span));
  }
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const sinA = Math.sqrt(1 - cosA * cosA);
  // komponen pole yang tegak lurus terhadap garis akar→target
  _p.copy(pole).addScaledVector(_u, -pole.dot(_u));
  if (_p.lengthSq() < 1e-10) {
    // pole sejajar garis: pilih sumbu cadangan yang deterministik
    _p.set(0, 0, 1).addScaledVector(_u, -_u.z);
    if (_p.lengthSq() < 1e-10) _p.set(1, 0, 0);
  }
  _p.normalize();
  outMid.copy(root).addScaledVector(_u, l1 * cosA).addScaledVector(_p, l1 * sinA);
  outEnd.copy(root).addScaledVector(_u, d);
}

/** PRNG deterministik (mulberry32) — hanya dipakai untuk menaruh batu di scene dengan seed tetap. */
const hash1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return (x - Math.floor(x)) * 2 - 1;
};
/** Derau mulus -1 sampai 1. Waktu dan benih yang sama selalu memberi angka yang sama. */
export function smoothNoise(t: number, seed: number): number {
  const i = Math.floor(t), f = t - i;
  return lerp(hash1(i + seed * 57), hash1(i + 1 + seed * 57), f * f * (3 - 2 * f));
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
