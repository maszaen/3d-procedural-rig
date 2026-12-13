/**
 * labGround.ts — Tinggi tanah map `asset_lab`. Di dalam kavling: peta tinggi "permukaan menghadap atas terendah"
 * hasil precompute dari glb (bilinear, resolusi 0,5 m). Di luar kavling: tinggi tepi terdekat dilandaikan ke 0
 * dalam 60 m, supaya tepi kavling menyatu dengan tanah sekeliling.
 * Precompute ulang: node scratch tools/lab_heightfield.mjs <glb> src/sim/labData/vintage_house_ground.json 0.01 0.5
 */
import field from './labData/vintage_house_ground.json';

interface LabField {
  res: number;
  x0: number;
  z0: number;
  nx: number;
  nz: number;
  /** pergeseran model (meter) agar tapak di (0,0) dan dasar di y = 0 */
  offset: [number, number, number];
  size: [number, number, number];
  /** tinggi dalam cm */
  heights: number[];
}

export const LAB_FIELD = field as LabField;

const F = LAB_FIELD;
const X1 = F.x0 + (F.nx - 1) * F.res;
const Z1 = F.z0 + (F.nz - 1) * F.res;
const FAR_LEVEL = 0;
const BLEND = 60;

function cell(i: number, k: number): number {
  return F.heights[k * F.nx + i] / 100;
}

function sample(x: number, z: number): number {
  const fx = (x - F.x0) / F.res;
  const fz = (z - F.z0) / F.res;
  const i = Math.max(0, Math.min(F.nx - 2, Math.floor(fx)));
  const k = Math.max(0, Math.min(F.nz - 2, Math.floor(fz)));
  const u = Math.max(0, Math.min(1, fx - i));
  const v = Math.max(0, Math.min(1, fz - k));
  const a = cell(i, k) * (1 - u) + cell(i + 1, k) * u;
  const b = cell(i, k + 1) * (1 - u) + cell(i + 1, k + 1) * u;
  return a * (1 - v) + b * v;
}

export function labGround(x: number, z: number): number {
  const cx = Math.max(F.x0, Math.min(X1, x));
  const cz = Math.max(F.z0, Math.min(Z1, z));
  const edge = sample(cx, cz);
  const d = Math.hypot(x - cx, z - cz);
  if (d <= 0) return edge;
  const t = Math.min(1, d / BLEND);
  const s = t * t * (3 - 2 * t);
  return edge * (1 - s) + FAR_LEVEL * s;
}

/** true bila (x, z) di dalam tapak kavling model. */
export function insideLabLot(x: number, z: number): boolean {
  return x >= F.x0 && x <= X1 && z >= F.z0 && z <= Z1;
}
