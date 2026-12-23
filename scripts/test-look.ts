/** Look: parameter, preset, key, klip filter, dan naik versi dari tema lama.
 *  npm test look */
import assert from 'node:assert/strict';
import { evaluateLook, lookPresets, mixColor, mixValue, type SceneLook } from '../src/look/look';
import { LOOK_BASE, LOOK_PARAMS, lookParam, type LookId, type LookValues } from '../src/look/params';
import { gradeShader, gradeUniforms, setGrade } from '../src/look/grade';
import { BASE_MAPS } from '../src/maps/catalog';
import { emptyFile, makeCurve, parseRigmoJson, serializeRigmoFile } from '../src/studio/rigmoFormat';

// Daftar parameter: unik, punya nilai bawaan yang sah.
assert.equal(new Set(LOOK_PARAMS.map((p) => p.id)).size, LOOK_PARAMS.length);
const valid = (id: string, v: unknown, from: string) => {
  const p = lookParam[id as LookId];
  assert.ok(p, `${from}: parameter ${id} tidak ada`);
  if (p.kind === 'number') assert.ok(typeof v === 'number' && v >= p.min && v <= p.max, `${from}: ${id} = ${v} di luar ${p.min}..${p.max}`);
  else if (p.kind === 'color') assert.match(String(v), /^#[0-9a-f]{6}$/i, `${from}: ${id}`);
  else if (p.kind === 'choice') assert.ok(p.options.some((o) => o.id === v), `${from}: ${id} = ${v}`);
  else assert.equal(typeof v, 'boolean', `${from}: ${id}`);
};
for (const [id, v] of Object.entries(LOOK_BASE)) valid(id, v, 'bawaan');
for (const p of lookPresets()) for (const [id, v] of Object.entries(p.values)) valid(id, v, `preset ${p.id}`);
assert.equal(new Set(lookPresets().map((p) => p.id)).size, lookPresets().length, 'id preset unik');
for (const m of BASE_MAPS) if (m.spec.look) assert.ok(lookPresets().some((p) => p.id === m.spec.look), `${m.id}: look ${m.spec.look} tidak ada`);

// Setiap slider warna dan lensa benar-benar dipakai shader.
const u = gradeUniforms();
for (const name of Object.keys(u)) assert.ok((gradeShader.match(new RegExp(`\\b${name}\\b`, 'g')) ?? []).length > 1, `uniform ${name} tidak dipakai`);
setGrade(u, { ...LOOK_BASE, temperature: 1, grain: 0.5 } as LookValues, 1000);
assert.ok(u.balance.value.x > 1 && u.balance.value.z < 1, 'suhu hangat menaikkan merah');
assert.equal(u.seed.value, 1000 % 997);

// Urutan: bawaan, map, preset, slider, key, klip.
const map = { sunPower: 5, airColor: '#112233' };
assert.equal(evaluateLook(undefined, 0, map).sunPower, 5);
assert.equal(evaluateLook({ preset: 'wpit07', values: {} }, 0, map).sunPower, 3.32);
assert.equal(evaluateLook({ preset: 'wpit07', values: { sunPower: 1 } }, 0, map).sunPower, 1);
const curve = makeCurve('linear');
const look: SceneLook = {
  preset: 'map', values: { exposure: 1 },
  keys: { exposure: [{ id: 'a', f: 10, v: 0, curve }, { id: 'b', f: 20, v: 2, curve }], sky: [{ id: 'c', f: 0, v: 'awan', curve: makeCurve('hold') }, { id: 'd', f: 12, v: 'malam', curve }] },
  clips: [{ id: 'k', preset: 'noir', name: 'Noir', f0: 100, f1: 200, fadeIn: 10, fadeOut: 20, strength: 1 }],
};
assert.equal(evaluateLook(look, 0).exposure, 0);
assert.equal(evaluateLook(look, 15).exposure, 1);
assert.equal(evaluateLook(look, 99).exposure, 2);
assert.equal(evaluateLook(look, 11).sky, 'awan');
assert.equal(evaluateLook(look, 12).sky, 'malam');
const sat = (f: number) => evaluateLook(look, f).saturation;
assert.equal(sat(99), 1);
assert.equal(sat(100), 1, 'klip masuk dari nol');
assert.ok(Math.abs(sat(105) - 0.5) < 1e-9, 'tengah fade masuk');
assert.equal(sat(150), 0);
assert.ok(sat(190) > 0.4 && sat(190) < 0.6, 'tengah fade keluar');
assert.equal(sat(200), 1);

// Campuran: warna di ruang linear, arah matahari lewat jalan terpendek, jarak pandang logaritmik.
assert.equal(mixColor('#000000', '#ffffff', 0.5), '#bcbcbc');
assert.equal(mixValue('sunAzimuth', 170, -170, 0.5), -180);
assert.ok(Math.abs((mixValue('view', 100, 10000, 0.5) as number) - 1000) < 1e-6);

// File lama: tema dan look di map menjadi preset look, scene tanpa look memakai preset map-nya.
const old = emptyFile('Lama') as unknown as { maps: Array<Record<string, unknown>>; projects: Array<{ look?: unknown }> };
Object.assign(old.maps[0], { theme: 'dark' });
const up = parseRigmoJson(JSON.stringify(old));
assert.equal(up.maps[0].look, 'malam');
assert.ok(!('theme' in up.maps[0]));
Object.assign(old.maps[0], { theme: 'light', look: 'wp07' });
assert.equal(parseRigmoJson(JSON.stringify(old)).maps[0].look, 'wpit07');
const again = parseRigmoJson(serializeRigmoFile({ ...up, projects: up.projects.map((p) => ({ ...p, look })) }));
assert.deepEqual(again.projects[0].look, look, 'look tersimpan utuh');
console.log(`look ok: ${LOOK_PARAMS.length} parameter, ${lookPresets().length} preset`);
