import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inspectMotion } from '../src/studio/acting/inspect';
import {
  show,
  bunga,
  jack
} from '../projects/at_first_light/skrip/semalam/panggung';

import '../projects/at_first_light/skrip/semalam/set';

const doc = JSON.parse(readFileSync(
  'projects/at_first_light/scenes/afl_02_semalam.json',
  'utf8'
));

assert.deepEqual(
  doc.cinematography.cuts
    .slice(38, 42)
    .map((s: { frame: number }) => s.frame),
  [4402, 4500, 4594, 4742]
);

const pair = new Map([
  ['jack', jack],
  ['bunga', bunga]
]);

const link = {
  a: 'jack.R.little',
  b: 'bunga.R.little',
  from: 4522,
  to: 4685,
  max: 0.012
};

const test = inspectMotion([link]);

for (let f = 4402; f <= 4741; f++) {
  test.sample(f, show.script(f), pair);
}

assert.equal(test.distances.length, 164);

assert.ok(
  test.distances.every(
    p => p.distance < link.max && p.distance > 0.005
  )
);

assert.ok(
  !Object.keys(test.peaks).some(k => k.includes('gap'))
);

const pos = (f: number) =>
  bunga.contact('R', show.script(f), 'little');

const separation = (f: number) =>
  pos(f).distanceTo(
    jack.contact('R', show.script(f), 'little')
  );

assert.ok(
  separation(4502) > 0.05 &&
  separation(4696) > 0.1
);

assert.ok(pos(4552).y > pos(4561).y + 0.005);

assert.ok(pos(4685).y < pos(4667).y - 0.04);

assert.equal(pos(4522).distanceTo(pos(4522)), 0);

const missed = inspectMotion([
  { ...link, from: 4502 }
]);

missed.sample(4502, show.script(4502), pair);

assert.equal(
  missed.peaks['jack.R.little / bunga.R.little gap'].frame,
  4502
);

const cord = {};

missed.rope(cord, 100, 1);
missed.rope(cord, 101, 0.5);

assert.equal(
  missed.peaks['rope 1 length change'].value,
  0.5
);

assert.throws(() =>
  inspectMotion([
    { ...link, a: 'nobody.R.wrist' }
  ]).sample(4522, show.script(4522), pair)
);

console.log(
  '340 frames, 164 linked, missed contact and rope discontinuity detected'
);
