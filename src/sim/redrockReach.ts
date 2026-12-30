import { smoothstep } from './mathx';
import { EAST, sectionAt, LAKE_Z } from './watershed';
import { lane } from './trails';
import type { ClearZone } from './kit';
import type { Terrain } from './terrain';

// Datum jalan tetap 0. Pangkal berada di jalan asli, melintasi lembah dari x102 ke x210.
export const REDROCK_V6 = {
  x: 156,
  z: 22.5,
  span: 108,
  width: 64,
  depth: 11.5,
  deck: 0.12,
  water: -14.278696777,
  pier: 36,
  panel: 3,
};
export const REACH = { x0: 88, x1: 216, z0: -146, z1: LAKE_Z };
const r = REDROCK_V6;
export const approaches = () => [
  lane(6, [64, r.z], [84, r.z], [96, r.z], [r.x - r.span / 2, r.z]),
  lane(6, [r.x + r.span / 2, r.z], [214, r.z], [222, r.z]),
];
export const inReach = (x: number, z: number) => x >= REACH.x0 && x <= REACH.x1 && z >= REACH.z0 && z <= REACH.z1;

// Profil memanjang dari hulu Redrock ke ambang Willow. Muka air selalu turun.
// Meander melebar selepas benteng, lalu menyempit saat memasuki mulut air terjun.
export function channelAt(z: number) {
  const a = sectionAt(EAST, z);
  const cut = smoothstep(REACH.z0, 10, z),
    fan = smoothstep(-90, 16, z);
  const lip = smoothstep(32, 58, z);
  const bend = Math.sin((z - r.z) * 0.061) * 5 + Math.sin((z - r.z) * 0.158) * 1.4;
  const center = (1 - fan) * a.x + fan * r.x + bend * smoothstep(-128, -80, z) * (1 - lip);
  const half = (1 - lip) * ((1 - fan) * a.w + fan * (r.width / 2 + 1.6 * Math.sin((z - r.z) * 0.16))) + lip * 7;
  const level = a.y * (1 - cut) + cut * (r.water + 0.0016 * (31.42 - z) - 0.62 * lip);
  const depth = smoothstep(REACH.z0, -74, z) * (2.4 + (r.depth - 2.4) * fan) * (1 - 0.91 * smoothstep(30, 55, z));
  return { center, half, level, depth };
}

export function reachHeight(x: number, z: number) {
  if (x <= REACH.x0 || x >= REACH.x1 || z < REACH.z0 || z > 58) return 0;
  const { center, half, level, depth } = channelAt(z);
  const dx = x - center,
    d = Math.abs(dx) - half;
  const ripple = Math.sin(0.34 * x + 0.19 * z) + 0.5 * Math.cos(0.66 * x - 0.37 * z) + 0.19 * Math.sin(1.7 * z + 0.78 * x);
  if (d <= 0) {
    const t = smoothstep(0, half * 0.66, -d);
    return Math.min(0, level - depth * t + 0.12 * depth * ripple * t * (1 - t));
  }
  const edge = dx < 0 ? center - REACH.x0 : REACH.x1 - center;
  const limit = z < -70 && dx > 0 ? 187 - center : edge - 2;
  const abutment = 1 - smoothstep(5, 18, Math.abs(z - r.z));
  const span = 17.5 + 0.85 * bendNoise(z, dx) + 2.4 * Math.sin(0.085 * z + Math.sign(dx));
  const width = Math.max(2, Math.min(limit - half, span * (1 - abutment) + abutment * (50 - half - Math.sign(dx) * (center - r.x))));
  const t = smoothstep(0, width, d);
  const shelf = 0.045 * Math.sin(t * 22 + z * 0.12) + 0.09 * ripple;
  // Menjelang air terjun bahu timurnya melandai. Tanah setinggi tebing di situ tinggal punggung setipis satu petak.
  const low = dx > 0 ? 0.74 * smoothstep(43, 56, z) * (1 - smoothstep(12, 26, d)) : 0;
  return Math.min(0, level * (1 - t * (1 - low)) * (1 + t * shelf));
}
/** Bibir tebing di potongan `z`: x tempat tanahnya mulai turun di sisi barat dan timur. */
export function rimAt(z: number): [west: number, east: number] {
  const { center } = channelAt(z), edge = (step: number) => {
    let x = center;
    while (x > REACH.x0 && x < REACH.x1 && reachHeight(x, z) < -0.05) x += step;
    return x;
  };
  return [edge(-0.5), edge(0.5)];
}
/** Seberapa jauh tepi pasir gurun mundur dari `x0` supaya mulai tepat sesudah bibir timur sungai, juga di sekitar benteng. */
export function sandEdge(z: number, x0: number) {
  if (z < REACH.z0 - 8 || z > 62) return 0;
  let far = 0;
  for (const d of [-9, -5, 0, 5, 9]) far += Math.max(0, rimAt(Math.min(57, Math.max(REACH.z0 + 8, z + d)))[1] - x0 - 6) / 5;
  return far * smoothstep(REACH.z0 - 8, REACH.z0 + 10, z);
}
/** Benda map lama yang berdiri di alur sungai baru tidak dibuat. Yang di atas bibirnya tetap: hutan, rel, dan benteng. */
export const bankClearance: ClearZone[] = Array.from({ length: Math.ceil((58 - REACH.z0) / 4) }, (_, i) => {
  const z = REACH.z0 + 4 * i + 2, at = [z - 2, z, z + 2].map(rimAt), west = Math.min(...at.map((r) => r[0])) - 1.2, east = Math.max(...at.map((r) => r[1])) + 1.2;
  return { x: (west + east) / 2, z, w: east - west, d: 4 };
}).concat({ x: r.x, z: r.z, w: r.span + 14, d: 16 });
function bendNoise(z: number, dx: number) {
  return Math.sin(0.44 * z + Math.sign(dx)) + 0.6 * Math.sin(0.78 * z);
}

export function connectReach(t: Terrain) {
  const original = t.basin!;
  t.basin = { ...original, z0: REACH.z0, height: (x, z) => (inReach(x, z) ? reachHeight(x, z) : original.height(x, z)) };
  for (let z = REACH.z0 + 0.25; z < LAKE_Z; z += 0.5) {
    const a = channelAt(z);
    t.addSolid(a.center, z, 2 * a.half, 0.505, 0, 0, undefined, a.level - a.depth - 0.25, a.level + 1);
  }
  t.addSlab(r.x, r.z, r.span, 8, r.deck, r.deck - 1.55, 0, 'deck');
  for (const side of [-1, 1]) {
    t.addSolid(r.x, r.z + side * 3.55, r.span, 0.5, 0, 0, undefined, r.deck - 0.5, r.deck + 1.2);
    t.addSolid(r.x + side * r.pier, r.z, 4.4, 11, 0, 0, undefined, r.water - r.depth - 1, r.deck - 1.5);
  }
}
