/** Grafis film: caption per kata, jadwal narasi, dan setiap contoh di katalog bisa digambar.
 *  npm test graphics */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { chunkWords, wordTimes } from '../src/graphics/caption';
import { GRAPHICS } from '../src/graphics/clips';
import { follow, projector } from '../src/graphics/follow';
import { scheduleNarration } from '../src/sound/narration';
import { clipData, resolveTimelineOverlay } from '../src/studio/filmOverlay';
import type { MotionClip2D, RigmoProject } from '../src/studio/rigmoFormat';
import { subtitleAt } from '../src/studio/scene';

// Tanpa `document`, pena menggambar langsung ke kanvas tiruan di bawah.
Reflect.deleteProperty(globalThis, 'document');
Object.assign(globalThis, { Path2D: class {} });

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
/* Popup lokasi: bergaris ke titiknya selama terlihat, dan hanya kartunya yang menempel di tepi saat titiknya di luar layar. */
const seen3 = new THREE.PerspectiveCamera(42, 1920 / 1080, 0.05, 5000), at = new THREE.Vector3();
for (const [eye, target] of [[[4, 3, 9], [0, 1, 0]], [[-60, 22, 5], [10, -4, 40]]]) {
  seen3.position.fromArray(eye);
  seen3.lookAt(at.fromArray(target));
  seen3.updateMatrixWorld();
  const see = projector({ eye, target, fov: 42, roll: 0, projection: 'perspective' }, 1920, 1080), p = [1.5, 2, -3], q = see(p);
  at.fromArray(p).project(seen3);
  assert.ok(Math.hypot(q.x - (at.x + 1) * 960, q.y - (1 - at.y) * 540) < 0.01, 'proyeksi sama dengan kamera film');
}
for (const [W, H, angle] of [[1920, 1080, 90], [1920, 804, 14], [1080, 1920, 180], [1920, 1080, -60]]) {
  // Kamera berputar penuh di tempat selama 10 detik, jadi titiknya melewati semua sisi layar dan belakang kamera.
  const s = Math.min(W, H) / 540, turn = (f: number) => projector({ eye: [0, 2, 0], target: [Math.sin((f / 120) * Math.PI), 2 - 0.3 * Math.cos(f / 25), Math.cos((f / 120) * Math.PI)], fov: 40, roll: 0, projection: 'perspective' }, W, H);
  const leg = { point: (f: number) => turn(f)([3, 0, 20]), angle, gap: 64 * s, w: 230 * s, h: 58 * s, lead: 29 * s };
  let last: ReturnType<typeof follow> | undefined, near = 0, far = 0;
  for (let f = 0; f < 240; f++) {
    const p = follow(leg, [0], 0, 240, f, W, H, s), dx = Math.abs(p.mark.x - p.card.x) - leg.w / 2, dy = Math.abs(p.mark.y - p.card.y) - leg.h / 2, where = `${W}×${H} arah ${angle} frame ${f}`;
    const room = Math.min(p.card.x - leg.w / 2, W - p.card.x - leg.w / 2, p.card.y - leg.h / 2, H - p.card.y - leg.h / 2);
    assert.ok(room >= 15 * s, `kartu keluar layar: ${where}`);
    if (p.away === 0) {
      near++;
      assert.ok(Math.hypot(p.mark.x - leg.point(f).x, p.mark.y - leg.point(f).y) < 1e-6, `titik bergeser dari tempatnya: ${where}`);
      assert.ok(Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) >= 20 * s, `kartu menutupi titiknya: ${where}`);
    }
    if (p.away === 1) {
      far++;
      // Di sudut layar kartunya berbelok sedikit membulat.
      assert.ok(room <= 16 * s + 0.045 * Math.max(W, H), `kartu tidak menempel di tepi: ${where}`);
    }
    if (last) assert.ok(Math.hypot(p.card.x - last.card.x, p.card.y - last.card.y) < 0.11 * Math.max(W, H), `kartu melompat: ${where}`);
    last = p;
  }
  // Di layar tegak titiknya lewat terlalu cepat untuk sempat diam di tempatnya.
  assert.ok(far > 100 && (W < H || near > 10), `${W}×${H}: ${near} frame terlihat, ${far} di luar layar`);
}
/* Satu tempat hanya diperkenalkan sekali di sepanjang film. */
for (const dir of readdirSync('projects')) for (const f of readdirSync(`projects/${dir}/scenes`)) {
  const names = ((JSON.parse(readFileSync(`projects/${dir}/scenes/${f}`, 'utf8')) as RigmoProject).cinematography.motionClips ?? []).filter((c) => c.sceneId === 'lokasi').map((c) => c.data?.judul);
  assert.equal(new Set(names).size, names.length, `${f}: popup tempat yang sama muncul lebih dari sekali`);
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
