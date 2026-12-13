/**
 * nucleonScene02Doc.ts — Scene 2: "Membeli Mobil di Showroom" (00:00–01:39 · 16:9 · Siang Hari · 100% 3D Dunia Nyata).
 *
 * Arsitektur Sinematografi (7 Shot Dokumenter 3D Bervariasi — gaya Fern / Hoog / Zack D. Films):
 *   • Shot 2.1 (`f0–276`): Symmetric POV architectural push-in (`24→28 mm`) menembus pintu kaca geser 5 m otomatis menuju Nucleon X-1.
 *   • Shot 2.2 (`f276–636`): Low-gimbal continuous 210° orbit (`36→42 mm`) menyusuri fender kanan (tanpa tutup bensin) → buritan (tanpa knalpot) → sisi kiri (tanpa port charger).
 *   • Shot 2.3 (`f636–1008`): Two-shot Salesman & Triliuner → dolly-in (`40→25 mm`) ke dinding kaca 4 m serangan SPBU + coretan laser silang merah 3D.
 *   • Shot 2.4 (`f1008–1318`): Lateral presentation slider (`28→25 mm`) menyusuri wireframe EV 500 KG + jam 00:00→00:45 + coretan laser silang merah 3D kedua.
 *   • Shot 2.5 (`f1318–1518`): Intimate macro push-in (`48→76 mm`, f/2.8) menembus kubus kaca antipeluru ke kapsul `NUCLEON CORE MODULE` bersirip titanium.
 *   • Shot 2.6 (`f1518–1758`): Top-down tablet kaca (`46→54 mm`, f/2.8) tanda tangan hidup + stempel TERKONFIRMASI → glide halus ke kunci titanium NX-1.
 *   • Shot 2.7 (`f1758–2376`): Contemplative profile → crane pull-back (`36→30→24 mm`) menampilkan mistar laser `5,0 METER` & siluet hologram 3D mobil bensin + EV mengapit Nucleon X-1.
 *   • Voice Over: Seluruh 8 kalimat naskah utuh dengan jeda ketat `0.78–0.91 dtk` (maksimal ≤ 2.0 dtk).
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
import { NW_S02_ID, SHOWROOM_POS } from '../../sim/nucleonShowroomProps';

type V3 = [number, number, number];
const EMPTY_VO: VoiceManifest = { lines: {} };
const S02_DUR = 95.0; // 2280 frames @ 24 fps
const Y0 = SHOWROOM_POS.y0; // 0.25 m (permukaan lantai showroom)

/** Naskah Scene 2 verbatim — seluruh 7 jeda antarkalimat ketat 0.89–1.01 detik (≤ 2.0 dtk, nol overlap). */
const S02_LINES: Array<{ t: number; text: string }> = [
  {
    t: 0.5,
    text: 'Esok paginya, pintu kaca showroom eksklusif terbuka tepat di hadapanmu. Di tengah ruangan berlampu dingin, Nucleon X-1 berdiri tenang seperti benda dari abad berikutnya.',
  },
  {
    t: 11.1,
    text: 'Kamu berjalan mengelilinginya perlahan, memperhatikan setiap garis bodi yang benar-benar bersih. Tidak ada tutup tangki bensin di sisi kanan, tidak ada lubang colokan listrik di sisi kiri, dan tidak ada satu pun pipa knalpot di bagian belakang.',
  },
  {
    t: 25.8,
    text: 'Salesman melangkah mendekat sambil meluncurkan serangan tajam ke mobil-mobil yang selama ini kamu kenal. Ia bertanya: mengapa masih mau mengantre di SPBU setiap minggu untuk membakar bensin yang harganya terus naik dan menghasilkan asap?',
  },
  {
    t: 40.3,
    text: 'Mengapa pula harus memilih mobil listrik jika baterainya berat ratusan kilogram, jarak tempuhnya turun saat macet atau hujan, dan kamu terpaksa membuang waktu puluhan menit di charging station?',
  },
  {
    t: 52.3,
    text: 'Dengan Nucleon X-1, semua kerepotan itu selesai: cukup satu kapsul tenaga nuklir untuk berkendara puluhan tahun.',
  },
  {
    t: 59.5,
    text: 'Sebagai triliuner, keputusanmu selesai dalam hitungan detik. Kamu menandatangani kontrak pembelian saat itu juga, dan kunci mobil berpindah ke tanganmu.',
  },
  {
    t: 69.4,
    text: 'Namun, tepat saat kamu kembali menatap bodi ramping mobil ini dari dekat, satu keraguan rasional mulai muncul di kepalamu. Iklan dan salesman tadi baru saja meremehkan mobil bensin serta mobil baterai dalam satu tarikan napas.',
  },
  {
    t: 83.1,
    text: 'Jika keduanya memang seburuk itu, mengapa seluruh dunia masih menggunakannya sampai hari ini — dan apakah mobil yang baru saja kamu beli benar-benar menang tanpa kelemahan tersembunyi?',
  },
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
    followLocal: false,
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

function applyScene02Cinematography(proj: RigmoProject) {
  const cams = proj.cinematography.cameras;
  const setCam = (idx: number, patch: Partial<RigmoCamera>) => {
    const c = cams[idx];
    if (c) Object.assign(c, patch);
  };

  /* ── SHOT 2.1 (f0–264 · 0.0–11.0 s): SYMMETRIC POV PUSH-IN MENEMBUS PINTU KACA GESER 5 M KE GALERI RAMAI & NUCLEON X-1 ── */
  setCam(0, {
    name: '2.1 Pintu Kaca Terbuka → Nucleon X-1',
    focal: 22,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s02_c01_t0', 0, [81.5, 2.25, 232.0], [104.0, 1.5, 232.0], 'cubicInOut'),
      mkTransformKey('s02_c01_t1', 105, [89.8, 1.85, 231.5], [104.0, 1.35, 232.0], 'cubicInOut'),
      mkTransformKey('s02_c01_t2', 264, [96.6, 1.52, 230.2], [104.0, 1.2, 232.0], 'cubicOut'),
    ],
    lensKeys: [
      mkLensKey('s02_c01_l0', 0, 22, 'sineInOut'),
      mkLensKey('s02_c01_l1', 264, 26, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── SHOT 2.2 (f264–610 · 11.0–25.4 s): LOW-GIMBAL 210° ORBIT BODI BERSIH (KANAN → BELAKANG → KIRI, BEBAS AKTOR) ── */
  setCam(1, {
    name: '2.2 Orbit Bodi Bersih (Nol Tutup/Knalpot)',
    focal: 36,
    fstop: 8,
    aperture: 1.06,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s02_c02_t0', 264, [101.0, 1.32, 228.4], [104.2, 1.08, 231.2], 'cubicInOut'),
      mkTransformKey('s02_c02_t1', 376, [105.6, 1.24, 228.5], [104.8, 1.05, 231.6], 'cubicInOut'),
      mkTransformKey('s02_c02_t2', 490, [109.4, 1.18, 232.2], [106.2, 1.02, 232.0], 'cubicInOut'),
      mkTransformKey('s02_c02_t3', 610, [105.0, 1.28, 235.6], [104.0, 1.08, 232.5], 'cubicInOut'),
    ],
    lensKeys: [
      mkLensKey('s02_c02_l0', 264, 36, 'sineInOut'),
      mkLensKey('s02_c02_l1', 490, 42, 'sineInOut'),
      mkLensKey('s02_c02_l2', 610, 38, 'sineInOut'),
    ],
    trackKeys: [
      mkTrackKey('s02_c02_tr0', 264, 'world:NucleonX1_SHOWROOM-DISPLAY', 'part:@-0.65,0.82,-0.55', [-3.0, 0.05, -3.3], { aim: 1, follow: 1, preset: 'cubicInOut' }),
      mkTrackKey('s02_c02_tr1', 376, 'world:NucleonX1_SHOWROOM-DISPLAY', 'part:@-0.65,0.78,-1.25', [1.2, -0.05, -3.2], { aim: 1, follow: 1, preset: 'cubicInOut' }),
      mkTrackKey('s02_c02_tr2', 490, 'world:NucleonX1_SHOWROOM-DISPLAY', 'part:@0,0.72,-2.3', [3.2, -0.1, 0.25], { aim: 1, follow: 1, preset: 'cubicInOut' }),
      mkTrackKey('s02_c02_tr3', 610, 'world:NucleonX1_SHOWROOM-DISPLAY', 'part:@0.65,0.82,-0.9', [0.8, 0.02, 3.3], { aim: 1, follow: 1, preset: 'cubicInOut' }),
    ],
    smoothKeys: [],
  });

  /* ── SHOT 2.3 (f610–955 · 25.4–39.8 s): TWO-SHOT SALESMAN & TV 4K → FRAMING DEKAT ARSITEKTURAL LIVE 3D SPBU ── */
  setCam(2, {
    name: '2.3 Salesman & TV 4K Live 3D SPBU',
    focal: 26,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s02_c03_t0', 610, [104.2, 2.25, 237.2], [112.4, 2.78, 232.4], 'cubicInOut'),
      mkTransformKey('s02_c03_t1', 710, [107.05, 2.98, 232.08], [114.4, 3.00, 232.0], 'cubicInOut'),
      mkTransformKey('s02_c03_t2', 955, [107.30, 3.01, 231.96], [114.4, 3.00, 232.0], 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s02_c03_l0', 610, 26, 'cubicInOut'),
      mkLensKey('s02_c03_l1', 710, 29.5, 'cubicInOut'),
      mkLensKey('s02_c03_l2', 955, 31.0, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── SHOT 2.4 (f955–1243 · 39.8–51.8 s): CLOSE-IN TV 4K LIVE 3D — CUTAWAY BATERAI 500 KG → EV CHARGER HUB ── */
  setCam(3, {
    name: '2.4 TV 4K Live 3D Baterai EV 500 KG',
    focal: 30,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s02_c04_t0', 955, [107.12, 2.98, 231.90], [114.4, 3.00, 232.0], 'cubicInOut'),
      mkTransformKey('s02_c04_t1', 1110, [107.30, 3.01, 232.10], [114.4, 3.00, 232.0], 'cubicInOut'),
      mkTransformKey('s02_c04_t2', 1243, [107.08, 2.99, 232.00], [114.4, 3.00, 232.0], 'cubicOut'),
    ],
    lensKeys: [
      mkLensKey('s02_c04_l0', 955, 30.0, 'sineInOut'),
      mkLensKey('s02_c04_l1', 1110, 31.0, 'sineInOut'),
      mkLensKey('s02_c04_l2', 1243, 29.6, 'cubicOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── SHOT 2.5 (f1243–1416 · 51.8–59.0 s): 36→54mm MACRO PUSH-IN KAPSUL TITANIUM UTUH NUCLEON CORE MODULE ── */
  setCam(4, {
    name: '2.5 Macro Kapsul NUCLEON CORE MODULE',
    focal: 36,
    fstop: 5.6,
    aperture: 1.4,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s02_c05_t0', 1243, [96.2, 1.52, 242.4], [100.0, 1.66, 243.0], 'cubicInOut'),
      mkTransformKey('s02_c05_t1', 1335, [97.0, 1.88, 242.68], [100.0, 1.92, 243.0], 'cubicInOut'),
      mkTransformKey('s02_c05_t2', 1416, [97.45, 2.02, 242.8], [100.0, 2.02, 243.0], 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s02_c05_l0', 1243, 36, 'cubicInOut'),
      mkLensKey('s02_c05_l1', 1335, 46, 'cubicInOut'),
      mkLensKey('s02_c05_l2', 1416, 54, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── SHOT 2.6 (f1416–1654 · 59.0–68.9 s): TOP-DOWN TABLET KONTRAK HIDUP → GLIDE TAJAM KE KUNCI TITANIUM NX-1 ── */
  setCam(5, {
    name: '2.6 Tanda Tangan Kontrak & Kunci Titanium',
    focal: 46,
    fstop: 8,
    aperture: 1.06,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s02_c06_t0', 1416, [99.88, 1.98, 221.28], [100.52, 1.31, 221.28], 'cubicInOut'),
      mkTransformKey('s02_c06_t1', 1550, [100.02, 1.84, 221.28], [100.52, 1.31, 221.28], 'cubicInOut'),
      mkTransformKey('s02_c06_t2', 1592, [99.48, 1.72, 222.02], [100.34, 1.38, 221.82], 'cubicInOut'),
      mkTransformKey('s02_c06_t3', 1654, [99.42, 1.66, 221.96], [100.28, 1.42, 221.8], 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s02_c06_l0', 1416, 46, 'cubicInOut'),
      mkLensKey('s02_c06_l1', 1550, 52, 'cubicInOut'),
      mkLensKey('s02_c06_l2', 1654, 48, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── SHOT 2.7 (f1654–2280 · 68.9–95.0 s): KERAGUAN RASIONAL — MISTAR 5,0 METER & HOLOGRAM BENSIN + EV ── */
  setCam(6, {
    name: '2.7 Keraguan Rasional: 5,0 Meter vs Bensin & EV',
    focal: 36,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s02_c07_t0', 1654, [97.4, 1.68, 236.2], [104.0, 1.18, 232.0], 'cubicInOut'),
      mkTransformKey('s02_c07_t1', 1845, [103.8, 1.58, 239.3], [104.0, 1.08, 232.0], 'cubicInOut'),
      mkTransformKey('s02_c07_t2', 2065, [96.2, 3.6, 237.8], [104.2, 1.35, 232.0], 'cubicInOut'),
      mkTransformKey('s02_c07_t3', 2280, [92.4, 5.2, 235.6], [104.4, 1.42, 232.0], 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s02_c07_l0', 1654, 36, 'cubicInOut'),
      mkLensKey('s02_c07_l1', 1845, 30, 'cubicInOut'),
      mkLensKey('s02_c07_l2', 2280, 24, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });
}

export function buildNucleonScene02Doc(): RigmoProject {
  const b = new SceneBuilder(
    NW_S02_ID,
    'Scene 02 · Membeli Mobil di Showroom (01:00–02:35)',
    EMPTY_VO
  );

  // Narator tak terlihat (untuk subtitle narasi dokumenter)
  b.actor('narrator', 'nw_billionaire', 'Narator', 110, 240, 0, 'idle', 'neutral', 0, Y0);
  // Dua aktor utama yang berjalan & berakting penuh di dalam Showroom (perimeter luar — nol tabrakan kamera!)
  b.actor('billionaire', 'nw_billionaire', 'Triliuner', 87.5, 232.6, 90, 'idle', 'neutral', 0, Y0);
  b.actor('salesman', 'nw_sales', 'Konsultan Nucleon', 109.8, 227.2, -120, 'idle', 'smile', 0, Y0);

  actorVisibility.set(NW_S02_ID, (id) => id !== 'narrator');

  // ── Narasi VO penuh (jeda antarkalimat ketat 0.89–1.01 dtk) ──
  for (const ln of S02_LINES) {
    b.line('narrator', ln.t, ln.text, 15.4);
  }

  // ── Koreografi Triliuner (`billionaire`) — berjalan di jalur luar yang aman dari rel kamera ──
  b.move('billionaire', 3.2, 87.8, 232.8, 90, Y0);
  b.move('billionaire', 10.2, 97.4, 233.6, 72, Y0);
  b.act('billionaire', 10.4, 'inspect', 'smile', 8);

  // Mengelilingi Nucleon X-1 di radius luar (~5.6 m, bebas total dari kamera orbit radius 3.3 m)
  b.move('billionaire', 15.2, 102.0, 225.8, 12, Y0);
  b.act('billionaire', 15.4, 'inspect', 'focus', 15);
  b.move('billionaire', 20.0, 111.4, 228.8, -80, Y0);
  b.act('billionaire', 20.2, 'inspect', 'focus', -10);
  b.move('billionaire', 24.8, 106.8, 237.8, 130, Y0);
  b.act('billionaire', 25.0, 'listen', 'focus', 20);

  // Mendengarkan presentasi Salesman di depan dinding kaca 4 m
  b.move('billionaire', 26.8, 106.8, 236.2, 58, Y0);
  b.act('billionaire', 27.2, 'listen', 'focus', 5);
  b.act('billionaire', 40.5, 'fold', 'focus', 0);

  // Melangkah ke etalase kapsul `NUCLEON CORE MODULE`
  b.move('billionaire', 53.0, 101.8, 241.0, -135, Y0);
  b.act('billionaire', 53.3, 'inspect', 'excited', 5);

  // Melangkah ke meja kontrak VIP, menandatangani tablet, & menerima kunci titanium
  b.move('billionaire', 59.4, 99.3, 221.3, 90, Y0);
  b.act('billionaire', 60.0, 'point', 'smirk', 0, 0, 0.35);
  b.act('billionaire', 65.0, 'handshake', 'smile', 0);

  // Kembali menghadap Nucleon X-1 dengan keraguan rasional (Shot 2.7)
  b.move('billionaire', 70.5, 98.8, 234.8, 62, Y0);
  b.act('billionaire', 71.0, 'fold', 'focus', 0);
  b.act('billionaire', 82.0, 'fold', 'sad', -6);

  // ── Koreografi Salesman (`salesman`) ──
  b.move('salesman', 24.0, 109.8, 227.2, -120, Y0);
  b.move('salesman', 26.2, 110.2, 234.6, -110, Y0);
  b.act('salesman', 26.6, 'point', 'smirk', -15);
  b.act('salesman', 32.5, 'talk', 'smile', -10);
  b.act('salesman', 40.4, 'talk', 'smirk', 10);
  b.act('salesman', 46.5, 'shrug', 'smile', 0);

  // Mempresentasikan kapsul `NUCLEON CORE MODULE`
  b.move('salesman', 52.8, 98.2, 244.4, 42, Y0);
  b.act('salesman', 53.2, 'point', 'excited', 10);

  // Menyerahkan kunci titanium di meja kontrak VIP
  b.move('salesman', 59.8, 101.5, 221.7, -90, Y0);
  b.act('salesman', 60.2, 'talk', 'smile', 0);
  b.act('salesman', 65.0, 'handshake', 'smile', 0);

  // Mundur sopan memberi ruang refleksi di Shot 2.7
  b.move('salesman', 72.0, 110.5, 227.5, -135, Y0);
  b.act('salesman', 72.5, 'idle', 'smile', 0);

  // ── 7 Shot Utama Scene 2 ──
  const shots: Array<[number, string, number]> = [
    [0 / 24, '2.1 Pintu Kaca Terbuka → Nucleon X-1', 24],
    [264 / 24, '2.2 Orbit Bodi Bersih (Nol Tutup/Knalpot)', 36],
    [610 / 24, '2.3 Salesman & Layar 4M Serangan SPBU', 36],
    [955 / 24, '2.4 Layar 4M Serangan Mobil Listrik', 28],
    [1243 / 24, '2.5 Macro Kapsul NUCLEON CORE MODULE', 36],
    [1416 / 24, '2.6 Tanda Tangan Kontrak & Kunci Titanium', 46],
    [1654 / 24, '2.7 Keraguan Rasional: 5,0 Meter vs Bensin & EV', 36],
  ];
  for (let i = 0; i < shots.length; i++) {
    const [t0, label, focal] = shots[i];
    const t1 = i + 1 < shots.length ? shots[i + 1][0] : S02_DUR;
    b.shot(t0, {
      label,
      focal,
      aperture: 16,
      keys: [
        pt(t0, [94, 2, 232], [104, 1.4, 232], 'cubicInOut'),
        pt(t1, [96, 2, 232], [104, 1.4, 232], 'cubicInOut'),
      ],
    });
  }

  const proj = b.build(S02_DUR, {
    aspect: '16:9',
    mood: 'frontier',
    workEye: [92.5, 4.5, 238.0],
    workTarget: [104.0, 1.4, 232.0],
    summary:
      'Scene 2 ("Membeli Mobil di Showroom", 00:00–01:39, 16:9, Siang Hari, 100% 3D): pintu kaca geser otomatis, orbit bodi bersih Nucleon X-1, layar presentasi kaca 4 m + coretan laser silang merah 3D (SPBU & EV 500 kg), macro kapsul NUCLEON CORE MODULE, kontrak digital hidup + kunci titanium, dan keraguan rasional mistar 5,0 m vs hologram bensin & EV.',
  });

  proj.cinematography.guides = 'none';
  applyScene02Cinematography(proj);
  return proj;
}
