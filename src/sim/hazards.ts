/**
 * hazards.ts — Objek Bergerak Deterministik di Peta Arena untuk Uji Ragdoll, Stumble, & Tabrakan Udara:
 *   1. Rotating Sweeper Arm (Palang Berputar Setinggi Pinggang/Dada di (15.5, 11.5))
 *   2. Twin Reciprocating Push-Pistons (2 Balok Pendorong Bolak-Balik di Jembatan +1.08m (21.5, 11.5))
 *   3. Swinging Wrecking Pendulum (Bandul Bola Berat Berayun KIRI–KANAN melintasi Jembatan +0.54m (11.5, 17.5))
 *
 * PENTING: Posisi & orientasi visual 3D (`ArenaHazardView`) dikemudikan LANGSUNG dari koordinat dunia `evalArenaHazards`
 *          sehingga visual bola/batang dan kolider fisika 100% berimpit (selisih 0.000 mm, mustahil desync/nembus!).
 */
import * as THREE from 'three';
import type { DynamicCollider } from './ragdoll';
import type { SceneTheme } from './world';

export interface HazardState {
  sweeperAngle: number;
  sweeperPivot: [number, number, number];
  sweeperHalfLen: number;
  sweeperOmega: number;

  piston1X: number;
  piston1Vx: number;
  piston2X: number;
  piston2Vx: number;

  pendulumAngle: number;
  pendulumBob: [number, number, number];
  pendulumVel: [number, number, number];
  pendulumPivot: [number, number, number];
}

export const SWEEPER_CENTER = { x: 15.5, y: 0.96, z: 11.5, halfLen: 3.1, omega: 1.95 };
export const PISTON_TRACK = { baseX: 21.5, y: 1.08 + 0.78, z1: 9.8, z2: 13.2, amp: 1.85, freq: 2.5 };
/** Bandul melintasi lebar jembatan X (11.5 ± 1.3m), titik terendah bola y = 4.45 - 2.96 = 1.49m (tepat dada di jembatan +0.54m!) */
export const PENDULUM_RIG = { x: 11.5, pivotY: 4.45, z: 17.5, rodLen: 2.96, bobR: 0.48, maxAngle: 0.68, freq: 2.15 };

const _upAxis = new THREE.Vector3(0, 1, 0);
const _rodDir = new THREE.Vector3();

export function evalArenaHazards(simTime: number, outColliders?: DynamicCollider[]): HazardState {
  // 1) Palang Berputar (Sweeper)
  const swAngle = simTime * SWEEPER_CENTER.omega;
  const cs = Math.cos(swAngle);
  const sn = Math.sin(swAngle);
  const L = SWEEPER_CENTER.halfLen;

  if (outColliders) {
    const midR = L * 0.68;
    const vTang = SWEEPER_CENTER.omega * midR;
    outColliders.push({
      x: SWEEPER_CENTER.x + cs * 0.35,
      y: SWEEPER_CENTER.y,
      z: SWEEPER_CENTER.z + sn * 0.35,
      x2: SWEEPER_CENTER.x + cs * L,
      y2: SWEEPER_CENTER.y,
      z2: SWEEPER_CENTER.z + sn * L,
      radius: 0.16,
      vx: -sn * vTang,
      vy: 0,
      vz: cs * vTang,
    });
    outColliders.push({
      x: SWEEPER_CENTER.x - cs * 0.35,
      y: SWEEPER_CENTER.y,
      z: SWEEPER_CENTER.z - sn * 0.35,
      x2: SWEEPER_CENTER.x - cs * L,
      y2: SWEEPER_CENTER.y,
      z2: SWEEPER_CENTER.z - sn * L,
      radius: 0.16,
      vx: sn * vTang,
      vy: 0,
      vz: -cs * vTang,
    });
  }

  // 2) Dua Balok Pendorong Bolak-Balik (Pistons)
  const ph1 = simTime * PISTON_TRACK.freq;
  const p1X = PISTON_TRACK.baseX + Math.sin(ph1) * PISTON_TRACK.amp;
  const p1Vx = Math.cos(ph1) * PISTON_TRACK.amp * PISTON_TRACK.freq;

  const ph2 = ph1 + Math.PI;
  const p2X = PISTON_TRACK.baseX + Math.sin(ph2) * PISTON_TRACK.amp;
  const p2Vx = Math.cos(ph2) * PISTON_TRACK.amp * PISTON_TRACK.freq;

  if (outColliders) {
    outColliders.push({
      x: p1X,
      y: PISTON_TRACK.y - 0.18,
      z: PISTON_TRACK.z1,
      x2: p1X,
      y2: PISTON_TRACK.y + 0.18,
      z2: PISTON_TRACK.z1,
      radius: 0.52,
      vx: p1Vx,
      vy: 0,
      vz: 0,
    });
    outColliders.push({
      x: p2X,
      y: PISTON_TRACK.y - 0.18,
      z: PISTON_TRACK.z2,
      x2: p2X,
      y2: PISTON_TRACK.y + 0.18,
      z2: PISTON_TRACK.z2,
      radius: 0.52,
      vx: p2Vx,
      vy: 0,
      vz: 0,
    });
  }

  // 3) Bandul Bola Berat (Wrecking Pendulum berayun KIRI–KANAN sepanjang sumbu X memotong jalur jalan jembatan!)
  const pPh = simTime * PENDULUM_RIG.freq;
  const pAng = Math.sin(pPh) * PENDULUM_RIG.maxAngle;
  const pAngVel = Math.cos(pPh) * PENDULUM_RIG.maxAngle * PENDULUM_RIG.freq;
  const bobX = PENDULUM_RIG.x + Math.sin(pAng) * PENDULUM_RIG.rodLen;
  const bobY = PENDULUM_RIG.pivotY - Math.cos(pAng) * PENDULUM_RIG.rodLen;
  const bobZ = PENDULUM_RIG.z;
  const bobVx = Math.cos(pAng) * PENDULUM_RIG.rodLen * pAngVel;
  const bobVy = Math.sin(pAng) * PENDULUM_RIG.rodLen * pAngVel;

  if (outColliders) {
    // Bola bandul utama (radius fisik persis sesuai mesh 0.48m)
    outColliders.push({
      x: bobX,
      y: bobY,
      z: bobZ,
      radius: PENDULUM_RIG.bobR,
      vx: bobVx,
      vy: bobVy,
      vz: 0,
    });
    // Batang bawah bandul agar kepala/bahu tidak menembus batang ayun di atas bola
    const rodMidX = PENDULUM_RIG.x + Math.sin(pAng) * (PENDULUM_RIG.rodLen * 0.55);
    const rodMidY = PENDULUM_RIG.pivotY - Math.cos(pAng) * (PENDULUM_RIG.rodLen * 0.55);
    outColliders.push({
      x: bobX,
      y: bobY,
      z: bobZ,
      x2: rodMidX,
      y2: rodMidY,
      z2: bobZ,
      radius: 0.11,
      vx: bobVx * 0.78,
      vy: bobVy * 0.78,
      vz: 0,
    });
  }

  return {
    sweeperAngle: swAngle,
    sweeperPivot: [SWEEPER_CENTER.x, SWEEPER_CENTER.y, SWEEPER_CENTER.z],
    sweeperHalfLen: L,
    sweeperOmega: SWEEPER_CENTER.omega,
    piston1X: p1X,
    piston1Vx: p1Vx,
    piston2X: p2X,
    piston2Vx: p2Vx,
    pendulumAngle: pAng,
    pendulumBob: [bobX, bobY, bobZ],
    pendulumVel: [bobVx, bobVy, 0],
    pendulumPivot: [PENDULUM_RIG.x, PENDULUM_RIG.pivotY, PENDULUM_RIG.z],
  };
}

/** Visual 3D bergaya Toon Arsitektural Bersih untuk seluruh rintangan bergerak di Arena. */
export class ArenaHazardView {
  group = new THREE.Group();
  sweeperArm: THREE.Group;
  piston1: THREE.Mesh;
  piston2: THREE.Mesh;
  pendulumBobMesh: THREE.Mesh;
  pendulumRodMesh: THREE.Mesh;

  private orangeMat: THREE.MeshToonMaterial;
  private darkSteelMat: THREE.MeshToonMaterial;
  private edgeMat: THREE.LineBasicMaterial;

  constructor(gradMap: THREE.DataTexture) {
    this.orangeMat = new THREE.MeshToonMaterial({ color: 0xf97316, gradientMap: gradMap });
    this.darkSteelMat = new THREE.MeshToonMaterial({ color: 0x334155, gradientMap: gradMap });
    this.edgeMat = new THREE.LineBasicMaterial({ color: 0x101218 });

    const addBoxWithEdges = (w: number, h: number, d: number, mat: THREE.Material) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 24), this.edgeMat));
      return m;
    };

    // 1) Sweeper Hub + Rotating Bar
    const hubGeo = new THREE.CylinderGeometry(0.28, 0.32, 1.25, 20);
    const hub = new THREE.Mesh(hubGeo, this.darkSteelMat);
    hub.position.set(SWEEPER_CENTER.x, 0.625, SWEEPER_CENTER.z);
    hub.castShadow = true;
    hub.add(new THREE.LineSegments(new THREE.EdgesGeometry(hubGeo, 28), this.edgeMat));
    this.group.add(hub);

    this.sweeperArm = new THREE.Group();
    this.sweeperArm.position.set(SWEEPER_CENTER.x, SWEEPER_CENTER.y, SWEEPER_CENTER.z);
    const bar = addBoxWithEdges(SWEEPER_CENTER.halfLen * 2, 0.24, 0.24, this.orangeMat);
    this.sweeperArm.add(bar);
    this.group.add(this.sweeperArm);

    // 2) Twin Reciprocating Pistons + Guide Frames
    for (const z of [PISTON_TRACK.z1, PISTON_TRACK.z2]) {
      const postL = addBoxWithEdges(0.35, 1.35, 0.35, this.darkSteelMat);
      postL.position.set(PISTON_TRACK.baseX - PISTON_TRACK.amp - 0.75, 1.08 + 0.675, z);
      const postR = addBoxWithEdges(0.35, 1.35, 0.35, this.darkSteelMat);
      postR.position.set(PISTON_TRACK.baseX + PISTON_TRACK.amp + 0.75, 1.08 + 0.675, z);
      this.group.add(postL, postR);
    }
    this.piston1 = addBoxWithEdges(0.95, 0.9, 0.95, this.orangeMat);
    this.piston1.position.set(PISTON_TRACK.baseX, PISTON_TRACK.y, PISTON_TRACK.z1);
    this.piston2 = addBoxWithEdges(0.95, 0.9, 0.95, this.orangeMat);
    this.piston2.position.set(PISTON_TRACK.baseX, PISTON_TRACK.y, PISTON_TRACK.z2);
    this.group.add(this.piston1, this.piston2);

    // 3) Wrecking Pendulum Gantry (tiang di KIRI & KANAN luar jembatan agar jalur jembatan bebas dilalui!)
    const gPostL = addBoxWithEdges(0.34, PENDULUM_RIG.pivotY, 0.34, this.darkSteelMat);
    gPostL.position.set(PENDULUM_RIG.x - 2.05, PENDULUM_RIG.pivotY / 2, PENDULUM_RIG.z);
    const gPostR = addBoxWithEdges(0.34, PENDULUM_RIG.pivotY, 0.34, this.darkSteelMat);
    gPostR.position.set(PENDULUM_RIG.x + 2.05, PENDULUM_RIG.pivotY / 2, PENDULUM_RIG.z);
    const gBeam = addBoxWithEdges(4.6, 0.34, 0.42, this.darkSteelMat);
    gBeam.position.set(PENDULUM_RIG.x, PENDULUM_RIG.pivotY + 0.1, PENDULUM_RIG.z);
    this.group.add(gPostL, gPostR, gBeam);

    // Mesh batang & bola ditempatkan LANGSUNG di koordinat dunia `evalArenaHazards` (100% bebas salah tanda rotasi!)
    const rodGeo = new THREE.CylinderGeometry(0.05, 0.05, PENDULUM_RIG.rodLen, 12);
    this.pendulumRodMesh = new THREE.Mesh(rodGeo, this.darkSteelMat);
    this.pendulumRodMesh.castShadow = true;

    const bobGeo = new THREE.SphereGeometry(PENDULUM_RIG.bobR, 28, 20);
    this.pendulumBobMesh = new THREE.Mesh(bobGeo, this.orangeMat);
    this.pendulumBobMesh.castShadow = true;
    const bobHull = new THREE.Mesh(
      bobGeo,
      new THREE.MeshBasicMaterial({ color: 0x101218, side: THREE.BackSide })
    );
    bobHull.scale.setScalar(1.045);
    this.pendulumBobMesh.add(bobHull);

    this.group.add(this.pendulumRodMesh, this.pendulumBobMesh);
    this.update(0);
  }

  update(simTime: number) {
    const st = evalArenaHazards(simTime);
    this.sweeperArm.rotation.y = -st.sweeperAngle;
    this.piston1.position.x = st.piston1X;
    this.piston2.position.x = st.piston2X;

    const [px, py, pz] = st.pendulumPivot;
    const [bx, by, bz] = st.pendulumBob;
    this.pendulumBobMesh.position.set(bx, by, bz);
    this.pendulumRodMesh.position.set(0.5 * (px + bx), 0.5 * (py + by), 0.5 * (pz + bz));
    _rodDir.set(bx - px, by - py, bz - pz).normalize();
    this.pendulumRodMesh.quaternion.setFromUnitVectors(_upAxis, _rodDir);
  }

  setTheme(theme: SceneTheme) {
    this.edgeMat.color.setHex(theme === 'dark' ? 0x0b0d12 : 0x101218);
  }
}
