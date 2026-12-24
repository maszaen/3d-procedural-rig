/**
 * rig.ts — Solver anggota tubuh: kaki, tangan, kepala, dan torso.
 *
 * Harmoni kontralateral murni:
 *  - Puntiran bahu (twist) dan ayunan tangan keduanya dikemudikan langsung oleh selisih posisi
 *    maju-mundur aktual kedua kaki (footZ[0] − footZ[1]) yang di-gate oleh kecepatan maju searah hadap:
 *      * Kaki kiri maju (+Z) ⇒ Bahu kanan memutar maju (+twist) DAN Tangan kanan mengayun maju,
 *        sementara Bahu kiri & Tangan kiri mengayun ke belakang (100% sinkron sefase!).
 *      * Saat berputar di tempat (forwardSpeed ≈ 0), ayunan tangan otomatis tenang (0°), tanpa sentakan.
 */
import * as THREE from 'three';
import { DIM } from './dims';
import { FaceRig } from './face';
import { Locomotion, V_WALK_MAX } from './locomotion';
import { Spring, clamp, lerp, smoothstep, wrapAngle, solveTwoBone, TAU } from './mathx';

export type LimbName = 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg';

export interface LimbSpec {
  weight?: number;
  blendTime?: number;
  pitch?: number;
  abduct?: number;
  flex?: number;
  target?: [number, number, number];
  space?: 'body' | 'world';
  footPitch?: number;
}
export interface HeadSpec {
  weight?: number;
  blendTime?: number;
  yaw?: number;
  pitch?: number;
  roll?: number;
  lookAt?: [number, number, number];
}

interface Ovr<T> {
  spec: T | null;
  target: number;
  w: number;
  blend: number;
  we: number;
}
const mkOvr = <T,>(): Ovr<T> => ({ spec: null, target: 0, w: 0, blend: 0.25, we: 0 });

export interface Pose {
  pelvis: THREE.Vector3;
  neckBase: THREE.Vector3;
  torsoQ: THREE.Quaternion;
  hip: [THREE.Vector3, THREE.Vector3];
  knee: [THREE.Vector3, THREE.Vector3];
  ankle: [THREE.Vector3, THREE.Vector3];
  soleAnkle: [THREE.Vector3, THREE.Vector3];
  soleHeel: [THREE.Vector3, THREE.Vector3];
  soleToe: [THREE.Vector3, THREE.Vector3];
  toe: [THREE.Vector3, THREE.Vector3];
  heel: [THREE.Vector3, THREE.Vector3];
  shoulder: [THREE.Vector3, THREE.Vector3];
  /**
   * Kuk bahu (bentuk ┐): titik-titik dunia dari pangkal tersembunyi di bawah kepala → mendatar di atas tepi badan →
   * menikung membulat → mulai batang lengan atas. Titik terakhir = awal batang lengan atas yang terlihat.
   */
  yoke: [THREE.Vector3[], THREE.Vector3[]];
  elbow: [THREE.Vector3, THREE.Vector3];
  hand: [THREE.Vector3, THREE.Vector3];
  neckTop: THREE.Vector3;
  headC: THREE.Vector3;
  headQ: THREE.Quaternion;
  torsoPitch: number;
  torsoRoll: number;
  torsoTwist: number;
  thighPitch: [number, number];
  kneeFlex: [number, number];
  elbowFlex: [number, number];
}
const V = () => new THREE.Vector3();
const V2 = (): [THREE.Vector3, THREE.Vector3] => [V(), V()];

/** jumlah titik kuk bahu (1 pangkal + kurva tikungan) */
export const YOKE_N = 8;
/** jari-jari pembulatan sudut luar bahu (m) */
const YOKE_RC = 0.06;
/** pangkal sudut bahu: sedikit masuk ke tepi badan (tersembunyi), BUKAN menjalar ke leher */
const YOKE_INNER = DIM.torsoR * DIM.torsoWidth - DIM.limbR;
/** titik awal lengkung bahu sedikit di atas sudut bahu (tetap di bawah puncak badan) */
const YOKE_RISE = 0.035;
const AX = new THREE.Vector3(1, 0, 0);
const deg = Math.PI / 180;

export class Rig {
  /** wajah prosedural (mata, alis, mulut, ucapan AIUEO) — diperbarui tiap tick tetap */
  readonly face = new FaceRig();
  loco: Locomotion;
  pose: Pose = {
    pelvis: V(),
    neckBase: V(),
    torsoQ: new THREE.Quaternion(),
    hip: V2(),
    knee: V2(),
    ankle: V2(),
    soleAnkle: V2(),
    soleHeel: V2(),
    soleToe: V2(),
    toe: V2(),
    heel: V2(),
    shoulder: V2(),
    yoke: [Array.from({ length: YOKE_N }, () => new THREE.Vector3()), Array.from({ length: YOKE_N }, () => new THREE.Vector3())],
    elbow: V2(),
    hand: V2(),
    neckTop: V(),
    headC: V(),
    headQ: new THREE.Quaternion(),
    torsoPitch: 0,
    torsoRoll: 0,
    torsoTwist: 0,
    thighPitch: [0, 0],
    kneeFlex: [0, 0],
    elbowFlex: [0, 0],
  };

  ovr: Record<LimbName, Ovr<LimbSpec>> = {
    leftArm: mkOvr(),
    rightArm: mkOvr(),
    leftLeg: mkOvr(),
    rightLeg: mkOvr(),
  };
  headOvr: Ovr<HeadSpec> = mkOvr();

  private armSwing = [new Spring(), new Spring()];
  private armFlex = [new Spring(), new Spring()];
  private gaitArmGate = new Spring();
  private swayS = new Spring();
  private twistS = new Spring();
  private closingHipS = new Spring();
  private supShift = 0;
  private strafeYawS = new Spring();
  private strafeRollS = new Spring();
  private strafeLeadS = new Spring();
  private armHangS = new Spring();
  private legExtS = new Spring(0.99998);
  private legSpanS = new Spring(0.00018);
  private liftSm = [new Spring(), new Spring()];
  private soleClearY = [0, 0];
  private footTurn = [0, 0];
  private placed = -1;
  private reach = [0, 0];
  private footZ = [0, 0];

  constructor(loco: Locomotion) {
    this.loco = loco;
    this.update(1 / 120);
  }

  /**
   * Crossfade antar POSE: blending bobot (gerak otomatis ↔ pose) sudah ada, tetapi pergantian pose A → B saat bobot
   * sudah penuh membuat lengan/kepala MELOMPAT dalam satu frame. Bila spesifikasi berubah besar, siku+tangan
   * (ruang lokal torso) & rotasi kepala diblend ease-in-out dari posisi frame sebelumnya.
   */
  private armXf = [0, 1].map(() => ({ pending: false, t: 1, dur: 0.35, fromH: new THREE.Vector3(), fromE: new THREE.Vector3(), lastH: new THREE.Vector3(), lastE: new THREE.Vector3(), has: false }));
  private headXf = { pending: false, t: 1, dur: 0.45, from: new THREE.Quaternion(), last: new THREE.Quaternion(), has: false };
  private static limbJump(a: LimbSpec | null, b: LimbSpec) {
    if (!a) return false;
    if (!!a.target !== !!b.target || (a.space ?? 'body') !== (b.space ?? 'body')) return true;
    if (a.target && b.target) return Math.hypot(a.target[0] - b.target[0], a.target[1] - b.target[1], a.target[2] - b.target[2]) > 0.1;
    return Math.abs((a.pitch ?? 0) - (b.pitch ?? 0)) > 15 || Math.abs((a.abduct ?? 0) - (b.abduct ?? 0)) > 15 || Math.abs((a.flex ?? 0) - (b.flex ?? 0)) > 20;
  }
  private static headJump(a: HeadSpec | null, b: HeadSpec) {
    if (!a) return false;
    if (!!a.lookAt !== !!b.lookAt) return true;
    if (a.lookAt && b.lookAt) return Math.hypot(a.lookAt[0] - b.lookAt[0], a.lookAt[1] - b.lookAt[1], a.lookAt[2] - b.lookAt[2]) > 0.5;
    return Math.abs((a.yaw ?? 0) - (b.yaw ?? 0)) > 15 || Math.abs((a.pitch ?? 0) - (b.pitch ?? 0)) > 12;
  }

  setLimb(name: LimbName, spec: LimbSpec) {
    const o = this.ovr[name];
    const ai = name === 'leftArm' ? 0 : name === 'rightArm' ? 1 : -1;
    if (ai >= 0 && o.we > 0.05 && Rig.limbJump(o.spec as LimbSpec | null, spec)) {
      const xf = this.armXf[ai];
      xf.pending = true;
      xf.dur = Math.max(0.3, (spec.blendTime ?? 0.25) * 1.4);
    }
    o.spec = { ...spec };
    o.target = clamp(spec.weight ?? 1, 0, 1);
    o.blend = Math.max(0.01, spec.blendTime ?? 0.25);
  }
  clearLimb(name: LimbName, blendTime = 0.3) {
    const o = this.ovr[name];
    o.target = 0;
    o.blend = Math.max(0.01, blendTime);
  }
  setHead(spec: HeadSpec) {
    const o = this.headOvr;
    if (o.we > 0.05 && Rig.headJump(o.spec as HeadSpec | null, spec)) {
      this.headXf.pending = true;
      this.headXf.dur = Math.max(0.35, (spec.blendTime ?? 0.25) * 1.3);
    }
    o.spec = { ...spec };
    o.target = clamp(spec.weight ?? 1, 0, 1);
    o.blend = Math.max(0.01, spec.blendTime ?? 0.25);
  }
  clearHead(blendTime = 0.3) {
    this.headOvr.target = 0;
    this.headOvr.blend = Math.max(0.01, blendTime);
  }
  clearAll(blendTime = 0.3) {
    (Object.keys(this.ovr) as LimbName[]).forEach((k) => this.clearLimb(k, blendTime));
    this.clearHead(blendTime);
  }

  reactionSummary(): string {
    const notes: string[] = [];
    if (this.ovr.leftLeg.we > 0.05 || this.ovr.rightLeg.we > 0.05) {
      notes.push('Hip support shift and torso compensation');
    }
    if (this.ovr.leftArm.we > 0.05 || this.ovr.rightArm.we > 0.05) {
      notes.push('Shoulder twist and reaching lean');
    }
    if (this.headOvr.we > 0.05) {
      notes.push('Sympathetic chest and shoulder rotation');
    }
    return notes.length ? notes.join(' / ') : '100% automatic from the body motion';
  }

  private stepOvr<T>(o: Ovr<T>, dt: number) {
    const rate = 1 / o.blend;
    o.w += clamp(o.target - o.w, -rate * dt, rate * dt);
    o.we = smoothstep(0, 1, o.w);
    if (o.w <= 1e-4 && o.target === 0) {
      o.spec = null;
      o.w = 0;
      o.we = 0;
    }
  }

  private toLocal(wx: number, wz: number, out: THREE.Vector3) {
    const L = this.loco;
    const dx = wx - L.x;
    const dz = wz - L.z;
    const c = Math.cos(L.heading);
    const s = Math.sin(L.heading);
    out.x = dx * c - dz * s;
    out.z = dx * s + dz * c;
  }
  private toWorldXZ(lx: number, lz: number) {
    const L = this.loco;
    const c = Math.cos(L.heading);
    const s = Math.sin(L.heading);
    return { x: L.x + lx * c + lz * s, z: L.z - lx * s + lz * c };
  }

  private tA = V();
  private tB = V();
  private tC = V();
  private tD = V();
  private tE = V();
  private tq = new THREE.Quaternion();
  private te = new THREE.Euler();

  update(dt: number, faceTime?: number) {
    if (faceTime === undefined) this.face.update(dt);
    else this.face.sampleAt(faceTime);
    const L = this.loco;
    const P = this.pose;
    for (const k of Object.keys(this.ovr) as LimbName[]) this.stepOvr(this.ovr[k], dt);
    this.stepOvr(this.headOvr, dt);

    const v = L.speed;
    const signedFwd = L.forwardSpeed;
    const absFwd = Math.abs(signedFwd);
    const fwdDirSign = signedFwd >= -0.05 ? 1 : -0.65;
    const runB = smoothstep(V_WALK_MAX * 0.85, V_WALK_MAX * 1.35, v);
    // The arms stay up through a stop or a reversal and only sink once it is over.
    const runArm = Math.max(runB, L.runHold);
    const aim = L.aimWeight;
    const fwdGate = smoothstep(0.08, 0.55, absFwd);
    // duduk: panggul mundur ke atas dudukan (telapak kaki tetap di depan)
    const sitE = L.sitS * L.sitS * (3 - 2 * L.sitS);
    const support = L.restSupport;
    const rest = L.restWeight;
    const wall = support?.kind === 'wall' ? rest : 0;
    const seated = rest - wall;
    const crouch = L.stanceCrouchS;
    const still = 1 - smoothstep(0.08, 0.9, v);
    const breath = Math.sin(L.time * 1.55);
    const crouchIdle = crouch * still;
    const hipBack = (support?.back ?? 0) * rest + crouch * (lerp(0.072, 0.112, still) - 0.035 * L.crouchRest);
    const pelvis = P.pelvis.set(L.sway + 0.033 * wall + 0.036 * crouchIdle, L.pelvisY, -0.2 * sitE - hipBack);
    const lateralWalk = L.aimSideWalk;
    const footX = L.legs[0].ankle.x - L.legs[1].ankle.x;
    const footZ = L.legs[0].ankle.z - L.legs[1].ankle.z;
    const sidestep = L.aimSidestep;
    let leadWeight = 0;
    let closingHip = 0;
    let strafeYaw = 0;
    if (lateralWalk > 0) {
      // Shift over the forward foot as the other passes behind it. Use the
      // actual footprints so reversing the input won't instantly swap sides.
      const look = L.heading + L.aimLookYaw;
      const cs = Math.cos(look), sn = Math.sin(look);
      const spread = footX * cs - footZ * sn;
      const stagger = footX * sn + footZ * cs;
      // The rear hip follows its own foot back during the closing step.
      // Use the actual swing so a key reversal can't swap hips mid-stride.
      const rear = L.legs[stagger > 0 ? 1 : 0];
      if (rear.mode === 'swing') {
        const phase = smoothstep(0.02, 0.60, rear.s) * smoothstep(1, 0.70, rear.s);
        closingHip = rear.side * phase * smoothstep(0.06, 0.24, Math.abs(stagger));
      }
      // At a walk the rear hip stays with its foot for the whole step: furthest
      // back while the feet are crossed, nearly square as the lead foot opens.
      strafeYaw = -clamp(stagger / 0.2, -1, 1) * clamp(0.20 - 0.27 * spread, 0, 0.32);
      leadWeight = lateralWalk * smoothstep(0.78, 0.01, spread) * clamp(stagger / 0.26, -1, 1);
      // Shift in depth only. A sideways offset here would brake the visible
      // body on every closing step even at constant movement speed.
      const depth = 0.036 * Math.abs(leadWeight);
      pelvis.x += depth * Math.sin(L.aimLookYaw);
      pelvis.z += depth * Math.cos(L.aimLookYaw);
    }
    const closing = this.closingHipS.update(closingHip, 30, dt);
    const sideYaw = lerp(0.21 * closing, this.strafeYawS.update(strafeYaw, 30, dt), sidestep);

    // Hitung kemiringan seluruh badan (whole-body bank dari tumpuan kaki -> panggul -> dada -> kepala)
    // sebelum IK kaki agar posisi sendi panggul kiri/kanan 100% selaras miring badan (TIDAK patah di pinggang!)
    // Letting go of a planted foot must not kick the trunk over in a single tick.
    const supWant = clamp(L.legs[0].support - L.legs[1].support, -1, 1);
    const supDiff = this.supShift += clamp(supWant - this.supShift, -30 * dt, 30 * dt);
    const hipRoll = lerp(0.034, 0.042, runB) * supDiff * fwdGate;
    const rollMax = 0.22 + 0.09 * L.runHold;
    const preRoll = clamp(L.bankS.value * 0.98 + 0.05 * L.leanL + L.effortRoll, -rollMax, rollMax) + hipRoll - 1.5 * L.extSway;
    const prePitch = L.leanF + L.climbLean.value + L.crouchLean + L.effortPitch;
    // The hip sockets turn with the legs. A small alternating rotation carries
    // the advancing thigh forward independently of the counter-rotating chest.
    const hipStride = clamp(footZ * Math.cos(L.heading) + footX * Math.sin(L.heading), -0.7, 0.7);
    // Square up to the aim direction when the leading foot opens again.
    // Keep the movement heading independent so planted feet stay put.
    const hipYaw = lerp(this.twistS.value, -0.13 * hipStride, aim);
    const hipDip = leadWeight * lerp(0.02 + 0.09 * Math.abs(closing), 0.06, sidestep);
    // The trunk rides over whichever foot carries it, and tips slightly into
    // a start, stop or reversal. The arms hang from it and trail behind.
    const gaze = L.heading + L.aimLookYaw;
    const sideV = L.vx * Math.cos(gaze) - L.vz * Math.sin(gaze);
    const sideWant = L.vdx * Math.cos(gaze) - L.vdz * Math.sin(gaze);
    const push = sidestep * clamp((sideWant - sideV) / 1.6, -1, 1);
    const strafeRoll = this.strafeRollS.update(0.05 * sidestep * supDiff + 0.05 * push, 15, dt);
    const armHang = this.armHangS.update(-1.3 * strafeRoll - 0.10 * push, 11, dt);
    const leadDir = this.strafeLeadS.update(L.strafeDir, 14, dt);
    this.te.set(prePitch, lerp(hipYaw, L.aimLookYaw + sideYaw, lateralWalk), -preRoll - hipDip, 'YXZ');
    this.tq.setFromEuler(this.te);

    /* ═════════ KAKI ═════════ */
    const legOvr: LimbName[] = ['leftLeg', 'rightLeg'];
    const footR = DIM.limbR * 0.95;
    const soleDrop = Math.max(0, DIM.ankleH - footR);
    // Ekstensi maksimum lutut kontinu C¹:
    //  - Idle (`moveGate = 0`): `0.99998` -> LUTUT LURUS MANUSIA (~1.0°, berdiri tegak alami!)
    //  - Jalan (`runB = 0`): `0.9988` -> heel-strike & mid-stance lurus bersih (~6°–8°) tanpa sentakan singularitas 0°
    //  - Lari (`runB = 1`): `0.9946` -> dorongan atletis mocap (~13°–15°) & kecepatan sudut lutut 100% mulus!
    const moveGate = L.state === 'moving' ? smoothstep(0.04, 0.35, v) : 0;
    const targetMaxExt = lerp(0.9992, lerp(0.9978, 0.9922, runB), moveGate);
    const targetSpan = lerp(0.0038, lerp(0.0085, 0.0185, runB), moveGate);
    const curMaxExt = this.legExtS.update(targetMaxExt, 18, dt);
    const curSoftSpan = this.legSpanS.update(targetSpan, 18, dt);

    for (let i = 0; i < 2; i++) {
      const leg = L.legs[i];
      const side = leg.side;
      const hip = P.hip[i].set(side * DIM.hipHalf, 0, 0).applyQuaternion(this.tq).add(pelvis);
      const ankle = this.tA;
      this.toLocal(leg.ankle.x, leg.ankle.z, ankle);
      ankle.y = leg.ankle.y;
      // On a high seat the shins hang below the knees, independent of where
      // collision made the actor stop. Keep feet planted on ordinary chairs.
      if (support?.kind === 'seat') {
        const hipY = support.surfaceY + DIM.torsoR;
        const hang = seated * smoothstep(0.60, 0.80, hipY - leg.planted.y);
        ankle.z = lerp(ankle.z, pelvis.z + DIM.thigh + side * 0.034, hang);
        ankle.y += hang * Math.max(0, hipY - DIM.shin - 0.055 - ankle.y);
      }
      let pitch = leg.pitch;
      const yawLimit = 0.65 + 0.8 * aim;
      const footYaw = clamp(wrapAngle(leg.yaw - L.heading), -yawLimit, yawLimit);
      if (this.placed !== L.placed) this.footTurn[i] = footYaw;
      // Turning right round, this angle flips from one side to the other. The foot and knee swing across instead.
      let yawRel = this.footTurn[i] += clamp(footYaw - this.footTurn[i], -16 * dt, 16 * dt);
      if (side < 0 && crouchIdle > 0) {
        // Pivot the unloading heel around the toe already on the ground.
        const next = lerp(pitch, -0.78, crouchIdle);
        const ds = Math.sin(next) - Math.sin(pitch);
        const dc = Math.cos(next) - Math.cos(pitch);
        const shift = -ds * soleDrop - dc * DIM.footLen;
        ankle.x += Math.sin(yawRel) * shift;
        ankle.z += Math.cos(yawRel) * shift;
        ankle.y += dc * soleDrop - ds * DIM.footLen;
        pitch = next;
      }

      const floorSit = support?.kind === 'floor' ? seated : 0;
      let poleYaw = yawRel * 0.5 + side * (0.14 * crouch + 0.10 * seated + (side > 0 ? 0.45 : 0.16) * floorSit);
      // Turning at a run both knees are bent at once. Keep them from pointing across each other.
      const across = -side * poleYaw - 0.06;
      if (across > 0) poleYaw += side * 0.8 * across * runB * (1 - aim);
      // Track the foot through the whole step. Turning the trailing knee
      // away from the toes as the feet pass twists the thigh outwards.
      const kneeYaw = lerp(poleYaw, yawRel * 0.8 + side * 0.06, lateralWalk);
      const pole = this.tB.set(Math.sin(kneeYaw), 0.04, Math.cos(kneeYaw)).normalize();

      const o = this.ovr[legOvr[i]];
      if (o.spec && o.we > 0) {
        const w = o.we;
        const spec = o.spec;
        const ot = this.tC;
        const op = this.tD;
        let opitch = 0;
        let oyaw = 0;
        if (spec.target) {
          if (spec.space === 'world') {
            this.toLocal(spec.target[0], spec.target[2], ot);
            ot.y = spec.target[1];
          } else ot.set(spec.target[0], spec.target[1] + L.groundS.value, spec.target[2]);
          ot.y += DIM.ankleH;
          op.set(side * 0.08, 0, 1);
          opitch = (spec.footPitch ?? 0) * deg;
        } else {
          const p = (spec.pitch ?? 0) * deg;
          const a = (spec.abduct ?? 0) * deg;
          const k = Math.max(0, spec.flex ?? 0) * deg;
          const thigh = this.tE.set(side * Math.sin(a), -Math.cos(a), 0).applyAxisAngle(AX, -p);
          const kneeP = thigh.clone().multiplyScalar(DIM.thigh).add(hip);
          const shin = thigh.clone().applyAxisAngle(AX, k);
          ot.copy(kneeP).addScaledVector(shin, DIM.shin);
          op.copy(kneeP).sub(hip);
          opitch = spec.footPitch !== undefined ? spec.footPitch * deg : -(p - k);
          oyaw = side * a * 0.5;
        }
        ankle.lerp(ot, w);
        pole.lerp(op.clone().normalize(), w).normalize();
        pitch = lerp(pitch, opitch, w);
        yawRel = yawRel + wrapAngle(oyaw - yawRel) * w;
        if (w > 0.5) {
          const wxz = this.toWorldXZ(ankle.x, ankle.z);
          leg.ankle.set(wxz.x, ankle.y, wxz.z);
          leg.yaw = L.heading + yawRel;
          leg.pitch = pitch;
        }
      } else if (leg.mode !== 'stance') {
        // Koridor anti-tabrak kontinu C∞ khusus kaki melayang (faktor 0 di s=0 & s=1 → ZERO lonjakan kecepatan!)
        // A sidestep passes in front of or behind the support foot. Pulling it
        // back into the hip corridor here would erase the fore/aft clearance.
        const arc = L.strafeTangled[i] ? 0 : Math.sin(Math.PI * clamp(leg.s, 0, 1)) * (1 - lateralWalk);
        const minMidClear = 0.032;
        if (side > 0 && ankle.x < minMidClear) ankle.x = lerp(ankle.x, minMidClear, arc);
        else if (side < 0 && ankle.x > -minMidClear) ankle.x = lerp(ankle.x, -minMidClear, arc);
      }

      this.footZ[i] = clamp(ankle.z, -0.72, 0.62);
      solveTwoBone(hip, ankle, DIM.thigh, DIM.shin, pole, P.knee[i], P.ankle[i], curMaxExt, curSoftSpan);

      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      const sy = Math.sin(yawRel);
      const cy = Math.cos(yawRel);
      const f = this.tC.set(sy * cp, sp, cy * cp);
      // Jaga batas anatomis dorsifleksi pergelangan kaki (>= 58° terhadap tulang kering, 0% ANKLE_ROM_EXCEEDED!)
      const shinUp = this.tE.subVectors(P.knee[i], P.ankle[i]);
      if (shinUp.lengthSq() > 1e-6) {
        shinUp.normalize();
        const maxDot = 0.515; // cos(59°)
        const curDot = shinUp.dot(f);
        if (curDot > maxDot) {
          // Putar vektor jari kaki sedikit turun menjauhi tulang kering pada bidang sagitalnya
          const perp = this.tD.copy(f).addScaledVector(shinUp, -curDot);
          if (perp.lengthSq() > 1e-6) {
            perp.normalize();
            const sinA = Math.sqrt(1 - maxDot * maxDot);
            f.copy(shinUp).multiplyScalar(maxDot).addScaledVector(perp, sinA).normalize();
          }
        }
      }
      const downFoot = this.tD.set(f.x * f.y, -(1 - f.y * f.y), f.z * f.y);
      if (downFoot.lengthSq() > 1e-6) downFoot.normalize();
      else downFoot.set(0, -1, 0);

      P.toe[i].copy(P.ankle[i]).addScaledVector(f, DIM.footLen);
      P.heel[i].copy(P.ankle[i]).addScaledVector(f, -DIM.heelBack);

      P.soleAnkle[i].copy(P.ankle[i]).addScaledVector(downFoot, soleDrop);
      P.soleToe[i].copy(P.soleAnkle[i]).addScaledVector(f, DIM.footLen);
      P.soleHeel[i].copy(P.soleAnkle[i]).addScaledVector(f, -DIM.heelBack);

      // Jaminan pasca-IK 0.0mm penetrasi kapsul telapak + pelepasan turun C¹ mulus (`soleClearY` luruh <= 2.15 m/s):
      //  - Saat menanjak/melewati bibir: naik seketika (`0.0 mm` tembus lantai/anak tangga!).
      //  - Saat kaki belakang melewati bibir turun: meluruh mulus tanpa lonjakan 1-tick & tanpa mengangkat lutut belakang tinggi!
      if ((!o.spec || o.we < 0.01) && !leg.landOverAbyss) {
        if (L.state === 'idle') this.soleClearY[i] = 0;
        const refSoleY = Math.max(L.groundS.value, L.terrain.refY, leg.loGroundY, leg.land.y - DIM.ankleH);
        const wAnk = this.toWorldXZ(P.soleAnkle[i].x, P.soleAnkle[i].z);
        const wToe = this.toWorldXZ(P.soleToe[i].x, P.soleToe[i].z);
        const gAnk = L.terrain.heightAt(wAnk.x, wAnk.z, refSoleY);
        const gToe = L.terrain.heightAt(wToe.x, wToe.z, refSoleY);
        const penAnk = gAnk - refSoleY <= 0.56 ? gAnk - (P.soleAnkle[i].y - footR) : 0;
        const penToe = gToe - refSoleY <= 0.56 ? gToe - (P.soleToe[i].y - footR) : 0;
        const maxPen = Math.max(0, penAnk, penToe);
        if (maxPen >= this.soleClearY[i]) {
          this.soleClearY[i] = maxPen;
        } else {
          this.soleClearY[i] = Math.max(maxPen, this.soleClearY[i] - 2.15 * dt);
        }
        if (this.soleClearY[i] > 1e-4) {
          ankle.y = Math.max(ankle.y, P.ankle[i].y) + this.soleClearY[i] + 5e-4;
          solveTwoBone(hip, ankle, DIM.thigh, DIM.shin, pole, P.knee[i], P.ankle[i], curMaxExt, curSoftSpan);
          P.toe[i].copy(P.ankle[i]).addScaledVector(f, DIM.footLen);
          P.heel[i].copy(P.ankle[i]).addScaledVector(f, -DIM.heelBack);
          P.soleAnkle[i].copy(P.ankle[i]).addScaledVector(downFoot, soleDrop);
          P.soleToe[i].copy(P.soleAnkle[i]).addScaledVector(f, DIM.footLen);
          P.soleHeel[i].copy(P.soleAnkle[i]).addScaledVector(f, -DIM.heelBack);
        }
      } else {
        this.soleClearY[i] = 0;
      }

      P.thighPitch[i] = Math.atan2(P.knee[i].z - hip.z, hip.y - P.knee[i].y);

      const u1 = this.tE.copy(P.knee[i]).sub(hip).normalize();
      const u2 = this.tA.copy(P.ankle[i]).sub(P.knee[i]).normalize();
      P.kneeFlex[i] = Math.acos(clamp(u1.dot(u2), -1, 1));

      const wxz = this.toWorldXZ(P.ankle[i].x, P.ankle[i].z);
      const gY = L.terrain.heightAt(wxz.x, wxz.z);
      leg.ext.w = o.spec ? o.we : 0;
      leg.ext.groundY = gY;
      leg.ext.lift = Math.max(0, P.ankle[i].y - DIM.ankleH - gY);
    }
    this.placed = L.placed;

    /* ═════════ REAKSI KAKI → BADAN ═════════ */
    const liftL = this.liftSm[0].update(L.legs[0].ext.w * Math.min(L.legs[0].ext.lift, 0.5), 8, dt);
    const liftR = this.liftSm[1].update(L.legs[1].ext.w * Math.min(L.legs[1].ext.lift, 0.5), 8, dt);
    const swayT = clamp(0.2 * (liftR - liftL), -0.07, 0.07);
    L.extSway = this.swayS.update(swayT, 8, dt);
    let kick = 0;
    for (let i = 0; i < 2; i++) kick += L.legs[i].ext.w * Math.max(0, P.thighPitch[i] - 0.25);

    // Bahu bergerak berlawanan dengan langkah kaki. Putaran dada mengikuti jarak kedua kaki.
    const gaitNod = L.state === 'moving' ? lerp(0.014, 0.018, runB) * fwdGate * Math.sin(Math.PI * 4 * L.psi) : 0;
    const twistSignal = clamp(this.footZ[0] - this.footZ[1], -0.75, 0.75);
    // Antisipasi dada/bahu atas-ke-bawah: begitu niat belok muncul (`intentLeadS`), bahu mulai memuntir searah tujuan mendahului panggul!
    const chestIntentLead = clamp(L.intentLeadS.value * 0.14, -0.17, 0.17);
    const turnTwistLead = clamp(L.turnRateS.value * 0.026 + chestIntentLead, -0.2, 0.2) * fwdGate;
    let twist = clamp(lerp(0.24, 0.32, runB) * twistSignal * fwdGate + turnTwistLead, -0.3, 0.3);
    // Let the shoulders follow part of the step while the eyes track the camera.
    twist = lerp(twist, lerp(0.48, 0.7, runB) * twist + clamp(0.62 * L.aimLookYaw, -0.72, 0.72), aim);
    twist = lerp(twist, 0.24 * sideYaw, lateralWalk);
    // duduk: paha terangkat BUKAN tendangan (jangan tarik dada ke belakang); dudukan tanpa sandaran → condong ke depan
    let tPitch = L.leanF + L.climbLean.value + L.crouchLean + L.effortPitch + gaitNod - 0.35 * kick * (1 - sitE) + L.seatLean * sitE;
    tPitch -= aim * (0.75 - 0.32 * runB) * (L.leanF + gaitNod);
    // Shift the trunk forward as the hips travel back, then settle over the support.
    tPitch += 0.24 * wall + (support?.kind === 'floor' ? 0.12 : 0.18) * seated
      + 0.24 * Math.sin(Math.PI * seated) + 0.012 * breath * Math.max(crouchIdle, rest);
    const turnRoll = clamp(L.bankS.value * 0.98 + 0.05 * L.leanL + L.effortRoll, -rollMax, rollMax);
    const tRoll = turnRoll + hipRoll + strafeRoll - 1.5 * L.extSway + 0.045 * wall - 0.021 * crouch * still;
    twist += 0.065 * wall + 0.032 * crouch * still;

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      tPitch += 0.18 * this.reach[i];
      twist += -side * 0.35 * this.reach[i];
    }

    const ho = this.headOvr;
    let hOvrYaw = 0;
    let hOvrPitch = 0;
    let hOvrRoll = 0;
    if (ho.spec) {
      if (ho.spec.lookAt) {
        const t = this.tC;
        this.toLocal(ho.spec.lookAt[0], ho.spec.lookAt[2], t);
        const hx = t.x - L.sway;
        const hy = ho.spec.lookAt[1] - (L.pelvisY + DIM.torsoLen + DIM.neck + DIM.headR);
        hOvrYaw = Math.atan2(hx, t.z);
        hOvrPitch = Math.atan2(hy, Math.hypot(hx, t.z));
      } else {
        hOvrYaw = (ho.spec.yaw ?? 0) * deg;
        hOvrPitch = (ho.spec.pitch ?? 0) * deg;
        hOvrRoll = (ho.spec.roll ?? 0) * deg;
      }
      twist += 0.25 * ho.we * clamp(hOvrYaw, -1.2, 1.2);
      tPitch += -0.15 * ho.we * hOvrPitch;
    }
    this.twistS.update(twist, 28, dt);
    // Apply the camera reference outside the spring so the chest doesn't
    // lag behind the aim when the feet change direction.
    twist = this.twistS.value + lateralWalk * L.aimLookYaw;
    // Keep the chest over the support area on level walking strides. Don't
    // apply the walking limit to intentional crouches, climbs or planted reaches.
    if (L.state==='moving' && !L.crouchLean && !crouch && !rest && !sitE && !kick) {
      const limit = .075 + Math.abs(L.climbLean.value) + Math.abs(L.effortPitch);
      const walk = moveGate * (1-runB);
      tPitch = lerp(tPitch,clamp(tPitch,-limit,limit),walk);
    }
    P.torsoPitch = tPitch;
    P.torsoRoll = tRoll;
    P.torsoTwist = twist;
    this.te.set(tPitch, twist, -tRoll, 'YXZ');
    P.torsoQ.setFromEuler(this.te);
    const R = P.torsoQ;
    P.neckBase.set(0, DIM.torsoLen, 0).applyQuaternion(R).add(pelvis);

    // Ayunan lengan mengikuti fase kaki berlawanan. Siku menekuk saat beralih ke lari.
    const omniActive = L.isOmniPush;
    const rawArmGate =
      L.state === 'moving'
        ? smoothstep(0.12, 0.85, omniActive ? v : absFwd) * (1 - 0.75 * L.brakeIntensity) * Math.abs(fwdDirSign)
        : 0;
    const armGate = this.gaitArmGate.update(rawArmGate * (1 - 0.22 * aim * (1 - runB)), 14, dt);
    const bentGate = Math.max(armGate, L.runHold);
    const lateralSpeed = omniActive ? Math.sqrt(Math.max(0, v * v - signedFwd * signedFwd)) : 0;
    const strafeOut = omniActive ? smoothstep(0.15, 1.4, lateralSpeed) : 0;
    const pivotBalance = clamp(Math.abs(L.yawRate) / 8.5, 0, 1) * (1 - fwdGate);
    const brakeArmBrace = L.brakeIntensity;
    const armNames: LimbName[] = ['leftArm', 'rightArm'];
    const rootT = this.tD;
    const inv = this.tq.copy(R).invert();

    // Puncak ayunan paha datang lebih awal saat berlari. Majukan target lengan
    // sebesar keterlambatan pegas kritis, 2·atan(ω/ω₀).
    const ARM_SWING_W = 24;
    const ARM_FLEX_W = 20;
    const wGait = TAU * L.gp.f;
    const thighLead = lerp(0.026, 0.138, runB) + 0.042 * smoothstep(4, 7.5, v);
    const swingLead = thighLead + Math.atan(wGait / ARM_SWING_W) / Math.PI;
    // Saat jalan santai/normal (mocap), lengan bawah sedikit tertinggal alami seperti bandul ganda (~0.05 siklus)
    const flexLead = thighLead - 0.05 * (1 - runB) + Math.atan(wGait / ARM_FLEX_W) / Math.PI;
    // A backstep reverses the thigh sweep. Keep the opposite elbow in phase
    // with it, passing gently through neutral during a direction change.
    const armDirection = 1 - 2 * aim * smoothstep(-0.02, -0.6, signedFwd);
    const phaseWave = armDirection * Math.cos(TAU * (L.psi + swingLead));
    const flexPhaseWave = armDirection * Math.cos(TAU * (L.psi + flexLead));

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const unitWave = -side * phaseWave; // [-1 .. +1], sefase dengan paha kaki berlawanan
      const flexWave = -side * flexPhaseWave;
      // Dorongan siku ke belakang lebih besar saat berlari.
      const fwdAmp = lerp(0.32, 0.38, runArm);
      const backAmp = lerp(0.36, 0.73, runArm);
      // jongkok: ayunan kecil, tangan maju dekat lutut; mengendap: siku menekuk ke depan, ayunan minim (menjaga keseimbangan)
      const kC = L.stanceCrouchS;
      const kS = L.stanceSneakS;
      let contraSignal = (unitWave >= 0 ? unitWave * fwdAmp : unitWave * backAmp) * armGate * (1 - 0.26 * kC) * (1 - 0.72 * kS);
      const loose = sidestep * (1 - kC) * (1 - kS);
      if (loose > 0) {
        // Nothing drives a full fore-aft swing in a sidestep. The arms hang
        // relaxed and a little back; the one beside the crossing leg moves
        // most, forward as that leg goes behind.
        const cycle = L.legs[L.strafeDir < 0 ? 1 : 0].q + Math.atan(wGait / ARM_SWING_W) / Math.PI;
        const crossing = 0.5 - 0.5 * clamp(side * leadDir, -1, 1);
        const wave = lerp(0.055 * Math.cos(TAU * (cycle - 0.79)), 0.10 * Math.cos(TAU * (cycle - 0.54)), crossing);
        contraSignal = lerp(contraSignal, (wave - 0.33) * armGate, loose);
      }

      // Saat ngerem keras, buka sedikit ke samping-belakang rileks (BUKAN angkat dua tangan tinju di depan dada!)
      const turnBalance = aim * still * side * clamp(L.yawRate * 0.035, -0.14, 0.14);
      const swingT = contraSignal + turnBalance - 0.12 * brakeArmBrace + lerp(0.22, 0.42, runB) * tPitch - 0.24 * bentGate * runArm
        + (0.12 + side * 0.15 * still) * kC + 0.3 * kS + wall * (0.17 + side * 0.06);
      const th = this.armSwing[i].update(swingT, ARM_SWING_W, dt);

      // Jalan (mocap suit): lengan jatuh panjang & rileks (~7.5° hampir lurus di belakang → ~19.5° tekuk lembut di depan, ~4° saat idle!)
      const walkFlexTarget =
        armGate * (0.13 + 0.21 * smoothstep(-0.6, 0.85, flexWave)) + 0.075 * (1 - armGate) + 0.08 * pivotBalance;
      // Tekuk siku saat tangan maju, buka sedikit saat melewati panggul.
      const runFwdT = smoothstep(-0.65, 0.75, flexWave);
      const runFlexTarget = bentGate * lerp(1.36, 1.98, runFwdT) + 0.1 * (1 - bentGate);
      const turnBalanceAbd = 0.04 * clamp(Math.abs(L.bankS.value) / 0.18, 0, 1);
      let flexTarget = clamp(lerp(walkFlexTarget, runFlexTarget, runArm) + 0.16 * brakeArmBrace, 0.06, 2.02);
      const crouchFlex = lerp(0.55 + side * 0.14 * still, 1.18 + 0.27 * flexWave, smoothstep(0.9, 2.8, v));
      if (loose > 0) flexTarget = lerp(flexTarget, 0.46, loose * armGate);
      flexTarget = lerp(lerp(flexTarget, crouchFlex, kC), 1.25, kS) + wall * (side > 0 ? 0.33 : 0.62);
      const flex = this.armFlex[i].update(flexTarget + 0.12 * aim * (1 - kS) * (1 - runB), ARM_FLEX_W, dt);
      const abd =
        0.092 +
        0.024 * armGate +
        0.105 * runArm * bentGate +
        0.2 * L.runTurn +
        turnBalanceAbd +
        0.06 * pivotBalance +
        0.11 * strafeOut +
        0.2 * brakeArmBrace +
        0.05 * kC +
        0.17 * kS +
        side * armHang;
      P.elbowFlex[i] = flex;

      rootT.set(side * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0);
      const up = this.tA.set(side * Math.sin(abd), -Math.cos(abd), 0).applyAxisAngle(AX, -th);
      const fore = this.tB.copy(up).applyAxisAngle(AX, -flex);
      const inwardTuck = lerp(0.05, 0.33, runB) * smoothstep(0.15, 1.25, flex) * smoothstep(-0.38, 0.25, th);
      fore.x -= side * inwardTuck;
      fore.normalize();
      const elbowA = up.clone().multiplyScalar(DIM.upperArm).add(rootT);
      const handA = fore.clone().multiplyScalar(DIM.foreArm).add(elbowA);
      const handRest = Math.max(seated, side > 0 ? crouchIdle : 0);
      if (handRest > 0) {
        const target = this.tC;
        if (support?.kind === 'floor' && side < 0) {
          // Open palm beside and just behind the hip props up the seated trunk.
          target.set(pelvis.x - 0.25, support.surfaceY + DIM.handR, pelvis.z - 0.14);
        } else {
          target.lerpVectors(P.hip[i], P.knee[i], side > 0 ? 0.81 : 0.65);
          target.y += DIM.handR + DIM.limbR;
        }
        target.sub(pelvis).applyQuaternion(inv);
        handA.lerp(target, handRest);
        const pole = this.tA.copy(elbowA).sub(rootT).normalize();
        pole.lerp(this.tE.set(side * 0.34, -1, -0.48).normalize(), handRest);
        solveTwoBone(rootT, handA, DIM.upperArm, DIM.foreArm, pole, elbowA, handA);
      }

      const o = this.ovr[armNames[i]];
      let elbowT = elbowA;
      let handT = handA;
      this.reach[i] = 0;
      if (o.spec && o.we > 0) {
        const w = o.we;
        const spec = o.spec;
        const hO = V();
        const pO = V();
        if (spec.target) {
          if (spec.space === 'world') {
            this.toLocal(spec.target[0], spec.target[2], hO);
            hO.y = spec.target[1];
          } else hO.set(spec.target[0], spec.target[1] + L.groundS.value, spec.target[2]);
          hO.sub(pelvis).applyQuaternion(inv);
          pO.set(side * 0.3, -1, -0.25);
        } else {
          const p = (spec.pitch ?? 0) * deg;
          const a = (spec.abduct ?? 0) * deg;
          const k = Math.max(0, spec.flex ?? 0) * deg;
          const u2 = new THREE.Vector3(side * Math.sin(a), -Math.cos(a), 0).applyAxisAngle(AX, -p);
          const f2 = u2.clone().applyAxisAngle(AX, -k);
          const e2 = u2.clone().multiplyScalar(DIM.upperArm).add(rootT);
          hO.copy(f2).multiplyScalar(DIM.foreArm).add(e2);
          pO.copy(e2).sub(rootT);
        }
        const pA = elbowA.clone().sub(rootT);
        const pole = pA.normalize().lerp(pO.normalize(), w).normalize();
        handT = handA.clone().lerp(hO, w);
        elbowT = V();
        const hOut = V();
        solveTwoBone(rootT, handT, DIM.upperArm, DIM.foreArm, pole, elbowT, hOut);
        handT = hOut;
        this.reach[i] = w * clamp(hO.z - rootT.z, -0.4, 0.7);
      }
      P.shoulder[i].copy(rootT).applyQuaternion(R).add(pelvis);
      // kuk bahu: A (di bawah kepala) → B (awal tikungan) → kurva Bézier kuadrat ber-kontrol di sudut bahu → E
      {
        const dirU = this.tC.copy(elbowT).sub(rootT);
        const lenU = dirU.length();
        if (lenU > 1e-6) dirU.multiplyScalar(1 / lenU);
        else dirU.set(0, -1, 0);
        const rc = Math.min(YOKE_RC, lenU * 0.5);
        const yk = P.yoke[i];
        // P0: sisi luar lengan tepat di garis sisi badan, sedikit di bawah puncak bahu → melengkung keluar
        // (kontrol = sudut bahu rootT) → menyambung batang lengan atas (E = rootT + arah lengan · rc)
        const p0x = side * YOKE_INNER;
        const p0y = rootT.y + YOKE_RISE;
        const ex = rootT.x + dirU.x * rc;
        const ey = rootT.y + dirU.y * rc;
        const ez = rootT.z + dirU.z * rc;
        for (let k = 0; k < YOKE_N; k++) {
          const t = k / (YOKE_N - 1);
          const u = 1 - t;
          yk[k].set(
            u * u * p0x + 2 * u * t * rootT.x + t * t * ex,
            u * u * p0y + 2 * u * t * rootT.y + t * t * ey,
            u * u * rootT.z + 2 * u * t * rootT.z + t * t * ez
          );
        }
        for (const p of yk) p.applyQuaternion(R).add(pelvis);
      }
      // crossfade pose lengan (ruang lokal torso): dari posisi frame sebelumnya ke solusi baru, ease in-out
      {
        const xf = this.armXf[i];
        if (xf.pending && xf.has) {
          xf.fromH.copy(xf.lastH);
          xf.fromE.copy(xf.lastE);
          xf.t = 0;
        }
        xf.pending = false;
        if (xf.t < xf.dur) {
          xf.t += dt;
          const k = smoothstep(0, 1, Math.min(1, xf.t / xf.dur));
          handT = handT.clone().lerpVectors(xf.fromH, handT, k);
          elbowT = elbowT.clone().lerpVectors(xf.fromE, elbowT, k);
        }
        xf.lastH.copy(handT);
        xf.lastE.copy(elbowT);
        xf.has = true;
      }
      P.elbow[i].copy(elbowT).applyQuaternion(R).add(pelvis);
      P.hand[i].copy(handT).applyQuaternion(R).add(pelvis);
    }

    /* ═════════ KEPALA SELARAS GARIS PUNGGUNG + ANTISIPASI PANDANGAN SINEMATIK (HEAD LEADS TURN!) ═════════ */
    const turnGazeRate = 0.7 * L.turnRateS.value + 0.3 * L.yawRate;
    const headIntentLook = clamp(L.intentLeadS.value * 0.42, -0.48, 0.48);
    const yawAhead = clamp(turnGazeRate * 0.05 + headIntentLook, -0.52, 0.52);
    const headPitchComp = lerp(-0.94, -0.84, runB);
    this.te.set(headPitchComp * tPitch - this.face.p.pitch * deg, -0.96 * twist + yawAhead, 0.92 * tRoll + this.face.p.roll * deg, 'YXZ');
    const qRel = this.tq.setFromEuler(this.te);
    const qHeadAuto = R.clone().multiply(qRel);
    if (aim > 0) {
      this.te.set(L.aimPitch, L.aimLookYaw, 0, 'YXZ');
      qHeadAuto.slerp(this.tq.setFromEuler(this.te), aim);
    }
    if (ho.spec && ho.we > 0) {
      this.te.set(-hOvrPitch, hOvrYaw, -hOvrRoll, 'YXZ');
      const qO = new THREE.Quaternion().setFromEuler(this.te);
      qHeadAuto.slerp(qO, ho.we);
    }
    // crossfade arah kepala antar pose / titik pandang
    {
      const xf = this.headXf;
      if (xf.pending && xf.has) {
        xf.from.copy(xf.last);
        xf.t = 0;
      }
      xf.pending = false;
      if (xf.t < xf.dur) {
        xf.t += dt;
        const k = smoothstep(0, 1, Math.min(1, xf.t / xf.dur));
        qHeadAuto.copy(xf.from.clone().slerp(qHeadAuto, k));
      }
      xf.last.copy(qHeadAuto);
      xf.has = true;
    }
    P.headQ.copy(qHeadAuto);
    P.neckTop.set(0, DIM.neck, 0).applyQuaternion(R).add(P.neckBase);
    P.headC.set(0, DIM.headR, 0).applyQuaternion(P.headQ).add(P.neckTop);
  }
}
