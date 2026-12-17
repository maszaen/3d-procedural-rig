/** Browser test on Vite. Run (await import('/scripts/test-bloom-replay.ts')).result */
import { Group, Scene } from 'three';
import { HorseModel } from '../src/sim/horseModel';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { Terrain } from '../src/sim/terrain';
import { StickmanView } from '../src/sim/view';
import { createWorldPose } from '../src/sim/worldPose';
import { SimFrameCache } from '../src/studio/simCache';
import { stage } from '../src/studio/lastBloom/set';
import { bounds } from '../src/studio/lastBloom/marks';
import { FPS } from '../src/studio/scene';

// Reproduce RigmoStage.afterPose on a paused timeline. The display rig has
// sampled face data and no simulation methods, unlike the offline renderer.
const cache = new SimFrameCache();
const loco = new Locomotion(new Terrain());
const live = { id: 'caleb', loco, rig: new Rig(loco), view: new StickmanView() };
cache.record(0, [live], [], () => null, createWorldPose());
if (!cache.apply(0, [live], [])) throw Error('Failed to prime Studio replay');
const display = cache.displayRig(0);
const movie = stage({ scene: new Scene(), root: new Group() });
const horses = new Map([['midnight', { model: new HorseModel() }]]);
function sample(f: number, rig: Rig) {
  const actors = new Map([[live.id, { view: live.view, rig }]]);
  const data = movie.update(f / FPS, { actors, horses, locate: () => null });
  if (!data || !Number.isFinite(data.p.headC.y)) throw Error('Missing pose at ' + f);
}
const before = JSON.stringify([display.face, live.rig.face.p, live.rig.face.version]);
const frames = bounds[bounds.length - 1];
try {
  for (let f = 0; f < frames; f++) sample(f, display);
  for (const f of [465, 0, 778, 305, 465]) {
    sample(f, live.rig);
    sample(f, display);
  }
  if (JSON.stringify([display.face, live.rig.face.p, live.rig.face.version]) !== before)
    throw Error('Film modified cached or live face state');
} finally {
  movie.hide();
}
export const result = { frames, seeks: 5 };
