/**
 * nucleonVehicles.ts — Model 3D Kendaraan Darat & Pesawat Bandara Berdetail Penuh + Spesifikasi Fisika `WheeledSpec`.
 *
 * Konvensi sumbu lokal kendaraan (selaras `vehicleModels.ts` & `vehiclePhysics.ts`):
 *   +z = depan, +y = atas, +x = kiri. Setir kanan (RHD, pintu pengemudi di sisi -x).
 * Setiap model memiliki lekuk rumah roda (wheel-arch cutout), pilar kabin, pintu terpisah berengsel,
 * interior penuh (jok kulit berjahit, dasbor OLED, setir), kisi gril, lampu proyektor, serta ban 40-segmen + kaliper rem.
 */
import * as THREE from 'three';
import { mergeSiblings, partsOf } from '../merge';
import {
  paintTex,
  paintBump,
  steelTex,
  glassTex,
  rubberTex,
  tireTread,
  tireTreadBump,
  tireSide,
  tankPanelTex,
  corrugatedTex,
  texMat,
} from './textures';
import {
  quiltedLeatherTex,
  carbonFiberTex,
  carGrilleMeshTex,
  lampOpticTex,
  oledDashTex,
  aircraftFuselageTex,
  chronometerDialTex,
  smartphoneScreenTex,
  yachtHullTex,
  cedarWoodSlatTex,
  infinityPoolWaterTex,
  helipadRoofTex,
  licensePlateTex,
  nwTexMat,
} from '../nucleonTextures';
import type { BoardKey, V3, VehicleAccess, WheelVis } from './vehicleModels';
import type { WheeledSpec } from './vehiclePhysics';

export interface RoadVehicleModel {
  root: THREE.Group;
  body: THREE.Group;
  wheels: WheelVis[];
  access: VehicleAccess;
  turnSignals?: { left: THREE.MeshStandardMaterial; right: THREE.MeshStandardMaterial };
}

const STAND = 0.95;

/** Lebur potongan bodi yang diam. Roda, pintu, dan bagian lain yang disebut modelnya tetap terpisah. */
function finished(model: RoadVehicleModel): RoadVehicleModel {
  mergeSiblings(model.root, partsOf({ ...model, root: null, body: null }));
  return model;
}

function wheelMountY(restCenterY: number, travel: number, hz: number): number {
  const sag = 9.81 / Math.pow(2 * Math.PI * hz, 2);
  return restCenterY + travel - sag;
}

function standFeet(cx: number, y: number, cz: number, yaw: number, half = 0.11): [V3, V3] {
  const lx = Math.cos(yaw) * half;
  const lz = -Math.sin(yaw) * half;
  return [
    [cx + lx, y, cz + lz],
    [cx - lx, y, cz - lz],
  ];
}

function bx(
  m: THREE.Material | THREE.Material[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  p: THREE.Object3D,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z);
  me.rotation.set(rx, ry, rz);
  me.castShadow = true;
  me.receiveShadow = true;
  p.add(me);
  return me;
}

function cy(
  m: THREE.Material | THREE.Material[],
  r: number,
  len: number,
  x: number,
  y: number,
  z: number,
  p: THREE.Object3D,
  axis: 'x' | 'y' | 'z' = 'y',
  seg = 20,
  r2 = r
): THREE.Mesh {
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, len, seg), m);
  me.position.set(x, y, z);
  if (axis === 'x') me.rotation.z = Math.PI / 2;
  if (axis === 'z') me.rotation.x = Math.PI / 2;
  me.castShadow = true;
  me.receiveShadow = true;
  p.add(me);
  return me;
}

function tube(m: THREE.Material, r: number, a: THREE.Vector3, b: THREE.Vector3, p: THREE.Object3D, seg = 10): THREE.Mesh {
  const L = Math.max(0.01, a.distanceTo(b));
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, seg), m);
  me.position.copy(a).add(b).multiplyScalar(0.5);
  me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  me.castShadow = true;
  me.receiveShadow = true;
  p.add(me);
  return me;
}

/** Extrude profil samping [z, y] dengan pemetaan UV triplanar agar tekstur cat tidak meregang di kap/atap. */
function profile(
  m: THREE.Material | THREE.Material[],
  pts: Array<[number, number]>,
  w: number,
  p: THREE.Object3D,
  bevel = 0.035
): THREE.Mesh {
  const s = new THREE.Shape();
  pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: w,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: 12,
  });
  g.translate(0, 0, -w / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  const pos = g.attributes.position as THREE.BufferAttribute;
  const nrm = g.attributes.normal as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nrm.getX(i));
    const ny = Math.abs(nrm.getY(i));
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    if (nx > 0.55) uv.setXY(i, pz / 2.6, py / 2.6);
    else if (ny > 0.55) uv.setXY(i, px / 2.6, pz / 2.6);
    else uv.setXY(i, px / 2.6, py / 2.6);
  }
  uv.needsUpdate = true;
  const me = new THREE.Mesh(g, m);
  me.castShadow = true;
  me.receiveShadow = true;
  p.add(me);
  return me;
}

function wheelArch(zc: number, baseY: number, r: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    pts.push([zc + Math.cos(a) * r, baseY + Math.sin(a) * r]);
  }
  return pts;
}

/* ═══════════════════════ Material Bersama Kendaraan Jalan Raya ═══════════════════════ */

let COMMON_CAR_MATS: Omit<CarMats, 'paint'> | null = null;
const PAINT_MAT_CACHE = new Map<number, THREE.MeshStandardMaterial>();
let SHARED_TIRE_PAIR: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] | null = null;
const RIM_MAT_CACHE = new Map<number, THREE.MeshStandardMaterial>();

function makeSharedCarMats(paintHex: number, tag: string) {
  const pb = paintBump();
  if (!COMMON_CAR_MATS) {
    const glass = texMat(glassTex(), { rough: 0.06, metal: 0.48 });
    glass.transparent = true;
    glass.opacity = 0.42;
    glass.depthWrite = false;
    COMMON_CAR_MATS = {
      paintMatte: texMat(paintTex(0x1f242c, 0.1, 'carMatte'), { rough: 0.58, metal: 0.25 }),
      chrome: texMat(steelTex(false), { rough: 0.18, metal: 0.85, color: 0xeaf0f6 }),
      steelDark: texMat(steelTex(true), { rough: 0.48, metal: 0.65 }),
      carbon: nwTexMat(carbonFiberTex(), { rough: 0.35, metal: 0.25, repeat: [6, 6] }),
      rubber: texMat(rubberTex(), { rough: 0.9, metal: 0 }),
      leather: nwTexMat(quiltedLeatherTex(0x28211e), { rough: 0.72, metal: 0.04, repeat: [2, 2] }),
      leatherTan: nwTexMat(quiltedLeatherTex(0x6b442b), { rough: 0.72, metal: 0.04, repeat: [2, 2] }),
      glass,
      grilleSlats: nwTexMat(carGrilleMeshTex(true), { rough: 0.36, metal: 0.7 }),
      grilleMesh: nwTexMat(carGrilleMeshTex(false), { rough: 0.5, metal: 0.55 }),
      headlight: nwTexMat(lampOpticTex(false), { rough: 0.18, metal: 0.25, emissive: 0xfff4dc, emissiveIntensity: 0.35 }),
      taillight: nwTexMat(lampOpticTex(true), { rough: 0.22, metal: 0.2, emissive: 0x991b1b, emissiveIntensity: 0.45 }),
      caliper: texMat(paintTex(0xdc2626, 0.05, 'carCal'), { rough: 0.35, metal: 0.45 }),
      brakeDisc: texMat(steelTex(false), { rough: 0.38, metal: 0.82, color: 0xcbd5e1 }),
    };
  }
  let paint = PAINT_MAT_CACHE.get(paintHex);
  if (!paint) {
    paint = texMat(paintTex(paintHex, 0.015, `p_gloss_${paintHex.toString(16)}_${tag.slice(0, 3)}`), {
      rough: 0.16,
      metal: 0.52,
      bump: pb,
      bumpScale: 0.03,
    });
    PAINT_MAT_CACHE.set(paintHex, paint);
  }
  return { paint, ...COMMON_CAR_MATS };
}
interface CarMats {
  paint: THREE.MeshStandardMaterial;
  paintMatte: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  carbon: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  leatherTan: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  grilleSlats: THREE.MeshStandardMaterial;
  grilleMesh: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  taillight: THREE.MeshStandardMaterial;
  caliper: THREE.MeshStandardMaterial;
  brakeDisc: THREE.MeshStandardMaterial;
}

function buildSportWheel(
  M: CarMats,
  r: number,
  w: number,
  rimColor: number,
  rimR: number,
  mirror: boolean
): WheelVis {
  const steer = new THREE.Group();
  const spin = new THREE.Group();
  steer.add(spin);
  if (!SHARED_TIRE_PAIR) {
    SHARED_TIRE_PAIR = [
      texMat(tireTread(28), { rough: 0.88, metal: 0, bump: tireTreadBump(28), bumpScale: 2.2 }),
      texMat(tireSide(), { rough: 0.84, metal: 0 }),
    ];
  }
  const [tread, side] = SHARED_TIRE_PAIR;
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w * 0.88, 40, 1), [tread, side, side]);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  spin.add(tire);
  for (const sx of [-1, 1]) {
    const tor = new THREE.Mesh(new THREE.TorusGeometry(r - w * 0.12, w * 0.13, 10, 40), M.rubber);
    tor.rotation.y = Math.PI / 2;
    tor.position.x = sx * (w / 2 - w * 0.09);
    spin.add(tor);
  }
  let rimM = RIM_MAT_CACHE.get(rimColor);
  if (!rimM) {
    rimM = texMat(paintTex(0xe2e8f0, 0.04, `rim_alloy_${rimColor.toString(16)}`), { rough: 0.22, metal: 0.78 });
    RIM_MAT_CACHE.set(rimColor, rimM);
  }
  const sOut = mirror ? -1 : 1;
  // Barrel dalam gelap + cakram rem berventilasi + kaliper rem merah terlihat jelas di balik jari-jari velg
  const well = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.96, rimR * 0.96, 0.014, 32), M.paintMatte);
  well.rotation.z = Math.PI / 2;
  well.position.x = sOut * (w * 0.445);
  spin.add(well);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.76, rimR * 0.76, 0.016, 28), M.brakeDisc);
  disc.rotation.z = Math.PI / 2;
  disc.position.x = sOut * (w * 0.456);
  steer.add(disc);
  bx(M.caliper, 0.032, rimR * 0.48, rimR * 0.28, sOut * (w * 0.464), rimR * 0.3, -rimR * 0.34, steer, 0.45);
  const rimLip = new THREE.Mesh(new THREE.TorusGeometry(rimR * 0.98, 0.02, 10, 32), M.chrome);
  rimLip.rotation.y = Math.PI / 2;
  rimLip.position.x = sOut * (w * 0.485);
  spin.add(rimLip);
  // 5-twin-spoke machined silver alloy spokes (10 jari-jari tipis berkilau di sisi luar dinding ban)
  const faceX = sOut * (w * 0.482);
  const spokeLen = rimR * 0.88;
  for (let i = 0; i < 5; i++) {
    for (const pairOff of [-0.15, 0.15]) {
      const a = (i / 5) * Math.PI * 2 + pairOff;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.018, spokeLen, 0.024), rimM);
      sp.position.set(faceX, Math.cos(a) * spokeLen * 0.47, Math.sin(a) * spokeLen * 0.47);
      sp.rotation.x = a;
      spin.add(sp);
    }
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.24, rimR * 0.28, 0.03, 18), M.chrome);
  hub.rotation.z = Math.PI / 2;
  hub.position.x = sOut * (w * 0.485);
  spin.add(hub);
  const lockNut = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.11, rimR * 0.11, 0.024, 6), M.caliper);
  lockNut.rotation.z = Math.PI / 2;
  lockNut.position.x = sOut * (w * 0.502);
  spin.add(lockNut);
  return { steer, spin };
}

function buildCarAccess(
  W: number,
  doorZFront: number,
  seatZ: number,
  seatY: number,
  wheelCenter: V3
): { board: BoardKey[]; exit: BoardKey[] } {
  const hx = -W / 2;
  const hz = doorZFront;
  const handleOut = (o: number): V3 => {
    const a = 1.12 * o;
    const lx = -0.04;
    const lz = -0.56;
    return [hx + lx * Math.cos(a) + lz * Math.sin(a), seatY + 0.36, hz - lx * Math.sin(a) + lz * Math.cos(a)];
  };
  const handleIn = (o: number): V3 => {
    const a = 1.12 * o;
    const lx = 0.05;
    const lz = -0.48;
    return [hx + lx * Math.cos(a) + lz * Math.sin(a), seatY + 0.32, hz - lx * Math.sin(a) + lz * Math.cos(a)];
  };
  const yIn = Math.PI / 2;
  const seat: V3 = [-0.42, seatY, seatZ];
  const feetD: [V3, V3] = [
    [-0.31, seatY - 0.24, seatZ + 0.62],
    [-0.53, seatY - 0.24, seatZ + 0.62],
  ];
  const wheelHands: [V3, V3] = [
    [wheelCenter[0] + 0.15, wheelCenter[1] + 0.04, wheelCenter[2] - 0.02],
    [wheelCenter[0] - 0.15, wheelCenter[1] + 0.04, wheelCenter[2] - 0.02],
  ];

  const board: BoardKey[] = [
    { t: 0, pelvis: [-1.52, STAND - 0.03, seatZ - 0.06], yaw: yIn, hands: [null, null], feet: standFeet(-1.52, 0, seatZ - 0.06, yIn), door: 0 },
  ];
  let t = 0;
  for (const [dt, o] of [[0.24, 0], [0.22, 0.5], [0.2, 1]] as const) {
    t += dt;
    board.push({
      t,
      pelvis: [-1.48 - o * 0.07, STAND - 0.04, seatZ - 0.04 + o * 0.05],
      yaw: yIn + o * 0.32,
      pitch: 0.08,
      hands: [handleOut(o), null],
      feet: standFeet(-1.5, 0, seatZ - 0.04, yIn),
      door: o,
    });
  }
  t += 0.34;
  board.push({
    t,
    pelvis: [-0.88, seatY + 0.16, seatZ],
    yaw: 0.22,
    pitch: 0.28,
    head: 0.2,
    hands: [[-0.78, seatY + 0.64, seatZ + 0.32], null],
    feet: [[-0.5, seatY - 0.24, seatZ + 0.45], [-1.32, 0, seatZ + 0.1]],
    door: 1,
    sit: true,
  });
  t += 0.3;
  board.push({ t, pelvis: seat, yaw: 0, pitch: 0.05, hands: [null, null], feet: feetD, door: 1, sit: true });
  t += 0.24;
  board.push({ t, pelvis: seat, yaw: -0.25, pitch: 0.1, hands: [null, handleIn(0.5)], feet: feetD, door: 0.5, sit: true });
  t += 0.22;
  board.push({ t, pelvis: seat, yaw: 0, hands: [null, handleIn(0)], feet: feetD, door: 0, sit: true });
  t += 0.2;
  board.push({ t, pelvis: seat, yaw: 0, hands: wheelHands, feet: feetD, door: 0, sit: true });

  const yOut = -Math.PI / 2;
  const exit: BoardKey[] = [];
  let te = 0;
  exit.push({ t: te, pelvis: seat, yaw: 0, hands: wheelHands, feet: feetD, door: 0, sit: true });
  for (const [dt, o] of [[0.2, 0.1], [0.22, 0.55], [0.2, 1]] as const) {
    te += dt;
    exit.push({ t: te, pelvis: seat, yaw: -0.2 * o, hands: [null, handleIn(o)], feet: feetD, door: o, sit: true });
  }
  te += 0.32;
  exit.push({
    t: te,
    pelvis: [-1.15, STAND - 0.16, seatZ - 0.04],
    yaw: yOut * 0.72,
    pitch: 0.18,
    hands: [[-0.82, seatY + 0.62, seatZ + 0.3], null],
    feet: [[-0.82, 0, seatZ + 0.06], [-1.42, 0, seatZ - 0.12]],
    door: 1,
  });
  te += 0.28;
  exit.push({
    t: te,
    pelvis: [-1.52, STAND - 0.03, seatZ - 0.06],
    yaw: yOut,
    hands: [null, null],
    feet: standFeet(-1.52, 0, seatZ - 0.06, yOut),
    door: 0.45,
  });
  te += 0.24;
  exit.push({
    t: te,
    pelvis: [-1.56, STAND - 0.03, seatZ - 0.06],
    yaw: yOut,
    hands: [null, null],
    feet: standFeet(-1.56, 0, seatZ - 0.06, yOut),
    door: 0,
  });

  return { board, exit };
}

function buildInteriorAndGlass(
  body: THREE.Group,
  M: CarMats,
  W: number,
  seatMat: THREE.Material,
  dashMode: 'gt' | 'nucleon' | 'ev' | 'sedan',
  opts: {
    seatY: number;
    seatZ: number;
    roofY: number;
    roofZ0: number;
    roofZ1: number;
    hoodZ: number;
    trunkZ: number;
    beltY: number;
    twoRow?: boolean;
  }
): { door: THREE.Group; wheelPivot: THREE.Group; wc: V3 } {
  const { seatY, seatZ, roofY, roofZ0, roofZ1, hoodZ, trunkZ, beltY, twoRow } = opts;

  // Lantai kabin, konsol tengah karbon miring bertingkat, & dasbor kulit rendah berkontur
  bx(M.paintMatte, W - 0.24, 0.05, Math.max(2.0, hoodZ - trunkZ), 0, 0.3, (hoodZ + trunkZ) * 0.5, body);
  // Konsol terowongan tengah karbon + sandaran lengan kulit tan + tuas transmisi & tombol putar mode
  bx(M.carbon, 0.24, 0.26, 1.38, 0, seatY - 0.04, seatZ + 0.34, body);
  bx(seatMat, 0.22, 0.06, 0.52, 0, seatY + 0.11, seatZ - 0.08, body);
  bx(M.chrome, 0.035, 0.12, 0.035, 0, seatY + 0.15, seatZ + 0.34, body, 0.18);
  cy(M.leather, 0.026, 0.06, 0, seatY + 0.21, seatZ + 0.36, body, 'x', 12);
  cy(M.chrome, 0.032, 0.02, 0, seatY + 0.1, seatZ + 0.2, body, 'y', 16);

  // Dasbor berlapis rendah (tidak menutupi kaca depan) + lis trim krom + 4 kisi AC
  bx(M.leather, W - 0.2, 0.16, 0.34, 0, seatY + 0.23, hoodZ - 0.22, body);
  bx(M.carbon, W - 0.22, 0.04, 0.36, 0, seatY + 0.14, hoodZ - 0.23, body);
  bx(M.chrome, W - 0.24, 0.014, 0.02, 0, seatY + 0.21, hoodZ - 0.4, body);
  // Hooded instrument binnacle di depan pengemudi
  bx(M.leather, 0.48, 0.14, 0.22, -0.42, seatY + 0.32, hoodZ - 0.29, body);
  for (const vx of [-0.74, -0.14, 0.14, 0.74]) {
    cy(M.chrome, 0.032, 0.03, vx, seatY + 0.24, hoodZ - 0.39, body, 'z', 14);
    cy(M.paintMatte, 0.024, 0.032, vx, seatY + 0.24, hoodZ - 0.392, body, 'z', 14);
  }
  // Pedal gas & rem aluminium di ruang kaki pengemudi
  bx(M.chrome, 0.06, 0.13, 0.02, -0.34, 0.42, hoodZ - 0.12, body, -0.45);
  bx(M.chrome, 0.08, 0.1, 0.02, -0.46, 0.43, hoodZ - 0.12, body, -0.45);

  // Layar kluster OLED dasbor menghadap pengemudi (-z) + Layar Infotainment Tengah + Jam Kronometer Analog
  const dashMat = nwTexMat(oledDashTex(dashMode), { rough: 0.2, metal: 0.1, emissive: 0x1e293b, emissiveIntensity: 0.65 });
  const dashScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.11), dashMat);
  dashScreen.position.set(-0.42, seatY + 0.31, hoodZ - 0.405);
  dashScreen.rotation.y = Math.PI;
  dashScreen.rotation.x = 0.16;
  body.add(dashScreen);

  const infoScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.13), dashMat);
  infoScreen.position.set(0, seatY + 0.22, hoodZ - 0.405);
  infoScreen.rotation.y = Math.PI;
  infoScreen.rotation.x = 0.26;
  body.add(infoScreen);

  if (dashMode === 'gt') {
    const chronoMat = nwTexMat(chronometerDialTex(), { rough: 0.22, metal: 0.3, emissive: 0x334155, emissiveIntensity: 0.4 });
    // Dudukan pahatan kronometer di puncak tengah dasbor
    bx(M.leather, 0.12, 0.06, 0.11, 0, seatY + 0.32, hoodZ - 0.32, body);
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.038, 24), M.chrome);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(0, seatY + 0.35, hoodZ - 0.35);
    body.add(bezel);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.039, 24), chronoMat);
    dial.position.set(0, seatY + 0.35, hoodZ - 0.371);
    dial.rotation.y = Math.PI;
    body.add(dial);
  }

  // Kaca spion tengah kabin bertangkai + sepasang sun-visor tipis
  tube(M.paintMatte, 0.008, new THREE.Vector3(0, roofY - 0.01, roofZ1 - 0.02), new THREE.Vector3(0, roofY - 0.08, roofZ1 - 0.06), body, 6);
  bx(M.paintMatte, 0.21, 0.052, 0.024, 0, roofY - 0.085, roofZ1 - 0.065, body);
  bx(M.chrome, 0.19, 0.042, 0.01, 0, roofY - 0.085, roofZ1 - 0.078, body);
  for (const sx of [-0.42, 0.42]) bx(M.paintMatte, 0.36, 0.015, 0.14, sx, roofY - 0.04, roofZ1 - 0.08, body, 0.12);

  // Jok sport GT berpahatan penyangga paha & bahu (side bolsters) + headrest terintegrasi
  for (const sx of [-0.42, 0.42]) {
    bx(seatMat, 0.44, 0.1, 0.5, sx, seatY - 0.03, seatZ, body);
    bx(seatMat, 0.42, 0.58, 0.1, sx, seatY + 0.29, seatZ - 0.24, body, -0.18);
    // Side bolsters paha & punggung
    for (const bs of [-1, 1]) {
      bx(seatMat, 0.08, 0.14, 0.48, sx + bs * 0.22, seatY + 0.01, seatZ, body, 0, 0, bs * 0.25);
      bx(seatMat, 0.08, 0.52, 0.15, sx + bs * 0.21, seatY + 0.28, seatZ - 0.2, body, -0.18, bs * 0.22, 0);
    }
    bx(seatMat, 0.22, 0.2, 0.09, sx, seatY + 0.65, seatZ - 0.3, body, -0.06);
  }
  if (twoRow) {
    bx(seatMat, W - 0.36, 0.12, 0.46, 0, seatY - 0.02, seatZ - 0.85, body);
    bx(seatMat, W - 0.38, 0.54, 0.11, 0, seatY + 0.28, seatZ - 1.09, body, -0.16);
  }

  // Roda kemudi sport 3-palang dengan paddle shifters & hub logo (setir kanan)
  const wc: V3 = [-0.42, seatY + 0.34, seatZ + 0.48];
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(...wc);
  wheelPivot.rotation.x = -0.44;
  body.add(wheelPivot);
  wheelPivot.add(new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.022, 12, 32), M.leather));
  // Strip merah penanda titik atas jam 12 di lingkar kemudi sport
  bx(M.caliper, 0.018, 0.048, 0.048, 0, 0.175, 0, wheelPivot);
  cy(M.leather, 0.056, 0.036, 0, 0, -0.005, wheelPivot, 'z', 18);
  cy(M.chrome, 0.022, 0.04, 0, 0, -0.01, wheelPivot, 'z', 14);
  bx(M.chrome, 0.31, 0.028, 0.022, 0, 0, 0, wheelPivot);
  bx(M.chrome, 0.032, 0.16, 0.022, 0, -0.08, 0, wheelPivot);
  // Paddle shifters aluminium di belakang setir
  for (const ps of [-1, 1]) bx(M.chrome, 0.038, 0.095, 0.012, ps * 0.115, 0.025, 0.032, wheelPivot);
  tube(M.steelDark, 0.028, new THREE.Vector3(wc[0], wc[1], wc[2]), new THREE.Vector3(wc[0], wc[1] - 0.07, wc[2] + 0.26), body);

  // Bilah wiper di pangkal kaca depan
  for (const wx of [-0.36, 0.24]) {
    bx(M.paintMatte, 0.56, 0.016, 0.022, wx, beltY + 0.015, hoodZ - 0.11, body, 0, 0.12, 0.06);
  }

  // Atap & pilar A/B/C ramping + panel kaca atap panoramik
  const roofLen = roofZ1 - roofZ0;
  const roofCenterZ = (roofZ0 + roofZ1) * 0.5;
  bx(M.paint, W - 0.28, 0.05, roofLen, 0, roofY, roofCenterZ, body);
  // Lis atap krom kanan-kiri
  for (const sx of [-1, 1]) {
    bx(M.chrome, 0.025, 0.02, roofLen + 0.18, sx * (W / 2 - 0.14), roofY + 0.015, roofCenterZ, body);
  }
  const sunGlass = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.52, roofLen * 0.7), M.glass);
  sunGlass.rotation.x = -Math.PI / 2;
  sunGlass.position.set(0, roofY + 0.028, roofCenterZ);
  body.add(sunGlass);

  for (const sx of [-1, 1]) {
    tube(M.paintMatte, 0.034, new THREE.Vector3(sx * (W / 2 - 0.08), beltY, hoodZ - 0.1), new THREE.Vector3(sx * (W / 2 - 0.16), roofY, roofZ1), body);
    tube(M.paintMatte, 0.032, new THREE.Vector3(sx * (W / 2 - 0.06), beltY, seatZ - 0.32), new THREE.Vector3(sx * (W / 2 - 0.15), roofY, seatZ - 0.35), body);
    tube(M.paint, 0.048, new THREE.Vector3(sx * (W / 2 - 0.08), beltY, trunkZ + 0.18), new THREE.Vector3(sx * (W / 2 - 0.16), roofY, roofZ0), body);
  }

  // Kaca depan & kaca belakang miring presisi
  const wsVec = new THREE.Vector3(0, roofY - beltY, roofZ1 - (hoodZ - 0.1));
  const wsLen = wsVec.length();
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.32, wsLen), M.glass);
  ws.position.set(0, (beltY + roofY) * 0.5, (hoodZ - 0.1 + roofZ1) * 0.5);
  ws.rotation.x = -Math.atan2(Math.abs(wsVec.z), wsVec.y);
  body.add(ws);

  const rwVec = new THREE.Vector3(0, roofY - beltY, (trunkZ + 0.18) - roofZ0);
  const rwLen = rwVec.length();
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.34, rwLen), M.glass);
  rw.position.set(0, (beltY + roofY) * 0.5, (roofZ0 + trunkZ + 0.18) * 0.5);
  rw.rotation.x = Math.atan2(Math.abs(rwVec.z), rwVec.y);
  rw.rotation.y = Math.PI;
  body.add(rw);

  // Pintu pengemudi & penumpang lengkap dengan inner door card, lis krom kaca, gagang flush, & spion aerodinamis bertangkai
  const doorFrontZ = hoodZ - 0.12;
  const doorLen = twoRow
    ? Math.max(0.75, doorFrontZ - (seatZ - 0.34))
    : Math.max(1.22, doorFrontZ - (-0.98));
  const makeDoorMesh = (parent: THREE.Object3D, sideSign: number, len: number, addMirror: boolean) => {
    profile(M.paint, [[0, 0.34], [-len, 0.34], [-len, beltY], [0, beltY]], 0.055, parent, 0.014);
    // Inner door trim card + sandaran tangan kulit tan
    bx(M.leather, 0.03, beltY - 0.42, len - 0.08, -sideSign * 0.036, (beltY + 0.36) * 0.5, -len * 0.5, parent);
    bx(seatMat, 0.05, 0.06, len * 0.65, -sideSign * 0.05, beltY - 0.24, -len * 0.55, parent);
    // Lis beltline krom di tepi bawah jendela
    bx(M.chrome, 0.022, 0.02, len, sideSign * 0.03, beltY + 0.005, -len * 0.5, parent);
    const gl = new THREE.Shape();
    gl.moveTo(-0.04, 0);
    gl.lineTo(-len + 0.04, 0);
    gl.lineTo(-len + 0.04, roofY - beltY - 0.06);
    gl.lineTo(-0.42, roofY - beltY - 0.06);
    gl.closePath();
    const gm = new THREE.Mesh(new THREE.ShapeGeometry(gl), (M.glass as THREE.MeshStandardMaterial).clone());
    (gm.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    gm.rotation.y = -Math.PI / 2;
    gm.position.set(sideSign * 0.01, beltY + 0.01, 0);
    parent.add(gm);
    bx(M.chrome, 0.025, 0.026, 0.16, sideSign * 0.035, beltY - 0.1, -len + 0.18, parent);
    if (addMirror) {
      // Spion aerodinamis bertangkai miring + cangkang sewarna bodi
      tube(M.paintMatte, 0.016, new THREE.Vector3(sideSign * 0.03, beltY - 0.01, -0.1), new THREE.Vector3(sideSign * 0.14, beltY + 0.06, -0.12), parent, 8);
      bx(M.paint, 0.16, 0.075, 0.1, sideSign * 0.17, beltY + 0.07, -0.12, parent, 0, sideSign * -0.16);
      bx(M.chrome, 0.13, 0.055, 0.01, sideSign * 0.17, beltY + 0.07, -0.172, parent, 0, sideSign * -0.16);
    }
  };

  const door = new THREE.Group();
  door.position.set(-W / 2 + 0.01, 0, doorFrontZ);
  body.add(door);
  makeDoorMesh(door, -1, doorLen, true);

  const rightFrontDoor = new THREE.Group();
  rightFrontDoor.position.set(W / 2 - 0.01, 0, doorFrontZ);
  body.add(rightFrontDoor);
  makeDoorMesh(rightFrontDoor, 1, doorLen, true);

  if (twoRow) {
    const rearLen = Math.max(0.62, doorFrontZ - doorLen - 0.03 - (trunkZ + 0.36));
    if (rearLen > 0.45) {
      for (const sx of [-1, 1]) {
        const rd = new THREE.Group();
        rd.position.set((sx * W) / 2 - sx * 0.01, 0, doorFrontZ - doorLen - 0.03);
        body.add(rd);
        makeDoorMesh(rd, sx, rearLen, false);
      }
    }
  }

  return { door, wheelPivot, wc };
}

/* ═══════════════════════ 1. Billionaire Luxury Grand Tourer ═══════════════════════ */

export const GT_SPEC: WheeledSpec = (() => {
  const r = 0.36;
  const travel = 0.14;
  const hz = 1.95;
  const y = wheelMountY(r, travel, hz);
  return {
    name: 'Aurelia Grand Tourer V12',
    mass: 1880,
    dims: [1.96, 1.34, 4.92],
    com: [0, 0.5, 0.08],
    wheels: [
      { pos: [0.86, y, 1.5], radius: r, width: 0.27, steer: 1, drive: false, handbrake: false },
      { pos: [-0.86, y, 1.5], radius: r, width: 0.27, steer: 1, drive: false, handbrake: false },
      { pos: [0.87, y, -1.44], radius: r, width: 0.31, steer: 0, drive: true, handbrake: true },
      { pos: [-0.87, y, -1.44], radius: r, width: 0.31, steer: 0, drive: true, handbrake: true },
    ],
    travel,
    suspHz: hz,
    damping: 0.45,
    engine: { maxTorque: 760, maxPower: 420000, idleRpm: 800, peakTorqueRpm: 4500, redline: 7800 },
    gears: [3.6, 2.35, 1.68, 1.24, 0.96, 0.78],
    reverse: 3.4,
    finalDrive: 3.55,
    efficiency: 0.89,
    topSpeed: 54,
    brakeTorque: 4400,
    steerMax: 0.56,
    steerSpeedFactor: 0.68,
    mu: 1.05,
    rollingRes: 0.012,
    cdA: 0.68,
    antiRoll: 1.15,
    hull: [
      [0.98, 0.28, 2.42], [-0.98, 0.28, 2.42], [0.98, 0.28, -2.4], [-0.98, 0.28, -2.4],
      [0.95, 0.92, 2.15], [-0.95, 0.92, 2.15], [0.96, 0.98, -2.2], [-0.96, 0.98, -2.2],
      [0.8, 1.34, -0.2], [-0.8, 1.34, -0.2],
    ],
  };
})();

/**
 * Bangun kulit bodi 3D compound-curve mulus dari deretan penampang melintang simetris (tiap stasiun berisi
 * daftar [x, y] pada sumbu Z tertentu, disambung quad-strip bernormal halus & UV triplanar — nol kotak datar!).
 */
function buildLoftedSurface(
  mat: THREE.Material,
  stations: Array<{ z: number; pts: Array<[number, number]> }>,
  parent: THREE.Object3D,
  uvScale = 2.4
): THREE.Mesh {
  const nRing = stations[0].pts.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    for (let i = 0; i < nRing; i++) {
      const [x, y] = st.pts[i];
      positions.push(x, y, st.z);
      uvs.push((x + st.z * 0.25) / uvScale, (st.z + y * 0.5) / uvScale);
    }
  }
  for (let s = 0; s < stations.length - 1; s++) {
    const rowA = s * nRing;
    const rowB = (s + 1) * nRing;
    for (let i = 0; i < nRing - 1; i++) {
      const a = rowA + i;
      const b = rowA + i + 1;
      const c = rowB + i;
      const d = rowB + i + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const me = new THREE.Mesh(geo, mat);
  me.castShadow = true;
  me.receiveShadow = true;
  parent.add(me);
  return me;
}

export function buildBillionaireGT(paintHex = 0x162436, unit = 'GT-01'): RoadVehicleModel {
  const M = makeSharedCarMats(paintHex, `gt_${unit}`);
  const root = new THREE.Group();
  root.name = `BillionaireGT_${unit}`;
  const body = new THREE.Group();
  root.add(body);

  const W = 1.96;
  const r = 0.36;

  // 1. Sub-struktur roda berlekuk (wheel-arch cutout nyata) + kulit kap mesin & fender depan compound-curve 3D!
  const frontPts: Array<[number, number]> = [
    [0.72, 0.28], [0.72, 0.8], [1.45, 0.76], [2.02, 0.67], [2.28, 0.56], [2.4, 0.42], [2.36, 0.28],
    ...wheelArch(1.5, 0.32, 0.45),
    [0.94, 0.28],
  ];
  profile(M.paint, frontPts, W - 0.14, body, 0.035);

  // Kulit clamshell kap mesin & fender depan berlekuk aerodinamis (melengkung cembung ke atas & menyempit di hidung)
  buildLoftedSurface(
    M.paint,
    [
      { z: 0.7, pts: [[-0.96, 0.64], [-0.95, 0.84], [-0.74, 0.89], [-0.36, 0.86], [0, 0.89], [0.36, 0.86], [0.74, 0.89], [0.95, 0.84], [0.96, 0.64]] },
      { z: 1.12, pts: [[-0.98, 0.68], [-0.96, 0.85], [-0.78, 0.89], [-0.36, 0.84], [0, 0.875], [0.36, 0.84], [0.78, 0.89], [0.96, 0.85], [0.98, 0.68]] },
      { z: 1.52, pts: [[-0.99, 0.72], [-0.96, 0.84], [-0.8, 0.87], [-0.36, 0.8], [0, 0.835], [0.36, 0.8], [0.8, 0.87], [0.96, 0.84], [0.99, 0.72]] },
      { z: 1.94, pts: [[-0.96, 0.54], [-0.93, 0.73], [-0.76, 0.77], [-0.34, 0.72], [0, 0.75], [0.34, 0.72], [0.76, 0.77], [0.93, 0.73], [0.96, 0.54]] },
      { z: 2.28, pts: [[-0.9, 0.34], [-0.87, 0.56], [-0.7, 0.63], [-0.32, 0.61], [0, 0.63], [0.32, 0.61], [0.7, 0.63], [0.87, 0.56], [0.9, 0.34]] },
      { z: 2.48, pts: [[-0.78, 0.28], [-0.75, 0.44], [-0.58, 0.51], [-0.28, 0.52], [0, 0.53], [0.28, 0.52], [0.58, 0.51], [0.75, 0.44], [0.78, 0.28]] },
    ],
    body
  );
  // Ventilasi ekstrak panas karbon terintegrasi rapi mengikuti kelandaian kap
  for (const sx of [-0.4, 0.4]) {
    bx(M.carbon, 0.14, 0.018, 0.36, sx, 0.845, 1.32, body, 0.14, sx * 0.12);
    bx(M.chrome, 0.02, 0.014, 0.32, sx, 0.852, 1.32, body, 0.14, sx * 0.12);
  }

  // 2. Buritan & Pinggul Belakang Berotot (compound-curve haunches + ducktail menyatu)
  const rearPts: Array<[number, number]> = [
    [-2.4, 0.36], [-2.43, 0.78], [-2.35, 0.91], [-2.08, 0.95], [-1.52, 0.95], [-0.94, 0.9],
    [-0.94, 0.28],
    ...wheelArch(-1.44, 0.32, 0.45),
    [-2.22, 0.3],
  ];
  profile(M.paint, rearPts, W - 0.14, body, 0.035);

  buildLoftedSurface(
    M.paint,
    [
      { z: -2.44, pts: [[-0.86, 0.36], [-0.9, 0.78], [-0.82, 0.93], [-0.42, 0.96], [0, 0.97], [0.42, 0.96], [0.82, 0.93], [0.9, 0.78], [0.86, 0.36]] },
      { z: -2.14, pts: [[-0.95, 0.4], [-0.97, 0.82], [-0.86, 0.95], [-0.44, 0.95], [0, 0.95], [0.44, 0.95], [0.86, 0.95], [0.97, 0.82], [0.95, 0.4]] },
      { z: -1.64, pts: [[-1.01, 0.68], [-1.0, 0.88], [-0.88, 0.98], [-0.48, 0.96], [0, 0.96], [0.48, 0.96], [0.88, 0.98], [1.0, 0.88], [1.01, 0.68]] },
      { z: -1.24, pts: [[-1.01, 0.7], [-0.99, 0.88], [-0.87, 0.97], [-0.52, 0.94], [0, 0.94], [0.52, 0.94], [0.87, 0.97], [0.99, 0.88], [1.01, 0.7]] },
      { z: -0.92, pts: [[-0.96, 0.52], [-0.95, 0.85], [-0.84, 0.91], [-0.52, 0.89], [0, 0.89], [0.52, 0.89], [0.84, 0.91], [0.95, 0.85], [0.96, 0.52]] },
    ],
    body
  );

  // 3. Atap Fastback Melengkung Aerodinamis + Flying-Buttress C-Pillar (menggantikan atap papan datar!)
  buildLoftedSurface(
    M.paint,
    [
      { z: -1.32, pts: [[-0.82, 1.06], [-0.66, 1.24], [-0.34, 1.28], [0, 1.29], [0.34, 1.28], [0.66, 1.24], [0.82, 1.06]] },
      { z: -0.96, pts: [[-0.81, 1.26], [-0.68, 1.35], [-0.34, 1.38], [0, 1.39], [0.34, 1.38], [0.68, 1.35], [0.81, 1.26]] },
      { z: -0.45, pts: [[-0.8, 1.28], [-0.69, 1.36], [-0.34, 1.39], [0, 1.4], [0.34, 1.39], [0.69, 1.36], [0.8, 1.28]] },
      { z: 0.08, pts: [[-0.78, 1.26], [-0.67, 1.34], [-0.32, 1.36], [0, 1.37], [0.32, 1.36], [0.67, 1.34], [0.78, 1.26]] },
    ],
    body
  );
  // Flying buttress C-pillar meluncur halus dari puncak atap ke pinggul belakang
  for (const sx of [-1, 1]) {
    tube(M.paint, 0.068, new THREE.Vector3(sx * 0.72, 1.33, -0.96), new THREE.Vector3(sx * 0.86, 0.96, -1.94), body, 12);
    tube(M.paint, 0.048, new THREE.Vector3(sx * 0.82, 0.88, 0.74), new THREE.Vector3(sx * 0.74, 1.34, 0.06), body, 10);
  }

  // Sculpted wheel-arch fender flares + carbon aero side-skirts + bilah side-gill krom
  for (const sx of [-1, 1]) {
    for (const wz of [1.5, -1.44]) {
      const flare = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.048, 10, 24, Math.PI), M.paint);
      flare.rotation.y = Math.PI / 2;
      flare.position.set(sx * (W / 2 - 0.005), 0.33, wz);
      body.add(flare);
    }
    bx(M.carbon, 0.14, 0.065, 1.96, sx * (W / 2), 0.24, 0.02, body);
    bx(M.paint, 0.1, 0.14, 1.74, sx * (W / 2 - 0.04), 0.31, -0.1, body);
    bx(M.carbon, 0.05, 0.22, 0.34, sx * (W / 2 + 0.01), 0.56, 0.86, body);
    bx(M.chrome, 0.06, 0.022, 0.38, sx * (W / 2 + 0.015), 0.6, 0.82, body);
  }
  bx(M.paintMatte, W - 0.08, 0.08, 1.72, 0, 0.29, -0.1, body);

  // 4. Splitter Depan Karbon + Gril Hexagonal Berbingkai Krom + Lampu Proyektor LED & DRL Boomerang MENONJOL JELAS!
  bx(M.carbon, W + 0.06, 0.045, 0.52, 0, 0.23, 2.34, body);
  for (const sx of [-1, 1]) bx(M.carbon, 0.032, 0.12, 0.28, sx * (W / 2 + 0.025), 0.28, 2.42, body);
  bx(M.grilleMesh, 1.18, 0.24, 0.06, 0, 0.4, 2.5, body);
  bx(M.chrome, 1.22, 0.024, 0.07, 0, 0.525, 2.5, body);
  bx(M.chrome, 1.22, 0.02, 0.07, 0, 0.28, 2.5, body);

  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.85,
    roughness: 0.12,
    metalness: 0.1,
  });
  for (const sx of [-1, 1]) {
    // Intake udara rem samping di sudut bumper bawah
    bx(M.grilleMesh, 0.34, 0.16, 0.06, sx * 0.72, 0.36, 2.45, body, 0, sx * 0.26);
    bx(M.carbon, 0.36, 0.024, 0.08, sx * 0.72, 0.36, 2.47, body, 0, sx * 0.26);
    // Rumah lampu depan proyektor ramping menyatu rata (flush) di lekuk bahu fender depan
    const hlGroup = new THREE.Group();
    hlGroup.position.set(sx * 0.63, 0.555, 2.33);
    hlGroup.rotation.set(0.36, sx * 0.34, sx * -0.14);
    body.add(hlGroup);
    bx(M.paintMatte, 0.38, 0.095, 0.065, 0, 0, 0, hlGroup);
    // Dual LED Projector Lenses bercincin krom terang
    cy(M.chrome, 0.036, 0.026, -sx * 0.065, 0.005, 0.034, hlGroup, 'z', 16);
    cy(drlMat, 0.026, 0.03, -sx * 0.065, 0.005, 0.038, hlGroup, 'z', 16);
    cy(M.chrome, 0.032, 0.026, sx * 0.07, 0.008, 0.034, hlGroup, 'z', 16);
    cy(drlMat, 0.022, 0.03, sx * 0.07, 0.008, 0.038, hlGroup, 'z', 16);
    // Garis LED DRL Boomerang huruf L menyala tajam
    bx(drlMat, 0.36, 0.016, 0.018, 0, -0.034, 0.04, hlGroup);
    bx(drlMat, 0.02, 0.065, 0.018, sx * 0.17, -0.005, 0.04, hlGroup);
    // Lensa penutup kaca bening aerodinamis
    bx(M.glass, 0.39, 0.1, 0.014, 0, 0, 0.045, hlGroup);
  }
  // Emblem bulat krom di ujung hidung
  cy(M.chrome, 0.042, 0.014, 0, 0.575, 2.44, body, 'y', 16);

  // 5. Buritan Fastback: Ducktail Karbon, LED Blade 3D + C-Claw, Diffuser 4 Sirip & 4 Knalpot Krom
  const tailLedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xff1e2d,
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  bx(M.carbon, W - 0.16, 0.038, 0.2, 0, 0.96, -2.4, body, -0.24);
  bx(M.paintMatte, W - 0.16, 0.24, 0.06, 0, 0.79, -2.45, body);
  bx(tailLedMat, W - 0.2, 0.042, 0.055, 0, 0.82, -2.475, body);
  for (const sx of [-0.66, 0.66]) {
    bx(tailLedMat, 0.4, 0.082, 0.055, sx, 0.8, -2.475, body);
    bx(drlMat, 0.14, 0.024, 0.04, sx * 0.55, 0.74, -2.475, body);
  }
  const plateMat = nwTexMat(licensePlateTex(unit === 'HERO-01' ? 'B 1 XN' : `B ${unit.slice(-3)} GT`), { rough: 0.28, metal: 0.35 });
  const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.12), plateMat);
  rPlate.position.set(0, 0.54, -2.465);
  rPlate.rotation.y = Math.PI;
  body.add(rPlate);
  const fPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.11), plateMat);
  fPlate.position.set(0, 0.34, 2.54);
  body.add(fPlate);

  bx(M.carbon, W - 0.08, 0.18, 0.36, 0, 0.3, -2.35, body);
  for (const fx of [-0.42, -0.14, 0.14, 0.42]) bx(M.carbon, 0.028, 0.16, 0.32, fx, 0.29, -2.42, body);
  for (const sx of [-0.72, -0.57, 0.57, 0.72]) {
    cy(M.chrome, 0.048, 0.24, sx, 0.29, -2.48, body, 'z', 16);
    cy(M.paintMatte, 0.036, 0.25, sx, 0.29, -2.485, body, 'z', 14);
  }

  const { door, wheelPivot, wc } = buildInteriorAndGlass(body, M, W, M.leatherTan, 'gt', {
    seatY: 0.46,
    seatZ: -0.22,
    roofY: 1.36,
    roofZ0: -1.16,
    roofZ1: 0.06,
    hoodZ: 0.84,
    trunkZ: -1.62,
    beltY: 0.88,
    twoRow: false,
  });

  // Lampu sein amber depan, spion, & belakang (sisi -x = kanan kendaraan RHD, sisi +x = kiri kendaraan)
  const turnL = texMat(paintTex(0xf59e0b, 0.04, 'gt_sig_l'), { rough: 0.18, metal: 0.15 });
  turnL.emissive.setHex(0xff8c00);
  turnL.emissiveIntensity = 0.05;
  const turnR = texMat(paintTex(0xf59e0b, 0.04, 'gt_sig_r'), { rough: 0.18, metal: 0.15 });
  turnR.emissive.setHex(0xff8c00);
  turnR.emissiveIntensity = 0.05;
  for (const [sx, sigMat] of [[1, turnL], [-1, turnR]] as const) {
    bx(sigMat, 0.14, 0.022, 0.03, sx * 0.72, 0.525, 2.36, body, 0.25, sx * 0.34);
    bx(sigMat, 0.32, 0.038, 0.055, sx * 0.72, 0.73, -2.48, body);
    bx(sigMat, 0.12, 0.022, 0.028, sx * (W / 2 + 0.15), 0.95, 0.56, body);
  }

  const wheels: WheelVis[] = [];
  for (const [x, z, wTire] of [
    [0.86, 1.5, 0.27], [-0.86, 1.5, 0.27],
    [0.87, -1.44, 0.31], [-0.87, -1.44, 0.31],
  ] as const) {
    const w = buildSportWheel(M, r, wTire, 0xd4dde6, 0.25, x < 0);
    w.steer.position.set(x, r, z);
    root.add(w.steer);
    wheels.push(w);
  }

  const { board, exit } = buildCarAccess(W, 0.66, -0.22, 0.46, wc);
  return finished({
    root,
    body,
    wheels,
    access: { frame: body, door, doorOpen: -1.15, board, exit, wheel: { pivot: wheelPivot, center: wc, r: 0.175 }, sticks: null },
    turnSignals: { left: turnL, right: turnR },
  });
}

/* ═══════════════════════ 2. Nucleon X-1 Concept Sedan ═══════════════════════ */

export const NUCLEON_X1_SPEC: WheeledSpec = (() => {
  const r = 0.37;
  const travel = 0.16;
  const hz = 1.75;
  const y = wheelMountY(r, travel, hz);
  return {
    name: 'Nucleon X-1 Atomic Concept',
    mass: 2350,
    dims: [1.98, 1.38, 5.04],
    com: [0, 0.54, -0.18],
    wheels: [
      { pos: [0.87, y, 1.54], radius: r, width: 0.27, steer: 1, drive: true, handbrake: false },
      { pos: [-0.87, y, 1.54], radius: r, width: 0.27, steer: 1, drive: true, handbrake: false },
      { pos: [0.88, y, -1.52], radius: r, width: 0.29, steer: 0, drive: true, handbrake: true },
      { pos: [-0.88, y, -1.52], radius: r, width: 0.29, steer: 0, drive: true, handbrake: true },
    ],
    travel,
    suspHz: hz,
    damping: 0.48,
    engine: { maxTorque: 920, maxPower: 460000, idleRpm: 1000, peakTorqueRpm: 4200, redline: 9000 },
    gears: [3.2, 2.0, 1.35, 0.96],
    reverse: 3.1,
    finalDrive: 3.8,
    efficiency: 0.92,
    topSpeed: 56,
    brakeTorque: 4800,
    steerMax: 0.56,
    steerSpeedFactor: 0.64,
    mu: 1.02,
    rollingRes: 0.012,
    cdA: 0.62,
    antiRoll: 1.1,
    hull: [
      [0.99, 0.28, 2.5], [-0.99, 0.28, 2.5], [0.99, 0.28, -2.5], [-0.99, 0.28, -2.5],
      [0.96, 0.96, 2.25], [-0.96, 0.96, 2.25], [0.96, 1.02, -2.3], [-0.96, 1.02, -2.3],
      [0.82, 1.38, -0.15], [-0.82, 1.38, -0.15],
    ],
  };
})();

export function buildNucleonX1(paintHex = 0xdbe3ec, unit = 'NX-1'): RoadVehicleModel {
  const M = makeSharedCarMats(paintHex, `nx1_${unit}`);
  const root = new THREE.Group();
  root.name = `NucleonX1_${unit}`;
  const body = new THREE.Group();
  root.add(body);

  const W = 1.96;
  const r = 0.37;
  // Siluet hyper-concept aerodinamis 3D BERONGGA PENUH: kompartemen depan + lantai dasar tipis + dinding samping/belakang
  // meninggalkan kabin kulit 100% berongga (kursi, konsol, tombol START terlihat penuh) serta ruang kapsul Nucleon Core belakang terbuka di bawah kaca louver!
  const frontPts: Array<[number, number]> = [
    [0.92, 0.28], [0.92, 0.90], [2.2, 0.72], [2.48, 0.50], [2.42, 0.28],
    ...wheelArch(1.54, 0.31, 0.46),
    [0.98, 0.28],
  ];
  profile(M.paint, frontPts, W - 0.14, body, 0.032);

  // Lantai dasar & sill samping berongga + panel pintu kanan (sisi kiri sudah dibangun sebagai pintu engsel aktif oleh `buildInteriorAndGlass`)
  bx(M.paintMatte, W - 0.16, 0.08, 3.55, 0, 0.29, -0.72, body);
  for (const sx of [-1, 1]) {
    bx(M.paint, 0.11, 0.16, 2.02, sx * (W / 2 - 0.055), 0.36, -0.06, body);
  }
  bx(M.paint, 0.09, 0.56, 1.96, W / 2 - 0.05, 0.68, -0.06, body); // dinding pintu sisi penumpang (+X)

  // Pinggul belakang kiri-kanan berlekuk roda + buritan belakang, membentuk ceruk gelap kapsul `Nucleon Core` di tengah (`x ∈ [-0.46..+0.46]`)
  const rearWallPts: Array<[number, number]> = [
    [-2.48, 0.32], [-2.5, 0.88], [-1.98, 0.96], [-1.04, 0.94], [-1.04, 0.28],
    ...wheelArch(-1.52, 0.31, 0.46),
    [-2.28, 0.3],
  ];
  for (const sx of [-1, 1]) {
    const rw = new THREE.Group();
    rw.position.x = sx * 0.68;
    body.add(rw);
    profile(M.paint, rearWallPts, 0.46, rw, 0.025);
  }
  bx(M.paint, W - 0.14, 0.58, 0.24, 0, 0.60, -2.38, body); // panel buritan belakang
  bx(M.paintMatte, 0.96, 0.52, 0.14, 0, 0.64, -1.06, body); // sekat firewall antara jok belakang & ruang Core
  bx(M.carbon, 0.98, 0.06, 1.24, 0, 0.37, -1.68, body); // lantai gelap ruang reaktor belakang

  // Kap depan wedge-teardrop 3D + atap kubah kabin (berhenti rapi di z = -1.04 agar kaca ruang Core belakang terbuka jernih!)
  buildLoftedSurface(
    M.paint,
    [
      { z: 0.88, pts: [[-0.96, 0.65], [-0.94, 0.92], [-0.55, 0.96], [0, 0.98], [0.55, 0.96], [0.94, 0.92], [0.96, 0.65]] },
      { z: 1.65, pts: [[-0.97, 0.6], [-0.93, 0.84], [-0.54, 0.87], [0, 0.89], [0.54, 0.87], [0.93, 0.84], [0.97, 0.6]] },
      { z: 2.24, pts: [[-0.89, 0.38], [-0.84, 0.62], [-0.48, 0.68], [0, 0.7], [0.48, 0.68], [0.84, 0.62], [0.89, 0.38]] },
      { z: 2.52, pts: [[-0.74, 0.28], [-0.68, 0.48], [-0.38, 0.53], [0, 0.55], [0.38, 0.53], [0.68, 0.48], [0.74, 0.28]] },
    ],
    body
  );
  buildLoftedSurface(
    M.paint,
    [
      { z: -1.08, pts: [[-0.82, 1.23], [-0.66, 1.35], [0, 1.39], [0.66, 1.35], [0.82, 1.23]] },
      { z: -0.45, pts: [[-0.81, 1.25], [-0.65, 1.36], [0, 1.40], [0.65, 1.36], [0.81, 1.25]] },
      { z: 0.24, pts: [[-0.8, 1.22], [-0.64, 1.33], [0, 1.36], [0.64, 1.33], [0.8, 1.22]] },
    ],
    body
  );
  // Penutup kaca louver gelap tembus pandang di atas ruang kapsul Nucleon Core belakang
  const rearDeckGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 1.24),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
  );
  rearDeckGlass.position.set(0, 1.07, -1.68);
  rearDeckGlass.rotation.x = -Math.PI / 2 - 0.16;
  body.add(rearDeckGlass);
  for (const sx of [-1, 1]) {
    for (const wz of [1.54, -1.52]) {
      const fl = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.042, 8, 20, Math.PI), M.paint);
      fl.rotation.y = Math.PI / 2;
      fl.position.set(sx * (W / 2 - 0.01), 0.33, wz);
      body.add(fl);
    }
    bx(M.carbon, 0.12, 0.06, 1.98, sx * (W / 2), 0.25, 0, body);
  }

  const cyanEm = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4, roughness: 0.18 });
  const redBlade = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1e2d, emissiveIntensity: 1.4, roughness: 0.18 });
  bx(M.carbon, W, 0.05, 0.4, 0, 0.24, 2.36, body);
  bx(M.carbon, W - 0.08, 0.18, 0.38, 0, 0.3, -2.38, body);
  // Bilah LED cyber depan penuh + aksen cyan atomik & bilah LED belakang penuh
  bx(cyanEm, W - 0.34, 0.045, 0.05, 0, 0.56, 2.52, body);
  bx(M.grilleMesh, 1.28, 0.13, 0.05, 0, 0.37, 2.51, body);
  bx(redBlade, W - 0.22, 0.048, 0.05, 0, 0.86, -2.51, body);
  bx(cyanEm, 0.72, 0.025, 0.05, 0, 0.78, -2.51, body);

  // Inti modul kapsul Nucleon internal terlihat di bawah kaca louver belakang
  cy(M.chrome, 0.24, 0.78, 0, 0.76, -1.65, body, 'z', 24);
  for (const oz of [-1.85, -1.65, -1.45]) cy(cyanEm, 0.27, 0.04, 0, 0.76, oz, body, 'z', 24);

  const { door, wheelPivot, wc } = buildInteriorAndGlass(body, M, W, M.leather, 'nucleon', {
    seatY: 0.56,
    seatZ: -0.05,
    roofY: 1.37,
    roofZ0: -1.18,
    roofZ1: 0.28,
    hoodZ: 1.02,
    trunkZ: -1.58,
    beltY: 0.96,
    twoRow: true,
  });

  const wheels: WheelVis[] = [];
  for (const [x, z, wTire] of [
    [0.87, 1.54, 0.27], [-0.87, 1.54, 0.27],
    [0.88, -1.52, 0.29], [-0.88, -1.52, 0.29],
  ] as const) {
    const w = buildSportWheel(M, r, wTire, 0xb8c4d4, 0.26, x < 0);
    w.steer.position.set(x, r, z);
    root.add(w.steer);
    wheels.push(w);
  }

  const { board, exit } = buildCarAccess(W, 0.84, -0.05, 0.56, wc);
  return finished({
    root,
    body,
    wheels,
    access: { frame: body, door, doorOpen: -1.15, board, exit, wheel: { pivot: wheelPivot, center: wc, r: 0.175 }, sticks: null },
  });
}

/* ═══════════════════════ 3. Electric Fastback (Teardrop Aero EV) & 4. Executive 3-Box Sedan ═══════════════════════ */

export const EV_SPEC: WheeledSpec = (() => {
  const r = 0.35;
  const travel = 0.16;
  const hz = 1.8;
  const y = wheelMountY(r, travel, hz);
  return {
    name: 'Solaris EV Fastback',
    mass: 2050,
    dims: [1.9, 1.44, 4.76],
    com: [0, 0.44, 0.0],
    wheels: [
      { pos: [0.83, y, 1.45], radius: r, width: 0.25, steer: 1, drive: true, handbrake: false },
      { pos: [-0.83, y, 1.45], radius: r, width: 0.25, steer: 1, drive: true, handbrake: false },
      { pos: [0.84, y, -1.42], radius: r, width: 0.26, steer: 0, drive: true, handbrake: true },
      { pos: [-0.84, y, -1.42], radius: r, width: 0.26, steer: 0, drive: true, handbrake: true },
    ],
    travel,
    suspHz: hz,
    damping: 0.45,
    engine: { maxTorque: 580, maxPower: 280000, idleRpm: 600, peakTorqueRpm: 3500, redline: 8500 },
    gears: [3.4, 2.1, 1.38],
    reverse: 3.2,
    finalDrive: 3.9,
    efficiency: 0.9,
    topSpeed: 46,
    brakeTorque: 3800,
    steerMax: 0.58,
    steerSpeedFactor: 0.62,
    mu: 0.96,
    rollingRes: 0.013,
    cdA: 0.64,
    antiRoll: 1.1,
    hull: [
      [0.95, 0.28, 2.35], [-0.95, 0.28, 2.35], [0.95, 0.28, -2.34], [-0.95, 0.28, -2.34],
      [0.92, 0.98, 2.05], [-0.92, 0.98, 2.05], [0.92, 1.02, -2.18], [-0.92, 1.02, -2.18],
      [0.78, 1.44, -0.15], [-0.78, 1.44, -0.15],
    ],
  };
})();

export function buildElectricFastback(paintHex = 0x2563eb, unit = 'EV-01'): RoadVehicleModel {
  const M = makeSharedCarMats(paintHex, `ev_${unit}`);
  const root = new THREE.Group();
  root.name = `ElectricFastback_${unit}`;
  const body = new THREE.Group();
  root.add(body);

  const W = 1.88;
  const r = 0.35;
  // Sub-rangka berlekuk roda + kulit hidung teardrop licin tanpa gril radiator + atap fastback membulat khas Taycan/Model S
  const sidePts: Array<[number, number]> = [
    [-2.32, 0.34], [-2.34, 0.9], [-1.92, 0.98], [0.92, 0.94], [2.1, 0.78], [2.32, 0.52], [2.28, 0.28],
    ...wheelArch(1.45, 0.3, 0.44),
    [0.9, 0.28], [-0.88, 0.28],
    ...wheelArch(-1.42, 0.3, 0.44),
    [-2.16, 0.3],
  ];
  profile(M.paint, sidePts, W - 0.14, body, 0.032);
  buildLoftedSurface(
    M.paint,
    [
      { z: 0.85, pts: [[-0.93, 0.64], [-0.91, 0.94], [-0.56, 0.98], [0, 0.99], [0.56, 0.98], [0.91, 0.94], [0.93, 0.64]] },
      { z: 1.5, pts: [[-0.94, 0.66], [-0.9, 0.88], [-0.54, 0.91], [0, 0.92], [0.54, 0.91], [0.9, 0.88], [0.94, 0.66]] },
      { z: 2.08, pts: [[-0.86, 0.42], [-0.82, 0.69], [-0.48, 0.75], [0, 0.77], [0.48, 0.75], [0.82, 0.69], [0.86, 0.42]] },
      { z: 2.38, pts: [[-0.72, 0.28], [-0.68, 0.5], [-0.38, 0.56], [0, 0.58], [0.38, 0.56], [0.68, 0.5], [0.72, 0.28]] },
    ],
    body
  );
  // Atap teardrop coupe melengkung halus menyapu turun ke ekor pendek
  buildLoftedSurface(
    M.paint,
    [
      { z: -2.02, pts: [[-0.86, 0.96], [-0.62, 1.06], [0, 1.08], [0.62, 1.06], [0.86, 0.96]] },
      { z: -1.16, pts: [[-0.78, 1.3], [-0.62, 1.41], [0, 1.45], [0.62, 1.41], [0.78, 1.3]] },
      { z: -0.25, pts: [[-0.78, 1.32], [-0.62, 1.44], [0, 1.48], [0.62, 1.44], [0.78, 1.32]] },
      { z: 0.24, pts: [[-0.76, 1.29], [-0.6, 1.4], [0, 1.43], [0.6, 1.4], [0.76, 1.29]] },
    ],
    body
  );
  for (const sx of [-1, 1]) {
    for (const wz of [1.45, -1.42]) {
      const fl = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.038, 8, 20, Math.PI), M.paint);
      fl.rotation.y = Math.PI / 2;
      fl.position.set(sx * (W / 2 - 0.01), 0.32, wz);
      body.add(fl);
    }
    bx(M.paintMatte, 0.1, 0.06, 1.88, sx * (W / 2 - 0.01), 0.26, 0, body);
  }

  const evLed = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 1.5, roughness: 0.15 });
  const evTail = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xff1e2d, emissiveIntensity: 1.4, roughness: 0.18 });
  bx(M.paintMatte, W - 0.14, 0.12, 0.22, 0, 0.3, 2.3, body);
  bx(M.paintMatte, W - 0.12, 0.16, 0.26, 0, 0.31, -2.26, body);
  bx(M.chrome, 0.02, 0.16, 0.2, W / 2 + 0.02, 0.88, -1.78, body);
  for (const sx of [-0.64, 0.64]) {
    bx(M.paintMatte, 0.34, 0.08, 0.06, sx, 0.64, 2.26, body, 0.32, sx * 0.28);
    bx(evLed, 0.32, 0.026, 0.04, sx, 0.65, 2.3, body, 0.32, sx * 0.28);
    bx(evTail, 0.44, 0.085, 0.05, sx, 0.86, -2.35, body);
  }
  bx(evTail, 1.24, 0.036, 0.045, 0, 0.86, -2.36, body);

  const { door, wheelPivot, wc } = buildInteriorAndGlass(body, M, W, M.leather, 'ev', {
    seatY: 0.58,
    seatZ: -0.06,
    roofY: 1.43,
    roofZ0: -1.16,
    roofZ1: 0.22,
    hoodZ: 0.94,
    trunkZ: -1.62,
    beltY: 0.98,
    twoRow: true,
  });

  const wheels: WheelVis[] = [];
  for (const [x, z] of [[0.83, 1.45], [-0.83, 1.45], [0.84, -1.42], [-0.84, -1.42]] as const) {
    const w = buildSportWheel(M, r, 0.25, 0xcbd5e1, 0.24, x < 0);
    w.steer.position.set(x, r, z);
    root.add(w.steer);
    wheels.push(w);
  }

  const { board, exit } = buildCarAccess(W, 0.76, -0.06, 0.58, wc);
  return finished({
    root,
    body,
    wheels,
    access: { frame: body, door, doorOpen: -1.15, board, exit, wheel: { pivot: wheelPivot, center: wc, r: 0.175 }, sticks: null },
  });
}

export const SEDAN_SPEC: WheeledSpec = (() => {
  const r = 0.34;
  const travel = 0.17;
  const hz = 1.65;
  const y = wheelMountY(r, travel, hz);
  return {
    name: 'Kronos 2.5T Sedan',
    mass: 1460,
    dims: [1.84, 1.43, 4.72],
    com: [0, 0.54, 0.14],
    wheels: [
      { pos: [0.81, y, 1.43], radius: r, width: 0.23, steer: 1, drive: true, handbrake: false },
      { pos: [-0.81, y, 1.43], radius: r, width: 0.23, steer: 1, drive: true, handbrake: false },
      { pos: [0.81, y, -1.39], radius: r, width: 0.23, steer: 0, drive: false, handbrake: true },
      { pos: [-0.81, y, -1.39], radius: r, width: 0.23, steer: 0, drive: false, handbrake: true },
    ],
    travel,
    suspHz: hz,
    damping: 0.42,
    engine: { maxTorque: 360, maxPower: 185000, idleRpm: 750, peakTorqueRpm: 3800, redline: 6600 },
    gears: [4.2, 2.65, 1.78, 1.28, 0.98, 0.78],
    reverse: 3.8,
    finalDrive: 3.7,
    efficiency: 0.86,
    topSpeed: 44,
    brakeTorque: 3200,
    steerMax: 0.6,
    steerSpeedFactor: 0.6,
    mu: 0.92,
    rollingRes: 0.015,
    cdA: 0.72,
    antiRoll: 0.95,
    hull: [
      [0.92, 0.28, 2.34], [-0.92, 0.28, 2.34], [0.92, 0.28, -2.32], [-0.92, 0.28, -2.32],
      [0.9, 0.96, 2.08], [-0.9, 0.96, 2.08], [0.9, 0.98, -2.18], [-0.9, 0.98, -2.18],
      [0.76, 1.43, -0.1], [-0.76, 1.43, -0.1],
    ],
  };
})();

export function buildGasolineSedan(paintHex = 0x991b1b, unit = 'GS-01'): RoadVehicleModel {
  const M = makeSharedCarMats(paintHex, `sed_${unit}`);
  const root = new THREE.Group();
  root.name = `GasolineSedan_${unit}`;
  const body = new THREE.Group();
  root.add(body);

  const W = 1.82;
  const r = 0.34;
  // Siluet sedan eksekutif 3-box klasik: kap memanjang berkontur, gril krom besar, atap membulat 4-pintu, bagasi datar tegas
  const sidePts: Array<[number, number]> = [
    [-2.32, 0.34], [-2.32, 0.92], [-1.58, 0.95], [0.94, 0.94], [2.1, 0.84], [2.32, 0.52], [2.26, 0.28],
    ...wheelArch(1.43, 0.3, 0.43),
    [0.88, 0.28], [-0.88, 0.28],
    ...wheelArch(-1.39, 0.3, 0.43),
    [-2.14, 0.3],
  ];
  profile(M.paint, sidePts, W - 0.14, body, 0.032);
  buildLoftedSurface(
    M.paint,
    [
      { z: 0.88, pts: [[-0.9, 0.65], [-0.88, 0.93], [-0.52, 0.97], [0, 0.98], [0.52, 0.97], [0.88, 0.93], [0.9, 0.65]] },
      { z: 1.62, pts: [[-0.91, 0.66], [-0.88, 0.89], [-0.5, 0.93], [0, 0.94], [0.5, 0.93], [0.88, 0.89], [0.91, 0.66]] },
      { z: 2.15, pts: [[-0.86, 0.46], [-0.83, 0.78], [-0.46, 0.82], [0, 0.83], [0.46, 0.82], [0.83, 0.78], [0.86, 0.46]] },
      { z: 2.34, pts: [[-0.78, 0.3], [-0.75, 0.62], [-0.42, 0.72], [0, 0.74], [0.42, 0.72], [0.75, 0.62], [0.78, 0.3]] },
    ],
    body
  );
  // Bagasi 3-box belakang berpahatan + atap sedan 4-pintu cembung
  buildLoftedSurface(
    M.paint,
    [
      { z: -2.33, pts: [[-0.84, 0.36], [-0.86, 0.86], [-0.62, 0.94], [0, 0.96], [0.62, 0.94], [0.86, 0.86], [0.84, 0.36]] },
      { z: -1.62, pts: [[-0.9, 0.64], [-0.89, 0.94], [-0.64, 0.98], [0, 0.99], [0.64, 0.98], [0.89, 0.94], [0.9, 0.64]] },
    ],
    body
  );
  buildLoftedSurface(
    M.paint,
    [
      { z: -1.06, pts: [[-0.76, 1.3], [-0.6, 1.4], [0, 1.44], [0.6, 1.4], [0.76, 1.3]] },
      { z: -0.35, pts: [[-0.76, 1.32], [-0.6, 1.43], [0, 1.46], [0.6, 1.43], [0.76, 1.32]] },
      { z: 0.25, pts: [[-0.74, 1.29], [-0.58, 1.39], [0, 1.42], [0.58, 1.39], [0.74, 1.29]] },
    ],
    body
  );
  for (const sx of [-1, 1]) {
    for (const wz of [1.43, -1.39]) {
      const fl = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.036, 8, 20, Math.PI), M.paint);
      fl.rotation.y = Math.PI / 2;
      fl.position.set(sx * (W / 2 - 0.01), 0.31, wz);
      body.add(fl);
    }
  }

  const sedLed = new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xfffbeb, emissiveIntensity: 1.2, roughness: 0.18 });
  const sedTail = new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xdc2626, emissiveIntensity: 1.2, roughness: 0.2 });
  // Gril bilah krom eksekutif menonjol + tutup tangki bensin di kanan (-x) + 2 knalpot krom kiri (+x)
  bx(M.grilleSlats, 1.04, 0.32, 0.07, 0, 0.56, 2.36, body);
  bx(M.chrome, 1.08, 0.03, 0.08, 0, 0.725, 2.36, body);
  bx(M.chrome, 1.08, 0.025, 0.08, 0, 0.395, 2.36, body);
  bx(M.chrome, 1.22, 0.025, 0.04, 0, 0.9, -2.35, body);
  bx(M.paintMatte, W - 0.1, 0.12, 0.22, 0, 0.32, -2.26, body);
  bx(M.chrome, 0.02, 0.15, 0.18, -W / 2 - 0.02, 0.88, -1.78, body);
  for (const ox of [0.48, 0.6]) cy(M.chrome, 0.038, 0.22, ox, 0.28, -2.38, body, 'z', 14);
  for (const sx of [-0.64, 0.64]) {
    bx(M.paintMatte, 0.32, 0.12, 0.06, sx, 0.64, 2.31, body, 0.12, sx * 0.2);
    bx(sedLed, 0.28, 0.045, 0.04, sx, 0.65, 2.34, body, 0.12, sx * 0.2);
    bx(sedTail, 0.4, 0.13, 0.05, sx, 0.82, -2.35, body);
  }

  const { door, wheelPivot, wc } = buildInteriorAndGlass(body, M, W, M.leather, 'sedan', {
    seatY: 0.58,
    seatZ: -0.04,
    roofY: 1.42,
    roofZ0: -1.04,
    roofZ1: 0.24,
    hoodZ: 0.94,
    trunkZ: -1.55,
    beltY: 0.96,
    twoRow: true,
  });

  const wheels: WheelVis[] = [];
  for (const [x, z] of [[0.81, 1.43], [-0.81, 1.43], [0.81, -1.39], [-0.81, -1.39]] as const) {
    const w = buildSportWheel(M, r, 0.23, 0x94a3b8, 0.22, x < 0);
    w.steer.position.set(x, r, z);
    root.add(w.steer);
    wheels.push(w);
  }

  const { board, exit } = buildCarAccess(W, 0.76, -0.04, 0.58, wc);
  return finished({
    root,
    body,
    wheels,
    access: { frame: body, door, doorOpen: -1.15, board, exit, wheel: { pivot: wheelPivot, center: wc, r: 0.175 }, sticks: null },
  });
}

/* ═══════════════════════ 5. Luxury Flagship SUV (Sculpted Range-Rover/Urus Proportions) ═══════════════════════ */

export const SUV_SPEC: WheeledSpec = (() => {
  const r = 0.4;
  const travel = 0.22;
  const hz = 1.55;
  const y = wheelMountY(r, travel, hz);
  return {
    name: 'Crestwood Reserve SUV',
    mass: 2380,
    dims: [1.98, 1.78, 5.05],
    com: [0, 0.72, 0.12],
    wheels: [
      { pos: [0.88, y, 1.54], radius: r, width: 0.27, steer: 1, drive: true, handbrake: false },
      { pos: [-0.88, y, 1.54], radius: r, width: 0.27, steer: 1, drive: true, handbrake: false },
      { pos: [0.88, y, -1.48], radius: r, width: 0.27, steer: 0, drive: true, handbrake: true },
      { pos: [-0.88, y, -1.48], radius: r, width: 0.27, steer: 0, drive: true, handbrake: true },
    ],
    travel,
    suspHz: hz,
    damping: 0.44,
    engine: { maxTorque: 620, maxPower: 310000, idleRpm: 750, peakTorqueRpm: 2800, redline: 6400 },
    gears: [4.5, 2.8, 1.85, 1.32, 1.0, 0.76],
    reverse: 4.1,
    finalDrive: 3.8,
    efficiency: 0.87,
    topSpeed: 42,
    brakeTorque: 4200,
    steerMax: 0.6,
    steerSpeedFactor: 0.6,
    mu: 0.94,
    rollingRes: 0.016,
    cdA: 1.05,
    antiRoll: 1.0,
    hull: [
      [0.98, 0.36, 2.5], [-0.98, 0.36, 2.5], [0.98, 0.36, -2.5], [-0.98, 0.36, -2.5],
      [0.95, 1.12, 2.24], [-0.95, 1.12, 2.24], [0.95, 1.15, -2.35], [-0.95, 1.15, -2.35],
      [0.84, 1.78, -0.35], [-0.84, 1.78, -0.35],
    ],
  };
})();

export function buildLuxurySUV(paintHex = 0x1e293b, unit = 'SUV-01'): RoadVehicleModel {
  const M = makeSharedCarMats(paintHex, `suv_${unit}`);
  const root = new THREE.Group();
  root.name = `LuxurySUV_${unit}`;
  const body = new THREE.Group();
  root.add(body);

  const W = 1.94;
  const r = 0.4;
  // Siluet SUV Flagship tinggi gagah: kap clamshell berotot, fender cladding gelap, atap floating-roof meruncing + spoiler tailgate
  const sidePts: Array<[number, number]> = [
    [-2.48, 0.44], [-2.5, 1.12], [-2.16, 1.16], [0.96, 1.12], [2.22, 1.02], [2.48, 0.7], [2.42, 0.38],
    ...wheelArch(1.54, 0.38, 0.5),
    [0.92, 0.36], [-0.88, 0.36],
    ...wheelArch(-1.48, 0.38, 0.5),
    [-2.3, 0.4],
  ];
  profile(M.paint, sidePts, W - 0.14, body, 0.036);
  buildLoftedSurface(
    M.paint,
    [
      { z: 0.9, pts: [[-0.96, 0.8], [-0.94, 1.12], [-0.58, 1.16], [0, 1.17], [0.58, 1.16], [0.94, 1.12], [0.96, 0.8]] },
      { z: 1.74, pts: [[-0.97, 0.82], [-0.94, 1.08], [-0.56, 1.12], [0, 1.13], [0.56, 1.12], [0.94, 1.08], [0.97, 0.82]] },
      { z: 2.3, pts: [[-0.92, 0.58], [-0.88, 0.98], [-0.52, 1.04], [0, 1.05], [0.52, 1.04], [0.88, 0.98], [0.92, 0.58]] },
      { z: 2.5, pts: [[-0.82, 0.4], [-0.78, 0.82], [-0.46, 0.92], [0, 0.94], [0.46, 0.92], [0.78, 0.82], [0.82, 0.4]] },
    ],
    body
  );
  // Atap melengkung panjang SUV Flagship (kontras gloss-black floating roof + spoiler tailgate atas)
  buildLoftedSurface(
    M.paintMatte,
    [
      { z: -2.02, pts: [[-0.82, 1.66], [-0.66, 1.76], [0, 1.79], [0.66, 1.76], [0.82, 1.66]] },
      { z: -0.85, pts: [[-0.84, 1.68], [-0.68, 1.78], [0, 1.81], [0.68, 1.78], [0.84, 1.68]] },
      { z: 0.3, pts: [[-0.82, 1.65], [-0.65, 1.75], [0, 1.78], [0.65, 1.75], [0.82, 1.65]] },
    ],
    body
  );
  bx(M.paint, W - 0.34, 0.08, 0.32, 0, 1.75, -2.08, body, -0.18);

  const suvLed = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf8fafc, emissiveIntensity: 1.35, roughness: 0.16 });
  const suvTail = new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xdc2626, emissiveIntensity: 1.3, roughness: 0.2 });
  // Gril tegak krom besar + skid plate perak + over-fender cladding gelap + roof rails + footstep samping + knalpot ganda
  bx(M.grilleSlats, 1.2, 0.42, 0.08, 0, 0.74, 2.52, body);
  bx(M.chrome, 1.24, 0.04, 0.09, 0, 0.96, 2.52, body);
  bx(M.chrome, 1.1, 0.12, 0.2, 0, 0.42, 2.46, body);
  for (const sx of [-1, 1]) {
    for (const wz of [1.54, -1.48]) {
      const fl = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.052, 8, 20, Math.PI), M.paintMatte);
      fl.rotation.y = Math.PI / 2;
      fl.position.set(sx * (W / 2 - 0.005), 0.4, wz);
      body.add(fl);
    }
    bx(M.steelDark, 0.16, 0.05, 1.9, sx * (W / 2 + 0.06), 0.36, 0.02, body);
    bx(M.chrome, 0.05, 0.05, 2.4, sx * (W / 2 - 0.18), 1.82, -0.58, body);
    bx(M.chrome, 0.16, 0.08, 0.2, sx * 0.64, 0.4, -2.52, body);
    bx(M.paintMatte, 0.34, 0.13, 0.06, sx * 0.72, 0.86, 2.46, body, 0, sx * 0.22);
    bx(suvLed, 0.32, 0.042, 0.04, sx * 0.72, 0.88, 2.49, body, 0, sx * 0.22);
    bx(suvTail, 0.26, 0.3, 0.06, sx * 0.78, 0.98, -2.51, body);
  }

  const { door, wheelPivot, wc } = buildInteriorAndGlass(body, M, W, M.leatherTan, 'sedan', {
    seatY: 0.74,
    seatZ: -0.02,
    roofY: 1.76,
    roofZ0: -1.92,
    roofZ1: 0.28,
    hoodZ: 0.96,
    trunkZ: -2.28,
    beltY: 1.14,
    twoRow: true,
  });

  const wheels: WheelVis[] = [];
  for (const [x, z] of [[0.88, 1.54], [-0.88, 1.54], [0.88, -1.48], [-0.88, -1.48]] as const) {
    const w = buildSportWheel(M, r, 0.27, 0x94a3b8, 0.25, x < 0);
    w.steer.position.set(x, r, z);
    root.add(w.steer);
    wheels.push(w);
  }

  const { board, exit } = buildCarAccess(W, 0.78, -0.02, 0.74, wc);
  return finished({
    root,
    body,
    wheels,
    access: { frame: body, door, doorOpen: -1.15, board, exit, wheel: { pivot: wheelPivot, center: wc, r: 0.175 }, sticks: null },
  });
}

/* ═══════════════════════ 6. Highway Semi-Truck (Tanker / Container / Flatbed) ═══════════════════════ */

export const SEMI_SPEC: WheeledSpec = (() => {
  const r = 0.52;
  const travel = 0.22;
  const hz = 1.4;
  const y = wheelMountY(r, travel, hz);
  return {
    name: 'Heavy Semi Hauler',
    mass: 16500,
    dims: [2.52, 3.75, 11.6],
    com: [0, 1.32, 0.2],
    wheels: [
      { pos: [1.08, y, 4.1], radius: r, width: 0.34, steer: 1, drive: false, handbrake: false },
      { pos: [-1.08, y, 4.1], radius: r, width: 0.34, steer: 1, drive: false, handbrake: false },
      { pos: [1.08, y, 0.85], radius: r, width: 0.54, steer: 0, drive: true, handbrake: true },
      { pos: [-1.08, y, 0.85], radius: r, width: 0.54, steer: 0, drive: true, handbrake: true },
      { pos: [1.08, y, -4.35], radius: r, width: 0.54, steer: 0, drive: false, handbrake: true },
      { pos: [-1.08, y, -4.35], radius: r, width: 0.54, steer: 0, drive: false, handbrake: true },
    ],
    travel,
    suspHz: hz,
    damping: 0.48,
    engine: { maxTorque: 2400, maxPower: 380000, idleRpm: 650, peakTorqueRpm: 1400, redline: 2200 },
    gears: [6.5, 4.4, 3.1, 2.2, 1.6, 1.18, 0.9, 0.72],
    reverse: 6.2,
    finalDrive: 4.1,
    efficiency: 0.86,
    topSpeed: 30,
    brakeTorque: 26000,
    steerMax: 0.5,
    steerSpeedFactor: 0.65,
    mu: 0.82,
    rollingRes: 0.014,
    cdA: 5.8,
    antiRoll: 0.85,
    hull: [
      [1.26, 0.55, 5.7], [-1.26, 0.55, 5.7], [1.26, 0.55, -5.7], [-1.26, 0.55, -5.7],
      [1.26, 3.65, 3.1], [-1.26, 3.65, 3.1], [1.26, 3.65, -5.6], [-1.26, 3.65, -5.6],
    ],
  };
})();

export function buildHighwaySemiTruck(
  variant: 'tanker' | 'box' | 'flatbed' = 'box',
  cabHex = 0x1e3a5f,
  unit = 'TRK-01'
): RoadVehicleModel {
  const M = makeSharedCarMats(cabHex, `semi_${unit}`);
  const root = new THREE.Group();
  root.name = `HighwaySemi_${variant}_${unit}`;
  const body = new THREE.Group();
  root.add(body);

  // Sasis tangga utama truk
  for (const sx of [-0.46, 0.46]) bx(M.steelDark, 0.2, 0.3, 11.1, sx, 0.95, 0.0, body);
  // Tangki solar krom kiri kanan + tangga pijak kabin
  for (const sx of [-1, 1]) {
    cy(M.chrome, 0.34, 1.4, sx * 0.95, 0.84, 2.25, body, 'z', 18);
    bx(M.steelDark, 0.22, 0.05, 0.85, sx * 1.12, 0.66, 3.3, body);
  }

  // Kabin traktor hidung panjang + fairing atap + cerobong krom
  bx(M.paint, 2.42, 0.86, 1.75, 0, 1.48, 4.78, body);
  bx(M.paint, 2.42, 1.78, 2.05, 0, 2.02, 2.95, body);
  bx(M.paint, 2.24, 0.65, 1.6, 0, 3.18, 2.68, body, -0.22);
  bx(M.grilleSlats, 1.38, 0.72, 0.08, 0, 1.46, 5.66, body);
  bx(M.chrome, 2.48, 0.32, 0.2, 0, 0.78, 5.64, body);
  for (const sx of [-0.95, 0.95]) {
    bx(M.headlight, 0.34, 0.16, 0.06, sx, 1.24, 5.64, body);
    cy(M.chrome, 0.075, 2.2, sx * 1.18, 2.45, 2.05, body, 'y', 14);
  }
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 0.76), M.glass);
  ws.position.set(0, 2.44, 3.99);
  ws.rotation.x = -0.18;
  body.add(ws);

  // Pintu pengemudi (setir kanan -x)
  const door = new THREE.Group();
  door.position.set(-1.21, 0, 3.78);
  body.add(door);
  bx(M.paint, 0.07, 1.18, 0.86, 0, 1.75, -0.43, door);
  const dGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.56), M.glass);
  dGlass.rotation.y = -Math.PI / 2;
  dGlass.position.set(-0.04, 2.44, -0.43);
  door.add(dGlass);
  bx(M.chrome, 0.04, 0.04, 0.2, -0.05, 1.82, -0.74, door);

  const wc: V3 = [-0.62, 2.05, 3.55];
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(...wc);
  wheelPivot.rotation.x = -0.55;
  body.add(wheelPivot);
  wheelPivot.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 24), M.rubber));

  // Trailer sesuai varian (seluruhnya bertekstur)
  if (variant === 'tanker') {
    const tankMat = texMat(tankPanelTex(), { rough: 0.22, metal: 0.82, color: 0xe2e8f0 });
    cy(tankMat, 1.15, 7.6, 0, 2.28, -2.0, body, 'z', 28);
    for (const tz of [-5.2, -3.1, -1.0, 1.1]) cy(M.chrome, 1.17, 0.08, 0, 2.28, tz, body, 'z', 28);
    bx(M.steelDark, 1.2, 0.14, 6.2, 0, 3.48, -2.0, body);
  } else if (variant === 'box') {
    const boxMat = texMat(corrugatedTex(0xe2e8f0), { rough: 0.45, metal: 0.38, repeat: [6, 2] });
    bx(boxMat, 2.48, 2.52, 7.9, 0, 2.38, -1.9, body);
    bx(M.steelDark, 2.52, 0.14, 7.96, 0, 1.12, -1.9, body);
    bx(M.chrome, 2.46, 0.08, 7.88, 0, 3.66, -1.9, body);
  } else {
    bx(M.steelDark, 2.48, 0.18, 8.0, 0, 1.18, -1.9, body);
    const caskMat = texMat(tankPanelTex(), { rough: 0.65, metal: 0.35, color: 0x94a3b8 });
    cy(caskMat, 0.86, 4.2, 0, 2.15, -2.1, body, 'z', 24);
    for (const tz of [-3.6, -2.1, -0.6]) cy(M.caliper, 0.9, 0.12, 0, 2.15, tz, body, 'z', 24);
  }

  for (const sx of [-0.95, 0.95]) bx(M.taillight, 0.36, 0.16, 0.06, sx, 0.92, -5.82, body);

  const r = 0.52;
  const wheels: WheelVis[] = [];
  for (const [x, z, wTire] of [
    [1.08, 4.1, 0.34], [-1.08, 4.1, 0.34],
    [1.08, 0.85, 0.54], [-1.08, 0.85, 0.54],
    [1.08, -4.35, 0.54], [-1.08, -4.35, 0.54],
  ] as const) {
    const w = buildSportWheel(M, r, wTire, 0xd1d5db, 0.31, x < 0);
    w.steer.position.set(x, r, z);
    root.add(w.steer);
    wheels.push(w);
  }

  const { board, exit } = buildCarAccess(2.42, 3.78, 3.15, 1.65, wc);
  return finished({
    root,
    body,
    wheels,
    access: { frame: body, door, doorOpen: -1.15, board, exit, wheel: { pivot: wheelPivot, center: wc, r: 0.22 }, sticks: null },
  });
}

/* ═══════════════════════ 7. Model Konsep Historis Ford Nucleon (1958) ═══════════════════════ */

export function buildFordNucleon1958(scale = 1): THREE.Group {
  const M = makeSharedCarMats(0xd6453a, 'ford1958');
  const creamMat = texMat(paintTex(0xf3ead8, 0.08, 'fordCream'), { rough: 0.26, metal: 0.25 });
  const root = new THREE.Group();
  root.name = 'FordNucleon1958';

  const W = 1.88;
  // Kabin sangat menjorok ke depan + sirip ekor era 1950-an + dek reaktor belakang rendah
  const sidePts: Array<[number, number]> = [
    [-2.65, 0.38], [-2.75, 1.15], [-2.55, 0.85], [-1.15, 0.82],
    [0.25, 0.98], [2.42, 0.92], [2.62, 0.52], [2.48, 0.28],
    ...wheelArch(1.48, 0.3, 0.42),
    [0.92, 0.28], [-1.05, 0.28],
    ...wheelArch(-1.55, 0.3, 0.42),
    [-2.4, 0.32],
  ];
  profile(M.paint, sidePts, W, root, 0.04);

  // Sirip ekor kembar khas tahun 1958
  for (const sx of [-0.88, 0.88]) {
    bx(creamMat, 0.08, 0.48, 1.45, sx, 1.06, -2.05, root, -0.18);
    bx(M.taillight, 0.08, 0.14, 0.12, sx, 1.14, -2.76, root);
  }
  // Kubah kaca gelembung kabin depan (cab-forward bubble canopy)
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.86, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), M.glass);
  canopy.scale.set(1.02, 0.68, 1.35);
  canopy.position.set(0, 0.92, 1.25);
  root.add(canopy);
  bx(M.chrome, W + 0.08, 0.14, 0.18, 0, 0.42, 2.6, root);
  bx(M.chrome, W + 0.08, 0.14, 0.18, 0, 0.42, -2.68, root);

  // Kapsul reaktor nuklir bulat dapat-ditukar di buritan
  const pod = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), M.chrome);
  pod.scale.set(1, 0.92, 1.35);
  pod.position.set(0, 0.92, -1.85);
  pod.castShadow = true;
  root.add(pod);
  cy(M.steelDark, 0.46, 0.08, 0, 0.92, -1.85, root, 'z', 24);

  for (const [x, z] of [[0.84, 1.48], [-0.84, 1.48], [0.84, -1.55], [-0.84, -1.55]] as const) {
    const w = buildSportWheel(M, 0.34, 0.22, 0xf8fafc, 0.22, x < 0);
    w.steer.position.set(x, 0.34, z);
    root.add(w.steer);
  }

  root.scale.setScalar(scale);
  return root;
}

/* ═══════════════════════ 8. Armada Pesawat & Peralatan Bandara ═══════════════════════ */

function buildPlaneLandingGear(
  M: CarMats,
  x: number,
  yTop: number,
  z: number,
  wheelR: number,
  dual: boolean,
  parent: THREE.Object3D
) {
  cy(M.chrome, wheelR * 0.22, yTop - wheelR, x, (yTop + wheelR) * 0.5, z, parent, 'y', 14);
  const offsets = dual ? [-wheelR * 0.72, wheelR * 0.72] : [0];
  for (const ox of offsets) {
    const w = buildSportWheel(M, wheelR, wheelR * 0.55, 0xcbd5e1, wheelR * 0.55, x + ox < 0);
    w.steer.position.set(x + ox, wheelR, z);
    parent.add(w.steer);
  }
}

/** Jet Pribadi Eksekutif Triliuner (~28 m) dengan sayap miring, winglet, mesin turbofan belakang, & tangga VIP. */
export function buildExecutiveJet(schemeIdx = 0): THREE.Group {
  const M = makeSharedCarMats(0xf1f5f9, `jet_${schemeIdx}`);
  const skinMat = nwTexMat(aircraftFuselageTex(schemeIdx), { rough: 0.24, metal: 0.48 });
  const root = new THREE.Group();
  root.name = `ExecutiveJet_${schemeIdx}`;

  // Badan pesawat multi-segmen + hidung ogive lengkung halus `LatheGeometry` (profil Gulfstream G700 sejati!)
  const noseY = 2.1;
  cy(skinMat, 1.38, 14.5, 0, noseY, 0.5, root, 'z', 32);
  const ogivePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    const rad = Math.max(0.01, 1.38 * Math.pow(1 - u * u, 0.62));
    ogivePts.push(new THREE.Vector2(rad, u * 4.75));
  }
  const noseGeo = new THREE.LatheGeometry(ogivePts, 32);
  noseGeo.rotateX(Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, M.paint);
  nose.position.set(0, noseY, 7.75);
  nose.castShadow = true;
  nose.receiveShadow = true;
  root.add(nose);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 12), M.paintMatte);
  tip.position.set(0, noseY - 0.04, 12.42);
  root.add(tip);

  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 0.34, 5.2, 32), M.paint);
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.set(0, noseY + 0.15, -9.35);
  tailCone.castShadow = true;
  root.add(tailCone);

  // Kaca kokpit wrap-around 4-panel dengan bingkai titanium
  const cockpitGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.85 });
  bx(cockpitGlass, 1.48, 0.54, 1.55, 0, noseY + 0.72, 8.8, root, 0.36);
  for (const mx of [-0.48, 0, 0.48]) bx(M.chrome, 0.045, 0.56, 1.58, mx, noseY + 0.72, 8.82, root, 0.36);

  // Sayap utama miring ke belakang + winglet vertikal (winding CCW sejati tanpa scale negatif)
  for (const sx of [-1, 1]) {
    const wShape = new THREE.Shape();
    if (sx > 0) {
      wShape.moveTo(0, 2.2);
      wShape.lineTo(0, -2.2);
      wShape.lineTo(12.2, -5.0);
      wShape.lineTo(12.2, -3.4);
    } else {
      wShape.moveTo(0, 2.2);
      wShape.lineTo(-12.2, -3.4);
      wShape.lineTo(-12.2, -5.0);
      wShape.lineTo(0, -2.2);
    }
    wShape.closePath();
    const wGeo = new THREE.ExtrudeGeometry(wShape, { depth: 0.32, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06 });
    wGeo.rotateX(Math.PI / 2);
    const wing = new THREE.Mesh(wGeo, M.paint);
    wing.position.set(sx * 1.1, noseY - 0.5, 0.2);
    wing.castShadow = true;
    wing.receiveShadow = true;
    root.add(wing);

    // Winglet ujung sayap
    bx(M.paint, 0.12, 1.65, 1.45, sx * 13.3, noseY + 0.1, -4.1, root, 0, 0, sx * -0.22);

    // Mesin turbofan belakang + cincin intake krom + bilah kipas turbin 8-daun + exhaust cone
    cy(M.chrome, 0.74, 3.85, sx * 2.05, noseY + 0.65, -7.2, root, 'z', 26);
    cy(M.paintMatte, 0.6, 0.28, sx * 2.05, noseY + 0.65, -5.28, root, 'z', 22);
    cy(M.chrome, 0.18, 0.45, sx * 2.05, noseY + 0.65, -5.18, root, 'z', 14);
    for (let b = 0; b < 8; b++) {
      const ba = (b / 8) * Math.PI * 2;
      bx(M.steelDark, 0.06, 0.52, 0.04, sx * 2.05 + Math.cos(ba) * 0.3, noseY + 0.65 + Math.sin(ba) * 0.3, -5.22, root, 0, 0, ba);
    }
    cy(M.steelDark, 0.44, 0.7, sx * 2.05, noseY + 0.65, -9.25, root, 'z', 18, 0.28);
    bx(M.paint, 0.92, 0.24, 1.25, sx * 1.55, noseY + 0.55, -7.3, root);
  }

  // Fairing sambungan akar sayap + Ekor T-Tail berpita aksen navy-emas
  bx(M.paint, 2.9, 0.65, 5.2, 0, noseY - 0.88, 0.2, root);
  bx(M.paint, 0.24, 4.2, 3.3, 0, noseY + 2.4, -9.8, root, -0.45);
  bx(M.paint, 8.6, 0.2, 1.75, 0, noseY + 4.4, -11.0, root);

  // Roda pendaratan tricycle lengkap dengan lampu pendaratan depan + tangga VIP berkarpet merah & pegangan kuningan
  buildPlaneLandingGear(M, 0, noseY - 1.0, 7.6, 0.36, true, root);
  bx(M.headlight, 0.18, 0.12, 0.06, 0, 1.0, 7.72, root);
  buildPlaneLandingGear(M, -2.4, noseY - 0.8, -0.9, 0.44, true, root);
  buildPlaneLandingGear(M, 2.4, noseY - 0.8, -0.9, 0.44, true, root);

  const carpetMat = texMat(paintTex(0x991b1b, 0.05, 'vip_carpet'), { rough: 0.9, metal: 0 });
  const brassMat = texMat(paintTex(0xd4a64a, 0.06, 'vip_brass'), { rough: 0.22, metal: 0.82 });
  // Pintu kabin kiri (port side standar aviasi) terbuka + tangga airstair VIP berkarpet merah + pegangan kuningan + karpet sambutan apron
  for (let s = 0; s < 8; s++) {
    const sxSt = -(1.52 + s * 0.25);
    const sySt = 1.48 - s * 0.18;
    bx(M.chrome, 0.98, 0.08, 0.32, sxSt, sySt, 5.4, root);
    bx(carpetMat, 0.72, 0.025, 0.28, sxSt, sySt + 0.05, 5.4, root);
  }
  for (const rz of [4.95, 5.85]) {
    tube(brassMat, 0.026, new THREE.Vector3(-1.5, 2.38, rz), new THREE.Vector3(-3.45, 0.98, rz), root, 8);
    tube(brassMat, 0.02, new THREE.Vector3(-3.45, 0.05, rz), new THREE.Vector3(-3.45, 0.98, rz), root, 8);
  }
  bx(carpetMat, 4.6, 0.025, 1.45, -5.4, 0.02, 5.4, root);
  bx(brassMat, 4.64, 0.02, 0.06, -5.4, 0.024, 4.68, root);
  bx(brassMat, 4.64, 0.02, 0.06, -5.4, 0.024, 6.12, root);

  return root;
}

/** Pesawat Komersial Berbadan Lebar (~54 m) untuk gerbang terminal & landasan pacu bandara. */
export function buildWidebodyAirliner(schemeIdx = 1): THREE.Group {
  const M = makeSharedCarMats(0xf8fafc, `airliner_${schemeIdx}`);
  const skinMat = nwTexMat(aircraftFuselageTex(schemeIdx), { rough: 0.26, metal: 0.45, repeat: [2, 1] });
  const root = new THREE.Group();
  root.name = `WidebodyAirliner_${schemeIdx}`;

  const bodyY = 4.2;
  cy(skinMat, 2.95, 34.0, 0, bodyY, 0, root, 'z', 36);
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 2.95, 7.8, 36), M.paint);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, bodyY - 0.15, 20.9);
  nose.castShadow = true;
  root.add(nose);
  const radome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 14), M.paintMatte);
  radome.position.set(0, bodyY - 0.25, 24.8);
  root.add(radome);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 0.55, 10.5, 36), M.paint);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, bodyY + 0.4, -22.2);
  tail.castShadow = true;
  root.add(tail);

  bx(M.glass, 2.8, 0.82, 2.2, 0, bodyY + 1.25, 19.3, root, 0.4);

  for (const sx of [-1, 1]) {
    // Sayap lebar miring ke belakang 50 m span (winding CCW sejati)
    const wShape = new THREE.Shape();
    if (sx > 0) {
      wShape.moveTo(0, 5.0);
      wShape.lineTo(0, -4.6);
      wShape.lineTo(23.5, -10.5);
      wShape.lineTo(23.5, -7.2);
    } else {
      wShape.moveTo(0, 5.0);
      wShape.lineTo(-23.5, -7.2);
      wShape.lineTo(-23.5, -10.5);
      wShape.lineTo(0, -4.6);
    }
    wShape.closePath();
    const wGeo = new THREE.ExtrudeGeometry(wShape, { depth: 0.65, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12 });
    wGeo.rotateX(Math.PI / 2);
    const wing = new THREE.Mesh(wGeo, M.paint);
    wing.position.set(sx * 2.4, bodyY - 0.9, 1.5);
    wing.castShadow = true;
    wing.receiveShadow = true;
    root.add(wing);

    bx(M.paint, 0.2, 2.6, 2.4, sx * 25.8, bodyY - 0.1, -8.8, root, 0, 0, sx * -0.18);

    // Mesin turbofan bypass besar di bawah sayap
    cy(M.chrome, 1.38, 4.9, sx * 9.8, bodyY - 2.35, 3.2, root, 'z', 28);
    cy(M.paintMatte, 1.22, 0.3, sx * 9.8, bodyY - 2.35, 5.65, root, 'z', 24);
    bx(M.paint, 0.48, 1.4, 2.8, sx * 9.8, bodyY - 1.3, 2.8, root);
  }

  // Stabilizer ekor vertikal & horizontal
  const tailPaint = texMat(paintTex(schemeIdx % 2 === 0 ? 0x0f4c81 : 0xb91c1c, 0.05, `tail_${schemeIdx}`), { rough: 0.3, metal: 0.35 });
  bx(tailPaint, 0.42, 8.6, 5.6, 0, bodyY + 5.1, -22.8, root, -0.42);
  bx(M.paint, 16.4, 0.38, 3.4, 0, bodyY + 1.2, -23.8, root);

  buildPlaneLandingGear(M, 0, bodyY - 2.1, 17.5, 0.56, true, root);
  buildPlaneLandingGear(M, -4.8, bodyY - 1.8, -1.8, 0.68, true, root);
  buildPlaneLandingGear(M, 4.8, bodyY - 1.8, -1.8, 0.68, true, root);

  return root;
}

/** Traktor bagasi bandara + 3 gerobak koper untuk suasana apron hidup. */
export function buildAirportTugAndCarts(): THREE.Group {
  const M = makeSharedCarMats(0xf59e0b, 'airtug');
  const root = new THREE.Group();
  root.name = 'AirportTugAndCarts';
  bx(M.paint, 1.55, 0.95, 2.7, 0, 0.72, 0, root);
  bx(M.glass, 1.38, 0.72, 1.35, 0, 1.52, -0.1, root);
  bx(M.paintMatte, 1.44, 0.08, 1.45, 0, 1.9, -0.1, root);
  for (const [x, z] of [[0.72, 0.9], [-0.72, 0.9], [0.72, -0.9], [-0.72, -0.9]] as const) {
    const w = buildSportWheel(M, 0.32, 0.22, 0x334155, 0.18, x < 0);
    w.steer.position.set(x, 0.32, z);
    root.add(w.steer);
  }
  for (let c = 1; c <= 3; c++) {
    const cz = -c * 3.1;
    bx(M.steelDark, 0.1, 0.08, 1.0, 0, 0.4, cz + 1.45, root);
    bx(M.chrome, 1.48, 0.14, 2.2, 0, 0.42, cz, root);
    bx(M.paintMatte, 1.32, 0.82, 2.0, 0, 0.92, cz, root);
    for (const [x, z] of [[0.68, cz + 0.7], [-0.68, cz + 0.7], [0.68, cz - 0.7], [-0.68, cz - 0.7]] as const) {
      const w = buildSportWheel(M, 0.24, 0.16, 0x475569, 0.14, x < 0);
      w.steer.position.set(x, 0.24, z);
      root.add(w.steer);
    }
  }
  return root;
}

/** Garbarata (Passenger Boarding Bridge) berkoridor kaca & baja ke gerbang pesawat. */
export function buildJetwayBridge(length = 24, angleYaw = 0): THREE.Group {
  const M = makeSharedCarMats(0xdbe2ea, 'jetway');
  const root = new THREE.Group();
  root.rotation.y = angleYaw;
  const deckY = 4.6;
  bx(M.chrome, 2.8, 0.28, length, 0, deckY - 1.2, -length * 0.5, root);
  bx(M.paint, 2.8, 0.22, length, 0, deckY + 1.4, -length * 0.5, root);
  for (const sx of [-1.32, 1.32]) bx(M.glass, 0.08, 2.35, length - 0.6, sx, deckY + 0.1, -length * 0.5, root);
  // Menara roda penggerak garbarata
  for (const sx of [-1.15, 1.15]) cy(M.steelDark, 0.16, deckY - 0.9, sx, (deckY - 0.9) * 0.5, -length + 3.2, root, 'y', 12);
  bx(M.steelDark, 2.6, 0.3, 1.1, 0, 0.52, -length + 3.2, root);
  for (const sx of [-1.15, 1.15]) {
    const w = buildSportWheel(M, 0.42, 0.26, 0x475569, 0.24, sx < 0);
    w.steer.position.set(sx, 0.42, -length + 3.2);
    root.add(w.steer);
  }
  return root;
}

/* ═══════════════════════ 4. Smartphone Titanium 3D & Superyacht Mewah 70 Meter ═══════════════════════ */

/** Ponsel titanium 3D dengan layar panggilan aktif ke showroom resmi `0800-NUCLEON`. */
export function buildLuxurySmartphone(): THREE.Group {
  const M = makeSharedCarMats(0x1f2937, 'phone');
  const root = new THREE.Group();
  root.name = 'BillionaireSmartphone';

  // Bodi titanium + pulau tiga kamera belakang
  bx(M.steelDark, 0.082, 0.168, 0.01, 0, 0, 0, root);
  bx(M.paintMatte, 0.032, 0.036, 0.004, 0.018, 0.056, 0.007, root);
  for (const [cx, cyPos] of [[0.01, 0.064], [0.026, 0.056], [0.01, 0.048]] as const) {
    cy(M.chrome, 0.006, 0.004, cx, cyPos, 0.009, root, 'z', 12);
  }

  // Layar OLED menyala menghadap wajah pengguna (-z lokal)
  const scrMat = nwTexMat(smartphoneScreenTex(), {
    rough: 0.12,
    metal: 0.05,
    emissive: 0xffffff,
    emissiveMap: smartphoneScreenTex(),
    emissiveIntensity: 0.85,
  });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.074, 0.156), scrMat);
  scr.position.set(0, 0, -0.0056);
  scr.rotation.y = Math.PI;
  root.add(scr);

  return root;
}

/** Superyacht mewah 70 m multi-dek berpahatan lengkung (clipper bow, 3 dek bertingkat ber-overhang, tangga luar, kolam buritan + kursi jemur, pagar baja, sekoci tender & radar). */
export function buildBillionaireYacht(): { root: THREE.Group; radar: THREE.Object3D } {
  const M = makeSharedCarMats(0xf8fafc, 'yacht');
  const hullMat = nwTexMat(yachtHullTex(), { rough: 0.22, metal: 0.3, bump: paintBump(), bumpScale: 0.1 });
  const navyMat = texMat(paintTex(0x0f2942, 0.06, 'yacht_navy'), { rough: 0.28, metal: 0.35 });
  const teakMat = nwTexMat(cedarWoodSlatTex(), { rough: 0.72, metal: 0.04, repeat: [6, 16] });
  const poolMat = nwTexMat(infinityPoolWaterTex(), { rough: 0.08, metal: 0.15, emissive: 0x0c4a6e, emissiveIntensity: 0.28 });
  const heliMat = nwTexMat(helipadRoofTex(), { rough: 0.75, metal: 0.12 });
  const creamMat = texMat(paintTex(0xf5f0e4, 0.05, 'yacht_cream'), { rough: 0.85, metal: 0 });

  const root = new THREE.Group();
  root.name = 'BillionaireSuperyacht_70m';

  // Helper extrude siluet dek melengkung simetris (menghilangkan kesan kotak-tumpuk!)
  const makeDeckSlab = (
    mat: THREE.Material,
    ptsHalf: Array<[number, number]>,
    thick: number,
    yTop: number,
    uvScale = 14
  ) => {
    const s = new THREE.Shape();
    s.moveTo(0, ptsHalf[0][1]);
    for (let i = 0; i < ptsHalf.length; i++) s.lineTo(ptsHalf[i][0], ptsHalf[i][1]);
    for (let i = ptsHalf.length - 1; i >= 0; i--) s.lineTo(-ptsHalf[i][0], ptsHalf[i][1]);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: thick,
      bevelEnabled: true,
      bevelSize: 0.18,
      bevelThickness: 0.16,
      bevelSegments: 2,
    });
    g.rotateX(Math.PI / 2);
    g.computeVertexNormals();
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / uvScale, pos.getZ(i) / uvScale);
    uv.needsUpdate = true;
    const me = new THREE.Mesh(g, mat);
    me.position.y = yTop;
    me.castShadow = true;
    me.receiveShadow = true;
    root.add(me);
    return me;
  };

  // 1. Lambung Clipper-Bow 70 m dengan garis chine, jendela porthole, & bulwark haluan miring
  const hullPlan = new THREE.Shape();
  hullPlan.moveTo(-5.8, -32.5);
  hullPlan.lineTo(5.8, -32.5);
  hullPlan.lineTo(6.3, -8);
  hullPlan.lineTo(5.6, 14);
  hullPlan.quadraticCurveTo(3.6, 26, 0, 36.2);
  hullPlan.quadraticCurveTo(-3.6, 26, -5.6, 14);
  hullPlan.lineTo(-6.3, -8);
  hullPlan.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hullPlan, {
    depth: 5.4,
    bevelEnabled: true,
    bevelSize: 0.42,
    bevelThickness: 0.42,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.computeVertexNormals();
  const hPos = hullGeo.attributes.position as THREE.BufferAttribute;
  const hUv = hullGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < hPos.count; i++) {
    hUv.setXY(i, (hPos.getZ(i) + 35) / 72, (hPos.getY(i) + 5.4) / 5.8);
  }
  hUv.needsUpdate = true;
  const hullMesh = new THREE.Mesh(hullGeo, hullMat);
  hullMesh.position.y = 4.25;
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  root.add(hullMesh);

  // Bulwark haluan depan melengkung + dek kayu jati penuh
  makeDeckSlab(teakMat, [[5.5, -31.5], [5.9, -8], [5.2, 14], [2.4, 27], [0.2, 34.8]], 0.28, 4.55, 8);
  // Beach club buritan + 2 tangga melengkung naik ke main deck
  bx(teakMat, 11.4, 0.35, 6.2, 0, 1.25, -34.6, root);
  for (const sx of [-4.6, 4.6]) {
    for (let st = 0; st < 7; st++) bx(teakMat, 1.5, 0.16, 0.55, sx, 1.55 + st * 0.42, -32.2 + st * 0.42, root);
  }
  // Kolam renang kaca infinity buritan + 4 kursi jemur mewah + 2 payung dek
  bx(M.glass, 6.4, 1.25, 4.6, 0, 5.1, -24.8, root);
  bx(poolMat, 5.9, 1.15, 4.1, 0, 5.14, -24.8, root);
  for (const sx of [-4.1, 4.1]) {
    for (const lz of [-28.5, -26.0]) {
      bx(teakMat, 0.9, 0.26, 2.0, sx, 4.75, lz, root);
      bx(creamMat, 0.84, 0.14, 1.9, sx, 4.94, lz, root);
      bx(creamMat, 0.84, 0.45, 0.14, sx, 5.18, lz - 0.85, root, -0.45);
    }
    // Payung dek mewah
    cy(M.chrome, 0.05, 2.7, sx, 6.0, -27.2, root, 'y', 10);
    const umb = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.55, 8), creamMat);
    umb.position.set(sx, 7.45, -27.2);
    umb.castShadow = true;
    root.add(umb);
  }

  // Helipad haluan 'H' + sofa lounge haluan melengkung
  const heli = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.18, 32), heliMat);
  heli.position.set(0, 4.72, 22.8);
  root.add(heli);
  bx(creamMat, 4.4, 0.55, 1.1, 0, 4.9, 15.6, root);
  bx(teakMat, 2.2, 0.48, 1.1, 0, 4.86, 17.2, root);

  // Pagar stanchion baja tahan karat sekeliling haluan & samping main deck
  for (const sx of [-1, 1]) {
    for (let z = -29; z <= 24; z += 4.5) {
      const rx = z > 14 ? 5.2 - (z - 14) * 0.25 : 5.75;
      cy(M.chrome, 0.03, 0.95, sx * rx, 5.05, z, root, 'y', 6);
    }
    tube(M.chrome, 0.032, new THREE.Vector3(sx * 5.75, 5.5, -29), new THREE.Vector3(sx * 5.2, 5.5, 14), root, 8);
    tube(M.chrome, 0.032, new THREE.Vector3(sx * 5.2, 5.5, 14), new THREE.Vector3(sx * 1.1, 5.5, 32.5), root, 8);
  }

  // 2. Superstruktur 3-Dek Berbentuk Melengkung Aerodinamis (bukan tumpukan kotak!)
  // Dek 1 — Main Salon & Alis Atap Melengkung
  makeDeckSlab(M.paint, [[4.9, -19], [5.1, 2], [4.5, 11.5], [2.4, 14.2]], 2.75, 7.45, 16);
  makeDeckSlab(navyMat, [[5.05, -17.5], [5.22, 1.5], [4.58, 10.6], [2.5, 13.4]], 1.75, 7.0, 16);
  makeDeckSlab(M.paint, [[5.3, -21.2], [5.45, 2], [4.85, 12.2], [2.5, 15.2]], 0.36, 7.82, 16);
  makeDeckSlab(teakMat, [[5.0, -20.8], [5.15, 1.8], [4.6, 11.8], [2.2, 14.6]], 0.14, 7.96, 8);

  // Dek 2 — Upper Owner Deck + Kaca Salon Panoramik + Sekoci Tender di Samping
  makeDeckSlab(M.paint, [[4.25, -14.5], [4.4, 3.5], [3.75, 9.8], [2.0, 12.2]], 2.55, 10.55, 16);
  makeDeckSlab(navyMat, [[4.4, -13.2], [4.55, 3.2], [3.9, 9.2], [2.1, 11.4]], 1.62, 10.15, 16);
  makeDeckSlab(M.paint, [[4.7, -17.4], [4.8, 3.8], [4.1, 10.8], [2.1, 13.5]], 0.34, 10.9, 16);
  makeDeckSlab(teakMat, [[4.45, -17.0], [4.55, 3.5], [3.9, 10.2], [1.9, 12.8]], 0.14, 11.02, 8);

  // Dek 3 — Bridge Wheelhouse Miring + Sun Deck
  makeDeckSlab(M.paint, [[3.6, -9.5], [3.8, 2.8], [3.2, 7.8], [1.8, 9.6]], 2.2, 13.25, 14);
  makeDeckSlab(navyMat, [[3.75, -8.0], [3.95, 2.5], [3.35, 7.4], [1.95, 9.1]], 1.35, 12.88, 14);
  makeDeckSlab(M.paint, [[4.05, -12.0], [4.2, 3.2], [3.5, 8.6], [1.9, 10.4]], 0.3, 13.55, 14);
  makeDeckSlab(teakMat, [[3.8, -11.6], [3.9, 2.8], [3.2, 7.8], [1.6, 9.6]], 0.12, 13.66, 8);

  // Sekoci speedboat tender di dek buritan atas
  for (const sx of [-2.4, 2.4]) {
    bx(M.paint, 1.35, 0.55, 4.2, sx, 8.35, -17.2, root);
    bx(navyMat, 1.4, 0.22, 4.25, sx, 8.22, -17.2, root);
    bx(M.glass, 1.1, 0.38, 0.9, sx, 8.75, -16.6, root, -0.35);
  }

  // Tangga eksterior penghubung dek 1 → dek 2 → sun deck
  for (let st = 0; st < 6; st++) {
    bx(teakMat, 1.3, 0.12, 0.42, -3.5, 8.15 + st * 0.44, -19.2 + st * 0.42, root);
    bx(teakMat, 1.2, 0.12, 0.42, 3.2, 11.2 + st * 0.42, -14.8 + st * 0.42, root);
  }

  // Tiang radar aerodinamis sayap miring + 2 kubah Ku-Band Satcom + pemindai X-band
  bx(M.paint, 0.65, 3.9, 2.4, -2.5, 15.2, -1.8, root, -0.42);
  bx(M.paint, 0.65, 3.9, 2.4, 2.5, 15.2, -1.8, root, -0.42);
  bx(M.paint, 6.2, 0.45, 2.2, 0, 17.0, -2.8, root);
  bx(navyMat, 6.3, 0.14, 2.25, 0, 17.02, -2.8, root);
  for (const sx of [-1.95, 1.95]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 14), M.paint);
    dome.position.set(sx, 17.95, -2.8);
    root.add(dome);
  }
  const radar = new THREE.Group();
  radar.position.set(0, 18.2, -2.4);
  bx(M.paint, 0.3, 0.85, 0.3, 0, 0.28, 0, radar);
  bx(M.chrome, 2.8, 0.2, 0.26, 0, 0.8, 0, radar);
  root.add(radar);

  // Lengkung rusuk samping aerodinamis menyatukan Dek 1 → Dek 2 → Dek 3 (siluet Lürssen/Oceanco sejati!)
  const warmSalon = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.55, roughness: 0.3 });
  for (const sx of [-1, 1]) {
    tube(M.paint, 0.38, new THREE.Vector3(sx * 5.25, 4.6, -20.5), new THREE.Vector3(sx * 4.55, 10.7, -14.0), root, 10);
    tube(M.paint, 0.32, new THREE.Vector3(sx * 4.55, 10.7, -14.0), new THREE.Vector3(sx * 3.85, 13.5, -8.5), root, 10);
    tube(M.paint, 0.34, new THREE.Vector3(sx * 4.9, 4.6, 14.5), new THREE.Vector3(sx * 4.1, 10.8, 11.2), root, 10);
    tube(M.paint, 0.28, new THREE.Vector3(sx * 4.1, 10.8, 11.2), new THREE.Vector3(sx * 3.25, 13.5, 8.6), root, 10);
    // Strip lampu interior salon hangat di balik kaca panoramik
    bx(warmSalon, 0.14, 0.22, 24.0, sx * 4.88, 6.95, -2.5, root);
    bx(warmSalon, 0.14, 0.2, 18.0, sx * 4.28, 10.08, -1.5, root);
    // Pagar kaca dek atas
    bx(M.chrome, 0.05, 0.05, 29.0, sx * 5.15, 8.85, -4.5, root);
    bx(M.chrome, 0.05, 0.05, 22.0, sx * 4.45, 11.85, -2.5, root);
  }

  // Buih gelombang buritan halus tepat di belakang transom (tanpa strip miring melayang di samping lambung!)
  const wakeMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.45,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const wakeMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 24), wakeMat);
  wakeMesh.rotation.x = -Math.PI / 2;
  wakeMesh.position.set(0, 0.08, -46.5);
  root.add(wakeMesh);

  return { root, radar };
}
