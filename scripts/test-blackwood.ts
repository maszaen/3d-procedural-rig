/** Run in a Vite browser tab with await import('/scripts/test-blackwood.ts').
 * The studio registry relies on DOM canvas textures at module initialization.
 */

import { BUILTIN_PACKS, parseRigmoJson, serializeRigmoFile } from '../src/studio/rigmoFormat';
import { evaluateActiveShot } from '../src/studio/cameraEval';
import { dialogue } from '../src/studio/blackwoodPack';
import { overlayFor } from '../src/studio/filmOverlay';
import { runX } from '../src/sim/blackwood/cast';

function check(value: unknown, message = 'Opening continuity check failed') {
  if (!value) throw new Error(message);
}

const original = BUILTIN_PACKS.find((p) => p.id === 'blackwood')!.build();
const text = serializeRigmoFile(original);
const file = parseRigmoJson(text);
const [p] = file.projects;
check(p.id === file.activeProjectId);
check(p.duration === 60 * p.fps);
check(p.fps === 24);
check(p.previewRecordedMix === true);
check(overlayFor(p.id));
const [mix] = p.aiStage.music!;
check((await fetch(mix.url, { method: 'HEAD' })).ok, 'Missing opening mix');
check(mix.f0 === 0);
check(mix.f1 === p.duration);

const { cuts, cameras } = p.cinematography;
check(cuts.length === 17);
check(
  cuts
    .filter((c) => c.label?.match(/^0[123]A/))
    .map((c) => c.frame)
    .join() === '0,240,1032',
);
for (const [i, cut] of cuts.entries()) {
  check(cameras.some((c) => c.id === cut.cameraId));
  check(!i || cut.frame > cuts[i - 1].frame);
}
let x = -Infinity;
for (let frame = 0; frame < p.duration; frame++) {
  const { eye, target, fov } = evaluateActiveShot(p.cinematography, frame);
  check([...eye, ...target, fov].every(Number.isFinite));
  check(Math.hypot(...eye.map((n, i) => n - target[i])) > 0.1);
  if (frame >= 1032) {
    const position = runX(frame / p.fps);
    check(position >= x && position < 11);
    x = position;
  }
}
check(dialogue.length === 7);
let previous = 10;
for (const [start, end, line] of dialogue) {
  check(line && start >= previous && start < end && end < 43);
  previous = end;
}
export { text };
console.log('Blackwood opening · 3 scenes / 17 cameras / 1,440 frames / 7 dialogue cues');
