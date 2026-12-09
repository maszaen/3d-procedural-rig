/**
 * vehicleModels.ts — Model alat berat bertekstur (prosedural, tanpa merek dagang).
 * Sumbu lokal: +z depan, +y atas, +x = KIRI kendaraan (kabin operator alat berat ada di kiri).
 *   • Haul truck kaku kelas 40 t  (panjang ±9.2 m, lebar ±4.6 m, tinggi kanopi ±4.3 m, ban ±1.8 m)
 *   • Pickup tambang 4×4 double cab (±5.3 × 1.9 × 1.9 m) — bendera buggy-whip, beacon, snorkel, bull bar
 *   • Excavator rantai kelas 70 t (rantai 5.7 m, gauge 2.9 m, boom 7 m, stick 3.4 m, bucket ±4.5 m³ + 4-bar linkage)
 */
import * as THREE from 'three';
import {
  paintTex, paintBump, steelTex, diamondPlate, diamondBump, tireTread, tireTreadBump, tireSide, rimTex,
  trackTex, trackBump, glassTex, rubberTex, hazardStripe, reflectTape, unitNumber, rockTex, texMat,
} from './textures';

/* ═══════════════════════ Material bersama ═══════════════════════ */
let MAT: ReturnType<typeof makeMats> | null = null;
function makeMats() {
  const pb = paintBump();
  return {
    yellow: texMat(paintTex(0xe8a81a, 0.75, 'y'), { rough: 0.5, metal: 0.25, bump: pb, bumpScale: 0.4 }),
    yellowClean: texMat(paintTex(0xeab021, 0.3, 'yc'), { rough: 0.45, metal: 0.25, bump: pb, bumpScale: 0.3 }),
    white: texMat(paintTex(0xeeeeea, 0.85, 'w'), { rough: 0.4, metal: 0.3, bump: pb, bumpScale: 0.3 }),
    black: texMat(paintTex(0x2d3136, 0.9, 'k'), { rough: 0.75, metal: 0.3 }),
    steel: texMat(steelTex(false), { rough: 0.42, metal: 0.58 }),
    steelDark: texMat(steelTex(true), { rough: 0.52, metal: 0.52 }),
    // Batang piston krom mengilap terang walau tanpa cubemap environment (tidak pernah tampak hitam legam)
    chrome: new THREE.MeshStandardMaterial({ color: 0xe6ecf2, emissive: 0x181c20, roughness: 0.2, metalness: 0.52 }),
    deck: texMat(diamondPlate(), { rough: 0.5, metal: 0.6, bump: diamondBump(), bumpScale: 1.5, repeat: [3, 3] }),
    glass: (() => {
      const g = texMat(glassTex(), { rough: 0.06, metal: 0.5 });
      g.transparent = true;
      g.opacity = 0.42;
      g.depthWrite = false;
      return g;
    })(),
    rubber: texMat(rubberTex(), { rough: 0.95, metal: 0 }),
    hazard: texMat(hazardStripe(), { rough: 0.5, metal: 0.2 }),
    reflect: texMat(reflectTape(), { rough: 0.3, metal: 0.1 }),
    ore: texMat(rockTex(), { rough: 1, metal: 0 }),
    headlight: new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xfff1cc, emissiveIntensity: 0.6, roughness: 0.2 }),
    taillight: new THREE.MeshStandardMaterial({ color: 0xb8141a, emissive: 0x7a0006, emissiveIntensity: 0.5, roughness: 0.3 }),
    beacon: new THREE.MeshStandardMaterial({ color: 0xffa31a, emissive: 0xff7a00, emissiveIntensity: 0.8, roughness: 0.3, transparent: true, opacity: 0.9 }),
    flag: new THREE.MeshStandardMaterial({ color: 0xff6a00, emissive: 0x401800, roughness: 0.8, side: THREE.DoubleSide }),
    grille: texMat(steelTex(true), { rough: 0.6, metal: 0.5, color: 0x777777 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: 0.9 }),
  };
}
export function vehicleMats() {
  MAT ??= makeMats();
  return MAT;
}
type Mats = ReturnType<typeof makeMats>;

function bx(m: THREE.Material | THREE.Material[], w: number, h: number, d: number, x: number, y: number, z: number, p: THREE.Object3D, rx = 0, ry = 0, rz = 0) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z);
  me.rotation.set(rx, ry, rz);
  me.castShadow = true;
  me.receiveShadow = true;
  p.add(me);
  return me;
}
function cy(m: THREE.Material | THREE.Material[], r: number, len: number, x: number, y: number, z: number, p: THREE.Object3D, axis: 'x' | 'y' | 'z' = 'y', seg = 16, r2 = r) {
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, len, seg), m);
  me.position.set(x, y, z);
  if (axis === 'x') me.rotation.z = Math.PI / 2;
  if (axis === 'z') me.rotation.x = Math.PI / 2;
  me.castShadow = true;
  me.receiveShadow = true;
  p.add(me);
  return me;
}
/** Pipa/tabung lurus dari a ke b (lokal parent). */
function tube(m: THREE.Material, r: number, a: THREE.Vector3, b: THREE.Vector3, p: THREE.Object3D, seg = 8) {
  const L = a.distanceTo(b);
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, seg), m);
  me.position.copy(a).add(b).multiplyScalar(0.5);
  me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  me.castShadow = true;
  p.add(me);
  return me;
}
/** Pipa melengkung halus melalui titik-titik kontrol 3D (untuk selang/pipa hidrolik). */
function curvedPipe(m: THREE.Material, r: number, pts: THREE.Vector3[], p: THREE.Object3D, tubularSeg = 20, radialSeg = 8) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const me = new THREE.Mesh(new THREE.TubeGeometry(curve, tubularSeg, r, radialSeg, false), m);
  me.castShadow = true;
  me.receiveShadow = true;
  p.add(me);
  return me;
}
/** Extrude profil samping (titik [z, y]) setebal `w` di sumbu x, terpusat. */
function profile(m: THREE.Material | THREE.Material[], pts: Array<[number, number]>, w: number, p: THREE.Object3D, bevel = 0.04) {
  const s = new THREE.Shape();
  pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 12 });
  g.translate(0, 0, -w / 2);
  g.rotateY(-Math.PI / 2); // shape-x → sumbu z lokal kendaraan
  // UV dunia: proyeksi samping (z,y) agar tekstur tidak meregang
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getZ(i) / 3, pos.getY(i) / 3);
  const me = new THREE.Mesh(g, m);
  me.castShadow = true;
  me.receiveShadow = true;
  p.add(me);
  return me;
}

/* ═══════════════════════ Roda ═══════════════════════ */
export interface WheelVis {
  /** grup kemudi (yaw) — posisi pusat roda */
  steer: THREE.Group;
  /** grup putar (sumbu x) */
  spin: THREE.Group;
}
function buildWheel(M: Mats, r: number, w: number, lugs: number, rimColor: number, rimR: number, mirror: boolean): WheelVis {
  const steer = new THREE.Group();
  const spin = new THREE.Group();
  steer.add(spin);
  const tread = texMat(tireTread(lugs), { rough: 0.95, metal: 0, bump: tireTreadBump(lugs), bumpScale: 3, repeat: [1, 1] });
  const side = texMat(tireSide(), { rough: 0.9, metal: 0 });
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 40, 1), [tread, side, side]);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  spin.add(tire);
  // bahu ban membulat
  for (const sx of [-1, 1]) {
    const tor = new THREE.Mesh(new THREE.TorusGeometry(r - w * 0.12, w * 0.14, 8, 40), M.rubber);
    tor.rotation.y = Math.PI / 2;
    tor.position.x = sx * (w / 2 - w * 0.1);
    spin.add(tor);
  }
  const rimM = texMat(rimTex(rimColor), { rough: 0.5, metal: 0.4 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(rimR, rimR, w * 0.9, 24), [M.steelDark, rimM, rimM]);
  rim.rotation.z = Math.PI / 2;
  rim.position.x = (mirror ? -1 : 1) * 0.04;
  spin.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.35, rimR * 0.42, w * 0.3, 12), M.steelDark);
  hub.rotation.z = Math.PI / 2;
  hub.position.x = (mirror ? -1 : 1) * (w * 0.5);
  spin.add(hub);
  return { steer, spin };
}

/* ═══════════════════════ Akses naik/turun (dipakai animator pengemudi) ═══════════════════════ */
export type V3 = [number, number, number];
/** Satu pose kunci naik/turun. Semua titik di ruang lokal `frame` kendaraan; kaki = titik PIJAKAN (permukaan). */
export interface BoardKey {
  t: number;
  pelvis: V3;
  /** arah hadap (konvensi heading: maju = (sin, cos)) relatif frame */
  yaw: number;
  /** condong badan ke depan (rad) */
  pitch?: number;
  /** tunduk kepala (rad, + menunduk) */
  head?: number;
  /** [kiri, kanan]; null = lengan tergantung natural */
  hands: [V3 | null, V3 | null];
  feet: [V3, V3];
  /** 0 tutup .. 1 terbuka penuh */
  door?: number;
  /** pose duduk: lutut diarahkan ke depan */
  sit?: boolean;
}
export interface VehicleAccess {
  frame: THREE.Object3D;
  door: THREE.Object3D;
  /** sudut buka pintu (rad, tanda sesuai arah engsel) */
  doorOpen: number;
  /** jalur naik (tanah → tangga/pijakan → buka pintu → masuk → duduk → tutup pintu) */
  board: BoardKey[];
  /** jalur turun khusus maju (buka pintu dari dalam → keluar menghadap luar → tutup pintu → jalan/turun tangga menghadap depan) */
  exit: BoardKey[];
  /** setir (roda) atau null; tangan di setir mengikuti sudut kemudi */
  wheel: { pivot: THREE.Object3D; center: V3; r: number } | null;
  /** joystick excavator [kiri, kanan] (pivot condong menurut input) */
  sticks: [THREE.Object3D, THREE.Object3D] | null;
}
const STAND = 0.95; // tinggi panggul berdiri di atas pijakan

/** Sepasang kaki berdiri sejajar [kiri, kanan] sesuai yaw tanpa pernah menyilang.
 *  Konvensi WorldPose: maju = (sin yaw, 0, cos yaw), kiri [0] = (+cos yaw, 0, -sin yaw), kanan [1] = (-cos yaw, 0, +sin yaw). */
function standFeet(cx: number, y: number, cz: number, yaw: number, half = 0.11): [V3, V3] {
  const lx = Math.cos(yaw) * half;
  const lz = -Math.sin(yaw) * half;
  return [
    [cx + lx, y, cz + lz],
    [cx - lx, y, cz - lz],
  ];
}

/** Langkah berjalan maju di permukaan datar (kaki bergantian, tangan natural, tanpa menyilang). */
function walkKeys(t0: number, from: [number, number], to: [number, number], y: number, yaw: number, stride = 0.56, dt = 0.27): BoardKey[] {
  const keys: BoardKey[] = [];
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const L = Math.hypot(dx, dz);
  const n = Math.max(1, Math.ceil(L / stride));
  const lx = Math.cos(yaw) * 0.11;
  const lz = -Math.sin(yaw) * 0.11;
  let fl: V3 = [from[0] + lx, y, from[1] + lz];
  let fr: V3 = [from[0] - lx, y, from[1] - lz];
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const cx = from[0] + dx * u;
    const cz = from[1] + dz * u;
    if (i % 2) fl = [cx + lx, y, cz + lz];
    else fr = [cx - lx, y, cz - lz];
    if (i === n) {
      fl = [cx + lx, y, cz + lz];
      fr = [cx - lx, y, cz - lz];
    }
    keys.push({ t: t0 + i * dt, pelvis: [cx, y + STAND - 0.03, cz], yaw, pitch: 0.04, hands: [null, null], feet: [fl, fr] });
  }
  return keys;
}

/* ═══════════════════════ Haul truck tambang (kelas 40 t, rigid frame) ═══════════════════════ */
export interface HaulTruckModel {
  root: THREE.Group;
  body: THREE.Group;
  bed: THREE.Group;
  load: THREE.Mesh;
  wheels: WheelVis[]; // FL, FR, RL(ganda), RR(ganda)
  hoists: Array<{ barrel: THREE.Mesh; rod: THREE.Mesh; a: THREE.Vector3; bLocal: THREE.Vector3 }>;
  beacon: THREE.Mesh;
  access: VehicleAccess;
  updateHoists(): void;
}
/** Dimensi kelas 40 t: ban 18.00R33 (Ø ±1.78 m), jarak sumbu 4.0 m, lebar ±4.4 m, tinggi kanopi ±4.25 m. */
export const HAUL = {
  wheelR: 0.89,
  front: { x: 1.5, z: 2.15 },
  rear: { x: 1.57, z: -1.85 },
  deckY: 2.3, // ruang bebas ±2 m di bawah kanopi (4.3 m)
  bedPivot: new THREE.Vector3(0, 1.72, -3.0),
};
export function buildHaulTruck(unit = 'HT 07'): HaulTruckModel {
  const M = vehicleMats();
  const root = new THREE.Group();
  root.name = `HaulTruck_${unit.replace(/\s+/g, '')}`;
  const body = new THREE.Group();
  root.add(body);
  const D = HAUL.deckY;
  // ── rangka utama (dua rel kotak) + cross member + gardan belakang
  for (const sx of [-0.55, 0.55]) bx(M.black, 0.3, 0.55, 7.4, sx, 1.25, 0.25, body);
  for (const z of [-2.8, -0.6, 1.2, 3.2]) bx(M.black, 1.4, 0.28, 0.3, 0, 1.25, z, body);
  bx(M.black, 2.3, 0.55, 0.65, 0, HAUL.wheelR, HAUL.rear.z, body);
  cy(M.black, 0.38, 0.7, 0, HAUL.wheelR, HAUL.rear.z, body, 'x', 16);
  // suspensi depan (strut) & lengan
  for (const sx of [-1, 1]) {
    cy(M.chrome, 0.11, 0.9, sx * 1.05, 1.45, HAUL.front.z, body, 'y', 10);
    cy(M.yellowClean, 0.17, 0.55, sx * 1.05, 1.95, HAUL.front.z, body, 'y', 12);
    bx(M.black, 0.6, 0.25, 0.4, sx * 1.25, HAUL.wheelR, HAUL.front.z, body);
  }
  // ── modul depan: radiator besar + kap, gril, bumper
  bx(M.yellow, 2.3, 1.05, 1.0, 0, 1.72, 3.55, body); // rumah radiator
  bx(M.grille, 2.0, 0.92, 0.06, 0, 1.72, 4.08, body);
  for (let i = 0; i < 7; i++) bx(M.steelDark, 1.98, 0.04, 0.1, 0, 1.33 + i * 0.13, 4.12, body);
  bx(M.yellow, 2.0, 0.8, 1.6, 0, 1.8, 2.3, body); // kap mesin (di bawah dek)
  bx(M.hazard, 3.4, 0.38, 0.3, 0, 1.08, 4.18, body); // bumper bergaris
  bx(M.black, 3.4, 0.2, 0.6, 0, 0.82, 4.02, body);
  for (const sx of [-1.35, -1.05, 1.05, 1.35]) bx(M.headlight, 0.26, 0.2, 0.05, sx, 1.3, 4.34, body);
  // ── dek atas (diamond plate) selebar truk, di atas radiator & roda depan
  bx(M.deck, 4.4, 0.1, 2.2, 0, D - 0.05, 3.0, body);
  bx(M.yellow, 4.4, 0.22, 0.1, 0, D - 0.16, 4.1, body); // lis depan dek
  bx(M.yellow, 4.4, 0.22, 0.1, 0, D - 0.16, 1.9, body);
  // spakbor depan: lengkung tipis di atas ban (bukan blok)
  for (const sx of [-1, 1]) {
    const band: Array<[number, number]> = [];
    for (let i = 0; i <= 14; i++) {
      const a = 0.25 + (i / 14) * (Math.PI - 0.5);
      band.push([HAUL.front.z + Math.cos(a) * 1.08, HAUL.wheelR + Math.sin(a) * 1.08]);
    }
    for (let i = 14; i >= 0; i--) {
      const a = 0.25 + (i / 14) * (Math.PI - 0.5);
      band.push([HAUL.front.z + Math.cos(a) * 1.0, HAUL.wheelR + Math.sin(a) * 1.0]);
    }
    profile(M.yellow, band, 0.8, body, 0.02).position.x = sx * HAUL.front.x;
  }
  // pagar dek: kanan & depan (sisi kiri tertutup kabin)
  const rail = (a: V3, b: V3, r = 0.03) => tube(M.yellowClean, r, new THREE.Vector3(...a), new THREE.Vector3(...b), body);
  rail([-2.15, D + 1.0, 4.05], [-0.2, D + 1.0, 4.05]);
  rail([-2.15, D + 0.5, 4.05], [-0.2, D + 0.5, 4.05], 0.025);
  rail([-2.15, D + 1.0, 4.05], [-2.15, D + 1.0, 1.95]);
  rail([-2.15, D + 0.5, 4.05], [-2.15, D + 0.5, 1.95], 0.025);
  for (const p of [[-2.15, 4.05], [-2.15, 3.0], [-2.15, 1.95], [-1.15, 4.05], [-0.2, 4.05]] as const) rail([p[0], D, p[1]], [p[0], D + 1.0, p[1]]);
  // ── tangga diagonal di depan radiator: naik dari kanan-bawah ke kiri-atas
  const treads: V3[] = [];
  for (let i = 0; i < 6; i++) treads.push([-1.78 + i * 0.4, 0.52 + i * 0.3, 4.42]);
  const landing: V3 = [0.62, D, 4.42];
  for (const t of treads) bx(M.deck, 0.3, 0.05, 0.5, t[0], t[1] - 0.025, t[2], body);
  bx(M.deck, 0.85, 0.08, 0.55, landing[0], D - 0.04, 4.42, body);
  for (const zz of [4.15, 4.69]) {
    const a = new THREE.Vector3(-1.95, 0.38, zz);
    const b = new THREE.Vector3(0.3, D - 0.08, zz);
    tube(M.yellowClean, 0.045, a, b, body); // stringer
    tube(M.yellowClean, 0.03, a.clone().add(new THREE.Vector3(0, 1.0, 0)), b.clone().add(new THREE.Vector3(0, 1.0, 0)), body); // pegangan
    tube(M.yellowClean, 0.03, a, a.clone().add(new THREE.Vector3(0, 1.0, 0)), body);
  }
  tube(M.yellowClean, 0.03, new THREE.Vector3(0.3, D + 0.9, 4.69), new THREE.Vector3(1.05, D + 0.9, 4.69), body);
  tube(M.yellowClean, 0.03, new THREE.Vector3(1.05, D, 4.69), new THREE.Vector3(1.05, D + 0.9, 4.69), body);
  // ── sisi kanan dek: pembersih udara & knalpot
  for (const z of [3.5, 2.6]) {
    cy(M.steelDark, 0.3, 1.0, -1.45, D + 0.5, z, body, 'y', 16);
    cy(M.black, 0.34, 0.1, -1.45, D + 1.03, z, body, 'y', 16);
  }
  cy(M.steelDark, 0.12, 1.3, -0.75, D + 0.65, 2.15, body, 'y', 10);
  // ── kabin (kiri dek) + pintu sisi kanan kabin (engsel belakang, buka ke luar)
  const cab = new THREE.Group();
  cab.position.set(1.3, D, 2.95); // pusat lantai kabin
  body.add(cab);
  const CW = 1.5;
  const CD = 1.65;
  const CH = 1.7; // tinggi dalam kabin (atap 4.0 m, kanopi 4.3 m)
  bx(M.yellow, CW, 0.12, CD, 0, 0.06, 0, cab); // lantai
  bx(M.yellow, CW, 0.12, CD + 0.06, 0, CH, 0, cab); // atap
  for (const [px, pz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) bx(M.yellow, 0.08, CH, 0.08, (px * CW) / 2, CH / 2, (pz * CD) / 2, cab);
  bx(M.yellow, CW, 0.45, 0.06, 0, 0.3, CD / 2, cab); // dasbor depan bawah
  bx(M.glass, CW - 0.1, CH - 0.55, 0.03, 0, 0.45 + (CH - 0.55) / 2, CD / 2, cab); // kaca depan
  bx(M.glass, 0.03, CH - 0.55, CD - 0.1, CW / 2, 0.5 + (CH - 0.55) / 2, 0, cab); // kaca kiri
  bx(M.yellow, 0.05, 0.42, CD - 0.1, CW / 2, 0.3, 0, cab);
  bx(M.glass, CW - 0.1, 0.6, 0.03, 0, CH - 0.45, -CD / 2, cab); // kaca belakang
  bx(M.yellow, CW, 0.65, 0.05, 0, 0.38, -CD / 2, cab);
  // interior: kursi, setir, dasbor, pedal
  bx(M.seat, 0.5, 0.12, 0.5, 0, 0.47, -0.25, cab);
  bx(M.seat, 0.5, 0.7, 0.12, 0, 0.88, -0.52, cab, -0.12);
  bx(M.black, 0.4, 0.42, 0.35, 0, 0.22, -0.25, cab); // dudukan suspensi kursi
  bx(M.black, CW - 0.1, 0.35, 0.35, 0, 0.62, 0.62, cab); // panel dasbor
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(0, 0.98, 0.35);
  wheelPivot.rotation.x = -0.55; // condong ke pengemudi
  cab.add(wheelPivot);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), M.black);
  wheelPivot.add(sw);
  bx(M.black, 0.36, 0.04, 0.03, 0, 0, 0, wheelPivot);
  tube(M.black, 0.035, new THREE.Vector3(0, 0.98, 0.35), new THREE.Vector3(0, 0.72, 0.58), cab);
  for (const sx of [0.12, -0.12]) bx(M.steelDark, 0.1, 0.03, 0.16, sx, 0.15, 0.48, cab, -0.4);
  // pintu (sisi kanan kabin = x −CW/2), engsel di tepi belakang, buka ke −x
  const door = new THREE.Group();
  door.position.set(-CW / 2, 0, -0.62);
  cab.add(door);
  bx(M.yellow, 0.06, 0.55, 1.0, 0, 0.36, 0.5, door);
  bx(M.glass, 0.03, CH - 0.6, 0.86, 0, 0.98, 0.5, door);
  bx(M.yellow, 0.06, 0.08, 1.0, 0, CH - 0.06, 0.5, door);
  bx(M.chrome, 0.05, 0.04, 0.14, -0.04, 0.72, 0.88, door); // gagang luar
  bx(M.chrome, 0.04, 0.04, 0.12, 0.04, 0.72, 0.82, door); // gagang dalam
  // cermin & beacon & antena
  tube(M.black, 0.03, new THREE.Vector3(CW / 2, 1.1, 0.7), new THREE.Vector3(CW / 2 + 0.75, 1.25, 1.1), cab);
  bx(M.black, 0.08, 0.5, 0.32, CW / 2 + 0.78, 1.25, 1.1, cab);
  const beacon = cy(M.beacon, 0.12, 0.2, 0.35, CH + 0.16, -0.5, cab, 'y', 12);
  // tangki bahan bakar (kanan) & hidrolik (kiri) di antara roda
  profile(M.yellow, [[-0.9, 1.0], [0.8, 1.0], [0.8, 1.85], [-0.9, 1.85]], 0.75, body).position.x = -1.4;
  profile(M.black, [[-0.8, 1.05], [0.7, 1.05], [0.7, 1.8], [-0.8, 1.8]], 0.65, body).position.x = 1.35;
  // tutup lumpur belakang
  for (const sx of [-1, 1]) bx(M.rubber, 1.4, 0.55, 0.04, sx * 1.55, 0.7, -2.95, body);
  // ── roda: depan tunggal, belakang ganda
  const wheels: WheelVis[] = [];
  const addWheel = (x: number, z: number, dual: boolean) => {
    const w = buildWheel(M, HAUL.wheelR, 0.62, 24, 0xd9a520, 0.55, x < 0);
    w.steer.position.set(x, HAUL.wheelR, z);
    if (dual) {
      const w2 = buildWheel(M, HAUL.wheelR, 0.62, 24, 0xd9a520, 0.55, x < 0);
      w2.steer.position.set(Math.sign(x) * 0.66, 0, 0);
      w.spin.add(w2.steer);
    }
    root.add(w.steer);
    wheels.push(w);
  };
  addWheel(HAUL.front.x, HAUL.front.z, false);
  addWheel(-HAUL.front.x, HAUL.front.z, false);
  addWheel(HAUL.rear.x - 0.33, HAUL.rear.z, true);
  addWheel(-HAUL.rear.x + 0.33, HAUL.rear.z, true);
  // ── bak tambang (pivot di belakang gandar belakang)
  const bed = new THREE.Group();
  bed.position.copy(HAUL.bedPivot);
  body.add(bed);
  const BW = 4.2;
  const floorP: Array<[number, number]> = [[-1.45, 0.95], [-1.3, 1.05], [0.1, 0.32], [5.0, 0.5], [5.0, 0.3], [0.05, 0.12], [-1.45, 0.78]];
  profile(M.yellow, floorP, BW - 0.1, bed, 0.03);
  const sideTop = (z: number) => 1.75 + ((z + 1.4) * (2.42 - 1.75)) / 6.4;
  for (const sx of [-1, 1]) {
    const lower = profile(M.yellow, [[-1.42, 0.9], [-1.25, 1.45], [5.0, 1.45], [5.0, 0.42], [0.1, 0.28]], 0.12, bed, 0.02);
    lower.position.x = sx * (BW / 2);
    const upper = new THREE.Group();
    upper.position.set(sx * (BW / 2), 1.42, 0);
    upper.rotation.z = sx * -0.12;
    bed.add(upper);
    profile(M.yellow, [[-1.25, 0], [5.0, 0], [5.0, sideTop(5) - 1.42], [-1.3, sideTop(-1.3) - 1.42]], 0.12, upper, 0.02);
    const top = new THREE.Group();
    top.position.set(sx * (BW / 2 + 0.17), 0, 0);
    bed.add(top);
    tube(M.yellowClean, 0.11, new THREE.Vector3(0, sideTop(-1.3) + 0.02, -1.3), new THREE.Vector3(0, sideTop(5) + 0.02, 5.0), top, 8);
    for (let i = 0; i < 6; i++) {
      const z = -0.7 + i * 1.08;
      bx(M.yellowClean, 0.14, sideTop(z) - 0.5, 0.16, sx * (BW / 2 + 0.08), (sideTop(z) + 0.5) / 2, z, bed);
    }
    bx(M.yellowClean, 0.16, 0.18, 6.3, sx * (BW / 2 + 0.08), 1.42, 1.8, bed);
    bx(M.reflect, 0.02, 0.12, 2.2, sx * (BW / 2 + 0.25), 1.1, 0.2, bed);
  }
  bx(M.yellow, BW + 0.4, 2.1, 0.16, 0, 1.45, 5.05, bed);
  for (let i = 0; i < 5; i++) bx(M.yellowClean, 0.16, 1.9, 0.18, -1.6 + i * 0.8, 1.45, 5.18, bed);
  const canopyY = 4.3 - HAUL.bedPivot.y;
  profile(M.yellow, [[5.0, canopyY - 0.05], [7.3, canopyY - 0.05], [7.4, canopyY + 0.1], [5.0, canopyY + 0.12]], BW + 0.5, bed, 0.02);
  for (let i = 0; i < 7; i++) bx(M.yellowClean, BW + 0.5, 0.12, 0.12, 0, canopyY - 0.11, 5.2 + i * 0.35, bed);
  bx(M.yellow, BW + 0.4, canopyY - 2.4, 0.14, 0, (canopyY + 2.4) / 2, 5.05, bed);
  for (const sx of [-0.55, 0.55]) bx(M.black, 0.26, 0.3, 5.8, sx, -0.02, 2.1, bed);
  for (let i = 0; i < 5; i++) bx(M.black, 3.4, 0.22, 0.18, 0, 0.0, 0.5 + i * 1.1, bed);
  cy(M.steelDark, 0.16, 1.5, 0, 0, 0, bed, 'x', 12);
  bx(M.reflect, 3.9, 0.12, 0.02, 0, 0.9, -1.47, bed, -0.4);
  const num = texMat(unitNumber(unit), { rough: 0.5, metal: 0.2 });
  for (const sx of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), num);
    plate.position.set(sx * (BW / 2 + 0.17), 0.95, 2.0);
    plate.rotation.y = (sx * Math.PI) / 2;
    bed.add(plate);
  }
  const lg = new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const lp = lg.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i);
    const y = lp.getY(i);
    const z = lp.getZ(i);
    const k = 1 + Math.sin(x * 23.1 + z * 11.7) * Math.cos(z * 17.3) * 0.12;
    lp.setXYZ(i, x * 2.0, y * 1.7 * k, z * 2.9);
  }
  lg.computeVertexNormals();
  const load = new THREE.Mesh(lg, M.ore);
  load.position.set(0, 0.45, 1.95);
  load.castShadow = true;
  bed.add(load);
  // ── silinder hoist (rangka → bawah depan bak)
  const hoists: HaulTruckModel['hoists'] = [];
  for (const sx of [-0.85, 0.85]) {
    const barrel = cy(M.yellowClean, 0.17, 1, 0, 0, 0, body, 'y', 12);
    const rod = cy(M.chrome, 0.1, 1, 0, 0, 0, body, 'y', 10);
    hoists.push({ barrel, rod, a: new THREE.Vector3(sx, 1.15, 0.4), bLocal: new THREE.Vector3(sx, -0.1, 3.9) });
  }
  const tmpB = new THREE.Vector3();
  const tmpD = new THREE.Vector3();
  const updateHoists = () => {
    for (const h of hoists) {
      tmpB.copy(h.bLocal).applyEuler(bed.rotation).add(bed.position);
      const L = h.a.distanceTo(tmpB);
      tmpD.subVectors(tmpB, h.a).normalize();
      const bl = Math.min(L, 1.3);
      h.barrel.scale.set(1, bl, 1);
      h.barrel.position.copy(h.a).addScaledVector(tmpD, bl / 2);
      h.barrel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tmpD);
      const rl = Math.max(0.05, L - bl + 0.2);
      h.rod.scale.set(1, rl, 1);
      h.rod.position.copy(tmpB).addScaledVector(tmpD, -rl / 2);
      h.rod.quaternion.copy(h.barrel.quaternion);
    }
  };
  updateHoists();

  // ── JALUR NAIK (DIPERCEPAT, kaki tidak menyilang): tanah → tangga cepat → jalan dek → buka pintu → duduk → tutup pintu
  const yawUp = Math.PI / 2; // menghadap +x (kiri = -z [4.31/4.15], kanan = +z [4.53/4.69])
  const railAt = (x: number, z: number): V3 => {
    const u = Math.max(0, Math.min(1, (x + 1.95) / 2.25));
    return [x, 1.4 + u * (D + 0.9 - 1.4), z];
  };
  const hinge = { x: 1.3 - CW / 2, z: 2.95 - 0.62 };
  const handleOut = (open: number): V3 => {
    const a = -1.45 * open;
    const lx = -0.04;
    const lz = 0.88;
    return [hinge.x + lx * Math.cos(a) + lz * Math.sin(a), D + 0.72, hinge.z - lx * Math.sin(a) + lz * Math.cos(a)];
  };
  const handleIn = (open: number): V3 => {
    const a = -1.45 * open;
    const lx = 0.04;
    const lz = 0.82;
    return [hinge.x + lx * Math.cos(a) + lz * Math.sin(a), D + 0.72, hinge.z - lx * Math.sin(a) + lz * Math.cos(a)];
  };
  const seatP: V3 = [1.3, D + 0.65, 2.68];
  const feetDrive: [V3, V3] = [[1.42, D + 0.12, 3.35], [1.18, D + 0.12, 3.35]];
  const wc: V3 = [1.3, D + 0.98, 3.3];
  const wheelHands: [V3, V3] = [
    [wc[0] + 0.17, wc[1] + 0.06, wc[2] - 0.03],
    [wc[0] - 0.17, wc[1] + 0.06, wc[2] - 0.03],
  ];

  const board: BoardKey[] = [];
  const start: V3 = [-2.25, 0, 4.42];
  board.push({ t: 0, pelvis: [start[0], STAND - 0.03, start[2]], yaw: yawUp, hands: [null, null], feet: standFeet(start[0], 0, start[2], yawUp), door: 0 });
  board.push({
    t: 0.24,
    pelvis: [start[0] + 0.06, STAND - 0.05, start[2]],
    yaw: yawUp,
    pitch: 0.14,
    hands: [railAt(-1.6, 4.15), railAt(-1.6, 4.69)],
    feet: standFeet(start[0], 0, start[2], yawUp),
  });
  let fl: V3 = [start[0], 0, 4.31];
  let fr: V3 = [start[0], 0, 4.53];
  let t = 0.24;
  for (let i = 0; i < treads.length; i++) {
    t += 0.28; // naik tangga sigap (±2× lebih cepat dari 0.55 s)
    const tr = treads[i];
    if (i % 2 === 0) fl = [tr[0], tr[1], 4.31];
    else fr = [tr[0], tr[1], 4.53];
    const hi = Math.max(fl[1], fr[1]);
    const px = (fl[0] + fr[0]) / 2 + 0.06;
    board.push({
      t,
      pelvis: [px, hi + STAND - 0.12, 4.42],
      yaw: yawUp,
      pitch: 0.2,
      head: 0.12,
      hands: [railAt(px + 0.36, 4.15), railAt(px + 0.36, 4.69)],
      feet: [fl, fr],
    });
  }
  t += 0.28;
  fl = [landing[0] - 0.04, D, 4.31];
  board.push({
    t,
    pelvis: [landing[0] - 0.08, D + STAND - 0.08, 4.42],
    yaw: yawUp,
    pitch: 0.1,
    hands: [railAt(0.3, 4.15), [0.9, D + 0.9, 4.69]],
    feet: [fl, fr],
  });
  t += 0.25;
  fr = [landing[0] + 0.04, D, 4.53];
  board.push({ t, pelvis: [landing[0], D + STAND - 0.03, 4.42], yaw: yawUp, hands: [null, [1.0, D + 0.9, 4.69]], feet: [fl, fr] });
  // berbalik & berjalan maju sigap di dek menuju pintu kabin
  t += 0.24;
  board.push({ t, pelvis: [0.54, D + STAND - 0.03, 4.24], yaw: Math.PI * 0.92, hands: [null, null], feet: standFeet(0.54, D, 4.24, Math.PI * 0.92) });
  board.push(...walkKeys(t, [0.42, 4.0], [0.02, 3.0], D, Math.PI, 0.56, 0.26));
  t = board[board.length - 1].t + 0.22;
  board.push({ t, pelvis: [0.0, D + STAND - 0.03, 2.95], yaw: yawUp, hands: [null, null], feet: standFeet(0.0, D, 2.95, yawUp) });
  // buka pintu dari luar dengan tangan kanan
  for (const [dt, o] of [[0.24, 0], [0.22, 0.4], [0.22, 0.8], [0.18, 1]] as const) {
    t += dt;
    const px = -0.05 - o * 0.18;
    const yw = yawUp + o * 0.35;
    board.push({
      t,
      pelvis: [px, D + STAND - 0.04, 2.95],
      yaw: yw,
      pitch: 0.06,
      hands: [null, handleOut(o)],
      feet: standFeet(px, D, 2.95, yw),
      door: o,
    });
  }
  // melangkah masuk kabin & duduk
  t += 0.32;
  board.push({
    t,
    pelvis: [0.3, D + STAND - 0.08, 2.9],
    yaw: yawUp,
    pitch: 0.15,
    head: 0.1,
    hands: [[0.58, D + 1.3, 3.72], null],
    feet: [[0.8, D + 0.12, 2.82], [-0.08, D, 3.04]],
    door: 1,
  });
  t += 0.32;
  board.push({
    t,
    pelvis: [0.88, D + 0.12 + STAND - 0.1, 2.85],
    yaw: Math.PI / 4,
    pitch: 0.1,
    hands: [[0.92, D + 1.28, 3.68], null],
    feet: standFeet(0.88, D + 0.12, 2.88, Math.PI / 4),
    door: 1,
  });
  t += 0.36;
  board.push({ t, pelvis: [1.25, D + 0.82, 2.74], yaw: 0, pitch: 0.22, hands: [[1.58, D + 0.9, 2.62], null], feet: feetDrive, door: 1, sit: true });
  t += 0.28;
  board.push({ t, pelvis: seatP, yaw: 0, pitch: 0.05, hands: [null, null], feet: feetDrive, door: 1, sit: true });
  // tarik pintu tertutup dengan tangan kanan
  t += 0.26;
  board.push({ t, pelvis: seatP, yaw: -0.25, pitch: 0.1, hands: [null, handleIn(0.55)], feet: feetDrive, door: 0.55, sit: true });
  t += 0.24;
  board.push({ t, pelvis: seatP, yaw: 0, hands: [null, handleIn(0)], feet: feetDrive, door: 0, sit: true });
  t += 0.22;
  board.push({ t, pelvis: seatP, yaw: 0, hands: wheelHands, feet: feetDrive, door: 0, sit: true });

  // ── JALUR TURUN KHUSUS (MAJU NATURAL — BUKAN REVERSE!):
  //    duduk → dorong buka pintu dari dalam → putar badan keluar (-x) → melangkah maju keluar kabin →
  //    balik tutup pintu dari luar → jalan MAJU (+z) ke kepala tangga → turun tangga MENGHADAP DEPAN (-x) pegang 2 rail
  const yawDown = -Math.PI / 2; // menghadap -x (arah turun tangga: kiri [0] = +z [4.53/4.69], kanan [1] = -z [4.31/4.15])
  const exit: BoardKey[] = [];
  let te = 0;
  exit.push({ t: te, pelvis: seatP, yaw: 0, hands: wheelHands, feet: feetDrive, door: 0, sit: true });
  // 1) Tangan kanan meraih gagang dalam & mendorong pintu terbuka ke luar
  for (const [dt, o] of [[0.2, 0.05], [0.22, 0.45], [0.22, 0.85], [0.18, 1]] as const) {
    te += dt;
    exit.push({
      t: te,
      pelvis: [seatP[0] - o * 0.06, seatP[1], seatP[2] + o * 0.04],
      yaw: -o * 0.32,
      pitch: 0.08,
      hands: [null, handleIn(o)],
      feet: feetDrive,
      door: o,
      sit: true,
    });
  }
  // 2) Putar badan menghadap pintu keluar (-x), berdiri & melangkah MAJU keluar kabin ke dek
  te += 0.3;
  exit.push({
    t: te,
    pelvis: [0.95, D + 0.12 + STAND - 0.12, 2.86],
    yaw: -Math.PI * 0.42,
    pitch: 0.14,
    hands: [null, [0.58, D + 1.28, 3.68]],
    feet: [[0.92, D + 0.12, 2.98], [0.68, D + 0.12, 2.78]],
    door: 1,
  });
  te += 0.32;
  exit.push({
    t: te,
    pelvis: [0.38, D + STAND - 0.06, 2.95],
    yaw: yawDown,
    pitch: 0.1,
    hands: [null, [0.56, D + 1.25, 3.68]],
    feet: [[0.58, D + 0.12, 3.05], [0.05, D, 2.85]],
    door: 1,
  });
  te += 0.28;
  exit.push({
    t: te,
    pelvis: [-0.12, D + STAND - 0.03, 2.98],
    yaw: yawDown,
    hands: [null, null],
    feet: standFeet(-0.12, D, 2.98, yawDown),
    door: 1,
  });
  // 3) Putar menghadap pintu & dorong pintu tertutup rapat dari luar
  te += 0.24;
  exit.push({
    t: te,
    pelvis: [-0.22, D + STAND - 0.04, 2.92],
    yaw: Math.PI * 0.62,
    pitch: 0.08,
    hands: [null, handleOut(0.95)],
    feet: standFeet(-0.22, D, 2.92, Math.PI * 0.62),
    door: 0.95,
  });
  te += 0.24;
  exit.push({
    t: te,
    pelvis: [-0.14, D + STAND - 0.04, 2.98],
    yaw: Math.PI * 0.52,
    pitch: 0.1,
    hands: [null, handleOut(0.4)],
    feet: standFeet(-0.14, D, 2.98, Math.PI * 0.52),
    door: 0.4,
  });
  te += 0.22;
  exit.push({
    t: te,
    pelvis: [-0.04, D + STAND - 0.03, 3.04],
    yaw: yawUp,
    pitch: 0.05,
    hands: [null, handleOut(0)],
    feet: standFeet(-0.04, D, 3.04, yawUp),
    door: 0,
  });
  // 4) Berbalik menghadap depan truk (+z) & berjalan MAJU melintasi dek menuju bordes tangga
  const yawToLanding = 0.34; // menghadap maju-kiri dari (0.0, 3.1) ke (0.52, 4.35)
  te += 0.22;
  exit.push({
    t: te,
    pelvis: [0.04, D + STAND - 0.03, 3.16],
    yaw: yawToLanding,
    hands: [null, null],
    feet: standFeet(0.04, D, 3.16, yawToLanding),
    door: 0,
  });
  exit.push(...walkKeys(te, [0.06, 3.2], [0.54, 4.34], D, yawToLanding, 0.56, 0.26));
  te = exit[exit.length - 1].t + 0.24;
  // 5) Putar menghadap arah turun tangga (-x, yawDown) di bordes atas & pegang kedua handrail
  exit.push({
    t: te,
    pelvis: [landing[0] - 0.05, D + STAND - 0.04, 4.42],
    yaw: yawDown,
    pitch: 0.1,
    head: 0.2,
    hands: [[0.55, D + 0.9, 4.69], railAt(0.3, 4.15)],
    feet: standFeet(landing[0] - 0.05, D, 4.42, yawDown),
  });
  let efl: V3 = [landing[0] - 0.05, D, 4.53]; // kiri = +z saat menghadap -x
  let efr: V3 = [landing[0] - 0.05, D, 4.31]; // kanan = -z saat menghadap -x
  for (let i = treads.length - 1; i >= 0; i--) {
    te += 0.27;
    const tr = treads[i];
    if ((treads.length - 1 - i) % 2 === 0) efl = [tr[0], tr[1], 4.53];
    else efr = [tr[0], tr[1], 4.31];
    const lo = Math.min(efl[1], efr[1]);
    const px = (efl[0] + efr[0]) / 2 - 0.04;
    const hx = Math.max(-1.85, px - 0.22);
    exit.push({
      t: te,
      pelvis: [px, lo + STAND - 0.04, 4.42],
      yaw: yawDown,
      pitch: 0.12,
      head: 0.22,
      hands: [railAt(hx, 4.69), railAt(hx, 4.15)],
      feet: [efl, efr],
    });
  }
  // 6) Melangkah turun ke tanah menghadap depan (-x, menjauhi tangga)
  te += 0.28;
  efr = [-2.18, 0, 4.31];
  exit.push({
    t: te,
    pelvis: [-2.05, STAND - 0.05, 4.42],
    yaw: yawDown,
    pitch: 0.08,
    head: 0.1,
    hands: [railAt(-1.9, 4.69), railAt(-1.9, 4.15)],
    feet: [efl, efr],
  });
  te += 0.26;
  const endOut: V3 = [-2.35, 0, 4.42];
  exit.push({
    t: te,
    pelvis: [endOut[0], STAND - 0.03, endOut[2]],
    yaw: yawDown,
    hands: [null, null],
    feet: standFeet(endOut[0], 0, endOut[2], yawDown),
    door: 0,
  });

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return {
    root,
    body,
    bed,
    load,
    wheels,
    hoists,
    beacon,
    updateHoists,
    access: { frame: body, door, doorOpen: -1.45, board, exit, wheel: { pivot: wheelPivot, center: wc, r: 0.2 }, sticks: null },
  };
}

/* ═══════════════════════ Pickup tambang 4×4 (setir kanan / RHD) ═══════════════════════ */
export interface PickupModel {
  root: THREE.Group;
  body: THREE.Group;
  wheels: WheelVis[];
  flag: THREE.Mesh;
  beacon: THREE.Mesh;
  access: VehicleAccess;
}
export const PICKUP = { wheelR: 0.39, front: { x: 0.8, z: 1.55 }, rear: { x: 0.8, z: -1.53 } };
export function buildPickup(unit = 'LV 12'): PickupModel {
  const M = vehicleMats();
  const root = new THREE.Group();
  root.name = `MinePickup_${unit.replace(/\s+/g, '')}`;
  const body = new THREE.Group();
  root.add(body);
  const W = 1.82;
  const arch = (zc: number, r: number): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      pts.push([zc + Math.cos(a) * r, 0.42 + Math.sin(a) * r]);
    }
    return pts;
  };
  const outline: Array<[number, number]> = [
    [-2.62, 0.5], [-2.62, 0.7], [-1.0, 0.7], [-1.0, 1.12], [1.05, 1.12], [2.3, 1.02], [2.62, 0.95], [2.7, 0.6], [2.55, 0.42],
    ...arch(PICKUP.front.z, 0.5), [0.1, 0.42], ...arch(PICKUP.rear.z, 0.5), [-2.45, 0.42],
  ];
  profile(M.white, outline, W, body, 0.05);
  bx(M.deck, W - 0.1, 0.04, 1.58, 0, 0.72, -1.8, body);
  for (const sx of [-1, 1]) {
    bx(M.white, 0.07, 0.42, 1.62, sx * (W / 2), 0.9, -1.8, body);
    bx(M.black, 0.1, 0.04, 1.64, sx * (W / 2), 1.12, -1.8, body);
  }
  bx(M.white, W, 0.42, 0.06, 0, 0.9, -2.6, body);
  bx(M.black, W, 0.04, 0.1, 0, 1.12, -2.6, body);
  const roofY = 1.8;
  bx(M.white, W - 0.1, 0.06, 1.3, 0, roofY, -0.3, body);
  for (const sx of [-1, 1]) {
    tube(M.white, 0.045, new THREE.Vector3(sx * 0.86, 1.12, 1.05), new THREE.Vector3(sx * 0.84, roofY, 0.38), body);
    tube(M.white, 0.04, new THREE.Vector3(sx * 0.87, 1.12, 0.28), new THREE.Vector3(sx * 0.86, roofY, 0.25), body);
    tube(M.white, 0.06, new THREE.Vector3(sx * 0.87, 1.12, -0.97), new THREE.Vector3(sx * 0.86, roofY, -0.95), body);
  }
  bx(M.white, W - 0.1, 0.36, 0.05, 0, 0.95, -0.99, body);
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.24, 0.86), M.glass);
  ws.position.set(0, 1.46, 0.73);
  ws.rotation.x = -0.79;
  body.add(ws);
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, 0.55), M.glass);
  rw.position.set(0, 1.46, -0.99);
  rw.rotation.y = Math.PI;
  body.add(rw);
  bx(M.black, W - 0.2, 0.04, 1.9, 0, 0.42, 0.05, body);
  bx(M.black, W - 0.15, 0.28, 0.32, 0, 0.98, 0.93, body);
  for (const sx of [-0.42, 0.42]) {
    bx(M.seat, 0.48, 0.12, 0.48, sx, 0.62, 0.11, body);
    bx(M.seat, 0.48, 0.62, 0.1, sx, 0.98, -0.15, body, -0.15);
  }
  bx(M.seat, W - 0.3, 0.12, 0.42, 0, 0.62, -0.7, body);
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(-0.42, 1.06, 0.69);
  wheelPivot.rotation.x = -0.45;
  body.add(wheelPivot);
  wheelPivot.add(new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 8, 24), M.black));
  bx(M.black, 0.34, 0.035, 0.03, 0, 0, 0, wheelPivot);
  tube(M.black, 0.03, new THREE.Vector3(-0.42, 1.06, 0.69), new THREE.Vector3(-0.42, 0.95, 0.88), body);
  const doorPanel = (parent: THREE.Object3D, len: number) => {
    const sh: Array<[number, number]> = [[0, 0.45], [-len, 0.45], [-len, 1.12], [0, 1.12]];
    const pn = profile(M.white, sh, 0.06, parent, 0.01);
    const gl = new THREE.Shape();
    gl.moveTo(0, 0);
    gl.lineTo(-len + 0.04, 0);
    gl.lineTo(-len + 0.04, 0.55);
    gl.lineTo(-0.5, 0.55);
    gl.closePath();
    const g = new THREE.Mesh(new THREE.ShapeGeometry(gl), M.glass);
    g.rotation.y = -Math.PI / 2;
    g.position.set(0, 1.14, 0);
    g.material = (M.glass as THREE.MeshStandardMaterial).clone();
    (g.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    parent.add(g);
    return pn;
  };
  const door = new THREE.Group();
  door.position.set(-W / 2, 0, 0.99);
  body.add(door);
  doorPanel(door, 0.68);
  bx(M.steelDark, 0.04, 0.04, 0.16, -0.04, 1.0, -0.56, door);
  bx(M.black, 0.22, 0.15, 0.06, -0.12, 1.24, -0.04, door);
  for (const [sx, z0, len] of [[1, 0.99, 0.68], [1, 0.29, 0.85], [-1, 0.29, 0.85]] as const) {
    const g = new THREE.Group();
    g.position.set((sx * W) / 2, 0, z0);
    body.add(g);
    doorPanel(g, len);
  }
  bx(M.black, 0.22, 0.15, 0.06, W / 2 + 0.12, 1.24, 0.95, body);
  for (const sx of [-1, 1]) {
    bx(M.reflect, 0.01, 0.07, 3.2, sx * (W / 2 + 0.035), 0.62, -0.2, body);
    const n = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.28), texMat(unitNumber(unit, 0xeeeeea), { rough: 0.5 }));
    n.position.set(sx * (W / 2 + 0.04), 0.8, -1.6);
    n.rotation.y = (sx * Math.PI) / 2;
    body.add(n);
    bx(M.steelDark, 0.16, 0.05, 1.7, sx * (W / 2 + 0.06), 0.38, 0.15, body);
  }
  bx(M.black, 1.2, 0.08, 0.22, 0, roofY + 0.07, 0.1, body);
  const beacon = cy(M.beacon, 0.09, 0.14, 0.35, roofY + 0.16, 0.1, body, 'y', 12);
  cy(M.beacon, 0.09, 0.14, -0.35, roofY + 0.16, 0.1, body, 'y', 12);
  bx(M.grille, 1.1, 0.28, 0.05, 0, 0.82, 2.66, body);
  for (const sx of [-0.68, 0.68]) bx(M.headlight, 0.32, 0.16, 0.05, sx, 0.88, 2.62, body);
  const bb = (a: V3, b: V3) => tube(M.black, 0.04, new THREE.Vector3(...a), new THREE.Vector3(...b), body);
  bb([-0.85, 0.45, 2.85], [0.85, 0.45, 2.85]);
  bb([-0.85, 0.45, 2.85], [-0.7, 1.0, 2.78]);
  bb([0.85, 0.45, 2.85], [0.7, 1.0, 2.78]);
  bb([-0.7, 1.0, 2.78], [0.7, 1.0, 2.78]);
  tube(M.black, 0.05, new THREE.Vector3(W / 2 + 0.06, 1.0, 1.9), new THREE.Vector3(W / 2 + 0.06, 1.78, 1.0), body);
  for (const sx of [-0.82, 0.82]) bx(M.taillight, 0.12, 0.32, 0.04, sx, 0.88, -2.64, body);
  tube(M.rubber, 0.012, new THREE.Vector3(0.85, 1.06, -2.55), new THREE.Vector3(0.85, 4.1, -2.55), body, 6);
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.28), M.flag);
  fg.position.set(0.85, 3.95, -2.76);
  fg.rotation.y = Math.PI / 2;
  body.add(fg);
  const wheels: WheelVis[] = [];
  for (const [x, z] of [[PICKUP.front.x, PICKUP.front.z], [-PICKUP.front.x, PICKUP.front.z], [PICKUP.rear.x, PICKUP.rear.z], [-PICKUP.rear.x, PICKUP.rear.z]] as const) {
    const w = buildWheel(M, PICKUP.wheelR, 0.27, 18, 0x9aa1a6, 0.22, x < 0);
    w.steer.position.set(x, PICKUP.wheelR, z);
    root.add(w.steer);
    wheels.push(w);
  }

  // ── JALUR NAIK PICKUP (DIPERCEPAT): berdiri samping pintu kanan → tarik buka → masuk duduk → tutup pintu
  const hx = -W / 2;
  const hz = 0.99;
  const handleOut = (o: number): V3 => {
    const a = 1.15 * o;
    const lx = -0.04;
    const lz = -0.56;
    return [hx + lx * Math.cos(a) + lz * Math.sin(a), 1.0, hz - lx * Math.sin(a) + lz * Math.cos(a)];
  };
  const handleIn = (o: number): V3 => {
    const a = 1.15 * o;
    const lx = 0.04;
    const lz = -0.5;
    return [hx + lx * Math.cos(a) + lz * Math.sin(a), 0.96, hz - lx * Math.sin(a) + lz * Math.cos(a)];
  };
  const yIn = Math.PI / 2; // menghadap +x (ke arah mobil)
  const seat: V3 = [-0.42, 0.72, 0.13];
  const feetD: [V3, V3] = [[-0.3, 0.44, 0.78], [-0.54, 0.44, 0.78]];
  const wc: V3 = [-0.42, 1.06, 0.69];
  const wheelHands: [V3, V3] = [
    [wc[0] + 0.16, wc[1] + 0.05, wc[2] - 0.03],
    [wc[0] - 0.16, wc[1] + 0.05, wc[2] - 0.03],
  ];

  const board: BoardKey[] = [];
  let t = 0;
  board.push({ t, pelvis: [-1.55, STAND - 0.03, 0.03], yaw: yIn, hands: [null, null], feet: standFeet(-1.55, 0, 0.03, yIn), door: 0 });
  for (const [dt, o] of [[0.24, 0], [0.2, 0.45], [0.2, 0.85], [0.16, 1]] as const) {
    t += dt;
    board.push({
      t,
      pelvis: [-1.5 - o * 0.08, STAND - 0.04, 0.03 + o * 0.05],
      yaw: yIn + o * 0.35,
      pitch: 0.06,
      hands: [handleOut(o), null],
      feet: standFeet(-1.52, 0, 0.04, yIn),
      door: o,
    });
  }
  t += 0.32;
  board.push({
    t,
    pelvis: [-1.18, STAND - 0.22, 0.13],
    yaw: Math.PI * 0.18,
    pitch: 0.28,
    head: 0.24,
    hands: [[-0.88, 1.48, 0.46], null],
    feet: [[-0.75, 0.44, 0.53], [-1.42, 0, 0.08]],
    door: 1,
  });
  t += 0.36;
  board.push({
    t,
    pelvis: [-0.74, 0.76, 0.13],
    yaw: 0.2,
    pitch: 0.26,
    head: 0.18,
    hands: [[-0.86, 1.42, 0.5], null],
    feet: [[-0.52, 0.44, 0.65], [-1.25, 0, 0.22]],
    door: 1,
    sit: true,
  });
  t += 0.32;
  board.push({ t, pelvis: seat, yaw: 0, pitch: 0.05, hands: [null, null], feet: feetD, door: 1, sit: true });
  t += 0.26;
  board.push({ t, pelvis: seat, yaw: -0.28, pitch: 0.12, hands: [null, handleIn(0.55)], feet: feetD, door: 0.55, sit: true });
  t += 0.24;
  board.push({ t, pelvis: seat, yaw: 0, hands: [null, handleIn(0)], feet: feetD, door: 0, sit: true });
  t += 0.22;
  board.push({ t, pelvis: seat, yaw: 0, hands: wheelHands, feet: feetD, door: 0, sit: true });

  // ── JALUR TURUN KHUSUS PICKUP (MAJU NATURAL — BUKAN REVERSE!):
  //    duduk → dorong buka pintu kanan dari dalam → putar panggul menghadap luar (-x) → kaki kanan turun & berdiri keluar →
  //    putar badan dorong pintu tertutup dari luar → berdiri siap menghadap luar (-x)
  const yOut = -Math.PI / 2;
  const exit: BoardKey[] = [];
  let te = 0;
  exit.push({ t: te, pelvis: seat, yaw: 0, hands: wheelHands, feet: feetD, door: 0, sit: true });
  for (const [dt, o] of [[0.18, 0.08], [0.2, 0.5], [0.2, 0.9], [0.16, 1]] as const) {
    te += dt;
    exit.push({
      t: te,
      pelvis: [seat[0] - o * 0.06, seat[1], seat[2]],
      yaw: -o * 0.38,
      pitch: 0.08,
      hands: [null, handleIn(o)],
      feet: feetD,
      door: o,
      sit: true,
    });
  }
  // Putar duduk di jok menghadap pintu luar (-x), kaki kanan menapak tanah terlebih dahulu
  te += 0.3;
  exit.push({
    t: te,
    pelvis: [-0.74, 0.76, 0.12],
    yaw: -Math.PI * 0.42,
    pitch: 0.26,
    head: 0.2,
    hands: [[wc[0] + 0.05, wc[1] + 0.06, wc[2]], [-0.88, 1.38, 0.52]],
    feet: [[-0.55, 0.44, 0.58], [-1.32, 0, 0.12]],
    door: 1,
    sit: true,
  });
  // Berdiri & melangkah MAJU keluar kabin menghadap luar (-x)
  te += 0.34;
  exit.push({
    t: te,
    pelvis: [-1.46, STAND - 0.04, 0.06],
    yaw: yOut,
    pitch: 0.06,
    hands: [null, null],
    feet: [[-1.36, 0, 0.18], [-1.52, 0, -0.04]],
    door: 1,
  });
  // Putar kanan sedikit ke arah pintu depan (+z/+x) & dorong pintu tertutup rapat dengan tangan kanan
  te += 0.24;
  exit.push({
    t: te,
    pelvis: [-1.56, STAND - 0.04, 0.06],
    yaw: -0.35,
    pitch: 0.08,
    hands: [null, handleOut(0.85)],
    feet: standFeet(-1.56, 0, 0.06, -0.35),
    door: 0.85,
  });
  te += 0.24;
  exit.push({
    t: te,
    pelvis: [-1.54, STAND - 0.03, 0.08],
    yaw: 0.35,
    pitch: 0.08,
    hands: [null, handleOut(0.32)],
    feet: standFeet(-1.54, 0, 0.08, 0.35),
    door: 0.32,
  });
  te += 0.22;
  exit.push({
    t: te,
    pelvis: [-1.52, STAND - 0.03, 0.08],
    yaw: 0.65,
    hands: [null, handleOut(0)],
    feet: standFeet(-1.52, 0, 0.08, 0.65),
    door: 0,
  });
  // Kembali menghadap luar-depan (-x) siap berjalan menjauh
  te += 0.24;
  exit.push({
    t: te,
    pelvis: [-1.62, STAND - 0.03, 0.1],
    yaw: -1.15,
    hands: [null, null],
    feet: standFeet(-1.62, 0, 0.1, -1.15),
    door: 0,
  });

  return {
    root,
    body,
    wheels,
    flag: fg,
    beacon,
    access: { frame: body, door, doorOpen: 1.15, board, exit, wheel: { pivot: wheelPivot, center: wc, r: 0.19 }, sticks: null },
  };
}

/* ═══════════════════════ Excavator backhoe (kelas 70 t) ═══════════════════════ */
export interface ExcavatorModel {
  root: THREE.Group;
  under: THREE.Group;
  house: THREE.Group;
  boom: THREE.Group;
  stick: THREE.Group;
  bucket: THREE.Group;
  bucketLoad: THREE.Mesh;
  tracks: Array<{ mat: THREE.MeshStandardMaterial; len: number; spinners: THREE.Object3D[] }>;
  beacon: THREE.Mesh;
  access: VehicleAccess;
  updateCylinders(): void;
  bucketTip(out: THREE.Vector3): THREE.Vector3;
}
export const EXC = {
  gauge: 2.9,
  trackLen: 5.7,
  trackH: 1.2,
  shoeW: 0.75,
  housePivotY: 1.42,
  // Kaki boom tepat di kanal tengah mainframe [−0.40 .. +0.50] sehingga bebas 100% dari kabin kiri maupun tangki kanan
  boomPivot: new THREE.Vector3(0.02, 0.98, 1.45),
  boomL: 7.0,
  stickL: 3.4,
};
/** Titik lokal bucket backhoe asli: 5 gigi pahat menghadap -Z (ke arah mesin) & pusat massa mangkuk bucket. */
export const BUCKET_TIP = new THREE.Vector3(0, -1.12, -0.68);
export const BUCKET_COM = new THREE.Vector3(0, -0.55, 0.32);
/** Rantai berbentuk stadion (dua setengah lingkaran + lurus), UV u sepanjang keliling. */
function trackLoop(len: number, r: number, w: number): { geo: THREE.BufferGeometry; perim: number } {
  const half = len / 2 - r;
  const pts: Array<[number, number, number, number]> = [];
  const N = 64;
  const perim = 4 * half + 2 * Math.PI * r;
  for (let i = 0; i <= N; i++) {
    const s = (i / N) * perim;
    let z: number;
    let y: number;
    let nz: number;
    let ny: number;
    if (s < 2 * half) {
      z = half - s;
      y = -r;
      nz = 0;
      ny = -1;
    } else if (s < 2 * half + Math.PI * r) {
      const a = -Math.PI / 2 - (s - 2 * half) / r;
      z = -half + Math.cos(a) * r;
      y = Math.sin(a) * r;
      nz = Math.cos(a);
      ny = Math.sin(a);
    } else if (s < 4 * half + Math.PI * r) {
      z = -half + (s - 2 * half - Math.PI * r);
      y = r;
      nz = 0;
      ny = 1;
    } else {
      const a = Math.PI / 2 - (s - 4 * half - Math.PI * r) / r;
      z = half + Math.cos(a) * r;
      y = Math.sin(a) * r;
      nz = Math.cos(a);
      ny = Math.sin(a);
    }
    pts.push([z, y, nz, ny]);
  }
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  pts.forEach(([z, y, nz, ny], i) => {
    const u = (i / N) * perim;
    for (const sx of [-1, 1]) {
      pos.push((sx * w) / 2, y, z);
      nor.push(0, ny, nz);
      uv.push(u, sx < 0 ? 0 : 1);
    }
    if (i < N) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return { geo, perim };
}

/** Buat batang link mekanis berpahatan (dua ujung membulat berlubang pin + badan mengecil halus di tengah). */
function buildRoundedLinkShape(len: number, rEnd: number, halfMid: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const seg = 10;
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI / 2 + (i / seg) * Math.PI;
    pts.push([Math.cos(a) * rEnd, Math.sin(a) * rEnd]);
  }
  pts.push([len * 0.25, -halfMid], [len * 0.75, -halfMid]);
  for (let i = 0; i <= seg; i++) {
    const a = -Math.PI / 2 + (i / seg) * Math.PI;
    pts.push([len + Math.cos(a) * rEnd, Math.sin(a) * rEnd]);
  }
  pts.push([len * 0.75, halfMid], [len * 0.25, halfMid]);
  return pts;
}

export function buildExcavator(unit = 'EX 03'): ExcavatorModel {
  const M = vehicleMats();
  const root = new THREE.Group();
  root.name = `Excavator_${unit.replace(/\s+/g, '')}`;
  const under = new THREE.Group();
  root.add(under);
  const R = EXC.trackH / 2;
  const tracks: ExcavatorModel['tracks'] = [];
  const shoePitch = 0.24;
  for (const sx of [1, -1]) {
    const tg = new THREE.Group();
    tg.position.set((sx * EXC.gauge) / 2, R, 0);
    under.add(tg);
    const { geo, perim } = trackLoop(EXC.trackLen, R, EXC.shoeW);
    const tmap = trackTex(8).clone();
    tmap.needsUpdate = true;
    tmap.repeat.set(1 / (shoePitch * 8), 1);
    const tb = trackBump(8).clone();
    tb.needsUpdate = true;
    tb.repeat.copy(tmap.repeat);
    const mat = new THREE.MeshStandardMaterial({ map: tmap, bumpMap: tb, bumpScale: 3, roughness: 0.85, metalness: 0.4, side: THREE.DoubleSide });
    const belt = new THREE.Mesh(geo, mat);
    belt.castShadow = true;
    belt.receiveShadow = true;
    tg.add(belt);
    profile(M.yellow, [[-2.35, -0.32], [2.35, -0.32], [2.55, 0.05], [2.3, 0.38], [-2.3, 0.38], [-2.55, 0.05]], 0.5, tg, 0.04);
    const spinners: THREE.Object3D[] = [];
    const spr = new THREE.Group();
    spr.position.set(0, 0, -(EXC.trackLen / 2 - R));
    tg.add(spr);
    cy(M.steelDark, R * 0.86, 0.5, 0, 0, 0, spr, 'x', 20);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      bx(M.steelDark, 0.2, 0.16, 0.16, 0, Math.sin(a) * R * 0.92, Math.cos(a) * R * 0.92, spr, a);
    }
    cy(M.yellow, 0.28, 0.6, sx * 0.05, 0, 0, spr, 'x', 14);
    spinners.push(spr);
    const idl = new THREE.Group();
    idl.position.set(0, 0, EXC.trackLen / 2 - R);
    tg.add(idl);
    cy(M.steelDark, R * 0.85, 0.42, 0, 0, 0, idl, 'x', 22);
    bx(M.steel, 0.44, 0.1, R * 1.5, 0, 0, 0, idl);
    spinners.push(idl);
    for (let i = 0; i < 7; i++) {
      const rg = new THREE.Group();
      rg.position.set(0, -R + 0.2, -1.8 + i * 0.6);
      tg.add(rg);
      cy(M.steelDark, 0.15, 0.55, 0, 0, 0, rg, 'x', 12);
      spinners.push(rg);
    }
    for (const z of [-0.9, 0.9]) {
      const rg = new THREE.Group();
      rg.position.set(0, R - 0.12, z);
      tg.add(rg);
      cy(M.steelDark, 0.1, 0.4, 0, 0, 0, rg, 'x', 10);
      spinners.push(rg);
    }
    tracks.push({ mat, len: perim, spinners });
  }
  // pijakan naik menyatu dengan rangka rantai kiri (depan kabin)
  bx(M.deck, 0.36, 0.05, 0.52, EXC.gauge / 2 + 0.52, 0.62, 0.7, under);
  tube(M.steelDark, 0.032, new THREE.Vector3(EXC.gauge / 2 + 0.22, 0.52, 0.47), new THREE.Vector3(EXC.gauge / 2 + 0.66, 0.6, 0.47), under);
  tube(M.steelDark, 0.032, new THREE.Vector3(EXC.gauge / 2 + 0.22, 0.52, 0.93), new THREE.Vector3(EXC.gauge / 2 + 0.66, 0.6, 0.93), under);
  bx(M.black, 2.4, 0.55, 2.6, 0, 0.95, 0, under);
  cy(M.steelDark, 1.25, 0.2, 0, 1.3, 0, under, 'y', 32);

  // ── house
  const house = new THREE.Group();
  house.position.y = EXC.housePivotY;
  root.add(house);
  bx(M.black, 3.3, 0.25, 4.8, 0, 0.12, -0.45, house);
  profile(M.yellow, [[-2.6, 0.25], [0.15, 0.25], [0.15, 1.45], [-2.2, 1.45], [-2.6, 1.15]], 3.2, house, 0.05);
  const cw = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 1.1, 32, 1, false, Math.PI / 2, Math.PI), M.yellow);
  cw.scale.set(1, 1, 0.45);
  cw.position.set(0, 0.75, -2.62);
  cw.castShadow = true;
  house.add(cw);
  const cwStripe = new THREE.Mesh(new THREE.CylinderGeometry(1.66, 1.66, 0.22, 32, 1, true, Math.PI / 2, Math.PI), M.hazard);
  cwStripe.scale.set(1, 1, 0.45);
  cwStripe.position.set(0, 0.45, -2.62);
  house.add(cwStripe);
  for (const sx of [1, -1]) for (let i = 0; i < 6; i++) bx(M.grille, 0.02, 0.06, 1.6, sx * 1.62, 0.55 + i * 0.13, -1.3, house);
  bx(M.yellowClean, 1.9, 0.1, 1.9, -0.35, 1.5, -1.35, house);
  tube(M.steelDark, 0.09, new THREE.Vector3(-0.9, 1.5, -1.7), new THREE.Vector3(-0.9, 2.25, -1.7), house);
  for (const x of [-1.55, 0.6]) {
    tube(M.yellowClean, 0.03, new THREE.Vector3(x, 1.45, -2.2), new THREE.Vector3(x, 2.05, -2.2), house);
    tube(M.yellowClean, 0.03, new THREE.Vector3(x, 1.45, -0.2), new THREE.Vector3(x, 2.05, -0.2), house);
    tube(M.yellowClean, 0.03, new THREE.Vector3(x, 1.45 + 0.6, -2.2), new THREE.Vector3(x, 2.05, -0.2), house);
  }
  bx(M.yellow, 1.2, 1.0, 1.4, -1.0, 0.75, 1.05, house);
  bx(M.deck, 1.25, 0.04, 1.45, -1.0, 1.27, 1.05, house);

  // ── Menara A-Frame Kaki Boom & Dudukan Clevis Depan di Mainframe (kanal tengah x = 0.02, bebas 100% dari kabin!)
  const bpX = EXC.boomPivot.x;
  const bpY = EXC.boomPivot.y;
  const bpZ = EXC.boomPivot.z;
  for (const sx of [-1, 1]) {
    const towerCheek = profile(
      M.yellow,
      [
        [0.1, 0.22],
        [1.92, 0.22],
        [1.96, 0.56],
        [bpZ + 0.24, bpY + 0.24],
        [bpZ - 0.26, bpY + 0.28],
      ],
      0.06,
      house,
      0.012
    );
    towerCheek.position.x = bpX + sx * 0.36;
  }
  // Pelat pengaku melintang menara boom & telinga trunnion silinder boom di hidung mainframe (z = 1.78, y = 0.42)
  bx(M.steelDark, 0.68, 0.22, 0.85, bpX, 0.34, 1.42, house);
  for (const cxOff of [-0.22, 0.22]) {
    for (const ear of [-0.075, 0.075]) {
      const earMesh = profile(M.yellow, [[1.55, 0.24], [1.92, 0.28], [1.92, 0.56], [1.58, 0.58]], 0.028, house, 0.005);
      earMesh.position.x = bpX + cxOff + ear;
    }
  }
  cy(M.steelDark, 0.075, 0.74, bpX, 0.42, 1.78, house, 'x', 14);

  // ── kabin kiri-depan (rangka + kaca, interior terlihat) + FOPS
  const cab = new THREE.Group();
  cab.position.set(1.05, 0.25, 1.05);
  house.add(cab);
  const CW = 1.1;
  const CD = 1.8;
  const CH = 1.75;
  bx(M.yellow, CW, 0.08, CD, 0, 0.04, 0, cab);
  bx(M.yellow, CW + 0.04, 0.1, CD + 0.04, 0, CH, 0, cab);
  for (const [px, pz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) bx(M.yellow, 0.07, CH, 0.07, (px * CW) / 2, CH / 2, (pz * CD) / 2, cab);
  bx(M.glass, CW - 0.08, CH - 0.25, 0.03, 0, CH / 2 + 0.05, CD / 2, cab, -0.05);
  bx(M.glass, 0.03, CH - 0.7, CD - 0.08, -CW / 2, CH / 2 + 0.25, 0, cab);
  bx(M.yellow, 0.04, 0.55, CD - 0.08, -CW / 2, 0.3, 0, cab);
  bx(M.yellow, CW, CH - 0.2, 0.05, 0, CH / 2, -CD / 2, cab);
  bx(M.seat, 0.5, 0.12, 0.5, 0, 0.5, -0.25, cab);
  bx(M.seat, 0.5, 0.75, 0.12, 0, 0.92, -0.53, cab, -0.12);
  bx(M.black, 0.36, 0.42, 0.4, 0, 0.22, -0.25, cab);
  // konsol joystick kiri & kanan + tuas jalan di depan
  const sticks: THREE.Object3D[] = [];
  for (const sx of [1, -1]) {
    bx(M.black, 0.18, 0.5, 0.55, sx * 0.36, 0.38, -0.15, cab);
    const piv = new THREE.Group();
    piv.position.set(sx * 0.36, 0.66, 0.02);
    cab.add(piv);
    cy(M.black, 0.018, 0.16, 0, 0.08, 0, piv, 'y', 8);
    cy(M.black, 0.03, 0.08, 0, 0.18, 0, piv, 'y', 10);
    sticks.push(piv);
  }
  for (const sx of [0.1, -0.1]) {
    cy(M.black, 0.015, 0.4, sx, 0.35, 0.55, cab, 'y', 8).rotation.x = 0.35;
    bx(M.steelDark, 0.12, 0.03, 0.2, sx, 0.08, 0.58, cab, -0.4);
  }
  bx(M.black, 0.5, 0.3, 0.15, 0, 0.35, 0.82, cab);
  // pintu kabin (sisi kiri luar x +CW/2), engsel depan, buka ke luar (+x)
  const door = new THREE.Group();
  door.position.set(CW / 2, 0, CD / 2 - 0.05);
  cab.add(door);
  bx(M.yellow, 0.05, 0.6, 0.9, 0.02, 0.35, -0.45, door);
  bx(M.glass, 0.03, CH - 0.75, 0.8, 0.02, 1.15, -0.45, door);
  bx(M.yellow, 0.05, 0.08, 0.9, 0.02, CH - 0.06, -0.45, door);
  bx(M.chrome, 0.05, 0.04, 0.14, 0.06, 0.85, -0.8, door);
  bx(M.chrome, 0.04, 0.04, 0.12, -0.02, 0.85, -0.76, door);
  tube(M.yellowClean, 0.025, new THREE.Vector3(CW / 2 + 0.06, 0.4, -CD / 2 + 0.05), new THREE.Vector3(CW / 2 + 0.06, 1.5, -CD / 2 + 0.05), cab);
  for (let i = 0; i < 4; i++) bx(M.black, CW + 0.05, 0.05, 0.06, 0, CH + 0.1, -0.75 + i * 0.5, cab);
  for (const sx of [-0.55, 0.55]) bx(M.black, 0.06, 0.05, CD, sx, CH + 0.1, 0, cab);
  const beacon = cy(M.beacon, 0.1, 0.16, -0.3, CH + 0.2, -0.5, cab, 'y', 12);
  bx(M.headlight, 0.18, 0.14, 0.08, 0.3, CH + 0.05, 0.9, cab);
  const num = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), texMat(unitNumber(unit), { rough: 0.5 }));
  num.position.set(0, 0.95, -3.37);
  num.rotation.y = Math.PI;
  house.add(num);

  // ═══════════════════════ LENGAN EXCAVATOR PAHATAN PRESISI (GOOSENECK BOOM + STICK + 4-BAR LINKAGE + ROCK BUCKET) ═══════════════════════
  // 1) GOOSENECK BOOM (box-section melengkung halus, lebar 0.58 m + bevel → luar 0.65 m, clevis garpu di ujung hidung)
  const boom = new THREE.Group();
  boom.position.copy(EXC.boomPivot);
  house.add(boom);
  const boomTopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.3, -0.24),
    new THREE.Vector3(0, 0.56, 1.05),
    new THREE.Vector3(0, 0.98, 2.55),
    new THREE.Vector3(0, 1.02, 3.35),
    new THREE.Vector3(0, 0.72, 4.75),
    new THREE.Vector3(0, 0.28, 6.2),
    new THREE.Vector3(0, 0.14, 6.68),
  ]);
  const boomBotCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.18, 6.68),
    new THREE.Vector3(0, -0.2, 6.05),
    new THREE.Vector3(0, 0.06, 4.55),
    new THREE.Vector3(0, 0.28, 3.25),
    new THREE.Vector3(0, 0.1, 1.95),
    new THREE.Vector3(0, -0.18, 0.75),
    new THREE.Vector3(0, -0.3, -0.18),
  ]);
  const boomPts: Array<[number, number]> = [];
  for (const v of boomTopCurve.getPoints(20)) boomPts.push([v.z, v.y]);
  for (const v of boomBotCurve.getPoints(20)) boomPts.push([v.z, v.y]);
  profile(M.yellow, boomPts, 0.58, boom, 0.035);

  // Bos pangkal boom + poros pin baja utama (lebar 0.88 m > menara 0.78 m sehingga nol z-fighting)
  cy(M.yellowClean, 0.28, 0.66, 0, 0, 0, boom, 'x', 20);
  cy(M.steelDark, 0.17, 0.88, 0, 0, 0, boom, 'x', 18);
  for (const sx of [-0.45, 0.45]) cy(M.steel, 0.21, 0.03, sx, 0, 0, boom, 'x', 16);

  // Garpu Clevis Hidung Boom (memeluk pangkal stick lebar 0.48 m dari sisi luar x = ±0.295 → NOL z-fighting!)
  for (const sx of [-0.295, 0.295]) {
    const fork = profile(
      M.yellow,
      [
        [6.42, 0.18],
        [EXC.boomL + 0.22, 0.12],
        [EXC.boomL + 0.26, -0.1],
        [EXC.boomL + 0.18, -0.32],
        [6.42, -0.22],
      ],
      0.08,
      boom,
      0.015
    );
    fork.position.x = sx;
    cy(M.yellowClean, 0.22, 0.1, sx, -0.1, EXC.boomL, boom, 'x', 18);
  }
  cy(M.steelDark, 0.135, 0.76, 0, -0.1, EXC.boomL, boom, 'x', 18);
  for (const sx of [-0.39, 0.39]) cy(M.steel, 0.165, 0.025, sx, -0.1, EXC.boomL, boom, 'x', 16);

  // Telinga Clevis Bawah Boom untuk Sepasang Silinder Angkat Boom (x = ±0.22, y = +0.14, z = 3.15 — menyatu rapi!)
  for (const cxOff of [-0.22, 0.22]) {
    for (const ear of [-0.072, 0.072]) {
      const clevis = profile(M.yellowClean, [[2.78, 0.28], [3.48, 0.34], [3.34, 0.03], [2.98, 0.03]], 0.028, boom, 0.006);
      clevis.position.x = cxOff + ear;
    }
    cy(M.steelDark, 0.072, 0.2, cxOff, 0.14, 3.15, boom, 'x', 14);
  }

  // Sadel Atas Punggung Boom untuk Silinder Stick (y = +1.06, z = 3.20)
  for (const sx of [-0.14, 0.14]) {
    const saddle = profile(M.yellowClean, [[2.88, 0.94], [3.52, 0.96], [3.38, 1.18], [3.02, 1.18]], 0.036, boom, 0.008);
    saddle.position.x = sx;
  }
  cy(M.steelDark, 0.08, 0.38, 0, 1.06, 3.2, boom, 'x', 14);

  // Rusuk pengaku samping, pipa hidrolik baja sepanjang punggung boom & lampu kerja kembar di boom
  for (const sx of [-1, 1]) {
    bx(M.yellowClean, 0.03, 0.42, 0.09, sx * 0.325, 0.6, 3.25, boom, 0.18);
    bx(M.yellowClean, 0.03, 0.34, 0.08, sx * 0.325, 0.38, 4.9, boom, -0.2);
    for (const dy of [0.06, -0.04]) {
      curvedPipe(
        M.steelDark,
        0.022,
        [
          new THREE.Vector3(sx * 0.34, 0.18 + dy, 0.45),
          new THREE.Vector3(sx * 0.34, 0.62 + dy, 1.9),
          new THREE.Vector3(sx * 0.34, 0.8 + dy, 3.35),
          new THREE.Vector3(sx * 0.34, 0.5 + dy, 4.95),
          new THREE.Vector3(sx * 0.34, 0.12 + dy, 6.45),
        ],
        boom,
        18,
        7
      );
    }
    // Lampu sorot kerja di sisi boom
    tube(M.steelDark, 0.02, new THREE.Vector3(sx * 0.32, 0.46, 3.7), new THREE.Vector3(sx * 0.45, 0.42, 3.75), boom);
    bx(M.black, 0.12, 0.13, 0.11, sx * 0.47, 0.42, 3.78, boom, 0.35);
    bx(M.headlight, 0.1, 0.1, 0.02, sx * 0.47, 0.4, 3.84, boom, 0.35);
  }

  // 2) DIPPER STICK (box-section mengecil ke ujung, tanduk belakang presisi di (-0.86, +0.20) + sadel silinder bucket)
  const stick = new THREE.Group();
  stick.position.set(0, -0.1, EXC.boomL);
  boom.add(stick);
  const stickPts: Array<[number, number]> = [
    [-0.96, 0.12],
    [-0.92, 0.3],
    [-0.45, 0.46],
    [0.25, 0.46],
    [1.35, 0.34],
    [2.65, 0.24],
    [EXC.stickL + 0.1, 0.14],
    [EXC.stickL + 0.14, -0.02],
    [EXC.stickL + 0.06, -0.16],
    [2.5, -0.2],
    [0.8, -0.26],
    [-0.18, -0.24],
    [-0.62, -0.04],
  ];
  profile(M.yellow, stickPts, 0.42, stick, 0.03); // lebar total 0.48 m → masuk pas di sela garpu boom (±0.295)!

  // Clevis tanduk ekor stick untuk ujung batang silinder stick (0, +0.20, -0.86)
  for (const sx of [-0.12, 0.12]) {
    cy(M.yellowClean, 0.13, 0.036, sx, 0.2, -0.86, stick, 'x', 14);
  }
  cy(M.steelDark, 0.072, 0.34, 0, 0.2, -0.86, stick, 'x', 14);

  // Sadel punggung stick untuk pangkal silinder bucket (0, +0.62, 0.22)
  for (const sx of [-0.12, 0.12]) {
    const bSaddle = profile(M.yellowClean, [[-0.06, 0.44], [0.5, 0.42], [0.38, 0.72], [0.06, 0.72]], 0.034, stick, 0.006);
    bSaddle.position.x = sx;
  }
  cy(M.steelDark, 0.068, 0.34, 0, 0.62, 0.22, stick, 'x', 14);

  // Pelat aus samping ujung stick + bos pin idler G(0, +0.18, 2.76) & pin ujung bucket P(0, 0, 3.40)
  const G_Z = 2.76;
  const G_Y = 0.18;
  for (const sx of [-0.25, 0.25]) {
    const tipPlate = profile(
      M.yellowClean,
      [
        [2.52, 0.26],
        [EXC.stickL + 0.12, 0.15],
        [EXC.stickL + 0.15, -0.02],
        [EXC.stickL + 0.08, -0.16],
        [2.52, -0.2],
      ],
      0.024,
      stick,
      0.005
    );
    tipPlate.position.x = sx;
  }
  cy(M.steelDark, 0.072, 0.68, 0, G_Y, G_Z, stick, 'x', 14);
  cy(M.steelDark, 0.095, 0.7, 0, 0, EXC.stickL, stick, 'x', 16);
  for (const sx of [-0.36, 0.36]) cy(M.steel, 0.12, 0.022, sx, 0, EXC.stickL, stick, 'x', 14);

  // Pipa hidrolik stick + selang fleksibel melengkung dari boom ke stick
  for (const sx of [-1, 1]) {
    curvedPipe(
      M.steelDark,
      0.018,
      [
        new THREE.Vector3(sx * 0.25, 0.34, -0.15),
        new THREE.Vector3(sx * 0.25, 0.42, 0.35),
        new THREE.Vector3(sx * 0.22, 0.56, 0.28),
      ],
      stick,
      12,
      6
    );
  }

  // 3) HEAVY ROCK MINING BACKHOE BUCKET (±4.5 m³ asli: punggung melengkung rapat ke pin, lantai & 5 gigi menghadap -Z ke arah mesin!)
  const bucket = new THREE.Group();
  bucket.position.set(0, 0, EXC.stickL);
  stick.add(bucket);

  // Profil kurva cangkang punggung-ke-lantai kontinu di bidang [z, y]:
  // Dari balok atas rapat ke telinga pin (0.04, 0.14) -> melengkung ke tumit belakang (+0.96, -0.42) -> lantai datar -> bibir potong (-0.26, -1.14)
  const shellOuterPts: Array<[number, number]> = [
    [-0.08, 0.14],
    [0.24, 0.18],
    [0.58, 0.06],
    [0.84, -0.16],
    [0.98, -0.46],
    [0.95, -0.78],
    [0.78, -1.04],
    [0.48, -1.16],
    [-0.26, -1.14],
  ];
  const shellInnerPts: Array<[number, number]> = [
    [-0.26, -1.05],
    [0.45, -1.07],
    [0.71, -0.97],
    [0.86, -0.74],
    [0.89, -0.47],
    [0.76, -0.21],
    [0.53, -0.02],
    [0.22, 0.09],
    [-0.08, 0.06],
  ];
  const shell: Array<[number, number]> = [...shellOuterPts, ...shellInnerPts];
  const bucketM = texMat(steelTex(true), { rough: 0.56, metal: 0.58 });
  profile([bucketM, M.yellow], shell, 1.82, bucket, 0.015);

  // Sabuk pelindung aus luar (heel wear shrouds) menempel rapat di punggung lengkung bucket
  const wearOuter: Array<[number, number]> = [
    [0.56, 0.09],
    [0.86, -0.14],
    [1.02, -0.46],
    [0.99, -0.80],
    [0.80, -1.08],
    [0.48, -1.20],
    [0.46, -1.15],
    [0.76, -1.03],
    [0.93, -0.78],
    [0.96, -0.46],
    [0.82, -0.16],
    [0.54, 0.04],
  ];
  for (const wx of [-0.64, 0, 0.64]) {
    const wbMesh = profile(M.steelDark, wearOuter, 0.24, bucket, 0.008);
    wbMesh.position.x = wx;
  }
  // Balok penguat torsi atas punggung bucket menyatu dengan pelat atas & telinga
  cy(M.yellowClean, 0.13, 1.88, 0, 0.10, 0.14, bucket, 'x', 16);

  // Dinding samping penuh tertutup (closed side cheeks) mengikuti persis kontur luar cangkang + tepi side-cutter depan (-Z)
  const side: Array<[number, number]> = [
    [-0.14, 0.12],
    [0.24, 0.18],
    [0.58, 0.06],
    [0.84, -0.16],
    [0.98, -0.46],
    [0.95, -0.78],
    [0.78, -1.04],
    [0.48, -1.16],
    [-0.26, -1.14],
    [-0.28, -0.88],
    [-0.14, -0.42],
    [-0.16, -0.06],
  ];
  for (const sx of [-0.92, 0.92]) {
    const sp = profile(M.yellow, side, 0.065, bucket, 0.012);
    sp.position.x = sx;
    // Pelat baja side-cutter di bibir samping depan (-Z)
    const cutter = profile(
      M.steelDark,
      [
        [-0.24, -1.13],
        [-0.34, -0.88],
        [-0.22, -0.52],
        [-0.14, -0.55],
        [-0.24, -0.88],
        [-0.16, -1.08],
      ],
      0.082,
      bucket,
      0.008
    );
    cutter.position.x = sx;
  }

  // Telinga Ganda Punggung Bucket menyatu langsung ke pelat atas cangkang (pin utama (0,0,0) & pin H-link E(0, +0.44, +0.16))
  const E_LOCAL = new THREE.Vector3(0, 0.44, 0.16);
  const earShape: Array<[number, number]> = [
    [-0.18, -0.12],
    [-0.16, 0.22],
    [0.02, 0.56],
    [0.28, 0.56],
    [0.48, 0.14],
    [0.34, 0.06],
    [-0.08, 0.06],
  ];
  for (const sx of [-0.28, 0.28]) {
    const earPlate = profile(M.yellow, earShape, 0.058, bucket, 0.01);
    earPlate.position.x = sx;
    cy(M.yellowClean, 0.13, 0.08, sx, 0, 0, bucket, 'x', 14);
    cy(M.yellowClean, 0.11, 0.08, sx, E_LOCAL.y, E_LOCAL.z, bucket, 'x', 14);
  }
  cy(M.steelDark, 0.075, 0.72, 0, E_LOCAL.y, E_LOCAL.z, bucket, 'x', 14);

  // Pisau Bibir Pemotong Baja (Cutting Lip rata lantai mengarah ke -Z!)
  const bladePts: Array<[number, number]> = [
    [-0.22, -1.05],
    [-0.22, -1.15],
    [-0.44, -1.15],
    [-0.46, -1.11],
    [-0.36, -1.06],
  ];
  profile(M.steelDark, bladePts, 1.88, bucket, 0.008);

  // 5 Gigi Ripper Pahatan Runcing mengarah ke -Z menuju BUCKET_TIP (0, -1.12, -0.68)!
  const toothPts: Array<[number, number]> = [
    [-0.24, -1.03],
    [-0.42, -1.05],
    [BUCKET_TIP.z, BUCKET_TIP.y + 0.015],
    [BUCKET_TIP.z - 0.02, BUCKET_TIP.y - 0.015],
    [-0.44, -1.17],
    [-0.24, -1.16],
  ];
  for (let i = 0; i < 5; i++) {
    const tooth = profile(M.steelDark, toothPts, 0.13, bucket, 0.01);
    tooth.position.x = -0.74 + i * 0.37;
  }

  // Muatan bijih duduk rapi DI DALAM mangkuk bucket (tidak pernah menembus punggung!)
  const bl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 1), M.ore);
  bl.scale.set(1.08, 0.68, 0.74);
  bl.position.set(0, -0.56, 0.28);
  bl.visible = false;
  bucket.add(bl);

  // 4) MEKANISME 4-BAR BUCKET LINKAGE AKTIF (2× Guide Link + Power H-Link + Pin Mengambang K)
  const L_GUIDE = 0.72;
  const L_POWER = 0.74;
  // Guide Link (berporos di G pada stick, berputar mengelilingi sumbu X menuju pin K)
  const guideGroup = new THREE.Group();
  guideGroup.position.set(0, G_Y, G_Z);
  stick.add(guideGroup);
  const guideShape = buildRoundedLinkShape(L_GUIDE, 0.105, 0.068);
  for (const sx of [-0.295, 0.295]) {
    const gl = profile(M.yellowClean, guideShape, 0.044, guideGroup, 0.008);
    gl.position.x = sx;
  }
  // Pin silang mengambang K di ujung Guide Link (z lokal guideGroup = L_GUIDE, y = 0)
  cy(M.steelDark, 0.072, 0.72, 0, 0, L_GUIDE, guideGroup, 'x', 14);
  for (const sx of [-0.37, 0.37]) cy(M.steel, 0.092, 0.02, sx, 0, L_GUIDE, guideGroup, 'x', 12);

  // Power H-Link (berporos di K yang bergerak di ruang stick, mengarah ke pin telinga bucket E)
  const powerGroup = new THREE.Group();
  stick.add(powerGroup);
  const powerShape = buildRoundedLinkShape(L_POWER, 0.11, 0.078);
  for (const sx of [-0.205, 0.205]) {
    const pl = profile(M.yellowClean, powerShape, 0.052, powerGroup, 0.01);
    pl.position.x = sx;
  }
  // Palang tengah H-Link (membuat bentuk huruf H kaku asli alat berat!)
  cy(M.yellowClean, 0.072, 0.38, 0, 0, L_POWER * 0.48, powerGroup, 'x', 12);

  // Target dinamis ujung batang silinder bucket (diisi tiap updateCylinders oleh titik K hasil solusi 4-bar!)
  const knucklePinStick = new THREE.Object3D();
  stick.add(knucklePinStick);

  // 5) SILINDER HIDROLIK BER-DETAIL INDUSTRI (tabung + kerah gland baja + mata trunnion + piston krom mengilap)
  interface HydCyl {
    pa: THREE.Object3D;
    a: THREE.Vector3;
    pb: THREE.Object3D;
    b: THREE.Vector3;
    barrel: THREE.Mesh;
    gland: THREE.Mesh;
    rod: THREE.Mesh;
    eyeA: THREE.Mesh;
    eyeB: THREE.Mesh;
    bl: number;
  }
  const cyls: HydCyl[] = [];
  const mkCyl = (pa: THREE.Object3D, a: THREE.Vector3, pb: THREE.Object3D, b: THREE.Vector3, r: number, blen: number) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 16), M.yellowClean);
    const gland = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.09, r * 1.09, 0.18, 16), M.steelDark);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.58, 1, 14), M.chrome);
    const eyeA = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r * 0.82, r * 1.45, 14), M.steelDark);
    const eyeB = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.76, r * 0.76, r * 1.35, 14), M.steelDark);
    eyeA.rotation.z = Math.PI / 2;
    eyeB.rotation.z = Math.PI / 2;
    barrel.castShadow = gland.castShadow = rod.castShadow = eyeA.castShadow = eyeB.castShadow = true;
    house.add(barrel, gland, rod, eyeA, eyeB);
    cyls.push({ pa, a, pb, b, barrel, gland, rod, eyeA, eyeB, bl: blen });
  };
  // Sepasang Silinder Angkat Boom (dari trunnion depan mainframe ke clevis bawah lengkung boom — tidak pernah melayang atau kena kabin!)
  for (const cxOff of [-0.22, 0.22]) {
    mkCyl(house, new THREE.Vector3(bpX + cxOff, 0.42, 1.78), boom, new THREE.Vector3(cxOff, 0.14, 3.15), 0.135, 2.15);
  }
  // Silinder Stick (dari sadel punggung boom ke tanduk ekor stick)
  mkCyl(boom, new THREE.Vector3(0, 1.06, 3.2), stick, new THREE.Vector3(0, 0.2, -0.86), 0.155, 2.65);
  // Silinder Bucket (dari sadel punggung stick ke pin mengambang K pada 4-bar linkage!)
  mkCyl(stick, new THREE.Vector3(0, 0.62, 0.22), knucklePinStick, new THREE.Vector3(0, 0, 0), 0.135, 1.95);

  const wa = new THREE.Vector3();
  const wb = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  const invStick = new THREE.Matrix4();
  const eInStick = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  const updateCylinders = () => {
    // A) Hitung kinematika eksak 4-bar bucket linkage di bidang (z, y) lokal `stick`
    root.updateMatrixWorld(true);
    invStick.copy(stick.matrixWorld).invert();
    eInStick.copy(E_LOCAL).applyMatrix4(bucket.matrixWorld).applyMatrix4(invStick);
    const dz = eInStick.z - G_Z;
    const dy = eInStick.y - G_Y;
    const dRaw = Math.hypot(dz, dy);
    const d = Math.max(0.08, Math.min(L_GUIDE + L_POWER - 0.01, dRaw));
    const ux = dz / Math.max(1e-5, dRaw);
    const uy = dy / Math.max(1e-5, dRaw);
    const aDist = (L_GUIDE * L_GUIDE - L_POWER * L_POWER + d * d) / (2 * d);
    const hDist = Math.sqrt(Math.max(0, L_GUIDE * L_GUIDE - aDist * aDist));
    // Pilih titik potong sisi punggung (+y dorsal): normal (-uy, +ux)
    const kZ = G_Z + aDist * ux - hDist * uy;
    const kY = G_Y + aDist * uy + hDist * ux;

    knucklePinStick.position.set(0, kY, kZ);
    // Arahkan Guide Link dari G(G_Z, G_Y) ke K(kZ, kY): di ruang lokal, +z diputar sekitar +x sebesar -atan2(dy, dz)
    guideGroup.rotation.x = -Math.atan2(kY - G_Y, kZ - G_Z);
    // Arahkan Power H-Link dari K(kZ, kY) ke E(eInStick.z, eInStick.y)
    powerGroup.position.set(0, kY, kZ);
    powerGroup.rotation.x = -Math.atan2(eInStick.y - kY, eInStick.z - kZ);

    // B) Perbarui seluruh silinder hidrolik di ruang `house`
    root.updateMatrixWorld(true);
    inv.copy(house.matrixWorld).invert();
    for (const c of cyls) {
      wa.copy(c.a).applyMatrix4(c.pa.matrixWorld).applyMatrix4(inv);
      wb.copy(c.b).applyMatrix4(c.pb.matrixWorld).applyMatrix4(inv);
      const L = wa.distanceTo(wb);
      dir.subVectors(wb, wa).normalize();
      const blen = Math.max(0.2, Math.min(L - 0.16, c.bl));
      c.barrel.scale.set(1, blen, 1);
      c.barrel.position.copy(wa).addScaledVector(dir, blen / 2);
      c.barrel.quaternion.setFromUnitVectors(UP, dir);
      c.gland.position.copy(wa).addScaledVector(dir, blen - 0.05);
      c.gland.quaternion.copy(c.barrel.quaternion);
      const rlen = Math.max(0.12, L - blen + 0.25);
      c.rod.scale.set(1, rlen, 1);
      c.rod.position.copy(wb).addScaledVector(dir, -rlen / 2);
      c.rod.quaternion.copy(c.barrel.quaternion);
      c.eyeA.position.copy(wa);
      c.eyeB.position.copy(wb);
    }
  };
  updateCylinders();

  const bucketTip = (out: THREE.Vector3) => {
    root.updateMatrixWorld(true);
    return out.copy(BUCKET_TIP).applyMatrix4(bucket.matrixWorld);
  };
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  // ── JALUR NAIK EXCAVATOR (DIPERCEPAT, TANPA MENYILANG, BUKA PINTU DARI ATAS RANTAI SEJAJAR DADA!):
  //    tanah → pijakan rangka → berdiri di atas rantai kiri → tarik buka pintu kabin → masuk duduk → tutup pintu
  const Y = (y: number) => y - EXC.housePivotY;
  const dX = 1.05 + CW / 2; // muka pintu (x = 1.60)
  const hingeZ = 1.05 + CD / 2 - 0.05; // z = 1.90
  const doorOpenAng = -1.55;
  const handleOut = (o: number): V3 => {
    const a = doorOpenAng * o;
    const lx = 0.06;
    const lz = -0.8;
    return [dX + lx * Math.cos(a) + lz * Math.sin(a), Y(1.42 + 0.25 + 0.85), hingeZ - lx * Math.sin(a) + lz * Math.cos(a)];
  };
  const handleIn = (o: number): V3 => {
    const a = doorOpenAng * o;
    const lx = -0.02;
    const lz = -0.76;
    return [dX + lx * Math.cos(a) + lz * Math.sin(a), Y(1.42 + 0.25 + 0.85), hingeZ - lx * Math.sin(a) + lz * Math.cos(a)];
  };
  // Saat menghadap -x (yIn = -π/2): tangan KIRI [0] ada di sisi +z (depan), tangan KANAN [1] ada di sisi -z (pilar belakang z=0.20)
  const grabRear: V3 = [dX + 0.06, Y(1.42 + 0.25 + 0.88), 1.05 - CD / 2 + 0.05];
  const yIn = -Math.PI / 2;
  const stepP: V3 = [EXC.gauge / 2 + 0.52, Y(0.62), 0.7];
  const trackTopY = Y(EXC.trackH);
  const floorY = Y(1.42 + 0.25 + 0.08);
  const seat: V3 = [1.05, Y(1.42 + 0.25 + 0.62), 0.78];
  const feetD: [V3, V3] = [[1.17, floorY, 1.5], [0.93, floorY, 1.5]];
  const knob = (sx: number): V3 => [1.05 + sx * 0.36, Y(1.42 + 0.25 + 0.66 + 0.2), 1.05 + 0.02];
  const stickHands: [V3, V3] = [knob(1), knob(-1)];

  const board: BoardKey[] = [];
  let t = 0;
  board.push({ t, pelvis: [2.56, Y(STAND - 0.03), 0.7], yaw: yIn, hands: [null, null], feet: standFeet(2.56, Y(0), 0.7, yIn), door: 0 });
  // 1) Naik pijakan samping & ke atas rantai kiri dengan 3 titik kontak (tangan tidak menyilang)
  t += 0.34;
  board.push({
    t,
    pelvis: [2.32, Y(0.62 + STAND - 0.26), 0.7],
    yaw: yIn,
    pitch: 0.2,
    head: -0.08,
    hands: [[1.85, Y(1.32), 0.96], [1.85, Y(1.32), 0.44]],
    feet: [[stepP[0], stepP[1], 0.8], [2.52, Y(0), 0.58]],
    door: 0,
  });
  t += 0.36;
  board.push({
    t,
    pelvis: [2.04, trackTopY + STAND - 0.18, 0.72],
    yaw: yIn,
    pitch: 0.16,
    hands: [handleOut(0), grabRear],
    feet: [[stepP[0], stepP[1], 0.8], [1.62, trackTopY, 0.58]],
    door: 0,
  });
  t += 0.3;
  board.push({
    t,
    pelvis: [1.9, trackTopY + STAND - 0.04, 0.76],
    yaw: yIn,
    pitch: 0.08,
    hands: [handleOut(0), grabRear],
    feet: standFeet(1.9, trackTopY, 0.76, yIn),
    door: 0,
  });
  // 2) Berdiri di atas rantai (z = 0.76, di belakang sapuan pintu z = 1.0..2.0!) → tangan kiri tarik buka pintu kabin
  for (const [dt, o] of [[0.22, 0.45], [0.22, 0.88], [0.16, 1]] as const) {
    t += dt;
    board.push({
      t,
      pelvis: [1.92, trackTopY + STAND - 0.04, 0.82 + o * 0.06],
      yaw: yIn - o * 0.28,
      pitch: 0.08,
      hands: [handleOut(o), grabRear],
      feet: standFeet(1.92, trackTopY, 0.82, yIn),
      door: o,
    });
  }
  // 3) Melangkah masuk ke lantai kabin & duduk menghadap depan
  t += 0.36;
  board.push({
    t,
    pelvis: [1.52, floorY + STAND - 0.24, 0.74],
    yaw: yIn,
    pitch: 0.34,
    head: 0.24,
    hands: [[dX - 0.04, Y(2.85), 1.45], grabRear],
    feet: [[1.22, floorY, 0.84], [1.76, trackTopY, 0.62]],
    door: 1,
  });
  t += 0.32;
  board.push({
    t,
    pelvis: [1.14, floorY + STAND - 0.14, 0.76],
    yaw: -Math.PI / 4,
    pitch: 0.15,
    hands: [null, null],
    feet: standFeet(1.14, floorY, 0.76, -Math.PI / 4),
    door: 1,
  });
  t += 0.34;
  board.push({ t, pelvis: [1.05, seat[1] + 0.18, 0.84], yaw: 0, pitch: 0.22, hands: [null, null], feet: feetD, door: 1, sit: true });
  t += 0.26;
  board.push({ t, pelvis: seat, yaw: 0, pitch: 0.05, hands: [null, null], feet: feetD, door: 1, sit: true });
  // 4) Tarik pintu tertutup dengan tangan kiri & pegang kedua joystick
  t += 0.26;
  board.push({ t, pelvis: seat, yaw: 0.32, pitch: 0.12, hands: [handleIn(0.55), null], feet: feetD, door: 0.55, sit: true });
  t += 0.24;
  board.push({ t, pelvis: seat, yaw: 0, hands: [handleIn(0), null], feet: feetD, door: 0, sit: true });
  t += 0.22;
  board.push({ t, pelvis: seat, yaw: 0, hands: stickHands, feet: feetD, door: 0, sit: true });

  // ── JALUR TURUN KHUSUS EXCAVATOR (MAJU NATURAL — BUKAN REVERSE!):
  //    duduk → dorong buka pintu kiri dari dalam → putar badan keluar (+x) → melangkah maju ke atas rantai →
  //    tutup pintu kabin selagi masih di atas rantai (sejajar dada!) → turun pijakan & tanah MENGHADAP DEPAN (+x)!
  const yOut = Math.PI / 2; // menghadap +x keluar (kiri [0] = -z [belakang], kanan [1] = +z [depan])
  const exit: BoardKey[] = [];
  let te = 0;
  exit.push({ t: te, pelvis: seat, yaw: 0, hands: stickHands, feet: feetD, door: 0, sit: true });
  // 1) Tangan kiri membuka pintu kabin dari dalam
  for (const [dt, o] of [[0.18, 0.08], [0.22, 0.5], [0.2, 0.9], [0.16, 1]] as const) {
    te += dt;
    exit.push({
      t: te,
      pelvis: [seat[0] + o * 0.05, seat[1], seat[2]],
      yaw: o * 0.36,
      pitch: 0.08,
      hands: [handleIn(o), null],
      feet: feetD,
      door: o,
      sit: true,
    });
  }
  // 2) Berdiri & memutar badan menghadap luar (+x), melangkah MAJU keluar ke atas rantai kiri
  te += 0.32;
  exit.push({
    t: te,
    pelvis: [1.18, floorY + STAND - 0.16, 0.78],
    yaw: Math.PI * 0.38,
    pitch: 0.18,
    hands: [grabRear, [dX - 0.04, Y(2.85), 1.45]],
    feet: [[1.15, floorY, 0.68], [1.32, floorY, 0.88]],
    door: 1,
  });
  te += 0.34;
  exit.push({
    t: te,
    pelvis: [1.58, floorY + STAND - 0.24, 0.76],
    yaw: yOut,
    pitch: 0.26,
    head: 0.2,
    hands: [grabRear, null],
    feet: [[1.28, floorY, 0.66], [1.84, trackTopY, 0.84]],
    door: 1,
  });
  te += 0.3;
  exit.push({
    t: te,
    pelvis: [1.9, trackTopY + STAND - 0.04, 0.76],
    yaw: yOut,
    pitch: 0.06,
    hands: [null, null],
    feet: standFeet(1.9, trackTopY, 0.76, yOut),
    door: 1,
  });
  // 3) Putar menghadap kabin di atas rantai & dorong pintu tertutup rapat (jangkauan tangan realistis!)
  te += 0.24;
  exit.push({
    t: te,
    pelvis: [1.92, trackTopY + STAND - 0.04, 0.84],
    yaw: yIn - 0.25,
    pitch: 0.08,
    hands: [handleOut(0.85), grabRear],
    feet: standFeet(1.92, trackTopY, 0.84, yIn - 0.25),
    door: 0.85,
  });
  te += 0.24;
  exit.push({
    t: te,
    pelvis: [1.9, trackTopY + STAND - 0.04, 0.8],
    yaw: yIn,
    pitch: 0.08,
    hands: [handleOut(0.35), grabRear],
    feet: standFeet(1.9, trackTopY, 0.8, yIn),
    door: 0.35,
  });
  te += 0.2;
  exit.push({
    t: te,
    pelvis: [1.88, trackTopY + STAND - 0.04, 0.76],
    yaw: yIn,
    hands: [handleOut(0), grabRear],
    feet: standFeet(1.88, trackTopY, 0.76, yIn),
    door: 0,
  });
  // 4) Putar menghadap luar (+x) & melangkah MAJU menuruni pijakan rangka ke tanah
  te += 0.26;
  exit.push({
    t: te,
    pelvis: [1.92, trackTopY + STAND - 0.05, 0.72],
    yaw: yOut,
    pitch: 0.1,
    head: 0.22,
    hands: [null, null],
    feet: standFeet(1.92, trackTopY, 0.72, yOut),
    door: 0,
  });
  te += 0.32;
  exit.push({
    t: te,
    pelvis: [2.14, Y(0.62 + STAND - 0.04), 0.7],
    yaw: yOut,
    pitch: 0.14,
    head: 0.22,
    hands: [null, null],
    feet: [[1.86, trackTopY, 0.6], [stepP[0], stepP[1], 0.8]],
    door: 0,
  });
  te += 0.34;
  exit.push({
    t: te,
    pelvis: [2.46, Y(STAND - 0.05), 0.7],
    yaw: yOut,
    pitch: 0.08,
    head: 0.1,
    hands: [null, null],
    feet: [[2.52, Y(0), 0.6], [stepP[0], stepP[1], 0.8]],
    door: 0,
  });
  te += 0.28;
  exit.push({
    t: te,
    pelvis: [2.66, Y(STAND - 0.03), 0.7],
    yaw: yOut,
    hands: [null, null],
    feet: standFeet(2.66, Y(0), 0.7, yOut),
    door: 0,
  });

  // nama unik per unit → bisa dipilih sebagai target kamera (eyedropper Track To / Focus) dengan label terbaca
  const tag = root.name;
  under.name = `${tag}_Undercarriage`;
  house.name = `${tag}_Kabin`;
  boom.name = `${tag}_Boom`;
  stick.name = `${tag}_Arm`;
  bucket.name = `${tag}_Bucket`;
  return {
    root,
    under,
    house,
    boom,
    stick,
    bucket,
    bucketLoad: bl,
    tracks,
    beacon,
    updateCylinders,
    bucketTip,
    access: { frame: house, door, doorOpen: doorOpenAng, board, exit, wheel: null, sticks: [sticks[0], sticks[1]] },
  };
}
