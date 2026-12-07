/**
 * vehicleModels.ts — Model alat berat bertekstur (prosedural, tanpa merek dagang).
 * Sumbu lokal: +z depan, +y atas, +x = KIRI kendaraan (kabin operator alat berat ada di kiri).
 *   • Haul truck kaku kelas 40 t  (panjang ±9.2 m, lebar ±4.6 m, tinggi kanopi ±4.3 m, ban ±1.8 m)
 *   • Pickup tambang 4×4 double cab (±5.3 × 1.9 × 1.9 m) — bendera buggy-whip, beacon, snorkel, bull bar
 *   • Excavator rantai kelas 70 t (rantai 5.7 m, gauge 2.9 m, boom 7 m, stick 3.4 m, bucket ±4.5 m³)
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
    black: texMat(paintTex(0x232527, 0.9, 'k'), { rough: 0.75, metal: 0.3 }),
    steel: texMat(steelTex(false), { rough: 0.45, metal: 0.65 }),
    steelDark: texMat(steelTex(true), { rough: 0.55, metal: 0.55 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.18, metalness: 1.0 }),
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
  board: BoardKey[];
  /** setir (roda) atau null; tangan di setir mengikuti sudut kemudi */
  wheel: { pivot: THREE.Object3D; center: V3; r: number } | null;
  /** joystick excavator [kiri, kanan] (pivot condong menurut input) */
  sticks: [THREE.Object3D, THREE.Object3D] | null;
}
const STAND = 0.95; // tinggi panggul berdiri di atas pijakan
/** Langkah berjalan di permukaan datar (kaki bergantian), arah hadap konstan. */
function walkKeys(t0: number, from: [number, number], to: [number, number], y: number, yaw: number, stride = 0.55, dt = 0.42): BoardKey[] {
  const keys: BoardKey[] = [];
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const L = Math.hypot(dx, dz);
  const n = Math.max(1, Math.ceil(L / stride));
  const sx = Math.cos(yaw) * 0.11; // setengah lebar langkah (kanan tubuh = (−cos, sin))
  const sz = -Math.sin(yaw) * 0.11;
  let fl: V3 = [from[0] + sx, y, from[1] + sz];
  let fr: V3 = [from[0] - sx, y, from[1] - sz];
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const cx = from[0] + dx * u;
    const cz = from[1] + dz * u;
    if (i % 2) fl = [cx + sx, y, cz + sz];
    else fr = [cx - sx, y, cz - sz];
    if (i === n) {
      fl = [cx + sx, y, cz + sz];
      fr = [cx - sx, y, cz - sz];
    }
    keys.push({ t: t0 + i * dt, pelvis: [cx, y + STAND - 0.03, cz], yaw, hands: [null, null], feet: [fl, fr] });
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
  root.name = 'HaulTruck';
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
  // spakbor depan menyatu dengan dek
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
  bx(M.chrome, 0.05, 0.04, 0.14, -0.04, 0.72, 0.88, door); // gagang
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
  // ── bak tambang (pivot di belakang gandar belakang). z lokal bak = z truk + 3.0; headboard di z 5.0 (= z truk 2.0, tepat di belakang kabin)
  const bed = new THREE.Group();
  bed.position.copy(HAUL.bedPivot);
  body.add(bed);
  const BW = 4.2;
  // lantai: ekor miring naik di belakang, lantai utama naik landai ke depan
  const floorP: Array<[number, number]> = [[-1.45, 0.95], [-1.3, 1.05], [0.1, 0.32], [5.0, 0.5], [5.0, 0.3], [0.05, 0.12], [-1.45, 0.78]];
  profile(M.yellow, floorP, BW - 0.1, bed, 0.03);
  // dinding samping melebar ke atas (dua pelat: bawah tegak + atas miring keluar)
  const sideTop = (z: number) => 1.75 + (z + 1.4) * (2.42 - 1.75) / 6.4;
  for (const sx of [-1, 1]) {
    const lower = profile(M.yellow, [[-1.42, 0.9], [-1.25, 1.45], [5.0, 1.45], [5.0, 0.42], [0.1, 0.28]], 0.12, bed, 0.02);
    lower.position.x = sx * (BW / 2);
    const upper = new THREE.Group();
    upper.position.set(sx * (BW / 2), 1.42, 0);
    upper.rotation.z = sx * -0.12; // melebar keluar
    bed.add(upper);
    profile(M.yellow, [[-1.25, 0], [5.0, 0], [5.0, sideTop(5) - 1.42], [-1.3, sideTop(-1.3) - 1.42]], 0.12, upper, 0.02);
    // rel atas kotak & rusuk luar vertikal
    const top = new THREE.Group();
    top.position.set(sx * (BW / 2 + 0.17), 0, 0);
    bed.add(top);
    tube(M.yellowClean, 0.11, new THREE.Vector3(0, sideTop(-1.3) + 0.02, -1.3), new THREE.Vector3(0, sideTop(5) + 0.02, 5.0), top, 8);
    for (let i = 0; i < 6; i++) {
      const z = -0.7 + i * 1.08;
      bx(M.yellowClean, 0.14, sideTop(z) - 0.5, 0.16, sx * (BW / 2 + 0.08), (sideTop(z) + 0.5) / 2, z, bed);
    }
    bx(M.yellowClean, 0.16, 0.18, 6.3, sx * (BW / 2 + 0.08), 1.42, 1.8, bed); // rusuk horizontal
    bx(M.reflect, 0.02, 0.12, 2.2, sx * (BW / 2 + 0.25), 1.1, 0.2, bed);
  }
  // dinding depan (headboard) + kanopi lebar di atas kabin & dek
  bx(M.yellow, BW + 0.4, 2.1, 0.16, 0, 1.45, 5.05, bed);
  for (let i = 0; i < 5; i++) bx(M.yellowClean, 0.16, 1.9, 0.18, -1.6 + i * 0.8, 1.45, 5.18, bed);
  const canopyY = 4.3 - HAUL.bedPivot.y; // bawah kanopi ±4.2 m (di atas atap kabin 4.02 m)
  profile(M.yellow, [[5.0, canopyY - 0.05], [7.3, canopyY - 0.05], [7.4, canopyY + 0.1], [5.0, canopyY + 0.12]], BW + 0.5, bed, 0.02);
  for (let i = 0; i < 7; i++) bx(M.yellowClean, BW + 0.5, 0.12, 0.12, 0, canopyY - 0.11, 5.2 + i * 0.35, bed);
  bx(M.yellow, BW + 0.4, canopyY - 2.4, 0.14, 0, (canopyY + 2.4) / 2, 5.05, bed);
  // balok bawah bak & engsel pivot
  for (const sx of [-0.55, 0.55]) bx(M.black, 0.26, 0.3, 5.8, sx, -0.02, 2.1, bed);
  for (let i = 0; i < 5; i++) bx(M.black, 3.4, 0.22, 0.18, 0, 0.0, 0.5 + i * 1.1, bed);
  cy(M.steelDark, 0.16, 1.5, 0, 0, 0, bed, 'x', 12);
  // pita reflektif belakang & nomor unit di sisi
  bx(M.reflect, 3.9, 0.12, 0.02, 0, 0.9, -1.47, bed, -0.4);
  const num = texMat(unitNumber(unit), { rough: 0.5, metal: 0.2 });
  for (const sx of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), num);
    plate.position.set(sx * (BW / 2 + 0.17), 0.95, 2.0);
    plate.rotation.y = (sx * Math.PI) / 2;
    bed.add(plate);
  }
  // muatan bijih (skala-y = isi)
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

  // ── jalur naik: kaki tangga → naik 7 anak tangga (dua tangan di pegangan) → dek → pintu kabin → duduk
  const yawUp = Math.PI / 2; // menghadap +x (arah naik tangga)
  const railAt = (x: number, z: number): V3 => {
    const u = Math.max(0, Math.min(1, (x + 1.95) / 2.25));
    return [x, 1.4 + u * (D + 0.9 - 1.4), z];
  };
  const board: BoardKey[] = [];
  const start: V3 = [-2.25, 0, 4.42];
  board.push({ t: 0, pelvis: [start[0], STAND - 0.03, start[2]], yaw: yawUp, hands: [null, null], feet: [[start[0], 0, 4.53], [start[0], 0, 4.31]] });
  board.push({ t: 0.45, pelvis: [start[0] + 0.05, STAND - 0.05, start[2]], yaw: yawUp, pitch: 0.12, hands: [railAt(-1.6, 4.15), railAt(-1.6, 4.69)], feet: [[start[0], 0, 4.53], [start[0], 0, 4.31]] });
  let fl: V3 = [start[0], 0, 4.53];
  let fr: V3 = [start[0], 0, 4.31];
  let t = 0.45;
  for (let i = 0; i < treads.length; i++) {
    t += 0.55;
    const tr = treads[i];
    if (i % 2 === 0) fl = [tr[0], tr[1], 4.53];
    else fr = [tr[0], tr[1], 4.31];
    const hi = Math.max(fl[1], fr[1]);
    const px = (fl[0] + fr[0]) / 2 + 0.05;
    board.push({ t, pelvis: [px, hi + STAND - 0.12, 4.42], yaw: yawUp, pitch: 0.18, head: 0.15, hands: [railAt(px + 0.35, 4.15), railAt(px + 0.35, 4.69)], feet: [fl, fr] });
  }
  t += 0.55;
  fl = [landing[0] - 0.05, D, 4.53];
  board.push({ t, pelvis: [landing[0] - 0.1, D + STAND - 0.1, 4.42], yaw: yawUp, pitch: 0.1, hands: [railAt(0.3, 4.15), [0.9, D + 0.9, 4.69]], feet: [fl, fr] });
  t += 0.45;
  fr = [landing[0] + 0.05, D, 4.31];
  board.push({ t, pelvis: [landing[0], D + STAND - 0.03, 4.42], yaw: yawUp, hands: [null, [1.0, D + 0.9, 4.69]], feet: [fl, fr] });
  // berbalik & jalan di dek ke depan pintu kabin
  t += 0.4;
  board.push({ t, pelvis: [0.55, D + STAND - 0.03, 4.25], yaw: Math.PI * 0.9, hands: [null, null], feet: [[0.62, D, 4.32], [0.45, D, 4.2]] });
  board.push(...walkKeys(t, [0.4, 4.0], [0.0, 3.0], D, Math.PI));
  t = board[board.length - 1].t + 0.35;
  board.push({ t, pelvis: [0.0, D + STAND - 0.03, 2.95], yaw: Math.PI / 2, hands: [null, null], feet: [[0.04, D, 3.06], [-0.04, D, 2.84]] });
  // buka pintu: tangan kanan ke gagang, pintu berayun keluar (engsel belakang di x −CW/2+1.3 = 0.55, z 2.33)
  const hinge = { x: 1.3 - CW / 2, z: 2.95 - 0.62 };
  const handle = (open: number): V3 => {
    const a = -1.45 * open; // sudut pintu (rad)
    const lx = -0.04;
    const lz = 0.88;
    return [hinge.x + lx * Math.cos(a) + lz * Math.sin(a), D + 0.72, hinge.z - lx * Math.sin(a) + lz * Math.cos(a)];
  };
  for (const [dt, o] of [[0.45, 0], [0.35, 0.35], [0.35, 0.75], [0.3, 1]] as const) {
    t += dt;
    board.push({ t, pelvis: [-0.05 - o * 0.2, D + STAND - 0.04, 2.95], yaw: Math.PI / 2 + o * 0.4, pitch: 0.06, hands: [null, handle(o)], feet: [[0.0 - o * 0.2, D, 3.06], [-0.08 - o * 0.2, D, 2.84]], door: o });
  }
  // melangkah masuk (kaki kanan dulu), pegangan pilar pintu
  t += 0.5;
  board.push({ t, pelvis: [0.25, D + STAND - 0.08, 2.9], yaw: Math.PI / 2, pitch: 0.15, head: 0.1, hands: [[0.58, D + 1.3, 3.75], null], feet: [[-0.1, D, 3.0], [0.8, D + 0.12, 2.85]], door: 1 });
  t += 0.5;
  board.push({ t, pelvis: [0.85, D + 0.12 + STAND - 0.1, 2.85], yaw: Math.PI / 4, pitch: 0.1, hands: [[0.9, D + 1.3, 3.7], null], feet: [[0.95, D + 0.12, 3.05], [0.8, D + 0.12, 2.75]], door: 1 });
  // duduk menghadap depan
  const seatP: V3 = [1.3, D + 0.65, 2.68];
  const feetDrive: [V3, V3] = [[1.42, D + 0.12, 3.35], [1.18, D + 0.12, 3.35]];
  t += 0.6;
  board.push({ t, pelvis: [1.25, D + 0.85, 2.75], yaw: 0, pitch: 0.25, hands: [[1.6, D + 0.9, 2.6], null], feet: feetDrive, door: 1, sit: true });
  t += 0.5;
  board.push({ t, pelvis: seatP, yaw: 0, pitch: 0.05, hands: [null, null], feet: feetDrive, door: 1, sit: true });
  // tutup pintu dengan tangan kanan
  t += 0.45;
  board.push({ t, pelvis: seatP, yaw: -0.25, pitch: 0.1, hands: [null, handle(0.55)], feet: feetDrive, door: 0.55, sit: true });
  t += 0.4;
  board.push({ t, pelvis: seatP, yaw: 0, hands: [null, handle(0)], feet: feetDrive, door: 0, sit: true });
  t += 0.35;
  const wc: V3 = [1.3, D + 0.98, 3.3];
  board.push({ t, pelvis: seatP, yaw: 0, hands: [[wc[0] + 0.17, wc[1] + 0.06, wc[2] - 0.03], [wc[0] - 0.17, wc[1] + 0.06, wc[2] - 0.03]], feet: feetDrive, door: 0, sit: true });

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
    access: { frame: body, door, doorOpen: -1.45, board, wheel: { pivot: wheelPivot, center: wc, r: 0.2 }, sticks: null },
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
  root.name = 'MinePickup';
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
  // bodi bawah (profil samping, lengkung spakbor), bak terbuka di belakang kabin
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
  // kabin: pilar + atap + kaca (bukan blok padat → interior terlihat)
  const roofY = 1.8;
  bx(M.white, W - 0.1, 0.06, 1.3, 0, roofY, -0.3, body);
  for (const sx of [-1, 1]) {
    tube(M.white, 0.045, new THREE.Vector3(sx * 0.86, 1.12, 1.05), new THREE.Vector3(sx * 0.84, roofY, 0.38), body); // pilar A
    tube(M.white, 0.04, new THREE.Vector3(sx * 0.87, 1.12, 0.28), new THREE.Vector3(sx * 0.86, roofY, 0.25), body); // pilar B
    tube(M.white, 0.06, new THREE.Vector3(sx * 0.87, 1.12, -0.97), new THREE.Vector3(sx * 0.86, roofY, -0.95), body); // pilar C
  }
  bx(M.white, W - 0.1, 0.36, 0.05, 0, 0.95, -0.99, body); // dinding belakang kabin bawah
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.24, 0.86), M.glass);
  ws.position.set(0, 1.46, 0.73);
  ws.rotation.x = -0.79;
  body.add(ws);
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, 0.55), M.glass);
  rw.position.set(0, 1.46, -0.99);
  rw.rotation.y = Math.PI;
  body.add(rw);
  // interior: lantai, dasbor, 2 kursi depan, kursi belakang, setir KANAN
  bx(M.black, W - 0.2, 0.04, 1.9, 0, 0.42, 0.05, body);
  bx(M.black, W - 0.15, 0.28, 0.32, 0, 0.98, 0.93, body); // dasbor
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
  // pintu: depan kanan (pengemudi) berengsel di depan, pintu lain tetap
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
  bx(M.steelDark, 0.04, 0.04, 0.16, -0.04, 1.0, -0.56, door); // gagang
  bx(M.black, 0.22, 0.15, 0.06, -0.12, 1.24, -0.04, door); // spion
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
    bx(M.steelDark, 0.16, 0.05, 1.7, sx * (W / 2 + 0.06), 0.38, 0.15, body); // side step
  }
  // atap: light bar + beacon; depan: gril, lampu, bull bar; snorkel kiri (sisi penumpang)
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
  // ── jalur naik (sisi kanan): berdiri di samping pintu → buka → masuk (kaki kiri dulu) → duduk → tutup pintu
  const hx = -W / 2;
  const hz = 0.99;
  const handle = (o: number): V3 => {
    const a = 1.15 * o;
    const lx = -0.04;
    const lz = -0.56;
    return [hx + lx * Math.cos(a) + lz * Math.sin(a), 1.0, hz - lx * Math.sin(a) + lz * Math.cos(a)];
  };
  const yIn = Math.PI / 2; // menghadap +x (ke arah mobil)
  const board: BoardKey[] = [];
  let t = 0;
  board.push({ t, pelvis: [-1.55, STAND - 0.03, 0.03], yaw: yIn, hands: [null, null], feet: [[-1.55, 0, -0.09], [-1.55, 0, 0.15]] });
  for (const [dt, o] of [[0.45, 0], [0.3, 0.4], [0.3, 0.8], [0.25, 1]] as const) {
    t += dt;
    board.push({ t, pelvis: [-1.5 - o * 0.08, STAND - 0.04, 0.03 + o * 0.05], yaw: yIn + o * 0.35, pitch: 0.06, hands: [handle(o), null], feet: [[-1.55, 0, -0.09], [-1.55, 0, 0.15]], door: o });
  }
  const seat: V3 = [-0.42, 0.72, 0.13];
  const feetD: [V3, V3] = [[-0.3, 0.44, 0.78], [-0.54, 0.44, 0.78]];
  t += 0.45; // berbalik membelakangi kursi, kaki kiri masuk
  board.push({ t, pelvis: [-1.25, STAND - 0.1, 0.13], yaw: Math.PI * 0.15, pitch: 0.2, hands: [[-0.88, 1.72, 0.43], null], feet: [[-0.75, 0.44, 0.53], [-1.45, 0, 0.08]], door: 1 });
  t += 0.55; // duduk turun ke kursi
  board.push({ t, pelvis: [-0.75, 0.82, 0.13], yaw: 0.25, pitch: 0.25, hands: [[-0.86, 1.6, 0.48], null], feet: [[-0.55, 0.44, 0.63], [-1.3, 0, 0.23]], door: 1, sit: true });
  t += 0.5; // kaki kanan ikut masuk
  board.push({ t, pelvis: seat, yaw: 0, pitch: 0.05, hands: [null, null], feet: feetD, door: 1, sit: true });
  t += 0.4; // tutup pintu (tangan kanan)
  board.push({ t, pelvis: seat, yaw: -0.3, pitch: 0.12, hands: [null, handle(0.6)], feet: feetD, door: 0.6, sit: true });
  t += 0.35;
  board.push({ t, pelvis: seat, yaw: 0, hands: [null, handle(0)], feet: feetD, door: 0, sit: true });
  t += 0.35;
  const wc: V3 = [-0.42, 1.06, 0.69];
  board.push({ t, pelvis: seat, yaw: 0, hands: [[wc[0] + 0.16, wc[1] + 0.05, wc[2] - 0.03], [wc[0] - 0.16, wc[1] + 0.05, wc[2] - 0.03]], feet: feetD, door: 0, sit: true });
  return { root, body, wheels, flag: fg, beacon, access: { frame: body, door, doorOpen: 1.15, board, wheel: { pivot: wheelPivot, center: wc, r: 0.19 }, sticks: null } };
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
  boomPivot: new THREE.Vector3(0.35, 0.95, 1.6),
  boomL: 7.0,
  stickL: 3.4,
};
/** Titik lokal bucket: ujung gigi (dipakai physics gali) & titik berat bucket. */
export const BUCKET_TIP = new THREE.Vector3(0, -0.95, 1.62);
export const BUCKET_COM = new THREE.Vector3(0, -0.15, 0.9);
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
export function buildExcavator(unit = 'EX 03'): ExcavatorModel {
  const M = vehicleMats();
  const root = new THREE.Group();
  root.name = 'Excavator';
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
  // pijakan naik di rangka rantai kiri (depan kabin)
  bx(M.deck, 0.4, 0.05, 0.5, EXC.gauge / 2 + 0.55, 0.62, 0.7, under);
  bx(M.black, 0.06, 0.62, 0.06, EXC.gauge / 2 + 0.55, 0.31, 0.47, under);
  bx(M.black, 0.06, 0.62, 0.06, EXC.gauge / 2 + 0.55, 0.31, 0.93, under);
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
    tube(M.yellowClean, 0.03, new THREE.Vector3(x, 2.05, -2.2), new THREE.Vector3(x, 2.05, -0.2), house);
  }
  bx(M.yellow, 1.2, 1.0, 1.4, -1.0, 0.75, 1.05, house);
  bx(M.deck, 1.25, 0.04, 1.45, -1.0, 1.27, 1.05, house);
  // kabin kiri-depan (rangka + kaca, interior terlihat) + FOPS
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
  tube(M.yellowClean, 0.025, new THREE.Vector3(CW / 2 + 0.06, 0.4, -CD / 2 + 0.05), new THREE.Vector3(CW / 2 + 0.06, 1.5, -CD / 2 + 0.05), cab); // pegangan pilar belakang
  for (let i = 0; i < 4; i++) bx(M.black, CW + 0.05, 0.05, 0.06, 0, CH + 0.1, -0.75 + i * 0.5, cab);
  for (const sx of [-0.55, 0.55]) bx(M.black, 0.06, 0.05, CD, sx, CH + 0.1, 0, cab);
  const beacon = cy(M.beacon, 0.1, 0.16, -0.3, CH + 0.2, -0.5, cab, 'y', 12);
  bx(M.headlight, 0.18, 0.14, 0.08, 0.3, CH + 0.05, 0.9, cab);
  const num = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), texMat(unitNumber(unit), { rough: 0.5 }));
  num.position.set(0, 0.95, -3.37);
  num.rotation.y = Math.PI;
  house.add(num);
  // ── boom (box section melengkung)
  const boom = new THREE.Group();
  boom.position.copy(EXC.boomPivot);
  house.add(boom);
  profile(M.yellow, [[-0.35, -0.3], [3.6, 0.85], [EXC.boomL + 0.25, 0.05], [EXC.boomL + 0.25, -0.5], [EXC.boomL - 0.2, -0.55], [3.5, 0.2], [-0.2, -0.75]], 0.85, boom, 0.05);
  cy(M.steelDark, 0.25, 1.05, 0, 0, 0, boom, 'x', 14);
  cy(M.steelDark, 0.22, 0.95, 0, -0.1, EXC.boomL, boom, 'x', 14);
  // ── stick (pangkal + ekor di atas pivot untuk silinder stick)
  const stick = new THREE.Group();
  stick.position.set(0, -0.1, EXC.boomL);
  boom.add(stick);
  profile(M.yellow, [[-0.85, 0.45], [-0.55, 0.7], [EXC.stickL, 0.2], [EXC.stickL + 0.12, -0.12], [EXC.stickL - 0.2, -0.3], [-0.5, -0.32]], 0.62, stick, 0.04);
  cy(M.steelDark, 0.16, 0.8, 0, 0, EXC.stickL, stick, 'x', 12);
  // ── bucket BACKHOE: bukaan menghadap mesin (−y lokal saat stick tegak), gigi di ujung menghadap ke mesin saat ditekuk
  const bucket = new THREE.Group();
  bucket.position.set(0, 0, EXC.stickL);
  stick.add(bucket);
  // profil (z, y): punggung di +y, melengkung di ujung, bibir & gigi di sisi −y
  const shell: Array<[number, number]> = [];
  const arc = (a: number, r: number): [number, number] => [0.75 + Math.cos(a) * r, 0.05 + Math.sin(a) * r];
  const a0 = 1.95;
  const a1 = -1.2;
  for (let i = 0; i <= 18; i++) shell.push(arc(a0 + (a1 - a0) * (i / 18), 0.95));
  for (let i = 18; i >= 0; i--) shell.push(arc(a0 + (a1 - a0) * (i / 18), 0.86));
  const side: Array<[number, number]> = [[0.0, 0.0]];
  for (let i = 0; i <= 18; i++) side.push(arc(a0 + (a1 - a0) * (i / 18), 0.95));
  const bucketM = texMat(steelTex(true), { rough: 0.6, metal: 0.6 });
  profile([bucketM, M.yellow], shell, 1.9, bucket, 0.02);
  for (const sx of [-0.96, 0.96]) {
    const sp = profile(M.yellow, side, 0.06, bucket, 0.01);
    sp.position.x = sx;
  }
  // linkage: telinga bucket, H-link & dogbone di punggung (+y)
  for (const sx of [-0.4, 0.4]) bx(M.yellow, 0.08, 0.45, 0.6, sx, 0.25, 0.05, bucket);
  const lip = arc(a1, 0.9);
  bx(M.steelDark, 1.96, 0.1, 0.32, 0, lip[1] - 0.05, lip[0] + 0.05, bucket, 0.9);
  for (let i = 0; i < 5; i++) {
    const tooth = bx(M.steelDark, 0.15, 0.13, 0.42, -0.76 + i * 0.38, BUCKET_TIP.y + 0.12, BUCKET_TIP.z - 0.12, bucket, 0.9);
    tooth.castShadow = true;
  }
  const bl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 1), M.ore);
  bl.scale.set(1.05, 0.65, 0.85);
  bl.position.set(0, -0.35, 0.85);
  bl.visible = false;
  bucket.add(bl);
  const link = cy(M.yellowClean, 0.07, 0.75, 0, 0, 0, bucket, 'y', 8);
  link.position.set(0, 0.45, -0.1);
  // ── silinder hidrolik
  const cyls: Array<{ pa: THREE.Object3D; a: THREE.Vector3; pb: THREE.Object3D; b: THREE.Vector3; barrel: THREE.Mesh; rod: THREE.Mesh; bl: number }> = [];
  const mkCyl = (pa: THREE.Object3D, a: THREE.Vector3, pb: THREE.Object3D, b: THREE.Vector3, r: number, blen: number) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 14), M.yellowClean);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 1, 12), M.chrome);
    barrel.castShadow = rod.castShadow = true;
    house.add(barrel, rod);
    cyls.push({ pa, a, pb, b, barrel, rod, bl: blen });
  };
  for (const sx of [-0.52, 0.52]) mkCyl(house, new THREE.Vector3(0.35 + sx, 0.35, 0.9), boom, new THREE.Vector3(sx, -0.6, 3.1), 0.17, 2.3);
  mkCyl(boom, new THREE.Vector3(0, 0.95, 3.4), stick, new THREE.Vector3(0, 0.65, -0.75), 0.18, 2.6);
  mkCyl(stick, new THREE.Vector3(0, 0.6, -0.3), bucket, new THREE.Vector3(0, 0.6, -0.1), 0.15, 2.0);
  const wa = new THREE.Vector3();
  const wb = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const inv = new THREE.Matrix4();
  const updateCylinders = () => {
    root.updateMatrixWorld(true);
    inv.copy(house.matrixWorld).invert();
    for (const c of cyls) {
      wa.copy(c.a).applyMatrix4(c.pa.matrixWorld).applyMatrix4(inv);
      wb.copy(c.b).applyMatrix4(c.pb.matrixWorld).applyMatrix4(inv);
      const L = wa.distanceTo(wb);
      dir.subVectors(wb, wa).normalize();
      const blen = Math.min(L - 0.1, c.bl);
      c.barrel.scale.set(1, Math.max(0.05, blen), 1);
      c.barrel.position.copy(wa).addScaledVector(dir, blen / 2);
      c.barrel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const rlen = Math.max(0.1, L - blen + 0.25);
      c.rod.scale.set(1, rlen, 1);
      c.rod.position.copy(wb).addScaledVector(dir, -rlen / 2);
      c.rod.quaternion.copy(c.barrel.quaternion);
    }
  };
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
  // ── jalur naik (frame = house; house harus lurus ke depan): tanah → pijakan rangka → atas rantai → kabin → duduk
  // titik dalam ruang house: y_house = y_dunia − housePivotY
  const Y = (y: number) => y - EXC.housePivotY;
  const dX = 1.05 + CW / 2; // muka pintu (x)
  const hingeZ = 1.05 + CD / 2 - 0.05;
  const handle = (o: number): V3 => {
    const a = -1.7 * o;
    const lx = 0.06;
    const lz = -0.8;
    return [dX + lx * Math.cos(a) + lz * Math.sin(a), Y(1.42 + 0.25 + 0.85), hingeZ - lx * Math.sin(a) + lz * Math.cos(a)];
  };
  const grabRear: V3 = [dX + 0.06, Y(1.42 + 0.25 + 1.2), 1.05 - CD / 2 + 0.05];
  const yIn = -Math.PI / 2; // menghadap −x (ke mesin)
  const stepP: V3 = [EXC.gauge / 2 + 0.55, Y(0.62), 0.7];
  const trackTop: V3 = [EXC.gauge / 2 + 0.05, Y(EXC.trackH), 0.6];
  const floorY = Y(1.42 + 0.25 + 0.08);
  const board: BoardKey[] = [];
  let t = 0;
  board.push({ t, pelvis: [2.6, Y(STAND - 0.03), 0.6], yaw: yIn, hands: [null, null], feet: [[2.6, Y(0), 0.48], [2.6, Y(0), 0.72]] });
  for (const [dt, o] of [[0.45, 0], [0.3, 0.45], [0.3, 0.85], [0.25, 1]] as const) {
    t += dt;
    board.push({ t, pelvis: [2.6 + o * 0.05, Y(STAND - 0.04), 0.6], yaw: yIn - o * 0.3, pitch: 0.08, hands: [handle(o), null], feet: [[2.6, Y(0), 0.48], [2.6, Y(0), 0.72]], door: o });
  }
  t += 0.55; // tangan ke pegangan pilar, kaki kanan ke pijakan rangka (3 titik kontak)
  board.push({ t, pelvis: [2.45, Y(0.62 + STAND - 0.3), 0.62], yaw: yIn, pitch: 0.2, head: -0.1, hands: [grabRear, [dX + 0.06, Y(2.3), hingeZ - 0.05]], feet: [[2.62, Y(0), 0.48], [stepP[0], stepP[1], 0.78]], door: 1 });
  t += 0.6; // kaki kiri naik ke atas rantai
  board.push({ t, pelvis: [2.2, Y(EXC.trackH + STAND - 0.25), 0.6], yaw: yIn, pitch: 0.18, hands: [grabRear, [dX + 0.06, Y(2.4), hingeZ - 0.05]], feet: [[trackTop[0] + 0.15, trackTop[1], 0.45], [stepP[0], stepP[1], 0.78]], door: 1 });
  t += 0.55; // kaki kanan ke atas rantai, berdiri
  board.push({ t, pelvis: [1.95, Y(EXC.trackH + STAND - 0.06), 0.62], yaw: yIn, pitch: 0.1, hands: [grabRear, [dX + 0.06, Y(2.45), hingeZ - 0.05]], feet: [[trackTop[0] + 0.15, trackTop[1], 0.45], [trackTop[0], trackTop[1], 0.75]], door: 1 });
  t += 0.6; // melangkah masuk lantai kabin
  board.push({ t, pelvis: [1.55, floorY + STAND - 0.28, 0.65], yaw: yIn, pitch: 0.4, head: 0.3, hands: [[dX - 0.05, Y(3.1), 0.4], null], feet: [[trackTop[0] + 0.1, trackTop[1], 0.45], [1.2, floorY, 0.75]], door: 1 });
  t += 0.5;
  board.push({ t, pelvis: [1.15, floorY + STAND - 0.15, 0.7], yaw: -Math.PI / 4, pitch: 0.15, hands: [null, null], feet: [[1.35, floorY, 0.5], [1.0, floorY, 0.85]], door: 1 });
  // duduk menghadap depan
  const seat: V3 = [1.05, Y(1.42 + 0.25 + 0.62), 0.78];
  const feetD: [V3, V3] = [[1.17, floorY, 1.5], [0.93, floorY, 1.5]];
  t += 0.55;
  board.push({ t, pelvis: [1.05, seat[1] + 0.2, 0.85], yaw: 0, pitch: 0.25, hands: [null, null], feet: feetD, door: 1, sit: true });
  t += 0.45;
  board.push({ t, pelvis: seat, yaw: 0, hands: [null, null], feet: feetD, door: 1, sit: true });
  // tutup pintu (tangan kiri — pintu di kiri operator)
  t += 0.45;
  board.push({ t, pelvis: seat, yaw: 0.35, pitch: 0.12, hands: [handle(0.55), null], feet: feetD, door: 0.55, sit: true });
  t += 0.4;
  board.push({ t, pelvis: seat, yaw: 0, hands: [handle(0), null], feet: feetD, door: 0, sit: true });
  t += 0.35;
  const knob = (sx: number): V3 => [1.05 + sx * 0.36, Y(1.42 + 0.25 + 0.66 + 0.2), 1.05 + 0.02];
  board.push({ t, pelvis: seat, yaw: 0, hands: [knob(1), knob(-1)], feet: feetD, door: 0, sit: true });
  return {
    root, under, house, boom, stick, bucket, bucketLoad: bl, tracks, beacon, updateCylinders, bucketTip,
    access: { frame: house, door, doorOpen: -1.7, board, wheel: null, sticks: [sticks[0], sticks[1]] },
  };
}
