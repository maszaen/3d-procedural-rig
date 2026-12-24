/** Pegunungan berlapis. Sumbu u sepanjang punggung gunung, v melintang.
 * Mesh dan elevasi tanah memakai fungsi yang sama. Alur mata air terhubung ke punggung utara.
 */
import * as THREE from 'three';
import { TRACK_X, BORE, GRANITE_Z, LINE_Z, foothillZ } from './railway';
import { cliff } from '../assets/cliff';
import type { Kit, Peak } from './kit';
import { EAST, WEST, SOURCE_RUN } from './watershed';

interface Range {
  x0: number; x1: number; z0: number; z1: number;
  axis: 'north' | 'west' | 'south';
  scale: number;
  seed: number;
  tunnel?: boolean;
  yard?: boolean;
}
const ranges: Range[] = [
  { x0: -660, x1: 1140, z0: -588, z1: -279, axis: 'north', scale: 153, seed: 5 },
  { x0: -600, x1: 1140, z0: -457, z1: -276, axis: 'north', scale: 82, seed: 1 },
  { x0: -665, x1: -339, z0: -490, z1: 575, axis: 'west', scale: 146, seed: 9 },
  { x0: -537, x1: -328, z0: -406, z1: 497, axis: 'west', scale: 71, seed: 12 },
  { x0: TRACK_X - 828, x1: TRACK_X + 552, z0: BORE.start, z1: BORE.end, axis: 'south', scale: 206, seed: 15, tunnel: true },
  { x0: -780, x1: -392, z0: 363, z1: 1430, axis: 'west', scale: 148, seed: 7, yard: true },
  { x0: -714, x1: 669, z0: 1112, z1: 1479, axis: 'south', scale: 172, seed: 6 },
  { x0: 182, x1: 516, z0: 534, z1: 1390, axis: 'west', scale: 131, seed: 3 },
];
const clamp = (t: number) => Math.min(1, Math.max(0, t));
function height(r: Range, x: number, z: number) {
  const west = r.axis === 'west';
  const u = west ? z : x;
  // Lereng barat mengikuti kampung di atas lembah. Di utara, pertahankan
  // punggung jauh dan geser kaki gunung mengikuti jalur balik dari pelabuhan.
  const edgeX = r.yard ? r.x1 - 87 * Math.exp(-(((z - GRANITE_Z - 103) / 166) ** 2)) : r.x1;
  const retreat = r.axis === 'north' ? LINE_Z - foothillZ(x) : 0;
  const depth = r.z1 - r.z0 - retreat;
  if (depth <= 0) return 0;
  const v = west ? (edgeX - x) / (edgeX - r.x0)
    : r.axis === 'north' ? (r.z1 - retreat - z) / depth : (z - r.z0) / depth;
  const end = west ? Math.min(z - r.z0, r.z1 - z) : Math.min(x - r.x0, r.x1 - x);
  const a = u + r.seed * 112;
  const fold = v - 0.49 - 0.09 * Math.sin(a / 53) - 0.029 * Math.cos(a / 23);
  const ridge = clamp(1 - 2.3 * Math.abs(fold));
  const spine = a + 31 * Math.abs(fold) + 4 * Math.sin(a / 18 + v * 10);
  const peaks = 0.94 - 0.32 * Math.abs(Math.sin(spine / 57)) + 0.11 * Math.sin(spine / 19)
    - 0.085 * Math.abs(Math.sin(spine / 7)) + 0.032 * Math.sin(spine / 3.5);
  const rim = clamp(Math.min(v * 12, (1 - v) * 12, end / 95));
  // Lembah oasis tetap terbuka ke jalur selatan.
  const valley = r.axis === 'north' ? clamp((Math.hypot(x - 604, z + 398) - 49) / 80) : 1;
  // Kaki gunung berhenti sebelum bibir air, lintasan dan dataran tambang.
  let spring = 1;
  if (r.axis === 'north') {
    for (const river of [WEST, EAST]) {
      const dist = Math.hypot(x - river.fallX, Math.max(0, river.lip - SOURCE_RUN - z));
      spring *= clamp((dist - 29) / 22);
    }
  }
  const y = clamp(depth / 110) * spring * r.scale * rim * valley * ridge ** 1.25 * peaks;
  // Pada kedua portal, muka batu berbentuk trapesium setinggi 12 m.
  return r.tunnel ? Math.max(y, 12 * clamp((24 - Math.abs(x - TRACK_X)) / 12)) : y;
}

export function buildRanges(kit: Kit) {
  for (const r of ranges) kit.terrain.addField(r.x0, r.z0, r.x1, r.z1, (x, z, refY) => r.tunnel && refY < 9 && Math.abs(x - TRACK_X) < 5 ? 0 : height(r, x, z));
}

export function addRanges(group: THREE.Group, walkables: THREE.Object3D[]) {
  const mat = cliff(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'mossy', { from: 0.12, to: 0.4, bump: 1.25, snow: true });
  const foothill = new THREE.Color(0x636749);
  const shale = new THREE.Color(0x695957);
  const granite = new THREE.Color(0x827b78);
  const snow = new THREE.Color(0xe8edf1);
  const color = new THREE.Color();
  for (const r of ranges) {
    const w = r.x1 - r.x0, d = r.z1 - r.z0;
    const geo = new THREE.PlaneGeometry(w, d, Math.ceil(w / 6), Math.ceil(d / 6));
    geo.rotateX(-Math.PI / 2);
    geo.translate((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2);
    const pos = geo.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), y = height(r, x, z);
      pos.setY(i, y - (y === 0 ? 0.34 : 0.04));
      const line = y + Math.sin(x / 7 + z / 5) * 5 + Math.sin(z * 0.84) * 2;
      color.copy(foothill).lerp(shale, clamp((line - 9) / 22))
        .lerp(granite, clamp((line - 42) / 33)).lerp(snow, clamp((line - 82) / 11));
      color.multiplyScalar(0.93 + 0.07 * Math.cos(y * 0.81 + x * 0.027));
      color.toArray(col, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'Frontier range ' + r.seed;
    group.add(mesh);
    walkables.push(mesh);
  }
}

/**
 * Gunung di cakrawala (`kit.peak`): kerucut yang digabung jadi pegunungan bergigir. Letak dan tinggi puncaknya tetap.
 * Tidak bisa didatangi, jadi hanya gambar.
 */
export function addPeaks(group: THREE.Group, peaks: Peak[]) {
  const groups: Peak[][] = [];
  // Yang tapaknya bersentuhan jadi satu pegunungan.
  for (const p of peaks) {
    const near = groups.filter((g) => g.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < p.r + q.r));
    const joined = [p, ...near.flat()];
    for (const g of near) groups.splice(groups.indexOf(g), 1);
    groups.push(joined);
  }
  const mat = cliff(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'mossy', { from: 0.1, to: 0.35, bump: 1.5, snow: true });
  const low = new THREE.Color(0x6d7159), rock = new THREE.Color(0x847f7d), snow = new THREE.Color(0xe8edf1), color = new THREE.Color();
  for (const g of groups) {
    const x0 = Math.min(...g.map((p) => p.x - p.r * 1.25)), x1 = Math.max(...g.map((p) => p.x + p.r * 1.25)), z0 = Math.min(...g.map((p) => p.z - p.r * 1.25)), z1 = Math.max(...g.map((p) => p.z + p.r * 1.25)), w = x1 - x0, d = z1 - z0;
    const geo = new THREE.PlaneGeometry(w, d, Math.ceil(w / 7), Math.ceil(d / 7));
    geo.rotateX(-Math.PI / 2);
    geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const pos = geo.getAttribute('position'), col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      let y = 0;
      for (const p of g) {
        // Gigir menyebar dari puncak, lerengnya cekung seperti gunung sungguhan.
        const dx = x - p.x, dz = z - p.z, a = Math.atan2(dz, dx), far = Math.hypot(dx, dz) / p.r, seed = p.x * 0.7 + p.z * 0.3;
        const spurs = 0.13 * Math.abs(Math.sin(a * 2.5 + seed)) + 0.08 * Math.abs(Math.sin(a * 5.5 - seed + far * 3)), t = clamp(1.16 - far * (1 + spurs * 1.6) + 0.05 * Math.sin(far * 17 + a * 4 + seed));
        y = Math.max(y, p.h * (t < 1 ? t ** 1.42 : 1 + 0.12 * (t - 1)) * (1 + 0.035 * Math.sin(x / 9 + seed) * Math.cos(z / 7)));
      }
      pos.setY(i, y - 1);
      const line = y + 6 * Math.sin(x / 13 + z / 9) + 4 * Math.sin(z / 5);
      color.copy(low).lerp(rock, clamp((line - 8) / 26)).lerp(snow, clamp((line - 74) / 14)).toArray(col, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'Horizon peaks';
    group.add(mesh);
  }
}
