/**
 * revive.ts — Animasi Prosedural Bangkit Berdiri (Get-Up / Revive) 4-Tahap Berbasis Tumpuan Berat Nyata.
 *
 * Setiap orientasi rebah memiliki 4 keyframe biomekanis berurutan (bukan sekadar interpolasi lurus ke berdiri!)
 * dengan telapak tangan & kaki TERKUNCI di titik tumpu tanah saat mendorong beban tubuh:
 *  - `prone`  (telungkup): [1] tarik kedua telapak tangan menapak di samping dada → [2] push-up angkat dada + tarik lutut kanan ke bawah perut → [3] tumpu satu lutut / jongkok condong depan (CoM di atas telapak kaki, tangan di paha) → [4] tegakkan tulang belakang ke berdiri.
 *  - `supine` (telentang): [1] tekuk dagu & tarik tumit ke dekat panggul + tangan menapak di belakang pinggul → [2] dorong duduk condong maju melewati lutut + satu tangan menumpu samping depan → [3] angkat panggul ke jongkok rendah condong maju di atas kedua kaki → [4] berdiri tegak.
 *  - `side`   (miring):    [1] tangan atas menapak di depan dada + tekuk kaki atas → [2] dorong naik ke tumpuan samping satu lutut → [3] tarik kaki bawah masuk ke jongkok seimbang → [4] berdiri tegak.
 */
import * as THREE from 'three';
import { DIM, IDLE_HIP_H } from './dims';
import type { Terrain } from './terrain';
import { clamp, lerp, smoothstep, solveTwoBone } from './mathx';
import type { RestOrientation } from './ragdoll';
import {
  blendWorldPoses,
  copyWorldPose,
  createWorldPose,
  rebuildDerivedJoints,
  type WorldPose,
} from './worldPose';

const _eul = new THREE.Euler();
const _qYaw = new THREE.Quaternion();
const _qLocal = new THREE.Quaternion();
const _pole = new THREE.Vector3();
const _target = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _left = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

export class ReviveController {
  startPose = createWorldPose();
  pose1 = createWorldPose(); // Gather / Plant Hands (~0.27)
  pose2 = createWorldPose(); // Push-up / Sit-forward (~0.56)
  pose3 = createWorldPose(); // Low CoM-balanced Squat (~0.80)

  orientation: RestOrientation = 'prone';
  standX = 0;
  standZ = 0;
  standGroundY = 0;
  standHeading = 0;
  duration = 1.48;
  elapsed = 0;

  begin(
    restPose: WorldPose,
    orientation: RestOrientation,
    heading: number,
    sideSign: 1 | -1,
    terrain: Terrain,
    duration: number
  ) {
    copyWorldPose(this.startPose, restPose);
    this.orientation = orientation;
    this.standHeading = heading;
    this.duration = Math.max(0.75, duration);
    this.elapsed = 0;

    const footMidX = 0.5 * (restPose.ankle[0].x + restPose.ankle[1].x);
    const footMidZ = 0.5 * (restPose.ankle[0].z + restPose.ankle[1].z);
    let sx = lerp(restPose.pelvis.x, footMidX, orientation === 'supine' ? 0.52 : 0.28);
    let sz = lerp(restPose.pelvis.z, footMidZ, orientation === 'supine' ? 0.52 : 0.28);
    if (terrain.solids.length > 0) {
      const col = terrain.collideCircle(sx, sz, 0.37, undefined, restPose.groundY);
      sx = col.x;
      sz = col.z;
    }
    {
      const ecol = terrain.collideElevatedBoxes(sx, sz, 0.37, restPose.groundY, 0.55);
      sx = ecol.x;
      sz = ecol.z;
    }
    this.standX = sx;
    this.standZ = sz;
    this.standGroundY = terrain.heightAt(sx, sz, Math.max(0, restPose.pelvis.y - 0.35));

    this.buildKeyPoses(terrain, sideSign);
  }

  private buildKeyPoses(terrain: Terrain, sideSign: 1 | -1) {
    const h = this.standHeading;
    const sn = Math.sin(h);
    const cs = Math.cos(h);
    _fwd.set(sn, 0, cs);
    _left.set(cs, 0, -sn);
    _qYaw.setFromAxisAngle(_up, h);

    const gAt = (x: number, z: number) => terrain.heightAt(x, z, this.standGroundY);
    const p0x = this.startPose.pelvis.x;
    const p0z = this.startPose.pelvis.z;

    const P1 = this.pose1;
    const P2 = this.pose2;
    const P3 = this.pose3;
    P1.groundY = P2.groundY = P3.groundY = this.standGroundY;

    if (this.orientation === 'prone') {
      // Titik tangan terkunci di tanah depan-samping dada selama tahap 1 & 2!
      const handAnchorX = lerp(p0x, this.standX, 0.3) + _fwd.x * 0.3;
      const handAnchorZ = lerp(p0z, this.standZ, 0.3) + _fwd.z * 0.3;

      /* P1 (u = 0.26): Badan masih rendah telungkup, kepala mulai angkat, kedua telapak tangan ditarik menapak samping dada */
      const g1 = gAt(p0x, p0z);
      P1.pelvis.set(lerp(p0x, this.standX, 0.15), g1 + 0.14, lerp(p0z, this.standZ, 0.15));
      _eul.set(1.36, 0, 0, 'YXZ'); // hampir mendatar telungkup (~78°), dada sedikit terangkat
      P1.torsoQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      _eul.set(0.65, 0, 0, 'YXZ'); // kepala mulai melihat ke depan-bawah
      P1.headQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      rebuildDerivedJoints(P1);

      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        const hx = handAnchorX + _left.x * side * 0.21;
        const hz = handAnchorZ + _left.z * side * 0.21;
        _target.set(hx, gAt(hx, hz) + DIM.handR, hz);
        // Siku menekuk tajam ke belakang-atas seperti awalan push-up!
        _pole.copy(_up).multiplyScalar(0.75).addScaledVector(_fwd, -0.55).addScaledVector(_left, side * 0.35).normalize();
        solveTwoBone(P1.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, P1.elbow[i], P1.hand[i]);

        const ax = P1.pelvis.x + _left.x * side * (DIM.hipHalf * 1.15) - _fwd.x * (i === 0 ? 0.52 : 0.72);
        const az = P1.pelvis.z + _left.z * side * (DIM.hipHalf * 1.15) - _fwd.z * (i === 0 ? 0.52 : 0.72);
        _target.set(ax, gAt(ax, az) + DIM.ankleH, az);
        _pole.copy(_up).multiplyScalar(-0.2).addScaledVector(_left, side * 0.35).addScaledVector(_fwd, 0.5).normalize();
        solveTwoBone(P1.hip[i], _target, DIM.thigh, DIM.shin, _pole, P1.knee[i], P1.ankle[i]);
        P1.toe[i].copy(P1.ankle[i]).addScaledVector(_fwd, -DIM.footLen * 0.7).addScaledVector(_up, -0.02);
      }
      rebuildDerivedJoints(P1);

      /* P2 (u = 0.56): Tangan TERKUNCI di titik yang sama mendorong lurus dada naik, panggul naik, kaki kanan melangkah masuk ke bawah dada! */
      const px2 = lerp(p0x, this.standX, 0.62);
      const pz2 = lerp(p0z, this.standZ, 0.62);
      const g2 = gAt(px2, pz2);
      P2.pelvis.set(px2, g2 + 0.44, pz2);
      _eul.set(0.92, 0, -0.06, 'YXZ'); // dada terangkat ~53°
      P2.torsoQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      _eul.set(0.38, 0, 0, 'YXZ');
      P2.headQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      rebuildDerivedJoints(P2);

      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        const hx = handAnchorX + _left.x * side * 0.21;
        const hz = handAnchorZ + _left.z * side * 0.21;
        _target.set(hx, gAt(hx, hz) + DIM.handR, hz);
        _pole.copy(_fwd).negate().addScaledVector(_left, side * 0.45).normalize();
        solveTwoBone(P2.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, P2.elbow[i], P2.hand[i]);

        // Kaki kanan (i=1) sudah menapak maju di bawah dada; kaki kiri (i=0) menumpu di belakang
        const stepZ = i === 1 ? 0.14 : -0.32;
        const ax = this.standX + _left.x * side * DIM.hipHalf + _fwd.x * stepZ;
        const az = this.standZ + _left.z * side * DIM.hipHalf + _fwd.z * stepZ;
        _target.set(ax, gAt(ax, az) + DIM.ankleH, az);
        _pole.copy(_fwd).addScaledVector(_up, 0.3).normalize();
        solveTwoBone(P2.hip[i], _target, DIM.thigh, DIM.shin, _pole, P2.knee[i], P2.ankle[i]);
        P2.toe[i].copy(P2.ankle[i]).addScaledVector(_fwd, DIM.footLen);
      }
      rebuildDerivedJoints(P2);
    } else if (this.orientation === 'supine') {
      const handBackX = p0x - _fwd.x * 0.22;
      const handBackZ = p0z - _fwd.z * 0.22;

      /* P1 (u = 0.27): Topang siku/tangan di belakang panggul, panggul tetap di belakang sehingga lutut membentuk tenda lega (bebas dempet!) */
      const g1 = gAt(p0x, p0z);
      P1.pelvis.set(lerp(p0x, this.standX, 0.08), g1 + 0.13, lerp(p0z, this.standZ, 0.08));
      _eul.set(-0.78, 0, 0, 'YXZ'); // bersandar ~45° di atas tumpuan tangan belakang
      P1.torsoQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      _eul.set(-0.12, 0, 0, 'YXZ'); // dagu menekuk memandang ke arah lutut
      P1.headQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      rebuildDerivedJoints(P1);

      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        const hx = handBackX + _left.x * side * 0.24;
        const hz = handBackZ + _left.z * side * 0.24;
        _target.set(hx, gAt(hx, hz) + DIM.handR, hz);
        _pole.copy(_fwd).negate().addScaledVector(_left, side * 0.45).normalize();
        solveTwoBone(P1.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, P1.elbow[i], P1.hand[i]);

        // Telapak kaki ditarik menapak ~0.52m di depan panggul → sudut lutut terbuka alami ~85°
        const ax = this.standX + _fwd.x * 0.08 + _left.x * side * (DIM.hipHalf * 1.15);
        const az = this.standZ + _fwd.z * 0.08 + _left.z * side * (DIM.hipHalf * 1.15);
        _target.set(ax, gAt(ax, az) + DIM.ankleH, az);
        _pole.copy(_up).multiplyScalar(0.88).addScaledVector(_fwd, 0.35).normalize();
        solveTwoBone(P1.hip[i], _target, DIM.thigh, DIM.shin, _pole, P1.knee[i], P1.ankle[i]);
        P1.toe[i].copy(P1.ankle[i]).addScaledVector(_fwd, DIM.footLen);
      }
      rebuildDerivedJoints(P1);

      /* P2 (u = 0.56): Duduk tegak-condong maju (+18°) sambil tangan kanan mendorong lantai di samping pinggul & panggul mulai terangkat */
      const px2 = lerp(p0x, this.standX, 0.48);
      const pz2 = lerp(p0z, this.standZ, 0.48);
      const g2 = gAt(px2, pz2);
      P2.pelvis.set(px2, g2 + 0.26, pz2);
      _eul.set(0.32, 0.08, -0.08, 'YXZ'); // dada tegak-maju alami tanpa menabrak tulang kering!
      P2.torsoQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      _eul.set(0.14, 0, 0, 'YXZ');
      P2.headQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      rebuildDerivedJoints(P2);

      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        if (i === 1) {
          const hx = px2 - _left.x * 0.24 - _fwd.x * 0.04;
          const hz = pz2 - _left.z * 0.24 - _fwd.z * 0.04;
          _target.set(hx, gAt(hx, hz) + DIM.handR, hz);
          _pole.copy(_fwd).negate().addScaledVector(_left, -0.5).normalize();
          solveTwoBone(P2.shoulder[1], _target, DIM.upperArm, DIM.foreArm, _pole, P2.elbow[1], P2.hand[1]);
        } else {
          _target.copy(P2.shoulder[0]).addScaledVector(_fwd, 0.32).addScaledVector(_left, 0.1).addScaledVector(_up, -0.26);
          _pole.copy(_left).addScaledVector(_fwd, -0.45).normalize();
          solveTwoBone(P2.shoulder[0], _target, DIM.upperArm, DIM.foreArm, _pole, P2.elbow[0], P2.hand[0]);
        }

        const stepZ = i === 0 ? 0.08 : -0.02;
        const ax = this.standX + _left.x * side * (DIM.hipHalf * 1.15) + _fwd.x * stepZ;
        const az = this.standZ + _left.z * side * (DIM.hipHalf * 1.15) + _fwd.z * stepZ;
        _target.set(ax, gAt(ax, az) + DIM.ankleH, az);
        _pole.copy(_up).multiplyScalar(0.55).addScaledVector(_fwd, 0.75).normalize();
        solveTwoBone(P2.hip[i], _target, DIM.thigh, DIM.shin, _pole, P2.knee[i], P2.ankle[i]);
        P2.toe[i].copy(P2.ankle[i]).addScaledVector(_fwd, DIM.footLen);
      }
      rebuildDerivedJoints(P2);
    } else {
      /* Orientasi Miring (`side`) */
      const g1 = gAt(p0x, p0z);
      P1.pelvis.set(lerp(p0x, this.standX, 0.22), g1 + 0.16, lerp(p0z, this.standZ, 0.22));
      _eul.set(0.88, 0, -sideSign * 0.68, 'YXZ');
      P1.torsoQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      _eul.set(0.32, 0, -sideSign * 0.2, 'YXZ');
      P1.headQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      rebuildDerivedJoints(P1);

      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        const hx = P1.pelvis.x + _left.x * (side * 0.16 - sideSign * 0.1) + _fwd.x * 0.26;
        const hz = P1.pelvis.z + _left.z * (side * 0.16 - sideSign * 0.1) + _fwd.z * 0.26;
        _target.set(hx, gAt(hx, hz) + DIM.handR, hz);
        _pole.copy(_up).multiplyScalar(0.5).addScaledVector(_left, side * 0.5).addScaledVector(_fwd, -0.5).normalize();
        solveTwoBone(P1.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, P1.elbow[i], P1.hand[i]);

        const stepZ = side === sideSign ? 0.04 : -0.44;
        const ax = P1.pelvis.x + _left.x * side * DIM.hipHalf + _fwd.x * stepZ;
        const az = P1.pelvis.z + _left.z * side * DIM.hipHalf + _fwd.z * stepZ;
        _target.set(ax, gAt(ax, az) + DIM.ankleH, az);
        _pole.copy(_fwd).addScaledVector(_up, 0.4).normalize();
        solveTwoBone(P1.hip[i], _target, DIM.thigh, DIM.shin, _pole, P1.knee[i], P1.ankle[i]);
        P1.toe[i].copy(P1.ankle[i]).addScaledVector(_fwd, DIM.footLen);
      }
      rebuildDerivedJoints(P1);

      const px2 = lerp(p0x, this.standX, 0.65);
      const pz2 = lerp(p0z, this.standZ, 0.65);
      const g2 = gAt(px2, pz2);
      P2.pelvis.set(px2, g2 + 0.44, pz2);
      _eul.set(0.76, 0, -sideSign * 0.24, 'YXZ');
      P2.torsoQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      _eul.set(0.28, 0, 0, 'YXZ');
      P2.headQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      rebuildDerivedJoints(P2);

      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        const hx = P1.pelvis.x + _left.x * (side * 0.16 - sideSign * 0.1) + _fwd.x * 0.26;
        const hz = P1.pelvis.z + _left.z * (side * 0.16 - sideSign * 0.1) + _fwd.z * 0.26;
        _target.set(hx, gAt(hx, hz) + DIM.handR, hz);
        _pole.copy(_fwd).negate().addScaledVector(_left, side * 0.45).normalize();
        solveTwoBone(P2.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, P2.elbow[i], P2.hand[i]);

        const stepZ = side === sideSign ? 0.12 : -0.22;
        const ax = this.standX + _left.x * side * DIM.hipHalf + _fwd.x * stepZ;
        const az = this.standZ + _left.z * side * DIM.hipHalf + _fwd.z * stepZ;
        _target.set(ax, gAt(ax, az) + DIM.ankleH, az);
        _pole.copy(_fwd).addScaledVector(_up, 0.3).normalize();
        solveTwoBone(P2.hip[i], _target, DIM.thigh, DIM.shin, _pole, P2.knee[i], P2.ankle[i]);
        P2.toe[i].copy(P2.ankle[i]).addScaledVector(_fwd, DIM.footLen);
      }
      rebuildDerivedJoints(P2);
    }

    /* P3 (u = 0.80): Jongkok Seimbang (CoM di atas kaki, dada condong maju +34°, tangan bertumpu di lutut/paha mendorong naik) */
    P3.pelvis.set(this.standX, this.standGroundY + IDLE_HIP_H - 0.26, this.standZ);
    _eul.set(0.56, 0, 0, 'YXZ'); // condong maju ~32° agar titik berat tepat di atas kedua telapak kaki!
    P3.torsoQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    _eul.set(0.16, 0, 0, 'YXZ');
    P3.headQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    rebuildDerivedJoints(P3);

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const stepZ = i === 1 ? 0.07 : -0.05;
      const ax = this.standX + _left.x * side * DIM.hipHalf + _fwd.x * stepZ;
      const az = this.standZ + _left.z * side * DIM.hipHalf + _fwd.z * stepZ;
      _target.set(ax, gAt(ax, az) + DIM.ankleH, az);
      _pole.copy(_fwd).addScaledVector(_left, side * 0.06).normalize();
      solveTwoBone(P3.hip[i], _target, DIM.thigh, DIM.shin, _pole, P3.knee[i], P3.ankle[i]);
      P3.toe[i].copy(P3.ankle[i]).addScaledVector(_fwd, DIM.footLen);

      // Tangan bertumpu di atas lutut/paha depan untuk mendorong badan berdiri tegak!
      _target.copy(P3.knee[i]).addScaledVector(_up, 0.06).addScaledVector(_left, side * 0.03);
      _pole.copy(_left).multiplyScalar(side * 0.55).addScaledVector(_fwd, -0.55).normalize();
      solveTwoBone(P3.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, P3.elbow[i], P3.hand[i]);
    }
    rebuildDerivedJoints(P3);
  }

  step(dt: number, liveStandPose: WorldPose, out: WorldPose): boolean {
    this.elapsed += dt;
    const u = clamp(this.elapsed / this.duration, 0, 1);

    if (u < 0.27) {
      const k = smoothstep(0, 0.27, u);
      blendWorldPoses(this.startPose, this.pose1, k, out);
    } else if (u < 0.57) {
      const k = smoothstep(0.27, 0.57, u);
      blendWorldPoses(this.pose1, this.pose2, k, out);
    } else if (u < 0.81) {
      const k = smoothstep(0.57, 0.81, u);
      blendWorldPoses(this.pose2, this.pose3, k, out);
    } else {
      const k = smoothstep(0.81, 1.0, u);
      blendWorldPoses(this.pose3, liveStandPose, k, out);
    }

    return u >= 1.0;
  }
}
