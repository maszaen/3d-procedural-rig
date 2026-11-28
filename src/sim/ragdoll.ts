/**
 * ragdoll.ts — Artikulasi Ragdoll 3D Stabilized-XPBD Inelastik (Bebas Pantulan Balon & Kaki Mengambang).
 *
 * Prinsip fisika nyata yang diterapkan:
 *  1. Pemisahan Velocity Step vs Post-Stabilization Position Polish (Müller Stabilized XPBD):
 *     Koreksi penembusan tanah & perataan panjang tulang pasca-kolisi menggeser `p` DAN `prev` bersamaan
 *     sehingga TIDAK PERNAH menyuntikkan kecepatan pantul palsu (`0.0 m/s` phantom bounce!).
 *  2. Tumbukan daging/tulang manusia bersifat inelastik (`restitution ≈ 0.03`) dengan friksi kontak tinggi;
 *     saat menghantam tanah tubuh merosot/terguling berat, bukan memantul ke udara.
 *  3. Pergelangan kaki mengizinkan plantarflexion alami sehingga saat rebah telungkup (`prone`),
 *     punggung telapak kaki rebah rata di lantai dan lutut/betis tidak terganjal mengambang di udara.
 *  4. Impuls tabrakan dengan `hitPoint` (mis. dada/bahu) memberikan gradien kecepatan ke tubuh bagian atas
 *     sementara kaki yang menapak tertahan gesekan tanah → menghasilkan efek tekuk/terjungkal (*buckling*) organik!
 */
import * as THREE from 'three';
import { DIM } from './dims';
import type { Terrain } from './terrain';
import { clamp } from './mathx';
import { rebuildDerivedJoints, type WorldPose } from './worldPose';
import type { ActionConfig } from './actionConfig';

export type RestOrientation = 'prone' | 'supine' | 'side';

const TORSO_WING = 0.2;

const enum PIdx {
  Pelvis = 0,
  Chest = 1,
  TorsoLeft = 2,
  Head = 3,
  KneeL = 4,
  KneeR = 5,
  AnkleL = 6,
  AnkleR = 7,
  ToeL = 8,
  ToeR = 9,
  ElbowL = 10,
  ElbowR = 11,
  HandL = 12,
  HandR = 13,
  COUNT = 14,
}

interface Particle {
  p: THREE.Vector3;
  prev: THREE.Vector3;
  v: THREE.Vector3;
  w: number; // inverse mass (1 / kg)
  r: number; // collision radius (m)
  grounded: boolean;
}

interface DistLink {
  a: number;
  b: number;
  len: number;
  stiff: number;
}

export interface DynamicCollider {
  x: number;
  y: number;
  z: number;
  radius: number;
  vx?: number;
  vy?: number;
  vz?: number;
}

const _d = new THREE.Vector3();
const _xAxis = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _hipPos = new THREE.Vector3();
const _shPos = new THREE.Vector3();
const _neckTop = new THREE.Vector3();
const _loc = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _u1 = new THREE.Vector3();
const _u2 = new THREE.Vector3();
const _m4 = new THREE.Matrix4();
const _colRes = { x: 0, z: 0, nx: 0, nz: 0, hit: false };

export class RagdollSim {
  pts: Particle[] = [];
  links: DistLink[] = [];
  torsoQ = new THREE.Quaternion();
  headQ = new THREE.Quaternion();

  elapsed = 0;
  settledTime = 0;
  settled = false;
  peakSpeed = 0;

  constructor() {
    // Distribusi massa anatomis manusia (~70 kg total)
    const masses = [
      16.0, // Pelvis
      19.0, // Chest
      3.5,  // TorsoLeft frame
      5.2,  // Head
      5.0,  // KneeL
      5.0,  // KneeR
      2.4,  // AnkleL
      2.4,  // AnkleR
      0.8,  // ToeL
      0.8,  // ToeR
      2.3,  // ElbowL
      2.3,  // ElbowR
      1.0,  // HandL
      1.0,  // HandR
    ];
    // Radius kolisi sesuai ketebalan depan-belakang aktual kapsul torso (torsoR * torsoDepth = 0.105m)
    const torsoDepthR = DIM.torsoR * DIM.torsoDepth;
    const radii = [
      torsoDepthR,        // Pelvis (0.105m)
      torsoDepthR * 1.04, // Chest (0.109m)
      torsoDepthR,        // TorsoLeft sama tebalnya dengan Pelvis agar tidak miring sepihak
      DIM.headR * 0.92,   // Head (0.173m)
      0.048,              // KneeL
      0.048,              // KneeR
      DIM.ankleH,         // AnkleL (0.048m)
      DIM.ankleH,         // AnkleR (0.048m)
      0.032,              // ToeL
      0.032,              // ToeR
      0.042,              // ElbowL
      0.042,              // ElbowR
      DIM.handR,          // HandL (0.042m)
      DIM.handR,          // HandR (0.042m)
    ];
    for (let i = 0; i < PIdx.COUNT; i++) {
      this.pts.push({
        p: new THREE.Vector3(),
        prev: new THREE.Vector3(),
        v: new THREE.Vector3(),
        w: 1 / masses[i],
        r: radii[i],
        grounded: false,
      });
    }

    const addL = (a: number, b: number, len: number, stiff = 1.0) => {
      this.links.push({ a, b, len, stiff });
    };
    addL(PIdx.Pelvis, PIdx.Chest, DIM.torsoLen, 1.0);
    addL(PIdx.Pelvis, PIdx.TorsoLeft, TORSO_WING, 1.0);
    addL(PIdx.Chest, PIdx.TorsoLeft, Math.hypot(DIM.torsoLen, TORSO_WING), 1.0);

    addL(PIdx.KneeL, PIdx.AnkleL, DIM.shin, 1.0);
    addL(PIdx.KneeR, PIdx.AnkleR, DIM.shin, 1.0);
    addL(PIdx.AnkleL, PIdx.ToeL, DIM.footLen, 0.95);
    addL(PIdx.AnkleR, PIdx.ToeR, DIM.footLen, 0.95);

    addL(PIdx.ElbowL, PIdx.HandL, DIM.foreArm, 1.0);
    addL(PIdx.ElbowR, PIdx.HandR, DIM.foreArm, 1.0);
  }

  activate(
    curPose: WorldPose,
    prevPose: WorldPose | null,
    poseDt: number,
    baseVel: THREE.Vector3,
    impulse?: THREE.Vector3,
    hitPoint?: THREE.Vector3
  ) {
    this.elapsed = 0;
    this.settledTime = 0;
    this.settled = false;
    this.torsoQ.copy(curPose.torsoQ);
    this.headQ.copy(curPose.headQ);

    _xAxis.set(1, 0, 0).applyQuaternion(curPose.torsoQ);
    const wingCur = curPose.pelvis.clone().addScaledVector(_xAxis, TORSO_WING);

    let wingPrev = wingCur;
    if (prevPose) {
      const px = new THREE.Vector3(1, 0, 0).applyQuaternion(prevPose.torsoQ);
      wingPrev = prevPose.pelvis.clone().addScaledVector(px, TORSO_WING);
    }

    const mapPos = (idx: PIdx, cur: THREE.Vector3, prv?: THREE.Vector3) => {
      const pt = this.pts[idx];
      pt.p.copy(cur);
      pt.prev.copy(cur);
      pt.grounded = cur.y <= curPose.groundY + pt.r + 0.03;
      if (prv && poseDt > 1e-5) {
        pt.v.subVectors(cur, prv).multiplyScalar(1 / poseDt);
        const vm = pt.v.length();
        if (vm > 15) pt.v.multiplyScalar(15 / vm);
      } else {
        pt.v.copy(baseVel);
      }
    };

    mapPos(PIdx.Pelvis, curPose.pelvis, prevPose?.pelvis);
    mapPos(PIdx.Chest, curPose.neckBase, prevPose?.neckBase);
    mapPos(PIdx.TorsoLeft, wingCur, prevPose ? wingPrev : undefined);
    mapPos(PIdx.Head, curPose.headC, prevPose?.headC);
    mapPos(PIdx.KneeL, curPose.knee[0], prevPose?.knee[0]);
    mapPos(PIdx.KneeR, curPose.knee[1], prevPose?.knee[1]);
    mapPos(PIdx.AnkleL, curPose.ankle[0], prevPose?.ankle[0]);
    mapPos(PIdx.AnkleR, curPose.ankle[1], prevPose?.ankle[1]);
    mapPos(PIdx.ToeL, curPose.toe[0], prevPose?.toe[0]);
    mapPos(PIdx.ToeR, curPose.toe[1], prevPose?.toe[1]);
    mapPos(PIdx.ElbowL, curPose.elbow[0], prevPose?.elbow[0]);
    mapPos(PIdx.ElbowR, curPose.elbow[1], prevPose?.elbow[1]);
    mapPos(PIdx.HandL, curPose.hand[0], prevPose?.hand[0]);
    mapPos(PIdx.HandR, curPose.hand[1], prevPose?.hand[1]);

    const avgV = new THREE.Vector3()
      .add(this.pts[PIdx.Pelvis].v)
      .add(this.pts[PIdx.Chest].v)
      .multiplyScalar(0.5);
    if (baseVel.lengthSq() > avgV.lengthSq() * 1.15) {
      const diffBase = baseVel.clone().sub(avgV);
      for (const pt of this.pts) pt.v.add(diffBase);
    }

    if (impulse && impulse.lengthSq() > 1e-6) {
      this.applyImpulse(impulse, hitPoint);
    }
  }

  /**
   * Terapkan impuls realistis:
   * - Bila `hitPoint` diberikan (mis. kena dada/kepala), bagian tubuh dekat titik impak terdorong kuat,
   *   sedangkan kaki yang masih menapak menerima sebagian kecil impuls → tubuh menekuk & ambruk organik!
   * - Bila tanpa `hitPoint`, tetap beri gradien ringan torso > kaki agar tidak melayang kaku seragam.
   */
  applyImpulse(impulse: THREE.Vector3, hitPoint?: THREE.Vector3) {
    this.settled = false;
    this.settledTime = 0;
    for (let i = 0; i < PIdx.COUNT; i++) {
      const pt = this.pts[i];
      let weight = 1.0;
      if (hitPoint) {
        const d = pt.p.distanceTo(hitPoint);
        weight = clamp(1.35 - d * 1.25, 0.15, 1.35);
      } else {
        // Gradien atas-ke-bawah alami saat ditabrak di badan: dada/kepala terpental duluan, kaki tertahan lantai → tubuh terjungkal organik!
        if (i === PIdx.Chest || i === PIdx.Head || i === PIdx.TorsoLeft) weight = 1.22;
        else if (i >= PIdx.ElbowL && i <= PIdx.HandR) weight = 1.1;
        else if (i === PIdx.Pelvis) weight = 0.85;
        else if (i === PIdx.KneeL || i === PIdx.KneeR) weight = 0.48;
        else if (pt.grounded) weight = 0.16;
        else weight = 0.45;
      }
      pt.v.addScaledVector(impulse, weight);
      const vm = pt.v.length();
      if (vm > 16) pt.v.multiplyScalar(16 / vm);
    }
  }

  private updateTorsoBasis() {
    const pel = this.pts[PIdx.Pelvis].p;
    const chs = this.pts[PIdx.Chest].p;
    const wing = this.pts[PIdx.TorsoLeft].p;

    _yAxis.subVectors(chs, pel);
    if (_yAxis.lengthSq() < 1e-8) _yAxis.set(0, 1, 0);
    else _yAxis.normalize();

    _xAxis.subVectors(wing, pel);
    _xAxis.addScaledVector(_yAxis, -_xAxis.dot(_yAxis));
    if (_xAxis.lengthSq() < 1e-8) {
      _xAxis.set(1, 0, 0).addScaledVector(_yAxis, -_yAxis.x);
      if (_xAxis.lengthSq() < 1e-8) _xAxis.set(0, 0, 1);
    }
    _xAxis.normalize();

    _zAxis.crossVectors(_xAxis, _yAxis).normalize();
    _m4.makeBasis(_xAxis, _yAxis, _zAxis);
    this.torsoQ.setFromRotationMatrix(_m4);
  }

  private solveDist(a: Particle, b: Particle, targetLen: number, stiff: number, syncPrev = false) {
    _d.subVectors(b.p, a.p);
    const len = _d.length();
    if (len < 1e-7) return;
    const wSum = a.w + b.w;
    if (wSum < 1e-7) return;
    const corr = ((len - targetLen) / len) * (stiff / wSum);
    const ca = corr * a.w;
    const cb = -corr * b.w;
    a.p.addScaledVector(_d, ca);
    b.p.addScaledVector(_d, cb);
    if (syncPrev) {
      a.prev.addScaledVector(_d, ca);
      b.prev.addScaledVector(_d, cb);
    }
  }

  private solveAnchorDist(
    anchor: THREE.Vector3,
    anchorParentA: Particle,
    anchorParentB: Particle,
    child: Particle,
    targetLen: number,
    stiff: number,
    syncPrev = false
  ) {
    _d.subVectors(child.p, anchor);
    const len = _d.length();
    if (len < 1e-7) return;
    const parentW = 0.5 * (anchorParentA.w + anchorParentB.w);
    const wSum = parentW + child.w;
    const corr = ((len - targetLen) / len) * (stiff / wSum);
    const cp = corr * parentW * 0.5;
    const cc = -corr * child.w;
    anchorParentA.p.addScaledVector(_d, cp);
    anchorParentB.p.addScaledVector(_d, cp);
    child.p.addScaledVector(_d, cc);
    if (syncPrev) {
      anchorParentA.prev.addScaledVector(_d, cp);
      anchorParentB.prev.addScaledVector(_d, cp);
      child.prev.addScaledVector(_d, cc);
    }
  }

  /**
   * Batas kerucut sendi yang lembut (compliant) dan kekal momentum pusat massa:
   * sebagian koreksi diserap sebagai posisi tanpa memicu lonjakan kecepatan balik (`syncPrev` parsial).
   */
  private clampCone(
    anchor: THREE.Vector3,
    parentA: Particle,
    parentB: Particle,
    child: Particle,
    axis: THREE.Vector3,
    segLen: number,
    maxAngleRad: number,
    stiff: number
  ) {
    _d.subVectors(child.p, anchor);
    const len = _d.length();
    if (len < 1e-6) return;
    _d.multiplyScalar(1 / len);
    const cosMax = Math.cos(maxAngleRad);
    const c = _d.dot(axis);
    if (c >= cosMax) return;
    _u1.copy(_d).addScaledVector(axis, -c);
    const perpLen = _u1.length();
    if (perpLen < 1e-6) return;
    _u1.multiplyScalar(Math.sin(maxAngleRad) / perpLen);
    _u2.copy(axis).multiplyScalar(cosMax).add(_u1).normalize();
    // Compliance: 0.35 per iterasi agar batas sendi meredam seperti ligamen otot, bukan pantulan besi!
    _loc.copy(anchor).addScaledVector(_u2, segLen).sub(child.p).multiplyScalar(stiff * 0.35);

    const parentW = 0.5 * (parentA.w + parentB.w);
    const wSum = parentW + child.w;
    if (wSum < 1e-7) return;
    const wc = child.w / wSum;
    const wp = (-0.5 * parentW) / wSum;
    child.p.addScaledVector(_loc, wc);
    parentA.p.addScaledVector(_loc, wp);
    parentB.p.addScaledVector(_loc, wp);
    // Serap 75% impuls batas sendi secara inelastik (tidak memantul balik!)
    child.prev.addScaledVector(_loc, wc * 0.75);
    parentA.prev.addScaledVector(_loc, wp * 0.75);
    parentB.prev.addScaledVector(_loc, wp * 0.75);
  }

  /**
   * Engsel 1-DOF lutut & siku dengan ligamen inelastik:
   * `minFlexRad = 0` pada lutut membolehkan kaki rebah lurus rata di lantai saat telungkup/telentang!
   */
  private solveHinge1DOF(
    rootPos: THREE.Vector3,
    mid: Particle,
    end: Particle,
    l2: number,
    bendDir: THREE.Vector3,
    minFlexRad: number,
    maxFlexRad: number,
    stiff: number
  ) {
    _u1.subVectors(mid.p, rootPos);
    if (_u1.lengthSq() < 1e-8) return;
    _u1.normalize();

    _u2.subVectors(end.p, mid.p);
    if (_u2.lengthSq() < 1e-8) return;
    _u2.normalize();

    _pole.copy(bendDir).addScaledVector(_u1, -bendDir.dot(_u1));
    if (_pole.lengthSq() < 1e-6) {
      _pole.set(1, 0, 0).addScaledVector(_u1, -_u1.x);
      if (_pole.lengthSq() < 1e-6) _pole.set(0, 0, 1).addScaledVector(_u1, -_u1.z);
    }
    _pole.normalize();

    const cAlong = clamp(_u2.dot(_u1), -1, 1);
    const cBend = _u2.dot(_pole);
    _d.copy(_u2).addScaledVector(_u1, -cAlong).addScaledVector(_pole, -cBend);
    const latMag = _d.length();
    const maxLat = 0.22;

    const curFlex = Math.atan2(Math.max(0, cBend), cAlong);
    if (cBend < -0.02 || curFlex < minFlexRad || curFlex > maxFlexRad || latMag > maxLat) {
      const targetFlex = cBend < 0 ? minFlexRad : clamp(curFlex, minFlexRad, maxFlexRad);
      const clampedLat = Math.min(latMag, maxLat);
      const planeScale = Math.sqrt(Math.max(0, 1 - clampedLat * clampedLat));
      if (latMag > 1e-6) _d.multiplyScalar(clampedLat / latMag);
      else _d.set(0, 0, 0);

      _d.addScaledVector(_u1, Math.cos(targetFlex) * planeScale)
        .addScaledVector(_pole, Math.sin(targetFlex) * planeScale)
        .normalize();

      _loc.copy(mid.p).addScaledVector(_d, l2).sub(end.p).multiplyScalar(stiff * 0.38);
      const wSum = mid.w + end.w;
      if (wSum > 1e-7) {
        const we = end.w / wSum;
        const wm = -mid.w / wSum;
        end.p.addScaledVector(_loc, we);
        mid.p.addScaledVector(_loc, wm);
        // Inelastik: jangan pantulkan tungkai ke arah berlawanan
        end.prev.addScaledVector(_loc, we * 0.78);
        mid.prev.addScaledVector(_loc, wm * 0.78);
      }
    }
  }

  private solveSelfCollision(a: Particle, b: Particle) {
    const minDist = (a.r + b.r) * 0.86;
    _d.subVectors(b.p, a.p);
    const d2 = _d.lengthSq();
    if (d2 >= minDist * minDist || d2 < 1e-10) return;
    const d = Math.sqrt(d2);
    const wSum = a.w + b.w;
    if (wSum < 1e-7) return;
    const pen = ((minDist - d) / d) * 0.5;
    const ca = -pen * (a.w / wSum);
    const cb = pen * (b.w / wSum);
    a.p.addScaledVector(_d, ca);
    b.p.addScaledVector(_d, cb);
    a.prev.addScaledVector(_d, ca * 0.85);
    b.prev.addScaledVector(_d, cb * 0.85);
  }

  private collideEnvironment(pt: Particle, terrain: Terrain, dynColliders?: DynamicCollider[]) {
    pt.grounded = false;

    // 1) Dinding Padat (`Solid` OBB)
    for (let i = 0; i < terrain.solids.length; i++) {
      const s = terrain.solids[i];
      if (pt.p.y + pt.r < s.y0 || pt.p.y - pt.r > s.y1) continue;
      const dx = pt.p.x - s.cx;
      const dz = pt.p.z - s.cz;
      const lim = s.rad + pt.r;
      if (dx * dx + dz * dz > lim * lim) continue;

      const c = Math.cos(s.yaw);
      const sn = Math.sin(s.yaw);
      const u = dx * c - dz * sn;
      const v = dx * sn + dz * c;
      if (Math.abs(u) <= s.hu + pt.r && Math.abs(v) <= s.hv + pt.r) {
        const penTop = s.y1 - (pt.p.y - pt.r);
        const penU = s.hu + pt.r - Math.abs(u);
        const penV = s.hv + pt.r - Math.abs(v);
        if (s.h > 0 && penTop > 0 && penTop < 0.28 && penTop < penU && penTop < penV) {
          const lift = s.y1 + pt.r - pt.p.y;
          pt.p.y += lift;
          pt.prev.y += lift * 0.96; // inelastik!
          pt.grounded = true;
        } else {
          const col = terrain.collideCircle(pt.p.x, pt.p.z, pt.r, _colRes, pt.p.y - pt.r);
          if (col.hit) {
            const sx = col.x - pt.p.x;
            const sz = col.z - pt.p.z;
            pt.p.x = col.x;
            pt.p.z = col.z;
            pt.prev.x += sx * 0.88;
            pt.prev.z += sz * 0.88;
          }
        }
      }
    }

    // 2) Kolider Dinamis
    if (dynColliders) {
      for (const dc of dynColliders) {
        _d.set(pt.p.x - dc.x, pt.p.y - dc.y, pt.p.z - dc.z);
        const minR = pt.r + dc.radius;
        const d2 = _d.lengthSq();
        if (d2 < minR * minR && d2 > 1e-9) {
          const d = Math.sqrt(d2);
          const push = (minR - d) / d;
          pt.p.addScaledVector(_d, push);
          pt.prev.addScaledVector(_d, push * 0.8);
        }
      }
    }

    // 3) Heightfield `Terrain` dengan kontak inelastik (restitution ~ 0.03) & friksi daging/pakaian realistis
    const refFloor = Math.max(0, pt.p.y - pt.r - 0.15);
    const hC = terrain.heightAt(pt.p.x, pt.p.z, refFloor);
    const minY = hC + pt.r;
    if (pt.p.y < minY) {
      const eps = 0.06;
      const hx1 = terrain.heightAt(pt.p.x + eps, pt.p.z, refFloor);
      const hx0 = terrain.heightAt(pt.p.x - eps, pt.p.z, refFloor);
      const hz1 = terrain.heightAt(pt.p.x, pt.p.z + eps, refFloor);
      const hz0 = terrain.heightAt(pt.p.x, pt.p.z - eps, refFloor);
      const gx = clamp((hx1 - hx0) / (2 * eps), -1.0, 1.0);
      const gz = clamp((hz1 - hz0) / (2 * eps), -1.0, 1.0);

      const pen = minY - pt.p.y;
      pt.p.y = minY;
      // PENTING: geser `prev.y` sebesar 97% dari `pen` agar kecepatan vertikal pasca-benturan ~0 (TIDAK MEMANTUL KE UDARA!)
      if (pt.prev.y < minY) {
        pt.prev.y = minY;
      } else {
        pt.prev.y += pen * 0.97;
      }

      // Dorongan lembut mengikuti kemiringan lereng
      const slideX = -gx * pen * 0.15;
      const slideZ = -gz * pen * 0.15;
      pt.p.x += slideX;
      pt.p.z += slideZ;
      pt.prev.x += slideX;
      pt.prev.z += slideZ;

      // Friksi tangensial di tanah
      const dx = pt.p.x - pt.prev.x;
      const dz = pt.p.z - pt.prev.z;
      const slip = Math.hypot(dx, dz);
      if (slip > 1e-6) {
        const friction = Math.min(0.85, (0.75 * pen * 2.5) / slip + 0.22);
        pt.p.x -= dx * friction;
        pt.p.z -= dz * friction;
      }
      pt.grounded = true;
    }
  }

  step(dt: number, terrain: Terrain, config: ActionConfig, dynColliders?: DynamicCollider[]) {
    this.elapsed += dt;
    const SUB = 8;
    const h = dt / SUB;
    const g = config.gravity;
    const stiff = clamp(config.ragdollJointStiffness, 0.5, 1.0);
    const linDamp = Math.exp(-0.65 * h);
    const subJointDamp = Math.exp(-config.ragdollDamping * h);

    const dampPair = (ia: number, ib: number, factor: number) => {
      const a = this.pts[ia];
      const b = this.pts[ib];
      const wSum = a.w + b.w;
      if (wSum < 1e-7) return;
      _d.subVectors(b.v, a.v).multiplyScalar(1 - factor);
      a.v.addScaledVector(_d, a.w / wSum);
      b.v.addScaledVector(_d, -b.w / wSum);
    };

    for (let s = 0; s < SUB; s++) {
      // 1) Integrasi balistik
      for (let i = 0; i < PIdx.COUNT; i++) {
        const pt = this.pts[i];
        pt.prev.copy(pt.p);
        pt.v.y -= g * h;
        pt.v.multiplyScalar(linDamp);
        pt.p.addScaledVector(pt.v, h);
      }

      // 2) Constraint jarak & batas sudut anatomis
      for (let iter = 0; iter < 3; iter++) {
        for (const lk of this.links) {
          this.solveDist(this.pts[lk.a], this.pts[lk.b], lk.len, lk.stiff, false);
        }

        this.updateTorsoBasis();
        const pel = this.pts[PIdx.Pelvis];
        const chs = this.pts[PIdx.Chest];

        // Leher & Kepala (kerucut wajar ~36° agar leher tidak patah 90°)
        _neckTop.copy(chs.p).addScaledVector(_yAxis, DIM.neck);
        this.solveAnchorDist(_neckTop, pel, chs, this.pts[PIdx.Head], DIM.headR, 1.0, false);
        this.clampCone(_neckTop, pel, chs, this.pts[PIdx.Head], _yAxis, DIM.headR, 0.62, stiff);

        // Pinggul, Paha, Lutut, & Pergelangan Kaki
        for (let i = 0; i < 2; i++) {
          const side = i === 0 ? 1 : -1;
          const knee = this.pts[i === 0 ? PIdx.KneeL : PIdx.KneeR];
          const ankle = this.pts[i === 0 ? PIdx.AnkleL : PIdx.AnkleR];
          const toe = this.pts[i === 0 ? PIdx.ToeL : PIdx.ToeR];

          _hipPos.copy(pel.p).addScaledVector(_xAxis, side * DIM.hipHalf);
          this.solveAnchorDist(_hipPos, pel, chs, knee, DIM.thigh, 1.0, false);

          // Kerucut paha: mengizinkan ekstensi lurus sejajar punggung (prone/supine rebah rata!) hingga tekuk maju ~95°
          _pole
            .copy(_yAxis)
            .multiplyScalar(-0.9)
            .addScaledVector(_zAxis, 0.38)
            .addScaledVector(_xAxis, side * 0.16)
            .normalize();
          this.clampCone(_hipPos, pel, chs, knee, _pole, DIM.thigh, 1.12, stiff);

          // Lutut 1-DOF: minFlexRad = 0.0 agar tungkai bisa rebah lurus penuh di tanah tanpa mengambang!
          _pole.copy(_zAxis).negate();
          this.solveHinge1DOF(_hipPos, knee, ankle, DIM.shin, _pole, 0.0, 2.35, stiff);

          // Pergelangan kaki: mengizinkan plantarflexion (ujung jari menunjuk searah tulang kering saat telungkup!)
          _u1.subVectors(ankle.p, knee.p).normalize();
          _pole.copy(_zAxis).multiplyScalar(0.65).addScaledVector(_u1, 0.75).normalize();
          this.clampCone(ankle.p, knee, ankle, toe, _pole, DIM.footLen, 0.95, stiff * 0.75);
        }

        // Bahu, Lengan Atas, & Siku
        for (let i = 0; i < 2; i++) {
          const side = i === 0 ? 1 : -1;
          const elbow = this.pts[i === 0 ? PIdx.ElbowL : PIdx.ElbowR];
          const hand = this.pts[i === 0 ? PIdx.HandL : PIdx.HandR];

          _shPos
            .copy(pel.p)
            .addScaledVector(_yAxis, DIM.torsoLen - DIM.shoulderDrop)
            .addScaledVector(_xAxis, side * DIM.shoulderHalf);
          this.solveAnchorDist(_shPos, pel, chs, elbow, DIM.upperArm, 1.0, false);

          _pole
            .copy(_yAxis)
            .multiplyScalar(-0.55)
            .addScaledVector(_zAxis, 0.45)
            .addScaledVector(_xAxis, side * 0.65)
            .normalize();
          this.clampCone(_shPos, pel, chs, elbow, _pole, DIM.upperArm, 1.42, stiff);

          _pole.copy(_zAxis).addScaledVector(_xAxis, -side * 0.35).normalize();
          this.solveHinge1DOF(_shPos, elbow, hand, DIM.foreArm, _pole, 0.02, 2.35, stiff);
        }
      }

      // 3) Self-collision inelastik
      this.solveSelfCollision(this.pts[PIdx.Head], this.pts[PIdx.HandL]);
      this.solveSelfCollision(this.pts[PIdx.Head], this.pts[PIdx.HandR]);
      this.solveSelfCollision(this.pts[PIdx.Head], this.pts[PIdx.KneeL]);
      this.solveSelfCollision(this.pts[PIdx.Head], this.pts[PIdx.KneeR]);
      this.solveSelfCollision(this.pts[PIdx.Chest], this.pts[PIdx.HandL]);
      this.solveSelfCollision(this.pts[PIdx.Chest], this.pts[PIdx.HandR]);
      this.solveSelfCollision(this.pts[PIdx.Pelvis], this.pts[PIdx.HandL]);
      this.solveSelfCollision(this.pts[PIdx.Pelvis], this.pts[PIdx.HandR]);
      this.solveSelfCollision(this.pts[PIdx.KneeL], this.pts[PIdx.KneeR]);
      this.solveSelfCollision(this.pts[PIdx.AnkleL], this.pts[PIdx.AnkleR]);

      // 4) Kolisi tanah & dinding (inelastik!)
      for (let i = 0; i < PIdx.COUNT; i++) {
        this.collideEnvironment(this.pts[i], terrain, dynColliders);
      }

      // 5) Hitung kecepatan SEBELUM post-stabilization polish agar koreksi panjang tulang tidak jadi pantulan ke atas!
      for (let i = 0; i < PIdx.COUNT; i++) {
        const pt = this.pts[i];
        pt.v.subVectors(pt.p, pt.prev).multiplyScalar(1 / h);
        if (pt.grounded) {
          // Matikan pantulan ke atas dari lantai — tubuh manusia berat & meredam impak!
          if (pt.v.y > 0.25) pt.v.y *= 0.1;
          if (pt.v.y < 0) pt.v.y = 0;
          pt.v.x *= 0.92;
          pt.v.z *= 0.92;
        }
        const vm = pt.v.length();
        if (vm > 18) pt.v.multiplyScalar(18 / vm);
      }

      // 6) Post-Stabilization Position Polish (`syncPrev = true` → murni merapikan panjang tulang tanpa mengubah `v`!)
      for (let polish = 0; polish < 2; polish++) {
        for (const lk of this.links) {
          this.solveDist(this.pts[lk.a], this.pts[lk.b], lk.len, 1.0, true);
        }
        this.updateTorsoBasis();
        const pel = this.pts[PIdx.Pelvis];
        const chs = this.pts[PIdx.Chest];
        _neckTop.copy(chs.p).addScaledVector(_yAxis, DIM.neck);
        this.solveAnchorDist(_neckTop, pel, chs, this.pts[PIdx.Head], DIM.headR, 1.0, true);
        for (let i = 0; i < 2; i++) {
          const side = i === 0 ? 1 : -1;
          _hipPos.copy(pel.p).addScaledVector(_xAxis, side * DIM.hipHalf);
          this.solveAnchorDist(_hipPos, pel, chs, this.pts[i === 0 ? PIdx.KneeL : PIdx.KneeR], DIM.thigh, 1.0, true);
          _shPos
            .copy(pel.p)
            .addScaledVector(_yAxis, DIM.torsoLen - DIM.shoulderDrop)
            .addScaledVector(_xAxis, side * DIM.shoulderHalf);
          this.solveAnchorDist(_shPos, pel, chs, this.pts[i === 0 ? PIdx.ElbowL : PIdx.ElbowR], DIM.upperArm, 1.0, true);
        }
        for (let i = 0; i < PIdx.COUNT; i++) {
          const pt = this.pts[i];
          const minY = terrain.heightAt(pt.p.x, pt.p.z, Math.max(0, pt.p.y - pt.r - 0.15)) + pt.r;
          if (pt.p.y < minY) {
            const lift = minY - pt.p.y;
            pt.p.y = minY;
            pt.prev.y += lift;
            pt.grounded = true;
          }
        }
      }

      dampPair(PIdx.Pelvis, PIdx.Chest, subJointDamp);
      dampPair(PIdx.Chest, PIdx.Head, subJointDamp);
      dampPair(PIdx.Pelvis, PIdx.KneeL, subJointDamp);
      dampPair(PIdx.Pelvis, PIdx.KneeR, subJointDamp);
      dampPair(PIdx.KneeL, PIdx.AnkleL, subJointDamp);
      dampPair(PIdx.KneeR, PIdx.AnkleR, subJointDamp);
      dampPair(PIdx.AnkleL, PIdx.ToeL, subJointDamp);
      dampPair(PIdx.AnkleR, PIdx.ToeR, subJointDamp);
      dampPair(PIdx.Chest, PIdx.ElbowL, subJointDamp);
      dampPair(PIdx.Chest, PIdx.ElbowR, subJointDamp);
      dampPair(PIdx.ElbowL, PIdx.HandL, subJointDamp);
      dampPair(PIdx.ElbowR, PIdx.HandR, subJointDamp);
    }

    this.updateTorsoBasis();

    _neckTop.copy(this.pts[PIdx.Chest].p).addScaledVector(_yAxis, DIM.neck);
    _u1.subVectors(this.pts[PIdx.Head].p, _neckTop);
    if (_u1.lengthSq() > 1e-8) {
      _u1.normalize();
      _u2.copy(_xAxis).addScaledVector(_u1, -_xAxis.dot(_u1));
      if (_u2.lengthSq() < 1e-6) _u2.set(1, 0, 0);
      _u2.normalize();
      _pole.crossVectors(_u2, _u1).normalize();
      _m4.makeBasis(_u2, _u1, _pole);
      this.headQ.setFromRotationMatrix(_m4);
    } else {
      this.headQ.copy(this.torsoQ);
    }

    let maxV = 0;
    let groundedCount = 0;
    for (let i = 0; i < PIdx.COUNT; i++) {
      if (i === PIdx.TorsoLeft) continue;
      const sp = this.pts[i].v.length();
      if (sp > maxV) maxV = sp;
      if (this.pts[i].grounded) groundedCount++;
    }
    this.peakSpeed = maxV;

    if (groundedCount >= 3 && maxV <= config.ragdollSettleSpeed) {
      this.settledTime += dt;
      if (this.settledTime >= 0.25) this.settled = true;
    } else {
      this.settledTime = Math.max(0, this.settledTime - dt * 0.5);
    }

    if (this.elapsed >= config.ragdollMaxDuration) {
      this.settled = true;
    }
  }

  detectRestOrientation(): { orientation: RestOrientation; heading: number; sideSign: 1 | -1 } {
    this.updateTorsoBasis();
    let orientation: RestOrientation;
    if (_zAxis.y < -0.32) orientation = 'prone';
    else if (_zAxis.y > 0.32) orientation = 'supine';
    else orientation = 'side';

    const sideSign: 1 | -1 = _xAxis.y >= 0 ? 1 : -1;

    let hx = _zAxis.x;
    let hz = _zAxis.z;
    if (orientation === 'prone' && Math.hypot(_yAxis.x, _yAxis.z) > 0.2) {
      hx = _yAxis.x;
      hz = _yAxis.z;
    } else if (orientation === 'supine' && Math.hypot(_yAxis.x, _yAxis.z) > 0.2) {
      hx = -_yAxis.x;
      hz = -_yAxis.z;
    }
    const heading = Math.hypot(hx, hz) > 1e-4 ? Math.atan2(hx, hz) : 0;
    return { orientation, heading, sideSign };
  }

  writeToWorldPose(terrain: Terrain, out: WorldPose): WorldPose {
    out.pelvis.copy(this.pts[PIdx.Pelvis].p);
    out.torsoQ.copy(this.torsoQ);
    out.headQ.copy(this.headQ);
    out.knee[0].copy(this.pts[PIdx.KneeL].p);
    out.knee[1].copy(this.pts[PIdx.KneeR].p);
    out.ankle[0].copy(this.pts[PIdx.AnkleL].p);
    out.ankle[1].copy(this.pts[PIdx.AnkleR].p);
    out.toe[0].copy(this.pts[PIdx.ToeL].p);
    out.toe[1].copy(this.pts[PIdx.ToeR].p);
    out.elbow[0].copy(this.pts[PIdx.ElbowL].p);
    out.elbow[1].copy(this.pts[PIdx.ElbowR].p);
    out.hand[0].copy(this.pts[PIdx.HandL].p);
    out.hand[1].copy(this.pts[PIdx.HandR].p);
    out.groundY = terrain.heightAt(out.pelvis.x, out.pelvis.z, Math.max(0, out.pelvis.y - 0.5));
    rebuildDerivedJoints(out);

    for (let i = 0; i < 2; i++) {
      _d.subVectors(out.knee[i], out.hip[i]);
      const dThigh = _d.length();
      if (dThigh > 1e-6) out.knee[i].copy(out.hip[i]).addScaledVector(_d, DIM.thigh / dThigh);

      _d.subVectors(out.ankle[i], out.knee[i]);
      const dShin = _d.length();
      if (dShin > 1e-6) out.ankle[i].copy(out.knee[i]).addScaledVector(_d, DIM.shin / dShin);
    }
    rebuildDerivedJoints(out);
    return out;
  }
}
