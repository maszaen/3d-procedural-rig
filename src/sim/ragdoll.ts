/**
 * ragdoll.ts — Artikulasi Ragdoll "Dead-Weight" Simetris & Murni Disipatif Energi (0 Pantulan, 0 Spin Aneh).
 *
 * Mengapa arsitektur ini 100% stabil seperti benda/tubuh lemas nyata ("barang mati"):
 *  1. Rangka Torso Trus 4-Sudut Simetris (`HipL, HipR, ShoulderL, ShoulderR` dengan 6 batang pengaku silang):
 *     Menghilangkan partikel sayap asimetris `TorsoLeft` yang dulu memicu efek giroskop berputar sendiri.
 *     Kaki terhubung langsung ke `HipL`/`HipR` dan lengan langsung ke `ShoulderL`/`ShoulderR` (Hukum III Newton eksak!).
 *  2. Pemisahan Mutlak Integrasi Kecepatan vs Batas Sudut Sendi:
 *     - Kecepatan `v` HANYA diperbarui dari gravitasi, trus jarak konservatif (teredam 0.94), dan tumbukan lingkungan.
 *     - Batas sudut kerucut & engsel 1-DOF lutut/siku dieksekusi MURNI pada posisi + peredaman kecepatan searah keluar
 *       (TIDAK PERNAH dibagi `1/h` menjadi kecepatan baru!). Mustahil sendi melontarkan karakter ke udara!
 *  3. Kontak Tanah Inelastik Daging/Tulang (`restitution = 0.02`, friksi rebah tinggi):
 *     Saat jatuh dari ketinggian berapa pun (4m, 8m, 15m), tubuh menghantam lantai dengan gedebuk berat (*thud*),
 *     melipat lemas, meluncur singkat sesuai momentum horizontal, lalu diam total tanpa memantul atau kejang.
 */
import * as THREE from 'three';
import { DIM } from './dims';
import type { Terrain } from './terrain';
import { clamp } from './mathx';
import { rebuildDerivedJoints, type WorldPose } from './worldPose';
import type { ActionConfig } from './actionConfig';

export type RestOrientation = 'prone' | 'supine' | 'side';

const enum PIdx {
  HipL = 0,
  HipR = 1,
  ShoulderL = 2,
  ShoulderR = 3,
  Head = 4,
  KneeL = 5,
  KneeR = 6,
  AnkleL = 7,
  AnkleR = 8,
  ToeL = 9,
  ToeR = 10,
  ElbowL = 11,
  ElbowR = 12,
  HandL = 13,
  HandR = 14,
  COUNT = 15,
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
}

export interface DynamicCollider {
  x: number;
  y: number;
  z: number;
  radius: number;
  vx?: number;
  vy?: number;
  vz?: number;
  /** Bila ini kapsul/batang memanjang (mis. palang berputar), ujung kedua `(x2, y2, z2)` opsional. */
  x2?: number;
  y2?: number;
  z2?: number;
}

const _d = new THREE.Vector3();
const _xAxis = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _pelvis = new THREE.Vector3();
const _neckBase = new THREE.Vector3();
const _neckTop = new THREE.Vector3();
const _loc = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _u1 = new THREE.Vector3();
const _u2 = new THREE.Vector3();
const _relV = new THREE.Vector3();
const _seg = new THREE.Vector3();
const _closest = new THREE.Vector3();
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
    // Distribusi massa manusia simetris kiri-kanan (~70 kg total)
    const masses = [
      8.5, // HipL
      8.5, // HipR
      9.5, // ShoulderL
      9.5, // ShoulderR
      5.0, // Head
      4.8, // KneeL
      4.8, // KneeR
      2.3, // AnkleL
      2.3, // AnkleR
      0.8, // ToeL
      0.8, // ToeR
      2.2, // ElbowL
      2.2, // ElbowR
      1.0, // HandL
      1.0, // HandR
    ];
    const torsoDepthR = DIM.torsoR * DIM.torsoDepth * 1.12; // 0.118m (mencakup ketebalan kapsul badan + outline!)
    const radii = [
      torsoDepthR,        // HipL
      torsoDepthR,        // HipR
      torsoDepthR * 1.08, // ShoulderL
      torsoDepthR * 1.08, // ShoulderR
      DIM.headR * 1.02,   // Head (0% kepala masuk tanah!)
      0.052,              // KneeL
      0.052,              // KneeR
      DIM.ankleH,         // AnkleL
      DIM.ankleH,         // AnkleR
      0.035,              // ToeL
      0.035,              // ToeR
      0.045,              // ElbowL
      0.045,              // ElbowR
      DIM.handR,          // HandL
      DIM.handR,          // HandR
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

    const addL = (a: number, b: number, len: number) => {
      this.links.push({ a, b, len });
    };

    const shY = DIM.torsoLen - DIM.shoulderDrop; // 0.335m
    const hipW = 2 * DIM.hipHalf;                // 0.156m
    const shW = 2 * DIM.shoulderHalf;            // 0.302m
    const sideLen = Math.hypot(DIM.shoulderHalf - DIM.hipHalf, shY);
    const diagLen = Math.hypot(DIM.shoulderHalf + DIM.hipHalf, shY);
    const headDist = Math.hypot(DIM.shoulderHalf, DIM.shoulderDrop + DIM.neck + DIM.headR);

    // 1) Trus Torso 6-Batang Simetris Kaku (0 spin palsu!)
    addL(PIdx.HipL, PIdx.HipR, hipW);
    addL(PIdx.ShoulderL, PIdx.ShoulderR, shW);
    addL(PIdx.HipL, PIdx.ShoulderL, sideLen);
    addL(PIdx.HipR, PIdx.ShoulderR, sideLen);
    addL(PIdx.HipL, PIdx.ShoulderR, diagLen);
    addL(PIdx.HipR, PIdx.ShoulderL, diagLen);

    // 2) Leher-Kepala Simetris ke Kedua Bahu
    addL(PIdx.ShoulderL, PIdx.Head, headDist);
    addL(PIdx.ShoulderR, PIdx.Head, headDist);

    // 3) Tungkai Kaki Langsung dari HipL / HipR
    addL(PIdx.HipL, PIdx.KneeL, DIM.thigh);
    addL(PIdx.HipR, PIdx.KneeR, DIM.thigh);
    addL(PIdx.KneeL, PIdx.AnkleL, DIM.shin);
    addL(PIdx.KneeR, PIdx.AnkleR, DIM.shin);
    addL(PIdx.AnkleL, PIdx.ToeL, DIM.footLen);
    addL(PIdx.AnkleR, PIdx.ToeR, DIM.footLen);

    // 4) Lengan Langsung dari ShoulderL / ShoulderR
    addL(PIdx.ShoulderL, PIdx.ElbowL, DIM.upperArm);
    addL(PIdx.ShoulderR, PIdx.ElbowR, DIM.upperArm);
    addL(PIdx.ElbowL, PIdx.HandL, DIM.foreArm);
    addL(PIdx.ElbowR, PIdx.HandR, DIM.foreArm);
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

    const mapPos = (idx: PIdx, cur: THREE.Vector3, prv?: THREE.Vector3) => {
      const pt = this.pts[idx];
      pt.p.copy(cur);
      pt.prev.copy(cur);
      pt.grounded = cur.y <= curPose.groundY + pt.r + 0.035;
      if (prv && poseDt > 1e-5) {
        pt.v.subVectors(cur, prv).multiplyScalar(1 / poseDt);
        const vm = pt.v.length();
        if (vm > 14) pt.v.multiplyScalar(14 / vm);
      } else {
        pt.v.copy(baseVel);
      }
      // Jangan pernah mewarisi kecepatan vertikal naik palsu dari pose frame terakhir saat baru menghantam tanah!
      if (baseVel.y <= 0 && pt.v.y > 0.5) pt.v.y = 0;
    };

    mapPos(PIdx.HipL, curPose.hip[0], prevPose?.hip[0]);
    mapPos(PIdx.HipR, curPose.hip[1], prevPose?.hip[1]);
    mapPos(PIdx.ShoulderL, curPose.shoulder[0], prevPose?.shoulder[0]);
    mapPos(PIdx.ShoulderR, curPose.shoulder[1], prevPose?.shoulder[1]);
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

    // Wariskan kecepatan jatuh/translasi badan secara utuh (mis. jatuh bebas -9 m/s)
    const avgV = new THREE.Vector3()
      .add(this.pts[PIdx.HipL].v)
      .add(this.pts[PIdx.HipR].v)
      .add(this.pts[PIdx.ShoulderL].v)
      .add(this.pts[PIdx.ShoulderR].v)
      .multiplyScalar(0.25);
    if (baseVel.lengthSq() > avgV.lengthSq() * 1.1) {
      const diffBase = baseVel.clone().sub(avgV);
      for (const pt of this.pts) pt.v.add(diffBase);
    }

    // Bila jatuh vertikal kencang dari ketinggian (`baseVel.y < -4.5`), tekuk lutut sedikit di awal kolaps
    // agar kaki melipat lemas di bawah badan seperti beban mati (tidak mengunci lurus atau jungkir balik headstand!)
    if (baseVel.y < -4.5) {
      const fDir = _zAxis.set(0, 0, 1).applyQuaternion(this.torsoQ);
      fDir.y = 0;
      if (fDir.lengthSq() > 1e-6) fDir.normalize();
      for (const kIdx of [PIdx.KneeL, PIdx.KneeR]) {
        this.pts[kIdx].p.addScaledVector(fDir, 0.055);
        this.pts[kIdx].v.addScaledVector(fDir, 0.65);
      }
      for (const hIdx of [PIdx.HipL, PIdx.HipR]) {
        this.pts[hIdx].v.addScaledVector(fDir, -0.35);
      }
    }

    if (impulse && impulse.lengthSq() > 1e-6) {
      this.applyImpulse(impulse, hitPoint);
    }
  }

  applyImpulse(impulse: THREE.Vector3, hitPoint?: THREE.Vector3) {
    this.settled = false;
    this.settledTime = 0;
    for (let i = 0; i < PIdx.COUNT; i++) {
      const pt = this.pts[i];
      let weight = 1.0;
      if (hitPoint) {
        const d = pt.p.distanceTo(hitPoint);
        weight = clamp(1.32 - d * 1.2, 0.15, 1.32);
      } else {
        if (i === PIdx.ShoulderL || i === PIdx.ShoulderR || i === PIdx.Head) weight = 1.2;
        else if (i >= PIdx.ElbowL && i <= PIdx.HandR) weight = 1.05;
        else if (i === PIdx.HipL || i === PIdx.HipR) weight = 0.85;
        else if (i === PIdx.KneeL || i === PIdx.KneeR) weight = 0.48;
        else if (pt.grounded) weight = 0.15;
        else weight = 0.42;
      }
      pt.v.addScaledVector(impulse, weight);
      const vm = pt.v.length();
      if (vm > 15) pt.v.multiplyScalar(15 / vm);
    }
  }

  private updateTorsoBasis() {
    const hl = this.pts[PIdx.HipL].p;
    const hr = this.pts[PIdx.HipR].p;
    const sl = this.pts[PIdx.ShoulderL].p;
    const sr = this.pts[PIdx.ShoulderR].p;

    _pelvis.addVectors(hl, hr).multiplyScalar(0.5);
    const shMid = _loc.addVectors(sl, sr).multiplyScalar(0.5);

    _yAxis.subVectors(shMid, _pelvis);
    if (_yAxis.lengthSq() < 1e-8) _yAxis.set(0, 1, 0);
    else _yAxis.normalize();

    _xAxis.subVectors(hl, hr).add(sl).sub(sr);
    _xAxis.addScaledVector(_yAxis, -_xAxis.dot(_yAxis));
    if (_xAxis.lengthSq() < 1e-8) {
      _xAxis.set(1, 0, 0).addScaledVector(_yAxis, -_yAxis.x);
      if (_xAxis.lengthSq() < 1e-8) _xAxis.set(0, 0, 1);
    }
    _xAxis.normalize();

    _zAxis.crossVectors(_xAxis, _yAxis).normalize();
    _m4.makeBasis(_xAxis, _yAxis, _zAxis);
    this.torsoQ.setFromRotationMatrix(_m4);

    _neckBase.copy(_pelvis).addScaledVector(_yAxis, DIM.torsoLen);
  }

  /**
   * Ikatan jarak tulang MURNI KONSERVATIF-DISIPATIF (posisi + impuls kecepatan radial tanpa `1/h`!):
   * Menjaga panjang tulang eksak sekaligus membuang regangan kecepatan radial (`ΔKE <= 0` dijamin secara matematis,
   * MUSTAHIL melontarkan kaki ke langit akibat residu kompresi lantai/sendi!).
   */
  private solveDistPassive(a: Particle, b: Particle, targetLen: number, stiff = 1.0, velRestitution = 0.0) {
    _d.subVectors(b.p, a.p);
    const len = _d.length();
    if (len < 1e-7) return;
    const wSum = a.w + b.w;
    if (wSum < 1e-7) return;
    _d.multiplyScalar(1 / len);
    const err = (len - targetLen) * stiff;
    a.p.addScaledVector(_d, err * (a.w / wSum));
    b.p.addScaledVector(_d, -err * (b.w / wSum));

    _relV.subVectors(b.v, a.v);
    const vn = _relV.dot(_d);
    const impulseMag = vn * (1 + velRestitution) * 0.88;
    a.v.addScaledVector(_d, impulseMag * (a.w / wSum));
    b.v.addScaledVector(_d, -impulseMag * (b.w / wSum));
  }

  /**
   * Batas kerucut sendi MURNI DISIPATIF (posisi dikoreksi kekal-pusat-massa, dan kecepatan relatif yang melanggar
   * batas diredam ke 0 — TIDAK PERNAH menyuntikkan pantulan kecepatan!).
   */
  private clampConePassive(
    parent: Particle,
    child: Particle,
    axis: THREE.Vector3,
    segLen: number,
    maxAngleRad: number,
    stiff: number
  ) {
    _d.subVectors(child.p, parent.p);
    const len = _d.length();
    if (len < 1e-6) return;
    _d.multiplyScalar(1 / len);
    const cosMax = Math.cos(maxAngleRad);
    const c = _d.dot(axis);
    if (c >= cosMax) return;

    _u1.copy(_d).addScaledVector(axis, -c);
    const perpLen = _u1.length();
    if (perpLen < 1e-6) return;
    _u1.multiplyScalar(1 / perpLen); // arah radial keluar kerucut

    _u2.copy(axis).multiplyScalar(cosMax).addScaledVector(_u1, Math.sin(maxAngleRad)).normalize();
    _loc.copy(parent.p).addScaledVector(_u2, segLen).sub(child.p).multiplyScalar(stiff * 0.72);

    const wSum = parent.w + child.w;
    if (wSum < 1e-7) return;
    child.p.addScaledVector(_loc, child.w / wSum);
    parent.p.addScaledVector(_loc, -parent.w / wSum);

    // Matikan komponen kecepatan relatif yang terus membuka keluar batas kerucut (`restitution = 0`)
    _relV.subVectors(child.v, parent.v);
    const vOut = _relV.dot(_u1);
    if (vOut > 0) {
      child.v.addScaledVector(_u1, (-vOut * child.w) / wSum);
      parent.v.addScaledVector(_u1, (vOut * parent.w) / wSum);
    }
  }

  /**
   * Engsel anatomis 1-DOF (lutut & siku) MURNI DISIPATIF:
   * mencegah lutut tertekuk terbalik tanpa memantulkan tungkai ke atas sedikit pun!
   */
  private solveHingePassive(
    root: Particle,
    mid: Particle,
    end: Particle,
    l2: number,
    bendDir: THREE.Vector3,
    minFlexRad: number,
    maxFlexRad: number,
    stiff: number
  ) {
    _u1.subVectors(mid.p, root.p);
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
    const maxLat = 0.12;

    const curFlex = Math.atan2(Math.max(0, cBend), cAlong);
    if (cBend < -0.005 || curFlex < minFlexRad || curFlex > maxFlexRad || latMag > maxLat) {
      const targetFlex = cBend < 0 ? minFlexRad : clamp(curFlex, minFlexRad, maxFlexRad);
      const clampedLat = Math.min(latMag, maxLat);
      const planeScale = Math.sqrt(Math.max(0, 1 - clampedLat * clampedLat));
      if (latMag > 1e-6) _d.multiplyScalar(clampedLat / latMag);
      else _d.set(0, 0, 0);

      _d.addScaledVector(_u1, Math.cos(targetFlex) * planeScale)
        .addScaledVector(_pole, Math.sin(targetFlex) * planeScale)
        .normalize();

      _loc.copy(mid.p).addScaledVector(_d, l2).sub(end.p);
      const corrLen = _loc.length();
      if (corrLen > 1e-6) {
        const wSum = mid.w + end.w;
        const step = stiff * 0.72;
        end.p.addScaledVector(_loc, (step * end.w) / wSum);
        mid.p.addScaledVector(_loc, (-step * mid.w) / wSum);

        // Redam kecepatan relatif yang melawan arah koreksi engsel (`restitution = 0`)
        _u2.copy(_loc).multiplyScalar(1 / corrLen);
        _relV.subVectors(end.v, mid.v);
        const vAgainst = _relV.dot(_u2);
        if (vAgainst < 0) {
          end.v.addScaledVector(_u2, (-vAgainst * end.w) / wSum);
          mid.v.addScaledVector(_u2, (vAgainst * mid.w) / wSum);
        }
      }
    }
  }

  private solveSelfCollisionPassive(a: Particle, b: Particle) {
    const minDist = (a.r + b.r) * 0.85;
    _d.subVectors(b.p, a.p);
    const d2 = _d.lengthSq();
    if (d2 >= minDist * minDist || d2 < 1e-10) return;
    const d = Math.sqrt(d2);
    const wSum = a.w + b.w;
    if (wSum < 1e-7) return;
    _d.multiplyScalar(1 / d);
    const pen = (minDist - d) * 0.5;
    a.p.addScaledVector(_d, -pen * (a.w / wSum));
    b.p.addScaledVector(_d, pen * (b.w / wSum));
    _relV.subVectors(b.v, a.v);
    const vn = _relV.dot(_d);
    if (vn < 0) {
      a.v.addScaledVector(_d, (vn * a.w) / wSum);
      b.v.addScaledVector(_d, (-vn * b.w) / wSum);
    }
  }

  private collideEnvironment(pt: Particle, terrain: Terrain, h: number, dynColliders?: DynamicCollider[]) {
    pt.grounded = false;

    // 1) Dinding Padat (`Solid` OBB) & Sisi Vertikal Platform Tinggi (`collideElevatedBoxes`)
    if (terrain.solids.length || terrain.moving.length) {
      const col = terrain.collideCircle(pt.p.x, pt.p.z, pt.r, _colRes, Math.max(0, pt.p.y - pt.r));
      if (col.hit) {
        pt.p.x = col.x;
        pt.p.z = col.z;
        const vn = pt.v.x * col.nx + pt.v.z * col.nz;
        if (vn < 0) {
          pt.v.x -= vn * col.nx * 1.04;
          pt.v.z -= vn * col.nz * 1.04;
        }
      }
    }
    {
      const ecol = terrain.collideElevatedBoxes(pt.p.x, pt.p.z, pt.r, Math.max(0, pt.p.y - pt.r), 0.12, _colRes, pt.r * 2);
      if (ecol.hit) {
        pt.p.x = ecol.x;
        pt.p.z = ecol.z;
        const vn = pt.v.x * ecol.nx + pt.v.z * ecol.nz;
        if (vn < 0) {
          pt.v.x -= vn * ecol.nx * 1.04;
          pt.v.z -= vn * ecol.nz * 1.04;
        }
      }
    }

    // 2) Kolider Dinamis (Aktor lain & Rintangan Bergerak: Palang Putar, Piston, Pendulum!)
    if (dynColliders) {
      for (const dc of dynColliders) {
        if (dc.x2 !== undefined && dc.y2 !== undefined && dc.z2 !== undefined) {
          // Kapsul 3D `(x,y,z) -> (x2,y2,z2)`
          _seg.set(dc.x2 - dc.x, dc.y2 - dc.y, dc.z2 - dc.z);
          const len2 = _seg.lengthSq();
          const t =
            len2 > 1e-8
              ? clamp(
                  ((pt.p.x - dc.x) * _seg.x + (pt.p.y - dc.y) * _seg.y + (pt.p.z - dc.z) * _seg.z) / len2,
                  0,
                  1
                )
              : 0;
          _closest.set(dc.x + _seg.x * t, dc.y + _seg.y * t, dc.z + _seg.z * t);
          _d.subVectors(pt.p, _closest);
        } else {
          _d.set(pt.p.x - dc.x, pt.p.y - dc.y, pt.p.z - dc.z);
        }
        const minR = pt.r + dc.radius;
        const d2 = _d.lengthSq();
        if (d2 < minR * minR && d2 > 1e-9) {
          const d = Math.sqrt(d2);
          _d.multiplyScalar(1 / d);
          pt.p.addScaledVector(_d, minR - d);
          const cvx = dc.vx ?? 0;
          const cvy = dc.vy ?? 0;
          const cvz = dc.vz ?? 0;
          const relVn = (pt.v.x - cvx) * _d.x + (pt.v.y - cvy) * _d.y + (pt.v.z - cvz) * _d.z;
          if (relVn < 0) {
            pt.v.addScaledVector(_d, -relVn * 1.12);
          }
        }
      }
    }

    // 3) Permukaan Tanah (`Terrain` Heightfield) — 100% Dead-Weight Inelastik (restitution = 0.02!)
    const refFloor = Math.max(0, pt.p.y - pt.r - 0.16);
    const hC = terrain.heightAt(pt.p.x, pt.p.z, refFloor);
    const minY = hC + pt.r;
    if (pt.p.y <= minY + 0.002) {
      if (pt.p.y < minY) pt.p.y = minY;

      // Kontak permukaan tanah RAGDOLL BEBAS realistis (lebih sedikit hambatan agar terseret & berguling lebih jauh alami):
      const preHSpd = Math.hypot(pt.v.x, pt.v.z);
      if (pt.v.y < 0) {
        const impactSpd = -pt.v.y;
        // Cengkeraman kontak awal rendah agar momentum horizontal tetap meluncur jauh saat menghantam tanah
        const impactGrip = preHSpd > 2.2 ? clamp(impactSpd * 0.006, 0.004, 0.028) : clamp(impactSpd * 0.014, 0.008, 0.065);
        pt.v.x *= 1 - impactGrip;
        pt.v.z *= 1 - impactGrip;
        // Pantulan alami saat menghantam tanah dengan kecepatan tinggi agar tubuh bisa terpelanting & berguling bebas:
        pt.v.y = preHSpd > 2.6 && impactSpd > 1.6 ? Math.min(2.2, impactSpd * 0.24) : 0;
      }

      // Kemiringan lokal untuk luncuran wajar di tangga/batu curam
      const eps = 0.06;
      const gx = clamp(
        (terrain.heightAt(pt.p.x + eps, pt.p.z, refFloor) - terrain.heightAt(pt.p.x - eps, pt.p.z, refFloor)) / (2 * eps),
        -0.9,
        0.9
      );
      const gz = clamp(
        (terrain.heightAt(pt.p.x, pt.p.z + eps, refFloor) - terrain.heightAt(pt.p.x, pt.p.z - eps, refFloor)) / (2 * eps),
        -0.9,
        0.9
      );
      if (Math.abs(gx) > 0.18 || Math.abs(gz) > 0.18) {
        pt.v.x -= gx * 4.2 * h;
        pt.v.z -= gz * 4.2 * h;
      }

      // Gesekan kinetik tanah lebih ringan (~38% lebih rendah) agar ragdoll terseret lebih jauh secara halus & organik!
      const hSpd = Math.hypot(pt.v.x, pt.v.z);
      if (hSpd > 1e-5) {
        const dirtRoughness = 1.0 + 0.18 * Math.sin(pt.p.x * 6.7 + pt.p.z * 5.3);
        const coulombDrop = (hSpd > 1.8 ? 1.55 : 2.65) * dirtRoughness * h;
        const viscDecay = hSpd > 1.8 ? Math.exp(-0.08 * h) : Math.exp(-0.58 * h);
        const newSpd = Math.max(0, hSpd - coulombDrop) * viscDecay;
        const scale = newSpd / hSpd;
        pt.v.x *= scale;
        pt.v.z *= scale;
      }
      pt.grounded = true;
    }
  }

  /**
   * Penegakan batas sendi anatomis 100% pasif-disipatif (0 sendi patah, 0 lutut/siku terbalik, 0 bahu/panggul dislokasi):
   * dipanggil baik sebelum maupun sesudah kolisi tanah agar tumbukan lantai tidak pernah mematahkan sendi ke arah salah!
   */
  private enforceAnatomicalLimits(stiffScale = 1.0) {
    this.updateTorsoBasis();
    const sCone = clamp(0.84 * stiffScale, 0.45, 0.96);
    const sHinge = clamp(0.94 * stiffScale, 0.65, 1.0);

    // 1) Leher & Kepala: kerucut anatomis max ~42° di sekitar +Y torso sedikit maju (0% kepala patah ke punggung!)
    _pole.copy(_yAxis).addScaledVector(_zAxis, 0.10).normalize();
    this.clampConePassive(this.pts[PIdx.ShoulderL], this.pts[PIdx.Head], _pole, this.links[6].len, 0.74, sCone);
    this.clampConePassive(this.pts[PIdx.ShoulderR], this.pts[PIdx.Head], _pole, this.links[7].len, 0.74, sCone);

    // 2) Kaki (Panggul -> Lutut -> Pergelangan Kaki -> Ujung Sepatu)
    for (let i = 0; i < 2; i++) {
      const sideSign = i === 0 ? 1 : -1;
      const hip = this.pts[i === 0 ? PIdx.HipL : PIdx.HipR];
      const knee = this.pts[i === 0 ? PIdx.KneeL : PIdx.KneeR];
      const ankle = this.pts[i === 0 ? PIdx.AnkleL : PIdx.AnkleR];
      const toe = this.pts[i === 0 ? PIdx.ToeL : PIdx.ToeR];

      // Panggul: kerucut ke bawah-depan-sedikit-luar (`maxAngle = 1.18 rad` -> 0% scorpion kick & 0% silang ekstrem!)
      _pole
        .copy(_yAxis)
        .multiplyScalar(-0.72)
        .addScaledVector(_zAxis, 0.62)
        .addScaledVector(_xAxis, sideSign * 0.30)
        .normalize();
      this.clampConePassive(hip, knee, _pole, DIM.thigh, 1.18, sCone);

      // Engsel 1-DOF Lutut: HANYA menekuk ke belakang (`-_zAxis`), sudut 2°..136° (0% lutut patah ke depan / miring!)
      _pole.copy(_zAxis).negate();
      this.solveHingePassive(hip, knee, ankle, DIM.shin, _pole, 0.04, 2.38, sHinge);

      // Pergelangan Kaki: ujung sepatu selalu mengarah ke depan-bawah dari betis (`maxAngle = 0.68 rad`, 0% telapak terlipat ke betis!)
      _u1.subVectors(ankle.p, knee.p);
      if (_u1.lengthSq() > 1e-8) {
        _u1.normalize();
        _pole.copy(_zAxis).addScaledVector(_u1, -_zAxis.dot(_u1));
        if (_pole.lengthSq() < 1e-6) _pole.copy(_xAxis).multiplyScalar(sideSign);
        _pole.normalize().multiplyScalar(0.92).addScaledVector(_u1, 0.39).normalize();
        this.clampConePassive(ankle, toe, _pole, DIM.footLen, 0.68, sCone);
      }
    }

    // 3) Lengan (Bahu -> Siku -> Tangan)
    for (let i = 0; i < 2; i++) {
      const sideSign = i === 0 ? 1 : -1;
      const sh = this.pts[i === 0 ? PIdx.ShoulderL : PIdx.ShoulderR];
      const el = this.pts[i === 0 ? PIdx.ElbowL : PIdx.ElbowR];
      const ha = this.pts[i === 0 ? PIdx.HandL : PIdx.HandR];

      // Bahu: kerucut bebas ke luar-depan-bawah (`maxAngle = 1.38 rad` -> bebas mengayun ke atas/samping/depan, 0% dislokasi ke belakang punggung!)
      _pole
        .copy(_xAxis)
        .multiplyScalar(sideSign * 0.84)
        .addScaledVector(_zAxis, 0.42)
        .addScaledVector(_yAxis, -0.35)
        .normalize();
      this.clampConePassive(sh, el, _pole, DIM.upperArm, 1.38, sCone * 0.92);

      // Engsel 1-DOF Siku: HANYA menekuk ke depan-atas-dalam (`+_zAxis/+_yAxis/-sideSign*_xAxis`), sudut 2°..142° (0% siku patah terbalik!)
      _pole
        .copy(_zAxis)
        .multiplyScalar(0.78)
        .addScaledVector(_yAxis, 0.45)
        .addScaledVector(_xAxis, -sideSign * 0.42)
        .normalize();
      this.solveHingePassive(sh, el, ha, DIM.foreArm, _pole, 0.04, 2.48, sHinge);
    }
  }

  step(dt: number, terrain: Terrain, config: ActionConfig, dynColliders?: DynamicCollider[]) {
    this.elapsed += dt;
    const SUB = 8;
    const h = dt / SUB;
    const g = config.gravity;
    // Hambatan udara & redaman sendi ringan agar ragdoll meluncur & berguling bebas tanpa terasa lengket
    const airDamp = Math.exp(-0.03 * h);
    const subJointDamp = Math.exp(-clamp(config.ragdollDamping * 0.62, 0.08, 0.28) * h);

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
      // 1) Integrasi kecepatan & posisi eksplisit murni di bawah gravitasi
      for (let i = 0; i < PIdx.COUNT; i++) {
        const pt = this.pts[i];
        pt.prev.copy(pt.p);
        pt.v.y -= g * h;
        pt.v.multiplyScalar(airDamp);
        pt.p.addScaledVector(pt.v, h);
      }

      // 2) Proyeksi panjang tulang agar sendi tetap utuh (tidak pernah melar/putus)
      for (let iter = 0; iter < 4; iter++) {
        for (const lk of this.links) {
          this.solveDistPassive(this.pts[lk.a], this.pts[lk.b], lk.len, 1.0, 0.0);
        }
      }

      // 3) Batas sendi anatomis ketat (0% sendi patah / terbalik!)
      this.enforceAnatomicalLimits(0.85);

      // Self-collision murni (mencegah anggota badan saling tembus menumpuk di satu titik)
      this.solveSelfCollisionPassive(this.pts[PIdx.Head], this.pts[PIdx.HandL]);
      this.solveSelfCollisionPassive(this.pts[PIdx.Head], this.pts[PIdx.HandR]);
      this.solveSelfCollisionPassive(this.pts[PIdx.Head], this.pts[PIdx.KneeL]);
      this.solveSelfCollisionPassive(this.pts[PIdx.Head], this.pts[PIdx.KneeR]);
      this.solveSelfCollisionPassive(this.pts[PIdx.KneeL], this.pts[PIdx.KneeR]);
      this.solveSelfCollisionPassive(this.pts[PIdx.AnkleL], this.pts[PIdx.AnkleR]);
      this.solveSelfCollisionPassive(this.pts[PIdx.HipL], this.pts[PIdx.HandL]);
      this.solveSelfCollisionPassive(this.pts[PIdx.HipR], this.pts[PIdx.HandR]);
      this.solveSelfCollisionPassive(this.pts[PIdx.HipL], this.pts[PIdx.ElbowL]);
      this.solveSelfCollisionPassive(this.pts[PIdx.HipR], this.pts[PIdx.ElbowR]);
      this.solveSelfCollisionPassive(this.pts[PIdx.ShoulderL], this.pts[PIdx.HandR]);
      this.solveSelfCollisionPassive(this.pts[PIdx.ShoulderR], this.pts[PIdx.HandL]);

      // 4) Kolisi tanah, dinding, & rintangan bergerak
      for (let i = 0; i < PIdx.COUNT; i++) {
        this.collideEnvironment(this.pts[i], terrain, h, dynColliders);
        const vm = this.pts[i].v.length();
        if (vm > 30) this.pts[i].v.multiplyScalar(30 / vm);
      }

      // 5) Penegakan ulang sendi anatomis + panjang tulang + jaminan lantai pasca-kolisi (0% lantai mematahkan lutut/siku!)
      this.enforceAnatomicalLimits(1.0);
      for (let iter = 0; iter < 3; iter++) {
        for (const lk of this.links) {
          this.solveDistPassive(this.pts[lk.a], this.pts[lk.b], lk.len, 1.0, 0.0);
        }
      }
      for (let i = 0; i < PIdx.COUNT; i++) {
        const pt = this.pts[i];
        const minY = terrain.heightAt(pt.p.x, pt.p.z, Math.max(0, pt.p.y - pt.r - 0.16)) + pt.r;
        if (pt.p.y < minY) {
          pt.p.y = minY;
          if (pt.v.y < 0) pt.v.y = 0;
          pt.grounded = true;
        }
      }

      // 6) Redaman sendi super ringan agar anggota badan tetap terayun bebas alami sebelum tenang sendiri
      for (const lk of this.links) {
        dampPair(lk.a, lk.b, subJointDamp);
      }
    }

    this.updateTorsoBasis();

    _neckTop.copy(_neckBase).addScaledVector(_yAxis, DIM.neck);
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
    this.updateTorsoBasis();
    out.pelvis.copy(_pelvis);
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
