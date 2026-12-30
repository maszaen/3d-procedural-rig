/** Semua tumbuhan: berkasnya lengkap dan ringan, letaknya tetap, tajuk pohon punya ruang, dan tidak menutupi kamera film.
 *  npm test trees */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import data from '../src/assets/trees.json';
import { formOf, PLANT_KINDS, PLANTS, reachOf, TREES, type Plant } from '../src/assets/plants';
import { settlePlants } from '../src/sim/grove';
import { Kit } from '../src/sim/kit';
import { railDistance } from '../src/sim/railway';
import { Terrain } from '../src/sim/terrain';
import { clearedReach } from '../src/sim/worlds';
import { buildTown, townFlora, townTreeLid } from '../src/sim/town';
import { applyDeclarativeElements } from '../src/sim/customMap';
import { evaluateActiveShot } from '../src/studio/cameraEval';
import { upgradeCamera, type RigmoProject } from '../src/studio/rigmoFormat';

/* ── berkas ── */
const DIR = 'public/models/trees', glb = readFileSync(`${DIR}/trees.glb`), head = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()) as {
  nodes: Array<{ name: string; mesh: number }>; meshes: Array<{ primitives: Array<{ indices: number }> }>; accessors: Array<{ count: number }>;
};
const tris = new Map(head.nodes.map((n) => [n.name, head.accessors[head.meshes[n.mesh].primitives[0].indices].count / 3]));
assert.deepEqual([...PLANT_KINDS].sort(), Object.keys(PLANTS).sort(), 'tiap jenis punya nama dan tinggi di PLANTS');
for (const [kind, k] of Object.entries(data.kinds)) {
  for (const n of ['', '-normal']) assert.ok(existsSync(`${DIR}/bark-${k.bark}${n}.webp`), `${kind}: kulit kayu`);
  for (const f of k.forms) {
    const count = (level: string) => (tris.get(`${f.name}.${level}.wood`) ?? 0) + (tris.get(`${f.name}.${level}.leaf`) ?? 0), near = count('near'), mid = count('mid'), big = f.tall > 3;
    assert.ok(near >= (big ? 400 : 10) && near < 15000 && mid >= (big ? 40 : 10) && mid < 3000 && mid <= near, `${f.name}: ${near} dan ${mid} segitiga`);
    assert.ok(f.under < f.tall && f.wide > 0.05 && f.hull.length === 7, `${f.name}: ukuran`);
    if (f.tall > 3) for (const n of ['', '-normal']) assert.ok(existsSync(`${DIR}/far-${f.name}${n}.webp`), `${f.name}: gambar jauh`);
  }
}
const weight = readdirSync(DIR).reduce((s, f) => s + statSync(`${DIR}/${f}`).size, 0) / 1e6;
assert.ok(weight < 13, `semua berkas pohon ${weight.toFixed(1)} MB`);

/* ── letak di Copper Valley ── */
const build = (redrock = false) => {
  const kit = new Kit(new Terrain(), true, redrock ? clearedReach([]) : []);
  kit.flora = townFlora;
  buildTown(kit, redrock);
  return kit;
};
const kit = build(), plants = settlePlants(kit.plants, kit.terrain, { rail: railDistance, lid: townTreeLid }), again = build();
assert.deepEqual(again.plants, kit.plants, 'pohon yang sama tumbuh di tempat yang sama setiap dibangun');
const trees = plants.filter((p) => TREES.has(p.kind)), small = plants.length - trees.length;
assert.ok(trees.length > 3500 && small > 4000, `${trees.length} pohon, ${small} tanaman kecil`);
for (const kind of PLANT_KINDS) assert.ok(plants.some((p) => p.kind === kind), `${kind} tidak tumbuh di mana pun`);

/* Kereta (setengah lebar 1,6 m) lewat tanpa menyentuh daun, dan tidak ada pohon di dinding tegak. */
const slope = (p: Plant) => {
  const h = (x: number, z: number) => kit.terrain.heightAt(x, z, p.y + 1);
  return Math.hypot(h(p.x + 1.6, p.z) - h(p.x - 1.6, p.z), h(p.x, p.z + 1.6) - h(p.x, p.z - 1.6)) / 3.2;
};
for (const p of trees) {
  const free = railDistance(p.x, p.z) - reachOf(p);
  assert.ok(free > 1.7, `${p.kind} (${p.x.toFixed(0)}, ${p.z.toFixed(0)}) hanya ${free.toFixed(1)} m dari kereta`);
  if (Math.abs(p.y) > 5) assert.ok(slope(p) < 1.4, `${p.kind} (${p.x.toFixed(0)}, ${p.z.toFixed(0)}) di tebing`);
}

/* ── kamera film ── */
let checked = 0;
/** Garis pandang (sampai 9 m di depan mata) melewati tajuk pohon ini. */
const blocks = (p: Plant, eye: number[], target: number[]) => {
  const f = formOf(p), s = p.tall / f.tall, outer = f.reach / Math.max(...f.hull), d = target.map((v, i) => v - eye[i]), far = Math.hypot(...d), reach = Math.min(far, 9);
  for (let k = 0; k <= 18; k++) {
    const a = ((k / 18) * reach) / far, y = (eye[1] + d[1] * a - p.y) / s, u = ((y - f.under) / (f.tall - f.under)) * (f.hull.length - 1);
    if (u < 0 || u >= f.hull.length - 1) continue;
    const i = Math.floor(u), r = (f.hull[i] + (f.hull[i + 1] - f.hull[i]) * (u - i)) * s * outer;
    if (Math.hypot(eye[0] + d[0] * a - p.x, eye[2] + d[2] * a - p.z) < r) return true;
  }
  return false;
};
const latest = build(true);
const redrockTrees = settlePlants(latest.plants, latest.terrain, { rail: railDistance, lid: townTreeLid }).filter(p=>TREES.has(p.kind));
for (const project of readdirSync('projects')) {
  const { maps } = JSON.parse(readFileSync(`projects/${project}/project.json`, 'utf8')) as { maps: Array<{ id: string; base: string }> };
  for (const file of readdirSync(`projects/${project}/scenes`)) {
    const scene = JSON.parse(readFileSync(`projects/${project}/scenes/${file}`, 'utf8')) as RigmoProject;
    const base = maps.find((m) => m.id === scene.mapId)?.base;
    if (base !== 'town' && base !== 'town_v6') continue;
    const scenery = base === 'town_v6' ? redrockTrees : trees;
    scene.cinematography.cameras.forEach(upgradeCamera);
    const hidden = new Map<string, number>();
    for (let f = 0; f < scene.duration; f++) {
      const shot = evaluateActiveShot(scene.cinematography, f);
      if (!shot) continue;
      checked++;
      for (const p of scenery) if (Math.hypot(p.x - shot.eye[0], p.z - shot.eye[2]) < 15 && blocks(p, shot.eye, shot.target)) {
        const id = `${p.kind} (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`;
        hidden.set(id, (hidden.get(id) ?? 0) + 1);
      }
    }
    for (const [id, n] of hidden) assert.ok(n <= 4, `${file}: ${id} menutupi kamera selama ${n} frame`);
  }
}

/* ── dari data map ── */
const own = new Kit(new Terrain(), true);
applyDeclarativeElements(own, [{ kind: 'plant', plant: 'oak', x: 4, z: -3, tall: 9 }, { kind: 'plant', plant: 'bush', x: 8, z: 0 }]);
assert.deepEqual(own.plants.map((p) => [p.kind, p.x, p.z, p.tall]), [['oak', 4, -3, 9], ['bush', 8, 0, PLANTS.bush.tall]]);
assert.equal(own.terrain.solids.length, 1, 'batang pohon padat, semak tidak');
console.log(`ok   ${trees.length} pohon dan ${small} tanaman kecil, ${PLANT_KINDS.length} jenis, ${weight.toFixed(1)} MB, ${checked} frame film bebas terhalang`);
