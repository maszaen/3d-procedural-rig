/**
 * horsePassenger.ts — Kontroler Penumpang Boncengan Belakang Kuda (`Seat 1 / Rear Pillion Rider`)
 * dengan 4 Skenario Naik–Turun Biomekanis Penuh & Koordinasi Dua Karakter Real-Time (`Rigmo Max`).
 *
 * Keempat Skenario yang Didukung 100% Tanpa Tembus Badan / Tanpa Tabrakan Kaki / Tanpa Ayunan Whip-Snap:
 *   1. `mounting_first`    — Naik DULUAN sebelum karakter depan (injak sanggurdi kosong -> ayun kaki arc-length -> geser mundur ke croup belakang, tangan di cantle menunggu).
 *                            + Reaksi otomatis saat karakter depan menyusul naik: condong mundur `-18°` & tangan ke croup membuka ruang pelana!
 *   2. `mounting_buddy`    — Naik SETELAH karakter depan sudah di kuda (RDR2 Buddy Mount: pengemudi ulurkan tangan penolong, penumpang tolakan tanah + genggam tangan pengemudi + tumpu croup -> ayun kaki tinggi belakang -> merangkul pinggang depan).
 *   3. `dismounting_first` — Turun SEBELUM karakter depan (tangan tumpu bahu pengemudi + croup -> ayun kaki lewat belakang croup -> dorong lepas menjauh dari kaki kuda & betis depan -> mendarat redam lutut).
 *   4. `dismounting_after` — Turun SETELAH karakter depan sudah turun (tangan bebas menumpu pommel & cantle pelana kosong -> condong leluasa ke depan -> ayun kaki belakang -> meluncur turun terkendali -> mendarat redam lutut).
 */
import * as THREE from 'three';
import type { ActionMachine } from './actionMachine';
import { DIM } from './dims';
import type { HorseLocomotion } from './horseLocomotion';
import type { HorseModel } from './horseModel';
import {
  evalCatmull5ArcLength,
  weightedSwingEase,
  type FrontRiderFeedback,
  type RearPassengerFeedback,
} from './horseRider';
import type { Locomotion } from './locomotion';
import { clamp, lerp, smoothstep, solveTwoBone, wrapAngle } from './mathx';
import type { Rig } from './rig';
import type { Terrain } from './terrain';
import {
  blendWorldPoses,
  copyWorldPose,
  createWorldPose,
  rebuildDerivedJoints,
  writeWorldPoseToRig,
  type WorldPose,
} from './worldPose';

const DEG2RAD = Math.PI / 180;
const MOUNT_FIRST_DURATION = 1.62;
const MOUNT_BUDDY_DURATION = 1.48;
const DISMOUNT_FIRST_DURATION = 1.24;
const DISMOUNT_AFTER_DURATION = 1.28;

export type PassengerRideState =
  | 'unmounted'
  | 'approaching'
  | 'mounting_first'
  | 'mounting_buddy'
  | 'mounted'
  | 'dismounting_first'
  | 'dismounting_after';

function bellC2(t: number): number {
  const u = clamp(t, 0, 1);
  return 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
}

function smootherstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export class HorsePassengerController {
  state: PassengerRideState = 'unmounted';
  private timer = 0;
  private approachTimeout = 0;
  /** Sisi naik/turun: +1 = sisi kiri kuda (+X lokal), -1 = sisi kanan kuda (-X lokal) */
  private activeSide: 1 | -1 = 1;
  private curBodyYaw = 0;
  private startYaw = 0;
  private farLegPoleS = new THREE.Vector3(0, 0.16, 1);

  private startFootPose: WorldPose = createWorldPose();
  private seatedPose: WorldPose = createWorldPose();
  private dismountStartPose: WorldPose = createWorldPose();
  private dismountStandPose: WorldPose = createWorldPose();

  readonly prevPose: WorldPose = createWorldPose();
  readonly curPose: WorldPose = createWorldPose();

  // Pegas sekunder pinggul penumpang (lebih empuk + mengikuti pantulan croup belakang!)
  private bounceY = 0;
  private bounceVel = 0;
  private prevPillionY = 0;
  private pillionInit = false;
  private mountedTime = 0;
  private smoothLeanRad = 6 * DEG2RAD;
  private smoothRollRad = 0;
  private smoothTwistRad = 0;
  private waistGripBlend = 0;

  // Data turun kuda
  private dismountLandX = 0;
  private dismountLandZ = 0;
  private dismountLandY = 0;
  private dismountYaw = 0;
  private dismountMoving = false;
  private dismountDetached = false;
  private dismountVelX = 0;
  private dismountVelZ = 0;
  private dismountFreeX = 0;
  private dismountFreeZ = 0;
  private dismountSideBaseX = 0;
  private dismountSideBaseZ = 0;
  private dismountDetachPos = new THREE.Vector3();

  // Posisi kuda saat awal mount (untuk mengikuti kuda bila berjalan pelan)
  private mountStartHorseX = 0;
  private mountStartHorseZ = 0;

  // Umpan balik keluar untuk Pengemudi Depan
  private helpBlendOut = 0;
  private helpTargetOut = new THREE.Vector3();

  private anchors = {
    seat: new THREE.Vector3(),
    pillionSeat: new THREE.Vector3(),
    stirrupL: new THREE.Vector3(),
    stirrupR: new THREE.Vector3(),
    reinsGrip: new THREE.Vector3(),
    pommel: new THREE.Vector3(),
    cantle: new THREE.Vector3(),
    croupTop: new THREE.Vector3(),
    neckMid: new THREE.Vector3(),
    bodyQuat: new THREE.Quaternion(),
  };

  private tmpEuler = new THREE.Euler();
  private tmpQYaw = new THREE.Quaternion();
  private tmpQLocal = new THREE.Quaternion();
  private tmpFwd = new THREE.Vector3();
  private tmpSide = new THREE.Vector3();
  private tmpUp = new THREE.Vector3(0, 1, 0);
  private tmpTarget = new THREE.Vector3();
  private tmpPole = new THREE.Vector3();
  private tmpHandL = new THREE.Vector3();
  private tmpHandR = new THREE.Vector3();
  private tmpPoleL = new THREE.Vector3();
  private tmpPoleR = new THREE.Vector3();
  private tmpShinDown = new THREE.Vector3();
  private tmpMidLeg = new THREE.Vector3();
  private tmpKneeAnt = new THREE.Vector3();
  private tmpFootDir = new THREE.Vector3();
  private tmpSafeAnkle = new THREE.Vector3();
  private tmpSafePole = new THREE.Vector3();
  private tmpProbeA = new THREE.Vector3();
  private tmpProbeB = new THREE.Vector3();
  private tmpProbeC = new THREE.Vector3();
  private tmpProbeD = new THREE.Vector3();
  private tmpWp0 = new THREE.Vector3();
  private tmpWp1 = new THREE.Vector3();
  private tmpWp2 = new THREE.Vector3();
  private tmpWp3 = new THREE.Vector3();
  private tmpWp4 = new THREE.Vector3();
  private tmpVecA = new THREE.Vector3();
  private tmpVecB = new THREE.Vector3();

  get isActive(): boolean {
    return (
      this.state === 'mounting_first' ||
      this.state === 'mounting_buddy' ||
      this.state === 'mounted' ||
      this.state === 'dismounting_first' ||
      this.state === 'dismounting_after'
    );
  }

  get isApproaching(): boolean {
    return this.state === 'approaching';
  }

  get isMounted(): boolean {
    return this.state === 'mounted';
  }

  getRearFeedback(out: RearPassengerFeedback) {
    out.rearOccupied =
      this.state === 'mounting_first' ||
      this.state === 'mounting_buddy' ||
      this.state === 'mounted' ||
      this.state === 'dismounting_first' ||
      this.state === 'dismounting_after';
    out.buddyMountActive = this.state === 'mounting_buddy';
    out.buddyMountSide = this.activeSide;
    out.buddyHelpBlend = this.state === 'mounting_buddy' ? this.helpBlendOut : 0;
    out.buddyHandTarget.copy(this.helpTargetOut);
    out.rearDismounting = this.state === 'dismounting_first';
    out.rearDismountSide = this.activeSide;
  }

  private setBodyWorldQuat(worldYaw: number, pitchFwdRad: number, rollRad: number, outQ: THREE.Quaternion) {
    this.tmpQYaw.setFromAxisAngle(this.tmpUp, worldYaw);
    this.tmpEuler.set(pitchFwdRad, 0, rollRad, 'YXZ');
    this.tmpQLocal.setFromEuler(this.tmpEuler);
    outQ.copy(this.tmpQYaw).multiply(this.tmpQLocal);
  }

  private solveArmsClean(
    out: WorldPose,
    leftHand: THREE.Vector3,
    rightHand: THREE.Vector3,
    leftPole: THREE.Vector3,
    rightPole: THREE.Vector3
  ) {
    solveTwoBone(out.shoulder[0], leftHand, DIM.upperArm, DIM.foreArm, leftPole, out.elbow[0], out.hand[0]);
    solveTwoBone(out.shoulder[1], rightHand, DIM.upperArm, DIM.foreArm, rightPole, out.elbow[1], out.hand[1]);
    rebuildDerivedJoints(out);
  }

  private setAnatomicalFootToe(
    legIdx: 0 | 1,
    poleUsed: THREE.Vector3,
    fallbackFwd: THREE.Vector3,
    plantarRad: number,
    out: WorldPose
  ) {
    this.tmpShinDown.subVectors(out.ankle[legIdx], out.knee[legIdx]);
    if (this.tmpShinDown.lengthSq() < 1e-8) this.tmpShinDown.set(0, -1, 0);
    else this.tmpShinDown.normalize();

    this.tmpMidLeg.addVectors(out.hip[legIdx], out.ankle[legIdx]).multiplyScalar(0.5);
    this.tmpKneeAnt.subVectors(out.knee[legIdx], this.tmpMidLeg);
    const bulgeLen = this.tmpKneeAnt.length();
    if (bulgeLen > 1e-4) {
      this.tmpKneeAnt.multiplyScalar(1 / bulgeLen);
      const straightBlend = smoothstep(0.08, 0.015, bulgeLen);
      if (straightBlend > 0) this.tmpKneeAnt.lerp(poleUsed, straightBlend).normalize();
    } else {
      this.tmpKneeAnt.copy(poleUsed);
    }

    this.tmpKneeAnt.addScaledVector(this.tmpShinDown, -this.tmpKneeAnt.dot(this.tmpShinDown));
    if (this.tmpKneeAnt.lengthSq() < 1e-6) {
      this.tmpKneeAnt.copy(fallbackFwd).addScaledVector(this.tmpShinDown, -fallbackFwd.dot(this.tmpShinDown));
    }
    if (this.tmpKneeAnt.lengthSq() < 1e-6) this.tmpKneeAnt.set(0, 0, 1);
    else this.tmpKneeAnt.normalize();

    let theta = clamp(plantarRad, -0.16, 0.78);
    if (this.tmpShinDown.y < -0.12) {
      const testY = Math.cos(theta) * this.tmpKneeAnt.y + Math.sin(theta) * this.tmpShinDown.y;
      if (testY > 0.04) {
        const neededTheta = Math.atan2(this.tmpKneeAnt.y - 0.035, -this.tmpShinDown.y);
        theta = clamp(Math.max(theta, neededTheta), -0.16, 0.78);
      }
    }
    const cP = Math.cos(theta);
    const sP = Math.sin(theta);
    this.tmpFootDir
      .copy(this.tmpKneeAnt)
      .multiplyScalar(cP)
      .addScaledVector(this.tmpShinDown, sP)
      .normalize();
    out.toe[legIdx].copy(out.ankle[legIdx]).addScaledVector(this.tmpFootDir, DIM.footLen);
  }

  private solveLegOutsideHorse(
    legIdx: 0 | 1,
    targetAnkle: THREE.Vector3,
    pole: THREE.Vector3,
    horseModel: HorseModel,
    preferSide: number,
    out: WorldPose,
    pad = 0.048
  ) {
    const hip = out.hip[legIdx];
    const safeAnkle = this.tmpSafeAnkle.copy(targetAnkle);
    horseModel.pushPointOutsideHorseBody(safeAnkle, pad, preferSide);
    const safePole = this.tmpSafePole.copy(pole);

    for (let iter = 0; iter < 4; iter++) {
      solveTwoBone(hip, safeAnkle, DIM.thigh, DIM.shin, safePole, out.knee[legIdx], out.ankle[legIdx]);
      const kneePt = out.knee[legIdx];
      const ankPt = out.ankle[legIdx];

      const probeKnee = this.tmpProbeA.copy(kneePt);
      const hitKnee = horseModel.pushPointOutsideHorseBody(probeKnee, pad, preferSide);

      const probeMidThigh = this.tmpProbeB.lerpVectors(hip, kneePt, 0.55);
      const hitThigh = horseModel.pushPointOutsideHorseBody(probeMidThigh, pad * 0.85, preferSide);

      const probeShinHi = this.tmpProbeC.lerpVectors(kneePt, ankPt, 0.35);
      const hitShinHi = horseModel.pushPointOutsideHorseBody(probeShinHi, pad, preferSide);

      const probeShinLo = this.tmpProbeD.lerpVectors(kneePt, ankPt, 0.68);
      const hitShinLo = horseModel.pushPointOutsideHorseBody(probeShinLo, pad, preferSide);

      if (!hitKnee && !hitThigh && !hitShinHi && !hitShinLo) break;

      if (hitKnee || hitThigh) {
        const refPt = hitKnee ? probeKnee : probeMidThigh;
        this.tmpMidLeg.addVectors(hip, safeAnkle).multiplyScalar(0.5);
        this.tmpKneeAnt.subVectors(refPt, this.tmpMidLeg);
        if (this.tmpKneeAnt.lengthSq() > 1e-5) {
          this.tmpKneeAnt.normalize();
          safePole.lerp(this.tmpKneeAnt, 0.85).normalize();
        }
        if (hitKnee) {
          safeAnkle.x += (probeKnee.x - kneePt.x) * 0.55;
          safeAnkle.y += Math.max(0, probeKnee.y - kneePt.y) * 0.45;
          safeAnkle.z += (probeKnee.z - kneePt.z) * 0.55;
        }
      }
      if (hitShinHi || hitShinLo) {
        const origX = hitShinHi ? kneePt.x * 0.65 + ankPt.x * 0.35 : kneePt.x * 0.32 + ankPt.x * 0.68;
        const origY = hitShinHi ? kneePt.y * 0.65 + ankPt.y * 0.35 : kneePt.y * 0.32 + ankPt.y * 0.68;
        const origZ = hitShinHi ? kneePt.z * 0.65 + ankPt.z * 0.35 : kneePt.z * 0.32 + ankPt.z * 0.68;
        const pRef = hitShinHi ? probeShinHi : probeShinLo;
        safeAnkle.x += (pRef.x - origX) * 0.80;
        safeAnkle.y += Math.max(0, pRef.y - origY) * 0.72;
        safeAnkle.z += (pRef.z - origZ) * 0.80;
      }
      horseModel.pushPointOutsideHorseBody(safeAnkle, pad, preferSide);
    }
  }

  private getMountSpot(
    humanX: number,
    humanZ: number,
    horseLoco: HorseLocomotion,
    terrain: Terrain,
    frontOccupied: boolean
  ): { side: 1 | -1; x: number; z: number; dist: number } {
    const cs = Math.cos(horseLoco.heading);
    const sn = Math.sin(horseLoco.heading);
    // Bila kursi depan kosong (`mounting_first`): dekati sanggurdi (`fwd = -0.04`).
    // Bila karakter depan sudah duduk (`mounting_buddy`): dekati sisi BELAKANG (`fwd = -0.44`) agar tidak menabrak kaki pengemudi!
    const fwdOff = frontOccupied ? -0.44 : -0.05;
    const latOff = frontOccupied ? 0.74 : 0.72;

    let best: { side: 1 | -1; x: number; z: number; dist: number } | null = null;
    for (const side of [1, -1] as const) {
      const rx = horseLoco.x + cs * side * latOff + sn * fwdOff;
      const rz = horseLoco.z - sn * side * latOff + cs * fwdOff;
      terrain.refY = horseLoco.groundY;
      const c1 = terrain.collideCircle(rx, rz, 0.28);
      const dist = Math.hypot(c1.x - humanX, c1.z - humanZ);
      if (!best || dist < best.dist) {
        best = { side, x: c1.x, z: c1.z, dist };
      }
    }
    return best!;
  }

  private buildStandingGroundPose(x: number, groundY: number, z: number, yaw: number, out: WorldPose) {
    const cs = Math.cos(yaw);
    const sn = Math.sin(yaw);
    out.groundY = groundY;
    out.pelvis.set(x, groundY + DIM.ankleH + DIM.L, z);
    this.setBodyWorldQuat(yaw, 0, 0, out.torsoQ);
    out.headQ.copy(out.torsoQ);
    rebuildDerivedJoints(out);

    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const ax = x + s * DIM.hipHalf * cs;
      const az = z - s * DIM.hipHalf * sn;
      this.tmpTarget.set(ax, groundY + DIM.ankleH, az);
      this.tmpPole.set(sn, 0.1, cs).normalize();
      solveTwoBone(out.hip[i], this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[i], out.ankle[i]);
      out.toe[i].set(out.ankle[i].x + sn * DIM.footLen, out.ankle[i].y, out.ankle[i].z + cs * DIM.footLen);
    }

    this.tmpHandL.set(
      x + (DIM.shoulderHalf + 0.03) * cs + sn * 0.04,
      groundY + DIM.ankleH + DIM.L - 0.04,
      z - (DIM.shoulderHalf + 0.03) * sn + cs * 0.04
    );
    this.tmpHandR.set(
      x - (DIM.shoulderHalf + 0.03) * cs + sn * 0.04,
      groundY + DIM.ankleH + DIM.L - 0.04,
      z + (DIM.shoulderHalf + 0.03) * sn + cs * 0.04
    );
    this.tmpPoleL.set(cs * 0.35 - sn * 0.6, -0.75, -sn * 0.35 - cs * 0.6).normalize();
    this.tmpPoleR.set(-cs * 0.35 - sn * 0.6, -0.75, sn * 0.35 - cs * 0.6).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);
  }

  /** Perintahkan Penumpang naik ke kursi boncengan belakang — otomatis memilih `mounting_first` (kosong) atau `mounting_buddy` (ada pengemudi)! */
  tryMountRear(
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    front: FrontRiderFeedback
  ): boolean {
    if (this.state !== 'unmounted' && this.state !== 'approaching') return false;
    if (humanActions.state !== 'grounded') return false;

    const spot = this.getMountSpot(humanLoco.x, humanLoco.z, horseLoco, horseLoco.terrain, front.occupied);
    if (spot.dist <= 0.62) {
      return this.beginRearClimbImmediate(humanLoco, humanActions, horseLoco, horseModel, spot.side, front.occupied);
    }

    this.state = 'approaching';
    this.approachTimeout = 0;
    const dx = spot.x - humanLoco.x;
    const dz = spot.z - humanLoco.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.06) {
      const spd = spot.dist > 1.8 ? 3.4 : 2.3;
      humanLoco.setVelocity((dx / d) * spd, (dz / d) * spd);
    }
    return true;
  }

  private beginRearClimbImmediate(
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    side: 1 | -1,
    frontOccupied: boolean
  ): boolean {
    this.activeSide = side;
    this.startYaw = humanLoco.heading;
    this.curBodyYaw = humanLoco.heading;
    this.mountStartHorseX = horseLoco.x;
    this.mountStartHorseZ = horseLoco.z;

    humanLoco.stopCommand();
    humanLoco.vx = 0;
    humanLoco.vz = 0;
    if (!frontOccupied && horseLoco.speed < 0.5) {
      horseLoco.stopCommand();
    }

    copyWorldPose(this.startFootPose, humanActions.curWorldPose);
    copyWorldPose(this.curPose, humanActions.curWorldPose);
    copyWorldPose(this.prevPose, humanActions.curWorldPose);

    this.pillionInit = false;
    this.bounceY = 0;
    this.bounceVel = 0;
    this.smoothLeanRad = 6 * DEG2RAD;
    this.smoothRollRad = 0;
    this.smoothTwistRad = 0;
    this.waistGripBlend = frontOccupied ? 0 : 0;
    this.farLegPoleS.set(Math.sin(this.startYaw), 0.16, Math.cos(this.startYaw)).normalize();
    this.timer = 0;
    this.helpBlendOut = 0;
    this.state = frontOccupied ? 'mounting_buddy' : 'mounting_first';

    horseModel.setPassengerBedrollClearance(true);
    horseLoco.applyToModel(horseModel, 1);
    return true;
  }

  /** Perintahkan Penumpang turun dari boncengan belakang — otomatis memilih `dismounting_first` (depan masih duduk) atau `dismounting_after` (depan sudah kosong)! */
  tryDismountRear(
    horseLoco: HorseLocomotion,
    terrain: Terrain,
    front: FrontRiderFeedback,
    preferSide?: 1 | -1
  ): boolean {
    if (this.state !== 'mounted') return false;
    if (horseLoco.isAirborne || horseLoco.isRearing) return false;

    const frontStillThere = front.occupied;
    const cs = Math.cos(horseLoco.heading);
    const sn = Math.sin(horseLoco.heading);
    const sides: readonly (1 | -1)[] = preferSide === -1 ? [-1, 1] : [1, -1];
    let chosenSide: 1 | -1 = sides[0];
    let landX = horseLoco.x + cs * chosenSide * 0.86 - sn * 0.36;
    let landZ = horseLoco.z - sn * chosenSide * 0.86 - cs * 0.36;

    for (const s of sides) {
      const fwdOff = frontStillThere ? -0.38 : -0.18;
      const latOff = 0.84;
      const cx = horseLoco.x + cs * s * latOff + sn * fwdOff;
      const cz = horseLoco.z - sn * s * latOff + cs * fwdOff;
      terrain.refY = horseLoco.groundY;
      const c1 = terrain.collideCircle(cx, cz, 0.30);
      const c2 = terrain.collideElevatedBoxes(c1.x, c1.z, 0.30, horseLoco.groundY, 0.42);
      if (Math.hypot(c2.x - cx, c2.z - cz) < 0.12) {
        chosenSide = s;
        landX = c2.x;
        landZ = c2.z;
        break;
      }
    }

    this.activeSide = chosenSide;
    this.dismountMoving = horseLoco.speed >= 0.45;
    this.dismountDetached = false;
    this.dismountVelX = this.dismountMoving ? horseLoco.vx : 0;
    this.dismountVelZ = this.dismountMoving ? horseLoco.vz : 0;
    this.dismountLandX = landX;
    this.dismountLandZ = landZ;
    this.dismountLandY = terrain.heightAt(landX, landZ, horseLoco.groundY);
    this.dismountYaw = horseLoco.heading;

    copyWorldPose(this.dismountStartPose, this.curPose);
    this.dismountDetachPos.copy(this.curPose.pelvis);
    this.buildStandingGroundPose(
      this.dismountLandX,
      this.dismountLandY,
      this.dismountLandZ,
      this.dismountYaw,
      this.dismountStandPose
    );

    this.farLegPoleS.set(-chosenSide * cs * 0.68 + sn * 0.72, 0.14, chosenSide * sn * 0.68 + cs * 0.72).normalize();
    this.timer = 0;
    this.state = frontStillThere ? 'dismounting_first' : 'dismounting_after';
    return true;
  }

  cancelApproach(humanLoco?: Locomotion) {
    if (this.state === 'approaching') {
      this.state = 'unmounted';
      this.approachTimeout = 0;
      humanLoco?.stopCommand();
    }
  }

  forceUnmounted(horseModel?: HorseModel) {
    this.state = 'unmounted';
    this.timer = 0;
    this.approachTimeout = 0;
    this.pillionInit = false;
    this.helpBlendOut = 0;
    this.dismountDetached = false;
    this.dismountMoving = false;
    horseModel?.setPassengerBedrollClearance(false);
  }

  /** Dudukkan penumpang langsung di kursi belakang pada `t = 0` (untuk Motion Review Lab & testing cepat). */
  setMountedImmediate(
    humanLoco: Locomotion,
    humanRig: Rig,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    front: FrontRiderFeedback
  ) {
    this.forceUnmounted(horseModel);
    this.state = 'mounted';
    this.curBodyYaw = horseLoco.heading;
    this.waistGripBlend = front.state === 'mounted' ? 1 : 0;
    horseModel.setPassengerBedrollClearance(true);
    horseLoco.applyToModel(horseModel, 1);
    this.computeSeatedPillionPose(1 / 120, horseLoco, horseModel, front, this.seatedPose);
    copyWorldPose(this.curPose, this.seatedPose);
    copyWorldPose(this.prevPose, this.seatedPose);
    humanLoco.x = this.curPose.pelvis.x;
    humanLoco.z = this.curPose.pelvis.z;
    humanLoco.groundS.value = this.curPose.groundY;
    humanLoco.heading = this.curBodyYaw;
    humanLoco.vx = horseLoco.vx;
    humanLoco.vz = horseLoco.vz;
    copyWorldPose(humanActions.curWorldPose, this.curPose);
    copyWorldPose(humanActions.prevWorldPose, this.curPose);
    writeWorldPoseToRig(this.curPose, humanLoco, humanRig);
  }

  stepApproach(
    dt: number,
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    terrain: Terrain,
    front: FrontRiderFeedback
  ): boolean {
    if (this.state !== 'approaching') return false;
    if (humanActions.state !== 'grounded') {
      this.cancelApproach(humanLoco);
      return false;
    }
    this.approachTimeout += dt;
    if (this.approachTimeout > 12.0) {
      this.cancelApproach(humanLoco);
      return false;
    }

    const spot = this.getMountSpot(humanLoco.x, humanLoco.z, horseLoco, terrain, front.occupied);
    if (spot.dist <= 0.62) {
      return this.beginRearClimbImmediate(humanLoco, humanActions, horseLoco, horseModel, spot.side, front.occupied);
    }

    const leadX = spot.x + horseLoco.vx * 0.16;
    const leadZ = spot.z + horseLoco.vz * 0.16;
    const dx = leadX - humanLoco.x;
    const dz = leadZ - humanLoco.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.06) {
      const spd = horseLoco.speed >= 0.45 ? clamp(horseLoco.speed + 2.0, 2.8, 5.5) : spot.dist > 1.7 ? 3.3 : 2.25;
      humanLoco.setVelocity((dx / d) * spd, (dz / d) * spd);
    }
    return false;
  }

  /**
   * POSE DUDUK BONCENGAN BELAKANG (`Seated Pillion`):
   *  • Duduk di `pillionSeat` (tepat di belakang cantle -> ~39cm di belakang pinggul pengemudi depan, 0mm benturan kepala/dada!).
   *  • Bereaksi otomatis saat karakter depan sedang naik (condong mundur `-18°` & tangan ke croup) atau sedang turun (`-13°`, tangan ke cantle)!
   *  • Kaki memeluk panggul belakang kuda secara bareback (di belakang betis pengemudi, 0% berebut sanggurdi!).
   *  • Tangan: di puncak cantle saat sendirian -> merangkul pinggang karakter depan saat berdua!
   */
  private computeSeatedPillionPose(
    dt: number,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    front: FrontRiderFeedback,
    out: WorldPose
  ) {
    horseModel.getRiderWorldAnchors(this.anchors);
    const pillion = this.anchors.pillionSeat;
    const cantle = this.anchors.cantle;
    const info = horseLoco.getRiderActionInfo();

    if (!this.pillionInit) {
      this.prevPillionY = pillion.y;
      this.pillionInit = true;
    }
    const pVelY = (pillion.y - this.prevPillionY) / Math.max(dt, 1e-4);
    this.prevPillionY = pillion.y;

    // Pegas sekunder penumpang sedikit lebih empuk -> menciptakan phase lag alami di atas croup belakang!
    this.bounceVel += (-115 * this.bounceY - 17.5 * this.bounceVel - pVelY * 0.28) * dt;
    this.bounceY = clamp(this.bounceY + this.bounceVel * dt, -0.048, 0.056);
    this.mountedTime += dt;

    const spd = horseLoco.speed;
    const wWalk = smoothstep(0.12, 0.75, spd);
    const wTrot = smoothstep(2.65, 3.65, spd);
    const wCanter = smoothstep(5.90, 7.10, spd);
    const wGallop = smoothstep(10.40, 12.00, spd);

    const hYaw = horseLoco.heading;
    const cs = Math.cos(hYaw);
    const sn = Math.sin(hYaw);
    this.tmpFwd.set(sn, 0, cs);
    this.tmpSide.set(cs, 0, -sn);

    // Reaksi koordinasi terhadap aksi Karakter Depan:
    const frontMountingYield = front.state === 'mounting' ? bellC2(front.mountProgress) : 0;
    const frontDismountYield = front.state === 'dismounting' ? bellC2(front.dismountProgress) : 0;
    const driverSeatedNow = front.state === 'mounted' || front.state === 'dismount_braking';

    const targetGrip = driverSeatedNow ? 1 : 0;
    this.waistGripBlend = lerp(this.waistGripBlend, targetGrip, Math.min(1, dt * 8.5));

    let targetLeanDeg =
      driverSeatedNow
        ? lerp(lerp(lerp(7.5, 13.0, wTrot), 19.0, wCanter), 25.5, wGallop)
        : 4.5 + wWalk * 4.0;
    let seatLiftY = 0.124 + wCanter * 0.012 + wGallop * 0.018;
    let seatFwdOff = 0.0;

    if (frontMountingYield > 0.01) {
      // Skenario 1B: Penumpang belakang condong mundur -18° & bergeser -4.5cm membuka ruang pelana depan!
      targetLeanDeg = lerp(targetLeanDeg, -18.0, frontMountingYield);
      seatFwdOff -= frontMountingYield * 0.045;
    } else if (frontDismountYield > 0.01) {
      // Skenario 4A: Penumpang belakang condong mundur -13° & mundur ringan saat depan turun front_slide!
      targetLeanDeg = lerp(targetLeanDeg, -13.0, frontDismountYield);
      seatFwdOff -= frontDismountYield * 0.032;
    }

    // Ikut meredam lompatan & rear-up bersama kuda
    const isJumpOrRear = info.specialState !== 'none';
    if (info.specialState === 'rear') {
      targetLeanDeg = 24.0;
      seatFwdOff = 0.025;
      seatLiftY = 0.135;
    } else if (info.specialState === 'jump_gather' || info.specialState === 'jump_push' || info.specialState === 'jump') {
      targetLeanDeg = 30.0;
      seatLiftY = 0.165;
      seatFwdOff = 0.02;
    } else if (info.specialState === 'jump_land') {
      const absL = bellC2(info.landProgress);
      targetLeanDeg = 22.0 - absL * 12.0;
      seatLiftY = 0.135 - absL * 0.016;
    }

    // Ayunan punggung penumpang sedikit terlambat fase (`-0.18`) mengikuti gelombang croup belakang!
    const gaitWaveDeg = !isJumpOrRear
      ? wGallop * Math.sin((horseLoco.phase - 0.18) * Math.PI * 2) * 5.8 +
        wCanter * (1 - wGallop) * Math.sin((horseLoco.phase - 0.14) * Math.PI * 2) * 4.2 +
        wTrot * (1 - wCanter) * Math.sin((horseLoco.phase - 0.08) * Math.PI * 4) * 2.1 +
        wWalk * (1 - wTrot) * Math.sin((horseLoco.phase - 0.08) * Math.PI * 2) * 1.4
      : 0;
    const breathDeg = (1 - wWalk) * Math.sin(this.mountedTime * 1.85 + 0.8) * 1.1;

    const rawLeanRad = (targetLeanDeg + gaitWaveDeg + breathDeg) * DEG2RAD;
    const turnBankDeg = clamp(-horseLoco.turnRate * (2.6 + spd * 0.80), -11, 11);
    const rawRollRad = (-horseLoco.curSnap.bodyRollDeg * 0.55 + turnBankDeg) * DEG2RAD;
    const rawTwistRad = clamp(horseLoco.turnRate * 0.10, -0.22, 0.22);

    this.smoothLeanRad = lerp(this.smoothLeanRad, rawLeanRad, Math.min(1, dt * 13));
    this.smoothRollRad = lerp(this.smoothRollRad, rawRollRad, Math.min(1, dt * 12));
    this.smoothTwistRad = lerp(this.smoothTwistRad, rawTwistRad, Math.min(1, dt * 12));

    out.groundY = horseLoco.groundY;
    out.pelvis
      .copy(pillion)
      .addScaledVector(this.tmpFwd, seatFwdOff)
      .setY(pillion.y + seatLiftY + this.bounceY);

    const torsoYaw = wrapAngle(hYaw + this.smoothTwistRad);
    this.curBodyYaw = torsoYaw;
    this.setBodyWorldQuat(torsoYaw, this.smoothLeanRad, this.smoothRollRad, out.torsoQ);

    // Kepala penumpang: sedikit mengintip ke samping bahu pengemudi saat kencang agar 0mm benturan kepala!
    let headYawOff = clamp(horseLoco.turnRate * 0.16, -0.28, 0.28);
    let headPitch = 0.05;
    if (frontMountingYield > 0.05) {
      headYawOff = front.mountSide * frontMountingYield * 0.45;
      headPitch = -0.06 * frontMountingYield;
    } else if (frontDismountYield > 0.05) {
      headYawOff = front.dismountSide * frontDismountYield * 0.40;
    } else if (this.waistGripBlend > 0.5) {
      // Mengintip tipis ke sisi kanan bahu pengemudi saat Canter/Gallop agar pandangan terbuka & bebas tabrakan kepala
      headYawOff += -0.14 * (0.4 + 0.6 * wCanter);
    }
    this.setBodyWorldQuat(wrapAngle(hYaw + headYawOff), headPitch, clamp(-horseLoco.turnRate * 0.05, -0.08, 0.08), out.headQ);
    rebuildDerivedJoints(out);

    // ── KAKI BAREBACK MEMELUK PANGGUL BELAKANG (DI BELAKANG BETIS PENGEMUDI, 0% BEREBUT SANGGURDI!) ──
    const legSwing = wWalk * Math.sin((horseLoco.phase - 0.15) * Math.PI * 2) * (0.025 + wGallop * 0.025);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const sideSway = (i === 0 ? 1 : -1) * legSwing;
      this.tmpTarget
        .copy(pillion)
        .addScaledVector(this.tmpSide, s * 0.305)
        .addScaledVector(this.tmpFwd, 0.04 + sideSway - frontMountingYield * 0.04)
        .setY(pillion.y - 0.555 + Math.abs(legSwing) * 0.25);

      this.tmpPole
        .copy(this.tmpFwd)
        .multiplyScalar(0.72)
        .addScaledVector(this.tmpSide, s * 0.68)
        .setY(0.12)
        .normalize();

      this.solveLegOutsideHorse(i as 0 | 1, this.tmpTarget, this.tmpPole, horseModel, s, out, 0.048);
      this.setAnatomicalFootToe(i as 0 | 1, this.tmpPole, this.tmpFwd, 0.18, out);
    }

    // ── TANGAN PENUMPANG DINAMIS: Cantle (sendirian) <-> Croup (saat depan memanjat) <-> Pinggang Pengemudi (saat berdua)! ──
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const dst = i === 0 ? this.tmpHandL : this.tmpHandR;

      // Target 1: Tumpu puncak cantle saat duduk sendiri
      this.tmpVecA
        .copy(cantle)
        .addScaledVector(this.tmpSide, s * 0.095)
        .addScaledVector(this.tmpFwd, -0.01)
        .setY(cantle.y + 0.022);

      // Target 2: Tumpu pinggul/croup belakang saat pengemudi sedang naik (Skenario 1B!)
      if (frontMountingYield > 0.01) {
        this.tmpVecB
          .copy(pillion)
          .addScaledVector(this.tmpSide, s * 0.20)
          .addScaledVector(this.tmpFwd, -0.06)
          .setY(pillion.y + 0.03);
        this.tmpVecA.lerp(this.tmpVecB, frontMountingYield);
      }

      // Target 3: Memegang pinggang samping / sabuk Karakter Depan (menutup lebih erat saat Trot/Gallop!)
      if (this.waistGripBlend > 0.01) {
        const tighten = 0.035 * (wTrot * 0.5 + wGallop * 0.5);
        this.tmpVecB
          .copy(front.pose.pelvis)
          .addScaledVector(this.tmpSide, s * (0.145 - tighten * 0.4))
          .addScaledVector(this.tmpFwd, 0.035 + tighten)
          .setY(front.pose.pelvis.y + 0.115 + wGallop * 0.035);
        dst.lerpVectors(this.tmpVecA, this.tmpVecB, this.waistGripBlend);
      } else {
        dst.copy(this.tmpVecA);
      }
      horseModel.pushPointOutsideHorseBody(dst, 0.038, s);
    }

    this.tmpPoleL.copy(this.tmpSide).multiplyScalar(0.55).addScaledVector(this.tmpFwd, -0.45).setY(-0.72).normalize();
    this.tmpPoleR.copy(this.tmpSide).multiplyScalar(-0.55).addScaledVector(this.tmpFwd, -0.45).setY(-0.72).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);
  }

  /**
   * SKENARIO 1A — NAIK DULUAN SEBELUM KARAKTER DEPAN (`mounting_first`, `1.62s`):
   *  • 0.00..0.22: Pegang pommel + cantle, kaki dekat masuk ke sanggurdi kosong.
   *  • 0.20..0.48: Dorong naik berdiri tinggi di sanggurdi (`seat.y + 0.21m`), tangan belakang geser maju buka jalur.
   *  • 0.30..0.80: Ayunan kaki jauh `evalCatmull5ArcLength` mulus melewati croup (kecepatan konstan!).
   *  • 0.64..1.00: Kaki dekat dilepas dari sanggurdi -> pinggul meluncur mundur mulus melewati cantle -> duduk di `pillionSeat`, tangan bertumpu di cantle!
   */
  private computeMountFirstPose(u: number, horseLoco: HorseLocomotion, horseModel: HorseModel, out: WorldPose) {
    const side = this.activeSide;
    const nearFoot: 0 | 1 = side === 1 ? 0 : 1;
    const farFoot: 0 | 1 = side === 1 ? 1 : 0;
    const frontHand: 0 | 1 = side === 1 ? 0 : 1;
    const rearHand: 0 | 1 = side === 1 ? 1 : 0;

    const hYaw = horseLoco.heading;
    const cs = Math.cos(hYaw);
    const sn = Math.sin(hYaw);
    this.tmpFwd.set(sn, 0, cs);
    this.tmpSide.set(cs, 0, -sn);

    const seat = this.anchors.seat;
    const pillion = this.anchors.pillionSeat;
    const nearStirrup = side === 1 ? this.anchors.stirrupL : this.anchors.stirrupR;
    const pommel = this.anchors.pommel;
    const cantle = this.anchors.cantle;
    const croupTop = this.anchors.croupTop;

    const weightBell = Math.sin(smootherstep(0.18, 0.88, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * 3.4 * weightBell, 0.018 * weightBell);

    const faceMountYaw = wrapAngle(hYaw - side * 1.32);
    const uCrouch = bellC2(clamp(u / 0.24, 0, 1));
    const uStandStirrup = smootherstep(0.18, 0.46, u);
    const uOverSaddle = smootherstep(0.32, 0.66, u);
    const uSlideBack = smootherstep(0.62, 0.94, u);
    const sitCushion = bellC2(clamp((u - 0.86) / 0.14, 0, 1)) * 0.018;

    const stirrupStandX = seat.x + this.tmpSide.x * (side * 0.30) - this.tmpFwd.x * 0.06;
    const stirrupStandZ = seat.z + this.tmpSide.z * (side * 0.30) - this.tmpFwd.z * 0.06;
    const stirrupStandY = seat.y + 0.215;

    const midOverX = lerp(seat.x, pillion.x, 0.38);
    const midOverZ = lerp(seat.z, pillion.z, 0.38);
    const midOverY = cantle.y + 0.145;

    const px = lerp(lerp(lerp(this.startFootPose.pelvis.x, stirrupStandX, uStandStirrup), midOverX, uOverSaddle), this.seatedPose.pelvis.x, uSlideBack);
    const pz = lerp(lerp(lerp(this.startFootPose.pelvis.z, stirrupStandZ, uStandStirrup), midOverZ, uOverSaddle), this.seatedPose.pelvis.z, uSlideBack);
    const py =
      lerp(
        lerp(
          lerp(this.startFootPose.pelvis.y - uCrouch * 0.045, stirrupStandY, uStandStirrup),
          midOverY,
          uOverSaddle
        ),
        this.seatedPose.pelvis.y,
        uSlideBack
      ) - sitCushion;

    out.groundY = horseLoco.groundY;
    out.pelvis.set(px, py, pz);

    const yawToMount = this.startYaw + wrapAngle(faceMountYaw - this.startYaw) * smootherstep(0.0, 0.16, u);
    const worldYaw = wrapAngle(yawToMount + wrapAngle(hYaw - yawToMount) * smootherstep(0.24, 0.72, u));
    const leanBell = smootherstep(0.16, 0.40, u) * (1 - smootherstep(0.70, 0.95, u));
    const pitchFwd = lerp(0.06, this.smoothLeanRad, smootherstep(0.72, 1.0, u)) + leanBell * 0.68;
    const roll = -side * leanBell * 0.09;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, lerp(0.08, 0.05, u) + leanBell * 0.14, 0, out.headQ);
    rebuildDerivedJoints(out);

    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));

    // 1) KAKI DEKAT (`nearFoot`): Masuk sanggurdi kosong (`0..0.22`) -> tahan saat naik -> lepas dari sanggurdi mundur ke posisi bareback belakang (`0.64..0.96`)!
    const stirrupPt = this.tmpVecA
      .copy(nearStirrup)
      .addScaledVector(this.tmpSide, side * 0.045)
      .addScaledVector(this.tmpFwd, -0.042)
      .setY(nearStirrup.y + DIM.ankleH * 0.85);
    const sNearIn = smootherstep(0.0, 0.22, u);
    const sNearRelease = smootherstep(0.64, 0.96, u);
    this.tmpTarget.lerpVectors(this.startFootPose.ankle[nearFoot], stirrupPt, sNearIn);
    this.tmpTarget.y += Math.sin(sNearIn * Math.PI) * 0.08;
    this.tmpTarget.lerp(this.seatedPose.ankle[nearFoot], sNearRelease);
    this.tmpTarget.addScaledVector(this.tmpSide, side * Math.sin(sNearRelease * Math.PI) * 0.09);

    const seatedNearPole = this.tmpVecB.copy(this.tmpFwd).multiplyScalar(0.72).addScaledVector(this.tmpSide, side * 0.68).setY(0.12).normalize();
    this.tmpPole
      .copy(bodyFwdVec)
      .multiplyScalar(0.86)
      .addScaledVector(this.tmpFwd, 0.25)
      .setY(0.26)
      .normalize()
      .lerp(seatedNearPole, smootherstep(0.38, 0.82, u))
      .normalize();
    this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.046);
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, bodyFwdVec, lerp(-0.04, 0.18, sNearRelease), out);

    // 2) KAKI JAUH (`farFoot`): Arc-Length Uniform Sweep melewati croup belakang langsung turun ke posisi bareback belakang!
    const pushLift = smootherstep(0.18, 0.28, u);
    this.tmpWp0.copy(this.startFootPose.ankle[farFoot]);
    this.tmpWp0.y += pushLift * 0.06;
    this.tmpWp1.copy(pillion).addScaledVector(this.tmpSide, side * 0.44).addScaledVector(this.tmpFwd, -0.22).setY(croupTop.y - 0.10);
    this.tmpWp2.copy(croupTop).addScaledVector(this.tmpSide, -side * 0.08).addScaledVector(this.tmpFwd, -0.28).setY(croupTop.y + 0.08);
    this.tmpWp3.copy(pillion).addScaledVector(this.tmpSide, -side * 0.44).addScaledVector(this.tmpFwd, -0.10).setY(pillion.y - 0.24);
    this.tmpWp4.copy(this.seatedPose.ankle[farFoot]);

    const sFarSwing = weightedSwingEase(0.28, 0.90, u);
    if (u < 0.28) this.tmpTarget.copy(this.tmpWp0);
    else evalCatmull5ArcLength(this.tmpWp0, this.tmpWp1, this.tmpWp2, this.tmpWp3, this.tmpWp4, sFarSwing, this.tmpTarget);

    const croupEnv = smootherstep(0.38, 0.56, u) * (1 - smootherstep(0.68, 0.86, u));
    const poleSideLerp = weightedSwingEase(0.32, 0.78, u);
    const desiredPole = this.tmpVecA
      .copy(this.tmpSide)
      .multiplyScalar(lerp(side * 0.16, -side * 0.78, poleSideLerp))
      .addScaledVector(this.tmpFwd, lerp(0.64, 0.74, poleSideLerp) * (1 - croupEnv * 0.28))
      .setY(0.12 - croupEnv * 0.14)
      .normalize();
    this.farLegPoleS.lerp(desiredPole, 0.28).normalize();
    this.tmpPole.copy(this.farLegPoleS);
    this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, sFarSwing < 0.48 ? side : -side, out, 0.048);
    this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, Math.sin(sFarSwing * Math.PI) * 0.22 + 0.14 * sNearRelease, out);

    // 3) KEDUA TANGAN: Pommel & Cantle -> rearHand geser maju saat kaki lewat -> kedua tangan bertumpu mantap di CANTLE saat duduk belakang!
    const gripPommelNear = this.tmpVecA.copy(pommel).addScaledVector(this.tmpSide, side * 0.07).addScaledVector(this.tmpFwd, 0.08).setY(pommel.y + 0.03);
    const gripCantleSide = this.tmpVecB.copy(cantle).addScaledVector(this.tmpSide, side * 0.08).setY(cantle.y + 0.025);
    const gripPommelFar = new THREE.Vector3().copy(pommel).addScaledVector(this.tmpSide, -side * 0.10).setY(pommel.y + 0.03);

    const sGrab = smootherstep(0.0, 0.18, u);
    const sRearShift = smootherstep(0.36, 0.52, u);
    const sToCantle = smootherstep(0.70, 0.96, u);

    const dstFront = frontHand === 0 ? this.tmpHandL : this.tmpHandR;
    dstFront.lerpVectors(this.startFootPose.hand[frontHand], gripPommelNear, sGrab);
    dstFront.lerp(this.seatedPose.hand[frontHand], sToCantle);

    const dstRear = rearHand === 0 ? this.tmpHandL : this.tmpHandR;
    dstRear.lerpVectors(this.startFootPose.hand[rearHand], gripCantleSide, sGrab);
    dstRear.lerp(gripPommelFar, sRearShift);
    dstRear.y += Math.sin(sRearShift * Math.PI) * 0.05;
    dstRear.lerp(this.seatedPose.hand[rearHand], sToCantle);

    const sCos = Math.cos(worldYaw);
    const sSin = Math.sin(worldYaw);
    this.tmpPoleL.set(sCos * 0.48 - sSin * 0.52, -0.76, -sSin * 0.48 - sCos * 0.52).normalize();
    this.tmpPoleR.set(-sCos * 0.48 - sSin * 0.52, -0.76, sSin * 0.48 - sCos * 0.52).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);

    if (u < 0.08) blendWorldPoses(this.startFootPose, out, smootherstep(0.0, 0.08, u), out);
    else if (u > 0.92) blendWorldPoses(out, this.seatedPose, smootherstep(0.92, 1.0, u), out);
  }

  /**
   * SKENARIO 2 — NAIK SETELAH KARAKTER DEPAN ADA DI KUDA (`mounting_buddy`, `1.48s` — RDR2 Buddy Mount!):
   *  • TANPA menyentuh sanggurdi (sudah dipakai karakter depan)!
   *  • 0.00..0.26: Berdiri samping-belakang -> tangan dalam meraih ULURAN TANGAN PENOLONG karakter depan, tangan luar bertumpu di croup, lutut crouch preload!
   *  • 0.24..0.56: Tolakan kuat dari tanah + tarikan tangan penolong -> pinggul terangkat sejajar puncak croup!
   *  • 0.36..0.86: Ayunan kaki jauh `evalCatmull5ArcLength` mulus melewati belakang croup/ekor sambil kaki dekat meluncur rapi ke panggul belakang!
   *  • 0.78..1.00: Duduk empuk di `pillionSeat`, tangan penolong pengemudi kembali ke kendali, kedua tangan penumpang merangkul pinggang depan!
   */
  private computeMountBuddyPose(
    u: number,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    front: FrontRiderFeedback,
    out: WorldPose
  ) {
    const side = this.activeSide;
    const nearFoot: 0 | 1 = side === 1 ? 0 : 1;
    const farFoot: 0 | 1 = side === 1 ? 1 : 0;
    const frontHand: 0 | 1 = side === 1 ? 0 : 1;
    const rearHand: 0 | 1 = side === 1 ? 1 : 0;

    const hYaw = horseLoco.heading;
    const cs = Math.cos(hYaw);
    const sn = Math.sin(hYaw);
    this.tmpFwd.set(sn, 0, cs);
    this.tmpSide.set(cs, 0, -sn);

    const pillion = this.anchors.pillionSeat;
    const croupTop = this.anchors.croupTop;

    const weightBell = Math.sin(smootherstep(0.24, 0.90, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * 3.8 * weightBell, 0.020 * weightBell);

    const horseShiftX = horseLoco.x - this.mountStartHorseX;
    const horseShiftZ = horseLoco.z - this.mountStartHorseZ;
    const startPelvisX = this.startFootPose.pelvis.x + horseShiftX;
    const startPelvisZ = this.startFootPose.pelvis.z + horseShiftZ;

    const faceCroupYaw = wrapAngle(hYaw - side * 1.18);
    const uCrouch = bellC2(clamp(u / 0.28, 0, 1));
    const uVaultRise = smootherstep(0.22, 0.56, u);
    const uSlideSeat = smootherstep(0.46, 0.86, u);
    const uSitDown = smootherstep(0.72, 0.96, u);
    const sitCushion = bellC2(clamp((u - 0.86) / 0.14, 0, 1)) * 0.022;

    const edgeVaultX = pillion.x + this.tmpSide.x * (side * 0.34) - this.tmpFwd.x * 0.03;
    const edgeVaultZ = pillion.z + this.tmpSide.z * (side * 0.34) - this.tmpFwd.z * 0.03;
    const vaultPeakY = this.seatedPose.pelvis.y + 0.115;

    const px = lerp(lerp(startPelvisX, edgeVaultX, uVaultRise), this.seatedPose.pelvis.x, uSlideSeat);
    const pz = lerp(lerp(startPelvisZ, edgeVaultZ, uVaultRise), this.seatedPose.pelvis.z, uSlideSeat);
    const py =
      lerp(
        lerp(this.startFootPose.pelvis.y - uCrouch * 0.085, vaultPeakY, uVaultRise),
        this.seatedPose.pelvis.y,
        uSitDown
      ) - sitCushion;

    out.groundY = horseLoco.groundY;
    out.pelvis.set(px, py, pz);

    const yawToMount = this.startYaw + wrapAngle(faceCroupYaw - this.startYaw) * smootherstep(0.0, 0.18, u);
    const worldYaw = wrapAngle(yawToMount + wrapAngle(hYaw - yawToMount) * smootherstep(0.32, 0.80, u));
    const leanBell = smootherstep(0.18, 0.44, u) * (1 - smootherstep(0.74, 0.96, u));
    const pitchFwd = lerp(0.08, this.smoothLeanRad, smootherstep(0.76, 1.0, u)) + leanBell * 0.46;
    const roll = -side * leanBell * 0.11;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, lerp(0.05, 0.04, u) + leanBell * 0.10, 0, out.headQ);
    rebuildDerivedJoints(out);

    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));

    // 1) KAKI DEKAT (`nearFoot`): Menolak kuat dari tanah (`0..0.28`), lalu terangkat bersih ke sisi croup belakang (0% menyentuh sanggurdi pengemudi!) -> posisi bareback!
    const startNear = this.startFootPose.ankle[nearFoot].clone();
    startNear.x += horseShiftX;
    startNear.z += horseShiftZ;
    const tuckNear = this.tmpVecA
      .copy(pillion)
      .addScaledVector(this.tmpSide, side * 0.44)
      .addScaledVector(this.tmpFwd, -0.06)
      .setY(pillion.y - 0.36);

    const sNearLift = smootherstep(0.24, 0.56, u);
    const sNearSettle = smootherstep(0.58, 0.92, u);
    this.tmpTarget.lerpVectors(startNear, tuckNear, sNearLift);
    this.tmpTarget.lerp(this.seatedPose.ankle[nearFoot], sNearSettle);

    const seatedNearPole = this.tmpVecB.copy(this.tmpFwd).multiplyScalar(0.72).addScaledVector(this.tmpSide, side * 0.68).setY(0.12).normalize();
    this.tmpPole
      .copy(bodyFwdVec)
      .multiplyScalar(0.84)
      .addScaledVector(this.tmpSide, side * 0.38)
      .setY(0.22)
      .normalize()
      .lerp(seatedNearPole, smootherstep(0.46, 0.88, u))
      .normalize();
    this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.048);
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, bodyFwdVec, 0.18 + Math.sin(sNearLift * Math.PI) * 0.16, out);

    // 2) KAKI JAUH (`farFoot`): Arc-Length Uniform High Rear Croup Sweep (`0.30..0.88`, kecepatan konstan, 0% menyentuh ekor/bokong/pengemudi!)
    const startFar = this.startFootPose.ankle[farFoot].clone();
    startFar.x += horseShiftX;
    startFar.z += horseShiftZ;
    this.tmpWp0.copy(startFar);
    this.tmpWp0.y += smootherstep(0.22, 0.32, u) * 0.08;
    this.tmpWp1.copy(pillion).addScaledVector(this.tmpSide, side * 0.46).addScaledVector(this.tmpFwd, -0.26).setY(croupTop.y - 0.06);
    this.tmpWp2.copy(croupTop).addScaledVector(this.tmpSide, -side * 0.06).addScaledVector(this.tmpFwd, -0.32).setY(croupTop.y + 0.10);
    this.tmpWp3.copy(pillion).addScaledVector(this.tmpSide, -side * 0.46).addScaledVector(this.tmpFwd, -0.14).setY(pillion.y - 0.22);
    this.tmpWp4.copy(this.seatedPose.ankle[farFoot]);

    const sFarSwing = weightedSwingEase(0.30, 0.88, u);
    if (u < 0.30) this.tmpTarget.copy(this.tmpWp0);
    else evalCatmull5ArcLength(this.tmpWp0, this.tmpWp1, this.tmpWp2, this.tmpWp3, this.tmpWp4, sFarSwing, this.tmpTarget);

    const croupEnv = smootherstep(0.40, 0.58, u) * (1 - smootherstep(0.70, 0.86, u));
    const poleSideLerp = weightedSwingEase(0.34, 0.80, u);
    const desiredPole = this.tmpVecA
      .copy(this.tmpSide)
      .multiplyScalar(lerp(side * 0.18, -side * 0.78, poleSideLerp))
      .addScaledVector(this.tmpFwd, lerp(0.60, 0.74, poleSideLerp) * (1 - croupEnv * 0.26))
      .setY(0.14 - croupEnv * 0.14)
      .normalize();
    this.farLegPoleS.lerp(desiredPole, 0.28).normalize();
    this.tmpPole.copy(this.farLegPoleS);
    this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, sFarSwing < 0.48 ? side : -side, out, 0.048);
    this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, Math.sin(sFarSwing * Math.PI) * 0.22 + 0.14 * sNearSettle, out);

    // 3) KEDUA TANGAN + JABAT TANGAN PENOLONG DENGAN KARAKTER DEPAN!
    const driverShoulderIdx: 0 | 1 = side === 1 ? 0 : 1;
    const driverSh = front.pose.shoulder[driverShoulderIdx];
    const claspPt = this.tmpVecA
      .copy(driverSh)
      .addScaledVector(this.tmpSide, side * 0.22)
      .addScaledVector(this.tmpFwd, -0.18)
      .setY(lerp(driverSh.y - 0.22, driverSh.y - 0.06, uVaultRise));
    // Kirim titik genggam ke Pengemudi Depan agar tangan penolongnya pas bertemu di pergelangan penumpang!
    this.helpBlendOut = smootherstep(0.04, 0.22, u) * (1 - smootherstep(0.60, 0.78, u));
    this.helpTargetOut.copy(claspPt);

    const croupBraceNear = this.tmpVecB.copy(croupTop).addScaledVector(this.tmpSide, side * 0.14).addScaledVector(this.tmpFwd, -0.02).setY(croupTop.y + 0.03);
    const driverOtherShoulder = new THREE.Vector3()
      .copy(front.pose.shoulder[side === 1 ? 1 : 0])
      .addScaledVector(this.tmpSide, -side * 0.04)
      .addScaledVector(this.tmpFwd, -0.04);

    const sGrab = smootherstep(0.0, 0.20, u);
    const sRearShift = smootherstep(0.46, 0.66, u);
    const sToWaist = smootherstep(0.74, 0.96, u);

    const startHFront = this.startFootPose.hand[frontHand].clone();
    startHFront.x += horseShiftX;
    startHFront.z += horseShiftZ;
    const dstFront = frontHand === 0 ? this.tmpHandL : this.tmpHandR;
    dstFront.lerpVectors(startHFront, claspPt, sGrab);
    dstFront.lerp(this.seatedPose.hand[frontHand], sToWaist);

    const startHRear = this.startFootPose.hand[rearHand].clone();
    startHRear.x += horseShiftX;
    startHRear.z += horseShiftZ;
    const dstRear = rearHand === 0 ? this.tmpHandL : this.tmpHandR;
    dstRear.lerpVectors(startHRear, croupBraceNear, sGrab);
    dstRear.lerp(driverOtherShoulder, sRearShift);
    dstRear.lerp(this.seatedPose.hand[rearHand], sToWaist);

    const sCos = Math.cos(worldYaw);
    const sSin = Math.sin(worldYaw);
    this.tmpPoleL.set(sCos * 0.50 - sSin * 0.50, -0.74, -sSin * 0.50 - sCos * 0.50).normalize();
    this.tmpPoleR.set(-sCos * 0.50 - sSin * 0.50, -0.74, sSin * 0.50 - sCos * 0.50).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);

    if (u < 0.08) blendWorldPoses(this.startFootPose, out, smootherstep(0.0, 0.08, u), out);
    else if (u > 0.92) blendWorldPoses(out, this.seatedPose, smootherstep(0.92, 1.0, u), out);
  }

  /**
   * SKENARIO 3 (`dismounting_first`, depan masih duduk) & SKENARIO 4B (`dismounting_after`, depan sudah kosong):
   *  • Bila `frontPresent` (`dismounting_first`): tangan depan menumpu BAHU/PUNGGUNG pengemudi, tangan belakang di croup, condong moderat (`+18°`) tanpa menembus punggung depan -> ayun kaki arc-length lewat belakang -> dorong lepas menjauh!
   *  • Bila `!frontPresent` (`dismounting_after`): pelana depan kosong -> kedua tangan menumpu bebas di POMMEL & CANTLE, condong lega ke depan (`+34°`) -> ayun kaki arc-length lewat belakang -> meluncur turun terkendali!
   */
  private computeRearDismountPose(
    u: number,
    frontPresent: boolean,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    front: FrontRiderFeedback,
    out: WorldPose
  ) {
    const side = this.activeSide;
    const nearFoot: 0 | 1 = side === 1 ? 0 : 1;
    const farFoot: 0 | 1 = side === 1 ? 1 : 0;
    const frontHand: 0 | 1 = side === 1 ? 0 : 1;

    const hYaw = horseLoco.heading;
    const cs = Math.cos(hYaw);
    const sn = Math.sin(hYaw);
    this.tmpFwd.set(sn, 0, cs);
    this.tmpSide.set(cs, 0, -sn);

    const pillion = this.anchors.pillionSeat;
    const pommel = this.anchors.pommel;
    const cantle = this.anchors.cantle;
    const croupTop = this.anchors.croupTop;
    const landStand = this.dismountStandPose;

    const weightBell = Math.sin(smootherstep(0.0, 0.62, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * 3.4 * weightBell, 0.017 * weightBell);

    const detachU = 0.48;
    const uToEdge = smootherstep(0.06, detachU, u);
    const armLift = Math.sin(smootherstep(0.06, 0.50, u) * Math.PI) * 0.055;
    const tDrop = clamp((u - detachU) / (0.85 - detachU), 0, 1);
    const gravFrac = 0.24 * tDrop + 0.76 * tDrop * tDrop;
    const horizOut = smootherstep(0.46, 0.85, u);
    const landDip = bellC2(clamp((u - 0.82) / 0.18, 0, 1)) * 0.115;

    const fwdShift = frontPresent ? -0.02 : 0.08 * uToEdge;
    const liveEdgeX = pillion.x + this.tmpSide.x * (side * 0.34 * uToEdge) + this.tmpFwd.x * fwdShift;
    const liveEdgeZ = pillion.z + this.tmpSide.z * (side * 0.34 * uToEdge) + this.tmpFwd.z * fwdShift;
    const liveEdgeY = pillion.y + 0.132 + armLift;
    const detachBaseX = this.dismountDetached ? this.dismountDetachPos.x : liveEdgeX;
    const detachBaseZ = this.dismountDetached ? this.dismountDetachPos.z : liveEdgeZ;
    const detachBaseY = this.dismountDetached ? this.dismountDetachPos.y : liveEdgeY;

    let px: number;
    let pz: number;
    if (u < detachU) {
      px = liveEdgeX;
      pz = liveEdgeZ;
    } else if (this.dismountMoving && this.dismountDetached) {
      const sideClear = horizOut * 0.56;
      px = this.dismountFreeX + this.dismountSideBaseX * sideClear;
      pz = this.dismountFreeZ + this.dismountSideBaseZ * sideClear;
    } else {
      px = lerp(detachBaseX, landStand.pelvis.x, horizOut);
      pz = lerp(detachBaseZ, landStand.pelvis.z, horizOut);
    }
    const groundAtP = horseLoco.terrain.heightAt(px, pz, horseLoco.groundY);
    const targetPelvisY = this.dismountMoving ? groundAtP + DIM.ankleH + DIM.L : landStand.pelvis.y;
    const py = (u < detachU ? liveEdgeY : lerp(detachBaseY, targetPelvisY, gravFrac)) - landDip;

    out.groundY = lerp(horseLoco.groundY, groundAtP, smootherstep(0.48, 0.85, u));
    out.pelvis.set(px, py, pz);

    const faceHorseYaw = wrapAngle(hYaw - side * 1.10);
    const worldYaw =
      u < 0.54
        ? wrapAngle(hYaw + wrapAngle(faceHorseYaw - hYaw) * smootherstep(0.08, 0.52, u))
        : wrapAngle(faceHorseYaw + wrapAngle(this.dismountYaw - faceHorseYaw) * smootherstep(0.54, 0.94, u));

    const leanMax = frontPresent ? 0.32 : 0.58;
    const armShiftLean = smootherstep(0.06, 0.26, u) * (1 - smootherstep(0.54, 0.78, u)) * leanMax;
    const landAbsorbLean = bellC2(clamp((u - 0.80) / 0.20, 0, 1)) * 0.25;
    const pitchFwd = lerp(this.smoothLeanRad, 0.0, smootherstep(0.56, 0.96, u)) + armShiftLean + landAbsorbLean;
    const roll = lerp(this.smoothRollRad, 0, smootherstep(0.0, 0.84, u)) - side * Math.sin(horizOut * Math.PI) * 0.08;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, pitchFwd * 0.30, 0, out.headQ);
    rebuildDerivedJoints(out);

    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));
    const wCos = Math.cos(worldYaw);
    const wSin = Math.sin(worldYaw);

    const dynNearLand = new THREE.Vector3(
      px + (nearFoot === 0 ? 1 : -1) * DIM.hipHalf * wCos,
      groundAtP + DIM.ankleH,
      pz - (nearFoot === 0 ? 1 : -1) * DIM.hipHalf * wSin
    );
    const dynFarLand = new THREE.Vector3(
      px + (farFoot === 0 ? 1 : -1) * DIM.hipHalf * wCos,
      groundAtP + DIM.ankleH,
      pz - (farFoot === 0 ? 1 : -1) * DIM.hipHalf * wSin
    );
    const targetNearLand = this.dismountMoving ? dynNearLand : landStand.ankle[nearFoot];
    const targetFarLand = this.dismountMoving ? dynFarLand : landStand.ankle[farFoot];

    // 1) KAKI DEKAT (`nearFoot`): Bergeser bebas dari sisi belakang kuda -> meluncur turun ke tanah (`0.46..0.85`)!
    const clearNear = this.tmpVecA
      .copy(this.seatedPose.ankle[nearFoot])
      .addScaledVector(this.tmpSide, side * 0.14)
      .addScaledVector(this.tmpFwd, -0.06);
    const sClearNear = smootherstep(0.0, 0.24, u);
    const sDropNear = clamp((u - 0.46) / 0.39, 0, 1);
    const dropNearGrav = 0.22 * sDropNear + 0.78 * sDropNear * sDropNear;
    this.tmpTarget.lerpVectors(this.seatedPose.ankle[nearFoot], clearNear, sClearNear);
    this.tmpTarget.lerp(targetNearLand, dropNearGrav);
    if (!this.dismountMoving && u >= 0.85) this.tmpTarget.copy(targetNearLand);

    const uPoleLand = smootherstep(0.52, 0.86, u);
    this.tmpPole
      .copy(this.tmpFwd)
      .multiplyScalar(lerp(0.62, 0.12, uPoleLand))
      .addScaledVector(this.tmpSide, side * lerp(0.55, 0.05, uPoleLand))
      .addScaledVector(bodyFwdVec, lerp(0.25, 0.96, uPoleLand))
      .setY(0.12)
      .normalize();
    this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.046);
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, bodyFwdVec, Math.sin(sDropNear * Math.PI) * 0.22, out);

    // 2) KAKI JAUH (`farFoot`): Arc-Length Uniform Sweep melewati belakang croup/ekor (`0.08..0.64`) -> turun mulus ke tanah!
    const descentJoinFar = new THREE.Vector3(
      lerp(pillion.x + this.tmpSide.x * (side * 0.54), targetFarLand.x, 0.48),
      lerp(pillion.y - 0.52, targetFarLand.y, 0.52),
      lerp(pillion.z + this.tmpSide.z * (side * 0.54), targetFarLand.z, 0.48)
    );
    this.tmpWp0.copy(this.seatedPose.ankle[farFoot]);
    this.tmpWp1.copy(pillion).addScaledVector(this.tmpSide, -side * 0.44).addScaledVector(this.tmpFwd, -0.22).setY(croupTop.y - 0.08);
    this.tmpWp2.copy(croupTop).addScaledVector(this.tmpSide, side * 0.10).addScaledVector(this.tmpFwd, -0.30).setY(croupTop.y + 0.09);
    this.tmpWp3.copy(pillion).addScaledVector(this.tmpSide, side * 0.52).addScaledVector(this.tmpFwd, -0.14).setY(pillion.y - 0.24);
    this.tmpWp4.copy(descentJoinFar);

    const sSwing = weightedSwingEase(0.08, 0.64, u);
    const sFarLand = clamp((u - 0.56) / 0.29, 0, 1);
    evalCatmull5ArcLength(this.tmpWp0, this.tmpWp1, this.tmpWp2, this.tmpWp3, this.tmpWp4, sSwing, this.tmpTarget);
    this.tmpTarget.lerp(targetFarLand, 0.25 * sFarLand + 0.75 * sFarLand * sFarLand);
    if (!this.dismountMoving && u >= 0.85) this.tmpTarget.copy(targetFarLand);

    const croupDisEnv = smootherstep(0.14, 0.30, u) * (1 - smootherstep(0.42, 0.58, u));
    const poleToFlank = weightedSwingEase(0.20, 0.58, u);
    const desiredPole = this.tmpVecA
      .copy(this.tmpFwd)
      .multiplyScalar(lerp(lerp(0.45, 0.62, poleToFlank), 0.12, uPoleLand))
      .addScaledVector(this.tmpSide, side * lerp(lerp(-0.78, 0.72, poleToFlank), 0.05, uPoleLand))
      .addScaledVector(bodyFwdVec, lerp(lerp(0.15, 0.25, poleToFlank), 0.96, uPoleLand))
      .setY(0.12 - croupDisEnv * 0.14)
      .normalize();
    this.farLegPoleS.lerp(desiredPole, 0.28).normalize();
    this.tmpPole.copy(this.farLegPoleS);
    this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, sSwing < 0.46 ? -side : side, out, 0.048);
    this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, Math.sin(sSwing * Math.PI) * 0.20 + Math.sin(sFarLand * Math.PI) * 0.16, out);

    // 3) KEDUA TANGAN PENYEIMBANG:
    //  • Skenario 3 (`frontPresent`): tangan depan menumpu bahu belakang pengemudi, tangan belakang di cantle/croup!
    //  • Skenario 4B (`!frontPresent`): pelana kosong -> tangan depan ke pommel/depan, tangan belakang ke puncak cantle!
    const braceFront = frontPresent
      ? this.tmpVecA
          .copy(front.pose.shoulder[side === 1 ? 0 : 1])
          .addScaledVector(this.tmpFwd, -0.05)
          .addScaledVector(this.tmpSide, side * 0.03)
      : this.tmpVecA
          .copy(pommel)
          .addScaledVector(this.tmpSide, side * 0.08)
          .setY(pommel.y + 0.03);
    const braceRear = frontPresent
      ? this.tmpVecB.copy(cantle).addScaledVector(this.tmpSide, -side * 0.06).setY(cantle.y + 0.03)
      : this.tmpVecB.copy(cantle).addScaledVector(this.tmpSide, side * 0.06).setY(cantle.y + 0.03);

    const sGrip = smootherstep(0.0, 0.16, u);
    const sRelease = smootherstep(0.64, 0.88, u);
    const dipFrac = landDip / 0.115;

    for (let i = 0; i < 2; i++) {
      const sH = i === 0 ? 1 : -1;
      const gripPt = i === frontHand ? braceFront : braceRear;
      const dstH = i === 0 ? this.tmpHandL : this.tmpHandR;
      const endH = this.dismountMoving
        ? new THREE.Vector3(px + (DIM.shoulderHalf + 0.05) * wCos * sH + wSin * 0.10, py - 0.04, pz - (DIM.shoulderHalf + 0.05) * wSin * sH + wCos * 0.10)
        : landStand.hand[i];
      dstH.lerpVectors(this.dismountStartPose.hand[i], gripPt, sGrip);
      dstH.lerp(endH, sRelease);
      dstH.x += (wCos * sH * 0.08 + wSin * 0.16) * dipFrac;
      dstH.y -= landDip * 0.90;
      dstH.z += (-wSin * sH * 0.08 + wCos * 0.16) * dipFrac;
      horseModel.pushPointOutsideHorseBody(dstH, 0.04, side);
    }

    this.tmpPoleL.set(wCos * 0.48 - wSin * 0.55, -0.76, -wSin * 0.48 - wCos * 0.55).normalize();
    this.tmpPoleR.set(-wCos * 0.48 - wSin * 0.55, -0.76, wSin * 0.48 - wCos * 0.55).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);

    if (u < 0.08 && !this.dismountMoving) blendWorldPoses(this.dismountStartPose, out, smootherstep(0.0, 0.08, u), out);
    else if (u > 0.92 && !this.dismountMoving) blendWorldPoses(out, landStand, smootherstep(0.92, 1.0, u), out);
  }

  step(
    dt: number,
    humanLoco: Locomotion,
    humanRig: Rig,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    front: FrontRiderFeedback
  ) {
    if (!this.isActive) {
      this.helpBlendOut = 0;
      horseModel.setPassengerBedrollClearance(false);
      return;
    }

    horseModel.setPassengerBedrollClearance(true);
    humanRig.face.update(dt);
    copyWorldPose(this.prevPose, this.curPose);

    this.computeSeatedPillionPose(dt, horseLoco, horseModel, front, this.seatedPose);

    if (this.state === 'mounting_first' || this.state === 'mounting_buddy') {
      this.timer += dt;
      const isBuddy = this.state === 'mounting_buddy';
      const dur = isBuddy ? MOUNT_BUDDY_DURATION : MOUNT_FIRST_DURATION;
      const u = clamp(this.timer / dur, 0, 1);

      if (isBuddy) {
        this.computeMountBuddyPose(u, horseLoco, horseModel, front, this.curPose);
      } else {
        this.helpBlendOut = 0;
        this.computeMountFirstPose(u, horseLoco, horseModel, this.curPose);
      }

      if (u >= 1) {
        this.state = 'mounted';
        this.helpBlendOut = 0;
        this.curBodyYaw = horseLoco.heading;
        copyWorldPose(this.curPose, this.seatedPose);
      }
    } else if (this.state === 'mounted') {
      this.helpBlendOut = 0;
      this.curBodyYaw = horseLoco.heading;
      copyWorldPose(this.curPose, this.seatedPose);
    } else if (this.state === 'dismounting_first' || this.state === 'dismounting_after') {
      this.helpBlendOut = 0;
      this.timer += dt;
      const frontPresent = this.state === 'dismounting_first';
      const dur = frontPresent ? DISMOUNT_FIRST_DURATION : DISMOUNT_AFTER_DURATION;
      const u = clamp(this.timer / dur, 0, 1);
      const detachU = 0.48;

      if (!this.dismountDetached && u >= detachU) {
        this.dismountDetached = true;
        this.dismountDetachPos.copy(this.curPose.pelvis);
        this.dismountFreeX = this.curPose.pelvis.x;
        this.dismountFreeZ = this.curPose.pelvis.z;
        const csH = Math.cos(horseLoco.heading);
        const snH = Math.sin(horseLoco.heading);
        this.dismountSideBaseX = csH * this.activeSide;
        this.dismountSideBaseZ = -snH * this.activeSide;
        if (this.dismountMoving) {
          this.dismountVelX = horseLoco.vx;
          this.dismountVelZ = horseLoco.vz;
        } else {
          this.dismountVelX = 0;
          this.dismountVelZ = 0;
        }
      } else if (this.dismountDetached && this.dismountMoving) {
        const drag = Math.exp(-dt * 0.45);
        this.dismountVelX *= drag;
        this.dismountVelZ *= drag;
        this.dismountFreeX += this.dismountVelX * dt;
        this.dismountFreeZ += this.dismountVelZ * dt;
      }

      this.computeRearDismountPose(u, frontPresent, horseLoco, horseModel, front, this.curPose);

      if (u >= 1) {
        this.state = 'unmounted';
        horseModel.setPassengerBedrollClearance(false);
        const p = this.dismountMoving ? this.curPose : this.dismountStandPose;
        const fx = this.dismountMoving ? p.pelvis.x : this.dismountLandX;
        const fz = this.dismountMoving ? p.pelvis.z : this.dismountLandZ;
        const fy = horseLoco.terrain.heightAt(fx, fz, horseLoco.groundY);
        humanLoco.handoffFromExternal({
          x: fx,
          z: fz,
          y: fy,
          vx: this.dismountMoving ? this.dismountVelX : 0,
          vz: this.dismountMoving ? this.dismountVelZ : 0,
          heading: this.curBodyYaw,
          leftAnkle: { x: p.ankle[0].x, z: p.ankle[0].z },
          rightAnkle: { x: p.ankle[1].x, z: p.ankle[1].z },
        });
        humanActions.state = 'grounded';
        copyWorldPose(humanActions.curWorldPose, p);
        copyWorldPose(humanActions.prevWorldPose, p);
        writeWorldPoseToRig(p, humanLoco, humanRig);
        return;
      }
    }

    humanLoco.x = this.curPose.pelvis.x;
    humanLoco.z = this.curPose.pelvis.z;
    humanLoco.groundS.value = this.curPose.groundY;
    humanLoco.heading = this.curBodyYaw;
    humanLoco.vx = horseLoco.vx;
    humanLoco.vz = horseLoco.vz;
    copyWorldPose(humanActions.prevWorldPose, this.prevPose);
    copyWorldPose(humanActions.curWorldPose, this.curPose);
    writeWorldPoseToRig(this.curPose, humanLoco, humanRig);
  }
}
