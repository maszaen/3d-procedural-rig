/**
 * frontier.ts — Perluasan timur "Redrock" untuk peta Wild West (base `town`), di selatan & timur bukit timur:
 *   · Jalan Redrock: lanjutan Jalan Tepi Danau (z = 22.5) ke timur, menyeberangi rel lewat perlintasan.
 *   · Sungai Redrock dari tebing utara (watershed.ts) melebar menjadi 32 m di bawah jembatan.
 *   · Jembatan Besar Redrock: dek kayu +3.2 m sepanjang 44 m di atas pilar batu, rangka lengkung baja
 *     setinggi 9 m di atas dek, gerbang menara batu di kedua ujung, tanjakan batu 12 m di kedua sisi.
 *   · Ngarai, benteng dan permukiman dagang di Redrock.
 *   · Gurun: butte, hoodoo, kaktus, semak kering.
 *
 * WAJIB dipanggil SETELAH penempatan pohon/semak kota agar tata letak pohon lama tidak berubah.
 */
import { EAST, nearRiver } from './watershed';
import { TRACK_X } from './railway';
import { Kit, MatKey } from './kit';
import { mulberry32 } from './mathx';
import { buildSandstone } from './sandstone';
import { barrel, bush, crate, hitchRail, saguaro, trough, wagon, lamp } from './props';

type Rect = [number, number, number, number];

export const REDROCK = {
  roadZ: 22.5,
  roadHalf: 2.5,
  roadX0: 64,
  trackX: TRACK_X,
  riverX0: 140,
  riverX1: 172,
  riverZ0: EAST.lip,
  riverZ1: 30,
  deckX0: 134,
  deckX1: 178,
  deckH: 3.2,
  deckHalf: 4,
  rampLen: 12,
  canyonX: 219.5,
  fortX0: 191,
  fortX1: 265,
  fortZ0: -139,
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
  [CX - 3, -120, CX + 3, R.fortZ1],
  [205, -111, 338, -105], // gerbang timur → pasar
  [301, -136, 307, 22],
  [274, -67, 343, -61], [277, -29, 334, -24],
  [275, -107, 280, -26], [332, -108, 337, -26],
];

/** Area di mana pohon/semak kota lama dilewati (tanpa mengubah urutan acak pohon lain). */
export const FRONTIER_TREE_CLEAR: Rect[] = [
  [R.roadX0, RZ - RH - 1.5, R.deckX0, RZ + RH + 1.5],
  [R.deckX0 - R.rampLen - 4, RZ - R.deckHalf - 4, R.riverX0, RZ + R.deckHalf + 4],
  [R.riverX0 - 2, R.riverZ0 - 4, R.riverX1 + 2, R.riverZ1],
];

/** Rumah dari town.ts disuntikkan (hindari impor melingkar), sama seperti buildRanch. */
export type FrontierHouseFn = (kit: Kit, w: number, d: number, wall: MatKey, roof: MatKey, ridgeAlongZ: boolean, seed: number, interiorId?: string) => void;

export function buildFrontier(kit: Kit, house: FrontierHouseFn, redrock = false) {
  kit.setFrame(0, 0, 0);
  railCrossing(kit, RZ);
  railCrossing(kit, -119.5);
  if (!redrock) grandBridge(kit);
  canyon(kit, redrock);
  fort(kit, house);
  kit.setFrame(0, 0, 0);
  settlement(kit, house);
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

function railCrossing(kit: Kit, roadZ: number) {
  const x = R.trackX;
  kit.walk('deck', x, roadZ, 3.4, RH * 2, 0.23, 'deck', false);
  for (let z = roadZ - RH; z <= roadZ + RH + 0.01; z += 0.5) kit.box('deck', x, 0.07, z, 3.0, 0.16, 0.42, 0, 0);
  for (const [px, pz, face] of [
    [x - 4.2, roadZ - RH - 1.2, -1],
    [x + 4.2, roadZ + RH + 1.2, 1],
  ] as const) {
    kit.cyl('post', px, 0, pz, 0.08, 3.2, 6);
    for (const s of [-1, 1]) kit.boxC('trim', px + face * 0.08, 2.85, pz, 0.05, 0.22, 1.5, s * 0.62, 0, 0);
    kit.solid(px, pz, 0.25, 0.25);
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
    // Letakkan sisi atas kerikil tepat di ramp kolisi, sedikit di atas batu.
    const halfGravel = 0.04;
    kit.boxC('gravel', rcx + Math.sin(ang) * halfGravel, H / 2 - Math.cos(ang) * halfGravel + 0.002, RZ, L, halfGravel * 2, HW * 2 - 0.4, 0, 0, ang);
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
  for (const s of [-1, 1]) kit.box('metal', cx, H - 1.3, RZ + s * (HW - 0.6), span - 0.04, 0.9, 0.4);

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

function boulder(kit: Kit, x: number, z: number, s: number, ry: number) {
  kit.rock('redRockDark', x, s * 0.55, z, s * 1.25, s * 0.85, s, ry);
  kit.rock('redRock', x + s * 0.5, s * 0.35, z + s * 0.3, s * 0.6, s * 0.5, s * 0.55, ry + 1);
  kit.solid(x, z, s * 2.2, s * 1.9, ry, s * 1.4);
}

function canyon(kit: Kit, redrock: boolean) {
  buildSandstone(kit, redrock);
  const rnd = mulberry32(42189);
  for (const side of [-1, 1]) for (let i = 0; i < 140; i++) {
    const z = 10 - rnd() * 65;
    const x = CX + side * (4.2 + rnd() * 6.7 + Math.sin(z / 5));
    const r = 0.12 + rnd() ** 3 * 1.15;
    kit.rock(i % 3 ? 'redRockDark' : 'redRock', x, r * 0.21, z, 1.21 * r, 0.67 * r, r, rnd() * 3);
  }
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
      kit.box('deckDark', cx, 3.0, cz, alongX ? len - 0.05 : 0.12, 0.18, alongX ? 0.12 : len - 0.05, 0, 0);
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
  palisade(kit, x1, z0, x1, z1, [[-112 - z0, -104 - z0]]);
  for (const x of [x0, x1]) for (const z of [z0, z1]) watchTower(kit, x, z);
  kit.withLocal(x1, -108, Math.PI / 2, () => {
    for (const s of [-1, 1]) kit.box('post', s * 4.12, 0, 0, 0.54, 5.5, 0.6);
    kit.box('deckDark', 0, 5.31, 0, 10, 0.84, 0.92);
    kit.sign('TRADING GATE', 0, 5.71, 0.47, 7, 1.1, 'gold');
  });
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
  // Rumah utama batu di atas teras, dua sayap dan halaman pengiriman.
  kit.withLocal(CX, -126, 0, () => {
    kit.box('stone', 0, 0, 0, 19, 8.2, 13);
    kit.solid(0, 0, 19, 13, 0, 8.2);
    kit.gable('plaster', 'roofDark', 0, 0, 19, 13, 8.2, 3.31, 0.69, false);
    for (const s of [-1, 1]) {
      const x = s * 9;
      kit.box('stone', x, 0, 4.5, 5.3, 11.43, 6);
      kit.solid(x, 4.5, 5.3, 6, 0, 11.43);
      kit.cone('roof', x, 11.43, 4.5, 4.72, 4.2, 4, Math.PI / 4);
      kit.box('trim', x, 10.75, 4.5, 5.71, 0.5, 6.42);
      for (const y of [1.45, 5.12, 8.25]) kit.win(x, y, 7.52, 1.52, 2.1);
      for (const y of [1.45, 5.37]) kit.win(s * 4.25, y, 6.51, 1.84, 1.94);
      for (const a of [2, 5.92]) kit.box('post', s * a, 0, 9.45, 0.31, 4.1, 0.31);
    }
    kit.box('deckDark', 0, 4.04, 8, 13, 0.33, 3.5);
    kit.door(0, 0, 6.54, 3.14, 3.22, true);
    kit.sign('FORT REDROCK', 0, 5.9, 6.62, 5.7, 1.02, 'gold');
  });
  for (const [x, z, yaw, w, d] of [[203, -89, 1, 14, 8], [203, -121, 1, 14, 7],
    [253, -91, -1, 17, 7], [253, -121, -1, 12, 8], [241, -128, 0, 11, 7]]) {
    kit.withLocal(x, z, yaw * Math.PI / 2, () => house(kit, w, d, yaw > 0 ? 'wallGray' : 'wallTan', 'roofTin', false, w));
  }
  // Pagar kandang dengan pintu masuk ke arah lapangan, jauh dari teras.
  for (const [x, z, len, yaw] of [[238, -97, 14, 0], [238, -81, 14, 0],
    [245, -89, 16, Math.PI / 2], [231, -94, 6, Math.PI / 2], [231, -84, 6, Math.PI / 2]]) {
    kit.withLocal(x, z, yaw, () => {
      for (let i = 0; i <= len; i += 2) kit.box('post', i - len / 2, 0, 0, 0.17, 1.34, 0.17);
      for (const y of [0.39, 0.78, 1.16]) kit.box('deckDark', 0, y, 0, len, 0.12, 0.09);
      kit.obstacle('fence', 0, 0, len, 0.18, 0, 1.28);
    });
  }
  trough(kit, 242, -94);
  wagon(kit, 247, -101, Math.PI / 2);
  for (let i = 0; i < 8; i++) crate(kit, 233 + i % 4, 0, -84 - Math.floor(i / 4), 0.88);
  // Tambatan sejajar teras barat. Biarkan jalur ke tangga dan sumur terbuka.
  kit.withLocal(210, -94.5, Math.PI / 2, () => {
    hitchRail(kit, 0, 0, 4.4);
    trough(kit, 0, -1.1);
  });
  // tiang bendera, sumur, palung, perbekalan
  kit.cyl('metal', 235, 0, z0 + 19, 0.09, 10, 8);
  kit.box('fireRed', 235, 8.4, z0 + 19.95, 0.04, 1.1, 1.8, 0, 0);
  kit.solid(235, z0 + 19, 0.3, 0.3);
  const wx = 228;
  const wz = z1 - 8;
  kit.lathe('stone', wx, 0, wz, [[1.12, 0], [1.12, 0.82], [1.18, 0.84], [1.18, 0.94], [0.86, 0.94], [0.86, 0.4]], 28);
  kit.disc('water', wx, 0.6, wz, 0.87);
  for (const s of [-1, 1]) kit.box('post', wx + s * 0.95, 0.9, wz, 0.12, 1.6, 0.12);
  kit.box('post', wx, 2.45, wz, 2.1, 0.12, 0.12);
  kit.solid(wx, wz, 2.3, 2.3);

  crate(kit, x0 + 3, 0, z0 + 2.5, 0.8);
  crate(kit, x0 + 4, 0, z0 + 2.7, 0.65);
  crate(kit, x1 - 2.5, 0, z1 - 2.5, 0.8);
  barrel(kit, x0 + 3, 0, z1 - 2.2);
  barrel(kit, x0 + 4, 0, z1 - 2.0);
}

/* ───────── gurun ───────── */

function cactus(kit: Kit, x: number, z: number, h: number, arms: number, rnd: () => number) {
  for (let i = 0; i < arms * 2; i++) rnd(); // urutan acak benda sesudahnya tetap
  saguaro(kit, x, -0.05, z, h + 0.2, arms);
  kit.solid(x, z, 0.5, 0.5);
}

function settlement(k: Kit, house: FrontierHouseFn) {
  const rnd = mulberry32(1937);
  const names = ['REDROCK POST', 'TEXTILES', 'TRADING CO.', 'POTTERY', 'DRY GOODS', 'INN', 'GROCER', 'LIVERY'];
  // Fasad tanah liat, balok atap terbuka, teras teduh di sepanjang jalan dagang.
  for (const side of [-1, 1]) {
    for (const [i, z] of [-125, -91, -76, -46].entries()) {
      const w = 10 + rnd() * 3, d = 9 + rnd() * 3;
      k.withLocal(304 + side * 13.4, z, -side * Math.PI / 2, () => {
        const wall: MatKey = 'sand';
        k.box(wall, 0, 0, 0, w, 4.54, d);
        k.solid(0, 0, w, d, 0, 4.54);
        // Tepi atap tanah liat yang membulat, dan ujung balok menembus dinding samping.
        for (const s of [-1, 1]) {
          k.box(wall, s * (w / 2 - 0.16), 4.54, 0, 0.36, 0.5, d + 0.04, 0, 0);
          k.box(wall, 0, 4.54, s * (d / 2 - 0.16), w - 0.4, 0.5, 0.36, 0, 0);
          k.cylC(wall, s * (w / 2 - 0.16), 5.04, 0, 0.19, d + 0.04, Math.PI / 2, 0, 0, 12, 0);
          k.cylC(wall, 0, 5.04, s * (d / 2 - 0.16), 0.19, w, 0, 0, Math.PI / 2, 12, 0);
          for (let j = -3; j <= 3; j++) k.cylC('trunk', s * (w / 2 + 0.16), 4.12, (j * d) / 8, 0.1, 0.5, 0, 0, Math.PI / 2, 8, 0);
        }
        k.box('soil', 0, 4.5, 0, w - 0.4, 0.1, d - 0.4);
        if ((i + side) % 3 !== 0) {
          k.box(wall, 0, 4.58, -1, w - 1, 3.61, d - 2.8);
          for (const a of [-1, 0, 1]) k.win(a * 3.12, 5.45, d / 2 - 2.39, 1.55, 1.77);
          for (const s of [-1, 1]) {
            k.cylC(wall, s * ((w - 1) / 2 - 0.12), 8.2, -1, 0.17, d - 2.76, Math.PI / 2, 0, 0, 12, 0);
            k.cylC(wall, 0, 8.2, -1 + s * ((d - 2.8) / 2 - 0.12), 0.17, w - 1.04, 0, 0, Math.PI / 2, 12, 0);
          }
          for (let j = -4; j <= 4; j++) k.cylC('trunk', (j * w) / 11, 7.72, (d - 2.8) / 2 - 1 + 0.14, 0.09, 0.44, Math.PI / 2, 0, 0, 8, 0);
        }
        for (const a of [-1, 1]) k.withLocal(a * w / 2, 0, a * Math.PI / 2, () => {
          for (const dx of [-2.4, 2.4]) k.win(dx, 1.27, 0, 1.39, 1.69);
          k.box('stone', 0, 0, 0, d + 0.19, 0.42, 0.19);
          if ((i + side) % 3 !== 0) {
            for (const dx of [-2.4, 0.9]) k.win(dx, 5.57, -0.5, 1.21, 1.56);
          }
        });
        k.withLocal(0, d / 2, 0, () => {
          k.door(0, 0, 0, 1.71, 2.57);
          k.boxC(i % 2 ? 'clothGreen' : 'cloth', 0, 3.21, 1.56, w + 0.12, 0.09, 3.55, 0.16);
          for (const a of [-1, 1]) {
            k.win(a * 3.44, 0.91, 0, 1.74, 1.42);
            k.box('post', a * (w / 2 - 0.4), 0, 3, 0.23, 3.01, 0.23);
            k.solid(a * (w / 2 - 0.4), 3, 0.24, 0.24);
          }
          for (let j = -4; j <= 4; j++) k.cylC('trunk', j * w / 10, 4.12, 0.12, 0.1, 0.62, Math.PI / 2, 0, 0, 8, 0);
          k.sign(names[i + (side > 0 ? 4 : 0)], 0, 3.36, 3.22, w * 0.69, 0.89);
          for (let j = 0; j < 3; j++) barrel(k, 2 + j * 0.88, 0, 1.25);
        });
      });
    }
    for (const [i, z] of [-130, -112, -91, -76, -49, -37, -13, 4].entries()) {
      if (side < 0 && (z < -71 || z > -25)) continue;
      const x = side < 0 ? 272 : 342;
      k.withLocal(x, z, -side * Math.PI / 2 + rnd() * 0.23 - 0.115, () =>
        house(k, 8 + i % 3, 7.5, i % 2 ? 'wallTan' : 'wallWhite', i % 3 ? 'roof' : 'roofTin', i % 2 === 0, i));
    }
    for (const z of [-100, -71, -55, -36, -15]) lamp(k, 304 + side * 4, z, 0);
    for (const z of [-13, 3]) k.withLocal(304 + side * 9, z, -side * Math.PI / 2, () =>
      house(k, 11, 9, side > 0 ? 'wallMustard' : 'wallBlue', 'roofDark', false, z));
  }
  // Area teduh tempat gerobak menunggu, dengan pagar dan tumpukan kiriman.
  for (const side of [-1, 1]) {
    k.withLocal(304 + side * 18, -18, 0, () => {
      hitchRail(k, 0, 0, 5.2);
      for (let i = 0; i < 5; i++) crate(k, i * 1.18 - 2.5, 0, -1.2, 0.91);
    });
    k.withLocal(304 + side * 16, -114, 0, () => {
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        k.box('post', a * 5.4, 0, b * 2.06, 0.16, 3.47, 0.16);
        k.solid(a * 5.4, b * 2.06, 0.17, 0.17);
      }
      k.gable('wallTan', 'roofTin', 0, 0, 11.3, 4.6, 3.38, 1.33, 0.52, false);
      for (let i = -4; i <= 4; i++) crate(k, 1.09 * i, 0, 0.72, 1.03);
      k.solid(0, 0.72, 9.75, 1.08);
    });
  }
  for (const [x, z] of [[274, -17], [295, 12], [312, -58], [296, -70], [326, -99], [330, -115],
    [279, -136], [293, -138], [279, -55], [318, -24], [346, -64], [315, 14], [350, -32]]) {
    if (x !== 318) cactus(k, x, z, 2.4 + rnd() * 1.51, 2, rnd);
    for (let j = 0; j < 6; j++) bush(k, x + rnd() * 2 - 1, 0, z + rnd() * 2 - 1, 0.24 + rnd() * 0.42, j % 3 > 0);
  }
  wagon(k, 320, -59, 1.32);
  wagon(k, 286, -101, 1.71);
  k.lathe('stone', 324, 0, -91, [[1.55, 0], [1.55, 0.84], [1.62, 0.86], [1.62, 0.97], [1.2, 0.97], [1.2, 0.4]], 32);
  k.disc('water', 324, 0.78, -91, 1.21);
  k.solid(324, -91, 3, 3);
  k.box('post', 324, 0, -89, 0.18, 3.72, 0.19);
  k.box('post', 324, 3.67, -90.6, 0.21, 0.21, 3.55);
}

function desert(kit: Kit) {
  const rnd = mulberry32(98213);
  const blocked: Rect[] = [];
  const add = (x: number, z: number, w: number, d: number) => blocked.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  blocked.push([270, -153, 351, 16], [185, -58, 267, 14]);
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
    if (nearRiver(EAST, x, z, 2) || blocked.some((r) => inR(x, z, r)) || !flat(x, z)) continue;
    cactus(kit, x, z, h, arms, rnd);
    add(x, z, 1.5, 1.5);
    placed++;
  }
  for (let i = 0; i < 140; i++) {
    const x = R.riverX1 + 3 + rnd() * 135;
    const z = -130 + rnd() * 157;
    const r = 0.35 + rnd() * 0.35;
    if (nearRiver(EAST, x, z, 2) || blocked.some((b) => inR(x, z, b)) || !flat(x, z)) continue;
    bush(kit, x, 0, z, r, true);
  }
}
