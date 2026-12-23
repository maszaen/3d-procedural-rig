/**
 * Getting on and off a horse: nothing jumps, hands and boots stay on what they hold, feet stay where they stand, and the
 * rider ends up in the saddle or on the ground beside the horse.
 *
 * node_modules/.bin/esbuild scripts/test-mount-motion.ts --bundle --platform=node --outfile=/tmp/mount.cjs && node /tmp/mount.cjs
 */
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { ActionMachine } from '../src/sim/actionMachine';
import { DIM, IDLE_HIP_H } from '../src/sim/dims';
import { HorseLocomotion } from '../src/sim/horseLocomotion';
import type { HorseModel } from '../src/sim/horseModel';
import { HorseMountController } from '../src/sim/horseRider';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { Terrain } from '../src/sim/terrain';
import { copyWorldPose, createWorldPose, type WorldPose } from '../src/sim/worldPose';

const DT = 1 / 120;
/** The saddle of the real horse standing still, carried along level. The rest of its body is not needed. */
const SADDLE = {
  seat: [0, 1.313, -0.043], pommel: [0, 1.461, 0.206], cantle: [0, 1.421, -0.234], croupTop: [0, 1.387, -0.483],
  reinsGrip: [0, 1.502, 0.22], neckMid: [0, 1.368, 0.523], stirrupL: [0.323, 0.818, 0.043], stirrupR: [-0.323, 0.818, 0.043],
} as const;

interface Frame { pose: WorldPose; state: string; x: number; z: number; yaw: number }
interface Ride { frames: Frame[]; loco: Locomotion; horse: HorseLocomotion; mount: HorseMountController; terrain: Terrain; time: number }
interface Start { x: number; z: number; heading: number; v?: [number, number]; lead?: number }
/** What is beside the horse: a wall on its left, ground that rises to the left and to the front. */
interface Place { wall?: boolean; slope?: [number, number] }

function ride(start: Start, go: 'mount' | 'vault' | 'rear_hop' | 'front_slide', horseSpeed = 0, { wall, slope }: Place = {}): Ride {
  const terrain = new Terrain();
  if (wall) terrain.addSolid(1.1, 0, 0.3, 3);
  if (slope) terrain.baseFn = (x, z) => slope[0] * x + slope[1] * z;
  const loco = new Locomotion(terrain);
  loco.reset(start.x, start.z, start.heading, terrain.heightAt(start.x, start.z));
  const rig = new Rig(loco);
  rig.update(1, 0);
  const actions = new ActionMachine(loco, rig);
  const horse = new HorseLocomotion(terrain);
  horse.autonomousRoam = false;
  horse.applyToModel = () => undefined;
  horse.reset(0, 0, 0, 0);
  const up = new Vector3(0, 1, 0);
  const model = {
    getRiderWorldAnchors(out: Record<string, Vector3> & { bodyQuat: Quaternion }) {
      out.bodyQuat.setFromAxisAngle(up, horse.heading);
      for (const [name, at] of Object.entries(SADDLE)) out[name].fromArray(at).applyQuaternion(out.bodyQuat).add({ x: horse.x, y: horse.groundY, z: horse.z });
    },
    pushPointOutsideHorseBody: () => false,
  } as unknown as HorseModel;
  const mount = new HorseMountController();
  const frames: Frame[] = [];
  let record = false, time = 0;
  const step = () => {
    horse.step(DT);
    if (mount.isActive) mount.step(DT, loco, rig, actions, horse, model, Math.PI);
    else {
      actions.step(DT);
      if (mount.isApproaching) mount.stepApproach(DT, loco, actions, horse, model, terrain);
    }
    if (record) frames.push({
      pose: copyWorldPose(createWorldPose(), mount.isActive ? mount.curRiderPose : actions.curWorldPose), state: mount.state, x: horse.x, z: horse.z, yaw: horse.heading,
    });
  };
  const until = (state: string) => {
    for (let i = 0; mount.state !== state; i++) {
      assert.ok(i < 1500, `${go}: never ${state}, still ${mount.state}`);
      step();
    }
  };
  if (go === 'mount' || go === 'vault') {
    for (let i = 0; i < (start.lead ?? 0); i++) {
      loco.setVelocity(...start.v!);
      step();
    }
    assert.ok(mount.tryMount(loco, actions, horse, model, go === 'vault'));
    until('mounting');
    record = true;
    until('mounted');
  } else {
    mount.setMountedImmediate(loco, rig, actions, horse, model);
    for (let i = 0; i < (horseSpeed ? 400 : 60); i++) {
      if (horseSpeed) horse.setVelocityCommand(0, horseSpeed);
      step();
    }
    mount.forceNextDismountVariant = go;
    record = true;
    assert.ok(mount.tryDismount(horse, terrain, !!horseSpeed));
    until('unmounted');
  }
  time = frames.length * DT;
  for (let i = 0; i < 60; i++) step();
  return { frames, loco, horse, mount, terrain, time };
}

const JOINTS: [string, (p: WorldPose) => Vector3][] = [['hips', p => p.pelvis], ['head', p => p.headC]];
for (const i of [0, 1]) for (const part of ['knee', 'ankle', 'toe', 'elbow', 'hand'] as const) JOINTS.push([`${part} ${i ? 'right' : 'left'}`, p => p[part][i]]);
/** Largest change of speed of any joint in one tick (m/s). */
function jolt({ frames }: Ride, from = 2) {
  let worst = 0, where = '';
  for (const [name, at] of JOINTS) for (let i = from; i < frames.length; i++) {
    const [a, b, c] = [i - 2, i - 1, i].map(k => at(frames[k].pose));
    const dv = Math.hypot(c.x - 2 * b.x + a.x, c.y - 2 * b.y + a.y, c.z - 2 * b.z + a.z) / DT;
    if (dv > worst) [worst, where] = [dv, `${name} at ${(i * DT).toFixed(2)} s`];
  }
  return { worst, where };
}
/** Point in the frame of the horse, mirrored so that the rider is always on the left. */
function onHorse(f: Frame, v: Vector3, side: number) {
  const dx = v.x - f.x, dz = v.z - f.z, c = Math.cos(f.yaw), s = Math.sin(f.yaw);
  return new Vector3(side * (dx * c - dz * s), v.y, dx * s + dz * c);
}
/** How fast the hips gather speed on the way down, from `a` to `b` seconds (m/s²). */
function falls({ frames }: Ride, a: number, b: number) {
  const v = (t: number) => {
    const i = Math.round(t / DT);
    return (frames[i + 2].pose.pelvis.y - frames[i - 2].pose.pelvis.y) / (4 * DT);
  };
  return (v(a) - v(b)) / (b - a);
}
/** How far a point strays while it should hold still, from `a` to `b` seconds. */
function strays(r: Ride, a: number, b: number, at: (f: Frame) => Vector3) {
  const points = r.frames.slice(Math.ceil(a / DT), Math.floor(b / DT)).map(at);
  return Math.max(...points.map(p => p.distanceTo(points[0])));
}

const near = (side: number) => (side > 0 ? 0 : 1), far = (side: number) => (side > 0 ? 1 : 0);
for (const side of [1, -1]) {
  const s = side > 0 ? 'left' : 'right';
  const starts = {
    standing: { x: 0.95 * side, z: 0.1, heading: (-side * Math.PI) / 2 },
    'walking up from the side': { x: 2.6 * side, z: 0.1, heading: (-side * Math.PI) / 2, v: [-1.4 * side, 0] as [number, number], lead: 40 },
    'walking up from the front': { x: side, z: 2.6, heading: Math.PI, v: [0, -1.4] as [number, number], lead: 40 },
    'with the back to the horse': { x: side, z: 0, heading: (side * Math.PI) / 2 },
  };
  for (const [name, start] of Object.entries(starts)) {
    const r = ride(start, 'mount'), { worst, where } = jolt(r), last = r.frames.at(-1)!.pose;
    assert.ok(Math.abs(r.time - 1.42) < 0.02, `${name}, ${s}: takes ${r.time} s`);
    assert.ok(worst < 3.5, `${name}, ${s}: ${where} jumps by ${worst.toFixed(1)} m/s`);
    // Boot in the stirrup until seated, both hands on the saddle while the body goes up.
    assert.ok(strays(r, 0.4, 1.1, f => onHorse(f, f.pose.soleToe[near(side)].clone().lerp(f.pose.soleAnkle[near(side)], 0.61), side)) < 0.045, `${name}, ${s}: boot slips in the stirrup`);
    for (const i of [0, 1]) assert.ok(strays(r, 0.5, 0.84, f => onHorse(f, f.pose.hand[i], side)) < 0.03, `${name}, ${s}: hand ${i} slips`);
    // The other foot pushes off from one spot on the ground.
    assert.ok(strays(r, 0.24, 0.5, f => f.pose.soleToe[far(side)]) < 0.02, `${name}, ${s}: standing foot slides`);
    assert.ok(Math.abs(last.pelvis.y - 1.438) < 0.03 && Math.hypot(last.pelvis.x, last.pelvis.z + 0.068) < 0.03, `${name}, ${s}: sits at ${last.pelvis.toArray()}`);
    console.log(`OK on, ${name}, ${s}: at most ${worst.toFixed(1)} m/s per tick`);
  }

  const vault = ride({ x: 1.6 * side, z: -4.6, heading: 0, v: [-0.6 * side, 4.8], lead: 60 }, 'vault'), v = jolt(vault);
  assert.ok(Math.abs(vault.time - 1.06) < 0.02, `vault, ${s}: takes ${vault.time} s`);
  assert.ok(v.worst < 6, `vault, ${s}: ${v.where} jumps by ${v.worst.toFixed(1)} m/s`);
  // Both feet on the ground together, and still there while the horse moves on.
  for (const i of [0, 1]) {
    const slide = strays(vault, 0.18, 0.27, f => f.pose.soleToe[i]);
    assert.ok(slide < 0.05, `vault, ${s}: foot ${i} slides ${slide.toFixed(3)} m`);
  }
  console.log(`OK vault, ${s}: at most ${v.worst.toFixed(1)} m/s per tick`);
}

/** Hip bend: 0 for a leg in line with the trunk, 90 for a thigh square to it (degrees). */
const bend = ({ pose: p }: Frame, i: number) => {
  const thigh = p.knee[i].clone().sub(p.hip[i]).normalize(), up = new Vector3(0, 1, 0).applyQuaternion(p.torsoQ);
  return 180 - (Math.acos(Math.max(-1, Math.min(1, thigh.dot(up)))) * 180) / Math.PI;
};
for (const variant of ['rear_hop', 'front_slide'] as const) for (const wall of [false, true]) {
  const r = ride({ x: 0.95, z: 0, heading: 0 }, variant, 0, { wall }), side = wall ? -1 : 1, { worst, where } = jolt(r), name = `${variant}${wall ? ' with a wall on the left' : ''}`;
  assert.ok(Math.abs(r.time - 1.24) < 0.02, `${name}: takes ${r.time} s`);
  assert.ok(worst < 5.5, `${name}: ${where} jumps by ${worst.toFixed(1)} m/s`);
  // Up only as long as there is a boot in the stirrup, and down as fast as things fall.
  assert.ok(strays(r, 0.18, variant === 'rear_hop' ? 0.56 : 0.72, f => onHorse(f, f.pose.soleToe[near(side)].clone().lerp(f.pose.soleAnkle[near(side)], 0.61), side)) < 0.03, `${name}: boot slips`);
  const lift = Math.max(...r.frames.filter((_, i) => i * DT > 0.6 && i * DT < 0.9).map((f, i, all) => (i ? f.pose.pelvis.y - all[i - 1].pose.pelvis.y : 0))) / DT;
  if (variant === 'rear_hop') assert.ok(lift < 0.75, `${name}: rises at ${lift.toFixed(2)} m/s with nothing under it`);
  const down = variant === 'rear_hop' ? 0.9 : 1.14, g = falls(r, down - 0.18, down - 0.04);
  assert.ok(g > 7.5 && g < 14, `${name}: falls at ${g.toFixed(1)} m/s²`);
  // Both feet down, and they stay where they came down.
  for (const i of [0, 1]) assert.ok(strays(r, down + 0.02, 1.24, f => f.pose.soleToe[i]) < 0.02, `${name}: foot ${i} slides after landing`);
  assert.ok(r.loco.x * side > 0.6 && r.loco.x * side < 0.95 && Math.abs(r.loco.z) < 0.2, `${name}: lands at ${r.loco.x}, ${r.loco.z}`);
  if (variant === 'front_slide') {
    const at = (t: number) => r.frames[Math.round(t / DT) - 1], on = (t: number, v: (p: WorldPose) => Vector3) => onHorse(at(t), v(at(t).pose), side);
    const lean = (t: number) => new Vector3(0, 1, 0).applyQuaternion(at(t).pose.torsoQ).z, n = near(side), o = far(side);
    // Both legs push the hips up and back, the near hand goes behind them, and 0.1 s later he leans back.
    const [start, back] = [on(DT, p => p.pelvis), on(0.3, p => p.pelvis)];
    assert.ok(back.z < start.z - 0.07 && back.y > start.y + 0.04, `${name}: hips go from ${start.toArray()} to ${back.toArray()}`);
    assert.ok(on(0.26, p => p.hand[n]).z < back.z - 0.1, `${name}: near hand is not behind the hips`);
    assert.ok(lean(0.33) > -0.04 && lean(0.5) < -0.2, `${name}: leans by ${lean(0.33)}, then ${lean(0.5)}`);
    // The far leg goes across in front, over the withers, with the hand out of its way and no knee in the chest.
    const over = r.frames.findIndex(f => onHorse(f, f.pose.ankle[o], side).x > 0), foot = onHorse(r.frames[over], r.frames[over].pose.ankle[o], side);
    assert.ok(foot.y > 1.65 && foot.z > 0.2, `${name}: foot crosses at ${foot.toArray()}`);
    const tightest = Math.max(...r.frames.slice(0, 120).map(f => bend(f, o)));
    assert.ok(tightest < 115, `${name}: hip bends by ${tightest.toFixed(0)} degrees`);
    const gap = Math.min(...r.frames.slice(40, 110).map(({ pose: p }) => Math.min(...[0, 0.33, 0.67, 1].map(k => p.knee[o].clone().lerp(p.ankle[o], k).distanceTo(p.hand[o])))));
    assert.ok(gap > 0.07, `${name}: leg passes the hand at ${gap.toFixed(2)} m`);
  }
  const facing = variant === 'rear_hop' ? 0 : 1.2 * side;
  assert.ok(Math.abs(r.loco.heading - facing) < 0.05, `${name}: faces ${r.loco.heading}`);
  console.log(`OK off, ${name}: at most ${worst.toFixed(1)} m/s per tick, falls at ${g.toFixed(1)} m/s²`);
}
for (const speed of [5, 6.6, 8]) {
  const r = ride({ x: 0.95, z: 0, heading: 0 }, 'front_slide', speed), { worst, where } = jolt(r);
  assert.ok(Math.abs(r.time - 1.14) < 0.02, `off at ${speed} m/s: takes ${r.time} s`);
  assert.ok(worst < 6, `off at ${speed} m/s: ${where} jumps by ${worst.toFixed(1)} m/s`);
  const g = falls(r, 0.72, 0.9);
  assert.ok(g > 7.5 && g < 14, `off at ${speed} m/s: falls at ${g.toFixed(1)} m/s²`);
  // Lands on the run and keeps going.
  const pace = (a: number, b: number) => (r.frames[Math.round(b / DT)].pose.pelvis.z - r.frames[Math.round(a / DT)].pose.pelvis.z) / (b - a);
  assert.ok(pace(0.96, 1.12) > 0.6 * pace(0.8, 0.92), `off at ${speed} m/s: runs on at ${pace(0.96, 1.12).toFixed(1)} m/s`);
  const landing = strays(r, 0.945, 1, f => f.pose.soleToe[1]);
  assert.ok(landing < 0.05, `off at ${speed} m/s: the foot it lands on slides ${landing.toFixed(3)} m`);
  console.log(`OK off at ${speed} m/s: at most ${worst.toFixed(1)} m/s per tick, falls at ${g.toFixed(1)} m/s²`);
}
for (const slope of [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]] as [number, number][]) for (const go of ['mount', 'rear_hop', 'front_slide'] as const) {
  const r = ride({ x: 0.95, z: 0.1, heading: -Math.PI / 2 }, go, 0, { slope }), { worst, where } = jolt(r), name = `${go} on ground that rises ${slope}`;
  assert.ok(worst < 8, `${name}: ${where} jumps by ${worst.toFixed(1)} m/s`);
  const under = (v: Vector3) => r.terrain.heightAt(v.x, v.z) + DIM.limbR - v.y;
  const deepest = Math.max(...r.frames.flatMap(({ pose }) => [...pose.soleToe, ...pose.soleAnkle].map(under)));
  assert.ok(deepest < 0.01, `${name}: a foot goes ${deepest.toFixed(3)} m into the ground`);
  // What stands, stands on the ground: the foot that pushes off, or both after landing.
  for (const { pose } of r.frames.slice(...(go === 'mount' ? [36, 48] : [go === 'rear_hop' ? 112 : 141, 148]))) for (const i of go === 'mount' ? [1] : [0, 1]) {
    const gap = -Math.max(under(pose.soleToe[i]), under(pose.soleAnkle[i]));
    assert.ok(gap < 0.02, `${name}: foot ${i} stands ${gap.toFixed(3)} m above the ground`);
  }
  console.log(`OK ${name}: at most ${worst.toFixed(1)} m/s per tick, ${(deepest * 100).toFixed(1)} cm into the ground`);
}
{
  const stand = ride({ x: 0.95, z: 0, heading: 0 }, 'rear_hop'), p = stand.loco;
  assert.ok(Math.abs(p.pelvisY - IDLE_HIP_H) < 0.02 && stand.mount.state === 'unmounted' && !stand.horse.isMountedOrBusy, `stands at ${p.pelvisY}, ${DIM.L}`);
  console.log('OK stands up again beside a free horse');
}
