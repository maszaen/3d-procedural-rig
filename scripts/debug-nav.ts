// Cetak peta grid nav (ASCII) di sekitar satu area: npx esbuild scripts/debug-nav.ts --bundle --platform=node --outfile=scripts/.dbg.cjs && node scripts/.dbg.cjs x0 z0 x1 z1
import { buildTerrain, MAP_INFO } from '../src/sim/world';
import { NavGrid, NAV_R } from '../src/sim/nav';

const [x0, z0, x1, z1] = process.argv.slice(2).map(Number);
const T = buildTerrain('town');
const nav = new NavGrid(T, MAP_INFO.town.nav, NAV_R) as unknown as {
  blocked: Uint8Array;
  h: Float32Array;
  nx: number;
  x0: number;
  z0: number;
};
const C = 0.5;
for (let z = z0; z <= z1; z += C) {
  let row = `${z.toFixed(1).padStart(7)} `;
  for (let x = x0; x <= x1; x += C) {
    const i = Math.floor((x - nav.x0) / C);
    const j = Math.floor((z - nav.z0) / C);
    const k = j * nav.nx + i;
    row += nav.blocked[k] ? '#' : nav.h[k] > 0.2 ? '+' : nav.h[k] > 0.05 ? ':' : '.';
  }
  console.log(row);
}
console.log('legend: # blocked, + floor>0.2, : floor>0.05, . ground');
