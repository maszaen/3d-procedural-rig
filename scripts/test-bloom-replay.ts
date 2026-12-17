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
import { buildBloom } from '../src/studio/lastBloom/scene';
import { evaluateActiveShot } from '../src/studio/cameraEval';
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
const scene = new Scene();
const movie = stage({ scene, root: new Group() });
const horses = new Map([['midnight', { model: new HorseModel() }]]);
function sample(f: number, rig: Rig) {
  const actors = new Map([[live.id, { view: live.view, rig }]]);
  const data = movie.update(f / FPS, { actors, horses, locate: () => null });
  if (!data || !Number.isFinite(data.p.headC.y)) throw Error('Missing pose at ' + f);
  return data;
}
const before = JSON.stringify([display.face, live.rig.face.p, live.rig.face.version]);
const frames = bounds[bounds.length - 1];
// The close-up camera is fixed to the moving freight car. Test subframes, not just export frames.
const freight = scene.getObjectByName('Copper Valley No. 27 · flat')!;
const cin = buildBloom().cinematography;
let maxDrift = 0,
  maxStepError = 0,
  maxJointPop = 0;
function joints(f: number) {
  const { p, h } = sample(f, display);
  return [
    live.view.pelvisCap.position,
    horses.get('midnight')!.model.group.position,
    ...h.hoovesWorld,
    p.headC,
    ...p.hand,
    ...p.ankle,
    ...p.knee,
    ...p.elbow,
  ].flatMap((u) => [u.x, u.y, u.z]);
}
try {
  for (const hz of [30, 60, 90, 120, 144]) {
    for (let i = 0; i < hz * 3; i++) {
      const frame = 440 + (i * FPS) / hz;
      const { h } = sample(frame, display);
      const { eye } = evaluateActiveShot(cin, frame);
      maxDrift = Math.max(
        maxDrift,
        Math.abs(eye[2] - freight.position.z + 2.069),
        Math.abs(h.z - freight.position.z + 0.08),
      );
    }
  }
  if (maxDrift > 1e-5) throw Error('Drift in metres: ' + maxDrift);
  // At 96 Hz neither the mesh nor a planted hoof should jump to the nearest 24 fps pose.
  let a = joints(0);
  for (let f = 0; f < frames; f++) {
    const b = joints(f + 1);
    if (f < 720) {
      for (const alpha of [0.25, 0.5, 0.75]) {
        const c = joints(f + alpha);
        for (let i = 0; i < 18; i++)
          maxStepError = Math.max(maxStepError, Math.abs(c[i] - a[i] - (b[i] - a[i]) * alpha));
      }
      const c = joints(f + 1e-7),
        d = joints(f + 1 - 1e-7);
      for (let i = 0; i < c.length; i++)
        maxJointPop = Math.max(maxJointPop, Math.abs(c[i] - a[i]), Math.abs(d[i] - b[i]));
    }
    a = b;
  }
  if (!(maxJointPop < 1e-5 && maxStepError < 1e-7)) throw Error(JSON.stringify({ maxJointPop, maxStepError }));
  for (const f of [465, 0, 778, 305, 465]) {
    sample(f, live.rig);
    sample(f, display);
  }
  if (JSON.stringify([display.face, live.rig.face.p, live.rig.face.version]) !== before)
    throw Error('Film modified cached or live face state');
} finally {
  movie.hide();
}
export const result = { frames, seeks: 5, maxDrift, maxStepError, maxJointPop };
