/**
 * goldMine.ts — Peta "Tambang Emas Terbuka" (konten edukasi tambang, 9:16) + semua animasi alat berat.
 *
 * Tata letak (meter, y = 0 tanah asli, heading maju = (sin h, cos h)):
 *   - Pit terbuka elips a 110 (x) × b 70 (z), 3 bench @ 6 m → lantai pit y −18. Ramp angkut dari lantai (−20,−38)
 *     naik ke bibir (125,−62) (grade ±12%), lalu jalan angkut ke ROM pad.
 *   - ROM pad y 6 (x 185..228, z −62..−24), tanjakan barat x 150..185. Hopper crusher primer di tepi utara (206, −24).
 *   - Conveyor crusher → mill (206, z −10 → 62). Gedung mill (SAG + ball mill) z 66..86. Tangki CIL 2×4 di x 240..300.
 *   - Bendungan tailing di timur (x 330..420).
 * Semua gerak alat = fungsi WAKTU FILM (`GM_T`) → aman di-scrub & dirender.
 */
import * as THREE from 'three';
import type { World, SceneTheme } from './world';
import type { RigmoMapSpec } from './customMap';
import { filmAnimators, type FilmAnimator } from './filmAnimators';
import { buildHaulTruck, buildExcavator } from './vehicles/vehicleModels';
import {
  paintTex, paintBump, steelTex, glassTex, rubberTex, concreteTex, corrugatedTex, tankPanelTex, rockTex, leafTex, barkTex,
  groundDetailTex, groundBump, texMat,
} from './vehicles/textures';

export const GOLD_MINE_MAP_ID = 'gold_mine';

/* ═══════════════════════ Jadwal kejadian (detik film) ═══════════════════════ */
export const GM_T = {
  drill0: 3.4,
  drill1: 8.0,
  rigGone: 8.3, // drill rig sudah menyingkir (sesudah cut)
  blast: 9.4,
  load0: 14.0, // bucket pertama
  pass: 3.2, // durasi satu siklus bucket
  passes: 4,
  depart: 27.2,
  haulCut: 31.6, // cut: truk dari dalam pit → mendekati pad crusher
  padStop: 35.0,
  revEnd: 36.6,
  dump0: 36.9,
  dumpFull: 38.4,
  dump1: 39.8,
  bedDown: 41.2,
};
const LOAD_END = GM_T.load0 + GM_T.pass * GM_T.passes;

/* ═══════════════════════ Medan analitik ═══════════════════════ */
const PIT_A = 110;
const PIT_B = 70;
const FLOOR_Y = -18;
const RAMP_A = { x: -20, z: -38 };
const RAMP_B = { x: 125, z: -62 };
const RAMP_HALF = 6;
const RAMP_FADE = 6;
// muka bench dilebarkan (±7 m di sumbu x, ±4.5 m di z) agar grid 2 m tidak bergerigi
const PROFILE: Array<[number, number]> = [
  [1.0, 0],
  [0.935, -6],
  [0.855, -6],
  [0.79, -12],
  [0.71, -12],
  [0.645, -18],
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
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u), lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}

export function pitD(x: number, z: number) {
  const ang = Math.atan2(z / PIT_B, x / PIT_A);
  const wob = 1 + 0.035 * Math.sin(3 * ang + 0.7) + 0.025 * Math.sin(5 * ang + 2.1);
  return Math.hypot(x / PIT_A, z / PIT_B) / wob;
}
function benchY(d: number) {
  if (d >= PROFILE[0][0]) return 0;
  if (d <= PROFILE[PROFILE.length - 1][0]) return FLOOR_Y;
  for (let i = 0; i < PROFILE.length - 1; i++) {
    const [d0, y0] = PROFILE[i];
    const [d1, y1] = PROFILE[i + 1];
    if (d <= d0 && d >= d1) return lerp(y1, y0, (d - d1) / (d0 - d1));
  }
  return 0;
}
function rampInfo(x: number, z: number) {
  const vx = RAMP_B.x - RAMP_A.x;
  const vz = RAMP_B.z - RAMP_A.z;
  const L2 = vx * vx + vz * vz;
  const u = ((x - RAMP_A.x) * vx + (z - RAMP_A.z) * vz) / L2;
  const uc = clamp01(u);
  const px = RAMP_A.x + vx * uc;
  const pz = RAMP_A.z + vz * uc;
  const dist = Math.hypot(x - px, z - pz) + Math.max(0, (u - 1) * Math.sqrt(L2), -u * Math.sqrt(L2)) * 3;
  return { y: FLOOR_Y * (1 - uc), dist };
}
/** Tinggi ROM pad (0 di luar). */
function padY(x: number, z: number) {
  if (z > -24) return 0;
  const dx = Math.max(185 - x, x - 228, 0);
  const dzS = Math.max(-62 - z, 0);
  let h = Math.max(0, 6 - Math.max(dx, dzS) * 1.2);
  if (x >= 140 && x <= 186) {
    const dz = Math.abs(z + 43);
    const w = 1 - smooth(6, 10, dz);
    h = Math.max(h, 6 * clamp01((x - 150) / 35) * w);
  }
  return h;
}
const ROAD: Array<[number, number]> = [
  [125, -62],
  [138, -58],
  [150, -45],
  [186, -43],
];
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
/** Tinggi tanah tambang (dipakai mesh & penempatan alat). */
export function mineGround(x: number, z: number) {
  const d = pitD(x, z);
  let h = benchY(d);
  if (d > 1) h += (vnoise(x / 40, z / 40) - 0.5) * 1.2 * smooth(1.25, 1.6, d) * (1 - smooth(0, 1, padY(x, z)));
  const r = rampInfo(x, z);
  const w = 1 - smooth(RAMP_HALF, RAMP_HALF + RAMP_FADE, r.dist);
  if (w > 0) h = lerp(h, r.y, w);
  const p = padY(x, z);
  if (p > 0) h = Math.max(h, p);
  return h;
}

/* ═══════════════════════ Lokasi penting (dipakai kamera & overlay) ═══════════════════════ */
export const GM_POS = {
  pile: { x: -58, z: 9 },
  exc: { x: -44, z: 2 },
  rigDrill: { x: -48, z: 14.25 },
  hopper: new THREE.Vector3(206, 6.6, -19),
  crusher: new THREE.Vector3(206, 4, -17),
  conveyorMid: new THREE.Vector3(206, 8.5, 26),
  sagMill: new THREE.Vector3(200, 7, 76),
  ballMill: new THREE.Vector3(214, 5, 76),
  cil: new THREE.Vector3(270, 12, 75),
  tailing: new THREE.Vector3(375, 0, 70),
};
const PILE_R = 9;
const PILE_H = 4.2;
const EXC_HEAD = Math.atan2(GM_POS.pile.x - GM_POS.exc.x, GM_POS.pile.z - GM_POS.exc.z);
const SWING_TRUCK = (110 * Math.PI) / 180;
const BED_REACH = 7.6;
const TRUCK_LOAD = (() => {
  const th = EXC_HEAD + SWING_TRUCK;
  return { x: GM_POS.exc.x + Math.sin(th) * BED_REACH, z: GM_POS.exc.z + Math.cos(th) * BED_REACH, heading: th + Math.PI / 2 };
})();
// pusat bak truk tambang ada di z lokal −1.2 (di atas gandar belakang) → titik akar truk digeser 1.2 m ke depan
const TRUCK_ROOT0 = {
  x: TRUCK_LOAD.x + Math.sin(TRUCK_LOAD.heading) * 1.2,
  z: TRUCK_LOAD.z + Math.cos(TRUCK_LOAD.heading) * 1.2,
};
const HOLES: Array<{ x: number; z: number }> = [];
for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) HOLES.push({ x: -65 + c * 3.5, z: 3.75 + r * 3.5 });

/* ═══════════════════════ Playtest: spawn kendaraan & collider fasilitas ═══════════════════════ */
export const GM_VEHICLE_SPAWNS: Array<{ kind: 'truck' | 'pickup' | 'excavator'; x: number; z: number; headingDeg: number; label?: string }> = [
  { kind: 'pickup', x: 133, z: -30, headingDeg: -90, label: 'Pickup LV-12' },
  { kind: 'truck', x: 142, z: -55, headingDeg: -112, label: 'Haul Truck HT-07' },
  { kind: 'excavator', x: GM_POS.exc.x, z: GM_POS.exc.z, headingDeg: (EXC_HEAD * 180) / Math.PI, label: 'Excavator EX-03' },
  { kind: 'truck', x: TRUCK_ROOT0.x, z: TRUCK_ROOT0.z, headingDeg: (TRUCK_LOAD.heading * 180) / Math.PI, label: 'Haul Truck HT-09' },
];
type Col =
  | { kind: 'box'; cx: number; cz: number; hx: number; hz: number; yaw: number; y0: number; y1: number }
  | { kind: 'cyl'; cx: number; cz: number; r: number; y0: number; y1: number };
const boxC = (cx: number, cz: number, w: number, d: number, y0: number, y1: number): Col => ({ kind: 'box', cx, cz, hx: w / 2, hz: d / 2, yaw: 0, y0, y1 });
export const GM_COLLIDERS: Col[] = [
  boxC(206, -17.5, 16, 13, -1, 6.4), // gedung crusher
  boxC(192.5, -24.4, 15, 1.2, -1, 7.4), // dinding pad (kiri hopper)
  boxC(220.5, -24.4, 15, 1.2, -1, 7.4), // dinding pad (kanan hopper)
  boxC(206, -25.6, 10, 0.9, -1, 6.8), // bumper hopper (pengganjal ban)
  ...[-14, 14].flatMap((sx) => [-10, 10].map((sz) => boxC(206 + sx, 76 + sz, 0.8, 0.8, -1, 18))),
  boxC(206, 76, 26, 18, -1, 1.2),
  ...[0, 1].flatMap((r) => [0, 1, 2, 3].map((k): Col => ({ kind: 'cyl', cx: 246 + k * 16, cz: 66 + r * 18, r: 5.6, y0: -1, y1: 12 }))),
  { kind: 'cyl', cx: 252, cz: 30, r: 13.1, y0: -1, y1: 3.2 },
  boxC(300, 40, 14, 10, -1, 6),
  boxC(125, 34, 22, 12, -1, 4),
  boxC(140, 52, 16, 18, -1, 7),
  boxC(378, 26, 86, 3, -1, 2.2),
  boxC(378, 118, 86, 3, -1, 2.2),
  boxC(336, 72, 3, 95, -1, 2.2),
  boxC(420, 72, 3, 95, -1, 2.2),
];

/* ═══════════════════════ Lintasan truk ═══════════════════════ */
const PATH_FWD = new THREE.CatmullRomCurve3(
  [
    [TRUCK_ROOT0.x, TRUCK_ROOT0.z],
    [TRUCK_ROOT0.x + 5, TRUCK_ROOT0.z - 6],
    [-30, -14],
    [-28, -28],
    [RAMP_A.x, RAMP_A.z],
    [RAMP_A.x + (RAMP_B.x - RAMP_A.x) * 0.5, RAMP_A.z + (RAMP_B.z - RAMP_A.z) * 0.5],
    [RAMP_B.x, RAMP_B.z],
    [138, -58],
    [150, -45],
    [170, -43],
    [196, -43.5],
    [214, -46],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false,
  'centripetal'
);
const FWD_LEN = PATH_FWD.getLength();
const PATH_REV = new THREE.CatmullRomCurve3(
  [
    [214, -46],
    [210, -38],
    [206.5, -31.5],
    [206, -29.2],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false,
  'centripetal'
);
const REV_LEN = PATH_REV.getLength();
// jarak tempuh (m) per waktu film: tampil di pit (27.2–31.6) lalu ellipsis ke dekat pad (31.6–35)
const HAUL_S1 = 34; // jarak yang ditempuh sampai cut
const S_PAD_APPROACH = FWD_LEN - 46;
function haulS(t: number) {
  if (t <= GM_T.depart) return 0;
  if (t <= GM_T.haulCut) {
    const u = (t - GM_T.depart) / (GM_T.haulCut - GM_T.depart);
    return HAUL_S1 * (u * u * 0.45 + u * 0.55); // mulai pelan (akselerasi)
  }
  if (t <= GM_T.padStop) {
    const u = (t - GM_T.haulCut) / (GM_T.padStop - GM_T.haulCut);
    const e = 1 - (1 - u) * (1 - u); // melambat sampai berhenti
    return S_PAD_APPROACH + (FWD_LEN - S_PAD_APPROACH) * e;
  }
  return FWD_LEN;
}
export interface TruckPose {
  x: number;
  y: number;
  z: number;
  heading: number;
  wheel: number;
  tilt: number;
  fill: number;
}
const tmpV = new THREE.Vector3();
const tmpT = new THREE.Vector3();
function fillAt(t: number) {
  let f = 0;
  for (let k = 0; k < GM_T.passes; k++) {
    const td = GM_T.load0 + k * GM_T.pass + 2.25;
    f += 0.25 * smooth(td, td + 0.35, t);
  }
  return f;
}
const DUMP_ANGLE = (52 * Math.PI) / 180;
/** Pose truk angkut pada waktu film t. */
export function truckPose(t: number): TruckPose {
  let x: number;
  let z: number;
  let heading: number;
  let dist: number;
  if (t < 13.5) {
    // parkir aman di lantai pit timur (sebelum pemuatan)
    x = 26;
    z = 16;
    heading = -Math.PI / 2;
    dist = 0;
  } else if (t <= GM_T.padStop + 0.01) {
    const s = haulS(t);
    const u = Math.min(1, s / FWD_LEN);
    PATH_FWD.getPointAt(u, tmpV);
    PATH_FWD.getTangentAt(Math.min(0.999, Math.max(0.001, u)), tmpT);
    x = tmpV.x;
    z = tmpV.z;
    heading = Math.atan2(tmpT.x, tmpT.z);
    if (s < 2) heading = lerpAngle(TRUCK_LOAD.heading, heading, smooth(0, 2, s));
    dist = s;
  } else {
    // mundur ke hopper: posisi ikut kurva, heading berputar halus ke selatan (π) → bak menghadap hopper (utara)
    const u = smooth(GM_T.padStop + 0.2, GM_T.revEnd, t);
    PATH_REV.getPointAt(u, tmpV);
    PATH_FWD.getTangentAt(0.999, tmpT);
    const h0 = Math.atan2(tmpT.x, tmpT.z);
    x = tmpV.x;
    z = tmpV.z;
    heading = lerpAngle(h0, Math.PI, smooth(0, 1, u));
    dist = FWD_LEN - u * REV_LEN;
  }
  let tilt = 0;
  if (t > GM_T.dump0) {
    tilt = t < GM_T.dump1 ? DUMP_ANGLE * smooth(GM_T.dump0, GM_T.dumpFull, t) : DUMP_ANGLE * (1 - smooth(GM_T.dump1, GM_T.bedDown, t));
  }
  const fillLoad = fillAt(t);
  const dumped = smooth(GM_T.dump0 + 0.5, GM_T.dump1, t);
  return { x, y: mineGround(x, z), z, heading, wheel: dist / 0.95, tilt, fill: fillLoad * (1 - dumped) };
}
function lerpAngle(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/* ═══════════════════════ Excavator: kinematika ═══════════════════════ */
interface ExcPose {
  swing: number;
  boom: number;
  stick: number;
  bucket: number;
}
const D2R = Math.PI / 180;
const P_REACH: ExcPose = { swing: 0, boom: 20, stick: -40, bucket: -20 };
const P_DIG: ExcPose = { swing: 0, boom: 6, stick: -85, bucket: 80 };
const P_LIFT: ExcPose = { swing: 0, boom: 40, stick: -85, bucket: 85 };
const P_OVER: ExcPose = { swing: SWING_TRUCK / D2R, boom: 46, stick: -70, bucket: 80 };
const P_DUMP: ExcPose = { swing: SWING_TRUCK / D2R, boom: 46, stick: -62, bucket: -45 };
const P_IDLE: ExcPose = { swing: 0, boom: 30, stick: -100, bucket: 75 };
const PASS_KEYS: Array<[number, ExcPose]> = [
  [0.0, P_REACH],
  [0.8, P_DIG],
  [1.3, P_LIFT],
  [2.0, P_OVER],
  [2.35, P_DUMP],
  [3.2, P_REACH],
];
function mixPose(a: ExcPose, b: ExcPose, t: number): ExcPose {
  const e = t * t * (3 - 2 * t);
  return { swing: lerp(a.swing, b.swing, e), boom: lerp(a.boom, b.boom, e), stick: lerp(a.stick, b.stick, e), bucket: lerp(a.bucket, b.bucket, e) };
}
function excPose(t: number): { pose: ExcPose; carrying: boolean; at: { x: number; z: number } } {
  if (t < 12) return { pose: P_IDLE, carrying: false, at: { x: 8, z: 22 } };
  const at = GM_POS.exc;
  if (t < GM_T.load0 - 0.6) return { pose: P_IDLE, carrying: false, at };
  if (t < GM_T.load0) return { pose: mixPose(P_IDLE, P_REACH, (t - (GM_T.load0 - 0.6)) / 0.6), carrying: false, at };
  if (t >= LOAD_END) return { pose: mixPose(P_REACH, P_IDLE, clamp01((t - LOAD_END) / 0.8)), carrying: false, at };
  const tau = (t - GM_T.load0) % GM_T.pass;
  for (let i = 0; i < PASS_KEYS.length - 1; i++) {
    const [t0, a] = PASS_KEYS[i];
    const [t1, b] = PASS_KEYS[i + 1];
    if (tau >= t0 && tau <= t1) return { pose: mixPose(a, b, (tau - t0) / (t1 - t0)), carrying: tau > 0.62 && tau < 2.3, at };
  }
  return { pose: P_REACH, carrying: false, at };
}
function pileLevel(t: number) {
  if (t < GM_T.blast) return 0;
  const rise = smooth(GM_T.blast, GM_T.blast + 1.1, t);
  let taken = 0;
  for (let k = 0; k < GM_T.passes; k++) {
    const td = GM_T.load0 + k * GM_T.pass + 0.8;
    taken += 0.085 * smooth(td - 0.4, td, t);
  }
  return rise * (1 - taken);
}

/* ═══════════════════════ Material & builder kecil ═══════════════════════ */
type Mats = Record<string, THREE.MeshStandardMaterial>;
function makeMats(): Mats {
  const pb = paintBump();
  const T = (map: THREE.Texture, o: Parameters<typeof texMat>[1] = {}) => texMat(map, o);
  return {
    yellow: T(paintTex(0xe7a919, 0.75, 'gmY'), { rough: 0.55, metal: 0.2, bump: pb, bumpScale: 0.4 }),
    yellowDark: T(paintTex(0xb9850f, 0.8, 'gmYd'), { rough: 0.6, metal: 0.2 }),
    black: T(paintTex(0x1d1f22, 0.9, 'gmK'), { rough: 0.8, metal: 0.3 }),
    tire: T(rubberTex(), { rough: 0.95, metal: 0 }),
    rim: T(steelTex(false), { rough: 0.45, metal: 0.5 }),
    glass: T(glassTex(), { rough: 0.1, metal: 0.6 }),
    steel: T(steelTex(false), { rough: 0.45, metal: 0.55 }),
    steelDark: T(steelTex(true), { rough: 0.5, metal: 0.5 }),
    concrete: T(concreteTex(), { rough: 0.92, metal: 0 }),
    tankWall: T(tankPanelTex(), { rough: 0.5, metal: 0.35 }),
    tankTeal: T(paintTex(0x2f7f86, 0.5, 'gmTeal'), { rough: 0.5, metal: 0.3, bump: pb, bumpScale: 0.3 }),
    roofTin: T(corrugatedTex(0xb6bec4), { rough: 0.4, metal: 0.5, side: THREE.DoubleSide }),
    shedWall: T(corrugatedTex(0xdfe3e5), { rough: 0.6, metal: 0.3 }),
    belt: T(rubberTex(), { rough: 0.9, metal: 0 }),
    ore: T(rockTex(), { rough: 1, metal: 0 }),
    oreDark: T(rockTex(), { rough: 1, metal: 0, color: 0x9a8a7c }),
    slurry: T(groundDetailTex(), { rough: 0.35, metal: 0.05, color: 0x9a8f80 }),
    tailWater: T(groundDetailTex(), { rough: 0.15, metal: 0.1, color: 0xa7b2a8 }),
    red: T(paintTex(0xc23b2b, 0.5, 'gmR'), { rough: 0.6, metal: 0.2 }),
    orange: T(paintTex(0xf07a1a, 0.4, 'gmO'), { rough: 0.6, metal: 0.1 }),
    leaf: T(leafTex(), { rough: 0.9, metal: 0 }),
    leaf2: T(leafTex(), { rough: 0.9, metal: 0, color: 0xb8d28c }),
    trunk: T(barkTex(), { rough: 1, metal: 0 }),
    hill: T(groundDetailTex(), { rough: 1, metal: 0, color: 0x6f9a4f, repeat: [6, 3] }),
  };
}
/** UV kotak/silinder diskala menurut ukuran nyata → tekstur ±1 ulangan per `tile` meter (tidak melar). */
function retileUV(root: THREE.Object3D, tile = 3) {
  const done = new Set<THREE.BufferGeometry>();
  root.traverse((o) => {
    const me = o as THREE.Mesh;
    if (!me.isMesh || done.has(me.geometry)) return;
    const g = me.geometry as THREE.BufferGeometry & { parameters?: Record<string, number> };
    const uv = g.attributes.uv as THREE.BufferAttribute | undefined;
    if (!uv || !g.parameters) return;
    const sc = me.scale;
    if (g.type === 'BoxGeometry') {
      const w = g.parameters.width * sc.x;
      const h = g.parameters.height * sc.y;
      const d = g.parameters.depth * sc.z;
      const dims: Array<[number, number]> = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      const per = uv.count / 6;
      for (let f = 0; f < 6; f++)
        for (let k = 0; k < per; k++) {
          const i = f * per + k;
          uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
        }
    } else if (g.type === 'CylinderGeometry') {
      const r = Math.max(g.parameters.radiusTop, g.parameters.radiusBottom) * Math.max(sc.x, sc.z);
      const h = g.parameters.height * sc.y;
      const rs = g.parameters.radialSegments;
      const hs = g.parameters.heightSegments;
      const torso = (rs + 1) * (hs + 1);
      for (let i = 0; i < uv.count; i++) {
        if (i < torso) uv.setXY(i, (uv.getX(i) * 2 * Math.PI * r) / tile, (uv.getY(i) * h) / tile);
        else uv.setXY(i, (uv.getX(i) * 2 * r) / tile, (uv.getY(i) * 2 * r) / tile);
      }
    } else return;
    uv.needsUpdate = true;
    done.add(g);
  });
}
function box(m: THREE.Material, w: number, h: number, d: number, x = 0, y = 0, z = 0, parent?: THREE.Object3D) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z);
  me.castShadow = true;
  me.receiveShadow = true;
  parent?.add(me);
  return me;
}
function cyl(m: THREE.Material, r: number, h: number, x = 0, y = 0, z = 0, parent?: THREE.Object3D, seg = 20, rTop = r) {
  const me = new THREE.Mesh(new THREE.CylinderGeometry(rTop, r, h, seg), m);
  me.position.set(x, y, z);
  me.castShadow = true;
  me.receiveShadow = true;
  parent?.add(me);
  return me;
}

/* ═══════════════════════ Mesh medan ═══════════════════════ */
const GX0 = -170;
const GX1 = 440;
const GZ0 = -140;
const GZ1 = 140;
const CELL = 2;
function buildTerrainMesh(): THREE.Mesh {
  const nx = Math.round((GX1 - GX0) / CELL);
  const nz = Math.round((GZ1 - GZ0) / CELL);
  const geo = new THREE.PlaneGeometry(GX1 - GX0, GZ1 - GZ0, nx, nz);
  geo.rotateX(-Math.PI / 2);
  geo.translate((GX0 + GX1) / 2, 0, (GZ0 + GZ1) / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const C = {
    grass: new THREE.Color(0x5f8a3c),
    grass2: new THREE.Color(0x4f7a32),
    soil: new THREE.Color(0xb3643a),
    soil2: new THREE.Color(0x9c5533),
    lat: new THREE.Color(0xa9562f),
    weath: new THREE.Color(0x8d6c55),
    rock: new THREE.Color(0x7b7872),
    berm: new THREE.Color(0xa88663),
    floor: new THREE.Color(0x8a7c6a),
    road: new THREE.Color(0xb59d7c),
    track: new THREE.Color(0x8f7a60),
    pad: new THREE.Color(0x9f8a74),
    tail: new THREE.Color(0xb8b3a6),
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = mineGround(x, z);
    pos.setY(i, h);
    const n = vnoise(x / 9, z / 9);
    const n2 = vnoise(x / 31 + 7, z / 31 - 3);
    const d = pitD(x, z);
    const slope = Math.hypot(mineGround(x + 1, z) - mineGround(x - 1, z), mineGround(x, z + 1) - mineGround(x, z - 1)) / 2;
    // dasar: rumput ↔ tanah laterit terbuka (area kerja tambang)
    const plant = x > 170 && x < 335 && z > -72 && z < 108 ? 1 : 0;
    const tailing = x > 330 && x < 425 && z > 20 && z < 125 ? 1 : 0;
    const office = x > 95 && x < 160 && z > 10 && z < 60 ? 1 : 0;
    const disturbed = Math.max(1 - smooth(1.12, 1.32, d), plant, office, 1 - smooth(10, 22, distToRoad(x, z)), padY(x, z) > 0.1 ? 1 : 0);
    c.copy(C.grass).lerp(C.grass2, n2 * 0.8);
    const soil = C.soil.clone().lerp(C.soil2, n);
    c.lerp(soil, disturbed);
    if (tailing) c.lerp(C.tail, 0.85);
    if (d < 1.02) {
      // muka bench (lapisan laterit → lapuk → batuan segar) dicampur halus dengan berm/lantai menurut kemiringan
      const depth = -h;
      const layer = depth < 5 ? C.lat.clone().lerp(C.weath, smooth(3, 6, depth)) : C.weath.clone().lerp(C.rock, smooth(9, 13, depth));
      layer.lerp(C.rock, n * 0.3);
      const flat = (h <= FLOOR_Y + 0.3 ? C.floor : C.berm).clone().lerp(C.weath, n * 0.3);
      c.copy(flat).lerp(layer, smooth(0.3, 0.75, slope));
    }
    // jalan angkut & ramp: kerikil + jejak ban
    const r = rampInfo(x, z);
    const roadD = Math.min(r.dist, distToRoad(x, z), padY(x, z) > 5.9 ? 0 : 99);
    if (roadD < RAMP_HALF + 0.5) {
      c.copy(C.road).lerp(C.pad, n * 0.4);
      const lane = Math.abs(Math.abs(roadD) - 1.9);
      if (padY(x, z) < 5.9 && lane < 0.7) c.lerp(C.track, 0.45);
    }
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  // detail kerikil/retak tanah (netral terang) × warna verteks; ±1 ulangan per 7 m
  const det = groundDetailTex().clone();
  det.needsUpdate = true;
  det.repeat.set((GX1 - GX0) / 7, (GZ1 - GZ0) / 7);
  const bmp = groundBump().clone();
  bmp.needsUpdate = true;
  bmp.repeat.set((GX1 - GX0) / 3.5, (GZ1 - GZ0) / 3.5);
  for (let i = 0; i < col.length; i++) col[i] = Math.min(1, col[i] * 1.22);
  (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: det, bumpMap: bmp, bumpScale: 1.2, roughness: 0.97, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'GoldMineTerrain';
  return mesh;
}

/* ═══════════════════════ Alat berat ═══════════════════════ */
interface RigRig {
  root: THREE.Group;
  head: THREE.Group;
  rod: THREE.Mesh;
}
function buildDrillRig(M: Mats): RigRig {
  const root = new THREE.Group();
  root.name = 'DrillRig';
  for (const s of [-1, 1]) box(M.black, 0.7, 0.9, 4.6, s * 1.25, 0.45, 0, root);
  box(M.yellow, 2.8, 1.2, 4.2, 0, 1.5, -0.3, root);
  box(M.yellow, 1.3, 1.4, 1.4, -0.65, 2.8, 0.6, root);
  box(M.glass, 1.32, 0.8, 1.1, -0.65, 2.95, 0.7, root);
  // mast tegak di depan
  const mastX = 0;
  const mastZ = 2.6;
  box(M.yellow, 0.55, 11, 0.55, mastX + 0.35, 5.6, mastZ, root);
  box(M.yellow, 0.55, 11, 0.55, mastX - 0.35, 5.6, mastZ, root);
  for (let i = 0; i < 6; i++) box(M.yellowDark, 0.9, 0.12, 0.5, mastX, 1.4 + i * 1.9, mastZ, root);
  const head = new THREE.Group();
  head.position.set(mastX, 10.5, mastZ);
  root.add(head);
  box(M.red, 0.9, 0.9, 0.9, 0, 0, 0, head);
  const rod = cyl(M.steel, 0.09, 10, mastX, 5.5, mastZ, root, 8);
  return { root, head, rod };
}

/* ═══════════════════════ Fasilitas ═══════════════════════ */
function buildCrusher(M: Mats, g: THREE.Group) {
  // dinding penahan ROM pad (utara) + gedung crusher di bawahnya
  box(M.concrete, 44, 6.4, 1.2, 206.5, 3.2, -24.4, g);
  box(M.concrete, 16, 6, 13, 206, 3, -17.5, g);
  box(M.steelDark, 3, 2.2, 3, 206, 1.1, -9.8, g); // corong keluaran
  // hopper (corong) di atas
  const hop = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 2.0, 3.6, 4, 1, true), M.steelDark);
  hop.rotation.y = Math.PI / 4;
  hop.position.set(206, 7.0, -18.5);
  hop.material = (M.steelDark as THREE.MeshStandardMaterial).clone();
  (hop.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  hop.castShadow = true;
  g.add(hop);
  // rambu & bumper (pengganjal ban) di tepi pad
  box(M.orange, 10, 0.8, 0.9, 206, 6.4, -25.6, g);
  box(M.yellow, 0.25, 4, 0.25, 213, 8, -25.2, g);
  box(M.yellow, 2.4, 1.2, 0.1, 213, 10.3, -25.2, g);
}
interface ConveyorRig {
  chunks: THREE.InstancedMesh;
  a: THREE.Vector3;
  b: THREE.Vector3;
}
function buildConveyor(M: Mats, g: THREE.Group): ConveyorRig {
  const a = new THREE.Vector3(206, 1.6, -9);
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
  box(M.roofTin, 2.6, 0.08, L, 0, 1.3, 0, truss); // atap penutup
  for (let i = 0; i <= 12; i++) {
    const s = i / 12;
    const p = a.clone().lerp(b, s);
    if (p.y > 3) box(M.steel, 0.35, p.y - 0.4, 0.35, 206, (p.y - 0.4) / 2, p.z, g);
  }
  const chunks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.35, 0), M.ore, 70);
  chunks.castShadow = true;
  g.add(chunks);
  return { chunks, a, b };
}
interface PlantRig {
  sag: THREE.Group;
  ball: THREE.Group;
  agitators: THREE.Object3D[];
}
function buildPlant(M: Mats, g: THREE.Group): PlantRig {
  // gedung mill (rangka + atap, sisi terbuka)
  const shed = new THREE.Group();
  shed.position.set(206, 0, 76);
  g.add(shed);
  for (const sx of [-14, 14]) for (const sz of [-10, 10]) box(M.steel, 0.6, 18, 0.6, sx, 9, sz, shed);
  box(M.roofTin, 30, 0.3, 22, 0, 18.2, 0, shed);
  box(M.shedWall, 30, 9, 0.3, 0, 13.5, -10.2, shed);
  box(M.concrete, 26, 1.2, 18, 0, 0.6, 0, shed);
  // SAG mill (diameter 8 m) + ball mill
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
  box(M.concrete, 1.4, 4, 3, -4.2, -3, 0, shed).position.set(8 - 4.2, 2.6, 0);
  box(M.concrete, 1.4, 4, 3, 4.2, -3, 0, shed).position.set(8 + 4.2, 2.6, 0);
  // thickener (pengental) di antara mill & CIL
  cyl(M.concrete, 13, 3.2, 252, 1.6, 30, g, 40);
  const tw = cyl(M.slurry, 12.4, 0.2, 252, 3.15, 30, g, 40);
  tw.castShadow = false;
  box(M.steel, 26, 0.5, 1.2, 252, 3.8, 30, g);
  // tangki CIL 2 baris × 4 (diameter 11, tinggi 12)
  const agitators: THREE.Object3D[] = [];
  for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 4; k++) {
      const x = 246 + k * 16;
      const z = 66 + r * 18;
      cyl(M.tankWall, 5.5, 12, x, 6, z, g, 32);
      const top = cyl(M.slurry, 5.3, 0.1, x, 11.6, z, g, 32);
      top.castShadow = false;
      box(M.steel, 11.6, 0.4, 1.4, x, 12.3, z, g); // jembatan agitator
      box(M.steelDark, 1.4, 1.6, 1.4, x, 13.3, z, g); // motor
      const ag = new THREE.Group();
      ag.position.set(x, 12.5, z);
      g.add(ag);
      box(M.steelDark, 0.25, 0.25, 3.0, 0, 1.4, 0, ag).position.set(0, 1.6, 0);
      box(M.red, 0.3, 0.3, 2.2, 0, 1.6, 0, ag);
      agitators.push(ag);
      if (k < 3) cyl(M.steelDark, 0.35, 5, x + 8, 9.5, z, g, 10).rotation.z = Math.PI / 2; // pipa antar tangki
    }
  }
  box(M.steel, 64, 0.4, 2.0, 270, 12.3, 75, g); // jalan inspeksi tengah
  // ruang emas (gold room) & kantor
  box(M.shedWall, 14, 6, 10, 300, 3, 40, g);
  box(M.roofTin, 15, 0.3, 11, 300, 6.2, 40, g);
  box(M.red, 14.2, 1, 0.2, 300, 5, 35, g);
  box(M.shedWall, 22, 4, 12, 125, 2, 34, g);
  box(M.roofTin, 23, 0.3, 13, 125, 4.2, 34, g);
  box(M.shedWall, 16, 7, 18, 140, 3.5, 52, g); // bengkel
  box(M.roofTin, 17, 0.3, 19, 140, 7.2, 52, g);
  // pipa slurry ke bendungan tailing + kolam tailing
  const pipeA = new THREE.Vector3(300, 1.0, 84);
  const pipeB = new THREE.Vector3(345, 1.0, 84);
  const pipe = cyl(M.steelDark, 0.45, pipeA.distanceTo(pipeB), (pipeA.x + pipeB.x) / 2, 1.0, 84, g, 10);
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
  ] as const)
    box(M.concrete, w, 2.2, d, x, 1.1, z, g).material = (M.oreDark as THREE.Material);
  return { sag, ball, agitators };
}

/* ═══════════════════════ Partikel: ledakan & curah bijih ═══════════════════════ */
function softDot(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
interface Frag {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  s: number;
  rx: number;
}
function rnd(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* ═══════════════════════ Dunia ═══════════════════════ */
export function createGoldMineWorld(scene: THREE.Scene, _spec: RigmoMapSpec): World {
  const group = new THREE.Group();
  group.name = 'GoldMineSite';
  scene.add(group);
  const M = makeMats();

  // cahaya siang tropis
  const hemi = new THREE.HemisphereLight(0xeaf3ff, 0x6b5640, 1.15);
  hemi.position.set(0, 50, 0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3dc, 2.5);
  sun.position.set(60, 90, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera;
  sc.left = -90;
  sc.right = 90;
  sc.top = 90;
  sc.bottom = -90;
  sc.near = 1;
  sc.far = 260;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 0.35);
  rim.position.set(-60, 40, -50);
  scene.add(rim);

  const terrainMesh = buildTerrainMesh();
  group.add(terrainMesh);
  // tanah luar (di luar grid) + bukit hijau jauh
  // lantai luar = 4 bidang MENGELILINGI grid (tidak menutupi pit)
  const outerMat = new THREE.MeshStandardMaterial({ color: 0x557f36, roughness: 1 });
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
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + r0() * 0.2;
    const dist = 1000 + r0() * 600;
    const R = 280 + r0() * 260;
    const H = 45 + r0() * 75;
    const hg = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const hp = hg.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < hp.count; k++) {
      const y = hp.getY(k);
      hp.setY(k, y * (0.85 + hash2(hp.getX(k) * 5 + i, hp.getZ(k) * 5) * 0.3));
    }
    hg.computeVertexNormals();
    const hill = new THREE.Mesh(hg, M.hill);
    hill.scale.set(R, H, R * (0.7 + r0() * 0.5));
    hill.position.set(130 + Math.cos(a) * dist, -2, Math.sin(a) * dist);
    group.add(hill);
  }
  // pohon tropis (instanced): di rumput, di luar area kerja
  const treeN = 1400;
  const canopyGeo = new THREE.IcosahedronGeometry(1, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1, 6);
  const canopy = new THREE.InstancedMesh(canopyGeo, M.leaf, treeN);
  const canopy2 = new THREE.InstancedMesh(canopyGeo, M.leaf2, treeN);
  const trunks = new THREE.InstancedMesh(trunkGeo, M.trunk, treeN);
  canopy.castShadow = canopy2.castShadow = true;
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sv = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const r1 = rnd(19);
  let n = 0;
  for (let tries = 0; tries < 20000 && n < treeN; tries++) {
    const x = -420 + r1() * 1000;
    const z = -380 + r1() * 760;
    const d = pitD(x, z);
    if (d < 1.4) continue;
    if (x > 160 && x < 345 && z > -80 && z < 115) continue;
    if (x > 325 && x < 430 && z > 15 && z < 130) continue;
    if (x > 90 && x < 165 && z > 5 && z < 65) continue;
    if (distToRoad(x, z) < 16 || padY(x, z) > 0 || (x > 135 && x < 190 && Math.abs(z + 43) < 14)) continue;
    if (vnoise(x / 60, z / 60) < 0.32) continue; // padang terbuka sesekali
    const h = x >= GX0 && x <= GX1 && z >= GZ0 && z <= GZ1 ? mineGround(x, z) : -0.15;
    const s = 2.6 + r1() * 2.6;
    const th = s * (1.1 + r1() * 0.6);
    pv.set(x, h + th * 0.5, z);
    sv.set(0.9, th, 0.9);
    mtx.compose(pv, q.identity(), sv);
    trunks.setMatrixAt(n, mtx);
    pv.set(x, h + th + s * 0.55, z);
    sv.set(s * 1.15, s * 0.85, s * 1.15);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r1() * 6);
    mtx.compose(pv, q, sv);
    canopy.setMatrixAt(n, mtx);
    pv.y += s * 0.45;
    sv.multiplyScalar(0.72);
    mtx.compose(pv, q, sv);
    canopy2.setMatrixAt(n, mtx);
    n++;
  }
  canopy.count = canopy2.count = trunks.count = n;
  group.add(canopy, canopy2, trunks);

  // fasilitas
  buildCrusher(M, group);
  const conv = buildConveyor(M, group);
  const plant = buildPlant(M, group);
  // lampu tiang & rambu jalan angkut
  for (const [x, z] of [
    [60, -78],
    [150, -56],
    [182, -54],
    [230, -30],
  ] as const) {
    box(M.steel, 0.25, 9, 0.25, x, 4.5 + mineGround(x, z), z, group);
    box(M.steelDark, 1.4, 0.35, 0.6, x, 9 + mineGround(x, z), z, group);
  }
  // tanggul pengaman (safety berm) di tepi luar ramp & jalan angkut
  const bermGeo = new THREE.CylinderGeometry(0.4, 1.1, 1.2, 6);
  const berms = new THREE.InstancedMesh(bermGeo, M.oreDark, 260);
  let bn = 0;
  const vx = RAMP_B.x - RAMP_A.x;
  const vz = RAMP_B.z - RAMP_A.z;
  const L = Math.hypot(vx, vz);
  for (let s = 6; s < L && bn < 120; s += 3.2) {
    const u = s / L;
    const x = RAMP_A.x + vx * u - (vz / L) * (RAMP_HALF + 0.3) * -1;
    const z = RAMP_A.z + vz * u - (vx / L) * (RAMP_HALF + 0.3);
    pv.set(x, mineGround(x, z) + 0.45, z);
    mtx.compose(pv, q.identity(), sv.set(1.2, 1, 1.2));
    berms.setMatrixAt(bn++, mtx);
  }
  berms.count = bn;
  berms.castShadow = true;
  group.add(berms);
  // tekstur fasilitas mengikuti ukuran nyata (sebelum alat & partikel ditambahkan)
  retileUV(group, 3);

  // lubang ledak (collar) + stemming
  const holes = new THREE.Group();
  group.add(holes);
  const holeMeshes: THREE.Object3D[] = [];
  for (const hpos of HOLES) {
    const hg = new THREE.Group();
    hg.position.set(hpos.x, mineGround(hpos.x, hpos.z) + 0.02, hpos.z);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.18, 10), M.oreDark);
    ring.position.y = 0.06;
    hg.add(ring);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.2, 10), M.black);
    hole.position.y = 0.1;
    hg.add(hole);
    const flag = box(M.orange, 0.06, 0.9, 0.06, 0.4, 0.45, 0, hg);
    flag.castShadow = false;
    box(M.orange, 0.3, 0.2, 0.02, 0.55, 0.8, 0, hg).castShadow = false;
    holes.add(hg);
    holeMeshes.push(hg);
  }
  // gundukan hasil ledakan (muckpile)
  const pg = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const pp = pg.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i);
    const y = pp.getY(i);
    const z = pp.getZ(i);
    const k = 0.8 + vnoise(x * 3 + 5, z * 3) * 0.4 + (hash2(x * 31, z * 17) - 0.5) * 0.12;
    pp.setXYZ(i, x * (1 + (hash2(z * 9, x * 3) - 0.5) * 0.12), Math.pow(y, 0.85) * k, z);
  }
  pg.computeVertexNormals();
  const pile = new THREE.Mesh(pg, M.ore);
  pile.position.set(GM_POS.pile.x, FLOOR_Y, GM_POS.pile.z);
  pile.castShadow = true;
  pile.receiveShadow = true;
  group.add(pile);
  const boulders = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.6, 0), M.oreDark, 90);
  boulders.castShadow = true;
  group.add(boulders);
  const r2 = rnd(41);
  const boulderBase: Array<{ x: number; z: number; s: number; r: number }> = [];
  for (let i = 0; i < 90; i++) {
    const a = r2() * Math.PI * 2;
    const rr = Math.sqrt(r2()) * PILE_R * 1.05;
    boulderBase.push({ x: Math.cos(a) * rr, z: Math.sin(a) * rr, s: 0.5 + r2() * 1.1, r: r2() * 6 });
  }

  // alat berat
  const truck = buildHaulTruck('HT 09');
  group.add(truck.root);
  const exc = buildExcavator('EX 03');
  group.add(exc.root);
  const rig = buildDrillRig(M);
  group.add(rig.root);

  // ledakan: pecahan batu + debu + kilat
  const FR = 240;
  const frags = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.35, 0), M.oreDark, FR);
  frags.castShadow = true;
  frags.frustumCulled = false;
  group.add(frags);
  const r3 = rnd(77);
  const fragData: Frag[] = [];
  for (let i = 0; i < FR; i++) {
    const h = HOLES[i % HOLES.length];
    const a = r3() * Math.PI * 2;
    const sp = 1.5 + r3() * 5.5;
    fragData.push({ x: h.x + (r3() - 0.5) * 2, y: FLOOR_Y + 0.3, z: h.z + (r3() - 0.5) * 2, vx: Math.cos(a) * sp, vy: 7 + r3() * 13, vz: Math.sin(a) * sp, s: 0.4 + r3() * 1.2, rx: r3() * 9 });
  }
  const dotTex = softDot();
  const DUST = 46;
  const dustMats: THREE.SpriteMaterial[] = [];
  const dust: THREE.Sprite[] = [];
  const dustData: Array<{ x: number; z: number; d: number; vy: number; s: number; tone: number }> = [];
  const r4 = rnd(5);
  for (let i = 0; i < DUST; i++) {
    const m = new THREE.SpriteMaterial({ map: dotTex, color: 0xb59a7e, transparent: true, depthWrite: false, opacity: 0 });
    dustMats.push(m);
    const s = new THREE.Sprite(m);
    s.visible = false;
    group.add(s);
    dust.push(s);
    const h = HOLES[i % HOLES.length];
    dustData.push({ x: h.x + (r4() - 0.5) * 4, z: h.z + (r4() - 0.5) * 4, d: r4() * 0.5, vy: 2 + r4() * 5, s: 6 + r4() * 10, tone: r4() });
  }
  const flash = new THREE.PointLight(0xffc27a, 0, 120, 1.5);
  flash.position.set(GM_POS.pile.x, FLOOR_Y + 4, GM_POS.pile.z);
  group.add(flash);
  const fireball = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffb35a, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending }));
  fireball.position.copy(flash.position);
  group.add(fireball);
  // debu bor kecil
  const drillDust: THREE.Sprite[] = [];
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xc9b49a, transparent: true, depthWrite: false, opacity: 0 }));
    group.add(s);
    drillDust.push(s);
  }
  // curah bijih ke hopper
  const POUR = 110;
  const pour = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.4, 0), M.ore, POUR);
  pour.frustumCulled = false;
  pour.castShadow = true;
  group.add(pour);
  const r5 = rnd(91);
  const pourData = Array.from({ length: POUR }, () => ({ t0: r5(), ox: (r5() - 0.5) * 3.4, s: 0.5 + r5() * 1.1, r: r5() * 6 }));

  /* ── animator utama (waktu film) ── */
  const e = new THREE.Euler();
  const hideAll = (im: THREE.InstancedMesh) => {
    im.count = 0;
  };
  const animate: FilmAnimator = (t) => {
    // drill rig
    if (t < GM_T.rigGone) {
      rig.root.position.set(GM_POS.rigDrill.x, mineGround(GM_POS.rigDrill.x, GM_POS.rigDrill.z), GM_POS.rigDrill.z);
      rig.root.rotation.y = -Math.PI / 2;
      const u = smooth(GM_T.drill0, GM_T.drill1, t);
      rig.head.position.y = 10.5 - u * 8.6;
      rig.rod.rotation.y = t * 9;
    } else {
      rig.root.position.set(-5, FLOOR_Y, -22);
      rig.root.rotation.y = 0.4;
      rig.head.position.y = 10.5;
    }
    const drilling = t > GM_T.drill0 && t < GM_T.drill1;
    drillDust.forEach((s, i) => {
      const ph = ((t * 0.9 + i / drillDust.length) % 1 + 1) % 1;
      s.visible = drilling;
      if (!drilling) return;
      const hx = GM_POS.rigDrill.x - 2.6;
      s.position.set(hx + Math.sin(i * 2.3) * ph * 2.2, FLOOR_Y + 0.4 + ph * 2.2, GM_POS.rigDrill.z + Math.cos(i * 1.7) * ph * 2.2);
      s.scale.setScalar(0.8 + ph * 2.8);
      (s.material as THREE.SpriteMaterial).opacity = 0.55 * (1 - ph);
    });
    // lubang: muncul bertahap (terakhir = lubang yang sedang dibor), hilang saat peledakan
    holeMeshes.forEach((h, i) => {
      h.visible = t < GM_T.blast && (i < HOLES.length - 1 || t > GM_T.drill1 - 0.3);
    });
    // muckpile & bongkah
    const lvl = pileLevel(t);
    pile.visible = lvl > 0.001;
    const swell = 0.8 + 0.3 * smooth(GM_T.blast, GM_T.blast + 1.1, t);
    pile.scale.set(PILE_R * swell, PILE_H * Math.max(0.001, lvl), PILE_R * swell * 0.92);
    if (lvl > 0.001) {
      boulders.count = boulderBase.length;
      boulderBase.forEach((b, i) => {
        const rr = Math.hypot(b.x, b.z) / (PILE_R * swell);
        const y = FLOOR_Y + PILE_H * lvl * Math.pow(Math.max(0, 1 - rr * rr), 0.85 * 0.5) * 0.92;
        pv.set(GM_POS.pile.x + b.x * swell, y, GM_POS.pile.z + b.z * swell * 0.92);
        e.set(b.r, b.r * 1.3, 0);
        q.setFromEuler(e);
        mtx.compose(pv, q, sv.setScalar(b.s * Math.min(1, lvl * 1.4)));
        boulders.setMatrixAt(i, mtx);
      });
      boulders.instanceMatrix.needsUpdate = true;
    } else hideAll(boulders);
    // pecahan batu terbang (balistik)
    const tb = t - GM_T.blast;
    if (tb > 0 && tb < 3.2) {
      frags.count = FR;
      fragData.forEach((f, i) => {
        const y = f.y + f.vy * tb - 4.9 * tb * tb;
        const land = y < FLOOR_Y + 0.2;
        pv.set(f.x + f.vx * tb, Math.max(FLOOR_Y + 0.2, y), f.z + f.vz * tb);
        e.set(f.rx + tb * 7, f.rx * 2 + tb * 5, 0);
        q.setFromEuler(e);
        mtx.compose(pv, q, sv.setScalar(land ? 0.0001 : f.s));
        frags.setMatrixAt(i, mtx);
      });
      frags.instanceMatrix.needsUpdate = true;
    } else hideAll(frags);
    // kilat + bola api singkat
    const fl = tb > 0 ? Math.exp(-tb * 9) : 0;
    flash.intensity = 4000 * fl;
    fireball.visible = tb > 0 && tb < 0.6;
    if (fireball.visible) {
      fireball.scale.setScalar(6 + tb * 40);
      (fireball.material as THREE.SpriteMaterial).opacity = 0.9 * (1 - tb / 0.6);
    }
    // debu ledakan: membubung & menyebar, memudar ±7 s
    dust.forEach((s, i) => {
      const dd = dustData[i];
      const td = tb - dd.d;
      const on = td > 0 && td < 9;
      s.visible = on;
      if (!on) return;
      const grow = 1 - Math.exp(-td * 1.2);
      s.position.set(dd.x + (dd.x - GM_POS.pile.x) * grow * 0.8 + td * 1.4, FLOOR_Y + 1 + dd.vy * grow * 2.4, dd.z + (dd.z - GM_POS.pile.z) * grow * 0.8);
      s.scale.setScalar(dd.s * (0.4 + grow * 1.6));
      const m = dustMats[i];
      m.opacity = 0.85 * Math.min(1, td * 4) * (1 - smooth(2.5, 9, td));
      m.color.setHex(dd.tone > 0.5 ? 0xb59a7e : 0x9d8670);
    });
    // excavator
    const ex = excPose(t);
    exc.root.position.set(ex.at.x, mineGround(ex.at.x, ex.at.z), ex.at.z);
    exc.root.rotation.y = t < 12 ? 2.2 : EXC_HEAD;
    exc.house.rotation.y = ex.pose.swing * D2R;
    exc.boom.rotation.x = -ex.pose.boom * D2R;
    exc.stick.rotation.x = -ex.pose.stick * D2R;
    exc.bucket.rotation.x = ex.pose.bucket * D2R; // backhoe: tekuk (+) = gigi ke arah mesin
    exc.bucketLoad.visible = ex.carrying;
    exc.updateCylinders();
    // truk
    const tp = truckPose(t);
    truck.root.position.set(tp.x, tp.y, tp.z);
    // ikut kemiringan jalan (pitch) — sampel depan/belakang
    const fx = Math.sin(tp.heading);
    const fz = Math.cos(tp.heading);
    const hf = mineGround(tp.x + fx * 2.5, tp.z + fz * 2.5);
    const hb = mineGround(tp.x - fx * 2.2, tp.z - fz * 2.2);
    truck.root.rotation.set(0, 0, 0);
    truck.root.rotation.y = tp.heading;
    truck.root.rotateX(-Math.atan2(hf - hb, 4.7));
    truck.root.position.y = (hf + hb) / 2;
    truck.wheels.forEach((w) => (w.spin.rotation.x = tp.wheel));
    truck.bed.rotation.x = -tp.tilt;
    truck.updateHoists();
    truck.load.visible = tp.fill > 0.01;
    truck.load.scale.set(1, Math.max(0.02, tp.fill), 1);
    truck.load.position.z = 3.0 - (1 - Math.min(1, tp.fill * 1.4)) * 0.6;
    // curah ke hopper
    const pt = t - (GM_T.dump0 + 0.5);
    const pourOn = pt > 0 && t < GM_T.dump1 + 0.6;
    if (pourOn) {
      pour.count = POUR;
      const span = GM_T.dump1 - GM_T.dump0;
      const tailX = tp.x - fx * 4.4;
      const tailZ = tp.z - fz * 4.4;
      pourData.forEach((p, i) => {
        const life = ((pt / 1.1 + p.t0) % 1 + 1) % 1;
        const alive = pt < span || life > (pt - span) / 0.6;
        const fall = life * 1.1;
        const out = 0.6 + fall * 2.2; // menjauh dari bak (ke arah belakang truk)
        pv.set(tailX + p.ox * fz - fx * out, tp.y + 2.4 - 4.9 * fall * fall, tailZ - p.ox * fx - fz * out);
        e.set(p.r + fall * 6, p.r, 0);
        q.setFromEuler(e);
        mtx.compose(pv, q, sv.setScalar(alive && pv.y > 2 ? p.s : 0.0001));
        pour.setMatrixAt(i, mtx);
      });
      pour.instanceMatrix.needsUpdate = true;
    } else hideAll(pour);
    // conveyor: bongkah bergerak (bijih hancur) menuju mill
    const len = conv.a.distanceTo(conv.b);
    conv.chunks.count = 70;
    for (let i = 0; i < 70; i++) {
      const s = ((i * (len / 70) + t * 2.6) % len) / len;
      pv.copy(conv.a).lerp(conv.b, s);
      pv.y += 0.32;
      e.set(i, i * 1.7, 0);
      q.setFromEuler(e);
      mtx.compose(pv, q, sv.setScalar(0.7 + ((i * 37) % 10) / 20));
      conv.chunks.setMatrixAt(i, mtx);
    }
    conv.chunks.instanceMatrix.needsUpdate = true;
    // mill berputar (SAG ±10 rpm), agitator CIL berputar
    plant.sag.rotation.x = t * 1.05;
    plant.ball.rotation.x = t * 1.5;
    plant.agitators.forEach((a, i) => (a.rotation.y = t * 1.3 + i));
  };
  filmAnimators.add(animate);
  animate(0);

  // langit 360° + kabut
  let skyTex: THREE.Texture | null = null;
  const setTheme = (scn: THREE.Scene, renderer: THREE.WebGLRenderer, _theme: SceneTheme) => {
    const bg = 0xebeff2;
    renderer.setClearColor(bg);
    if (!skyTex) {
      skyTex = new THREE.TextureLoader().load('/sky/sky_day_4k.jpg');
      skyTex.mapping = THREE.EquirectangularReflectionMapping;
      skyTex.colorSpace = THREE.SRGBColorSpace;
    }
    scn.background = skyTex;
    scn.backgroundRotation.set(0, 1.2, 0);
    scn.fog = new THREE.Fog(bg, 300, 1700);
  };

  const targetMarker = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 24), new THREE.MeshBasicMaterial({ color: 0xff5500 }));
  targetMarker.visible = false;
  group.add(targetMarker);

  const dispose = (scn: THREE.Scene) => {
    filmAnimators.delete(animate);
    if (skyTex) {
      if (scn.background === skyTex) scn.background = null;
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
    dotTex.dispose();
    sun.shadow.map?.dispose();
  };

  // alat animasi film hanya tampil saat film; di playtest diganti kendaraan yang bisa dikendarai
  const filmRigs: THREE.Object3D[] = [truck.root, exc.root, rig.root, holes];
  const setFilmMode = (on: boolean) => {
    for (const o of filmRigs) o.visible = on;
  };
  setFilmMode(false);

  return { group, walkables: [terrainMesh], hemi, sun, rim, targetMarker, setTheme, setFilmMode, dispose };
}
