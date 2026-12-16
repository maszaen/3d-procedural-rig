import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from 'three';
import { DIM } from '../sim/dims';
import { solveTwoBone } from '../sim/mathx';
import { captureWorldPose, createWorldPose, rebuildDerivedJoints } from '../sim/worldPose';
import type { FilmSetActors } from './filmSets';
import { FPS, type V3 } from './scene';

type Player = FilmSetActors['actors'] extends ReadonlyMap<string, infer T> ? T : never;
const { clamp, smoothstep, degToRad } = MathUtils;
const axis = new Vector3(0, 1, 0);
const yaw = (a: number) => new Quaternion().setFromAxisAngle(axis, a);
const relative = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const forward = (a: number, d: number) => new Vector3(Math.sin(a) * d, 0, Math.cos(a) * d);

/** World-space attention, sampled after blocking/IK. Eye travel starts before the head.
 * Work on this displayed pose only, so reverse seek needs no history or spring warm-up. */
export function attend(a: Player, target: Vector3, elapsed: number, strength = 1) {
  if (elapsed <= 0 || strength <= 0) return;
  const { headGroup: head, torsoCyl: chest, face } = a.view;
  const parent = head.parent!.getWorldQuaternion(new Quaternion());
  const q = head.getWorldQuaternion(new Quaternion());
  const dir = target.clone().sub(head.getWorldPosition(new Vector3()));
  if (dir.lengthSq() < 1e-6) return;
  const body = new Vector3(0, 1, 0).applyQuaternion(chest.getWorldQuaternion(new Quaternion()));
  // Chest cylinder has no reliable yaw when upright. Use the shoulder line.
  const right = a.view.shoulders[1].getWorldPosition(new Vector3());
  const across = a.view.shoulders[0].getWorldPosition(new Vector3()).sub(right);
  const fwd = across.cross(body);
  const bearing = Math.atan2(fwd.x, fwd.z);
  const turn = relative(Math.atan2(dir.x, dir.z) - bearing);
  const dip = -Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
  const goal = new Quaternion().setFromEuler(
    new Euler(clamp(dip * 0.81, -0.49, 0.84), bearing + clamp(turn * 0.86, -1.22, 1.22), 0, 'YXZ'),
  );
  const w = clamp(strength, 0, 1);
  q.slerp(goal, w * smoothstep(elapsed, 0.07, 0.34));
  const pivot = new Vector3(0, DIM.headR, 0).applyQuaternion(head.quaternion);
  head.quaternion.copy(parent.invert().multiply(q));
  head.position.sub(pivot).add(pivot.set(0, DIM.headR, 0).applyQuaternion(head.quaternion));
  dir.applyQuaternion(q.invert());
  const p = a.rig.face.p;
  const eye = w * smoothstep(elapsed, 0, 0.085);
  const shift = (n: number) => clamp(Math.atan2(n, Math.max(0.01, dir.z)) / 0.43, -1, 1);
  face.invalidate();
  face.draw(
    {
      ...p,
      lookX: MathUtils.lerp(p.lookX, shift(dir.x), eye),
      lookY: MathUtils.lerp(p.lookY, shift(dir.y), eye),
      lidL: Math.max(p.lidL, 0.38 * eye),
      lidR: Math.max(p.lidR, 0.38 * eye),
    },
    -99,
  );
}

/** A station is the position of the prop's base on its support, in metres. */
export interface Station {
  base: V3;
  heading: number;
}
export interface Transfer {
  from: Station;
  to: Station;
  /** Time of grip, clear of support, start lowering and release, in seconds. */
  marks: [number, number, number, number];
  /** Positive local X is the left handle. */
  handle: V3;
  depth: number;
  /** The other arm remains free for balance. Omit to lift with two hands. */
  hand?: 0 | 1;
}

/** Derive the standing mark from the object instead of reaching through the chest. */
export function stanceAt(s: Station, depth: number) {
  const h = degToRad(s.heading);
  return new Vector3(...s.base).sub(forward(h, depth / 2 + 0.31));
}

/** A free hand on the far side requires a step around the object first. */
export function reachPlan(pelvis: Vector3, facing: number, point: Vector3, occupied?: 0 | 1) {
  const d = point.clone().sub(pelvis);
  const turn = relative(Math.atan2(d.x, d.z) - facing);
  const hand: 0 | 1 = occupied === undefined ? (turn >= 0 ? 0 : 1) : occupied === 0 ? 1 : 0;
  const sign = hand === 0 ? 1 : -1;
  const heading = facing + turn - sign * 0.32;
  const step = Math.abs(turn) > 1.25 || Math.hypot(d.x, d.z) > 0.53 || sign * turn < -0.18;
  const feet = point
    .clone()
    .sub(forward(heading, 0.4))
    .addScaledVector(forward(heading + Math.PI / 2, 1), -sign * 0.14);
  return { hand, heading, step, feet };
}

// Use the same recorded standing mark during a direct seek and during playback.
// Check both the shoulder-to-grip reach and the side of the torso at the contact.
function canGrip(cast: FilmSetActors, id: string, task: Transfer, mark: Station, seconds: number) {
  const pose = cast.locate(id, Math.round(seconds * FPS));
  if (!pose) return false;
  const local = new Vector3(...mark.base)
    .sub(new Vector3(pose.x, pose.y, pose.z))
    .applyQuaternion(yaw(-pose.headingRad));
  const angle = relative(degToRad(mark.heading) - pose.headingRad);
  if (Math.abs(angle) > 0.55 || local.z < 0.22 || Math.abs(local.y) > 0.1) return false;
  const dip = clamp((0.99 - local.y - task.handle[1]) / 0.69, 0, 1);
  const lean = clamp((Math.hypot(local.x, local.z) - 0.24) * 1.46 + 0.39 * dip, 0.08, 1.02);
  for (const i of [0, 1]) {
    if (task.hand !== undefined && task.hand !== i) continue;
    const sign = i === 0 ? 1 : -1;
    const shoulder = new Vector3(sign * DIM.shoulderHalf, 0.335 * Math.cos(lean), 0.335 * Math.sin(lean))
      .multiplyScalar(pose.scale)
      .add(new Vector3(0, 0.918 - 0.5 * dip, -0.108));
    const goal = new Vector3(sign * task.handle[0], task.handle[1], task.handle[2])
      .applyQuaternion(yaw(angle))
      .add(local);
    if (goal.x * sign < -0.02 || shoulder.distanceTo(goal) > (DIM.upperArm + DIM.foreArm) * pose.scale + 0.018)
      return false;
  }
  return true;
}

/** Grounded lift, carry, lower and release. Preserve the simulated foot targets. */
export function transfer(cast: FilmSetActors, id: string, prop: Object3D, task: Transfer, t: number) {
  const a = cast.actors.get(id);
  const {
    from,
    to,
    depth,
    handle,
    marks: [grasp, up],
  } = task;
  const ease = (x: number, y: number) => (x === Infinity ? 0 : smoothstep(t, x, y));
  prop.position.set(...from.base);
  prop.quaternion.copy(yaw(degToRad(from.heading)));
  if (!a || t < grasp - 1 || (t >= grasp && !canGrip(cast, id, task, from, grasp))) return;
  // If the route was edited and the carrier can't reach the destination, keep holding.
  const place = t >= task.marks[2] && canGrip(cast, id, task, to, task.marks[2]);
  const down = place ? task.marks[2] : Infinity,
    release = place ? task.marks[3] : Infinity;
  const station = place ? to : from;
  const base = new Vector3(...station.base);
  prop.position.copy(base);
  prop.quaternion.copy(yaw(degToRad(station.heading)));
  if (t > release + 1) return;
  const grip = ease(grasp - 0.82, grasp) - ease(release, release + 0.78);
  const load = ease(grasp, up) - ease(down, release);
  const squat =
    ease(grasp - 1, grasp - 0.05) -
    ease(grasp + 0.05, up) +
    ease(down, release - 0.05) -
    ease(release + 0.1, release + 1);
  const { rig, view, wardrobe } = a;
  const l = rig.loco;
  const wp = captureWorldPose(l, rig, createWorldPose());
  const scale = view.group.scale.x;
  const yawBody = l.heading;
  const hipHeight = wp.pelvis.y;
  const single = task.hand !== undefined;

  const ground = wp.groundY;
  const reach = Math.hypot(l.x - base.x, l.z - base.z);
  const angle = relative(
    Math.atan2(base.x - l.x, base.z - l.z) - yawBody - (single ? (task.hand === 0 ? 0.32 : -0.32) : 0),
  );
  const twist = clamp(angle, -0.48, 0.48) * squat;
  const h = yawBody + twist;
  const height = base.y + handle[1] - ground;
  const low = clamp((0.99 - height) / 0.69, 0, 1);
  const lean = clamp((reach - 0.24) * 1.46 + 0.39 * low, 0.08, 1.02);
  // Keep the pelvis over the heels while the upper body reaches beyond the toes.
  wp.pelvis.add(forward(h, -0.108 * squat - 0.042 * load));
  wp.pelvis.y -= (0.5 * low + 0.03) * squat + 0.012 * load;
  wp.torsoQ.slerp(new Quaternion().setFromEuler(new Euler(lean, h, 0, 'YXZ')), squat);
  const free = wp.hand.map((p) => p.clone());
  const knees = wp.knee.map((p, i) => p.clone().sub(wp.hip[i]));
  rebuildDerivedJoints(wp);
  // During the lift the handles travel in an arc: clear the knees, then draw in.
  const carry = wp.pelvis.clone().add(forward(yawBody, single ? 0.16 : depth / 2 + 0.19));
  if (single) carry.add(forward(yawBody + Math.PI / 2, task.hand === 0 ? 0.36 : -0.36));
  carry.y = hipHeight + (single ? -0.095 : 0.065) - handle[1];
  prop.position.lerp(carry, load).add(forward(h, 0.038 * Math.sin(Math.PI * load)));
  prop.quaternion.slerp(yaw(yawBody), load);
  let error = 0;
  for (let i = 0; i < 2; i++) {
    const sign = i === 0 ? 1 : -1;
    const goal = new Vector3(sign * handle[0], handle[1], handle[2])
      .applyQuaternion(prop.quaternion)
      .add(prop.position);
    const unscaled = goal.clone().sub(wp.pelvis).divideScalar(scale).add(wp.pelvis);
    const holding = !single || task.hand === i;
    const hand = holding
      ? free[i].lerp(unscaled, grip)
      : free[i].lerp(
          wp.pelvis
            .clone()
            .add(forward(h + Math.PI / 2, sign * 0.43))
            .add(forward(h, -0.2)),
          squat,
        );
    hand.add(forward(h + Math.PI / 2, sign * 0.105 * Math.sin(Math.PI * grip)));
    const pole = new Vector3(sign * 0.78, -1, -0.48).applyQuaternion(yaw(h));
    // Match the walking elbow plane at entry and exit, without changing the grip.
    pole.lerp(wp.elbow[i].clone().sub(wp.shoulder[i]).normalize(), 1 - Math.max(squat, load, grip));
    solveTwoBone(wp.shoulder[i], hand, DIM.upperArm, DIM.foreArm, pole, wp.elbow[i], wp.hand[i], 0.994);
    const kneePole = knees[i].lerp(new Vector3(sign * 0.53, 0, 1).applyQuaternion(yaw(yawBody)), squat);
    solveTwoBone(wp.hip[i], wp.ankle[i], DIM.thigh, DIM.shin, kneePole, wp.knee[i], wp.ankle[i]);
    if (holding && grip === 1) error = Math.max(error, wp.hand[i].distanceTo(unscaled) * scale);
  }
  rebuildDerivedJoints(wp);
  view.applyWorldPose(wp, rig);
  wardrobe?.updateWorld(wp);
  return { error, grip, load, squat };
}
