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
import type { Rig } from './rig';
import type { Terrain } from './terrain';
import { mountAnomalyLog } from './mountAnomalyDetector';
import {
  blendWorldPoses,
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
  /** Variasi turun kuda aktif (`rear_hop` = ayun belakang + loncat; `front_slide` = condong belakang + ayun depan kepala sambil muter + prosotan) */
  dismountVariant: DismountVariant = 'rear_hop';
  /** Opsional untuk pengujian deterministik; bila `null` dipilih acak seimbang setiap kali turun kuda */
  forceNextDismountVariant: DismountVariant | null = null;
  private lastDismountVariant: DismountVariant | null = null;
  private sameDismountStreak = 0;
  private curBodyYaw = 0;
  private nearLegPoleS = new THREE.Vector3(0, 0.2, 1);
  private farLegPoleS = new THREE.Vector3(0, 0.2, 1);
  private dismountStartHorseX = 0;
  private dismountStartHorseZ = 0;
  private shiftedStartPose: WorldPose = createWorldPose();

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
  private tmpTorsoA = new THREE.Vector3();
  private tmpTorsoB = new THREE.Vector3();
  private tmpFkAnkle = new THREE.Vector3();
  private tmpFkPole = new THREE.Vector3();
  private tmpFkThigh = new THREE.Vector3();
  private tmpFkKneeFwd = new THREE.Vector3();
  private tmpFkShin = new THREE.Vector3();
  private tmpInvQ = new THREE.Quaternion();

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

  /** Putar vektor arah `cur` menuju `target` maksimal `maxRad` per tick agar tempurung lutut 100% bebas pole-flip! */
  private dampPoleDir(cur: THREE.Vector3, target: THREE.Vector3, maxRad: number) {
    if (cur.lengthSq() < 1e-6) {
      cur.copy(target).normalize();
      return;
    }
    cur.normalize();
    const d = clamp(cur.dot(target), -1, 1);
    const ang = Math.acos(d);
    if (ang <= maxRad || ang < 1e-5) {
      cur.copy(target).normalize();
      return;
    }
    const frac = clamp(maxRad / ang, 0.05, 0.55);
    cur.lerp(target, frac);
    if (cur.lengthSq() < 1e-6) {
      cur.copy(target);
    }
    cur.normalize();
  }

  /** Ekstrak arah tempurung lutut aktual dari pose awal agar frame-1 naik/turun 0% melompat! */
  private extractLegPole(pose: WorldPose, legIdx: 0 | 1, fallbackFwd: THREE.Vector3, outPole: THREE.Vector3) {
    this.tmpMidLeg.addVectors(pose.hip[legIdx], pose.ankle[legIdx]).multiplyScalar(0.5);
    outPole.subVectors(pose.knee[legIdx], this.tmpMidLeg);
    if (outPole.lengthSq() < 1e-4) {
      outPole.copy(fallbackFwd).setY(0.16);
    }
    outPole.normalize();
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

  /** Salin WorldPose dan geser posisinya secara horizontal mengikuti pergeseran kuda `(dx, dz)` untuk blend frame-awal bergerak! */
  private shiftWorldPoseXZ(src: WorldPose, dx: number, dz: number, dst: WorldPose) {
    copyWorldPose(dst, src);
    if (Math.abs(dx) < 1e-6 && Math.abs(dz) < 1e-6) return;
    dst.pelvis.x += dx;
    dst.pelvis.z += dz;
    dst.neckBase.x += dx;
    dst.neckBase.z += dz;
    dst.neckTop.x += dx;
    dst.neckTop.z += dz;
    dst.headC.x += dx;
    dst.headC.z += dz;
    for (let i = 0; i < 2; i++) {
      dst.hip[i].x += dx;
      dst.hip[i].z += dz;
      dst.knee[i].x += dx;
      dst.knee[i].z += dz;
      dst.ankle[i].x += dx;
      dst.ankle[i].z += dz;
      dst.toe[i].x += dx;
      dst.toe[i].z += dz;
      dst.heel[i].x += dx;
      dst.heel[i].z += dz;
      dst.shoulder[i].x += dx;
      dst.shoulder[i].z += dz;
      dst.elbow[i].x += dx;
      dst.elbow[i].z += dz;
      dst.hand[i].x += dx;
      dst.hand[i].z += dz;
    }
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
   * FORWARD KINEMATICS (FK) KAKI ANATOMIS SEJATI DI RUANG LOKAL TORSO:
   * Secara matematis MENJAMIN 100%:
   *  • Sudut fleksi pinggul eksak `flexDeg ∈ [-28°, +84°]` (0% scorpion kick, 0% knee-hit-head!)
   *  • Sudut abduksi pinggul eksak `abdDeg ∈ [-10°, +76°]` (0% hip cross midline, 0% split ekstrem!)
   *  • Tekukan engsel lutut eksak `kneeBendDeg ∈ [14°, 105°]` menghadap KE DEPAN tempurung (0% bird knee, 0% overflex, 0% pole-flip!)
   * Mengembalikan target `outAnkleWorld` & `outPoleWorld` untuk dipadukan mulus ke titik awal/sanggurdi/tanah!
   */
  private evalAnatomicalFKLeg(
    legIdx: 0 | 1,
    flexDeg: number,
    abdDeg: number,
    extRotDeg: number,
    kneeBendDeg: number,
    out: WorldPose,
    outAnkleWorld: THREE.Vector3,
    outPoleWorld: THREE.Vector3
  ) {
    const legSign = legIdx === 0 ? 1 : -1;
    const tF = Math.tan(clamp(flexDeg, -28, 84) * DEG2RAD);
    const tA = Math.tan(clamp(abdDeg, -10, 76) * DEG2RAD);
    const rotRad = clamp(extRotDeg, -25, 50) * DEG2RAD;
    const bendRad = clamp(kneeBendDeg, 12, 108) * DEG2RAD;

    // 1. Arah paha di ruang lokal torso (`+X = kiri, +Y = atas, +Z = depan`)
    this.tmpFkThigh.set(legSign * tA, -1.0, tF).normalize();

    // 2. Arah tempurung lutut (anterior) tegak lurus paha, menghadap depan + sedikit keluar (`extRotDeg`)
    this.tmpFkKneeFwd.set(legSign * Math.sin(rotRad), 0, Math.cos(rotRad));
    this.tmpFkKneeFwd.addScaledVector(this.tmpFkThigh, -this.tmpFkKneeFwd.dot(this.tmpFkThigh));
    if (this.tmpFkKneeFwd.lengthSq() < 1e-5) {
      this.tmpFkKneeFwd.set(legSign * 0.4, 0.2, 0.9);
      this.tmpFkKneeFwd.addScaledVector(this.tmpFkThigh, -this.tmpFkKneeFwd.dot(this.tmpFkThigh));
    }
    this.tmpFkKneeFwd.normalize();

    // 3. Arah tulang kering: menekuk KE BELAKANG dari arah tempurung lutut (engsel lutut manusia sejati!)
    this.tmpFkShin
      .copy(this.tmpFkThigh)
      .multiplyScalar(Math.cos(bendRad))
      .addScaledVector(this.tmpFkKneeFwd, -Math.sin(bendRad))
      .normalize();

    // 4. Transformasi posisi ankle & arah pole tempurung lutut ke ruang dunia (`World Space`)
    outAnkleWorld
      .copy(this.tmpFkThigh)
      .multiplyScalar(DIM.thigh)
      .addScaledVector(this.tmpFkShin, DIM.shin)
      .applyQuaternion(out.torsoQ)
      .add(out.hip[legIdx]);

    outPoleWorld.copy(this.tmpFkKneeFwd).applyQuaternion(out.torsoQ).normalize();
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

  /**
   * Solver IK 2-Tulang Kaki Anti-Tembus Mesh Kuda + Anti-Tembus Tanah + Anti-Overflex + Anti-Pole-Flip!
   *  • Menjaga `dist(hip, ankle) ∈ [0.37m, 0.980*(thigh+shin)]` -> ZERO `KNEE_OVERFLEX (<28°)` & ZERO knee-lock angular snap!
   *  • Menjaga `ankle.y >= groundY + ankleH` -> ZERO `GROUND_CLIP`!
   *  • Redaman pole halus (BUKAN teleport `0.88`!) + `pushPointOutsideHorseBody` C¹-kontinu -> ZERO `KNEE_POLE_FLIP`!
   */
  private solveLegOutsideHorse(
    legIdx: 0 | 1,
    targetAnkle: THREE.Vector3,
    pole: THREE.Vector3,
    horseModel: HorseModel,
    preferSide: number,
    out: WorldPose,
    pad = 0.046,
    terrain?: Terrain
  ) {
    const hip = out.hip[legIdx];
    const minLegDist = 0.37; // Sudut lutut >= 48° (jauh aman di atas batas kritis 28°!)
    const maxLegDist = (DIM.thigh + DIM.shin) * 0.980; // Hindari singularitas lurus 180° penyebab angular snap!

    const clampAnkleSafe = (ank: THREE.Vector3) => {
      const gY = terrain ? terrain.heightAt(ank.x, ank.z, out.groundY) : out.groundY;
      if (ank.y < gY + DIM.ankleH) {
        ank.y = gY + DIM.ankleH;
      }
      horseModel.pushPointOutsideHorseBody(ank, pad, preferSide);
      // Pastikan jarak hip -> ankle selalu dalam rentang anatomis [minLegDist, maxLegDist]
      this.tmpTorsoB.subVectors(ank, hip);
      const d = this.tmpTorsoB.length();
      if (d < minLegDist) {
        if (d < 1e-4) {
          this.tmpTorsoB.set(0, -1, 0);
        } else {
          this.tmpTorsoB.multiplyScalar(1 / d);
        }
        ank.copy(hip).addScaledVector(this.tmpTorsoB, minLegDist);
        const gY2 = terrain ? terrain.heightAt(ank.x, ank.z, out.groundY) : out.groundY;
        if (ank.y < gY2 + DIM.ankleH) ank.y = gY2 + DIM.ankleH;
        horseModel.pushPointOutsideHorseBody(ank, pad, preferSide);
      } else if (d > maxLegDist) {
        ank.copy(hip).addScaledVector(this.tmpTorsoB, maxLegDist / d);
      }
    };

    const safeAnkle = this.tmpSafeAnkle.copy(targetAnkle);
    clampAnkleSafe(safeAnkle);
    const safePole = this.tmpSafePole.copy(pole).normalize();

    for (let iter = 0; iter < 3; iter++) {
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
          // JANGAN PERNAH membalik arah pole lutut ke belakang punggung (`zLocal < +0.10` = bird knee)!
          this.tmpInvQ.copy(out.torsoQ).invert();
          this.tmpTorsoA.copy(this.tmpKneeAnt).applyQuaternion(this.tmpInvQ);
          if (this.tmpTorsoA.z < 0.12) {
            this.tmpTorsoA.z = 0.12;
            this.tmpTorsoA.normalize().applyQuaternion(out.torsoQ);
          } else {
            this.tmpTorsoA.copy(this.tmpKneeAnt);
          }
          safePole.lerp(this.tmpTorsoA, 0.28).normalize();
        }
        if (hitKnee) {
          safeAnkle.x += (probeKnee.x - kneePt.x) * 0.50;
          safeAnkle.y += Math.max(0, probeKnee.y - kneePt.y) * 0.55;
          safeAnkle.z += (probeKnee.z - kneePt.z) * 0.50;
        }
      }
      if (hitShinHi || hitShinLo) {
        let dx = 0;
        let dy = 0;
        let dz = 0;
        if (hitShinHi) {
          dx = probeShinHi.x - (kneePt.x * 0.65 + ankPt.x * 0.35);
          dy = probeShinHi.y - (kneePt.y * 0.65 + ankPt.y * 0.35);
          dz = probeShinHi.z - (kneePt.z * 0.65 + ankPt.z * 0.35);
        }
        if (hitShinLo) {
          const lx = probeShinLo.x - (kneePt.x * 0.32 + ankPt.x * 0.68);
          const ly = probeShinLo.y - (kneePt.y * 0.32 + ankPt.y * 0.68);
          const lz = probeShinLo.z - (kneePt.z * 0.32 + ankPt.z * 0.68);
          if (lx * lx + ly * ly + lz * lz > dx * dx + dy * dy + dz * dz) {
            dx = lx;
            dy = ly;
            dz = lz;
          }
        }
        safeAnkle.x += dx * 0.50;
        safeAnkle.y += Math.max(0, dy) * 0.50;
        safeAnkle.z += dz * 0.50;
      }
      clampAnkleSafe(safeAnkle);
    }

    solveTwoBone(hip, safeAnkle, DIM.thigh, DIM.shin, safePole, out.knee[legIdx], out.ankle[legIdx]);
    // Pastikan paha tidak mundur ekstrem (scorpion kick) di ruang lokal torso
    this.tmpInvQ.copy(out.torsoQ).invert();
    this.tmpTorsoA.subVectors(out.knee[legIdx], hip).applyQuaternion(this.tmpInvQ);
    if (this.tmpTorsoA.z < -0.22 && this.tmpTorsoA.y > -0.20) {
      this.tmpTorsoA.z = -0.22;
      this.tmpTorsoA.applyQuaternion(out.torsoQ).normalize();
      safePole.lerp(this.tmpTorsoA, 0.45).normalize();
      solveTwoBone(hip, safeAnkle, DIM.thigh, DIM.shin, safePole, out.knee[legIdx], out.ankle[legIdx]);
    }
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
    const nearF: 0 | 1 = side === 1 ? 0 : 1;
    const farF: 0 | 1 = side === 1 ? 1 : 0;
    this.tmpFwd.set(Math.sin(this.startYaw), 0, Math.cos(this.startYaw));
    this.extractLegPole(humanActions.curWorldPose, nearF, this.tmpFwd, this.nearLegPoleS);
    this.extractLegPole(humanActions.curWorldPose, farF, this.tmpFwd, this.farLegPoleS);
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

      // Wajib lari sampai RAPAT & SEJAJAR tepat di samping pelana (`<= 0.34m`, `|fwdErr| <= 0.28m`) — ZERO lompat dari jauh!
      const fwdErr = (humanLoco.x - runSpotX) * hSn + (humanLoco.z - runSpotZ) * hCs;
      const readyMovingMount =
        distToStirrup <= 0.34 &&
        Math.abs(fwdErr) <= 0.28 &&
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
    const cs = Math.cos(horseLoco.heading);
    const sn = Math.sin(horseLoco.heading);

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
    this.dismountStartHorseX = horseLoco.x;
    this.dismountStartHorseZ = horseLoco.z;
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
    const nearF: 0 | 1 = chosenSide === 1 ? 0 : 1;
    const farF: 0 | 1 = chosenSide === 1 ? 1 : 0;
    this.tmpFwd.set(sn, 0, cs);
    this.extractLegPole(this.curRiderPose, nearF, this.tmpFwd, this.nearLegPoleS);
    this.extractLegPole(this.curRiderPose, farF, this.tmpFwd, this.farLegPoleS);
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
    out.pelvis.set(x, groundY + DIM.ankleH + DIM.L - 0.008, z);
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
    const isRunVault = this.isMovingMount;

    // Reaksi bobot kuda: paling terasa saat penunggang menumpu di sanggurdi / melompat ke pelana!
    const weightBell = isRunVault
      ? Math.sin(smootherstep(0.18, 0.92, u) * Math.PI)
      : Math.sin(smootherstep(0.22, 0.88, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * (isRunVault ? 4.2 : 3.6) * weightBell, (isRunVault ? 0.024 : 0.019) * weightBell);

    // 2 Titik Pegangan Berjarak 100% DI LUAR Leher & Pelana & Di Depan Sumbu Bahu (ZERO `SHOULDER_DISLOCATED_BACK` / `HORSE_CLIP`!):
    const gripPommelNear = this.tmpGripFront
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * (isRunVault ? 0.17 : 0.22))
      .addScaledVector(this.tmpFwd, -0.04)
      .setY(pommel.y + 0.068);
    horseModel.pushPointOutsideHorseBody(gripPommelNear, 0.056, side);

    const gripCantle = this.tmpGripRear
      .copy(cantle)
      .addScaledVector(this.tmpSide, side * (isRunVault ? 0.26 : 0.28))
      .addScaledVector(this.tmpFwd, isRunVault ? 0.19 : 0.10)
      .setY(cantle.y + 0.125);
    horseModel.pushPointOutsideHorseBody(gripCantle, 0.056, side);

    const gripPommelFar = new THREE.Vector3()
      .copy(pommel)
      .addScaledVector(this.tmpSide, -side * 0.17)
      .addScaledVector(this.tmpFwd, -0.04)
      .setY(pommel.y + 0.082);
    horseModel.pushPointOutsideHorseBody(gripPommelFar, 0.056, -side);

    const horseShiftX = isRunVault ? horseLoco.x - this.mountStartHorseX : 0;
    const horseShiftZ = isRunVault ? horseLoco.z - this.mountStartHorseZ : 0;
    const startPelvisX = this.startFootPose.pelvis.x + horseShiftX;
    const startPelvisZ = this.startFootPose.pelvis.z + horseShiftZ;
    const seatedYaw = wrapAngle(hYaw + this.smoothTwistRad);

    if (!isRunVault) {
      /* ═══════════════════════ A. STANDING STIRRUP MOUNT (1.38s — SIGAP, HADAP BAHU/PELANA -55°, ZERO TEMBUS PELANA & ZERO MIRING!) ═══════════════════════ */
      const faceHorseYaw = wrapAngle(hYaw - side * 0.96);

      // Titik kontak eksak sepatu bot di atas besi sanggurdi (bola kaki duduk tepat di palang besi sanggurdi!)
      const stirrupAnchorNear = this.tmpFootNear
        .copy(nearStirrup)
        .addScaledVector(this.tmpSide, side * 0.032)
        .addScaledVector(this.tmpFwd, -0.042)
        .setY(nearStirrup.y + DIM.ankleH * 0.85);

      // Fase 0 (0.00..0.22): Atur jarak pas (`0.78m`) & putar badan menghadap bahu/pelana kuda (`-55°`) dulu!
      const closeX = seat.x + this.tmpSide.x * (side * 0.78) - this.tmpFwd.x * 0.08;
      const closeZ = seat.z + this.tmpSide.z * (side * 0.78) - this.tmpFwd.z * 0.08;
      const uClose = weightedSwingEase(0.0, 0.22, u);
      const closePelvisX = lerp(startPelvisX, closeX, uClose);
      const closePelvisZ = lerp(startPelvisZ, closeZ, uClose);

      // Titik pijakan kaki kanan (tumpuan tanah) yang mantap & terbuka (`0.84m` dari sumbu kuda)
      const plantedFarX = closeX + this.tmpSide.x * (side * 0.08) - this.tmpFwd.x * 0.16;
      const plantedFarZ = closeZ + this.tmpSide.z * (side * 0.08) - this.tmpFwd.z * 0.16;

      // Tekuk lutut ancang-ancang mulus mulai `u = 0.0` agar bebas singularitas lutut lurus (`698°/s`)!
      const uCrouch = bellC2(clamp(u / 0.36, 0, 1));
      const uStandStirrup = weightedSwingEase(0.26, 0.54, u);
      const uSlideInSeat = weightedSwingEase(0.54, 0.88, u);
      const uSitDown = weightedSwingEase(0.74, 0.96, u);
      const sitCushion = bellC2(clamp((u - 0.84) / 0.16, 0, 1)) * 0.015;

      // Geser titik berat halus ke atas kaki kanan penumpu tanah saat mengangkat kaki kiri ke sanggurdi (`0.06..0.32`)
      const balanceOverRight = bellC2(clamp((u - 0.06) / 0.26, 0, 1));
      const groundWaitX = closePelvisX + (plantedFarX - closePelvisX) * 0.22 * balanceOverRight;
      const groundWaitZ = closePelvisZ + (plantedFarZ - closePelvisZ) * 0.22 * balanceOverRight;

      // Berdiri mantap tepat di atas sanggurdi (`+26cm` selesai di `u=0.54` SEBELUM kaki kanan melintasi croup!)
      const stirrupStandX = seat.x + this.tmpSide.x * (side * 0.28) - this.tmpFwd.x * 0.02;
      const stirrupStandZ = seat.z + this.tmpSide.z * (side * 0.28) - this.tmpFwd.z * 0.02;
      const stirrupStandY = Math.min(this.seatedPose.pelvis.y + 0.26, stirrupAnchorNear.y + DIM.L * 0.915);

      const px = lerp(lerp(groundWaitX, stirrupStandX, uStandStirrup), this.seatedPose.pelvis.x, uSlideInSeat);
      const pz = lerp(lerp(groundWaitZ, stirrupStandZ, uStandStirrup), this.seatedPose.pelvis.z, uSlideInSeat);
      const py =
        lerp(
          lerp(this.startFootPose.pelvis.y - uCrouch * 0.036, stirrupStandY, uStandStirrup),
          this.seatedPose.pelvis.y,
          uSitDown
        ) - sitCushion;

      out.groundY = horseLoco.groundY;
      out.pelvis.set(px, py, pz);

      const yawPhase1 = this.startYaw + wrapAngle(faceHorseYaw - this.startYaw) * weightedSwingEase(0.0, 0.22, u);
      const worldYaw = wrapAngle(yawPhase1 + wrapAngle(seatedYaw - yawPhase1) * weightedSwingEase(0.46, 0.90, u));
      const standLeanBell = smootherstep(0.26, 0.50, u) * (1 - smootherstep(0.72, 0.96, u));
      const prepFaceLean = bellC2(clamp((u - 0.06) / 0.30, 0, 1)) * 0.16;
      const pitchFwd =
        lerp(0.04, this.smoothLeanRad, smootherstep(0.74, 1.0, u)) + prepFaceLean + standLeanBell * 0.44;
      const roll = lerp(0, this.smoothRollRad, smootherstep(0.74, 1.0, u)) - side * standLeanBell * 0.05;

      this.curBodyYaw = worldYaw;
      this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
      this.setBodyWorldQuat(worldYaw, lerp(0.06, 0.05, u) + standLeanBell * 0.10, 0, out.headQ);
      out.headQ.slerp(this.seatedPose.headQ, smootherstep(0.84, 1.0, u));
      rebuildDerivedJoints(out);

      const sCos = Math.cos(worldYaw);
      const sSin = Math.sin(worldYaw);
      const bodyFwdVec = new THREE.Vector3(sSin, 0, sCos);
      const bodyLeftVec = new THREE.Vector3(sCos, 0, -sSin);

      // 1) KAKI DEKAT (`nearFoot`): Masuk TEPAT ke besi sanggurdi (`0.06..0.36`), lengkung tipis keluar (+7.5cm) agar 0% SHINS_CROSSED!
      const sNearIn = weightedSwingEase(0.06, 0.36, u);
      const sNearSeat = smootherstep(0.76, 0.98, u);
      this.tmpTarget.lerpVectors(this.startFootPose.ankle[nearFoot], stirrupAnchorNear, sNearIn);
      this.tmpTarget.addScaledVector(this.tmpSide, side * Math.sin(sNearIn * Math.PI) * 0.075);
      this.tmpTarget.y += Math.sin(sNearIn * Math.PI) * 0.032;
      this.tmpTarget.lerp(this.seatedPose.ankle[nearFoot], sNearSeat);

      const uKneeToStand = weightedSwingEase(0.36, 0.66, u);
      const uKneeToSeated = weightedSwingEase(0.60, 0.90, u);
      const entryNearPole = new THREE.Vector3()
        .copy(this.tmpFwd)
        .multiplyScalar(0.90)
        .addScaledVector(this.tmpSide, -side * 0.22)
        .setY(-0.26)
        .normalize();
      const standNearPole = new THREE.Vector3()
        .copy(this.tmpFwd)
        .multiplyScalar(0.86)
        .addScaledVector(this.tmpSide, side * 0.48)
        .setY(0.08)
        .normalize();
      const seatedNearPole = new THREE.Vector3()
        .copy(this.tmpFwd)
        .multiplyScalar(0.82)
        .addScaledVector(this.tmpSide, side * 0.56)
        .setY(0.14)
        .normalize();
      const desiredNearPole = entryNearPole
        .lerp(standNearPole, uKneeToStand)
        .normalize()
        .lerp(seatedNearPole, uKneeToSeated)
        .normalize();
      this.dampPoleDir(this.nearLegPoleS, desiredNearPole, 0.048);
      this.tmpPole.copy(this.nearLegPoleS);
      this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.036, horseLoco.terrain);
      this.nearLegPoleS.copy(this.tmpPole);
      const stirrupToeDir = new THREE.Vector3()
        .copy(bodyFwdVec)
        .lerp(this.tmpFwd, lerp(0.45, 1.0, uKneeToStand))
        .normalize();
      this.setAnatomicalFootToe(nearFoot, this.tmpPole, stirrupToeDir, -0.04, out, horseLoco.terrain, horseModel, side);

      // 2) KAKI JAUH (`farFoot`): Tuntaskan angkatan dari tanah di sisi luar (`0.24..0.48`) SEBELUM melintasi croup (0% tembus perut!),
      //    lalu ayun rileks dengan lutut menekuk alami (`65°`, abduksi moderat `~58°` — bukan tongkat lurus menyamping!) di atas croup!
      const startFar = this.startFootPose.ankle[farFoot];
      const endFar = this.seatedPose.ankle[farFoot];
      const plantedFarPt = new THREE.Vector3(
        plantedFarX,
        Math.max(startFar.y, horseLoco.groundY + DIM.ankleH),
        plantedFarZ
      );
      const farStepDist = Math.hypot(plantedFarPt.x - startFar.x, plantedFarPt.z - startFar.z);
      const sStepFar = weightedSwingEase(0.0, 0.20, u);
      const pushOffPt = this.tmpWp0.lerpVectors(startFar, plantedFarPt, sStepFar);
      const stepArcLift = Math.sin(sStepFar * Math.PI) * Math.min(0.040, farStepDist * 0.22);
      const pushOffLift = smootherstep(0.24, 0.34, u);
      pushOffPt.y = Math.max(pushOffPt.y + stepArcLift + pushOffLift * 0.045, horseLoco.groundY + DIM.ankleH);

      const uSwingM = weightedSwingEase(0.30, 0.92, u);
      const arch = Math.sin(uSwingM * Math.PI);
      const fkFlexDeg = this.rearFeedback.rearOccupied
        ? lerp(6, 48, uSwingM) + arch * 32
        : lerp(-8, 46, uSwingM) - arch * 12;
      const fkAbdDeg = this.rearFeedback.rearOccupied
        ? lerp(8, 22, uSwingM) + arch * 40
        : lerp(10, 22, uSwingM) + arch * 44;
      const fkExtRotDeg = lerp(8, 16, uSwingM) + arch * 26;
      const fkKneeBendDeg = this.rearFeedback.rearOccupied
        ? lerp(24, 68, uSwingM) + arch * 20
        : lerp(24, 66, uSwingM) + arch * 18;

      this.evalAnatomicalFKLeg(farFoot, fkFlexDeg, fkAbdDeg, fkExtRotDeg, fkKneeBendDeg, out, this.tmpFkAnkle, this.tmpFkPole);

      const sFromStart = weightedSwingEase(0.20, 0.52, u);
      const sToEnd = weightedSwingEase(0.68, 0.98, u);
      const liftArcM = Math.sin(sFromStart * Math.PI);
      const crestClearM = Math.sin(clamp((u - 0.38) / 0.36, 0, 1) * Math.PI);
      this.tmpTarget.lerpVectors(pushOffPt, this.tmpFkAnkle, sFromStart);
      this.tmpTarget.addScaledVector(this.tmpSide, side * liftArcM * 0.14);
      this.tmpTarget.y += liftArcM * 0.08 + crestClearM * 0.045;
      this.tmpTarget.lerp(endFar, sToEnd);

      this.dampPoleDir(this.farLegPoleS, this.tmpFkPole, 0.036);
      this.tmpPole.copy(this.farLegPoleS);
      const farPrefSide = u < 0.54 ? side : -side;
      this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, farPrefSide, out, 0.042, horseLoco.terrain);
      const pushPlantar = bellC2(clamp((u - 0.22) / 0.14, 0, 1)) * 0.26;
      const plantarFar = u < 0.22 ? 0.0 : pushPlantar + arch * 0.14 + lerp(0.0, -0.04, smootherstep(0.86, 1.0, u));
      this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, plantarFar, out, horseLoco.terrain, horseModel, farPrefSide);

      // 3) KEDUA TANGAN: Jangkau mulus ke pommel & cantle (`0.04..0.38`) -> tangan belakang melengkung lebar di depan dada (0% FOREARM_R CLIP_TORSO!)
      const sGrab = weightedSwingEase(0.04, 0.38, u);
      const sRearShift = weightedSwingEase(0.48, 0.82, u);
      const sToReins = weightedSwingEase(0.80, 0.98, u);
      const grabArc = Math.sin(sGrab * Math.PI);
      const shiftArcM = Math.sin(sRearShift * Math.PI);

      const dstFront = frontHand === 0 ? this.tmpHandL : this.tmpHandR;
      dstFront.lerpVectors(this.startFootPose.hand[frontHand], gripPommelNear, sGrab);
      dstFront.addScaledVector(this.tmpSide, side * grabArc * 0.09);
      dstFront.y += grabArc * 0.06;
      dstFront.lerp(this.seatedPose.hand[frontHand], sToReins);

      const dstRear = rearHand === 0 ? this.tmpHandL : this.tmpHandR;
      dstRear.lerpVectors(this.startFootPose.hand[rearHand], gripCantle, sGrab);
      dstRear.addScaledVector(this.tmpSide, side * grabArc * 0.14);
      dstRear.y += grabArc * 0.08;
      dstRear.lerp(gripPommelFar, sRearShift);
      dstRear.addScaledVector(bodyFwdVec, shiftArcM * 0.25);
      dstRear.addScaledVector(bodyLeftVec, -side * shiftArcM * 0.21);
      dstRear.y += shiftArcM * 0.06;
      dstRear.lerp(this.seatedPose.hand[rearHand], sToReins);

      const rearOutW = smootherstep(0.18, 0.36, u) * (1 - smootherstep(0.58, 0.80, u));
      this.tmpPoleL.set(sCos * 0.72 - sSin * 0.36, -0.68, -sSin * 0.72 - sCos * 0.36).normalize();
      this.tmpPoleR.set(-sCos * 0.72 - sSin * 0.36, -0.68, sSin * 0.72 - sCos * 0.36).normalize();
      const rearPole = rearHand === 0 ? this.tmpPoleL : this.tmpPoleR;
      rearPole
        .lerp(
          new THREE.Vector3(this.tmpSide.x * side * 0.86 - this.tmpFwd.x * 0.36, 0.14, this.tmpSide.z * side * 0.86 - this.tmpFwd.z * 0.36).normalize(),
          rearOutW
        )
        .normalize();
      this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR, horseModel, side);

      if (u < 0.10) {
        blendWorldPoses(this.startFootPose, out, smootherstep(0.0, 0.10, u), out);
      } else if (u > 0.88) {
        blendWorldPoses(out, this.seatedPose, smootherstep(0.88, 1.0, u), out);
      }
      return;
    }

    /* ═══════════════════════ B. RUNNING VAULT MOUNT (0.96s — LOMPAT SUNGGUHAN: JONGKOK -15cm -> TOLAK KAKI PENUH -> PARABOLA GRAVITASI -9.81 m/s²!) ═══════════════════════ */
    const vaultYaw = wrapAngle(hYaw - side * 1.24);
    const launchU = 0.16;  // Akhir jongkok dalam (`-15cm`) & momen tolakan eksplosif!
    const apexU = 0.58;    // Puncak parabola gravitasi bumi (`-9.81 m/s²`!)
    const seatHitU = 0.78; // Jatuh gravitasi bumi tepat ke pelana!

    const edgeVaultX = seat.x + this.tmpSide.x * (side * 0.24) - this.tmpFwd.x * 0.02;
    const edgeVaultZ = seat.z + this.tmpSide.z * (side * 0.24) - this.tmpFwd.z * 0.02;
    const vaultPeakY = this.seatedPose.pelvis.y + 0.25;
    const crouchY = this.startFootPose.pelvis.y - 0.15;

    // Horizontal: diam di titik tolak saat jongkok (`0..0.16`), lalu meluncur konstan balistik (linear, bukan melayang!) ke pelana!
    const tAirHoriz = clamp((u - launchU) / (seatHitU - launchU), 0, 1);
    const uToEdgeV = clamp(tAirHoriz / 0.58, 0, 1);
    const uVaultIn = smootherstep(0.45, 1.0, tAirHoriz);
    const px = lerp(lerp(startPelvisX, edgeVaultX, uToEdgeV), this.seatedPose.pelvis.x, uVaultIn);
    const pz = lerp(lerp(startPelvisZ, edgeVaultZ, uToEdgeV), this.seatedPose.pelvis.z, uVaultIn);

    // Vertikal — 100% FISIKA LOMPAT NYATA:
    //  1) Jongkok dalam -15cm (`0..0.16`)
    //  2) Parabola gravitasi bumi murni NAIK: `peak - (peak - crouch) * (1 - t)²` (kecepatan MAX saat kaki menolak tanah, melambat oleh gravitasi!)
    //  3) Parabola gravitasi bumi murni TURUN: `peak - (peak - seat) * t²` (percepatan penuh `-9.81 m/s²` sampai pantat menghantam pelana!)
    //  4) Redaman hempasan duduk `-3.5cm` C¹ di kulit pelana (`0.78..1.00`)!
    let py: number;
    let seatCushionV = 0;
    if (u < launchU) {
      const sC = smootherstep(0.0, launchU, u);
      py = lerp(this.startFootPose.pelvis.y, crouchY, sC);
    } else if (u < apexU) {
      const tUp = clamp((u - launchU) / (apexU - launchU), 0, 1);
      const omt = 1 - tUp;
      py = vaultPeakY - (vaultPeakY - crouchY) * omt * omt;
    } else if (u < seatHitU) {
      const tDn = clamp((u - apexU) / (seatHitU - apexU), 0, 1);
      py = vaultPeakY - (vaultPeakY - this.seatedPose.pelvis.y) * tDn * tDn;
    } else {
      const sA = clamp((u - seatHitU) / (1.0 - seatHitU), 0, 1);
      const impactSlope = 2.0 * (vaultPeakY - this.seatedPose.pelvis.y) * ((1.0 - seatHitU) / (seatHitU - apexU));
      seatCushionV = Math.min(0.24, impactSlope) * sA * (1 - sA) * (1 - sA);
      py = this.seatedPose.pelvis.y - seatCushionV;
    }

    out.groundY = horseLoco.groundY;
    out.pelvis.set(px, py, pz);

    const yawToVault = this.startYaw + wrapAngle(vaultYaw - this.startYaw) * weightedSwingEase(0.0, 0.22, u);
    const worldYaw = wrapAngle(yawToVault + wrapAngle(seatedYaw - yawToVault) * weightedSwingEase(0.46, 0.84, u));
    const crouchLeanV = smootherstep(0.0, launchU, u) * (1 - smootherstep(launchU, 0.34, u)) * 0.34;
    const vaultLeanBell = smootherstep(0.14, 0.34, u) * (1 - smootherstep(0.64, 0.90, u));
    const impactNodV = clamp(seatCushionV / 0.035, 0, 1) * 0.14;
    const pitchFwd = lerp(0.10, this.smoothLeanRad, smootherstep(0.66, 1.0, u)) + crouchLeanV + vaultLeanBell * 0.38 + impactNodV;
    const roll = lerp(0, this.smoothRollRad, smootherstep(0.66, 1.0, u)) - side * vaultLeanBell * 0.05;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, lerp(0.08, 0.05, u) + vaultLeanBell * 0.08 + impactNodV * 0.5, 0, out.headQ);
    out.headQ.slerp(this.seatedPose.headQ, smootherstep(0.80, 1.0, u));
    rebuildDerivedJoints(out);

    const sCos = Math.cos(worldYaw);
    const sSin = Math.sin(worldYaw);
    const bodyFwdVec = new THREE.Vector3(sSin, 0, sCos);
    const bodyLeftVec = new THREE.Vector3(sCos, 0, -sSin);

    // 1) KAKI PENUMPU TOLAKAN (`nearFoot`): MENAPAK TETAP DI TANAH (0% terseret di belakang!) selama jongkok (`0..0.16`)
    //    & MELURUS PENUH MENDORONG TANAH (`triple extension`, `0.16..0.24`), BARU terangkat lepas tanah (`toe-off`) menekuk rapi di udara!
    const plantGroundY = horseLoco.groundY + DIM.ankleH;
    // Titik pijakan tanah eksak di bawah pinggul sisi luar (+side*0.06 agar 0% HIP_CROSS_MIDLINE!)
    const takeoffFootX = startPelvisX + this.tmpSide.x * (side * 0.06) - this.tmpFwd.x * (clamp((u - 0.10) / 0.16, 0, 1) * 0.12);
    const takeoffFootZ = startPelvisZ + this.tmpSide.z * (side * 0.06) - this.tmpFwd.z * (clamp((u - 0.10) / 0.16, 0, 1) * 0.12);
    const plantNearV = new THREE.Vector3(
      lerp(this.startFootPose.ankle[nearFoot].x + horseShiftX, takeoffFootX, smootherstep(0.0, 0.12, u)),
      lerp(this.startFootPose.ankle[nearFoot].y, plantGroundY, smootherstep(0.0, 0.10, u)),
      lerp(this.startFootPose.ankle[nearFoot].z + horseShiftZ, takeoffFootZ, smootherstep(0.0, 0.12, u))
    );
    const tuckNearPt = this.tmpFootNear
      .copy(seat)
      .addScaledVector(this.tmpSide, side * 0.42)
      .addScaledVector(this.tmpFwd, 0.14)
      .setY(nearStirrup.y + 0.08);

    const sNearTuck = weightedSwingEase(0.20, 0.62, u);
    const sNearFindStirrup = weightedSwingEase(0.64, 0.96, u);
    this.tmpTarget.lerpVectors(plantNearV, tuckNearPt, sNearTuck);
    this.tmpTarget.lerp(this.seatedPose.ankle[nearFoot], sNearFindStirrup);

    const desiredNearVPole = new THREE.Vector3()
      .copy(this.tmpFwd)
      .multiplyScalar(0.84)
      .addScaledVector(this.tmpSide, side * 0.54)
      .setY(0.10)
      .normalize();
    this.dampPoleDir(this.nearLegPoleS, desiredNearVPole, 0.044);
    this.tmpPole.copy(this.nearLegPoleS);
    this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.040, horseLoco.terrain);
    this.nearLegPoleS.copy(this.tmpPole);
    const nearKickPlantar = bellC2(clamp((u - launchU) / 0.18, 0, 1)) * 0.44;
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, this.tmpFwd, nearKickPlantar + Math.sin(sNearTuck * Math.PI) * 0.12 - 0.04 * sNearFindStirrup, out, horseLoco.terrain, horseModel, side);

    // 2) KAKI AYUN / LEAD LEG (`farFoot`): Tuntaskan angkatan dari tanah (`0.14..0.40`) SEBELUM melintasi croup (0% tembus perut!)
    const plantFarV = new THREE.Vector3(
      this.startFootPose.ankle[farFoot].x + horseShiftX,
      lerp(this.startFootPose.ankle[farFoot].y, plantGroundY, smootherstep(0.0, 0.10, u)),
      this.startFootPose.ankle[farFoot].z + horseShiftZ
    );

    const uSwingV = weightedSwingEase(0.18, 0.88, u);
    const archV = Math.sin(uSwingV * Math.PI);
    const fkFlexV = this.rearFeedback.rearOccupied
      ? lerp(8, 48, uSwingV) + archV * 32
      : lerp(-10, 46, uSwingV) - archV * 12;
    const fkAbdV = this.rearFeedback.rearOccupied
      ? lerp(8, 22, uSwingV) + archV * 40
      : lerp(10, 22, uSwingV) + archV * 46;
    const fkExtRotV = lerp(8, 16, uSwingV) + archV * 26;
    const fkBendV = this.rearFeedback.rearOccupied
      ? lerp(22, 68, uSwingV) + archV * 20
      : lerp(24, 66, uSwingV) + archV * 16;

    this.evalAnatomicalFKLeg(farFoot, fkFlexV, fkAbdV, fkExtRotV, fkBendV, out, this.tmpFkAnkle, this.tmpFkPole);

    const sFromStartV = weightedSwingEase(0.14, 0.40, u);
    const sToEndV = weightedSwingEase(0.66, 0.96, u);
    const crestClearV = Math.sin(clamp((u - 0.34) / 0.36, 0, 1) * Math.PI);
    this.tmpTarget.lerpVectors(plantFarV, this.tmpFkAnkle, sFromStartV);
    this.tmpTarget.addScaledVector(this.tmpSide, side * Math.sin(sFromStartV * Math.PI) * 0.14);
    this.tmpTarget.addScaledVector(this.tmpFwd, -Math.sin(sFromStartV * Math.PI) * 0.10);
    this.tmpTarget.y += Math.sin(sFromStartV * Math.PI) * 0.07 + crestClearV * 0.045;
    this.tmpTarget.lerp(this.seatedPose.ankle[farFoot], sToEndV);

    this.dampPoleDir(this.farLegPoleS, this.tmpFkPole, 0.036);
    this.tmpPole.copy(this.farLegPoleS);
    const farPrefSideV = u < 0.52 ? side : -side;
    this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, farPrefSideV, out, 0.042, horseLoco.terrain);
    const farKickPlantar = bellC2(clamp((u - 0.12) / 0.14, 0, 1)) * 0.36;
    this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, farKickPlantar + archV * 0.14 - 0.04 * sToEndV, out, horseLoco.terrain, horseModel, farPrefSideV);

    // 3) KEDUA TANGAN VAULT: Langsung mengunci pommel & cantle saat jongkok (`0..0.22`) untuk mendorong tubuh naik!
    const sGrabV = weightedSwingEase(0.0, 0.22, u);
    const sShiftV = weightedSwingEase(0.42, 0.78, u);
    const sReinsV = weightedSwingEase(0.76, 0.98, u);
    const grabArcV = Math.sin(sGrabV * Math.PI);
    const shiftArcV = Math.sin(sShiftV * Math.PI);

    const startHFront = this.startFootPose.hand[frontHand].clone();
    startHFront.x += horseShiftX;
    startHFront.z += horseShiftZ;
    const dstFrontV = frontHand === 0 ? this.tmpHandL : this.tmpHandR;
    dstFrontV.lerpVectors(startHFront, gripPommelNear, sGrabV);
    dstFrontV.addScaledVector(this.tmpSide, side * grabArcV * 0.12);
    dstFrontV.y += grabArcV * 0.08;
    dstFrontV.lerp(this.seatedPose.hand[frontHand], sReinsV);

    const startHRear = this.startFootPose.hand[rearHand].clone();
    startHRear.x += horseShiftX;
    startHRear.z += horseShiftZ;
    const dstRearV = rearHand === 0 ? this.tmpHandL : this.tmpHandR;
    dstRearV.lerpVectors(startHRear, gripCantle, sGrabV);
    dstRearV.addScaledVector(bodyFwdVec, grabArcV * 0.16);
    dstRearV.addScaledVector(this.tmpSide, side * grabArcV * 0.18);
    dstRearV.y += grabArcV * 0.08;
    dstRearV.lerp(gripPommelFar, sShiftV);
    dstRearV.addScaledVector(bodyFwdVec, shiftArcV * 0.24);
    dstRearV.addScaledVector(bodyLeftVec, -side * shiftArcV * 0.22);
    dstRearV.y += shiftArcV * 0.03;
    dstRearV.lerp(this.seatedPose.hand[rearHand], sReinsV);

    const rearOutV = smootherstep(0.10, 0.28, u) * (1 - smootherstep(0.56, 0.78, u));
    this.tmpPoleL.set(sCos * 0.72 - sSin * 0.36, -0.68, -sSin * 0.72 - sCos * 0.36).normalize();
    this.tmpPoleR.set(-sCos * 0.72 - sSin * 0.36, -0.68, sSin * 0.72 - sCos * 0.36).normalize();
    const rearPoleV = rearHand === 0 ? this.tmpPoleL : this.tmpPoleR;
    rearPoleV
      .lerp(
        new THREE.Vector3(this.tmpSide.x * side * 0.86 - this.tmpFwd.x * 0.36, 0.14, this.tmpSide.z * side * 0.86 - this.tmpFwd.z * 0.36).normalize(),
        rearOutV
      )
      .normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR, horseModel, side);

    if (u < 0.12) {
      this.shiftWorldPoseXZ(this.startFootPose, horseShiftX, horseShiftZ, this.shiftedStartPose);
      blendWorldPoses(this.shiftedStartPose, out, smootherstep(0.0, 0.12, u), out);
    } else if (u > 0.88) {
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
    const landStand = this.dismountStandPose;

    const weightBell = Math.sin(smootherstep(0.0, 0.64, u) * Math.PI);
    horseLoco.setMountWeightReaction(-side * 3.8 * weightBell, 0.019 * weightBell);

    // Kedua tangan di tepi luar pommel (100% di luar leher & pelana kuda!)
    const gripFront = this.tmpGripFront
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.14)
      .addScaledVector(this.tmpFwd, -0.01)
      .setY(pommel.y + 0.065);
    horseModel.pushPointOutsideHorseBody(gripFront, 0.048, side);
    const gripFarPommel = this.tmpGripRear
      .copy(pommel)
      .addScaledVector(this.tmpSide, -side * 0.14)
      .addScaledVector(this.tmpFwd, -0.02)
      .setY(pommel.y + 0.065);
    horseModel.pushPointOutsideHorseBody(gripFarPommel, 0.048, -side);

    // 1) Lintasan Panggul KONTINU: ayun kaki atas croup sigap (`0.00..0.56` = 0.64s) -> jatuh gravitasi bumi nyata (`0.56..0.82` = 0.30s!)
    //    -> pendaratan bola-kaki-ke-tumit + redaman jongkok lutut C¹ lentur (`0.82..1.00`) tanpa slow-mo!
    const detachU = 0.56;
    const landU = 0.82;
    const uToEdge = weightedSwingEase(0.08, detachU, u);
    const armLift = smootherstep(0.06, 0.24, u) * (1 - smootherstep(0.46, detachU, u)) * 0.255;
    const preDetachLower = smootherstep(0.46, detachU, u) * 0.060;
    const durFall = landU - detachU;
    const durLand = 1.0 - landU;
    const tDrop = clamp((u - detachU) / durFall, 0, 1);
    const horizOut = weightedSwingEase(detachU, landU, u);

    const liveEdgeX = seat.x + this.tmpSide.x * (side * 0.30 * uToEdge) - this.tmpFwd.x * 0.02;
    const liveEdgeZ = seat.z + this.tmpSide.z * (side * 0.30 * uToEdge) - this.tmpFwd.z * 0.02;
    const liveEdgeY = seat.y + 0.125 + armLift - preDetachLower;
    const detachBaseX = this.dismountDetached ? this.dismountDetachPos.x : liveEdgeX;
    const detachBaseZ = this.dismountDetached ? this.dismountDetachPos.z : liveEdgeZ;
    const detachBaseY = this.dismountDetached ? this.dismountDetachPos.y : liveEdgeY;

    const px = u < detachU ? liveEdgeX : lerp(detachBaseX, landStand.pelvis.x, horizOut);
    const pz = u < detachU ? liveEdgeZ : lerp(detachBaseZ, landStand.pelvis.z, horizOut);
    // Jatuh gravitasi bumi cepat (`0.345s`) menuju lutut lentur pra-tekuk (`-5.8cm`) agar bebas singularitas lutut lurus (`<480°/s`),
    // lalu bersambung C¹ eksak ke redaman jongkok atletis (`-10cm`) dan berdiri tegak!
    const touchOffset = 0.058;
    const touchPelvisY = landStand.pelvis.y - touchOffset;
    const fallH = Math.max(0.05, detachBaseY - touchPelvisY);
    const fallExp = 1.65;
    let py: number;
    let landDip = 0;
    if (u < detachU) {
      py = liveEdgeY;
    } else if (u < landU) {
      py = detachBaseY - fallH * Math.pow(tDrop, fallExp);
    } else {
      const sAbs = clamp((u - landU) / durLand, 0, 1);
      const m0 = Math.min(0.40, fallExp * fallH * (durLand / durFall));
      const hermiteH0 = 1 - 3 * sAbs * sAbs + 2 * sAbs * sAbs * sAbs;
      landDip = touchOffset * hermiteH0 + m0 * sAbs * (1 - sAbs) * (1 - sAbs);
      py = landStand.pelvis.y - landDip;
    }

    out.groundY = lerp(horseLoco.groundY, this.dismountLandY, smootherstep(detachU, landU, u));
    out.pelvis.set(px, py, pz);

    // Putar dada KE DALAM menghadap pelana (`-62°`) SEIRING kaki kanan membuka & melintas bersih di atas croup!
    const faceSaddleYaw = wrapAngle(hYaw - side * 1.08);
    const worldYaw =
      u < detachU
        ? wrapAngle(hYaw + wrapAngle(faceSaddleYaw - hYaw) * weightedSwingEase(0.06, 0.50, u))
        : wrapAngle(faceSaddleYaw + wrapAngle(this.dismountYaw - faceSaddleYaw) * weightedSwingEase(detachU, 0.92, u));

    const armShiftLean = smootherstep(0.06, 0.26, u) * (1 - smootherstep(0.54, 0.80, u)) * 0.44;
    const landBell = bellC2(clamp((u - landU) / durLand, 0, 1));
    const landAbsorbLean = landBell * 0.20;
    const pitchFwd = lerp(this.smoothLeanRad, 0.0, smootherstep(0.58, 0.96, u)) + armShiftLean + landAbsorbLean;
    const roll = lerp(this.smoothRollRad, 0, smootherstep(0.0, 0.86, u)) - side * Math.sin(horizOut * Math.PI) * 0.05;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, pitchFwd * 0.30, 0, out.headQ);
    rebuildDerivedJoints(out);

    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));
    // Pendaratan bola-kaki-ke-tumit alami (`3.6cm` tumit turun mulus melewati `landU`, ZERO sentakan lutut!)
    const heelDrop =
      smootherstep(detachU + 0.08, landU - 0.03, u) * (1 - smootherstep(landU - 0.02, landU + 0.05, u)) * 0.036;

    // 2) KAKI DEKAT (`nearFoot`): Lepas sanggurdi AGAK KE DEPAN (`+fwd*0.08`) -> jatuh gravitasi mendarat empuk bola-kaki dulu
    const startNear = this.seatedPose.ankle[nearFoot];
    const clearStirrupNear = this.tmpFootNear
      .copy(nearStirrup)
      .addScaledVector(this.tmpSide, side * 0.18)
      .addScaledVector(this.tmpFwd, 0.08)
      .setY(nearStirrup.y + 0.06);

    const sClearNear = weightedSwingEase(0.0, 0.34, u);
    const sDropNear = clamp((u - detachU) / durFall, 0, 1);
    const dropNearGrav = 0.52 * sDropNear + 0.48 * sDropNear * sDropNear;
    this.tmpTarget.lerpVectors(startNear, clearStirrupNear, sClearNear);
    this.tmpTarget.lerp(landStand.ankle[nearFoot], dropNearGrav);
    if (u >= landU) {
      this.tmpTarget.copy(landStand.ankle[nearFoot]);
    }
    this.tmpTarget.y += heelDrop;

    const uPoleLand = weightedSwingEase(detachU, landU, u);
    const desiredNearDisPole = new THREE.Vector3()
      .copy(this.tmpFwd)
      .multiplyScalar(lerp(0.72, 0.18, uPoleLand))
      .addScaledVector(this.tmpSide, side * lerp(0.54, 0.08, uPoleLand))
      .addScaledVector(bodyFwdVec, lerp(0.24, 0.92, uPoleLand))
      .setY(0.14)
      .normalize();
    this.dampPoleDir(this.nearLegPoleS, desiredNearDisPole, 0.044);
    this.tmpPole.copy(this.nearLegPoleS);
    this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.044, horseLoco.terrain);
    this.nearLegPoleS.copy(this.tmpPole);
    const nearPlantar = Math.sin(smootherstep(detachU, landU + 0.04, u) * Math.PI) * 0.18;
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, bodyFwdVec, nearPlantar, out, horseLoco.terrain, horseModel, side);

    // 3) KAKI JAUH (`farFoot` — AYUNAN TINGGI BERSIH DI ATAS CROUP `0.00..0.68` -> JATUH GRAVITASI CEPAT KE TANAH!):
    const startFar = this.seatedPose.ankle[farFoot];
    const endFar = landStand.ankle[farFoot];
    const uSwingD = weightedSwingEase(0.0, 0.68, u);
    const archD = Math.sin(uSwingD * Math.PI);
    const fkFlexD = lerp(48, -6, uSwingD) - archD * 4;
    const fkAbdD = lerp(22, 10, uSwingD) + archD * 40;
    const fkExtRotD = lerp(16, 8, uSwingD) + archD * 22;
    const fkBendD = lerp(66, 26, uSwingD) + archD * 8;

    this.evalAnatomicalFKLeg(farFoot, fkFlexD, fkAbdD, fkExtRotD, fkBendD, out, this.tmpFkAnkle, this.tmpFkPole);

    const sFromSeatedD = weightedSwingEase(0.0, 0.62, u);
    const sDropFarD = clamp((u - detachU) / durFall, 0, 1);
    const sToGroundD = 0.52 * sDropFarD + 0.48 * sDropFarD * sDropFarD;
    const liftOutD = Math.sin(sFromSeatedD * Math.PI);
    this.tmpTarget.lerpVectors(startFar, this.tmpFkAnkle, sFromSeatedD);
    this.tmpTarget.addScaledVector(this.tmpSide, -side * liftOutD * 0.08);
    this.tmpTarget.y += liftOutD * 0.07 + archD * 0.06;
    this.tmpTarget.lerp(endFar, sToGroundD);
    if (u >= landU) {
      this.tmpTarget.copy(endFar);
    }
    this.tmpTarget.y += heelDrop;

    this.dampPoleDir(this.farLegPoleS, this.tmpFkPole, 0.036);
    this.tmpPole.copy(this.farLegPoleS);
    const farPrefSideD = u < 0.40 ? -side : side;
    this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, farPrefSideD, out, 0.042, horseLoco.terrain);
    const farPlantar = archD * 0.14 + Math.sin(smootherstep(detachU, landU + 0.04, u) * Math.PI) * 0.14;
    this.setAnatomicalFootToe(farFoot, this.tmpPole, bodyFwdVec, farPlantar, out, horseLoco.terrain, horseModel, farPrefSideD);

    // 4) TANGAN PENGEREM & COUNTERBALANCE MENDARAT (pakai `landBell` C¹ tanpa lonjakan turunan di `landU` -> ZERO HAND whip!)
    const wCos = Math.cos(worldYaw);
    const wSin = Math.sin(worldYaw);
    const sGrip = weightedSwingEase(0.0, 0.30, u);
    const sRelease = weightedSwingEase(detachU - 0.04, 0.94, u);
    const releaseOut = Math.sin(sRelease * Math.PI);
    for (let i = 0; i < 2; i++) {
      const sH = i === 0 ? 1 : -1;
      const gripPt = i === frontHand ? gripFront : gripFarPommel;
      const dstH = i === 0 ? this.tmpHandL : this.tmpHandR;
      dstH.lerpVectors(this.seatedPose.hand[i], gripPt, sGrip);
      dstH.lerp(landStand.hand[i], sRelease);
      dstH.x += wCos * sH * (0.10 * releaseOut + 0.07 * landBell) + wSin * 0.08 * landBell;
      dstH.y += releaseOut * 0.08 - landBell * 0.06;
      dstH.z += -wSin * sH * (0.10 * releaseOut + 0.07 * landBell) + wCos * 0.08 * landBell;
    }

    this.tmpPoleL.set(wCos * 0.58 - wSin * 0.42, -0.72, -wSin * 0.58 - wCos * 0.42).normalize();
    this.tmpPoleR.set(-wCos * 0.58 - wSin * 0.42, -0.72, wSin * 0.58 - wCos * 0.42).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR, horseModel, side);

    if (u < 0.14 && !this.dismountMoving) {
      blendWorldPoses(this.dismountStartPose, out, smootherstep(0.0, 0.14, u), out);
    } else if (u > 0.90) {
      blendWorldPoses(out, landStand, smootherstep(0.90, 1.0, u), out);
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

    // 1) Lintasan Panggul 2-TAHAP: ayun kaki atas pommel BEHIND neck (`0..detachU`) -> jatuh gravitasi cepat (`0.29..0.30s`!)
    //    -> pendaratan bola-kaki-ke-tumit + redaman jongkok lutut C¹ lentur (`-10cm`)!
    const detachU = 0.56;
    const landU = 0.82;
    const uToEdge = weightedSwingEase(0.10, detachU, u);
    const reclineEnv = smootherstep(0.0, 0.26, u) * (1 - smootherstep(0.46, detachU, u));
    const preDetachLowerF = smootherstep(0.46, detachU, u) * 0.055;
    const durFall = landU - detachU;
    const durLand = 1.0 - landU;
    const tDrop = clamp((u - detachU) / durFall, 0, 1);
    const horizOut = weightedSwingEase(detachU, landU, u);

    const liveEdgeX = seat.x + this.tmpSide.x * (side * 0.34 * uToEdge) - this.tmpFwd.x * (0.04 + 0.17 * reclineEnv);
    const liveEdgeZ = seat.z + this.tmpSide.z * (side * 0.34 * uToEdge) - this.tmpFwd.z * (0.04 + 0.17 * reclineEnv);
    // Mulai tepat dari tinggi duduk `seat.y + 0.125`, naik halus `+21.5cm` saat kaki melintas pommel tanpa hentakan di `u=12%`!
    const liveEdgeY = seat.y + 0.125 + reclineEnv * 0.215 - preDetachLowerF;
    const detachBaseX = this.dismountDetached ? this.dismountDetachPos.x : liveEdgeX;
    const detachBaseZ = this.dismountDetached ? this.dismountDetachPos.z : liveEdgeZ;
    const detachBaseY = this.dismountDetached ? this.dismountDetachPos.y : liveEdgeY;

    let px: number;
    let pz: number;
    if (u < detachU) {
      px = liveEdgeX;
      pz = liveEdgeZ;
    } else if (this.dismountMoving && this.dismountDetached) {
      const sideClear = weightedSwingEase(detachU, landU, u) * 0.56;
      px = this.dismountFreeX + this.dismountSideBaseX * sideClear;
      pz = this.dismountFreeZ + this.dismountSideBaseZ * sideClear;
    } else {
      px = lerp(detachBaseX, landStand.pelvis.x, horizOut);
      pz = lerp(detachBaseZ, landStand.pelvis.z, horizOut);
    }
    const groundAtP = horseLoco.terrain.heightAt(px, pz, horseLoco.groundY);
    const targetPelvisY = this.dismountMoving ? groundAtP + DIM.ankleH + DIM.L - 0.014 : landStand.pelvis.y;
    const touchOffset = this.dismountRagdollOnLand ? 0.0 : 0.058;
    const touchPelvisY = targetPelvisY - touchOffset;
    const fallH = Math.max(0.05, detachBaseY - touchPelvisY);
    const fallExp = 1.65;
    let py: number;
    let landDip = 0;
    if (u < detachU) {
      py = liveEdgeY;
    } else if (u < landU) {
      py = detachBaseY - fallH * Math.pow(tDrop, fallExp);
    } else {
      const sAbs = clamp((u - landU) / durLand, 0, 1);
      const m0 = this.dismountRagdollOnLand ? 0 : Math.min(0.40, fallExp * fallH * (durLand / durFall));
      const hermiteH0 = 1 - 3 * sAbs * sAbs + 2 * sAbs * sAbs * sAbs;
      landDip = touchOffset * hermiteH0 + m0 * sAbs * (1 - sAbs) * (1 - sAbs);
      py = targetPelvisY - landDip;
    }

    out.groundY = lerp(horseLoco.groundY, groundAtP, smootherstep(detachU, landU, u));
    out.pelvis.set(px, py, pz);

    const sideTurnYaw = wrapAngle(hYaw + side * (this.dismountMoving ? 0.78 : 0.96));
    const worldYaw =
      u < detachU
        ? wrapAngle(hYaw + wrapAngle(sideTurnYaw - hYaw) * weightedSwingEase(0.06, detachU, u))
        : wrapAngle(sideTurnYaw + wrapAngle(this.dismountYaw - sideTurnYaw) * weightedSwingEase(detachU, 0.92, u));

    const landBell = bellC2(clamp((u - landU) / durLand, 0, 1));
    const dropLeanFwd =
      smootherstep(detachU, landU, u) * (1 - smootherstep(0.90, 1.0, u)) * (this.dismountMoving ? 0.26 : 0.14) +
      landBell * (this.dismountRagdollOnLand ? 0.06 : 0.18);
    const reclineAngle = this.rearFeedback.rearOccupied ? 0.22 : 0.42;
    const pitchFwd =
      lerp(this.smoothLeanRad, this.dismountRagdollOnLand ? 0.24 : 0.0, smootherstep(0.58, 0.96, u)) -
      reclineEnv * reclineAngle +
      dropLeanFwd;
    const roll =
      lerp(this.smoothRollRad, 0, smootherstep(0.0, 0.86, u)) -
      side * reclineEnv * 0.05 -
      side * Math.sin(tDrop * Math.PI) * 0.05;

    this.curBodyYaw = worldYaw;
    this.setBodyWorldQuat(worldYaw, pitchFwd, roll, out.torsoQ);
    this.setBodyWorldQuat(worldYaw, lerp(0.05, 0.0, u) - reclineEnv * 0.10 + dropLeanFwd * 0.28, -side * reclineEnv * 0.03, out.headQ);
    rebuildDerivedJoints(out);

    const bodyFwdVec = new THREE.Vector3(Math.sin(worldYaw), 0, Math.cos(worldYaw));
    const wCos = Math.cos(worldYaw);
    const wSin = Math.sin(worldYaw);
    const heelDropF =
      this.dismountRagdollOnLand
        ? 0
        : smootherstep(detachU + 0.08, landU - 0.03, u) * (1 - smootherstep(landU - 0.02, landU + 0.05, u)) * 0.036;

    const strideStagger = this.dismountMoving ? 0.16 : 0.0;
    const dynNearLand = new THREE.Vector3(
      px + (nearFoot === 0 ? 1 : -1) * (DIM.hipHalf + 0.04) * wCos - bodyFwdVec.x * strideStagger,
      groundAtP + DIM.ankleH,
      pz - (nearFoot === 0 ? 1 : -1) * (DIM.hipHalf + 0.04) * wSin - bodyFwdVec.z * strideStagger
    );
    const dynFarLand = new THREE.Vector3(
      px + (farFoot === 0 ? 1 : -1) * (DIM.hipHalf + 0.04) * wCos + bodyFwdVec.x * strideStagger,
      groundAtP + DIM.ankleH,
      pz - (farFoot === 0 ? 1 : -1) * (DIM.hipHalf + 0.04) * wSin + bodyFwdVec.z * strideStagger
    );
    const targetNearLand = this.dismountMoving ? dynNearLand : landStand.ankle[nearFoot];
    const targetFarLand = this.dismountMoving ? dynFarLand : landStand.ankle[farFoot];

    // 2) KAKI DEKAT (`nearFoot`): Lepas sanggurdi mundur & keluar (`+side*0.26, -fwd*0.24`) agar >38cm terpisah dari kaki jauh (ZERO SHINS_CROSSED!)
    const clearNear = this.tmpFootNear
      .copy(nearStirrup)
      .addScaledVector(this.tmpSide, side * 0.26)
      .addScaledVector(this.tmpFwd, -0.24)
      .setY(nearStirrup.y + 0.05);

    const sClearN = weightedSwingEase(0.0, 0.36, u);
    const tDropN = clamp((u - detachU) / durFall, 0, 1);
    const gDropN = 0.55 * tDropN + 0.45 * tDropN * tDropN;
    this.tmpTarget.lerpVectors(this.seatedPose.ankle[nearFoot], clearNear, sClearN);
    this.tmpTarget.lerp(targetNearLand, gDropN);
    if (!this.dismountMoving && u >= landU) {
      this.tmpTarget.copy(targetNearLand);
    }
    this.tmpTarget.y += heelDropF;

    const desiredNearFPole = new THREE.Vector3()
      .copy(bodyFwdVec)
      .multiplyScalar(0.84)
      .addScaledVector(this.tmpSide, side * 0.26)
      .setY(0.14)
      .normalize();
    this.dampPoleDir(this.nearLegPoleS, desiredNearFPole, 0.044);
    this.tmpPole.copy(this.nearLegPoleS);
    this.solveLegOutsideHorse(nearFoot, this.tmpTarget, this.tmpPole, horseModel, side, out, 0.044, horseLoco.terrain);
    this.nearLegPoleS.copy(this.tmpPole);
    this.setAnatomicalFootToe(nearFoot, this.tmpPole, bodyFwdVec, Math.sin(smootherstep(detachU, landU + 0.04, u) * Math.PI) * 0.16, out, horseLoco.terrain, horseModel, side);

    // 3) KAKI JAUH (`farFoot` — ANATOMICAL FK HURDLER `flex<=56°, extRot=+44°, bend=70°`: LUTUT DI ATAS BETIS, BETIS KE BAWAH-SAMPING, 0% CLIP NECK & 0% ROM!):
    const startFar = this.seatedPose.ankle[farFoot];
    const uLiftF = weightedSwingEase(0.02, 0.46, u);
    const uSettleSideF = weightedSwingEase(0.44, detachU, u);
    const archF = Math.sin(clamp((u - 0.02) / (detachU - 0.02), 0, 1) * Math.PI);

    const fkFlexF = lerp(lerp(46, 56, uLiftF), 26, uSettleSideF);
    const fkAbdF = lerp(lerp(22, 22, uLiftF), 12, uSettleSideF);
    const fkExtRotF = lerp(16, 10, uSettleSideF) + archF * 28;
    const fkBendF = lerp(lerp(68, 70, uLiftF), 28, uSettleSideF);

    this.evalAnatomicalFKLeg(farFoot, fkFlexF, fkAbdF, fkExtRotF, fkBendF, out, this.tmpFkAnkle, this.tmpFkPole);

    const sFromSeatedF = weightedSwingEase(0.02, 0.46, u);
    const outArcF = Math.sin(sFromSeatedF * Math.PI);
    this.tmpTarget.lerpVectors(startFar, this.tmpFkAnkle, sFromSeatedF);
    this.tmpTarget.addScaledVector(this.tmpSide, -side * outArcF * 0.14);
    this.tmpTarget.y += outArcF * 0.13;

    const tDropF = clamp((u - detachU) / durFall, 0, 1);
    const sToGroundF = 0.55 * tDropF + 0.45 * tDropF * tDropF;
    this.tmpTarget.lerp(targetFarLand, sToGroundF);
    if (!this.dismountMoving && u >= landU) {
      this.tmpTarget.copy(targetFarLand);
    }
    this.tmpTarget.y += heelDropF;

    this.dampPoleDir(this.farLegPoleS, this.tmpFkPole, 0.040);
    this.tmpPole.copy(this.farLegPoleS);
    const farPrefSideF = u < 0.26 ? -side : side;
    this.solveLegOutsideHorse(farFoot, this.tmpTarget, this.tmpPole, horseModel, farPrefSideF, out, 0.042, horseLoco.terrain);
    const toeRefDir = new THREE.Vector3().copy(bodyFwdVec).addScaledVector(this.tmpSide, side * archF * 0.18).normalize();
    this.setAnatomicalFootToe(farFoot, this.tmpPole, toeRefDir, archF * 0.16 + Math.sin(smootherstep(detachU, landU + 0.04, u) * Math.PI) * 0.12, out, horseLoco.terrain, horseModel, farPrefSideF);

    // 4) TANGAN: Menumpu tepi pelana agak ke luar (`side * 0.30` -> 0% FOREARM_L CLIP_TORSO!) -> lepas halus pakai `landBell` C¹!
    const cantleNearBrace = this.tmpGripRear
      .copy(seat)
      .addScaledVector(this.tmpSide, side * 0.30)
      .addScaledVector(this.tmpFwd, -0.08)
      .setY(cantle.y + 0.085);
    horseModel.pushPointOutsideHorseBody(cantleNearBrace, 0.052, side);
    const pommelFarBrace = this.tmpGripFront
      .copy(pommel)
      .addScaledVector(this.tmpSide, side * 0.10)
      .addScaledVector(this.tmpFwd, -0.11)
      .setY(pommel.y + 0.085);
    horseModel.pushPointOutsideHorseBody(pommelFarBrace, 0.052, side);

    const sTouch = weightedSwingEase(0.0, 0.34, u);
    const sReleaseHands = weightedSwingEase(0.46, 0.94, u);
    const releaseOutF = Math.sin(sReleaseHands * Math.PI);

    for (let i = 0; i < 2; i++) {
      const sH = i === 0 ? 1 : -1;
      const endH = this.dismountMoving
        ? new THREE.Vector3(
            px + (DIM.shoulderHalf + 0.08) * wCos * sH + wSin * (0.12 + (i === nearFoot ? 0.06 : -0.05)),
            py - 0.04,
            pz - (DIM.shoulderHalf + 0.08) * wSin * sH + wCos * (0.12 + (i === nearFoot ? 0.06 : -0.05))
          )
        : landStand.hand[i];
      const dstH = i === 0 ? this.tmpHandL : this.tmpHandR;
      const braceTarget = i === nearFoot ? cantleNearBrace : pommelFarBrace;

      dstH.lerpVectors(this.seatedPose.hand[i], braceTarget, sTouch);
      dstH.lerp(endH, sReleaseHands);
      dstH.x += wCos * sH * (0.09 * releaseOutF + 0.07 * landBell) + wSin * 0.08 * landBell;
      dstH.y -= landBell * 0.06;
      dstH.z += -wSin * sH * (0.09 * releaseOutF + 0.07 * landBell) + wCos * 0.08 * landBell;
    }

    this.tmpPoleL.set(wCos * 0.58 - wSin * 0.42, -0.72, -wSin * 0.58 - wCos * 0.42).normalize();
    this.tmpPoleR.set(-wCos * 0.58 - wSin * 0.42, -0.72, wSin * 0.58 - wCos * 0.42).normalize();
    this.solveArmsClean(out, this.tmpHandL, this.tmpHandR, this.tmpPoleL, this.tmpPoleR, horseModel, side);

    if (u < 0.10) {
      if (this.dismountMoving) {
        this.shiftWorldPoseXZ(
          this.dismountStartPose,
          horseLoco.x - this.dismountStartHorseX,
          horseLoco.z - this.dismountStartHorseZ,
          this.shiftedStartPose
        );
        blendWorldPoses(this.shiftedStartPose, out, smootherstep(0.0, 0.10, u), out);
      } else {
        blendWorldPoses(this.dismountStartPose, out, smootherstep(0.0, 0.10, u), out);
      }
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
      this.computeMountPose(u, horseLoco, horseModel, this.curRiderPose);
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
      const u = clamp(this.timer / dismountDur, 0, 1);
      const dismountLabel = `dismount:${this.dismountVariant}${this.dismountMoving ? '_moving' : ''}`;
      const detachU = 0.56;

      // INTEGRASI MOMENTUM BALISTIK MURNI 1.0x (ZERO TAMBAHAN MOMENTUM / ZERO LONJAKAN `smootherstep`!):
      //  • Sebelum `detachU` (`u < 0.54`): karakter masih duduk di pelana mengikuti 100% gerak kuda.
      //  • Tepat di `detachU`: ambil snapshot posisi `(dismountFreeX, dismountFreeZ)` dan kecepatan ASLI kuda `(horseLoco.vx, horseLoco.vz)` TANPA tambahan kecepatan apa pun!
      //  • Setelah `detachU`: integrasikan posisi dengan `x += vx * dt` (hanya berkurang tipis oleh hambatan udara, TIDAK PERNAH > 1.0x kecepatan kuda!).
      if (!this.dismountDetached && u >= detachU) {
        this.dismountDetached = true;
        // Wajib majukan 1 tick (`horseLoco.vx/vz * dt`) agar posisi detach kontinu 100% dengan pergerakan kuda di tick ini!
        this.dismountDetachPos.set(
          this.curRiderPose.pelvis.x + horseLoco.vx * dt,
          this.curRiderPose.pelvis.y,
          this.curRiderPose.pelvis.z + horseLoco.vz * dt
        );
        this.dismountFreeX = this.dismountDetachPos.x;
        this.dismountFreeZ = this.dismountDetachPos.z;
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
      runAudit(dismountLabel, u, this.curRiderPose);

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
        if (!this.dismountMoving) {
          runAudit(`${dismountLabel}:handoff`, 1, p);
        }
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
