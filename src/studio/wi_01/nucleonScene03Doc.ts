/**
 * nucleonScene03Doc.ts — Scene 3: "Perjalanan Pertama" (02:30–04:00 · 94 dtk · 16:9 · Siang Hari · 100% Fisika 3D Nyata).
 *
 * Arsitektur Sinematografi (9 Shot Dokumenter Kontinu — 100% `WheeledPhysics` 120 Hz + `followLocal` Tracking):
 *   • Shot 3.1  (`f0–178`):    Interior shoulder shot (`34→46 mm`) pintu tanpa bingkai soft-close → jari menekan tombol `START`.
 *   • Shot 3.2A (`f178–636`):  Macro slide (`48 mm`) menyusuri layar OLED hidup `1024×256` (boot → singkirkan bensin/baterai → `480.000 KM`).
 *   • Shot 3.2B (`f636–811`):  Low rear bumper tracking (`38 mm`) membuktikan akselerasi hening tanpa pipa knalpot & nol asap.
 *   • Shot 3.3A (`f811–936`):  Side-tracking cepat (`35 mm`) melesat keluar kota menyalip lalu lintas tol 112 km/jam.
 *   • Shot 3.3B (`f936–1133`): SPBU `METRO ENERGY` close tracking (`36 mm`) sorot pengemudi pegang nozel + callout 3D → pan ke Nucleon X-1.
 *   • Shot 3.4  (`f1133–1392`):Rest Area EV Fast-Charger 350 kW (`28 mm`) 4 EV tercolok + pengemudi berponsel → whip-pan menyalip cepat.
 *   • Shot 3.5  (`f1392–1603`):High-speed aerial chasing drone (`24 mm`) menukik dari lereng pinus berkabut mengikuti tanjakan Crestwood.
 *   • Shot 3.6  (`f1603–1781`):Ultra-low camera-car rig (`18 mm`) menyusuri aspal pegunungan menampakkan velg berputar & pantulan langit di kap.
 *   • Shot 3.7  (`f1781–2256`):Bullet-time speed-ramp orbit (`24→36 mm`) → pass-through kap belakang ke `Nucleon Core` & studio grid Act 2.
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
import { NW_S03_ID, NW_S03_T } from '../../sim/nucleonScene03Stage';

type V3 = [number, number, number];
const EMPTY_VO: VoiceManifest = { lines: {} };
const S03_DUR = NW_S03_T.duration; // 94.0 s = 2256 frames @ 24 fps
const HERO_CAR_ID = 'world:NucleonX1_S03-HERO';

/** Naskah Scene 3 verbatim penuh (8 kalimat; jeda dihitung otomatis tepat 0.85 dtk ≤ 2.0 dtk). */
const S03_TEXTS: string[] = [
  'Untuk sementara, kamu menyingkirkan keraguan tadi. Kamu masuk ke kabin kulitnya, lalu menekan tombol Start.',
  'Seketika ruangan menjadi sunyi seperti mobil listrik modern. Tidak ada suara starter, tidak ada getaran mesin pembakaran, dan tidak ada asap dari bagian belakang.',
  'Di layar dasbormu, tidak ada jarum bensin yang pelan-pelan turun setiap kali kamu menekan gas, dan tidak ada pula angka persentase baterai yang membuatmu cemas mencari stasiun pengisian berikutnya. Yang tertera hanyalah angka sisa jarak tempuh ratusan ribu kilometer.',
  'Kamu melesat keluar kota dengan senyum puas. Di sisi kanan jalan, pengemudi mobil bensin sedang mengantre lima menit untuk menuangkan puluhan liter bahan bakar yang hanya cukup membawa mereka sekitar enam ratus kilometer.',
  'Beberapa kilometer di depan, deretan pemilik mobil listrik duduk menunggu di dalam kabin selama setengah jam lebih demi mengisi baterai mereka kembali ke delapan puluh persen.',
  'Kamu menyalip semuanya tanpa melambat sedikit pun, lalu terus menanjak mulus menyusuri jalan tol pegunungan.',
  'Di momen ini, rasanya kamu baru saja mengalahkan mobil bensin sekaligus mobil baterai dalam satu langkah.',
  'Namun tunggu sebentar. Sebelum kamu percaya penuh pada slogan "Lupakan SPBU, lupakan charging station", mari kita preteli satu per satu janji papan iklan tadi secara adil — mulai dari perbandingan yang paling mendasar: seberapa jauh sebenarnya selisih energi antara bensin, baterai listrik, dan bahan bakar di belakang kursimu?',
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
    followLocal: opts.followLocal ?? true,
    aimYawOffset: opts.aimYawOffset ?? 0,
    aimPitchOffset: opts.aimPitchOffset ?? 0,
    curve: makeCurve(opts.preset ?? 'cubicInOut'),
  };
}

function mkLensKey(id: string, frame: number, focal: number, preset: PresetName = 'cubicInOut'): CamLensKey {
  return {
    id,
    frame,
    focal,
    roll: 0,
    projection: 'perspective',
    curve: makeCurve(preset),
  };
}

function mkTransformKey(
  id: string,
  frame: number,
  eye: V3,
  target: V3,
  preset: PresetName = 'cubicInOut'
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
    curve: makeCurve(preset),
  };
}

function pt(at: number, eye: V3, target: V3, curve: PresetName = 'cubicInOut'): TK {
  return { mode: 'point', at, eye, target, curve, smooth: 0 };
}

function applyScene03Cameras(proj: RigmoProject): void {
  const cams = proj.cinematography.cameras;
  const setCam = (idx: number, patch: Partial<RigmoCamera>) => {
    if (cams[idx]) Object.assign(cams[idx], patch);
  };

  /* ── SHOT 3.1 (f0–178 · 0.0–7.4 s): INTERIOR KABIN KULIT BERONGGA → SOFT-CLOSE PINTU → PUSH-IN TOMBOL `START` ── */
  setCam(0, {
    name: '3.1 Kabin Kulit & Tombol START',
    focal: 30,
    fstop: 8,
    aperture: 1.06,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s03_c01_t0', 0, [64.6, 1.08, 232.3], [65.4, 0.82, 231.7], 'cubicInOut'),
      mkTransformKey('s03_c01_t1', 178, [64.6, 1.0, 232.1], [65.0, 0.7, 231.75], 'cubicOut'),
    ],
    lensKeys: [
      mkLensKey('s03_c01_l0', 0, 28, 'cubicInOut'),
      mkLensKey('s03_c01_l1', 82, 34, 'cubicInOut'),
      mkLensKey('s03_c01_l2', 178, 42, 'sineInOut'),
    ],
    trackKeys: [
      // Mula dari sudut interior sisi penumpang menatap pintu kiri menutup lembut + setir + pengemudi di jok kulit
      mkTrackKey('s03_c01_tr0', 0, HERO_CAR_ID, 'part:@-0.36,0.82,0.18', [0.84, 0.24, -0.46], { aim: 1, follow: 1, followLocal: true }),
      // Glide intim mendekat ke konsol tengah karbon saat tangan kanan menekan tombol `START` aluminium berpendar
      mkTrackKey('s03_c01_tr1', 88, HERO_CAR_ID, 'part:@0.0,0.70,0.25', [0.46, 0.34, -0.34], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c01_tr2', 178, HERO_CAR_ID, 'part:@0.0,0.70,0.25', [0.38, 0.29, -0.26], { aim: 1, follow: 1, followLocal: true, preset: 'sineInOut' }),
    ],
    smoothKeys: [],
  });

  /* ── SHOT 3.2A (f178–636 · 7.4–26.5 s): MACRO SLIDE LAYAR OLED HIDUP (`480.000 KM · STATUS ENERGI: AKTIF`) ── */
  setCam(1, {
    name: '3.2A Macro Layar OLED 480.000 KM',
    focal: 34,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s03_c02a_t0', 178, [64.7, 0.94, 232.3], [64.8, 0.91, 231.4], 'cubicInOut'),
      mkTransformKey('s03_c02a_t1', 636, [64.8, 0.94, 200.0], [64.8, 0.91, 199.1], 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s03_c02a_l0', 178, 32, 'sineInOut'),
      mkLensKey('s03_c02a_l1', 390, 35, 'cubicInOut'),
      mkLensKey('s03_c02a_l2', 636, 33, 'sineInOut'),
    ],
    trackKeys: [
      // Tepat lurus di depan layar OLED panoramik sisi tengah-kanan (`x=+0.18`, 100% BEBAS halangan setir maupun lengan pengemudi!)
      mkTrackKey('s03_c02a_tr0', 178, HERO_CAR_ID, 'part:@0.18,0.915,0.60', [0.12, 0.02, -0.78], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c02a_tr1', 390, HERO_CAR_ID, 'part:@0.18,0.915,0.60', [0.02, 0.02, -0.76], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c02a_tr2', 636, HERO_CAR_ID, 'part:@0.18,0.915,0.60', [-0.04, 0.02, -0.78], { aim: 1, follow: 1, followLocal: true, preset: 'sineInOut' }),
    ],
    smoothKeys: [],
  });

  /* ── SHOT 3.2B (f636–811 · 26.5–33.8 s): LOW REAR BUMPER CUT — MELAJU HENING TANPA KNALPOT & NOL ASAP ── */
  setCam(2, {
    name: '3.2B Low Rear Bumper (Nol Asap)',
    focal: 38,
    fstop: 8,
    aperture: 1.06,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s03_c02b_t0', 636, [64.6, 0.72, 228.0], [65.0, 0.68, 224.0], 'cubicInOut'),
      mkTransformKey('s03_c02b_t1', 811, [65.3, 0.78, 128.0], [65.0, 0.68, 124.0], 'cubicOut'),
    ],
    lensKeys: [
      mkLensKey('s03_c02b_l0', 636, 38, 'sineInOut'),
      mkLensKey('s03_c02b_l1', 811, 35, 'cubicOut'),
    ],
    trackKeys: [
      mkTrackKey('s03_c02b_tr0', 636, HERO_CAR_ID, 'part:@0,0.62,-2.45', [0.55, 0.04, -3.15], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c02b_tr1', 811, HERO_CAR_ID, 'part:@0,0.66,-2.45', [-0.45, 0.16, -3.95], { aim: 1, follow: 1, followLocal: true, preset: 'cubicOut' }),
    ],
    smoothKeys: [],
  });

  /* ── SHOT 3.3A (f811–936 · 33.8–39.0 s): MELESAT KELUAR KOTA DI LAJUR CEPAT TOL 112 KM/JAM ── */
  setCam(3, {
    name: '3.3A Melesat Keluar Kota (Tol 112 km/j)',
    focal: 34,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s03_c03a_t0', 811, [9.2, 1.9, -60.0], [4.2, 0.9, -65.0], 'cubicInOut'),
      mkTransformKey('s03_c03a_t1', 936, [8.6, 1.6, 102.0], [4.2, 0.9, 97.0], 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s03_c03a_l0', 811, 34, 'sineInOut'),
      mkLensKey('s03_c03a_l1', 936, 36, 'sineInOut'),
    ],
    trackKeys: [
      mkTrackKey('s03_c03a_tr0', 811, HERO_CAR_ID, 'part:@0,0.88,0.4', [5.1, 1.15, 4.6], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c03a_tr1', 936, HERO_CAR_ID, 'part:@0,0.82,0.2', [4.2, 0.78, 3.4], { aim: 1, follow: 1, followLocal: true, preset: 'sineInOut' }),
    ],
    smoothKeys: [],
  });

  /* ── SHOT 3.3B (f936–1133 · 39.0–47.2 s): SPBU ANTREAN + PENGEMUDI PEGANG NOZEL + CALLOUT 3D → TRACK NUCLEON X-1 ── */
  setCam(4, {
    name: '3.3B SPBU Antre 5 Menit vs Nucleon X-1',
    focal: 28,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      // Sudut bersih bebas tiang kanopi: seluruh callout 3D SPBU + pengemudi pegang nozel + antrean mobil bensin utuh!
      mkTransformKey('s03_c03b_t0', 936, [-41.0, 2.55, 146.5], [-57.5, 2.95, 158.0], 'cubicInOut'),
      mkTransformKey('s03_c03b_t1', 1020, [-38.5, 2.65, 156.5], [-57.0, 3.05, 158.5], 'cubicInOut'),
      mkTransformKey('s03_c03b_t2', 1133, [0.0, 1.85, 290.0], [4.2, 0.95, 294.0], 'cubicOut'),
    ],
    lensKeys: [
      mkLensKey('s03_c03b_l0', 936, 26, 'cubicInOut'),
      mkLensKey('s03_c03b_l1', 1024, 28, 'cubicInOut'),
      mkLensKey('s03_c03b_l2', 1133, 36, 'cubicOut'),
    ],
    trackKeys: [
      mkTrackKey('s03_c03b_tr0', 936, HERO_CAR_ID, 'part:@0,0.85,0', [5.2, 1.0, 4.2], { aim: 0, follow: 0, followLocal: true }),
      mkTrackKey('s03_c03b_tr1', 1024, HERO_CAR_ID, 'part:@0,0.85,0', [5.2, 1.0, 4.2], { aim: 0, follow: 0, followLocal: true }),
      // Melesat menempel di samping Nucleon X-1 saat ia menyalip meninggalkan SPBU di belakang!
      mkTrackKey('s03_c03b_tr2', 1072, HERO_CAR_ID, 'part:@0,0.85,0.2', [-4.8, 1.05, 3.8], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c03b_tr3', 1133, HERO_CAR_ID, 'part:@0,0.85,0.2', [-4.4, 0.95, 3.2], { aim: 1, follow: 1, followLocal: true }),
    ],
    smoothKeys: [],
  });

  /* ── SHOT 3.4 (f1133–1392 · 47.2–58.0 s): REST AREA EV 350 kW (4 EV + PENGEMUDI BERPONSEL + CALLOUT) → SALIP CEPAT ── */
  setCam(5, {
    name: '3.4 Rest Area EV 30–45 Menit → Salip Cepat',
    focal: 26,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      // Bingkai utuh 4 EV tercolok + pengemudi berponsel + 100% callout cyan 3D di atas kanopi surya!
      mkTransformKey('s03_c04_t0', 1133, [-28.5, 2.55, 526.0], [-44.5, 2.95, 537.5], 'cubicInOut'),
      mkTransformKey('s03_c04_t1', 1248, [-27.0, 2.65, 538.5], [-44.0, 3.05, 538.0], 'cubicInOut'),
      mkTransformKey('s03_c04_t2', 1392, [-2.5, 1.9, 640.0], [4.2, 0.95, 645.0], 'cubicOut'),
    ],
    lensKeys: [
      mkLensKey('s03_c04_l0', 1133, 25, 'cubicInOut'),
      mkLensKey('s03_c04_l1', 1252, 26, 'cubicInOut'),
      mkLensKey('s03_c04_l2', 1392, 34, 'cubicOut'),
    ],
    trackKeys: [
      mkTrackKey('s03_c04_tr0', 1133, HERO_CAR_ID, 'part:@0,0.85,0', [-5.2, 1.1, 3.8], { aim: 0, follow: 0, followLocal: true }),
      mkTrackKey('s03_c04_tr1', 1252, HERO_CAR_ID, 'part:@0,0.85,0', [-5.2, 1.1, 3.8], { aim: 0, follow: 0, followLocal: true }),
      // Melesat menempel di sisi kanan Nucleon X-1 menampakkan deretan Rest Area EV tertinggal cepat di belakang!
      mkTrackKey('s03_c04_tr2', 1296, HERO_CAR_ID, 'part:@0,0.85,0.2', [-4.6, 1.05, 3.6], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c04_tr3', 1392, HERO_CAR_ID, 'part:@0,0.85,0.2', [-4.2, 0.92, 2.9], { aim: 1, follow: 1, followLocal: true }),
    ],
    smoothKeys: [],
  });

  /* ── SHOT 3.5 (f1392–1603 · 58.0–66.8 s): AERIAL CHASING DRONE MENUKIK DI JALAN TOL PEGUNUNGAN CRESTWOOD ── */
  setCam(6, {
    name: '3.5 Aerial Drone Jalan Pegunungan',
    focal: 24,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s03_c05_t0', 1392, [65, 24, -640], [85, 6, -610], 'cubicInOut'),
      mkTransformKey('s03_c05_t1', 1603, [195, 42, -460], [190, 26, -485], 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s03_c05_l0', 1392, 24, 'sineInOut'),
      mkLensKey('s03_c05_l1', 1603, 26, 'sineInOut'),
    ],
    trackKeys: [
      // Menukik sinematik dari puncak bukit pinus berkabut → merendah menyapu belakang-samping jalan gunung berkelok
      mkTrackKey('s03_c05_tr0', 1392, HERO_CAR_ID, 'part:@0,0.9,0.5', [-22.0, 17.5, -21.0], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c05_tr1', 1500, HERO_CAR_ID, 'part:@0,0.9,0.5', [-13.5, 9.2, -14.5], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c05_tr2', 1603, HERO_CAR_ID, 'part:@0,0.85,0.5', [11.5, 5.8, -13.0], { aim: 1, follow: 1, followLocal: true, preset: 'sineInOut' }),
    ],
    smoothKeys: [],
  });

  /* ── SHOT 3.6 (f1603–1781 · 66.8–74.2 s): ULTRA-LOW 18mm CAMERA-CAR RIG MENYUSURI ASPAL PEGUNUNGAN ── */
  setCam(7, {
    name: '3.6 Low-Angle 18mm Velg & Kap Pegunungan',
    focal: 18,
    fstop: 8,
    aperture: 1.06,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s03_c06_t0', 1603, [195, 32, -445], [198, 32, -442], 'cubicInOut'),
      mkTransformKey('s03_c06_t1', 1781, [205, 42, -355], [210, 42, -352], 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s03_c06_l0', 1603, 18, 'sineInOut'),
      mkLensKey('s03_c06_l1', 1781, 20, 'sineInOut'),
    ],
    trackKeys: [
      // Tepat di sebelah ban depan-kiri (`y ≈ 0.50 m` atas aspal!) menampakkan velg berputar halus & pantulan langit di kap
      mkTrackKey('s03_c06_tr0', 1603, HERO_CAR_ID, 'part:@0,0.68,0.85', [2.55, -0.14, 2.75], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c06_tr1', 1781, HERO_CAR_ID, 'part:@0,0.72,0.55', [2.25, -0.12, 2.15], { aim: 1, follow: 1, followLocal: true, preset: 'sineInOut' }),
    ],
    smoothKeys: [],
  });

  /* ── SHOT 3.7 (f1781–2256 · 74.2–94.0 s): BULLET-TIME ORBIT → PASS-THROUGH KAP BELAKANG → STUDIO GRID ACT 2 ── */
  setCam(8, {
    name: '3.7 Bullet-Time Orbit → Studio Grid Act 2',
    focal: 24,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s03_c07_t0', 1781, [208, 43, -345], [214, 42, -350], 'cubicInOut'),
      mkTransformKey('s03_c07_t1', 2256, [214, 43, -352], [214, 42.8, -350], 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s03_c07_l0', 1781, 24, 'cubicInOut'),
      mkLensKey('s03_c07_l1', 1985, 26, 'cubicInOut'),
      mkLensKey('s03_c07_l2', 2130, 30, 'cubicInOut'),
      mkLensKey('s03_c07_l3', 2256, 32, 'sineInOut'),
    ],
    trackKeys: [
      // Bullet-time melambat di puncak pegunungan → kamera mengorbit cepat ke belakang kap louver kaca
      mkTrackKey('s03_c07_tr0', 1781, HERO_CAR_ID, 'part:@0,0.84,-0.8', [3.65, 0.72, 2.1], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c07_tr1', 1884, HERO_CAR_ID, 'part:@0,0.84,-1.35', [3.1, 0.92, -2.5], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c07_tr2', 1985, HERO_CAR_ID, 'part:@0,0.86,-1.65', [1.45, 1.05, -2.65], { aim: 1, follow: 1, followLocal: true }),
      // Studio gelap ber-grid CAD Act 2 memudar masuk + kulit mobil menjadi X-Ray menampakkan Nucleon Core & cincin hologram penuh!
      mkTrackKey('s03_c07_tr3', 2120, HERO_CAR_ID, 'part:@0,0.92,-1.65', [0.85, 0.78, -2.15], { aim: 1, follow: 1, followLocal: true }),
      mkTrackKey('s03_c07_tr4', 2256, HERO_CAR_ID, 'part:@0,0.92,-1.65', [0.42, 0.66, -1.95], { aim: 1, follow: 1, followLocal: true, preset: 'sineInOut' }),
    ],
    smoothKeys: [],
  });
}

export function buildNucleonScene03Doc(): RigmoProject {
  const b = new SceneBuilder(
    NW_S03_ID,
    'Scene 03 · Perjalanan Pertama (02:30–04:00)',
    EMPTY_VO
  );

  // Narator tak terlihat (pengemudi asli ada di dalam kabin fisika `NucleonX1_S03-HERO`)
  b.actor('narrator', 'nw_billionaire', 'Narator', 65, 232, 0, 'idle', 'neutral', 0, 0);
  actorVisibility.set(NW_S03_ID, (id) => id !== 'narrator');

  // ── 8 Kalimat Narasi Verbatim (jeda antarkalimat ketat tepat 0.85 dtk ≤ 2.0 dtk, nol overlap!) ──
  let tCursor = 0.5;
  for (const text of S03_TEXTS) {
    const tEnd = b.line('narrator', tCursor, text, 15.4);
    tCursor = +(tEnd + 0.85).toFixed(2);
  }

  // ── 9 Cut Kamera Kontinu Tersinkron ke `NW_S03_T` ──
  const shots: Array<[number, string, number]> = [
    [0.0, '3.1 Kabin Kulit & Tombol START', 34],
    [7.4, '3.2A Macro Layar OLED 480.000 KM', 42],
    [26.5, '3.2B Low Rear Bumper (Nol Asap)', 38],
    [33.8, '3.3A Melesat Keluar Kota (Tol 112 km/j)', 34],
    [39.0, '3.3B SPBU Antre 5 Menit vs Nucleon X-1', 34],
    [47.2, '3.4 Rest Area EV 30–45 Menit → Salip Cepat', 28],
    [58.0, '3.5 Aerial Drone Jalan Pegunungan', 24],
    [66.8, '3.6 Low-Angle 18mm Velg & Kap Pegunungan', 18],
    [74.2, '3.7 Bullet-Time Orbit → Studio Grid Act 2', 24],
  ];
  for (let i = 0; i < shots.length; i++) {
    const [t0, label, focal] = shots[i];
    const t1 = i + 1 < shots.length ? shots[i + 1][0] : S03_DUR;
    b.shot(t0, {
      label,
      focal,
      aperture: 16,
      keys: [
        pt(t0, [64.6, 1.4, 232.3], [65.0, 0.9, 231.5], 'cubicInOut'),
        pt(t1, [64.8, 1.4, 232.0], [65.0, 0.9, 231.2], 'cubicInOut'),
      ],
    });
  }

  const proj = b.build(S03_DUR, {
    aspect: '16:9',
    mood: 'frontier',
    workEye: [61.5, 3.2, 236.0],
    workTarget: [65.0, 1.0, 232.0],
    summary:
      'Scene 3 ("Perjalanan Pertama", 02:30–04:00, 16:9, Siang Hari, 100% Fisika 120 Hz): pintu soft-close, tombol START, OLED 480.000 KM, akselerasi hening nol asap, salip SPBU & Rest Area EV 350 kW, menanjak jalan pegunungan Crestwood, hingga bullet-time pass-through ruang studio grid teknis Act 2.',
  });
  proj.cinematography.guides = 'none';
  applyScene03Cameras(proj);
  return proj;
}
