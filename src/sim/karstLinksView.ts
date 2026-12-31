/** Gambar dua lorong tembus Karst Timur: ceruk di balik air terjun, isi lorong, dan Sky Hole beserta cahayanya. */
import * as THREE from 'three';
import type { LookLink } from '../look/runtime';
import { cliff } from '../assets/cliff';
import { rockMaterial, sculptor } from './caveRock';
import type { CaveTube, Point } from './caveTube';
import { caveGeometry, flange, loft, sinkholeGeometry, sunbeam, tubeGrids } from './caveView';
import { climb, DOORS, doorway, falls as originalFalls, deepFalls, FALLS_HOLE, LEDGE, SKY, spread } from './karstLinks';
import { caveFloor, caveRoof } from './karst';
import { riverGrid } from './watershed';

const { min, max } = Math;
const smooth = (t: number) => {
  const a = max(0, min(1, t));
  return a * a * (3 - 2 * a);
};
/** Cahaya siang masuk dari air terjun, dan dari dasar Sky Hole. */
const DAY = new Map<CaveTube, (s: number) => number>([
  [originalFalls, (s) => 1 - smooth((s - 5) / 40)],
  [deepFalls, (s) => 1 - smooth((s - 5) / 40)],
  [climb, (s) => 0.95 * smooth((s - climb.length + 44) / 42)],
]);

/** Nama benda peta yang berisi stalaktit dan runtuhan tiap lorong. */
export const CALCITE = { falls: 'Karst Timur · Kalsit lorong air terjun', climb: 'Karst Timur · Kalsit lorong naik' } as const;
/**
 * Stalaktit, tonggak kapur, dan runtuhan di sepanjang satu lorong. Jalur di tengah tetap lapang. `fine(s)` = berapa kali lebih halus
 * dipahat di jarak itu: untuk kamera film yang dekat, batunya tetap di tempat dan bentuk yang sama.
 */
export function calcite(tube: CaveTube, fine: (s: number) => number = () => 1) {
  const inFalls = tube !== climb, day = DAY.get(tube)!, clearA = inFalls ? 16 : 9, clearB = 9;
  const { random, formation, geometry } = sculptor(inFalls ? 4411 : 9127, (x, _y, z) => day(tube.distanceAt(x, z) ?? tube.length / 2));
  tube.rows.forEach((r, k) => {
    if (r.s < clearA || r.s > tube.length - clearB) return;
    const f = fine(r.s);
    if (random() < 0.42) {
      const i = 3 + Math.floor(random() * (tube.cols - 5)), p = tube.at(k, i), length = min(r.high * 0.42, 0.5 + r.high * random() * 0.4), size = 0.09 + length * 0.09;
      formation(p.x, r.roof[i] + 0.5, p.z, size, -length - 0.5, 'stalactite', true, f);
      for (let n = 0; n < 2; n++) formation(p.x + size * 3 * (random() - 0.5), r.roof[i] + 0.3, p.z + size * 3 * (random() - 0.5), size * (0.3 + 0.3 * random()), -length * (0.3 + 0.4 * random()) - 0.3, 'stalactite', true, f);
    }
    for (const side of [-1, 1]) {
      const i = side < 0 ? 1 + Math.floor(random() * 2) : tube.cols - 1 - Math.floor(random() * 2), p = tube.at(k, i), y = r.floor[i], size = min(r.half * 0.14, 0.22 + random() * 0.8);
      const pick = random();
      if (pick < 0.13) formation(p.x, y - 0.4, p.z, size * 0.36, 0.5 + size * 2.6, 'mound', true, f);
      else if (pick < 0.5) formation(p.x, y - size * 0.6, p.z, size, size * 1.25, 'talus', true, f);
      else if (pick < 0.54 && r.high > 6) formation(p.x, y - 0.6, p.z, 0.32 + random() * 0.35, r.roof[side < 0 ? 3 : tube.cols - 3] - y + 2.4, 'column', true, f);
    }
  });
  // Pintu ke gua lama: pilar kalsit di kedua sisi dan tirai stalaktit di atasnya, jadi bukaannya bukan bingkai lurus.
  const door = inFalls ? DOORS.falls : DOORS.climb, { sill, frame } = doorway(door), tall = inFalls ? 1 : 2.1, f = fine(inFalls ? tube.length : 0);
  for (const [foot, way] of [[sill[0], -1], [sill[sill.length - 1], 1]] as const) {
    for (let i = 0; i < 5; i++) {
      const size = (0.42 + 0.62 * random() ** 2) * tall, x = foot[0] + 0.25 + i * 0.5 * tall + 0.3 * random(), z = foot[2] + way * (0.2 + random() * 0.7) * tall, y = caveFloor(x, z), top = caveRoof(x, z);
      if (y !== undefined && top !== undefined) formation(x, y - 0.8, z, size, top - y + 2.2, 'column', true, f);
    }
  }
  spread(frame.slice(door.cols, frame.length - door.cols), 14).forEach(([x, y, z], i) => {
    const length = (0.5 + 1.7 * random() ** 1.6) * tall * (1.35 - 0.5 * Math.sin((i / 13) * Math.PI));
    formation(x + (random() - 0.3) * 0.7 * tall, y + 0.5, z + (random() - 0.5) * 0.8, 0.12 + length * 0.13, -length - 0.5, 'stalactite', true, f);
  });
  return geometry();
}

export function addLinks(group: THREE.Group, walkables: THREE.Object3D[], detail: THREE.Texture, water: THREE.Texture, lamp: THREE.Vector4, surface: (x: number, z: number) => number, redrock = false) {
  const falls = redrock ? deepFalls : originalFalls;
  const stone = rockMaterial(detail, lamp, true);
  const add = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material = stone) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    group.add(mesh);
    return mesh;
  };
  for (const [tube, title] of [[falls, 'Lorong air terjun'], [climb, 'Lorong naik']] as const) {
    const day = DAY.get(tube)!, roofFrom = tube === falls ? tube.rows.findIndex((r) => r.z < 54.4) : 0;
    const { floor, roof } = tubeGrids(tube, day, roofFrom);
    walkables.push(add(`Karst Timur · ${title}, lantai`, caveGeometry([floor])));
    const shell = [roof];
    if (tube === falls) {
      // Mulut lorong: dari lengkung atap pertama ke tepi tebing yang dilubangi, dan bibir birai yang menggantung.
      const { x0, x1, z0, z1 } = FALLS_HOLE, edge: Point[] = [], at = (x: number, z: number): Point => [x, surface(x, z), z];
      for (let z = z1; z >= z0; z -= 2) edge.push(at(x1, z));
      for (let x = x1 - 2; x >= x0; x -= 2) edge.push(at(x, z0));
      for (let z = z0 + 2; z <= z1; z += 2) edge.push(at(x0, z));
      const arch = Array.from({ length: tube.cols + 1 }, (_, i) => roof.at(i, 0).p);
      shell.push(loft(arch, spread(edge, tube.cols + 1), 5, [0, -0.35, 0], () => 1, 0.44));
      const brink = Array.from({ length: tube.cols + 1 }, (_, i) => floor.at(i, 0).p);
      const foot = brink.map(([x, y, z], i): Point => [LEDGE.x + (x - LEDGE.x) * 0.98, y - 6.2 - 0.5 * Math.sin(i * 1.9), z - 2.6]);
      shell.push(loft(brink, foot, 6, [0, 0.2, 0.9], () => 0.8, 0.46));
    }
    // Lidah di balik ketiga jahitan: ke luar dari bukaan, dan sedikit ke bawah lantai di seberangnya.
    for (const [k, way] of [[0, -1], [tube.rows.length - 1, 1]] as const) {
      const r = tube.rows[k], mid: Point = [r.x, r.y + 3, r.z];
      if (!r.sewn) continue;
      shell.push(flange(r.sewn.roof, (p) => {
        const l = Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) || 1;
        return [((p[0] - mid[0]) / l) * 0.5 - r.tx * way * 0.12, ((p[1] - mid[1]) / l) * 0.5, ((p[2] - mid[2]) / l) * 0.5 - r.tz * way * 0.12];
      }, day(r.s)));
      shell.push(flange(r.sewn.floor, () => [r.tx * way * 0.6, -0.35, r.tz * way * 0.6], day(r.s), 0.6));
    }
    add(`Karst Timur · ${title}, atap`, caveGeometry(shell));
  }

  for (const tube of [falls, climb]) add(CALCITE[tube === falls ? 'falls' : 'climb'], calcite(tube));

  const { walls, ground } = sinkholeGeometry(SKY, { grass: 0xa9a46f, rock: 0x9c8f7c, moss: 0x6d7a45 });
  const shaft = add('Sky Hole', walls, cliff(new THREE.MeshStandardMaterial({ map: detail, vertexColors: true, roughness: 1, side: THREE.DoubleSide }), 'mossy', { from: 0.14, to: 0.42 }));
  shaft.receiveShadow = shaft.castShadow = true;
  walkables.push(shaft);
  // Genangan di dasar lubang, dengan air dan riak yang sama seperti sungai di lembah.
  const flow = water.clone();
  flow.repeat.set(1, 1);
  const pond = new THREE.Mesh(riverGrid(30, 6, (i, j) => {
    const a = (i / 30) * 2 * Math.PI, r = j / 6, x = SKY.x - 1.5 + 3.5 * r * Math.sin(a), z = SKY.z + 4 + 3 * r * Math.cos(a), k = 1 - 0.35 * r;
    return [x, SKY.y - 0.2, z, x / 2.6, z / 2.6, 0.035 * k, 0.085 * k, 0.08 * k];
  }), new THREE.MeshStandardMaterial({ name: 'water', map: flow, vertexColors: true, roughness: 0.3, side: THREE.DoubleSide }));
  group.add(pond);
  let look: LookLink | undefined;
  const beam = sunbeam(SKY, () => look);
  group.add(beam.mesh);
  return {
    ground,
    tick(seconds: number) {
      beam.tick(seconds);
      flow.offset.set(0.02 * Math.sin(seconds * 0.3), -0.03 * seconds);
    },
    bindLook: (link: LookLink) => { look = link; },
  };
}
