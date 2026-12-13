/**
 * nucleonScene04Doc.ts — Scene 4: "Adu Kepadatan Energi: Baterai vs Bensin vs Nuklir" (04:00–05:30 · 90 dtk · 16:9 · 100% 3D Studio).
 *
 * Arsitektur Sinematografi (8 Shot Dokumenter Ilmiah — 100% Properti 3D di Studio Gelap CAD Grid Act 2):
 *   • Shot 4.1  (`f0–194`):    `34mm` Wide establishing dolly kiri → kanan saat 3 modul energi turun sejajar di meja studio.
 *   • Shot 4.2  (`f194–682`):  `32mm` Push-in & orbit baterai EV: tutup aluminium terangkat (144 sel), bodi EV hologram, timbangan `500 KG`, `0,9 MJ/kg`, charger CCS.
 *   • Shot 4.3  (`f682–1181`): `36→24mm` Horizontal track ke tangki bensin 50 L → nozel mengalirkan cairan emas 3 detik (`37 KG`) → tilt-up batang emas 50× (`45 MJ/kg`).
 *   • Shot 4.4  (`f1181–1385`):`54mm` Macro ruang kuantum reaksi kimia: elektron biru meloncat antar-kulit luar sementara inti atom diam tak berubah.
 *   • Shot 4.5A (`f1385–1502`):`52mm` Slow-motion tumbukan neutron tunggal ke inti Uranium-235 → terbelah dua + gelombang panas + 3 neutron sekunder!
 *   • Shot 4.5B (`f1502–1562`):`24mm` Whip-tilt cepat ke atas mengikuti kolom energi nuklir `82.000.000 MJ/kg` menembus lubang atap studio!
 *   • Shot 4.6  (`f1562–1774`):`85→18mm` Macro ujung jari manusia + pelet uranium `10 GRAM` → rapid zoom-out menampakkan gunungan 1 ton batu bara & dinding 24 drum bensin!
 *   • Shot 4.7  (`f1774–2160`):`24mm` Overhead crane turun sejajar ke 3 jalur uji dyno hologram (Mobil Baterai, Mobil Bensin, Nucleon X-1) menuju Scene 5.
 */
import { SceneBuilder, type TK, type VoiceManifest } from '../filmKit';
import {
  makeCurve,
  type CamLensKey,
  type CamTransformKey,
  type RigmoCamera,
  type RigmoProject,
} from '../rigmoFormat';
import { actorVisibility } from '../../sim/filmAnimators';
import { NW_S04_ID, NW_S04_T, S04_ORIGIN } from '../../sim/nucleonScene04Stage';

type V3 = [number, number, number];
const EMPTY_VO: VoiceManifest = { lines: {} };
const S04_DUR = NW_S04_T.duration; // 90.0 s = 2160 frames @ 24 fps

/** Konversi koordinat lokal studio Scene 4 → koordinat dunia `nucleon_metro`. */
const W = (x: number, y: number, z: number): V3 => [
  +(S04_ORIGIN.x + x).toFixed(3),
  +(S04_ORIGIN.y + y).toFixed(3),
  +(S04_ORIGIN.z + z).toFixed(3),
];

/** Naskah Scene 4 verbatim penuh (9 kalimat; jeda dihitung otomatis tepat 0.85 dtk ≤ 2.0 dtk). */
const S04_TEXTS: string[] = [
  'Mari kita mulai dengan membandingkan tiga sumber energi di jalan raya secara jujur — baterai listrik, bensin, dan bahan bakar nuklir di mobilmu.',
  'Pertama, lihat mobil listrik berbasis baterai. Kelemahan terbesar baterai lithium-ion adalah kepadatan energinya yang sangat rendah — hanya sekitar 0,9 megajoule per kilogram.',
  'Itulah alasan mengapa untuk bisa melaju sekitar lima ratus kilometer, sebuah mobil listrik terpaksa menggendong paket baterai raksasa seberat 400 hingga 600 kilogram di bawah lantainya, sekaligus membutuhkan waktu puluhan menit hingga berjam-jam untuk mengisi daya.',
  'Sekarang bandingkan dengan mobil bensin. Meski sering dianggap kuno, bensin sebenarnya adalah penyimpan energi yang luar biasa padat: sekitar 45 megajoule per kilogram, atau hampir 50 kali lebih padat energi dibandingkan baterai!',
  'Itu sebabnya satu tangki berisi lima puluh liter bensin — yang berat cairannya tidak sampai empat puluh kilogram — sanggup mengantarmu enam ratus hingga delapan ratus kilometer, dan kamu dapat mengisinya penuh kembali di SPBU hanya dalam tiga menit.',
  'Lalu datang mobil nuklirmu. Baik baterai maupun bensin sama-sama bekerja pada level reaksi kimia yang hanya menggeser elektron di bagian luar atom.',
  'Uranium langsung membelah jantung inti atomnya, sehingga kepadatan energinya melompat hingga jutaan kali lipat lebih tinggi.',
  'Satu pelet kecil seukuran ujung jarimu dengan berat sekitar sepuluh gram secara teori menyimpan energi setara kurang lebih satu ton batu bara atau ribuan liter bensin.',
  'Jadi pada klaim pertama soal daya jelajah, iklan tadi memang tidak mengada-ada. Namun tunggu dulu — jika bensin saja lima puluh kali lebih padat dari baterai, mengapa mobil listrik tetap bisa sangat responsif dan hemat? Dan apakah uranium di belakang jokmu bekerja sepraktis baterai listrik?',
];

type PresetName = 'cubicInOut' | 'cubicOut' | 'sineInOut';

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

function applyScene04Cameras(proj: RigmoProject): void {
  const cams = proj.cinematography.cameras;
  const setCam = (idx: number, patch: Partial<RigmoCamera>) => {
    if (cams[idx]) Object.assign(cams[idx], patch);
  };
  const F = (s: number) => Math.round(s * 24);

  /* ── SHOT 4.1 (`0.0 → 8.75 s`): WIDE ESTABLISHING DOLLY KIRI → KANAN 3 MODUL SKALA 1:1 ── */
  setCam(0, {
    name: '4.1 Tiga Sumber Energi (Skala 1:1)',
    focal: 32,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s04_c01_t0', F(0), W(-4.2, 3.15, 7.6), W(-1.0, 1.42, 0.2), 'cubicInOut'),
      mkTransformKey('s04_c01_t1', F(NW_S04_T.s41End), W(4.1, 2.95, 7.4), W(1.0, 1.42, 0.2), 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s04_c01_l0', F(0), 32, 'sineInOut'),
      mkLensKey('s04_c01_l1', F(NW_S04_T.s41End), 34, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── SHOT 4.2 (`8.75 → 34.95 s`): PAKET BATERAI EV 144 SEL + BODI EV HOLOGRAM + 500 KG + 0,9 MJ/kg + CCS ── */
  setCam(1, {
    name: '4.2 Baterai EV 500 KG & 0,9 MJ/kg',
    focal: 32,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s04_c02_t0', F(NW_S04_T.s41End), W(-5.6, 2.75, 4.4), W(-3.8, 1.45, 0.2), 'cubicInOut'),
      mkTransformKey('s04_c02_t1', F(22.5), W(-2.1, 2.95, 4.95), W(-3.8, 1.55, -0.05), 'cubicInOut'),
      mkTransformKey('s04_c02_t2', F(NW_S04_T.s42End), W(-5.8, 2.55, 4.55), W(-3.95, 1.42, 0.15), 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s04_c02_l0', F(NW_S04_T.s41End), 32, 'cubicInOut'),
      mkLensKey('s04_c02_l1', F(22.5), 29, 'cubicInOut'),
      mkLensKey('s04_c02_l2', F(NW_S04_T.s42End), 33, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── SHOT 4.3 (`34.95 → 62.90 s`): TANGKI BENSIN 50 L + NOZEL 3 MENIT + 37 KG → TILT-UP BATANG 50× (45 MJ/kg) ── */
  setCam(2, {
    name: '4.3 Tangki 50 L (37 KG) & Grafik 50× (45 MJ/kg)',
    focal: 34,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s04_c03_t0', F(NW_S04_T.s42End), W(-1.7, 2.32, 4.35), W(0.05, 1.28, 0.2), 'cubicInOut'),
      mkTransformKey('s04_c03_t1', F(43.0), W(0.55, 2.28, 4.2), W(0.05, 1.25, 0.2), 'cubicInOut'),
      mkTransformKey('s04_c03_t2', F(52.5), W(-1.35, 3.9, 9.6), W(-0.8, 5.8, -1.2), 'cubicInOut'),
      mkTransformKey('s04_c03_t3', F(NW_S04_T.s43End), W(-0.6, 5.3, 10.2), W(-0.4, 6.8, -1.4), 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s04_c03_l0', F(NW_S04_T.s42End), 34, 'cubicInOut'),
      mkLensKey('s04_c03_l1', F(43.0), 34, 'cubicInOut'),
      mkLensKey('s04_c03_l2', F(52.5), 24, 'cubicInOut'),
      mkLensKey('s04_c03_l3', F(NW_S04_T.s43End), 23, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── SHOT 4.4 (`62.90 → 71.90 s`): MACRO KUANTUM REAKSI KIMIA (ELEKTRON LUAR BERPINDAH, INTI DIAM) ── */
  setCam(3, {
    name: '4.4 Macro Kuantum: Reaksi Kimia Elektron',
    focal: 50,
    fstop: 8,
    aperture: 1.06,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s04_c04_t0', F(NW_S04_T.s43End), W(21.8, 4.9, 8.8), W(22.0, 4.75, 0.0), 'cubicInOut'),
      mkTransformKey('s04_c04_t1', F(NW_S04_T.s44End), W(22.35, 4.9, 8.1), W(22.0, 4.75, 0.0), 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s04_c04_l0', F(NW_S04_T.s43End), 48, 'sineInOut'),
      mkLensKey('s04_c04_l1', F(NW_S04_T.s44End), 52, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── SHOT 4.5A (`71.90 → 77.10 s`): SLOW-MO FISI INTI URANIUM-235 ── */
  setCam(4, {
    name: '4.5A Slow-Mo Fisi Inti Uranium-235',
    focal: 48,
    fstop: 8,
    aperture: 1.06,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s04_c05a_t0', F(NW_S04_T.s44End), W(21.4, 4.9, 8.4), W(22.0, 4.75, 0.0), 'cubicInOut'),
      mkTransformKey('s04_c05a_t1', F(NW_S04_T.s45FissionEnd), W(22.3, 4.95, 9.6), W(22.0, 4.75, 0.0), 'cubicOut'),
    ],
    lensKeys: [
      mkLensKey('s04_c05a_l0', F(NW_S04_T.s44End), 48, 'cubicInOut'),
      mkLensKey('s04_c05a_l1', F(NW_S04_T.s45FissionEnd), 45, 'cubicOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── SHOT 4.5B (`77.10 → 79.80 s`): FAST WHIP-TILT KOLOM ENERGI 82.000.000 MJ/kg MENEMBUS ATAP ── */
  setCam(5, {
    name: '4.5B Whip-Tilt Kolom 82.000.000 MJ/kg',
    focal: 24,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s04_c05b_t0', F(NW_S04_T.s45FissionEnd), W(4.2, 3.2, 11.4), W(4.6, 4.5, -1.0), 'cubicInOut'),
      mkTransformKey('s04_c05b_t1', F(NW_S04_T.s45End), W(4.4, 7.2, 14.0), W(4.8, 12.6, -1.0), 'cubicOut'),
    ],
    lensKeys: [
      mkLensKey('s04_c05b_l0', F(NW_S04_T.s45FissionEnd), 24, 'cubicInOut'),
      mkLensKey('s04_c05b_l1', F(NW_S04_T.s45End), 22, 'cubicOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── SHOT 4.6 (`79.80 → 89.70 s`): MACRO UJUNG JARI + PELET 10g → RAPID ZOOM-OUT 1 TON BATU BARA & 24 DRUM BENSIN ── */
  setCam(6, {
    name: '4.6 Macro Pelet 10g → 1 Ton Batu Bara & Drum Bensin',
    focal: 78,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s04_c06_t0', F(NW_S04_T.s45End), W(0.0, 1.105, 11.92), W(0.0, 1.078, 12.5), 'cubicInOut'),
      mkTransformKey('s04_c06_t1', F(82.4), W(0.015, 1.11, 11.9), W(0.0, 1.078, 12.5), 'cubicInOut'),
      mkTransformKey('s04_c06_t2', F(86.2), W(0.0, 2.45, 5.8), W(0.0, 2.65, 20.5), 'cubicOut'),
      mkTransformKey('s04_c06_t3', F(NW_S04_T.s46End), W(0.0, 2.95, 4.6), W(0.0, 2.85, 20.5), 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s04_c06_l0', F(NW_S04_T.s45End), 76, 'cubicInOut'),
      mkLensKey('s04_c06_l1', F(82.4), 74, 'cubicInOut'),
      mkLensKey('s04_c06_l2', F(86.2), 18, 'cubicOut'),
      mkLensKey('s04_c06_l3', F(NW_S04_T.s46End), 18, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });

  /* ── SHOT 4.7 (`89.70 → 108.00 s`): OVERHEAD CRANE TURUN SEJAJAR KE 3 JALUR UJI DYNO HOLOGRAM (MENUJU SCENE 5) ── */
  setCam(7, {
    name: '4.7 Crane 3 Jalur Uji Efisiensi (→ Scene 5)',
    focal: 24,
    fstop: 16,
    aperture: 0,
    followTrack: true,
    transformKeys: [
      mkTransformKey('s04_c07_t0', F(NW_S04_T.s46End), W(0.0, 11.4, -9.2), W(0.0, 1.4, -22.4), 'cubicInOut'),
      mkTransformKey('s04_c07_t1', F(99.0), W(0.0, 5.2, -10.5), W(0.0, 1.75, -22.5), 'cubicInOut'),
      mkTransformKey('s04_c07_t2', F(S04_DUR), W(0.0, 3.6, -11.2), W(0.0, 1.9, -22.8), 'sineInOut'),
    ],
    lensKeys: [
      mkLensKey('s04_c07_l0', F(NW_S04_T.s46End), 24, 'cubicInOut'),
      mkLensKey('s04_c07_l1', F(S04_DUR), 26, 'sineInOut'),
    ],
    trackKeys: [],
    smoothKeys: [],
  });
}

export function buildNucleonScene04Doc(): RigmoProject {
  const b = new SceneBuilder(
    NW_S04_ID,
    'Scene 04 · Adu Kepadatan Energi: Baterai vs Bensin vs Nuklir (04:00–05:30)',
    EMPTY_VO
  );

  // Narator tak terlihat
  b.actor('narrator', 'nw_billionaire', 'Narator', S04_ORIGIN.x, S04_ORIGIN.z, 0, 'idle', 'neutral', 0, S04_ORIGIN.y);
  actorVisibility.set(NW_S04_ID, (id) => id !== 'narrator');

  // ── 9 Kalimat Narasi Verbatim (jeda antarkalimat otomatis tepat ~0.85 dtk ≤ 2.0 dtk, nol overlap!) ──
  let tCursor = 0.5;
  for (const text of S04_TEXTS) {
    const tEnd = b.line('narrator', tCursor, text, 15.8);
    tCursor = +(tEnd + 0.85).toFixed(2);
  }

  // ── 8 Cut Kamera Kontinu Tersinkron ke `NW_S04_T` ──
  const shots: Array<[number, string, number]> = [
    [0.0, '4.1 Tiga Sumber Energi (Skala 1:1)', 32],
    [NW_S04_T.s41End, '4.2 Baterai EV 500 KG & 0,9 MJ/kg', 32],
    [NW_S04_T.s42End, '4.3 Tangki 50 L (37 KG) & Grafik 50× (45 MJ/kg)', 36],
    [NW_S04_T.s43End, '4.4 Macro Kuantum: Reaksi Kimia Elektron', 52],
    [NW_S04_T.s44End, '4.5A Slow-Mo Fisi Inti Uranium-235', 52],
    [NW_S04_T.s45FissionEnd, '4.5B Whip-Tilt Kolom 82.000.000 MJ/kg', 24],
    [NW_S04_T.s45End, '4.6 Macro Pelet 10g → 1 Ton Batu Bara & Drum Bensin', 82],
    [NW_S04_T.s46End, '4.7 Crane 3 Jalur Uji Efisiensi (→ Scene 5)', 24],
  ];
  for (let i = 0; i < shots.length; i++) {
    const [t0, label, focal] = shots[i];
    const t1 = i + 1 < shots.length ? shots[i + 1][0] : S04_DUR;
    b.shot(t0, {
      label,
      focal,
      aperture: 16,
      keys: [
        pt(t0, W(0, 3, 8), W(0, 1.4, 0), 'cubicInOut'),
        pt(t1, W(0.5, 3, 8), W(0, 1.4, 0), 'cubicInOut'),
      ],
    });
  }

  const proj = b.build(S04_DUR, {
    aspect: '16:9',
    mood: 'frontier',
    workEye: W(-3.5, 4.2, 8.5),
    workTarget: W(0, 1.5, 0),
    summary:
      'Scene 4 ("Adu Kepadatan Energi: Baterai vs Bensin vs Nuklir", 04:00–05:30, 16:9, 100% 3D Studio Act 2): perbandingan 1:1 baterai EV 144 sel 500 KG (0,9 MJ/kg), tangki bensin 50 L 37 KG 3 menit (45 MJ/kg — 50× baterai), simulasi kuantum reaksi kimia vs fisi inti Uranium-235 (82.000.000 MJ/kg menembus atap), skala 1:1 pelet 10g vs 1 ton batu bara & 24 drum bensin, serta 3 jalur uji efisiensi hologram menuju Scene 5.',
  });
  proj.cinematography.guides = 'none';
  applyScene04Cameras(proj);
  return proj;
}
