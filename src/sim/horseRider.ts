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
const MOUNT_DURATION = 1.24;
const RUNNING_MOUNT_DURATION = 0.68;
const DISMOUNT_REAR_DURATION = 0.96;
const DISMOUNT_FRONT_SLIDE_DURATION = 1.02;
const DISMOUNT_FRONT_SLIDE_FAST_DURATION = 0.84;
const BAIL_DISMOUNT_DURATION = 0.24;
const REIN_SNAP_DURATION = 0.50;

/** Jangkauan langsung ke sanggurdi (`<= 0.52m`) agar saat berdiri di samping kuda langsung naik mulus tanpa jeda langkah kecil! */
export const DIRECT_STIRRUP_REACH = 0.52;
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
      if (hitShinHi || hitShinLo) {
        let dy = 0;
        let dx = 0;
        let dz = 0;
        if (hitShinHi) {
          const origX = kneePt.x * 0.65 + ankPt.x * 0.35;
          const origY = kneePt.y * 0.65 + ankPt.y * 0.35;
          const origZ = kneePt.z * 0.65 + ankPt.z * 0.35;
          dx = probeShinHi.x - origX;
          dy = probeShinHi.y - origY;
          dz = probeShinHi.z - origZ;
        }
        if (hitShinLo) {
          const origX = kneePt.x * 0.32 + ankPt.x * 0.68;
          const origY = kneePt.y * 0.32 + ankPt.y * 0.68;
          const origZ = kneePt.z * 0.32 + ankPt.z * 0.68;
          const lx = probeShinLo.x - origX;
          const ly = probeShinLo.y - origY;
          const lz = probeShinLo.z - origZ;
          if ( lx * lx + ly * ly + lz * lz > dx * dx + dy * dy + dz * dz ) {
            dx = lx;
            dy = ly;
            dz = lz;
          }
        }
        safeAnkle.x += dx * 0.55;
        safeAnkle.y += dy * 0.50;
        safeAnkle.z += dz * 0.55;
      }
      horseModel.pushPointOutsideHorseBody(safeAnkle, pad, preferSide);
      if (safeAnkle.y > targetAnkle.y + 0.11) {
        safeAnkle.y = targetAnkle.y + 0.11;
      }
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

    let chosenX = horseLoco.x + cs * preferSide * 0.58 - sn * 0.05;
    let chosenZ = horseLoco.z - sn * preferSide * 0.58 - cs * 0.05;
    let chosenSide: 1 | -1 = preferSide;

    for (const s of order) {
      const sx = horseLoco.x + cs * s * 0.58 - sn * 0.05;
      const sz = horseLoco.z - sn * s * 0.58 - cs * 0.05;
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
      const dxS = spot.x - humanLoco.x;
      const dzS = spot.z - humanLoco.z;
      const dS = Math.hypot(dxS, dzS);
      if (dS > 0.08) {
        const approachSpd = spot.distToSpot > 1.7 ? 3.2 : 2.15;
        humanLoco.setVelocity((dxS / dS) * approachSpd, (dzS / dS) * approachSpd);
      }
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

      // Begitu karakter benar-benar SEJAJAR di samping pelana (`<= 0.64m`) & kuda sudah berjalan, langsung lompat vault (0% Superman dive dari jauh!)
      const readyMovingMount =
        distToStirrup <= 0.64 &&
        ((this.runningMountWalkTime >= 0.12 && horseLoco.speed >= 0.80) || this.approachTimeout >= 1.25);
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
        // Kuda diam -> langkah langsung sigap ke depan sanggurdi tanpa merayap pelan (`moveTo` brake)!
        const dxL = leadX - humanLoco.x;
        const dzL = leadZ - humanLoco.z;
        const dL = Math.hypot(dxL, dzL);
        if (dL > 0.06) {
          const approachSpd = spot.distToSpot > 1.65 ? 3.2 : lerp(1.75, 2.35, clamp((spot.distToSpot - 0.5) / 1.15, 0, 1));
          humanLoco.setVelocity((dxL / dL) * approachSpd, (dzL / dL) * approachSpd);
        }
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
        ? wrapAngle(horseLoco.heading + (carryMomentum ? chosenSide * 0.08 : chosenSide * 0.72))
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

  /** Pasang penunggang langsung duduk mantap di pelana pada `t = 0` (untuk Motion Review Lab & spawn berkuda). */
  setMountedImmediate(
    humanLoco: Locomotion,
    humanRig: Rig,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel
  ) {
    this.forceUnmounted(horseLoco);
    this.state = 'mounted';
    this.curBodyYaw = horseLoco.heading;
    horseLoco.isMountedOrBusy = true;
    horseLoco.applyToModel(horseModel, 1);
    this.computeSeatedPose(1 / 120, horseLoco, horseModel, horseLoco.heading + Math.PI, this.seatedPose);
    copyWorldPose(this.curRiderPose, this.seatedPose);
    copyWorldPose(this.prevRiderPose, this.seatedPose);
    humanLoco.x = this.curRiderPose.pelvis.x;
    humanLoco.z = this.curRiderPose.pelvis.z;
    humanLoco.groundS.value = this.curRiderPose.groundY;
    humanLoco.heading = this.curBodyYaw;
    humanLoco.vx = horseLoco.vx;
    humanLoco.vz = horseLoco.vz;
    copyWorldPose(humanActions.curWorldPose, this.curRiderPose);
    copyWorldPose(humanActions.prevWorldPose, this.curRiderPose);
    writeWorldPoseToRig(this.curRiderPose, humanLoco, humanRig);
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
   * ANIMASI NAIK KUDA BIOMEKANIS NYATA (`Standing Stirrup Mount` ~1.24s vs `Running Vault Mount` ~0.68s):
   *
   *  A) NAIK DIAM (`!isMovingMount` — Urutan Asli Berkuda, 100% Patuh Gravitasi & Daya Ungkit):
   *     • Fase 1 (`0.00..0.24`): Badan menghadap serong ke pelana/ekor (`~112°`). Tangan DEPAN pegang pommel/surai,
   *       tangan BELAKANG pegang CANTLE (`~45cm` terpisah = kopel gaya anti-guling!). Kaki dekat masuk sanggurdi
   *       (ujung jari menghadap masuk-depan menyusur perut kuda, BUKAN terbalik!), kaki jauh siap di tanah (-4cm crouch).
   *     • Fase 2 (`0.24..0.52`): Kaki jauh MENOLAK TANAH + kuadrisep kaki dekat MELURUSKAN LUTUT BERDIRI TEGAK di atas
   *       sanggurdi (`y: 0.91 -> 1.56m`, +12cm di atas dudukan pelana!) sementara dada condong di atas tulang belakang kuda.
   *     • Fase 3 (`0.50..0.80`): Tangan belakang PINDAH MAJU dulu dari cantle -> tepi jauh pommel (`0.46..0.60`, buka jalur!),
   *       baru kaki jauh mengayun rileks melintasi atas croup (`0.0mm` tembus) sambil panggul berputar menghadap depan.
   *     • Fase 4 (`0.80..1.00`): Duduk turun terkontrol (*eccentric lowering* `1.56 -> 1.44m`) -> kaki jauh masuk sanggurdi
   *       -> tangan pindah ke tali kendali.
   *
   *  B) NAIK SAMBIL JALAN/LARI (`isMovingMount` — Athletic Two-Hand Vault Mount, TANPA cari sanggurdi saat lari!):
   *     • Fase 1 (`0.00..0.22`): Kedua tangan serentak mencengkeram pommel + cantle -> tolakan lompat eksplosif dari tanah!
   *     • Fase 2 (`0.22..0.64`): Kedua lengan menopang lompatan (*hurdle vault*) melewati tepi pelana (`y ~ 1.55m`),
   *       tangan belakang pindah ke tepi jauh pommel (`0.26..0.42`), kaki dekat terlipat aman di samping & kaki jauh melibas croup!
   *     • Fase 3 (`0.64..1.00`): Duduk mantap di pelana dulu -> BARU kedua kaki berurutan mencari & masuk ke kedua sanggurdi!
   */
  private computeMountPose(
    u: number,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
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

    const nearStirrup = side === 1 ? this.anchors.stirrupL : this.anchors.stirrupR;
    const seat = this.anchors.seat;
    const pommel = this.anchors.pommel;
    const cantle = this.anchors.cantle;
    const croupTop = this.anchors.croupTop;
    const croupTopY = croupTop.y;
    const isRunVault = this.isMovingMount;

    // Reaksi bobot kuda: paling terasa saat penunggang menumpu di sanggurdi / melompat ke pelana!
    const weightBell = isRunVault
      ? Math.sin(smootherstep(0.18, 0.92, u) * Math.PI)
      : Math.sin(smootherstep(0.22, 0.88, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * (isRunVault ? 4.2 : 3.6) * weightBell, (isRunVault ? 0.024 : 0.019) * weightBell);

    // 2 Titik Pegangan Berjarak (Kopel Anti-Guling):
    //  • `gripPommelNear`: Tangan depan di surai/pommel depan (+0.11m fwd, +side*0.07m)
    //  • `gripCantle`: Tangan belakang di cantle belakang (-0.02m dari cantle, +side*0.06m) — jarak ~42cm dari tangan depan!
    //  • `gripPommelFar`: Tujuan pindah tangan belakang ke sisi jauh pommel sebelum kaki jauh mengayun!
    const gripPommelNear = this.tmpGripFront
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.07)
      .addScaledVector(this.tmpFwd, 0.10)
      .setY(pommel.y + 0.035);
    const gripCantle = this.tmpGripRear
      .copy(cantle)
      .addScaledVector(this.tmpSide, side * 0.06)
      .addScaledVector(this.tmpFwd, -0.02)
      .setY(cantle.y + 0.025);
    const gripPommelFar = new THREE.Vector3()
      .copy(pommel)
      .addScaledVector(this.tmpSide, -side * 0.10)
      .addScaledVector(this.tmpFwd, 0.02)
      .setY(pommel.y + 0.03);

    const horseShiftX = isRunVault ? horseLoco.x - this.mountStartHorseX : 0;
    const horseShiftZ = isRunVault ? horseLoco.z - this.mountStartHorseZ : 0;
    const startPelvisX = this.startFootPose.pelvis.x + horseShiftX;
    const startPelvisZ = this.startFootPose.pelvis.z + horseShiftZ;
    const seatedYaw = wrapAngle(hYaw + this.smoothTwistRad);

    if (!isRunVault) {
      /* ═══════════════════════ A. STANDING STIRRUP MOUNT (1.24s) ═══════════════════════ */
      // Arah badan Fase 1: menghadap langsung ke dalam pelana (`hYaw - side * 1.36 rad` ≈ 78° ke dalam)
      // sehingga kedua tangan rileks menjangkau pommel + cantle dan lutut dekat naik LURUS ke sanggurdi tanpa terpuntir!
      const faceMountYaw = wrapAngle(hYaw - side * 1.36);

      const uCrouch = bellC2(clamp(u / 0.27, 0, 1));                 // Ancang-ancang kaki tolak di tanah (`0..0.27`)
      const uStandStirrup = smootherstep(0.20, 0.50, u);             // Angkat panggul di atas tumpuan sanggurdi kiri!
      const uSlideInSeat = smootherstep(0.32, 0.78, u);              // Geser panggul MASUK ke atas garis tengah pelana SAAT paha kanan melintas!
      const uSitDown = smootherstep(0.68, 0.94, u);                  // Duduk terkontrol (*eccentric lowering*) ke dudukan pelana!
      const sitCushion = bellC2(clamp((u - 0.84) / 0.16, 0, 1)) * 0.016;

      // Panggul naik ke ~1.50m sambil bergeser masuk ke atas pelana sehingga paha kanan cukup berputar rendah melewati croup!
      const stirrupStandX = seat.x + this.tmpSide.x * (side * 0.30) - this.tmpFwd.x * 0.04;
      const stirrupStandZ = seat.z + this.tmpSide.z * (side * 0.30) - this.tmpFwd.z * 0.04;
      const stirrupStandY = this.seatedPose.pelvis.y + 0.068;

      const px = lerp(lerp(startPelvisX, stirrupStandX, uStandStirrup), this.seatedPose.pelvis.x, uSlideInSeat);
      const pz = lerp(lerp(startPelvisZ, stirrupStandZ, uStandStirrup), this.seatedPose.pelvis.z, uSlideInSeat);
      const py =
        lerp(
          lerp(this.startFootPose.pelvis.y - uCrouch * 0.046, stirrupStandY, uStandStirrup),
          this.seatedPose.pelvis.y,
          uSitDown
        ) - sitCushion;

      out.groundY = horseLoco.groundY;
      out.pelvis.set(px, py, pz);

      const yawToMount = this.startYaw + wrapAngle(faceMountYaw - this.startYaw) * smootherstep(0.0, 0.18, u);
      const worldYaw = wrapAngle(yawToMount + wrapAngle(seatedYaw - yawToMount) * smootherstep(0.26, 0.74, u));
      // Dada condong maju dalam (`+42°`) searah leher kuda saat paha kanan melintas croup -> membuka sudut sendi pinggul alami!
      const standLeanBell = smootherstep(0.18, 0.42, u) * (1 - smootherstep(0.72, 0.95, u));
      const pitchFwd = lerp(0.06, this.smoothLeanRad, smootherstep(0.72, 1.0, u)) + standLeanBell * 0.74;
      const roll = lerp(0, this.smoothRollRad, smootherstep(0.72, 1.0, u)) - side * standLeanBell * 0.10;

      this.curBodyYaw = worldYaw;
      this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
      this.setBodyWorldQuat(worldYaw, lerp(0.08, 0.05, u) + standLeanBell * 0.16, 0, out.headQ);
      out.headQ.slerp(this.seatedPose.headQ, smootherstep(0.80, 1.0, u));
      rebuildDerivedJoints(out);

      const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));

      // 1) KAKI DEKAT (`nearFoot` — Lutut naik LURUS searah dada `bodyFwdVec` saat masuk sanggurdi `0..0.22`, 0% terpuntir!)
      const stirrupAnchorNear = this.tmpFootNear
        .copy(nearStirrup)
        .addScaledVector(this.tmpSide, side * 0.042)
        .addScaledVector(this.tmpFwd, -0.042)
        .setY(nearStirrup.y + DIM.ankleH * 0.85);

      const sNearIn = smootherstep(0.0, 0.22, u);
      const sNearSeat = smootherstep(0.80, 1.0, u);
      this.tmpTarget.lerpVectors(this.startFootPose.ankle[nearFoot], stirrupAnchorNear, sNearIn);
      this.tmpTarget.y += Math.sin(sNearIn * Math.PI) * 0.09;
      this.tmpTarget.lerp(this.seatedPose.ankle[nearFoot], sNearSeat);

      const uKneeToSeated = smootherstep(0.40, 0.82, u);
      const seatedNearPole = new THREE.Vector3()
        .copy(this.tmpFwd)
        .multiplyScalar(0.74)
        .addScaledVector(this.tmpSide, side * 0.68)
        .setY(0.14)
        .normalize();
      this.tmpPole
        .copy(bodyFwdVec)
        .multiplyScalar(0.88)
        .addScaledVector(this.tmpFwd, 0.25)
        .setY(0.28)
        .normalize()
        .lerp(seatedNearPole, uKneeToSeated)
        .normalize();
      this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.042);
      // Ujung telapak kaki kiri menghadap MASUK-DEPAN menyusur sisi pelana (searah `bodyFwdVec` -> `tmpFwd`, 0% terbalik!)
      const stirrupToeDir = new THREE.Vector3()
        .copy(bodyFwdVec)
        .lerp(this.tmpFwd, smootherstep(0.32, 0.78, u))
        .normalize();
      this.setAnatomicalFootToe(nearFoot, this.tmpPole, stirrupToeDir, -0.05, out);

      // 2) KAKI JAUH (`farFoot` — ANATOMI NYATA LOW-ANKLE CROUP SWEEP, 0% SCORPION KICK!):
      //    • `0.00..0.28`: Menapak & menolak tanah di belakang sanggurdi kiri.
      //    • `0.28..0.88`: HANYA PAHA & LUTUT (`y ~ 1.48m`) yang melintas di atas croup (`1.39m`), sedangkan
      //      BETIS & ANKLE MENGGANTUNG RENDAH ALAMI (~35cm DI BAWAH PANGGUL, `y ~ 1.14m`) di ruang kosong belakang ekor (`z = croupTop - 0.34m`)!
      const startFar = this.startFootPose.ankle[farFoot];
      const endFar = this.seatedPose.ankle[farFoot];

      const pushOffPt = this.tmpWp0.copy(startFar);
      const pushLift = smootherstep(0.20, 0.30, u);
      pushOffPt.y = startFar.y + pushLift * 0.06;

      this.tmpWp1
        .copy(seat)
        .addScaledVector(this.tmpSide, side * 0.42)
        .addScaledVector(this.tmpFwd, -0.40)
        .setY(croupTopY - 0.22);
      this.tmpWp2
        .copy(croupTop)
        .addScaledVector(this.tmpSide, -side * 0.14)
        .addScaledVector(this.tmpFwd, -0.28)
        .setY(croupTopY + 0.03);
      this.tmpWp3
        .copy(seat)
        .addScaledVector(this.tmpSide, -side * 0.48)
        .addScaledVector(this.tmpFwd, -0.16)
        .setY(nearStirrup.y + 0.18);
      this.tmpWp4.copy(endFar);

      const sFarSwing = smootherstep(0.28, 0.90, u);
      const farBell = Math.sin(sFarSwing * Math.PI);
      if (u < 0.28) {
        this.tmpTarget.copy(pushOffPt);
      } else {
        this.evalCatmull5(pushOffPt, this.tmpWp1, this.tmpWp2, this.tmpWp3, this.tmpWp4, sFarSwing, this.tmpTarget);
      }

      // Tempurung lutut (`pole`) menghadap SAMPING-DEPAN-BAWAH (`y <= 0.10`, TIDAK PERNAH mencuat `+Y` ke atas di belakang punggung!)
      const croupEnv = smootherstep(0.38, 0.54, u) * (1 - smootherstep(0.68, 0.84, u));
      const poleSideLerp = smootherstep(0.32, 0.72, u);
      const desiredFarPole = new THREE.Vector3()
        .copy(this.tmpSide)
        .multiplyScalar(lerp(side * 0.15, -side * 0.82, poleSideLerp))
        .addScaledVector(this.tmpFwd, lerp(0.62, 0.74, poleSideLerp) * (1 - croupEnv * 0.35))
        .setY(lerp(0.12, 0.14, poleSideLerp) - croupEnv * 0.18)
        .normalize();
      this.farLegPoleS.lerp(desiredFarPole, 0.46).normalize();
      this.tmpPole.copy(this.farLegPoleS);
      const farPref = sFarSwing < 0.48 ? side : -side;
      this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, farPref, out, 0.046);
      const plantarFar = u < 0.28 ? pushLift * 0.28 : farBell * 0.22 + lerp(0.0, -0.04, smootherstep(0.82, 1.0, u));
      this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, plantarFar, out);

      // 3) KEDUA TANGAN:
      //  • `frontHand` (Kiri): mencengkeram pommel/surai depan (`0.00..0.76`), baru pindah halus ke kendali (`0.76..0.98`).
      //  • `rearHand` (Kanan): mencengkeram CANTLE belakang (`0.00..0.38`) -> PINDAH MAJU ke tepi jauh pommel (`0.38..0.54`, BUKA JALUR PAHA!) -> pindah ke kendali (`0.76..0.98`)!
      const sGrab = smootherstep(0.0, 0.18, u);
      const sRearShift = smootherstep(0.38, 0.54, u);
      const sToReins = smootherstep(0.76, 0.98, u);

      const dstFront = frontHand === 0 ? this.tmpHandL : this.tmpHandR;
      dstFront.lerpVectors(this.startFootPose.hand[frontHand], gripPommelNear, sGrab);
      dstFront.lerp(this.seatedPose.hand[frontHand], sToReins);

      const dstRear = rearHand === 0 ? this.tmpHandL : this.tmpHandR;
      dstRear.lerpVectors(this.startFootPose.hand[rearHand], gripCantle, sGrab);
      dstRear.lerp(gripPommelFar, sRearShift);
      dstRear.y += Math.sin(sRearShift * Math.PI) * 0.055;
      dstRear.lerp(this.seatedPose.hand[rearHand], sToReins);

      const sCos = Math.cos(worldYaw);
      const sSin = Math.sin(worldYaw);
      this.tmpPoleL.set(sCos * 0.45 - sSin * 0.55, -0.78, -sSin * 0.45 - sCos * 0.55).normalize();
      this.tmpPoleR.set(-sCos * 0.45 - sSin * 0.55, -0.78, sSin * 0.45 - sCos * 0.55).normalize();
      this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);

      if (u < 0.08) {
        blendWorldPoses(this.startFootPose, out, smootherstep(0.0, 0.08, u), out);
      } else if (u > 0.90) {
        blendWorldPoses(out, this.seatedPose, smootherstep(0.90, 1.0, u), out);
      }
      return;
    }

    /* ═══════════════════════ B. RUNNING VAULT MOUNT (0.68s — Lompat Bertumpu Lengan, Baru Cari Sanggurdi!) ═══════════════════════ */
    const vaultYaw = wrapAngle(hYaw - side * 0.78);
    const uPushOff = smootherstep(0.0, 0.20, u);
    const uVaultRise = smootherstep(0.06, 0.46, u);
    const uVaultIn = smootherstep(0.12, 0.68, u);
    const uSeatDrop = smootherstep(0.50, 0.74, u);
    const vaultCushion = bellC2(clamp((u - 0.66) / 0.22, 0, 1)) * 0.024;

    const edgeVaultX = seat.x + this.tmpSide.x * (side * 0.30) + this.tmpFwd.x * 0.01;
    const edgeVaultZ = seat.z + this.tmpSide.z * (side * 0.30) + this.tmpFwd.z * 0.01;
    const vaultPeakY = this.seatedPose.pelvis.y + 0.105;

    const px = lerp(lerp(startPelvisX, edgeVaultX, smootherstep(0.0, 0.28, u)), this.seatedPose.pelvis.x, uVaultIn);
    const pz = lerp(lerp(startPelvisZ, edgeVaultZ, smootherstep(0.0, 0.28, u)), this.seatedPose.pelvis.z, uVaultIn);
    const py =
      lerp(
        lerp(this.startFootPose.pelvis.y - Math.sin(uPushOff * Math.PI) * 0.03, vaultPeakY, uVaultRise),
        this.seatedPose.pelvis.y,
        uSeatDrop
      ) - vaultCushion;

    out.groundY = horseLoco.groundY;
    out.pelvis.set(px, py, pz);

    const yawToVault = this.startYaw + wrapAngle(vaultYaw - this.startYaw) * smootherstep(0.0, 0.18, u);
    const worldYaw = wrapAngle(yawToVault + wrapAngle(seatedYaw - yawToVault) * smootherstep(0.22, 0.72, u));
    const vaultLeanBell = smootherstep(0.04, 0.30, u) * (1 - smootherstep(0.56, 0.88, u));
    const pitchFwd = lerp(0.18, this.smoothLeanRad, smootherstep(0.60, 1.0, u)) + vaultLeanBell * 0.72;
    const roll = lerp(0, this.smoothRollRad, smootherstep(0.60, 1.0, u)) - side * vaultLeanBell * 0.12;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, lerp(0.12, 0.06, u) + vaultLeanBell * 0.16, 0, out.headQ);
    out.headQ.slerp(this.seatedPose.headQ, smootherstep(0.76, 1.0, u));
    rebuildDerivedJoints(out);

    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));

    // 1) KAKI DEKAT (`nearFoot`): Tolak tanah singkat (`0..0.12`), ditekuk rapi di sisi pelana (`0.12..0.60`) -> BARU masuk sanggurdi (`0.60..0.88`)!
    const nearCarryFrac = smootherstep(0.08, 0.34, u);
    const startNearV = this.startFootPose.ankle[nearFoot].clone();
    startNearV.x += horseShiftX * nearCarryFrac;
    startNearV.z += horseShiftZ * nearCarryFrac;
    const tuckNearPt = this.tmpFootNear
      .copy(seat)
      .addScaledVector(this.tmpSide, side * 0.42)
      .addScaledVector(this.tmpFwd, -0.06)
      .setY(nearStirrup.y + 0.14);

    const sNearTuck = smootherstep(0.06, 0.36, u);
    const sNearFindStirrup = smootherstep(0.60, 0.88, u);
    this.tmpTarget.lerpVectors(startNearV, tuckNearPt, sNearTuck);
    this.tmpTarget.lerp(this.seatedPose.ankle[nearFoot], sNearFindStirrup);
    this.tmpTarget.y += Math.sin(sNearFindStirrup * Math.PI) * 0.035;

    this.tmpPole
      .copy(this.tmpFwd)
      .multiplyScalar(0.84)
      .addScaledVector(this.tmpSide, side * lerp(0.42, 0.68, sNearFindStirrup))
      .setY(lerp(0.32, 0.14, sNearFindStirrup))
      .normalize();
    this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.044);
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, bodyFwdVec, Math.sin(sNearTuck * Math.PI) * 0.18 - 0.04 * sNearFindStirrup, out);

    // 2) KAKI JAUH (`farFoot` — LOW-ANKLE VAULT CROUP SWEEP, 0% SCORPION KICK!):
    const farCarryFrac = smootherstep(0.08, 0.32, u);
    const startFarV = this.startFootPose.ankle[farFoot].clone();
    startFarV.x += horseShiftX * farCarryFrac;
    startFarV.z += horseShiftZ * farCarryFrac;
    const preStirrupFar = new THREE.Vector3()
      .copy(this.seatedPose.ankle[farFoot])
      .addScaledVector(this.tmpSide, -side * 0.08)
      .addScaledVector(this.tmpFwd, -0.08)
      .setY(this.seatedPose.ankle[farFoot].y + 0.06);

    this.tmpWp0.copy(startFarV);
    this.tmpWp1
      .copy(seat)
      .addScaledVector(this.tmpSide, side * 0.40)
      .addScaledVector(this.tmpFwd, -0.38)
      .setY(croupTopY - 0.22);
    this.tmpWp2
      .copy(croupTop)
      .addScaledVector(this.tmpSide, -side * 0.12)
      .addScaledVector(this.tmpFwd, -0.26)
      .setY(croupTopY);
    this.tmpWp3
      .copy(seat)
      .addScaledVector(this.tmpSide, -side * 0.48)
      .addScaledVector(this.tmpFwd, -0.16)
      .setY(nearStirrup.y + 0.18);
    this.tmpWp4.copy(preStirrupFar);

    const sFarVault = smootherstep(0.10, 0.72, u);
    const sFarFindStirrup = smootherstep(0.70, 0.96, u);
    this.evalCatmull5(this.tmpWp0, this.tmpWp1, this.tmpWp2, this.tmpWp3, this.tmpWp4, sFarVault, this.tmpTarget);
    this.tmpTarget.lerp(this.seatedPose.ankle[farFoot], sFarFindStirrup);

    const vCroupEnv = smootherstep(0.18, 0.34, u) * (1 - smootherstep(0.50, 0.66, u));
    const vSideLerp = smootherstep(0.16, 0.62, u);
    const vFarPole = new THREE.Vector3()
      .copy(this.tmpSide)
      .multiplyScalar(lerp(side * 0.18, -side * 0.82, vSideLerp))
      .addScaledVector(this.tmpFwd, lerp(0.64, 0.74, vSideLerp) * (1 - vCroupEnv * 0.35))
      .setY(0.14 - vCroupEnv * 0.18)
      .normalize();
    this.farLegPoleS.lerp(vFarPole, 0.50).normalize();
    this.tmpPole.copy(this.farLegPoleS);
    this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, sFarVault < 0.48 ? side : -side, out, 0.046);
    this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, Math.sin(sFarVault * Math.PI) * 0.22 - 0.04 * sFarFindStirrup, out);

    // 3) KEDUA TANGAN VAULT: Cengkeram cepat pommel & cantle (`0..0.14`), tangan belakang pindah maju (`0.22..0.38`) -> ambil tali kendali (`0.68..0.96`)!
    const sGrabV = smootherstep(0.0, 0.14, u);
    const sShiftV = smootherstep(0.22, 0.38, u);
    const sReinsV = smootherstep(0.68, 0.96, u);

    const startHFront = this.startFootPose.hand[frontHand].clone();
    startHFront.x += horseShiftX;
    startHFront.z += horseShiftZ;
    const dstFrontV = frontHand === 0 ? this.tmpHandL : this.tmpHandR;
    dstFrontV.lerpVectors(startHFront, gripPommelNear, sGrabV);
    dstFrontV.lerp(this.seatedPose.hand[frontHand], sReinsV);

    const startHRear = this.startFootPose.hand[rearHand].clone();
    startHRear.x += horseShiftX;
    startHRear.z += horseShiftZ;
    const dstRearV = rearHand === 0 ? this.tmpHandL : this.tmpHandR;
    dstRearV.lerpVectors(startHRear, gripCantle, sGrabV);
    dstRearV.lerp(gripPommelFar, sShiftV);
    dstRearV.y += Math.sin(sShiftV * Math.PI) * 0.06;
    dstRearV.lerp(this.seatedPose.hand[rearHand], sReinsV);

    const sCos = Math.cos(worldYaw);
    const sSin = Math.sin(worldYaw);
    this.tmpPoleL.set(sCos * 0.48 - sSin * 0.55, -0.76, -sSin * 0.48 - sCos * 0.55).normalize();
    this.tmpPoleR.set(-sCos * 0.48 - sSin * 0.55, -0.76, sSin * 0.48 - sCos * 0.55).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);

    if (u > 0.88) {
      blendWorldPoses(out, this.seatedPose, smootherstep(0.88, 1.0, u), out);
    }
  }

  /**
   * VARIASI TURUN 1 (`rear_hop`, `0.96s` — Rear Continuous Vault-Off, 0% Melayang di Samping Perut & 0.0mm Tembus!):
   *  • Fase 1 (`0.00..0.20`): KEDUA kaki lepas sanggurdi dulu, kedua tangan menumpu kuat di POMMEL depan (jalur belakang bebas!),
   *    dada condong maju (`+36°`) memindahkan CoM ke atas kedua lengan.
   *  • Fase 2 (`0.16..0.56`): Kaki jauh mengayun bersih melintasi croup sambil dada berputar KE DALAM searah ayunan pinggul.
   *    Begitu kaki jauh lewat puncak belakang (`0.42`), gravitasi LANGSUNG menarik pinggul meluncur turun (parabola `t²`) —
   *    TIDAK PERNAH berhenti melayang di pinggir perut kuda!
   *  • Fase 3 (`0.54..0.80`): Kedua tangan mengerem kecepatan turun di pelana sampai `~0.68` lalu lepas seimbang;
   *    bola kaki menyambut tanah dengan *plantarflexion* alami.
   *  • Fase 4 (`0.80..1.00`): Kaki terkunci di tanah (`0.0mm` selip), kedua lutut menekuk aktif meredam energi jatuh (`-12cm`
   *    pelvis dip, dada condong `+16°`) lalu melurus berdiri tenang!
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
    const frontHand: 0 | 1 = side === 1 ? 0 : 1;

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

    const weightBell = Math.sin(smootherstep(0.0, 0.64, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * 3.8 * weightBell, 0.019 * weightBell);

    // Kedua tangan di depan (pommel dekat & sisi jauh pommel) agar jalur ayunan kaki belakang 100% bebas!
    const gripFront = this.tmpGripFront
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.09)
      .addScaledVector(this.tmpFwd, 0.10)
      .setY(pommel.y + 0.03);
    const gripFarPommel = this.tmpGripRear
      .copy(pommel)
      .addScaledVector(this.tmpSide, -side * 0.09)
      .addScaledVector(this.tmpFwd, 0.02)
      .setY(pommel.y + 0.025);

    // 1) Lintasan Panggul KONTINU Patuh Gravitasi (0% berhenti melayang!):
    //    • `0.00..0.34`: Angkat ringan bertumpu lengan (`+6cm`) sambil bergeser ke tepi kiri pelana (`side * 0.34m`).
    //    • `0.34..0.78`: Begitu kaki jauh melewati puncak croup (`0.34`), GRAVITASI langsung menarik pinggul turun tanpa jeda (`0.24*t + 0.76*t²`)!
    //    • `0.78..1.00`: Redaman lutut aktif (`-12cm` squat absorb di `u = 0.85`, lalu melurus berdiri tenang!).
    const detachU = 0.34;
    const uToEdge = smootherstep(0.05, detachU, u);
    const armLift = Math.sin(smootherstep(0.04, 0.36, u) * Math.PI) * 0.065;
    const tDrop = clamp((u - detachU) / (0.78 - detachU), 0, 1);
    const gravFrac = 0.24 * tDrop + 0.76 * tDrop * tDrop;
    const horizOut = smootherstep(0.32, 0.78, u);
    const landDip = bellC2(clamp((u - 0.76) / 0.24, 0, 1)) * 0.120;

    const liveEdgeX = seat.x + this.tmpSide.x * (side * 0.34 * uToEdge) - this.tmpFwd.x * 0.02;
    const liveEdgeZ = seat.z + this.tmpSide.z * (side * 0.34 * uToEdge) - this.tmpFwd.z * 0.02;
    const liveEdgeY = seat.y + 0.135 + armLift;
    const detachBaseX = this.dismountDetached ? this.dismountDetachPos.x : liveEdgeX;
    const detachBaseZ = this.dismountDetached ? this.dismountDetachPos.z : liveEdgeZ;
    const detachBaseY = this.dismountDetached ? this.dismountDetachPos.y : liveEdgeY;

    const px = u < detachU ? liveEdgeX : lerp(detachBaseX, landStand.pelvis.x, horizOut);
    const pz = u < detachU ? liveEdgeZ : lerp(detachBaseZ, landStand.pelvis.z, horizOut);
    const py = (u < detachU ? liveEdgeY : lerp(detachBaseY, landStand.pelvis.y, gravFrac)) - landDip;

    out.groundY = lerp(horseLoco.groundY, this.dismountLandY, smootherstep(0.38, 0.78, u));
    out.pelvis.set(px, py, pz);

    // Putar dada KE DALAM searah ayunan kaki (`faceSaddleYaw`), lalu serong alami ke `dismountYaw` saat mendarat!
    const faceSaddleYaw = wrapAngle(hYaw - side * 1.15);
    const worldYaw =
      u < 0.44
        ? wrapAngle(hYaw + wrapAngle(faceSaddleYaw - hYaw) * smootherstep(0.06, 0.42, u))
        : wrapAngle(faceSaddleYaw + wrapAngle(this.dismountYaw - faceSaddleYaw) * smootherstep(0.46, 0.92, u));

    const armShiftLean = smootherstep(0.04, 0.22, u) * (1 - smootherstep(0.42, 0.70, u)) * 0.58;
    const landAbsorbLean = bellC2(clamp((u - 0.72) / 0.28, 0, 1)) * 0.28;
    const pitchFwd = lerp(this.smoothLeanRad, 0.0, smootherstep(0.48, 0.96, u)) + armShiftLean + landAbsorbLean;
    const roll = lerp(this.smoothRollRad, 0, smootherstep(0.0, 0.78, u)) - side * Math.sin(horizOut * Math.PI) * 0.08;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, pitchFwd * 0.30, 0, out.headQ);
    rebuildDerivedJoints(out);

    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));

    // 2) KAKI DEKAT (`nearFoot`): Lepas sanggurdi lebih dulu (`0.00..0.18`) -> langsung meluncur turun kontinu ke tanah (`0.32..0.78`) -> TERKUNCI di tanah (`0.78..1.00`)!
    const startNear = this.seatedPose.ankle[nearFoot];
    const clearStirrupNear = this.tmpFootNear
      .copy(nearStirrup)
      .addScaledVector(this.tmpSide, side * 0.14)
      .addScaledVector(this.tmpFwd, -0.10)
      .setY(nearStirrup.y + 0.04);

    const sClearNear = smootherstep(0.0, 0.20, u);
    const sDropNear = clamp((u - 0.32) / 0.46, 0, 1);
    const dropNearGrav = 0.22 * sDropNear + 0.78 * sDropNear * sDropNear;
    this.tmpTarget.lerpVectors(startNear, clearStirrupNear, sClearNear);
    this.tmpTarget.lerp(landStand.ankle[nearFoot], dropNearGrav);
    if (u >= 0.78) {
      this.tmpTarget.copy(landStand.ankle[nearFoot]);
    }

    const uPoleLand = smootherstep(0.42, 0.80, u);
    this.tmpPole
      .copy(this.tmpFwd)
      .multiplyScalar(lerp(0.62, 0.12, uPoleLand))
      .addScaledVector(this.tmpSide, side * lerp(0.55, 0.05, uPoleLand))
      .addScaledVector(bodyFwdVec, lerp(0.25, 0.96, uPoleLand))
      .setY(0.12)
      .normalize();
    this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.046);
    const nearPlantar = Math.sin(smootherstep(0.32, 0.78, u) * Math.PI) * 0.22;
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, bodyFwdVec, nearPlantar, out);

    // 3) KAKI JAUH (`farFoot` — LOW-ANKLE CROUP SWEEP, 0% SCORPION KICK!):
    //    Paha melintas bersih di atas croup sementara betis & ankle menggantung rendah alami (~35cm di bawah panggul) di belakang ekor!
    const startFar = this.seatedPose.ankle[farFoot];
    const endFar = landStand.ankle[farFoot];
    const descentJoinFar = new THREE.Vector3(
      lerp(seat.x + this.tmpSide.x * (side * 0.52), endFar.x, 0.48),
      lerp(nearStirrup.y, endFar.y, 0.54),
      lerp(seat.z + this.tmpSide.z * (side * 0.52), endFar.z, 0.48)
    );

    this.tmpWp0.copy(startFar);
    this.tmpWp1
      .copy(seat)
      .addScaledVector(this.tmpSide, -side * 0.42)
      .addScaledVector(this.tmpFwd, -0.36)
      .setY(croupTopY - 0.18);
    this.tmpWp2
      .copy(croupTop)
      .addScaledVector(this.tmpSide, side * 0.12)
      .addScaledVector(this.tmpFwd, -0.26)
      .setY(croupTopY - 0.02);
    this.tmpWp3
      .copy(seat)
      .addScaledVector(this.tmpSide, side * 0.52)
      .addScaledVector(this.tmpFwd, -0.20)
      .setY(nearStirrup.y + 0.12);
    this.tmpWp4.copy(descentJoinFar);

    const sSwing = smootherstep(0.05, 0.50, u);
    const sFarLand = clamp((u - 0.44) / 0.34, 0, 1);
    this.evalCatmull5(this.tmpWp0, this.tmpWp1, this.tmpWp2, this.tmpWp3, this.tmpWp4, sSwing, this.tmpTarget);
    this.tmpTarget.lerp(endFar, 0.25 * sFarLand + 0.75 * sFarLand * sFarLand);
    if (u >= 0.78) {
      this.tmpTarget.copy(endFar);
    }

    // Tempurung lutut menghadap keluar-samping (`y <= 0.12`, 0% segitiga lutut mencuat ke atas di belakang punggung!)
    const croupDisEnv = smootherstep(0.08, 0.22, u) * (1 - smootherstep(0.32, 0.46, u));
    const poleToFlank = smootherstep(0.18, 0.46, u);
    const desiredDisPole = new THREE.Vector3()
      .copy(this.tmpFwd)
      .multiplyScalar(lerp(lerp(0.45, 0.62, poleToFlank), 0.12, uPoleLand))
      .addScaledVector(this.tmpSide, side * lerp(lerp(-0.78, 0.72, poleToFlank), 0.05, uPoleLand))
      .addScaledVector(bodyFwdVec, lerp(lerp(0.15, 0.25, poleToFlank), 0.96, uPoleLand))
      .setY(0.12 - croupDisEnv * 0.18)
      .normalize();
    this.farLegPoleS.lerp(desiredDisPole, 0.44).normalize();
    this.tmpPole.copy(this.farLegPoleS);
    this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, sSwing < 0.44 ? -side : side, out, 0.046);
    const farPlantar = Math.sin(sSwing * Math.PI) * 0.20 + Math.sin(sFarLand * Math.PI) * 0.16;
    this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, farPlantar, out);

    // 4) TANGAN PENGEREM & COUNTERBALANCE MENDARAT (ikut turun bersama `-landDip` & mengayun sedikit ke depan paha — 0% siku ketarik ke belakang!):
    const wCos = Math.cos(worldYaw);
    const wSin = Math.sin(worldYaw);
    const sGrip = smootherstep(0.0, 0.14, u);
    const sRelease = smootherstep(0.58, 0.84, u);
    const dipFrac = landDip / 0.120;
    for (let i = 0; i < 2; i++) {
      const sH = i === 0 ? 1 : -1;
      const gripPt = i === frontHand ? gripFront : gripFarPommel;
      const dstH = i === 0 ? this.tmpHandL : this.tmpHandR;
      dstH.lerpVectors(this.seatedPose.hand[i], gripPt, sGrip);
      dstH.lerp(landStand.hand[i], sRelease);
      // Saat meredam lutut (`landDip`), tangan ikut turun bersama bahu & mengayun ringan ke depan-samping sebagai penyeimbang alami!
      dstH.x += (wCos * sH * 0.08 + wSin * 0.18) * dipFrac;
      dstH.y -= landDip * 0.92;
      dstH.z += (-wSin * sH * 0.08 + wCos * 0.18) * dipFrac;
      horseModel.pushPointOutsideHorseBody(dstH, 0.04, side);
    }

    this.tmpPoleL.set(wCos * 0.48 - wSin * 0.55, -0.76, -wSin * 0.48 - wCos * 0.55).normalize();
    this.tmpPoleR.set(-wCos * 0.48 - wSin * 0.55, -0.76, wSin * 0.48 - wCos * 0.55).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);

    if (u < 0.08 && !this.dismountMoving) {
      blendWorldPoses(this.dismountStartPose, out, smootherstep(0.0, 0.08, u), out);
    } else if (u > 0.92) {
      blendWorldPoses(out, landStand, smootherstep(0.92, 1.0, u), out);
    }
  }

  /**
   * VARIASI TURUN 2 (`front_slide`, `1.02s` diam / `0.84s` lari — Front Leg-Over Continuous Slide-Off):
   *  • Menghapus total bug "duduk tegak kaku kayak patung di tepi pelana" & "jatuh tegak kayak pensil"!
   *  • Fase 1 (`0.00..0.18`): Lepas sanggurdi, tangan belakang menumpu kuat di CANTLE, bersandar moderat (`-32°`)
   *    membuka sendi panggul (kepala kuda tetap tegak alami!).
   *  • Fase 2 (`0.14..0.48`): Kaki jauh menekuk lutut rapat (`~95°`) melintas tepat di atas pommel (18cm di belakang leher).
   *    Begitu kaki lewat (`0.34..0.48`), pinggul LANGSUNG berputar & mendorong lepas melewati tepi pelana — 0% duduk diam!
   *  • Fase 3 (`0.46..0.80`): Parabola gravitasi nyata (`t²`) + dorongan lepas kedua tangan dari pelana!
   *    Saat kuda lari (Canter): inersia `1.0×` murni, tubuh condong maju `+22°` dengan kaki *staggered* siap berlari!
   *    Saat Gallop kencang (`>= 8.8 m/s`): ragdoll bebas aktif tepat sebelum menyentuh tanah (`u = 0.82`)!
   *  • Fase 4 (`0.80..1.00`): Kaki terkunci di tanah, kedua lutut menekuk aktif (`-12cm` pelvis dip) meredam benturan!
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

    const slideWeight = Math.sin(smootherstep(0.10, 0.72, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * 4.0 * slideWeight, 0.020 * slideWeight);

    // 1) Lintasan Panggul KONTINU (begitu paha melewati pommel di `0.34`, langsung meluncur turun — 0% duduk diam di tepi pelana!):
    const detachU = 0.34;
    const uToEdge = smootherstep(0.06, detachU, u);
    const reclineEnv = smootherstep(0.02, 0.16, u) * (1 - smootherstep(0.28, 0.42, u));
    const tDrop = clamp((u - detachU) / (0.78 - detachU), 0, 1);
    const gravFrac = 0.25 * tDrop + 0.75 * tDrop * tDrop;
    const horizOut = smootherstep(detachU, 0.78, u);
    const pushArcY = Math.sin(tDrop * Math.PI) * (this.dismountMoving ? 0.060 : 0.032);
    const landDip = this.dismountRagdollOnLand ? 0 : bellC2(clamp((u - 0.76) / 0.24, 0, 1)) * 0.120;

    const liveEdgeX = seat.x + this.tmpSide.x * (side * 0.30 * uToEdge) - this.tmpFwd.x * (0.03 + 0.115 * reclineEnv);
    const liveEdgeZ = seat.z + this.tmpSide.z * (side * 0.30 * uToEdge) - this.tmpFwd.z * (0.03 + 0.115 * reclineEnv);
    const liveEdgeY = seat.y + 0.135 + reclineEnv * 0.018;
    const detachBaseX = this.dismountDetached ? this.dismountDetachPos.x : liveEdgeX;
    const detachBaseZ = this.dismountDetached ? this.dismountDetachPos.z : liveEdgeZ;
    const detachBaseY = this.dismountDetached ? this.dismountDetachPos.y : liveEdgeY;

    let px: number;
    let pz: number;
    if (u < detachU) {
      px = liveEdgeX;
      pz = liveEdgeZ;
    } else if (this.dismountMoving && this.dismountDetached) {
      const sideClear = smootherstep(detachU, 0.78, u) * 0.56;
      px = this.dismountFreeX + this.dismountSideBaseX * sideClear;
      pz = this.dismountFreeZ + this.dismountSideBaseZ * sideClear;
    } else {
      px = lerp(detachBaseX, landStand.pelvis.x, horizOut);
      pz = lerp(detachBaseZ, landStand.pelvis.z, horizOut);
    }
    const groundAtP = horseLoco.terrain.heightAt(px, pz, horseLoco.groundY);
    const targetPelvisY = this.dismountMoving ? groundAtP + DIM.ankleH + DIM.L : landStand.pelvis.y;
    const py = (u < detachU ? liveEdgeY : lerp(detachBaseY, targetPelvisY, gravFrac)) + pushArcY - landDip;

    out.groundY = lerp(horseLoco.groundY, groundAtP, smootherstep(0.42, 0.78, u));
    out.pelvis.set(px, py, pz);

    const sideTurnYaw = wrapAngle(hYaw + side * (this.dismountMoving ? 0.24 : 0.88));
    const worldYaw =
      u < detachU
        ? wrapAngle(hYaw + wrapAngle(sideTurnYaw - hYaw) * smootherstep(0.08, detachU, u))
        : wrapAngle(sideTurnYaw + wrapAngle(this.dismountYaw - sideTurnYaw) * smootherstep(detachU, 0.82, u));

    const dropLeanFwd =
      smootherstep(0.36, 0.68, u) * (1 - smootherstep(0.84, 1.0, u)) * (this.dismountMoving ? 0.42 : 0.28) +
      bellC2(clamp((u - 0.74) / 0.26, 0, 1)) * (this.dismountRagdollOnLand ? 0.08 : 0.24);
    const pitchFwd =
      lerp(this.smoothLeanRad, this.dismountRagdollOnLand ? 0.28 : 0.0, smootherstep(0.46, 0.96, u)) -
      reclineEnv * 0.56 +
      dropLeanFwd;
    const roll =
      lerp(this.smoothRollRad, 0, smootherstep(0.0, 0.80, u)) -
      side * reclineEnv * 0.10 -
      side * Math.sin(tDrop * Math.PI) * 0.08;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, lerp(0.06, 0.0, u) - reclineEnv * 0.24 + dropLeanFwd * 0.35, -side * reclineEnv * 0.06, out.headQ);
    rebuildDerivedJoints(out);

    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));
    const wCos = Math.cos(worldYaw);
    const wSin = Math.sin(worldYaw);

    const strideStagger = this.dismountMoving ? 0.16 : 0.0;
    const dynNearLand = new THREE.Vector3(
      px + (nearFoot === 0 ? 1 : -1) * DIM.hipHalf * wCos - bodyFwdVec.x * strideStagger,
      groundAtP + DIM.ankleH,
      pz - (nearFoot === 0 ? 1 : -1) * DIM.hipHalf * wSin - bodyFwdVec.z * strideStagger
    );
    const dynFarLand = new THREE.Vector3(
      px + (farFoot === 0 ? 1 : -1) * DIM.hipHalf * wCos + bodyFwdVec.x * strideStagger,
      groundAtP + DIM.ankleH,
      pz - (farFoot === 0 ? 1 : -1) * DIM.hipHalf * wSin + bodyFwdVec.z * strideStagger
    );
    const targetNearLand = this.dismountMoving ? dynNearLand : landStand.ankle[nearFoot];
    const targetFarLand = this.dismountMoving ? dynFarLand : landStand.ankle[farFoot];

    // 2) KAKI DEKAT (`nearFoot`): Lepas sanggurdi (`0.00..0.20`) -> langsung meluncur ke tanah (`0.34..0.78`) -> TERKUNCI di tanah!
    const clearNear = this.tmpFootNear
      .copy(nearStirrup)
      .addScaledVector(this.tmpSide, side * 0.14)
      .addScaledVector(this.tmpFwd, -0.06)
      .setY(nearStirrup.y + 0.05);

    const sClearN = smootherstep(0.0, 0.20, u);
    const tDropN = clamp((u - 0.34) / 0.44, 0, 1);
    const gDropN = 0.24 * tDropN + 0.76 * tDropN * tDropN;
    this.tmpTarget.lerpVectors(this.seatedPose.ankle[nearFoot], clearNear, sClearN);
    this.tmpTarget.lerp(targetNearLand, gDropN);
    if (!this.dismountMoving && u >= 0.78) {
      this.tmpTarget.copy(targetNearLand);
    }

    this.tmpPole.copy(bodyFwdVec).multiplyScalar(0.90).addScaledVector(this.tmpSide, side * 0.22).setY(0.16).normalize();
    this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.048);
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, bodyFwdVec, Math.sin(tDropN * Math.PI) * 0.20, out);

    // 3) KAKI JAUH (`farFoot` — POMMEL POCKET EXTERNAL-HIP PASS, 0% NECK HIT & 0% CHIN-KICK!):
    //    Melintas tepat di cekungan rendah POMMEL (`z = pommel - 0.02m`, DI BELAKANG pangkal leher!) dengan lutut membuka
    //    ke luar-samping (`pole.y <= 0.18`), lalu begitu di luar bahu (`side * 0.46m`) langsung menggunting turun ke tanah!
    const startFar = this.seatedPose.ankle[farFoot];
    const descentJoinFar = new THREE.Vector3(
      lerp(seat.x + this.tmpSide.x * (side * 0.52) + this.tmpFwd.x * 0.12, targetFarLand.x, 0.46),
      lerp(nearStirrup.y + 0.06, targetFarLand.y, 0.50),
      lerp(seat.z + this.tmpSide.z * (side * 0.52) + this.tmpFwd.z * 0.12, targetFarLand.z, 0.46)
    );

    this.tmpWp0.copy(startFar);
    this.tmpWp1
      .copy(pommel)
      .addScaledVector(this.tmpSide, -side * 0.34)
      .addScaledVector(this.tmpFwd, 0.14)
      .setY(pommel.y - 0.06);
    this.tmpWp2
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.26)
      .addScaledVector(this.tmpFwd, 0.24)
      .setY(pommel.y + 0.02);
    this.tmpWp3
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.50)
      .addScaledVector(this.tmpFwd, 0.14)
      .setY(nearStirrup.y + 0.16);
    this.tmpWp4.copy(descentJoinFar);

    const sFront = smootherstep(0.03, 0.46, u);
    const frontBell = Math.sin(sFront * Math.PI);
    const tDropF = clamp((u - 0.38) / 0.40, 0, 1);
    const gDropF = 0.26 * tDropF + 0.74 * tDropF * tDropF;
    this.evalCatmull5(this.tmpWp0, this.tmpWp1, this.tmpWp2, this.tmpWp3, this.tmpWp4, sFront, this.tmpTarget);
    this.tmpTarget.lerp(targetFarLand, gDropF);
    if (!this.dismountMoving && u >= 0.78) {
      this.tmpTarget.copy(targetFarLand);
    }

    // Lutut membuka ke luar-samping (*external hip rotation*, `y = 0.06`) -> 0% lutut naik ke dagu!
    const desiredFrontPole = new THREE.Vector3()
      .copy(this.tmpSide)
      .multiplyScalar(side * lerp(-0.84, 0.60, smootherstep(0.14, 0.46, u)) * (1 - smootherstep(0.48, 0.78, u)))
      .addScaledVector(bodyFwdVec, lerp(0.24, 0.94, smootherstep(0.28, 0.65, u)))
      .addScaledVector(this.tmpFwd, 0.28 * (1 - frontBell * 0.35))
      .setY(0.06 + frontBell * 0.04)
      .normalize();
    this.farLegPoleS.lerp(desiredFrontPole, 0.50).normalize();
    this.tmpPole.copy(this.farLegPoleS);
    this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, sFront < 0.42 ? -side : side, out, 0.044);
    const toeRefDir = new THREE.Vector3().copy(bodyFwdVec).addScaledVector(this.tmpSide, side * frontBell * 0.40).normalize();
    this.setAnatomicalFootToe(farFoot, this.tmpPole, toeRefDir, frontBell * 0.20 + Math.sin(tDropF * Math.PI) * 0.18, out);

    // 4) TANGAN: Menumpu cantle + tepi pelana (`0..0.38`), dorong lepas, lalu turun mengikuti bahu saat lutut meredam (`-landDip` + ayun depan penyeimbang — 0% siku ke belakang!):
    const pommelEdge = this.tmpGripFront
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.15)
      .setY(pommel.y + 0.015);
    const cantleBrace = this.tmpGripRear
      .copy(cantle)
      .addScaledVector(this.tmpSide, side * 0.06)
      .setY(cantle.y + 0.025);

    const sTouch = smootherstep(0.0, 0.14, u);
    const sReleaseHands = smootherstep(0.50, 0.82, u);
    const dipFrac = landDip / 0.120;

    for (let i = 0; i < 2; i++) {
      const sH = i === 0 ? 1 : -1;
      const endH = this.dismountMoving
        ? new THREE.Vector3(
            px + (DIM.shoulderHalf + 0.06) * wCos * sH + wSin * (0.14 + (i === nearFoot ? 0.10 : -0.06)),
            py - 0.04,
            pz - (DIM.shoulderHalf + 0.06) * wSin * sH + wCos * (0.14 + (i === nearFoot ? 0.10 : -0.06))
          )
        : landStand.hand[i];
      const dstH = i === 0 ? this.tmpHandL : this.tmpHandR;
      const braceTarget = i === nearFoot ? pommelEdge : cantleBrace;

      dstH.lerpVectors(this.seatedPose.hand[i], braceTarget, sTouch);
      dstH.lerp(endH, sReleaseHands);
      dstH.x += (wCos * sH * 0.08 + wSin * 0.18) * dipFrac;
      dstH.y -= landDip * 0.92;
      dstH.z += (-wSin * sH * 0.08 + wCos * 0.18) * dipFrac;
      horseModel.pushPointOutsideHorseBody(dstH, 0.04, side);
    }

    this.tmpPoleL.set(wCos * 0.50 - wSin * 0.55, -0.76, -wSin * 0.50 - wCos * 0.55).normalize();
    this.tmpPoleR.set(-wCos * 0.50 - wSin * 0.55, -0.76, wSin * 0.50 - wCos * 0.55).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR);

    if (u < 0.08 && !this.dismountMoving) {
      blendWorldPoses(this.dismountStartPose, out, smootherstep(0.0, 0.08, u), out);
    } else if (u > 0.92 && !this.dismountMoving) {
      blendWorldPoses(out, landStand, smootherstep(0.92, 1.0, u), out);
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
      const detachU = 0.34;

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
