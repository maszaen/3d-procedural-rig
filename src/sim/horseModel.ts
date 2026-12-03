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
import type { SceneTheme } from './world';

const UP = new THREE.Vector3(0, 1, 0);
const DEG = Math.PI / 180;

export type HorseLegStyle = 'stickman' | 'hybrid' | 'coated';
export type HorsePresetPoseId = 'stand' | 'graze' | 'gallopPose' | 'trotPose' | 'alert';
export type HorseCoatId = 'chestnut' | 'buckskin' | 'black' | 'dappleGray';

export interface HorseTackConfig {
  saddle: boolean;
  blanket: boolean;
  bridle: boolean;
  breastcollar: boolean;
  saddlebag: boolean;
  lantern: boolean;
  bedroll: boolean;
}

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

export interface CoatPalette {
  id: HorseCoatId;
  label: string;
  coatMain: number;
  coatShade: number;
  mane: number;
  maneHighlight: number;
  muzzle: number;
  hoof: number;
}

export const HORSE_COATS: Record<HorseCoatId, CoatPalette> = {
  chestnut: {
    id: 'chestnut',
    label: 'Chestnut Frontier (Referensi)',
    coatMain: 0x915638,
    coatShade: 0x744127,
    mane: 0x341f16,
    maneHighlight: 0x4b2e21,
    muzzle: 0xd9bca0,
    hoof: 0x261914,
  },
  buckskin: {
    id: 'buckskin',
    label: 'Mustang Buckskin',
    coatMain: 0xb98b56,
    coatShade: 0x946b3d,
    mane: 0x261a14,
    maneHighlight: 0x3a281f,
    muzzle: 0xdfc9ae,
    hoof: 0x231915,
  },
  black: {
    id: 'black',
    label: 'Midnight Stallion',
    coatMain: 0x2c2829,
    coatShade: 0x1d1a1b,
    mane: 0x151314,
    maneHighlight: 0x2a2628,
    muzzle: 0x544a46,
    hoof: 0x181515,
  },
  dappleGray: {
    id: 'dappleGray',
    label: 'Silver Plains',
    coatMain: 0xa8adb5,
    coatShade: 0x848992,
    mane: 0x454952,
    maneHighlight: 0x626773,
    muzzle: 0xd7dbe0,
    hoof: 0x2a2c30,
  },
};

export const DEFAULT_HORSE_TACK: HorseTackConfig = {
  saddle: true,
  blanket: true,
  bridle: true,
  breastcollar: true,
  saddlebag: false,
  lantern: false,
  bedroll: false,
};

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

function buildHairTuftGeometry(
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  halfWidth: number,
  thickness: number,
  baseHex: number,
  ridgeHex: number
): THREE.BufferGeometry {
  const cBase = new THREE.Color(baseHex);
  const cRidge = new THREE.Color(ridgeHex);
  const pts = [new THREE.Vector3(...p0), new THREE.Vector3(...p1), new THREE.Vector3(...p2)];
  const curve = new THREE.QuadraticBezierCurve3(pts[0], pts[1], pts[2]);
  const samples = [0, 0.22, 0.5, 0.78, 1.0].map((t) => {
    const pos = curve.getPoint(t);
    const env = t < 0.22 ? THREE.MathUtils.lerp(0.62, 1.0, t / 0.22) : Math.pow(1 - (t - 0.22) / 0.78, 0.82);
    const w = Math.max(0.004, halfWidth * env);
    const h = Math.max(0.004, thickness * env);
    return {
      pos,
      rx: w,
      ryTop: h * 0.65,
      ryBot: h * 0.48,
      pear: -0.1,
      topColor: cRidge,
      botColor: cBase,
    } satisfies LoftStation;
  });
  return buildLoftedOrganGeometry(samples, 4, 14);
}

/** Tekstur motif kain pelana merah-krem bergaya Barat Daya (Southwestern Diamond Trim sesuai referensi!) */
function makeSaddleBlanketTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d')!;

  // Merah marun terang khas kain pelana referensi
  g.fillStyle = '#923028';
  g.fillRect(0, 0, 512, 512);

  // Serat tenun wol halus
  for (let y = 0; y < 512; y += 4) {
    g.fillStyle = y % 8 === 0 ? 'rgba(255,235,215,0.05)' : 'rgba(30,8,6,0.06)';
    g.fillRect(0, y, 512, 2);
  }

  // Bingkai krem-emas tegas di sekeliling tepi kain pelana
  const m = 22;
  g.strokeStyle = '#e8cfab';
  g.lineWidth = 9;
  g.strokeRect(m, m, 512 - m * 2, 512 - m * 2);

  g.strokeStyle = '#b97b66';
  g.lineWidth = 4;
  g.strokeRect(m + 14, m + 14, 512 - (m + 14) * 2, 512 - (m + 14) * 2);

  const drawDiamond = (cx: number, cy: number, rx: number, ry: number, stroke: string, lw: number) => {
    g.beginPath();
    g.moveTo(cx, cy - ry);
    g.lineTo(cx + rx, cy);
    g.lineTo(cx, cy + ry);
    g.lineTo(cx - rx, cy);
    g.closePath();
    g.strokeStyle = stroke;
    g.lineWidth = lw;
    g.stroke();
  };

  // Ornamen berlian (diamond) di bagian sudut & bawah kiri-kanan kain pelana (sangat terlihat di samping pelana!)
  for (const cx of [74, 438]) {
    for (const cy of [90, 175, 260, 345, 422]) {
      drawDiamond(cx, cy, 24, 18, '#ead2af', 6);
      drawDiamond(cx, cy, 10, 7, '#f5e4ca', 3.5);
    }
  }
  for (const cx of [145, 367]) {
    for (const cy of [82, 430]) {
      drawDiamond(cx, cy, 22, 16, '#ead2af', 5.5);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildHoofGeometry(): THREE.BufferGeometry {
  const cTop = new THREE.Color(0x312019);
  const cBot = new THREE.Color(0x1d130f);
  const stations: LoftStation[] = [
    { pos: new THREE.Vector3(0, 0.110, -0.008), rx: 0.041, ryTop: 0.043, ryBot: 0.041, topColor: cTop, botColor: cTop },
    { pos: new THREE.Vector3(0, 0.055, 0.005), rx: 0.049, ryTop: 0.053, ryBot: 0.046, topColor: cTop, botColor: cBot },
    { pos: new THREE.Vector3(0, 0.004, 0.015), rx: 0.055, ryTop: 0.059, ryBot: 0.050, topColor: cBot, botColor: cBot },
  ];
  return buildLoftedOrganGeometry(stations, 3, 20);
}

/* ═══════════════════════ KELAS MODEL UTAMA: `HorseModel` ═══════════════════════ */

export class HorseModel {
  readonly group = new THREE.Group();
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

  private gradMap = makeHorseToonGradient();
  private blanketTex = makeSaddleBlanketTexture();

  private outlineMat = new THREE.MeshBasicMaterial({ color: 0x18110e, side: THREE.BackSide });
  private stickInkMat = new THREE.MeshBasicMaterial({ color: 0x141110 });
  private eyeMat = new THREE.MeshBasicMaterial({ color: 0x120b08 });
  private coatVertMat: THREE.MeshToonMaterial;
  private coatUpperLegMat: THREE.MeshToonMaterial;
  private coatLowerLegMat: THREE.MeshToonMaterial;
  private maneVertMat: THREE.MeshToonMaterial;
  private hoofMat: THREE.MeshToonMaterial;

  private leatherDarkMat: THREE.MeshToonMaterial;
  private leatherWarmMat: THREE.MeshToonMaterial;
  private leatherStrapMat: THREE.MeshToonMaterial;
  private brassMat: THREE.MeshToonMaterial;
  private blanketMat: THREE.MeshToonMaterial;
  private lanternGlassMat: THREE.MeshBasicMaterial;
  private shadowMat: THREE.MeshBasicMaterial;

  private unitCyl = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false);
  private unitSph = new THREE.SphereGeometry(1, 22, 16);
  private hoofGeo = buildHoofGeometry();
  private hoofOutGeo = buildSmoothOutlineGeometry(this.hoofGeo, 0.008);

  private legUpperRod: THREE.Mesh[] = [];
  private legLowerRod: THREE.Mesh[] = [];
  private legCoatUpper: THREE.Mesh[] = [];
  private legCoatUpperOut: THREE.Mesh[] = [];
  private legCoatLower: THREE.Mesh[] = [];
  private legCoatLowerOut: THREE.Mesh[] = [];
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

  private coatDynamicMeshes: Array<{ mesh: THREE.Mesh; build: (pal: CoatPalette) => THREE.BufferGeometry }> = [];
  /** Daftar geometri di dalam `bodyGroup` yang ikut melengkung mengikuti tulang belakang (`spineBendDeg`) */
  private spineBendTargets: Array<{
    geo: THREE.BufferGeometry;
    restPos: Float32Array;
    restNorm: Float32Array | null;
  }> = [];
  private appliedSpineBendRad = 0;

  private curCoat: HorseCoatId = 'chestnut';
  private curLegStyle: HorseLegStyle = 'stickman';
  private curTack: HorseTackConfig = { ...DEFAULT_HORSE_TACK };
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

    this.coatVertMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.gradMap });
    this.coatUpperLegMat = new THREE.MeshToonMaterial({ color: pal.coatMain, gradientMap: this.gradMap });
    this.coatLowerLegMat = new THREE.MeshToonMaterial({ color: pal.mane, gradientMap: this.gradMap });
    this.maneVertMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.gradMap });
    this.hoofMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.gradMap });

    this.leatherDarkMat = new THREE.MeshToonMaterial({ color: 0x583522, gradientMap: this.gradMap });
    this.leatherWarmMat = new THREE.MeshToonMaterial({ color: 0x72452b, gradientMap: this.gradMap });
    this.leatherStrapMat = new THREE.MeshToonMaterial({ color: 0x3e2417, gradientMap: this.gradMap });
    this.brassMat = new THREE.MeshToonMaterial({ color: 0xd0a666, gradientMap: this.gradMap });
    this.blanketMat = new THREE.MeshToonMaterial({ map: this.blanketTex, gradientMap: this.gradMap });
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
    this.buildStickmanAndHybridLegs();
    this.buildWesternTack();
    this.buildContactShadow();
    this.captureSpineDeformTargets();

    this.setTack(this.curTack);
    this.setLegStyle(this.curLegStyle);
    this.setPose(this.curPose);
  }

  private addOutlinedOrgan(
    parent: THREE.Object3D,
    buildGeo: (pal: CoatPalette) => THREE.BufferGeometry,
    mat: THREE.Material,
    outlineThickness = 0.012,
    dynamicCoat = true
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

    if (dynamicCoat) {
      this.coatDynamicMeshes.push({ mesh, build: buildGeo });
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
    // Barrel kuda tunggal tanpa jahitan benjol — proporsi kompak persis gambar referensi!
    this.barrelRootMesh = this.addOutlinedOrgan(
      this.bodyGroup,
      (p) => {
        const cTop = new THREE.Color(p.coatMain);
        const cBot = new THREE.Color(p.coatShade);
        const stations: LoftStation[] = [
          // Bokong belakang (croup bulat)
          { pos: new THREE.Vector3(0, 0.06, -0.465), rx: 0.072, ryTop: 0.082, ryBot: 0.075, pear: 0.03, topColor: cTop, botColor: cBot },
          { pos: new THREE.Vector3(0, 0.065, -0.40), rx: 0.178, ryTop: 0.212, ryBot: 0.205, pear: 0.07, topColor: cTop, botColor: cBot },
          // Pinggul belakang (hindquarters)
          { pos: new THREE.Vector3(0, 0.048, -0.27), rx: 0.214, ryTop: 0.242, ryBot: 0.232, pear: 0.09, topColor: cTop, botColor: cBot },
          // Pinggang / punggung pelana
          { pos: new THREE.Vector3(0, 0.025, -0.09), rx: 0.218, ryTop: 0.222, ryBot: 0.238, pear: 0.10, topColor: cTop, botColor: cBot },
          // Lingkar dada (heart girth)
          { pos: new THREE.Vector3(0, 0.022, 0.09), rx: 0.222, ryTop: 0.226, ryBot: 0.244, pear: 0.09, topColor: cTop, botColor: cBot },
          // Pundak / withers & dada depan
          { pos: new THREE.Vector3(0, 0.042, 0.24), rx: 0.208, ryTop: 0.248, ryBot: 0.232, pear: 0.06, topColor: cTop, botColor: cBot },
          { pos: new THREE.Vector3(0, 0.032, 0.365), rx: 0.182, ryTop: 0.205, ryBot: 0.202, pear: 0.03, topColor: cTop, botColor: cBot },
          { pos: new THREE.Vector3(0, 0.022, 0.44), rx: 0.125, ryTop: 0.138, ryBot: 0.138, pear: 0.01, topColor: cTop, botColor: cBot },
          { pos: new THREE.Vector3(0, 0.020, 0.472), rx: 0.056, ryTop: 0.062, ryBot: 0.062, pear: 0, topColor: cTop, botColor: cBot },
        ];
        return buildLoftedOrganGeometry(stations, 5, 32);
      },
      this.coatVertMat,
      0.013
    );
  }

  /* ─────────────────── 2. LEHER BEROTOT & SURAI MENGALIR REBAH (MANE) ─────────────────── */
  private buildNeckAndMane() {
    this.addOutlinedOrgan(
      this.neckGroup,
      (p) => {
        const cTop = new THREE.Color(p.coatMain);
        const cBot = new THREE.Color(p.coatShade);
        const L = HORSE_DIM.neckLen;
        const stations: LoftStation[] = [
          { pos: new THREE.Vector3(0, -0.13, -0.02), rx: 0.155, ryTop: 0.195, ryBot: 0.180, topColor: cTop, botColor: cBot },
          { pos: new THREE.Vector3(0, 0.02, -0.005), rx: 0.148, ryTop: 0.192, ryBot: 0.165, topColor: cTop, botColor: cBot },
          { pos: new THREE.Vector3(0, L * 0.38, 0.008), rx: 0.132, ryTop: 0.176, ryBot: 0.144, topColor: cTop, botColor: cBot },
          { pos: new THREE.Vector3(0, L * 0.74, 0.016), rx: 0.114, ryTop: 0.152, ryBot: 0.125, topColor: cTop, botColor: cBot },
          { pos: new THREE.Vector3(0, L * 1.02, 0.02), rx: 0.098, ryTop: 0.128, ryBot: 0.108, topColor: cTop, botColor: cBot },
          { pos: new THREE.Vector3(0, L * 1.12, 0.02), rx: 0.062, ryTop: 0.075, ryBot: 0.065, topColor: cTop, botColor: cBot },
        ];
        return buildLoftedOrganGeometry(stations, 4, 26);
      },
      this.coatVertMat,
      0.012
    );

    // Titik bantu di sisi leher bawah agar tali kendali mengikuti leher secara alami saat merumput!
    this.neckReinGuideLeft.position.set(0.145, HORSE_DIM.neckLen * 0.36, 0.03);
    this.neckReinGuideRight.position.set(-0.145, HORSE_DIM.neckLen * 0.36, 0.03);
    this.neckGroup.add(this.neckReinGuideLeft, this.neckReinGuideRight);

    // 6 Rumpun surai berlapis MENYUSUR PUNGGUNG LEHER KE BAWAH (-Y & sedikit -Z),
    // sehingga baik saat berdiri maupun saat merumput tetap rebah alami (tidak mencuat tegak)!
    const L = HORSE_DIM.neckLen;
    const maneSpecs: Array<{
      y: number;
      downY: number;
      outZ: number;
      sideShift: number;
      w: number;
      t: number;
    }> = [
      { y: L * 1.02, downY: -0.18, outZ: -0.17, sideShift: 0.020, w: 0.078, t: 0.066 },
      { y: L * 0.84, downY: -0.20, outZ: -0.18, sideShift: -0.022, w: 0.086, t: 0.072 },
      { y: L * 0.66, downY: -0.21, outZ: -0.19, sideShift: 0.025, w: 0.090, t: 0.075 },
      { y: L * 0.48, downY: -0.21, outZ: -0.18, sideShift: -0.024, w: 0.090, t: 0.074 },
      { y: L * 0.30, downY: -0.20, outZ: -0.17, sideShift: 0.022, w: 0.084, t: 0.070 },
      { y: L * 0.12, downY: -0.18, outZ: -0.16, sideShift: -0.016, w: 0.076, t: 0.064 },
    ];

    for (const ms of maneSpecs) {
      this.addOutlinedOrgan(
        this.neckGroup,
        (p) =>
          buildHairTuftGeometry(
            [0, ms.y, -0.065],
            [ms.sideShift * 0.6, ms.y + ms.downY * 0.35, -0.065 + ms.outZ * 0.72],
            [ms.sideShift, ms.y + ms.downY, -0.065 + ms.outZ],
            ms.w,
            ms.t,
            p.mane,
            p.maneHighlight
          ),
        this.maneVertMat,
        0.009
      );
    }
  }

  /* ─────────────────── 3. KEPALA, MONCONG KREM, MATA EKSPRESIF, TELINGA & PONI ─────────────────── */
  private buildHeadEarsAndForelock() {
    this.addOutlinedOrgan(
      this.headGroup,
      (p) => {
        const cCoat = new THREE.Color(p.coatMain);
        const cJaw = new THREE.Color(p.coatShade);
        const cMuzzle = new THREE.Color(p.muzzle);
        const cMuzzleBot = new THREE.Color(p.muzzle).multiplyScalar(0.90);
        const stations: LoftStation[] = [
          { pos: new THREE.Vector3(0, 0.042, -0.105), rx: 0.082, ryTop: 0.088, ryBot: 0.082, topColor: cCoat, botColor: cJaw },
          // Dahi & pipi bulat manis khas referensi
          { pos: new THREE.Vector3(0, 0.026, -0.02), rx: 0.126, ryTop: 0.132, ryBot: 0.138, pear: 0.05, topColor: cCoat, botColor: cJaw },
          // Area mata tegas
          { pos: new THREE.Vector3(0, 0.005, 0.075), rx: 0.118, ryTop: 0.116, ryBot: 0.118, pear: 0.03, topColor: cCoat, botColor: cJaw },
          // Batang hidung sebelum noseband
          { pos: new THREE.Vector3(0, -0.022, 0.165), rx: 0.102, ryTop: 0.095, ryBot: 0.094, topColor: cCoat, botColor: cJaw },
          // Moncong krem bulat (mulai tepat setelah noseband)
          { pos: new THREE.Vector3(0, -0.036, 0.200), rx: 0.104, ryTop: 0.092, ryBot: 0.092, pear: 0.05, topColor: cMuzzle, botColor: cMuzzleBot },
          { pos: new THREE.Vector3(0, -0.050, 0.275), rx: 0.098, ryTop: 0.086, ryBot: 0.086, pear: 0.06, topColor: cMuzzle, botColor: cMuzzleBot },
          { pos: new THREE.Vector3(0, -0.056, 0.308), rx: 0.056, ryTop: 0.048, ryBot: 0.048, topColor: cMuzzle, botColor: cMuzzleBot },
        ];
        return buildLoftedOrganGeometry(stations, 5, 28);
      },
      this.coatVertMat,
      0.011
    );

    // Mata Kapsul Hitam Lebih Tegas & Terbaca Jelas dari Depan, 3/4, maupun Samping (persis gambar referensi!)
    const eyeGeo = new THREE.CapsuleGeometry(0.019, 0.032, 8, 16);
    this.eyeLeft = new THREE.Mesh(eyeGeo, this.eyeMat);
    this.eyeRight = new THREE.Mesh(eyeGeo, this.eyeMat);

    this.eyeLeft.position.set(0.108, 0.032, 0.092);
    this.eyeLeft.rotation.set(-0.22, 0.48, 0.08);
    this.eyeLeft.scale.set(0.68, 1, 0.95);

    this.eyeRight.position.set(-0.108, 0.032, 0.092);
    this.eyeRight.rotation.set(-0.22, -0.48, -0.08);
    this.eyeRight.scale.set(0.68, 1, 0.95);

    this.headGroup.add(this.eyeLeft, this.eyeRight);

    // Telinga Runcing Daun Kiri & Kanan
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
          const cInner = new THREE.Color(p.maneHighlight);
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
        this.coatVertMat,
        0.008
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

    // 3 Rumpun Poni Dahi Ikonik di antara Telinga (persis tampak depan gambar referensi!)
    const forelocks: Array<{
      p0: [number, number, number];
      p1: [number, number, number];
      p2: [number, number, number];
      w: number;
      t: number;
    }> = [
      { p0: [0.0, 0.148, -0.01], p1: [-0.014, 0.132, 0.095], p2: [-0.028, 0.032, 0.162], w: 0.058, t: 0.045 },
      { p0: [0.038, 0.140, -0.015], p1: [0.058, 0.118, 0.075], p2: [0.066, 0.042, 0.138], w: 0.045, t: 0.036 },
      { p0: [-0.032, 0.145, -0.02], p1: [-0.058, 0.132, 0.065], p2: [-0.074, 0.055, 0.125], w: 0.044, t: 0.035 },
    ];
    for (const fl of forelocks) {
      this.addOutlinedOrgan(
        this.headGroup,
        (p) => buildHairTuftGeometry(fl.p0, fl.p1, fl.p2, fl.w, fl.t, p.mane, p.maneHighlight),
        this.maneVertMat,
        0.009
      );
    }
  }

  /* ─────────────────── 4. EKOR LEBAT BERLAPIS (TAIL) ─────────────────── */
  private buildTail() {
    const tufts: Array<{
      p0: [number, number, number];
      p1: [number, number, number];
      p2: [number, number, number];
      w: number;
      t: number;
    }> = [
      { p0: [0, 0, 0.02], p1: [0, -0.05, -0.20], p2: [0, -0.48, -0.22], w: 0.094, t: 0.086 },
      { p0: [0.015, 0.01, 0.01], p1: [0.072, -0.07, -0.18], p2: [0.088, -0.36, -0.24], w: 0.066, t: 0.055 },
      { p0: [-0.015, 0.01, 0.01], p1: [-0.072, -0.07, -0.18], p2: [-0.088, -0.36, -0.24], w: 0.066, t: 0.055 },
      { p0: [0.01, -0.04, -0.04], p1: [0.046, -0.22, -0.21], p2: [0.040, -0.46, -0.19], w: 0.060, t: 0.050 },
      { p0: [-0.01, -0.04, -0.04], p1: [-0.046, -0.22, -0.21], p2: [-0.040, -0.46, -0.19], w: 0.060, t: 0.050 },
      { p0: [0, 0.02, 0.02], p1: [0, 0.04, -0.15], p2: [0, -0.20, -0.28], w: 0.070, t: 0.058 },
    ];

    for (const tf of tufts) {
      this.addOutlinedOrgan(
        this.tailGroup,
        (p) => buildHairTuftGeometry(tf.p0, tf.p1, tf.p2, tf.w, tf.t, p.mane, p.maneHighlight),
        this.maneVertMat,
        0.010
      );
    }
  }

  /* ─────────────────── 5. KEEMPAT KAKI STICKMAN + KUKU 3D SEMI-REALISTIS ─────────────────── */
  private buildStickmanAndHybridLegs() {
    const cylCoatGeo = new THREE.CylinderGeometry(1, 0.78, 1, 20, 1, false);
    const cylCoatOutGeo = new THREE.CylinderGeometry(1.16, 0.94, 1, 20, 1, true);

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

      const cUp = new THREE.Mesh(cylCoatGeo, this.coatUpperLegMat);
      const cUpOut = new THREE.Mesh(cylCoatOutGeo, this.outlineMat);
      const cLo = new THREE.Mesh(cylCoatGeo, this.coatLowerLegMat);
      const cLoOut = new THREE.Mesh(cylCoatOutGeo, this.outlineMat);
      cUp.castShadow = cLo.castShadow = true;
      this.group.add(cUp, cUpOut, cLo, cLoOut);
      this.legCoatUpper.push(cUp);
      this.legCoatUpperOut.push(cUpOut);
      this.legCoatLower.push(cLo);
      this.legCoatLowerOut.push(cLoOut);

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

  /* ─────────────────── 6. PERLENGKAPAN KOBOI BARAT (4 ITEM REFERENSI) ─────────────────── */
  private addTackPiece(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    outlineT = 0.007
  ): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    this.pickables.push(m);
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
      this.bedrollGroup
    );
    this.headGroup.add(this.bridleGroup);

    // ── A. KAIN PELANA MERAH MARUN BERMOTIF BERLIAN (SADDLE BLANKET — Normal Menghadap Luar!) ──
    const blanketGeo = this.buildDrapedBlanketGeometry();
    this.addTackPiece(this.blanketGroup, blanketGeo, this.blanketMat, 0.008);

    // ── B. PELANA KULIT BARAT (WESTERN SADDLE + HORN DEPAN + CANTLE BELAKANG + STIRRUPS) ──
    const cLeather = new THREE.Color(0xffffff);

    // 1) Dudukan pelana (Seat) di atas kain merah
    const seatGeo = buildLoftedOrganGeometry(
      [
        { pos: new THREE.Vector3(0, 0.258, -0.15), rx: 0.145, ryTop: 0.048, ryBot: 0.032, topColor: cLeather },
        { pos: new THREE.Vector3(0, 0.232, -0.02), rx: 0.132, ryTop: 0.035, ryBot: 0.038, topColor: cLeather },
        { pos: new THREE.Vector3(0, 0.252, 0.095), rx: 0.142, ryTop: 0.046, ryBot: 0.035, topColor: cLeather },
        { pos: new THREE.Vector3(0, 0.258, 0.135), rx: 0.088, ryTop: 0.034, ryBot: 0.028, topColor: cLeather },
      ],
      4,
      22
    );
    this.addTackPiece(this.saddleGroup, seatGeo, this.leatherDarkMat, 0.008);

    // 2) Sandaran belakang pelana tinggi melengkung (Cantle di belakang z = -0.16)
    const cantleGeo = buildLoftedOrganGeometry(
      [
        { pos: new THREE.Vector3(-0.13, 0.268, -0.12), rx: 0.026, ryTop: 0.038, ryBot: 0.028, topColor: cLeather },
        { pos: new THREE.Vector3(0, 0.325, -0.165), rx: 0.038, ryTop: 0.052, ryBot: 0.038, topColor: cLeather },
        { pos: new THREE.Vector3(0.13, 0.268, -0.12), rx: 0.026, ryTop: 0.038, ryBot: 0.028, topColor: cLeather },
      ],
      5,
      18
    );
    this.addTackPiece(this.saddleGroup, cantleGeo, this.leatherDarkMat, 0.007);

    // 3) Pommel / Swell depan + Tanduk Pelana Koboi condong ke depan (+Z)
    const forkGeo = buildLoftedOrganGeometry(
      [
        { pos: new THREE.Vector3(-0.122, 0.262, 0.09), rx: 0.028, ryTop: 0.038, ryBot: 0.030, topColor: cLeather },
        { pos: new THREE.Vector3(0, 0.318, 0.122), rx: 0.042, ryTop: 0.050, ryBot: 0.036, topColor: cLeather },
        { pos: new THREE.Vector3(0.122, 0.262, 0.09), rx: 0.028, ryTop: 0.038, ryBot: 0.030, topColor: cLeather },
      ],
      5,
      18
    );
    this.addTackPiece(this.saddleGroup, forkGeo, this.leatherDarkMat, 0.007);

    const hornShaft = this.addTackPiece(
      this.saddleGroup,
      new THREE.CylinderGeometry(0.022, 0.030, 0.068, 16),
      this.leatherDarkMat,
      0.005
    );
    hornShaft.position.set(0, 0.362, 0.138);
    hornShaft.rotation.x = 0.32;

    const hornCap = this.addTackPiece(
      this.saddleGroup,
      new THREE.CylinderGeometry(0.036, 0.025, 0.018, 18),
      this.leatherWarmMat,
      0.005
    );
    hornCap.position.set(0, 0.392, 0.150);
    hornCap.rotation.x = 0.32;

    this.pommelAnchor.position.set(0, 0.345, 0.148);
    this.saddleGroup.add(this.pommelAnchor);

    // 4) Sabuk Perut (Cinch) & Sanggurdi Kuningan dengan sudut kain pelana merah tetap terlihat jelas di belakangnya!
    const cinchGeo = new THREE.TorusGeometry(0.236, 0.020, 12, 32, Math.PI * 1.18);
    const cinch = this.addTackPiece(this.saddleGroup, cinchGeo, this.leatherStrapMat, 0.005);
    cinch.position.set(0, 0.018, 0.03);
    cinch.rotation.set(0, 0, -Math.PI * 0.59);
    cinch.scale.set(0.96, 1.05, 1.35);

    this.stirrupLeftGroup.position.set(0.228, 0.135, 0.02);
    this.stirrupRightGroup.position.set(-0.228, 0.135, 0.02);
    this.saddleGroup.add(this.stirrupLeftGroup, this.stirrupRightGroup);

    for (const [side, stGrp] of [
      [1, this.stirrupLeftGroup],
      [-1, this.stirrupRightGroup],
    ] as const) {
      // Sayap pelana kulit lebih ringkas daripada kain pelana merah agar motif berlian merah-krem tampak jelas!
      const flap = this.addTackPiece(
        this.saddleGroup,
        new THREE.BoxGeometry(0.022, 0.13, 0.15),
        this.leatherWarmMat,
        0.006
      );
      flap.position.set(side * 0.222, 0.175, 0.02);
      flap.rotation.z = -side * 0.22;

      const fenderStrap = this.addTackPiece(
        stGrp,
        new THREE.BoxGeometry(0.016, 0.21, 0.046),
        this.leatherDarkMat,
        0.005
      );
      fenderStrap.position.set(side * 0.008, -0.085, 0);

      const buckle = this.addTackPiece(
        stGrp,
        new THREE.BoxGeometry(0.022, 0.036, 0.056),
        this.brassMat,
        0.004
      );
      buckle.position.set(side * 0.012, -0.05, 0);

      const stirrupArch = this.addTackPiece(
        stGrp,
        new THREE.TorusGeometry(0.044, 0.0105, 10, 20, Math.PI * 1.15),
        this.brassMat,
        0.005
      );
      stirrupArch.position.set(side * 0.012, -0.205, 0);
      stirrupArch.rotation.set(0, Math.PI / 2, -0.075 * Math.PI);
      stirrupArch.scale.set(1.0, 1.2, 1.3);

      const stirrupTread = this.addTackPiece(
        stGrp,
        new THREE.BoxGeometry(0.052, 0.015, 0.088),
        this.brassMat,
        0.005
      );
      stirrupTread.position.set(side * 0.012, -0.25, 0);
    }

    // ── C. TALI KULIT DADA + MEDALI KUNINGAN TENGAH (BREASTCOLLAR) ──
    const breastCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.218, 0.15, 0.08),
      new THREE.Vector3(0.212, 0.095, 0.28),
      new THREE.Vector3(0.135, 0.062, 0.43),
      new THREE.Vector3(0, 0.050, 0.472),
      new THREE.Vector3(-0.135, 0.062, 0.43),
      new THREE.Vector3(-0.212, 0.095, 0.28),
      new THREE.Vector3(-0.218, 0.15, 0.08),
    ]);
    const breastGeo = new THREE.TubeGeometry(breastCurve, 32, 0.019, 10, false);
    this.addTackPiece(this.breastcollarGroup, breastGeo, this.leatherStrapMat, 0.005);

    const chestBoss = this.addTackPiece(
      this.breastcollarGroup,
      new THREE.CylinderGeometry(0.030, 0.030, 0.018, 18),
      this.brassMat,
      0.004
    );
    chestBoss.position.set(0, 0.050, 0.476);
    chestBoss.rotation.x = Math.PI / 2;

    // ── D. TALI KEKANG KEPALA + CINCIN KUNINGAN + TALI KENDALI (BRIDLE & REINS) ──
    const noseband = this.addTackPiece(
      this.bridleGroup,
      new THREE.TorusGeometry(0.104, 0.0125, 10, 28),
      this.leatherDarkMat,
      0.004
    );
    noseband.position.set(0, -0.030, 0.186);
    noseband.rotation.x = 0.16;
    noseband.scale.set(1.03, 0.96, 1.08);

    for (const side of [-1, 1]) {
      const ring = this.addTackPiece(
        this.bridleGroup,
        new THREE.TorusGeometry(0.023, 0.0055, 8, 18),
        this.brassMat,
        0.003
      );
      ring.position.set(side * 0.108, -0.045, 0.186);
      ring.rotation.y = Math.PI / 2;

      const cheekCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.108, -0.030, 0.180),
        new THREE.Vector3(side * 0.124, 0.030, 0.045),
        new THREE.Vector3(side * 0.100, 0.108, -0.048),
      ]);
      this.addTackPiece(
        this.bridleGroup,
        new THREE.TubeGeometry(cheekCurve, 14, 0.010, 8, false),
        this.leatherDarkMat,
        0.004
      );
    }

    const crownCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.100, 0.108, -0.048),
      new THREE.Vector3(0, 0.145, -0.060),
      new THREE.Vector3(-0.100, 0.108, -0.048),
      new THREE.Vector3(-0.104, -0.058, -0.038),
      new THREE.Vector3(0, -0.118, -0.030),
      new THREE.Vector3(0.104, -0.058, -0.038),
      new THREE.Vector3(0.100, 0.108, -0.048),
    ]);
    this.addTackPiece(
      this.bridleGroup,
      new THREE.TubeGeometry(crownCurve, 28, 0.0095, 8, true),
      this.leatherDarkMat,
      0.004
    );

    this.bitAnchorLeft.position.set(0.108, -0.052, 0.186);
    this.bitAnchorRight.position.set(-0.108, -0.052, 0.186);
    this.bridleGroup.add(this.bitAnchorLeft, this.bitAnchorRight);

    const initReinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.1, 0.5),
      new THREE.Vector3(0, 1.0, 0.3),
      new THREE.Vector3(0, 1.2, 0.1),
    ]);
    this.reinLeftMesh = new THREE.Mesh(new THREE.TubeGeometry(initReinCurve, 16, 0.0085, 6, false), this.leatherStrapMat);
    this.reinRightMesh = new THREE.Mesh(new THREE.TubeGeometry(initReinCurve, 16, 0.0085, 6, false), this.leatherStrapMat);
    this.reinLeftMesh.castShadow = this.reinRightMesh.castShadow = true;
    this.group.add(this.reinLeftMesh, this.reinRightMesh);

    // ── E. TAS PELANA KULIT + LENTERA GANTUNG MINI MENYALA (SADDLEBAG + LANTERN) ──
    for (const side of [-1, 1]) {
      const bagRoot = new THREE.Group();
      bagRoot.position.set(side * 0.224, 0.135, -0.18);
      bagRoot.rotation.z = -side * 0.12;
      this.saddlebagGroup.add(bagRoot);

      const pouch = this.addTackPiece(
        bagRoot,
        new THREE.BoxGeometry(0.082, 0.18, 0.165),
        this.leatherWarmMat,
        0.006
      );
      pouch.position.set(side * 0.022, -0.035, 0);

      const flap = this.addTackPiece(
        bagRoot,
        new THREE.BoxGeometry(0.092, 0.078, 0.175),
        this.leatherDarkMat,
        0.005
      );
      flap.position.set(side * 0.024, 0.025, 0);

      const strap = this.addTackPiece(
        bagRoot,
        new THREE.BoxGeometry(0.098, 0.135, 0.028),
        this.leatherStrapMat,
        0.004
      );
      strap.position.set(side * 0.026, -0.022, 0);

      const bkl = this.addTackPiece(
        bagRoot,
        new THREE.BoxGeometry(0.016, 0.030, 0.038),
        this.brassMat,
        0.003
      );
      bkl.position.set(side * 0.076, -0.050, 0);
    }

    this.lanternGroup.position.set(-0.278, 0.11, -0.275);
    this.bodyGroup.add(this.lanternGroup);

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

    // ── F. GULUNGAN SELIMUT KULIT DI BELAKANG PELANA (BEDROLL) ──
    this.bedrollGroup.position.set(0, 0.272, -0.245);
    const rollCyl = this.addTackPiece(
      this.bedrollGroup,
      new THREE.CylinderGeometry(0.062, 0.062, 0.34, 20),
      this.leatherWarmMat,
      0.007
    );
    rollCyl.rotation.z = Math.PI / 2;

    for (const side of [-1, 1]) {
      const spiral = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.007, 8, 18),
        this.leatherDarkMat
      );
      spiral.position.set(side * 0.171, 0, 0);
      spiral.rotation.y = Math.PI / 2;
      this.bedrollGroup.add(spiral);

      const tie = this.addTackPiece(
        this.bedrollGroup,
        new THREE.CylinderGeometry(0.067, 0.067, 0.028, 18),
        this.leatherStrapMat,
        0.004
      );
      tie.position.set(side * 0.098, 0, 0);
      tie.rotation.z = Math.PI / 2;

      const tieBuckle = this.addTackPiece(
        this.bedrollGroup,
        new THREE.BoxGeometry(0.034, 0.022, 0.020),
        this.brassMat,
        0.003
      );
      tieBuckle.position.set(side * 0.098, 0.028, 0.062);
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

      this.setSegment(this.legCoatUpper[i], localTop, midPt, 0.064, 0.072, 0.02);
      this.setSegment(this.legCoatUpperOut[i], localTop, midPt, 0.064, 0.072, 0.024);
      this.setSegment(this.legCoatLower[i], midPt, fetPt, 0.046, 0.050, 0.02);
      this.setSegment(this.legCoatLowerOut[i], midPt, fetPt, 0.046, 0.050, 0.024);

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

  private updateDynamicReins() {
    const showReins = this.curTack.bridle;
    this.reinLeftMesh.visible = showReins;
    this.reinRightMesh.visible = showReins;
    if (!showReins) return;

    this.group.updateMatrixWorld(true);
    this.reinInvRoot.copy(this.group.matrixWorld).invert();

    const getLocal = (obj: THREE.Object3D, out: THREE.Vector3) => {
      obj.getWorldPosition(out);
      return out.applyMatrix4(this.reinInvRoot);
    };

    const endPt = this.curTack.saddle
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
      const span = this.reinCurvePts[0].distanceTo(endPt);
      this.reinCurvePts[1].y -= Math.min(0.11, 0.03 + span * 0.08);
      this.reinCurvePts[1].x = side * Math.max(Math.abs(this.reinCurvePts[1].x), 0.145 * HORSE_DIM.bodyScaleX);
      this.reinCurvePts[2].copy(endPt).x += side * 0.022;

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
   * + menyelesaikan Exact 2-Bone Equine IK untuk keempat kuku di koordinat dunia (`0.0 mm` foot-sliding!).
   */
  applyLocomotionWorldIK(params: {
    x: number;
    z: number;
    groundY: number;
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
    hoovesWorld: ReadonlyArray<{
      x: number;
      y: number;
      z: number;
      pitchRad: number;
    }>;
  }) {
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
    this.neckGroup.rotation.set(params.neckPitchDeg * DEG, (params.neckYawDeg + neckArcYaw) * DEG, 0, 'YXZ');
    const desiredWorldHeadDownDeg = 44 - params.headPitchDeg + Math.max(0, params.neckPitchDeg - 50) * 0.42;
    const localHeadRotX = (desiredWorldHeadDownDeg - params.neckPitchDeg) * DEG;
    this.headGroup.rotation.set(localHeadRotX, params.headYawDeg * DEG, params.headRollDeg * DEG, 'YXZ');

    const earPitch = (6 + params.earPerkDeg) * DEG;
    this.earLeftGroup.rotation.set(earPitch, 0.14, -0.18);
    this.earRightGroup.rotation.set(earPitch, -0.14, 0.18);
    const blinkScaleY = Math.max(0.12, 1 - params.blink * 0.88);
    this.eyeLeft.scale.set(0.68, blinkScaleY, 0.95);
    this.eyeRight.scale.set(0.68, blinkScaleY, 0.95);

    const tailArcYaw = (kSpine * HORSE_DIM.tailBaseZ) / DEG;
    this.tailGroup.rotation.set(params.tailLiftDeg * DEG, (params.tailSwishDeg + tailArcYaw) * DEG, 0, 'YXZ');
    this.stirrupLeftGroup.rotation.x = -params.stirrupSwingRad;
    this.stirrupRightGroup.rotation.x = -params.stirrupSwingRad;

    this.group.updateMatrixWorld(true);
    const invGroup = this.reinInvRoot.copy(this.group.matrixWorld).invert();

    // Selesaikan 2-Bone Analytical IK di ruang lokal `this.group` (skala 1:1 meter, menghadap +Z lokal):
    //   • Tungkai depan (i=0,1): Carpus (lutut depan) menekuk dengan pole ke DEPAN (+Z)!
    //   • Tungkai belakang (i=2,3): Hock menekuk dengan pole ke BELAKANG (-Z)!
    for (let i = 0; i < 4; i++) {
      const isFront = i < 2;
      const side = i % 2 === 0 ? 1 : -1;

      const hw = params.hoovesWorld[i];
      const hoofLocal = new THREE.Vector3(hw.x, hw.y, hw.z).applyMatrix4(invGroup);

      const baseUpperLen = isFront ? HORSE_DIM.frontUpperLen : HORSE_DIM.hindUpperLen;
      const baseLowerLen = isFront ? HORSE_DIM.frontLowerLen : HORSE_DIM.hindLowerLen;
      const hoofH = isFront ? HORSE_DIM.frontHoofH : HORSE_DIM.hindHoofH;

      const hp = hw.pitchRad;
      const fetLocal = new THREE.Vector3(
        hoofLocal.x,
        hoofLocal.y + hoofH * Math.cos(hp),
        hoofLocal.z - hoofH * Math.sin(hp)
      );

      // Pergeseran Anatomis Tulang Belikat (Scapular Glide) & Panggul (Pelvic Reach) di dalam kontur badan:
      // Memungkinkan jangkauan langkah penuh (±46 cm) tanpa sendi pangkal keluar dari siluet dada/bokong & tanpa menyeret kuku di tanah!
      const baseSockZ = isFront ? HORSE_DIM.frontShoulderZ : HORSE_DIM.hindHipZ;
      const dzStride = fetLocal.z - baseSockZ;
      const glideZ = isFront
        ? THREE.MathUtils.clamp(dzStride * 0.28, -0.125, 0.105)
        : THREE.MathUtils.clamp(dzStride * 0.28, -0.105, 0.125);
      const taperInwardX = isFront
        ? Math.max(0, glideZ) * 0.22
        : Math.max(0, -glideZ) * 0.24;

      const sockUnbentX = side * ((isFront ? HORSE_DIM.frontShoulderX : HORSE_DIM.hindHipX) - taperInwardX);
      const sockUnbentZ = baseSockZ + glideZ;
      const sockArc = { x: sockUnbentX, z: sockUnbentZ, yaw: 0 };
      this.evalSpineArc(
        sockUnbentX / HORSE_DIM.bodyScaleX,
        sockUnbentZ / HORSE_DIM.bodyScaleZ,
        spineBendRad,
        sockArc
      );

      const localTop = new THREE.Vector3(
        sockArc.x * HORSE_DIM.bodyScaleX,
        (isFront ? HORSE_DIM.frontShoulderY : HORSE_DIM.hindHipY) - HORSE_DIM.barrelCenterY + 0.012,
        sockArc.z * HORSE_DIM.bodyScaleZ
      )
        .applyQuaternion(this.bodyGroup.quaternion)
        .add(this.bodyGroup.position);

      // Ekstensi skapula-humerus / femur proporsional halus agar seluruh sapuan panjang Walk/Trot/Canter/Gallop 100% dalam jangkauan IK (`0.0mm` selip tanah!):
      const dxFromTop = fetLocal.x - localTop.x;
      const dzFromTop = fetLocal.z - localTop.z;
      const planarSpan = Math.hypot(dzFromTop, dxFromTop * 1.1);
      const strideOpen = THREE.MathUtils.smoothstep(planarSpan, 0.10, 0.52);
      const upperLen = baseUpperLen * (1 + strideOpen * 0.24);
      const lowerLen = baseLowerLen * (1 + strideOpen * 0.11);

      // Redaman Skapula Kuda Halus:
      if (isFront) {
        const stanceBlend = 1 - THREE.MathUtils.smoothstep(hoofLocal.y, 0.015, 0.15);
        if (stanceBlend > 0.01) {
          const curSpan = fetLocal.distanceTo(localTop);
          const poisedLen = (upperLen + lowerLen) * 0.988;
          if (curSpan < poisedLen) {
            localTop.y += Math.min(0.032, (poisedLen - curSpan) * stanceBlend * 0.65);
          }
        }
      }

      // Vektor dari sendi pangkal ke fetlock
      const toFet = fetLocal.clone().sub(localTop);
      let rawDist = toFet.length();
      const maxReach = (upperLen + lowerLen) * 0.998;
      const minReach = Math.abs(upperLen - lowerLen) + 0.04;

      // Bila kuku sedang menapak tanah (`hoofLocal.y < 0.035`), JANGAN PERNAH menarik/menggeser kuku dari titik tanahnya —
      // serap sisa regangan melalui pergeseran skapula/pinggul internal agar tapak 100% terkunci rata di tanah (`0.0mm` footslide)!
      if (rawDist > maxReach && rawDist > 1e-5 && hoofLocal.y < 0.035) {
        const pull = Math.min(0.135, rawDist - maxReach);
        localTop.addScaledVector(toFet, pull / rawDist);
        toFet.copy(fetLocal).sub(localTop);
        rawDist = toFet.length();
      }

      const dClamped = THREE.MathUtils.clamp(rawDist, minReach, maxReach);
      if (rawDist > maxReach && rawDist > 1e-5) {
        toFet.multiplyScalar(maxReach / rawDist);
        fetLocal.copy(localTop).add(toFet);
        hoofLocal.set(
          fetLocal.x,
          fetLocal.y - hoofH * Math.cos(hp),
          fetLocal.z + hoofH * Math.sin(hp)
        );
      }

      const dir = rawDist > 1e-5 ? toFet.clone().normalize() : new THREE.Vector3(0, -1, 0);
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
      if (bendAxis.lengthSq() < 1e-6) bendAxis.set(0, 0, isFront ? 1 : -1);
      bendAxis.normalize();

      const midLocal = localTop
        .clone()
        .addScaledVector(dir, upperLen * cosAlpha)
        .addScaledVector(bendAxis, upperLen * sinAlpha);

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

      this.setSegment(this.legCoatUpper[i], localTop, midLocal, 0.064, 0.072, 0.02);
      this.setSegment(this.legCoatUpperOut[i], localTop, midLocal, 0.064, 0.072, 0.024);
      this.setSegment(this.legCoatLower[i], midLocal, fetLocal, 0.046, 0.050, 0.02);
      this.setSegment(this.legCoatLowerOut[i], midLocal, fetLocal, 0.046, 0.050, 0.024);

      const hf = this.hooves[i];
      hf.position.copy(hoofLocal);
      hf.rotation.set(-hp, 0, 0, 'YXZ');
    }

    const airLift = Math.max(0, localBarrelY - HORSE_DIM.barrelCenterY);
    const airShrink = Math.max(0.42, 1 - airLift * 0.75);
    this.contactShadow.position.set(0, 0.006, -0.01);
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

      if (params.useAnatomicalIK) {
        // Mode IK 2-Tulang Anatomis Eksak untuk `ragdoll_revive` (0.0mm selip kuku, 0% lutut terbalik, 0% masuk tanah!)
        hoofLocal = params.hoovesWorld[i].clone().applyMatrix4(invGroup);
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
        const midRaw = params.midsWorld[i].clone().applyMatrix4(invGroup);
        const hoofRaw = params.hoovesWorld[i].clone().applyMatrix4(invGroup);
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

      this.setSegment(this.legCoatUpper[i], localTop, midLocal, 0.064, 0.072, 0.02);
      this.setSegment(this.legCoatUpperOut[i], localTop, midLocal, 0.064, 0.072, 0.024);
      this.setSegment(this.legCoatLower[i], midLocal, fetLocal, 0.046, 0.050, 0.02);
      this.setSegment(this.legCoatLowerOut[i], midLocal, fetLocal, 0.046, 0.050, 0.024);

      this.hooves[i].position.copy(hoofLocal);
      this.hooves[i].rotation.set(0, params.useAnatomicalIK ? bodyHeading : 0, 0, 'YXZ');
    }

    this.contactShadow.position.set(0, 0.008, 0);
    this.contactShadow.scale.set(params.useAnatomicalIK ? 0.56 : 0.75, 1, 0.90);
    this.shadowMat.opacity = 0.26;
    this.updateDynamicReins();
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

    if (p.z > -0.50 - rzPad && p.z < 0.49 + rzPad) {
      const endTaper =
        THREE.MathUtils.smoothstep(p.z, -0.54, -0.34) *
        (1 - THREE.MathUtils.smoothstep(p.z, 0.34, 0.52));
      const effTaper = 0.42 + 0.58 * endTaper;
      const saddleZone =
        THREE.MathUtils.smoothstep(p.z, -0.32, -0.18) *
        (1 - THREE.MathUtils.smoothstep(p.z, 0.12, 0.26));
      const bagZone =
        THREE.MathUtils.smoothstep(p.z, -0.35, -0.24) *
        (1 - THREE.MathUtils.smoothstep(p.z, -0.14, -0.06));
      // Lebar mencakup barrel + kain pelana + tas pelana (saddlebag) agar lutut & betis tidak pernah menembus sisi kuda!
      const sideR = (THREE.MathUtils.lerp(0.228, 0.252, saddleZone) + bagZone * 0.032) * effTaper + rxPad;
      const croupZone =
        THREE.MathUtils.smoothstep(p.z, -0.44, -0.32) *
        (1 - THREE.MathUtils.smoothstep(p.z, -0.16, -0.06));
      const topR = (THREE.MathUtils.lerp(0.248, 0.272, saddleZone) + croupZone * 0.028) * effTaper + ryPad;
      const botR = 0.244 * effTaper + ryPad;
      const cy = 0.044;
      const dy = p.y - cy;
      const ry = dy >= 0 ? topR : botR;

      const nx = p.x / sideR;
      const ny = dy / ry;
      const r2 = nx * nx + ny * ny;
      if (r2 < 1.0) {
        if (r2 < 1e-5) {
          p.x = preferSide * sideR * 0.7071;
          p.y = cy + topR * 0.7071;
        } else {
          const invR = 1 / Math.sqrt(r2);
          p.x = nx * invR * sideR;
          p.y = cy + ny * invR * ry;
        }
        worldPt.copy(p).applyMatrix4(this.bodyGroup.matrixWorld);
        pushed = true;
      }
    }

    // Tolak juga terhadap silinder berotot leher + surai kuda (mane menjuntai ke -Z lokal leher)
    this.invNeckTmp.copy(this.neckGroup.matrixWorld).invert();
    p.copy(worldPt).applyMatrix4(this.invNeckTmp);
    if (p.y > -0.08 && p.y < HORSE_DIM.neckLen * 1.18) {
      const rxN = 0.150 + rxPad;
      const rzN = 0.205 + rzPad;
      const czN = -0.035;
      const nx = p.x / rxN;
      const nz = (p.z - czN) / rzN;
      const r2 = nx * nx + nz * nz;
      if (r2 < 1.0) {
        if (r2 < 1e-5) {
          p.z = czN - rzN;
        } else {
          const invR = 1 / Math.sqrt(r2);
          p.x = nx * invR * rxN;
          p.z = czN + nz * invR * rzN;
        }
        worldPt.copy(p).applyMatrix4(this.neckGroup.matrixWorld);
        pushed = true;
      }
    }
    return pushed;
  }

  getRiderWorldAnchors(out: {
    seat: THREE.Vector3;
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
    out.pommel.set(0, 0.365, 0.145).applyMatrix4(this.bodyGroup.matrixWorld);
    out.cantle.set(0, 0.335, -0.165).applyMatrix4(this.bodyGroup.matrixWorld);
    out.croupTop.set(0, 0.310, -0.340).applyMatrix4(this.bodyGroup.matrixWorld);
    out.reinsGrip.set(0, 0.395, 0.155).applyMatrix4(this.bodyGroup.matrixWorld);
    out.neckMid.set(0, HORSE_DIM.neckLen * 0.52, 0.02).applyMatrix4(this.neckGroup.matrixWorld);

    // Titik pijakan telapak sepatu bot di sanggurdi kiri (+X) & kanan (-X)
    out.stirrupL.set(0.012, -0.245, 0.01).applyMatrix4(this.stirrupLeftGroup.matrixWorld);
    out.stirrupR.set(-0.012, -0.245, 0.01).applyMatrix4(this.stirrupRightGroup.matrixWorld);
  }

  /* ─────────────────── 8. API KONFIGURASI LIVE INSPECTOR ─────────────────── */

  setPresetPose(preset: HorsePresetPoseId) {
    this.setPose(makeHorsePresetPose(preset));
  }

  getPose(): HorsePoseParams {
    return structuredClone(this.curPose);
  }

  setLegStyle(style: HorseLegStyle) {
    this.curLegStyle = style;
    for (let i = 0; i < 4; i++) {
      const showStickUpper = style === 'stickman';
      const showStickLower = style === 'stickman' || style === 'hybrid';
      const showCoatUpper = style === 'hybrid' || style === 'coated';
      const showCoatLower = style === 'coated';

      this.legUpperRod[i].visible = showStickUpper;
      this.jointTop[i].visible = showStickUpper;

      this.legLowerRod[i].visible = showStickLower;
      this.jointMid[i].visible = showStickLower;
      this.jointFetlock[i].visible = showStickLower;

      this.legCoatUpper[i].visible = showCoatUpper;
      this.legCoatUpperOut[i].visible = showCoatUpper;
      this.legCoatLower[i].visible = showCoatLower;
      this.legCoatLowerOut[i].visible = showCoatLower;
    }
  }

  getLegStyle(): HorseLegStyle {
    return this.curLegStyle;
  }

  setTack(patch: Partial<HorseTackConfig>) {
    this.curTack = { ...this.curTack, ...patch };
    this.saddleGroup.visible = this.curTack.saddle;
    this.blanketGroup.visible = this.curTack.blanket;
    this.bridleGroup.visible = this.curTack.bridle;
    this.breastcollarGroup.visible = this.curTack.breastcollar;
    this.saddlebagGroup.visible = this.curTack.saddlebag;
    this.lanternGroup.visible = this.curTack.lantern;
    this.bedrollGroup.visible = this.curTack.bedroll;
    this.updateDynamicReins();
  }

  getTack(): HorseTackConfig {
    return { ...this.curTack };
  }

  setCoat(coatId: HorseCoatId) {
    if (this.curCoat === coatId) return;
    this.curCoat = coatId;
    const pal = HORSE_COATS[coatId];
    this.coatUpperLegMat.color.setHex(pal.coatMain);
    this.coatLowerLegMat.color.setHex(pal.mane);

    for (const item of this.coatDynamicMeshes) {
      const nextGeo = item.build(pal);
      item.mesh.geometry.dispose();
      item.mesh.geometry = nextGeo;
      const outChild = item.mesh.children.find((c) => c.name === 'InkOutline') as THREE.Mesh | undefined;
      if (outChild) {
        outChild.geometry.dispose();
        outChild.geometry = buildSmoothOutlineGeometry(nextGeo, 0.011);
      }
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
    this.blanketTex.dispose();
    this.coatVertMat.dispose();
    this.coatUpperLegMat.dispose();
    this.coatLowerLegMat.dispose();
    this.maneVertMat.dispose();
    this.hoofMat.dispose();
    this.leatherDarkMat.dispose();
    this.leatherWarmMat.dispose();
    this.leatherStrapMat.dispose();
    this.brassMat.dispose();
    this.blanketMat.dispose();
    this.lanternGlassMat.dispose();
    this.outlineMat.dispose();
    this.stickInkMat.dispose();
    this.eyeMat.dispose();
    this.shadowMat.dispose();
  }
}
