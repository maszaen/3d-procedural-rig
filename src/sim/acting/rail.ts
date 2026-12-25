/**
 * Nilai yang meluncur lewat beberapa kunci tanpa berhenti di tiap kuncinya, dan kamera yang mengitari orang. Waktu dalam frame
 * akting, sudut dalam derajat.
 *
 *   const keliling = orbit(head(jack), { angle: rail([[f(0), 15], [f(90), 30], [f(200), 170]]), r: rail([...]), y: rail([...]) });
 *   cam: [{ f: 0, eye: keliling, at: head(jack), mm: 40, via: 'line' }, { f: 200, eye: keliling, at: head(jack) }]
 */
import type { Vector3 } from 'three';
import type { V3 } from './human';

type Fn = (t: number) => number;

/** Kurva mulus lewat kunci [frame, nilai], tidak pernah melewati kuncinya. Mulai dan berakhir pelan. */
export function rail(keys: Array<[t: number, v: number]>): Fn {
  const n = keys.length, x = keys.map((k) => k[0]), y = keys.map((k) => k[1]), m = new Array<number>(n).fill(0), slope = (i: number) => (y[i + 1] - y[i]) / Math.max(1e-6, x[i + 1] - x[i]);
  for (let i = 1; i < n - 1; i++) { const a = slope(i - 1), b = slope(i), p = x[i] - x[i - 1], q = x[i + 1] - x[i]; m[i] = a * b <= 0 ? 0 : (3 * (p + q)) / ((2 * q + p) / a + (q + 2 * p) / b); }
  return (t) => {
    if (t <= x[0]) return y[0];
    if (t >= x[n - 1]) return y[n - 1];
    let i = 0;
    while (t > x[i + 1]) i++;
    const h = x[i + 1] - x[i], u = (t - x[i]) / h, u2 = u * u, u3 = u2 * u;
    return y[i] * (2 * u3 - 3 * u2 + 1) + h * m[i] * (u3 - 2 * u2 + u) + y[i + 1] * (3 * u2 - 2 * u3) + h * m[i + 1] * (u3 - u2);
  };
}
/** Titik yang meluncur lewat beberapa kunci [frame, titik]. Kuncinya boleh titik yang bergerak. */
export function path(keys: Array<[t: number, at: V3 | ((t: number) => Vector3 | V3)]>): (t: number) => V3 {
  const at = (p: V3 | ((t: number) => Vector3 | V3), t: number): V3 => { const q = typeof p === 'function' ? p(t) : p; return Array.isArray(q) ? q : [q.x, q.y, q.z]; };
  // Bobot tiap kunci juga kurva mulus, jadi sasaran yang bergerak tetap diikuti selama perpindahannya.
  const w = keys.map((_, i) => rail(keys.map(([t], j) => [t, i === j ? 1 : 0])));
  return (t) => {
    const out: V3 = [0, 0, 0];
    let sum = 0;
    keys.forEach(([, p], i) => { const k = w[i](t); if (k < 1e-6) return; const q = at(p, t); sum += k; for (let c = 0; c < 3; c++) out[c] += q[c] * k; });
    return [out[0] / sum, out[1] / sum, out[2] / sum];
  };
}
/** Letak kamera yang mengitari `center`: sudut 0 = dari −z, 90 = dari +x, 180 = dari +z. `y` = tinggi mata di ruang set. */
export const orbit = (center: V3 | ((t: number) => Vector3), o: { angle: Fn; r: Fn; y: Fn }) => (t: number): V3 => {
  const c = typeof center === 'function' ? center(t) : { x: center[0], z: center[2] }, a = (o.angle(t) * Math.PI) / 180, r = o.r(t);
  return [c.x + Math.sin(a) * r, o.y(t), c.z - Math.cos(a) * r];
};
