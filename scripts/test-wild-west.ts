// Dari root: node_modules/.bin/esbuild scripts/test-wild-west.ts --bundle --platform=node --outfile=/tmp/west.cjs && node /tmp/west.cjs
import assert from 'node:assert/strict';
import { buildTerrain, MAP_INFO } from '../src/sim/world';
import { LINE_LENGTH, mainLine, railDistance, sidingX, SIDING_X, TRACK_X } from '../src/sim/railway';
import { EAST, WEST, LAKE_Z, sectionAt } from '../src/sim/watershed';
import { NavSystem, NAV_R } from '../src/sim/nav';
import { Locomotion } from '../src/sim/locomotion';

const terrain = buildTerrain('town');
const nav = new NavSystem(terrain, MAP_INFO.town.nav, NAV_R);
assert.equal(sidingX(-114), TRACK_X);
assert.equal(sidingX(-54), SIDING_X);
assert.ok(LINE_LENGTH > 1200);
for (let s = 3; s <= LINE_LENGTH - 3; s += 0.5) {
  const { x, z } = mainLine(s);
  const next = mainLine(s + 0.5);
  const step = Math.hypot(next.x - x, next.z - z);
  assert.ok(Math.abs(step - 0.5) < 0.001 && railDistance(x, z) < 1e-6, 'Sambungan rel ' + s);
  assert.ok(!terrain.collideCircle(x, z, 1.55).hit, 'Ruang gerbong ' + s);
  const h = terrain.heightAt(x, z);
  assert.ok(h >= 0.055 && h <= 0.26, 'Alas rel ' + s);
}
console.log('OK rel utama dari penahan ke penahan, sambungan sepur parkir');

for (const r of [WEST, EAST]) {
  const start = r.lip - 34;
  let prev = Infinity;
  for (let z = start; z <= LAKE_Z; z += 0.25) {
    const { x, w, y } = sectionAt(r, z);
    assert.ok(w > 0 && y <= prev, 'Air naik di z=' + z);
    prev = y;
    const h = terrain.heightAt(x, z);
    const bridge = r === WEST ? Math.abs(z) <= 3 || Math.abs(z + 45) <= 2.5 || Math.abs(z + 60) <= 0.75
      : Math.abs(z - 22.5) <= 4;
    if (bridge) {
      assert.ok(h > y, 'Dek jembatan ' + z);
      // Pagar berada tepat di kedua tepi dek, periksa koridor tengahnya.
      if ([0, -45, -60, 22.5].includes(z)) assert.ok(!terrain.collideCircle(x, z, 0.45).hit, 'Lintasan ' + z);
    } else if (z > start + 4 && z < LAKE_Z) {
      assert.ok(h < y && terrain.collideCircle(x, z, 0.02).hit, 'Alur terputus ' + z);
    }
  }
  assert.equal(prev, 0.03);
  console.log('OK aliran dari hulu ke danau, tinggi terjunan', r.rise);
}

for (const id of ['union', 'cedarFalls', 'redFalls', 'silver', 'railBend', 'dryMesa', 'railPort']) {
  const tp = MAP_INFO.town.teleports.find((spot) => spot.id === id)!;
  assert.ok(tp && !terrain.collideCircle(tp.x, tp.z, 0.45).hit, id);
  const path = nav.ground.findPath(0, 0, tp.x, tp.z);
  const goal = path?.at(-1);
  assert.ok(goal && goal.x === tp.x && goal.z === tp.z, 'Akses ' + id);
  console.log('OK navigasi dari Main Street ke', id);
}

for (const [sx, sz, x, z] of [
  [59, -2, 82, 0], [82, 0, 87.8, -8], [40, -62, 40, -91],
  [-70, 0, -87, 0], [120, 22.5, 193, 22.5], [1070, -252, 1070, -172],
]) {
  const actor = new Locomotion(terrain);
  actor.nav = nav;
  actor.reset(sx, sz, 0, terrain.heightAt(sx, sz));
  actor.moveTo(x, z, 4);
  for (let i = 0; i < 120 * 45 && actor.cmd.mode === 'target'; i++) actor.step(1 / 120);
  assert.ok(Math.hypot(x - actor.x, z - actor.z) < 0.5, `Jalan ke ${x},${z} tertahan di ${actor.x},${actor.z}`);
  console.log('OK jalan kaki', sx, sz, '→', x, z);
}
