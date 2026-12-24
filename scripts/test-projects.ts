/** Data project: format, naik versi, map per scene, simpan di folder, kurva.
 *  npm test projects */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { projectStore, prettyJson, type ProjectJson } from '../server/projectStore';
import { BASE_MAPS, baseMap } from '../src/maps/catalog';
import { copyMap, emptyFile, emptyScene, evalCubicBezier, evalCurve, makeCurve, parseRigmoJson, serializeRigmoFile } from '../src/studio/rigmoFormat';

// Base map: disalin utuh, aslinya tidak ikut berubah.
const before = JSON.stringify(BASE_MAPS);
const file = emptyFile('Uji', copyMap(baseMap('copper_valley').spec));
file.maps[0].elements = [{ kind: 'clear', x: 0, z: 0, w: 4, d: 4 }];
file.maps[0].look = 'malam';
assert.equal(JSON.stringify(BASE_MAPS), before, 'mengubah map project tidak menyentuh base map');
assert.equal(file.maps[0].from, baseMap('copper_valley').spec.from);
assert.equal(new Set(BASE_MAPS.map((b) => `${b.id}@${b.version}`)).size, BASE_MAPS.length, 'id dan versi base map unik');

// Dua scene boleh berbagi map, duplikatnya kecil dan berdiri sendiri.
const twin = copyMap(file.maps[0], 'Copper Valley 2');
file.maps.push(twin);
file.projects.push(emptyScene('Scene 02', file.maps[0]), emptyScene('Scene 03', twin));
twin.elements!.push({ kind: 'vehicle', vehicle: 'pickup', x: 1, z: 2 });
assert.equal(file.maps[0].elements!.length, 1);
assert.ok(JSON.stringify(twin).length < 12000, 'salinan map cuma beberapa KB');

// Bolak-balik lewat teks.
const again = parseRigmoJson(serializeRigmoFile(file));
assert.deepEqual({ ...again, savedAt: '' }, { ...file, savedAt: '' });

// File versi 2: satu map untuk semua scene, dunia dikenali dari id lama.
const v2 = { ...JSON.parse(serializeRigmoFile(file)), version: 2, map: { ...file.maps[0], id: 'gold_mine', base: 'empty' } };
delete v2.maps;
for (const p of v2.projects) delete p.mapId;
const up = parseRigmoJson(JSON.stringify(v2));
assert.equal(up.version, 4);
assert.equal(up.maps[0].base, 'gold_mine');
assert.ok(up.projects.every((p) => p.mapId === 'gold_mine'));
assert.throws(() => parseRigmoJson('{"format":"lain"}'));
/* Suara milik satu film pindah ke folder project. Rekaman bawaan aplikasi tetap. */
const heard = structuredClone(file);
heard.projects[0].aiStage.music = ['/audio/wpit07/lagu.mp3', '/audio/music/showdown.mp3', 'media/baru.mp3'].map((url) => ({ url, f0: 0, f1: 9, gain: 1, fadeIn: 0, fadeOut: 0 }));
assert.deepEqual(parseRigmoJson(JSON.stringify(heard)).projects[0].aiStage.music!.map((t) => t.url), ['media/lagu.mp3', '/audio/music/showdown.mp3', 'media/baru.mp3']);

// Folder project: satu file per scene, yang tidak berubah tidak ditulis ulang, yang dihapus masuk trash.
const root = mkdtempSync(join(tmpdir(), 'rigmo-'));
try {
  const store = projectStore(root), json = () => JSON.parse(serializeRigmoFile(file)) as ProjectJson;
  store.put('uji', json());
  assert.deepEqual(readdirSync(join(root, 'projects/uji/scenes')).length, 3);
  const back = store.get('uji')!;
  assert.deepEqual(back.projects, json().projects);
  assert.deepEqual(store.list().map((p) => p.docId), ['uji']);
  const first = join(root, 'projects/uji/scenes', `${file.projects[0].id}.json`), at = statSync(first).mtimeMs, text = readFileSync(first, 'utf8');
  file.projects[1].title = 'Diganti';
  file.projects.pop();
  store.put('uji', json());
  assert.equal(readFileSync(first, 'utf8'), text);
  assert.equal(statSync(first).mtimeMs, at, 'scene yang tidak berubah tidak ditulis ulang');
  assert.equal(readdirSync(join(root, 'projects/uji/scenes')).length, 2);
  assert.equal(readdirSync(join(root, 'rigmo-data/trash')).length, 1);
  assert.throws(() => store.put('../jahat', json()));
  store.remove('uji');
  assert.deepEqual(store.list(), []);
} finally {
  rmSync(root, { recursive: true, force: true });
}
assert.deepEqual(JSON.parse(prettyJson({ a: [1, 2], b: { c: 'x'.repeat(200) }, d: undefined })), { a: [1, 2], b: { c: 'x'.repeat(200) } });

// Kurva.
assert.equal(evalCurve(0.99, makeCurve('hold')), 0);
assert.equal(evalCurve(1, makeCurve('hold')), 1);
assert.ok(Math.abs(evalCubicBezier(0.5, [0, 0, 1, 1]) - 0.5) < 1e-4);
assert.ok(evalCurve(0.3, makeCurve('expoOut')) > 0.7);
assert.ok(evalCurve(0.55, makeCurve('backOut')) > 1.01);
console.log('ok   data project');
