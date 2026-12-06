/**
 * districts.ts — Perluasan kota 1899 di luar Main Street:
 *   Alun-alun (air mancur, gazebo, patung, tiang bendera) · Balai Kota · Pos Pemadam (interior)
 *   · Sekolah (interior) + halaman bermain · Stasiun kereta + rel + kereta parkir + gudang barang
 *   · Peternakan (rumah, lumbung, kandang, kincir angin, ladang) · Sungai kecil + jembatan
 *   · Alam liar utara: bukit, gua (interior), tambang tua (interior), perkemahan.
 *
 * Semua fungsi memasang frame sendiri (kit.setFrame) sehingga bisa dipanggil dalam urutan apa pun.
 */
import { Kit, MatKey } from './kit';
import { mulberry32 } from './mathx';
import { barrel, crate, lamp, trough, wagon, tree } from './props';
import { shell, furnishFirehouse, furnishSchool } from './interiors';

/* ───────── konstanta denah ───────── */
export const PLAZA = { x0: -12, x1: 12, z0: -37.9, z1: -20.8, cx: 0, cz: -29.2 };
/** Taman kota berpagar di blok barat gereja. */
export const PARK = { x0: -66, x1: -24, z0: -100, z1: -64, cx: -45, cz: -82 };
export const STATION_X = 72;
export const TRACK_X = 85.2;
export const SIDING_X = 90.4;
export const TRACK_Z0 = -176;
export const CREEK = { x0: -80.5, x1: -75.5, z0: -250, bridgeZ: 0, footZ: -60, northBridgeZ: -45 };
export const RANCH = { x0: -146, x1: -84, z0: -32, z1: 26 };
export const CAVE = { x: -56, z: -130 };
export const MINE = { x: 45, z: -144 };
export const CAMP = { x: 5, z: -150 };

/** Jalan tanah tambahan [x0, z0, x1, z1]. */
export const EXTRA_ROADS: Array<[number, number, number, number]> = [
  [-74, -3.5, -64, 3.5], // Main Street → jembatan sungai
  [-100, -2.5, -82.5, 2.5], // jembatan → peternakan
  [64, -6, STATION_X, 6], // Main Street → stasiun
  [-70, -125, -67, -3.5], // jalur hutan barat
  [-70, -125, -54.5, -122],
  [-57.5, -130, -54.5, -122],
  [-34.6, -64, -32.6, -44], // Oak Avenue → gerbang utara taman
  [-24.5, -83.2, -5, -80.8], // Church Street → gerbang timur taman
  [58, -141, 61, -6], // jalur hutan timur
  [43.5, -141, 61, -138],
  [43.5, -144, 46.5, -138],
];

/** Area bebas pohon (selain jalan): rel, sungai, ladang, dsb. */
export const CLEAR_ZONES: Array<[number, number, number, number]> = [
  [STATION_X - 2, TRACK_Z0, SIDING_X + 3, 30],
  [CREEK.x0 - 2, CREEK.z0, CREEK.x1 + 2, 30],
  [RANCH.x0, RANCH.z0, RANCH.x1, RANCH.z1],
  [PLAZA.x0, PLAZA.z0, PLAZA.x1, PLAZA.z1],
  [PARK.x0 - 1, PARK.z0 - 1, PARK.x1 + 1, PARK.z1 + 1],
  [-68, -47, -49, -22], // sekolah + halaman
  [CAVE.x - 9, CAVE.z - 14, CAVE.x + 9, CAVE.z + 4],
  [MINE.x - 15, MINE.z - 16, MINE.x + 10, MINE.z + 9],
  [CAMP.x - 6, CAMP.z - 6, CAMP.x + 6, CAMP.z + 6],
];

/* ═══════════════════════ HALAMAN BALAI KOTA & POS PEMADAM ═══════════════════════ */
/** Pelataran batu di depan Balai Kota (timur) dan Pos Pemadam (barat). Jalan Church Street di tengah tetap kosong. */
export function buildPlaza(kit: Kit) {
  kit.setFrame(0, 0, 0);
  const { x0, x1, z0, z1 } = PLAZA;
  for (const [a, b] of [
    [x0, -5],
    [5, x1],
  ]) {
    kit.box('plaza', (a + b) / 2, 0, (z0 + z1) / 2, b - a, 0.025, z1 - z0, 0, 0);
  }
  flagpole(kit, 7.6, -34.6);
  for (const [x, z] of [
    [-11.2, -21.3],
    [11.2, -21.3],
    [-11.2, -37.3],
    [11.2, -37.3],
  ])
    lamp(kit, x, z, 0);
}

/* ═══════════════════════ TAMAN KOTA (gaya taman Saint Denis) ═══════════════════════ */
/** Taman berpagar besi: air mancur besar, jalan setapak salib + cincin, gazebo, kolam, patung, bunga, pohon rindang. */
export function buildPark(kit: Kit) {
  kit.setFrame(0, 0, 0);
  const { x0, x1, z0, z1, cx, cz } = PARK;
  const gates = {
    north: [-33.6, z1],
    north2: [cx, z1],
    south: [cx, z0],
    east: [x1, cz],
    west: [x0, cz],
  } as const;

  // ── jalan setapak batu
  pathSeg(kit, cx, z1, cx, z0, 3.0);
  pathSeg(kit, x0, cz, x1, cz, 3.0);
  pathSeg(kit, gates.north[0], z1, cx + 5.6, cz + 6.4, 2.2);
  const ringR = 8.5;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const b = ((k + 1) / 8) * Math.PI * 2;
    pathSeg(kit, cx + Math.sin(a) * ringR, cz + Math.cos(a) * ringR, cx + Math.sin(b) * ringR, cz + Math.cos(b) * ringR, 2.6);
  }

  // ── pagar besi keliling dengan gerbang
  const gapX: Array<[number, number]> = [
    [gates.north[0] - 1.6, gates.north[0] + 1.6],
    [cx - 1.8, cx + 1.8],
  ];
  ironFence(kit, x0, z1, x1, z1, gapX);
  ironFence(kit, x0, z0, x1, z0, [[cx - 1.8, cx + 1.8]]);
  ironFence(kit, x0, z0, x0, z1, [[cz - 1.8, cz + 1.8]]);
  ironFence(kit, x1, z0, x1, z1, [[cz - 1.8, cz + 1.8]]);
  for (const [gx, gz] of Object.values(gates)) {
    const alongX = gz === z0 || gz === z1;
    for (const s of [-1, 1]) {
      const px = alongX ? gx + s * 1.85 : gx;
      const pz = alongX ? gz : gz + s * 1.85;
      kit.box('stone', px, 0, pz, 0.5, 1.7, 0.5);
      kit.box('stone', px, 1.7, pz, 0.62, 0.12, 0.62);
      kit.blob('brass', px, 1.95, pz, 0.14, 1, 0);
      kit.solid(px, pz, 0.55, 0.55);
    }
  }

  // ── pagar tanaman (perdu) di sisi dalam pagar, terputus di gerbang
  const hedge = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.5) return;
    const ry = Math.atan2(-(bz - az), bx - ax);
    kit.withLocal((ax + bx) / 2, (az + bz) / 2, ry, () => {
      kit.box('leafPine', 0, 0, 0, len, 0.85, 0.8, 0, 0);
      kit.solid(0, 0, len, 0.8);
    });
  };
  const hi = 1.1;
  hedge(x0 + hi, z1 - hi, gates.north2[0] - 2.4, z1 - hi);
  hedge(gates.north2[0] + 2.4, z1 - hi, gates.north[0] - 2.2, z1 - hi);
  hedge(gates.north[0] + 2.2, z1 - hi, x1 - hi, z1 - hi);
  hedge(x0 + hi, z0 + hi, cx - 2.4, z0 + hi);
  hedge(cx + 2.4, z0 + hi, x1 - hi, z0 + hi);
  for (const xx of [x0 + hi, x1 - hi]) {
    hedge(xx, z0 + hi + 0.4, xx, cz - 2.4);
    hedge(xx, cz + 2.4, xx, z1 - hi - 0.4);
  }

  // ── air mancur utama bertingkat
  const R = 4.0;
  kit.cylC('stone', cx, 0.32, cz, R, 0.64, 0, Math.PI / 12, 0, 12);
  kit.cylC('trim', cx, 0.66, cz, R + 0.08, 0.08, 0, Math.PI / 12, 0, 12);
  kit.cyl('water', cx, 0.44, cz, R - 0.3, 0.12, 12, R - 0.3, 0);
  kit.cyl('stone', cx, 0.44, cz, 0.7, 1.4, 10, 0.5);
  kit.cyl('stone', cx, 1.84, cz, 1.9, 0.25, 12, 2.1);
  kit.cyl('water', cx, 1.96, cz, 1.75, 0.1, 12, 1.75, 0);
  kit.cyl('stone', cx, 2.05, cz, 0.35, 1.2, 8, 0.25);
  kit.cyl('stone', cx, 3.25, cz, 0.9, 0.18, 10, 1.0);
  kit.cyl('water', cx, 3.33, cz, 0.8, 0.07, 10, 0.8, 0);
  kit.cyl('stone', cx, 3.4, cz, 0.12, 0.8, 8);
  kit.blob('water', cx, 4.35, cz, 0.24, 1.4, 1);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    kit.blob('water', cx + Math.sin(a) * 1.5, 1.2, cz + Math.cos(a) * 1.5, 0.12, 2.6, 0);
  }
  kit.solid(cx, cz, 2 * R * 0.93, 2 * R * 0.93);
  kit.solid(cx, cz, 2 * R * 0.93, 2 * R * 0.93, Math.PI / 4);

  // ── hamparan bunga mengelilingi air mancur (di dalam cincin jalan)
  const flowers: MatKey[] = ['goodsRed', 'goodsYellow', 'paper', 'fireRed', 'goodsBlue'];
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    const rr = 5.6 + (k % 2) * 0.55;
    kit.blob(k % 4 === 0 ? 'leaf' : flowers[k % flowers.length], cx + Math.sin(a) * rr, 0.22, cz + Math.cos(a) * rr, 0.28, 0.7, 0);
  }

  // ── bangku menghadap air mancur di sisi luar cincin + di sepanjang jalan utama
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    parkBench(kit, cx + Math.sin(a) * (ringR + 2.1), cz + Math.cos(a) * (ringR + 2.1), a + Math.PI);
  }
  for (const zz of [-70, -94]) {
    parkBench(kit, cx - 2.6, zz, Math.PI / 2);
    parkBench(kit, cx + 2.6, zz, -Math.PI / 2);
  }
  for (const xx of [-60, -30]) {
    parkBench(kit, xx, cz - 2.6, 0);
    parkBench(kit, xx, cz + 2.6, Math.PI);
  }
  // ── lampu taman
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    lamp(kit, cx + Math.sin(a) * (ringR + 1.9), cz + Math.cos(a) * (ringR + 1.9), 0);
  }
  for (const [lx, lz] of [
    [cx - 2.1, z1 - 3],
    [cx + 2.1, z0 + 3],
    [x0 + 3, cz + 2.1],
    [x1 - 3, cz - 2.1],
    [gates.north[0] + 1.9, z1 - 2.6],
  ])
    lamp(kit, lx, lz, 0);

  // ── gazebo (panggung musik) di kuadran barat laut + jalan pendek ke cincin
  gazebo(kit, -57.5, -72.5);
  kit.setFrame(0, 0, 0);
  pathSeg(kit, -54.6, -72.5, cx - 6.2, cz + 5.9, 2.0);
  // ── kolam teratai di kuadran barat daya
  pond(kit, -57, -93.5, 5.2, 3.4);
  // ── patung pendiri kota di kuadran tenggara (dipindah dari tengah jalan)
  kit.setFrame(0, 0, 0);
  kit.cyl('plaza', -34, 0, -93, 3.0, 0.03, 16, 3.0, 0);
  statue(kit, -34, -93);
  kit.setFrame(0, 0, 0);
  pathSeg(kit, -34, -90.2, cx + 6.0, cz - 6.0, 2.0);
  // ── papan pengumuman di gerbang timur
  noticeBoard(kit, x1 - 2.3, cz + 3.4, -Math.PI / 2);

  // ── pohon rindang: acak deterministik, menjauhi jalan, air mancur, gazebo, kolam, patung, pagar
  kit.setFrame(0, 0, 0);
  const segDist = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
    const vx = bx - ax;
    const vz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(px - ax - t * vx, pz - az - t * vz);
  };
  const ok = (tx: number, tz: number) => {
    const rc = Math.hypot(tx - cx, tz - cz);
    if (rc < 13) return false; // air mancur + bunga + cincin + bangku
    if (Math.abs(tx - cx) < 3.6 || Math.abs(tz - cz) < 3.6) return false; // jalan salib + bangku
    if (tx < x0 + 3 || tx > x1 - 3 || tz < z0 + 3 || tz > z1 - 3) return false; // pagar + perdu
    if (Math.hypot(tx + 57.5, tz + 72.5) < 5.5) return false; // gazebo
    if (((tx + 57) / 7) ** 2 + ((tz + 93.5) / 5.2) ** 2 < 1) return false; // kolam
    if (Math.hypot(tx + 34, tz + 93) < 4.6) return false; // patung
    if (segDist(tx, tz, gates.north[0], z1, cx + 5.6, cz + 6.4) < 3) return false;
    if (segDist(tx, tz, -54.6, -72.5, cx - 6.2, cz + 5.9) < 2.6) return false;
    if (segDist(tx, tz, -34, -90.2, cx + 6, cz - 6) < 2.6) return false;
    if (Math.hypot(tx - (x1 - 2.3), tz - (cz + 3.4)) < 2.5) return false; // papan pengumuman
    return true;
  };
  const rt = mulberry32(310899);
  const placed: Array<[number, number]> = [];
  for (let tries = 0; tries < 600 && placed.length < 24; tries++) {
    const tx = x0 + 3 + rt() * (x1 - x0 - 6);
    const tz = z0 + 3 + rt() * (z1 - z0 - 6);
    const s = 1.0 + rt() * 0.35;
    if (!ok(tx, tz) || placed.some(([px, pz]) => Math.hypot(px - tx, pz - tz) < 4.6)) continue;
    placed.push([tx, tz]);
    tree(kit, tx, tz, s, false, rt() * 6);
  }
}

/** Jalan setapak batu lurus dari (ax,az) ke (bx,bz) selebar w (visual, rata tanah). */
function pathSeg(kit: Kit, ax: number, az: number, bx: number, bz: number, w: number) {
  const len = Math.hypot(bx - ax, bz - az) + w * 0.5;
  const ry = Math.atan2(-(bz - az), bx - ax);
  kit.withLocal((ax + bx) / 2, (az + bz) / 2, ry, () => {
    kit.box('plaza', 0, 0, 0, len, 0.03, w, 0, 0);
    kit.box('stone', 0, 0, w / 2, len, 0.04, 0.12, 0, 0);
    kit.box('stone', 0, 0, -w / 2, len, 0.04, 0.12, 0, 0);
  });
}

/** Pagar besi tempa (tiang + 2 palang + ujung tombak) dari a ke b, dengan celah gerbang [g0, g1] (koordinat sumbu pagar). */
function ironFence(kit: Kit, ax: number, az: number, bx: number, bz: number, gaps: Array<[number, number]>) {
  const alongX = Math.abs(bz - az) < 1e-6;
  const lo = alongX ? Math.min(ax, bx) : Math.min(az, bz);
  const hi = alongX ? Math.max(ax, bx) : Math.max(az, bz);
  const sorted = [...gaps].sort((p, q) => p[0] - q[0]);
  let cur = lo;
  const run = (a: number, b: number) => {
    if (b - a < 0.3) return;
    const mid = (a + b) / 2;
    const len = b - a;
    kit.withLocal(alongX ? mid : ax, alongX ? az : mid, alongX ? 0 : Math.PI / 2, () => {
      kit.box('metal', 0, 0.15, 0, len, 0.06, 0.05, 0, 0);
      kit.box('metal', 0, 1.35, 0, len, 0.06, 0.05, 0, 0);
      const n = Math.max(2, Math.round(len / 0.25));
      for (let i = 0; i <= n; i++) {
        const x = -len / 2 + (i * len) / n;
        kit.box('metal', x, 0, 0, 0.035, 1.55, 0.035, 0, 0);
        if (i % 2 === 0) kit.cone('metal', x, 1.55, 0, 0.05, 0.14, 4, 0, 0);
      }
      for (let x = -len / 2; x <= len / 2 + 0.01; x += Math.max(len / Math.round(len / 3.0), 0.5)) kit.box('metal', x, 0, 0, 0.1, 1.7, 0.1, 0, 0);
      kit.solid(0, 0, len + 0.05, 0.1);
    });
  };
  for (const [g0, g1] of sorted) {
    run(cur, g0);
    cur = Math.max(cur, g1);
  }
  run(cur, hi);
}

/** Kolam teratai elips (air = padat) berbingkai batu. */
function pond(kit: Kit, x: number, z: number, rx: number, rz: number) {
  kit.setFrame(x, z, 0);
  const N = 20;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2;
    const b = ((k + 1) / N) * Math.PI * 2;
    const ax = Math.sin(a) * rx;
    const az = Math.cos(a) * rz;
    const bx = Math.sin(b) * rx;
    const bz = Math.cos(b) * rz;
    const len = Math.hypot(bx - ax, bz - az) + 0.1;
    const ry = Math.atan2(-(bz - az), bx - ax);
    kit.withLocal((ax + bx) / 2, (az + bz) / 2, ry, () => kit.box('stone', 0, 0, 0, len, 0.32, 0.42));
  }
  kit.withLocal(0, 0, 0, () => {
    // permukaan air elips: silinder satuan diskalakan lewat beberapa kotak tipis (cukup untuk gaya toon)
    for (let i = -4; i <= 4; i++) {
      const t = i / 4.5;
      const half = rx * Math.sqrt(Math.max(0, 1 - t * t));
      kit.box('water', 0, 0.06, t * rz, 2 * half - 0.2, 0.08, rz / 4.5 + 0.02, 0, 0);
    }
  });
  const rnd = mulberry32(4242);
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = 0.25 + rnd() * 0.6;
    kit.cyl('leaf', Math.sin(a) * rx * rr, 0.15, Math.cos(a) * rz * rr, 0.32 + rnd() * 0.2, 0.02, 8, undefined, 0);
    if (i % 3 === 0) kit.blob('paper', Math.sin(a) * rx * rr, 0.22, Math.cos(a) * rz * rr, 0.09, 0.8, 0);
  }
  // padat: tiga kotak menutup elips
  kit.solid(0, 0, 2 * rx, 1.2 * rz);
  kit.solid(0, 0, 1.4 * rx, 2 * rz);
}

function parkBench(kit: Kit, x: number, z: number, ry: number) {
  kit.withLocal(x, z, ry, () => {
    kit.box('deck', 0, 0.42, 0, 1.7, 0.07, 0.45);
    kit.box('deck', 0, 0.6, -0.2, 1.7, 0.36, 0.06);
    for (const s of [-1, 1]) kit.box('metal', s * 0.75, 0, -0.02, 0.07, 0.6, 0.5);
    kit.solid(0, 0, 1.7, 0.5);
  });
}

/** Gazebo segi delapan (panggung musik) — lantai bisa dinaiki, dua sisi terbuka (timur & barat). */
function gazebo(kit: Kit, x: number, z: number) {
  kit.setFrame(x, z, 0);
  const inR = 2.4;
  const cR = inR / Math.cos(Math.PI / 8);
  const H = 0.45;
  kit.walk('deck', 0, 0, 2 * inR, 2 * inR, H, 'porch', false);
  kit.terrain.addBox(kit.toWorld(0, 0).x, kit.toWorld(0, 0).z, 2 * inR, 2 * inR, H, Math.PI / 4, 'porch');
  kit.cylC('deck', 0, H / 2, 0, cR, H, 0, Math.PI / 8, 0, 8);
  kit.cylC('stone', 0, 0.06, 0, cR + 0.15, 0.12, 0, Math.PI / 8, 0, 8);
  const pr = cR - 0.12;
  const pts: Array<[number, number]> = [];
  for (let k = 0; k < 8; k++) {
    const a = Math.PI / 8 + (k * Math.PI) / 4;
    pts.push([Math.sin(a) * pr, Math.cos(a) * pr]);
  }
  for (const [px, pz] of pts) {
    kit.box('trim', px, H, pz, 0.16, 2.75, 0.16);
    kit.solid(px, pz, 0.2, 0.2);
  }
  for (let k = 0; k < 8; k++) {
    if (k === 1 || k === 5) continue;
    const [ax, az] = pts[k];
    const [bx, bz] = pts[(k + 1) % 8];
    const len = Math.hypot(bx - ax, bz - az);
    const ry = Math.atan2(-(bz - az), bx - ax);
    kit.withLocal((ax + bx) / 2, (az + bz) / 2, ry, () => {
      kit.box('trim', 0, H + 0.85, 0, len, 0.07, 0.08, 0, 0);
      kit.box('trim', 0, H + 0.1, 0, len, 0.06, 0.06, 0, 0);
      for (let i = 1; i < 6; i++) kit.box('trim', -len / 2 + (i * len) / 6, H + 0.1, 0, 0.05, 0.75, 0.05, 0, 0);
      kit.solid(0, 0, len, 0.1);
    });
  }
  kit.cylC('trim', 0, H + 2.8, 0, cR + 0.05, 0.18, 0, Math.PI / 8, 0, 8);
  kit.cone('roofDark', 0, H + 2.89, 0, cR + 0.55, 1.7, 8, Math.PI / 8, 25);
  kit.cyl('trim', 0, H + 4.55, 0, 0.12, 0.5, 6);
  kit.blob('brass', 0, H + 5.1, 0, 0.12, 1, 0);
  kit.walk('deck', inR + 0.25, 0, 0.5, 1.6, 0.22, 'step');
  kit.walk('deck', -inR - 0.25, 0, 0.5, 1.6, 0.22, 'step');
}
function statue(kit: Kit, x: number, z: number) {
  kit.setFrame(x, z, -Math.PI / 2);
  kit.box('stone', 0, 0, 0, 1.6, 0.3, 1.6);
  kit.box('stone', 0, 0.3, 0, 1.2, 1.3, 1.2);
  kit.box('stone', 0, 1.6, 0, 1.4, 0.15, 1.4);
  kit.box('brass', 0, 0.75, 0.61, 0.7, 0.4, 0.02, 0, 0);
  // pendiri kota (perunggu kehijauan)
  kit.cyl('clothGreen', 0, 1.75, 0, 0.24, 0.9, 8, 0.3);
  for (const s of [-1, 1]) kit.boxC('clothGreen', s * 0.12, 2.15, 0, 0.12, 0.85, 0.12, 0, 0, 0, 0);
  kit.boxC('clothGreen', 0.32, 3.0, 0.05, 0.1, 0.75, 0.1, 0.3, 0, -0.5, 0);
  kit.boxC('clothGreen', -0.32, 2.55, 0, 0.1, 0.65, 0.1, 0, 0, 0.25, 0);
  kit.blob('clothGreen', 0, 2.95, 0, 0.26, 1, 1);
  kit.cyl('clothGreen', 0, 3.15, 0, 0.36, 0.05, 10);
  kit.cyl('clothGreen', 0, 3.18, 0, 0.2, 0.22, 10);
  kit.solid(0, 0, 1.6, 1.6);
}

function flagpole(kit: Kit, x: number, z: number) {
  kit.setFrame(x, z, 0);
  kit.box('stone', 0, 0, 0, 1.0, 0.35, 1.0);
  kit.cyl('metal', 0, 0.35, 0, 0.07, 9.0, 8, 0.05);
  kit.blob('brass', 0, 9.4, 0, 0.12, 1, 0);
  kit.box('goodsRed', 0.95, 7.9, 0, 1.8, 1.1, 0.02, 0, 0);
  kit.box('paper', 0.95, 8.15, 0, 1.8, 0.2, 0.025, 0, 0);
  kit.box('goodsBlue', 0.4, 8.2, 0, 0.7, 0.8, 0.03, 0, 0);
  kit.solid(0, 0, 1.0, 1.0);
}

function noticeBoard(kit: Kit, x: number, z: number, ry: number) {
  kit.setFrame(x, z, ry);
  for (const s of [-1, 1]) kit.box('post', s * 1.0, 0, 0, 0.14, 2.4, 0.14);
  kit.box('deckDark', 0, 0.9, 0, 2.2, 1.3, 0.08);
  kit.poster('notice', 0, 1.55, 0.04, 2.0, 1.15, 7);
  kit.prism('roofDark', 0, 2.3, 0, 2.6, 0.4, 0.5);
  kit.solid(0, 0, 2.2, 0.25);
}

/* ═══════════════════════ BALAI KOTA ═══════════════════════ */
export function buildTownHall(kit: Kit) {
  kit.setFrame(PLAZA.x1, PLAZA.cz, -Math.PI / 2);
  const w = 11;
  const d = 8.5;
  const H = 7.0;
  kit.box('stone', 0, 0, -d / 2, w + 0.2, 0.45, d + 0.2);
  kit.box('wallWhite', 0, 0.45, -d / 2, w, H - 0.45, d);
  kit.gable('wallWhite', 'roofDark', 0, -d / 2, w, d, H, 2.4, 0.4, false);
  kit.box('trim', 0, H - 0.25, -d / 2, w + 0.3, 0.25, d + 0.3);
  kit.box('trim', 0, 3.55, 0.02, w + 0.1, 0.16, 0.1);
  for (const s of [-1, 1]) kit.box('trim', s * (w / 2), 0.45, 0.02, 0.22, H - 0.7, 0.16);
  // portico bertiang
  const pd = 2.4;
  kit.walk('stone', 0, pd / 2, 7.2, pd, 0.45, 'porch');
  kit.walk('stone', 0, pd + 0.25, 4.0, 0.5, 0.22, 'step');
  for (const px of [-3.2, -1.1, 1.1, 3.2]) {
    kit.cyl('trim', px, 0.45, pd - 0.3, 0.2, 5.4, 12, 0.17);
    kit.box('trim', px, 0.45, pd - 0.3, 0.5, 0.18, 0.5);
    kit.solid(px, pd - 0.3, 0.42, 0.42);
  }
  kit.box('trim', 0, 5.85, pd / 2 - 0.1, 7.6, 0.4, pd + 0.2);
  kit.prism('wallWhite', 0, 6.25, pd / 2 - 0.1, 7.6, 1.5, pd + 0.2, 0);
  kit.cylC('paper', 0, 6.85, pd + 0.02, 0.42, 0.05, Math.PI / 2, 0, 0, 16);
  kit.boxC('trimDark', 0, 6.95, pd + 0.06, 0.04, 0.3, 0.02, 0, 0, 0, 0);
  kit.boxC('trimDark', 0.08, 6.85, pd + 0.06, 0.2, 0.04, 0.02, 0, 0, 0, 0);
  kit.door(0, 0.45, 0, 1.8, 2.7, true);
  kit.sign('TOWN HALL', 0, 3.25, 0.02, 3.6, 0.5, 'gold');
  for (const s of [-1, 1]) {
    for (const k of [1, 2]) {
      const x = s * (1.4 + k * 1.3);
      kit.win(x, 1.25, 0, 0.9, 1.8);
      kit.win(x, 4.3, 0, 0.9, 1.6);
    }
    kit.win(s * 1.6, 4.3, 0, 0.9, 1.6);
  }
  for (const s of [-1, 1]) {
    kit.withLocal(s * (w / 2), -d / 2, (s * Math.PI) / 2, () => {
      for (const zx of [-2.4, 0, 2.4]) {
        kit.win(zx, 1.25, 0, 0.9, 1.8);
        kit.win(zx, 4.3, 0, 0.9, 1.6);
      }
    });
  }
  // kubah jam di bubungan
  kit.box('wallWhite', 0, H + 1.6, -d / 2, 1.8, 1.7, 1.8);
  kit.box('trim', 0, H + 3.3, -d / 2, 2.1, 0.18, 2.1);
  kit.cone('roofDark', 0, H + 3.48, -d / 2, 1.45, 1.8, 4, Math.PI / 4, 25);
  kit.cyl('metal', 0, H + 5.25, -d / 2, 0.04, 0.9, 6);
  for (let k = 0; k < 4; k++) {
    kit.withLocal(0, -d / 2, (k * Math.PI) / 2, () => {
      kit.cylC('paper', 0, H + 2.45, 0.91, 0.55, 0.04, Math.PI / 2, 0, 0, 16);
      kit.boxC('trimDark', 0, H + 2.58, 0.94, 0.04, 0.3, 0.02, 0, 0, 0, 0);
      kit.boxC('trimDark', 0.1, H + 2.45, 0.94, 0.22, 0.04, 0.02, 0, 0, 0, 0);
    });
  }
  kit.solid(0, -d / 2, w + 0.3, d + 0.3, 0, H);
}

/* ═══════════════════════ POS PEMADAM (interior) ═══════════════════════ */
export function buildFirehouse(kit: Kit) {
  kit.setFrame(PLAZA.x0, PLAZA.cz, Math.PI / 2);
  const w = 10;
  const d = 9;
  const F = 0.08;
  const wallH = 5.0;
  const frontH = 6.4;
  const bayX = -1.5;
  const bay = { x: bayX, w: 3.6, y0: F, h: 3.6 };
  const man = { x: 3.4, w: 1.1, y0: F, h: 2.3 };
  const sideWin = [-2.8, -6.0];
  shell(
    kit,
    {
      id: 'firehouse',
      w,
      d,
      F,
      wallH,
      wall: 'brick',
      lining: 'plaster',
      floor: 'stone',
      front: { z: -0.1, t: 0.2, h: frontH, openings: [bay, man] },
      inner: [
        ...sideWin.map((z) => ({ wall: 'left' as const, x: z, y0: F + 1.2, w: 1.0, h: 1.4 })),
        ...sideWin.map((z) => ({ wall: 'right' as const, x: z, y0: F + 1.2, w: 1.0, h: 1.4 })),
      ],
    },
    (r) => furnishFirehouse(kit, r, bayX),
    () => {
      kit.gable('brick', 'roofDark', 0, -d / 2 - 0.1, w - 0.2, d - 0.2, wallH, 1.6, 0.2, true);
      kit.box('trim', 0, frontH - 0.2, -0.05, w + 0.3, 0.22, 0.36);
      kit.box('brick', 0, frontH, -0.1, 4.2, 0.7, 0.2);
      kit.box('trim', 0, frontH + 0.7, -0.05, 4.5, 0.14, 0.32);
      kit.box('trim', bayX, F + 3.6, 0.03, 4.0, 0.25, 0.1);
      for (const s of [-1, 1]) kit.box('trim', bayX + s * 1.9, F, 0.03, 0.2, 3.6, 0.1);
      kit.door(man.x, F, 0, man.w, man.h, false, true);
      kit.sign('FIRE DEPT.', 0, 4.55, 0.0, 4.6, 0.6, 'gold');
      for (const s of [-1, 1]) {
        kit.withLocal(s * (w / 2), 0, (s * Math.PI) / 2, () => {
          for (const z of sideWin) kit.win(s > 0 ? -z : z, F + 1.2, 0, 1.0, 1.4);
        });
      }
      for (const s of [-1, 1]) kit.box('stone', s * (w / 2 - 0.15), 0, 0.03, 0.3, frontH - 0.2, 0.08);
      // daun pintu garasi terbuka keluar
      for (const s of [-1, 1]) {
        kit.box('fireRed', bayX + s * 1.85, F, 0.95, 0.08, 3.5, 1.8);
        kit.box('trim', bayX + s * 1.85, F + 1.6, 0.95, 0.1, 0.1, 1.7, 0, 0);
        kit.solid(bayX + s * 1.85, 0.95, 0.12, 1.8);
      }
      // menara pengering selang + lonceng
      const tx = -w / 2 + 1.2;
      const tz = -d + 1.2;
      kit.box('brick', tx, wallH - 0.6, tz, 2.2, 5.4, 2.2);
      kit.box('trim', tx, wallH + 4.8, tz, 2.5, 0.2, 2.5);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('trim', tx + sx * 0.9, wallH + 5.0, tz + sz * 0.9, 0.16, 1.4, 0.16);
      kit.cyl('brass', tx, wallH + 5.4, tz, 0.4, 0.6, 10, 0.2);
      kit.cone('roofDark', tx, wallH + 6.4, tz, 1.75, 1.3, 4, Math.PI / 4, 25);
    }
  );
  kit.box('stone', bayX, 0, 1.3, 4.0, 0.04, 2.6, 0, 0); // apron depan garasi
}

/* ═══════════════════════ SEKOLAH (interior) ═══════════════════════ */
export function buildSchool(kit: Kit) {
  kit.setFrame(-56, -41, Math.PI / 2);
  const w = 8;
  const d = 11;
  const F = 0.45;
  const wallH = F + 3.6;
  const sideZ = [-2.8, -5.6, -8.4];
  shell(
    kit,
    {
      id: 'school',
      w,
      d,
      F,
      wallH,
      wall: 'wallRed',
      lining: 'plaster',
      floor: 'floor',
      front: { z: -0.1, t: 0.2, h: wallH, openings: [{ x: 0, w: 1.2, y0: F, h: 2.3 }] },
      inner: [
        ...[-2.5, 2.5].map((x) => ({ wall: 'front' as const, x, y0: F + 1.0, w: 0.8, h: 1.2 })),
        ...sideZ.map((z) => ({ wall: 'left' as const, x: z, y0: F + 0.9, w: 1.0, h: 1.8 })),
        ...sideZ.map((z) => ({ wall: 'right' as const, x: z, y0: F + 0.9, w: 1.0, h: 1.8 })),
      ],
    },
    (r) => furnishSchool(kit, r),
    () => {
      kit.gable('wallRed', 'roofDark', 0, -d / 2, w, d, wallH, 2.6, 0.4, true);
      for (const s of [-1, 1]) kit.box('trim', s * (w / 2 + 0.01), 0, 0.01, 0.16, wallH, 0.16);
      kit.door(0, F, 0, 1.2, 2.3, false, true);
      kit.sign('SCHOOL', 0, F + 2.85, 0, 1.9, 0.45);
      for (const s of [-1, 1]) kit.win(s * 2.5, F + 1.0, 0, 0.8, 1.2);
      for (const s of [-1, 1]) {
        kit.withLocal(s * (w / 2), 0, (s * Math.PI) / 2, () => {
          for (const z of sideZ) kit.win(s > 0 ? -z : z, F + 0.9, 0, 1.0, 1.8);
        });
      }
      // menara lonceng
      const bz = -1.2;
      const by = wallH + 1.6;
      kit.box('wallWhite', 0, wallH + 0.6, bz, 1.4, 1.0, 1.4);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('trim', sx * 0.6, by, bz + sz * 0.6, 0.12, 1.1, 0.12);
      kit.cyl('brass', 0, by + 0.35, bz, 0.3, 0.45, 10, 0.16);
      kit.cone('roofDark', 0, by + 1.1, bz, 1.1, 1.3, 4, Math.PI / 4, 25);
      // teras kecil beratap
      kit.box('trim', 0, F + 2.5, 1.95, 3.4, 0.14, 0.14);
      for (const s of [-1, 1]) kit.box('post', s * 1.6, F, 1.95, 0.14, 2.5, 0.14);
      kit.gable('trim', 'roofDark', 0, 1.1, 3.6, 2.4, F + 2.64, 0.7, 0.15, true);
    }
  );
  kit.box('stone', 0, 0, -d / 2, w + 0.1, 0.06, d + 0.1, 0, 0);
  kit.walk('deck', 0, 1.0, 3.4, 2.0, F, 'porch');
  kit.walk('deck', 0, 2.22, 1.6, 0.44, 0.22, 'step');
  for (const s of [-1, 1]) kit.solid(s * 1.6, 1.95, 0.18, 0.18);

  // halaman bermain (frame dunia)
  kit.setFrame(0, 0, 0);
  railFence(kit, -66, -35.5, -66, -24);
  railFence(kit, -66, -24, -51, -24);
  railFence(kit, -51, -24, -51, -35.5);
  railFence(kit, -66, -35.5, -60, -35.5);
  railFence(kit, -57, -35.5, -51, -35.5);
  swingSet(kit, -61.5, -29.5);
  seesaw(kit, -55.5, -28.5);
  outhouse(kit, -64.5, -25.6, Math.PI);
  tree(kit, -53, -26, 0.9, false, 0.5);
  kit.setFrame(-53.5, -46.6, 0);
  kit.box('stone', 0, 0, 0, 0.8, 0.3, 0.8);
  kit.cyl('metal', 0, 0.3, 0, 0.06, 7.0, 8, 0.045);
  kit.box('goodsRed', 0.75, 5.9, 0, 1.4, 0.85, 0.02, 0, 0);
  kit.box('paper', 0.75, 6.1, 0, 1.4, 0.16, 0.025, 0, 0);
  kit.solid(0, 0, 0.8, 0.8);
}

function swingSet(kit: Kit, x: number, z: number) {
  kit.withLocal(x, z, 0, () => {
    for (const s of [-1, 1]) {
      kit.boxC('post', s * 1.7, 1.25, 0.45, 0.14, 2.6, 0.14, -0.35, 0, 0);
      kit.boxC('post', s * 1.7, 1.25, -0.45, 0.14, 2.6, 0.14, 0.35, 0, 0);
      kit.solid(s * 1.7, 0, 0.3, 1.2);
    }
    kit.cylC('post', 0, 2.45, 0, 0.08, 3.6, 0, 0, Math.PI / 2, 8);
    for (const sx of [-0.8, 0.8]) {
      for (const cs of [-0.22, 0.22]) kit.box('metal', sx + cs, 0.55, 0, 0.02, 1.9, 0.02, 0, 0);
      kit.box('deck', sx, 0.5, 0, 0.55, 0.05, 0.22);
    }
  });
}

function seesaw(kit: Kit, x: number, z: number) {
  kit.withLocal(x, z, 0.3, () => {
    kit.prism('post', 0, 0, 0, 0.5, 0.45, 0.3, Math.PI / 2);
    kit.boxC('deck', 0, 0.42, 0, 0.3, 0.06, 3.2, 0.18, 0, 0);
    for (const s of [-1, 1]) kit.boxC('metal', 0, 0.62 - s * 0.24, s * 1.25, 0.4, 0.04, 0.04, 0, 0, 0, 0);
    kit.solid(0, 0, 0.4, 3.2);
  });
}

function outhouse(kit: Kit, x: number, z: number, ry: number) {
  kit.withLocal(x, z, ry, () => {
    kit.box('deck', 0, 0, 0, 1.2, 2.2, 1.2);
    kit.boxC('roofTin', 0, 2.3, -0.05, 1.4, 0.06, 1.5, 0.15, 0, 0);
    kit.box('deckDark', 0, 0.05, 0.61, 0.7, 1.9, 0.02, 0, 0);
    kit.cylC('void', 0, 1.65, 0.625, 0.08, 0.02, Math.PI / 2, 0, 0, 10, 0); // bulan sabit
    kit.solid(0, 0, 1.25, 1.25);
  });
}

/** Pagar kayu silang (gaya peternakan): tiang tiap 2.5 m + dua palang. Ringan dibanding pagar piket. */
export function railFence(kit: Kit, x0: number, z0: number, x1: number, z1: number) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const ry = Math.atan2(-dz, dx);
  kit.withLocal((x0 + x1) / 2, (z0 + z1) / 2, ry, () => {
    const n = Math.max(1, Math.round(len / 2.5));
    for (let i = 0; i <= n; i++) kit.box('post', -len / 2 + (i * len) / n, 0, 0, 0.14, 1.15, 0.14);
    kit.box('deck', 0, 0.45, 0.06, len, 0.09, 0.05, 0, 0);
    kit.box('deck', 0, 0.9, 0.06, len, 0.09, 0.05, 0, 0);
    kit.solid(0, 0, len + 0.1, 0.16);
  });
}

/* ═══════════════════════ STASIUN KERETA ═══════════════════════ */
export function buildStation(kit: Kit) {
  // bangunan stasiun menghadap barat (ujung Main Street)
  kit.setFrame(STATION_X, 0, -Math.PI / 2);
  const w = 14;
  const d = 8;
  const H = 4.2;
  kit.box('stone', 0, 0, -d / 2, w + 0.1, 0.35, d + 0.1);
  kit.box('wallMustard', 0, 0.35, -d / 2, w, H - 0.35, d);
  kit.box('trimDark', 0, 0.35, -d / 2, w + 0.04, 1.0, d + 0.04, 0, 0);
  kit.gable('wallMustard', 'roof', 0, -d / 2, w, d, H, 2.0, 1.6, false);
  for (const zz of [0, -d]) {
    for (let i = 0; i < 6; i++) {
      const x = -w / 2 + 0.6 + (i * (w - 1.2)) / 5;
      kit.boxC('trimDark', x, H - 0.45, zz + (zz === 0 ? 0.45 : -0.45), 0.1, 0.9, 0.1, zz === 0 ? -0.8 : 0.8, 0, 0);
    }
  }
  for (const face of [0, 1]) {
    kit.withLocal(0, face === 0 ? 0 : -d, face === 0 ? 0 : Math.PI, () => {
      kit.door(0, 0.35, 0, 1.8, 2.5, true);
      kit.sign('STATION', 0, H + 0.6, 0.02, 3.4, 0.55);
      for (const x of [-5.0, -2.8, 2.8, 5.0]) kit.win(x, 1.25, 0, 1.1, 1.6);
    });
  }
  // jendela telegraf menjorok di sisi rel
  kit.box('wallMustard', 3.2, 0.35, -d - 0.5, 2.4, 3.2, 1.0);
  kit.withLocal(3.2, -d - 1.0, Math.PI, () => kit.win(0, 1.3, 0, 1.6, 1.5));
  kit.solid(0, -d / 2, w + 0.1, d + 0.1, 0, H + 1.5);
  kit.solid(3.2, -d - 0.5, 2.4, 1.0, 0, 3.5);
  kit.walk('stone', 0, 0.5, 4.0, 1.0, 0.35, 'step');

  // peron
  kit.setFrame(0, 0, 0);
  const pX0 = STATION_X + d;
  const pX1 = TRACK_X - 1.8;
  const pZ = 13;
  kit.walk('deck', (pX0 + pX1) / 2, 0, pX1 - pX0, 2 * pZ, 0.4, 'boardwalk');
  kit.box('stone', pX1 - 0.12, 0.4, 0, 0.24, 0.02, 2 * pZ, 0, 0);
  for (const s of [-1, 1]) kit.walk('deck', (pX0 + pX1) / 2, s * (pZ + 0.22), pX1 - pX0, 0.44, 0.2, 'step');
  for (const z of [-12, -4, 4, 12]) lamp(kit, pX1 - 0.5, z, 0.4);
  for (const z of [-9, 9]) {
    kit.withLocal(pX0 + 0.5, z, Math.PI / 2, () => {
      kit.box('deck', 0, 0.82, 0, 1.8, 0.07, 0.45);
      kit.box('deck', 0, 1.05, -0.2, 1.8, 0.35, 0.06);
      for (const s of [-1, 1]) kit.box('metal', s * 0.8, 0.4, 0, 0.07, 0.42, 0.42);
      kit.solid(0, 0, 1.8, 0.5);
    });
  }
  // kereta bagasi + koper
  kit.withLocal(pX0 + 1.6, 6.5, 0, () => {
    kit.box('deck', 0, 0.75, 0, 1.0, 0.08, 1.8);
    for (const s of [-1, 1]) for (const zz of [-0.6, 0.6]) kit.cylC('metal', s * 0.52, 0.62, zz, 0.2, 0.06, 0, 0, Math.PI / 2, 10);
    kit.box('goodsRed', 0, 0.83, 0.3, 0.7, 0.35, 0.5);
    kit.box('trimDark', 0.05, 0.83, -0.4, 0.75, 0.45, 0.6);
    kit.box('goodsYellow', -0.1, 1.18, 0.3, 0.45, 0.25, 0.35);
    kit.solid(0, 0, 1.1, 1.9);
  });
  crate(kit, pX0 + 0.6, 0.4, -6.0, 0.7);
  crate(kit, pX0 + 0.6, 1.1, -6.0, 0.55);
  barrel(kit, pX0 + 1.5, 0.4, -6.2);
  // jam peron
  kit.withLocal(pX0 + 2.4, -2.5, 0, () => {
    kit.cyl('metal', 0, 0.4, 0, 0.07, 2.8, 8);
    kit.cylC('paper', 0, 3.4, 0, 0.32, 0.12, Math.PI / 2, Math.PI / 2, 0, 16);
    kit.solid(0, 0, 0.2, 0.2);
  });

  // rel utama + sepur simpang + jembatan rel di atas danau
  track(kit, TRACK_X, TRACK_Z0, 30, true);
  track(kit, SIDING_X, -56, 18, true);
  trestle(kit, TRACK_X, 30, 330);
  kit.walk('gravel', (TRACK_X + SIDING_X) / 2, -19, SIDING_X - TRACK_X, 74, 0.06, 'deck', true);
  // kereta parkir di sepur simpang (menghadap selatan)
  train(kit, SIDING_X, 15.5);
  // gudang barang
  freightDepot(kit);
  rrWaterTank(kit, STATION_X + 9.6, -38);
  tunnelPortal(kit, TRACK_X, TRACK_Z0 + 1);
  // tiang telegraf sepanjang rel
  for (let z = TRACK_Z0 + 10; z < 26; z += 32) telegraphPole(kit, TRACK_X - 2.4, z, z + 32 < 26 ? 32 : 0);
}

/** Mulut terowongan batu tempat rel masuk ke bukit utara (menghadap selatan). */
function tunnelPortal(kit: Kit, x: number, z: number) {
  kit.setFrame(x, z, 0);
  kit.box('stone', -3.6, 0, -0.6, 2.4, 7.0, 1.4);
  kit.box('stone', 3.6, 0, -0.6, 2.4, 7.0, 1.4);
  kit.box('stone', 0, 5.0, -0.6, 4.8, 2.0, 1.4);
  kit.cylC('stone', 0, 5.0, -0.6, 2.4, 1.4, Math.PI / 2, 0, 0, 16);
  kit.box('void', 0, 0, -0.9, 4.8, 5.0, 0.8, 0, 0);
  kit.cylC('void', 0, 5.0, -0.92, 2.3, 0.8, Math.PI / 2, 0, 0, 16, 0);
  kit.box('stone', 0, 7.0, -0.6, 9.8, 0.4, 1.6);
  kit.box('stone', 0, 7.0, 0.15, 1.0, 1.0, 0.1, 0, 0);
  const rnd = mulberry32(9090);
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    kit.rock(i % 3 ? 'rock' : 'rockDark', side * (5.5 + rnd() * 3), 1.5 + rnd() * 3, -1.5 - rnd() * 2, 2 + rnd() * 1.5, 2.5 + rnd() * 2, 2 + rnd(), rnd() * 6);
  }
  for (const s of [-1, 1]) kit.solid(s * 3.6, -0.6, 2.4, 1.4);
  kit.solid(0, -1.2, 4.8, 0.6);
}

function track(kit: Kit, x: number, z0: number, z1: number, ballast: boolean) {
  const len = z1 - z0;
  const zc = (z0 + z1) / 2;
  if (ballast) kit.walk('gravel', x, zc, 3.4, len, 0.06, 'deck');
  for (let z = z0 + 0.3; z < z1; z += 0.65) kit.box('deckDark', x, 0.06, z, 2.6, 0.08, 0.24, 0, 0);
  for (const s of [-1, 1]) kit.box('rail', x + s * 0.72, 0.14, zc, 0.08, 0.12, len, 0, 0);
}

function trestle(kit: Kit, x: number, z0: number, z1: number) {
  const len = z1 - z0;
  const zc = (z0 + z1) / 2;
  kit.box('deckDark', x, -0.12, zc, 3.0, 0.18, len, 0, 0);
  for (let z = z0 + 0.3; z < z1; z += 0.65) kit.box('deckDark', x, 0.06, z, 2.6, 0.08, 0.24, 0, 0);
  for (const s of [-1, 1]) kit.box('rail', x + s * 0.72, 0.14, zc, 0.08, 0.12, len, 0, 0);
  for (let z = z0 + 2; z < z1; z += 5) {
    for (const s of [-1, 1]) kit.cyl('post', x + s * 1.35, -1.6, z, 0.15, 1.5, 6, 0.15, 0);
    kit.box('post', x, -0.4, z, 3.0, 0.2, 0.2, 0, 0);
  }
  for (const s of [-1, 1]) kit.box('post', x + s * 1.45, 0.06, zc, 0.1, 0.5, len, 0, 0);
}

function telegraphPole(kit: Kit, x: number, z: number, span: number) {
  kit.cyl('post', x, 0, z, 0.13, 7.0, 6, 0.1);
  kit.box('post', x, 6.4, z, 1.6, 0.12, 0.12);
  for (const dx of [-0.6, 0, 0.6]) kit.box('glass', x + dx, 6.52, z, 0.06, 0.1, 0.06, 0, 0);
  if (span > 0) for (const dx of [-0.6, 0.6]) kit.box('metal', x + dx, 6.6, z + span / 2, 0.02, 0.02, span, 0, 0);
  kit.solid(x, z, 0.3, 0.3);
}

/** Kereta uap 4-4-0 + tender + 2 gerbong penumpang + gerbong barang + caboose, menghadap +z (kepala di zHead). */
function train(kit: Kit, x: number, zHead: number) {
  let z = zHead;
  const car = (len: number, fn: (zc: number) => void) => {
    const zc = z - len / 2;
    fn(zc);
    kit.solid(x, zc, 3.0, len);
    z -= len + 0.8;
  };
  // lokomotif
  car(9.6, (zc) => {
    kit.withLocal(x, zc, 0, () => {
      kit.box('metal', 0, 0.55, 0, 1.6, 0.35, 9.4);
      kit.cylC('metal', 0, 2.05, 1.0, 0.78, 6.2, Math.PI / 2, 0, 0, 16);
      for (const zz of [-0.8, 1.2, 3.2]) kit.cylC('brass', 0, 2.05, zz, 0.81, 0.12, Math.PI / 2, 0, 0, 16, 0);
      kit.cylC('void', 0, 2.05, 4.12, 0.7, 0.04, Math.PI / 2, 0, 0, 16, 0);
      kit.cyl('metal', 0, 2.7, 3.4, 0.22, 1.1, 10, 0.55); // cerobong corong
      kit.cyl('metal', 0, 3.8, 3.4, 0.58, 0.15, 10);
      kit.blob('brass', 0, 2.95, 1.2, 0.36, 1, 1); // kubah uap
      kit.blob('brass', 0, 2.9, -0.4, 0.3, 1, 1);
      kit.box('brass', 0, 2.75, 4.2, 0.5, 0.5, 0.5); // lampu depan
      kit.box('glass', 0, 2.82, 4.46, 0.34, 0.34, 0.02, 0, 0);
      kit.box('fireRed', 0, 0.8, -3.2, 2.5, 2.6, 2.6); // kabin
      kit.box('roofDark', 0, 3.4, -3.2, 2.8, 0.14, 3.0);
      for (const s of [-1, 1]) kit.withLocal(s * 1.26, -3.2, (s * Math.PI) / 2, () => kit.win(0, 1.9, 0, 1.2, 0.9, false));
      kit.boxC('fireRed', 0, 0.55, 4.9, 2.0, 0.7, 0.9, -0.6, 0, 0); // penghalau sapi
      for (const s of [-1, 1]) {
        for (const wz of [-1.2, 0.6]) {
          kit.cylC('fireRed', s * 0.85, 0.8, wz, 0.8, 0.12, 0, 0, Math.PI / 2, 16);
          kit.cylC('brass', s * 0.92, 0.8, wz, 0.16, 0.06, 0, 0, Math.PI / 2, 8, 0);
        }
        for (const wz of [2.6, 3.6]) kit.cylC('fireRed', s * 0.8, 0.45, wz, 0.45, 0.1, 0, 0, Math.PI / 2, 12);
        kit.box('metal', s * 0.97, 0.75, -0.3, 0.06, 0.1, 2.0, 0, 0); // batang penggerak
      }
    });
  });
  // tender
  car(5.6, (zc) => {
    kit.withLocal(x, zc, 0, () => {
      kit.box('metal', 0, 0.55, 0, 1.6, 0.3, 5.4);
      kit.box('fireRed', 0, 0.85, 0, 2.6, 1.6, 5.4);
      kit.box('void', 0, 2.45, 0.6, 2.3, 0.35, 3.6, 0, 0);
      for (const s of [-1, 1]) kit.withLocal(s * 1.31, 0, (s * Math.PI) / 2, () => kit.sign('No. 9', 0, 1.75, 0, 1.6, 0.5));
      for (const s of [-1, 1]) for (const wz of [-1.8, -0.8, 0.8, 1.8]) kit.cylC('metal', s * 0.8, 0.45, wz, 0.42, 0.1, 0, 0, Math.PI / 2, 12);
    });
  });
  const coach = (len: number, wall: MatKey, kind: 'pass' | 'box' | 'caboose') => {
    car(len, (zc) => {
      kit.withLocal(x, zc, 0, () => {
        kit.box('metal', 0, 0.55, 0, 1.6, 0.3, len - 0.2);
        kit.box(wall, 0, 0.85, 0, 2.7, 2.6, len - 0.4);
        kit.box('trim', 0, 0.85, 0, 2.74, 0.14, len - 0.36, 0, 0);
        kit.box('roofDark', 0, 3.45, 0, 3.0, 0.12, len);
        if (kind === 'pass') {
          kit.box('roofDark', 0, 3.57, 0, 1.4, 0.3, len - 1.6);
          for (const s of [-1, 1]) {
            kit.withLocal(s * 1.36, 0, (s * Math.PI) / 2, () => {
              const n = Math.floor((len - 2) / 1.3);
              for (let i = 0; i < n; i++) kit.win(-((n - 1) * 1.3) / 2 + i * 1.3, 1.9, 0, 0.75, 0.85, false);
            });
          }
          for (const e of [-1, 1]) kit.box('deck', 0, 0.85, e * (len / 2 - 0.1), 2.2, 0.08, 0.4);
        } else if (kind === 'box') {
          for (const s of [-1, 1]) kit.box('trimDark', s * 1.36, 0.95, 0, 0.03, 2.2, 1.8, 0, 0);
          for (const s of [-1, 1]) kit.withLocal(s * 1.36, 2.6, (s * Math.PI) / 2, () => kit.sign('CARGO', 0, 2.5, 0, 1.6, 0.45));
        } else {
          kit.box(wall, 0, 3.57, -0.8, 1.8, 0.9, 2.2);
          kit.box('roofDark', 0, 4.47, -0.8, 2.0, 0.1, 2.4);
          for (const s of [-1, 1]) kit.withLocal(s * 1.36, 0, (s * Math.PI) / 2, () => kit.win(0, 1.9, 0, 0.75, 0.85, false));
        }
        for (const s of [-1, 1]) for (const wz of [-(len / 2 - 1.4), -(len / 2 - 2.4), len / 2 - 2.4, len / 2 - 1.4]) kit.cylC('metal', s * 0.8, 0.42, wz, 0.4, 0.1, 0, 0, Math.PI / 2, 12);
      });
    });
  };
  coach(14, 'wallGreen', 'pass');
  coach(14, 'wallGreen', 'pass');
  coach(11, 'wallTan', 'box');
  coach(8, 'fireRed', 'caboose');
}

function freightDepot(kit: Kit) {
  kit.setFrame(STATION_X, -19, -Math.PI / 2);
  const w = 9;
  const d = 7;
  kit.box('wallTan', 0, 0, -d / 2, w, 4.0, d);
  kit.gable('wallTan', 'roofTin', 0, -d / 2, w, d, 4.0, 1.4, 0.6, false);
  for (const zz of [0, -d]) {
    kit.withLocal(0, zz, zz === 0 ? 0 : Math.PI, () => {
      kit.box('trimDark', 0, 0.5, 0.02, 3.0, 2.8, 0.05);
      kit.box('trim', 0, 3.3, 0.04, 3.4, 0.12, 0.08);
      kit.sign('FREIGHT', 0, 3.75, 0.02, 2.4, 0.4);
    });
  }
  // dermaga muat sisi rel
  kit.walk('deck', 0, -d - 1.3, w, 2.6, 0.5, 'porch');
  kit.walk('deck', w / 2 + 0.25, -d - 1.3, 0.5, 1.6, 0.25, 'step');
  kit.walk('deck', -w / 2 - 0.25, -d - 1.3, 0.5, 1.6, 0.25, 'step');
  crate(kit, -3.0, 0.5, -d - 0.6, 0.8);
  crate(kit, -2.1, 0.5, -d - 0.6, 0.8);
  crate(kit, -2.55, 1.3, -d - 0.6, 0.7);
  barrel(kit, 2.6, 0.5, -d - 0.7);
  barrel(kit, 3.3, 0.5, -d - 0.7);
  kit.solid(0, -d / 2, w + 0.1, d + 0.1, 0, 4.0);
}

function rrWaterTank(kit: Kit, x: number, z: number) {
  kit.setFrame(x, z, 0);
  const L = 1.4;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      kit.box('post', sx * L, 0, sz * L, 0.24, 4.8, 0.24);
      kit.solid(sx * L, sz * L, 0.36, 0.36);
    }
  }
  kit.box('deck', 0, 4.8, 0, 2 * L + 0.9, 0.14, 2 * L + 0.9);
  kit.cyl('deck', 0, 4.94, 0, 2.0, 3.0, 14);
  for (const y of [5.4, 6.4, 7.4]) kit.cyl('metal', 0, y, 0, 2.05, 0.08, 14);
  kit.cone('roofTin', 0, 7.94, 0, 2.2, 1.1, 14, 0, 50);
  kit.boxC('metal', 2.2, 5.6, 0, 0.22, 0.22, 2.4, 0, Math.PI / 2, -0.35);
}

/* ═══════════════════════ SUNGAI KECIL + JEMBATAN ═══════════════════════ */
export function buildCreek(kit: Kit) {
  kit.setFrame(0, 0, 0);
  const { x0, x1, z0 } = CREEK;
  const z1 = 30;
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  kit.box('water', cx, 0, (z0 + z1) / 2, w, 0.03, z1 - z0, 0, 0);
  for (const bx of [x0 - 0.35, x1 + 0.35]) kit.box('soil', bx, 0, (z0 + z1) / 2, 0.7, 0.035, z1 - z0, 0, 0);
  // dinding air (padat) dengan celah jembatan & titian
  // urut z naik: titian (−60), jembatan utara ke Coalridge (−45), jembatan Main Street (0)
  const gaps: Array<[number, number]> = [
    [CREEK.footZ - 0.9, CREEK.footZ + 0.9],
    [CREEK.northBridgeZ - 2.3, CREEK.northBridgeZ + 2.3],
    [CREEK.bridgeZ - 3.3, CREEK.bridgeZ + 3.3],
  ];
  let from = z0;
  for (const [g0, g1] of gaps) {
    kit.solid(cx, (from + g0) / 2, w, g0 - from);
    from = g1;
  }
  kit.solid(cx, (from + z1) / 2, w, z1 - from);
  const rnd = mulberry32(5150);
  for (let z = z0 + 4; z < z1 - 2; z += 7 + rnd() * 6) {
    if (gaps.some(([a, b]) => z > a - 3 && z < b + 3)) continue;
    const side = rnd() < 0.5 ? x0 - 0.5 : x1 + 0.5;
    kit.rock('rock', side, 0.15, z, 0.5 + rnd() * 0.5, 0.35 + rnd() * 0.3, 0.6 + rnd() * 0.6, rnd() * 3);
  }

  // jembatan jalan (kayu, berpagar)
  const bx0 = x0 - 2.0;
  const bx1 = x1 + 2.0;
  const bz = CREEK.bridgeZ;
  kit.walk('deck', (bx0 + bx1) / 2, bz, bx1 - bx0, 6.0, 0.4, 'deck');
  for (const ex of [bx0 - 0.25, bx1 + 0.25]) kit.walk('deck', ex, bz, 0.5, 5.0, 0.2, 'step');
  for (const s of [-1, 1]) {
    const rz = bz + s * 2.9;
    for (let x = bx0; x <= bx1 + 0.01; x += (bx1 - bx0) / 4) kit.box('post', x, 0.4, rz, 0.16, 1.05, 0.16);
    kit.box('deckDark', (bx0 + bx1) / 2, 1.3, rz, bx1 - bx0, 0.1, 0.12);
    kit.box('deckDark', (bx0 + bx1) / 2, 0.85, rz, bx1 - bx0, 0.08, 0.08, 0, 0);
    kit.solid((bx0 + bx1) / 2, rz, bx1 - bx0, 0.2);
    kit.box('deckDark', (bx0 + bx1) / 2, -0.3, rz, bx1 - bx0 + 0.6, 0.35, 0.3);
  }
  // titian kayu (jalan setapak)
  const fz = CREEK.footZ;
  kit.walk('deck', cx, fz, w + 1.6, 1.5, 0.3, 'deck');
  for (const s of [-1, 1]) {
    kit.box('trim', cx, 1.0, fz + s * 0.72, w + 1.6, 0.07, 0.07, 0, 0);
    for (const x of [x0 - 0.7, cx, x1 + 0.7]) kit.box('post', x, 0.3, fz + s * 0.72, 0.1, 0.75, 0.1);
    kit.solid(cx, fz + s * 0.72, w + 1.6, 0.12);
  }
}

/* ═══════════════════════ PETERNAKAN ═══════════════════════ */
export function buildRanch(kit: Kit, house: (kit: Kit) => void) {
  kit.setFrame(0, 0, 0);
  const { x0, x1, z0, z1 } = RANCH;
  // pagar keliling + gerbang lengkung
  railFence(kit, x0, z0, x1, z0);
  railFence(kit, x0, z0, x0, z1);
  railFence(kit, x0, z1, x1, z1);
  railFence(kit, x1, z0, x1, -3.4);
  railFence(kit, x1, 3.4, x1, z1);
  for (const s of [-1, 1]) {
    kit.box('post', x1, 0, s * 3.4, 0.3, 4.3, 0.3);
    kit.solid(x1, s * 3.4, 0.36, 0.36);
  }
  kit.box('post', x1, 4.0, 0, 0.3, 0.3, 7.4);
  kit.withLocal(x1 + 0.2, 0, Math.PI / 2, () => kit.sign('RANCH', 0, 3.3, 0, 2.6, 0.6));
  kit.withLocal(x1 - 0.2, 0, -Math.PI / 2, () => kit.sign('RANCH', 0, 3.3, 0, 2.6, 0.6));
  kit.box('trimDark', x1, 3.65, -1.2, 0.04, 0.35, 0.04, 0, 0);
  kit.box('trimDark', x1, 3.65, 1.2, 0.04, 0.35, 0.04, 0, 0);

  // rumah peternak
  kit.setFrame(-104, -12, 0);
  house(kit);

  barn(kit, -126, -2);
  // kandang kuda
  kit.setFrame(0, 0, 0);
  railFence(kit, -122, 8, -110, 8);
  railFence(kit, -107, 8, -104, 8);
  railFence(kit, -104, 8, -104, 22);
  railFence(kit, -104, 22, -122, 22);
  railFence(kit, -122, 22, -122, 8);
  trough(kit, -113, 19.5);
  hay(kit, -118.5, 12, 1.4);
  hay(kit, -120.5, -9.5, 1.0);
  hay(kit, -119.0, -10.2, 1.0);
  hay(kit, -119.8, -10.0, 1.0, 1.0);
  windmill(kit, -95, -24);
  chickenCoop(kit, -114, -24);
  outhouse(kit, -97, -15, -Math.PI / 2);
  wagon(kit, -116, 3.8, 1.3);
  woodpile(kit, -100.5, -21.5);
  // ladang (frame dunia — sebelumnya ikut frame tumpukan kayu sehingga tergambar di (−236, −5))
  kit.setFrame(0, 0, 0);
  kit.box('soil', -136, 0, 16, 16, 0.03, 16, 0, 0);
  for (let i = 0; i < 9; i++) {
    const x = -143.4 + i * 1.85;
    kit.box('soil', x, 0, 16, 0.8, 0.12, 15, 0, 0);
    for (let z = 9; z <= 23; z += 0.9) kit.blob(i % 3 === 0 ? 'hay' : 'crop', x, 0.25, z, 0.32, 1.3, 0);
  }
  scarecrow(kit, -135, 16.4);
  tree(kit, -98, 18, 1.2, false, 0.2);
  tree(kit, -140, -24, 1.1, false, 0.6);
  tree(kit, -90, -26, 1.0, true, 0.4);
}

function barn(kit: Kit, x: number, z: number) {
  // Lumbung/kandang kuda peternakan — BERONGGA. Lokal: x = kiri↔kanan muka depan, z = 0 di muka depan (menghadap timur),
  // makin negatif makin ke dalam (ke barat). Dunia: x_dunia = x + lz, z_dunia = z − lx.
  kit.setFrame(x, z, Math.PI / 2);
  const w = 11;
  const d = 14;
  const H = 4.6;
  const F = 0.06;
  const door = { x: 0, w: 3.6, y0: 0, h: 3.6 };
  const backDoor = { x: 0, w: 1.2, y0: 0, h: 2.3 };
  const sideWin = [-2.8, -6.4, -10.6];
  shell(
    kit,
    {
      id: 'ranchBarn',
      w,
      d,
      F,
      wallH: H,
      wall: 'wallRed',
      lining: 'floorDark',
      floor: 'soil',
      front: { z: -0.1, t: 0.2, h: H, openings: [door] },
      back: [backDoor],
      left: sideWin.map((zz) => ({ x: zz, w: 1.0, y0: 2.0, h: 0.8 })),
      right: sideWin.map((zz) => ({ x: zz, w: 1.0, y0: 2.0, h: 0.8 })),
    },
    (r) => furnishBarn(kit, r, H),
    () => barnExterior(kit, w, d, H)
  );
}

/** Atap gambrel, rel & daun pintu geser, trim, jendela luar, jerami di samping pintu. */
function barnExterior(kit: Kit, w: number, d: number, H: number) {
  const kx = w / 2 - 1.5;
  const ky = 2.1;
  const ry = 3.3;
  const ov = 0.4;
  const len = d + 2 * ov;
  const cz = -d / 2;
  const prof: Array<[number, number]> = [
    [-w / 2, 0],
    [w / 2, 0],
    [kx, ky],
    [0, ry],
    [-kx, ky],
  ];
  for (const zz of [-0.1, -d + 0.1]) kit.poly('wallRed', 0, H, zz, prof, 0.2);
  for (const s of [-1, 1]) {
    const ex = s * (w / 2);
    const dx = ex - s * kx;
    const dy = -ky;
    const L = Math.hypot(dx, dy);
    kit.roofSpan('roofDark', ex + (dx / L) * 0.45, H + (dy / L) * 0.45, s * kx - (dx / L) * 0.08, H + ky - (dy / L) * 0.08, cz, len, 0.14);
    kit.roofSpan('roofDark', s * (kx + 0.05), H + ky - 0.03, 0, H + ry, cz, len, 0.14);
  }
  kit.box('roofDark', 0, H + ry + 0.04, cz, 0.36, 0.14, len);
  // bingkai pintu besar + rel geser di atasnya
  kit.box('trim', 0, 3.6, 0.04, 4.0, 0.16, 0.08);
  for (const s of [-1, 1]) kit.box('trim', s * 1.9, 0, 0.04, 0.16, 3.7, 0.08);
  kit.box('metal', 0, 3.86, 0.14, 7.6, 0.08, 0.06); // rel
  for (const rx of [-3.6, -2.0, 2.0, 3.6]) kit.box('metal', rx, 3.78, 0.14, 0.1, 0.16, 0.1); // roda gantung
  // daun pintu geser (mesh bernama, posisi TERBUKA; bisa digeser menutup oleh sutradara)
  // posisi terbuka: tepi depan rata kusen (±1.8) sehingga bisa dicengkeram dari dalam; menutup = geser ±1.65 m
  for (const s of [-1, 1]) kit.namedBox(s < 0 ? 'ranchBarnDoorL' : 'ranchBarnDoorR', 0x8e3326, s * 2.75, 0.05, 0.2, 1.85, 3.55, 0.08);
  // pintu loteng jerami + katrol
  kit.box('void', 0, H + 0.7, 0.02, 1.4, 1.3, 0.04, 0, 0);
  kit.box('trim', 0, H + 0.62, 0.05, 1.6, 0.1, 0.06);
  kit.box('trim', 0, H + 2.25, 0.06, 0.12, 0.12, 0.8);
  kit.cylC('metal', 0, H + 2.18, 0.72, 0.09, 0.06, Math.PI / 2, 0, 0, 10);
  kit.box('cloth', 0, H + 0.3, 0.72, 0.025, 1.85, 0.025); // tali
  for (const s of [-1, 1]) kit.box('trim', s * (w / 2), 0, 0.01, 0.16, H, 0.16);
  // jendela luar samping
  for (const s of [-1, 1]) {
    kit.withLocal(s * (w / 2), 0, (s * Math.PI) / 2, () => {
      for (const zz of [-2.8, -6.4, -10.6]) kit.win(s > 0 ? -zz : zz, 2.0, 0, 1.0, 0.8);
    });
  }
  // jerami di SAMPING pintu (jalur kuda bebas), papan nama
  hay(kit, -4.3, 1.4, 1.0);
  hay(kit, -4.1, 2.3, 0.9);
  hay(kit, -4.2, 1.85, 0.9, 0.7);
  hay(kit, 4.4, 1.6, 1.0);
  kit.sign('STABLES', 0, H + 2.9, 0.12, 2.6, 0.5);
  // lentera di samping pintu
  for (const s of [-1, 1]) lantern(kit, s * 2.35, 2.75, 0.32);
  kit.box('soil', 0, 0, 2.2, 4.6, 0.03, 4.4, 0, 0); // tanah injak depan pintu
}

/** Lentera minyak gantung (kaca berpendar + rangka kuningan). y = dasar lentera. */
function lantern(kit: Kit, x: number, y: number, z: number, chain = 0) {
  if (chain > 0) kit.box('metal', x, y + 0.42, z, 0.02, chain, 0.02, 0, 0);
  kit.box('brass', x, y, z, 0.2, 0.04, 0.2, 0, 0);
  kit.box('glass', x, y + 0.04, z, 0.16, 0.26, 0.16, 0, 0);
  kit.blob('goodsYellow', x, y + 0.16, z, 0.05, 1.3, 0);
  kit.cone('brass', x, y + 0.3, z, 0.13, 0.1, 4, Math.PI / 4, 0);
  kit.box('brass', x, y + 0.4, z, 0.03, 0.05, 0.03, 0, 0);
}

/** Bilik kuda: sisi s (−1 kiri / +1 kanan), rentang z [z0 (dekat pintu), z1 (dalam)]. */
function stall(kit: Kit, s: number, z0: number, z1: number, xa: number, xb: number, F: number, nameTag: string) {
  const xIn = s * xa; // sisi lorong
  const xOut = s * xb; // dinding luar
  const cx = (xIn + xOut) / 2;
  const sw = Math.abs(xOut - xIn);
  const cz = (z0 + z1) / 2;
  const sd = Math.abs(z1 - z0);
  // sekat antarbilik (papan bawah + jeruji atas) pada z0 & z1
  for (const zz of [z0, z1]) {
    kit.box('floorDark', cx, F, zz, sw, 1.35, 0.06);
    kit.box('trimDark', cx, F + 1.35, zz, sw, 0.08, 0.1);
    for (let i = 0; i < 9; i++) kit.cyl('metal', xIn + s * (0.25 + (i * (sw - 0.5)) / 8), F + 1.43, zz, 0.012, 0.75, 6);
    kit.box('trimDark', cx, F + 2.18, zz, sw, 0.07, 0.09);
    kit.solid(cx, zz, sw, 0.1);
  }
  // muka bilik ke lorong: dinding rendah + pintu setengah di tengah + jeruji
  const gw = 1.3;
  for (const t of [-1, 1]) {
    const segC = cz + t * (gw / 2 + (sd - gw) / 4);
    const segL = (sd - gw) / 2;
    kit.box('floorDark', xIn, F, segC, 0.07, 1.3, segL);
    kit.solid(xIn, segC, 0.1, segL);
  }
  kit.box('floorDark', xIn, F + 0.12, cz, 0.06, 1.12, gw - 0.04); // pintu setengah (tertutup)
  kit.box('trimDark', xIn, F + 0.66, cz, 0.08, 0.08, gw - 0.1, 0, 0);
  kit.boxC('trimDark', xIn, F + 0.68, cz, 0.05, 0.05, Math.hypot(gw - 0.1, 1.0), Math.atan2(1.0, gw - 0.1), 0, 0, 0);
  kit.cylC('metal', xIn + s * 0.04, F + 0.95, cz + gw / 2 - 0.15, 0.03, 0.08, 0, 0, Math.PI / 2, 8, 0); // grendel
  kit.solid(xIn, cz, 0.1, gw);
  kit.box('trimDark', xIn, F + 1.3, cz, 0.1, 0.08, sd);
  for (let i = 0; i < 12; i++) kit.cyl('metal', xIn, F + 1.38, z0 - Math.sign(z0 - z1) * (0.2 + (i * (sd - 0.4)) / 11), 0.012, 0.8, 6);
  kit.box('trimDark', xIn, F + 2.18, cz, 0.1, 0.07, sd);
  // isi bilik: alas jerami, palung pakan, rak jerami di dinding luar, ember air, papan nama kuda
  kit.box('hay', cx, F, cz, sw - 0.15, 0.05, sd - 0.12, 0, 0);
  for (let i = 0; i < 6; i++) kit.blob('hay', cx + s * ((i % 3) - 1) * 0.7, F + 0.05, cz + ((i % 2) - 0.5) * (sd * 0.5), 0.3, 0.18, 1);
  const xm = xOut - s * 0.32;
  kit.box('floorDark', xm, F + 0.75, cz + sd * 0.22, 0.5, 0.35, 1.2); // palung pakan
  kit.box('hay', xm, F + 1.05, cz + sd * 0.22, 0.4, 0.08, 1.05, 0, 0);
  kit.box('trimDark', xm, F + 1.55, cz - sd * 0.18, 0.55, 0.06, 1.1, 0, 0); // rak jerami (hay rack)
  for (let i = 0; i < 6; i++) kit.box('metal', xm - s * 0.2, F + 1.55, cz - sd * 0.18 - 0.5 + i * 0.2, 0.02, 0.7, 0.02, 0, 0);
  kit.blob('hay', xm, F + 1.95, cz - sd * 0.18, 0.4, 0.55, 0);
  bucket(kit, xOut - s * 0.35, cz - sd * 0.38, F, 'metal');
  kit.solid(xm, cz + sd * 0.22, 0.5, 1.2);
  kit.box('paper', xIn + s * 0.045, F + 1.62, cz - 0.95, 0.01, 0.16, 0.36, 0, 0); // papan nama kuda
  kit.withLocal(xIn + s * 0.05, cz - 0.95, (s * Math.PI) / 2, () => kit.poster('notice', 0, F + 1.62, 0, 0.36, 0.16, nameTag.length));
}

function bucket(kit: Kit, x: number, z: number, F: number, mat: MatKey) {
  kit.cyl(mat, x, F, z, 0.15, 0.3, 10, 0.18, 0);
  kit.cyl('water', x, F + 0.24, z, 0.15, 0.02, 10, 0.15, 0);
}

function saddleOnRack(kit: Kit, x: number, y: number, z: number, ry: number, col: MatKey) {
  kit.withLocal(x, z, ry, () => {
    kit.box('floorDark', 0, y - 0.1, 0, 0.12, 0.1, 0.55, 0, 0); // palang rak
    kit.blob(col, 0, y + 0.05, 0, 0.3, 0.42, 0); // dudukan pelana
    kit.boxC(col, 0, y + 0.16, 0.22, 0.12, 0.2, 0.1, 0.4, 0, 0, 0); // tanduk
    kit.box('cloth', 0, y - 0.32, 0, 0.62, 0.3, 0.5, 0, 0); // selimut pelana
    for (const s of [-1, 1]) kit.box('metal', s * 0.3, y - 0.55, 0, 0.04, 0.12, 0.1, 0, 0); // sanggurdi
  });
}

function pitchfork(kit: Kit, x: number, z: number, F: number, lean: number, ry: number) {
  kit.withLocal(x, z, ry, () => {
    kit.boxC('trunk', 0, F + 0.8, 0, 0.04, 1.6, 0.04, lean, 0, 0, 0);
    for (let i = 0; i < 3; i++) kit.boxC('metal', -0.08 + i * 0.08, F + 1.62, Math.sin(lean) * 0.8, 0.015, 0.3, 0.015, lean, 0, 0, 0);
  });
}

/** Isi kandang: lorong tengah, 4 bilik, ruang pelana, gudang jerami, loteng, rangka atap, lentera, perkakas. */
function furnishBarn(kit: Kit, r: { x0: number; x1: number; zF: number; zB: number; F: number }, H: number) {
  const F = r.F;
  const aisle = 1.75; // setengah lebar lorong
  const xb = r.x1; // dinding dalam (±5.3)
  const zLoft = -9.1;
  // ── 4 bilik kuda (2 kiri, 2 kanan) ──
  const bands: Array<[number, number]> = [
    [-0.9, -4.6],
    [-4.6, -8.3],
  ];
  const names = ['DUSTY', 'BELLE', 'RANGER', 'ROSIE'];
  let k = 0;
  for (const s of [-1, 1]) for (const [z0, z1] of bands) stall(kit, s, z0, z1, aisle, xb, F, names[k++]);
  // ── tiang struktural & balok melintang + kuda-kuda atap terlihat dari dalam ──
  for (const zz of [-0.9, -4.6, -8.3, -11.2]) {
    for (const s of [-1, 1]) {
      kit.box('trunk', s * aisle, F, zz, 0.22, H - F, 0.22);
      kit.solid(s * aisle, zz, 0.24, 0.24);
    }
    kit.box('trunk', 0, H - 0.25, zz, 2 * xb, 0.24, 0.2); // balok melintang
    for (const s of [-1, 1]) {
      kit.boxC('trunk', s * 2.6, H + 1.0, zz, 0.16, 2.3, 0.16, 0, 0, s * 0.62, 0); // kuda-kuda miring
      kit.boxC('trunk', s * 1.3, H + 2.55, zz, 0.14, 1.75, 0.14, 0, 0, s * 1.05, 0);
    }
    kit.box('trunk', 0, H, zz, 0.14, 3.2, 0.14); // tiang raja
  }
  kit.box('trunk', 0, H + 3.05, (r.zF + r.zB) / 2, 0.18, 0.18, r.zF - r.zB); // bubungan dalam
  for (const s of [-1, 1]) kit.box('trunk', s * 3.9, H + 1.9, (r.zF + r.zB) / 2, 0.14, 0.14, r.zF - r.zB); // gording
  // ── lorong: jerami tercecer, jejak lumpur ──
  const rs = mulberry32(4471);
  for (let i = 0; i < 90; i++) {
    // helai & gumpalan jerami tipis tercecer acak (lebih rapat dekat bilik & pintu)
    const xx = (rs() - 0.5) * 2 * (aisle - 0.15);
    const zz = -0.3 - rs() * 8.6;
    kit.box('hay', xx, F + 0.005, zz, 0.04 + rs() * 0.5, 0.012, 0.03 + rs() * 0.08, rs() * Math.PI, 0);
  }
  for (let i = 0; i < 26; i++) kit.blob('hay', (rs() - 0.5) * 2.7, F - 0.03, -0.4 - rs() * 8.4, 0.16 + rs() * 0.22, 0.12, 1); // gumpalan
  // ── lentera gantung di balok (4) + lentera dinding ──
  for (const zz of [-2.7, -6.4]) lantern(kit, 0, H - 1.55, zz, 1.1);
  for (const s of [-1, 1]) lantern(kit, s * (aisle + 0.18), 2.0, -0.9 + -0.25 * s);
  // ── ruang pelana (kiri belakang, di bawah loteng) ──
  const tx0 = -xb;
  const tx1 = -aisle;
  kit.box('floorDark', (tx0 + tx1) / 2, F, zLoft + 0.02, tx1 - tx0, 2.6, 0.08); // sekat depan
  kit.solid((tx0 + tx1) / 2, zLoft, tx1 - tx0, 0.1);
  kit.box('floorDark', tx1, F, (zLoft + r.zB) / 2 + 0.7, 0.08, 2.6, (zLoft - r.zB) - 1.4); // sekat lorong (sisakan pintu)
  kit.solid(tx1, (zLoft + r.zB) / 2 + 0.7, 0.1, (zLoft - r.zB) - 1.4);
  kit.door(tx1 + 0.05, F, r.zB + 0.7, 1.0, 2.1, false, true);
  saddleOnRack(kit, -4.4, F + 1.15, -10.3, Math.PI / 2, 'goodsRed');
  saddleOnRack(kit, -4.4, F + 1.15, -11.6, Math.PI / 2, 'floorDark');
  saddleOnRack(kit, -4.4, F + 1.15, -12.9, Math.PI / 2, 'goodsRed');
  for (let i = 0; i < 6; i++) {
    // pasak + kekang/tali kekang tergantung di dinding sekat
    const px = -4.6 + i * 0.5;
    kit.box('trimDark', px, F + 1.75, zLoft - 0.08, 0.04, 0.04, 0.12, 0, 0);
    kit.box(i % 2 ? 'floorDark' : 'cloth', px, F + 1.15, zLoft - 0.12, 0.05, 0.6, 0.02, 0, 0);
    kit.cylC('metal', px, F + 1.1, zLoft - 0.13, 0.06, 0.01, Math.PI / 2, 0, 0, 10, 0);
  }
  kit.withLocal(-xb + 0.03, -12.2, Math.PI / 2, () => {
    for (let i = 0; i < 5; i++) kit.cylC('metal', -0.8 + i * 0.4, F + 2.0, 0, 0.12, 0.02, Math.PI / 2, 0, 0, 12, 0); // tapal kuda
    kit.poster('notice', 0, F + 1.4, 0, 0.8, 0.5, 11);
  });
  kit.box('floorDark', -2.6, F, -13.1, 1.2, 0.8, 0.55); // peti obat & sikat
  kit.box('goodsBlue', -2.6, F + 0.8, -13.1, 0.4, 0.12, 0.2, 0, 0);
  kit.solid(-2.6, -13.1, 1.2, 0.55);
  // ── gudang jerami (kanan belakang) : tumpukan bertingkat ──
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        if (row === 2 && (i + j) % 2) continue;
        hay(kit, 2.6 + i * 1.14, zLoft - 0.9 - j * 1.6 - (row % 2) * 0.1, 1.0, F + row * 0.7);
      }
    }
  }
  kit.solid(3.75, zLoft - 1.7, 3.6, 3.4);
  // karung gandum + tong pakan + sekop
  for (let i = 0; i < 4; i++) kit.blob('cloth', 2.3 + i * 0.55, F + 0.32, r.zB + 0.45, 0.3, 1.15, 0);
  barrel(kit, 4.7, F, r.zB + 0.6);
  barrel(kit, 4.7, F, r.zB + 1.4);
  // ── loteng jerami (separuh belakang) + tangga + pagar ──
  const loftTop = 2.9;
  kit.slab('floor', 0, (zLoft + r.zB) / 2, 2 * xb, zLoft - r.zB, loftTop, 0.14, 'floor');
  for (let i = 0; i <= 10; i++) kit.box('trimDark', -xb + i * ((2 * xb) / 10), loftTop - 0.36, zLoft + 0.02, 0.08, 0.22, 0.08); // ujung gelagar
  kit.box('trimDark', 0, loftTop + 0.9, zLoft + 0.06, 2 * xb, 0.08, 0.08); // pagar atas
  for (let i = 0; i <= 12; i++) {
    const px = -xb + i * ((2 * xb) / 12);
    if (Math.abs(px + 0.9) < 0.45) continue; // celah tangga
    kit.box('trimDark', px, loftTop, zLoft + 0.06, 0.06, 0.9, 0.06);
  }
  for (const s of [-1, 1]) kit.box('trunk', -0.9 + s * 0.28, F, zLoft + 0.55, 0.07, loftTop + 0.9, 0.07, 0, 0); // tangga
  for (let i = 0; i < 8; i++) kit.box('trunk', -0.9, F + 0.35 + i * 0.37, zLoft + 0.55, 0.56, 0.05, 0.06, 0, 0);
  for (let i = 0; i < 5; i++) hay(kit, -3.8 + i * 1.2, zLoft - 1.6 - (i % 2) * 1.4, 1.0, loftTop);
  for (let i = 0; i < 3; i++) hay(kit, -3.2 + i * 1.6, zLoft - 2.4, 1.0, loftTop + 0.7);
  kit.blob('hay', 2.5, loftTop + 0.05, zLoft - 1.1, 0.9, 0.45, 0);
  pitchfork(kit, 3.6, zLoft - 0.6, loftTop, -0.25, 0.3);
  // ── area depan: gerobak dorong, garpu jerami, ember, sadel di kuda-kudaan, gulungan tali, pompa air ──
  kit.withLocal(2.2, -0.55, 0.5, () => {
    kit.box('floorDark', 0, F + 0.35, 0, 0.6, 0.3, 0.9); // bak gerobak
    kit.blob('hay', 0, F + 0.62, 0, 0.32, 0.4, 0);
    kit.cylC('trimDark', 0, F + 0.18, 0.55, 0.18, 0.06, 0, 0, Math.PI / 2, 12);
    for (const s of [-1, 1]) kit.boxC('trunk', s * 0.25, F + 0.45, -0.75, 0.04, 0.04, 0.9, 0.35, 0, 0, 0);
  });
  pitchfork(kit, -2.0, -0.35, F, 0.18, 0);
  pitchfork(kit, 1.95, -8.7, F, -0.2, Math.PI);
  bucket(kit, -2.25, -8.75, F, 'metal');
  bucket(kit, 2.1, -0.15, F, 'trimDark');
  kit.withLocal(-0.95, -12.6, 0, () => {
    // sawhorse dengan pelana
    kit.box('trunk', 0, F + 0.8, 0, 0.12, 0.12, 1.2, 0, 0);
    for (const s of [-1, 1]) for (const t of [-1, 1]) kit.boxC('trunk', t * 0.2, F + 0.4, s * 0.5, 0.06, 0.85, 0.06, 0, 0, t * 0.25, 0);
    kit.solid(0, 0, 0.6, 1.3);
  });
  saddleOnRack(kit, -0.95, F + 0.98, -12.6, 0, 'floorDark');
  kit.cylC('cloth', 1.0, F + 1.6, r.zB + 0.07, 0.3, 0.07, 0, 0, 0, 14, 0); // gulungan tali di dinding belakang
  kit.withLocal(1.6, r.zB + 0.35, 0, () => {
    // pompa air tangan + bak
    kit.cyl('metal', 0, F, 0, 0.09, 1.05, 8);
    kit.boxC('metal', 0.18, F + 1.0, 0, 0.45, 0.04, 0.04, 0, 0, -0.35, 0);
    kit.box('floorDark', 0, F, 0.45, 0.9, 0.45, 0.5);
    kit.box('water', 0, F + 0.38, 0.45, 0.8, 0.02, 0.4, 0, 0);
    kit.solid(0, 0.25, 0.9, 0.8);
  });
  crate(kit, -4.6, F, -0.5, 0.7);
  crate(kit, -4.0, F, -0.45, 0.55);
  // tulisan aturan kandang di dinding depan dalam
  kit.withLocal(3.4, r.zF - 0.02, Math.PI, () => kit.poster('notice', 0, F + 1.7, 0, 0.9, 0.6, 7));
}

function hay(kit: Kit, x: number, z: number, s: number, y0 = 0) {
  kit.box('hay', x, y0, z, 1.1 * s, 0.7 * s, 0.75 * s);
  kit.box('goodsYellow', x, y0 + 0.2 * s, z, 1.12 * s, 0.05, 0.77 * s, 0, 0);
  kit.box('goodsYellow', x, y0 + 0.48 * s, z, 1.12 * s, 0.05, 0.77 * s, 0, 0);
  if (y0 === 0) kit.solid(x, z, 1.1 * s, 0.75 * s);
}

function windmill(kit: Kit, x: number, z: number) {
  kit.setFrame(x, z, 0.4);
  const H = 9;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bx = sx * 1.3;
      const bzz = sz * 1.3;
      const tx = sx * 0.35;
      const tz = sz * 0.35;
      const len = Math.hypot(bx - tx, H, bzz - tz);
      kit.boxC('post', (bx + tx) / 2, H / 2, (bzz + tz) / 2, 0.14, len, 0.14, Math.atan2(tz - bzz, H), 0, -Math.atan2(tx - bx, H));
      kit.solid(bx, bzz, 0.3, 0.3);
    }
  }
  for (const y of [2.5, 5.5]) {
    const hw = 1.3 - (0.95 * y) / H;
    kit.box('post', 0, y, hw, 2 * hw, 0.1, 0.1, 0, 0);
    kit.box('post', 0, y, -hw, 2 * hw, 0.1, 0.1, 0, 0);
    kit.box('post', hw, y, 0, 0.1, 0.1, 2 * hw, 0, 0);
    kit.box('post', -hw, y, 0, 0.1, 0.1, 2 * hw, 0, 0);
  }
  kit.box('deck', 0, H, 0, 1.2, 0.12, 1.2);
  kit.box('metal', 0, H + 0.12, 0, 0.3, 0.4, 1.0);
  kit.cylC('metal', 0, H + 0.4, 0.75, 0.16, 0.25, Math.PI / 2, 0, 0, 8);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    kit.boxC('wallWhite', Math.sin(a) * 0.95, H + 0.4 + Math.cos(a) * 0.95, 0.9, 0.22, 1.5, 0.03, 0, 0.25, -a, 0);
  }
  kit.box('metal', 0, H + 0.38, -1.0, 0.06, 0.06, 1.4, 0, 0);
  kit.box('wallWhite', 0, H + 0.1, -1.75, 0.04, 0.7, 0.9);
  // tangki air kayu
  kit.cyl('deck', 2.6, 0, 1.2, 1.1, 1.3, 12);
  kit.cyl('metal', 2.6, 0.4, 1.2, 1.13, 0.06, 12);
  kit.cyl('water', 2.6, 1.22, 1.2, 1.0, 0.04, 12, 1.0, 0);
  kit.solid(2.6, 1.2, 2.1, 2.1);
}

function chickenCoop(kit: Kit, x: number, z: number) {
  kit.setFrame(x, z, 0);
  kit.box('deck', 0, 0.4, 0, 2.6, 1.6, 2.0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('post', sx * 1.2, 0, sz * 0.9, 0.1, 0.4, 0.1, 0, 0);
  kit.boxC('roofTin', 0, 2.15, 0, 2.9, 0.06, 2.4, 0.2, 0, 0);
  kit.boxC('deckDark', 0.6, 0.25, 1.35, 0.5, 0.04, 0.9, 0.55, 0, 0);
  kit.box('void', 0.6, 0.6, 1.01, 0.4, 0.45, 0.02, 0, 0);
  kit.solid(0, 0, 2.7, 2.1);
  railFence(kit, -1.3, 1.0, -1.3, 4.0);
  railFence(kit, -1.3, 4.0, 2.2, 4.0);
  railFence(kit, 2.2, 4.0, 2.2, 1.6);
}

function woodpile(kit: Kit, x: number, z: number) {
  kit.setFrame(x, z, 0);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 6 - row; i++) kit.cylC('trunk', -0.75 + i * 0.3 + row * 0.15, 0.14 + row * 0.26, 0, 0.14, 1.0, Math.PI / 2, 0, 0, 7);
  }
  kit.box('deck', 1.4, 0, 0, 0.5, 0.45, 0.5);
  kit.boxC('metal', 1.4, 0.7, 0.05, 0.05, 0.5, 0.05, 0.3, 0, 0, 0);
  kit.solid(0.2, 0, 2.4, 1.1);
}

function scarecrow(kit: Kit, x: number, z: number) {
  kit.setFrame(x, z, 0);
  kit.box('post', 0, 0, 0, 0.1, 2.2, 0.1);
  kit.box('post', 0, 1.5, 0, 1.6, 0.08, 0.08);
  kit.box('goodsBlue', 0, 1.05, 0, 0.55, 0.65, 0.3);
  kit.blob('hay', 0, 2.05, 0, 0.24, 1, 0);
  kit.cyl('trimDark', 0, 2.22, 0, 0.42, 0.04, 10);
  kit.cyl('trimDark', 0, 2.24, 0, 0.2, 0.22, 10, 0.17);
  kit.solid(0, 0, 0.3, 0.3);
}

/* ═══════════════════════ ALAM LIAR ═══════════════════════ */
export function buildHills(kit: Kit) {
  kit.setFrame(0, 0, 0);
  const hills: Array<[number, number, number, number, number, number]> = [
    [-110, -205, 70, 40, 18, 0.7],
    [0, -228, 85, 42, 22, 2.1],
    [110, -205, 70, 45, 20, 3.4],
    [-180, -105, 40, 70, 16, 4.2],
    [155, -95, 40, 70, 16, 5.1],
    [-88, -168, 28, 22, 7, 1.3],
    [45, -184, 24, 15, 7.5, 2.6],
    [-25, -120, 18, 14, 3.5, 0.4],
    [22, -118, 16, 12, 3, 5.6],
  ];
  for (const [x, z, rx, rz, h, ph] of hills) kit.hill(x, z, rx, rz, h, ph);
}

/** Gua: gundukan batu dengan ruang dalam (cutaway), kristal, stalagmit, peti harta. Mulut gua menghadap selatan. */
export function buildCave(kit: Kit) {
  kit.setFrame(CAVE.x, CAVE.z, 0);
  const iw = 6.4;
  const id = 9.0;
  const t = 0.9;
  const H = 3.4;
  const F = 0.03;
  kit.room('cave', 0, -(t + id / 2), iw, id, F, H, () => {
    // langit-langit batu (dari dalam gua tidak terlihat langit)
    kit.box('rockDark', 0, H, -(t + id / 2), iw + 2 * t, 0.5, id + 2 * t);
    kit.wallX('rockDark', -iw / 2 - t, iw / 2 + t, 0, H, -t / 2, t, [{ x: 0.3, w: 2.4, y0: 0, h: 2.6 }]);
    kit.wallX('rockDark', -iw / 2 - t, iw / 2 + t, 0, H, -id - t * 1.5, t);
    kit.wallZ('rockDark', -id - t, -t, 0, H, -iw / 2 - t / 2, t);
    kit.wallZ('rockDark', -id - t, -t, 0, H, iw / 2 + t / 2, t);
    // gundukan batu luar (yang tinggi ikut cutaway)
    const rnd = mulberry32(7331);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const rx = (iw / 2 + t + 0.6) * Math.sin(a);
      const rz = -(t + id / 2) + (id / 2 + t + 0.6) * Math.cos(a);
      if (rz > -0.6 && Math.abs(rx - 0.3) < 1.8) continue;
      kit.rock(i % 3 ? 'rock' : 'rockDark', rx, 0.8 + rnd() * 0.6, rz, 1.4 + rnd() * 0.8, 1.6 + rnd(), 1.4 + rnd() * 0.8, rnd() * 6);
    }
    for (let i = 0; i < 7; i++) kit.rock('rock', (rnd() - 0.5) * iw, H + 0.4 + rnd() * 0.8, -1.5 - rnd() * (id - 1), 2.2 + rnd(), 1.0 + rnd() * 0.6, 2.0 + rnd(), rnd() * 6);
    kit.rock('rockDark', 0.3, H + 0.2, -0.4, 2.2, 0.9, 1.2, 0.2);
    kit.furnish(() => {
      kit.box('soil', 0, 0, -(t + id / 2), iw, F, id, 0, 0);
      for (const [sx, sz, h] of [
        [-2.4, -3.2, 1.0],
        [2.5, -5.0, 1.3],
        [-1.8, -7.4, 0.8],
        [1.2, -8.6, 1.1],
      ]) {
        kit.cone('rock', sx, 0, sz, 0.3, h, 6, sx, 25);
        kit.solid(sx, sz, 0.5, 0.5);
      }
      for (const [cx, cz, c] of [
        [-2.9, -6.0, 0],
        [2.9, -3.4, 1],
        [2.7, -8.2, 2],
      ]) {
        for (let k = 0; k < 3; k++) kit.cone(c === 1 ? 'goodsBlue' : 'bottle', cx + (k - 1) * 0.18, 0, cz + (k % 2) * 0.12, 0.12, 0.5 + k * 0.2, 5, k, 25);
      }
      // peti harta karun
      kit.withLocal(-0.6, -9.0, 0.25, () => {
        kit.box('floorDark', 0, 0, 0, 1.0, 0.5, 0.6);
        kit.cylC('floorDark', 0, 0.5, 0, 0.3, 1.0, 0, 0, Math.PI / 2, 10);
        kit.box('brass', 0, 0, 0, 1.04, 0.08, 0.64, 0, 0);
        kit.box('brass', 0, 0.35, 0.31, 0.16, 0.18, 0.02, 0, 0);
        kit.blob('goodsYellow', 0.55, 0.12, 0.35, 0.14, 0.6, 0);
        kit.blob('goodsYellow', 0.72, 0.1, 0.2, 0.11, 0.6, 0);
        kit.solid(0, 0, 1.1, 0.7);
      });
      // bekas api unggun + obor
      campfire(kit, 1.0, -2.6, false);
      kit.box('floorDark', -iw / 2 + 0.05, 1.5, -2.0, 0.08, 0.5, 0.08, 0, 0);
      kit.blob('fireRed', -iw / 2 + 0.05, 2.08, -2.0, 0.12, 1.4, 0);
    });
  });
  kit.walk('soil', 0.3, 0.6, 2.6, 1.6, 0.03, 'deck');
}

/** Tambang tua: portal kayu di tebing, terowongan bertopang kayu (cutaway), rel lori, gubuk penambang. */
export function buildMine(kit: Kit) {
  kit.setFrame(MINE.x, MINE.z, 0);
  const iw = 4.4;
  const id = 12;
  const t = 1.0;
  const H = 3.2;
  const F = 0.03;
  kit.room('mine', 0, -(t + id / 2), iw, id, F, H, () => {
    // langit-langit batu terowongan
    kit.box('rockDark', 0, H, -(t + id / 2), iw + 2 * t, 0.5, id + 2 * t);
    kit.wallX('rockDark', -iw / 2 - t, iw / 2 + t, 0, H, -t / 2, t, [{ x: 0, w: 2.6, y0: 0, h: 2.7 }]);
    kit.wallX('rockDark', -iw / 2 - t, iw / 2 + t, 0, H, -id - t * 1.5, t);
    kit.wallZ('rockDark', -id - t, -t, 0, H, -iw / 2 - t / 2, t);
    kit.wallZ('rockDark', -id - t, -t, 0, H, iw / 2 + t / 2, t);
    // tebing di sekitar portal
    const rnd = mulberry32(1899);
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const along = Math.floor(i / 2) / 12;
      const rx = side * (iw / 2 + t + 0.8 + rnd() * 1.4);
      const rz = -along * (id + 2) + 0.2;
      kit.rock(i % 3 ? 'rock' : 'rockDark', rx, 1.0 + rnd() * 1.2, rz, 1.6 + rnd(), 2.0 + rnd() * 1.4, 1.6 + rnd(), rnd() * 6);
    }
    for (let i = 0; i < 6; i++) kit.rock('rock', (rnd() - 0.5) * 3, H + 0.6 + rnd(), -1.8 - i * 2.0, 2.6, 1.2, 1.6, rnd() * 6);
    // portal kayu
    for (const s of [-1, 1]) kit.box('post', s * 1.4, 0, 0.1, 0.32, 2.9, 0.32);
    kit.box('post', 0, 2.9, 0.1, 3.4, 0.34, 0.4);
    kit.sign('MINE', 0, 3.4, 0.3, 1.6, 0.45);
    kit.furnish(() => {
      kit.box('soil', 0, 0, -(t + id / 2), iw, F, id, 0, 0);
      for (let z = -1.6; z > -id; z -= 2.4) {
        for (const s of [-1, 1]) kit.box('post', s * (iw / 2 - 0.15), 0, z, 0.22, 2.6, 0.22);
        kit.box('post', 0, 2.6, z, iw, 0.24, 0.3);
        for (const s of [-1, 1]) kit.solid(s * (iw / 2 - 0.15), z, 0.26, 0.26);
      }
      // rel lori (keluar portal sampai tumpukan bijih)
      for (let z = 5.5; z > -id + 0.5; z -= 0.55) kit.box('deckDark', 0.0, 0, z, 1.2, 0.06, 0.16, 0, 0);
      for (const s of [-1, 1]) kit.box('rail', s * 0.38, 0.06, (5.5 - id + 0.5) / 2, 0.05, 0.06, id + 5, 0, 0);
      // lori berisi emas
      kit.withLocal(0, -5.0, 0, () => {
        kit.box('metal', 0, 0.3, 0, 1.0, 0.7, 1.4);
        kit.box('goodsYellow', 0, 0.95, 0, 0.85, 0.12, 1.25, 0, 0);
        for (let k = 0; k < 5; k++) kit.blob('goodsYellow', -0.25 + (k % 3) * 0.25, 1.05, -0.4 + k * 0.2, 0.12, 0.8, 0);
        for (const s of [-1, 1]) for (const wz of [-0.45, 0.45]) kit.cylC('metal', s * 0.42, 0.2, wz, 0.16, 0.06, 0, 0, Math.PI / 2, 8);
        kit.solid(0, 0, 1.1, 1.5);
      });
      // ujung buntu: reruntuhan + papan bahaya
      for (let i = 0; i < 5; i++) kit.rock('rock', -1.2 + i * 0.6, 0.35, -id + 0.6 + (i % 2) * 0.4, 0.5, 0.45, 0.4, i);
      kit.solid(0, -id + 0.7, iw, 1.2);
      kit.withLocal(1.0, -id + 1.6, 0, () => {
        kit.box('post', 0, 0, 0, 0.08, 1.2, 0.08);
        kit.boxC('paper', 0, 1.25, 0.05, 0.8, 0.45, 0.03, 0, 0, 0.08, 0);
        kit.boxC('fireRed', 0, 1.25, 0.07, 0.6, 0.06, 0.01, 0, 0, 0.6, 0);
        kit.boxC('fireRed', 0, 1.25, 0.07, 0.6, 0.06, 0.01, 0, 0, -0.6, 0);
      });
      kit.box('floorDark', -iw / 2 + 0.25, 0, -3.2, 0.2, 0.7, 0.45, 0, 0); // peti dinamit
      kit.box('fireRed', -iw / 2 + 0.25, 0.7, -3.2, 0.2, 0.06, 0.45, 0, 0);
      for (let k = 0; k < 2; k++) {
        kit.box('metal', iw / 2 - 0.2, 1.7, -2.8 - k * 4.8, 0.08, 0.08, 0.08, 0, 0);
        kit.blob('goodsYellow', iw / 2 - 0.22, 1.55, -2.8 - k * 4.8, 0.09, 1.2, 0);
      }
      kit.boxC('floorDark', -1.2, 0.45, -7.2, 0.05, 1.0, 0.05, 0.6, 0, 0.2, 0); // beliung
      kit.boxC('metal', -1.18, 0.9, -7.45, 0.5, 0.05, 0.08, 0, 0.3, 0, 0);
    });
  });
  kit.walk('soil', 0, 1.2, 3.0, 2.4, 0.03, 'deck');
  // gubuk penambang + tumpukan bijih + tong air
  kit.setFrame(MINE.x - 9.5, MINE.z + 0.5, Math.PI / 2);
  kit.box('deckDark', 0, 0, -1.8, 4.0, 2.6, 3.6);
  kit.boxC('roofTin', 0, 2.85, -1.8, 4.6, 0.08, 4.2, 0.12, 0, 0);
  kit.door(0.6, 0, 0, 0.9, 2.0);
  kit.win(-1.0, 1.0, 0, 0.7, 0.6, false);
  kit.cyl('metal', 1.2, 2.6, -2.6, 0.1, 1.0, 8);
  kit.solid(0, -1.8, 4.1, 3.7, 0, 2.6);
  kit.setFrame(MINE.x, MINE.z, 0);
  kit.cone('goodsYellow', 0, 0, 6.6, 1.2, 0.8, 7, 0.5, 25);
  kit.cone('rock', 0.6, 0, 7.1, 0.9, 0.6, 6, 1.2, 25);
  kit.solid(0.2, 6.8, 2.4, 1.8);
  barrel(kit, 2.8, 0, 1.2);
  crate(kit, -2.8, 0, 2.0, 0.7);
  lamp(kit, 2.2, 0.6, 0);
}

export function buildCamp(kit: Kit) {
  kit.setFrame(CAMP.x, CAMP.z, 0.3);
  // tenda kanvas
  kit.withLocal(-2.2, -1.2, 0.2, () => {
    kit.prism('paper', 0, 0, 0, 2.4, 1.8, 2.8);
    kit.box('void', 0, 0, 1.41, 0.8, 1.1, 0.02, 0, 0);
    kit.box('post', 0, 1.8, 0, 0.06, 0.06, 3.0, 0, 0);
    kit.solid(0, 0, 2.4, 2.8);
  });
  campfire(kit, 0.6, 0.6, true);
  for (const [lx, lz, ry] of [
    [0.6, 2.2, 0],
    [2.2, 0.4, Math.PI / 2],
    [-0.9, 1.4, -0.9],
  ]) {
    kit.withLocal(lx, lz, ry, () => {
      kit.cylC('trunk', 0, 0.22, 0, 0.22, 1.5, 0, 0, Math.PI / 2, 8);
      kit.solid(0, 0, 1.5, 0.45);
    });
  }
  kit.withLocal(2.4, -1.6, 0, () => {
    crate(kit, 0, 0, 0, 0.6);
    kit.cyl('metal', 0, 0.6, 0, 0.12, 0.24, 8, 0.14); // teko
  });
}

function campfire(kit: Kit, x: number, z: number, lit: boolean) {
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    kit.rock('rock', x + Math.sin(a) * 0.55, 0.08, z + Math.cos(a) * 0.55, 0.16, 0.13, 0.16, a, 0);
  }
  for (let k = 0; k < 3; k++) kit.cylC('trunk', x, 0.12, z, 0.06, 0.75, 0, (k * Math.PI) / 3, Math.PI / 2 - 0.2, 6, 0);
  if (lit) {
    kit.cone('fireRed', x, 0.1, z, 0.26, 0.6, 6, 0, 0);
    kit.cone('goodsYellow', x, 0.12, z, 0.15, 0.38, 6, 0.5, 0);
    // tungku masak
    for (const s of [-1, 1]) kit.box('post', x + s * 0.7, 0, z, 0.06, 1.1, 0.06, 0, 0);
    kit.box('post', x, 1.05, z, 1.5, 0.05, 0.05, 0, 0);
    kit.cyl('metal', x, 0.62, z, 0.22, 0.3, 10, 0.24);
  }
  kit.solid(x, z, 1.2, 1.2);
}

