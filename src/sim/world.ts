/**
 * world.ts — Panggung 3D bergaya Toon Arsitektural Bersih (Cel-Shaded + Garis Siku EdgesGeometry).
 * Mendukung penuh Tema Siang Cerah (Vibrant Clean) & Tema Studio Gelap Kontras Tinggi.
 */
import { createGoldMineWorld, GOLD_MINE_MAP_ID } from './goldMine';
import { createNucleonWorld, NUCLEON_WORLD_MAP_ID } from './nucleonWorld';
import { createAssetLabWorld, ASSET_LAB_MAP_ID } from './assetLab';
import { createNp01World } from './np01/np01World';
import { NP01_MAP_ID } from './np01/timeline';
import { buildMountainMesh } from './mountain';
import { runSteps, type BuildSteps } from './steps';
import * as THREE from 'three';
import { Terrain, DomePrim, rockWobble, rockProfile, evalRampHeight } from './terrain';
import { mulberry32 } from './mathx';
import { Kit, MatKey } from './kit';
import type { NavBounds } from './nav';
import { buildTown, buildTownSteps, describeTownZone, ROADS, WATER_Z } from './town';
import { addRanges } from './ranges';
import { addWatersheds, EAST, WEST } from './watershed';
import { buildPinecrestSurfaces } from './pinecrestSurfaces';
import { FRONTIER_ROADS } from './frontier';
import { DESERT, DESERT_ROADS, PONDS, duneVisualY, pondOutline, MESA_START, mesaRoadX } from './desert';
import { BELLE, CITY_STREETS } from './belleRive';
import { BAYOU, BAYOU_TRAILS, BAYOU_WATER, bayouMask, swampHeight } from './bayou';
import { buildTownMaterialTextures, makeFrontierRoadTexture, makeLakeWaterTexture } from './townTextures';
import { ArenaHazardView, SWEEPER_CENTER, PENDULUM_RIG } from './hazards';
import { applyDeclarativeElements, buildSpecTerrain, createCustomSpecWorld, type RigmoMapSpec } from './customMap';

export type SceneTheme = 'dark' | 'light';

export const POINT_A = { x: -9, z: 7 };
export const POINT_B = { x: 9, z: 7 };

export interface TeleportSpot {
  id: string;
  label: string;
  x: number;
  z: number;
  headingDeg: number;
  /** level lantai (lantai 2); default tanah */
  y?: number;
}

export const TELEPORT_SPOTS: TeleportSpot[] = [
  { id: 'center', label: 'Origin + NPC (0, 2)', x: 0, z: 2, headingDeg: 0 },
  { id: 'terraces', label: 'Teras Naik/Turun', x: -7.8, z: 14.5, headingDeg: 90 },
  { id: 'hazards', label: 'Objek Bergerak', x: 11.5, z: 11.5, headingDeg: 90 },
  { id: 'tower3', label: 'Menara +3.96m', x: 26.8, z: -3.2, headingDeg: -90, y: 3.96 },
  { id: 'tower4', label: 'Menara +7.16m', x: 26.8, z: -11.4, headingDeg: -90, y: 7.16 },
  { id: 'walls', label: 'Koridor Tembok', x: -15.5, z: 12.5, headingDeg: 0 },
  { id: 'stairs', label: 'Tangga Dek +1.62m', x: 4.1, z: -4.8, headingDeg: 90 },
  { id: 'boulders', label: 'Jalur Batu', x: -2.6, z: -2.0, headingDeg: -90 },
];

function addUpperStairs(
  t: Terrain,
  sx: number,
  sz: number,
  yaw: number,
  baseH: number,
  n: number,
  rise: number,
  tread: number,
  width: number
) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) * tread;
    t.addBox(sx + u * c, sz - u * s, tread + 0.02, width, baseH + (k + 1) * rise, yaw, 'stair');
  }
}

export function buildDemoTerrain(): Terrain {
  const t = new Terrain();

  // 1) Rintangan Klasik (dipertahankan persis & celah 10cm antara Tangga dan Prosotan di z=-3.45 ditutup rapat!)
  t.addStairs(5.0, -4.77, 0, 9, 0.18, 0.32, 2.66);
  t.addBox(7.88 + 1.6, -3.45, 3.24, 5.3, 9 * 0.18, 0, 'deck');
  t.addRamp(4.88, -2.13, 6.04, 2.66, 9 * 0.18, 0, true);

  t.addStairs(-4.2, -9.2, 0, 4, 0.18, 0.34, 2.4);
  t.addBox(-1.44, -9.2, 2.84, 2.4, 4 * 0.18, 0, 'deck');
  t.addStairs(1.32, -9.2, Math.PI, 4, 0.18, 0.34, 2.4);

  const steppingStones: Array<[number, number, number, number, number, number]> = [
    [-3.8, -2.0, 1.05, 0.95, 0.22, 0.5],
    [-5.6, -2.4, 1.2, 1.1, 0.46, 1.4],
    [-7.6, -1.9, 1.45, 1.35, 0.72, 2.3],
    [-9.5, -0.4, 1.65, 1.55, 0.95, 3.1],
    [-8.6, 1.7, 1.35, 1.25, 0.64, 4.0],
    [-6.6, 2.4, 1.2, 1.1, 0.38, 4.9],
    [-4.6, 2.1, 1.0, 0.95, 0.18, 5.7],
  ];
  for (const [cx, cz, rx, rz, h, ph] of steppingStones) {
    t.addDome(cx, cz, rx, rz, h, ph * 0.4, ph, 0.34, 'boulder');
  }

  t.addBox(-2.6, 4.3, 1.6, 1.0, 0.28, 0.25, 'curb');
  t.addBox(3.4, 4.3, 1.2, 1.0, 0.18, -0.35, 'curb');

  const rnd = mulberry32(20240607);
  for (let i = 0; i < 14; i++) {
    const cx = -11.5 + rnd() * 6.0;
    const cz = -6.0 - rnd() * 7.5;
    const r = 0.5 + rnd() * 0.6;
    const h = 0.12 + rnd() * 0.28;
    t.addDome(cx, cz, r * (0.9 + rnd() * 0.35), r * (0.9 + rnd() * 0.35), h, rnd() * Math.PI, rnd() * 6.28, 0.55);
  }

  // 2) Menara Bertingkat Uji Jatuh, Roll, Ragdoll, & Fatal Drop (+1.62m → +2.70m → +3.96m → +7.16m)
  // Digeser ke x=17..28.6 agar sisi timur dek klasik (+1.62m di x=11.08) punya landasan lapang >= 9m untuk uji Parkour Roll!
  t.addStairs(17.02, -8.5, 0, 9, 0.18, 0.32, 2.6);
  t.addBox(21.4, -8.5, 3.04, 3.44, 1.62, 0, 'deck');
  addUpperStairs(t, 21.4, -6.8, -Math.PI / 2, 1.62, 6, 0.18, 0.32, 2.4);
  t.addBox(21.4, -3.2, 3.24, 3.4, 2.7, 0, 'deck');
  addUpperStairs(t, 23.0, -3.2, 0, 2.7, 7, 0.18, 0.3, 2.4);
  t.addBox(26.8, -3.2, 3.44, 3.44, 3.96, 0, 'deck');
  addUpperStairs(t, 26.8, -4.88, Math.PI / 2, 3.96, 16, 0.2, 0.3, 2.4);
  t.addBox(26.8, -11.4, 3.64, 3.64, 7.16, 0, 'deck');

  // 3) Teras Step-Up / Step-Down & Blok Uji Lompat vs Sisi Platform Tinggi
  t.addBox(-6.2, 14.5, 2.24, 3.4, 0.22, 0, 'step');
  t.addBox(-4.0, 14.5, 2.24, 3.4, 0.44, 0, 'step');
  t.addBox(-1.6, 14.5, 2.64, 3.4, 0.66, 0, 'deck');
  t.addBox(0.8, 14.5, 2.24, 3.4, 0.34, 0, 'step');
  // Blok rendah/sedang yang BISA dilompati (0.36m & 0.66m) vs blok tinggi (1.05m & 1.85m) yang TIDAK BISA dipanjat dari samping!
  t.addBox(3.8, 10.8, 1.8, 1.8, 0.36, 0, 'curb');
  t.addBox(6.2, 10.8, 1.9, 1.9, 1.05, 0, 'deck');
  t.addBox(6.2, 13.4, 1.9, 1.9, 1.85, 0, 'deck');

  // 4) Koridor Dinding Padat (`Solid`) untuk Uji Kolisi Badan/Kepala & Kamera Mundur Dinding
  t.addSolid(-15.5, 16.5, 6.4, 0.5, 0, 3.2);
  t.addSolid(-18.5, 12.8, 0.5, 7.8, 0, 3.2);
  t.addSolid(-12.5, 12.2, 0.5, 5.4, 0, 3.2);

  // 5) Zona Objek Bergerak (Sweeper Hub, Jembatan Piston +1.08m, Jembatan Pendulum +0.54m + Tiang Gantry Solid)
  // Catatan: h = 0 pada hub & tiang tipis berarti padat terhadap badan karakter tetapi TIDAK menarik kamera maju!
  t.addSolid(SWEEPER_CENTER.x, SWEEPER_CENTER.z, 0.65, 0.65, 0, 0);

  t.addStairs(21.5, 6.18, -Math.PI / 2, 6, 0.18, 0.32, 2.4);
  t.addBox(21.5, 11.5, 2.6, 6.84, 1.08, 0, 'deck');
  t.addStairs(21.5, 16.82, Math.PI / 2, 6, 0.18, 0.32, 2.4);

  t.addStairs(11.5, 13.34, -Math.PI / 2, 3, 0.18, 0.32, 2.4);
  t.addBox(11.5, 17.5, 2.6, 6.44, 0.54, 0, 'deck');
  t.addStairs(11.5, 21.66, Math.PI / 2, 3, 0.18, 0.32, 2.4);
  // Tiang penyangga kiri-kanan jembatan pendulum padat untuk karakter, transparan bagi oklusi kamera (h = 0)
  t.addSolid(PENDULUM_RIG.x - 2.05, PENDULUM_RIG.z, 0.36, 0.36, 0, 0);
  t.addSolid(PENDULUM_RIG.x + 2.05, PENDULUM_RIG.z, 0.36, 0.36, 0, 0);

  return t;
}

export function describeTerrainZone(x: number, z: number, groundY: number): string {
  if (x >= 16.9 && x <= 29.2 && z >= -13.8 && z <= -1.0) return `Menara +${groundY.toFixed(2)}m`;
  if (x >= 9.8 && x <= 24.5 && z >= 6.0 && z <= 22.0) return 'Zona Objek Bergerak';
  if (x >= -19.2 && x <= -11.8 && z >= 8.5 && z <= 17.2) return 'Koridor Tembok';
  if (x >= -7.8 && x <= 7.5 && z >= 9.5 && z <= 16.8) return `Teras +${groundY.toFixed(2)}m`;
  if (x >= 4.9 && x <= 7.95 && z >= -6.2 && z <= -3.4) return 'Tangga Berundak';
  if (x >= 7.85 && x <= 11.15 && z >= -6.2 && z <= -0.75) return 'Dek +1.62m';
  if (x >= 1.85 && x <= 7.9 && z >= -3.45 && z <= -0.75) return 'Tanjakan Halus';
  if (x >= -4.3 && x <= 1.4 && z >= -10.5 && z <= -7.9) return 'Jembatan Tangga';
  if (x < -2.6 && z >= -3.8 && z <= 3.6 && groundY > 0.03) return `Batu +${groundY.toFixed(2)}m`;
  if (z >= 5.6 && z <= 8.4 && Math.abs(x) <= 10.5) return 'Trek A–B';
  if (groundY > 0.03) return `Elevasi +${groundY.toFixed(2)}m`;
  return 'Lantai Utama';
}

function makeEnvGradient(): THREE.DataTexture {
  const data = new Uint8Array([
    168, 174, 186, 255,
    228, 232, 240, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function makeGridTexture(theme: SceneTheme) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  if (theme === 'dark') {
    // Abu-biru panggung studio agar batang kaki tinta hitam (#0b0d12) dan kepala putih sama-sama kontras tajam!
    g.fillStyle = '#242936';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(16, 18, 24, 0.35)';
    g.lineWidth = 2;
  } else {
    g.fillStyle = '#dfe6ee';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(16, 18, 24, 0.10)';
    g.lineWidth = 2;
  }
  const cell = 512 / 5;
  for (let i = 0; i <= 5; i++) {
    g.beginPath();
    g.moveTo(i * cell, 0);
    g.lineTo(i * cell, 512);
    g.moveTo(0, i * cell);
    g.lineTo(512, i * cell);
    g.stroke();
  }
  g.strokeStyle = theme === 'dark' ? 'rgba(16, 18, 24, 0.65)' : 'rgba(16, 18, 24, 0.24)';
  g.lineWidth = 3.5;
  g.strokeRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(40, 40);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function labelDisc(text: string, fillHex: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = fillHex;
  g.beginPath();
  g.arc(64, 64, 52, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = '#101218';
  g.stroke();
  g.fillStyle = '#101218';
  g.font = '700 58px Archivo, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 67);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 32),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

function domeGeometry(rx: number, rz: number, h: number, ph: number, flatExp = 0.6) {
  const RINGS = 9;
  const SEGS = 24;
  const pos: number[] = [0, h, 0];
  for (let i = 1; i <= RINGS; i++) {
    const rho = i / RINGS;
    for (let j = 0; j < SEGS; j++) {
      const th = (j / SEGS) * Math.PI * 2;
      const w = rockWobble(th, ph);
      pos.push(rho * w * Math.cos(th) * rx, h * rockProfile(rho, flatExp), rho * w * Math.sin(th) * rz);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < SEGS; j++) idx.push(0, 1 + ((j + 1) % SEGS), 1 + j);
  for (let i = 1; i < RINGS; i++) {
    const a = 1 + (i - 1) * SEGS;
    const b = 1 + i * SEGS;
    for (let j = 0; j < SEGS; j++) {
      const j2 = (j + 1) % SEGS;
      idx.push(a + j, a + j2, b + j, a + j2, b + j2, b + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function rampGeometry(hu: number, hv: number, h: number, smooth = true) {
  const shape = new THREE.Shape();
  shape.moveTo(-hu, 0);
  shape.lineTo(hu, 0);
  const STEPS = smooth ? 32 : 1;
  for (let i = STEPS; i >= 0; i--) {
    const u = -hu + (2 * hu * i) / STEPS;
    shape.lineTo(u, evalRampHeight(u, hu, h, smooth));
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: hv * 2, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, -hv);
  geo.computeVertexNormals();
  return geo;
}

/* ═════════════════════════ PETA (MAP) ═════════════════════════ */

export type MapId = 'arena' | 'town';

export interface MapInfo {
  label: string;
  spawn: { x: number; z: number; headingDeg: number };
  teleports: TeleportSpot[];
  /** batas grid pencarian jalan */
  nav: NavBounds;
}

export const MAP_INFO: Record<MapId, MapInfo> = {
  arena: {
    label: 'ARENA',
    spawn: { x: 0, z: 2, headingDeg: 0 },
    teleports: TELEPORT_SPOTS,
    nav: { x0: -32, z0: -32, x1: 32, z1: 32 },
  },
  town: {
    label: 'TOWN',
    spawn: { x: 0, z: 0, headingDeg: 90 },
    nav: { x0: -365, z0: -302, x1: 1140, z1: 60 },
    teleports: [
      { id: 'main', label: 'Main Street', x: 0, z: 0, headingDeg: 90 },
      { id: 'saloon', label: '▣ Saloon', x: -12.5, z: 10.0, headingDeg: 0 },
      { id: 'saloon2', label: '▣ Saloon Lt. 2', x: -12.5, z: 13.2, headingDeg: 0, y: 3.46 },
      { id: 'sheriff', label: '▣ Sheriff + Penjara', x: 37.5, z: -10.2, headingDeg: 180 },
      { id: 'sheriff2', label: '▣ Sheriff Lt. 2', x: 37.6, z: -12.5, headingDeg: 180, y: 3.5 },
      { id: 'store', label: '▣ General Store', x: -19.0, z: -9.8, headingDeg: 180 },
      { id: 'house', label: '▣ Rumah Keluarga', x: -14.8, z: -51.0, headingDeg: 180 },
      { id: 'school', label: '▣ Sekolah', x: -57.4, z: -41, headingDeg: -90 },
      { id: 'fire', label: '▣ Pos Pemadam', x: -13.5, z: -30.4, headingDeg: -90 },
      { id: 'park', label: 'Taman Kota', x: -45, z: -69.5, headingDeg: 180 },
      { id: 'hall', label: 'Balai Kota', x: 8.4, z: -29.2, headingDeg: 90 },
      { id: 'oak', label: 'Perumahan', x: 0, z: -41, headingDeg: 90 },
      { id: 'church', label: 'Gereja', x: 0, z: -80, headingDeg: 180 },
      { id: 'station', label: 'Stasiun Kereta', x: 82.0, z: -0.5, headingDeg: 180 },
      { id: 'union', label: 'Pasar Union', x: 40, z: -74, headingDeg: 180 },
      { id: 'silver', label: 'Silver Cut · Muat Bijih', x: 74, z: -129, headingDeg: 90 },
      { id: 'railBend', label: 'Jalur Kereta · Celah Utara', x: 119, z: -223, headingDeg: 130 },
      { id: 'dryMesa', label: 'Halte Dry Mesa', x: 540, z: -258, headingDeg: 110 },
      { id: 'railPort', label: 'Terminal Port Belle Rive', x: 1070, z: -252, headingDeg: 180 },
      { id: 'cedarFalls', label: 'Air Terjun Cedar', x: -65, z: -148, headingDeg: -145 },
      { id: 'redFalls', label: 'Air Terjun Redrock', x: 136.5, z: -129, headingDeg: 130, y: 0.3 },
      { id: 'pier', label: 'Dermaga', x: 12, z: 47, headingDeg: 0 },
      { id: 'prom', label: 'Promenade', x: -20, z: 28.2, headingDeg: 90 },
      { id: 'bridge', label: 'Jembatan Sungai', x: -71.5, z: 0, headingDeg: -90 },
      { id: 'ranch', label: 'Peternakan', x: -96, z: 0, headingDeg: -90 },
      { id: 'pinecrest', label: 'Pinecrest (Kota Pegunungan)', x: -168, z: -42, headingDeg: -90 },
      { id: 'camp', label: 'Perkemahan', x: 5, z: -145.5, headingDeg: 180 },
      { id: 'cave', label: '▣ Gua', x: -55.7, z: -127.5, headingDeg: 180 },
      { id: 'mine', label: '▣ Tambang Tua', x: 45, z: -141, headingDeg: 180 },
      { id: 'redroad', label: 'Jalan Redrock (Perlintasan Rel)', x: 76, z: 22.5, headingDeg: 90 },
      { id: 'redbridge', label: 'Jembatan Besar Redrock', x: 156, z: 22.5, headingDeg: 90, y: 3.2 },
      { id: 'canyon', label: 'Ngarai Redrock', x: 219.5, z: 0, headingDeg: 180 },
      { id: 'fort', label: 'Benteng Redrock', x: 219.5, z: -88, headingDeg: 180 },
      { id: 'desert', label: 'Gurun Luas', x: 520, z: 22.5, headingDeg: 90 },
      { id: 'oasis', label: 'Oasis Besar', x: 604, z: -350, headingDeg: 180 },
      { id: 'belle', label: 'Gerbang Port Belle Rive', x: 885, z: 22.5, headingDeg: 90 },
      { id: 'belleSquare', label: 'Alun-alun Katedral (Belle Rive)', x: 987.5, z: -50, headingDeg: 180, y: 0.15 },
      { id: 'belleDocks', label: 'Dermaga Port Belle Rive', x: 1134, z: 0, headingDeg: 90, y: 0.4 },
      { id: 'bayou', label: 'Rawa Bayou (Jalur)', x: 1070, z: 200, headingDeg: 0, y: 0.32 },
      { id: 'campHill', label: 'Kamp Bukit', x: 700, z: 291, headingDeg: 0, y: 6 },
      { id: 'campValley', label: 'Kamp Lembah', x: 1022, z: 410, headingDeg: 0, y: 0.32 },
    ],
  },
};

export { buildSpecTerrain, createCustomSpecWorld, applyDeclarativeElements, type RigmoMapSpec };

/** Batas nav efektif untuk spec: base `town` selalu mencakup seluruh peta kota terbaru (file lama menyimpan batas lama). */
export function navBoundsForSpec(spec: RigmoMapSpec): NavBounds {
  const b = spec.navBounds;
  if (spec.base !== 'town') return b;
  const t = MAP_INFO.town.nav;
  return { x0: Math.min(b.x0, t.x0), z0: Math.min(b.z0, t.z0), x1: Math.max(b.x1, t.x1), z1: Math.max(b.z1, t.z1) };
}

export function buildTerrain(map: MapId): Terrain {
  if (map === 'arena') return buildDemoTerrain();
  const t = new Terrain();
  buildTown(new Kit(t, false));
  return t;
}

export function createWorldFromSpec(scene: THREE.Scene, terrain: Terrain, spec: RigmoMapSpec): World {
  return runSteps(createWorldFromSpecSteps(scene, terrain, spec));
}

/** Versi bertahap `createWorldFromSpec` (loader berprogres). */
export function* createWorldFromSpecSteps(scene: THREE.Scene, terrain: Terrain, spec: RigmoMapSpec): BuildSteps<World> {
  if (spec.id === GOLD_MINE_MAP_ID) {
    yield 'Tambang emas';
    return createGoldMineWorld(scene, spec);
  }
  if (spec.id === NUCLEON_WORLD_MAP_ID) {
    yield 'Kota metropolis, gunung mansion, tol & bandara';
    return createNucleonWorld(scene, spec);
  }
  if (spec.id === NP01_MAP_ID) {
    yield 'Otak, neuron & sinaps (np01)';
    return createNp01World(scene, spec);
  }
  if (spec.id === ASSET_LAB_MAP_ID) {
    yield 'Lab aset glb';
    return createAssetLabWorld(scene, terrain, spec);
  }
  if (spec.base === 'empty') {
    return createCustomSpecWorld(scene, terrain, spec);
  }
  const baseWorld = yield* createWorldSteps(scene, terrain, spec.base);
  if (spec.elements && spec.elements.length > 0) {
    const extraWorld = createCustomSpecWorld(scene, terrain, { ...spec, elements: spec.elements });
    // Hanya ambil objek tambahan tanpa duplikasi lampu matahari
    scene.remove(extraWorld.hemi, extraWorld.sun, extraWorld.sun.target, extraWorld.rim);
    baseWorld.supportGeometry = [baseWorld.group, extraWorld.group];
    const oldDispose = baseWorld.dispose;
    baseWorld.dispose = (scn: THREE.Scene) => {
      extraWorld.dispose(scn);
      oldDispose(scn);
    };
  }
  return baseWorld;
}

export function describeZone(map: MapId, x: number, z: number, groundY: number, room: string | null = null): string {
  return map === 'arena' ? describeTerrainZone(x, z, groundY) : describeTownZone(x, z, groundY, room);
}

export interface World {
  group: THREE.Group;
  /** Static map roots used to look for seats and walls in a composite map. */
  supportGeometry?: THREE.Group[];
  walkables: THREE.Object3D[];
  hemi: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  targetMarker: THREE.Mesh;
  updateDynamic?: (simTime: number) => void;
  /** Peta dengan alat animasi film (tambang): tampilkan hanya saat film. */
  setFilmMode?: (on: boolean) => void;
  setTheme: (scene: THREE.Scene, renderer: THREE.WebGLRenderer, theme: SceneTheme) => void;
  /** Lepas semua objek & lampu peta ini dari scene dan bebaskan memori GPU. */
  dispose: (scene: THREE.Scene) => void;
}

function createLights(scene: THREE.Scene, shadowHalf: number) {
  const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.05);
  hemi.position.set(0, 24, 0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffffff, 2.0);
  sun.position.set(14, 26, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -shadowHalf;
  sc.right = shadowHalf;
  sc.top = shadowHalf;
  sc.bottom = -shadowHalf;
  sc.near = 1;
  sc.far = 90;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);

  const rim = new THREE.DirectionalLight(0xe2e8f0, 0.4);
  rim.position.set(-15, 12, -12);
  scene.add(rim);
  return { hemi, sun, rim };
}

function makeTargetMarker() {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.24, 36),
    new THREE.MeshBasicMaterial({ color: 0xff5500, side: THREE.DoubleSide, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.visible = false;
  return m;
}

function disposer(group: THREE.Group, lights: THREE.Object3D[]) {
  return (scene: THREE.Scene) => {
    scene.remove(group, ...lights);
    const mats = new Set<THREE.Material>();
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mm = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mm)) mm.forEach((x) => mats.add(x));
      else if (mm) mats.add(mm);
    });
    for (const m of mats) {
      const tex = (m as THREE.MeshStandardMaterial).map;
      if (tex) tex.dispose();
      m.dispose();
    }
  };
}

export function createWorld(scene: THREE.Scene, terrain: Terrain, map: MapId = 'arena'): World {
  return map === 'town' ? createTownWorld(scene) : createArenaWorld(scene, terrain);
}

/** Versi bertahap `createWorld`. */
export function* createWorldSteps(scene: THREE.Scene, terrain: Terrain, map: MapId = 'arena'): BuildSteps<World> {
  if (map === 'town') return yield* createTownWorldSteps(scene);
  return createArenaWorld(scene, terrain);
}

/* ═════════════════════════ ARENA UJI (peta lama) ═════════════════════════ */

function createArenaWorld(scene: THREE.Scene, terrain: Terrain): World {
  const group = new THREE.Group();
  scene.add(group);
  const walkables: THREE.Object3D[] = [];
  const { hemi, sun, rim } = createLights(scene, 22);

  const darkTex = makeGridTexture('dark');
  const lightTex = makeGridTexture('light');
  const gradMap = makeEnvGradient();

  const groundMat = new THREE.MeshStandardMaterial({ map: lightTex, roughness: 0.95, metalness: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  walkables.push(ground);

  const stairMat = new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap: gradMap });
  const platMat = new THREE.MeshToonMaterial({ color: 0xcbd5e1, gradientMap: gradMap });
  const rampMat = new THREE.MeshToonMaterial({ color: 0x38bdf8, gradientMap: gradMap });
  const wallMat = new THREE.MeshToonMaterial({ color: 0x94a3b8, gradientMap: gradMap });
  const rockMat = new THREE.MeshToonMaterial({ color: 0x94a3b8, gradientMap: gradMap, side: THREE.DoubleSide });
  const boulderMat = new THREE.MeshToonMaterial({ color: 0x64748b, gradientMap: gradMap, side: THREE.DoubleSide });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x101218 });
  const hullMat = new THREE.MeshBasicMaterial({ color: 0x101218, side: THREE.BackSide });

  for (const p of terrain.prims) {
    let mesh: THREE.Mesh;
    if (p.kind === 'box') {
      const w = p.hu * 2;
      const d = p.hv * 2;
      const geo = new THREE.BoxGeometry(w, p.h, d);
      const mat = p.tag === 'deck' ? platMat : stairMat;
      mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p.cx, p.h / 2, p.cz);

      // Garis siku tinta arsitektural tegas (#101218) di setiap anak tangga & platform
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), edgeMat);
      mesh.add(edges);
    } else if (p.kind === 'ramp') {
      const geo = rampGeometry(p.hu, p.hv, p.h, p.smooth);
      mesh = new THREE.Mesh(geo, rampMat);
      mesh.position.set(p.cx, 0, p.cz);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28), edgeMat);
      mesh.add(edges);
    } else if (p.kind === 'dome') {
      const geo = domeGeometry(p.rx, p.rz, p.h, p.ph, p.flatExp ?? 0.6);
      const mat = p.tag === 'boulder' ? boulderMat : rockMat;
      mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p.cx, 0, p.cz);

      // Outline tinta tipis di luar siluet batu
      const outGeo = domeGeometry(p.rx + 0.025, p.rz + 0.025, p.h + 0.022, p.ph, p.flatExp ?? 0.6);
      const outMesh = new THREE.Mesh(outGeo, hullMat);
      outMesh.position.y = -0.004;
      mesh.add(outMesh);
    } else {
      continue;
    }
    mesh.rotation.y = p.yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    walkables.push(mesh);
  }

  // Render tembok padat (`Solid` bertinggi > 2m di Arena, seperti Koridor Tembok)
  for (const s of terrain.solids) {
    if (s.h < 2.0) continue;
    const geo = new THREE.BoxGeometry(s.hu * 2, s.h - s.y0, s.hv * 2);
    const wm = new THREE.Mesh(geo, wallMat);
    wm.position.set(s.cx, s.y0 + (s.h - s.y0) / 2, s.cz);
    wm.rotation.y = s.yaw;
    wm.castShadow = true;
    wm.receiveShadow = true;
    wm.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), edgeMat));
    group.add(wm);
  }

  // Rintangan Bergerak 3D (Sweeper, Twin Pistons, Wrecking Pendulum)
  const hazardView = new ArenaHazardView(gradMap);
  group.add(hazardView.group);

  const a = labelDisc('A', '#facc15');
  a.position.set(POINT_A.x, 0.02, POINT_A.z);
  const b = labelDisc('B', '#fb7185');
  b.position.set(POINT_B.x, 0.02, POINT_B.z);
  group.add(a, b);

  const targetMarker = makeTargetMarker();
  group.add(targetMarker);

  const setTheme = (scn: THREE.Scene, renderer: THREE.WebGLRenderer, theme: SceneTheme) => {
    hemi.color.setHex(0xf8fafc);
    hemi.groundColor.setHex(0x334155);
    sun.color.setHex(0xffffff);
    if (theme === 'dark') {
      const bg = 0x1c212c;
      renderer.setClearColor(bg);
      scn.fog = new THREE.Fog(bg, 45, 150);
      groundMat.map = darkTex;
      groundMat.needsUpdate = true;

      hemi.intensity = 0.95;
      sun.intensity = 1.95;

      stairMat.color.setHex(0xf59e0b);
      platMat.color.setHex(0x3b4354);
      rampMat.color.setHex(0x0ea5e9);
      wallMat.color.setHex(0x475569);
      rockMat.color.setHex(0x475569);
      boulderMat.color.setHex(0x64748b);
      edgeMat.color.setHex(0x0b0d12);
    } else {
      const bg = 0xcfe2f7;
      renderer.setClearColor(bg);
      scn.fog = new THREE.Fog(bg, 50, 175);
      groundMat.map = lightTex;
      groundMat.needsUpdate = true;

      hemi.intensity = 1.15;
      sun.intensity = 2.1;

      stairMat.color.setHex(0xfacc15);
      platMat.color.setHex(0xcbd5e1);
      rampMat.color.setHex(0x38bdf8);
      wallMat.color.setHex(0x94a3b8);
      rockMat.color.setHex(0x94a3b8);
      boulderMat.color.setHex(0x64748b);
      edgeMat.color.setHex(0x101218);
    }
    hazardView.setTheme(theme);
  };

  const baseDispose = disposer(group, [hemi, sun, sun.target, rim]);
  const dispose = (scn: THREE.Scene) => {
    // tekstur grid yang sedang tidak terpasang juga dibebaskan
    darkTex.dispose();
    lightTex.dispose();
    gradMap.dispose();
    baseDispose(scn);
  };

  return {
    group,
    walkables,
    hemi,
    sun,
    rim,
    targetMarker,
    updateDynamic: (simTime: number) => hazardView.update(simTime),
    setTheme,
    dispose,
  };
}

/* ═════════════════════════ KOTA FRONTIER (Blackwater-style) ═════════════════════════ */

const TOWN_COLORS: Record<MatKey, number> = {
  wallCream: 0xd8c39a,
  wallWhite: 0xe9e2d0,
  wallRed: 0xa04b38,
  wallGreen: 0x6f8564,
  wallBlue: 0x6f889c,
  wallTan: 0xb58c63,
  wallGray: 0x908c84,
  wallMustard: 0xc39b4c,
  brick: 0x97513d,
  stone: 0xb9af9d,
  trim: 0xefe6cf,
  trimDark: 0x4a3426,
  door: 0x4d3223,
  roof: 0x62503f,
  roofTin: 0x8a8f95,
  roofDark: 0x3f3b3a,
  deck: 0x9d7751,
  deckDark: 0x6c5037,
  glass: 0x2b3946,
  post: 0x7b5b3f,
  metal: 0x3a3c40,
  leaf: 0x6c8b46,
  leafPine: 0x415f3b,
  trunk: 0x5b4030,
  rock: 0x8b8679,
  rockDark: 0x5f5a52,
  mountain: 0x8796a1,
  mountainFar: 0x9aa7b1,
  plaster: 0xe6dcc4,
  wallpaper: 0x9c5b4a,
  wallpaperBlue: 0x8aa0a8,
  floor: 0xa47c52,
  floorDark: 0x6a4a31,
  cloth: 0x8e3b33,
  clothGreen: 0x3f6b4a,
  rug: 0x8a3a2e,
  goodsRed: 0xb5483a,
  goodsYellow: 0xd9b45a,
  goodsBlue: 0x4f6f99,
  brass: 0xc9a24a,
  bottle: 0x4d7a52,
  chalk: 0x2f4436,
  paper: 0xece3cc,
  fireRed: 0xc0392b,
  void: 0x0d0c0b,
  hay: 0xd8bd6a,
  crop: 0x7c9b48,
  soil: 0x7d6347,
  gravel: 0x9a9388,
  rail: 0x4b4e53,
  plaza: 0xcdbfa3,
  water: 0x6a9db3,
  redRock: 0xb5603f,
  redRockDark: 0x8a432e,
  sand: 0xd3ac7c,
  cactus: 0x5f7f46,
};

/** Tekstur bintik prosedural (rumput kering / tanah jalan) — deterministik. */
function makeSpeckleTexture(base: string, specks: string[], seed: number, density = 2600) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  const rnd = mulberry32(seed);
  for (let i = 0; i < density; i++) {
    g.fillStyle = specks[Math.floor(rnd() * specks.length)];
    g.globalAlpha = 0.25 + rnd() * 0.45;
    const s = 1 + rnd() * 3.5;
    g.fillRect(rnd() * 256, rnd() * 256, s, s * (0.6 + rnd()));
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Ukuran tanah dunia (m) — tekstur rumput 1 ubin per 6 m. */
const GROUND = 3600;
/** Lebar danau selatan (tetap seperti peta asli; tanah diperluas untuk Gurun Luas). */
const LAKE_W = 900;

/**
 * Mesh bukit dari primitif kubah yang SAMA dengan height-field (profil & tepi bergelombang identik),
 * dengan UV dunia agar tekstur rumput menyambung mulus dengan tanah datar.
 */
function hillGeometry(p: DomePrim) {
  const RINGS = 22;
  const SEGS = 56;
  const c = Math.cos(p.yaw);
  const s = Math.sin(p.yaw);
  const pos: number[] = [];
  const uv: number[] = [];
  const push = (lx: number, y: number, lz: number) => {
    const wx = p.cx + lx * c + lz * s;
    const wz = p.cz - lx * s + lz * c;
    pos.push(wx, y, wz);
    uv.push((wx + GROUND / 2) / GROUND, (-wz + GROUND / 2) / GROUND);
  };
  push(0, p.h, 0);
  for (let i = 1; i <= RINGS; i++) {
    const rho = i / RINGS;
    for (let j = 0; j < SEGS; j++) {
      const th = (j / SEGS) * Math.PI * 2;
      const w = rockWobble(th, p.ph);
      push(rho * w * Math.cos(th) * p.rx, p.h * rockProfile(rho, p.flatExp ?? 0.6), rho * w * Math.sin(th) * p.rz);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < SEGS; j++) idx.push(0, 1 + ((j + 1) % SEGS), 1 + j);
  for (let i = 1; i < RINGS; i++) {
    const a = 1 + (i - 1) * SEGS;
    const b = 1 + i * SEGS;
    for (let j = 0; j < SEGS; j++) {
      const j2 = (j + 1) % SEGS;
      idx.push(a + j, a + j2, b + j, a + j2, b + j2, b + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function createTownWorld(scene: THREE.Scene): World {
  return runSteps(createTownWorldSteps(scene));
}

/** Versi bertahap `createTownWorld` (yield label tiap tahap besar) untuk loader berprogres. */
export function* createTownWorldSteps(scene: THREE.Scene): BuildSteps<World> {
  yield 'Tanah & jalan';
  const group = new THREE.Group();
  scene.add(group);
  const walkables: THREE.Object3D[] = [];
  const { hemi, sun, rim } = createLights(scene, 30);
  const gradMap = makeEnvGradient();

  // Tanah rumput kering
  const grassTex = makeSpeckleTexture('#a9a46f', ['#8f915a', '#bdb684', '#96a063', '#7f7a4e'], 11);
  grassTex.repeat.set(GROUND / 6, GROUND / 6);
  const groundMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1, metalness: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GROUND, GROUND), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  walkables.push(ground);

  // Jalan tanah frontier bertekstur alur roda kereta & kerikil (UV dalam meter → tekstur tidak melar)
  const roadTex = makeFrontierRoadTexture(1899);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.96,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  [...ROADS, ...FRONTIER_ROADS, ...DESERT_ROADS].forEach(([x0, z0, x1, z1], i) => {
    const w = x1 - x0;
    const d = z1 - z0;
    const geo = new THREE.PlaneGeometry(w, d);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const alongX = w >= d;
    for (let k = 0; k < uv.count; k++) {
      const ux = (uv.getX(k) * w) / 6.5;
      const uy = (uv.getY(k) * d) / 6.5;
      uv.setXY(k, alongX ? ux : uy, alongX ? uy : ux);
    }
    const m = new THREE.Mesh(geo, roadMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, 0.008 + (i % 12) * 0.002, (z0 + z1) / 2);
    m.receiveShadow = true;
    group.add(m);
    walkables.push(m);
  });

  // Lebar jalur ke halte mengikuti arah perjalanan agar seragam di belokan.
  {
    const rows = 150;
    const geo = new THREE.PlaneGeometry(4.8, 1, 1, rows);
    const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv');
    for (let i = 0; i <= rows; i++) {
      const z = MESA_START + (DESERT.roadZ - 2.5 - MESA_START) * i / rows;
      const slope = (mesaRoadX(z + 0.2) - mesaRoadX(z - 0.2)) / 0.4;
      for (const j of [0, 1]) {
        const k = i * 2 + j, dx = pos.getX(k) / Math.hypot(1, slope);
        pos.setXYZ(k, mesaRoadX(z) + dx, 0.025, z - slope * dx);
        uv.setXY(k, (z - MESA_START) / 6.5, j * 4.8 / 6.5);
      }
    }
    geo.computeVertexNormals();
    const trail = new THREE.Mesh(geo, roadMat);
    trail.receiveShadow = true;
    group.add(trail);
    walkables.push(trail);
  }

  yield 'Pasir gurun';
  // Gurun pasir (Redrock + Gurun Luas): mesh bergelombang mengikuti medan analitik; pantai turun ke bawah air danau
  const sandTex = makeSpeckleTexture('#cfa676', ['#b88c5e', '#ddb987', '#a97b52', '#e4c597'], 23);
  const sandMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1, metalness: 0, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -0.5 });
  {
    const { x0: sx0, z0: sz0, x1: sx1, z1: sz1 } = DESERT;
    const W = sx1 - sx0;
    const D = sz1 - sz0;
    const segX = Math.ceil(W / 4);
    const segZ = Math.ceil(D / 4);
    sandTex.repeat.set(W / 6, D / 6);
    const geo = new THREE.PlaneGeometry(W, D, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cx = (sx0 + sx1) / 2;
    const cz = (sz0 + sz1) / 2;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i) + cz;
      // Sisi pasir mengikuti teras timur sungai, bukan garis batas persegi.
      const fade = Math.max(0, 1 - (pos.getX(i) + W / 2) / 32);
      const x = pos.getX(i) + cx + fade * (5 + 3 * Math.sin(z * 0.107) + 1.8 * Math.sin(z * 0.28));
      pos.setX(i, x - cx);
      pos.setY(i, duneVisualY(x, z) - 0.9 * bayouMask(x, z));
    }
    geo.computeVertexNormals();
    // Pewarnaan gelombang: lekukan lebih gelap, puncak & lereng menghadap matahari lebih terang
    const nrm = geo.attributes.normal as THREE.BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const L = new THREE.Vector3(0.55, 0.45, 0.7).normalize();
    for (let i = 0; i < pos.count; i++) {
      const h = Math.max(0, pos.getY(i));
      const lit = nrm.getX(i) * L.x + nrm.getY(i) * L.y + nrm.getZ(i) * L.z;
      const k = Math.min(1.15, Math.max(0.7, 0.97 + 0.06 * Math.min(1, h / 3) + 2.6 * (lit - 0.451)));
      col[i * 3] = k;
      col[i * 3 + 1] = k;
      col[i * 3 + 2] = k * 0.98;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const sand = new THREE.Mesh(geo, sandMat);
    sand.position.set(cx, 0, cz);
    sand.receiveShadow = true;
    group.add(sand);
    walkables.push(sand);
  }

  yield 'Danau';
  // Danau beriak prosedural
  const waterTex = makeLakeWaterTexture(404);
  addRanges(group, walkables);
  const updateRivers = addWatersheds(group, walkables, waterTex);
  const waterMat = new THREE.MeshToonMaterial({ color: 0x6a9db3, map: waterTex, gradientMap: gradMap });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(LAKE_W, 400), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.03, WATER_Z + 200);
  water.receiveShadow = true;
  group.add(water);
  const shoreMat = new THREE.MeshStandardMaterial({ color: 0x8f7d5f, roughness: 1 });
  // Sisakan muara bebas, termasuk saluran yang dipahat di Pinecrest.
  for (const [a, b] of [[-LAKE_W / 2, -252], [-244, WEST.x - WEST.half],
    [WEST.x + WEST.half, EAST.x - EAST.half], [EAST.x + EAST.half, LAKE_W / 2]]) {
    const shore = new THREE.Mesh(new THREE.PlaneGeometry(b - a, 1.2), shoreMat);
    shore.rotation.x = -Math.PI / 2;
    shore.position.set((a + b) / 2, 0.02, WATER_Z - 0.2);
    group.add(shore);
  }

  yield 'Tanah rawa';
  // Rawa Bayou: tanah lumpur-rumput bergundukan + air keruh + jalur tanah
  const swampTex = makeSpeckleTexture('#5f6a3c', ['#4d5632', '#73804a', '#6a5a3a', '#829156'], 57, 3400);
  const swampMat = new THREE.MeshStandardMaterial({ map: swampTex, roughness: 1, metalness: 0, vertexColors: true });
  const bayouWaterMat = waterMat.clone();
  bayouWaterMat.color.setHex(0x3c5a5e);
  bayouWaterMat.polygonOffset = true;
  bayouWaterMat.polygonOffsetFactor = -0.2;
  bayouWaterMat.polygonOffsetUnits = -0.2;
  {
    const x0 = BAYOU.x0 - 40;
    const x1 = BAYOU.x1;
    const z0 = BAYOU.z0 - 40;
    const z1 = BAYOU.z1 + 40;
    const W = x1 - x0;
    const D = z1 - z0;
    swampTex.repeat.set(W / 5, D / 5);
    const geo = new THREE.PlaneGeometry(W, D, Math.ceil(W / 3), Math.ceil(D / 3));
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + cx;
      const z = pos.getZ(i) + cz;
      const m = bayouMask(x, z);
      const h = swampHeight(x, z);
      pos.setY(i, h + 0.006 - 0.9 * (1 - m));
      // lumpur basah gelap di dekat air, rumput lebih terang di gundukan
      const k = 0.72 + 0.55 * Math.min(1, Math.max(0, (h - BAYOU.waterY) / 0.35));
      col[i * 3] = k * 1.02;
      col[i * 3 + 1] = k;
      col[i * 3 + 2] = k * 0.9;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const swamp = new THREE.Mesh(geo, swampMat);
    swamp.position.set(cx, 0, cz);
    swamp.receiveShadow = true;
    group.add(swamp);
    walkables.push(swamp);
    const [wx0, wz0, wx1, wz1] = BAYOU_WATER;
    const bw = new THREE.Mesh(new THREE.PlaneGeometry(wx1 - wx0, wz1 - wz0), bayouWaterMat);
    bw.rotation.x = -Math.PI / 2;
    bw.position.set((wx0 + wx1) / 2, BAYOU.waterY, (wz0 + wz1) / 2);
    bw.receiveShadow = true;
    group.add(bw);
    BAYOU_TRAILS.forEach(([tx0, tz0, tx1, tz1], i) => {
      const w = tx1 - tx0;
      const d = tz1 - tz0;
      const g = new THREE.PlaneGeometry(w, d);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      const alongX = w >= d;
      for (let k = 0; k < uv.count; k++) {
        const ux = (uv.getX(k) * w) / 6.5;
        const uy = (uv.getY(k) * d) / 6.5;
        uv.setXY(k, alongX ? ux : uy, alongX ? uy : ux);
      }
      const m = new THREE.Mesh(g, roadMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set((tx0 + tx1) / 2, BAYOU.dryY + 0.012 + i * 0.002, (tz0 + tz1) / 2);
      m.receiveShadow = true;
      group.add(m);
      walkables.push(m);
    });
  }

  // Oasis berbentuk alami: cincin pasir basah + air
  const wetMat = new THREE.MeshStandardMaterial({ color: 0x9c7a52, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const pondMat = waterMat.clone();
  pondMat.polygonOffset = true;
  pondMat.polygonOffsetFactor = -3;
  pondMat.polygonOffsetUnits = -6;
  for (const p of PONDS) {
    for (const [scale, mat, y] of [
      [1.14, wetMat, 0.012],
      [1.0, pondMat, 0.06],
    ] as const) {
      const pts = pondOutline(p, scale).map(([x, z]) => new THREE.Vector2(x - p.x, -(z - p.z)));
      const g = new THREE.ShapeGeometry(new THREE.Shape(pts), 1);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, mat);
      m.position.set(p.x, y, p.z);
      m.receiveShadow = true;
      group.add(m);
      walkables.push(m);
    }
  }
  // Sungai besar di timur Port Belle Rive
  {
    // Muara lebar di luar lembah. Pertahankan sisi barat di dermaga,
    // kelokkan tepian di hulu dan lanjutkan arus sampai batas dunia.
    const estuary = new THREE.PlaneGeometry(360, GROUND, 1, 180);
    estuary.rotateX(-Math.PI / 2);
    const pos = estuary.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const width = 310 + 25 * Math.sin(z / 92) + 22 * Math.cos(z / 59);
      const shift = Math.max(0, Math.min(1, (-z - 330) / 480)) * 66 * Math.sin(z / 105);
      pos.setX(i, BELLE.riverX + shift + (pos.getX(i) > 0 ? width : 0));
    }
    const riverMat = waterMat.clone();
    riverMat.color = waterMat.color;
    riverMat.map = waterTex.clone();
    riverMat.map.repeat.set(20, 204);
    const river = new THREE.Mesh(estuary, riverMat);
    river.position.y = 0.03;
    river.receiveShadow = true;
    group.add(river);
  }
  // Jalan batu kota Port Belle Rive
  const cobbleTex = makeSpeckleTexture('#8f8678', ['#7a7266', '#a39a8c', '#6d665c', '#b3aa9a'], 41, 4200);
  const cobbleMat = new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  CITY_STREETS.forEach(([x0, z0, x1, z1], i) => {
    const w = x1 - x0;
    const d = z1 - z0;
    const g = new THREE.PlaneGeometry(w, d);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * w) / 4, (uv.getY(k) * d) / 4);
    const m = new THREE.Mesh(g, cobbleMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, 0.01 + (i % 8) * 0.002, (z0 + z1) / 2);
    m.receiveShadow = true;
    group.add(m);
    walkables.push(m);
  });

  yield 'Tekstur bangunan';
  // Bangunan, interior, boardwalk & dermaga dengan tekstur prosedural frontier 1:1
  const townTexPack = buildTownMaterialTextures(TOWN_COLORS);
  const mats = {} as Record<MatKey, THREE.MeshToonMaterial>;
  for (const k of Object.keys(TOWN_COLORS) as MatKey[]) {
    const tex = townTexPack.textures[k];
    mats[k] = new THREE.MeshToonMaterial({
      color: tex ? 0xffffff : TOWN_COLORS[k],
      map: tex ?? null,
      gradientMap: gradMap,
    });
  }
  mats.water = waterMat;
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x101218 });
  const kit = new Kit(new Terrain(), true);
  yield* buildTownSteps(kit);

  // Bukit memakai material tanah yang sama
  for (const p of kit.terrain.prims) {
    if (p.kind !== 'dome' || p.tag !== 'hill') continue;
    const m = new THREE.Mesh(hillGeometry(p), groundMat);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    walkables.push(m);
  }

  // Gunung Pinecrest: mesh dari grid tinggi yang sama dengan fisika (kaki selalu tepat di permukaan terlihat)
  {
    const mtn = buildMountainMesh(makeSpeckleTexture('#f1efea', ['#d9d5cc', '#fbfaf7', '#c9c4b9', '#e8e4dc'], 77, 4200), gradMap);
    group.add(mtn);
    walkables.push(mtn);
  }

  yield 'Permukaan Pinecrest';
  let pineFlow: THREE.Texture;
  // Pinecrest: jalan berkelok & sungai lereng sebagai mesh pita menerus yang menempel ke mesh bukit yang dirender
  {
    // tinggi PERMUKAAN YANG DIRENDER (mesh bukit 22 cincin, linear antar-cincin) dihitung langsung — tanpa raycast (cepat)
    const RINGS = 22;
    const hills = kit.terrain.prims.filter((q): q is DomePrim => q.kind === 'dome' && q.tag === 'hill');
    const surf = (x: number, z: number) => {
      let best = 0;
      for (const p of hills) {
        const dx = x - p.cx;
        const dz = z - p.cz;
        if (dx * dx + dz * dz > p.rad * p.rad) continue;
        const c = Math.cos(p.yaw);
        const sn = Math.sin(p.yaw);
        const a = (dx * c - dz * sn) / p.rx;
        const b = (dx * sn + dz * c) / p.rz;
        const rho = Math.hypot(a, b) / rockWobble(Math.atan2(b, a), p.ph);
        if (rho >= 1) continue;
        const f = rho * RINGS;
        const i0 = Math.floor(f);
        const fe = p.flatExp ?? 0.6;
        const y = p.h * (rockProfile(i0 / RINGS, fe) + (rockProfile(Math.min(1, (i0 + 1) / RINGS), fe) - rockProfile(i0 / RINGS, fe)) * (f - i0));
        if (y > best) best = y;
      }
      return best;
    };
    const pine = buildPinecrestSurfaces(group, surf, { roadTex, waterTex, groundMat, carve: (x, z) => kit.terrain.carveAt(x, z) });
    pineFlow = pine.waterTex;
    for (const pm of pine.meshes) walkables.push(pm);
  }

  const notClickable: MatKey[] = ['mountain', 'mountainFar', 'leaf', 'leafPine', 'trunk'];
  yield 'Menggabungkan mesh & garis';
  for (const { key, mesh } of kit.finish(group, mats, edgeMat, ['mountain', 'mountainFar'])) {
    if (!notClickable.includes(key)) walkables.push(mesh);
  }

  const targetMarker = makeTargetMarker();
  group.add(targetMarker);


  // Langit siang 360° (equirect, tanpa matahari) — Poly Haven "Kloofendal 43d Clear Pure Sky" (CC0), matahari dihapus.
  let skyTex: THREE.Texture | null = null;
  let skyScene: THREE.Scene | null = null;
  const SKY_SPIN = (Math.PI * 2) / 1800; // 1 putaran / 30 menit
  const getSky = () => {
    if (!skyTex) {
      skyTex = new THREE.TextureLoader().load('/sky/sky_day_4k.jpg');
      skyTex.mapping = THREE.EquirectangularReflectionMapping;
      skyTex.colorSpace = THREE.SRGBColorSpace;
    }
    return skyTex;
  };

  const setTheme = (scn: THREE.Scene, renderer: THREE.WebGLRenderer, theme: SceneTheme) => {
    skyScene = scn;
    if (theme === 'dark') {
      // Malam: cahaya bulan kebiruan + jendela & lentera menyala hangat
      const bg = 0x141b27;
      renderer.setClearColor(bg);
      if (scn.background === skyTex) scn.background = null;
      scn.fog = new THREE.Fog(bg, 50, 430);
      hemi.color.setHex(0x8193b8);
      hemi.groundColor.setHex(0x2a241e);
      hemi.intensity = 0.6;
      sun.color.setHex(0xb4c6ff);
      sun.intensity = 0.95;
      rim.intensity = 0.25;
      mats.glass.emissive.setHex(0xffb35a);
      mats.glass.emissiveIntensity = 0.95;
      waterMat.color.setHex(0x2a4459);
      pondMat.color.copy(waterMat.color);
      edgeMat.color.setHex(0x0b0d12);
    } else {
      // Siang cerah: langit 360° + kabut sewarna horizon langit
      const bg = 0xebeff2;
      renderer.setClearColor(bg);
      scn.background = getSky();
      scn.fog = new THREE.Fog(bg, 105, 655);
      hemi.color.setHex(0xf6f1e6);
      hemi.groundColor.setHex(0x6b5a45);
      hemi.intensity = 1.1;
      sun.color.setHex(0xfff0d6);
      sun.intensity = 2.2;
      rim.intensity = 0.35;
      mats.glass.emissive.setHex(0x000000);
      mats.glass.emissiveIntensity = 0;
      waterMat.color.setHex(0x6a9db3);
      pondMat.color.copy(waterMat.color);
      edgeMat.color.setHex(0x101218);
    }
  };

  const baseDispose = disposer(group, [hemi, sun, sun.target, rim]);
  const updateDynamic = (simTime: number) => {
    if (skyScene && skyTex && skyScene.background === skyTex) skyScene.backgroundRotation.y = simTime * SKY_SPIN;
    updateRivers(simTime);
    pineFlow.offset.x = -simTime * 0.19;
  };

  const dispose = (scn: THREE.Scene) => {
    if (skyTex) {
      if (scn.background === skyTex) scn.background = null;
      skyTex.dispose();
      skyTex = null;
    }
    gradMap.dispose();
    grassTex.dispose();
    sandTex.dispose();
    cobbleTex.dispose();
    pondMat.dispose();
    swampTex.dispose();
    bayouWaterMat.dispose();
    roadTex.dispose();
    waterTex.dispose();
    townTexPack.disposeAll();
    baseDispose(scn);
  };

  return { group, walkables, hemi, sun, rim, targetMarker, setTheme, updateDynamic, dispose };
}
