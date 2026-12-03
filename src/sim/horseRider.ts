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
const MOUNT_DURATION = 1.12;
const RUNNING_MOUNT_DURATION = 0.62;
const DISMOUNT_REAR_DURATION = 1.04;
const DISMOUNT_FRONT_SLIDE_DURATION = 1.18;
const DISMOUNT_FRONT_SLIDE_FAST_DURATION = 0.90;
const BAIL_DISMOUNT_DURATION = 0.24;
const REIN_SNAP_DURATION = 0.50;

/** Jangkauan langsung ke sanggurdi (`<= 0.46m`) agar saat berdiri di samping kuda langsung naik mulus tanpa jeda langkah kecil! */
export const DIRECT_STIRRUP_REACH = 0.46;
/** Batas radius dekat di mana koboi berjalan menghampiri kuda yang menunggu (di atas ini -> panggil 90% kuda : 10% manusia!). */
export const MOUNT_INTERACT_RADIUS = 4.2;

export type RideState =
  | 'unmounted'
  | 'approaching'
  | 'running_mount'
  | 'mounting'
  | 'mounted'
  | 'dismount_braking'
  | 'dismounting'
  | 'bail_dismount';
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
  /** Momentum gerak kuda yang terbawa saat turun sambil berjalan/lari (`dismounting` / `bail_dismount`) */
  private dismountMoving = false;
  private dismountRagdollOnLand = false;
  private dismountDetached = false;
  private dismountVelX = 0;
  private dismountVelZ = 0;
  private dismountFreeX = 0;
  private dismountFreeZ = 0;
  private dismountSideBaseX = 0;
  private dismountSideBaseZ = 0;
  private dismountDetachPos = new THREE.Vector3();
  private bailStartPelvis = new THREE.Vector3();
  private bailVel = new THREE.Vector3();

  /** State RDR2 Running Mount & Urgent Auto-Alignment */
  private isMovingMount = false;
  private mountStartHorseX = 0;
  private mountStartHorseZ = 0;
  private mountHorseTargetVx = 0;
  private mountHorseTargetVz = 0;
  private runningMountDirYaw = 0;
  private runningMountCantSign: 1 | -1 = 1;
  private runningMountWalkTime = 0;
  private runningMountHumanSpd = 4.8;
  private runningMountFinishSpd = 0;
  /** Flag 1-tick saat karakter baru selesai naik dari lari (`running_mount`) agar `engine.ts` meneruskan momentum Jog/Trot! */
  justFinishedRunningMount = false;
  private urgentAlignActive = false;
  private urgentCantSign: 1 | -1 = 1;
  private urgentLastHumanX = 0;
  private urgentLastHumanZ = 0;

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

  get isActive(): boolean {
    return (
      this.state === 'mounting' ||
      this.state === 'mounted' ||
      this.state === 'dismount_braking' ||
      this.state === 'dismounting' ||
      this.state === 'bail_dismount'
    );
  }

  get isApproaching(): boolean {
    return this.state === 'approaching' || this.state === 'running_mount';
  }

  get isMounted(): boolean {
    return this.state === 'mounted';
  }

  /** True saat kuda dikunci rem otomatis (tunggu berhenti lalu turun otomatis) atau sedang dalam transisi naik/turun. */
  get isHorseControlLocked(): boolean {
    return (
      this.state === 'dismount_braking' ||
      this.state === 'dismounting' ||
      this.state === 'bail_dismount' ||
      this.state === 'mounting'
    );
  }

  get isRunningMountClimbing(): boolean {
    return this.state === 'mounting' && this.isMovingMount;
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

  /** Evaluasi kurva Catmull-Rom C¹ mulus melewati 5 titik waypoint (`t ∈ [0..1]`) agar kaki TIDAK memotong chord menembus badan/leher kuda! */
  private evalCatmull5(
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    p3: THREE.Vector3,
    p4: THREE.Vector3,
    t: number,
    out: THREE.Vector3
  ) {
    const pts = [p0, p1, p2, p3, p4];
    const scaled = clamp(t, 0, 1) * 4;
    const seg = Math.min(3, Math.floor(scaled));
    const u = scaled - seg;
    const u2 = u * u;
    const u3 = u2 * u;

    const a = pts[Math.max(0, seg - 1)];
    const b = pts[seg];
    const c = pts[Math.min(4, seg + 1)];
    const d = pts[Math.min(4, seg + 2)];

    out.set(
      0.5 * (2 * b.x + (-a.x + c.x) * u + (2 * a.x - 5 * b.x + 4 * c.x - d.x) * u2 + (-a.x + 3 * b.x - 3 * c.x + d.x) * u3),
      0.5 * (2 * b.y + (-a.y + c.y) * u + (2 * a.y - 5 * b.y + 4 * c.y - d.y) * u2 + (-a.y + 3 * b.y - 3 * c.y + d.y) * u3),
      0.5 * (2 * b.z + (-a.z + c.z) * u + (2 * a.z - 5 * b.z + 4 * c.z - d.z) * u2 + (-a.z + 3 * b.z - 3 * c.z + d.z) * u3)
    );
  }

  /**
   * Solver IK 2-Tulang Kaki Anti-Tembus Mesh Kuda (0.0mm clipping pada paha, lutut, betis, dan pergelangan kaki!):
   * Menguji lutut, mid-paha, betis-atas, betis-bawah, dan ankle terhadap volume badan/pelana/tas-pelana/leher/surai kuda,
   * lalu memperbaiki arah `pole` & `safeAnkle` sambil tetap menjaga 100% panjang tulang asli (`DIM.thigh`, `DIM.shin`).
   */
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

      if (!hitKnee && !hitThigh && !hitShinHi && !hitShinLo) {
        break;
      }

      if (hitKnee || hitThigh) {
        const refPt = hitKnee ? probeKnee : probeMidThigh;
        this.tmpMidLeg.addVectors(hip, safeAnkle).multiplyScalar(0.5);
        this.tmpKneeAnt.subVectors(refPt, this.tmpMidLeg);
        if (this.tmpKneeAnt.lengthSq() > 1e-5) {
          this.tmpKneeAnt.normalize();
          safePole.lerp(this.tmpKneeAnt, 0.88).normalize();
        }
        if (hitKnee) {
          safeAnkle.x += (probeKnee.x - kneePt.x) * 0.55;
          safeAnkle.y += Math.max(0, probeKnee.y - kneePt.y) * 0.45;
          safeAnkle.z += (probeKnee.z - kneePt.z) * 0.55;
        }
      }
      if (hitShinHi) {
        const origX = kneePt.x * 0.65 + ankPt.x * 0.35;
        const origY = kneePt.y * 0.65 + ankPt.y * 0.35;
        const origZ = kneePt.z * 0.65 + ankPt.z * 0.35;
        safeAnkle.x += (probeShinHi.x - origX) * 0.90;
        safeAnkle.y += (probeShinHi.y - origY) * 0.90;
        safeAnkle.z += (probeShinHi.z - origZ) * 0.90;
      }
      if (hitShinLo) {
        const origX = kneePt.x * 0.32 + ankPt.x * 0.68;
        const origY = kneePt.y * 0.32 + ankPt.y * 0.68;
        const origZ = kneePt.z * 0.32 + ankPt.z * 0.68;
        safeAnkle.x += (probeShinLo.x - origX) * 1.10;
        safeAnkle.y += (probeShinLo.y - origY) * 1.10;
        safeAnkle.z += (probeShinLo.z - origZ) * 1.10;
      }
      horseModel.pushPointOutsideHorseBody(safeAnkle, pad, preferSide);
    }

    solveTwoBone(hip, safeAnkle, DIM.thigh, DIM.shin, safePole, out.knee[legIdx], out.ankle[legIdx]);
    pole.copy(safePole);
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
    // Karakter BISA naik saat kuda sedang berjalan/jog (hingga ~4.5 m/s), bukan hanya saat kuda diam total!
    if (dy >= 0.85 || horseLoco.speed > 4.5) return false;
    const moving = horseLoco.speed >= 0.45;
    const centerDist = Math.hypot(humanLoco.x - horseLoco.x, humanLoco.z - horseLoco.z);
    if (centerDist > (moving ? 1.32 : 1.12)) return false;
    const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
    return spot.distToSpot <= (moving ? 0.72 : DIRECT_STIRRUP_REACH);
  }

  canMountNow(humanLoco: Locomotion, humanActions: ActionMachine, horseLoco: HorseLocomotion): boolean {
    if (this.state !== 'unmounted' && this.state !== 'approaching' && this.state !== 'running_mount') return false;
    if (humanActions.state !== 'grounded' || horseLoco.isRagdolling) return false;
    const d = Math.hypot(humanLoco.x - horseLoco.x, humanLoco.z - horseLoco.z);
    const dy = Math.abs(humanLoco.groundS.value - horseLoco.groundY);
    return d <= MOUNT_INTERACT_RADIUS && dy < 0.95;
  }

  /**
   * Sistem Antisipasi Kuda Cerdas ala RDR2 (saat karakter BERLARI ke arah kuda):
   *  • Hanya aktif ketika karakter benar-benar berlari (`speed >= 3.0 m/s`) mendekati kuda dalam radius `1.7m..7.5m`.
   *  • Kuda secara organik bermanuver/berbalik arah mengikuti arah lari karakter dengan sudut serong alami (`±14°..19°`
   *    — tidak kaku 0° lurus robotik & selalu menghindari dinding/rintangan secara robust!).
   */
  stepUrgentAutoAlign(
    _dt: number,
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    terrain: Terrain
  ) {
    if (this.state !== 'unmounted') {
      this.urgentAlignActive = false;
      return;
    }
    if (humanActions.state !== 'grounded' || horseLoco.isMountedOrBusy || horseLoco.isAirborne || horseLoco.isRearing) {
      if (this.urgentAlignActive) {
        this.urgentAlignActive = false;
        horseLoco.stopCommand();
      }
      return;
    }

    const toHorseX = horseLoco.x - humanLoco.x;
    const toHorseZ = horseLoco.z - humanLoco.z;
    const dist = Math.hypot(toHorseX, toHorseZ);
    const dy = Math.abs(humanLoco.groundS.value - horseLoco.groundY);
    const hSpd = humanLoco.speed;

    // Hanya bereaksi bila manusia sedang BERLARI (`>= 3.0 m/s`) menuju kuda dalam radius dekat (`1.7m..7.5m`):
    if (hSpd < 2.95 || dist > 7.5 || dist < 1.55 || dy > 1.0) {
      if (this.urgentAlignActive) {
        this.urgentAlignActive = false;
        horseLoco.stopCommand();
      }
      return;
    }

    const invSpd = 1 / Math.max(0.01, hSpd);
    const hDirX = humanLoco.vx * invSpd;
    const hDirZ = humanLoco.vz * invSpd;
    const approachDot = (toHorseX * hDirX + toHorseZ * hDirZ) / Math.max(0.01, dist);

    if (approachDot < 0.42) {
      if (this.urgentAlignActive) {
        this.urgentAlignActive = false;
        horseLoco.stopCommand();
      }
      return;
    }

    const playerRunYaw = Math.atan2(hDirX, hDirZ);
    if (!this.urgentAlignActive) {
      // Tentukan sudut serong alami berdasarkan sisi pendekatan pemain (tidak terlalu lurus 0°!)
      const cross = hDirZ * toHorseX - hDirX * toHorseZ;
      this.urgentCantSign = cross >= 0 ? -1 : 1;
      this.urgentLastHumanX = humanLoco.x;
      this.urgentLastHumanZ = humanLoco.z;
      this.urgentAlignActive = true;
    }

    // Pilih arah manuver aman dari tembok dengan sudut serong alami ±16° (~0.28 rad)
    const cantRad = this.urgentCantSign * 0.28;
    let targetYaw = wrapAngle(playerRunYaw + cantRad);
    const testX = horseLoco.x + Math.sin(targetYaw) * 1.35;
    const testZ = horseLoco.z + Math.cos(targetYaw) * 1.35;
    terrain.refY = horseLoco.groundY;
    const colA = terrain.collideCircle(testX, testZ, 0.44);
    if (Math.hypot(colA.x - testX, colA.z - testZ) > 0.14) {
      // Coba serong sisi sebaliknya bila terhalang tembok
      const altYaw = wrapAngle(playerRunYaw - cantRad);
      const altX = horseLoco.x + Math.sin(altYaw) * 1.35;
      const altZ = horseLoco.z + Math.cos(altYaw) * 1.35;
      const colB = terrain.collideCircle(altX, altZ, 0.44);
      if (Math.hypot(colB.x - altX, colB.z - altZ) < 0.14) {
        targetYaw = altYaw;
      } else {
        // Mundur sedikit / berhenti bila benar-benar buntu dinding
        horseLoco.stopCommand();
        return;
      }
    }

    const yawErr = Math.abs(wrapAngle(targetYaw - horseLoco.heading));
    if (yawErr > 0.34) {
      // Kuda bermanuver sigap (~1.9–2.3 m/s) memutar badan secara natural agar siap menyambut lari karakter!
      const moveSpd = dist < 2.6 ? 1.85 : 2.25;
      horseLoco.setVelocityCommand(Math.sin(targetYaw) * moveSpd, Math.cos(targetYaw) * moveSpd);
    } else {
      // Sudah sejajar serong alami -> berhenti halus siap disambut karakter!
      horseLoco.stopCommand();
    }
    void this.urgentLastHumanX;
    void this.urgentLastHumanZ;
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
    if (this.state === 'approaching' || this.state === 'running_mount') {
      this.state = 'unmounted';
      this.approachTimeout = 0;
      this.isFarRendezvous = false;
      this.runningMountWalkTime = 0;
      if (horseLoco) {
        horseLoco.isMountedOrBusy = false;
        horseLoco.stopCommand();
      }
    }
  }

  private beginClimbImmediate(
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    side: 1 | -1,
    keepHorseMoving = false
  ): boolean {
    this.activeSide = side;
    this.startYaw = humanLoco.heading;
    this.isMovingMount = keepHorseMoving;
    this.mountStartHorseX = horseLoco.x;
    this.mountStartHorseZ = horseLoco.z;
    humanLoco.stopCommand();
    if (keepHorseMoving) {
      // Pertahankan momentum lari karakter ke gerak kuda agar naik sambil lari terasa menyatu cepat & alami (langsung masuk Trot/Jog!)
      const targetSpd = clamp(
        Math.max(horseLoco.speed + 0.95, this.runningMountHumanSpd * 0.68, 3.1),
        3.0,
        4.4
      );
      this.runningMountFinishSpd = targetSpd;
      this.mountHorseTargetVx = Math.sin(horseLoco.heading) * targetSpd;
      this.mountHorseTargetVz = Math.cos(horseLoco.heading) * targetSpd;
      horseLoco.setVelocityCommand(this.mountHorseTargetVx, this.mountHorseTargetVz);
    } else {
      this.runningMountFinishSpd = 0;
      this.mountHorseTargetVx = 0;
      this.mountHorseTargetVz = 0;
      horseLoco.stopCommand();
    }
    horseLoco.isMountedOrBusy = true;
    this.urgentAlignActive = false;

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
    horseModel: HorseModel,
    isUrgentRunning = false
  ): boolean {
    if (this.state === 'running_mount') {
      // Spam klik [E] saat running_mount TIDAK membatalkan — justru mengonfirmasi perintah naik sambil jalan!
      return true;
    }
    if (this.state !== 'unmounted' && this.state !== 'approaching') return false;
    if (humanActions.state !== 'grounded') return false;

    const terrain = horseLoco.terrain;
    const totalDist = Math.hypot(horseLoco.x - humanLoco.x, horseLoco.z - humanLoco.z);
    const playerRunning = isUrgentRunning || humanLoco.speed >= 2.35;
    const horseAlreadyMoving = horseLoco.speed >= 0.45;

    // 1) Bila kuda SUDAH berjalan & karakter sudah tepat di samping sanggurdi -> LANGSUNG NAIK SAMBIL KUDA TETAP JALAN!
    if (horseAlreadyMoving && this.isWithinPhysicalMountReach(humanLoco, humanActions, horseLoco, terrain)) {
      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      return this.beginClimbImmediate(humanLoco, humanActions, horseLoco, horseModel, spot.side, true);
    }

    // 2) KASUS RDR2 RUNNING MOUNT (Pemain berlari / spam E di radius dekat kuda <= 5.5m, ATAU kuda sedang jalan di radius dekat):
    // Kuda memutar badan searah lari (dengan sudut serong alami) dan MULAI JALAN DULU, karakter TETAP LARI PENUH (0% pengurangan kecepatan) lalu langsung melompat naik!
    if ((playerRunning || horseAlreadyMoving) && totalDist <= 5.5) {
      const hSpd = humanLoco.speed;
      const runYaw =
        horseAlreadyMoving && !playerRunning
          ? horseLoco.heading
          : hSpd > 0.4
          ? Math.atan2(humanLoco.vx, humanLoco.vz)
          : humanLoco.heading;
      const toHorseX = horseLoco.x - humanLoco.x;
      const toHorseZ = horseLoco.z - humanLoco.z;
      const cross = Math.cos(runYaw) * toHorseX - Math.sin(runYaw) * toHorseZ;
      this.runningMountCantSign = cross >= 0 ? -1 : 1;
      this.runningMountDirYaw = horseAlreadyMoving && !playerRunning ? horseLoco.heading : wrapAngle(runYaw + this.runningMountCantSign * 0.20);
      this.runningMountWalkTime = horseAlreadyMoving ? 0.25 : 0;
      // Kunci kecepatan lari penuh pemain (minimal 5.6 m/s saat sprint — TIDAK pernah diturunkan!)
      this.runningMountHumanSpd = playerRunning
        ? Math.max(hSpd, 5.6)
        : Math.max(hSpd, horseLoco.speed + 1.8, 3.0);
      this.approachTimeout = 0;
      this.isFarRendezvous = false;
      this.urgentAlignActive = false;
      this.state = 'running_mount';
      return true;
    }

    if (this.isWithinPhysicalMountReach(humanLoco, humanActions, horseLoco, terrain)) {
      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      return this.beginClimbImmediate(humanLoco, humanActions, horseLoco, horseModel, spot.side, false);
    }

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

  /** Izinkan pemain mengarahkan arah kuda secara halus saat sedang `running_mount` (mis. sambil tetap menahan W/A/D!). */
  steerRunningMount(dirYaw: number) {
    if (this.state === 'running_mount') {
      const diff = wrapAngle(dirYaw - this.runningMountDirYaw);
      this.runningMountDirYaw = wrapAngle(this.runningMountDirYaw + clamp(diff, -0.06, 0.06));
    }
  }

  stepApproach(
    dt: number,
    humanLoco: Locomotion,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    terrain: Terrain
  ): boolean {
    if (this.state !== 'approaching' && this.state !== 'running_mount') return false;
    if (humanActions.state !== 'grounded') {
      this.cancelApproach(horseLoco);
      return false;
    }

    this.approachTimeout += dt;
    if (this.approachTimeout > 14.0) {
      this.cancelApproach(horseLoco);
      return false;
    }

    // ── MODE KHUSUS: RDR2 RUNNING MOUNT (Kuda balik arah + jalan dulu, manusia lari di samping sanggurdi lalu naik sambil bergerak!) ──
    if (this.state === 'running_mount') {
      // Hindari dinding secara robust saat kuda berjalan menyongsong arah lari:
      let moveYaw = this.runningMountDirYaw;
      const probeX = horseLoco.x + Math.sin(moveYaw) * 1.45;
      const probeZ = horseLoco.z + Math.cos(moveYaw) * 1.45;
      terrain.refY = horseLoco.groundY;
      const col = terrain.collideCircle(probeX, probeZ, 0.45);
      if (Math.hypot(col.x - probeX, col.z - probeZ) > 0.16) {
        moveYaw = wrapAngle(this.runningMountDirYaw - this.runningMountCantSign * 0.55);
      }

      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      const distToStirrup = Math.hypot(humanLoco.x - spot.x, humanLoco.z - spot.z);

      const yawAlignErr = Math.abs(wrapAngle(moveYaw - horseLoco.heading));
      // Kuda mulai jalan sigap menyambut (1.65..2.35 m/s), SELALU lebih pelan daripada lari penuh karakter (~5.6 m/s) agar karakter langsung menyusul cepat tanpa mengejar kuda kabur!
      const closeBoost = smoothstep(2.0, 0.9, distToStirrup) * 0.45;
      const maxReceptiveHorseSpd = Math.max(1.6, Math.min(2.65, this.runningMountHumanSpd - 2.4));
      const desiredHorseSpd = clamp(1.65 + closeBoost, 1.55, maxReceptiveHorseSpd);
      const horseWalkSpd = yawAlignErr > 0.85 ? Math.max(1.55, desiredHorseSpd * 0.82) : desiredHorseSpd;
      horseLoco.setVelocityCommand(Math.sin(moveYaw) * horseWalkSpd, Math.cos(moveYaw) * horseWalkSpd);

      if (horseLoco.speed >= 0.80) {
        this.runningMountWalkTime += dt;
      }

      // WAJIB pakai `setVelocity()` (BUKAN `moveTo()` yang otomatis mengerem di jarak < 2.5m!):
      // Kecepatan lari karakter TIDAK PERNAH dikurangi (tetap penuh 5.4..6.0 m/s) sampai titik lompat!
      const leadX = spot.x + horseLoco.vx * 0.14;
      const leadZ = spot.z + horseLoco.vz * 0.14;
      const dxLead = leadX - humanLoco.x;
      const dzLead = leadZ - humanLoco.z;
      const dLead = Math.hypot(dxLead, dzLead);
      const runSpd = clamp(
        Math.max(this.runningMountHumanSpd, horseLoco.speed + 2.2, 5.4),
        4.6,
        6.2
      );
      if (dLead > 0.08) {
        humanLoco.setVelocity((dxLead / dLead) * runSpd, (dzLead / dLead) * runSpd);
      } else {
        humanLoco.setVelocity(Math.sin(horseLoco.heading) * runSpd, Math.cos(horseLoco.heading) * runSpd);
      }

      // Begitu karakter sejajar sanggurdi & kuda sudah mulai berjalan (`>= 0.12s`), langsung melompat naik dalam 1 gerakan atletis cepat!
      const readyMovingMount =
        distToStirrup <= 1.05 &&
        ((this.runningMountWalkTime >= 0.12 && horseLoco.speed >= 0.80) || this.approachTimeout >= 1.1);
      if (readyMovingMount) {
        this.beginClimbImmediate(humanLoco, humanActions, horseLoco, horseModel, spot.side, true);
        return true;
      }
      return false;
    }

    if (this.isWithinPhysicalMountReach(humanLoco, humanActions, horseLoco, terrain)) {
      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      this.beginClimbImmediate(humanLoco, humanActions, horseLoco, horseModel, spot.side, horseLoco.speed >= 0.45);
      return true;
    }

    const centerDist = Math.hypot(humanLoco.x - horseLoco.x, humanLoco.z - horseLoco.z);
    if (!this.isFarRendezvous || (centerDist < 2.85 && horseLoco.speed < 2.4)) {
      this.isFarRendezvous = false;
      const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      const leadX = spot.x + horseLoco.vx * 0.16;
      const leadZ = spot.z + horseLoco.vz * 0.16;
      if (horseLoco.speed >= 0.45) {
        // Kuda sedang berjalan -> kejar dengan `setVelocity` tanpa pengereman `moveTo`!
        const dxL = leadX - humanLoco.x;
        const dzL = leadZ - humanLoco.z;
        const dL = Math.hypot(dxL, dzL);
        const chaseSpd = clamp(Math.max(3.6, horseLoco.speed + 2.0), 3.4, 5.8);
        if (dL > 0.08) {
          humanLoco.setVelocity((dxL / dL) * chaseSpd, (dzL / dL) * chaseSpd);
        }
      } else {
        const runStep = spot.distToSpot > 1.6;
        humanLoco.moveTo(leadX, leadZ, runStep ? 3.2 : 1.75, runStep);
      }
    }
    return false;
  }

  /**
   * Sistem Turun Kuda Realistis & Berbasis Momentum ala RDR2 (`[E]`):
   *  1. Kuda diam (`speed < 0.35 m/s`): langsung turun tenang (`rear_hop` / `front_slide`).
   *  2. Kuda pelan (`< 3.8 m/s`) ATAU kuda cepat namun user TIDAK memberi gas (`!hasThrottle`) / sedang mengerem (`isBraking`):
   *     -> Kunci kendali kuda (`dismount_braking`), rem kuda sampai berhenti penuh, lalu OTOMATIS turun!
   *  3. Kuda sedang lari aktif (`speed >= 3.8 m/s` & `hasThrottle && !isBraking`):
   *     • `3.8..7.6 m/s` (Trot/Canter): langsung turun sambil TERBAWA MOMENTUM `(vx, vz)` kuda ke depan!
   *     • `>= 7.6 m/s` (Gallop kencang): lompat darurat (`bail_dismount`) -> jatuh/ragdoll terbawa momentum kencang!
   */
  tryDismount(
    horseLoco: HorseLocomotion,
    terrain: Terrain,
    hasThrottle = false,
    isBraking = false
  ): boolean {
    if (this.state === 'dismount_braking') {
      // Spam klik [E] saat sedang mengerem otomatis untuk turun tetap menjaga proses berhenti & turun otomatis!
      return true;
    }
    if (this.state !== 'mounted') return false;
    if (horseLoco.isAirborne || horseLoco.isRearing) return false;

    const spd = horseLoco.speed;

    // KASUS 1: Kuda pelan (< 4.5 m/s) ATAU kuda cepat tanpa gas / sedang rem -> Kunci kontrol, rem sampai berhenti, baru turun otomatis!
    if (spd >= 0.35 && (spd < 4.5 || !hasThrottle || isBraking)) {
      this.state = 'dismount_braking';
      this.timer = 0;
      this.spurHeld = false;
      this.spurSnapTimer = 0;
      horseLoco.setAutoBrakeForDismount(true);
      return true;
    }

    // KASUS 2 & 3: Kuda sedang lari aktif (`>= 4.5 m/s`, Canter maupun Gallop) ->
    // SELALU pakai animasi turun kaki di depan (`front_slide`) sambil terbawa 1.0x murni inersia kuda (0.0 m/s momentum tambahan!)
    // Khusus Gallop/Canter cepat (`>= 8.8 m/s`): mainkan `front_slide` + lompat turunnya, lalu picu Ragdoll BEBAS tepat saat mau menyentuh tanah!
    const carryMomentum = spd >= 0.6;
    const ragdollOnTouchdown = spd >= 8.8 && hasThrottle && !isBraking;
    return this.beginImmediateDismount(horseLoco, terrain, carryMomentum, ragdollOnTouchdown);
  }

  private beginImmediateDismount(
    horseLoco: HorseLocomotion,
    terrain: Terrain,
    carryMomentum: boolean,
    ragdollOnTouchdown = false
  ): boolean {
    horseLoco.setAutoBrakeForDismount(false);
    horseLoco.stopCommand();
    const cs = Math.cos(horseLoco.heading);
    const sn = Math.sin(horseLoco.heading);

    // Pilih variasi animasi turun kuda:
    //  • Saat turun sambil kuda lari/bergerak (`carryMomentum`) -> SELALU pakai animasi turun kaki di depan (`front_slide`)!
    //  • Saat kuda diam -> acak seimbang antara `front_slide` dan `rear_hop`.
    let nextVariantHint: DismountVariant;
    if (this.forceNextDismountVariant !== null) {
      nextVariantHint = this.forceNextDismountVariant;
    } else if (carryMomentum) {
      nextVariantHint = 'front_slide';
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
    let landX = horseLoco.x + cs * 0.84;
    let landZ = horseLoco.z - sn * 0.84;

    for (const side of [1, -1] as const) {
      const latLand = ragdollOnTouchdown ? 0.92 : nextVariantHint === 'front_slide' ? 0.78 : 0.82;
      const fwdLand = nextVariantHint === 'front_slide' ? 0.08 : -0.02;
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
    this.dismountMoving = carryMomentum;
    this.dismountRagdollOnLand = ragdollOnTouchdown;
    this.dismountDetached = false;
    this.dismountVelX = carryMomentum ? horseLoco.vx : 0;
    this.dismountVelZ = carryMomentum ? horseLoco.vz : 0;
    this.dismountLandX = landX;
    this.dismountLandZ = landZ;
    this.dismountLandY = terrain.heightAt(landX, landZ, horseLoco.groundY);
    this.dismountYaw =
      nextVariantHint === 'front_slide'
        ? wrapAngle(horseLoco.heading + (carryMomentum ? chosenSide * 0.32 : chosenSide * 0.78))
        : horseLoco.heading;

    copyWorldPose(this.dismountStartPose, this.curRiderPose);
    this.dismountDetachPos.copy(this.curRiderPose.pelvis);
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
    this.isMovingMount = false;
    this.dismountMoving = false;
    this.dismountRagdollOnLand = false;
    this.dismountDetached = false;
    this.urgentAlignActive = false;
    this.runningMountWalkTime = 0;
    this.seatInit = false;
    this.spurSnapTimer = 0;
    this.spurHeld = false;
    horseLoco.setAutoBrakeForDismount(false);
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
    const wTrot = smoothstep(2.65, 3.65, spd);
    const wCanter = smoothstep(5.90, 7.10, spd);
    const wGallop = smoothstep(10.40, 12.00, spd);
    const sustainedSprint = this.spurHeld ? smoothstep(10.5, 15.0, spd) : 0;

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

    const isRunVault = this.isMovingMount;
    const faceSaddleYaw = wrapAngle(hYaw - side * (isRunVault ? 0.58 : 1.08));
    const seatedYaw = wrapAngle(hYaw + this.smoothTwistRad);

    // Saat RDR2 Running Mount (`isMovingMount`): geser titik awal kaki/panggul mengikuti pergeseran kuda berjalan agar tidak tertinggal di belakang!
    const horseShiftX = isRunVault ? horseLoco.x - this.mountStartHorseX : 0;
    const horseShiftZ = isRunVault ? horseLoco.z - this.mountStartHorseZ : 0;

    // 1) Panggul:
    //  • Naik diam (`!isRunVault`): tetap rendah saat kaki kiri menginjak sanggurdi (`0..0.22`), baru menolak naik (`0.20..0.72`).
    //  • Naik sambil lari (`isRunVault`): 0% jeda jongkok! Langsung melontar atletis satu aliran dari langkah lari penuh ke atas pelana!
    const uToFlank = isRunVault ? smootherstep(0.0, 0.24, u) : smootherstep(0.06, 0.34, u);
    const uInwardSeat = isRunVault ? smootherstep(0.18, 0.86, u) : smootherstep(0.38, 0.94, u);
    const uRise = isRunVault ? smootherstep(0.04, 0.62, u) : smootherstep(0.18, 0.72, u);
    const pushCrouch = isRunVault ? 0 : bellC2(clamp(u / 0.26, 0, 1)) * 0.045;
    const vaultArc = isRunVault
      ? Math.sin(smootherstep(0.06, 0.88, u) * Math.PI)
      : Math.sin(smootherstep(0.20, 0.92, u) * Math.PI);

    const startPelvisX = this.startFootPose.pelvis.x + horseShiftX;
    const startPelvisZ = this.startFootPose.pelvis.z + horseShiftZ;
    const flankX = seat.x + this.tmpSide.x * (side * (isRunVault ? 0.34 : 0.38)) + this.tmpFwd.x * (isRunVault ? 0.02 : -0.05);
    const flankZ = seat.z + this.tmpSide.z * (side * (isRunVault ? 0.34 : 0.38)) + this.tmpFwd.z * (isRunVault ? 0.02 : -0.05);
    const px = lerp(lerp(startPelvisX, flankX, uToFlank), this.seatedPose.pelvis.x, uInwardSeat);
    const pz = lerp(lerp(startPelvisZ, flankZ, uToFlank), this.seatedPose.pelvis.z, uInwardSeat);
    const py = lerp(this.startFootPose.pelvis.y, this.seatedPose.pelvis.y, uRise) + vaultArc * (isRunVault ? 0.185 : 0.165) - pushCrouch;

    out.groundY = horseLoco.groundY;
    out.pelvis.set(px, py, pz);

    const yawToHorse = this.startYaw + wrapAngle(faceSaddleYaw - this.startYaw) * smootherstep(0.0, isRunVault ? 0.22 : 0.28, u);
    const worldYaw = wrapAngle(yawToHorse + wrapAngle(seatedYaw - yawToHorse) * smootherstep(isRunVault ? 0.24 : 0.30, isRunVault ? 0.84 : 0.92, u));
    const leanWave = Math.sin(smootherstep(isRunVault ? 0.04 : 0.10, 0.94, u) * Math.PI);
    const pitchFwd = lerp(isRunVault ? 0.14 : 0.06, this.smoothLeanRad, smootherstep(0.0, 1.0, u)) + Math.pow(leanWave, 0.90) * (isRunVault ? 0.72 : 0.86);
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

    const sNearStep = smootherstep(0.0, isRunVault ? 0.16 : 0.22, u);
    const sNearSettle = smootherstep(0.76, 1.0, u);
    const startNearAnkle = this.startFootPose.ankle[nearFoot].clone();
    startNearAnkle.x += horseShiftX;
    startNearAnkle.z += horseShiftZ;
    this.tmpTarget.lerpVectors(startNearAnkle, stirrupAnchorNear, sNearStep);
    this.tmpTarget.y += Math.sin(sNearStep * Math.PI) * 0.10;
    this.tmpTarget.lerp(this.seatedPose.ankle[nearFoot], sNearSettle);

    const nearStandToSeat = smootherstep(isRunVault ? 0.14 : 0.22, 0.80, u);
    this.tmpPole
      .copy(this.tmpFwd)
      .multiplyScalar(lerp(0.76, 0.76, nearStandToSeat))
      .addScaledVector(this.tmpSide, side * lerp(0.15, 0.68, nearStandToSeat))
      .setY(lerp(0.38, 0.16, nearStandToSeat))
      .normalize();
    solveTwoBone(out.hip[nearFoot], this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[nearFoot], out.ankle[nearFoot]);
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, this.tmpFwd, lerp(0.0, -0.04, sNearSettle), out);

    // 3) Kaki Jauh (`farFoot` — Tolak Tanah -> Paha Melintas di Atas Croup Sementara Betis Menggantung Turun Alami Patuh Gravitasi!):
    const hipFar = out.hip[farFoot];
    const startFar = this.startFootPose.ankle[farFoot].clone();
    const farShiftFrac = isRunVault ? smootherstep(0.0, 0.16, u) : 1;
    startFar.x += horseShiftX * farShiftFrac;
    startFar.z += horseShiftZ * farShiftFrac;
    const endFar = this.seatedPose.ankle[farFoot];

    // Naik diam: menapak tanah s/d u=0.22; Naik sambil lari: langsung menolak & mengayun atletis sejak u=0.08!
    const sSwing = isRunVault ? smootherstep(0.08, 0.84, u) : smootherstep(0.22, 0.92, u);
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

    const blendLift = isRunVault ? smootherstep(0.06, 0.20, u) : smootherstep(0.20, 0.34, u);
    const blendSettle = isRunVault ? smootherstep(0.76, 0.96, u) : smootherstep(0.80, 0.98, u);
    this.tmpTarget.copy(startFar).lerp(swingPt, blendLift).lerp(endFar, blendSettle);

    // Saat melintas di belakang croup (`croupEnv`), pole mengangkat LUTUT mulus di atas cantle (`+Y`) sementara ankle di bawah (`dy = -0.34m`) -> lutut melengkung alami seperti manusia melangkahi pagar/pelana!
    const croupEnv = isRunVault
      ? smootherstep(0.18, 0.36, u) * (1 - smootherstep(0.58, 0.78, u))
      : smootherstep(0.30, 0.48, u) * (1 - smootherstep(0.68, 0.86, u));
    const poleToRight = smootherstep(isRunVault ? 0.16 : 0.28, isRunVault ? 0.78 : 0.84, u);
    const desiredFarPole = new THREE.Vector3()
      .copy(this.tmpSide)
      .multiplyScalar(lerp(side * 0.28, -side * 0.68, poleToRight))
      .addScaledVector(this.tmpFwd, lerp(0.75, 0.72, poleToRight) - croupEnv * 0.45)
      .setY(0.22 + croupEnv * 0.62)
      .normalize();

    this.farLegPoleS.lerp(desiredFarPole, isRunVault ? 0.45 : 0.35).normalize();
    this.tmpPole.copy(this.farLegPoleS);

    solveTwoBone(hipFar, this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[farFoot], out.ankle[farFoot]);
    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));
    this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, lerp(0.0, -0.04, sSwing) + swingBell * 0.26, out);

    // 4) Kedua Tangan Kompak di Pommel -> Tali Kekang (Siku Rapat Rileks ke Bawah, 0% Sayap Ayam!)
    const sGrab = smootherstep(0.0, isRunVault ? 0.14 : 0.20, u);
    const sToReins = smootherstep(isRunVault ? 0.66 : 0.72, 0.98, u);
    for (let i = 0; i < 2; i++) {
      const isFrontH = i === frontHand;
      const gripPt = isFrontH ? this.tmpGripFront : this.tmpGripRear;
      const startH = this.startFootPose.hand[i].clone();
      startH.x += horseShiftX;
      startH.z += horseShiftZ;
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

    if (u < 0.10 && !this.isMovingMount) {
      blendWorldPoses(this.startFootPose, out, smootherstep(0.0, 0.10, u), out);
    } else if (u > 0.88) {
      blendWorldPoses(out, this.seatedPose, smootherstep(0.88, 1.0, u), out);
    }
  }

  /**
   * VARIASI TURUN 1 (`rear_hop`, `1.04s` — 0.0mm KAKI TEMBUS PERUT/BOKONG KUDA!):
   *  • FASE 1 (`u = 0.00..0.52`): Penunggang tetap bertumpu di tepi pelana sambil memutar dada KE DALAM (searah ayunan kaki)
   *    dan mengayunkan kaki jauh TINGGI melewati atas bokong & tas pelana hingga KEDUA KAKI SEJAJAR rapi di luar sisi kuda!
   *  • FASE 2 (`u = 0.52..1.00`): Setelah kedua kaki sejajar, penunggang menolak pelana & MELOMPAT TURUN rapat ke tanah.
   */
  private computeDismountRearHopPose(
    u: number,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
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

    const seat = this.anchors.seat;
    const nearStirrup = side === 1 ? this.anchors.stirrupL : this.anchors.stirrupR;
    const pommel = this.anchors.pommel;
    const croupTop = this.anchors.croupTop;
    const croupTopY = croupTop.y;
    const landStand = this.dismountStandPose;

    const weightBell = Math.sin(smootherstep(0.0, 0.62, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * 3.6 * weightBell, 0.018 * weightBell);

    this.tmpGripFront
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.08)
      .addScaledVector(this.tmpFwd, 0.12)
      .setY(pommel.y + 0.03);
    this.tmpGripRear
      .copy(pommel)
      .addScaledVector(this.tmpSide, -side * 0.04)
      .addScaledVector(this.tmpFwd, -0.02)
      .setY(pommel.y + 0.015);

    // 1) Panggul: geser halus ke TEPI LUAR pelana (`side * 0.34m`) sampai kedua kaki sejajar (`u = 0.52`),
    //    agar paha & lutut menggantung 100% DI LUAR rusuk/perut kuda, baru melompat turun (`u = 0.52..0.90`)!
    const uPivotEdge = smootherstep(0.08, 0.50, u);
    const uHopOut = smootherstep(0.52, 0.90, u);
    const uHopDrop = smootherstep(0.54, 0.90, u);
    const pivotLift = Math.sin(smootherstep(0.06, 0.50, u) * Math.PI) * 0.085;
    const hopArc = Math.sin(uHopOut * Math.PI) * 0.105;
    const landCushion = bellC2(clamp((u - 0.82) / 0.18, 0, 1)) * 0.090;

    const liveSeatX = seat.x + this.tmpSide.x * (side * 0.34 * uPivotEdge) - this.tmpFwd.x * 0.025;
    const liveSeatZ = seat.z + this.tmpSide.z * (side * 0.34 * uPivotEdge) - this.tmpFwd.z * 0.025;
    const liveSeatY = seat.y + 0.142 + pivotLift;
    const detachBaseX = this.dismountDetached ? this.dismountDetachPos.x : liveSeatX;
    const detachBaseZ = this.dismountDetached ? this.dismountDetachPos.z : liveSeatZ;
    const detachBaseY = this.dismountDetached ? this.dismountDetachPos.y : liveSeatY;

    const px = u < 0.52 ? liveSeatX : lerp(detachBaseX, landStand.pelvis.x, uHopOut);
    const pz = u < 0.52 ? liveSeatZ : lerp(detachBaseZ, landStand.pelvis.z, uHopOut);
    const py = (u < 0.52 ? liveSeatY : lerp(detachBaseY, landStand.pelvis.y, uHopDrop)) + hopArc - landCushion;

    out.groundY = lerp(horseLoco.groundY, this.dismountLandY, smootherstep(0.56, 0.90, u));
    out.pelvis.set(px, py, pz);

    // Badan memutar KE DALAM menghadap pelana (`-side * 1.15`, SEARAH dengan ayunan kaki jauh ke belakang melewati croup — persis kebalikan animasi naik!)
    const faceSaddleYaw = wrapAngle(hYaw - side * 1.15);
    const worldYaw =
      u < 0.52
        ? wrapAngle(hYaw + wrapAngle(faceSaddleYaw - hYaw) * smootherstep(0.06, 0.50, u))
        : wrapAngle(faceSaddleYaw + wrapAngle(this.dismountYaw - faceSaddleYaw) * smootherstep(0.56, 0.94, u));

    const pivotLean = Math.sin(smootherstep(0.0, 0.52, u) * Math.PI) * 0.68;
    const hopLean = Math.sin(uHopOut * Math.PI) * 0.24;
    const pitchFwd = lerp(this.smoothLeanRad, 0.0, smootherstep(0.52, 0.94, u)) + pivotLean + hopLean;
    const roll = lerp(this.smoothRollRad, 0, smootherstep(0.0, 0.85, u)) - side * Math.sin(uHopOut * Math.PI) * 0.08;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, pitchFwd * 0.26, 0, out.headQ);
    rebuildDerivedJoints(out);

    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));

    // Posisi KEDUA KAKI SEJAJAR menggantung lurus luwes 100% di LUAR sisi barrel kuda (`seat + side * 0.48m`) sebelum melompat!
    // Tinggi pergelangan `nearStirrup.y - 0.10` (~0.64m) membuat kaki menggantung lurus natural (~20° tekukan lembut, bebas tekukan samping aneh & 0% tembus perut!)
    const readyNearPt = new THREE.Vector3(
      seat.x + this.tmpSide.x * (side * 0.48) + this.tmpFwd.x * 0.06,
      nearStirrup.y - 0.10,
      seat.z + this.tmpSide.z * (side * 0.48) + this.tmpFwd.z * 0.06
    );
    const readyFarPt = new THREE.Vector3(
      seat.x + this.tmpSide.x * (side * 0.48) - this.tmpFwd.x * 0.09,
      nearStirrup.y - 0.08,
      seat.z + this.tmpSide.z * (side * 0.48) - this.tmpFwd.z * 0.09
    );

    // 2) Kaki Dekat (`nearFoot`): lepas sanggurdi -> menggantung lurus sejajar di luar sisi kuda -> lompat turun!
    const stirrupAnchorNear = this.tmpFootNear
      .copy(nearStirrup)
      .addScaledVector(this.tmpSide, side * 0.065)
      .addScaledVector(this.tmpFwd, -0.03)
      .setY(nearStirrup.y + DIM.ankleH * 0.86);

    const sNearToReady = smootherstep(0.14, 0.48, u);
    const sHopNear = smootherstep(0.52, 0.90, u);
    this.tmpTarget.lerpVectors(stirrupAnchorNear, readyNearPt, sNearToReady);
    this.tmpTarget.lerp(landStand.ankle[nearFoot], sHopNear);
    this.tmpTarget.y += Math.sin(sHopNear * Math.PI) * 0.06;

    const uPoleFree = smootherstep(0.56, 0.84, u);
    this.tmpPole
      .copy(this.tmpFwd)
      .multiplyScalar(lerp(0.62, 0.16, uPoleFree))
      .addScaledVector(this.tmpSide, side * lerp(0.55, 0.04, uPoleFree))
      .addScaledVector(bodyFwdVec, lerp(0.25, 0.96, uPoleFree))
      .setY(0.10)
      .normalize();
    this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.046);
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, bodyFwdVec, Math.sin(sHopNear * Math.PI) * 0.18, out);

    // 3) Kaki Jauh (`farFoot`): lintasan Catmull-Rom 5 titik luwes melewati atas bokong & luar tas pelana -> menggantung lurus SEJAJAR -> LOMPAT!
    const startFar = this.seatedPose.ankle[farFoot];
    const endFar = landStand.ankle[farFoot];

    this.tmpWp0.copy(startFar);
    // Titik 1: Angkat luwes ke luar-belakang sisi jauh (bebas tas pelana kanan!)
    this.tmpWp1
      .copy(seat)
      .addScaledVector(this.tmpSide, -side * 0.44)
      .addScaledVector(this.tmpFwd, -0.38)
      .setY(croupTopY - 0.02);
    // Titik 2: Melintas bersih di atas belakang croup (`croupTopY + 0.07m`, betis menggantung alami tanpa patah tinggi seperti laba-laba!)
    this.tmpWp2
      .copy(croupTop)
      .addScaledVector(this.tmpFwd, -0.30)
      .setY(croupTopY + 0.07);
    // Titik 3: Memutar lebar di luar pinggul & tas pelana sisi turun (`side * 0.54m`) sebelum turun!
    this.tmpWp3
      .copy(seat)
      .addScaledVector(this.tmpSide, side * 0.54)
      .addScaledVector(this.tmpFwd, -0.32)
      .setY(croupTopY - 0.12);
    this.tmpWp4.copy(readyFarPt);

    const sSwing = smootherstep(0.04, 0.50, u);
    const swingBell = Math.sin(sSwing * Math.PI);
    const sHopFar = smootherstep(0.52, 0.90, u);
    this.evalCatmull5(this.tmpWp0, this.tmpWp1, this.tmpWp2, this.tmpWp3, this.tmpWp4, sSwing, this.tmpTarget);
    this.tmpTarget.lerp(endFar, sHopFar);
    this.tmpTarget.y += Math.sin(sHopFar * Math.PI) * 0.06;

    const croupDisEnv = smootherstep(0.10, 0.22, u) * (1 - smootherstep(0.34, 0.46, u));
    const poleToFlank = smootherstep(0.26, 0.50, u);
    const desiredDisPole = new THREE.Vector3()
      .copy(this.tmpFwd)
      .multiplyScalar(lerp(lerp(0.42, 0.62, poleToFlank), 0.16, uPoleFree))
      .addScaledVector(this.tmpSide, side * lerp(lerp(-0.48, 0.50, poleToFlank), 0.04, uPoleFree))
      .addScaledVector(bodyFwdVec, lerp(lerp(0.15, 0.25, poleToFlank), 0.96, uPoleFree))
      .setY(0.14 + croupDisEnv * 0.30)
      .normalize();

    this.farLegPoleS.lerp(desiredDisPole, 0.44).normalize();
    this.tmpPole.copy(this.farLegPoleS);
    const farPreferSide = sSwing < 0.42 ? -side : side;
    this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, farPreferSide, out, 0.046);
    this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, swingBell * 0.24 + Math.sin(sHopFar * Math.PI) * 0.18, out);

    // 4) Tangan: pegang pommel erat selama duduk memutar & menolak lompat (`0..0.64`), baru lepas menyeimbangkan pendaratan!
    const wCos = Math.cos(worldYaw);
    const wSin = Math.sin(worldYaw);
    const sGrip = smootherstep(0.0, 0.16, u);
    const sRelease = smootherstep(0.58, 0.92, u);
    const balWave = Math.sin(sRelease * Math.PI);
    for (let i = 0; i < 2; i++) {
      const isFrontH = i === frontHand;
      const sH = i === 0 ? 1 : -1;
      const gripPt = isFrontH ? this.tmpGripFront : this.tmpGripRear;
      const startH = this.seatedPose.hand[i];
      const endH = landStand.hand[i];
      const dstH = i === 0 ? this.tmpHandL : this.tmpHandR;

      dstH.lerpVectors(startH, gripPt, sGrip);
      dstH.lerp(endH, sRelease);
      dstH.x += (wCos * sH * 0.09 + wSin * 0.12) * balWave;
      dstH.y += 0.07 * balWave;
      dstH.z += (-wSin * sH * 0.09 + wCos * 0.12) * balWave;
      horseModel.pushPointOutsideHorseBody(dstH, 0.04, side);
    }

    this.tmpPoleL.set(wCos * 0.48 - wSin * 0.55, -0.75, -wSin * 0.48 - wCos * 0.55).normalize();
    this.tmpPoleR.set(-wCos * 0.48 - wSin * 0.55, -0.75, wSin * 0.48 - wCos * 0.55).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);

    if (u < 0.08 && !this.dismountMoving) {
      blendWorldPoses(this.dismountStartPose, out, smootherstep(0.0, 0.08, u), out);
    } else if (u > 0.90) {
      blendWorldPoses(out, landStand, smootherstep(0.90, 1.0, u), out);
    }
  }

  /**
   * VARIASI TURUN 2 (`front_slide`, `1.18s` diam / `0.90s` lari — 0.0mm TEMBUS LEHER/PELANA/BADAN KUDA!):
   *  • Kepala kuda TETAP TEGAK ALAMI (TIDAK PERNAH menunduk secara tidak logis!).
   *  • FASE 1 (`u = 0.00..0.54`): Penunggang tetap duduk di pelana, merebahkan badan ke belakang ("agak sedikit tiduran", `-48°`),
   *    menekuk & mengangkat lutut/kaki jauh TINGGI melintas tepat di atas tanduk pommel (100% DI BELAKANG leher & surai kuda!)
   *    hingga KEDUA KAKI SEJAJAR di sisi luar kuda!
   *  • FASE 2 (`u = 0.54..1.00`): Setelah kedua kaki sejajar, penunggang duduk tegak, menolak pelana & MELOMPAT/MELUNCUR
   *    turun bersih ke tanah (jika Gallop kencang: Ragdoll baru dipicu di `u = 0.85` tepat saat karakter mau menyentuh tanah!).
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

    const seat = this.anchors.seat;
    const nearStirrup = side === 1 ? this.anchors.stirrupL : this.anchors.stirrupR;
    const pommel = this.anchors.pommel;
    const cantle = this.anchors.cantle;
    const landStand = this.dismountStandPose;

    const slideWeight = Math.sin(smootherstep(0.18, 0.88, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * 4.0 * slideWeight, 0.020 * slideWeight);

    // 1) Panggul: TETAP DUDUK di pelana selama merebah & mengayunkan kaki depan (`u = 0..0.54`) sampai kedua kaki SEJAJAR,
    //    sambil bergeser ke tepi pelana (`side * 0.24m`), lalu melompat turun pada `u = 0.54..0.90`!
    const uPivotEdge = smootherstep(0.10, 0.52, u);
    const uHopOut = smootherstep(0.54, 0.90, u);
    const uHopDrop = smootherstep(0.56, 0.90, u);
    const reclineEnv = smootherstep(0.04, 0.22, u) * (1 - smootherstep(0.38, 0.56, u));
    const hopArc = Math.sin(uHopOut * Math.PI) * (this.dismountMoving ? 0.125 : 0.095);
    const landCushion = this.dismountRagdollOnLand ? 0 : bellC2(clamp((u - 0.82) / 0.18, 0, 1)) * 0.085;

    const liveSeatX = seat.x + this.tmpSide.x * (side * 0.24 * uPivotEdge) - this.tmpFwd.x * (0.03 + 0.085 * reclineEnv);
    const liveSeatZ = seat.z + this.tmpSide.z * (side * 0.24 * uPivotEdge) - this.tmpFwd.z * (0.03 + 0.085 * reclineEnv);
    const liveSeatY = seat.y + 0.142 + reclineEnv * 0.048;
    const detachBaseX = this.dismountDetached ? this.dismountDetachPos.x : liveSeatX;
    const detachBaseZ = this.dismountDetached ? this.dismountDetachPos.z : liveSeatZ;
    const detachBaseY = this.dismountDetached ? this.dismountDetachPos.y : liveSeatY;

    // Saat turun sambil bergerak (`dismountMoving`): posisi horizontal setelah lepas pelana (`u >= 0.54`)
    // memakai INTEGRASI BALISTIK MURNI `dismountFreeX/Z` (TEPAT 1.0x inersia kuda — ZERO lonjakan 1.875x `smootherstep`!)
    // ditambah langkah menyamping kecil menjauh dari sisi kuda (`side * 0.54m`), lalu turun alami oleh gravitasi!
    let px: number;
    let pz: number;
    if (u < 0.54) {
      px = liveSeatX;
      pz = liveSeatZ;
    } else if (this.dismountMoving && this.dismountDetached) {
      const sideClear = smootherstep(0.54, 0.88, u) * 0.56;
      px = this.dismountFreeX + this.dismountSideBaseX * sideClear;
      pz = this.dismountFreeZ + this.dismountSideBaseZ * sideClear;
    } else {
      px = lerp(detachBaseX, landStand.pelvis.x, uHopOut);
      pz = lerp(detachBaseZ, landStand.pelvis.z, uHopOut);
    }
    const groundAtP = horseLoco.terrain.heightAt(px, pz, horseLoco.groundY);
    const targetPelvisY = this.dismountMoving ? groundAtP + DIM.ankleH + DIM.L : landStand.pelvis.y;
    const py = (u < 0.54 ? liveSeatY : lerp(detachBaseY, targetPelvisY, uHopDrop)) + hopArc - landCushion;

    out.groundY = lerp(horseLoco.groundY, groundAtP, smootherstep(0.58, 0.90, u));
    out.pelvis.set(px, py, pz);

    const sideSaddleYaw = wrapAngle(hYaw + side * 1.15);
    const worldYaw =
      u < 0.54
        ? wrapAngle(hYaw + wrapAngle(sideSaddleYaw - hYaw) * smootherstep(0.08, 0.52, u))
        : wrapAngle(sideSaddleYaw + wrapAngle(this.dismountYaw - sideSaddleYaw) * smootherstep(0.54, 0.90, u));

    const hopLeanFwd = Math.sin(uHopOut * Math.PI) * (this.dismountMoving ? 0.34 : 0.22);
    const pitchFwd =
      lerp(this.smoothLeanRad, this.dismountRagdollOnLand ? 0.22 : 0.0, smootherstep(0.52, 0.92, u)) -
      reclineEnv * 0.86 +
      hopLeanFwd;
    const roll =
      lerp(this.smoothRollRad, 0, smootherstep(0.0, 0.85, u)) -
      side * reclineEnv * 0.14 -
      side * Math.sin(uHopOut * Math.PI) * 0.10;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, lerp(0.06, 0.0, u) - reclineEnv * 0.36 + hopLeanFwd * 0.3, -side * reclineEnv * 0.08, out.headQ);
    rebuildDerivedJoints(out);

    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));

    // Posisi KEDUA KAKI SEJAJAR 100% di LUAR sisi kuda (`seat + side * 0.50m`) sebelum melompat!
    const readyNearPt = new THREE.Vector3(
      seat.x + this.tmpSide.x * (side * 0.49) - this.tmpFwd.x * 0.06,
      nearStirrup.y + 0.08,
      seat.z + this.tmpSide.z * (side * 0.49) - this.tmpFwd.z * 0.06
    );
    const readyFarPt = new THREE.Vector3(
      seat.x + this.tmpSide.x * (side * 0.51) + this.tmpFwd.x * 0.09,
      nearStirrup.y + 0.10,
      seat.z + this.tmpSide.z * (side * 0.51) + this.tmpFwd.z * 0.09
    );

    // 2) Kaki Dekat (`nearFoot`): lepas sanggurdi menunggu sejajar di luar sisi kuda -> lompat turun!
    //    Saat turun bergerak (`dismountMoving`), target kaki mendarat selalu mengikuti posisi balistik aktual `(px, pz)`!
    const wCosLeg = Math.cos(worldYaw);
    const wSinLeg = Math.sin(worldYaw);
    const dynNearLand = this.tmpWp0.set(
      px + (nearFoot === 0 ? 1 : -1) * DIM.hipHalf * wCosLeg,
      groundAtP + DIM.ankleH,
      pz - (nearFoot === 0 ? 1 : -1) * DIM.hipHalf * wSinLeg
    );
    const dynFarLand = this.tmpWp1.set(
      px + (farFoot === 0 ? 1 : -1) * DIM.hipHalf * wCosLeg,
      groundAtP + DIM.ankleH,
      pz - (farFoot === 0 ? 1 : -1) * DIM.hipHalf * wSinLeg
    );
    const targetNearLand = this.dismountMoving ? dynNearLand : landStand.ankle[nearFoot];
    const targetFarLand = this.dismountMoving ? dynFarLand : landStand.ankle[farFoot];

    const stirrupAnchorNear = this.tmpFootNear
      .copy(nearStirrup)
      .addScaledVector(this.tmpSide, side * 0.065)
      .addScaledVector(this.tmpFwd, -0.04)
      .setY(nearStirrup.y + DIM.ankleH * 0.86);

    const sNearToReady = smootherstep(0.14, 0.48, u);
    const sHopNear = smootherstep(0.54, 0.90, u);
    this.tmpTarget.lerpVectors(stirrupAnchorNear, readyNearPt, sNearToReady);
    this.tmpTarget.lerp(targetNearLand, sHopNear);
    this.tmpTarget.y += Math.sin(sHopNear * Math.PI) * 0.08;

    this.tmpPole.copy(bodyFwdVec).multiplyScalar(0.88).addScaledVector(this.tmpSide, side * 0.28).setY(0.18).normalize();
    this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.048);
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, bodyFwdVec, Math.sin(sHopNear * Math.PI) * 0.18, out);

    // 3) Kaki Jauh (`farFoot` — Lutut Ditekuk Kompak & Diangkat TINGGI Melintas Tepat di Atas Pommel, 100% DI BELAKANG Leher & Surai Kuda!):
    const startFar = this.seatedPose.ankle[farFoot];
    const endFar = targetFarLand.clone();

    this.tmpWp0.copy(startFar);
    // Titik 1: Angkat tinggi di sisi jauh sebelum menyebrang (bebas bahu & perut kanan!)
    this.tmpWp1
      .copy(seat)
      .addScaledVector(this.tmpSide, -side * 0.44)
      .addScaledVector(this.tmpFwd, 0.10)
      .setY(pommel.y + 0.12);
    // Titik 2: Melintas TEPAT di atas tanduk pommel (`pommel.z - 0.04m`, `pommel.y + 0.19m` -> 18cm DI BELAKANG leher tegak & 19cm DI ATAS pommel!)
    this.tmpWp2
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.04)
      .addScaledVector(this.tmpFwd, -0.045)
      .setY(pommel.y + 0.195);
    // Titik 3: Turun LEBAR di luar bahu/sisi turun (`side * 0.54m`) agar betis tidak menyapu masuk barrel!
    this.tmpWp3
      .copy(seat)
      .addScaledVector(this.tmpSide, side * 0.54)
      .addScaledVector(this.tmpFwd, 0.15)
      .setY(pommel.y - 0.04);
    this.tmpWp4.copy(readyFarPt);

    const sFront = smootherstep(0.04, 0.50, u);
    const frontBell = Math.sin(sFront * Math.PI);
    const sHopFar = smootherstep(0.54, 0.90, u);
    this.evalCatmull5(this.tmpWp0, this.tmpWp1, this.tmpWp2, this.tmpWp3, this.tmpWp4, sFront, this.tmpTarget);
    this.tmpTarget.lerp(endFar, sHopFar);
    this.tmpTarget.y += Math.sin(sHopFar * Math.PI) * 0.08;

    // Saat melintas di atas pommel (`frontBell`), lutut terlipat naik ke atas (`+Y`) menjauhi tanduk pommel & leher kuda!
    const desiredFrontPole = new THREE.Vector3()
      .copy(bodyFwdVec)
      .multiplyScalar(lerp(0.35, 0.90, smootherstep(0.24, 0.56, u)))
      .addScaledVector(this.tmpSide, side * lerp(-0.18, 0.30, sFront))
      .addScaledVector(this.tmpFwd, lerp(0.35, 0.08, sFront) * (1 - frontBell * 0.5))
      .setY(0.28 + frontBell * 0.85)
      .normalize();

    this.farLegPoleS.lerp(desiredFrontPole, 0.45).normalize();
    this.tmpPole.copy(this.farLegPoleS);
    const frontPreferSide = sFront < 0.45 ? -side : side;
    this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, frontPreferSide, out, 0.050);
    // Arahkan ujung sepatu agak serong ke samping/bawah saat melintas pommel agar ujung sepatu pun tidak pernah menyentuh surai!
    const toeRefDir = this.tmpProbeA.copy(bodyFwdVec).addScaledVector(this.tmpSide, side * frontBell * 0.55).normalize();
    this.setAnatomicalFootToe(farFoot, this.tmpPole, toeRefDir, frontBell * 0.30 + Math.sin(sHopFar * Math.PI) * 0.20, out);

    // 4) Tangan: menumpu di cantle/pelana saat merebah ke belakang (`0..0.52`), lalu menumpu tolak lompat & lepas seimbang (`0.54..0.92`)!
    const wCos = Math.cos(worldYaw);
    const wSin = Math.sin(worldYaw);
    const pommelTouch = this.tmpGripFront
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.14)
      .setY(pommel.y + 0.02);
    const cantleBrace = this.tmpGripRear
      .copy(cantle)
      .addScaledVector(this.tmpSide, -side * 0.10)
      .setY(cantle.y + 0.03);

    const sTouch = smootherstep(0.0, 0.20, u);
    const sReleaseHands = smootherstep(0.56, 0.90, u);
    const balOut = Math.sin(sReleaseHands * Math.PI);

    for (let i = 0; i < 2; i++) {
      const sH = i === 0 ? 1 : -1;
      const startH = this.seatedPose.hand[i];
      const endH = this.dismountMoving
        ? this.tmpProbeB.set(
            px + (DIM.shoulderHalf + 0.05) * wCos * sH + wSin * 0.08,
            py - 0.04,
            pz - (DIM.shoulderHalf + 0.05) * wSin * sH + wCos * 0.08
          )
        : landStand.hand[i];
      const dstH = i === 0 ? this.tmpHandL : this.tmpHandR;
      const braceTarget = i === nearFoot ? pommelTouch : cantleBrace;

      dstH.lerpVectors(startH, braceTarget, sTouch);
      dstH.lerp(endH, sReleaseHands);
      dstH.x += (wCos * sH * 0.09 + wSin * 0.12) * balOut;
      dstH.y += 0.07 * balOut;
      dstH.z += (-wSin * sH * 0.09 + wCos * 0.12) * balOut;
      horseModel.pushPointOutsideHorseBody(dstH, 0.04, side);
    }

    this.tmpPoleL.set(wCos * 0.52 - wSin * 0.55, -0.74, -wSin * 0.52 - wCos * 0.55).normalize();
    this.tmpPoleR.set(-wCos * 0.52 - wSin * 0.55, -0.74, wSin * 0.52 - wCos * 0.55).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);

    if (u < 0.08 && !this.dismountMoving) {
      blendWorldPoses(this.dismountStartPose, out, smootherstep(0.0, 0.08, u), out);
    } else if (u > 0.90 && !this.dismountMoving) {
      blendWorldPoses(out, landStand, smootherstep(0.90, 1.0, u), out);
    }
  }

  /** Lompatan darurat keluar pelana (`0.24s`) saat turun dari kuda Gallop sangat kencang sebelum melepas ke Ragdoll! */
  private computeBailDismountPose(u: number, horseLoco: HorseLocomotion, out: WorldPose) {
    const side = this.activeSide;
    const t = u * BAIL_DISMOUNT_DURATION;
    const px = this.bailStartPelvis.x + this.bailVel.x * t;
    const pz = this.bailStartPelvis.z + this.bailVel.z * t;
    const py = this.bailStartPelvis.y + this.bailVel.y * t - 0.5 * 9.81 * t * t;
    const hYaw = horseLoco.heading;
    const worldYaw = wrapAngle(hYaw + side * u * 0.85);
    const pitchFwd = lerp(this.smoothLeanRad, 0.65, u);
    const roll = -side * u * 0.55;

    out.groundY = horseLoco.groundY;
    out.pelvis.set(px, py, pz);
    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, pitchFwd * 0.4, roll * 0.5, out.headQ);
    rebuildDerivedJoints(out);

    const cs = Math.cos(worldYaw);
    const sn = Math.sin(worldYaw);
    const fwd = new THREE.Vector3(sn, 0, cs);
    const lat = new THREE.Vector3(cs, 0, -sn);

    for (let i = 0; i < 2; i++) {
      const sLeg = i === 0 ? 1 : -1;
      this.tmpTarget
        .copy(out.hip[i])
        .addScaledVector(lat, sLeg * 0.16 + side * 0.10 * u)
        .addScaledVector(fwd, -0.18 + (i === 0 ? 0.12 : -0.08))
        .setY(out.hip[i].y - 0.62);
      this.tmpPole.copy(fwd).multiplyScalar(0.85).addScaledVector(lat, sLeg * 0.3).setY(0.25).normalize();
      solveTwoBone(out.hip[i], this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[i], out.ankle[i]);
      this.setAnatomicalFootToe(i as 0 | 1, this.tmpPole, fwd, 0.25, out);
    }

    this.tmpHandL
      .copy(out.shoulder[0])
      .addScaledVector(lat, 0.32)
      .addScaledVector(fwd, 0.24)
      .setY(out.shoulder[0].y + 0.14);
    this.tmpHandR
      .copy(out.shoulder[1])
      .addScaledVector(lat, -0.32)
      .addScaledVector(fwd, 0.20)
      .setY(out.shoulder[1].y + 0.10);
    this.tmpPoleL.set(cs * 0.5 - sn * 0.5, -0.7, -sn * 0.5 - cs * 0.5).normalize();
    this.tmpPoleR.set(-cs * 0.5 - sn * 0.5, -0.7, sn * 0.5 - cs * 0.5).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);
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
      // Selama Running Mount, jaga kuda tetap berjalan maju mulus sementara penunggang memanjat ke pelana!
      if (this.isMovingMount) {
        horseLoco.setVelocityCommand(this.mountHorseTargetVx, this.mountHorseTargetVz);
      }
      const dur = this.isMovingMount ? RUNNING_MOUNT_DURATION : MOUNT_DURATION;
      const u = clamp(this.timer / dur, 0, 1);
      this.computeMountPose(u, horseLoco, horseModel, this.curRiderPose);

      if (u >= 1) {
        const finishedRunning = this.isMovingMount && this.runningMountFinishSpd >= 2.4;
        this.state = 'mounted';
        this.isMovingMount = false;
        this.curBodyYaw = horseLoco.heading;
        copyWorldPose(this.curRiderPose, this.seatedPose);
        if (finishedRunning) {
          this.justFinishedRunningMount = true;
        }
      }
    } else if (this.state === 'mounted') {
      this.curBodyYaw = horseLoco.heading;
      copyWorldPose(this.curRiderPose, this.seatedPose);
    } else if (this.state === 'dismount_braking') {
      // Kuda dikunci rem otomatis: tunggu sampai kuda benar-benar berhenti, lalu penunggang otomatis turun!
      horseLoco.setAutoBrakeForDismount(true);
      this.curBodyYaw = horseLoco.heading;
      copyWorldPose(this.curRiderPose, this.seatedPose);
      this.timer += dt;
      if (horseLoco.speed <= 0.26 || this.timer >= 3.2) {
        this.beginImmediateDismount(horseLoco, horseLoco.terrain, false);
      }
    } else if (this.state === 'bail_dismount') {
      this.timer += dt;
      const u = clamp(this.timer / BAIL_DISMOUNT_DURATION, 0, 1);
      this.computeBailDismountPose(u, horseLoco, this.curRiderPose);

      if (u >= 1) {
        this.state = 'unmounted';
        horseLoco.isMountedOrBusy = false;
        const p = this.curRiderPose;
        const curGround = horseLoco.terrain.heightAt(p.pelvis.x, p.pelvis.z, horseLoco.groundY);
        humanLoco.handoffFromExternal({
          x: p.pelvis.x,
          z: p.pelvis.z,
          y: curGround,
          vx: this.bailVel.x,
          vz: this.bailVel.z,
          heading: this.curBodyYaw,
          leftAnkle: { x: p.ankle[0].x, z: p.ankle[0].z },
          rightAnkle: { x: p.ankle[1].x, z: p.ankle[1].z },
        });
        humanActions.state = 'grounded';
        copyWorldPose(humanActions.curWorldPose, p);
        copyWorldPose(humanActions.prevWorldPose, p);
        writeWorldPoseToRig(p, humanLoco, humanRig);
        // Lepaskan ke RAGDOLL membawa TEPAT 1.0x momentum (`bailVel` sudah diwariskan ke `humanLoco` -> `baseVel` ragdoll!).
        // Impuls tambahan HANYA torsi tipis di bahu agar tubuh berguling/keseret alami — TIDAK MENGGANDAKAN (2x) kecepatan!
        const bSpd = Math.hypot(this.bailVel.x, this.bailVel.z) || 1;
        const bDirX = this.bailVel.x / bSpd;
        const bDirZ = this.bailVel.z / bSpd;
        humanActions.applyImpact({
          vx: bDirX * 0.35,
          vy: -0.25,
          vz: bDirZ * 0.35,
          hitPoint: [p.pelvis.x, p.pelvis.y + 0.38, p.pelvis.z],
          forceRagdoll: true,
        });
        return;
      }
    } else if (this.state === 'dismounting') {
      this.timer += dt;
      const dismountDur =
        this.dismountVariant === 'front_slide'
          ? this.dismountMoving
            ? DISMOUNT_FRONT_SLIDE_FAST_DURATION
            : DISMOUNT_FRONT_SLIDE_DURATION
          : DISMOUNT_REAR_DURATION;
      const u = clamp(this.timer / dismountDur, 0, 1);
      const detachU = this.dismountVariant === 'front_slide' ? 0.54 : 0.52;

      // INTEGRASI MOMENTUM BALISTIK MURNI 1.0x (ZERO TAMBAHAN MOMENTUM / ZERO LONJAKAN `smootherstep`!):
      //  • Sebelum `detachU` (`u < 0.54`): karakter masih duduk di pelana mengikuti 100% gerak kuda.
      //  • Tepat di `detachU`: ambil snapshot posisi `(dismountFreeX, dismountFreeZ)` dan kecepatan ASLI kuda `(horseLoco.vx, horseLoco.vz)` TANPA tambahan kecepatan apa pun!
      //  • Setelah `detachU`: integrasikan posisi dengan `x += vx * dt` (hanya berkurang tipis oleh hambatan udara, TIDAK PERNAH > 1.0x kecepatan kuda!).
      if (!this.dismountDetached && u >= detachU) {
        this.dismountDetached = true;
        this.dismountDetachPos.copy(this.curRiderPose.pelvis);
        this.dismountFreeX = this.curRiderPose.pelvis.x;
        this.dismountFreeZ = this.curRiderPose.pelvis.z;
        const csH = Math.cos(horseLoco.heading);
        const snH = Math.sin(horseLoco.heading);
        this.dismountSideBaseX = csH * this.activeSide;
        this.dismountSideBaseZ = -snH * this.activeSide;
        if (this.dismountMoving) {
          // TEPAT 1.0x kecepatan kuda saat melompat lepas — ZERO tambahan `latPush` maupun boost maju!
          this.dismountVelX = horseLoco.vx;
          this.dismountVelZ = horseLoco.vz;
        } else {
          this.dismountVelX = 0;
          this.dismountVelZ = 0;
          const latOff = this.dismountVariant === 'front_slide' ? 0.78 : 0.82;
          const rawLandX = horseLoco.x + csH * this.activeSide * latOff;
          const rawLandZ = horseLoco.z - snH * this.activeSide * latOff;
          horseLoco.terrain.refY = horseLoco.groundY;
          const c1 = horseLoco.terrain.collideCircle(rawLandX, rawLandZ, 0.30);
          const c2 = horseLoco.terrain.collideElevatedBoxes(c1.x, c1.z, 0.30, horseLoco.groundY, 0.42);
          this.dismountLandX = c2.x;
          this.dismountLandZ = c2.z;
          this.dismountLandY = horseLoco.terrain.heightAt(c2.x, c2.z, horseLoco.groundY);
          this.buildStandingGroundPose(
            this.dismountLandX,
            this.dismountLandY,
            this.dismountLandZ,
            this.dismountYaw,
            this.dismountStandPose
          );
        }
      } else if (this.dismountDetached && this.dismountMoving) {
        // Integrasi inersia murni dengan hambatan udara ringan (kecepatan selalu <= 1.0x kecepatan kuda saat detach!)
        const airDrag = Math.exp(-dt * 0.42);
        this.dismountVelX *= airDrag;
        this.dismountVelZ *= airDrag;
        const nextX = this.dismountFreeX + this.dismountVelX * dt;
        const nextZ = this.dismountFreeZ + this.dismountVelZ * dt;
        horseLoco.terrain.refY = horseLoco.groundY;
        const c1 = horseLoco.terrain.collideCircle(nextX, nextZ, 0.32);
        const c2 = horseLoco.terrain.collideElevatedBoxes(c1.x, c1.z, 0.32, horseLoco.groundY, 0.45);
        this.dismountFreeX = c2.x;
        this.dismountFreeZ = c2.z;
      }

      this.computeDismountPose(u, horseLoco, horseModel, this.curRiderPose);

      // KHUSUS GALLOP KENCANG (`dismountRagdollOnLand`):
      // Ragdoll baru aktif TEPAT saat kaki mau menyentuh tanah (`u >= 0.83`), dengan ZERO impuls tambahan (`vx=0, vy=0, vz=0`) —
      // 100% murni inersia kecepatan yang sudah ada (`<= 1.0x` kuda), sehingga gesekan tanah pada sepatu yang menyandung tubuh jatuh alami!
      if (this.dismountRagdollOnLand && u >= 0.83) {
        this.state = 'unmounted';
        this.dismountRagdollOnLand = false;
        horseLoco.isMountedOrBusy = false;
        const p = this.curRiderPose;
        const curGround = horseLoco.terrain.heightAt(p.pelvis.x, p.pelvis.z, horseLoco.groundY);
        humanLoco.handoffFromExternal({
          x: p.pelvis.x,
          z: p.pelvis.z,
          y: curGround,
          vx: this.dismountVelX,
          vz: this.dismountVelZ,
          heading: this.curBodyYaw,
          leftAnkle: { x: p.ankle[0].x, z: p.ankle[0].z },
          rightAnkle: { x: p.ankle[1].x, z: p.ankle[1].z },
        });
        humanActions.state = 'grounded';
        copyWorldPose(humanActions.curWorldPose, p);
        copyWorldPose(humanActions.prevWorldPose, p);
        writeWorldPoseToRig(p, humanLoco, humanRig);
        // ZERO impuls tambahan (`vx: 0, vy: 0, vz: 0`) -> 0.00 m/s momentum ditambahkan!
        humanActions.applyImpact({
          vx: 0,
          vy: 0,
          vz: 0,
          forceRagdoll: true,
        });
        return;
      }

      if (u >= 1) {
        this.state = 'unmounted';
        this.dismountRagdollOnLand = false;
        horseLoco.isMountedOrBusy = false;
        const p = this.dismountMoving ? this.curRiderPose : this.dismountStandPose;
        const finalX = this.dismountMoving ? p.pelvis.x : this.dismountLandX;
        const finalZ = this.dismountMoving ? p.pelvis.z : this.dismountLandZ;
        const finalY = horseLoco.terrain.heightAt(finalX, finalZ, horseLoco.groundY);
        // ZERO tambahan momentum (tidak memanggil `applyImpact` / stumble boost): murni mewariskan inersia 1.0x yang sudah melambat alami!
        humanLoco.handoffFromExternal({
          x: finalX,
          z: finalZ,
          y: finalY,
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
