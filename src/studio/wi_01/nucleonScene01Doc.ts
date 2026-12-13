/**
 * nucleonScene01Doc.ts — Scene 1: "Billboard di Pinggir Jalan" (00:00–01:08 · 16:9 · Siang Hari · 100% Fisika).
 *
 * Arsitektur Sinematografi:
 *   • Frame 0–308 (`cam01`): Konfigurasi one-take drone-dive → kokpit → portrait kaca depan → crash-zoom 122mm
 *     → handoff Hero Billboard karya pengguna (dipertahankan 100% utuh).
 *   • Frame 308–1632 (`cam02–cam12`): Seluruh shot berikutnya memakai standar konfigurasi yang sama:
 *     `trackKeys` (`Follow Position` + `Track To` pada objek dunia nyata), `lensKeys` dinamis (`17–82 mm`),
 *     dan easing `cubicInOut` / `cubicOut` tanpa keyframe linear kaku.
 *   • Voice Over: Seluruh jeda antarkalimat ketat `≤ 2.0 dtk` (0.64–1.51 dtk) tanpa tumpang tindih dan tuntas sebelum 68 dtk.
 */
import { SceneBuilder, type TK, type VoiceManifest } from '../filmKit';
import {
  makeCurve,
  type ActorTargetBone,
  type CamLensKey,
  type CamTrackKey,
  type CamTransformKey,
  type RigmoCamera,
  type RigmoProject,
} from '../rigmoFormat';
import { actorVisibility } from '../../sim/filmAnimators';
import { NW_S01_T } from '../../sim/nucleonWorld';
import { ISLAND_POS } from '../../sim/nucleonCoastal';

export const NW_S01_ID = 'wi01_s01_billboard_v4';
type V3 = [number, number, number];

const EMPTY_VO: VoiceManifest = { lines: {} };

/** Jeda antarkalimat ketat ≤ 2.0 detik (0.41–1.05 dtk, natural pacing tanpa dead-air). */
const S01_LINES: Array<{ t: number; text: string }> = [
  { t: 0.4, text: 'Kamu adalah seorang triliuner. Siang ini kamu sedang mengemudi santai melewati pusat kota,' },
  { t: 6.2, text: 'lalu matamu menangkap sebuah billboard raksasa di pinggir jalan: MASA DEPAN SUDAH TIBA. LUPAKAN SPBU. LUPAKAN CHARGING STATION. SAMBUT ERA NUKLIR! NUCLEON X-1!' },
  { t: 16.3, text: 'Kamu sudah memiliki segalanya — rumah mewah bernilai ratusan miliar, jet pribadi yang selalu siap terbang, kapal pesiar, bahkan pulau sendiri.' },
  { t: 25.4, text: 'Kalau rumah miliaran saja bisa kamu beli, apa kamu akan memikirkan lagi untuk membeli hal receh seperti yang tertera di iklan ini?' },
  { t: 33.7, text: 'Sebuah mobil yang secara terang-terangan menantang dua penguasa jalan raya hari ini: mobil bensin yang harus bolak-balik ke SPBU, dan mobil listrik yang harus menunggu lama di charging station.' },
  { t: 45.2, text: 'Tanpa menunda satu detik pun, kamu menepikan mobilmu sebentar, bergegas meraih ponselmu, lalu menelepon nomor sales showroom yang tertera di billboard tadi.' },
  { t: 55.1, text: 'Saat itu juga, kamu memesan jadwal kunjungan privat untuk esok pagi — karena di pikiranmu, tidak ada alasan bagi orang sepertimu untuk ketinggalan memiliki masa depan lebih dulu daripada siapa pun di kota ini.' },
];

type PresetName = 'cubicInOut' | 'cubicOut' | 'sineInOut';

function mkTrackKey(
  id: string,
  frame: number,
  actorId: string,
  actorBone: ActorTargetBone,
  followOffset: V3,
  opts: {
    aim?: number;
    follow?: number;
    followLocal?: boolean;
    aimYawOffset?: number;
    aimPitchOffset?: number;
    preset?: PresetName;
  } = {}
): CamTrackKey {
  return {
    id,
    frame,
    aim: opts.aim ?? 1,
    follow: opts.follow ?? 1,
    actorId,
    actorBone,
    followOffset,
    followLocal: opts.followLocal ?? false,
    aimYawOffset: opts.aimYawOffset ?? 0,
    aimPitchOffset: opts.aimPitchOffset ?? 0,
    curve: makeCurve(opts.preset ?? 'cubicInOut'),
  };
}

function mkLensKey(id: string, frame: number, focal: number, preset: PresetName = 'cubicInOut', focalChPreset?: PresetName): CamLensKey {
  return {
    id,
    frame,
    focal,
    roll: 0,
    projection: 'perspective',
    curve: makeCurve(preset),
    ...(focalChPreset ? { chCurves: { focal: makeCurve(focalChPreset) } } : {}),
  };
}

function mkTransformKey(
  id: string,
  frame: number,
  eye: V3,
  target: V3,
  preset: PresetName = 'cubicInOut',
  rot?: V3
): CamTransformKey {
  return {
    id,
    frame,
    eye,
    aimMode: 'point',
    target,
    followOffset: [0, 0, 0],
    followLocal: false,
    actorId: null,
    actorBone: 'chest',
    aimYawOffset: 0,
    aimPitchOffset: 0,
    smoothness: 0,
    followTrack: true,
    ...(rot ? { rot } : {}),
    curve: makeCurve(preset),
  };
}

function pt(at: number, eye: V3, target: V3, curve: 'linear' | 'sineInOut' | 'cubicInOut' | 'cubicOut' = 'cubicInOut'): TK {
  return { mode: 'point', at, eye, target, curve, smooth: 0 };
}

/** Konfigurasi lengkap seluruh 12 kamera (0–308 persis milik user + 308–1632 trackKeys/lensKeys dinamis). */
function applyUpgradedScene01Cinematography(proj: RigmoProject) {
  const cams = proj.cinematography.cameras;
  const setCam = (idx: number, patch: Partial<RigmoCamera>) => {
    const c = cams[idx];
    if (!c) return;
    Object.assign(c, patch);
  };

  /* ── 1. CAM 01 (f0–384): ONE-TAKE KARYA PENGGUNA (f0–308 100% UTUH!) + MICRO-PUSH HIDUP f308–384 ── */
  setCam(0, {
    name: '1.1 Kokpit & Tol 122 km/jam',
    focal: 23,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('ctk_mxi9i8gm_3', 0, [5.069, 11.588, -914.667], [5.77, 9.91, -910.34], 'cubicInOut', [13.090104747551466, -89.29547607782831, 0]),
      mkTransformKey('ctk_mxi9m4hg_4', 137, [5.069, 11.588, -914.667], [5.44, 11.71, -909.99], 'cubicInOut', [-20.94717209096366, 9.202308641320162, 0]),
      mkTransformKey('ctk_mxima7zo_4', 167, [5.069, 11.588, -914.667], [3.34, 11.52, -919.04], 'cubicInOut', [1.4895502163099184, 4.535453669995156, 0]),
      mkTransformKey('ctk_mximdg7x_8', 245, [5.069, 11.588, -914.667], [5.36, 11.88, -909.98], 'cubicInOut', [-0.8284793069518518, -158.42711174120677, 0]),
      mkTransformKey('ctk_mximfhgm_b', 286, [9.318, 1.138, -658.996], [9.912, 1.69, -654.359], 'cubicInOut', [3.5580849331827937, 3.5527411459215252, 0]),
      mkTransformKey('s01_c01_hold308', 308, [9.318, 1.138, -658.996], [9.912, 1.69, -654.359], 'sineInOut', [3.5580849331827937, 3.5527411459215252, 0]),
      mkTransformKey('s01_c01_drift384', 384, [9.318, 1.138, -658.996], [9.912, 1.69, -654.359], 'sineInOut', [3.5580849331827937, 3.5527411459215252, 0]),
    ],
    lensKeys: [
      mkLensKey('clk_mxi9i8gm_1', 0, 24, 'sineInOut'),
      mkLensKey('clk_mxim5vyy_1', 121, 25, 'cubicInOut'),
      mkLensKey('clk_mxim62of_2', 137, 15, 'cubicInOut'),
      mkLensKey('clk_mximbxzo_5', 167, 55, 'cubicInOut'),
      mkLensKey('clk_mximdoqg_9', 245, 122, 'cubicInOut', 'cubicOut'),
      mkLensKey('clk_mximgg3h_c', 286, 23, 'cubicInOut'),
      mkLensKey('s01_c01_l308', 308, 23, 'sineInOut'),
      mkLensKey('s01_c01_l384', 384, 25.5, 'sineInOut'),
    ],
    trackKeys: [
      mkTrackKey('ctr_mxi9i8gm_2', 0, 'world:BillionaireGT_HERO-01', 'part:0.109@0.034,0.025,0.581', [-6.883, 25.555, -52.9], { aim: 0, follow: 1, aimYawOffset: -15.86, aimPitchOffset: 2.11 }),
      mkTrackKey('ctr_mxi9m6tm_5', 137, 'world:BillionaireGT_HERO-01', 'part:0.112@-0.283,-0.389,0.000', [0.26, -0.25, -0.49], { aim: 0, follow: 1, aimYawOffset: -15.86, aimPitchOffset: 2.11 }),
      mkTrackKey('ctr_mxim95md_3', 167, 'world:BillionaireGT_HERO-01', 'part:0.112@-0.283,-0.389,0.000', [0.94, -0.25, 2.69], { aim: 0, follow: 1, aimYawOffset: -15.86, aimPitchOffset: 2.11 }),
      mkTrackKey('ctr_mximcwhw_6', 216, 'world:BillionaireGT_HERO-01', 'part:0.112@-0.283,-0.389,0.000', [0.94, -0.25, 2.59], { aim: 0, follow: 1, aimYawOffset: -15.86, aimPitchOffset: 2.11 }),
      mkTrackKey('ctr_mximeg5l_a', 286, 'world:HeroBillboard_Nucleon_01', 'part:6@-2.332,15.077,-0.350', [-3.05, 0, -14.39], { aim: 0, follow: 1, aimYawOffset: -15.86, aimPitchOffset: 2.11 }),
      mkTrackKey('s01_c01_tr308', 308, 'world:HeroBillboard_Nucleon_01', 'part:6@-2.332,15.077,-0.350', [-3.05, 0, -14.39], { aim: 0, follow: 1, aimYawOffset: -15.86, aimPitchOffset: 2.11, preset: 'sineInOut' }),
      mkTrackKey('s01_c01_tr384', 384, 'world:HeroBillboard_Nucleon_01', 'part:6@-2.332,15.077,-0.350', [-2.55, 0.3, -12.3], { aim: 0, follow: 1, aimYawOffset: -15.86, aimPitchOffset: 2.11, preset: 'sineInOut' }),
    ],
    smoothKeys: [],
  });

  /* ── 2. CAM 02 (f384–464 · 16.00–19.33 s): MANSION CRESTWOOD — DOLLY PUSH-IN ARSITEKTURAL (PRIME 26→30mm, GAYA FERN/HOOG) ── */
  setCam(1, {
    name: '1.2A Mansion Bukit Crestwood',
    focal: 26,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s01_c02_t0', 384, [212, 51.5, -330], [260, 46.8, -349], 'cubicInOut'),
      mkTransformKey('s01_c02_t1', 464, [226, 47.2, -338], [262, 46.5, -352], 'cubicInOut'),
    ],
    lensKeys: [
      mkLensKey('s01_c02_l0', 384, 26, 'sineInOut'),
      mkLensKey('s01_c02_l1', 464, 30, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── 3. CAM 03 (f464–516 · 19.33–21.50 s): JET PRIBADI VIP — LOW TARMAC SLIDER-PUSH (PRIME 32→35mm, GAYA SUCCESSION/FERN) ── */
  setCam(2, {
    name: '1.2B Jet Pribadi VIP Bandara',
    focal: 32,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s01_c03_t0', 464, [-314, 2.7, -353], [-330, 2.5, -330], 'cubicInOut'),
      mkTransformKey('s01_c03_t1', 516, [-327, 3.6, -349], [-329, 2.5, -329], 'cubicInOut'),
    ],
    lensKeys: [
      mkLensKey('s01_c03_l0', 464, 32, 'sineInOut'),
      mkLensKey('s01_c03_l1', 516, 35, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── 4. CAM 04 (f516–608 · 21.50–25.33 s): ONE-TAKE HELIKOPTER FLY-THROUGH SUPERYACHT 70M → PULAU PRIBADI ── */
  setCam(3, {
    name: '1.2C Superyacht → Pulau Pribadi',
    focal: 28,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s01_c04_t0', 516, [-410, 14.0, -810], [-472, 5.2, -830], 'cubicInOut'),
      mkTransformKey('s01_c04_t1', 556, [-462, 19.5, -858], [-620, 5.2, -915], 'cubicInOut'),
      mkTransformKey('s01_c04_t2', 608, [-558, 22.0, -978], [ISLAND_POS.x + 12, 5.2, ISLAND_POS.z], 'cubicOut'),
    ],
    lensKeys: [
      mkLensKey('s01_c04_l0', 516, 28, 'cubicInOut'),
      mkLensKey('s01_c04_l1', 556, 24, 'cubicInOut'),
      mkLensKey('s01_c04_l2', 608, 24, 'cubicOut'),
    ],
    trackKeys: [
      mkTrackKey('s01_c04_tr0', 516, 'world:BillionaireSuperyacht_70m', 'part:@0,5.0,0', [66.0, 8.5, 20.0], { aim: 1, follow: 1, preset: 'cubicInOut' }),
      mkTrackKey('s01_c04_tr1', 556, 'world:BillionaireSuperyacht_70m', 'part:@0,5.0,0', [12.0, 14.5, -18.0], { aim: 0.35, follow: 0.75, preset: 'cubicInOut' }),
      mkTrackKey('s01_c04_tr2', 608, 'world:BillionaireSuperyacht_70m', 'part:@0,5.0,0', [0, 0, 0], { aim: 0, follow: 0, preset: 'cubicOut' }),
    ],
    smoothKeys: [],
  });

  /* ── 5. CAM 05 (f608–804 · 25.33–33.50 s): ROLLING GT 122 KM/JAM → SWEEP KAP MESIN → POTRET PENGEMUDI 76mm ── */
  setCam(4, {
    name: '1.3 Triliuner & GT 122 km/jam',
    focal: 24,
    fstop: 2.8,
    aperture: 2.8,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s01_c05_t0', 608, [6, 0.9, -180], [9, 0.8, -180], 'cubicInOut'),
      mkTransformKey('s01_c05_t1', 682, [8, 1.2, -30], [9, 1.0, -30], 'cubicInOut'),
      mkTransformKey('s01_c05_t2', 804, [8.4, 1.15, 160], [9, 1.0, 160], 'cubicInOut'),
    ],
    lensKeys: [
      mkLensKey('s01_c05_l0', 608, 24, 'cubicInOut'),
      mkLensKey('s01_c05_l1', 682, 42, 'cubicInOut'),
      mkLensKey('s01_c05_l2', 804, 76, 'cubicInOut'),
    ],
    trackKeys: [
      mkTrackKey('s01_c05_tr0', 608, 'world:BillionaireGT_HERO-01', 'part:@0,0.78,0.4', [-3.0, 0.2, 2.5], { aim: 1, follow: 1, preset: 'cubicInOut' }),
      mkTrackKey('s01_c05_tr1', 682, 'world:BillionaireGT_HERO-01', 'part:@-0.42,1.02,-0.22', [-1.05, 0.24, 2.75], { aim: 1, follow: 1, preset: 'cubicInOut' }),
      mkTrackKey('s01_c05_tr2', 804, 'world:BillionaireGT_HERO-01', 'part:@-0.42,1.02,-0.22', [-0.48, 0.14, 2.38], { aim: 1, follow: 1, preset: 'cubicInOut' }),
    ],
    smoothKeys: [],
  });

  /* ── 6. CAM 06 (f804–1080 · 33.50–45.00 s): ONE-TAKE SPATIAL WHIP-GLIDE SPBU (PUSH-IN 26→40mm) → EV CHARGER (LATERAL DOLLY) ── */
  setCam(5, {
    name: '1.4 SPBU → EV Supercharger',
    focal: 26,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s01_c06_t0', 804, [-45.5, 5.4, 137.0], [-62.5, 2.2, 158.0], 'cubicInOut'),
      mkTransformKey('s01_c06_t1', 920, [-54.5, 2.3, 148.5], [-62.6, 1.35, 156.5], 'cubicInOut'),
      mkTransformKey('s01_c06_t2', 962, [-53.5, 2.25, 252.5], [-66.6, 1.25, 245.5], 'cubicOut'),
      mkTransformKey('s01_c06_t3', 1080, [-49.8, 2.65, 261.0], [-66.6, 1.35, 245.5], 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s01_c06_l0', 804, 26, 'cubicInOut'),
      mkLensKey('s01_c06_l1', 920, 40, 'cubicInOut'),
      mkLensKey('s01_c06_l2', 962, 34, 'cubicOut'),
      mkLensKey('s01_c06_l3', 1080, 24, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── 7. CAM 07 (f1080–1316 · 45.00–54.83 s): ONE-TAKE MENEPI KE BAHU TOL → FLY-INTO-COCKPIT → PONSEL 0800-NUCLEON ── */
  setCam(6, {
    name: '1.5 Menepi → Kokpit → Telepon',
    focal: 24,
    fstop: 2.8,
    aperture: 2.8,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s01_c07_t0', 1080, [10, 1.8, 450], [16, 2.0, 490], 'cubicInOut'),
      mkTransformKey('s01_c07_t1', 1198, [13.5, 2.4, 576], [26.5, 11.5, 650], 'cubicInOut'),
      mkTransformKey('s01_c07_t2', 1224, [18.1, 1.7, 582.5], [17.6, 1.03, 584.7], 'cubicInOut'),
      mkTransformKey('s01_c07_t3', 1246, [17.9, 1.08, 584.2], [17.6, 1.03, 584.7], 'cubicOut'),
      mkTransformKey('s01_c07_t4', 1316, [17.85, 1.06, 584.3], [17.6, 1.03, 584.7], 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s01_c07_l0', 1080, 24, 'cubicInOut'),
      mkLensKey('s01_c07_l1', 1198, 30, 'cubicInOut'),
      mkLensKey('s01_c07_l2', 1224, 28, 'cubicInOut'),
      mkLensKey('s01_c07_l3', 1246, 40, 'cubicOut'),
      mkLensKey('s01_c07_l4', 1316, 44, 'sineInOut'),
    ],
    trackKeys: [
      mkTrackKey('s01_c07_tr0', 1080, 'world:BillionaireGT_HERO-01', 'part:@0,1.15,0', [-3.4, 0.75, -6.5], { aim: 1, follow: 1, aimYawOffset: 2, aimPitchOffset: 2, preset: 'cubicInOut' }),
      mkTrackKey('s01_c07_tr1', 1198, 'world:BillionaireGT_HERO-01', 'part:@0,1.2,0', [-3.8, 1.25, -8.2], { aim: 1, follow: 1, aimYawOffset: 4.5, aimPitchOffset: 5.5, preset: 'cubicInOut' }),
      mkTrackKey('s01_c07_tr2', 1224, 'world:BillionaireGT_HERO-01', 'part:@-0.24,1.03,0.06', [0.55, 0.52, -2.1], { aim: 1, follow: 1, aimYawOffset: 0, aimPitchOffset: 1.5, preset: 'cubicInOut' }),
      mkTrackKey('s01_c07_tr3', 1246, 'world:BillionaireGT_HERO-01', 'part:@-0.24,1.03,0.06', [0.27, 0.05, -0.42], { aim: 1, follow: 1, aimYawOffset: 0, aimPitchOffset: 1.8, preset: 'cubicOut' }),
      mkTrackKey('s01_c07_tr4', 1316, 'world:BillionaireGT_HERO-01', 'part:@-0.24,1.03,0.06', [0.23, 0.03, -0.36], { aim: 1, follow: 1, aimYawOffset: 0, aimPitchOffset: 1.8, preset: 'sineInOut' }),
    ],
    smoothKeys: [],
  });

  /* ── 8. CAM 08 (f1316–1632 · 54.83–68.00 s): BOOKEND ONE-TAKE EXIT KACA DEPAN → BILLBOARD #2 → CAKRAWALA METROPOLIS ── */
  setCam(7, {
    name: '1.6 Exit Kokpit → Skyline Metropolis',
    focal: 24,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s01_c08_t0', 1316, [18.0, 1.15, 584.1], [17.6, 1.05, 584.8], 'cubicInOut'),
      mkTransformKey('s01_c08_t1', 1376, [15.5, 9.5, 594], [27.5, 14.5, 650], 'cubicInOut'),
      mkTransformKey('s01_c08_t2', 1468, [11.5, 19.5, 606], [27.5, 14.5, 650], 'cubicInOut'),
      mkTransformKey('s01_c08_t3', 1632, [17.5, 58.5, 498], [95.0, 28.0, 740], 'cubicInOut'),
    ],
    lensKeys: [
      mkLensKey('s01_c08_l0', 1316, 24, 'cubicInOut'),
      mkLensKey('s01_c08_l1', 1376, 26, 'cubicInOut'),
      mkLensKey('s01_c08_l2', 1468, 28, 'cubicInOut'),
      mkLensKey('s01_c08_l3', 1632, 24, 'cubicInOut'),
    ],
    trackKeys: [
      mkTrackKey('s01_c08_tr0', 1316, 'world:BillionaireGT_HERO-01', 'part:@-0.24,1.03,0.06', [0.38, 0.11, -0.56], { aim: 1, follow: 1, aimYawOffset: 3, aimPitchOffset: 3, preset: 'cubicInOut' }),
      mkTrackKey('s01_c08_tr1', 1376, 'world:HeroBillboard_Nucleon_02', 'part:@-1.8,14.5,-0.35', [-12.0, -5.0, -56.0], { aim: 1, follow: 1, aimYawOffset: 2, aimPitchOffset: 3, preset: 'cubicInOut' }),
      mkTrackKey('s01_c08_tr2', 1468, 'world:HeroBillboard_Nucleon_02', 'part:@-1.8,14.5,-0.35', [-16.0, 5.0, -44.0], { aim: 1, follow: 1, aimYawOffset: 3, aimPitchOffset: 1, preset: 'cubicInOut' }),
      mkTrackKey('s01_c08_tr3', 1632, 'world:HeroBillboard_Nucleon_02', 'part:@-1.8,14.5,-0.35', [-10.0, 44.0, -152.0], { aim: 1, follow: 1, aimYawOffset: 16, aimPitchOffset: 7, preset: 'cubicInOut' }),
    ],
    smoothKeys: [],
  });
}

export function buildNucleonScene01Doc(): RigmoProject {
  const b = new SceneBuilder(
    NW_S01_ID,
    'Scene 01 · Billboard di Pinggir Jalan (00:00–01:08)',
    EMPTY_VO
  );

  b.actor('narrator', 'nw_billionaire', 'Narator', 0, 0, 0, 'idle', 'neutral');
  actorVisibility.set(NW_S01_ID, () => false);

  for (const ln of S01_LINES) {
    b.line('narrator', ln.t, ln.text, 15.4);
  }

  // 8 Sekuens Dokumenter 3D (gaya Fern/Hoog/Zack D. Films: tanpa zoom-out berulang, fly-through kontinu antar setpiece)
  const shots: Array<[number, string, number]> = [
    [0 / 24, '1.1 Kokpit & Tol 122 km/jam', 24],
    [384 / 24, '1.2A Mansion Bukit Crestwood', 26],
    [464 / 24, '1.2B Jet Pribadi VIP Bandara', 32],
    [516 / 24, '1.2C Superyacht → Pulau Pribadi', 28],
    [608 / 24, '1.3 Triliuner & GT 122 km/jam', 24],
    [804 / 24, '1.4 SPBU → EV Supercharger', 26],
    [1080 / 24, '1.5 Menepi → Kokpit → Telepon', 24],
    [1316 / 24, '1.6 Exit Kokpit → Skyline Metropolis', 24],
  ];
  for (let i = 0; i < shots.length; i++) {
    const [t0, label, focal] = shots[i];
    const t1 = i + 1 < shots.length ? shots[i + 1][0] : NW_S01_T.duration;
    b.shot(t0, {
      label,
      focal,
      aperture: 16,
      keys: [
        pt(t0, [9, 2, -1000], [9, 2, -980], 'cubicInOut'),
        pt(t1, [9, 2, -990], [9, 2, -970], 'cubicInOut'),
      ],
    });
  }

  const proj = b.build(NW_S01_T.duration, {
    aspect: '16:9',
    mood: 'frontier',
    workEye: [24.2, 15.1, -530.1],
    workTarget: [27.7, 16.2, -515.0],
    summary:
      'Scene 1 ("Billboard di Pinggir Jalan", 00:00–01:08, 16:9, Siang Hari, 100% Fisika 120 Hz): pembuka 0–308f one-take drone-dive → kokpit → crash-zoom 122mm → billboard utuh, dilanjutkan 11 shot berbasis trackKeys/lensKeys dinamis dengan jeda VO maksimal ≤ 2.0 detik.',
  });

  proj.cinematography.guides = 'none';
  applyUpgradedScene01Cinematography(proj);

  return proj;
}
