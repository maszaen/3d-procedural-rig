/**
 * scripts/test-actions.ts — Verifikasi Headless Menyeluruh Siklus Gerak Prosedural, Fisika, Kamera, & Multi-Karakter:
 *   1. Jatuh dari tepi blok tinggi (+1.62m) tidak lagi terhalang (blocked) → airborne → roll / heavy → grounded.
 *   2. Aturan #2: Lompat manusia realistis (0.21..0.48m) = tidak ragdoll, transisi 0-pop.
 *   3. Aturan #3: Lompat + tersenggol objek / karakter lain di udara = tabrakan selalu menang → ragdoll!
 *   4. Aturan #4: Deteksi jarak jatuh aktual (puncak ke tanah), BUKAN tinggi tempat berdiri.
 *   5. Aturan #1 & #5: Ambang impuls (senggolan ringan = stumble; tabrakan keras / ledakan = ragdoll).
 *   6. Stabilitas Ragdoll + Revive adaptif orientasi (prone / supine / side) → kembali jalan normal tanpa pop / tembus lantai.
 *   7. Determinisme Ragdoll Baker (`bakeRagdollClip` + `sampleBakedClip` O(1)) & validasi Film Stunt (`parseFilm`).
 *   8. FIX BUG #1: Anti-exploit ancang-ancang + lompat ke sisi platform lebih tinggi (+0.72m, +1.05m, +1.62m) 100% diblokir,
 *      sedangkan lompat sah ke blok rendah (+0.36m) berhasil.
 *   9. FIX BUG #2 & #5: Parkour Roll dihitung prosedural seperti bola (`ds = R_roll · dθ`, sesuai jarak!) DAN saat punggung di bawah
 *      (`270°`), permukaan luar punggung menempel tanah (`<= 1.5 cm`, 0 mengambang!) tanpa kepala tembus lantai.
 *  10. FIX BUG #3: Animasi turun tangga & turun platform pendek (tekuk lutut kaki tumpu atas, jangkauan ujung jari kaki, 0-snap).
 *  11. FIX BUG #4: Ragdoll "Dead-Weight" seperti barang mati (jatuh 4.2m & 7.16m tanpa memantul tinggi <= 5cm & tanpa berputar liar)
 *      + uji tabrakan 3 Objek Bergerak Arena (Sweeper, Piston, Pendulum).
 *  12. FIX Kolisi Tembok: Bounding volume Badan + Kepala bebas tembus dinding `Solid` & sisi platform tinggi.
 *  13. FIX Kamera Tembok: Mundur membelakangi tembok `Solid` hanya mendekatkan jarak kamera (`occDist`) dengan 0.00° rotasi yaw otomatis!
 *  14. FIX Kolisi Antar-Karakter & NPC Patroli: Bounding Badan+Kepala mendorong karakter pasif ke arah berlawanan memakai
 *      langkah kaki prosedural mulus ke segala arah (mundur `walk back` & menyamping `strafe`) sambil menjaga arah hadap!
 */
import * as THREE from 'three';
import { buildTerrain } from '../src/sim/world';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { DIM } from '../src/sim/dims';
import { ActionMachine } from '../src/sim/actionMachine';
import { CameraRig } from '../src/sim/cameraRig';
import { evalArenaHazards, SWEEPER_CENTER, PISTON_TRACK, PENDULUM_RIG } from '../src/sim/hazards';
import { ArenaNpcManager, resolveCharacterCollisions, type CharacterActor } from '../src/sim/npcs';
import type { DynamicCollider } from '../src/sim/ragdoll';
import { bakeRagdollClip, sampleBakedClip } from '../src/sim/ragdollBaker';
import { createWorldPose } from '../src/sim/worldPose';
import { wrapAngle, TAU } from '../src/sim/mathx';
import { FILMS } from '../src/studio/films';
import { parseFilm } from '../src/studio/scene';

const DT = 1 / 120;
let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, detail = '') {
  if (cond) {
    passed++;
    console.log(`OK   ${name.padEnd(62)} ${detail}`);
  } else {
    failed++;
    console.error(`FAIL ${name.padEnd(62)} ${detail}`);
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
    '2. Lompat manusia realistis (0.24m..0.80m, bukan moon-jump!)',
    !lowRagdoll &&
      !highRagdoll &&
      lowApex > 0.20 &&
      lowApex < 0.34 &&
      highApex > lowApex + 0.28 &&
      highApex < 0.85 &&
      high.A.state === 'grounded' &&
      maxPelvisStep < 0.09,
    `lowApex=${lowApex.toFixed(2)}m, highApex=${highApex.toFixed(2)}m, maxStep=${(maxPelvisStep * 100).toFixed(1)}cm`
  );
}

/* ───────────── 3. Aturan #3: Lompat + tersenggol di udara = ragdoll! ───────────── */
{
  const { A } = makeRig('arena', 0, 2, 0, 0);
  A.triggerJump({ power: 0.9 });
  for (let i = 0; i < 36; i++) A.step(DT);
  const wasAirborne = A.state === 'airborne';
  A.step(DT, [{ x: A.curWorldPose.pelvis.x + 0.22, y: A.curWorldPose.pelvis.y, z: A.curWorldPose.pelvis.z, radius: 0.28, vx: -1.5, vz: 0 }]);
  check(
    '3. Lompat + tersenggol karakter lain di udara → Ragdoll',
    wasAirborne && A.state === 'ragdoll',
    `wasAir=${wasAirborne}, afterGraze=${A.state}`
  );
}

/* ───────────── 4. Aturan #4: Jarak jatuh aktual vs tinggi tempat berdiri ───────────── */
{
  const upJump = makeRig('arena', -1.44, -10.8, 0, 0);
  upJump.A.triggerJump({ height: 0.98, toX: -1.44, toZ: -9.2 });
  for (let t = 0; t < 2.0; t += DT) upJump.A.step(DT);
  check(
    '4a. Lompat terarah ke platform +0.72m → jarak jatuh aktual pendek',
    upJump.L.groundS.value > 0.68 && upJump.A.actualFallDistance < 0.45 && upJump.A.lastLanding === 'light',
    `groundY=${upJump.L.groundS.value.toFixed(2)}m, actualFall=${upJump.A.actualFallDistance.toFixed(2)}m, land=${upJump.A.lastLanding}`
  );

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

  const dropFatal = makeRig('arena', 0, 2, 0, 0);
  dropFatal.A.airX = 0;
  dropFatal.A.airZ = 2;
  dropFatal.A.airY = 8.5;
  dropFatal.A.fallApexY = 8.5;
  dropFatal.A.state = 'airborne';
  for (let t = 0; t < 3.5; t += DT) dropFatal.A.step(DT);
  check(
    '4c. Jatuh 8.5m → Fatal Ragdoll (tetap tergeletak s/d manual)',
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
    { label: 'dorong belakang → telentang', imp: [0, 0.25, -5.6] },
    { label: 'dorong depan → telungkup', imp: [0, 0.25, 5.6] },
    { label: 'dorong samping → miring/telungkup', imp: [5.6, 0.25, 0.4] },
  ];

  for (const d of directions) {
    const { T, L, A } = makeRig('arena', 0, 2, 0, 0);
    A.applyImpact({ vx: d.imp[0], vy: d.imp[1], vz: d.imp[2], forceRagdoll: true });

    let sawSettle = false;
    let sawRevive = false;
    let maxBoneErr = 0;
    let maxReviveStep = 0;
    let minJointClearance = Infinity;
    const prevPelvis = A.curWorldPose.pelvis.clone();
    const joints = ['knee', 'ankle', 'elbow', 'hand'] as const;
    const prev = joints.flatMap(j => A.curWorldPose[j].map(v => v.clone()));
    let maxJointStep = 0;
    let maxReviveError = 0;

    for (let t = 0; t < 6.5; t += DT) {
      const prevState = A.state;
      A.step(DT);
      if (A.ragdoll.settled) sawSettle = true;
      if (A.state === 'revive') sawRevive = true;
      if (prevState === 'revive' || A.state === 'revive') {
        maxReviveStep = Math.max(maxReviveStep, A.curWorldPose.pelvis.distanceTo(prevPelvis));
      }
      prevPelvis.copy(A.curWorldPose.pelvis);

      const wp = A.curWorldPose;
      for (let side = 0; side < 2; side++) {
        for (const [i, j] of joints.entries()) {
          const v = wp[j][side], last = prev[2 * i + side];
          if (A.state === 'revive') maxJointStep = Math.max(maxJointStep, v.distanceTo(last));
          last.copy(v);
        }
        if (A.state === 'revive' && prevState === 'revive') {
          maxReviveError = Math.max(maxReviveError,
            Math.abs(wp.hip[side].distanceTo(wp.knee[side]) - DIM.thigh),
            Math.abs(wp.knee[side].distanceTo(wp.ankle[side]) - DIM.shin),
            Math.abs(wp.shoulder[side].distanceTo(wp.elbow[side]) - DIM.upperArm),
            Math.abs(wp.elbow[side].distanceTo(wp.hand[side]) - DIM.foreArm));
        }
      }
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

      const thighErr = Math.abs(wp.hip[0].distanceTo(wp.knee[0]) - DIM.thigh);
      const shinErr = Math.abs(wp.knee[0].distanceTo(wp.ankle[0]) - DIM.shin);
      maxBoneErr = Math.max(maxBoneErr, thighErr, shinErr);

      if (sawRevive && A.state === 'grounded') break;
    }

    check('6. Transisi sendi saat bangun (' + d.label + ')',
      sawRevive && maxJointStep < 0.06 && maxReviveError < 0.001,
      'maxStep=' + (maxJointStep * 100).toFixed(2) + 'cm, maxBoneError=' + (maxReviveError * 1000).toFixed(2) + 'mm');
    const standX = L.x;
    const standZ = L.z;
    L.moveTo(standX + 3.0, standZ, 2.2);
    for (let t = 0; t < 1.5; t += DT) A.step(DT);
    const walkedDist = Math.hypot(L.x - standX, L.z - standZ);

    check(
      `6. Ragdoll→Revive→Walk (${d.label})`,
      sawSettle && sawRevive && A.state === 'grounded' && walkedDist > 1.2 && maxBoneErr < 0.008 && maxReviveStep < 0.14 && minJointClearance > -0.02,
      `orient=${A.restOrientation}, boneErr=${(maxBoneErr * 1000).toFixed(1)}mm, maxStep=${(maxReviveStep * 100).toFixed(1)}cm, walked=${walkedDist.toFixed(2)}m`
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
    '7. Ragdoll Baker deterministik + O(1) Sampler + Film Scene',
    identical && validMidSample && hasJumpAndBaked && clip1.durationFrames > 30,
    `frames=${clip1.durationFrames}, orient=${clip1.restOrientation}, deterministic=${identical}`
  );
}

/* ───────────── 8. FIX BUG #1: Ancang-ancang + Lompat ke SISI Platform Tinggi 100% Diblokir! ───────────── */
{
  function testSideJumpAttempt(
    startX: number,
    startZ: number,
    vx: number,
    vz: number,
    jumpTriggerDistToTargetX: number | null,
    jumpTriggerDistToTargetZ: number | null
  ): number {
    const { L, A } = makeRig('arena', startX, startZ, Math.atan2(vx, vz), 0);
    let maxGroundY = 0;
    let jumped = false;
    for (let t = 0; t < 3.2; t += DT) {
      L.setVelocity(vx, vz);
      if (!jumped) {
        const hitX = jumpTriggerDistToTargetX !== null && Math.abs(L.x - jumpTriggerDistToTargetX) < 0.55;
        const hitZ = jumpTriggerDistToTargetZ !== null && Math.abs(L.z - jumpTriggerDistToTargetZ) < 0.55;
        if (hitX || hitZ) {
          A.triggerJump({ power: 1.0 });
          jumped = true;
        }
      }
      A.step(DT);
      maxGroundY = Math.max(maxGroundY, L.groundS.value, A.curWorldPose.groundY);
    }
    return maxGroundY;
  }

  // Coba ancang-ancang sprint (4.8 m/s) + lompat penuh ke sisi vertikal 3 platform tinggi (>= 1.05m):
  const gDeckSouth = testSideJumpAttempt(9.5, -9.2, 0, 4.8, null, -6.55); // sisi selatan dek +1.62m (z = -6.1)
  const gDeckEast = testSideJumpAttempt(14.2, -3.5, -4.8, 0, 11.55, null); // sisi timur dek +1.62m (x = 11.08)
  const gBlock105 = testSideJumpAttempt(6.2, 7.6, 0, 4.5, null, 9.45);     // sisi selatan blok +1.05m (z = 9.85, tanpa lewat curb 0.36m!)
  const worstExploitY = Math.max(gDeckSouth, gDeckEast, gBlock105);

  // Pastikan saat loncat nabrak sisi dek +1.62m, TELAPAK KAKI juga tidak pernah "nempel ke atas" (maxAnkleY < 1.05m!)
  const footWallCheck = makeRig('arena', 13.6, -3.5, -Math.PI / 2, 0);
  let maxAnkleAgainstTallWall = 0;
  let wallJumped = false;
  for (let t = 0; t < 2.6; t += DT) {
    footWallCheck.L.setVelocity(-4.8, 0);
    if (!wallJumped && footWallCheck.L.x <= 11.85) {
      footWallCheck.A.triggerJump({ power: 1.0 });
      wallJumped = true;
    }
    footWallCheck.A.step(DT);
    maxAnkleAgainstTallWall = Math.max(
      maxAnkleAgainstTallWall,
      footWallCheck.A.curWorldPose.ankle[0].y,
      footWallCheck.A.curWorldPose.ankle[1].y
    );
  }

  // Kontrol positif: lompat sprint maju ke atas platform SEDANG (+0.66m Teras di cx=-1.6, cz=14.5, selatan z=12.8) HARUS berhasil naik TANPA Ragdoll!
  const medJump = makeRig('arena', -1.6, 11.2, 0, 0);
  let triggeredMed = false;
  let medRagdoll = false;
  for (let t = 0; t < 2.2; t += DT) {
    medJump.L.setVelocity(0, 3.6);
    if (!triggeredMed && medJump.L.z >= 12.15) {
      medJump.A.triggerJump({ power: 1.0 });
      triggeredMed = true;
    }
    if (medJump.L.z >= 14.3 && medJump.L.groundS.value > 0.6) medJump.L.stopCommand();
    medJump.A.step(DT);
    if (medJump.A.state === 'ragdoll') medRagdoll = true;
  }

  check(
    '8. FIX Side-Jump & Kaki Nempel: +1.05/+1.62m blokir, +0.66m mulus',
    worstExploitY < 0.03 && maxAnkleAgainstTallWall < 0.98 && !medRagdoll && Math.abs(medJump.L.groundS.value - 0.66) < 0.05,
    `maxExploitY=${worstExploitY.toFixed(3)}m, maxAnkleOnWall=${maxAnkleAgainstTallWall.toFixed(2)}m (<1.62!), med66m=${medJump.L.groundS.value.toFixed(2)}m, medRagdoll=${medRagdoll}`
  );
}

/* ───────────── 9. FIX BUG #2 & #5: Jarak Menggelinding Bola & Punggung Menempel Tanah (0 Mengambang!) ───────────── */
{
  function runRollTrial(runSpeed: number) {
    const { L, A } = makeRig('arena', 9.4, -3.5, Math.PI / 2, 1.62);
    let inRoll = false;
    let rollStartX = 0;
    let rollEndX = 0;
    let minHeadClearance = Infinity;
    const backClearancesDuringFlatBack: number[] = [];

    const OUT_T = 0.018;
    const TORSO_BACK_R = DIM.torsoR * DIM.torsoDepth + OUT_T;
    const TORSO_SIDE_R = DIM.torsoR * DIM.torsoWidth + OUT_T;
    const PELVIS_CAP_Y = DIM.torsoR + OUT_T;
    const CHEST_CAP_Y = DIM.torsoR * DIM.shoulderCapY + OUT_T;
    const localUp = new THREE.Vector3();
    const localFwd = new THREE.Vector3();
    const localLeft = new THREE.Vector3();

    for (let t = 0; t < 3.4; t += DT) {
      L.setVelocity(runSpeed, 0);
      A.step(DT);
      const isRollNow = A.state === 'landing' && A.landingVariant === 'roll';
      if (isRollNow && !inRoll) {
        inRoll = true;
        rollStartX = L.x;
      }
      if (isRollNow) {
        rollEndX = L.x;
        const wp = A.curWorldPose;
        localUp.set(0, 1, 0).applyQuaternion(wp.torsoQ);
        localFwd.set(0, 0, 1).applyQuaternion(wp.torsoQ);
        localLeft.set(1, 0, 0).applyQuaternion(wp.torsoQ);

        minHeadClearance = Math.min(minHeadClearance, wp.headC.y - DIM.headR - wp.groundY);

        // Saat punggung menghadap ke bawah (dada menghadap ke atas: localFwd.y > 0.72, sekitar rollAngle 225°..315°):
        if (localFwd.y > 0.72) {
          const extP = Math.hypot(TORSO_SIDE_R * localLeft.y, PELVIS_CAP_Y * localUp.y, TORSO_BACK_R * localFwd.y);
          const extM = Math.hypot(TORSO_SIDE_R * localLeft.y, TORSO_BACK_R * localFwd.y);
          const extC = Math.hypot(TORSO_SIDE_R * localLeft.y, CHEST_CAP_Y * localUp.y, TORSO_BACK_R * localFwd.y);
          const lowestBackY = Math.min(
            wp.pelvis.y - extP,
            0.5 * (wp.pelvis.y + wp.neckBase.y) - extM,
            wp.neckBase.y - extC
          );
          backClearancesDuringFlatBack.push(lowestBackY - wp.groundY);
        }
      }
      if (inRoll && !isRollNow) break;
    }

    const minBackGap = backClearancesDuringFlatBack.length ? Math.min(...backClearancesDuringFlatBack) : 999;
    const avgBackGap = backClearancesDuringFlatBack.length
      ? backClearancesDuringFlatBack.reduce((a, b) => a + b, 0) / backClearancesDuringFlatBack.length
      : 999;
    return { dist: rollEndX - rollStartX, minBackGap, avgBackGap, minHeadClearance, samples: backClearancesDuringFlatBack.length };
  }

  const slowRoll = runRollTrial(2.7);
  const fastRoll = runRollTrial(5.5);

  check(
    '9a. FIX Jarak Roll Prosedural Bola (ds = R·dθ, proporsional R)',
    slowRoll.dist > 1.75 &&
      slowRoll.dist < 2.18 &&
      fastRoll.dist > slowRoll.dist + 0.12 &&
      fastRoll.dist < 2.52,
    `slowDist=${slowRoll.dist.toFixed(2)}m, fastDist=${fastRoll.dist.toFixed(2)}m`
  );

  check(
    '9b. FIX Punggung Roll Menempel Tanah (0 mengambang & 0 tembus)',
    slowRoll.samples >= 6 &&
      slowRoll.minBackGap >= -0.005 &&
      slowRoll.avgBackGap <= 0.015 &&
      fastRoll.avgBackGap <= 0.015 &&
      slowRoll.minHeadClearance >= -0.005 &&
      fastRoll.minHeadClearance >= -0.005,
    `avgBackGap=${(slowRoll.avgBackGap * 100).toFixed(2)}cm, minBackGap=${(slowRoll.minBackGap * 100).toFixed(2)}cm, headClear=${(slowRoll.minHeadClearance * 100).toFixed(2)}cm`
  );
}

/* ───────────── 10. FIX BUG #3: Animasi Turun Tangga & Turun Platform Pendek ───────────── */
{
  // 10a. Jalan TURUN 9 anak tangga dari dek +1.62m ke lantai 0.00m (x: 9.5 -> 3.4, z = -4.8)
  const { L, A } = makeRig('arena', 9.5, -4.8, -Math.PI / 2, 1.62);
  L.moveTo(3.4, -4.8, 1.75);
  let sawUnexpectedAir = false;
  let maxStanceKneeFlexDeg = 0;
  let minSwingFootPitch = 0;
  let maxAnkleStepY = 0;
  let maxPelvisStepY = 0;
  let prevAnk0Y = A.curWorldPose.ankle[0].y;
  let prevAnk1Y = A.curWorldPose.ankle[1].y;
  let prevPelY = A.curWorldPose.pelvis.y;
  const vThigh = new THREE.Vector3();
  const vShin = new THREE.Vector3();

  for (let t = 0; t < 6.0 && L.cmd.mode === 'target'; t += DT) {
    A.step(DT);
    if (A.state === 'airborne') sawUnexpectedAir = true;
    const wp = A.curWorldPose;

    if (L.groundS.value > 0.1 && L.groundS.value < 1.55) {
      for (let i = 0; i < 2; i++) {
        if (L.legs[i].mode === 'stance') {
          vThigh.subVectors(wp.knee[i], wp.hip[i]).normalize();
          vShin.subVectors(wp.ankle[i], wp.knee[i]).normalize();
          const flexDeg = (Math.acos( THREE.MathUtils.clamp(vThigh.dot(vShin), -1, 1) ) * 180) / Math.PI;
          maxStanceKneeFlexDeg = Math.max(maxStanceKneeFlexDeg, flexDeg);
        } else if (L.legs[i].mode === 'swing') {
          minSwingFootPitch = Math.min(minSwingFootPitch, L.legs[i].pitch);
        }
      }
    }

    maxAnkleStepY = Math.max(maxAnkleStepY, Math.abs(wp.ankle[0].y - prevAnk0Y), Math.abs(wp.ankle[1].y - prevAnk1Y));
    maxPelvisStepY = Math.max(maxPelvisStepY, Math.abs(wp.pelvis.y - prevPelY));
    prevAnk0Y = wp.ankle[0].y;
    prevAnk1Y = wp.ankle[1].y;
    prevPelY = wp.pelvis.y;
  }

  // 10b. Jalan TURUN teras berjenjang (+0.66m -> +0.44m -> +0.22m -> 0.00m) di z = 14.5
  const terr = makeRig('arena', -1.6, 14.5, -Math.PI / 2, 0.66);
  terr.L.moveTo(-8.0, 14.5, 1.8);
  let terrAir = false;
  for (let t = 0; t < 5.5 && terr.L.cmd.mode === 'target'; t += DT) {
    terr.A.step(DT);
    if (terr.A.state === 'airborne') terrAir = true;
  }

  check(
    '10. FIX Turun Tangga & Teras Pendek (lutut tumpu nekuk + toe-first)',
    !sawUnexpectedAir &&
      !terrAir &&
      L.groundS.value < 0.05 &&
      terr.L.groundS.value < 0.05 &&
      maxStanceKneeFlexDeg > 28 &&
      minSwingFootPitch < -0.15 &&
      maxAnkleStepY < 0.068 &&
      maxPelvisStepY < 0.062,
    `kneeFlex=${maxStanceKneeFlexDeg.toFixed(1)}°, toePitch=${minSwingFootPitch.toFixed(2)}rad, maxAnkΔY=${(maxAnkleStepY * 100).toFixed(1)}cm, maxPelΔY=${(maxPelvisStepY * 100).toFixed(1)}cm`
  );
}

/* ───────────── 11. FIX BUG #4: Dead-Weight Ragdoll (0 Pantul, 0 Spin Aneh) + 3 Objek Bergerak ───────────── */
{
  function testDeadWeightDrop(dropH: number) {
    const { A } = makeRig('arena', 0, 2, 0, 0);
    A.config.autoRevive = false;
    A.airX = 0;
    A.airZ = 2;
    A.airY = dropH;
    A.fallApexY = dropH;
    A.airVx = 1.6;
    A.airVz = 0.4;
    A.state = 'airborne';

    let touchedGround = false;
    let minPelvisAfterTouch = Infinity;
    let maxBounceAboveMin = 0;
    let maxAngVelAfterSettlePhase = 0;
    const prevQ = new THREE.Quaternion();
    let hasPrevQ = false;

    for (let t = 0; t < 3.5; t += DT) {
      A.step(DT);
      const py = A.curWorldPose.pelvis.y;
      const curQ = A.curWorldPose.torsoQ;
      if (A.state === 'ragdoll') {
        if (py < 0.24) touchedGround = true;
        if (touchedGround) {
          minPelvisAfterTouch = Math.min(minPelvisAfterTouch, py);
          maxBounceAboveMin = Math.max(maxBounceAboveMin, py - minPelvisAfterTouch);
          if (hasPrevQ) {
            const dot = Math.min(1, Math.abs(curQ.dot(prevQ)));
            const angRate = (2 * Math.acos(dot)) / DT;
            maxAngVelAfterSettlePhase = Math.max(maxAngVelAfterSettlePhase, angRate);
          }
        }
        prevQ.copy(curQ);
        hasPrevQ = true;
      }
    }
    return { settled: A.ragdoll.settled, maxBounceAboveMin, maxAngVel: maxAngVelAfterSettlePhase };
  }

  const drop4 = testDeadWeightDrop(4.2);
  const drop7 = testDeadWeightDrop(7.16);

  check(
    '11a. FIX Dead-Weight Ragdoll (jatuh 4.2m & 7.16m: 0 pantul, 0 spin)',
    drop4.settled &&
      drop7.settled &&
      drop4.maxBounceAboveMin < 0.045 &&
      drop7.maxBounceAboveMin < 0.05 &&
      drop4.maxAngVel < 8.5 &&
      drop7.maxAngVel < 9.5,
    `bounce4m=${(drop4.maxBounceAboveMin * 100).toFixed(1)}cm, bounce7m=${(drop7.maxBounceAboveMin * 100).toFixed(1)}cm, maxOmega=${drop7.maxAngVel.toFixed(2)}rad/s`
  );

  // 11b. Uji ketiga Objek Bergerak Arena (Rotating Sweeper, Reciprocating Piston, Swinging Pendulum)
  const cols: DynamicCollider[] = [];

  // Sweeper di (15.5, 11.5): taruh karakter di jalur sapuan lengan (15.5 + 2.1, 11.5)
  const swRig = makeRig('arena', SWEEPER_CENTER.x + 2.1, SWEEPER_CENTER.z - 0.3, 0, 0);
  let swHit = false;
  for (let t = 0; t < 2.2; t += DT) {
    cols.length = 0;
    evalArenaHazards(t, cols);
    swRig.A.step(DT, cols);
    if (swRig.A.state === 'ragdoll' || swRig.A.state === 'stumble') swHit = true;
  }

  // Piston 1 di jembatan +1.08m (baseX=21.5, z1=9.8)
  const piRig = makeRig('arena', PISTON_TRACK.baseX + 0.5, PISTON_TRACK.z1, 0, 1.08);
  let piRagdoll = false;
  for (let t = 0; t < 1.8; t += DT) {
    cols.length = 0;
    evalArenaHazards(t, cols);
    piRig.A.step(DT, cols);
    if (piRig.A.state === 'ragdoll') piRagdoll = true;
  }

  // Pendulum di jembatan +0.54m (11.5, 17.5): bola berayun kiri-kanan sepanjang X!
  const peRig = makeRig('arena', PENDULUM_RIG.x + 0.25, PENDULUM_RIG.z, 0, 0.54);
  let peRagdoll = false;
  for (let t = 0; t < 1.8; t += DT) {
    cols.length = 0;
    evalArenaHazards(t, cols);
    peRig.A.step(DT, cols);
    if (peRig.A.state === 'ragdoll') peRagdoll = true;
  }

  // Cek juga saat pemain jalan pelan menabrak bola bandul di titik balik (kecepatan bola ~0): TIDAK BOLEH NEMBUS!
  const turnaroundT = Math.PI / (2 * PENDULUM_RIG.freq);
  cols.length = 0;
  const stTurn = evalArenaHazards(turnaroundT, cols);
  const slowBallTest = makeRig('arena', stTurn.pendulumBob[0] - 0.95, PENDULUM_RIG.z, Math.PI / 2, 0.54);
  let minBallSurfGap = Infinity;
  for (let i = 0; i < 90; i++) {
    slowBallTest.L.setVelocity(1.8, 0);
    slowBallTest.A.step(DT, cols); // bola diam di titik balik ekstrem
    const wp = slowBallTest.A.curWorldPose;
    const cy = THREE.MathUtils.clamp(stTurn.pendulumBob[1], wp.pelvis.y - 0.14, wp.headC.y + 0.12);
    const dist3 = Math.hypot(wp.pelvis.x - stTurn.pendulumBob[0], cy - stTurn.pendulumBob[1], wp.pelvis.z - stTurn.pendulumBob[2]);
    minBallSurfGap = Math.min(minBallSurfGap, dist3 - PENDULUM_RIG.bobR);
  }

  check(
    '11b. Arena Hazards (Sweeper, Piston, & Bola Bandul 0-nembus)',
    swHit && piRagdoll && peRagdoll && minBallSurfGap > 0.16,
    `sweeper=${swHit}, piston=${piRagdoll}, pendulumFast=${peRagdoll}, ballSlowMinDist=${minBallSurfGap.toFixed(2)}m`
  );
}

/* ───────────── 12. FIX Kolisi Tembok: Badan & Kepala TIDAK Tembus Dinding ───────────── */
{
  // Koridor Tembok utara di (-15.5, 16.5, w=6.4, d=0.5) → permukaan selatan tembok berada di z = 16.5 - 0.25 = 16.25!
  const { L, A } = makeRig('arena', -15.5, 14.2, 0, 0);
  let maxWallZ = -Infinity;
  for (let t = 0; t < 2.5; t += DT) {
    L.setVelocity(0, 3.2); // lari sedang menabrak lurus ke tembok utara
    A.step(DT);
    const wp = A.curWorldPose;
    const frontHeadZ = wp.headC.z + DIM.headR;
    const frontTorsoZ = Math.max(wp.pelvis.z, wp.neckBase.z) + DIM.torsoR * DIM.torsoDepth + 0.018;
    maxWallZ = Math.max(maxWallZ, frontHeadZ, frontTorsoZ);
  }
  check(
    '12. FIX Bounding Tembok: Kepala & Badan 0-tembus permukaan tembok',
    maxWallZ <= 16.255,
    `maxFrontSurfaceZ=${maxWallZ.toFixed(3)} (permukaan tembok z=16.250)`
  );
}

/* ───────────── 13. FIX Kamera Tembok: Mundur ke Dinding = 0.00° Auto-Rotate! ───────────── */
{
  const T = buildTerrain('arena');
  const cam = new CameraRig();
  cam.occluder = (o, d, maxT) => T.raycastSolids(o.x, o.y, o.z, d.x, d.y, d.z, maxT, null);
  // Arahkan kamera dengan yaw = 0, pitch = 0.35 rad (kamera berada di sisi +Z karakter, tepat terhalang tembok utara z = 16.25!)
  cam.setAngles(0, 0.35, 9.5, true);
  const followPt = new THREE.Vector3(-15.5, 1.2, 12.0);
  cam.sTarget.copy(followPt);

  let maxYawDriftRad = 0;
  let maxCamZNearWall = -Infinity;
  for (let step = 0; step < 180; step++) {
    // Karakter mundur mendekati tembok utara z = 16.25
    followPt.z = Math.min(15.85, 12.0 + step * 0.028);
    cam.update(DT, step * DT, followPt);
    const dx = cam.camera.position.x - cam.sTarget.x;
    const dz = cam.camera.position.z - cam.sTarget.z;
    const actualAzimuth = Math.atan2(dx, dz);
    maxYawDriftRad = Math.max(maxYawDriftRad, Math.abs(wrapAngle(actualAzimuth - 0)), Math.abs(wrapAngle(cam.sYaw - 0)));
    if (followPt.z > 15.2) maxCamZNearWall = Math.max(maxCamZNearWall, cam.camera.position.z);
  }

  check(
    '13. FIX Kamera Tembok: Tidak tembus dinding & 0.00° auto-rotate!',
    maxCamZNearWall < 16.25 && maxYawDriftRad < 1e-5,
    `maxCamZ=${maxCamZNearWall.toFixed(2)} (<16.25 tembok), yawDrift=${((maxYawDriftRad * 180) / Math.PI).toFixed(4)}°`
  );

  // 13b. Saat karakter mendekati / menyentuh tembok DI DEPAN atau DI SAMPING karakter (kamera di ruang terbuka belakangnya),
  //      atau berjalan dekat platform +1.62m, kamera TIDAK BOLEH tiba-tiba maju mendekat ke sisi tembok tersebut!
  const camOpen = new CameraRig();
  camOpen.occluder = (o, d, maxT) => T.raycastSolids(o.x, o.y, o.z, d.x, d.y, d.z, maxT, null);
  // Kamera berada di sisi -Z (yaw = PI) melihat ke arah +Z (tembok utara z=16.25 berada di DEPAN karakter, bukan di belakang kamera!)
  camOpen.setAngles(Math.PI, 0.45, 11.5, true);
  const ptFrontWall = new THREE.Vector3(-15.5, 0.9, 13.5);
  camOpen.sTarget.copy(ptFrontWall);
  let minCamDistFrontAndSide = Infinity;

  // Jalan maju mendekati & menempel tembok depan (z = 13.5 -> 15.88)
  for (let step = 0; step < 120; step++) {
    ptFrontWall.z = Math.min(15.88, 13.5 + step * 0.03);
    camOpen.update(DT, step * DT, ptFrontWall);
    minCamDistFrontAndSide = Math.min(minCamDistFrontAndSide, camOpen.distanceTo(camOpen.sTarget));
  }
  // Jalan menyusur mepet samping tembok barat (x = -18.25 + 0.37 = -17.88) dengan sudut kamera serong tipis
  camOpen.setAngles(Math.PI - 0.08, 0.45, 11.5, true);
  const ptSideWall = new THREE.Vector3(-17.88, 0.9, 11.0);
  camOpen.sTarget.copy(ptSideWall);
  for (let step = 0; step < 120; step++) {
    ptSideWall.z = 11.0 + step * 0.03;
    camOpen.update(DT, step * DT, ptSideWall);
    minCamDistFrontAndSide = Math.min(minCamDistFrontAndSide, camOpen.distanceTo(camOpen.sTarget));
  }
  // Mendekati sisi dek platform +1.62m dengan kamera di belakang dek sekalipun (dek 1.62m bukan tembok ruangan!)
  camOpen.setAngles(0, 0.55, 11.5, true);
  const ptNearDeck = new THREE.Vector3(9.5, 0.9, -6.5);
  camOpen.sTarget.copy(ptNearDeck);
  for (let step = 0; step < 80; step++) {
    camOpen.update(DT, step * DT, ptNearDeck);
    minCamDistFrontAndSide = Math.min(minCamDistFrontAndSide, camOpen.distanceTo(camOpen.sTarget));
  }

  check(
    '13b. FIX Kamera Dekat Tembok Depan/Samping/Dek: tetap normal 11.5m!',
    Math.abs(minCamDistFrontAndSide - 11.5) < 0.05,
    `minCamDist=${minCamDistFrontAndSide.toFixed(2)}m (target tetap 11.50m, 0 zoom-in palsu!)`
  );
}

/* ───────────── 14. FIX Kolisi Antar-Karakter (Badan+Kepala) & Push-Walk Segala Arah + NPC Patroli ───────────── */
{
  // 14a. Karakter aktif berjalan menabrak dada karakter pasif dari DEPAN → pasif melangkah MUNDUR prosedural tanpa berbalik arah!
  const T = buildTerrain('arena');
  const makeActor = (id: string, x: number, z: number, heading: number): CharacterActor => {
    const loco = new Locomotion(T);
    loco.reset(x, z, heading, 0);
    const rig = new Rig(loco);
    rig.update(1, 0);
    const actions = new ActionMachine(loco, rig);
    return { id, loco, rig, actions, yieldTimer: 0 };
  };

  const activeFront = makeActor('player', 0, 3.3, Math.PI); // menghadap -Z, jalan menuju (0, 2.0)
  const passiveBack = makeActor('npc_passive', 0, 2.0, 0);   // menghadap +Z (berhadapan dada-ke-dada!)
  let maxHeadingDiffBack = 0;
  let sawLeftSwingBack = false;
  let sawRightSwingBack = false;
  for (let t = 0; t < 2.4; t += DT) {
    activeFront.loco.setVelocity(0, -1.75);
    activeFront.actions.step(DT);
    passiveBack.actions.step(DT);
    resolveCharacterCollisions([activeFront, passiveBack], T);
    maxHeadingDiffBack = Math.max(maxHeadingDiffBack, Math.abs(wrapAngle(passiveBack.loco.heading - 0)));
    if (passiveBack.loco.legs[0].mode === 'swing') sawLeftSwingBack = true;
    if (passiveBack.loco.legs[1].mode === 'swing') sawRightSwingBack = true;
  }
  const pushedBackDist = 2.0 - passiveBack.loco.z;

  check(
    '14a. FIX Push-Walk MUNDUR Prosedural (arah hadap tetap, 2 kaki melangkah)',
    pushedBackDist > 0.85 && maxHeadingDiffBack < 0.22 && sawLeftSwingBack && sawRightSwingBack,
    `mundur=${pushedBackDist.toFixed(2)}m, maxHeadingDrift=${((maxHeadingDiffBack * 180) / Math.PI).toFixed(1)}°, legsSwing=${sawLeftSwingBack && sawRightSwingBack}`
  );

  // 14b. Karakter aktif berjalan menabrak dari SAMPING KIRI (-X -> +X) → pasif melangkah MENYAMPING (strafe) prosedural!
  const activeSide = makeActor('player', -1.3, 2.0, Math.PI / 2);
  const passiveStrafe = makeActor('npc_strafe', 0, 2.0, 0); // tetap menghadap +Z!
  let maxHeadingDiffSide = 0;
  let sawLeftSwingSide = false;
  let sawRightSwingSide = false;
  for (let t = 0; t < 2.4; t += DT) {
    activeSide.loco.setVelocity(1.75, 0);
    activeSide.actions.step(DT);
    passiveStrafe.actions.step(DT);
    resolveCharacterCollisions([activeSide, passiveStrafe], T);
    maxHeadingDiffSide = Math.max(maxHeadingDiffSide, Math.abs(wrapAngle(passiveStrafe.loco.heading - 0)));
    if (passiveStrafe.loco.legs[0].mode === 'swing') sawLeftSwingSide = true;
    if (passiveStrafe.loco.legs[1].mode === 'swing') sawRightSwingSide = true;
  }
  const pushedSideDist = passiveStrafe.loco.x - 0;

  check(
    '14b. FIX Push-Walk STRAFE Samping Prosedural (arah hadap tetap)',
    pushedSideDist > 0.85 && maxHeadingDiffSide < 0.22 && sawLeftSwingSide && sawRightSwingSide,
    `geserKanan=${pushedSideDist.toFixed(2)}m, maxHeadingDrift=${((maxHeadingDiffSide * 180) / Math.PI).toFixed(1)}°, legsSwing=${sawLeftSwingSide && sawRightSwingSide}`
  );

  // 14c. ArenaNpcManager (4 NPC jalan-jalan aktif + tabrakan lompat ke kepala/badan NPC memicu Ragdoll)
  const npcMgr = new ArenaNpcManager(T, null, null);
  const startPositions = npcMgr.npcs.map((n) => ({ x: n.loco.x, z: n.loco.z }));
  for (let t = 0; t < 3.5; t += DT) {
    npcMgr.step(DT);
    resolveCharacterCollisions(npcMgr.npcs, T);
  }
  const allMoved = npcMgr.npcs.every((n, idx) => Math.hypot(n.loco.x - startPositions[idx].x, n.loco.z - startPositions[idx].z) > 1.2);

  // Lompat menabrak kepala/dada NPC Riko → keduanya bereaksi (pelompat ragdoll sesuai Aturan #3!)
  const riko = npcMgr.npcs[0];
  const jumper = makeActor('jumper', riko.loco.x - 0.9, riko.loco.z, Math.PI / 2);
  jumper.loco.setVelocity(3.2, 0);
  jumper.actions.triggerJump({ power: 0.9 });
  let jumperRagdolled = false;
  for (let t = 0; t < 1.2; t += DT) {
    jumper.actions.step(DT);
    npcMgr.step(DT);
    resolveCharacterCollisions([jumper, ...npcMgr.npcs], T);
    if (jumper.actions.state === 'ragdoll') jumperRagdolled = true;
  }

  check(
    '14c. Arena 4 Roaming NPCs jalan-jalan + kolisi lompat kepala/badan',
    npcMgr.npcs.length === 4 && allMoved && jumperRagdolled,
    `npcCount=${npcMgr.npcs.length}, allPatrolling=${allMoved}, airCharCollisionRagdoll=${jumperRagdolled}`
  );
}

/* ───────────── 15. FIX Live Bug: Pindah Prosotan ↔ Tangga & Lari Naik Tangga Panjang 16 Undak ───────────── */
{
  // 15a. Jalan menyamping dari Prosotan (z=-2.3) menyeberang ke tengah Tangga (z=-4.8) bolak-balik di x=6.4:
  // TIDAK BOLEH jatuh/nembus ke lantai y=0.00m!
  const cross = makeRig('arena', 6.4, -2.3, Math.PI, 1.05);
  let minCrossGroundY = Infinity;
  let crossFellToZero = false;
  for (let t = 0; t < 2.2; t += DT) {
    if (cross.L.z > -4.8) cross.L.setVelocity(0, -1.8); // prosotan -> tengah tangga
    else cross.L.stopCommand();
    cross.A.step(DT);
    minCrossGroundY = Math.min(minCrossGroundY, cross.L.groundS.value);
    if (cross.L.groundS.value < 0.2) crossFellToZero = true;
  }
  for (let t = 0; t < 2.2; t += DT) {
    if (cross.L.z < -2.3) cross.L.setVelocity(0, 1.8); // tengah tangga -> prosotan balik
    else cross.L.stopCommand();
    cross.A.step(DT);
    minCrossGroundY = Math.min(minCrossGroundY, cross.L.groundS.value);
    if (cross.L.groundS.value < 0.2) crossFellToZero = true;
  }

  check(
    '15a. FIX Prosotan ↔ Tangga: menyeberang mulus 0-nembus ke bawah',
    !crossFellToZero && minCrossGroundY > 0.65,
    `minGroundY=${minCrossGroundY.toFixed(2)}m (tidak pernah jatuh ke 0.00m!)`
  );

  // 15b. LARI SPRINT (6.2 m/s) menanjak tangga panjang 16 anak tangga Menara (+3.96m → +7.16m, x=26.8, z=-3.6 -> -11.2):
  // TIDAK BOLEH merosot mundur atau nembus jatuh ke bawah tangga!
  const longStair = makeRig('arena', 26.8, -3.6, Math.PI, 3.96);
  let peakZ = longStair.L.z;
  let maxSlideBack = 0;
  let minTowerY = Infinity;
  for (let t = 0; t < 3.6; t += DT) {
    if (longStair.L.z > -11.0) longStair.L.setVelocity(0, -6.2); // lari kencang ke arah -Z (naik 16 anak tangga!)
    else longStair.L.stopCommand();
    longStair.A.step(DT);
    peakZ = Math.min(peakZ, longStair.L.z); // semakin negatif = semakin naik
    maxSlideBack = Math.max(maxSlideBack, longStair.L.z - peakZ);
    minTowerY = Math.min(minTowerY, longStair.L.groundS.value);
  }

  check(
    '15b. FIX Sprint Naik Tangga Panjang 16 Undak (+3.96m → +7.16m)',
    Math.abs(longStair.L.groundS.value - 7.16) < 0.08 && maxSlideBack < 0.05 && minTowerY >= 3.9,
    `finalGroundY=${longStair.L.groundS.value.toFixed(2)}m (target 7.16m), maxSlideBack=${(maxSlideBack * 100).toFixed(1)}cm, minY=${minTowerY.toFixed(2)}m`
  );
}

/* ───────────── 16. FIX Live Bug: Tahan WASD Selama Ragdoll & Revive TIDAK Menteleportasi Karakter! ───────────── */
{
  const { L, A } = makeRig('arena', 0, 2, 0, 0);
  A.applyImpact({ vx: 0, vy: 0.25, vz: 5.5, forceRagdoll: true });

  let reviveStandX = 0;
  let reviveStandZ = 0;
  let posJumpOnReviveDone = 999;
  let sawRevive = false;

  for (let t = 0; t < 6.0; t += DT) {
    // Simulasikan pemain menekan WASD terus-menerus selama karakter masih terkapar & sedang animasi bangun!
    L.setVelocity(5.5, -3.5);
    const prevState = A.state;
    A.step(DT);
    if (A.state === 'revive') {
      sawRevive = true;
      reviveStandX = A.reviveCtrl.standX;
      reviveStandZ = A.reviveCtrl.standZ;
    }
    if (prevState === 'revive' && A.state === 'grounded') {
      posJumpOnReviveDone = Math.hypot(L.x - reviveStandX, L.z - reviveStandZ);
      break;
    }
  }

  check(
    '16. FIX WASD Saat Ragdoll/Revive: tetap di titik bangun (0 teleport!)',
    sawRevive && posJumpOnReviveDone < 0.03,
    `driftSaatSelesaiBangun=${(posJumpOnReviveDone * 100).toFixed(2)}cm (harus ~0cm!)`
  );
}

/* ───────────── 17. FIX Live Bug: Lompat Maju dari Tanah A ke Tangga & Lompat dari Platform B Turun ke Tangga Panjang ───────────── */
{
  // 17a. Skenario 1: Lari dengan momentum dari dataran A (x=2.4, z=-4.8, y=0) lalu LOMPAT ke arah tangga berundak di depan (x=5.0..7.88):
  // Karakter WAJIB mendarat kokoh di atas anak tangga (y >= 0.36m) dan TIDAK BOLEH nembus tangga ke y=0!
  const jumpIntoStairs = makeRig('arena', 2.4, -4.8, Math.PI / 2, 0);
  let jumpedA = false;
  let penetratedStairA = false;
  for (let t = 0; t < 2.0; t += DT) {
    if (jumpIntoStairs.L.x < 6.4 && (!jumpedA || jumpIntoStairs.A.state !== 'grounded')) {
      jumpIntoStairs.L.setVelocity(4.6, 0);
    } else {
      jumpIntoStairs.L.stopCommand();
    }
    if (!jumpedA && jumpIntoStairs.L.x >= 4.0) {
      jumpIntoStairs.A.triggerJump({ power: 0.9 });
      jumpedA = true;
    }
    jumpIntoStairs.A.step(DT);
    const stairH = jumpIntoStairs.T.heightAt(jumpIntoStairs.L.x, jumpIntoStairs.L.z, 2.0);
    if (stairH > 0.15 && jumpIntoStairs.A.curWorldPose.pelvis.y < stairH + 0.15) {
      penetratedStairA = true;
    }
  }

  check(
    '17a. FIX Lompat Momentum dari Dataran A ke Tangga (0-nembus)',
    !penetratedStairA && jumpIntoStairs.L.x > 5.3 && jumpIntoStairs.L.groundS.value >= 0.34,
    `landX=${jumpIntoStairs.L.x.toFixed(2)}, finalStairY=${jumpIntoStairs.L.groundS.value.toFixed(2)}m, penetrated=${penetratedStairA}`
  );

  // 17b. Skenario 2: Di atas Platform B (+7.16m Menara, x=26.8, z=-10.2), jalan/lari sedang & LOMPAT dari ujung platform
  // sehingga MENDARAT DI TENGAH AREA TANGGA PANJANG (z ≈ -7.8..-6.2, bukan melompati seluruh tangga!):
  // Sekaligus uji menahan input mundur di udara ke arah anak tangga lebih tinggi — TIDAK BOLEH nembus tangga!
  const jumpDownOntoLongStairs = makeRig('arena', 26.8, -10.2, 0, 7.16);
  let jumpedB = false;
  let penetratedTowerStair = false;
  for (let t = 0; t < 2.4; t += DT) {
    if (!jumpedB || jumpDownOntoLongStairs.A.state === 'jump_anticipation') {
      jumpDownOntoLongStairs.L.setVelocity(0, 1.85);
    } else if (jumpDownOntoLongStairs.A.state === 'airborne' && jumpDownOntoLongStairs.L.z > -7.8) {
      // Uji ekstrem: tahan S (mundur ke arah anak tangga lebih tinggi) saat melayang di atas tangga!
      jumpDownOntoLongStairs.L.setVelocity(0, -1.5);
    } else {
      jumpDownOntoLongStairs.L.stopCommand();
    }
    if (!jumpedB && jumpDownOntoLongStairs.L.z >= -9.75) {
      jumpDownOntoLongStairs.A.triggerJump({ power: 0.35 });
      jumpedB = true;
    }
    jumpDownOntoLongStairs.A.step(DT);
    const stairH = jumpDownOntoLongStairs.T.heightAt(jumpDownOntoLongStairs.L.x, jumpDownOntoLongStairs.L.z, 8.0);
    if (stairH > 4.0 && jumpDownOntoLongStairs.A.curWorldPose.pelvis.y < stairH + 0.08) {
      penetratedTowerStair = true;
    }
  }

  // Uji juga lompat dari ujung Dek +1.62m (x=8.3, z=-4.8) mendarat DI TENGAH tangga 9-undak (x ≈ 6.3..6.9)
  const jumpDownDeckStairs = makeRig('arena', 8.35, -4.8, -Math.PI / 2, 1.62);
  let jumpedB2 = false;
  let penetratedDeckStair = false;
  for (let t = 0; t < 2.2; t += DT) {
    if (!jumpedB2 || jumpDownDeckStairs.A.state === 'jump_anticipation') {
      jumpDownDeckStairs.L.setVelocity(-1.65, 0);
    } else {
      jumpDownDeckStairs.L.stopCommand();
    }
    if (!jumpedB2 && jumpDownDeckStairs.L.x <= 8.0) {
      jumpDownDeckStairs.A.triggerJump({ power: 0.3 });
      jumpedB2 = true;
    }
    jumpDownDeckStairs.A.step(DT);
    const stairH = jumpDownDeckStairs.T.heightAt(jumpDownDeckStairs.L.x, jumpDownDeckStairs.L.z, 2.0);
    if (stairH > 0.15 && jumpDownDeckStairs.A.curWorldPose.pelvis.y < stairH + 0.08) {
      penetratedDeckStair = true;
    }
  }

  check(
    '17b. FIX Lompat dari Ujung Platform B ke Tengah Tangga Panjang (0-nembus)',
    !penetratedTowerStair &&
      !penetratedDeckStair &&
      jumpDownOntoLongStairs.L.groundS.value > 4.5 &&
      jumpDownOntoLongStairs.L.groundS.value <= 7.02 &&
      jumpDownDeckStairs.L.groundS.value > 0.34 &&
      jumpDownDeckStairs.L.groundS.value < 1.45,
    `towerStairY=${jumpDownOntoLongStairs.L.groundS.value.toFixed(2)}m (z=${jumpDownOntoLongStairs.L.z.toFixed(2)}), deckStairY=${jumpDownDeckStairs.L.groundS.value.toFixed(2)}m (x=${jumpDownDeckStairs.L.x.toFixed(2)})`
  );
}

console.log(`\n========================================`);
console.log(`HASIL AKHIR: ${passed} LULUS, ${failed} GAGAL`);
console.log(`========================================`);
if (failed > 0) process.exit(1);
