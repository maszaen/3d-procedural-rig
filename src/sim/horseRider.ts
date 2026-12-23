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
import { routeAroundHorse } from './horseApproach';
import type { HorseModel } from './horseModel';
import type { Locomotion } from './locomotion';
import { clamp, lerp, smoothstep, solveTwoBone, wrapAngle } from './mathx';
import { createPoseRoot } from './poseCarry';
import type { Rig } from './rig';
import { GET_ON, RUN_OFF, SLIDE_OFF, STEP_OFF, VAULT_ON, type SaddleClip } from './saddleClips';
import { CLIMB, SaddleMotion, type SaddleFrame } from './saddleMotion';
import type { Terrain } from './terrain';
import { mountAnomalyLog } from './mountAnomalyDetector';
import {
  copyWorldPose,
  createWorldPose,
  rebuildDerivedJoints,
  writeWorldPoseToRig,
  type WorldPose,
} from './worldPose';

const DEG2RAD = Math.PI / 180;
const MOUNT_DURATION = 1.42;
const RUNNING_MOUNT_DURATION = 1.06;
const DISMOUNT_REAR_DURATION = 1.24;
const DISMOUNT_FRONT_SLIDE_DURATION = 1.24;
const DISMOUNT_FRONT_SLIDE_FAST_DURATION = 1.14;
const BAIL_DISMOUNT_DURATION = 0.24;
const REIN_SNAP_DURATION = 0.50;

/** Umpan balik koordinasi dua-penunggang dari Penumpang Belakang (`HorsePassengerController`) ke Pengemudi Depan (`HorseMountController`). */
export interface RearPassengerFeedback {
  /** True bila penumpang sudah duduk atau sedang naik/turun di kursi belakang (croup) */
  rearOccupied: boolean;
  /** True bila penumpang sedang naik boncengan saat pengemudi sudah di kuda (Buddy Mount -> pengemudi mengulurkan tangan penolong!) */
  buddyMountActive: boolean;
  /** Sisi penumpang naik (+1 kiri / -1 kanan) */
  buddyMountSide: 1 | -1;
  /** Bobot mulus 0..1 untuk uluran tangan penolong pengemudi */
  buddyHelpBlend: number;
  /** Titik dunia tangan/pergelangan penumpang yang diraih tangan penolong pengemudi */
  buddyHandTarget: THREE.Vector3;
  /** True bila penumpang sedang turun duluan dari kursi belakang (pengemudi condong maju tipis +8° memberi ruang) */
  rearDismounting: boolean;
  /** Sisi penumpang turun */
  rearDismountSide: 1 | -1;
}

/** Umpan balik status Pengemudi Depan untuk dibaca Penumpang Belakang (`HorsePassengerController`). */
export interface FrontRiderFeedback {
  state: RideState;
  occupied: boolean;
  mountProgress: number;
  mountSide: 1 | -1;
  dismountProgress: number;
  dismountSide: 1 | -1;
  /** True bila pengemudi sedang mengulurkan tangan penolong ke penumpang */
  helpingHandActive: boolean;
  /** Titik dunia telapak tangan penolong pengemudi saat ini */
  helpingHandWorld: THREE.Vector3;
  pose: WorldPose;
  bodyYaw: number;
}

/** Jangkauan langsung ke sanggurdi (`<= 0.36m`) agar karakter selalu berjalan mendekat rapat ke samping pelana sebelum naik! */
export const DIRECT_STIRRUP_REACH = 0.36;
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

/**
 * Kurva ayunan kaki C¹ bebas sudut tajam (`weightedSwingEase`):
 * Turunan = 0 di awal & akhir (ZERO sentakan awal/akhir!) dan puncak kecepatan HANYA `1.333×` (lebih rendah dari cubic `1.5×` & quintic `1.875×`)!
 */
export function weightedSwingEase(a: number, b: number, x: number): number {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  if (t <= 0.25) return (8 / 3) * t * t;
  if (t < 0.75) return 1 / 6 + (4 / 3) * (t - 0.25);
  const omt = 1 - t;
  return 1 - (8 / 3) * omt * omt;
}

/**
 * Evaluasi kurva Catmull-Rom 5-titik dengan **REPARAMETRISASI PANJANG BUSUR (Arc-Length Uniform)**!
 * Mencegah bug klasik ayunan kaki cepat-mendadak ("whip snap") ketika segmen tengah di atas croup/pommel
 * 2-3× lebih panjang daripada segmen ujung: kecepatan gerak kaki dijaga konstan & alami sepanjang lintasan!
 */
const _arcLut = new Float32Array(25);
const _arcP0 = new THREE.Vector3();
const _arcP1 = new THREE.Vector3();

function evalRawCatmull5(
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

export function evalCatmull5ArcLength(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  p4: THREE.Vector3,
  s: number,
  out: THREE.Vector3
) {
  const SAMPLES = 24;
  _arcLut[0] = 0;
  evalRawCatmull5(p0, p1, p2, p3, p4, 0, _arcP0);
  let total = 0;
  for (let i = 1; i <= SAMPLES; i++) {
    evalRawCatmull5(p0, p1, p2, p3, p4, i / SAMPLES, _arcP1);
    total += _arcP1.distanceTo(_arcP0);
    _arcLut[i] = total;
    _arcP0.copy(_arcP1);
  }
  if (total < 1e-5) {
    out.copy(p0);
    return;
  }
  const targetDist = clamp(s, 0, 1) * total;
  let lo = 0;
  let hi = SAMPLES;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (_arcLut[mid] < targetDist) lo = mid;
    else hi = mid;
  }
  const segLen = Math.max(1e-6, _arcLut[hi] - _arcLut[lo]);
  const frac = (targetDist - _arcLut[lo]) / segLen;
  const tParam = (lo + frac) / SAMPLES;
  evalRawCatmull5(p0, p1, p2, p3, p4, tParam, out);
}

export class HorseMountController {
  state: RideState = 'unmounted';
  private timer = 0;
  private approachTimeout = 0;
  private isFarRendezvous = false;
  /** Way on foot to the stirrup of a standing horse, looked up again every now and then. */
  private route: { x: number; z: number }[] = [];
  private routeAge = Infinity;
  /** The horse has been called out of a place where nobody could get to its side. */
  private calledOut = false;
  /** Sisi naik/turun: +1 = sisi kiri kuda (+X lokal), -1 = sisi kanan kuda (-X lokal) */
  private activeSide: 1 | -1 = 1;
  /** Variasi turun kuda aktif (`rear_hop` = berdiri di sanggurdi, kaki jauh diayun lewat belakang; `front_slide` = kedua kaki mendorong bokong ke belakang, bersandar, kaki jauh lewat depan pelana, berputar lalu merosot) */
  dismountVariant: DismountVariant = 'rear_hop';
  /** Opsional untuk pengujian deterministik; bila `null` dipilih acak seimbang setiap kali turun kuda */
  forceNextDismountVariant: DismountVariant | null = null;
  private lastDismountVariant: DismountVariant | null = null;
  private sameDismountStreak = 0;
  private curBodyYaw = 0;
  private seatedPose: WorldPose = createWorldPose();
  /** Getting on or off right now. */
  private motion = new SaddleMotion(GET_ON, 1);

  readonly prevRiderPose: WorldPose = createWorldPose();
  readonly curRiderPose: WorldPose = createWorldPose();

  private dismountYaw = 0;
  /** Where the rider comes down, against where the motion would by itself: something may stand beside the horse. */
  private dismountShift = { x: 0, z: 0 };
  /** The feet are on the ground. From here on the rider takes up the landing like that of a jump. */
  private dismountLanded = false;
  /** Momentum gerak kuda yang terbawa saat turun sambil berjalan/lari (`dismounting` / `bail_dismount`) */
  private dismountMoving = false;
  private dismountRagdollOnLand = false;
  private dismountDetached = false;
  private bailStartPelvis = new THREE.Vector3();
  private bailVel = new THREE.Vector3();

  /** State RDR2 Running Mount & Urgent Auto-Alignment */
  private isMovingMount = false;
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
  private prevSeatHeight = 0;
  private seatInit = false;

  // State Memacu Kuda (`RDR2 Two-Hand Rein Snap & Smooth Heel Spur`)
  private spurHeld = false;
  private spurSnapTimer = 0;
  private mountedTime = 0;
  private calmMountedTimer = 0;
  /** Target membidik ke belakang-kanan dari pelana (0..1), diset oleh sutradara (pose 'aim'). */
  aimTarget = 0;
  /** true = membidik ke depan (pengejar), false = ke belakang-kanan dari pelana. */
  aimForward = false;
  /** Nilai halus membidik (0..1). */
  aimS = 0;
  /** Authored head angles in degrees, relative to the saddle. Negative pitch looks down. */
  gazeYaw = 0;
  gazePitch = 0;
  private smoothGazeYaw = 0;
  private smoothGazePitch = 0;
  private smoothLeanRad = 5 * DEG2RAD;
  private smoothRollRad = 0;
  private smoothTwistRad = 0;

  /** Koordinasi dua-penunggang (diisi tiap tick oleh Engine / JointLab dari `HorsePassengerController`) */
  private rearFeedback: RearPassengerFeedback = {
    rearOccupied: false,
    buddyMountActive: false,
    buddyMountSide: 1,
    buddyHelpBlend: 0,
    buddyHandTarget: new THREE.Vector3(),
    rearDismounting: false,
    rearDismountSide: 1,
  };
  private lastHelpHandWorld = new THREE.Vector3();
  private lastHelpHandActive = false;

  setRearPassengerFeedback(fb: Partial<RearPassengerFeedback> | null) {
    if (!fb) {
      this.rearFeedback.rearOccupied = false;
      this.rearFeedback.buddyMountActive = false;
      this.rearFeedback.buddyHelpBlend = 0;
      this.rearFeedback.rearDismounting = false;
      return;
    }
    this.rearFeedback.rearOccupied = !!fb.rearOccupied;
    this.rearFeedback.buddyMountActive = !!fb.buddyMountActive;
    if (fb.buddyMountSide !== undefined) this.rearFeedback.buddyMountSide = fb.buddyMountSide;
    this.rearFeedback.buddyHelpBlend = fb.buddyHelpBlend ?? 0;
    if (fb.buddyHandTarget) this.rearFeedback.buddyHandTarget.copy(fb.buddyHandTarget);
    this.rearFeedback.rearDismounting = !!fb.rearDismounting;
    if (fb.rearDismountSide !== undefined) this.rearFeedback.rearDismountSide = fb.rearDismountSide;
  }

  getFrontRiderFeedback(out: FrontRiderFeedback) {
    out.state = this.state;
    out.occupied =
      this.state === 'mounting' ||
      this.state === 'mounted' ||
      this.state === 'dismount_braking' ||
      this.state === 'dismounting';
    const mountDur = this.isMovingMount ? RUNNING_MOUNT_DURATION : MOUNT_DURATION;
    out.mountProgress = this.state === 'mounting' ? clamp(this.timer / mountDur, 0, 1) : 0;
    out.mountSide = this.activeSide;
    const disDur =
      this.dismountVariant === 'front_slide'
        ? this.dismountMoving
          ? DISMOUNT_FRONT_SLIDE_FAST_DURATION
          : DISMOUNT_FRONT_SLIDE_DURATION
        : DISMOUNT_REAR_DURATION;
    out.dismountProgress = this.state === 'dismounting' ? clamp(this.timer / disDur, 0, 1) : 0;
    out.dismountSide = this.activeSide;
    out.helpingHandActive = this.lastHelpHandActive;
    out.helpingHandWorld.copy(this.lastHelpHandWorld);
    copyWorldPose(out.pose, this.curRiderPose);
    out.bodyYaw = this.curBodyYaw;
  }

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
  /** The horse and the ground beside it, as the motions on and off see them. */
  private frame: SaddleFrame = {
    root: createPoseRoot(), rider: { placeFoot: () => {} },
    seat: this.anchors.seat, bodyQuat: this.anchors.bodyQuat, stirrups: [this.anchors.stirrupL, this.anchors.stirrupR],
  };

  private tmpEuler = new THREE.Euler();
  private tmpFwd = new THREE.Vector3();
  private tmpSide = new THREE.Vector3();
  private tmpUp = new THREE.Vector3(0, 1, 0);
  private tmpPole = new THREE.Vector3();
  private tmpTarget = new THREE.Vector3();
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
  private tmpSafePole = new THREE.Vector3();
  private tmpProbeA = new THREE.Vector3();
  private tmpProbeB = new THREE.Vector3();
  private tmpTorsoA = new THREE.Vector3();
  private tmpTorsoB = new THREE.Vector3();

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

  get saddleSeat(): Readonly<THREE.Vector3> {
    return this.anchors.seat;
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

  /** Dorong titik keluar dari kapsul tubuh sendiri (pelvis -> neckBase) agar lengan bawah & kaki tidak pernah menembus perut/dada! */
  private pushPointOutsideTorso(pt: THREE.Vector3, out: WorldPose, minRadius: number, preferOut?: THREE.Vector3): boolean {
    const a = out.pelvis;
    const b = out.neckBase;
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const abz = b.z - a.z;
    const lenSq = abx * abx + aby * aby + abz * abz;
    const t = lenSq > 1e-6 ? clamp(((pt.x - a.x) * abx + (pt.y - a.y) * aby + (pt.z - a.z) * abz) / lenSq, 0, 1) : 0.5;
    const cx = a.x + abx * t;
    const cy = a.y + aby * t;
    const cz = a.z + abz * t;
    let dx = pt.x - cx;
    let dy = pt.y - cy;
    let dz = pt.z - cz;
    const d = Math.hypot(dx, dy, dz);
    if (d >= minRadius) return false;
    if (d < 1e-4) {
      if (preferOut && preferOut.lengthSq() > 1e-6) {
        dx = preferOut.x;
        dy = preferOut.y;
        dz = preferOut.z;
      } else {
        dx = 0;
        dy = 0;
        dz = 1;
      }
      const pd = Math.hypot(dx, dy, dz) || 1;
      pt.set(cx + (dx / pd) * minRadius, cy + (dy / pd) * minRadius, cz + (dz / pd) * minRadius);
    } else {
      const s = minRadius / d;
      pt.set(cx + dx * s, cy + dy * s, cz + dz * s);
    }
    return true;
  }

  private solveArmsClean(
    out: WorldPose,
    leftHand: THREE.Vector3,
    rightHand: THREE.Vector3,
    leftPole: THREE.Vector3,
    rightPole: THREE.Vector3,
    horseModel?: HorseModel,
    preferSide = 1
  ) {
    const hands = [leftHand, rightHand];
    const poles = [leftPole, rightPole];
    const minArmDist = 0.22; // Menjaga sudut siku >= 42° (bebas ELBOW_OVERFLEX < 24°!)
    const maxArmDist = (DIM.upperArm + DIM.foreArm) * 0.985;

    for (let i = 0; i < 2; i++) {
      const sh = out.shoulder[i];
      const h = hands[i];
      const pole = poles[i];
      const sideSign = i === 0 ? 1 : -1;
      this.tmpTorsoA.set(sideSign, 0, 0.25).applyQuaternion(out.torsoQ).normalize();

      // 1) Pastikan tangan bebas menembus kuda & badan sendiri, serta tidak terlipat ekstrem ke bahu
      if (horseModel) {
        horseModel.pushPointOutsideHorseBody(h, 0.056, preferSide);
      }
      this.pushPointOutsideTorso(h, out, 0.145, this.tmpTorsoA);

      this.tmpTorsoB.subVectors(h, sh);
      const dH = this.tmpTorsoB.length();
      if (dH < minArmDist) {
        if (dH < 1e-4) this.tmpTorsoB.copy(this.tmpTorsoA);
        else this.tmpTorsoB.multiplyScalar(1 / dH);
        h.copy(sh).addScaledVector(this.tmpTorsoB, minArmDist);
      } else if (dH > maxArmDist) {
        h.copy(sh).addScaledVector(this.tmpTorsoB, maxArmDist / dH);
      }

      // 2) Selesaikan IK lengan + cek siku & lengan bawah anti-tembus kuda & anti-tembus torso (HANYA lewat rotasi pole, ZERO lonjakan tangan!)
      const safeP = this.tmpSafePole.copy(pole).normalize();
      for (let iter = 0; iter < 3; iter++) {
        solveTwoBone(sh, h, DIM.upperArm, DIM.foreArm, safeP, out.elbow[i], out.hand[i]);
        let hit = false;

        if (horseModel) {
          this.tmpProbeA.copy(out.elbow[i]);
          if (horseModel.pushPointOutsideHorseBody(this.tmpProbeA, 0.048, preferSide)) {
            this.tmpMidLeg.addVectors(sh, h).multiplyScalar(0.5);
            this.tmpKneeAnt.subVectors(this.tmpProbeA, this.tmpMidLeg);
            if (this.tmpKneeAnt.lengthSq() > 1e-5) {
              safeP.lerp(this.tmpKneeAnt.normalize(), 0.45).normalize();
            }
            hit = true;
          }
        }

        // Cek lengan bawah & siku terhadap torso sendiri: dorong arah pole ke sisi luar tubuh secara halus
        this.tmpProbeB.lerpVectors(out.elbow[i], out.hand[i], 0.45);
        if (this.pushPointOutsideTorso(this.tmpProbeB, out, 0.135, this.tmpTorsoA)) {
          safeP.lerp(this.tmpTorsoA, 0.45).normalize();
          hit = true;
        }

        if (!hit) break;
      }
      solveTwoBone(sh, h, DIM.upperArm, DIM.foreArm, safeP, out.elbow[i], out.hand[i]);
    }
    rebuildDerivedJoints(out);
  }

  /**
   * Menetapkan orientasi sepatu (`ankle -> toe`) yang 100% terikat secara anatomis ke engsel lutut manusia,
   * sekaligus DIKUNCI ANTI-TEMBUS TANAH (`toe.y >= groundY + 1.8cm`) dan ANTI-TEMBUS BADAN/LEHER KUDA!
   */
  private setAnatomicalFootToe(
    legIdx: 0 | 1,
    poleUsed: THREE.Vector3,
    fallbackFwd: THREE.Vector3,
    plantarRad: number,
    out: WorldPose,
    terrain?: Terrain,
    horseModel?: HorseModel,
    preferSide = 1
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

    // Blend arah jari dengan `fallbackFwd` secara lembut & jaga ujung sepatu tidak mencuat ke langit (`dirY <= 0.26`)
    let theta = clamp(plantarRad, -0.14, 0.56);
    if (this.tmpShinDown.y < -0.12) {
      const testY = Math.cos(theta) * this.tmpKneeAnt.y + Math.sin(theta) * this.tmpShinDown.y;
      if (testY > 0.04) {
        const neededTheta = Math.atan2(this.tmpKneeAnt.y - 0.035, -this.tmpShinDown.y);
        theta = clamp(Math.max(theta, neededTheta), -0.14, 0.56);
      }
    } else if (this.tmpKneeAnt.y > 0.24) {
      // Saat betis terangkat horizontal (mis. front slide melewati pommel), plantarflex alami agar ujung sepatu tidak mencuat ke langit!
      theta = clamp(Math.max(theta, 0.36), -0.14, 0.56);
    }

    const cP = Math.cos(theta);
    const sP = Math.sin(theta);
    this.tmpFootDir
      .copy(this.tmpKneeAnt)
      .multiplyScalar(cP)
      .addScaledVector(this.tmpShinDown, sP)
      .normalize();

    if (this.tmpFootDir.y > 0.26) {
      const horiz = Math.hypot(this.tmpFootDir.x, this.tmpFootDir.z);
      const tgtHoriz = Math.sqrt(1 - 0.26 * 0.26);
      if (horiz > 1e-4) {
        this.tmpFootDir.set((this.tmpFootDir.x / horiz) * tgtHoriz, 0.26, (this.tmpFootDir.z / horiz) * tgtHoriz).normalize();
      }
    }
    // Pastikan sudut ankle selalu anatomis (`>= 60°` terhadap betis naik `-tmpShinDown`)
    const initShinUpDot = -this.tmpShinDown.dot(this.tmpFootDir);
    if (initShinUpDot > 0.48) {
      this.tmpFootDir.addScaledVector(this.tmpShinDown, initShinUpDot - 0.48).normalize();
    }

    out.toe[legIdx].copy(out.ankle[legIdx]).addScaledVector(this.tmpFootDir, DIM.footLen);

    // 1) Anti-Tembus Kuda pada ujung sepatu (`TOE`): dorong arah jari keluar dari permukaan pelana/leher kuda tanpa melipat ankle (<60°) atau mencuat ke langit!
    if (horseModel) {
      this.tmpProbeA.copy(out.toe[legIdx]);
      if (horseModel.pushPointOutsideHorseBody(this.tmpProbeA, 0.032, preferSide)) {
        this.tmpFootDir.subVectors(this.tmpProbeA, out.ankle[legIdx]);
        if (this.tmpFootDir.lengthSq() > 1e-6) {
          this.tmpFootDir.normalize();
          if (this.tmpFootDir.y > 0.28) {
            const hL = Math.hypot(this.tmpFootDir.x, this.tmpFootDir.z);
            const tH = Math.sqrt(1 - 0.28 * 0.28);
            if (hL > 1e-4) {
              this.tmpFootDir.set((this.tmpFootDir.x / hL) * tH, 0.28, (this.tmpFootDir.z / hL) * tH).normalize();
            }
          }
          // Cegah sudut pergelangan kaki terjepit < 60° terhadap tulang kering (`-tmpShinDown` = arah naik ke lutut)
          const shinUpDot = -this.tmpShinDown.dot(this.tmpFootDir);
          if (shinUpDot > 0.48) {
            this.tmpFootDir.addScaledVector(this.tmpShinDown, shinUpDot - 0.48).normalize();
          }
          out.toe[legIdx].copy(out.ankle[legIdx]).addScaledVector(this.tmpFootDir, DIM.footLen);
        }
      }
    }

    // 2) Anti-Tembus Tanah (`GROUND_CLIP` = 0.0mm!): kunci `toe.y >= groundY + 1.8cm` tanpa mengubah panjang sepatu!
    const gY = terrain ? terrain.heightAt(out.toe[legIdx].x, out.toe[legIdx].z, out.groundY) : out.groundY;
    const minToeY = gY + 0.018;
    if (out.toe[legIdx].y < minToeY) {
      const reqDy = clamp((minToeY - out.ankle[legIdx].y) / DIM.footLen, -0.95, 0.95);
      const horizLen = Math.hypot(this.tmpFootDir.x, this.tmpFootDir.z);
      const newHoriz = Math.sqrt(Math.max(0.001, 1 - reqDy * reqDy));
      if (horizLen > 1e-5) {
        const s = newHoriz / horizLen;
        this.tmpFootDir.set(this.tmpFootDir.x * s, reqDy, this.tmpFootDir.z * s).normalize();
      } else {
        this.tmpFootDir.set(fallbackFwd.x * newHoriz, reqDy, fallbackFwd.z * newHoriz).normalize();
      }
      out.toe[legIdx].copy(out.ankle[legIdx]).addScaledVector(this.tmpFootDir, DIM.footLen);
    }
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

    let chosenX = horseLoco.x + cs * preferSide * 0.78 - sn * 0.08;
    let chosenZ = horseLoco.z - sn * preferSide * 0.78 - cs * 0.08;
    let chosenSide: 1 | -1 = preferSide;

    for (const s of order) {
      const sx = horseLoco.x + cs * s * 0.78 - sn * 0.08;
      const sz = horseLoco.z - sn * s * 0.78 - cs * 0.08;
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
    if (centerDist > (moving ? 0.96 : 1.18)) return false;
    const spot = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
    if (moving) {
      const hCs = Math.cos(horseLoco.heading);
      const hSn = Math.sin(horseLoco.heading);
      const runSpotX = horseLoco.x + hCs * spot.side * 0.66 - hSn * 0.04;
      const runSpotZ = horseLoco.z - hSn * spot.side * 0.66 - hCs * 0.04;
      return Math.hypot(humanLoco.x - runSpotX, humanLoco.z - runSpotZ) <= 0.34;
    }
    return spot.distToSpot <= DIRECT_STIRRUP_REACH;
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

  private followHorse(horseLoco: HorseLocomotion) {
    Object.assign(this.frame.root, { x: horseLoco.x, z: horseLoco.z, yaw: horseLoco.heading, vx: horseLoco.vx, vz: horseLoco.vz });
  }

  /** Take up a motion on or off, beside the horse on ground of height `groundY`. */
  private startMotion(clip: SaddleClip, side: 1 | -1, horseLoco: HorseLocomotion, groundY: number) {
    this.motion = new SaddleMotion(clip, side);
    this.followHorse(horseLoco);
    this.frame.root.y = groundY;
  }

  /** On the move the ground goes up and down under the rider. */
  private followGround(dt: number, horseLoco: HorseLocomotion) {
    const { root } = this.frame, p = this.curRiderPose.pelvis;
    root.y += clamp(horseLoco.terrain.heightAt(p.x, p.z, horseLoco.groundY) - root.y, -CLIMB * dt, CLIMB * dt);
  }

  /** Free ground beside the horse, near a point so far out to one side and forward, and how far from that point it is. */
  private groundBeside(horseLoco: HorseLocomotion, terrain: Terrain, side: 1 | -1, out: number, ahead: number) {
    const { groundY } = horseLoco, cs = Math.cos(horseLoco.heading), sn = Math.sin(horseLoco.heading);
    const x = horseLoco.x + cs * side * out + sn * ahead, z = horseLoco.z - sn * side * out + cs * ahead;
    terrain.refY = groundY;
    const c1 = terrain.collideCircle(x, z, 0.3);
    const c2 = terrain.collideElevatedBoxes(c1.x, c1.z, 0.3, groundY, 0.42);
    return { y: terrain.heightAt(c2.x, c2.z, groundY), dx: c2.x - x, dz: c2.z - z };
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
    this.isMovingMount = keepHorseMoving;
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
    // Up from where the feet push off.
    this.startMotion(keepHorseMoving ? VAULT_ON : GET_ON, side, horseLoco, this.groundBeside(horseLoco, horseLoco.terrain, side, 0.73, -0.29).y);
    this.frame.rider = humanLoco;
    this.motion.join(humanActions.prevWorldPose, humanActions.curWorldPose, this.frame, 1 / 120);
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
    this.routeAge = Infinity;
    this.calledOut = false;

    if (totalDist > MOUNT_INTERACT_RADIUS) {
      this.triggerRendezvous90_10(humanLoco, humanActions, horseLoco, terrain);
      this.isFarRendezvous = true;
    } else {
      this.isFarRendezvous = false;
      horseLoco.stopCommand();
      this.walkToStirrup(0, humanLoco, humanActions, horseLoco, terrain);
    }
    return true;
  }

  /** Kuda diam: jalan biasa ke sanggurdi. Akselerasinya urusan `Locomotion`, sama seperti jalan dengan W. */
  private walkToStirrup(
    dt: number, humanLoco: Locomotion, humanActions: ActionMachine, horseLoco: HorseLocomotion, terrain: Terrain,
  ) {
    this.routeAge += dt;
    if (this.routeAge > 0.25) {
      this.routeAge = 0;
      const near = this.getBestStirrupSpot(humanLoco.x, humanLoco.z, horseLoco, terrain);
      const far = this.getBestStirrupSpot(2 * horseLoco.x - near.x, 2 * horseLoco.z - near.z, horseLoco, terrain);
      const ways = [near, far].map(spot => routeAroundHorse(humanLoco, spot, horseLoco, terrain));
      const way = ways[1].length < ways[0].length - 0.5 ? ways[1] : ways[0];
      this.route = way.points;
      if (!way.points.length) {
        // Nobody gets to its side where it stands. Have it come out, once.
        humanLoco.stopCommand();
        if (this.calledOut) {
          this.cancelApproach(horseLoco);
          return;
        }
        this.calledOut = this.isFarRendezvous = true;
        this.triggerRendezvous90_10(humanLoco, humanActions, horseLoco, terrain);
        return;
      }
    }
    while (this.route.length > 1 && Math.hypot(this.route[0].x - humanLoco.x, this.route[0].z - humanLoco.z) < 0.35) this.route.shift();
    const [next] = this.route;
    if (!next) return;
    const dx = next.x - humanLoco.x, dz = next.z - humanLoco.z, d = Math.hypot(dx, dz);
    if (d < 0.06) return;
    const speed = this.route.length > 1 ? 2 : lerp(1.35, 2, clamp((d - 0.32) / 0.9, 0, 1));
    humanLoco.setVelocity((dx / d) * speed, (dz / d) * speed);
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
    terrain: Terrain,
    auditContext?: { source: string; simTimeSec: number }
  ): boolean {
    if (this.state !== 'approaching' && this.state !== 'running_mount') return false;
    if (humanActions.state !== 'grounded') {
      this.cancelApproach(horseLoco);
      return false;
    }

    mountAnomalyLog.inspectMountFrame({
      dt,
      simTimeSec: auditContext?.simTimeSec ?? this.approachTimeout,
      source: `${auditContext?.source ?? 'Playtest'} [${this.state}]`,
      phaseU: -1,
      prevPose: humanActions.prevWorldPose,
      curPose: humanActions.curWorldPose,
      horseLoco,
      horseModel,
      terrain,
    });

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
      const hCs = Math.cos(horseLoco.heading);
      const hSn = Math.sin(horseLoco.heading);
      // Titik tolak Running Vault HARUS rapat di samping pelana (`0.66m`), BUKAN jauh (`0.92m` standing)!
      const runSpotX = horseLoco.x + hCs * spot.side * 0.66 - hSn * 0.04;
      const runSpotZ = horseLoco.z - hSn * spot.side * 0.66 - hCs * 0.04;
      const distToStirrup = Math.hypot(humanLoco.x - runSpotX, humanLoco.z - runSpotZ);

      const yawAlignErr = Math.abs(wrapAngle(moveYaw - horseLoco.heading));
      const closeBoost = smoothstep(2.0, 0.85, distToStirrup) * 0.35;
      const maxReceptiveHorseSpd = Math.max(1.15, Math.min(1.65, this.runningMountHumanSpd - 3.0));
      const desiredHorseSpd = clamp(1.15 + closeBoost, 1.10, maxReceptiveHorseSpd);
      const horseWalkSpd = yawAlignErr > 0.85 ? Math.max(1.10, desiredHorseSpd * 0.82) : desiredHorseSpd;
      horseLoco.setVelocityCommand(Math.sin(moveYaw) * horseWalkSpd, Math.cos(moveYaw) * horseWalkSpd);

      if (horseLoco.speed >= 0.60) {
        this.runningMountWalkTime += dt;
      }

      // Kejar sigap tepat ke samping pelana (`0.66m`) sebelum menolak lompat!
      const leadX = runSpotX + horseLoco.vx * 0.10;
      const leadZ = runSpotZ + horseLoco.vz * 0.10;
      const dxLead = leadX - humanLoco.x;
      const dzLead = leadZ - humanLoco.z;
      const dLead = Math.hypot(dxLead, dzLead);
      const targetRunSpd = clamp(
        Math.max(this.runningMountHumanSpd, horseLoco.speed + 2.1, 4.4),
        4.1,
        4.6
      );
      const curHumanSpd = Math.hypot(humanLoco.vx, humanLoco.vz);
      const runSpd = lerp(curHumanSpd, targetRunSpd, clamp(dt * 9.5, 0, 1));
      if (dLead > 0.08) {
        humanLoco.setVelocity((dxLead / dLead) * runSpd, (dzLead / dLead) * runSpd);
      } else {
        humanLoco.setVelocity(Math.sin(horseLoco.heading) * runSpd, Math.cos(horseLoco.heading) * runSpd);
      }

      // Wajib lari sampai RAPAT & SEJAJAR di samping pelana. Lompatan dimulai saat kedua kaki sedang melayang, supaya
      // bisa menapak dan menolak bersamaan, paling lambat tepat di titik tolak.
      const fwdErr = (humanLoco.x - runSpotX) * hSn + (humanLoco.z - runSpotZ) * hCs;
      const latErr = Math.sqrt(Math.max(0, distToStirrup ** 2 - fwdErr ** 2));
      const airborne = humanLoco.legs.every((leg) => leg.mode !== 'stance');
      const readyMovingMount =
        latErr <= 0.3 &&
        fwdErr <= 0.28 &&
        fwdErr >= (airborne ? -0.45 : -0.04) &&
        ((this.runningMountWalkTime >= 0.10 && horseLoco.speed >= 0.65) || this.approachTimeout >= 1.40);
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
        this.walkToStirrup(dt, humanLoco, humanActions, horseLoco, terrain);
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

    // Pilih variasi animasi turun kuda:
    //  • Bila ada penumpang duduk di kursi belakang (`rearFeedback.rearOccupied`) -> WAJIB pakai `front_slide` agar kaki TIDAK menendang penumpang belakang!
    //  • Saat turun sambil kuda lari/bergerak (`carryMomentum`) -> SELALU pakai `front_slide`!
    //  • Saat kuda diam & belakang kosong -> acak seimbang antara `front_slide` dan `rear_hop`.
    let nextVariantHint: DismountVariant;
    if (this.rearFeedback.rearOccupied) {
      nextVariantHint = 'front_slide';
    } else if (this.forceNextDismountVariant !== null) {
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

    const front = nextVariantHint === 'front_slide';
    const beside = ([1, -1] as const).map(side => ({ side, ...this.groundBeside(horseLoco, terrain, side, ragdollOnTouchdown ? 0.92 : front ? 0.78 : 0.82, front ? 0 : -0.02) }));
    const land = beside.find(at => Math.hypot(at.dx, at.dz) < 0.1) ?? beside[0];

    this.dismountVariant = nextVariantHint;
    this.activeSide = land.side;
    this.dismountMoving = carryMomentum;
    this.dismountRagdollOnLand = ragdollOnTouchdown;
    this.dismountDetached = this.dismountLanded = false;
    this.dismountShift = { x: land.dx, z: land.dz };
    this.dismountYaw = wrapAngle(horseLoco.heading + (front ? land.side * (carryMomentum ? 0.08 : 1.2) : 0));
    this.startMotion(carryMomentum ? RUN_OFF : front ? SLIDE_OFF : STEP_OFF, land.side, horseLoco, land.y);
    this.spurSnapTimer = 0;
    this.spurHeld = false;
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

  /**
   * POSE DUDUK BERKENDARA NATURAL ALA RDR2 (`Mounted` — 100% Mulus C², Duduk Pas di Pelana!):
   *  • Dudukan pinggul (`seat.y + 0.125m`) menempel pas di lekuk kulit pelana (TIDAK melayang di udara!).
   *  • Memacu Kuda (`Shift`): Hentakan tali kendali dua tangan (*Two-Hand Rein Snap* ke leher kuda), jepitan halus
   *    kedua tumit (`bellC2` bebas kejut), anggukan kepala fokus, dan ayunan bahu ritmis mengikuti langkah Gallop!
   *  • Saat Kuda Lompat: Postur *Two-Point Forward Seat* atletis (`+11cm` dari pelana, condong `+38°` sejajar tengkuk,
   *    kedua tangan maju *crest release*) lalu meredam empuk saat kaki depan kuda mendarat!
   */
  computeSeatedPose(
    dt: number,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    camLookYaw: number,
    out: WorldPose
  ) {
    horseModel.getRiderWorldAnchors(this.anchors);
    const seat = this.anchors.seat;
    const info = horseLoco.getRiderActionInfo();

    // Pegas merespons ayunan pelana, tanpa dorongan konstan saat naik/turun bukit.
    const seatHeight = seat.y - horseLoco.groundY;
    if (!this.seatInit) {
      this.prevSeatHeight = seatHeight;
      this.seatInit = true;
    }
    const seatVelY = (seatHeight - this.prevSeatHeight) / Math.max(dt, 1e-4);
    this.prevSeatHeight = seatHeight;

    const springK = 140;
    const dampC = 19.5;
    this.riderBounceVel += (-springK * this.riderBounceY - dampC * this.riderBounceVel - seatVelY * 0.25) * dt;
    this.riderBounceY = clamp(this.riderBounceY + this.riderBounceVel * dt, -0.042, 0.052);

    this.mountedTime += dt;
    this.aimS += (this.aimTarget - this.aimS) * Math.min(1, 7 * dt);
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
    // Koordinasi 2 Penunggang: saat penumpang belakang naik (Buddy Mount) atau turun duluan, pengemudi condong maju memberi ruang!
    const helpB = this.rearFeedback.buddyMountActive ? clamp(this.rearFeedback.buddyHelpBlend, 0, 1) : 0;
    if (helpB > 0.01) {
      targetWorldLeanDeg += helpB * 11.5;
    } else if (this.rearFeedback.rearDismounting) {
      targetWorldLeanDeg += 7.5;
    }
    // `seat.y + 0.125` membuat bagian bawah `pelvisCap` (`-0.15m`) duduk pas di permukaan atas kulit pelana (`1.33m`)!
    let seatLiftY = 0.125 + wCanter * 0.010 + wGallop * 0.016 + sustainedSprint * 0.018;
    let seatFwdOffset = -0.025 + helpB * 0.025;

    // Kemiringan tanah terpisah dari anggukan tiap langkah. Saat menurun
    // pinggul duduk lebih dalam dan bahu kembali mendekati vertikal.
    const grade = clamp(info.slopePitchDeg, -21, 21) * wWalk;
    const downhill = Math.max(0, -grade) / 21;
    targetWorldLeanDeg += grade * (grade > 0 ? 0.52 : lerp(0.48, 1.0, wGallop));
    seatFwdOffset += grade * 0.0006;
    seatLiftY -= downhill * wCanter * 0.016;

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
    // Ikuti bank kuda sampai keluar tikungan. Rotasi bahu ke arah belok
    // juga menyumbang kemiringan lateral saat dada condong ke depan.
    const turnBankDeg = clamp(-horseLoco.turnRate * spd * 0.17, -3, 3);
    const rawRollRad = (horseLoco.curSnap.bodyRollDeg * 0.65 + turnBankDeg) * DEG2RAD;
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
    const lift = seatLiftY + this.riderBounceY + gallopHalfSeatWave;
    // Dudukan bergerak dalam sumbu pelana. Gerakan khusus memiliki lintasan
    // panggul sendiri dalam sumbu dunia (mis. ketika kuda berdiri).
    if (isJumpOrRear) {
      out.pelvis.copy(seat).addScaledVector(this.tmpFwd, seatFwdOffset).setY(seat.y + lift);
    } else {
      out.pelvis.set(0, lift, seatFwdOffset).applyQuaternion(this.anchors.bodyQuat).add(seat);
    }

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

    const gazeBlend = 1 - Math.exp(-7 * dt);
    this.smoothGazeYaw = lerp(this.smoothGazeYaw, clamp(this.gazeYaw, -68, 68) * DEG2RAD, gazeBlend);
    this.smoothGazePitch = lerp(this.smoothGazePitch, -clamp(this.gazePitch, -35, 25) * DEG2RAD, gazeBlend);
    const trailLook = isJumpOrRear ? 0 : -grade * DEG2RAD * 0.38 * (1 - this.aimS);
    const headPitchWorld = 0.06 + trailLook + snapHeadNod + patEnv * 0.18 - info.reinPull * 0.14 + this.smoothGazePitch * (1 - this.aimS);
    const buddyLookOffset =
      helpB > 0.01
        ? this.rearFeedback.buddyMountSide * helpB * 0.72
        : this.rearFeedback.rearDismounting
          ? this.rearFeedback.rearDismountSide * 0.45
          : 0;
    const headYawWorld = wrapAngle(hYaw + ((lookDiff * 0.60 + this.smoothGazeYaw) * (1 - helpB) + turnLook - patEnv * 0.12 + buddyLookOffset) * (1 - this.aimS) - (this.aimForward ? 0.18 : 2.25) * this.aimS);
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

      const fwdBoot = -0.062 - spurHeelPulse * 0.045 + info.reinPull * 0.045 + landingBootBrace;
      const latBoot = side * (0.008 + spurHeelPulse * 0.015);
      const liftBoot = DIM.ankleH + spurHeelPulse * 0.025;
      this.tmpTarget.set(latBoot, liftBoot, fwdBoot).applyQuaternion(this.anchors.bodyQuat).add(st);
      this.tmpPole.set(side * 0.55, 0.1, 0.82).normalize().applyQuaternion(this.anchors.bodyQuat);

      solveTwoBone(out.hip[i], this.tmpTarget, DIM.thigh, DIM.shin, this.tmpPole, out.knee[i], out.ankle[i]);

      // Arahkan telapak melintasi pijakan. Pole lutut yang terbuka untuk
      // mengapit badan kuda tidak menentukan arah ujung sepatu.
      this.tmpFootDir.set(side * 0.16, 0.045 - spurHeelPulse * 0.1, 1).normalize().applyQuaternion(this.anchors.bodyQuat);
      this.tmpShinDown.subVectors(out.ankle[i], out.knee[i]).normalize();
      const cosAnkle = -this.tmpShinDown.dot(this.tmpFootDir);
      if (cosAnkle > 0.5) {
        this.tmpFootDir.addScaledVector(this.tmpShinDown, cosAnkle).normalize()
          .multiplyScalar(Math.sqrt(0.75)).addScaledVector(this.tmpShinDown, -0.5);
      }
      out.toe[i].copy(out.ankle[i]).addScaledVector(this.tmpFootDir, DIM.footLen);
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

    // Membidik ke belakang-kanan dari pelana: tangan kanan lepas kendali, lengan lurus ke arah pengejar
    if (this.aimS > 0.01) {
      // Lengan lurus penuh (bahu → tangan ≈ 97% jangkauan) searah garis bidik
      const reach = (DIM.upperArm + DIM.foreArm) * 0.965;
      const fw = this.aimForward ? 0.94 : -0.83;
      const sd = this.aimForward ? -0.22 : -0.5;
      const up = this.aimForward ? 0.08 : 0.1;
      const n = Math.hypot(fw, sd, up);
      this.tmpProbeA
        .copy(out.shoulder[1])
        .addScaledVector(this.tmpSide, (sd / n) * reach)
        .addScaledVector(this.tmpFwd, (fw / n) * reach);
      this.tmpProbeA.y = out.shoulder[1].y + (up / n) * reach;
      this.tmpHandR.lerp(this.tmpProbeA, this.aimS);
    }

    // Siku menghadap alami ke BAWAH-BELAKANG (`-Y`) — rapat rileks di samping rusuk koboi!
    this.tmpPoleL.copy(this.tmpSide).multiplyScalar(0.48).addScaledVector(this.tmpFwd, -0.52).setY(-0.75).normalize();
    this.tmpPoleR
      .copy(this.tmpSide)
      .multiplyScalar(-0.48)
      .addScaledVector(this.tmpFwd, -0.52)
      .setY(rearRightArmUp > 0.5 ? 0.15 : -0.75)
      .normalize();

    // ── KOORDINASI BUDDY MOUNT RDR2: Pengemudi mengulurkan tangan sisi penumpang ke samping-belakang untuk membantu menarik naik! ──
    this.lastHelpHandActive = false;
    if (helpB > 0.01 && info.specialState === 'none') {
      const hSide = this.rearFeedback.buddyMountSide;
      const helpHandIdx: 0 | 1 = hSide === 1 ? 0 : 1;
      const helpDst = helpHandIdx === 0 ? this.tmpHandL : this.tmpHandR;
      const helpPole = helpHandIdx === 0 ? this.tmpPoleL : this.tmpPoleR;
      // Batasi jangkauan tangan penolong dalam radius anatomis lengan pengemudi agar bahu tidak putus!
      const sh = out.shoulder[helpHandIdx];
      const maxReach = (DIM.upperArm + DIM.foreArm) * 0.94;
      const clampedTgt = this.tmpTarget.copy(this.rearFeedback.buddyHandTarget);
      const toTgt = clampedTgt.clone().sub(sh);
      if (toTgt.length() > maxReach) {
        clampedTgt.copy(sh).addScaledVector(toTgt.normalize(), maxReach);
      }
      helpDst.lerp(clampedTgt, helpB);
      helpPole.copy(this.tmpSide).multiplyScalar(hSide * 0.65).addScaledVector(this.tmpFwd, -0.45).setY(-0.68).normalize();
      this.lastHelpHandActive = true;
      this.lastHelpHandWorld.copy(helpDst);
    }

    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR, horseModel, 1);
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

  /** Pose of the motion on or off at `t` seconds, and the weight it puts on the horse. */
  private moveOnSaddle(t: number, dt: number, humanLoco: Locomotion, horseLoco: HorseLocomotion) {
    this.frame.rider = humanLoco;
    this.motion.pose(t, dt, this.frame, this.seatedPose, this.curRiderPose);
    const { roll, dip } = this.motion.load, facing = this.tmpFwd.set(0, 0, 1).applyQuaternion(this.curRiderPose.torsoQ);
    this.curBodyYaw = Math.atan2(facing.x, facing.z);
    horseLoco.setMountWeightReaction(roll, dip);
  }

  /** The motion off the horse goes with it until hands and feet are off. Then it flies on by itself, no faster. */
  private letGo(t: number, dt: number, horseLoco: HorseLocomotion) {
    const { root } = this.frame, { free = 0, time } = this.motion.clip, { terrain } = horseLoco, p = this.curRiderPose.pelvis;
    if (this.dismountMoving) this.followGround(dt, horseLoco);
    if (t < free) {
      this.followHorse(horseLoco);
      return;
    }
    if (!this.dismountDetached) {
      this.dismountDetached = true;
      this.followHorse(horseLoco);
      if (!this.dismountMoving) root.vx = root.vz = 0;
    }
    if (this.dismountMoving) {
      const drag = Math.exp(-0.42 * dt);
      root.vx *= drag;
      root.vz *= drag;
      const x = p.x + root.vx * dt, z = p.z + root.vz * dt;
      terrain.refY = horseLoco.groundY;
      const c1 = terrain.collideCircle(x, z, 0.32);
      const c2 = terrain.collideElevatedBoxes(c1.x, c1.z, 0.32, horseLoco.groundY, 0.45);
      root.x += root.vx * dt + c2.x - x;
      root.z += root.vz * dt + c2.z - z;
    } else {
      const s = smoothstep(free, time, t) - smoothstep(free, time, t - dt);
      root.x += this.dismountShift.x * s;
      root.z += this.dismountShift.z * s;
    }
  }

  /** Touchdown: into a run or a stop like after a jump, or a tumble if the horse was too fast for legs. */
  private land(dt: number, humanLoco: Locomotion, humanRig: Rig, humanActions: ActionMachine, horseLoco: HorseLocomotion) {
    const p = this.curRiderPose, was = this.prevRiderPose, { vx, vz } = this.frame.root;
    const ground = (x: number, z: number) => horseLoco.terrain.heightAt(x, z, horseLoco.groundY);
    humanLoco.stopCommand();
    if (!this.dismountRagdollOnLand) {
      this.dismountLanded = true;
      const [l, r] = p.ankle, { x, z } = this.dismountMoving ? p.pelvis : { x: (l.x + r.x) / 2, z: (l.z + r.z) / 2 };
      const root = { x, y: ground(x, z), z, yaw: this.dismountYaw, vx, vy: (p.pelvis.y - was.pelvis.y) / dt, vz };
      humanActions.landFrom(was, p, root, dt, this.dismountMoving ? (this.activeSide === 1 ? 1 : 0) : undefined);
      // The rider runs on until the player takes over.
      if (this.dismountMoving) humanLoco.setVelocity(vx, vz);
      return;
    }
    this.state = 'unmounted';
    this.dismountRagdollOnLand = false;
    horseLoco.isMountedOrBusy = false;
    humanLoco.handoffFromExternal({
      x: p.pelvis.x,
      z: p.pelvis.z,
      y: ground(p.pelvis.x, p.pelvis.z),
      vx,
      vz,
      heading: this.curBodyYaw,
      leftAnkle: { x: p.ankle[0].x, z: p.ankle[0].z },
      rightAnkle: { x: p.ankle[1].x, z: p.ankle[1].z },
    });
    humanActions.state = 'grounded';
    copyWorldPose(humanActions.curWorldPose, p);
    copyWorldPose(humanActions.prevWorldPose, p);
    writeWorldPoseToRig(p, humanLoco, humanRig);
    // No push on top of the speed there is already.
    humanActions.applyImpact({ vx: 0, vy: 0, vz: 0, forceRagdoll: true });
  }

  step(
    dt: number,
    humanLoco: Locomotion,
    humanRig: Rig,
    humanActions: ActionMachine,
    horseLoco: HorseLocomotion,
    horseModel: HorseModel,
    camLookYaw: number,
    auditContext?: { source: string; simTimeSec: number }
  ) {
    if (!this.isActive) {
      horseLoco.isMountedOrBusy = false;
      return;
    }

    horseLoco.isMountedOrBusy = true;
    humanRig.face.update(dt);
    copyWorldPose(this.prevRiderPose, this.curRiderPose);

    this.computeSeatedPose(dt, horseLoco, horseModel, camLookYaw, this.seatedPose);
    const runAudit = (stateLabel: string, uVal: number, poseToCheck: WorldPose = this.curRiderPose) => {
      mountAnomalyLog.inspectMountFrame({
        dt,
        simTimeSec: auditContext?.simTimeSec ?? this.timer,
        source: `${auditContext?.source ?? 'Playtest'} [${stateLabel}]`,
        phaseU: uVal,
        prevPose: this.prevRiderPose,
        curPose: poseToCheck,
        horseLoco,
        horseModel,
        terrain: horseLoco.terrain,
      });
    };

    if (this.state === 'mounting') {
      this.timer += dt;
      // Selama Running Mount, jaga kuda tetap berjalan maju mulus sementara penunggang memanjat ke pelana!
      if (this.isMovingMount) {
        horseLoco.setVelocityCommand(this.mountHorseTargetVx, this.mountHorseTargetVz);
      }
      const dur = this.isMovingMount ? RUNNING_MOUNT_DURATION : MOUNT_DURATION;
      const u = clamp(this.timer / dur, 0, 1);
      const mountLabel = this.isMovingMount
        ? `mounting:running_${this.activeSide > 0 ? 'L' : 'R'}`
        : `mounting:stand_${this.activeSide > 0 ? 'L' : 'R'}`;
      this.followHorse(horseLoco);
      if (this.isMovingMount) this.followGround(dt, horseLoco);
      this.moveOnSaddle(this.timer, dt, humanLoco, horseLoco);
      runAudit(mountLabel, u, this.curRiderPose);

      if (u >= 1) {
        const finishedRunning = this.isMovingMount && this.runningMountFinishSpd >= 2.4;
        this.state = 'mounted';
        this.isMovingMount = false;
        this.curBodyYaw = horseLoco.heading;
        copyWorldPose(this.curRiderPose, this.seatedPose);
        runAudit(`${mountLabel}:handoff`, 1, this.curRiderPose);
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
      runAudit('dismount_braking', clamp(this.timer / 3.2, 0, 1), this.curRiderPose);
      if (horseLoco.speed <= 0.26 || this.timer >= 3.2) {
        this.beginImmediateDismount(horseLoco, horseLoco.terrain, false);
      }
    } else if (this.state === 'bail_dismount') {
      this.timer += dt;
      const u = clamp(this.timer / BAIL_DISMOUNT_DURATION, 0, 1);
      this.computeBailDismountPose(u, horseLoco, this.curRiderPose);
      runAudit('bail_dismount', u, this.curRiderPose);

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
      const { clip } = this.motion;
      if (this.dismountLanded) {
        humanActions.step(dt);
        copyWorldPose(this.curRiderPose, humanActions.curWorldPose);
        if (this.timer < dismountDur) return;
        this.state = 'unmounted';
        horseLoco.isMountedOrBusy = false;
        humanLoco.stopCommand();
        return;
      }
      // Whole ticks, so that the last one before the feet touch the ground is as long as the others.
      const touchdown = Math.ceil(clip.time / dt - 1e-6) * dt, t = Math.min(this.timer, touchdown) * (clip.time / touchdown);
      this.letGo(t, dt, horseLoco);
      this.moveOnSaddle(t, dt, humanLoco, horseLoco);
      runAudit(`dismount:${this.dismountVariant}${this.dismountMoving ? '_moving' : ''}`, clamp(this.timer / dismountDur, 0, 1));
      if (this.timer >= touchdown - 1e-9) {
        this.land(dt, humanLoco, humanRig, humanActions, horseLoco);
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
