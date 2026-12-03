/**
 * horseRider.ts — Animasi Prosedural Pengendara Kuda Natural & Halus C² ala RDR2 (`Rigmo Max`).
 *
 * Prinsip Anatomi & Fisika yang Dijaga Ketat (0 Pop, 0 Lutut Terbalik, 0 Tangan Ayam, 0 Melayang):
 *   • Seluruh siku (`elbow pole`) menghadap alami ke BAWAH-BELAKANG (`-Y`) mengikuti gravitasi.
 *   • Saat badan rebah di atas punggung kuda & kaki kanan mengayun melewati bokong, tempurung lutut (`knee pole`)
 *     menghadap alami ke BAWAH-SAMPING (`-Y`), sehingga kaki melengkung mulus manusiawi (tidak pernah patah ke atas!).
 *   • Dudukan pinggul (`pelvis`) pas menempel di lekuk kulit pelana (`seat.y + 0.125m`) dengan lutut menekuk ~75°.
 *   • Seluruh transisi memakai kurva C¹/C² mulus (`0.5 - 0.5*cos`) tanpa fungsi tangga (`?:` / `Math.abs`) yang membuat kedutan!
 */
import * as THREE from 'three';
import type { ActionMachine } from './actionMachine';
import { DIM } from './dims';
import type { HorseLocomotion } from './horseLocomotion';
import type { HorseModel } from './horseModel';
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
const MOUNT_DURATION = 1.28;
const DISMOUNT_REAR_DURATION = 0.98;
const DISMOUNT_FRONT_SLIDE_DURATION = 1.14;
const REIN_SNAP_DURATION = 0.50;

/** Jangkauan langsung ke sanggurdi (`<= 0.46m`) agar saat berdiri di samping kuda langsung naik mulus tanpa jeda langkah kecil! */
export const DIRECT_STIRRUP_REACH = 0.46;
/** Batas radius dekat di mana koboi berjalan menghampiri kuda yang menunggu (di atas ini -> panggil 90% kuda : 10% manusia!). */
export const MOUNT_INTERACT_RADIUS = 4.0;

export type RideState = 'unmounted' | 'approaching' | 'mounting' | 'mounted' | 'dismounting';
export type DismountVariant = 'rear_hop' | 'front_slide';

/** Kurva lonceng C² mulus `0 -> 1 -> 0` tanpa sudut tajam (`0.5 - 0.5 * cos(2πt)`). */
function bellC2(t: number): number {
  const u = clamp(t, 0, 1);
  return 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
}

/** Kurva S quintic C² mulus (`6t⁵ - 15t⁴ + 10t³`). */
function smootherstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export class HorseMountController {
  state: RideState = 'unmounted';
  private timer = 0;
  private approachTimeout = 0;
  private isFarRendezvous = false;
  /** Sisi naik/turun: +1 = sisi kiri kuda (+X lokal), -1 = sisi kanan kuda (-X lokal) */
  private activeSide: 1 | -1 = 1;
  /** Variasi turun kuda aktif (`rear_hop` = ayun belakang + loncat; `front_slide` = condong belakang + ayun depan kepala sambil muter + prosotan) */
  dismountVariant: DismountVariant = 'rear_hop';
  /** Opsional untuk pengujian deterministik; bila `null` dipilih acak seimbang setiap kali turun kuda */
  forceNextDismountVariant: DismountVariant | null = null;
  private lastDismountVariant: DismountVariant | null = null;
  private sameDismountStreak = 0;
  private curBodyYaw = 0;
  private farLegPoleS = new THREE.Vector3(0, 0.2, 1);

  private startFootPose: WorldPose = createWorldPose();
  private startYaw = 0;
  private seatedPose: WorldPose = createWorldPose();
  private dismountStartPose: WorldPose = createWorldPose();
  private dismountStandPose: WorldPose = createWorldPose();

  readonly prevRiderPose: WorldPose = createWorldPose();
  readonly curRiderPose: WorldPose = createWorldPose();

  private dismountLandX = 0;
  private dismountLandZ = 0;
  private dismountLandY = 0;
  private dismountYaw = 0;

  // Pegas sekunder pinggul pengendara di atas pelana
  private riderBounceY = 0;
  private riderBounceVel = 0;
  private prevSeatY = 0;
  private seatInit = false;

  // State Memacu Kuda (`RDR2 Two-Hand Rein Snap & Smooth Heel Spur`)
  private spurHeld = false;
  private spurSnapTimer = 0;
  private mountedTime = 0;
  private calmMountedTimer = 0;
  private smoothLeanRad = 5 * DEG2RAD;
  private smoothRollRad = 0;
  private smoothTwistRad = 0;

  private anchors = {
    seat: new THREE.Vector3(),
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
  private tmpFwd = new THREE.Vector3();
  private tmpSide = new THREE.Vector3();
  private tmpUp = new THREE.Vector3(0, 1, 0);
  private tmpPole = new THREE.Vector3();
  private tmpTarget = new THREE.Vector3();
  private tmpGripFront = new THREE.Vector3();
  private tmpGripRear = new THREE.Vector3();
  private tmpFootNear = new THREE.Vector3();
  private tmpHandL = new THREE.Vector3();
  private tmpHandR = new THREE.Vector3();
  private tmpPoleL = new THREE.Vector3();
  private tmpPoleR = new THREE.Vector3();
  private tmpQYaw = new THREE.Quaternion();
  private tmpQLocal = new THREE.Quaternion();
  private tmpShinDown = new THREE.Vector3();
  private tmpMidLeg = new THREE.Vector3();
  private tmpKneeAnt = new THREE.Vector3();
  private tmpFootDir = new THREE.Vector3();

  get isActive(): boolean {
    return this.state === 'mounting' || this.state === 'mounted' || this.state === 'dismounting';
  }

  get isApproaching(): boolean {
    return this.state === 'approaching';
  }

  get isMounted(): boolean {
    return this.state === 'mounted';
  }

  /** Dipanggil saat pemain menekan `Shift` di atas kuda -> memicu hentakan tali kendali dua tangan & jepitan tumit ala Arthur Morgan! */
  triggerSpurBurst() {
    if (this.state === 'mounted' && this.spurSnapTimer <= 0.08) {
      this.spurSnapTimer = REIN_SNAP_DURATION;
      this.calmMountedTimer = 0;
    }
  }

  /** Dipanggil tiap frame dari `engine.ts` untuk status tahan `Shift` + arah maju. */
  setSpurState(shiftMovingForward: boolean) {
    if (shiftMovingForward && !this.spurHeld && this.state === 'mounted') {
      this.spurSnapTimer = REIN_SNAP_DURATION;
    }
    this.spurHeld = shiftMovingForward;
    if (shiftMovingForward) {
      this.calmMountedTimer = 0;
    }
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

  /**
   * Menetapkan orientasi sepatu (`ankle -> toe`) yang 100% terikat secara anatomis ke engsel lutut manusia:
   *  • Arah jari kaki (`ant`) diproyeksikan tegak lurus terhadap tulang kering (`shinDown = ankle - knee`)
   *    searah tonjolan tempurung lutut (`knee - mid(hip, ankle)` / `poleUsed`), sehingga sepatu TIDAK PERNAH
   *    terputar terbalik ke belakang betis!
   *  • Sudut pergelangan kaki dijaga alami (`90° + plantarRad`, ~90° saat menapak & ~106° rileks saat mengayun di udara),
   *    dan komponen vertikal dibatasi (`footDir.y <= 0.06`) agar ujung sepatu TIDAK PERNAH mencuat ke langit!
   */
  private setAnatomicalFootToe(
    legIdx: 0 | 1,
    poleUsed: THREE.Vector3,
    fallbackFwd: THREE.Vector3,
    plantarRad: number,
    out: WorldPose
  ) {
    this.tmpShinDown.subVectors(out.ankle[legIdx], out.knee[legIdx]);
    if (this.tmpShinDown.lengthSq() < 1e-8) {
      this.tmpShinDown.set(0, -1, 0);
    } else {
      this.tmpShinDown.normalize();
    }

    this.tmpMidLeg.addVectors(out.hip[legIdx], out.ankle[legIdx]).multiplyScalar(0.5);
    this.tmpKneeAnt.subVectors(out.knee[legIdx], this.tmpMidLeg);
    const bulgeLen = this.tmpKneeAnt.length();
    if (bulgeLen > 1e-4) {
      this.tmpKneeAnt.multiplyScalar(1 / bulgeLen);
      // Saat lutut hampir lurus, padukan mulus dengan `poleUsed`
      const straightBlend = smoothstep(0.08, 0.015, bulgeLen);
      if (straightBlend > 0) {
        this.tmpKneeAnt.lerp(poleUsed, straightBlend).normalize();
      }
    } else {
      this.tmpKneeAnt.copy(poleUsed);
    }

    // Komponen anterior tegak lurus terhadap tulang kering `shinDown`
    this.tmpKneeAnt.addScaledVector(this.tmpShinDown, -this.tmpKneeAnt.dot(this.tmpShinDown));
    if (this.tmpKneeAnt.lengthSq() < 1e-6) {
      this.tmpKneeAnt.copy(fallbackFwd).addScaledVector(this.tmpShinDown, -fallbackFwd.dot(this.tmpShinDown));
    }
    if (this.tmpKneeAnt.lengthSq() < 1e-6) {
      this.tmpKneeAnt.set(0, 0, 1);
    } else {
      this.tmpKneeAnt.normalize();
    }

    let theta = clamp(plantarRad, -0.16, 0.78);
    // Bila betis terayun tinggi sehingga sisi depan betis agak menghadap atas (`tmpKneeAnt.y > 0`),
    // luruskan punggung kaki secara alami pada poros engselnya (`plantarflexion` hingga +45° ke arah `shinDown`) agar ujung sepatu tetap mendatar!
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

  /** Titik berdiri rapat tepat di depan sanggurdi kiri (+1) atau kanan (-1) sehingga tangan & kaki langsung sampai tanpa meluncur! */
  getBestStirrupSpot(
    humanX: number,
    humanZ: number,
    horseLoco: HorseLocomotion,
    terrain: Terrain
  ): { x: number; z: number; side: 1 | -1; distToSpot: number } {
    const cs = Math.cos(horseLoco.heading);
    const sn = Math.sin(horseLoco.heading);
    const dx = humanX - horseLoco.x;
    const dz = humanZ - horseLoco.z;
    const preferSide: 1 | -1 = dx * cs - dz * sn >= 0 ? 1 : -1;
    const order: [1 | -1, 1 | -1] = [preferSide, preferSide === 1 ? -1 : 1];

    let chosenX = horseLoco.x + cs * preferSide * 0.66 - sn * 0.04;
    let chosenZ = horseLoco.z - sn * preferSide * 0.66 - cs * 0.04;
    let chosenSide: 1 | -1 = preferSide;

    for (const s of order) {
      const sx = horseLoco.x + cs * s * 0.66 - sn * 0.04;
      const sz = horseLoco.z - sn * s * 0.66 - cs * 0.04;
      terrain.refY = horseLoco.groundY;
      const c1 = terrain.collideCircle(sx, sz, 0.28);
      const c2 = terrain.collideElevatedBoxes(c1.x, c1.z, 0.28, horseLoco.groundY, 0.42);
      if (Math.hypot(c2.x - sx, c2.z - sz) < 0.12) {
        chosenX = c2.x;
        chosenZ = c2.z;
        chosenSide = s;
        break;
      }
    }
    return {
      x: chosenX,
      z: chosenZ,
      side: chosenSide,
      distToSpot: Math.hypot(humanX - chosenX, humanZ - chosenZ),
    };
  }

  isWithinPhysicalMountReach(
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    terrain: Terrain
  ): boolean {
    if (humanActions.state !== 'grounded') return false;
    const dy = Math.abs(humanLoco.groundS.value - horseLoco.groundY);
    if (dy >= 0.85 || horseLoco.speed > 0.35) return false;
    const centerDist = Math.hypot(humanLoco.x - horseLoco.x, humanLoco.z - horseLoco.z);
    if (centerDist > 1.12) return false;
    const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
    return spot.distToSpot <= DIRECT_STIRRUP_REACH;
  }

  canMountNow(humanLoco: Locomotion, humanActions: ActionMachine, horseLoco: HorseLocomotion): boolean {
    if (this.state !== 'unmounted' && this.state !== 'approaching') return false;
    if (humanActions.state !== 'grounded') return false;
    const d = Math.hypot(humanLoco.x - horseLoco.x, humanLoco.z - horseLoco.z);
    const dy = Math.abs(humanLoco.groundS.value - horseLoco.groundY);
    return d <= MOUNT_INTERACT_RADIUS && dy < 0.95;
  }

  triggerRendezvous90_10(
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    terrain: Terrain
  ): { meetX: number; meetZ: number } {
    const dx = horseLoco.x - humanLoco.x;
    const dz = horseLoco.z - humanLoco.z;
    const totalDist = Math.hypot(dx, dz);
    if (totalDist < 1.35) {
      return { meetX: humanLoco.x, meetZ: humanLoco.z };
    }

    const rawMeetX = humanLoco.x + dx * 0.10;
    const rawMeetZ = humanLoco.z + dz * 0.10;
    terrain.refY = humanLoco.groundS.value;
    const c1 = terrain.collideCircle(rawMeetX, rawMeetZ, 0.34);
    const c2 = terrain.collideElevatedBoxes(c1.x, c1.z, 0.34, humanLoco.groundS.value, 0.45);
    const meetX = c2.x;
    const meetZ = c2.z;

    if (humanActions.state === 'grounded' && Math.hypot(meetX - humanLoco.x, meetZ - humanLoco.z) > 0.18) {
      humanLoco.moveTo(meetX, meetZ, 1.95, false);
    }
    const yawToHorse = Math.atan2(dx, dz);
    horseLoco.whistleCallNear(meetX, meetZ, yawToHorse);
    return { meetX, meetZ };
  }

  cancelApproach(horseLoco?: HorseLocomotion) {
    if (this.state === 'approaching') {
      this.state = 'unmounted';
      this.approachTimeout = 0;
      this.isFarRendezvous = false;
      if (horseLoco) horseLoco.isMountedOrBusy = false;
    }
  }

  private beginClimbImmediate(
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    side: 1 | -1
  ): boolean {
    this.activeSide = side;
    this.startYaw = humanLoco.heading;
    humanLoco.stopCommand();
    horseLoco.stopCommand();
    horseLoco.isMountedOrBusy = true;

    copyWorldPose(this.startFootPose, humanActions.curWorldPose);
    copyWorldPose(this.curRiderPose, humanActions.curWorldPose);
    copyWorldPose(this.prevRiderPose, humanActions.curWorldPose);

    this.seatInit = false;
    this.riderBounceY = 0;
    this.riderBounceVel = 0;
    this.spurSnapTimer = 0;
    this.calmMountedTimer = 0;
    this.smoothLeanRad = 5 * DEG2RAD;
    this.smoothRollRad = 0;
    this.smoothTwistRad = 0;
    this.farLegPoleS.set(Math.sin(this.startYaw), 0.16, Math.cos(this.startYaw)).normalize();
    this.timer = 0;
    this.state = 'mounting';

    horseLoco.applyToModel(horseModel, 1);
    return true;
  }

  tryMount(
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel
  ): boolean {
    if (this.state !== 'unmounted' && this.state !== 'approaching') return false;
    if (humanActions.state !== 'grounded') return false;

    const terrain = horseLoco.terrain;
    if (this.isWithinPhysicalMountReach(humanLoco, humanActions, horseLoco, terrain)) {
      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      return this.beginClimbImmediate(humanLoco, humanActions, horseLoco, horseModel, spot.side);
    }

    const totalDist = Math.hypot(horseLoco.x - humanLoco.x, horseLoco.z - humanLoco.z);
    this.state = 'approaching';
    this.approachTimeout = 0;

    if (totalDist > MOUNT_INTERACT_RADIUS) {
      this.triggerRendezvous90_10(humanLoco, humanActions, horseLoco, terrain);
      this.isFarRendezvous = true;
    } else {
      this.isFarRendezvous = false;
      horseLoco.stopCommand();
      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      const walkOrJog = spot.distToSpot > 1.8;
      humanLoco.moveTo(spot.x, spot.z, walkOrJog ? 3.1 : 1.85, walkOrJog);
    }
    return true;
  }

  stepApproach(
    dt: number,
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    terrain: Terrain
  ): boolean {
    if (this.state !== 'approaching') return false;
    if (humanActions.state !== 'grounded') {
      this.cancelApproach(horseLoco);
      return false;
    }

    this.approachTimeout += dt;
    if (this.approachTimeout > 14.0) {
      this.cancelApproach(horseLoco);
      return false;
    }

    if (this.isWithinPhysicalMountReach(humanLoco, humanActions, horseLoco, terrain)) {
      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      this.beginClimbImmediate(humanLoco, humanActions, horseLoco, horseModel, spot.side);
      return true;
    }

    const centerDist = Math.hypot(humanLoco.x - horseLoco.x, humanLoco.z - horseLoco.z);
    if (!this.isFarRendezvous || (centerDist < 2.85 && horseLoco.speed < 1.2)) {
      this.isFarRendezvous = false;
      if (horseLoco.speed < 0.85) horseLoco.stopCommand();
      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      const runStep = spot.distToSpot > 1.8;
      humanLoco.moveTo(spot.x, spot.z, runStep ? 3.0 : 1.75, runStep);
    }
    return false;
  }

  tryDismount(horseLoco: HorseLocomotion, terrain: Terrain): boolean {
    if (this.state !== 'mounted') return false;
    if (horseLoco.isAirborne || horseLoco.isRearing) return false;

    horseLoco.stopCommand();
    const cs = Math.cos(horseLoco.heading);
    const sn = Math.sin(horseLoco.heading);

    // Pilih variasi animasi turun kuda lebih dulu agar titik mendarat (`fwdLand`) pas untuk `rear_hop` maupun `front_slide`:
    let nextVariantHint: DismountVariant;
    if (this.forceNextDismountVariant !== null) {
      nextVariantHint = this.forceNextDismountVariant;
    } else {
      const rnd: DismountVariant = Math.random() < 0.5 ? 'front_slide' : 'rear_hop';
      if (this.lastDismountVariant === rnd && this.sameDismountStreak >= 2) {
        nextVariantHint = rnd === 'front_slide' ? 'rear_hop' : 'front_slide';
      } else {
        nextVariantHint = rnd;
      }
    }
    if (nextVariantHint === this.lastDismountVariant) {
      this.sameDismountStreak++;
    } else {
      this.lastDismountVariant = nextVariantHint;
      this.sameDismountStreak = 1;
    }

    let chosenSide: 1 | -1 = 1;
    let landX = horseLoco.x + cs * 0.88;
    let landZ = horseLoco.z - sn * 0.88;

    for (const side of [1, -1] as const) {
      const latLand = nextVariantHint === 'front_slide' ? 0.68 : 0.80;
      const fwdLand = nextVariantHint === 'front_slide' ? 0.12 : -0.04;
      const cx = horseLoco.x + cs * side * latLand + sn * fwdLand;
      const cz = horseLoco.z - sn * side * latLand + cs * fwdLand;
      terrain.refY = horseLoco.groundY;
      const c1 = terrain.collideCircle(cx, cz, 0.30);
      const c2 = terrain.collideElevatedBoxes(c1.x, c1.z, 0.30, horseLoco.groundY, 0.42);
      if (Math.hypot(c2.x - cx, c2.z - cz) < 0.10) {
        chosenSide = side;
        landX = c2.x;
        landZ = c2.z;
        break;
      }
    }

    this.dismountVariant = nextVariantHint;

    this.activeSide = chosenSide;
    this.dismountLandX = landX;
    this.dismountLandZ = landZ;
    this.dismountLandY = terrain.heightAt(landX, landZ, horseLoco.groundY);
    // Pada `front_slide`, badan berputar natural ~46° menghadap serong depan-samping sehingga kedua tangan tetap rileks di DEPAN badan (0% siku terpelintir ke belakang!):
    this.dismountYaw =
      nextVariantHint === 'front_slide'
        ? wrapAngle(horseLoco.heading + chosenSide * 0.80)
        : horseLoco.heading;

    copyWorldPose(this.dismountStartPose, this.curRiderPose);
    this.buildStandingGroundPose(
      this.dismountLandX,
      this.dismountLandY,
      this.dismountLandZ,
      this.dismountYaw,
      this.dismountStandPose
    );

    this.spurSnapTimer = 0;
    this.spurHeld = false;
    this.farLegPoleS.set(-chosenSide * cs * 0.68 + sn * 0.72, 0.16, chosenSide * sn * 0.68 + cs * 0.72).normalize();
    this.timer = 0;
    this.state = 'dismounting';
    return true;
  }

  forceUnmounted(horseLoco: HorseLocomotion) {
    this.state = 'unmounted';
    this.timer = 0;
    this.approachTimeout = 0;
    this.isFarRendezvous = false;
    this.seatInit = false;
    this.spurSnapTimer = 0;
    this.spurHeld = false;
    horseLoco.isMountedOrBusy = false;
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
      const side = i === 0 ? 1 : -1;
      const ax = x + side * DIM.hipHalf * cs;
      const az = z - side * DIM.hipHalf * sn;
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

  /**
   * POSE DUDUK BERKENDARA NATURAL ALA RDR2 (`Mounted` — 100% Mulus C², Duduk Pas di Pelana!):
   *  • Dudukan pinggul (`seat.y + 0.125m`) menempel pas di lekuk kulit pelana (TIDAK melayang di udara!).
   *  • Memacu Kuda (`Shift`): Hentakan tali kendali dua tangan (*Two-Hand Rein Snap* ke leher kuda), jepitan halus
   *    kedua tumit (`bellC2` bebas kejut), anggukan kepala fokus, dan ayunan bahu ritmis mengikuti langkah Gallop!
   *  • Saat Kuda Lompat: Postur *Two-Point Forward Seat* atletis (`+11cm` dari pelana, condong `+38°` sejajar tengkuk,
   *    kedua tangan maju *crest release*) lalu meredam empuk saat kaki depan kuda mendarat!
   */
  private computeSeatedPose(
    dt: number,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    camLookYaw: number,
    out: WorldPose
  ) {
    horseModel.getRiderWorldAnchors(this.anchors);
    const seat = this.anchors.seat;
    const info = horseLoco.getRiderActionInfo();

    if (!this.seatInit) {
      this.prevSeatY = seat.y;
      this.seatInit = true;
    }
    const seatVelY = (seat.y - this.prevSeatY) / Math.max(dt, 1e-4);
    this.prevSeatY = seat.y;

    const springK = 140;
    const dampC = 19.5;
    this.riderBounceVel += (-springK * this.riderBounceY - dampC * this.riderBounceVel - seatVelY * 0.25) * dt;
    this.riderBounceY = clamp(this.riderBounceY + this.riderBounceVel * dt, -0.042, 0.052);

    this.mountedTime += dt;
    if (this.spurSnapTimer > 0) {
      this.spurSnapTimer = Math.max(0, this.spurSnapTimer - dt);
    }

    const spd = horseLoco.speed;
    const wWalk = smoothstep(0.12, 0.75, spd);
    const wTrot = smoothstep(2.35, 3.05, spd);
    const wCanter = smoothstep(4.45, 5.25, spd);
    const wGallop = smoothstep(6.95, 7.95, spd);
    const sustainedSprint = this.spurHeld ? smoothstep(6.8, 9.2, spd) : 0;

    if (spd < 0.08 && Math.abs(horseLoco.turnRate) < 0.08 && info.specialState === 'none' && info.reinPull < 0.05 && this.spurSnapTimer <= 0) {
      this.calmMountedTimer += dt;
    } else {
      this.calmMountedTimer = 0;
    }

    const hYaw = horseLoco.heading;
    const cs = Math.cos(hYaw);
    const sn = Math.sin(hYaw);
    this.tmpFwd.set(sn, 0, cs);
    this.tmpSide.set(cs, 0, -sn);

    // ── 1. POSTUR PUNGGUNG & DUDUKAN PELANA (Pas Menempel di Kulit Pelana, Tanpa Melayang!) ──
    const snapProg = this.spurSnapTimer > 0 ? 1 - this.spurSnapTimer / REIN_SNAP_DURATION : -1;
    const snapEnv = snapProg >= 0 ? bellC2(snapProg) : 0;

    let targetWorldLeanDeg =
      lerp(lerp(lerp(5.0, 10.5, wTrot), 16.5, wCanter), 23.5, wGallop) + sustainedSprint * 6.0;
    // `seat.y + 0.125` membuat bagian bawah `pelvisCap` (`-0.15m`) duduk pas di permukaan atas kulit pelana (`1.33m`)!
    let seatLiftY = 0.125 + wCanter * 0.010 + wGallop * 0.016 + sustainedSprint * 0.018;
    let seatFwdOffset = -0.025;

    // Tarik kendali `Ctrl` (Rem / Mundur): duduk dalam di pelana & condong ke belakang menarik kekang!
    if (info.reinPull > 0.02 || horseLoco.gaitLabel === 'back') {
      const pull = Math.max(info.reinPull, horseLoco.gaitLabel === 'back' ? 0.85 : 0);
      targetWorldLeanDeg = lerp(targetWorldLeanDeg, -12.5, pull);
      seatFwdOffset = lerp(seatFwdOffset, -0.055, pull);
    }

    // Hentakan Memacu Kuda (`Shift` Rein Snap): dorongan dada & bahu maju yang tegas namun natural!
    if (snapProg >= 0 && info.specialState === 'none') {
      // Tarik sedikit ancang (0..0.35) lalu dorong maju menghentak kendali (0.35..0.85)!
      const snapDrive = Math.sin((snapProg - 0.22) * Math.PI * 1.4) * snapEnv;
      targetWorldLeanDeg += snapDrive * 11.0;
      seatLiftY += snapEnv * 0.018;
    }

    // 4-Fase Lompatan Kuda & Berdiri Ferrari Rear-Up:
    const isJumpOrRear =
      info.specialState === 'rear' ||
      info.specialState === 'jump_gather' ||
      info.specialState === 'jump_push' ||
      info.specialState === 'jump' ||
      info.specialState === 'jump_land';

    let crestReleaseFwd = 0;
    let landingBootBrace = 0;
    let rearRightArmUp = 0;

    if (info.specialState === 'rear') {
      // Kuda berdiri +50°: penunggang duduk rapat di belakang cantle & condong maju menjaga titik berat di atas pelana!
      targetWorldLeanDeg = 20.0;
      seatFwdOffset = -0.075;
      seatLiftY = 0.138;
      rearRightArmUp = 1.0;
    } else if (info.specialState === 'jump_gather') {
      // Fase 1 Ancang-ancang lompat: merunduk fokus (+36°) & mulai mengangkat panggul di sanggurdi!
      const uG = smootherstep(0, 1, clamp(info.specialTimer / 0.20, 0, 1));
      targetWorldLeanDeg = lerp(24.0, 36.0, uG);
      seatLiftY = lerp(0.135, 0.185, uG);
      seatFwdOffset = lerp(-0.025, -0.065, uG);
      crestReleaseFwd = 0.08 * uG;
    } else if (info.specialState === 'jump_push') {
      // Fase 2 Tolakan kaki belakang (+29° kuda berdiri): berdiri atletis di sanggurdi (Two-Point) & tangan maju mengikuti leher!
      const uP = smootherstep(0, 1, info.pushProgress);
      targetWorldLeanDeg = lerp(36.0, 40.0, uP);
      seatLiftY = lerp(0.185, 0.225, uP);
      seatFwdOffset = lerp(-0.065, -0.105, uP);
      crestReleaseFwd = lerp(0.08, 0.17, uP);
    } else if (info.specialState === 'jump') {
      // Fase 3 Melayang di udara: melayang seimbang mengikuti busur kuda (Two-Point Bascule + Two-Hand Crest Release)!
      const uA = info.airProgress;
      const airArc = Math.sin(uA * Math.PI);
      targetWorldLeanDeg = lerp(40.0, 26.0, smoothstep(0.10, 0.95, uA)) + airArc * 4.0;
      seatLiftY = 0.215 + airArc * 0.020;
      seatFwdOffset = lerp(-0.105, -0.065, uA);
      crestReleaseFwd = 0.14 + airArc * 0.05;
    } else if (info.specialState === 'jump_land') {
      // Fase 4 Pendaratan kaki depan kuda: lutut & pinggul turun empuk meredam ke pelana sementara bahu menahan perlambatan!
      const uL = info.landProgress;
      const absorb = bellC2(uL);
      targetWorldLeanDeg = lerp(26.0, 22.0, smoothstep(0, 1, uL)) - absorb * 13.0;
      seatLiftY = lerp(0.205, 0.135, smootherstep(0, 0.88, uL)) - absorb * 0.018;
      seatFwdOffset = lerp(-0.065, -0.030, uL);
      crestReleaseFwd = lerp(0.11, 0.0, smoothstep(0, 0.70, uL));
      landingBootBrace = absorb * 0.075;
    }

    // Ayunan halus punggung mengikuti irama 4 Gait kuda (Walk sway -> Trot 2-beat -> Canter 3-beat scoop -> Gallop 4-beat!)
    const gallopWaveDeg = !isJumpOrRear
      ? wGallop * Math.sin((horseLoco.phase - 0.10) * Math.PI * 2) * (5.2 + sustainedSprint * 3.0) +
        wCanter * (1 - wGallop) * Math.sin((horseLoco.phase - 0.07) * Math.PI * 2) * 3.8 +
        wTrot * (1 - wCanter) * Math.sin(horseLoco.phase * Math.PI * 4) * 1.9 +
        wWalk * (1 - wTrot) * Math.sin(horseLoco.phase * Math.PI * 2) * 1.2
      : 0;
    const breathDeg = (1 - wWalk) * Math.sin(this.mountedTime * 2.0) * 1.0;

    const rawLeanRad = (targetWorldLeanDeg + gallopWaveDeg + breathDeg) * DEG2RAD;
    const turnBankDeg = clamp(-horseLoco.turnRate * (2.8 + spd * 0.85), -11, 11);
    const rawRollRad = (-horseLoco.curSnap.bodyRollDeg * 0.55 + turnBankDeg) * DEG2RAD;
    const rawTwistRad = clamp(horseLoco.turnRate * 0.12 + horseLoco.spineBendDegS * DEG2RAD * 0.22, -0.25, 0.25);

    const rate = isJumpOrRear || snapProg >= 0 ? 20 : 14;
    this.smoothLeanRad = lerp(this.smoothLeanRad, rawLeanRad, Math.min(1, dt * rate));
    this.smoothRollRad = lerp(this.smoothRollRad, rawRollRad, Math.min(1, dt * 13));
    this.smoothTwistRad = lerp(this.smoothTwistRad, rawTwistRad, Math.min(1, dt * 14));

    const gallopHalfSeatWave = !isJumpOrRear
      ? wGallop * (0.5 - 0.5 * Math.cos(horseLoco.phase * Math.PI * 2)) * (0.018 + sustainedSprint * 0.018) +
        wTrot * (1 - wCanter) * Math.max(0, -Math.sin((horseLoco.phase - 0.02) * Math.PI * 4)) * 0.028
      : 0;

    out.groundY = horseLoco.groundY;
    out.pelvis
      .copy(seat)
      .addScaledVector(this.tmpFwd, seatFwdOffset)
      .setY(seat.y + seatLiftY + this.riderBounceY + gallopHalfSeatWave);

    const torsoWorldYaw = wrapAngle(hYaw + this.smoothTwistRad);
    this.setBodyWorldQuat(torsoWorldYaw, this.smoothLeanRad, this.smoothRollRad, out.torsoQ);

    // ── 2. KEPALA STABIL MENATAP HORIZON + ANGGUKAN MEMACU KUDA & ELUS LEHER! ──
    const lookDiff = clamp(wrapAngle(camLookYaw + Math.PI - hYaw), -1.15, 1.15);
    const turnLook = clamp(horseLoco.turnRate * 0.18, -0.32, 0.32);

    const snapHeadNod =
      (snapProg >= 0 ? Math.sin((snapProg - 0.18) * Math.PI * 1.5) * 0.20 * snapEnv : 0) +
      sustainedSprint * Math.sin((horseLoco.phase + 0.15) * Math.PI * 2) * 0.08;
    const patCycle = this.calmMountedTimer > 3.5 ? (this.calmMountedTimer - 3.5) % 8.0 : -1;
    const patEnv = patCycle >= 0 && patCycle < 2.0 ? bellC2(patCycle / 2.0) : 0;

    const headPitchWorld = 0.06 + snapHeadNod + patEnv * 0.18 - info.reinPull * 0.14;
    const headYawWorld = wrapAngle(hYaw + lookDiff * 0.60 + turnLook - patEnv * 0.12);
    this.setBodyWorldQuat(headYawWorld, headPitchWorld, clamp(-horseLoco.turnRate * 0.06, -0.10, 0.10), out.headQ);
    rebuildDerivedJoints(out);

    // ── 3. IK KEDUA KAKI DI SANGGURDI + JEPITAN TUMIT TAJI HALUS C² SAAT MEMACU (`0` Kedutan!) ──
    // Dua jepitan tumit mulus bebas sudut tajam (`bellC2` 2x) saat `Shift` ditekan!
    const spurHeelPulse =
      (snapProg >= 0 ? bellC2((snapProg * 2) % 1) * snapEnv : 0) +
      sustainedSprint * 0.35 * (0.5 - 0.5 * Math.cos(horseLoco.phase * Math.PI * 2));

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const st = i === 0 ? this.anchors.stirrupL : this.anchors.stirrupR;

      const fwdBoot = -0.045 - spurHeelPulse * 0.095 + info.reinPull * 0.065 + landingBootBrace;
      const latBoot = side * (0.042 + spurHeelPulse * 0.015);
      const liftBoot = DIM.ankleH * 0.85 + spurHeelPulse * 0.038;

      this.tmpTarget
        .copy(st)
        .addScaledVector(this.tmpSide, latBoot)
        .addScaledVector(this.tmpFwd, fwdBoot)
        .setY(st.y + liftBoot);

      this.tmpPole
        .copy(this.tmpFwd)
        .multiplyScalar(0.74)
        .addScaledVector(this.tmpSide, side * 0.68)
        .setY(0.14)
        .normalize();

      solveTwoBone(out.hip[i], this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[i], out.ankle[i]);

      // Sudut tumit turun koboi alami di sanggurdi (`~85°..94°` pada engsel ankle, 100% konsisten dengan Mount & Dismount!)
      const stirrupPlantar = isJumpOrRear ? -0.08 : -0.04 + spurHeelPulse * 0.10;
      this.setAnatomicalFootToe(i as 0 | 1, this.tmpPole, this.tmpFwd, stirrupPlantar, out);
    }

    // ── 4. IK KEDUA TANGAN: HENTAKAN TALI KENDALI DUA TANGAN (`REIN SNAP` RDR2), CREST RELEASE LOMPAT, & ELUS LEHER! ──
    const turnPullL = clamp(horseLoco.turnRate * 0.05, 0, 0.08);
    const turnPullR = clamp(-horseLoco.turnRate * 0.05, 0, 0.08);

    // Gerak Hentakan Kendali Dua Tangan ala Arthur Morgan (`Shift`):
    //  • 0.00..0.38: Kedua pergelangan tangan diangkat naik (+12cm) & sedikit mundur (-6cm) mengangkat tali kendali!
    //  • 0.38..0.78: Kedua tangan dihentakkan turun-maju (-5cm bawah, +11cm maju) menyentak tali kekang di leher kuda!
    let reinSnapUp = 0;
    let reinSnapFwd = 0;
    let reinSnapWide = 0;
    if (snapProg >= 0 && info.specialState === 'none') {
      reinSnapUp = Math.sin(snapProg * Math.PI * 2) * 0.115 * snapEnv;
      reinSnapFwd = -Math.cos(snapProg * Math.PI * 2) * 0.095 * snapEnv + 0.02 * snapEnv;
      reinSnapWide = snapEnv * 0.035;
    }

    // Ritme tangan hidup mengikuti anggukan leher kuda saat Gallop & Trot!
    const gallopHandFollowFwd = !isJumpOrRear
      ? wGallop * Math.sin((horseLoco.phase + 0.05) * Math.PI * 2) * (0.045 + sustainedSprint * 0.035)
      : 0;
    const gallopHandFollowUp = !isJumpOrRear
      ? wGallop * Math.cos((horseLoco.phase + 0.05) * Math.PI * 2) * 0.025
      : 0;

    // Tangan Kiri (`0`) di tali kendali kiri:
    this.tmpHandL
      .copy(this.anchors.reinsGrip)
      .addScaledVector(this.tmpSide, 0.065 + reinSnapWide + info.reinPull * 0.025)
      .addScaledVector(this.tmpFwd, crestReleaseFwd + reinSnapFwd + gallopHandFollowFwd - info.reinPull * 0.12 - turnPullL)
      .setY(this.anchors.reinsGrip.y + 0.032 + reinSnapUp + gallopHandFollowUp + crestReleaseFwd * 0.25 + info.reinPull * 0.03);

    // Tangan Kanan (`1`):
    if (rearRightArmUp > 0.05) {
      // Saat kuda berdiri Ferrari Rear-Up: tangan kanan diangkat menjaga keseimbangan koboi
      this.tmpHandR
        .copy(out.shoulder[1])
        .addScaledVector(this.tmpSide, -0.24)
        .addScaledVector(this.tmpFwd, -0.06)
        .setY(out.shoulder[1].y + 0.20);
    } else if (patEnv > 0.02) {
      // Saat diam tenang: mengelus sisi leher kuda dengan lembut
      const stroke = Math.sin(patCycle * Math.PI * 3.0) * 0.04;
      this.tmpHandR
        .copy(this.anchors.neckMid)
        .addScaledVector(this.tmpSide, -0.20)
        .addScaledVector(this.tmpFwd, stroke)
        .setY(this.anchors.neckMid.y + 0.03);
    } else {
      // Memegang tali kendali kanan (ikut menyentak kendali saat `Shift`, maju *crest-release* saat lompat, & tarik saat `Ctrl`!)
      this.tmpHandR
        .copy(this.anchors.reinsGrip)
        .addScaledVector(this.tmpSide, -(0.065 + reinSnapWide + info.reinPull * 0.025))
        .addScaledVector(this.tmpFwd, crestReleaseFwd + reinSnapFwd + gallopHandFollowFwd - info.reinPull * 0.12 - turnPullR)
        .setY(this.anchors.reinsGrip.y + 0.032 + reinSnapUp + gallopHandFollowUp + crestReleaseFwd * 0.25 + info.reinPull * 0.03);
    }

    // Siku menghadap alami ke BAWAH-BELAKANG (`-Y`) — rapat rileks di samping rusuk koboi!
    this.tmpPoleL.copy(this.tmpSide).multiplyScalar(0.48).addScaledVector(this.tmpFwd, -0.52).setY(-0.75).normalize();
    this.tmpPoleR
      .copy(this.tmpSide)
      .multiplyScalar(-0.48)
      .addScaledVector(this.tmpFwd, -0.52)
      .setY(rearRightArmUp > 0.5 ? 0.15 : -0.75)
      .normalize();

    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);
  }

  /**
   * ANIMASI NAIK KUDA MANUSIAWI PATUH GRAVITASI ALA RDR2 (`u ∈ [0..1]`, `1.28s`):
   *  • `0..26%`: Kaki kiri naik menapak sanggurdi tinggi sementara kaki kanan MASIH MENUMPU TANAH mendorong badan (tidak melayang seperti lift!).
   *  • `26..78%`: Dada rebah merunduk (~50°) di atas pommel, PAHA & LUTUT KANAN melintas tinggi di atas bokong (`knee.y ~ 1.46m`)
   *    sementara BETIS & SEPATU BOT MENGGANTUNG TURUN ALAMI (`ankle.y ~ 1.12m`, patuh gravitasi, TIDAK melayang horizontal kaku!)
   *    menyapu bersih di belakang ekor langsung turun ke sanggurdi kanan!
   */
  private computeMountPose(
    u: number,
    horseLoco: HorseLocomotion,
    _horseModel: HorseModel,
    out: WorldPose
  ) {
    const side = this.activeSide;
    const nearFoot: 0 | 1 = side === 1 ? 0 : 1;
    const farFoot: 0 | 1 = side === 1 ? 1 : 0;
    const frontHand = side === 1 ? 0 : 1;

    const hYaw = horseLoco.heading;
    const cs = Math.cos(hYaw);
    const sn = Math.sin(hYaw);
    this.tmpFwd.set(sn, 0, cs);
    this.tmpSide.set(cs, 0, -sn);

    const nearStirrup = side === 1 ? this.anchors.stirrupL : this.anchors.stirrupR;
    const seat = this.anchors.seat;
    const pommel = this.anchors.pommel;
    const croupTopY = this.anchors.croupTop.y;

    const weightBell = Math.sin(smootherstep(0.12, 0.90, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * 3.8 * weightBell, 0.020 * weightBell);

    // Kedua tangan bertumpu kompak di leher depan / pommel (TANPA melebarkan siku kanan ke cantle belakang seperti sayap ayam!):
    this.tmpGripFront
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.07)
      .addScaledVector(this.tmpFwd, 0.14)
      .setY(pommel.y + 0.035);
    this.tmpGripRear
      .copy(pommel)
      .addScaledVector(this.tmpSide, -side * 0.04)
      .addScaledVector(this.tmpFwd, -0.02)
      .setY(pommel.y + 0.015);

    const faceSaddleYaw = wrapAngle(hYaw - side * 1.08);
    const seatedYaw = wrapAngle(hYaw + this.smoothTwistRad);

    // 1) Panggul: tetap rendah saat kaki kiri diangkat ke sanggurdi (`0..0.22`), baru terdorong naik kuat saat kaki kanan menolak tanah (`0.20..0.72`)!
    const uToFlank = smootherstep(0.06, 0.34, u);
    const uInwardSeat = smootherstep(0.38, 0.94, u);
    const uRise = smootherstep(0.18, 0.72, u);
    const pushCrouch = bellC2(clamp(u / 0.26, 0, 1)) * 0.045;
    const vaultArc = Math.sin(smootherstep(0.20, 0.92, u) * Math.PI);

    const flankX = seat.x + this.tmpSide.x * (side * 0.38) + this.tmpFwd.x * -0.05;
    const flankZ = seat.z + this.tmpSide.z * (side * 0.38) + this.tmpFwd.z * -0.05;
    const px = lerp(lerp(this.startFootPose.pelvis.x, flankX, uToFlank), this.seatedPose.pelvis.x, uInwardSeat);
    const pz = lerp(lerp(this.startFootPose.pelvis.z, flankZ, uToFlank), this.seatedPose.pelvis.z, uInwardSeat);
    const py = lerp(this.startFootPose.pelvis.y, this.seatedPose.pelvis.y, uRise) + vaultArc * 0.165 - pushCrouch;

    out.groundY = horseLoco.groundY;
    out.pelvis.set(px, py, pz);

    const yawToHorse = this.startYaw + wrapAngle(faceSaddleYaw - this.startYaw) * smootherstep(0.0, 0.28, u);
    const worldYaw = wrapAngle(yawToHorse + wrapAngle(seatedYaw - yawToHorse) * smootherstep(0.30, 0.92, u));
    const leanWave = Math.sin(smootherstep(0.10, 0.94, u) * Math.PI);
    const pitchFwd = lerp(0.06, this.smoothLeanRad, smootherstep(0.0, 1.0, u)) + Math.pow(leanWave, 0.90) * 0.86;
    const roll = lerp(0, this.smoothRollRad, smootherstep(0.55, 1.0, u)) - side * leanWave * 0.10;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);

    const headPitch = lerp(0.08, 0.06, u) + leanWave * 0.18;
    this.setBodyWorldQuat(worldYaw, headPitch, 0, out.headQ);
    out.headQ.slerp(this.seatedPose.headQ, smootherstep(0.76, 1.0, u));
    rebuildDerivedJoints(out);

    // 2) Kaki Dekat (`nearFoot` — Naik Lebih Dulu Menginjak Sanggurdi Kiri -> Meluruskan Lutut Mendorong Badan Naik!)
    const stirrupAnchorNear = this.tmpFootNear
      .copy(nearStirrup)
      .addScaledVector(this.tmpSide, side * 0.042)
      .addScaledVector(this.tmpFwd, -0.04)
      .setY(nearStirrup.y + DIM.ankleH * 0.86);

    const sNearStep = smootherstep(0.0, 0.22, u);
    const sNearSettle = smootherstep(0.78, 1.0, u);
    this.tmpTarget.lerpVectors(this.startFootPose.ankle[nearFoot], stirrupAnchorNear, sNearStep);
    this.tmpTarget.y += Math.sin(sNearStep * Math.PI) * 0.10;
    this.tmpTarget.lerp(this.seatedPose.ankle[nearFoot], sNearSettle);

    const nearStandToSeat = smootherstep(0.22, 0.80, u);
    this.tmpPole
      .copy(this.tmpFwd)
      .multiplyScalar(lerp(0.76, 0.76, nearStandToSeat))
      .addScaledVector(this.tmpSide, side * lerp(0.15, 0.68, nearStandToSeat))
      .setY(lerp(0.38, 0.16, nearStandToSeat))
      .normalize();
    solveTwoBone(out.hip[nearFoot], this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[nearFoot], out.ankle[nearFoot]);
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, this.tmpFwd, lerp(0.0, -0.04, sNearSettle), out);

    // 3) Kaki Jauh (`farFoot` — Menapak Tolak Tanah s/d u=0.22 -> Paha Melintas di Atas Croup Sementara Betis Menggantung Turun Alami Patuh Gravitasi!):
    const hipFar = out.hip[farFoot];
    const startFar = this.startFootPose.ankle[farFoot];
    const endFar = this.seatedPose.ankle[farFoot];

    // Tetap menapak di tanah sampai kaki kiri berpijak di sanggurdi (`u = 0.22`), baru melontar naik!
    const sSwing = smootherstep(0.22, 0.92, u);
    const swingBell = Math.sin(sSwing * Math.PI);
    const theta = lerp(side * 0.42, -side * 1.05, smootherstep(0.06, 0.94, sSwing));
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    const radHorizX = this.tmpSide.x * sinT - this.tmpFwd.x * cosT;
    const radHorizZ = this.tmpSide.z * sinT - this.tmpFwd.z * cosT;

    // KUNCI KEALAMIAN GRAVITASI:
    //  • Pergelangan kaki (`ankle`) TIDAK diangkat horizontal setinggi bahu (`1.41m`), melainkan menyapu di belakang ekor (`z ~ -0.74m`)
    //    pada tinggi alami `croupTopY - 0.18m` (`~1.21m`, `~33cm` DI BAWAH pinggul!), sementara pole melengkungkan LUTUT ke atas-luar (`knee.y ~ 1.46m`)
    //    melewati atas bokong! Hasilnya: paha di atas bokong, betis & sepatu menggantung turun luwes manusiawi!
    const naturalAnklePeakY = croupTopY - 0.16;
    const baseAnkleY = lerp(startFar.y, endFar.y, smootherstep(0.0, 0.88, sSwing));
    const ankleArcY = baseAnkleY + Math.max(0, naturalAnklePeakY - lerp(startFar.y, endFar.y, 0.5)) * Math.pow(swingBell, 0.82);
    const clampedAnkleY = Math.min(ankleArcY, hipFar.y - 0.26);
    const dyFromHip = clampedAnkleY - hipFar.y;

    // Jarak pinggul-ke-ankle `0.74m` dengan `dy = -0.34m` -> jangkauan belakang `horizSpan = 0.66m` (persis di belakang ekor `-0.72m`!)
    const targetReach = lerp(0.84, 0.74, swingBell);
    const horizSpan = Math.sqrt(Math.max(0.18, targetReach * targetReach - dyFromHip * dyFromHip));

    const swingPt = new THREE.Vector3(
      hipFar.x + radHorizX * horizSpan - this.tmpFwd.x * (0.08 * swingBell),
      hipFar.y + dyFromHip,
      hipFar.z + radHorizZ * horizSpan - this.tmpFwd.z * (0.08 * swingBell)
    );

    const blendLift = smootherstep(0.20, 0.34, u);
    const blendSettle = smootherstep(0.80, 0.98, u);
    this.tmpTarget.copy(startFar).lerp(swingPt, blendLift).lerp(endFar, blendSettle);

    // Saat melintas di belakang croup (`croupEnv`), pole mengangkat LUTUT mulus di atas cantle (`+Y`) sementara ankle di bawah (`dy = -0.34m`) -> lutut melengkung alami seperti manusia melangkahi pagar/pelana!
    const croupEnv = smootherstep(0.30, 0.48, u) * (1 - smootherstep(0.68, 0.86, u));
    const poleToRight = smootherstep(0.28, 0.84, u);
    const desiredFarPole = new THREE.Vector3()
      .copy(this.tmpSide)
      .multiplyScalar(lerp(side * 0.28, -side * 0.68, poleToRight))
      .addScaledVector(this.tmpFwd, lerp(0.75, 0.72, poleToRight) - croupEnv * 0.45)
      .setY(0.22 + croupEnv * 0.62)
      .normalize();

    this.farLegPoleS.lerp(desiredFarPole, 0.35).normalize();
    this.tmpPole.copy(this.farLegPoleS);

    solveTwoBone(hipFar, this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[farFoot], out.ankle[farFoot]);
    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));
    this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, lerp(0.0, -0.04, sSwing) + swingBell * 0.26, out);

    // 4) Kedua Tangan Kompak di Pommel -> Tali Kekang (Siku Rapat Rileks ke Bawah, 0% Sayap Ayam!)
    const sGrab = smootherstep(0.0, 0.20, u);
    const sToReins = smootherstep(0.72, 0.98, u);
    for (let i = 0; i < 2; i++) {
      const isFrontH = i === frontHand;
      const gripPt = isFrontH ? this.tmpGripFront : this.tmpGripRear;
      const startH = this.startFootPose.hand[i];
      const endH = this.seatedPose.hand[i];
      const dstH = i === 0 ? this.tmpHandL : this.tmpHandR;

      dstH.lerpVectors(startH, gripPt, sGrab);
      dstH.y += Math.sin(sGrab * Math.PI) * 0.04 * (1 - sToReins);
      dstH.lerp(endH, sToReins);
      dstH.y += Math.sin(sToReins * Math.PI) * 0.02;
    }

    const sCos = Math.cos(worldYaw);
    const sSin = Math.sin(worldYaw);
    this.tmpPoleL.set(sCos * 0.48 - sSin * 0.55, -0.75, -sSin * 0.48 - sCos * 0.55).normalize();
    this.tmpPoleR.set(-sCos * 0.48 - sSin * 0.55, -0.75, sSin * 0.48 - sCos * 0.55).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);

    if (u < 0.10) {
      blendWorldPoses(this.startFootPose, out, smootherstep(0.0, 0.10, u), out);
    } else if (u > 0.88) {
      blendWorldPoses(out, this.seatedPose, smootherstep(0.88, 1.0, u), out);
    }
  }

  /**
   * VARIASI TURUN 1 (`rear_hop`, `0.98s` — Paha Melintas Atas Croup & Betis Menggantung Turun Patuh Gravitasi + Loncat 2 Kaki!):
   */
  private computeDismountRearHopPose(
    u: number,
    horseLoco: HorseLocomotion,
    _horseModel: HorseModel,
    out: WorldPose
  ) {
    const side = this.activeSide;
    const nearFoot: 0 | 1 = side === 1 ? 0 : 1;
    const farFoot: 0 | 1 = side === 1 ? 1 : 0;
    const frontHand = side === 1 ? 0 : 1;

    const hYaw = horseLoco.heading;
    const cs = Math.cos(hYaw);
    const sn = Math.sin(hYaw);
    this.tmpFwd.set(sn, 0, cs);
    this.tmpSide.set(cs, 0, -sn);

    const nearStirrup = side === 1 ? this.anchors.stirrupL : this.anchors.stirrupR;
    const pommel = this.anchors.pommel;
    const croupTopY = this.anchors.croupTop.y;
    const landStand = this.dismountStandPose;

    const weightBell = Math.sin(smootherstep(0.0, 0.70, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * 3.6 * weightBell, 0.018 * weightBell);

    this.tmpGripFront
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.06)
      .addScaledVector(this.tmpFwd, 0.12)
      .setY(pommel.y + 0.03);
    this.tmpGripRear
      .copy(pommel)
      .addScaledVector(this.tmpSide, -side * 0.04)
      .addScaledVector(this.tmpFwd, -0.02)
      .setY(pommel.y + 0.015);

    const uOut = smootherstep(0.20, 0.88, u);
    const uDrop = smootherstep(0.34, 0.88, u);
    const vaultOver = Math.sin(smootherstep(0.0, 0.72, u) * Math.PI) * 0.16;
    const landCushion = bellC2(clamp((u - 0.74) / 0.26, 0, 1)) * 0.085;

    const startP = this.dismountStartPose.pelvis;
    const flankMidX = startP.x + this.tmpSide.x * (side * 0.40);
    const flankMidZ = startP.z + this.tmpSide.z * (side * 0.40) - this.tmpFwd.z * 0.05;
    const px = lerp(lerp(startP.x, flankMidX, smootherstep(0.10, 0.48, u)), landStand.pelvis.x, uOut);
    const pz = lerp(lerp(startP.z, flankMidZ, smootherstep(0.10, 0.48, u)), landStand.pelvis.z, uOut);
    const py = lerp(startP.y, landStand.pelvis.y, uDrop) + vaultOver - landCushion;

    out.groundY = lerp(horseLoco.groundY, this.dismountLandY, smootherstep(0.42, 0.86, u));
    out.pelvis.set(px, py, pz);

    const turnWave = Math.sin(smootherstep(0.04, 0.90, u) * Math.PI);
    const worldYaw = wrapAngle(hYaw + wrapAngle(this.dismountYaw - hYaw) * smootherstep(0.18, 0.90, u) - side * turnWave * 0.36);
    const leanWave = Math.sin(smootherstep(0.0, 0.86, u) * Math.PI);
    const pitchFwd = lerp(this.smoothLeanRad, 0.0, smootherstep(0.0, 0.94, u)) + Math.pow(leanWave, 0.92) * 0.82;
    const roll = lerp(this.smoothRollRad, 0, smootherstep(0.0, 0.85, u)) - side * leanWave * 0.09;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, pitchFwd * 0.28, 0, out.headQ);
    rebuildDerivedJoints(out);

    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));

    // 1) Kaki Dekat (`nearFoot`)
    const stirrupAnchorNear = this.tmpFootNear
      .copy(nearStirrup)
      .addScaledVector(this.tmpSide, side * 0.042)
      .addScaledVector(this.tmpFwd, -0.04)
      .setY(nearStirrup.y + DIM.ankleH * 0.86);

    const sHopNear = smootherstep(0.44, 0.86, u);
    this.tmpTarget.lerpVectors(this.dismountStartPose.ankle[nearFoot], stirrupAnchorNear, smootherstep(0.0, 0.16, u));
    this.tmpTarget.lerp(landStand.ankle[nearFoot], sHopNear);
    this.tmpTarget.y += Math.sin(sHopNear * Math.PI) * 0.085;

    this.tmpPole.set(bodyFwdVec.x + side * Math.cos(worldYaw) * 0.25, 0.16, bodyFwdVec.z - side * Math.sin(worldYaw) * 0.25).normalize();
    solveTwoBone(out.hip[nearFoot], this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[nearFoot], out.ankle[nearFoot]);
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, bodyFwdVec, Math.sin(sHopNear * Math.PI) * 0.16, out);

    // 2) Kaki Jauh (`farFoot` — Betis Menggantung Turun Alami Patuh Gravitasi Melewati Belakang Ekor -> Turun Sejajar Kaki Kiri!):
    const hipFar = out.hip[farFoot];
    const startFar = this.dismountStartPose.ankle[farFoot];
    const endFar = landStand.ankle[farFoot];

    const sSwing = smootherstep(0.04, 0.84, u);
    const swingBell = Math.sin(sSwing * Math.PI);
    const theta = lerp(-side * 1.05, side * 0.16, smootherstep(0.04, 0.90, sSwing));
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    const radHorizX = this.tmpSide.x * sinT - this.tmpFwd.x * cosT;
    const radHorizZ = this.tmpSide.z * sinT - this.tmpFwd.z * cosT;

    const croupWave = Math.sin(clamp(sSwing / 0.76, 0, 1) * Math.PI);
    const naturalAnklePeakY = croupTopY - 0.16;
    const baseAnkleY = lerp(startFar.y, endFar.y, smootherstep(0.24, 1.0, sSwing));
    const ankleArcY = baseAnkleY + Math.max(0, naturalAnklePeakY - lerp(startFar.y, endFar.y, 0.35)) * Math.pow(croupWave, 0.82);
    const clampedAnkleY = Math.min(ankleArcY, hipFar.y - 0.26);
    const dyFromHip = clampedAnkleY - hipFar.y;

    const targetReach = lerp(0.82, 0.74, croupWave);
    const horizSpan = Math.sqrt(Math.max(0.18, targetReach * targetReach - dyFromHip * dyFromHip));

    const swingPt = new THREE.Vector3(
      hipFar.x + radHorizX * horizSpan - this.tmpFwd.x * (0.08 * croupWave),
      hipFar.y + dyFromHip,
      hipFar.z + radHorizZ * horizSpan - this.tmpFwd.z * (0.08 * croupWave)
    );

    const blendIn = smootherstep(0.03, 0.18, u);
    const blendOut = smootherstep(0.66, 0.92, u);
    this.tmpTarget.copy(startFar).lerp(swingPt, blendIn).lerp(endFar, blendOut);

    const croupDisEnv = smootherstep(0.08, 0.24, u) * (1 - smootherstep(0.46, 0.66, u));
    const poleToLeft = smootherstep(0.16, 0.68, u);
    const desiredDisPole = new THREE.Vector3()
      .copy(this.tmpSide)
      .multiplyScalar(lerp(-side * 0.68, -side * 0.06, poleToLeft))
      .addScaledVector(bodyFwdVec, lerp(0.68, 0.94, poleToLeft) - croupDisEnv * 0.42)
      .setY(0.20 + croupDisEnv * 0.60)
      .normalize();

    this.farLegPoleS.lerp(desiredDisPole, 0.35).normalize();
    this.tmpPole.copy(this.farLegPoleS);
    solveTwoBone(hipFar, this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[farFoot], out.ankle[farFoot]);
    this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, swingBell * 0.26, out);

    // 3) Tangan Kompak di Pommel -> Lepas Menyeimbangkan Pendaratan
    const wCos = Math.cos(worldYaw);
    const wSin = Math.sin(worldYaw);
    const sGrip = smootherstep(0.0, 0.18, u);
    const sRelease = smootherstep(0.40, 0.92, u);
    const balWave = Math.sin(sRelease * Math.PI);
    for (let i = 0; i < 2; i++) {
      const isFrontH = i === frontHand;
      const sH = i === 0 ? 1 : -1;
      const gripPt = isFrontH ? this.tmpGripFront : this.tmpGripRear;
      const startH = this.dismountStartPose.hand[i];
      const endH = landStand.hand[i];
      const dstH = i === 0 ? this.tmpHandL : this.tmpHandR;

      dstH.lerpVectors(startH, gripPt, sGrip);
      dstH.lerp(endH, sRelease);
      dstH.x += (wCos * sH * 0.09 + wSin * 0.12) * balWave;
      dstH.y += 0.07 * balWave;
      dstH.z += (-wSin * sH * 0.09 + wCos * 0.12) * balWave;
    }

    this.tmpPoleL.set(wCos * 0.48 - wSin * 0.55, -0.75, -wSin * 0.48 - wCos * 0.55).normalize();
    this.tmpPoleR.set(-wCos * 0.48 - wSin * 0.55, -0.75, wSin * 0.48 - wCos * 0.55).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);

    if (u < 0.10) {
      blendWorldPoses(this.dismountStartPose, out, smootherstep(0.0, 0.10, u), out);
    } else if (u > 0.88) {
      blendWorldPoses(out, landStand, smootherstep(0.88, 1.0, u), out);
    }
  }

  /**
   * VARIASI TURUN 2 (`front_slide`, `1.14s`):
   *  • Kuda langsung merundukkan leher rendah (`78°`) sejak awal (`u=0..0.15`) sehingga kepala turun di bawah dada!
   *  • Penunggang condong ke belakang (`-32°`), mengayunkan kaki kanan TINGGI & BERSIH DI ATAS/DEPAN KEPALA KUDA sambil memutar badan,
   *  • Lalu badan miring bersandar (`/`, `18°` slide tilt) meluncur **PROSOTAN** menyusuri lambung kiri kuda sampai sepatu mendarat!
   */
  private computeDismountFrontSlidePose(
    u: number,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    out: WorldPose
  ) {
    const side = this.activeSide;
    const nearFoot: 0 | 1 = side === 1 ? 0 : 1;
    const farFoot: 0 | 1 = side === 1 ? 1 : 0;

    const hYaw = horseLoco.heading;
    const cs = Math.cos(hYaw);
    const sn = Math.sin(hYaw);
    this.tmpFwd.set(sn, 0, cs);
    this.tmpSide.set(cs, 0, -sn);

    const nearStirrup = side === 1 ? this.anchors.stirrupL : this.anchors.stirrupR;
    const pommel = this.anchors.pommel;
    const landStand = this.dismountStandPose;

    // Kuda hanya mengangguk singkat sementara (`22°`) saat ayunan kaki depan lalu langsung tegak kembali (TIDAK nunduk mati!):
    const fastBow = smootherstep(0.0, 0.18, u) * (1 - smootherstep(0.46, 0.78, u));
    horseLoco.setDismountNeckBow(22 * fastBow);

    const slideWeight = Math.sin(smootherstep(0.24, 0.90, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * 4.4 * slideWeight, 0.024 * slideWeight);

    // 1) Panggul: tetap di atas pelana depan saat ayun kaki (`0..0.38`), lalu miring bersandar meluncur **Prosotan** (`/`) menyusuri lambung kiri kuda:
    const startP = this.dismountStartPose.pelvis;
    const uToSlide = smootherstep(0.22, 0.50, u);
    const uSlideOut = smootherstep(0.46, 0.90, u);
    const uProsotanDrop = smootherstep(0.36, 0.88, u);

    const fwdHipShift = Math.sin(clamp(u / 0.54, 0, 1) * Math.PI) * 0.18;
    const clearLift = Math.sin(clamp(u / 0.48, 0, 1) * Math.PI) * 0.09;
    const landCushion = bellC2(clamp((u - 0.78) / 0.22, 0, 1)) * 0.075;

    // Posisi panggul menempel di rok pelana kiri saat mulai meluncur prosotan (`0.42m` dari tengah -> meluncur diagonal ke `0.68m` di tanah!):
    const saddleSlideX = startP.x + this.tmpSide.x * (side * 0.40) + this.tmpFwd.x * 0.12;
    const saddleSlideZ = startP.z + this.tmpSide.z * (side * 0.40) + this.tmpFwd.z * 0.12;
    const px =
      lerp(lerp(startP.x, saddleSlideX, uToSlide), landStand.pelvis.x, uSlideOut) +
      this.tmpFwd.x * fwdHipShift * (1 - uSlideOut);
    const pz =
      lerp(lerp(startP.z, saddleSlideZ, uToSlide), landStand.pelvis.z, uSlideOut) +
      this.tmpFwd.z * fwdHipShift * (1 - uSlideOut);
    const py = lerp(startP.y, landStand.pelvis.y, uProsotanDrop) + clearLift - landCushion;

    out.groundY = lerp(horseLoco.groundY, this.dismountLandY, smootherstep(0.46, 0.88, u));
    out.pelvis.set(px, py, pz);

    const worldYaw = wrapAngle(hYaw + wrapAngle(this.dismountYaw - hYaw) * smootherstep(0.10, 0.62, u));
    const leanBackEnv = smootherstep(0.02, 0.20, u) * (1 - smootherstep(0.38, 0.62, u));
    const prosotanTiltEnv = smootherstep(0.34, 0.52, u) * (1 - smootherstep(0.76, 0.94, u));

    // Condong belakang (`-33°`) saat ayun kaki di depan kepala -> miring bersandar ke badan kuda (`~19°` diagonal prosotan `/`) saat meluncur turun!
    const pitchFwd =
      lerp(this.smoothLeanRad, 0.0, smootherstep(0.0, 0.88, u)) -
      leanBackEnv * 0.60 -
      prosotanTiltEnv * 0.18;
    const roll =
      lerp(this.smoothRollRad, 0, smootherstep(0.0, 0.85, u)) -
      side * prosotanTiltEnv * 0.28;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, lerp(0.06, 0.0, u) - leanBackEnv * 0.12, -side * prosotanTiltEnv * 0.12, out.headQ);
    rebuildDerivedJoints(out);

    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));

    // 2) Kaki Dekat (`nearFoot` — Menjulur Diagonal ke Tanah Lebih Dulu Saat Prosotan `/`)
    const stirrupAnchorNear = this.tmpFootNear
      .copy(nearStirrup)
      .addScaledVector(this.tmpSide, side * 0.042)
      .addScaledVector(this.tmpFwd, -0.04)
      .setY(nearStirrup.y + DIM.ankleH * 0.86);

    const sSlideNear = smootherstep(0.34, 0.84, u);
    this.tmpTarget.lerpVectors(this.dismountStartPose.ankle[nearFoot], stirrupAnchorNear, smootherstep(0.0, 0.14, u));
    this.tmpTarget.lerp(landStand.ankle[nearFoot], sSlideNear);

    this.tmpPole.copy(bodyFwdVec).multiplyScalar(0.88).addScaledVector(this.tmpSide, side * 0.22).setY(0.18).normalize();
    solveTwoBone(out.hip[nearFoot], this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[nearFoot], out.ankle[nearFoot]);
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, bodyFwdVec, Math.sin(sSlideNear * Math.PI) * 0.22, out);

    // 3) Kaki Jauh (`farFoot` — Terangkat Tinggi `y ~ 1.44m` Menyapu Bersih di ATAS & DEPAN Kepala Kuda yang Merunduk -> Meluncur Prosotan `/`):
    const hipFar = out.hip[farFoot];
    const startFar = this.dismountStartPose.ankle[farFoot];
    const endFar = landStand.ankle[farFoot];

    const sFrontCone = smootherstep(0.04, 0.48, u);
    const frontBell = Math.sin(sFrontCone * Math.PI);
    const phi = lerp(-side * 0.90, side * 0.56, smootherstep(0.04, 0.96, sFrontCone));
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    const frontHorizX = this.tmpSide.x * sinP + this.tmpFwd.x * cosP;
    const frontHorizZ = this.tmpSide.z * sinP + this.tmpFwd.z * cosP;

    // Angkat kaki setinggi `pommel.y + 0.14m` (`~1.48m`) sehingga melayang +35cm DI ATAS leher/kepala kuda yang sudah merunduk ke `y ~ 0.90m`!
    const frontReach = lerp(0.83, 0.79, frontBell);
    const highKickY = Math.max(pommel.y + 0.12, hipFar.y - 0.09);
    const desiredFrontY = lerp(startFar.y, highKickY, Math.pow(frontBell, 0.65));
    const clampedFrontY = Math.min(desiredFrontY, hipFar.y - 0.08);
    const dyFront = clampedFrontY - hipFar.y;
    const frontHorizSpan = Math.sqrt(Math.max(0.16, frontReach * frontReach - dyFront * dyFront));

    const frontConePt = new THREE.Vector3(
      hipFar.x + frontHorizX * frontHorizSpan + this.tmpFwd.x * (0.08 * frontBell),
      hipFar.y + dyFront,
      hipFar.z + frontHorizZ * frontHorizSpan + this.tmpFwd.z * (0.08 * frontBell)
    );

    const blendLift = smootherstep(0.03, 0.15, u);
    const blendProsotan = smootherstep(0.42, 0.86, u);
    this.tmpTarget.copy(startFar).lerp(frontConePt, blendLift).lerp(endFar, blendProsotan);
    horseModel.pushPointOutsideHorseBody(this.tmpTarget, 0.05, phi >= 0 ? side : -side);

    const desiredFrontPole = new THREE.Vector3()
      .copy(this.tmpFwd)
      .multiplyScalar(lerp(0.80, 0.25, smootherstep(0.16, 0.58, u)))
      .addScaledVector(bodyFwdVec, smootherstep(0.18, 0.60, u) * 0.85)
      .setY(0.28)
      .normalize();

    this.farLegPoleS.lerp(desiredFrontPole, 0.38).normalize();
    this.tmpPole.copy(this.farLegPoleS);
    solveTwoBone(hipFar, this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[farFoot], out.ankle[farFoot]);
    this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, frontBell * 0.26 + Math.sin(blendProsotan * Math.PI) * 0.22, out);

    // 4) Tangan: Tangan dekat menyentuh rok pelana kiri saat meluncur prosotan, tangan jauh rileks di depan dada (0% siku terpelintir ke belakang!)
    const wCos = Math.cos(worldYaw);
    const wSin = Math.sin(worldYaw);
    const pommelTouch = this.tmpGripFront
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.18)
      .setY(pommel.y - 0.02);

    const sTouch = smootherstep(0.0, 0.22, u);
    const sSlideHands = smootherstep(0.36, 0.88, u);
    const balOut = Math.sin(sSlideHands * Math.PI);

    for (let i = 0; i < 2; i++) {
      const sH = i === 0 ? 1 : -1;
      const startH = this.dismountStartPose.hand[i];
      const endH = landStand.hand[i];
      const dstH = i === 0 ? this.tmpHandL : this.tmpHandR;

      const naturalFrontPt = new THREE.Vector3(
        out.pelvis.x + wCos * sH * (DIM.shoulderHalf + 0.06) + wSin * 0.14,
        out.pelvis.y + 0.08,
        out.pelvis.z - wSin * sH * (DIM.shoulderHalf + 0.06) + wCos * 0.14
      );

      dstH.lerpVectors(startH, i !== nearFoot ? pommelTouch : naturalFrontPt, sTouch);
      dstH.lerp(endH, sSlideHands);
      dstH.x += (wCos * sH * 0.08 + wSin * 0.12) * balOut;
      dstH.y += 0.07 * balOut;
      dstH.z += (-wSin * sH * 0.08 + wCos * 0.12) * balOut;
      horseModel.pushPointOutsideHorseBody(dstH, 0.04, side);
    }

    this.tmpPoleL.set(wCos * 0.52 - wSin * 0.55, -0.74, -wSin * 0.52 - wCos * 0.55).normalize();
    this.tmpPoleR.set(-wCos * 0.52 - wSin * 0.55, -0.74, wSin * 0.52 - wCos * 0.55).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);

    if (u < 0.10) {
      blendWorldPoses(this.dismountStartPose, out, smootherstep(0.0, 0.10, u), out);
    } else if (u > 0.88) {
      blendWorldPoses(out, landStand, smootherstep(0.88, 1.0, u), out);
    }
  }

  private computeDismountPose(
    u: number,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    out: WorldPose
  ) {
    if (this.dismountVariant === 'front_slide') {
      this.computeDismountFrontSlidePose(u, horseLoco, horseModel, out);
    } else {
      this.computeDismountRearHopPose(u, horseLoco, horseModel, out);
    }
  }

  step(
    dt: number,
    humanLoco: Locomotion,
    humanRig: Rig,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    camLookYaw: number
  ) {
    if (!this.isActive) {
      horseLoco.isMountedOrBusy = false;
      return;
    }

    horseLoco.isMountedOrBusy = true;
    humanRig.face.update(dt);
    copyWorldPose(this.prevRiderPose, this.curRiderPose);

    this.computeSeatedPose(dt, horseLoco, horseModel, camLookYaw, this.seatedPose);

    if (this.state === 'mounting') {
      this.timer += dt;
      const u = clamp(this.timer / MOUNT_DURATION, 0, 1);
      this.computeMountPose(u, horseLoco, horseModel, this.curRiderPose);

      if (u >= 1) {
        this.state = 'mounted';
        this.curBodyYaw = horseLoco.heading;
        copyWorldPose(this.curRiderPose, this.seatedPose);
      }
    } else if (this.state === 'mounted') {
      this.curBodyYaw = horseLoco.heading;
      copyWorldPose(this.curRiderPose, this.seatedPose);
    } else if (this.state === 'dismounting') {
      this.timer += dt;
      const dismountDur =
        this.dismountVariant === 'front_slide' ? DISMOUNT_FRONT_SLIDE_DURATION : DISMOUNT_REAR_DURATION;
      const u = clamp(this.timer / dismountDur, 0, 1);
      this.computeDismountPose(u, horseLoco, horseModel, this.curRiderPose);

      if (u >= 1) {
        this.state = 'unmounted';
        horseLoco.isMountedOrBusy = false;
        const wp = this.dismountStandPose;
        humanLoco.handoffFromExternal({
          x: this.dismountLandX,
          z: this.dismountLandZ,
          y: this.dismountLandY,
          vx: 0,
          vz: 0,
          heading: this.dismountYaw,
          leftAnkle: { x: wp.ankle[0].x, z: wp.ankle[0].z },
          rightAnkle: { x: wp.ankle[1].x, z: wp.ankle[1].z },
        });
        humanActions.state = 'grounded';
        copyWorldPose(humanActions.curWorldPose, wp);
        copyWorldPose(humanActions.prevWorldPose, wp);
        writeWorldPoseToRig(wp, humanLoco, humanRig);
        return;
      }
    }

    humanLoco.x = this.curRiderPose.pelvis.x;
    humanLoco.z = this.curRiderPose.pelvis.z;
    humanLoco.groundS.value = this.curRiderPose.groundY;
    humanLoco.heading = this.curBodyYaw;
    humanLoco.vx = horseLoco.vx;
    humanLoco.vz = horseLoco.vz;
    copyWorldPose(humanActions.prevWorldPose, this.prevRiderPose);
    copyWorldPose(humanActions.curWorldPose, this.curRiderPose);
    writeWorldPoseToRig(this.curRiderPose, humanLoco, humanRig);
  }
}
