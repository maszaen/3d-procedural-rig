/** esbuild scripts/test-actor-path.ts --bundle --platform=node --outfile=/tmp/path.cjs && node /tmp/path.cjs */
import assert from 'node:assert/strict';
import { Object3D, Vector3 } from 'three';
import { Terrain } from '../src/sim/terrain';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { ActionMachine } from '../src/sim/actionMachine';
import { directWalk, planPath, validActorPath, type ActorPath } from '../src/studio/actorPath';
import type { FilmSetActors } from '../src/studio/filmSets';
import { reachPlan, transfer } from '../src/studio/performance';
import type { Move } from '../src/studio/scene';

const origin = new Vector3(0, 0.94, 0);
assert.equal(reachPlan(origin, 0, new Vector3(-0.6, 0.7, 0.2)).hand, 1);
assert.equal(reachPlan(origin, 0, new Vector3(0.6, 0.7, 0.2)).hand, 0);
assert.ok(reachPlan(origin, 0, new Vector3(-0.37, 0.7, 0.2), 1).step);
const arc: ActorPath = {
  mode: 'maneuver',
  speed: 1.5,
  via: [
    [0, 1],
    [1, 2],
  ],
};
assert.ok(validActorPath(arc));
assert.ok(!validActorPath({ ...arc, speed: Infinity }));
assert.ok(!validActorPath({ ...arc, via: [[1, NaN]] }));
// The missed grasp must persist during carrying and after the scheduled release.
// No pose may be applied to the actor either (the fake actor has no rig or view).
const blocked = {
  actors: new Map([['loader', {}]]),
  locate: () => ({ x: 0, y: 0, z: 0, headingRad: 0, scale: 1 }),
} as unknown as FilmSetActors;
const prop = new Object3D();
for (const t of [1, 2, 5, 8]) {
  transfer(
    blocked,
    'loader',
    prop,
    {
      from: { base: [0, 0, 2], heading: 0 },
      to: { base: [0, 0, 4], heading: 0 },
      marks: [1, 2, 4, 5],
      handle: [0.35, 0.3, 0],
      depth: 0.48,
    },
    t,
  );
  assert.deepEqual(prop.position.toArray(), [0, 0, 2]);
}

const route = planPath([0, 0], [2, 2], arc);
assert.ok(route.minimum > Math.hypot(2, 2) / arc.speed);
assert.ok(route.seconds.every((x, i) => Number.isFinite(x) && (!i || x > route.seconds[i - 1])));
assert.equal(planPath([2, 2], [2, 2], { ...arc, via: [[2, 2]] }).minimum, 0);

function actor() {
  const loco = new Locomotion(new Terrain());
  loco.reset(0, 0, 0, 0);
  const rig = new Rig(loco);
  return { loco, rig, actions: new ActionMachine(loco, rig) };
}
function test(move: Move) {
  const studio = { ...actor(), targetHeadingRad: 0, commands: new Map([[0, move]]) };
  const wasd = actor();
  let peak = 0,
    diff = 0,
    velocityFrames = 0;
  for (let f = 0; f < move.frame + 24; f++) {
    directWalk(studio, f);
    const l = studio.loco,
      c = l.cmd;
    if (c.mode === 'vel') {
      velocityFrames++;
      wasd.loco.faceTo(move.path?.mode === 'bodyAim' ? 0 : null);
      wasd.loco.setVelocity(c.vx, c.vz);
    }
    for (let i = 1; i <= 5; i++) {
      const time = (f + i / 5) / 24;
      studio.actions.step(1 / 120, undefined, time);
      if (c.mode === 'vel') {
        wasd.actions.step(1 / 120, undefined, time);
        for (const key of ['pelvis', 'neckBase'] as const)
          diff = Math.max(diff, wasd.rig.pose[key].distanceTo(studio.rig.pose[key]));
        for (const leg of [0, 1])
          diff = Math.max(diff, wasd.rig.pose.ankle[leg].distanceTo(studio.rig.pose.ankle[leg]));
        diff = Math.max(diff, Math.abs(l.x - wasd.loco.x), Math.abs(l.z - wasd.loco.z));
      }
      peak = Math.max(peak, Math.abs(studio.rig.pose.torsoPitch));
      if (move.path?.mode === 'bodyAim') assert.ok(Math.abs(l.heading) < 0.01);
    }
  }
  const error = Math.hypot(studio.loco.x - move.x, studio.loco.z - move.z);
  console.log(move.id, { error, diff, peak, velocityFrames });
  assert.ok(velocityFrames > 8 && diff < 1e-6 && error < 0.06 && peak < 0.1);
  assert.ok(studio.loco.speed < 0.06);
}
const base: Move = {
  actor: 'loader',
  kind: 'move',
  frame: 96,
  x: 2,
  z: 2,
  id: 'corner',
  heading: 90,
  path: arc,
};
test(base);
test({ ...base, id: 'reverse', x: 0, z: -2, heading: 0, path: { mode: 'bodyAim', speed: 1.4, via: [] } });
test({ ...base, id: 'side', x: 2, z: 0, heading: 0, path: { mode: 'bodyAim', speed: 1.4, via: [] } });
