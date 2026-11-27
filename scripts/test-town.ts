// Uji fisika + pencarian jalan kota (headless):
//   npx esbuild scripts/test-town.ts --bundle --platform=node --outfile=scripts/.out.cjs && node scripts/.out.cjs
import { buildTerrain, MAP_INFO } from '../src/sim/world';
import { Locomotion, BODY_R } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { NavGrid, NAV_R } from '../src/sim/nav';

const DT = 1 / 120;
let t0 = performance.now();
const T = buildTerrain('town');
const tTerrain = performance.now() - t0;
t0 = performance.now();
const nav = new NavGrid(T, MAP_INFO.town.nav, NAV_R);
const tNav = performance.now() - t0;
console.log(
  `terrain: ${T.prims.length} lantai, ${T.solids.length} dinding padat, ${T.rooms.length} ruangan (${T.rooms.map((r) => r.id).join(', ')})`
);
console.log(`build terrain ${tTerrain.toFixed(0)} ms, nav grid ${nav.nx}×${nav.nz} ${tNav.toFixed(0)} ms`);

let fails = 0;
function route(name: string, sx: number, sz: number, tx: number, tz: number, speed = 2.4, maxSecs = 90, wantRoom?: string) {
  const L = new Locomotion(T);
  L.nav = nav;
  L.reset(sx, sz, 0);
  const R = new Rig(L);
  const tp = performance.now();
  L.moveTo(tx, tz, speed);
  const tPath = performance.now() - tp;
  const nWp = L.path ? L.path.length : 1;
  let pen = 0;
  let t = 0;
  for (; t < maxSecs && L.cmd.mode === 'target'; t += DT) {
    L.step(DT);
    R.update(DT);
    const c = T.collideCircle(L.x, L.z, BODY_R - 0.01);
    if (c.hit) pen = Math.max(pen, Math.hypot(c.x - L.x, c.z - L.z));
    if (!Number.isFinite(L.x + L.z + L.pelvisY)) throw new Error(name + ': NaN');
  }
  const miss = Math.hypot(L.x - tx, L.z - tz);
  const room = T.roomAt(L.x, L.z);
  const ok = miss < 0.5 && pen < 0.02 && (wantRoom === undefined || room === wantRoom);
  if (!ok) fails++;
  console.log(
    `${ok ? 'OK  ' : 'FAIL'} ${name.padEnd(30)} ${t.toFixed(1).padStart(5)} s, meleset ${(miss * 100).toFixed(0).padStart(3)} cm, ` +
      `${String(nWp).padStart(2)} titik belok (A* ${tPath.toFixed(1)} ms), tembus ${(pen * 100).toFixed(1)} cm, ruangan: ${room ?? '-'}`
  );
}

// Main Street → masuk tiap interior (titik tujuan di dalam ruangan)
route('jalan → dalam saloon', 0, 0, -10.9, 11.8, 2.4, 60, 'saloon');
route('jalan → sel penjara sheriff', 0, 0, 36.7, -16.4, 2.4, 60, 'sheriff');
route('jalan → dalam general store', 0, 0, -19.6, -14.0, 2.4, 60, 'store');
route('jalan → dapur rumah keluarga', 0, 0, -15.3, -55.0, 2.4, 90, 'house');
route('jalan → kamar tidur', 0, 0, -12.6, -55.6, 2.4, 90, 'house');
route('jalan → ruang kelas', 0, 0, -61.0, -40.4, 2.4, 90, 'school');
route('jalan → pos pemadam', 0, 0, -16.5, -26.0, 2.4, 60, 'firehouse');
route('jalan → gazebo', 0, 0, -7.4, -33.4, 2.0, 60, 'gazebo');
// lintas distrik
route('saloon → peron stasiun', -10.9, 11.8, 82.0, 8.0, 5.0, 90);
route('kota → peternakan (jembatan)', 0, 0, -110, 2.0, 5.0, 90);
route('kota → dalam gua', 0, 0, -56.5, -136.5, 5.0, 120, 'cave');
route('kota → ujung tambang', 0, 0, 45, -152, 5.0, 120, 'mine');
route('gereja → dermaga', 0, -80, 12, 50, 5.0, 120);
// lari kencang lewat jalur berbelok
route('sprint: store → sheriff', -19.6, -14.0, 36.7, -16.4, 6.5, 60, 'sheriff');
console.log(fails === 0 ? 'SEMUA LULUS' : `${fails} GAGAL`);
