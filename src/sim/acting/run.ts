/**
 * Lari dan kejar-kejaran pemain kartun: jalur, laju bertahap, lintasan keliling, dan gerak badannya. Waktu dalam frame akting,
 * letak di ruang set.
 */
import * as T from 'three';
import { TAU, smoothstep } from '../mathx';
import type { Hen } from './hen';
import type { Human, V3 } from './human';
import { flat } from './moves';

/* ───────── Jalur dan laju ───────── */

/** Jalur di lantai: letak [x, z] pada frame `t`. */
export type Way = (t: number) => [number, number];
/** Arah jalur itu pada frame `t`, derajat. */
export const heading = (way: Way, t: number) => {
  const [ax, az] = way(t - 0.6), [bx, bz] = way(t + 0.6);
  return (Math.atan2(bx - ax, bz - az) * 180) / Math.PI;
};
/** Lintasan tertutup yang halus melewati titik-titik ini. `at(meter)` = letak setelah menempuh sejauh itu. */
export function loop(points: V3[]) {
  const c = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), true, 'catmullrom', 0.35), length = c.getLength();
  return { length, at: (d: number): [number, number] => { const p = c.getPointAt((((d / length) % 1) + 1) % 1); return [p.x, p.z]; } };
}
/** Laju bertahap: [mulai frame, laju per frame]. Pergantiannya landai `soft` frame. Kembalian: letak pada frame `t`, dari `from`. */
export function pacer(from: number, speeds: Array<[number, number]>, end: number, soft = 9) {
  const n = Math.ceil(end) + 2, sum = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) {
    let v = speeds[0][1];
    for (let k = 1; k < speeds.length; k++) v += (speeds[k][1] - speeds[k - 1][1]) * smoothstep(speeds[k][0] - soft / 2, speeds[k][0] + soft / 2, i - 0.5);
    sum[i] = sum[i - 1] + v;
  }
  return (t: number) => { const x = Math.min(n - 1.001, Math.max(0, t)), i = Math.floor(x); return from + sum[i] + (sum[i + 1] - sum[i]) * (x - i); };
}
/** Maju mengancam selangkah demi selangkah: jumlah langkah pada frame `t`, satu langkah tiap `every` frame. */
export const creep = (t: number, every = 14) => { const u = t / every, i = Math.floor(u); return i + smoothstep(0.1, 0.62, u - i); };

/**
 * Lintasan lonjong untuk kejar-kejaran keliling sesuatu. Letaknya diukur dalam putaran `s`: 0 di sisi −x, 0,25 di sisi penonton,
 * 0,5 di sisi +x, 0,75 di belakang. Sebelum `gate` jalurnya lurus dari −x, untuk rombongan yang datang dari luar. `lap` =
 * panjang satu putaran, meter.
 */
export class Oval {
  constructor(readonly x: number, readonly z: number, readonly a: number, readonly b: number, readonly gate = 0, readonly lap = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)))) {}
  /** Letak di putaran `s`, digeser `wide` meter ke luar. */
  at(s: number, wide = 0): [number, number] {
    const t = Math.PI - Math.max(this.gate, s) * TAU, x = this.x + (this.a + wide) * Math.cos(t), z = this.z + (this.b + wide * 0.8) * Math.sin(t);
    return [s < this.gate ? x + (s - this.gate) * this.lap : x, z];
  }
  /** Kamera pendamping orang di `p`: `ahead` meter di depannya, `out` meter di sisi luar lintasan, setinggi `y`. */
  beside(s: number, p: T.Vector3, ahead: number, out: number, y: number): V3 {
    const t = Math.PI - s * TAU, tx = this.a * Math.sin(t), tz = -this.b * Math.cos(t), n = Math.hypot(tx, tz) || 1;
    return [p.x + (tx * ahead - tz * out) / n, y, p.z + (tz * ahead + tx * out) / n];
  }
}

/* ───────── Badan ───────── */

/** Lari atau berjalan menyusuri jalur: badan condong, lengan memompa, kaki menyesuaikan sendiri. */
export function run(h: Human, t0: number, t1: number, way: Way, o: { lean?: number; arms?: 'pump' | 'up' | 'fist' } = {}) {
  let last = heading(way, t0);
  const yaw: number[] = [];
  for (let t = t0; t <= t1 + 1; t++) {
    let a = heading(way, t);
    while (a - last > 180) a -= 360;
    while (a - last < -180) a += 360;
    yaw.push((last = a));
  }
  const at = (t: number) => { const f = Math.max(0, Math.min(yaw.length - 1.001, t - t0)), i = Math.floor(f); return yaw[i] + (yaw[i + 1] - yaw[i]) * (f - i); };
  const opt = { set: true, in: 0, out: 0 }, up = o.arms === 'up';
  h.pose(t0 - 0.5, { ...flat, x: way(t0)[0], z: way(t0)[1], y: 0, hip: 0.9, lean: o.lean ?? 13, bend: 8, swing: up ? 0.3 : 1.7, high: 0.25, stance: 0.07 }, 1, 'cut');
  h.pose(t0 - 0.5, up ? { A: [0.42, 0.86, 0.15] } : o.arms === 'fist' ? { R: [0.35, 0.75, 0.3], L: [0.35, -0.5, 0.35] } : { A: [0.34, -0.5, 0.34] }, 1, 'cut');
  h.layer('x', t0 - 0.5, t1, (t) => way(t0 - 0.5 + t)[0], opt).layer('z', t0 - 0.5, t1, (t) => way(t0 - 0.5 + t)[1], opt).layer('yaw', t0 - 0.5, t1, (t) => at(t0 - 0.5 + t), opt);
  if (up) h.layer('hr', t0, t1, (t) => 10 * Math.sin(t * 1.1)).layer('lx', t0, t1, (t) => 0.2 * Math.sin(t * 1.3)).layer('rx', t0, t1, (t) => 0.2 * Math.sin(t * 1.3 + 2));
  return h;
}
/** Ayam berlari menyusuri jalur sambil mengepak marah. */
export function runHen(h: Hen, t0: number, t1: number, way: Way) {
  return h.pose(t0 - 0.5, { x: way(t0)[0], z: way(t0)[1], y: 0, up: 1, lid: 0.55, brow: -1, beak: 0.6, N: [0, -0.03, 0.09], pitch: 6, comb: 1, tail: 1, air: 0, hr: 0, sq: 0, W: 0.5 }, 1, 'cut')
    .layer('x', t0 - 0.5, t1, (t) => way(t0 - 0.5 + t)[0], true).layer('z', t0 - 0.5, t1, (t) => way(t0 - 0.5 + t)[1], true).layer('yaw', t0 - 0.5, t1, (t) => heading(way, t0 - 0.5 + t), true)
    .flap(t0, t1, 7, 0.5, 0.9).pose(t1 - 0.45, { x: way(t1)[0], z: way(t1)[1], yaw: heading(way, t1) }, 0.01, 'line');
}
/** Kakinya sudah berputar seperti roda, badannya belum ke mana-mana. Posenya memakai `air: 1`. */
export function wheel(h: Human, t0: number, t1: number, phase = 0) {
  const opt = { set: true, in: 1, out: 1 };
  for (const [q, k] of [['l', 0], ['r', 1]] as const) {
    const a = (t: number) => t * 1.05 + k * Math.PI + phase;
    h.layer(`${q}fz`, t0, t1, (t) => 0.62 * Math.sin(a(t)), opt).layer(`${q}fy`, t0, t1, (t) => -0.66 + 0.24 * Math.cos(a(t)), opt)
      .layer(`${q}fr`, t0, t1, (t) => Math.hypot(0.62 * Math.sin(a(t)), 0.66 - 0.24 * Math.cos(a(t))), opt).layer(`${q}ft`, t0, t1, (t) => 40 * Math.sin(a(t)), opt);
  }
  return h;
}
