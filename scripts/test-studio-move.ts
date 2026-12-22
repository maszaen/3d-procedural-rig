import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Terrain } from '../src/sim/terrain';
import { Locomotion, BODY_R } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { applyHorseLegFK, LEG_SIDES, type HorseJoints } from '../src/sim/horseFK';
import { HorseLocomotion } from '../src/sim/horseLocomotion';
import { captureWorldPose, createWorldPose } from '../src/sim/worldPose';
import { applyHumanAnim, createHumanFrames, mirrorValues, sampleTrack, type ActorAnimTrack } from '../src/studio/anim/animRig';
import { applyHorseAnim, horseDelta, transformWorldPose } from '../src/studio/anim/animRig';
import { HORSE_FLOATS, HUMAN_FLOATS, packHorse, packHuman, rebaseHorseRoot, rebaseHumanRoot, unpackHorse, unpackHuman } from '../src/studio/anim/takes';
import { ProceduralHorseMove, ProceduralMove, type HorsePace } from '../src/studio/anim/proceduralMove';

const near = (a: number, b: number, eps = 0.0002) => assert(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
function trial(terrain: Terrain, z: number, pace: 'walk' | 'run') {
  const l = new Locomotion(terrain);
  l.reset(0, 0, 0, 0);
  const base = captureWorldPose(l, new Rig(l), createWorldPose());
  terrain.refY = 13;
  const move = new ProceduralMove(terrain, base, pace);
  assert(!move.finish(), 'click without movement');
  move.aim(0, z, 0);
  move.preview(250);
  const before = move.samples.slice();
  assert(move.finish());
  assert.deepEqual(move.samples.slice(0, before.length), before);
  assert.equal(terrain.refY, 13);
  assert(move.samples.every(Number.isFinite));
  console.log(pace, 'frames', move.frames, 'target', move.target.toArray(), 'end', move.pose.pelvis.toArray());
  return { base, move };
}

const { base, move } = trial(new Terrain(), 3, 'walk');
const run = trial(new Terrain(), 3, 'run').move;
assert(run.frames < move.frames);
near(move.pose.pelvis.z, 3, 0.09);
near(run.pose.pelvis.z, 3, 0.12);
const obstacle = new Terrain();
obstacle.addSolid(0, 2, 4, 0.04, 0, 3);
const wall = trial(obstacle, 6, 'run').move;
assert(wall.pose.pelvis.z > 1);
for (let i = 0; i < wall.samples.length; i += HUMAN_FLOATS) {
  assert(wall.samples[i + 2] < 2 - BODY_R + 0.04);
}
const curb = new Terrain();
curb.addBox(0, 2.5, 4, 3, 0.16);
near(trial(curb, 3, 'walk').move.pose.groundY, 0.16, 0.02);

const track: ActorAnimTrack = { rig: 'human', ch: {
  'root.ty': [{ f: 15, v: 1.2 }, { f: 40, v: 0 }],
  'root.ry': [{ f: 15, v: 50 }],
  'root.tx': [{ f: 10, v: 2 }, { f: 90, v: 0 }],
}, layers: [{ id: 'a', name: 'a', weight: 0.5, ch: { 'root.tz': [{ f: 6, v: -1.4 }] } }] };
const samples = move.samples.slice();
rebaseHumanRoot(samples, track, 10);
const out = createWorldPose();
for (let i = 0; i < move.frames; i++) {
  const wp = unpackHuman(samples, i * HUMAN_FLOATS, createWorldPose());
  const expected = unpackHuman(move.samples, i * HUMAN_FLOATS, createWorldPose());
  applyHumanAnim(wp, sampleTrack(track, 10 + i), out);
  near(out.pelvis.distanceTo(expected.pelvis), 0);
  near(out.groundY, expected.groundY);
  near(out.ankle[0].distanceTo(expected.ankle[0]), 0);
}
applyHumanAnim(base, { 'root.ty': 2 }, out);
near(out.groundY, base.groundY + 2);
near(out.ankle[0].y, base.ankle[0].y + 2);

const frames = createHumanFrames();
applyHumanAnim(base, { 'elbow_L.rx': 210, 'knee_R.rx': 210, 'chest.rx': 120, 'head.ry': 85 }, out, frames);
near(frames.angle['elbow_L.rx'], 150);
near(frames.angle['knee_R.rx'], 135);
near(frames.angle['chest.rx'], 80);
assert(frames.angle['head.ry'] <= 80.001);
near(out.knee[1].distanceTo(out.ankle[1]), base.knee[1].distanceTo(base.ankle[1]));
assert.deepEqual(mirrorValues('human', { 'shoulder_L.rz': 21, 'ankle_R.ry': 12, 'root.tx': 2 }),
  { 'shoulder_R.rz': 21, 'ankle_L.ry': 12, 'root.tx': -2 });
applyHumanAnim(base, { 'shoulder_R.rx': 230, 'shoulder_R.rz': 15 }, out, frames);
near(frames.angle['shoulder_R.rx'], 180);
assert(out.elbow[1].y > out.shoulder[1].y);

for (const [i, side] of LEG_SIDES.entries()) {
  const top = new THREE.Vector3(0, 1.2, 0);
  const mid = new THREE.Vector3(0, 0.7, 0);
  const fet = new THREE.Vector3(0, 0.2, 0);
  const shoe = new THREE.Quaternion();
  const hoof = new THREE.Vector3();
  const hinge = (i < 2 ? 'carpus_' : 'hock_') + side + '.rx';
  const joint = (i < 2 ? 'shoulder_' : 'hip_') + side;
  const edits: HorseJoints = { offsets: {}, angle: {}, range: {} };
  applyHorseLegFK(edits, i, top, mid, fet, hoof, shoe);
  near(hoof.length(), 0);
  edits.offsets = { [hinge]: 200, [joint + '.rx']: 40, [joint + '.rz']: 14,
    ['fetlock_' + side + '.rx']: 50, ['hoof_' + side + '.rx']: -90 };
  applyHorseLegFK(edits, i, top, mid, fet, hoof, shoe);
  near(edits.angle[hinge], i < 2 ? 140 : 130);
  near(edits.angle[joint + '.rx'], 35);
  near(edits.angle['hoof_' + side + '.rx'], -60);
  near(mid.clone().sub(top).angleTo(fet.clone().sub(mid)) * 180 / Math.PI, edits.angle[hinge]);
  near(top.distanceTo(mid), 0.5);
  near(mid.distanceTo(fet), 0.5);
  near(fet.distanceTo(hoof), 0.2);
  assert(i % 2 === 0 ? mid.x > 0 : mid.x < 0);
  near(shoe.length(), 1);
}
assert.deepEqual(mirrorValues('horse', { 'shoulder_FL.rz': 7, 'ear_R.ry': 12, 'hoof_HR.tx': 0.2 }),
  { 'shoulder_FR.rz': 7, 'ear_L.ry': -12, 'hoof_HL.tx': -0.2 });
function ride(terrain: Terrain, x: number, z: number, pace: HorsePace) {
  const horse = new HorseLocomotion(terrain);
  horse.reset(0, 0, 0, 0);
  const start = { ...horse.curSnap, hoovesWorld: horse.curSnap.hooves };
  terrain.refY = 12;
  const m = new ProceduralHorseMove(terrain, 'buck', start, pace, null);
  assert(!m.finish());
  m.aim(x, z, 0);
  m.preview(200);
  const first = m.samples.slice();
  assert(m.finish());
  assert.deepEqual(m.samples.slice(0, first.length), first);
  assert.equal(terrain.refY, 12);
  assert(m.samples.every(Number.isFinite));
  for (let i = 0; i < m.samples.length; i += HORSE_FLOATS) {
    for (const side of [0, 1]) {
      const j = i + 18 + side * 4;
      const dist = Math.hypot(...[0, 1, 2].map((d) => m.samples[j + d] - m.samples[j + 8 + d]));
      assert(dist > 0.145, `${pace} hoof overlap at f${i / HORSE_FLOATS} (${dist})`);
    }
  }
  near(m.pose.x, m.target.x, 0.08);
  near(m.pose.z, m.target.z, 0.08);
  for (const h of m.pose.hoovesWorld) near(h.y, 0, 0.001);
  const n = m.samples.length / HORSE_FLOATS;
  console.log(pace, n, 'horse frames', m.pose.x, m.pose.z);
  return m;
}

const walk = ride(new Terrain(), 0, 3, 'walk');
ride(new Terrain(), 0, 1.781, 'walk');
ride(new Terrain(), 1, 0, 'walk');
ride(new Terrain(), 0, -2, 'walk');
ride(new Terrain(), 0.1, 0, 'walk');
for (const [pace, z, speed] of [['trot', 6, 2.8], ['canter', 28, 5.5], ['gallop', 66, 9]] as const) {
  const { samples: a } = ride(new Terrain(), 0, z, pace);
  let max = 0;
  for (let i = HORSE_FLOATS; i < a.length; i += HORSE_FLOATS) max = Math.max(max, (a[i + 1] - a[i + 1 - HORSE_FLOATS]) * 24);
  assert(max > speed, `${pace} too slow (${max})`);
}
const stopped = ride(obstacle, 0, 8, 'gallop');
assert(stopped.target.z > 0 && stopped.target.z < 0.85);
for (let i = 0; i < stopped.samples.length; i += HORSE_FLOATS) assert(stopped.samples[i + 1] < 0.85);

// Paired world samples must return to the same saddle after a layered Root replay.
const horseTrack: ActorAnimTrack = { ...track, rig: 'horse' };
const clip = { id: 'ride', name: 'Ride', createdAt: '', mounted: true, n: walk.samples.length / HORSE_FLOATS,
  horse: walk.samples.slice(), human: [] as number[] };
for (let i = 0; i < clip.n; i++) packHuman(base, clip.human);
rebaseHorseRoot(clip, horseTrack, 10);
for (let i = 0; i < clip.n; i++) {
  const offset = i * HORSE_FLOATS;
  const a = unpackHorse(clip.horse.slice(offset, offset + HORSE_FLOATS), 0, walk.pose);
  const b = applyHorseAnim(a, sampleTrack(horseTrack, 10 + i));
  packHorse(b).forEach((value, j) => near(value, walk.samples[offset + j]));
  const wp = unpackHuman(clip.human, i * HUMAN_FLOATS, createWorldPose());
  transformWorldPose(wp, horseDelta(a, b));
  near(wp.pelvis.distanceTo(base.pelvis), 0);
  near(wp.ankle[0].distanceTo(base.ankle[0]), 0);
}
console.log('Studio Move, ground, collision, record replay and FK checks passed');
