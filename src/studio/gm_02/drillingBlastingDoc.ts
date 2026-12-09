/**
 * gm_02/drillingBlastingDoc.ts — Dokumenter Engineering 100% 3D (9:16 Portrait Ultrawide, Low Blur f/16):
 *   "Bagaimana Proses Blasting di Tambang Bekerja? · Mengapa Batuan di Tambang Harus Diledakkan?"
 *
 * Prinsip Sinematografi & Kontinuitas Fisik:
 *   • 100% 3D VISUALIZATION (0% Animasi 2D): Seluruh konsep geologi, penetrasi mata bor tricone 6,8 m, kolom peledak
 *     emulsi & pengunci stemming, rambatan gelombang kejut & retakan batuan, 3 kelas ukuran fragmentasi + oversize,
 *     kompresi suspensi truk, hingga stasiun seismograf ditampilkan langsung pada objek 3D di dunia tambang.
 *   • CUT HANYA SAAT TIME SHIFT (5 Long-Take Kontinu selama 2m 16s / 135 dtk): Setiap adegan berjalan terus-menerus
 *     tanpa potongan kamera di tengah aksi; perpindahan shot hanya terjadi saat lompatan waktu operasional.
 *   • 100% EASE-OUT CAMERA (`cubicOut`): Seluruh keyframe kamera menggunakan kurva `cubicOut` (tanpa `sineInOut` / `cubicInOut`).
 */
import * as THREE from 'three';
import { SceneBuilder, type TK, type VoiceManifest } from '../filmKit';
// VO narasi: ElevenLabs (diimpor dari ElevenLabs_v01.mp3, dipotong per kalimat, atempo 1,06). Cadangan Gemini: gm_02_v3.*
import voManifest from '../../../scripts/tts/gm_02_el.manifest.json';
import voScript from '../../../scripts/tts/gm_02_el.vo.json';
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
    voManifest as unknown as VoiceManifest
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
  b.move('sari', 75.6, -30.0, 22.0, -160, FLOOR_Y); // berdiri menunggu sampai t = 75.6 (jalan dimulai dari key sebelumnya)
  b.move('sari', 83.4, -36.4, 7.6, -100, FLOOR_Y);
  b.act('sari', 83.6, 'inspect', 'focus', -8);
  b.act('sari', 85.4, 'point', 'focus', 10);
  b.move('sari', 86.8, -36.4, 7.6, -100, FLOOR_Y);
  // SHOT 5: menjauh ke posisi pengawas aman di luar radius ayun excavator
  b.move('sari', 96.0, -20.0, 21.0, -125, FLOOR_Y); // sudah di posisi pengawas aman saat shot 5 dibuka

  // SHOT 6: kru ROM pad (y = +6 m). Spotter di KANAN lubang crusher (sisi +x, dari kursi sopir yang mundur) memberi aba-aba.
  const PAD_Y = 6.0;
  b.actor('spotter', 'mine_crew', 'Spotter ROM Pad', 211.8, -27.2, -146, 'fold', 'focus', 0, PAD_Y);
  b.act('spotter', 127.7, 'point', 'focus', 10); // tunjuk posisi parkir saat truk memutar
  b.act('spotter', 130.7, 'fold', 'focus', 0);
  b.act('spotter', 134.2, 'wave', 'focus', 0); // "terus mundur..."
  b.move('spotter', 136.0, 211.8, -27.2, -125, PAD_Y);
  b.act('spotter', 136.2, 'wave', 'focus', 0);
  b.move('spotter', 137.8, 211.8, -27.2, -100, PAD_Y);
  b.act('spotter', 138.7, 'handsUp', 'focus', 0); // STOP
  b.sfx(138.7, 'whistle', 0.7);
  b.act('spotter', 140.4, 'point', 'focus', -15); // tunjuk mulut hopper saat bak naik
  b.act('spotter', 143.3, 'fold', 'focus', 0);
  // pekerja lain lalu-lalang di pad (jauh dari jalur truk)
  b.actor('wkA', 'mine_crew', 'Kru ROM Pad', 225.0, -54.0, 0, 'idle', 'focus', 0, PAD_Y);
  b.move('wkA', 139.8, 225.0, -36.0, 0, PAD_Y);
  b.move('wkA', 146.8, 216.8, -31.2, -44, PAD_Y);
  b.act('wkA', 147.1, 'point', 'focus', 0); // menunjuk mulut hopper ke rekan
  b.actor('wkB', 'mine_eng', 'Pengawas ROM Pad', 190.0, -59.0, 90, 'idle', 'focus', 0, PAD_Y);
  b.move('wkB', 143.8, 214.0, -59.0, 90, PAD_Y);
  b.move('wkB', 148.8, 220.0, -55.0, 50, PAD_Y);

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
      [29.6, [-57.2, -11.2, 1.6], [-66.6, -10.9, -0.2]],
      [31.2, [-56.6, -12.8, -0.2], [-66.6, -12.7, -0.4]],
      [32.6, [-59.8, -14.6, 1.8], [-66.6, -12.6, -0.5]],
      [34.4, [-58.4, -5.6, 5.6], [-66.6, -8.2, -0.4]],
      // 4) kembali ke gambaran besar: rig merayap ke lubang berikutnya (ekor dipangkas)
      [35.8, [-51.0, -3.0, -15.0], [-67.5, -7.4, 1.0]],
      [37.0, [-47.0, 2.5, -20.5], [-70.0, -7.8, 3.5]],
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
      [79.8, [-31.0, -9.5, 2.0], [-52.0, -13.0, 1.0]],
      [82.4, [-30.5, -12.0, 12.5], [-41.0, -14.3, 5.8]],
      [85.0, [-33.5, -12.8, 12.0], [-41.5, -14.6, 6.0]],
      // 7) kembali ke gambaran besar muckpile (ekor dipangkas → cut ke shot 5)
      [87.0, [-26.0, -8.0, 18.0], [-52.0, -12.5, 0.0]],
    ]),
  });

  // ══ SHOT 5 (94 .. 117.5 s) — EX 03 gali muckpile & muat HT 09 → truk berangkat ══
  b.shot(GM02_SKIPS[4][1], {
    label: 'Shot 5 · Penggalian Muckpile & Pemuatan',
    focal: 20,
    aperture: 16,
    keys: camPath([
      // 1) gambaran besar (awal 94–97.2 dipangkas: langsung siklus muat pertama)
      [GM02_SKIPS[4][1], [-18.0, -5.0, 15.0], [-44.0, -13.0, -3.0]],
      // 2) sorot: bucket menyerok muckpile (siklus 1: 97.2 .. 102.8)
      [98.4, [-41.5, -9.8, 8.0], [-48.8, -13.8, -0.5]],
      [99.4, [-43.0, -10.8, 6.5], [-48.8, -14.0, -0.5]],
      // 3) perspektif lain: di atas bak truk saat curah, lalu memutari pasangan alat (siklus 2: 102.8 .. 108.4)
      [100.6, [-33.5, -3.5, -16.0], [-41.5, -11.5, -6.5]],
      [103.0, [-29.5, -6.5, -8.0], [-42.0, -12.0, -4.0]],
      [105.0, [-37.0, -7.0, -19.0], [-42.0, -12.5, -5.0]],
      [106.8, [-47.0, -8.5, -17.0], [-41.5, -12.5, -6.0]],
      // 4) truk 1 tancap gas → kamera mengejar menanjak ramp
      [108.3, [-30.0, -3.0, -1.0], [-37.0, -14.0, -9.0]],
      [109.7, [-20.0, -6.0, -6.0], [-30.0, -14.5, -12.0]],
      [110.9, [-9.0, -8.0, -12.0], [-17.0, -14.5, -21.0]],
      [112.0, [2.0, -8.0, -22.0], [-3.0, -14.0, -34.0]],
      [113.5, [13.0, -5.5, -32.0], [18.0, -11.5, -42.5]],
    ]),
  });

  // ══ SHOT 6 (125 .. 151.8 s) — Curah ke crusher → seismograf di bibir pit → panorama penutup ══
  b.shot(GM02_T.shot6Start, {
    label: 'Shot 6 · Crusher, Seismograf & Penutup',
    focal: 20,
    aperture: 16,
    keys: camPath([
      // 1) gambaran besar ROM pad: HT 09 muncul di pucuk tanjakan → belok kanan → kiri → mundur dipandu spotter
      [125.0, [186.0, 17.0, -46.0], [196.0, 6.0, -38.0]],
      [129.1, [188.0, 16.0, -52.0], [204.0, 6.0, -38.0]],
      [135.3, [193.0, 15.0, -47.0], [206.0, 6.0, -30.0]],
      // 2) sorot: bak terangkat & bijih tercurah ke mulut crusher (ukuran celah vs fragmen)
      [139.8, [199.0, 12.5, -39.0], [206.0, 5.0, -23.0]],
      [142.8, [202.0, 11.5, -37.5], [206.0, 4.0, -21.5]],
      // 3) perspektif lain: sisi seberang — mantel meremukkan batu; mundur memperlihatkan HT 11 antre di tepi pad
      [145.4, [216.0, 11.0, -36.0], [205.5, 3.5, -22.0]],
      [146.6, [223.0, 14.0, -37.0], [205.0, 5.0, -27.0]],
      [148.6, [198.0, 38.0, -90.0], [150.0, -2.0, -40.0]],
      // 4) kembali ke gambaran besar: panorama pit dari ketinggian (hero shot penutup)
      [151.8, [75.0, 48.0, -78.0], [-25.0, -9.0, 0.0]],
    ]),
  });

  /* ── 3) EFEK SUARA FISIK SINKRON (Tanpa Audio Palsu) ── */
  b.sfx(4.9, 'impact', 0.65);
  b.sfx(10.2, 'impact', 0.68);
  b.sfx(24.2, 'tap', 0.55);
  b.sfx(GM02_T.blastSignal, 'gunCock', 0.55);
  // Narasi VO (suara narator, tanpa subtitle bawaan — caption per kata digambar overlay)
  for (const n of NARRATION) b.say('narrator', gm02FilmToSim(n.film0), n.id, { caption: false });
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
      'Dokumenter engineering 100% 3D 9:16 (2m 16s, 5 shot kontinu hanya potong saat time shift, kamera murni ease-out, fisika kendaraan Playtest 120 Hz): mengapa batuan keras tambang harus diledakkan, perencanaan bench lingkaran, pengeboran tricone 6,8 m, pengisian peledak & stemming 3D, detonasi 4 baris sekuensial, inspeksi fragmentasi, penggalian bebas kolisi, curah crusher, dan pemantauan seismograf.',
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
    if (id === 'sari') return sec >= 60.0 && sec < GM02_SKIPS[4][0]; // menunggu di lantai utara → inspeksi; tidak tampil di shot 5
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
  // Shot 1 · mengapa batuan harus diledakkan (detik SIM)
  { t0: 0.4, t1: 6.6, text: 'Batuan di tambang ini padat dan menyatu, terlalu keras untuk langsung digali excavator.' },
  { t0: 6.8, t1: 13.3, text: 'Gigi bucket hanya menggores permukaan. Karena itu batuan harus dipecah dulu lewat pengeboran dan peledakan.' },
  // Shot 2 · desain & pengeboran (detik SIM)
  { t0: 22.3, t1: 28.4, text: 'Engineer merancang pola lubang bor—jaraknya dihitung agar energi ledakan memecah batuan secara merata.' },
  { t0: 28.6, t1: 36.9, text: 'Mesin bor membuat lubang sedalam 6,8 meter. Kedalaman ini menentukan setebal apa lapisan batuan yang akan terpecah.' },
  // Shot 3 · pengisian & pengamanan (detik SIM)
  { t0: 46.3, t1: 53.4, text: 'Lubang diisi bahan peledak emulsi, lalu bagian atasnya ditutup kerikil agar energi tidak terbuang ke udara.' },
  { t0: 53.6, t1: 60.8, text: 'Lubang-lubang dihubungkan detonator berjeda, jadi meledak bergiliran: getaran lebih kecil, batuan pecah lebih rata.' },
  { t0: 63.5, t1: 70.4, text: 'Sebelum peledakan, area wajib dikosongkan dari orang dan alat berat.' },
  // Shot 4 · ledakan & hasil (detik SIM)
  { t0: 70.6, t1: 76.6, text: 'Ledakan berlangsung dalam hitungan milidetik, mendorong batuan ke sisi lereng yang terbuka.' },
  { t0: 76.8, t1: 81.6, text: 'Seismograf mencatat getaran untuk memastikan tetap di bawah batas aman.' },
  { t0: 81.8, t1: 86.8, text: 'Hasilnya, batuan pecah menjadi bongkahan berukuran pas untuk digali dan diangkut.' },
  // Shot 5 · pemuatan (detik SIM)
  { t0: 97.4, t1: 103.8, text: 'Batuan yang sudah terpecah kini mudah diserok—bucket terisi penuh dalam sekali gerakan.' },
  { t0: 104.0, t1: 113.3, text: 'Truk angkut lalu membawa batuan dari lantai tambang menuju mesin penghancur di permukaan.' },
  // Shot 6 · crusher (fungsi, bukan proses truk) (detik SIM)
  { t0: 125.4, t1: 134.6, text: 'Di permukaan, batuan masuk ke crusher—mesin penghancur yang menjadi tahap pertama pengolahan bijih.' },
  { t0: 134.8, t1: 143.0, text: 'Karena peledakan menghasilkan ukuran yang pas, batuan langsung masuk celah crusher tanpa perlu dipecah lagi.' },
  { t0: 143.2, t1: 150.6, text: 'Dari sini, batuan dihancurkan semakin halus agar kandungan emasnya bisa diambil.' },
];

/* ═══════════════════════ NARASI VO + CAPTION PER KATA (3–5 kata, kata aktif di-highlight) ═══════════════════════ */
interface VoManLine {
  duration: number;
  speechEnd: number;
  levels: number[];
  text: string;
}
interface CapWord {
  w: string;
  t0: number;
  t1: number;
}
interface CapChunk {
  words: CapWord[];
  t0: number;
  t1: number;
}
const LEVEL_DT = 0.02;
const isPunct = (w: string) => /[,.;:?!—]$/.test(w);

/** Timing tiap kata (detik relatif awal klip) dari amplop suara: jeda nyata dicocokkan ke tanda baca, kata dibagi menurut panjangnya. */
function wordTimes(text: string, v: VoManLine): CapWord[] {
  const words = text.replace(/—/g, '— ').split(/\s+/).filter(Boolean);
  const lv = v.levels ?? [];
  let first = lv.findIndex((x) => x > 0);
  if (first < 0) first = 0;
  const s0 = first * LEVEL_DT;
  const s1 = Math.max(s0 + 0.3, v.speechEnd);
  // jeda senyap ≥ 160 ms di dalam ucapan
  const gaps: Array<[number, number]> = [];
  let run = -1;
  for (let i = first; i * LEVEL_DT < s1; i++) {
    if ((lv[i] ?? 0) === 0) {
      if (run < 0) run = i;
    } else if (run >= 0) {
      if ((i - run) * LEVEL_DT >= 0.16) gaps.push([run * LEVEL_DT, i * LEVEL_DT]);
      run = -1;
    }
  }
  // perkiraan proporsional (huruf + jeda tanda baca)
  const wt = words.map((w) => w.replace(/[^\p{L}\p{N}]/gu, '').length + 2);
  const pause: number[] = words.map((w) => (isPunct(w) ? 5 : 0));
  const total = wt.reduce((x, y) => x + y, 0) + pause.slice(0, -1).reduce((x, y) => x + y, 0);
  const est: number[] = [];
  let acc = 0;
  for (let i = 0; i < words.length; i++) {
    est.push(s0 + (acc / total) * (s1 - s0));
    acc += wt[i] + (i < words.length - 1 ? pause[i] : 0);
  }
  // batas frasa (setelah tanda baca) → tempelkan ke jeda nyata terdekat (≤ 0.5 s), tiap jeda dipakai sekali
  const used = new Set<number>();
  const bounds: Array<{ after: number; end: number; next: number }> = [];
  for (let i = 0; i < words.length - 1; i++) {
    if (!isPunct(words[i])) continue;
    const guess = (est[i] + est[i + 1]) / 2 + 0.1;
    let best = -1;
    let bd = 0.5;
    gaps.forEach(([g0, g1], gi) => {
      const d = Math.abs((g0 + g1) / 2 - guess);
      if (!used.has(gi) && d < bd) {
        bd = d;
        best = gi;
      }
    });
    if (best >= 0) {
      used.add(best);
      bounds.push({ after: i, end: gaps[best][0], next: gaps[best][1] });
    }
  }
  bounds.sort((x, y) => x.after - y.after);
  // bagi kata dalam tiap frasa menurut panjangnya
  const out: CapWord[] = [];
  let i0 = 0;
  let t0 = s0;
  for (const seg of [...bounds, { after: words.length - 1, end: s1, next: s1 }]) {
    const ws = words.slice(i0, seg.after + 1);
    const ww = wt.slice(i0, seg.after + 1);
    const sum = ww.reduce((x, y) => x + y, 0);
    let t = t0;
    ws.forEach((w, k) => {
      const d = ((seg.end - t0) * ww[k]) / sum;
      out.push({ w, t0: t, t1: t + d });
      t += d;
    });
    i0 = seg.after + 1;
    t0 = seg.next;
  }
  return out;
}

/** Potong jadi tampilan 3–5 kata: frasa (dipisah tanda baca) < 3 kata digabung ke tetangganya, lalu dibagi rata (tanpa sisa 1–2 kata). */
function chunkWords(words: CapWord[]): CapChunk[] {
  const phrases: CapWord[][] = [];
  let cur: CapWord[] = [];
  for (const w of words) {
    cur.push(w);
    if (isPunct(w.w)) {
      phrases.push(cur);
      cur = [];
    }
  }
  if (cur.length) phrases.push(cur);
  // gabung frasa pendek ke frasa berikutnya (atau sebelumnya bila paling akhir)
  const groups: CapWord[][] = [];
  for (let i = 0; i < phrases.length; i++) {
    const ph = phrases[i];
    if (ph.length < 3 && i + 1 < phrases.length) phrases[i + 1] = [...ph, ...phrases[i + 1]];
    else if (ph.length < 3 && groups.length) groups[groups.length - 1].push(...ph);
    else groups.push(ph);
  }
  const out: CapChunk[] = [];
  for (const g of groups) {
    const k = Math.max(1, Math.ceil(g.length / 5));
    const base = Math.floor(g.length / k);
    let extra = g.length % k;
    let i = 0;
    for (let c = 0; c < k; c++) {
      const n = base + (extra > 0 ? 1 : 0);
      if (extra > 0) extra--;
      const ws = g.slice(i, i + n);
      i += n;
      out.push({ words: ws, t0: ws[0].t0, t1: ws[ws.length - 1].t1 });
    }
  }
  return out;
}

/** Jeda bicara antar kalimat yang diinginkan (detik) — dibuat serata mungkin. */
const VO_TARGET_GAP = 0.3;
/** Jeda bicara minimal antar kalimat (detik). */
const VO_MIN_GAP = 0.2;
/** Kalimat boleh maju dari jadwal visualnya paling jauh segini (detik) demi jeda yang rata. */
const VO_MAX_PULL = 1.3;

/**
 * Jadwal narasi (detik FILM). Tiap kalimat punya jadwal visual `film0`; ucapan dimulai ±0,55 s setelah kalimat
 * sebelumnya selesai (boleh maju ≤ 1,3 s dari jadwal), tidak pernah < 0,35 s dari kalimat sebelumnya.
 */
const NARRATION: Array<{ id: string; film0: number; end: number; chunks: CapChunk[] }> = (() => {
  const man = (voManifest as unknown as { lines: Record<string, VoManLine> }).lines;
  const out: Array<{ id: string; film0: number; end: number; chunks: CapChunk[] }> = [];
  let prevEnd = -1;
  for (const l of (voScript as unknown as { lines: Array<{ id: string; text: string; film0?: number; simT0?: number; lock?: boolean }> }).lines) {
    const v = man[l.id];
    if (!v) continue;
    const plan = l.film0 ?? gm02SimToFilm(l.simT0 ?? 0);
    const lv = v.levels ?? [];
    const lead = Math.max(0, lv.findIndex((x) => x > 0)) * LEVEL_DT;
    let speech = plan + lead;
    const pull = l.lock ? 0 : VO_MAX_PULL; // kalimat terkunci ke kejadian visual tidak boleh maju
    if (prevEnd >= 0) speech = Math.max(prevEnd + VO_MIN_GAP, Math.max(plan + lead - pull, Math.min(speech, prevEnd + VO_TARGET_GAP)));
    const film0 = +Math.max(0, speech - lead).toFixed(3);
    const words = wordTimes(v.text, v).map((w) => ({ w: w.w, t0: film0 + w.t0, t1: film0 + w.t1 }));
    const chunks = chunkWords(words);
    out.push({ id: l.id, film0, end: film0 + v.speechEnd, chunks });
    prevEnd = film0 + v.speechEnd;
  }
  return out;
})();
const CAPTION_CHUNKS: CapChunk[] = NARRATION.flatMap((n) => n.chunks);
/** Jadwal narasi (untuk inspeksi / alat lain). */
export const GM02_NARRATION = NARRATION;

/** Caption per kata: tampilan 3–5 kata, kata yang sedang diucapkan di-highlight (kapsul kuning). */
function drawWordCaption(ctx: CanvasRenderingContext2D, w: number, h: number, tFilm: number, sc: number) {
  let ci = -1;
  for (let i = 0; i < CAPTION_CHUNKS.length; i++) {
    const c = CAPTION_CHUNKS[i];
    const next = CAPTION_CHUNKS[i + 1];
    const holdEnd = Math.min(c.t1 + 0.45, next ? next.t0 : Infinity);
    if (tFilm >= c.t0 - 0.04 && tFilm < holdEnd) {
      ci = i;
      break;
    }
  }
  if (ci < 0) return;
  const c = CAPTION_CHUNKS[ci];
  const a = clamp01((tFilm - (c.t0 - 0.04)) / 0.08);
  const fs = Math.round(22 * sc);
  ctx.save();
  ctx.font = `700 ${fs}px ${UI_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const space = fs * 0.42;
  const widths = c.words.map((x) => ctx.measureText(x.w).width);
  const maxW = w * 0.92;
  // susun baris (biasanya 1 baris; 2 baris bila terlalu lebar)
  const rows: number[][] = [[]];
  let rw = 0;
  widths.forEach((ww, i) => {
    const add = (rows[rows.length - 1].length ? space : 0) + ww;
    if (rw + add > maxW && rows[rows.length - 1].length) {
      rows.push([i]);
      rw = ww;
    } else {
      rows[rows.length - 1].push(i);
      rw += add;
    }
  });
  const lh = fs * 1.32;
  const baseY = h * 0.8 - ((rows.length - 1) * lh) / 2;
  rows.forEach((row, ri) => {
    const totalW = row.reduce((x, i, k) => x + widths[i] + (k ? space : 0), 0);
    let x = (w - totalW) / 2;
    const y = baseY + ri * lh;
    for (const i of row) {
      const word = c.words[i];
      const active = tFilm >= word.t0 && tFilm < word.t1;
      const spoken = tFilm >= word.t1;
      ctx.globalAlpha = a;
      if (active) {
        const padX = 6 * sc;
        const padY = 4 * sc;
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 10 * sc;
        ctx.fillStyle = '#FFD60A';
        ctx.beginPath();
        ctx.roundRect(x - padX, y - fs / 2 - padY, widths[i] + padX * 2, fs + padY * 2, 8 * sc);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#111111';
      } else {
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 8 * sc;
        ctx.shadowOffsetY = 1.5 * sc;
        ctx.fillStyle = spoken ? 'rgba(255,255,255,0.98)' : 'rgba(255,255,255,0.82)';
      }
      ctx.fillText(word.w, x, y + 1 * sc);
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      x += widths[i] + space;
    }
  });
  ctx.restore();
}



/* ═══════════════════════ INFOGRAFIS 3D-TERPROYEKSI: DESAIN POLA, PENGISIAN, JARINGAN TUNDA, DETONASI, SEISMOGRAF ═══════════════════════ */
const FONT = '"Segoe UI", Inter, Arial, sans-serif';
/* ── UI teks bergaya iOS: font sistem, kaca gelap tipis, sudut lembut, huruf kalimat ── */
const UI_FONT = '-apple-system, "SF Pro Text", "Segoe UI Variable Text", "Segoe UI", Inter, system-ui, sans-serif';
const UI_MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace';
const UI_TEXT = 'rgba(255,255,255,0.96)';
const UI_MUTED = 'rgba(235,235,245,0.62)';
function glass(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, sc: number, fill = 'rgba(28,28,30,0.62)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 14 * sc;
  ctx.shadowOffsetY = 2 * sc;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.lineWidth = Math.max(0.6, 0.8 * sc);
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, r);
  ctx.stroke();
  ctx.restore();
}
/** kapsul teks kecil (label dimensi) */
function uiPill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, sc: number, color = UI_TEXT) {
  ctx.save();
  ctx.font = `600 ${Math.round(10 * sc)}px ${UI_FONT}`;
  const tw = ctx.measureText(text).width;
  const ph = Math.round(20 * sc);
  glass(ctx, x - tw / 2 - 9 * sc, y - ph / 2, tw + 18 * sc, ph, ph / 2, sc);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}
/** kartu judul tengah kecil: judul + keterangan */
function uiCard(ctx: CanvasRenderingContext2D, w: number, cy: number, sc: number, a: number, title: string, sub: string, big = false) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = a;
  const tSize = Math.round((big ? 19 : 14) * sc);
  const sSize = Math.round((big ? 11 : 10.5) * sc);
  ctx.font = `600 ${tSize}px ${UI_FONT}`;
  const tw = ctx.measureText(title).width;
  ctx.font = `400 ${sSize}px ${UI_FONT}`;
  const sw = sub ? ctx.measureText(sub).width : 0;
  const cw = Math.max(tw, sw) + 36 * sc;
  const ch = (sub ? tSize + sSize + 26 * sc : tSize + 20 * sc);
  const x = w / 2 - cw / 2;
  const y = cy - ch / 2;
  glass(ctx, x, y, cw, ch, 16 * sc, sc);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = UI_TEXT;
  ctx.font = `600 ${tSize}px ${UI_FONT}`;
  ctx.fillText(title, w / 2, y + 11 * sc);
  if (sub) {
    ctx.fillStyle = UI_MUTED;
    ctx.font = `400 ${sSize}px ${UI_FONT}`;
    ctx.fillText(sub, w / 2, y + 11 * sc + tSize + 5 * sc);
  }
  ctx.restore();
}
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
function titleCard(ctx: CanvasRenderingContext2D, w: number, h: number, sc: number, a: number, title: string, sub: string, _accent: string, yFrac = 0.14) {
  uiCard(ctx, w, h * yFrac + 26 * sc, sc, a, title, sub);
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
  uiPill(ctx, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2, label, sc);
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

/* ───────── Panel seismograf pasca-peledakan (gaya widget Apple: kartu kaca, angka besar, metrik ringkas) ───────── */
const SEIS_N = 360;
const SEIS_WIN_MS = 700;
let seisCache: { traces: number[][]; peakIdx: number[] } | null = null;
/** Jejak 3 sumbu (sekali hitung): superposisi getaran tiap lubang sesuai waktu tundanya. */
function seisTraces() {
  if (seisCache) return seisCache;
  const traces: number[][] = [];
  const peakIdx: number[] = [];
  for (let ci = 0; ci < 3; ci++) {
    const arr: number[] = [];
    for (let k = 0; k <= SEIS_N; k++) {
      const ms = (k / SEIS_N) * SEIS_WIN_MS;
      let v = 0;
      for (const hh of GM02_HOLES) {
        const d = ms - 40 - holeDelayMs(hh);
        if (d < 0) continue;
        const env = Math.exp(-d / 38) * (1 - Math.exp(-d / 4));
        v += env * Math.sin(d * (0.21 + ci * 0.03) + hh.index * 1.7) * (0.12 + 0.04 * ((hh.index * 7) % 3));
      }
      arr.push(v + Math.sin(ms * 1.7 + ci) * 0.01);
    }
    traces.push(arr);
  }
  // indeks running-peak gabungan (untuk angka PPV yang naik mengikuti jejak)
  let best = 0;
  const mag = traces[0].map((_, k) => Math.hypot(traces[0][k], traces[1][k] * 0.78, traces[2][k] * 0.9));
  const maxMag = Math.max(...mag);
  for (let k = 0; k <= SEIS_N; k++) {
    best = Math.max(best, mag[k] / maxMag);
    peakIdx.push(best);
  }
  seisCache = { traces, peakIdx };
  return seisCache;
}

function drawSeismoPanel(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, sc: number, t0: number, t1: number) {
  const a = fadeWindow(t, t0, t1, 0.45, 0.45);
  if (a <= 0.01) return;
  const PPV = 2.4; // mm/s puncak
  const LIMIT = 5.0; // mm/s batas izin
  const FREQ = 18; // Hz frekuensi dominan
  const lastDelay = Math.max(...GM02_HOLES.map((hh) => holeDelayMs(hh)));
  const durS = (lastDelay + 160) / 1000;
  const { traces, peakIdx } = seisTraces();

  const reveal = clamp01((t - t0 - 0.35) / 2.4);
  const done = clamp01((t - t0 - 2.75) / 0.35);
  const rise = 1 - Math.pow(1 - clamp01((t - t0) / 0.45), 3);

  const pw = w - 32 * sc;
  const px = 16 * sc;
  const ph = 318 * sc;
  const py = h * 0.36 + (1 - rise) * 10 * sc;
  const pad = 18 * sc;

  ctx.save();
  ctx.globalAlpha = a;
  glass(ctx, px, py, pw, ph, 24 * sc, sc, 'rgba(28,28,30,0.74)');

  // — header: ikon gelombang + judul (aksen) · lokasi (redup)
  const hx = px + pad;
  let y = py + pad;
  ctx.strokeStyle = '#64d2ff';
  ctx.lineWidth = 2 * sc;
  ctx.lineCap = 'round';
  const bars = [0.35, 0.8, 0.5, 1, 0.45];
  bars.forEach((v, i) => {
    const bx = hx + i * 3.6 * sc + 1 * sc;
    ctx.beginPath();
    ctx.moveTo(bx, y + 7 * sc - v * 5.5 * sc);
    ctx.lineTo(bx, y + 7 * sc + v * 5.5 * sc);
    ctx.stroke();
  });
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `600 ${Math.round(12.5 * sc)}px ${UI_FONT}`;
  ctx.fillStyle = '#64d2ff';
  ctx.fillText('Getaran tanah', hx + 22 * sc, y + 7 * sc);
  ctx.textAlign = 'right';
  ctx.font = `500 ${Math.round(11 * sc)}px ${UI_FONT}`;
  ctx.fillStyle = UI_MUTED;
  ctx.fillText('Seismograf · 185 m dari ledakan', px + pw - pad, y + 7 * sc);

  // — angka besar PPV (naik mengikuti jejak) + status
  y += 26 * sc;
  const k = Math.min(SEIS_N, Math.floor(reveal * SEIS_N));
  const ppvNow = PPV * (peakIdx[k] ?? 0);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 ${Math.round(40 * sc)}px ${UI_FONT}`;
  ctx.fillStyle = UI_TEXT;
  const num = ppvNow.toFixed(1).replace('.', ',');
  ctx.fillText(num, hx, y + 36 * sc);
  const nw = ctx.measureText(num).width;
  ctx.font = `500 ${Math.round(16 * sc)}px ${UI_FONT}`;
  ctx.fillStyle = UI_MUTED;
  ctx.fillText('mm/s', hx + nw + 6 * sc, y + 36 * sc);
  ctx.font = `500 ${Math.round(11.5 * sc)}px ${UI_FONT}`;
  ctx.fillText('Kecepatan getaran puncak (PPV)', hx, y + 54 * sc);

  // status kapsul "Aman" (muncul setelah rekaman selesai)
  if (done > 0) {
    ctx.save();
    ctx.globalAlpha = a * done;
    ctx.font = `600 ${Math.round(12 * sc)}px ${UI_FONT}`;
    const lbl = 'Aman';
    const lw = ctx.measureText(lbl).width;
    const cw = lw + 34 * sc;
    const chh = 26 * sc;
    const cx = px + pw - pad - cw;
    const cy = y + 14 * sc;
    ctx.fillStyle = 'rgba(48,209,88,0.18)';
    ctx.beginPath();
    ctx.roundRect(cx, cy, cw, chh, chh / 2);
    ctx.fill();
    ctx.strokeStyle = '#30d158';
    ctx.lineWidth = 1.8 * sc;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + 11 * sc, cy + chh / 2);
    ctx.lineTo(cx + 14.5 * sc, cy + chh / 2 + 3.5 * sc);
    ctx.lineTo(cx + 20.5 * sc, cy + chh / 2 - 4 * sc);
    ctx.stroke();
    ctx.fillStyle = '#30d158';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, cx + 25 * sc, cy + chh / 2 + 0.5);
    ctx.restore();
  }

  // — bar pengukur terhadap batas izin
  y += 68 * sc;
  const gw = pw - pad * 2;
  const gh = 6 * sc;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(hx, y, gw, gh, gh / 2);
  ctx.fill();
  const fillW = Math.max(gh, gw * Math.min(1, ppvNow / LIMIT));
  const grad = ctx.createLinearGradient(hx, 0, hx + gw, 0);
  grad.addColorStop(0, '#30d158');
  grad.addColorStop(0.75, '#ffd60a');
  grad.addColorStop(1, '#ff453a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(hx, y, fillW, gh, gh / 2);
  ctx.fill();
  ctx.font = `500 ${Math.round(10 * sc)}px ${UI_FONT}`;
  ctx.fillStyle = UI_MUTED;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText('0', hx, y + gh + 5 * sc);
  ctx.textAlign = 'right';
  ctx.fillText(`Batas izin ${LIMIT.toFixed(1).replace('.', ',')} mm/s`, hx + gw, y + gh + 5 * sc);

  // — grafik 3 sumbu (jalur rapi, hairline, sumbu waktu)
  y += 30 * sc;
  const labW = 76 * sc;
  const gx = hx + labW;
  const cw2 = gw - labW;
  const lane = 30 * sc;
  const chans: Array<[string, number, string]> = [
    ['Transversal', 1.0, '#64d2ff'],
    ['Vertikal', 0.78, '#bf5af2'],
    ['Longitudinal', 0.9, '#30d158'],
  ];
  const ampMax = Math.max(...traces.flat().map(Math.abs));
  chans.forEach(([name, gain, color], ci) => {
    const cy = y + lane * 0.5 + ci * lane;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx, cy);
    ctx.lineTo(gx + cw2, cy);
    ctx.stroke();
    ctx.fillStyle = UI_MUTED;
    ctx.font = `500 ${Math.round(10 * sc)}px ${UI_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, hx, cy);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4 * sc;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const tr = traces[ci];
    for (let i = 0; i <= k; i++) {
      const xx = gx + (i / SEIS_N) * cw2;
      const yy = cy - (tr[i] / ampMax) * gain * lane * 0.44;
      if (i === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    if (reveal < 1 && k > 0) {
      const xx = gx + (k / SEIS_N) * cw2;
      const yy = cy - (tr[k] / ampMax) * gain * lane * 0.44;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(xx, yy, 2.4 * sc, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  // sumbu waktu
  const ay = y + lane * 3 + 4 * sc;
  ctx.fillStyle = 'rgba(235,235,245,0.45)';
  ctx.font = `500 ${Math.round(9 * sc)}px ${UI_FONT}`;
  ctx.textBaseline = 'top';
  for (const ms of [0, 200, 400, 600]) {
    const xx = gx + (ms / SEIS_WIN_MS) * cw2;
    ctx.textAlign = ms === 0 ? 'left' : 'center';
    ctx.fillText(ms === 600 ? '600 ms' : String(ms), xx, ay);
  }

  // — baris metrik
  const my = ay + 22 * sc;
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hx, my - 6 * sc);
  ctx.lineTo(hx + gw, my - 6 * sc);
  ctx.stroke();
  const metrics: Array<[string, string]> = [
    ['Frekuensi', `${FREQ} Hz`],
    ['Durasi getaran', `${durS.toFixed(2).replace('.', ',')} s`],
    ['Lubang beruntun', `${GM02_HOLES.length}`],
  ];
  const colW = gw / metrics.length;
  metrics.forEach(([lbl, val], i) => {
    const mx = hx + i * colW;
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.beginPath();
      ctx.moveTo(mx - 8 * sc, my);
      ctx.lineTo(mx - 8 * sc, my + 34 * sc);
      ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = UI_MUTED;
    ctx.font = `500 ${Math.round(10 * sc)}px ${UI_FONT}`;
    ctx.fillText(lbl, mx, my);
    ctx.fillStyle = UI_TEXT;
    ctx.font = `600 ${Math.round(15 * sc)}px ${UI_FONT}`;
    ctx.fillText(val, mx, my + 14 * sc);
  });
  ctx.restore();
}

function drawInfographics(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, project: OverlayProject, sc: number) {
  const C = GM02_CHG;
  // SHOT 2: blueprint desain pola dari atas
  if (t >= 22.0 && t < 24.5) {
    const a = fadeWindow(t, 22.0, 24.5, 0.25, 0.35);
    drawPlan(ctx, w, h, t, project, sc, 'design', a);
    titleCard(ctx, w, h, sc, a, 'Desain peledakan', '20 lubang · Ø165 mm · kedalaman 6,8 m', '');
  }
  // SHOT 2: penggaris kedalaman mata bor
  if (t >= 27.6 && t < 33.4) {
    const dep = Math.min(6.8, Math.max(0, ((t - GM02_T.drillTouch) / (GM02_T.drillDeepDone - GM02_T.drillTouch)) * 6.8));
    drawHoleRuler(ctx, t, project, sc, fadeWindow(t, 27.6, 33.4), 'drill', dep);
  }
  // SHOT 3: denah pengisian dari atas
  if (t >= C.planTop0 && t < C.cut0 + 0.3) {
    const a = fadeWindow(t, C.planTop0, C.cut0 + 0.3, 0.2, 0.4);
    drawPlan(ctx, w, h, t, project, sc, 'plan', a);
    titleCard(ctx, w, h, sc, a, 'Rencana pengisian', '19 lubang terisi · lubang A3 sedang diisi', '');
  }
  // SHOT 3: cutaway isi lubang
  if (t >= C.primer0 && t < C.cut1) {
    drawHoleRuler(ctx, t, project, sc, fadeWindow(t, C.primer0, C.cut1, 0.3, 0.4), 'charge', 0);
  }
  // SHOT 3: jaringan tunda dari atas
  if (t >= C.tieNet0 - 0.3 && t < C.wide0 + 0.6) {
    const a = fadeWindow(t, C.tieNet0 - 0.3, C.wide0 + 0.6, 0.3, 0.5);
    drawPlan(ctx, w, h, t, project, sc, 'tie', a);
    titleCard(ctx, w, h, sc, a, 'Jaringan tunda', 'Setiap lubang meledak bergiliran', '');
  }
  // SHOT 4: hitung mundur
  if (t >= C.countdown0 && t < GM02_T.blast0) {
    const a = fadeWindow(t, C.countdown0, GM02_T.blast0, 0.2, 0.15);
    const left = GM02_T.blast0 - t;
    const digit = left > 2 ? '3' : left > 1 ? '2' : left > 0 ? '1' : 'FIRE';
    const local = left > 0 ? 1 - (left % 1) : 0;
    ctx.save();
    ctx.globalAlpha = a;
    // kapsul status kecil dengan titik merah berdenyut
    ctx.font = `600 ${Math.round(11 * sc)}px ${UI_FONT}`;
    const label = 'Sirene peledakan · area steril';
    const lw = ctx.measureText(label).width;
    const bw = lw + 40 * sc;
    const bh = 26 * sc;
    const bx = w / 2 - bw / 2;
    const by = h * 0.13;
    glass(ctx, bx, by, bw, bh, bh / 2, sc);
    ctx.fillStyle = `rgba(255,69,58,${0.55 + 0.45 * Math.abs(Math.sin(t * Math.PI * 2))})`;
    ctx.beginPath();
    ctx.arc(bx + 15 * sc, by + bh / 2, 3.5 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = UI_TEXT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + 26 * sc, by + bh / 2 + 0.5);
    // angka tipis besar
    ctx.globalAlpha = a * (digit === 'FIRE' ? 1 : 1 - 0.5 * local);
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 18 * sc;
    ctx.font = `${digit === 'FIRE' ? 300 : 200} ${Math.round((digit === 'FIRE' ? 40 : 96) * sc * (1 + 0.12 * (1 - local)))}px ${UI_FONT}`;
    ctx.fillStyle = UI_TEXT;
    if (digit !== 'FIRE') ctx.fillText(digit, w / 2, h * 0.34);
    ctx.restore();
  }
  // SHOT 4: replay urutan detonasi + pencacah ms nyata
  if (t >= GM02_T.blast0 - 0.2 && t < GM02_T.blast0 + 3.4) {
    const a = fadeWindow(t, GM02_T.blast0 - 0.2, GM02_T.blast0 + 3.4, 0.2, 0.6);
    drawPlan(ctx, w, h, t, project, sc, 'fire', a);
  }
  if (t >= GM02_T.blast0 && t < GM02_T.blast0 + 3.4) {
    const a = fadeWindow(t, GM02_T.blast0, GM02_T.blast0 + 3.4, 0.15, 0.6);
    const msReal = Math.max(0, ((t - GM02_T.blast0) * 1000) / BLAST_SLOWMO);
    ctx.save();
    ctx.globalAlpha = a;
    const txt = `T + ${String(Math.min(999, Math.round(msReal))).padStart(3, '0')} ms`;
    ctx.font = `500 ${Math.round(14 * sc)}px ${UI_MONO}`;
    const tw = ctx.measureText(txt).width;
    const bh = 30 * sc;
    glass(ctx, w / 2 - tw / 2 - 16 * sc, h * 0.13, tw + 32 * sc, bh, bh / 2, sc);
    ctx.fillStyle = UI_TEXT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, w / 2, h * 0.13 + bh / 2 + 0.5);
    ctx.restore();
  }
  // SHOT 6: panel seismograf
  drawSeismoPanel(ctx, w, h, t, sc, GM02_T.blast0 + 3.2, 82.0);
  // SHOT 6: ukuran celah crusher vs fragmen & oversize
  if (t >= 141.4 && t < 147.6) {
    const a = fadeWindow(t, 141.4, 147.6, 0.35, 0.4);
    dimLine(ctx, project, [207.35, 3.0, -20.2], [208.55, 3.0, -20.2], 'Celah ±1,1 m', sc, 'rgba(255,255,255,0.85)', a);
    drawCalloutPin3D(ctx, project, [205.6, 5.4, -21.6], 'Fragmen 0,4–0,8 m', 'Lolos celah tanpa tersangkut', a, -30, -40, '#30d158');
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
  const sc = Math.min(cw / 540, ch / 960);
  ctx.save();
  ctx.globalAlpha = alpha;
  const fL = `600 ${Math.round(11 * sc)}px ${UI_FONT}`;
  const fS = `400 ${Math.round(9.5 * sc)}px ${UI_FONT}`;
  ctx.font = fL;
  const w1 = ctx.measureText(label).width;
  ctx.font = fS;
  const w2 = sub ? ctx.measureText(sub).width : 0;
  const padL = 20 * sc;
  const bw = Math.max(w1, w2) + padL + 11 * sc;
  const bh = (sub ? 36 : 24) * sc;
  const rawRx = dx >= 0 ? p.x + dx * sc : p.x + dx * sc - bw;
  const rawRy = p.y + dy * sc - bh * 0.5;
  const rx = Math.max(14 * sc, Math.min(cw - bw - 14 * sc, rawRx));
  const ry = Math.max(70 * sc, Math.min(ch - bh - 175 * sc, rawRy));
  const anchorX = p.x < rx ? rx : p.x > rx + bw ? rx + bw : rx + bw * 0.5;
  const anchorY = ry + bh * 0.5;
  // titik target: inti putih + cincin halus
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 7 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 3 * sc, 0, Math.PI * 2);
  ctx.fill();
  // garis rambut
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = Math.max(0.8, 1 * sc);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(anchorX, anchorY);
  ctx.stroke();
  glass(ctx, rx, ry, bw, bh, 10 * sc, sc);
  // titik aksen kecil
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(rx + 11 * sc, ry + (sub ? 12 * sc : bh / 2), 3 * sc, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = UI_TEXT;
  ctx.font = fL;
  ctx.fillText(label, rx + padL, ry + (sub ? 12 * sc : bh / 2) + 0.5);
  if (sub) {
    ctx.fillStyle = UI_MUTED;
    ctx.font = fS;
    ctx.fillText(sub, rx + padL, ry + 25 * sc);
  }
  ctx.restore();
}

/** Saklar overlay: header tahap kiri atas & subtitle dimatikan sampai VO jadi (subtitle nanti disinkronkan ke VO). */
const SHOW_PHASE_HEADER = false;
const SHOW_SUBTITLES = false;
/** Caption per kata yang disinkronkan ke VO narasi. */
const SHOW_WORD_CAPTIONS = true;

const drawGM02Overlay: OverlayDraw = (ctx, w, h, tFilm, project) => {
  const t = gm02FilmToSim(tFilm); // semua jadwal overlay dalam detik SIM
  const scale = Math.min(w / 540, h / 960);

  // 1) Header tahap: kapsul kecil kiri atas (nomor redup + judul)
  const phases: Array<[number, number, string, string]> = [
    [0.0, GM02_CUT1, '01', 'Batuan terlalu keras'],
    [22.0, GM02_SKIPS[1][0], '02', 'Desain & pengeboran'],
    [46.0, GM02_SKIPS[3][0], '03', 'Pengisian bahan peledak'],
    [GM02_SKIPS[3][1], GM02_SKIPS[4][0], '04', 'Peledakan'],
    [GM02_SKIPS[4][1], GM02_SKIPS[5][0], '05', 'Pemuatan'],
    [GM02_T.shot6Start, GM02_T.shot6End - 1.6, '06', 'Penghancuran primer'],
  ];
  for (const [p0, p1, num, title] of SHOW_PHASE_HEADER ? phases : []) {
    if (t >= p0 && t < p1) {
      const a = fadeWindow(t, p0, p1, 0.3, 0.3);
      ctx.save();
      ctx.globalAlpha = a;
      const fN = `600 ${Math.round(11 * scale)}px ${UI_FONT}`;
      const fT = `600 ${Math.round(12 * scale)}px ${UI_FONT}`;
      ctx.font = fN;
      const nw = ctx.measureText(num).width;
      ctx.font = fT;
      const tw = ctx.measureText(title).width;
      const bh = 28 * scale;
      const bx = 18 * scale;
      const by = 20 * scale;
      const bw = 14 * scale + nw + 8 * scale + tw + 14 * scale;
      glass(ctx, bx, by, bw, bh, bh / 2, scale);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = fN;
      ctx.fillStyle = UI_MUTED;
      ctx.fillText(num, bx + 14 * scale, by + bh / 2 + 0.5);
      ctx.font = fT;
      ctx.fillStyle = UI_TEXT;
      ctx.fillText(title, bx + 14 * scale + nw + 8 * scale, by + bh / 2 + 0.5);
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
      'Batuan utuh',
      'Gigi bucket tak bisa menembus',
      fadeWindow(t, 4.8, 10.4),
      26,
      -34,
      '#ff453a'
    );
  }
  if (t >= 10.6 && t < GM02_CUT1) {
    uiCard(ctx, w, h * 0.17, scale, fadeWindow(t, 10.6, GM02_CUT1, 0.35, 0.2), 'Drilling & Blasting', 'Pemecahan batuan terkendali di tambang terbuka', true);
  }

  // Shot 2: Pola 20 Lubang & Penetrasi Tricone Bit 3D 6.8 m
  const h2 = GM02_HOLES[2];
  if (t >= 28.8 && t < 33.4) {
    const dep = Math.min(6.8, Math.max(0, ((t - GM02_T.drillTouch) / (GM02_T.drillDeepDone - GM02_T.drillTouch)) * 6.8)).toFixed(1).replace('.', ',');
    drawCalloutPin3D(
      ctx,
      project,
      [h2.x, BENCH_A_Y + 0.35, h2.z],
      `Mata bor · ${dep} m`,
      'Menembus batuan keras',
      fadeWindow(t, 28.8, 33.4),
      32,
      -28,
      '#ff9f0a'
    );
  }

  if (t >= 64.4 && t < 67.6) {
    drawCalloutPin3D(
      ctx,
      project,
      [-71.0, BENCH_A_Y + 0.5, 0.0],
      'Area aman',
      'Tidak ada orang & alat di zona ledakan',
      fadeWindow(t, 64.4, 67.6),
      24,
      -34,
      '#30d158'
    );
  }

  // Shot 4: Urutan Baris Blast & Evaluasi 3 Kelas Fragmentasi 3D di Muckpile
  if (t >= 82.0 && t < GM02_SKIPS[4][0]) {
    const a = fadeWindow(t, 82.0, GM02_SKIPS[4][0]);
    drawCalloutPin3D(
      ctx,
      project,
      [-48.5, -12.2, 2.0],
      'Fragmen ideal',
      '0,4–0,8 m · mudah diserok',
      a,
      -24,
      -46,
      '#30d158'
    );
    drawCalloutPin3D(
      ctx,
      project,
      [GM02_BENCH.oversizePos.x, FLOOR_Y + 1.2, GM02_BENCH.oversizePos.z],
      'Bongkahan besar',
      'Lebih dari 1,9 m · perlu dipecah lagi',
      a,
      26,
      -32,
      '#ff453a'
    );
  }

  // Shot 5: Muatan & Reaksi Suspensi Playtest Haul Truck HT 09
  if (t >= 98.5 && t < GM02_T.truckDepart + 0.6) {
    const tp = truckPose(t);
    const tons = Math.round(tp.fill * 36);
    drawCalloutPin3D(
      ctx,
      project,
      [tp.x, tp.y + 3.8, tp.z],
      `Muatan · ${tons} ton`,
      'Haul truck HT 09',
      fadeWindow(t, 98.5, GM02_T.truckDepart + 0.6),
      -26,
      -40,
      '#0a84ff'
    );
  }

  // Shot 6: Primary Crusher & Seismograf Pemantau Getaran 3D + Closing Card
  if (t >= 139.2 && t < 145.3) {
    drawCalloutPin3D(
      ctx,
      project,
      [206.0, 6.2, -20.2],
      'Crusher primer',
      'Mulut hopper di lantai ROM pad',
      fadeWindow(t, 139.2, 145.3),
      28,
      -34,
      '#f59e0b'
    );
  }
  if (t >= GM02_T.shot6End - 3.6 && t <= GM02_T.shot6End - 0.3) {
    uiCard(ctx, w, h * 0.46, scale, fadeWindow(t, GM02_T.shot6End - 3.6, GM02_T.shot6End - 0.3, 0.5, 0.5), 'Breaking rock. Powering mining.', 'Controlled drilling & blasting', true);
  }

  drawInfographics(ctx, w, h, t, project, scale);

  // 3) Subtitle Narasi Bahasa Indonesia (Bawah Layar 9:16, Terbaca Tajam & Bersih)
  for (const cue of SHOW_SUBTITLES ? SUBTITLES : []) {
    if (t >= cue.t0 && t <= cue.t1) {
      const a = fadeWindow(t, cue.t0, cue.t1, 0.22, 0.22);
      ctx.save();
      ctx.globalAlpha = a;
      const fontPx = Math.round(14 * scale);
      ctx.font = `500 ${fontPx}px ${UI_FONT}`;
      const maxW = w * 0.8;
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
      const lh = Math.round(19.5 * scale);
      const padX = 16 * scale;
      const padY = 10 * scale;
      const bh = lines.length * lh + padY * 2;
      const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2;
      const bx = (w - bw) * 0.5;
      const by = h - bh - 72 * scale;
      glass(ctx, bx, by, bw, bh, 14 * scale, scale);
      ctx.fillStyle = UI_TEXT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, w * 0.5, by + padY + idx * lh + 1 * scale);
      });
      ctx.restore();
      break;
    }
  }

  if (SHOW_WORD_CAPTIONS) drawWordCaption(ctx, w, h, tFilm, scale);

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
