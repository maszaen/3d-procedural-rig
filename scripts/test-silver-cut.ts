/** Browser test. From a running Vite instance import('/scripts/test-silver-cut.ts'). */
import { BUILTIN_PACKS, parseRigmoJson, serializeRigmoFile } from '../src/studio/rigmoFormat';
import { evaluateActiveShot } from '../src/studio/cameraEval';
import { filmSetSpec } from '../src/studio/filmSets';
import { overlayFor } from '../src/studio/filmOverlay';
import { CAST } from '../src/studio/cast';
import { serviceAt } from '../src/sim/railway';
import { carPose, CARS, EXPRESS_CAR } from '../src/sim/train';
import { DUE, ARRIVAL, DURATION, SHOT, lines, SILVER_CUT } from '../src/studio/beforeTheRope/s01/marks';
import { pocketWatch } from '../src/studio/beforeTheRope/props';
import type { Mesh, MeshBasicMaterial } from 'three';

function check(ok: unknown, reason: string) {
  if (!ok) throw Error(reason);
}
const pack = BUILTIN_PACKS.find((x) => x.id === 'before_the_rope')!.build();
const file = parseRigmoJson(serializeRigmoFile(pack));
const [project] = file.projects;
const { fps, duration, aiStage, cinematography: cin } = project;
check(file.map.base === 'town' && file.projects.length === 1 && project.id === SILVER_CUT, 'Wrong set or scene');
check(fps === 24 && duration === DURATION * fps && overlayFor(project.id), 'Missing frames or title');
check(
  aiStage.actors.length === 8 &&
    aiStage.actors.every((a) => CAST.some((c) => c.id === a.character)) &&
    aiStage.horses?.length === 3,
  'Incomplete cast',
);
const speech = aiStage.keys.filter((k) => k.kind === 'line');
check(
  speech.length === lines.length &&
    lines.every(([t, who, text, len], i) => {
      const cue = speech[i];
      return (
        cue.frame === Math.round(t * fps) && cue.text === text && cue.actor === who && Math.abs(cue.dur - len) < 0.001
      );
    }),
  'Dialogue out of sync',
);
const [mix] = aiStage.music!;
check(
  project.previewRecordedMix && mix.f0 === 0 && mix.f1 === duration && (await fetch(mix.url, { method: 'HEAD' })).ok,
  'Missing review mix',
);
const set = filmSetSpec(project.id)!;
const { cuts, cameras } = cin;
for (const [i, c] of cuts.entries()) {
  const camera = cameras.find((v) => v.id === c.cameraId)!;
  const end = cuts[i + 1]?.frame ?? duration;
  check(
    camera.transformKeys[0].frame === c.frame && camera.transformKeys.at(-1)?.frame === end,
    'Uncovered camera interval ' + c.label,
  );
}
check(cuts[0].frame === 0 && cuts.length <= 10, 'Opening cut budget');
for (const [a, b] of [
  [DUE - 1, DUE + 1],
  [22, 43],
  [SHOT - 5, SHOT + 5],
  [102, 114],
  [116, 134],
]) {
  check(!cuts.some((c) => c.frame > a * fps && c.frame < b * fps), 'Interrupted action at ' + a);
}
const watch = pocketWatch();
const dial = watch.group.getObjectByName('Digital time') as Mesh;
const map = (dial.material as MeshBasicMaterial).map!;
watch.setTime(10, 39, 59);
const before = map.version;
watch.setTime(10, 40, 0);
const after = map.version;
watch.setTime(10, 40, 1);
check(before < after && map.version === after, 'Watch should change on the minute only');
for (let i = 0; i < duration; i++) {
  const { eye, target, fov } = evaluateActiveShot(cin, i);
  check(
    [...eye, ...target, fov].every(Number.isFinite) && Math.hypot(...eye.map((v, j) => v - target[j])) > 0.1,
    'Invalid camera frame ' + i,
  );
  if (i / fps >= ARRIVAL) {
    const train = serviceAt(set.worldTime!(i / fps)),
      car = carPose(CARS[EXPRESS_CAR], train.s);
    check(train.stop === 'Silver Cut' && Math.hypot(car.x - 85.2, car.z + 123.8) < 0.05, 'Express missed its mark');
  }
}
export const result = { frames: duration, cuts: cuts.length, lines: speech.length };
