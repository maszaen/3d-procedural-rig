/**
 * Jumps from standing, walking and running, against what motion capture of people jumping shows:
 * the hips leave the ground at the speed of the jump, a run is left off one foot with the other knee up,
 * and the legs give way under a landing while the body keeps moving.
 *
 * node_modules/.bin/esbuild scripts/test-jump.ts --bundle --platform=node --outfile=/tmp/jump.cjs && node /tmp/jump.cjs
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ActionMachine } from '../src/sim/actionMachine';
import { DIM } from '../src/sim/dims';
import { Locomotion } from '../src/sim/locomotion';
import { lerp } from '../src/sim/mathx';
import { Rig } from '../src/sim/rig';
import { Terrain } from '../src/sim/terrain';

const DT = 1 / 120;
const JOINTS = ['pelvis', 'headC', 'hand', 'knee', 'ankle'] as const;
type Jump = Parameters<ActionMachine['triggerJump']>[0] | 'space';

function player() {
  const loco = new Locomotion(new Terrain());
  loco.reset(0, 0, 0, 0);
  const rig = new Rig(loco);
  rig.update(1, 0);
  return { loco, actions: new ActionMachine(loco, rig) };
}

/** Move for `runUp` steps, jump, and record every pose until well after the landing. */
function record(speed: number, runUp: number, jump: Jump) {
  const { loco, actions } = player();
  const drive = () => (speed ? loco.setVelocity(0, speed) : loco.stopCommand());
  for (let i = 0; i < runUp; i++) {
    drive();
    actions.step(DT);
  }
  if (jump === 'space') actions.jumpOrClimb();
  else actions.triggerJump(jump);
  type Step = { x: number; z: number; stands: boolean[] } & Record<(typeof JOINTS)[number] | 'hip' | 'toe' | 'sole', THREE.Vector3[]>;
  const steps: Step[] = [];
  let off = 0, down = 0;
  for (let i = 0; i < 260; i++) {
    if (i === 6) actions.setJumpHeld(false);
    drive();
    actions.step(DT);
    if (!off && actions.state === 'airborne') off = i;
    if (off && !down && actions.state !== 'airborne') down = i;
    const p = actions.curWorldPose;
    const pair = (v: [THREE.Vector3, THREE.Vector3]) => v.map(a => a.clone());
    steps.push({
      x: loco.x, z: loco.z, stands: loco.legs.map(l => l.mode === 'stance'),
      pelvis: [p.pelvis.clone()], headC: [p.headC.clone()], hand: pair(p.hand), knee: pair(p.knee), ankle: pair(p.ankle),
      hip: pair(p.hip), toe: pair(p.soleToe), sole: pair(p.soleAnkle),
    });
  }
  assert.ok(off && down, 'jump took off and landed');
  /** Largest change of a joint's velocity in one step (m/s). */
  const jolt = (key: (typeof JOINTS)[number], from: number, to: number) => {
    let worst = 0;
    for (let i = Math.max(2, from); i < Math.min(steps.length, to); i++) steps[i][key].forEach((v, k) => {
      worst = Math.max(worst, v.clone().addScaledVector(steps[i - 1][key][k], -2).add(steps[i - 2][key][k]).length() / DT);
    });
    return worst;
  };
  const hipSpeed = (i: number) => (steps[i].pelvis[0].y - steps[i - 1].pelvis[0].y) / DT;
  const bend = (i: number, leg: number) => {
    const s = steps[i];
    return 180 - THREE.MathUtils.radToDeg(s.hip[leg].clone().sub(s.knee[leg]).angleTo(s.ankle[leg].clone().sub(s.knee[leg])));
  };
  return { steps, off, down, jolt, hipSpeed, bend };
}

const cases: [string, number, number][] = [['standing', 0, 60], ['walk', 1.4, 300], ['brisk walk', 2, 300], ['jog', 3.2, 300]];
for (let phase = 0; phase < 78; phase += 6) cases.push(['run ' + phase, 5.6, 300 + phase]);

for (const [name, speed, runUp] of cases) {
  const r = record(speed, runUp, 'space');
  const { steps, off, down } = r;
  // Nothing on the body is thrown from one speed to another in a single step.
  assert.ok(r.jolt('pelvis', 0, 260) < 3.5, `${name}: hips jolt ${r.jolt('pelvis', 0, 260)}`);
  assert.ok(r.jolt('headC', 0, 260) < 4, `${name}: head jolts ${r.jolt('headC', 0, 260)}`);
  assert.ok(r.jolt('hand', 0, 260) < 5, `${name}: hands jolt ${r.jolt('hand', 0, 260)}`);
  assert.ok(r.jolt('knee', off - 2, off + 25) < 7, `${name}: knees jolt at take-off ${r.jolt('knee', off - 2, off + 25)}`);
  // The push already has the speed of the flight, and the flight that of the landing.
  assert.ok(Math.abs(r.hipSpeed(off) - r.hipSpeed(off + 1)) < 0.6, `${name}: speed lost at take-off`);
  assert.ok(Math.abs(r.hipSpeed(down - 1) - r.hipSpeed(down + 1)) < 0.6, `${name}: speed lost at touchdown`);
  assert.ok(off <= 24, `${name}: ${off} steps until take-off`);
  let slide = 0, low = Infinity;
  steps.forEach((s, i) => s.toe.forEach((toe, k) => {
    low = Math.min(low, toe.y, s.sole[k].y);
    const was = i && steps[i - 1];
    if (was && i > down && s.stands[k] && was.stands[k] && toe.y < 0.03) slide = Math.max(slide, Math.hypot(toe.x - was.toe[k].x, toe.z - was.toe[k].z));
  }));
  assert.ok(low > 0.02, `${name}: foot in the ground, ${low}`);
  assert.ok(slide < 0.006, `${name}: foot slides on landing, ${slide}`);

  const at = steps[off], behind = [0, 1].map(k => at.pelvis[0].z - at.ankle[k].z);
  const push = behind[0] > behind[1] ? 0 : 1, front = 1 - push;
  const extended = at.hip[push].distanceTo(at.ankle[push]) / DIM.L;
  assert.ok(extended > (speed > 4 ? 0.86 : 0.95), `${name}: pushing leg extended to ${extended}`);
  assert.ok(at.ankle[push].y - at.toe[push].y > 0.09, `${name}: off the toes`);
  if (speed) {
    assert.ok(behind[push] > 0.08 && behind[front] < 0.25, `${name}: one foot pushes from behind`);
    const mid = steps[Math.round(lerp(off, down, 0.3))];
    assert.ok(mid.knee[front].y > mid.pelvis[0].y - 0.3, `${name}: leading knee up`);
    const touch = steps[down];
    assert.ok(touch.toe[front].y < 0.05 && touch.toe[push].y > 0.12, `${name}: lands on the leading leg`);
  } else assert.ok(Math.abs(at.toe[0].y - at.toe[1].y) < 0.01, `${name}: both feet push`);

  // The legs give way, deeply at rest and briefly in a run, and come back up.
  const landing = speed ? front : 0;
  const deep = Math.max(...Array.from({ length: 40 }, (_, k) => r.bend(down + k, landing)));
  assert.ok(deep > 60 && deep < 130, `${name}: knee bends ${deep} on landing`);
  if (!speed) assert.ok(r.bend(down + 100, 0) < 25 && r.hipSpeed(down + 100) < 0.1, `${name}: stands up again`);
  console.log(`OK ${name.padEnd(11)} off ${off} hips ${r.jolt('pelvis', 0, 260).toFixed(1)} hands ${r.jolt('hand', 0, 260).toFixed(1)} landing knee ${deep.toFixed(0)}`);
}

{
  // On a timeline: same take-off time, same flight, same landing spot, wherever the actor was looking.
  for (const [x, z] of [[0, 2], [0, -1.6], [1.8, 0]]) {
    const r = record(0, 60, { height: 0.3, toX: x, toZ: z });
    const flight = 2 * Math.sqrt(2 * 0.3 / 9.81);
    assert.equal(r.off, 20);
    assert.ok(Math.abs((r.down - r.off) * DT - flight) < 0.02, 'flight time');
    const at = r.steps[r.down];
    assert.ok(Math.hypot(at.x - x, at.z - z) < 0.12, `landed ${at.x} ${at.z} for ${x} ${z}`);
    assert.ok(r.jolt('pelvis', 0, 260) < 3 && r.jolt('hand', 0, 260) < 5.5, 'smooth');
  }
  console.log('OK timeline jumps');
}

{
  // Landing and jumping again, and turning right round, without a knee snapping to the other side.
  for (const speed of [2.5, 4.5, 5.6]) for (let phase = 0; phase < 78; phase += 13) {
    const { loco, actions } = player();
    let a: THREE.Vector3[] = [], b: THREE.Vector3[] = [], worst = 0;
    for (let i = 0; i < 400; i++) {
      loco.setVelocity(0, i < 240 + phase ? speed : -speed);
      actions.step(DT);
      const knees = actions.curWorldPose.knee.map(k => k.clone());
      if (i > 60) knees.forEach((k, j) => { worst = Math.max(worst, k.clone().addScaledVector(b[j], -2).add(a[j]).length() / DT); });
      a = b;
      b = knees;
    }
    assert.ok(worst < 12, `knee snaps ${worst} turning at ${speed}, phase ${phase}`);
  }
  console.log('OK turning round');
}
