/**
 * horseModel.ts — Model Kuda 3D Semi-Realistis Bergaya Toon + Tungkai Stickman Rigmo (`Rigmo Max`).
 *
 * Arsitektur Hibrida (sesuai lembar referensi karakter Wild West & gaya ikonik Rigmo):
 *   1. Badan (Barrel kompak-atletis), Leher Berotot, Kepala & Moncong Krem, Mata Kapsul Ekspresif,
 *      Telinga Daun, Surai Berlapis Mengalir, serta Ekor Lebat dipahat mulus (Catmull-Rom Lofting)
 *      + Toon Cel-Shading + Garis Tepi Tinta Inverted-Hull (`#18110e`).
 *   2. Keempat Kaki (`Front-Left`, `Front-Right`, `Hind-Left`, `Hind-Right`) menggunakan sendi & batang
 *      Stickman khas Rigmo (`Shoulder/Hip -> Carpus/Hock -> Fetlock`) yang diakhiri Kuku Kuda (Hoof) 3D
 *      semi-realistis menapak rata di tanah (`y = 0`). Tersedia juga mode pembanding (`stickman` default,
 *      `hybrid`, dan `coated`).
 *   3. Perlengkapan Koboi Modular (Western Tack) sesuai lembar referensi:
 *      • Pelana Kulit Barat (`Saddle`) + Kain Pelana Merah Bermotif Berlian (`Blanket`) + Tali Dada (`Breastcollar`) + Sanggurdi Kuningan (`Stirrups`)
 *      • Tali Kekang Kepala (`Bridle`) + Cincin Kuningan + Tali Kendali Melengkung Alami (`Reins`)
 *      • Tas Pelana Kulit + Lentera Gantung Mini Menyala (`Saddlebag + Lantern`)
 *      • Gulungan Selimut Petualang di Belakang Pelana (`Bedroll`)
 */
import * as THREE from 'three';
import { applyHorseLegFK, horseAngle, type HorseJoints } from './horseFK';
import type { SceneTheme } from './world';
import {
  DEFAULT_HORSE_HAIR,
  DEFAULT_HORSE_TACK,
  HORSE_COATS,
  HORSE_HAIR_COLORS,
  getBedrollTexture,
  getBlanketTexture,
  getHorseCoatTextures,
  resolveHairPalette,
  type CoatPalette,
  type HorseBedrollStyle,
  type HorseBlanketStyle,
  type HorseBridleStyle,
  type HorseCoatId,
  type HorseHairColorId,
  type HorseHairConfig,
  type HorseHornStyle,
  type HorseManeStyle,
  type HorseSaddleStyle,
  type HorseSaddlebagStyle,
  type HorseStirrupStyle,
  type HorseTackConfig,
  type HorseTailStyle,
} from './horseCustomization';
import {
  buildCinchedBedrollGeometry,
  buildContinuousBraidGeometry,
  buildContouredSkirtGeometry,
  buildCurvedBagFlapGeometry,
  buildCurvedFenderGeometry,
  buildCurvedHairCardGeometry,
  buildDomedConchoGeometry,
  buildFlatStrapGeometry,
  buildHollowBuckleGroup,
  buildPillowedPouchGeometry,
  buildSculptedHornGeometry,
  buildSculptedManeDrapeGeometry,
  buildSculptedMohawkGeometry,
  buildSculptedPollCrownGeometry,
  buildSculptedTailPlumeGeometry,
  buildTapaderoHoodGeometry,
  getHairCardTextures,
  getHairStrandTexture,
  getTooledLeatherTexture,
} from './horseSculpt';

export {
  DEFAULT_HORSE_HAIR,
  DEFAULT_HORSE_TACK,
  HORSE_COATS,
  HORSE_HAIR_COLORS,
  type CoatPalette,
  type HorseBedrollStyle,
  type HorseBlanketStyle,
  type HorseBridleStyle,
  type HorseCoatId,
  type HorseHairColorId,
  type HorseHairConfig,
  type HorseHornStyle,
  type HorseManeStyle,
  type HorseSaddleStyle,
  type HorseSaddlebagStyle,
  type HorseStirrupStyle,
  type HorseTackConfig,
  type HorseTailStyle,
};

const UP = new THREE.Vector3(0, 1, 0);
const DEG = Math.PI / 180;

export type HorsePresetPoseId = 'stand' | 'graze' | 'gallopPose' | 'trotPose' | 'alert';

export interface HorseLegAngles {
  /** Rotasi pangkal paha/bahu (derajat, + = ayun maju ke +Z) */
  upperPitch: number;
  /** Tekukan lutut depan / hock belakang (derajat) */
  midBend: number;
  /** Sudut pergelangan fetlock / kuku relatif tanah (derajat) */
  fetlockBend: number;
  /** Bukaan samping kecil (derajat) */
  splay: number;
}

export interface HorsePoseParams {
  /** Tinggi root tambahan dari tanah (m, >0 saat melayang/lompat) */
  rootLift: number;
  /** Pitch seluruh badan (derajat, + = mendongak/rear, - = menukik) */
  bodyPitch: number;
  /** Roll badan samping (derajat) */
  bodyRoll: number;
  /** Sudut leher dari vertikal (derajat: ~34° berdiri gagah, ~122° merumput) */
  neckPitch: number;
  /** Toleh leher kiri/kanan (derajat) */
  neckYaw: number;
  /** Angguk kepala relatif sudut alami (derajat, + = mendongak, - = menunduk) */
  headPitch: number;
  /** Toleh kepala tambahan (derajat) */
  headYaw: number;
  /** Miring kepala (derajat) */
  headRoll: number;
  /** Sudut siaga telinga (derajat: + maju siaga, - rebah ke belakang) */
  earPerk: number;
  /** Angkatan pangkal ekor (derajat: 0 normal, +42 berkibar saat lari) */
  tailLift: number;
  /** Kibasan ekor kiri-kanan (derajat) */
  tailSwish: number;
  /** Kedipan mata (0 = terbuka penuh, 1 = terpejam) */
  blink: number;
  /** Keempat tungkai: [FL, FR, HL, HR] */
  legs: [HorseLegAngles, HorseLegAngles, HorseLegAngles, HorseLegAngles];
}

export function makeHorsePresetPose(id: HorsePresetPoseId): HorsePoseParams {
  switch (id) {
    case 'graze':
      // Persis pose merumput di tengah-bawah lembar referensi!
      return {
        rootLift: -0.02,
        bodyPitch: -4,
        bodyRoll: 0,
        neckPitch: 120,
        neckYaw: 3,
        headPitch: -18,
        headYaw: 2,
        headRoll: -2,
        earPerk: 6,
        tailLift: -2,
        tailSwish: 5,
        blink: 0,
        legs: [
          { upperPitch: 7, midBend: 4, fetlockBend: -4, splay: 1.2 },
          { upperPitch: -6, midBend: 3, fetlockBend: 3, splay: -1.2 },
          { upperPitch: 2, midBend: 8, fetlockBend: -4, splay: 0.8 },
          { upperPitch: -4, midBend: 10, fetlockBend: -3, splay: -0.8 },
        ],
      };
    case 'gallopPose':
      // Persis pose lari kencang (gallop) di kiri-bawah lembar referensi!
      return {
        rootLift: 0.12,
        bodyPitch: 10,
        bodyRoll: 0,
        neckPitch: 42,
        neckYaw: 0,
        headPitch: 14,
        headYaw: 0,
        headRoll: 0,
        earPerk: -8,
        tailLift: 40,
        tailSwish: 0,
        blink: 0,
        legs: [
          // FL menjulur maju
          { upperPitch: 44, midBend: 14, fetlockBend: -12, splay: 1.2 },
          // FR menekuk lutut ke belakang (tuck ikonik kuda!)
          { upperPitch: 22, midBend: 70, fetlockBend: 28, splay: -1.2 },
          // HL mendorong kuat ke belakang
          { upperPitch: -42, midBend: 16, fetlockBend: 22, splay: 1.2 },
          // HR mendorong ke belakang dengan tekukan hock
          { upperPitch: -26, midBend: 34, fetlockBend: 18, splay: -1.2 },
        ],
      };
    case 'trotPose':
      return {
        rootLift: 0.04,
        bodyPitch: 1.5,
        bodyRoll: 0,
        neckPitch: 32,
        neckYaw: 0,
        headPitch: 4,
        headYaw: 0,
        headRoll: 0,
        earPerk: 12,
        tailLift: 22,
        tailSwish: -5,
        blink: 0,
        legs: [
          { upperPitch: 26, midBend: 38, fetlockBend: 12, splay: 0.8 },
          { upperPitch: -18, midBend: 8, fetlockBend: 8, splay: -0.8 },
          { upperPitch: -20, midBend: 14, fetlockBend: 10, splay: 0.8 },
          { upperPitch: 22, midBend: 28, fetlockBend: 8, splay: -0.8 },
        ],
      };
    case 'alert':
      return {
        rootLift: 0,
        bodyPitch: 2,
        bodyRoll: 0,
        neckPitch: 26,
        neckYaw: -15,
        headPitch: 6,
        headYaw: -12,
        headRoll: 4,
        earPerk: 16,
        tailLift: 14,
        tailSwish: 8,
        blink: 0,
        legs: [
          { upperPitch: 3, midBend: 2, fetlockBend: 0, splay: 0.8 },
          { upperPitch: 14, midBend: 44, fetlockBend: 20, splay: -0.8 },
          { upperPitch: -2, midBend: 9, fetlockBend: -3, splay: 0.8 },
          { upperPitch: 1, midBend: 8, fetlockBend: -2, splay: -0.8 },
        ],
      };
    case 'stand':
    default:
      // Pose berdiri turnaround referensi (kompak, dagu agak merunduk anggun, kaki tegak sejajar)
      return {
        rootLift: 0,
        bodyPitch: 0,
        bodyRoll: 0,
        neckPitch: 32,
        neckYaw: 0,
        headPitch: 0,
        headYaw: 0,
        headRoll: 0,
        earPerk: 8,
        tailLift: 6,
        tailSwish: 0,
        blink: 0,
        legs: [
          { upperPitch: 1, midBend: 2, fetlockBend: 0, splay: 0.5 },
          { upperPitch: -1, midBend: 2, fetlockBend: 0, splay: -0.5 },
          { upperPitch: -2, midBend: 9, fetlockBend: -4, splay: 0.6 },
          { upperPitch: -3, midBend: 10, fetlockBend: -4, splay: -0.6 },
        ],
      };
  }
}

/* ═══════════════════════ DIMENSI ANATOMI KUDA PROPORSIONAL (METER) ═══════════════════════ */
export const HORSE_DIM = {
  /** Faktor skala badan, leher, kepala, ekor & pelana (kaki stickman tetap ukuran asli!) */
  bodyScaleX: 1.35,
  bodyScaleY: 1.35,
  bodyScaleZ: 1.42,
  /** Tinggi garis tengah barrel saat berdiri (dinaikkan agar ruang tinggi kaki di bawah perut tetap pas!) */
  barrelCenterY: 0.97,
  /** Posisi bahu depan & pinggul belakang (dalam meter dunia) — bahu digeser maju ke dada depan & pinggul digeser mundur ke croup belakang */
  frontShoulderX: 0.148,
  frontShoulderY: 0.75,
  frontShoulderZ: 0.440,
  hindHipX: 0.154,
  hindHipY: 0.77,
  hindHipZ: -0.418,
  /** Panjang segmen tungkai depan (ukuran kaki tetap pas sesuai proporsi stickman!) */
  frontUpperLen: 0.345,
  frontLowerLen: 0.305,
  frontHoofH: 0.11,
  /** Panjang segmen tungkai belakang */
  hindUpperLen: 0.355,
  hindLowerLen: 0.325,
  hindHoofH: 0.11,
  /** Ketebalan batang stickman */
  stickRodR: 0.029,
  stickJointR: 0.032,
  /** Koordinat lokal pangkal leher & ekor di dalam `bodyGroup` (sebelum dikali `bodyScale`) */
  neckLocalY: 0.10,
  neckBaseZ: 0.27,
  neckLen: 0.42,
  tailLocalY: 0.19,
  tailBaseZ: -0.44,
} as const;

/* ═══════════════════════ UTILITAS PAHAT GEOMETRI TOON + OUTLINE ═══════════════════════ */

function makeHorseToonGradient(): THREE.DataTexture {
  const data = new Uint8Array([
    172, 164, 158, 255,
    235, 232, 228, 255,
    255, 253, 250, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

interface LoftStation {
  pos: THREE.Vector3;
  rx: number;
  ryTop: number;
  ryBot: number;
  pear?: number;
  topColor: THREE.Color;
  botColor?: THREE.Color;
}

function buildLoftedOrganGeometry(
  stations: LoftStation[],
  subdivPerSpan = 5,
  radialSegs = 28
): THREE.BufferGeometry {
  const nSpan = stations.length - 1;
  const totalRings = nSpan * subdivPerSpan + 1;

  const posCurve = new THREE.CatmullRomCurve3(stations.map((s) => s.pos.clone()), false, 'catmullrom', 0.45);

  const sampleScalar = (getter: (s: LoftStation) => number, u: number): number => {
    const f = Math.max(0, Math.min(nSpan, u * nSpan));
    const idx = Math.min(nSpan - 1, Math.floor(f));
    const lt = f - idx;
    const st = lt * lt * (3 - 2 * lt);
    const p0 = getter(stations[Math.max(0, idx - 1)]);
    const p1 = getter(stations[idx]);
    const p2 = getter(stations[idx + 1]);
    const p3 = getter(stations[Math.min(nSpan, idx + 2)]);
    const cr =
      0.5 *
      (2 * p1 +
        (-p0 + p2) * lt +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * lt * lt +
        (-p0 + 3 * p1 - 3 * p2 + p3) * lt * lt * lt);
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(p1, p2, st), cr, 0.65);
  };

  const sampleColor = (pickBot: boolean, u: number, target: THREE.Color): THREE.Color => {
    const f = Math.max(0, Math.min(nSpan, u * nSpan));
    const idx = Math.min(nSpan - 1, Math.floor(f));
    const lt = f - idx;
    const st = lt * lt * (3 - 2 * lt);
    const cA = pickBot ? stations[idx].botColor ?? stations[idx].topColor : stations[idx].topColor;
    const cB = pickBot ? stations[idx + 1].botColor ?? stations[idx + 1].topColor : stations[idx + 1].topColor;
    return target.copy(cA).lerp(cB, st);
  };

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const cTop = new THREE.Color();
  const cBot = new THREE.Color();
  const cMix = new THREE.Color();
  const tangent = new THREE.Vector3();
  const sideAxis = new THREE.Vector3();
  const upAxis = new THREE.Vector3();
  const refUp = new THREE.Vector3(0, 1, 0);

  for (let r = 0; r < totalRings; r++) {
    const u = r / (totalRings - 1);
    const center = posCurve.getPoint(u);
    posCurve.getTangent(u, tangent).normalize();

    refUp.set(0, 1, 0);
    if (Math.abs(tangent.dot(refUp)) > 0.94) refUp.set(0, 0, -1);
    sideAxis.crossVectors(refUp, tangent).normalize();
    upAxis.crossVectors(tangent, sideAxis).normalize();

    const rx = Math.max(0.003, sampleScalar((s) => s.rx, u));
    const ryTop = Math.max(0.003, sampleScalar((s) => s.ryTop, u));
    const ryBot = Math.max(0.003, sampleScalar((s) => s.ryBot, u));
    const pear = sampleScalar((s) => s.pear ?? 0, u);

    sampleColor(false, u, cTop);
    sampleColor(true, u, cBot);

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const ang = v * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);

      const ry = ca >= 0 ? ryTop : ryBot;
      const widthMod = 1 + pear * (0.35 - 0.65 * ca);
      const lx = sa * rx * widthMod;
      const ly = ca * ry;

      const vx = center.x + sideAxis.x * lx + upAxis.x * ly;
      const vy = center.y + sideAxis.y * lx + upAxis.y * ly;
      const vz = center.z + sideAxis.z * lx + upAxis.z * ly;

      positions.push(vx, vy, vz);
      const shadeT = THREE.MathUtils.smoothstep(-ca, -0.25, 0.85);
      cMix.copy(cTop).lerp(cBot, shadeT);
      colors.push(cMix.r, cMix.g, cMix.b);
      uvs.push(v, u);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < totalRings - 1; r++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = r * stride + j;
      const b = a + 1;
      const c = (r + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const startCenter = posCurve.getPoint(0);
  sampleColor(false, 0, cTop);
  const startIdx = positions.length / 3;
  positions.push(startCenter.x, startCenter.y, startCenter.z);
  colors.push(cTop.r, cTop.g, cTop.b);
  uvs.push(0.5, 0);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(startIdx, j, j + 1);
  }

  const endCenter = posCurve.getPoint(1);
  sampleColor(false, 1, cTop);
  const endIdx = positions.length / 3;
  positions.push(endCenter.x, endCenter.y, endCenter.z);
  colors.push(cTop.r, cTop.g, cTop.b);
  uvs.push(0.5, 1);
  const lastRing = (totalRings - 1) * stride;
  for (let j = 0; j < radialSegs; j++) {
    indices.push(endIdx, lastRing + j + 1, lastRing + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildSmoothOutlineGeometry(src: THREE.BufferGeometry, thickness: number): THREE.BufferGeometry {
  const g = src.clone();
  const pos = g.getAttribute('position');
  const n = pos.count;

  const accum = new Map<string, THREE.Vector3>();
  g.computeVertexNormals();
  const norm = g.getAttribute('normal');

  for (let i = 0; i < n; i++) {
    const key = `${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`;
    let v = accum.get(key);
    if (!v) {
      v = new THREE.Vector3();
      accum.set(key, v);
    }
    v.x += norm.getX(i);
    v.y += norm.getY(i);
    v.z += norm.getZ(i);
  }

  for (const v of accum.values()) {
    if (v.lengthSq() > 1e-8) v.normalize();
  }

  for (let i = 0; i < n; i++) {
    const key = `${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`;
    const sn = accum.get(key)!;
    pos.setXYZ(
      i,
      pos.getX(i) + sn.x * thickness,
      pos.getY(i) + sn.y * thickness,
      pos.getZ(i) + sn.z * thickness
    );
  }
  pos.needsUpdate = true;
  return g;
}

function buildHoofGeometry(): THREE.BufferGeometry {
  const cTop = new THREE.Color(0xffffff);
  const cBot = new THREE.Color(0x9a9a9a);
  const stations: LoftStation[] = [
    { pos: new THREE.Vector3(0, 0.110, -0.008), rx: 0.041, ryTop: 0.043, ryBot: 0.041, topColor: cTop, botColor: cTop },
    { pos: new THREE.Vector3(0, 0.055, 0.005), rx: 0.049, ryTop: 0.053, ryBot: 0.046, topColor: cTop, botColor: cBot },
    { pos: new THREE.Vector3(0, 0.004, 0.015), rx: 0.055, ryTop: 0.059, ryBot: 0.050, topColor: cBot, botColor: cBot },
  ];
  return buildLoftedOrganGeometry(stations, 3, 20);
}

function clearGroupMeshes(group: THREE.Object3D) {
  while (group.children.length > 0) {
    const ch = group.children[0];
    group.remove(ch);
    ch.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
  }
}

/* ═══════════════════════ KELAS MODEL UTAMA: `HorseModel` ═══════════════════════ */

export type HorseLocoIKParams = Parameters<HorseModel['applyLocomotionWorldIK']>[0];

/**
 * Kaki ragdoll di dalam parameter IK (rekaman take / pose key): sendi lutut (carpus / hock) dunia + mode.
 * 1 = ragdoll murni (kaki mengikuti partikel fisika), 2 = bangkit (IK anatomis, kuku terkunci di tanah).
 */
export interface HorseRagLegs {
  mode: 1 | 2;
  mids: ReadonlyArray<{ x: number; y: number; z: number }>;
}
const _ragEul = new THREE.Euler();
const _ragV = new THREE.Vector3();
const _ragV2 = new THREE.Vector3();

export class HorseModel {
  readonly group = new THREE.Group();
  /** Filter dari editor animasi studio (offset keyframe user). Hanya dipasang selama stage menggambar film. */
  paramFilter: ((p: HorseLocoIKParams) => HorseLocoIKParams) | null = null;
  /** Parameter IK dasar (sebelum filter) & akhir terakhir — dibaca gizmo animasi. */
  lastBaseIK: HorseLocoIKParams | null = null;
  lastIK: HorseLocoIKParams | null = null;
  get jointInfo() {
    return this.lastIK?.joints;
  }
  readonly pickables: THREE.Object3D[] = [];

  readonly bodyGroup = new THREE.Group();
  readonly neckGroup = new THREE.Group();
  readonly headGroup = new THREE.Group();
  readonly earLeftGroup = new THREE.Group();
  readonly earRightGroup = new THREE.Group();
  readonly tailGroup = new THREE.Group();

  readonly saddleGroup = new THREE.Group();
  readonly blanketGroup = new THREE.Group();
  readonly breastcollarGroup = new THREE.Group();
  readonly bridleGroup = new THREE.Group();
  readonly saddlebagGroup = new THREE.Group();
  readonly lanternGroup = new THREE.Group();
  readonly bedrollGroup = new THREE.Group();

  private maneGroup = new THREE.Group();
  private forelockGroup = new THREE.Group();
  private tailHairGroup = new THREE.Group();
  private saddleBodyGroup = new THREE.Group();
  private hornGroup = new THREE.Group();
  private stirrupLeftContent = new THREE.Group();
  private stirrupRightContent = new THREE.Group();
  private bridleContentGroup = new THREE.Group();

  private gradMap = makeHorseToonGradient();

  private outlineMat = new THREE.MeshBasicMaterial({ color: 0x18110e, side: THREE.BackSide });
  private stickInkMat = new THREE.MeshBasicMaterial({ color: 0x141110 });
  private eyeMat = new THREE.MeshBasicMaterial({ color: 0x120b08 });
  private coatBodyMat: THREE.MeshToonMaterial;
  private coatNeckMat: THREE.MeshToonMaterial;
  private coatHeadMat: THREE.MeshToonMaterial;
  private coatEarMat: THREE.MeshToonMaterial;
  private maneVertMat: THREE.MeshToonMaterial;
  private hairBraidMat: THREE.MeshToonMaterial;
  private hairCardMat: THREE.MeshToonMaterial;
  private hairWhiskMat: THREE.MeshToonMaterial;
  private hoofMat: THREE.MeshToonMaterial;

  private leatherDarkMat: THREE.MeshToonMaterial;
  private leatherWarmMat: THREE.MeshToonMaterial;
  private leatherStrapMat: THREE.MeshToonMaterial;
  private tooledLeatherMat: THREE.MeshToonMaterial;
  private brassMat: THREE.MeshToonMaterial;
  private silverMat: THREE.MeshToonMaterial;
  private ironMat: THREE.MeshToonMaterial;
  private woodMat: THREE.MeshToonMaterial;
  private rawhideMat: THREE.MeshToonMaterial;
  private canvasMat: THREE.MeshToonMaterial;
  private crimsonTrimMat: THREE.MeshToonMaterial;
  private ropeMat: THREE.MeshToonMaterial;
  private blanketMat: THREE.MeshToonMaterial;
  private bedrollMat: THREE.MeshToonMaterial;
  private lanternGlassMat: THREE.MeshBasicMaterial;
  private shadowMat: THREE.MeshBasicMaterial;

  private unitCyl = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false);
  private unitSph = new THREE.SphereGeometry(1, 22, 16);
  private hoofGeo = buildHoofGeometry();
  private hoofOutGeo = buildSmoothOutlineGeometry(this.hoofGeo, 0.008);

  private legUpperRod: THREE.Mesh[] = [];
  private legLowerRod: THREE.Mesh[] = [];
  private jointTop: THREE.Mesh[] = [];
  private jointMid: THREE.Mesh[] = [];
  private jointFetlock: THREE.Mesh[] = [];
  private hooves: THREE.Group[] = [];

  private eyeLeft!: THREE.Mesh;
  private eyeRight!: THREE.Mesh;
  private stirrupLeftGroup = new THREE.Group();
  private stirrupRightGroup = new THREE.Group();
  private reinLeftMesh!: THREE.Mesh;
  private reinRightMesh!: THREE.Mesh;
  private bitAnchorLeft = new THREE.Object3D();
  private bitAnchorRight = new THREE.Object3D();
  private neckReinGuideLeft = new THREE.Object3D();
  private neckReinGuideRight = new THREE.Object3D();
  private pommelAnchor = new THREE.Object3D();
  private contactShadow!: THREE.Mesh;

  private earDynamicMeshes: Array<{ mesh: THREE.Mesh; build: (pal: CoatPalette) => THREE.BufferGeometry }> = [];
  /** Daftar geometri di dalam `bodyGroup` yang ikut melengkung mengikuti tulang belakang (`spineBendDeg`) */
  private spineBendTargets: Array<{
    geo: THREE.BufferGeometry;
    restPos: Float32Array;
    restNorm: Float32Array | null;
  }> = [];
  private appliedSpineBendRad = 0;

  private curCoat: HorseCoatId = 'chestnut';
  private curTack: HorseTackConfig = { ...DEFAULT_HORSE_TACK };
  private curHair: HorseHairConfig = { ...DEFAULT_HORSE_HAIR };
  private curPose: HorsePoseParams = makeHorsePresetPose('stand');

  private computedJoints: {
    top: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    mid: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    fetlock: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    hoof: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  } = {
    top: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    mid: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    fetlock: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
    hoof: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()],
  };

  private tmpA = new THREE.Vector3();
  private tmpMid = new THREE.Vector3();

  constructor() {
    this.group.name = 'RigmoHorse3D';
    const pal = HORSE_COATS[this.curCoat];
    const coatTex = getHorseCoatTextures(this.curCoat);

    this.coatBodyMat = new THREE.MeshToonMaterial({ map: coatTex.bodyTex, gradientMap: this.gradMap });
    this.coatNeckMat = new THREE.MeshToonMaterial({ map: coatTex.neckTex, gradientMap: this.gradMap });
    this.coatHeadMat = new THREE.MeshToonMaterial({ map: coatTex.headTex, gradientMap: this.gradMap });
    this.coatEarMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.gradMap });
    this.maneVertMat = new THREE.MeshToonMaterial({
      map: getHairStrandTexture('smooth'),
      vertexColors: true,
      gradientMap: this.gradMap,
    });
    this.hairBraidMat = new THREE.MeshToonMaterial({
      map: getHairStrandTexture('braid'),
      vertexColors: true,
      gradientMap: this.gradMap,
    });
    const lockCardTex = getHairCardTextures('lock');
    this.hairCardMat = new THREE.MeshToonMaterial({
      map: lockCardTex.map,
      alphaMap: lockCardTex.alphaMap,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      vertexColors: true,
      gradientMap: this.gradMap,
    });
    const whiskCardTex = getHairCardTextures('whisk');
    this.hairWhiskMat = new THREE.MeshToonMaterial({
      map: whiskCardTex.map,
      alphaMap: whiskCardTex.alphaMap,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      vertexColors: true,
      gradientMap: this.gradMap,
    });
    this.hoofMat = new THREE.MeshToonMaterial({
      color: pal.hoof,
      vertexColors: true,
      gradientMap: this.gradMap,
    });

    this.leatherDarkMat = new THREE.MeshToonMaterial({ color: 0x583522, gradientMap: this.gradMap });
    this.leatherWarmMat = new THREE.MeshToonMaterial({ color: 0x72452b, gradientMap: this.gradMap });
    this.leatherStrapMat = new THREE.MeshToonMaterial({ color: 0x3e2417, gradientMap: this.gradMap });
    this.tooledLeatherMat = new THREE.MeshToonMaterial({
      map: getTooledLeatherTexture(this.curTack.saddleStyle),
      gradientMap: this.gradMap,
    });
    this.brassMat = new THREE.MeshToonMaterial({ color: 0xd4aa62, gradientMap: this.gradMap });
    this.silverMat = new THREE.MeshToonMaterial({ color: 0xd8dde5, gradientMap: this.gradMap });
    this.ironMat = new THREE.MeshToonMaterial({ color: 0x585d66, gradientMap: this.gradMap });
    this.woodMat = new THREE.MeshToonMaterial({ color: 0xa97445, gradientMap: this.gradMap });
    this.rawhideMat = new THREE.MeshToonMaterial({ color: 0xcab08a, gradientMap: this.gradMap });
    this.canvasMat = new THREE.MeshToonMaterial({ color: 0xb79f79, gradientMap: this.gradMap });
    this.crimsonTrimMat = new THREE.MeshToonMaterial({ color: 0x992c26, gradientMap: this.gradMap });
    this.ropeMat = new THREE.MeshToonMaterial({ color: 0xc4aa7e, gradientMap: this.gradMap });
    this.blanketMat = new THREE.MeshToonMaterial({
      map: getBlanketTexture(this.curTack.blanketStyle),
      gradientMap: this.gradMap,
    });
    this.bedrollMat = new THREE.MeshToonMaterial({
      map: getBedrollTexture(this.curTack.bedrollStyle),
      gradientMap: this.gradMap,
    });
    this.lanternGlassMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x120d0a,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });

    this.group.add(this.bodyGroup);
    this.bodyGroup.position.set(0, HORSE_DIM.barrelCenterY, 0);
    this.bodyGroup.scale.set(HORSE_DIM.bodyScaleX, HORSE_DIM.bodyScaleY, HORSE_DIM.bodyScaleZ);

    this.neckGroup.position.set(0, HORSE_DIM.neckLocalY, HORSE_DIM.neckBaseZ);
    this.bodyGroup.add(this.neckGroup);

    this.headGroup.position.set(0, HORSE_DIM.neckLen, 0.02);
    this.neckGroup.add(this.headGroup);

    this.tailGroup.position.set(0, HORSE_DIM.tailLocalY, HORSE_DIM.tailBaseZ);
    this.bodyGroup.add(this.tailGroup);

    this.buildBodyAndHaunches();
    this.buildNeckAndMane();
    this.buildHeadEarsAndForelock();
    this.buildTail();
    this.buildStickmanLegs();
    this.buildWesternTack();
    this.buildContactShadow();
    this.captureSpineDeformTargets();

    this.setHair(this.curHair);
    this.setTack(this.curTack);
    this.setPose(this.curPose);
  }

  private addOutlinedOrgan(
    parent: THREE.Object3D,
    buildGeo: (pal: CoatPalette) => THREE.BufferGeometry,
    mat: THREE.Material,
    outlineThickness = 0.012,
    trackEarDynamic = false
  ): THREE.Mesh {
    const geo = buildGeo(HORSE_COATS[this.curCoat]);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    this.pickables.push(mesh);

    if (outlineThickness > 0) {
      const outGeo = buildSmoothOutlineGeometry(geo, outlineThickness);
      const outMesh = new THREE.Mesh(outGeo, this.outlineMat);
      outMesh.name = 'InkOutline';
      outMesh.castShadow = false;
      mesh.add(outMesh);
    }

    if (trackEarDynamic) {
      this.earDynamicMeshes.push({ mesh, build: buildGeo });
    }
    return mesh;
  }

  /* ─────────────────── 1. BADAN BARREL KOMPAK-ATLETIS MULUS ─────────────────── */
  private barrelRootMesh!: THREE.Mesh;

  private registerSpineGeo(geo: THREE.BufferGeometry) {
    const posAttr = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!posAttr) return;
    const normAttr = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
    this.spineBendTargets.push({
      geo,
      restPos: new Float32Array(posAttr.array as ArrayLike<number>),
      restNorm: normAttr ? new Float32Array(normAttr.array as ArrayLike<number>) : null,
    });
  }

  private captureSpineDeformTargets() {
    this.spineBendTargets.length = 0;
    const collectTree = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          this.registerSpineGeo((obj as THREE.Mesh).geometry);
        }
      });
    };
    if (this.barrelRootMesh) collectTree(this.barrelRootMesh);
    collectTree(this.blanketGroup);
    collectTree(this.breastcollarGroup);
    this.appliedSpineBendRad = 0;
  }

  /** Evaluasi titik & sudut singgung pada busur lengkung tulang belakang kuda (`bendRad > 0` = melengkung ke KIRI `+X`). */
  private evalSpineArc(x0: number, z0: number, bendRad: number, out: { x: number; z: number; yaw: number }) {
    if (Math.abs(bendRad) < 1e-4) {
      out.x = x0;
      out.z = z0;
      out.yaw = 0;
      return;
    }
    const k = bendRad / 0.76;
    const theta = k * z0;
    const r = 1 / k;
    const xc = r * (1 - Math.cos(theta));
    const zc = r * Math.sin(theta);
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    out.x = xc + x0 * ct;
    out.z = zc - x0 * st;
    out.yaw = theta;
  }

  private applySpineBendDeformation(bendDeg: number) {
    const bendRad = THREE.MathUtils.clamp(bendDeg, -30, 30) * DEG;
    if (Math.abs(bendRad - this.appliedSpineBendRad) > 0.0008) {
      this.appliedSpineBendRad = bendRad;
      const k = Math.abs(bendRad) < 1e-4 ? 0 : bendRad / 0.76;
      const invK = k !== 0 ? 1 / k : 0;

      for (let t = 0; t < this.spineBendTargets.length; t++) {
        const { geo, restPos, restNorm } = this.spineBendTargets[t];
        const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
        const posArr = posAttr.array as Float32Array;
        const normAttr = restNorm ? (geo.getAttribute('normal') as THREE.BufferAttribute) : null;
        const normArr = normAttr ? (normAttr.array as Float32Array) : null;

        if (k === 0) {
          posArr.set(restPos);
          if (normArr && restNorm) normArr.set(restNorm);
        } else {
          for (let i = 0; i < restPos.length; i += 3) {
            const x0 = restPos[i];
            const y0 = restPos[i + 1];
            const z0 = restPos[i + 2];
            const theta = k * z0;
            const ct = Math.cos(theta);
            const st = Math.sin(theta);
            const xc = invK * (1 - ct);
            const zc = invK * st;
            posArr[i] = xc + x0 * ct;
            posArr[i + 1] = y0;
            posArr[i + 2] = zc - x0 * st;

            if (normArr && restNorm) {
              const nx = restNorm[i];
              const nz = restNorm[i + 2];
              normArr[i] = nx * ct + nz * st;
              normArr[i + 1] = restNorm[i + 1];
              normArr[i + 2] = -nx * st + nz * ct;
            }
          }
        }
        posAttr.needsUpdate = true;
        if (normAttr) normAttr.needsUpdate = true;
      }
    }

    // Ikutkan posisi pangkal leher, pangkal ekor, tas pelana, & bedroll mengikuti lengkungan tulang belakang!
    const tmp = { x: 0, z: 0, yaw: 0 };
    this.evalSpineArc(0, HORSE_DIM.neckBaseZ, bendRad, tmp);
    this.neckGroup.position.set(tmp.x, HORSE_DIM.neckLocalY, tmp.z);

    this.evalSpineArc(0, HORSE_DIM.tailBaseZ, bendRad, tmp);
    this.tailGroup.position.set(tmp.x, HORSE_DIM.tailLocalY, tmp.z);

    this.evalSpineArc(0, -0.20, bendRad, tmp);
    this.saddlebagGroup.position.set(tmp.x, 0, tmp.z + 0.20);
    this.saddlebagGroup.rotation.y = tmp.yaw;

    this.evalSpineArc(0, -0.24, bendRad, tmp);
    this.bedrollGroup.position.set(tmp.x, 0, tmp.z + 0.24);
    this.bedrollGroup.rotation.y = tmp.yaw;
  }

  private buildBodyAndHaunches() {
    // Barrel kuda tunggal dengan UV seamless untuk 14 tekstur coat polos & bercorak!
    const cWhite = new THREE.Color(0xffffff);
    this.barrelRootMesh = this.addOutlinedOrgan(
      this.bodyGroup,
      () => {
        const stations: LoftStation[] = [
          { pos: new THREE.Vector3(0, 0.06, -0.465), rx: 0.072, ryTop: 0.082, ryBot: 0.075, pear: 0.03, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, 0.065, -0.40), rx: 0.178, ryTop: 0.212, ryBot: 0.205, pear: 0.07, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, 0.048, -0.27), rx: 0.214, ryTop: 0.242, ryBot: 0.232, pear: 0.09, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, 0.025, -0.09), rx: 0.218, ryTop: 0.222, ryBot: 0.238, pear: 0.10, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, 0.022, 0.09), rx: 0.222, ryTop: 0.226, ryBot: 0.244, pear: 0.09, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, 0.042, 0.24), rx: 0.208, ryTop: 0.248, ryBot: 0.232, pear: 0.06, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, 0.032, 0.365), rx: 0.182, ryTop: 0.205, ryBot: 0.202, pear: 0.03, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, 0.022, 0.44), rx: 0.125, ryTop: 0.138, ryBot: 0.138, pear: 0.01, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, 0.020, 0.472), rx: 0.056, ryTop: 0.062, ryBot: 0.062, pear: 0, topColor: cWhite, botColor: cWhite },
        ];
        return buildLoftedOrganGeometry(stations, 5, 32);
      },
      this.coatBodyMat,
      0.013,
      false
    );
  }

  /* ─────────────────── 2. LEHER BEROTOT & SURAI MODULAR (MANE) ─────────────────── */
  private buildNeckAndMane() {
    const cWhite = new THREE.Color(0xffffff);
    this.addOutlinedOrgan(
      this.neckGroup,
      () => {
        const L = HORSE_DIM.neckLen;
        const stations: LoftStation[] = [
          { pos: new THREE.Vector3(0, -0.13, -0.02), rx: 0.155, ryTop: 0.195, ryBot: 0.180, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, 0.02, -0.005), rx: 0.148, ryTop: 0.192, ryBot: 0.165, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, L * 0.38, 0.008), rx: 0.132, ryTop: 0.176, ryBot: 0.144, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, L * 0.74, 0.016), rx: 0.114, ryTop: 0.152, ryBot: 0.125, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, L * 1.02, 0.02), rx: 0.098, ryTop: 0.128, ryBot: 0.108, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, L * 1.12, 0.02), rx: 0.062, ryTop: 0.075, ryBot: 0.065, topColor: cWhite, botColor: cWhite },
        ];
        return buildLoftedOrganGeometry(stations, 4, 26);
      },
      this.coatNeckMat,
      0.012,
      false
    );

    this.neckReinGuideLeft.position.set(0.145, HORSE_DIM.neckLen * 0.36, 0.03);
    this.neckReinGuideRight.position.set(-0.145, HORSE_DIM.neckLen * 0.36, 0.03);
    this.neckGroup.add(this.neckReinGuideLeft, this.neckReinGuideRight, this.maneGroup);
  }

  private rebuildManeAndForelock() {
    clearGroupMeshes(this.maneGroup);
    clearGroupMeshes(this.forelockGroup);

    const pal = HORSE_COATS[this.curCoat];
    const hair = resolveHairPalette(pal, this.curHair.hairColor);
    const rootHex = new THREE.Color(hair.main).multiplyScalar(0.86).getHex();
    const midHex = hair.main;
    const tipHex = hair.highlight;
    const style = this.curHair.maneStyle;
    const L = HORSE_DIM.neckLen;

    const addHairMesh = (
      parent: THREE.Object3D,
      geo: THREE.BufferGeometry,
      mat: THREE.Material = this.maneVertMat,
      outlineT = 0
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      if (outlineT > 0) {
        const out = new THREE.Mesh(buildSmoothOutlineGeometry(geo, outlineT), this.outlineMat);
        out.castShadow = false;
        m.add(out);
      }
      return m;
    };

    // Exact outer surface of the neck (including ink outline!) at any height y ∈ [0.02 .. L*1.24]
    const yTopNeck = L * 1.22;
    const yBotNeck = 0.04;
    const pointOnNeck = (yVal: number, sideSign: number, theta: number, lift: number): THREE.Vector3 => {
      const u = THREE.MathUtils.clamp((yTopNeck - yVal) / Math.max(0.05, yTopNeck - yBotNeck), 0, 1.15);
      const pollCurve = Math.pow(Math.max(0, 1 - u / 0.25), 1.5);
      const zCenter = THREE.MathUtils.lerp(0.022, -0.005, Math.min(1, u)) + pollCurve * 0.018;
      const rx = THREE.MathUtils.lerp(0.096, 0.162, Math.pow(Math.min(1.12, u), 0.78)) + lift;
      const ry = THREE.MathUtils.lerp(0.122, 0.204, Math.pow(Math.min(1.12, u), 0.78)) + lift;
      return new THREE.Vector3(
        sideSign * Math.sin(theta) * rx,
        yVal,
        zCenter - Math.cos(theta) * ry
      );
    };

    // Soft RDR2-grade layered feathered hair-card Forelock fanning cleanly between BOTH ears across the forehead!
    const addFeatheredForelock = (variant: 'natural' | 'long' | 'short' | 'braidNatural') => {
      // Subtle slim inner poll base nestled snugly between ears (z = -0.118 -> +0.025) so ZERO bald gap ever shows!
      addHairMesh(
        this.forelockGroup,
        buildSculptedPollCrownGeometry({
          mode: variant === 'braidNatural' ? 'braidCrest' : 'drape',
          mainHex: midHex,
          highlightHex: tipHex,
        }),
        this.maneVertMat,
        0
      );

      // Multi-layered curved 3D feathered hair cards sweeping cleanly from poll between ears down the forehead!
      const isLongFl = variant === 'long';
      const isShortFl = variant === 'short';
      const lenMul = isLongFl ? 1.28 : isShortFl ? 0.72 : variant === 'braidNatural' ? 0.86 : 1.0;

      // 8 staggered wispy feathered cards fanning gently left-center-right across the brow (exact RDR2 feathered look!)
      const cards: Array<{
        x0: number;
        xMid: number;
        xTip: number;
        yLift: number;
        reach: number;
        wBase: number;
        wMid: number;
        wTip: number;
        arch: number;
        mat: THREE.Material;
      }> = [
        // Deep dense foundation cards hugging the forehead curve
        { x0: 0.0, xMid: -0.004, xTip: -0.010, yLift: 0.006, reach: 0.148 * lenMul, wBase: 0.076, wMid: 0.082, wTip: 0.056, arch: 0.016, mat: this.hairCardMat },
        { x0: 0.016, xMid: 0.036, xTip: 0.052, yLift: 0.005, reach: 0.128 * lenMul, wBase: 0.058, wMid: 0.062, wTip: 0.040, arch: 0.013, mat: this.hairCardMat },
        { x0: -0.016, xMid: -0.036, xTip: -0.052, yLift: 0.005, reach: 0.126 * lenMul, wBase: 0.058, wMid: 0.060, wTip: 0.038, arch: 0.013, mat: this.hairCardMat },
        // Mid overlapping silky lock cards
        { x0: 0.008, xMid: 0.014, xTip: 0.008, yLift: 0.014, reach: 0.158 * lenMul, wBase: 0.062, wMid: 0.068, wTip: 0.048, arch: 0.014, mat: this.hairCardMat },
        { x0: -0.008, xMid: -0.022, xTip: -0.030, yLift: 0.014, reach: 0.152 * lenMul, wBase: 0.060, wMid: 0.064, wTip: 0.044, arch: 0.014, mat: this.hairCardMat },
        // Outer airy feathered wisps draping softly over brow & browband!
        { x0: 0.0, xMid: -0.006, xTip: -0.014, yLift: 0.022, reach: 0.168 * lenMul, wBase: 0.050, wMid: 0.058, wTip: 0.042, arch: 0.012, mat: this.hairWhiskMat },
        { x0: 0.022, xMid: 0.044, xTip: 0.060, yLift: 0.018, reach: 0.138 * lenMul, wBase: 0.042, wMid: 0.048, wTip: 0.034, arch: 0.011, mat: this.hairWhiskMat },
        { x0: -0.022, xMid: -0.044, xTip: -0.058, yLift: 0.018, reach: 0.134 * lenMul, wBase: 0.042, wMid: 0.046, wTip: 0.032, arch: 0.011, mat: this.hairWhiskMat },
      ];

      for (const c of cards) {
        // Forehead contour from poll (`z = -0.068, y = 0.172`) arching over crown (`z = 0, y = 0.168`) down brow (`z = +0.16, y = 0.04`)
        const z1 = -0.065;
        const z2 = 0.008;
        const z3 = 0.008 + c.reach * 0.56;
        const z4 = 0.008 + c.reach;
        const yAtZ = (z: number, xAbs: number) => {
          const browY = z < 0 ? 0.168 : 0.168 - Math.pow(z / 0.18, 1.38) * 0.132;
          return browY - xAbs * xAbs * 1.65 + c.yLift;
        };
        const pts = [
          new THREE.Vector3(c.x0, 0.166 + c.yLift * 0.6, z1),
          new THREE.Vector3(c.x0 * 0.9 + c.xMid * 0.25, yAtZ(z2, Math.abs(c.x0)), z2),
          new THREE.Vector3(c.xMid, yAtZ(z3, Math.abs(c.xMid)), z3),
          new THREE.Vector3(c.xTip, yAtZ(z4, Math.abs(c.xTip)), z4),
        ];
        addHairMesh(
          this.forelockGroup,
          buildCurvedHairCardGeometry({
            points: pts,
            widthBase: c.wBase,
            widthMid: c.wMid,
            widthTip: c.wTip,
            archCurve: c.arch,
            initNormal: new THREE.Vector3(c.xTip * 2.5, 0.85, 0.52).normalize(),
            rootHex,
            midHex,
            tipHex,
            lengthSegs: 12,
            widthSegs: 4,
          }),
          c.mat,
          0
        );
      }

      // Rear-poll bridge hair cards draping smoothly from behind the ears onto the upper nape (seamless fusion!)
      for (const [bx, dropY, w] of [
        [0.012, 0.075, 0.066],
        [0.036, 0.088, 0.056],
        [-0.018, 0.062, 0.048],
      ] as const) {
        addHairMesh(
          this.forelockGroup,
          buildCurvedHairCardGeometry({
            points: [
              new THREE.Vector3(bx * 0.4, 0.168, -0.045),
              new THREE.Vector3(bx, 0.156, -0.095),
              new THREE.Vector3(bx * 1.45, 0.118 - dropY * 0.35, -0.128),
              new THREE.Vector3(bx * 1.65, 0.082 - dropY, -0.138),
            ],
            widthBase: w,
            widthMid: w * 1.08,
            widthTip: w * 0.72,
            archCurve: 0.010,
            initNormal: new THREE.Vector3(bx * 2.0, 0.35, -0.92).normalize(),
            rootHex,
            midHex,
            tipHex,
            lengthSegs: 10,
            widthSegs: 4,
          }),
          this.hairCardMat,
          0
        );
      }
    };

    if (style === 'braided') {
      // ── RDR2-GRADE BRAIDED MANE: Soft Feathered Forelock + 8 Triangular Root Gathers + Evenly Spaced Parallel Gravity Braids + Feathered Whisks! ──
      addFeatheredForelock('braidNatural');

      const braidCount = 8;
      for (let i = 0; i < braidCount; i++) {
        const t = i / (braidCount - 1);
        const y0 = THREE.MathUtils.lerp(L * 1.18, 0.11, t);
        const arch = Math.sin(t * Math.PI * 0.86 + 0.14);
        // Natural RDR2 braided lengths: shorter behind ears & near saddle, longest through mid-neck!
        const braidLen = THREE.MathUtils.lerp(0.115, 0.210, arch);
        const whiskLen = THREE.MathUtils.lerp(0.058, 0.085, arch);

        // 1) Crisp Triangular Sectioned Root Gather Fan wrapping cleanly OVER the crest into the braid start!
        const pRootTop = pointOnNeck(y0 + 0.008, 1, -0.24, 0.009);
        const pRootCrest = pointOnNeck(y0 + 0.004, 1, 0.20, 0.012);
        const pRootShoulder = pointOnNeck(y0 - braidLen * 0.15, 1, 0.68, 0.012);
        const pBraidStart = pointOnNeck(y0 - braidLen * 0.27, 1, 0.96, 0.011);

        addHairMesh(
          this.maneGroup,
          buildCurvedHairCardGeometry({
            points: [pRootTop, pRootCrest, pRootShoulder, pBraidStart],
            widthBase: 0.068,
            widthMid: 0.048,
            widthTip: 0.018,
            archCurve: 0.009,
            initNormal: new THREE.Vector3(0.45, 0.12, -0.88).normalize(),
            rootHex,
            midHex,
            tipHex,
            lengthSegs: 10,
            widthSegs: 4,
          }),
          this.hairCardMat,
          0
        );

        // 2) Slender, Crisp, Evenly-Spaced Parallel 3-Strand Braid hanging straight down with gravity!
        const pMid1 = pointOnNeck(y0 - braidLen * 0.50, 1, 1.14, 0.011);
        pMid1.z += braidLen * 0.05;
        const pMid2 = pointOnNeck(y0 - braidLen * 0.76, 1, 1.24, 0.011);
        pMid2.z += braidLen * 0.11;
        const pTie = pointOnNeck(y0 - braidLen, 1, 1.32, 0.011);
        pTie.z += braidLen * 0.17;

        const braidPts = [pRootShoulder.clone(), pBraidStart.clone(), pMid1, pMid2, pTie];
        addHairMesh(
          this.maneGroup,
          buildContinuousBraidGeometry({
            points: braidPts,
            radiusTop: 0.0122,
            radiusBot: 0.0070,
            weaves: 4.5,
            mainHex: midHex,
            highlightHex: tipHex,
            lengthSegs: 28,
            radialSegs: 10,
            initNormal: new THREE.Vector3(0.92, 0.08, -0.35).normalize(),
          }),
          this.hairBraidMat,
          0
        );

        // 3) Crisp Tie Band wrapping snugly around the lower end of the braid
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0026, 6, 12), this.leatherStrapMat);
        band.position.copy(pTie);
        band.rotation.set(Math.PI * 0.34, 0, -0.08);
        this.maneGroup.add(band);

        // 4) Delicate Feathered Paintbrush Whisk Tip (2 crossed curved feathered alpha-tested whisk cards!)
        const pWhiskMid = pTie.clone().add(new THREE.Vector3(0.005, -whiskLen * 0.50, whiskLen * 0.28));
        const pWhiskEnd = pTie.clone().add(new THREE.Vector3(0.002, -whiskLen, whiskLen * 0.52));
        for (const normHint of [
          new THREE.Vector3(0.95, 0.05, -0.25).normalize(),
          new THREE.Vector3(0.25, 0.45, 0.85).normalize(),
        ]) {
          addHairMesh(
            this.maneGroup,
            buildCurvedHairCardGeometry({
              points: [pTie.clone(), pWhiskMid, pWhiskEnd],
              widthBase: 0.016,
              widthMid: 0.024,
              widthTip: 0.018,
              archCurve: 0.005,
              initNormal: normHint,
              rootHex: midHex,
              midHex,
              tipHex,
              lengthSegs: 8,
              widthSegs: 3,
            }),
            this.hairWhiskMat,
            0
          );
        }
      }
      return;
    }

    if (style === 'mohawk') {
      // ── RDR2-GRADE ROACHED MOHAWK: Slim Hair-Fiber Core + 34 Shingled Upright Feathered Hair-Card Tufts All The Way Over Top of Head! ──
      addHairMesh(this.maneGroup, buildSculptedMohawkGeometry(L, midHex, tipHex), this.maneVertMat, 0);
      addHairMesh(
        this.forelockGroup,
        buildSculptedPollCrownGeometry({ mode: 'mohawk', mainHex: midHex, highlightHex: tipHex }),
        this.maneVertMat,
        0
      );

      // 24 shingled upright feathered mohawk tufts along the entire neck crest (real brushed stiff horsehair bristles!)
      for (let i = 0; i < 24; i++) {
        const u = i / 23;
        const y = THREE.MathUtils.lerp(L * 1.22, 0.06, u);
        const pBase = pointOnNeck(y, 1, 0, -0.004);
        const witherArch = Math.sin(Math.min(1, u * 0.72 + 0.28) * Math.PI);
        const h = 0.042 + 0.066 * Math.pow(Math.max(0, witherArch), 0.55);
        const leanX = (i % 2 === 0 ? 1 : -1) * 0.007;
        addHairMesh(
          this.maneGroup,
          buildCurvedHairCardGeometry({
            points: [
              pBase.clone(),
              pBase.clone().add(new THREE.Vector3(leanX * 0.5, h * 0.14, -h * 0.52)),
              pBase.clone().add(new THREE.Vector3(leanX, h * 0.30, -h)),
            ],
            widthBase: 0.036,
            widthMid: 0.040,
            widthTip: 0.028,
            archCurve: 0.008,
            initNormal: new THREE.Vector3(0, 0.92, 0.38).normalize(),
            rootHex,
            midHex,
            tipHex,
            lengthSegs: 8,
            widthSegs: 3,
          }),
          this.hairWhiskMat,
          0
        );
      }

      // 10 shingled upright feathered tufts arching cleanly OVER THE TOP OF THE HEAD between both ears!
      const headCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.085, -0.125),
        new THREE.Vector3(0, 0.148, -0.090),
        new THREE.Vector3(0, 0.168, -0.036),
        new THREE.Vector3(0, 0.160, 0.022),
        new THREE.Vector3(0, 0.130, 0.078),
        new THREE.Vector3(0, 0.096, 0.115),
      ]);
      for (let i = 0; i < 10; i++) {
        const u = i / 9;
        const p0 = headCurve.getPoint(u);
        const frontFade = 1 - THREE.MathUtils.smoothstep(u, 0.50, 1.0) * 0.72;
        const h = (0.072 + 0.015 * Math.sin(u * Math.PI)) * frontFade;
        const dir = new THREE.Vector3(0, THREE.MathUtils.lerp(0.65, 0.95, u), THREE.MathUtils.lerp(-0.75, 0.32, u)).normalize();
        addHairMesh(
          this.forelockGroup,
          buildCurvedHairCardGeometry({
            points: [p0.clone(), p0.clone().addScaledVector(dir, h * 0.55), p0.clone().addScaledVector(dir, h)],
            widthBase: 0.032 * frontFade + 0.012,
            widthMid: 0.034 * frontFade + 0.010,
            widthTip: 0.020 * frontFade + 0.008,
            archCurve: 0.006,
            initNormal: new THREE.Vector3(1, 0, 0),
            rootHex,
            midHex,
            tipHex,
            lengthSegs: 7,
            widthSegs: 3,
          }),
          this.hairWhiskMat,
          0
        );
      }
      return;
    }

    // ── RDR2-GRADE FLOWING / LONG / SHORT MANE: Slim Hair-Fiber Inner Core + 24-32 Multi-Tier Curved Feathered Hair Cards + Soft Feathered Forelock! ──
    const isLong = style === 'long';
    const isShort = style === 'short';

    // 1) Soft layered feathered Forelock between the ears + rear-poll bridge into mane!
    addFeatheredForelock(isLong ? 'long' : isShort ? 'short' : 'natural');

    // 2) Slimmed, hair-fiber-textured inner crest core (NO thick black Play-Doh outline — provides dense silky base volume underneath the feathered cards!)
    addHairMesh(
      this.maneGroup,
      buildSculptedManeDrapeGeometry({
        neckLen: L,
        side: 1,
        drapeMin: isLong ? 0.09 : isShort ? 0.042 : 0.062,
        drapeMax: isLong ? 0.18 : isShort ? 0.078 : 0.118,
        thickness: isLong ? 0.015 : isShort ? 0.011 : 0.013,
        flareOut: isLong ? 0.014 : 0.006,
        scallopCount: 6,
        scallopAmp: 0.15,
        mainHex: midHex,
        highlightHex: tipHex,
      }),
      this.maneVertMat,
      0
    );

    // 3) TWO staggered overlapping depth tiers of Curved 3D Feathered Hair Cards draping smoothly down the neck flank along gravity!
    const tierConfigs: Array<{
      count: number;
      liftBase: number;
      flare: number;
      lenScale: number;
      widthScale: number;
      mat: THREE.Material;
    }> = [
      // Under-layer: lush wide feathered locks forming the rich silky flowing body
      {
        count: isLong ? 16 : isShort ? 13 : 14,
        liftBase: 0.014,
        flare: isLong ? 0.022 : isShort ? 0.006 : 0.012,
        lenScale: 1.0,
        widthScale: 1.08,
        mat: this.hairCardMat,
      },
      // Outer layer: airy, windswept feathered strand wisps giving unmistakable real horsehair tips!
      {
        count: isLong ? 14 : isShort ? 10 : 12,
        liftBase: 0.024,
        flare: isLong ? 0.042 : isShort ? 0.012 : 0.024,
        lenScale: isLong ? 1.10 : isShort ? 0.94 : 1.05,
        widthScale: 0.86,
        mat: this.hairWhiskMat,
      },
    ];

    for (let tIdx = 0; tIdx < tierConfigs.length; tIdx++) {
      const tc = tierConfigs[tIdx];
      for (let i = 0; i < tc.count; i++) {
        const u = (i + (tIdx === 1 ? 0.35 : 0)) / Math.max(1, tc.count - (tIdx === 1 ? 0.3 : 1));
        const uc = THREE.MathUtils.clamp(u, 0, 1);
        const y0 = THREE.MathUtils.lerp(L * 1.22, 0.08, uc);
        const arch = Math.sin(Math.pow(uc, 0.84) * Math.PI);
        const pollFull = THREE.MathUtils.lerp(0.72, 1.0, THREE.MathUtils.smoothstep(uc, 0, 0.12));
        const witherTaper = 1 - THREE.MathUtils.smoothstep(uc, 0.80, 1.0) * 0.52;

        const baseDrop = isLong
          ? THREE.MathUtils.lerp(0.16, 0.32, Math.pow(Math.max(0, arch), 0.45))
          : isShort
            ? THREE.MathUtils.lerp(0.075, 0.135, Math.pow(Math.max(0, arch), 0.5))
            : THREE.MathUtils.lerp(0.11, 0.22, Math.pow(Math.max(0, arch), 0.48));
        const drop = baseDrop * tc.lenScale * pollFull * witherTaper * (0.94 + 0.12 * Math.sin(i * 2.7 + tIdx));

        const maxTheta = THREE.MathUtils.clamp(0.95 + drop * 1.65, 1.02, 1.44);
        const waveZ = Math.sin(i * 1.9 + tIdx * 1.4) * (isLong ? 0.018 : 0.010);

        const p0 = pointOnNeck(y0, 1, -0.14, tc.liftBase * 0.65);
        const p1 = pointOnNeck(y0 - drop * 0.18, 1, maxTheta * 0.42, tc.liftBase + tc.flare * 0.25);
        p1.z += drop * 0.06;
        const p2 = pointOnNeck(y0 - drop * 0.56, 1, maxTheta * 0.86, tc.liftBase + tc.flare * 0.72);
        p2.z += drop * 0.20 + waveZ * 0.5;
        const p3 = pointOnNeck(y0 - drop, 1, maxTheta, tc.liftBase + tc.flare * 1.15);
        p3.z += drop * 0.36 + waveZ;

        const lockW = (isLong ? 0.078 : isShort ? 0.062 : 0.070) * tc.widthScale;
        addHairMesh(
          this.maneGroup,
          buildCurvedHairCardGeometry({
            points: [p0, p1, p2, p3],
            widthBase: lockW * 0.88,
            widthMid: lockW * 1.12,
            widthTip: lockW * 0.84,
            archCurve: 0.012,
            initNormal: new THREE.Vector3(0.55, 0.14, -0.82).normalize(),
            rollEndRad: (i % 2 === 0 ? 1 : -1) * (isLong ? 0.16 : 0.08),
            rootHex,
            midHex,
            tipHex,
            lengthSegs: 12,
            widthSegs: 4,
          }),
          tc.mat,
          0
        );
      }
    }

    // 4) Extra subtle counter-drape feathered cards on the opposite crest edge (`side = -1`) for `long` Mustang richness!
    if (isLong) {
      for (let i = 0; i < 8; i++) {
        const u = i / 7;
        const y0 = THREE.MathUtils.lerp(L * 1.16, 0.14, u);
        const drop = THREE.MathUtils.lerp(0.08, 0.15, Math.sin(u * Math.PI));
        const p0 = pointOnNeck(y0, -1, -0.06, 0.012);
        const p1 = pointOnNeck(y0 - drop * 0.35, -1, 0.45, 0.018);
        const p2 = pointOnNeck(y0 - drop, -1, 0.85, 0.028);
        p2.z += drop * 0.24;
        addHairMesh(
          this.maneGroup,
          buildCurvedHairCardGeometry({
            points: [p0, p1, p2],
            widthBase: 0.060,
            widthMid: 0.068,
            widthTip: 0.048,
            archCurve: 0.010,
            initNormal: new THREE.Vector3(-0.55, 0.14, -0.82).normalize(),
            rootHex,
            midHex,
            tipHex,
            lengthSegs: 10,
            widthSegs: 4,
          }),
          this.hairCardMat,
          0
        );
      }
    }
  }

  /* ─────────────────── 3. KEPALA, MONCONG, CORAK WAJAH, MATA, TELINGA & PONI ─────────────────── */
  private buildHeadEarsAndForelock() {
    const cWhite = new THREE.Color(0xffffff);
    this.addOutlinedOrgan(
      this.headGroup,
      () => {
        const stations: LoftStation[] = [
          { pos: new THREE.Vector3(0, 0.042, -0.105), rx: 0.082, ryTop: 0.088, ryBot: 0.082, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, 0.026, -0.02), rx: 0.126, ryTop: 0.132, ryBot: 0.138, pear: 0.05, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, 0.005, 0.075), rx: 0.118, ryTop: 0.116, ryBot: 0.118, pear: 0.03, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, -0.022, 0.165), rx: 0.102, ryTop: 0.095, ryBot: 0.094, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, -0.036, 0.200), rx: 0.104, ryTop: 0.092, ryBot: 0.092, pear: 0.05, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, -0.050, 0.275), rx: 0.098, ryTop: 0.086, ryBot: 0.086, pear: 0.06, topColor: cWhite, botColor: cWhite },
          { pos: new THREE.Vector3(0, -0.056, 0.308), rx: 0.056, ryTop: 0.048, ryBot: 0.048, topColor: cWhite, botColor: cWhite },
        ];
        return buildLoftedOrganGeometry(stations, 5, 28);
      },
      this.coatHeadMat,
      0.011,
      false
    );

    const eyeGeo = new THREE.CapsuleGeometry(0.019, 0.032, 8, 16);
    this.eyeLeft = new THREE.Mesh(eyeGeo, this.eyeMat);
    this.eyeRight = new THREE.Mesh(eyeGeo, this.eyeMat);

    this.eyeLeft.position.set(0.108, 0.032, 0.092);
    this.eyeLeft.rotation.set(-0.22, 0.48, 0.08);
    this.eyeLeft.scale.set(0.68, 1, 0.95);

    this.eyeRight.position.set(-0.108, 0.032, 0.092);
    this.eyeRight.rotation.set(-0.22, -0.48, -0.08);
    this.eyeRight.scale.set(0.68, 1, 0.95);

    this.headGroup.add(this.eyeLeft, this.eyeRight, this.forelockGroup);

    this.earLeftGroup.position.set(0.076, 0.132, -0.025);
    this.earRightGroup.position.set(-0.076, 0.132, -0.025);
    this.headGroup.add(this.earLeftGroup, this.earRightGroup);

    for (const [side, earGrp] of [
      [1, this.earLeftGroup],
      [-1, this.earRightGroup],
    ] as const) {
      this.addOutlinedOrgan(
        earGrp,
        (p) => {
          const cOuter = new THREE.Color(p.coatMain);
          const cInner = new THREE.Color(p.coatShade);
          return buildLoftedOrganGeometry(
            [
              { pos: new THREE.Vector3(0, -0.01, 0), rx: 0.028, ryTop: 0.024, ryBot: 0.024, topColor: cOuter, botColor: cInner },
              { pos: new THREE.Vector3(side * 0.010, 0.058, 0.010), rx: 0.036, ryTop: 0.022, ryBot: 0.028, topColor: cOuter, botColor: cInner },
              { pos: new THREE.Vector3(side * 0.015, 0.118, 0.018), rx: 0.024, ryTop: 0.016, ryBot: 0.020, topColor: cOuter, botColor: cInner },
              { pos: new THREE.Vector3(side * 0.017, 0.156, 0.024), rx: 0.007, ryTop: 0.007, ryBot: 0.007, topColor: cOuter, botColor: cOuter },
            ],
            3,
            16
          );
        },
        this.coatEarMat,
        0.008,
        true
      );

      const innerEar = new THREE.Mesh(
        new THREE.SphereGeometry(1, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0x46291c })
      );
      innerEar.position.set(side * 0.012, 0.068, 0.024);
      innerEar.scale.set(0.019, 0.048, 0.008);
      innerEar.rotation.z = -side * 0.10;
      earGrp.add(innerEar);
    }
  }

  /* ─────────────────── 4. EKOR MODULAR (NATURAL / LONG / SHORT / BRAIDED / WILD) ─────────────────── */
  private buildTail() {
    this.tailGroup.add(this.tailHairGroup);
  }

  private rebuildTail() {
    clearGroupMeshes(this.tailHairGroup);
    const pal = HORSE_COATS[this.curCoat];
    const hair = resolveHairPalette(pal, this.curHair.hairColor);
    const rootHex = new THREE.Color(hair.main).multiplyScalar(0.86).getHex();
    const midHex = hair.main;
    const tipHex = hair.highlight;
    const style = this.curHair.tailStyle;

    const addTailMesh = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material = this.maneVertMat,
      outlineT = 0
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      this.tailHairGroup.add(m);
      if (outlineT > 0) {
        const out = new THREE.Mesh(buildSmoothOutlineGeometry(geo, outlineT), this.outlineMat);
        out.castShadow = false;
        m.add(out);
      }
      return m;
    };

    if (style === 'braided') {
      // ── RDR2-GRADE BRAIDED TAIL: Feathered Dock Wrap + Slender Woven 3-Strand Braid + Leather Cuff + Lush Feathered Paintbrush Whisk! ──
      // 1) Compact hair-fiber dock core
      addTailMesh(
        buildSculptedTailPlumeGeometry({
          points: [
            new THREE.Vector3(0, 0.012, 0.026),
            new THREE.Vector3(0, 0.004, -0.048),
            new THREE.Vector3(0, -0.055, -0.105),
          ],
          widthBase: 0.048,
          widthMax: 0.036,
          depthBase: 0.044,
          depthMax: 0.034,
          peakAt: 0.35,
          cropped: true,
          mainHex: midHex,
          highlightHex: tipHex,
        }),
        this.maneVertMat,
        0
      );

      // 6 feathered hair-card wraps funneling cleanly from the tail dock into the start of the braid
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const sx = Math.sin(a);
        const sy = Math.cos(a);
        addTailMesh(
          buildCurvedHairCardGeometry({
            points: [
              new THREE.Vector3(sx * 0.042, 0.014 + sy * 0.036, 0.018),
              new THREE.Vector3(sx * 0.036, -0.010 + sy * 0.028, -0.055),
              new THREE.Vector3(sx * 0.018, -0.078 + sy * 0.014, -0.122),
            ],
            widthBase: 0.048,
            widthMid: 0.036,
            widthTip: 0.018,
            archCurve: 0.008,
            initNormal: new THREE.Vector3(sx, sy * 0.8 + 0.2, -0.45).normalize(),
            rootHex,
            midHex,
            tipHex,
            lengthSegs: 10,
            widthSegs: 3,
          }),
          this.hairCardMat,
          0
        );
      }

      // 2) Crisp, slender 3-strand interwoven braid textured with diagonal woven braid fibers (`hairBraidMat`!)
      const braidPts = [
        new THREE.Vector3(0, 0.004, -0.042),
        new THREE.Vector3(0, -0.045, -0.105),
        new THREE.Vector3(0, -0.155, -0.156),
        new THREE.Vector3(0, -0.275, -0.180),
        new THREE.Vector3(0, -0.378, -0.188),
      ];
      addTailMesh(
        buildContinuousBraidGeometry({
          points: braidPts,
          radiusTop: 0.034,
          radiusBot: 0.020,
          weaves: 6.5,
          mainHex: midHex,
          highlightHex: tipHex,
          lengthSegs: 48,
          radialSegs: 12,
          initNormal: new THREE.Vector3(0, 1, 0),
        }),
        this.hairBraidMat,
        0
      );

      // 3) Beveled leather tie cuff + twin brass rivets
      const cuffPts = [
        new THREE.Vector2(0.024, -0.022),
        new THREE.Vector2(0.029, -0.014),
        new THREE.Vector2(0.027, 0.0),
        new THREE.Vector2(0.029, 0.014),
        new THREE.Vector2(0.024, 0.022),
      ];
      const cuff = this.addTackPiece(this.tailHairGroup, new THREE.LatheGeometry(cuffPts, 20), this.leatherStrapMat, 0.003);
      cuff.position.set(0, -0.382, -0.188);
      for (const sx of [-0.028, 0.028]) {
        const stud = this.addTackPiece(
          this.tailHairGroup,
          new THREE.SphereGeometry(0.0055, 10, 8),
          this.brassMat,
          0.0015
        );
        stud.position.set(sx, -0.382, -0.188);
      }

      // 4) Lush radial feathered paintbrush whisk below the cuff (12 overlapping curved alpha-tested whisk cards!)
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const sx = Math.sin(a);
        const sz = Math.cos(a);
        const tier = i % 2;
        const wLen = tier === 0 ? 0.255 : 0.215;
        const spread = tier === 0 ? 0.056 : 0.034;
        addTailMesh(
          buildCurvedHairCardGeometry({
            points: [
              new THREE.Vector3(sx * 0.012, -0.384, -0.188 + sz * 0.012),
              new THREE.Vector3(sx * spread * 0.85, -0.384 - wLen * 0.36, -0.194 + sz * spread * 0.85),
              new THREE.Vector3(sx * spread * 1.05, -0.384 - wLen * 0.72, -0.200 + sz * spread * 0.92),
              new THREE.Vector3(sx * spread * 0.62, -0.384 - wLen, -0.192 + sz * spread * 0.50),
            ],
            widthBase: 0.032,
            widthMid: 0.068,
            widthTip: 0.052,
            archCurve: 0.012,
            initNormal: new THREE.Vector3(sx, 0.18, sz).normalize(),
            rootHex: midHex,
            midHex,
            tipHex,
            lengthSegs: 12,
            widthSegs: 4,
          }),
          tier === 0 ? this.hairWhiskMat : this.hairCardMat,
          0
        );
      }
      return;
    }

    // ── RDR2-GRADE FLOWING TAIL (`natural`, `long`, `short`, `wild`): Slim Fiber Core + 18-26 Layered Feathered 3D Hair Cards! ──
    const isLong = style === 'long';
    const isShort = style === 'short';
    const isWild = style === 'wild';

    const tailLen = isLong ? 0.74 : isShort ? 0.35 : isWild ? 0.64 : 0.56;
    const sweepBack = isWild ? -0.260 : isLong ? -0.228 : isShort ? -0.178 : -0.205;
    const tipZ = isWild ? -0.295 : isLong ? -0.252 : isShort ? -0.172 : -0.226;

    // 1) Slimmed sculpted inner tail volume core textured with 500 fine hair fibers (prevents any hollow see-through!)
    const coreLen = tailLen * 0.78;
    addTailMesh(
      buildSculptedTailPlumeGeometry({
        points: [
          new THREE.Vector3(0, 0.014, 0.028),
          new THREE.Vector3(0, 0.008, -0.082),
          new THREE.Vector3(0, -coreLen * 0.34, sweepBack * 0.85),
          new THREE.Vector3(0, -coreLen * 0.72, sweepBack * 0.96),
          new THREE.Vector3(0, -coreLen, sweepBack * 0.92),
        ],
        widthBase: 0.048,
        widthMax: isWild ? 0.078 : isLong ? 0.072 : isShort ? 0.060 : 0.068,
        depthBase: 0.044,
        depthMax: isWild ? 0.064 : isLong ? 0.060 : isShort ? 0.052 : 0.056,
        peakAt: 0.38,
        tipTaperExp: 1.05,
        cropped: isShort,
        mainHex: midHex,
        highlightHex: tipHex,
      }),
      this.maneVertMat,
      0
    );

    // 2) Two rich staggered circumferential tiers of Curved 3D Feathered Hair Cards wrapping 360° around the S-curve!
    const tailTiers: Array<{
      count: number;
      startFrac: number;
      lenMul: number;
      radX: number;
      radZ: number;
      cardW: number;
      mat: THREE.Material;
    }> = [
      // Inner full cascade tier (emerges right from the tail dock!)
      {
        count: isShort ? 10 : 12,
        startFrac: 0.0,
        lenMul: 0.96,
        radX: isWild ? 0.084 : isLong ? 0.074 : isShort ? 0.058 : 0.068,
        radZ: isWild ? 0.068 : isLong ? 0.060 : isShort ? 0.048 : 0.055,
        cardW: isWild ? 0.112 : isLong ? 0.104 : isShort ? 0.084 : 0.096,
        mat: this.hairCardMat,
      },
      // Outer airy sweeping feathered whisk tier (gives silky layered RDR2 tail silhouette!)
      {
        count: isWild ? 12 : isLong ? 12 : isShort ? 8 : 10,
        startFrac: 0.12,
        lenMul: isWild ? 1.06 : isLong ? 1.04 : isShort ? 1.0 : 1.02,
        radX: isWild ? 0.112 : isLong ? 0.092 : isShort ? 0.070 : 0.084,
        radZ: isWild ? 0.090 : isLong ? 0.074 : isShort ? 0.056 : 0.068,
        cardW: isWild ? 0.106 : isLong ? 0.098 : isShort ? 0.078 : 0.090,
        mat: this.hairWhiskMat,
      },
    ];

    for (let tIdx = 0; tIdx < tailTiers.length; tIdx++) {
      const tr = tailTiers[tIdx];
      for (let i = 0; i < tr.count; i++) {
        const ang = ((i + tIdx * 0.5) / tr.count) * Math.PI * 2;
        const sx = Math.sin(ang);
        const sz = Math.cos(ang); // +1 rear outer curve, -1 inner leg-facing side
        const lenVar = 0.92 + 0.16 * Math.sin(i * 2.3 + tIdx * 1.7);
        const len = tailLen * tr.lenMul * lenVar;
        const flareWild = isWild ? 1.24 + 0.18 * Math.cos(i * 3.1) : 1.0;

        // Spine points hugging the tail's graceful S-arch
        const p0 =
          tr.startFrac === 0
            ? new THREE.Vector3(sx * 0.026, 0.014 + sz * 0.018, 0.018 - Math.abs(sx) * 0.01)
            : new THREE.Vector3(sx * tr.radX * 0.58, -tailLen * 0.06 + sz * 0.022, sweepBack * 0.45 - sz * 0.024);
        const p1 = new THREE.Vector3(
          sx * tr.radX * 0.88 * flareWild,
          -len * 0.28,
          sweepBack * 0.84 - sz * tr.radZ * 0.78
        );
        const p2 = new THREE.Vector3(
          sx * tr.radX * 1.05 * flareWild,
          -len * 0.64,
          sweepBack - sz * tr.radZ * 0.95 * flareWild
        );
        const p3 = new THREE.Vector3(
          sx * tr.radX * (isWild ? 0.92 : isShort ? 0.72 : 0.58) * flareWild,
          -len,
          tipZ - sz * tr.radZ * (isWild ? 0.85 : 0.42)
        );

        addTailMesh(
          buildCurvedHairCardGeometry({
            points: [p0, p1, p2, p3],
            widthBase: tr.cardW * 0.68,
            widthMid: tr.cardW * 1.15,
            widthTip: tr.cardW * (isShort ? 0.88 : 0.76),
            archCurve: 0.016,
            initNormal: new THREE.Vector3(sx, 0.28, -sz - 0.15).normalize(),
            rollEndRad: sx * (isWild ? 0.26 : 0.10),
            rootHex,
            midHex,
            tipHex,
            lengthSegs: 14,
            widthSegs: 4,
          }),
          tr.mat,
          0
        );
      }
    }
  }

  /* ─────────────────── 5. KEEMPAT KAKI STICKMAN + KUKU 3D SEMI-REALISTIS ─────────────────── */
  private buildStickmanLegs() {
    for (let i = 0; i < 4; i++) {
      const uRod = new THREE.Mesh(this.unitCyl, this.stickInkMat);
      const lRod = new THREE.Mesh(this.unitCyl, this.stickInkMat);
      uRod.castShadow = true;
      lRod.castShadow = true;
      this.group.add(uRod, lRod);
      this.pickables.push(uRod, lRod);
      this.legUpperRod.push(uRod);
      this.legLowerRod.push(lRod);

      const jTop = new THREE.Mesh(this.unitSph, this.stickInkMat);
      const jMid = new THREE.Mesh(this.unitSph, this.stickInkMat);
      const jFet = new THREE.Mesh(this.unitSph, this.stickInkMat);
      jTop.scale.setScalar(HORSE_DIM.stickJointR * 1.04);
      jMid.scale.setScalar(HORSE_DIM.stickJointR * 1.08);
      jFet.scale.setScalar(HORSE_DIM.stickJointR * 0.98);
      jTop.castShadow = jMid.castShadow = jFet.castShadow = true;
      this.group.add(jTop, jMid, jFet);
      this.jointTop.push(jTop);
      this.jointMid.push(jMid);
      this.jointFetlock.push(jFet);

      const hoofGrp = new THREE.Group();
      const hoofMesh = new THREE.Mesh(this.hoofGeo, this.hoofMat);
      hoofMesh.castShadow = true;
      hoofMesh.receiveShadow = true;
      const hoofOut = new THREE.Mesh(this.hoofOutGeo, this.outlineMat);
      hoofGrp.add(hoofMesh, hoofOut);
      this.group.add(hoofGrp);
      this.pickables.push(hoofMesh);
      this.hooves.push(hoofGrp);
    }
  }

  /* ─────────────────── 6. PERLENGKAPAN KOBOI BARAT MODULAR 3D ─────────────────── */
  private addTackPiece(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    outlineT = 0.007,
    pickable = false
  ): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    if (pickable) this.pickables.push(m);
    if (outlineT > 0) {
      const out = new THREE.Mesh(buildSmoothOutlineGeometry(geo, outlineT), this.outlineMat);
      m.add(out);
    }
    return m;
  }

  private buildWesternTack() {
    this.bodyGroup.add(
      this.blanketGroup,
      this.saddleGroup,
      this.breastcollarGroup,
      this.saddlebagGroup,
      this.bedrollGroup,
      this.lanternGroup
    );
    this.headGroup.add(this.bridleGroup);

    // ── A. KAIN PELANA (SADDLE BLANKET — geometri persisten agar spine-bend deformation selalu utuh!) ──
    const blanketGeo = this.buildDrapedBlanketGeometry();
    this.addTackPiece(this.blanketGroup, blanketGeo, this.blanketMat, 0.008, true);

    // ── B. GRUP PELANA, TANDUK, & SANGGURDI PERSISTEN ──
    this.pommelAnchor.position.set(0, 0.345, 0.148);
    this.stirrupLeftGroup.position.set(0.228, 0.135, 0.02);
    this.stirrupRightGroup.position.set(-0.228, 0.135, 0.02);
    this.stirrupLeftGroup.add(this.stirrupLeftContent);
    this.stirrupRightGroup.add(this.stirrupRightContent);
    this.saddleGroup.add(
      this.saddleBodyGroup,
      this.hornGroup,
      this.pommelAnchor,
      this.stirrupLeftGroup,
      this.stirrupRightGroup
    );

    // ── C. TALI DADA (BREASTCOLLAR — persisten untuk spine-bend) ──
    const breastCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.218, 0.15, 0.08),
      new THREE.Vector3(0.212, 0.095, 0.28),
      new THREE.Vector3(0.135, 0.062, 0.43),
      new THREE.Vector3(0, 0.050, 0.472),
      new THREE.Vector3(-0.135, 0.062, 0.43),
      new THREE.Vector3(-0.212, 0.095, 0.28),
      new THREE.Vector3(-0.218, 0.15, 0.08),
    ]);
    this.addTackPiece(
      this.breastcollarGroup,
      new THREE.TubeGeometry(breastCurve, 32, 0.019, 10, false),
      this.leatherStrapMat,
      0.005
    );
    const chestBoss = this.addTackPiece(
      this.breastcollarGroup,
      new THREE.CylinderGeometry(0.030, 0.030, 0.018, 18),
      this.brassMat,
      0.004
    );
    chestBoss.position.set(0, 0.050, 0.476);
    chestBoss.rotation.x = Math.PI / 2;

    // ── D. BRIDLE & REINS ANCHORS PERSISTEN ──
    this.bitAnchorLeft.position.set(0.108, -0.052, 0.186);
    this.bitAnchorRight.position.set(-0.108, -0.052, 0.186);
    this.bridleGroup.add(this.bridleContentGroup, this.bitAnchorLeft, this.bitAnchorRight);

    const initReinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.1, 0.5),
      new THREE.Vector3(0, 1.0, 0.3),
      new THREE.Vector3(0, 1.2, 0.1),
    ]);
    this.reinLeftMesh = new THREE.Mesh(
      new THREE.TubeGeometry(initReinCurve, 16, 0.0085, 6, false),
      this.leatherStrapMat
    );
    this.reinRightMesh = new THREE.Mesh(
      new THREE.TubeGeometry(initReinCurve, 16, 0.0085, 6, false),
      this.leatherStrapMat
    );
    this.reinLeftMesh.castShadow = this.reinRightMesh.castShadow = true;
    // Tali kekang murni visual: dibentuk ulang SEKALI tepat sebelum digambar (bukan tiap tick fisika 120 Hz).
    const flush = () => this.flushReins();
    this.reinLeftMesh.onBeforeRender = flush;
    this.reinRightMesh.onBeforeRender = flush;
    this.reinLeftMesh.onBeforeShadow = flush;
    this.reinRightMesh.onBeforeShadow = flush;
    this.group.add(this.reinLeftMesh, this.reinRightMesh);

    // ── E. LENTERA GANTUNG MINI ──
    this.lanternGroup.position.set(-0.278, 0.11, -0.275);
    const lanCapTop = this.addTackPiece(
      this.lanternGroup,
      new THREE.ConeGeometry(0.038, 0.028, 12),
      this.leatherStrapMat,
      0.004
    );
    lanCapTop.position.set(0, 0.038, 0);
    const lanGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.022, 0.062, 12),
      this.lanternGlassMat
    );
    lanGlass.position.set(0, -0.004, 0);
    this.lanternGroup.add(lanGlass);
    const lanBase = this.addTackPiece(
      this.lanternGroup,
      new THREE.CylinderGeometry(0.030, 0.032, 0.022, 12),
      this.brassMat,
      0.004
    );
    lanBase.position.set(0, -0.044, 0);
    const lanHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.024, 0.004, 6, 14, Math.PI),
      this.brassMat
    );
    lanHandle.position.set(0, 0.052, 0);
    this.lanternGroup.add(lanHandle);

    // ── F. BEDROLL ANCHOR ──
    this.bedrollGroup.position.set(0, 0.272, -0.245);
  }

  private applySaddlePalette(style: HorseSaddleStyle) {
    if (style === 'vaquero') {
      this.leatherDarkMat.color.setHex(0x522819);
      this.leatherWarmMat.color.setHex(0x733a24);
      this.leatherStrapMat.color.setHex(0x452014);
    } else if (style === 'cavalry') {
      this.leatherDarkMat.color.setHex(0x6e4324);
      this.leatherWarmMat.color.setHex(0x8a5630);
      this.leatherStrapMat.color.setHex(0x523119);
    } else if (style === 'rancher') {
      this.leatherDarkMat.color.setHex(0x7c4e2a);
      this.leatherWarmMat.color.setHex(0x9b683b);
      this.leatherStrapMat.color.setHex(0x5a371c);
    } else if (style === 'outlaw') {
      // Maksimal abu-abu gelap terbaca jelas (TIDAK pernah hitam pekat!)
      this.leatherDarkMat.color.setHex(0x4b4f57);
      this.leatherWarmMat.color.setHex(0x616670);
      this.leatherStrapMat.color.setHex(0x444952);
    } else {
      // frontier default
      this.leatherDarkMat.color.setHex(0x583522);
      this.leatherWarmMat.color.setHex(0x72452b);
      this.leatherStrapMat.color.setHex(0x46291a);
    }
    this.tooledLeatherMat.map = getTooledLeatherTexture(style);
    this.tooledLeatherMat.needsUpdate = true;
  }

  private rebuildSaddle() {
    clearGroupMeshes(this.saddleBodyGroup);
    const style = this.curTack.saddleStyle;
    this.applySaddlePalette(style);
    if (style === 'none') return;

    const cW = new THREE.Color(0xffffff);
    const isVaquero = style === 'vaquero';
    const isCavalry = style === 'cavalry';
    const isRancher = style === 'rancher';
    const isOutlaw = style === 'outlaw';

    // 1) Dudukan Pelana (Ergonomic Sculpted Saddle Tree Seat — berkontur mulus!)
    const seatGeo = buildLoftedOrganGeometry(
      [
        {
          pos: new THREE.Vector3(0, isCavalry ? 0.252 : 0.260, isCavalry ? -0.145 : -0.160),
          rx: isRancher ? 0.156 : isCavalry ? 0.125 : 0.146,
          ryTop: isVaquero ? 0.052 : 0.046,
          ryBot: 0.032,
          topColor: cW,
        },
        {
          pos: new THREE.Vector3(0, isCavalry ? 0.238 : 0.234, -0.02),
          rx: isRancher ? 0.144 : isCavalry ? 0.118 : 0.134,
          ryTop: 0.034,
          ryBot: 0.038,
          topColor: cW,
        },
        {
          pos: new THREE.Vector3(0, 0.254, 0.095),
          rx: isRancher ? 0.154 : isCavalry ? 0.122 : 0.144,
          ryTop: 0.044,
          ryBot: 0.035,
          topColor: cW,
        },
        {
          pos: new THREE.Vector3(0, 0.260, 0.135),
          rx: isCavalry ? 0.075 : 0.088,
          ryTop: 0.034,
          ryBot: 0.028,
          topColor: cW,
        },
      ],
      5,
      24
    );
    this.addTackPiece(this.saddleBodyGroup, seatGeo, this.leatherDarkMat, 0.007);

    // Aksen tempat duduk khusus melengkung (ZERO BoxGeometry datar!)
    if (isOutlaw) {
      const inlayGeo = buildLoftedOrganGeometry(
        [
          { pos: new THREE.Vector3(0, 0.268, -0.115), rx: 0.082, ryTop: 0.015, ryBot: 0.008, topColor: cW },
          { pos: new THREE.Vector3(0, 0.258, -0.020), rx: 0.074, ryTop: 0.014, ryBot: 0.008, topColor: cW },
          { pos: new THREE.Vector3(0, 0.268, 0.068), rx: 0.066, ryTop: 0.014, ryBot: 0.008, topColor: cW },
        ],
        4,
        16
      );
      this.addTackPiece(this.saddleBodyGroup, inlayGeo, this.crimsonTrimMat, 0.0025);
    } else if (isCavalry) {
      // Authentic McClellan split-tree sculpted twin pads
      for (const side of [-1, 1]) {
        const padGeo = buildLoftedOrganGeometry(
          [
            { pos: new THREE.Vector3(side * 0.056, 0.262, -0.12), rx: 0.036, ryTop: 0.016, ryBot: 0.010, topColor: cW },
            { pos: new THREE.Vector3(side * 0.052, 0.252, -0.02), rx: 0.034, ryTop: 0.015, ryBot: 0.010, topColor: cW },
            { pos: new THREE.Vector3(side * 0.048, 0.264, 0.075), rx: 0.032, ryTop: 0.015, ryBot: 0.010, topColor: cW },
          ],
          4,
          14
        );
        this.addTackPiece(this.saddleBodyGroup, padGeo, this.leatherWarmMat, 0.003);
      }
    }

    // 2) Sandaran Belakang (Sculpted Rolled Cantle)
    const cantleH = isVaquero ? 0.352 : isCavalry ? 0.308 : isOutlaw ? 0.314 : 0.326;
    const cantleGeo = buildLoftedOrganGeometry(
      [
        { pos: new THREE.Vector3(-0.136, 0.266, -0.118), rx: 0.026, ryTop: 0.038, ryBot: 0.026, topColor: cW },
        { pos: new THREE.Vector3(0, cantleH, -0.172), rx: isVaquero ? 0.044 : 0.038, ryTop: isVaquero ? 0.056 : 0.050, ryBot: 0.036, topColor: cW },
        { pos: new THREE.Vector3(0.136, 0.266, -0.118), rx: 0.026, ryTop: 0.038, ryBot: 0.026, topColor: cW },
      ],
      6,
      20
    );
    this.addTackPiece(this.saddleBodyGroup, cantleGeo, this.leatherDarkMat, 0.0065);

    if (isVaquero) {
      const silverRim = this.addTackPiece(
        this.saddleBodyGroup,
        new THREE.TorusGeometry(0.102, 0.0085, 10, 22, Math.PI),
        this.silverMat,
        0.003
      );
      silverRim.position.set(0, cantleH - 0.016, -0.168);
      silverRim.rotation.x = -0.36;
    }

    // 3) Pommel / Swell Depan melengkung
    const forkGeo = buildLoftedOrganGeometry(
      [
        { pos: new THREE.Vector3(-0.126, 0.260, 0.088), rx: 0.028, ryTop: 0.038, ryBot: 0.028, topColor: cW },
        { pos: new THREE.Vector3(0, isCavalry ? 0.300 : 0.320, 0.122), rx: isRancher ? 0.048 : 0.042, ryTop: 0.048, ryBot: 0.034, topColor: cW },
        { pos: new THREE.Vector3(0.126, 0.260, 0.088), rx: 0.028, ryTop: 0.038, ryBot: 0.028, topColor: cW },
      ],
      6,
      20
    );
    this.addTackPiece(this.saddleBodyGroup, forkGeo, this.leatherDarkMat, 0.0065);

    // 4) Sabuk Perut (Cinch) — Rancher memakai double cinch!
    const cinchOffsets = isRancher ? [0.055, -0.055] : [0.028];
    for (const cz of cinchOffsets) {
      const cinchGeo = new THREE.TorusGeometry(0.236, isRancher ? 0.020 : 0.018, 12, 32, Math.PI * 1.18);
      const cinch = this.addTackPiece(this.saddleBodyGroup, cinchGeo, this.leatherStrapMat, 0.0045);
      cinch.position.set(0, 0.018, cz);
      cinch.rotation.set(0, 0, -Math.PI * 0.59);
      cinch.scale.set(0.96, 1.05, 1.35);
    }

    // 5) SAYAP / SKIRT PELANA KULIT UKIR 3D BERKONTUR MENGIKUTI BARREL KUDA (ZERO BoxGeometry!)
    const metalMat = isVaquero ? this.silverMat : isOutlaw ? this.ironMat : this.brassMat;
    for (const side of [-1, 1] as const) {
      // Main contoured Western tooled leather skirt draping cleanly outside the saddle blanket
      const skirtGeo = buildContouredSkirtGeometry({
        side,
        zFront: isRancher ? 0.162 : isCavalry ? 0.115 : isVaquero ? 0.155 : 0.145,
        zBack: isRancher ? -0.205 : isCavalry ? -0.145 : isVaquero ? -0.215 : -0.185,
        angTop: 0.34,
        angBot: isRancher ? 1.18 : isCavalry ? 0.94 : isVaquero ? 1.14 : 1.06,
        rounded: isRancher ? 0.28 : isVaquero ? 0.85 : isCavalry ? 0.65 : 0.58,
        scalloped: isVaquero,
        thick: 0.012,
        radiusOffset: 0.018,
      });
      this.addTackPiece(this.saddleBodyGroup, skirtGeo, this.tooledLeatherMat, 0.0055);

      // Upper contoured seat jockey flap tucked cleanly over the upper skirt
      const jockeyGeo = buildContouredSkirtGeometry({
        side,
        zFront: 0.095,
        zBack: -0.125,
        angTop: 0.28,
        angBot: 0.78,
        rounded: 0.72,
        thick: 0.010,
        radiusOffset: 0.028,
      });
      this.addTackPiece(this.saddleBodyGroup, jockeyGeo, this.leatherDarkMat, 0.0045);

      // Rigging D-ring positioned cleanly forward of the stirrup fender at cinch junction!
      const rigRing = this.addTackPiece(
        this.saddleBodyGroup,
        new THREE.TorusGeometry(0.017, 0.0042, 8, 16),
        metalMat,
        0.0025
      );
      rigRing.position.set(side * 0.244, 0.118, 0.068);
      rigRing.rotation.set(0, Math.PI / 2, -side * 0.15);

      if (isVaquero) {
        // 3 Domed silver conchos + hanging saddle strings along scalloped Vaquero skirt!
        const conchoSpec: Array<[number, number]> = [
          [-0.145, 0.78],
          [-0.020, 0.90],
          [0.100, 0.78],
        ];
        for (const [cz, angMag] of conchoSpec) {
          const ang = side * angMag;
          const backLift = 0.018 + 0.015 * Math.pow((cz - 0.01) / 0.22, 2);
          const rX = 0.252;
          const rY = 0.256;
          const concho = this.addTackPiece(
            this.saddleBodyGroup,
            buildDomedConchoGeometry(0.020),
            this.silverMat,
            0.0025
          );
          concho.position.set(Math.sin(ang) * rX, backLift + Math.cos(ang) * rY, cz);
          concho.rotation.z = -ang;
        }
      } else if (isRancher) {
        // Sculpted rawhide laced edge welt along lower roping skirt
        const weltPts: THREE.Vector3[] = [];
        for (let k = 0; k <= 8; k++) {
          const f = k / 8;
          const cz = THREE.MathUtils.lerp(-0.19, 0.15, f);
          const ang = side * 1.14;
          const backLift = 0.018 + 0.015 * Math.pow((cz - 0.01) / 0.22, 2);
          weltPts.push(new THREE.Vector3(Math.sin(ang) * 0.252, backLift + Math.cos(ang) * 0.256, cz));
        }
        this.addTackPiece(
          this.saddleBodyGroup,
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(weltPts), 16, 0.007, 8, false),
          this.rawhideMat,
          0.0025
        );
      } else if (isCavalry) {
        // Twin military brass coat-strap rigging rings fore & aft
        for (const cz of [-0.125, 0.100]) {
          const ring = this.addTackPiece(
            this.saddleBodyGroup,
            new THREE.TorusGeometry(0.019, 0.0045, 8, 16),
            this.brassMat,
            0.0025
          );
          ring.position.set(side * 0.206, 0.208, cz);
          ring.rotation.y = Math.PI / 2;
        }
      } else if (isOutlaw) {
        // Domed gunmetal rivets arcing along Outlaw swept skirt
        for (const [cz, angMag] of [
          [-0.12, 0.88],
          [-0.02, 0.96],
          [0.08, 0.88],
        ] as const) {
          const ang = side * angMag;
          const backLift = 0.018 + 0.015 * Math.pow((cz - 0.01) / 0.22, 2);
          const stud = this.addTackPiece(
            this.saddleBodyGroup,
            buildDomedConchoGeometry(0.013),
            this.ironMat,
            0.002
          );
          stud.position.set(Math.sin(ang) * 0.252, backLift + Math.cos(ang) * 0.256, cz);
          stud.rotation.z = -ang;
        }
      }
    }
  }

  private rebuildHorn() {
    clearGroupMeshes(this.hornGroup);
    const style = this.curTack.hornStyle;
    if (style === 'none' || this.curTack.saddleStyle === 'none') return;

    const hornRoot = new THREE.Group();
    hornRoot.position.set(0, 0.324, 0.126);
    hornRoot.rotation.x = style === 'roping' ? 0.28 : 0.32;
    this.hornGroup.add(hornRoot);

    if (style === 'brass' || style === 'silver') {
      const capMat = style === 'silver' ? this.silverMat : this.brassMat;
      const { neckGeo, capGeo } = buildSculptedHornGeometry('metalCap');
      this.addTackPiece(hornRoot, neckGeo, this.leatherDarkMat, 0.0045);
      this.addTackPiece(hornRoot, capGeo, capMat, 0.0045);

      const collar = this.addTackPiece(
        hornRoot,
        new THREE.TorusGeometry(0.024, 0.0055, 10, 20),
        capMat,
        0.0025
      );
      collar.position.set(0, 0.056, 0);
      collar.rotation.x = Math.PI / 2;
    } else if (style === 'roping') {
      const { neckGeo, capGeo } = buildSculptedHornGeometry('roping');
      this.addTackPiece(hornRoot, neckGeo, this.rawhideMat, 0.0045);
      this.addTackPiece(hornRoot, capGeo, this.leatherWarmMat, 0.0045);
      // Coiled rawhide dally-wrap rings around roping horn neck
      for (const wy of [0.022, 0.036, 0.050]) {
        const wrap = this.addTackPiece(
          hornRoot,
          new THREE.TorusGeometry(0.031, 0.0052, 8, 18),
          this.leatherStrapMat,
          0.0022
        );
        wrap.position.set(0, wy, 0);
        wrap.rotation.x = Math.PI / 2;
      }
    } else {
      const { neckGeo, capGeo } = buildSculptedHornGeometry('classic');
      this.addTackPiece(hornRoot, neckGeo, this.leatherDarkMat, 0.0045);
      this.addTackPiece(hornRoot, capGeo, this.tooledLeatherMat, 0.0045);
    }
  }

  private rebuildStirrups() {
    clearGroupMeshes(this.stirrupLeftContent);
    clearGroupMeshes(this.stirrupRightContent);
    const style = this.curTack.stirrupStyle;
    if (style === 'none' || this.curTack.saddleStyle === 'none') return;

    const frameMat =
      style === 'wood'
        ? this.woodMat
        : style === 'iron'
          ? this.ironMat
          : style === 'hooded'
            ? this.tooledLeatherMat
            : this.brassMat;
    const buckleMat =
      style === 'iron'
        ? this.ironMat
        : this.curTack.saddleStyle === 'vaquero'
          ? this.silverMat
          : this.brassMat;
    const wideFender = style === 'hooded' || this.curTack.saddleStyle === 'rancher' || this.curTack.saddleStyle === 'vaquero';

    for (const [side, content] of [
      [1, this.stirrupLeftContent],
      [-1, this.stirrupRightContent],
    ] as const) {
      // 1) Sculpted Curved Flared Western Leather Fender (ZERO BoxGeometry!)
      this.addTackPiece(
        content,
        buildCurvedFenderGeometry(side, wideFender),
        this.tooledLeatherMat,
        0.0045
      );

      // Leather hobble strap wrapping around the stirrup neck
      const hobble = this.addTackPiece(
        content,
        new THREE.TorusGeometry(0.019, 0.0055, 8, 16),
        this.leatherStrapMat,
        0.0025
      );
      hobble.position.set(side * 0.012, -0.180, 0);
      hobble.rotation.x = Math.PI / 2;
      hobble.scale.set(0.85, 1.45, 1.0);

      // 2) Authentic 3D Hollow Frame Blevins Buckle positioned cleanly OUTSIDE the curved fender bulge!
      const bklGroup = buildHollowBuckleGroup(0.044, 0.036, buckleMat, this.outlineMat);
      bklGroup.position.set(side * 0.029, -0.140, -0.004);
      bklGroup.rotation.y = side * (Math.PI / 2);
      content.add(bklGroup);

      // 3) Smooth Swept Stirrup Arch (Bell / Oxbow silhouette)
      const tubeR = style === 'wood' ? 0.0135 : style === 'iron' ? 0.0085 : 0.010;
      const stirrupArch = this.addTackPiece(
        content,
        new THREE.TorusGeometry(0.045, tubeR, 12, 24, Math.PI * 1.16),
        frameMat,
        0.0045
      );
      stirrupArch.position.set(side * 0.012, -0.205, 0);
      stirrupArch.rotation.set(0, Math.PI / 2, -0.08 * Math.PI);
      stirrupArch.scale.set(1.0, 1.22, 1.28);

      // 4) Beveled Contoured Stirrup Tread (rounded capsule-oval footbar + leather pad — ZERO raw brick!)
      const treadGeo = buildPillowedPouchGeometry(
        style === 'wood' ? 0.060 : 0.052,
        0.018,
        0.092
      );
      const tread = this.addTackPiece(
        content,
        treadGeo,
        style === 'wood' ? this.leatherStrapMat : frameMat,
        0.004
      );
      tread.position.set(side * 0.012, -0.252, 0);

      if (style === 'hooded') {
        // 5) Authentic Sculpted Curved Almond Western Tapadero Hood (ZERO ConeGeometry!)
        const hood = this.addTackPiece(
          content,
          buildTapaderoHoodGeometry(),
          this.tooledLeatherMat,
          0.0045
        );
        hood.position.set(side * 0.012, 0, 0);

        const hoodConcho = this.addTackPiece(
          content,
          buildDomedConchoGeometry(0.014),
          buckleMat,
          0.002
        );
        hoodConcho.position.set(side * 0.050, -0.220, 0.045);
        hoodConcho.rotation.z = -side * (Math.PI / 2);
      }
    }
  }

  private rebuildBridle() {
    clearGroupMeshes(this.bridleContentGroup);
    const style = this.curTack.bridleStyle;
    if (style === 'none') return;

    const isRope = style === 'rope_halter';
    const isSilver = style === 'silver';
    const isCavalry = style === 'cavalry';

    const strapMat = isRope ? this.ropeMat : this.leatherDarkMat;
    const metalMat = isSilver ? this.silverMat : isRope ? this.ropeMat : this.brassMat;

    // 1) Noseband — flat skull-hugging leather strap clearing the muzzle outline 100% cleanly (ZERO sinking!)
    const nosePts: THREE.Vector3[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      nosePts.push(
        new THREE.Vector3(
          Math.sin(a) * 0.115,
          -0.028 + Math.cos(a) * 0.109,
          0.184 - Math.cos(a) * 0.018
        )
      );
    }
    if (isRope) {
      const noseCurve = new THREE.CatmullRomCurve3(nosePts, true);
      this.addTackPiece(
        this.bridleContentGroup,
        new THREE.TubeGeometry(noseCurve, 28, 0.009, 8, true),
        this.ropeMat,
        0.0035
      );
    } else {
      this.addTackPiece(
        this.bridleContentGroup,
        buildFlatStrapGeometry(
          nosePts,
          isCavalry ? 0.015 : 0.013,
          0.0055,
          28,
          true,
          new THREE.Vector3(0, -0.028, 0.184)
        ),
        strapMat,
        0.0035
      );
    }

    // 2) Browband (Flat contoured leather strap clearing forehead + domed concho/boss cleanly!)
    if (!isRope) {
      const browPts = [
        new THREE.Vector3(0.114, 0.098, 0.012),
        new THREE.Vector3(0.068, 0.125, 0.074),
        new THREE.Vector3(0, 0.132, 0.098),
        new THREE.Vector3(-0.068, 0.125, 0.074),
        new THREE.Vector3(-0.114, 0.098, 0.012),
      ];
      this.addTackPiece(
        this.bridleContentGroup,
        buildFlatStrapGeometry(browPts, 0.012, 0.0055, 20, false, new THREE.Vector3(0, 0.04, 0.02)),
        strapMat,
        0.003
      );
      if (isSilver || isCavalry) {
        const browCenter = this.addTackPiece(
          this.bridleContentGroup,
          buildDomedConchoGeometry(0.019),
          metalMat,
          0.0025
        );
        browCenter.position.set(0, 0.134, 0.103);
        browCenter.rotation.x = Math.PI / 2 - 0.32;
      }
    }

    // 3) Cheekpieces + S-curved metal curb bit shanks + domed conchos / rope fiador knots
    for (const side of [-1, 1] as const) {
      if (isRope) {
        // Sculpted braided rope cheek knot
        const knot = this.addTackPiece(
          this.bridleContentGroup,
          new THREE.TorusKnotGeometry(0.011, 0.0055, 24, 6, 2, 3),
          this.ropeMat,
          0.0025
        );
        knot.position.set(side * 0.116, -0.036, 0.184);
      } else {
        // Curb bit cheek ring
        const ring = this.addTackPiece(
          this.bridleContentGroup,
          new THREE.TorusGeometry(isCavalry ? 0.022 : 0.019, 0.0045, 8, 18),
          metalMat,
          0.0025
        );
        ring.position.set(side * 0.118, -0.044, 0.184);
        ring.rotation.y = Math.PI / 2;

        // Authentic S-curved Western / Cavalry curb bit shank!
        const shankPts = [
          new THREE.Vector3(side * 0.120, -0.018, 0.186),
          new THREE.Vector3(side * 0.122, -0.044, 0.184),
          new THREE.Vector3(side * 0.120, -0.072, 0.170),
          new THREE.Vector3(side * 0.118, -0.096, 0.182),
        ];
        this.addTackPiece(
          this.bridleContentGroup,
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(shankPts), 14, 0.0042, 8, false),
          metalMat,
          0.002
        );
        // Bottom rein ring on curb shank
        const botRing = this.addTackPiece(
          this.bridleContentGroup,
          new THREE.TorusGeometry(0.011, 0.0032, 6, 14),
          metalMat,
          0.0018
        );
        botRing.position.set(side * 0.118, -0.104, 0.184);
        botRing.rotation.y = Math.PI / 2;
      }

      const cheekPts = [
        new THREE.Vector3(side * 0.116, -0.030, 0.180),
        new THREE.Vector3(side * 0.132, 0.030, 0.046),
        new THREE.Vector3(side * 0.108, 0.110, -0.046),
      ];
      if (isRope) {
        this.addTackPiece(
          this.bridleContentGroup,
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cheekPts), 16, 0.0085, 8, false),
          this.ropeMat,
          0.0035
        );
      } else {
        this.addTackPiece(
          this.bridleContentGroup,
          buildFlatStrapGeometry(cheekPts, isCavalry ? 0.013 : 0.0115, 0.005, 18, false, new THREE.Vector3(0, 0.02, 0.06)),
          strapMat,
          0.0035
        );
      }

      if (isSilver) {
        const cheekConcho = this.addTackPiece(
          this.bridleContentGroup,
          buildDomedConchoGeometry(0.017),
          this.silverMat,
          0.0025
        );
        cheekConcho.position.set(side * 0.136, 0.034, 0.046);
        cheekConcho.rotation.z = -side * (Math.PI / 2);
      } else if (isCavalry) {
        const boss = this.addTackPiece(
          this.bridleContentGroup,
          buildDomedConchoGeometry(0.020),
          this.brassMat,
          0.0025
        );
        boss.position.set(side * 0.124, 0.088, 0.006);
        boss.rotation.z = -side * (Math.PI / 2);
      }
    }

    // 4) Crownpiece & Throatlatch
    const crownPts = [
      new THREE.Vector3(0.108, 0.110, -0.046),
      new THREE.Vector3(0, 0.150, -0.060),
      new THREE.Vector3(-0.108, 0.110, -0.046),
      new THREE.Vector3(-0.110, -0.056, -0.038),
      new THREE.Vector3(0, -0.118, -0.030),
      new THREE.Vector3(0.110, -0.056, -0.038),
    ];
    if (isRope) {
      this.addTackPiece(
        this.bridleContentGroup,
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crownPts, true), 28, 0.0082, 8, true),
        this.ropeMat,
        0.0035
      );
    } else {
      this.addTackPiece(
        this.bridleContentGroup,
        buildFlatStrapGeometry(crownPts, 0.0115, 0.005, 28, true, new THREE.Vector3(0, 0.02, -0.045)),
        strapMat,
        0.0035
      );
    }

    const reinMat = isRope ? this.ropeMat : this.leatherStrapMat;
    this.reinLeftMesh.material = reinMat;
    this.reinRightMesh.material = reinMat;
  }

  private rebuildSaddlebags() {
    clearGroupMeshes(this.saddlebagGroup);
    const style = this.curTack.saddlebagStyle;
    if (style === 'none') return;

    const isStudded = style === 'studded';
    const isCanvas = style === 'canvas';
    const isCollector = style === 'collector';

    const bodyMat = isCanvas ? this.canvasMat : isStudded ? this.ironMat : this.tooledLeatherMat;
    const flapMat = isStudded ? this.leatherStrapMat : this.leatherDarkMat;
    const hardwareMat = isStudded ? this.silverMat : this.brassMat;

    // Connecting yoke strap draped cleanly over the horse croup linking left & right saddlebags!
    const yokePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = THREE.MathUtils.lerp(-1.15, 1.15, i / 12);
      yokePts.push(new THREE.Vector3(Math.sin(a) * 0.244, 0.030 + Math.cos(a) * 0.248, -0.180));
    }
    this.addTackPiece(
      this.saddlebagGroup,
      buildFlatStrapGeometry(yokePts, 0.032, 0.0055, 20, false, new THREE.Vector3(0, 0.03, -0.18)),
      this.leatherDarkMat,
      0.0035
    );

    for (const side of [-1, 1] as const) {
      const bagRoot = new THREE.Group();
      bagRoot.position.set(side * 0.222, 0.135, -0.18);
      bagRoot.rotation.z = -side * 0.13;
      this.saddlebagGroup.add(bagRoot);

      const pouchW = isCollector ? 0.102 : 0.088;
      const pouchH = isCollector ? 0.200 : 0.186;
      const pouchZ = 0.175;

      // 1) Sculpted Pillowed Superellipsoid Leather/Canvas Pouch (ZERO BoxGeometry!)
      const pouch = this.addTackPiece(
        bagRoot,
        buildPillowedPouchGeometry(pouchW, pouchH, pouchZ),
        bodyMat,
        0.0055
      );
      pouch.position.set(side * 0.026, -0.042, 0);

      // 2) Sculpted Curved Overhanging Bag Flap draping cleanly over pouch shoulder (ZERO BoxGeometry!)
      const flap = this.addTackPiece(
        bagRoot,
        buildCurvedBagFlapGeometry(side, pouchW, pouchH, pouchZ),
        flapMat,
        0.0045
      );
      flap.position.set(side * 0.026, -0.042, 0);

      // 3) Curved Front Billet Strap hugging the pillowed pouch + Authentic 3D Hollow Frame Buckle!
      const strapPts = [
        new THREE.Vector3(side * (0.026 + pouchW * 0.22), 0.056, 0),
        new THREE.Vector3(side * (0.026 + pouchW * 0.56), 0.015, 0),
        new THREE.Vector3(side * (0.026 + pouchW * 0.59), -0.045, 0),
        new THREE.Vector3(side * (0.026 + pouchW * 0.53), -0.108, 0),
      ];
      this.addTackPiece(
        bagRoot,
        buildFlatStrapGeometry(strapPts, 0.014, 0.0045, 14, false, new THREE.Vector3(side * 0.01, -0.042, 0)),
        this.leatherStrapMat,
        0.003
      );

      const bklGroup = buildHollowBuckleGroup(0.036, 0.030, hardwareMat, this.outlineMat);
      bklGroup.position.set(side * (0.026 + pouchW * 0.62), -0.068, 0);
      bklGroup.rotation.y = side * (Math.PI / 2);
      bagRoot.add(bklGroup);

      if (isStudded) {
        // Domed silver studs tracing the curved flap hem
        for (const [dz, dy] of [
          [-0.058, -0.014],
          [-0.028, -0.026],
          [0.028, -0.026],
          [0.058, -0.014],
        ] as const) {
          const stud = this.addTackPiece(
            bagRoot,
            buildDomedConchoGeometry(0.010),
            this.silverMat,
            0.0018
          );
          stud.position.set(side * (0.026 + pouchW * 0.58), dy, dz);
          stud.rotation.z = -side * (Math.PI / 2);
        }
      }

      if (isCollector && side === 1) {
        // Sculpted expedition leather map scroll case + turned brass caps + twin strap loops
        const tube = this.addTackPiece(
          bagRoot,
          buildCinchedBedrollGeometry(0.028, 0.23, false),
          this.leatherDarkMat,
          0.004
        );
        tube.position.set(side * 0.044, 0.080, -0.006);
        tube.rotation.y = Math.PI / 2;

        const capPts = [
          new THREE.Vector2(0.032, 0),
          new THREE.Vector2(0.032, 0.018),
          new THREE.Vector2(0.026, 0.024),
          new THREE.Vector2(0, 0.025),
        ];
        for (const dir of [-1, 1]) {
          const cap = this.addTackPiece(
            bagRoot,
            new THREE.LatheGeometry(capPts, 18),
            this.brassMat,
            0.0025
          );
          cap.position.set(side * 0.044, 0.080, -0.006 + dir * 0.112);
          cap.rotation.x = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        for (const sz of [-0.065, 0.055]) {
          const loop = this.addTackPiece(
            bagRoot,
            new THREE.TorusGeometry(0.031, 0.0048, 8, 16),
            this.leatherStrapMat,
            0.002
          );
          loop.position.set(side * 0.044, 0.080, sz);
        }
      }
    }
  }

  private rebuildBedroll() {
    clearGroupMeshes(this.bedrollGroup);
    const style = this.curTack.bedrollStyle;
    if (style === 'none') return;

    this.bedrollMat.map = getBedrollTexture(style);
    this.bedrollMat.needsUpdate = true;

    const isPelt = style === 'pelt';
    const r = isPelt ? 0.072 : 0.062;
    const len = isPelt ? 0.37 : 0.34;

    // 1) Sculpted Cinched Hourglass Bedroll pinched cleanly under twin leather straps (ZERO raw Cylinder!)
    this.addTackPiece(
      this.bedrollGroup,
      buildCinchedBedrollGeometry(r, len, isPelt),
      this.bedrollMat,
      0.0065
    );

    // 2) Concentric Spiral Folded Fabric Rings on both ends + Cinch Straps nestled in pinched grooves + 3D Hollow Buckles!
    for (const side of [-1, 1] as const) {
      for (const [ringMul, thick] of [
        [0.70, 0.0055],
        [0.42, 0.0050],
        [0.18, 0.0045],
      ] as const) {
        const spiral = new THREE.Mesh(
          new THREE.TorusGeometry(r * ringMul, thick, 8, 20),
          this.leatherDarkMat
        );
        spiral.position.set(side * (len * 0.5 - 0.002), 0, 0);
        spiral.rotation.y = Math.PI / 2;
        this.bedrollGroup.add(spiral);
      }

      // Pinched waist cinch strap (sits snugly at r * 0.88 inside the hourglass groove!)
      const tie = this.addTackPiece(
        this.bedrollGroup,
        new THREE.TorusGeometry(r * 0.90, 0.011, 10, 22),
        this.leatherStrapMat,
        0.0035
      );
      tie.position.set(side * 0.098, 0, 0);
      tie.rotation.y = Math.PI / 2;
      tie.scale.set(1, 1, 1.35);

      // Authentic 3D Hollow Frame Brass Buckle on rear-top face of bedroll strap
      const tieBuckle = buildHollowBuckleGroup(0.032, 0.024, this.brassMat, this.outlineMat);
      tieBuckle.position.set(side * 0.098, r * 0.56, -r * 0.78);
      tieBuckle.rotation.x = -0.62;
      this.bedrollGroup.add(tieBuckle);
    }
  }

  /**
   * Membuat lembaran kain pelana merah melengkung mengikuti punggung kuda
   * dengan urutan indeks (winding order) menghadap KELUAR (+normal) agar warna merah & motif berlian menyala tajam!
   */
  private buildDrapedBlanketGeometry(): THREE.BufferGeometry {
    const segU = 26; // u=0 sisi kanan (-X) -> u=0.5 puncak punggung -> u=1 sisi kiri (+X)
    const segV = 18; // v=0 belakang (-Z) -> v=1 depan (+Z)
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const halfThick = 0.009;

    const evalSurface = (u: number, v: number, offsetOut: number) => {
      const ang = (u - 0.5) * 2.48;
      const z = THREE.MathUtils.lerp(-0.24, 0.195, v);
      const backLift = 0.018 + 0.015 * Math.pow((z - 0.01) / 0.22, 2);
      const rx = 0.228 + offsetOut;
      const ry = 0.232 + offsetOut;
      const x = Math.sin(ang) * rx;
      const y = backLift + Math.cos(ang) * ry;
      return [x, y, z] as const;
    };

    for (const layer of [1, -1]) {
      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV;
        for (let iu = 0; iu <= segU; iu++) {
          const u = iu / segU;
          const [x, y, z] = evalSurface(u, v, layer * halfThick);
          positions.push(x, y, z);
          uvs.push(u, v);
        }
      }
    }

    const ring = segU + 1;
    const planeCount = (segV + 1) * ring;

    // Permukaan LUAR/ATAS: (b-a)=(+X), (c-a)=(+Z) => cross(c-a, b-a) = (+Z) x (+X) = +Y (KELUAR!)
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * ring + iu;
        const b = a + 1;
        const c = (iv + 1) * ring + iu;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    // Permukaan DALAM/BAWAH: menghadap -Y
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = planeCount + iv * ring + iu;
        const b = a + 1;
        const c = planeCount + (iv + 1) * ring + iu;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    // Jahit keempat sisi tepi selimut menghadap keluar
    for (let iu = 0; iu < segU; iu++) {
      // Tepi belakang (iv = 0, normal -Z)
      const t0 = iu, t1 = iu + 1, b0 = planeCount + iu, b1 = planeCount + iu + 1;
      indices.push(t0, t1, b0, t1, b1, b0);
      // Tepi depan (iv = segV, normal +Z)
      const ft0 = segV * ring + iu, ft1 = ft0 + 1, fb0 = planeCount + ft0, fb1 = fb0 + 1;
      indices.push(ft0, fb0, ft1, ft1, fb0, fb1);
    }
    for (let iv = 0; iv < segV; iv++) {
      // Tepi kanan bawah (iu = 0)
      const t0 = iv * ring, t1 = (iv + 1) * ring, b0 = planeCount + t0, b1 = planeCount + t1;
      indices.push(t0, b0, t1, t1, b0, b1);
      // Tepi kiri bawah (iu = segU)
      const lt0 = iv * ring + segU, lt1 = (iv + 1) * ring + segU, lb0 = planeCount + lt0, lb1 = planeCount + lt1;
      indices.push(lt0, lt1, lb0, lt1, lb1, lb0);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private buildContactShadow() {
    const geo = new THREE.CircleGeometry(1, 36);
    geo.rotateX(-Math.PI / 2);
    this.contactShadow = new THREE.Mesh(geo, this.shadowMat);
    this.contactShadow.renderOrder = 1; // sesudah lapisan transparan jalan tanah
    this.contactShadow.scale.set(0.34, 1, 0.60);
    this.contactShadow.position.set(0, 0.005, -0.01);
    this.group.add(this.contactShadow);
  }

  /* ─────────────────── 7. PEMBARUAN POSE, TUNGKAI STICKMAN, & TALI KENDALI ─────────────────── */

  private setSegment(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, radiusX: number, radiusZ = radiusX, padLen = 0) {
    this.tmpA.subVectors(b, a);
    const len = this.tmpA.length();
    this.tmpMid.addVectors(a, b).multiplyScalar(0.5);
    mesh.position.copy(this.tmpMid);
    if (len > 1e-6) {
      this.tmpA.multiplyScalar(1 / len);
      mesh.quaternion.setFromUnitVectors(UP, this.tmpA);
    }
    mesh.scale.set(radiusX, Math.max(1e-4, len + padLen), radiusZ);
  }

  setPose(pose: HorsePoseParams) {
    this.contactShadow.rotation.x = 0;
    this.curPose = structuredClone(pose);
    const p = this.curPose;

    this.bodyGroup.position.set(0, HORSE_DIM.barrelCenterY + p.rootLift, 0);
    this.bodyGroup.rotation.set(-p.bodyPitch * DEG, 0, p.bodyRoll * DEG, 'YXZ');

    this.neckGroup.rotation.set(p.neckPitch * DEG, p.neckYaw * DEG, 0, 'YXZ');
    // Sudut kepala anggun khas kuda referensi: batang hidung miring ~44° ke bawah dari horizontal saat berdiri!
    const desiredWorldHeadDownDeg = 44 - p.headPitch + Math.max(0, p.neckPitch - 50) * 0.42;
    const localHeadRotX = (desiredWorldHeadDownDeg - p.neckPitch) * DEG;
    this.headGroup.rotation.set(localHeadRotX, p.headYaw * DEG, p.headRoll * DEG, 'YXZ');

    const earPitch = (6 + p.earPerk) * DEG;
    this.earLeftGroup.rotation.set(earPitch, 0.14, -0.18);
    this.earRightGroup.rotation.set(earPitch, -0.14, 0.18);
    const blinkScaleY = Math.max(0.12, 1 - p.blink * 0.88);
    this.eyeLeft.scale.set(0.68, blinkScaleY, 0.95);
    this.eyeRight.scale.set(0.68, blinkScaleY, 0.95);

    this.tailGroup.rotation.set(p.tailLift * DEG, p.tailSwish * DEG, 0, 'YXZ');
    const stirrupSwingBack = THREE.MathUtils.clamp(p.rootLift * 2.2 + p.bodyPitch * 0.02, -0.2, 0.45);
    this.stirrupLeftGroup.rotation.x = -stirrupSwingBack;
    this.stirrupRightGroup.rotation.x = -stirrupSwingBack;

    this.bodyGroup.updateMatrixWorld(true);

    for (let i = 0; i < 4; i++) {
      const isFront = i < 2;
      const side = i % 2 === 0 ? 1 : -1;
      const la = p.legs[i];

      const localTop = new THREE.Vector3(
        side * (isFront ? HORSE_DIM.frontShoulderX : HORSE_DIM.hindHipX),
        (isFront ? HORSE_DIM.frontShoulderY : HORSE_DIM.hindHipY) - HORSE_DIM.barrelCenterY,
        isFront ? HORSE_DIM.frontShoulderZ : HORSE_DIM.hindHipZ
      );
      localTop.applyQuaternion(this.bodyGroup.quaternion).add(this.bodyGroup.position);

      const upperLen = isFront ? HORSE_DIM.frontUpperLen : HORSE_DIM.hindUpperLen;
      const lowerLen = isFront ? HORSE_DIM.frontLowerLen : HORSE_DIM.hindLowerLen;
      const hoofH = isFront ? HORSE_DIM.frontHoofH : HORSE_DIM.hindHoofH;

      const uPitch = la.upperPitch * DEG;
      const splayRad = la.splay * DEG;

      let midPt: THREE.Vector3;
      let fetPt: THREE.Vector3;
      let hoofPitch = 0;

      if (isFront) {
        const uDir = new THREE.Vector3(
          Math.sin(splayRad),
          -Math.cos(uPitch) * Math.cos(splayRad),
          Math.sin(uPitch)
        ).normalize();
        midPt = localTop.clone().addScaledVector(uDir, upperLen);

        const lPitch = uPitch - la.midBend * DEG;
        const lDir = new THREE.Vector3(
          Math.sin(splayRad * 0.5),
          -Math.cos(lPitch),
          Math.sin(lPitch)
        ).normalize();
        fetPt = midPt.clone().addScaledVector(lDir, lowerLen);
        hoofPitch = THREE.MathUtils.clamp((lPitch + la.fetlockBend * DEG) * 0.65, -0.95, 0.65);
      } else {
        const hockBackBias = -8 * DEG;
        const uActual = uPitch + hockBackBias;
        const uDir = new THREE.Vector3(
          Math.sin(splayRad),
          -Math.cos(uActual) * Math.cos(splayRad),
          Math.sin(uActual)
        ).normalize();
        midPt = localTop.clone().addScaledVector(uDir, upperLen);

        const lPitch = uPitch + (la.midBend - 7) * DEG * -0.55;
        const lDir = new THREE.Vector3(
          Math.sin(splayRad * 0.5),
          -Math.cos(lPitch),
          Math.sin(lPitch)
        ).normalize();
        fetPt = midPt.clone().addScaledVector(lDir, lowerLen);
        hoofPitch = THREE.MathUtils.clamp((lPitch - la.fetlockBend * DEG) * 0.6, -0.95, 0.65);
      }

      const rawSoleY = fetPt.y - hoofH * Math.cos(hoofPitch);
      if (rawSoleY < 0.025) {
        const groundSnap = 1 - THREE.MathUtils.clamp(rawSoleY / 0.025, 0, 1);
        hoofPitch *= 1 - groundSnap;
        if (fetPt.y < hoofH) {
          fetPt.y = hoofH;
        }
      }

      const hoofGroundPt = new THREE.Vector3(
        fetPt.x,
        fetPt.y - hoofH * Math.cos(hoofPitch),
        fetPt.z + hoofH * Math.sin(hoofPitch)
      );

      this.computedJoints.top[i].copy(localTop);
      this.computedJoints.mid[i].copy(midPt);
      this.computedJoints.fetlock[i].copy(fetPt);
      this.computedJoints.hoof[i].copy(hoofGroundPt);

      const R = HORSE_DIM.stickRodR;
      this.setSegment(this.legUpperRod[i], localTop, midPt, R * 1.08);
      this.setSegment(this.legLowerRod[i], midPt, fetPt, R * 0.96);

      this.jointTop[i].position.copy(localTop);
      this.jointMid[i].position.copy(midPt);
      this.jointFetlock[i].position.copy(fetPt);

      const hf = this.hooves[i];
      hf.position.copy(hoofGroundPt);
      hf.rotation.set(-hoofPitch, 0, 0, 'YXZ');
    }

    const airShrink = Math.max(0.45, 1 - Math.max(0, p.rootLift) * 0.85);
    this.contactShadow.scale.set(0.46 * airShrink, 1, 0.85 * airShrink);
    this.shadowMat.opacity = 0.24 * airShrink;

    this.updateDynamicReins();
  }

  private reinCurvePts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  private reinCurve = new THREE.CatmullRomCurve3(this.reinCurvePts);
  private reinInvRoot = new THREE.Matrix4();
  private reinTmpCenter = new THREE.Vector3();
  private reinTmpTan = new THREE.Vector3();
  private reinTmpSide = new THREE.Vector3();
  private reinTmpUp = new THREE.Vector3();

  private reinsDirty = true;
  private reinHands: readonly THREE.Vector3[] | null = null;

  /** Pose tangan akhir dalam ruang dunia, termasuk interpolasi dan edit Studio. */
  setReinHands(hands: readonly THREE.Vector3[] | null) {
    if (hands || this.reinHands) this.reinsDirty = true;
    this.reinHands = hands;
  }

  /** Tandai tali perlu dibentuk ulang (murah; dipanggil tiap update pose). */
  private updateDynamicReins() {
    this.reinsDirty = true;
    const showReins = this.curTack.bridleStyle !== 'none';
    this.reinLeftMesh.visible = showReins;
    this.reinRightMesh.visible = showReins;
  }

  /** Bentuk ulang tali kekang bila kotor — dipanggil dari onBeforeRender/onBeforeShadow mesh tali. */
  flushReins() {
    if (!this.reinsDirty) return;
    this.reinsDirty = false;
    this.rebuildReins();
  }

  private rebuildReins() {
    const showReins = this.curTack.bridleStyle !== 'none';
    this.reinLeftMesh.visible = showReins;
    this.reinRightMesh.visible = showReins;
    if (!showReins) return;

    this.group.updateMatrixWorld(true);
    this.reinInvRoot.copy(this.group.matrixWorld).invert();

    const getLocal = (obj: THREE.Object3D, out: THREE.Vector3) => {
      obj.getWorldPosition(out);
      return out.applyMatrix4(this.reinInvRoot);
    };

    const endPt =
      this.curTack.saddleStyle !== 'none'
        ? getLocal(this.pommelAnchor, new THREE.Vector3())
        : new THREE.Vector3(0, HORSE_DIM.barrelCenterY + this.curPose.rootLift + 0.23, 0.18);

    const segs = 16;
    const radSegs = 6;
    const rTube = 0.0085;

    for (const [side, anchor, guide, mesh] of [
      [1, this.bitAnchorLeft, this.neckReinGuideLeft, this.reinLeftMesh],
      [-1, this.bitAnchorRight, this.neckReinGuideRight, this.reinRightMesh],
    ] as const) {
      getLocal(anchor, this.reinCurvePts[0]);
      getLocal(guide, this.reinCurvePts[1]);
      const [bit, via, grip] = this.reinCurvePts;
      grip.copy(endPt).x += side * 0.022;
      const hand = this.reinHands?.[side > 0 ? 0 : 1];
      let held = 0;
      if (hand) {
        // Lepas bertahap saat tangan menjauh, misalnya membidik atau turun.
        const local = this.reinTmpCenter.copy(hand).applyMatrix4(this.reinInvRoot);
        held = 1 - THREE.MathUtils.smoothstep(grip.distanceTo(local), 0.23, 0.38);
        grip.lerp(local, held);
      }
      const span = bit.distanceTo(grip);
      via.y -= Math.min(0.11, 0.03 + span * 0.08);
      via.y = THREE.MathUtils.lerp(via.y, (bit.y + grip.y) * 0.5 - 0.045, held);
      // Saat berbelok, kedua pemandu ikut leher melewati garis tengah kuda.
      const looseX = side * Math.max(Math.abs(via.x), 0.145 * HORSE_DIM.bodyScaleX);
      via.x = THREE.MathUtils.lerp(looseX, via.x, held);

      const posAttr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      let vi = 0;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        this.reinCurve.getPoint(u, this.reinTmpCenter);
        this.reinCurve.getTangent(u, this.reinTmpTan).normalize();
        this.reinTmpUp.set(0, 1, 0);
        if (Math.abs(this.reinTmpTan.dot(this.reinTmpUp)) > 0.94) this.reinTmpUp.set(1, 0, 0);
        this.reinTmpSide.crossVectors(this.reinTmpUp, this.reinTmpTan).normalize();
        this.reinTmpUp.crossVectors(this.reinTmpTan, this.reinTmpSide).normalize();

        for (let j = 0; j <= radSegs; j++) {
          const ang = (j / radSegs) * Math.PI * 2;
          const ca = Math.cos(ang) * rTube;
          const sa = Math.sin(ang) * rTube;
          posAttr.setXYZ(
            vi++,
            this.reinTmpCenter.x + this.reinTmpSide.x * ca + this.reinTmpUp.x * sa,
            this.reinTmpCenter.y + this.reinTmpSide.y * ca + this.reinTmpUp.y * sa,
            this.reinTmpCenter.z + this.reinTmpSide.z * ca + this.reinTmpUp.z * sa
          );
        }
      }
      posAttr.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
  }

  /**
   * Dipanggil oleh `HorseLocomotion`: menerapkan posisi dunia root `(x, groundY, z, heading)` + orientasi badan/leher/kepala/ekor
   * + menyelesaikan IK dua ruas. Target di luar jangkauan membuat kuku lepas dari tanah.
   */
  applyLocomotionWorldIK(params: {
    x: number;
    z: number;
    groundY: number;
    groundPitchDeg?: number;
    heading: number;
    barrelY: number;
    bodyPitchDeg: number;
    bodyRollDeg: number;
    neckPitchDeg: number;
    neckYawDeg: number;
    headPitchDeg: number;
    headYawDeg: number;
    headRollDeg: number;
    earPerkDeg: number;
    tailLiftDeg: number;
    tailSwishDeg: number;
    blink: number;
    stirrupSwingRad: number;
    spineBendDeg?: number;
    joints?: HorseJoints;
    hoovesWorld: ReadonlyArray<{
      x: number;
      y: number;
      z: number;
      pitchRad: number;
    }>;
    /** Ada = pose ragdoll terekam: badan/leher/kepala dari parameter di atas, kaki dari lutut ragdoll. */
    rag?: HorseRagLegs;
  }) {
    this.lastBaseIK = params;
    if (this.paramFilter) params = this.paramFilter(params);
    this.lastIK = params;
    this.group.position.set(params.x, params.groundY, params.z);
    this.group.rotation.set(0, params.heading, 0);

    const spineBendDeg = params.spineBendDeg ?? 0;
    this.applySpineBendDeformation(spineBendDeg);
    const spineBendRad = THREE.MathUtils.clamp(spineBendDeg, -30, 30) * DEG;
    const kSpine = spineBendRad / 0.76;

    const localBarrelY = params.barrelY - params.groundY;
    this.bodyGroup.position.set(0, localBarrelY, 0);
    this.bodyGroup.rotation.set(-params.bodyPitchDeg * DEG, 0, params.bodyRollDeg * DEG, 'YXZ');

    const neckArcYaw = (kSpine * HORSE_DIM.neckBaseZ) / DEG;
    const joints = params.joints;
    const roll = joints ? horseAngle(joints, 'neck.rz') : 0;
    this.neckGroup.rotation.set(params.neckPitchDeg * DEG, (params.neckYawDeg + neckArcYaw) * DEG, roll * DEG, 'YXZ');
    const desiredWorldHeadDownDeg = 44 - params.headPitchDeg + Math.max(0, params.neckPitchDeg - 50) * 0.42;
    const localHeadRotX = (desiredWorldHeadDownDeg - params.neckPitchDeg) * DEG;
    this.headGroup.rotation.set(localHeadRotX, params.headYawDeg * DEG, params.headRollDeg * DEG, 'YXZ');

    const earPitch = (id: string) => (6 + (joints ? horseAngle(joints, id, params.earPerkDeg) : params.earPerkDeg)) * DEG;
    const earYaw = (id: string) => joints ? horseAngle(joints, id) * DEG : 0;
    this.earLeftGroup.rotation.set(earPitch('ear_L.rx'), 0.14 + earYaw('ear_L.ry'), -0.18);
    this.earRightGroup.rotation.set(earPitch('ear_R.rx'), -0.14 + earYaw('ear_R.ry'), 0.18);
    const blinkScaleY = Math.max(0.12, 1 - params.blink * 0.88);
    this.eyeLeft.scale.set(0.68, blinkScaleY, 0.95);
    this.eyeRight.scale.set(0.68, blinkScaleY, 0.95);

    const tailArcYaw = (kSpine * HORSE_DIM.tailBaseZ) / DEG;
    this.tailGroup.rotation.set(params.tailLiftDeg * DEG, (params.tailSwishDeg + tailArcYaw) * DEG, 0, 'YXZ');
    this.stirrupLeftGroup.rotation.x = -params.stirrupSwingRad;
    this.stirrupRightGroup.rotation.x = -params.stirrupSwingRad;

    this.group.updateMatrixWorld(true);
    const invGroup = this.reinInvRoot.copy(this.group.matrixWorld).invert();

    if (params.rag) {
      this.contactShadow.rotation.x = 0;
      // pose ragdoll terekam: kaki diselesaikan persis seperti ragdoll langsung (lutut dari partikel fisika)
      this.solveRagdollLegs(invGroup, params.hoovesWorld, params.rag.mids, params.rag.mode === 2);
      this.contactShadow.position.set(0, 0.008, 0);
      this.contactShadow.scale.set(params.rag.mode === 2 ? 0.56 : 0.75, 1, 0.9);
      this.shadowMat.opacity = 0.26;
      this.updateDynamicReins();
      return;
    }

    // Selesaikan 2-Bone Analytical IK di ruang lokal `this.group` (skala 1:1 meter, menghadap +Z lokal):
    //   • Tungkai depan (i=0,1): Carpus (lutut depan) menekuk dengan pole ke DEPAN (+Z)!
    //   • Tungkai belakang (i=2,3): Hock menekuk dengan pole ke BELAKANG (-Z)!
    for (let i = 0; i < 4; i++) {
      const isFront = i < 2;
      const side = i % 2 === 0 ? 1 : -1;

      const hw = params.hoovesWorld[i];
      const hoofLocal = new THREE.Vector3(hw.x, hw.y, hw.z).applyMatrix4(invGroup);

      const upperLen = isFront ? HORSE_DIM.frontUpperLen : HORSE_DIM.hindUpperLen;
      const lowerLen = isFront ? HORSE_DIM.frontLowerLen : HORSE_DIM.hindLowerLen;
      const hoofH = isFront ? HORSE_DIM.frontHoofH : HORSE_DIM.hindHoofH;

      const hp = hw.pitchRad;
      const fetLocal = new THREE.Vector3(
        hoofLocal.x,
        hoofLocal.y + hoofH * Math.cos(hp),
        hoofLocal.z - hoofH * Math.sin(hp)
      );

      // Batasi geser bahu dan pinggul di bagian dalam kontur barrel, sebelum
      // mengikuti lengkungan tulang belakang, pitch dan roll badan.
      const baseSockZ = isFront ? HORSE_DIM.frontShoulderZ : HORSE_DIM.hindHipZ;
      const outward = isFront ? 1 : -1;
      const stride = (fetLocal.z - baseSockZ) * outward;
      const glide = THREE.MathUtils.clamp(stride * 0.26, -0.105, 0.045);
      const sockUnbentZ = baseSockZ + outward * (glide - 0.035);
      const sockUnbentX = side * ((isFront ? 0.098 : 0.104) - Math.max(0, glide) * 0.22);
      const sockArc = { x: sockUnbentX, z: sockUnbentZ, yaw: 0 };
      this.evalSpineArc(
        sockUnbentX / HORSE_DIM.bodyScaleX,
        sockUnbentZ / HORSE_DIM.bodyScaleZ,
        spineBendRad,
        sockArc
      );

      const localTop = new THREE.Vector3(
        sockArc.x * HORSE_DIM.bodyScaleX,
        (isFront ? HORSE_DIM.frontShoulderY : HORSE_DIM.hindHipY) - HORSE_DIM.barrelCenterY + 0.004 + Math.max(0, glide) * 0.36,
        sockArc.z * HORSE_DIM.bodyScaleZ
      )
        .applyQuaternion(this.bodyGroup.quaternion)
        .add(this.bodyGroup.position);

      // Panjang tulang tetap, bahkan saat kaki luar belokan harus menjulur.
      // Batasi fetlock dan pindahkan kuku bersamanya agar sudut kuku terjaga.
      const dir = fetLocal.clone().sub(localTop);
      const rawDist = dir.length();
      if (rawDist > 1e-6) dir.multiplyScalar(1 / rawDist);
      else dir.set(0, -1, 0);
      const maxReach = (upperLen + lowerLen) * 0.998;
      const minReach = Math.abs(upperLen - lowerLen) + 0.04;
      const dClamped = THREE.MathUtils.clamp(rawDist, minReach, maxReach);
      if (dClamped !== rawDist) {
        fetLocal.copy(localTop).addScaledVector(dir, dClamped);
        hoofLocal.set(fetLocal.x, fetLocal.y - hoofH * Math.cos(hp), fetLocal.z + hoofH * Math.sin(hp));
      }
      // Hukum Kosinus segitiga (upperLen, lowerLen, dClamped)
      const cosAlpha = THREE.MathUtils.clamp(
        (upperLen * upperLen + dClamped * dClamped - lowerLen * lowerLen) / (2 * upperLen * dClamped),
        -1,
        1
      );
      const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

      // Pole vector anatomis mengikuti arah singgung tulang belakang yang sedang melengkung (`sockArc.yaw`):
      //  • Foreleg carpus menekuk murni ke DEPAN searah dada yang berbelok (tidak pernah pengkor ke samping `< >`!)
      //  • Hindleg hock menekuk murni ke BELAKANG searah pinggul yang berbelok
      const highFrontLift = isFront ? THREE.MathUtils.smoothstep(hoofLocal.y, 0.30, 0.75) : 0;
      const cy = Math.cos(sockArc.yaw);
      const sy = Math.sin(sockArc.yaw);
      const localPoleZ = isFront ? THREE.MathUtils.lerp(1.0, 0.48, highFrontLift) : -1.0;
      const localPoleY = isFront ? THREE.MathUtils.lerp(0.14, 0.88, highFrontLift) : 0.08;
      const localPoleX = side * 0.03;
      const poleRaw = new THREE.Vector3(
        localPoleX * cy + localPoleZ * sy,
        localPoleY,
        -localPoleX * sy + localPoleZ * cy
      ).normalize();

      // Proyeksi tegak lurus pole terhadap `dir`
      const bendAxis = poleRaw.sub(dir.clone().multiplyScalar(poleRaw.dot(dir)));
      if (bendAxis.lengthSq() < 1e-6) {
        if (Math.abs(dir.y) < 0.9) bendAxis.set(0, 1, 0);
        else bendAxis.set(0, 0, isFront ? 1 : -1);
        bendAxis.addScaledVector(dir, -bendAxis.dot(dir));
      }
      bendAxis.normalize();

      const midLocal = localTop
        .clone()
        .addScaledVector(dir, upperLen * cosAlpha)
        .addScaledVector(bendAxis, upperLen * sinAlpha);

      const hf = this.hooves[i];
      hf.rotation.set(-hp, 0, 0, 'YXZ');
      if (joints) applyHorseLegFK(joints, i, localTop, midLocal, fetLocal, hoofLocal, hf.quaternion);
      this.computedJoints.top[i].copy(localTop);
      this.computedJoints.mid[i].copy(midLocal);
      this.computedJoints.fetlock[i].copy(fetLocal);
      this.computedJoints.hoof[i].copy(hoofLocal);

      const R = HORSE_DIM.stickRodR;
      this.setSegment(this.legUpperRod[i], localTop, midLocal, R * 1.08);
      this.setSegment(this.legLowerRod[i], midLocal, fetLocal, R * 0.96);

      this.jointTop[i].position.copy(localTop);
      this.jointMid[i].position.copy(midLocal);
      this.jointFetlock[i].position.copy(fetLocal);

      hf.position.copy(hoofLocal);
    }

    const airLift = Math.max(0, localBarrelY - HORSE_DIM.barrelCenterY);
    const airShrink = Math.max(0.42, 1 - airLift * 0.75);
    this.contactShadow.rotation.x = -(params.groundPitchDeg ?? 0) * DEG;
    this.contactShadow.position.set(0, 0.008, 0);
    this.contactShadow.scale.set(0.46 * airShrink, 1, 0.86 * airShrink);
    this.shadowMat.opacity = 0.24 * airShrink;

    this.updateDynamicReins();
  }

  /**
   * Menerapkan pose Ragdoll 3D Kuda penuh (badan bebas berguling 3D, leher/kepala mengayun, & 4 kaki bebas terpelanting!)
   * Serta mendukung mode `useAnatomicalIK = true` (dipakai khusus saat `ragdoll_revive` agar kuku 100% terkunci di tanah
   * dan tekukan Carpus/Hock 100% anatomis seperti kuda asli yang bangun dari kaki depan terlebih dulu!).
   */
  applyRagdollWorldPose(params: {
    bodyPos: THREE.Vector3;
    bodyQuat: THREE.Quaternion;
    groundY: number;
    neckDirWorld: THREE.Vector3;
    headDirWorld: THREE.Vector3;
    midsWorld: ReadonlyArray<THREE.Vector3>;
    hoovesWorld: ReadonlyArray<THREE.Vector3>;
    useAnatomicalIK?: boolean;
    headRollRad?: number;
    tailLiftRad?: number;
  }) {
    this.applySpineBendDeformation(0);
    this.group.position.set(params.bodyPos.x, params.groundY, params.bodyPos.z);
    this.group.rotation.set(0, 0, 0);
    this.bodyGroup.position.set(0, params.bodyPos.y - params.groundY, 0);
    this.bodyGroup.quaternion.copy(params.bodyQuat);

    // Arahkan leher & kepala mengikuti vektor partikel fisika lokal terhadap badan kuda
    const invBodyQ = params.bodyQuat.clone().invert();
    const neckLoc = params.neckDirWorld.clone().applyQuaternion(invBodyQ).normalize();
    const neckPitch = THREE.MathUtils.clamp(Math.atan2(neckLoc.z, Math.max(0.08, neckLoc.y)), -0.35, 1.48);
    const neckYaw = THREE.MathUtils.clamp(Math.atan2(neckLoc.x, Math.max(0.15, Math.hypot(neckLoc.y, neckLoc.z))), -0.95, 0.95);
    this.neckGroup.rotation.set(neckPitch, neckYaw, 0, 'YXZ');

    const headLoc = params.headDirWorld.clone().applyQuaternion(invBodyQ).normalize();
    const headPitch = THREE.MathUtils.clamp(Math.atan2(-headLoc.y, Math.max(0.15, headLoc.z)) - neckPitch * 0.55, -0.5, 1.15);
    const headYaw = THREE.MathUtils.clamp(Math.atan2(headLoc.x, Math.max(0.15, headLoc.z)) - neckYaw * 0.6, -0.75, 0.75);
    this.headGroup.rotation.set(headPitch, headYaw, params.headRollRad ?? 0, 'YXZ');
    this.tailGroup.rotation.set(params.tailLiftRad ?? 0.35, 0, 0, 'YXZ');
    this.stirrupLeftGroup.rotation.x = 0.20;
    this.stirrupRightGroup.rotation.x = 0.20;

    this.group.updateMatrixWorld(true);
    const invGroup = this.reinInvRoot.copy(this.group.matrixWorld).invert();
    this.solveRagdollLegs(invGroup, params.hoovesWorld, params.midsWorld, !!params.useAnatomicalIK);

    this.contactShadow.position.set(0, 0.008, 0);
    this.contactShadow.rotation.x = 0;
    this.contactShadow.scale.set(params.useAnatomicalIK ? 0.56 : 0.75, 1, 0.90);
    this.shadowMat.opacity = 0.26;
    this.updateDynamicReins();

    // Pose yang tampil juga ditulis sebagai parameter IK (+ lutut ragdoll) → perekam take, gizmo, fokus kamera,
    // dan deteksi penunggang membaca pose ragdoll yang sebenarnya (bukan pose terakhir sebelum jatuh).
    const e = _ragEul.setFromQuaternion(params.bodyQuat, 'YXZ');
    const neckPitchDeg = neckPitch / DEG;
    const ik: HorseLocoIKParams = {
      x: params.bodyPos.x,
      z: params.bodyPos.z,
      groundY: params.groundY,
      heading: e.y,
      barrelY: params.bodyPos.y,
      bodyPitchDeg: -e.x / DEG,
      bodyRollDeg: e.z / DEG,
      neckPitchDeg,
      neckYawDeg: neckYaw / DEG,
      // kebalikan rumus kepala di `applyLocomotionWorldIK` → rotasi lokal kepala sama persis
      headPitchDeg: 44 + Math.max(0, neckPitchDeg - 50) * 0.42 - neckPitchDeg - headPitch / DEG,
      headYawDeg: headYaw / DEG,
      headRollDeg: (params.headRollRad ?? 0) / DEG,
      earPerkDeg: 0,
      tailLiftDeg: (params.tailLiftRad ?? 0.35) / DEG,
      tailSwishDeg: 0,
      blink: 0,
      stirrupSwingRad: -0.2,
      spineBendDeg: 0,
      hoovesWorld: params.hoovesWorld.map((h) => ({ x: h.x, y: h.y, z: h.z, pitchRad: 0 })),
      rag: { mode: params.useAnatomicalIK ? 2 : 1, mids: params.midsWorld.map((m) => ({ x: m.x, y: m.y, z: m.z })) },
    };
    this.lastBaseIK = ik;
    this.lastIK = ik;
  }

  /**
   * Kaki ragdoll (dipakai ragdoll langsung & pose ragdoll terekam) di ruang lokal `this.group`, dengan badan
   * (`bodyGroup`) yang sudah diposekan. `anatomical` = IK 2-tulang anatomis saat bangkit.
   */
  private solveRagdollLegs(
    invGroup: THREE.Matrix4,
    hoovesWorld: ReadonlyArray<{ x: number; y: number; z: number }>,
    mids: ReadonlyArray<{ x: number; y: number; z: number }>,
    anatomical: boolean
  ) {
    const bodyFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.bodyGroup.quaternion);
    const bodyUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.bodyGroup.quaternion);
    const bodyLeft = new THREE.Vector3(1, 0, 0).applyQuaternion(this.bodyGroup.quaternion);
    const bodyHeading = Math.atan2(bodyFwd.x, bodyFwd.z);

    for (let i = 0; i < 4; i++) {
      const isFront = i < 2;
      const side = i % 2 === 0 ? 1 : -1;
      const localTop = new THREE.Vector3(
        side * (isFront ? HORSE_DIM.frontShoulderX : HORSE_DIM.hindHipX),
        (isFront ? HORSE_DIM.frontShoulderY : HORSE_DIM.hindHipY) - HORSE_DIM.barrelCenterY,
        isFront ? HORSE_DIM.frontShoulderZ : HORSE_DIM.hindHipZ
      )
        .applyQuaternion(this.bodyGroup.quaternion)
        .add(this.bodyGroup.position);

      const upLen = isFront ? HORSE_DIM.frontUpperLen : HORSE_DIM.hindUpperLen;
      const loLen = isFront ? HORSE_DIM.frontLowerLen : HORSE_DIM.hindLowerLen;
      const hoofH = isFront ? HORSE_DIM.frontHoofH : HORSE_DIM.hindHoofH;

      let midLocal: THREE.Vector3;
      let fetLocal: THREE.Vector3;
      let hoofLocal: THREE.Vector3;

      if (anatomical) {
        // Mode IK 2-Tulang Anatomis Eksak untuk `ragdoll_revive` (0.0mm selip kuku, 0% lutut terbalik, 0% masuk tanah!)
        hoofLocal = _ragV.set(hoovesWorld[i].x, hoovesWorld[i].y, hoovesWorld[i].z).applyMatrix4(invGroup);
        if (hoofLocal.y < 0.0) hoofLocal.y = 0.0;

        // Pergelangan fetlock tepat di atas kuku (miring ringan saat terlipat rendah di tanah)
        const lowTuck = 1 - THREE.MathUtils.smoothstep(localTop.y, 0.22, 0.56);
        fetLocal = new THREE.Vector3(
          hoofLocal.x - bodyFwd.x * (isFront ? -0.02 : 0.03) * lowTuck,
          hoofLocal.y + hoofH * (1 - lowTuck * 0.22),
          hoofLocal.z - bodyFwd.z * (isFront ? -0.02 : 0.03) * lowTuck
        );

        const toFet = fetLocal.clone().sub(localTop);
        const rawDist = toFet.length();
        // Skapula & panggul lentur ringan saat menjulur jauh ke depan (sama persis dengan `applyLocomotionWorldIK`)
        const strideStretch = THREE.MathUtils.smoothstep(rawDist, 0.55, 0.78);
        const effUp = upLen * (1 + strideStretch * 0.20);
        const effLo = loLen * (1 + strideStretch * 0.10);
        const minReach = Math.abs(effUp - effLo) + 0.035;
        const maxReach = (effUp + effLo) * 0.992;
        const dClamped = THREE.MathUtils.clamp(rawDist, minReach, maxReach);

        const dir = rawDist > 1e-5 ? toFet.clone().divideScalar(rawDist) : new THREE.Vector3(0, -1, 0);
        if (rawDist > maxReach && rawDist > 1e-5) {
          fetLocal.copy(localTop).addScaledVector(dir, maxReach);
          hoofLocal.set(fetLocal.x, Math.max(0, fetLocal.y - hoofH), fetLocal.z);
        }

        const cosAlpha = THREE.MathUtils.clamp(
          (effUp * effUp + dClamped * dClamped - effLo * effLo) / (2 * effUp * dClamped),
          -1,
          1
        );
        const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

        // Pole anatomis kuda: Carpus depan menekuk ke DEPAN (+bodyFwd), Hock belakang menekuk ke BELAKANG (-bodyFwd)!
        const poleRaw = new THREE.Vector3()
          .addScaledVector(bodyFwd, isFront ? 0.95 : -0.95)
          .addScaledVector(bodyUp, isFront ? 0.26 : 0.22)
          .addScaledVector(bodyLeft, side * (0.14 + lowTuck * 0.32))
          .normalize();
        const bendAxis = poleRaw.sub(dir.clone().multiplyScalar(poleRaw.dot(dir)));
        if (bendAxis.lengthSq() < 1e-6) bendAxis.copy(bodyFwd).multiplyScalar(isFront ? 1 : -1);
        bendAxis.normalize();

        midLocal = localTop
          .clone()
          .addScaledVector(dir, effUp * cosAlpha)
          .addScaledVector(bendAxis, effUp * sinAlpha);

        // Pastikan sendi carpus/hock tidak pernah masuk bawah tanah saat kuda bangkit!
        if (midLocal.y < 0.048) {
          midLocal.y = 0.048;
          const mDir = midLocal.clone().sub(localTop);
          if (mDir.lengthSq() > 1e-5) {
            midLocal.copy(localTop).addScaledVector(mDir.normalize(), effUp);
            if (midLocal.y < 0.048) midLocal.y = 0.048;
          }
        }
      } else {
        // Mode Ragdoll Murni: pertahankan panjang tulang kaki eksak sambil mengikuti arah bebas partikel fisika!
        const midRaw = _ragV2.set(mids[i].x, mids[i].y, mids[i].z).applyMatrix4(invGroup);
        const hoofRaw = _ragV.set(hoovesWorld[i].x, hoovesWorld[i].y, hoovesWorld[i].z).applyMatrix4(invGroup);
        const d1 = midRaw.sub(localTop);
        if (d1.lengthSq() < 1e-6) d1.set(0, -1, 0);
        else d1.normalize();
        midLocal = localTop.clone().addScaledVector(d1, upLen);

        const d2 = hoofRaw.sub(midLocal);
        if (d2.lengthSq() < 1e-6) d2.set(0, -1, 0);
        else d2.normalize();
        fetLocal = midLocal.clone().addScaledVector(d2, loLen);
        hoofLocal = fetLocal.clone().addScaledVector(d2, hoofH);
      }

      this.computedJoints.top[i].copy(localTop);
      this.computedJoints.mid[i].copy(midLocal);
      this.computedJoints.fetlock[i].copy(fetLocal);
      this.computedJoints.hoof[i].copy(hoofLocal);

      const R = HORSE_DIM.stickRodR;
      this.setSegment(this.legUpperRod[i], localTop, midLocal, R * 1.08);
      this.setSegment(this.legLowerRod[i], midLocal, fetLocal, R * 0.96);
      this.jointTop[i].position.copy(localTop);
      this.jointMid[i].position.copy(midLocal);
      this.jointFetlock[i].position.copy(fetLocal);

      this.hooves[i].position.copy(hoofLocal);
      this.hooves[i].rotation.set(0, anatomical ? bodyHeading : 0, 0, 'YXZ');
    }

  }

  /**
   * Mengembalikan titik jangkar dunia (`World Space`) untuk pengendara manusia (Rider IK):
   * dudukan pelana (`seat`), pijakan sanggurdi kiri & kanan (`stirrupL`, `stirrupR`),
   * pegangan kendali di atas tanduk pelana (`reinsGrip`), dan orientasi badan kuda (`bodyQuatWorld`).
   */
  private invBodyTmp = new THREE.Matrix4();
  private invNeckTmp = new THREE.Matrix4();
  private colPtTmp = new THREE.Vector3();

  /**
   * Mendorong titik sendi/badan manusia (`worldPt`) agar 100% berada DI LUAR volume 3D perut/pelana/tas-pelana/bokong
   * (`bodyGroup`) maupun leher & surai kuda (`neckGroup`) — menjamin 0.0mm tembus mesh saat Mount, Dismount, Lompat, & Rear!
   * Mengembalikan `true` bila titik sempat menyentuh/masuk volume kuda dan didorong keluar.
   */
  pushPointOutsideHorseBody(worldPt: THREE.Vector3, radiusMeters: number, preferSide = 1): boolean {
    let pushed = false;
    this.invBodyTmp.copy(this.bodyGroup.matrixWorld).invert();
    const p = this.colPtTmp.copy(worldPt).applyMatrix4(this.invBodyTmp);
    const rxPad = radiusMeters / HORSE_DIM.bodyScaleX;
    const ryPad = radiusMeters / HORSE_DIM.bodyScaleY;
    const rzPad = radiusMeters / HORSE_DIM.bodyScaleZ;

    if (p.z > -0.54 - rzPad && p.z < 0.53 + rzPad) {
      const saddleZone =
        THREE.MathUtils.smoothstep(p.z, -0.32, -0.18) *
        (1 - THREE.MathUtils.smoothstep(p.z, 0.12, 0.26));
      const bagZone =
        THREE.MathUtils.smoothstep(p.z, -0.35, -0.24) *
        (1 - THREE.MathUtils.smoothstep(p.z, -0.14, -0.06));
      const croupZone =
        THREE.MathUtils.smoothstep(p.z, -0.44, -0.32) *
        (1 - THREE.MathUtils.smoothstep(p.z, -0.16, -0.06));
      // Kapsul 3D C¹-kontinu sejati di seluruh sumbu (X, Y, Z): membulat mulus di pantat (-Z) & dada (+Z)
      // sehingga ZERO tebing potong Z=±0.50 penyebab teleport 30–87 m/s saat kaki melintas di belakang croup / depan pommel!
      const sideR = THREE.MathUtils.lerp(0.228, 0.252, saddleZone) + bagZone * 0.032 + rxPad;
      const topR = THREE.MathUtils.lerp(0.248, 0.272, saddleZone) + croupZone * 0.028 + ryPad;
      const botR = 0.244 + ryPad;
      const cy = 0.044;
      const dy = p.y - cy;
      const ry = dy >= 0 ? topR : botR;

      const zMin = -0.34;
      const zMax = 0.34;
      const zc = THREE.MathUtils.clamp(p.z, zMin, zMax);
      const dz = p.z - zc;
      const capZ = (dz < 0 ? 0.185 : 0.175) + rzPad;

      const nx = p.x / sideR;
      const ny = dy / ry;
      const nz = dz / capZ;
      const r2 = nx * nx + ny * ny + nz * nz;
      if (r2 < 1.0) {
        if (r2 < 1e-5) {
          p.x = preferSide * sideR * 0.7071;
          p.y = cy + topR * 0.7071;
        } else {
          // Dorongan 3D C²-kontinu di seluruh permukaan kapsul (radial 3D + dorongan atas +Y mulus di atas punggung)
          const invR = 1 / Math.sqrt(r2);
          const radX = nx * invR * sideR;
          const radY = cy + ny * invR * ry;
          const radZ = zc + nz * invR * capZ;

          const remXZ = Math.max(0, 1.0 - nx * nx - nz * nz);
          const topX = p.x;
          const topY = cy + ry * Math.sqrt(remXZ) + 0.002;
          const topZ = p.z;
          const horizR = Math.hypot(nx, nz);
          const wTop =
            THREE.MathUtils.smoothstep(ny, 0.0, 0.28) *
            (1 - THREE.MathUtils.smoothstep(horizR, 0.45, 0.88));
          p.x = THREE.MathUtils.lerp(radX, topX, wTop);
          p.y = THREE.MathUtils.lerp(radY, topY, wTop);
          p.z = THREE.MathUtils.lerp(radZ, topZ, wTop);
          // Proyeksi ringan bila blend melengkung sedikit di dalam kapsul (< 1%)
          const fzc = THREE.MathUtils.clamp(p.z, zMin, zMax);
          const fdz = p.z - fzc;
          const fcap = (fdz < 0 ? 0.185 : 0.175) + rzPad;
          const fnx = p.x / sideR;
          const fny = (p.y - cy) / (p.y >= cy ? topR : botR);
          const fnz = fdz / fcap;
          const fr2 = fnx * fnx + fny * fny + fnz * fnz;
          if (fr2 < 1.0 && fr2 > 1e-6) {
            const fInv = 1 / Math.sqrt(fr2);
            p.x = fnx * fInv * sideR;
            p.y = cy + fny * fInv * (p.y >= cy ? topR : botR);
            p.z = fzc + fnz * fInv * fcap;
          }
        }
        worldPt.copy(p).applyMatrix4(this.bodyGroup.matrixWorld);
        pushed = true;
      }
    }

    // Kapsul 3D C¹-kontinu sejati untuk leher + surai kuda (membulat mulus di pangkal & ujung, ZERO tebing lonjakan!)
    this.invNeckTmp.copy(this.neckGroup.matrixWorld).invert();
    p.copy(worldPt).applyMatrix4(this.invNeckTmp);
    const neckYMin = 0.02;
    const neckYMax = HORSE_DIM.neckLen * 1.04;
    const neckCapY = 0.12 + ryPad;
    if (p.y > neckYMin - neckCapY && p.y < neckYMax + neckCapY) {
      const rxN = 0.150 + rxPad;
      const rzN = 0.205 + rzPad;
      const czN = -0.035;
      const yc = THREE.MathUtils.clamp(p.y, neckYMin, neckYMax);
      const dyN = p.y - yc;
      const nx = p.x / rxN;
      const nz = (p.z - czN) / rzN;
      const ny = dyN / neckCapY;
      const r2 = nx * nx + nz * nz + ny * ny;
      if (r2 < 1.0) {
        if (r2 < 1e-5) {
          p.z = czN - rzN;
        } else {
          const invR = 1 / Math.sqrt(r2);
          const radX = nx * invR * rxN;
          const radZ = czN + nz * invR * rzN;
          const radY = yc + ny * invR * neckCapY;
          const remXY = Math.max(0, 1.0 - nx * nx - ny * ny);
          const backX = p.x;
          const backZ = czN - rzN * Math.sqrt(remXY) - 0.002;
          const backY = p.y;
          const wBack =
            THREE.MathUtils.smoothstep(-nz, 0.0, 0.28) *
            (1 - THREE.MathUtils.smoothstep(Math.hypot(nx, ny), 0.45, 0.88));
          p.x = THREE.MathUtils.lerp(radX, backX, wBack);
          p.z = THREE.MathUtils.lerp(radZ, backZ, wBack);
          p.y = THREE.MathUtils.lerp(radY, backY, wBack);
          const fyc = THREE.MathUtils.clamp(p.y, neckYMin, neckYMax);
          const fnx = p.x / rxN;
          const fnz = (p.z - czN) / rzN;
          const fny = (p.y - fyc) / neckCapY;
          const fr2 = fnx * fnx + fnz * fnz + fny * fny;
          if (fr2 < 1.0 && fr2 > 1e-6) {
            const fInv = 1 / Math.sqrt(fr2);
            p.x = fnx * fInv * rxN;
            p.z = czN + fnz * fInv * rzN;
            p.y = fyc + fny * fInv * neckCapY;
          }
        }
        worldPt.copy(p).applyMatrix4(this.neckGroup.matrixWorld);
        pushed = true;
      }
    }
    return pushed;
  }

  /**
   * Mengukur kedalaman tembus (`depthM > 0` bila titik masuk ke dalam volume kuda, `0` bila aman di luar)
   * tanpa mengubah `worldPt` — dipakai oleh `MountAnomalyDetector` untuk mendeteksi clipping manusia <-> kuda secara eksak!
   */
  measureHorsePenetration(
    worldPt: THREE.Vector3,
    probeRadius = 0.022
  ): { depthM: number; part: 'barrel' | 'saddle' | 'croup' | 'neck' | 'none' } {
    this.invBodyTmp.copy(this.bodyGroup.matrixWorld).invert();
    const p = this.colPtTmp.copy(worldPt).applyMatrix4(this.invBodyTmp);
    const rxPad = probeRadius / HORSE_DIM.bodyScaleX;
    const ryPad = probeRadius / HORSE_DIM.bodyScaleY;
    const rzPad = probeRadius / HORSE_DIM.bodyScaleZ;

    let maxDepth = 0;
    let hitPart: 'barrel' | 'saddle' | 'croup' | 'neck' | 'none' = 'none';

    if (p.z > -0.49 - rzPad && p.z < 0.48 + rzPad) {
      const endTaper =
        THREE.MathUtils.smoothstep(p.z, -0.53, -0.34) *
        (1 - THREE.MathUtils.smoothstep(p.z, 0.34, 0.51));
      const effTaper = 0.42 + 0.58 * endTaper;
      const saddleZone =
        THREE.MathUtils.smoothstep(p.z, -0.30, -0.18) *
        (1 - THREE.MathUtils.smoothstep(p.z, 0.12, 0.24));
      const croupZone =
        THREE.MathUtils.smoothstep(p.z, -0.44, -0.32) *
        (1 - THREE.MathUtils.smoothstep(p.z, -0.16, -0.06));
      const sideR = THREE.MathUtils.lerp(0.222, 0.244, saddleZone) * effTaper + rxPad;
      const topR = (THREE.MathUtils.lerp(0.242, 0.264, saddleZone) + croupZone * 0.024) * effTaper + ryPad;
      const botR = 0.238 * effTaper + ryPad;
      const cy = 0.044;
      const dy = p.y - cy;
      const ry = dy >= 0 ? topR : botR;

      const r = Math.hypot(p.x / sideR, dy / ry);
      if (r < 1.0) {
        const avgScaleR = ((sideR * HORSE_DIM.bodyScaleX + ry * HORSE_DIM.bodyScaleY) * 0.5);
        const d = (1.0 - r) * avgScaleR;
        if (d > maxDepth) {
          maxDepth = d;
          hitPart = saddleZone > 0.45 ? 'saddle' : croupZone > 0.45 ? 'croup' : 'barrel';
        }
      }
    }

    this.invNeckTmp.copy(this.neckGroup.matrixWorld).invert();
    p.copy(worldPt).applyMatrix4(this.invNeckTmp);
    if (p.y > -0.06 && p.y < HORSE_DIM.neckLen * 1.15) {
      const rxN = 0.140 + rxPad;
      const rzN = 0.190 + rzPad;
      const czN = -0.030;
      const r = Math.hypot(p.x / rxN, (p.z - czN) / rzN);
      if (r < 1.0) {
        const d = (1.0 - r) * ((rxN * HORSE_DIM.bodyScaleX + rzN * HORSE_DIM.bodyScaleZ) * 0.5);
        if (d > maxDepth) {
          maxDepth = d;
          hitPart = 'neck';
        }
      }
    }

    return { depthM: maxDepth, part: hitPart };
  }

  getRiderWorldAnchors(out: {
    seat: THREE.Vector3;
    pillionSeat?: THREE.Vector3;
    stirrupL: THREE.Vector3;
    stirrupR: THREE.Vector3;
    reinsGrip: THREE.Vector3;
    pommel: THREE.Vector3;
    cantle: THREE.Vector3;
    croupTop: THREE.Vector3;
    neckMid: THREE.Vector3;
    bodyQuat: THREE.Quaternion;
  }) {
    this.group.updateMatrixWorld(true);
    this.bodyGroup.getWorldQuaternion(out.bodyQuat);

    out.seat.set(0, 0.255, -0.03).applyMatrix4(this.bodyGroup.matrixWorld);
    if (out.pillionSeat) {
      // Kursi boncengan belakang tepat di atas croup di belakang cantle (`z_local = -0.305` -> ~39cm di belakang driver, 0mm benturan kepala/dada!)
      out.pillionSeat.set(0, 0.278, -0.305).applyMatrix4(this.bodyGroup.matrixWorld);
    }
    out.pommel.set(0, 0.365, 0.145).applyMatrix4(this.bodyGroup.matrixWorld);
    out.cantle.set(0, 0.335, -0.165).applyMatrix4(this.bodyGroup.matrixWorld);
    out.croupTop.set(0, 0.310, -0.340).applyMatrix4(this.bodyGroup.matrixWorld);
    out.reinsGrip.set(0, 0.395, 0.155).applyMatrix4(this.bodyGroup.matrixWorld);
    out.neckMid.set(0, HORSE_DIM.neckLen * 0.52, 0.02).applyMatrix4(this.neckGroup.matrixWorld);

    // Titik pijakan telapak sepatu bot di sanggurdi kiri (+X) & kanan (-X)
    out.stirrupL.set(0.012, -0.245, 0.01).applyMatrix4(this.stirrupLeftGroup.matrixWorld);
    out.stirrupR.set(-0.012, -0.245, 0.01).applyMatrix4(this.stirrupRightGroup.matrixWorld);
  }

  private bedrollClearedForPassenger = false;

  /** Otomatis sembunyikan sementara bedroll di belakang cantle saat kursi boncengan terisi agar 0mm tembus pinggul penumpang! */
  setPassengerBedrollClearance(occupied: boolean) {
    if (this.bedrollClearedForPassenger === occupied) return;
    this.bedrollClearedForPassenger = occupied;
    this.bedrollGroup.visible = !occupied && this.curTack.bedrollStyle !== 'none';
  }

  /* ─────────────────── 8. API KONFIGURASI LIVE INSPECTOR ─────────────────── */

  setPresetPose(preset: HorsePresetPoseId) {
    this.setPose(makeHorsePresetPose(preset));
  }

  getPose(): HorsePoseParams {
    return structuredClone(this.curPose);
  }

  private tackBuiltOnce = false;
  private hairBuiltOnce = false;

  setTack(patch: Partial<HorseTackConfig>) {
    const prev = this.curTack;
    const next: HorseTackConfig = { ...prev, ...patch };
    const saddleChanged = !this.tackBuiltOnce || prev.saddleStyle !== next.saddleStyle;
    const hornChanged = !this.tackBuiltOnce || prev.hornStyle !== next.hornStyle || saddleChanged;
    const stirrupChanged = !this.tackBuiltOnce || prev.stirrupStyle !== next.stirrupStyle || saddleChanged;
    const blanketChanged = !this.tackBuiltOnce || prev.blanketStyle !== next.blanketStyle;
    const bridleChanged = !this.tackBuiltOnce || prev.bridleStyle !== next.bridleStyle;
    const bagChanged = !this.tackBuiltOnce || prev.saddlebagStyle !== next.saddlebagStyle;
    const bedrollChanged = !this.tackBuiltOnce || prev.bedrollStyle !== next.bedrollStyle;

    this.curTack = next;
    this.tackBuiltOnce = true;

    if (saddleChanged) this.rebuildSaddle();
    if (hornChanged) this.rebuildHorn();
    if (stirrupChanged) this.rebuildStirrups();
    if (blanketChanged && next.blanketStyle !== 'none') {
      this.blanketMat.map = getBlanketTexture(next.blanketStyle);
      this.blanketMat.needsUpdate = true;
    }
    if (bridleChanged) this.rebuildBridle();
    if (bagChanged) this.rebuildSaddlebags();
    if (bedrollChanged) this.rebuildBedroll();

    this.saddleGroup.visible = next.saddleStyle !== 'none';
    this.blanketGroup.visible = next.blanketStyle !== 'none';
    this.bridleGroup.visible = next.bridleStyle !== 'none';
    this.breastcollarGroup.visible = next.breastcollar;
    this.saddlebagGroup.visible = next.saddlebagStyle !== 'none';
    this.lanternGroup.visible = next.lantern;
    this.bedrollGroup.visible = !this.bedrollClearedForPassenger && next.bedrollStyle !== 'none';
    this.updateDynamicReins();
  }

  getTack(): HorseTackConfig {
    return { ...this.curTack };
  }

  setHair(patch: Partial<HorseHairConfig>) {
    const prev = this.curHair;
    const next: HorseHairConfig = { ...prev, ...patch };
    const maneChanged = !this.hairBuiltOnce || prev.maneStyle !== next.maneStyle || prev.hairColor !== next.hairColor;
    const tailChanged = !this.hairBuiltOnce || prev.tailStyle !== next.tailStyle || prev.hairColor !== next.hairColor;
    this.curHair = next;
    this.hairBuiltOnce = true;

    if (maneChanged) this.rebuildManeAndForelock();
    if (tailChanged) this.rebuildTail();
  }

  getHair(): HorseHairConfig {
    return { ...this.curHair };
  }

  setCoat(coatId: HorseCoatId) {
    const safeId: HorseCoatId = HORSE_COATS[coatId] ? coatId : 'chestnut';
    if (this.curCoat === safeId) return;
    this.curCoat = safeId;
    const pal = HORSE_COATS[safeId];
    const tex = getHorseCoatTextures(safeId);

    this.coatBodyMat.map = tex.bodyTex;
    this.coatBodyMat.needsUpdate = true;
    this.coatNeckMat.map = tex.neckTex;
    this.coatNeckMat.needsUpdate = true;
    this.coatHeadMat.map = tex.headTex;
    this.coatHeadMat.needsUpdate = true;
    this.hoofMat.color.setHex(pal.hoof);

    for (const item of this.earDynamicMeshes) {
      const nextGeo = item.build(pal);
      item.mesh.geometry.dispose();
      item.mesh.geometry = nextGeo;
      const outChild = item.mesh.children.find((c) => c.name === 'InkOutline') as THREE.Mesh | undefined;
      if (outChild) {
        outChild.geometry.dispose();
        outChild.geometry = buildSmoothOutlineGeometry(nextGeo, 0.008);
      }
    }

    // Jika warna rambut mengikuti coat (`match`), perbarui surai & ekor otomatis!
    if (this.curHair.hairColor === 'match') {
      this.rebuildManeAndForelock();
      this.rebuildTail();
    }
  }

  getCoat(): HorseCoatId {
    return this.curCoat;
  }

  setTheme(theme: SceneTheme) {
    if (theme === 'dark') {
      this.outlineMat.color.setHex(0x0c0908);
      this.stickInkMat.color.setHex(0x0d0b0a);
    } else {
      this.outlineMat.color.setHex(0x18110e);
      this.stickInkMat.color.setHex(0x141110);
    }
  }

  getComputedJoints() {
    return this.computedJoints;
  }

  dispose() {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    this.gradMap.dispose();
    this.coatBodyMat.dispose();
    this.coatNeckMat.dispose();
    this.coatHeadMat.dispose();
    this.coatEarMat.dispose();
    this.maneVertMat.dispose();
    this.hairBraidMat.dispose();
    this.hairCardMat.dispose();
    this.hairWhiskMat.dispose();
    this.hoofMat.dispose();
    this.leatherDarkMat.dispose();
    this.leatherWarmMat.dispose();
    this.leatherStrapMat.dispose();
    this.tooledLeatherMat.dispose();
    this.brassMat.dispose();
    this.silverMat.dispose();
    this.ironMat.dispose();
    this.woodMat.dispose();
    this.rawhideMat.dispose();
    this.canvasMat.dispose();
    this.crimsonTrimMat.dispose();
    this.ropeMat.dispose();
    this.blanketMat.dispose();
    this.bedrollMat.dispose();
    this.lanternGlassMat.dispose();
    this.outlineMat.dispose();
    this.stickInkMat.dispose();
    this.eyeMat.dispose();
    this.shadowMat.dispose();
  }
}
