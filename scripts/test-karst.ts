// node_modules/.bin/esbuild scripts/test-karst.ts --bundle --platform=node --outfile=/tmp/test-karst.cjs && node /tmp/test-karst.cjs
import assert from 'node:assert/strict';
import { Mesh, Group, Raycaster, Texture, Vector3 } from 'three';
import { buildTown, TOWN_INFO } from '../src/sim/town';
import { Terrain } from '../src/sim/terrain';
import { Kit } from '../src/sim/kit';
import { NavSystem, NAV_R } from '../src/sim/nav';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { MOUTH, BROW, END, sections, bankX, pathX, center, left, FORK, HALL, caveSpots, caveFloor, caveRoof } from '../src/sim/karst';
import { addGorge, canyonY, FLOOR } from '../src/sim/gorge';
import { townExtras } from '../src/sim/townExtras';

const terrain = new Terrain();
buildTown(new Kit(terrain, false));
const group = new Group();
const extras = townExtras(group);
assert.ok(extras.group.children.length && extras.group.children.every(m => m.position.z > 900));
const tex = new Texture();
const update = addGorge(group, [], tex, tex, tex);
update.tick(0);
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

// Ambang bertemu grid luar pada setiap simpul, termasuk ujung barat.
const browPos = (brow as Mesh).geometry.attributes.position;
const lastRow = browPos.count - BROW - 1;
for (let i=0; i<=BROW; i++) {
  const x = MOUTH.x - BROW + i*2;
  const lip = caveRoof(x,MOUTH.z) ?? canyonY(x,MOUTH.z);
  assert.ok(Math.abs(browPos.getY(i)-lip)<.001);
  assert.ok(Math.abs(browPos.getY(lastRow+i)-canyonY(x,MOUTH.z+2))<.001);
  if (Math.abs(x-MOUTH.x) < BROW - 2) assert.ok(browPos.getY(lastRow+i) >= lip - .001);
}

const nav = new NavSystem(terrain, TOWN_INFO.nav, NAV_R);
const all = TOWN_INFO.teleports.filter(p => p.id === 'willow' || p.id.startsWith('karst'));
const [willow,mouth,twilight,hall,river,falls,fork,lake,deep,tunnel,shore,bend,arc,post,tail] = all;
const stops = [willow,mouth,twilight,hall,river,falls,fork,lake,deep];
assert.equal(all.length,15);
assert.equal(caveSpots.length,13, "Sampling terrain tidak mengubah daftar teleport");
for (const [a,b] of [[sections,center],[center,left]]) {
  for (const r of a) {
    if (r.z < HALL) continue;
    const next = b[(r.z-HALL)/2];
    if (r.z <= FORK) {
      assert.ok(Math.abs(r.x+r.w-next.x+next.w)<.001);
      assert.equal(r.heights[32],next.heights[0]);
      assert.equal(r.roof[32],next.roof[0]);
    } else if(next) assert.ok(r.x+r.w < next.x-next.w);
  }
}
for (const rows of [center,left]) {
  const suffix = rows === center ? ' tengah' : ' kiri';
  const base = group.getObjectByName('Karst Timur · Teras sungai'+suffix)!;
  const dome = group.getObjectByName('Karst Timur · Kubah karst'+suffix)!;
  for (const [j,r] of rows.entries()) {
    if (rows === left || r.z >= FORK) assert.equal(r.heights[32], r.roof[32]);
    if (r.z < FORK || j%27 !== 0 || j === rows.length - 1) continue;
    const x = r.x+.11, z = r.z+.24;
    ray.set(new Vector3(x,r.y+1,z),new Vector3(0,-1,0));
    assert.ok(Math.abs(ray.intersectObject(base)[0].point.y - caveFloor(x,z)!) < .001);
    ray.ray.direction.set(0,1,0);
    assert.ok(Math.abs(ray.intersectObject(dome)[0].point.y - caveRoof(x,z)!) < .001);
  }
}
assert.ok(shore.y! > center[(shore.z-HALL)/2].water + .4, 'Teleport di bagian kering');
assert.ok(terrain.collideCircle(post.x,post.z+20,.4,undefined,post.y).hit,'Pintu kurungan padat');
assert.equal(canyonY(stops[1].x, stops[1].z), stops[1].y);
const walker = new Locomotion(terrain);
walker.nav = nav;
const rig = new Rig(walker);
for (const p of all) {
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
const routes = [...stops.slice(1), deep,lake,fork,tunnel,shore,tunnel,fork,bend,arc,post,tail,post,arc,bend,fork,falls,river,hall,twilight,mouth,willow];
for (const p of routes) {
  assert.ok(!terrain.collideCircle(p.x, p.z, .55, undefined, p.y).hit);
  walker.moveTo(p.x, p.z, 4, false, p.y);
  for (let i = 0; i < 120*240 && walker.cmd.mode === 'target'; i++) walker.step(1/120);
  assert.ok(Math.hypot(p.x-walker.x,p.z-walker.z,p.y!-walker.groundS.value) < .25,
    p.id + ' terhenti di ' + [walker.x,walker.z,walker.groundS.value]);
  console.log('OK jalan ke',p.id);
}
