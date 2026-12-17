/** Browser test on Vite. Run (await import('/scripts/test-bloom-home.ts')).result */
import { Group, Scene } from 'three';
import { HorseModel } from '../src/sim/horseModel';
import { buildHome } from '../src/studio/lastBloom/home/scene';
import { stageHome } from '../src/studio/lastBloom/home/set';
import { frames, gate, speed } from '../src/studio/lastBloom/home/blocking';
import { evaluateActiveShot } from '../src/studio/cameraEval';
import { FPS } from '../src/studio/scene';
const project = buildHome(),
  scene = new Scene(),
  movie = stageHome({ root: new Group(), scene });
const horses = new Map(['midnight', 'sunny'].map((id) => [id, { model: new HorseModel() }]));
function sample(f: number) {
  const data = movie.update(f / FPS, { actors: new Map(), horses, locate: () => null });
  if (!data) throw Error('No home pose at ' + f);
  return data;
}
function check(ok: boolean, why: string, f: number) {
  if (!ok) throw Error(why + ' at frame ' + f);
}
let hoofDifference = 0,
  maxSpeedError = 0,
  maxSupportGap = 0;
try {
  const initial = sample(0).h.map((h) => h.x);
  const atRelease = sample(419).cup.y;
  const memory = sample(487.25).poses[0].hand[1].clone();
  for (let f = 0; f < frames; f += 0.5) {
    const { poses, h, cup } = sample(f);
    const cam = evaluateActiveShot(project.cinematography, f);
    check(
      [...cam.eye, ...cam.target, ...poses.flatMap((p) => p.headC.toArray()), ...cup.toArray()].every(
        Number.isFinite,
      ),
      'Nonfinite coordinate',
      f,
    );
    if (f < gate - 1) {
      for (let k = 0; k < 2; k++)
        maxSpeedError = Math.max(maxSpeedError, Math.abs(h[k].x - initial[k] + (speed * f) / FPS));
      hoofDifference += Math.abs(h[0].hooves[0].y - h[1].hooves[0].y);
    }
    if (f >= 121 && f < gate) check(cam.focal === 34, 'Unexpected zoom', f);
    if (f >= 166 && f < gate) check(cam.focusDist > 2.5 && cam.focusDist < 2.9, 'Missed notice', f);
    if (f >= 419 && f <= 429)
      check(Math.abs(cup.y - atRelease + 4.905 * ((f - 419) / FPS) ** 2) < 1e-6, 'Cup trajectory', f);
    if (f < 419) check(Math.abs(cup.distanceTo(poses[2].hand[1]) - 0.09) < 1e-6, 'Lost handle', f);
    if (f >= 445) maxSupportGap = Math.max(maxSupportGap, poses[0].hand[1].distanceTo(poses[2].shoulder[0]));
    check(cup.y >= 0.42499, 'Cup through floor', f);
  }
  check(hoofDifference > 3 && maxSpeedError < 1e-6, 'Gallop speed or phase', gate);
  check(maxSupportGap < 0.09, 'Lost shoulder', 445);
  check(memory.distanceTo(sample(487.25).poses[0].hand[1]) < 1e-9, 'Seek changed pose', 487.25);
} finally {
  movie.hide();
}
check(!scene.children.length, 'Leaked set', frames);
export const result = {
  frames,
  cuts: project.cinematography.cuts.length,
  maxSpeedError,
  hoofDifference,
  maxSupportGap,
};
