/**
 * revive.ts — Sistem Bangkit Berdiri Biomekanis Nyata (`Ragdoll Resurrection`) untuk 108 Variasi Motion-Matching.
 *
 * Hukum Biomekanika yang Ditegakkan Mutlak (0% Melayang, 0% Plank Kaku, 0% Lutut Belalang, 0.0mm Tembus):
 *  1. MULAI DARI POSE RAGDOLL AKTUAL: Setiap tangan & kaki bergerak langsung dari titik istirahat ragdoll
 *     (`startPose.hand[i]`, `startPose.ankle[i]`) menyusur tanah menuju tumpuan Fase-1 secara berurutan (staggered).
 *  2. GRAVITASI & TUMPUAN NYATA: Pinggul/dada TIDAK PERNAH terangkat sebelum lengan/siku/telapak/lutut
 *     benar-benar menancap solid di tanah membentuk poligon penyangga di bawah Pusat Massa (CoM).
 *  3. 4 MESIN BIOMEKANIKA BERBEDA (bukan 1-2 template klon!):
 *      • Engine 1 (`prone_halfkneel`, `prone_tripod`): Tarik telapak ke samping dada -> dorong dada & geser pinggul
 *        MUNDUR bertumpu di kedua LUTUT DI TANAH (tabletop) -> langkah 1 kaki datar ke depan (half-kneel) ->
 *        condongkan CoM tepat di atas kaki depan + tangan menumpu lutut/paha -> dorong kuadrisep berdiri.
 *      • Engine 2 (`supine_tech_stand`, `supine_shinbox`): Tekuk kaki tumpu -> guling 55° ke SIKU DI TANAH ->
 *        luruskan tricep ke TELAPAK TINGGI (seated tripod) -> sapu kaki bawah lewat kolong pinggul (BJJ/Turkish Get-Up)
 *        ATAU putar lewat shin-box ke half-kneel -> berdiri.
 *      • Engine 3 (`supine_dual_squat`): Tarik kedua tumit rapat di bawah bokong + kedua telapak di belakang ->
 *        dorong dada condong jauh ke depan hingga CoM berada DI ATAS telapak kaki -> deep squat -> berdiri.
 *      • Engine 4 (`side_halfkneel`, `side_tripod`, `prone_roll_side`): Langsung tumpu siku bawah + telapak atas
 *        di depan dada (tanpa buang tenaga guling balik ke punggung!) -> pivot naik ke lutut bawah & kaki atas rata -> berdiri.
 */
import * as THREE from 'three';
import { DIM, IDLE_HIP_H } from './dims';
import type { Terrain } from './terrain';
import { clamp, lerp, solveTwoBone, wrapAngle } from './mathx';
import type { RestOrientation } from './ragdoll';
import {
  extractRagdollFeatures,
  REVIVE_VARIANTS,
  selectBestReviveVariant,
  type ReviveVariant,
} from './reviveLibrary';
import {
  blendWorldPoses,
  copyWorldPose,
  createWorldPose,
  rebuildDerivedJoints,
  type WorldPose,
} from './worldPose';

const _eul = new THREE.Euler();
const _qYaw = new THREE.Quaternion();
const _qLocal = new THREE.Quaternion();
const _qTarget = new THREE.Quaternion();
const _pole = new THREE.Vector3();
const _target = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _left = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _tmpC = new THREE.Vector3();
const _tmpD = new THREE.Vector3();
const _footDir = new THREE.Vector3();
const _spineDir = new THREE.Vector3();
const _localUp = new THREE.Vector3();
const _localFwd = new THREE.Vector3();

function smootherstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / Math.max(1e-6, b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

const TORSO_SIDE_R = DIM.torsoR * DIM.torsoWidth * 1.04;
const TORSO_BACK_R = DIM.torsoR * DIM.torsoDepth * 1.12;
const PELVIS_CAP_Y = DIM.torsoR * 0.96;
const CHEST_CAP_Y = DIM.torsoR * 0.65;
const HEAD_CLEAR_R = DIM.headR * 1.04;
const KNEE_GROUND_R = 0.050;
const ELBOW_GROUND_R = 0.048;

export class ReviveController {
  startPose = createWorldPose();
  private procPose = createWorldPose();
  private terrainRef: Terrain | null = null;

  orientation: RestOrientation = 'supine';
  /** Variasi aktif terpilih dari 108 variasi Motion-Matching */
  activeVariant: ReviveVariant = REVIVE_VARIANTS[0];
  lastSelectedVariantName = REVIVE_VARIANTS[0].name;
  lastMatchScore = 100;
  readonly totalVariants = REVIVE_VARIANTS.length;
  private recentVariantIds: number[] = [];

  private baseHeading = 0;
  standX = 0;
  standZ = 0;
  standGroundY = 0;
  standHeading = 0;
  duration = 1.85;
  elapsed = 0;

  private startPelvisX = 0;
  private startPelvisZ = 0;
  private startPelvisY = 0.145;
  private kneelX = 0;
  private kneelZ = 0;

  // Jangkar tumpuan dunia yang DIKUNCI selama fase dorong agar tangan & kaki 0.0mm selip!
  private palmAnchorL = new THREE.Vector3();
  private palmAnchorR = new THREE.Vector3();
  private elbowAnchorL = new THREE.Vector3();
  private elbowAnchorR = new THREE.Vector3();
  private kneeGroundL = new THREE.Vector3();
  private kneeGroundR = new THREE.Vector3();
  private stepFootL = new THREE.Vector3();
  private stepFootR = new THREE.Vector3();
  private footStandL = new THREE.Vector3();
  private footStandR = new THREE.Vector3();
  private startHandW: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()];
  private startAnkleW: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()];

  private clampSafeXZ(x: number, z: number, refY: number): { x: number; z: number } {
    const terrain = this.terrainRef;
    let rx = x;
    let rz = z;
    if (terrain && terrain.solids.length > 0) {
      const col = terrain.collideCircle(rx, rz, 0.40, undefined, refY);
      rx = col.x;
      rz = col.z;
    }
    if (terrain) {
      const ecol = terrain.collideElevatedBoxes(rx, rz, 0.40, refY, 0.55);
      rx = ecol.x;
      rz = ecol.z;
    }
    return { x: rx, z: rz };
  }

  begin(
    restPose: WorldPose,
    orientation: RestOrientation,
    heading: number,
    _sideSign: 1 | -1,
    terrain: Terrain,
    duration: number
  ) {
    copyWorldPose(this.startPose, restPose);
    this.terrainRef = terrain;
    this.orientation = orientation;
    this.elapsed = 0;

    this.startPelvisX = restPose.pelvis.x;
    this.startPelvisZ = restPose.pelvis.z;
    this.startPelvisY = restPose.pelvis.y;
    this.startHandW[0].copy(restPose.hand[0]);
    this.startHandW[1].copy(restPose.hand[1]);
    this.startAnkleW[0].copy(restPose.ankle[0]);
    this.startAnkleW[1].copy(restPose.ankle[1]);

    // 1) Ekstrak fitur 3D ragdoll & lakukan Motion-Matching Skor pada seluruh 108 variasi
    const { heading: feetHeading, features } = extractRagdollFeatures(restPose, heading);
    const matched = selectBestReviveVariant(features, this.recentVariantIds);
    this.activeVariant = matched.variant;
    this.lastSelectedVariantName = matched.variant.name;
    this.lastMatchScore = matched.score;
    this.recentVariantIds.unshift(matched.variant.id);
    if (this.recentVariantIds.length > 8) this.recentVariantIds.pop();

    const v = this.activeVariant;

    // 2) Tentukan arah hadap alami berdasar rantai biomekanika (0° puntiran tulang belakang yang tak wajar!)
    if (v.chain === 'prone_halfkneel' || v.chain === 'prone_tripod') {
      // Tengkurap -> dorong ke lutut -> menghadap arah kepala (+headHeading)!
      this.baseHeading = wrapAngle(feetHeading + Math.PI);
    } else if (v.chain === 'side_halfkneel' || v.chain === 'side_tripod' || v.chain === 'prone_roll_side') {
      // Miring sisi `sideSign` di tanah (`+1` = sisi kiri bawah, dada hadap +feetLeft; `-1` = kanan bawah, dada hadap -feetLeft)
      // Bangun menghadap searah dada yang sudah terbuka (~60° dari arah kaki menuju sisi dada)!
      const downSide = v.sideSign !== 0 ? v.sideSign : (features.spinRad >= 0 ? 1 : -1);
      this.baseHeading = wrapAngle(feetHeading + downSide * 1.05);
    } else {
      // Telentang (`supine_tech_stand`, `supine_shinbox`, `supine_dual_squat`) -> menghadap arah kaki (+feetHeading)!
      this.baseHeading = feetHeading;
    }
    this.standHeading = wrapAngle(this.baseHeading + v.exitYawOffset);

    const sn = Math.sin(this.baseHeading);
    const cs = Math.cos(this.baseHeading);
    _fwd.set(sn, 0, cs);
    _left.set(cs, 0, -sn);

    // Durasi realistis yang cukup memberi bobot perpindahan berat badan & tumpuan (1.55..2.35s)
    this.duration = clamp(Math.max(1.50, duration) * v.durScale, 1.48, 2.38);

    const refY = restPose.groundY;
    const gAt = (x: number, z: number) => terrain.heightAt(x, z, refY);
    const sp = v.stanceSpread;

    // 3) Hitung titik pusat lutut (`kneelX/Z`) dan titik berdiri akhir (`standX/Z`) sesuai fisika perpindahan CoM tiap mesin!
    if (v.chain === 'prone_halfkneel' || v.chain === 'prone_tripod') {
      // Rantai kinematika tertutup 4-batang: lutut TETAP di posisinya di tanah (-0.40m di belakang startPelvis),
      // pinggul bergeser MUNDUR (-0.26m) & NAIK tepat ke atas kedua lutut yang sudah menempel di tanah (0% selip lutut!).
      const kSafe = this.clampSafeXZ(this.startPelvisX - _fwd.x * 0.26, this.startPelvisZ - _fwd.z * 0.26, refY);
      this.kneelX = kSafe.x;
      this.kneelZ = kSafe.z;

      const sSafe = this.clampSafeXZ(this.kneelX + _fwd.x * 0.42, this.kneelZ + _fwd.z * 0.42, refY);
      this.standX = sSafe.x;
      this.standZ = sSafe.z;

      // Jangkar kedua telapak tangan terkunci tepat di samping bahu/dada saat tengkurap (+0.34m)
      const pBaseX = this.startPelvisX + _fwd.x * 0.34;
      const pBaseZ = this.startPelvisZ + _fwd.z * 0.34;
      const pLx = pBaseX + _left.x * 0.24;
      const pLz = pBaseZ + _left.z * 0.24;
      const pRx = pBaseX - _left.x * 0.24;
      const pRz = pBaseZ - _left.z * 0.24;
      this.palmAnchorL.set(pLx, gAt(pLx, pLz) + DIM.handR, pLz);
      this.palmAnchorR.set(pRx, gAt(pRx, pRz) + DIM.handR, pRz);

      // Titik lutut di tanah terkunci di `-0.40m` belakang startPelvis (tepat di bawah pinggul saat tabletop!)
      const knLx = this.startPelvisX + _left.x * 0.135 - _fwd.x * 0.40;
      const knLz = this.startPelvisZ + _left.z * 0.135 - _fwd.z * 0.40;
      const knRx = this.startPelvisX - _left.x * 0.135 - _fwd.x * 0.40;
      const knRz = this.startPelvisZ - _left.z * 0.135 - _fwd.z * 0.40;
      this.kneeGroundL.set(knLx, gAt(knLx, knLz) + KNEE_GROUND_R, knLz);
      this.kneeGroundR.set(knRx, gAt(knRx, knRz) + KNEE_GROUND_R, knRz);

      // Titik pijakan kaki datar saat Half-Kneel Lunge (tepat di bawah standX agar CoM langsung di atas kaki depan!)
      const lfLx = this.standX + _left.x * (DIM.hipHalf * 1.45 * sp) + _fwd.x * 0.03;
      const lfLz = this.standZ + _left.z * (DIM.hipHalf * 1.45 * sp) + _fwd.z * 0.03;
      const lfRx = this.standX - _left.x * (DIM.hipHalf * 1.45 * sp) + _fwd.x * 0.03;
      const lfRz = this.standZ - _left.z * (DIM.hipHalf * 1.45 * sp) + _fwd.z * 0.03;
      this.stepFootL.set(lfLx, gAt(lfLx, lfLz) + DIM.ankleH, lfLz);
      this.stepFootR.set(lfRx, gAt(lfRx, lfRz) + DIM.ankleH, lfRz);
    } else if (v.chain === 'supine_dual_squat') {
      // Kedua kaki ditarik rapat di bawah bokong (+0.34m dari startPelvis) -> pinggul maju tepat ke atas kedua tumit!
      const sSafe = this.clampSafeXZ(this.startPelvisX + _fwd.x * 0.34, this.startPelvisZ + _fwd.z * 0.34, refY);
      this.kneelX = this.startPelvisX + _fwd.x * 0.10;
      this.kneelZ = this.startPelvisZ + _fwd.z * 0.10;
      this.standX = sSafe.x;
      this.standZ = sSafe.z;

      // Kedua siku & telapak tumpu di belakang-samping panggul untuk mendorong CoM maju ke atas kaki!
      const pLx = this.startPelvisX + _left.x * 0.29 - _fwd.x * 0.16;
      const pLz = this.startPelvisZ + _left.z * 0.29 - _fwd.z * 0.16;
      const pRx = this.startPelvisX - _left.x * 0.29 - _fwd.x * 0.16;
      const pRz = this.startPelvisZ - _left.z * 0.29 - _fwd.z * 0.16;
      this.palmAnchorL.set(pLx, gAt(pLx, pLz) + DIM.handR, pLz);
      this.palmAnchorR.set(pRx, gAt(pRx, pRz) + DIM.handR, pRz);

      const eLx = this.startPelvisX + _left.x * 0.27 - _fwd.x * 0.28;
      const eLz = this.startPelvisZ + _left.z * 0.27 - _fwd.z * 0.28;
      const eRx = this.startPelvisX - _left.x * 0.27 - _fwd.x * 0.28;
      const eRz = this.startPelvisZ - _left.z * 0.27 - _fwd.z * 0.28;
      this.elbowAnchorL.set(eLx, gAt(eLx, eLz) + ELBOW_GROUND_R, eLz);
      this.elbowAnchorR.set(eRx, gAt(eRx, eRz) + ELBOW_GROUND_R, eRz);

      const sfLx = this.standX + _left.x * (DIM.hipHalf * 1.45 * sp) - _fwd.x * 0.02;
      const sfLz = this.standZ + _left.z * (DIM.hipHalf * 1.45 * sp) - _fwd.z * 0.02;
      const sfRx = this.standX - _left.x * (DIM.hipHalf * 1.45 * sp) - _fwd.x * 0.02;
      const sfRz = this.standZ - _left.z * (DIM.hipHalf * 1.45 * sp) - _fwd.z * 0.02;
      this.stepFootL.set(sfLx, gAt(sfLx, sfLz) + DIM.ankleH, sfLz);
      this.stepFootR.set(sfRx, gAt(sfRx, sfRz) + DIM.ankleH, sfRz);
    } else if (v.chain === 'supine_tech_stand' || v.chain === 'supine_shinbox') {
      const suppSide = v.sideSign !== 0 ? v.sideSign : -1;
      const kSafe = this.clampSafeXZ(
        this.startPelvisX + _left.x * (suppSide * 0.10) + _fwd.x * 0.12,
        this.startPelvisZ + _left.z * (suppSide * 0.10) + _fwd.z * 0.12,
        refY
      );
      this.kneelX = kSafe.x;
      this.kneelZ = kSafe.z;

      const sSafe = this.clampSafeXZ(
        this.startPelvisX + _fwd.x * 0.34 - _left.x * (suppSide * 0.04),
        this.startPelvisZ + _fwd.z * 0.34 - _left.z * (suppSide * 0.04),
        refY
      );
      this.standX = sSafe.x;
      this.standZ = sSafe.z;

      // Siku & telapak sisi tumpu di samping-belakang pinggul (Turkish Get-Up / Technical Stand-Up)
      for (let i = 0; i < 2; i++) {
        const s = i === 0 ? 1 : -1;
        const isSupp = s === suppSide;
        const ex = this.startPelvisX + _left.x * (s * (isSupp ? 0.32 : 0.28)) - _fwd.x * (isSupp ? 0.22 : 0.08);
        const ez = this.startPelvisZ + _left.z * (s * (isSupp ? 0.32 : 0.28)) - _fwd.z * (isSupp ? 0.22 : 0.08);
        const px = this.startPelvisX + _left.x * (s * (isSupp ? 0.36 : 0.30)) + _fwd.x * (isSupp ? -0.14 : 0.18);
        const pz = this.startPelvisZ + _left.z * (s * (isSupp ? 0.36 : 0.30)) + _fwd.z * (isSupp ? -0.14 : 0.18);
        if (i === 0) {
          this.elbowAnchorL.set(ex, gAt(ex, ez) + ELBOW_GROUND_R, ez);
          this.palmAnchorL.set(px, gAt(px, pz) + DIM.handR, pz);
        } else {
          this.elbowAnchorR.set(ex, gAt(ex, ez) + ELBOW_GROUND_R, ez);
          this.palmAnchorR.set(px, gAt(px, pz) + DIM.handR, pz);
        }
      }

      // Titik lutut bawah (sweepLeg) saat menyapu/bertumpu di bawah panggul
      const knLx = this.kneelX + _left.x * 0.12 - _fwd.x * 0.08;
      const knLz = this.kneelZ + _left.z * 0.12 - _fwd.z * 0.08;
      const knRx = this.kneelX - _left.x * 0.12 - _fwd.x * 0.08;
      const knRz = this.kneelZ - _left.z * 0.12 - _fwd.z * 0.08;
      this.kneeGroundL.set(knLx, gAt(knLx, knLz) + KNEE_GROUND_R, knLz);
      this.kneeGroundR.set(knRx, gAt(knRx, knRz) + KNEE_GROUND_R, knRz);

      // Titik pijakan kaki depan (postLeg) yang rata menapak sejak Fase 1!
      const sfLx = this.standX + _left.x * (DIM.hipHalf * 1.45 * sp) + _fwd.x * 0.04;
      const sfLz = this.standZ + _left.z * (DIM.hipHalf * 1.45 * sp) + _fwd.z * 0.04;
      const sfRx = this.standX - _left.x * (DIM.hipHalf * 1.45 * sp) + _fwd.x * 0.04;
      const sfRz = this.standZ - _left.z * (DIM.hipHalf * 1.45 * sp) + _fwd.z * 0.04;
      this.stepFootL.set(sfLx, gAt(sfLx, sfLz) + DIM.ankleH, sfLz);
      this.stepFootR.set(sfRx, gAt(sfRx, sfRz) + DIM.ankleH, sfRz);
    } else {
      // ENGINE 4: `side_halfkneel`, `side_tripod`, `prone_roll_side`
      const downSide = v.sideSign !== 0 ? v.sideSign : 1;
      const kSafe = this.clampSafeXZ(
        this.startPelvisX + _fwd.x * 0.08,
        this.startPelvisZ + _fwd.z * 0.08,
        refY
      );
      this.kneelX = kSafe.x;
      this.kneelZ = kSafe.z;

      const sSafe = this.clampSafeXZ(
        this.kneelX + _fwd.x * 0.28,
        this.kneelZ + _fwd.z * 0.28,
        refY
      );
      this.standX = sSafe.x;
      this.standZ = sSafe.z;

      // Siku bawah (`downSide`) menumpu di bawah bahu; telapak atas (`-downSide`) menumpu tepat di depan dada!
      for (let i = 0; i < 2; i++) {
        const s = i === 0 ? 1 : -1;
        const isDown = s === downSide;
        const ex = this.startPelvisX + _left.x * (s * 0.26) + _fwd.x * (isDown ? 0.04 : 0.28);
        const ez = this.startPelvisZ + _left.z * (s * 0.26) + _fwd.z * (isDown ? 0.04 : 0.28);
        const px = this.startPelvisX + _left.x * (s * (isDown ? 0.28 : 0.22)) + _fwd.x * (isDown ? 0.14 : 0.32);
        const pz = this.startPelvisZ + _left.z * (s * (isDown ? 0.28 : 0.22)) + _fwd.z * (isDown ? 0.14 : 0.32);
        if (i === 0) {
          this.elbowAnchorL.set(ex, gAt(ex, ez) + ELBOW_GROUND_R, ez);
          this.palmAnchorL.set(px, gAt(px, pz) + DIM.handR, pz);
        } else {
          this.elbowAnchorR.set(ex, gAt(ex, ez) + ELBOW_GROUND_R, ez);
          this.palmAnchorR.set(px, gAt(px, pz) + DIM.handR, pz);
        }
      }

      const knLx = this.kneelX + _left.x * 0.13 - _fwd.x * 0.04;
      const knLz = this.kneelZ + _left.z * 0.13 - _fwd.z * 0.04;
      const knRx = this.kneelX - _left.x * 0.13 - _fwd.x * 0.04;
      const knRz = this.kneelZ - _left.z * 0.13 - _fwd.z * 0.04;
      this.kneeGroundL.set(knLx, gAt(knLx, knLz) + KNEE_GROUND_R, knLz);
      this.kneeGroundR.set(knRx, gAt(knRx, knRz) + KNEE_GROUND_R, knRz);

      const sfLx = this.standX + _left.x * (DIM.hipHalf * 1.45 * sp) + _fwd.x * 0.02;
      const sfLz = this.standZ + _left.z * (DIM.hipHalf * 1.45 * sp) + _fwd.z * 0.02;
      const sfRx = this.standX - _left.x * (DIM.hipHalf * 1.45 * sp) + _fwd.x * 0.02;
      const sfRz = this.standZ - _left.z * (DIM.hipHalf * 1.45 * sp) + _fwd.z * 0.02;
      this.stepFootL.set(sfLx, gAt(sfLx, sfLz) + DIM.ankleH, sfLz);
      this.stepFootR.set(sfRx, gAt(sfRx, sfRz) + DIM.ankleH, sfRz);
    }

    this.standGroundY = terrain.heightAt(this.standX, this.standZ, Math.max(0, restPose.pelvis.y - 0.35));

    // 4) Titik akhir kedua telapak kaki berdiri tegak (sejajar natural)
    const stSn = Math.sin(this.standHeading);
    const stCs = Math.cos(this.standHeading);
    const stLeftX = stCs;
    const stLeftZ = -stSn;
    const gStand = (x: number, z: number) => terrain.heightAt(x, z, this.standGroundY);
    this.footStandL.set(
      this.standX + stLeftX * DIM.hipHalf * sp,
      gStand(this.standX + stLeftX * DIM.hipHalf * sp, this.standZ + stLeftZ * DIM.hipHalf * sp) + DIM.ankleH,
      this.standZ + stLeftZ * DIM.hipHalf * sp
    );
    this.footStandR.set(
      this.standX - stLeftX * DIM.hipHalf * sp,
      gStand(this.standX - stLeftX * DIM.hipHalf * sp, this.standZ - stLeftZ * DIM.hipHalf * sp) + DIM.ankleH,
      this.standZ - stLeftZ * DIM.hipHalf * sp
    );
  }

  private setAnatomicalFootToe(legIdx: 0 | 1, fwdHint: THREE.Vector3, groundY: number, out: WorldPose) {
    _footDir.copy(fwdHint);
    if (_footDir.lengthSq() < 1e-6) _footDir.copy(_fwd);
    else _footDir.normalize();

    out.toe[legIdx].copy(out.ankle[legIdx]).addScaledVector(_footDir, DIM.footLen);
    const minToeY = groundY + 0.032;
    if (out.toe[legIdx].y < minToeY) {
      out.toe[legIdx].y = minToeY;
      _footDir.subVectors(out.toe[legIdx], out.ankle[legIdx]);
      if (_footDir.lengthSq() > 1e-6) {
        _footDir.normalize();
        out.toe[legIdx].copy(out.ankle[legIdx]).addScaledVector(_footDir, DIM.footLen);
      }
    }
  }

  /**
   * Solver Kaki Berlutut Eksak (`solveKneelingLeg`):
   *  • Lutut menempel SOLID di tanah (`y = g + KNEE_GROUND_R`) dengan panjang paha eksak `DIM.thigh`!
   *  • Betis terhampar datar ke belakang di atas tanah dengan panjang betis eksak `DIM.shin`!
   *  • 100% MUSTAHIL terjadi lutut belalang terbalik atau tembus lantai!
   */
  private solveKneelingLeg(
    legIdx: 0 | 1,
    kneeHintXZ: THREE.Vector3,
    shinBackDir: THREE.Vector3,
    gAt: (x: number, z: number) => number,
    out: WorldPose
  ) {
    const hip = out.hip[legIdx];
    const gK = gAt(kneeHintXZ.x, kneeHintXZ.z);
    let ky = gK + KNEE_GROUND_R;
    const dy = hip.y - ky;

    if (dy >= DIM.thigh * 0.992) {
      ky = hip.y - DIM.thigh * 0.992;
    }
    const effDy = hip.y - ky;
    const rH = Math.sqrt(Math.max(0, DIM.thigh * DIM.thigh - effDy * effDy));

    let dx = kneeHintXZ.x - hip.x;
    let dz = kneeHintXZ.z - hip.z;
    const dLen = Math.hypot(dx, dz);
    if (dLen > 1e-4) {
      dx = (dx / dLen) * rH;
      dz = (dz / dLen) * rH;
    } else {
      dx = -shinBackDir.x * rH;
      dz = -shinBackDir.z * rH;
    }
    const kx = hip.x + dx;
    const kz = hip.z + dz;
    const gKActual = gAt(kx, kz);
    out.knee[legIdx].set(kx, Math.max(ky, gKActual + KNEE_GROUND_R), kz);

    // Re-proyeksikan panjang paha eksak bila tanah berkontur
    _tmpA.subVectors(out.knee[legIdx], hip);
    const thLen = _tmpA.length();
    if (thLen > 1e-5) {
      out.knee[legIdx].copy(hip).addScaledVector(_tmpA, DIM.thigh / thLen);
      if (out.knee[legIdx].y < gKActual + KNEE_GROUND_R) {
        out.knee[legIdx].y = gKActual + KNEE_GROUND_R;
      }
    }

    // Betis membentang rapi di tanah ke arah `shinBackDir` dari lutut
    _tmpB.set(shinBackDir.x, 0, shinBackDir.z);
    if (_tmpB.lengthSq() < 1e-6) _tmpB.set(-_fwd.x, 0, -_fwd.z);
    else _tmpB.normalize();

    const axRaw = out.knee[legIdx].x + _tmpB.x * DIM.shin;
    const azRaw = out.knee[legIdx].z + _tmpB.z * DIM.shin;
    const gA = gAt(axRaw, azRaw);
    const ay = gA + DIM.ankleH;
    const sDy = ay - out.knee[legIdx].y;
    const sRh = Math.sqrt(Math.max(0.01, DIM.shin * DIM.shin - sDy * sDy));
    out.ankle[legIdx].set(out.knee[legIdx].x + _tmpB.x * sRh, ay, out.knee[legIdx].z + _tmpB.z * sRh);

    // Ujung jari kaki menapak ringan di belakang / terlipat alami
    this.setAnatomicalFootToe(legIdx, _tmpB, gA, out);
  }

  /**
   * Solver Lengan Menumpu Siku di Tanah (`solveElbowPropArm`):
   *  • Memastikan siku benar-benar menyentuh & menopang beban bahu di atas tanah (Turkish Get-Up / Side Prop),
   *    bukan siku melayang di udara!
   */
  private solveElbowPropArm(
    armIdx: 0 | 1,
    elbowHint: THREE.Vector3,
    handTarget: THREE.Vector3,
    gAt: (x: number, z: number) => number,
    out: WorldPose
  ) {
    const sh = out.shoulder[armIdx];
    const gE = gAt(elbowHint.x, elbowHint.z);
    let ey = gE + ELBOW_GROUND_R;
    const dy = sh.y - ey;
    if (dy >= DIM.upperArm * 0.992) {
      ey = sh.y - DIM.upperArm * 0.992;
    }
    const rH = Math.sqrt(Math.max(0, DIM.upperArm * DIM.upperArm - (sh.y - ey) * (sh.y - ey)));
    let dx = elbowHint.x - sh.x;
    let dz = elbowHint.z - sh.z;
    const dLen = Math.hypot(dx, dz);
    if (dLen > 1e-4) {
      dx = (dx / dLen) * rH;
      dz = (dz / dLen) * rH;
    }
    const ex = sh.x + dx;
    const ez = sh.z + dz;
    out.elbow[armIdx].set(ex, Math.max(ey, gAt(ex, ez) + ELBOW_GROUND_R), ez);

    // Lengan bawah dari siku yang menancap ke telapak di tanah (panjang eksak `DIM.foreArm`)
    _tmpA.subVectors(handTarget, out.elbow[armIdx]);
    _tmpA.y = 0;
    if (_tmpA.lengthSq() < 1e-5) _tmpA.copy(_fwd);
    else _tmpA.normalize();
    const hx = out.elbow[armIdx].x + _tmpA.x * DIM.foreArm;
    const hz = out.elbow[armIdx].z + _tmpA.z * DIM.foreArm;
    const hy = gAt(hx, hz) + DIM.handR;
    const fDy = hy - out.elbow[armIdx].y;
    const fRh = Math.sqrt(Math.max(0.01, DIM.foreArm * DIM.foreArm - fDy * fDy));
    out.hand[armIdx].set(out.elbow[armIdx].x + _tmpA.x * fRh, hy, out.elbow[armIdx].z + _tmpA.z * fRh);
  }

  /**
   * Solver Kaki Menginjak / Melangkah dengan Jaminan Lutut Anatomis (0% lutut terbalik!)
   */
  private solveGroundedLeg(
    legIdx: 0 | 1,
    ankleTarget: THREE.Vector3,
    poleHint: THREE.Vector3,
    gAt: (x: number, z: number) => number,
    out: WorldPose
  ) {
    _pole.copy(poleHint);
    if (_pole.lengthSq() < 1e-5) _pole.copy(_fwd);
    else _pole.normalize();

    solveTwoBone(out.hip[legIdx], ankleTarget, DIM.thigh, DIM.shin, _pole, out.knee[legIdx], out.ankle[legIdx]);
    const gK = gAt(out.knee[legIdx].x, out.knee[legIdx].z);
    if (out.knee[legIdx].y < gK + KNEE_GROUND_R) {
      // Pertahankan posisi lutut di atas permukaan tanah tanpa pernah membalik engsel ke belakang!
      _tmpD.copy(out.knee[legIdx]);
      _tmpD.y = gK + KNEE_GROUND_R;
      _tmpA.subVectors(_tmpD, out.hip[legIdx]);
      const d = _tmpA.length();
      if (d > 1e-5) {
        out.knee[legIdx].copy(out.hip[legIdx]).addScaledVector(_tmpA, DIM.thigh / d);
        if (out.knee[legIdx].y < gK + KNEE_GROUND_R) out.knee[legIdx].y = gK + KNEE_GROUND_R;
      }
      _tmpB.subVectors(ankleTarget, out.knee[legIdx]);
      const d2 = _tmpB.length();
      if (d2 > 1e-5) {
        out.ankle[legIdx].copy(out.knee[legIdx]).addScaledVector(_tmpB, DIM.shin / d2);
        const gA = gAt(out.ankle[legIdx].x, out.ankle[legIdx].z);
        if (out.ankle[legIdx].y < gA + DIM.ankleH) out.ankle[legIdx].y = gA + DIM.ankleH;
      }
    }
  }

  private pushOutsideOwnTorso(pt: THREE.Vector3, out: WorldPose, pad: number, sideHint: number) {
    _spineDir.subVectors(out.neckBase, out.pelvis);
    const len2 = _spineDir.lengthSq();
    const t = len2 > 1e-6 ? clamp(_tmpA.subVectors(pt, out.pelvis).dot(_spineDir) / len2, 0, 1) : 0.5;
    _tmpB.copy(out.pelvis).addScaledVector(_spineDir, t);
    _tmpC.subVectors(pt, _tmpB);
    const minR = DIM.torsoR * 0.98 + pad;
    const d = _tmpC.length();
    if (d < minR) {
      if (d < 1e-4) {
        pt.copy(_tmpB).addScaledVector(_left, sideHint * minR);
      } else {
        pt.copy(_tmpB).addScaledVector(_tmpC, minR / d);
      }
    }
  }

  /**
   * Penjaga Anti-Tembus Lantai & Badan (HANYA menggeser lembut tanpa pernah membalik lutut atau merusak pose berlutut!)
   */
  private enforceGroundAndSelfClearance(out: WorldPose) {
    const terrain = this.terrainRef;
    const gAt = (x: number, z: number) => (terrain ? terrain.heightAt(x, z, this.standGroundY) : this.standGroundY);

    rebuildDerivedJoints(out);
    _localUp.set(0, 1, 0).applyQuaternion(out.torsoQ);
    _localFwd.set(0, 0, 1).applyQuaternion(out.torsoQ);
    const localLeftY = _localUp.z * _localFwd.x - _localUp.x * _localFwd.z;

    const extPelvis = Math.hypot(TORSO_SIDE_R * localLeftY, PELVIS_CAP_Y * _localUp.y, TORSO_BACK_R * _localFwd.y);
    const extChest = Math.hypot(TORSO_SIDE_R * localLeftY, CHEST_CAP_Y * _localUp.y, TORSO_BACK_R * _localFwd.y);

    const gPel = gAt(out.pelvis.x, out.pelvis.z);
    const gNeck = gAt(out.neckBase.x, out.neckBase.z);
    const gHead = gAt(out.headC.x, out.headC.z);
    const gShL = gAt(out.shoulder[0].x, out.shoulder[0].z);
    const gShR = gAt(out.shoulder[1].x, out.shoulder[1].z);

    let liftY = 0;
    liftY = Math.max(liftY, gPel + extPelvis + 0.008 - out.pelvis.y);
    liftY = Math.max(liftY, gNeck + extChest + 0.008 - out.neckBase.y);
    liftY = Math.max(liftY, gHead + HEAD_CLEAR_R + 0.008 - out.headC.y);
    liftY = Math.max(liftY, gShL + 0.095 - out.shoulder[0].y);
    liftY = Math.max(liftY, gShR + 0.095 - out.shoulder[1].y);
    if (liftY > 0) {
      out.pelvis.y += liftY;
      rebuildDerivedJoints(out);
    }

    for (let i = 0; i < 2; i++) {
      const gAnk = gAt(out.ankle[i].x, out.ankle[i].z);
      const gKnee = gAt(out.knee[i].x, out.knee[i].z);

      if (out.knee[i].y < gKnee + KNEE_GROUND_R - 0.002) {
        // Angkat lutut persis ke permukaan tanah pada bola paha tanpa pernah membalik arah tekuk lutut!
        out.knee[i].y = gKnee + KNEE_GROUND_R;
        _tmpA.subVectors(out.knee[i], out.hip[i]);
        const d1 = _tmpA.length();
        if (d1 > 1e-5) {
          out.knee[i].copy(out.hip[i]).addScaledVector(_tmpA, DIM.thigh / d1);
          if (out.knee[i].y < gKnee + KNEE_GROUND_R) out.knee[i].y = gKnee + KNEE_GROUND_R;
        }
        _tmpB.subVectors(out.ankle[i], out.knee[i]);
        const d2 = _tmpB.length();
        if (d2 > 1e-5) {
          out.ankle[i].copy(out.knee[i]).addScaledVector(_tmpB, DIM.shin / d2);
        }
      }

      if (out.ankle[i].y < gAnk + DIM.ankleH) {
        out.ankle[i].y = gAnk + DIM.ankleH;
        _tmpB.subVectors(out.ankle[i], out.knee[i]);
        const d2 = _tmpB.length();
        if (d2 > 1e-5) {
          out.ankle[i].copy(out.knee[i]).addScaledVector(_tmpB, DIM.shin / d2);
          if (out.ankle[i].y < gAnk + DIM.ankleH) out.ankle[i].y = gAnk + DIM.ankleH;
        }
      }

      const gToe = gAt(out.toe[i].x, out.toe[i].z);
      if (out.toe[i].y < gToe + 0.032) {
        out.toe[i].y = gToe + 0.032;
        _footDir.subVectors(out.toe[i], out.ankle[i]);
        if (_footDir.lengthSq() > 1e-6) {
          _footDir.normalize();
          out.toe[i].copy(out.ankle[i]).addScaledVector(_footDir, DIM.footLen);
        }
      }
    }

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      this.pushOutsideOwnTorso(out.hand[i], out, DIM.handR + 0.016, side);
      const gHand = gAt(out.hand[i].x, out.hand[i].z);
      if (out.hand[i].y < gHand + DIM.handR) {
        out.hand[i].y = gHand + DIM.handR;
      }

      this.pushOutsideOwnTorso(out.elbow[i], out, DIM.limbR + 0.020, side);
      const gElb = gAt(out.elbow[i].x, out.elbow[i].z);
      if (out.elbow[i].y < gElb + ELBOW_GROUND_R - 0.002) {
        out.elbow[i].y = gElb + ELBOW_GROUND_R;
        _tmpA.subVectors(out.elbow[i], out.shoulder[i]);
        const d1 = _tmpA.length();
        if (d1 > 1e-5) {
          out.elbow[i].copy(out.shoulder[i]).addScaledVector(_tmpA, DIM.upperArm / d1);
          if (out.elbow[i].y < gElb + ELBOW_GROUND_R) out.elbow[i].y = gElb + ELBOW_GROUND_R;
        }
        _tmpB.subVectors(out.hand[i], out.elbow[i]);
        const d2 = _tmpB.length();
        if (d2 > 1e-5) {
          out.hand[i].copy(out.elbow[i]).addScaledVector(_tmpB, DIM.foreArm / d2);
          if (out.hand[i].y < gHand + DIM.handR) out.hand[i].y = gHand + DIM.handR;
        }
      }
    }

    rebuildDerivedJoints(out);
  }

  /**
   * Memindahkan telapak tangan dari pose istirahat ragdoll aktual (`startHandW[i]`) menyusur tanah
   * menuju jangkar tumpu (`anchor`) dengan ritme stagger alami (tidak teleportasi!).
   */
  private gatherHandAlongGround(
    armIdx: 0 | 1,
    anchor: THREE.Vector3,
    u: number,
    uStart: number,
    uEnd: number,
    gAt: (x: number, z: number) => number,
    outPt: THREE.Vector3
  ) {
    const v = this.activeVariant;
    const stag = armIdx === 0 ? 0 : v.armGatherStagger;
    const t = smootherstep(uStart + stag, Math.min(0.95, uEnd + stag), u);
    outPt.lerpVectors(this.startHandW[armIdx], anchor, t);
    const arc = Math.sin(t * Math.PI) * v.armGatherLift;
    outPt.y = Math.max(outPt.y, gAt(outPt.x, outPt.z) + DIM.handR) + arc;
  }

  /* ═══════════════════════════════════════════════════════════════════════════
   *  ENGINE 1: TENGKURAP -> TARIK TANGAN -> TABLETOP BERTUMPU LUTUT -> HALF-KNEEL -> BERDIRI
   * ═══════════════════════════════════════════════════════════════════════════ */
  private evalProneHalfKneel(u: number, liveStandPose: WorldPose, gAt: (x: number, z: number) => number, out: WorldPose) {
    const v = this.activeVariant;
    const isTripod = v.chain === 'prone_tripod';
    const lead = v.leadLeg;
    const leadSide = lead === 0 ? 1 : -1;

    // Fase terpisah secara fisik (tidak ada dorongan badan sebelum tangan benar-benar menancap!):
    const sHandPlant = smootherstep(0.0, 0.22, u);
    const sChestPush = smootherstep(0.20, 0.38, u);  // Dada terangkat lebih dulu (tricep push-up di atas lutut!)
    const sToTabletop = smootherstep(0.26, 0.46, u); // Pinggul bergeser MUNDUR tepat di atas kedua lutut di tanah!
    const sStepLead = smootherstep(isTripod ? 0.38 : 0.46, isTripod ? 0.62 : 0.66, u); // Kaki depan melangkah rata!
    const sCoMShift = smootherstep(0.60, 0.82, u);   // CoM condong & pindah TEPAT ke atas kaki depan!
    const sTrailStep = smootherstep(0.66, 0.86, u);  // Lutut belakang terangkat SETELAH beban 100% di kaki depan!
    const sStand = smootherstep(0.78, 0.98, u);

    // 1) Lintasan Pelvis (Gravitasi 100%: tetap di tanah 0..0.22 -> mundur ke lutut 0.26..0.46 -> maju ke kaki depan 0.62..0.84!)
    const shiftSideBell = Math.sin(smootherstep(0.42, 0.68, u) * Math.PI) * (-leadSide * 0.065);
    const pxBase = lerp(lerp(this.startPelvisX, this.kneelX, sToTabletop), this.standX, sCoMShift);
    const pzBase = lerp(lerp(this.startPelvisZ, this.kneelZ, sToTabletop), this.standZ, sCoMShift);
    const px = pxBase + _left.x * shiftSideBell;
    const pz = pzBase + _left.z * shiftSideBell;
    const gP = gAt(px, pz);

    const startH = Math.max(0.145, this.startPelvisY - gAt(this.startPelvisX, this.startPelvisZ));
    // Tinggi tabletop = 0.455m (tepat sepanjang paha di atas lutut yang menempel di tanah!)
    const py =
      gP +
      lerp(
        lerp(
          lerp(startH, 0.455, sToTabletop),
          IDLE_HIP_H - 0.14,
          sCoMShift
        ),
        IDLE_HIP_H,
        sStand
      );

    // 2) Pitch & Roll Torso (Dada naik dulu -> Tabletop -> Tegak Lunge -> Condong CoM atas kaki -> Tegak Berdiri)
    const torsoPitch = lerp(
      lerp(
        lerp(
          lerp(1.44, 0.96, sChestPush),
          1.12,
          sToTabletop * (1 - sStepLead)
        ),
        0.48 + v.comLeanBias,
        smootherstep(0.50, 0.74, u)
      ),
      0.0,
      sStand
    );
    const torsoRoll = -leadSide * Math.sin(smootherstep(0.42, 0.70, u) * Math.PI) * 0.12;
    const torsoYaw = leadSide * Math.sin(smootherstep(0.46, 0.76, u) * Math.PI) * 0.10;
    const headPitch = lerp(lerp(lerp(0.85, 0.32, sChestPush), 0.18, sStepLead), 0.0, sStand);

    out.pelvis.set(px, py, pz);
    _eul.set(torsoPitch, torsoYaw, torsoRoll, 'YXZ');
    _qTarget.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    out.torsoQ.copy(this.startPose.torsoQ).slerp(_qTarget, smootherstep(0.0, 0.22, u));

    _eul.set(headPitch, torsoYaw * 0.4, 0, 'YXZ');
    _qTarget.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    out.headQ.copy(this.startPose.headQ).slerp(_qTarget, smootherstep(0.0, 0.24, u));
    rebuildDerivedJoints(out);

    // 3) Kaki: Berlutut SOLID di tanah (0% plank melayang!) -> Kaki depan melangkah rata -> Kaki belakang menyusul!
    const shinBack = _tmpC.set(-_fwd.x, 0, -_fwd.z);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const isLead = i === lead;
      const knG = i === 0 ? this.kneeGroundL : this.kneeGroundR;
      const stFoot = i === 0 ? this.stepFootL : this.stepFootR;
      const fStand = i === 0 ? this.footStandL : this.footStandR;

      if (u < 0.22) {
        // Fase 1: Kaki menyusur mulus dari posisi istirahat ragdoll ke posisi rata di belakang lutut (`knG - fwd*shin`)!
        const alignT = smootherstep(0.0, 0.22, u);
        const flatAnkX = knG.x + shinBack.x * DIM.shin;
        const flatAnkZ = knG.z + shinBack.z * DIM.shin;
        _target.set(flatAnkX, gAt(flatAnkX, flatAnkZ) + DIM.ankleH, flatAnkZ);
        _target.lerpVectors(this.startAnkleW[i], _target, alignT);
        _target.y = Math.max(_target.y, gAt(_target.x, _target.z) + DIM.ankleH);
        _pole.set(_fwd.x * 0.45 + _left.x * side * 0.45, -0.75, _fwd.z * 0.45 + _left.z * side * 0.45).normalize();
        this.solveGroundedLeg(i as 0 | 1, _target, _pole, gAt, out);
        this.setAnatomicalFootToe(i as 0 | 1, shinBack, gAt(out.ankle[i].x, out.ankle[i].z), out);
      } else if (isLead && u >= (isTripod ? 0.38 : 0.46)) {
        // Kaki depan mengangkat lutut dari tanah, melangkah bersih ke depan, lalu MENAPAK RATA kuat!
        const liftFromAnk = _tmpD.copy(knG).addScaledVector(shinBack, DIM.shin);
        liftFromAnk.y = gAt(liftFromAnk.x, liftFromAnk.z) + DIM.ankleH;
        const stepFinal = _tmpA.lerpVectors(stFoot, fStand, smootherstep(0.76, 0.94, u));
        _target.lerpVectors(liftFromAnk, stepFinal, sStepLead);
        const stepArc = Math.sin(sStepLead * Math.PI);
        _target.x += _left.x * side * 0.12 * stepArc;
        _target.z += _left.z * side * 0.12 * stepArc;
        _target.y = gAt(_target.x, _target.z) + DIM.ankleH + stepArc * 0.11;

        _pole
          .set(
            _fwd.x * lerp(0.55, 0.95, sStepLead) + _left.x * side * lerp(0.55, 0.12, sStand),
            lerp(-0.45, 0.20, smootherstep(0.0, 0.45, sStepLead)),
            _fwd.z * lerp(0.55, 0.95, sStepLead) + _left.z * side * lerp(0.55, 0.12, sStand)
          )
          .normalize();
        this.solveGroundedLeg(i as 0 | 1, _target, _pole, gAt, out);
        this.setAnatomicalFootToe(i as 0 | 1, _fwd, gAt(out.ankle[i].x, out.ankle[i].z), out);
      } else if (!isLead && u >= 0.66) {
        // Kaki belakang terangkat dari lutut SETELAH beban sudah 100% di kaki depan -> melangkah sejajar!
        const startAnk = _tmpD.copy(knG).addScaledVector(shinBack, DIM.shin);
        startAnk.y = gAt(startAnk.x, startAnk.z) + DIM.ankleH;
        _target.lerpVectors(startAnk, fStand, sTrailStep);
        const stepArc = Math.sin(sTrailStep * Math.PI);
        _target.y = gAt(_target.x, _target.z) + DIM.ankleH + stepArc * 0.10;
        _pole
          .set(
            _fwd.x * 0.92 + _left.x * side * 0.16,
            lerp(-0.48, 0.20, smootherstep(0.0, 0.55, sTrailStep)),
            _fwd.z * 0.92 + _left.z * side * 0.16
          )
          .normalize();
        this.solveGroundedLeg(i as 0 | 1, _target, _pole, gAt, out);
        this.setAnatomicalFootToe(i as 0 | 1, _fwd, gAt(out.ankle[i].x, out.ankle[i].z), out);
      } else {
        // Berlutut SOLID di tanah (Tabletop & Trailing Knee saat Half-Kneeling!) — 100% kontinu dari `u = 0.22`!
        this.solveKneelingLeg(i as 0 | 1, knG, shinBack, gAt, out);
      }
    }

    // 4) Tangan: Kumpul menyusur tanah -> TERKUNCI di tanah menopang tabletop -> Tangan menumpu lutut depan -> Lepas!
    const sRelLeadH = smootherstep(0.52, 0.68, u);
    const sRelTrailH = smootherstep(0.62, 0.78, u);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const isLeadHand = i === lead;
      const anchor = i === 0 ? this.palmAnchorL : this.palmAnchorR;
      const rel = isLeadHand ? sRelLeadH : sRelTrailH;

      // Titik tumpu tangan di atas lutut/paha kaki depan (`kneeBrace`) saat kuadrisep mendorong tubuh naik!
      const kneePt = _tmpA
        .copy(out.knee[lead])
        .addScaledVector(_up, 0.085)
        .addScaledVector(_left, (isLeadHand ? side : -leadSide) * 0.055)
        .addScaledVector(_fwd, -0.02);
      const freeBal = _tmpB
        .copy(out.shoulder[i])
        .addScaledVector(_left, side * 0.15)
        .addScaledVector(_fwd, 0.18)
        .addScaledVector(_up, -0.32);

      // Untuk `heavy_brace`, KEDUA tangan menumpu di paha/lutut depan; untuk `steady`, tangan sisi depan saja!
      const braceW = isLeadHand ? v.kneeBrace : Math.max(0, (v.kneeBrace - 0.55) * 1.8);
      const midHandTarget = _tmpD.lerpVectors(freeBal, kneePt, braceW);

      if (u < 0.24) {
        this.gatherHandAlongGround(i as 0 | 1, anchor, u, 0.0, 0.20, gAt, _target);
      } else {
        _target.lerpVectors(anchor, midHandTarget, rel).lerp(liveStandPose.hand[i], sStand);
      }

      // Siku mengarah keluar & sedikit ke belakang (anatomi push-up / tabletop alami!)
      _pole
        .set(
          -_fwd.x * 0.52 + _left.x * side * 0.62,
          lerp(0.55, -0.45, Math.max(rel, sStand)),
          -_fwd.z * 0.52 + _left.z * side * 0.62
        )
        .normalize();
      solveTwoBone(out.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[i], out.hand[i]);
      if (sHandPlant < 0.99 && out.hand[i].y < gAt(out.hand[i].x, out.hand[i].z) + DIM.handR) {
        out.hand[i].y = gAt(out.hand[i].x, out.hand[i].z) + DIM.handR;
      }
    }

    rebuildDerivedJoints(out);
  }

  /* ═══════════════════════════════════════════════════════════════════════════
   *  ENGINE 2: TELENTANG -> GULING 55° KE SIKU -> TELAPAK TINGGI -> SAPU KAKI / SHIN-BOX -> BERDIRI
   * ═══════════════════════════════════════════════════════════════════════════ */
  private evalSupineTechOrShinbox(u: number, liveStandPose: WorldPose, gAt: (x: number, z: number) => number, out: WorldPose) {
    const v = this.activeVariant;
    const isShinbox = v.chain === 'supine_shinbox';
    const suppSide = v.sideSign !== 0 ? v.sideSign : -1; // +1 = tumpu kiri, -1 = tumpu kanan
    const suppArm: 0 | 1 = suppSide === 1 ? 0 : 1;
    const freeArm: 0 | 1 = (1 - suppArm) as 0 | 1;
    const postLeg: 0 | 1 = freeArm;   // Kaki seberang menapak datar sejak Fase 1 (jembatan diagonal!)
    const sweepLeg: 0 | 1 = suppArm;  // Kaki sepihak menyapu ke belakang / terlipat shin-box!

    const sToElbow = smootherstep(0.0, 0.24, u);    // Guling 55° ke siku di tanah + tekuk kaki post
    const sToPalm = smootherstep(0.22, 0.44, u);    // Luruskan tricep ke telapak tinggi (seated tripod!)
    const sBridge = smootherstep(0.42, 0.68, u);    // Angkat pinggul di atas jembatan (telapak + kaki post) & sapu kaki bawah!
    const sCoMForward = smootherstep(0.64, 0.86, u);// CoM pindah tepat di atas kaki depan + dorong kuadrisep!
    const sTrailStep = smootherstep(0.72, 0.90, u);
    const sStand = smootherstep(0.84, 1.0, u);

    // 1) Pelvis: Tetap di tanah selama fase siku & telapak (`0..0.44`), baru naik saat jembatan/shin-box!
    const px = lerp(lerp(this.startPelvisX, this.kneelX, sBridge), this.standX, sCoMForward);
    const pz = lerp(lerp(this.startPelvisZ, this.kneelZ, sBridge), this.standZ, sCoMForward);
    const gP = gAt(px, pz);
    const startH = Math.max(0.145, this.startPelvisY - gAt(this.startPelvisX, this.startPelvisZ));
    const py =
      gP +
      lerp(
        lerp(
          lerp(startH, 0.165, sToPalm),
          0.465,
          sBridge
        ),
        IDLE_HIP_H,
        smootherstep(0.66, 0.98, u)
      );

    // 2) Orientasi Torso: Telentang -> Guling 55° bertumpu siku -> Duduk miring di telapak -> Condong maju ke kaki depan -> Tegak!
    const sideRollPeak = suppSide * (isShinbox ? 0.62 : 0.48);
    const rollAngle =
      lerp(
        lerp(0, sideRollPeak, Math.sin(smootherstep(0.05, 0.66, u) * Math.PI)),
        0,
        sCoMForward
      );
    const yawTwist = -suppSide * Math.sin(smootherstep(0.08, 0.70, u) * Math.PI) * 0.34;
    const pitchAngle = lerp(
      lerp(
        lerp(
          lerp(-1.42, -0.82, sToElbow),
          -0.14,
          sToPalm
        ),
        0.44 + v.comLeanBias,
        smootherstep(0.46, 0.74, u)
      ),
      0.0,
      sStand
    );
    const headPitch = lerp(lerp(lerp(-1.10, -0.15, sToElbow), 0.16, sBridge), 0.0, sStand);

    out.pelvis.set(px, py, pz);
    _eul.set(pitchAngle, yawTwist, rollAngle, 'YXZ');
    _qTarget.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    out.torsoQ.copy(this.startPose.torsoQ).slerp(_qTarget, smootherstep(0.0, 0.18, u));

    _eul.set(headPitch, yawTwist * 0.4, rollAngle * 0.25, 'YXZ');
    _qTarget.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    out.headQ.copy(this.startPose.headQ).slerp(_qTarget, smootherstep(0.0, 0.20, u));
    rebuildDerivedJoints(out);

    // 3) Kaki Post (`postLeg`) vs Kaki Sapu (`sweepLeg`)
    const shinBack = _tmpC.set(-_fwd.x, 0, -_fwd.z);
    {
      // Kaki POST: Sejak u=0..0.24 langsung menarik tumit dari pose ragdoll aktual & MENAPAK RATA kuat di tanah!
      const side = postLeg === 0 ? 1 : -1;
      const postFoot = postLeg === 0 ? this.stepFootL : this.stepFootR;
      const fStand = postLeg === 0 ? this.footStandL : this.footStandR;
      const targetNow = _tmpA.lerpVectors(postFoot, fStand, smootherstep(0.72, 0.94, u));
      const tGather = smootherstep(0.0, 0.24, u);
      _target.lerpVectors(this.startAnkleW[postLeg], targetNow, tGather);
      _target.y = gAt(_target.x, _target.z) + DIM.ankleH + Math.sin(tGather * Math.PI) * 0.03;

      _pole
        .set(
          _fwd.x * lerp(0.32, 0.92, sCoMForward) + _left.x * side * lerp(0.35, 0.12, sStand),
          lerp(0.88, 0.20, sCoMForward),
          _fwd.z * lerp(0.32, 0.92, sCoMForward) + _left.z * side * lerp(0.35, 0.12, sStand)
        )
        .normalize();
      this.solveGroundedLeg(postLeg, _target, _pole, gAt, out);
      this.setAnatomicalFootToe(postLeg, _fwd, gAt(out.ankle[postLeg].x, out.ankle[postLeg].z), out);
    }

    {
      // Kaki SWEEP: rebahan rileks -> saat pinggul terangkat (`0.44..0.68`) menyapu lewat kolong ke posisi berlutut -> melangkah berdiri!
      const side = sweepLeg === 0 ? 1 : -1;
      const knG = sweepLeg === 0 ? this.kneeGroundL : this.kneeGroundR;
      const fStand = sweepLeg === 0 ? this.footStandL : this.footStandR;

      if (u < 0.44) {
        const restX = this.startPelvisX + _fwd.x * (isShinbox ? 0.56 : 0.78) + _left.x * (side * (isShinbox ? 0.30 : 0.18));
        const restZ = this.startPelvisZ + _fwd.z * (isShinbox ? 0.56 : 0.78) + _left.z * (side * (isShinbox ? 0.30 : 0.18));
        const tAlign = smootherstep(0.0, 0.32, u);
        _target.set(restX, gAt(restX, restZ) + DIM.ankleH, restZ);
        _target.lerpVectors(this.startAnkleW[sweepLeg], _target, tAlign);
        _target.y = gAt(_target.x, _target.z) + DIM.ankleH;
        // Saat shin-box, lutut kaki bawah rebah miring ke sisi tumpu (`side`)!
        _pole
          .set(
            _fwd.x * 0.30 + _left.x * side * (isShinbox ? 0.85 : 0.42),
            isShinbox ? 0.35 : 0.82,
            _fwd.z * 0.30 + _left.z * side * (isShinbox ? 0.85 : 0.42)
          )
          .normalize();
        this.solveGroundedLeg(sweepLeg, _target, _pole, gAt, out);
        this.setAnatomicalFootToe(sweepLeg, _fwd, gAt(out.ankle[sweepLeg].x, out.ankle[sweepLeg].z), out);
      } else if (u < 0.72) {
        // Menyapu bersih ke belakang & mendarat di lutut (atau kaki belakang untuk lunge!)
        const tSweep = smootherstep(0.44, 0.64, u);
        if (tSweep < 0.92) {
          const fromX = this.startPelvisX + _fwd.x * (isShinbox ? 0.56 : 0.78) + _left.x * (side * (isShinbox ? 0.30 : 0.18));
          const fromZ = this.startPelvisZ + _fwd.z * (isShinbox ? 0.56 : 0.78) + _left.z * (side * (isShinbox ? 0.30 : 0.18));
          const toAnkX = knG.x + shinBack.x * DIM.shin;
          const toAnkZ = knG.z + shinBack.z * DIM.shin;
          const sweepArc = Math.sin(tSweep * Math.PI);
          _target.set(
            lerp(fromX, toAnkX, tSweep) + _left.x * (side * 0.16 * sweepArc),
            0,
            lerp(fromZ, toAnkZ, tSweep) + _left.z * (side * 0.16 * sweepArc)
          );
          _target.y = gAt(_target.x, _target.z) + DIM.ankleH + sweepArc * 0.06;
          _pole
            .set(
              _fwd.x * 0.55 + _left.x * (side * lerp(0.75, 0.25, tSweep)),
              lerp(0.32, -0.45, tSweep),
              _fwd.z * 0.55 + _left.z * (side * lerp(0.75, 0.25, tSweep))
            )
            .normalize();
          this.solveGroundedLeg(sweepLeg, _target, _pole, gAt, out);
          this.setAnatomicalFootToe(sweepLeg, shinBack, gAt(out.ankle[sweepLeg].x, out.ankle[sweepLeg].z), out);
        } else {
          this.solveKneelingLeg(sweepLeg, knG, shinBack, gAt, out);
        }
      } else {
        // Melangkah maju dari lutut belakang ke posisi berdiri sejajar
        const startAnk = _tmpD.copy(knG).addScaledVector(shinBack, DIM.shin);
        startAnk.y = gAt(startAnk.x, startAnk.z) + DIM.ankleH;
        _target.lerpVectors(startAnk, fStand, sTrailStep);
        _target.y = gAt(_target.x, _target.z) + DIM.ankleH + Math.sin(sTrailStep * Math.PI) * 0.10;
        _pole
          .set(
            _fwd.x * 0.90 + _left.x * side * 0.18,
            lerp(-0.15, 0.20, sTrailStep),
            _fwd.z * 0.90 + _left.z * side * 0.18
          )
          .normalize();
        this.solveGroundedLeg(sweepLeg, _target, _pole, gAt, out);
        this.setAnatomicalFootToe(sweepLeg, _fwd, gAt(out.ankle[sweepLeg].x, out.ankle[sweepLeg].z), out);
      }
    }

    // 4) Tangan Tumpu (`suppArm`: Siku di tanah -> Luruskan ke Telapak Tinggi -> Lepas saat berdiri) & Tangan Bebas (`freeArm`)
    {
      const side = suppArm === 0 ? 1 : -1;
      const elbA = suppArm === 0 ? this.elbowAnchorL : this.elbowAnchorR;
      const palmA = suppArm === 0 ? this.palmAnchorL : this.palmAnchorR;
      if (u < 0.26) {
        // Fase 1: Tarik lengan tumpu & tancapkan SIKU DI TANAH!
        const tProp = smootherstep(0.04, 0.22, u);
        this.gatherHandAlongGround(suppArm, palmA, u, 0.0, 0.20, gAt, _target);
        if (tProp > 0.35) {
          this.solveElbowPropArm(suppArm, elbA, _target, gAt, out);
        } else {
          _pole.set(-_fwd.x * 0.4 + _left.x * side * 0.8, 0.3, -_fwd.z * 0.4 + _left.z * side * 0.8).normalize();
          solveTwoBone(out.shoulder[suppArm], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[suppArm], out.hand[suppArm]);
        }
      } else {
        // Fase 2-4: Telapak terkunci di `palmA` mendorong badan tegak, lalu lepas halus saat kaki depan sudah memikul beban!
        const sRelSupp = smootherstep(0.64, 0.82, u);
        const balPt = _tmpA
          .copy(out.shoulder[suppArm])
          .addScaledVector(_left, side * 0.15)
          .addScaledVector(_fwd, 0.16)
          .addScaledVector(_up, -0.34);
        _target.lerpVectors(palmA, balPt, sRelSupp).lerp(liveStandPose.hand[suppArm], sStand);
        _pole
          .set(
            -_fwd.x * 0.55 + _left.x * side * 0.65,
            lerp(0.25, -0.50, sRelSupp),
            -_fwd.z * 0.55 + _left.z * side * 0.65
          )
          .normalize();
        solveTwoBone(out.shoulder[suppArm], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[suppArm], out.hand[suppArm]);
      }
    }

    {
      const side = freeArm === 0 ? 1 : -1;
      const palmFree = freeArm === 0 ? this.palmAnchorL : this.palmAnchorR;
      const kneeBracePt = _tmpB
        .copy(out.knee[postLeg])
        .addScaledVector(_up, 0.085)
        .addScaledVector(_left, side * 0.05);

      if (isShinbox) {
        // Pada `shinbox`, tangan bebas juga menapak sebentar di tanah (`0.34..0.66`) sebelum menumpu lutut depan!
        const tPlant = smootherstep(0.18, 0.42, u);
        const tLift = smootherstep(0.62, 0.78, u);
        const reachStart = _tmpA.lerpVectors(this.startHandW[freeArm], palmFree, tPlant);
        reachStart.y = Math.max(reachStart.y, gAt(reachStart.x, reachStart.z) + DIM.handR);
        _target.lerpVectors(reachStart, kneeBracePt, tLift * v.kneeBrace).lerp(liveStandPose.hand[freeArm], sStand);
      } else {
        // Pada `tech_stand`, tangan bebas meraih ke depan membantu torsi guling, lalu menumpu lutut depan / penyeimbang!
        const reachForward = _tmpA
          .copy(out.shoulder[freeArm])
          .addScaledVector(_fwd, 0.36)
          .addScaledVector(_left, -side * 0.08)
          .addScaledVector(_up, -0.14);
        const midPt = _tmpD.lerpVectors(reachForward, kneeBracePt, smootherstep(0.46, 0.70, u) * v.kneeBrace);
        _target.lerpVectors(this.startHandW[freeArm], midPt, smootherstep(0.04, 0.30, u)).lerp(liveStandPose.hand[freeArm], sStand);
      }
      _pole
        .set(
          -_fwd.x * 0.45 + _left.x * side * 0.65,
          lerp(0.30, -0.55, sCoMForward),
          -_fwd.z * 0.45 + _left.z * side * 0.65
        )
        .normalize();
      solveTwoBone(out.shoulder[freeArm], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[freeArm], out.hand[freeArm]);
    }

    rebuildDerivedJoints(out);
  }

  /* ═══════════════════════════════════════════════════════════════════════════
   *  ENGINE 3: TELENTANG -> TARIK KEDUA TUMIT + DORONG 2 TELAPAK BELAKANG -> COM OVER TOES SQUAT -> BERDIRI
   * ═══════════════════════════════════════════════════════════════════════════ */
  private evalSupineDualSquat(u: number, liveStandPose: WorldPose, gAt: (x: number, z: number) => number, out: WorldPose) {
    const v = this.activeVariant;
    const sGather = smootherstep(0.0, 0.28, u);   // Kedua tumit ditarik RAPAT di bawah bokong + siku/telapak di belakang
    const sPushFwd = smootherstep(0.26, 0.56, u); // Kedua telapak mendorong keras memindahkan CoM JAUH KE DEPAN di atas tumit!
    const sSquatUp = smootherstep(0.54, 0.86, u); // Kuadrisep mengangkat tubuh dari jongkok penuh (CoM tepat di atas kaki!)
    const sStand = smootherstep(0.82, 1.0, u);

    const px = lerp(this.startPelvisX, this.standX, smootherstep(0.24, 0.60, u));
    const pz = lerp(this.startPelvisZ, this.standZ, smootherstep(0.24, 0.60, u));
    const gP = gAt(px, pz);
    const startH = Math.max(0.145, this.startPelvisY - gAt(this.startPelvisX, this.startPelvisZ));
    // Pelvis baru terangkat dari lantai setelah kedua tumit rapat DAN kedua tangan mendorong dari belakang!
    const py =
      gP +
      lerp(
        lerp(lerp(startH, 0.16, sGather), 0.36, sPushFwd),
        IDLE_HIP_H,
        sSquatUp
      );

    // Condong torso EKSTRA KE DEPAN (`+0.62 rad`) saat jongkok agar CoM benar-benar berada DI ATAS telapak kaki!
    const torsoPitch = lerp(
      lerp(lerp(-1.42, -0.52, sGather), 0.62 + v.comLeanBias, sPushFwd),
      0.0,
      smootherstep(0.62, 0.98, u)
    );
    const headPitch = lerp(lerp(lerp(-1.12, -0.10, sGather), 0.20, sPushFwd), 0.0, sStand);

    out.pelvis.set(px, py, pz);
    _eul.set(torsoPitch, 0, 0, 'YXZ');
    _qTarget.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    out.torsoQ.copy(this.startPose.torsoQ).slerp(_qTarget, smootherstep(0.0, 0.18, u));

    _eul.set(headPitch, 0, 0, 'YXZ');
    _qTarget.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    out.headQ.copy(this.startPose.headQ).slerp(_qTarget, smootherstep(0.0, 0.20, u));
    rebuildDerivedJoints(out);

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const stFoot = i === 0 ? this.stepFootL : this.stepFootR;
      const fStand = i === 0 ? this.footStandL : this.footStandR;
      const footNow = _tmpA.lerpVectors(stFoot, fStand, smootherstep(0.72, 0.94, u));
      _target.lerpVectors(this.startAnkleW[i], footNow, sGather);
      _target.y = gAt(_target.x, _target.z) + DIM.ankleH + Math.sin(sGather * Math.PI) * 0.03;

      _pole
        .set(
          _fwd.x * lerp(0.35, 0.94, sPushFwd) + _left.x * side * lerp(0.30, 0.10, sStand),
          lerp(0.88, 0.20, sSquatUp),
          _fwd.z * lerp(0.35, 0.94, sPushFwd) + _left.z * side * lerp(0.30, 0.10, sStand)
        )
        .normalize();
      this.solveGroundedLeg(i as 0 | 1, _target, _pole, gAt, out);
      this.setAnatomicalFootToe(i as 0 | 1, _fwd, gAt(out.ankle[i].x, out.ankle[i].z), out);
    }

    const sRelRear = smootherstep(0.38, 0.56, u);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      const elbA = i === 0 ? this.elbowAnchorL : this.elbowAnchorR;
      const palmA = i === 0 ? this.palmAnchorL : this.palmAnchorR;
      if (u < 0.24) {
        this.gatherHandAlongGround(i as 0 | 1, palmA, u, 0.0, 0.22, gAt, _target);
        if (u > 0.10) {
          this.solveElbowPropArm(i as 0 | 1, elbA, _target, gAt, out);
        } else {
          _pole.set(-_fwd.x * 0.5 + _left.x * side * 0.7, 0.4, -_fwd.z * 0.5 + _left.z * side * 0.7).normalize();
          solveTwoBone(out.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[i], out.hand[i]);
        }
      } else {
        // Setelah mendorong kuat dari belakang (`0.24..0.52`), lengan berayun ke depan / menumpu kedua lutut untuk keseimbangan!
        const counterPt = _tmpA
          .copy(out.shoulder[i])
          .addScaledVector(_fwd, 0.34)
          .addScaledVector(_left, side * 0.16)
          .addScaledVector(_up, -0.22);
        const kneePt = _tmpB.copy(out.knee[i]).addScaledVector(_up, 0.08).addScaledVector(_left, side * 0.04);
        const squatHand = _tmpD.lerpVectors(counterPt, kneePt, v.kneeBrace);
        _target.lerpVectors(palmA, squatHand, sRelRear).lerp(liveStandPose.hand[i], sStand);
        _pole
          .set(
            -_fwd.x * 0.55 + _left.x * side * 0.60,
            lerp(0.40, -0.50, sRelRear),
            -_fwd.z * 0.55 + _left.z * side * 0.60
          )
          .normalize();
        solveTwoBone(out.shoulder[i], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[i], out.hand[i]);
      }
    }

    rebuildDerivedJoints(out);
  }

  /* ═══════════════════════════════════════════════════════════════════════════
   *  ENGINE 4: MIRING SAMPING LANGSUNG BANGUN (`side_halfkneel`, `side_tripod`, `prone_roll_side`)
   *            — 0% Buang Tenaga Guling ke Punggung! Langsung Siku Bawah + Telapak Depan -> Lutut Bawah & Kaki Atas -> Berdiri!
   * ═══════════════════════════════════════════════════════════════════════════ */
  private evalSideDirectRise(u: number, liveStandPose: WorldPose, gAt: (x: number, z: number) => number, out: WorldPose) {
    const v = this.activeVariant;
    const hasQuarterRoll = v.chain === 'prone_roll_side';
    const uSide = hasQuarterRoll ? clamp((u - 0.18) / 0.82, 0, 1) : u;

    const downSide = v.sideSign !== 0 ? v.sideSign : 1; // +1 = sisi kiri di tanah, -1 = sisi kanan di tanah
    const downIdx: 0 | 1 = downSide === 1 ? 0 : 1;
    const topIdx: 0 | 1 = (1 - downIdx) as 0 | 1;

    const sProp = smootherstep(0.0, 0.26, uSide);      // Siku bawah + telapak atas menancap di tanah, kaki atas menapak rata
    const sToKneel = smootherstep(0.24, 0.54, uSide);  // Dorong badan langsung naik di atas lutut bawah + kaki atas (Half-Kneel!)
    const sCoMDrive = smootherstep(0.54, 0.84, uSide); // CoM pindah tepat di atas kaki depan + dorong kuadrisep!
    const sTrailStep = smootherstep(0.66, 0.88, uSide);
    const sStand = smootherstep(0.84, 1.0, uSide);

    const px = lerp(lerp(this.startPelvisX, this.kneelX, sToKneel), this.standX, sCoMDrive);
    const pz = lerp(lerp(this.startPelvisZ, this.kneelZ, sToKneel), this.standZ, sCoMDrive);
    const gP = gAt(px, pz);
    const startH = Math.max(0.15, this.startPelvisY - gAt(this.startPelvisX, this.startPelvisZ));
    const py =
      gP +
      lerp(
        lerp(
          lerp(startH, 0.175, sProp),
          0.465,
          sToKneel
        ),
        IDLE_HIP_H,
        smootherstep(0.58, 0.98, uSide)
      );

    // Roll samping berkurang mulus dari miring sisi (`±1.25 rad`) -> tegak di half-kneel (`0`)!
    const sideRoll = lerp(downSide * 1.25, 0.0, smootherstep(0.14, 0.56, uSide));
    const pitchAngle = lerp(
      lerp(0.25, 0.52 + v.comLeanBias, sToKneel),
      0.0,
      smootherstep(0.66, 0.98, uSide)
    );
    const yawTwist = -downSide * lerp(0.45, 0.0, sToKneel);
    const headPitch = lerp(0.20, 0.0, sStand);

    out.pelvis.set(px, py, pz);
    _eul.set(pitchAngle, yawTwist, sideRoll, 'YXZ');
    _qTarget.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    out.torsoQ.copy(this.startPose.torsoQ).slerp(_qTarget, smootherstep(0.0, hasQuarterRoll ? 0.28 : 0.20, u));

    _eul.set(headPitch, yawTwist * 0.4, sideRoll * 0.25, 'YXZ');
    _qTarget.copy(_qYaw).multiply(_qLocal.setFromEuler(_eul));
    out.headQ.copy(this.startPose.headQ).slerp(_qTarget, smootherstep(0.0, hasQuarterRoll ? 0.30 : 0.22, u));
    rebuildDerivedJoints(out);

    const shinBack = _tmpC.set(-_fwd.x, 0, -_fwd.z);

    // Kaki ATAS (`topIdx`): sejak Fase 1 langsung ditarik & menapak datar di depan sebagai kaki tumpu lunge!
    {
      const side = topIdx === 0 ? 1 : -1;
      const stFoot = topIdx === 0 ? this.stepFootL : this.stepFootR;
      const fStand = topIdx === 0 ? this.footStandL : this.footStandR;
      const dest = _tmpA.lerpVectors(stFoot, fStand, smootherstep(0.74, 0.94, uSide));
      const tStep = smootherstep(0.04, 0.44, uSide);
      _target.lerpVectors(this.startAnkleW[topIdx], dest, tStep);
      _target.y = gAt(_target.x, _target.z) + DIM.ankleH + Math.sin(tStep * Math.PI) * 0.09;
      _pole
        .set(
          _fwd.x * lerp(0.55, 0.94, tStep) + _left.x * side * lerp(0.50, 0.12, sStand),
          lerp(0.52, 0.20, sStand),
          _fwd.z * lerp(0.55, 0.94, tStep) + _left.z * side * lerp(0.50, 0.12, sStand)
        )
        .normalize();
      this.solveGroundedLeg(topIdx, _target, _pole, gAt, out);
      this.setAnatomicalFootToe(topIdx, _fwd, gAt(out.ankle[topIdx].x, out.ankle[topIdx].z), out);
    }

    // Kaki BAWAH (`downIdx`): sudah menempel di tanah -> langsung jadi lutut tumpu Half-Kneel -> lalu melangkah berdiri!
    {
      const side = downIdx === 0 ? 1 : -1;
      const knG = downIdx === 0 ? this.kneeGroundL : this.kneeGroundR;
      const fStand = downIdx === 0 ? this.footStandL : this.footStandR;
      if (uSide < 0.66) {
        if (uSide < 0.24) {
          const ankTarget = _tmpD.copy(knG).addScaledVector(shinBack, DIM.shin);
          ankTarget.y = gAt(ankTarget.x, ankTarget.z) + DIM.ankleH;
          _target.lerpVectors(this.startAnkleW[downIdx], ankTarget, smootherstep(0.0, 0.24, uSide));
          _target.y = gAt(_target.x, _target.z) + DIM.ankleH;
          _pole.set(_fwd.x * 0.65 + _left.x * side * 0.60, -0.25, _fwd.z * 0.65 + _left.z * side * 0.60).normalize();
          this.solveGroundedLeg(downIdx, _target, _pole, gAt, out);
          this.setAnatomicalFootToe(downIdx, shinBack, gAt(out.ankle[downIdx].x, out.ankle[downIdx].z), out);
        } else {
          this.solveKneelingLeg(downIdx, knG, shinBack, gAt, out);
        }
      } else {
        const startAnk = _tmpD.copy(knG).addScaledVector(shinBack, DIM.shin);
        startAnk.y = gAt(startAnk.x, startAnk.z) + DIM.ankleH;
        _target.lerpVectors(startAnk, fStand, sTrailStep);
        _target.y = gAt(_target.x, _target.z) + DIM.ankleH + Math.sin(sTrailStep * Math.PI) * 0.10;
        _pole.set(_fwd.x * 0.92 + _left.x * side * 0.16, lerp(-0.12, 0.20, sTrailStep), _fwd.z * 0.92 + _left.z * side * 0.16).normalize();
        this.solveGroundedLeg(downIdx, _target, _pole, gAt, out);
        this.setAnatomicalFootToe(downIdx, _fwd, gAt(out.ankle[downIdx].x, out.ankle[downIdx].z), out);
      }
    }

    // Tangan BAWAH (`downIdx`): menumpu siku di tanah -> dorong naik ke telapak -> lepas saat kaki depan pikul beban
    {
      const side = downIdx === 0 ? 1 : -1;
      const elbA = downIdx === 0 ? this.elbowAnchorL : this.elbowAnchorR;
      const palmA = downIdx === 0 ? this.palmAnchorL : this.palmAnchorR;
      if (uSide < 0.28) {
        this.gatherHandAlongGround(downIdx, palmA, u, 0.0, 0.24, gAt, _target);
        if (uSide > 0.08) {
          this.solveElbowPropArm(downIdx, elbA, _target, gAt, out);
        } else {
          _pole.set(-_fwd.x * 0.4 + _left.x * side * 0.8, 0.25, -_fwd.z * 0.4 + _left.z * side * 0.8).normalize();
          solveTwoBone(out.shoulder[downIdx], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[downIdx], out.hand[downIdx]);
        }
      } else {
        const sRel = smootherstep(0.56, 0.78, uSide);
        const balPt = _tmpA
          .copy(out.shoulder[downIdx])
          .addScaledVector(_left, side * 0.15)
          .addScaledVector(_fwd, 0.18)
          .addScaledVector(_up, -0.34);
        _target.lerpVectors(palmA, balPt, sRel).lerp(liveStandPose.hand[downIdx], sStand);
        _pole.set(-_fwd.x * 0.5 + _left.x * side * 0.65, lerp(0.35, -0.50, sRel), -_fwd.z * 0.5 + _left.z * side * 0.65).normalize();
        solveTwoBone(out.shoulder[downIdx], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[downIdx], out.hand[downIdx]);
      }
    }

    // Tangan ATAS (`topIdx`): menapak di depan dada mendorong tubuh naik -> pindah menumpu lutut depan -> berdiri!
    {
      const side = topIdx === 0 ? 1 : -1;
      const palmA = topIdx === 0 ? this.palmAnchorL : this.palmAnchorR;
      const kneePt = _tmpB.copy(out.knee[topIdx]).addScaledVector(_up, 0.085).addScaledVector(_left, side * 0.05);
      const balPt = _tmpA
        .copy(out.shoulder[topIdx])
        .addScaledVector(_left, side * 0.15)
        .addScaledVector(_fwd, 0.18)
        .addScaledVector(_up, -0.34);
      const midTarget = _tmpD.lerpVectors(balPt, kneePt, v.kneeBrace);

      if (uSide < 0.24) {
        this.gatherHandAlongGround(topIdx, palmA, u, 0.0, 0.24, gAt, _target);
      } else {
        const sRel = smootherstep(0.50, 0.68, uSide);
        _target.lerpVectors(palmA, midTarget, sRel).lerp(liveStandPose.hand[topIdx], sStand);
      }
      _pole.set(-_fwd.x * 0.48 + _left.x * side * 0.65, lerp(0.45, -0.48, smootherstep(0.50, 0.85, uSide)), -_fwd.z * 0.48 + _left.z * side * 0.65).normalize();
      solveTwoBone(out.shoulder[topIdx], _target, DIM.upperArm, DIM.foreArm, _pole, out.elbow[topIdx], out.hand[topIdx]);
    }

    rebuildDerivedJoints(out);
  }

  private evaluateProcedural(u: number, liveStandPose: WorldPose, out: WorldPose) {
    const terrain = this.terrainRef;
    const gAt = (x: number, z: number) => (terrain ? terrain.heightAt(x, z, this.standGroundY) : this.standGroundY);
    const v = this.activeVariant;

    const yawNow = wrapAngle(this.baseHeading + v.exitYawOffset * smootherstep(0.68, 1.0, u));
    const sn = Math.sin(yawNow);
    const cs = Math.cos(yawNow);
    _fwd.set(sn, 0, cs);
    _left.set(cs, 0, -sn);
    _qYaw.setFromAxisAngle(_up, yawNow);

    out.groundY = this.standGroundY;

    switch (v.chain) {
      case 'prone_halfkneel':
      case 'prone_tripod':
        this.evalProneHalfKneel(u, liveStandPose, gAt, out);
        break;
      case 'supine_tech_stand':
      case 'supine_shinbox':
        this.evalSupineTechOrShinbox(u, liveStandPose, gAt, out);
        break;
      case 'supine_dual_squat':
        this.evalSupineDualSquat(u, liveStandPose, gAt, out);
        break;
      case 'side_halfkneel':
      case 'side_tripod':
      case 'prone_roll_side':
      default:
        this.evalSideDirectRise(u, liveStandPose, gAt, out);
        break;
    }
  }

  step(dt: number, liveStandPose: WorldPose, out: WorldPose): boolean {
    this.elapsed += dt;
    const u = clamp(this.elapsed / this.duration, 0, 1);

    this.evaluateProcedural(u, liveStandPose, this.procPose);

    // Transisi awal super halus (karena semua tangan/kaki & torso SUDAH dimulai dari `startPose`!)
    if (u < 0.08) {
      const k = smootherstep(0.0, 0.08, u);
      blendWorldPoses(this.startPose, this.procPose, k, out);
    } else if (u > 0.90) {
      const k = smootherstep(0.90, 1.0, u);
      blendWorldPoses(this.procPose, liveStandPose, k, out);
    } else {
      copyWorldPose(out, this.procPose);
    }

    this.enforceGroundAndSelfClearance(out);
    return u >= 1.0;
  }
}
