// Uji: karakter menabrak tepi platform yang terlalu tinggi (> maxClimb) tidak boleh "naik lalu stuck".
//   npx esbuild scripts/test-ledge.ts --bundle --platform=node --outfile=scripts/.ledge.cjs && node scripts/.ledge.cjs
import { buildTerrain } from '../src/sim/world';
import { Locomotion, GAIT } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';

const DT = 1 / 120;
let fails = 0;
function push(map: 'arena' | 'town', name: string, x: number, z: number, vx: number, vz: number, secs: number, y = 0) {
  const T = buildTerrain(map);
  const L = new Locomotion(T);
  L.reset(x, z, Math.atan2(vx, vz), y);
  const R = new Rig(L);
  let maxG = 0;
  let maxFoot = 0;
  for (let t = 0; t < secs; t += DT) {
    L.setVelocity(vx, vz);
    L.step(DT);
    R.update(DT);
    maxG = Math.max(maxG, L.groundS.value);
    for (const leg of L.legs) maxFoot = Math.max(maxFoot, leg.mode === 'stance' ? leg.planted.y : 0);
  }
  // lalu coba jalan menjauh: harus bisa bebas
  const sx = L.x;
  const sz = L.z;
  for (let t = 0; t < 2; t += DT) {
    L.setVelocity(-vx, -vz);
    L.step(DT);
    R.update(DT);
  }
  const back = Math.hypot(L.x - sx, L.z - sz);
  const ok = maxG < y + GAIT.maxClimb + 0.05 && maxFoot < y + GAIT.maxClimb + 0.1 && back > 1.5;
  if (!ok) fails++;
  console.log(
    `${ok ? 'OK  ' : 'FAIL'} ${name.padEnd(34)} tumpuan maks ${maxG.toFixed(2)} m, kaki tapak maks ${maxFoot.toFixed(2)} m, mundur ${back.toFixed(2)} m`
  );
}

push('arena', 'tabrak dek 1.62 m (sisi utara)', 9.5, -9.0, 0, 2.0, 4);
push('arena', 'tabrak dek 1.62 m (sisi timur)', 13.0, -3.5, -2.0, 0, 4);
push('arena', 'lari tabrak dek 1.62 m', 9.5, -12.0, 0, 5.5, 4);
push('arena', 'serong ke sudut dek', 13.0, -9.0, -1.5, 1.5, 4);
push('arena', 'tabrak jembatan 0.72 m', -1.44, -12.0, 0, 2.0, 4);
push('town', 'sisi tangga saloon (lantai 1)', -11.0, 14.6, 0, 2.0, 4, 0.3);
push('town', 'tabrak teras tinggi? (kontrol 0.35 m)', -15, -44.5, 0, -2.0, 3);
// kontrol positif: naik yang sah tetap harus berhasil
function climb(map: 'arena' | 'town', name: string, x: number, z: number, h: number, tx: number, tz: number, speed: number, want: number, y = 0) {
  const T = buildTerrain(map);
  const L = new Locomotion(T);
  L.reset(x, z, h, y);
  const R = new Rig(L);
  L.moveTo(tx, tz, speed);
  for (let t = 0; t < 20 && L.cmd.mode === 'target'; t += DT) {
    L.step(DT);
    R.update(DT);
  }
  const ok = Math.abs(L.groundS.value - want) < 0.08 && Math.hypot(L.x - tx, L.z - tz) < 0.3;
  if (!ok) fails++;
  const miss = Math.hypot(L.x - tx, L.z - tz);
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name.padEnd(34)} tumpuan akhir ${L.groundS.value.toFixed(2)} m (target ${want}), meleset ${(miss * 100).toFixed(0)} cm`);
}
climb('arena', 'naik tangga berundak ke dek', 4.1, -4.8, Math.PI / 2, 9.6, -4.8, 1.9, 1.62);
climb('arena', 'sprint naik tangga ke dek', 3.0, -4.8, Math.PI / 2, 9.6, -4.8, 6.2, 1.62);
climb('arena', 'naik tanjakan halus', 1.0, -2.1, Math.PI / 2, 9.4, -2.1, 2.1, 1.62);
climb('arena', 'turun tanjakan dari dek', 9.4, -2.1, -Math.PI / 2, 0.6, -2.1, 3.3, 0);
climb('arena', 'naik jembatan tangga', -5.2, -9.2, Math.PI / 2, -1.44, -9.2, 2.3, 0.72);
console.log(fails === 0 ? 'SEMUA LULUS' : `${fails} GAGAL`);
