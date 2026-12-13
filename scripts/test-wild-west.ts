// Dari root: node_modules/.bin/esbuild scripts/test-wild-west.ts --bundle --platform=node --outfile=/tmp/west.cjs && node /tmp/west.cjs
import assert from 'node:assert/strict';
import { buildTown, TOWN_INFO } from '../src/sim/town';
import { Terrain } from '../src/sim/terrain';
import { Kit } from '../src/sim/kit';
import { FLOOR, CEDAR_DECK, CUT, streamAt, canyonY, descent } from '../src/sim/gorge';
import { ROUTE_LENGTH, PERIOD, DWELL, timetable, railPoint, serviceAt, SOUTH_LENGTH, southLine, BORE, NORTH_BORE, LINE_Z, TURN_Z, LINE_LENGTH, mainLine, railDistance, sidingX, SIDING_X, TRACK_X } from '../src/sim/railway';
import { EAST, WEST, LAKE_Z, SOURCE_RUN, sectionAt } from '../src/sim/watershed';
import { NavSystem, NAV_R } from '../src/sim/nav';
import { Locomotion } from '../src/sim/locomotion';

const terrain = new Terrain();
buildTown(new Kit(terrain, false));
const nav = new NavSystem(terrain, TOWN_INFO.nav, NAV_R);
for (let x = CUT.x0; x <= CUT.x1; x++) assert.equal(Math.abs(canyonY(x, CUT.z0)), 0);
for (const x of [-96, -66]) assert.ok(Math.abs(canyonY(x, 206) - CEDAR_DECK) < 0.05);
for (let x = -95; x <= -67; x++) {
  assert.ok(canyonY(x, 206) < CEDAR_DECK);
  assert.equal(terrain.heightAt(x, 206, FLOOR), CEDAR_DECK);
}
for (let s = 0; s < ROUTE_LENGTH; s += 0.5) {
  const a = railPoint(s), b = railPoint(s + 0.5), c = railPoint(s + 1);
  assert.ok(railDistance(a.x, a.z) < 1e-6);
  assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 0.5) < 0.001);
  assert.ok(Math.hypot(a.x + c.x - 2 * b.x, a.z + c.z - 2 * b.z) < 0.006);
  assert.ok(!terrain.collideCircle(a.x, a.z, 1.56, undefined, 0).hit, 'Rel putar terhalang ' + JSON.stringify(a));
  assert.ok(Math.abs(terrain.heightAt(a.x, a.z, 0) - 0.15) < 0.12, 'Alas rel ' + JSON.stringify(a));
}
assert.equal(timetable.length, 12);
for (const stop of timetable) {
  const visits = timetable.filter(t => t.name === stop.name);
  assert.equal(visits.length, 2);
  const p = railPoint(visits[0].start), q = railPoint(visits[1].start);
  assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 1e-6);
  const begin = serviceAt(stop.arrival);
  const end = serviceAt(stop.arrival + 59.999);
  assert.equal(begin.stop, stop.name);
  assert.equal(begin.s, end.s);
  assert.equal(DWELL, 60);
  assert.ok(serviceAt(stop.arrival + 60.5).speed > 0);
}
assert.equal(serviceAt(PERIOD).s, serviceAt(0).s + ROUTE_LENGTH);
console.log('OK Willow, putaran penuh dan durasi berhenti', PERIOD);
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
console.log('OK rel utama Dust Creek–Belle Rive, sambungan sepur parkir');

for (const r of [WEST, EAST]) {
  const start = r.lip - SOURCE_RUN;
  let prev = Infinity;
  for (let z = start; z <= LAKE_Z; z += 0.25) {
    const { x, w, y } = sectionAt(r, z);
    assert.ok(w > 0 && y <= prev, 'Air naik di z=' + z);
    prev = y;
    const h = terrain.heightAt(x, z, y);
    const bridge = r === WEST ? Math.abs(z) <= 3 || Math.abs(z + 45) <= 2.5 || Math.abs(z + 60) <= 0.75
      : Math.abs(z - 22.5) <= 4;
    if (bridge) {
      assert.ok(h > y, 'Dek jembatan ' + z);
      // Pagar berada tepat di kedua tepi dek, periksa koridor tengahnya.
      if ([0, -45, -60, 22.5].includes(z)) assert.ok(!terrain.collideCircle(x, z, 0.45).hit, 'Lintasan ' + z);
    } else if (z > start + 4 && z < LAKE_Z) {
      assert.ok(h < y && terrain.collideCircle(x, z, 0.02, undefined, y).hit, 'Alur terputus ' + z);
    }
  }
  assert.equal(prev, 0.03);
  console.log('OK aliran dari hulu ke bibir jurang, tinggi terjunan', r.rise);
}

const crossing = sectionAt(EAST, LINE_Z);
assert.ok(crossing.x > NORTH_BORE.start && crossing.x < NORTH_BORE.end);
assert.ok(terrain.heightAt(crossing.x, LINE_Z, crossing.y) > crossing.y - 1);
assert.ok(terrain.collideCircle(crossing.x, LINE_Z, 0.25, undefined, crossing.y).hit);
for (let x = NORTH_BORE.start; x <= NORTH_BORE.end; x++) {
  assert.ok(terrain.heightAt(x, LINE_Z, 20) > 10);
  assert.ok(terrain.heightAt(x, LINE_Z, 0) < 0.3);
  assert.ok(!terrain.collideCircle(x, LINE_Z, 1.8, undefined, 0).hit);
}
console.log('OK rel Redrock dan aliran di atas terowongan');

let lastY = 0;
for (const { x, z, dx, dz } of descent.line) {
  const y = canyonY(x, z);
  assert.ok(Math.abs(y - lastY) < 0.42, 'Undakan di jalan turun ' + x + ', ' + z);
  for (const side of [-2, 0, 2]) {
    assert.ok(!terrain.collideCircle(x + dx * side, z + dz * side, 0.35, undefined, y).hit, 'Lebar jalan di ' + x + ', ' + z);
  }
  lastY = y;
}
assert.ok(Math.abs(lastY - CEDAR_DECK) < 0.2);
console.log('OK lebar dan sambungan jalan turun Willow');

for (let s = 0; s < SOUTH_LENGTH - 3; s += 0.5) {
  const a = southLine(s), b = southLine(s + 0.5), c = southLine(s + 1);
  assert.ok(Math.abs(Math.hypot(b.x - a.x, b.z - a.z) - 0.5) < 0.001);
  assert.ok(Math.hypot(a.x + c.x - 2 * b.x, a.z + c.z - 2 * b.z) < 0.002, 'Patah di ' + s);
  assert.ok(railDistance(a.x, a.z) < 1e-6);
  assert.ok(a.x <= TRACK_X && (a.z <= TURN_Z || a.x < TRACK_X));
  assert.ok(!terrain.collideCircle(a.x, a.z, 1.55).hit, 'Rel terhalang di ' + s);
  const y = terrain.heightAt(a.x, a.z, 0);
  assert.ok(y >= 0.055 && y <= 0.26, 'Ketinggian rel di ' + s + ' = ' + y);
}
assert.ok(TURN_Z > BORE.end && southLine(SOUTH_LENGTH).x < -300);
assert.equal(terrain.heightAt(TRACK_X, 206, FLOOR), FLOOR);
assert.ok(terrain.heightAt(TRACK_X, 206, 0) > 0);
console.log('OK lintasan Granite City dan dua level pijakan di jembatan');

for (const r of [WEST, EAST, { x: -248, half: 3.15 }]) {
  let prev = 0.031;
  for (let z = LAKE_Z; z < 276; z += 0.25) {
    const { x, y } = streamAt(r, z);
    assert.ok(y <= prev && y > canyonY(x, z), 'Aliran ' + r.x + ' di z=' + z);
    prev = y;
  }
  assert.ok(prev < FLOOR);
  console.log('OK dari bibir jurang ke lembah', r.x);
}

for (const id of ['union', 'cedarFalls', 'redFalls', 'redTunnel', 'redMarket', 'fort', 'canyon', 'silver', 'railBend', 'dryMesa', 'railPort',
  'pier', 'trestle', 'switchback', 'willowCreek', 'willow', 'willowFalls', 'granitePass', 'graniteExit', 'graniteStation', 'graniteSquare']) {
  const tp = TOWN_INFO.teleports.find((spot) => spot.id === id)!;
  assert.ok(tp && !terrain.collideCircle(tp.x, tp.z, 0.45, undefined, tp.y ?? 0).hit, id);
  const h = terrain.heightAt(tp.x, tp.z, tp.y ?? 0);
  assert.ok(Math.abs(h - (tp.y ?? 0)) < 0.46, id + ' tinggi ' + h);
  const path = nav.findPath(0, 0, 0, tp.x, tp.z, h);
  const goal = path?.at(-1);
  assert.ok(goal && goal.x === tp.x && goal.z === tp.z, 'Akses ' + id);
  if (tp.z > 50) assert.ok(nav.findPath(tp.x, tp.z, h, 0, 0, 0), 'Jalur balik ' + id);
  console.log('OK navigasi dari Main Street ke', id);
}

for (const [sx, sz, x, z] of [
  [206, LINE_Z, 322, LINE_Z], [219.5, 18, 219.5, -88], [232, -108, 304, -108],
  [82.5, 35, 82.5, 144], [82.5, 431, 82.5, 485], [82.5, 633, 82.5, 706],
  [-215, 62, -112, 57], [-107, 206, -12, 206], [-12, 206, 52, 206], [62, 206, 107, 206],
  [-212, 887, -212, 951], [-260, 944, -174, 944],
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

// Simulasi penuh dari Main Street, termasuk semua belokan turun dan lorong stasiun.
for (const [x, z, y] of [[0, 206, FLOOR], [-212, 951, 0.15], [130, 160, FLOOR]]) {
  const actor = new Locomotion(terrain);
  actor.nav = nav;
  actor.reset(0, 0, 0, 0);
  actor.moveTo(x, z, 4, false, y);
  for (let i = 0; i < 120 * 460 && actor.cmd.mode === 'target'; i++) actor.step(1 / 120);
  assert.ok(Math.hypot(actor.x - x, actor.z - z, actor.groundS.value - y) < 0.5,
    `Perjalanan ke ${x}, ${z} tertahan di ${actor.x}, ${actor.z}`);
  console.log('OK perjalanan penuh ke', x, z);
}

// Naik kembali dari dasar lembah, termasuk sambungan dengan grid kota utama.
const climb = new Locomotion(terrain);
climb.nav = nav;
climb.reset(0, 206, 0, FLOOR);
climb.moveTo(-220, 40, 4, false, 0);
for (let i = 0; i < 120 * 320 && climb.cmd.mode === 'target'; i++) climb.step(1 / 120);
assert.ok(Math.hypot(climb.x + 220, climb.z - 40, climb.groundS.value) < 0.5,
  `Jalan naik tertahan di ${climb.x}, ${climb.z}`);
console.log('OK perjalanan naik dari Willow');
