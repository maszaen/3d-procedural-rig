/**
 * saddleMotion.ts — Getting on and off a horse.
 *
 * The motions in saddleClips.ts were worked out for this body and this saddle with the weight on whatever carries it at
 * that moment: feet on the ground, a boot in the stirrup, hands on pommel and cantle, the seat. Here they are hung on
 * the horse as it stands or moves right now, and joined to what comes before and after.
 */
import * as THREE from 'three';
import { DIM } from './dims';
import type { Locomotion } from './locomotion';
import { clamp, lerp, smoothstep, solveTwoBone, wrapAngle } from './mathx';
import { PoseCarry, type PoseRoot } from './poseCarry';
import type { SaddleClip } from './saddleClips';
import { blendWorldPoses, rebuildDerivedJoints, type WorldPose } from './worldPose';

/** Seat and stirrup treads the motions were made for, in the frame of the horse: left, up, forward (m). */
const SEAT = new THREE.Vector3(0, 1.313, -0.043);
const TREAD = new THREE.Vector3(0.323, 0.818, 0.043);
const DEG = Math.PI / 180;
/** Fastest a foot or the rider goes up or down with the ground (m/s): along with any slope, and over an edge without a jerk. */
export const CLIMB = 3;
/** Fastest a foot tilts with the ground (rad/s). */
const TILT = 8;
/** Where in a row pelvis, trunk, head, legs, arms and the weight on the horse start. Left limbs come first. */
const PELVIS = 0, TRUNK = 3, HEAD = 6, LEG = 8, ARM = 20, LOAD = 28, COLUMNS = 30;

/** The horse, and the ground beside it. */
export interface SaddleFrame {
  /** Point on the ground the motion is measured from, its heading and velocity. */
  root: PoseRoot;
  /** The rider on foot, who knows how a foot stands on the ground: height of the ankle and pitch. */
  rider: Pick<Locomotion, 'placeFoot'>;
  seat: THREE.Vector3;
  bodyQuat: THREE.Quaternion;
  stirrups: readonly [THREE.Vector3, THREE.Vector3];
}

const _up = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _w = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _rest = new THREE.Vector3();
const _left = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _bodyUp = new THREE.Vector3();
const _e = new THREE.Euler();
const _turn = new THREE.Quaternion();
const _stand = { y: 0, pitch: 0 };

/** Smooth curve through the rows that never swings past them: what holds still in the rows holds still here. */
function sample({ time, rows }: SaddleClip, t: number, out: Float64Array) {
  const last = rows.length - 1, p = clamp(t / time, 0, 1) * last;
  const i = Math.min(last - 1, Math.floor(p)), u = p - i;
  for (let c = 0; c < COLUMNS; c++) {
    const at = (k: number) => rows[k][c];
    const slope = at(i + 1) - at(i);
    const bend = (a: number, b: number) => (a * b > 0 ? (2 * a * b) / (a + b) : 0);
    const m0 = i > 0 ? bend(at(i) - at(i - 1), slope) : slope;
    const m1 = i < last - 1 ? bend(slope, at(i + 2) - at(i + 1)) : slope;
    const u2 = u * u, u3 = u2 * u;
    out[c] = at(i) + (3 * u2 - 2 * u3) * slope + (u3 - 2 * u2 + u) * m0 + (u3 - u2) * m1;
  }
}

export class SaddleMotion {
  private row = new Float64Array(COLUMNS);
  private carry = new PoseCarry();
  private grips = [new THREE.Vector3(), new THREE.Vector3()];
  /** Feet as the motion found them. `yaw` is against where the motion has them to start with. */
  private feet = [0, 1].map(() => ({ ankle: new THREE.Vector3(), speed: new THREE.Vector3(), knee: new THREE.Vector3(), yaw: 0, pitch: 0, up: false }));
  /** Way the elbows pointed, seen from the trunk. */
  private arms = [new THREE.Vector3(), new THREE.Vector3()];
  /** How far planted feet have stayed behind or gone ahead of a horse that is not as fast as the one in the motion. */
  private slip = 0;
  /** Ground under each foot against the one at `root`: how much higher, and how steep along the foot. */
  private slope = [0, 1].map(() => ({ rise: 0, tilt: 0 }));
  private joined = false;

  constructor(readonly clip: SaddleClip, readonly side: 1 | -1) {}

  /** Limb of the body for a limb of the motion, which was made for the left side of the horse. */
  private limb(j: number): 0 | 1 {
    return (this.side === 1 ? j : 1 - j) as 0 | 1;
  }

  /** Weight the horse feels: leaning towards the rider in degrees, sinking in metres. */
  get load() {
    return { roll: -this.side * this.row[LOAD] / 10, dip: this.row[LOAD + 1] / 1000 };
  }

  /** Walk or run on into the motion, from the last two poses on foot. */
  join(before: WorldPose, last: WorldPose, frame: SaddleFrame, dt: number) {
    const r = frame.root;
    this.joined = true;
    const first = this.clip.rows[0], facing = (c: number) => r.yaw + (this.side * first[c] * DEG) / 10;
    _v.set(0, 0, 1).applyQuaternion(last.torsoQ);
    const turn = wrapAngle(Math.atan2(_v.x, _v.z) - facing(TRUNK));
    const root = { ...r }, was = { ...r, x: r.x - r.vx * dt, z: r.z - r.vz * dt };
    this.carry.begin(before, was, last, root, root, dt, { limbs: lerp(20, 13, smoothstep(1.2, 3, Math.abs(turn))), hips: 11, height: 15, damping: 1 }, [true, true]);
    const back = last.torsoQ.clone().invert();
    this.feet.forEach((foot, i) => {
      foot.ankle.set(last.ankle[i].x - r.x, last.ankle[i].y - r.y, last.ankle[i].z - r.z).applyAxisAngle(_up, -r.yaw);
      _v.subVectors(last.toe[i], last.ankle[i]);
      // Both feet turn the same way round as the trunk.
      foot.yaw = turn + wrapAngle(Math.atan2(_v.x, _v.z) - facing(LEG + 6 * this.limb(i) + 3) - turn);
      foot.pitch = Math.atan2(_v.y, Math.hypot(_v.x, _v.z));
      foot.speed.subVectors(last.ankle[i], before.ankle[i]).multiplyScalar(1 / dt);
      foot.speed.x -= r.vx;
      foot.speed.z -= r.vz;
      foot.speed.applyAxisAngle(_up, -r.yaw);
      foot.knee.addVectors(last.hip[i], last.ankle[i]).multiplyScalar(-0.5).add(last.knee[i]).normalize().applyQuaternion(back);
      _axis.subVectors(last.hand[i], last.shoulder[i]).normalize();
      this.arms[i].subVectors(last.elbow[i], last.shoulder[i]);
      this.arms[i].addScaledVector(_axis, -this.arms[i].dot(_axis)).normalize().applyQuaternion(back);
      frame.rider.placeFoot(last.ankle[i].x, last.ankle[i].z, r.yaw, _stand);
      foot.up = last.ankle[i].y > _stand.y + 0.03;
    });
  }

  /** Point (left, up, forward) of the motion in the world. `held` = 1 moves with the saddle, 0 with the ground beside it. */
  private place(frame: SaddleFrame, x: number, y: number, z: number, held: number, out: THREE.Vector3) {
    const { root, seat, bodyQuat } = frame, cs = Math.cos(root.yaw), sn = Math.sin(root.yaw);
    x *= this.side;
    out.set(root.x + cs * x + sn * z, root.y + y, root.z - sn * x + cs * z);
    if (held > 0) out.lerp(_w.set(x - SEAT.x, y - SEAT.y, z - SEAT.z).applyQuaternion(bodyQuat).add(seat), held);
    return out;
  }

  /** Way the knee between hip `a` and ankle `b` goes: `rest`, where it falls by itself, turned by `swivel`. */
  private swivel(a: THREE.Vector3, b: THREE.Vector3, rest: THREE.Vector3, swivel: number) {
    _axis.subVectors(b, a).normalize();
    return rest.addScaledVector(_axis, -rest.dot(_axis)).normalize().applyAxisAngle(_axis, swivel * this.side);
  }

  /** Pose at `t` seconds. `seated` is how the rider sits in the saddle right now. */
  pose(t: number, dt: number, frame: SaddleFrame, seated: WorldPose, out: WorldPose) {
    const { row, side, clip } = this, { root } = frame;
    sample(clip, t, row);
    const mm = (c: number) => row[c] / 1000, deg = (c: number) => (row[c] / 10) * DEG;

    out.groundY = root.y;
    this.place(frame, mm(PELVIS), mm(PELVIS + 1), mm(PELVIS + 2), smoothstep(1.08, 1.42, mm(PELVIS + 1)), out.pelvis);
    out.torsoQ.setFromEuler(_e.set(deg(TRUNK + 1), root.yaw + side * deg(TRUNK), side * deg(TRUNK + 2), 'YXZ'));
    out.headQ.setFromEuler(_e.set(deg(HEAD + 1), root.yaw + side * deg(HEAD), 0, 'YXZ'));
    this.axes(out);
    for (let j = 0; j < 2; j++) {
      const i = this.limb(j), c = ARM + 4 * j;
      this.place(frame, mm(c), mm(c + 1), mm(c + 2), smoothstep(1, 1.4, mm(c + 1)), this.grips[i]);
      this.elbow(out, i, this.grips[i], deg(c + 3));
      solveTwoBone(out.shoulder[i], this.grips[i], DIM.upperArm, DIM.foreArm, _rest, out.elbow[i], out.hand[i]);
    }
    if (this.joined) {
      this.carry.apply(out, root, dt);
      this.axes(out);
      // Until the hips have caught up, the hands already go for the saddle, on arms that are not yet stretched.
      const reach = smoothstep(0.08, clip.grip, t), loose = smoothstep(0, 0.12, t) * (1 - smoothstep(clip.grip, clip.grip + 0.2, t));
      const own = 1 - smoothstep(0, 0.2, t);
      for (let j = 0; j < 2; j++) {
        const i = this.limb(j), hand = _v.copy(out.hand[i]).lerp(this.grips[i], reach);
        this.elbow(out, i, hand, deg(ARM + 4 * j + 3));
        if (own > 0) _rest.lerp(_axis.copy(this.arms[i]).applyQuaternion(out.torsoQ), own);
        solveTwoBone(out.shoulder[i], hand, DIM.upperArm, DIM.foreArm, _rest, out.elbow[i], out.hand[i], 1 - 0.03 * loose, 0.0002 + 0.07 * loose);
      }
    }

    const { plant } = clip;
    if (plant && t > plant.from && t <= plant.to) this.slip += (plant.speed - (root.vx * Math.sin(root.yaw) + root.vz * Math.cos(root.yaw))) * dt;
    const slip = plant ? this.slip * (1 - smoothstep(plant.to, plant.to + 0.25, t)) : 0;
    for (let j = 0; j < 2; j++) {
      const i = this.limb(j), c = LEG + 6 * j;
      const ankle = this.place(frame, mm(c), mm(c + 1), mm(c + 2) + slip, smoothstep(0.2, 0.8, mm(c + 1)), _v);
      const [enter, leave] = clip.stirrup[j];
      const inStirrup = smoothstep(enter - 0.1, enter, t) * (1 - smoothstep(leave, leave + 0.1, t));
      if (inStirrup > 0) ankle.addScaledVector(this.place(frame, j ? -TREAD.x : TREAD.x, TREAD.y, TREAD.z, 1, _axis).sub(frame.stirrups[i]), -inStirrup);
      const yaw = root.yaw + side * deg(c + 3), slope = this.slope[i], low = 1 - smoothstep(0.1, 0.5, mm(c + 1));
      frame.rider.placeFoot(ankle.x, ankle.z, yaw, _stand);
      slope.rise += clamp(_stand.y - DIM.ankleH - root.y - slope.rise, -CLIMB * dt, CLIMB * dt);
      slope.tilt += clamp(_stand.pitch - slope.tilt, -TILT * dt, TILT * dt);
      ankle.y += slope.rise * low;
      const pitch = deg(c + 4) + slope.tilt * low;
      const toe = out.toe[i].set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(DIM.footLen);
      // Out, up and forward: no leg ever points along this, so the knee has no way to flip over.
      const knee = _rest.copy(_fwd).multiplyScalar(0.33).addScaledVector(_bodyUp, 0.28).addScaledVector(_left, i === 0 ? 0.9 : -0.9);
      const s = this.joined ? this.stepUp(j, i, t, frame, ankle, toe) : 1;
      this.swivel(out.hip[i], ankle, knee, deg(c + 5));
      if (s < 1) knee.lerp(_axis.copy(this.feet[i].knee).applyQuaternion(out.torsoQ), 1 - s);
      solveTwoBone(out.hip[i], ankle, DIM.thigh, DIM.shin, knee, out.knee[i], out.ankle[i]);
      toe.add(out.ankle[i]);
    }
    rebuildDerivedJoints(out);

    // From and to the way the rider sits, which follows the horse.
    const on = clip.seatedAt === 0 ? 1 - smoothstep(0, 0.16, t) : smoothstep(clip.seatedAt - 0.06, clip.time, t);
    if (on > 0) blendWorldPoses(out, seated, on, out);
  }

  /**
   * Way the elbow of an arm reaching for `hand` goes: down and out for an arm straight ahead, turning along the shortest
   * way with an arm that points elsewhere, and by `swivel` on top. Left in `_rest`.
   */
  private elbow(out: WorldPose, i: 0 | 1, hand: THREE.Vector3, swivel: number) {
    _axis.subVectors(hand, out.shoulder[i]).normalize();
    _rest.copy(_bodyUp).multiplyScalar(-0.88).addScaledVector(_left, i === 0 ? 0.474 : -0.474)
      .applyQuaternion(_turn.setFromUnitVectors(_fwd, _axis)).applyAxisAngle(_axis, swivel * this.side);
  }

  /** Hips and shoulders for the trunk as it is now, and its axes. */
  private axes(out: WorldPose) {
    rebuildDerivedJoints(out);
    _left.set(1, 0, 0).applyQuaternion(out.torsoQ);
    _bodyUp.set(0, 1, 0).applyQuaternion(out.torsoQ);
    _fwd.set(0, 0, 1).applyQuaternion(out.torsoQ);
  }

  /**
   * The foot that pushes off steps to its mark. The other one stays where it is until it goes up into the stirrup.
   * Returns how far it has got, 0..1.
   */
  private stepUp(j: number, i: number, t: number, { root, rider }: SaddleFrame, ankle: THREE.Vector3, toe: THREE.Vector3) {
    const { from, to } = this.clip.step[j], foot = this.feet[i];
    if (t >= to) return 1;
    const turn = (v: THREE.Vector3) => v.applyAxisAngle(_up, root.yaw);
    const off = turn(_axis.copy(foot.ankle)).add(_v2.set(root.x, root.y, root.z)).sub(ankle);
    const far = Math.hypot(off.x, off.z);
    // A foot that is in the air already swings on, one that would be left behind comes along at once.
    const start = foot.up ? 0 : from * (1 - smoothstep(0.1, 0.35, far)), u = clamp((t - start) / (to - start), 0, 1);
    const s = smoothstep(0, 1, u);
    ankle.addScaledVector(off, 1 - s);
    if (foot.up) ankle.addScaledVector(turn(_v2.copy(foot.speed)), to * u * (1 - u) * (1 - u));
    else ankle.y += Math.sin(Math.PI * s) * Math.min(0.07, 0.25 * far);
    const yaw = Math.atan2(toe.x, toe.z), pitch = Math.atan2(toe.y, Math.hypot(toe.x, toe.z));
    const y = yaw + foot.yaw * (1 - s), p = lerp(foot.pitch, pitch, s);
    rider.placeFoot(ankle.x, ankle.z, y, _stand);
    ankle.y = Math.max(ankle.y, _stand.y);
    toe.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).multiplyScalar(DIM.footLen);
    return s;
  }
}
