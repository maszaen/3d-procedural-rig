/** Grafis film: caption per kata, jadwal narasi, dan setiap contoh di katalog bisa digambar.
 *  npm test graphics */
import assert from 'node:assert/strict';
import { chunkWords, wordTimes } from '../src/graphics/caption';
import { GRAPHICS } from '../src/graphics/clips';
import { scheduleNarration } from '../src/sound/narration';
import { clipData, resolveTimelineOverlay } from '../src/studio/filmOverlay';
import type { MotionClip2D, RigmoProject } from '../src/studio/rigmoFormat';
import { subtitleAt } from '../src/studio/scene';

/* Kata mengikuti jeda nyata: 0,4 dtk hening di awal, jeda 0,3 dtk setelah koma. */
const text = 'Batuan di tambang ini sangat padat, bahkan excavator besar hanya mampu menggores permukaannya.';
const levels = [...Array(20).fill(0), ...Array(110).fill(2), ...Array(15).fill(0), ...Array(175).fill(2)];
const words = wordTimes(text, levels, 6.4);
assert.equal(words.map((w) => w.text).join(' '), text);
assert.ok(Math.abs(words[0].from - 0.4) < 1e-6);
assert.ok(Math.abs(words[5].to - 2.6) < 0.03 && Math.abs(words[6].from - 2.9) < 0.03, `jeda setelah koma: ${words[5].to} ${words[6].from}`);
assert.ok(words.every((w, i) => w.to > w.from && (!i || w.from >= words[i - 1].to - 1e-9)));
const chunks = chunkWords(words);
assert.deepEqual(chunks.flat(), words);
assert.ok(chunks.every((c) => c.length >= 3 && c.length <= 5), chunks.map((c) => c.length).join());
assert.equal(chunkWords(wordTimes('Ya.', [], 0.5)).length, 1);

/* Narasi: jeda rata, tidak bertumpuk, dan yang terkunci tidak maju. */
const plan = scheduleNarration([
  { id: 'a', at: 0, speechEnd: 3 },
  { id: 'b', at: 4, speechEnd: 2 },
  { id: 'c', at: 9, speechEnd: 2, lock: true },
  { id: 'd', at: 9.5, speechEnd: 1 },
]);
assert.deepEqual(plan.map((p) => p.at), [0, 3.3, 9, 11.2]);

/* Semua contoh digambar memakai nilai awalnya, di layar tegak maupun lebar. */
const seen: string[] = [];
const canvas = new Proxy({} as Record<string, unknown>, {
  get: (o, k: string) => o[k] ?? (k === 'measureText' ? (s: string) => ({ width: s.length * 8 }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'fillText' ? (s: string) => seen.push(s) : (...a: unknown[]) => {
    assert.ok(a.every((v) => typeof v !== 'number' || Number.isFinite(v)), `${k}(${a})`);
  }),
}) as unknown as CanvasRenderingContext2D;
const scene = (clips: MotionClip2D[]) => ({
  id: 'uji', fps: 24, duration: 480,
  aiStage: { actors: [], keys: [{ id: 'l1', kind: 'line', frame: 24, actor: 'a', text: 'Itu keretanya, sekarang.', dur: 2 }] },
  cinematography: { motionClips: clips, cameras: [], cuts: [] },
}) as unknown as RigmoProject;
for (const spec of GRAPHICS) {
  assert.ok(spec.about.length > 20 && new Set(spec.fields.map((f) => f.id)).size === spec.fields.length, spec.id);
  for (const [w, h] of [[1080, 1920], [1920, 804]]) {
    seen.length = 0;
    const p = scene([{ id: 'c', sceneId: spec.id, label: spec.label, mode: spec.mode, f0: 0, f1: spec.sec * 24 }]);
    const over = resolveTimelineOverlay(p, 36, () => [0, 1, 0])!;
    const out = over.draw(canvas, w, h, 0, () => ({ x: w / 2, y: h / 2 }));
    assert.ok(seen.length, `${spec.id} tidak menggambar apa pun`);
    assert.equal(!!out?.hide3D, spec.mode === 'full2d', spec.id);
  }
}
const panel = GRAPHICS.find((g) => g.id === 'panel')!, own: MotionClip2D = { id: 'c', sceneId: 'panel', label: '', mode: 'overlay3d', f0: 0, f1: 240, data: { nilai: 7.25, batas: 5 } };
assert.deepEqual([clipData(panel, own).nilai, clipData(panel, own).satuan], [7.25, 'mm/dtk']);
seen.length = 0;
resolveTimelineOverlay(scene([own]), 120, () => null)!.draw(canvas, 1080, 1920, 0, () => null);
assert.ok(seen.includes('7,25'), 'angka selesai naik ke nilai penuh, desimal koma');
// Jam 3D berhenti selama layar penuh, dan jalan lagi sesudahnya.
const full = scene([{ id: 'c', sceneId: 'layar', label: '', mode: 'full2d', f0: 48, f1: 96 }]);
assert.equal(resolveTimelineOverlay(full, 72, () => null)!.threeDSec, 2);
assert.equal(resolveTimelineOverlay(full, 120, () => null), null);
// Subtitle biasa mengalah pada caption per kata.
assert.equal(subtitleAt(scene([]), 30)?.id, 'l1');
assert.equal(subtitleAt(scene([{ id: 'c', sceneId: 'caption', label: '', mode: 'overlay3d', f0: 0, f1: 100 }]), 30), undefined);
console.log(`grafis ok: ${GRAPHICS.length} contoh`);
