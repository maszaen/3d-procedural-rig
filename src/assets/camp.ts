/** Kemah orang yang hidup sendirian di alam: lampu bergagang tanduk rusa, kulit yang diregang, alas tidur, periuk di atas api, dan jemuran daging. */
import * as T from 'three';
import { mulberry32 } from '../sim/mathx';
import { toon, Toy, type P3 } from './toy';

const TAU = Math.PI * 2;
/** Tekstur kulit binatang: pinggirnya pucat, punggungnya gelap, dengan serat bulu yang searah. */
function peltMap(color: number, seed: number, spots = 0) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 320;
  const g = c.getContext('2d')!, rnd = mulberry32(seed), base = new T.Color(color), css = (k: number) => `#${base.clone().multiplyScalar(k).getHexString()}`;
  g.fillStyle = css(1); g.fillRect(0, 0, 256, 320);
  const back = g.createLinearGradient(0, 0, 256, 0); back.addColorStop(0.2, 'rgba(0,0,0,0)'); back.addColorStop(0.5, 'rgba(30,16,8,.5)'); back.addColorStop(0.8, 'rgba(0,0,0,0)'); g.fillStyle = back; g.fillRect(0, 0, 256, 320);
  for (let i = 0; i < 2600; i++) { const x = rnd() * 256, y = rnd() * 320, l = 5 + rnd() * 11, a = (x - 128) / 330; g.strokeStyle = rnd() < 0.5 ? css(0.72 + 0.2 * rnd()) : css(1.08 + 0.18 * rnd()); g.globalAlpha = 0.35; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * a, y + l); g.stroke(); }
  g.globalAlpha = 0.75; g.fillStyle = css(1.5); for (let i = 0; i < spots; i++) { const s = rnd() < 0.5 ? -1 : 1; g.beginPath(); g.ellipse(128 + s * (26 + rnd() * 62), 60 + rnd() * 210, 4 + rnd() * 4, 5 + rnd() * 4, 0, 0, TAU); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
/** Garis tepi kulit binatang yang dibentang: leher, empat kaki, dan ekornya. Koordinat -0,5..0,5 kali -0,5..0,5. */
const HIDE: Array<[number, number]> = [[0, 0.5], [0.1, 0.47], [0.13, 0.36], [0.24, 0.35], [0.44, 0.45], [0.49, 0.37], [0.34, 0.2], [0.33, 0.02], [0.34, -0.15], [0.47, -0.36], [0.4, -0.46], [0.22, -0.32], [0.09, -0.36], [0.04, -0.5]];
const outline = () => new T.CatmullRomCurve3([...HIDE, [-0.04, -0.5], ...HIDE.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])].map(([x, y]) => new T.Vector3(x, y, 0)), true, 'catmullrom', 0.35);

export interface AntlerLamp { o: T.Group; /** titik pegangannya, titik api, dan alasnya dari pegangannya */ grip: P3; flame: P3; foot: number; burn(level: number, t: number, glare?: number): void }
/**
 * Lampu pemburu: rumah besi segi empat berkaca, atapnya berlubang bintang, dan pegangannya sepotong tanduk rusa. Titik nolnya di
 * pegangannya. Bisa digantung di tangan atau berdiri di lantai, alasnya `foot` di bawah pegangannya.
 */
export function antlerLamp(): AntlerLamp {
  const t = new Toy(0.0022), iron = toon(0x5b4a3c), rust = toon(0x8a5a38), horn = toon(0xe3d3b2), tip = toon(0xb79d74), y0 = -0.355, half = 0.062, o = new T.Group();
  // Pegangan: tanduk melengkung dengan satu cabang, diikat kawat ke atapnya.
  t.tube(horn, [[-0.086, -0.052, 0], [-0.072, -0.012, 0.004], [-0.03, 0.008, 0.004], [0.02, 0.007, 0], [0.066, -0.012, -0.004], [0.084, -0.05, 0]], 0.0105); t.rod(horn, [0.052, -0.004, -0.002], [0.09, 0.034, 0.008], 0.0085, 0.003); t.ball(tip, [0.09, 0.034, 0.008], 0.0036); t.ball(tip, [-0.086, -0.054, 0], 0.012); t.ball(tip, [0.084, -0.052, 0], 0.012);
  for (const s of [-1, 1]) t.tube(iron, [[s * 0.083, -0.05, 0], [s * 0.075, -0.085, 0], [s * 0.052, -0.118, 0]], 0.0034, false, 12);
  // Atap limas, cerobong, dan alasnya.
  t.add(rust, new T.CylinderGeometry(0.026, 0.094, 0.05, 4, 1), [0, -0.125, 0], [0, Math.PI / 4, 0]); t.add(iron, new T.CylinderGeometry(0.095, 0.095, 0.008, 4, 1), [0, -0.153, 0], [0, Math.PI / 4, 0]); t.rod(rust, [0, -0.1, 0], [0, -0.078, 0], 0.022, 0.018); t.rod(iron, [0, -0.08, 0], [0, -0.074, 0], 0.03, 0.024);
  t.box(rust, [0, y0 + 0.012, 0], [half * 2 + 0.026, 0.024, half * 2 + 0.026], 0.004); t.box(iron, [0, y0 + 0.027, 0], [half * 2 + 0.012, 0.008, half * 2 + 0.012], 0.002);
  for (const x of [-1, 1]) for (const z of [-1, 1]) t.rod(iron, [x * half, y0 + 0.03, z * half], [x * half, -0.155, z * half], 0.0052);
  for (const s of [-1, 1]) for (const [a, b] of [[[-half, s * half], [half, s * half]], [[s * half, -half], [s * half, half]]] as Array<[[number, number], [number, number]]>) t.rod(iron, [a[0], y0 + 0.1, a[1]], [b[0], y0 + 0.1, b[1]], 0.0022);
  t.lathe(rust, [[0, 0], [0.03, 0], [0.032, 0.018], [0.014, 0.026], [0.012, 0.034], [0, 0.034]], [0, y0 + 0.03, 0]);
  o.add(t.done(true, false));
  // Lubang bintang di atapnya ikut menyala.
  const star = new T.MeshBasicMaterial({ color: 0xffc66a }), dot = new T.CircleGeometry(0.0055, 5), spark = new T.MeshBasicMaterial({ color: 0xffe2a0 });
  for (let i = 0; i < 4; i++) { const m = new T.Mesh(dot, star), a = (i * Math.PI) / 2; m.position.set(Math.sin(a) * 0.0445, -0.121, Math.cos(a) * 0.0445); m.rotation.set(-0.72, a, 0, 'YXZ'); o.add(m); }
  const flame = new T.Mesh(new T.SphereGeometry(1, 16, 12), spark), core = new T.Mesh(new T.SphereGeometry(1, 12, 10), new T.MeshBasicMaterial({ color: 0xfff6d8 })), glass = new T.Mesh(new T.BoxGeometry(half * 2 - 0.004, 0.165, half * 2 - 0.004), new T.MeshBasicMaterial({ color: 0xffb35a, transparent: true, opacity: 0.2, depthWrite: false, blending: T.AdditiveBlending }));
  glass.position.y = y0 + 0.114; o.add(flame, core, glass);
  const halo = new T.Sprite(new T.SpriteMaterial({ map: haloMap(), color: 0xffb052, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending })); halo.position.y = y0 + 0.115; o.add(halo);
  const burn = (level: number, time: number, glare = 1) => {
    const k = Math.max(0, level), a = 1 + 0.1 * Math.sin(time * 0.71) + 0.07 * Math.sin(time * 1.93 + 1), x = 0.004 * Math.sin(time * 0.47);
    flame.scale.set(0.013 * k, 0.03 * k * a, 0.013 * k); flame.position.set(x, y0 + 0.088 + 0.012 * a, 0); core.scale.set(0.007 * k, 0.014 * k * a, 0.007 * k); core.position.set(x * 0.6, y0 + 0.08, 0);
    halo.scale.setScalar(0.62 * glare * (0.4 + 0.6 * k) * (0.96 + 0.04 * a)); halo.material.opacity = Math.min(1, 0.5 * k * Math.sqrt(glare)); glass.material.opacity = 0.05 + 0.2 * k; star.color.setHex(0xffc66a).multiplyScalar(0.15 + 0.85 * k); flame.visible = core.visible = halo.visible = k > 0.02;
  };
  burn(1, 0);
  return { o, grip: [0, 0, 0], flame: [0, y0 + 0.1, 0], foot: -y0, burn };
}
let haloTex: T.CanvasTexture | undefined;
function haloMap() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 2, 64, 64, 63);
  r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.18, 'rgba(255,255,255,.42)'); r.addColorStop(0.5, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return (haloTex = new T.CanvasTexture(c));
}

/** Kulit binatang yang diregang di bingkai kayu untuk dikeringkan. Berdiri di lantai, menghadap +z, condong ke belakang. */
export function hideFrame({ w = 1.05, h = 1.45, color = 0x9b6b42, seed = 3, spots = 0 }: { w?: number; h?: number; color?: number; seed?: number; spots?: number } = {}) {
  const t = new Toy(0.004), rnd = mulberry32(seed), wood = toon(0x8c6a48), dark = toon(0x6c4e34), cord = toon(0xd9c39a), g = new T.Group(), mid = h * 0.54, j = () => 0.03 * (rnd() - 0.5);
  for (const s of [-1, 1]) t.rod(wood, [s * w * 0.5 + j(), 0, j()], [s * w * 0.47 + j(), h, j()], 0.026, 0.02);
  t.rod(dark, [-w * 0.6, h * 0.95, 0.022], [w * 0.6, h * 0.955 + j(), 0.022], 0.021, 0.019); t.rod(dark, [-w * 0.6, h * 0.13, 0.022], [w * 0.6, h * 0.125 + j(), 0.022], 0.022, 0.02); t.rod(wood, [0, h * 0.9, -0.02], [0, 0, -h * 0.36], 0.02, 0.023);
  for (const s of [-1, 1]) for (const y of [0.13, 0.95]) t.ring(cord, [s * w * 0.485, h * y, 0.012], 0.034, 0.007, [0, 0, 0]);
  const pw = w * 0.86, ph = h * 0.74, line = outline(), n = 64, rim = line.getSpacedPoints(n).slice(0, n).map((p) => [p.x * pw, p.y * ph + mid] as [number, number]);
  // Tali-talinya menarik tiap ujung kulitnya ke bingkai.
  rim.forEach(([x, y], i) => { if (i % 3) return; const side = Math.abs(x) / pw > Math.abs(y - mid) / ph * 0.9, a: P3 = [x, y, 0.018], b: P3 = side ? [Math.sign(x) * w * 0.485, y + 0.05 * (rnd() - 0.5), 0.016] : [x + 0.05 * (rnd() - 0.5), y > mid ? h * 0.952 : h * 0.128, 0.036]; t.rod(cord, a, b, 0.0034, 0.0034, 6); });
  g.add(t.done());
  const shape = new T.Shape(rim.map(([x, y]) => new T.Vector2(x, y))), geo = new T.ShapeGeometry(shape, 1), pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i); uv[i * 2] = x / pw + 0.5; uv[i * 2 + 1] = (y - mid) / ph + 0.5; pos.setZ(i, 0.018); }
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.computeVertexNormals();
  const pelt = new T.Mesh(geo, toon(color, { map: peltMap(color, seed, spots), side: T.DoubleSide })); pelt.castShadow = pelt.receiveShadow = true; g.add(pelt);
  g.rotation.x = -0.13;
  const o = new T.Group(); o.add(g); return o;
}

/** Alas tidur: ranting cemara di bawah, kulit berbulu di atasnya, dan gulungan selimut di kepalanya. Memanjang di sumbu z, kepalanya di −z. */
export function furBed({ long = 1.95, wide = 0.86, color = 0x7a5a3e, seed = 8 }: { long?: number; wide?: number; color?: number; seed?: number } = {}) {
  const t = new Toy(0), rnd = mulberry32(seed), needle = [toon(0x3f5a3a), toon(0x4d6a42), toon(0x35482f)], twig = toon(0x5a4330), g = new T.Group();
  for (let i = 0; i < 54; i++) { const a = rnd() * TAU, x = (rnd() - 0.5) * wide * 1.15, z = (rnd() - 0.5) * long * 1.04, l = 0.24 + rnd() * 0.22, y = 0.015 + rnd() * 0.05; t.rod(twig, [x, y, z], [x + Math.cos(a) * l, y + 0.02, z + Math.sin(a) * l], 0.004, 0.002, 5); for (let k = 0; k < 7; k++) { const u = k / 7, px = x + Math.cos(a) * l * u, pz = z + Math.sin(a) * l * u; for (const s of [-1, 1]) t.add(needle[(i + k) % 3], new T.ConeGeometry(0.009, 0.085, 4), [px + Math.cos(a + s * 0.9) * 0.035, y + 0.012, pz + Math.sin(a + s * 0.9) * 0.035], [0, -(a + s * 0.9), -Math.PI / 2]); } }
  g.add(t.done());
  // Kulitnya terkulai di tepinya, permukaannya berbulu.
  const nx = 26, nz = 44, geo = new T.PlaneGeometry(wide, long, nx, nz).rotateX(-Math.PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / wide * 2, z = p.getZ(i) / long * 2, rim = Math.max(Math.abs(x) ** 6, Math.abs(z) ** 9), wave = 0.012 * Math.sin(x * 5 + z * 7) + 0.009 * Math.sin(z * 17 + x * 3); p.setXYZ(i, p.getX(i) * (1 + 0.05 * Math.sin(z * 6)), 0.105 + wave - 0.085 * rim, p.getZ(i) * (1 + 0.02 * Math.sin(x * 7))); }
  geo.computeVertexNormals(); const pelt = new T.Mesh(geo, toon(color, { map: peltMap(color, seed), side: T.DoubleSide })); pelt.castShadow = pelt.receiveShadow = true; g.add(pelt);
  const roll = new Toy(0.004), wool = [toon(0x74352b), toon(0xc9b890)]; roll.rod(wool[0], [-wide * 0.43, 0.2, -long * 0.42], [wide * 0.43, 0.2, -long * 0.42], 0.098, 0.098, 22); for (const x of [-0.28, 0.28]) roll.rod(wool[1], [x - 0.032, 0.2, -long * 0.42], [x + 0.032, 0.2, -long * 0.42], 0.1, 0.1, 22); for (const s of [-1, 1]) for (const r of [0.03, 0.06]) roll.ring(wool[1], [s * wide * 0.431, 0.2, -long * 0.42], r, 0.005, [0, Math.PI / 2, 0]);
  g.add(roll.done());
  return g;
}

/** Tiga kaki kayu dan periuk yang tergantung di atas api. Titik nolnya di tengah apinya. */
export function potTripod({ high = 1.18, wide = 0.62, seed = 4 }: { high?: number; wide?: number; seed?: number } = {}) {
  const t = new Toy(0.004), rnd = mulberry32(seed), wood = toon(0x7b5b3e), iron = toon(0x3a3536), cord = toon(0xcbb58c), y = 0.46;
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5, out = 1.08 + 0.1 * rnd(); t.rod(wood, [Math.cos(a) * wide * out, 0, Math.sin(a) * wide * out], [-Math.cos(a) * 0.06, high * (1.03 + 0.05 * rnd()), -Math.sin(a) * 0.06], 0.021, 0.015); }
  for (let i = 0; i < 4; i++) t.ring(cord, [0, high * 0.93 + i * 0.013, 0], 0.036, 0.007, [Math.PI / 2, 0, 0]);
  for (let i = 0; i * 0.05 < high * 0.92 - y - 0.17; i++) t.ring(iron, [0, high * 0.92 - 0.025 - i * 0.05, 0], 0.019, 0.0042, [0, (i % 2) * (Math.PI / 2), 0]);
  t.lathe(iron, [[0, y - 0.16], [0.07, y - 0.155], [0.13, y - 0.12], [0.152, y - 0.05], [0.14, y + 0.015], [0.156, y + 0.032], [0.147, y + 0.036], [0.13, y + 0.016], [0.138, y - 0.05], [0, y - 0.03]]); t.ring(iron, [0, y + 0.02, 0], 0.15, 0.0055, [0, 0, 0], Math.PI);
  return t.done();
}

/** Tali jemuran di antara dua titik dengan ikan asap dan irisan daging tergantung. Di sumbu x, talinya di y = 0 di kedua ujungnya. */
export function meatLine({ long = 2.2, n = 8, seed = 6, posts = 0 }: { long?: number; n?: number; seed?: number; /** tinggi kedua tiang bercabang yang menahannya, meter. 0 = talinya diikat di tempat lain */ posts?: number } = {}) {
  const t = new Toy(0.003), rnd = mulberry32(seed), cord = toon(0xcdb78c), meat = [toon(0x75382b), toon(0x632d24)], fat = toon(0xd9a78a), fish = [toon(0xb98d55), toon(0xa67a48)], sag = (x: number) => -0.12 * (1 - (2 * x / long) ** 2);
  if (posts) for (const e of [-1, 1]) { const x = (e * long) / 2, wood = toon(0x7d5d40); t.rod(wood, [x + 0.05 * e, -posts, 0.03], [x, 0.015, 0], 0.027, 0.019); for (const w of [-1, 1]) t.rod(wood, [x, -0.03, 0], [x + 0.012 * w, 0.1, 0.05 * w], 0.013, 0.009); for (let i = 0; i < 3; i++) t.ring(cord, [x, 0.004 + i * 0.012, 0], 0.021, 0.0055, [Math.PI / 2, 0, 0]); }
  t.tube(cord, Array.from({ length: 9 }, (_, i): P3 => { const x = (i / 8 - 0.5) * long; return [x, sag(x), 0]; }), 0.006, false, 40);
  for (let i = 0; i < n; i++) { const x = ((i + 0.7) / (n + 0.4) - 0.5) * long * 0.92, y = sag(x), turn = (rnd() - 0.5) * 0.8; if (i % 3 === 1) { const l = 0.26 + 0.05 * rnd(), m = fish[i % 2]; t.rod(cord, [x, y, 0], [x, y - 0.03, 0], 0.003, 0.003, 6); t.ball(m, [x, y - 0.03 - l * 0.5, 0], [0.032, l * 0.46, 0.014], [0, turn, 0]); t.add(m, new T.ConeGeometry(0.042, 0.07, 4), [x, y - 0.03 - l * 0.98, 0], [0, turn, 0], [1, 1, 0.25]); } else { const l = 0.2 + 0.13 * rnd(); t.box(meat[i % 2], [x, y - l * 0.5 + 0.012, 0], [0.046, l, 0.013], 0.005, [0, turn, 0.04 * (rnd() - 0.5)]); t.box(fat, [x + 0.016 * Math.cos(turn), y - l * 0.5 + 0.012, 0.0], [0.009, l * 0.92, 0.0145], 0.003, [0, turn, 0]); } }
  return t.done();
}

/** Setumpuk kayu bakar, memanjang di sumbu z. */
export function firewood({ rows = 4, wide = 6, long = 0.5, seed = 9 }: { rows?: number; wide?: number; long?: number; seed?: number } = {}) {
  const t = new Toy(0.003), rnd = mulberry32(seed), bark = [toon(0x6b4e37), toon(0x5a402d), toon(0x77583f)], cut = toon(0xd2ab78), r = 0.046;
  for (let k = 0; k < rows; k++) for (let i = 0; i < wide - k; i++) { const x = (i - (wide - k - 1) / 2) * r * 2.06, y = r + k * r * 1.78, z = 0.06 * (rnd() - 0.5), l = long * (0.92 + 0.14 * rnd()), f = r * (0.86 + 0.18 * rnd()); t.rod(bark[(i + k) % 3], [x, y, z - l / 2], [x, y, z + l / 2], f, f, 11); for (const s of [-1, 1]) t.rod(cut, [x, y, z + (s * l) / 2], [x, y, z + s * (l / 2 + 0.003)], f * 0.84, f * 0.84, 11); }
  return t.done();
}

/** Sebatang kayu yang sedang diraut: kulitnya masih ada di pangkal, ujungnya sudah putih. Searah +y, titik nolnya di genggamannya. */
export function whittledStick(long = 0.34) {
  const t = new Toy(0.0016), bark = toon(0x6a4a33), pale = toon(0xe6c998), low = -0.06, mid = long * 0.34;
  t.rod(bark, [0, low, 0], [0, mid, 0], 0.0125, 0.012, 11); t.rod(pale, [0, mid, 0], [0.004, long * 0.8, 0], 0.011, 0.009, 9); t.rod(pale, [0.004, long * 0.8, 0], [0.003, long - 0.06, 0], 0.009, 0.0022, 9); t.rod(pale, [0, low - 0.002, 0], [0, low, 0], 0.011, 0.011, 11);
  return t.done();
}
