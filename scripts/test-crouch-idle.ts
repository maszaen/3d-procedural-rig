import assert from 'node:assert/strict';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { Terrain } from '../src/sim/terrain';

const dt = 1 / 120;
const loco = new Locomotion(new Terrain());
const rig = new Rig(loco);
function advance(ticks: number) {
  for (let tick = 0; tick < ticks; tick++) {
    loco.step(dt);
    rig.update(dt);
  }
}

loco.stance = 'crouch';
for (const speed of [1.05, 2.8]) {
  loco.setVelocity(0, speed);
  advance(220);
  assert.equal(loco.crouchRest, 0);
  loco.stopCommand();
  advance(54);
  assert.equal(loco.crouchRest, 0);

  // A tap at 450 ms starts a fresh wait, even if the character barely moves.
  loco.setVelocity(0, speed);
  advance(1);
  loco.stopCommand();
  advance(60);
  assert.ok(loco.crouchRest < 1e-10);
  const readyHip = rig.pose.pelvis.y;
  advance(1);
  assert.ok(loco.crouchRest > 0);
  advance(119);
  assert.ok(rig.pose.pelvis.y < readyHip - 0.10);
  assert.ok(rig.pose.knee[1].y > 0.03 && rig.pose.knee[1].y < 0.16);
}

loco.reset(0, 0, 0);
assert.equal(loco.crouchRest, 0);
console.log('Crouch idle timing and rear knee placement passed.');
