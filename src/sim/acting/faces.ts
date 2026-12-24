/**
 * Ekspresi kartun: satu rasa punya banyak wajah, dan pindahnya dua sampai empat frame. Gaya gambarnya wajah Rigmo yang sama
 * (`FaceView`), hanya angkanya yang berubah. Nama = `rasa.nomor`, misalnya `licik.3`.
 *
 * Aturan mata: kelopak atas selalu tergambar. Rasa dibedakan lewat tinggi dan miring kelopak, kelopak bawah, alis, arah
 * lirik, dan mulut. Mata melotot hanya di keluarga `syok`, untuk kejadian yang benar-benar mengagetkan, dan cuma sebentar.
 */
import type { FaceParams, FaceExtra } from '../face';

export type FaceKey = keyof FaceParams | keyof FaceExtra;
export type FacePose = Partial<Record<Exclude<FaceKey, 'lookX' | 'lookY' | 'pitch' | 'roll' | 'phase'>, number>>;

/** Wajah tenang. Semua ekspresi menyebut bedanya dari sini. */
export const CALM: Record<FaceKey, number> = {
  eyeOpen: 1, eyeRing: 0, eyeSize: 1, pupil: 1, happy: 0, lidL: 0.62, lidR: 0.62, lookX: 0, lookY: 0, pitch: 0, roll: 0,
  browYL: 0.05, browYR: 0.05, browTiltL: 0, browTiltR: 0, browCurve: 0.35,
  mouthW: 0.28, mouthOpen: 0.03, mouthCurve: 0.12, mouthSkew: 0, mouthRound: 0, teeth: 0, tongue: 0,
  grit: 0, wave: 0, lick: 0, lickX: 0, drool: 0, tear: 0, sweat: 0, blush: 0, dizzy: 0, spark: 0, puff: 0, under: 0, slant: 0, phase: 0,
};

/** alis: tinggi, miring (− galak, + memelas), lengkung */
const brows = (y: number, tilt = 0, curve = 0.35): FacePose => ({ browYL: y, browYR: y, browTiltL: tilt, browTiltR: tilt, browCurve: curve });
/** kelopak: atas kiri dan kanan, bawah, miring */
const lids = (l: number, r = l, under = 0, slant = 0): FacePose => ({ lidL: l, lidR: r, under, slant });
/** mata terpejam: satu garis */
const shut = (y = 0.04): FacePose => ({ eyeOpen: y, lidL: 0, lidR: 0 });
const mouth = (w: number, open: number, curve: number, o: FacePose = {}): FacePose => ({ mouthW: w, mouthOpen: open, mouthCurve: curve, ...o });
/** Hanya untuk `syok`. */
const wide = (size: number, pupil: number): FacePose => ({ lidL: 0, lidR: 0, eyeRing: 1, eyeSize: size, pupil });

export const FACES: Record<string, FacePose> = {
  tenang: {},
  // ── bosan ──
  'bosan.1': { ...lids(0.86, 0.86, 0.1, 0.15), ...brows(-0.1, 0.1, 0.1), ...mouth(0.34, 0, -0.35) },
  'bosan.2': { ...lids(0.95, 0.7, 0.15), browYL: -0.2, browYR: 0.4, browCurve: 0.2, ...mouth(0.3, 0, -0.25, { mouthSkew: 0.55 }) },
  'bosan.3': { ...lids(0.98, 0.98, 0.2, 0.3), ...brows(0.12, 0.35, 0.2), ...mouth(0.2, 0.16, -0.2, { mouthRound: 0.6 }) },
  'bosan.4': { ...lids(0.8, 0.9, 0, 0.35), ...brows(0.3, 0.3), ...mouth(0.42, 0, -0.55, { mouthSkew: -0.3 }) },
  // ── ngiler ──
  'ngiler.1': { ...lids(0.42, 0.42, 0.2, 0.1), eyeSize: 1.06, ...brows(0.7, 0.35, 0.8), ...mouth(0.6, 0.4, 0.75, { tongue: 1, drool: 0.6, spark: 0.6 }) },
  'ngiler.2': { ...lids(0.66, 0.66, 0.45), ...brows(0.55, 0.25, 0.8), ...mouth(0.55, 0.16, 0.95, { lick: 1, blush: 0.6 }) },
  'ngiler.3': { ...lids(0.34, 0.34, 0.3, 0.2), eyeSize: 1.1, ...brows(0.95, 0.55, 0.9), ...mouth(0.78, 0.66, 0.9, { tongue: 1, teeth: 0.6, drool: 1, spark: 0.8, blush: 0.5 }) },
  // ── silau, menyelidik ──
  'silau.1': { eyeOpen: 0.5, ...lids(0.8, 0.8, 0.6, -0.2), ...brows(-0.6, -0.45, 0), ...mouth(0.36, 0.1, -0.35, { mouthSkew: 0.5, teeth: 0.8 }) },
  'silau.2': { eyeOpen: 0.32, ...lids(0.9, 0.3, 0.7), browYL: -0.7, browYR: 0.2, browTiltL: -0.6, ...mouth(0.32, 0.08, -0.3, { mouthSkew: 0.8, teeth: 0.7 }) },
  'selidik.1': { ...lids(0.92, 0.5, 0.35, -0.15), browYL: -0.5, browYR: 0.75, browTiltL: -0.35, ...mouth(0.24, 0, -0.1, { mouthSkew: -0.7 }) },
  'selidik.2': { ...lids(0.48, 0.92, 0.3, -0.1), browYL: 0.8, browYR: -0.5, browTiltR: -0.35, ...mouth(0.2, 0.08, 0, { mouthRound: 0.7, mouthSkew: 0.5 }) },
  'selidik.3': { ...lids(0.85, 0.85, 0.7, -0.3), ...brows(-0.35, -0.4, 0.1), ...mouth(0.18, 0, -0.15, { mouthSkew: 0.9 }) },
  // ── sadar, terkejut kecil (kelopak tetap ada) ──
  'sadar.1': { ...lids(0.3), eyeSize: 1.06, ...brows(0.85, 0.15, 0.7), ...mouth(0.16, 0.18, 0, { mouthRound: 0.95 }) },
  'sadar.2': { ...lids(0.28, 0.4), eyeSize: 1.08, browYL: 1.05, browYR: 0.5, browTiltR: 0.3, browCurve: 0.7, ...mouth(0.3, 0.34, 0.05, { mouthRound: 0.8, tongue: 0.5 }) },
  'sadar.3': { ...lids(0.34, 0.34, 0, 0.25), ...brows(0.8, 0.6, 0.5), ...mouth(0.2, 0, -0.5) },
  // ── kagum ──
  'kagum.1': { ...lids(0.36, 0.36, 0.1), eyeSize: 1.08, ...brows(0.85, 0.3, 0.9), ...mouth(0.32, 0.34, 0.5, { mouthRound: 0.5, tongue: 0.5, spark: 0.75 }) },
  'kagum.2': { ...lids(0.3, 0.3, 0.25), eyeSize: 1.14, ...brows(1.05, 0.4, 1), ...mouth(0.6, 0.55, 0.95, { tongue: 1, teeth: 0.8, spark: 1, blush: 0.5 }) },
  'kagum.3': { ...lids(0.45, 0.45, 0.4, 0.3), eyeSize: 1.1, ...brows(0.75, 0.8, 0.8), ...mouth(0.5, 0.1, 0.9, { wave: 0.8, tear: 0.5, spark: 1 }) },
  // ── licik ──
  'licik.1': { ...lids(0.82, 0.94, 0.45, -0.25), browYL: 0.55, browYR: -0.3, browTiltL: -0.35, browTiltR: -0.4, ...mouth(0.46, 0.1, 0.85, { mouthSkew: -0.95 }) },
  'licik.2': { ...lids(0.94, 0.76, 0.5, -0.3), browYL: -0.35, browYR: 0.65, browTiltL: -0.45, browTiltR: -0.3, ...mouth(0.6, 0.26, 0.9, { mouthSkew: 0.7, teeth: 1 }) },
  'licik.3': { ...lids(0.78, 0.78, 0.6, -0.5), ...brows(-0.05, -0.85, 0.5), ...mouth(1.0, 0.42, 1.0, { teeth: 1 }) },
  'licik.4': { ...lids(0.9, 0.9, 0.55, -0.35), ...brows(0.15, -0.75, 0.4), ...mouth(0.34, 0, 1.15, { mouthSkew: -0.4 }) },
  'licik.5': { ...lids(0.88, 0.7, 0.7, -0.4), browYL: 0.3, browYR: 0.75, browTiltL: -0.7, browTiltR: -0.5, ...mouth(0.8, 0.2, 1.1, { teeth: 1, mouthSkew: -0.5 }) },
  // ── senang ──
  'senang.1': { happy: 1, ...lids(0), ...brows(0.5, 0.1, 0.8), ...mouth(0.9, 0.6, 1, { teeth: 1, tongue: 0.6 }) },
  'senang.2': { ...lids(0.45, 0.45, 0.55), ...brows(0.85, 0.1, 0.9), ...mouth(1.0, 0.8, 1, { teeth: 1, tongue: 1, spark: 0.7 }) },
  'senang.3': { happy: 1, ...lids(0), ...brows(0.95, 0.2, 1), ...mouth(1.1, 1.1, 1, { teeth: 0.9, tongue: 1 }) },
  'senang.4': { happy: 1, ...lids(0), ...brows(0.6, 0.85, 0.8), ...mouth(0.8, 0.45, 0.9, { teeth: 0.6, tongue: 0.8, tear: 1 }) },
  'senang.5': { ...lids(0.6, 0.6, 0.35), ...brows(0.55, 0.05, 0.75), ...mouth(0.62, 0.12, 1.05, { spark: 0.5 }) },
  // ── ngeden ──
  'ngeden.1': { ...shut(), ...brows(-0.75, -0.8, 0), ...mouth(0.8, 0.4, -0.2, { grit: 1, sweat: 0.5 }) },
  'ngeden.2': { eyeOpen: 0.8, ...lids(0.95, 0.55, 0.8, -0.3), browYL: -0.8, browYR: -0.2, browTiltL: -0.9, browTiltR: -0.7, browCurve: 0, ...mouth(0.95, 0.5, 0.05, { grit: 1, mouthSkew: 0.4, sweat: 1 }) },
  'ngeden.3': { ...shut(0.05), ...brows(-0.4, -0.55, 0.1), ...mouth(0.42, 0.2, 0.4, { lick: 1, mouthSkew: -0.7, sweat: 0.6 }) },
  'ngeden.4': { ...lids(0.6, 0.6, 0.6, -0.5), ...brows(-0.3, -0.8, 0.2), ...mouth(0.16, 0, -0.4, { puff: 1, sweat: 0.8, blush: 1 }) },
  'ngeden.5': { ...shut(), ...brows(-0.55, 0.5, 0.1), ...mouth(0.14, 0, -0.2, { puff: 1.1, blush: 1, sweat: 1 }) },
  // ── sakit ──
  'sakit.1': { ...shut(0.03), ...brows(-0.35, 0.85, 0.2), ...mouth(0.85, 0.95, -0.7, { teeth: 0.9, tear: 0.8 }) },
  'sakit.2': { eyeOpen: 0.7, ...lids(0.7, 0.95, 0.8, 0.4), ...brows(0.1, 0.95, 0.3), ...mouth(0.9, 0.5, -0.5, { grit: 1, tear: 0.4 }) },
  'sakit.3': { ...lids(0.95, 0.75, 0.3, 0.4), browYL: 0.7, browYR: -0.1, browTiltL: 0.6, browTiltR: -0.2, ...mouth(0.5, 0.24, -0.1, { lick: 0.9, mouthSkew: 0.5, sweat: 0.6 }) },
  'sakit.4': { ...lids(0.7, 0.7, 0.55, 0.6), ...brows(0.25, 1, 0.4), ...mouth(0.5, 0.05, -0.9, { wave: 1, tear: 1 }) },
  'sakit.5': { ...shut(0.05), browYL: -0.6, browYR: -0.1, browTiltL: -0.4, browTiltR: 0.7, browCurve: 0.1, ...mouth(0.62, 0.36, -0.45, { grit: 1, mouthSkew: 0.7 }) },
  // ── marah ──
  'marah.1': { ...lids(0.68, 0.68, 0.3, -0.75), ...brows(-0.75, -1.05, 0.05), ...mouth(0.42, 0, -0.75) },
  'marah.2': { ...lids(0.6, 0.6, 0.45, -0.85), ...brows(-0.8, -1.15, 0.1), ...mouth(0.85, 0.42, -0.4, { grit: 1 }) },
  'marah.3': { ...lids(0.48, 0.48, 0.35, -0.9), eyeSize: 1.06, ...brows(-0.45, -1.2, 0.2), ...mouth(0.8, 0.85, -0.8, { teeth: 1 }) },
  'marah.4': { ...lids(0.5, 0.92, 0.5, -0.7), browYL: -0.6, browYR: -0.95, browTiltL: -1, browTiltR: -1.15, browCurve: 0, ...mouth(0.55, 0.2, -0.6, { grit: 0.9, mouthSkew: -0.8 }) },
  'kesal.1': { ...lids(0.88, 0.88, 0.25, -0.3), ...brows(-0.35, -0.5, 0), ...mouth(0.3, 0, -0.7, { mouthSkew: 0.6 }) },
  'kesal.2': { ...shut(0.05), ...brows(-0.2, -0.3, 0.1), ...mouth(0.18, 0.14, -0.3, { mouthRound: 0.8, puff: 0.4 }) },
  'kesal.3': { ...lids(0.95, 0.8, 0.4, -0.2), browYL: -0.5, browYR: 0.1, browTiltL: -0.6, browTiltR: -0.3, ...mouth(0.4, 0.14, -0.5, { mouthSkew: -0.8, teeth: 0.9 }) },
  // ── takut ──
  'takut.1': { ...lids(0.36, 0.36, 0.15, 0.5), ...brows(0.75, 1.05, 0.4), ...mouth(0.6, 0.06, -0.5, { wave: 1, sweat: 0.6 }) },
  'takut.2': { ...lids(0.3, 0.42, 0.3, 0.55), eyeSize: 1.04, ...brows(0.95, 1.15, 0.5), ...mouth(0.85, 0.4, -0.3, { grit: 1, sweat: 1 }) },
  'takut.3': { ...lids(0.45, 0.32, 0, 0.45), browYL: 0.9, browYR: 0.6, browTiltL: 0.9, browTiltR: 1.1, ...mouth(0.13, 0, -0.4, { sweat: 1 }) },
  'takut.4': { ...lids(0.7, 0.7, 0.6, 0.7), ...brows(0.6, 1.15, 0.4), ...mouth(0.55, 0.3, -0.6, { grit: 1, sweat: 1, tear: 0.3 }) },
  // ── senyum kaku ──
  'kaku.1': { ...lids(0.4, 0.55, 0.5, 0.35), ...brows(0.6, 0.75, 0.4), ...mouth(0.95, 0.34, 0.75, { grit: 1, sweat: 0.7 }) },
  'kaku.2': { happy: 0.85, ...lids(0), ...brows(0.45, 0.9, 0.5), ...mouth(0.8, 0.28, 0.6, { grit: 1, sweat: 1 }) },
  // ── bingung ──
  'bingung.1': { ...lids(0.4, 0.8), browYL: 0.95, browYR: -0.35, browTiltL: 0.2, browTiltR: -0.35, ...mouth(0.2, 0, -0.25, { mouthSkew: 0.8 }) },
  'bingung.2': { ...lids(0.75, 0.42, 0, 0.2), browYL: 0.1, browYR: 0.95, ...mouth(0.18, 0.12, -0.1, { mouthRound: 0.8 }) },
  'bingung.3': { ...lids(0.55, 0.55, 0.2, 0.3), ...brows(0.6, 0.55, 0.5), ...mouth(0.34, 0, -0.2, { wave: 0.5, mouthSkew: -0.4 }) },
  // ── lega ──
  'lega.1': { ...shut(0.03), ...brows(0.35, 0.5, 0.6), ...mouth(0.2, 0.26, 0, { mouthRound: 1 }) },
  'lega.2': { happy: 1, ...lids(0), ...brows(0.3, 0.45, 0.6), ...mouth(0.5, 0.06, 0.85) },
  // ── manis dibuat-buat, polos ──
  'manis.1': { ...lids(0.42, 0.42, 0.45, 0.2), eyeSize: 1.08, ...brows(0.8, 0.6, 0.9), ...mouth(0.5, 0.05, 1.1, { blush: 1, spark: 0.8 }) },
  'manis.2': { happy: 1, ...lids(0), ...brows(0.75, 0.4, 0.9), ...mouth(0.7, 0.2, 1.1, { teeth: 1, blush: 1 }) },
  'polos.1': { ...lids(0.4), ...brows(0.7, 0.35, 0.85), ...mouth(0.24, 0.02, 0.6, { spark: 0.5 }) },
  'polos.2': { ...lids(0.5, 0.5, 0.2), ...brows(0.6, 0.25, 0.85), ...mouth(0.3, 0.05, 0.8) },
  // ── sedih, malu, jijik, sayang ──
  'sedih.1': { ...lids(0.62, 0.62, 0, 0.6), ...brows(0.3, 1, 0.3), ...mouth(0.36, 0, -0.95) },
  'sedih.2': { ...lids(0.46, 0.46, 0.35, 0.65), eyeSize: 1.06, ...brows(0.55, 1.1, 0.4), ...mouth(0.4, 0.04, -0.9, { wave: 0.9, tear: 0.6, spark: 0.7 }) },
  'malu.1': { ...lids(0.76, 0.76, 0.3, 0.3), ...brows(0.45, 0.75, 0.5), ...mouth(0.34, 0.02, 0.3, { wave: 0.7, blush: 1.2 }) },
  'jijik.1': { ...lids(0.7, 0.92, 0.6), browYL: 0.35, browYR: -0.5, browTiltL: 0.4, browTiltR: -0.6, ...mouth(0.6, 0.34, -0.7, { lick: 1, mouthSkew: 0.5 }) },
  'cinta.1': { ...lids(0.5, 0.5, 0.4, 0.3), eyeSize: 1.1, ...brows(0.85, 0.65, 0.9), ...mouth(0.42, 0.18, 0.95, { blush: 1.2, spark: 1 }) },
  // ── mengunyah, menelan, meniup, tidur ──
  'kunyah.1': { ...lids(0.58, 0.58, 0.3), ...brows(0.35, 0.1, 0.6), ...mouth(0.34, 0, 0.5, { puff: 0.9 }) },
  'kunyah.2': { happy: 0.9, ...lids(0), ...brows(0.5, 0.2, 0.7), ...mouth(0.42, 0.1, 0.6, { puff: 0.75 }) },
  'telan.1': { ...shut(0.05), ...brows(0.55, 0.4, 0.5), ...mouth(0.15, 0, -0.2) },
  'tiup.1': { ...lids(0.75), ...brows(0.3, 0.1, 0.5), ...mouth(0.12, 0.2, 0, { mouthRound: 1, puff: 0.8 }) },
  'tidur.1': { ...shut(0.02), ...brows(0.05, 0.25, 0.4), ...mouth(0.3, 0.05, -0.1) },
  'tidur.2': { ...shut(0.02), ...brows(0.2, 0.3, 0.5), ...mouth(0.4, 0.62, 0.1, { mouthRound: 0.7, tongue: 0.7 }) },
  // ── berteriak, tertawa ──
  'teriak.1': { ...shut(), ...brows(-0.1, 0.4, 0.3), ...mouth(0.95, 1.1, -0.6, { teeth: 1 }) },
  'teriak.2': { ...lids(0.4, 0.4, 0.4, 0.6), ...brows(0.9, 0.95, 0.6), ...mouth(0.72, 1.2, -0.5, { teeth: 0.8, sweat: 0.8 }) },
  'tawa.1': { happy: 1, ...lids(0), ...brows(0.7, 0.5, 0.9), ...mouth(1.0, 1.0, 1, { teeth: 1, tongue: 1, tear: 0.5 }) },
  'tawa.2': { happy: 1, ...lids(0), ...brows(0.35, 0.3, 0.8), ...mouth(0.75, 0.5, 1, { teeth: 1, tongue: 0.6 }) },
  // ── syok: satu-satunya mata melotot. Sebabnya harus terlihat di layar, dan tidak lebih dari sepuluh frame ──
  'syok.1': { ...wide(1.18, 0.4), ...brows(1.15, 0.45, 0.85), ...mouth(0.6, 1.1, 0, { mouthRound: 1, teeth: 0.7, tongue: 1 }) },
  'syok.2': { ...wide(1.14, 0.36), browYL: 1.2, browYR: 0.7, browTiltL: 0.4, browTiltR: 0.7, browCurve: 0.8, ...mouth(0.85, 0.42, -0.25, { grit: 1 }) },
};
