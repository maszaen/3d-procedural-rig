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
    captureWorldPose(this.loco, this.rig, this.curWorldPose);
    copyWorldPose(this.prevWorldPose, this.curWorldPose);
    this.hasPrevPose = true;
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

    if (this.state === 'airborne') {
      this.launchJumpFromGround(this.airX, this.airZ, this.lastGroundedY, this.airVx, this.airVz, this.airHeading);
      return true;
    }

    copyWorldPose(this.entryPose, this.curWorldPose);
    this.state = 'jump_anticipation';
    this.stateTimer = 0;
    // Saat lari kencang, tolakan satu kaki lebih singkat & eksplosif (~0.11s); saat diam, countermovement penuh (~0.18s)
    const runFactor = smoothstep(1.6, 5.5, this.loco.speed);
    this.stateDuration = Math.max(0.09, this.config.jumpAnticipation * lerp(1.0, 0.58, runFactor));
    return true;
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
    const opts = this.pendingJumpOpts ?? {};
    this.pendingJumpOpts = null;
    const g = this.config.gravity;

    let vy: number;
    if (opts.height !== undefined && opts.height > 0.04) {
      vy = Math.sqrt(2 * g * opts.height);
    } else {
      const pwr = opts.power !== undefined ? clamp(opts.power, 0, 1) : clamp(this.jumpCharge, 0, 1);
      vy = lerp(this.config.jumpMinVelY, this.config.jumpMaxVelY, pwr);
    }
    this.takeoffVy = vy;

    let jvx = vx;
    let jvz = vz;
    if (opts.toX !== undefined && opts.toZ !== undefined) {
      // Hitung durasi terbang balistik eksak ke tinggi tanah tujuan agar mendarat presisi!
      const destY = this.loco.terrain.heightAt(opts.toX, opts.toZ, groundY + (vy * vy) / (2 * g));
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

    copyWorldPose(this.entryPose, this.curWorldPose);
    this.airX = x;
    this.airY = groundY;
    this.airZ = z;
    this.airVx = jvx;
    this.airVy = vy;
    this.airVz = jvz;
    this.airHeading = heading;
    this.airPhase = 0;
    this.fallApexY = groundY;
    this.actualFallDistance = 0;
    this.isJumpAir = true;
    this.coyoteTimer = 0;
    this.state = 'airborne';
    this.stateTimer = 0;
    this.rig.face.setExpression('focus', 0.65);
  }

  private enterEdgeFall() {
    copyWorldPose(this.entryPose, this.curWorldPose);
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

    if (this.loco.steppedOffLedge) {
      captureWorldPose(this.loco, this.rig, this.curWorldPose);
      this.enterEdgeFall();
      return;
    }

    captureWorldPose(this.loco, this.rig, this.curWorldPose);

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
    writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);

    if (u >= 1) {
      this.rig.face.setExpression('neutral', 1);
      this.state = 'grounded';
    }
  }

  /**
   * Countermovement Jump (CMJ) Otentik di Tanah:
   *  - Fase u = 0..0.64: Jongkok ancang-ancang (pelvis turun, dada condong maju +24°, kedua tangan mengayun ke BELAKANG pinggul).
   *  - Fase u = 0.64..1.00: Tolakan eksplosif (kaki melurus mendorong lantai lewat ujung jari kaki, kedua tangan mengayun MAJU-ATAS)!
   *  - Selama tombol lompat masih ditahan di fase ini, `jumpCharge` bertambah alami (0.35 -> 1.0) TANPA curang di udara!
   */
  private stepJumpAnticipation(dt: number, faceTime?: number) {
    this.stateTimer += dt;
    if (this.jumpHeld) {
      this.jumpCharge = Math.min(1.0, this.jumpCharge + dt / Math.max(0.06, this.config.jumpHoldWindow));
    }

    this.loco.step(dt);
    this.rig.update(dt, faceTime);

    if (this.loco.steppedOffLedge) {
      this.launchJumpFromGround(
        this.loco.x,
        this.loco.z,
        this.loco.groundS.value,
        this.loco.vx,
        this.loco.vz,
        this.loco.heading
      );
      return;
    }

    captureWorldPose(this.loco, this.rig, this.livePose);
    const u = clamp(this.stateTimer / this.stateDuration, 0, 1);
    const runBlend = smoothstep(1.2, 4.0, this.loco.speed);

    // Kurva CMJ: turun ke puncak jongkok di u=0.62, lalu melontar naik di u=0.62..1.0!
    const crouchDepth = lerp(0.16, 0.23, this.jumpCharge) * lerp(1.0, 0.58, runBlend);
    let hipOffset: number;
    let torsoLean: number;
    let armDrive: number; // -1 = ayun belakang penuh, +1 = ayun lontar maju-atas saat lepas landas!
    let heelPushLift = 0;

    if (u < 0.64) {
      const k = smoothstep(0, 0.64, u);
      hipOffset = -crouchDepth * k;
      torsoLean = 0.42 * k * lerp(1.0, 0.65, runBlend);
      armDrive = -1.0 * k;
    } else {
      const k = smoothstep(0.64, 1.0, u);
      hipOffset = lerp(-crouchDepth, 0.025, k);
      torsoLean = lerp(0.42 * lerp(1.0, 0.65, runBlend), 0.12, k);
      armDrive = lerp(-1.0, 0.95, k);
      heelPushLift = 0.035 * k; // tumit terangkat mendorong dari bola kaki tepat jelang lepas landas!
    }

    copyWorldPose(this.synthPose, this.livePose);
    this.synthPose.pelvis.y += hipOffset;
    _eul.set(torsoLean, 0, 0, 'YXZ');
    this.synthPose.torsoQ.multiply(_qLocal.setFromEuler(_eul));
    _eul.set(-0.35 * torsoLean, 0, 0, 'YXZ');
    this.synthPose.headQ.multiply(_qLocal.setFromEuler(_eul));
    rebuildDerivedJoints(this.synthPose);

    const sn = Math.sin(this.loco.heading);
    const cs = Math.cos(this.loco.heading);
    _fwd.set(sn, 0, cs);
    _left.set(cs, 0, -sn);

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      // Ujung jari kaki tetap menancap di tanah, pergelangan terangkat sedikit saat push-off akhir
      _target.copy(this.livePose.ankle[i]);
      _target.y += heelPushLift;
      _pole.copy(_fwd).addScaledVector(_left, side * 0.06).normalize();
      solveTwoBone(
        this.synthPose.hip[i],
        _target,
        DIM.thigh,
        DIM.shin,
        _pole,
        this.synthPose.knee[i],
        this.synthPose.ankle[i]
      );
      this.synthPose.toe[i].copy(this.livePose.toe[i]);

      // Saat berlari, pertahankan sebagian ayunan kontralateral; saat berdiri, kedua lengan mengayun serempak CMJ!
      const contraSign = i === this.leadLegIdx ? -1 : 1;
      const effectiveDrive = lerp(armDrive, contraSign * 0.85, runBlend * 0.65);
      // Penting: target tangan dijaga dalam jangkauan alami (< 0.48m dari bahu) dengan siku menekuk ke BELAKANG-BAWAH!
      const handZ = effectiveDrive >= 0 ? 0.28 * effectiveDrive : 0.24 * effectiveDrive;
      const handY = effectiveDrive >= 0 ? -0.34 + 0.38 * effectiveDrive : -0.44 + 0.08 * Math.abs(effectiveDrive);
      _target
        .copy(this.synthPose.shoulder[i])
        .addScaledVector(_fwd, handZ)
        .addScaledVector(_left, side * 0.06)
        .addScaledVector(_up, handY);
      _pole.copy(_fwd).negate().addScaledVector(_up, -0.35).addScaledVector(_left, side * 0.28).normalize();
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
    writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);

    if (u >= 1) {
      this.launchJumpFromGround(
        this.loco.x,
        this.loco.z,
        this.loco.groundS.value,
        this.loco.vx,
        this.loco.vz,
        this.loco.heading
      );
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
    if (hSpd > 0.45) {
      const wantH = Math.atan2(this.airVx, this.airVz);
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
      this.handleTouchdown(floorY, fallDist);
      return;
    }

    this.airPhase += dt * (1.5 + 0.25 * Math.min(hSpd, 5));
    this.buildAirbornePose(this.synthPose);
    // Saat jatuh dari tepi (`!isJumpAir`), blend lebih lembut (0.22s) agar langkah & condong terakhir menyambung organik!
    const blendDur = this.isJumpAir ? 0.085 : 0.22;
    const blendIn = smoothstep(0, blendDur, this.stateTimer);
    blendWorldPoses(this.entryPose, this.synthPose, blendIn, this.curWorldPose);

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

    // Light Landing: teruskan posisi mata kaki & kecepatan aktual langsung ke Locomotion
    this.landingVariant = 'light';
    this.lastLanding = 'light';
    copyWorldPose(this.entryPose, this.curWorldPose);
    this.loco.handoffFromExternal({
      x: this.airX,
      z: this.airZ,
      y: floorY,
      vx: this.airVx * 0.92,
      vz: this.airVz * 0.92,
      heading: this.airHeading,
      leftAnkle: { x: this.curWorldPose.ankle[0].x, z: this.curWorldPose.ankle[0].z },
      rightAnkle: { x: this.curWorldPose.ankle[1].x, z: this.curWorldPose.ankle[1].z },
    });
    this.rig.face.setExpression('neutral', 1);
    this.state = 'landing';
    this.stateTimer = 0;
    this.stateDuration = clamp(0.18 + fallDist * 0.08, 0.18, 0.28);
  }

  private stepLanding(dt: number, faceTime?: number) {
    this.stateTimer += dt;
    const u = clamp(this.stateTimer / this.stateDuration, 0, 1);

    if (this.landingVariant === 'light') {
      this.loco.step(dt);
      this.rig.update(dt, faceTime);
      if (this.loco.steppedOffLedge) {
        captureWorldPose(this.loco, this.rig, this.curWorldPose);
        this.enterEdgeFall();
        return;
      }
      captureWorldPose(this.loco, this.rig, this.livePose);

      // Kurva pegas redam cepat (turun serap beban di u=0..0.32, naik elastis u=0.32..1.0) proporsional kecepatan impak!
      const absorbAmp = clamp(0.07 + this.impactSpeedY * 0.032, 0.08, 0.21);
      const spring = u < 0.32 ? smoothstep(0, 0.32, u) : 1 - smoothstep(0.32, 1.0, u);
      const dip = absorbAmp * spring;

      copyWorldPose(this.synthPose, this.livePose);
      this.synthPose.pelvis.y -= dip;
      _eul.set(1.15 * dip, 0, 0, 'YXZ');
      this.synthPose.torsoQ.multiply(_qLocal.setFromEuler(_eul));
      _eul.set(-0.45 * dip, 0, 0, 'YXZ');
      this.synthPose.headQ.multiply(_qLocal.setFromEuler(_eul));
      rebuildDerivedJoints(this.synthPose);

      const sn = Math.sin(this.loco.heading);
      const cs = Math.cos(this.loco.heading);
      _fwd.set(sn, 0, cs);
      _left.set(cs, 0, -sn);

      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? 1 : -1;
        _pole.copy(_fwd).addScaledVector(_left, side * 0.06).normalize();
        solveTwoBone(
          this.synthPose.hip[i],
          this.livePose.ankle[i],
          DIM.thigh,
          DIM.shin,
          _pole,
          this.synthPose.knee[i],
          this.synthPose.ankle[i]
        );
        // Lengan ikut meredam sedikit ke bawah-depan saat panggul tertekan
        if (this.loco.speed < 0.8) {
          _target
            .copy(this.livePose.hand[i])
            .addScaledVector(_fwd, 0.08 * spring)
            .addScaledVector(_left, side * 0.05 * spring)
            .addScaledVector(_up, 0.06 * spring);
          _pole.copy(_fwd).negate().addScaledVector(_up, -0.4).addScaledVector(_left, side * 0.35).normalize();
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
      }
      rebuildDerivedJoints(this.synthPose);

      // pose udara → pose jalan dibaurkan sepanjang ±70% durasi pendaratan (≈4–5 frame film). Dulu 22% (±1 frame):
      // lengan/lutut menyentak 25–54 cm dalam satu frame saat mendarat dari lompatan sambil lari.
      blendWorldPoses(this.entryPose, this.synthPose, smoothstep(0, 0.7, u), this.curWorldPose);
      // selama baur, telapak pose udara bisa berada di bawah lantai → angkat kaki ke permukaan & IK ulang tungkai
      const gY = this.curWorldPose.groundY;
      for (let i = 0; i < 2; i++) {
        const wp = this.curWorldPose;
        const under = Math.max(0, gY + 0.005 - wp.toe[i].y, gY + 0.005 - wp.heel[i].y, gY + 0.06 - wp.ankle[i].y);
        if (under <= 0) continue;
        wp.toe[i].y += under;
        wp.heel[i].y += under;
        _target.copy(wp.ankle[i]);
        _target.y += under;
        _pole.copy(wp.knee[i]).sub(_tmpMid.addVectors(wp.hip[i], _target).multiplyScalar(0.5));
        if (_pole.lengthSq() < 1e-6) _pole.set(Math.sin(this.loco.heading), 0, Math.cos(this.loco.heading));
        _pole.normalize();
        solveTwoBone(wp.hip[i], _target, DIM.thigh, DIM.shin, _pole, wp.knee[i], wp.ankle[i]);
      }
      writeWorldPoseToRig(this.curWorldPose, this.loco, this.rig);

      if (u >= 1) {
        this.state = 'grounded';
      }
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
