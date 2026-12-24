/** Key posisi dan key arah kamera: berdiri sendiri, dan file lama dibaca tanpa mengubah gambarnya.
 *  npm test camera-keys */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { evaluateSingleCamera } from '../src/studio/cameraEval';
import { SceneBuilder } from '../src/studio/filmKit';
import { createDefaultCamera, emptyFile, makeCurve, parseRigmoJson, serializeRigmoFile, splitTransformKeys, upgradeCamera, type CamTransformKey, type RigmoCamera } from '../src/studio/rigmoFormat';

type V3 = [number, number, number];
const far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), at = (c: RigmoCamera, f: number) => evaluateSingleCamera(c, f, '16:9');
const old = (id: string, frame: number, eye: V3, target: V3, more: Partial<CamTransformKey> = {}): CamTransformKey => ({
  id, frame, eye, target, aimMode: 'point', followOffset: [0, 0, 0], followLocal: false, actorId: null, actorBone: 'chest', smoothness: 0, curve: makeCurve('linear'), ...more,
});

/* Satu key lama menjadi satu key posisi dan satu key arah. Kurvanya ikut barisnya masing-masing. */
const keys = [old('a', 10, [0, 2, 10], [0, 1, 0], { chCurves: { px: makeCurve('hold'), tx: makeCurve('cubicOut') } }), old('b', 50, [8, 4, 6], [3, 1, 0]), old('c', 90, [8, 4, -6], [3, 1, 9])];
const { positionKeys, aimKeys } = splitTransformKeys(structuredClone(keys));
assert.deepEqual(positionKeys.map((k) => [k.frame, k.eye]), keys.map((k) => [k.frame, k.eye]));
assert.deepEqual(aimKeys.map((k) => [k.frame, k.target]), keys.map((k) => [k.frame, k.target]));
assert.deepEqual([Object.keys(positionKeys[0].chCurves!), Object.keys(aimKeys[0].chCurves!)], [['px'], ['tx']]);
assert.equal(new Set([...positionKeys, ...aimKeys].map((k) => k.id)).size, 6, 'id key tidak kembar');

/* Berdiri sendiri: mengubah yang satu tidak menyentuh yang lain. */
const cam = { ...createDefaultCamera('k', 'k', '#fff'), positionKeys, aimKeys }, was = [0, 30, 50, 70, 100].map((f) => at(cam, f));
cam.positionKeys = cam.positionKeys.filter((k) => k.frame !== 50);
cam.positionKeys[0].frame = 25;
assert.ok(was.every((p, i) => far(p.rawTarget, at(cam, [0, 30, 50, 70, 100][i]).rawTarget) < 1e-9), 'posisi diubah, titik yang ditatap tetap');
cam.aimKeys = cam.aimKeys.filter((k) => k.frame !== 50);
assert.ok(far(at(cam, 25).rawEye, [0, 2, 10]) < 1e-9 && far(at(cam, 90).rawEye, [8, 4, -6]) < 1e-9);

/* Putaran bebas tidak tergantung posisinya. */
const turn = createDefaultCamera('r', 'r', '#fff');
turn.aimKeys = [0, 100].map((frame) => ({ id: `r${frame}`, frame, aimMode: 'rotation', target: [0, 0, 0] as V3, rot: [-10, frame * 0.9, frame * 0.1] as V3, curve: makeCurve('smoothPath') }));
const plain = at(turn, 37).rot;
turn.positionKeys = [0, 20, 40, 60].map((frame, i) => ({ id: `p${i}`, frame, eye: [i * 40, i % 2 * 30, -i * 25] as V3, curve: makeCurve('smoothPath') }));
assert.ok(far(at(turn, 37).rot, plain) < 1e-9 && Math.abs(plain[2] - at(turn, 37).roll) < 1e-9, 'arahnya sama walau kameranya melesat');
assert.ok(far(at(turn, 20).rawEye, [40, 30, -25]) < 1e-9, 'jalur halus melewati key');

/* Kamera dari `b.shot` yang menempel aktor tetap mengikuti aktornya. */
const b = new SceneBuilder('uji', 'Uji', {} as never);
b.actor('walt', 'walt', 'Walt', 0, 0, 0);
b.shot(0, { label: 'Ikut', focal: 35, keys: [{ mode: 'follow', at: 0, actor: 'walt', offset: [0, 2, -5] }, { mode: 'follow', at: 2, actor: 'walt', offset: [4, 2, 0] }] });
const film = b.build(4).cinematography.cameras[0], walk = (_id: string, f: number) => ({ x: f / 10, y: 0, z: 0, headingRad: 0, scale: 1 });
assert.ok(film.positionKeys.every((k) => k.rig?.actorId === 'walt') && film.aimKeys.every((k) => k.aimMode === 'followActor'));
assert.ok(far(evaluateSingleCamera({ ...film, positionKeys: film.positionKeys.map((k) => ({ ...k, smoothness: 0 })), aimKeys: film.aimKeys.map((k) => ({ ...k, smoothness: 0 })) }, 48, '16:9', walk).rawEye, [4.8 + 4, 2, 0]) < 1e-9);

/* File format 3 naik sendiri, format 4 bolak-balik utuh, dan yang lebih baru ditolak dengan jelas. */
const file = emptyFile('Uji'), text = JSON.parse(serializeRigmoFile(file));
Object.assign(text.projects[0].cinematography.cameras[0], { transformKeys: structuredClone(keys) });
delete text.projects[0].cinematography.cameras[0].positionKeys;
delete text.projects[0].cinematography.cameras[0].aimKeys;
const up = parseRigmoJson(JSON.stringify({ ...text, version: 3 })), upCam = up.projects[0].cinematography.cameras[0];
assert.ok(up.version === 4 && !('transformKeys' in upCam) && upCam.positionKeys.length === 3 && upCam.aimKeys.length === 3);
assert.deepEqual(parseRigmoJson(serializeRigmoFile(up)).projects, up.projects);
assert.throws(() => parseRigmoJson(JSON.stringify({ ...text, version: 5 })), /newer Rigmo/);
assert.deepEqual(upgradeCamera(structuredClone(upCam)), upCam, 'yang sudah terpisah tidak dipisah lagi');

/* Semua film yang ada: key gabungan dan key terpisah berada di tempat yang sama. */
let n = 0;
for (const doc of readdirSync('projects')) for (const scene of readdirSync(`projects/${doc}/scenes`)) {
  const raw = JSON.parse(readFileSync(`projects/${doc}/scenes/${scene}`, 'utf8')) as { cinematography: { cameras: Array<RigmoCamera & { transformKeys?: CamTransformKey[] }> } };
  for (const c of raw.cinematography.cameras) {
    const before = structuredClone(c.transformKeys ?? []), now = upgradeCamera(c);
    for (const k of before) if (k.aimMode === 'point') {
      const p = at(now, k.frame);
      n++;
      assert.ok(far(p.rawEye, k.eye) < 1e-6, `${scene} ${c.id} f${k.frame}: posisi`);
      const dir = (a: V3, q: V3) => { const d = far(a, q); return [(q[0] - a[0]) / d, (q[1] - a[1]) / d, (q[2] - a[2]) / d] as V3; };
      if (!c.trackKeys?.length) assert.ok(far(dir(p.rawEye, p.rawTarget), dir(k.eye, k.target)) < 1e-6, `${scene} ${c.id} f${k.frame}: arah`);
    }
  }
}
console.log(`ok   key kamera: posisi dan arah terpisah, ${n} key film lama diperiksa`);
