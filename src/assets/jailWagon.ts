/**
 * Kereta tahanan: kandang berjeruji di atas gerobak, bangku kusir di depan, pintu bergembok di belakang.
 * Depan = +x, sisi penonton = +z, alas di y = 0. Semua ukuran penting ada di `JAIL` supaya akting dan kamera tidak menebak.
 */
import * as T from 'three';
import { makeWoodPlankTexture } from '../sim/townTextures';
import { Toy, toon, type P3 } from './toy';

export const JAIL = {
  /** lantai kandang, batas dalamnya, dan langit-langit */
  floor: 0.95, back: -1.35, front: 1.35, side: 0.8, top: 3.14,
  /** jari-jari jeruji dan jaraknya */
  bar: 0.017, gap: 0.27,
  /** dudukan bangku kusir */
  seat: 1.4, benchFrom: 2.14, benchTo: 2.62, foot: 3.05,
  /** engsel dan gembok pintu belakang */
  hinge: [-1.35, 0.95, -0.45] as P3, lock: [-1.42, 1.98, 0.45] as P3, doorW: 0.9,
  steps: [[-1.62, 0.63], [-1.92, 0.31]] as Array<[number, number]>,
};
const slope = (d: number) => Math.min(1, Math.max(0, 1 - d / 0.12));
/** Tinggi pijakan di (x, z): geladak, anak tangga, atau tanah, dipasang di `human.surface`. Tepinya melandai sejengkal supaya kaki
 *  turun halus. `on` = tinggi pijakan tokohnya sekarang, jadi yang berdiri di tanah tidak terangkat ke geladak. */
export const wagonSurface = (x: number, z: number, on: number) => {
  let top = 0;
  if (on > JAIL.floor - 0.3) top = JAIL.floor * slope(Math.max(JAIL.back - 0.06 - x, x - 3.3, Math.abs(z) - 0.95));
  for (const [sx, sy] of JAIL.steps) if (on > sy - 0.1) top = Math.max(top, sy * slope(Math.max(Math.abs(x - sx) - 0.15, Math.abs(z) - 0.42)));
  return top;
};
export interface JailWagon {
  group: T.Group;
  /** jeruji di sisi penonton, bisa disembunyikan saat kamera dekat seperti dinding studio */
  near: T.Group;
  /** pintu belakang, engselnya di sumbu y */
  door: T.Group;
  wheels: T.Group[];
}

function lettering(text: string, w: number, h: number, back: string, ink: string) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round((1024 * h) / w);
  const g = c.getContext('2d')!, H = c.height;
  g.fillStyle = back; g.fillRect(0, 0, 1024, H);
  g.strokeStyle = ink; g.lineWidth = 14; g.strokeRect(20, 20, 984, H - 40);
  g.lineWidth = 5; g.strokeRect(40, 40, 944, H - 80);
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${Math.round(H * 0.6)}px Georgia, "Times New Roman", serif`;
  g.save(); g.translate(512, H * 0.53); g.scale(1.12, 1); g.fillText(text, 0, 0); g.restore();
  const star = (x: number) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = H * (i % 2 ? 0.075 : 0.18); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, H / 2 + Math.sin(a) * r); } g.closePath(); g.fill(); };
  star(150); star(874);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function jailWagon(title = 'JAIL'): JailWagon {
  const { floor: F, back: B, front: A, side: S, top: H, bar } = JAIL;
  const plank = makeWoodPlankTexture(0xb98a56, 11, 5), paint = makeWoodPlankTexture(0x2f7480, 5, 4, false), dark = makeWoodPlankTexture(0x6a4529, 21, 4);
  const m = {
    floor: toon(0, { map: plank }), blue: toon(0, { map: paint }), dark: toon(0, { map: dark }), cream: toon(0xf1e3c2), red: toon(0xc2402f), iron: toon(0x474b55), shine: toon(0x6d727d), gold: toon(0xe0ab3f), rim: toon(0x33363d),
  };
  const body = new Toy(), group = body.group, along = Math.PI / 2, nearToy = new Toy();

  // ── Alas dan rangka ──
  body.box(m.floor, [0, F - 0.03, 0], [A - B + 0.16, 0.06, S * 2 + 0.12]);
  body.box(m.blue, [0.55, F - 0.16, 0], [A - B + 1.32, 0.2, S * 2 + 0.06]);
  for (const s of [-1, 1]) {
    body.box(m.cream, [0.55, F - 0.045, s * (S + 0.055)], [A - B + 1.36, 0.05, 0.05], 0.012);
    body.box(m.cream, [0.55, F - 0.265, s * (S + 0.05)], [A - B + 1.36, 0.035, 0.05], 0.01);
    for (let i = 0; i < 9; i++) body.ball(m.gold, [B + 0.1 + i * 0.47, F - 0.155, s * (S + 0.045)], [0.022, 0.022, 0.014], undefined, 12);
  }
  for (const x of [-0.85, 1.85]) body.box(m.dark, [x, 0.62, 0], [0.12, 0.13, 1.86]);
  for (const z of [-0.42, 0.42]) body.box(m.dark, [0.6, 0.71, z], [3.9, 0.1, 0.12]);

  // ── Tiang sudut, bingkai atap ──
  for (const x of [B, A]) for (const z of [-S, S]) {
    const side = z > 0 ? nearToy : body;
    side.box(m.blue, [x, (F + H) / 2, z], [0.1, H - F, 0.1], 0.015);
    side.box(m.cream, [x, F + 0.09, z], [0.13, 0.1, 0.13], 0.015);
    side.box(m.cream, [x, H - 0.09, z], [0.13, 0.1, 0.13], 0.015);
    body.ball(m.gold, [x, H + 0.24, z], 0.055);
    body.rod(m.gold, [x, H + 0.12, z], [x, H + 0.2, z], 0.03, 0.02);
  }
  body.box(m.blue, [0, H + 0.035, 0], [A - B + 0.36, 0.09, S * 2 + 0.36], 0.02);
  body.box(m.cream, [0, H + 0.095, 0], [A - B + 0.42, 0.045, S * 2 + 0.42], 0.015);
  const roof = new T.Shape();
  roof.moveTo(-S - 0.12, 0); roof.quadraticCurveTo(0, 0.42, S + 0.12, 0); roof.lineTo(-S - 0.12, 0);
  body.shape(m.red, roof, A - B + 0.24, [B - 0.12, H + 0.11, 0], [0, along, 0]);
  for (const s of [-1, 1]) for (const y of [F + 0.02, F + 0.5, H - 0.02]) (s > 0 && y === F + 0.5 ? nearToy : body).rod(m.iron, [B, y, s * S], [A, y, s * S], y > F + 0.4 && y < H - 0.1 ? 0.014 : 0.026);
  for (const y of [F + 0.02, F + 0.5, H - 0.02]) body.rod(m.iron, [A, y, -S], [A, y, S], y === F + 0.5 ? 0.014 : 0.026);

  // ── Jeruji: sisi jauh dan depan. Sisi penonton jadi grup sendiri ──
  const n = Math.round((A - B) / JAIL.gap);
  for (let i = 1; i < n; i++) body.rod(m.iron, [B + ((A - B) * i) / n, F, -S], [B + ((A - B) * i) / n, H, -S], bar);
  const across = Math.round((S * 2) / JAIL.gap);
  for (let i = 1; i < across; i++) body.rod(m.iron, [A, F, -S + (S * 2 * i) / across], [A, H, -S + (S * 2 * i) / across], bar);
  for (let i = 1; i < n; i++) nearToy.rod(m.iron, [B + ((A - B) * i) / n, F, S], [B + ((A - B) * i) / n, H, S], bar);
  const near = nearToy.done();
  group.add(near);

  // ── Belakang: kusen, pintu berengsel, tangga ──
  for (const z of [-S / 2 - 0.23, S / 2 + 0.23]) body.rod(m.iron, [B, F, z], [B, H, z], bar);
  for (const z of [-0.47, 0.47]) body.box(m.blue, [B, (F + H) / 2, z], [0.07, H - F, 0.05], 0.01);
  body.rod(m.iron, [B, H - 0.02, -S], [B, H - 0.02, S], 0.026);
  const doorToy = new Toy(), dw = JAIL.doorW, dh = H - F - 0.1;
  for (const z of [0.02, dw - 0.02]) doorToy.box(m.iron, [0, dh / 2 + 0.05, z], [0.035, dh, 0.035], 0.006);
  for (const y of [0.07, 0.95, 1.12, dh]) doorToy.box(m.iron, [0, y, dw / 2], [0.03, 0.035, dw], 0.006);
  for (let i = 1; i < 4; i++) doorToy.rod(m.iron, [0, 0.06, (dw * i) / 4], [0, dh, (dw * i) / 4], bar);
  doorToy.box(m.shine, [0, 1.035, dw - 0.07], [0.05, 0.16, 0.13], 0.012);
  const door = doorToy.done();
  door.position.set(...JAIL.hinge);
  group.add(door);
  for (const [x, y] of JAIL.steps) {
    body.box(m.floor, [x, y, 0], [0.3, 0.05, 0.92]);
    body.box(m.cream, [x - 0.145, y, 0], [0.03, 0.065, 0.94], 0.008);
  }
  for (const z of [-0.42, 0.42]) body.rod(m.dark, [B + 0.02, F - 0.12, z], [-2.02, 0.12, z], 0.035);

  // ── Depan: geladak kecil, bangku kusir, papan kaki ──
  body.box(m.floor, [2.28, F - 0.03, 0], [1.72, 0.06, S * 2 + 0.06]);
  body.box(m.red, [(JAIL.benchFrom + JAIL.benchTo) / 2, JAIL.seat - 0.05, 0], [JAIL.benchTo - JAIL.benchFrom, 0.1, 1.42], 0.035);
  for (const z of [-0.6, 0.6]) { body.box(m.dark, [2.38, (F + JAIL.seat) / 2 - 0.04, z], [0.36, JAIL.seat - F - 0.08, 0.06]); body.box(m.cream, [2.38, JAIL.seat + 0.2, z * 1.17], [0.42, 0.04, 0.05], 0.012); body.rod(m.gold, [2.2, JAIL.seat, z * 1.17], [2.2, JAIL.seat + 0.2, z * 1.17], 0.014); body.rod(m.gold, [2.56, JAIL.seat, z * 1.17], [2.56, JAIL.seat + 0.2, z * 1.17], 0.014); }
  body.box(m.blue, [3.2, F + 0.2, 0], [0.05, 0.52, S * 2 + 0.02], 0.01, [0, 0, -0.42]);
  body.box(m.cream, [3.31, F + 0.45, 0], [0.06, 0.05, S * 2 + 0.05], 0.012, [0, 0, -0.42]);
  for (const z of [-0.52, 0.52]) body.tube(m.dark, [[2.9, 0.78, z], [3.5, 0.84, z], [4.4, 1.06, z], [5.35, 1.12, z]], 0.034);

  // ── Papan nama di dua sisi ──
  const sign = new T.MeshToonMaterial({ map: lettering(title, 1.5, 0.36, '#f1e3c2', '#8a2a20'), gradientMap: m.red.gradientMap });
  for (const s of [-1, 1]) {
    body.box(m.dark, [0, H + 0.24, s * (S + 0.19)], [1.58, 0.44, 0.04], 0.012);
    const board = new T.Mesh(new T.PlaneGeometry(1.5, 0.36), sign);
    board.position.set(0, H + 0.24, s * (S + 0.212));
    if (s < 0) board.rotation.y = Math.PI;
    group.add(board);
  }

  // ── Roda berjari-jari ──
  const wheels: T.Group[] = [];
  for (const [x, r] of [[-0.85, 0.62], [1.85, 0.52]] as const) for (const s of [-1, 1]) {
    const w = new Toy();
    w.ring(m.red, [0, 0, 0], r - 0.05, 0.045);
    w.ring(m.rim, [0, 0, 0], r - 0.012, 0.022);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; w.rod(i % 2 ? m.cream : m.red, [Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0], [Math.cos(a) * (r - 0.06), Math.sin(a) * (r - 0.06), 0], 0.024, 0.017); }
    w.rod(m.cream, [0, 0, -0.09], [0, 0, 0.09], 0.1, 0.1, 24);
    w.rod(m.gold, [0, 0, s * 0.08], [0, 0, s * 0.14], 0.05, 0.035, 18);
    const g = w.done();
    g.position.set(x, r, s * 0.98);
    group.add(g);
    wheels.push(g);
  }
  body.done();
  return { group, near, door, wheels };
}
