/** Perlengkapan pasar dan pesta jalanan: lapak bertenda, bendera segitiga, balon, jemuran, banjo, jungkat-jungkit, sapu, tangga. */
import * as T from 'three';
import { mulberry32 } from '../sim/mathx';
import { lollipop } from './slapstick';
import { Toy, toon, type P3 } from './toy';

const WOOD = 0xb98149, DARK = 0x7a4f2e, CREAM = 0xfff3e0;
export const FAIR_COLORS = [0xe2483d, 0xf5b83d, 0x3f9f8f, 0x3f7fc4, 0xf08aa0, 0x7bb24a, 0xf0803c];

/** Satu bahan per warna, supaya ratusan buah menyatu jadi satu gambar. */
const paints = new Map<number, T.Material>();
const paint = (c: number) => { let m = paints.get(c); if (!m) paints.set(c, (m = toon(c))); return m; };
/** Buah dan sayur bulat, jari-jari meter. */
export type Fruit = 'apple' | 'orange' | 'lemon' | 'pumpkin' | 'melon' | 'tomato';
export function fruitInto(t: Toy, kind: Fruit, at: P3, r: number) {
  const m = { apple: 0xd9372c, orange: 0xf28a2a, lemon: 0xf7d043, pumpkin: 0xea7a24, melon: 0x5d9e45, tomato: 0xdf4030 }[kind];
  t.ball(paint(m), at, kind === 'lemon' ? [r * 1.15, r * 0.9, r * 0.9] : kind === 'pumpkin' ? [r * 1.15, r * 0.85, r * 1.15] : r, undefined, 14).rod(paint(0x5c7a34), [at[0], at[1] + r * 0.8, at[2]], [at[0] + r * 0.1, at[1] + r * 1.15, at[2]], r * 0.1, r * 0.07, 6);
}
export function fruit(kind: Fruit, r = 0.05) { const t = new Toy(0.0035); fruitInto(t, kind, [0, 0, 0], r); return t.done(); }

export interface Stall { group: T.Group; /** lipatan tenda depan, bergoyang */ flaps: T.Group[] }
/** Lapak pasar 2,3 × 1,2 m, muka menghadap +z. `goods` = isi peti dari kiri ke kanan. */
export function marketStall(o: { a?: number; b?: number; goods?: Fruit[]; seed?: number; w?: number } = {}): Stall {
  const w = o.w ?? 2.3, d = 1.15, group = new T.Group(), body = new Toy(0.006), wood = toon(WOOD), dark = toon(DARK), a = toon(o.a ?? 0xe2483d, { side: T.DoubleSide }), b = toon(o.b ?? CREAM, { side: T.DoubleSide }), rnd = mulberry32(o.seed ?? 3);
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) { body.rod(dark, [x, 0, d / 2 - 0.05], [x, 1.98, d / 2 - 0.05], 0.034); body.rod(dark, [x, 0, -d / 2 + 0.05], [x, 2.42, -d / 2 + 0.05], 0.034); }
  body.box(wood, [0, 0.82, 0.04], [w, 0.06, d * 0.86], 0.012).box(wood, [0, 0.44, d / 2 - 0.08], [w - 0.06, 0.68, 0.04], 0.01);
  for (let i = 0; i < 5; i++) body.box(dark, [-w / 2 + 0.24 + (i * (w - 0.48)) / 4, 0.44, d / 2 - 0.055], [0.035, 0.68, 0.02], 0.006);
  // Tenda miring bergaris.
  const N = 8, slope = Math.atan2(0.44, d + 0.42), len = Math.hypot(0.44, d + 0.42);
  for (let i = 0; i < N; i++) body.box(i % 2 ? a : b, [-w / 2 - 0.08 + ((i + 0.5) * (w + 0.16)) / N, 2.2, 0.16], [(w + 0.16) / N, 0.022, len], 0, [slope, 0, 0]);
  const goods = o.goods ?? ['apple', 'orange', 'lemon'], cw = (w - 0.16) / goods.length;
  goods.forEach((k, i) => {
    const x = -w / 2 + 0.08 + cw * (i + 0.5), r = k === 'pumpkin' || k === 'melon' ? 0.12 : 0.056;
    body.box(dark, [x, 0.9, 0.14], [cw - 0.05, 0.11, 0.62], 0.01, [0.22, 0, 0]);
    const nx = Math.max(1, Math.floor((cw - 0.08) / (r * 2.02))), nz = Math.max(1, Math.floor(0.56 / (r * 2.02)));
    for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) fruitInto(body, k, [x + (ix - (nx - 1) / 2) * r * 2.02 + (rnd() - 0.5) * 0.008, 0.955 + r * 0.7 - (iz - (nz - 1) / 2) * r * 2 * 0.22, 0.14 + (iz - (nz - 1) / 2) * r * 2.02], r);
    if (nx > 1 && nz > 1) for (let ix = 0; ix < nx - 1; ix++) for (let iz = 0; iz < nz - 1; iz++) if (rnd() > 0.35) fruitInto(body, k, [x + (ix + 0.5 - (nx - 1) / 2) * r * 2.02, 0.955 + r * 2.1 - (iz + 0.5 - (nz - 1) / 2) * r * 0.44, 0.14 + (iz + 0.5 - (nz - 1) / 2) * r * 2.02], r);
  });
  group.add(body.done(true, true));
  const flaps: T.Group[] = [];
  for (let i = 0; i < N; i++) {
    const s = new T.Shape(), fw = (w + 0.16) / N; s.moveTo(-fw / 2, 0); s.lineTo(fw / 2, 0); s.lineTo(fw / 2, -0.12); s.absarc(0, -0.12, fw / 2, 0, -Math.PI, true); s.lineTo(-fw / 2, 0);
    const f = new Toy(0.005).shape(i % 2 ? a : b, s, 0.012).done(); f.position.set(-w / 2 - 0.08 + (i + 0.5) * fw, 1.985, 0.16 + (Math.cos(slope) * len) / 2); group.add(f); flaps.push(f);
  }
  return { group, flaps };
}

/** Untai bendera segitiga dari a ke b, melendut. `wave(t)` mengibarkannya. */
export function bunting(a: P3, b: P3, o: { sag?: number; step?: number; size?: number; seed?: number } = {}) {
  const from = new T.Vector3(...a), to = new T.Vector3(...b), len = from.distanceTo(to), sag = o.sag ?? len * 0.08, step = o.step ?? 0.34, size = o.size ?? 0.26, n = Math.floor(len / step), g = new T.Group();
  const at = (u: number) => from.clone().lerp(to, u).add(new T.Vector3(0, -sag * 4 * u * (1 - u), 0)), dir = to.clone().sub(from).setY(0).normalize(), yaw = Math.atan2(-dir.z, dir.x);
  g.add(new Toy().tube(toon(0x6b4a33), Array.from({ length: 13 }, (_, i) => at(i / 12).toArray() as P3), 0.011, false, 30).done(false));
  const tri = new T.BufferGeometry(), seg = 5, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= seg; i++) { const v = i / seg, w = (size * 0.42) * (1 - v); pos.push(-w, -v * size, 0, w, -v * size, 0); if (i < seg) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  tri.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); tri.setIndex(idx); tri.computeVertexNormals();
  const flags = FAIR_COLORS.map((c, k) => { const m = new T.InstancedMesh(tri, toon(c, { side: T.DoubleSide }), Math.ceil(n / FAIR_COLORS.length) + 1); m.frustumCulled = false; m.castShadow = true; g.add(m); return { m, k }; });
  const M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), one = new T.Vector3(1, 1, 1);
  const wave = (t: number) => { for (const { m, k } of flags) { let c = 0; for (let i = k; i < n; i += FAIR_COLORS.length) m.setMatrixAt(c++, M.compose(at((i + 0.5) / n), q.setFromEuler(e.set(0.34 * Math.sin(t * 0.21 + i * 0.7) + 0.14 * Math.sin(t * 0.47 + i * 1.9), yaw, 0.08 * Math.sin(t * 0.17 + i))), one)); m.count = c; m.instanceMatrix.needsUpdate = true; } };
  wave(0);
  return { group: g, wave };
}

/** Seikat balon di ujung tali. Titik ikat di (0,0,0). */
export function balloons(n = 9, seed = 5) {
  const g = new T.Group(), rnd = mulberry32(seed), list: Array<{ o: T.Group; x: number; y: number; z: number; p: number }> = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = 0.12 + 0.3 * Math.sqrt(i / n), y = 1.0 + 0.62 * rnd(), c = FAIR_COLORS[i % FAIR_COLORS.length], o = new Toy(0.006).ball(toon(c), [0, 0.17, 0], [0.145, 0.175, 0.145], undefined, 20).ball(toon(0xffffff), [-0.05, 0.24, 0.115], [0.026, 0.04, 0.012], [0.3, -0.4, 0.4], 10).add(toon(c), new T.ConeGeometry(0.024, 0.035, 10), [0, -0.015, 0]).done();
    list.push({ o, x: Math.cos(a) * r, y, z: Math.sin(a) * r, p: rnd() * 6 }); g.add(o);
  }
  const strings = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)), new T.LineBasicMaterial({ color: 0x5b4a3c })); strings.frustumCulled = false; g.add(strings);
  const wave = (t: number, sx = 0, sz = 0) => { const p = strings.geometry.attributes.position as T.BufferAttribute; list.forEach((b, i) => { const x = b.x + 0.09 * Math.sin(t * 0.09 + b.p) + sx * b.y, z = b.z + 0.07 * Math.cos(t * 0.075 + b.p) + sz * b.y, y = b.y + 0.04 * Math.sin(t * 0.13 + b.p); b.o.position.set(x, y, z); b.o.rotation.set(-z * 0.5, 0, x * -0.5); p.setXYZ(i * 2, 0, 0, 0); p.setXYZ(i * 2 + 1, x, y - 0.03, z); }); p.needsUpdate = true; };
  wave(0);
  return { group: g, wave };
}

/** Jemuran: tali, dua tiang, dan kain yang berkibar. */
export function laundry(len = 3.4, seed = 2) {
  const g = new T.Group(), rnd = mulberry32(seed), t0 = new Toy(0.005), wood = toon(DARK), cloths: Array<{ geo: T.BufferGeometry; rest: Float32Array; p: number }> = [];
  for (const x of [-len / 2, len / 2]) t0.rod(wood, [x, 0, 0], [x, 2.15, 0], 0.035).rod(wood, [x, 2.05, -0.22], [x, 2.05, 0.22], 0.022);
  t0.tube(toon(0xd8c9a8), [[-len / 2, 2.05, 0], [0, 1.96, 0], [len / 2, 2.05, 0]], 0.008); g.add(t0.done());
  let x = -len / 2 + 0.2, i = 0;
  while (x < len / 2 - 0.35) {
    const w = [0.52, 0.34, 0.44, 0.3][i % 4], h = [0.82, 0.62, 0.5, 0.74][i % 4], geo = new T.PlaneGeometry(w, h, 6, 8); geo.translate(0, -h / 2, 0);
    const m = new T.Mesh(geo, toon([CREAM, 0x5a8fd0, 0xf2a0ae, 0xf3c14c][i % 4], { side: T.DoubleSide })); m.position.set(x + w / 2, 2.0 - 0.035 * (1 - Math.abs((x + w / 2) / (len / 2))), 0); m.castShadow = true; g.add(m);
    cloths.push({ geo, rest: (geo.attributes.position.array as Float32Array).slice(), p: rnd() * 6 }); x += w + 0.1; i++;
  }
  const wave = (t: number) => { for (const c of cloths) { const p = c.geo.attributes.position as T.BufferAttribute; for (let k = 0; k < p.count; k++) { const y = c.rest[k * 3 + 1], xx = c.rest[k * 3], a = Math.min(1, -y / 0.6); p.setXYZ(k, xx, y + 0.05 * a * a, a * (0.15 * Math.sin(t * 0.24 + c.p + xx * 4) + 0.08 * Math.sin(t * 0.52 + c.p - y * 6)) + 0.12 * a * a); } p.needsUpdate = true; c.geo.computeVertexNormals(); } };
  wave(0);
  return { group: g, wave };
}

/** Banjo, badan bundar di asal, gagang ke +x. */
export function banjo() { const t = new Toy(0.004), w = toon(WOOD), d = toon(DARK); t.add(d, new T.CylinderGeometry(0.15, 0.15, 0.055, 28), [0, 0, 0], [Math.PI / 2, 0, 0]).add(toon(0xfff6e4), new T.CylinderGeometry(0.134, 0.134, 0.06, 28), [0, 0, 0.002], [Math.PI / 2, 0, 0]).box(w, [0.36, 0, 0.012], [0.46, 0.042, 0.026], 0.008).box(d, [0.63, 0, 0.01], [0.11, 0.062, 0.02], 0.01); for (const y of [-0.012, 0, 0.012]) t.rod(toon(0xe9e2cf), [-0.08, y, 0.036], [0.6, y, 0.032], 0.0016, 0.0016, 5); return t.done(); }
/** Sapu lidi: pegangan di y = 1,35, ujung sapu di lantai. */
export function broom() { const t = new Toy(0.004), s = toon(0xe0b355); t.rod(toon(WOOD), [0, 0.3, 0], [0, 1.4, 0], 0.014).add(s, new T.CylinderGeometry(0.035, 0.13, 0.32, 12), [0, 0.16, 0], [0, 0, 0], [1, 1, 0.45]).box(toon(0xc23b2c), [0, 0.27, 0], [0.11, 0.022, 0.06], 0.006); return t.done(); }
/** Tangga kayu sepanjang `h`, berdiri di asal ke +y. */
export function ladder(h = 2.6) { const t = new Toy(0.004), w = toon(WOOD); for (const x of [-0.19, 0.19]) t.box(w, [x, h / 2, 0], [0.045, h, 0.06], 0.01); for (let y = 0.25; y < h - 0.1; y += 0.3) t.rod(w, [-0.18, y, 0], [0.18, y, 0], 0.016); return t.done(); }
/** Kipas tangan. */
export function handFan(color = 0xf08aa0) { const s = new T.Shape(); s.moveTo(0, 0); s.absarc(0, 0, 0.19, Math.PI * 0.18, Math.PI * 0.82, false); s.lineTo(0, 0); return new Toy(0.004).shape(toon(color, { side: T.DoubleSide }), s, 0.006).rod(toon(DARK), [0, -0.05, 0.003], [0, 0.05, 0.003], 0.008).done(); }
/** Jungkat-jungkit di atas tong: papan 3 m, porosnya di y = 0,62. */
export function seesaw() { const base = new Toy(0.006), plank = new Toy(0.005); base.lathe(toon(WOOD), [[0, 0], [0.24, 0], [0.3, 0.3], [0.24, 0.6], [0, 0.6]]).ring(toon(0x555a63), [0, 0.12, 0], 0.27, 0.012, [Math.PI / 2, 0, 0]).ring(toon(0x555a63), [0, 0.48, 0], 0.27, 0.012, [Math.PI / 2, 0, 0]); plank.box(toon(0xe2483d), [0, 0.02, 0], [3.0, 0.05, 0.3], 0.015); for (const x of [-1.25, 1.25]) plank.rod(toon(DARK), [x * 0.82, 0.04, -0.12], [x * 0.82, 0.26, -0.12], 0.014).rod(toon(DARK), [x * 0.82, 0.04, 0.12], [x * 0.82, 0.26, 0.12], 0.014).rod(toon(DARK), [x * 0.82, 0.25, -0.14], [x * 0.82, 0.25, 0.14], 0.016); const group = new T.Group(), p = plank.done(); p.position.y = 0.62; group.add(base.done(), p); return { group, plank: p }; }
/** Tumpukan jerami, tong, dan peti untuk mengisi sudut jalan. */
export function strawBale() { const t = new Toy(0.006), s = toon(0xe7bd5c), d = toon(0xb98a35), rnd = mulberry32(8); t.box(s, [0, 0.24, 0], [0.95, 0.48, 0.55], 0.05); for (const x of [-0.24, 0.24]) t.box(d, [x, 0.24, 0], [0.03, 0.495, 0.565], 0.01); for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * 0.9, z = (rnd() - 0.5) * 0.5; t.rod(s, [x, 0.47, z], [x + (rnd() - 0.5) * 0.14, 0.53, z + (rnd() - 0.5) * 0.14], 0.005, 0.003, 5); } return t.done(true, true); }
/** Burung kecil yang terbang: sayapnya diputar lewat `flap`. */
export function bird(color = 0x4a4f5c) { const g = new T.Group(), body = new Toy(0.006).ball(toon(color), [0, 0, 0], [0.055, 0.05, 0.12], undefined, 12).add(toon(0xf0a030), new T.ConeGeometry(0.014, 0.05, 8), [0, 0, 0.14], [Math.PI / 2, 0, 0]).box(toon(color), [0, 0, -0.14], [0.06, 0.01, 0.09]).done(false), wings = [-1, 1].map((s) => { const w = new T.Group(), sh = new T.Shape(); sh.moveTo(0, -0.05); sh.quadraticCurveTo(0.16, -0.08, 0.3, 0.05); sh.quadraticCurveTo(0.14, 0.06, 0, 0.07); const m = new Toy(0.004).shape(toon(color, { side: T.DoubleSide }), sh, 0.006, [0, 0, 0], [Math.PI / 2, 0, 0]).done(false); if (s < 0) m.scale.x = -1; w.add(m); g.add(w); return w; }); g.add(body); return { group: g, flap(a: number) { wings[0].rotation.z = -a; wings[1].rotation.z = a; } }; }
/** Gelas bir kayu berbusa, dasarnya di asal, gagang ke +x. */
export function mug() { return new Toy(0.004).lathe(toon(0xd9a35a), [[0, 0], [0.045, 0], [0.05, 0.1], [0.048, 0.1]]).ball(toon(0xfff6e4), [0, 0.1, 0], [0.047, 0.025, 0.047], undefined, 14).ring(toon(WOOD), [0.062, 0.05, 0], 0.026, 0.007).done(); }
/** Palu tukang, digenggam di asal, kepalanya di atas. */
export function hammer() { return new Toy(0.004).rod(toon(WOOD), [0, -0.1, 0], [0, 0.2, 0], 0.013).box(toon(0x6d727d), [0, 0.21, 0.01], [0.045, 0.05, 0.13], 0.008).done(); }
/** Satu batang egrang, ujungnya di asal. Pijakannya di tinggi `step`. */
export function stilt(step = 0.62) { return new Toy(0.004).rod(toon(0xc79255), [0, 0, 0], [0, 1.75, 0], 0.02).box(toon(0x8a5a30), [0, step - 0.03, 0.04], [0.05, 0.05, 0.13], 0.01).done(); }
/** Tiang berbalut jerami penuh permen, tradisi penjual keliling. Ujung bawahnya di asal, tinggi 2,4 m. */
export function candyRack() {
  const g = new T.Group(), t = new Toy(0.005), hues = [0xe8465a, 0xf5b83d, 0x3f9f8f, 0x4a8fe0, 0xf08aa0, 0x7bb24a];
  t.rod(toon(WOOD), [0, 0, 0], [0, 2.42, 0], 0.022).lathe(toon(0xe7bd5c), [[0, 1.72], [0.085, 1.74], [0.105, 2.0], [0.09, 2.3], [0, 2.34]]);
  t.ring(toon(0xc23b2c), [0, 1.8, 0], 0.094, 0.01, [Math.PI / 2, 0, 0]).ring(toon(0xc23b2c), [0, 2.22, 0], 0.097, 0.01, [Math.PI / 2, 0, 0]);
  g.add(t.done());
  for (let i = 0; i < 11; i++) {
    const o = lollipop(hues[i % 6]), a = i * 2.4;
    o.position.set(Math.cos(a) * 0.08, 1.84 + 0.045 * i, Math.sin(a) * 0.08);
    o.rotation.set(0, -a, 0); o.rotateZ(-0.95); o.scale.setScalar(0.95);
    g.add(o);
  }
  return g;
}
