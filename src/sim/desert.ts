/**
 * desert.ts — Gurun Luas di timur & utara Redrock (peta Wild West, base `town`):
 *   · Tanah bergelombang halus (medan analitik `duneHeight`, maks ±1.8 m, kemiringan ≤ ~3°) —
 *     rata di Redrock, di jalan gurun, di sekitar oasis, di tepi jurang, dan di kota Port Belle Rive.
 *   · 4 oasis berbentuk alami (tepi bergelombang, bukan kotak) dengan alang-alang & pepohonan.
 *   · Hanya batu kecil, kaktus, dan semak kering (tanpa batu besar).
 *   · Jalan gurun lurus Redrock → Port Belle Rive (z = 22.5) dengan tiang telegraf & papan penunjuk.
 *   · Pegunungan jauh baru di utara/selatan, tepi seberang sungai berhutan.
 *
 * Dipanggil SETELAH buildFrontier (yang dipanggil setelah pohon kota) → tata letak kota lama tak berubah.
 */
import { valleyEdge } from './karst';
import { LINE_Z, foothillZ } from './railway';
import { BELLE } from './belleRive';
import { bayouMask } from './bayou';
import { Kit, MatKey } from './kit';
import { mulberry32 } from './mathx';
import { tree } from './props';

type Rect = [number, number, number, number];

export const DESERT = {
  x0: 172.8,
  x1: BELLE.riverX,
  z0: -820,
  z1: 430,
  flatX: 305,
  rampX: 350,
  roadZ: 22.5,
  roadX0: 222,
} as const;

export interface Pond {
  x: number;
  z: number;
  r: number;
  ph: number;
}

/** Oasis (pusat, radius rata-rata, fase bentuk). */
export const PONDS: Pond[] = [
  { x: 432, z: -178, r: 15, ph: 0.7 },
  { x: 604, z: -398, r: 26, ph: 2.1 },
  { x: 778, z: -122, r: 13, ph: 4.0 },
  { x: 522, z: -652, r: 19, ph: 5.3 },
];

/** Radius tepi oasis di sudut θ (bentuk organik deterministik, 0.69r..1.31r). */
export function pondRadius(p: Pond, th: number) {
  return p.r * (1 + 0.17 * Math.sin(3 * th + p.ph) + 0.09 * Math.sin(5 * th + 2 * p.ph) + 0.05 * Math.sin(8 * th + 3 * p.ph));
}

/** Titik tepi oasis (x, z) searah jarum jam, skala opsional (untuk cincin pasir basah). */
export function pondOutline(p: Pond, scale = 1, n = 72): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2;
    const r = pondRadius(p, th) * scale;
    out.push([p.x + Math.cos(th) * r, p.z + Math.sin(th) * r]);
  }
  return out;
}

/** Jalan gurun (digambar seperti jalan tanah lain). */
export const DESERT_ROADS: Rect[] = [[DESERT.roadX0, DESERT.roadZ - 2.5, BELLE.x0, DESERT.roadZ + 2.5]];

const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Jalan pengumpan halte: mengikuti sisi timur oasis pertama lalu berbelok
// ke selatan, menyatu dengan jalan besar Redrock–Belle Rive.
export const MESA_START = LINE_Z + 12;
export function mesaRoadX(z: number) {
  return 551 - 90 * ss(MESA_START, -135, z) + 8 * Math.sin((z + 135) / 31) * ss(-135, -80, z);
}

/** Tinggi gelombang gurun (m) — dipakai fisika (FieldPrim) & mesh visual. */
export function duneHeight(x: number, z: number): number {
  if (x < DESERT.flatX || x > DESERT.x1 || z < DESERT.z0 || z > DESERT.z1) return 0;
  let a = ss(DESERT.flatX, DESERT.rampX, x);
  // Dataran Redrock dan kaki mesa.
  a *= ss(0, 45, Math.hypot(Math.max(0, x - 434), Math.max(0, -210 - z)));
  // kota Port Belle Rive & sungai: rata
  const ox = Math.max(BELLE.x0 - 12 - x, 0, x - (BELLE.x1 + 12));
  const oz = Math.max(BELLE.z0 - 12 - z, 0, z - (BELLE.z1 + 12));
  a *= ss(0, 45, Math.hypot(ox, oz));
  a *= 1 - ss(BELLE.riverX - 40, BELLE.riverX - 8, x);
  // koridor jalan gurun
  if (x < BELLE.x0 + 10) a *= ss(7, 32, Math.abs(z - DESERT.roadZ));
  // Emplasemen, tanggul rel dan akses jalan pelabuhan.
  a *= ss(10, 28, Math.min(Math.abs(z - LINE_Z), Math.abs(z - foothillZ(x))));
  if (x > 1000 && z > LINE_Z) a *= 1 - ss(1000, 1028, x);
  a *= ss(0, 16, Math.hypot(Math.max(0, Math.abs(x - 550) - 21), Math.max(0, Math.abs(z - LINE_Z) - 17)));
  if (x > 420 && x < 590 && z >= MESA_START - 5 && z < DESERT.roadZ) {
    a *= ss(9, 24, Math.abs(x - mesaRoadX(z)));
  }
  // tepi timur jurang
  if (z > -10) a *= 1 - ss(-10, 24, z) * (1 - ss(valleyEdge + 6, valleyEdge + 40, x));
  // oasis: cekungan rata + bibir landai alami
  for (const p of PONDS) {
    const d = Math.hypot(x - p.x, z - p.z);
    a *= ss(p.r * 1.4, p.r * 1.4 + 26, d);
  }
  a *= 1 - bayouMask(x, z);
  if (a <= 0) return 0;
  const warp = 9 * Math.sin(z * 0.011 + 0.4) + 6 * Math.sin(x * 0.007);
  const D =
    0.62 * (0.5 + 0.5 * Math.sin((x * 0.72 + z * 0.31 + warp) * 0.052)) +
    0.42 * (0.5 + 0.5 * Math.sin(x * 0.021 - z * 0.033 + 1.7)) +
    0.22 * (0.5 + 0.5 * Math.sin(x * 0.083 + z * 0.061 + 0.9)) +
    0.2 * (0.5 + 0.5 * Math.sin(x * 0.19 + 1.3 * Math.sin(z * 0.045) + z * 0.12));
  return a * D * 2.4;
}

/** Permukaan pasir sedikit di atas rumput pada sambungan datar. */
export function duneVisualY(x: number, z: number): number {
  return duneHeight(x, z) + 0.004;
}

// Dataran aluvial memanjang di utara dermaga, berbagi batas dengan muara.
export function portBank(z: number) {
  const reach = 124 + 9 * Math.sin(z / 27) + 4 * Math.sin(z / 10);
  return BELLE.riverX + reach * ss(-465, -398, z) * (1 - ss(-256, -145, z));
}

export function buildDesert(kit: Kit) {
  kit.setFrame(0, 0, 0);
  kit.terrain.addField(DESERT.flatX, DESERT.z0, DESERT.x1, DESERT.z1, duneHeight);
  // tepi sungai kota: tak bisa masuk ke air (dermaga punya pagar sendiri)
  for (let z = DESERT.z0; z < DESERT.z1; z += 5) {
    const a = portBank(z), b = portBank(z + 5);
    kit.solid((a + b) / 2 + 0.4, z + 2.5, 0.84, Math.hypot(5, b - a) + 0.3, Math.atan2(b - a, 5));
  }
  for (const p of PONDS) oasis(kit, p);
  desertRoad(kit);
  scatter(kit);
  farRanges(kit);
  kit.setFrame(0, 0, 0);
}

/* ───────── oasis ───────── */

function oasis(kit: Kit, p: Pond) {
  const rnd = mulberry32(Math.round(p.x * 31 + p.z * 17));
  // kolisi air: tiga persegi berputar (dodekagon) di dalam radius terkecil → tepi dangkal bisa diinjak
  const rin = p.r * 0.72;
  for (const ry of [0, Math.PI / 6, Math.PI / 3]) kit.solid(p.x, p.z, rin * 1.41, rin * 1.41, ry, 1.2);
  // alang-alang di tepi air
  for (let i = 0; i < Math.round(p.r * 4); i++) {
    const th = rnd() * Math.PI * 2;
    const r = pondRadius(p, th) * (0.96 + rnd() * 0.12);
    const x = p.x + Math.cos(th) * r;
    const z = p.z + Math.sin(th) * r;
    for (let k = 0; k < 3; k++) {
      const h = 0.7 + rnd() * 0.8;
      kit.cyl(rnd() < 0.5 ? 'crop' : 'clothGreen', x + (rnd() - 0.5) * 0.5, 0, z + (rnd() - 0.5) * 0.5, 0.025, h, 4, 0.01, 0);
    }
  }
  // pepohonan oasis & batu kecil di bibirnya
  for (let i = 0; i < 7; i++) {
    const th = rnd() * Math.PI * 2;
    const r = pondRadius(p, th) * (1.25 + rnd() * 0.35);
    tree(kit, p.x + Math.cos(th) * r, p.z + Math.sin(th) * r, 0.8 + rnd() * 0.5, false, rnd());
  }
  for (let i = 0; i < 14; i++) {
    const th = rnd() * Math.PI * 2;
    const r = pondRadius(p, th) * (1.05 + rnd() * 0.25);
    const s = 0.15 + rnd() * 0.3;
    const x = p.x + Math.cos(th) * r;
    const z = p.z + Math.sin(th) * r;
    kit.rock(rnd() < 0.5 ? 'rock' : 'rockDark', x, kit.groundAt(x, z) + s * 0.3, z, s * 1.3, s, s * 1.1, rnd() * 3);
  }
}

/* ───────── jalan gurun ───────── */

function desertRoad(kit: Kit) {
  const z = DESERT.roadZ;
  // tiang telegraf sepanjang sisi utara jalan, kabel 3 utas
  const poleZ = z - 5.5;
  let prev: number | null = null;
  for (let x = 250; x <= BELLE.x0 - 25; x += 46) {
    const y = kit.groundAt(x, poleZ);
    kit.cyl('post', x, y, poleZ, 0.13, 7.0, 6, 0.1);
    kit.box('post', x, y + 6.4, poleZ, 0.12, 0.12, 1.6);
    for (const dz of [-0.6, 0, 0.6]) kit.box('glass', x, y + 6.52, poleZ + dz, 0.06, 0.1, 0.06, 0, 0);
    kit.solid(x, poleZ, 0.3, 0.3);
    if (prev !== null) {
      const L = x - prev;
      for (const dz of [-0.6, 0, 0.6]) kit.box('metal', (x + prev) / 2, y + 6.6, poleZ + dz, L, 0.02, 0.02, 0, 0);
    }
    prev = x;
  }
  const turn = mesaRoadX(z) + 4;
  kit.cyl('post', turn, 0, z - 3.8, 0.11, 2.8);
  kit.solid(turn, z - 3.8, 0.25, 0.25);
  kit.sign('DRY MESA ↑', turn, 2.35, z - 3.68, 2.7, 0.6);
  // papan penunjuk di simpang ngarai
  const sx = DESERT.roadX0 + 8;
  const sz = z + 4.2;
  kit.cyl('post', sx, 0, sz, 0.1, 3.0, 6);
  kit.solid(sx, sz, 0.25, 0.25);
  kit.setFrame(sx, sz, -Math.PI / 2);
  kit.sign('PORT BELLE RIVE →', 0, 2.55, 0.12, 2.6, 0.42);
  kit.sign('FORT REDROCK ↑', 0, 1.95, 0.12, 2.6, 0.42);
  kit.setFrame(0, 0, 0);
}

/* ───────── kaktus, batu kecil, semak ───────── */

function cactusAt(kit: Kit, x: number, z: number, h: number, arms: number, rnd: () => number) {
  const y0 = kit.groundAt(x, z) - 0.05;
  kit.cyl('cactus', x, y0, z, 0.26, h, 8, 0.22);
  kit.blob('cactus', x, y0 + h, z, 0.23, 0.8, 0);
  const ang = rnd() * Math.PI;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  for (let i = 0; i < arms; i++) {
    const s = i % 2 ? 1 : -1;
    const y = y0 + h * (0.35 + rnd() * 0.25);
    const ah = h * (0.25 + rnd() * 0.2);
    kit.cylC('cactus', x + s * 0.4 * ca, y, z + s * 0.4 * sa, 0.17, 0.6, 0, -ang, Math.PI / 2, 8);
    kit.cyl('cactus', x + s * 0.68 * ca, y - 0.05, z + s * 0.68 * sa, 0.17, ah, 8, 0.15);
    kit.blob('cactus', x + s * 0.68 * ca, y + ah - 0.05, z + s * 0.68 * sa, 0.15, 0.8, 0);
  }
  kit.atLevel(y0, () => kit.solid(x, z, 0.5, 0.5, 0, h));
}

function scatter(kit: Kit) {
  const rnd = mulberry32(73019);
  const blocked = (x: number, z: number, m: number) => {
    if (z < LINE_Z - 9 && z > -588) return true;
    if (Math.abs(z - LINE_Z) < 12 + m || (x > 1020 && z > LINE_Z && z < BELLE.z0)) return true;
    if (x > 528 && x < 566 && Math.abs(z - LINE_Z) < 18) return true;
    if (z > MESA_START - 5 && z < DESERT.roadZ && Math.abs(x - mesaRoadX(z)) < 7 + m) return true;
    if (x < 434 && z > -211) return true;
    if (x < 312 || x > BELLE.riverX - 30) return true;
    if (x < BELLE.x0 + 10 && Math.abs(z - DESERT.roadZ) < 7 + m) return true;
    if (x > BELLE.x0 - 20 - m && z > BELLE.z0 - 20 - m && z < BELLE.z1 + 20 + m) return true;
    if (z > 14 && x < valleyEdge + 6) return true;
    for (const p of PONDS) if (Math.hypot(x - p.x, z - p.z) < p.r * 1.75 + m) return true;
    if (bayouMask(x, z) > 0.02) return true;
    return false;
  };
  const W = BELLE.riverX - 30 - 312;
  const H = DESERT.z1 - 20 - DESERT.z0;
  // kaktus
  let placed = 0;
  for (let tries = 0; tries < 4000 && placed < 300; tries++) {
    const x = 312 + rnd() * W;
    const z = DESERT.z0 + 10 + rnd() * H;
    const h = 1.6 + rnd() * 2.8;
    const arms = Math.floor(rnd() * 3);
    if (blocked(x, z, 1)) continue;
    cactusAt(kit, x, z, h, arms, rnd);
    placed++;
  }
  // batu kecil berkelompok (tanpa kolisi; maks ~0.5 m)
  for (let i = 0; i < 520; i++) {
    const x = 312 + rnd() * W;
    const z = DESERT.z0 + 10 + rnd() * H;
    const n = 1 + Math.floor(rnd() * 3);
    if (blocked(x, z, 0)) {
      for (let k = 0; k < n * 5; k++) rnd();
      continue;
    }
    for (let k = 0; k < n; k++) {
      const px = x + (rnd() - 0.5) * 2.2;
      const pz = z + (rnd() - 0.5) * 2.2;
      const s = 0.12 + rnd() * 0.34;
      const mat: MatKey = rnd() < 0.55 ? 'redRock' : 'rock';
      kit.rock(mat, px, kit.groundAt(px, pz) + s * 0.25, pz, s * 1.3, s * 0.8, s * 1.1, rnd() * 3);
    }
  }
  // semak kering
  for (let i = 0; i < 420; i++) {
    const x = 312 + rnd() * W;
    const z = DESERT.z0 + 10 + rnd() * H;
    const r = 0.3 + rnd() * 0.35;
    if (blocked(x, z, 0)) continue;
    kit.blob('hay', x, kit.groundAt(x, z) + r * 0.45, z, r, 0.6, 0);
  }
}

/* ───────── cakrawala ───────── */

function farRanges(kit: Kit) {
  const rnd = mulberry32(5521);
  // utara (di belakang gurun)
  for (let x = 160; x < 1250; x += 50 + rnd() * 30) {
    const r = 70 + rnd() * 50;
    kit.cone(rnd() < 0.5 ? 'mountain' : 'mountainFar', x, -1, -900 - rnd() * 70, r, 60 + rnd() * 80, 7, rnd() * 3);
  }
  // selatan gurun (menutup ujung jurang)
  for (let x = 480; x < 1140; x += 55 + rnd() * 30) {
    const r = 60 + rnd() * 40;
    kit.cone(rnd() < 0.5 ? 'mountain' : 'mountainFar', x, -1, 610 + rnd() * 60, r, 50 + rnd() * 60, 7, rnd() * 3);
  }
  // tepi seberang sungai: hutan + perbukitan rendah
  const bank = BELLE.riverX + 360;
  for (let z = -800; z < 420; z += 9 + rnd() * 8) {
    for (let k = 0; k < 2; k++) {
      const x = bank + 4 + rnd() * 40;
      tree(kit, x, z + (rnd() - 0.5) * 6, 1.0 + rnd() * 0.6, rnd() < 0.3, rnd());
    }
  }
  for (let z = -820; z < 450; z += 60 + rnd() * 40) {
    const r = 60 + rnd() * 40;
    kit.cone('mountainFar', bank + 120 + rnd() * 60, -1, z, r, 30 + rnd() * 40, 7, rnd() * 3);
  }
}
