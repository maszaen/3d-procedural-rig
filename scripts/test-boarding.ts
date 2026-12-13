// Dari root: node_modules/.bin/esbuild scripts/test-boarding.ts --bundle --platform=node --outfile=/tmp/boarding.cjs && node /tmp/boarding.cjs
import assert from 'node:assert/strict';
import { ActionMachine } from '../src/sim/actionMachine';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { Terrain } from '../src/sim/terrain';
import { Kit } from '../src/sim/kit';
import { crate, fence } from '../src/sim/props';
import { Train, DECK } from '../src/sim/train';
import { PERIOD, railPoint, serviceAt, timetable } from '../src/sim/railway';
import { DIM } from '../src/sim/dims';
import { buildTown } from '../src/sim/town';

const dt = 1 / 120;
function player(t: Terrain, x = 0, z = 0, heading = 0, y = 0) {
  const l = new Locomotion(t);
  l.reset(x, z, heading, y);
  return new ActionMachine(l, new Rig(l));
}
function finish(a: ActionMachine, train?: Train, start = 0) {
  for (let i = 0; i < 360; i++) {
    train?.update(start + (i + 1) * dt, a);
    a.step(dt);
    if (a.state === 'traversal') {
      const p = a.curWorldPose;
      for (const leg of [0, 1]) {
        assert.ok(Math.abs(p.knee[leg].distanceTo(p.ankle[leg]) - DIM.shin) < 0.002);
        assert.ok(Math.abs(p.elbow[leg].distanceTo(p.hand[leg]) - DIM.foreArm) < 0.002);
      }
    }
  }
  assert.equal(a.state, 'grounded');
}

for (const h of [0.52, 1.2, 2.1, 3]) {
  const t = new Terrain();
  t.addBox(0, 1.5, 3, 1.6, h);
  const a = player(t);
  a.jumpOrClimb();
  assert.equal(a.traversal?.kind, h === 1.2 ? 'mantle' : h === 2.1 ? 'pull' : undefined);
  finish(a);
  assert.ok(Math.abs(a.loco.groundS.value - (h === 3 ? 0 : h)) < 0.02, 'box ' + h + ' at ' + a.loco.z);
  console.log('OK box', h);
}
{
  const t = new Terrain();
  fence(new Kit(t, false), -2, 0.7, 2, 0.7);
  const a = player(t);
  a.jumpOrClimb();
  assert.equal(a.traversal?.kind, 'vault');
  finish(a);
  assert.ok(a.loco.z > 1.23);
  t.addSolid(0, 1.32, 3, 0.5);
  const blocked = player(t);
  blocked.jumpOrClimb();
  assert.equal(blocked.traversal, null);
  console.log('OK fence and obstructed landing');
}
{
  const t = new Terrain();
  crate(new Kit(t, false), 0, 0, 1.3, 1.3);
  const a = player(t);
  a.jumpOrClimb();
  finish(a);
  assert.ok(Math.abs(a.loco.groundS.value - 1.3) < 0.02);
}
const t = new Terrain();
buildTown(new Kit(t, false));
const train = new Train(t);
for (const [x, z, yaw] of [[85.2, 41.1, Math.PI], [83, 34.2, Math.PI / 2], [83, 13.1, Math.PI / 2]]) {
  const a = player(t, x, z, yaw);
  a.jumpOrClimb();
  assert.ok(a.traversal, 'boarding at ' + z);
  finish(a, train);
  assert.ok(Math.abs(a.loco.groundS.value - DECK) < 0.04, 'boarded deck at ' + z);
  console.log('OK boarded', x, z);
}
for (let z = -27; z < 40; z += 0.1) {
  assert.equal(t.heightAt(85.2, z, DECK), DECK);
  assert.ok(!t.collideCircle(85.2, z, 0.37, undefined, DECK).hit, 'aisle blocked ' + z);
}
const rider = player(t, 85.2, 0, Math.PI, DECK);
for (let tick = 1; tick <= PERIOD * 20; tick++) {
  const time = tick / 20;
  train.update(time, rider);
  const pos = railPoint(serviceAt(time).s);
  assert.ok(Math.hypot(rider.loco.x - pos.x, rider.loco.z - pos.z) < 1.1, 'lost contact at ' + time);
  assert.equal(t.heightAt(rider.loco.x, rider.loco.z, DECK), DECK);
}
console.log('OK entire journey, including both turnarounds');

train.update(0);
const walker = player(t, 85.2, 41.1, Math.PI);
walker.jumpOrClimb();
finish(walker, train);
walker.loco.setVelocity(0, -2);
for (let i = 0; i < 120 * 32; i++) {
  train.update(3 + i * dt, walker);
  walker.step(dt);
}
console.log('Walk result', walker.loco.x, walker.loco.z, walker.loco.groundS.value, walker.state);
assert.ok(walker.loco.z < -18 && Math.abs(walker.loco.groundS.value - DECK) < 0.06);
walker.loco.stopCommand();
for (let i = 0; i < 120 * 103; i++) {
  train.update(35 + i * dt, walker);
  walker.step(dt);
  if (i % 120 === 0) assert.ok(Math.abs(walker.loco.groundS.value - DECK) < 0.06, 'fell off at ' + i * dt);
}
assert.ok(train.frames[2].contains(walker.loco.x, walker.loco.z));
console.log('OK traversed entire consist, travelled through a curve');
for (const z of [0.68, 0.94, 1.45]) {
  const ground = new Terrain();
  crate(new Kit(ground, false), 0, 0, z, 0.6);
  const a = player(ground);
  a.jumpOrClimb();
  assert.equal(a.traversal, null);
  finish(a);
  assert.ok(Math.abs(a.loco.z - z) < 0.12 && Math.abs(a.loco.groundS.value - 0.6) < 0.03);
  console.log('OK ordinary jump to low crate at', z);
}
for (const stop of timetable) {
  train.update(stop.arrival);
  const spot = train.boardingSpot(t);
  assert.ok(spot, 'missing platform ' + stop.name);
  const a = player(t, spot.x, spot.z, spot.heading * Math.PI / 180, spot.y);
  a.jumpOrClimb();
  assert.ok(a.traversal?.frame, 'platform ' + stop.name);
  finish(a, train, stop.arrival);
  assert.ok(Math.abs(a.loco.groundS.value - DECK) < 0.05);
  console.log('OK platform', stop.name);
}

for (const h of [0.72, 0.75]) {
  const ground = new Terrain();
  crate(new Kit(ground, false), 0, 0, 1.1, h);
  const a = player(ground);
  a.jumpOrClimb();
  assert.equal(a.traversal?.kind, h === 0.72 ? undefined : 'mantle');
  finish(a);
  assert.ok(Math.abs(a.loco.groundS.value - h) < 0.03, 'edge of jump reach ' + h);
}

// Tangan sudah memegang tepi ketika kereta mulai berakselerasi.
for (const time of [59.7, 63]) {
  train.update(time);
  const car = train.frames[6];
  const a = player(t, car.x - 2.2, car.z, Math.PI / 2);
  a.jumpOrClimb();
  assert.equal(a.traversal?.frame, car);
  finish(a, train, time);
  assert.ok(car.contains(a.loco.x, a.loco.z));
  assert.ok(Math.abs(a.loco.z - car.z) < 0.02 && Math.abs(a.loco.groundS.value - DECK) < 0.03);
}
console.log('OK boarding during departure');
