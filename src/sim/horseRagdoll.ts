/**
 * horseRagdoll.ts — Simulasi Ragdoll Kuda Fisika Murni 14-Partikel (Newtonian 8-Substep, Bebas & Realistis).
 *
 * Arsitektur Fisika Kuda (~500 kg):
 *  • 4 partikel trus barrel inti (`ChestL, ChestR, CroupL, CroupR`) menjaga dimensi badan kuda kokoh tanpa melar.
 *  • Leher (`NeckTop`) & Kepala (`HeadTip`) bebas mengayun mengikuti inersia tabrakan & gravitasi.
 *  • Keempat kaki (`MidFL..HR`, `HoofFL..HR`) 100% bebas bergerak, terpelanting, & terseret di tanah (0% kaku!).
 *  • Kolisi lantai (`Terrain`), dinding padat (`solids`), & kotak tinggi (`collideElevatedBoxes`) 0.0mm tembus.
 */
import * as THREE from 'three';
import { HORSE_DIM } from './horseModel';
import type { Terrain } from './terrain';

const enum HP {
  ChestL = 0,
  ChestR = 1,
  CroupL = 2,
  CroupR = 3,
  NeckTop = 4,
  HeadTip = 5,
  MidFL = 6,
  MidFR = 7,
  MidHL = 8,
  MidHR = 9,
  HoofFL = 10,
  HoofFR = 11,
  HoofHL = 12,
  HoofHR = 13,
  COUNT = 14,
}

interface HParticle {
  p: THREE.Vector3;
  v: THREE.Vector3;
  w: number;
  r: number;
  grounded: boolean;
}

interface HLink {
  a: number;
  b: number;
  len: number;
}

export interface HorseRagdollRenderState {
  bodyPos: THREE.Vector3;
  bodyQuat: THREE.Quaternion;
  groundY: number;
  neckDirWorld: THREE.Vector3;
  headDirWorld: THREE.Vector3;
  midsWorld: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  hoovesWorld: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
}

const _d = new THREE.Vector3();
const _relV = new THREE.Vector3();
const _xAx = new THREE.Vector3();
const _yAx = new THREE.Vector3();
const _zAx = new THREE.Vector3();
const _u1 = new THREE.Vector3();
const _u2 = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _loc = new THREE.Vector3();
const _m4 = new THREE.Matrix4();
const _col = { x: 0, z: 0, nx: 0, nz: 0, hit: false };

export class HorseRagdollSim {
  pts: HParticle[] = [];
  links: HLink[] = [];
  bodyPos = new THREE.Vector3();
  bodyQuat = new THREE.Quaternion();

  elapsed = 0;
  settledTime = 0;
  settled = false;
  peakSpeed = 0;

  readonly renderState: HorseRagdollRenderState = {
    bodyPos: new THREE.Vector3(),
    bodyQuat: new THREE.Quaternion(),
    groundY: 0,
    neckDirWorld: new THREE.Vector3(0, 1, 0.5),
    headDirWorld: new THREE.Vector3(0, -0.3, 1),
    midsWorld: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    hoovesWorld: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
  };

  constructor() {
    const masses = [
      115, 115, 115, 115, // ChestL, ChestR, CroupL, CroupR
      32, 22,             // NeckTop, HeadTip
      11, 11, 11, 11,     // MidFL..HR
      6, 6, 6, 6,         // HoofFL..HR
    ];
    const radii = [
      0.33, 0.33, 0.33, 0.33, // Barrel half-thickness (~0.32m) -> 0% barrel masuk tanah!
      0.17, 0.16,             // Leher & Kepala
      0.065, 0.065, 0.065, 0.065,
      0.060, 0.060, 0.060, 0.060,
    ];
    for (let i = 0; i < HP.COUNT; i++) {
      this.pts.push({
        p: new THREE.Vector3(),
        v: new THREE.Vector3(),
        w: 1 / masses[i],
        r: radii[i],
        grounded: false,
      });
    }

    const addL = (a: number, b: number, len: number) => this.links.push({ a, b, len });

    const halfW = 0.21;
    const halfL = 0.43;
    const fullW = halfW * 2;
    const fullL = halfL * 2;
    const diagL = Math.hypot(fullW, fullL);

    // 1) Trus 6-batang barrel kuda
    addL(HP.ChestL, HP.ChestR, fullW);
    addL(HP.CroupL, HP.CroupR, fullW);
    addL(HP.ChestL, HP.CroupL, fullL);
    addL(HP.ChestR, HP.CroupR, fullL);
    addL(HP.ChestL, HP.CroupR, diagL);
    addL(HP.ChestR, HP.CroupL, diagL);

    // 2) Leher & Kepala
    const neckLenW = HORSE_DIM.neckLen * HORSE_DIM.bodyScaleY; // ~0.57m
    const neckToChest = Math.hypot(halfW, neckLenW);
    addL(HP.ChestL, HP.NeckTop, neckToChest);
    addL(HP.ChestR, HP.NeckTop, neckToChest);
    addL(HP.NeckTop, HP.HeadTip, 0.42);

    // 3) Keempat Tungkai Kaki (Upper + Lower)
    const upF = HORSE_DIM.frontUpperLen;
    const loF = HORSE_DIM.frontLowerLen + HORSE_DIM.frontHoofH;
    const upH = HORSE_DIM.hindUpperLen;
    const loH = HORSE_DIM.hindLowerLen + HORSE_DIM.hindHoofH;

    addL(HP.ChestL, HP.MidFL, upF + 0.14);
    addL(HP.ChestR, HP.MidFR, upF + 0.14);
    addL(HP.CroupL, HP.MidHL, upH + 0.14);
    addL(HP.CroupR, HP.MidHR, upH + 0.14);

    addL(HP.MidFL, HP.HoofFL, loF);
    addL(HP.MidFR, HP.HoofFR, loF);
    addL(HP.MidHL, HP.HoofHL, loH);
    addL(HP.MidHR, HP.HoofHR, loH);
  }

  activate(
    x: number,
    barrelY: number,
    z: number,
    heading: number,
    vx: number,
    vy: number,
    vz: number,
    hoovesWorld: ReadonlyArray<{ x: number; y: number; z: number }>,
    crashNormalX = 0,
    crashNormalZ = 0
  ) {
    this.elapsed = 0;
    this.settledTime = 0;
    this.settled = false;

    const sn = Math.sin(heading);
    const cs = Math.cos(heading);
    const fwdX = sn, fwdZ = cs;
    const leftX = cs, leftZ = -sn;
    const halfW = 0.21;
    const halfL = 0.43;

    const setP = (idx: HP, px: number, py: number, pz: number, vxi = vx, vyi = vy, vzi = vz) => {
      this.pts[idx].p.set(px, py, pz);
      this.pts[idx].v.set(vxi, vyi, vzi);
      this.pts[idx].grounded = false;
    };

    // Torsi alami saat menabrak dinding/terjatuh: bagian depan (dada/leher) terhenti oleh tabrakan sementara bokong tetap terdorong momentum -> kuda terguling alami!
    const hasCrash = Math.hypot(crashNormalX, crashNormalZ) > 0.2;
    const rollFlipSign = Math.sin(x * 3.1 + z * 2.7) >= 0 ? 1 : -1;
    const chestScale = hasCrash ? 0.28 : 0.92;
    const croupScale = hasCrash ? 1.0 : 1.0;

    setP(
      HP.ChestL,
      x + fwdX * halfL + leftX * halfW,
      barrelY,
      z + fwdZ * halfL + leftZ * halfW,
      vx * chestScale + crashNormalX * 1.8 + leftX * rollFlipSign * 1.1,
      vy - 0.6,
      vz * chestScale + crashNormalZ * 1.8 + leftZ * rollFlipSign * 1.1
    );
    setP(
      HP.ChestR,
      x + fwdX * halfL - leftX * halfW,
      barrelY,
      z + fwdZ * halfL - leftZ * halfW,
      vx * chestScale + crashNormalX * 1.8 - leftX * rollFlipSign * 0.4,
      vy + 0.4,
      vz * chestScale + crashNormalZ * 1.8 - leftZ * rollFlipSign * 0.4
    );
    setP(
      HP.CroupL,
      x - fwdX * halfL + leftX * halfW,
      barrelY + 0.03,
      z - fwdZ * halfL + leftZ * halfW,
      vx * croupScale + leftX * rollFlipSign * 1.4,
      vy + (hasCrash ? 1.6 : 0.2),
      vz * croupScale + leftZ * rollFlipSign * 1.4
    );
    setP(
      HP.CroupR,
      x - fwdX * halfL - leftX * halfW,
      barrelY + 0.03,
      z - fwdZ * halfL - leftZ * halfW,
      vx * croupScale + leftX * rollFlipSign * 0.8,
      vy + (hasCrash ? 1.0 : -0.3),
      vz * croupScale + leftZ * rollFlipSign * 0.8
    );

    setP(
      HP.NeckTop,
      x + fwdX * (halfL + 0.28),
      barrelY + 0.50,
      z + fwdZ * (halfL + 0.28),
      vx * 0.65 + crashNormalX * 1.2,
      vy + 0.3,
      vz * 0.65 + crashNormalZ * 1.2
    );
    setP(
      HP.HeadTip,
      x + fwdX * (halfL + 0.62),
      barrelY + 0.40,
      z + fwdZ * (halfL + 0.62),
      vx * 0.55 + crashNormalX * 1.0,
      vy - 0.2,
      vz * 0.55 + crashNormalZ * 1.0
    );

    const anchors = [HP.ChestL, HP.ChestR, HP.CroupL, HP.CroupR];
    for (let i = 0; i < 4; i++) {
      const hw = hoovesWorld[i];
      const top = this.pts[anchors[i]].p;
      const hx = hw ? hw.x : top.x;
      const hy = hw ? Math.max(hw.y + 0.06, 0.06) : Math.max(0.06, top.y - 0.72);
      const hz = hw ? hw.z : top.z;
      setP((HP.HoofFL + i) as HP, hx, hy, hz, vx * 0.85, vy, vz * 0.85);
      setP((HP.MidFL + i) as HP, (top.x + hx) * 0.5, (top.y + hy) * 0.5, (top.z + hz) * 0.5, vx * 0.9, vy, vz * 0.9);
    }

    this.updateBodyBasis();
  }

  private solveDist(a: HParticle, b: HParticle, targetLen: number) {
    _d.subVectors(b.p, a.p);
    const len = _d.length();
    if (len < 1e-7) return;
    const wSum = a.w + b.w;
    if (wSum < 1e-7) return;
    _d.multiplyScalar(1 / len);
    const err = len - targetLen;
    a.p.addScaledVector(_d, err * (a.w / wSum));
    b.p.addScaledVector(_d, -err * (b.w / wSum));

    _relV.subVectors(b.v, a.v);
    const vn = _relV.dot(_d) * 0.90;
    a.v.addScaledVector(_d, vn * (a.w / wSum));
    b.v.addScaledVector(_d, -vn * (b.w / wSum));
  }

  private collideParticle(pt: HParticle, terrain: Terrain, h: number) {
    pt.grounded = false;
    if (terrain.solids.length || terrain.moving.length) {
      const c = terrain.collideCircle(pt.p.x, pt.p.z, pt.r, _col, Math.max(0, pt.p.y - pt.r));
      if (c.hit) {
        pt.p.x = c.x;
        pt.p.z = c.z;
        const vn = pt.v.x * c.nx + pt.v.z * c.nz;
        if (vn < 0) {
          pt.v.x -= vn * c.nx * 1.15;
          pt.v.z -= vn * c.nz * 1.15;
        }
      }
    }
    {
      const ec = terrain.collideElevatedBoxes(pt.p.x, pt.p.z, pt.r, Math.max(0, pt.p.y - pt.r), 0.14, _col, pt.r * 2);
      if (ec.hit) {
        pt.p.x = ec.x;
        pt.p.z = ec.z;
        const vn = pt.v.x * ec.nx + pt.v.z * ec.nz;
        if (vn < 0) {
          pt.v.x -= vn * ec.nx * 1.15;
          pt.v.z -= vn * ec.nz * 1.15;
        }
      }
    }

    const refFloor = Math.max(0, pt.p.y - pt.r - 0.16);
    const hC = terrain.heightAt(pt.p.x, pt.p.z, refFloor);
    const minY = hC + pt.r;
    if (pt.p.y <= minY + 0.002) {
      if (pt.p.y < minY) pt.p.y = minY;
      const preH = Math.hypot(pt.v.x, pt.v.z);
      if (pt.v.y < 0) {
        const impY = -pt.v.y;
        pt.v.y = preH > 2.5 && impY > 1.8 ? Math.min(2.1, impY * 0.24) : 0;
      }
      const hSpd = Math.hypot(pt.v.x, pt.v.z);
      if (hSpd > 1e-5) {
        const rough = 1.0 + 0.16 * Math.sin(pt.p.x * 5.2 + pt.p.z * 4.7);
        // gesek luncur badan kuda di tanah kering μ≈0.66 (tumbang dari gallop 16 m/s berhenti ±15–20 m, bukan meluncur 70 m)
        const drop = (hSpd > 1.8 ? 6.5 : 2.95) * rough * h;
        const decay = hSpd > 1.8 ? Math.exp(-0.10 * h) : Math.exp(-0.68 * h);
        const next = Math.max(0, hSpd - drop) * decay;
        const sc = next / hSpd;
        pt.v.x *= sc;
        pt.v.z *= sc;
      }
      pt.grounded = true;
    }
  }

  private clampConePassive(parent: HParticle, child: HParticle, axis: THREE.Vector3, segLen: number, maxAngleRad: number, stiff: number) {
    _d.subVectors(child.p, parent.p);
    const len = _d.length();
    if (len < 1e-6) return;
    _d.multiplyScalar(1 / len);
    const cosMax = Math.cos(maxAngleRad);
    const c = _d.dot(axis);
    if (c >= cosMax) return;
    _u1.copy(_d).addScaledVector(axis, -c);
    const pLen = _u1.length();
    if (pLen < 1e-6) return;
    _u1.multiplyScalar(1 / pLen);
    _u2.copy(axis).multiplyScalar(cosMax).addScaledVector(_u1, Math.sin(maxAngleRad)).normalize();
    _loc.copy(parent.p).addScaledVector(_u2, segLen).sub(child.p).multiplyScalar(stiff * 0.72);
    const wSum = parent.w + child.w;
    if (wSum < 1e-7) return;
    child.p.addScaledVector(_loc, child.w / wSum);
    parent.p.addScaledVector(_loc, -parent.w / wSum);
    _relV.subVectors(child.v, parent.v);
    const vOut = _relV.dot(_u1);
    if (vOut > 0) {
      child.v.addScaledVector(_u1, (-vOut * child.w) / wSum);
      parent.v.addScaledVector(_u1, (vOut * parent.w) / wSum);
    }
  }

  private solveHingePassive(root: HParticle, mid: HParticle, end: HParticle, l2: number, bendDir: THREE.Vector3, minFlexRad: number, maxFlexRad: number, stiff: number) {
    _u1.subVectors(mid.p, root.p);
    if (_u1.lengthSq() < 1e-8) return;
    _u1.normalize();
    _u2.subVectors(end.p, mid.p);
    if (_u2.lengthSq() < 1e-8) return;
    _u2.normalize();
    _pole.copy(bendDir).addScaledVector(_u1, -bendDir.dot(_u1));
    if (_pole.lengthSq() < 1e-6) return;
    _pole.normalize();
    const cAlong = Math.max(-1, Math.min(1, _u2.dot(_u1)));
    const cBend = _u2.dot(_pole);
    _d.copy(_u2).addScaledVector(_u1, -cAlong).addScaledVector(_pole, -cBend);
    const latMag = _d.length();
    const maxLat = 0.14;
    const curFlex = Math.atan2(Math.max(0, cBend), cAlong);
    if (cBend < -0.005 || curFlex < minFlexRad || curFlex > maxFlexRad || latMag > maxLat) {
      const targetFlex = cBend < 0 ? minFlexRad : Math.max(minFlexRad, Math.min(maxFlexRad, curFlex));
      const clampedLat = Math.min(latMag, maxLat);
      const planeScale = Math.sqrt(Math.max(0, 1 - clampedLat * clampedLat));
      if (latMag > 1e-6) _d.multiplyScalar(clampedLat / latMag);
      else _d.set(0, 0, 0);
      _d.addScaledVector(_u1, Math.cos(targetFlex) * planeScale).addScaledVector(_pole, Math.sin(targetFlex) * planeScale).normalize();
      _loc.copy(mid.p).addScaledVector(_d, l2).sub(end.p);
      const corrLen = _loc.length();
      if (corrLen > 1e-6) {
        const wSum = mid.w + end.w;
        const step = stiff * 0.72;
        end.p.addScaledVector(_loc, (step * end.w) / wSum);
        mid.p.addScaledVector(_loc, (-step * mid.w) / wSum);
        _u2.copy(_loc).multiplyScalar(1 / corrLen);
        _relV.subVectors(end.v, mid.v);
        const vAg = _relV.dot(_u2);
        if (vAg < 0) {
          end.v.addScaledVector(_u2, (-vAg * end.w) / wSum);
          mid.v.addScaledVector(_u2, (vAg * mid.w) / wSum);
        }
      }
    }
  }

  private enforceHorseLimits(stiff = 0.88) {
    this.updateBodyBasis();
    // 1) Leher & Kepala: tidak pernah terlipat ke punggung/rusuk
    _pole.copy(_zAx).multiplyScalar(0.68).addScaledVector(_yAx, 0.73).normalize();
    this.clampConePassive(this.pts[HP.ChestL], this.pts[HP.NeckTop], _pole, this.links[6].len, 0.92, stiff);
    this.clampConePassive(this.pts[HP.ChestR], this.pts[HP.NeckTop], _pole, this.links[7].len, 0.92, stiff);
    _u1.subVectors(this.pts[HP.NeckTop].p, this.bodyPos);
    if (_u1.lengthSq() > 1e-6) {
      _u1.normalize();
      _pole.copy(_zAx).multiplyScalar(0.75).addScaledVector(_yAx, -0.35).addScaledVector(_u1, 0.45).normalize();
      this.clampConePassive(this.pts[HP.NeckTop], this.pts[HP.HeadTip], _pole, 0.42, 0.88, stiff);
    }
    // 2) Kaki Depan (lutut depan menekuk ke BELAKANG `-_zAx`) & Kaki Belakang (hock belakang menekuk ke DEPAN `+_zAx`)
    const upF = HORSE_DIM.frontUpperLen + 0.14;
    const loF = HORSE_DIM.frontLowerLen + HORSE_DIM.frontHoofH;
    const upH = HORSE_DIM.hindUpperLen + 0.14;
    const loH = HORSE_DIM.hindLowerLen + HORSE_DIM.hindHoofH;
    const fRoots = [HP.ChestL, HP.ChestR];
    const fMids = [HP.MidFL, HP.MidFR];
    const fHooves = [HP.HoofFL, HP.HoofFR];
    for (let i = 0; i < 2; i++) {
      _pole.copy(_yAx).multiplyScalar(-0.90).addScaledVector(_zAx, 0.30).normalize();
      this.clampConePassive(this.pts[fRoots[i]], this.pts[fMids[i]], _pole, upF, 1.10, stiff);
      _pole.copy(_zAx).negate();
      this.solveHingePassive(this.pts[fRoots[i]], this.pts[fMids[i]], this.pts[fHooves[i]], loF, _pole, 0.02, 2.28, stiff);
    }
    const hRoots = [HP.CroupL, HP.CroupR];
    const hMids = [HP.MidHL, HP.MidHR];
    const hHooves = [HP.HoofHL, HP.HoofHR];
    for (let i = 0; i < 2; i++) {
      _pole.copy(_yAx).multiplyScalar(-0.92).addScaledVector(_zAx, -0.18).normalize();
      this.clampConePassive(this.pts[hRoots[i]], this.pts[hMids[i]], _pole, upH, 1.05, stiff);
      _pole.copy(_zAx);
      this.solveHingePassive(this.pts[hRoots[i]], this.pts[hMids[i]], this.pts[hHooves[i]], loH, _pole, 0.02, 2.20, stiff);
    }
  }

  private updateBodyBasis() {
    const cl = this.pts[HP.ChestL].p;
    const cr = this.pts[HP.ChestR].p;
    const rl = this.pts[HP.CroupL].p;
    const rr = this.pts[HP.CroupR].p;

    this.bodyPos.copy(cl).add(cr).add(rl).add(rr).multiplyScalar(0.25);

    // +Z depan = chestMid - croupMid
    _zAx.copy(cl).add(cr).sub(rl).sub(rr);
    if (_zAx.lengthSq() < 1e-8) _zAx.set(0, 0, 1);
    else _zAx.normalize();

    // +X kiri = leftMid - rightMid
    _xAx.copy(cl).add(rl).sub(cr).sub(rr);
    _xAx.addScaledVector(_zAx, -_xAx.dot(_zAx));
    if (_xAx.lengthSq() < 1e-8) _xAx.set(1, 0, 0);
    else _xAx.normalize();

    // +Y atas = zAx × xAx (ingat tangan-kanan: +Z × +X = +Y!)
    _yAx.crossVectors(_zAx, _xAx).normalize();
    _m4.makeBasis(_xAx, _yAx, _zAx);
    this.bodyQuat.setFromRotationMatrix(_m4);
  }

  step(dt: number, terrain: Terrain) {
    this.elapsed += dt;
    const SUB = 8;
    const h = dt / SUB;
    const airDamp = Math.exp(-0.035 * h);
    const linkDamp = Math.exp(-0.26 * h);

    for (let s = 0; s < SUB; s++) {
      for (let i = 0; i < HP.COUNT; i++) {
        const pt = this.pts[i];
        pt.v.y -= 9.81 * h;
        pt.v.multiplyScalar(airDamp);
        pt.p.addScaledVector(pt.v, h);
      }

      for (let iter = 0; iter < 5; iter++) {
        for (const lk of this.links) {
          this.solveDist(this.pts[lk.a], this.pts[lk.b], lk.len);
        }
      }
      this.enforceHorseLimits(0.82);

      for (let i = 0; i < HP.COUNT; i++) {
        this.collideParticle(this.pts[i], terrain, h);
        const vm = this.pts[i].v.length();
        if (vm > 28) this.pts[i].v.multiplyScalar(28 / vm);
      }

      this.enforceHorseLimits(0.92);
      for (let iter = 0; iter < 2; iter++) {
        for (const lk of this.links) {
          this.solveDist(this.pts[lk.a], this.pts[lk.b], lk.len);
        }
      }

      // Redaman sendi super ringan (ragdoll bebas!)
      for (const lk of this.links) {
        const a = this.pts[lk.a];
        const b = this.pts[lk.b];
        const wSum = a.w + b.w;
        if (wSum < 1e-7) continue;
        _d.subVectors(b.v, a.v).multiplyScalar(1 - linkDamp);
        a.v.addScaledVector(_d, a.w / wSum);
        b.v.addScaledVector(_d, -b.w / wSum);
      }
    }

    this.updateBodyBasis();

    // Tulis ke renderState
    const rs = this.renderState;
    rs.bodyPos.copy(this.bodyPos);
    rs.bodyQuat.copy(this.bodyQuat);
    rs.groundY = terrain.heightAt(this.bodyPos.x, this.bodyPos.z, Math.max(0, this.bodyPos.y - 0.5));

    const chestMid = _d.copy(this.pts[HP.ChestL].p).add(this.pts[HP.ChestR].p).multiplyScalar(0.5);
    rs.neckDirWorld.subVectors(this.pts[HP.NeckTop].p, chestMid).normalize();
    rs.headDirWorld.subVectors(this.pts[HP.HeadTip].p, this.pts[HP.NeckTop].p).normalize();
    for (let i = 0; i < 4; i++) {
      rs.midsWorld[i].copy(this.pts[HP.MidFL + i].p);
      rs.hoovesWorld[i].copy(this.pts[HP.HoofFL + i].p);
    }

    let maxV = 0;
    let gCount = 0;
    for (let i = 0; i < HP.COUNT; i++) {
      const sp = this.pts[i].v.length();
      if (sp > maxV) maxV = sp;
      if (this.pts[i].grounded) gCount++;
    }
    this.peakSpeed = maxV;
    if (gCount >= 3 && maxV <= 0.26) {
      this.settledTime += dt;
      if (this.settledTime >= 0.35) this.settled = true;
    } else {
      this.settledTime = Math.max(0, this.settledTime - dt * 0.5);
    }
    if (this.elapsed >= 7.0) this.settled = true;
  }

  getHeadingFromBody(): number {
    _zAx.set(0, 0, 1).applyQuaternion(this.bodyQuat);
    return Math.hypot(_zAx.x, _zAx.z) > 0.05 ? Math.atan2(_zAx.x, _zAx.z) : 0;
  }
}
