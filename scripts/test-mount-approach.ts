/**
 * Walking up to a standing horse before getting on: at the pace of any other walk, around the horse and never through
 * it, and to its other side when something stands in the way.
 *
 * node_modules/.bin/esbuild scripts/test-mount-approach.ts --bundle --platform=node --outfile=/tmp/approach.cjs && node /tmp/approach.cjs
 */
import assert from 'node:assert/strict';
import { ActionMachine } from '../src/sim/actionMachine';
import { HorseLocomotion } from '../src/sim/horseLocomotion';
import type { HorseModel } from '../src/sim/horseModel';
import { HorseMountController } from '../src/sim/horseRider';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { Terrain } from '../src/sim/terrain';

const DT = 1 / 120;
// Only the walk is tested. The horse's body is not drawn and nobody gets into the saddle.
const model = new Proxy({}, { get: () => () => undefined }) as HorseModel;

function approach(x: number, z: number, away = false, solids: [number, number, number, number][] = []) {
  const terrain = new Terrain();
  for (const s of solids) terrain.addSolid(...s);
  const loco = new Locomotion(terrain);
  loco.reset(x, z, Math.atan2(-x, -z) + (away ? Math.PI : 0), 0);
  const rig = new Rig(loco);
  rig.update(1, 0);
  const actions = new ActionMachine(loco, rig);
  const horse = new HorseLocomotion(terrain);
  horse.autonomousRoam = false;
  horse.applyToModel = () => undefined;
  horse.reset(0, 0, 0, 0);
  const mount = new HorseMountController();
  const speeds: number[] = [];
  let through = 0;
  assert.ok(mount.tryMount(loco, actions, horse, model));
  while (mount.isApproaching && speeds.length < 1200) {
    horse.step(DT);
    actions.step(DT);
    mount.stepApproach(DT, loco, actions, horse, model, terrain);
    speeds.push(loco.speed);
    const dx = loco.x - horse.x, dz = loco.z - horse.z, cs = Math.cos(horse.heading), sn = Math.sin(horse.heading);
    const ahead = dx * sn + dz * cs;
    if (horse.speed < 0.1 && Math.abs(dx * cs - dz * sn) < 0.42 && ahead < 1.75 && ahead > -1.25) through++;
  }
  return { state: mount.state, time: speeds.length * DT, speeds, through, side: loco.x > 0 ? 1 : -1 };
}

const walk = (() => {
  const loco = new Locomotion(new Terrain());
  loco.reset(0, 0, 0, 0);
  return Array.from({ length: 120 }, () => {
    loco.setVelocity(0, 2);
    loco.step(DT);
    return loco.speed;
  });
})();

for (const [name, x, z, away] of [
  ['beside', 2.5, 0, false], ['far side', -3.5, 0.5, false], ['in front', 0, 3.4, false],
  ['behind', 0.1, -3.4, false], ['turned away', 3, 1, true],
] as const) {
  const r = approach(x, z, away);
  assert.equal(r.state, 'mounting', name);
  const straight = Math.hypot(x, z) - 0.8;
  assert.ok(r.time < straight / 1.6 + 1, `${name}: takes ${r.time} s for ${straight} m`);
  // As quick off the mark as any other walk, apart from the time it takes to turn round.
  if (!away) for (const t of [0.25, 0.5]) {
    const i = Math.round(t / DT);
    if (i < r.speeds.length - 40) assert.ok(r.speeds[i] > 0.9 * walk[i], `${name}: ${r.speeds[i]} m/s after ${t} s, a walk does ${walk[i]}`);
  }
  assert.equal(r.through, 0, `${name}: walks through the horse`);
  console.log(`OK ${name} ${r.time.toFixed(2)} s, up to ${Math.max(...r.speeds).toFixed(1)} m/s`);
}
for (const [name, solids] of [['post', [[0.95, 0, 0.3, 0.3]]], ['fence', [[0.95, 0, 0.3, 2.4]]]] as const) {
  const r = approach(2.5, 1.2, false, solids.map(s => [...s] as [number, number, number, number]));
  assert.equal(r.state, 'mounting', `${name}: gets on`);
  assert.equal(r.side, -1, `${name}: from the other side`);
  assert.equal(r.through, 0, `${name}: walks through the horse`);
  assert.ok(r.time < 6, `${name}: ${r.time} s`);
  console.log(`OK ${name} in the way ${r.time.toFixed(2)} s`);
}
{
  // Nobody gets to either side: the horse comes out, or the attempt ends. Nobody keeps pushing against a fence.
  const r = approach(2.4, 1.2, false, [[0.95, 0, 0.3, 2.6], [-0.95, 0, 0.3, 2.6]]);
  assert.ok(r.time < 5, `both sides blocked: ${r.time} s`);
  console.log(`OK both sides blocked: ${r.state} after ${r.time.toFixed(2)} s`);
}
