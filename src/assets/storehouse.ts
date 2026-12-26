/**
 * Gudang obat Benteng Redrock: bangunan balok kayu lengkap luar dalam. Rak penuh botol, deretan botol berkalung tali di paku kayu,
 * peti, rak senapan, meja juru tulis, dan lonceng alarm di halaman. Pintu, lonceng, dan tiap botol yang tergantung bisa digerakkan.
 *
 * Titik nol di tengah lantai, y = 0 sisi atas lantai (tanah di `STORE.ground`). Pintu di sisi +x, jendela berjeruji di sisi −x.
 */
import * as T from 'three';
import { mulberry32 } from '../sim/mathx';
import { medicineBottle, rifle, type BottleLook } from './fieldProps';
import { board, casing, floorBoards, logWall, plankDoor, timberTones, type Hole } from './planks';
import { spotAt, swarm } from './swarm';
import { Toy, toon, type P3 } from './toy';

const PI = Math.PI;
export const STORE = {
  /** setengah ukuran dalamnya */
  x: 2.6, z: 2.3, high: 2.7, wall: 0.17,
  /** tanah di luar, dihitung dari lantai */
  ground: -0.16,
  door: { z0: 0.45, z1: 1.5, high: 2.025 },
  window: { z0: -0.6, z1: 0.45, y0: 1.35, y1: 2.025 },
  /** meja juru tulis: tengah, lebar (x), panjang (z), tinggi */
  desk: { x: -0.62, z: -0.05, w: 0.64, l: 1.5, h: 0.66 },
  chair: { x: -1.32, z: -0.05 },
  /** paku kayu di dinding selatan: tinggi, letak pertama, jarak, dan jumlahnya */
  pegs: { y: 1.62, x0: -2.05, step: 0.235, n: 18, z: 2.17, cord: 0.2 },
  bell: [4.7, 1.98, 0.98] as P3,
} as const;
/** Letak ujung paku ke-`i`, tempat tali botolnya menggantung. */
export const pegAt = (i: number): P3 => [STORE.pegs.x0 + i * STORE.pegs.step, STORE.pegs.y + 0.012, STORE.pegs.z];

/** Benda padat di dalam gudang, untuk `stage.solids`: [nama, tengah, ukuran]. */
export const STORE_SOLIDS: Array<[string, P3, P3]> = (() => {
  const { x, z, high, wall, door, desk } = STORE, w = wall / 2, out: Array<[string, P3, P3]> = [];
  out.push(['dinding utara', [0, high / 2, -z - w], [2 * x, high, wall]], ['dinding selatan', [0, high / 2, z + w], [2 * x, high, wall]], ['dinding barat', [-x - w, high / 2, 0], [wall, high, 2 * z]]);
  out.push(['dinding timur', [x + w, high / 2, (-z + door.z0) / 2], [wall, high, door.z0 + z]], ['dinding timur', [x + w, high / 2, (z + door.z1) / 2], [wall, high, z - door.z1]], ['ambang pintu', [x + w, (high + door.high) / 2, (door.z0 + door.z1) / 2], [wall, high - door.high, door.z1 - door.z0]]);
  out.push(['meja', [desk.x, desk.h - 0.024, desk.z], [desk.w, 0.048, desk.l]]);
  for (const s of [-1, 1]) out.push(['laci meja', [desk.x + 0.03, 0.31, desk.z + s * 0.545], [desk.w - 0.14, 0.62, 0.36]]);
  out.push(['rak botol', [-x + 0.14, 1.1, -1.5], [0.28, 2.2, 1.56]], ['rak botol', [-x + 0.14, 1.1, 1.42], [0.28, 2.2, 1.72]]);
  return out;
})();

function print(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d')!);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const flatPrint = (m: T.Material, w: number, h: number, at: P3, turn: P3 = [0, 0, 0]) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(...at); o.rotation.set(...turn); o.receiveShadow = true; return o; };

/** Peti papan bertulisan, alas di y = 0, tulisannya menghadap +z dan −z. */
export function stencilCrate(o: { w?: number; h?: number; d?: number; lines?: [string, string]; color?: number; cross?: boolean; seed?: number } = {}) {
  const { w = 0.56, h = 0.36, d = 0.38, lines = ['MEDICAL', 'FORT REDROCK'], color = 0xb48a55, cross = true, seed = 3 } = o, g = new T.Group(), t = new Toy(0.0035), tones = timberTones(color, 2, seed), iron = toon(0x4b4a4c), rnd = mulberry32(seed);
  const n = 3, bh = (h - 0.02) / n;
  for (let i = 0; i < n; i++) {
    const y = 0.01 + (i + 0.5) * bh;
    for (const s of [-1, 1]) {
      board(t, tones[i % 2], [-w / 2, y, s * (d / 2 - 0.009)], [w / 2, y, s * (d / 2 - 0.009)], bh - 0.005, 0.018, { up: [0, 0, 1], cut: rnd() * 30 });
      board(t, tones[(i + 1) % 2], [s * (w / 2 - 0.009), y, -d / 2 + 0.018], [s * (w / 2 - 0.009), y, d / 2 - 0.018], bh - 0.005, 0.018, { up: [1, 0, 0], cut: rnd() * 30 });
    }
  }
  for (const x of [-1, 1]) for (const s of [-1, 1]) board(t, tones[0], [x * (w / 2 - 0.05), 0, s * (d / 2 + 0.008)], [x * (w / 2 - 0.05), h, s * (d / 2 + 0.008)], 0.05, 0.016, { up: [0, 0, 1], cut: 9 });
  for (let i = 0; i < 3; i++) board(t, tones[i % 2], [-w / 2 - 0.01, h, (i - 1) * (d / 3 + 0.004)], [w / 2 + 0.01, h, (i - 1) * (d / 3 + 0.004)], d / 3 - 0.003, 0.02, { cut: i * 6 });
  for (const s of [-1, 1]) t.ring(iron, [s * (w / 2 + 0.012), h * 0.62, 0], 0.045, 0.006, [0, PI / 2, 0], PI).box(iron, [s * (w / 2 + 0.004), h * 0.62, 0], [0.008, 0.03, 0.13], 0.002);
  g.add(t.done());
  const ink = toon(0xffffff, { map: print(512, 300, (c) => {
    c.clearRect(0, 0, 512, 300); c.textAlign = 'center';
    if (cross) { c.fillStyle = '#a8281f'; c.fillRect(228, 14, 56, 112); c.fillRect(200, 42, 112, 56); }
    c.fillStyle = '#3a2417'; c.font = 'bold 82px "Courier New", monospace'; c.fillText(lines[0], 256, cross ? 206 : 150); c.font = 'bold 44px "Courier New", monospace'; c.fillText(lines[1], 256, cross ? 262 : 214);
  }) });
  ink.transparent = true; ink.polygonOffset = true; ink.polygonOffsetFactor = -2;
  for (const s of [1, -1]) g.add(flatPrint(ink, w * 0.62, w * 0.62 * (300 / 512), [0, h * 0.5, s * (d / 2 + 0.0015)], [0, s > 0 ? 0 : PI, 0]));
  g.name = 'Stencilled crate';
  return g;
}

/** Karung goni terisi, diikat di ujungnya. Berdiri di y = 0. */
export function fullSack(color = 0xb59a6b, seed = 2) {
  const t = new Toy(0.004), cloth = toon(color), rope = toon(0x7a5a34), rnd = mulberry32(seed), g = new T.LatheGeometry([[0, 0], [0.15, 0.004], [0.185, 0.05], [0.2, 0.16], [0.19, 0.3], [0.155, 0.4], [0.085, 0.455], [0.045, 0.475], [0.066, 0.52], [0.078, 0.55], [0.03, 0.545], [0, 0.53]].map(([r, y]) => new T.Vector2(r, y)), 28), p = g.attributes.position, a0 = rnd() * 6;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.045 * Math.sin(3 * a + a0 + y * 7) + (y > 0.42 ? 0.16 * Math.sin(9 * a) : 0.018 * Math.sin(11 * a + y * 20)); p.setXYZ(i, x * k + 0.02 * Math.sin(y * 8 + a0), y, z * k * 0.86); }
  g.computeVertexNormals();
  t.add(cloth, g).ring(rope, [0.004, 0.472, 0], 0.045, 0.009, [PI / 2, 0, 0], PI * 2);
  const o = t.done();
  o.name = 'Full sack';
  return o;
}

/** Kursi berlengan juru tulis: dudukan kulit, sandaran bilah yang rebah sedikit. Asal di lantai, menghadap +z. Dudukannya di 0,47 m. */
export function clerkChair() {
  const t = new Toy(0.004), [w] = timberTones(0x6f4527, 1, 21), hide = toon(0x7b3f2a), brass = toon(0xc9973f), leg = (a: P3, b: P3) => board(t, w, a, b, 0.042, 0.042, { round: 0.009 });
  for (const s of [-1, 1]) {
    leg([s * 0.215, 0, 0.2], [s * 0.21, 0.66, 0.19]);
    leg([s * 0.2, 0, -0.23], [s * 0.2, 0.45, -0.2]);
    leg([s * 0.2, 0.43, -0.2], [s * 0.19, 1.02, -0.32]);
    board(t, w, [s * 0.215, 0.672, 0.24], [s * 0.21, 0.69, -0.27], 0.062, 0.026, { round: 0.01 });
    board(t, w, [s * 0.21, 0.2, -0.2], [s * 0.212, 0.2, 0.19], 0.026, 0.026);
    board(t, w, [s * 0.21, 0.41, -0.2], [s * 0.212, 0.41, 0.19], 0.05, 0.028, { up: [1, 0, 0] });
  }
  for (const [y, z] of [[0.41, 0.19], [0.41, -0.2], [0.24, 0.19]] as const) board(t, w, [-0.2, y, z], [0.2, y, z], 0.045, 0.026, { up: [0, 0, 1] });
  t.box(hide, [0, 0.452, -0.004], [0.41, 0.052, 0.4], 0.02);
  for (let i = 0; i < 6; i++) t.ball(brass, [-0.18 + i * 0.072, 0.44, 0.201], 0.007, undefined, 8);
  const lean = Math.atan2(0.12, 0.59);
  for (const y of [0.99, 0.6]) { const z = -0.2 - (y - 0.43) * Math.tan(lean); board(t, w, [-0.2, y, z], [0.2, y, z], y > 0.9 ? 0.1 : 0.05, 0.028, { up: [0, 0.2, 1], round: 0.01, cut: y * 7 }); }
  for (let i = 0; i < 5; i++) { const x = -0.13 + i * 0.065; board(t, w, [x, 0.6, -0.235], [x, 0.97, -0.31], 0.034, 0.014, { up: [0, 0.2, 1], cut: i * 5 }); }
  const g = t.done();
  g.name = 'Clerk chair';
  return g;
}

/** Meja juru tulis dengan dua laci. Asal di lantai di tengahnya, panjangnya searah z, yang duduk di sisi −x. */
export function clerkDesk() {
  const { w, l, h } = STORE.desk, t = new Toy(0.004), tones = timberTones(0x7c4f2e, 3, 12), dark = timberTones(0x5f3b22, 2, 17), brass = toon(0xc9973f);
  for (let i = 0; i < 4; i++) { const x = -w / 2 + ((i + 0.5) * w) / 4; board(t, tones[i % 3], [x, h - 0.02, -l / 2], [x, h - 0.02, l / 2], w / 4 - 0.002, 0.04, { cut: i * 7, round: 0.006 }); }
  board(t, dark[0], [-w / 2 + 0.05, h - 0.062, -l / 2 + 0.05], [-w / 2 + 0.05, h - 0.062, l / 2 - 0.05], 0.05, 0.024, { up: [1, 0, 0] });
  board(t, dark[0], [w / 2 - 0.05, h - 0.062, -l / 2 + 0.05], [w / 2 - 0.05, h - 0.062, l / 2 - 0.05], 0.05, 0.024, { up: [1, 0, 0] });
  for (const s of [-1, 1]) {
    const z = s * 0.545, d = 0.36, x0 = -w / 2 + 0.1, x1 = w / 2 - 0.06;
    for (const q of [-1, 1]) board(t, dark[0], [x0, 0.33, z + q * (d / 2 - 0.012)], [x1, 0.33, z + q * (d / 2 - 0.012)], 0.52, 0.022, { up: [0, 0, 1], cut: q * 3 + s });
    for (const x of [x0, x1]) for (const q of [-1, 1]) board(t, dark[1], [x, 0, z + q * (d / 2 - 0.02)], [x, 0.6, z + q * (d / 2 - 0.02)], 0.05, 0.05, { round: 0.006 });
    board(t, dark[1], [x1, 0.34, z - d / 2], [x1, 0.34, z + d / 2], 0.5, 0.018, { up: [1, 0, 0], cut: 11 });
    for (const y of [0.16, 0.33, 0.5]) { board(t, tones[1], [x0 - 0.012, y, z - d / 2 + 0.03], [x0 - 0.012, y, z + d / 2 - 0.03], 0.15, 0.02, { up: [1, 0, 0], cut: y * 20 }); t.ball(brass, [x0 - 0.034, y, z], [0.012, 0.014, 0.014], undefined, 10); }
  }
  const g = t.done();
  g.name = 'Clerk desk';
  return g;
}

/** Rak dinding dengan tiang dan papan datar. Panjangnya searah z di −x ruang, dari `z0` sampai `z1`. */
function shelving(t: Toy, tones: T.Material[], z0: number, z1: number, levels: number[]) {
  const x = -STORE.x, deep = 0.27, posts = Math.max(2, Math.round((z1 - z0) / 0.85) + 1);
  for (let i = 0; i < posts; i++) { const z = z0 + 0.02 + ((z1 - z0 - 0.04) * i) / (posts - 1); for (const d of [0.03, deep]) board(t, tones[1], [x + d, 0, z], [x + d, 2.26, z], 0.042, 0.042, { cut: i * 4 + d * 9, round: 0.006 }); }
  levels.forEach((y, k) => { for (const d of [0.075, 0.205]) board(t, tones[k % tones.length], [x + d, y - 0.012, z0], [x + d, y - 0.012, z1], 0.128, 0.024, { cut: k * 6 + d * 20 }); board(t, tones[1], [x + deep + 0.012, y + 0.012, z0], [x + deep + 0.012, y + 0.012, z1], 0.04, 0.012, { up: [1, 0, 0], cut: k * 3 }); });
}

/** Isi rak: jenis botol yang berbeda warna. */
const KINDS: BottleLook[] = [
  { liquid: 0xa8461a, glass: 0xd98a45, clear: 0.62 }, { liquid: 0x275f86, glass: 0x6fa9cc, clear: 0.62, name: 'QUININE', flower: '#2f6a8f' },
  { liquid: 0x4a7a33, glass: 0x93b56a, clear: 0.6, name: 'BALSAM', flower: '#5b8a3c' }, { liquid: 0x6a3520, glass: 0xa9683a, clear: 0.7, name: 'SALTS', flower: '#8a6b2f' },
];

export interface Storehouse {
  group: T.Group;
  /** Daun pintu: `rotation.y` 0 = tertutup, 2,6 = terbuka lebar ke halaman. */
  door: T.Group;
  /** Lonceng alarm di tiangnya: `rotation.x` mengayunkannya. */
  bell: T.Group;
  /** Ujung tali loncengnya ditarik ke titik ini (ruang gudang). `null` = menggantung lurus. Panggil sesudah loncengnya diputar. */
  pull(to: T.Vector3 | null): void;
  /** Kursi juru tulis, bisa dipindah atau dirobohkan. */
  chair: T.Object3D;
  /** Ayunan botol ke-`i` di paku kayu (radian, menyamping), atau `null` kalau sudah diambil. Panggil `hung.done()` sesudahnya. */
  hang(i: number, swing: number | null, nod?: number): void;
  hung: { done(): void };
}

export function storehouse(o: { pegs?: (i: number) => boolean } = {}): Storehouse {
  const g = new T.Group(), { x: X, z: Z, high, wall, ground, door, window: win, desk, chair, pegs, bell } = STORE, rnd = mulberry32(1887), w = wall / 2;
  const add = <O extends T.Object3D>(thing: O, x: number, y: number, z: number, turn = 0) => { thing.position.set(x, y, z); thing.rotation.y = turn; g.add(thing); return thing; };

  /* ── Bangunannya ── */
  const shell = new Toy(0), logs = timberTones(0x8a5f3b, 4, 2, 0.8), mud = toon(0xb09a78), planks = timberTones(0x96683f, 4, 6, 1), trim = timberTones(0x6d4628, 2, 9), iron = toon(0x3c3f45), stone = toon(0x8b8378), dark = toon(0x2a1c14);
  const east: Hole = { from: door.z0 + Z + w, to: door.z1 + Z + w, y0: 0, y1: door.high }, west: Hole = { from: win.z0 + Z + w, to: win.z1 + Z + w, y0: win.y0, y1: win.y1 };
  logWall(shell, logs, mud, [-X - w, -Z - w], [X + w, -Z - w], { high, seed: 5, overhang: 0.17 });
  logWall(shell, logs, mud, [-X - w, Z + w], [X + w, Z + w], { high, seed: 6, overhang: 0.17 });
  logWall(shell, logs, mud, [-X - w, -Z - w], [-X - w, Z + w], { high, seed: 7, holes: [west] });
  logWall(shell, logs, mud, [X + w, -Z - w], [X + w, Z + w], { high, seed: 8, holes: [east] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) board(shell, trim[0], [sx * (X + w), ground, sz * (Z + w)], [sx * (X + w), high, sz * (Z + w)], wall + 0.03, wall + 0.03, { round: 0.012, cut: sx + sz * 2 });
  casing(shell, trim[0], (d, y) => [X + w, y, d - Z - w], east, [1, 0, 0], { wide: 0.1, thick: wall + 0.06 });
  casing(shell, trim[0], (d, y) => [-X - w, y, d - Z - w], west, [1, 0, 0], { wide: 0.08, thick: wall + 0.06, sill: true });
  for (let i = 1; i <= 6; i++) { const z = win.z0 + ((win.z1 - win.z0) * i) / 7; shell.rod(iron, [-X - w, win.y0, z], [-X - w, win.y1, z], 0.0125, 0.0125, 12); }
  shell.box(iron, [-X - w, (win.y0 + win.y1) / 2, (win.z0 + win.z1) / 2], [0.012, 0.03, win.z1 - win.z0 - 0.1], 0.003);
  floorBoards(shell, planks, { x0: -X, x1: X, z0: -Z, z1: Z, seed: 4 });
  shell.box(dark, [0, -0.052, 0], [X * 2, 0.02, Z * 2]).box(stone, [0, ground / 2 - 0.05, 0], [X * 2 + wall * 2.5, -ground - 0.02, Z * 2 + wall * 2.5], 0.02);
  board(shell, planks[1], [X + wall, -0.018, door.z0 - 0.02], [X + wall, -0.018, door.z1 + 0.02], 0.2, 0.04, { round: 0.01 });
  shell.box(stone, [X + 0.42, ground + 0.045, (door.z0 + door.z1) / 2], [0.42, 0.1, 1.2], 0.03);
  // Balok langit-langit, papan di atasnya, lalu atap rendah.
  for (const x of [-1.75, 0, 1.75]) board(shell, trim[1], [x, high - 0.065, -Z], [x, high - 0.065, Z], 0.15, 0.17, { round: 0.014, cut: x * 3 });
  for (let i = 0, n = 20; i < n; i++) { const z = -Z - wall + ((i + 0.5) * (2 * Z + 2 * wall)) / n; board(shell, planks[i % 4], [-X - wall, high + 0.035, z], [X + wall, high + 0.035, z], (2 * Z + 2 * wall) / n - 0.004, 0.03, { cut: i * 5 }); }
  const eave = X + 0.52, ridge = 0.86;
  for (const s of [-1, 1]) {
    const n = 23, long = 2 * Z + 0.9;
    for (let i = 0; i < n; i++) { const z = -long / 2 + ((i + 0.5) * long) / n; board(shell, logs[(i * 3 + (s > 0 ? 1 : 0)) % 4], [0, high + ridge, z], [s * eave, high + 0.03 + (i % 2 ? 0.012 : 0), z], long / n + 0.02, 0.026, { cut: i * 3 + s }); }
    for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9, top = high + ridge * (1 - u); board(shell, logs[i % 4], [s * u * (X + wall), high, -Z - w], [s * u * (X + wall), top - 0.03, -Z - w], 0.3, 0.03, { up: [0, 0, 1], cut: i }); board(shell, logs[(i + 1) % 4], [s * u * (X + wall), high, Z + w], [s * u * (X + wall), top - 0.03, Z + w], 0.3, 0.03, { up: [0, 0, 1], cut: i + 9 }); }
  }
  for (const s of [-1, 1]) board(shell, trim[1], [s * (X + wall + 0.01), high + 0.1, -Z - wall], [s * (X + wall + 0.01), high + 0.1, Z + wall], 0.24, 0.05, { up: [1, 0, 0], cut: s * 5 });
  board(shell, trim[0], [0, high + ridge + 0.03, -Z - 0.5], [0, high + ridge + 0.03, Z + 0.5], 0.16, 0.05, { round: 0.012 });
  g.add(shell.done());

  /* ── Rak botol di kiri dan kanan jendela ── */
  const rack = new Toy(0.0035), wood = timberTones(0x805532, 3, 25), levels = [0.3, 0.72, 1.14, 1.56, 1.98];
  shelving(rack, wood, -2.28, -0.72, levels);
  shelving(rack, wood, 0.57, 2.28, levels);
  g.add(rack.done());
  const rows: T.Matrix4[][] = KINDS.map(() => []);
  for (const [z0, z1, seed] of [[-2.2, -0.8, 3], [0.65, 2.2, 8]] as const) levels.forEach((y, k) => {
    if (!k) return;
    for (const d of [0.075, 0.185]) for (let z = z0 + rnd() * 0.03; z < z1; z += 0.068 + rnd() * 0.012) {
      if (rnd() < 0.07) { z += 0.06; continue; }
      const block = (Math.floor((z - z0) / 0.52) * 3 + k * 2 + seed) % KINDS.length;
      rows[block].push(spotAt(-X + d + (rnd() - 0.5) * 0.014, y + 0.103 * 1.12, z, PI / 2 + (rnd() - 0.5) * 0.5, 1.12));
    }
  });
  rows.forEach((at, i) => at.length && g.add(swarm(medicineBottle({ ...KINDS[i], detail: 11 }), at).group));

  /* ── Botol berkalung di paku kayu ── */
  const line = new Toy(0.0035), south = Z - 0.012;
  board(line, wood[0], [pegs.x0 - 0.14, pegs.y, south], [pegs.x0 + (pegs.n - 1) * pegs.step + 0.14, pegs.y, south], 0.11, 0.024, { up: [0, 0, 1], cut: 6 });
  for (let i = 0; i < pegs.n; i++) line.rod(wood[1], [pegAt(i)[0], pegs.y - 0.006, south], [pegAt(i)[0], pegs.y + 0.014, pegs.z - 0.022], 0.0088, 0.0074, 10).ball(wood[1], [pegAt(i)[0], pegs.y + 0.016, pegs.z - 0.026], 0.0118, undefined, 10);
  // Papan di atasnya: selimut gulung, peti kecil, dan ember.
  for (const d of [0.07, 0.2]) board(line, wood[2], [-2.3, 2.06, Z - d], [2.35, 2.06, Z - d], 0.128, 0.026, { cut: d * 30 });
  for (const x of [-2.1, -0.7, 0.7, 2.1]) board(line, wood[1], [x, 1.86, Z - 0.03], [x, 2.045, Z - 0.22], 0.034, 0.034, { round: 0.006 });
  const wools = [0x7d3b34, 0x5d6b54, 0x8a7a5a].map((c) => toon(c)), strap = toon(0x4a2f1d);
  for (let i = 0; i < 6; i++) { const x = -1.98 + i * 0.29, m = wools[(i * 2) % 3], r = 0.092 - (i % 2) * 0.008; line.rod(m, [x, 2.075 + r, Z - 0.29], [x, 2.075 + r, Z - 0.02], r, r, 22); for (const k of [0.62, 0.35, 0.14]) line.ring(toon(0x2f2622), [x, 2.075 + r, Z - 0.291], r * k, 0.0035); for (const z of [Z - 0.24, Z - 0.09]) line.ring(strap, [x, 2.075 + r, z], r + 0.002, 0.006); }
  g.add(line.done());
  const hung = swarm(medicineBottle({ detail: 18, cord: pegs.cord }), Array.from({ length: pegs.n }, () => new T.Matrix4()));
  const hang = (i: number, swing: number | null, nod = 0) => { if (swing === null) return hung.place(i, null); const [x, y, z] = pegAt(i); hung.place(i, spotAt(x, y, z, PI, 1, nod, swing)); };
  for (let i = 0; i < pegs.n; i++) hang(i, !o.pegs || o.pegs(i) ? 0 : null);
  hung.done();
  g.add(hung.group);

  /* ── Peti, karung, tong, senapan ── */
  const crates: Array<[number, number, number, number, Parameters<typeof stencilCrate>[0]]> = [
    [0.38, 0, 2.04, 0.05, {}], [0.98, 0, 2.05, -0.04, { seed: 5, color: 0xa87f4d }], [0.66, 0.375, 2.06, 0.1, { seed: 7, w: 0.5, h: 0.3 }], [-1.86, 0, 2.02, 0.03, { seed: 9, lines: ['BANDAGES', 'U.S. ARMY'], color: 0xbf9a66 }],
    [2.2, 0, -1.92, 0.08, { seed: 12, w: 0.62, h: 0.4 }], [2.24, 0.415, -1.9, -0.1, { seed: 14, w: 0.5, h: 0.32, lines: ['QUININE', 'KEEP DRY'], cross: false }], [1.52, 0, -2.02, -0.06, { seed: 15, lines: ['BLANKETS', '12 PCS'], cross: false, color: 0x9d7747 }], [2.28, 0, -1.14, PI / 2 + 0.05, { seed: 18, color: 0xb0874f }],
  ];
  for (const [x, y, z, turn, how] of crates) add(stencilCrate(how), x, y, z, turn);
  for (const [x, z, turn, c, s] of [[1.68, 2.02, 0.3, 0xb59a6b, 2], [2.1, 1.98, 1.4, 0xa88d60, 5], [1.86, 1.7, 2.2, 0xbda47a, 9], [2.3, -0.42, 0.8, 0xb59a6b, 4]] as const) add(fullSack(c, s), x, 0, z, turn);
  const guns = new Toy(0.0035), north = -Z + 0.012;
  for (const y of [0.42, 1.12]) board(guns, wood[1], [-1.9, y, north], [-0.35, y, north], 0.09, 0.03, { up: [0, 0, 1], cut: y * 5 });
  board(guns, wood[0], [-1.9, 0.12, north + 0.09], [-0.35, 0.12, north + 0.09], 0.2, 0.03, { cut: 2 });
  for (let i = 0; i < 7; i++) guns.rod(wood[2], [-1.77 + i * 0.22 + 0.055, 1.12, north], [-1.77 + i * 0.22 + 0.055, 1.13, north + 0.13], 0.009, 0.008, 8);
  // Peta lembah, daftar jaga, dan mantel kapten di gantungan.
  for (const x of [0.62, 0.92]) guns.rod(iron, [x, 1.62, north], [x, 1.635, north + 0.09], 0.007, 0.007, 8).ball(iron, [x, 1.645, north + 0.095], 0.011, undefined, 8);
  g.add(guns.done());
  g.add(swarm(rifle(), Array.from({ length: 6 }, (_, i) => new T.Matrix4().compose(new T.Vector3(-1.77 + i * 0.22, 0.475, north + 0.105), new T.Quaternion().setFromEuler(new T.Euler(-PI / 2 + 0.05, 0, 0)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), 0.35)), new T.Vector3(1, 1, 1)))).group);
  add(coat(), 0.62, 1.62, north + 0.085, 0);
  const paper = (w0: number, h0: number, paint: (c: CanvasRenderingContext2D) => void) => toon(0xffffff, { map: print(w0, h0, paint) });
  const lines = (c: CanvasRenderingContext2D, x: number, y: number, wide: number, n: number, gap: number, seed: number) => { const r = mulberry32(seed); c.strokeStyle = '#4a3424'; c.lineWidth = 2.4; for (let i = 0; i < n; i++) { c.beginPath(); let px = x; while (px < x + wide * (0.7 + r() * 0.3)) { const word = 10 + r() * 34; c.moveTo(px, y + i * gap); for (let k = 0; k < word; k += 5) c.lineTo(px + k, y + i * gap + (r() - 0.5) * 7); px += word + 9; } c.stroke(); } };
  g.add(flatPrint(paper(512, 360, (c) => {
    c.fillStyle = '#e6d3a6'; c.fillRect(0, 0, 512, 360); c.strokeStyle = '#8a6a3c'; c.lineWidth = 6; c.strokeRect(9, 9, 494, 342);
    c.strokeStyle = '#4d7f96'; c.lineWidth = 11; c.beginPath(); c.moveTo(40, 60); c.bezierCurveTo(180, 40, 150, 200, 260, 190); c.bezierCurveTo(360, 180, 330, 300, 470, 300); c.stroke();
    c.strokeStyle = '#7a4a2a'; c.lineWidth = 3; c.setLineDash([9, 7]); c.beginPath(); c.moveTo(60, 300); c.bezierCurveTo(170, 220, 240, 230, 300, 120); c.lineTo(450, 70); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#7d5637'; for (const [x, y] of [[90, 130], [120, 118], [390, 200], [420, 215], [440, 190], [210, 300], [240, 310]]) { c.beginPath(); c.moveTo(x - 15, y + 12); c.lineTo(x, y - 14); c.lineTo(x + 15, y + 12); c.fill(); }
    c.fillStyle = '#a8281f'; c.fillRect(296, 108, 20, 20); c.fillStyle = '#4a2f1a'; c.font = 'bold 26px Georgia, serif'; c.fillText('COPPER VALLEY', 140, 44); c.font = 'italic 19px Georgia, serif'; c.fillText('Redrock', 322, 126);
  }), 0.62, 0.436, [1.42, 1.5, north + 0.006]));
  for (const [z, y, h0, s] of [[-0.62, 1.52, 0.3, 4], [-0.32, 1.46, 0.24, 9], [-1.02, 1.5, 0.26, 13]] as const) g.add(flatPrint(paper(220, 300, (c) => { c.fillStyle = s % 2 ? '#efe2c2' : '#e8d8b0'; c.fillRect(0, 0, 220, 300); lines(c, 22, 52, 176, 9, 25, s); c.fillStyle = '#7a2a1f'; c.fillRect(22, 18, 90, 9); }), h0 * 0.733, h0, [X - 0.006, y, z], [0, -PI / 2, (s % 3) * 0.02 - 0.02]));

  /* ── Meja, kursi, dan yang ada di atas mejanya ── */
  add(clerkDesk(), desk.x, 0, desk.z);
  const seat = add(clerkChair(), chair.x, 0, chair.z, PI / 2);

  /* ── Pintu ── */
  const leaf = new Toy(0.0035), hinge = new T.Group();
  plankDoor(leaf, timberTones(0x7a4e2d, 3, 31, 1), iron, { w: door.z1 - door.z0 - 0.03, h: door.high - 0.045 });
  const board1 = leaf.done();
  // Engselnya di kusen utara sisi luar, terbuka ke halaman; sisi palangnya menghadap ke dalam.
  board1.rotation.y = -PI / 2;
  hinge.add(board1);
  add(hinge, X + wall + 0.012, 0.008, door.z0 + 0.015);

  /* ── Lonceng alarm di halaman ── */
  const post = new Toy(0.0045), pw = trim[0], [bx, by, bz] = bell;
  board(post, pw, [bx + 0.34, ground - 0.1, bz], [bx + 0.34, by + 0.42, bz], 0.13, 0.13, { round: 0.014 });
  board(post, pw, [bx + 0.42, by + 0.3, bz], [bx - 0.16, by + 0.3, bz], 0.1, 0.1, { round: 0.012, cut: 4 });
  board(post, pw, [bx + 0.33, by - 0.1, bz], [bx + 0.02, by + 0.27, bz], 0.07, 0.07, { round: 0.01, cut: 8 });
  for (const s of [-1, 1]) board(post, planks[s > 0 ? 0 : 2], [bx + 0.5, by + 0.47, bz + s * 0.13], [bx - 0.26, by + 0.47, bz + s * 0.13], 0.29, 0.024, { up: [0, 1, s * 0.75], cut: s * 3 });
  post.box(stone, [bx + 0.34, ground + 0.05, bz], [0.42, 0.16, 0.42], 0.04).rod(iron, [bx, by + 0.25, bz - 0.05], [bx, by + 0.25, bz + 0.05], 0.014, 0.014, 10);
  g.add(post.done());
  const cup = new Toy(0.004), metal = toon(0xb08a45), swing = new T.Group();
  cup.lathe(metal, [[0, -0.03], [0.062, -0.05], [0.076, -0.14], [0.11, -0.198], [0.128, -0.218], [0.138, -0.214], [0.128, -0.2], [0.094, -0.15], [0.082, -0.09], [0.072, -0.03], [0.05, -0.006], [0.022, 0], [0, 0.002]]).ring(iron, [0, 0.014, 0], 0.024, 0.008).rod(iron, [0, -0.03, 0], [0, -0.2, 0], 0.006, 0.006, 8).ball(iron, [0, -0.215, 0], 0.024, undefined, 14).ring(metal, [0, -0.155, 0], 0.1, 0.0045, [PI / 2, 0, 0]);
  swing.add(cup.done());
  // Tali pendek di pemukulnya, untuk ditarik.
  const cord = new T.Group(), LONG = 0.27, twine = new Toy(0.003), hemp = toon(0xa98a5c), down = new T.Vector3(0, -1, 0);
  twine.rod(hemp, [0, 0, 0], [0, -LONG, 0], 0.0075, 0.0075, 8).ball(hemp, [0, -LONG, 0], 0.017, undefined, 10);
  cord.add(twine.done());
  cord.position.y = -0.232;
  swing.add(cord);
  add(swing, bx, by + 0.2, bz);
  const pull = (to: T.Vector3 | null) => {
    const d = to ? to.clone().sub(cord.position.clone().applyQuaternion(swing.quaternion).add(swing.position)) : new T.Vector3(0, -LONG, 0);
    cord.scale.y = d.length() / LONG;
    cord.quaternion.copy(swing.quaternion).invert().multiply(new T.Quaternion().setFromUnitVectors(down, d.normalize()));
  };
  g.name = 'Fort storehouse';
  return { group: g, door: hinge, bell: swing, pull, chair: seat, hang, hung };
}

/** Mantel panjang di gantungan, asal di pakunya, menghadap +z. */
function coat() {
  const t = new Toy(0.004), wool = toon(0x3e5f52), trim = toon(0xc9973f), g = new T.CylinderGeometry(0.1, 0.23, 0.92, 26, 8, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), u = 0.5 - y / 0.92, k = 1 + 0.12 * u * Math.sin(a * 6 + 1) + 0.05 * Math.sin(a * 3); p.setXYZ(i, p.getX(i) * k * 1.08, y, Math.max(-0.03, p.getZ(i) * k * 0.5)); }
  g.computeVertexNormals();
  wool.side = T.DoubleSide;
  t.add(wool, g, [0, -0.5, 0.02]).ball(wool, [0, -0.06, 0.02], [0.115, 0.05, 0.06], undefined, 18);
  for (const s of [-1, 1]) t.rod(wool, [s * 0.1, -0.1, 0.03], [s * 0.185, -0.62, 0.045], 0.05, 0.043, 16).ring(trim, [s * 0.182, -0.6, 0.045], 0.0455, 0.005, [PI / 2, 0, s * 0.16]).box(trim, [s * 0.11, -0.045, 0.045], [0.06, 0.012, 0.05], 0.005, [0, 0, -s * 0.35]);
  for (let i = 0; i < 5; i++) t.ball(trim, [0.012, -0.2 - i * 0.11, 0.1 + i * 0.006], 0.009, undefined, 8);
  return t.done();
}
