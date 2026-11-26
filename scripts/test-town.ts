// Uji fisika kota (headless): npx esbuild scripts/test-town.ts --bundle --platform=node --outfile=scripts/.out.cjs && node scripts/.out.cjs
import { buildTerrain } from '../src/sim/world';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';

const DT = 1 / 120;
const t0 = performance.now();
const T = buildTerrain('town');
console.log(`terrain: ${T.prims.length} lantai, ${T.solids.length} dinding padat, build ${(performance.now() - t0).toFixed(0)} ms`);

function run(name: string, x: number, z: number, vx: number, vz: number, secs: number) {
  const L = new Locomotion(T);
  L.reset(x, z, Math.atan2(vx, vz));
  const R = new Rig(L);
  L.setVelocity(vx, vz);
  let maxY = 0;
  let pen = 0;
  const tStart = performance.now();
  for (let t = 0; t < secs; t += DT) {
    L.step(DT);
    R.update(DT);
    maxY = Math.max(maxY, L.groundS.value);
    const c = T.collideCircle(L.x, L.z, 0.29);
    if (c.hit) pen = Math.max(pen, Math.hypot(c.x - L.x, c.z - L.z));
    if (!Number.isFinite(L.x + L.z + L.pelvisY)) throw new Error(name + ': NaN');
  }
  const ms = (performance.now() - tStart) / (secs / DT);
  console.log(
    `${name.padEnd(28)} akhir (${L.x.toFixed(2)}, ${L.z.toFixed(2)}) lantai max ${maxY.toFixed(2)} m, tembus dinding ${(pen * 100).toFixed(1)} cm, ${ms.toFixed(3)} ms/tick`
  );
  return L;
}

// 1) dari jalan ke utara: naik boardwalk (0.30) lalu mentok fasad bank di z = -8.35
run('jalan → boardwalk → bank', -11, -2, 0, -2.0, 5);
// 2) lari kencang ke fasad saloon (selatan)
run('sprint ke saloon', -12.5, 0, 0, 6.5, 3);
// 3) menyusuri boardwalk utara ke timur (melewati lampu/tiang/tong)
run('susur boardwalk utara (timur)', 7, -7.2, 3.0, 0, 16);
run('susur boardwalk utara (barat)', -7, -7.2, -3.0, 0, 16);
run('susur boardwalk selatan (timur)', 7, 7.2, 3.0, 0, 16);
run('susur boardwalk selatan (barat)', -7, 7.2, -3.0, 0, 16);
run('promenade timur-barat', 40, 28.2, -3.0, 0, 28);
// 4) jalan ke dermaga lalu terus sampai ujung
run('dermaga ke ujung', 12, 26, 0, 2.5, 14);
// 5) jalan ke danau di luar dermaga
run('promenade → danau', -20, 25, 0, 2.5, 5);
// 6) menabrak dinding miring (rumah Oak menghadap selatan), gerak diagonal
run('diagonal ke rumah', -40, -40, 0.8, -2.0, 6);
