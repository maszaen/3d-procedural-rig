/**
 * actionMachine.ts — Siklus Gerak Prosedural Biomekanis Manusia Nyata (Film-Grade, 0 Clip, 0 Pop):
 *   - Countermovement Jump (CMJ) realistis (0.20–0.48 m, tolakan penuh di tanah sebelum lepas landas,
 *     murni balistik gravitasi 9.81 m/s² di udara tanpa anti-gravity boost ala game!).
 *   - Running Stride Leap (tolakan satu kaki atletis kontralateral saat berlari) vs Standing Tuck-Extend Jump.
 *   - Edge Fall alami meneruskan kemiringan & langkah terakhir saat kehilangan pijakan.
 *   - Landing berlapis berdasar jarak jatuh aktual (Aturan #4):
 *       * Light Landing (pegas kompresi lutut-panggul proporsional kecepatan jatuh)
 *       * Heavy Landing (3-point / deep squat dengan tangan kanan benar-benar menapak tanah)
 *       * Parkour Shoulder Roll (berputar mengelilingi pusat tulang belakang tengah `gY + 0.42m` dengan dagu menekuk,
 *         tangan menumpu awal, bebas tembus lantai 100%, lalu langsung bangkit lanjut berlari!)
 *       * Ragdoll & Fatal Ragdoll (Aturan #1, #3, #4, #5)
 *   - Stumble / Hit Reaction ekspresif (whiplash torso + langkah pemulihan CoM otomatis).
 *   - Revive 4-tahap adaptif orientasi (`prone`, `supine`, `side`) kembali ke `Locomotion`.
 */
import * as THREE from 'three';
import { probeTraversal, traversalPose, type Traversal } from './traversal';
import { DIM, IDLE_HIP_H } from './dims';
import { GAIT, type Locomotion } from './locomotion';
import type { Rig } from './rig';
import { clamp, lerp, smoothstep, solveTwoBone, wrapAngle, TAU } from './mathx';
import { DEFAULT_ACTION_CONFIG, type ActionConfig } from './actionConfig';
import { ankleOverToes, createJumpShape, jumpShape, poseJump, type JumpStyle } from './jumpPose';
import { createPoseRoot, LOOSE_KNEE, PoseCarry, type CarryRates, type PoseRoot } from './poseCarry';
import { RagdollSim, type DynamicCollider, type RestOrientation } from './ragdoll';
import { ReviveController } from './revive';
import {
  blendWorldPoses,
  captureWorldPose,
  copyWorldPose,
  createWorldPose,
  rebuildDerivedJoints,
  writeWorldPoseToRig,
  type WorldPose,
} from './worldPose';

export type ActionState =
  | 'grounded'
  | 'stumble'
  | 'traversal'
  | 'jump_anticipation'
  | 'airborne'
  | 'landing'
  | 'ragdoll'
  | 'revive';

export type LandingVariant = 'none' | 'light' | 'heavy' | 'roll' | 'ragdoll' | 'fatal';

export interface JumpOptions {
  /** Kekuatan tolakan 0..1 (0 = lompat kecil ~21cm, 1 = lompat atletis ~48cm). */
  power?: number;
  /** Target tinggi bersih lompatan (m) untuk skrip sutradara / keyframe film. */
  height?: number;
  /** Target pendaratan opsional (x, z) di ruang dunia. */
  toX?: number;
  toZ?: number;
}

export interface ImpactOptions {
  vx: number;
  vy?: number;
  vz: number;
  hitPoint?: [number, number, number];
  forceRagdoll?: boolean;
  fatal?: boolean;
}

const _up = new THREE.Vector3(0, 1, 0);
const _fwd = new THREE.Vector3();
const _left = new THREE.Vector3();
const _qYaw = new THREE.Quaternion();
const _qLocal = new THREE.Quaternion();
const _eul = new THREE.Euler();
const _target = new THREE.Vector3();
const _tmpMid = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _impVec = new THREE.Vector3();
const _hitPt = new THREE.Vector3();
const _baseVel = new THREE.Vector3();
const _midSpine = new THREE.Vector3();
const _localUp = new THREE.Vector3();
const _localFwd = new THREE.Vector3();
const _carryUp = new THREE.Vector3(0, 1, 0);
const _colTmp = { x: 0, z: 0, nx: 0, nz: 0, hit: false };

export class ActionMachine {
  config: ActionConfig = { ...DEFAULT_ACTION_CONFIG };
  state: ActionState = 'grounded';
  traversal: Traversal | null = null;
  private stepJump?: { x: number; y: number; z: number };
  lastLanding: LandingVariant = 'none';

  readonly ragdoll = new RagdollSim();
  readonly reviveCtrl = new ReviveController();

  /* Variabel Airborne & Jump */
  airX = 0;
  airY = 0;
  airZ = 0;
  airVx = 0;
  airVy = 0;
  airVz = 0;
  airHeading = 0;
  airPhase = 0;
  takeoffVy = 2.5;
  leadLegIdx: 0 | 1 = 0;
  /** Puncak ketinggian aktual kaki selama berada di udara (Aturan #4: jarak jatuh diukur dari puncak ke tanah!). */
  fallApexY = 0;
  actualFallDistance = 0;
  isJumpAir = false;
  jumpHeld = false;
  private jumpCharge = 0.45;
  private pendingJumpOpts: JumpOptions | null = null;
  private coyoteTimer = 0;
  private lastGroundedY = 0;
  private impactSpeedY = 0;

  /* Shape and timing of the current jump */
  private style: JumpStyle = { leap: false, travel: 0, power: 0.5, tuck: 0, stall: 0 };
  private shape = createJumpShape();
  /** Foot pushed off on the move. null = both. */
  private pushLeg: 0 | 1 | null = null;
  /** When that foot is on the ground, when the hips turn from sinking to driving up, from where, and how hard. */
  private push = { contact: 0, low: 0, from: 0, vy: 0 };
  /** Feet of the push-off. The ones that push stand on `toe` until take-off, also when the steps below have moved on. */
  private feet = [0, 1].map(() => ({ pushes: true, down: false, left: false, heel: 0, pitch: 0, toe: new THREE.Vector3(), line: new THREE.Vector3() }));
  /** Speed along the ground at take-off, how far the body has to turn into the jump, and what is left of that. */
  private launch = { speed: 0, from: 0, turn: 0 };
  /** 0 = take-off .. 1 = touchdown, wherever the ground turns out to be. */
  private flightP = 0;
  /** A light landing that is still being taken up. `t` < 0 = none. */
  private absorb = { t: -1, run: 0, pitch: [0, 0], held: [false, false] };

  /* Motion running on from one phase of a jump into the next */
  private carry = new PoseCarry();
  private root = createPoseRoot();
  private rootBefore = createPoseRoot();
  private goalPose = createWorldPose();
  private tick = 1 / 120;

  /* Variabel State Transien */
  stateTimer = 0;
  stateDuration = 0.2;
  landingVariant: LandingVariant = 'none';
  fatal = false;
  restOrientation: RestOrientation = 'prone';
  private ragdollRestWait = 0;
  /** Sudut guling aktual (0..TAU) yang diintegrasikan langsung dari jarak tempuh menggelinding `ds / R_roll`! */
  private rollTheta = 0;
  private rollBaseSpeed = 3.6;

  /* Stumble / Hit Reaction */
  private stumbleDirX = 0;
  private stumbleDirZ = 0;
  private stumbleMag = 0;

  /* Pose Snapshots */
  readonly prevWorldPose = createWorldPose();
  readonly curWorldPose = createWorldPose();
  private hasPrevPose = false;
  private entryPose = createWorldPose();
  private synthPose = createWorldPose();
  private livePose = createWorldPose();
  private outPose = createWorldPose();

  private postBlendTimer = 0;
  private postBlendDur = 0;
  private postBlendFrom = createWorldPose();

  constructor(public loco: Locomotion, public rig: Rig) {
    captureWorldPose(loco, rig, this.curWorldPose);
    copyWorldPose(this.prevWorldPose, this.curWorldPose);
    this.hasPrevPose = true;
  }

  get label(): string {
    switch (this.state) {
      case 'grounded':
        return this.loco.gaitLabel;
      case 'traversal':
        return this.traversal?.kind ?? 'climb';
      case 'stumble':
        return 'stumble';
      case 'jump_anticipation':
        return 'jump-prep';
      case 'airborne':
        return this.isJumpAir ? 'jump-air' : 'falling';
      case 'landing':
        return `land-${this.landingVariant}`;
      case 'ragdoll':
        return this.fatal ? 'ragdoll-fatal' : this.ragdoll.settled ? 'ragdoll-rest' : 'ragdoll';
      case 'revive':
        return `revive-${this.restOrientation}`;
    }
  }

  reset() {
    this.stepJump = undefined;
    this.traversal = null;
    this.state = 'grounded';
    this.landingVariant = 'none';
    this.fatal = false;
    this.stateTimer = 0;
    this.postBlendTimer = this.postBlendDur = 0;
    this.rig.update(0);
    this.coyoteTimer = 0;
    this.jumpHeld = false;
    this.pendingJumpOpts = null;
    this.actualFallDistance = 0;
    this.settled();
    captureWorldPose(this.loco, this.rig, this.curWorldPose);
    copyWorldPose(this.prevWorldPose, this.curWorldPose);
    this.readRoot(this.root);
    Object.assign(this.rootBefore, this.root);
    this.hasPrevPose = true;
  }

  /** Nothing of a jump or landing is left on the body. */
  private settled() {
    this.carry.stop();
    this.absorb.t = -1;
  }

  private readRoot(out: PoseRoot) {
    if (this.state === 'airborne') {
      Object.assign(out, { x: this.airX, y: this.airY, z: this.airZ, yaw: this.airHeading + (this.isJumpAir ? this.launch.turn : 0), vx: this.airVx, vy: this.airVy, vz: this.airVz });
    } else {
      const { x, z, vx, vz, heading: yaw } = this.loco, y = this.loco.groundS.value;
      Object.assign(out, { x, y, z, yaw, vx, vy: (y - this.rootBefore.y) / this.tick, vz });
    }
    return out;
  }

  /** The state has just changed. The motion up to the last pose runs on into the new one. */
  private runOn(rates: CarryRates, fixed?: readonly boolean[]) {
    const next = this.readRoot(createPoseRoot());
    if (this.state === 'landing') next.vy = 0;
    this.carry.begin(this.prevWorldPose, this.rootBefore, this.curWorldPose, this.root, next, this.tick, rates, fixed);
  }

  /** Feet that are not standing never dip into the ground below them. */
  private clearGround(pose: WorldPose, planted?: readonly boolean[]) {
    const terrain = this.loco.terrain;
    const under = (p: THREE.Vector3) => terrain.heightAt(p.x, p.z, p.y + 0.15) + DIM.limbR * 0.95 - p.y;
    let moved = false;
    for (let i = 0; i < 2; i++) {
      if (planted?.[i]) continue;
      let low = Math.max(under(pose.soleToe[i]), under(pose.soleAnkle[i]));
      // Trailing over an edge, the foot follows the body down.
      low *= 1 - smoothstep(0.08, 0.15, low);
      if (low < 1e-4) continue;
      const toe = _tmpMid.copy(pose.toe[i]).sub(pose.ankle[i]);
      _pole.addVectors(pose.hip[i], pose.ankle[i]).multiplyScalar(-0.5).add(pose.knee[i]).normalize();
      _target.copy(pose.ankle[i]).y += low;
      solveTwoBone(pose.hip[i], _target, DIM.thigh, DIM.shin, _pole, pose.knee[i], pose.ankle[i]);
      pose.toe[i].copy(pose.ankle[i]).add(toe);
      moved = true;
    }
    if (moved) rebuildDerivedJoints(pose);
  }

  /* ═══════════════════════ API AKSI & TRIGGER EKSTERNAL ═══════════════════════ */

  /** Khusus input Playtest. Lompatan terprogram di timeline tetap balistik. */
  jumpOrClimb(power?: number) {
    if (this.state === 'grounded') {
      // Euler semi-implisit pada 120 Hz mencapai puncak sedikit di bawah parabola kontinu.
      const v = this.config.jumpMaxVelY, g = this.config.gravity;
      const dt = 1 / 120, ticks = Math.floor(v / (dt * g));
      const apex = ticks * dt * (v - (ticks + 1) * dt * g / 2);
      const p = probeTraversal(this.loco, apex);
      if (p?.kind === 'step') {
        const x = p.x + Math.sin(p.heading) * p.land, z = p.z + Math.cos(p.heading) * p.land;
        this.stepJump = { x, y: p.finishY, z };
        return this.triggerJump({ height: v * v / (2 * g), toX: x, toZ: z });
      }
      if (p) {
        this.beginTraversal(p);
        return true;
      }
    }
    return this.triggerJump(power === undefined ? {} : { power });
  }

  beginTraversal(p: Traversal) {
    this.traversal = p;
    this.state = 'traversal';
    this.stateTimer = 0;
    this.postBlendDur = 0;
    copyWorldPose(this.entryPose, this.curWorldPose);
    this.loco.stopCommand();
  }

  // Pose acuan saat berangkat dari dek dan sesudah mendarat harus ikut
  // bergerak. Pose frame sebelumnya tetap di dunia untuk interpolasi render.
  carryBlend(move: (point: { x: number; z: number }) => void, turn: number) {
    if (this.state === 'jump_anticipation') for (const foot of this.feet) {
      move(foot.toe);
      foot.line.applyAxisAngle(_carryUp, turn);
    }
    const p = this.traversal?.kind === 'roof' ? this.entryPose
      : this.state === 'grounded' && this.postBlendDur > 0 ? this.postBlendFrom : null;
    if (!p) return;
    move(p.pelvis);
    for (const pair of [p.elbow, p.hand, p.knee, p.ankle, p.toe]) {
      move(pair[0]);
      move(pair[1]);
    }
    if (turn) {
      const q = new THREE.Quaternion().setFromAxisAngle(_carryUp, turn);
      p.torsoQ.premultiply(q);
      p.headQ.premultiply(q);
    }
    rebuildDerivedJoints(p);
  }

  private stepTraversal(dt: number) {
    const p = this.traversal!;
    this.stateTimer += dt;
    const t = Math.min(1, this.stateTimer / p.duration);
    traversalPose(p, t, this.outPose);
    if (!p.launch && t < 0.09) blendWorldPoses(this.entryPose, this.outPose, smoothstep(0, 0.09, t), this.curWorldPose);
    else copyWorldPose(this.curWorldPose, this.outPose);
    this.syncLocoRootToWorldPose(this.curWorldPose);
    writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);
    if (t >= 1) {
      this.loco.reset(this.loco.x, this.loco.z, p.heading, p.finishY);
      this.traversal = null;
      this.state = 'grounded';
      this.stateTimer = 0;
      this.startPostBlend(0.15);
    }
  }

  triggerJump(opts: JumpOptions = {}): boolean {
    const canJump =
      this.state === 'grounded' ||
      this.state === 'stumble' ||
      (this.state === 'landing' && this.landingVariant === 'light') ||
      (this.state === 'airborne' && !this.isJumpAir && this.coyoteTimer > 0);

    if (!canJump) return false;

    this.pendingJumpOpts = opts;
    const interactiveHold = opts.power === undefined && opts.height === undefined;
    this.jumpHeld = interactiveHold;
    this.jumpCharge = opts.power !== undefined ? clamp(opts.power, 0, 1) : interactiveHold ? 0.35 : 0.65;

    // Pilih kaki depan alami (kaki yang sedang di depan atau sedang swing maju)
    const sn = Math.sin(this.loco.heading);
    const cs = Math.cos(this.loco.heading);
    const z0 = (this.loco.legs[0].ankle.x - this.loco.x) * sn + (this.loco.legs[0].ankle.z - this.loco.z) * cs;
    const z1 = (this.loco.legs[1].ankle.x - this.loco.x) * sn + (this.loco.legs[1].ankle.z - this.loco.z) * cs;
    this.leadLegIdx = z0 >= z1 ? 0 : 1;
    this.pushLeg = null;
    this.style.leap = false;

    if (this.state === 'airborne') {
      this.style.leap = Math.hypot(this.airVx, this.airVz) > 1.2;
      this.launchJumpFromGround(this.airX, this.airZ, this.lastGroundedY, this.airVx, this.airVz, this.airHeading);
      return true;
    }

    // Standing or in stride, the push-off starts out of the steps themselves. Only what lies on top of them runs on.
    const plain = this.state === 'grounded' && this.absorb.t < 0 && this.postBlendDur <= 0;
    const landed = this.absorb.t >= 0, fixed = landed ? [...this.absorb.held] : [true, true];
    // Heels still coming down from the last landing.
    this.feet.forEach((foot, i) => {
      foot.heel = landed && fixed[i] ? Math.min(0, this.absorb.pitch[i]) * (1 - smoothstep(0, 0.09, this.absorb.t)) : 0;
    });
    this.absorb.t = -1;
    this.state = 'jump_anticipation';
    this.stateTimer = 0;
    if (plain) this.carry.stop();
    else this.runOn({ limbs: 34, hips: 34, height: 34, damping: 1 }, fixed);
    // Saat lari kencang, tolakan satu kaki lebih singkat & eksplosif (~0.11s); saat diam, countermovement penuh (~0.18s)
    const runFactor = smoothstep(1.6, 5.5, this.loco.speed);
    this.stateDuration = Math.max(0.09, this.config.jumpAnticipation * lerp(1.0, 0.58, runFactor));
    // A jump placed on a timeline keeps its take-off time. The player's waits for the foot that can push.
    const plan = this.loco.planTakeoff(interactiveHold ? undefined : this.stateDuration);
    if (plan) {
      this.pushLeg = plan.push;
      this.leadLegIdx = plan.push === 0 ? 1 : 0;
      this.stateDuration = plan.time;
      this.style.leap = plan.stride;
    } else if (interactiveHold) this.stateDuration *= 1.2;
    // Whole steps of time, so that the last one before take-off is as long as the others.
    const steps = (s: number) => Math.ceil(s / this.tick - 1e-6) * this.tick;
    this.stateDuration = steps(this.stateDuration);
    const contact = steps(plan?.contact ?? 0);
    this.push.contact = contact;
    this.push.vy = 0;
    this.push.low = contact + (this.stateDuration - contact) * (this.style.leap ? 0.3 : 0.46);
    this.feet.forEach((foot, i) => {
      const stands = this.loco.legs[i].mode === 'stance';
      foot.pushes = this.pushLeg === null ? stands : i === this.pushLeg;
      foot.down = foot.left = false;
      if (foot.pushes && stands) {
        this.plant(i, this.curWorldPose);
        foot.pitch -= foot.heel;
      }
    });
    return true;
  }

  /** This foot of the push-off stands as it does in `pose`. */
  private plant(i: number, pose: WorldPose) {
    const foot = this.feet[i];
    foot.down = true;
    foot.toe.copy(pose.soleToe[i]);
    foot.line.copy(pose.toe[i]).sub(pose.ankle[i]);
    foot.pitch = Math.atan2(foot.line.y, Math.hypot(foot.line.x, foot.line.z));
    foot.line.setY(0).normalize();
  }

  setJumpHeld(held: boolean) {
    this.jumpHeld = held;
  }

  applyImpact(opts: ImpactOptions) {
    const vy = opts.vy ?? 0;
    const mag = Math.hypot(opts.vx, vy, opts.vz);
    _impVec.set(opts.vx, vy, opts.vz);
    const hp = opts.hitPoint ? _hitPt.set(opts.hitPoint[0], opts.hitPoint[1], opts.hitPoint[2]) : undefined;

    if (this.state === 'ragdoll') {
      if (opts.fatal) this.fatal = true;
      this.ragdoll.applyImpulse(_impVec, hp);
      return;
    }

    const inAir = this.state === 'airborne' || this.state === 'jump_anticipation';
    if (
      opts.forceRagdoll ||
      opts.fatal ||
      (inAir && mag >= this.config.airCollisionImpulseMin) ||
      mag >= this.config.ragdollImpulseMin
    ) {
      this.enterRagdoll(_impVec, hp, !!opts.fatal);
      return;
    }

    if (mag >= this.config.stumbleImpulseMin && (this.state === 'grounded' || this.state === 'landing')) {
      this.enterStumble(opts.vx, opts.vz, mag);
    }
  }

  applyExplosion(ox: number, oy: number, oz: number, radius = 6.5, peakImpulse = 9.5) {
    const px = this.curWorldPose.pelvis.x;
    const py = this.curWorldPose.pelvis.y;
    const pz = this.curWorldPose.pelvis.z;
    const dx = px - ox;
    const dy = py - oy;
    const dz = pz - oz;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > radius) return;
    const falloff = Math.pow(1 - dist / radius, 1.35);
    const mag = peakImpulse * falloff;
    const inv = dist > 1e-4 ? 1 / dist : 0;
    const ux = dist > 1e-4 ? dx * inv : Math.sin(this.loco.heading);
    const uz = dist > 1e-4 ? dz * inv : Math.cos(this.loco.heading);
    this.applyImpact({
      vx: ux * mag,
      vy: clamp(0.8 + 0.28 * mag, 0.5, 2.6),
      vz: uz * mag,
      hitPoint: [px - ux * 0.15, py + 0.22, pz - uz * 0.15],
    });
  }

  applyCrush(nx = 0, nz = 1, fatal = false) {
    this.enterRagdoll(_impVec.set(nx * 2.0, -2.5, nz * 2.0), undefined, fatal);
  }

  triggerRagdoll(fatal = false) {
    const vx = this.state === 'airborne' ? this.airVx : this.loco.vx;
    const vz = this.state === 'airborne' ? this.airVz : this.loco.vz;
    // Jatuh lemas alami di bawah gravitasi (tanpa lontaran ke atas!)
    this.enterRagdoll(_impVec.set(vx * 0.15, 0, vz * 0.15), undefined, fatal);
  }

  revive(): boolean {
    if (this.state !== 'ragdoll') return false;
    this.beginRevive();
    return true;
  }

  /* ═══════════════════════ TRANSISI INTERNAL ═══════════════════════ */

  private enterStumble(ivx: number, ivz: number, mag: number) {
    copyWorldPose(this.entryPose, this.curWorldPose);
    const hMag = Math.hypot(ivx, ivz) || 1;
    this.stumbleDirX = ivx / hMag;
    this.stumbleDirZ = ivz / hMag;
    this.stumbleMag = clamp(mag / Math.max(this.config.ragdollImpulseMin, 1), 0.45, 1.0);
    // Dorong kecepatan aktual badan sehingga Locomotion otomatis melangkah cepat menangkap keseimbangan CoM!
    this.loco.vx += ivx * 0.88;
    this.loco.vz += ivz * 0.88;
    this.rig.face.setExpression('surprise', 0.9);
    this.state = 'stumble';
    this.stateTimer = 0;
    this.stateDuration = 0.52;
  }

  private launchJumpFromGround(
    x: number,
    z: number,
    groundY: number,
    vx: number,
    vz: number,
    heading: number
  ) {
    this.readRoot(this.root);
    const jump = this.jumpVelocity(x, z, groundY, vx, vz, heading);
    this.pendingJumpOpts = null;
    this.takeoffVy = jump.vy;
    this.styleJump(jump);
    // Knees up when the feet have to clear an edge.
    const top = this.stepJump?.y ?? (jump.destY > groundY ? jump.destY : groundY);
    this.style.tuck = smoothstep(0.15, 0.5, top - groundY);
    this.launch.speed = Math.hypot(jump.vx, jump.vz);
    this.launch.turn = this.launch.from = wrapAngle(this.root.yaw - jump.heading);
    this.flightP = 0;
    this.airX = x;
    this.airY = groundY;
    this.airZ = z;
    this.airVx = jump.vx;
    this.airVy = jump.vy;
    this.airVz = jump.vz;
    this.airHeading = jump.heading;
    this.airPhase = 0;
    this.fallApexY = groundY;
    this.actualFallDistance = 0;
    this.isJumpAir = true;
    this.coyoteTimer = 0;
    this.state = 'airborne';
    this.stateTimer = 0;
    this.runOn({ limbs: 26, hips: 9, height: 12, damping: 1 });
    this.rig.face.setExpression('focus', 0.65);
  }

  private styleJump(jump: { vx: number; vy: number; vz: number; heading: number }) {
    const { jumpMinVelY: lo, jumpMaxVelY: hi } = this.config;
    this.style.power = clamp((jump.vy - lo) / (hi - lo), 0, 1);
    this.style.travel = this.style.leap
      ? smoothstep(1.2, 4.6, Math.hypot(jump.vx, jump.vz))
      : clamp((jump.vx * Math.sin(jump.heading) + jump.vz * Math.cos(jump.heading)) / 2.6, 0, 1);
    this.style.tuck = this.style.stall = 0;
  }

  /** Velocity and heading of the pending jump if it left the ground here and now. */
  private jumpVelocity(x: number, z: number, groundY: number, vx: number, vz: number, heading: number) {
    const opts = this.pendingJumpOpts ?? {};
    const g = this.config.gravity;
    let destY = groundY;

    let vy: number;
    if (opts.height !== undefined && opts.height > 0.04) {
      vy = Math.sqrt(2 * g * opts.height);
    } else {
      // A button held right up to take-off always gives the whole jump, however short the last step was.
      const pwr = opts.power !== undefined ? clamp(opts.power, 0, 1) : this.jumpHeld ? 1 : clamp(this.jumpCharge, 0, 1);
      vy = lerp(this.config.jumpMinVelY, this.config.jumpMaxVelY, pwr);
    }

    let jvx = vx;
    let jvz = vz;
    if (opts.toX !== undefined && opts.toZ !== undefined) {
      // Hitung durasi terbang balistik eksak ke tinggi tanah tujuan agar mendarat presisi!
      destY = this.loco.terrain.heightAt(opts.toX, opts.toZ, groundY + (vy * vy) / (2 * g));
      const disc = vy * vy - 2 * g * (destY - groundY);
      const flightT = disc > 0.01 ? (vy + Math.sqrt(disc)) / g : (2 * vy) / g;
      jvx = clamp((opts.toX - x) / Math.max(0.22, flightT), -7.5, 7.5);
      jvz = clamp((opts.toZ - z) / Math.max(0.22, flightT), -7.5, 7.5);
      heading = Math.hypot(jvx, jvz) > 0.1 ? Math.atan2(jvx, jvz) : heading;
    } else {
      // Bila pemain menekan arah gerak (`cmd.mode === 'vel'`) tepat di depan platform sedang (di mana `vx/vz` sempat tertahan dinding),
      // pulihkan dorongan maju alami searah input agar kaki yang sudah melampaui puncak platform mendarat mulus di atasnya!
      if (this.loco.cmd.mode === 'vel') {
        const cmdSp = Math.hypot(this.loco.cmd.vx, this.loco.cmd.vz);
        if (cmdSp > 0.25) {
          const ux = this.loco.cmd.vx / cmdSp;
          const uz = this.loco.cmd.vz / cmdSp;
          const along = jvx * ux + jvz * uz;
          const minLeapHoriz = Math.min(cmdSp, 2.4);
          if (along < minLeapHoriz) {
            jvx += ux * (minLeapHoriz - along);
            jvz += uz * (minLeapHoriz - along);
          }
          if (Math.hypot(vx, vz) < 0.25) heading = Math.atan2(ux, uz);
        }
      }
      const sp = Math.hypot(jvx, jvz);
      if (sp > 0.35) {
        const boost = this.config.jumpForwardBoost * smoothstep(0.4, 4.2, sp);
        jvx += (jvx / sp) * boost;
        jvz += (jvz / sp) * boost;
      }
    }

    return { vx: jvx, vy, vz: jvz, heading, destY };
  }

  private enterEdgeFall() {
    this.absorb.t = -1;
    this.readRoot(this.root);
    const sn = Math.sin(this.loco.heading);
    const cs = Math.cos(this.loco.heading);
    const z0 = (this.curWorldPose.ankle[0].x - this.loco.x) * sn + (this.curWorldPose.ankle[0].z - this.loco.z) * cs;
    const z1 = (this.curWorldPose.ankle[1].x - this.loco.x) * sn + (this.curWorldPose.ankle[1].z - this.loco.z) * cs;
    this.leadLegIdx = z0 >= z1 ? 0 : 1;

    this.airX = this.loco.x;
    this.airY = this.loco.groundS.value;
    this.airZ = this.loco.z;
    this.airVx = this.loco.vx;
    this.airVy = 0;
    this.airVz = this.loco.vz;
    this.airHeading = this.loco.heading;
    this.airPhase = 0;
    this.takeoffVy = 0;
    this.lastGroundedY = this.loco.groundS.value;
    this.fallApexY = this.airY;
    this.actualFallDistance = 0;
    this.isJumpAir = false;
    this.coyoteTimer = this.config.coyoteTime;
    this.state = 'airborne';
    this.stateTimer = 0;
    this.runOn({ limbs: 13, hips: 9, height: 12, damping: 1 });
    this.rig.face.setExpression('surprise', 0.85);
  }

  private enterRagdoll(extraImpulse: THREE.Vector3, hitPoint?: THREE.Vector3, fatal = false) {
    this.traversal = null;
    this.stepJump = undefined;
    if (this.state === 'airborne') {
      _baseVel.set(this.airVx, this.airVy, this.airVz);
    } else {
      _baseVel.set(this.loco.vx, 0, this.loco.vz);
    }
    this.ragdoll.activate(
      this.curWorldPose,
      this.hasPrevPose ? this.prevWorldPose : null,
      1 / 120,
      _baseVel,
      extraImpulse,
      hitPoint
    );
    this.fatal = fatal;
    this.ragdollRestWait = 0;
    this.state = 'ragdoll';
    this.stateTimer = 0;
    this.loco.stopCommand();
    this.rig.face.setExpression(fatal ? 'sad' : 'shock', 1.0);
  }

  private beginRevive() {
    this.ragdoll.writeToWorldPose(this.loco.terrain, this.curWorldPose);
    const info = this.ragdoll.detectRestOrientation();
    this.restOrientation = info.orientation;
    this.fatal = false;
    this.reviveCtrl.begin(
      this.curWorldPose,
      info.orientation,
      info.heading,
      info.sideSign,
      this.loco.terrain,
      this.config.reviveDuration
    );
    this.loco.handoffFromExternal({
      x: this.reviveCtrl.standX,
      z: this.reviveCtrl.standZ,
      y: this.reviveCtrl.standGroundY,
      vx: 0,
      vz: 0,
      heading: this.reviveCtrl.standHeading,
    });
    this.rig.face.setExpression('focus', 0.7);
    this.state = 'revive';
    this.stateTimer = 0;
  }

  private startPostBlend(dur: number) {
    copyWorldPose(this.postBlendFrom, this.curWorldPose);
    this.postBlendDur = dur;
    this.postBlendTimer = 0;
  }

  /* ═══════════════════════ UPDATE PER TICK TETAP (1/120 s) ═══════════════════════ */

  step(dt: number, dynColliders?: DynamicCollider[], faceTime?: number) {
    copyWorldPose(this.prevWorldPose, this.curWorldPose);
    this.hasPrevPose = true;
    this.tick = dt;
    Object.assign(this.rootBefore, this.root);
    if (this.state !== 'jump_anticipation') this.loco.rush = 1;

    this.loco.ledgeDropThreshold = this.config.ledgeDropThreshold;

    if (dynColliders && dynColliders.length > 0 && this.state !== 'ragdoll') {
      const px = this.curWorldPose.pelvis.x;
      const py = this.curWorldPose.pelvis.y;
      const pz = this.curWorldPose.pelvis.z;
      const myVx = this.state === 'airborne' ? this.airVx : this.loco.vx;
      const myVy = this.state === 'airborne' ? this.airVy : 0;
      const myVz = this.state === 'airborne' ? this.airVz : this.loco.vz;

      for (const dc of dynColliders) {
        // Jarak 3D eksak antara segmen kapsul badan-kepala karakter (pelvis..headC) dan objek bergerak (bola/batang/piston)!
        let cx = dc.x;
        let cy = dc.y;
        let cz = dc.z;
        const bodyLoY = py - 0.14;
        const bodyHiY = this.curWorldPose.headC.y + 0.12;
        const bodyRefY = clamp(cy, bodyLoY, bodyHiY);
        if (dc.x2 !== undefined && dc.y2 !== undefined && dc.z2 !== undefined) {
          const sx = dc.x2 - dc.x;
          const sy = dc.y2 - dc.y;
          const sz = dc.z2 - dc.z;
          const l2 = sx * sx + sy * sy + sz * sz;
          const t = l2 > 1e-8 ? clamp(((px - dc.x) * sx + (bodyRefY - dc.y) * sy + (pz - dc.z) * sz) / l2, 0, 1) : 0;
          cx = dc.x + sx * t;
          cy = dc.y + sy * t;
          cz = dc.z + sz * t;
        }
        const closestBodyY = clamp(cy, bodyLoY, bodyHiY);
        const dx = px - cx;
        const dy = closestBodyY - cy;
        const dz = pz - cz;
        const charR = 0.25;
        const minR = charR + dc.radius;
        const d3D = Math.hypot(dx, dy, dz);
        if (d3D < minR) {
          const dXZ = Math.hypot(dx, dz);
          const nx = dXZ > 1e-4 ? dx / dXZ : Math.sin(this.loco.heading);
          const nz = dXZ > 1e-4 ? dz / dXZ : Math.cos(this.loco.heading);
          const objVx = dc.vx ?? 0;
          const objVy = dc.vy ?? 0;
          const objVz = dc.vz ?? 0;
          const objSpd = Math.hypot(objVx, objVy, objVz);
          const rvx = objVx - myVx;
          const rvy = objVy - myVy;
          const rvz = objVz - myVz;
          const closing = Math.max(rvx * nx + rvz * nz, objSpd * 0.88);
          const penXZ = Math.max(0, minR - d3D);

          // 1) Aturan #3: saat melompat / di udara, tersenggol objek/karakter lain selalu memicu ragdoll!
          if (this.state === 'airborne' || this.state === 'jump_anticipation') {
            const pushSpd = Math.max(2.4, closing + 1.1);
            this.enterRagdoll(
              _impVec.set(nx * pushSpd + objVx * 0.45, clamp(rvy * 0.35 + 0.15, -0.3, 0.65), nz * pushSpd + objVz * 0.45),
              _hitPt.set(cx, cy, cz)
            );
            break;
          }

          // Dorong posisi karakter keluar dari volume objek padat agar TIDAK PERNAH nembus (baik saat bola laju maupun pelan!)
          if (penXZ > 0) {
            let pushX = this.loco.x + nx * (penXZ + 0.015);
            let pushZ = this.loco.z + nz * (penXZ + 0.015);
            if (this.loco.terrain.solids.length > 0) {
              const sc = this.loco.terrain.collideCircle(pushX, pushZ, 0.37, _colTmp, this.loco.groundS.value);
              pushX = sc.x;
              pushZ = sc.z;
            }
            const ec = this.loco.terrain.collideElevatedBoxes(pushX, pushZ, 0.37, this.loco.groundS.value, GAIT.maxClimb, _colTmp);
            this.loco.x = ec.x;
            this.loco.z = ec.z;
            this.curWorldPose.pelvis.x = this.loco.x;
            this.curWorldPose.pelvis.z = this.loco.z;
          }

          // 2) Hantaman cepat dari bola bandul / piston / palang (>= 3.2 m/s) → terpental Ragdoll searah ayunan objek!
          const ragThresh = Math.min(this.config.ragdollImpulseMin, 3.2);
          if (closing >= ragThresh) {
            const impX = objSpd > 0.8 ? objVx * 0.72 + nx * closing * 0.48 : nx * closing * 1.05;
            const impZ = objSpd > 0.8 ? objVz * 0.72 + nz * closing * 0.48 : nz * closing * 1.05;
            this.enterRagdoll(
              _impVec.set(impX, clamp(0.22 + Math.max(0, objVy) * 0.25, 0.12, 0.75), impZ),
              _hitPt.set(cx, cy, cz)
            );
            break;
          } else if (closing >= this.config.stumbleImpulseMin) {
            this.applyImpact({
              vx: nx * closing * 1.08 + objVx * 0.25,
              vy: 0.15,
              vz: nz * closing * 1.08 + objVz * 0.25,
              hitPoint: [cx, cy, cz],
            });
            break;
          } else {
            // 3) Kontak pelan (mis. jalan menabrak bola bandul saat titik balik ayunan): dorong mundur prosedural 0% nembus!
            const pushSp = Math.max(1.15, closing + 0.75);
            this.loco.applyBodyPush(nx * pushSp + objVx * 0.35, nz * pushSp + objVz * 0.35);
          }
        }
      }
    }

    // Climbing, rolling and the ragdoll take the body over as it is.
    if (this.state === 'traversal' || this.state === 'ragdoll' || this.state === 'revive'
      || (this.state === 'landing' && this.landingVariant !== 'light')) this.settled();

    switch (this.state) {
      case 'traversal':
        this.stepTraversal(dt);
        break;
      case 'grounded':
        this.stepGrounded(dt, faceTime);
        break;
      case 'stumble':
        this.stepStumble(dt, faceTime);
        break;
      case 'jump_anticipation':
        this.stepJumpAnticipation(dt, faceTime);
        break;
      case 'airborne':
        this.stepAirborne(dt, faceTime);
        break;
      case 'landing':
        this.stepLanding(dt, faceTime);
        break;
      case 'ragdoll':
        this.stepRagdoll(dt, dynColliders, faceTime);
        break;
      case 'revive':
        this.stepRevive(dt, faceTime);
        break;
    }
    this.readRoot(this.root);
  }

  private stepGrounded(dt: number, faceTime?: number) {
    this.loco.step(dt);
    this.rig.update(dt, faceTime);

    if (this.loco.lastWallHitSpeed >= this.config.wallSlamSpeedMin) {
      const wn = this.loco.lastWallNormal;
      this.enterRagdoll(
        _impVec.set(wn.x * this.loco.lastWallHitSpeed * 0.42, 0.35, wn.z * this.loco.lastWallHitSpeed * 0.42),
        _hitPt.set(this.loco.x - wn.x * 0.2, this.loco.pelvisY + 0.25, this.loco.z - wn.z * 0.2)
      );
      this.ragdoll.writeToWorldPose(this.loco.terrain, this.curWorldPose);
      this.syncLocoRootToWorldPose(this.curWorldPose);
      writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);
      return;
    }

    captureWorldPose(this.loco, this.rig, this.curWorldPose);
    if (this.absorb.t >= 0) this.absorbLanding(dt);
    if (this.loco.steppedOffLedge) {
      this.enterEdgeFall();
      return;
    }

    if (this.postBlendDur > 0 && this.postBlendTimer < this.postBlendDur) {
      this.postBlendTimer += dt;
      const k = smoothstep(0, 1, this.postBlendTimer / this.postBlendDur);
      blendWorldPoses(this.postBlendFrom, this.curWorldPose, k, this.outPose);
      copyWorldPose(this.curWorldPose, this.outPose);
      writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);
      if (this.postBlendTimer >= this.postBlendDur) this.postBlendDur = 0;
    }
  }

  /** Stumble / Hit Reaction ekspresif: whiplash torso searah benturan + tangan menangkap keseimbangan + langkah pemulihan CoM. */
  private stepStumble(dt: number, faceTime?: number) {
    this.stateTimer += dt;
    this.loco.step(dt);
    this.rig.update(dt, faceTime);

    if (this.loco.steppedOffLedge) {
      captureWorldPose(this.loco, this.rig, this.curWorldPose);
      this.enterEdgeFall();
      return;
    }

    captureWorldPose(this.loco, this.rig, this.livePose);
    const u = clamp(this.stateTimer / this.stateDuration, 0, 1);
    // Serangan cepat (0..0.24) diikuti pemulihan redam lambat (0.24..1.0) — terlihat benar-benar terdorong berat!
    const env = (u < 0.24 ? smoothstep(0, 0.24, u) : 1 - smoothstep(0.24, 1.0, u)) * this.stumbleMag;

    copyWorldPose(this.synthPose, this.livePose);
    this.synthPose.pelvis.y -= 0.13 * env;

    const sn = Math.sin(this.loco.heading);
    const cs = Math.cos(this.loco.heading);
    _fwd.set(sn, 0, cs);
    _left.set(cs, 0, -sn);

    const pushFwd = this.stumbleDirX * sn + this.stumbleDirZ * cs;
    const pushLeft = this.stumbleDirX * cs - this.stumbleDirZ * sn;
    _eul.set(0.56 * pushFwd * env, -0.22 * pushLeft * env, -0.46 * pushLeft * env, 'YXZ');
    this.synthPose.torsoQ.multiply(_qLocal.setFromEuler(_eul));
    _eul.set(-0.26 * pushFwd * env, 0, 0.18 * pushLeft * env, 'YXZ');
    this.synthPose.headQ.multiply(_qLocal.setFromEuler(_eul));
    rebuildDerivedJoints(this.synthPose);

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      // Kaki tetap menapak mengikuti langkah pemulihan Locomotion, lutut menekuk menahan guncangan
      _pole.copy(_fwd).addScaledVector(_left, side * 0.08).normalize();
      solveTwoBone(
        this.synthPose.hip[i],
        this.livePose.ankle[i],
        DIM.thigh,
        DIM.shin,
        _pole,
        this.synthPose.knee[i],
        this.synthPose.ankle[i]
      );
      this.synthPose.toe[i].copy(this.livePose.toe[i]);

      // Tangan terlempar menyeimbangkan melawan arah jatuh
      _target
        .copy(this.synthPose.shoulder[i])
        .addScaledVector(_fwd, (-0.28 * pushFwd + (i === 0 ? 0.12 : -0.08)) * env + 0.06 * (1 - env))
        .addScaledVector(_left, side * (0.15 + 0.24 * env))
        .addScaledVector(_up, -0.42 + 0.28 * env);
      _pole.copy(_left).multiplyScalar(side * 0.65).addScaledVector(_fwd, -0.55).normalize();
      solveTwoBone(
        this.synthPose.shoulder[i],
        _target,
        DIM.upperArm,
        DIM.foreArm,
        _pole,
        this.synthPose.elbow[i],
        this.synthPose.hand[i]
      );
    }
    rebuildDerivedJoints(this.synthPose);

    copyWorldPose(this.curWorldPose, this.synthPose);
    if (this.absorb.t >= 0) this.absorbLanding(dt);
    writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);

    if (u >= 1) {
      this.rig.face.setExpression('neutral', 1);
      this.state = 'grounded';
    }
  }

  /**
   * Countermovement Jump (CMJ) Otentik di Tanah:
   *  - Turun: pelvis merendah, dada condong maju, kedua tangan mengayun ke BELAKANG pinggul.
   *  - Tolakan: kaki melurus lewat ujung jari sampai panggul bergerak secepat lepas landas, tangan mengayun MAJU-ATAS.
   *  - Sambil jalan atau lari: tolakan satu kaki. Irama langkah diatur supaya kaki itu menapak dan mendorong tepat waktu.
   */
  private stepJumpAnticipation(dt: number, faceTime?: number) {
    this.stateTimer += dt;
    if (this.jumpHeld) {
      this.jumpCharge = Math.min(1.0, this.jumpCharge + dt / Math.max(0.06, this.config.jumpHoldWindow));
    }

    const T = this.stateDuration, t = this.stateTimer;
    const { contact, low } = this.push;
    const loco = this.loco, { leap } = this.style;
    if (this.pushLeg !== null) loco.rush = lerp(loco.rush, loco.takeoffRush(this.pushLeg, contact - t + dt, T - t + dt), 0.4);
    loco.step(dt);
    this.rig.update(dt, faceTime);
    captureWorldPose(loco, this.rig, this.livePose);
    this.readRoot(this.root);

    // The pose in which the toes leave the ground, if they did so here.
    const live = this.livePose, goal = this.goalPose, W = this.curWorldPose;
    const ground = loco.groundS.value;
    const jump = this.jumpVelocity(loco.x, loco.z, ground, loco.vx, loco.vz, loco.heading);
    this.styleJump(jump);
    // Letting go of the button takes some of the drive out of the push, not all at once.
    const push = this.push;
    push.vy = push.vy ? lerp(push.vy, jump.vy, 0.25) : jump.vy;
    poseJump(jumpShape(0, this.style, this.shape), this.leadLegIdx, loco.x, ground, loco.z, loco.heading, 0, goal);

    // Sink onto bent legs, then drive up and away so that the hips already have the speed of the jump at take-off.
    const sink = smoothstep(0, low, t);
    const depth = leap ? lerp(0.1, 0.05, this.style.travel) : lerp(0.13, 0.17, this.jumpCharge);
    let hipY = live.pelvis.y - Math.min(depth, 1.6 * low) * sink;
    let drive = 0, away = 0;
    if (t <= low) push.from = hipY;
    else {
      const u = (t - low) / (T - low), climb = push.vy * (T - low);
      const rise = clamp(goal.pelvis.y - 0.02 - push.from, 0.04, climb / 1.35);
      hipY = push.from + rise * Math.pow(u, Math.min(3, climb / rise));
      away = ((T - low) / 1.6) * Math.pow(u, 1.6);
      drive = smoothstep(0, 1, u);
    }

    // Out of a stride everything but the pushing leg goes over into the leap from the start, and goes on in the air.
    const over = this.pushLeg === null ? drive : smoothstep(0, Math.max(0.15, T), t);
    copyWorldPose(W, live);
    // Off both feet the weight also moves out over the toes.
    const sn = Math.sin(loco.heading), cs = Math.cos(loco.heading), out = leap ? 0 : 0.06 * drive;
    W.pelvis.set(live.pelvis.x + (jump.vx - loco.vx) * away + sn * out, hipY, live.pelvis.z + (jump.vz - loco.vz) * away + cs * out);
    _eul.set((leap ? 0.06 : 0.45) * sink, 0, 0, 'YXZ');
    W.torsoQ.multiply(_qLocal.setFromEuler(_eul)).slerp(goal.torsoQ, over);
    _eul.set(leap ? 0 : -0.16 * sink, 0, 0, 'YXZ');
    W.headQ.multiply(_qLocal.setFromEuler(_eul)).slerp(goal.headQ, over);
    rebuildDerivedJoints(W);

    _fwd.set(sn, 0, cs);
    _left.set(cs, 0, -sn);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const plant = this.feet[i], line = _midSpine;
      if (loco.legs[i].mode !== 'stance') plant.left = plant.down;
      else if (plant.pushes && !plant.left) this.plant(i, live);
      if (plant.down) {
        // Heel up over the planted toes.
        const pitch = plant.pitch + plant.heel * (1 - smoothstep(0, 0.07, t));
        const heel = lerp(pitch, Math.min(pitch, this.shape.legs[0].foot), smoothstep(0.1, 1, drive));
        ankleOverToes(plant.toe, plant.line, heel, _target, line);
        line.sub(_target);
      } else {
        _target.copy(live.ankle[i]);
        line.copy(live.toe[i]).sub(live.ankle[i]);
        if (!plant.pushes) {
          // The free leg swings into the shape of the jump, and gets there in the air if there was no time before.
          if (leap) _target.sub(live.pelvis).lerp(_tmpMid.copy(goal.ankle[i]).sub(goal.pelvis), over).add(W.pelvis);
          else _target.lerp(goal.ankle[i], over).y += 0.08 * Math.sin(Math.PI * over);
          line.lerp(_tmpMid.copy(goal.toe[i]).sub(goal.ankle[i]), over);
        }
      }
      _pole.copy(_fwd).addScaledVector(_left, side * 0.06).normalize();
      solveTwoBone(W.hip[i], _target, DIM.thigh, DIM.shin, _pole, W.knee[i], W.ankle[i], ...(drive > 0 ? LOOSE_KNEE : []));
      W.toe[i].copy(W.ankle[i]).add(line);

      // Off both feet the arms swing back and low, then through and up. At a run they rise out of the stride.
      _target.copy(live.hand[i]).sub(live.shoulder[i]);
      if (!leap) {
        _tmpMid.set(0, -0.47 * DIM.L, 0).addScaledVector(_fwd, -0.26 * DIM.L).addScaledVector(_left, side * 0.12 * DIM.L);
        _target.lerp(_tmpMid, sink);
      }
      _target.lerp(_tmpMid.copy(goal.hand[i]).sub(goal.shoulder[i]), over);
      if (!leap) _target.y -= 0.12 * Math.sin(Math.PI * drive);
      _target.add(W.shoulder[i]);
      _pole.copy(_fwd).negate().addScaledVector(_up, -0.4).addScaledVector(_left, side * 0.35).normalize();
      solveTwoBone(W.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, W.elbow[i], W.hand[i]);
    }
    rebuildDerivedJoints(W);
    this.carry.apply(W, this.root, dt);
    this.clearGround(W, this.feet.map(f => f.down));
    writeWorldPoseToRig(W, loco, this.rig);

    if (this.stateTimer > T - 0.5 * dt || loco.steppedOffLedge) {
      this.launchJumpFromGround(loco.x, loco.z, loco.groundS.value, loco.vx, loco.vz, loco.heading);
    }
  }

  /** `nearGroundReach` yang dihaluskan + dt langkah udara (lihat buildAirbornePose). */
  private airReachS = 0;
  private airDt = 1 / 120;

  private stepAirborne(dt: number, faceTime?: number) {
    if (this.stateTimer === 0) this.airReachS = 0;
    this.stateTimer += dt;
    this.airDt = dt;
    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (faceTime === undefined) this.rig.face.update(dt);
    else this.rig.face.sampleAt(faceTime);

    // Murni balistik gravitasi 9.81 m/s² (ZERO mid-air spacebar boost!)
    if (this.loco.cmd.mode === 'vel') {
      const ax = clamp((this.loco.cmd.vx - this.airVx) * 1.2, -this.config.airControlAccel, this.config.airControlAccel);
      const az = clamp((this.loco.cmd.vz - this.airVz) * 1.2, -this.config.airControlAccel, this.config.airControlAccel);
      this.airVx += ax * dt;
      this.airVz += az * dt;
    }

    const drag = Math.exp(-this.config.airDrag * dt);
    this.airVx *= drag;
    this.airVz *= drag;
    if (this.stepJump) {
      // Jarak yang tersisa setelah kaki bebas dari muka peti. Pertahankan
      // balistik vertikal dan batasi koreksi kecepatan mendatar.
      const g = this.config.gravity;
      const disc = this.airVy ** 2 + 2 * g * (this.airY - this.stepJump.y);
      const remaining = (this.airVy + Math.sqrt(Math.max(0, disc))) / g;
      if (remaining > 0) {
        this.airVx = clamp((this.stepJump.x - this.airX) / Math.max(dt, remaining), -5, 5);
        this.airVz = clamp((this.stepJump.z - this.airZ) / Math.max(dt, remaining), -5, 5);
      }
    }
    this.airVy -= this.config.gravity * dt;

    const prevX = this.airX;
    const prevZ = this.airZ;
    const prevY = this.airY;
    this.airX += this.airVx * dt;
    this.airZ += this.airVz * dt;
    this.airY += this.airVy * dt;

    if (this.airY > this.fallApexY) this.fallApexY = this.airY;

    const hSpd = Math.hypot(this.airVx, this.airVz);
    const facing = this.loco.facing;
    if (facing !== null || hSpd > 0.45) {
      const wantH = facing ?? Math.atan2(this.airVx, this.airVz);
      this.airHeading = wrapAngle(this.airHeading + wrapAngle(wantH - this.airHeading) * Math.min(1, 4.5 * dt));
    }

    const t = this.loco.terrain;
    // 1) Kolisi silinder 3D udara terhadap dinding `Solid`
    // Hanya benturan eksternal super kencang (>= wallSlamSpeedMin = 9.5 m/s, di atas sprint WASD) yang memicu ragdoll dinding!
    const hardWallSlamMin = this.config.wallSlamSpeedMin;
    if (t.solids.length || t.moving.length) {
      const col = t.collideCircle(this.airX, this.airZ, 0.37, _colTmp, this.airY);
      if (col.hit) {
        const vn = -(this.airVx * col.nx + this.airVz * col.nz);
        this.airX = col.x;
        this.airZ = col.z;
        if (vn >= hardWallSlamMin) {
          this.buildAirbornePose(this.curWorldPose);
          this.enterRagdoll(
            _impVec.set(col.nx * vn * 0.42, 0.1, col.nz * vn * 0.42),
            _hitPt.set(this.airX - col.nx * 0.2, this.curWorldPose.pelvis.y + 0.25, this.airZ - col.nz * 0.2)
          );
          this.ragdoll.writeToWorldPose(t, this.curWorldPose);
          this.syncLocoRootToWorldPose(this.curWorldPose);
          writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);
          return;
        }
        if (vn > 0) {
          this.airVx += vn * col.nx;
          this.airVz += vn * col.nz;
        }
      }
    }

    // 2) Kolisi silinder 3D udara terhadap SISI VERTIKAL semua platform (`BoxPrim`) yang puncaknya belum dilewati kaki (`airY + 0.04 < p.h`)!
    // Berlaku baik saat NAIK maupun TURUN — mustahil lompat ke sisi platform tinggi lalu menembus/teleport naik ke atapnya!
    {
      const ecol = t.collideElevatedBoxes(this.airX, this.airZ, 0.37, Math.min(prevY, this.airY), 0.04, _colTmp);
      if (ecol.hit) {
        const vn = -(this.airVx * ecol.nx + this.airVz * ecol.nz);
        const hitTop = ecol.topY ?? Infinity;
        const predictedApex =
          this.airVy > 0 ? this.airY + (this.airVy * this.airVy) / (2 * this.config.gravity) : this.airY;
        const willClearLedge = this.airVy > 0 && predictedApex >= hitTop + 0.04;

        this.airX = ecol.x;
        this.airZ = ecol.z;
        if (!willClearLedge) {
          if (vn >= hardWallSlamMin && hitTop > this.airY + 0.65) {
            this.buildAirbornePose(this.curWorldPose);
            this.enterRagdoll(
              _impVec.set(ecol.nx * vn * 0.4, 0.1, ecol.nz * vn * 0.4),
              _hitPt.set(this.airX - ecol.nx * 0.2, this.curWorldPose.pelvis.y + 0.25, this.airZ - ecol.nz * 0.2)
            );
            this.ragdoll.writeToWorldPose(t, this.curWorldPose);
            this.syncLocoRootToWorldPose(this.curWorldPose);
            writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);
            return;
          }
          if (vn > 0) {
            this.airVx += vn * ecol.nx;
            this.airVz += vn * ecol.nz;
          }
        }
      }
    }

    // 3) Swept Non-Penetration Guard terhadap tangga, tanjakan (`Ramp`), & batu (`Dome`):
    //    Jangan pernah biarkan `(airX, airZ)` menembus masuk secara horizontal ke permukaan yang lebih tinggi dari lintasan kaki!
    const maxClearY = Math.max(prevY, this.airY) + 0.06;
    let floorY = t.heightAt(this.airX, this.airZ, maxClearY + 0.2);
    if (floorY > maxClearY) {
      let lo = 0;
      let hi = 1;
      for (let iter = 0; iter < 6; iter++) {
        const mid = 0.5 * (lo + hi);
        const mx = lerp(prevX, this.airX, mid);
        const mz = lerp(prevZ, this.airZ, mid);
        if (t.heightAt(mx, mz, maxClearY + 0.2) <= maxClearY) lo = mid;
        else hi = mid;
      }
      this.airX = lerp(prevX, this.airX, lo);
      this.airZ = lerp(prevZ, this.airZ, lo);
      const predictedApex =
        this.airVy > 0 ? this.airY + (this.airVy * this.airVy) / (2 * this.config.gravity) : this.airY;
      if (predictedApex < floorY + 0.04) {
        this.airVx *= 0.2;
        this.airVz *= 0.2;
      }
      floorY = t.heightAt(this.airX, this.airZ, maxClearY + 0.2);
    }

    // 4) Deteksi pendaratan universal: mendarat mulus baik saat turun ke lantai/anak tangga di bawah (`airVy <= 0`)
    //    maupun saat melompat maju menapak ke anak tangga / tanjakan yang naik menyambut kaki (`floorY >= airY`)!
    if (this.airY <= floorY && floorY <= maxClearY + 0.02 && (this.airVy <= 0 || floorY > prevY + 0.005)) {
      this.impactSpeedY = Math.max(0, -this.airVy);
      this.airY = floorY;
      const fallDist = Math.max(0, this.fallApexY - floorY);
      this.actualFallDistance = fallDist;
      this.buildAirbornePose(this.curWorldPose);
      this.carry.apply(this.curWorldPose, this.readRoot(this.root), dt);
      this.clearGround(this.curWorldPose);
      this.handleTouchdown(floorY, fallDist);
      return;
    }

    this.airPhase += dt * (1.5 + 0.25 * Math.min(hSpd, 5));
    if (this.isJumpAir) this.trackFlight(dt);
    this.buildAirbornePose(this.curWorldPose);
    this.carry.apply(this.curWorldPose, this.readRoot(this.root), dt);
    this.clearGround(this.curWorldPose);

    this.loco.x = this.airX;
    this.loco.z = this.airZ;
    this.loco.heading = this.airHeading;
    this.loco.groundS.reset(floorY);
    this.loco.pelvisY = this.curWorldPose.pelvis.y;
    this.loco.pelvisYS.reset(this.loco.pelvisY);
    writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);
  }

  /**
   * Pose udara biomekanis nyata (tanpa kaki kaku lurus seperti paku & tanpa lengan T-pose pendek di ketiak!):
   *  - Lompat di tempat (`runBlend ≈ 0`): kaki menekuk alami di puncak (`apexTuck`) lalu menjulur siap mendarat (`landReach`);
   *    kedua lengan terayun di depan-bawah bahu saat naik dan merentang ringan serong-depan saat turun.
   *  - Lompat berlari / jatuh sambil lari (`runBlend > 0`): siluet *stride leap* atletis (lutut kaki depan terangkat maju,
   *    kaki belakang menjulur mendorong, lengan kontralateral berlawanan kaki!).
   */
  private buildAirbornePose(out: WorldPose) {
    if (!this.isJumpAir) return this.buildFallPose(out);
    const terrain = this.loco.terrain, { launch, style } = this;
    // Turn into the jump as a whole, and let the legs hang when something stops it.
    const spin = 15 * this.stateTimer;
    launch.turn = launch.from * (1 + spin) * Math.exp(-spin);
    const lost = launch.speed > 1.2 ? 1 - smoothstep(0.2, 0.6, Math.hypot(this.airVx, this.airVz) / launch.speed) : 0;
    style.stall += clamp(lost - style.stall, -6 * this.airDt, 6 * this.airDt);
    const heading = this.airHeading + launch.turn;
    jumpShape(this.flightP, style, this.shape);
    // Watch the horizon going up and the landing coming down.
    const headPitch = lerp(-0.02, 0.2, smoothstep(0.25, 0.8, this.flightP));
    poseJump(this.shape, this.leadLegIdx, this.airX, this.airY, this.airZ, heading, headPitch, out, ankle => {
      // Jaga pergelangan & telapak kaki saat melompat tetap di luar sisi dinding/platform tinggi agar tidak nembus ke atas atap!
      if (terrain.solids.length > 0) {
        const fc = terrain.collideCircle(ankle.x, ankle.z, 0.185, _colTmp, this.airY);
        ankle.x = fc.x;
        ankle.z = fc.z;
      }
      const fec = terrain.collideElevatedBoxes(ankle.x, ankle.z, 0.185, this.airY, 0.08, _colTmp);
      ankle.x = fec.x;
      ankle.z = fec.z;
    });
    out.groundY = terrain.heightAt(this.airX, this.airZ, Math.max(0, this.airY));
    // A long drop turns into a fall.
    const fall = smoothstep(-4.4, -7, this.airVy);
    if (fall > 0) {
      this.buildFallPose(this.goalPose);
      blendWorldPoses(out, this.goalPose, fall, out);
    }
  }

  /** Follow the flight to wherever the ground will be met, so that the legs are ready on time. */
  private trackFlight(dt: number) {
    const g = this.config.gravity, vy = this.airVy, terrain = this.loco.terrain;
    const until = (floor: number) => {
      const disc = vy * vy + 2 * g * (this.airY - floor);
      return Math.max(0, (vy + Math.sqrt(Math.max(0, disc))) / g);
    };
    let left = until(this.stepJump?.y ?? terrain.heightAt(this.airX, this.airZ, this.airY + 0.05));
    if (!this.stepJump) {
      const top = this.airY + (vy > 0 ? (vy * vy) / (2 * g) : 0) + 0.02;
      left = until(terrain.heightAt(this.airX + this.airVx * left, this.airZ + this.airVz * left, top));
    }
    const p = this.stateTimer / (this.stateTimer + Math.max(left, 1e-4));
    this.flightP += clamp(p - this.flightP, 0, 6 * dt);
  }

  private buildFallPose(out: WorldPose) {
    const h = this.airHeading;
    const sn = Math.sin(h);
    const cs = Math.cos(h);
    _fwd.set(sn, 0, cs);
    _left.set(cs, 0, -sn);
    _qYaw.setFromAxisAngle(_up, h);

    const hSpd = Math.hypot(this.airVx, this.airVz);
    const vy = this.airVy;
    const floorY = this.loco.terrain.heightAt(this.airX, this.airZ, Math.max(0, this.airY));
    const heightAboveFloor = Math.max(0, this.airY - floorY);

    const runBlend = smoothstep(0.85, 3.2, hSpd);
    // Kurva puncak melayang: 1 di dekat puncak (|vy| kecil), mereda saat baru lepas landas atau saat menjemput tanah
    const apexCurve = 1 - clamp(Math.abs(vy) / Math.max(2.2, this.takeoffVy * 1.15), 0, 1);
    // tinggi lantai di bawah badan bisa melompat (melintasi tepi dek/platform) → kaki "menjemput lantai" dibatasi
    // lajunya (penuh dalam ±0,17 dtk) agar lutut/pergelangan tidak menyentak dalam satu frame
    const reachTarget = vy < -0.2 ? smoothstep(0.55, 0.05, heightAboveFloor) : 0;
    const reachStep = this.airDt * 6;
    this.airReachS += clamp(reachTarget - this.airReachS, -reachStep, reachStep);
    const nearGroundReach = this.airReachS;
    const highFall = smoothstep(-4.2, -9.5, vy);

    // Kaki menekuk alami di udara (panggul sedikit lebih dekat ke telapak dibanding kaki kaku lurus), lalu melurus menjemput lantai!
    const legCompress = lerp(0.11 * apexCurve + 0.05 + 0.08 * highFall, 0.035, nearGroundReach);
    out.groundY = floorY;
    out.pelvis.set(this.airX, this.airY + IDLE_HIP_H - legCompress, this.airZ);

    // Condong torso maju proporsional laju lari + sedikit busur dari naik ke siap mendarat (TIDAK tegak kaku 0°!)
    const basePitch = lerp(0.14, 0.28, runBlend) + 0.08 * apexCurve + 0.06 * nearGroundReach - 0.06 * highFall;
    const subtleRoll = 0.045 * highFall * Math.sin(TAU * this.airPhase);
    const twist = runBlend * 0.16 * (this.leadLegIdx === 0 ? 1 : -1) * (1 - 0.5 * nearGroundReach);
    _eul.set(basePitch, twist, subtleRoll, 'YXZ');
    out.torsoQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));

    // Kepala menjaga horizon saat naik, menunduk alami memperhatikan titik pendaratan saat turun
    const headPitch = clamp(0.18 * smoothstep(0.5, -3.5, vy) - 0.08 * smoothstep(0, 2.5, vy), -0.2, 0.28);
    _eul.set(headPitch, 0, 0, 'YXZ');
    out.headQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    rebuildDerivedJoints(out);

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const isLead = i === this.leadLegIdx;

      // Offset maju-mundur & angkatan kaki:
      // - Saat lompat aktif (`isJumpAir`) sambil lari: kaki depan mengangkat lutut maju (+0.26m), kaki belakang tertinggal (-0.28m).
      // - Saat turun/jatuh dari tepi platform (`!isJumpAir`): kaki menjemput lantai secara rileks di bawah panggul (+0.13m / -0.14m,
      //   TANPA menendang ke depan-atas di udara!).
      const standZ = (isLead ? 0.04 : -0.05) + 0.06 * nearGroundReach - 0.07 * apexCurve;
      const leapFwd = this.isJumpAir ? 0.26 : 0.13;
      const leapBack = this.isJumpAir ? -0.28 : -0.14;
      const strideZ = isLead
        ? lerp(leapFwd, 0.16, nearGroundReach)
        : lerp(leapBack, -0.08, nearGroundReach);
      const pedalZ = highFall * 0.1 * Math.sin(TAU * this.airPhase + (isLead ? 0 : Math.PI));
      const zOff = lerp(standZ, strideZ, runBlend) + pedalZ;

      const standLift = (0.05 * apexCurve + (isLead ? 0.02 : 0)) * (1 - nearGroundReach);
      const baseLeadLift = this.isJumpAir ? 0.13 : 0.025;
      const baseTrailLift = this.isJumpAir ? 0.09 : 0.035;
      const strideLift = isLead ? baseLeadLift * (1 - 0.75 * nearGroundReach) : baseTrailLift * (1 - 0.5 * nearGroundReach);
      const footY = this.airY + DIM.ankleH + lerp(standLift, strideLift, runBlend);

      _target
        .set(this.airX, footY, this.airZ)
        .addScaledVector(_left, side * DIM.hipHalf * 1.04)
        .addScaledVector(_fwd, zOff);
      // Jaga pergelangan & telapak kaki saat melompat tetap di luar sisi dinding/platform tinggi agar tidak nembus ke atas atap!
      if (this.loco.terrain.solids.length > 0) {
        const fc = this.loco.terrain.collideCircle(_target.x, _target.z, 0.185, _colTmp, this.airY);
        _target.x = fc.x;
        _target.z = fc.z;
      }
      {
        const fec = this.loco.terrain.collideElevatedBoxes(_target.x, _target.z, 0.185, this.airY, 0.08, _colTmp);
        _target.x = fec.x;
        _target.z = fec.z;
      }
      _pole.copy(_fwd).addScaledVector(_left, side * 0.06).normalize();
      solveTwoBone(out.hip[i], _target, DIM.thigh, DIM.shin, _pole, out.knee[i], out.ankle[i]);

      // Sudut telapak kaki: plantarflex (menunjuk bawah) saat lepas landas, dorsiflex (siap menapak) jelang tanah!
      const footPitch = lerp(-0.28, 0.12, smoothstep(1.8, -2.2, vy));
      _target.copy(_fwd).multiplyScalar(Math.cos(footPitch)).addScaledVector(_up, Math.sin(footPitch)).normalize();
      out.toe[i].copy(out.ankle[i]).addScaledVector(_target, DIM.footLen);

      // LENGAN ALAMI:
      // - Saat lompat berdiri: ayun naik di awal lepas landas, lalu turun rileks ke samping pinggang (TIDAK kaku di depan dada!)
      // - Saat lompat berlari: ayunan kontralateral tegas melawan kaki depan!
      const contraSign = isLead ? -1 : 1;
      const vRef = Math.max(2.0, this.takeoffVy);
      const flightProg = smoothstep(vRef, -vRef, vy); // 0 = lepas landas → 0.5 = puncak → 1.0 = mendarat
      const standArmZ = lerp(0.24, -0.04, flightProg) + 0.08 * highFall;
      const standArmY = lerp(-0.22, -0.47, smoothstep(0.0, 0.72, flightProg)) + 0.22 * highFall;
      const standArmX = 0.08 + 0.07 * Math.sin(Math.PI * flightProg) + 0.14 * highFall;

      const runArmZ = contraSign > 0 ? 0.28 : -0.26;
      const runArmY = contraSign > 0 ? -0.22 : -0.36;
      const runArmX = 0.07 + 0.1 * highFall;

      const windZ = highFall * 0.14 * Math.cos(TAU * this.airPhase + (isLead ? 0 : Math.PI));
      _target
        .copy(out.shoulder[i])
        .addScaledVector(_fwd, lerp(standArmZ, runArmZ, runBlend) + windZ)
        .addScaledVector(_left, side * lerp(standArmX, runArmX, runBlend))
        .addScaledVector(_up, lerp(standArmY, runArmY, runBlend));
      // Pole siku selalu di belakang-bawah-samping agar siku menekuk anatomis!
      _pole.copy(_fwd).negate().addScaledVector(_up, -0.45).addScaledVector(_left, side * 0.38).normalize();
      solveTwoBone(out.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[i], out.hand[i]);
    }
    rebuildDerivedJoints(out);
  }

  private handleTouchdown(floorY: number, fallDist: number) {
    if (this.stepJump) {
      this.stepJump = undefined;
      if (this.loco.cmd.mode !== 'vel') this.airVx = this.airVz = 0;
    }
    const hSpd = Math.hypot(this.airVx, this.airVz);

    if (fallDist >= this.config.fatalMinFall) {
      this.lastLanding = 'fatal';
      // Momentum horizontal & vertikal penuh sudah diwariskan lewat `_baseVel` — jangan suntikkan lontaran kepala tambahan!
      this.enterRagdoll(_impVec.set(0, 0, 0), undefined, true);
      this.ragdoll.writeToWorldPose(this.loco.terrain, this.curWorldPose);
      this.syncLocoRootToWorldPose(this.curWorldPose);
      writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);
      return;
    }

    if (fallDist >= this.config.ragdollMinFall) {
      this.lastLanding = 'ragdoll';
      this.enterRagdoll(_impVec.set(0, 0, 0), undefined, false);
      this.ragdoll.writeToWorldPose(this.loco.terrain, this.curWorldPose);
      this.syncLocoRootToWorldPose(this.curWorldPose);
      writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);
      return;
    }

    if (fallDist >= this.config.heavyLandMinFall) {
      copyWorldPose(this.entryPose, this.curWorldPose);
      if (hSpd >= this.config.rollMinHorizSpeed) {
        this.landingVariant = 'roll';
        this.lastLanding = 'roll';
        this.rollTheta = 0;
        // Konversi momentum maju + sebagian energi jatuh vertikal ke laju gelinding bola terlipat!
        this.rollBaseSpeed = clamp(Math.hypot(hSpd, this.impactSpeedY * 0.28), 2.9, 5.8);
        this.stateDuration = (TAU * 0.33) / this.rollBaseSpeed;
        this.rig.face.setExpression('focus', 0.9);
      } else {
        this.landingVariant = 'heavy';
        this.lastLanding = 'heavy';
        this.stateDuration = 0.68;
        this.airVx *= 0.15;
        this.airVz *= 0.15;
        this.rig.face.setExpression('surprise', 0.9);
      }
      this.state = 'landing';
      this.stateTimer = 0;
      return;
    }

    // Out of a leap the leading foot lands and the other one swings on through.
    this.landLight(floorY, fallDist, this.isJumpAir && this.style.leap && hSpd > 0.8 ? this.leadLegIdx : undefined);
  }

  /**
   * Come down on the feet at the end of a motion from outside, such as getting off a horse, and take it up like a jump.
   * `last` is the pose at touchdown, `before` the one a tick earlier, `root` the point of the ground to go on from and
   * the speed there. On the run only the foot `stride` lands.
   */
  landFrom(before: WorldPose, last: WorldPose, root: PoseRoot, dt: number, stride?: 0 | 1) {
    const { x, y, z, yaw, vx, vy, vz } = root;
    copyWorldPose(this.prevWorldPose, before);
    copyWorldPose(this.curWorldPose, last);
    this.tick = dt;
    this.isJumpAir = false;
    Object.assign(this, { airX: x, airY: y, airZ: z, airVx: vx, airVy: vy, airVz: vz, airHeading: yaw });
    this.root = { ...root };
    this.rootBefore = { ...root, x: x - vx * dt, y: y - vy * dt, z: z - vz * dt };
    // Legs that have more to catch are stiffer, so the hips go down about as far as after a jump and are up again sooner.
    this.landLight(y, 0.5, stride, -vy / 0.35);
  }

  /** Teruskan posisi mata kaki & kecepatan aktual langsung ke Locomotion */
  private landLight(floorY: number, fallDist: number, stride?: 0 | 1, spring = 0) {
    const hSpd = Math.hypot(this.airVx, this.airVz);
    this.landingVariant = 'light';
    this.lastLanding = 'light';
    const P = this.curWorldPose;
    const pitch = [0, 0], held = [false, false];
    const above = (p: THREE.Vector3) => p.y - this.loco.terrain.heightAt(p.x, p.z, p.y + 0.15);
    const ankles = [0, 1].map(i => {
      const dir = _tmpMid.copy(P.toe[i]).sub(P.ankle[i]);
      pitch[i] = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
      const contact = pitch[i] < 0 ? P.soleToe[i] : P.soleAnkle[i];
      held[i] = (stride ?? i) === i && Math.min(above(P.soleToe[i]), above(P.soleAnkle[i])) < 0.06;
      // Landing on the toes, the heel comes down behind them.
      dir.setY(0).setLength(pitch[i] < 0 ? DIM.footLen : 0);
      return { x: contact.x - dir.x, z: contact.z - dir.z };
    });
    this.loco.handoffFromExternal({
      stride,
      x: this.airX,
      z: this.airZ,
      y: floorY,
      vx: this.airVx * 0.92,
      vz: this.airVz * 0.92,
      heading: this.airHeading,
      leftAnkle: ankles[0],
      rightAnkle: ankles[1],
    });
    this.rig.face.setExpression('neutral', 1);
    this.state = 'landing';
    this.stateTimer = 0;
    this.stateDuration = clamp(0.18 + fallDist * 0.08, 0.18, 0.28);
    // The hips keep the speed they came down with until the legs have caught them.
    const run = Math.max(smoothstep(1.2, 3.6, hSpd), stride === undefined ? 0 : 0.6);
    this.absorb = { t: 0, run, pitch, held };
    this.runOn({ limbs: lerp(12, 15, run), hips: 12, height: Math.max(spring, lerp(6.8, 12.5, run)), damping: lerp(0.56, 0.7, run) }, held);
  }

  /**
   * Taking up a light landing: the heels drop, the trunk folds over legs that give way, and the flight runs on into
   * whatever the legs do next. It only lies on top of the steps and never holds the player back.
   */
  private absorbLanding(dt: number) {
    const { run, pitch, held } = this.absorb;
    const P = this.curWorldPose, loco = this.loco;
    this.absorb.t += dt;
    const heel = 1 - smoothstep(0, 0.09, this.absorb.t);
    const planted = [false, false];
    for (let i = 0; i < 2; i++) {
      planted[i] = held[i] && loco.legs[i].mode === 'stance';
      if (!planted[i] || heel <= 0) continue;
      const dir = _tmpMid.copy(P.toe[i]).sub(P.ankle[i]);
      const now = Math.atan2(dir.y, Math.hypot(dir.x, dir.z)), foot = lerp(now, pitch[i], heel);
      dir.setY(0).normalize();
      if (foot < now) ankleOverToes(P.soleToe[i], dir, foot, P.ankle[i], P.toe[i]);
      else P.toe[i].copy(P.ankle[i]).addScaledVector(dir, Math.cos(foot) * DIM.footLen).addScaledVector(_up, Math.sin(foot) * DIM.footLen);
    }

    // The carry finds out on this first tick how low the hips came down.
    const low = this.absorb.t > dt ? -this.carry.dip : P.pelvis.y - this.prevWorldPose.pelvis.y;
    const dip = clamp(low, 0, 0.35), still = dip * (1 - run);
    P.torsoQ.multiply(_qLocal.setFromEuler(_eul.set(lerp(1.1, 0.5, run) * dip, 0, 0, 'YXZ')));
    P.headQ.multiply(_qLocal.setFromEuler(_eul.set(-0.3 * still, 0, 0, 'YXZ')));
    // Arms out in front for balance.
    _fwd.set(Math.sin(loco.heading), 0, Math.cos(loco.heading));
    _left.set(_fwd.z, 0, -_fwd.x);
    const hands = [0, 1].map(i => P.hand[i].clone().sub(P.shoulder[i])
      .addScaledVector(_fwd, 0.7 * still).addScaledVector(_up, 0.35 * still).addScaledVector(_left, (i === 0 ? 0.35 : -0.35) * still));
    rebuildDerivedJoints(P);
    hands.forEach((h, i) => P.hand[i].copy(P.shoulder[i]).add(h));
    this.carry.apply(P, this.readRoot(this.root), dt, planted);
    this.clearGround(P, planted);
    writeWorldPoseToRig(P, loco, this.rig);
    if (!this.carry.active) this.absorb.t = -1;
  }

  private stepLanding(dt: number, faceTime?: number) {
    this.stateTimer += dt;
    const u = clamp(this.stateTimer / this.stateDuration, 0, 1);

    if (this.landingVariant === 'light') {
      this.loco.step(dt);
      this.rig.update(dt, faceTime);
      captureWorldPose(this.loco, this.rig, this.curWorldPose);
      this.absorbLanding(dt);
      if (this.loco.steppedOffLedge) this.enterEdgeFall();
      else if (u >= 1) this.state = 'grounded';
      return;
    }

    if (this.landingVariant === 'heavy') {
      if (faceTime === undefined) this.rig.face.update(dt);
      else this.rig.face.sampleAt(faceTime);

      const gY = this.loco.terrain.heightAt(this.airX, this.airZ, this.airY);
      const h = this.airHeading;
      _fwd.set(Math.sin(h), 0, Math.cos(h));
      _left.set(Math.cos(h), 0, -Math.sin(h));
      _qYaw.setFromAxisAngle(_up, h);

      // Kompresi 3-Point Heavy Drop mendalam:
      // Pelvis turun hingga gY + 0.38m (-0.57m dari berdiri!) & dada condong +56° sehingga tangan kanan BENAR-BENAR menyentuh tanah!
      const comp = u < 0.26 ? smoothstep(0, 0.26, u) : u < 0.44 ? 1.0 : 1 - smoothstep(0.44, 1.0, u);
      const W = this.synthPose;
      W.groundY = gY;
      W.pelvis.set(this.airX, gY + lerp(IDLE_HIP_H, 0.38, comp), this.airZ);
      _eul.set(0.96 * comp, 0.16 * comp, -0.08 * comp, 'YXZ');
      W.torsoQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      _eul.set(0.32 * comp, 0, 0, 'YXZ');
      W.headQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
      rebuildDerivedJoints(W);

      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        // Kaki kiri maju (+0.16m), kaki kanan mundur (-0.14m) dalam kuda-kuda rendah stabil
        const stepZ = i === 0 ? 0.16 : -0.14;
        const ax = this.airX + _left.x * side * (DIM.hipHalf * 1.25) + _fwd.x * stepZ;
        const az = this.airZ + _left.z * side * (DIM.hipHalf * 1.25) + _fwd.z * stepZ;
        const ay = this.loco.terrain.heightAt(ax, az, gY) + DIM.ankleH;
        _target.set(ax, ay, az);
        _pole.copy(_fwd).addScaledVector(_left, side * 0.14).normalize();
        solveTwoBone(W.hip[i], _target, DIM.thigh, DIM.shin, _pole, W.knee[i], W.ankle[i]);
        W.toe[i].copy(W.ankle[i]).addScaledVector(_fwd, DIM.footLen);
      }

      // Tangan kanan menapak tanah tepat di depan-dalam kaki!
      const rhX = this.airX - _left.x * 0.1 + _fwd.x * 0.26;
      const rhZ = this.airZ - _left.z * 0.1 + _fwd.z * 0.26;
      const rhGround = this.loco.terrain.heightAt(rhX, rhZ, gY) + DIM.handR;
      _target.set(rhX, lerp(gY + 0.56, rhGround, comp), rhZ);
      _pole.copy(_fwd).negate().addScaledVector(_left, -0.45).normalize();
      solveTwoBone(W.shoulder[1], _target, DIM.upperArm, DIM.foreArm, _pole, W.elbow[1], W.hand[1]);

      // Tangan kiri terayun ke belakang-samping menjaga keseimbangan
      _target
        .copy(W.shoulder[0])
        .addScaledVector(_left, 0.08 + 0.18 * comp)
        .addScaledVector(_fwd, -0.26 * comp)
        .addScaledVector(_up, -0.42 + 0.12 * comp);
      _pole.copy(_fwd).negate().addScaledVector(_left, 0.45).normalize();
      solveTwoBone(W.shoulder[0], _target, DIM.upperArm, DIM.foreArm, _pole, W.elbow[0], W.hand[0]);
      rebuildDerivedJoints(W);

      blendWorldPoses(this.entryPose, W, smoothstep(0, 0.14, u), this.curWorldPose);
      this.loco.x = this.airX;
      this.loco.z = this.airZ;
      this.loco.heading = h;
      this.loco.groundS.reset(gY);
      this.loco.pelvisY = this.curWorldPose.pelvis.y;
      this.loco.pelvisYS.reset(this.loco.pelvisY);
      writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);

      if (u >= 1) {
        this.loco.handoffFromExternal({
          x: this.airX,
          z: this.airZ,
          y: gY,
          vx: 0,
          vz: 0,
          heading: h,
          leftAnkle: { x: W.ankle[0].x, z: W.ankle[0].z },
          rightAnkle: { x: W.ankle[1].x, z: W.ankle[1].z },
        });
        this.rig.face.setExpression('neutral', 1);
        this.startPostBlend(0.16);
        this.state = 'grounded';
      }
      return;
    }

    /* ─── Parkour Shoulder Roll Berbasis Fisika Menggelinding Bola (`ds = R_roll · dθ`) & Kontak Punggung Presisi ───
     * 1. Badan yang melingkar memiliki jari-jari efektif `effRollR` (~0.30..0.37 m → keliling satu putaran 1.88..2.32 m).
     *    Sudut putar `rollTheta` diintegrasikan LANGSUNG dari jarak maju aktual `actualDs / effRollR` (tanpa selip & sesuai jarak!).
     * 2. Selama fase kontak bahu-punggung-pinggul di tanah (`uRoll = 0.30..0.84`, termasuk `270° / uRoll = 0.75` saat punggung rata di bawah!),
     *    titik terendah permukaan luar kapsul punggung `StickmanView` (`torsoDepth + outline = 0.123m`) ditempelkan EKSAK menyinggung `gY`! */
    if (faceTime === undefined) this.rig.face.update(dt);
    else this.rig.face.sampleAt(faceTime);

    const effRollR = lerp(0.3, 0.37, smoothstep(2.4, 5.6, this.rollBaseSpeed));
    const OUT_T = 0.018;
    const TORSO_BACK_R = DIM.torsoR * DIM.torsoDepth + OUT_T; // 0.123m eksak permukaan luar punggung + outline tinta
    const TORSO_SIDE_R = DIM.torsoR * DIM.torsoWidth + OUT_T; // 0.147m
    const PELVIS_CAP_Y = DIM.torsoR + OUT_T;                  // 0.168m
    const CHEST_CAP_Y = DIM.torsoR * DIM.shoulderCapY + OUT_T; // 0.0555m

    const h = this.airHeading;
    _fwd.set(Math.sin(h), 0, Math.cos(h));
    _left.set(Math.cos(h), 0, -Math.sin(h));
    _qYaw.setFromAxisAngle(_up, h);

    const progress = clamp(this.rollTheta / TAU, 0, 1);
    const curRollSpd = this.rollBaseSpeed * lerp(1.04, 0.86, progress);

    const prevX = this.airX;
    const prevZ = this.airZ;
    let nx = this.airX + _fwd.x * curRollSpd * dt;
    let nz = this.airZ + _fwd.z * curRollSpd * dt;
    let hitWall = false;
    if (this.loco.terrain.solids.length > 0) {
      const col = this.loco.terrain.collideCircle(nx, nz, 0.37, _colTmp, this.airY);
      if (col.hit) {
        nx = col.x;
        nz = col.z;
        hitWall = true;
      }
    }
    {
      const ecol = this.loco.terrain.collideElevatedBoxes(nx, nz, 0.37, this.airY, GAIT.maxClimb, _colTmp);
      if (ecol.hit) {
        nx = ecol.x;
        nz = ecol.z;
        hitWall = true;
      }
    }
    const gNext = this.loco.terrain.heightAt(nx, nz, this.airY);
    if (this.airY - gNext > this.config.ledgeDropThreshold) {
      // Bila berguling melewati bibir tebing curam, masuk ke state jatuh alami (bukan snap turun ke dasar!)
      this.loco.x = nx;
      this.loco.z = nz;
      this.loco.vx = _fwd.x * curRollSpd;
      this.loco.vz = _fwd.z * curRollSpd;
      this.loco.groundS.reset(this.airY);
      captureWorldPose(this.loco, this.rig, this.curWorldPose);
      this.enterEdgeFall();
      return;
    }
    if (gNext - this.airY <= GAIT.maxClimb) {
      this.airX = nx;
      this.airZ = nz;
      this.airY = gNext;
    }

    const actualDs = Math.hypot(this.airX - prevX, this.airZ - prevZ);
    // Bila menabrak tembok di tengah gulingan kencang hingga berhenti, hentikan gulingan (jangan berputar di tempat!)
    if (hitWall && actualDs < 0.002) {
      if (curRollSpd >= this.config.ragdollImpulseMin) {
        this.enterRagdoll(_impVec.set(-_fwd.x * curRollSpd * 0.35, 0.1, -_fwd.z * curRollSpd * 0.35));
        return;
      }
      this.rollTheta = TAU;
    } else {
      // Hukum menggelinding bola tanpa selip: dθ = ds / R_roll!
      this.rollTheta += (actualDs > 1e-5 ? actualDs : 0.15 * dt) / effRollR;
    }

    const uRoll = clamp(this.rollTheta / TAU, 0, 1);
    const gY = this.loco.terrain.heightAt(this.airX, this.airZ, this.airY);
    const rollAngle = uRoll * TAU;
    // Pertahankan bulatan badan penuh hingga melewati fase punggung rata di bawah (uRoll = 0.75 / 270°)!
    const ballCurl = uRoll < 0.16 ? smoothstep(0, 0.16, uRoll) : 1 - smoothstep(0.8, 0.98, uRoll);
    const footTuck = uRoll < 0.18 ? smoothstep(0, 0.18, uRoll) : 1 - smoothstep(0.76, 0.94, uRoll);

    const W = this.synthPose;
    W.groundY = gY;
    _eul.set(rollAngle, 0.1 * ballCurl, 0.12 * ballCurl, 'YXZ');
    W.torsoQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));

    // Dagu menekuk penuh ke saku dada-bahu (+1.48 rad) agar bahu & punggung langsung menapak tanah tanpa terganjal bola kepala!
    _eul.set(rollAngle + 1.48 * ballCurl, -0.18 * ballCurl, 0.22 * ballCurl, 'YXZ');
    W.headQ.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));

    _localUp.set(0, 1, 0).applyQuaternion(W.torsoQ);
    _localFwd.set(0, 0, 1).applyQuaternion(W.torsoQ);
    const localLeftY = -_localUp.x * _fwd.z + _localUp.z * _fwd.x;

    // Saat bangkit di akhir gulingan (uRoll -> 1), keluar dalam kuda-kuda lari rendah atletis (bukan lompat tegak kaku!)
    const exitStandHipY = lerp(IDLE_HIP_H, IDLE_HIP_H - 0.09, smoothstep(1.5, 4.5, curRollSpd));
    const standMidY = gY + exitStandHipY + 0.5 * DIM.torsoLen;
    _midSpine.set(this.airX, lerp(standMidY, gY + effRollR, ballCurl), this.airZ);
    W.pelvis.copy(_midSpine).addScaledVector(_localUp, -0.5 * DIM.torsoLen);
    rebuildDerivedJoints(W);

    // Hitung titik terendah EKSAK dari mesh 3D kapsul punggung/bahu/panggul (ellipsoid terorientasi + outline tinta):
    // Bobot = 1.0 penuh sepanjang uRoll = 0.28..0.87 (mencakup bahu 180°, punggung tengah 240°, punggung rata 270°, hingga pinggul 312°)!
    const groundContactWeight = smoothstep(0.16, 0.28, uRoll) * (1 - smoothstep(0.87, 0.96, uRoll));
    if (groundContactWeight > 0.005) {
      const ly = localLeftY;
      const uy = _localUp.y;
      const fy = _localFwd.y;
      const extPelvis = Math.hypot(TORSO_SIDE_R * ly, PELVIS_CAP_Y * uy, TORSO_BACK_R * fy);
      const extMid = Math.hypot(TORSO_SIDE_R * ly, TORSO_BACK_R * fy);
      const extChest = Math.hypot(TORSO_SIDE_R * ly, CHEST_CAP_Y * uy, TORSO_BACK_R * fy);

      const lowPelvis = W.pelvis.y - extPelvis;
      const lowMid = 0.5 * (W.pelvis.y + W.neckBase.y) - extMid;
      const lowChest = W.neckBase.y - extChest;
      const lowTorso = Math.min(lowPelvis, lowMid, lowChest);
      const targetLowest = gY + 0.002;
      W.pelvis.y += (targetLowest - lowTorso) * groundContactWeight;
      rebuildDerivedJoints(W);
    }

    // Jaminan mutlak kepala & panggul tidak menembus lantai pada sudut transisi mana pun
    const minHeadY = gY + DIM.headR * 1.022 + 0.003;
    if (W.headC.y < minHeadY) {
      W.pelvis.y += minHeadY - W.headC.y;
      rebuildDerivedJoints(W);
    }
    if (W.pelvis.y < gY + TORSO_BACK_R) {
      W.pelvis.y = gY + TORSO_BACK_R;
      rebuildDerivedJoints(W);
    }

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const standAnkle = new THREE.Vector3(
        this.airX + _left.x * side * DIM.hipHalf + _fwd.x * (i === 0 ? 0.18 : -0.14),
        gY + DIM.ankleH,
        this.airZ + _left.z * side * DIM.hipHalf + _fwd.z * (i === 0 ? 0.18 : -0.14)
      );
      // Lutut & tumit memeluk rapat ke depan dada membentuk bola bundar
      const tuckedAnkle = W.pelvis
        .clone()
        .addScaledVector(_localFwd, 0.26)
        .addScaledVector(_localUp, 0.08)
        .addScaledVector(_left, side * DIM.hipHalf);
      _target.lerpVectors(standAnkle, tuckedAnkle, footTuck);
      if (_target.y < gY + DIM.ankleH) _target.y = gY + DIM.ankleH;
      _pole.copy(_localFwd).addScaledVector(_localUp, 0.35).addScaledVector(_left, side * 0.08).normalize();
      solveTwoBone(W.hip[i], _target, DIM.thigh, DIM.shin, _pole, W.knee[i], W.ankle[i]);
      if (W.knee[i].y < gY + 0.045) W.knee[i].y = gY + 0.045;
      W.toe[i].copy(W.ankle[i]).addScaledVector(_localFwd, DIM.footLen);
      if (W.toe[i].y < gY + 0.03) W.toe[i].y = gY + 0.03;

      const plantPhase = uRoll < 0.28 ? Math.sin((Math.PI * uRoll) / 0.28) : 0;
      const tuckedHand = W.shoulder[i]
        .clone()
        .addScaledVector(_localFwd, 0.25)
        .addScaledVector(_localUp, -0.14)
        .addScaledVector(_left, side * 0.06);
      if (plantPhase > 0.05) {
        const plantPos = new THREE.Vector3(
          this.airX + _left.x * side * 0.18 + _fwd.x * 0.24,
          gY + DIM.handR,
          this.airZ + _left.z * side * 0.18 + _fwd.z * 0.24
        );
        tuckedHand.lerp(plantPos, plantPhase);
      }
      if (tuckedHand.y < gY + DIM.handR) tuckedHand.y = gY + DIM.handR;
      _pole.copy(_left).multiplyScalar(side * 0.65).addScaledVector(_localFwd, -0.45).normalize();
      solveTwoBone(W.shoulder[i], tuckedHand, DIM.upperArm, DIM.foreArm, _pole, W.elbow[i], W.hand[i]);
    }
    rebuildDerivedJoints(W);

    blendWorldPoses(this.entryPose, W, smoothstep(0, 0.12, uRoll), this.curWorldPose);
    this.loco.x = this.airX;
    this.loco.z = this.airZ;
    this.loco.heading = h;
    this.loco.groundS.reset(gY);
    this.loco.pelvisY = this.curWorldPose.pelvis.y;
    this.loco.pelvisYS.reset(this.loco.pelvisY);
    writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);

    if (this.rollTheta >= TAU) {
      this.loco.handoffFromExternal({
        x: this.airX,
        z: this.airZ,
        y: gY,
        vx: _fwd.x * curRollSpd * 0.92,
        vz: _fwd.z * curRollSpd * 0.92,
        heading: h,
        leftAnkle: { x: W.ankle[0].x, z: W.ankle[0].z },
        rightAnkle: { x: W.ankle[1].x, z: W.ankle[1].z },
      });
      this.rig.face.setExpression('neutral', 1);
      this.startPostBlend(0.15);
      this.state = 'grounded';
    }
  }

  private stepRagdoll(dt: number, dynColliders?: DynamicCollider[], faceTime?: number) {
    this.stateTimer += dt;
    if (faceTime === undefined) this.rig.face.update(dt);
    else this.rig.face.sampleAt(faceTime);

    this.ragdoll.step(dt, this.loco.terrain, this.config, dynColliders);
    this.ragdoll.writeToWorldPose(this.loco.terrain, this.curWorldPose);
    this.syncLocoRootToWorldPose(this.curWorldPose);
    writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);

    if (this.ragdoll.settled) {
      const allowAuto = this.fatal ? this.config.autoReviveFatal : this.config.autoRevive;
      if (allowAuto) {
        this.ragdollRestWait += dt;
        const waitTarget = this.fatal ? this.config.autoReviveDelay * 2.0 : this.config.autoReviveDelay;
        if (this.ragdollRestWait >= waitTarget) {
          this.beginRevive();
        }
      }
    }
  }

  private stepRevive(dt: number, faceTime?: number) {
    this.stateTimer += dt;
    // Kunci mutlak posisi & kecepatan `Locomotion` tepat di titik bangkit (`standX, standZ`) selama seluruh animasi revive!
    // Ini mencegah bug di mana menekan WASD saat karakter sedang bangun menggeser `loco` diam-diam lalu menteleportasi karakter!
    this.loco.stopCommand();
    this.loco.x = this.reviveCtrl.standX;
    this.loco.z = this.reviveCtrl.standZ;
    this.loco.vx = 0;
    this.loco.vz = 0;
    this.loco.pushVx = 0;
    this.loco.pushVz = 0;
    this.loco.pushHoldTimer = 0;
    this.loco.heading = this.reviveCtrl.standHeading;
    this.loco.headingS.reset(this.reviveCtrl.standHeading);

    this.loco.step(dt);
    this.rig.update(dt, faceTime);
    captureWorldPose(this.loco, this.rig, this.livePose);

    const done = this.reviveCtrl.step(dt, this.livePose, this.curWorldPose);
    this.loco.x = this.curWorldPose.pelvis.x;
    this.loco.z = this.curWorldPose.pelvis.z;
    this.loco.groundS.reset(this.curWorldPose.groundY);
    this.loco.pelvisY = this.curWorldPose.pelvis.y;
    this.loco.pelvisYS.reset(this.loco.pelvisY);
    writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);

    if (done) {
      this.loco.handoffFromExternal({
        x: this.reviveCtrl.standX,
        z: this.reviveCtrl.standZ,
        y: this.reviveCtrl.standGroundY,
        vx: 0,
        vz: 0,
        heading: this.reviveCtrl.standHeading,
        leftAnkle: { x: this.curWorldPose.ankle[0].x, z: this.curWorldPose.ankle[0].z },
        rightAnkle: { x: this.curWorldPose.ankle[1].x, z: this.curWorldPose.ankle[1].z },
      });
      this.rig.face.setExpression('neutral', 1);
      this.state = 'grounded';
    }
  }

  syncLocoRootToWorldPose(wp: WorldPose) {
    this.loco.x = wp.pelvis.x;
    this.loco.z = wp.pelvis.z;
    this.loco.groundS.reset(wp.groundY);
    this.loco.pelvisY = wp.pelvis.y;
    this.loco.pelvisYS.reset(this.loco.pelvisY);
  }
}
