/**
 * frontier.ts — Perluasan timur "Redrock" untuk peta Wild West (base `town`), di selatan & timur bukit timur:
 *   · Jalan Redrock: lanjutan Jalan Tepi Danau (z = 22.5) ke timur, menyeberangi rel lewat perlintasan.
 *   · Sungai Redrock (lebar 32 m, x 140–172) keluar dari kaki bukit timur dan bermuara ke danau.
 *   · Jembatan Besar Redrock: dek kayu +3.2 m sepanjang 44 m di atas pilar batu, rangka lengkung baja
 *     setinggi 9 m di atas dek, gerbang menara batu di kedua ujung, tanjakan batu 12 m di kedua sisi.
 *   · Ngarai Redrock: jalan berbelok ke utara (x = 219.5) di antara dinding mesa batu merah berlapis
 *     (koridor tersempit 18 m), batu-batu besar & kereta terguling sebagai perlindungan tembak-tembakan.
 *   · Benteng Redrock di ujung ngarai: pagar kayu runcing 34×34 m, menara gerbang kembar, pos komando, barak.
 *   · Gurun: butte, hoodoo, kaktus, semak kering.
 *
 * WAJIB dipanggil SETELAH penempatan pohon/semak kota agar tata letak pohon lama tidak berubah.
 */
import { Kit, MatKey } from './kit';
import { mulberry32 } from './mathx';
import { barrel, crate, hitchRail, trough } from './props';

type Rect = [number, number, number, number];

export const REDROCK = {
  roadZ: 22.5,
  roadHalf: 2.5,
  roadX0: 64,
  trackX: 85.2,
  riverX0: 140,
  riverX1: 172,
  riverZ0: -28,
  riverZ1: 30,
  deckX0: 134,
  deckX1: 178,
  deckH: 3.2,
  deckHalf: 4,
  rampLen: 12,
  canyonX: 219.5,
  fortX0: 202.5,
  fortX1: 236.5,
  fortZ0: -108,
  fortZ1: -74,
  gateHalf: 3.5,
} as const;

const R = REDROCK;
const RZ = R.roadZ;
const CX = R.canyonX;
const RH = R.roadHalf;

/** Jalan tanah baru (digambar seperti ROADS, tapi TIDAK ikut aturan penempatan pohon lama). */
export const FRONTIER_ROADS: Rect[] = [
  [R.roadX0, RZ - RH, R.deckX0 - R.rampLen, RZ + RH], // ujung Jalan Tepi Danau → tanjakan barat
  [R.deckX1 + R.rampLen, RZ - RH, CX + RH, RZ + RH], // tanjakan timur → tikungan ngarai
  [CX - RH, R.fortZ1 - 0.5, CX + RH, RZ - RH], // ngarai ke utara → gerbang benteng
  [R.fortX0, R.fortZ0, R.fortX1, R.fortZ1], // halaman benteng
];

/** Area di mana pohon/semak kota lama dilewati (tanpa mengubah urutan acak pohon lain). */
export const FRONTIER_TREE_CLEAR: Rect[] = [
  [R.roadX0, RZ - RH - 1.5, R.deckX0, RZ + RH + 1.5],
  [R.deckX0 - R.rampLen - 4, RZ - R.deckHalf - 4, R.riverX0, RZ + R.deckHalf + 4],
  [R.riverX0 - 2, R.riverZ0 - 4, R.riverX1 + 2, R.riverZ1],
];

/** Permukaan gurun pasir (visual) di timur sungai. */
export const FRONTIER_SAND: Rect = [R.riverX1 + 0.8, -300, 450, 29.5];

/** Rumah dari town.ts disuntikkan (hindari impor melingkar), sama seperti buildRanch. */
export type FrontierHouseFn = (kit: Kit, w: number, d: number, wall: MatKey, roof: MatKey, ridgeAlongZ: boolean, seed: number, interiorId?: string) => void;

export function buildFrontier(kit: Kit, house: FrontierHouseFn) {
  kit.setFrame(0, 0, 0);
  railCrossing(kit);
  river(kit);
  grandBridge(kit);
  canyon(kit);
  fort(kit, house);
  kit.setFrame(0, 0, 0);
  desert(kit);
  kit.setFrame(0, 0, 0);
}

/* ───────── utilitas ───────── */

/** Balok lurus dari (ax,ay) ke (bx,by) di bidang x-y pada kedalaman z. */
function beam(kit: Kit, mat: MatKey, ax: number, ay: number, bx: number, by: number, z: number, t: number, d = t) {
  const L = Math.hypot(bx - ax, by - ay);
  kit.boxC(mat, (ax + bx) / 2, (ay + by) / 2, z, L, t, d, 0, 0, Math.atan2(by - ay, bx - ax));
}

/* ───────── perlintasan rel ───────── */

function railCrossing(kit: Kit) {
  const x = R.trackX;
  for (let z = RZ - RH; z <= RZ + RH + 0.01; z += 0.5) kit.box('deck', x, 0.07, z, 3.0, 0.16, 0.42, 0, 0);
  for (const [px, pz, face] of [
    [x - 4.2, RZ - RH - 1.2, -1],
    [x + 4.2, RZ + RH + 1.2, 1],
  ] as const) {
    kit.cyl('post', px, 0, pz, 0.08, 3.2, 6);
    for (const s of [-1, 1]) kit.boxC('trim', px + face * 0.08, 2.85, pz, 0.05, 0.22, 1.5, s * 0.62, 0, 0);
    kit.solid(px, pz, 0.25, 0.25);
  }
}

/* ───────── sungai ───────── */

function river(kit: Kit) {
  const { riverX0: x0, riverX1: x1, riverZ0: z0, riverZ1: z1 } = R;
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  kit.box('water', cx, 0, (z0 + z1) / 2, w, 0.03, z1 - z0, 0, 0);
  for (const bx of [x0 - 0.4, x1 + 0.4]) kit.box('soil', bx, 0, (z0 + z1) / 2, 0.8, 0.035, z1 - z0, 0, 0);
  // dinding air padat, celah tepat di bawah dek (dek sendiri setinggi 3.2 m → tak bisa turun ke air)
  const g0 = RZ - R.deckHalf;
  const g1 = RZ + R.deckHalf;
  kit.solid(cx, (z0 + g0) / 2, w, g0 - z0);
  kit.solid(cx, (g1 + z1) / 2, w, z1 - g1);
  kit.solid(cx, z0 - 0.5, w + 2, 1);
  const rnd = mulberry32(6061);
  for (let z = z0 + 3; z < z1 - 3; z += 4 + rnd() * 5) {
    if (z > g0 - 5 && z < g1 + 3) continue;
    for (const side of [x0 - 0.6, x1 + 0.6]) {
      if (rnd() < 0.4) continue;
      kit.rock('rock', side, 0.2, z, 0.6 + rnd() * 0.7, 0.4 + rnd() * 0.4, 0.8 + rnd() * 0.9, rnd() * 3);
    }
  }
  // mata air: tumpukan batu besar tempat sungai keluar dari kaki bukit
  for (let i = 0; i < 12; i++) {
    const x = x0 - 2 + rnd() * (w + 4);
    const s = 1.6 + rnd() * 2.2;
    kit.rock(i % 3 ? 'rock' : 'rockDark', x, s * 0.45, z0 - 1 - rnd() * 3, s * 1.2, s, s, rnd() * 3);
  }
}

/* ───────── Jembatan Besar Redrock ───────── */

function grandBridge(kit: Kit) {
  const { deckX0: X0, deckX1: X1, deckH: H, deckHalf: HW, rampLen: RL } = R;
  const cx = (X0 + X1) / 2;
  const span = X1 - X0;

  // tanjakan batu (linear, persis sama dengan visual) + permukaan kerikil + tembok pembatas
  for (const side of [-1, 1] as const) {
    const rcx = side < 0 ? X0 - RL / 2 : X1 + RL / 2;
    kit.terrain.addRamp(rcx, RZ, RL, HW * 2, H, side < 0 ? 0 : Math.PI, false);
    const pts: Array<[number, number]> = side < 0
      ? [[-RL / 2, 0], [RL / 2, 0], [RL / 2, H]]
      : [[-RL / 2, 0], [RL / 2, 0], [-RL / 2, H]];
    kit.poly('stone', rcx, 0, RZ, pts, HW * 2 + 0.6, 0);
    const ang = Math.atan2(H, RL) * (side < 0 ? 1 : -1);
    const L = Math.hypot(RL, H);
    kit.boxC('gravel', rcx, H / 2 + 0.06, RZ, L, 0.08, HW * 2 - 0.4, 0, 0, ang);
    for (const s of [-1, 1]) {
      const z = RZ + s * (HW + 0.15);
      kit.boxC('stone', rcx, H / 2 + 0.45, z, L, 0.9, 0.35, 0, 0, ang);
      kit.solid(rcx, z, RL, 0.4, 0, H + 3);
    }
  }

  // dek (prim kolisi tanpa balok penuh) + papan + gelagar
  kit.walk('deck', cx, RZ, span, HW * 2, H, 'deck', false);
  kit.box('deck', cx, H - 0.12, RZ, span, 0.12, HW * 2);
  kit.box('deckDark', cx, H - 0.6, RZ, span, 0.48, HW * 2 + 0.4);
  for (let x = X0 + 1; x < X1; x += 2.2) kit.box('metal', x, H - 1.1, RZ, 0.35, 0.5, HW * 2 + 0.6);
  for (const s of [-1, 1]) kit.box('metal', cx, H - 1.3, RZ + s * (HW - 0.6), span, 0.9, 0.4);

  // pilar batu dengan pemecah arus berlian
  for (const px of [X0 + 9, cx, X1 - 9]) {
    kit.box('stone', px, -0.3, RZ, 3.2, H - 1.0, HW * 2 + 1.2);
    kit.box('rockDark', px, -0.3, RZ, 3.4, 0.9, HW * 2 + 1.4);
    for (const s of [-1, 1]) kit.boxC('stone', px, (H - 1.0) / 2 - 0.3, RZ + s * (HW + 1.1), 2.26, H - 1.0, 2.26, 0, Math.PI / 4, 0);
  }

  // rangka lengkung baja (dua sisi) + penggantung + ikatan atas
  const RISE = 9;
  const N = 18;
  const archY = (x: number) => H + 0.4 + RISE * (1 - Math.pow((x - cx) / (span / 2 - 1), 2));
  for (const s of [-1, 1]) {
    const z = RZ + s * (HW - 0.25);
    kit.box('metal', cx, H, z, span, 0.55, 0.5);
    for (let i = 0; i < N; i++) {
      const xa = X0 + 1 + ((span - 2) * i) / N;
      const xb = X0 + 1 + ((span - 2) * (i + 1)) / N;
      beam(kit, 'metal', xa, archY(xa), xb, archY(xb), z, 0.7, 0.55);
    }
    for (let x = X0 + 3.5; x < X1 - 3; x += 2.6) {
      const top = archY(x);
      if (top - H < 0.8) continue;
      kit.box('metal', x, H + 0.5, z, 0.14, top - H - 0.5, 0.14);
    }
    // pagar dek
    const rz = RZ + s * (HW - 0.65);
    kit.box('metal', cx, H + 1.0, rz, span, 0.08, 0.08, 0, 0);
    kit.box('metal', cx, H + 0.5, rz, span, 0.06, 0.06, 0, 0);
    for (let x = X0 + 0.5; x <= X1 - 0.5; x += 2.2) kit.box('metal', x, H, rz, 0.08, 1.05, 0.08, 0, 0);
    kit.solid(cx, rz + s * 0.2, span, 0.5, 0, H + 3);
  }
  for (let x = cx - 12; x <= cx + 12.01; x += 4) kit.box('metal', x, archY(x) - 0.2, RZ, 0.4, 0.4, HW * 2 - 0.5);
  for (let x = cx - 12; x < cx + 12; x += 4) {
    const y = (archY(x) + archY(x + 4)) / 2;
    const L = Math.hypot(4, HW * 2 - 0.5);
    const ang = Math.atan2(HW * 2 - 0.5, 4);
    for (const sg of [-1, 1]) kit.boxC('metal', x + 2, y, RZ, L, 0.14, 0.14, 0, sg * ang, 0);
  }

  // gerbang menara batu di kedua ujung + papan nama
  for (const [gx, yaw] of [
    [X0 - 0.4, -Math.PI / 2],
    [X1 + 0.4, Math.PI / 2],
  ] as const) {
    for (const s of [-1, 1]) {
      const tz = RZ + s * (HW + 1.25);
      kit.box('stone', gx, 0, tz, 2.5, H + 8, 2.5);
      kit.box('rockDark', gx, H + 8, tz, 2.9, 0.5, 2.9);
      kit.cone('roofDark', gx, H + 8.5, tz, 1.9, 2.2, 4, Math.PI / 4);
      kit.box('rockDark', gx, 0, tz, 2.9, 1.2, 2.9);
      kit.solid(gx, tz, 2.6, 2.6, 0, H + 9);
    }
    kit.box('metal', gx, H + 6.3, RZ, 0.6, 0.7, HW * 2 + 2.5);
    kit.setFrame(gx, RZ, yaw);
    kit.sign('REDROCK BRIDGE · 1889', 0, H + 5.55, 0.32, 6.4, 0.75);
    kit.setFrame(0, 0, 0);
  }
}

/* ───────── Ngarai Redrock ───────── */

/**
 * Dinding mesa memanjang searah sumbu z (a0..a1), muka tebing di x = face, menjorok `depth` ke arah
 * dir (−1 barat, +1 timur). Berlapis: badan, pita gelap, puncak, tutup pasir + pilar & longsoran di muka.
 */
function mesaWall(kit: Kit, a0: number, a1: number, face: number, depth: number, h: number, dir: -1 | 1, rnd: () => number) {
  const zc = (a0 + a1) / 2;
  const len = Math.abs(a1 - a0);
  const za = Math.min(a0, a1);
  const xc = face + (dir * depth) / 2;
  kit.box('redRock', xc, 0, zc, depth, h * 0.6, len);
  kit.box('redRockDark', xc + dir * 0.6, h * 0.6, zc, depth - 1.2, h * 0.14, len - 0.8);
  kit.box('redRock', xc + dir * 1.2, h * 0.74, zc, depth - 2.4, h * 0.26, len - 1.8);
  kit.box('sand', xc + dir * 1.2, h, zc, depth - 3, 0.3, len - 2.4);
  for (let z = za + 0.8; z < za + len - 0.8; z += 2.2 + rnd() * 2.2) {
    const pw = 1.6 + rnd() * 2.2;
    const pd = 0.8 + rnd() * 1.6;
    const ph = h * (0.45 + rnd() * 0.5);
    kit.box(rnd() < 0.35 ? 'redRockDark' : 'redRock', face - dir * (pd / 2 - 0.3), 0, z, pd, ph, pw);
  }
  for (let i = 0; i < Math.round(len / 3); i++) {
    const z = za + rnd() * len;
    const s = 0.5 + rnd() * 1.0;
    kit.rock(rnd() < 0.5 ? 'redRock' : 'redRockDark', face - dir * (0.8 + rnd() * 1.2), s * 0.4, z, s * 1.1, s, s * 1.3, rnd() * 3);
  }
  kit.solid(face + (dir * (depth - 2.2)) / 2, zc, depth + 2.2, len, 0, h);
}

/** Butte / batu menjulang berdiri sendiri. */
function butte(kit: Kit, x: number, z: number, w: number, d: number, h: number, rnd: () => number) {
  kit.box('redRock', x, 0, z, w, h * 0.55, d);
  kit.box('redRockDark', x, h * 0.55, z, w * 0.86, h * 0.15, d * 0.86);
  kit.box('redRock', x, h * 0.7, z, w * 0.74, h * 0.3, d * 0.74);
  kit.box('sand', x, h, z, w * 0.66, 0.3, d * 0.66);
  for (let i = 0; i < 6; i++) {
    const a = rnd() * Math.PI * 2;
    const s = 0.7 + rnd() * 1.2;
    kit.rock('redRock', x + Math.cos(a) * (w / 2 + 0.6), s * 0.4, z + Math.sin(a) * (d / 2 + 0.6), s * 1.3, s, s, rnd() * 3);
  }
  kit.solid(x, z, w + 1.6, d + 1.6, 0, h);
}

function hoodoo(kit: Kit, x: number, z: number, h: number) {
  let y = 0;
  const segs = 4;
  for (let i = 0; i < segs; i++) {
    const r = 1.3 - i * 0.18;
    const sh = h / segs;
    kit.rock(i % 2 ? 'redRockDark' : 'redRock', x, y + sh / 2, z, r, sh / 2 + 0.2, r, i * 0.9);
    y += sh;
  }
  kit.rock('sand', x, y + 0.2, z, 1.4, 0.45, 1.4, 0.3);
  kit.solid(x, z, 2.4, 2.4, 0, h);
}

function boulder(kit: Kit, x: number, z: number, s: number, ry: number) {
  kit.rock('redRockDark', x, s * 0.55, z, s * 1.25, s * 0.85, s, ry);
  kit.rock('redRock', x + s * 0.5, s * 0.35, z + s * 0.3, s * 0.6, s * 0.5, s * 0.55, ry + 1);
  kit.solid(x, z, s * 2.2, s * 1.9, ry, s * 1.4);
}

function canyon(kit: Kit) {
  const rnd = mulberry32(42189);
  // dinding barat (dir −1) & timur (dir +1) sepanjang jalan utara; koridor tersempit 18 m di tengah
  mesaWall(kit, 14, -6, CX - 10, 12, 16, -1, rnd);
  mesaWall(kit, -6, -30, CX - 9, 13, 24, -1, rnd);
  mesaWall(kit, -30, -54, CX - 11, 11, 19, -1, rnd);
  mesaWall(kit, 12, -8, CX + 10, 14, 14, 1, rnd);
  mesaWall(kit, -8, -32, CX + 9, 16, 22, 1, rnd);
  mesaWall(kit, -32, -56, CX + 11, 12, 17, 1, rnd);
  // batu-batu besar di jalan (perlindungan saat tembak-tembakan)
  // di tepi jalan (jalur kuda x 218–221 tetap bersih agar kuda yang berpacu tidak menabrak)
  boulder(kit, CX - 4.1, 6, 1.2, 0.4);
  boulder(kit, CX + 4.6, -9, 1.5, 1.9);
  boulder(kit, CX + 3.5, -17, 1.0, 2.6);
  boulder(kit, CX - 4.4, -35, 1.4, 0.9);
  boulder(kit, CX + 3.9, -47, 1.1, 3.3);
  // kereta barang terguling (rintangan, perlindungan)
  kit.withLocal(CX - 5.6, -25, Math.PI / 2 + 0.35, () => {
    kit.boxC('deck', 0, 0.9, 0, 1.45, 3.2, 0.5, 0, 0, Math.PI / 2 - 0.1);
    kit.boxC('deckDark', 0.9, 0.8, 0, 0.5, 1.6, 3.2, 0, 0, 0);
    for (const zz of [-1.1, 1.1]) kit.cylC('deckDark', 1.25, 1.6, zz, 0.55, 0.1, 0, 0, 0, 12);
    kit.solid(0.5, 0, 2.4, 3.6);
  });
  kit.setFrame(0, 0, 0);
  barrel(kit, CX - 4.4, 0, -21.6);
  crate(kit, CX - 3.8, 0, -28.6, 0.75);
}

/* ───────── Benteng Redrock ───────── */

function palisade(kit: Kit, ax: number, az: number, bx: number, bz: number, gaps: Array<[number, number]> = []) {
  const L = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / L;
  const uz = (bz - az) / L;
  const inGap = (t: number) => gaps.some(([g0, g1]) => t > g0 && t < g1);
  for (let t = 0.2; t < L; t += 0.46) {
    if (inGap(t)) continue;
    const x = ax + ux * t;
    const z = az + uz * t;
    const h = 4.2 + Math.abs(Math.sin(t * 12.9898) * 43758.5453 % 1) * 0.35;
    kit.cyl('trunk', x, 0, z, 0.23, h, 6);
    kit.cone('trunk', x, h, z, 0.23, 0.55, 6);
  }
  // rel pengikat dalam + kolisi per ruas
  let from = 0;
  const cuts: Array<[number, number]> = [...gaps, [L, L]];
  for (const [g0, g1] of cuts) {
    if (g0 - from > 0.2) {
      const mid = (from + g0) / 2;
      const len = g0 - from;
      const cx = ax + ux * mid;
      const cz = az + uz * mid;
      const alongX = Math.abs(ux) > Math.abs(uz);
      kit.box('deckDark', cx, 3.0, cz, alongX ? len : 0.12, 0.18, alongX ? 0.12 : len, 0, 0);
      kit.solid(cx, cz, alongX ? len : 0.6, alongX ? 0.6 : len, 0, 4.6);
    }
    from = g1;
  }
}

function watchTower(kit: Kit, x: number, z: number) {
  const s = 1.5;
  const P = 5.6;
  for (const dx of [-s, s]) for (const dz of [-s, s]) kit.box('post', x + dx, 0, z + dz, 0.26, P + 2.4, 0.26);
  // lantai platform bisa dipijak (penjaga berdiri di atas menara)
  kit.slab('deck', x, z, s * 2 + 0.6, s * 2 + 0.6, P + 0.2, 0.2, 'floor');
  for (const sz of [-1, 1]) {
    kit.box('deckDark', x, P + 0.2, z + sz * (s + 0.25), s * 2 + 0.6, 1.0, 0.1);
    kit.box('deckDark', x + sz * (s + 0.25), P + 0.2, z, 0.1, 1.0, s * 2 + 0.6);
  }
  for (const k of [0.8, 3.0]) {
    beam(kit, 'post', x - s, k, x + s, k + 1.4, z - s, 0.12);
    beam(kit, 'post', x - s, k, x + s, k + 1.4, z + s, 0.12);
  }
  kit.prism('roof', x, P + 2.4, z, s * 2 + 1.2, 1.2, s * 2 + 1.2, 0);
  // kaki menara padat di bawah platform; pagar padat di atas platform agar penjaga tidak jatuh
  kit.solid(x, z, s * 2 + 0.4, s * 2 + 0.4, 0, P, [0, P - 0.15]);
  for (const sz of [-1, 1]) {
    kit.solid(x, z + sz * (s + 0.25), s * 2 + 0.6, 0.12, 0, P + 1.4, [P, P + 1.4]);
    kit.solid(x + sz * (s + 0.25), z, 0.12, s * 2 + 0.6, 0, P + 1.4, [P, P + 1.4]);
  }
}

function fort(kit: Kit, house: FrontierHouseFn) {
  const { fortX0: x0, fortX1: x1, fortZ0: z0, fortZ1: z1, gateHalf: gh } = R;
  palisade(kit, x0, z1, x1, z1, [[CX - gh - x0, CX + gh - x0]]); // dinding selatan + gerbang
  palisade(kit, x0, z0, x1, z0);
  palisade(kit, x0, z0, x0, z1);
  palisade(kit, x1, z0, x1, z1);
  watchTower(kit, CX - gh - 1.9, z1 - 0.2);
  watchTower(kit, CX + gh + 1.9, z1 - 0.2);
  // balok gerbang + papan nama (menghadap selatan) + daun pintu terbuka menempel di dalam pagar
  kit.box('deckDark', CX, 5.2, z1, gh * 2 + 1.6, 0.55, 0.5);
  kit.setFrame(CX, z1 + 0.3, 0);
  kit.sign('FORT REDROCK', 0, 6.05, 0, 4.6, 0.7);
  kit.setFrame(0, 0, 0);
  for (const s of [-1, 1]) {
    const dx = CX + s * (gh + 1.75);
    kit.box('deckDark', dx, 0, z1 - 0.5, 3.5, 4.0, 0.22);
    for (const y of [0.8, 3.0]) kit.box('trunk', dx, y, z1 - 0.66, 3.3, 0.2, 0.08);
  }
  // pos komando (menghadap selatan ke halaman) & barak di sisi timur (menghadap barat)
  kit.setFrame(212, z0 + 8, 0);
  house(kit, 9, 7, 'wallTan', 'roofDark', true, 3);
  kit.setFrame(x1 - 7, -92, -Math.PI / 2);
  house(kit, 12, 6, 'wallGray', 'roofTin', false, 4);
  kit.setFrame(0, 0, 0);
  // tiang tambat kuda di depan pagar halaman pos komando
  hitchRail(kit, 216.6, -93.6, 6.0);
  kit.solid(216.6, -93.6, 6.2, 0.25, 0, 1.1);
  // tiang bendera, sumur, palung, perbekalan
  kit.cyl('metal', 222, 0, z0 + 4, 0.09, 10, 8);
  kit.box('fireRed', 222, 8.4, z0 + 4.95, 0.04, 1.1, 1.8, 0, 0);
  kit.solid(222, z0 + 4, 0.3, 0.3);
  const wx = 228;
  const wz = z1 - 8;
  kit.cyl('stone', wx, 0, wz, 1.1, 0.9, 12);
  kit.cyl('water', wx, 0.86, wz, 0.9, 0.04, 12);
  for (const s of [-1, 1]) kit.box('post', wx + s * 0.95, 0.9, wz, 0.12, 1.6, 0.12);
  kit.box('post', wx, 2.45, wz, 2.1, 0.12, 0.12);
  kit.solid(wx, wz, 2.3, 2.3);
  trough(kit, 210, z1 - 7);
  kit.solid(210, z1 - 7, 2.2, 0.7);
  crate(kit, x0 + 3, 0, z0 + 2.5, 0.8);
  crate(kit, x0 + 4, 0, z0 + 2.7, 0.65);
  crate(kit, x1 - 2.5, 0, z1 - 2.5, 0.8);
  barrel(kit, x0 + 3, 0, z1 - 2.2);
  barrel(kit, x0 + 4, 0, z1 - 2.0);
}

/* ───────── gurun ───────── */

function cactus(kit: Kit, x: number, z: number, h: number, arms: number, rnd: () => number) {
  kit.cyl('cactus', x, 0, z, 0.26, h, 8, 0.22);
  kit.blob('cactus', x, h, z, 0.23, 0.8, 0);
  for (let i = 0; i < arms; i++) {
    const s = i % 2 ? 1 : -1;
    const y = h * (0.35 + rnd() * 0.25);
    const ah = h * (0.25 + rnd() * 0.2);
    kit.cylC('cactus', x + s * 0.4, y, z, 0.17, 0.6, 0, 0, Math.PI / 2, 8);
    kit.cyl('cactus', x + s * 0.68, y - 0.05, z, 0.17, ah, 8, 0.15);
    kit.blob('cactus', x + s * 0.68, y + ah - 0.05, z, 0.15, 0.8, 0);
  }
  kit.solid(x, z, 0.5, 0.5);
}

function desert(kit: Kit) {
  const rnd = mulberry32(98213);
  const blocked: Rect[] = [];
  const add = (x: number, z: number, w: number, d: number) => blocked.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  for (const [x, z, w, d, h] of [
    [262, -20, 16, 12, 18],
    [283, -60, 12, 14, 14],
    [258, 8, 14, 10, 11],
    [290, 0, 14, 16, 20],
    [270, -100, 18, 12, 24],
    [250, -78, 10, 10, 15],
  ] as const) {
    butte(kit, x, z, w, d, h, rnd);
    add(x, z, w + 4, d + 4);
  }
  for (const [x, z, h] of [
    [248, -40, 9],
    [296, -30, 11],
    [245, -105, 10],
    [193, -48, 8],
  ] as const) {
    hoodoo(kit, x, z, h);
    add(x, z, 4, 4);
  }
  blocked.push([R.riverX1, RZ - 8, 330, RZ + 8]); // jalan tepi danau & awal jalan gurun
  blocked.push([CX - 24, -58, CX + 27, 16]); // ngarai
  blocked.push([CX - 9, R.fortZ1 - 1, CX + 9, -54]); // pelataran depan benteng
  blocked.push([R.fortX0 - 3, R.fortZ0 - 3, R.fortX1 + 3, R.fortZ1 + 3]);
  const inR = (x: number, z: number, r: Rect) => x > r[0] - 1.5 && x < r[2] + 1.5 && z > r[1] - 1.5 && z < r[3] + 1.5;
  const flat = (x: number, z: number) => kit.terrain.heightAt(x, z) < 0.03;
  let placed = 0;
  for (let tries = 0; tries < 1200 && placed < 80; tries++) {
    const x = R.riverX1 + 5 + rnd() * 128;
    const z = -125 + rnd() * 150;
    const h = 2.0 + rnd() * 2.4;
    const arms = Math.floor(rnd() * 3);
    if (blocked.some((r) => inR(x, z, r)) || !flat(x, z)) continue;
    cactus(kit, x, z, h, arms, rnd);
    add(x, z, 1.5, 1.5);
    placed++;
  }
  for (let i = 0; i < 140; i++) {
    const x = R.riverX1 + 3 + rnd() * 135;
    const z = -130 + rnd() * 157;
    const r = 0.35 + rnd() * 0.35;
    if (blocked.some((b) => inR(x, z, b)) || !flat(x, z)) continue;
    kit.blob('hay', x, r * 0.5, z, r, 0.6, 0);
  }
}
