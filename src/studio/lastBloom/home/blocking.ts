import * as T from 'three';
import { HorseLocomotion } from '../../../sim/horseLocomotion';
import { HorseMountController } from '../../../sim/horseRider';
import type { HorseModel } from '../../../sim/horseModel';
import { Locomotion } from '../../../sim/locomotion';
import { buildTerrain } from '../../../sim/world';
import { Rig } from '../../../sim/rig';
import { ActionMachine } from '../../../sim/actionMachine';
import {
  copyWorldPose,
  createWorldPose,
  captureWorldPose,
  rebuildDerivedJoints,
  type WorldPose,
} from '../../../sim/worldPose';
import { captureHorse } from '../sample';
import { S } from '../marks';
import { DIM } from '../../../sim/dims';
import { solveTwoBone } from '../../../sim/mathx';
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const frames = 648,
  gate = 192,
  speed = 9.6;
export const street = (b: boolean) => (b ? -42.14 : -39.86);
export const runX = (f: number, b: boolean) => 51 - (b ? 0.42 : 0) - (speed * f) / 24;
const pi = Math.PI,
  dt = 1 / 120;
const q = (yaw: number, pitch = 0, roll = 0) =>
  new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ'));
export function arm(p: WorldPose, i: number, goal: T.Vector3, pole: T.Vector3) {
  solveTwoBone(p.shoulder[i], goal, DIM.upperArm, DIM.foreArm, pole, p.elbow[i], p.hand[i]);
}
export function rehearse(model: HorseModel, b: boolean, ground: ReturnType<typeof buildTerrain>) {
  const horse = new HorseLocomotion(ground),
    human = new Locomotion(ground),
    rig = new Rig(human);
  const act = new ActionMachine(human, rig),
    mount = new HorseMountController();
  const riding = [],
    hooves = [],
    walk = [];
  horse.autonomousRoam = false;
  horse.setIdlePersona(b ? 0.863 : 0.341);
  // Different run-in, same velocity through frame. Never share a gait phase.
  const start = b ? -143 : -120;
  horse.reset(runX(start / 5, b), street(b), -pi / 2, 0);
  horse.vx = -speed;
  horse.speed = speed;
  mount.setMountedImmediate(human, rig, act, horse, model);
  for (let k = start; k < gate * 5; k++) {
    const f = k / 5;
    horse.setVelocityCommand(-speed, 0);
    horse.step(dt);
    if (k % 5) continue;
    horse.applyToModel(model);
    mount.gazeYaw = (b ? 46 : -38) * (S(-6, 8, f) - S(22, 38, f) + S(64, 83, f) - S(99, 114, f));
    mount.step(1 / 24, human, rig, act, horse, model, horse.heading + pi);
    if (k >= 0) {
      riding.push(copyWorldPose(createWorldPose(), mount.curRiderPose));
      hooves.push(captureHorse(horse.curSnap));
    }
  }
  // The poster bridges a time cut. Both horses are left at the verge.
  horse.reset(b ? -12.22 : -18.25, -43.15, b ? -1.06 : -1.95, 0);
  horse.stopCommand();
  for (let k = gate * 5; k <= frames * 5; k++) {
    horse.step(dt);
    if (k % 5 === 0) hooves.push(captureHorse(horse.curSnap));
  }
  const feet = new Locomotion(ground),
    walker = new Rig(feet);
  feet.reset(-15, b ? -42.94 : -44.42, pi, 0);
  for (let k = gate * 5 - 48; k <= frames * 5; k++) {
    const f = k / 5;
    if (k === gate * 5 - 48) feet.moveTo(-15, b ? -53.88 : -57.12, b ? 1.93 : 2.05);
    if (!b && f === 354) feet.moveTo(-16.12, -57.12, 1.35);
    if (!b && f === 369) feet.faceYaw = -pi / 2;
    if (b && f === 331) feet.faceYaw = -2.64;
    if (b && f === 608) {
      feet.faceYaw = null;
      feet.moveTo(-15, -45.38, 4.85);
    }
    feet.step(dt);
    walker.update(dt, Math.max(f, 0) / 24);
    if (k % 5 || f < gate) continue;
    const p = captureWorldPose(feet, walker, createWorldPose());
    if (b) {
      p.headQ.slerp(q(-2.68, 0.09), S(303, 332, f) * (1 - S(605, 614, f)));
    } else {
      p.headQ.slerp(q(-1.69, 0.41), S(339, 374, f));
      p.headQ.slerp(q(0.33, 0.05), S(511, 531, f) * (1 - S(611, 638, f)));
    }
    rebuildDerivedJoints(p);
    walk.push(p);
  }
  return { poses: [...riding, ...walk], hooves };
}
export function castPaths(a: HorseModel, b: HorseModel) {
  const ground = buildTerrain('town');
  return [rehearse(a, false, ground), rehearse(b, true, ground)];
}
// Ruth faces the doorway from the north kitchen chair. Her free hand braces
// on the table when the other loses its grip on an enamel cup.
export function kitchen(f: number) {
  const p = createWorldPose();
  const breath = Math.sin(0.083 * f),
    shiver = S(345, 404, f) * (1 - S(416, 443, f)) * Math.sin(1.58 * f);
  const lift = S(326, 373, f),
    dip = S(398, 418, f),
    slump = S(414, 443, f) - 0.6 * S(462, 495, f);
  p.pelvis.set(-16.7, 0.91, -57.075);
  p.groundY = 0.35;
  p.torsoQ.copy(q(0.11, 0.145 + 0.022 * breath + 0.37 * slump, 0.026 * shiver + 0.14 * slump));
  p.headQ.copy(
    q(
      0.44 + 0.61 * S(451, 486, f),
      0.35 - 0.46 * S(280, 307, f) + 0.39 * S(335, 369, f) + 0.39 * slump,
      0.04 * shiver,
    ),
  );
  rebuildDerivedJoints(p);
  for (const i of [0, 1]) {
    const sign = i ? -1 : 1;
    const ankle = v(-16.7 + 0.106 * sign, 0.398, -56.69 + 0.05 * sign);
    solveTwoBone(p.hip[i], ankle, DIM.thigh, DIM.shin, v(0, 1, 1), p.knee[i], p.ankle[i]);
    p.toe[i].copy(p.ankle[i]).add(v(sign * 0.033, 0, 0.16));
  }
  arm(p, 0, v(-16.47 + slump * 0.09, 1.18, -56.52), v(0.88, -1, -0.3));
  const grip = v(
    -16.98 + 0.18 * lift - 0.28 * dip + 0.024 * shiver,
    1.203 + 0.187 * lift - 0.052 * dip + 0.03 * shiver,
    -56.51 - 0.235 * lift - 0.125 * dip,
  );
  grip.lerp(v(-17.04, 0.9, -56.9), S(419, 441, f));
  arm(p, 1, grip, v(-1, -1, -0.24));
  rebuildDerivedJoints(p);
  return p;
}
export function support(p: WorldPose, ruth: WorldPose, f: number) {
  const load = S(415, 445, f);
  if (!load) return;
  p.pelvis.y -= 0.19 * load;
  p.torsoQ.slerp(q(-pi / 2, 0.42), load);
  rebuildDerivedJoints(p);
  for (const i of [0, 1]) {
    const goal = ruth.shoulder[0].clone().add(i ? v(0.032, 0.015, -0.058) : v(0.068, -0.093, 0.082));
    arm(p, i, p.hand[i].clone().lerp(goal, load), v(0.2, -1, i ? -1 : 1));
    solveTwoBone(
      p.hip[i],
      p.ankle[i].clone(),
      DIM.thigh,
      DIM.shin,
      v(-1, 0, i ? -0.45 : 0.45),
      p.knee[i],
      p.ankle[i],
    );
  }
  rebuildDerivedJoints(p);
}
