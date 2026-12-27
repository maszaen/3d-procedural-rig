import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { hash, shots, sample, status, imageName, atomic, load, save, verified } from './motion-cache.mjs';

test('inclusive cuts, including a one-frame shot and non-divisible intervals', () => {
  const list = shots({ duration: 10, fps: 24, cinematography: { cuts: [{ frame: 0 }, { frame: 1 }, { frame: 8 }] } });
  assert.deepEqual(
    list.flatMap((s) => sample(s, 1)),
    Array.from({ length: 10 }, (_, i) => i)
  );
  assert.deepEqual(
    list.map((s) => sample(s, 4)),
    [[0], [1, 5, 7], [8, 9]]
  );
  assert.deepEqual(sample(list[1], 3), [1, 4, 7]);
  assert.throws(() => sample(list[1], 0));
});
test('baseline, identical, renderer, motion and cut invalidation', () => {
  const a = { from: 1, to: 2, renderer: 'a', frames: [hash('pose'), hash('rest')] };
  assert.equal(status(null, a), 'new');
  assert.equal(status(a, structuredClone(a)), 'same');
  assert.equal(status(a, { ...a, renderer: 'b' }), 'renderer');
  assert.equal(status(a, { ...a, frames: a.frames.toReversed() }), 'motion');
  assert.equal(status(a, { ...a, to: 3 }), 'cut');
  assert.notEqual(imageName(1, a.frames[0]), imageName(1, a.frames[1]));
  assert.throws(() => imageName(-1, a.frames[0]));
});
test('reject wrong request, edited manifest and damaged image', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'motion-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = join(root, 'motion.json'),
    jpg = join(root, imageName(1, hash('pose')));
  save(path, { from: 1 }, 'req');
  assert.deepEqual(load(path, 'req'), { from: 1 });
  assert.equal(load(path, 'other'), undefined);
  atomic(path, readFileSync(path, 'utf8').replace('"from":1', '"from":2'));
  assert.equal(load(path, 'req'), undefined);
  atomic(path, '{');
  assert.equal(load(path), undefined);
  atomic(jpg, 'jpeg');
  assert.ok(verified(jpg, hash('jpeg')));
  atomic(jpg, 'broken');
  assert.equal(verified(jpg, hash('jpeg')), undefined);
});
