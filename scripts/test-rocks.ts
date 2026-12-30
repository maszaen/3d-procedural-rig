/** Batu: berkasnya lengkap dan ringan, letaknya tetap, dan tidak menutupi kamera film. npm test rocks */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import data from '../src/assets/rocks.json';
import { ROCK_FORMS, rockForm, type Rock } from '../src/assets/rocks';
import { Kit } from '../src/sim/kit';
import { Terrain } from '../src/sim/terrain';
import { clearedReach } from '../src/sim/worlds';
import { buildTown, townFlora, townStone } from '../src/sim/town';
import { evaluateActiveShot } from '../src/studio/cameraEval';
import { upgradeCamera, type RigmoProject } from '../src/studio/rigmoFormat';

/* ── berkas ── */
const DIR = 'public/models/rocks', glb = readFileSync(`${DIR}/rocks.glb`), head = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()) as {
  nodes: Array<{ name: string; mesh: number }>; meshes: Array<{ primitives: Array<{ indices: number }> }>; accessors: Array<{ count: number }>;
};
const tris = new Map(head.nodes.map((n) => [n.name, head.accessors[head.meshes[n.mesh].primitives[0].indices].count / 3]));
for (const f of ROCK_FORMS) {
  const [near, mid, far] = ['near', 'mid', 'far'].map((l) => tris.get(`${f}.${l}`)!);
  assert.ok(near < 5000 && mid < 800 && far < 120 && far > 40, `${f}: ${near}, ${mid}, ${far} segitiga`);
  // Pojok terjauhnya tidak lebih dari kotaknya, jadi ukuran di map bisa dipercaya.
  assert.ok(data.forms[f].reach > 0.9 && data.forms[f].reach < 1.5, f);
}
const files = readdirSync(DIR), weight = files.reduce((s, f) => s + statSync(`${DIR}/${f}`).size, 0) / 1e6;
for (const f of ['mossy', 'dry']) for (const n of ['', '-normal']) assert.ok(files.includes(`${f}${n}.webp`), f);
assert.ok(weight < 3, `semua berkas batu ${weight.toFixed(1)} MB`);

/* ── letak di Copper Valley ── */
const build = (redrock = false) => {
  const kit = new Kit(new Terrain(), true, redrock ? clearedReach([]) : []);
  kit.flora = townFlora;
  kit.stone = townStone;
  buildTown(kit, redrock);
  return kit.rocks;
};
const rocks = build();
assert.deepEqual(build(), rocks, 'batu yang sama ada di tempat yang sama setiap dibangun');
assert.ok(rocks.length > 5000, `${rocks.length} batu`);
const used = new Set(rocks.map(rockForm));
for (const f of ROCK_FORMS) assert.ok(used.has(f), `${f} tidak dipakai di mana pun`);
for (const r of rocks) assert.ok(Math.min(r.sx, r.sy, r.sz) > 0.02 && Math.max(r.sx, r.sy, r.sz) < 9 && Number.isFinite(r.y), JSON.stringify(r));

/* ── kamera film: titik matanya tidak di dalam batu ── */
const inside = (r: Rock, [x, y, z]: number[]) => {
  const c = Math.cos(r.yaw), s = Math.sin(r.yaw), dx = x - r.x, dz = z - r.z;
  return Math.hypot((dx * c - dz * s) / r.sx, (y - r.y) / r.sy, (dx * s + dz * c) / r.sz) < 1.05;
};
let checked = 0;
const redrockRocks = build(true);
for (const project of readdirSync('projects')) {
  const { maps } = JSON.parse(readFileSync(`projects/${project}/project.json`, 'utf8')) as { maps: Array<{ id: string; base: string }> };
  for (const file of readdirSync(`projects/${project}/scenes`)) {
    const scene = JSON.parse(readFileSync(`projects/${project}/scenes/${file}`, 'utf8')) as RigmoProject;
    const base = maps.find((m) => m.id === scene.mapId)?.base;
    if (base !== 'town' && base !== 'town_v6') continue;
    const scenery = base === 'town_v6' ? redrockRocks : rocks;
    scene.cinematography.cameras.forEach(upgradeCamera);
    for (let f = 0; f < scene.duration; f++) {
      const shot = evaluateActiveShot(scene.cinematography, f);
      if (!shot) continue;
      checked++;
      for (const r of scenery) if (Math.abs(r.x - shot.eye[0]) < 9 && Math.abs(r.z - shot.eye[2]) < 9) assert.ok(!inside(r, shot.eye), `${file}: kamera frame ${f} di dalam batu`);
    }
  }
}
console.log(`ok   ${rocks.length} batu, ${ROCK_FORMS.length} bentuk, ${weight.toFixed(1)} MB, ${checked} frame film di luar batu`);
