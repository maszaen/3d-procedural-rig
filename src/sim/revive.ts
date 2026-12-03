/**
 * revive.ts — Sistem Motion-Matching Ragdoll Resurrection 108 Variasi Berbasis Skor Kemiripan Pose & Anti-Tembus 100%!
 *
 * Cara kerja:
 *  1. Saat ragdoll berhenti, `extractRagdollFeatures()` mengekstrak fitur 3D tubuh (orientasi dada, posisi kedua tangan,
 *     posisi kedua kaki, dan tekukan lutut) dalam ruang lokal tulang belakang.
 *  2. `selectBestReviveVariant()` menilai SKOR KEMIRIPAN (`0..100`) terhadap seluruh **108 variasi** di `reviveLibrary.ts`
 *     lalu memilih variasi yang paling dekat & organik dengan posisi jatuhnya!
 *  3. Setiap keluarga variasi dieksekusi dengan Two-Bone IK kontinu (telapak tangan & kaki terkunci solid di tanah)
 *     + penjaga anti-tembus lantai/dada + jaminan engsel lutut anatomis (0% lutut belalang & 0.0mm tembus tanah!).
 */
import * as THREE from 'three';
import { DIM, IDLE_HIP_H } from './dims';
import type { Terrain } from './terrain';
import { clamp, lerp, solveTwoBone, wrapAngle } from './mathx';
import type { RestOrientation } from './ragdoll';
import {
  extractRagdollFeatures,
  REVIVE_VARIANTS,
  selectBestReviveVariant,
  type ReviveVariant,
} from './reviveLibrary';
import {
  blendWorldPoses,
  copyWorldPose,
  createWorldPose,
  rebuildDerivedJoints,
  type WorldPose,
} from './worldPose';

const _eul = new THREE.Euler();
const _qYaw = new THREE.Quaternion();
const _qPitch = new THREE.Quaternion();
const _qSpin = new THREE.Quaternion();
const _qLocal = new THREE.Quaternion();
const _pole = new THREE.Vector3();
const _target = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _left = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3(1, 0, 0);
const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _tmpC = new THREE.Vector3();
const _footDir = new THREE.Vector3();
const _spineDir = new THREE.Vector3();
const _localUp = new THREE.Vector3();
const _localFwd = new THREE.Vector3();

function smootherstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

const TORSO_SIDE_R = DIM.torsoR * DIM.torsoWidth * 1.04;
const TORSO_BACK_R = DIM.torsoR * DIM.torsoDepth * 1.12;
const PELVIS_CAP_Y = DIM.torsoR * 0.96;
const CHEST_CAP_Y = DIM.torsoR * 0.65;
const HEAD_CLEAR_R = DIM.headR * 1.04;

export class ReviveController {
  startPose = createWorldPose();
  private procPose = createWorldPose();
  private terrainRef: Terrain | null = null;

  orientation: RestOrientation = 'supine';
  /** Variasi aktif terpilih dari 108 variasi Motion-Matching */
  activeVariant: ReviveVariant = REVIVE_VARIANTS[0];
  lastSelectedVariantName = REVIVE_VARIANTS[0].name;
  lastMatchScore = 100;
  readonly totalVariants = REVIVE_VARIANTS.length;
  private recentVariantIds: number[] = [];

  private startSpinRad = 0;
  private rollFrac = 0;
  private useCobraMode = false;

  standX = 0;
  standZ = 0;
  standGroundY = 0;
  standHeading = 0;
  private baseHeading = 0;
  duration = 1.65;
  elapsed = 0;

  private startPelvisX = 0;
  private startPelvisZ = 0;
  private rolledPelvisX = 0;
  private rolledPelvisZ = 0;

  private handAnchorL = new THREE.Vector3();
  private handAnchorR = new THREE.Vector3();
  private footExtL = new THREE.Vector3();
  private footExtR = new THREE.Vector3();
  private footTuckL = new THREE.Vector3();
  private footTuckR = new THREE.Vector3();
  private footStandL = new THREE.Vector3();
  private footStandR = new THREE.Vector3();

  begin(
    restPose: WorldPose,
    orientation: RestOrientation,
    heading: number,
    _sideSign: 1 | -1,
    terrain: Terrain,
    duration: number
  ) {
    copyWorldPose(this.startPose, restPose);
    this.terrainRef = terrain;
    this.orientation = orientation;
    this.elapsed = 0;

    this.startPelvisX = restPose.pelvis.x;
    this.startPelvisZ = restPose.pelvis.z;

    // 1) Ekstrak fitur pose ragdoll & lakukan Motion-Matching Skor terhadap 108 variasi!
    const { heading: feetHeading, features } = extractRagdollFeatures(restPose, heading);
    const matched = selectBestReviveVariant(features, this.recentVariantIds);
    this.activeVariant = matched.variant;
    this.lastSelectedVariantName = matched.variant.name;
    this.lastMatchScore = matched.score;
    this.recentVariantIds.unshift(matched.variant.id);
    if (this.recentVariantIds.length > 8) this.recentVariantIds.pop();

    const v = this.activeVariant;
    this.useCobraMode =
      v.family === 'prone_cobra_step_right' || v.family === 'prone_cobra_step_left';

    // Untuk mode Cobra push-up menghadap arah kepala (-feetHeading = arah kepala saat telungkup!),
    // sedangkan mode Supine & Roll-to-Supine menghadap arah kaki (+feetHeading)!
    this.baseHeading = this.useCobraMode ? wrapAngle(feetHeading + Math.PI) : feetHeading;
    this.standHeading = wrapAngle(this.baseHeading + v.exitYawOffset);

    const sn = Math.sin(this.baseHeading);
    const cs = Math.cos(this.baseHeading);
    _fwd.set(sn, 0, cs);
    _left.set(cs, 0, -sn);

    let spin = features.spinRad;
    if (Math.abs(spin) < 0.30) {
      spin = 0;
    } else if (Math.abs(spin) > 2.90 && v.rollDir !== 0) {
      spin = v.rollDir * Math.PI;
    }
    this.startSpinRad = spin;

    const absSpinFrac = Math.abs(spin) / Math.PI;
    this.rollFrac = !this.useCobraMode && absSpinFrac > 0.12 ? lerp(0.20, 0.38, absSpinFrac) : 0;
    this.duration = clamp(Math.max(1.38, duration) * v.durScale + this.rollFrac * 0.65, 1.35, 2.45);

    const rollSign = spin >= 0 ? 1 : -1;
    const rollLatShift = this.rollFrac > 0.01 ? -rollSign * 0.14 * absSpinFrac : 0;
    let rx = this.startPelvisX + _left.x * rollLatShift;
    let rz = this.startPelvisZ + _left.z * rollLatShift;
    if (terrain.solids.length > 0) {
      const colR = terrain.collideCircle(rx, rz, 0.40, undefined, restPose.groundY);
      rx = colR.x;
      rz = colR.z;
    }
    {
      const ecolR = terrain.collideElevatedBoxes(rx, rz, 0.40, restPose.groundY, 0.55);
      rx = ecolR.x;
      rz = ecolR.z;
    }
    this.rolledPelvisX = rx;
    this.rolledPelvisZ = rz;

    const standFwdOff = this.useCobraMode ? 0.16 : 0.34;
    let sx = rx + _fwd.x * standFwdOff;
    let sz = rz + _fwd.z * standFwdOff;
    if (terrain.solids.length > 0) {
      const col = terrain.collideCircle(sx, sz, 0.40, undefined, restPose.groundY);
      sx = col.x;
      sz = col.z;
    }
    {
      const ecol = terrain.collideElevatedBoxes(sx, sz, 0.40, restPose.groundY, 0.55);
      sx = ecol.x;
      sz = ecol.z;
    }
    this.standX = sx;
    this.standZ = sz;
    this.standGroundY = terrain.heightAt(sx, sz, Math.max(0, restPose.pelvis.y - 0.35));

    const gAt = (x: number, z: number) => terrain.heightAt(x, z, this.standGroundY);
    const sp = v.stanceSpread;
    const leadSign = v.leadLeg === 0 ? 1 : -1;

    // 2) Titik berdiri akhir (sejajar dengan sedikit stagger alami sesuai `leadLeg` & `stanceSpread`)
    const stSn = Math.sin(this.standHeading);
    const stCs = Math.cos(this.standHeading);
    const stLeftX = stCs;
    const stLeftZ = -stSn;
    this.footStandL.set(
      sx + stLeftX * DIM.hipHalf * sp,
      gAt(sx + stLeftX * DIM.hipHalf * sp, sz + stLeftZ * DIM.hipHalf * sp) + DIM.ankleH,
      sz + stLeftZ * DIM.hipHalf * sp
    );
    this.footStandR.set(
      sx - stLeftX * DIM.hipHalf * sp,
      gAt(sx - stLeftX * DIM.hipHalf * sp, sz - stLeftZ * DIM.hipHalf * sp) + DIM.ankleH,
      sz - stLeftZ * DIM.hipHalf * sp
    );

    if (this.useCobraMode) {
      // Mode Prone Cobra: kaki lurus ke BELAKANG (`-_fwd * 0.86m`), tangan lebar di samping dada (`+_fwd * 0.28m`)!
      const extLx = rx + _left.x * (DIM.hipHalf * 1.45) - _fwd.x * 0.86;
      const extLz = rz + _left.z * (DIM.hipHalf * 1.45) - _fwd.z * 0.86;
      const extRx = rx - _left.x * (DIM.hipHalf * 1.45) - _fwd.x * 0.85;
      const extRz = rz - _left.z * (DIM.hipHalf * 1.45) - _fwd.z * 0.85;
      this.footExtL.set(extLx, gAt(extLx, extLz) + DIM.ankleH, extLz);
      this.footExtR.set(extRx, gAt(extRx, extRz) + DIM.ankleH, extRz);

      // Langkah lunge lebar ke samping luar (bebas tembus & bebas lutut belalang karena panggul sudah tinggi!)
      const lLx = sx + _left.x * (DIM.hipHalf * 1.65) + _fwd.x * (v.leadLeg === 0 ? 0.16 : -0.22);
      const lLz = sz + _left.z * (DIM.hipHalf * 1.65) + _fwd.z * (v.leadLeg === 0 ? 0.16 : -0.22);
      const lRx = sx - _left.x * (DIM.hipHalf * 1.65) + _fwd.x * (v.leadLeg === 1 ? 0.16 : -0.22);
      const lRz = sz - _left.z * (DIM.hipHalf * 1.65) + _fwd.z * (v.leadLeg === 1 ? 0.16 : -0.22);
      this.footTuckL.set(lLx, gAt(lLx, lLz) + DIM.ankleH, lLz);
      this.footTuckR.set(lRx, gAt(lRx, lRz) + DIM.ankleH, lRz);

      const hxBase = lerp(rx, sx, 0.35) + _fwd.x * 0.30;
      const hzBase = lerp(rz, sz, 0.35) + _fwd.z * 0.30;
      this.handAnchorL.set(hxBase + _left.x * 0.28, gAt(hxBase + _left.x * 0.28, hzBase + _left.z * 0.28) + DIM.handR, hzBase + _left.z * 0.28);
      this.handAnchorR.set(hxBase - _left.x * 0.28, gAt(hxBase - _left.x * 0.28, hzBase - _left.z * 0.28) + DIM.handR, hzBase - _left.z * 0.28);
    } else {
      // Mode Supine & Balik Badan ke Supine: kaki lurus sepanjang `+_fwd * 0.87m`, lalu tarik lutut naik ke atas!
      const extLx = rx + _left.x * (DIM.hipHalf * 1.45) + _fwd.x * 0.87;
      const extLz = rz + _left.z * (DIM.hipHalf * 1.45) + _fwd.z * 0.87;
      const extRx = rx - _left.x * (DIM.hipHalf * 1.45) + _fwd.x * 0.86;
      const extRz = rz - _left.z * (DIM.hipHalf * 1.45) + _fwd.z * 0.86;
      this.footExtL.set(extLx, gAt(extLx, extLz) + DIM.ankleH, extLz);
      this.footExtR.set(extRx, gAt(extRx, extRz) + DIM.ankleH, extRz);

      const tuckLx = sx + _left.x * (DIM.hipHalf * 1.25 * sp) + _fwd.x * (0.08 + leadSign * 0.05);
      const tuckLz = sz + _left.z * (DIM.hipHalf * 1.25 * sp) + _fwd.z * (0.08 + leadSign * 0.05);
      const tuckRx = sx - _left.x * (DIM.hipHalf * 1.25 * sp) + _fwd.x * (0.08 - leadSign * 0.05);
      const tuckRz = sz - _left.z * (DIM.hipHalf * 1.25 * sp) + _fwd.z * (0.08 - leadSign * 0.05);
      this.footTuckL.set(tuckLx, gAt(tuckLx, tuckLz) + DIM.ankleH, tuckLz);
      this.footTuckR.set(tuckRx, gAt(tuckRx, tuckRz) + DIM.ankleH, tuckRz);

      const hrX = lerp(rx, sx, 0.22) - _left.x * (0.28 * sp) - _fwd.x * 0.14;
      const hrZ = lerp(rz, sz, 0.22) - _left.z * (0.28 * sp) - _fwd.z * 0.14;
      const hlX = lerp(rx, sx, 0.22) + _left.x * (0.28 * sp) - _fwd.x * 0.14;
      const hlZ = lerp(rz, sz, 0.22) + _left.z * (0.28 * sp) - _fwd.z * 0.14;
      this.handAnchorR.set(hrX, gAt(hrX, hrZ) + DIM.handR, hrZ);
      this.handAnchorL.set(hlX, gAt(hlX, hlZ) + DIM.handR, hlZ);
    }
  }

  private setAnatomicalFootToe(legIdx: 0 | 1, fwdHint: THREE.Vector3, groundY: number, out: WorldPose) {
    _footDir.copy(fwdHint);
    if (_footDir.lengthSq() < 1e-6) _footDir.copy(_fwd);
    else _footDir.normalize();

    out.toe[legIdx].copy(out.ankle[legIdx]).addScaledVector(_footDir, DIM.footLen);
    const minToeY = groundY + 0.032;
    if (out.toe[legIdx].y < minToeY) {
      out.toe[legIdx].y = minToeY;
      _footDir.subVectors(out.toe[legIdx], out.ankle[legIdx]);
      if (_footDir.lengthSq() > 1e-6) {
        _footDir.normalize();
        out.toe[legIdx].copy(out.ankle[legIdx]).addScaledVector(_footDir, DIM.footLen);
      }
    }
  }

  private pushOutsideOwnTorso(pt: THREE.Vector3, out: WorldPose, pad: number, sideHint: number) {
    _spineDir.subVectors(out.neckBase, out.pelvis);
    const len2 = _spineDir.lengthSq();
    const t = len2 > 1e-6 ? clamp(_tmpA.subVectors(pt, out.pelvis).dot(_spineDir) / len2, 0, 1) : 0.5;
    _tmpB.copy(out.pelvis).addScaledVector(_spineDir, t);
    _tmpC.subVectors(pt, _tmpB);
    const minR = DIM.torsoR * 0.98 + pad;
    const d = _tmpC.length();
    if (d < minR) {
      if (d < 1e-4) {
        pt.copy(_tmpB).addScaledVector(_left, sideHint * minR);
      } else {
        pt.copy(_tmpB).addScaledVector(_tmpC, minR / d);
      }
    }
  }

  /** Penjaga anti-tembus lantai & dada di SETIAP frame + anti lutut belalang + anti tendang kaki ke langit! */
  private enforceGroundAndSelfClearance(out: WorldPose) {
    const terrain = this.terrainRef;
    const gAt = (x: number, z: number) => (terrain ? terrain.heightAt(x, z, this.standGroundY) : this.standGroundY);

    rebuildDerivedJoints(out);
    _localUp.set(0, 1, 0).applyQuaternion(out.torsoQ);
    _localFwd.set(0, 0, 1).applyQuaternion(out.torsoQ);
    const localLeftY = _localUp.z * _localFwd.x - _localUp.x * _localFwd.z;

    const extPelvis = Math.hypot(TORSO_SIDE_R * localLeftY, PELVIS_CAP_Y * _localUp.y, TORSO_BACK_R * _localFwd.y);
    const extChest = Math.hypot(TORSO_SIDE_R * localLeftY, CHEST_CAP_Y * _localUp.y, TORSO_BACK_R * _localFwd.y);

    const gPel = gAt(out.pelvis.x, out.pelvis.z);
    const gNeck = gAt(out.neckBase.x, out.neckBase.z);
    const gHead = gAt(out.headC.x, out.headC.z);
    const gShL = gAt(out.shoulder[0].x, out.shoulder[0].z);
    const gShR = gAt(out.shoulder[1].x, out.shoulder[1].z);

    let liftY = 0;
    liftY = Math.max(liftY, gPel + extPelvis + 0.008 - out.pelvis.y);
    liftY = Math.max(liftY, gNeck + extChest + 0.008 - out.neckBase.y);
    liftY = Math.max(liftY, gHead + HEAD_CLEAR_R + 0.008 - out.headC.y);
    liftY = Math.max(liftY, gShL + 0.095 - out.shoulder[0].y);
    liftY = Math.max(liftY, gShR + 0.095 - out.shoulder[1].y);
    if (liftY > 0) {
      out.pelvis.y += liftY;
      rebuildDerivedJoints(out);
    }

    const canLiftKneeUp = _localFwd.y > 0.15;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const gAnk = gAt(out.ankle[i].x, out.ankle[i].z);
      let needResolveLeg = false;
      if (out.ankle[i].y < gAnk + DIM.ankleH) {
        out.ankle[i].y = gAnk + DIM.ankleH;
        needResolveLeg = true;
      }
      const gKnee = gAt(out.knee[i].x, out.knee[i].z);
      if (out.knee[i].y < gKnee + 0.052) {
        needResolveLeg = true;
      }
      if (needResolveLeg) {
        _tmpA.addVectors(out.hip[i], out.ankle[i]).multiplyScalar(0.5);
        _pole.subVectors(out.knee[i], _tmpA);
        if (_pole.lengthSq() < 1e-5) {
          _pole.copy(_localFwd).addScaledVector(_left, side * 0.18).normalize();
        } else {
          _pole.normalize();
        }
        if (out.knee[i].y < gKnee + 0.052) {
          if (canLiftKneeUp) {
            _pole.y = Math.max(_pole.y, 0.78);
            _pole.normalize();
          } else {
            // Luruskan datar di bidang tanah (dy=0 -> 0% tendang ke langit & 0% lutut belalang!)
            _tmpB.set(out.ankle[i].x - out.hip[i].x, 0, out.ankle[i].z - out.hip[i].z);
            const hd = _tmpB.length();
            if (hd > 1e-4 && hd < 0.875) {
              _tmpB.multiplyScalar(0.875 / hd);
              out.ankle[i].x = out.hip[i].x + _tmpB.x;
              out.ankle[i].z = out.hip[i].z + _tmpB.z;
              out.ankle[i].y = Math.max(out.ankle[i].y, gAt(out.ankle[i].x, out.ankle[i].z) + DIM.ankleH);
            }
            _pole.set(_localFwd.x * 0.35 + _left.x * side * 0.90, Math.max(0.14, _localFwd.y), _localFwd.z * 0.35 + _left.z * side * 0.90).normalize();
          }
        }
        solveTwoBone(out.hip[i], out.ankle[i], DIM.thigh, DIM.shin, _pole, out.knee[i], out.ankle[i]);
        if (out.knee[i].y < gKnee + 0.048) {
          _tmpB.set(out.ankle[i].x - out.hip[i].x, 0, out.ankle[i].z - out.hip[i].z);
          const hd = _tmpB.length();
          if (hd > 1e-4) {
            _tmpB.multiplyScalar(0.885 / hd);
            out.ankle[i].set(out.hip[i].x + _tmpB.x, gAt(out.hip[i].x + _tmpB.x, out.hip[i].z + _tmpB.z) + DIM.ankleH, out.hip[i].z + _tmpB.z);
          }
          _pole.set(_left.x * side * 0.95, 0.28, _left.z * side * 0.95).normalize();
          solveTwoBone(out.hip[i], out.ankle[i], DIM.thigh, DIM.shin, _pole, out.knee[i], out.ankle[i]);
        }
      }

      const gToe = gAt(out.toe[i].x, out.toe[i].z);
      if (out.toe[i].y < gToe + 0.032) {
        out.toe[i].y = gToe + 0.032;
        _footDir.subVectors(out.toe[i], out.ankle[i]);
        if (_footDir.lengthSq() > 1e-6) {
          _footDir.normalize();
          out.toe[i].copy(out.ankle[i]).addScaledVector(_footDir, DIM.footLen);
        }
      }
    }

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      this.pushOutsideOwnTorso(out.hand[i], out, DIM.handR + 0.018, side);
      const gHand = gAt(out.hand[i].x, out.hand[i].z);
      if (out.hand[i].y < gHand + DIM.handR) {
        out.hand[i].y = gHand + DIM.handR;
      }

      this.pushOutsideOwnTorso(out.elbow[i], out, DIM.limbR + 0.022, side);
      const gElb = gAt(out.elbow[i].x, out.elbow[i].z);
      _tmpA.addVectors(out.shoulder[i], out.hand[i]).multiplyScalar(0.5);
      _pole.subVectors(out.elbow[i], _tmpA);
      if (_pole.lengthSq() < 1e-5) {
        _pole.copy(_left).multiplyScalar(side * 0.7).addScaledVector(_fwd, -0.4).addScaledVector(_up, 0.4).normalize();
      } else {
        _pole.normalize();
      }
      if (out.elbow[i].y < gElb + 0.048) {
        _pole.y = Math.max(_pole.y, 0.72);
        _pole.normalize();
      }
      solveTwoBone(out.shoulder[i], out.hand[i], DIM.upperArm, DIM.foreArm, _pole, out.elbow[i], out.hand[i]);
      if (out.elbow[i].y < gElb + 0.044) {
        out.hand[i].y += (gElb + 0.048 - out.elbow[i].y) * 0.85;
        _pole.set(_left.x * side * 0.40 - _fwd.x * 0.25, 0.92, _left.z * side * 0.40 - _fwd.z * 0.25).normalize();
        solveTwoBone(out.shoulder[i], out.hand[i], DIM.upperArm, DIM.foreArm, _pole, out.elbow[i], out.hand[i]);
      }
    }

    rebuildDerivedJoints(out);
  }

  private evaluateProcedural(u: number, liveStandPose: WorldPose, out: WorldPose) {
    const terrain = this.terrainRef;
    const gAt = (x: number, z: number) => (terrain ? terrain.heightAt(x, z, this.standGroundY) : this.standGroundY);
    const v = this.activeVariant;

    const yawNow = wrapAngle(this.baseHeading + v.exitYawOffset * smootherstep(0.65, 1.0, u));
    const sn = Math.sin(yawNow);
    const cs = Math.cos(yawNow);
    _fwd.set(sn, 0, cs);
    _left.set(cs, 0, -sn);
    _qYaw.setFromAxisAngle(_up, yawNow);

    out.groundY = this.standGroundY;

    /* ── JALUR 1: COBRA PUSH-UP -> WIDE HIGH-HIP LUNGE (Variasi 73..90 untuk jatuh tengkurap tangan dekat dada!) ── */
    if (this.useCobraMode) {
      const sLift = smootherstep(0.0, 0.42, u); // Dorong panggul TINGGI dulu (0.15 -> 0.60m) sementara kaki tetap lurus!
      const sStep = smootherstep(0.36, 0.68, u); // Baru langkahkan kaki dominan lebar dari samping!
      const sSquat = smootherstep(0.58, 0.82, u);
      const sStand = smootherstep(0.78, 1.0, u);

      const px = lerp(lerp(this.startPelvisX, this.standX, sStep), this.standX, sSquat);
      const pz = lerp(lerp(this.startPelvisZ, this.standZ, sStep), this.standZ, sSquat);
      const gP = gAt(px, pz);
      const py = gP + lerp(lerp(lerp(0.15, 0.58, sLift), IDLE_HIP_H - 0.24, sSquat), IDLE_HIP_H, sStand);

      const torsoPitch = lerp(lerp(lerp(1.42, 0.72, sLift), 0.46, sSquat), 0.0, sStand);
      const headPitch = lerp(lerp(lerp(0.72, 0.20, sLift), 0.12, sSquat), 0.0, sStand);

      out.pelvis.set(px, py, pz);
      _eul.set(torsoPitch, 0, (v.leadLeg === 0 ? 1 : -1) * Math.sin(sStep * Math.PI) * 0.10, 'YXZ');
      out.torsoQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      _eul.set(headPitch, 0, 0, 'YXZ');
      out.headQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      rebuildDerivedJoints(out);

      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        const isLead = i === v.leadLeg;
        const fExt = i === 0 ? this.footExtL : this.footExtR;
        const fTuck = i === 0 ? this.footTuckL : this.footTuckR;
        const fStand = i === 0 ? this.footStandL : this.footStandR;
        const st1 = isLead ? smootherstep(0.36, 0.64, u) : smootherstep(0.52, 0.76, u);
        const st2 = smootherstep(0.68, 0.88, u);
        _target.lerpVectors(fExt, fTuck, st1).lerp(fStand, st2);
        // Ayunan kaki melangkah LEBAR ke samping luar agar lutut tidak pernah menabrak dada atau berbalik!
        const stepBell = Math.sin(st1 * Math.PI);
        _target.x += _left.x * side * 0.18 * stepBell;
        _target.z += _left.z * side * 0.18 * stepBell;
        _target.y = gAt(_target.x, _target.z) + DIM.ankleH + stepBell * 0.12;
        _pole
          .copy(_fwd)
          .multiplyScalar(lerp(0.25, 0.90, st1))
          .addScaledVector(_left, side * lerp(0.92, 0.18, st2))
          .addScaledVector(_up, lerp(0.08, 0.24, st1))
          .normalize();
        solveTwoBone(out.hip[i], _target, DIM.thigh, DIM.shin, _pole, out.knee[i], out.ankle[i]);
        this.setAnatomicalFootToe(i as 0 | 1, _fwd, gAt(out.ankle[i].x, out.ankle[i].z), out);
      }

      const sRelH = smootherstep(0.54, 0.80, u);
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        const anchor = i === 0 ? this.handAnchorL : this.handAnchorR;
        const bracePt = _tmpA.copy(out.knee[i]).addScaledVector(_up, 0.09).addScaledVector(_left, side * 0.08);
        const balPt = _tmpB.copy(out.shoulder[i]).addScaledVector(_left, side * 0.16).addScaledVector(_fwd, 0.20).addScaledVector(_up, -0.34);
        balPt.lerp(bracePt, v.kneeBrace * 0.65);
        _target.lerpVectors(anchor, balPt, sRelH).lerp(liveStandPose.hand[i], sStand);
        _pole.copy(_fwd).multiplyScalar(-0.55).addScaledVector(_left, side * 0.55).addScaledVector(_up, lerp(0.55, -0.45, sRelH)).normalize();
        solveTwoBone(out.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[i], out.hand[i]);
      }
      rebuildDerivedJoints(out);
      return;
    }

    /* ── JALUR 2A: BALIK BADAN (`prone`/`side` -> `supine`) ── */
    if (this.rollFrac > 0.01 && u < this.rollFrac) {
      const uRoll = smootherstep(0.0, this.rollFrac, u);
      const spinRad = lerp(this.startSpinRad, 0, uRoll);
      const rollBell = Math.sin(uRoll * Math.PI);

      const px = lerp(this.startPelvisX, this.rolledPelvisX, uRoll);
      const pz = lerp(this.startPelvisZ, this.rolledPelvisZ, uRoll);
      const gP = gAt(px, pz);
      const py = gP + 0.145 + rollBell * 0.055;

      out.pelvis.set(px, py, pz);
      _qPitch.setFromAxisAngle(_xAxis, -1.43);
      _qSpin.setFromAxisAngle(_up, spinRad);
      out.torsoQ.copy(_qYaw).multiply(_qPitch).multiply(_qSpin);

      const headSpin = lerp(this.startSpinRad, 0, smootherstep(0.0, this.rollFrac * 0.92, u));
      _qPitch.setFromAxisAngle(_xAxis, -1.30 + rollBell * 0.14);
      _qSpin.setFromAxisAngle(_up, headSpin);
      out.headQ.copy(_qYaw).multiply(_qPitch).multiply(_qSpin);
      rebuildDerivedJoints(out);

      _localFwd.set(0, 0, 1).applyQuaternion(out.torsoQ);
      const rollSign = this.startSpinRad >= 0 ? 1 : -1;
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        const isTopRollLeg = side === rollSign;
        const fExt = i === 0 ? this.footExtL : this.footExtR;
        const fTuck = i === 0 ? this.footTuckL : this.footTuckR;
        const preTuck = smootherstep(0.72, 1.0, uRoll) * 0.15;
        _target.lerpVectors(fExt, fTuck, preTuck);
        _target.y = gAt(_target.x, _target.z) + DIM.ankleH + (isTopRollLeg ? rollBell * 0.075 : 0.01);

        _pole
          .set(
            _localFwd.x * 0.78 + _left.x * side * 0.55,
            Math.max(0.06, _localFwd.y * 0.95),
            _localFwd.z * 0.78 + _left.z * side * 0.55
          )
          .normalize();
        solveTwoBone(out.hip[i], _target, DIM.thigh, DIM.shin, _pole, out.knee[i], out.ankle[i]);

        const toeDir = _tmpC.copy(_localFwd).multiplyScalar(0.72).addScaledVector(_fwd, 0.55).normalize();
        this.setAnatomicalFootToe(i as 0 | 1, toeDir, gAt(out.ankle[i].x, out.ankle[i].z), out);
      }

      const prePlant = smootherstep(0.68, 1.0, uRoll);
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        const anchor = i === 0 ? this.handAnchorL : this.handAnchorR;
        const isTopArm = side === rollSign;
        const rollArmPt = _tmpA
          .copy(out.shoulder[i])
          .addScaledVector(_left, side * (isTopArm ? 0.24 : 0.32))
          .addScaledVector(_localFwd, isTopArm ? 0.28 : 0.12)
          .addScaledVector(_fwd, 0.08);
        rollArmPt.y = Math.max(rollArmPt.y, gAt(rollArmPt.x, rollArmPt.z) + DIM.handR + (isTopArm ? rollBell * 0.14 : 0.0));
        _target.lerpVectors(rollArmPt, anchor, prePlant);
        _pole
          .copy(_left)
          .multiplyScalar(side * 0.65)
          .addScaledVector(_up, 0.45 + (isTopArm ? rollBell * 0.35 : 0))
          .addScaledVector(_fwd, -0.35)
          .normalize();
        solveTwoBone(out.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[i], out.hand[i]);
      }

      rebuildDerivedJoints(out);
      return;
    }

    /* ── JALUR 2B: SIT-UP BERBASIS VARIASI (Kanan / Kiri / Ganda / Kip / Groggy Knee-Brace) -> JONGKOK -> BERDIRI ── */
    const uSup = this.rollFrac > 0.01 ? clamp((u - this.rollFrac) / (1 - this.rollFrac), 0, 1) : u;
    const isKip = v.family === 'supine_rock_kip';
    const isDual = v.supportHand === 2;
    const suppSide = v.supportHand === 0 ? 1 : -1; // +1 = kiri menumpu, -1 = kanan menumpu

    const sGather = smootherstep(0.0, isKip ? 0.22 : 0.26, uSup);
    const sSitPush = smootherstep(isKip ? 0.20 : 0.24, isKip ? 0.54 : 0.58, uSup);
    const sSquat = smootherstep(0.54, 0.82, uSup);
    const sStand = smootherstep(0.80, 1.0, uSup);

    const moveFrac = lerp(lerp(lerp(0.0, 0.08, sGather), 0.56, sSitPush), 1.0, sSquat);
    const px = lerp(this.rolledPelvisX, this.standX, moveFrac);
    const pz = lerp(this.rolledPelvisZ, this.standZ, moveFrac);
    const gP = gAt(px, pz);
    const py =
      gP +
      lerp(
        lerp(lerp(lerp(0.145, 0.165, sGather), isKip ? 0.44 : 0.38, sSitPush), IDLE_HIP_H - 0.24, sSquat),
        IDLE_HIP_H,
        sStand
      );

    // Miring pinggul alami ke arah tangan penopang (`suppSide`), atau simetris untuk `dual` & `kip`!
    const asymScale = isDual ? 0.08 : 1.0;
    const hipRoll = Math.sin(smootherstep(0.18, 0.72, uSup) * Math.PI) * (suppSide * 0.34 * asymScale);
    const hipTwist = Math.sin(smootherstep(0.18, 0.72, uSup) * Math.PI) * (-suppSide * 0.24 * asymScale);
    const torsoPitch = lerp(
      lerp(lerp(lerp(-1.43, isKip ? -0.65 : -0.82, sGather), isKip ? 0.54 : 0.34, sSitPush), 0.48, sSquat),
      0.0,
      sStand
    );
    const headPitch = lerp(lerp(lerp(lerp(-1.22, -0.18, sGather), 0.16, sSitPush), 0.12, sSquat), 0.0, sStand);

    out.pelvis.set(px, py, pz);
    _eul.set(torsoPitch, hipTwist, hipRoll, 'YXZ');
    out.torsoQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    _eul.set(headPitch, hipTwist * 0.4, hipRoll * 0.3, 'YXZ');
    out.headQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    rebuildDerivedJoints(out);

    const sPullIn = smootherstep(0.0, 0.28, uSup);
    const sFootShift = smootherstep(0.32, 0.76, uSup);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const fExt = i === 0 ? this.footExtL : this.footExtR;
      const fTuck = i === 0 ? this.footTuckL : this.footTuckR;
      const fStand = i === 0 ? this.footStandL : this.footStandR;
      if (this.rollFrac > 0.01) {
        _target.lerpVectors(fExt, fTuck, lerp(0.15, 1.0, sPullIn)).lerp(fStand, sFootShift);
      } else {
        _target.lerpVectors(fTuck, fStand, sFootShift);
      }
      const isLead = i === v.leadLeg;
      _target.y =
        gAt(_target.x, _target.z) +
        DIM.ankleH +
        Math.sin(sFootShift * Math.PI) * (isLead ? 0.08 : 0.04);

      _pole
        .copy(_fwd)
        .multiplyScalar(lerp(0.38, 0.90, sSquat))
        .addScaledVector(_up, lerp(0.88, 0.22, sSquat))
        .addScaledVector(_left, side * lerp(0.28 * v.stanceSpread, 0.08, sStand))
        .normalize();
      solveTwoBone(out.hip[i], _target, DIM.thigh, DIM.shin, _pole, out.knee[i], out.ankle[i]);
      this.setAnatomicalFootToe(i as 0 | 1, _fwd, gAt(out.ankle[i].x, out.ankle[i].z), out);
    }

    // Lengan sesuai keluarga variasi (`supine_push_right`, `supine_push_left`, `dual_back_push`, `rock_kip`, + `kneeBrace`!)
    const sRelSupp = smootherstep(0.60, 0.84, uSup);
    const sReachFree = smootherstep(0.22, 0.56, uSup);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const anchor = i === 0 ? this.handAnchorL : this.handAnchorR;
      const isSupportArm = isDual ? !isKip : i === v.supportHand;

      const kneeBracePt = _tmpB.copy(out.knee[i]).addScaledVector(_up, 0.09).addScaledVector(_left, side * 0.08);
      if (isSupportArm) {
        const balPt = _tmpA
          .copy(out.shoulder[i])
          .addScaledVector(_left, side * 0.16)
          .addScaledVector(_fwd, 0.22)
          .addScaledVector(_up, -0.34)
          .lerp(kneeBracePt, v.kneeBrace * 0.72);
        _target.lerpVectors(anchor, balPt, sRelSupp).lerp(liveStandPose.hand[i], sStand);
        _pole
          .copy(_fwd)
          .multiplyScalar(-0.55)
          .addScaledVector(_left, side * 0.62)
          .addScaledVector(_up, lerp(0.45, -0.45, sRelSupp))
          .normalize();
      } else {
        // Lengan bebas / kip mengayun ke depan membantu dorongan sit-up!
        const reachPt = _tmpA
          .copy(out.shoulder[i])
          .addScaledVector(_fwd, isKip ? 0.42 : 0.36)
          .addScaledVector(_left, side * 0.16)
          .addScaledVector(_up, isKip ? -0.10 : -0.18)
          .lerp(kneeBracePt, v.kneeBrace * 0.55 * sSquat);
        _target.lerpVectors(anchor, reachPt, sReachFree).lerp(liveStandPose.hand[i], sStand);
        _pole
          .copy(_left)
          .multiplyScalar(side * 0.62)
          .addScaledVector(_fwd, -0.45)
          .addScaledVector(_up, lerp(0.35, -0.55, sSquat))
          .normalize();
      }
      solveTwoBone(out.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[i], out.hand[i]);
    }

    rebuildDerivedJoints(out);
  }

  step(dt: number, liveStandPose: WorldPose, out: WorldPose): boolean {
    this.elapsed += dt;
    const u = clamp(this.elapsed / this.duration, 0, 1);

    this.evaluateProcedural(u, liveStandPose, this.procPose);

    if (u < 0.14) {
      const k = smootherstep(0.0, 0.14, u);
      blendWorldPoses(this.startPose, this.procPose, k, out);
    } else if (u > 0.90) {
      const k = smootherstep(0.90, 1.0, u);
      blendWorldPoses(this.procPose, liveStandPose, k, out);
    } else {
      copyWorldPose(out, this.procPose);
    }

    this.enforceGroundAndSelfClearance(out);

    return u >= 1.0;
  }
}
