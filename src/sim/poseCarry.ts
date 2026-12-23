/**
 * poseCarry.ts — Lets one motion run on into the next without a cross-fade.
 *
 * At a switch (push-off, take-off, touchdown) the new motion starts at once. Whatever the body was doing differently,
 * in place and in speed, stays on top of it as an offset that dies out like a damped spring.
 */
import * as THREE from 'three';
import { DIM } from './dims';
import { solveTwoBone } from './mathx';
import { rebuildDerivedJoints, type WorldPose } from './worldPose';

/** What a pose is measured from: the point of the ground or of the flight path below it, and its velocity. */
export interface PoseRoot { x: number; y: number; z: number; yaw: number; vx: number; vy: number; vz: number }
export const createPoseRoot = (): PoseRoot => ({ x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0 });

/** Spring rates (1/s) of the offsets. The hips get their own, with a damping ratio for their height. */
export interface CarryRates { limbs: number; hips: number; height: number; damping: number }

// Pelvis and ankles from the root, line of the feet, hands from the shoulders, way the knees and elbows point.
const PELVIS = 0, ANKLE = 1, FOOT = 3, HAND = 5, KNEE = 7, ELBOW = 9, VECS = 11;
const TORSO = 0, HEAD = 1;
/** Reach of a leg in the air, as `solveTwoBone` takes it: the knee never locks. */
export const LOOSE_KNEE = [0.985, 0.03] as const;

interface Measure { v: THREE.Vector3[]; q: [THREE.Quaternion, THREE.Quaternion] }
const createMeasure = (): Measure => ({
  v: Array.from({ length: VECS }, () => new THREE.Vector3()), q: [new THREE.Quaternion(), new THREE.Quaternion()],
});

const _up = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3();
const _line = new THREE.Vector3();
const _turn = new THREE.Quaternion();
const _q = new THREE.Quaternion();

/** Way the joint between two bones points, square to the line from one end to the other. */
function bulge(from: THREE.Vector3, joint: THREE.Vector3, to: THREE.Vector3, out: THREE.Vector3) {
  _line.subVectors(to, from).normalize();
  out.subVectors(joint, from);
  return out.addScaledVector(_line, -out.dot(_line)).normalize();
}

function measure(p: WorldPose, r: PoseRoot, out: Measure) {
  _turn.setFromAxisAngle(_up, -r.yaw);
  const at = (k: number, a: THREE.Vector3) => out.v[k].set(a.x - r.x, a.y - r.y, a.z - r.z).applyQuaternion(_turn);
  const from = (k: number, a: THREE.Vector3, b: THREE.Vector3) => out.v[k].subVectors(a, b).applyQuaternion(_turn);
  at(PELVIS, p.pelvis);
  for (let i = 0; i < 2; i++) {
    at(ANKLE + i, p.ankle[i]);
    bulge(p.hip[i], p.knee[i], p.ankle[i], out.v[KNEE + i]).applyQuaternion(_turn);
    from(FOOT + i, p.toe[i], p.ankle[i]);
    from(HAND + i, p.hand[i], p.shoulder[i]);
    bulge(p.shoulder[i], p.elbow[i], p.hand[i], out.v[ELBOW + i]).applyQuaternion(_turn);
  }
  out.q[TORSO].multiplyQuaternions(_turn, p.torsoQ);
  out.q[HEAD].multiplyQuaternions(_turn, p.headQ);
}

/** Rotation vector that takes `a` to `b`. */
function between(a: THREE.Quaternion, b: THREE.Quaternion, out: THREE.Vector3) {
  _q.copy(a).invert().premultiply(b);
  if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w);
  const s = Math.hypot(_q.x, _q.y, _q.z);
  return out.set(_q.x, _q.y, _q.z).multiplyScalar(s > 1e-7 ? (2 * Math.atan2(s, _q.w)) / s : 2);
}

/** Free swing of a damped spring from offset `x` and speed `v`. */
function ring(x: number, v: number, w: number, damping: number, t: number) {
  const fall = Math.exp(-damping * w * t);
  if (damping > 0.999) return (x + (v + w * x) * t) * fall;
  const wd = w * Math.sqrt(1 - damping * damping);
  return (x * Math.cos(wd * t) + ((v + damping * w * x) / wd) * Math.sin(wd * t)) * fall;
}

export class PoseCarry {
  /** Height of the hips over (or under) the new motion right now. */
  dip = 0;
  private stage: 'idle' | 'first' | 'second' | 'running' = 'idle';
  private t = 0;
  private rates: CarryRates = { limbs: 20, hips: 20, height: 20, damping: 1 };
  private a = createMeasure();
  private b = createMeasure();
  private fixed: readonly boolean[] = [false, false];
  private x = Array.from({ length: VECS + 2 }, () => new THREE.Vector3());
  private v = Array.from({ length: VECS + 2 }, () => new THREE.Vector3());

  get active() {
    return this.stage !== 'idle';
  }

  stop() {
    this.stage = 'idle';
    this.dip = 0;
  }

  /**
   * Switch from a motion, given by its last two poses and their roots, to one that moves with `next`.
   * `fixed` feet are where the new motion wants them from the start.
   */
  begin(
    before: WorldPose, beforeRoot: PoseRoot, last: WorldPose, lastRoot: PoseRoot, next: PoseRoot,
    dt: number, rates: CarryRates, fixed: readonly boolean[] = [false, false],
  ) {
    const { a, b, x, v } = this;
    this.rates = rates;
    this.fixed = fixed;
    this.stage = 'first';
    this.t = 0;
    measure(before, beforeRoot, a);
    measure(last, lastRoot, b);
    // Joints only turn to their new side. Carried on, a leg that is straightening would bend the wrong way.
    for (let k = 0; k < VECS; k++) v[k].subVectors(b.v[k], k < KNEE ? a.v[k] : b.v[k]);
    for (const k of [TORSO, HEAD]) between(a.q[k], b.q[k], v[VECS + k]);
    _turn.setFromAxisAngle(_up, lastRoot.yaw - next.yaw);
    for (const o of v) o.multiplyScalar(1 / dt).applyQuaternion(_turn);
    _p.set(lastRoot.vx - next.vx, lastRoot.vy - next.vy, lastRoot.vz - next.vz).applyAxisAngle(_up, -next.yaw);
    v[PELVIS].add(_p);
    v[ANKLE].add(_p);
    v[ANKLE + 1].add(_p);
    // Both roots stand at the same spot, even if a moving floor has carried one of them on in between.
    measure(last, { ...next, x: lastRoot.x, z: lastRoot.z }, b);
    for (let k = 0; k < VECS; k++) x[k].copy(b.v[k]);
  }

  /** Lay what is left of the old motion over a pose of the new one. Hips stay within reach of `planted` feet. */
  apply(pose: WorldPose, root: PoseRoot, dt: number, planted?: readonly boolean[]) {
    if (this.stage === 'idle') return;
    const { a, b, x, v, rates } = this;
    if (this.stage === 'first') {
      // The old motion runs on for one step. Only the next pose tells how fast the new one is going.
      measure(pose, root, a);
      for (let k = 0; k < VECS; k++) x[k].addScaledVector(v[k], dt).sub(a.v[k]);
      for (const k of [TORSO, HEAD]) between(a.q[k], b.q[k], x[VECS + k]).addScaledVector(v[VECS + k], dt);
      this.stage = 'second';
    } else {
      if (this.stage === 'second') {
        measure(pose, root, b);
        for (let k = 0; k < KNEE; k++) v[k].addScaledVector(_p.subVectors(b.v[k], a.v[k]), -1 / dt);
        for (const k of [TORSO, HEAD]) v[VECS + k].addScaledVector(between(a.q[k], b.q[k], _p), -1 / dt);
        this.stage = 'running';
      }
      this.t += dt;
    }
    for (let i = 0; i < 2; i++) if (this.fixed[i]) {
      for (const k of [ANKLE + i, FOOT + i]) {
        x[k].set(0, 0, 0);
        v[k].set(0, 0, 0);
      }
    }

    _turn.setFromAxisAngle(_up, root.yaw);
    const offset = (k: number, w: number, out: THREE.Vector3) =>
      out.set(ring(x[k].x, v[k].x, w, 1, this.t), ring(x[k].y, v[k].y, w, 1, this.t), ring(x[k].z, v[k].z, w, 1, this.t));
    const world = (k: number, out: THREE.Vector3) => offset(k, rates.limbs, out).applyQuaternion(_turn);
    const spin = (k: number, q: THREE.Quaternion) => {
      world(VECS + k, _p);
      const angle = _p.length();
      if (angle > 1e-7) q.premultiply(_q.setFromAxisAngle(_p.multiplyScalar(1 / angle), angle));
    };

    // Everything is taken from the pose before any of it moves.
    const legs = [0, 1].map(i => ({
      knee: world(KNEE + i, new THREE.Vector3()).add(bulge(pose.hip[i], pose.knee[i], pose.ankle[i], _p)),
      ankle: world(ANKLE + i, new THREE.Vector3()).add(pose.ankle[i]),
      foot: world(FOOT + i, new THREE.Vector3()).add(pose.toe[i]).sub(pose.ankle[i]).setLength(DIM.footLen),
      elbow: world(ELBOW + i, new THREE.Vector3()).add(bulge(pose.shoulder[i], pose.elbow[i], pose.hand[i], _p)),
      hand: world(HAND + i, new THREE.Vector3()).add(pose.hand[i]).sub(pose.shoulder[i]),
    }));
    spin(TORSO, pose.torsoQ);
    spin(HEAD, pose.headQ);
    offset(PELVIS, rates.hips, _p);
    _p.y = this.dip = ring(x[PELVIS].y, v[PELVIS].y, rates.height, rates.damping, this.t);
    pose.pelvis.add(_p.applyQuaternion(_turn));
    rebuildDerivedJoints(pose);
    if (planted) {
      // Hips no higher than the planted legs are long, and slowing down before they get there.
      let over = -Infinity;
      for (let i = 0; i < 2; i++) if (planted[i]) {
        const h = pose.hip[i], f = legs[i].ankle;
        over = Math.max(over, h.y - f.y - Math.sqrt(Math.max(0.01, (0.999 * DIM.L) ** 2 - (h.x - f.x) ** 2 - (h.z - f.z) ** 2)));
      }
      if (over > -0.05) {
        pose.pelvis.y -= 0.01 * Math.log(1 + Math.exp(over / 0.01));
        rebuildDerivedJoints(pose);
      }
    }
    legs.forEach((l, i) => {
      solveTwoBone(pose.hip[i], l.ankle, DIM.thigh, DIM.shin, l.knee.normalize(), pose.knee[i], pose.ankle[i], ...(planted?.[i] ? [] : LOOSE_KNEE));
      pose.toe[i].copy(pose.ankle[i]).add(l.foot);
      solveTwoBone(pose.shoulder[i], l.hand.add(pose.shoulder[i]), DIM.upperArm, DIM.foreArm, l.elbow.normalize(), pose.elbow[i], pose.hand[i]);
    });
    rebuildDerivedJoints(pose);
    if (this.t * Math.min(rates.limbs, rates.hips, rates.damping * rates.height) > 7) this.stop();
  }
}
