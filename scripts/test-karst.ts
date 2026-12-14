// node_modules/.bin/esbuild scripts/test-karst.ts --bundle --platform=node --outfile=/tmp/test-karst.cjs && node /tmp/test-karst.cjs
import assert from 'node:assert/strict';
import { Group, Raycaster, Texture, Vector3 } from 'three';
import { buildTown, TOWN_INFO } from '../src/sim/town';
import { Terrain } from '../src/sim/terrain';
import { Kit } from '../src/sim/kit';
import { NavSystem, NAV_R } from '../src/sim/nav';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { MOUTH, END, sections, bankX, pathX, caveFloor, caveRoof } from '../src/sim/karst';
import { addGorge, canyonY, FLOOR } from '../src/sim/gorge';
import { townExtras } from '../src/sim/townExtras';

const terrain = new Terrain();
buildTown(new Kit(terrain, false));
const group = new Group();
const extras = townExtras(group);
assert.ok(extras.group.children.length && extras.group.children.every(m => m.position.z > 900));
const tex = new Texture();
const update = addGorge(group, [], tex, tex, tex);
update(0);
group.updateMatrixWorld();
const floor = group.getObjectByName('Karst Timur · Teras sungai')!;
const brow = group.getObjectByName('Karst Timur · Bibir tebing')!;
const ground = group.getObjectByName('Willow Gorge')!;
const roof = group.getObjectByName('Karst Timur · Kubah karst')!;
const ray = new Raycaster();
for (let x = MOUTH.x - 24; x <= MOUTH.x + 24; x += 1.5) {
  assert.ok(Math.abs(caveFloor(x, MOUTH.z)! - canyonY(x, MOUTH.z)) < .001);
  ray.set(new Vector3(x, MOUTH.y + 5, MOUTH.z - 8), new Vector3(0, 0, 1));
  ray.far = 18;
  assert.equal(ray.intersectObjects([ground, brow, roof]).length, 0, 'Portal tertutup ' + x);
}

for (const [j, r] of sections.entries()) {
  if (j > 0) {
    assert.ok(r.water <= sections[j-1].water, 'Air menanjak di ' + r.z);
    if (r.z < 464) for (let i = 0; i <= 32; i++) {
      const x = bankX(r, i / 16 - 1);
      assert.ok(canyonY(x, r.z) > r.roof[i], 'Permukaan memotong kubah di ' + [x,r.z]);
    }
  }
  if (r.z >= END - 2) break;
  const x = pathX(r), y = caveFloor(x, r.z)!;
  assert.ok(!terrain.collideCircle(x, r.z, .45, undefined, y).hit, 'Jalur sempit di ' + r.z);
  assert.ok(caveRoof(x, r.z)! - y > 5);
  assert.ok(Math.abs(y - terrain.heightAt(x, r.z, y)) < .001);
  if (r.z > MOUTH.z + 2) assert.ok(terrain.heightAt(x, r.z, 0) > y + 1);
  if (j % 43 !== 0) continue;
  // Periksa sampel di dalam sel, bukan hanya simpul. Penampang berubah lebar.
  const z = r.z + .77;
  ray.far = 160;
  ray.set(new Vector3(x, y + 1, z), new Vector3(0, -1, 0));
  assert.ok(Math.abs(ray.intersectObject(floor)[0].point.y - caveFloor(x, z)!) < .001);
  ray.ray.direction.set(0, 1, 0);
  assert.ok(Math.abs(ray.intersectObject(roof)[0].point.y - caveRoof(x, z)!) < .001);
  assert.ok(terrain.raycastSolids(x,y+1,z,0,1,0,160) < 100);
}
console.log('OK Karst Timur — bukaan, air, lantai, atap, kamera dan batas permukaan');

const nav = new NavSystem(terrain, TOWN_INFO.nav, NAV_R);
const stops = TOWN_INFO.teleports.filter(p => p.id === 'willow' || p.id.startsWith('karst'));
assert.equal(stops.length, 8);
assert.equal(canyonY(stops[1].x, stops[1].z), stops[1].y);
const walker = new Locomotion(terrain);
walker.nav = nav;
const rig = new Rig(walker);
for (const p of stops) {
  walker.reset(p.x, p.z, p.headingDeg * Math.PI / 180, p.y);
  rig.update(1/120);
  for (const foot of rig.pose.ankle) {
    assert.ok(Math.abs(foot.y - p.y!) < .22, p.id + " kaki terangkat " + (foot.y - p.y!));
  }
}
walker.reset(0, 206, 0, FLOOR);
const last = sections[sections.length - 5];
stops.push({id: 'ujung', label: 'Ujung', x: pathX(last), z: last.z, y: caveFloor(pathX(last), last.z), headingDeg: 0});
const end = stops[stops.length - 1];
assert.ok(nav.findPath(0, 0, 0, end.x, end.z, end.y), 'Kota ke ujung gua');
assert.ok(nav.findPath(end.x, end.z, end.y!, 0, 0, 0), 'Ujung gua ke kota');
for (const p of [...stops.slice(1), ...stops.slice(0,-1).reverse()]) {
  assert.ok(!terrain.collideCircle(p.x, p.z, .55, undefined, p.y).hit);
  walker.moveTo(p.x, p.z, 4, false, p.y);
  for (let i = 0; i < 120*240 && walker.cmd.mode === 'target'; i++) walker.step(1/120);
  assert.ok(Math.hypot(p.x-walker.x,p.z-walker.z,p.y!-walker.groundS.value) < .25,
    p.id + ' terhenti di ' + [walker.x,walker.z,walker.groundS.value]);
  console.log('OK jalan ke',p.id);
}
