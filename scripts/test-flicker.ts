/** Tidak ada dua muka beda bahan yang berimpit di kota: muka seperti itu berebut tampil dan berkedip saat kamera bergerak.
 *  npm test flicker              semua yang tersisa disebut dengan letaknya */
import assert from 'node:assert/strict';
import * as T from 'three';
import { Kit, type MatKey } from '../src/sim/kit';
import type { Stamp } from '../src/sim/stamps';
import { Terrain } from '../src/sim/terrain';
import { buildTown } from '../src/sim/town';

/** Sebidang kalau jaraknya di bawah ini (m), dan dianggap mengganggu kalau tumpukannya lebih luas dari ini (m2). */
const CLOSE = 0.0012, SMALL = 0.02, CELL = 6;
interface Face { id: number; mat: string; n: number[]; d: number; tris: number[][]; box: number[] }
interface Plane { n: number[]; tris: number[][] }

const paper = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? (() => ({ width: 10 })) : (() => ({ addColorStop() {} }))), set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => paper }) } });

/* ── semua bidang datar yang digambar ── */
const known = new WeakMap<Stamp, Plane[]>(), faces: Face[] = [], solids: Array<{ inv: T.Matrix4; box: number[] }> = [];
function planes(s: Stamp) {
  const old = known.get(s);
  if (old) return old;
  const by = new Map<string, Plane>(), [a, b, c, n] = Array.from({ length: 4 }, () => new T.Vector3());
  for (let i = 0; i < s.pos.length; i += 9) {
    a.fromArray(s.pos, i);
    b.fromArray(s.pos, i + 3);
    c.fromArray(s.pos, i + 6);
    if (n.copy(b).sub(a).cross(c.clone().sub(a)).length() < 1e-9) continue;
    n.normalize();
    const k = [n.x, n.y, n.z, n.dot(a)].map((v) => Math.round(v * 500)).join();
    (by.get(k) ?? by.set(k, { n: n.toArray(), tris: [] }).get(k)!).tris.push([...a.toArray(), ...b.toArray(), ...c.toArray()]);
  }
  known.set(s, [...by.values()]);
  return known.get(s)!;
}
const grow = (box: number[], v: T.Vector3) => { for (let q = 0; q < 3; q++) { const e = v.getComponent(q); box[q] = Math.min(box[q], e); box[q + 3] = Math.max(box[q + 3], e); } };
let id = 0;
(Kit.prototype as unknown as { put: unknown }).put = function (this: { frameM: T.Matrix4 }, mat: MatKey, s: Stamp, sx: number, sy: number, sz: number, x: number, y: number, z: number, rx: number, ry: number, rz: number) {
  const me = id++, m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz)).premultiply(this.frameM);
  const turn = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3(), n = new T.Vector3(), all = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9], list = planes(s);
  for (const p of list) {
    if (list.length > 60 && p.tris.length < 6) continue; // sisi tabung dan bola
    n.fromArray(p.n).applyMatrix3(turn).normalize();
    const f: Face = { id: me, mat, n: n.toArray(), d: 0, box: [9e9, 9e9, 9e9, -9e9, -9e9, -9e9], tris: p.tris.map((t) => [0, 3, 6].flatMap((k) => { v.fromArray(t, k).applyMatrix4(m); return v.toArray(); })) };
    for (const t of f.tris) for (let k = 0; k < 9; k += 3) (grow(f.box, v.fromArray(t, k)), grow(all, v));
    f.d = n.x * f.tris[0][0] + n.y * f.tris[0][1] + n.z * f.tris[0][2];
    faces.push(f);
  }
  if (list.length === 6 && s.pos.length === 108) solids.push({ inv: m.clone().invert(), box: all });
};
buildTown(new Kit(new Terrain(), true));
assert.ok(faces.length > 500000, `${faces.length} bidang`);

/* ── pasangan yang sebidang, searah, dan bertumpuk ── */
const main = (n: number[]) => { const a = n.map(Math.abs); return a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2; };
const cells = new Map<string, number[]>(), into = (map: Map<string, number[]>, k: string, i: number) => (map.get(k) ?? map.set(k, []).get(k)!).push(i);
faces.forEach((f, i) => {
  if (f.n[1] < -0.7 && f.box[4] < 1.2) return; // menghadap tanah
  const q = f.n.map((v) => Math.round(v * 40)).join(), a = main(f.n), u = (a + 1) % 3, w = (a + 2) % 3;
  for (let g = Math.floor(f.box[u] / CELL); g <= Math.floor(f.box[u + 3] / CELL); g++) for (let h = Math.floor(f.box[w] / CELL); h <= Math.floor(f.box[w + 3] / CELL); h++)
    for (const e of [Math.floor(f.d / 0.02), Math.floor(f.d / 0.02 + 0.5) + 0.5]) into(cells, `${q}|${e}|${g},${h}`, i);
});
const grid = new Map<string, number[]>();
solids.forEach(({ box }, i) => { for (let x = Math.floor(box[0] / CELL); x <= Math.floor(box[3] / CELL); x++) for (let z = Math.floor(box[2] / CELL); z <= Math.floor(box[5] / CELL); z++) into(grid, `${x},${z}`, i); });
const spot = new T.Vector3();
/** Titik ini tertutup benda lain, jadi mukanya tidak pernah kelihatan. */
const hidden = (p: number[]) => (grid.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[2] / CELL)}`) ?? []).some((i) => {
  const s = solids[i];
  if (p[1] < s.box[1] || p[1] > s.box[4]) return false;
  spot.fromArray(p).applyMatrix4(s.inv);
  return Math.max(Math.abs(spot.x), Math.abs(spot.y), Math.abs(spot.z)) < 0.4999;
});
type P2 = [number, number];
const area = (p: P2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0) / 2;
function clip(poly: P2[], a: P2, b: P2) {
  const out: P2[] = [], side = (p: P2) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
    if (sp >= 0) out.push(p);
    if (sp * sq < 0) out.push([p[0] + ((q[0] - p[0]) * sp) / (sp - sq), p[1] + ((q[1] - p[1]) * sp) / (sp - sq)]);
  });
  return out;
}
const seen = new Set<string>(), found: string[] = [];
let sum = 0;
for (const list of cells.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
  const a = faces[list[i]], b = faces[list[j]];
  if (a.mat === b.mat || Math.abs(a.d - b.d) > CLOSE || a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2] < 0.99999) continue;
  if ([0, 1, 2].some((k) => a.box[k] > b.box[k + 3] + CLOSE || b.box[k] > a.box[k + 3] + CLOSE)) continue;
  const key = `${Math.min(list[i], list[j])}|${Math.max(list[i], list[j])}`;
  if (seen.has(key)) continue;
  seen.add(key);
  const m = main(a.n), u = (m + 1) % 3, w = (m + 2) % 3, flat = (t: number[]) => { const p = [0, 3, 6].map((k): P2 => [t[k + u], t[k + w]]); return area(p) < 0 ? p.reverse() : p; };
  let open = 0, at: number[] = [];
  for (const s of a.tris) for (const t of b.tris) {
    let p = flat(s);
    const q = flat(t);
    for (let k = 0; k < 3 && p.length; k++) p = clip(p, q[k], q[(k + 1) % 3]);
    const size = p.length > 2 ? area(p) / Math.abs(a.n[m]) : 0;
    if (size < 1e-5) continue;
    const mid = [0, 0, 0];
    for (const c of p) (mid[u] += c[0] / p.length), (mid[w] += c[1] / p.length);
    mid[m] = (a.d - a.n[u] * mid[u] - a.n[w] * mid[w]) / a.n[m];
    const eye = mid.map((c, k) => c + a.n[k] * 0.012);
    if (!hidden(eye)) (open += size), (at = eye);
  }
  sum += open;
  if (open > SMALL) found.push(`${open.toFixed(2)} m2 ${a.mat} dan ${b.mat} di (${at.map((c) => c.toFixed(1)).join(', ')})`);
}
assert.deepEqual(found, [], 'muka yang berimpit');
assert.ok(sum < 1.6, `sisa kecil ${sum.toFixed(2)} m2`);
console.log(`ok   ${id} bentuk, ${faces.length} bidang, tidak ada yang berkedip (sisa ${(sum * 1e4).toFixed(0)} cm2)`);
