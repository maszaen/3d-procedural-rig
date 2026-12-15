/** Run in a Vite browser tab with await import('/scripts/test-blackwood.ts').
 * The studio registry relies on DOM canvas textures at module initialization.
 */

import { BUILTIN_PACKS, parseRigmoJson, serializeRigmoFile } from '../src/studio/rigmoFormat';
import { evaluateActiveShot } from '../src/studio/cameraEval';
import { dialogue } from '../src/studio/blackwoodPack';
import { overlayFor } from '../src/studio/filmOverlay';
import { CROSSING, OPENING, cellPoint } from '../src/sim/blackwood/marks';
import { serviceAt, railPoint, VIADUCT } from '../src/sim/railway';
import { caveFloor } from '../src/sim/karst';
import { CAST } from '../src/studio/cast';

function check(value: unknown, message = 'Opening continuity check failed') {
  if (!value) throw new Error(message);
}

const original = BUILTIN_PACKS.find((p) => p.id === 'blackwood')!.build();
const text = serializeRigmoFile(original);
const file = parseRigmoJson(text);
const p = file.projects.find((q) => q.id === file.activeProjectId)!;
check(file.map.base === 'town' && file.map.id === 'wild_west');
const west = BUILTIN_PACKS.find((pack) => pack.id === 'wild_west')!.build();
check(p.id === OPENING && west.projects.some((project) => project.id === OPENING));
check(west.projects.some((project) => project.id === 'ww01_s01'));
check(west.map.id === file.map.id && west.map.theme === file.map.theme);
check(p.aiStage.actors.length === 2);
check(new Set(p.aiStage.keys.map((k) => k.id)).size === p.aiStage.keys.length, 'Duplicate timeline key');
const grip = cellPoint([0, 1.17, 0.21]);
for (const [actor, arm] of [
  ['samuel', 'leftArm'],
  ['lizzie', 'rightArm'],
] as const) {
  const pose = p.aiStage.keys.filter((k) => k.kind === 'pose' && k.actor === actor && k.frame <= 12.4 * p.fps).at(-1);
  const target = pose?.kind === 'pose' ? pose.overrides?.[arm]?.target : undefined;
  check(target && Math.hypot(...target.map((v, i) => v - grip[i])) < 0.065, actor + ' misses the key');
}
for (const a of p.aiStage.actors) {
  check(CAST.some((c) => c.id === a.character));
  check(caveFloor(a.x, a.z) === a.y);
}
check(p.aiStage.keys.filter((k) => k.kind === 'line').length === 7);
for (const k of p.aiStage.keys)
  if (k.kind === 'move') check(k.y === caveFloor(k.x, k.z), 'Move key is off the cave floor');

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

for (let frame = 0; frame < p.duration; frame++) {
  const { eye, target, fov } = evaluateActiveShot(p.cinematography, frame);
  check([...eye, ...target, fov].every(Number.isFinite));
  check(Math.hypot(...eye.map((n, i) => n - target[i])) > 0.1);
  if (frame < 240) {
    const train = serviceAt(CROSSING + frame / p.fps);
    const point = railPoint(train.s);
    check(train.speed > 0 && point.z > VIADUCT.start && point.z < VIADUCT.end);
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
