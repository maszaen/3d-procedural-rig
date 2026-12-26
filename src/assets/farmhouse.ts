/**
 * Kamar di rumah petani bunga: dinding papan kapur, tempat tidur anak, tungku besi, meja kecil dengan lampu dan pot bunga, ikatan
 * bunga kering di langit-langit, dan gambar anak di dinding. Dibangun lengkap dengan teras kecil di depan pintunya.
 *
 * Titik nol di tengah lantai, y = 0 sisi atas lantai, tanah di `ROOM.ground`. Pintu dan jendela di dinding −z.
 */
import * as T from 'three';
import { mulberry32 } from '../sim/mathx';
import { cotBed, curtain, driedBunch, ironStove, lastFlower, nightStand, oilLamp, quilt, ragDoll, stool, washBasin, type LastFlower, type OilLamp, type Quilt, type Stove } from './homeProps';
import { board, casing, floorBoards, plankDoor, timberTones, type Hole } from './planks';
import { Toy, toon, type P3 } from './toy';

const PI = Math.PI;
export const ROOM = {
  x0: -2.3, x1: 2.1, z0: -2.1, z1: 2.0, high: 2.5, wall: 0.12,
  ground: -0.6,
  door: { x0: -2.0, x1: -1.06, high: 2.02 },
  window: { x0: 1.12, x1: 1.86, y0: 1.02, y1: 1.74 },
  /** tempat tidur: tengahnya. Kepalanya di dinding −z */
  bed: { x: 0.25, z: -1.18 },
  stand: { x: -0.56, z: -1.84, h: 0.5 },
  stool: { x: 1.06, z: -1.44 },
  stove: { x: 1.6, z: 0.5 },
} as const;
/** Benda padat kamar ini, untuk `stage.solids`: [nama, tengah, ukuran]. */
export const ROOM_SOLIDS: Array<[string, P3, P3]> = [
  ['dinding belakang', [(ROOM.door.x1 + ROOM.x1) / 2, 1.25, ROOM.z0 - 0.06], [ROOM.x1 - ROOM.door.x1, 2.5, 0.12]], ['kusen', [(ROOM.x0 + ROOM.door.x0) / 2, 1.25, ROOM.z0 - 0.06], [ROOM.door.x0 - ROOM.x0, 2.5, 0.12]],
  ['dinding kiri', [ROOM.x0 - 0.06, 1.25, 0], [0.12, 2.5, 4.2]], ['dinding kanan', [ROOM.x1 + 0.06, 1.25, 0], [0.12, 2.5, 4.2]],
  ['kasur', [ROOM.bed.x, 0.27, ROOM.bed.z], [1.0, 0.26, 1.6]], ['kepala tempat tidur', [ROOM.bed.x, 0.62, ROOM.bed.z - 0.81], [1.05, 0.6, 0.05]], ['kaki tempat tidur', [ROOM.bed.x, 0.42, ROOM.bed.z + 0.81], [1.05, 0.3, 0.05]],
  ['meja lampu', [ROOM.stand.x, 0.42, ROOM.stand.z], [0.44, 0.16, 0.36]], ['tungku', [ROOM.stove.x, 0.33, ROOM.stove.z], [0.56, 0.42, 0.56]], ['meja cuci', [1.86, 0.39, -0.72], [0.42, 0.78, 0.8]],
];

function picture(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d')!);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
/** Gambar krayon anak: satu keluarga di kebun bunga, setangkai bunga besar, dan rumah dengan matahari. */
const CRAYONS: Array<(c: CanvasRenderingContext2D) => void> = [
  (c) => {
    c.strokeStyle = '#5d8a3c'; for (let i = 0; i < 40; i++) { c.beginPath(); c.moveTo(12 + i * 9.5, 262); c.lineTo(8 + i * 9.5 + (i % 3) * 4, 236 - (i % 4) * 5); c.stroke(); }
    ([[92, 1, '#3f6fa0', '#4a2f1f'], [196, 0.94, '#b04a3a', '#8a4a24'], [146, 0.58, '#e0a030', '#a4552c']] as const).forEach(([x, k, dress, hair], i) => {
      const y = 244, H = 150 * k; c.strokeStyle = dress; c.lineWidth = 7;
      c.beginPath(); c.moveTo(x, y - H * 0.62); c.lineTo(x - 20 * k, y - H * 0.2); c.lineTo(x + 20 * k, y - H * 0.2); c.closePath(); c.stroke(); for (let q = 0; q < 6; q++) { c.beginPath(); c.moveTo(x - 14 * k, y - H * (0.24 + q * 0.055)); c.lineTo(x + 14 * k, y - H * (0.26 + q * 0.055)); c.stroke(); }
      c.strokeStyle = '#5a4030'; c.lineWidth = 5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * 8 * k, y - H * 0.2); c.lineTo(x + s * 10 * k, y); c.moveTo(x + s * 5 * k, y - H * 0.52); c.lineTo(x + s * 40 * k, y - H * (0.36 + (i === 2 ? 0.2 : 0))); c.stroke(); }
      c.beginPath(); c.arc(x, y - H * 0.78, 21 * Math.max(0.75, k), 0, 7); c.stroke(); c.strokeStyle = hair; c.lineWidth = 8; c.beginPath(); c.arc(x, y - H * 0.78, 23 * Math.max(0.75, k), PI * 1.05, PI * 1.95); c.stroke();
      c.fillStyle = '#2a1d24'; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * 7, y - H * 0.8, 2.8, 0, 7); c.fill(); } c.strokeStyle = '#a8281f'; c.lineWidth = 3; c.beginPath(); c.arc(x, y - H * 0.77, 9, 0.3, PI - 0.3); c.stroke();
    });
    for (const [x, y, k] of [[34, 212, '#d23b33'], [254, 206, '#e07a2e'], [286, 222, '#b03f8a'], [322, 204, '#d23b33'], [356, 224, '#e0a030']] as const) { c.strokeStyle = '#5d8a3c'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 258); c.lineTo(x, y); c.stroke(); c.strokeStyle = k; c.lineWidth = 7; for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; c.beginPath(); c.arc(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 5, 0, 7); c.stroke(); } }
    c.strokeStyle = '#e8b030'; c.lineWidth = 7; c.beginPath(); c.arc(340, 50, 22, 0, 7); c.stroke(); for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; c.beginPath(); c.moveTo(340 + Math.cos(a) * 33, 50 + Math.sin(a) * 33); c.lineTo(340 + Math.cos(a) * 47, 50 + Math.sin(a) * 47); c.stroke(); }
  },
  (c) => {
    c.strokeStyle = '#5d8a3c'; c.lineWidth = 11; c.beginPath(); c.moveTo(190, 268); c.bezierCurveTo(176, 210, 204, 190, 194, 146); c.stroke(); c.beginPath(); c.moveTo(186, 226); c.bezierCurveTo(140, 220, 128, 190, 112, 188); c.moveTo(194, 214); c.bezierCurveTo(240, 206, 252, 180, 268, 178); c.stroke();
    c.strokeStyle = '#d23b33'; c.lineWidth = 12; for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; for (const r of [20, 11]) { c.beginPath(); c.ellipse(194 + Math.cos(a) * 52, 92 + Math.sin(a) * 52, r + 10, r, a, 0, 7); c.stroke(); } }
    c.strokeStyle = '#e8b030'; for (let r = 4; r < 26; r += 7) { c.beginPath(); c.arc(194, 92, r, 0, 7); c.stroke(); }
  },
  (c) => {
    c.strokeStyle = '#8a4a2a'; c.lineWidth = 9; c.strokeRect(112, 120, 160, 120); c.beginPath(); c.moveTo(92, 126); c.lineTo(192, 48); c.lineTo(292, 126); c.stroke(); c.strokeStyle = '#3f6fa0'; c.strokeRect(178, 176, 36, 62); c.strokeStyle = '#e0a030'; c.strokeRect(130, 144, 30, 30); c.strokeRect(232, 144, 30, 30);
    c.strokeStyle = '#777'; c.lineWidth = 6; c.beginPath(); c.moveTo(246, 84); c.bezierCurveTo(262, 50, 238, 40, 262, 12); c.stroke(); c.strokeStyle = '#5d8a3c'; c.lineWidth = 7; for (let i = 0; i < 22; i++) { c.beginPath(); c.moveTo(20 + i * 17, 262); c.lineTo(26 + i * 17, 244); c.stroke(); }
  },
];
function crayon(i: number, w: number) {
  const m = new T.Mesh(new T.PlaneGeometry(w, w * 0.74), toon(0xffffff, { map: picture(384, 284, (c) => { c.fillStyle = ['#f3ead2', '#eee0c0', '#f1e6cc'][i % 3]; c.fillRect(0, 0, 384, 284); c.lineCap = c.lineJoin = 'round'; c.lineWidth = 4; CRAYONS[i % 3](c); }) }));
  m.receiveShadow = true;
  return m;
}

export interface FarmhouseRoom {
  group: T.Group;
  /** Daun pintu depan: `rotation.y` 0 = tertutup, 1,7 = terbuka ke dalam kamar. */
  door: T.Group;
  lamp: OilLamp; stove: Stove; flower: LastFlower; quilt: Quilt;
  /** Tirai kiri dan kanan, `shape(sway, t)`. */
  curtains: Array<ReturnType<typeof curtain>>;
}
export function farmhouseRoom(o: { sleeper?: number } = {}): FarmhouseRoom {
  const g = new T.Group(), { x0, x1, z0, z1, high, wall, ground, door, window: win, bed, stand, stool: seat, stove: hearth } = ROOM, w = wall / 2, rnd = mulberry32(46);
  const add = <O extends T.Object3D>(thing: O, x: number, y: number, z: number, turn = 0) => { thing.position.set(x, y, z); thing.rotation.y = turn; g.add(thing); return thing; };

  /* ── Dinding, lantai, langit-langit ── */
  const s = new Toy(0), lime = timberTones(0xcdb890, 3, 61, 0.35), floor = timberTones(0x8c6240, 4, 64, 0.9), beam = timberTones(0x6b4529, 2, 67), dark = toon(0x2b1d15), stone = toon(0x8b8378), siding = timberTones(0xd9d2c2, 2, 69, 0.4);
  floorBoards(s, floor, { x0, x1, z0, z1, wide: 0.24, seed: 8 });
  s.box(dark, [(x0 + x1) / 2, -0.06, (z0 + z1) / 2], [x1 - x0 + wall * 2, 0.04, z1 - z0 + wall * 2]).box(stone, [(x0 + x1) / 2, ground / 2 - 0.05, (z0 + z1) / 2], [x1 - x0 + wall * 2 - 0.1, -ground - 0.06, z1 - z0 + wall * 2 - 0.1]);
  const back: Hole[] = [{ from: door.x0 - x0, to: door.x1 - x0, y0: 0, y1: door.high }, { from: win.x0 - x0, to: win.x1 - x0, y0: win.y0, y1: win.y1 }];
  /** Papan tegak dari `a` ke `b`, dilubangi. `face` = sisi yang menghadap ke dalam. */
  const paneling = (a: [number, number], b: [number, number], face: P3, holes: Hole[] = []) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, n = Math.round(len / 0.19), pw = len / n;
    for (let i = 0; i < n; i++) {
      const d = (i + 0.5) * pw, px = a[0] + ux * d, pz = a[1] + uz * d;
      let runs: Array<[number, number]> = [[0, high]];
      for (const h of holes) if (d + pw * 0.45 > h.from && d - pw * 0.45 < h.to) runs = runs.flatMap(([p, q]): Array<[number, number]> => [[p, Math.min(q, h.y0)], [Math.max(p, h.y1), q]]).filter(([p, q]) => q - p > 0.02);
      for (const [p, q] of runs) {
        const m = lime[Math.floor(rnd() * 3)], cut = rnd() * 40;
        board(s, m, [px - face[0] * 0.012, p, pz - face[2] * 0.012], [px - face[0] * 0.012, q, pz - face[2] * 0.012], pw - 0.005, 0.024, { up: face, cut, round: 0.004 });
        board(s, siding[i % 2], [px - face[0] * (wall - 0.01), p, pz - face[2] * (wall - 0.01)], [px - face[0] * (wall - 0.01), q, pz - face[2] * (wall - 0.01)], pw, 0.02, { up: face, cut: cut + 3 });
      }
    }
    // Lis kaki dan sela gelap di balik papannya.
    let floorRuns: Array<[number, number]> = [[0, len]];
    for (const h of holes) if (h.y0 < 0.1) floorRuns = floorRuns.flatMap(([p, q]): Array<[number, number]> => [[p, Math.min(q, h.from)], [Math.max(p, h.to), q]]).filter(([p, q]) => q - p > 0.02);
    for (const [p, q] of floorRuns) board(s, beam[0], [a[0] + ux * p + face[0] * 0.01, 0.06, a[1] + uz * p + face[2] * 0.01], [a[0] + ux * q + face[0] * 0.01, 0.06, a[1] + uz * q + face[2] * 0.01], 0.12, 0.022, { up: face, cut: p + 2 });
    board(s, beam[0], [a[0] + face[0] * 0.012, high - 0.05, a[1] + face[2] * 0.012], [b[0] + face[0] * 0.012, high - 0.05, b[1] + face[2] * 0.012], 0.1, 0.024, { up: face, cut: 5 });
  };
  paneling([x0, z0], [x1, z0], [0, 0, 1], back);
  paneling([x0, z1], [x1, z1], [0, 0, -1]);
  paneling([x0, z0], [x0, z1], [1, 0, 0]);
  paneling([x1, z0], [x1, z1], [-1, 0, 0]);
  casing(s, beam[1], (d, y) => [x0 + d, y, z0 - w], back[0], [0, 0, 1], { wide: 0.09, thick: wall + 0.05 });
  casing(s, beam[1], (d, y) => [x0 + d, y, z0 - w], back[1], [0, 0, 1], { wide: 0.07, thick: wall + 0.06, sill: true });
  const wx = (win.x0 + win.x1) / 2, wy = (win.y0 + win.y1) / 2;
  board(s, beam[1], [wx, win.y0, z0 - w], [wx, win.y1, z0 - w], 0.026, 0.03, { up: [0, 0, 1] });
  board(s, beam[1], [win.x0, wy, z0 - w], [win.x1, wy, z0 - w], 0.026, 0.03, { up: [0, 0, 1] });
  for (let i = 0, n = 18; i < n; i++) { const z = z0 - wall + ((i + 0.5) * (z1 - z0 + 2 * wall)) / n; board(s, floor[(i * 3) % 4], [x0 - wall, high + 0.015, z], [x1 + wall, high + 0.015, z], (z1 - z0 + 2 * wall) / n - 0.004, 0.03, { cut: i * 4 }); }
  for (const x of [-1.05, 0.72]) board(s, beam[0], [x, high - 0.08, z0], [x, high - 0.08, z1], 0.12, 0.15, { round: 0.014, cut: x * 5 });
  // Atap, teras, dan anak tangga.
  for (const q of [-1, 1]) for (let i = 0; i < 20; i++) { const z = z0 - 0.5 + ((i + 0.5) * (z1 - z0 + 0.9)) / 20, cx = (x0 + x1) / 2; board(s, floor[i % 4], [cx, high + 0.95, z], [cx + q * 2.75, high + 0.02, z], (z1 - z0 + 0.9) / 20 + 0.02, 0.028, { cut: i + q }); }
  floorBoards(s, floor, { x0: x0 - 0.1, x1: 0.6, z0: z0 - 1.55, z1: z0 - wall, along: 'z', y: -0.05, seed: 21, wide: 0.2 });
  s.box(dark, [-0.85, -0.28, z0 - 0.86], [2.9, 0.38, 1.3]);
  for (const x of [x0 + 0.02, 0.48]) { board(s, siding[0], [x, ground, z0 - 1.46], [x, high + 0.1, z0 - 1.46], 0.1, 0.1, { round: 0.012, cut: x }); }
  for (const [a, b] of [[-0.92, 0.48]] as const) for (const y of [0.42, 0.74]) board(s, siding[1], [a, y, z0 - 1.46], [b, y, z0 - 1.46], 0.06, 0.05, { cut: y * 9 });
  board(s, siding[0], [-0.92, -0.05, z0 - 1.46], [-0.92, 0.78, z0 - 1.46], 0.08, 0.08, { round: 0.01 });
  for (let i = 0; i < 13; i++) board(s, floor[i % 4], [x0 - 0.2 + i * 0.235, high + 0.12, z0 - 1.75], [x0 - 0.2 + i * 0.235, high + 0.36, z0], 0.23, 0.026, { cut: i * 3 });
  for (const [z, y] of [[-1.75, -0.24], [-2.05, -0.43]] as const) board(s, floor[1], [door.x0 - 0.1, y, z0 + z], [door.x1 + 0.1, y, z0 + z], 0.32, 0.05, { round: 0.008 });
  g.add(s.done());

  /* ── Tempat tidur, meja lampu, bunga ── */
  add(cotBed(), bed.x, 0, bed.z);
  const cover = quilt(o.sleeper ?? 1.1, 0.04);
  add(cover.group, bed.x, 0, bed.z);
  add(nightStand(stand.h), stand.x, 0, stand.z);
  const lamp = oilLamp(), flower = lastFlower();
  add(lamp.group, stand.x - 0.1, stand.h, stand.z - 0.05);
  add(flower.group, stand.x + 0.1, stand.h, stand.z - 0.06, 0.5);
  add(ragDoll(), bed.x + 0.31, 0.475, bed.z - 0.6, -0.25);
  add(stool(), seat.x, 0, seat.z, 0.4);

  /* ── Tungku, meja cuci, rak ── */
  const stove = ironStove(high);
  add(stove.group, hearth.x, 0, hearth.z, -PI * 0.62);
  const f = new Toy(0.0035), pine = timberTones(0x8a5f3a, 3, 73), iron = toon(0x4a4b50), cream = toon(0xe9dfc6), blue = toon(0x4f7f9c), rust = toon(0xb0623e);
  const wash = { x: 1.88, z: -0.72 };
  for (let i = 0; i < 3; i++) board(f, pine[i], [wash.x - 0.14 + i * 0.14, 0.765, wash.z - 0.4], [wash.x - 0.14 + i * 0.14, 0.765, wash.z + 0.4], 0.137, 0.03, { cut: i * 6 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) board(f, pine[0], [wash.x + a * 0.17, 0, wash.z + b * 0.36], [wash.x + a * 0.17, 0.75, wash.z + b * 0.36], 0.045, 0.045, { round: 0.007, cut: a + b * 2 });
  for (const y of [0.24, 0.69]) board(f, pine[1], [wash.x - 0.19, y, wash.z - 0.36], [wash.x - 0.19, y, wash.z + 0.36], y > 0.5 ? 0.1 : 0.04, 0.02, { up: [1, 0, 0], cut: y * 8 });
  board(f, pine[2], [wash.x, 0.26, wash.z - 0.36], [wash.x, 0.26, wash.z + 0.36], 0.36, 0.02, { cut: 4 });
  // Kendi, piring, dan cangkir di rak dinding kanan.
  f.lathe(cream, [[0, 0], [0.055, 0], [0.075, 0.03], [0.082, 0.08], [0.062, 0.14], [0.048, 0.17], [0.058, 0.2], [0.05, 0.2], [0.04, 0.17], [0, 0.15]], [wash.x - 0.02, 0.78, wash.z + 0.27], undefined, 30).ring(blue, [wash.x - 0.02, 0.86, wash.z + 0.27], 0.083, 0.0045, [PI / 2, 0, 0]).tube(cream, [[wash.x - 0.02, 0.95, wash.z + 0.33], [wash.x - 0.02, 0.94, wash.z + 0.385], [wash.x - 0.02, 0.86, wash.z + 0.37], [wash.x - 0.02, 0.83, wash.z + 0.34]], 0.009);
  for (const y of [1.34, 1.72]) { board(f, pine[1], [x1 - 0.1, y, -1.2], [x1 - 0.1, y, 0.05], 0.19, 0.022, { cut: y * 7 }); for (const z of [-1.1, -0.05]) board(f, pine[0], [x1 - 0.012, y - 0.12, z], [x1 - 0.16, y - 0.016, z], 0.03, 0.03); }
  for (let i = 0; i < 4; i++) { const z = -1.06 + i * 0.2; f.lathe(i % 2 ? blue : cream, [[0, 0], [0.05, 0.002], [0.085, 0.012], [0.088, 0.016], [0.05, 0.01], [0, 0.008]], [x1 - 0.045, 1.44, z], [0, 0, PI / 2 - 0.16], 30); }
  for (let i = 0; i < 3; i++) f.lathe([rust, cream, blue][i], [[0, 0], [0.032, 0], [0.036, 0.004], [0.04, 0.062], [0.036, 0.062], [0.032, 0.01], [0, 0.008]], [x1 - 0.1, 1.352, -0.24 + i * 0.1], undefined, 22);
  for (let i = 0; i < 6; i++) f.box([rust, blue, toon(0x7e9464), toon(0x9a4a4e), cream, toon(0xc98a3f)][i], [x1 - 0.09, 1.835 - (i % 2) * 0.012, -1.1 + i * 0.045], [0.14, 0.205 - (i % 2) * 0.024, 0.036], 0.004);
  f.lathe(rust, [[0, 0], [0.05, 0], [0.07, 0.07], [0.058, 0.13], [0.066, 0.15], [0.055, 0.15], [0, 0.13]], [x1 - 0.1, 1.732, -0.3], undefined, 26);
  // Gantungan, alat kebun, dan keranjang di dinding kiri.
  board(f, pine[2], [x0 + 0.014, 1.62, -1.3], [x0 + 0.014, 1.62, 0.4], 0.09, 0.022, { up: [1, 0, 0], cut: 3 });
  for (let i = 0; i < 6; i++) f.rod(iron, [x0 + 0.02, 1.61, -1.15 + i * 0.3], [x0 + 0.09, 1.64, -1.15 + i * 0.3], 0.006, 0.006, 8);
  const straw = toon(0xd9b368), band = toon(0x8a3f30), shawl = toon(0x6b7f9a), work = toon(0x7a6248);
  f.lathe(straw, [[0, 0.1], [0.07, 0.098], [0.085, 0.08], [0.09, 0.012], [0.18, 0], [0.182, 0.006], [0.094, 0.02], [0, 0.092]].map(([r, y]): [number, number] => [r, y]), [x0 + 0.1, 1.56, -0.85], [0, 0, -PI / 2 + 0.22], 32).ring(band, [x0 + 0.125, 1.565, -0.85], 0.09, 0.012, [0, PI / 2, 0.0]);
  for (const [z, m, long] of [[-0.55, shawl, 0.62], [-0.25, work, 0.78]] as const) { const q = new T.CylinderGeometry(0.05, 0.15, long, 20, 6, true), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), u = 0.5 - p.getY(i) / long, k = 1 + 0.2 * u * Math.sin(a * 5 + z * 9); p.setXYZ(i, Math.max(-0.03, p.getX(i) * k * 0.62), p.getY(i) - 0.02 * Math.sin(a * 4) * u, p.getZ(i) * k); } q.computeVertexNormals(); (m as T.MeshToonMaterial).side = T.DoubleSide; f.add(m, q, [x0 + 0.075, 1.63 - long / 2, z]); }
  f.rod(pine[0], [x0 + 0.24, 0, 0.18], [x0 + 0.05, 1.5, 0.12], 0.014, 0.014, 12).box(iron, [x0 + 0.05, 1.5, 0.19], [0.03, 0.02, 0.16], 0.004, [0.35, 0, 0]);
  const basket = (x: number, z: number, r: number, h: number) => { f.lathe(straw, [[0, 0], [r * 0.8, 0], [r, h], [r * 0.95, h], [r * 0.76, 0.02], [0, 0.02]], [x, 0, z], undefined, 34); for (let k = 0; k < 5; k++) f.ring(k % 2 ? straw : work, [x, (h * (k + 0.5)) / 5, z], r * (0.8 + (0.2 * (k + 0.5)) / 5) + 0.004, 0.0075, [PI / 2, 0, 0]); f.ring(straw, [x, h, z], r * 0.97, 0.011, [0, 0.4, 0], PI); };
  basket(x0 + 0.27, -0.42, 0.19, 0.22); basket(x0 + 0.24, 0.6, 0.16, 0.18);
  // Kayu bakar di samping tungku.
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) f.rod(pine[(i + row) % 3], [x1 - 0.08 - row * 0.005, 0.06 + row * 0.095, 1.0 + i * 0.108 + row * 0.054], [x1 - 0.46, 0.062 + row * 0.095, 1.0 + i * 0.108 + row * 0.054], 0.05, 0.047, 14);
  // Galah bunga kering di antara dua balok.
  f.rod(pine[1], [-1.05, 2.2, -0.72], [0.98, 2.2, -0.72], 0.012, 0.012, 10);
  for (const x of [-0.95, 0.86]) f.rod(work, [x, 2.2, -0.72], [x, 2.47, -0.72], 0.0045, 0.0045, 6);
  g.add(f.done());
  [0xb5523f, 0xc98a3f, 0x7d5f9c, 0xc4a04a, 0xa8485c, 0xd0a060, 0x8c5f86].forEach((c, i) => { const b = add(driedBunch(c, i * 3 + 1), -0.82 + i * 0.26, 2.2, -0.72, i * 1.3); b.rotation.z = (rnd() - 0.5) * 0.12; });
  add(washBasin(), wash.x - 0.02, 0.78, wash.z - 0.1, -PI / 2);

  /* ── Permadani lingkar, gambar anak ── */
  const rug = new T.Mesh(new T.CircleGeometry(1, 60), toon(0xffffff, { map: picture(512, 512, (c) => { const tone = ['#9a4a4e', '#d9c7a0', '#5f7f86', '#c98a3f', '#7e6a4e', '#b4553f', '#e7d3a2']; for (let r = 256, i = 0; r > 0; r -= 15, i++) { c.fillStyle = tone[i % 7]; c.beginPath(); c.arc(256, 256, r, 0, 7); c.fill(); c.strokeStyle = 'rgba(50,30,20,.35)'; c.lineWidth = 2; const n = Math.max(6, Math.round(r / 3.4)); for (let k = 0; k < n; k++) { const a = (k / n) * PI * 2; c.beginPath(); c.moveTo(256 + Math.cos(a) * (r - 1), 256 + Math.sin(a) * (r - 1)); c.lineTo(256 + Math.cos(a + 9 / r) * (r - 14), 256 + Math.sin(a + 9 / r) * (r - 14)); c.stroke(); } } }) }));
  rug.rotation.x = -PI / 2; rug.scale.set(1.02, 0.72, 1); rug.position.set(-0.55, 0.008, 0.3); rug.receiveShadow = true;
  g.add(rug);
  [[0, 0.36, 0.26, 1.46, -0.03], [1, 0.27, -0.14, 1.33, 0.07], [2, 0.29, 0.66, 1.31, -0.06]].forEach(([i, wide, x, y, turn]) => { const m = crayon(i, wide); m.position.set(x, y, z0 + 0.004); m.rotation.z = turn; g.add(m); });

  /* ── Tirai dan pintu ── */
  const curtains = [curtain(0.36, 0.9), curtain(0.36, 0.9)];
  curtains[0].mesh.position.set(win.x0 - 0.06, win.y1 + 0.06, z0 + 0.03);
  curtains[1].mesh.position.set(win.x1 + 0.06, win.y1 + 0.06, z0 + 0.03); curtains[1].mesh.scale.x = -1;
  g.add(...curtains.map((c) => c.mesh), new Toy(0.002).rod(iron, [win.x0 - 0.12, win.y1 + 0.065, z0 + 0.035], [win.x1 + 0.12, win.y1 + 0.065, z0 + 0.035], 0.007, 0.007, 10).done());
  const leaf = new Toy(0.0035), hinge = new T.Group();
  plankDoor(leaf, timberTones(0x7d5a3a, 3, 79, 0.9), iron, { w: door.x1 - door.x0 - 0.03, h: door.high - 0.05 });
  // Engselnya di kusen kiri, daunnya terbuka ke dalam. Sisi palangnya menghadap ke dalam.
  hinge.add(leaf.done());
  add(hinge, door.x0 + 0.015, 0.01, z0 - 0.02);
  g.name = 'Farmhouse room';
  return { group: g, door: hinge, lamp, stove, flower, quilt: cover, curtains };
}
