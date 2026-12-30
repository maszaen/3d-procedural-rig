/** Sidik jari base map: bentuk medan dan dinding tiap versi tidak boleh berubah diam-diam.
 *  Berubah dengan sengaja? Naikkan versinya di src/maps/catalog.ts, lalu: npm test maps -- --tulis */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { REDROCK_V6, approaches, channelAt, reachHeight } from '../src/sim/redrockReach';
import { deepFalls, deepLedge } from '../src/sim/karstLinks';
import { streamAt } from '../src/sim/gorge';
import { EAST } from '../src/sim/watershed';
import { BASE_MAPS } from '../src/maps/catalog';
import { ASSETS } from '../src/assets/catalog';
import { VEHICLES } from '../src/sim/vehicles/catalog';
import type { MapElement, RigmoMapSpec } from '../src/sim/customMap';
import { WORLDS, buildSpecTerrain, specVehicles } from '../src/sim/worlds';

const LOCK = 'src/maps/lock.json';
const round = (n: number) => Math.round(n * 100) / 100;

function print(spec: RigmoMapSpec) {
  const t = buildSpecTerrain(spec),
    h = createHash('sha1');
  const b = spec.navBounds;
  for (let i = 0; i <= 60; i++)
    for (let j = 0; j <= 40; j++)
      h.update(String(round(t.heightAt(b.x0 + ((b.x1 - b.x0) * i) / 60, b.z0 + ((b.z1 - b.z0) * j) / 40, 0))));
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
  const locked = process.argv.includes('--tulis') ? (lock[id] ?? mark) : lock[id];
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
assert.ok(
  solids({ ...town, elements: [bakery, { kind: 'asset', asset: 'gold_chest', x: -21, z: 13 }] }) ===
    solids({ ...town, elements: [bakery] }) + 1
);

// Kendaraan dari katalog bisa ditaruh di map mana pun.
const parked = { ...town, elements: [{ kind: 'vehicle', vehicle: 'excavator', x: 0, z: 0, yaw: 90 }] satisfies MapElement[] };
const { spawns, colliders } = specVehicles(parked, buildSpecTerrain(parked));
assert.deepEqual([spawns.length, spawns[0].kind, spawns[0].headingDeg], [1, 'excavator', 90]);
assert.ok(colliders.length > 100, 'dinding kota menahan kendaraan');
assert.deepEqual(specVehicles(town, buildSpecTerrain(town)).spawns, []);

for (const [id, a] of Object.entries(ASSETS)) assert.ok('build' in a !== 'glb' in a, id);
assert.ok(Object.keys(VEHICLES).length >= 9);

// Akses dari rel dan jalan benteng ke kedua ujung dek melewati permukaan yang sama dengan jalan visual.
assert.equal(town.base, 'town_v6');
assert.equal(print({ ...town, base: 'town' }), lock['copper_valley@5']);
const cv6 = buildSpecTerrain(town);
for (const road of approaches())
  for (const { x, z } of road.line) {
    const y = reachHeight(x, z);
    assert.ok(!cv6.collideCircle(x, z, 0.65, undefined, y).hit);
    assert.ok(Math.abs(cv6.heightAt(x, z, y) - y) < 0.25);
  }
const bridge = REDROCK_V6;
for (let x = bridge.x - bridge.span / 2; x <= bridge.x + bridge.span / 2; x += 0.5) {
  assert.equal(cv6.heightAt(x, bridge.z, bridge.deck), bridge.deck);
  assert.ok(!cv6.collideCircle(x, bridge.z, 0.65, undefined, bridge.deck).hit);
}
assert.equal(channelAt(bridge.z).half * 2, 64);
assert.equal(channelAt(31.42).level, bridge.water);
for (let z = -146; z < 58; z += 0.5) assert.ok(channelAt(z).level >= channelAt(z + 0.5).level);
for (const z of [bridge.z, bridge.z + 4]) {
  const { center, half, level } = channelAt(z);
  assert.equal(cv6.heightAt(center, z, level), level - bridge.depth);
  assert.equal(cv6.heightAt(149.2, z, level), level - bridge.depth);
  for (const s of [-1, 1]) {
    const section = Array.from({ length: 33 }, (_, i) => cv6.heightAt(center + (s * i * half) / 32, z, level));
    assert.ok(section.every((h, i) => !i || h >= section[i - 1] - 1e-6));
    assert.ok(Math.abs(section[32] - level) < 1e-6);
    assert.ok(Math.abs(reachHeight(bridge.x + (s * bridge.span) / 2, z)) < 1e-6);
  }
}
assert.ok(cv6.heightAt(149.2, 31.42, bridge.water) < bridge.water - 11, 'kedalaman di bawah kaki Jack');
for (const spot of town.teleports ?? [])
  if (spot.id.startsWith('falls')) {
    assert.ok(Math.abs(cv6.heightAt(spot.x, spot.z, spot.y) - spot.y!) < 0.1);
  }
// Lorong rahasia lewat persis di bawah kolam. Jaga batu di atas atap dan jarak dari jalur air.
for (let k = 1; k < deepFalls.rows.length; ++k) {
  const row = deepFalls.rows[k],
    prev = deepFalls.rows[k - 1];
  if (row.s > 130) break;
  assert.ok(Math.abs(row.y - prev.y) / (row.s - prev.s) < 0.75, 'jalur terlalu curam di ' + row.s);
  if (row.s < 9) continue;
  for (let i = 0; i <= deepFalls.cols; i += 2) {
    const p = deepFalls.at(k, i);
    assert.ok(cv6.surfaceAt(p.x, p.z) - row.roof[i] > 1, 'atap tembus dasar sungai di ' + [p.x, p.z]);
  }
  assert.ok(!cv6.collideCircle(row.x, row.z, 0.45, undefined, row.y).hit, 'lorong tersumbat di ' + row.s);
}
// Pandangan prajurit di dek tertutup air sebelum mencapai kepala orang di birai.
for (let z = deepLedge.z0; z <= deepLedge.z1; z += 0.5) {
  const eye = bridge.deck + 1.7;
  const atLip = eye + (deepLedge.y + 1.8 - eye) * Math.min(1, (57.5 - 26.4) / (z - 26.4));
  assert.ok(atLip < streamAt(EAST, 57.5, true).y);
}
console.log('ok   base map', Object.keys(now).join(' '));
