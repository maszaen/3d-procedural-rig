/**
 * jumpPose.ts — Shapes of a jump, read off motion capture of people jumping on the spot and out of a run.
 *
 * Every row runs from take-off (first) to touchdown (last) in equal steps. Feet are measured from the pelvis and
 * hands from their shoulder, in leg lengths: z forward, y up, x outward. Angles are in degrees.
 */
import * as THREE from 'three';
import { DIM, IDLE_HIP_H } from './dims';
import { clamp, lerp, solveTwoBone } from './mathx';
import { rebuildDerivedJoints, type WorldPose } from './worldPose';

/** Off one foot, landing on the other and running on. */
const LEAP = {
  trunk: [11, 10, 7, 5, 5, 8],
  yaw: [0.2, 0.17, 0.08, 0, 0.06, 0.16],
  // The pushing leg folds up behind and passes under the hips by the landing.
  pushZ: [-0.28, -0.43, -0.42, -0.33, -0.23, -0.14],
  pushY: [-0.93, -0.74, -0.63, -0.6, -0.61, -0.62],
  pushFoot: [-50, -62, -58, -56, -54, -50],
  // The other knee drives up, then the leg opens forward and reaches for the ground.
  leadZ: [0.25, 0.43, 0.5, 0.48, 0.42, 0.28],
  leadY: [-0.52, -0.58, -0.66, -0.75, -0.86, -0.92],
  leadFoot: [-10, 14, 18, 12, 6, 5],
  // The arms are thrown up with the knee, then spread and sink until the landing.
  pushHand: [[0.38, -0.08, 0.05], [0.36, -0.16, 0.12], [0.24, -0.31, 0.22], [0.1, -0.36, 0.28], [0.08, -0.37, 0.24], [0.2, -0.3, 0.09]],
  leadHand: [[0.1, -0.22, 0.26], [0.02, -0.28, 0.32], [-0.1, -0.32, 0.36], [-0.18, -0.3, 0.38], [-0.2, -0.32, 0.32], [-0.14, -0.42, 0.18]],
};
/** Off both feet and down on both: the legs hang long, toes down, until they are needed. */
const HOP = {
  trunk: [10, 6, 3, 1, 1, 4],
  pushZ: [-0.02, -0.07, -0.1, -0.09, -0.04, 0.01],
  leadZ: [-0.02, -0.04, 0, 0.04, 0.05, 0.04],
  y: [-0.975, -0.955, -0.945, -0.945, -0.955, -0.965],
  foot: [-50, -40, -35, -31, -28, -30],
  hand: [[0.3, -0.26, 0.12], [0.24, -0.34, 0.17], [0.13, -0.45, 0.21], [0.05, -0.5, 0.23], [0.06, -0.47, 0.23], [0.15, -0.42, 0.19]],
  // Added at full forward speed: the legs trail, then swing through to land in front.
  farTrunk: [14, 12, 8, 6, 9, 14],
  farZ: [-0.2, -0.27, -0.14, 0.1, 0.27, 0.27],
  farY: [0.02, 0.05, 0.12, 0.14, 0.09, 0.06],
  farFoot: [0, 4, 10, 18, 25, 30],
};

export interface JumpStyle {
  /** Off one foot out of a stride instead of off both. */
  leap: boolean;
  /** How far the legs reach out for the speed of the jump, 0..1. */
  travel: number;
  /** Strength of the take-off, 0..1. */
  power: number;
  /** Knees pulled up in mid-flight to clear an edge, 0..1. */
  tuck: number;
  /** The jump has lost its way forward and the legs come back down under the body, 0..1. */
  stall: number;
}
interface Limb { z: number; y: number; x: number; foot: number }
export interface JumpShape {
  /** Hips over the parabola of the feet, against standing (m). */
  lift: number;
  trunk: number;
  yaw: number;
  /** [pushing leg, leading leg] */
  legs: [Limb, Limb];
  /** Arms on the side of the same legs. */
  hands: [Limb, Limb];
}
const limb = (): Limb => ({ z: 0, y: 0, x: 0, foot: 0 });
export const createJumpShape = (): JumpShape => ({ lift: 0, trunk: 0, yaw: 0, legs: [limb(), limb()], hands: [limb(), limb()] });

/** Smooth curve through equally spaced keys. */
function spline(n: number, at: (i: number) => number, p: number) {
  const x = clamp(p, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(x)), u = x - i;
  const b = at(i), c = at(i + 1);
  const m0 = i > 0 ? (c - at(i - 1)) / 2 : c - b;
  const m1 = i < n - 2 ? (at(i + 2) - b) / 2 : c - b;
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c + (u3 - u2) * m1;
}
const row = (keys: number[], p: number) => spline(keys.length, i => keys[i], p);
const hand = (keys: number[][], axis: number, p: number) => spline(keys.length, i => keys[i][axis], p);
const RAD = Math.PI / 180;

function legShape(p: number, style: JumpStyle, out: JumpShape) {
  const { leap, travel, tuck, stall } = style;
  const [push, lead] = out.legs;
  const pull = tuck * Math.sin(Math.PI * clamp(p / 0.92, 0, 1));
  if (leap) {
    // A slower jump opens the legs less, on the same length of leg.
    const open = lerp(0.6, 1, travel) * (1 - 0.8 * stall);
    const set = (l: Limb, z: number, y: number) => {
      const reach = lerp(Math.hypot(y, z), 0.95, stall);
      l.z = z * open;
      l.y = -Math.sqrt(reach * reach - l.z * l.z);
    };
    set(push, row(LEAP.pushZ, p), row(LEAP.pushY, p));
    set(lead, row(LEAP.leadZ, p), row(LEAP.leadY, p));
    lead.y += 0.08 * pull;
    push.foot = RAD * row(LEAP.pushFoot, p) * (1 - 0.7 * stall);
    lead.foot = RAD * row(LEAP.leadFoot, p);
    push.x = lead.x = DIM.hipHalf / DIM.L;
    return pull;
  }
  const y = row(HOP.y, p) + travel * row(HOP.farY, p), z = travel * row(HOP.farZ, p);
  push.z = row(HOP.pushZ, p) + z;
  lead.z = row(HOP.leadZ, p) + z + 0.1 * pull;
  push.y = y + 0.3 * pull;
  lead.y = y + 0.36 * pull;
  push.foot = lead.foot = RAD * (row(HOP.foot, p) + travel * row(HOP.farFoot, p));
  push.x = lead.x = 1.12 * DIM.hipHalf / DIM.L;
  return pull;
}

/** Hips against standing height while this foot touches the ground. */
function stand(l: Limb) {
  const sole = DIM.limbR * 0.95, toe = DIM.footLen * Math.max(0, -Math.sin(l.foot)), heel = DIM.heelBack * Math.max(0, Math.sin(l.foot));
  return sole + (DIM.ankleH - sole) * Math.cos(l.foot) + toe + heel - l.y * DIM.L - IDLE_HIP_H;
}

/** Shape at `p` = 0 (take-off) .. 1 (touchdown). */
export function jumpShape(p: number, style: JumpStyle, out: JumpShape) {
  const { leap, travel, power } = style;
  // The feet leave and meet the ground exactly, whatever the legs do in between.
  legShape(0, style, out);
  const from = stand(out.legs[0]);
  legShape(1, style, out);
  const to = stand(out.legs[1]);
  out.lift = lerp(from, to, clamp(p, 0, 1));
  const pull = legShape(p, style, out);
  // Arms thrown higher by a stronger jump, only while going up.
  const reach = power * (1 - clamp(p / 0.4, 0, 1)) ** 2;
  out.trunk = RAD * (leap ? row(LEAP.trunk, p) : row(HOP.trunk, p) + travel * row(HOP.farTrunk, p) + 12 * pull);
  out.yaw = leap ? row(LEAP.yaw, p) * lerp(0.5, 1, travel) : 0;
  out.hands.forEach((h, i) => {
    const side = i === 0 ? 1 : -1;
    h.z = hand(HOP.hand, 0, p) + 0.03 * side + 0.08 * reach;
    h.y = hand(HOP.hand, 1, p) + 0.16 * reach;
    h.x = hand(HOP.hand, 2, p);
    if (!leap) return;
    const keys = i === 0 ? LEAP.pushHand : LEAP.leadHand, k = lerp(0.55, 1, travel);
    h.z = lerp(h.z, hand(keys, 0, p), k);
    h.y = lerp(h.y, hand(keys, 1, p), k);
    h.x = lerp(h.x, hand(keys, 2, p), k);
  });
  return out;
}

const _fwd = new THREE.Vector3();
const _left = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _yaw = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _t = new THREE.Vector3();
const _pole = new THREE.Vector3();

/** Hang a shape on the body: root over the feet at (x, feetY, z), facing `heading`. `lead` is the leading leg's index. */
export function poseJump(
  shape: JumpShape, lead: 0 | 1, x: number, feetY: number, z: number, heading: number, headPitch: number,
  out: WorldPose, keepOut?: (ankle: THREE.Vector3) => void,
) {
  _fwd.set(Math.sin(heading), 0, Math.cos(heading));
  _left.set(_fwd.z, 0, -_fwd.x);
  _yaw.setFromAxisAngle(_up, heading);
  out.pelvis.set(x, feetY + IDLE_HIP_H + shape.lift, z);
  out.torsoQ.copy(_yaw).multiply(_q.setFromEuler(_e.set(shape.trunk, shape.yaw * (lead === 0 ? 1 : -1), 0, 'YXZ')));
  out.headQ.copy(_yaw).multiply(_q.setFromEuler(_e.set(headPitch, 0, 0, 'YXZ')));
  rebuildDerivedJoints(out);
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? 1 : -1;
    const which = i === lead ? 1 : 0;
    const l = shape.legs[which];
    _t.copy(out.pelvis).addScaledVector(_fwd, l.z * DIM.L).addScaledVector(_up, l.y * DIM.L).addScaledVector(_left, side * l.x * DIM.L);
    keepOut?.(_t);
    _pole.copy(_fwd).addScaledVector(_left, side * 0.06).normalize();
    solveTwoBone(out.hip[i], _t, DIM.thigh, DIM.shin, _pole, out.knee[i], out.ankle[i]);
    out.toe[i].copy(out.ankle[i]).addScaledVector(_fwd, Math.cos(l.foot) * DIM.footLen).addScaledVector(_up, Math.sin(l.foot) * DIM.footLen);
    const h = shape.hands[which];
    _t.copy(out.shoulder[i]).addScaledVector(_fwd, h.z * DIM.L).addScaledVector(_up, h.y * DIM.L).addScaledVector(_left, side * h.x * DIM.L);
    _pole.copy(_fwd).negate().addScaledVector(_up, -0.5).addScaledVector(_left, side * 0.45).normalize();
    solveTwoBone(out.shoulder[i], _t, DIM.upperArm, DIM.foreArm, _pole, out.elbow[i], out.hand[i]);
  }
  rebuildDerivedJoints(out);
}

/** Ankle over a foot that pivots on its planted toes. `pitch` < 0 lifts the heel. */
export function ankleOverToes(soleToe: THREE.Vector3, dir: THREE.Vector3, pitch: number, ankle: THREE.Vector3, toe: THREE.Vector3) {
  const drop = DIM.ankleH - DIM.limbR * 0.95;
  const c = Math.cos(pitch), s = Math.sin(pitch);
  ankle.copy(soleToe).addScaledVector(dir, -drop * s - DIM.footLen * c);
  ankle.y += drop * c - DIM.footLen * s;
  toe.copy(ankle).addScaledVector(dir, DIM.footLen * c);
  toe.y += DIM.footLen * s;
}
