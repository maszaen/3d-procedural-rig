/**
 * town.ts — Kota tepi jurang bergaya frontier 1899 (terinspirasi Blackwater, RDR2).
 *
 * Denah (meter, +x = timur, +z = selatan/arah jurang):
 *   - Main Street (timur–barat) z ∈ [−6, 6], deretan ruko false-front & hotel di kedua sisi dengan
 *     boardwalk kayu setinggi 0.30 m (bisa dinaiki langsung, β tangga ≤ 0.55 m) + kanopi bertiang.
 *   - Church Street (utara–selatan) x ∈ [−5, 5]: ke utara menuju perumahan & gereja, ke selatan ke jurang.
 *   - Oak Avenue z ∈ [−44, −38]: rumah-rumah berteras dan pagar kayu.
 *   - Tepi jurang: jalan, promenade kayu z ∈ [26.5, 30], gardu pandang x ∈ [10, 14] menjorok ke jurang.
 *
 * Semua bangunan/tiang/pagar = dinding padat (Terrain.solids). Boardwalk/teras/gardu pandang = lantai pijak.
 */
import { buildMountain } from './mountain';
import { runSteps, type BuildSteps } from './steps';
import { Kit, MatKey } from './kit';
import { mulberry32 } from './mathx';
import type { MapInfo } from './world';
import { MOUTH, caveSpots, caveZone, insideKarst, valleyEdge } from './karst';
import { REDROCK_V6, channelAt, inReach } from './redrockReach';
import { buildRedrockBanks } from './redrockBanks';
import { linkSpots, linkZone } from './karstLinks';
import { atHome, buildHomestead, HOME } from './homestead';
import { FLOOR, CEDAR_DECK, buildGorge } from './gorge';
import { buildGraniteCity, buildWillow } from './granite';
import { buildCrossing } from './highBridge';
import { buildRanges } from './ranges';
import { buildWatersheds, WEST, EAST, nearRiver, sectionAt, LAKE_Z } from './watershed';
import { BORE, NORTH_BORE, railDistance, LINE_Z, GRANITE_Z } from './railway';
import { buildFrontier, FRONTIER_TREE_CLEAR, REDROCK } from './frontier';
import { buildPinecrest, PINECREST_CLEAR, PINECREST_ROADS } from './pinecrest';
import { buildDesert, DESERT, PONDS, portBank } from './desert';
import { buildBelleRive, BELLE } from './belleRive';
import { buildBayou, bayouMask, CAMP_HILL, CAMP_VALLEY } from './bayou';
import type { PlantKind } from '../assets/plants';
import type { RockSkin } from '../assets/rocks';
import { chimney, cornice, flatRoof, sideWalls } from './facade';
import { BW_H, lamp, barrel, crate, hitchRail, trough, bench, railRun, railing, fence, wagon, tree, bush, produce } from './props';
import {
  Inner,
  HoleRect,
  shell,
  upperFloor,
  ShellOpts,
  furnishSaloon,
  furnishSaloonUpper,
  furnishSheriff,
  furnishSheriffUpper,
  furnishStore,
  furnishHouse,
  SALOON_U,
  SHERIFF_U,
} from './interiors';
import {
  buildPlaza,
  buildPark,
  buildTownHall,
  buildFirehouse,
  buildSchool,
  buildStation,
  buildCreek,
  buildRanch,
  buildHills,
  buildCave,
  buildMine,
  buildCamp,
  EXTRA_ROADS,
  CLEAR_ZONES,
  PLAZA,
  PARK,
  STATION_X,
  TRACK_X,
  RANCH,
  CAVE,
  MINE,
  CAMP,
} from './districts';

export const MAIN_HALF = 6;
export const BW_D = 2.4;
export { BW_H };
export const ROW_FRONT = MAIN_HALF + BW_D;
export const CROSS_HALF = 5;
export const OAK_Z0 = -44;
export const OAK_Z1 = -38;
export const WF_Z0 = 19;
export const PROM_Z0 = 26.5;
export const TOWN_INFO: MapInfo = {
  label: 'TOWN',
  spawn: { x: 0, z: 0, headingDeg: 90 },
  nav: { x0: -365, z0: -302, x1: 1140, z1: 706 },
  teleports: [
    { id: 'main', label: 'Main Street', x: 0, z: 0, headingDeg: 90 },
    { id: 'saloon', label: '▣ Saloon', x: -12.5, z: 10.0, headingDeg: 0 },
    { id: 'saloon2', label: '▣ Saloon Lt. 2', x: -12.5, z: 13.2, headingDeg: 0, y: 3.46 },
    { id: 'sheriff', label: '▣ Sheriff + Jail', x: 37.5, z: -10.2, headingDeg: 180 },
    { id: 'sheriff2', label: '▣ Sheriff Lt. 2', x: 37.6, z: -12.5, headingDeg: 180, y: 3.5 },
    { id: 'store', label: '▣ General Store', x: -19.0, z: -9.8, headingDeg: 180 },
    { id: 'house', label: '▣ Family Home', x: -14.8, z: -51.0, headingDeg: 180 },
    { id: 'school', label: '▣ School', x: -57.4, z: -41, headingDeg: -90 },
    { id: 'fire', label: '▣ Fire Station', x: -13.5, z: -30.4, headingDeg: -90 },
    { id: 'park', label: 'Town Park', x: -45, z: -69.5, headingDeg: 180 },
    { id: 'hall', label: 'Town Hall', x: 8.4, z: -29.2, headingDeg: 90 },
    { id: 'oak', label: 'Homes', x: 0, z: -41, headingDeg: 90 },
    { id: 'church', label: 'Church', x: 0, z: -80, headingDeg: 180 },
    { id: 'station', label: 'Train Station', x: 82.0, z: -0.5, headingDeg: 180 },
    { id: 'union', label: 'Union Market', x: 40, z: -74, headingDeg: 180 },
    { id: 'silver', label: 'Silver Cut · Ore Loading', x: 74, z: -129, headingDeg: 90 },
    { id: 'railBend', label: 'Railway · North Gap', x: 119, z: -223, headingDeg: 130 },
    { id: 'dryMesa', label: 'Dry Mesa Stop', x: 540, z: -258, headingDeg: 110 },
    { id: 'railPort', label: 'Terminal Port Belle Rive', x: 1070, z: -252, headingDeg: 180 },
    { id: 'cedarFalls', label: 'Cedar Falls', x: -59, z: -268, headingDeg: -142 },
    { id: 'redTunnel', label: 'Redrock Tunnel', x: 200, z: -263, headingDeg: 100 },
    { id: 'redFalls', label: 'Redrock Falls', x: 232, z: -205, headingDeg: 127 },
    { id: 'trestle', label: 'Iron Crown Bridge', x: 82.5, z: 176, headingDeg: 0, y: 0.1 },
    { id: 'switchback', label: 'Willow Descent Road', x: -220, z: 56, headingDeg: 0 },
    { id: 'willow', label: 'Willow Bend Village', x: 0, z: 206, headingDeg: 90, y: FLOOR },
    { id: 'willowCreek', label: 'Village Bridge', x: -82, z: 206, headingDeg: 90, y: CEDAR_DECK },
    { id: 'willowFalls', label: 'Foot of Redrock Falls', x: 130, z: 160, headingDeg: 155, y: FLOOR },
    { id: 'karstMouth', label: 'East Karst · Cave Mouth', x: MOUTH.x, z: MOUTH.z - 50, headingDeg: 0, y: MOUTH.y },
    ...caveSpots,
    ...linkSpots,
    { id: 'granitePass', label: 'Granite Pass · Tunnel', x: 82.5, z: 452, headingDeg: 0 },
    { id: 'graniteExit', label: 'Granite Pass · South Plain', x: 82.5, z: 705, headingDeg: 0 },
    { id: 'graniteStation', label: 'Granite City · Station', x: -212, z: 887, headingDeg: 0, y: 0.36 },
    { id: 'graniteSquare', label: 'Granite City · Square', x: -212, z: 951, headingDeg: 0, y: 0.15 },
    { id: 'homestead', label: 'Forest Homestead', x: HOME.x, z: HOME.z - 26, headingDeg: 0 },
    { id: 'pier', label: 'Willow Overlook', x: 12, z: 47, headingDeg: 0 },
    { id: 'prom', label: 'Cliff Promenade', x: -20, z: 28.2, headingDeg: 90 },
    { id: 'bridge', label: 'River Bridge', x: -71.5, z: 0, headingDeg: -90 },
    { id: 'ranch', label: 'Ranch', x: -96, z: 0, headingDeg: -90 },
    { id: 'pinecrest', label: 'Pinecrest (Mountain Town)', x: -168, z: -42, headingDeg: -90 },
    { id: 'camp', label: 'Campsite', x: 5, z: -145.5, headingDeg: 180 },
    { id: 'cave', label: '▣ Cave', x: -55.7, z: -127.5, headingDeg: 180 },
    { id: 'mine', label: '▣ Old Mine', x: 45, z: -141, headingDeg: 180 },
    { id: 'redroad', label: 'Redrock Road (Rail Crossing)', x: 76, z: 22.5, headingDeg: 90 },
    { id: 'redbridge', label: 'Great Redrock Bridge', x: 156, z: 22.5, headingDeg: 90, y: 3.2 },
    { id: 'canyon', label: 'Redrock Canyon', x: 219.5, z: 0, headingDeg: 180 },
    { id: 'redMarket', label: 'Redrock Market', x: 304, z: -64, headingDeg: 180 },
    { id: 'fort', label: 'Fort Redrock', x: 219.5, z: -88, headingDeg: 180 },
    { id: 'desert', label: 'Open Desert', x: 520, z: 22.5, headingDeg: 90 },
    { id: 'oasis', label: 'Great Oasis', x: 604, z: -350, headingDeg: 180 },
    { id: 'belle', label: 'Port Belle Rive Gate', x: 885, z: 22.5, headingDeg: 90 },
    { id: 'belleSquare', label: 'Cathedral Square (Belle Rive)', x: 987.5, z: -50, headingDeg: 180, y: 0.15 },
    { id: 'belleDocks', label: 'Port Belle Rive Docks', x: 1134, z: 0, headingDeg: 90, y: 0.4 },
    { id: 'bayou', label: 'Bayou Trail', x: 1070, z: 200, headingDeg: 0, y: 0.32 },
    { id: 'campHill', label: 'Hill Camp', x: 700, z: 291, headingDeg: 0, y: 6 },
    { id: 'campValley', label: 'Valley Camp', x: 1022, z: 410, headingDeg: 0, y: 0.32 },
  ],
};

export const WATER_Z = LAKE_Z;
export const PIER_X0 = 10;
export const PIER_X1 = 14;
export const PIER_Z1 = 52;
export const CHURCH_Z = -86;

/** Jalan tanah [x0, z0, x1, z1] — dipakai untuk mesh jalan & larangan penempatan pohon. */
export const ROADS: Array<[number, number, number, number]> = [
  [-64, -MAIN_HALF, 64, MAIN_HALF],
  [-CROSS_HALF, CHURCH_Z + 2, CROSS_HALF, PROM_Z0],
  [-56, OAK_Z0, 52, OAK_Z1],
  [-64, WF_Z0, 64, PROM_Z0],
  // Lingkar distribusi: gudang → pasar → Oak → stasiun → jalan gardu pandang.
  [57, -96, 63, 20],
  [49, -44, 58, -38],
  [62, -23, 72, -15],
  [62, -10, 72, 10],
  [72, -10, 80, -7],
  [72, 7, 80, 10],
  [-68, -23.1, 58, -20.2], // gang servis belakang ruko
  [-61, -21, -56, 20],
  [22, -95, 27, -44],
  [24, -95, 58, -90],
  [24, -77, 58, -71],
  [24, -65, 58, -60],
  [37, -90, 43, -65],
  [57, -81, 73, -75],
  [65, -79, 69, -23], // jalur gerobak belakang gudang
  [61, -122, 103, -117], // akses ke lembah air terjun
  [99, -132, 103, 20],
  [100, -132, 134, -129],
  [130, -130, 134, -123],
  [-70, -149, -66, -125],
  [-74.8, -61, -66, -59],
  ...EXTRA_ROADS,
  ...PINECREST_ROADS,
];

export type InteriorKind = 'saloon' | 'sheriff' | 'store';

type ShopKind = 'false1' | 'false2' | 'hotel' | 'brick';
interface ShopSpec {
  kind: ShopKind;
  w: number;
  wall: MatKey;
  sign: string;
  gapAfter?: boolean;
  interior?: InteriorKind;
}

const ROWS: Array<{ dir: 1 | -1; north: boolean; shops: ShopSpec[] }> = [
  {
    dir: -1,
    north: true,
    shops: [
      { kind: 'brick', w: 9, wall: 'brick', sign: 'BANK' },
      { kind: 'false2', w: 7, wall: 'wallCream', sign: 'GENERAL STORE', interior: 'store' },
      { kind: 'false1', w: 6, wall: 'wallGreen', sign: 'BARBER' },
      { kind: 'false1', w: 6, wall: 'wallRed', sign: 'GUNSMITH', gapAfter: true },
      { kind: 'false2', w: 8, wall: 'wallBlue', sign: 'POST OFFICE' },
      { kind: 'false1', w: 6, wall: 'wallTan', sign: 'BUTCHER' },
    ],
  },
  {
    dir: 1,
    north: true,
    shops: [
      { kind: 'hotel', w: 12, wall: 'wallWhite', sign: 'GRAND HOTEL' },
      { kind: 'false1', w: 6, wall: 'wallMustard', sign: 'TAILOR' },
      { kind: 'false2', w: 7, wall: 'wallGray', sign: 'DOCTOR', gapAfter: true },
      { kind: 'brick', w: 8, wall: 'brick', sign: 'SHERIFF', interior: 'sheriff' },
      { kind: 'false1', w: 6, wall: 'wallGreen', sign: 'TELEGRAPH' },
    ],
  },
  {
    dir: -1,
    north: false,
    shops: [
      { kind: 'hotel', w: 12, wall: 'wallRed', sign: 'SALOON', interior: 'saloon' },
      { kind: 'false1', w: 6, wall: 'wallCream', sign: 'BAKERY' },
      { kind: 'false2', w: 7, wall: 'wallTan', sign: 'MERCANTILE', gapAfter: true },
      { kind: 'false1', w: 6, wall: 'wallGray', sign: 'UNDERTAKER' },
      { kind: 'false2', w: 8, wall: 'wallMustard', sign: 'THEATRE' },
    ],
  },
  {
    dir: 1,
    north: false,
    shops: [
      { kind: 'false2', w: 8, wall: 'wallBlue', sign: 'RESTAURANT' },
      { kind: 'brick', w: 8, wall: 'brick', sign: 'NEWSPAPER' },
      { kind: 'false1', w: 6, wall: 'wallWhite', sign: 'PHOTOGRAPHY', gapAfter: true },
      { kind: 'hotel', w: 11, wall: 'wallGreen', sign: 'BOARDING HOUSE' },
      { kind: 'false1', w: 6, wall: 'wallTan', sign: 'STABLES' },
    ],
  },
];

const NORTH_DEPTH = 11;
const SOUTH_DEPTH = 9;

/** Area terlarang pohon (AABB dunia) — diisi saat membangun deretan ruko/rumah/gereja/menara. */
type Rect = [number, number, number, number];

export function buildTown(kit: Kit, redrock = false) {
  runSteps(buildTownSteps(kit, redrock));
}

/** Versi bertahap `buildTown` (untuk loader berprogres). */
export function* buildTownSteps(kit: Kit, redrock = false): BuildSteps<void> {
  yield 'Town center';
  const reserved: Rect[] = [];
  const reserve = (lx0: number, lz0: number, lx1: number, lz1: number) => {
    const pts = [kit.toWorld(lx0, lz0), kit.toWorld(lx1, lz0), kit.toWorld(lx0, lz1), kit.toWorld(lx1, lz1)];
    reserved.push([
      Math.min(...pts.map((p) => p.x)),
      Math.min(...pts.map((p) => p.z)),
      Math.max(...pts.map((p) => p.x)),
      Math.max(...pts.map((p) => p.z)),
    ]);
  };

  /* ═════════ MAIN STREET: dua sisi ruko ═════════ */
  for (const row of ROWS) {
    const zFront = row.north ? -ROW_FRONT : ROW_FRONT;
    const yaw = row.north ? 0 : Math.PI;
    const depth = row.north ? NORTH_DEPTH : SOUTH_DEPTH;
    let along = 6.5;
    const bounds: number[] = [along];
    for (const [i, sh] of row.shops.entries()) {
      const cx = row.dir * (along + sh.w / 2);
      kit.setFrame(cx, zFront, yaw);
      // Tetangga berikutnya ada di sisi `next` bingkai toko ini.
      const next = row.dir * (row.north ? 1 : -1), open = (side: number) => (side === next ? i === row.shops.length - 1 || !!sh.gapAfter : i === 0 || !!row.shops[i - 1].gapAfter);
      buildShop(kit, sh, depth, { left: open(-1), right: open(1) });
      // Fasad kedua terlihat dari gardu pandang dan gang servis. Hindari ruang
      // cutaway pada bangunan berinterior.
      if (!sh.interior) kit.withLocal(0, -depth - 0.02, Math.PI, () => {
        kit.door(0, 0.05, 0, 1.4, 2.35, true);
        kit.boxC('roofTin', 0, 2.67, 0.55, 2.45, 0.1, 1.25, 0.21);
        for (const side of [-1, 1]) {
          kit.win(side * sh.w * 0.32, 1.25, 0, 0.95, 1.15);
          if (sh.kind !== 'false1') kit.win(side * sh.w * 0.25, 4.15, 0, 1.1, 1.36);
        }
        if (!row.north && sh.w >= 8) kit.sign(sh.sign, 0, 3.36, 0.025, sh.w * 0.65, 0.66);
      });
      along += sh.w + (sh.gapAfter ? 2.2 : 0.2);
      bounds.push(along);
    }
    const end = along - 0.2;

    // Boardwalk menerus sepanjang deretan + anak tangga di ujung & tengah
    kit.setFrame(0, 0, 0);
    const bwZ = row.north ? -(MAIN_HALF + BW_D / 2) : MAIN_HALF + BW_D / 2;
    const x0 = row.dir * 6;
    const x1 = row.dir * end;
    const cxBW = (x0 + x1) / 2;
    const lenBW = Math.abs(x1 - x0);
    kit.walk('deck', cxBW, bwZ, lenBW, BW_D, BW_H, 'boardwalk');
    const edgeZ = row.north ? -MAIN_HALF : MAIN_HALF;
    kit.box('deckDark', cxBW, 0, edgeZ + (row.north ? 0.03 : -0.03), lenBW, BW_H - 0.02, 0.06);
    for (const t of [0.04, 0.5, 0.96]) {
      const sx = x0 + (x1 - x0) * t;
      kit.walk('deck', sx, edgeZ + (row.north ? 0.22 : -0.22), 2.4, 0.44, 0.15, 'step');
    }
    kit.walk('deck', x1 + row.dir * 0.22, bwZ, 0.44, 2.0, 0.15, 'step');
    kit.walk('deck', x0 - row.dir * 0.22, bwZ, 0.44, 2.0, 0.15, 'step');

    // Lampu jalan di setiap batas bangunan (tepi jalan, depan boardwalk)
    const lampZ = row.north ? -(MAIN_HALF - 0.3) : MAIN_HALF - 0.3;
    for (let i = 0; i < bounds.length; i += 2) {
      lamp(kit, row.dir * (bounds[i] - 0.1), lampZ, 0);
    }
    reserve(Math.min(x0, x1) - 2, row.north ? -ROW_FRONT - depth - 1 : MAIN_HALF, Math.max(x0, x1) + 2, row.north ? -MAIN_HALF : ROW_FRONT + depth + 1);
  }

  /* ═════════ PERABOT JALAN ═════════ */
  kit.setFrame(0, 0, 0);
  hitchRail(kit, -12.5, 5.2, 3.2);
  hitchRail(kit, 12.5, -5.2, 3.6);
  hitchRail(kit, -40, 5.2, 3.0);
  hitchRail(kit, 46, 5.2, 3.0);
  trough(kit, -17.5, 5.2);
  trough(kit, 18.5, -5.2);
  wagon(kit, -24, -3.2, 0.08);
  wagon(kit, 31, 3.4, Math.PI - 0.12);
  wagon(kit, -8, 22.6, Math.PI / 2);

  // Tong & peti di boardwalk (merapat ke fasad)
  const clutter: Array<[number, number, 'b' | 'c']> = [
    [-16.2, -8.0, 'b'],
    [-16.9, -8.0, 'b'],
    [-29.3, -8.0, 'c'],
    [23.9, -8.0, 'c'],
    [36.5, -8.0, 'b'],
    [-19.2, 8.0, 'b'],
    [-34.7, 8.0, 'c'],
    [16.9, 8.0, 'b'],
    [16.2, 8.0, 'b'],
    [43.4, 8.0, 'c'],
  ];
  for (const [x, z, k] of clutter) {
    if (k === 'b') barrel(kit, x, BW_H, z);
    else crate(kit, x, BW_H, z, 0.75);
  }

  /* ═════════ PROMENADE & GARDU PANDANG ═════════ */
  kit.setFrame(0, 0, 0);
  const promLen = 92;
  const promZ = (PROM_Z0 + WATER_Z) / 2;
  kit.walk('deck', 0, promZ, promLen, WATER_Z - PROM_Z0, BW_H, 'boardwalk');
  kit.box('deckDark', 0, 0, PROM_Z0 - 0.03, promLen, BW_H - 0.02, 0.06);
  for (let x = -40; x <= 40; x += 16) kit.walk('deck', x, PROM_Z0 - 0.22, 3.0, 0.44, 0.15, 'step');
  kit.walk('deck', -promLen / 2 - 0.22, promZ, 0.44, 3.0, 0.15, 'step');
  kit.walk('deck', promLen / 2 + 0.22, promZ, 0.44, 3.0, 0.15, 'step');
  // Pagar promenade dengan bukaan ke gardu pandang.
  for (let x = -promLen / 2; x <= promLen / 2 + 0.01; x += 2) {
    if (x > PIER_X0 - 0.5 && x < PIER_X1 + 0.5) continue;
    kit.box('post', x, BW_H, WATER_Z - 0.1, 0.12, 1.0, 0.12);
  }
  railRun(kit, -promLen / 2, PIER_X0 - 1, WATER_Z - 0.1);
  railRun(kit, PIER_X1 + 1, promLen / 2, WATER_Z - 0.1);
  for (let x = -promLen / 2 + 8; x < promLen / 2; x += 16) {
    if (x > PIER_X0 - 3 && x < PIER_X1 + 3) continue;
    lamp(kit, x, WATER_Z - 0.55, BW_H);
    bench(kit, x + 4, WATER_Z - 0.75);
  }

  // Pertahankan posisi dek lama untuk adegan yang sudah direkam.
  const pierLen = PIER_Z1 - WATER_Z;
  const pierCx = (PIER_X0 + PIER_X1) / 2;
  kit.walk('deck', pierCx, WATER_Z + pierLen / 2, PIER_X1 - PIER_X0, pierLen, BW_H, 'pier');
  for (let z = WATER_Z + 1.5; z <= PIER_Z1 - 0.2; z += 3) {
    for (const x of [PIER_X0 + 0.12, PIER_X1 - 0.12]) {
      kit.cyl('post', x, -0.6, z, 0.16, 0.88, 8);
      kit.box('post', x, BW_H, z, 0.12, 1.0, 0.12);
    }
  }
  for (const x of [PIER_X0 + 0.12, PIER_X1 - 0.12]) kit.box('trim', x, BW_H + 0.95, WATER_Z + pierLen / 2 + 0.75, 0.1, 0.08, pierLen - 1.5);
  kit.box('trim', pierCx, BW_H + 0.95, PIER_Z1 - 0.12, PIER_X1 - PIER_X0, 0.08, 0.1);
  for (const x of [PIER_X0 + 0.5, PIER_X1 - 0.5]) kit.box('post', x, BW_H, PIER_Z1 - 0.12, 0.12, 1.0, 0.12);
  crate(kit, PIER_X1 - 0.6, BW_H, PIER_Z1 - 1.2, 0.7);
  barrel(kit, PIER_X1 - 0.55, BW_H, PIER_Z1 - 2.3);
  lamp(kit, PIER_X0 + 0.45, PIER_Z1 - 0.6, BW_H);

  for (const x of [PIER_X0, PIER_X1]) {
    kit.solid(x, WATER_Z + pierLen / 2, 0.18, pierLen);
    kit.cyl('post', x, -16, PIER_Z1 - 0.6, 0.31, 16.28, 8);
  }
  kit.solid(pierCx, PIER_Z1, PIER_X1 - PIER_X0, 0.2);
  for (const [a, b] of [[-46, PIER_X0], [PIER_X1, 46]]) kit.solid((a + b) / 2, WATER_Z, b - a, 0.15);

  /* ═════════ PERUMAHAN OAK AVENUE ═════════ */
  const walls: MatKey[] = ['wallWhite', 'wallBlue', 'wallCream', 'wallGreen', 'wallRed', 'wallMustard', 'wallGray'];
  const roofs: MatKey[] = ['roof', 'roofTin', 'roofDark'];
  const houseX = [-40, -27, -15, 15, 27, 40];
  let hi = 0;
  for (const north of [true, false]) {
    for (const x of houseX) {
      const w = [7.5, 8, 7][hi % 3];
      const zf = north ? OAK_Z0 - 6 : OAK_Z1 + 6;
      // sisi selatan x = ±15 dipakai Pos Pemadam & Balai Kota (menghadap alun-alun)
      if (!north && Math.abs(x) === 15) {
        hi++;
        continue;
      }
      kit.setFrame(x, zf, north ? 0 : Math.PI);
      if (north && x === -15) {
        // rumah keluarga (bisa dimasuki)
        house(kit, 8.5, 8.5, 'wallCream', 'roofDark', false, hi, { id: 'house', furnish: (k, r) => furnishHouse(k, r, 0.35 + 3.1) });
        reserve(-6.5, -9.5, 6.5, 6);
      } else {
        house(kit, w, 8, walls[hi % walls.length], roofs[hi % roofs.length], hi % 2 === 0, hi);
        reserve(-w / 2 - 2, -9, w / 2 + 2, 6);
      }
      hi++;
    }
  }
  for (const zc of [-64, -75]) {
    for (const east of [false, true]) {
      kit.setFrame(east ? 13 : -13, zc, east ? -Math.PI / 2 : Math.PI / 2);
      house(kit, 7.5, 8, walls[hi % walls.length], roofs[hi % roofs.length], hi % 2 === 1, hi);
      reserve(-6, -9, 6, 6);
      hi++;
    }
  }

  /* ═════════ GEREJA ═════════ */
  kit.setFrame(0, CHURCH_Z, 0);
  church(kit);
  reserve(-7, -18, 15, 4);

  /* ═════════ MENARA AIR ═════════ */
  kit.setFrame(52, -28, 0.2);
  waterTower(kit);
  reserve(-4, -4, 4, 4);

  /* ═════════ DISTRIK BARU ═════════ */
  yield 'Hill, square and town buildings';
  buildHills(kit);
  buildRanges(kit);
  buildPlaza(kit);
  buildPark(kit);
  buildTownHall(kit);
  buildFirehouse(kit);
  buildSchool(kit);
  buildStation(kit);
  buildTradeDistricts(kit);
  reserved.push([21, -99, 78, -59], [48, -42, 75, 20], [-66, -22, -49, 19]);
  yield 'Creek, ranch, cave and mine';
  buildCreek(kit);
  buildWatersheds(kit);
  // Ujung jalan lembah: tempat menambatkan kuda dan dek menghadap terjunan.
  kit.setFrame(0, 0, 0);
  kit.walk('deck', 136.5, -129, 5, 6, 0.3, 'boardwalk');
  hitchRail(kit, 132, -123, 3);
  bench(kit, 136, -126.6);
  lamp(kit, 134.35, -126.5, 0.3);
  buildRanch(kit, (k) => house(k, 8, 8, 'wallWhite', 'roofDark', true, 1));
  buildCave(kit);
  buildMine(kit);
  buildCamp(kit);
  yield 'Pinecrest';
  buildPinecrest(kit);
  yield 'Mount Pinecrest';
  buildMountain(kit);
  for (const z of PINECREST_CLEAR) reserved.push(z);
  for (const z of CLEAR_ZONES) reserved.push(z);

  /* ═════════ POHON (deterministik, menghindari jalan/bangunan/jurang) ═════════ */
  yield 'Trees and plants';
  kit.setFrame(0, 0, 0);
  const rnd = mulberry32(18990606);
  const inRect = (x: number, z: number, r: Rect, m: number) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
  let placed = 0;
  for (let tries = 0; tries < 6000 && placed < 520; tries++) {
    const x = -165 + rnd() * 300;
    const z = -215 + rnd() * 241;
    const pine = rnd() < (z < -110 ? 0.8 : 0.45);
    const s = 0.8 + rnd() * 0.6;
    if (railDistance(x, z) < 4 || nearRiver(WEST, x, z, 3) || nearRiver(EAST, x, z, 3)) continue;
    if (z > WATER_Z - 4) continue;
    if (ROADS.some((r) => inRect(x, z, r, 2.2))) continue;
    if (reserved.some((r) => inRect(x, z, r, 1.5))) continue;
    if (Math.abs(x) < 7 && z > CHURCH_Z - 14) continue;
    if (kit.terrain.collideCircle(x, z, 2.2).hit) continue;
    // Area Redrock: pohon dilewati tanpa mengubah urutan acak pohon lain (rnd tetap dikonsumsi).
    const tr = rnd();
    if (!FRONTIER_TREE_CLEAR.some((r) => inRect(x, z, r, 2.2))) tree(kit, x, z, s, pine, tr);
    placed++;
  }
  // Pinus di celah rel. Sisakan garis pandang sepanjang tikungan.
  const pass = mulberry32(991);
  for (let i = 0; i < 175; i++) {
    const x = 15 + pass() * 187, z = -218 - pass() * 72;
    if (railDistance(x, z) < 6 || kit.terrain.collideCircle(x, z, 2).hit) continue;
    const h = kit.groundAt(x, z);
    if (h > 37 || Math.abs(kit.groundAt(x + 1, z) - h) > 0.7) continue;
    tree(kit, x, z, 1.1 + pass() * 0.9, true, pass());
  }
  // Rumpun riparian pada sisi gurun. Sisakan bidang pandang dari jalur
  // barat ke air terjun dan jangan mendekati tanjakan jembatan.
  const grove = mulberry32(411);
  for (let z = -128; z < 10; z += 2 + grove() * 5) {
    const section = sectionAt(EAST, z);
    for (const side of [-1, 1]) {
      if (side === -1 && z < -94) continue;
      const px = section.x + side * (section.w + 2 + grove() * 3.5);
      if (px > 183 || kit.terrain.collideCircle(px, z, 1.7).hit) continue;
      if (grove() < 0.45) tree(kit, px, z, 0.85 + grove() * 0.5, z < -81, grove());
      else bush(kit, px, kit.groundAt(px, z), z, 1.12);
    }
  }
  // semak kecil di sela-sela
  for (let i = 0; i < 160; i++) {
    const x = -150 + rnd() * 270;
    const z = -190 + rnd() * 214;
    if (railDistance(x, z) < 3 || nearRiver(WEST, x, z, 2) || nearRiver(EAST, x, z, 2)) continue;
    if (z > WATER_Z - 3 || ROADS.some((r) => inRect(x, z, r, 1.2)) || reserved.some((r) => inRect(x, z, r, 0.3))) continue;
    if (kit.terrain.collideCircle(x, z, 1.0).hit) continue;
    const gy = kit.groundAt(x, z);
    const br = 0.55 + rnd() * 0.35;
    if (!FRONTIER_TREE_CLEAR.some((r) => inRect(x, z, r, 1.2))) bush(kit, x, gy, z, br);
  }

  /* ═════════ PERLUASAN TIMUR: REDROCK (sungai, jembatan besar, ngarai, benteng) ═════════ */
  yield 'Frontier';
  buildFrontier(kit, (k, w, d, wall, roof, ridge, seed, interiorId) =>
    house(k, w, d, wall, roof, ridge, seed, interiorId ? { id: interiorId, furnish: () => {} } : undefined, false), redrock
  );
  /* ═════════ GURUN LUAS (bergelombang, oasis) & KOTA PELABUHAN PORT BELLE RIVE ═════════ */
  yield 'Desert';
  buildDesert(kit);
  yield 'Bayou';
  buildBayou(kit);
  yield 'Willow Gorge and railway';
  buildGorge(kit,redrock);
  if (redrock) buildRedrockBanks(kit);
  buildCrossing(kit);
  yield 'Willow Bend Village';
  buildWillow(kit);
  yield 'Granite City';
  buildGraniteCity(kit);
  yield 'Port Belle Rive';
  buildBelleRive(kit, (k, w, d, wall, roof, ridge, seed) => house(k, w, d, wall, roof, ridge, seed));
  turnaroundGrounds(kit);
  yield 'Forest Homestead';
  buildHomestead(kit, (k, w, d, wall, roof, ridge, seed) => house(k, w, d, wall, roof, ridge, seed));
}

/** Jenis pohon menurut tempatnya: cemara dan aspen di gunung, ponderosa di lembah, cottonwood di tepi air dan oasis. */
export function townFlora(x: number, z: number, y: number, pine: boolean, pick: number): PlantKind {
  const high = x < -140 || z < -200 || y > 16;
  if (pine) return pick < (high ? 0.16 : y < -20 ? 0.45 : 0.52) ? 'pine' : 'fir';
  if (x > 300) return x > 860 && pick < 0.55 ? 'oak' : 'cottonwood';
  if (high && z < 200) return pick < 0.42 ? 'goldaspen' : pick < 0.74 ? 'aspen' : 'cottonwood';
  return pick < 0.46 ? 'oak' : pick < 0.9 ? 'cottonwood' : pick < 0.96 ? 'aspen' : 'goldaspen';
}

/** Batu di gurun dan ngarai kering berdebu. Di kota, sungai, dan gunung berlumut kerak. */
export const townStone = (x: number, z: number, y: number): RockSkin => (x > 300 || y < -3 || (z > 30 && z < 480 && x > -330) ? 'dry' : 'mossy');

const PORTALS = [[NORTH_BORE.start, LINE_Z], [NORTH_BORE.end, LINE_Z], [TRACK_X, BORE.start], [TRACK_X, BORE.end]];
/** Hutan di sekitar mulut terowongan masih muda (ditebang waktu dibangun), jadi portal batunya terlihat dari jauh. */
export const townTreeLid = (x: number, z: number) => 10.5 + 0.4 * Math.max(0, Math.min(...PORTALS.map(([a, b]) => Math.hypot(x - a, z - b))) - 26);

// Cadangan air untuk lokomotif, rumpun pinus kaki bukit dan vegetasi
// dataran banjir. Sisakan jarak untuk badan gerbong yang menyapu tikungan.
function turnaroundGrounds(k: Kit) {
  k.setFrame(0, 0, 0);
  const rnd = mulberry32(3581);
  for (const [x, z] of [[-350, GRANITE_Z + 8], [1132, LINE_Z - 10]]) {
    k.withLocal(x, z, 0, () => {
      waterTower(k);
      barrel(k, 3.2, 0, -1.2);
      crate(k, 3.45, 0, 0.36, 1.07);
      lamp(k, -3.4, 0, 0);
    });
  }
  for (const [cx, cz, spread, count] of [
    [-407, 919, 18, 13], [-418, 1017, 15, 16], [-377, 1055, 9, 7],
    [-399, 994, 19, 18], [-418, 937, 22, 26], [-395, 835, 19, 14],
    [1170, -243, 21, 12], [1176, -375, 13, 8], [1190, -331, 28, 15],
    [1189, -226, 29, 14], [1236, -331, 22, 12],
  ]) {
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2, d = spread * Math.sqrt(rnd());
      const x = cx + d * Math.cos(a), z = cz + d * Math.sin(a);
      if (railDistance(x, z) < 6 || x > portBank(z) - 6 || k.groundAt(x, z) > 0.08) continue;
      if (i % 3 === 1) {
        const r = 0.6 + rnd();
        if (x < 0) k.rock('rock', x, 0.22, z, r, r * 0.6, r, a);
        else bush(k, x, 0, z, r, true);
      }
      else tree(k, x, z, 0.7 + rnd() * 0.72, x < 0 && rnd() < 0.85, rnd());
    }
  }
  for (let z = -426; z < -178; z += 1.5 + rnd() * 3.6) {
    const x = portBank(z) - 4 - rnd() * 9;
    if (railDistance(x, z) < 7) continue;
    if (rnd() < 0.25) tree(k, x, z, 0.84 + rnd() * 0.52, false, rnd());
    else bush(k, x, 0, z, 0.72 + rnd() * 1.3);
  }
}

/* ───────────────────────── BANGUNAN ───────────────────────── */

const INSIDE: Record<InteriorKind, Inside> = {
  saloon: {
    id: 'saloon',
    furnish: furnishSaloon,
    upper: { id: 'saloon2', U: SALOON_U, hole: { x0: -3.3, x1: 1.2, z0: -8.8, z1: -7.8 }, open: 'x0', furnish: furnishSaloonUpper },
  },
  sheriff: {
    id: 'sheriff',
    furnish: furnishSheriff,
    upper: { id: 'sheriff2', U: SHERIFF_U, hole: { x0: 2.8, x1: 3.8, z0: -5.7, z1: -1.2 }, open: 'z0', furnish: furnishSheriffUpper },
  },
  store: { id: 'store', furnish: furnishStore },
};

/** Kawasan niaga di simpang jalan hasil bumi, bukan perluasan ruko sepanjang Main Street. */
function buildTradeDistricts(kit: Kit) {
  // Di tiap blok, serambi & pintu menghadap jalur pembeli, belakang untuk bongkar muat.
  const shop = (x: number, z: number, yaw: number, width: number, depth: number, sign: string, wall: MatKey, floors = 1) => {
    kit.setFrame(x, z, yaw);
    kit.walk('deck', 0, 1.2, width, 2.4, BW_H, 'boardwalk');
    kit.walk('deck', 0, 2.62, 2.4, 0.44, 0.15, 'step');
    falseFront(kit, width, depth, floors, wall, sign);
  };
  // Peralatan peternakan di pintu barat, kantor angkutan dan pos di sisi stasiun.
  shop(-63.5, -9, 0, 7, 9, 'SADDLERY', 'wallTan');
  shop(-52, 9, Math.PI, 7, 8, 'FEED & GRAIN', 'wallGreen');
  shop(53, -9, 0, 7, 9, 'EXPRESS', 'wallRed', 2);
  shop(53, 9, Math.PI, 7, 8, 'COACH OFFICE', 'wallBlue');
  shop(70, 13, Math.PI, 9, 5, 'PARCELS', 'wallCream');

  // Sisi pasar mengapit dua koridor bebas selebar enam meter.
  shop(32, -85, 0, 8, 5, 'COFFEE', 'wallCream', 2);
  shop(48, -85, 0, 8, 5, 'DRY GOODS', 'wallBlue');
  shop(31.5, -68, Math.PI, 7, 3, 'LEATHER', 'wallTan');
  shop(48.5, -68, Math.PI, 7, 3, 'BAKERY', 'wallRed');
  kit.setFrame(0, 0, 0);
  kit.box('plaza', 42, 0, -78, 29, 0.034, 18, 0, 0);
  // Kampung pelabuhan, halaman peti dan jalur gerobak terpisah dari penumpang.
  for (let i = 0; i < 4; i++) {
    kit.setFrame(1031 + 10 * i, -241, Math.PI);
    house(kit, 7.6, 8, i % 2 ? 'wallWhite' : 'wallMustard', 'roofDark', i % 2 === 0, i + 13);
  }
  kit.setFrame(0, 0, 0);
  for (let x = 1030; x <= 1064; x += 11) tree(kit, x, -245, 1.25, false, x / 1128);
  for (const x of [1065, 1075, 1112]) for (const z of [-239, -225, -211, -199]) lamp(kit, x, z, 0);
  for (const x of [1081, 1102]) {
    kit.box('brick', x, 0, -231, 14, 6, 24);
    kit.solid(x, -231, 14, 24, 0, 7);
    kit.gable('brick', 'roofTin', x, -231, 14, 24, 6, 2, 0.5);
    kit.withLocal(x, -243, Math.PI, () => {
      kit.door(0, 0, 0, 5, 4, true);
      kit.sign(x === 1081 ? 'COTTON' : 'TIMBER', 0, 4.9, 0.04, 6.2, 0.95);
    });
    for (const side of [-1, 1]) kit.withLocal(x + side * 7, -231, side * Math.PI / 2, () => {
      for (let i = -9; i <= 9; i += 4.5) kit.win(i, 2, 0, 2, 2.5);
    });
    for (let i = 0; i < 4; i++) crate(kit, x + 5, 0, -244.5 - i * 0.98, 0.91);
  }
  for (const [x, z] of [[28, -83], [53, -83], [28, -69], [53, -69], [55.8, -45], [64, -11], [64, 11], [-55, -6], [-55, 6]]) {
    lamp(kit, x, z, 0);
  }
  for (const x of [35.9, 44.1]) {
    kit.box('post', x, 0, -81, 0.22, 5.1, 0.22);
    kit.solid(x, -81, 0.26, 0.26);
    kit.boxC('post', x + (40 - x) * 0.15, 3.9, -81, 0.12, 1.8, 0.15, 0, 0, x < 40 ? -0.75 : 0.75);
  }
  kit.box('post', 40, 4.4, -81, 9, 0.25, 0.22);
  kit.sign('UNION MARKET', 40, 4.46, -80.86, 6.4, 0.94, 'gold');
  kit.withLocal(40, -81, Math.PI, () => kit.sign('UNION MARKET', 0, 4.46, 0.14, 6.4, 0.94, 'gold'));

  const stall = (x: number, z: number, yaw: number, color: MatKey) => kit.withLocal(x, z, yaw, () => {
    for (const side of [-1, 1]) {
      kit.box('post', side * 1.7, 0, -0.74, 0.09, 2.55, 0.09);
      kit.solid(side * 1.7, -0.74, 0.15, 0.15);
    }
    for (let i = -4; i <= 4; i++) {
      kit.boxC(i % 2 ? 'wallCream' : color, i * 0.44, 2.37, 0, 0.44, 0.055, 2.35, 0.19, 0, 0, 0);
      kit.box(i % 2 ? 'wallCream' : color, i * 0.44, 1.96, 1.14, 0.44, 0.2, 0.04, 0, 0);
    }
    kit.box('post', 0, 0, 0.32, 3.5, 0.83, 1);
    kit.solid(0, 0.32, 3.5, 1);
    for (let i = -1; i <= 1; i++) {
      produce(kit, (['goodsRed', 'crop', 'goodsYellow'] as const)[(i + 1 + (color === 'clothGreen' ? 1 : 0)) % 3], i * 1.08, 0.83, 0.32, 1, 0.8, x + i);
    }
  });
  for (const x of [31, 47, 52]) stall(x, -78.7, 0, x === 47 ? 'clothGreen' : 'wallRed');
  hitchRail(kit, 54, -59.3, 4);
  wagon(kit, 55, -88, 0);
  wagon(kit, 64.6, -28, 0);
  // Sumbu pohon peneduh di depan pelataran stasiun dan promenade.
  for (const x of [-43, -27, -11, 21, 37]) tree(kit, x, 25.8, 0.88, false, x / 47);
  for (const z of [-13, 13]) {
    tree(kit, 64.6, z, 1.15, false, 0.33);
    hitchRail(kit, 54, z > 0 ? 18.2 : -19, 3.5);
  }
  for (const x of [29, 36, 44, 51]) tree(kit, x, -96.5, 1.15, false, x / 52);

  // Rumah pekerja rel menghadap jalan menuju gudang.
  for (let i = 0; i < 4; i++) {
    kit.setFrame(72, -31 - i * 11, -Math.PI / 2);
    house(kit, 7, 6.5, i % 2 ? 'wallGreen' : 'wallCream', i % 2 ? 'roofDark' : 'roofTin', i % 2 === 1, i);
  }
  kit.setFrame(0, 0, 0);
  for (const z of [-36.5, -47.5, -58.5, -69.5]) tree(kit, 70, z, 0.96, false, Math.abs(z) / 75);
  // Papan arah di tepi simpang, di luar jalur kuda.
  for (const [x, z, top, bottom] of [
    [56, -6.4, 'UNION MARKET ↑', 'STATION →'],
    [-54.5, 6.6, '← RANCH', 'PIER →'],
    [55, -37, 'SILVER CUT ↑', '← SCHOOL'],
  ] as const) {
    kit.box('post', x, 0, z, 0.13, 3, 0.13);
    kit.sign(top, x, 2.62, z + 0.08, 2.65, 0.44);
    kit.sign(bottom, x, 2.04, z + 0.08, 2.45, 0.44);
    kit.solid(x, z, 0.18, 0.18);
  }
}


/** Sisi badan yang tidak menempel tetangga, jadi perlu jendela. */
interface Bare { left?: boolean; right?: boolean }

function buildShop(kit: Kit, sh: ShopSpec, depth: number, bare: Bare) {
  const inside = sh.interior ? INSIDE[sh.interior] : undefined;
  if (sh.kind === 'hotel') hotel(kit, sh.w, depth, sh.wall, sh.sign, inside, bare);
  else if (sh.kind === 'brick') brickShop(kit, sh.w, depth, sh.sign, inside, bare);
  else falseFront(kit, sh.w, depth, sh.kind === 'false2' ? 2 : 1, sh.wall, sh.sign, inside, bare);
}

interface Inside {
  id: string;
  furnish: (kit: Kit, r: Inner) => void;
  /** lantai 2 (bisa dinaiki lewat tangga di dalam) */
  upper?: { id: string; U: number; hole: HoleRect; open: 'x0' | 'x1' | 'z0' | 'z1'; furnish: (kit: Kit, r: Inner, wallTop: number) => void };
}

/** Ruko false-front: fasad papan tinggi menutupi atap pelana di belakangnya. */
function falseFront(kit: Kit, w: number, d: number, stories: number, wall: MatKey, sign: string, inside?: Inside, bare: Bare = { left: true, right: true }) {
  const F = BW_H;
  const bodyH = stories === 1 ? 4.2 : 6.8;
  const ffH = bodyH + 1.7;
  const Z0 = 0.05;
  const doorO = { x: 0, w: 1.2, y0: F, h: 2.45 };
  const ww = Math.min(1.9, w / 2 - 1.3);
  const winX = 0.85 + ww / 2 + 0.2;
  const exterior = () => {
    kit.gable(wall, stories === 1 ? 'roofTin' : 'roof', 0, -d / 2 - 0.15, w - 0.2, d - 0.3, bodyH, 1.5, 0.25, true);
    kit.box(wall, 0, ffH, -0.1, w * 0.46, 0.55, 0.3);
    cornice(kit, 'trim', w + 0.06, ffH - 0.44, Z0, 0.36);
    kit.box('trim', 0, ffH + 0.015, -0.1, w + 0.2, 0.05, 0.36);
    kit.box('trim', 0, ffH + 0.55, -0.05, w * 0.46 + 0.3, 0.1, 0.42);
    kit.box('trim', 0, ffH + 0.65, -0.05, w * 0.46 + 0.42, 0.07, 0.5);
    // Pilaster di kedua pojok, dengan alas dan kepala.
    for (const s of [-1, 1]) {
      kit.box('trim', s * (w / 2 - 0.06), 0, Z0 + 0.04, 0.2, ffH - 0.44, 0.09);
      kit.box('trim', s * (w / 2 - 0.05), 0.02, Z0 + 0.05, 0.28, 0.34, 0.13, 0, 0);
      kit.box('trim', s * (w / 2 - 0.05), ffH - 0.62, Z0 + 0.05, 0.28, 0.16, 0.13, 0, 0);
    }
    // Panel kayu di bawah etalase.
    for (const s of [-1, 1]) for (const p of [-1, 1]) kit.box('trimDark', s * winX + (p * ww) / 4, F + 0.29, Z0 + 0.03, ww / 2 - 0.12, 0.27, 0.035);
    sideWalls(kit, { w, d, h: bodyH, sills: stories === 1 ? [F + 1] : [F + 1, 4.15], left: bare.left, right: bare.right, back: !!inside, door: 0.06, every: 3 });
    chimney(kit, w * (sign.length % 2 ? 0.27 : -0.27), bodyH + 0.35, -d * 0.7, 1.75, 0.55);
    for (const s of [-1, 1]) kit.box('trimDark', s * (w / 4 + 0.32), F, Z0 + 0.02, w / 2 - 0.74, 0.245, 0.05, 0, 0);

    // lantai dasar: pintu tengah + dua etalase
    kit.door(0, F, Z0, 1.2, 2.45, false, !!inside);
    for (const s of [-1, 1]) kit.win(s * winX, F + 0.755, Z0, ww, 1.745);
    if (stories === 2) {
      const n = w >= 7.5 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (w / n);
        kit.win(x, 4.0, Z0, 0.95, 1.45);
      }
    }
    kit.sign(sign, 0, stories === 1 ? 4.75 : 7.3, Z0, Math.min(w * 0.8, 6), stories === 1 ? 0.85 : 0.95);
    awning(kit, w, 3.35, 2.2);
  };
  if (inside) {
    shell(
      kit,
      {
        id: inside.id,
        w,
        d,
        F,
        wallH: bodyH,
        wall,
        lining: 'wallpaper',
        floor: 'floor',
        front: { z: -0.1, t: 0.3, h: ffH, openings: [doorO] },
        inner: [-1, 1].map((s) => ({ wall: 'front' as const, x: s * winX, y0: F + 0.75, w: ww, h: 1.75 })),
      },
      (r) => inside.furnish(kit, r),
      exterior
    );
    return;
  }
  kit.box(wall, 0, 0, -d / 2, w, bodyH, d);
  kit.box(wall, 0, 0, -0.1, w + 0.1, ffH, 0.3);
  exterior();
  kit.solid(0, (Z0 - d) / 2, w + 0.1, d + Z0, 0, ffH);
}

/** Kanopi boardwalk: tiang di tepi jalan + lempeng atap miring. */
function awning(kit: Kit, w: number, yTop: number, zPost: number, y0 = BW_H) {
  const posts = w >= 8 ? [-(w / 2 - 0.25), 0, w / 2 - 0.25] : [-(w / 2 - 0.25), w / 2 - 0.25];
  const yLow = yTop - 0.3;
  for (const x of posts) {
    kit.box('post', x, y0, zPost, 0.16, yLow - y0 - 0.12, 0.16);
    if (y0 <= BW_H) kit.solid(x, zPost, 0.2, 0.2);
  }
  kit.box('post', 0, yLow - 0.14, zPost, w, 0.16, 0.16);
  const run = zPost + 0.4;
  const tilt = Math.atan2(yTop - yLow, run);
  kit.boxC('roofTin', 0, (yTop + yLow) / 2 + 0.05, run / 2 - 0.1, w + 0.16, 0.08, run / Math.cos(tilt), tilt, 0, 0);
  // Kasau di bawahnya, papan lis di tepi, dan siku di tiap tiang.
  const n = Math.max(3, Math.round(w / 1.15));
  for (let i = 0; i <= n; i++) kit.boxC('post', -w / 2 + 0.08 + (i * (w - 0.16)) / n, (yTop + yLow) / 2 - 0.035, run / 2 - 0.1, 0.07, 0.09, run - 0.1, tilt, 0, 0, 0);
  kit.box('trim', 0, yLow - 0.05, run - 0.11, w + 0.14, 0.15, 0.04);
  for (const x of posts) for (const s of [-1, 1]) if (Math.abs(x + s * 0.4) < w / 2) kit.boxC('post', x + s * 0.2, yLow - 0.34, zPost, 0.07, 0.52, 0.07, 0, 0, -s * 0.78, 0);
}

/** Hotel / saloon dua lantai dengan balkon bertiang di atas boardwalk. */
function hotel(kit: Kit, w: number, d: number, wall: MatKey, sign: string, inside?: Inside, bare: Bare = {}) {
  const F = BW_H;
  const bodyH = 7.4;
  const Z0 = 0.05;
  const nWin = Math.floor((w - 3) / 4.4) * 2;
  const winXs: number[] = [];
  for (let i = 0; i < nWin; i++) winXs.push((i % 2 === 0 ? -1 : 1) * (2.1 + Math.floor(i / 2) * 2.2));
  const up = inside?.upper;
  const UY = up ? up.U : 3.45;
  const n2 = Math.max(3, Math.floor(w / 2.4));
  const upX = (i: number) => (i - (n2 - 1) / 2) * (w / n2);
  const exterior = () => {
    flatRoof(kit, w, d, bodyH, wall, { cap: 'trim', seed: w + sign.length });
    kit.prism(wall, 0, bodyH + 1.1, -0.1, w * 0.42, 0.9, 0.3);
    cornice(kit, 'trim', w + 0.06, bodyH + 0.62, Z0, 0.4);
    kit.box('trim', 0, bodyH + 1.115, -0.1, w + 0.2, 0.05, 0.38);
    for (const s of [-1, 1]) kit.boxC('trim', s * w * 0.105, bodyH + 1.1 + 0.47, 0.02, Math.hypot(w * 0.21, 0.9) + 0.1, 0.09, 0.24, 0, 0, -s * Math.atan2(0.9, w * 0.21));
    sideWalls(kit, { w, d, h: bodyH, sills: [F + 1, 4.3], left: bare.left, right: bare.right, back: !!inside, door: 0.06, every: 2.6 });
    kit.box('trim', 0, 3.25, -0.05, w + 0.2, 0.16, 0.36);
    for (const s of [-1, 1]) kit.box('trim', s * (w / 2 - 0.05), 0, Z0 + 0.04, 0.18, bodyH + 0.62, 0.1);

    // lantai dasar: pintu ganda tengah + jendela
    kit.door(0, F, Z0, 1.8, 2.55, true, !!inside);
    for (const x of winXs) kit.win(x, F + 0.8, Z0, 1.3, 1.7);
    // lantai atas: pintu balkon + jendela
    for (let i = 0; i < n2; i++) {
      if (i % 2 === 0) kit.door(upX(i), UY, Z0, 0.95, 2.2, false, !!up);
      else kit.win(upX(i), 4.1, Z0, 0.9, 1.45);
    }
    kit.sign(sign, 0, bodyH + 0.5, Z0, Math.min(w * 0.62, 7), 0.8);

    // balkon (bisa diinjak bila lantai 2 dibuka)
    const balD = 2.45;
    if (up) {
      // lempeng balkon menembus tebal dinding fasad sampai lantai dalam (ambang pintu balkon tanpa celah)
      kit.slab('deck', 0, (balD - 0.3) / 2, w, balD + 0.3, up.U, 0.16, 'deck');
      kit.atLevel(up.U, () => {
        kit.solid(0, balD - 0.08, w - 0.2, 0.12);
        for (const s of [-1, 1]) kit.solid(s * (w / 2 - 0.06), balD / 2 + 0.05, 0.12, balD - 0.1);
        for (const x of [-(w / 2 - 0.2), -(w / 6), w / 6, w / 2 - 0.2]) kit.solid(x, balD - 0.2, 0.2, 0.2);
      });
    } else kit.box('deck', 0, 3.3, balD / 2, w, 0.16, balD);
    for (let i = 0; i <= Math.round(w / 0.9); i++) kit.box('deckDark', -w / 2 + 0.1 + (i * (w - 0.2)) / Math.round(w / 0.9), 3.15, balD / 2 - 0.02, 0.08, 0.14, balD - 0.1, 0, 0);
    kit.box('deckDark', 0, 3.12, balD - 0.05, w + 0.03, 0.18, 0.1);
    const posts = [-(w / 2 - 0.2), -(w / 6), w / 6, w / 2 - 0.2];
    for (const x of posts) {
      kit.box('post', x, F, balD - 0.2, 0.18, 3.0, 0.18);
      kit.box('post', x, 3.46, balD - 0.2, 0.16, 3.0, 0.16);
      kit.solid(x, balD - 0.2, 0.22, 0.22);
    }
    railing(kit, -w / 2 + 0.1, w / 2 - 0.1, balD - 0.08, 3.46);
    for (const s of [-1, 1]) {
      kit.box('trim', s * (w / 2 - 0.06), 4.36, balD / 2, 0.08, 0.08, balD);
      for (let z = 0.4; z < balD - 0.2; z += 0.42) kit.box('trim', s * (w / 2 - 0.06), 3.46, z, 0.05, 0.9, 0.05, 0, 0);
    }
    // atap beranda atas
    kit.box('post', 0, 6.4, balD - 0.2, w, 0.16, 0.16);
    const tilt = Math.atan2(0.3, balD + 0.2);
    kit.boxC('roofTin', 0, 6.75, balD / 2, w + 0.16, 0.08, (balD + 0.3) / Math.cos(tilt), tilt, 0, 0);
  };
  if (inside) {
    const r = shell(
      kit,
      {
        id: inside.id,
        w,
        d,
        F,
        wallH: bodyH,
        wall,
        lining: 'wallpaper',
        floor: 'floor',
        ceil: up ? up.U - 0.16 : bodyH,
        front: {
          z: -0.1,
          t: 0.3,
          h: bodyH + 1.1,
          openings: [
            { x: 0, w: 1.8, y0: F, h: 2.55 },
            ...(up ? [0, 2, 4].filter((i) => i < n2).map((i) => ({ x: upX(i), w: 0.95, y0: up.U, h: 2.2, door: true })) : []),
          ],
        },
        inner: [
          ...winXs.map((x) => ({ wall: 'front' as const, x, y0: F + 0.8, w: 1.3, h: 1.7 })),
          ...(up ? [1, 3].filter((i) => i < n2).map((i) => ({ wall: 'front' as const, x: upX(i), y0: 4.1, w: 0.9, h: 1.45 })) : []),
        ],
      },
      (r) => inside.furnish(kit, r),
      exterior
    );
    if (up) upperFloor(kit, r, up.id, up.U, bodyH, up.hole, up.open, (r2) => up.furnish(kit, r2, bodyH), 'floor');
    return;
  }
  kit.box(wall, 0, 0, -d / 2, w, bodyH, d);
  kit.box(wall, 0, 0, -0.1, w + 0.1, bodyH + 1.1, 0.3);
  exterior();
  kit.solid(0, (Z0 - d) / 2, w + 0.1, d + Z0, 0, bodyH + 1.1);
}

/** Bangunan bata (bank / sheriff): cornice batu, jendela tinggi berambang. */
function brickShop(kit: Kit, w: number, d: number, sign: string, inside?: Inside, bare: Bare = {}) {
  const F = BW_H;
  const bodyH = 6.6;
  const doorO = { x: 0, w: 1.5, y0: F, h: 2.6 };
  const winX = w / 4 + 0.6;
  const exterior = () => {
    kit.box('brick', 0, bodyH, -0.15, w, 0.6, 0.3);
    cornice(kit, 'stone', w + 0.02, bodyH - 0.34, 0.09, 0.34, 0.62);
    kit.box('stone', 0, bodyH + 0.6, -0.1, w + 0.2, 0.14, 0.4);
    flatRoof(kit, w, d - 0.3, bodyH, 'brick', { z0: -0.3, seed: w * 3 + sign.length });
    // Lis bata menonjol yang memutari badan, dan pojok berbatu.
    for (const [side, on] of [[-1, bare.left], [1, bare.right]] as const) if (on) {
      kit.box('stone', side * (w / 2 + 0.02), 3.1, -d / 2, 0.08, 0.22, d - 0.1);
      kit.box('stone', side * (w / 2 + 0.02), 0, -d / 2, 0.08, F + 0.33, d - 0.1);
    }
    sideWalls(kit, { w, d, h: bodyH, sills: [F + 1.05, 4.05], win: [1, 1.6], left: bare.left, right: bare.right, back: !!inside, door: 0.06, every: 2.9 });
    if (inside) kit.wallX('stone', -(w + 0.12) / 2, (w + 0.12) / 2, 0, F + 0.35, 0.04, 0.1, [doorO], false);
    else kit.box('stone', 0, 0, 0.04, w + 0.12, F + 0.35, 0.1);
    kit.box('stone', 0, 3.1, 0.04, w + 0.12, 0.22, 0.12);
    for (const s of [-1, 1]) kit.box('stone', s * (w / 2 - 0.2), F, 0.05, 0.45, bodyH - 0.35 - F, 0.1);

    kit.door(0, F, 0.1, 1.5, 2.6, true, !!inside);
    kit.box('stone', 0, F + 2.7, 0.12, 2.1, 0.22, 0.16);
    kit.sign(sign, 0, 3.6, 0.1, Math.min(w * 0.55, 4.2), 0.6);
    for (const s of [-1, 1]) {
      kit.win(s * winX, F + 0.855, 0.1, 1.1, 1.895);
      kit.box('stone', s * winX, F + 2.85, 0.12, 1.5, 0.18, 0.16);
    }
    const n = w >= 9 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (w / n);
      kit.win(x, 4.0, 0.1, 0.95, 1.6);
      kit.box('stone', x, 5.72, 0.12, 1.3, 0.18, 0.16);
    }
  };
  if (inside) {
    const up = inside.upper;
    const n = w >= 9 ? 4 : 3;
    const r = shell(
      kit,
      {
        id: inside.id,
        w,
        d,
        F,
        wallH: bodyH,
        ceil: up ? up.U - 0.16 : bodyH,
        wall: 'brick',
        lining: 'plaster',
        floor: 'floor',
        front: { z: -0.1, t: 0.2, h: bodyH, openings: [doorO] },
        inner: [
          ...[-1, 1].map((s) => ({ wall: 'front' as const, x: s * winX, y0: F + 0.85, w: 1.1, h: 1.9 })),
          ...(up ? Array.from({ length: n }, (_, i) => ({ wall: 'front' as const, x: (i - (n - 1) / 2) * (w / n), y0: 4.0, w: 0.95, h: 1.6 })) : []),
        ],
      },
      (rr) => inside.furnish(kit, rr),
      () => {
        exterior();
        // Bangunan berongga tidak punya "tutup" dari kotak badannya.
        kit.box('roofTin', 0, bodyH - 0.1, -d / 2 - 0.05, w - 0.4, 0.09, d - 0.4);
      }
    );
    if (up) upperFloor(kit, r, up.id, up.U, bodyH, up.hole, up.open, (r2) => up.furnish(kit, r2, bodyH), 'floor');
    return;
  }
  kit.box('brick', 0, 0, -d / 2, w, bodyH, d);
  exterior();
  kit.solid(0, -d / 2 + 0.06, w + 0.4, d + 0.12, 0, bodyH + 0.6);
}

/**
 * Rumah tinggal: fondasi batu, teras bertiang + tangga, cerobong, pagar kayu dengan gerbang.
 * inside → rumah berongga dengan interior (ruang tamu, dapur, kamar tidur).
 */
export function house(kit: Kit, w: number, d: number, wall: MatKey, roof: MatKey, ridgeAlongZ: boolean, seed: number, inside?: Inside, fenced = true) {
  const base = 0.35;
  const wallH = 3.1;
  const span = ridgeAlongZ ? w : d;
  const winX = w / 4 + 0.35;
  const exterior = () => {
    kit.gable(wall, roof, 0, -d / 2, w, d, base + wallH, span * 0.34, 0.4, ridgeAlongZ);
    for (const s of [-1, 1]) kit.box('trim', s * (w / 2 + 0.01), base, 0.01, 0.14, wallH, 0.14);
    const foot = inside ? 0.04 : -0.3; // rumah berongga: jangan menembus plafon
    chimney(kit, w * 0.26 * (seed % 2 ? 1 : -1), base + wallH + foot, -d * 0.62, span * 0.34 + 1.2 - foot, 0.6);

    // teras
    const pw = w * 0.78;
    const pd = 2.3;
    kit.walk('deck', 0, pd / 2, pw, pd, base, 'porch');
    kit.walk('deck', 0, pd + 0.22, 1.7, 0.44, 0.17, 'step');
    const px = pw / 2 - 0.14;
    for (const s of [-1, 1]) {
      kit.box('post', s * px, base, pd - 0.14, 0.14, 2.5, 0.14);
      kit.solid(s * px, pd - 0.14, 0.18, 0.18);
      kit.box('trim', (s * (px + 0.95)) / 2, base + 0.8, pd - 0.14, px - 0.95, 0.07, 0.07);
    }
    const tilt = Math.atan2(0.35, pd + 0.3);
    kit.boxC(roof, 0, base + 2.5 + 0.22, (pd + 0.2) / 2 - 0.05, pw + 0.4, 0.09, (pd + 0.35) / Math.cos(tilt), tilt, 0, 0);

    kit.door(0, base, 0, 1.1, 2.2, false, !!inside);
    for (const s of [-1, 1]) {
      kit.win(s * winX, base + 0.95, 0, 0.95, 1.35);
      kit.box('trimDark', s * winX + 0.72, base + 0.9, 0.04, 0.32, 1.45, 0.06); // daun jendela
      kit.box('trimDark', s * winX - 0.72, base + 0.9, 0.04, 0.32, 1.45, 0.06);
    }
    for (const s of [-1, 1]) {
      kit.withLocal(s * (w / 2), -d / 2, (s * Math.PI) / 2, () => {
        kit.win(-1.6, base + 0.95, 0, 0.9, 1.3);
        kit.win(1.6, base + 0.95, 0, 0.9, 1.3);
      });
    }
  };
  // Fondasi sedikit di bawah lantai, sambungannya ditutup papan lis di sekeliling kaki dinding.
  kit.box('stone', 0, 0, -d / 2, w + 0.12, base - 0.02, d + 0.12);
  for (const s of [-1, 1]) {
    kit.box('trim', s * (w / 2 + 0.015), base - 0.05, -d / 2, 0.05, 0.15, d + 0.08, 0, 0);
    kit.box('trim', s * (w / 4 + 0.34), base - 0.05, 0.015, w / 2 - 0.62, 0.15, 0.05, 0, 0);
  }
  kit.box('trim', 0, base - 0.05, -d - 0.015, w + 0.08, 0.15, 0.05, 0, 0);
  if (inside) {
    const inner: NonNullable<ShellOpts['inner']> = [];
    for (const s of [-1, 1]) inner.push({ wall: 'front', x: s * winX, y0: base + 0.95, w: 0.95, h: 1.35 });
    for (const side of ['left', 'right'] as const) for (const dz of [-1.6, 1.6]) inner.push({ wall: side, x: -d / 2 + dz, y0: base + 0.95, w: 0.9, h: 1.3 });
    shell(
      kit,
      {
        id: inside.id,
        w,
        d,
        F: base,
        y0: base,
        wallH: base + wallH,
        wall,
        lining: 'wallpaperBlue',
        floor: 'floor',
        front: { z: -0.1, t: 0.2, h: base + wallH, openings: [{ x: 0, w: 1.1, y0: base, h: 2.2 }] },
        inner,
      },
      (r) => inside.furnish(kit, r),
      exterior
    );
  } else {
    kit.box(wall, 0, base, -d / 2, w, wallH, d);
    exterior();
    kit.solid(0, -d / 2, w + 0.14, d + 0.14, 0, base + wallH);
  }

  if (!fenced) return;
  // pagar halaman + gerbang selebar tangga teras
  const fz = 5;
  const fx = w / 2 + 1.5;
  fence(kit, -fx, fz, -0.95, fz);
  fence(kit, 0.95, fz, fx, fz);
  fence(kit, -fx, fz, -fx, 0.2);
  fence(kit, fx, fz, fx, 0.2);
  bush(kit, -fx + 0.9, 0, fz - 0.8, 0.62);
  bush(kit, fx - 0.9, 0, fz - 0.8, 0.58);
  if (seed % 3 === 0) barrel(kit, w / 2 + 0.55, 0, -1.0);
}

function church(kit: Kit) {
  const w = 9;
  const d = 16;
  const base = 0.5;
  const wallH = 5.6;
  kit.box('stone', 0, 0, -d / 2, w + 0.16, base, d + 0.16);
  kit.box('wallWhite', 0, base, -d / 2, w, wallH, d);
  kit.gable('wallWhite', 'roofDark', 0, -d / 2, w, d, base + wallH, 3.4, 0.45, true);
  for (let i = 0; i < 4; i++) {
    const z = -4 - i * 3.4;
    for (const s of [-1, 1]) {
      kit.withLocal(s * (w / 2), z, (s * Math.PI) / 2, () => {
        kit.win(0, base + 1.4, 0, 1.0, 2.6);
        kit.prism('trim', 0, base + 4.1, 0.05, 1.3, 0.55, 0.12);
      });
    }
  }
  // Papan pojok, lis di bawah tritisan, dan pilaster di antara jendela.
  for (const s of [-1, 1]) {
    for (const z of [-0.06, -d + 0.06]) kit.box('trim', s * (w / 2 - 0.09), base, z, 0.26, wallH - 0.02, 0.2);
    kit.box('trim', s * (w / 2 + 0.02), base + wallH - 0.34, -d / 2, 0.08, 0.3, d - 0.3);
    for (let i = 0; i < 5; i++) kit.box('trim', s * (w / 2 + 0.03), base, -2.3 - i * 3.4, 0.1, wallH - 0.36, 0.3);
  }
  // menara lonceng
  const tz = -0.6;
  const tw = 3.2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('trim', sx * (tw / 2 - 0.06), base + 0.01, tz + sz * (tw / 2 - 0.06), 0.2, 9.56, 0.2);
  kit.box('wallWhite', 0, base, tz, tw, 9.6, tw);
  kit.box('trim', 0, base + 9.6, tz, tw + 0.3, 0.25, tw + 0.3);
  kit.box('trim', 0, base + 6.4, tz, tw + 0.16, 0.18, tw + 0.16);
  for (let k = 0; k < 4; k++) {
    kit.withLocal(0, tz, (k * Math.PI) / 2, () => {
      // Kisi-kisi ruang lonceng.
      kit.box('void', 0, base + 7.3, tw / 2 + 0.01, 1.1, 1.8, 0.03);
      for (const s of [-1, 1]) kit.box('trim', s * 0.6, base + 7.2, tw / 2 + 0.05, 0.12, 1.95, 0.1);
      kit.box('trim', 0, base + 7.14, tw / 2 + 0.07, 1.46, 0.09, 0.16);
      for (let i = 0; i < 9; i++) kit.boxC('deckDark', 0, base + 7.4 + i * 0.2, tw / 2 + 0.05, 1.08, 0.03, 0.19, 0.7, 0, 0, 0);
      kit.prism('trim', 0, base + 9.1, tw / 2 + 0.03, 1.3, 0.45, 0.06);
    });
  }
  kit.cone('roofDark', 0, base + 9.85, tz, tw * 0.78, 6.0, 4, Math.PI / 4, 25);
  kit.box('metal', 0, base + 15.6, tz, 0.12, 1.5, 0.12);
  kit.box('metal', 0, base + 16.5, tz, 0.75, 0.12, 0.12);
  kit.door(0, base, tz + tw / 2, 1.6, 2.9, true);
  // Jendela mawar.
  const front = tz + tw / 2;
  kit.cylC('trim', 0, base + 4.75, front + 0.02, 0.78, 0.12, Math.PI / 2, 0, 0, 36);
  kit.cylC('glass', 0, base + 4.75, front + 0.05, 0.64, 0.08, Math.PI / 2, 0, 0, 36);
  for (let i = 0; i < 4; i++) kit.boxC('trim', 0, base + 4.75, front + 0.09, 0.05, 1.28, 0.03, 0, 0, (i * Math.PI) / 4, 0);
  kit.cylC('trim', 0, base + 4.75, front + 0.1, 0.17, 0.04, Math.PI / 2, 0, 0, 20);
  // Kanopi kecil di atas pintu.
  kit.gable('trim', 'roofDark', 0, front + 0.5, 2.3, 0.9, base + 3.12, 0.62, 0.12, true);
  for (const s of [-1, 1]) kit.boxC('trim', s * 1.02, base + 2.86, front + 0.36, 0.1, 0.1, 0.86, -0.72, 0, 0);
  kit.solid(0, -d / 2, w + 0.2, d + 0.2, 0, base + wallH);
  kit.solid(0, tz, tw + 0.1, tw + 0.1, 0, base + 9.6);

  // tangga depan: bordes + satu anak tangga
  kit.walk('stone', 0, tz + tw / 2 + 0.7, 3.2, 1.4, base, 'step');
  kit.walk('stone', 0, tz + tw / 2 + 1.65, 3.2, 0.5, base / 2, 'step');

  // pemakaman kecil di samping
  const rg = mulberry32(42);
  for (let i = 0; i < 12; i++) {
    const x = 7.5 + (i % 4) * 1.6 + rg() * 0.3;
    const z = -3 - Math.floor(i / 4) * 2.6 - rg() * 0.3;
    if (i % 3 === 0) {
      kit.box('stone', x, 0, z, 0.12, 1.0, 0.12);
      kit.box('stone', x, 0.62, z, 0.55, 0.12, 0.12);
    } else kit.box('stone', x, 0, z, 0.6, 0.75 + rg() * 0.25, 0.14);
    kit.solid(x, z, 0.65, 0.3);
  }
  fence(kit, 6.4, 0, 14, 0);
  fence(kit, 14, 0, 14, -10);
  fence(kit, 6.4, -10, 14, -10);
}

function waterTower(kit: Kit) {
  const L = 1.8;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      kit.box('post', sx * L, 0, sz * L, 0.26, 7.2, 0.26);
      kit.solid(sx * L, sz * L, 0.4, 0.4);
    }
  }
  for (const y of [1.2, 4.6]) {
    for (let k = 0; k < 4; k++) {
      kit.withLocal(0, 0, (k * Math.PI) / 2, () => {
        kit.box('post', 0, y, L, 2 * L, 0.14, 0.12);
        kit.boxC('post', 0, y + 1.2, L, 0.1, Math.hypot(2 * L, 2.4), 0.08, 0, 0, Math.atan2(2 * L, 2.4));
      });
    }
  }
  kit.box('deck', 0, 7.2, 0, 2 * L + 1.2, 0.16, 2 * L + 1.2);
  kit.cyl('wallTan', 0, 7.36, 0, 2.4, 3.3, 14);
  for (const y of [7.9, 9.0, 10.1]) kit.cyl('metal', 0, y, 0, 2.45, 0.1, 14);
  kit.cone('roofTin', 0, 10.66, 0, 2.7, 1.4, 14, 0, 50);
  for (let y = 0.4; y < 7.2; y += 0.4) kit.box('metal', 0, y, L + 0.25, 0.5, 0.05, 0.05, 0, 0);
  for (const s of [-1, 1]) kit.box('metal', s * 0.25, 0, L + 0.25, 0.05, 7.2, 0.05, 0, 0);
}

const ROOM_NAMES: Record<string, string> = {
  saloon: 'Inside the Saloon',
  sheriff: 'Sheriff\'s Office',
  store: 'Inside the General Store',
  house: 'Family Home',
  school: 'Classroom',
  firehouse: 'Fire Station',
  saloon2: 'Saloon, Upper Floor',
  sheriff2: 'Sheriff, Upper Floor',
  cave: 'Inside the Cave',
  mine: 'Mine Tunnel',
};

/** Nama zona untuk telemetri. */
export function describeTownZone(x: number, z: number, groundY: number, room: string | null = null, redrock = false): string {
  if (room && ROOM_NAMES[room]) return ROOM_NAMES[room];
  const inR = (x0: number, z0: number, x1: number, z1: number) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
  const link = groundY < -1 ? linkZone(x, z, groundY, redrock) : undefined;
  if (link) return link;
  if (inR(PIER_X0, WATER_Z, PIER_X1, PIER_Z1)) return 'Willow Overlook';
  if (inR(81, 50, 89, 446) && groundY > -1) return 'Iron Crown Bridge';
  if (groundY < 9 && inR(NORTH_BORE.start, LINE_Z - 5, NORTH_BORE.end, LINE_Z + 5)) return 'Redrock Tunnel';
  if (inR(80, 468, 91, 692)) return 'Granite Pass Tunnel';
  if (inR(-240, 40, -100, 174)) return 'Willow Descent Road';
  if (inR(-98, 151, 66, 272)) return 'Willow Bend Village';
  if (insideKarst(x, z, groundY)) return caveZone(z,x);
  if (groundY < -160 && inR(190, 30, valleyEdge, 464)) return 'East Valley';
  if (inR(-320, 31, valleyEdge, 464)) return 'Willow Gorge';
  if (atHome(x, z)) return 'Forest Homestead';
  if (inR(-346, 869, -76, 900)) return 'Granite City · Station';
  if (inR(-244, 941, -180, 992)) return 'Granite City · Square';
  if (inR(-368, 775, -55, 1090)) return 'Granite City';
  if (z >= PROM_Z0 && z <= WATER_Z && Math.abs(x) <= 46) return 'Cliff Promenade';
  if (inR(STATION_X - 1, -27, TRACK_X + 8, 14)) return groundY > 0.3 ? 'Station Platform' : 'Train Station';
  if (inR(1036, LINE_Z - 9, 1128, LINE_Z + 17)) return 'Terminal Port Belle Rive';
  if (inR(530, LINE_Z - 4, 565, LINE_Z + 13)) return 'Dry Mesa';
  if (inR(73, -141, 85, -119)) return 'Silver Cut';
  if (railDistance(x, z) < 3 || inR(TRACK_X, -114, TRACK_X + 8, 18)) return 'Railway';
  if (inR(22, -98, 59, -60)) return 'Union Market';
  if (inR(49, -38, 71, 18)) return 'Station District';
  if (inR(-67, -21, -52, 19)) return 'Ranch Gate';
  if (Math.abs(x - WEST.fallX) < 26 && Math.abs(z - WEST.lip) < 25) return 'Cedar Falls';
  if (Math.abs(x - EAST.fallX) < 36 && Math.abs(z - EAST.lip) < 30) return 'Redrock Falls';
  if (x >= BELLE.x0 - 6 && x <= BELLE.riverX + 1 && z >= BELLE.z0 - 4 && z <= BELLE.z1 + 4) {
    if (x > BELLE.x1) return 'Port Belle Rive Docks';
    if (x >= 965 && x <= 1010 && z >= -145 && z <= -100) return 'Port Belle Rive Cathedral';
    if (x >= 965 && x <= 1010 && z >= -90 && z <= -45) return 'Cathedral Square';
    if (Math.abs(z - BELLE.blvdZ) <= 8) return 'Boulevard Port Belle Rive';
    return 'Port Belle Rive';
  }
  if (bayouMask(x, z) > 0.5) {
    if (Math.hypot(x - CAMP_HILL.x, z - CAMP_HILL.z) < 22) return 'Hill Camp';
    if (Math.hypot(x - CAMP_VALLEY.x, z - CAMP_VALLEY.z) < 30) return 'Valley Camp';
    return 'Bayou';
  }
  if (inR(266, -141, 354, 12)) return 'Redrock Market';
  if (x > DESERT.flatX && x < BELLE.riverX && z > DESERT.z0 && z < DESERT.z1) {
    for (const p of PONDS) if (Math.hypot(x - p.x, z - p.z) < p.r * 2) return 'Oasis';
    if (Math.abs(z - DESERT.roadZ) <= 3) return 'Desert Road';
    return 'Open Desert';
  }
  {
    const K = REDROCK;
    if (redrock && inReach(x,z)) {
      const b=REDROCK_V6;
      if (groundY >= b.deck-.02 && Math.abs(x-b.x)<=b.span/2 && Math.abs(z-b.z)<=4) return 'Great Redrock Bridge';
      const a=channelAt(z);
      if (Math.abs(x-a.center)<=a.half+4) return 'Redrock Riverbank';
    }
    if (!redrock && groundY > 0.3 && inR(K.deckX0 - K.rampLen, K.roadZ - K.deckHalf - 1, K.deckX1 + K.rampLen, K.roadZ + K.deckHalf + 1)) return 'Great Redrock Bridge';
    if (nearRiver(EAST, x, z, 3)) return 'Redrock Riverbank';
    if (inR(K.fortX0, K.fortZ0, K.fortX1, K.fortZ1)) return groundY > 0.3 ? 'Fort Redrock Post' : 'Fort Redrock';
    if (x > K.riverX1 + 3) return Math.abs(x - K.canyonX) < 14 && z > K.fortZ1 && z < 16 ? 'Redrock Canyon' : 'Redrock Desert';
    if (x > K.roadX0 && Math.abs(z - K.roadZ) <= K.roadHalf + 0.5) return 'Redrock Road';
  }
  if (inR(RANCH.x0, RANCH.z0, RANCH.x1, RANCH.z1)) return 'Ranch';
  if (nearRiver(WEST, x, z, 3)) return groundY > 0.2 ? 'River Bridge' : 'Riverbank';
  if (inR(PARK.x0, PARK.z0, PARK.x1, PARK.z1)) return groundY > 0.3 ? 'Park Gazebo' : 'Town Park';
  if (inR(PLAZA.x0, PLAZA.z0, PLAZA.x1, PLAZA.z1)) return 'Town Hall Yard';
  if (inR(PLAZA.x1, PLAZA.z0, PLAZA.x1 + 9, PLAZA.z1)) return 'Town Hall';
  if (inR(-68, -47, -49, -22)) return 'School';
  if (inR(CAVE.x - 10, CAVE.z - 14, CAVE.x + 10, CAVE.z + 6)) return 'Cave';
  if (inR(MINE.x - 15, MINE.z - 16, MINE.x + 10, MINE.z + 9)) return 'Old Mine';
  if (inR(CAMP.x - 8, CAMP.z - 8, CAMP.x + 8, CAMP.z + 8)) return 'Campsite';
  if (z >= WF_Z0 && z < PROM_Z0) return 'Cliffside Road';
  if (Math.abs(z) > MAIN_HALF && Math.abs(z) <= ROW_FRONT && Math.abs(x) >= 6 && groundY > 0.2) return 'Storefront Boardwalk';
  if (Math.abs(z) <= MAIN_HALF && Math.abs(x) <= 64) return 'Main Street';
  if (z >= OAK_Z0 && z <= OAK_Z1) return 'Oak Avenue';
  if (Math.abs(x) <= CROSS_HALF && z < -MAIN_HALF) return z < CHURCH_Z + 6 ? 'Churchyard' : 'Church Street';
  if (z < -105) return groundY > 1 ? `Hill +${groundY.toFixed(1)}m` : 'North Forest';
  if (groundY > 0.03) return `Teras +${groundY.toFixed(2)}m`;
  if (z < -24 && Math.abs(x) < 50) return 'Homes';
  return 'Edge of Town';
}