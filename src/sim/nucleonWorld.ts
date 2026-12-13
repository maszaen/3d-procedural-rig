/**
 * nucleonWorld.ts — Master Open-World Siang Hari GTA-Scale (`nucleon_metro`).
 *
 * Fitur utama:
 *   • 100% Siang Hari (`/sky/sky_day_4k.jpg` skybox & `scene.environment` PBR, nol mode malam, nol overlay 2D).
 *   • 100% Mesh Bertekstur PBR + Bump Map.
 *   • Jalan Tol Super Panjang 2,4 km (6 lajur terbagi median beton + guardrail + 8 gantry penunjuk arah).
 *   • 172 Billboard Dua-Sisi dari 150 Desain Prosedural Berbeda (termasuk Hero `NUCLEON X-1`).
 *   • Sisi Kiri: Gunung Besar Crestwood (±162 m) dengan jalan aspal berkelok berpita + Mansion Mewah di dataran +42 m,
 *     serta Kota Metropolis Jauh (64 gedung unik lintas 11 arketipe & jaringan jalan kota penuh).
 *   • Sisi Kanan: Bandara Internasional Penuh Detail (RWY 1.080 m, Terminal Gelombang, 4 Garbarata, ATC, Hanggar VIP).
 *   • 100% Fisika Asli: Terrain heightfield + `StaticCollider` + `WheeledPhysics` untuk armada & 14 lalu lintas aktif.
 */
import * as THREE from 'three';
import type { World, SceneTheme } from './world';
import type { RigmoMapSpec } from './customMap';
import type { Terrain } from './terrain';
import { filmAnimators, type FilmAnimator } from './filmAnimators';
import {
  groundDetailTex,
  groundBump,
  concreteTex,
  steelTex,
  barkTex,
  leafTex,
  texMat,
} from './vehicles/textures';
import {
  highwayAsphaltTex,
  urbanAvenueTex,
  mountainAsphaltTex,
  intersectionAsphaltTex,
  sidewalkTileTex,
  asphaltBumpTex,
  crosswalkPaverTex,
  billboardAdTex,
  gantrySignTex,
  nwTexMat,
} from './nucleonTextures';
import {
  buildBillionaireGT,
  buildNucleonX1,
  buildElectricFastback,
  buildGasolineSedan,
  buildLuxurySUV,
  buildHighwaySemiTruck,
  buildLuxurySmartphone,
  GT_SPEC,
  NUCLEON_X1_SPEC,
  EV_SPEC,
  SEDAN_SPEC,
  SUV_SPEC,
  SEMI_SPEC,
} from './vehicles/nucleonVehicles';
import { WheeledVehicle, type VehicleSpawn } from './vehicles/vehicleManager';
import { WheeledPhysics, type StaticCollider } from './vehicles/vehiclePhysics';
import { VehicleRider } from './vehicles/riderAnim';
import { StickmanView } from './view';
import { FaceRig } from './face';
import type { Rig } from './rig';
import { solveTwoBone } from './mathx';
import { createWorldPose, rebuildDerivedJoints } from './worldPose';
import { CAST } from '../studio/cast';
import { Wardrobe } from '../studio/models';
import {
  buildNucleonCity,
  CITY_NS_X,
  CITY_EW_Z,
  MANSION_POS,
  type CityBuildCtx,
} from './nucleonCity';
import { buildNucleonAirport } from './nucleonAirport';
import { buildNucleonCoastal, coastalGroundHeight } from './nucleonCoastal';
import { NW_S02_ID } from './nucleonShowroomProps';
import { buildNucleonScene03Stage, NW_S03_ID } from './nucleonScene03Stage';
import { buildNucleonScene04Stage, NW_S04_ID } from './nucleonScene04Stage';

export const NUCLEON_WORLD_MAP_ID = 'nucleon_metro';

export const NW_S01_T = {
  signalStart: 43.2,
  pullOverStart: 44.2,
  parkedAt: 50.8,
  phoneLiftStart: 50.2,
  phoneRaised: 51.6,
  duration: 68.0,
} as const;

/* ═══════════════════════ Utilitas Matematika & Noise Deterministik ═══════════════════════ */

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function hash2(ix: number, iz: number): number {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function vnoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return (a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz) * 2 - 1;
}

function fbm(x: number, z: number, oct: number): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f, z * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}

function ridged(x: number, z: number, oct: number): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    const n = 1 - Math.abs(vnoise(x * f + 17.3 * i, z * f - 9.1 * i));
    s += a * n * n;
    f *= 2.08;
    a *= 0.5;
  }
  return s;
}

/* ═══════════════════════ Jalur Jalan Gunung Berkelok Crestwood ═══════════════════════ */

const MTN_WAYPOINTS: Array<[number, number, number]> = [
  [18.5, -640, 0.0], // Menyatu langsung ke bahu aspal tol timur
  [46, -640, 0.0],
  [84, -616, 4.2],
  [132, -562, 12.2],
  [184, -498, 21.5],
  [214, -442, 30.8],
  [196, -390, 38.6],
  [214, -350, MANSION_POS.y], // Gerbang & Pelataran Mansion (+42.0 m)
  [208, -296, 37.2],
  [172, -236, 24.5],
  [162, -168, 12.2],
  [204, -108, 3.2],
  [230, -82, 0.0],
  [245, -66, 0.0], // Berhenti tepat di tepi bantalan persimpangan kota (245, -60) tanpa menonjol ke tengah simpang!
];

interface RoadSample {
  x: number;
  z: number;
  y: number;
}

let cachedMtnSamples: RoadSample[] | null = null;
function getMountainRoadSamples(): RoadSample[] {
  if (cachedMtnSamples) return cachedMtnSamples;
  const curve = new THREE.CatmullRomCurve3(
    MTN_WAYPOINTS.map(([x, z, y]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal'
  );
  const pts = curve.getSpacedPoints(148);
  // Clamp ketat y >= 0 agar spline Catmull-Rom TIDAK PERNAH melesak ke bawah rumput datar (y < 0)!
  cachedMtnSamples = pts.map((p, idx) => ({
    x: p.x,
    z: p.z,
    y: idx < 5 || idx > pts.length - 6 ? 0 : Math.max(0, p.y),
  }));
  return cachedMtnSamples;
}

function nearestMtnRoad(x: number, z: number): { dist: number; y: number } {
  if (x < 10 || x > 268 || z < -668 || z > -42) return { dist: 999, y: 0 };
  const samples = getMountainRoadSamples();
  let bestD2 = Infinity;
  let bestY = 0;
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const bx = b.x - a.x;
    const bz = b.z - a.z;
    const L2 = bx * bx + bz * bz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * bx + (z - a.z) * bz) / L2));
    const dx = x - (a.x + bx * t);
    const dz = z - (a.z + bz * t);
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestY = lerp(a.y, b.y, t);
    }
  }
  return { dist: Math.sqrt(bestD2), y: bestY };
}

/* ═══════════════════════ Fungsi Medan Analitik Tunggal `nucleonWorldGround` ═══════════════════════ */

function rawMountainHeight(x: number, z: number): number {
  if (x < 68 || x > 880 || z < -980 || z > -55) return 0;

  // Domain warp agar punggungan gunung alami (bukan kerucut buatan)
  const wx = x + 44 * fbm(x / 180 + 2.3, z / 180 - 1.4, 3);
  const wz = z + 44 * fbm(x / 180 - 4.1, z / 180 + 3.2, 3);

  const dMain = Math.hypot((wx - 475) / 1.15, (wz + 470) / 0.95);
  const dNorth = Math.hypot((wx - 585) / 1.0, (wz + 650) / 0.9);
  const dWest = Math.hypot((wx - 325) / 0.9, (wz + 540) / 0.85);

  let h =
    160 * Math.exp(-Math.pow(dMain / 215, 2)) +
    114 * Math.exp(-Math.pow(dNorth / 155, 2)) +
    46 * Math.exp(-Math.pow(dWest / 120, 2));

  if (h > 1.0) {
    const belt = smooth(4, 35, h);
    h += 38 * (ridged(wx / 120, wz / 120, 4) - 0.42) * belt;
    h += 11 * (ridged(wx / 46, wz / 46, 3) - 0.45) * belt;
    h += 4.5 * fbm(x / 24, z / 24, 3) * belt;
  }

  // Perataan halus di tepi koridor Tol (x < 98), Kota Selatan (z > -84), & utara jauh (z < -880)
  const edgeMask =
    smooth(68, 125, x) *
    (1 - smooth(740, 875, x)) *
    (1 - smooth(-135, -72, z)) *
    smooth(-960, -820, z);

  h = Math.max(0, h * edgeMask);

  // Perbukitan jauh di sisi kanan paling barat (-x < -760) agar cakrawala tidak kosong
  return h;
}

export function nucleonWorldGround(x: number, z: number): number {
  let h = rawMountainHeight(x, z);

  // Bukit latar jauh di luar bandara (-x jauh) & di belakang kota (+x jauh)
  if (x < -730 && x > -1350 && Math.abs(z) < 1100) {
    const rx = smooth(-730, -900, x) * (1 - smooth(-1180, -1350, x));
    const rz = 1 - smooth(850, 1100, Math.abs(z));
    const bgRidge = 64 * ridged(x / 180, z / 180, 3) * rx * rz;
    h = Math.max(h, bgRidge);
  }

  // Perbaikan ketinggian teluk pesisir & pulau pribadi
  h = coastalGroundHeight(x, z, h);

  if (x < 62 || x > 890 || z < -990 || z > -50) return h;

  // Dataran teras datar Mansion di bukit Crestwood (+265, -350, +42.0 m)
  const dxM = Math.max(0, Math.abs(x - MANSION_POS.x) - 48);
  const dzM = Math.max(0, Math.abs(z - MANSION_POS.z) - 43);
  const dM = Math.hypot(dxM, dzM);
  if (dM < 28) {
    const wM = 1 - smooth(2, 28, dM);
    h = lerp(h, MANSION_POS.y, wM);
  }

  // Potongan bangku jalan gunung sangat lebar (13.5 m datar + 30 m tanggul landai) terbenam -0.32 m di bawah permukaan aspal
  // agar TIDAK ADA satupun segitiga grid medan (7 m) yang bisa menembus atau bergerigi di tepi aspal!
  const mr = nearestMtnRoad(x, z);
  if (mr.dist < 44.0) {
    const wR = 1 - smooth(13.5, 44.0, mr.dist);
    const benchY = mr.y > 0.45 ? mr.y - 0.34 : mr.y;
    h = lerp(h, benchY, wR);
  }

  return h;
}

/* ═══════════════════════ Daftar Fisik Kendaraan & Collider Statis ═══════════════════════ */

export const NW_VEHICLE_SPAWNS: VehicleSpawn[] = [
  {
    kind: 'pickup',
    x: 8.5,
    z: -380,
    headingDeg: 0,
    label: 'Aurelia Grand Tourer V12',
    customWheeled: { build: () => buildBillionaireGT(0x162436, 'BILLIONAIRE'), spec: GT_SPEC, camH: 1.35, camDist: 7.4 },
  },
  {
    kind: 'pickup',
    x: 54.0,
    z: 240,
    headingDeg: 0,
    label: 'Nucleon X-1 Concept',
    customWheeled: { build: () => buildNucleonX1(0xdbe3ec, 'SHOWROOM'), spec: NUCLEON_X1_SPEC, camH: 1.4, camDist: 7.6 },
  },
  {
    kind: 'pickup',
    x: -44.0,
    z: 245,
    headingDeg: 0,
    label: 'Solaris EV Fastback',
    customWheeled: { build: () => buildElectricFastback(0x2563eb, 'EV-HUB'), spec: EV_SPEC, camH: 1.4, camDist: 7.2 },
  },
  {
    kind: 'pickup',
    x: -44.0,
    z: 165,
    headingDeg: 0,
    label: 'Kronos 2.5T Sedan',
    customWheeled: { build: () => buildGasolineSedan(0x991b1b, 'SPBU-CAR'), spec: SEDAN_SPEC, camH: 1.38, camDist: 7.2 },
  },
  {
    kind: 'pickup',
    x: 24.0,
    z: -640,
    headingDeg: 78,
    label: 'Crestwood Reserve SUV',
    customWheeled: { build: () => buildLuxurySUV(0x1e293b, 'CREST-SUV'), spec: SUV_SPEC, camH: 1.65, camDist: 8.2 },
  },
  {
    kind: 'pickup',
    x: -95.0,
    z: -60,
    headingDeg: -90,
    label: 'Heavy Semi Fuel Tanker',
    customWheeled: { build: () => buildHighwaySemiTruck('tanker', 0xb91c1c, 'TANK-01'), spec: SEMI_SPEC, camH: 2.6, camDist: 16.5 },
  },
];

let cachedColliders: StaticCollider[] | null = null;
export function getNucleonColliders(): StaticCollider[] {
  if (cachedColliders) return cachedColliders;
  const cols: StaticCollider[] = [];
  const ctx: CityBuildCtx = { group: null, terrain: null, colliders: cols, groundAt: nucleonWorldGround };
  buildNucleonCity(ctx);
  buildNucleonAirport(ctx);
  buildNucleonCoastal(ctx);
  cachedColliders = cols;
  return cols;
}
export const NW_COLLIDERS: StaticCollider[] = getNucleonColliders();

export function registerNucleonTerrainPhysics(terrain: Terrain) {
  const dummyCols: StaticCollider[] = [];
  const ctx: CityBuildCtx = { group: null, terrain, colliders: dummyCols, groundAt: nucleonWorldGround };
  buildNucleonCity(ctx);
  buildNucleonAirport(ctx);
  buildNucleonCoastal(ctx);
}

/* ═══════════════════════ Indeks Grid Spasial Collider (100% Akurat, 50x Lebih Cepat) ═══════════════════════ */

function buildColliderGrid(cols: StaticCollider[], cell = 64) {
  const map = new Map<number, StaticCollider[]>();
  const key = (ix: number, iz: number) => ((ix + 4096) << 13) | (iz + 4096);
  for (const c of cols) {
    const rad = c.kind === 'cyl' ? c.r + 8 : Math.hypot(c.hx, c.hz) + 8;
    const x0 = Math.floor((c.cx - rad) / cell);
    const x1 = Math.floor((c.cx + rad) / cell);
    const z0 = Math.floor((c.cz - rad) / cell);
    const z1 = Math.floor((c.cz + rad) / cell);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = key(ix, iz);
        let arr = map.get(k);
        if (!arr) {
          arr = [];
          map.set(k, arr);
        }
        arr.push(c);
      }
    }
  }
  const empty: StaticCollider[] = [];
  return (x: number, z: number) => map.get(key(Math.floor(x / cell), Math.floor(z / cell))) ?? empty;
}

/* ═══════════════════════ Simulasi Fisika 120 Hz Mobil Utama Triliuner (`BillionaireGT`) ═══════════════════════ */

export interface HeroGtSnap {
  pos: [number, number, number];
  quat: [number, number, number, number];
  steer: number;
  speed: number;
  wheels: Array<{ len: number; steer: number; spin: number }>;
}

const HERO_BAKE_HZ = 60;
let cachedHeroSnaps: HeroGtSnap[] | null = null;

interface BakedTrafficPose {
  pos: [number, number, number];
  quat: [number, number, number, number];
  steer: number;
  spin: number[];
}
let cachedTrafficBake: BakedTrafficPose[][] | null = null;

/** Pre-simulasi deterministik 120 Hz memakai `WheeledPhysics` + `NW_COLLIDERS` asli dengan kecepatan tol kencang ~122 km/jam. */
export function getHeroGtSnaps(): HeroGtSnap[] {
  if (cachedHeroSnaps) return cachedHeroSnaps;
  const groundQ = { heightAt: nucleonWorldGround };
  const queryCols = buildColliderGrid(NW_COLLIDERS);
  // Mulai alami dari z = -1110, akselerasi fisik 4.5 dtk → stabil 34.0 m/s (~122 km/jam) di z ≈ -1020 saat t = 0
  // Pada t = 9.2..13.2 s melaju tepat mendekati Hero Billboard #1 (z = -515); pada t = 44.2..50.8 s menepi ke bahu tol & berhenti di z = +585 (65 m di DEPAN Hero Billboard #2 di z = +650!)
  const phys = new WheeledPhysics(GT_SPEC, 9.0, -1110, 0, groundQ);
  const stepDt = 1 / 120;

  const stepCruise = (t: number) => {
    const p = phys.body.pos;
    // Lajur tengah x = +9.0 selama cruise 122 km/jam, lalu sein kanan → pindah mulus ke bahu darurat tol x = +17.9 & rem fisik hingga z ≈ +585
    const uPull = t < NW_S01_T.pullOverStart ? 0 : Math.min(1, (t - NW_S01_T.pullOverStart) / 4.4);
    const sPull = uPull * uPull * (3 - 2 * uPull);
    const wantX = 9.0 + (17.9 - 9.0) * sPull;
    const lookZ = p.z + Math.max(14.0, phys.speed * 0.85);
    const wantHeading = Math.atan2(wantX - p.x, lookZ - p.z);
    let hErr = wantHeading - phys.body.heading();
    while (hErr > Math.PI) hErr -= Math.PI * 2;
    while (hErr < -Math.PI) hErr += Math.PI * 2;

    const steer = t >= NW_S01_T.parkedAt ? 0 : Math.max(-0.46, Math.min(0.46, -hErr * 1.85));

    let throttle = 0;
    let brake = 0;
    let handbrake = false;
    if (t >= NW_S01_T.parkedAt - 0.1 || (t >= NW_S01_T.pullOverStart && p.z >= 584.8)) {
      brake = 0.95;
      handbrake = true;
    } else if (t >= NW_S01_T.pullOverStart) {
      const remDist = Math.max(0.5, 585.0 - p.z);
      const wantSpd = Math.min(34.0, Math.max(0.5, Math.sqrt(remDist * 10.6)));
      if (phys.speed > wantSpd + 0.3) brake = Math.min(0.92, (phys.speed - wantSpd) * 0.14);
      else if (phys.speed < wantSpd - 0.3) throttle = Math.min(0.45, (wantSpd - phys.speed) * 0.1);
    } else {
      const spdErr = 34.0 - phys.speed;
      if (spdErr > 0.1) throttle = Math.min(1.0, spdErr * 0.22);
      else if (spdErr < -0.3) brake = Math.min(0.35, -spdErr * 0.1);
    }

    phys.step(stepDt, { throttle, brake, steer, handbrake }, groundQ, queryCols(p.x, p.z));
  };

  // Warm-up fisika alami 4.5 dtk (akselerasi murni 0 → 122 km/jam tanpa teleportasi posisi)
  for (let w = 0; w < 540; w++) {
    stepCruise(-4.5 + w * stepDt);
  }

  const totalSamples = Math.ceil((NW_S01_T.duration + 2) * HERO_BAKE_HZ);
  const snaps: HeroGtSnap[] = [];
  for (let i = 0; i <= totalSamples; i++) {
    const t = i / HERO_BAKE_HZ;
    snaps.push({
      pos: [phys.body.pos.x, phys.body.pos.y, phys.body.pos.z],
      quat: [phys.body.quat.x, phys.body.quat.y, phys.body.quat.z, phys.body.quat.w],
      steer: phys.steer,
      speed: phys.speed,
      wheels: phys.ws.map((w) => ({ len: w.prevLen, steer: w.steerAngle, spin: w.spin })),
    });
    for (let s = 0; s < 2; s++) stepCruise(t + s * stepDt);
  }
  cachedHeroSnaps = snaps;
  return snaps;
}

const _hPos = new THREE.Vector3();
const _hQuat = new THREE.Quaternion();
const _hQ2 = new THREE.Quaternion();
const _hOff = new THREE.Vector3();

/** Evaluasi posisi dunia presisi titik lokal pada `BillionaireGT` di detik `t` dari buffer fisika `120 Hz`. */
export function heroGtWorldAt(t: number, localOffset: [number, number, number] = [0, 0, 0]): [number, number, number] {
  const snaps = getHeroGtSnaps();
  const f = Math.max(0, Math.min(snaps.length - 1, t * HERO_BAKE_HZ));
  const i0 = Math.floor(f);
  const i1 = Math.min(snaps.length - 1, i0 + 1);
  const u = f - i0;
  const a = snaps[i0];
  const b = snaps[i1];
  _hPos.set(lerp(a.pos[0], b.pos[0], u), lerp(a.pos[1], b.pos[1], u), lerp(a.pos[2], b.pos[2], u));
  _hQuat.set(...a.quat);
  _hQ2.set(...b.quat);
  _hQuat.slerp(_hQ2, u);
  _hOff.set(localOffset[0], localOffset[1], localOffset[2]).applyQuaternion(_hQuat).add(_hPos);
  return [_hOff.x, _hOff.y, _hOff.z];
}

/* ═══════════════════════ Builder Dunia Terbuka Utama `createNucleonWorld` ═══════════════════════ */

interface TrafficUnit {
  veh: WheeledVehicle;
  waypoints: Array<[number, number, number]>; // [x, z, targetSpeed]
  wpIdx: number;
}

export function createNucleonWorld(scene: THREE.Scene, _spec: RigmoMapSpec): World {
  const group = new THREE.Group();
  group.name = 'NucleonOpenWorld';
  scene.add(group);
  const walkables: THREE.Object3D[] = [];
  const runtimeColliders: StaticCollider[] = [];

  /* ── 1. Pencahayaan Siang Cerah (Tanpa Malam Hari) ── */
  const hemi = new THREE.HemisphereLight(0xf6f2e8, 0x625c50, 1.05);
  hemi.position.set(0, 180, 0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff3de, 2.25);
  sun.position.set(320, 480, -240);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -280;
  sc.right = 280;
  sc.top = 280;
  sc.bottom = -280;
  sc.near = 20;
  sc.far = 1200;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  const rim = new THREE.DirectionalLight(0xdce8f8, 0.42);
  rim.position.set(-280, 160, 320);
  scene.add(rim);

  /* ── 2. Mesh Medan Kontinu + Gunung Crestwood + Teluk Pantai Barat-Selatan (100% Bertekstur) ── */
  const terrainX0 = -1140;
  const terrainX1 = 880;
  const terrainZ0 = -1420;
  const terrainZ1 = 1240;
  const W = terrainX1 - terrainX0;
  const D = terrainZ1 - terrainZ0;
  const segX = Math.round(W / 7);
  const segZ = Math.round(D / 7);

  const tGeo = new THREE.PlaneGeometry(W, D, segX, segZ);
  tGeo.rotateX(-Math.PI / 2);
  const tPos = tGeo.attributes.position as THREE.BufferAttribute;
  const tUv = tGeo.attributes.uv as THREE.BufferAttribute;
  const tCol = new Float32Array(tPos.count * 3);
  const cxT = (terrainX0 + terrainX1) * 0.5;
  const czT = (terrainZ0 + terrainZ1) * 0.5;

  const cTurf = new THREE.Color(0x52783a);
  const cDryGrass = new THREE.Color(0x738448);
  const cForest = new THREE.Color(0x3a5d29);
  const cRock = new THREE.Color(0x7c766d);
  const cPeak = new THREE.Color(0x9b978f);
  const cShoulder = new THREE.Color(0x888175);
  const cSand = new THREE.Color(0xdcc79e);
  const tmpC = new THREE.Color();

  const hArr = new Float32Array(tPos.count);
  for (let i = 0; i < tPos.count; i++) {
    const wx = tPos.getX(i) + cxT;
    const wz = tPos.getZ(i) + czT;
    const h = nucleonWorldGround(wx, wz);
    hArr[i] = h;
    tPos.setY(i, h);
    tUv.setXY(i, wx / 14, wz / 14);
  }
  const colsW = segX + 1;
  for (let i = 0; i < tPos.count; i++) {
    const wx = tPos.getX(i) + cxT;
    const wz = tPos.getZ(i) + czT;
    const h = hArr[i];
    const ix = i % colsW;
    const iz = Math.floor(i / colsW);
    const hx = ix < segX ? Math.abs(hArr[i + 1] - h) : 0;
    const hz = iz < segZ ? Math.abs(hArr[i + colsW] - h) : 0;
    const n = vnoise(wx / 26, wz / 26) * 0.5 + 0.5;
    const slopeEst = Math.max(hx, hz) / 7;

    if (h < 1.8 && wx < -310 && wz < -610) {
      tmpC.copy(cSand).lerp(cDryGrass, smooth(0.4, 1.8, h) * 0.55);
    } else if (h > 4.0) {
      tmpC.copy(cForest).lerp(cDryGrass, n * 0.5);
      if (slopeEst > 0.42 || h > 95) tmpC.lerp(cRock, smooth(0.35, 0.78, Math.max(slopeEst, (h - 70) / 80)));
      if (h > 132) tmpC.lerp(cPeak, smooth(132, 162, h) * 0.75);
    } else {
      tmpC.copy(cTurf).lerp(cDryGrass, n * 0.45);
      if (Math.abs(wx) < 34 || (wx > 35 && wx < 680 && wz > -95 && wz < 935)) {
        tmpC.lerp(cShoulder, 0.35);
      }
    }
    tCol[i * 3] = tmpC.r;
    tCol[i * 3 + 1] = tmpC.g;
    tCol[i * 3 + 2] = tmpC.b;
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  tGeo.computeVertexNormals();

  const terrainMat = texMat(groundDetailTex(), {
    rough: 0.96,
    metal: 0,
    bump: groundBump(),
    bumpScale: 0.9,
  });
  terrainMat.vertexColors = true;

  const terrainMesh = new THREE.Mesh(tGeo, terrainMat);
  terrainMesh.position.set(cxT, 0, czT);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  walkables.push(terrainMesh);

  // Sabuk tanah terluar di bawah dasar teluk pesisir (-7.2 m) agar cakrawala tetap terisi tanpa menutupi laut
  const skirtMat = texMat(groundDetailTex(), { rough: 0.98, metal: 0, color: 0x5c7c44, repeat: [180, 180] });
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(6400, 6400), skirtMat);
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.set(0, -7.2, 0);
  skirt.receiveShadow = true;
  group.add(skirt);

  /* ── 3. Jalan Tol Super Panjang 2,4 km + Arteri Bandara + Jaringan Jalan Kota ── */
  const ab = asphaltBumpTex();
  const hwyMat = nwTexMat(highwayAsphaltTex(), {
    rough: 0.88,
    metal: 0.05,
    bump: ab,
    bumpScale: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const aveMat = nwTexMat(urbanAvenueTex(4), {
    rough: 0.88,
    metal: 0.05,
    bump: ab,
    bumpScale: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mtnRoadMat = nwTexMat(mountainAsphaltTex(), {
    rough: 0.9,
    metal: 0.04,
    bump: ab,
    bumpScale: 0.4,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const xwalkMat = nwTexMat(crosswalkPaverTex(), {
    rough: 0.88,
    metal: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const juncMat = nwTexMat(intersectionAsphaltTex(), {
    rough: 0.88,
    metal: 0.04,
    bump: ab,
    bumpScale: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const concreteMat = texMat(concreteTex(), { rough: 0.86, metal: 0.05 });
  const steelMat = texMat(steelTex(false), { rough: 0.36, metal: 0.72 });
  const steelDarkMat = texMat(steelTex(true), { rough: 0.46, metal: 0.64 });

  const roadMatCache = new Map<string, THREE.Material>();
  const addRoadPlane = (mat: THREE.Material, w: number, d: number, cx: number, cz: number, y: number, repX: number, repY: number, rotZ = 0) => {
    const key = `${mat.uuid}_${repX}_${repY}`;
    let m = roadMatCache.get(key) as THREE.MeshStandardMaterial | undefined;
    if (!m) {
      m = (mat as THREE.MeshStandardMaterial).clone();
      if (m.map) {
        m.map = m.map.clone();
        m.map.repeat.set(repX, repY);
        m.map.needsUpdate = true;
      }
      if (m.bumpMap) {
        m.bumpMap = m.bumpMap.clone();
        m.bumpMap.repeat.set(repX, repY);
        m.bumpMap.needsUpdate = true;
      }
      roadMatCache.set(key, m);
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rotZ;
    mesh.position.set(cx, y, cz);
    mesh.receiveShadow = true;
    group.add(mesh);
    walkables.push(mesh);
  };

  // Dua jalur tol 3-lajur terpisah (2,6 km: z ∈ [-1380, +1220]) + BAHU JALAN DARURAT PENUH 3,8 m + KERB & TROTOAR PENUH DI KEDUA SISI!
  addRoadPlane(hwyMat, 14.5, 2600, 9.0, -80, 0.035, 1, 152, 0);
  addRoadPlane(hwyMat, 14.5, 2600, -9.0, -80, 0.035, 1, 152, Math.PI);
  // Bahu darurat aspal kontinu sepanjang 2,6 km (x ∈ [+16.2..+20.2] & x ∈ [-20.2..-16.2]) + bahu dalam median
  addRoadPlane(juncMat, 4.0, 2600, 18.2, -80, 0.034, 1, 180, 0);
  addRoadPlane(juncMat, 4.0, 2600, -18.2, -80, 0.034, 1, 180, 0);
  addRoadPlane(juncMat, 3.6, 2600, 0, -80, 0.033, 1, 180, 0);
  for (const tz of [-1355, 1165]) {
    addRoadPlane(juncMat, 40, 44, 0, tz, 0.034, 3, 3);
  }

  // Bukaan median tengah, kerb, trotoar berubin, & guardrail pembatas tol penuh sepanjang 2,6 km
  const crossingsZ = [-520, -60, 420, 780];
  const splitBarrierSpans = (gaps: number[], halfGap = 15): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    let cz = -1340;
    for (const gp of gaps) {
      if (gp - halfGap > cz + 4) out.push([cz, gp - halfGap]);
      cz = Math.max(cz, gp + halfGap);
    }
    if (1150 > cz + 4) out.push([cz, 1150]);
    return out;
  };
  const sidewalkMat = nwTexMat(sidewalkTileTex(14), { rough: 0.86, metal: 0.03, repeat: [1, 24] });

  for (const [zA, zB] of splitBarrierSpans([-1340, -520, -60, 180, 420, 780, 1150], 18)) {
    const len = zB - zA;
    const mid = (zA + zB) * 0.5;
    const jersey = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, len), concreteMat);
    jersey.position.set(0, 0.475, mid);
    jersey.castShadow = true;
    jersey.receiveShadow = true;
    group.add(jersey);
    runtimeColliders.push({ kind: 'box', cx: 0, cz: mid, hx: 0.58, hz: len * 0.5, yaw: 0, y0: 0, y1: 1.0 });
  }

  // Sisi timur: kerb beton + guardrail baja + trotoar pejalan kaki 2,8 m kontinu (hanya terputus di bukaan simpang jalan)
  const eastGaps = [-1340, -640, -520, -60, 60, 180, 300, 420, 540, 660, 780, 900, 1150];
  for (const [zA, zB] of splitBarrierSpans(eastGaps, 16)) {
    const len = zB - zA;
    const mid = (zA + zB) * 0.5;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, len), concreteMat);
    curb.position.set(20.35, 0.11, mid);
    curb.receiveShadow = true;
    group.add(curb);
    const sw = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, len), sidewalkMat);
    sw.position.set(21.95, 0.09, mid);
    sw.receiveShadow = true;
    group.add(sw);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, len), steelMat);
    rail.position.set(20.4, 0.7, mid);
    rail.castShadow = true;
    group.add(rail);
    for (let pz = zA + 4; pz <= zB - 4; pz += 14) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), steelDarkMat);
      post.position.set(20.46, 0.44, pz);
      group.add(post);
    }
  }
  // Sisi barat: kerb beton + guardrail baja + trotoar 2,8 m kontinu (terputus hanya di exit bandara/VIP/SPBU/EV)
  const westGaps = [-1340, -520, -330, -60, 165, 245, 420, 538, 780, 1150];
  for (const [zA, zB] of splitBarrierSpans(westGaps, 16)) {
    const len = zB - zA;
    const mid = (zA + zB) * 0.5;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, len), concreteMat);
    curb.position.set(-20.35, 0.11, mid);
    curb.receiveShadow = true;
    group.add(curb);
    const sw = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, len), sidewalkMat);
    sw.position.set(-21.95, 0.09, mid);
    sw.receiveShadow = true;
    group.add(sw);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, len), steelMat);
    rail.position.set(-20.4, 0.7, mid);
    rail.castShadow = true;
    group.add(rail);
    for (let pz = zA + 4; pz <= zB - 4; pz += 14) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), steelDarkMat);
      post.position.set(-20.46, 0.44, pz);
      group.add(post);
    }
  }

  // Lampu Jalan Tol setiap 55 m sepanjang 2,6 km
  for (let lz = -1320; lz <= 1160; lz += 55) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 9.2, 8), steelDarkMat);
    post.position.set(0, 4.6, lz);
    group.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 0.16), steelMat);
    arm.position.set(0, 9.1, lz);
    group.add(arm);
  }

  // Helper khusus jalan Timur-Barat & bantalan simpang bersih (nol ujung jalan keluar ke rumput & nol marka tabrakan!)
  const addEastWestRoad = (mat: THREE.Material, spanX: number, widthZ: number, cx: number, cz: number, y: number, repLong: number) => {
    addRoadPlane(mat, widthZ, spanX, cx, cz, y, 1, repLong, Math.PI * 0.5);
  };
  const addJunctionPad = (cx: number, cz: number, w: number, d: number, y = 0.046) => {
    addRoadPlane(juncMat, w, d, cx, cz, y, Math.max(1, Math.round(w / 10)), Math.max(1, Math.round(d / 10)));
  };

  // Arteri Penghubung Bandara ↔ Jalan Tol ↔ Metropolis (terpotong tepat di tepi jalan pertemuan — nol sudut mencuat!)
  const xCityMin = CITY_NS_X[0]; // 65
  const xCityMax = CITY_NS_X[CITY_NS_X.length - 1]; // 645
  const zCityMin = CITY_EW_Z[0]; // -60
  const zCityMax = CITY_EW_Z[CITY_EW_Z.length - 1]; // 900

  for (const cz of crossingsZ) {
    // Sayap barat: dari jalan curbside bandara (-182) atau PLTN (-340) hingga tepi tol barat (-16.2)
    const xWest = cz <= 420 ? -182 : -340;
    const spanW = -16.2 - xWest;
    addEastWestRoad(aveMat, spanW, 16, (xWest - 16.2) * 0.5, cz, 0.041, Math.max(2, Math.round(spanW / 16)));
    addJunctionPad(-16.2, cz, 12, 22, 0.045); // Apron gabung halus ke tol barat
    if (cz <= 420) addJunctionPad(-182, cz, 17, 17, 0.046);
    if (cz !== -520) {
      // Sayap timur: menghubungkan tepi tol timur (+16.2) tepat ke tepi barat Avenue 1 Kota (+65)
      const spanE = xCityMin - 16.2;
      addEastWestRoad(aveMat, spanE, 16, (16.2 + xCityMin) * 0.5, cz, 0.041, Math.max(2, Math.round(spanE / 16)));
      addJunctionPad(16.2, cz, 12, 22, 0.045);
    }
    // Bantalan lintasan bersih menembus median tol
    addJunctionPad(0, cz, 32.6, 17.2, 0.044);
  }
  // Akses khusus Tol Barat → VIP Hanggar Jet, SPBU, & EV Hub (menyatu rata dengan apron gabung, nol celah rumput!)
  addEastWestRoad(aveMat, 166, 14, -99.2, -330, 0.041, 10);
  addJunctionPad(-16.2, -330, 12, 20, 0.045);
  addJunctionPad(-182, -330, 17, 17, 0.046);
  for (const sz of [165, 245, 538]) {
    addEastWestRoad(aveMat, 30, 14, -31.2, sz, 0.041, 2);
    addJunctionPad(-16.2, sz, 11, 20, 0.045);
  }
  // Jalan Curbside Bandara (x = -182, terpotong persis di simpang selatan z = -520 hingga utara z = 420!)
  addRoadPlane(aveMat, 16, 940, -182, -50, 0.04, 1, 56);

  // Grid Jalan Raya Metropolis (terpotong persis di batas tepi kota z ∈ [-60, 900], x ∈ [65, 645] — nol ujung mencuat ke rumput!)
  const nsSpan = zCityMax - zCityMin; // 960
  const nsMid = (zCityMin + zCityMax) * 0.5; // 420
  for (const ax of CITY_NS_X) {
    addRoadPlane(aveMat, 16, nsSpan, ax, nsMid, 0.039, 1, 56);
  }
  const ewSpan = xCityMax - xCityMin; // 580
  const ewMid = (xCityMin + xCityMax) * 0.5; // 355
  for (const az of CITY_EW_Z) {
    addEastWestRoad(aveMat, ewSpan, 16, ewMid, az, 0.041, Math.round(ewSpan / 16));
    // Konektor pendek dari tol timur (+16.2) ke Avenue 1 (+65) untuk seluruh jalan EW kota agar akses menyatu mulus
    if (!crossingsZ.includes(az)) {
      const cSpan = xCityMin - 16.2;
      addEastWestRoad(aveMat, cSpan, 14, (16.2 + xCityMin) * 0.5, az, 0.04, 3);
      addJunctionPad(16.2, az, 10, 20, 0.045);
    }
  }
  // Bantalan aspal persimpangan bersih + zebra cross + tiang lampu lalu lintas di setiap simpang kota!
  const tlGreen = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.9, roughness: 0.3 });
  const tlRed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9, roughness: 0.3 });
  for (let ci = 0; ci < CITY_NS_X.length; ci++) {
    const ax = CITY_NS_X[ci];
    for (let ri = 0; ri < CITY_EW_Z.length; ri++) {
      const az = CITY_EW_Z[ri];
      addJunctionPad(ax, az, 16.6, 16.6, 0.046);
      if (ri < CITY_EW_Z.length - 1) addRoadPlane(xwalkMat, 14.2, 3.8, ax, az + 10.2, 0.049, 1, 1);
      if (ri > 0) addRoadPlane(xwalkMat, 14.2, 3.8, ax, az - 10.2, 0.049, 1, 1);
      if (ci > 0) addEastWestRoad(xwalkMat, 3.8, 14.2, ax - 10.2, az, 0.049, 1);
      if (ci < CITY_NS_X.length - 1) addEastWestRoad(xwalkMat, 3.8, 14.2, ax + 10.2, az, 0.049, 1);
      // Lampu lalu lintas sudut simpang di distrik utama kota
      if (ci <= 3 && ri <= 5) {
        const px = ax - 9.4;
        const pz = az - 9.4;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.8, 8), steelDarkMat);
        pole.position.set(px, 2.9, pz);
        group.add(pole);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 0.14), steelDarkMat);
        arm.position.set(px + 2.0, 5.65, pz);
        group.add(arm);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.05, 0.28), steelDarkMat);
        head.position.set(px + 3.6, 5.35, pz);
        group.add(head);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.31), (ci + ri) % 2 === 0 ? tlGreen : tlRed);
        lamp.position.set(px + 3.6, (ci + ri) % 2 === 0 ? 5.05 : 5.62, pz);
        group.add(lamp);
      }
    }
  }

  // Pita Jalan Gunung Berkelok Crestwood 3D Solid (140 segmen + apron gabung tol + tanggul bahu -1.4 m + guardrail lereng — NOL GERIGI TANAH!)
  {
    // Apron persimpangan mulus antara tol timur (x = 16.2) dan pangkal jalan gunung (z = -640)
    addJunctionPad(16.6, -640, 12, 22, 0.048);
    // Apron pertemuan atas jalan gunung dengan simpang kota (245, -60)
    addJunctionPad(245, -60, 18, 18, 0.048);

    const path = getMountainRoadSamples();
    // Profil 3D solid: [tanggul luar kiri, bahu beton kiri, aspal kiri, tengah, aspal kanan, bahu beton kanan, tanggul luar kanan]
    const roadOffsets = [-9.6, -7.2, -6.4, 0, 6.4, 7.2, 9.6];
    const roadDy = [-1.45, -0.06, 0.05, 0.09, 0.05, -0.06, -1.45];
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const bermPos: number[] = [];
    const bermUv: number[] = [];
    const bermIdx: number[] = [];
    let sDist = 0;

    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      const a = path[Math.max(0, i - 1)];
      const b = path[Math.min(path.length - 1, i + 1)];
      let tx = b.x - a.x;
      let tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      if (i > 0) sDist += Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z);
      const nx = -tz;
      const nz = tx;

      // Permukaan aspal 5-strip mulus mengikuti ketinggian kurva jalan p.y (>= 0);
      // merata mulus ke 0.042 m tepat di sambungan tol & kota agar berada rapi di bawah bantalan simpang (0.048 m)
      const isFlatJoin = p.y < 0.05;
      for (const [k, off] of [-6.4, -3.2, 0, 3.2, 6.4].entries()) {
        const rx = p.x + nx * off;
        const rz = p.z + nz * off;
        const crown = isFlatJoin ? 0.042 : k === 2 ? 0.095 : k === 1 || k === 3 ? 0.08 : 0.06;
        pos.push(rx, Math.max(0, p.y) + crown, rz);
        uv.push((off + 6.4) / 12.8, sDist / 14);
      }

      // Skirt tanggul beton/kerikil di kiri & kanan jalan yang masuk -1.45 m ke dalam bukit menutup 100% celah lereng
      for (const side of [-1, 1]) {
        const oIn = side * 6.4;
        const oMid = side * 7.3;
        const oOut = side * 9.8;
        const yIn = Math.max(0, p.y) + (isFlatJoin ? 0.036 : 0.06);
        const yMid = Math.max(0, p.y) - (isFlatJoin ? 0.04 : 0.08);
        const yOut = Math.min(Math.max(0, p.y) - 1.45, nucleonWorldGround(p.x + nx * oOut, p.z + nz * oOut) - 0.5);
        for (const [oo, yy, uo] of [[oIn, yIn, 0], [oMid, yMid, 0.3], [oOut, yOut, 1]] as const) {
          bermPos.push(p.x + nx * oo, yy, p.z + nz * oo);
          bermUv.push(uo, sDist / 10);
        }
      }

      // Guardrail baja pengaman sepanjang sisi luar tebing gunung (di ketinggian p.y > 2.5 m)
      if (p.y > 2.5 && i > 2 && i < path.length - 3 && i % 2 === 0) {
        const gSide = 1; // sisi lembah menghadap tol/kota
        const gx = p.x + nx * (gSide * 6.75);
        const gz = p.z + nz * (gSide * 6.75);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), steelDarkMat);
        post.position.set(gx, p.y + 0.38, gz);
        group.add(post);
        if (i + 2 < path.length) {
          const pn = path[i + 2];
          const pnx = pn.x + nx * (gSide * 6.75);
          const pnz = pn.z + nz * (gSide * 6.75);
          const segLen = Math.hypot(pnx - gx, pnz - gz);
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, segLen + 0.15), steelMat);
          bar.position.set((gx + pnx) * 0.5, p.y + 0.65, (gz + pnz) * 0.5);
          bar.rotation.y = Math.atan2(pnx - gx, pnz - gz);
          group.add(bar);
        }
      }
      void roadOffsets;
      void roadDy;
    }

    const cols = 5;
    for (let i = 0; i < path.length - 1; i++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = i * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        idx.push(a, b, d, b, e, d);
      }
      // Skirt kiri (indeks 0..2) dan skirt kanan (indeks 3..5) per stasiun
      for (const base of [0, 3]) {
        for (let c = 0; c < 2; c++) {
          const a = i * 6 + base + c;
          const b = a + 1;
          const d = (i + 1) * 6 + base + c;
          const e = d + 1;
          if (base === 0) bermIdx.push(a, d, b, b, d, e);
          else bermIdx.push(a, b, d, b, e, d);
        }
      }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    rGeo.setIndex(idx);
    rGeo.computeVertexNormals();
    const rMesh = new THREE.Mesh(rGeo, mtnRoadMat);
    rMesh.receiveShadow = true;
    group.add(rMesh);
    walkables.push(rMesh);

    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bermPos, 3));
    bGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bermUv, 2));
    bGeo.setIndex(bermIdx);
    bGeo.computeVertexNormals();
    const bMesh = new THREE.Mesh(bGeo, concreteMat);
    bMesh.receiveShadow = true;
    group.add(bMesh);
  }

  /* ── 4. Kota Besar (64 Gedung), Mansion Bukit, Infrastruktur & Bandara Penuh Detail ── */
  const cityCtx: CityBuildCtx = {
    group,
    terrain: null,
    colliders: runtimeColliders,
    walkables,
    groundAt: nucleonWorldGround,
  };
  const cityRefs = buildNucleonCity(cityCtx);
  const airportRefs = buildNucleonAirport(cityCtx);
  const coastalRefs = buildNucleonCoastal(cityCtx);

  /* ── 5. Pohon Alami Bertingkat di Lereng Gunung Crestwood ── */
  const barkMat = texMat(barkTex(), { rough: 0.94, metal: 0 });
  const leafMat = texMat(leafTex(), { rough: 0.86, metal: 0, color: 0x4b7d35 });
  const treeCoords: Array<[number, number, number]> = [];
  for (let gx = 120; gx <= 740; gx += 46) {
    for (let gz = -840; gz <= -115; gz += 46) {
      const jx = gx + (hash2(gx, gz) - 0.5) * 26;
      const jz = gz + (hash2(gz, gx) - 0.5) * 26;
      const gh = nucleonWorldGround(jx, jz);
      if (gh < 5 || gh > 125) continue;
      if (Math.hypot(jx - MANSION_POS.x, jz - MANSION_POS.z) < 62) continue;
      if (nearestMtnRoad(jx, jz).dist < 16) continue;
      treeCoords.push([jx, jz, 0.95 + hash2(gx + 3, gz + 7) * 0.8]);
    }
  }
  if (treeCoords.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 4.2, 7);
    const crownBotGeo = new THREE.ConeGeometry(2.8, 5.0, 9);
    const crownTopGeo = new THREE.ConeGeometry(1.9, 4.2, 9);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, treeCoords.length);
    const crownBotInst = new THREE.InstancedMesh(crownBotGeo, leafMat, treeCoords.length);
    const crownTopInst = new THREE.InstancedMesh(crownTopGeo, leafMat, treeCoords.length);
    trunkInst.castShadow = true;
    crownBotInst.castShadow = true;
    crownTopInst.castShadow = true;
    const mtx = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const sv = new THREE.Vector3();
    treeCoords.forEach(([tx, tz, sc], idx) => {
      const ty = nucleonWorldGround(tx, tz);
      p.set(tx, ty + 2.0 * sc, tz);
      sv.set(sc, sc, sc);
      mtx.compose(p, q, sv);
      trunkInst.setMatrixAt(idx, mtx);
      p.set(tx, ty + 5.0 * sc, tz);
      mtx.compose(p, q, sv);
      crownBotInst.setMatrixAt(idx, mtx);
      p.set(tx, ty + 7.6 * sc, tz);
      mtx.compose(p, q, sv);
      crownTopInst.setMatrixAt(idx, mtx);
    });
    group.add(trunkInst, crownBotInst, crownTopInst);
  }

  /* ── 6. Billboard Natural Bervariasi (5 Model Arsitektur Berbeda, Jarak Organik, Bebas Bahu Jalan) + 2 Plang Arah Tol ── */
  const bbMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const getBbMat = (idx: number) => {
    let m = bbMatCache.get(idx);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ map: billboardAdTex(idx), roughness: 0.36, metalness: 0.08 });
      bbMatCache.set(idx, m);
    }
    return m;
  };
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfff8e1, emissiveIntensity: 1.35, roughness: 0.2 });
  const cyanTrimMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9, roughness: 0.25 });

  const placeVariedBillboard = (
    x: number,
    z: number,
    yaw: number,
    style: 'hero_cantilever' | 'v_monopole' | 'led_totem' | 'truss_flag' | 'low_mupi',
    adFrontIdx: number,
    adBackIdx: number,
    groupName?: string
  ) => {
    const gy = nucleonWorldGround(x, z);
    const holder = new THREE.Group();
    if (groupName) {
      holder.name = groupName;
      holder.userData.pickableGroup = true;
    }
    holder.position.set(x, gy, z);
    holder.rotation.y = yaw;
    group.add(holder);

    if (style === 'hero_cantilever') {
      // HERO NUCLEON X-1: Tiang monopole tunggal ramping di luar bahu jalan (x = 30.5, 10 m dari aspal!), lengan cantilever menyapu, catwalk & 6 lampu sorot
      const bw = 21;
      const bh = 10;
      const poleH = 11.2;
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.85, 0.95, 16), concreteMat);
      plinth.position.set(2.8, 0.48, 0);
      plinth.receiveShadow = true;
      holder.add(plinth);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.82, poleH + 2.4, 18), steelDarkMat);
      pole.position.set(2.8, (poleH + 2.4) * 0.5, 0);
      pole.castShadow = true;
      holder.add(pole);
      // Lengan cantilever meruncing menahan papan ke arah sisi jalan tanpa pondasi menyentuh bahu
      const arm = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.85, 0.85), steelDarkMat);
      arm.position.set(-1.5, poleH + 1.6, 0.45);
      holder.add(arm);
      const gusset = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, 0.42), steelMat);
      gusset.position.set(-0.2, poleH - 0.8, 0.45);
      gusset.rotation.z = 0.44;
      holder.add(gusset);
      // Bingkai LED modern dengan aksen cyan + catwalk tipis + 6 lampu sorot atas
      const frame = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.7, bh + 0.7, 0.65), steelDarkMat);
      frame.position.set(-1.8, poleH + bh * 0.5, 0);
      frame.castShadow = true;
      holder.add(frame);
      const accent = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.8, 0.16, 0.74), cyanTrimMat);
      accent.position.set(-1.8, poleH - 0.38, 0);
      holder.add(accent);
      const walk = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.4, 0.12, 1.1), steelMat);
      walk.position.set(-1.8, poleH - 0.14, -0.82);
      holder.add(walk);
      for (let lx = -8.2; lx <= 8.2; lx += 3.28) {
        const boom = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.0), steelDarkMat);
        boom.position.set(-1.8 + lx, poleH + bh + 0.48, -1.1);
        holder.add(boom);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.34), lampMat);
        head.position.set(-1.8 + lx, poleH + bh + 0.4, -2.05);
        head.rotation.x = 0.45;
        holder.add(head);
      }
      const fF = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), getBbMat(adFrontIdx));
      fF.position.set(-1.8, poleH + bh * 0.5, -0.35);
      fF.rotation.y = Math.PI;
      holder.add(fF);
      const fB = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), getBbMat(adBackIdx));
      fB.position.set(-1.8, poleH + bh * 0.5, 0.35);
      holder.add(fB);
      runtimeColliders.push({ kind: 'cyl', cx: x + 2.8, cz: z, r: 1.8, y0: gy, y1: gy + 5 });
      return;
    }

    if (style === 'v_monopole') {
      // Model 2: Billboard V-Shape bersudut 22° pada tiang monopole meruncing (khas jalan bebas hambatan)
      const bw = 13.5;
      const bh = 6.8;
      const poleH = 9.0;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.7, 12), concreteMat);
      base.position.set(0, 0.35, 0);
      holder.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, poleH, 14), steelDarkMat);
      pole.position.set(0, poleH * 0.5, 0);
      pole.castShadow = true;
      holder.add(pole);
      for (const [ang, zOff, idx, flip] of [[0.2, -1.35, adFrontIdx, Math.PI], [-0.2, 1.35, adBackIdx, 0]] as const) {
        const wing = new THREE.Group();
        wing.position.set(0, poleH + bh * 0.5, zOff);
        wing.rotation.y = ang;
        holder.add(wing);
        const fr = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, bh + 0.5, 0.38), steelDarkMat);
        fr.castShadow = true;
        wing.add(fr);
        const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), getBbMat(idx));
        face.position.z = flip ? -0.21 : 0.21;
        face.rotation.y = flip;
        wing.add(face);
      }
      runtimeColliders.push({ kind: 'cyl', cx: x, cz: z, r: 1.1, y0: gy, y1: gy + 4 });
      return;
    }

    if (style === 'led_totem') {
      // Model 3: Videotron / Digital LED Totem Vertikal modern dengan sirip baja kembar & trim samping
      const bw = 7.4;
      const bh = 11.2;
      const baseH = 3.2;
      const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.85, 1.8), concreteMat);
      base.position.set(0, 0.42, 0);
      holder.add(base);
      for (const sx of [-1.45, 1.45]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.45, baseH + bh + 0.8, 0.95), steelDarkMat);
        fin.position.set(sx, (baseH + bh + 0.8) * 0.5, 0);
        fin.castShadow = true;
        holder.add(fin);
      }
      const box = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.55, bh + 0.55, 0.72), steelDarkMat);
      box.position.set(0, baseH + bh * 0.5, 0);
      box.castShadow = true;
      holder.add(box);
      const fF = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), getBbMat(adFrontIdx));
      fF.position.set(0, baseH + bh * 0.5, -0.38);
      fF.rotation.y = Math.PI;
      holder.add(fF);
      const fB = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), getBbMat(adBackIdx));
      fB.position.set(0, baseH + bh * 0.5, 0.38);
      holder.add(fB);
      runtimeColliders.push({ kind: 'box', cx: x, cz: z, hx: 2.2, hz: 1.0, yaw, y0: gy, y1: gy + 4 });
      return;
    }

    if (style === 'truss_flag') {
      // Model 4: Flag-Mount Truss Asimetris (kolom baja di satu sisi + lengan truss menopang papan lebar)
      const bw = 15.0;
      const bh = 7.2;
      const poleH = 8.4;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, poleH + bh * 0.55, 12), steelDarkMat);
      col.position.set(bw * 0.44, (poleH + bh * 0.55) * 0.5, 0.45);
      col.castShadow = true;
      holder.add(col);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.85, 0.45, 0.45), steelMat);
      arm.position.set(0.5, poleH + bh * 0.48, 0.48);
      holder.add(arm);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.25, 0.25), steelMat);
      brace.position.set(bw * 0.24, poleH - 0.9, 0.48);
      brace.rotation.z = 0.52;
      holder.add(brace);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, bh + 0.5, 0.5), steelDarkMat);
      fr.position.set(0, poleH + bh * 0.5, 0);
      fr.castShadow = true;
      holder.add(fr);
      const fF = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), getBbMat(adFrontIdx));
      fF.position.set(0, poleH + bh * 0.5, -0.27);
      fF.rotation.y = Math.PI;
      holder.add(fF);
      const fB = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), getBbMat(adBackIdx));
      fB.position.set(0, poleH + bh * 0.5, 0.27);
      holder.add(fB);
      runtimeColliders.push({ kind: 'cyl', cx: x, cz: z, r: 0.9, y0: gy, y1: gy + 4 });
      return;
    }

    // Model 5: Low Landscaped Monument / Roadside Citylight Cabinet
    const bw = 8.2;
    const bh = 4.2;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(bw + 1.2, 1.65, 1.35), concreteMat);
    plinth.position.set(0, 0.82, 0);
    plinth.castShadow = true;
    holder.add(plinth);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.45, bh + 0.45, 0.65), steelDarkMat);
    fr.position.set(0, 1.65 + bh * 0.5, 0);
    fr.castShadow = true;
    holder.add(fr);
    const fF = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), getBbMat(adFrontIdx));
    fF.position.set(0, 1.65 + bh * 0.5, -0.35);
    fF.rotation.y = Math.PI;
    holder.add(fF);
    const fB = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), getBbMat(adBackIdx));
    fB.position.set(0, 1.65 + bh * 0.5, 0.35);
    holder.add(fB);
    runtimeColliders.push({ kind: 'box', cx: x, cz: z, hx: bw * 0.55, hz: 0.8, yaw, y0: gy, y1: gy + 4 });
  };

  // A. 2 Hero Campaign Super-Billboard NUCLEON X-1 (di x = 29.5 bersih di luar trotoar tol!):
  //    #1 di z = -515 (tepat di depan mobil pada detik 9.2–13.2 saat "matamu menangkap billboard raksasa")
  //    #2 di z = +650 (tepat 65 m di DEPAN mobil yang berhenti di bahu tol z = +585 pada detik 47–56 saat menelepon 0800-NUCLEON!)
  placeVariedBillboard(29.5, -515, -0.14, 'hero_cantilever', 0, 14, 'HeroBillboard_Nucleon_01');
  placeVariedBillboard(29.5, 650, -0.14, 'hero_cantilever', 0, 14, 'HeroBillboard_Nucleon_02');
  const highwayBillboards: Array<[number, number, number, 'v_monopole' | 'led_totem' | 'truss_flag' | 'low_mupi', number]> = [
    [30.0, -1120, -0.1, 'v_monopole', 5],
    [-29.5, -965, 0.14, 'truss_flag', 12],
    [31.0, -830, -0.12, 'led_totem', 19],
    [-29.5, -610, 0.1, 'low_mupi', 24],
    [-30.5, -395, 0.12, 'led_totem', 37],
    [30.5, -240, -0.14, 'v_monopole', 31],
    [-29.5, -145, 0.12, 'truss_flag', 44],
    [29.5, -115, -0.1, 'low_mupi', 51],
    [30.5, 35, -0.12, 'led_totem', 58],
    [-29.5, 95, 0.14, 'v_monopole', 64],
    [31.0, 210, -0.1, 'truss_flag', 72],
    [-31.0, 330, 0.12, 'led_totem', 79],
    [30.0, 485, -0.12, 'v_monopole', 85],
    [-29.5, 575, 0.1, 'truss_flag', 92],
    [-30.0, 845, 0.14, 'v_monopole', 105],
    [30.0, 995, -0.1, 'low_mupi', 114],
    [-29.5, 1085, 0.12, 'truss_flag', 122],
  ];
  for (const [bx, bz, yaw, style, adIdx] of highwayBillboards) {
    placeVariedBillboard(bx, bz, yaw, style, adIdx, (adIdx + 37) % 150);
  }

  // B. HANYA 2 Plang Penunjuk Arah Tol Hijau Murni Tepat Sebelum Belokan Utama (nol iklan ditempel di plang jalan!)
  const overheadSigns: Array<[number, string, string, string]> = [
    [-740, 'GUNUNG CRESTWOOD (KIRI)', 'BANDARA INTL (KANAN)', 'EXIT 01 · 100M'],
    [-165, 'PUSAT KOTA & SHOWROOM', 'SPBU & EV HUB 300M', 'EXIT 02 · 100M'],
  ];
  for (const [gz, l1, l2, tag] of overheadSigns) {
    for (const sx of [-19.5, 19.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 10.0, 10), steelDarkMat);
      col.position.set(sx, 5.0, gz);
      group.add(col);
    }
    const truss = new THREE.Mesh(new THREE.BoxGeometry(40.0, 1.15, 0.95), steelMat);
    truss.position.set(0, 9.6, gz);
    group.add(truss);
    const dirMat = new THREE.MeshStandardMaterial({ map: gantrySignTex(l1, l2, tag), roughness: 0.4 });
    const dirSign = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 4.4), dirMat);
    dirSign.position.set(6.5, 9.6, gz - 0.55);
    dirSign.rotation.y = Math.PI;
    group.add(dirSign);
  }
  // 2 Plang rambu tepi jalan kecil sebelum belokan gunung & sebelum simpang SPBU
  for (const [sx, sz, l1, l2, tag] of [
    [22.5, -675, 'BELOK KIRI 35M', 'MANSION CRESTWOOD', 'EXIT 01'],
    [-22.5, 128, 'BELOK KANAN 35M', 'SPBU & EV 350KW', 'EXIT 03'],
  ] as const) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.4, 8), steelDarkMat);
    post.position.set(sx, 2.2, sz + 0.16);
    group.add(post);
    const sMat = new THREE.MeshStandardMaterial({ map: gantrySignTex(l1, l2, tag), roughness: 0.42 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.4, 0.14), sMat);
    board.position.set(sx, 4.5, sz);
    group.add(board);
  }

  // C. 14 Billboard Komersial Variatif di Sudut-Sudut Persimpangan Kota Metropolis
  const cityBbSpots: Array<[number, number, 'led_totem' | 'truss_flag' | 'low_mupi', number]> = [
    [76, 85, 'led_totem', 0],
    [166, 150, 'truss_flag', 17],
    [76, 285, 'low_mupi', 29],
    [256, 200, 'led_totem', 42],
    [166, 395, 'truss_flag', 56],
    [356, 130, 'low_mupi', 67],
    [256, 515, 'led_totem', 74],
    [76, 535, 'truss_flag', 83],
    [356, 410, 'led_totem', 95],
    [456, 275, 'low_mupi', 108],
    [166, 650, 'led_totem', 119],
    [356, 665, 'truss_flag', 128],
    [256, 785, 'low_mupi', 136],
    [456, 620, 'led_totem', 144],
  ];
  for (const [cx, cz, style, adIdx] of cityBbSpots) {
    placeVariedBillboard(cx, cz, Math.PI * 0.5, style, adIdx, (adIdx + 43) % 150);
  }

  /* ── 6B. Optimasi Batching Geometri Statis (8.000+ draw calls → ~320 draw calls, sambil menjaga setiap kendaraan/pesawat/Hero Billboard tetap pickable untuk eyedropper!) ── */
  {
    group.updateMatrixWorld(true);
    const walkSet = new Set<THREE.Object3D>(walkables);
    const PICKABLE_RE =
      /^(BillionaireGT|NucleonX1|ElectricFastback|GasolineSedan|LuxurySUV|HighwaySemi|FordNucleon1958|ExecutiveJet|WidebodyAirliner|AirportTug|BillionaireSuperyacht|HeroBillboard)/;
    const pickableSubtrees: THREE.Object3D[] = [];
    const tmpPos = new THREE.Vector3();
    const invTarget = new THREE.Matrix4();
    const relMat = new THREE.Matrix4();

    const mergeSubtree = (rootObj: THREE.Object3D, collectPickables: boolean, intoLocalSpace: boolean) => {
      const buckets = new Map<string, { mat: THREE.Material; cast: boolean; recv: boolean; geos: THREE.BufferGeometry[] }>();
      const toRemove: THREE.Mesh[] = [];
      const oldGeos = new Set<THREE.BufferGeometry>();
      if (intoLocalSpace) invTarget.copy(rootObj.matrixWorld).invert();

      const visit = (obj: THREE.Object3D) => {
        if (obj.userData?.noMerge || walkSet.has(obj)) return;
        if (collectPickables && obj !== rootObj && (obj.userData?.pickableGroup || (obj.name && PICKABLE_RE.test(obj.name)))) {
          pickableSubtrees.push(obj);
          return;
        }
        const kids = [...obj.children];
        for (const c of kids) visit(c);
        if (!(obj instanceof THREE.Mesh) || !obj.geometry || !obj.material) return;
        const geo0 = obj.geometry as THREE.BufferGeometry;
        if (!geo0.attributes.position) return;

        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const src = geo0.index ? geo0.toNonIndexed() : geo0.clone();
        if (intoLocalSpace) {
          relMat.multiplyMatrices(invTarget, obj.matrixWorld);
          src.applyMatrix4(relMat);
        } else {
          src.applyMatrix4(obj.matrixWorld);
        }
        if (!src.attributes.normal) src.computeVertexNormals();
        const nVerts = src.attributes.position.count;
        if (!src.attributes.uv) src.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nVerts * 2), 2));

        tmpPos.setFromMatrixPosition(obj.matrixWorld);
        const isFarCbd = !intoLocalSpace && tmpPos.x > 135 && tmpPos.z > -120;
        const cast = obj.castShadow && !isFarCbd;
        const recv = obj.receiveShadow;

        const posArr = (src.attributes.position as THREE.BufferAttribute).array as Float32Array;
        const nrmArr = (src.attributes.normal as THREE.BufferAttribute).array as Float32Array;
        const uvArr = (src.attributes.uv as THREE.BufferAttribute).array as Float32Array;

        const addSlice = (mat: THREE.Material, start: number, count: number) => {
          if (count <= 0) return;
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(posArr.slice(start * 3, (start + count) * 3), 3));
          g.setAttribute('normal', new THREE.BufferAttribute(nrmArr.slice(start * 3, (start + count) * 3), 3));
          g.setAttribute('uv', new THREE.BufferAttribute(uvArr.slice(start * 2, (start + count) * 2), 2));
          const key = `${mat.uuid}|${cast ? 1 : 0}|${recv ? 1 : 0}`;
          let b = buckets.get(key);
          if (!b) {
            b = { mat, cast, recv, geos: [] };
            buckets.set(key, b);
          }
          b.geos.push(g);
        };

        if (mats.length === 1 || src.groups.length === 0) {
          addSlice(mats[0], 0, nVerts);
        } else {
          for (const grp of src.groups) {
            const m = mats[grp.materialIndex ?? 0] ?? mats[0];
            const cnt = grp.count === Infinity ? nVerts - grp.start : Math.min(grp.count, nVerts - grp.start);
            addSlice(m, grp.start, cnt);
          }
        }
        src.dispose();
        toRemove.push(obj);
        oldGeos.add(geo0);
      };

      visit(rootObj);
      for (const m of toRemove) m.parent?.remove(m);
      for (const og of oldGeos) og.dispose();

      for (const b of buckets.values()) {
        let totalVerts = 0;
        for (const g of b.geos) totalVerts += g.attributes.position.count;
        if (totalVerts === 0) continue;
        const pos = new Float32Array(totalVerts * 3);
        const nrm = new Float32Array(totalVerts * 3);
        const uv = new Float32Array(totalVerts * 2);
        let vOff = 0;
        for (const g of b.geos) {
          const cnt = g.attributes.position.count;
          pos.set((g.attributes.position as THREE.BufferAttribute).array as Float32Array, vOff * 3);
          nrm.set((g.attributes.normal as THREE.BufferAttribute).array as Float32Array, vOff * 3);
          uv.set((g.attributes.uv as THREE.BufferAttribute).array as Float32Array, vOff * 2);
          vOff += cnt;
          g.dispose();
        }
        const merged = new THREE.BufferGeometry();
        merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
        merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, b.mat);
        mesh.castShadow = b.cast;
        mesh.receiveShadow = b.recv;
        rootObj.add(mesh);
      }
    };

    mergeSubtree(group, true, false);
    for (const sub of pickableSubtrees) {
      mergeSubtree(sub, false, true);
    }
  }

  /* ── 7. 34 Kendaraan Lalu Lintas Loop Tertutup 100% `WheeledPhysics` 120 Hz (Stabil Tanpa NaN!) ── */
  const trafficGround = { heightAt: nucleonWorldGround };
  const queryTrafficCols = buildColliderGrid([...NW_COLLIDERS, ...runtimeColliders]);
  const trafficUnits: TrafficUnit[] = [];

  // Putar balik bersih melewati ujung barrier median (z = +1132 & z = -1322) dengan zona pengereman 180 m sebelum belok
  const makeHighwayLoop = (laneOffset: number, speed: number): Array<[number, number, number]> => [
    [laneOffset, -1210, speed],
    [laneOffset, 940, speed],
    [laneOffset, 1095, 13],
    [laneOffset, 1148, 8.5],
    [0, 1170, 8.5],
    [-laneOffset, 1148, 8.5],
    [-laneOffset, 1080, speed],
    [-laneOffset, -1180, speed],
    [-laneOffset, -1295, 13],
    [-laneOffset, -1344, 8.5],
    [0, -1366, 8.5],
    [laneOffset, -1344, 8.5],
    [laneOffset, -1285, speed],
  ];

  // Jalur jalan kota tepat di tengah aspal AVENUE (CITY_NS_X & CITY_EW_Z) + titik rem 32 m sebelum simpang 90°
  const makeCityLoop = (xA: number, xB: number, zA: number, zB: number, speed: number): Array<[number, number, number]> => [
    [xA, zA + 32, speed],
    [xA, zB - 32, speed],
    [xA, zB, 8.0],
    [xB - 32, zB, speed * 0.85],
    [xB, zB, 8.0],
    [xB, zA + 32, speed * 0.85],
    [xB, zA, 8.0],
    [xA + 32, zA, speed * 0.85],
  ];

  const trafficConfigs: Array<{
    x0: number;
    z0: number;
    hDeg: number;
    wpIdx: number;
    waypoints: Array<[number, number, number]>;
    kind: 'gt' | 'nx' | 'ev' | 'sedan' | 'suv' | 'semi';
    color: number;
  }> = [
    // Lajur cepat tol utara (+x = 4.2, menyalip mobil triliuner dari kiri pada 126–138 km/jam!)
    { x0: 4.2, z0: -1160, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(4.2, 37), kind: 'gt', color: 0x991b1b },
    { x0: 4.2, z0: -880, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(4.2, 36), kind: 'ev', color: 0x0284c7 },
    { x0: 4.2, z0: -560, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(4.2, 38), kind: 'sedan', color: 0xf8fafc },
    { x0: 4.2, z0: -260, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(4.2, 35), kind: 'suv', color: 0x0f172a },
    { x0: 4.2, z0: 60, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(4.2, 37), kind: 'nx', color: 0xdbe3ec },
    { x0: 4.2, z0: 360, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(4.2, 36), kind: 'ev', color: 0x10b981 },
    { x0: 4.2, z0: 640, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(4.2, 35), kind: 'sedan', color: 0x334155 },
    { x0: 4.2, z0: 880, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(4.2, 37), kind: 'gt', color: 0x1e3a8a },
    // Lajur lambat tol utara (+x = 13.4, truk & SUV disalip mobil triliuner di sisi kanan pada 86–98 km/jam!)
    { x0: 13.4, z0: -920, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(13.4, 26), kind: 'suv', color: 0x475569 },
    { x0: 13.4, z0: -660, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(13.4, 24), kind: 'semi', color: 0x1e3a5f },
    { x0: 13.4, z0: -340, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(13.4, 27), kind: 'sedan', color: 0x7c2d12 },
    { x0: 13.4, z0: -20, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(13.4, 25), kind: 'semi', color: 0xb91c1c },
    { x0: 13.4, z0: 280, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(13.4, 28), kind: 'ev', color: 0x2563eb },
    { x0: 13.4, z0: 620, hDeg: 0, wpIdx: 1, waypoints: makeHighwayLoop(13.4, 26), kind: 'suv', color: 0x1e293b },
    // 3 Lajur tol arah berlawanan (-x = -4.2, -9.0, -13.2: padat mengalir ke selatan 95–130 km/jam!)
    { x0: -4.2, z0: 1020, hDeg: 180, wpIdx: 7, waypoints: makeHighwayLoop(4.2, 36), kind: 'gt', color: 0xe2e8f0 },
    { x0: -9.0, z0: 840, hDeg: 180, wpIdx: 7, waypoints: makeHighwayLoop(9.0, 32), kind: 'sedan', color: 0x1d4ed8 },
    { x0: -13.2, z0: 640, hDeg: 180, wpIdx: 7, waypoints: makeHighwayLoop(13.2, 26), kind: 'semi', color: 0x065f46 },
    { x0: -4.2, z0: 460, hDeg: 180, wpIdx: 7, waypoints: makeHighwayLoop(4.2, 35), kind: 'ev', color: 0x0ea5e9 },
    { x0: -9.0, z0: 260, hDeg: 180, wpIdx: 7, waypoints: makeHighwayLoop(9.0, 31), kind: 'suv', color: 0x1e293b },
    { x0: -13.2, z0: 60, hDeg: 180, wpIdx: 7, waypoints: makeHighwayLoop(13.2, 27), kind: 'sedan', color: 0x991b1b },
    { x0: -4.2, z0: -120, hDeg: 180, wpIdx: 7, waypoints: makeHighwayLoop(4.2, 36), kind: 'ev', color: 0x10b981 },
    { x0: -9.0, z0: -320, hDeg: 180, wpIdx: 7, waypoints: makeHighwayLoop(9.0, 32), kind: 'suv', color: 0x7c2d12 },
    { x0: -13.2, z0: -520, hDeg: 180, wpIdx: 7, waypoints: makeHighwayLoop(13.2, 25), kind: 'semi', color: 0x334155 },
    { x0: -4.2, z0: -720, hDeg: 180, wpIdx: 7, waypoints: makeHighwayLoop(4.2, 35), kind: 'sedan', color: 0x475569 },
    { x0: -9.0, z0: -920, hDeg: 180, wpIdx: 7, waypoints: makeHighwayLoop(9.0, 31), kind: 'ev', color: 0xf1f5f9 },
    { x0: -13.2, z0: -1100, hDeg: 180, wpIdx: 7, waypoints: makeHighwayLoop(13.2, 28), kind: 'sedan', color: 0x92400e },
    // 8 Kendaraan Lalu Lintas Jalan Raya Kota Metropolis (tepat di tengah jalan raya CITY_NS_X & CITY_EW_Z!)
    { x0: 65, z0: 40, hDeg: 0, wpIdx: 1, waypoints: makeCityLoop(65, 245, -60, 540, 17), kind: 'sedan', color: 0x334155 },
    { x0: 65, z0: 340, hDeg: 0, wpIdx: 1, waypoints: makeCityLoop(65, 245, -60, 540, 16), kind: 'suv', color: 0x0f172a },
    { x0: 245, z0: 360, hDeg: 180, wpIdx: 5, waypoints: makeCityLoop(65, 245, -60, 540, 17), kind: 'ev', color: 0x2563eb },
    { x0: 245, z0: 100, hDeg: 180, wpIdx: 5, waypoints: makeCityLoop(65, 245, -60, 540, 15), kind: 'sedan', color: 0xb91c1c },
    { x0: 155, z0: 120, hDeg: 0, wpIdx: 1, waypoints: makeCityLoop(155, 345, -60, 780, 17), kind: 'ev', color: 0x10b981 },
    { x0: 155, z0: 520, hDeg: 0, wpIdx: 1, waypoints: makeCityLoop(155, 345, -60, 780, 16), kind: 'suv', color: 0x475569 },
    { x0: 345, z0: 600, hDeg: 180, wpIdx: 5, waypoints: makeCityLoop(155, 345, -60, 780, 17), kind: 'sedan', color: 0xe2e8f0 },
    { x0: 345, z0: 220, hDeg: 180, wpIdx: 5, waypoints: makeCityLoop(155, 345, -60, 780, 15), kind: 'gt', color: 0x1e3a5f },
  ];

  trafficConfigs.forEach((cfg, i) => {
    const hRad = (cfg.hDeg * Math.PI) / 180;
    const built =
      cfg.kind === 'gt'
        ? { model: buildBillionaireGT(cfg.color, `T${i}`), spec: GT_SPEC }
        : cfg.kind === 'nx'
          ? { model: buildNucleonX1(cfg.color, `T${i}`), spec: NUCLEON_X1_SPEC }
          : cfg.kind === 'ev'
            ? { model: buildElectricFastback(cfg.color, `T${i}`), spec: EV_SPEC }
            : cfg.kind === 'suv'
              ? { model: buildLuxurySUV(cfg.color, `T${i}`), spec: SUV_SPEC }
              : cfg.kind === 'semi'
                ? { model: buildHighwaySemiTruck('box', cfg.color, `T${i}`), spec: SEMI_SPEC }
                : { model: buildGasolineSedan(cfg.color, `T${i}`), spec: SEDAN_SPEC };

    const veh = new WheeledVehicle(
      `nw_traffic_${i}`,
      'pickup',
      `Traffic ${i}`,
      built.model,
      built.spec,
      cfg.x0,
      cfg.z0,
      hRad,
      trafficGround,
      1.4,
      7.0
    );
    group.add(veh.root);
    trafficUnits.push({ veh, waypoints: cfg.waypoints, wpIdx: cfg.wpIdx });
  });

  const TRAFFIC_SUB_DT = 1 / 120;
  const _safePos = new THREE.Vector3();
  const _safeQuat = new THREE.Quaternion();
  const stepTrafficPhysics = (dt: number, syncVisuals = true) => {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    const nSub = Math.max(1, Math.ceil(clampedDt / TRAFFIC_SUB_DT));
    const subDt = clampedDt / nSub;
    for (let s = 0; s < nSub; s++) {
      for (const tu of trafficUnits) {
        const phys = tu.veh.phys;
        const p = phys.body.pos;
        const q = phys.body.quat;
        _safePos.copy(p);
        _safeQuat.copy(q);

        let wp = tu.waypoints[tu.wpIdx];
        if (Math.hypot(wp[0] - p.x, wp[1] - p.z) < 14) {
          tu.wpIdx = (tu.wpIdx + 1) % tu.waypoints.length;
          wp = tu.waypoints[tu.wpIdx];
        }

        const dx = wp[0] - p.x;
        const dz = wp[1] - p.z;
        const wantHeading = Math.atan2(dx, dz);
        let hErr = wantHeading - phys.body.heading();
        while (hErr > Math.PI) hErr -= Math.PI * 2;
        while (hErr < -Math.PI) hErr += Math.PI * 2;

        const steer = Math.max(-0.55, Math.min(0.55, -hErr * 1.25));
        const spdErr = wp[2] - phys.speed;
        const throttle = spdErr > 0.3 ? Math.min(1, spdErr * 0.22) : 0;
        const brake = spdErr < -1.0 ? Math.min(0.75, -spdErr * 0.16) : 0;
        tu.veh.driveCmd = { throttle, brake, steer };
        tu.veh.step(subDt, null, trafficGround, queryTrafficCols(p.x, p.z));

        // Penjaga keamanan: cegah nilai non-finite bila terjadi benturan ekstrem
        if (
          !Number.isFinite(p.x) ||
          !Number.isFinite(p.y) ||
          !Number.isFinite(p.z) ||
          !Number.isFinite(q.x) ||
          !Number.isFinite(q.y) ||
          !Number.isFinite(q.z) ||
          !Number.isFinite(q.w)
        ) {
          p.copy(_safePos);
          q.copy(_safeQuat);
          phys.body.vel.set(0, 0, 0);
          phys.body.angVel.set(0, 0, 0);
          phys.steer = 0;
          phys.ws.forEach((w) => {
            if (!Number.isFinite(w.spin)) w.spin = 0;
            w.omega = 0;
          });
        }
      }
    }
    if (syncVisuals) {
      for (const tu of trafficUnits) tu.veh.sync();
    }
  };

  const BAKE_HZ = 15;
  const BAKE_SEC = 68;
  const BAKE_FRAMES = BAKE_SEC * BAKE_HZ;
  if (!cachedTrafficBake) {
    // Pre-warm fisik pada 120 Hz murni, lalu pre-bake penuh 68 dtk (8 substep 1/120 dtk per snapshot 15 Hz)
    for (let w = 0; w < 10; w++) stepTrafficPhysics(1 / 15, false);
    const freshBake: BakedTrafficPose[][] = [];
    for (let f = 0; f <= BAKE_FRAMES; f++) {
      freshBake.push(
        trafficUnits.map((tu) => ({
          pos: [tu.veh.phys.body.pos.x, tu.veh.phys.body.pos.y, tu.veh.phys.body.pos.z],
          quat: [tu.veh.phys.body.quat.x, tu.veh.phys.body.quat.y, tu.veh.phys.body.quat.z, tu.veh.phys.body.quat.w],
          steer: Number.isFinite(tu.veh.phys.steer) ? tu.veh.phys.steer : 0,
          spin: tu.veh.phys.ws.map((w) => (Number.isFinite(w.spin) ? w.spin : 0)),
        }))
      );
      stepTrafficPhysics(1 / BAKE_HZ, false);
    }
    cachedTrafficBake = freshBake;
  }
  const bakedBuffer = cachedTrafficBake;
  // Kembalikan tampilan awal ke frame 0 setelah bake
  trafficUnits.forEach((tu, i) => {
    const b0 = bakedBuffer[0][i];
    tu.veh.root.position.set(...b0.pos);
    tu.veh.root.quaternion.set(...b0.quat);
    tu.veh.root.updateMatrixWorld(true);
  });

  let filmModeActive = false;
  let lastT = 0;

  /* ── 8. Mobil Utama Triliuner (`WheeledVehicle` 120 Hz + Pengemudi `nw_billionaire` + Ponsel 3D) ── */
  const heroFilmGroup = new THREE.Group();
  heroFilmGroup.name = 'NucleonHeroGTFilm';
  heroFilmGroup.visible = false;
  group.add(heroFilmGroup);

  const heroGt = buildBillionaireGT(0x132238, 'HERO-01');
  const heroVeh = new WheeledVehicle('nw_hero_gt', 'pickup', 'Aurelia Grand Tourer V12', heroGt, GT_SPEC, 9.0, -610, 0, trafficGround, 1.35, 7.4);
  heroFilmGroup.add(heroVeh.root);

  const phoneProp = buildLuxurySmartphone();
  phoneProp.visible = false;
  heroFilmGroup.add(phoneProp);

  const driverLook = CAST.find((c) => c.id === 'nw_billionaire') ?? CAST[0];
  const driverView = new StickmanView();
  const driverWardrobe = new Wardrobe(driverLook, driverView);
  const driverRider = new VehicleRider();
  const driverWp = createWorldPose();
  const driverRig = {
    face: new FaceRig(),
    pose: {
      pelvis: new THREE.Vector3(),
      neckBase: new THREE.Vector3(),
      torsoQ: new THREE.Quaternion(),
      soleAnkle: [new THREE.Vector3(), new THREE.Vector3()] as [THREE.Vector3, THREE.Vector3],
      soleToe: [new THREE.Vector3(), new THREE.Vector3()] as [THREE.Vector3, THREE.Vector3],
    },
  } as unknown as Rig;
  heroFilmGroup.add(driverView.group);
  driverRider.seatNow('hero_gt_driver', heroGt.access);

  /* ── 8B. Panggung Fisika & Properti Scene 3 (`NucleonX1_S03-HERO` + Rest Area EV 350 kW + Studio Grid Act 2) ── */
  const scene03Stage = buildNucleonScene03Stage(group, {
    groundAt: nucleonWorldGround,
    queryCols: queryTrafficCols,
    mtnSamples: getMountainRoadSamples(),
  });

  /* ── 8C. Panggung Studio Analisis Ilmiah Scene 4 (Adu Kepadatan Energi: Baterai vs Bensin vs Nuklir) ── */
  const scene04Stage = buildNucleonScene04Stage(group);

  const heroSnaps = getHeroGtSnaps();
  const _qa = new THREE.Quaternion();
  const _qb = new THREE.Quaternion();
  const _phoneLoc = new THREE.Vector3();
  const _phonePole = new THREE.Vector3();

  const applyHeroGtSnap = (t: number) => {
    const f = Math.max(0, Math.min(heroSnaps.length - 1, t * HERO_BAKE_HZ));
    const i0 = Math.floor(f);
    const i1 = Math.min(heroSnaps.length - 1, i0 + 1);
    const u = f - i0;
    const a = heroSnaps[i0];
    const b = heroSnaps[i1];

    heroGt.root.position.set(lerp(a.pos[0], b.pos[0], u), lerp(a.pos[1], b.pos[1], u), lerp(a.pos[2], b.pos[2], u));
    _qa.set(...a.quat);
    _qb.set(...b.quat);
    heroGt.root.quaternion.slerpQuaternions(_qa, _qb, u);
    heroGt.root.updateMatrixWorld(true);

    heroGt.wheels.forEach((w, wi) => {
      const wa = a.wheels[wi];
      const wb = b.wheels[wi] ?? wa;
      const len = Math.max(0, Math.min(GT_SPEC.travel, lerp(wa.len, wb.len, u)));
      w.steer.position.y = GT_SPEC.wheels[wi].pos[1] - len;
      w.steer.rotation.y = -lerp(wa.steer, wb.steer, u);
      w.spin.rotation.x = lerp(wa.spin, wb.spin, u);
    });

    // Kedipan lampu sein kanan saat menepi ke bahu lay-by (`t ∈ [signalStart, parkedAt + 0.6]`)
    if (heroGt.turnSignals) {
      const sigActive = t >= NW_S01_T.signalStart && t <= NW_S01_T.parkedAt + 0.6;
      const blink = sigActive && Math.sin(t * Math.PI * 3.2) > 0;
      heroGt.turnSignals.right.emissiveIntensity = blink ? 2.6 : 0.05;
      heroGt.turnSignals.left.emissiveIntensity = 0.05;
    }

    driverRider.steer = lerp(a.steer, b.steer, u);
    driverRider.pose(driverWp);

    // Setelah menepi, tangan kanan triliuner mengangkat smartphone 3D `MEMANGGIL NUCLEON SHOWROOM`
    const phoneW = smooth(NW_S01_T.phoneLiftStart, NW_S01_T.phoneRaised, t);
    if (phoneW > 0.02) {
      heroGt.body.updateWorldMatrix(true, false);
      // Titik di kanan-depan dada pengemudi agar layar -z menghadap lurus ke pengemudi & kamera over-shoulder
      _phoneLoc.set(-0.24, 0.92, 0.06).applyMatrix4(heroGt.body.matrixWorld);
      const targetHand = driverWp.hand[1].clone().lerp(_phoneLoc, phoneW);
      _phonePole.set(-0.45, -0.55, -0.4).applyQuaternion(driverWp.torsoQ).normalize();
      solveTwoBone(driverWp.shoulder[1], targetHand, 0.3, 0.28, _phonePole, driverWp.elbow[1], driverWp.hand[1]);
      rebuildDerivedJoints(driverWp);

      phoneProp.visible = true;
      phoneProp.position.copy(driverWp.hand[1]).add(new THREE.Vector3(0.01, 0.105, 0.0).applyQuaternion(driverWp.torsoQ));
      phoneProp.quaternion.copy(driverWp.torsoQ);
      phoneProp.rotateY(-0.34);
      phoneProp.rotateX(-0.18);
    } else {
      phoneProp.visible = false;
    }

    driverView.applyWorldPose(driverWp, driverRig);
    (driverRig.pose.pelvis as THREE.Vector3).copy(driverWp.pelvis);
    (driverRig.pose.neckBase as THREE.Vector3).copy(driverWp.neckBase);
    (driverRig.pose.torsoQ as THREE.Quaternion).copy(driverWp.torsoQ);
    for (let i = 0; i < 2; i++) {
      driverRig.pose.soleAnkle[i].copy(driverWp.soleAnkle[i]);
      driverRig.pose.soleToe[i].copy(driverWp.soleToe[i]);
    }
    driverWardrobe.update(driverRig);
  };

  const _tqA = new THREE.Quaternion();
  const _tqB = new THREE.Quaternion();

  const animate: FilmAnimator = (t, projectId) => {
    lastT = t;
    const isScene2 = projectId === NW_S02_ID;
    const isScene3 = projectId === NW_S03_ID;
    const isScene4 = projectId === NW_S04_ID;
    heroFilmGroup.visible = filmModeActive && !isScene2 && !isScene3 && !isScene4;
    cityRefs.showroom?.update(t, filmModeActive && isScene2);
    scene03Stage.update(t, filmModeActive && isScene3);
    scene04Stage.update(t, filmModeActive && isScene4);
    if (airportRefs.radarHead) airportRefs.radarHead.rotation.y = t * 1.1;
    coastalRefs.update(t);
    if (!filmModeActive || bakedBuffer.length === 0) return;
    if (!isScene2 && !isScene3 && !isScene4) applyHeroGtSnap(t);
    const f = Math.max(0, Math.min(bakedBuffer.length - 1, (t % BAKE_SEC) * BAKE_HZ));
    const i0 = Math.floor(f);
    const i1 = Math.min(bakedBuffer.length - 1, i0 + 1);
    const u = f - i0;
    const snapA = bakedBuffer[i0];
    const snapB = bakedBuffer[i1];
    trafficUnits.forEach((tu, i) => {
      const a = snapA[i];
      const b = snapB[i];
      tu.veh.root.position.set(lerp(a.pos[0], b.pos[0], u), lerp(a.pos[1], b.pos[1], u), lerp(a.pos[2], b.pos[2], u));
      _tqA.set(...a.quat);
      _tqB.set(...b.quat);
      tu.veh.root.quaternion.slerpQuaternions(_tqA, _tqB, u);
      const st = lerp(a.steer, b.steer, u);
      tu.veh.model.wheels.forEach((w, wi) => {
        w.steer.rotation.y = -st * (tu.veh.phys.spec.wheels[wi]?.steer ?? 0);
        w.spin.rotation.x = lerp(a.spin[wi] ?? 0, b.spin[wi] ?? 0, u);
      });
      tu.veh.root.updateMatrixWorld(true);
    });
  };
  filmAnimators.add(animate);

  const updateDynamic = (simTime: number) => {
    const dt = Math.min(0.04, Math.max(0.004, simTime - lastT || 1 / 60));
    lastT = simTime;
    heroFilmGroup.visible = filmModeActive;
    if (!filmModeActive) {
      cityRefs.showroom?.update(simTime, false);
      scene03Stage.update(simTime, false);
      scene04Stage.update(simTime, false);
      if (airportRefs.radarHead) airportRefs.radarHead.rotation.y = simTime * 1.1;
      coastalRefs.update(simTime);
      stepTrafficPhysics(dt);
    }
  };

  let skyTex: THREE.Texture | null = null;
  const setTheme = (scn: THREE.Scene, renderer: THREE.WebGLRenderer, _theme: SceneTheme) => {
    // 100% Siang Hari (`tanpa malam hari`) bahkan bila pemanggil membawa flag theme apa pun
    const bg = 0xdbe6f2;
    renderer.setClearColor(bg);
    if (!skyTex) {
      skyTex = new THREE.TextureLoader().load('/sky/sky_day_4k.jpg');
      skyTex.mapping = THREE.EquirectangularReflectionMapping;
      skyTex.colorSpace = THREE.SRGBColorSpace;
    }
    scn.background = skyTex;
    scn.environment = skyTex;
    scn.backgroundRotation.set(0, 1.15, 0);
    scn.environmentRotation.set(0, 1.15, 0);
    scn.fog = new THREE.Fog(bg, 720, 3400);
  };

  const targetMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.24, 24),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, side: THREE.DoubleSide, depthWrite: false })
  );
  targetMarker.rotation.x = -Math.PI / 2;
  targetMarker.visible = false;
  group.add(targetMarker);

  const dispose = (scn: THREE.Scene) => {
    filmAnimators.delete(animate);
    cityRefs.showroom?.dispose();
    scene03Stage.dispose();
    scene04Stage.dispose();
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
    sun.shadow.map?.dispose();
  };

  const setFilmMode = (on: boolean) => {
    filmModeActive = on;
  };

  return {
    group,
    walkables,
    hemi,
    sun,
    rim,
    targetMarker,
    updateDynamic,
    setTheme,
    setFilmMode,
    dispose,
  };
}
