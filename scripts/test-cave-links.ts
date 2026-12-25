/** Gua Karst Timur tembus ke atas: dari balik Air Terjun Redrock, lewat bawah lembah, sampai Sky Hole di hutan balik gunung.
 *  Yang dijaga: batu di atas lorong cukup tebal, lantai mesh = lantai pijakan, semua sambungan bisa dilewati orang, dan
 *  ceruk di balik air terjun tidak kelihatan dari jembatan. */
import assert from 'node:assert/strict';
import { Group, Raycaster, Texture, Vector3 } from 'three';
import { buildTown, describeTownZone, TOWN_INFO } from '../src/sim/town';
import { addGorge, canyonY } from '../src/sim/gorge';
import { HOME } from '../src/sim/homestead';
import { caveFloor, sections, bankX, MOUTH } from '../src/sim/karst';
import { climb, DOORS, falls, LEDGE, LINKS, linkSpots, SKY } from '../src/sim/karstLinks';
import { Kit } from '../src/sim/kit';
import { Locomotion } from '../src/sim/locomotion';
import { NavSystem, NAV_R } from '../src/sim/nav';
import { Terrain } from '../src/sim/terrain';

const t = new Terrain();
buildTown(new Kit(t, false));
const group = new Group(), tex = new Texture();
addGorge(group, [], tex, tex, tex).tick(0);
group.updateMatrixWorld();
const ray = new Raycaster();

// 1) Bentuk: tidak ada penampang yang saling memotong, tidak ada tanjakan yang mustahil, dan batunya tebal.
for (const c of LINKS) for (let k = 1; k < c.rows.length; k++) {
  const a = c.rows[k - 1], b = c.rows[k];
  assert.ok(Math.abs(b.y - a.y) / (b.s - a.s) < 0.75, `${c.id} terlalu curam di ${b.s}`);
  for (const u of [-1, 1]) {
    const dx = b.x + b.rx * u * b.half - a.x - a.rx * u * a.half, dz = b.z + b.rz * u * b.half - a.z - a.rz * u * a.half;
    assert.ok((dx * a.tx + dz * a.tz) / (b.s - a.s) > 0.3, `${c.id} terlipat di ${b.s}`);
  }
  if (c === falls && b.s < 9) continue;
  for (let i = 0; i <= c.cols; i += 2) {
    const p = c.at(k, i);
    if (SKY.inside(p.x, p.z, 1)) continue;
    assert.ok(t.surfaceAt(p.x, p.z) - b.roof[i] > 1, `${c.id} menembus permukaan di ${[p.x, p.z]}`);
  }
}

// 2) Yang terlihat = yang dipijak, di dalam lorong dan di Sky Hole.
for (const [c, name] of [[falls, 'Lorong air terjun'], [climb, 'Lorong naik']] as const) {
  const floor = group.getObjectByName(`Karst Timur · ${name}, lantai`)!;
  for (let s = 14; s < c.length - 12; s += 23) {
    const m = c.middle(s), x = m.x + 0.31, z = m.z + 0.17, y = c.floorAt(x, z)!;
    ray.set(new Vector3(x, y + 1, z), new Vector3(0, -1, 0));
    assert.ok(Math.abs(ray.intersectObject(floor)[0].point.y - y) < 0.03, `${c.id} lantai beda di ${s}`);
    assert.ok(Math.abs(t.heightAt(x, z, y) - y) < 1e-6);
    assert.ok(!t.collideCircle(m.x, m.z, 0.45, undefined, y).hit, `${c.id} tersumbat di ${s}`);
    assert.ok(t.heightAt(x, z, 0) > y + 2, 'orang di permukaan tidak jatuh ke lorong');
  }
}
const shaft = group.getObjectByName('Sky Hole')!;
for (let d = 8; d < 280; d += 24) {
  const a = ((SKY.spec.from - d) * Math.PI) / 180, { width } = SKY.ramp(SKY.spec.from - d), r = SKY.rim(SKY.spec.from - d) - width / 2, x = SKY.x + r * Math.cos(a), z = SKY.z + r * Math.sin(a), y = SKY.height(x, z);
  ray.set(new Vector3(x, y + 1.5, z), new Vector3(0, -1, 0));
  assert.ok(Math.abs(ray.intersectObject(shaft)[0].point.y - y) < 0.3, `birai beda di ${d}`);
}
assert.ok(t.heightAt(SKY.x, SKY.z, 0) < SKY.y + 3 && t.heightAt(SKY.x + 40, SKY.z, 0) >= 0);

// 3) Dari jembatan, bibir sungai menutupi seluruh ceruk. Prajurit cuma melihat Jack hilang di tepi.
for (let ex = 136; ex <= 176; ex += 4) for (let x = LEDGE.x - 6; x <= LEDGE.x + 6; x += 2) for (let z = LEDGE.z0; z <= LEDGE.z1; z += 1) {
  const eye = [ex, 3.2 + 1.7, 26.4], head = [x, LEDGE.y + 1.8, z], k = (57.5 - eye[2]) / (head[2] - eye[2]);
  assert.ok(eye[1] + (head[1] - eye[1]) * Math.min(1, k) < Math.max(-0.4, canyonY(eye[0] + (head[0] - eye[0]) * k, 57.5)), `ceruk kelihatan dari jembatan: ${[ex, x, z]}`);
}

// 4) Orang bisa berjalan dari birai sampai ke rumah. Bagian tengah lorong yang panjang cukup dicari jalannya.
const nav = new NavSystem(t, TOWN_INFO.nav, NAV_R), w = new Locomotion(t), at = Object.fromEntries(linkSpots.map((s) => [s.id, s]));
w.nav = nav;
const walk = (from: { x: number; z: number; y: number }, x: number, z: number, y: number, name: string) => {
  w.reset(from.x, from.z, 0, from.y);
  w.moveTo(x, z, 5.5, false, y);
  assert.ok(w.path || Math.hypot(x - from.x, z - from.z) < 20, `${name}: tidak ada jalan`);
  for (let i = 0; i < 120 * 60 && w.cmd.mode === 'target'; i++) w.step(1 / 120);
  assert.ok(Math.hypot(w.x - x, w.z - z) < 0.4 && Math.abs(w.groundS.value - y) < 0.4, `${name}: berhenti di ${[w.x, w.z, w.groundS.value].map((n) => n.toFixed(1))}`);
};
const inside = (z: number, off: number) => {
  const r = sections[(z - MOUTH.z) / 2], x = bankX(r, -1) + off;
  return { x, z, y: caveFloor(x, z)! };
};
const hall = inside(482, 9), narrow = inside(340, 4.4);
walk(at.fallsLedge, ...(Object.values((({ x, z, y }) => ({ x, z, y }))(falls.middle(64))) as [number, number, number]), 'birai ke lorong');
walk(falls.middle(falls.length - 30), narrow.x, narrow.z, narrow.y, 'lorong ke gua lama');
walk(hall, ...(Object.values((({ x, z, y }) => ({ x, z, y }))(climb.middle(34))) as [number, number, number]), 'aula ke lorong naik');
walk(climb.middle(climb.length - 34), at.skyHole.x, at.skyHole.z, at.skyHole.y, 'lorong naik ke dasar lubang');
walk(at.skyHole, at.skyRim.x, at.skyRim.z, 0, 'dasar lubang ke permukaan');
for (const c of LINKS) for (let s = 40; s < c.length; s += 60) {
  const a = c.middle(s - 40), b = c.middle(Math.min(c.length - 4, s + 20));
  assert.ok(nav.findPath(a.x, a.z, a.y, b.x, b.z, b.y), `${c.id} putus di sekitar ${s}`);
}
assert.ok(nav.findPath(at.skyRim.x, at.skyRim.z, 0, HOME.x, HOME.z - 7, 0), 'hutan ke rumah');
assert.ok(nav.findPath(narrow.x, narrow.z, narrow.y, hall.x, hall.z, hall.y), 'di antara kedua pintu');

// 5) Nama tempat.
assert.equal(describeTownZone(at.fallsLedge.x, at.fallsLedge.z, at.fallsLedge.y), 'Behind Redrock Falls');
assert.equal(describeTownZone(at.longClimb.x, at.longClimb.z, at.longClimb.y), 'East Karst · Long Climb');
assert.equal(describeTownZone(SKY.x, SKY.z, SKY.y), 'Sky Hole');
assert.equal(describeTownZone(HOME.x, HOME.z - 10, 0), 'Forest Homestead');
assert.ok(DOORS.falls.z1 < DOORS.climb.z0);
console.log(`ok   ${falls.length.toFixed(0)} m turun, ${climb.length.toFixed(0)} m naik, tembus ke hutan`);
