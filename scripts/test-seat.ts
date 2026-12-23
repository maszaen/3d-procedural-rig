/**
 * The drawn thighs: crouching, sitting and landing they leave the trunk at its bottom, so that no long seat hangs below
 * them. Standing, walking and running keep the leg where it was.
 *
 * node_modules/.bin/esbuild scripts/test-seat.ts --bundle --platform=node --outfile=/tmp/seat.cjs && node /tmp/seat.cjs
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ActionMachine } from '../src/sim/actionMachine';
import { DIM } from '../src/sim/dims';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { Terrain } from '../src/sim/terrain';
import { thighRoot } from '../src/sim/view';

const DT = 1 / 120;
const root = new THREE.Vector3(), down = new THREE.Vector3(), inv = new THREE.Quaternion();

/** For both legs: degrees between thigh and trunk, seat left hanging below the thigh and how far the root moved (m). */
function legs(actions: ActionMachine) {
  const p = actions.curWorldPose;
  return [0, 1].map(i => {
    thighRoot(p.pelvis, p.torsoQ, p.hip[i], p.knee[i], root);
    down.set(0, -1, 0).applyQuaternion(p.torsoQ);
    const bend = THREE.MathUtils.radToDeg(p.knee[i].clone().sub(p.hip[i]).angleTo(down));
    const at = root.clone().sub(p.pelvis).applyQuaternion(inv.copy(p.torsoQ).invert());
    return { bend, seat: DIM.torsoR + at.y - DIM.limbR, moved: root.distanceTo(p.hip[i]), side: at.x };
  });
}

function play(steps: number, tick: (i: number, loco: Locomotion, actions: ActionMachine) => void) {
  const loco = new Locomotion(new Terrain());
  loco.reset(0, 0, 0, 0);
  const rig = new Rig(loco);
  rig.update(1, 0);
  const actions = new ActionMachine(loco, rig);
  const seen: ReturnType<typeof legs>[] = [];
  let last: THREE.Vector3[] | null = null, jump = 0;
  for (let i = 0; i < steps; i++) {
    tick(i, loco, actions);
    actions.step(DT);
    seen.push(legs(actions));
    // Relative to the hip the root only slides, it never jumps.
    const p = actions.curWorldPose;
    const now = [0, 1].map(k => thighRoot(p.pelvis, p.torsoQ, p.hip[k], p.knee[k], new THREE.Vector3()).sub(p.hip[k]));
    if (last) for (const k of [0, 1]) jump = Math.max(jump, now[k].distanceTo(last[k]));
    last = now;
  }
  assert.ok(jump < 0.03, `thigh root jumps ${jump}`);
  return seen;
}

const still = (_: number, loco: Locomotion) => loco.stopCommand();
for (const [name, seen] of [
  ['crouch', play(300, (i, loco) => { loco.stance = 'crouch'; still(i, loco); }).slice(-1)],
  ['chair', play(300, (i, loco) => {
    if (i === 0) Object.assign(loco, { restSupport: { kind: 'seat', surfaceY: 0.45, back: 0.3 }, resting: true });
    still(i, loco);
  }).slice(-1)],
  ['jump', play(260, (i, loco, actions) => { still(i, loco); if (i === 60) actions.jumpOrClimb(); }).slice(60)],
] as const) {
  const folded = seen.flat().filter(l => l.bend > 55);
  assert.ok(folded.length, `${name}: legs fold`);
  for (const l of folded) {
    assert.ok(l.seat < 0.04, `${name}: seat hangs ${l.seat} below the thigh`);
    if (l.bend > 78) assert.ok(Math.abs(l.side) < 0.045, `${name}: root inside the trunk`);
  }
  console.log(`OK ${name}`);
}
for (const [name, speed, most] of [['standing', 0, 1e-6], ['walk', 1.4, 0.03], ['run', 5.6, 0.1]] as const) {
  const seen = play(420, (_, loco) => (speed ? loco.setVelocity(0, speed) : loco.stopCommand())).slice(300).flat();
  const moved = Math.max(...seen.map(l => l.moved));
  assert.ok(moved <= most, `${name}: thigh root moved ${moved}`);
  console.log(`OK ${name} moved ${(moved * 100).toFixed(1)} cm`);
}
