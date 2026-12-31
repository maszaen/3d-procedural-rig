/** Benda lapangan 1880-an: senapan, tambur, koin perak, botol obat, papan yang melentur, dan balok kayu. Satuan meter. */
import * as T from 'three';
import { mulberry32 } from '../sim/mathx';
import { letterWidth, shapesOf } from './letters';
import { inkMaterial, Toy, toon, type P3 } from './toy';

const STEEL = 0x59626e, WALNUT = 0x7a4a2a, LEATHER = 0x5b3520, PI = Math.PI;

function canvas(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d')!);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** Serat kayu gaya gambar: garis serat, mata kayu, dan goresan. Seratnya searah v. */
export function woodGrain(color: number, seed = 1, worn = 0.5) {
  const rnd = mulberry32(seed), base = new T.Color(color), tone = (k: number) => `#${base.clone().multiplyScalar(k).getHexString()}`;
  const t = canvas(256, 1024, (g) => {
    g.fillStyle = tone(1); g.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 30; i++) { g.fillStyle = tone(0.86 + rnd() * 0.24); g.globalAlpha = 0.5; g.fillRect(rnd() * 256, 0, 4 + rnd() * 22, 1024); }
    const knots = Array.from({ length: 3 }, () => [30 + rnd() * 196, rnd() * 1024, 9 + rnd() * 12]);
    g.globalAlpha = 0.75; g.lineWidth = 1.6;
    for (let i = 0; i < 26; i++) {
      const x0 = (i / 26) * 270 - 6, w = rnd() * 6;
      g.strokeStyle = tone(0.55 + rnd() * 0.2); g.beginPath();
      for (let y = 0; y <= 1024; y += 12) {
        let x = x0 + 2.4 * Math.sin(y * 0.011 + w) + 1.3 * Math.sin(y * 0.037 + i);
        for (const [kx, ky, r] of knots) { const d = Math.exp(-(((y - ky) / (r * 2.6)) ** 2)), s = x - kx; x += Math.sign(s || 1) * r * 1.5 * d * Math.exp(-Math.abs(s) / (r * 2.2)); }
        g[y ? 'lineTo' : 'moveTo'](x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    for (const [x, y, r] of knots) for (const [k, c] of [[1, 0.5], [0.7, 0.68], [0.4, 0.4]] as const) { g.fillStyle = tone(c); g.beginPath(); g.ellipse(x, y, r * 0.62 * k, r * k, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 40 * worn; i++) { g.fillStyle = tone(rnd() > 0.5 ? 1.28 : 0.5); g.globalAlpha = 0.6; g.fillRect(rnd() * 256, rnd() * 1024, 1 + rnd() * 2, 10 + rnd() * 60); }
    g.globalAlpha = 1;
  });
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

/** Senapan sekali tembak. Asal di genggaman, laras ke +z, atas +y. Panjang 1,28 m: popornya di z −0,33, moncongnya di z 0,95. */
export function rifle() {
  const t = new Toy(0.0035), wood = toon(WALNUT), steel = toon(STEEL), dark = toon(0x343a42), leather = toon(LEATHER), W = 0.034;
  const s = new T.Shape();
  s.moveTo(-0.33, -0.112); s.lineTo(-0.322, 0.006); s.quadraticCurveTo(-0.2, 0.012, -0.12, -0.004); s.quadraticCurveTo(-0.05, -0.022, 0.0, 0.004); s.lineTo(0.05, 0.024); s.lineTo(0.8, 0.026);
  s.quadraticCurveTo(0.815, 0.016, 0.8, 0.006); s.lineTo(0.1, -0.012); s.quadraticCurveTo(0.03, -0.022, -0.01, -0.034); s.quadraticCurveTo(-0.1, -0.062, -0.2, -0.09); s.closePath();
  t.shape(wood, s, W, [W / 2, 0, 0], [0, -PI / 2, 0], 0.006);
  t.rod(steel, [0, 0.034, 0.05], [0, 0.034, 0.95], 0.0115, 0.0092, 16).rod(dark, [0, 0.034, 0.948], [0, 0.034, 0.952], 0.0062, 0.0062, 12);
  t.box(steel, [0, 0.036, 0.082], [0.028, 0.026, 0.09], 0.005).box(dark, [0, 0.053, 0.075], [0.018, 0.012, 0.05], 0.004);
  t.box(steel, [0.021, 0.008, 0.03], [0.004, 0.032, 0.1], 0.002).tube(dark, [[0.024, 0.02, 0.02], [0.028, 0.045, 0.008], [0.026, 0.062, 0.022], [0.022, 0.06, 0.038]], 0.0048);
  t.tube(dark, [[0, -0.022, 0.075], [0, -0.05, 0.05], [0, -0.052, 0.015], [0, -0.034, -0.012]], 0.0034).tube(dark, [[0, -0.014, 0.035], [0, -0.03, 0.032], [0, -0.038, 0.04]], 0.0028);
  for (const z of [0.26, 0.5, 0.74]) t.box(steel, [0, 0.02, z], [0.046, 0.044, 0.02], 0.008);
  t.rod(steel, [0, 0.002, 0.3], [0, 0.004, 0.962], 0.0034, 0.0034, 8).box(dark, [0, 0.051, 0.24], [0.012, 0.014, 0.05], 0.003).box(dark, [0, 0.048, 0.925], [0.004, 0.014, 0.018], 0.001);
  t.box(dark, [0, -0.053, -0.33], [0.036, 0.122, 0.008], 0.003);
  t.tube(leather, [[0, -0.004, 0.5], [0.004, -0.05, 0.36], [0.006, -0.082, 0.14], [0.004, -0.1, -0.06], [0, -0.088, -0.2]], 0.006);
  const g = t.done();
  g.name = 'Rifle';
  return g;
}

/** Tambur lapangan dengan talinya. Asal di tengah, kulit pukul di atas. */
export function fieldDrum(color = 0x9c3b2e) {
  const t = new Toy(0.004), r = 0.19, h = 0.17, wood = toon(color), hoop = toon(0x2c3a4c), skin = toon(0xf1e6cc), cord = toon(0xe9dcbb), ear = toon(LEATHER);
  t.lathe(wood, [[0, -h], [r, -h], [r, h], [0, h]]).add(skin, new T.CylinderGeometry(r * 0.985, r * 0.985, 0.012, 40), [0, h + 0.008, 0]).add(skin, new T.CylinderGeometry(r * 0.985, r * 0.985, 0.012, 40), [0, -h - 0.008, 0]);
  for (const s of [-1, 1]) t.add(hoop, new T.TorusGeometry(r + 0.008, 0.013, 10, 44), [0, s * h, 0], [PI / 2, 0, 0], [1, 1, 1.5]);
  const N = 9;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * PI * 2, b = ((i + 0.5) / N) * PI * 2, c = ((i + 1) / N) * PI * 2, p = (w: number, y: number): P3 => [Math.cos(w) * (r + 0.012), y, Math.sin(w) * (r + 0.012)], mid = p(b, -h * 0.35);
    t.rod(cord, p(a, h), mid, 0.0034, 0.0034, 6).rod(cord, mid, p(b, -h), 0.0034, 0.0034, 6).rod(cord, p(c, h), mid, 0.0034, 0.0034, 6);
    t.box(ear, [mid[0] * 1.01, mid[1], mid[2] * 1.01], [0.026, 0.04, 0.012], 0.004, [0, PI / 2 - b, 0]);
  }
  const g = t.done();
  g.name = 'Drum';
  return g;
}
/** Pemukul tambur, dipegang di asal, ujungnya ke +z. */
export const drumStick = () => new Toy(0.0028).rod(toon(0xc99b5e), [0, 0, -0.1], [0, 0, 0.25], 0.0082, 0.0055, 10).ball(toon(0xc99b5e), [0, 0, 0.258], [0.0092, 0.0092, 0.013], undefined, 10).done();

/** Koin perak usang 38 mm: tepi bergerigi, bingkai manik, bintang timbul, dan tulisan melingkar. Muka ke +z. */
export function silverDollar(r = 0.019) {
  const t = new Toy(0.0007), relief = new Toy(0.00016), silver = toon(0x969ba3), high = toon(0xe9e4d6), low = toon(0x5e636b), d = 0.0026;
  t.lathe(silver, [[0, -d / 2], [r * 0.9, -d / 2], [r * 0.905, -d * 0.72], [r, -d * 0.72], [r, d * 0.72], [r * 0.905, d * 0.72], [r * 0.9, d / 2], [0, d / 2]], [0, 0, 0], [PI / 2, 0, 0], 72);
  for (let i = 0; i < 72; i++) { const a = (i / 72) * PI * 2; t.box(low, [Math.cos(a) * r, Math.sin(a) * r, 0], [r * 0.02, r * 0.035, d * 1.3], 0, [0, 0, a]); }
  for (const face of [1, -1]) {
    const z = (face * d) / 2, turn: P3 = face > 0 ? [0, 0, 0] : [0, PI, 0];
    for (let i = 0; i < 48; i++) { const a = (i / 48) * PI * 2; relief.ball(high, [Math.cos(a) * r * 0.855, Math.sin(a) * r * 0.855, z], [r * 0.022, r * 0.022, r * 0.016], undefined, 8); }
    if (face > 0) {
      const s = new T.Shape();
      for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2 + PI / 2, k = (i % 2 ? 0.2 : 0.46) * r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); }
      relief.shape(high, s, r * 0.014, [0, 0, z], turn, r * 0.018);
      relief.ring(low, [0, 0, z], r * 0.53, r * 0.01);
    } else for (const g of shapesOf('1')) relief.shape(high, scaled(g, r * 0.95), r * 0.03, [r * 0.2, -r * 0.33, z], turn, r * 0.008);
    // Tulisan melingkar di antara bintang dan bingkainya.
    const text = face > 0 ? 'ONE DOLLAR  1887 ' : 'REDROCK  REDROCK  ', size = r * 0.24, w = [...text].map((c) => (c === ' ' ? 0.34 : letterWidth(c) + 0.1) * size), all = w.reduce((a, b) => a + b, 0), R = r * 0.62, k = (PI * 2 * R) / all;
    let at = 0;
    [...text].forEach((c, i) => {
      const a = PI * 0.97 - ((at + w[i] / 2) * k) / R; at += w[i];
      if (c === ' ') return;
      const x = Math.cos(a) * R, y = Math.sin(a) * R, lw = letterWidth(c) * size;
      for (const g of shapesOf(c)) {
        const geo = new T.ExtrudeGeometry(scaled(g, size), { depth: r * 0.02, bevelEnabled: false, curveSegments: 5 });
        geo.translate(-lw / 2, 0, 0).rotateZ(a - PI / 2).translate(x, y, 0);
        if (face < 0) geo.rotateY(PI);
        relief.add(high, geo, [0, 0, z]);
      }
    });
  }
  const g = t.done(true, false);
  g.add(relief.done(false));
  g.name = 'Coin';
  return g;
}
function scaled(s: T.Shape, k: number) {
  const map = (p: T.Vector2[]) => p.map((q) => q.clone().multiplyScalar(k)), o = new T.Shape(map(s.getPoints(5)));
  for (const h of s.holes) o.holes.push(new T.Path(map(h.getPoints(5))));
  return o;
}

export interface BottleLook {
  /** Isinya, kacanya, nama di labelnya, dan warna bunga di label. */
  liquid?: number; glass?: number; name?: string; flower?: string;
  /** Pekatnya warna kaca, 0..1. */
  clear?: number;
  /** Isinya: 1 = penuh, 0 = kosong. */
  left?: number;
  /** Tanpa gabus: botol yang sedang dituang. */
  open?: boolean;
  /** Segi putarnya. Rendahkan untuk botol di rak yang jauh. */
  detail?: number;
  /** Tali kalung sepanjang ini (m), titik gantungnya di asal. Tanpa ini asalnya di leher botol. */
  cord?: number;
  /** Kilau kacanya, 0..1. */
  shine?: number;
}
/** Kaca yang lebih bening: isinya terbaca penuh atau habis juga di cahaya api dan di dalam gelap. */
export const AMBER: BottleLook = { liquid: 0xb8480f, clear: 0.24, shine: 0.83 };
/** Botol obat kaca kecil bergabus, berlabel bunga. Asal di lehernya, tempat talinya diikat; badannya di bawah. Tinggi 11 cm. */
export function medicineBottle({ liquid = 0xb8541c, glass: tint = 0xcfe9e2, name = 'TONIC', flower = '#c2362b', clear = 0.42, shine: gleam = 1, left = 1, open = false, detail = 40, cord = 0 }: BottleLook = {}) {
  const g = new T.Group(), near = detail > 24, body = new Toy(near ? 0.0022 : 0), y = -0.098, R = 0.0265;
  const line: Array<[number, number]> = [[0, y], [R * 0.9, y], [R, y + 0.005], [R, y + 0.058], [R * 0.86, y + 0.069], [R * 0.44, y + 0.079], [R * 0.4, y + 0.095], [R * 0.54, y + 0.0975], [R * 0.54, y + 0.103], [0, y + 0.103]];
  const inner = new Toy(0);
  const full = y + 0.009 + 0.041 * left;
  if (left > 0) inner.lathe(toon(liquid), [[0, y + 0.004], [R * 0.86, y + 0.004], [R * 0.9, y + 0.009], [R * 0.9, full], [0, full]], undefined, undefined, detail);
  const cork = new Toy(near ? 0.0018 : 0).lathe(toon(0xc79a63), [[0, y + 0.098], [R * 0.4, y + 0.098], [R * 0.46, y + 0.116], [0, y + 0.118]], undefined, undefined, detail).done();
  const glass = toon(tint);
  glass.transparent = true; glass.opacity = clear; glass.depthWrite = false;
  body.lathe(glass, line, undefined, undefined, detail);
  const shell = body.done(true, false);
  shell.children.forEach((c) => { if ((c as T.Mesh).material === glass) c.renderOrder = 2; });
  // Kilau kaca: dua sapuan putih di sisi kiri.
  const shine = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: (near ? 0.75 : 0.42) * gleam, depthWrite: false });
  for (const [a, w, y0, h] of [[-0.62, 0.16, y + 0.012, 0.042], [-0.95, 0.07, y + 0.02, 0.028]] as const) { const m = new T.Mesh(new T.CylinderGeometry(R * 1.012, R * 1.012, h, 6, 1, true, a - w, w * 2), shine); m.position.y = y0 + h / 2; m.renderOrder = 3; g.add(m); }
  const label = canvas(256, 192, (c) => {
    c.fillStyle = '#f4e8cb'; c.fillRect(0, 0, 256, 192); c.strokeStyle = '#7a3b22'; c.lineWidth = 7; c.strokeRect(10, 10, 236, 172); c.lineWidth = 2; c.strokeRect(19, 19, 218, 154);
    c.fillStyle = flower; for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; c.beginPath(); c.ellipse(128 + Math.cos(a) * 21, 74 + Math.sin(a) * 21, 17, 12, a, 0, 7); c.fill(); }
    c.fillStyle = '#e9b13b'; c.beginPath(); c.arc(128, 74, 12, 0, 7); c.fill();
    c.fillStyle = '#5b2a18'; c.textAlign = 'center'; c.font = `bold ${name.length > 6 ? 27 : 34}px Georgia, serif`; c.fillText(name, 128, 150);
  });
  const paper = new T.Mesh(new T.CylinderGeometry(R * 1.02, R * 1.02, 0.036, near ? 24 : 8, 1, true, -1.05, 2.1), toon(0xffffff, { map: label }));
  paper.position.y = y + 0.031; paper.castShadow = false; paper.renderOrder = 3;
  if (!open) g.add(cork);
  g.add(inner.done(true, false), shell, paper);
  g.name = 'Medicine bottle';
  if (!cord) return g;
  // Tali kalungnya: lilitan di leher botol, lalu dua utas ke titik gantungnya.
  const twine = toon(0x8c6a3f), line2 = new Toy(near ? 0.0008 : 0), hung = new T.Group(), rr = near ? 0.0019 : 0.0024;
  line2.ring(twine, [0, -cord, 0], R * 0.44, 0.0021, [PI / 2, 0, 0]);
  for (const s of [-1, 1]) line2.tube(twine, [[s * R * 0.44, -cord, 0], [s * 0.017, -cord * 0.55, 0], [s * 0.006, 0, 0]], rr, false, near ? 16 : 5);
  g.position.y = -cord;
  hung.add(g, line2.done(true, false));
  hung.name = 'Hanging medicine bottle';
  return hung;
}

/**
 * Botol obat yang dibuka dan diminum: isinya turun mengikuti `pour(sisa, miring)`, waktu miring isinya mengalir ke lehernya, dan gabusnya benda sendiri. Asalnya di lehernya seperti
 * `medicineBottle`; mulutnya 0,5 cm di atasnya, tengah badannya 5,5 cm di bawahnya.
 */
export function openBottle(look: BottleLook = {}) {
  const o = medicineBottle({ ...AMBER, ...look, left: 0, open: true, cord: 0 }), y = -0.098, R = 0.0265, deep = 0.041, cork = new Toy(0.0018).lathe(toon(0xc79a63), [[0, 0], [R * 0.4, 0], [R * 0.46, 0.018], [0, 0.02]]).done(), wet = toon(look.liquid ?? AMBER.liquid!), liquid = new T.Mesh(new T.CylinderGeometry(R * 0.89, R * 0.87, 1, 30, 1), wet);
  const neck = new T.Mesh(new T.CylinderGeometry(R * 0.36, R * 0.62, 0.036, 24, 1), wet); neck.position.y = y + 0.079;
  o.add(liquid, neck); let shown = '';
  /** `left` 1 = penuh, 0 = kosong. `tip` 0 = tegak, 1 = sedang diminum: lehernya terisi selama masih ada isinya. */
  const pour = (left: number, tip = 0) => { const key = `${left} ${tip}`; if (key === shown) return; shown = key; liquid.visible = left > 0.012; const h = Math.max(0.001, deep * left); liquid.scale.y = h; liquid.position.y = y + 0.005 + h / 2 + (0.057 - h) * tip; neck.visible = tip > 0.35 && left > 0.03; };
  pour(look.left ?? 1);
  return { o, cork, pour, /** letak gabusnya selagi terpasang, dari lehernya */ seat: [0, 0, 0] as P3 };
}

/** Balok kayu kasar, panjangnya sepanjang z, tengahnya di asal. */
export function timber(len: number, w = 0.16, h = 0.16, seed = 4, color = 0x9b7044) {
  const g = new T.Group(), make = (grow: number) => {
    const n = Math.max(6, Math.round(len * 6)), geo = new T.BoxGeometry(w, h, len, 3, 3, n), p = geo.attributes.position, uv = geo.attributes.uv, r = mulberry32(seed * 7 + 1), wob = Array.from({ length: n + 1 }, () => [(r() - 0.5) * 0.012, (r() - 0.5) * 0.012, 1 - r() * 0.05]);
    for (let i = 0; i < p.count; i++) {
      const k = Math.min(n, Math.max(0, Math.round((p.getZ(i) / len + 0.5) * n))), [dx, dy, s] = wob[k], x = p.getX(i), y = p.getY(i), edge = Math.abs(x) > w * 0.49 && Math.abs(y) > h * 0.49 ? 0.86 : 1;
      p.setXY(i, x * s * edge * (1 + (2 * grow) / w) + dx, y * s * edge * (1 + (2 * grow) / h) + dy);
      p.setZ(i, p.getZ(i) * (1 + (2 * grow) / len));
      if (!grow) uv.setXY(i, Math.abs(geo.attributes.normal.getX(i)) > 0.9 ? p.getY(i) / h + 0.5 : uv.getX(i), Math.abs(geo.attributes.normal.getZ(i)) > 0.9 ? uv.getY(i) * 0.1 : (p.getZ(i) / len + 0.5) * len * 0.5);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const m = new T.Mesh(make(0), toon(0xffffff, { map: woodGrain(color, seed) })), ink = new T.Mesh(make(0.006), inkMaterial);
  m.castShadow = m.receiveShadow = true;
  g.add(m, ink);
  return g;
}

/** Papan panjang yang bisa melentur. Panjangnya dari `from` sampai `to` di sumbu z, sisi atasnya di y = 0. */
export function springBoard(from: number, to: number, width = 0.3, thick = 0.055, seed = 9, color = 0xb98650) {
  const group = new T.Group(), len = to - from, n = Math.ceil(len * 14), parts: Array<{ g: T.BufferGeometry; z: Float32Array; y: Float32Array }> = [];
  for (const grow of [0, 0.0055]) {
    const g = new T.BoxGeometry(width + grow * 2, thick + grow * 2, len + grow * 2, 1, 1, n);
    g.translate(0, -thick / 2, (from + to) / 2);
    const uv = g.attributes.uv, p = g.attributes.position;
    if (!grow) for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / width + 0.5 + (Math.abs(g.attributes.normal.getX(i)) > 0.9 ? p.getY(i) * 3 : 0), Math.abs(g.attributes.normal.getZ(i)) > 0.9 ? p.getY(i) * 2 : (p.getZ(i) - from) * 0.42);
    const m = new T.Mesh(g, grow ? inkMaterial : toon(0xffffff, { map: woodGrain(color, seed, 1) }));
    m.castShadow = !grow; m.receiveShadow = !grow; m.frustumCulled = false;
    group.add(m);
    parts.push({ g, z: Float32Array.from({ length: p.count }, (_, i) => p.getZ(i)), y: Float32Array.from({ length: p.count }, (_, i) => p.getY(i)) });
  }
  group.name = 'Plank';
  /** `drop(z)` = turunnya papan di titik z, meter (minus = turun). */
  const bend = (drop: (z: number) => number) => {
    for (const { g, z, y } of parts) { const p = g.attributes.position; for (let i = 0; i < z.length; i++) p.setY(i, y[i] + drop(z[i])); p.needsUpdate = true; }
  };
  return { group, bend };
}
