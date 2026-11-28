/**
 * scripts/test-actions.ts — Verifikasi Headless Menyeluruh Siklus Gerak Prosedural & Ragdoll:
 *   1. Jatuh dari tepi blok tinggi (+1.62m) tidak lagi terhalang (blocked) → airborne → roll / heavy → grounded.
 *   2. Aturan #2: Lompat biasa (tinggi variabel pendek vs tinggi) = tidak ragdoll, transisi 0-pop.
 *   3. Aturan #3: Lompat + tersenggol objek / karakter lain di udara = tabrakan selalu menang → ragdoll!
 *   4. Aturan #4: Deteksi jarak jatuh aktual (puncak ke tanah), BUKAN tinggi tempat berdiri (lompat naik ke dek tinggi = landing ringan!).
 *   5. Aturan #1 & #5: Ambang impuls (senggolan ringan = stumble; tabrakan keras / ledakan = ragdoll).
 *   6. Stabilitas Ragdoll + Revive adaptif orientasi (prone / supine / side) → kembali jalan normal tanpa stuck / pop / tembus lantai.
 *   7. Determinisme Ragdoll Baker (`bakeRagdollClip` + `sampleBakedClip` O(1)) & validasi Film Stunt (`parseFilm`).
 */
import { buildTerrain } from '../src/sim/world';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { DIM } from '../src/sim/dims';
import { ActionMachine } from '../src/sim/actionMachine';
import { bakeRagdollClip, sampleBakedClip } from '../src/sim/ragdollBaker';
import { createWorldPose } from '../src/sim/worldPose';
import { FILMS } from '../src/studio/films';
import { parseFilm } from '../src/studio/scene';

const DT = 1 / 120;
let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, detail = '') {
  if (cond) {
    passed++;
    console.log(`OK   ${name.padEnd(54)} ${detail}`);
  } else {
    failed++;
    console.error(`FAIL ${name.padEnd(54)} ${detail}`);
  }
}

function makeRig(map: 'arena' | 'town' = 'arena', x = 0, z = 2, heading = 0, y = 0) {
  const T = buildTerrain(map);
  const L = new Locomotion(T);
  L.reset(x, z, heading, y);
  const R = new Rig(L);
  R.update(1, 0);
  const A = new ActionMachine(L, R);
  return { T, L, R, A };
}

/* ───────────── 1. Jatuh dari tepi dek +1.62m (tidak lagi blocked!) ───────────── */
{
  // Lari kencang keluar bibir timur dek +1.62m (x=11.08) → harus airborne lalu parkour roll!
  const { L, A } = makeRig('arena', 9.4, -3.5, Math.PI / 2, 1.62);
  let sawAir = false;
  let minAnkleY = Infinity;
  let hasNaN = false;
  for (let t = 0; t < 3.0; t += DT) {
    L.setVelocity(4.2, 0);
    A.step(DT);
    if (A.state === 'airborne') sawAir = true;
    minAnkleY = Math.min(minAnkleY, A.curWorldPose.ankle[0].y, A.curWorldPose.ankle[1].y);
    if (!Number.isFinite(A.curWorldPose.pelvis.x) || !Number.isFinite(A.curWorldPose.pelvis.y)) hasNaN = true;
  }
  check(
    '1a. Lari keluar tepi dek +1.62m → jatuh & Parkour Roll',
    sawAir && L.x > 12.0 && A.lastLanding === 'roll' && A.state === 'grounded' && !hasNaN && minAnkleY > 0.01,
    `x=${L.x.toFixed(2)}, fall=${A.actualFallDistance.toFixed(2)}m, land=${A.lastLanding}, minAnkleY=${minAnkleY.toFixed(3)}`
  );

  // Jalan pelan keluar bibir timur dek +1.62m → harus airborne lalu heavy landing!
  const slow = makeRig('arena', 10.5, -3.5, Math.PI / 2, 1.62);
  let sawAirSlow = false;
  for (let t = 0; t < 3.2; t += DT) {
    if (!sawAirSlow) slow.L.setVelocity(1.3, 0);
    else slow.L.stopCommand();
    slow.A.step(DT);
    if (slow.A.state === 'airborne') sawAirSlow = true;
  }
  check(
    '1b. Jalan pelan keluar tepi dek +1.62m → Heavy Landing',
    sawAirSlow && slow.A.lastLanding === 'heavy' && slow.A.state === 'grounded' && Math.abs(slow.A.actualFallDistance - 1.62) < 0.15,
    `fall=${slow.A.actualFallDistance.toFixed(2)}m, land=${slow.A.lastLanding}, state=${slow.A.state}`
  );
}

/* ───────────── 2. Aturan #2: Lompat biasa = tidak ragdoll + tinggi variabel ───────────── */
{
  const low = makeRig('arena', 0, 2, 0, 0);
  low.A.triggerJump({ power: 0.08 });
  let lowApex = 0;
  let lowRagdoll = false;
  for (let t = 0; t < 2.0; t += DT) {
    low.A.step(DT);
    lowApex = Math.max(lowApex, low.A.airY);
    if (low.A.state === 'ragdoll') lowRagdoll = true;
  }

  const high = makeRig('arena', 0, 2, 0, 0);
  high.A.triggerJump({ power: 1.0 });
  let highApex = 0;
  let highRagdoll = false;
  let maxPelvisStep = 0;
  let prevPy = high.A.curWorldPose.pelvis.y;
  for (let t = 0; t < 2.2; t += DT) {
    high.A.step(DT);
    highApex = Math.max(highApex, high.A.airY);
    if (high.A.state === 'ragdoll') highRagdoll = true;
    maxPelvisStep = Math.max(maxPelvisStep, Math.abs(high.A.curWorldPose.pelvis.y - prevPy));
    prevPy = high.A.curWorldPose.pelvis.y;
  }

  check(
    '2. Lompat manusia realistis (0.21m..0.48m, bukan moon-jump!) = 0 ragdoll & 0-pop',
    !lowRagdoll &&
      !highRagdoll &&
      lowApex > 0.18 &&
      lowApex < 0.30 &&
      highApex > lowApex + 0.18 &&
      highApex < 0.62 &&
      high.A.state === 'grounded' &&
      maxPelvisStep < 0.08,
    `lowApex=${lowApex.toFixed(2)}m, highApex=${highApex.toFixed(2)}m, maxStep=${(maxPelvisStep * 100).toFixed(1)}cm`
  );
}

/* ───────────── 3. Aturan #3: Lompat + tersenggol di udara = ragdoll! ───────────── */
{
  const { A } = makeRig('arena', 0, 2, 0, 0);
  A.triggerJump({ power: 0.9 });
  // Maju sampai melewati antisipasi (~0.18s = 22 tick) & berada di puncak melayang (~36 tick)
  for (let i = 0; i < 36; i++) A.step(DT);
  const wasAirborne = A.state === 'airborne';
  // Senggolan oleh karakter/objek lain di udara (DynamicCollider dekat panggul)
  A.step(DT, [{ x: A.curWorldPose.pelvis.x + 0.22, y: A.curWorldPose.pelvis.y, z: A.curWorldPose.pelvis.z, radius: 0.28, vx: -1.5, vz: 0 }]);
  check(
    '3. Lompat + tersenggol karakter lain di udara → Ragdoll',
    wasAirborne && A.state === 'ragdoll',
    `wasAir=${wasAirborne}, afterGraze=${A.state}`
  );
}

/* ───────────── 4. Aturan #4: Jarak jatuh aktual vs tinggi tempat berdiri ───────────── */
{
  // 4a. Lompat DARI tanah (y=0) MENDARAT di atas jembatan (+0.72m):
  // Walaupun puncak di y≈0.98m, jarak jatuh aktual ke jembatan cuma ~0.26m → HARUS light landing!
  const upJump = makeRig('arena', -1.44, -10.8, 0, 0);
  upJump.A.triggerJump({ height: 0.98, toX: -1.44, toZ: -9.2 });
  for (let t = 0; t < 2.0; t += DT) upJump.A.step(DT);
  check(
    '4a. Lompat naik ke platform +0.72m → jarak jatuh aktual pendek (light)',
    upJump.L.groundS.value > 0.68 && upJump.A.actualFallDistance < 0.45 && upJump.A.lastLanding === 'light',
    `groundY=${upJump.L.groundS.value.toFixed(2)}m, actualFall=${upJump.A.actualFallDistance.toFixed(2)}m, land=${upJump.A.lastLanding}`
  );

  // 4b. Jatuh aktual 4.2m (>= ragdollMinFall 3.2m) → Ragdoll!
  const dropHigh = makeRig('arena', 0, 2, 0, 0);
  dropHigh.A.airX = 0;
  dropHigh.A.airZ = 2;
  dropHigh.A.airY = 4.2;
  dropHigh.A.fallApexY = 4.2;
  dropHigh.A.state = 'airborne';
  let enteredRagdoll = false;
  for (let t = 0; t < 1.6; t += DT) {
    dropHigh.A.step(DT);
    if (dropHigh.A.state === 'ragdoll') enteredRagdoll = true;
  }
  check(
    '4b. Jatuh jauh 4.2m → aktifkan Ragdoll',
    enteredRagdoll && dropHigh.A.lastLanding === 'ragdoll' && Math.abs(dropHigh.A.actualFallDistance - 4.2) < 0.05,
    `actualFall=${dropHigh.A.actualFallDistance.toFixed(2)}m, land=${dropHigh.A.lastLanding}`
  );

  // 4c. Jatuh fatal 8.5m (>= fatalMinFall 7.5m) → Fatal Ragdoll (tidak auto-revive)!
  const dropFatal = makeRig('arena', 0, 2, 0, 0);
  dropFatal.A.airX = 0;
  dropFatal.A.airZ = 2;
  dropFatal.A.airY = 8.5;
  dropFatal.A.fallApexY = 8.5;
  dropFatal.A.state = 'airborne';
  for (let t = 0; t < 3.5; t += DT) dropFatal.A.step(DT);
  check(
    '4c. Jatuh 8.5m → Fatal Ragdoll (tetap tergeletak sampai revive manual)',
    dropFatal.A.lastLanding === 'fatal' && dropFatal.A.state === 'ragdoll' && dropFatal.A.fatal,
    `actualFall=${dropFatal.A.actualFallDistance.toFixed(2)}m, state=${dropFatal.A.state}, fatal=${dropFatal.A.fatal}`
  );
}

/* ───────────── 5. Aturan #1 & #5: Ambang Impuls (Stumble vs Ragdoll vs Explosion) ───────────── */
{
  const lightHit = makeRig('arena', 0, 2, 0, 0);
  lightHit.A.applyImpact({ vx: 2.6, vy: 0.2, vz: 0 });
  const isStumble = lightHit.A.state === 'stumble';
  for (let t = 0; t < 0.8; t += DT) lightHit.A.step(DT);
  check(
    '5a. Senggolan ringan (2.6 m/s) → Stumble lalu pulih berdiri',
    isStumble && lightHit.A.state === 'grounded',
    `initial=${isStumble ? 'stumble' : 'other'}, after=${lightHit.A.state}`
  );

  const hardHit = makeRig('arena', 0, 2, 0, 0);
  hardHit.A.applyImpact({ vx: 6.2, vy: 1.8, vz: 0 });
  check('5b. Tabrakan keras (6.2 m/s) → langsung Ragdoll', hardHit.A.state === 'ragdoll', `state=${hardHit.A.state}`);

  const blast = makeRig('arena', 0, 2, 0, 0);
  blast.A.applyExplosion(0, 0.2, 0.6, 6.5, 11.5);
  check('5c. Ledakan dekat → terlempar Ragdoll', blast.A.state === 'ragdoll', `state=${blast.A.state}`);
}

/* ───────────── 6. Siklus Utuh Ragdoll → Settle → Revive (Prone/Supine/Side) → Jalan ───────────── */
{
  const directions: Array<{ label: string; imp: [number, number, number] }> = [
    { label: 'dorong belakang → jatuh telentang', imp: [0, 0.25, -5.6] },
    { label: 'dorong depan → jatuh telungkup', imp: [0, 0.25, 5.6] },
    { label: 'dorong samping kanan → jatuh miring/telentang', imp: [5.6, 0.25, 0.4] },
  ];

  const seenOrientations = new Set<string>();
  for (const d of directions) {
    const { T, L, A } = makeRig('arena', 0, 2, 0, 0);
    A.applyImpact({ vx: d.imp[0], vy: d.imp[1], vz: d.imp[2], forceRagdoll: true });

    let sawSettle = false;
    let sawRevive = false;
    let maxBoneErr = 0;
    let maxReviveStep = 0;
    let minJointClearance = Infinity;
    let prevPelvis = A.curWorldPose.pelvis.clone();

    for (let t = 0; t < 6.5; t += DT) {
      const prevState = A.state;
      A.step(DT);
      if (A.ragdoll.settled) sawSettle = true;
      if (A.state === 'revive') {
        sawRevive = true;
        seenOrientations.add(A.restOrientation);
      }
      if (prevState === 'revive' || A.state === 'revive') {
        maxReviveStep = Math.max(maxReviveStep, A.curWorldPose.pelvis.distanceTo(prevPelvis));
      }
      prevPelvis.copy(A.curWorldPose.pelvis);

      const wp = A.curWorldPose;
      const gPel = T.heightAt(wp.pelvis.x, wp.pelvis.z, wp.groundY);
      const gHead = T.heightAt(wp.headC.x, wp.headC.z, wp.groundY);
      const gAnk0 = T.heightAt(wp.ankle[0].x, wp.ankle[0].z, wp.groundY);
      const gAnk1 = T.heightAt(wp.ankle[1].x, wp.ankle[1].z, wp.groundY);
      minJointClearance = Math.min(
        minJointClearance,
        wp.pelvis.y - gPel,
        wp.headC.y - gHead,
        wp.ankle[0].y - gAnk0,
        wp.ankle[1].y - gAnk1
      );

      // Cek konsistensi panjang tulang paha & betis
      const thighErr = Math.abs(wp.hip[0].distanceTo(wp.knee[0]) - DIM.thigh);
      const shinErr = Math.abs(wp.knee[0].distanceTo(wp.ankle[0]) - DIM.shin);
      maxBoneErr = Math.max(maxBoneErr, thighErr, shinErr);

      if (sawRevive && A.state === 'grounded') break;
    }

    // Setelah revive kembali ke grounded, suruh jalan 1.5 detik memastikan lanjut locomotion normal!
    const standX = L.x;
    const standZ = L.z;
    L.moveTo(standX + 3.0, standZ, 2.2);
    for (let t = 0; t < 1.5; t += DT) A.step(DT);
    const walkedDist = Math.hypot(L.x - standX, L.z - standZ);

    check(
      `6. Ragdoll→Revive→Walk (${d.label})`,
      sawSettle && sawRevive && A.state === 'grounded' && walkedDist > 1.2 && maxBoneErr < 0.008 && maxReviveStep < 0.14 && minJointClearance > -0.02,
      `orient=${A.restOrientation}, boneErr=${(maxBoneErr * 1000).toFixed(1)}mm, maxStep=${(maxReviveStep * 100).toFixed(1)}cm, minClear=${(minJointClearance * 100).toFixed(1)}cm, walked=${walkedDist.toFixed(2)}m`
    );
  }
}

/* ───────────── 7. Determinisme Ragdoll Baker & Film Studio Stunt Scene ───────────── */
{
  const T = buildTerrain('town');
  const clip1 = bakeRagdollClip({ terrain: T, startX: 45.2, startZ: -1.2, headingDeg: -90, impulse: [7.2, 2.8, -2.4], includeRevive: true, fps: 24 });
  const clip2 = bakeRagdollClip({ terrain: T, startX: 45.2, startZ: -1.2, headingDeg: -90, impulse: [7.2, 2.8, -2.4], includeRevive: true, fps: 24 });
  const identical = JSON.stringify(clip1) === JSON.stringify(clip2);

  const wp = createWorldPose();
  sampleBakedClip(clip1, clip1.durationFrames * 0.5, wp);
  const validMidSample = Number.isFinite(wp.pelvis.x) && Math.abs(wp.hip[0].distanceTo(wp.knee[0]) - DIM.thigh) < 0.005;

  const stuntFilm = FILMS.find((f) => f.id === 'stunt')!.build();
  const parsedFilm = parseFilm(stuntFilm);
  const hasJumpAndBaked =
    parsedFilm.keys.some((k) => k.kind === 'jump') &&
    parsedFilm.keys.some((k) => k.kind === 'ragdoll' && k.baked && k.baked.frames.length > 20);

  check(
    '7. Ragdoll Baker deterministik + O(1) Sampler + Film Scene valid',
    identical && validMidSample && hasJumpAndBaked && clip1.durationFrames > 30,
    `frames=${clip1.durationFrames}, orient=${clip1.restOrientation}, deterministic=${identical}`
  );
}

console.log(`\n========================================`);
console.log(`HASIL AKHIR: ${passed} LULUS, ${failed} GAGAL`);
console.log(`========================================`);
if (failed > 0) process.exit(1);
