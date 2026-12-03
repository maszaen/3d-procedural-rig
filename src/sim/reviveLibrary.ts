/**
 * reviveLibrary.ts — Pustaka Motion-Matching 108 Variasi Bangkit Berdiri Biomekanis Nyata (`Ragdoll Resurrection`)
 *
 * Dirancang ulang dari prinsip biomekanika tubuh manusia sebenarnya (gravitasi, pusat massa, tumpuan beban, & efisiensi otot):
 *  • 12 Keluarga Biomekanika Nyata (SEMUANYA dieksekusi dengan rantai gerak, tumpuan, & pergeseran beban sendiri — bukan klon!):
 *      - Tengkurap (Prone, 4 keluarga):
 *          1. `prone_halfkneel_right`   : Tumpu telapak di samping dada -> dorong pinggul mundur ke lutut -> langkah kaki kanan rata -> tumpu tangan di lutut -> berdiri
 *          2. `prone_halfkneel_left`    : Sama dengan langkah kaki kiri rata -> tumpu tangan di lutut -> berdiri
 *          3. `prone_tripod_lunge_right`: Dorong asimetris 3-titik (tangan + lutut tumpu) -> langkah kaki lebar atletis -> berdiri
 *          4. `prone_roll_side_rise`    : Guling hemat tenaga 90° ke sisi terbuka (bila tangan terjepit/di atas kepala) -> siku -> telapak -> half-kneel -> berdiri
 *      - Telentang (Supine, 4 keluarga):
 *          5. `supine_tech_stand_right` : Tekuk kaki kiri -> guling 50° ke siku/telapak kanan -> angkat pinggul di atas jembatan diagonal -> sapu kaki kanan ke belakang -> berdiri (BJJ / Turkish Get-Up!)
 *          6. `supine_tech_stand_left`  : Cermin kiri (tumpu siku/telapak kiri, sapu kaki kiri ke belakang -> berdiri)
 *          7. `supine_shinbox_kneel_right`: Guling ke samping kanan -> tumpu kedua telapak -> putar ke half-kneel kaki kiri -> dorong lutut -> berdiri
 *          8. `supine_dual_palm_squat`  : Tarik kedua tumit rapat di bawah bokong + tumpu kedua telapak di belakang -> condongkan dada jauh ke depan di atas jari kaki (CoM tepat di atas kaki!) -> squat -> berdiri
 *      - Miring Kiri / Kanan (Side-Lying, 4 keluarga — TANPA buang tenaga balik ke punggung!):
 *          9. `side_left_halfkneel`     : Miring sisi kiri di tanah -> tumpu siku kiri + telapak kanan di depan dada -> langsung angkat ke lutut kiri & kaki kanan rata -> berdiri
 *         10. `side_right_halfkneel`    : Miring sisi kanan di tanah -> tumpu siku kanan + telapak kiri -> langsung angkat ke lutut kanan & kaki kiri rata -> berdiri
 *         11. `side_left_tripod_rise`   : Miring sisi kiri -> dorong telapak kiri tinggi -> sapu kaki kiri ke belakang lunge -> berdiri
 *         12. `side_right_tripod_rise`  : Miring sisi kanan -> dorong telapak kanan tinggi -> sapu kaki kanan ke belakang lunge -> berdiri
 *  • × 3 Pola Pengumpulan Lengan Awal (`wide`, `overhead`, `tucked`) yang benar-benar mengubah lintasan & ritme penarikan tangan dari pose ragdoll aktual!
 *  • × 3 Profil Tenaga & Keseimbangan (`athletic`, `steady`, `heavy_brace`) yang mengubah durasi, condong CoM, tumpuan tangan pada lutut/paha, dan lebar kuda-kuda!
 *  • Total = 12 × 3 × 3 = **108 variasi unik** dengan penilaian **Skor Kedekatan Pose (0–100%)** terkalibrasi.
 */
import * as THREE from 'three';
import type { WorldPose } from './worldPose';

export type ReviveFamily =
  | 'prone_halfkneel_right'
  | 'prone_halfkneel_left'
  | 'prone_tripod_lunge_right'
  | 'prone_roll_side_rise'
  | 'supine_tech_stand_right'
  | 'supine_tech_stand_left'
  | 'supine_shinbox_kneel_right'
  | 'supine_dual_palm_squat'
  | 'side_left_halfkneel'
  | 'side_right_halfkneel'
  | 'side_left_tripod_rise'
  | 'side_right_tripod_rise';

export type ReviveChainKind =
  | 'prone_halfkneel'
  | 'prone_tripod'
  | 'prone_roll_side'
  | 'supine_tech_stand'
  | 'supine_shinbox'
  | 'supine_dual_squat'
  | 'side_halfkneel'
  | 'side_tripod';

export type EntryArmLayout = 'wide' | 'overhead' | 'tucked';
export type EffortStyle = 'athletic' | 'steady' | 'heavy_brace';

export interface ReviveVariant {
  id: number;
  name: string;
  family: ReviveFamily;
  chain: ReviveChainKind;
  armLayout: EntryArmLayout;
  effort: EffortStyle;
  /** Target sudut guling dada awal dalam ruang spine-supine: `0` = telentang, `+π/2` = miring kiri di tanah, `-π/2` = miring kanan di tanah, `±π` = tengkurap */
  expectedSpinRad: number;
  /** Sisi dominan tumpu/guling (`+1` = kiri menumpu / sisi kiri bawah, `-1` = kanan menumpu / sisi kanan bawah, `0` = simetris) */
  sideSign: -1 | 0 | 1;
  /** Kaki yang melangkah / menapak datar duluan (`0` = kiri, `1` = kanan) */
  leadLeg: 0 | 1;
  /** Skala durasi alami (detik relatif) */
  durScale: number;
  /** Lebar kuda-kuda berdiri / lunge (`0.95..1.35`) */
  stanceSpread: number;
  /** Intensitas tangan menumpu lutut/paha depan saat mendorong tubuh naik (`0..1`) */
  kneeBrace: number;
  /** Tambahan condong ke depan (rad) untuk memindahkan CoM di atas telapak kaki */
  comLeanBias: number;
  /** Jeda stagger pengumpulan tangan kiri vs kanan (`0..0.10`) agar gerak lengan tidak kaku seperti robot */
  armGatherStagger: number;
  /** Tinggi lintasan tarik tangan saat mengumpulkan dari lantai (`m`) */
  armGatherLift: number;
  /** Offset sudut hadap akhir alami (rad) */
  exitYawOffset: number;
  /** Fitur pose masuk (`u = 0`) dalam koordinat lokal panggul (`+X=kiri, +Y=atas, +Z=arah kaki, -Z=arah kepala`) */
  entryHandL: [number, number, number];
  entryHandR: [number, number, number];
  entryFootL: [number, number, number];
  entryFootR: [number, number, number];
  entryKneeBendL: number;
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
  chain: ReviveChainKind;
  expectedSpinRad: number;
  sideSign: -1 | 0 | 1;
  leadLeg: 0 | 1;
  baseDur: number;
}> = [
  // 4 Keluarga Tengkurap (Prone)
  { family: 'prone_halfkneel_right', chain: 'prone_halfkneel', expectedSpinRad: Math.PI, sideSign: -1, leadLeg: 1, baseDur: 1.15 },
  { family: 'prone_halfkneel_left', chain: 'prone_halfkneel', expectedSpinRad: -Math.PI, sideSign: 1, leadLeg: 0, baseDur: 1.15 },
  { family: 'prone_tripod_lunge_right', chain: 'prone_tripod', expectedSpinRad: Math.PI * 0.96, sideSign: -1, leadLeg: 1, baseDur: 1.04 },
  { family: 'prone_roll_side_rise', chain: 'prone_roll_side', expectedSpinRad: Math.PI * 0.88, sideSign: 1, leadLeg: 1, baseDur: 1.24 },

  // 4 Keluarga Telentang (Supine) — semuanya start dari telentang (`spin ≈ 0`), dibedakan oleh asimetri tangan/kaki & efisiensi!
  { family: 'supine_tech_stand_right', chain: 'supine_tech_stand', expectedSpinRad: -0.05, sideSign: -1, leadLeg: 0, baseDur: 1.12 },
  { family: 'supine_tech_stand_left', chain: 'supine_tech_stand', expectedSpinRad: 0.05, sideSign: 1, leadLeg: 1, baseDur: 1.12 },
  { family: 'supine_shinbox_kneel_right', chain: 'supine_shinbox', expectedSpinRad: -0.08, sideSign: -1, leadLeg: 0, baseDur: 1.20 },
  { family: 'supine_dual_palm_squat', chain: 'supine_dual_squat', expectedSpinRad: 0.0, sideSign: 0, leadLeg: 0, baseDur: 1.16 },

  // 4 Keluarga Miring Samping (Side-Lying — hemat otot langsung bangun dari sisi!)
  { family: 'side_left_halfkneel', chain: 'side_halfkneel', expectedSpinRad: Math.PI * 0.5, sideSign: 1, leadLeg: 1, baseDur: 1.06 },
  { family: 'side_right_halfkneel', chain: 'side_halfkneel', expectedSpinRad: -Math.PI * 0.5, sideSign: -1, leadLeg: 0, baseDur: 1.06 },
  { family: 'side_left_tripod_rise', chain: 'side_tripod', expectedSpinRad: Math.PI * 0.48, sideSign: 1, leadLeg: 1, baseDur: 1.02 },
  { family: 'side_right_tripod_rise', chain: 'side_tripod', expectedSpinRad: -Math.PI * 0.48, sideSign: -1, leadLeg: 0, baseDur: 1.02 },
];

const ARM_LAYOUTS: EntryArmLayout[] = ['wide', 'overhead', 'tucked'];
const EFFORTS: EffortStyle[] = ['athletic', 'steady', 'heavy_brace'];

function buildVariantLibrary(): ReviveVariant[] {
  const list: ReviveVariant[] = [];
  let id = 1;
  for (const fam of FAMILIES) {
    for (const armLayout of ARM_LAYOUTS) {
      for (const effort of EFFORTS) {
        const isProne = Math.abs(fam.expectedSpinRad) >= 2.2;
        const isSupine = Math.abs(fam.expectedSpinRad) < 0.7;
        const isSide = !isProne && !isSupine;

        // Posisi tangan awal realistis dalam ruang panggul (+X=kiri-supine, +Y=atas, +Z=arah kaki, -Z=arah kepala)
        // Catatan: saat tengkurap (`spin = ±π`), lengan kiri anatomis berada di `-X`, kanan di `+X`.
        const xFlip = isProne ? -1 : 1;
        let hL: [number, number, number];
        let hR: [number, number, number];
        if (armLayout === 'wide') {
          hL = [0.54 * xFlip, 0.06, -0.24];
          hR = [-0.54 * xFlip, 0.06, -0.24];
        } else if (armLayout === 'overhead') {
          hL = [0.24 * xFlip, 0.07, -0.74];
          hR = [-0.26 * xFlip, 0.07, -0.70];
        } else {
          hL = [0.24 * xFlip, 0.08, 0.04];
          hR = [-0.24 * xFlip, 0.08, 0.04];
        }

        if (isSide) {
          // Saat miring kiri (`sideSign = +1`), dada menghadap +X -> kedua tangan cenderung di depan dada (+X)
          const s = fam.sideSign;
          hL = [s * (armLayout === 'wide' ? 0.34 : 0.22), 0.06, armLayout === 'overhead' ? -0.62 : -0.18];
          hR = [s * (armLayout === 'tucked' ? 0.26 : 0.42), 0.14, armLayout === 'overhead' ? -0.56 : -0.12];
        }

        // Khusus `prone_roll_side_rise`, lebih disukai bila tangan berada jauh di atas kepala/lebar sehingga guling 90° lebih hemat otot
        if (fam.family === 'prone_roll_side_rise' && armLayout === 'overhead') {
          hL = [-0.20, 0.06, -0.78];
          hR = [0.32, 0.06, -0.68];
        }

        const bendL =
          effort === 'athletic'
            ? (fam.leadLeg === 0 ? 0.50 : 0.24)
            : effort === 'steady'
            ? (fam.leadLeg === 0 ? 0.28 : 0.16)
            : 0.08;
        const bendR =
          effort === 'athletic'
            ? (fam.leadLeg === 1 ? 0.50 : 0.24)
            : effort === 'steady'
            ? (fam.leadLeg === 1 ? 0.28 : 0.16)
            : 0.08;

        const zFootL = 0.86 - bendL * 0.36;
        const zFootR = 0.86 - bendR * 0.36;
        const latFoot = effort === 'heavy_brace' ? 0.22 : effort === 'steady' ? 0.15 : 0.11;

        const durScale =
          fam.baseDur * (effort === 'athletic' ? 0.88 : effort === 'steady' ? 1.02 : 1.22);
        const stanceSpread = effort === 'heavy_brace' ? 1.32 : effort === 'steady' ? 1.12 : 0.98;
        const kneeBrace = effort === 'heavy_brace' ? 1.0 : effort === 'steady' ? 0.62 : 0.18;
        const comLeanBias = effort === 'heavy_brace' ? 0.16 : effort === 'steady' ? 0.08 : 0.02;
        const armGatherStagger = armLayout === 'overhead' ? 0.08 : armLayout === 'wide' ? 0.05 : 0.02;
        const armGatherLift = armLayout === 'overhead' ? 0.06 : armLayout === 'wide' ? 0.035 : 0.015;
        const exitYawOffset =
          effort === 'heavy_brace'
            ? (fam.leadLeg === 0 ? 0.18 : -0.18)
            : effort === 'steady'
            ? (fam.leadLeg === 0 ? 0.06 : -0.06)
            : 0;

        list.push({
          id,
          name: `${fam.family}#${armLayout}_${effort}`,
          family: fam.family,
          chain: fam.chain,
          armLayout,
          effort,
          expectedSpinRad: fam.expectedSpinRad,
          sideSign: fam.sideSign,
          leadLeg: fam.leadLeg,
          durScale,
          stanceSpread,
          kneeBrace,
          comLeanBias,
          armGatherStagger,
          armGatherLift,
          exitYawOffset,
          entryHandL: hL,
          entryHandR: hR,
          entryFootL: [latFoot * xFlip, 0.05, zFootL],
          entryFootR: [-latFoot * xFlip, 0.05, zFootR],
          entryKneeBendL: bendL,
          entryKneeBendR: bendR,
        });
        id++;
      }
    }
  }
  return list;
}

/** 108 Variasi Get-Up Biomekanis Siap Motion-Matching */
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
  // `heading` = arah pelvis -> kaki (`+Z` saat telentang; `-Z` saat tengkurap)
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
 * Menghitung skor Motion-Matching terkalibrasi (`0..100%`) terhadap seluruh 108 variasi,
 * lalu memilih variasi paling efisien secara biomekanis dan paling dekat dengan pose istirahat ragdoll.
 */
export function selectBestReviveVariant(
  features: RagdollPoseFeatures,
  recentIds: number[]
): { variant: ReviveVariant; score: number; evaluatedCount: number } {
  const scored: Array<{ variant: ReviveVariant; cost: number; score: number }> = [];

  for (let i = 0; i < REVIVE_VARIANTS.length; i++) {
    const v = REVIVE_VARIANTS[i];
    // 1) Kecocokan orientasi dada (`spinRad` — memisahkan telentang, miring kiri, miring kanan, & tengkurap secara akurat)
    const spinErr = Math.abs(wrapRad(features.spinRad - v.expectedSpinRad)) / Math.PI; // 0..1

    // 2) Jarak rata-rata kedua tangan dari pose masuk variasi (meter)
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
    const handErr = (dHL + dHR) * 0.5;

    // 3) Jarak rata-rata kedua kaki & kesamaan tekukan lutut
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
    const footErr = (dFL + dFR) * 0.5;
    const bendErr = (Math.abs(features.kneeBendL - v.entryKneeBendL) + Math.abs(features.kneeBendR - v.entryKneeBendR)) * 0.5;

    // Penalti ringan anti-repetisi (hanya menggeser pemenang bila ada kandidat lain yang sama-sama cocok)
    const repeatIdx = recentIds.indexOf(v.id);
    const repeatPenalty = repeatIdx >= 0 ? 0.14 / (repeatIdx + 1) : 0;

    // Bonus efisiensi biomekanis: guling ke satu siku/pinggul (`tech_stand`, `shinbox`, `halfkneel`) lebih hemat tenaga otot
    // dibanding dorongan dua tangan simetris dari belakang (`supine_dual_squat`) sehingga muncul lebih sering & variatif!
    const effortBias = v.chain === 'supine_dual_squat' ? 0.10 : 0.0;

    // Biaya total ternormalisasi (0 = identik persis, ~0.25 = sangat cocok, >1.5 = orientasi berbeda)
    const cost =
      spinErr * 3.4 +
      handErr * 0.85 +
      footErr * 0.70 +
      bendErr * 0.55 +
      effortBias +
      repeatPenalty;

    const score = Math.round(100 * Math.exp(-cost * 0.52));
    scored.push({ variant: v, cost, score });
  }

  scored.sort((a, b) => a.cost - b.cost);

  const bestCost = scored[0].cost;
  let poolEnd = 1;
  while (poolEnd < Math.min(3, scored.length) && scored[poolEnd].cost <= bestCost + 0.08) {
    poolEnd++;
  }
  const pick = scored[Math.floor(Math.random() * poolEnd)];
  return {
    variant: pick.variant,
    score: pick.score,
    evaluatedCount: REVIVE_VARIANTS.length,
  };
}
