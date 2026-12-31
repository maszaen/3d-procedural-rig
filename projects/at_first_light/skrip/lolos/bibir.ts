/**
 * Lolos · bibir air terjun: batu di tengah arusnya, buih dan kabutnya, air yang tenang di balik batu, dan lantainya untuk badan Jack.
 * Ruang set, sama dengan jembatannya.
 */
import type * as T from 'three';
import { fallsMist, Rapids } from 'rigmo/assets/rapids';
import { Rocks, type Rock } from 'rigmo/assets/rocks';
import { riverLevel, riverSpeed } from 'rigmo/sim/riverDepths';
import { bed, LIP, ORIGIN, stage, v } from './panggung';

interface Stone { x: number; z: number; y: number; s: readonly [number, number, number]; yaw: number; r: number; form: Rock['form']; /** badan padatnya kalau bentuknya jauh dari ukurannya: pusat x, z, dan setengah ukurannya */ hard?: readonly [number, number, number, number, number] }
/** Batu di arusnya: pusat, dan setengah ukurannya. */
export const STONES: readonly Stone[] = [
  { x: 10.2, z: 27.95, y: -15.3, s: [1.25, 1.05, 1.15], yaw: 1.57, r: 0.95, form: 'block2' },
  { x: 12.4, z: 28.3, y: -15.3, s: [1.02, 0.86, 0.94], yaw: 2.1, r: 0.95, form: 'boulder1' },
  { x: 14.15, z: 28.85, y: -15.15, s: [0.86, 0.6, 0.8], yaw: 1.2, r: 0.78, form: 'block2' },
  { x: 8.68, z: 28.3, y: -15.4, s: [0.52, 0.72, 0.5], yaw: 0.8, r: 0.44, form: 'cobble2' },
  { x: 5.1, z: 30.42, y: -15.6, s: [0.86, 1.02, 0.7], yaw: 0.9, r: 0.62, form: 'boulder2', hard: [4.98, 30.46, 0.46, 0.86, 0.58] },
  { x: 3.0, z: 29.4, y: -15.75, s: [0.7, 0.82, 0.6], yaw: 2.6, r: 0.5, form: 'cobble2' },
  { x: 13.3, z: 30.75, y: -15.25, s: [0.5, 0.42, 0.55], yaw: 0.3, r: 0.4, form: 'cobble1' },
];
/** Batu terakhir sebelum bibirnya: bahu basahnya yang sempat disambar tangannya. */
export const LAST = v(5.31, -14.87, 30.5);
const [OX, OY, OZ] = ORIGIN;
stage.add((set) => {
  const rocks = new Rocks(STONES.map((q): Rock => ({ x: q.x + OX, y: q.y + OY, z: q.z + OZ, sx: q.s[0], sy: q.s[1], sz: q.s[2], yaw: q.yaw, mat: 'wet', skin: 'mossy', form: q.form })), { wet: 0x6d6a63 });
  const water = new Rapids({ level: riverLevel, speed: riverSpeed, x: [-2.6 + OX, 14.4 + OX], from: 17 + OZ, lip: LIP + OZ, rocks: STONES.map((q) => ({ x: q.x + OX, z: q.z + OZ, r: q.r })) });
  const mist = fallsMist(0, stage.show.length + 48, { x: [-1 + OX, 14 + OX], y: -17.2, z: LIP + 1.4 + OZ, rate: 6, big: 2.6, alpha: 0.17, rise: 0.62 });
  set.add(rocks, water.group, mist.mesh);
  return (t) => { water.update(t); mist.update(t); };
});

/** Seberapa jalan arusnya di titik ini, 0..1: di balik tiap batu airnya tenang. */
export function openAt(x: number, z: number) {
  let calm = 1;
  for (const q of STONES) { const dz = z - q.z, dx = (x - q.x) / (q.r * 1.12); if (dz > -q.r * 0.4 && Math.abs(dx) < 1) calm = Math.min(calm, 1 - 0.94 * (1 - dx * dx) * Math.exp(-Math.max(0, dz - q.r) / (3 * q.r))); }
  return calm;
}
/** Lantai dan batunya untuk bola berjari-jari `r`. Lewat bibirnya tidak ada lantai lagi, tinggal muka tebingnya. */
export function ground(p: T.Vector3, r: number): T.Vector3 | null {
  const out = v(0, 0, 0), edge = LIP + 0.12, low = bed(p.x, Math.min(p.z, LIP - 0.05)) + r - p.y;
  if (low > 0 && p.z < edge + r) { const back = edge + r - p.z; if (back < low && p.z > LIP - 0.5) out.z += back; else out.y += low; }
  for (const q of STONES) { const [cx, cz, a, b, c] = q.hard ?? [q.x, q.z, q.s[0] * 0.93, q.s[1] * 0.93, q.s[2] * 0.93], dx = (p.x + out.x - cx) / (a + r), dy = (p.y + out.y - q.y) / (b + r), dz = (p.z + out.z - cz) / (c + r), d = Math.hypot(dx, dy, dz); if (d < 1 && d > 1e-3) { const k = (1 - d) / d; out.x += dx * k * (a + r); out.y += dy * k * (b + r); out.z += dz * k * (c + r); } }
  return out.lengthSq() > 0 ? out : null;
}

