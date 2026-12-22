/**
 * worldPose.ts — Interface Pose Ruang-Dunia (World-Space Canonical Pose) & Blender Bebas-Pop.
 *
 * Mengapa modul ini krusial:
 *  - Rig.pose menyimpan x,z dalam koordinat lokal terhadap (loco.x, loco.z, loco.heading), sedangkan
 *    Ragdoll, Parkour Roll, Revive (bangkit dari telungkup/telentang/miring), dan Baked Keyframes bekerja
 *    penuh di ruang 3D dunia dengan orientasi badan sembarang.
 *  - Dengan `WorldPose`, transisi antar state apa pun (Locomotion ↔ Airborne ↔ Roll ↔ Ragdoll ↔ Revive ↔ Baked)
 *    cukup mem-blend dua `WorldPose` dengan preservasi panjang segmen tulang, lalu menulis kembali ke `Rig.pose`
 *    sehingga `StickmanView` DAN seluruh kostum `Wardrobe` di Film Studio langsung ter-render mulus tanpa pop!
 */
import * as THREE from 'three';
import { DIM } from './dims';
import { YOKE_N, type Pose, type Rig } from './rig';
import type { Locomotion } from './locomotion';
import { clamp, lerp, solveTwoBone } from './mathx';

const V = () => new THREE.Vector3();
const V2 = (): [THREE.Vector3, THREE.Vector3] => [V(), V()];

export interface WorldPose {
  pelvis: THREE.Vector3;
  neckBase: THREE.Vector3;
  torsoQ: THREE.Quaternion;
  hip: [THREE.Vector3, THREE.Vector3];
  knee: [THREE.Vector3, THREE.Vector3];
  ankle: [THREE.Vector3, THREE.Vector3];
  soleAnkle: [THREE.Vector3, THREE.Vector3];
  soleHeel: [THREE.Vector3, THREE.Vector3];
  soleToe: [THREE.Vector3, THREE.Vector3];
  toe: [THREE.Vector3, THREE.Vector3];
  heel: [THREE.Vector3, THREE.Vector3];
  shoulder: [THREE.Vector3, THREE.Vector3];
  yoke: [THREE.Vector3[], THREE.Vector3[]];
  elbow: [THREE.Vector3, THREE.Vector3];
  hand: [THREE.Vector3, THREE.Vector3];
  neckTop: THREE.Vector3;
  headC: THREE.Vector3;
  headQ: THREE.Quaternion;
  groundY: number;
}

export function createWorldPose(): WorldPose {
  return {
    pelvis: V(),
    neckBase: V(),
    torsoQ: new THREE.Quaternion(),
    hip: V2(),
    knee: V2(),
    ankle: V2(),
    soleAnkle: V2(),
    soleHeel: V2(),
    soleToe: V2(),
    toe: V2(),
    heel: V2(),
    shoulder: V2(),
    yoke: [
      Array.from({ length: YOKE_N }, () => V()),
      Array.from({ length: YOKE_N }, () => V()),
    ],
    elbow: V2(),
    hand: V2(),
    neckTop: V(),
    headC: V(),
    headQ: new THREE.Quaternion(),
    groundY: 0,
  };
}

export function copyWorldPose(dst: WorldPose, src: WorldPose): WorldPose {
  dst.pelvis.copy(src.pelvis);
  dst.neckBase.copy(src.neckBase);
  dst.torsoQ.copy(src.torsoQ);
  dst.neckTop.copy(src.neckTop);
  dst.headC.copy(src.headC);
  dst.headQ.copy(src.headQ);
  dst.groundY = src.groundY;
  for (let i = 0; i < 2; i++) {
    dst.hip[i].copy(src.hip[i]);
    dst.knee[i].copy(src.knee[i]);
    dst.ankle[i].copy(src.ankle[i]);
    dst.soleAnkle[i].copy(src.soleAnkle[i]);
    dst.soleHeel[i].copy(src.soleHeel[i]);
    dst.soleToe[i].copy(src.soleToe[i]);
    dst.toe[i].copy(src.toe[i]);
    dst.heel[i].copy(src.heel[i]);
    dst.shoulder[i].copy(src.shoulder[i]);
    dst.elbow[i].copy(src.elbow[i]);
    dst.hand[i].copy(src.hand[i]);
    for (let k = 0; k < YOKE_N; k++) dst.yoke[i][k].copy(src.yoke[i][k]);
  }
  return dst;
}

const _qYaw = new THREE.Quaternion();
const _qInv = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _footFwd = new THREE.Vector3();
const _footDown = new THREE.Vector3();

function localToWorld(src: THREE.Vector3, ox: number, oz: number, cs: number, sn: number, dst: THREE.Vector3) {
  dst.set(ox + src.x * cs + src.z * sn, src.y, oz - src.x * sn + src.z * cs);
}

function worldToLocal(src: THREE.Vector3, ox: number, oz: number, cs: number, sn: number, dst: THREE.Vector3) {
  const dx = src.x - ox;
  const dz = src.z - oz;
  dst.set(dx * cs - dz * sn, src.y, dx * sn + dz * cs);
}

/** Membaca `Rig.pose` (ruang lokal karakter) menjadi `WorldPose` ruang dunia 3D utuh. */
export function captureWorldPose(loco: Locomotion, rig: Rig, out: WorldPose): WorldPose {
  const P: Pose = rig.pose;
  const ox = loco.x;
  const oz = loco.z;
  const cs = Math.cos(loco.heading);
  const sn = Math.sin(loco.heading);
  _qYaw.setFromAxisAngle(_up, loco.heading);

  localToWorld(P.pelvis, ox, oz, cs, sn, out.pelvis);
  localToWorld(P.neckBase, ox, oz, cs, sn, out.neckBase);
  localToWorld(P.neckTop, ox, oz, cs, sn, out.neckTop);
  localToWorld(P.headC, ox, oz, cs, sn, out.headC);

  out.torsoQ.copy(_qYaw).multiply(P.torsoQ);
  out.headQ.copy(_qYaw).multiply(P.headQ);
  out.groundY = loco.groundS.value;

  for (let i = 0; i < 2; i++) {
    localToWorld(P.hip[i], ox, oz, cs, sn, out.hip[i]);
    localToWorld(P.knee[i], ox, oz, cs, sn, out.knee[i]);
    localToWorld(P.ankle[i], ox, oz, cs, sn, out.ankle[i]);
    localToWorld(P.soleAnkle[i], ox, oz, cs, sn, out.soleAnkle[i]);
    localToWorld(P.soleHeel[i], ox, oz, cs, sn, out.soleHeel[i]);
    localToWorld(P.soleToe[i], ox, oz, cs, sn, out.soleToe[i]);
    localToWorld(P.toe[i], ox, oz, cs, sn, out.toe[i]);
    localToWorld(P.heel[i], ox, oz, cs, sn, out.heel[i]);
    localToWorld(P.shoulder[i], ox, oz, cs, sn, out.shoulder[i]);
    localToWorld(P.elbow[i], ox, oz, cs, sn, out.elbow[i]);
    localToWorld(P.hand[i], ox, oz, cs, sn, out.hand[i]);
    for (let k = 0; k < YOKE_N; k++) {
      localToWorld(P.yoke[i][k], ox, oz, cs, sn, out.yoke[i][k]);
    }
  }
  return out;
}

/**
 * Membangun kembali kuk bahu (`yoke`), sole kaki, dan `neckTop` dari sendi utama `WorldPose`
 * agar panjang tulang & siluet bahu tetap 100% konsisten saat ragdoll, roll, maupun blending.
 */
export function rebuildDerivedJoints(wp: WorldPose, hipAxis?: THREE.Vector3) {
  const YOKE_RC = 0.06;
  const YOKE_INNER = DIM.torsoR * DIM.torsoWidth - DIM.limbR;
  const YOKE_RISE = 0.035;
  const footR = DIM.limbR * 0.95;
  const soleDrop = Math.max(0, DIM.ankleH - footR);

  // Pastikan neckBase berada tepat sejauh torsoLen sepanjang sumbu Y lokal torsoQ
  _dir.set(0, DIM.torsoLen, 0).applyQuaternion(wp.torsoQ);
  wp.neckBase.copy(wp.pelvis).add(_dir);

  _dir.set(0, DIM.neck, 0).applyQuaternion(wp.torsoQ);
  wp.neckTop.copy(wp.neckBase).add(_dir);

  _dir.set(0, DIM.headR, 0).applyQuaternion(wp.headQ);
  wp.headC.copy(wp.neckTop).add(_dir);

  // Kuk bahu (bentuk ┐) di ruang torsoQ → dunia
  const rootLocal = new THREE.Vector3();
  const elbowLocal = new THREE.Vector3();
  _qInv.copy(wp.torsoQ).invert();

  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? 1 : -1;
    if (hipAxis) wp.hip[i].copy(wp.pelvis).addScaledVector(hipAxis, side * DIM.hipHalf);
    else wp.hip[i].set(side * DIM.hipHalf, 0, 0).applyQuaternion(wp.torsoQ).add(wp.pelvis);

    // Shoulder & Yoke
    rootLocal.set(side * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0);
    wp.shoulder[i].copy(rootLocal).applyQuaternion(wp.torsoQ).add(wp.pelvis);

    elbowLocal.copy(wp.elbow[i]).sub(wp.pelvis).applyQuaternion(_qInv);
    _dir.copy(elbowLocal).sub(rootLocal);
    const lenU = _dir.length();
    if (lenU > 1e-6) _dir.multiplyScalar(1 / lenU);
    else _dir.set(0, -1, 0);
    const rc = Math.min(YOKE_RC, lenU * 0.5);
    const p0x = side * YOKE_INNER;
    const p0y = rootLocal.y + YOKE_RISE;
    const ex = rootLocal.x + _dir.x * rc;
    const ey = rootLocal.y + _dir.y * rc;
    const ez = rootLocal.z + _dir.z * rc;
    const yk = wp.yoke[i];
    for (let k = 0; k < YOKE_N; k++) {
      const t = k / (YOKE_N - 1);
      const u = 1 - t;
      yk[k]
        .set(
          u * u * p0x + 2 * u * t * rootLocal.x + t * t * ex,
          u * u * p0y + 2 * u * t * rootLocal.y + t * t * ey,
          u * u * rootLocal.z + 2 * u * t * rootLocal.z + t * t * ez
        )
        .applyQuaternion(wp.torsoQ)
        .add(wp.pelvis);
    }

    // Telapak huruf L dari ankle -> toe dan arah tulang kering
    _footFwd.copy(wp.toe[i]).sub(wp.ankle[i]);
    if (_footFwd.lengthSq() < 1e-8) {
      _footFwd.set(0, 0, 1).applyQuaternion(wp.torsoQ);
    } else {
      _footFwd.normalize();
    }
    wp.toe[i].copy(wp.ankle[i]).addScaledVector(_footFwd, DIM.footLen);
    wp.heel[i].copy(wp.ankle[i]).addScaledVector(_footFwd, -DIM.heelBack);

    // Vektor bawah telapak tegak lurus arah jari & mengikuti bidang tulang kering
    const shinDir = _dir.copy(wp.ankle[i]).sub(wp.knee[i]);
    if (shinDir.lengthSq() < 1e-8) shinDir.set(0, -1, 0);
    else shinDir.normalize();
    const rightFoot = new THREE.Vector3().crossVectors(_footFwd, shinDir);
    if (rightFoot.lengthSq() < 1e-6) rightFoot.set(1, 0, 0);
    else rightFoot.normalize();
    _footDown.crossVectors(rightFoot, _footFwd).normalize();
    if (_footDown.dot(shinDir) < 0) _footDown.negate();

    wp.soleAnkle[i].copy(wp.ankle[i]).addScaledVector(_footDown, soleDrop);
    wp.soleToe[i].copy(wp.soleAnkle[i]).addScaledVector(_footFwd, DIM.footLen);
    wp.soleHeel[i].copy(wp.soleAnkle[i]).addScaledVector(_footFwd, -DIM.heelBack);
  }
}

const _poleBlend = new THREE.Vector3();
const _midBlend = new THREE.Vector3();
const _qaBlend = new THREE.Quaternion();
const _qbBlend = new THREE.Quaternion();
const _hipAxis = new THREE.Vector3();

/** Replay already solved contacts, preserving the authored joint positions at both ends. */
export function blendBakedWorldPoses(a: WorldPose, b: WorldPose, t: number, out: WorldPose): WorldPose {
  const u = clamp(t, 0, 1);
  out.pelvis.lerpVectors(a.pelvis, b.pelvis, u);
  _qaBlend.copy(a.torsoQ);
  _qbBlend.copy(b.torsoQ);
  out.torsoQ.copy(_qaBlend).slerp(_qbBlend, u);
  _qaBlend.copy(a.headQ);
  _qbBlend.copy(b.headQ);
  out.headQ.copy(_qaBlend).slerp(_qbBlend, u);
  out.groundY = lerp(a.groundY, b.groundY, u);

  for (let i = 0; i < 2; i++) {
    out.knee[i].lerpVectors(a.knee[i], b.knee[i], u);
    out.ankle[i].lerpVectors(a.ankle[i], b.ankle[i], u);
    out.toe[i].lerpVectors(a.toe[i], b.toe[i], u);
    out.elbow[i].lerpVectors(a.elbow[i], b.elbow[i], u);
    out.hand[i].lerpVectors(a.hand[i], b.hand[i], u);
  }

  rebuildDerivedJoints(out);
  return out;
}

/**
 * Memadukan dua `WorldPose` dengan parameter `t ∈ [0, 1]` menggunakan Two-Bone IK pada tungkai & lengan:
 *  - Aman terhadap aliasing (`a === out` maupun `b === out`) tanpa merusak quaternion sebelum `slerp`!
 *  - Menjaga panjang segmen tulang (`thigh`, `shin`, `upperArm`, `foreArm`) eksak 0.0mm error di setiap `t`.
 */
export function blendWorldPoses(a: WorldPose, b: WorldPose, t: number, out: WorldPose, independentHips = false): WorldPose {
  // Interpolate the lower body's own left/right axis before writing to a possibly aliased pose.
  if (independentHips) {
    _hipAxis.subVectors(a.hip[0], a.hip[1]).lerp(_midBlend.subVectors(b.hip[0], b.hip[1]), clamp(t, 0, 1)).normalize();
  }
  blendBakedWorldPoses(a, b, t, out);

  for (let i = 0; i < 2; i++) {
    // Kaki: gunakan Two-Bone IK dari hip -> ankle dengan arah pole dari posisi lutut ter-interpolasi
    if (independentHips) out.hip[i].copy(out.pelvis).addScaledVector(_hipAxis, (i ? -1 : 1) * DIM.hipHalf);
    _midBlend.addVectors(out.hip[i], out.ankle[i]).multiplyScalar(0.5);
    _poleBlend.subVectors(out.knee[i], _midBlend);
    if (_poleBlend.lengthSq() < 1e-6) {
      _poleBlend.set(0, 0, 1).applyQuaternion(out.torsoQ);
    } else {
      _poleBlend.normalize();
    }
    solveTwoBone(out.hip[i], out.ankle[i], DIM.thigh, DIM.shin, _poleBlend, out.knee[i], out.ankle[i]);

    // Lengan: pakai Two-Bone IK eksak dari shoulder -> hand agar panjang tulang upperArm & foreArm 100% presisi (0.0mm stretch!)
    _midBlend.addVectors(out.shoulder[i], out.hand[i]).multiplyScalar(0.5);
    _poleBlend.subVectors(out.elbow[i], _midBlend);
    if (_poleBlend.lengthSq() < 1e-6) {
      _poleBlend.set(i === 0 ? 0.35 : -0.35, -0.75, -0.55).applyQuaternion(out.torsoQ).normalize();
    } else {
      _poleBlend.normalize();
    }
    solveTwoBone(out.shoulder[i], out.hand[i], DIM.upperArm, DIM.foreArm, _poleBlend, out.elbow[i], out.hand[i]);
  }
  rebuildDerivedJoints(out, independentHips ? _hipAxis : undefined);
  return out;
}

const _te = new THREE.Euler();
const _u1 = new THREE.Vector3();
const _u2 = new THREE.Vector3();

/**
 * Menulis `WorldPose` kembali ke dalam `Rig.pose` (relatif terhadap `loco.x`, `loco.z`, `loco.heading`)
 * sehingga `StickmanView.apply(loco, rig)` dan `Wardrobe.update(rig)` bekerja transparan 100%!
 */
export function writeWorldPoseToRig(wp: WorldPose, loco: Locomotion, rig: Rig) {
  const P = rig.pose;
  const ox = loco.x;
  const oz = loco.z;
  const cs = Math.cos(loco.heading);
  const sn = Math.sin(loco.heading);
  _qInv.setFromAxisAngle(_up, -loco.heading);

  worldToLocal(wp.pelvis, ox, oz, cs, sn, P.pelvis);
  worldToLocal(wp.neckBase, ox, oz, cs, sn, P.neckBase);
  worldToLocal(wp.neckTop, ox, oz, cs, sn, P.neckTop);
  worldToLocal(wp.headC, ox, oz, cs, sn, P.headC);

  P.torsoQ.copy(_qInv).multiply(wp.torsoQ);
  P.headQ.copy(_qInv).multiply(wp.headQ);

  _te.setFromQuaternion(P.torsoQ, 'YXZ');
  P.torsoPitch = _te.x;
  P.torsoTwist = _te.y;
  P.torsoRoll = -_te.z;

  for (let i = 0; i < 2; i++) {
    worldToLocal(wp.hip[i], ox, oz, cs, sn, P.hip[i]);
    worldToLocal(wp.knee[i], ox, oz, cs, sn, P.knee[i]);
    worldToLocal(wp.ankle[i], ox, oz, cs, sn, P.ankle[i]);
    worldToLocal(wp.soleAnkle[i], ox, oz, cs, sn, P.soleAnkle[i]);
    worldToLocal(wp.soleHeel[i], ox, oz, cs, sn, P.soleHeel[i]);
    worldToLocal(wp.soleToe[i], ox, oz, cs, sn, P.soleToe[i]);
    worldToLocal(wp.toe[i], ox, oz, cs, sn, P.toe[i]);
    worldToLocal(wp.heel[i], ox, oz, cs, sn, P.heel[i]);
    worldToLocal(wp.shoulder[i], ox, oz, cs, sn, P.shoulder[i]);
    worldToLocal(wp.elbow[i], ox, oz, cs, sn, P.elbow[i]);
    worldToLocal(wp.hand[i], ox, oz, cs, sn, P.hand[i]);
    for (let k = 0; k < YOKE_N; k++) {
      worldToLocal(wp.yoke[i][k], ox, oz, cs, sn, P.yoke[i][k]);
    }

    P.thighPitch[i] = Math.atan2(P.knee[i].z - P.hip[i].z, P.hip[i].y - P.knee[i].y);
    _u1.copy(P.knee[i]).sub(P.hip[i]).normalize();
    _u2.copy(P.ankle[i]).sub(P.knee[i]).normalize();
    P.kneeFlex[i] = Math.acos(clamp(_u1.dot(_u2), -1, 1));

    const armRoot = P.yoke[i][YOKE_N - 1];
    _u1.copy(P.elbow[i]).sub(armRoot).normalize();
    _u2.copy(P.hand[i]).sub(P.elbow[i]).normalize();
    P.elbowFlex[i] = Math.acos(clamp(_u1.dot(_u2), -1, 1));
  }
}
