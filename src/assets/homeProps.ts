/** Isi rumah petani 1880-an: tempat tidur berselimut perca, lampu minyak, pot bunga, tungku, buku besar, dan benda kecil di meja. Satuan meter, alas di y = 0. */
import * as T from 'three';
import { glow } from '../sim/woodwork';
import { mulberry32 } from '../sim/mathx';
import { board, timberTones } from './planks';
import { Toy, toon, type P3 } from './toy';

const PI = Math.PI;
function drawn(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d')!);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** Tulisan tangan bertinta: baris-baris kata yang tidak terbaca. */
function scribble(c: CanvasRenderingContext2D, x: number, y: number, wide: number, rows: number, gap: number, seed: number, ink = '#3a2a22') {
  const r = mulberry32(seed);
  c.strokeStyle = ink; c.lineWidth = 2.2; c.lineCap = 'round';
  for (let i = 0; i < rows; i++) {
    c.beginPath();
    for (let px = x; px < x + wide * (0.72 + r() * 0.28);) {
      const word = 12 + r() * 40;
      c.moveTo(px, y + i * gap);
      for (let k = 0; k <= word; k += 4) c.lineTo(px + k, y + i * gap + Math.sin(k * 0.9 + r()) * 4.2 * (r() > 0.85 ? 2.2 : 1));
      px += word + 10;
    }
    c.stroke();
  }
}

/* ───────── Di atas meja ───────── */

export interface OilLamp { group: T.Group; /** titik apinya, untuk lampu film */ flame: P3; /** nyala 0..1, `t` menggoyang lidah apinya */ burn(power: number, t: number): void }
/** Lampu minyak meja: kaki kuningan, tabung kaca, dan lidah api. Tinggi 31 cm. */
export function oilLamp(): OilLamp {
  const t = new Toy(0.0026), brass = toon(0xb98a3c), oil = toon(0x9c4a2a), iron = toon(0x55504a), group = new T.Group();
  t.lathe(brass, [[0, 0], [0.058, 0], [0.061, 0.004], [0.058, 0.01], [0.042, 0.016], [0.026, 0.024], [0.0175, 0.034], [0.015, 0.045], [0.02, 0.053], [0.03, 0.056], [0, 0.058]]).lathe(oil, [[0, 0.054], [0.026, 0.055], [0.04, 0.061], [0.0505, 0.071], [0.0555, 0.083], [0.0545, 0.095], [0.047, 0.106], [0.035, 0.114], [0.022, 0.118], [0, 0.118]]);
  t.lathe(brass, [[0, 0.116], [0.026, 0.117], [0.03, 0.126], [0.034, 0.138], [0.028, 0.143], [0, 0.144]]).rod(iron, [0.026, 0.13, 0], [0.056, 0.13, 0], 0.003, 0.003, 8).ball(brass, [0.058, 0.13, 0], [0.004, 0.011, 0.011], undefined, 10);
  group.add(t.done());
  const glass = toon(0xfff3d6);
  glass.transparent = true; glass.opacity = 0.22; glass.depthWrite = false; glass.side = T.DoubleSide;
  const tube = new T.Mesh(new T.LatheGeometry([[0.026, 0.142], [0.036, 0.158], [0.041, 0.18], [0.034, 0.21], [0.023, 0.24], [0.021, 0.31]].map(([r, y]) => new T.Vector2(r, y)), 28), glass);
  tube.renderOrder = 4;
  const rim = new T.Mesh(new T.TorusGeometry(0.0212, 0.0012, 6, 28), new T.MeshBasicMaterial({ color: 0xfff6dd, transparent: true, opacity: 0.8 }));
  rim.rotation.x = PI / 2; rim.position.y = 0.31;
  const fire = new T.Group(), tongue = (r: number, h: number, color: number) => { const m = new T.Mesh(new T.LatheGeometry([[0, 0], [r * 0.62, h * 0.06], [r, h * 0.26], [r * 0.78, h * 0.5], [r * 0.36, h * 0.78], [0, h]].map(([x, y]) => new T.Vector2(x, y)), 16), new T.MeshBasicMaterial({ color, toneMapped: false })); fire.add(m); return m; };
  tongue(0.0135, 0.052, 0xff9a32); tongue(0.0088, 0.034, 0xfff2b8);
  fire.position.y = 0.146;
  const halo = glow(group, [0, 0.172, 0.03], 0.62);
  group.add(tube, rim, fire);
  group.name = 'Oil lamp';
  return {
    group, flame: [0, 0.172, 0],
    burn(power, k) {
      const on = power > 0.01, lick = 1 + 0.09 * Math.sin(k * 0.71) + 0.06 * Math.sin(k * 1.93 + 1);
      fire.visible = halo.visible = on;
      fire.scale.set(0.75 + 0.25 * power, power * lick, 0.75 + 0.25 * power);
      fire.rotation.z = 0.05 * Math.sin(k * 0.43) + 0.03 * Math.sin(k * 1.27);
      (halo.material as T.SpriteMaterial).opacity = 0.62 * power * (0.94 + 0.06 * Math.sin(k * 0.9));
    },
  };
}

/** Buku besar yang terbuka, penuh catatan. Rebah di y = 0, dibaca dari −z. */
export function openLedger(seed = 6) {
  const g = new T.Group(), t = new Toy(0.0025), hide = toon(0x6b2f22), paper = toon(0xe9dcb8), W = 0.2, D = 0.28;
  t.box(hide, [0, 0.004, 0], [W * 2 + 0.024, 0.008, D + 0.02], 0.003);
  for (const s of [-1, 1]) {
    const pages = new T.BoxGeometry(W, 0.02, D, 10, 1, 1), p = pages.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const u = (p.getX(i) * s) / W + 0.5; p.setY(i, 0.004 + 0.012 * Math.sin(Math.min(1, (1 - u) * 1.9) * PI * 0.5) * (1 - 0.45 * u) + 0.002); }
    pages.computeVertexNormals();
    t.add(paper, pages, [s * W * 0.5, 0.012, 0]);
  }
  g.add(t.done());
  for (const s of [-1, 1]) {
    const sheet = toon(0xffffff, { map: drawn(384, 512, (c) => {
      c.fillStyle = '#f1e5c4'; c.fillRect(0, 0, 384, 512); c.strokeStyle = '#c9836a'; c.lineWidth = 2; for (const x of [58, 268, 320]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 512); c.stroke(); }
      c.strokeStyle = '#a9bccb'; c.lineWidth = 1.4; for (let y = 58; y < 500; y += 26) { c.beginPath(); c.moveTo(0, y); c.lineTo(384, y); c.stroke(); }
      scribble(c, 70, 52, 180, s < 0 ? 17 : 9, 26, seed + s, '#2f2520'); scribble(c, 278, 52, 34, s < 0 ? 17 : 9, 26, seed + 4 + s); scribble(c, 330, 52, 36, s < 0 ? 17 : 9, 26, seed + 7 + s);
    }) });
    const top = new T.PlaneGeometry(W * 0.97, D * 0.97, 10, 1), p = top.attributes.position;
    top.rotateX(-PI / 2).rotateY(PI);
    for (let i = 0; i < p.count; i++) { const u = (p.getX(i) * s) / W + 0.5; p.setY(i, 0.0165 + 0.012 * Math.sin(Math.min(1, (1 - u) * 1.9) * PI * 0.5) * (1 - 0.45 * u) + 0.0016); }
    top.computeVertexNormals();
    const m = new T.Mesh(top, sheet);
    m.position.x = s * W * 0.5; m.receiveShadow = true;
    g.add(m);
  }
  g.name = 'Open ledger';
  return g;
}
/** Botol tinta dengan tutupnya di samping. */
export function inkwell() {
  const t = new Toy(0.002), glass = toon(0x2f3e46), ink = toon(0x15151c), brass = toon(0xb98a3c);
  return t.lathe(glass, [[0, 0], [0.03, 0], [0.032, 0.004], [0.032, 0.026], [0.02, 0.036], [0.017, 0.044], [0.02, 0.048], [0.014, 0.05], [0.013, 0.038], [0, 0.036]], undefined, undefined, 28).lathe(ink, [[0.0135, 0.037], [0, 0.037]], undefined, undefined, 20).lathe(brass, [[0, 0], [0.018, 0], [0.018, 0.009], [0.008, 0.013], [0, 0.017]], [0.058, 0, 0.012], undefined, 20).done();
}
/** Pena celup. Dipegang di asal, matanya di +z. */
export const nibPen = () => new Toy(0.0014).rod(toon(0x2b2320), [0, 0, 0.012], [0, 0, -0.125], 0.0042, 0.0026, 10).rod(toon(0xb98a3c), [0, 0, 0.012], [0, 0, 0.03], 0.0044, 0.0044, 10).rod(toon(0x6d727a), [0, 0, 0.03], [0, 0, 0.058], 0.0034, 0.0004, 8).done();
/** Setumpuk kertas yang tidak rapi. */
export function papers(n = 5, seed = 2) {
  const t = new Toy(0.0014), rnd = mulberry32(seed), tones = [toon(0xe9dcb8), toon(0xdccda3), toon(0xf1e7cc)];
  for (let i = 0; i < n; i++) t.box(tones[i % 3], [(rnd() - 0.5) * 0.02, 0.002 + i * 0.003, (rnd() - 0.5) * 0.02], [0.17, 0.0028, 0.23], 0, [0, (rnd() - 0.5) * 0.35, 0]);
  return t.done();
}
/** Cangkir kaleng berlurik. */
export function tinCup(color = 0x9aa3a8) {
  const t = new Toy(0.0022), tin = toon(color), dark = toon(0x5d4030);
  return t.lathe(tin, [[0, 0], [0.034, 0], [0.036, 0.004], [0.039, 0.072], [0.0405, 0.074], [0.0385, 0.076], [0.036, 0.07], [0.034, 0.06], [0, 0.06]], undefined, undefined, 30).lathe(dark, [[0.034, 0.0605], [0, 0.0605]], undefined, undefined, 24).tube(tin, [[0.037, 0.06, 0], [0.062, 0.056, 0], [0.064, 0.03, 0], [0.037, 0.018, 0]], 0.0036).done();
}
/** Sendok timah. Dipegang di asal, cekungannya di +z, isinya menghadap +y. */
export function spoon() {
  const t = new Toy(0.0012), tin = toon(0xb9c0c4), bowl = new T.SphereGeometry(1, 22, 12, 0, PI * 2, PI * 0.5, PI * 0.5);
  t.add(tin, bowl, [0, 0.004, 0.1], [0, 0, 0], [0.0185, 0.0105, 0.027]).tube(tin, [[0, 0.003, 0.074], [0, 0.007, 0.05], [0, 0.004, 0], [0, 0.001, -0.05], [0, 0.004, -0.062]], 0.0032);
  t.add(tin, new T.TorusGeometry(1, 0.07, 8, 26), [0, 0.0045, 0.1], [PI / 2, 0, 0], [0.0182, 0.0267, 0.018]);
  const g = new T.Group();
  g.add(t.done());
  // Cekungannya harus terlihat juga dari atas.
  g.traverse((o) => { if (o instanceof T.Mesh && o.material === tin) (o.material as T.Material).side = T.DoubleSide; });
  return g;
}

/* ───────── Bunga ───────── */

export interface LastFlower {
  group: T.Group;
  /** Tengah bunganya dan jarak tiap kelopak, ruang pot. */
  head: T.Group;
  petals: T.Object3D[];
  /** Layu 0..1: tangkainya makin menunduk. */
  droop(k: number): void;
}
/** Satu bunga merah terakhir di pot tanah liat, dua kelopak sudah hilang. Kelopaknya terpisah supaya bisa gugur satu per satu. */
export function lastFlower(color = 0xd23b33): LastFlower {
  const group = new T.Group(), pot = new Toy(0.0032), clay = toon(0xb0623e), soil = toon(0x3d281c), green = toon(0x6f8a45), old = toon(0x9b8a4a);
  pot.lathe(clay, [[0, 0], [0.047, 0], [0.05, 0.004], [0.063, 0.085], [0.072, 0.086], [0.074, 0.11], [0.066, 0.112], [0.062, 0.098], [0, 0.096]], undefined, undefined, 34).lathe(soil, [[0.063, 0.098], [0.03, 0.103], [0, 0.104]], undefined, undefined, 24).lathe(clay, [[0, -0.004], [0.066, -0.004], [0.078, 0.01], [0.074, 0.012], [0, 0.004]], undefined, undefined, 34);
  // Dua daun layu di pangkalnya, dan satu yang sudah jatuh di tanahnya.
  const leaf = (m: T.Material, at: P3, turn: P3, s: number) => { const g = new T.SphereGeometry(1, 14, 10); g.scale(0.014 * s, 0.0025, 0.036 * s); g.translate(0, 0, 0.034 * s); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - 3.4 * p.getZ(i) ** 2); g.computeVertexNormals(); pot.add(m, g, at, turn); };
  leaf(green, [0.004, 0.118, 0.004], [-0.5, 0.7, 0], 1.1); leaf(old, [-0.004, 0.112, 0], [-0.2, 3.6, 0], 1); leaf(old, [0.02, 0.102, -0.022], [0.1, 2.1, 0], 0.7);
  group.add(pot.done());
  const stem = new T.Mesh(new T.BufferGeometry(), green), head = new T.Group(), petals: T.Object3D[] = [], heart = new Toy(0.0018);
  stem.castShadow = true;
  heart.ball(toon(0x3b2418), [0, 0, 0], [0.0135, 0.0135, 0.009], undefined, 18);
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.0032 * Math.sqrt(i); heart.ball(toon(0xe2b13a), [Math.cos(a) * r, Math.sin(a) * r, 0.008], 0.0017, undefined, 6); }
  heart.lathe(green, [[0, -0.018], [0.006, -0.016], [0.012, -0.006], [0, -0.004]], [0, 0, 0], [PI / 2, 0, 0], 14);
  head.add(heart.done());
  const skin = toon(color), shade = toon(new T.Color(color).multiplyScalar(0.78).getHex());
  for (let i = 0; i < 9; i++) {
    if (i === 2 || i === 6) continue;
    const g = new T.SphereGeometry(1, 16, 12), p = g.attributes.position, a = (i / 9) * PI * 2 + 0.2;
    g.scale(0.0145, 0.026, 0.0022);
    for (let k = 0; k < p.count; k++) { const y = p.getY(k) + 0.026; p.setXYZ(k, p.getX(k) * (0.5 + 0.62 * Math.sin(Math.min(1, y / 0.05) * PI * 0.62)), y, p.getZ(k) + 5 * p.getX(k) ** 2 - 5.2 * (y - 0.012) ** 2 * (y > 0.012 ? 1 : 0)); }
    g.computeVertexNormals();
    const petal = new Toy(0.0014).add(i % 2 ? skin : shade, g).done(), arm = new T.Group();
    petal.position.y = 0.009;
    arm.add(petal); arm.rotation.z = a; arm.position.z = i % 2 ? 0.001 : -0.001;
    head.add(arm); petals.push(petal);
  }
  group.add(stem, head);
  const droop = (k: number) => {
    const bow = 0.35 + 0.75 * k, top = new T.Vector3(0.012 + 0.05 * k, 0.3 - 0.028 * k, 0.02 + 0.035 * k), c = new T.CatmullRomCurve3([new T.Vector3(0, 0.1, 0), new T.Vector3(-0.004, 0.18, 0.002), new T.Vector3(0.002, 0.26 - 0.006 * k, 0.006), top, top.clone().add(new T.Vector3(0.012 + 0.012 * k, -0.004 - 0.016 * k, 0.012))]);
    stem.geometry.dispose();
    stem.geometry = new T.TubeGeometry(c, 26, 0.0034, 8);
    head.position.copy(c.getPointAt(1)); head.rotation.set(0.35 + bow * 0.55, 0.5, -0.15 - 0.2 * k, 'YXZ');
  };
  droop(0.3);
  group.name = 'Last flower';
  return { group, head, petals, droop };
}
/** Seikat bunga kering yang digantung terbalik. Asal di talinya. */
export function driedBunch(color = 0xb5523f, seed = 1) {
  const t = new Toy(0.0022), rnd = mulberry32(seed), stem = toon(0x8f7c45), bloom = toon(color), pale = toon(new T.Color(color).lerp(new T.Color(0xe6cfa0), 0.45).getHex());
  t.ring(toon(0x7a5a34), [0, -0.05, 0], 0.012, 0.004, [PI / 2, 0, 0]).rod(toon(0x7a5a34), [0, 0, 0], [0, -0.05, 0], 0.0022, 0.0022, 6);
  for (let i = 0; i < 13; i++) { const a = rnd() * PI * 2, r = 0.02 + rnd() * 0.06, y = -0.2 - rnd() * 0.09, top: P3 = [Math.cos(a) * r, y, Math.sin(a) * r]; t.rod(stem, [Math.cos(a) * 0.006, -0.02 - rnd() * 0.02, Math.sin(a) * 0.006], top, 0.0018, 0.0016, 5).lathe(i % 3 ? bloom : pale, [[0, -0.022], [0.014, -0.03], [0.021, -0.022], [0.013, -0.006], [0, 0.002]], top, undefined, 10); }
  return t.done();
}

/* ───────── Kamar ───────── */

export const BED = { w: 1.0, l: 1.62, h: 0.42, head: 0.92 };
/** Rangka tempat tidur kayu dengan kasur, seprai, dan bantal. Asal di lantai di tengahnya, kepalanya di −z. Sisi atas kasur di `BED.h`. */
export function cotBed() {
  const { w, l, h, head } = BED, t = new Toy(0.004), wood = timberTones(0x8a5c36, 3, 41), sheet = toon(0xe8dfca), tick = toon(0xcfc0a0), g = new T.Group(), post = (x: number, z: number, y: number) => { board(t, wood[0], [x, 0, z], [x, y, z], 0.062, 0.062, { round: 0.012, cut: x * 9 + z }); t.ball(wood[1], [x, y + 0.022, z], [0.036, 0.034, 0.036], undefined, 16); };
  for (const s of [-1, 1]) { post((s * w) / 2, -l / 2, head); post((s * w) / 2, l / 2, 0.6); board(t, wood[1], [(s * w) / 2, h - 0.13, -l / 2], [(s * w) / 2, h - 0.13, l / 2], 0.14, 0.03, { up: [1, 0, 0], cut: s * 4 }); }
  for (const [z, y0, y1] of [[-l / 2, 0.34, head - 0.04], [l / 2, 0.26, 0.54]] as const) {
    board(t, wood[1], [-w / 2, y1, z], [w / 2, y1, z], 0.075, 0.034, { up: [0, 0, 1], round: 0.012, cut: 2 });
    board(t, wood[1], [-w / 2, y0, z], [w / 2, y0, z], 0.06, 0.03, { up: [0, 0, 1], cut: 6 });
    for (let i = 1; i < 6; i++) board(t, wood[2], [-w / 2 + (i * w) / 6, y0, z], [-w / 2 + (i * w) / 6, y1, z], 0.05, 0.02, { up: [0, 0, 1], cut: i * 5 });
  }
  t.box(tick, [0, h - 0.075, 0], [w - 0.04, 0.12, l - 0.06], 0.045).box(sheet, [0, h - 0.03, 0], [w - 0.02, 0.06, l - 0.05], 0.028);
  g.add(t.done());
  // Bantalnya melesak di tengah, di tempat kepalanya.
  const soft = new T.SphereGeometry(1, 34, 22), p = soft.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.62, dent = y > 0 ? 0.55 * Math.exp(-((x * 2.1) ** 2) - (z * 1.5) ** 2) : 0; p.setXYZ(i, sq(x) * 0.31, y * 0.075 * (1 - dent) + 0.004 * Math.sin(x * 17 + z * 5), sq(z) * 0.185); }
  soft.computeVertexNormals();
  const pillow = new Toy(0.004).add(toon(0xf3ecd9), soft).done();
  pillow.position.set(0, h + 0.052, -l / 2 + 0.25); pillow.rotation.x = 0.16;
  g.add(pillow);
  g.name = 'Cot bed';
  return g;
}

export interface Quilt {
  group: T.Group;
  /** Bentuknya: napas (m, naik turunnya dada), `up` = selimut ditarik ke arah kepala (m), `knee` = lututnya terangkat (m). */
  shape(breath: number, up?: number, knee?: number, side?: number): void;
  /** Tinggi permukaannya di (x, z) ruang tempat tidur, untuk tangan yang diletakkan di atasnya. */
  top(x: number, z: number): number;
}
/** Selimut perca di atas orang yang berbaring sepanjang `tall` di garis x = `middle`, kepala di −z. Asal sama dengan `cotBed`. */
export function quilt(tall = 1.1, middle = 0, colors = [0xb4553f, 0xe7d3a2, 0x5f7f86, 0xc98a3f, 0x7e9464, 0x9a4a4e]): Quilt {
  const { w, l, h } = BED, NX = 34, NZ = 40, wide = w + 0.34, from = -l / 2 + 0.52, long = l / 2 + 0.1 - from, group = new T.Group();
  const map = drawn(768, 768, (c) => {
    const n = 8, q = 768 / n, rnd = mulberry32(5), hex = (k: number, m = 1) => `#${new T.Color(colors[k % colors.length]).multiplyScalar(m).getHexString()}`;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const k = Math.floor(rnd() * 6), x = i * q, y = j * q;
      c.fillStyle = hex(k); c.fillRect(x, y, q, q);
      c.fillStyle = hex(k + 2 + (j % 2), 1.04);
      if ((i + j) % 3 === 0) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + q, y); c.lineTo(x, y + q); c.fill(); } else if ((i + j) % 3 === 1) { c.beginPath(); c.moveTo(x + q / 2, y + 8); c.lineTo(x + q - 8, y + q / 2); c.lineTo(x + q / 2, y + q - 8); c.lineTo(x + 8, y + q / 2); c.fill(); } else for (let d = 0; d < 4; d++) c.fillRect(x + 12 + d * 22, y + 10, 9, q - 20);
      c.strokeStyle = 'rgba(70,40,30,0.55)'; c.lineWidth = 2; c.strokeRect(x, y, q, q); c.setLineDash([6, 5]); c.strokeStyle = 'rgba(255,246,220,0.8)'; c.lineWidth = 2; c.strokeRect(x + 6, y + 6, q - 12, q - 12); c.setLineDash([]);
    }
    c.fillStyle = hex(0, 0.8); c.fillRect(0, 0, 768, 22); c.fillRect(0, 746, 768, 22); c.fillRect(0, 0, 22, 768); c.fillRect(746, 0, 22, 768);
  });
  const g = new T.PlaneGeometry(1, 1, NX, NZ), p = g.attributes.position, skin = toon(0xffffff, { map, side: T.DoubleSide }), mesh = new T.Mesh(g, skin);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const hem = new T.Mesh(new T.BufferGeometry(), toon(0x8c3f30));
  hem.castShadow = true; hem.frustumCulled = false;
  group.add(mesh, hem);
  let live = { breath: 0, up: 0, knee: 0, side: 0 };
  /** Permukaan di atas badan: dada, pinggul, dua tungkai, dan jatuhnya di tepi kasur. */
  const height = (x: number, z: number) => {
    const { breath, knee, side } = live, feet = -l / 2 + 0.3 + tall, mid = middle + side * 0.05 * Math.max(0, 1 - Math.abs(z + 0.1) * 1.4), r = x - mid, legs = Math.max(0, Math.min(1, (z + 0.12) / 0.3)), end = 1 - Math.min(1, Math.max(0, (z - feet + 0.05) / 0.16));
    const chest = (0.182 + breath * Math.exp(-(((z + l / 2 - 0.3 - tall * 0.34) / 0.19) ** 2))) * Math.exp(-((r / 0.165) ** 4)) * (1 - legs * 0.4), bump = legs * (0.112 + knee * Math.exp(-(((z - 0.28) / 0.17) ** 2))) * Math.max(Math.exp(-(((r - 0.07) / 0.092) ** 4)), Math.exp(-(((r + 0.07) / 0.092) ** 4))), toes = 0.205 * Math.exp(-(((z - feet - 0.05) / 0.115) ** 4)) * Math.exp(-((r / 0.165) ** 4));
    return h + 0.014 + Math.max(0.0, Math.max((chest + bump * (1 - legs * 0.1)) * end, toes)) + 0.0035 * Math.sin(x * 31 + z * 9) + 0.003 * Math.sin(z * 37 - x * 8);
  };
  const shape = (breath: number, up = 0, knee = 0, side = 0) => {
    live = { breath, up, knee, side };
    const rim: T.Vector3[] = [];
    for (let i = 0; i < p.count; i++) {
      const a = i % (NX + 1), b = Math.floor(i / (NX + 1)), u = a / NX - 0.5, v = b / NZ, z0 = from - up * (1 - v) ** 1.6 + 0.02 * Math.sin(u * 9) * (1 - v), z = z0 + v * (long + from - z0 > 0 ? l / 2 + 0.1 - z0 : long), sideways = u * wide, edge = w / 2 - 0.006, over = Math.abs(sideways) - edge;
      let x = sideways, y = height(Math.min(edge, Math.abs(sideways)) * Math.sign(sideways || 1), Math.min(z, l / 2 - 0.02));
      // Yang lewat tepi kasur jatuh menggantung, lipatannya bergelombang.
      if (over > 0) { x = Math.sign(sideways) * (edge + 0.022 + 0.012 * Math.sin(z * 19 + 2)); y -= over * 0.98; }
      if (z > l / 2 - 0.03) y -= (z - l / 2 + 0.03) * 0.9;
      p.setXYZ(i, x, y, Math.min(z, l / 2 + 0.012));
      if (!b) rim.push(new T.Vector3(x, y + 0.004, z));
    }
    p.needsUpdate = true; g.computeVertexNormals();
    hem.geometry.dispose();
    hem.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(rim), 50, 0.0105, 8);
  };
  shape(0);
  group.name = 'Patchwork quilt';
  return { group, shape, top: height };
}

/** Bangku kayu berkaki tiga, dudukannya di 0,4 m. */
export function stool() {
  const t = new Toy(0.004), [a, b] = timberTones(0x94663d, 2, 51);
  t.lathe(a, [[0, 0.366], [0.15, 0.366], [0.158, 0.374], [0.158, 0.392], [0.15, 0.4], [0, 0.4]], undefined, undefined, 30);
  for (let i = 0; i < 3; i++) { const w = (i / 3) * PI * 2 + 0.5; t.rod(b, [Math.cos(w) * 0.165, 0, Math.sin(w) * 0.165], [Math.cos(w) * 0.095, 0.37, Math.sin(w) * 0.095], 0.017, 0.021, 14); }
  for (let i = 0; i < 3; i++) { const p = (k: number): P3 => { const w = (k / 3) * PI * 2 + 0.5; return [Math.cos(w) * 0.141, 0.13, Math.sin(w) * 0.141]; }; t.rod(b, p(i), p(i + 1), 0.01, 0.01, 10); }
  return t.done();
}
/** Meja kecil di samping tempat tidur, satu laci. Muka lacinya di +z. */
export function nightStand(h = 0.5) {
  const t = new Toy(0.004), w = timberTones(0x7d5130, 3, 57), W = 0.44, D = 0.36;
  for (let i = 0; i < 3; i++) board(t, w[i], [-W / 2, h - 0.014, (i - 1) * (D / 3)], [W / 2, h - 0.014, (i - 1) * (D / 3)], D / 3 - 0.002, 0.028, { cut: i * 5, round: 0.006 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) board(t, w[0], [x * (W / 2 - 0.03), 0, z * (D / 2 - 0.03)], [x * (W / 2 - 0.03), h - 0.028, z * (D / 2 - 0.03)], 0.036, 0.036, { cut: x + z * 3, round: 0.007 });
  for (const s of [-1, 1]) { board(t, w[1], [s * (W / 2 - 0.02), h - 0.09, -D / 2 + 0.03], [s * (W / 2 - 0.02), h - 0.09, D / 2 - 0.03], 0.11, 0.018, { up: [1, 0, 0], cut: s }); board(t, w[1], [-W / 2 + 0.03, 0.14, s * (D / 2 - 0.05)], [W / 2 - 0.03, 0.14, s * (D / 2 - 0.05)], 0.12, 0.016, { cut: s * 7 }); }
  board(t, w[2], [-W / 2 + 0.05, h - 0.09, D / 2 - 0.018], [W / 2 - 0.05, h - 0.09, D / 2 - 0.018], 0.1, 0.02, { up: [0, 0, 1], cut: 9 });
  t.ball(toon(0xb98a3c), [0, h - 0.09, D / 2 + 0.006], 0.012, undefined, 12);
  return t.done();
}

export interface Stove { group: T.Group; /** cahaya api di celah pintunya, 0..1 */ burn(power: number, t: number): void; /** mulut cerek, tempat uapnya keluar */ spout: P3 }
/** Tungku besi pendek dengan pipa ke langit-langit dan cerek di atasnya. Muka pintunya di +z. */
export function ironStove(ceiling = 2.6): Stove {
  const t = new Toy(0.0045), iron = toon(0x3a3d44), lid = toon(0x4b4f58), brass = toon(0xb98a3c), group = new T.Group(), kettle = toon(0x5f7f86), fire = new T.MeshBasicMaterial({ color: 0xff7a26, toneMapped: false });
  for (const x of [-1, 1]) for (const z of [-1, 1]) t.tube(iron, [[x * 0.17, 0.16, z * 0.14], [x * 0.2, 0.08, z * 0.17], [x * 0.225, 0, z * 0.19]], 0.02);
  t.lathe(iron, [[0, 0.13], [0.23, 0.13], [0.25, 0.16], [0.262, 0.3], [0.25, 0.46], [0.235, 0.5], [0, 0.5]], undefined, undefined, 34).lathe(lid, [[0, 0.5], [0.285, 0.5], [0.292, 0.51], [0.285, 0.53], [0, 0.535]], undefined, undefined, 34);
  t.box(iron, [0, 0.31, 0.238], [0.24, 0.2, 0.05], 0.02).box(lid, [0, 0.31, 0.262], [0.2, 0.16, 0.016], 0.008).rod(brass, [0.075, 0.31, 0.276], [0.075, 0.31, 0.3], 0.006, 0.006, 8).ball(brass, [0.075, 0.31, 0.306], 0.013, undefined, 12);
  t.lathe(iron, [[0.075, 0.53], [0.08, 0.545], [0.07, 0.56], [0.07, ceiling], [0, ceiling]], [0, 0, -0.13], undefined, 26).ring(lid, [0, 1.35, -0.13], 0.072, 0.007, [PI / 2, 0, 0]).ring(lid, [0, ceiling - 0.03, -0.13], 0.086, 0.016, [PI / 2, 0, 0]).box(brass, [0.09, 0.8, -0.13], [0.05, 0.012, 0.012], 0.003);
  t.box(toon(0x8b8378), [0, 0.012, 0.03], [0.86, 0.036, 0.84], 0.012);
  group.add(t.done());
  // Bara terlihat di celah angin pintunya.
  const slits = new T.Group();
  for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.BoxGeometry(0.026, 0.075, 0.004), fire); m.position.set(-0.066 + i * 0.034, 0.3, 0.2715); slits.add(m); }
  const halo = glow(group, [0, 0.3, 0.3], 0.5);
  const k = new Toy(0.0032), y = 0.537, at: P3 = [0.05, y, 0.05];
  k.lathe(kettle, [[0, 0], [0.09, 0], [0.102, 0.012], [0.1, 0.05], [0.075, 0.095], [0.045, 0.112], [0, 0.112]], at, undefined, 30).lathe(kettle, [[0, 0.11], [0.046, 0.111], [0.04, 0.122], [0.012, 0.13], [0.013, 0.142], [0, 0.147]], at, undefined, 24).tube(kettle, [[0.13, y + 0.035, 0.05], [0.165, y + 0.06, 0.05], [0.18, y + 0.1, 0.05]], 0.0125).tube(lid, [[-0.02, y + 0.09, 0.05], [-0.01, y + 0.185, 0.05], [0.05, y + 0.21, 0.05], [0.11, y + 0.185, 0.05], [0.12, y + 0.09, 0.05]], 0.006);
  group.add(slits, k.done());
  group.name = 'Iron stove';
  return {
    group, spout: [0.185, y + 0.108, 0.05],
    burn(power, q) { const f = power * (0.82 + 0.12 * Math.sin(q * 0.57) + 0.08 * Math.sin(q * 1.31 + 2)); fire.color.setRGB(1.4 * f + 0.12, 0.5 * f + 0.05, 0.1 * f + 0.04); (halo.material as T.SpriteMaterial).opacity = 0.5 * f; },
  };
}

/** Boneka kain bergaun, rambut benang. Duduk di asal, menghadap +z. Tinggi 24 cm. */
export function ragDoll() {
  const t = new Toy(0.0028), skin = toon(0xecc9a0), dress = toon(0x5f7f86), yarn = toon(0xa5532f), black = toon(0x2a1d24), dot = toon(0xe7d3a2);
  t.lathe(dress, [[0, 0], [0.066, 0.002], [0.07, 0.012], [0.042, 0.07], [0.03, 0.1], [0, 0.104]], undefined, undefined, 24).ball(skin, [0, 0.148, 0.002], [0.047, 0.045, 0.042], undefined, 22);
  for (const s of [-1, 1]) { t.rod(skin, [s * 0.03, 0.09, 0.004], [s * 0.075, 0.05, 0.03], 0.012, 0.011, 12).rod(skin, [s * 0.026, 0.016, 0.03], [s * 0.034, 0.012, 0.115], 0.014, 0.012, 12).ball(black, [s * 0.035, 0.018, 0.12], [0.014, 0.02, 0.016], undefined, 12).ball(black, [s * 0.017, 0.153, 0.042], 0.0048, undefined, 8).ball(toon(0xe58a78), [s * 0.028, 0.138, 0.036], [0.008, 0.006, 0.004], undefined, 8); for (let i = 0; i < 5; i++) t.ball(yarn, [s * (0.05 + i * 0.002), 0.14 - i * 0.02, -0.006], 0.0135, undefined, 10); }
  t.tube(black, [[-0.013, 0.134, 0.0425], [0, 0.128, 0.0435], [0.013, 0.134, 0.0425]], 0.0016);
  for (let i = 0; i < 11; i++) { const a = -PI * 0.55 + (i / 10) * PI * 1.1; t.ball(yarn, [Math.sin(a) * 0.045, 0.148 + Math.cos(a) * 0.042, 0.01], [0.014, 0.014, 0.02], undefined, 10); }
  t.ball(yarn, [0, 0.156, -0.016], [0.049, 0.047, 0.036], undefined, 18);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; t.ball(dot, [Math.cos(a) * 0.058, 0.026, Math.sin(a) * 0.058], 0.0042, undefined, 6); }
  return t.done();
}
/** Baskom enamel dengan air dan kain lap di bibirnya. */
export function washBasin() {
  const t = new Toy(0.003), tin = toon(0xe4e6e2), rim = toon(0x3f6f94), water = toon(0x9cc6cf), cloth = toon(0xd9cfb6);
  t.lathe(tin, [[0, 0], [0.085, 0], [0.1, 0.012], [0.15, 0.075], [0.165, 0.079], [0.146, 0.077], [0.096, 0.018], [0, 0.014]], undefined, undefined, 38).ring(rim, [0, 0.0785, 0], 0.16, 0.0055, [PI / 2, 0, 0]).lathe(water, [[0.128, 0.052], [0, 0.052]], undefined, undefined, 30);
  t.box(cloth, [0.15, 0.062, 0.03], [0.012, 0.075, 0.12], 0.005, [0, 0.1, 0.45]).box(cloth, [0.128, 0.078, 0.03], [0.05, 0.01, 0.12], 0.004, [0, 0.1, 0.25]);
  return t.done();
}
/** Kain kompres basah yang dilipat, sedikit melengkung mengikuti dahi. Tengahnya di asal, lebarnya di x, permukaannya ke +z. */
export function compress(color = 0xe6dcc4, r = 0.13) {
  const t = new Toy(0.0018), cloth = toon(color), round = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
  // Dua lipatan padat yang tepinya membulat: dari samping tetap terbaca sebagai kain tebal, bukan lembaran.
  const fold = (lift: number, thick: number, k: number) => {
    const g = new T.SphereGeometry(1, 60, 30), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = (round(p.getX(i), 0.3) * 0.085 * k) / r, y = round(p.getY(i), 0.3) * 0.0425 * k, R = r + lift + (thick / 2) * (1 + round(p.getZ(i), 0.75)) + 0.0011 * Math.sin(a * 13 + y * 60);
      p.setXYZ(i, Math.sin(a) * R, y - 0.012 * Math.abs(a), Math.cos(a) * R - r);
    }
    g.computeVertexNormals();
    return g;
  };
  t.add(cloth, fold(0.0005, 0.0085, 1)).add(cloth, fold(0.0078, 0.0068, 0.95));
  const o = t.done();
  o.name = 'Compress';
  return o;
}
/** Selimut wol yang dilipat, dibawa di kedua lengan: beberapa lipatan yang tepinya melendut, bergaris di pinggirnya. Tengahnya di asal, lebarnya di x. */
export function blanket(color = 0x7b2f2a, o: { w?: number; d?: number; folds?: number; stripe?: string } = {}) {
  const { w = 0.4, d = 0.27, folds = 4, stripe = '#e9d8b4' } = o, r = mulberry32(17), t = new Toy(0.0028), round = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
  const wool = toon(0xffffff, { map: drawn(512, 256, (c) => {
    c.fillStyle = `#${new T.Color(color).getHexString()}`; c.fillRect(0, 0, 512, 256);
    // Dua garis di dekat ujungnya, dan anyaman wolnya.
    for (const x of [62, 96, 416, 450]) { c.fillStyle = stripe; c.fillRect(x, 0, x === 62 || x === 450 ? 20 : 9, 256); }
    for (let i = 0; i < 5200; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,240,220,0.055)' : 'rgba(20,6,4,0.09)'; c.fillRect(r() * 512, r() * 256, 1 + r() * 5, 1.4); }
  }) });
  for (let n = 0; n < folds; n++) {
    const g = new T.SphereGeometry(1, 56, 30), p = g.attributes.position, uv = g.attributes.uv, thick = 0.021 - 0.0015 * n, kx = 1 - 0.02 * n - 0.012 * r(), kz = 1 - 0.03 * n - 0.02 * r(), dx = (r() - 0.5) * 0.008, dz = (r() - 0.5) * 0.01, y0 = -0.03 + n * 0.0215;
    for (let i = 0; i < p.count; i++) {
      const x = round(p.getX(i), 0.28) * (w / 2) * kx, z = round(p.getZ(i), 0.28) * (d / 2) * kz, u = x / (w / 2), q = z / (d / 2);
      // Bagian yang tidak ditopang lengannya melendut sedikit ke bawah.
      p.setXYZ(i, x + dx, y0 + (thick / 2) * round(p.getY(i), 0.62) + 0.0018 * Math.sin(x * 34 + n * 2) * Math.cos(z * 27 + n) - 0.016 * Math.abs(u) ** 3 - 0.008 * Math.abs(q) ** 3, z + dz);
      uv.setXY(i, u * 0.5 + 0.5, q * 0.5 + 0.5);
    }
    g.computeVertexNormals(); t.add(wool, g);
  }
  const out = t.done(); out.name = 'Folded blanket'; return out;
}
/** Tirai jendela sebelah, asal di ujung atas dalam, jatuh ke bawah, lebarnya ke +x. `sway` 0..1 mengembungkannya ke +z. */
export function curtain(w = 0.42, h = 0.95, color = 0xd9c7a0) {
  const NX = 18, NY = 12, g = new T.PlaneGeometry(1, 1, NX, NY), p = g.attributes.position, cloth = toon(0xffffff, { side: T.DoubleSide, map: drawn(256, 256, (c) => { c.fillStyle = `#${new T.Color(color).getHexString()}`; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(170,70,50,0.55)'; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { c.beginPath(); c.arc(22 + i * 43 + (j % 2) * 20, 22 + j * 43, 5.5, 0, 7); c.fill(); } }) }), mesh = new T.Mesh(g, cloth);
  mesh.castShadow = true; mesh.frustumCulled = false;
  const shape = (sway: number, t: number) => {
    for (let i = 0; i < p.count; i++) { const u = (i % (NX + 1)) / NX, v = Math.floor(i / (NX + 1)) / NY, blow = sway * v ** 1.6; p.setXYZ(i, u * w * (0.72 + 0.1 * v), -v * h * (1 - 0.05 * blow), 0.018 * Math.sin(u * 26) * (0.5 + 0.5 * v) + blow * (0.2 + 0.05 * Math.sin(t * 0.21 + u * 5) + 0.03 * Math.sin(t * 0.37 + v * 6))); }
    p.needsUpdate = true; g.computeVertexNormals();
  };
  shape(0, 0);
  return { mesh, shape };
}
