/**
 * goldMine.ts — Peta "Tambang Terbuka" (Playtest & Dokumenter Engineering 100% 3D 9:16 "Drilling & Blasting").
 *
 * Arsitektur Fisik & Kontinuitas:
 *   1. Bench Tingkat Pertama Melingkar Seragam (Zero Gap, Tinggi & Tekstur 100% Sama):
 *      - Seluruh keliling bench tingkat pertama pit (`d ∈ [0.66, 0.92]`) memiliki elevasi seragam `BENCH_A_Y = -7.5 m`
 *        360° mengelilingi pit dalam satu mesh kontinu `GoldMineTerrain` (tanpa kotak terpisah, tanpa celah, dan
 *        memakai tekstur batuan strata geologis yang 100% identik antara area yang dibom dan area yang tidak dibom).
 *   2. Deformasi Vertex 3D Langsung saat Blasting 4 Baris Beruntun (Tanpa Bola Api, Tanpa Kedipan Shader):
 *      - Saat inisiasi sekuensial Baris 0 → 1 → 2 → 3, retakan & gelombang tekanan 3D merambat lebih dulu, lalu vertex
 *        `GoldMineTerrain` pada busur barat (`angWest ∈ [-0.23, +0.23]`) runtuh & terangkat maju membentuk muckpile 3D
 *        tak beraturan yang tetap menyatu mulus dengan bench `-7.5 m` di kiri-kanannya, disertai 3 kelas fragmen batuan
 *        3D + awan debu mineral volumetrik yang muncul sesudah batuan bergerak dan mereda perlahan.
 *   3. 100% Fisika Kendaraan & Operator Playtest Asli (120 Hz Pre-Simulated):
 *      - Seluruh kendaraan (`EX 03`, `EX 02`, `HT 09`, `HT 07`, `Pickup LV 12`, `DR 01`, `MMU 04`) dijalankan dengan
 *        kelas fisika Playtest asli (`ExcavatorVehicle`, `WheeledVehicle`, `TrackedPhysics`, `WheeledPhysics`, serta
 *        operator APD `StickmanView` + `Wardrobe` + `VehicleRider` di kursi kemudi/joystick).
 *      - Lengan Excavator tertahan fisik pada batuan keras utuh (`maxDigPenetration = 0.05 m`, `fill = 0`), menggali
 *        alami pada muckpile hasil ledakan (`maxDigPenetration = 1.15 m`), mengangkat boom tinggi (`56°`) SEBELUM swing
 *        sehingga bebas 100% dari tabrakan kabin/kanopi/dinding Haul Truck, dan memicu kompresi pegas suspensi nyata.
 */
import * as THREE from 'three';
import type { World, SceneTheme } from './world';
import { buildFracturedRockGeo, makeRockVariantMat } from './vehicles/miningBlastAssets';
import {
  paintTex,
  paintBump,
  steelTex,
  glassTex,
  rubberTex,
  concreteTex,
  corrugatedTex,
  tankPanelTex,
  rockTex,
  leafTex,
  barkTex,
  groundDetailTex,
  groundBump,
  texMat,
} from './vehicles/textures';

/* ═══════════════════════ Geometri Pit Melingkar & Bench Tingkat Pertama Seragam ═══════════════════════ */
export const PIT_A = 96;
export const PIT_B = 86;
export const FLOOR_Y = -15.5;
export const BENCH_A_Y = -7.5; // Elevasi tunggal 360° untuk seluruh bench lingkaran tingkat pertama!

const PROFILE: Array<[number, number]> = [
  [1.0, 0.0],
  [0.92, BENCH_A_Y], // -7.5 m
  [0.66, BENCH_A_Y], // -7.5 m (lebar ±25 m rata penuh mengelilingi seluruh lingkaran pit!)
  [0.61, FLOOR_Y], // -15.5 m (dinding tebing batu 8.0 m tajam & konsisten)
];

/**
 * Polilin Haul Ramp 3-segmen:
 *   (-8, -32, -15.5) Lantai Pit -> (46, -54, -7.5) bertemu mulus sejajar Bench Lingkaran Tenggara (-7.5 m!)
 *   -> (62, -54, -7.5) landai di Bench Lingkaran -> (118, -55, 0.0) naik ke Bibir Timur Pit.
 */
const RAMP_PTS: Array<[number, number, number]> = [
  [-8, -32, FLOOR_Y],
  [46, -54, BENCH_A_Y],
  [62, -54, BENCH_A_Y],
  [118, -55, 0.0],
];
const RAMP_HALF = 6.6;
const RAMP_FADE = 5.4;

const ROAD: Array<[number, number]> = [
  [118, -55],
  [142, -52],
  [158, -44],
  [186, -43],
];
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

function hash2(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, z: number) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fz = z - zi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  return lerp(
    lerp(hash2(xi, zi), hash2(xi + 1, zi), u),
    lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u),
    v
  );
}

/**
 * Jarak radial ter-normalisasi pit:
 * Di dalam `r <= 1.04`, murni elips/lingkaran mulus (`wob = 1`) sehingga bench tingkat pertama
 * berbentuk lingkaran bersih dengan tinggi 100% seragam `-7.500 m` tanpa gelombang/patahan palsu.
 */
export function pitD(x: number, z: number) {
  const r = Math.hypot(x / PIT_A, z / PIT_B);
  if (r <= 1.04) return r;
  const ang = Math.atan2(z / PIT_B, x / PIT_A);
  const outerBlend = smooth(1.04, 1.28, r);
  const wob = 1 + outerBlend * (0.03 * Math.sin(3 * ang + 0.7) + 0.02 * Math.sin(5 * ang + 2.1));
  return r / wob;
}

function benchY(d: number) {
  if (d >= PROFILE[0][0]) return 0;
  if (d <= PROFILE[PROFILE.length - 1][0]) return FLOOR_Y;
  for (let i = 0; i < PROFILE.length - 1; i++) {
    const [d0, y0] = PROFILE[i];
    const [d1, y1] = PROFILE[i + 1];
    if (d <= d0 && d >= d1) {
      const u = smooth(d1, d0, d);
      return lerp(y1, y0, u);
    }
  }
  return 0;
}

function rampInfo(x: number, z: number): { y: number; dist: number } {
  let bestDist = 1e9;
  let bestY = 0;
  for (let i = 0; i < RAMP_PTS.length - 1; i++) {
    const [ax, az, ay] = RAMP_PTS[i];
    const [bx, bz, by] = RAMP_PTS[i + 1];
    const vx = bx - ax;
    const vz = bz - az;
    const L2 = vx * vx + vz * vz;
    const rawU = ((x - ax) * vx + (z - az) * vz) / L2;
    const uc = clamp01(rawU);
    const px = ax + vx * uc;
    const pz = az + vz * uc;
    const endPen =
      (i === 0 && rawU < 0 ? -rawU * Math.sqrt(L2) * 2.2 : 0) +
      (i === RAMP_PTS.length - 2 && rawU > 1 ? (rawU - 1) * Math.sqrt(L2) * 2.2 : 0);
    const d = Math.hypot(x - px, z - pz) + endPen;
    if (d < bestDist) {
      bestDist = d;
      bestY = lerp(ay, by, uc);
    }
  }
  return { y: bestY, dist: bestDist };
}

function padY(x: number, z: number) {
  if (z > -15) return 0;
  const dx = Math.max(182 - x, x - 228, 0);
  const dzS = Math.max(-62 - z, 0);
  const dzN = Math.max(z - -16.5, 0);
  let h = Math.max(0, 6 - Math.max(dx, dzS, dzN) * 1.15);
  if (x >= 138 && x <= 186) {
    const dz = Math.abs(z + 43.5);
    const w = 1 - smooth(6.5, 11, dz);
    h = Math.max(h, 6 * clamp01((x - 146) / 36) * w);
  }
  return h;
}

function distToRoad(x: number, z: number) {
  let best = 1e9;
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, az] = ROAD[i];
    const [bx, bz] = ROAD[i + 1];
    const vx = bx - ax;
    const vz = bz - az;
    const u = clamp01(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz));
    best = Math.min(best, Math.hypot(x - ax - vx * u, z - az - vz * u));
  }
  return best;
}

/** Tebing Highwall megah di luar bibir barat-utara pit (`d > 1.02`, tinggi hingga +15 m) untuk skala tambang raksasa. */
function highwallRidgeY(x: number, z: number, d: number): number {
  if (d <= 1.01) return 0;
  const ang = Math.atan2(z, x);
  const westNorth = smooth(0.3, 1.4, -Math.cos(ang - 0.45));
  if (westNorth <= 0.01) return 0;
  const rise = smooth(1.02, 1.3, d) * (1 - smooth(1.68, 2.35, d));
  const stepped = rise < 0.48 ? smooth(0.05, 0.42, rise) * 7.4 : 7.4 + smooth(0.52, 0.88, rise) * 7.8;
  return stepped * westNorth;
}

/** Medan dasar utuh sebelum ledakan (dipakai Playtest & kondisi pra-blasting Shot 1–4). */
export function mineGround(x: number, z: number): number {
  const d = pitD(x, z);
  let h = benchY(d);
  h += highwallRidgeY(x, z, d);
  if (d > 1.04) {
    h +=
      (vnoise(x / 38, z / 38) - 0.5) *
      1.25 *
      smooth(1.22, 1.58, d) *
      (1 - smooth(0, 1, padY(x, z)));
  }
  const r = rampInfo(x, z);
  const w = 1 - smooth(RAMP_HALF, RAMP_HALF + RAMP_FADE, r.dist);
  if (w > 0) h = lerp(h, r.y, w);
  const p = padY(x, z);
  if (p > 0) h = Math.max(h, p);
  return h;
}

/**
 * Medan 3D dinamis `mineGroundAt(x, z, rowProg)`:
 * - Sebelum blast (`rowProg = [0,0,0,0]`): 100% identik dengan `mineGround(x, z)` -> bench lingkaran barat
 *   rata sempurna di `y = -7.500 m` menyatu tanpa celah dengan bench lingkaran yang tidak dibom.
 * - Saat & sesudah blast: busur barat (`|angWest| < 0.24`) mundur baris demi baris dari `d = 0.66` ke `d = 0.844`
 *   dan mengangkat gundukan muckpile batuan terfragmentasi setinggi +5.1 m di `d ∈ [0.44, 0.80]`.
 */
export function mineGroundAt(
  x: number,
  z: number,
  rowProg: readonly [number, number, number, number]
): number {
  const h0 = mineGround(x, z);
  if (rowProg[0] <= 0 && rowProg[1] <= 0 && rowProg[2] <= 0 && rowProg[3] <= 0) return h0;
  if (x > -34 || x < -94 || Math.abs(z) > 28) return h0;

  const d = pitD(x, z);
  if (d > 0.915 || d < 0.41) return h0;

  const angWest = Math.atan2(z / PIT_B, -x / PIT_A);
  const wAng = 1 - smooth(0.165, 0.24, Math.abs(angWest));
  if (wAng <= 0.001) return h0;

  // Mundurnya bibir tebing per baris yang meledak (0.66 -> 0.844, tepat di belakang Baris 3 d=0.815)
  const retreat =
    wAng * (0.046 * rowProg[0] + 0.046 * rowProg[1] + 0.046 * rowProg[2] + 0.046 * rowProg[3]);
  const dToeNew = 0.61 + retreat * 0.82;
  const dCrestNew = 0.66 + retreat;
  const hSheared = lerp(FLOOR_Y, BENCH_A_Y, smooth(dToeNew, dCrestNew, d));
  let h = lerp(h0, hSheared, wAng);

  // Tumpukan massa batuan (muckpile) hasil lemparan maju ke arah free-face timur (+X)
  let muckEnv = 0;
  const centers = [0.555, 0.605, 0.655, 0.705];
  const weights = [1.26, 1.38, 1.42, 1.34];
  for (let r = 0; r < 4; r++) {
    if (rowProg[r] <= 0) continue;
    const u = (d - centers[r]) / 0.096;
    const bell = Math.max(0, 1 - u * u);
    muckEnv += weights[r] * rowProg[r] * bell * bell;
  }
  if (muckEnv > 0) {
    const crag =
      0.8 +
      0.32 * vnoise(x * 0.36 + 13.7, z * 0.36 - 8.3) +
      0.16 * hash2(Math.round(x * 2.2), Math.round(z * 2.2));
    const crestFade = 1 - smooth(dCrestNew - 0.035, dCrestNew + 0.005, d);
    h = Math.min(BENCH_A_Y - 0.08, h + wAng * muckEnv * 2.25 * crag * crestFade);
  }
  return h - digCarveAt(x, z);
}

/* ── Alur galian EX 03 di muckpile (dibuat oleh bake shot 5, dibaca oleh tanah & fragmen) ── */
export interface DigStroke {
  ax: number; az: number; // titik masuk gigi (jauh dari mesin)
  bx: number; bz: number; // akhir tarikan (dekat mesin)
  depth: number; // kedalaman alur (m)
  hw: number; // setengah lebar alur (m) ≈ setengah lebar bucket
  t0: number; // detik gigi mulai masuk
  t1: number; // detik tarikan selesai
}
export const GM_DIGS: DigStroke[] = [];
/** Jam film untuk alur galian (diset bake & animator). */
export const gmDigClock = { t: -1 };

/** Progres tarikan alur (0..1) pada jam saat ini. */
function digProg(g: DigStroke, t: number) {
  return t <= g.t0 ? 0 : Math.min(1, (t - g.t0) / (g.t1 - g.t0));
}
/** Kedalaman galian di (x,z) — bentuk kapsul dari titik masuk sampai posisi gigi saat ini. */
export function digCarveAt(x: number, z: number, t = gmDigClock.t): number {
  if (t < 0 || GM_DIGS.length === 0) return 0;
  let best = 0;
  for (const g of GM_DIGS) {
    const s = digProg(g, t);
    if (s <= 0) continue;
    const ex = g.ax + (g.bx - g.ax) * s;
    const ez = g.az + (g.bz - g.az) * s;
    const vx = ex - g.ax;
    const vz = ez - g.az;
    const L2 = vx * vx + vz * vz;
    const k = L2 > 1e-6 ? Math.max(0, Math.min(1, ((x - g.ax) * vx + (z - g.az) * vz) / L2)) : 0;
    const dist = Math.hypot(x - (g.ax + vx * k), z - (g.az + vz * k));
    const prof = 1 - smooth(g.hw * 0.55, g.hw * 1.35, dist);
    if (prof <= 0) continue;
    const ease = Math.min(1, (t - g.t0) / 0.35);
    best = Math.max(best, g.depth * prof * ease);
  }
  return best;
}

/* ═══════════════════════ Pola 20 Lubang Bor Mengikuti Busur Bench Lingkaran (-7.5 m) ═══════════════════════ */
export interface BlastHoleSpec {
  index: number;
  row: number; // 0 = baris terdepan dekat free-face lingkaran (d = 0.695), 3 = baris terdalam (d = 0.815)
  col: number; // 0..4 sepanjang busur barat (-11.5 .. +11.5 m)
  x: number;
  z: number;
  y: number;
  angWest: number;
  d: number;
}

export const GM02_HOLES: BlastHoleSpec[] = [];
for (let row = 0; row < 4; row++) {
  const dRow = 0.695 + row * 0.04; // 0.695, 0.735, 0.775, 0.815 (seluruhnya di atas pelataran rata d ∈ [0.66, 0.92]!)
  for (let col = 0; col < 5; col++) {
    const stagger = (row % 2) * 0.32 - 0.16;
    const angWest = (-2 + col + stagger) * 0.074; // -0.16 .. +0.16 rad
    const x = -Math.cos(angWest) * PIT_A * dRow;
    const z = Math.sin(angWest) * PIT_B * dRow;
    GM02_HOLES.push({
      index: GM02_HOLES.length,
      row,
      col,
      x,
      z,
      y: BENCH_A_Y,
      angWest,
      d: dRow,
    });
  }
}

/* ═══════════════════════ Playtest: Spawn Kendaraan & Collider Statis ═══════════════════════ */
export const GM_VEHICLE_SPAWNS: Array<{
  kind: 'truck' | 'pickup' | 'excavator';
  x: number;
  z: number;
  headingDeg: number;
  label?: string;
}> = [
  { kind: 'pickup', x: 128, z: -32, headingDeg: -90, label: 'Pickup LV-12' },
  { kind: 'truck', x: 142, z: -51, headingDeg: -102, label: 'Haul Truck HT-07' },
  { kind: 'excavator', x: -39.4, z: -0.5, headingDeg: -90, label: 'Excavator EX-03' },
  { kind: 'truck', x: -37.5, z: -7.5, headingDeg: 70, label: 'Haul Truck HT-09' },
];

type Col =
  | { kind: 'box'; cx: number; cz: number; hx: number; hz: number; yaw: number; y0: number; y1: number }
  | { kind: 'cyl'; cx: number; cz: number; r: number; y0: number; y1: number };
const boxC = (cx: number, cz: number, w: number, d: number, y0: number, y1: number): Col => ({
  kind: 'box',
  cx,
  cz,
  hx: w / 2,
  hz: d / 2,
  yaw: 0,
  y0,
  y1,
});
export const GM_COLLIDERS: Col[] = [
  boxC(206, -17.5, 16, 13, -1, 6.1),
  boxC(191.5, -24.2, 14.5, 1.4, -1, 7.6),
  boxC(220.5, -24.2, 14.5, 1.4, -1, 7.6),
  ...[-14, 14].flatMap((sx) => [-10, 10].map((sz) => boxC(206 + sx, 76 + sz, 0.8, 0.8, -1, 18))),
  boxC(206, 76, 26, 18, -1, 1.2),
  ...[0, 1].flatMap((r) =>
    [0, 1, 2, 3].map((k): Col => ({ cx: 246 + k * 16, cz: 66 + r * 18, kind: 'cyl', r: 5.6, y0: -1, y1: 12 }))
  ),
  { kind: 'cyl', cx: 252, cz: 30, r: 13.1, y0: -1, y1: 3.2 },
  boxC(300, 40, 14, 10, -1, 6),
  boxC(125, 34, 22, 12, -1, 4),
  boxC(140, 52, 16, 18, -1, 7),
  boxC(378, 26, 86, 3, -1, 2.2),
  boxC(378, 118, 86, 3, -1, 2.2),
  boxC(336, 72, 3, 95, -1, 2.2),
  boxC(420, 72, 3, 95, -1, 2.2),
];

/* ═══════════════════════ Material & Builder Fasilitas Tambang ═══════════════════════ */
type Mats = Record<string, THREE.MeshStandardMaterial>;
function makeMats(): Mats {
  const pb = paintBump();
  const T = (map: THREE.Texture, o: Parameters<typeof texMat>[1] = {}) => texMat(map, o);
  return {
    yellow: T(paintTex(0xe7a919, 0.75, 'gmY'), { rough: 0.52, metal: 0.22, bump: pb, bumpScale: 0.4 }),
    yellowDark: T(paintTex(0xb9850f, 0.8, 'gmYd'), { rough: 0.58, metal: 0.22 }),
    black: T(paintTex(0x454a52, 0.9, 'gmK'), { rough: 0.78, metal: 0.3 }),
    tire: T(rubberTex(), { rough: 0.94, metal: 0 }),
    rim: T(steelTex(false), { rough: 0.45, metal: 0.55 }),
    glass: T(glassTex(), { rough: 0.1, metal: 0.65 }),
    steel: T(steelTex(false), { rough: 0.44, metal: 0.58 }),
    steelDark: T(steelTex(true), { rough: 0.5, metal: 0.52, color: 0x58606b }),
    concrete: T(concreteTex(), { rough: 0.9, metal: 0 }),
    tankWall: T(tankPanelTex(), { rough: 0.48, metal: 0.38 }),
    tankTeal: T(paintTex(0x2f7f86, 0.5, 'gmTeal'), { rough: 0.48, metal: 0.32, bump: pb, bumpScale: 0.3 }),
    roofTin: T(corrugatedTex(0xb6bec4), { rough: 0.4, metal: 0.5, side: THREE.DoubleSide }),
    shedWall: T(corrugatedTex(0xd8dde2), { rough: 0.58, metal: 0.3 }),
    belt: T(rubberTex(), { rough: 0.9, metal: 0 }),
    ore: T(rockTex(), { rough: 0.95, metal: 0.02, color: 0x837362 }),
    oreDark: T(rockTex(), { rough: 0.96, metal: 0.03, color: 0x5e5a56 }),
    oreWarm: T(rockTex(), { rough: 0.94, metal: 0.02, color: 0x9b7c5c }),
    stemming: T(groundDetailTex(), { rough: 0.96, metal: 0, color: 0xd0b289 }),
    emulsion: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x7c3f00,
      emissiveIntensity: 0.35,
      roughness: 0.48,
      metalness: 0.08,
    }),
    slurry: T(groundDetailTex(), { rough: 0.32, metal: 0.06, color: 0x8d8274 }),
    tailWater: T(groundDetailTex(), { rough: 0.14, metal: 0.12, color: 0x7ea39b }),
    red: T(paintTex(0xc83a2b, 0.45, 'gmR'), { rough: 0.55, metal: 0.18 }),
    orange: T(paintTex(0xf0741a, 0.4, 'gmO'), { rough: 0.55, metal: 0.12 }),
    trunkLine: new THREE.MeshStandardMaterial({
      color: 0xffd426,
      emissive: 0x6b4c00,
      emissiveIntensity: 0.38,
      roughness: 0.38,
    }),
    fractureCrack: new THREE.MeshStandardMaterial({
      color: 0x262320,
      emissive: 0xd96b18,
      emissiveIntensity: 0.0,
      roughness: 0.92,
    }),
    leaf: T(leafTex(), { rough: 0.88, metal: 0, color: 0x3f6f29 }),
    leaf2: T(leafTex(), { rough: 0.86, metal: 0, color: 0x598938 }),
    leaf3: T(leafTex(), { rough: 0.88, metal: 0, color: 0x2f5620 }),
    trunk: T(barkTex(), { rough: 0.98, metal: 0 }),
    hill: T(groundDetailTex(), { rough: 1, metal: 0, color: 0x4d7436, repeat: [6, 3] }),
  };
}

function box(
  m: THREE.Material,
  w: number,
  h: number,
  d: number,
  x = 0,
  y = 0,
  z = 0,
  parent?: THREE.Object3D
) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z);
  me.castShadow = true;
  me.receiveShadow = true;
  parent?.add(me);
  return me;
}

function cyl(
  m: THREE.Material,
  r: number,
  h: number,
  x = 0,
  y = 0,
  z = 0,
  parent?: THREE.Object3D,
  seg = 20,
  rTop = r
) {
  const me = new THREE.Mesh(new THREE.CylinderGeometry(rTop, r, h, seg), m);
  me.position.set(x, y, z);
  me.castShadow = true;
  me.receiveShadow = true;
  parent?.add(me);
  return me;
}

/* ═══════════════════════ Mesh Medan Tunggal Kontinu `GoldMineTerrain` + Patch Deformasi Blast ═══════════════════════ */
const GX0 = -175;
const GX1 = 440;
const GZ0 = -145;
const GZ1 = 145;
const CELL = 1.25; // Resolusi tinggi agar tebing bench lingkaran & deformasi muckpile 3D sangat tajam!

const TERRAIN_PALETTE = {
  grass: new THREE.Color(0x466d2b),
  grass2: new THREE.Color(0x375921),
  soil: new THREE.Color(0x8e4c2c),
  soil2: new THREE.Color(0x763f24),
  strataTop: new THREE.Color(0x9a4d2b),
  strataMid: new THREE.Color(0x8a6a47),
  strataDeep: new THREE.Color(0x585e68),
  vein: new THREE.Color(0xb2a796),
  berm: new THREE.Color(0x7e6d5b),
  floor: new THREE.Color(0x6e6459),
  road: new THREE.Color(0x8d7a63),
  track: new THREE.Color(0x5e5143),
  pad: new THREE.Color(0x7f6f5c),
  tail: new THREE.Color(0x9b9689),
};

function evalTerrainColor(
  x: number,
  z: number,
  h: number,
  slope: number,
  out: THREE.Color
): void {
  const C = TERRAIN_PALETTE;
  const n = vnoise(x / 8, z / 8);
  const n2 = vnoise(x / 28 + 7, z / 28 - 3);
  const d = pitD(x, z);

  const plant = x > 170 && x < 335 && z > -72 && z < 108 ? 1 : 0;
  const tailing = x > 330 && x < 425 && z > 20 && z < 125 ? 1 : 0;
  const office = x > 95 && x < 160 && z > 10 && z < 60 ? 1 : 0;
  const disturbed = Math.max(
    1 - smooth(1.18, 1.42, d),
    plant,
    office,
    1 - smooth(10, 22, distToRoad(x, z)),
    padY(x, z) > 0.1 ? 1 : 0
  );

  out.copy(C.grass).lerp(C.grass2, n2 * 0.85);
  const soil = C.soil.clone().lerp(C.soil2, n);
  out.lerp(soil, disturbed);
  if (tailing) out.lerp(C.tail, 0.85);

  // Warna strata batuan identik 360° di seluruh bench lingkaran & dinding tebing pit!
  if (d < 1.32 && (d < 1.03 || h > 0.8)) {
    const relDepth = 12 - h;
    const layer =
      relDepth < 13
        ? C.strataTop.clone().lerp(C.strataMid, smooth(8, 14, relDepth))
        : C.strataMid.clone().lerp(C.strataDeep, smooth(16, 23, relDepth));
    const bandWave = Math.sin(h * 2.35 + n * 2.1 + x * 0.04);
    const jointWave = Math.sin(x * 0.62 + z * 0.58 + n * 3.4);
    if (bandWave > 0.55) layer.lerp(C.vein, (bandWave - 0.55) * 0.65);
    if (jointWave > 0.86) layer.multiplyScalar(0.76);
    const flat = (h <= FLOOR_Y + 0.35 ? C.floor : C.berm).clone().lerp(C.strataDeep, 0.24 + n * 0.18);
    out.copy(flat).lerp(layer, smooth(0.22, 0.65, slope));
  }

  const r = rampInfo(x, z);
  const roadD = Math.min(r.dist, distToRoad(x, z), padY(x, z) > 5.9 ? 0 : 99);
  if (roadD < RAMP_HALF + 0.5) {
    out.copy(C.road).lerp(C.pad, n * 0.4);
    const lane = Math.abs(Math.abs(roadD) - 1.9);
    if (padY(x, z) < 5.9 && lane < 0.75) out.lerp(C.track, 0.48);
  }
}

interface DynamicTerrainRig {
  mesh: THREE.Mesh;
  updateBlastDeformation(rowProg: readonly [number, number, number, number], extraSig?: string): void;
}

/* ═══════════════════════ Cutaway Penampang Bench (sementara, shot pengeboran) ═══════════════════════ */
/** Kotak potongan dunia (uniform shader medan). */
const CUTAWAY = {
  on: { value: 0 },
  min: { value: new THREE.Vector3(0, 0, 0) },
  max: { value: new THREE.Vector3(0, 0, 0) },
};

function buildDynamicTerrainMesh(): DynamicTerrainRig {
  const nx = Math.round((GX1 - GX0) / CELL);
  const nz = Math.round((GZ1 - GZ0) / CELL);
  const geo = new THREE.PlaneGeometry(GX1 - GX0, GZ1 - GZ0, nx, nz);
  geo.rotateX(-Math.PI / 2);
  geo.translate((GX0 + GX1) / 2, 0, (GZ0 + GZ1) / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colArr = new Float32Array(pos.count * 3);
  const tmpColor = new THREE.Color();
  const blastPatchIndices: number[] = [];

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = mineGround(x, z);
    pos.setY(i, h);
    const slope =
      Math.hypot(
        mineGround(x + 1.0, z) - mineGround(x - 1.0, z),
        mineGround(x, z + 1.0) - mineGround(x, z - 1.0)
      ) / 2.0;
    evalTerrainColor(x, z, h, slope, tmpColor);
    colArr[i * 3] = tmpColor.r;
    colArr[i * 3 + 1] = tmpColor.g;
    colArr[i * 3 + 2] = tmpColor.b;

    if (x >= -94 && x <= -34 && z >= -28 && z <= 28) {
      blastPatchIndices.push(i);
    }
  }

  const colAttr = new THREE.BufferAttribute(colArr, 3);
  geo.setAttribute('color', colAttr);
  geo.computeVertexNormals();
  const normAttr = geo.attributes.normal as THREE.BufferAttribute;

  // Simpan snapshot baseline utuh agar scrubbing mundur sebelum blast mengembalikan geometri 100% identik
  const baseY = new Float32Array(blastPatchIndices.length);
  const baseCol = new Float32Array(blastPatchIndices.length * 3);
  const baseNorm = new Float32Array(blastPatchIndices.length * 3);
  blastPatchIndices.forEach((vi, k) => {
    baseY[k] = pos.getY(vi);
    baseCol[k * 3] = colAttr.getX(vi);
    baseCol[k * 3 + 1] = colAttr.getY(vi);
    baseCol[k * 3 + 2] = colAttr.getZ(vi);
    baseNorm[k * 3] = normAttr.getX(vi);
    baseNorm[k * 3 + 1] = normAttr.getY(vi);
    baseNorm[k * 3 + 2] = normAttr.getZ(vi);
  });

  const det = groundDetailTex().clone();
  det.needsUpdate = true;
  det.repeat.set((GX1 - GX0) / 6.5, (GZ1 - GZ0) / 6.5);
  const bmp = groundBump().clone();
  bmp.needsUpdate = true;
  bmp.repeat.set((GX1 - GX0) / 3.2, (GZ1 - GZ0) / 3.2);
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: det,
    bumpMap: bmp,
    bumpScale: 1.45,
    roughness: 0.96,
    metalness: 0.02,
  });
  // Cutaway sementara (potongan penampang bench): fragmen di dalam kotak & di atas lantai pit dibuang
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCutOn = CUTAWAY.on;
    sh.uniforms.uCutMin = CUTAWAY.min;
    sh.uniforms.uCutMax = CUTAWAY.max;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCutW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCutW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCutW;\nuniform float uCutOn;\nuniform vec3 uCutMin;\nuniform vec3 uCutMax;')
      .replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nif (uCutOn > 0.5 && all(greaterThan(vCutW, uCutMin)) && all(lessThan(vCutW, uCutMax))) discard;\n' +
          // mulut hopper crusher (ROM pad) selalu terbuka — sebelumnya tertutup permukaan pad 6 m
          'if (all(greaterThan(vCutW, vec3(202.15, 2.0, -24.05))) && all(lessThan(vCutW, vec3(209.85, 9.0, -16.35)))) discard;'
      );
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'GoldMineTerrain';

  let lastSig = '0,0,0,0';
  const updateBlastDeformation = (rowProg: readonly [number, number, number, number], extraSig = '') => {
    const sig = rowProg.map((v) => v.toFixed(3)).join(',') + '|' + extraSig;
    if (sig === lastSig) return;
    lastSig = sig;

    if (rowProg[0] <= 0 && rowProg[1] <= 0 && rowProg[2] <= 0 && rowProg[3] <= 0) {
      blastPatchIndices.forEach((vi, k) => {
        pos.setY(vi, baseY[k]);
        colAttr.setXYZ(vi, baseCol[k * 3], baseCol[k * 3 + 1], baseCol[k * 3 + 2]);
        normAttr.setXYZ(vi, baseNorm[k * 3], baseNorm[k * 3 + 1], baseNorm[k * 3 + 2]);
      });
    } else {
      const eps = 0.85;
      blastPatchIndices.forEach((vi) => {
        const x = pos.getX(vi);
        const z = pos.getZ(vi);
        const h = mineGroundAt(x, z, rowProg);
        pos.setY(vi, h);

        const hxP = mineGroundAt(x + eps, z, rowProg);
        const hxN = mineGroundAt(x - eps, z, rowProg);
        const hzP = mineGroundAt(x, z + eps, rowProg);
        const hzN = mineGroundAt(x, z - eps, rowProg);
        const dx = (hxP - hxN) / (2 * eps);
        const dz = (hzP - hzN) / (2 * eps);
        const invL = 1 / Math.hypot(dx, 1, dz);
        normAttr.setXYZ(vi, -dx * invL, invL, -dz * invL);

        const slope = Math.hypot(dx, dz);
        evalTerrainColor(x, z, h, slope, tmpColor);
        colAttr.setXYZ(vi, tmpColor.r, tmpColor.g, tmpColor.b);
      });
    }
    pos.needsUpdate = true;
    colAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
  };

  return { mesh, updateBlastDeformation };
}

/* ═══════════════════════ Primary Gyratory Crusher, Conveyor & Plant ═══════════════════════ */
function buildCrusher(M: Mats, g: THREE.Group) {
  box(M.concrete, 14.5, 6.3, 1.4, 191.5, 3.15, -24.2, g);
  box(M.concrete, 14.5, 6.3, 1.4, 220.5, 3.15, -24.2, g);
  box(M.concrete, 1.2, 7.6, 8.2, 198.4, 3.8, -20.5, g);
  box(M.concrete, 1.2, 7.6, 8.2, 213.6, 3.8, -20.5, g);
  box(M.concrete, 15.6, 2.6, 11.5, 206, 1.3, -19.2, g);
  box(M.steelDark, 3.2, 2.0, 3.2, 206, 1.0, -11.2, g);

  const hopMat = new THREE.MeshStandardMaterial({
    map: M.steel.map ?? null,
    color: 0x8d949b,
    roughness: 0.62,
    metalness: 0.3,
    side: THREE.DoubleSide,
  });
  const hop = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 2.2, 3.65, 4, 1, true), hopMat);
  hop.rotation.y = Math.PI / 4;
  hop.position.set(206, 4.2, -20.2);
  hop.castShadow = true;
  hop.receiveShadow = true;
  g.add(hop);

  // Liner baja tahan aus di dinding hopper (pelat berbaut, terang terkena lampu) — bukan lubang hitam kosong
  for (const [yy, rr] of [[2.75, 2.6], [3.55, 3.75], [4.35, 4.85], [5.15, 5.75]] as Array<[number, number]>) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr - 0.32, 0.16, 4, 1, true), M.steel);
    band.rotation.y = Math.PI / 4;
    band.position.set(206, yy, -20.2);
    (band.material as THREE.Material).side = THREE.DoubleSide;
    g.add(band);
  }
  // Mantel (mantle) gyratory: kerucut peremuk yang berputar eksentrik di dalam cekungan (concave)
  const mantle = new THREE.Mesh(
    new THREE.ConeGeometry(1.75, 2.5, 24, 1),
    new THREE.MeshStandardMaterial({ map: M.steel.map ?? null, color: 0x9aa1a8, roughness: 0.45, metalness: 0.45 })
  );
  mantle.position.set(206, 1.75, -20.2);
  mantle.castShadow = true;
  g.add(mantle);
  const mantleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 14), M.steel);
  mantleCap.position.set(206, 3.15, -20.2);
  g.add(mantleCap);
  box(M.steelDark, 7.6, 0.42, 0.62, 206, 4.15, -20.2, g); // lengan spider (baja)
  cyl(M.steel, 0.62, 0.5, 206, 4.5, -20.2, g, 16, 0.45); // tutup spider (baja)
  // Lampu sorot bawah atap crusher (menerangi bagian dalam hopper)
  const lamp = new THREE.PointLight(0xfff0d8, 320, 24, 1.6);
  lamp.position.set(206, 13.2, -20.2);
  lamp.visible = false;
  g.add(lamp);

  // Balok Tire-Stop Bumper Pengganjal Ban Belakang Haul Truck di ROM Pad (z = -24.5, y = 6.41 m)
  for (const sx of [-7.4, 7.4]) {
    box(M.steel, 0.58, 9.0, 0.58, 206 + sx, 10.5, -20.2, g);
    box(M.yellow, 0.76, 1.5, 0.76, 206 + sx, 6.75, -20.2, g);
  }
  box(M.yellow, 15.8, 0.78, 0.82, 206, 15.0, -20.2, g);
  box(M.roofTin, 16.6, 0.24, 9.6, 206, 15.5, -20.2, g);
  return { mantle, mantleCap, lamp };
}

interface ConveyorRig {
  chunks: THREE.InstancedMesh;
  a: THREE.Vector3;
  b: THREE.Vector3;
}
function buildConveyor(M: Mats, g: THREE.Group): ConveyorRig {
  const a = new THREE.Vector3(206, 1.6, -10.5);
  const b = new THREE.Vector3(206, 15.2, 64);
  const L = a.distanceTo(b);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const ang = Math.atan2(b.y - a.y, b.z - a.z);
  const truss = new THREE.Group();
  truss.position.copy(mid);
  truss.rotation.x = -ang;
  g.add(truss);
  box(M.steel, 2.2, 0.5, L, 0, -0.3, 0, truss);
  box(M.belt, 1.4, 0.12, L, 0, 0.0, 0, truss);
  box(M.roofTin, 2.6, 0.08, L, 0, 1.3, 0, truss);
  for (let i = 0; i <= 12; i++) {
    const s = i / 12;
    const p = a.clone().lerp(b, s);
    if (p.y > 3) box(M.steel, 0.35, p.y - 0.4, 0.35, 206, (p.y - 0.4) / 2, p.z, g);
  }
  const chunks = new THREE.InstancedMesh(buildFracturedRockGeo(71, 0.36, 0.28, 0.34, 1), M.ore, 70);
  chunks.castShadow = true;
  chunks.frustumCulled = false; // batu berjalan di conveyor → bounding sphere awal basi
  g.add(chunks);
  return { chunks, a, b };
}

interface PlantRig {
  sag: THREE.Group;
  ball: THREE.Group;
  agitators: THREE.Object3D[];
}
function buildPlant(M: Mats, g: THREE.Group): PlantRig {
  const shed = new THREE.Group();
  shed.position.set(206, 0, 76);
  g.add(shed);
  for (const sx of [-14, 14]) for (const sz of [-10, 10]) box(M.steel, 0.6, 18, 0.6, sx, 9, sz, shed);
  box(M.roofTin, 30, 0.3, 22, 0, 18.2, 0, shed);
  box(M.shedWall, 30, 9, 0.3, 0, 13.5, -10.2, shed);
  box(M.concrete, 26, 1.2, 18, 0, 0.6, 0, shed);

  const sag = new THREE.Group();
  sag.position.set(-6, 7.2, 0);
  shed.add(sag);
  const sagDrum = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 5.5, 28), M.steel);
  sagDrum.rotation.z = Math.PI / 2;
  sagDrum.castShadow = true;
  sag.add(sagDrum);
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(new THREE.BoxGeometry(5.6, 8.15, 0.35), M.steelDark);
    ring.rotation.x = (i / 6) * Math.PI;
    sag.add(ring);
  }
  for (const sx of [-3.4, 3.4]) box(M.concrete, 1.2, 4.6, 3, -6 + sx, 3.5, 0, shed);

  const ball = new THREE.Group();
  ball.position.set(8, 5.2, 0);
  shed.add(ball);
  const ballDrum = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 7.5, 24), M.tankTeal);
  ballDrum.rotation.z = Math.PI / 2;
  ballDrum.castShadow = true;
  ball.add(ballDrum);
  const bring = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.3, 0.3), M.steelDark);
  ball.add(bring);
  box(M.concrete, 1.4, 4, 3, 8 - 4.2, 2.6, 0, shed);
  box(M.concrete, 1.4, 4, 3, 8 + 4.2, 2.6, 0, shed);

  cyl(M.concrete, 13, 3.2, 252, 1.6, 30, g, 40);
  const tw = cyl(M.slurry, 12.4, 0.2, 252, 3.15, 30, g, 40);
  tw.castShadow = false;
  box(M.steel, 26, 0.5, 1.2, 252, 3.8, 30, g);

  const agitators: THREE.Object3D[] = [];
  for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 4; k++) {
      const x = 246 + k * 16;
      const z = 66 + r * 18;
      cyl(M.tankWall, 5.5, 12, x, 6, z, g, 32);
      const top = cyl(M.slurry, 5.3, 0.1, x, 11.6, z, g, 32);
      top.castShadow = false;
      box(M.steel, 11.6, 0.4, 1.4, x, 12.3, z, g);
      box(M.steelDark, 1.4, 1.6, 1.4, x, 13.3, z, g);
      const ag = new THREE.Group();
      ag.position.set(x, 12.5, z);
      g.add(ag);
      box(M.steelDark, 0.25, 0.25, 3.0, 0, 1.6, 0, ag);
      box(M.red, 0.3, 0.3, 2.2, 0, 1.6, 0, ag);
      agitators.push(ag);
      if (k < 3) cyl(M.steelDark, 0.35, 5, x + 8, 9.5, z, g, 10).rotation.z = Math.PI / 2;
    }
  }
  box(M.steel, 64, 0.4, 2.0, 270, 12.3, 75, g);
  box(M.shedWall, 14, 6, 10, 300, 3, 40, g);
  box(M.roofTin, 15, 0.3, 11, 300, 6.2, 40, g);
  box(M.red, 14.2, 1, 0.2, 300, 5, 35, g);
  box(M.shedWall, 22, 4, 12, 125, 2, 34, g);
  box(M.roofTin, 23, 0.3, 13, 125, 4.2, 34, g);
  box(M.shedWall, 16, 7, 18, 140, 3.5, 52, g);
  box(M.roofTin, 17, 0.3, 19, 140, 7.2, 52, g);

  const pipeA = new THREE.Vector3(300, 1.0, 84);
  const pipeB = new THREE.Vector3(345, 1.0, 84);
  const pipe = cyl(
    M.steelDark,
    0.45,
    pipeA.distanceTo(pipeB),
    (pipeA.x + pipeB.x) / 2,
    1.0,
    84,
    g,
    10
  );
  pipe.rotation.z = Math.PI / 2;
  const pond = new THREE.Mesh(new THREE.PlaneGeometry(80, 90), M.tailWater);
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(378, 0.35, 72);
  g.add(pond);
  for (const [w, d, x, z] of [
    [86, 3, 378, 26],
    [86, 3, 378, 118],
    [3, 95, 336, 72],
    [3, 95, 420, 72],
  ] as const) {
    box(M.oreDark, w, 2.2, d, x, 1.1, z, g);
  }
  return { sag, ball, agitators };
}

function rnd(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* ═══════════════════════ Dunia Utama `createGoldMineWorld` ═══════════════════════ */
/** Shared site before the drilling sequence, vehicle simulation and film cues. */
export function buildGoldMineSite(scene: THREE.Scene) {
  const group = new THREE.Group();
  group.name = 'GoldMineSite';
  scene.add(group);
  const M = makeMats();

  // Pencahayaan Golden-Afternoon Konstan & Stabil (Bebas Kedipan/Flash di Semua Sudut Kamera!)
  const hemi = new THREE.HemisphereLight(0xd4e8ff, 0x6b4d34, 0.78);
  hemi.position.set(0, 60, 0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffebd0, 3.35);
  sun.position.set(78, 66, 52);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera;
  sc.left = -105;
  sc.right = 105;
  sc.top = 105;
  sc.bottom = -105;
  sc.near = 2;
  sc.far = 350;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const rim = new THREE.DirectionalLight(0x82b4ff, 0.8);
  rim.position.set(-78, 42, -58);
  scene.add(rim);

  // Medan Tunggal Kontinu (Bench Lingkaran -7.5 m Seragam + Live 3D Blast Deformation)
  const dynTerrain = buildDynamicTerrainMesh();
  const terrainMesh = dynTerrain.mesh;
  group.add(terrainMesh);
  // Cutaway penampang lubang H2 (shot pengeboran) — slot z [−1.2, 2.2] bebas dari rantai DR 01 (z ≤ −1.35)

  // Bidang tanah luar & perbukitan jauh
  const outerMat = new THREE.MeshStandardMaterial({ color: 0x3e6226, roughness: 1 });
  const FAR = 2600;
  for (const [x0, x1, z0, z1] of [
    [-FAR, FAR, -FAR, GZ0],
    [-FAR, FAR, GZ1, FAR],
    [-FAR, GX0, GZ0, GZ1],
    [GX1, FAR, GZ0, GZ1],
  ] as const) {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), outerMat);
    o.rotation.x = -Math.PI / 2;
    o.position.set((x0 + x1) / 2, -0.05, (z0 + z1) / 2);
    o.receiveShadow = true;
    group.add(o);
  }

  const r0 = rnd(7);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + r0() * 0.18;
    const dist = 960 + r0() * 620;
    const R = 280 + r0() * 260;
    const H = 55 + r0() * 85;
    const hg = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const hp = hg.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < hp.count; k++) {
      const y = hp.getY(k);
      hp.setY(k, y * (0.82 + hash2(hp.getX(k) * 5 + i, hp.getZ(k) * 5) * 0.36));
    }
    hg.computeVertexNormals();
    const hill = new THREE.Mesh(hg, M.hill);
    hill.scale.set(R, H, R * (0.7 + r0() * 0.5));
    hill.position.set(130 + Math.cos(a) * dist, -2, Math.sin(a) * dist);
    group.add(hill);
  }

  // Hutan Tropis Berlapis di Luar Bibir Tambang
  const treeN = 1250;
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const cpAttr = crownGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cpAttr.count; i++) {
    const vx = cpAttr.getX(i);
    const vy = cpAttr.getY(i);
    const vz = cpAttr.getZ(i);
    const bump = 0.88 + 0.22 * hash2(vx * 11 + vy * 7, vz * 13);
    cpAttr.setXYZ(i, vx * bump, vy * (0.82 + 0.2 * bump), vz * bump);
  }
  crownGeo.computeVertexNormals();
  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.3, 1, 7);
  const canopyA = new THREE.InstancedMesh(crownGeo, M.leaf, treeN);
  const canopyB = new THREE.InstancedMesh(crownGeo, M.leaf2, treeN);
  const canopyC = new THREE.InstancedMesh(crownGeo, M.leaf3, treeN);
  const trunks = new THREE.InstancedMesh(trunkGeo, M.trunk, treeN);
  canopyA.castShadow = canopyB.castShadow = canopyC.castShadow = true;

  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sv = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const r1 = rnd(19);
  let tnCount = 0;
  for (let tries = 0; tries < 20000 && tnCount < treeN; tries++) {
    const x = -420 + r1() * 1000;
    const z = -380 + r1() * 760;
    const d = pitD(x, z);
    if (d < 1.38) continue;
    if (x > 160 && x < 345 && z > -80 && z < 115) continue;
    if (x > 325 && x < 430 && z > 15 && z < 130) continue;
    if (x > 90 && x < 165 && z > 5 && z < 65) continue;
    if (distToRoad(x, z) < 16 || padY(x, z) > 0 || (x > 135 && x < 190 && Math.abs(z + 43.5) < 15))
      continue;
    if (vnoise(x / 60, z / 60) < 0.3) continue;
    const h = x >= GX0 && x <= GX1 && z >= GZ0 && z <= GZ1 ? mineGround(x, z) : -0.15;
    const s = 2.5 + r1() * 2.7;
    const th = s * (1.15 + r1() * 0.55);
    pv.set(x, h + th * 0.5, z);
    sv.set(0.95, th, 0.95);
    mtx.compose(pv, q.identity(), sv);
    trunks.setMatrixAt(tnCount, mtx);

    q.setFromAxisAngle(upAxis, r1() * 6.28);
    pv.set(x - 0.35 * s * 0.3, h + th + s * 0.42, z + 0.25 * s * 0.3);
    sv.set(s * 1.18, s * 0.76, s * 1.12);
    mtx.compose(pv, q, sv);
    canopyC.setMatrixAt(tnCount, mtx);

    pv.set(x + 0.38 * s * 0.35, h + th + s * 0.65, z - 0.28 * s * 0.35);
    sv.set(s * 0.96, s * 0.72, s * 0.94);
    mtx.compose(pv, q, sv);
    canopyA.setMatrixAt(tnCount, mtx);

    pv.set(x, h + th + s * 0.96, z);
    sv.set(s * 0.78, s * 0.62, s * 0.76);
    mtx.compose(pv, q, sv);
    canopyB.setMatrixAt(tnCount, mtx);
    tnCount++;
  }
  canopyA.count = canopyB.count = canopyC.count = trunks.count = tnCount;
  group.add(canopyC, canopyA, canopyB, trunks);

  // Fasilitas Pengolahan Bijih
  buildCrusher(M, group);
  buildConveyor(M, group);
  buildPlant(M, group);

  // Variasi Geometri Batuan Patahan Non-Uniform (Warna senada palet strata `GoldMineTerrain`)
  const outcropVariants = [
    buildFracturedRockGeo(101, 1.15, 0.82, 1.02, 1),
    buildFracturedRockGeo(202, 0.98, 1.1, 0.86, 1),
    buildFracturedRockGeo(303, 1.28, 0.72, 1.08, 1),
  ];
  const matSlateRock = makeRockVariantMat(0x767a83, 'sl');
  const matOchreRock = makeRockVariantMat(0x94795d, 'oc');
  const matDarkRock = makeRockVariantMat(0x686d76, 'dk');
  const rockMats = [matSlateRock, matOchreRock, matDarkRock];

  // Singkapan Batu Kecil di Dinding Atas Pit (tidak mengganggu pelataran lingkaran d ∈ [0.64, 0.93]!)
  const rTal = rnd(313);
  const talusAxis = new THREE.Vector3(0.35, 0.86, 0.36).normalize();
  for (let v = 0; v < 3; v++) {
    const im = new THREE.InstancedMesh(outcropVariants[v], rockMats[v], 45);
    im.castShadow = true;
    im.receiveShadow = true;
    let cIdx = 0;
    for (let i = 0; i < 45; i++) {
      const ang = rTal() * Math.PI * 2;
      const band = 0.955 + (rTal() - 0.5) * 0.03;
      const tx = Math.cos(ang) * PIT_A * band;
      const tz = Math.sin(ang) * PIT_B * band;
      if (rampInfo(tx, tz).dist < RAMP_HALF + 6) continue;
      const ty = mineGround(tx, tz);
      pv.set(tx, ty + 0.4, tz);
      q.setFromAxisAngle(talusAxis, rTal() * 6.28);
      mtx.compose(pv, q, sv.set(1.0 + rTal() * 1.4, 0.75 + rTal() * 1.1, 0.95 + rTal() * 1.3));
      im.setMatrixAt(cIdx++, mtx);
    }
    im.count = cIdx;
    group.add(im);
  }

  return { group, hemi, sun, rim, terrainMesh };
}

export function createGoldMineWorld(scene: THREE.Scene): World {
  const { group, hemi, sun, rim, terrainMesh } = buildGoldMineSite(scene);

  let skyTex: THREE.Texture | null = null;
  const setTheme = (scn: THREE.Scene, renderer: THREE.WebGLRenderer, _theme: SceneTheme) => {
    const bg = 0xdce6f2;
    renderer.setClearColor(bg);
    if (!skyTex) {
      skyTex = new THREE.TextureLoader().load('/sky/sky_day_4k.jpg');
      skyTex.mapping = THREE.EquirectangularReflectionMapping;
      skyTex.colorSpace = THREE.SRGBColorSpace;
    }
    scn.background = skyTex;
    scn.environment = skyTex;
    scn.backgroundRotation.set(0, 1.35, 0);
    scn.environmentRotation.set(0, 1.35, 0);
    scn.fog = new THREE.Fog(bg, 380, 1900);
  };

  const targetMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.24, 24),
    new THREE.MeshBasicMaterial({ color: 0xff5500 })
  );
  targetMarker.visible = false;
  group.add(targetMarker);

  const dispose = (scn: THREE.Scene) => {
    if (skyTex) {
      if (scn.background === skyTex) scn.background = null;
      if (scn.environment === skyTex) scn.environment = null;
      skyTex.dispose();
    }
    scn.fog = null;
    scn.remove(group, hemi, sun, sun.target, rim);
    const mats = new Set<THREE.Material>();
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const mat of [m.material ?? []].flat()) mats.add(mat);
    });
    mats.forEach((m) => m.dispose());
    sun.shadow.map?.dispose();
  };
  return { group, walkables: [terrainMesh], hemi, sun, rim, targetMarker, setTheme, dispose };
}
