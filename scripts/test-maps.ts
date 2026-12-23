/** Sidik jari base map: bentuk medan dan dinding tiap versi tidak boleh berubah diam-diam.
 *  Berubah dengan sengaja? Naikkan versinya di src/maps/catalog.ts, lalu: npm test maps -- --tulis */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { BASE_MAPS } from '../src/maps/catalog';
import { ASSETS } from '../src/assets/catalog';
import { VEHICLES } from '../src/sim/vehicles/catalog';
import type { MapElement, RigmoMapSpec } from '../src/sim/customMap';
import { WORLDS, buildSpecTerrain, specVehicles } from '../src/sim/worlds';

const LOCK = 'src/maps/lock.json';
const round = (n: number) => Math.round(n * 100) / 100;

function print(spec: RigmoMapSpec) {
  const t = buildSpecTerrain(spec), h = createHash('sha1');
  const b = spec.navBounds;
  for (let i = 0; i <= 60; i++) for (let j = 0; j <= 40; j++) h.update(String(round(t.heightAt(b.x0 + ((b.x1 - b.x0) * i) / 60, b.z0 + ((b.z1 - b.z0) * j) / 40, 0))));
  for (const s of t.solids) h.update([s.cx, s.cz, s.yaw, s.hu, s.hv, s.y0, s.y1].map(round).join());
  return `${h.digest('hex').slice(0, 16)}·${t.solids.length}`;
}

const lock = JSON.parse(readFileSync(LOCK, 'utf8')) as Record<string, string>;
const now = Object.fromEntries(BASE_MAPS.map((m) => [`${m.id}@${m.version}`, print(m.spec)]));
if (process.argv.includes('--tulis')) {
  // Versi yang sudah terkunci tidak pernah ditimpa.
  writeFileSync(LOCK, JSON.stringify({ ...now, ...lock }, null, 2) + '\n');
}
for (const [id, mark] of Object.entries(now)) {
  const locked = process.argv.includes('--tulis') ? lock[id] ?? mark : lock[id];
  assert.equal(mark, locked, `${id} berubah. Base map yang sudah dipakai project tidak boleh berubah: buat versi baru.`);
}
for (const m of BASE_MAPS) assert.ok(m.about.length > 20 && WORLDS[m.spec.base], m.id);

// Perubahan map: `clear` mengosongkan bangunan di kotaknya saja, elemen lain menambah.
const town = BASE_MAPS.find((m) => m.id === 'copper_valley')!.spec;
const inside = (spec: RigmoMapSpec, x: number, z: number, w: number, d: number) =>
  buildSpecTerrain(spec).solids.filter((s) => Math.abs(s.cx - x) < w / 2 && Math.abs(s.cz - z) < d / 2).length;
const bakery: MapElement = { kind: 'clear', x: -21.7, z: 12.9, w: 6.2, d: 9.6 };
assert.ok(inside(town, -21.7, 12.9, 6.2, 9.6) > 0);
assert.equal(inside({ ...town, elements: [bakery] }, -21.7, 12.9, 6.2, 9.6), 0, 'toko roti kosong');
const solids = (spec: RigmoMapSpec) => buildSpecTerrain(spec).solids.length;
assert.ok(solids({ ...town, elements: [bakery, { kind: 'asset', asset: 'gold_chest', x: -21, z: 13 }] }) === solids({ ...town, elements: [bakery] }) + 1);

// Kendaraan dari katalog bisa ditaruh di map mana pun.
const parked = { ...town, elements: [{ kind: 'vehicle', vehicle: 'excavator', x: 0, z: 0, yaw: 90 }] satisfies MapElement[] };
const { spawns, colliders } = specVehicles(parked, buildSpecTerrain(parked));
assert.deepEqual([spawns.length, spawns[0].kind, spawns[0].headingDeg], [1, 'excavator', 90]);
assert.ok(colliders.length > 100, 'dinding kota menahan kendaraan');
assert.deepEqual(specVehicles(town, buildSpecTerrain(town)).spawns, []);

for (const [id, a] of Object.entries(ASSETS)) assert.ok(('build' in a) !== ('glb' in a), id);
assert.ok(Object.keys(VEHICLES).length >= 9);
console.log('ok   base map', Object.keys(now).join(' '));
