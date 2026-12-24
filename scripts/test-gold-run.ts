/** The Last Bloom · Gold Run · uji waktu, kontak, dan kesinambungan (tanpa layar):
 *  npx esbuild scripts/test-gold-run.ts --bundle --platform=node --outfile=scripts/.gold.cjs && node scripts/.gold.cjs
 *  Perlu tiruan document seperti uji kuda lain bila dijalankan di Node; di browser: import('/scripts/test-gold-run.ts'). */
import * as T from 'three';
import { buildGoldRun } from '../projects/the_last_bloom/skrip/gold_run/scene';
import { evaluateActiveShot } from '../src/studio/cameraEval';
import { unpackRide } from '../projects/the_last_bloom/skrip/gold_run/ride';
import { STUNT, stuntPose } from '../projects/the_last_bloom/skrip/gold_run/stunt';
import { BACK, FPS, GRABS, LEAP, LID, PORTAL_S, SHOT, V, carS, goldCar, service } from '../projects/the_last_bloom/skrip/gold_run/marks';
import { CARS, DECK, carPose } from '../src/sim/train';
import { NORTH_BORE, VIADUCT, LINE_Z } from '../src/sim/railway';
import { DIM } from '../src/sim/dims';
import { createWorldPose } from '../src/sim/worldPose';
import { trainKeyedS } from '../src/studio/anim/animRig';
import rows from '../projects/the_last_bloom/skrip/gold_run/ride.json';

const lines: string[] = [];
let bad = 0;
const check = (ok: boolean, name: string, detail = '') => {
  if (!ok) bad++;
  lines.push(`${ok ? 'ok   ' : 'GAGAL'} ${name}${detail ? '  ' + detail : ''}`);
};
const project = buildGoldRun(), ride = unpackRide(rows as number[][]);
const { cuts, cameras } = project.cinematography;

// Kereta asli dikunci lewat data proyek, bukan kereta lain.
const keys = project.actorAnim!.tracks.__train.ch['train.s'];
check(keys.length === 2 && keys[0].f === 0 && keys[1].f === project.duration, 'kereta No. 27 dikunci sepanjang adegan');
let drift = 0;
for (let f = 0; f <= project.duration; f += 7) drift = Math.max(drift, Math.abs(trainKeyedS(keys, undefined, f)! - service(f / FPS).s));
check(drift < 1e-6, 'jam gerak dan jam kereta sama', drift.toExponential(1));

// Urutan kejadian di peta.
const engine = (t: number) => carPose(CARS[0], service(t).s);
check(engine(0).z > VIADUCT.start && engine(0).z < VIADUCT.end, 'adegan dibuka saat kereta di jembatan tinggi', `z ${engine(0).z.toFixed(0)}`);
check(ride[0].horse.groundY > 3 && Math.abs(ride[0].horse.x - 156) < 1, 'Caleb menunggu di jembatan Redrock');
const front = PORTAL_S - carS(BACK) - 6;
check(front > 0 && front < 22, 'lompat balik tepat sebelum gerbongnya masuk terowongan', `${front.toFixed(1)} m, ${(front / V).toFixed(2)} dtk`);
const stop = ride[ride.length - 1].horse;
check(stop.x < NORTH_BORE.start - 2 && stop.x > NORTH_BORE.start - 8 && Math.abs(stop.z - LINE_Z) < 4, 'Ranger berhenti di mulut terowongan', `${(NORTH_BORE.start - stop.x).toFixed(1)} m dari portal`);

// Pose aksi: panjang tulang, kecepatan wajar, sambungan dengan pose pelana.
const local = (p: T.Vector3, t: number) => {
  const c = goldCar(t), dx = p.x - c.x, dz = p.z - c.z, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  return new T.Vector3(dx * cs - dz * sn, p.y, dx * sn + dz * cs);
};
let bone = 0, fast = 0, fastAt = 0;
const a = createWorldPose(), b = createWorldPose();
const f0 = Math.ceil(STUNT.from * FPS), f1 = Math.floor(STUNT.to * FPS);
for (let f = f0; f <= f1; f++) {
  stuntPose(f / FPS, a);
  for (let i = 0; i < 2; i++) {
    bone = Math.max(bone, Math.abs(a.knee[i].distanceTo(a.ankle[i]) - DIM.shin), Math.abs(a.elbow[i].distanceTo(a.hand[i]) - DIM.foreArm));
  }
  if (f > f0) {
    const v = local(a.pelvis, f / FPS).distanceTo(local(b.pelvis, (f - 1) / FPS)) * FPS;
    if (v > fast) [fast, fastAt] = [v, f / FPS];
  }
  stuntPose(f / FPS, b);
}
check(bone < 0.012, 'panjang tulang tetap', `${(bone * 1000).toFixed(1)} mm`);
check(fast < 6.5, 'badan tidak pernah melompat antarbingkai', `${fast.toFixed(1)} m/s di ${fastAt.toFixed(2)}`);
for (const [t, name] of [[STUNT.from, 'awal'], [STUNT.to, 'akhir']] as const) {
  const d = stuntPose(t).pelvis.distanceTo(ride[Math.round(t * FPS)].rider.pelvis);
  check(d < 0.12, `pose ${name} aksi menyambung dengan pose pelana`, `${(d * 100).toFixed(1)} cm`);
}

// Kaki diam di dek saat berlutut mengambil emas, dan tidak menembus dek.
let slip = 0, low = 9;
const at0 = local(stuntPose(SHOT).ankle[1], SHOT);
for (let t = SHOT; t < GRABS[2].stow; t += 1 / FPS) slip = Math.max(slip, local(stuntPose(t).ankle[1], t).distanceTo(at0));
for (let t = LEAP + 0.95; t < BACK - 0.5; t += 1 / FPS) for (const p of stuntPose(t).ankle) low = Math.min(low, p.y - DECK);
check(slip < 0.02, 'kaki tumpuan tidak bergeser di dek', `${(slip * 1000).toFixed(0)} mm`);
check(low > DIM.ankleH - 0.02, 'kaki tidak menembus dek', `${(low * 1000).toFixed(0)} mm`);
check(LEAP < SHOT && SHOT < LID && LID < GRABS[0].take && GRABS[2].stow < BACK, 'tembak, buka, ambil, lalu pergi');

// Kamera: menutup seluruh adegan, nilainya sah, tidak meloncat di dalam satu shot.
check(cuts[0].frame === 0 && cuts.every((c, i) => !i || c.frame > cuts[i - 1].frame), 'potongan kamera berurutan', `${cuts.length} shot`);
let jump = 0, jumpAt = 0, prev = evaluateActiveShot(project.cinematography, 0);
for (let f = 1; f < project.duration; f++) {
  const s = evaluateActiveShot(project.cinematography, f);
  if (![...s.eye, ...s.target].every(Number.isFinite)) check(false, 'kamera tidak sah', String(f));
  if (!cuts.some((c) => c.frame === f)) {
    const d = Math.hypot(...s.eye.map((v, k) => v - prev.eye[k]));
    if (d > jump) [jump, jumpAt] = [d, f];
  }
  prev = s;
}
check(jump < 1.6, 'kamera tidak meloncat di dalam shot', `${jump.toFixed(2)} m di bingkai ${jumpAt}`);
check(cameras.length === cuts.length, 'tiap shot punya kamera sendiri');
check(project.aiStage.music?.[0]?.direct === true && project.aiStage.music[0].f1 === project.duration, 'mix suara menutup seluruh adegan');

export const result = lines.join('\n');
console.log(result);
if (bad && typeof process !== 'undefined' && process.exitCode === undefined) process.exitCode = 1;
