/**
 * gm_02/drillingBlastingDoc.ts — Dokumenter Engineering 100% 3D (9:16 Portrait Ultrawide, Low Blur f/16):
 *   "Bagaimana Proses Blasting di Tambang Bekerja? · Mengapa Batuan di Tambang Harus Diledakkan?"
 *
 * Prinsip Sinematografi & Kontinuitas Fisik:
 *   • 100% 3D VISUALIZATION (0% Animasi 2D): Seluruh konsep geologi, penetrasi mata bor tricone 6,8 m, kolom peledak
 *     emulsi & pengunci stemming, rambatan gelombang kejut & retakan batuan, 3 kelas ukuran fragmentasi + oversize,
 *     kompresi suspensi truk, hingga stasiun seismograf ditampilkan langsung pada objek 3D di dunia tambang.
 *   • CUT HANYA SAAT TIME SHIFT (5 Long-Take Kontinu selama 2m 23s / 142.5 dtk): Setiap adegan berjalan terus-menerus
 *     tanpa potongan kamera di tengah aksi; perpindahan shot hanya terjadi saat lompatan waktu operasional.
 *   • 100% EASE-OUT CAMERA (`cubicOut`): Seluruh keyframe kamera menggunakan kurva `cubicOut` (tanpa `sineInOut` / `cubicInOut`).
 */
import * as THREE from 'three';
import { SceneBuilder, type TK } from '../filmKit';
import { actorVisibility } from '../../sim/filmAnimators';
import { makeCurve, type RigmoProject } from '../rigmoFormat';
import {
  registerOverlay,
  type OverlayDraw,
  type OverlayProject,
} from '../filmOverlay';
import {
  GM02_T,
  GM02_HOLES,
  GM02_BENCH,
  BENCH_A_Y,
  FLOOR_Y,
  truckPose,
  mineGround,
  GM02_CHG,
  holeDelayMs,
  holeDetTime,
  HOLE_DELAY_MAX,
  BLAST_SLOWMO,
  type BlastHoleSpec,
  GM02_CUT1,
  GM02_SKIPS,
  gm02FilmToSim,
  gm02SimToFilm,
} from '../../sim/goldMine';

export const GM02_ID = 'gm02_blasting_3d';
type V3 = [number, number, number];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeOutCubic = (x: number) => {
  const t = clamp01(x);
  return 1 - Math.pow(1 - t, 3);
};
function fadeWindow(t: number, t0: number, t1: number, fi = 0.35, fo = 0.35) {
  return Math.min(easeOutCubic((t - t0) / fi), easeOutCubic((t1 - t) / fo));
}



/** Bidik tetap di atas tanah (+1.3 m). */
function aboveGround(e: V3): V3 {
  const g = mineGround(e[0], e[2]);
  return [e[0], Math.max(e[1], g + 1.3), e[2]];
}

/**
 * Jalur kamera kontinu: waypoint [detik, mata, bidikan] → spline Hermite berbasis waktu (tangen = beda pusat berbobot waktu,
 * kecepatan kontinu di tiap waypoint — tanpa berhenti-mulai) lalu disampel tiap `dt` detik sebagai key linear.
 */
function camPath(wps: Array<[number, V3, V3]>, dt = 1 / 6): TK[] {
  const n = wps.length;
  const tan = (k: 1 | 2, i: number): V3 => {
    const p = (j: number) => wps[Math.max(0, Math.min(n - 1, j))];
    const a = p(i - 1);
    const c = p(i + 1);
    const span = Math.max(1e-6, c[0] - a[0]);
    return [0, 1, 2].map((d) => (c[k][d] - a[k][d]) / span) as V3;
  };
  const herm = (i: number, t: number, k: 1 | 2): V3 => {
    const A = wps[i];
    const B = wps[i + 1];
    const h = B[0] - A[0];
    const s = (t - A[0]) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1;
    const h10 = s3 - 2 * s2 + s;
    const h01 = -2 * s3 + 3 * s2;
    const h11 = s3 - s2;
    const mA = tan(k, i);
    const mB = tan(k, i + 1);
    return [0, 1, 2].map((d) => h00 * A[k][d] + h10 * h * mA[d] + h01 * B[k][d] + h11 * h * mB[d]) as V3;
  };
  const keys: TK[] = [];
  const t0 = wps[0][0];
  const t1 = wps[n - 1][0];
  for (let t = t0; t <= t1 + 1e-6; t += dt) {
    const tt = Math.min(t, t1);
    let i = 0;
    while (i < n - 2 && tt > wps[i + 1][0]) i++;
    keys.push({ at: tt, mode: 'point', eye: aboveGround(herm(i, tt, 1)), target: herm(i, tt, 2), curve: 'linear' });
  }
  return keys;
}

/** camPath dengan waypoint ber-detik SIM tetapi disampel dalam detik FILM (melintasi jendela pangkas tanpa lonjakan kecepatan). */
function camPathFilm(wps: Array<[number, V3, V3]>, dt = 1 / 6): TK[] {
  return camPath(wps.map(([t, e, g]) => [gm02SimToFilm(t), e, g] as [number, V3, V3]), dt).map((k) => ({ ...k, at: gm02FilmToSim(k.at) }));
}

/* ═══════════════════════ BUILDER PROYEK UTAMA `buildGM02Blasting` ═══════════════════════ */
export function buildGM02Blasting(): RigmoProject {
  const b = new SceneBuilder(
    GM02_ID,
    'Drilling & Blasting · Mengapa Batuan di Tambang Harus Diledakkan?',
    { lines: {} }
  );
  // Semua angka di file ini = detik SIM; ekor shot 1 dipangkas → detik film dipetakan (cut langsung ke shot 2).
  b.warp = gm02SimToFilm;

  /* ── 1) KOREOGRAFI PERSONEL ENGINEERING & BLASTING BER-APD LENGKAP (Hard Hat, Visor, High-Vis Vest, Safety Boots) ── */
  b.actor('raka', 'mine_eng', 'Ir. Raka (Lead Blast Engineer)', -77.5, -34.0, 20, 'idle', 'focus', 0, BENCH_A_Y);
  b.actor('budi', 'mine_crew', 'Budi (Blasting Specialist)', -79.0, -35.5, 25, 'idle', 'focus', 0, BENCH_A_Y);
  // Sari (inspektur lantai pit): menunggu di luar zona di sisi utara lantai pit, masuk frame saat inspeksi muckpile
  b.actor('sari', 'mine_geo', 'Sari (Geotechnical Engineer)', -30.0, 22.0, -160, 'idle', 'focus', 0, FLOOR_Y);
  // Sari di bibir pit timur (stasiun seismograf) untuk shot 6 — aktor terpisah (tidak ada teleport antar time-shift)
  b.actor('sari_rim', 'mine_geo', 'Sari (Geotechnical Engineer)', 117.2, -34.6, -108, 'idle', 'focus', 0, 0.0);

  // SHOT 2 (22.0 .. 46.0 s): Ir. Raka memeriksa pola 20 lubang bor & kemiringan bench lingkaran -7.5 m
  b.move('raka', 21.6, -72.0, -14.8, 22, BENCH_A_Y);
  b.move('raka', 23.0, -70.4, -12.6, 18, BENCH_A_Y);
  b.act('raka', 25.0, 'inspect', 'focus', -10);
  b.act('raka', 28.0, 'point', 'focus', 8);
  // Mundur ke sisi aman pelataran bench saat DR 01 bergerak maju ke lubang berikutnya
  b.move('raka', 37.5, -74.8, -17.5, 32, BENCH_A_Y);

  // SHOT 3 (46.0 .. 68.0 s): Ir. Raka & Budi memeriksa stemming + trunkline, lalu berjalan menuju LV 12 & naik kabin (55.2 s)
  b.move('raka', 45.8, -71.0, -13.2, 24, BENCH_A_Y);
  b.move('budi', 45.8, -72.4, -11.6, 35, BENCH_A_Y);
  b.act('budi', 47.4, 'inspect', 'focus', 6);
  b.act('raka', 48.6, 'point', 'focus', -8);
  b.move('raka', 52.2, -71.6, -22.2, -140, BENCH_A_Y);
  b.move('budi', 52.4, -74.0, -22.6, -120, BENCH_A_Y);
  // Saat t = 55.2 s, operator kabin `opLv12` (`VehicleRider`) mengambil alih animasi buka pintu & masuk ke kursi kemudi LV 12!
  // ke pintu LV 12: Raka sisi kemudi (kanan, RHD) — operator kabin `opLv12` mengambil alih animasi naik di t = 55.2;
  // Budi masuk dari pintu penumpang (sisi jauh kamera)
  b.move('raka', 55.1, -70.9, -23.1, -115, BENCH_A_Y);
  b.move('budi', 55.5, -73.8, -24.6, 75, BENCH_A_Y);

  // SHOT 4: setelah debu menipis, Sari berjalan masuk dari sisi utara lantai pit (−15.5 m) ke kaki muckpile & bongkahan oversize
  b.move('sari', 78.0, -30.0, 22.0, -160, FLOOR_Y); // berdiri menunggu sampai t = 78 (jalan dimulai dari key sebelumnya)
  b.move('sari', 88.4, -36.4, 7.6, -100, FLOOR_Y);
  b.act('sari', 88.6, 'inspect', 'focus', -8);
  b.act('sari', 91.0, 'point', 'focus', 10);
  b.move('sari', 92.4, -36.4, 7.6, -100, FLOOR_Y);
  // SHOT 5: menjauh ke posisi pengawas aman di luar radius ayun excavator
  b.move('sari', 112.0, -20.0, 21.0, -125, FLOOR_Y);

  // SHOT 6: kru ROM pad (y = +6 m). Spotter di KANAN lubang crusher (sisi +x, dari kursi sopir yang mundur) memberi aba-aba.
  const PAD_Y = 6.0;
  b.actor('spotter', 'mine_crew', 'Spotter ROM Pad', 211.8, -27.2, -146, 'fold', 'focus', 0, PAD_Y);
  b.act('spotter', 128.6, 'point', 'focus', 10); // tunjuk posisi parkir saat truk memutar
  b.act('spotter', 131.6, 'fold', 'focus', 0);
  b.act('spotter', 133.4, 'wave', 'focus', 0); // "terus mundur..."
  b.move('spotter', 135.2, 211.8, -27.2, -125, PAD_Y);
  b.act('spotter', 135.4, 'wave', 'focus', 0);
  b.move('spotter', 137.0, 211.8, -27.2, -100, PAD_Y);
  b.act('spotter', 137.9, 'handsUp', 'focus', 0); // STOP
  b.sfx(137.9, 'whistle', 0.7);
  b.act('spotter', 139.6, 'point', 'focus', -15); // tunjuk mulut hopper saat bak naik
  b.act('spotter', 142.5, 'fold', 'focus', 0);
  // pekerja lain lalu-lalang di pad (jauh dari jalur truk)
  b.actor('wkA', 'mine_crew', 'Kru ROM Pad', 225.0, -54.0, 0, 'idle', 'focus', 0, PAD_Y);
  b.move('wkA', 139.0, 225.0, -36.0, 0, PAD_Y);
  b.move('wkA', 146.0, 216.8, -31.2, -58, PAD_Y);
  b.act('wkA', 146.3, 'inspect', 'focus', -6); // memeriksa bongkahan oversize
  b.actor('wkB', 'mine_eng', 'Pengawas ROM Pad', 190.0, -59.0, 90, 'idle', 'focus', 0, PAD_Y);
  b.move('wkB', 143.0, 214.0, -59.0, 90, PAD_Y);
  b.move('wkB', 148.0, 220.0, -55.0, 50, PAD_Y);

  // SHOT 6: Sari memeriksa seismograf di bibir timur pit
  b.act('sari_rim', 129.0, 'inspect', 'focus', -12);

  /* ── 2) SINEMATOGRAFI — tiap shot 4 tahap: GAMBARAN BESAR → SOROT OBJEK/PROSES → PERSPEKTIF LAIN (kamera terus bergerak)
   *       → KEMBALI KE GAMBARAN BESAR (reset mata penonton) → cut. Jalur = spline Hermite berbasis waktu (kecepatan kontinu). ── */

  // ══ SHOT 1 (0 .. 13.5 s) — HOOK: gigi bucket EX 03 menempel di muka batuan utuh, lengan bergetar tak mampu menggali ══
  b.shot(GM02_T.shot1Start, {
    label: 'Shot 1 · Hook: Bucket Tertahan Batuan Keras',
    focal: 20,
    aperture: 16,
    jolts: [
      [2.4, 0.05, 16],
      [5.0, 0.045, 16],
      [10.6, 0.05, 16],
    ],
    keys: camPath([
      // 1) gambaran besar: excavator mungil di depan dinding bench raksasa
      [0.0, [-33.0, -3.5, -23.0], [-57.0, -11.5, -1.0]],
      // 2) sorot: dolly cepat ke gigi bucket yang menekan batuan
      [1.1, [-44.5, -9.0, -12.5], [-59.5, -12.2, -1.0]],
      [2.4, [-56.0, -11.0, -5.4], [-60.6, -12.3, -0.8]],
      [3.6, [-55.2, -13.6, -3.2], [-60.5, -11.6, -0.6]],
      // 3) perspektif lain: kamera berputar di sekitar lengan saat mencoba lapisan atas & menggaruk
      [5.0, [-54.2, -12.4, 2.0], [-61.2, -10.5, -0.5]],
      [6.8, [-53.4, -7.2, 3.0], [-61.6, -10.2, -0.5]],
      [8.4, [-50.6, -7.6, -3.8], [-61.0, -11.4, -0.8]],
      [10.0, [-55.4, -14.5, -5.6], [-59.8, -14.0, -1.0]],
      [11.6, [-54.2, -14.0, -7.2], [-59.7, -13.6, -1.0]],
      // 4) kembali ke gambaran besar: alat menyerah & mulai mundur → cut ke shot 2 (pola lubang dari atas)
      [12.6, [-46.0, -11.0, -13.0], [-55.5, -12.5, -1.0]],
      [13.5, [-38.0, -7.5, -18.5], [-56.5, -11.5, 0.0]],
    ]),
  });

  // ══ SHOT 2 (22 .. 46 s) — Pola lubang bench → mata bor menembus batuan (CUTAWAY penampang) → rig pindah lubang ══
  b.shot(GM02_T.shot2Start, {
    label: 'Shot 2 · Pengeboran Blasthole (Cutaway Penampang)',
    focal: 21,
    aperture: 16,
    keys: camPath([
      // 1) gambaran besar dari ATAS: blueprint desain pola 20 lubang (burden, spacing, free face)
      [22.0, [-71.6, 27.0, -4.2], [-71.6, -7.5, 0.0]],
      [24.2, [-70.6, 23.5, -8.5], [-70.0, -7.5, -0.4]],
      // 2) sorot: menukik ke kepala bor & mata bor menyentuh collar
      [25.4, [-61.5, -2.6, -8.0], [-66.7, -7.2, -0.8]],
      [26.6, [-60.4, -6.2, 2.8], [-66.7, -7.6, -0.6]],
      // 3) perspektif lain: potongan penampang terbuka — kamera turun mengikuti mata bor sampai 6,8 m
      [28.0, [-56.8, -9.6, 3.2], [-66.6, -9.4, 0.0]],
      [31.0, [-57.2, -11.2, 1.6], [-66.6, -10.9, -0.2]],
      [34.0, [-56.6, -12.8, -0.2], [-66.6, -12.7, -0.4]],
      [36.4, [-59.8, -14.6, 1.8], [-66.6, -12.6, -0.5]],
      [38.4, [-58.4, -5.6, 5.6], [-66.6, -8.2, -0.4]],
      // 4) kembali ke gambaran besar: rig merayap ke lubang berikutnya
      [40.6, [-51.0, -3.0, -15.0], [-67.5, -7.4, 1.0]],
      [46.0, [-47.0, 2.5, -20.5], [-70.0, -7.8, 3.5]],
    ]),
  });

  // ══ SHOT 3–4 (46 .. 94 s, satu kamera kontinu; jeda hening 65.6–68.6 dipangkas) — Pengisian → evakuasi → hitung mundur
  //    → detonasi 4 baris → debu mereda → inspeksi fragmentasi ══
  b.shot(GM02_T.shot3Start, {
    label: 'Shot 3 · Pengisian, Evakuasi & Detonasi Sekuensial',
    focal: 20,
    aperture: 16,
    jolts: [
      [GM02_T.blast0 + 0.08, 0.16, 7],
      [GM02_T.blast0 + 0.5, 0.2, 6.5],
      [GM02_T.blast0 + 0.92, 0.18, 6],
      [GM02_T.blast0 + 1.34, 0.15, 5.5],
    ],
    keys: camPathFilm([
      // 1) gambaran besar dari ATAS: rencana pengisian 20 lubang (MMU parkir di samping lubang A3)
      [46.0, [-71.6, 26.5, -4.4], [-71.6, -7.5, 0.0]],
      [47.8, [-70.2, 20.0, -7.5], [-69.6, -7.5, -0.5]],
      // 2) sorot: penampang lubang A3 — primer turun, emulsi dipompa dari dasar, stemming dituang
      [49.0, [-56.8, -9.4, 3.2], [-66.6, -9.4, 0.0]],
      [51.0, [-57.0, -11.6, 1.8], [-66.6, -12.0, -0.2]],
      [53.0, [-56.6, -12.0, 0.4], [-66.6, -11.2, -0.4]],
      [54.6, [-57.2, -9.8, 1.6], [-66.6, -9.4, -0.3]],
      [55.9, [-58.4, -5.6, 5.6], [-66.6, -8.2, -0.4]],
      // 3) perspektif lain: kembali ke ATAS — jaringan tunda dirangkai lubang demi lubang (pola V), kru & unit keluar
      [57.2, [-71.8, 24.5, -5.5], [-71.6, -7.5, 0.2]],
      [60.0, [-72.8, 25.8, -3.0], [-71.6, -7.5, 0.4]],
      [62.8, [-73.4, 24.8, -1.2], [-71.4, -7.5, 0.6]],
      // 4) gambaran besar: bench terisi & steril → kamera terus mundur ke jarak aman, sirene hitung mundur
      [64.4, [-50.0, 6.0, -30.0], [-70.0, -8.0, -1.0]],
      [65.6, [-40.0, 6.5, -34.5], [-69.0, -8.5, -1.0]],
      [69.4, [-27.0, 5.0, -37.0], [-66.0, -9.0, -0.5]],
      [70.6, [-31.0, 9.0, -33.0], [-68.0, -8.5, 0.0]],
      // 5) sorot: dari ATAS-miring — urutan detonasi per lubang (slow-motion ×10) sesuai jaringan tunda
      [71.3, [-55.0, 21.0, -21.0], [-71.0, -7.5, 0.0]],
      [73.4, [-54.0, 17.5, -17.5], [-70.0, -8.0, 0.5]],
      [74.8, [-38.0, 3.0, -24.0], [-61.0, -10.0, 1.0]],
      // 6) perspektif lain: menyapu menembus debu dari selatan ke utara muckpile
      [77.0, [-29.0, -7.5, -17.0], [-55.0, -12.0, 0.0]],
      [80.5, [-31.0, -9.5, 2.0], [-52.0, -13.0, 1.0]],
      [84.0, [-30.5, -12.0, 12.5], [-41.0, -14.3, 5.8]],
      [88.0, [-33.5, -12.8, 12.0], [-41.5, -14.6, 6.0]],
      // 7) kembali ke gambaran besar muckpile
      [91.0, [-26.0, -8.0, 18.0], [-52.0, -12.5, 0.0]],
      [94.0, [-20.0, -4.0, 22.0], [-55.0, -11.5, -2.0]],
    ]),
  });

  // ══ SHOT 5 (94 .. 125 s) — EX 03 gali muckpile & muat HT 09 → truk berangkat ══
  b.shot(GM02_T.shot5Start, {
    label: 'Shot 5 · Penggalian Muckpile & Pemuatan',
    focal: 20,
    aperture: 16,
    keys: camPath([
      // 1) gambaran besar
      [94.0, [-18.0, -5.0, 15.0], [-44.0, -13.0, -3.0]],
      // 2) sorot: bucket menembus muckpile
      [97.4, [-41.5, -9.8, 8.0], [-48.8, -13.8, -0.5]],
      [100.0, [-43.0, -10.8, 6.5], [-48.8, -14.0, -0.5]],
      // 3) perspektif lain: di atas bak truk saat curah, lalu memutari pasangan alat
      [102.5, [-33.5, -3.5, -16.0], [-41.5, -11.5, -6.5]],
      [105.5, [-29.5, -6.5, -8.0], [-42.0, -12.0, -4.0]],
      [109.0, [-37.0, -7.0, -19.0], [-42.0, -12.5, -5.0]],
      [112.5, [-47.0, -8.5, -17.0], [-41.5, -12.5, -6.0]],
      // 4) truk 1 tancap gas → kamera mengejar menanjak ramp, truk 2 mundur ke titik muat → gambaran besar pit
      [114.2, [-30.0, -3.0, -1.0], [-37.0, -14.0, -9.0]],
      [115.6, [-20.0, -6.0, -6.0], [-30.0, -14.5, -12.0]],
      [116.8, [-9.0, -8.0, -12.0], [-17.0, -14.5, -21.0]],
      [117.9, [2.0, -8.0, -22.0], [-3.0, -14.0, -34.0]],
      [119.0, [11.0, -6.0, -31.0], [15.0, -12.0, -42.0]],
      [120.0, [22.0, -3.0, -35.0], [30.0, -10.0, -43.0]],
      // 5) berbalik ke area muat: HT 11 mundur ke titik muat, HT 14 maju antre
      [122.5, [26.0, 9.0, -30.0], [-22.0, -13.0, -12.0]],
      [125.0, [18.0, 12.0, -24.0], [-36.0, -13.5, -8.0]],
    ]),
  });

  // ══ SHOT 6 (125 .. 154 s) — Curah ke crusher → seismograf di bibir pit → panorama penutup ══
  b.shot(GM02_T.shot6Start, {
    label: 'Shot 6 · Crusher, Seismograf & Penutup',
    focal: 20,
    aperture: 16,
    keys: camPath([
      // 1) gambaran besar ROM pad: HT 09 muncul di pucuk tanjakan → belok kanan → kiri → mundur dipandu spotter
      [125.0, [186.0, 17.0, -46.0], [196.0, 6.0, -38.0]],
      [130.0, [188.0, 16.0, -52.0], [204.0, 6.0, -38.0]],
      [134.5, [193.0, 15.0, -47.0], [206.0, 6.0, -30.0]],
      // 2) sorot: bak terangkat & bijih tercurah ke mulut crusher (ukuran celah vs fragmen)
      [139.0, [199.0, 12.5, -39.0], [206.0, 5.0, -23.0]],
      [142.0, [202.0, 11.5, -37.5], [206.0, 4.0, -21.5]],
      // 3) perspektif lain: sisi seberang — mantel meremukkan batu; mundur memperlihatkan HT 11 antre di tepi pad
      [144.6, [216.0, 11.0, -36.0], [205.5, 3.5, -22.0]],
      [147.0, [223.0, 14.0, -37.0], [205.0, 5.0, -27.0]],
      [150.0, [198.0, 38.0, -90.0], [150.0, -2.0, -40.0]],
      // 4) kembali ke gambaran besar: panorama pit dari ketinggian (hero shot penutup)
      [154.0, [75.0, 48.0, -78.0], [-25.0, -9.0, 0.0]],
    ]),
  });

  /* ── 3) EFEK SUARA FISIK SINKRON (Tanpa Audio Palsu) ── */
  b.sfx(4.9, 'impact', 0.65);
  b.sfx(10.2, 'impact', 0.68);
  b.sfx(24.2, 'tap', 0.55);
  b.sfx(GM02_T.blastSignal, 'gunCock', 0.55);
  b.sfx(GM02_T.blast0, 'thunder', 1.0);
  b.sfx(GM02_T.blast0 + 0.42, 'thunder', 0.96);
  b.sfx(GM02_T.blast0 + 0.84, 'thunder', 0.92);
  b.sfx(GM02_T.blast0 + 1.26, 'thunder', 0.88);
  b.sfx(GM02_T.loadStart + 5.4, 'impact', 0.82);
  b.sfx(GM02_T.pass2Start + 5.4, 'impact', 0.85);
  b.sfx(GM02_T.crusherDump0 + 1.4, 'impact', 0.88);

  const proj = b.build(GM02_T.shot6End, {
    aspect: '9:16',
    mood: 'frontier',
    workEye: [-18, 12, -46],
    workTarget: [-62, -8.5, 0],
    summary:
      'Dokumenter engineering 100% 3D 9:16 (2m 23s, 5 shot kontinu hanya potong saat time shift, kamera murni ease-out, fisika kendaraan Playtest 120 Hz): mengapa batuan keras tambang harus diledakkan, perencanaan bench lingkaran, pengeboran tricone 6,8 m, pengisian peledak & stemming 3D, detonasi 4 baris sekuensial, inspeksi fragmentasi, penggalian bebas kolisi, curah crusher, dan pemantauan seismograf.',
  });

  // Pastikan 100% seluruh kurva keyframe pada semua track kamera adalah Ease-Out (`cubicOut`)!
  proj.cinematography.guides = 'none';
  const easeOutCurve = makeCurve('cubicOut');
  for (const cam of proj.cinematography.cameras) {
    cam.lensKeys?.forEach((k) => (k.curve = { ...easeOutCurve }));
    cam.opticsKeys?.forEach((k) => (k.curve = { ...easeOutCurve }));
    cam.shakeKeys?.forEach((k) => (k.curve = { ...easeOutCurve }));
  }

  actorVisibility.set(GM02_ID, (id, sec) => {
    sec = gm02FilmToSim(sec);
    if (id === 'raka') return sec < GM02_T.pickupBoard0; // sudah di kabin (operator kabin)
    if (id === 'budi') return sec < GM02_T.pickupBoard0 + 0.5;
    if (id === 'sari') return sec >= 60.0 && sec < GM02_T.shot6Start; // sudah menunggu di lantai utara sebelum kamera mundur
    if (id === 'spotter' || id === 'wkA' || id === 'wkB') return sec >= GM02_T.shot6Start;
    if (id === 'sari_rim') return false; // seismograf dipindah ke shot 4 (overlay rekaman)
    return true;
  });
  return proj;
}

/* ═══════════════════════ TELEMETRI HUD 3D RINGKAS & SUBTITLE NARASI BAHASA INDONESIA ═══════════════════════ */
interface SubtitleCue {
  t0: number;
  t1: number;
  text: string;
}

const SUBTITLES: SubtitleCue[] = [
  // Shot 1 (0..13.5s)
  {
    t0: 0.4,
    t1: 4.6,
    text: 'Bayangkan excavator 70 ton harus menggali dinding batuan tambang yang menyatu dan sangat keras.',
  },
  {
    t0: 4.8,
    t1: 9.6,
    text: 'Gigi bucket tertahan di batuan utuh—tenaga hidrolik saja tidak mampu memecahnya.',
  },
  {
    t0: 9.8,
    t1: 13.3,
    text: 'Karena itu batuan dipecah secara terkendali dengan Drilling & Blasting.',
  },

  // Shot 2 (22..46s)
  {
    t0: 22.3,
    t1: 28.6,
    text: 'Engineer merancang pola 20 lubang bor berjarak presisi di atas bench melingkar sesuai struktur geologi.',
  },
  {
    t0: 28.8,
    t1: 37.4,
    text: 'Mesin Blasthole Drill memutar mata bor tricone dan menembus batuan keras hingga kedalaman 6,8 meter.',
  },
  {
    t0: 37.6,
    t1: 45.6,
    text: 'Setiap lubang selesai meninggalkan silinder borehole vertikal, lalu rig merayap ke titik bor berikutnya.',
  },

  // Shot 3 (46..68s)
  {
    t0: 46.3,
    t1: 54.8,
    text: 'Truk MMU mengisi kolom peledak di dasar lubang, ditutup lapisan stemming pengunci energi dan jalur tunda.',
  },
  {
    t0: 55.0,
    t1: 61.8,
    text: 'Setelah rangkaian inisiasi terpasang, seluruh kru naik ke kendaraan dan meninggalkan area bench.',
  },
  {
    t0: 62.0,
    t1: 65.5,
    text: 'Seluruh unit dan personel wajib berada di luar radius pengamanan sebelum peledakan dimulai.',
  },

  // Shot 4 (68..94s)
  {
    t0: 68.7,
    t1: 75.5,
    text: 'Inisiasi beruntun empat baris melepaskan gelombang tekanan tinggi yang meretakkan dan mendorong batuan ke free-face.',
  },
  {
    t0: 75.8,
    t1: 84.4,
    text: 'Seismograf di bibir pit merekam getaran tiap lubang yang meledak bergiliran—nilai PPV tetap di bawah batas izin.',
  },
  {
    t0: 84.7,
    t1: 93.6,
    text: 'Tim geoteknik memeriksa keamanan lereng, distribusi fragmen target, serta bongkahan oversize di kaki tumpukan.',
  },

  // Shot 5 (94..120s)
  {
    t0: 94.3,
    t1: 102.5,
    text: 'Kini batuan hasil blasting mudah digali—bucket menembus muckpile dan terisi penuh dalam sekali ayun.',
  },
  {
    t0: 102.8,
    t1: 113.8,
    text: 'Boom diangkat tinggi melewati dinding bak Haul Truck, mencurahkan muatan yang menekan suspensi sasis.',
  },
  {
    t0: 114.1,
    t1: 124.6,
    text: 'Truk penuh langsung tancap gas mendaki ramp, sementara truk berikutnya mundur ke posisi muat.',
  },

  // Shot 6 (125..154s)
  {
    t0: 125.4,
    t1: 135.8,
    text: 'Di ROM Pad, truk memutar lalu mundur perlahan dipandu spotter sampai tepat di bibir hopper crusher.',
  },
  {
    t0: 136.3,
    t1: 145.2,
    text: 'Di ROM Pad, bijih dicurahkan ke Primary Gyratory Crusher—fragmen 0,4–0,8 m langsung lolos celah peremuk.',
  },
  {
    t0: 145.5,
    t1: 152.0,
    text: 'Fragmentasi yang tepat membuat crusher tidak macet, sementara truk berikutnya sudah antre—tambang terus berjalan.',
  },
];


/* ═══════════════════════ INFOGRAFIS 3D-TERPROYEKSI: DESAIN POLA, PENGISIAN, JARINGAN TUNDA, DETONASI, SEISMOGRAF ═══════════════════════ */
const FONT = '"Segoe UI", Inter, Arial, sans-serif';
/** bongkahan oversize di ROM pad dekat hopper (harus sama dengan goldMine) */
const OVERSIZE_CRUSH: [number, number, number] = [214.2, 6.95, -29.6];
const _pv2 = new THREE.Vector3();
function P(project: OverlayProject, x: number, y: number, z: number) {
  return project(_pv2.set(x, y, z));
}
/** id lubang ala blast-plan: baris A–D (A = free-face), kolom 1–5 */
const holeId = (h: BlastHoleSpec) => `${'ABCD'[h.row]}${h.col + 1}`;
/** induk jaringan tunda (pola V): kolom bergerak ke arah kolom tengah, kolom tengah ke baris depan */
function tieParent(h: BlastHoleSpec): BlastHoleSpec | null {
  if (h.col !== 2) return GM02_HOLES[h.row * 5 + (h.col < 2 ? h.col + 1 : h.col - 1)];
  if (h.row > 0) return GM02_HOLES[(h.row - 1) * 5 + 2];
  return null;
}
function tieAt(h: BlastHoleSpec) {
  return GM02_CHG.tieNet0 + (holeDelayMs(h) / HOLE_DELAY_MAX) * (GM02_CHG.tieNet1 - GM02_CHG.tieNet0 - 0.8);
}
/** warna waktu tunda 0 → max: biru → kuning → merah */
function delayColor(ms: number, a = 1) {
  const u = clamp01(ms / HOLE_DELAY_MAX);
  const stops: Array<[number, number, number]> = [
    [56, 189, 248],
    [250, 204, 21],
    [239, 68, 68],
  ];
  const k = u < 0.5 ? 0 : 1;
  const f = u < 0.5 ? u / 0.5 : (u - 0.5) / 0.5;
  const c = stops[k].map((v, i) => Math.round(v + (stops[k + 1][i] - v) * f));
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}
function pill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, sc: number, bg: string, fg: string, size = 11) {
  ctx.font = `800 ${Math.round(size * sc)}px ${FONT}`;
  const tw = ctx.measureText(text).width;
  const ph = Math.round((size + 7) * sc);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x - tw / 2 - 6 * sc, y - ph / 2, tw + 12 * sc, ph, ph / 2);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
}
function titleCard(ctx: CanvasRenderingContext2D, w: number, h: number, sc: number, a: number, title: string, sub: string, accent: string, yFrac = 0.14) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  const cw = Math.round(400 * sc);
  const ch = Math.round(58 * sc);
  const x = w / 2 - cw / 2;
  const y = h * yFrac;
  ctx.fillStyle = 'rgba(9, 13, 20, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, cw, ch, 7 * sc);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(x, y, cw, Math.round(3 * sc));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `900 ${Math.round(17 * sc)}px ${FONT}`;
  ctx.fillText(title, w / 2, y + 10 * sc);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 ${Math.round(10.5 * sc)}px ${FONT}`;
  ctx.fillText(sub, w / 2, y + 34 * sc);
  ctx.restore();
}
/** garis dimensi berpanah di bidang bench antara dua titik dunia */
function dimLine(ctx: CanvasRenderingContext2D, project: OverlayProject, a: [number, number, number], b: [number, number, number], label: string, sc: number, color: string, alpha: number) {
  const pa = P(project, ...a);
  const pb = P(project, ...b);
  if (!pa || !pb || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.6 * sc;
  ctx.setLineDash([5 * sc, 4 * sc]);
  ctx.beginPath();
  ctx.moveTo(pa.x, pa.y);
  ctx.lineTo(pb.x, pb.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const ang = Math.atan2(pb.y - pa.y, pb.x - pa.x);
  for (const [p, d] of [
    [pa, ang + Math.PI],
    [pb, ang],
  ] as Array<[{ x: number; y: number }, number]>) {
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - Math.cos(d - 0.4) * 8 * sc, p.y - Math.sin(d - 0.4) * 8 * sc);
    ctx.lineTo(p.x - Math.cos(d + 0.4) * 8 * sc, p.y - Math.sin(d + 0.4) * 8 * sc);
    ctx.closePath();
    ctx.fill();
  }
  pill(ctx, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2, label, sc, 'rgba(9,13,20,0.85)', color, 10);
  ctx.restore();
}

type PlanMode = 'design' | 'plan' | 'tie' | 'fire';
function drawPlan(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, project: OverlayProject, sc: number, mode: PlanMode, alpha: number) {
  if (alpha <= 0.01) return;
  const Y = BENCH_A_Y + 0.05;
  ctx.save();
  ctx.globalAlpha = alpha;
  const pxR = (hh: BlastHoleSpec, r: number) => {
    const c = P(project, hh.x, Y, hh.z);
    const e = P(project, hh.x + r, Y, hh.z);
    return c && e ? { c, r: Math.max(3, Math.hypot(e.x - c.x, e.y - c.y)) } : null;
  };
  // garis jaringan tunda
  if (mode === 'tie' || mode === 'fire') {
    for (const hh of GM02_HOLES) {
      const par = tieParent(hh);
      if (!par) continue;
      const g = mode === 'fire' ? 1 : clamp01((t - tieAt(hh)) / 0.35);
      if (g <= 0) continue;
      const a = P(project, par.x, Y, par.z);
      const b = P(project, hh.x, Y, hh.z);
      if (!a || !b) continue;
      const fired = mode === 'fire' && t >= holeDetTime(hh);
      ctx.strokeStyle = fired ? 'rgba(255,255,255,0.9)' : delayColor(holeDelayMs(hh), 0.95);
      ctx.lineWidth = (fired ? 3.2 : 2.6) * sc;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x + (b.x - a.x) * g, a.y + (b.y - a.y) * g);
      ctx.stroke();
    }
  }
  GM02_HOLES.forEach((hh, i) => {
    const pr = pxR(hh, 0.55);
    if (!pr) return;
    let pop = 1;
    if (mode === 'design') pop = easeOutCubic((t - (22.35 + i * 0.09)) / 0.3);
    if (pop <= 0.01) return;
    const R = pr.r * (0.6 + 0.4 * pop) * 1.25;
    const ms = holeDelayMs(hh);
    ctx.lineWidth = 2 * sc;
    if (mode === 'design') {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.95)';
      ctx.fillStyle = 'rgba(14, 165, 233, 0.25)';
    } else if (mode === 'plan') {
      const open = i === 2 && t < GM02_CHG.stem1;
      ctx.strokeStyle = open ? '#fbbf24' : 'rgba(248,250,252,0.9)';
      ctx.fillStyle = open ? 'rgba(251,191,36,0.25)' : 'rgba(234, 88, 12, 0.7)';
    } else if (mode === 'tie') {
      const on = t >= tieAt(hh);
      ctx.strokeStyle = on ? '#f8fafc' : 'rgba(248,250,252,0.5)';
      ctx.fillStyle = on ? delayColor(ms, 0.95) : 'rgba(30,41,59,0.6)';
    } else {
      const dt = t - holeDetTime(hh);
      const glow = dt >= 0 ? Math.max(0, 1 - dt / 0.6) : 0;
      ctx.strokeStyle = dt >= 0 ? `rgba(255,255,255,${0.5 + 0.5 * glow})` : delayColor(ms, 0.95);
      ctx.fillStyle = dt >= 0 ? `rgba(255, ${Math.round(200 + 55 * glow)}, ${Math.round(120 + 135 * glow)}, ${0.35 + 0.6 * glow})` : 'rgba(30,41,59,0.7)';
      if (glow > 0) {
        ctx.save();
        ctx.globalAlpha = alpha * glow;
        ctx.fillStyle = 'rgba(255, 220, 140, 0.55)';
        ctx.beginPath();
        ctx.arc(pr.c.x, pr.c.y, R * (1.6 + 1.6 * (1 - glow)), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.beginPath();
    ctx.arc(pr.c.x, pr.c.y, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // label
    if (mode === 'design' || mode === 'plan') {
      ctx.fillStyle = mode === 'design' ? '#e0f2fe' : '#fff7ed';
      ctx.font = `800 ${Math.round(9.5 * sc)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = alpha * pop;
      ctx.fillText(holeId(hh), pr.c.x, pr.c.y - R - 7 * sc);
      ctx.globalAlpha = alpha;
    } else if (mode === 'tie' ? t >= tieAt(hh) : true) {
      pill(ctx, pr.c.x, pr.c.y - R - 9 * sc, `${ms}`, sc, 'rgba(9,13,20,0.85)', mode === 'fire' && t >= holeDetTime(hh) ? '#ffffff' : delayColor(ms), 9);
    }
  });
  // dimensi burden & spacing + free face
  if (mode === 'design' || mode === 'plan') {
    const dA = easeOutCubic((t - (mode === 'design' ? 24.0 : 46.4)) / 0.5);
    const h0 = GM02_HOLES[2];
    const h1 = GM02_HOLES[7];
    const h3 = GM02_HOLES[3];
    const B = Math.hypot(h1.x - h0.x, h1.z - h0.z);
    const S = Math.hypot(h3.x - h0.x, h3.z - h0.z);
    const col = mode === 'design' ? '#7dd3fc' : '#fbbf24';
    dimLine(ctx, project, [h0.x, Y, h0.z + 1.2], [h1.x, Y, h1.z + 1.2], `BURDEN ${B.toFixed(1)} m`, sc, col, dA);
    dimLine(ctx, project, [h0.x + 1.3, Y, h0.z], [h3.x + 1.3, Y, h3.z], `SPACING ${S.toFixed(1)} m`, sc, col, dA);
    const fa = P(project, -64.2, Y, 0);
    const fb = P(project, -60.8, Y, 0);
    if (fa && fb && dA > 0.01) {
      ctx.globalAlpha = alpha * dA;
      ctx.strokeStyle = '#f87171';
      ctx.fillStyle = '#f87171';
      ctx.lineWidth = 3 * sc;
      ctx.beginPath();
      ctx.moveTo(fa.x, fa.y);
      ctx.lineTo(fb.x, fb.y);
      ctx.stroke();
      const ang = Math.atan2(fb.y - fa.y, fb.x - fa.x);
      ctx.beginPath();
      ctx.moveTo(fb.x + Math.cos(ang) * 6 * sc, fb.y + Math.sin(ang) * 6 * sc);
      ctx.lineTo(fb.x - Math.cos(ang - 0.5) * 12 * sc, fb.y - Math.sin(ang - 0.5) * 12 * sc);
      ctx.lineTo(fb.x - Math.cos(ang + 0.5) * 12 * sc, fb.y - Math.sin(ang + 0.5) * 12 * sc);
      ctx.closePath();
      ctx.fill();
      pill(ctx, fb.x, fb.y + 16 * sc, 'FREE FACE', sc, 'rgba(127,29,29,0.9)', '#fee2e2', 9.5);
    }
  }
  if (mode === 'tie' || mode === 'fire') {
    const h0 = GM02_HOLES[2];
    const c = P(project, h0.x, Y, h0.z);
    if (c) pill(ctx, c.x, c.y + 22 * sc, '★ INISIASI', sc, 'rgba(14,116,144,0.92)', '#ecfeff', 9.5);
  }
  ctx.restore();
  // legenda skala tunda
  if (mode === 'tie' || mode === 'fire') {
    const lw = Math.round(250 * sc);
    const lx = w / 2 - lw / 2;
    const ly = h * 0.765;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(9,13,20,0.82)';
    ctx.beginPath();
    ctx.roundRect(lx - 12 * sc, ly - 26 * sc, lw + 24 * sc, 56 * sc, 7 * sc);
    ctx.fill();
    const grad = ctx.createLinearGradient(lx, 0, lx + lw, 0);
    grad.addColorStop(0, delayColor(0));
    grad.addColorStop(0.5, delayColor(HOLE_DELAY_MAX / 2));
    grad.addColorStop(1, delayColor(HOLE_DELAY_MAX));
    ctx.fillStyle = grad;
    ctx.fillRect(lx, ly, lw, 8 * sc);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `700 ${Math.round(10 * sc)}px ${FONT}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('0 ms', lx, ly + 12 * sc);
    ctx.textAlign = 'right';
    ctx.fillText(`${HOLE_DELAY_MAX} ms`, lx + lw, ly + 12 * sc);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${Math.round(10.5 * sc)}px ${FONT}`;
    ctx.fillText(mode === 'tie' ? 'WAKTU TUNDA · POLA V · 42 ms/baris · 17 ms/kolom' : 'URUTAN DETONASI · SLOW-MOTION ×' + BLAST_SLOWMO, w / 2, ly - 19 * sc);
    ctx.restore();
  }
}

/** penggaris kedalaman di samping lubang 2 (cutaway) + label lapisan isi lubang */
function drawHoleRuler(ctx: CanvasRenderingContext2D, t: number, project: OverlayProject, sc: number, alpha: number, stage: 'drill' | 'charge', bitDepth: number) {
  if (alpha <= 0.01) return;
  const h2 = GM02_HOLES[2];
  const zr = h2.z + 0.62;
  ctx.save();
  ctx.globalAlpha = alpha;
  const top = P(project, h2.x, BENCH_A_Y, zr);
  const bot = P(project, h2.x, BENCH_A_Y - 6.8, zr);
  if (!top || !bot) {
    ctx.restore();
    return;
  }
  ctx.strokeStyle = 'rgba(248,250,252,0.9)';
  ctx.lineWidth = 2 * sc;
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(bot.x, bot.y);
  ctx.stroke();
  ctx.font = `700 ${Math.round(9.5 * sc)}px ${FONT}`;
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let d = 0; d <= 6; d++) {
    const p = P(project, h2.x, BENCH_A_Y - d, zr);
    if (!p) continue;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 9 * sc, p.y);
    ctx.stroke();
    ctx.fillText(`${d} m`, p.x + 12 * sc, p.y);
  }
  const pe = P(project, h2.x, BENCH_A_Y - 6.8, zr);
  if (pe) {
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('6,8 m', pe.x + 12 * sc, pe.y);
  }
  if (stage === 'drill') {
    const pb = P(project, h2.x, BENCH_A_Y - bitDepth, zr);
    if (pb) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(pb.x - 2 * sc, pb.y);
      ctx.lineTo(pb.x - 13 * sc, pb.y - 7 * sc);
      ctx.lineTo(pb.x - 13 * sc, pb.y + 7 * sc);
      ctx.closePath();
      ctx.fill();
      pill(ctx, pb.x - 52 * sc, pb.y, `${bitDepth.toFixed(1)} m`, sc, 'rgba(146,64,14,0.95)', '#fffbeb', 10.5);
    }
  } else {
    const C = GM02_CHG;
    const seg = (d0: number, d1: number, label: string, sub: string, color: string, a: number) => {
      if (a <= 0.01) return;
      const p0 = P(project, h2.x, BENCH_A_Y - d0, zr);
      const p1 = P(project, h2.x, BENCH_A_Y - d1, zr);
      if (!p0 || !p1) return;
      ctx.save();
      ctx.globalAlpha = alpha * a;
      ctx.strokeStyle = color;
      ctx.lineWidth = 5 * sc;
      ctx.beginPath();
      ctx.moveTo(p0.x + 38 * sc, p0.y);
      ctx.lineTo(p1.x + 38 * sc, p1.y);
      ctx.stroke();
      const my = (p0.y + p1.y) / 2;
      ctx.fillStyle = 'rgba(9,13,20,0.86)';
      ctx.font = `800 ${Math.round(11 * sc)}px ${FONT}`;
      const tw = Math.max(ctx.measureText(label).width, (ctx.font = `600 ${Math.round(9.5 * sc)}px ${FONT}`, ctx.measureText(sub).width));
      ctx.beginPath();
      ctx.roundRect(p0.x + 46 * sc, my - 17 * sc, tw + 18 * sc, 34 * sc, 5 * sc);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillRect(p0.x + 46 * sc, my - 17 * sc, 3 * sc, 34 * sc);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#f8fafc';
      ctx.font = `800 ${Math.round(11 * sc)}px ${FONT}`;
      ctx.fillText(label, p0.x + 55 * sc, my - 13 * sc);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = `600 ${Math.round(9.5 * sc)}px ${FONT}`;
      ctx.fillText(sub, p0.x + 55 * sc, my + 2 * sc);
      ctx.restore();
    };
    const colH = clamp01((t - (C.pump0 + 0.5)) / (C.pump1 - C.pump0 - 0.5)) * 4.5;
    const stemH = clamp01((t - C.stem0) / (C.stem1 - C.stem0)) * 2.25;
    seg(6.25, 6.65, '① PRIMER', 'Booster 400 g + detonator di dasar', '#ef4444', easeOutCubic((t - C.primer0 - 0.8) / 0.4));
    seg(6.8 - colH, 6.8, `② EMULSI ${colH.toFixed(1)} m`, 'Dipompa dari dasar · selang ditarik naik', '#f97316', easeOutCubic((t - C.pump0 - 0.4) / 0.4));
    seg(2.3 - stemH, 2.3, `③ STEMMING ${stemH.toFixed(1)} m`, 'Kerikil pengunci gas ledakan', '#22c55e', easeOutCubic((t - C.stem0) / 0.4));
  }
  ctx.restore();
}

/** panel rekaman seismograf (3 sumbu) dengan ledakan beruntun sesuai waktu tunda tiap lubang */
function drawSeismoPanel(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, sc: number, t0: number, t1: number) {
  const a = fadeWindow(t, t0, t1, 0.4, 0.4);
  if (a <= 0.01) return;
  const pw = Math.round(w - 48 * sc);
  const ph = Math.round(196 * sc);
  const px = Math.round(24 * sc);
  const py = Math.round(h * 0.47);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(8, 12, 19, 0.88)';
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 8 * sc);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56,189,248,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#7dd3fc';
  ctx.font = `800 ${Math.round(11 * sc)}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('REKAMAN SEISMOGRAF · BLAST #A-07', px + 12 * sc, py + 9 * sc);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 ${Math.round(9 * sc)}px ${FONT}`;
  ctx.fillText('Jarak 185 m · Geophone triaksial · 0–600 ms', px + 12 * sc, py + 25 * sc);
  const reveal = clamp01((t - t0 - 0.3) / 2.2);
  const gx = px + 34 * sc;
  const gw = pw - 46 * sc;
  const chans: Array<[string, number, string]> = [
    ['TRAN', 1.0, '#38bdf8'],
    ['VERT', 0.78, '#a78bfa'],
    ['LONG', 0.9, '#34d399'],
  ];
  const lane = 40 * sc;
  const limitAmp = 0.62;
  chans.forEach(([name, gain, color], ci) => {
    const cy = py + 62 * sc + ci * lane;
    ctx.strokeStyle = 'rgba(148,163,184,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx, cy);
    ctx.lineTo(gx + gw, cy);
    ctx.stroke();
    ctx.setLineDash([4 * sc, 3 * sc]);
    ctx.strokeStyle = 'rgba(239,68,68,0.55)';
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(gx, cy + sgn * limitAmp * lane * 0.5);
      ctx.lineTo(gx + gw, cy + sgn * limitAmp * lane * 0.5);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.font = `800 ${Math.round(8.5 * sc)}px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, gx - 5 * sc, cy);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4 * sc;
    ctx.beginPath();
    const N = 420;
    for (let k = 0; k <= N * reveal; k++) {
      const ms = (k / N) * 600;
      let v = 0;
      for (const hh of GM02_HOLES) {
        const d = ms - 60 - holeDelayMs(hh) * 1.0;
        if (d < 0) continue;
        const env = Math.exp(-d / 38) * (1 - Math.exp(-d / 4));
        v += env * Math.sin(d * (0.21 + ci * 0.03) + hh.index * 1.7) * (0.12 + 0.04 * ((hh.index * 7) % 3));
      }
      v += Math.sin(ms * 1.7 + ci) * 0.012;
      const yy = cy - v * gain * lane * 0.9;
      const xx = gx + (k / N) * gw;
      if (k === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
  });
  // ringkasan PPV
  const ppvA = clamp01((t - t0 - 2.4) / 0.4);
  if (ppvA > 0) {
    ctx.globalAlpha = a * ppvA;
    pill(ctx, px + pw - 92 * sc, py + 17 * sc, 'PPV 2,4 mm/s ✓ DI BAWAH BATAS', sc, 'rgba(21,128,61,0.92)', '#dcfce7', 9.5);
  }
  ctx.restore();
}

function drawInfographics(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, project: OverlayProject, sc: number) {
  const C = GM02_CHG;
  // SHOT 2: blueprint desain pola dari atas
  if (t >= 22.0 && t < 24.5) {
    const a = fadeWindow(t, 22.0, 24.5, 0.25, 0.35);
    drawPlan(ctx, w, h, t, project, sc, 'design', a);
    titleCard(ctx, w, h, sc, a, 'BLAST DESIGN', '20 LUBANG Ø165 mm · KEDALAMAN 6,8 m · POLA STAGGERED', '#38bdf8');
  }
  // SHOT 2: penggaris kedalaman mata bor
  if (t >= 27.6 && t < 37.4) {
    const dep = Math.min(6.8, Math.max(0, ((t - 24.0) / (36.4 - 24.0)) * 6.8));
    drawHoleRuler(ctx, t, project, sc, fadeWindow(t, 27.6, 37.4), 'drill', dep);
  }
  // SHOT 3: denah pengisian dari atas
  if (t >= C.planTop0 && t < C.cut0 + 0.3) {
    const a = fadeWindow(t, C.planTop0, C.cut0 + 0.3, 0.2, 0.4);
    drawPlan(ctx, w, h, t, project, sc, 'plan', a);
    titleCard(ctx, w, h, sc, a, 'CHARGING PLAN', '19 LUBANG TERISI · LUBANG A3 SEDANG DIISI MMU', '#f59e0b');
  }
  // SHOT 3: cutaway isi lubang
  if (t >= C.primer0 && t < C.cut1) {
    drawHoleRuler(ctx, t, project, sc, fadeWindow(t, C.primer0, C.cut1, 0.3, 0.4), 'charge', 0);
  }
  // SHOT 3: jaringan tunda dari atas
  if (t >= C.tieNet0 - 0.3 && t < C.wide0 + 0.6) {
    const a = fadeWindow(t, C.tieNet0 - 0.3, C.wide0 + 0.6, 0.3, 0.5);
    drawPlan(ctx, w, h, t, project, sc, 'tie', a);
    titleCard(ctx, w, h, sc, a, 'TIE-IN · JARINGAN TUNDA', 'SETIAP LUBANG MELEDAK BERGILIR, BUKAN BERSAMAAN', '#a78bfa');
  }
  // SHOT 4: hitung mundur
  if (t >= C.countdown0 && t < GM02_T.blast0 + 0.35) {
    const a = fadeWindow(t, C.countdown0, GM02_T.blast0 + 0.35, 0.2, 0.2);
    const left = GM02_T.blast0 - t;
    const digit = left > 2 ? '3' : left > 1 ? '2' : left > 0 ? '1' : 'FIRE';
    const local = left > 0 ? 1 - (left % 1) : 0;
    ctx.save();
    ctx.globalAlpha = a;
    const blink = Math.floor(t * 3) % 2 === 0;
    ctx.fillStyle = blink ? 'rgba(220, 38, 38, 0.9)' : 'rgba(245, 158, 11, 0.9)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 150 * sc, h * 0.14, 300 * sc, 30 * sc, 15 * sc);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.round(12.5 * sc)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚠ SIRENE PELEDAKAN · AREA STERIL', w / 2, h * 0.14 + 15 * sc);
    ctx.globalAlpha = a * (digit === 'FIRE' ? 1 : 1 - 0.55 * local);
    ctx.font = `900 ${Math.round((digit === 'FIRE' ? 64 : 120) * sc * (1 + 0.25 * (1 - local)))}px ${FONT}`;
    ctx.lineWidth = 6 * sc;
    ctx.strokeStyle = 'rgba(9,13,20,0.85)';
    ctx.strokeText(digit, w / 2, h * 0.36);
    ctx.fillStyle = digit === 'FIRE' ? '#fbbf24' : '#f8fafc';
    ctx.fillText(digit, w / 2, h * 0.36);
    ctx.restore();
  }
  // SHOT 4: replay urutan detonasi + pencacah ms nyata
  if (t >= GM02_T.blast0 - 0.2 && t < GM02_T.blast0 + 3.4) {
    const a = fadeWindow(t, GM02_T.blast0 - 0.2, GM02_T.blast0 + 3.4, 0.2, 0.6);
    drawPlan(ctx, w, h, t, project, sc, 'fire', a);
    const msReal = Math.max(0, ((t - GM02_T.blast0) * 1000) / BLAST_SLOWMO);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(9,13,20,0.85)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 110 * sc, h * 0.14, 220 * sc, 46 * sc, 8 * sc);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.font = `900 ${Math.round(24 * sc)}px Consolas, "Segoe UI", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`T + ${String(Math.min(999, Math.round(msReal))).padStart(3, '0')} ms`, w / 2, h * 0.14 + 23 * sc);
    ctx.restore();
  }
  // SHOT 6: panel seismograf
  drawSeismoPanel(ctx, w, h, t, sc, GM02_T.blast0 + 3.2, 82.0);
  // SHOT 6: ukuran celah crusher vs fragmen & oversize
  if (t >= 140.6 && t < 147.2) {
    const a = fadeWindow(t, 140.6, 147.2, 0.35, 0.4);
    dimLine(ctx, project, [207.35, 3.0, -20.2], [208.55, 3.0, -20.2], 'CELAH ±1,1 m', sc, '#fbbf24', a);
    drawCalloutPin3D(ctx, project, [205.6, 5.4, -21.6], 'FRAGMEN 0,4–0,8 m ✓', 'Lolos celah peremuk tanpa tersangkut', a, -30, -40, '#22c55e');
    drawCalloutPin3D(ctx, project, [OVERSIZE_CRUSH[0], OVERSIZE_CRUSH[1] + 1.0, OVERSIZE_CRUSH[2]], 'OVERSIZE 1,9 m ✗', 'Tidak muat — dipecah rock breaker dulu', a, 28, -30, '#ef4444');
  }
}

const _projVec = new THREE.Vector3();

function drawCalloutPin3D(
  ctx: CanvasRenderingContext2D,
  project: OverlayProject,
  world: V3,
  label: string,
  sub: string,
  alpha: number,
  dx: number,
  dy: number,
  accent = '#f59e0b'
) {
  if (alpha <= 0.01) return;
  const p = project(_projVec.set(world[0], world[1], world[2]));
  if (!p) return;
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  if (p.x < 8 || p.x > cw - 8 || p.y < 8 || p.y > ch - 8) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Kotak label teknikal ringkas (dijaga 100% di dalam batas aman layar portrait 9:16!)
  ctx.font = '700 13px "Segoe UI", Inter, Arial, sans-serif';
  const w1 = ctx.measureText(label).width;
  ctx.font = '500 11px "Segoe UI", Inter, Arial, sans-serif';
  const w2 = sub ? ctx.measureText(sub).width : 0;
  const bw = Math.max(w1, w2) + 20;
  const bh = sub ? 38 : 24;

  const rawRx = dx >= 0 ? p.x + dx : p.x + dx - bw;
  const rawRy = p.y + dy - bh * 0.5;
  const rx = Math.max(14, Math.min(cw - bw - 14, rawRx));
  const ry = Math.max(88, Math.min(ch - bh - 124, rawRy));
  const anchorX = p.x < rx ? rx : p.x > rx + bw ? rx + bw : rx + bw * 0.5;
  const anchorY = ry + bh * 0.5;

  // Titik target 3D
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 8.5, 0, Math.PI * 2);
  ctx.stroke();

  // Garis penunjuk bersih ke tepi terdekat kotak yang sudah ter-clamp aman
  ctx.strokeStyle = 'rgba(248,250,252,0.78)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(anchorX, anchorY);
  ctx.stroke();

  ctx.fillStyle = 'rgba(15, 20, 28, 0.84)';
  ctx.beginPath();
  ctx.roundRect(rx, ry, bw, bh, 5);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(rx, ry, 3.5, bh);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 13px "Segoe UI", Inter, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(label, rx + 10, ry + 5);
  if (sub) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 11px "Segoe UI", Inter, Arial, sans-serif';
    ctx.fillText(sub, rx + 10, ry + 21);
  }
  ctx.restore();
}

const drawGM02Overlay: OverlayDraw = (ctx, w, h, tFilm, project) => {
  const t = gm02FilmToSim(tFilm); // semua jadwal overlay dalam detik SIM
  const scale = Math.min(w / 540, h / 960);
  const padX = Math.round(22 * scale);
  const topY = Math.round(26 * scale);

  // 1) Header Tahap Operasi 3D (Pojok Kiri Atas — Bersih, Tanpa Kedipan)
  const phases: Array<[number, number, string, string]> = [
    [0.0, GM02_CUT1, '01 · HARD ROCK LIMITATION', 'UJI GALI BATUAN UTUH · BENCH LINGKARAN -7.5 M'],
    [22.0, 46.0, '02 · BLAST PLANNING & DRILLING', 'POLA 20 LUBANG · ROTARY TRICONE DRILL 6.8 M'],
    [46.0, GM02_SKIPS[1][0], '03 · EXPLOSIVE LOADING & EVACUATION', 'EMULSI CURAH · STEMMING PENGUNCI · ZONA AMAN'],
    [GM02_SKIPS[1][1], 94.0, '04 · SEQUENTIAL BLAST & FRAGMENTATION', 'DETONASI POLA V · SEISMOGRAF · INSPEKSI GEOTEKNIK'],
    [94.0, GM02_T.shot5End, '05 · EXCAVATION & HAULING', 'SIKLUS MUAT BEBAS KOLISI · REAKSI SUSPENSI'],
    [GM02_T.shot6Start, 152.4, '06 · PRIMARY CRUSHING & HAULING CYCLE', 'ROM PAD HOPPER · ANTREAN TRUK ANGKUT'],
  ];

  for (const [p0, p1, tag, desc] of phases) {
    if (t >= p0 && t < p1) {
      const a = fadeWindow(t, p0, p1, 0.3, 0.3);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(13, 18, 26, 0.76)';
      const boxW = Math.round(335 * scale);
      const boxH = Math.round(48 * scale);
      ctx.beginPath();
      ctx.roundRect(padX, topY, boxW, boxH, 6 * scale);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(padX, topY, Math.round(4 * scale), boxH);

      ctx.fillStyle = '#fbbf24';
      ctx.font = `800 ${Math.round(13 * scale)}px "Segoe UI", Inter, Arial, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(tag, padX + Math.round(13 * scale), topY + Math.round(8 * scale));

      ctx.fillStyle = '#e2e8f0';
      ctx.font = `600 ${Math.round(10.5 * scale)}px "Segoe UI", Inter, Arial, sans-serif`;
      ctx.fillText(desc, padX + Math.round(13 * scale), topY + Math.round(27 * scale));
      ctx.restore();
      break;
    }
  }

  // 2) Pin Penjelasan Teknis 3D Langsung pada Objek 3D (Menggantikan 100% Kebutuhan Cutaway 2D!)
  // Shot 1: Massa Batuan Utuh vs Bucket Stall + Judul Pembuka
  if (t >= 4.8 && t < 10.4) {
    drawCalloutPin3D(
      ctx,
      project,
      [-59.2, -13.6, -0.8],
      'INTACT ROCK MASS',
      'Penetrasi gigi tertahan · Bucket 0% terisi',
      fadeWindow(t, 4.8, 10.4),
      26,
      -34,
      '#ef4444'
    );
  }
  if (t >= 10.6 && t < GM02_CUT1) {
    const a = fadeWindow(t, 10.6, GM02_CUT1, 0.35, 0.2);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(12, 16, 24, 0.72)';
    const cw = Math.round(390 * scale);
    const ch = Math.round(78 * scale);
    ctx.beginPath();
    ctx.roundRect(w * 0.5 - cw * 0.5, h * 0.17 - ch * 0.5, cw, ch, 8 * scale);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 ${Math.round(24 * scale)}px "Segoe UI", Inter, Arial, sans-serif`;
    ctx.fillText('DRILLING & BLASTING', w * 0.5, h * 0.17 - Math.round(10 * scale));
    ctx.fillStyle = '#fbbf24';
    ctx.font = `600 ${Math.round(11.5 * scale)}px "Segoe UI", Inter, Arial, sans-serif`;
    ctx.fillText('OPEN-PIT ROCK FRAGMENTATION ENGINEERING', w * 0.5, h * 0.17 + Math.round(16 * scale));
    ctx.restore();
  }

  // Shot 2: Pola 20 Lubang & Penetrasi Tricone Bit 3D 6.8 m
  const h2 = GM02_HOLES[2];
  if (t >= 28.8 && t < 37.2) {
    const dep = Math.min(6.8, Math.max(0, ((t - 24.0) / (36.4 - 24.0)) * 6.8)).toFixed(1);
    drawCalloutPin3D(
      ctx,
      project,
      [h2.x, BENCH_A_Y + 0.35, h2.z],
      `TRICONE DRILL BIT · ${dep} m`,
      'Silinder borehole 3D & dust-skirt collar',
      fadeWindow(t, 28.8, 37.2),
      32,
      -28,
      '#f59e0b'
    );
  }

  if (t >= 64.4 && t < 67.6) {
    drawCalloutPin3D(
      ctx,
      project,
      [-71.0, BENCH_A_Y + 0.5, 0.0],
      'EXCLUSION ZONE CLEARED',
      '0 personel & 0 unit di area ledakan',
      fadeWindow(t, 64.4, 67.6),
      24,
      -34,
      '#22c55e'
    );
  }

  // Shot 4: Urutan Baris Blast & Evaluasi 3 Kelas Fragmentasi 3D di Muckpile
  if (t >= 86.2 && t < 93.7) {
    const a = fadeWindow(t, 86.2, 93.7);
    drawCalloutPin3D(
      ctx,
      project,
      [-48.5, -12.2, 2.0],
      'TARGET FRAGMENTATION',
      '0.4 – 0.8 m · Optimal untuk bucket & crusher',
      a,
      -24,
      -46,
      '#22c55e'
    );
    drawCalloutPin3D(
      ctx,
      project,
      [GM02_BENCH.oversizePos.x, FLOOR_Y + 1.2, GM02_BENCH.oversizePos.z],
      'OVERSIZE BOULDER (> 1.9 m)',
      'Butuh secondary breakage sebelum crusher',
      a,
      26,
      -32,
      '#ef4444'
    );
  }

  // Shot 5: Muatan & Reaksi Suspensi Playtest Haul Truck HT 09
  if (t >= 98.5 && t < 114.2) {
    const tp = truckPose(t);
    const tons = Math.round(tp.fill * 36);
    drawCalloutPin3D(
      ctx,
      project,
      [tp.x, tp.y + 3.8, tp.z],
      `HAUL TRUCK HT-09 · ${tons} TON`,
      'Pegas suspensi 6-DOF bereaksi terhadap beban',
      fadeWindow(t, 98.5, 114.2),
      -26,
      -40,
      '#38bdf8'
    );
  }

  // Shot 6: Primary Crusher & Seismograf Pemantau Getaran 3D + Closing Card
  if (t >= 138.4 && t < 144.5) {
    drawCalloutPin3D(
      ctx,
      project,
      [206.0, 6.2, -20.2],
      'PRIMARY GYRATORY CRUSHER',
      'Curah langsung ke hopper rata lantai ROM Pad',
      fadeWindow(t, 138.4, 144.5),
      28,
      -34,
      '#f59e0b'
    );
  }
  if (t >= 149.2 && t <= 153.4) {
    const a = fadeWindow(t, 149.2, 153.4, 0.6, 0.6);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
    const cw = Math.round(420 * scale);
    const ch = Math.round(84 * scale);
    ctx.beginPath();
    ctx.roundRect(w * 0.5 - cw * 0.5, h * 0.46 - ch * 0.5, cw, ch, 8 * scale);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 ${Math.round(21 * scale)}px "Segoe UI", Inter, Arial, sans-serif`;
    ctx.fillText('BREAKING ROCK. POWERING MINING.', w * 0.5, h * 0.46 - Math.round(10 * scale));
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `600 ${Math.round(11.5 * scale)}px "Segoe UI", Inter, Arial, sans-serif`;
    ctx.fillText('CONTROLLED DRILLING & BLASTING ENGINEERING', w * 0.5, h * 0.46 + Math.round(16 * scale));
    ctx.restore();
  }

  drawInfographics(ctx, w, h, t, project, scale);

  // 3) Subtitle Narasi Bahasa Indonesia (Bawah Layar 9:16, Terbaca Tajam & Bersih)
  for (const cue of SUBTITLES) {
    if (t >= cue.t0 && t <= cue.t1) {
      const a = fadeWindow(t, cue.t0, cue.t1, 0.22, 0.22);
      ctx.save();
      ctx.globalAlpha = a;
      const fontPx = Math.round(15.5 * scale);
      ctx.font = `600 ${fontPx}px "Segoe UI", Inter, Arial, sans-serif`;
      const maxW = w - Math.round(64 * scale);
      const words = cue.text.split(' ');
      const lines: string[] = [];
      let cur = '';
      for (const wd of words) {
        const test = cur ? `${cur} ${wd}` : wd;
        if (ctx.measureText(test).width > maxW && cur) {
          lines.push(cur);
          cur = wd;
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);

      const lh = Math.round(22 * scale);
      const bh = lines.length * lh + Math.round(18 * scale);
      const bw = Math.min(
        w - Math.round(36 * scale),
        Math.max(...lines.map((l) => ctx.measureText(l).width)) + Math.round(30 * scale)
      );
      const bx = (w - bw) * 0.5;
      const by = h - bh - Math.round(54 * scale);

      ctx.fillStyle = 'rgba(10, 14, 20, 0.80)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 7 * scale);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, w * 0.5, by + Math.round(9 * scale) + idx * lh);
      });
      ctx.restore();
      break;
    }
  }

  // 4) Fade to Black Halus di Penutup Film (1.5 dtk terakhir)
  if (t > GM02_T.shot6End - 1.5) {
    const fadeBlack = clamp01((t - (GM02_T.shot6End - 1.5)) / 1.45);
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${fadeBlack.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
};

registerOverlay(GM02_ID, drawGM02Overlay);
