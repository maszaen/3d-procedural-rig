/**
 * reviveLibrary.ts — Pustaka Motion-Matching 108 Variasi Animasi Bangkit Berdiri (`Ragdoll Resurrection`)
 *                    dengan Penilaian Skor Kemiripan Pose (*Pose-Distance Motion Matching*).
 *
 * Arsitektur:
 *  • 12 Keluarga Biomekanis Nyata (`supine` sit-up kanan/kiri/ganda/kip/guling-lutut, `prone` balik-badan kanan/kiri
 *    & cobra-lunge kanan/kiri, serta `side` tumpu-samping kanan/kiri) × 3 konfigurasi lengan awal × 3 profil gaya kaki/ritme
 *    = **108 variasi unik**!
 *  • Saat ragdoll berhenti, fitur 3D tubuh (`dada`, `posisi kedua tangan`, `posisi kedua kaki`, `tekukan lutut`)
 *    dicocokkan terhadap ke-108 variasi untuk menghitung **skor kemiripan `0..100`** lalu memilih variasi terbaik!
 */
import * as THREE from 'three';
import type { WorldPose } from './worldPose';

export type ReviveFamily =
  | 'supine_push_right'
  | 'supine_push_left'
  | 'supine_dual_back_push'
  | 'supine_rock_kip'
  | 'supine_roll_right_kneel'
  | 'supine_roll_left_kneel'
  | 'prone_roll_right_situp'
  | 'prone_roll_left_situp'
  | 'prone_cobra_step_right'
  | 'prone_cobra_step_left'
  | 'side_right_pivot_rise'
  | 'side_left_pivot_rise';

export type EntryArmLayout = 'wide' | 'overhead' | 'tucked';
export type CadenceStyle = 'athletic' | 'steady' | 'groggy';

export interface ReviveVariant {
  id: number;
  name: string;
  family: ReviveFamily;
  armLayout: EntryArmLayout;
  cadence: CadenceStyle;
  /** Target orientasi awal dada: `0` = telentang, `±π/2` = miring, `±π` = telungkup */
  expectedSpinRad: number;
  /** Arah guling bila perlu membalik badan (`+1` / `-1` / `0`) */
  rollDir: -1 | 0 | 1;
  /** Kaki dominan melangkah duluan (`0` = kiri, `1` = kanan) */
  leadLeg: 0 | 1;
  /** Tangan tumpu utama (`0` = kiri, `1` = kanan, `2` = dua tangan) */
  supportHand: 0 | 1 | 2;
  /** Faktor durasi alami (`0.86` atletis .. `1.22` berat/pusing) */
  durScale: number;
  /** Lebar kuda-kuda berdiri/jongkok (`1.0..1.45`) */
  stanceSpread: number;
  /** Offset arah hadap akhir saat berdiri (rad) */
  exitYawOffset: number;
  /** Intensitas menumpu lutut/paha saat bangkit (`0..1`) */
  kneeBrace: number;
  /** Posisi fitur pose masuk (`u = 0`) dalam koordinat lokal panggul (`+X=kiri, +Y=atas, +Z=arah kaki`) */
  entryHandL: [number, number, number];
  entryHandR: [number, number, number];
  entryFootL: [number, number, number];
  entryFootR: [number, number, number];
  entryKneeBendL: number; // 0 = lurus, 1 = ditekuk rapat
  entryKneeBendR: number;
}

export interface RagdollPoseFeatures {
  chestUp: number;
  chestLeft: number;
  spinRad: number;
  handL: THREE.Vector3;
  handR: THREE.Vector3;
  footL: THREE.Vector3;
  footR: THREE.Vector3;
  kneeBendL: number;
  kneeBendR: number;
}

const FAMILIES: Array<{
  family: ReviveFamily;
  expectedSpinRad: number;
  rollDir: -1 | 0 | 1;
  leadLeg: 0 | 1;
  supportHand: 0 | 1 | 2;
  baseDur: number;
}> = [
  { family: 'supine_push_right', expectedSpinRad: 0, rollDir: 0, leadLeg: 0, supportHand: 1, baseDur: 1.0 },
  { family: 'supine_push_left', expectedSpinRad: 0, rollDir: 0, leadLeg: 1, supportHand: 0, baseDur: 1.0 },
  { family: 'supine_dual_back_push', expectedSpinRad: 0, rollDir: 0, leadLeg: 1, supportHand: 2, baseDur: 0.96 },
  { family: 'supine_rock_kip', expectedSpinRad: 0, rollDir: 0, leadLeg: 0, supportHand: 2, baseDur: 0.86 },
  { family: 'supine_roll_right_kneel', expectedSpinRad: 0.25, rollDir: -1, leadLeg: 0, supportHand: 2, baseDur: 1.20 },
  { family: 'supine_roll_left_kneel', expectedSpinRad: -0.25, rollDir: 1, leadLeg: 1, supportHand: 2, baseDur: 1.20 },
  { family: 'prone_roll_right_situp', expectedSpinRad: Math.PI * 0.92, rollDir: 1, leadLeg: 0, supportHand: 1, baseDur: 1.28 },
  { family: 'prone_roll_left_situp', expectedSpinRad: -Math.PI * 0.92, rollDir: -1, leadLeg: 1, supportHand: 0, baseDur: 1.28 },
  { family: 'prone_cobra_step_right', expectedSpinRad: Math.PI, rollDir: 0, leadLeg: 1, supportHand: 2, baseDur: 1.12 },
  { family: 'prone_cobra_step_left', expectedSpinRad: -Math.PI, rollDir: 0, leadLeg: 0, supportHand: 2, baseDur: 1.12 },
  { family: 'side_right_pivot_rise', expectedSpinRad: Math.PI * 0.5, rollDir: 1, leadLeg: 0, supportHand: 0, baseDur: 1.14 },
  { family: 'side_left_pivot_rise', expectedSpinRad: -Math.PI * 0.5, rollDir: -1, leadLeg: 1, supportHand: 1, baseDur: 1.14 },
];

const ARM_LAYOUTS: EntryArmLayout[] = ['wide', 'overhead', 'tucked'];
const CADENCES: CadenceStyle[] = ['athletic', 'steady', 'groggy'];

function buildVariantLibrary(): ReviveVariant[] {
  const list: ReviveVariant[] = [];
  let id = 1;
  for (const fam of FAMILIES) {
    for (const armLayout of ARM_LAYOUTS) {
      for (const cadence of CADENCES) {
        const isSupine = Math.abs(fam.expectedSpinRad) < 0.7;
        const isSide = Math.abs(fam.expectedSpinRad) >= 0.7 && Math.abs(fam.expectedSpinRad) < 2.3;

        // Posisi fitur lengan awal di frame panggul (+X=kiri, +Y=atas, +Z=kaki, -Z=kepala)
        let hL: [number, number, number];
        let hR: [number, number, number];
        if (armLayout === 'wide') {
          hL = [0.52, 0.06, -0.22];
          hR = [-0.52, 0.06, -0.22];
        } else if (armLayout === 'overhead') {
          hL = [0.24, 0.08, -0.68];
          hR = [-0.28, 0.08, -0.62];
        } else {
          hL = [0.28, 0.07, 0.06];
          hR = [-0.28, 0.07, 0.06];
        }
        if (isSide) {
          const sSign = fam.expectedSpinRad > 0 ? 1 : -1;
          hL = [hL[0] * 0.55 + sSign * 0.22, hL[1] + 0.08, hL[2] + 0.08];
          hR = [hR[0] * 0.55 + sSign * 0.22, hR[1] + 0.04, hR[2] + 0.08];
        }

        // Posisi fitur kaki awal & tekukan lutut sesuai gaya (atletis lebih terlipat, groggy lebih lurus/lebar)
        const bendL =
          cadence === 'athletic'
            ? isSupine ? 0.55 : 0.22
            : cadence === 'steady'
            ? isSupine ? 0.28 : 0.14
            : 0.08;
        const bendR =
          cadence === 'athletic'
            ? isSupine ? 0.45 : 0.28
            : cadence === 'steady'
            ? isSupine ? 0.22 : 0.16
            : 0.06;

        const zFootL = 0.86 - bendL * 0.36;
        const zFootR = 0.86 - bendR * 0.36;
        const latFoot = cadence === 'groggy' ? 0.22 : cadence === 'steady' ? 0.15 : 0.11;

        const durScale =
          fam.baseDur * (cadence === 'athletic' ? 0.88 : cadence === 'steady' ? 1.0 : 1.18);
        const stanceSpread = cadence === 'groggy' ? 1.38 : cadence === 'steady' ? 1.15 : 1.02;
        const kneeBrace = cadence === 'groggy' ? 0.95 : cadence === 'steady' ? 0.45 : 0.0;
        const exitYawOffset =
          cadence === 'groggy'
            ? (fam.leadLeg === 0 ? 0.24 : -0.24)
            : cadence === 'steady'
            ? (fam.leadLeg === 0 ? 0.08 : -0.08)
            : 0;

        list.push({
          id,
          name: `${fam.family}#${armLayout}_${cadence}`,
          family: fam.family,
          armLayout,
          cadence,
          expectedSpinRad: fam.expectedSpinRad,
          rollDir: fam.rollDir,
          leadLeg: fam.leadLeg,
          supportHand: fam.supportHand,
          durScale,
          stanceSpread,
          exitYawOffset,
          kneeBrace,
          entryHandL: hL,
          entryHandR: hR,
          entryFootL: [latFoot, 0.05, zFootL],
          entryFootR: [-latFoot, 0.05, zFootR],
          entryKneeBendL: bendL,
          entryKneeBendR: bendR,
        });
        id++;
      }
    }
  }
  return list;
}

/** 108 Variasi Get-Up Siap Motion-Matching! */
export const REVIVE_VARIANTS: ReadonlyArray<ReviveVariant> = buildVariantLibrary();

const _tmpSpine = new THREE.Vector3();
const _tmpChest = new THREE.Vector3();
const _tmpFwd = new THREE.Vector3();
const _tmpLeft = new THREE.Vector3();
const _tmpRel = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function wrapRad(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function toBodyLocal(
  worldPt: THREE.Vector3,
  pelvis: THREE.Vector3,
  fwd: THREE.Vector3,
  left: THREE.Vector3,
  out: THREE.Vector3
) {
  _tmpRel.subVectors(worldPt, pelvis);
  out.set(_tmpRel.dot(left), _tmpRel.y, _tmpRel.dot(fwd));
}

export function extractRagdollFeatures(restPose: WorldPose, fallbackHeading: number): {
  heading: number;
  features: RagdollPoseFeatures;
} {
  _tmpSpine.subVectors(restPose.neckBase, restPose.pelvis);
  const sh = Math.hypot(_tmpSpine.x, _tmpSpine.z);
  const heading = sh > 0.10 ? Math.atan2(-_tmpSpine.x, -_tmpSpine.z) : fallbackHeading;
  const sn = Math.sin(heading);
  const cs = Math.cos(heading);
  _tmpFwd.set(sn, 0, cs);
  _tmpLeft.set(cs, 0, -sn);

  _tmpChest.set(0, 0, 1).applyQuaternion(restPose.torsoQ);
  const chestUp = _tmpChest.dot(_up);
  const chestLeft = _tmpChest.dot(_tmpLeft);
  const spinRad = Math.atan2(chestLeft, chestUp);

  const handL = new THREE.Vector3();
  const handR = new THREE.Vector3();
  const footL = new THREE.Vector3();
  const footR = new THREE.Vector3();
  toBodyLocal(restPose.hand[0], restPose.pelvis, _tmpFwd, _tmpLeft, handL);
  toBodyLocal(restPose.hand[1], restPose.pelvis, _tmpFwd, _tmpLeft, handR);
  toBodyLocal(restPose.ankle[0], restPose.pelvis, _tmpFwd, _tmpLeft, footL);
  toBodyLocal(restPose.ankle[1], restPose.pelvis, _tmpFwd, _tmpLeft, footR);

  const legDistL = restPose.hip[0].distanceTo(restPose.ankle[0]);
  const legDistR = restPose.hip[1].distanceTo(restPose.ankle[1]);
  const kneeBendL = Math.max(0, Math.min(1, (0.90 - legDistL) / 0.45));
  const kneeBendR = Math.max(0, Math.min(1, (0.90 - legDistR) / 0.45));

  return {
    heading,
    features: { chestUp, chestLeft, spinRad, handL, handR, footL, footR, kneeBendL, kneeBendR },
  };
}

/**
 * Menghitung skor Motion-Matching (`0..100`, semakin tinggi semakin cocok dengan pose jatuh ragdoll!)
 * di seluruh 108 variasi, lalu memilih pemenang terbaik (dengan anti-monoton ringan di top-3 terdekat).
 */
export function selectBestReviveVariant(
  features: RagdollPoseFeatures,
  recentIds: number[]
): { variant: ReviveVariant; score: number; evaluatedCount: number } {
  const scored: Array<{ variant: ReviveVariant; cost: number; score: number }> = [];

  for (let i = 0; i < REVIVE_VARIANTS.length; i++) {
    const v = REVIVE_VARIANTS[i];
    // 1) Selisih sudut guling dada (`spinRad`) — bobot terbesar agar orientasi jatuh 100% selaras!
    const spinErr = Math.abs(wrapRad(features.spinRad - v.expectedSpinRad)) / Math.PI; // 0..1

    // 2) Jarak 3D kedua telapak tangan dari pose masuk variasi
    const dHL = Math.hypot(
      features.handL.x - v.entryHandL[0],
      features.handL.y - v.entryHandL[1],
      features.handL.z - v.entryHandL[2]
    );
    const dHR = Math.hypot(
      features.handR.x - v.entryHandR[0],
      features.handR.y - v.entryHandR[1],
      features.handR.z - v.entryHandR[2]
    );

    // 3) Jarak 3D kedua kaki & tekukan lutut dari pose masuk variasi
    const dFL = Math.hypot(
      features.footL.x - v.entryFootL[0],
      features.footL.y - v.entryFootL[1],
      features.footL.z - v.entryFootL[2]
    );
    const dFR = Math.hypot(
      features.footR.x - v.entryFootR[0],
      features.footR.y - v.entryFootR[1],
      features.footR.z - v.entryFootR[2]
    );
    const dBend = Math.abs(features.kneeBendL - v.entryKneeBendL) + Math.abs(features.kneeBendR - v.entryKneeBendR);

    // Penalti ringan bila persis baru dimainkan agar tidak pernah monoton
    const repeatIdx = recentIds.indexOf(v.id);
    const repeatPenalty = repeatIdx >= 0 ? 0.22 / (repeatIdx + 1) : 0;

    const cost =
      spinErr * 4.2 +
      (dHL + dHR) * 1.15 +
      (dFL + dFR) * 1.35 +
      dBend * 1.10 +
      repeatPenalty;

    const score = Math.round(100 * Math.exp(-cost * 0.42));
    scored.push({ variant: v, cost, score });
  }

  scored.sort((a, b) => a.cost - b.cost);

  // Bila beberapa kandidat teratas punya skor nyaris setara (selisih cost <= 0.14), pilih acak di antara top-3 agar hidup!
  const bestCost = scored[0].cost;
  let poolEnd = 1;
  while (poolEnd < Math.min(4, scored.length) && scored[poolEnd].cost <= bestCost + 0.14) {
    poolEnd++;
  }
  const pick = scored[Math.floor(Math.random() * poolEnd)];
  return {
    variant: pick.variant,
    score: pick.score,
    evaluatedCount: REVIVE_VARIANTS.length,
  };
}
