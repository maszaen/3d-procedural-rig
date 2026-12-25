/** Benda lawakan: pai, telur, jagung, tomat, wig, payung, permen, gembok, percikan lengket. Bergaris tinta supaya terbaca dari jauh. */
import * as T from 'three';
import { mulberry32 } from '../sim/mathx';
import { Toy, toon, type P3 } from './toy';

const C = { cream: 0xfff4e2, crust: 0xd99a4a, dark: 0xb97b35, tin: 0xb9c0c8, red: 0xd8352c, pink: 0xf08aa0, green: 0x4f9a43, corn: 0xffcb2e, yolk: 0xffb81f, shell: 0xf4cf9f, gold: 0xf2b632, wood: 0xb98149, ink: 0x2a1d24 };

export function pie(o: { tin?: boolean; fill?: boolean } = {}) {
  const t = new Toy(0.0045), tin = toon(C.tin, { side: T.DoubleSide }), crust = toon(C.crust), cream = toon(C.cream), dark = toon(C.dark);
  if (o.tin !== false) t.lathe(tin, [[0, 0], [0.108, 0], [0.142, 0.042], [0.15, 0.042]]);
  if (o.fill !== false) {
    t.lathe(cream, [[0, 0.082], [0.05, 0.08], [0.1, 0.066], [0.132, 0.045]]);
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; t.ball(i % 2 ? crust : dark, [Math.cos(a) * 0.137, 0.047, Math.sin(a) * 0.137], [0.02, 0.014, 0.02], undefined, 12); }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 8 - r * 3; i++) { const a = (i / (8 - r * 3)) * Math.PI * 2 + r, d = 0.088 - r * 0.034; t.ball(cream, [Math.cos(a) * d, 0.082 + r * 0.013, Math.sin(a) * d], [0.024, 0.02, 0.024], undefined, 14); }
    t.ball(toon(C.red), [0, 0.128, 0], 0.017, undefined, 16);
  }
  return t.done();
}
/** Krim menempel di muka, matanya tidak tertutup. Ruang kepala: depan +z, jari-jari kepala 0,188. */
export function creamFace() {
  const t = new Toy(0.004), m = toon(C.cream), R = 0.19, rnd = mulberry32(4);
  const spots: Array<[number, number, number]> = [[0, -34, 0.062], [-24, -30, 0.055], [24, -30, 0.055], [-44, -16, 0.045], [44, -16, 0.045], [-12, -52, 0.05], [14, -50, 0.052], [0, -10, 0.03], [-34, -46, 0.04], [36, -44, 0.04], [0, 34, 0.05], [-26, 30, 0.045], [27, 31, 0.042], [-48, 14, 0.036], [49, 12, 0.036], [0, -66, 0.04]];
  for (const [yaw, pitch, r] of spots) { const a = (yaw * Math.PI) / 180, b = (pitch * Math.PI) / 180; t.ball(m, [Math.sin(a) * Math.cos(b) * R, Math.sin(b) * R, Math.cos(a) * Math.cos(b) * R], [r, r * (0.8 + rnd() * 0.3), r * 0.42], [-b, a, 0], 18); }
  return t.done();
}
/** Pai yang mendarat di lensa: krim bergulung, ceri, dan pinggiran kulit pai. Lebar 1 = selebar bingkai, menghadap +z.
 *  Warnanya rata tanpa cahaya, supaya sama sebelum dan sesudah potongan kamera di baliknya. */
export function lensPie() {
  const flat = (color: number) => new T.MeshBasicMaterial({ color, toneMapped: false }), cream = flat(C.cream), fold = flat(0xdcc094), light = flat(0xffffff), crust = flat(C.crust), dark = flat(C.dark), red = flat(C.red), t = new Toy(0.007), rnd = mulberry32(23);
  t.ball(cream, [0, 0, -0.08], [0.86, 0.6, 0.03], undefined, 64);
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; t.ball(i % 2 ? crust : dark, [Math.cos(a) * 0.86, Math.sin(a) * 0.6, -0.06], [0.075, 0.062, 0.03], undefined, 14); }
  const roll = (x: number, y: number, z: number, r: number) => {
    const turn = rnd() * 6.28, path = Array.from({ length: 26 }, (_, i): P3 => { const u = i / 25, a = turn + u * 10.4, d = r * (0.86 - 0.8 * u); return [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.92, z + 0.3 * r * Math.sqrt(1 - (0.86 - 0.8 * u) ** 2)]; });
    t.ball(cream, [x, y, z], [r, r * 0.92, r * 0.3], undefined, 30).tube(fold, path, r * 0.045, false, 90);
  };
  for (const [n, rx, ry, r, z] of [[15, 0.67, 0.44, 0.135, -0.05], [10, 0.43, 0.27, 0.13, -0.01], [5, 0.2, 0.12, 0.115, 0.03]]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + z * 7; roll(Math.cos(a) * rx, Math.sin(a) * ry, z, r * (0.92 + 0.16 * rnd())); }
  t.ball(red, [0, 0.01, 0.1], [0.088, 0.086, 0.05], undefined, 30).ball(light, [-0.03, 0.045, 0.14], [0.016, 0.022, 0.012], [0, 0, -0.6], 14).tube(dark, [[0.01, 0.08, 0.12], [0.03, 0.14, 0.13], [0.075, 0.18, 0.13]], 0.007);
  return t.done(false);
}
/** Cipratan lengket, menghadap +z. */
export function splat(color: number, r = 0.12, seed = 1) {
  const t = new Toy(0.004), m = toon(color), rnd = mulberry32(seed * 91 + 7);
  t.ball(m, [0, 0, 0], [r * 0.72, r * 0.7, r * 0.2], undefined, 20);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + rnd() * 0.4, d = r * (0.62 + 0.42 * rnd()), k = r * (0.17 + 0.16 * rnd()); t.ball(m, [Math.cos(a) * d, Math.sin(a) * d, 0], [k, k, k * 0.45], undefined, 12); }
  for (let i = 0; i < 3; i++) { const x = (i - 1) * r * 0.42, l = r * (0.55 + 0.6 * rnd()); t.ball(m, [x, -r * 0.55 - l * 0.4, 0.004], [r * 0.1, l * 0.62, r * 0.09], undefined, 12).ball(m, [x, -r * 0.55 - l, 0.006], r * 0.125, undefined, 12); }
  return t.done();
}
const eggLine = (r: number): Array<[number, number]> => Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI; return [Math.max(0.0001, Math.sin(a) * r * (1 - 0.13 * Math.cos(a - Math.PI))), -Math.cos(a) * r * 1.32]; });
export function egg(r = 0.036, color = C.shell) { return new Toy(0.0035).lathe(toon(color), eggLine(r)).done(); }
/** Telur pecah dua. `top` diangkat untuk memperlihatkan isinya. */
export function crackedEgg(r = 0.1) {
  const g = new T.Group(), m = toon(C.shell, { side: T.DoubleSide }), line = eggLine(r), zig = (up: boolean) => {
    const pts = line.filter(([, y]) => (up ? y > -r * 0.1 : y < r * 0.1)), geo = new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), 36), p = geo.attributes.position, edge = up ? 0 : pts.length - 1;
    for (let i = 0; i < p.count; i++) if (i % pts.length === edge) p.setY(i, p.getY(i) + (Math.floor(i / pts.length) % 2 ? 0.2 : -0.12) * r);
    geo.computeVertexNormals();
    return new Toy(0.004).add(m, geo).done();
  };
  const top = zig(true), low = zig(false);
  g.add(low, top);
  return { group: g, top, low };
}
export function corn() {
  const t = new Toy(0.0035), y = toon(C.corn), leaf = toon(C.green);
  t.ball(y, [0, 0, 0], [0.026, 0.026, 0.026], undefined, 14);
  for (let r = 0; r < 11; r++) { const x = -0.085 + r * 0.017, w = 0.026 * Math.sqrt(1 - (x / 0.115) ** 2); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + (r % 2) * 0.35; t.ball(y, [x, Math.cos(a) * w, Math.sin(a) * w], [0.0092, 0.0082, 0.0082], undefined, 8); } }
  for (let i = 0; i < 3; i++) { const a = i * 2.1; t.ball(leaf, [-0.1, Math.cos(a) * 0.022, Math.sin(a) * 0.022], [0.05, 0.016, 0.006], [a, 0, 0.35 * Math.cos(a)], 12); }
  t.rod(leaf, [-0.13, 0, 0], [-0.165, 0, 0], 0.009, 0.007);
  return t.done();
}
export const kernel = () => new Toy(0.003).ball(toon(C.corn), [0, 0.012, 0], [0.013, 0.016, 0.01], undefined, 14).done();
export function tomato() {
  const t = new Toy(0.0035);
  t.ball(toon(C.red), [0, 0, 0], [0.05, 0.043, 0.05], undefined, 20);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; t.ball(toon(C.green), [Math.cos(a) * 0.02, 0.042, Math.sin(a) * 0.02], [0.018, 0.004, 0.007], [0, -a, 0], 8); }
  return t.done();
}
/** Sanggul palsu besar dengan bunga dan bulu. Ruang kepala. */
export function wig(color = 0xd4552a) {
  const t = new Toy(0.005), m = toon(color), shine = toon(new T.Color(color).offsetHSL(0, 0.02, 0.09).getHex());
  t.add(m, new T.SphereGeometry(0.206, 30, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), [0, 0.012, -0.012], [-0.34, 0, 0]);
  for (const [y, r, z] of [[0.17, 0.135, -0.03], [0.255, 0.112, -0.035], [0.33, 0.085, -0.04]]) t.ball(m, [0, y, z], [r, r * 0.62, r], undefined, 24).ring(shine, [0, y + 0.004, z], r * 0.985, 0.008, [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) t.ball(m, [s * 0.185, -0.03 - i * 0.05, 0.02], [0.034 - i * 0.004, 0.03, 0.034 - i * 0.004], undefined, 14);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; t.ball(toon(C.red), [0.105 + Math.cos(a) * 0.026, 0.2 + Math.sin(a) * 0.026, 0.085], 0.019, undefined, 10); }
  t.ball(toon(C.gold), [0.105, 0.2, 0.103], 0.015, undefined, 10).ball(toon(0xf7e3a0), [-0.09, 0.36, -0.03], [0.02, 0.11, 0.008], [0.15, 0, 0.42], 14);
  return t.done();
}
export function parasol() {
  const t = new Toy(0.004), a = toon(0xf3a5b4, { side: T.DoubleSide }), b = toon(0xfff3e4, { side: T.DoubleSide }), N = 10;
  for (let i = 0; i < N; i++) t.add(i % 2 ? a : b, new T.LatheGeometry([[0.004, 0.96], [0.16, 0.92], [0.33, 0.83], [0.46, 0.7]].map(([x, y]) => new T.Vector2(x, y)), 4, (i / N) * Math.PI * 2, (Math.PI * 2) / N));
  t.rod(toon(C.wood), [0, 0, 0], [0, 1.0, 0], 0.011).tube(toon(C.wood), [[0, 0.02, 0], [0, -0.05, 0], [0.03, -0.09, 0], [0.065, -0.06, 0]], 0.011).ball(toon(C.gold), [0, 1.01, 0], 0.017, undefined, 10);
  return t.done();
}
export function lollipop(color = 0xe8465a) {
  const t = new Toy(0.004), r = toon(color), w = toon(0xffffff);
  t.rod(w, [0, 0, 0], [0, 0.22, 0], 0.008);
  t.add(r, new T.CylinderGeometry(0.082, 0.082, 0.028, 32), [0, 0.29, 0], [Math.PI / 2, 0, 0]);
  const path: P3[] = Array.from({ length: 40 }, (_, i) => { const a = i * 0.42, d = 0.008 + i * 0.0018; return [Math.cos(a) * d, 0.29 + Math.sin(a) * d, 0.016]; });
  t.tube(w, path, 0.0065, false, 90);
  return t.done();
}
export function rollingPin() { const t = new Toy(0.004), w = toon(C.wood), d = toon(0x8a5a30); return t.rod(w, [0, -0.13, 0], [0, 0.13, 0], 0.034, 0.034, 20).rod(d, [0, 0.13, 0], [0, 0.2, 0], 0.013).rod(d, [0, -0.13, 0], [0, -0.2, 0], 0.013).ball(d, [0, 0.205, 0], 0.017, undefined, 10).ball(d, [0, -0.205, 0], 0.017, undefined, 10).done(); }
export function slingshot() { const t = new Toy(0.0035), w = toon(C.wood); return t.rod(w, [0, -0.07, 0], [0, 0.03, 0], 0.012).rod(w, [0, 0.03, 0], [0.045, 0.1, 0], 0.01).rod(w, [0, 0.03, 0], [-0.045, 0.1, 0], 0.01).tube(toon(C.red), [[0.045, 0.095, 0], [0.02, 0.085, -0.07], [-0.02, 0.085, -0.07], [-0.045, 0.095, 0]], 0.005).done(); }
export function hoop(r = 0.34) { return new Toy(0.005).ring(toon(0xd9862f), [0, 0, 0], r, 0.014).done(); }
export function heart(color = 0xe9435b) {
  const s = new T.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.95, 0.12, -0.62, 0.85, 0, 0.38); s.bezierCurveTo(0.62, 0.85, 0.95, 0.12, 0, -0.5);
  return new Toy(0.05).shape(toon(color), s, 0.2, [0, 0, -0.1], undefined, 0.06).done(false);
}
/** Gembok besar. `shackle` diputar atau diangkat saat terbuka. Lubang kunci menghadap +x negatif (ke luar kandang). */
export function padlock() {
  const g = new T.Group(), b = new Toy(0.004), s = new Toy(0.004), gold = toon(C.gold), steel = toon(0x9aa2ad), dark = toon(C.ink);
  b.box(gold, [0, 0, 0], [0.06, 0.13, 0.13], 0.018).ball(dark, [-0.031, 0.012, 0], [0.005, 0.016, 0.016], undefined, 14).box(dark, [-0.031, -0.016, 0], [0.006, 0.036, 0.012]);
  s.add(steel, new T.TorusGeometry(0.043, 0.0125, 12, 24, Math.PI), [0, 0.09, 0], [0, Math.PI / 2, 0]).rod(steel, [0, 0.05, 0.043], [0, 0.09, 0.043], 0.0125).rod(steel, [0, 0.05, -0.043], [0, 0.09, -0.043], 0.0125);
  const shackle = s.done(); g.add(b.done(), shackle);
  return { group: g, shackle };
}
export function halo() { return new Toy(0.004).ring(toon(0xffe27a, { glow: 0.7 }), [0, 0, 0], 0.13, 0.013, [Math.PI / 2, 0, 0]).done(false); }
/** Bintang berputar di atas kepala, dipasang di ruang kepala. */
export function dizzyStars() {
  const g = new T.Group(), s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.014 : 0.034; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  for (let i = 0; i < 4; i++) { const o = new Toy(0.004).shape(toon(0xffd23f), s, 0.012, [0, 0, -0.006], undefined, 0.004).done(false), a = (i / 4) * Math.PI * 2; o.position.set(Math.cos(a) * 0.25, 0.02 * (i % 2), Math.sin(a) * 0.25); o.rotation.y = -a + Math.PI / 2; g.add(o); }
  return g;
}
/** Baki logam bundar, diameter 43 cm. */
export function tray() { return new Toy(0.004).lathe(toon(C.tin), [[0, 0], [0.2, 0], [0.215, 0.018], [0.205, 0.018], [0.19, 0.008], [0, 0.008]]).done(); }
/** Tiga pai bertumpuk di atas baki. */
export function pieTower() {
  const g = new T.Group();
  g.add(tray());
  for (const [y, x] of [[0.02, -0.01], [0.17, 0.012], [0.32, 0]]) { const p = pie(); p.position.set(x, y, 0); g.add(p); }
  return g;
}
/** Kunci emas besar, tergantung di cincinnya: lubang gantung di asal, gigi di bawah (31 cm). */
export function bigKey() {
  const gold = toon(C.gold), t = new Toy(0.0045);
  t.ring(gold, [0, 0, 0], 0.052, 0.009).ring(gold, [0, -0.098, 0], 0.036, 0.013, [0, Math.PI / 2, 0]).rod(gold, [0, -0.13, 0], [0, -0.3, 0], 0.013);
  t.box(gold, [0, -0.268, 0.03], [0.018, 0.022, 0.05], 0.003).box(gold, [0, -0.293, 0.026], [0.018, 0.018, 0.042], 0.003);
  return t.done();
}
/** Cermin tangan bundar, gagangnya di asal. */
export function handMirror() {
  const t = new Toy(0.004), g = toon(0xe0ab3f);
  return t.ring(g, [0, 0.14, 0], 0.085, 0.012).add(toon(0xcfe6f2), new T.CylinderGeometry(0.082, 0.082, 0.012, 26), [0, 0.14, 0], [Math.PI / 2, 0, 0]).rod(g, [0, 0.05, 0], [0, -0.08, 0], 0.013).done();
}
/** Bulu ayam selembar, tangkainya ke bawah. */
export function feather() { const g = new T.SphereGeometry(1, 14, 10); g.scale(0.026, 0.09, 0.007); return new Toy(0.003).add(toon(0xfdf6e8), g).rod(toon(0xcbb48e), [0, -0.12, 0], [0, -0.05, 0], 0.003).done(); }
/** Pengait karet suspender: penjepit emas dengan cincin di bawahnya. */
export function strapClip() { return new Toy(0.003).box(toon(C.gold), [0, 0, 0], [0.05, 0.06, 0.016], 0.006).ring(toon(C.tin), [0, -0.045, 0], 0.024, 0.007).done(); }
/** Sepasang karet suspender bergesper emas di badan orang. Ruang jaket (`wardrobe.jacket`). */
export function suspenders() {
  const t = new Toy(0.003), m = toon(0xc23b2c), b = toon(C.gold);
  for (const s of [-1, 1]) t.box(m, [s * 0.06, 0.02, 0.127], [0.028, 0.39, 0.012], 0.004, [0, 0, s * 0.06]).box(b, [s * 0.071, -0.14, 0.134], [0.034, 0.03, 0.01], 0.004).tube(m, [[s * 0.05, 0.2, 0.12], [s * 0.055, 0.225, 0.03], [s * 0.04, 0.2, -0.09], [-s * 0.05, -0.12, -0.118]], 0.0105);
  return t.done();
}
/** Benjol: gundukan sewarna kulit yang memerah ke ujungnya, jari-jari `r`. Ruang kepala, tumbuh ke +y. */
export function bump(r = 0.046) {
  const t = new Toy(0.0035);
  t.ball(toon(0xdca681), [0, 0, 0], [r, r * 0.62, r], undefined, 28).ball(toon(0xe19072), [0, r * 0.4, 0], [r * 0.72, r * 0.6, r * 0.72], undefined, 26);
  t.ball(toon(0xe4705c), [0, r * 0.82, 0], [r * 0.4, r * 0.34, r * 0.4], undefined, 22).ball(toon(0xffd9cc), [r * 0.16, r * 1.02, r * 0.16], [r * 0.1, r * 0.07, r * 0.1], undefined, 12);
  return t.done();
}
