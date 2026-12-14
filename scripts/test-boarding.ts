// Dari root: node_modules/.bin/esbuild scripts/test-boarding.ts --bundle --platform=node --outfile=/tmp/boarding.cjs && node /tmp/boarding.cjs
import assert from 'node:assert/strict';
import { ActionMachine } from '../src/sim/actionMachine';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { Terrain } from '../src/sim/terrain';
import { Kit } from '../src/sim/kit';
import { crate, fence } from '../src/sim/props';
import { HorseLocomotion } from '../src/sim/horseLocomotion';
import { Train, DECK, FAST, GUARD, REAR_BAR } from '../src/sim/train';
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
for (const [x, z, yaw] of [[85.2, 82, Math.PI], [87.4, 46.6, -Math.PI / 2], [83, 46.6, Math.PI / 2], [83, -1, Math.PI / 2]]) {
  const a = player(t, x, z, yaw);
  a.jumpOrClimb();
  assert.ok(a.traversal, 'boarding at ' + z);
  finish(a, train);
  assert.ok(Math.abs(a.loco.groundS.value - DECK) < 0.04, 'boarded deck at ' + z);
  console.log('OK boarded', x, z);
}
for (let z = -27; z < 80; z += 0.1) {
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
const walker = player(t, 85.2, 82, Math.PI);
walker.jumpOrClimb();
finish(walker, train);
walker.loco.setVelocity(0, -2);
for (let i = 0; i < 120 * 52; i++) {
  train.update(3 + i * dt, walker);
  walker.step(dt);
}
console.log('Walk result', walker.loco.x, walker.loco.z, walker.loco.groundS.value, walker.state);
assert.ok(walker.loco.z < -18 && Math.abs(walker.loco.groundS.value - DECK) < 0.06);
walker.loco.stopCommand();
for (let i = 0; i < 120 * 83; i++) {
  train.update(55 + i * dt, walker);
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
for (const time of [59.7, 63, 68, 75]) {
  train.update(time);
  const car = train.frames[7];
  const a = player(t, car.x - 2.2, car.z, Math.PI / 2);
  a.jumpOrClimb();
  assert.ok(a.traversal?.frame === car, 'supply at ' + time);
  finish(a, train, time);
  assert.ok(car.contains(a.loco.x, a.loco.z));
  assert.ok(Math.abs(a.loco.z - car.z) < 0.02 && Math.abs(a.loco.groundS.value - DECK) < 0.03);
}
console.log('OK boarding during departure');

assert.deepEqual(train.frames.map(f => f.car.kind), [
  'engine', 'tender', 'coach', 'dining', 'flat', 'sleeper', 'coach', 'flat', 'sleeper', 'parlor',
]);

// Hitung titik kontak di koordinat lokal. Pada fase menggantung, kedua
// telapak harus diam terhadap palang walaupun kereta melaju.
for (const time of [0, 68, 75]) {
  for (const [i, u, v, heading, kind] of [
    [7, -2.26, 0, Math.PI / 2, 'rail'], [4, 2.26, 0, -Math.PI / 2, 'grip'],
    [9, -1, -7.63, 0, 'grip'], [9, 1, -7.63, 0, 'grip'],
    [9, -0.7, -7.74, 0, 'grip'], [9, 1.34, -7.61, 0, 'grip'],
    [9, 0, -7.86, 0, time === 0 ? 'mantle' : undefined],
    [4, 2.26, -4.24, -Math.PI / 2, undefined],
  ] as const) {
    train.update(time);
    const f = train.frames[i];
    const a = player(t, f.x - u, f.z - v, f.yaw + heading);
    a.jumpOrClimb();
    assert.equal(a.traversal?.kind, kind, 'access ' + [time, i, u, v]);
    if (!kind) continue;
    const p = a.traversal!;
    for (let j = 1; j <= 360; j++) {
      train.update(time + j * dt, a);
      a.step(dt);
      const phase = j * dt / p.duration;
      // Selama blend kembali ke idle, pinggul tidak boleh tertinggal di dunia.
      if (phase > 1 && phase < 1.1) {
        const hip = a.curWorldPose.pelvis;
        assert.ok(Math.hypot(hip.x - a.loco.x, hip.z - a.loco.z) < 0.05, 'sliding on landing');
      }
      if (kind === 'mantle') continue;
      if (phase > 0.285 && phase < 0.45) {
        for (const hand of a.curWorldPose.hand) {
          const q = f.local(hand.x, hand.z);
          assert.ok(Math.abs(hand.y - (f.tail ? REAR_BAR : GUARD) - 0.035) < 0.012, 'grip y ' + hand.y);
          if (f.tail) assert.ok(Math.abs(q.u) >= 0.68 && Math.abs(q.u) <= 1.46, 'hand missed rail');
          assert.ok(Math.abs(f.tail ? q.v + 6.55 : Math.abs(q.u) - 1.36) < 0.01);
        }
      }
      if (kind === 'rail' && phase > 0.495 && phase < 0.585) {
        assert.ok(Math.abs(a.curWorldPose.toe[1].y - DECK - DIM.ankleH) < 0.017);
      }
      if (kind === 'rail' && phase > 0.646 && phase < 0.746) {
        assert.ok(Math.abs(a.curWorldPose.ankle[0].y - GUARD - DIM.ankleH) < 0.01);
      }
    }
    assert.ok(f.contains(a.loco.x, a.loco.z));
    assert.ok(Math.abs(a.loco.groundS.value - DECK) < 0.04);
  }
  console.log('OK side and rear grips at', time);
}
for (const time of [0, 68]) {
  train.update(time);
  const coach = train.frames[6];
  const a = player(t, coach.x + 0.52, coach.z + 7.7, Math.PI, DECK);
  a.jumpOrClimb();
  assert.equal(a.traversal?.kind, 'roof');
  const duration = a.traversal!.duration;
  for (let j = 1; j <= 360; j++) {
    train.update(time + j * dt, a);
    a.step(dt);
    const phase = j * dt / duration;
    if (phase < 0.09) {
      const hip = a.curWorldPose.pelvis;
      assert.ok(coach.local(hip.x, hip.z).v >= -7.71, 'sliding at takeoff');
    }
    if (phase > 0.59 && phase < 0.64) {
      const knee = a.curWorldPose.knee[1];
      assert.ok(Math.abs(knee.y - coach.roof(knee.x, knee.z)) < 0.08, 'knee contact ' + knee.y);
    }
  }
  assert.ok(Math.abs(a.loco.groundS.value - 4.455) < 0.03);
  a.loco.setVelocity(0, -1.2);
  for (let j = 1; j <= 300; j++) {
    train.update(time + 3 + j * dt, a);
    a.step(dt);
    assert.ok(a.loco.groundS.value > 4.25, 'fell through roof');
  }
  assert.ok(a.loco.groundS.value > 4.65);
  console.log('OK roof', time);
}

function impactTest(time: number, side: number, onHorse: boolean, front: boolean) {
  const ground = new Terrain(), tr = new Train(ground);
  tr.update(time);
  const f = tr.frames[front ? 0 : 7];
  const x = f.x + side * (front ? 0.36 : 1.885), z = f.z - (front ? 6.85 : 0);
  const a = player(ground, x, z, Math.PI);
  const h = new HorseLocomotion(ground);
  h.reset(x, z, Math.PI);
  const fast = tr.service.speed >= FAST;
  for (let j = 1; j <= (fast ? 180 : 60); j++) {
    tr.update(time + j * dt, onHorse ? undefined : a, onHorse ? h : undefined);
    if (onHorse) h.step(dt);
    else a.step(dt);
  }
  assert.equal(onHorse ? h.isRagdolling : a.state === 'ragdoll', fast);
  const body = onHorse ? h : a.loco;
  if (front && fast) assert.ok((body.x - f.x) * side > 1.52 && Math.abs(body.x - f.x) < 5.8);
  return z - body.z;
}
for (const mounted of [false, true]) for (const side of [-1, 1]) {
  for (const front of [false, true]) {
    impactTest(62, side, mounted, front);
    const slower = impactTest(65, side, mounted, front);
    assert.ok(slower > 0 && impactTest(74, side, mounted, front) > slower);
  }
}
console.log('OK train impact thresholds, side drag and front deflection');
