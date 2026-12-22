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
import type { RigmoMapSpec } from './customMap';
import { filmAnimators, type FilmAnimator } from './filmAnimators';
import {
  buildHaulTruck,
  buildExcavator,
  buildPickup,
  EXC,
  type HaulTruckModel,
  type PickupModel,
  type ExcavatorModel,
} from './vehicles/vehicleModels';
import {
  WheeledVehicle,
  ExcavatorVehicle,
  TRUCK_SPEC,
  PICKUP_SPEC,
  EXC_SPEC,
  type Code,
  type Vehicle,
} from './vehicles/vehicleManager';
import {
  WheeledPhysics,
  TrackedPhysics,
  type WheeledSpec,
  type TrackedSpec,
  type GroundQuery,
  type StaticCollider,
} from './vehicles/vehiclePhysics';
import { VehicleRider } from './vehicles/riderAnim';
import { TipPathDriver, JointPathDriver, autoPlaceForTip, solveExcavatorIK, stallJitter, type TipKey, type JointKey } from './vehicles/excavatorIK';
import { StickmanView } from './view';
import { FaceRig } from './face';
import type { Rig } from './rig';
import { createWorldPose } from './worldPose';
import { CAST } from '../studio/cast';
import { Wardrobe } from '../studio/models';
import {
  buildBlastholeDrillRig,
  buildAnfoLoadingTruck,
  buildSeismographStation,
  buildFracturedRockGeo,
  makeRockVariantMat,
} from './vehicles/miningBlastAssets';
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

export const GOLD_MINE_MAP_ID = 'gold_mine';

/* ═══════════════════════ Jadwal 6 Shot Kontinu (Cut HANYA saat Time Shift!) ═══════════════════════ */
export const GM02_T = {
  // SHOT 1 (0.0 .. 22.0 s) — Kontinu: Skala pit melingkar -> EX 03 gagal menggali dinding batu keras utuh -> mundur, DR 01 tiba di bench atas
  shot1Start: 0.0,
  hookScrape0: 4.5,
  hookScrape1: 12.2,
  shot1End: 22.0,

  // SHOT 2 (22.0 .. 46.0 s) — [TIME SHIFT] Pola 20 lubang di bench lingkaran -7.5 m + Ir. Raka inspeksi -> DR 01 mengebor 6.8 m & pindah lubang
  shot2Start: 22.0,
  drillTouch: 24.0,
  drillDeepDone: 32.4,
  drillRetractDone: 34.6,
  drillMoveNext: 34.8,
  cutawayOpen: 26.6,
  cutawayClose: 34.5,
  shot2End: 46.0,

  // SHOT 3 (46.0 .. 68.0 s) — [TIME SHIFT] MMU 04 mengisi peledak + stemming 3D + trunkline -> kru naik LV 12 & seluruh unit evakuasi keluar zona
  shot3Start: 46.0,
  mmuDone: 55.6,
  pickupBoard0: 55.2,
  pickupDepart: 58.2,
  areaCleared: 66.5,
  shot3End: 68.0,

  // SHOT 4 (68.0 .. 94.0 s) — [TIME SHIFT] Area kosong hening -> Detonasi 4 baris sekuensial 3D -> Debu mereda 16 dtk -> Sari inspeksi fragmentasi & oversize
  shot4Start: 68.0,
  blastSignal: 71.1,
  blast0: 71.5, // Row 0 (71.5), Row 1 (71.92), Row 2 (72.34), Row 3 (72.76)
  blastRowDelay: 0.42,
  blastRowsDone: 74.2,
  inspectWalkIn: 84.5,
  shot4End: 94.0,

  // SHOT 5 (94.0 .. 120.0 s) — [TIME SHIFT] EX 03 & HT 09 masuk posisi -> 2 siklus gali penuh & muat bebas kolisi -> HT 09 berangkat naik ramp
  shot5Start: 94.0,
  loadReady: 97.2,
  pass1Start: 97.2,
  pass1Dur: 5.6,
  pass2Start: 102.8,
  pass2Dur: 5.6,
  totalPasses: 2,
  // siklus: serok 0–1.5 · angkat 1.5–2.1 · ayun 2.1–3.4 · tuang 3.4–4.3 · kembali 4.3–5.6
  passDump0: 3.45,
  passDump1: 4.45,
  truckDepart: 107.5,
  shot5End: 125.0,

  // SHOT 6 (120.0 .. 138.0 s) — [TIME SHIFT] HT 09 mundur di ROM Pad & curah penuh 52° ke sunken Crusher -> Seismograf di bibir pit -> Closing
  shot6Start: 125.0,
  // HT 09 muncul di pucuk tanjakan ROM pad → belok kanan → belok kiri (putar) → mundur ke lubang crusher (seperti parkir)
  crusherStop: 139.2,
  crusherDump0: 139.3,
  crusherDumpPeak: 145.2,
  seismoPan: 145.4,
  shot6End: 151.8,

  // Alias kompatibilitas
  s01End: 22.0,
  s03End: 46.0,
  s04End: 46.0,
  s05End: 68.0,
  s06End: 85.0,
  s07End: 94.0,
  s08End: 128.6,
  s09End: 134.0,
  s10End: 138.0,
  excMoveIn0: 94.0,
  excMoveIn1: 97.2,
  loadStart: 97.2,
  passNextDur: 5.6,
};

/**
 * Jendela waktu SIM yang dipangkas dari film: [a, b) → film langsung melompat dari a ke b.
 *   1) ekor shot 1 (cut ke shot 2)  2) jeda hening antara evakuasi & hitung mundur (shot 3–4 satu kamera kontinu).
 * Seluruh angka GM02_T / GM02_CHG / bake tetap dalam detik SIM; film memakai pemetaan ini.
 */
export const GM02_SKIPS: ReadonlyArray<readonly [number, number]> = [
  [13.5, 22.0],
  [37.0, 46.0], // ekor shot 2 (rig merayap ke lubang berikutnya)
  [61.0, 63.5], // tampak atas statis setelah tie-in selesai (kendaraan sudah di luar frame)
  [65.6, 68.6],
  [87.0, 94.0 + 77 / 24], // ekor shot 4 (inspeksi) + awal shot 5 (alat masuk posisi)
  [111.0, 125.0], // ekor shot 5: dipotong mulai frame film 1867 (setelah pemuatan, sebelum truk pergi jauh)
];
export const GM02_CUT1 = GM02_SKIPS[0][0];
export const gm02FilmToSim = (t: number) => {
  let s = t;
  for (const [a, b] of GM02_SKIPS) if (s >= a) s += b - a;
  return s;
};
export const gm02SimToFilm = (s: number) => {
  let off = 0;
  for (const [a, b] of GM02_SKIPS) {
    if (s >= b) off += b - a;
    else if (s > a) return a - off;
  }
  return s - off;
};

export const GM_T = {
  drill0: GM02_T.shot2Start,
  drill1: GM02_T.drillDeepDone,
  rigGone: GM02_T.shot2End,
  blast: GM02_T.blast0,
  load0: GM02_T.loadStart,
  pass1: GM02_T.pass1Dur,
  passFast: GM02_T.pass2Dur,
  pass: GM02_T.pass1Dur,
  passes: GM02_T.totalPasses,
  depart: GM02_T.truckDepart,
  haulCut: GM02_T.shot6Start,
  padStop: GM02_T.crusherStop,
  revEnd: GM02_T.crusherStop,
  dump0: GM02_T.crusherDump0,
  dumpFull: GM02_T.crusherDumpPeak,
  dump1: 131.5,
  bedDown: 134.5,
  mill0: 128.0,
  cil0: 132.0,
  tail0: 135.0,
  end3D: GM02_T.shot6End,
};

export function loadPassWindow(k: number): { t0: number; dur: number } {
  return {
    t0: GM02_T.loadStart + k * GM02_T.pass1Dur,
    dur: GM02_T.pass1Dur,
  };
}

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

const D2R = Math.PI / 180;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

function wrapAngle(a: number) {
  let d = a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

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

/** Progres runtuhan 4 baris blasting `[row0, row1, row2, row3]` pada waktu `t`. */
export function blastRowProgressAt(t: number): [number, number, number, number] {
  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (let r = 0; r < 4; r++) {
    const tDet = GM02_T.blast0 + r * GM02_T.blastRowDelay + 0.12;
    out[r] = smooth(0, 1.45, t - tDet);
  }
  return out;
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
/** Tanda tangan keadaan galian (untuk cache deformasi mesh tanah). */
export function digSig(t = gmDigClock.t): string {
  return GM_DIGS.map((g) => digProg(g, t).toFixed(2)).join(',');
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

/** Waktu tunda permukaan (ms) tiap lubang — pola V: lubang tengah baris depan (free-face) = 0 ms, +17 ms tiap kolom ke samping,
 *  +42 ms tiap baris ke belakang. */
export function holeDelayMs(h: BlastHoleSpec): number {
  return h.row * 42 + Math.abs(h.col - 2) * 17;
}
/** Ledakan ditampilkan slow-motion ×10 (1 ms nyata = 10 ms film). */
export const BLAST_SLOWMO = 10;
export function holeDetTime(h: BlastHoleSpec): number {
  return GM02_T.blast0 + (holeDelayMs(h) * BLAST_SLOWMO) / 1000;
}
export const HOLE_DELAY_MAX = Math.max(...GM02_HOLES.map(holeDelayMs));

/** Jadwal shot 3 (pengisian lubang 2 dalam cutaway + jaringan inisiasi). */
export const GM02_CHG = {
  planTop0: 46.0, // tampak atas: desain pola
  cut0: 48.6, // cutaway lubang 2 dibuka
  primer0: 49.2, // primer (booster + detonator) diturunkan
  primer1: 50.7,
  pump0: 50.9, // emulsi dipompa dari dasar
  pump1: 53.6,
  stem0: 53.8, // stemming dituang
  stem1: 55.3,
  cut1: 56.2, // cutaway ditutup
  tieNet0: 56.6, // tampak atas: jaringan tunda dirangkai
  tieNet1: 60.6,
  wide0: 63.6, // gambaran besar pola terisi
  countdown0: 68.7, // hitung mundur shot 4
};

export const GM02_BENCH = {
  xBack: -81.0,
  xFront: -63.4,
  zMin: -13.5,
  zMax: 13.5,
  topY: BENCH_A_Y,
  toeY: FLOOR_Y,
  muckCenter: { x: -55.0, z: 0.0 },
  oversizePos: { x: -42.4, y: FLOOR_Y, z: 6.4 },
  seismoPos: { x: -30.0, y: 0.0, z: -86.5 },
  seismoRimPos: { x: 116.0, y: 0.0, z: -35.5 },
};

export const GM_POS = {
  pile: { x: GM02_BENCH.muckCenter.x, z: GM02_BENCH.muckCenter.z },
  exc: { x: -39.4, z: -0.5 },
  rigDrill: { x: GM02_HOLES[2].x, z: GM02_HOLES[2].z },
  hopper: new THREE.Vector3(206, 6.1, -20.2),
  crusher: new THREE.Vector3(206, 3.2, -20.2),
  conveyorMid: new THREE.Vector3(206, 8.5, 26),
  sagMill: new THREE.Vector3(200, 7, 76),
  ballMill: new THREE.Vector3(214, 5, 76),
  cil: new THREE.Vector3(270, 12, 75),
  tailing: new THREE.Vector3(375, 0, 70),
};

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

export interface TruckPose {
  x: number;
  y: number;
  z: number;
  heading: number;
  wheel: number;
  tilt: number;
  fill: number;
  suspY: number;
  suspPitch: number;
}

/** Snapshot pose `HT 09` ter-simulasi fisika Playtest untuk keperluan kueri kamera/eksternal. */
let latestBakedHT09: TruckPose[] = [];
const BAKE_HZ = 30;

export function truckPose(t: number): TruckPose {
  if (latestBakedHT09.length === 0) {
    return {
      x: -37.5,
      y: FLOOR_Y,
      z: -7.5,
      heading: 1.22,
      wheel: 0,
      tilt: 0,
      fill: 0,
      suspY: 0,
      suspPitch: 0,
    };
  }
  const f = clamp(t * BAKE_HZ, 0, latestBakedHT09.length - 1);
  const i0 = Math.floor(f);
  const i1 = Math.min(latestBakedHT09.length - 1, i0 + 1);
  const u = f - i0;
  const a = latestBakedHT09[i0];
  const b = latestBakedHT09[i1];
  // Jangan interpolasi melintasi cut pindah lokasi ROM Pad di t = 120.0 s!
  if (Math.hypot(b.x - a.x, b.z - a.z) > 15) return u < 0.5 ? a : b;
  return {
    x: lerp(a.x, b.x, u),
    y: lerp(a.y, b.y, u),
    z: lerp(a.z, b.z, u),
    heading: a.heading + wrapAngle(b.heading - a.heading) * u,
    wheel: lerp(a.wheel, b.wheel, u),
    tilt: lerp(a.tilt, b.tilt, u),
    fill: lerp(a.fill, b.fill, u),
    suspY: lerp(a.suspY, b.suspY, u),
    suspPitch: lerp(a.suspPitch, b.suspPitch, u),
  };
}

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
/** Slot potongan: dari muka tebing (x besar) sampai bidang sumbu lubang H2, lebar z [zA, zB], dasar = lantai pit. */
interface CutawayRig {
  group: THREE.Group;
  setDepth(depth: number): void;
  setOn(on: boolean): void;
}
function buildCutaway(hx: number, hz: number, zA: number, zB: number, collarY: number): CutawayRig {
  const group = new THREE.Group();
  group.name = 'BenchCutaway';
  const xFace = -57.2; // melewati kaki tebing (lantai pit di x > −59)
  const yBot = FLOOR_Y - 0.02;
  CUTAWAY.min.value.set(hx, FLOOR_Y + 0.04, zA);
  CUTAWAY.max.value.set(xFace, 50, zB);
  // strata: soil/oksida coklat di atas → andesit abu kebiruan + urat kuarsa → batuan segar gelap
  const strata = (y: number, c: THREE.Color) => {
    const d = collarY - y;
    if (d < 0.9) c.setRGB(1.05, 0.52, 0.26); // tanah penutup / oksida (merah-oranye)
    else if (d < 2.2) c.setRGB(1.15, 0.9, 0.55); // zona lapuk (krem)
    else if (d < 5.2) c.setRGB(0.5, 0.6, 0.78); // andesit segar (abu kebiruan)
    else c.setRGB(0.3, 0.34, 0.44); // batuan dasar keras (gelap)
    const band = Math.sin(y * 7.3) * 0.03;
    c.offsetHSL(0, 0, band);
  };
  const tex = rockTex().clone();
  tex.needsUpdate = true;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const wallMat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.94, metalness: 0.02, side: THREE.DoubleSide });
  const col = new THREE.Color();
  // dinding berprofil: kolom sepanjang sumbu `along` dengan tepi atas mengikuti permukaan tanah asli
  const profileWall = (pts: Array<[number, number]>, fixed: 'x' | 'z', fv: number) => {
    const pos: number[] = [];
    const uv: number[] = [];
    const cl: number[] = [];
    const idx: number[] = [];
    const ROWS = 36; // subdivisi vertikal agar pita strata tegas
    pts.forEach(([a, top], i) => {
      for (let r = 0; r <= ROWS; r++) {
        const y = yBot + ((top - yBot) * r) / ROWS;
        if (fixed === 'z') pos.push(a, y, fv);
        else pos.push(fv, y, a);
        uv.push(a / 2.5, y / 2.5);
        strata(y, col);
        cl.push(col.r, col.g, col.b);
      }
      if (i > 0) {
        const c0 = (i - 1) * (ROWS + 1);
        const c1 = i * (ROWS + 1);
        for (let r = 0; r < ROWS; r++) idx.push(c0 + r, c0 + r + 1, c1 + r, c0 + r + 1, c1 + r + 1, c1 + r);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, wallMat);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  // dinding samping (z = zA & z = zB) dari bidang lubang sampai lantai pit
  for (const zw of [zA, zB]) {
    const pts: Array<[number, number]> = [];
    for (let x = hx; x <= xFace + 1e-6; x += 0.2) pts.push([x, Math.max(yBot + 0.01, mineGround(x, zw))]);
    profileWall(pts, 'z', zw);
  }
  // dinding penampang di bidang sumbu lubang (x = hx), dengan celah alur lubang bor [hz − r, hz + r]
  const r = 0.19;
  const backPts = (z0: number, z1: number) => {
    const pts: Array<[number, number]> = [];
    const n = Math.max(2, Math.ceil((z1 - z0) / 0.2));
    for (let i = 0; i <= n; i++) {
      const z = z0 + ((z1 - z0) * i) / n;
      pts.push([z, mineGround(hx, z)]);
    }
    return pts;
  };
  profileWall(backPts(zA, hz - r), 'x', hx);
  profileWall(backPts(hz + r, zB), 'x', hx);
  // strip batuan utuh di bawah dasar lubang (naik-turun sesuai kedalaman bor)
  const stripGeo = new THREE.PlaneGeometry(2 * r, 1);
  stripGeo.rotateY(Math.PI / 2);
  stripGeo.translate(0, -0.5, 0);
  const sCol: number[] = [];
  for (let i = 0; i < stripGeo.attributes.position.count; i++) {
    strata(collarY - 4, col);
    sCol.push(col.r, col.g, col.b);
  }
  stripGeo.setAttribute('color', new THREE.Float32BufferAttribute(sCol, 3));
  const strip = new THREE.Mesh(stripGeo, wallMat);
  strip.position.set(hx, collarY, hz);
  group.add(strip);
  // alur setengah silinder lubang bor (dinding gelap, sisi terbuka menghadap slot +x)
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 1, side: THREE.BackSide });
  const grooveGeo = new THREE.CylinderGeometry(r, r, 1, 16, 1, true, Math.PI, Math.PI);
  grooveGeo.translate(0, -0.5, 0);
  const groove = new THREE.Mesh(grooveGeo, grooveMat);
  groove.position.set(hx, collarY, hz);
  group.add(groove);
  // serbuk bor (cuttings) tipis di dasar lubang
  const bottomGeo = new THREE.CircleGeometry(r, 16, Math.PI / 2, Math.PI);
  bottomGeo.rotateX(-Math.PI / 2);
  const bottom = new THREE.Mesh(bottomGeo, new THREE.MeshStandardMaterial({ color: 0x8c7a66, roughness: 1 }));
  bottom.position.set(hx, collarY, hz);
  group.add(bottom);
  // bibir potongan: garis tegas oranye-gelap di tepi atas (pembaca tahu ini penampang)
  const lipMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const lipLine = (pts: THREE.Vector3[]) => {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.035, 5, false);
    group.add(new THREE.Mesh(g, lipMat));
  };
  for (const zw of [zA, zB]) {
    const pts: THREE.Vector3[] = [];
    for (let x = hx; x <= xFace + 1e-6; x += 0.5) pts.push(new THREE.Vector3(x, mineGround(x, zw) + 0.02, zw));
    lipLine(pts);
  }
  lipLine(backPts(zA, zB).map(([z, y]) => new THREE.Vector3(hx + 0.02, y + 0.02, z)));
  // lantai slot (menutup lantai pit yang ikut terbuang di kaki tebing)
  const floorGeo = new THREE.PlaneGeometry(xFace - hx, zB - zA);
  floorGeo.rotateX(-Math.PI / 2);
  const fTex = groundDetailTex().clone();
  fTex.needsUpdate = true;
  fTex.wrapS = fTex.wrapT = THREE.RepeatWrapping;
  fTex.repeat.set((xFace - hx) / 6.5, (zB - zA) / 6.5);
  const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ map: fTex, color: 0x9a8670, roughness: 0.97 }));
  floor.position.set((hx + xFace) / 2, FLOOR_Y + 0.015, (zA + zB) / 2);
  floor.receiveShadow = true;
  group.add(floor);
  group.visible = false;
  // Lampu isi penampang: dinding potongan berada di bayangan tebing → strata & lubang diterangi agar terbaca jelas
  const lamp = new THREE.SpotLight(0xffffff, 140, 34, 0.75, 0.55, 1.4);
  lamp.position.set(xFace + 2.5, collarY + 1.5, (zA + zB) / 2 + 5.5);
  lamp.target.position.set(hx, collarY - 3.6, hz);
  lamp.visible = false;
  group.add(lamp, lamp.target);
  return {
    group,
    setDepth(depth: number) {
      const d = Math.max(0.02, Math.min(6.9, depth));
      groove.scale.y = d;
      bottom.position.y = collarY - d;
      strip.position.y = collarY - d;
      strip.scale.y = Math.max(0.01, collarY - d - yBot);
    },
    setOn(on: boolean) {
      group.visible = on;
      lamp.visible = on;
      CUTAWAY.on.value = on ? 1 : 0;
    },
  };
}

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

function softCloudTex(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  gr.addColorStop(0, 'rgba(224,214,202,0.88)');
  gr.addColorStop(0.45, 'rgba(208,196,182,0.56)');
  gr.addColorStop(0.78, 'rgba(190,178,164,0.20)');
  gr.addColorStop(1, 'rgba(180,168,154,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function rnd(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* ═══════════════════════ Pra-Simulasi 120 Hz Fisika Kendaraan Playtest Asli ═══════════════════════ */
interface WheelSnap {
  len: number;
  steer: number;
  spin: number;
}
interface WheeledSnap {
  pos: [number, number, number];
  quat: [number, number, number, number];
  wheels: WheelSnap[];
  bedTilt: number;
  payload: number;
  speed: number;
  steerVis: number;
}
interface ExcSnap {
  pos: [number, number, number];
  quat: [number, number, number, number];
  swing: number;
  boom: number;
  stick: number;
  bucket: number;
  fill: number;
  distL: number;
  distR: number;
  sticks: [number, number, number, number];
  tip: [number, number, number];
  shud: number;
}
interface DrillSnap {
  pos: [number, number, number];
  quat: [number, number, number, number];
  depth: number;
  rpmAngle: number;
  jack: number;
  trackMeters: number;
  visible: boolean;
}
interface MmuSnap {
  pos: [number, number, number];
  quat: [number, number, number, number];
  wheelMeters: number;
  boomYaw: number;
  boomPitch: number;
  visible: boolean;
}

interface BakedFleetTimeline {
  exc03: ExcSnap[];
  exc02: ExcSnap[];
  ht09: WheeledSnap[];
  ht07: WheeledSnap[];
  ht11: WheeledSnap[];
  ht14: WheeledSnap[];
  lv12: WheeledSnap[];
  dr01: DrillSnap[];
  mmu04: MmuSnap[];
}

const MMU_SPEC: WheeledSpec = {
  name: 'MMU Bulk ANFO 6x4',
  mass: 14500,
  dims: [2.5, 3.3, 7.8],
  com: [0, 1.25, -0.2],
  wheels: [
    { pos: [1.06, 0.72, 2.55], radius: 0.54, width: 0.36, steer: 1, drive: false, handbrake: false },
    { pos: [-1.06, 0.72, 2.55], radius: 0.54, width: 0.36, steer: 1, drive: false, handbrake: false },
    { pos: [1.06, 0.72, -1.55], radius: 0.54, width: 0.36, steer: 0, drive: true, handbrake: true },
    { pos: [-1.06, 0.72, -1.55], radius: 0.54, width: 0.36, steer: 0, drive: true, handbrake: true },
    { pos: [1.06, 0.72, -2.85], radius: 0.54, width: 0.36, steer: 0, drive: true, handbrake: true },
    { pos: [-1.06, 0.72, -2.85], radius: 0.54, width: 0.36, steer: 0, drive: true, handbrake: true },
  ],
  travel: 0.24,
  suspHz: 1.55,
  damping: 0.45,
  engine: { maxTorque: 1450, maxPower: 240000, idleRpm: 750, peakTorqueRpm: 1350, redline: 2300 },
  gears: [4.8, 3.2, 2.1, 1.45, 1.0, 0.78],
  reverse: 4.5,
  finalDrive: 8.2,
  efficiency: 0.86,
  topSpeed: 18,
  brakeTorque: 28000,
  steerMax: 0.58,
  steerSpeedFactor: 0.5,
  mu: 0.82,
  rollingRes: 0.018,
  cdA: 6.5,
  antiRoll: 0.75,
  hull: [
    [1.22, 0.6, 3.8],
    [-1.22, 0.6, 3.8],
    [1.22, 0.6, -3.7],
    [-1.22, 0.6, -3.7],
    [1.22, 3.2, 3.5],
    [-1.22, 3.2, 3.5],
    [1.22, 3.2, -3.4],
    [-1.22, 3.2, -3.4],
  ],
};

const DRILL_TRACK_SPEC: TrackedSpec = {
  ...EXC_SPEC,
  name: 'Rotary Blasthole Drill Rig 45t',
  mass: 45000,
  dims: [3.1, 3.4, 5.2],
  com: [0, 1.1, 0.1],
  gauge: 2.84,
  contactLen: 4.5,
  maxSpeed: 1.45,
};

/** Pengemudi pure-pursuit ke daftar titik jalan `[x, z]` menggunakan tombol keyboard Playtest (`KeyW/S/A/D/Space`). */
function driveWheeledWaypoints(
  veh: WheeledVehicle,
  waypoints: ReadonlyArray<[number, number]>,
  targetSpeed: number,
  outKeys: Set<Code>
): void {
  outKeys.clear();
  const pos = veh.position();
  const head = veh.heading();
  // Pilih titik pandang ±7 m di depan posisi terdekat pada polilin
  let bestIdx = 0;
  let bestD = 1e9;
  for (let i = 0; i < waypoints.length; i++) {
    const d = Math.hypot(waypoints[i][0] - pos.x, waypoints[i][1] - pos.z);
    if (d < bestD) {
      bestD = d;
      bestIdx = i;
    }
  }
  const lookIdx = Math.min(waypoints.length - 1, bestIdx + 1);
  const [tx, tz] = waypoints[lookIdx];
  const distEnd = Math.hypot(
    waypoints[waypoints.length - 1][0] - pos.x,
    waypoints[waypoints.length - 1][1] - pos.z
  );
  if (distEnd < 1.4) {
    outKeys.add('Space');
    return;
  }
  const desiredYaw = Math.atan2(tx - pos.x, tz - pos.z);
  const err = wrapAngle(desiredYaw - head);
  // Konvensi Playtest: KeyA (steer = -1) belok KIRI (menambah heading), KeyD (steer = +1) belok KANAN (mengurangi heading)!
  if (err > 0.05) outKeys.add('KeyA');
  else if (err < -0.05) outKeys.add('KeyD');

  const spd = veh.speed();
  if (spd < targetSpeed * (Math.abs(err) > 0.45 ? 0.65 : 1.0)) {
    outKeys.add('KeyW');
  } else if (spd > targetSpeed + 1.4) {
    outKeys.add('KeyS');
  }
}

/** Polilin dirapatkan tiap ±1 m (untuk pengemudi pure-pursuit). */
function densifyPath(pts: ReadonlyArray<[number, number]>): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az)));
    for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  out.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
  return out;
}

/**
 * Pengemudi pure-pursuit kecepatan tinggi (kemudi analog): titik bidik makin jauh saat makin cepat, kecepatan dibatasi
 * kelengkungan jalur di depan & jarak berhenti. Mengisi `veh.driveCmd`; berhenti + rem tangan di ujung jalur.
 */
function drivePursuit(veh: WheeledVehicle, path: Array<[number, number]>, vmax: number, st: { i: number }, keys: Set<Code>, aLat = 4, decel = 5.5): void {
  keys.clear();
  const p = veh.position();
  const spd = veh.speed();
  let best = st.i;
  let bd = 1e9;
  for (let k = st.i; k < Math.min(path.length, st.i + 60); k++) {
    const d = Math.hypot(path[k][0] - p.x, path[k][1] - p.z);
    if (d < bd) {
      bd = d;
      best = k;
    }
  }
  st.i = best;
  const remain = path.length - 1 - best;
  if (remain < 2 && Math.abs(spd) < 1.2) {
    // berhenti lembut: rem proporsional dulu, rem parkir baru setelah benar-benar diam (tanpa roda terkunci)
    veh.driveCmd = { throttle: 0, brake: clamp(Math.abs(spd) * 0.35, 0.08, 0.4), steer: 0 };
    if (Math.abs(spd) < 0.15) keys.add('Space');
    return;
  }
  const look = Math.min(path.length - 1, best + Math.round(5 + 0.45 * Math.abs(spd)));
  const [tx, tz] = path[look];
  const err = wrapAngle(Math.atan2(tx - p.x, tz - p.z) - veh.heading());
  // kelengkungan ±25 m di depan → batas kecepatan menikung
  const iA = Math.min(path.length - 2, best + 3);
  const iB = Math.min(path.length - 1, best + 28);
  let vT = vmax;
  if (iB > iA + 3) {
    const h0 = Math.atan2(path[iA + 1][0] - path[iA][0], path[iA + 1][1] - path[iA][1]);
    const h1 = Math.atan2(path[iB][0] - path[iB - 1][0], path[iB][1] - path[iB - 1][1]);
    const dth = Math.abs(wrapAngle(h1 - h0));
    if (dth > 0.02) vT = Math.min(vT, Math.sqrt((aLat * (iB - iA)) / dth)); // a_lat ≤ 4 m/s² (truk tambang tinggi → mudah terguling)
  }
  vT = Math.min(vT, Math.sqrt(2 * decel * Math.max(0, remain - 1.5)));
  const steer = clamp(-err * 2.4, -1, 1);
  const dv = vT - spd;
  veh.driveCmd = {
    // gas dibatasi saat pelan agar hidung truk tidak terangkat (roda depan tetap menapak → bisa belok)
    throttle: dv > 0 ? Math.min(clamp(dv * 0.6, 0, 1), clamp(0.3 + Math.abs(spd) * 0.07, 0.3, 1)) : 0,
    brake: dv < -0.6 ? clamp(-dv * 0.12, 0, 0.45) : 0, // modulasi ala ABS: tak pernah rem penuh
    steer,
  };
}

/** Servo sendi hidrolik Excavator menggunakan input joystick ISO Playtest (`KeyI/K/J/L/U/O/N/M`). */
function servoExcavatorArm(
  exc: ExcavatorVehicle,
  target: { swing: number; boom: number; stick: number; bucket: number },
  outKeys: Set<Code>
): void {
  const swErr = wrapAngle(target.swing - exc.swing);
  if (swErr > 0.022) outKeys.add('KeyJ');
  else if (swErr < -0.022) outKeys.add('KeyL');

  const bmErr = target.boom - exc.boom;
  if (bmErr > 0.65) outKeys.add('KeyI');
  else if (bmErr < -0.65) outKeys.add('KeyK');

  const stErr = target.stick - exc.stick;
  if (stErr > 0.8) outKeys.add('KeyO');
  else if (stErr < -0.8) outKeys.add('KeyU');

  const bkErr = target.bucket - exc.bucket;
  if (bkErr > 1.2) outKeys.add('KeyN');
  else if (bkErr < -1.2) outKeys.add('KeyM');
}

const MMU_BOOM_YAW = 1.74;
/** Truk film: mesin "super" — akselerasi brutal & top speed ±33 m/s agar perjalanan angkut tidak bertele-tele (sengaja lucu). */
const FILM_TRUCK_SPEC: WheeledSpec = {
  ...TRUCK_SPEC,
  engine: { ...TRUCK_SPEC.engine, maxTorque: 36000, maxPower: 20_000_000, redline: 2600 },
  gears: [2.6, 1.5, 1.0],
  finalDrive: 9.0,
  topSpeed: 34,
  mu: 1.0,
  brakeTorque: 120000,
};
/** Antrean muat di belakang EX 03: titik muat & 2 titik antre segaris (truk mundur lurus ke titik muat). */
const LOAD_SPOT: [number, number] = [-39.6, -6.9];
/** Shot 6: HT 11 berangkat dari jalan tambang & berhenti antre di tepi ROM pad saat HT 09 mencurah. */
const HT11_GO = 138.4;
const HT11_QUEUE_ROUTE: Array<[number, number]> = [
  [158.0, -44.0],
  [184.0, -43.0],
  [193.5, -44.5],
];
/** Antrean di BELAKANG truk yang sedang dimuat (sisi selatan, jauh dari jalur keluar), hidung menghadap area muat. */
const QUEUE_1: [number, number] = [-42.0, -25.0];
const QUEUE_1_H = Math.atan2(2.0, 13.0);
const QUEUE_2: [number, number] = [-30.0, -39.0];
const QUEUE_2_H = Math.atan2(-12.0, 14.0);
const LOAD_SPOT_H = 1.22;
/** HT 11: maju dari antrean, menikung ke depan titik muat sejajar sumbunya, lalu mundur lurus ke titik muat. */
const axisPt = (d: number): [number, number] => [LOAD_SPOT[0] + d * Math.sin(LOAD_SPOT_H), LOAD_SPOT[1] + d * Math.cos(LOAD_SPOT_H)];
const HT11_SPOT_PATH: Array<[number, number]> = [
  QUEUE_1,
  [-41.6, -19.0],
  [-40.4, -14.0],
  [-38.6, -10.4],
  [-36.4, -7.6],
  axisPt(6),
  axisPt(10),
  axisPt(14),
  axisPt(18),
];
/** Shot 6: pucuk tanjakan ROM pad → kanan (ke utara) → kiri memutar → lurus ke selatan, lalu mundur ke lubang crusher. */
const PAD_R = 11.0;
const PAD_A = Math.PI / 4; // sudut belok kanan
const PAD_X0 = 206.0 - PAD_R - 2 * PAD_R * Math.sin(PAD_A); // awal belok kanan
const HT09_PAD_PATH: Array<[number, number]> = (() => {
  const pts: Array<[number, number]> = [[173.0, -43.3], [PAD_X0, -43.0]];
  // kanan PAD_A: timur → condong ke +z (pusat di (PAD_X0, -43 + R))
  for (let k = 1; k <= 5; k++) {
    const a = (k / 5) * PAD_A;
    pts.push([PAD_X0 + PAD_R * Math.sin(a), -43.0 + PAD_R * (1 - Math.cos(a))]);
  }
  // kiri (90° + PAD_A): berakhir menghadap −z tepat di sumbu lubang x = 206
  const cx = PAD_X0 + 2 * PAD_R * Math.sin(PAD_A);
  const cz = -43.0 + PAD_R - 2 * PAD_R * Math.cos(PAD_A);
  const a0 = Math.PI - PAD_A; // sudut titik awal terhadap pusat kiri
  for (let k = 1; k <= 12; k++) {
    const a = a0 - (k / 12) * (Math.PI - PAD_A);
    pts.push([cx + PAD_R * Math.cos(a), cz + PAD_R * Math.sin(a)]);
  }
  pts.push([206.0, cz - 0.5]);
  return pts;
})();
const PAD_STOP_Z = -26.85;
function bakePlaytestFleet(
  exc03Model: ExcavatorModel,
  exc02Model: ExcavatorModel,
  ht09Model: HaulTruckModel,
  ht07Model: HaulTruckModel,
  lv12Model: PickupModel,
  ht11Model: HaulTruckModel,
  ht14Model: HaulTruckModel
): BakedFleetTimeline {
  let simTime = 0;
  GM_DIGS.length = 0;
  gmDigClock.t = 0;
  let curRows: [number, number, number, number] = [0, 0, 0, 0];

  const liveGround: GroundQuery = {
    heightAt(x: number, z: number) {
      return mineGroundAt(x, z, curRows);
    },
  };

  // Instansiasi kelas fisika Playtest asli!
  const exc03 = new ExcavatorVehicle(
    'exc03',
    'Excavator EX-03',
    exc03Model,
    -45.2,
    -0.8,
    -Math.PI / 2,
    liveGround
  );
  exc03.boom = 28;
  exc03.stick = -86;
  exc03.bucket = -20;
  exc03.maxDigPenetration = (wx: number, wz: number) => {
    // Sebelum ledakan (t < 72 s), seluruh dinding bench adalah batuan andesit-kuarsa padat utuh -> STALL di 0.05 m!
    if (simTime < GM02_T.blast0 + 1.2) return -0.03; // gigi ditahan 3 cm DI LUAR muka batuan (getaran tak menembus)
    // Sesudah ledakan, area muckpile terfragmentasi memiliki penetrasi gali alami 1.15 m
    if (wx >= -77 && wx <= -41 && Math.abs(wz) <= 16) return 1.15;
    return 0.08;
  };

  const exc02 = new ExcavatorVehicle(
    'exc02',
    'Excavator EX-02',
    exc02Model,
    20.5,
    21.5,
    1.15,
    liveGround
  );
  exc02.maxDigPenetration = () => 1.0;

  const ht09 = new WheeledVehicle(
    'ht09',
    'truck',
    'Haul Truck HT-09',
    ht09Model,
    FILM_TRUCK_SPEC,
    20.0,
    -34.0,
    -Math.PI * 0.72,
    liveGround,
    3.2,
    17
  );
  const ht07 = new WheeledVehicle(
    'ht07',
    'truck',
    'Haul Truck HT-07',
    ht07Model,
    TRUCK_SPEC,
    23.0,
    14.2,
    0.42,
    liveGround,
    3.2,
    17
  );
  ht07.phys.setPayload(16000);
  const ht11 = new WheeledVehicle('ht11', 'truck', 'Haul Truck HT-11', ht11Model, FILM_TRUCK_SPEC, 96.0, -72.0, 0, liveGround, 3.2, 17);
  const ht14 = new WheeledVehicle('ht14', 'truck', 'Haul Truck HT-14', ht14Model, FILM_TRUCK_SPEC, 104.0, -72.0, 0, liveGround, 3.2, 17);

  const lv12 = new WheeledVehicle(
    'lv12',
    'pickup',
    'Pickup LV-12',
    lv12Model,
    PICKUP_SPEC,
    -75.5,
    -22.5,
    2.58,
    liveGround,
    1.5,
    7.5
  );

  const holeH2 = GM02_HOLES[2]; // Row 0, Col 2 (x ≈ -66.7, z ≈ -0.9, y = -7.5)
  const holeH3 = GM02_HOLES[3]; // Row 0, Col 3 (x ≈ -66.5, z ≈ +4.1, y = -7.5)
  // Posisikan DR 01 di tengah aman pelataran lingkaran (-7.5 m, d = 0.80) menghadap selatan menuju area kerja!
  const drPhys = new TrackedPhysics(DRILL_TRACK_SPEC, -69.5, 31.0, Math.PI + 0.34, liveGround);
  const mmuPhys = new WheeledPhysics(MMU_SPEC, 134.0, 22.0, -Math.PI / 2, liveGround);

  const allPlaytestVehicles: Vehicle[] = [exc03, exc02, ht09, ht07, lv12, ht11, ht14];
  const colliders = GM_COLLIDERS as unknown as StaticCollider[];

  const out: BakedFleetTimeline = {
    exc03: [],
    exc02: [],
    ht09: [],
    ht07: [],
    ht11: [],
    ht14: [],
    lv12: [],
    dr01: [],
    mmu04: [],
  };
  const bakedTruckPoses: TruckPose[] = [];

  const kExc03 = new Set<Code>();
  const kExc02 = new Set<Code>();
  const kHt09 = new Set<Code>();
  const kHt11 = new Set<Code>();
  const kHt14 = new Set<Code>();
  const kLv12 = new Set<Code>();

  const EVAC_BENCH_WAYPOINTS: Array<[number, number]> = [
    [-70.5, -24.5],
    [-64.2, -36.5],
    [-51.5, -50.2],
    [-31.0, -62.2],
    [-2.0, -67.8],
    [27.5, -63.0],
    [48.0, -54.0],
    [66.0, -54.0],
    [112.0, -55.0],
  ];

  const HT09_DEPART_WAYPOINTS: Array<[number, number]> = [
    [-24.0, -14.5],
    [-9.5, -29.5],
    [12.0, -41.5],
    [46.0, -54.0],
    [66.0, -54.0],
    [118.0, -55.0],
    [142.0, -52.0],
    [158.0, -44.0],
    [186.0, -43.0],
  ];

  /* ── SHOT 1: path ujung gigi bucket EX 03 (IK otomatis) — muka tebing bench: kaki x ≈ −59.2 (y −15.3) → bibir x ≈ −63.4 (y −7.5) ── */
  // muka tebing (x) pada ketinggian y — dicari langsung dari permukaan tanah (bisection)
  const faceX = (y: number, z = -0.8) => {
    let a = -57.5;
    let b = -64.5;
    for (let i = 0; i < 30; i++) {
      const m = (a + b) / 2;
      if (mineGround(m, z) < y) a = m;
      else b = m;
    }
    return (a + b) / 2;
  };
  const inWall = 0.45; // target 0.45 m DI DALAM batuan → hidrolik menekan, tertahan (stall) & bergetar
  const fz = -0.8;
  // Arah gigi −95° → MULUT BUCKET MENGHADAP BAWAH, gigi = titik paling ujung, menekan muka tebing.
  // Semua sendi (swing/boom/stick/bucket) + jarak rantai dihitung otomatis oleh IK agar tetap di dalam ROM.
  const TEETH = -95;
  const tipKeys: TipKey[] = [
    { at: 0.0, p: [faceX(-12.4) - inWall, -12.4, fz], teeth: TEETH },
    { at: 2.6, p: [faceX(-12.2) - inWall, -12.2, fz + 0.15], teeth: TEETH },
    // tarik sedikit, angkat ke lapisan atas muka tebing
    { at: 3.5, p: [faceX(-10.4) + 1.1, -10.2, fz + 0.3], teeth: TEETH + 10 },
    { at: 4.4, p: [faceX(-10.6) - inWall, -10.6, fz + 0.3], teeth: TEETH },
    // garuk turun menyusuri muka tebing — gigi tetap tertahan di permukaan
    { at: 6.6, p: [faceX(-11.4) - inWall, -11.4, fz + 0.3], teeth: TEETH - 10 },
    { at: 8.4, p: [faceX(-13.2) - inWall, -13.2, fz + 0.2], teeth: TEETH - 15 },
    // lepaskan, coba sekali lagi di kaki tebing
    { at: 9.3, p: [faceX(-14.2) + 1.4, -14.0, fz - 0.4], teeth: TEETH + 5 },
    { at: 10.3, p: [faceX(-14.8) - inWall, -14.8, fz - 0.4], teeth: TEETH - 10 },
    { at: 12.0, p: [faceX(-14.6) - inWall, -14.6, fz - 0.4], teeth: TEETH - 10 },
  ];
  const shot1Tip = new TipPathDriver(tipKeys, { ground: liveGround });
  const SHOT1_GIVEUP = 12.4;
  let loadTip: JointPathDriver | null = null;
  let loadTip2: JointPathDriver | null = null;
  let loadTip2b: JointPathDriver | null = null;
  const HT09_PATH = densifyPath([LOAD_SPOT, ...HT09_DEPART_WAYPOINTS]);
  const ht09Pursuit = { i: 0 };
  const HT11_PATH = densifyPath([[142.0, -52.0], ...HT11_QUEUE_ROUTE]);
  const ht11Pursuit = { i: 0 };
  const HT11_SPOT = densifyPath(HT11_SPOT_PATH);
  const ht11SpotSt = { i: 0, rev: false, parked: false };
  const HT14_UP = densifyPath([QUEUE_2, [-37.0, -31.0], QUEUE_1]);
  const ht14UpSt = { i: 0 };
  const HT09_PAD = densifyPath(HT09_PAD_PATH);
  const ht09PadSt = { i: 0, rev: false, parked: false };
  const LOAD2_T0 = GM02_T.truckDepart + 5.5;
  // mulai LANGSUNG di depan tebing dengan gigi sudah menempel (hook detik 0) — jarak alat dihitung otomatis oleh IK
  {
    const k0 = tipKeys[0];
    const onFace = new THREE.Vector3(k0.p[0] + inWall, k0.p[1], k0.p[2]);
    const head = -Math.PI / 2;
    autoPlaceForTip(exc03.model, onFace, head, -50.4, fz, (x, z) => {
      exc03.phys.place(x, z, head, liveGround);
      exc03.sync();
    }, { teeth: TEETH });
    const drv = new TipPathDriver([{ at: 0, p: [onFace.x, onFace.y, onFace.z], teeth: TEETH }], { autoTravel: false, ground: liveGround });
    drv.update(exc03, 0);
    const a = exc03.armTarget!;
    exc03.swing = a.swing;
    exc03.boom = a.boom;
    exc03.stick = a.stick;
    exc03.bucket = a.bucket;
    exc03.armTarget = null;
    exc03.driveCmd = null;
    exc03.sync();
  }

  const TOTAL_T = GM02_T.shot6End + 1.0; // 139.0 s
  const FPS = 60;
  const SUB_DT = 1 / 120; // VehicleManager memanggil v.step(frameDt / SUBSTEPS) = (1/60) / 2 = 1/120!
  const TOTAL_FRAMES = Math.round(TOTAL_T * FPS);

  let placedShot2 = false;
  let placedShot3 = false;
  let placedShot4 = false;
  let placedShot5 = false;
  let placedShot6 = false;
  let mmuWheelMeters = 0;
  let drRpmAngle = 0;
  const tipCheck = new THREE.Vector3();

  for (let frame = 0; frame <= TOTAL_FRAMES; frame++) {
    simTime = frame / FPS;
    gmDigClock.t = simTime;
    curRows = blastRowProgressAt(simTime);

    /* ── TIME-SHIFT PLACEMENTS (HANYA terjadi tepat pada batas cut pindah waktu!) ── */
    if (!placedShot2 && simTime >= GM02_T.shot2Start) {
      placedShot2 = true;
      // Posisikan DR 01 menghadap utara (+Z, heading = 0) sehingga collarLocal (z = +2.85) tepat di atas Hole (row=0, col=2)!
      const headingDrill = Math.atan2(holeH3.x - holeH2.x, holeH3.z - holeH2.z);
      const rx = holeH2.x - Math.sin(headingDrill) * 2.85;
      const rz = holeH2.z - Math.cos(headingDrill) * 2.85;
      drPhys.place(rx, rz, headingDrill, liveGround);
      // EX 03 sudah mundur ke area parkir lantai pit
      exc03.phys.place(-24.0, -18.0, Math.PI * 0.7, liveGround);
    }

    if (!placedShot3 && simTime >= GM02_T.shot3Start) {
      placedShot3 = true;
      // DR 01 sudah selesai mengebor seluruh 20 lubang & parkir aman di luar pit; MMU 04 & LV 12 sejajar jalur busur bench -7.5 m
      drPhys.place(128.0, 18.0, -Math.PI / 2, liveGround);
      mmuPhys.place(-72.2, -3.0, Math.PI, liveGround); // parkir di samping lubang 2 (buritan ke utara, lengan ke timur)
      lv12.phys.place(-72.8, -23.0, 2.66, liveGround);
      exc03.phys.place(16.0, -28.0, Math.PI * 0.75, liveGround);
      exc02.phys.place(26.0, -34.0, Math.PI * 0.72, liveGround);
      ht07.phys.place(152.0, -44.0, Math.PI / 2, liveGround);
    }

    if (!placedShot4 && simTime >= GM02_T.shot4Start) {
      placedShot4 = true;
      // Seluruh armada sudah berada di luar zona eksklusi ledakan!
      mmuPhys.place(124.0, -54.0, Math.PI / 2, liveGround);
      lv12.phys.place(112.0, -55.0, Math.PI / 2, liveGround);
    }

    if (!placedShot5 && simTime >= GM02_T.shot5Start) {
      placedShot5 = true;
      // EX 03 & HT 09 bergerak masuk ke kaki muckpile baru!
      exc03.phys.place(-37.2, -1.6, -Math.PI / 2, liveGround);
      exc03.swing = 0;
      exc03.boom = 28;
      exc03.stick = -86;
      exc03.bucket = -20;
      exc03.fill = 0;

      // HT 09 masuk mundur dalam kondisi bak kosong (0 kg -> diisi penuh oleh 2 siklus bucket!) ke titik muat (-39.6, -7.4)
      ht09.phys.place(-33.4, -4.7, 1.22, liveGround);
      ht09.phys.setPayload(0);
      ht09.bedTilt = 0;
      // 2 truk kosong antre segaris di belakang titik muat
      ht11.phys.place(QUEUE_1[0], QUEUE_1[1], QUEUE_1_H, liveGround);
      ht11.phys.setPayload(0);
      ht14.phys.place(QUEUE_2[0], QUEUE_2[1], QUEUE_2_H, liveGround);
      ht14.phys.setPayload(0);
    }

    if (!placedShot6 && simTime >= GM02_T.shot6Start) {
      placedShot6 = true;
      // Time-shift ke ROM Pad (y = +6.0 m): HT 09 mundur menuju tire-stop bumper (z = -24.5) di depan sunken Primary Crusher
      ht09.phys.place(HT09_PAD_PATH[0][0], HT09_PAD_PATH[0][1], Math.PI / 2, liveGround);
      ht09.phys.body.vel.set(9.0, 0, 0); // sedang melaju menanjak saat muncul di pucuk
      ht09.phys.setPayload(34500);
      ht09.bedTilt = 0;
      // HT 07 parkir jauh (tidak dipakai di shot 6)
      ht07.phys.place(96.0, -80.0, 0, liveGround);
      // HT 11 (sudah dimuat penuh selama time-shift) di jalan tambang, segera menyusul ke ROM pad & antre
      ht11.phys.place(142.0, -52.0, Math.atan2(16, 8), liveGround);
      ht11.phys.setPayload(33500);
      ht11.bedTilt = 0;
    }

    /* ── 1) AUTOPILOT PLAYTEST `EX 03` (`ExcavatorVehicle`) ── */
    kExc03.clear();
    exc03.armTarget = null;
    exc03.driveCmd = null;
    if (simTime < GM02_T.shot1End) {
      if (simTime < SHOT1_GIVEUP) {
        // HOOK: path ujung gigi bucket (IK otomatis) — gigi ditekan ke muka batuan utuh, tertahan & bergetar
        shot1Tip.update(exc03, simTime);
      } else {
        // Menyerah: lipat lengan ke postur bawa lalu mundur menjauhi tebing (memberi ruang rig bor)
        exc03.armTarget = { swing: 0, boom: 36, stick: -106, bucket: -15 };
        const back = simTime > SHOT1_GIVEUP + 0.9 && exc03.position().x < -38.5;
        exc03.driveCmd = { throttle: back ? -1 : 0, steer: back && simTime > SHOT1_GIVEUP + 3.5 ? 0.35 : 0 };
      }
    } else if (simTime >= GM02_T.shot5Start && simTime < GM02_T.shot6Start) {
      if (simTime < GM02_T.loadReady) {
        // Merayap maju ke kaki muckpile hasil blasting (-41.4, -0.5) dengan postur /\ siap gali
        if (exc03.position().x > -41.4) kExc03.add('KeyW');
        const hErr = wrapAngle(-Math.PI / 2 - exc03.heading());
        if (hErr > 0.03) kExc03.add('KeyA');
        else if (hErr < -0.03) kExc03.add('KeyD');
        servoExcavatorArm(exc03, { swing: 0, boom: 26, stick: -74, bucket: -110 }, kExc03);
      } else {
        // 2 siklus muat: PATH UJUNG GIGI BUCKET (IK otomatis) — gali muckpile → angkat → ayun ke bak HT 09 → curah → kembali
        // Laju hidrolik film (lebih cepat dari spesifikasi agar siklus terasa "mantap")
        exc03.swingRate = 1.15;
        exc03.boomRate = 44;
        exc03.stickRate = 56;
        exc03.bucketRate = 110;
        const ep = exc03.position();
        const hd = exc03.heading();
        const fx = Math.sin(hd);
        const fz = Math.cos(hd);
        const _ikP = new THREE.Vector3();
        const ikJ = (p: [number, number, number], teeth: number) => {
          const r = solveExcavatorIK(exc03.model, _ikP.set(p[0], p[1], p[2]), { teeth, allowTravel: false });
          return { swing: r.swing, boom: r.boom, stick: r.stick, bucket: r.bucket };
        };
        /** Satu siklus: serok → angkat (bucket tetap menghadap atas) → ayun ke bak → tuang → kembali siap. */
        const cycleKeys = (t0: number, lat: number, bedTruck: WheeledVehicle, last: boolean, carve = true): JointKey[] => {
          const d = (dist: number, dy: number): [number, number, number] => {
            const x = ep.x + fx * dist - fz * lat;
            const z = ep.z + fz * dist + fx * lat;
            return [x, liveGround.heightAt(x, z) + dy, z];
          };
          // posisi bak truk yang sedang dimuat (sudah parkir saat key ayun dipakai)
          bedTruck.model.root.updateMatrixWorld(true);
          const bed = new THREE.Vector3(0, 3.3, -1.6).applyMatrix4(bedTruck.model.root.matrixWorld);
          const overBed = (dy: number): [number, number, number] => [bed.x, bed.y + dy, bed.z];
          if (carve) GM_DIGS.push({ ax: d(9.6, 0)[0], az: d(9.6, 0)[2], bx: d(6.4, 0)[0], bz: d(6.4, 0)[2], depth: 0.4, hw: 1.05, t0: t0 + 0.5, t1: t0 + 1.45 });
          // siap: boom tinggi, arm terjulur hampir di atas, bucket terbuka menghadap bawah
          const ready = { swing: 0, boom: 42, stick: -58, bucket: -140 };
          // Sudut mulut bucket terhadap horizontal ≈ −boom − stick + bucket (derajat; + = menghadap atas).
          const faceUp = (j: { swing: number; boom: number; stick: number; bucket: number }, deg: number) => ({ ...j, bucket: Math.min(5, deg + j.boom + j.stick) });
          // angkat & ayun dengan lengan terlipat → bucket bisa ditekuk penuh, mulut ±65° menghadap atas (tanah tak tumpah)
          const carry = faceUp({ swing: 0, boom: 58, stick: -120, bucket: 0 }, 65);
          const reach = ikJ(overBed(2.4), -190); // posisi tuang di atas bak
          const over = faceUp({ swing: reach.swing, boom: 58, stick: -120, bucket: 0 }, 65); // sudah di atas truk, masih terlipat
          const dump = { ...reach, bucket: -150 }; // arm dijulurkan sambil bucket dibuka: muatan tercurah ke bak
          const keys: JointKey[] = [
            { at: t0, j: ready },
            { at: t0 + 0.55, j: ikJ(d(9.4, -0.75), -105) }, // boom turun, gigi menancap
            { at: t0 + 1.45, j: faceUp(ikJ(d(6.3, -0.2), -215), 60) }, // serok: arm ditarik + bucket ditekuk sampai menghadap atas
            { at: t0 + 2.1, j: carry },
            { at: t0 + 3.35, j: over },
            { at: t0 + 3.9, j: dump },
            { at: t0 + 4.3, j: dump },
          ];
          if (last) keys.push({ at: t0 + 5.4, j: ready }); // kembali siaga: tinggi, bucket terbuka
          return keys;
        };
        if (!loadTip) {
          const keys: JointKey[] = [];
          for (let c = 0; c < GM02_T.totalPasses; c++) {
            keys.push(...cycleKeys(GM02_T.loadStart + c * GM02_T.pass1Dur, c === 0 ? 0 : 1.2, ht09, c === GM02_T.totalPasses - 1));
          }
          loadTip = new JointPathDriver(keys);
        }
        if (simTime < LOAD2_T0) loadTip.update(exc03, simTime);
        else if (simTime >= LOAD2_T0) {
          // siklus pertama untuk truk kedua: menyerok selagi HT 11 memposisikan diri, bucket penuh DITAHAN terangkat,
          // baru ayun & tuang setelah truk berhenti di titik muat
          if (!loadTip2) loadTip2 = new JointPathDriver(cycleKeys(LOAD2_T0, -1.2, ht11, true).slice(0, 4));
          if (!loadTip2b && ht11SpotSt.parked && simTime > loadTip2.t1) {
            const k = cycleKeys(simTime - 2.1, -1.2, ht11, true, false).slice(3);
            loadTip2b = new JointPathDriver(k);
          }
          (loadTip2b ?? loadTip2).update(exc03, simTime);
        }
      }
    }

    /* ── 2) AUTOPILOT PLAYTEST `EX 02` (Latar Timur Pit pada Shot 1 & Shot 6) ── */
    kExc02.clear();
    if (simTime < GM02_T.shot2Start || simTime >= GM02_T.shot6Start) {
      const cyc = simTime % 9.0;
      if (cyc < 2.5) servoExcavatorArm(exc02, { swing: 0, boom: 8, stick: -76, bucket: -120 }, kExc02);
      else if (cyc < 5.0) servoExcavatorArm(exc02, { swing: -1.35, boom: 52, stick: -60, bucket: -10 }, kExc02);
      else if (cyc < 6.6) servoExcavatorArm(exc02, { swing: -1.35, boom: 52, stick: -58, bucket: -160 }, kExc02);
      else servoExcavatorArm(exc02, { swing: 0, boom: 48, stick: -54, bucket: -90 }, kExc02);
    }

    /* ── 3) AUTOPILOT PLAYTEST `HT 09` (`WheeledVehicle` 40 t) ── */
    let ht09Keys: Set<Code> | null = null;
    if (simTime >= GM02_T.shot5Start && simTime < GM02_T.loadReady) {
      // Mundur presisi dengan gigi mundur `R` Playtest ke titik muat (-39.6, -7.4)
      kHt09.clear();
      const distSpot = Math.hypot(ht09.position().x - LOAD_SPOT[0], ht09.position().z - LOAD_SPOT[1]);
      if (distSpot > 0.45 && ht09.position().x > LOAD_SPOT[0]) {
        kHt09.add('KeyS');
      } else {
        kHt09.add('Space');
      }
      ht09Keys = kHt09;
    } else if (simTime >= GM02_T.truckDepart && simTime < GM02_T.shot6Start) {
      // Berangkat penuh muatan dengan kemudi roda depan & perpindahan gigi otomatis menuju Haul Ramp!
      drivePursuit(ht09, HT09_PATH, 30, ht09Pursuit, kHt09); // mesin super: tancap gas menanjak ramp
      ht09Keys = kHt09;
    } else if (simTime >= GM02_T.shot6Start) {
      // ROM Pad (y = +6 m): manuver parkir maju (kanan → kiri) lalu mundur lurus ke bibir lubang crusher, rem, angkat bak 52°
      if (!ht09PadSt.rev) {
        drivePursuit(ht09, HT09_PAD, 13, ht09PadSt, kHt09, 3.2, 2.3);
        if (ht09PadSt.i >= HT09_PAD.length - 3 && Math.abs(ht09.speed()) < 0.35) ht09PadSt.rev = true;
      } else {
        kHt09.clear();
        const p = ht09.position();
        const dRem = PAD_STOP_Z - p.z;
        if (!ht09PadSt.parked && dRem > 0.12) {
          // mundur sambil menjaga sumbu x = 206 (kemudi dibalik saat mundur); profil perlambatan halus ±1.1 m/s²
          const latErr = p.x - 206.0;
          const hErr = wrapAngle(ht09.heading() - Math.PI);
          const vRev = Math.min(7.0, 0.3 + Math.sqrt(2 * 1.45 * Math.max(0, dRem)));
          const vNow = -ht09.speed();
          const over = vNow - vRev;
          // di gigi mundur: brake = gas mundur, throttle = rem (proporsional, lembut)
          ht09.driveCmd = {
            throttle: over > 0.15 ? clamp(over * 0.4, 0.05, 0.55) : 0,
            brake: over < 0 ? clamp(-over * 0.9, 0.15, 1) : 0,
            steer: clamp(-(hErr * 2.2 + latErr * 0.35), -1, 1),
          };
        } else if (!ht09PadSt.parked && Math.abs(ht09.speed()) > 0.12) {
          ht09.driveCmd = { throttle: Math.abs(ht09.speed()) > 0.6 ? 0.45 : 0.09, brake: 0, steer: 0 }; // gigi mundur: throttle = rem proporsional (di bawah ambang pindah gigi saat pelan)
        } else {
          ht09PadSt.parked = true;
          ht09.driveCmd = null;
          kHt09.add('Space');
          if (simTime >= GM02_T.crusherDump0 && simTime < GM02_T.crusherDump0 + 6.9) kHt09.add('KeyB');
          else if (simTime >= GM02_T.crusherDump0 + 6.9) kHt09.add('KeyN');
        }
      }
      ht09Keys = kHt09;
    }

    if (!(simTime >= GM02_T.truckDepart)) ht09.driveCmd = null;
    /* ── 4) AUTOPILOT HT 07 (latar shot 1 saja) + ANTREAN HT 11 / HT 14 ── */
    const ht07Keys: Set<Code> | null = null;
    /** Mundur ke titik (tx,tz) sepanjang sumbu heading hT dengan koreksi kemudi + perlambatan halus. true = sudah berhenti. */
    const reverseAlign = (v: WheeledVehicle, keys: Set<Code>, tx: number, tz: number, hT: number, vMax: number): boolean => {
      keys.clear();
      const p = v.position();
      const fxT = Math.sin(hT);
      const fzT = Math.cos(hT);
      const dRem = (p.x - tx) * fxT + (p.z - tz) * fzT; // >0: masih di depan titik
      if (dRem < 0.12) {
        v.driveCmd = null;
        keys.add('Space');
        return true;
      }
      // rute maju sudah berakhir lurus di sumbu titik muat → mundur hampir lurus, koreksi heading kecil, perlambatan halus
      const hErr = wrapAngle(v.heading() - hT);
      const vRev = Math.min(vMax, 0.35 + Math.sqrt(2 * 1.1 * dRem));
      const over = -v.speed() - vRev;
      v.driveCmd = {
        throttle: over > 0.15 ? clamp(over * 0.4, 0.05, 0.55) : 0,
        brake: over < 0 ? clamp(-over * 0.9, 0.15, 1) : 0,
        steer: clamp(-hErr * 0.8, -0.3, 0.3),
      };
      return false;
    };
    let ht11Keys: Set<Code> | null = null;
    let ht14Keys: Set<Code> | null = null;
    if (simTime >= GM02_T.shot5Start && simTime < GM02_T.shot6Start) {
      // HT 11: maju dari antrean → menikung sejajar sumbu titik muat → mundur lurus ke titik muat
      if (simTime < GM02_T.truckDepart + 0.3) {
        kHt11.clear();
        kHt11.add('Space');
        ht11.driveCmd = null;
      } else if (!ht11SpotSt.rev) {
        drivePursuit(ht11, HT11_SPOT, 8, ht11SpotSt, kHt11, 2.4);
        if (ht11SpotSt.i >= HT11_SPOT.length - 3 && Math.abs(ht11.speed()) < 0.5) ht11SpotSt.rev = true;
      } else if (!ht11SpotSt.parked) ht11SpotSt.parked = reverseAlign(ht11, kHt11, LOAD_SPOT[0], LOAD_SPOT[1], LOAD_SPOT_H, 5.0);
      else {
        kHt11.clear();
        kHt11.add('Space');
        ht11.driveCmd = null;
      }
      ht11Keys = kHt11;
      // HT 14: maju mengisi posisi antre pertama
      if (simTime < GM02_T.truckDepart + 2.4) {
        kHt14.clear();
        kHt14.add('Space');
        ht14.driveCmd = null;
      } else drivePursuit(ht14, HT14_UP, 6, ht14UpSt, kHt14);
      ht14Keys = kHt14;
    } else if (simTime >= GM02_T.shot6Start) {
      if (simTime < HT11_GO) {
        kHt11.clear();
        kHt11.add('Space');
        ht11.driveCmd = null;
      } else drivePursuit(ht11, HT11_PATH, 22, ht11Pursuit, kHt11);
      ht14.driveCmd = null;
      ht11Keys = kHt11;
    }

    /* ── 5) AUTOPILOT PLAYTEST `Pickup LV 12` (`WheeledVehicle` 4WD Evakuasi Kru di Bench Lingkaran -7.5 m) ── */
    let lv12Keys: Set<Code> | null = null;
    if (simTime >= GM02_T.pickupDepart && simTime < GM02_T.shot4Start) {
      driveWheeledWaypoints(lv12, EVAC_BENCH_WAYPOINTS, 11.2, kLv12);
      lv12Keys = kLv12;
    }

    /* ── STEP SELURUH KENDARAAN PLAYTEST (120 Hz Substeps) ── */
    exc03.step(SUB_DT, kExc03.size ? kExc03 : null, liveGround, colliders, allPlaytestVehicles);
    exc02.step(SUB_DT, kExc02.size ? kExc02 : null, liveGround, colliders, allPlaytestVehicles);
    ht09.step(SUB_DT, ht09Keys, liveGround, colliders);
    ht07.step(SUB_DT, ht07Keys, liveGround, colliders);
    ht11.step(SUB_DT, ht11Keys, liveGround, colliders);
    ht14.step(SUB_DT, ht14Keys, liveGround, colliders);
    lv12.step(SUB_DT, lv12Keys, liveGround, colliders);
    for (const v of allPlaytestVehicles) v.sync();

    /* ── 6) STEP FISIKA `TrackedPhysics` PADA `DR 01` (Rotary Blasthole Drill Rig) ── */
    let drDepth = 0;
    let drJack = 0;
    let drVis = true;
    if (simTime < GM02_T.shot2Start) {
      // Shot 1: Merayap aman di TENGAH pelataran bench lingkaran utara-barat (d = 0.80, y = -7.5 m) menuju area kerja!
      const targetX = -75.5;
      const targetZ = 11.5;
      const dx = targetX - drPhys.body.pos.x;
      const dz = targetZ - drPhys.body.pos.z;
      const dist = Math.hypot(dx, dz);
      let thr = 0;
      let str = 0;
      if (dist > 0.8) {
        const err = wrapAngle(Math.atan2(dx, dz) - drPhys.body.heading());
        thr = 0.78;
        // Konvensi TrackedPhysics: steer > 0 belok KANAN (mengurangi heading) -> -err!
        str = clamp(-err * 1.8, -1, 1);
      }
      drPhys.step(SUB_DT, { throttle: thr, steer: str }, liveGround, colliders);
      drPhys.step(SUB_DT, { throttle: thr, steer: str }, liveGround, colliders);
    } else if (simTime < GM02_T.shot3Start) {
      // Shot 2: Mengebor Hole (row=0, col=2) sedalam 6.8 m -> angkat mata bor -> merayap TrackedPhysics ke Hole (row=0, col=3)!
      if (simTime < GM02_T.drillDeepDone) {
        drJack = smooth(22.0, 23.2, simTime);
        const uDrill = smooth(GM02_T.drillTouch, GM02_T.drillDeepDone, simTime);
        drDepth = -0.35 + uDrill * 7.15;
        if (simTime > 23.0) drRpmAngle += (1 / FPS) * 9.5;
        drPhys.step(SUB_DT, { throttle: 0, steer: 0 }, liveGround, colliders);
        drPhys.step(SUB_DT, { throttle: 0, steer: 0 }, liveGround, colliders);
      } else if (simTime < GM02_T.drillRetractDone) {
        const uRet = smooth(GM02_T.drillDeepDone, GM02_T.drillRetractDone - 0.3, simTime);
        drDepth = lerp(6.8, -0.35, uRet);
        drJack = 1 - smooth(GM02_T.drillRetractDone - 0.6, GM02_T.drillRetractDone, simTime);
        drRpmAngle += (1 / FPS) * 5.0;
        drPhys.step(SUB_DT, { throttle: 0, steer: 0 }, liveGround, colliders);
        drPhys.step(SUB_DT, { throttle: 0, steer: 0 }, liveGround, colliders);
      } else {
        drDepth = -0.35;
        const headingDrill = Math.atan2(holeH3.x - holeH2.x, holeH3.z - holeH2.z);
        const tx = holeH3.x - Math.sin(headingDrill) * 2.85;
        const tz = holeH3.z - Math.cos(headingDrill) * 2.85;
        const dist = Math.hypot(tx - drPhys.body.pos.x, tz - drPhys.body.pos.z);
        if (dist > 0.22 && simTime < 44.3) {
          const err = wrapAngle(Math.atan2(tx - drPhys.body.pos.x, tz - drPhys.body.pos.z) - drPhys.body.heading());
          const st = clamp(-err * 2.0, -0.8, 0.8);
          drPhys.step(SUB_DT, { throttle: 0.78, steer: st }, liveGround, colliders);
          drPhys.step(SUB_DT, { throttle: 0.78, steer: st }, liveGround, colliders);
          drJack = 0;
        } else {
          drPhys.step(SUB_DT, { throttle: 0, steer: 0 }, liveGround, colliders);
          drPhys.step(SUB_DT, { throttle: 0, steer: 0 }, liveGround, colliders);
          drJack = smooth(44.3, 45.3, simTime);
          if (simTime > 45.1) {
            drRpmAngle += (1 / FPS) * 8.5;
            drDepth = lerp(-0.35, 0.45, smooth(45.1, 46.0, simTime));
          }
        }
      }
    } else {
      drVis = simTime >= GM02_T.shot6Start;
    }

    /* ── 7) STEP FISIKA `WheeledPhysics` PADA `MMU 04` (AnfoLoadingTruck) ── */
    let mmuVis = false;
    let mmuBoomYaw = 0;
    let mmuBoomPitch = -0.06;
    if (simTime >= GM02_T.shot3Start && simTime < GM02_T.shot4Start) {
      mmuVis = true;
      if (simTime < GM02_T.mmuDone) {
        mmuPhys.step(SUB_DT, { throttle: 0, brake: 0, steer: 0, handbrake: true, park: true }, liveGround, colliders);
        mmuPhys.step(SUB_DT, { throttle: 0, brake: 0, steer: 0, handbrake: true, park: true }, liveGround, colliders);
        // lengan reel selang diarahkan ke lubang 2 (selang lalu ditarik di tanah ke mulut lubang)
        mmuBoomYaw = MMU_BOOM_YAW;
        mmuBoomPitch = -0.05;
      } else {
        mmuBoomYaw = lerp(MMU_BOOM_YAW, 0.0, smooth(GM02_T.mmuDone, GM02_T.mmuDone + 1.2, simTime));
        mmuBoomPitch = -0.12;
        const mp = mmuPhys.body.pos;
        let bIdx = 0;
        let bD = 1e9;
        for (let i = 0; i < EVAC_BENCH_WAYPOINTS.length; i++) {
          const d = Math.hypot(EVAC_BENCH_WAYPOINTS[i][0] - mp.x, EVAC_BENCH_WAYPOINTS[i][1] - mp.z);
          if (d < bD) {
            bD = d;
            bIdx = i;
          }
        }
        const [wx, wz] = EVAC_BENCH_WAYPOINTS[Math.min(EVAC_BENCH_WAYPOINTS.length - 1, bIdx + 1)];
        const err = wrapAngle(Math.atan2(wx - mp.x, wz - mp.z) - mmuPhys.body.heading());
        // Konvensi WheeledPhysics: steer > 0 belok KANAN (mengurangi heading) -> -err!
        const steerIn = clamp(-err * 1.8, -1, 1);
        const thr = mmuPhys.speed < 9.8 ? 1 : 0;
        mmuPhys.step(SUB_DT, { throttle: thr, brake: 0, steer: steerIn, handbrake: false, park: false }, liveGround, colliders);
        mmuPhys.step(SUB_DT, { throttle: thr, brake: 0, steer: steerIn, handbrake: false, park: false }, liveGround, colliders);
        mmuWheelMeters += mmuPhys.speed * (1 / FPS);
      }
    }

    /* ── REKAM SNAPSHOT 30 HZ ── */
    if (frame % 2 === 0) {
      const snapWheeled = (v: WheeledVehicle): WheeledSnap => ({
        pos: [v.phys.body.pos.x, v.phys.body.pos.y, v.phys.body.pos.z],
        quat: [v.phys.body.quat.x, v.phys.body.quat.y, v.phys.body.quat.z, v.phys.body.quat.w],
        wheels: v.phys.ws.map((w) => ({ len: w.prevLen, steer: w.steerAngle, spin: w.spin })),
        bedTilt: v.bedTilt,
        payload: v.phys.payload,
        speed: v.phys.speed,
        steerVis: v.steerVis(),
      });
      const snapExc = (v: ExcavatorVehicle): ExcSnap => {
        v.model.bucketTip(tipCheck);
        return {
          pos: [v.phys.body.pos.x, v.phys.body.pos.y, v.phys.body.pos.z],
          quat: [v.phys.body.quat.x, v.phys.body.quat.y, v.phys.body.quat.z, v.phys.body.quat.w],
          swing: v.swing,
          boom: v.boom,
          stick: v.stick,
          bucket: v.bucket,
          fill: v.fill,
          distL: v.phys.distL,
          distR: v.phys.distR,
          sticks: [...v.stickVis()] as [number, number, number, number],
          tip: [tipCheck.x, tipCheck.y, tipCheck.z],
          shud: v.shudder,
        };
      };

      out.exc03.push(snapExc(exc03));
      out.exc02.push(snapExc(exc02));
      const h9 = snapWheeled(ht09);
      out.ht09.push(h9);
      out.ht07.push(snapWheeled(ht07));
      out.ht11.push(snapWheeled(ht11));
      out.ht14.push(snapWheeled(ht14));
      out.lv12.push(snapWheeled(lv12));

      out.dr01.push({
        pos: [drPhys.body.pos.x, drPhys.body.pos.y, drPhys.body.pos.z],
        quat: [drPhys.body.quat.x, drPhys.body.quat.y, drPhys.body.quat.z, drPhys.body.quat.w],
        depth: drDepth,
        rpmAngle: drRpmAngle,
        jack: drJack,
        trackMeters: 0.5 * (drPhys.distL + drPhys.distR),
        visible: drVis,
      });

      out.mmu04.push({
        pos: [mmuPhys.body.pos.x, mmuPhys.body.pos.y, mmuPhys.body.pos.z],
        quat: [mmuPhys.body.quat.x, mmuPhys.body.quat.y, mmuPhys.body.quat.z, mmuPhys.body.quat.w],
        wheelMeters: mmuWheelMeters,
        boomYaw: mmuBoomYaw,
        boomPitch: mmuBoomPitch,
        visible: mmuVis,
      });

      bakedTruckPoses.push({
        x: h9.pos[0],
        y: h9.pos[1],
        z: h9.pos[2],
        heading: ht09.heading(),
        wheel: h9.wheels[2]?.spin ?? 0,
        tilt: h9.bedTilt,
        fill: clamp01(h9.payload / 36000),
        suspY: 0,
        suspPitch: 0,
      });
    }
  }

  latestBakedHT09 = bakedTruckPoses;
  (globalThis as unknown as { __gmBake?: BakedFleetTimeline }).__gmBake = out;
  gmDigClock.t = -1;
  return out;
}

/* ═══════════════════════ Helper Interpolasi & Penerapan Snapshot Playtest ═══════════════════════ */
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();

function applyWheeledSnap(
  model: HaulTruckModel | PickupModel,
  kind: 'truck' | 'pickup',
  spec: WheeledSpec,
  snaps: WheeledSnap[],
  t: number
): { steerVis: number; payload: number; bedTilt: number; pos: THREE.Vector3; speed: number } {
  const f = clamp(t * BAKE_HZ, 0, snaps.length - 1);
  const i0 = Math.floor(f);
  const i1 = Math.min(snaps.length - 1, i0 + 1);
  let u = f - i0;
  const a = snaps[i0];
  const b = snaps[i1];
  if (Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]) > 14) {
    u = u < 0.5 ? 0 : 1;
  }
  const s = u === 0 ? a : u === 1 ? b : null;

  if (s) {
    model.root.position.set(s.pos[0], s.pos[1], s.pos[2]);
    model.root.quaternion.set(s.quat[0], s.quat[1], s.quat[2], s.quat[3]);
  } else {
    model.root.position.set(
      lerp(a.pos[0], b.pos[0], u),
      lerp(a.pos[1], b.pos[1], u),
      lerp(a.pos[2], b.pos[2], u)
    );
    _qA.set(a.quat[0], a.quat[1], a.quat[2], a.quat[3]);
    _qB.set(b.quat[0], b.quat[1], b.quat[2], b.quat[3]);
    model.root.quaternion.slerpQuaternions(_qA, _qB, u);
  }

  for (let i = 0; i < model.wheels.length; i++) {
    const w = model.wheels[i];
    const wa = a.wheels[i];
    const wb = b.wheels[i] ?? wa;
    if (!w || !wa) continue;
    const len = clamp(s ? s.wheels[i].len : lerp(wa.len, wb.len, u), 0, spec.travel);
    const st = s ? s.wheels[i].steer : lerp(wa.steer, wb.steer, u);
    const sp = s ? s.wheels[i].spin : lerp(wa.spin, wb.spin, u);
    w.steer.position.y = spec.wheels[i].pos[1] - len;
    w.steer.rotation.y = -st;
    w.spin.rotation.x = sp;
  }

  const bedTilt = s ? s.bedTilt : lerp(a.bedTilt, b.bedTilt, u);
  const payload = s ? s.payload : lerp(a.payload, b.payload, u);
  const speed = s ? s.speed : lerp(a.speed, b.speed, u);
  const steerVis = s ? s.steerVis : lerp(a.steerVis, b.steerVis, u);

  if (kind === 'truck') {
    const tm = model as HaulTruckModel;
    tm.bed.rotation.x = -bedTilt;
    tm.updateHoists();
    const fillRatio = clamp01(payload / 35000);
    tm.load.visible = fillRatio > 0.015;
    tm.load.scale.set(1, Math.max(0.02, fillRatio), 1);
  } else {
    const pm = model as PickupModel;
    pm.flag.rotation.z = Math.sin(t * 8.3) * Math.min(0.5, Math.abs(speed) * 0.04);
  }
  model.beacon.visible = true;
  return { steerVis, payload, bedTilt, pos: model.root.position, speed };
}

function applyExcSnap(
  model: ExcavatorModel,
  snaps: ExcSnap[],
  t: number
): { sticks: [number, number, number, number]; fill: number; tip: [number, number, number]; shud: number } {
  const f = clamp(t * BAKE_HZ, 0, snaps.length - 1);
  const i0 = Math.floor(f);
  const i1 = Math.min(snaps.length - 1, i0 + 1);
  let u = f - i0;
  const a = snaps[i0];
  const b = snaps[i1];
  if (Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]) > 12) {
    u = u < 0.5 ? 0 : 1;
  }
  const s = u === 0 ? a : u === 1 ? b : null;

  if (s) {
    model.root.position.set(s.pos[0], s.pos[1], s.pos[2]);
    model.root.quaternion.set(s.quat[0], s.quat[1], s.quat[2], s.quat[3]);
  } else {
    model.root.position.set(
      lerp(a.pos[0], b.pos[0], u),
      lerp(a.pos[1], b.pos[1], u),
      lerp(a.pos[2], b.pos[2], u)
    );
    _qA.set(a.quat[0], a.quat[1], a.quat[2], a.quat[3]);
    _qB.set(b.quat[0], b.quat[1], b.quat[2], b.quat[3]);
    model.root.quaternion.slerpQuaternions(_qA, _qB, u);
  }

  const swing = s ? s.swing : a.swing + wrapAngle(b.swing - a.swing) * u;
  const boom = s ? s.boom : lerp(a.boom, b.boom, u);
  const stick = s ? s.stick : lerp(a.stick, b.stick, u);
  const bucket = s ? s.bucket : lerp(a.bucket, b.bucket, u);
  const fill = s ? s.fill : lerp(a.fill, b.fill, u);
  const distL = s ? s.distL : lerp(a.distL, b.distL, u);
  const distR = s ? s.distR : lerp(a.distR, b.distR, u);

  const shud = s ? s.shud : lerp(a.shud, b.shud, u);
  const jit = stallJitter(t, shud);
  model.house.rotation.y = swing + jit[0];
  model.boom.rotation.x = -(boom + jit[1]) * D2R;
  model.stick.rotation.x = -(stick + jit[2]) * D2R;
  model.bucket.rotation.x = (bucket + jit[3]) * D2R;
  if (shud > 0.02) {
    // badan ikut bergetar halus (reaksi tekanan hidrolik pada mainframe)
    model.root.position.y += Math.sin(t * 41) * 0.012 * shud;
    model.root.position.x += Math.sin(t * 37 + 1.3) * 0.008 * shud;
  }
  model.updateCylinders();
  model.bucketLoad.visible = fill > 0.04;
  model.bucketLoad.scale.set(1.05, 0.2 + 0.5 * fill, 0.85);

  const dists = [distL, distR];
  model.tracks.forEach((tr, i) => {
    const d = dists[i];
    const map = tr.mat.map!;
    map.offset.x = d * map.repeat.x;
    if (tr.mat.bumpMap) tr.mat.bumpMap.offset.x = map.offset.x;
    tr.spinners.forEach((sp, j) => (sp.rotation.x = d / (j < 2 ? EXC.trackH / 2 : 0.15)));
  });
  model.beacon.visible = true;

  const tip: [number, number, number] = s
    ? s.tip
    : [lerp(a.tip[0], b.tip[0], u), lerp(a.tip[1], b.tip[1], u), lerp(a.tip[2], b.tip[2], u)];
  return { sticks: s ? s.sticks : a.sticks, fill, tip, shud };
}

/* ═══════════════════════ Operator Kendaraan Ber-APD (`StickmanView` + `Wardrobe` + `VehicleRider`) ═══════════════════════ */
interface CabOperator {
  view: StickmanView;
  wardrobe: Wardrobe;
  rider: VehicleRider;
  rig: Rig;
  wp: ReturnType<typeof createWorldPose>;
}

function makeCabOperator(lookId: string, parent: THREE.Object3D): CabOperator {
  const look = CAST.find((c) => c.id === lookId) ?? CAST[0];
  const view = new StickmanView();
  const wardrobe = new Wardrobe(look, view);
  const rider = new VehicleRider();
  const wp = createWorldPose();
  const rig = {
    face: new FaceRig(),
    pose: {
      pelvis: new THREE.Vector3(),
      neckBase: new THREE.Vector3(),
      torsoQ: new THREE.Quaternion(),
      soleAnkle: [new THREE.Vector3(), new THREE.Vector3()] as [THREE.Vector3, THREE.Vector3],
      soleToe: [new THREE.Vector3(), new THREE.Vector3()] as [THREE.Vector3, THREE.Vector3],
    },
  } as unknown as Rig;
  parent.add(view.group);
  return { view, wardrobe, rider, rig, wp };
}

function syncCabOperator(op: CabOperator): void {
  op.rider.pose(op.wp);
  op.view.applyWorldPose(op.wp, op.rig);
  // Sinkronkan rompi PPE & sepatu safety mengikuti WorldPose pengemudi!
  (op.rig.pose.pelvis as THREE.Vector3).copy(op.wp.pelvis);
  (op.rig.pose.neckBase as THREE.Vector3).copy(op.wp.neckBase);
  (op.rig.pose.torsoQ as THREE.Quaternion).copy(op.wp.torsoQ);
  for (let i = 0; i < 2; i++) {
    op.rig.pose.soleAnkle[i].copy(op.wp.soleAnkle[i]);
    op.rig.pose.soleToe[i].copy(op.wp.soleToe[i]);
  }
  op.wardrobe.update(op.rig);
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
  const cutaway = buildCutaway(GM02_HOLES[2].x, GM02_HOLES[2].z, -1.2, 2.2, BENCH_A_Y);
  group.add(cutaway.group);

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
  const eul = new THREE.Euler();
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
  const crusherRig = buildCrusher(M, group);
  const conv = buildConveyor(M, group);
  const plant = buildPlant(M, group);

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

  return {
    group, M, hemi, sun, rim, dynTerrain, terrainMesh, cutaway, crusherRig, conv, plant,
    rockMats, matSlateRock, matOchreRock, matDarkRock, mtx, pv, q, sv, eul,
  };
}

export function createGoldMineWorld(scene: THREE.Scene, _spec: RigmoMapSpec): World {
  const {
    group, M, hemi, sun, rim, dynTerrain, terrainMesh, cutaway, crusherRig, conv, plant,
    rockMats, matSlateRock, matOchreRock, matDarkRock, mtx, pv, q, sv, eul,
  } = buildGoldMineSite(scene);

  /* ═══════════════════════ PATOK PERIMETER & 20 BOREHOLES 3D (DENGAN VISUALISASI KOLOM PELEDAK & STEMMING 3D!) ═══════════════════════ */
  const boundaryGroup = new THREE.Group();
  group.add(boundaryGroup);
  for (let k = 0; k < 10; k++) {
    const u = k / 9;
    const angW = lerp(-0.195, 0.195, u);
    for (const dRing of [0.672, 0.838]) {
      if (k > 0 && k < 9 && dRing === 0.672 && k % 2 === 1) continue;
      const cx = -Math.cos(angW) * PIT_A * dRing;
      const cz = Math.sin(angW) * PIT_B * dRing;
      cyl(M.orange, 0.24, 0.75, cx, BENCH_A_Y + 0.37, cz, boundaryGroup, 12, 0.07);
      cyl(M.shedWall, 0.15, 0.18, cx, BENCH_A_Y + 0.46, cz, boundaryGroup, 12, 0.11);
    }
  }

  // Pita pembatas merah-putih mengelilingi area peledakan (antar patok) — terbaca jelas dari tampak atas
  const tapePts: THREE.Vector3[] = [];
  {
    const ring = (dR: number, rev: boolean) => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 18; k++) {
        const u = k / 18;
        const angW = lerp(-0.195, 0.195, rev ? 1 - u : u);
        pts.push(new THREE.Vector3(-Math.cos(angW) * PIT_A * dR, BENCH_A_Y + 0.62, Math.sin(angW) * PIT_B * dR));
      }
      return pts;
    };
    tapePts.push(...ring(0.672, false), ...ring(0.838, true));
    tapePts.push(tapePts[0].clone());
  }
  const TAPE_SEG = 0.55;
  const tapeSegs: Array<{ p: THREE.Vector3; yaw: number }> = [];
  for (let i = 0; i < tapePts.length - 1; i++) {
    const a0 = tapePts[i];
    const a1 = tapePts[i + 1];
    const L = a0.distanceTo(a1);
    const n = Math.max(1, Math.round(L / TAPE_SEG));
    for (let k = 0; k < n; k++) {
      const p = a0.clone().lerp(a1, (k + 0.5) / n);
      tapeSegs.push({ p, yaw: Math.atan2(a1.x - a0.x, a1.z - a0.z) });
    }
  }
  const tapeGeo = new THREE.BoxGeometry(0.012, 0.07, TAPE_SEG * 0.98);
  const tapeRed = new THREE.InstancedMesh(tapeGeo, new THREE.MeshStandardMaterial({ color: 0xd8262b, roughness: 0.6 }), tapeSegs.length);
  const tapeWhite = new THREE.InstancedMesh(tapeGeo, new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.6 }), tapeSegs.length);
  {
    const m4 = new THREE.Matrix4();
    const qq = new THREE.Quaternion();
    let nr = 0;
    let nw = 0;
    tapeSegs.forEach((sg, i) => {
      qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sg.yaw);
      m4.compose(sg.p, qq, new THREE.Vector3(1, 1, 1));
      if (i % 2 === 0) tapeRed.setMatrixAt(nr++, m4);
      else tapeWhite.setMatrixAt(nw++, m4);
    });
    tapeRed.count = nr;
    tapeWhite.count = nw;
  }
  boundaryGroup.add(tapeRed, tapeWhite);

  interface BoreholeVisual {
    spec: BlastHoleSpec;
    detTime: number;
    surveyPin: THREE.Group;
    drilledHole: THREE.Group;
    cuttingsCone: THREE.Mesh;
    stemmingPlug: THREE.Mesh;
    // Visualisasi teknis 3D langsung di dalam lubang bor (menggantikan diagram 2D!)
    subShaftGroup: THREE.Group;
    chargeColumn3D: THREE.Mesh;
    stemmingColumn3D: THREE.Mesh;
    shockShell3D: THREE.Mesh;
    fractureCracks3D: THREE.Group;
    fractureMat: THREE.MeshStandardMaterial;
    trunkLineSegs: THREE.Mesh[];
  }

  const boreholeVis: BoreholeVisual[] = [];
  const holesRoot = new THREE.Group();
  group.add(holesRoot);

  const subShaftWallMat = new THREE.MeshStandardMaterial({
    color: 0x2d323a,
    roughness: 0.9,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });

  GM02_HOLES.forEach((h, i) => {
    const detTime = holeDetTime(h);

    // 1) Patok survei rencana titik bor
    const surveyPin = new THREE.Group();
    surveyPin.position.set(h.x, h.y, h.z);
    cyl(M.yellow, 0.035, 0.62, 0, 0.31, 0, surveyPin, 8);
    box(M.orange, 0.24, 0.16, 0.03, 0.12, 0.54, 0, surveyPin);
    holesRoot.add(surveyPin);

    // 2) Collar lubang bor fisik + kerucut serbuk bor (cuttings cone)
    const drilledHole = new THREE.Group();
    drilledHole.position.set(h.x, h.y + 0.01, h.z);
    const cuttingsCone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.68, 0.24, 16), M.oreWarm);
    cuttingsCone.position.y = 0.1;
    cuttingsCone.receiveShadow = true;
    drilledHole.add(cuttingsCone);
    const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.28, 14), M.black);
    throat.position.y = 0.115;
    drilledHole.add(throat);

    // Penutup stemming permukaan
    const stemmingPlug = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 0.26, 14), M.stemming);
    stemmingPlug.position.y = 0.135;
    stemmingPlug.visible = false;
    drilledHole.add(stemmingPlug);
    holesRoot.add(drilledHole);

    // 3) Visualisasi Kolom Bawah-Permukaan 3D (X-Ray 3D silinder borehole, kolom emulsi peledak, & kolom stemming)
    const subShaftGroup = new THREE.Group();
    subShaftGroup.position.set(h.x, h.y, h.z);
    const shaftShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 6.8, 14, 1, true),
      subShaftWallMat
    );
    shaftShell.position.y = -3.4;
    shaftShell.renderOrder = 4;
    subShaftGroup.add(shaftShell);

    const chargeMat = M.emulsion.clone();
    chargeMat.depthTest = false;
    chargeMat.transparent = true;
    chargeMat.opacity = 0.82;
    const chargeColumn3D = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 4.5, 12).translate(0, 2.25, 0), chargeMat);
    chargeColumn3D.position.y = -6.8; // naik dari dasar: −6.8 m s/d −2.3 m
    chargeColumn3D.renderOrder = 5;
    chargeColumn3D.visible = false;
    subShaftGroup.add(chargeColumn3D);

    const stemColMat = M.stemming.clone();
    stemColMat.depthTest = false;
    stemColMat.transparent = true;
    stemColMat.opacity = 0.85;
    const stemmingColumn3D = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.155, 2.25, 12).translate(0, 1.125, 0),
      stemColMat
    );
    stemmingColumn3D.position.y = -2.3; // naik dari atas emulsi −2.3 m s/d −0.05 m (pengunci energi stemming!)
    stemmingColumn3D.renderOrder = 5;
    stemmingColumn3D.visible = false;
    subShaftGroup.add(stemmingColumn3D);
    holesRoot.add(subShaftGroup);

    // 4) Gelombang Tekanan 3D (Shockwave Pressure Shell) & Retakan Batuan 3D (muncul SESAAT SEBELUM batu terlempar!)
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shockShell3D = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), shockMat);
    shockShell3D.position.set(h.x, h.y - 2.6, h.z);
    shockShell3D.visible = false;
    holesRoot.add(shockShell3D);

    const fractureMat = M.fractureCrack.clone();
    const fractureCracks3D = new THREE.Group();
    fractureCracks3D.position.set(h.x, h.y, h.z);
    for (let c = 0; c < 3; c++) {
      const ang = (c / 3) * Math.PI + (i % 3) * 0.35;
      // Retakan merambat di permukaan dek bench (-7.5 m) & menuruni tebing free-face pada Row 0
      const deckCrack = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 0.09), fractureMat);
      deckCrack.position.set(0, 0.04, 0);
      deckCrack.rotation.y = ang;
      fractureCracks3D.add(deckCrack);
      if (h.row === 0) {
        const faceCrack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 7.2, 0.14), fractureMat);
        faceCrack.position.set(3.1 + c * 0.25, -3.6, (c - 1) * 0.85);
        faceCrack.rotation.z = -0.22;
        faceCrack.rotation.x = (c - 1) * 0.18;
        fractureCracks3D.add(faceCrack);
      }
    }
    fractureCracks3D.visible = false;
    holesRoot.add(fractureCracks3D);

    // 5) Jaringan Trunkline Penunda Permukaan 3D (Kuning) & Blok Relay (Merah)
    const trunkLineSegs: THREE.Mesh[] = [];
    const addLineTo = (tx: number, tz: number) => {
      const dx = tx - h.x;
      const dz = tz - h.z;
      const L = Math.hypot(dx, dz);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, L, 6), M.trunkLine);
      seg.position.set((h.x + tx) * 0.5, h.y + 0.06, (h.z + tz) * 0.5);
      seg.rotation.z = Math.PI / 2;
      seg.rotation.y = -Math.atan2(dz, dx);
      seg.visible = false;
      holesRoot.add(seg);
      trunkLineSegs.push(seg);
    };
    if (h.col < 4) {
      const nextCol = GM02_HOLES[i + 1];
      addLineTo(nextCol.x, nextCol.z);
    }
    if (h.col === 2 && h.row < 3) {
      const nextRowMid = GM02_HOLES[i + 5];
      addLineTo(nextRowMid.x, nextRowMid.z);
    }
    const relay = box(M.red, 0.18, 0.09, 0.12, h.x + 0.22, h.y + 0.08, h.z, holesRoot);
    relay.visible = false;
    trunkLineSegs.push(relay);

    boreholeVis.push({
      spec: h,
      detTime,
      surveyPin,
      drilledHole,
      cuttingsCone,
      stemmingPlug,
      subShaftGroup,
      chargeColumn3D,
      stemmingColumn3D,
      shockShell3D,
      fractureCracks3D,
      fractureMat,
      trunkLineSegs,
    });
  });

  /* ═══════════════════════ FRAGMEN BATUAN MUCKPILE 3D & OVERSIZE BOULDERS (Menapak di Atas `mineGroundAt`) ═══════════════════════ */
  const muckGroup = new THREE.Group();
  group.add(muckGroup);

  const fragGeos = [
    buildFracturedRockGeo(401, 0.54, 0.39, 0.46, 1),
    buildFracturedRockGeo(502, 0.68, 0.5, 0.56, 1),
    buildFracturedRockGeo(603, 0.42, 0.32, 0.38, 1),
  ];
  const muckFrags = fragGeos.map((g, k) => {
    const im = new THREE.InstancedMesh(g, rockMats[k], 80);
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false; // instans diposisikan ulang tiap frame (diserok/ditambang) → bounding sphere awal basi
    muckGroup.add(im);
    return im;
  });

  const rMuck = rnd(812);
  const muckFragData = Array.from({ length: 240 }, (_, idx) => {
    const dSample = 0.46 + Math.pow(rMuck(), 0.9) * 0.33; // d ∈ [0.46, 0.79]
    const angW = (rMuck() - 0.5) * 0.34;
    const wx = -Math.cos(angW) * PIT_A * dSample;
    const wz = Math.sin(angW) * PIT_B * dSample;
    // 3 kelompok visual fragmentasi nyata di permukaan muckpile: halus/kecil (<0.35m), optimal (0.45–0.85m), besar (1.1m)
    const sizeClass =
      idx % 4 === 0 ? 0.38 + rMuck() * 0.24 : idx % 7 === 0 ? 1.15 + rMuck() * 0.35 : 0.75 + rMuck() * 0.48;
    const rowTrigger = Math.min(3, Math.max(0, Math.floor(((dSample - 0.46) / 0.33) * 4)));
    return { wx, wz, s: sizeClass, rowTrigger, rx: rMuck() * 6.28, ry: rMuck() * 6.28, rz: rMuck() * 6.28 };
  });

  // 4 Bongkahan OVERSIZE (1.9 – 2.3 m) menapak stabil di kaki muckpile untuk inspeksi geoteknik Shot 4
  const oversizeMeshes: Array<{ mesh: THREE.Mesh; x: number; z: number; hOff: number }> = [];
  const OVERSIZE_SPECS: Array<[number, number, number, number, number, number]> = [
    [GM02_BENCH.oversizePos.x, GM02_BENCH.oversizePos.z, 1.32, 0.96, 1.14, 901],
    [-43.8, -4.6, 1.1, 0.84, 0.98, 902],
    [-45.2, 10.2, 1.18, 0.88, 1.04, 903],
    [-41.8, 1.8, 0.98, 0.76, 0.9, 904],
  ];
  for (const [ox, oz, rx, ry, rz, sd] of OVERSIZE_SPECS) {
    const om = new THREE.Mesh(
      buildFracturedRockGeo(sd, rx, ry, rz, 2),
      sd % 2 === 0 ? matSlateRock : matDarkRock
    );
    om.castShadow = true;
    om.receiveShadow = true;
    om.rotation.y = (sd * 1.3) % 6.28;
    muckGroup.add(om);
    oversizeMeshes.push({ mesh: om, x: ox, z: oz, hOff: ry * 0.45 });
  }

  // Tumpukan Referensi Material Terfragmentasi Sektor Timur (aktif digali EX 02 pada Shot 1 & Shot 6)
  const sectorBGroup = new THREE.Group();
  sectorBGroup.position.set(22, FLOOR_Y, 23);
  group.add(sectorBGroup);
  const secBMuck = new THREE.Mesh(buildFracturedRockGeo(777, 6.4, 2.6, 5.2, 2), M.ore);
  secBMuck.position.set(5.8, 1.0, 2.2);
  secBMuck.castShadow = true;
  secBMuck.receiveShadow = true;
  sectorBGroup.add(secBMuck);
  for (let b = 0; b < 22; b++) {
    const bm = new THREE.Mesh(fragGeos[b % 3], rockMats[b % 3]);
    const ba = (b / 22) * Math.PI * 2;
    const br = 2.4 + (b % 4) * 1.1;
    bm.position.set(5.8 + Math.cos(ba) * br, 0.32 + (b % 3) * 0.32, 2.2 + Math.sin(ba) * br * 0.8);
    bm.scale.setScalar(0.82 + (b % 3) * 0.35);
    bm.rotation.set(b, b * 1.4, 0);
    bm.castShadow = true;
    sectorBGroup.add(bm);
  }

  /* ═══════════════════════ ARMADA UTAMA, PRA-SIMULASI PLAYTEST 120 HZ & OPERATOR KABIN ═══════════════════════ */
  const exc = buildExcavator('EX 03');
  group.add(exc.root);
  const excSectorB = buildExcavator('EX 02');
  group.add(excSectorB.root);
  const truck = buildHaulTruck('HT 09');
  group.add(truck.root);
  const truck2 = buildHaulTruck('HT 07');
  group.add(truck2.root);
  const truck3 = buildHaulTruck('HT 11');
  group.add(truck3.root);
  const truck4 = buildHaulTruck('HT 14');
  group.add(truck4.root);
  const pickup = buildPickup('LV 12');
  group.add(pickup.root);
  const drillRig = buildBlastholeDrillRig('DR 01');
  group.add(drillRig.root);
  const mmuTruck = buildAnfoLoadingTruck('MMU 04');
  group.add(mmuTruck.root);

  // Jalankan pra-simulasi fisika Playtest 120 Hz sekali saat inisialisasi world (~35 ms)
  const bakedFleet = bakePlaytestFleet(exc, excSectorB, truck, truck2, pickup, truck3, truck4);

  // Pasang Operator Manusia Ber-APD di Kursi Kemudi & Joystick (`StickmanView` + `Wardrobe` + `VehicleRider`)
  const opExc03 = makeCabOperator('mine_crew', group);
  opExc03.rider.seatNow('exc03', exc.access);
  const opExc02 = makeCabOperator('mine_crew', group);
  opExc02.rider.seatNow('exc02', excSectorB.access);
  const opHt09 = makeCabOperator('mine_crew', group);
  opHt09.rider.seatNow('ht09', truck.access);
  const opHt07 = makeCabOperator('mine_crew', group);
  opHt07.rider.seatNow('ht07', truck2.access);
  const opHt11 = makeCabOperator('mine_crew', group);
  opHt11.rider.seatNow('ht11', truck3.access);
  const opHt14 = makeCabOperator('mine_crew', group);
  opHt14.rider.seatNow('ht14', truck4.access);
  const opLv12 = makeCabOperator('mine_eng', group); // Ir. Raka naik ke kabin LV 12 di Shot 3!

  // 2 Unit Stasiun Seismograf Pemantau Getaran 3D (Bibir Selatan Pit & Overlook ROM Pad Timur)
  const seismoSouth = buildSeismographStation();
  seismoSouth.position.set(
    GM02_BENCH.seismoPos.x,
    mineGround(GM02_BENCH.seismoPos.x, GM02_BENCH.seismoPos.z),
    GM02_BENCH.seismoPos.z
  );
  seismoSouth.rotation.y = 0.45;
  group.add(seismoSouth);

  const seismoRim = buildSeismographStation();
  seismoRim.position.set(
    GM02_BENCH.seismoRimPos.x,
    mineGround(GM02_BENCH.seismoRimPos.x, GM02_BENCH.seismoRimPos.z),
    GM02_BENCH.seismoRimPos.z
  );
  seismoRim.rotation.y = -1.35;
  group.add(seismoRim);

  // Gelombang Getaran Tanah Teredam 3D (merambat halus saat blast & saat pemantauan seismograf Shot 6)
  const vibRings: THREE.Mesh[] = [];
  for (let w = 0; w < 4; w++) {
    const rm = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rg = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.0, 56), rm);
    rg.rotation.x = -Math.PI / 2;
    rg.visible = false;
    group.add(rg);
    vibRings.push(rg);
  }

  /* ═══════════════════════ SISTEM PARTIKEL FISIK 3D (3 Kelas Debris Blast + Volumetric Dust + Rock Drop) ═══════════════════════ */
  const cloudTex = softCloudTex();
  const makeDustPool = (n: number, hex: number) =>
    Array.from({ length: n }, () => {
      const sm = new THREE.SpriteMaterial({
        map: cloudTex,
        color: hex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(sm);
      sp.visible = false;
      group.add(sp);
      return sp;
    });

  const scrapeDust = makeDustPool(14, 0xc7b49b);
  const collarDrillDust = makeDustPool(18, 0xcab89e);
  const dumpBedDust = makeDustPool(14, 0xc8b296);
  const roadDust = makeDustPool(22, 0xcab496);
  const blastVolumetricDust = makeDustPool(112, 0xcab8a2);

  // 3 Kelas Simulasi Debris Blasting 3D (Kelas A: Bongkahan Berat, Kelas B: Fragmen Menengah, Kelas C: Serpihan Halus/Stemming)
  const HEAVY_N = 64;
  const MED_N = 120;
  const FINE_N = 160;
  const heavyBlastMesh = new THREE.InstancedMesh(
    buildFracturedRockGeo(710, 0.92, 0.68, 0.78, 1),
    matDarkRock,
    HEAVY_N
  );
  const medBlastMesh = new THREE.InstancedMesh(
    buildFracturedRockGeo(720, 0.48, 0.36, 0.42, 1),
    matOchreRock,
    MED_N
  );
  const fineBlastMesh = new THREE.InstancedMesh(
    buildFracturedRockGeo(730, 0.2, 0.16, 0.18, 0),
    matSlateRock,
    FINE_N
  );
  heavyBlastMesh.castShadow = medBlastMesh.castShadow = true;
  heavyBlastMesh.count = medBlastMesh.count = fineBlastMesh.count = 0;
  // instans terlempar jauh dari bounding sphere awal (dihitung sekali oleh three) → tanpa culling, agar tidak berkedip
  heavyBlastMesh.frustumCulled = medBlastMesh.frustumCulled = fineBlastMesh.frustumCulled = false;
  group.add(heavyBlastMesh, medBlastMesh, fineBlastMesh);

  const rDeb = rnd(409);
  const makeDebrisSpecs = (count: number, spdX: [number, number], spdY: [number, number], scRange: [number, number]) =>
    Array.from({ length: count }, (_, idx) => {
      const h = GM02_HOLES[idx % GM02_HOLES.length];
      return {
        holeIdx: h.index,
        ox: h.x + (rDeb() - 0.5) * 2.6,
        oy: BENCH_A_Y - 0.5 - rDeb() * 5.8,
        oz: h.z + (rDeb() - 0.5) * 2.8,
        vx: lerp(spdX[0], spdX[1], rDeb()), // lemparan terarah menuju free-face timur (+X)!
        vy: lerp(spdY[0], spdY[1], rDeb()),
        vz: (rDeb() - 0.5) * 4.5,
        rot: rDeb() * 6.28,
        spin: (rDeb() - 0.5) * 5.5,
        scale: lerp(scRange[0], scRange[1], rDeb()),
      };
    });

  const heavySpecs = makeDebrisSpecs(HEAVY_N, [5.5, 11.5], [2.2, 5.8], [0.85, 1.45]);
  const medSpecs = makeDebrisSpecs(MED_N, [7.5, 15.5], [4.0, 9.2], [0.7, 1.25]);
  const fineSpecs = makeDebrisSpecs(FINE_N, [4.0, 14.0], [6.5, 13.5], [0.6, 1.2]);

  const rDust = rnd(519);
  const dustSpecs = blastVolumetricDust.map((_, idx) => {
    const h = GM02_HOLES[idx % GM02_HOLES.length];
    return {
      row: h.row,
      detTime: holeDetTime(h) + (idx % 3) * 0.05,
      x0: h.x + 2.0 + rDust() * 5.5,
      y0: FLOOR_Y + 1.5 + rDust() * 6.5,
      z0: h.z + (rDust() - 0.5) * 4.2,
      vx: 2.2 + rDust() * 4.4, // bergulung maju lalu terbawa angin perlahan
      vy: 0.95 + rDust() * 1.65,
      vz: (rDust() - 0.5) * 2.2 + 0.35,
      s0: 3.4 + rDust() * 3.2,
      grow: 1.55 + rDust() * 1.45,
      life: 14.5 + rDust() * 4.5, // bertahan & mereda alami selama ~15–19 detik!
    };
  });

  // Bongkahan Batuan Jatuh Fisik dari Bucket EX 03 ke Bak HT 09 + Curah Bijih ke Sunken Primary Crusher
  const BUCKET_DROP_N = 26;
  const bucketDropRocks = new THREE.InstancedMesh(
    buildFracturedRockGeo(850, 0.44, 0.34, 0.38, 1),
    matOchreRock,
    BUCKET_DROP_N
  );
  bucketDropRocks.castShadow = true;
  bucketDropRocks.count = 0;
  bucketDropRocks.frustumCulled = false;
  group.add(bucketDropRocks);

  const POUR_N = 48;
  const crusherPour = new THREE.InstancedMesh(
    buildFracturedRockGeo(860, 0.48, 0.36, 0.42, 1),
    M.ore,
    POUR_N
  );
  crusherPour.castShadow = true;
  crusherPour.count = 0;
  crusherPour.frustumCulled = false; // instans bergerak jauh dari bounding sphere awal → jangan di-cull
  group.add(crusherPour);
  const rPour = rnd(911);
  const pourData = Array.from({ length: POUR_N }, () => ({
    t0: rPour(),
    ox: (rPour() - 0.5) * 2.8,
    r: rPour() * 6.28,
    s: 0.55 + rPour() * 0.65,
  }));

  const bucketWorldPos = new THREE.Vector3();
  const collarWorldPos = new THREE.Vector3();

  /* ── EFEK DETONASI PER LUBANG: kilatan collar (aditif), semburan stemming, cincin kejut di permukaan bench ── */
  const addSprite = (hex: number, additive: boolean) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTex,
        color: hex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      })
    );
    sp.visible = false;
    group.add(sp);
    return sp;
  };
  const holeFx = GM02_HOLES.map((h) => {
    const flash = addSprite(0xffc46b, true);
    const jets = Array.from({ length: 5 }, () => addSprite(0xb9a68c, false));
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfff3d6, transparent: true, opacity: 0, depthWrite: false })
    );
    ring.position.set(h.x, h.y + 0.07, h.z);
    ring.visible = false;
    group.add(ring);
    return { h, det: holeDetTime(h), flash, jets, ring };
  });

  /* ── PENGISIAN LUBANG 2 (shot 3, cutaway): primer + downline, selang MMU dinamis, serpihan stemming ── */
  const CHG_H = GM02_HOLES[2];
  const xr = (mm: THREE.MeshStandardMaterial) => {
    const c = mm.clone();
    c.depthTest = false;
    c.transparent = true;
    return c;
  };
  const primerG = new THREE.Group();
  const boosterMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.26, 14), xr(M.red));
  boosterMesh.renderOrder = 7;
  primerG.add(boosterMesh);
  const detCap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 8), xr(M.steel));
  detCap.position.y = 0.17;
  detCap.renderOrder = 7;
  primerG.add(detCap);
  primerG.visible = false;
  group.add(primerG);
  const downline = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 6).translate(0, -0.5, 0), xr(M.orange));
  downline.renderOrder = 7;
  downline.visible = false;
  group.add(downline);
  const hoseMat = M.orange.clone();
  hoseMat.color.set(0xe0661c);
  const hoseMesh = new THREE.Mesh(new THREE.BufferGeometry(), hoseMat);
  hoseMesh.castShadow = true;
  hoseMesh.visible = false;
  hoseMesh.frustumCulled = false;
  group.add(hoseMesh);
  const STEMCHIP_N = 26;
  const stemChips = new THREE.InstancedMesh(buildFracturedRockGeo(931, 0.07, 0.06, 0.07, 0), xr(M.stemming), STEMCHIP_N);
  stemChips.renderOrder = 7;
  stemChips.count = 0;
  stemChips.frustumCulled = false;
  group.add(stemChips);
  // Serpihan bor (cuttings) naik di anulus lubang saat mata bor menembus batuan (shot 2, cutaway)
  const CUT_N = 40;
  const cuttingChips = new THREE.InstancedMesh(buildFracturedRockGeo(941, 0.1, 0.08, 0.09, 0), matOchreRock, CUT_N);
  cuttingChips.count = 0;
  cuttingChips.frustumCulled = false;
  group.add(cuttingChips);
  const _hoseP = new THREE.Vector3();

  /* ── SHOT 1: percikan baja-batu & serpihan di gigi bucket, asap knalpot saat mesin dipaksa ── */
  const SPARK_N = 26;
  const sparks = Array.from({ length: SPARK_N }, () => addSprite(0xffb347, true));
  const CHIP_N = 16;
  const toothChips = new THREE.InstancedMesh(buildFracturedRockGeo(951, 0.09, 0.07, 0.08, 0), matSlateRock, CHIP_N);
  toothChips.count = 0;
  toothChips.frustumCulled = false;
  group.add(toothChips);
  const exhaustPuffs = Array.from({ length: 12 }, () => addSprite(0x3b3631, false));
  const _exh = new THREE.Vector3();

  /* ═══════════════════════ ANIMATOR DETERMINISTIK UTAMA `animate(t)` ═══════════════════════ */
  let filmModeActive = true;
  let lastFilmT = 0;

  const animate: FilmAnimator = (filmT: number) => {
    lastFilmT = filmT;
    const t = gm02FilmToSim(filmT);
    const rowProg = blastRowProgressAt(t);

    /* ── 1. UPDATE DEFORMASI VERTEX 3D `GoldMineTerrain` & MUCKPILE FRAGMENTS ── */
    gmDigClock.t = filmModeActive ? t : -1;
    dynTerrain.updateBlastDeformation(filmModeActive ? rowProg : [0, 0, 0, 0], filmModeActive ? digSig(t) : '');

    const anyBlast = filmModeActive && rowProg[0] > 0.01;
    muckGroup.visible = anyBlast;
    if (anyBlast) {
      const counts = [0, 0, 0];
      for (let i = 0; i < muckFragData.length; i++) {
        const d = muckFragData[i];
        const p = rowProg[d.rowTrigger];
        const bucketIdx = i % 3;
        const slot = counts[bucketIdx]++;
        if (slot >= 80) continue;
        if (p <= 0.02 || digCarveAt(d.wx, d.wz, t) > 0.12) {
          // belum terlempar / sudah terangkut bucket EX 03
          mtx.compose(pv.set(0, -500, 0), q.identity(), sv.setScalar(0.0001));
        } else {
          const gy = mineGroundAt(d.wx, d.wz, rowProg);
          eul.set(d.rx, d.ry, d.rz);
          q.setFromEuler(eul);
          mtx.compose(pv.set(d.wx, gy + 0.14 * d.s * p, d.wz), q, sv.setScalar(d.s * p));
        }
        muckFrags[bucketIdx].setMatrixAt(slot, mtx);
      }
      for (let k = 0; k < 3; k++) {
        muckFrags[k].count = Math.min(80, counts[k]);
        muckFrags[k].instanceMatrix.needsUpdate = true;
      }
      for (const ov of oversizeMeshes) {
        const p = rowProg[0];
        ov.mesh.visible = p > 0.15;
        if (ov.mesh.visible) {
          const gy = mineGroundAt(ov.x, ov.z, rowProg);
          ov.mesh.position.set(ov.x, gy + ov.hOff * p, ov.z);
          ov.mesh.scale.setScalar(p);
        }
      }
    }

    /* ── 2. KONTINUITAS 20 LUBANG BOR, X-RAY 3D PELEDAK/STEMMING, GELOMBANG TEKANAN & RETAKAN 3D ── */
    boundaryGroup.visible = filmModeActive && t >= GM02_T.shot2Start + 0.02 && t < GM02_T.blast0 + 0.3;
    holesRoot.visible = filmModeActive;
    if (filmModeActive) {
      boreholeVis.forEach((bv, idx) => {
        const h = bv.spec;
        const aliveBeforeBlast = t < bv.detTime + 0.12;

        // Patok survei tampak di Shot 2 pada lubang yang belum selesai dibor
        const isTargetHole2 = idx === 2;
        const isTargetHole3 = idx === 3;
        const alreadyDrilledPrior = h.row >= 1 || (h.row === 0 && h.col <= 1);
        let holeDrilledProg = 0;
        if (t >= GM02_T.shot3Start) {
          holeDrilledProg = 1;
        } else if (t >= GM02_T.shot2Start) {
          if (alreadyDrilledPrior) holeDrilledProg = 1;
          else if (isTargetHole2) holeDrilledProg = smooth(GM02_T.drillTouch + 0.6, GM02_T.drillDeepDone, t);
          else if (isTargetHole3) holeDrilledProg = smooth(45.2, 46.0, t) * 0.25;
        }

        bv.surveyPin.visible =
          t >= GM02_T.shot2Start && t < GM02_T.shot3Start && holeDrilledProg < 0.15 && aliveBeforeBlast;
        bv.drilledHole.visible = holeDrilledProg > 0.05 && aliveBeforeBlast;
        if (bv.drilledHole.visible) {
          bv.cuttingsCone.scale.set(
            0.35 + 0.65 * holeDrilledProg,
            0.2 + 0.8 * holeDrilledProg,
            0.35 + 0.65 * holeDrilledProg
          );
        }

        // Kolom Bawah-Permukaan 3D: lubang baris depan saat pengeboran (shot 2) & LUBANG 2 di cutaway pengisian (shot 3)
        const C = GM02_CHG;
        const isChg = idx === 2;
        const inCut3 = t >= C.cut0 && t < C.cut1;
        const showSub3D =
          aliveBeforeBlast &&
          h.row === 0 &&
          ((t >= GM02_T.drillTouch && t < GM02_T.shot2End && (alreadyDrilledPrior || isTargetHole2)) || (isChg && inCut3));
        bv.subShaftGroup.visible = showSub3D;
        let loadedProg = 0;
        let stemProg = 0;
        if (t >= GM02_T.shot3Start) {
          if (isChg) {
            loadedProg = smooth(C.pump0 + 0.5, C.pump1, t);
            stemProg = smooth(C.stem0, C.stem1, t);
          } else {
            // lubang lain: sudah diisi kru sebelumnya; lubang 3–4 baris depan menyusul setelah lubang 2
            const done = h.row === 0 && h.col > 2 ? C.stem1 + (h.col - 2) * 0.45 : C.planTop0 - 1;
            loadedProg = stemProg = t >= done ? 1 : 0;
          }
        }
        if (showSub3D) {
          bv.subShaftGroup.scale.y = Math.max(0.05, holeDrilledProg);
          bv.chargeColumn3D.visible = loadedProg > 0.01;
          bv.chargeColumn3D.scale.y = Math.max(0.01, loadedProg);
          bv.stemmingColumn3D.visible = stemProg > 0.01;
          bv.stemmingColumn3D.scale.y = Math.max(0.01, stemProg);
        }
        bv.stemmingPlug.visible = aliveBeforeBlast && stemProg > 0.98;
        // Jaringan tunda permukaan dirangkai berurutan menurut waktu tunda lubang (pola V dari lubang 2)
        const tieAt = C.tieNet0 + (holeDelayMs(h) / HOLE_DELAY_MAX) * (C.tieNet1 - C.tieNet0 - 0.8);
        const trunkDone = aliveBeforeBlast && t >= tieAt;
        for (const seg of bv.trunkLineSegs) seg.visible = trunkDone;

        // Gelombang Tekanan Internal 3D & Retakan Muka Batuan 3D (0.00 .. 0.36 s pada momen detonasi lubang!)
        const dtDet = t - bv.detTime;
        bv.shockShell3D.visible = false; // kubah oranye diganti kilatan collar + semburan stemming + cincin kejut (holeFx)

        const showCracks = dtDet >= -0.02 && dtDet < 0.55;
        bv.fractureCracks3D.visible = showCracks;
        if (showCracks) {
          const uC = clamp01((dtDet + 0.02) / 0.18);
          bv.fractureCracks3D.scale.setScalar(0.3 + 0.7 * uC);
          bv.fractureMat.emissiveIntensity = 1.1 * (1 - smooth(0.12, 0.48, dtDet));
        }
      });
    }

    /* ── 3. TERAPKAN SNAPSHOT FISIKA PLAYTEST 120 HZ KE SELURUH KENDARAAN & OPERATOR ── */
    if (filmModeActive) {
      exc.root.visible = true;
      const ex3State = applyExcSnap(exc, bakedFleet.exc03, t);
      opExc03.view.group.visible = true;
      opExc03.rider.sticks = ex3State.sticks;
      syncCabOperator(opExc03);

      const showEx2 = t < GM02_T.shot3Start || t >= GM02_T.shot6Start;
      excSectorB.root.visible = showEx2;
      opExc02.view.group.visible = showEx2;
      if (showEx2) {
        const ex2State = applyExcSnap(excSectorB, bakedFleet.exc02, t);
        opExc02.rider.sticks = ex2State.sticks;
        syncCabOperator(opExc02);
      }

      const h9State = applyWheeledSnap(truck, 'truck', TRUCK_SPEC, bakedFleet.ht09, t);
      const showH9 = t >= GM02_T.shot5Start;
      truck.root.visible = showH9;
      opHt09.view.group.visible = showH9;
      if (showH9) {
        opHt09.rider.steer = h9State.steerVis;
        syncCabOperator(opHt09);
      }

      // Antrean muat: HT 11 (shot 5–6) & HT 14 (shot 5)
      const showH11 = t >= GM02_T.shot5Start;
      truck3.root.visible = opHt11.view.group.visible = showH11;
      if (showH11) {
        const s11 = applyWheeledSnap(truck3, 'truck', TRUCK_SPEC, bakedFleet.ht11, t);
        opHt11.rider.steer = s11.steerVis;
        syncCabOperator(opHt11);
      }
      const showH14 = t >= GM02_T.shot5Start && t < GM02_T.shot6Start;
      truck4.root.visible = opHt14.view.group.visible = showH14;
      if (showH14) {
        const s14 = applyWheeledSnap(truck4, 'truck', TRUCK_SPEC, bakedFleet.ht14, t);
        opHt14.rider.steer = s14.steerVis;
        syncCabOperator(opHt14);
      }

      const showH7 = t < GM02_T.shot3Start;
      truck2.root.visible = showH7;
      opHt07.view.group.visible = showH7;
      if (showH7) {
        const h7State = applyWheeledSnap(truck2, 'truck', TRUCK_SPEC, bakedFleet.ht07, t);
        opHt07.rider.steer = h7State.steerVis;
        syncCabOperator(opHt07);
      }

      const showLv12 = t < GM02_T.shot4Start;
      pickup.root.visible = showLv12;
      if (showLv12) {
        const lvState = applyWheeledSnap(pickup, 'pickup', PICKUP_SPEC, bakedFleet.lv12, t);
        // Pada Shot 3 (55.2 .. 58.2 s), Ir. Raka membuka pintu & naik ke kabin LV 12 lewat VehicleRider asli!
        if (t >= GM02_T.pickupBoard0) {
          opLv12.view.group.visible = true;
          const bDur = opLv12.rider.boardDuration || 2.2;
          const bt = t - GM02_T.pickupBoard0;
          if (bt < bDur) {
            opLv12.rider.state = 'boarding';
            opLv12.rider.access = pickup.access;
            opLv12.rider.t = bt;
            opLv12.rider.steer = 0;
          } else {
            opLv12.rider.seatNow('lv12', pickup.access);
            opLv12.rider.steer = lvState.steerVis;
          }
          syncCabOperator(opLv12);
        } else {
          opLv12.view.group.visible = false;
          pickup.access.door.rotation.y = 0;
        }
      } else {
        opLv12.view.group.visible = false;
      }

      // Apply DR 01 (TrackedPhysics + BlastholeDrillRig)
      {
        const f = clamp(t * BAKE_HZ, 0, bakedFleet.dr01.length - 1);
        const i0 = Math.floor(f);
        const i1 = Math.min(bakedFleet.dr01.length - 1, i0 + 1);
        let u = f - i0;
        const a = bakedFleet.dr01[i0];
        const b = bakedFleet.dr01[i1];
        if (Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]) > 14) u = u < 0.5 ? 0 : 1;
        drillRig.root.visible = a.visible;
        if (a.visible) {
          drillRig.root.position.set(
            lerp(a.pos[0], b.pos[0], u),
            lerp(a.pos[1], b.pos[1], u),
            lerp(a.pos[2], b.pos[2], u)
          );
          _qA.set(a.quat[0], a.quat[1], a.quat[2], a.quat[3]);
          _qB.set(b.quat[0], b.quat[1], b.quat[2], b.quat[3]);
          drillRig.root.quaternion.slerpQuaternions(_qA, _qB, u);
          drillRig.setDrillState({
            depthMeters: lerp(a.depth, b.depth, u),
            rpmAngle: lerp(a.rpmAngle, b.rpmAngle, u),
            jackDeploy: lerp(a.jack, b.jack, u),
            trackMeters: lerp(a.trackMeters, b.trackMeters, u),
          });
        }
        // Cutaway hanya saat mata bor menembus batuan (sebelum rig merayap ke lubang berikutnya)
        const cutDrill = t >= GM02_T.cutawayOpen && t < GM02_T.cutawayClose;
        const cutCharge = t >= GM02_CHG.cut0 && t < GM02_CHG.cut1;
        const cutOn = filmModeActive && (cutDrill || cutCharge);
        cutaway.setOn(cutOn);
        const bitDepth = cutDrill && t < GM02_T.drillDeepDone ? lerp(a.depth, b.depth, u) : 6.8;
        if (cutOn) cutaway.setDepth(bitDepth); // lubang tetap sedalam 6.8 m saat mata bor ditarik / saat pengisian
        // serpihan bor naik spiral di anulus (sisi lubang yang terlihat di bidang potong) lalu tumpah di collar
        const cutsOn = cutDrill && t > GM02_T.drillTouch + 0.3 && t < GM02_T.drillDeepDone && bitDepth > 0.25;
        if (cutsOn) {
          cuttingChips.count = CUT_N;
          for (let i = 0; i < CUT_N; i++) {
            const ph = ((t * (2.2 / Math.max(0.6, bitDepth)) + i / CUT_N) % 1 + 1) % 1;
            const ang = i * 2.39 + t * 7.0;
            const rr = 0.14 + ((i * 7) % 5) * 0.012;
            const yy = BENCH_A_Y - bitDepth + 0.15 + ph * (bitDepth - 0.1);
            const xx = CHG_H.x - Math.abs(Math.cos(ang)) * rr; // setengah anulus di balik bidang potong
            const zz = CHG_H.z + Math.sin(ang) * rr;
            eul.set(ang, ang * 1.7, ph * 4);
            q.setFromEuler(eul);
            mtx.compose(pv.set(xx, yy, zz), q, sv.setScalar(0.7 + ((i * 13) % 6) * 0.1));
            cuttingChips.setMatrixAt(i, mtx);
          }
          cuttingChips.instanceMatrix.needsUpdate = true;
        } else cuttingChips.count = 0;
      }

      // Apply MMU 04 (WheeledPhysics + AnfoLoadingTruck)
      {
        const f = clamp(t * BAKE_HZ, 0, bakedFleet.mmu04.length - 1);
        const i0 = Math.floor(f);
        const i1 = Math.min(bakedFleet.mmu04.length - 1, i0 + 1);
        let u = f - i0;
        const a = bakedFleet.mmu04[i0];
        const b = bakedFleet.mmu04[i1];
        if (Math.hypot(b.pos[0] - a.pos[0], b.pos[2] - a.pos[2]) > 14) u = u < 0.5 ? 0 : 1;
        mmuTruck.root.visible = a.visible;
        if (a.visible) {
          mmuTruck.root.position.set(
            lerp(a.pos[0], b.pos[0], u),
            lerp(a.pos[1], b.pos[1], u),
            lerp(a.pos[2], b.pos[2], u)
          );
          _qA.set(a.quat[0], a.quat[1], a.quat[2], a.quat[3]);
          _qB.set(b.quat[0], b.quat[1], b.quat[2], b.quat[3]);
          mmuTruck.root.quaternion.slerpQuaternions(_qA, _qB, u);
          mmuTruck.setTruckState({
            wheelMeters: lerp(a.wheelMeters, b.wheelMeters, u),
            boomYaw: lerp(a.boomYaw, b.boomYaw, u),
            boomPitch: lerp(a.boomPitch, b.boomPitch, u),
          });
        }
      }

      /* ── 3b. PENGISIAN LUBANG 2: primer turun → selang emulsi masuk & naik bersama kolom → stemming dituang ── */
      {
        const C = GM02_CHG;
        const collarY = BENCH_A_Y;
        const showPrimer = t >= C.primer0 && t < C.cut1;
        primerG.visible = downline.visible = showPrimer;
        if (showPrimer) {
          const dP = 0.3 + smooth(C.primer0, C.primer1, t) * 6.15; // berhenti ±0.35 m di atas dasar (genangan air)
          primerG.position.set(CHG_H.x - 0.05, collarY - dP, CHG_H.z);
          downline.position.set(CHG_H.x - 0.05, collarY + 0.45, CHG_H.z);
          downline.scale.y = dP + 0.45;
        }
        const colH = smooth(C.pump0 + 0.5, C.pump1, t) * 4.5;
        const showHose = mmuTruck.root.visible && t >= C.cut0 - 2.4 && t < C.stem0 + 0.4;
        hoseMesh.visible = showHose;
        if (showHose) {
          let hoseDepth = 0;
          if (t >= C.pump0 && t < C.pump1 + 0.1) hoseDepth = Math.min(6.45, smooth(C.pump0, C.pump0 + 0.5, t) * 6.45, 6.8 - colH - 0.35 + 0.0);
          else if (t >= C.pump1 + 0.1) hoseDepth = Math.max(0, (1 - smooth(C.pump1 + 0.1, C.stem0 + 0.2, t)) * (6.8 - 4.5 - 0.35));
          mmuTruck.root.updateMatrixWorld(true);
          const p0 = _hoseP.set(0, -2.65, -3.75).applyMatrix4(mmuTruck.augerBoom.matrixWorld).clone();
          const gy0 = mineGround(p0.x, p0.z);
          const toC = new THREE.Vector3(CHG_H.x - p0.x, 0, CHG_H.z - p0.z);
          const Lc = toC.length();
          toC.normalize();
          const pts = [
            p0,
            new THREE.Vector3(p0.x + toC.x * 0.25, gy0 + 0.09, p0.z + toC.z * 0.25),
            new THREE.Vector3(p0.x + toC.x * Lc * 0.5 + toC.z * 0.35, collarY + 0.07, p0.z + toC.z * Lc * 0.5 - toC.x * 0.35),
            new THREE.Vector3(CHG_H.x - toC.x * 0.75, collarY + 0.08, CHG_H.z - toC.z * 0.75),
            new THREE.Vector3(CHG_H.x - toC.x * 0.2, collarY + 0.42, CHG_H.z - toC.z * 0.2),
            new THREE.Vector3(CHG_H.x + 0.04, collarY + 0.05, CHG_H.z),
          ];
          if (hoseDepth > 0.1) pts.push(new THREE.Vector3(CHG_H.x + 0.04, collarY - hoseDepth, CHG_H.z));
          const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
          hoseMesh.geometry.dispose();
          hoseMesh.geometry = new THREE.TubeGeometry(curve, 72, 0.045, 7, false);
        }
        const stemOn = t >= C.stem0 && t < C.stem1 + 0.15;
        if (stemOn) {
          const stemTop = collarY - 2.3 + smooth(C.stem0, C.stem1, t) * 2.25;
          stemChips.count = STEMCHIP_N;
          for (let i = 0; i < STEMCHIP_N; i++) {
            const ph = ((t * 1.9 + i / STEMCHIP_N) % 1 + 1) % 1;
            const yy = lerp(collarY + 0.55, stemTop, ph * ph);
            const ang = i * 2.1;
            eul.set(i + ph * 6, i * 1.3, ph * 3);
            q.setFromEuler(eul);
            mtx.compose(pv.set(CHG_H.x - 0.06 + Math.cos(ang) * 0.06, yy, CHG_H.z + Math.sin(ang) * 0.08), q, sv.setScalar(0.8 + (i % 4) * 0.15));
            stemChips.setMatrixAt(i, mtx);
          }
          stemChips.instanceMatrix.needsUpdate = true;
        } else stemChips.count = 0;
      }

      /* ── 4. DEBU MEKANIS KONTAK GIGI BUCKET, COLLAR PENGEBORAN & RODA ANGKUT ── */
      // Debu garukan gigi bucket EX 03 saat tertahan batu keras di Shot 1
      const scraping =
        (t >= 4.9 && t <= 8.2) || (t >= 10.0 && t <= 12.1);
      scrapeDust.forEach((sp, i) => {
        sp.visible = scraping;
        if (!scraping) return;
        const ph = ((t * 2.6 + i / scrapeDust.length) % 1 + 1) % 1;
        sp.position.set(
          ex3State.tip[0] + ph * 1.1,
          ex3State.tip[1] + 0.2 + ph * 1.1,
          ex3State.tip[2] + ((i % 3) - 1) * 0.45
        );
        sp.scale.setScalar(0.55 + ph * 1.55);
        (sp.material as THREE.SpriteMaterial).opacity = 0.5 * (1 - ph);
      });

      // Percikan baja-batu & serpihan dari gigi bucket saat ditekan/digaruk di batuan utuh (shot 1)
      const sparkAmp = t < GM02_T.shot1End ? clamp01((ex3State.shud - 0.2) / 0.6) : 0;
      sparks.forEach((sp, i) => {
        const on = sparkAmp > 0.02;
        sp.visible = on;
        if (!on) return;
        const per = 0.38 + (i % 5) * 0.05;
        const ph = ((t / per + i * 0.618) % 1 + 1) % 1;
        const tt = ph * 0.45;
        const vx = 1.6 + ((i * 37) % 10) * 0.25;
        const vy = 1.2 + ((i * 53) % 10) * 0.32;
        const vz = (((i * 71) % 10) - 4.5) * 0.35;
        sp.position.set(ex3State.tip[0] + 0.12 + vx * tt, ex3State.tip[1] + vy * tt - 4.9 * tt * tt, ex3State.tip[2] + vz * tt);
        sp.scale.setScalar(0.09 + 0.08 * (1 - ph));
        (sp.material as THREE.SpriteMaterial).opacity = sparkAmp * (1 - ph) * (ph < 0.05 ? ph / 0.05 : 1);
      });
      if (sparkAmp > 0.02) {
        toothChips.count = CHIP_N;
        for (let i = 0; i < CHIP_N; i++) {
          const ph = ((t * 1.3 + i / CHIP_N) % 1 + 1) % 1;
          const tt = ph * 0.95;
          eul.set(i + tt * 7, i * 1.9, tt * 5);
          q.setFromEuler(eul);
          mtx.compose(
            pv.set(ex3State.tip[0] + 0.15 + (0.5 + (i % 3) * 0.2) * tt, ex3State.tip[1] + 0.6 * tt - 4.9 * tt * tt, ex3State.tip[2] + ((i % 5) - 2) * 0.18 * tt),
            q,
            sv.setScalar(ph < 0.95 ? 0.6 + (i % 4) * 0.25 : 0.0001)
          );
          toothChips.setMatrixAt(i, mtx);
        }
        toothChips.instanceMatrix.needsUpdate = true;
      } else toothChips.count = 0;
      // Asap knalpot EX 03: tipis saat idle, pekat saat mesin dipaksa (lengan tertahan)
      const engineOn = t < GM02_T.shot1End || (t >= GM02_T.shot5Start && t < GM02_T.shot6Start);
      if (engineOn) {
        exc.root.updateMatrixWorld(true);
        _exh.set(-0.9, 2.32, -1.7).applyMatrix4(exc.house.matrixWorld);
      }
      exhaustPuffs.forEach((sp, i) => {
        sp.visible = engineOn;
        if (!engineOn) return;
        const ph = ((t * 0.75 + i / exhaustPuffs.length) % 1 + 1) % 1;
        sp.position.set(_exh.x + 0.5 * ph, _exh.y + 2.4 * ph, _exh.z + 0.35 * ph);
        sp.scale.setScalar(0.35 + 1.9 * ph);
        (sp.material as THREE.SpriteMaterial).opacity = (0.16 + 0.42 * ex3State.shud) * (1 - ph) * Math.min(1, ph / 0.08);
      });

      // Debu pengeboran HANYA keluar dari bawah rubber dust-skirt collar DR 01 saat mata bor menembus batu!
      const drillingRock =
        drillRig.root.visible &&
        ((t >= GM02_T.drillTouch + 0.3 && t <= GM02_T.drillDeepDone) || (t >= 45.2 && t <= 46.0));
      if (drillingRock) {
        drillRig.root.updateMatrixWorld(true);
        collarWorldPos.copy(drillRig.collarLocal).applyMatrix4(drillRig.root.matrixWorld);
      }
      collarDrillDust.forEach((sp, i) => {
        sp.visible = drillingRock;
        if (!drillingRock) return;
        const ph = ((t * 2.4 + i / collarDrillDust.length) % 1 + 1) % 1;
        const ang = i * 1.9 + t * 0.8;
        const rad = 0.35 + ph * 1.65;
        sp.position.set(
          collarWorldPos.x + Math.cos(ang) * rad,
          BENCH_A_Y + 0.22 + ph * 0.85,
          collarWorldPos.z + Math.sin(ang) * rad
        );
        sp.scale.setScalar(0.5 + ph * 1.45);
        (sp.material as THREE.SpriteMaterial).opacity = 0.46 * (1 - ph);
      });

      /* ── 5. SIMULASI 3 KELAS DEBRIS BLASTING 3D + AWAN DEBU VOLUMETRIK TERTUNDA ── */
      const blastElapsed = t - GM02_T.blast0;
      if (blastElapsed >= 0 && blastElapsed < 7.5) {
        const stepDebrisClass = (
          im: THREE.InstancedMesh,
          specs: typeof heavySpecs,
          grav: number,
          maxFly: number
        ) => {
          im.count = specs.length;
          for (let i = 0; i < specs.length; i++) {
            const d = specs[i];
            const hDet = boreholeVis[d.holeIdx].detTime + 0.1; // bergerak SESUDAH retakan terbentuk!
            const dt = t - hDet;
            if (dt <= 0 || dt > maxFly) {
              mtx.compose(pv.set(0, -500, 0), q.identity(), sv.setScalar(0.0001));
            } else {
              const wx = d.ox + d.vx * dt;
              const wz = d.oz + d.vz * dt;
              const wy = d.oy + d.vy * dt - 0.5 * grav * dt * dt;
              const gy = mineGroundAt(wx, wz, rowProg);
              if (wy <= gy + 0.12) {
                mtx.compose(pv.set(0, -500, 0), q.identity(), sv.setScalar(0.0001));
              } else {
                eul.set(d.rot + dt * d.spin, d.rot * 1.3 + dt * d.spin * 0.7, dt * d.spin * 0.5);
                q.setFromEuler(eul);
                mtx.compose(pv.set(wx, wy, wz), q, sv.setScalar(d.scale));
              }
            }
            im.setMatrixAt(i, mtx);
          }
          im.instanceMatrix.needsUpdate = true;
        };
        stepDebrisClass(heavyBlastMesh, heavySpecs, 11.2, 4.2);
        stepDebrisClass(medBlastMesh, medSpecs, 9.81, 4.8);
        stepDebrisClass(fineBlastMesh, fineSpecs, 8.2, 5.2);
      } else {
        heavyBlastMesh.count = medBlastMesh.count = fineBlastMesh.count = 0;
      }
      // Kilatan collar + semburan stemming + cincin kejut, berurutan sesuai waktu tunda tiap lubang (slow-motion ×10)
      for (const fx of holeFx) {
        const dt = t - fx.det;
        const fOn = dt >= 0 && dt < 0.4;
        fx.flash.visible = fOn;
        if (fOn) {
          const u = dt / 0.4;
          fx.flash.position.set(fx.h.x, fx.h.y + 0.7 + u * 0.8, fx.h.z);
          fx.flash.scale.setScalar(1.6 + 5.5 * Math.sqrt(u));
          (fx.flash.material as THREE.SpriteMaterial).opacity = 0.95 * (1 - u) * (1 - u);
        }
        const rOn = dt >= 0 && dt < 0.8;
        fx.ring.visible = rOn;
        if (rOn) {
          const u = dt / 0.8;
          fx.ring.scale.setScalar(0.6 + 10 * Math.pow(u, 0.6));
          (fx.ring.material as THREE.MeshBasicMaterial).opacity = 0.42 * (1 - u);
        }
        fx.jets.forEach((sp, j) => {
          const dj = dt - j * 0.05;
          const on = dj > 0 && dj < 2.8;
          sp.visible = on;
          if (!on) return;
          const u = dj / 2.8;
          const hgt = 10.5 * (1 - Math.exp(-dj * 2.4)) * (0.75 + j * 0.08);
          sp.position.set(fx.h.x + j * 0.18 + dj * 0.5, fx.h.y + 0.4 + hgt, fx.h.z + (j - 2) * 0.12);
          sp.scale.setScalar(0.7 + 3.4 * Math.sqrt(u) + j * 0.2);
          (sp.material as THREE.SpriteMaterial).opacity = 0.8 * Math.pow(1 - u, 1.3) * smooth(0, 0.06, dj);
        });
      }

      // Awan debu mineral volumetrik: muncul +0.24 s SETELAH batuan bergerak, membubung & mereda perlahan ~16 detik
      blastVolumetricDust.forEach((sp, i) => {
        const d = dustSpecs[i];
        const dt = t - (d.detTime + 0.24);
        const on = dt > 0 && dt < d.life && t < GM02_T.shot5Start;
        sp.visible = on;
        if (!on) return;
        const u = dt / d.life;
        const dragMove = (1 - Math.exp(-dt * 0.55)) * 1.8;
        const wx = d.x0 + d.vx * dragMove + dt * 0.45;
        const wz = d.z0 + d.vz * dragMove + dt * 0.22;
        const wy = Math.max(
          mineGroundAt(wx, wz, rowProg) + 1.2,
          d.y0 + d.vy * dt * (1 - u * 0.35)
        );
        sp.position.set(wx, wy, wz);
        sp.scale.setScalar(d.s0 * 1.25 * (1 + d.grow * Math.pow(u, 0.65)));
        const fadeIn = smooth(0, 0.38, dt);
        const fadeOut = Math.pow(1 - u, 1.45);
        (sp.material as THREE.SpriteMaterial).opacity = 0.72 * fadeIn * fadeOut;
      });

      /* ── 6. BATUAN JATUH DARI BUCKET EX 03 KE BAK HT 09 & DEBU BAK/RODA ── */
      let dropProg = -1;
      if (t >= GM02_T.loadStart && t < GM02_T.truckDepart) {
        const passElapsed = (t - GM02_T.loadStart) % GM02_T.pass1Dur;
        if (passElapsed >= GM02_T.passDump0 && passElapsed <= GM02_T.passDump1) {
          dropProg = (passElapsed - GM02_T.passDump0) / (GM02_T.passDump1 - GM02_T.passDump0);
        }
      }
      if (dropProg >= 0) {
        exc.root.updateMatrixWorld(true);
        bucketWorldPos.set(0, -0.35, 0.55).applyMatrix4(exc.bucket.matrixWorld);
        bucketDropRocks.count = BUCKET_DROP_N;
        for (let i = 0; i < BUCKET_DROP_N; i++) {
          const st = (i / BUCKET_DROP_N) * 0.58;
          const loc = clamp01((dropProg - st) / 0.42);
          if (loc <= 0 || loc >= 1) {
            mtx.compose(pv.set(0, -500, 0), q.identity(), sv.setScalar(0.0001));
          } else {
            const ox = (((i * 37) % 9) - 4) * 0.16;
            const oz = (((i * 53) % 9) - 4) * 0.16;
            const wy = bucketWorldPos.y - 3.2 * loc * loc;
            eul.set(i + loc * 5, i * 1.3, loc * 3);
            q.setFromEuler(eul);
            mtx.compose(
              pv.set(bucketWorldPos.x + ox, wy, bucketWorldPos.z + oz),
              q,
              sv.setScalar(0.45 + ((i * 19) % 6) * 0.08)
            );
          }
          bucketDropRocks.setMatrixAt(i, mtx);
        }
        bucketDropRocks.instanceMatrix.needsUpdate = true;
      } else {
        bucketDropRocks.count = 0;
      }

      dumpBedDust.forEach((sp, i) => {
        const on = dropProg > 0.2 && dropProg < 0.98;
        sp.visible = on;
        if (!on) return;
        const ph = ((dropProg * 1.4 + i / dumpBedDust.length) % 1 + 1) % 1;
        sp.position.set(
          bucketWorldPos.x + Math.cos(i * 2.1) * (0.6 + ph * 1.6),
          FLOOR_Y + 3.2 + ph * 1.7,
          bucketWorldPos.z + Math.sin(i * 2.1) * (0.6 + ph * 1.6)
        );
        sp.scale.setScalar(1.0 + ph * 2.2);
        (sp.material as THREE.SpriteMaterial).opacity = 0.4 * (1 - ph);
      });

      // Debu ban belakang HT 09 saat berakselerasi penuh muatan mendaki ramp
      const movingHaul = showH9 && Math.abs(h9State.speed) > 1.2 && t < GM02_T.shot6Start;
      const h9Yaw = truck.root.rotation.y;
      const fx = Math.sin(h9Yaw);
      const fz = Math.cos(h9Yaw);
      roadDust.forEach((sp, i) => {
        sp.visible = movingHaul;
        if (!movingHaul) return;
        const ph = ((t * 1.9 + i / roadDust.length) % 1 + 1) % 1;
        const back = 4.2 + ph * 8.5;
        const side = (i % 2 ? 1 : -1) * (1.6 + ph * 1.1);
        sp.position.set(
          h9State.pos.x - fx * back + fz * side,
          h9State.pos.y + 0.55 + ph * 1.9,
          h9State.pos.z - fz * back - fx * side
        );
        sp.scale.setScalar(1.6 + ph * 3.8);
        (sp.material as THREE.SpriteMaterial).opacity = 0.36 * (1 - ph);
      });

      /* ── 7. CURAH BIJIH DARI BAK HT 09 (52°) KE SUNKEN PRIMARY GYRATORY CRUSHER (Shot 6) ── */
      const pourOn =
        t >= GM02_T.shot6Start && h9State.bedTilt > 26 * D2R && h9State.payload > 400;
      if (pourOn) {
        crusherPour.count = POUR_N;
        const pt = t - GM02_T.crusherDump0;
        pourData.forEach((p, i) => {
          const life = ((pt / 0.92 + p.t0) % 1 + 1) % 1;
          const fall = life * 0.95;
          const wy = 7.7 - 5.2 * fall * fall;
          const wz = -22.5 + fall * 2.3;
          eul.set(p.r + fall * 6, p.r * 1.4, 0);
          q.setFromEuler(eul);
          mtx.compose(
            pv.set(206 + p.ox * 0.85, wy, wz),
            q,
            sv.setScalar(wy > 3.3 ? p.s : wy > 2.4 ? p.s * (wy - 2.4) / 0.9 : 0.0001) // diremukkan mantel → mengecil
          );
          crusherPour.setMatrixAt(i, mtx);
        });
        crusherPour.instanceMatrix.needsUpdate = true;
      } else {
        crusherPour.count = 0;
      }

      /* ── 8. GELOMBANG GETARAN TEREDAM RINGAN DI SEKITAR GEOPHONE SEISMOGRAF 3D (Tanpa Ring Melayang Saat Blast!) ── */
      const showVibRim = t >= GM02_T.seismoPan + 0.8 && t < GM02_T.shot6End - 2.8;
      vibRings.forEach((ring, i) => {
        ring.visible = showVibRim;
        if (!showVibRim) return;
        const ph = (((t - GM02_T.seismoPan) * 0.38 + i / vibRings.length) % 1 + 1) % 1;
        ring.position.set(
          GM02_BENCH.seismoRimPos.x + 0.68,
          GM02_BENCH.seismoRimPos.y + 0.06,
          GM02_BENCH.seismoRimPos.z + 0.36
        );
        ring.scale.setScalar(0.35 + ph * 2.8);
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.24 * Math.pow(1 - ph, 1.6);
      });
    }

    /* ── 8b. MANTEL GYRATORY BERPUTAR EKSENTRIK + LAMPU HOPPER + CAHAYA ISI LANTAI PIT ── */
    const gyr = t * 2.1 * Math.PI * 2 * 0.25;
    crusherRig.mantle.position.set(206 + Math.cos(gyr) * 0.07, 1.75, -20.2 + Math.sin(gyr) * 0.07);
    crusherRig.mantle.rotation.set(Math.sin(gyr) * 0.035, t * 0.6, -Math.cos(gyr) * 0.035);
    crusherRig.lamp.visible = filmModeActive && t >= GM02_T.shot6Start - 0.5 && t < GM02_T.seismoPan + 2;
    hemi.intensity = 0.78 + (filmModeActive ? 0.32 * smooth(GM02_T.shot5Start - 1, GM02_T.shot5Start, t) * (1 - smooth(GM02_T.shot6Start - 0.5, GM02_T.shot6Start, t)) : 0);

    /* ── 9. OVERLAND CONVEYOR & PABRIK AKTIF ── */
    const len = conv.a.distanceTo(conv.b);
    conv.chunks.count = 70;
    for (let i = 0; i < 70; i++) {
      const s = ((i * (len / 70) + t * 3.2) % len) / len;
      pv.copy(conv.a).lerp(conv.b, s);
      pv.y += 0.32;
      eul.set(i, i * 1.7, 0);
      q.setFromEuler(eul);
      mtx.compose(pv, q, sv.setScalar(0.7 + ((i * 37) % 10) / 20));
      conv.chunks.setMatrixAt(i, mtx);
    }
    conv.chunks.instanceMatrix.needsUpdate = true;
    plant.sag.rotation.x = t * 1.35;
    plant.ball.rotation.x = t * 1.85;
    plant.agitators.forEach((a, i) => (a.rotation.y = t * 1.6 + i));
  };

  filmAnimators.add(animate);
  animate(0);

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
    filmAnimators.delete(animate);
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
      if (m.geometry) m.geometry.dispose();
      const mm = m.material;
      if (Array.isArray(mm)) mm.forEach((x) => mats.add(x));
      else if (mm) mats.add(mm);
    });
    mats.forEach((m) => m.dispose());
    cloudTex.dispose();
    sun.shadow.map?.dispose();
  };

  const setFilmMode = (on: boolean) => {
    if (filmModeActive === on) return;
    filmModeActive = on;
    if (!on) {
      dynTerrain.updateBlastDeformation([0, 0, 0, 0]);
      for (const o of [
        exc.root,
        excSectorB.root,
        truck.root,
        truck2.root,
        truck3.root,
        truck4.root,
        pickup.root,
        drillRig.root,
        mmuTruck.root,
        holesRoot,
        boundaryGroup,
        muckGroup,
        opExc03.view.group,
        opExc02.view.group,
        opHt09.view.group,
        opHt07.view.group,
        opHt11.view.group,
        opHt14.view.group,
        opLv12.view.group,
      ]) {
        o.visible = false;
      }
      heavyBlastMesh.count = medBlastMesh.count = fineBlastMesh.count = 0;
      bucketDropRocks.count = crusherPour.count = 0;
      for (const pool of [
        scrapeDust,
        collarDrillDust,
        dumpBedDust,
        roadDust,
        blastVolumetricDust,
      ]) {
        pool.forEach((s) => (s.visible = false));
      }
      vibRings.forEach((r) => (r.visible = false));
    } else {
      animate(lastFilmT);
    }
  };
  filmModeActive = true;
  setFilmMode(false);

  return {
    group,
    walkables: [terrainMesh],
    hemi,
    sun,
    rim,
    targetMarker,
    setTheme,
    setFilmMode,
    dispose,
  };
}
