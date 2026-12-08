/**
 * gm_01/emasSatuTruk.ts — Konten Edukasi TikTok Vertikal 9:16 (136 Detik / 2m 16s):
 *   "Gali 40.000 KG Batu Raksasa… Emasnya Cuma Segede Dadu?! Ini Proses Lengkap Tambang Emas!"
 *
 * Prinsip Produksi TikTok 9:16:
 *   • Kamera ULTRAWIDE (focal 13.5–17 mm) + Bukaan Tajam (f/15–f/16 → DOF blur sangat minim) agar seluruh alat berat,
 *     bench tambang, crusher, dan pabrik muat utuh tanpa terpotong di layar portrait.
 *   • Ritme cepat anti-bosan (26 cut kamera 3D @ 3–4.5 detik + speed-up simulasi 2.8×..5×, 1× hanya pada momen detail/ledakan).
 *   • Terintegrasi penuh dengan Track Timeline `2D / 2.5D Motion`: 4 segmen `full2d` (otomatis `hide3D: true` → 3D tidak dirender
 *     agar ringan, serta bisa digeser, di-insert shift, atau di-append langsung dari Timeline!).
 */
import * as THREE from 'three';
import { SceneBuilder, type TK } from '../filmKit';
import type { RigmoProject } from '../rigmoFormat';
import {
  registerMotionScene,
  registerOverlay,
  type MotionSceneEnv,
  type OverlayDraw,
  type OverlayProject,
} from '../filmOverlay';
import { GM_T, GM_POS, loadPassWindow, truckPose } from '../../sim/goldMine';

export const GM01_ID = 'gm01_emas';
type V3 = [number, number, number];

/* ═══════════════════════ Jadwal Cerita 3D (94.0 s 3D + 42.0 s Full 2.5D = 136.0 s Total Film!) ═══════════════════════ */
const S3D = {
  hook0: 0.0,
  hookMid: 4.2,
  hookEnd: 8.0, // → Insert 2.5D #1: Geologi & Penampang Bijih (10.0 s)
  drillWideEnd: 12.6,
  drillCloseEnd: 16.8,
  drillRetreatEnd: 20.0,
  blastWarnEnd: 22.9,
  blastImpactEnd: 27.2,
  blastMuckEnd: 30.8,
  loadDetailEnd: 36.0, // 1× close-up mekanisme lengan & 4-bar bucket excavator baru!
  loadFast1End: 40.6, // 2.8× timelapse
  loadFast2End: 46.2, // 40 ton penuh!
  haulStartEnd: 50.4, // 5× hyperlapse mulai menanjak ramp
  haulMidEnd: 54.6, // 5× hyperlapse tengah ramp + pickup pengawas
  haulPadEnd: 58.6, // tiba di ROM pad
  revPadEnd: 61.8, // mundur ke bumper hopper
  dumpSideEnd: 65.4, // angkat bak 52° & curah batu
  dumpHopperEnd: 69.8, // close-up batu masuk mulut crusher
  convClimbEnd: 73.6, // 3× conveyor menanjak ke gedung mill
  millInsideEnd: 77.2, // 3× SAG mill + Ball mill berputar cepat
  thickenerEnd: 80.2, // Thickener pengental slurry
  cilLowEnd: 84.2, // baterai 8 tangki CIL + jembatan agitator
  cilAerialEnd: 88.0, // → Insert 2.5D #2: Mikroskop CIL & Elektrowinning (14.0 s) + Insert 2.5D #3: Tungku Doré (9.0 s)
  tailPipeEnd: 91.0, // pipa detoksifikasi tailing
  tailDamEnd: 94.0, // → Insert 2.5D #4 (Akhir): 40 Ton Batu = 36g Emas & Skala Ekonomi (9.0 s)
};

function pk(at: number, eye: V3, target: V3, curve: TK['curve'] = 'sineInOut'): TK {
  return { at, mode: 'point', eye, target, curve };
}

function followTruck(
  t0: number,
  t1: number,
  eyeOf: (p: { x: number; y: number; z: number; heading: number }, t: number) => V3,
  aimY = 2.4,
  step = 0.25
): TK[] {
  const keys: TK[] = [];
  for (let t = t0; t <= t1 + 1e-6; t += step) {
    const p = truckPose(Math.min(t1, t));
    keys.push(pk(Math.min(t1, t), eyeOf(p, t), [p.x, p.y + aimY, p.z], 'linear'));
  }
  return keys;
}

export function buildGM01(): RigmoProject {
  const b = new SceneBuilder(GM01_ID, 'Tambang Emas 9:16 · 40 Ton Batu = Berapa Gram Emas? (Full Edukasi)', { lines: {} });

  // ── BABAK 1: HOOK VIRAL (0..8s 3D) — Ultrawide 14mm menukik ke dasar pit & melintasi armada aktif
  b.shot(S3D.hook0, {
    label: '01 · Hook · FPV Dive Bibir Pit',
    focal: 14,
    aperture: 16,
    keys: [
      pk(S3D.hook0, [118, 72, -92], [-22, -12, 4]),
      pk(S3D.hookMid, [58, 32, -56], [-34, -15, 6]),
    ],
  });
  b.shot(S3D.hookMid, {
    label: '02 · Hook · Low Ultrawide Armada Pit',
    focal: 14,
    aperture: 16,
    keys: [
      pk(S3D.hookMid, [30, -13.5, 22], [-35, -13, 8]),
      pk(S3D.hookEnd, [12, -12.0, 26], [-44, -13, 10]),
    ],
  });

  // ── BABAK 2: DRILLING 4× SPEED-UP (8..20s 3D)
  b.shot(S3D.hookEnd, {
    label: '03 · Drilling 4× · Low Angle Mast',
    focal: 14.5,
    aperture: 16,
    keys: [
      pk(S3D.hookEnd, [-38, -15.4, 24.5], [-53, -11.2, 13.5]),
      pk(S3D.drillWideEnd, [-44, -15.0, 23.0], [-56, -12.0, 13.5]),
    ],
  });
  b.shot(S3D.drillWideEnd, {
    label: '04 · Drilling 4× · Top-Down Grid 20 Lubang',
    focal: 15,
    aperture: 16,
    keys: [
      pk(S3D.drillWideEnd, [-56, 6.5, 27], [-57, -17.5, 9.5]),
      pk(S3D.drillCloseEnd, [-54, 4.0, 24], [-55, -17.5, 10.0]),
    ],
  });
  b.shot(S3D.drillCloseEnd, {
    label: '05 · Evakuasi Alat · Rig Mundur ke Zona Aman',
    focal: 15,
    aperture: 16,
    keys: [
      pk(S3D.drillCloseEnd, [-18, -8.0, 4], [-42, -15.5, 6]),
      pk(S3D.drillRetreatEnd, [6, -4.0, -8], [-22, -16.5, -10]),
    ],
  });

  // ── BABAK 3: BLASTING ANFO 1× REAL-TIME IMPACT (20..30.8s 3D)
  b.shot(S3D.drillRetreatEnd, {
    label: '06 · Perimeter Aman · Pickup Pengawas Bibir Pit',
    focal: 15,
    aperture: 16,
    keys: [
      pk(S3D.drillRetreatEnd, [142, 4.2, -48], [116, -2.0, -56]),
      pk(S3D.blastWarnEnd, [138, 4.8, -46], [-40, -14.0, 6]),
    ],
  });
  b.shot(S3D.blastWarnEnd, {
    label: '07 · BLAST! · Gelombang Ledakan ANFO (1×)',
    focal: 16,
    aperture: 16,
    jolts: [
      [GM_T.blast + 0.08, 0.62, 15],
      [GM_T.blast + 0.45, 0.28, 10],
    ],
    keys: [
      pk(S3D.blastWarnEnd, [-12, -2.0, 48], [-58, -13.5, 9]),
      pk(S3D.blastImpactEnd, [-16, 1.5, 44], [-58, -10.5, 9]),
    ],
  });
  b.shot(S3D.blastImpactEnd, {
    label: '08 · Muckpile 40+ Ton & Armada Masuk Posisi',
    focal: 15,
    aperture: 16,
    keys: [
      pk(S3D.blastImpactEnd, [-16, -8.5, -18], [-44, -15.5, 6]),
      pk(S3D.blastMuckEnd, [-24, -11.5, -12], [-45, -15.5, 6]),
    ],
  });

  // ── BABAK 4: LOADING EXCAVATOR 70T (Pass 1 @ 1× Detail 4-Bar Linkage → Pass 2–4 @ 2.8× Timelapse)
  b.shot(S3D.blastMuckEnd, {
    label: '09 · Close-Up 1× · Lengan & 4-Bar Bucket Excavator',
    focal: 15.5,
    aperture: 15,
    keys: [
      pk(S3D.blastMuckEnd, [-35.5, -13.6, 15.5], [-49.5, -15.0, 6.2]),
      pk(S3D.loadDetailEnd, [-31.0, -12.4, 13.5], [-41.5, -14.2, 5.8]),
    ],
  });
  b.shot(S3D.loadDetailEnd, {
    label: '10 · Loading 2.8× · Sudut Rendah Heroik HT-09',
    focal: 14,
    aperture: 16,
    keys: [
      pk(S3D.loadDetailEnd, [-27.5, -14.6, -5.5], [-42.0, -14.5, 5.2]),
      pk(S3D.loadFast1End, [-26.0, -13.2, 2.5], [-41.5, -14.2, 5.5]),
    ],
  });
  b.shot(S3D.loadFast1End, {
    label: '11 · Loading 2.8× · Overhead Counter 40 Ton Penuh',
    focal: 15,
    aperture: 16,
    keys: [
      pk(S3D.loadFast1End, [-24, 3.0, -14], [-41, -15.5, 5.5]),
      pk(S3D.loadFast2End, [-20, 6.5, -18], [-40, -15.5, 5.0]),
    ],
  });

  // ── BABAK 5: HAULING 5× HYPERLAPSE NAIK RAMP 12% (46.2..58.6s 3D)
  b.shot(S3D.loadFast2End, {
    label: '12 · Hauling 5× · Truk 40T Mulai Menanjak Ramp',
    focal: 14,
    aperture: 16,
    keys: followTruck(S3D.loadFast2End, S3D.haulStartEnd, (p, t) => {
      const u = (t - S3D.loadFast2End) / (S3D.haulStartEnd - S3D.loadFast2End);
      return [p.x + 15 - u * 3, p.y + 10 + u * 3, p.z - 16 - u * 2];
    }),
  });
  b.shot(S3D.haulStartEnd, {
    label: '13 · Hauling 5× · Drone Hyperlapse Tanjakan Pit',
    focal: 14,
    aperture: 16,
    keys: followTruck(S3D.haulStartEnd, S3D.haulMidEnd, (p, t) => {
      const u = (t - S3D.haulStartEnd) / (S3D.haulMidEnd - S3D.haulStartEnd);
      return [p.x - 18 + u * 8, p.y + 15 + u * 4, p.z - 20];
    }),
  });
  b.shot(S3D.haulMidEnd, {
    label: '14 · Hauling 5× · Keluar Bibir Pit ke ROM Pad',
    focal: 15,
    aperture: 16,
    keys: followTruck(S3D.haulMidEnd, S3D.haulPadEnd, (p) => [p.x - 16, p.y + 11, p.z - 19], 2.3),
  });

  // ── BABAK 6: CRUSHER PRIMER & DUMPING 52° (58.6..69.8s 3D)
  b.shot(S3D.haulPadEnd, {
    label: '15 · ROM Pad · Mundur Presisi ke Bumper Hopper',
    focal: 15,
    aperture: 16,
    keys: followTruck(S3D.haulPadEnd, S3D.revPadEnd, (p) => [p.x + 14, p.y + 7.5, p.z - 11], 2.3),
  });
  b.shot(S3D.revPadEnd, {
    label: '16 · Dumping · Hoist Hidrolik Angkat Bak 52°',
    focal: 14.5,
    aperture: 16,
    keys: [
      pk(S3D.revPadEnd, [223, 12.0, -34], [206, 8.2, -24]),
      pk(S3D.dumpSideEnd, [221, 13.5, -24], [206, 8.0, -23]),
    ],
  });
  b.shot(S3D.dumpSideEnd, {
    label: '17 · Primary Crusher · 40 Ton Batu Masuk Mulut Hopper',
    focal: 14.5,
    aperture: 16,
    jolts: [[GM_T.dump0 + 0.8, 0.22, 9]],
    keys: [
      pk(S3D.dumpSideEnd, [193, 13.5, -9], [206, 7.2, -21]),
      pk(S3D.dumpHopperEnd, [196, 12.2, -7], [206, 6.8, -19]),
    ],
  });

  // ── BABAK 7: CONVEYOR, SAG MILL, BALL MILL & THICKENER 3× SPEED (69.8..80.2s 3D)
  b.shot(S3D.dumpHopperEnd, {
    label: '18 · Overland Conveyor 3× · Batu Pecah Naik ke Mill',
    focal: 14.5,
    aperture: 16,
    keys: [
      pk(S3D.dumpHopperEnd, [223, 14.5, 4], [206, 7.5, 22]),
      pk(S3D.convClimbEnd, [224, 21.0, 38], [206, 12.5, 56]),
    ],
  });
  b.shot(S3D.convClimbEnd, {
    label: '19 · Grinding Mill 3× · Drum Raksasa SAG & Ball Mill',
    focal: 14,
    aperture: 16,
    keys: [
      pk(S3D.convClimbEnd, [192, 9.6, 98], [207, 6.2, 76]),
      pk(S3D.millInsideEnd, [220, 9.2, 97], [207, 6.2, 76]),
    ],
  });
  b.shot(S3D.millInsideEnd, {
    label: '20 · Thickener Ø26m · Pengental Lumpur Bijih (Slurry)',
    focal: 15,
    aperture: 16,
    keys: [
      pk(S3D.millInsideEnd, [234, 18.0, 12], [252, 3.5, 30]),
      pk(S3D.thickenerEnd, [242, 20.0, 8], [254, 4.5, 36]),
    ],
  });

  // ── BABAK 8: BATERAI 8 TANGKI CIL (CARBON-IN-LEACH) (80.2..88.0s 3D)
  b.shot(S3D.thickenerEnd, {
    label: '21 · Tangki CIL · Jembatan Inspeksi & Agitator',
    focal: 14.5,
    aperture: 16,
    keys: [
      pk(S3D.thickenerEnd, [232, 17.5, 52], [264, 10.5, 72]),
      pk(S3D.cilLowEnd, [242, 18.5, 48], [274, 10.5, 75]),
    ],
  });
  b.shot(S3D.cilLowEnd, {
    label: '22 · Baterai 2×4 CIL & Gold Room dari Udara',
    focal: 15,
    aperture: 16,
    keys: [
      pk(S3D.cilLowEnd, [312, 42.0, 30], [272, 8.0, 72]),
      pk(S3D.cilAerialEnd, [318, 34.0, 44], [282, 7.0, 62]),
    ],
  });

  // ── BABAK 9: PIPA DETOKSIFIKASI & BENDUNGAN TAILING (88.0..94.0s 3D)
  b.shot(S3D.cilAerialEnd, {
    label: '23 · Pipa Slurry & Gold Room Pemurnian',
    focal: 15,
    aperture: 16,
    keys: [
      pk(S3D.cilAerialEnd, [316, 18.0, 22], [306, 4.5, 52]),
      pk(S3D.tailPipeEnd, [332, 22.0, 44], [348, 2.5, 76]),
    ],
  });
  b.shot(S3D.tailPipeEnd, {
    label: '24 · Bendungan Tailing & Sabuk Hutan Reklamasi',
    focal: 14.5,
    aperture: 16,
    keys: [
      pk(S3D.tailPipeEnd, [330, 38.0, 12], [378, 1.0, 72]),
      pk(S3D.tailDamEnd, [345, 46.0, 4], [380, 1.0, 74]),
    ],
  });

  // Cue efek suara 3D (otomatis ikut tergeser selaras oleh `insert2D`)
  b.sfx(GM_T.blast, 'thunder', 1.0);
  b.sfx(GM_T.blast + 0.06, 'impact', 0.85);
  for (let k = 0; k < GM_T.passes; k++) {
    const w = loadPassWindow(k);
    b.sfx(w.t0 + w.dur * 0.72, 'impact', 0.38);
  }
  b.sfx(GM_T.dump0 + 0.7, 'impact', 0.55);

  // ── SISIPAN & APPEND SEGMEN MOTION 2D / 2.5D PENUH DI TIMELINE (`mode: 'full2d'` → Render 3D OFF!)
  // Total = 94.0 s (3D) + 10.0 + 14.0 + 9.0 + 9.0 (2.5D) = 136.0 detik (2 menit 16 detik)!
  b.insert2D(S3D.hookEnd, 10.0, 'gm_geology_25d', '2.5D · Penampang Geologi & Kadar 1 PPM', '#8B5CF6');
  b.insert2D(S3D.cilAerialEnd, 14.0, 'gm_cil_elution_25d', '2.5D · Mikroskop CIL, Elusi 110°C & Elektrowinning', '#0EA5E9');
  b.insert2D(S3D.cilAerialEnd, 9.0, 'gm_smelt_dore_25d', '2.5D · Tungku Induksi 1.200°C & Cetak Doré', '#F97316');
  b.insert2D(S3D.tailDamEnd, 9.0, 'gm_payoff_scale_25d', '2.5D · 40 Ton Batu = Kubus Emas 36 Gram!', '#EAB308');

  return b.build(S3D.tailDamEnd, {
    aspect: '9:16',
    mood: 'mine',
    summary:
      'Konten edukasi pertambangan vertikal 9:16 (2m 16s): ultrawide tajam, simulasi dipercepat, dan 4 segmen motion 2.5D pada timeline.',
  });
}

/* ═══════════════════════ UTILITAS GRAFIS KANVAS 9:16 (1080×1920 SAFE-ZONE TIKTOK) ═══════════════════════ */
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const outBack = (x: number) => {
  const t = clamp01(x);
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
function life(t: number, t0: number, t1: number, inD = 0.3, outD = 0.25) {
  return Math.min(ease((t - t0) / inD), ease((t1 - t) / outD));
}

const FONT = '"Segoe UI", "Inter", system-ui, Arial, sans-serif';
const YEL = '#FFC21A';
const CYAN = '#38BDF8';
const INK = '#0B1320';

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5));
  g.beginPath();
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const tryL = cur ? `${cur} ${w}` : w;
    if (g.measureText(tryL).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = tryL;
  }
  if (cur) lines.push(cur);
  return lines;
}

function goldGrad(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, '#FFF0A8');
  gr.addColorStop(0.45, '#F6C42E');
  gr.addColorStop(1, '#B57B14');
  return gr;
}

interface Ctx {
  g: CanvasRenderingContext2D;
  w: number;
  h: number;
  u: number;
  t: number;
  proj: OverlayProject;
}

/** Kartu edukasi atas + lencana kecepatan simulasi (aman dari tombol like/komentar/caption TikTok). */
function stepCard(c: Ctx, stepNo: number, totalSteps: number, speedBadge: string, title: string, body: string, t0: number, t1: number) {
  const a = life(c.t, t0, t1);
  if (a <= 0) return;
  const { g, w, u } = c;
  const x = w * 0.055;
  const cw = w * 0.89;
  const y = c.h * 0.068 - (1 - a) * 36 * u;
  g.save();
  g.globalAlpha = a;
  g.font = `500 ${36 * u}px ${FONT}`;
  const lines = wrap(g, body, cw - 60 * u);
  const ch = 148 * u + lines.length * 46 * u;

  g.fillStyle = 'rgba(9, 15, 26, 0.84)';
  g.strokeStyle = 'rgba(255, 194, 26, 0.42)';
  g.lineWidth = 2.5 * u;
  rr(g, x, y, cw, ch, 30 * u);
  g.fill();
  g.stroke();

  // Lingkaran nomor tahap
  g.fillStyle = YEL;
  g.beginPath();
  g.arc(x + 62 * u, y + 66 * u, 36 * u, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = INK;
  g.font = `900 ${40 * u}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(stepNo), x + 62 * u, y + 68 * u);

  // Judul tahap
  g.textAlign = 'left';
  g.fillStyle = '#FFFFFF';
  g.font = `800 ${44 * u}px ${FONT}`;
  g.fillText(title, x + 116 * u, y + 54 * u);

  // Pill indikator speed-up simulasi
  g.font = `800 ${25 * u}px ${FONT}`;
  const bw = g.measureText(speedBadge).width + 28 * u;
  const isFast = speedBadge.includes('×') && !speedBadge.includes('1×');
  g.fillStyle = isFast ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 194, 26, 0.22)';
  rr(g, x + 116 * u, y + 80 * u, bw, 36 * u, 18 * u);
  g.fill();
  g.fillStyle = isFast ? '#7DD3FC' : YEL;
  g.fillText(speedBadge, x + 130 * u, y + 99 * u);

  // Isi penjelasan singkat padat
  g.fillStyle = '#E6EEF8';
  g.font = `500 ${36 * u}px ${FONT}`;
  lines.forEach((ln, i) => g.fillText(ln, x + 30 * u, y + 148 * u + i * 46 * u));

  // Progress bar keseluruhan proses
  g.fillStyle = 'rgba(255,255,255,0.15)';
  rr(g, x + 30 * u, y + ch - 18 * u, cw - 60 * u, 6 * u, 3 * u);
  g.fill();
  g.fillStyle = YEL;
  rr(g, x + 30 * u, y + ch - 18 * u, (cw - 60 * u) * (stepNo / totalSteps), 6 * u, 3 * u);
  g.fill();
  g.restore();
}

function label3d(c: Ctx, v: THREE.Vector3, text: string, t0: number, t1: number, dx = 0, dy = -145) {
  const a = life(c.t, t0, t1, 0.25, 0.2);
  if (a <= 0) return;
  const s = c.proj(v);
  if (!s) return;
  const { g, u } = c;
  const lx = s.x + dx * u;
  const ly = s.y + dy * u * outBack((c.t - t0) / 0.4);
  g.save();
  g.globalAlpha = a;
  g.strokeStyle = 'rgba(255, 194, 26, 0.95)';
  g.lineWidth = 4 * u;
  g.beginPath();
  g.moveTo(s.x, s.y);
  g.lineTo(lx, ly);
  g.stroke();
  g.fillStyle = YEL;
  g.beginPath();
  g.arc(s.x, s.y, 11 * u, 0, Math.PI * 2);
  g.fill();
  g.font = `800 ${34 * u}px ${FONT}`;
  const tw = g.measureText(text).width;
  const pw = tw + 42 * u;
  const ph = 62 * u;
  const px = Math.max(18 * u, Math.min(c.w * 0.88 - pw, lx - pw / 2));
  g.fillStyle = 'rgba(11, 19, 32, 0.92)';
  g.strokeStyle = YEL;
  g.lineWidth = 3 * u;
  rr(g, px, ly - ph, pw, ph, ph / 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#FFFFFF';
  g.textBaseline = 'middle';
  g.fillText(text, px + 21 * u, ly - ph / 2 + 2 * u);
  g.restore();
}

function bigText(g: CanvasRenderingContext2D, w: number, u: number, text: string, y: number, size: number, color: string, a: number, weight = 800) {
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  g.font = `${weight} ${size * u}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lines = wrap(g, text, w * 0.86);
  lines.forEach((ln, i) => {
    const yy = y + (i - (lines.length - 1) / 2) * size * 1.18 * u;
    g.lineWidth = size * 0.16 * u;
    g.strokeStyle = 'rgba(7, 11, 20, 0.9)';
    g.lineJoin = 'round';
    g.strokeText(ln, w / 2, yy);
    g.fillStyle = color;
    g.fillText(ln, w / 2, yy);
  });
  g.restore();
}

function pillTag(g: CanvasRenderingContext2D, u: number, text: string, x: number, y: number, bg: string, fg: string, a: number, size = 32) {
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  g.font = `800 ${size * u}px ${FONT}`;
  const tw = g.measureText(text).width;
  g.fillStyle = bg;
  rr(g, x - tw / 2 - 24 * u, y - size * 0.95 * u, tw + 48 * u, size * 1.9 * u, size * 0.95 * u);
  g.fill();
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y + 2 * u);
  g.restore();
}

/** Telemetri muatan truk & estimasi gram emas real-time saat pemuatan excavator. */
function loadTelemetryCard(c: Ctx) {
  const a = life(c.t, S3D.blastMuckEnd + 0.2, S3D.loadFast2End + 0.4);
  if (a <= 0) return;
  const { g, w, u } = c;
  const fill = truckPose(Math.min(c.t, GM_T.dump0)).fill;
  const ton = Math.round(fill * 40);
  const gramEst = (fill * 36).toFixed(1);
  const x = w * 0.08;
  const y = c.h * 0.66;
  const cw = w * 0.78;
  g.save();
  g.globalAlpha = a;
  g.fillStyle = 'rgba(9, 15, 26, 0.85)';
  g.strokeStyle = 'rgba(255,255,255,0.18)';
  g.lineWidth = 2 * u;
  rr(g, x, y, cw, 206 * u, 28 * u);
  g.fill();
  g.stroke();

  g.fillStyle = '#9DB2C8';
  g.font = `700 ${28 * u}px ${FONT}`;
  g.fillText('TELEMETRI BAK HT-09', x + 30 * u, y + 48 * u);
  g.fillStyle = YEL;
  g.font = `800 ${32 * u}px ${FONT}`;
  g.fillText(`≈ ${gramEst} g Au`, x + 30 * u, y + 88 * u);

  g.fillStyle = '#FFFFFF';
  g.font = `900 ${72 * u}px ${FONT}`;
  g.textAlign = 'right';
  g.fillText(`${ton} / 40 t`, x + cw - 30 * u, y + 78 * u);
  g.textAlign = 'left';

  g.fillStyle = 'rgba(255,255,255,0.14)';
  rr(g, x + 30 * u, y + 118 * u, cw - 60 * u, 24 * u, 12 * u);
  g.fill();
  g.fillStyle = goldGrad(g, x + 30 * u, 0, x + cw - 30 * u, 0);
  rr(g, x + 30 * u, y + 118 * u, Math.max(24 * u, (cw - 60 * u) * fill), 24 * u, 12 * u);
  g.fill();

  const passNo = Math.min(4, Math.max(1, Math.ceil(fill * 4 + 0.05)));
  g.fillStyle = '#DCE6F2';
  g.font = `600 ${28 * u}px ${FONT}`;
  g.fillText(`Siklus Bucket ${passNo}/4 · Bucket 4,5 m³ (±10 ton batuan/sekop)`, x + 30 * u, y + 174 * u);
  g.restore();
}

/* ═══════════════════════ OVERLAY 3D UTAMA (DIPANGGIL DENGAN WAKTU 3D EFEKTIF) ═══════════════════════ */
const drawGM01Base3D: OverlayDraw = (g, w, h, t, proj) => {
  const c: Ctx = { g, w, h, u: h / 1920, t, proj };
  const { u } = c;

  // HOOK (0..8s 3D)
  if (t < S3D.hookEnd) {
    pillTag(g, u, 'EDUKASI TAMBANG MODERN · 9:16', w / 2, h * 0.095, YEL, INK, life(t, 0.1, S3D.hookEnd, 0.3, 0.25), 32);
    bigText(g, w, u, '1 Truk Raksasa = 40.000 KG Batu!', h * 0.23, 66, '#FFFFFF', life(t, 0.25, S3D.hookEnd, 0.35, 0.25), 900);
    const aHook2 = life(t, 1.4, S3D.hookEnd, 0.3, 0.25);
    if (aHook2 > 0) {
      const sc = outBack((t - 1.4) / 0.42);
      g.save();
      g.translate(w / 2, h * 0.355);
      g.scale(sc, sc);
      g.translate(-w / 2, -h * 0.355);
      bigText(g, w, u, 'Tapi emas murninya cuma segede DADU?!', h * 0.355, 68, YEL, aHook2, 900);
      g.restore();
    }
    pillTag(
      g,
      u,
      'Tonton 2 menit: dari ledakan pit sampai emas batangan!',
      w / 2,
      h * 0.75,
      'rgba(11,19,32,0.88)',
      '#7DD3FC',
      life(t, 3.2, S3D.hookEnd, 0.35, 0.25),
      30
    );
    return;
  }

  // TAHAP 1: DRILLING 4×
  stepCard(
    c,
    1,
    10,
    '⚡ 4× HYPERLAPSE',
    'DRILLING POLA BENCH',
    'Drill rig mengebor 20 lubang pola grid sedalam ±6 meter di lantai bench untuk ruang pengisian bahan peledak.',
    S3D.hookEnd,
    S3D.drillRetreatEnd
  );
  label3d(c, new THREE.Vector3(-56, -15, 13.5), 'Pola 4×5 Lubang @ 3,5 m', S3D.drillWideEnd + 0.3, S3D.drillCloseEnd, 0, -130);

  // TAHAP 2: BLASTING 1×
  stepCard(
    c,
    2,
    10,
    '💥 1× REAL-TIME IMPACT',
    'PELEDAKAN BERUNTUN (ANFO)',
    'Radius 500 m dikosongkan pengawas; pemicu tunda milidetik memecah batuan keras menjadi 40+ ton muckpile siap gali.',
    S3D.drillRetreatEnd,
    S3D.blastMuckEnd
  );
  if (t > S3D.drillRetreatEnd + 0.3 && t < GM_T.blast) {
    const cnt = Math.max(1, Math.ceil(GM_T.blast - t));
    const pulse = 0.8 + 0.2 * Math.sin(t * 18);
    pillTag(g, u, `⚠ SIRENE BLASTING · HITUNG MUNDUR ${cnt}…`, w / 2, h * 0.66, '#DC2626', '#FFFFFF', pulse, 36);
  }

  // TAHAP 3: LOADING EXCAVATOR (1× Detail → 2.8× Timelapse)
  const loadBadge = t < S3D.loadDetailEnd ? '🔍 1× DETAIL 4-BAR LINKAGE' : '⏩ 2.8× TIMELAPSE LOADING';
  stepCard(
    c,
    3,
    10,
    loadBadge,
    'PEMUATAN EXCAVATOR 70 TON',
    'Gigi ripper & mekanisme 4-bar bucket 4,5 m³ menyendok batu hasil ledakan; tepat 4 sekop memenuhi truk 40 ton.',
    S3D.blastMuckEnd,
    S3D.loadFast2End
  );
  loadTelemetryCard(c);

  // TAHAP 4: HAULING RAMP 5×
  stepCard(
    c,
    4,
    10,
    '🚀 5× RAMP HYPERLAPSE',
    'PENGANGKUTAN RAMP 12%',
    'Haul truck 380 kW mendaki tanjakan pit dari −18 m ke +6 m dijaga tanggul safety berm setinggi setengah ban.',
    S3D.loadFast2End,
    S3D.haulPadEnd
  );

  // TAHAP 5: CRUSHER PRIMER
  stepCard(
    c,
    5,
    10,
    '⚙ 1.8× → 1× HEAVY DUMP',
    'PRIMARY GYRATORY CRUSHER',
    'Bak diangkat 52° oleh silinder hoist krom; bongkah batu 80 cm langsung diremukkan menjadi kerikil ≤12 cm.',
    S3D.haulPadEnd,
    S3D.dumpHopperEnd
  );
  label3d(c, GM_POS.hopper, 'Hopper & Gantry Crusher', S3D.revPadEnd + 0.4, S3D.dumpHopperEnd, -110, -155);
  label3d(c, GM_POS.crusher, 'Ruang Pemecah Primer', S3D.dumpSideEnd + 0.4, S3D.dumpHopperEnd, 95, 185);

  // TAHAP 6: CONVEYOR, SAG & BALL MILL 3×
  stepCard(
    c,
    6,
    10,
    '⏩ 3× PROCESS SPEED',
    'SAG MILL & BALL MILL',
    'Conveyor mengirim bijih ke drum bola baja berputar hingga hancur sehalus bedak (75 mikron) bercampur air.',
    S3D.dumpHopperEnd,
    S3D.thickenerEnd
  );
  label3d(c, GM_POS.conveyorMid, 'Overland Conveyor', S3D.dumpHopperEnd + 0.3, S3D.convClimbEnd, -80, -130);
  label3d(c, GM_POS.sagMill, 'SAG Mill Ø8 m', S3D.convClimbEnd + 0.3, S3D.millInsideEnd, -110, -150);
  label3d(c, GM_POS.ballMill, 'Ball Mill Halus', S3D.convClimbEnd + 0.8, S3D.millInsideEnd, 110, 145);
  label3d(c, new THREE.Vector3(252, 4.0, 30), 'Thickener Ø26 m', S3D.millInsideEnd + 0.2, S3D.thickenerEnd, 0, -140);

  // TAHAP 7: PELARUTAN CIL
  stepCard(
    c,
    7,
    10,
    '🧪 3× AGITATOR LEACHING',
    '8 TANGKI CARBON-IN-LEACH',
    'Lumpur bijih diaduk 24 jam bersama reagen pelarut encer & butir karbon aktif yang menangkap ion emas terlarut.',
    S3D.thickenerEnd,
    S3D.cilAerialEnd
  );
  label3d(c, GM_POS.cil, 'Baterai 2×4 Tangki CIL', S3D.thickenerEnd + 0.3, S3D.cilAerialEnd, -80, -165);
  label3d(c, new THREE.Vector3(300, 6.5, 40), 'Gold Room & Refinery', S3D.cilLowEnd + 0.4, S3D.cilAerialEnd, 80, 150);

  // TAHAP 10 (3D sebelum Payoff 2.5D): DETOKSIFIKASI TAILING & LINGKUNGAN
  stepCard(
    c,
    10,
    10,
    '🌿 PENGELOLAAN TAILING',
    'DETOKSIFIKASI & REKLAMASI',
    '99,99% sisa lumpur batuan dinetralkan di instalasi detoksifikasi sebelum ditampung aman di kolam tailing kedap.',
    S3D.cilAerialEnd,
    S3D.tailDamEnd
  );
  label3d(c, GM_POS.tailing, 'Kolam Tailing Terdetoksifikasi', S3D.tailPipeEnd + 0.2, S3D.tailDamEnd, 0, -145);
};

registerOverlay(GM01_ID, drawGM01Base3D);

/* ═══════════════════════ TEMPLATE SEGMEN MOTION 2D / 2.5D TIMELINE (`hide3D: true` → 3D OFF!) ═══════════════════════ */

function draw25DBackdrop(g: CanvasRenderingContext2D, w: number, h: number, u: number, t: number, topHex: string, botHex: string, badge: string) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, topHex);
  gr.addColorStop(1, botHex);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);

  // Grid isometrik bergerak tipis
  g.strokeStyle = 'rgba(255,255,255,0.045)';
  g.lineWidth = 2 * u;
  const step = 88 * u;
  const shift = (t * 22 * u) % step;
  for (let x = -step; x < w + step; x += step) {
    g.beginPath();
    g.moveTo(x + shift, 0);
    g.lineTo(x + shift, h);
    g.stroke();
  }
  for (let y = -step; y < h + step; y += step) {
    g.beginPath();
    g.moveTo(0, y + shift);
    g.lineTo(w, y + shift);
    g.stroke();
  }
  pillTag(g, u, badge, w / 2, h * 0.065, 'rgba(255,194,26,0.18)', YEL, 1, 27);
}

/** Gambar balok isometrik 2.5D ber-shading 3 sisi (atas, kiri, kanan). */
function isoBox(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  depth: number,
  cTop: string,
  cLeft: string,
  cRight: string
) {
  // Atas
  g.fillStyle = cTop;
  g.beginPath();
  g.moveTo(cx, cy - ry);
  g.lineTo(cx + rx, cy);
  g.lineTo(cx, cy + ry);
  g.lineTo(cx - rx, cy);
  g.closePath();
  g.fill();
  // Kiri
  g.fillStyle = cLeft;
  g.beginPath();
  g.moveTo(cx - rx, cy);
  g.lineTo(cx, cy + ry);
  g.lineTo(cx, cy + ry + depth);
  g.lineTo(cx - rx, cy + depth);
  g.closePath();
  g.fill();
  // Kanan
  g.fillStyle = cRight;
  g.beginPath();
  g.moveTo(cx + rx, cy);
  g.lineTo(cx, cy + ry);
  g.lineTo(cx, cy + ry + depth);
  g.lineTo(cx + rx, cy + depth);
  g.closePath();
  g.fill();
}

// 1) 2.5D PENAMPANG GEOLOGI BAWAH TANAH & EKSPLORASI INTI BOR (10.0 s)
registerMotionScene({
  id: 'gm_geology_25d',
  label: '2.5D · Penampang Geologi & Kadar 1 PPM',
  defaultMode: 'full2d',
  defaultSec: 10.0,
  color: '#8B5CF6',
  clear: 0x0b1322,
  draw: (env: MotionSceneEnv) => {
    const { g, w, h, u, progress, localSec } = env;
    draw25DBackdrop(g, w, h, u, localSec, '#16213A', '#090F1C', 'MODE 2.5D · GEOLOGI & EKSPLORASI');
    bigText(g, w, u, 'Kenapa Harus Gali Lubang Sebesar Itu?', h * 0.135, 54, '#FFFFFF', ease(localSec / 0.45), 900);

    // Blok penampang bumi 2.5D berlapis
    const cx = w * 0.5;
    const baseY = h * 0.36;
    const rx = w * 0.37;
    const ry = 105 * u;
    const enter = outBack(localSec / 0.6);
    g.save();
    g.translate(cx, baseY + 180 * u);
    g.scale(enter, enter);
    g.translate(-cx, -(baseY + 180 * u));

    // Lapisan 3 (Bawah): Batuan Induk & Urat Emas Kuarsa
    isoBox(g, cx, baseY + 230 * u, rx, ry, 165 * u, '#4B5563', '#374151', '#1F2937');
    // Lapisan 2 (Tengah): Saprolit & Laterit Lapuk
    isoBox(g, cx, baseY + 110 * u, rx, ry, 120 * u, '#B45309', '#92400E', '#78350F');
    // Lapisan 1 (Atas): Tanah Pucuk & Hutan + Cekungan Bench Terasering
    isoBox(g, cx, baseY, rx, ry, 110 * u, '#4D7C0F', '#9A3412', '#7C2D12');
    // Terasering Pit 2.5D di permukaan atas
    for (let b = 0; b < 3; b++) {
      const s = 0.62 - b * 0.16;
      isoBox(g, cx, baseY + b * 24 * u, rx * s, ry * s, 24 * u, '#A16207', '#713F12', '#522D0C');
    }

    // Urat bijih emas (ore body) berpendar di kedalaman
    const pulse = 0.65 + 0.35 * Math.sin(localSec * 5);
    g.save();
    g.globalAlpha = pulse;
    g.strokeStyle = YEL;
    g.lineWidth = 14 * u;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx - rx * 0.52, baseY + 285 * u);
    g.quadraticCurveTo(cx - rx * 0.08, baseY + 235 * u, cx + rx * 0.48, baseY + 320 * u);
    g.stroke();
    for (let i = 0; i < 18; i++) {
      const px = cx - rx * 0.5 + ((i * 67) % 100) * 0.01 * rx;
      const py = baseY + 245 * u + ((i * 43) % 100) * 1.15 * u;
      g.fillStyle = i % 2 === 0 ? '#FFF099' : YEL;
      g.beginPath();
      g.arc(px, py, (4 + (i % 3) * 2) * u, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // Sinar bor eksplorasi (Core Drilling) menembus lapisan menuju urat emas
    const drillU = clamp01((localSec - 0.7) / 2.4);
    for (let d = -1; d <= 1; d++) {
      const dx = cx + d * rx * 0.34;
      const topP = baseY + Math.abs(d) * 18 * u;
      const tipY = topP + drillU * 310 * u;
      g.strokeStyle = '#38BDF8';
      g.lineWidth = 5 * u;
      g.setLineDash([12 * u, 8 * u]);
      g.beginPath();
      g.moveTo(dx, topP - 55 * u);
      g.lineTo(dx, tipY);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#7DD3FC';
      g.beginPath();
      g.arc(dx, tipY, 9 * u, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // Kartu fakta bawah
    const cards: Array<[string, string, string, number]> = [
      ['KADAR EMAS ALAMI', '±1 Gram / Ton Batu', 'Hanya 0,0001% (1 bagian per sejuta)! Emas tak terlihat mata.', 1.0],
      ['TERASERING BENCH 6 M', 'Sudut Lereng Aman ±45°', 'Dibuat berjenjang agar dinding pit puluhan meter tidak longsor.', 2.8],
      ['STRIPPING RATIO', 'Kupas Batuan Penutup', 'Bor inti memetakan posisi urat bijih agar ekskavasi presisi & hemat.', 4.6],
    ];
    cards.forEach(([tagTxt, valTxt, descTxt, delay], idx) => {
      const a = ease((localSec - delay) / 0.45);
      if (a <= 0) return;
      const cyCard = h * 0.63 + idx * 146 * u;
      const x0 = w * 0.07;
      const cw = w * 0.86;
      g.save();
      g.globalAlpha = a;
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.strokeStyle = idx === 0 ? 'rgba(255,194,26,0.55)' : 'rgba(56,189,248,0.38)';
      g.lineWidth = 2.5 * u;
      rr(g, x0, cyCard, cw, 128 * u, 24 * u);
      g.fill();
      g.stroke();
      g.fillStyle = idx === 0 ? YEL : CYAN;
      g.font = `800 ${27 * u}px ${FONT}`;
      g.fillText(tagTxt, x0 + 26 * u, cyCard + 36 * u);
      g.fillStyle = '#FFFFFF';
      g.font = `900 ${34 * u}px ${FONT}`;
      g.textAlign = 'right';
      g.fillText(valTxt, x0 + cw - 26 * u, cyCard + 38 * u);
      g.textAlign = 'left';
      g.fillStyle = '#D7E3F0';
      g.font = `500 ${26.5 * u}px ${FONT}`;
      g.fillText(descTxt, x0 + 26 * u, cyCard + 88 * u);
      g.restore();
    });

    // Bar progres klip kecil di bawah
    g.fillStyle = 'rgba(255,255,255,0.16)';
    rr(g, w * 0.2, h * 0.93, w * 0.6, 8 * u, 4 * u);
    g.fill();
    g.fillStyle = '#A78BFA';
    rr(g, w * 0.2, h * 0.93, w * 0.6 * progress, 8 * u, 4 * u);
    g.fill();
    return { hide3D: true, clear: 0x0b1322 };
  },
});

// 2) 2.5D MIKROSKOP CIL, KOLOM ELUSI 110°C & SEL ELEKTROWINNING (14.0 s)
registerMotionScene({
  id: 'gm_cil_elution_25d',
  label: '2.5D · Mikroskop CIL, Elusi 110°C & Elektrowinning',
  defaultMode: 'full2d',
  defaultSec: 14.0,
  color: '#0EA5E9',
  clear: 0x091322,
  draw: (env: MotionSceneEnv) => {
    const { g, w, h, u, localSec } = env;
    draw25DBackdrop(g, w, h, u, localSec, '#10263F', '#08111E', 'TAHAP 8 · EKSTRAKSI KIMIA & LISTRIK (2.5D)');
    bigText(g, w, u, 'Dari Lumpur Halus Jadi Emas Padat!', h * 0.13, 52, '#FFFFFF', ease(localSec / 0.4), 900);

    const cx = w / 2;
    // PANEL ATAS: Karbon Aktif & Kolom Elusi 110°C
    const topA = ease(localSec / 0.5);
    const boxX = w * 0.07;
    const boxW = w * 0.86;
    const topY = h * 0.19;
    const topH = 510 * u;
    g.save();
    g.globalAlpha = topA;
    g.fillStyle = 'rgba(14, 30, 52, 0.85)';
    g.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    g.lineWidth = 3 * u;
    rr(g, boxX, topY, boxW, topH, 32 * u);
    g.fill();
    g.stroke();

    pillTag(g, u, '1 · ADSORPSI KARBON AKTIF → ELUSI PANAS 110 °C', cx, topY + 46 * u, CYAN, INK, 1, 27);

    // Tabung kolom elusi 2.5D di kiri-tengah & zoom pori karbon di kanan
    const colX = w * 0.27;
    const colY = topY + 100 * u;
    const colW = 210 * u;
    const colH = 320 * u;
    const stripU = clamp01((localSec - 2.2) / 4.2);
    const eluteGrad = g.createLinearGradient(colX - colW / 2, colY, colX + colW / 2, colY);
    eluteGrad.addColorStop(0, '#1E3A5F');
    eluteGrad.addColorStop(0.5, '#2C5282');
    eluteGrad.addColorStop(1, '#172A45');
    g.fillStyle = eluteGrad;
    g.strokeStyle = '#93C5FD';
    g.lineWidth = 4 * u;
    rr(g, colX - colW / 2, colY, colW, colH, 36 * u);
    g.fill();
    g.stroke();

    // Butir karbon aktif di dalam kolom + partikel Au terlepas
    for (let i = 0; i < 42; i++) {
      const gx = colX - colW * 0.36 + ((i * 47) % 100) * 0.0072 * colW;
      const gy = colY + 34 * u + ((i * 73) % 100) * 2.5 * u;
      g.fillStyle = '#14171C';
      g.beginPath();
      g.arc(gx, gy, 13 * u, 0, Math.PI * 2);
      g.fill();
      const threshold = ((i * 29) % 100) / 100;
      if (threshold > stripU * 0.88) {
        g.fillStyle = YEL;
        g.beginPath();
        g.arc(gx + 4 * u, gy - 3 * u, 5 * u, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Lensa pembesar mikroskop pori karbon di sisi kanan panel atas
    const magX = w * 0.68;
    const magY = topY + 255 * u;
    const magR = 138 * u;
    g.fillStyle = '#0D1829';
    g.strokeStyle = YEL;
    g.lineWidth = 5 * u;
    g.beginPath();
    g.arc(magX, magY, magR, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // Bola karbon berpori besar
    g.fillStyle = '#222730';
    g.beginPath();
    g.arc(magX, magY, 82 * u, 0, Math.PI * 2);
    g.fill();
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2 + localSec * 0.6;
      const rad = lerp(74 * u, 118 * u, stripU);
      const ax = magX + Math.cos(ang) * rad;
      const ay = magY + Math.sin(ang) * rad;
      g.fillStyle = YEL;
      g.beginPath();
      g.arc(ax, ay, 13 * u, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = INK;
      g.font = `900 ${14 * u}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('Au', ax, ay + 1 * u);
    }
    g.fillStyle = '#DCE8F5';
    g.font = `600 ${27 * u}px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(stripU < 0.35 ? 'Karbon mengikat ion Au' : '110 °C melepas Au ke larutan kaya', w * 0.5, topY + topH - 34 * u);
    g.restore();

    // Panah aliran larutan kaya emas menuju Sel Elektrowinning
    const flowA = ease((localSec - 3.0) / 0.7);
    if (flowA > 0) {
      g.save();
      g.globalAlpha = flowA;
      g.strokeStyle = YEL;
      g.lineWidth = 8 * u;
      g.setLineDash([18 * u, 12 * u]);
      g.lineDashOffset = -localSec * 90 * u;
      g.beginPath();
      g.moveTo(cx, topY + topH + 10 * u);
      g.lineTo(cx, topY + topH + 95 * u);
      g.stroke();
      g.setLineDash([]);
      g.restore();
    }

    // PANEL BAWAH: Sel Elektrowinning 2.5D (5 Katoda Wol Baja Berlapis Emas!)
    const ewA = ease((localSec - 3.4) / 0.7);
    const botY = topY + topH + 105 * u;
    const botH = 580 * u;
    if (ewA > 0) {
      g.save();
      g.globalAlpha = ewA;
      g.fillStyle = 'rgba(14, 30, 52, 0.88)';
      g.strokeStyle = 'rgba(255, 194, 26, 0.55)';
      g.lineWidth = 3 * u;
      rr(g, boxX, botY, boxW, botH, 32 * u);
      g.fill();
      g.stroke();

      pillTag(g, u, '2 · SEL ELEKTROWINNING (ARUS LISTRIK DC)', cx, botY + 48 * u, YEL, INK, 1, 27);

      const tankX = w * 0.14;
      const tankW = w * 0.72;
      const tankY = botY + 115 * u;
      const tankH = 310 * u;
      g.fillStyle = 'rgba(38, 118, 178, 0.28)';
      g.strokeStyle = '#7DD3FC';
      g.lineWidth = 4 * u;
      rr(g, tankX, tankY, tankW, tankH, 24 * u);
      g.fill();
      g.stroke();

      const plateGrow = clamp01((localSec - 4.4) / 6.5);
      for (let k = 0; k < 5; k++) {
        const kx = tankX + 86 * u + k * ((tankW - 172 * u) / 4);
        // Batang katoda baja
        g.fillStyle = '#94A3B8';
        g.fillRect(kx - 11 * u, tankY - 24 * u, 22 * u, tankH - 12 * u);
        // Endapan emas menebal di kedua sisi katoda
        const gw = (4 + plateGrow * 16) * u;
        g.fillStyle = goldGrad(g, kx - 26 * u, tankY, kx + 26 * u, tankY + tankH);
        rr(g, kx - 11 * u - gw, tankY + 24 * u, gw * 2 + 22 * u, (tankH - 52 * u) * (0.25 + 0.75 * plateGrow), 10 * u);
        g.fill();
        // Ion Au+ bergerak menempel ke katoda
        for (let j = 0; j < 3; j++) {
          const ph = ((localSec * 1.15 + j / 3 + k * 0.17) % 1 + 1) % 1;
          g.fillStyle = '#FFE57F';
          g.beginPath();
          g.arc(kx - 48 * u + ph * 38 * u, tankY + 56 * u + j * 86 * u, 6.5 * u, 0, Math.PI * 2);
          g.fill();
        }
      }

      g.fillStyle = '#F8FAFC';
      g.font = `700 ${32 * u}px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(`Endapan Lumpur Emas di Katoda: ${Math.round(plateGrow * 100)}%`, cx, botY + botH - 86 * u);
      g.fillStyle = '#BFD0E2';
      g.font = `500 ${28 * u}px ${FONT}`;
      g.fillText('Lumpur emas (gold sludge) dikerok & siap dilebur di Gold Room!', cx, botY + botH - 40 * u);
      g.restore();
    }

    return { hide3D: true, clear: 0x091322 };
  },
});

// 3) 2.5D TUNGKU PELEBURAN 1.200°C & CETAK BATANG DORÉ (9.0 s)
registerMotionScene({
  id: 'gm_smelt_dore_25d',
  label: '2.5D · Tungku Induksi 1.200°C & Cetak Doré',
  defaultMode: 'full2d',
  defaultSec: 9.0,
  color: '#F97316',
  clear: 0x120c08,
  draw: (env: MotionSceneEnv) => {
    const { g, w, h, u, localSec } = env;
    draw25DBackdrop(g, w, h, u, localSec, '#2A150B', '#110A07', 'TAHAP 9 · GOLD ROOM SMELTING (2.5D)');
    bigText(g, w, u, 'Peleburan 1.200 °C → Batang Doré!', h * 0.135, 56, '#FFFFFF', ease(localSec / 0.4), 900);

    const cx = w / 2;
    const tilt = smooth01((localSec - 0.6) / 1.4) * 0.42;
    const fy = h * 0.31;

    // Tungku krusibel miring menuang emas cair
    g.save();
    g.translate(cx - 50 * u, fy + 120 * u);
    g.rotate(tilt);
    const glow = g.createRadialGradient(0, -20 * u, 16 * u, 0, 0, 240 * u);
    glow.addColorStop(0, 'rgba(255, 224, 110, 0.95)');
    glow.addColorStop(0.55, 'rgba(255, 115, 24, 0.55)');
    glow.addColorStop(1, 'rgba(255, 60, 0, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(0, -10 * u, 240 * u, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = '#333B48';
    g.strokeStyle = '#F97316';
    g.lineWidth = 5 * u;
    rr(g, -170 * u, -145 * u, 340 * u, 275 * u, 38 * u);
    g.fill();
    g.stroke();
    // Bibir tuang krusibel
    g.fillStyle = '#FFE074';
    rr(g, -140 * u, -135 * u, 280 * u, 60 * u, 20 * u);
    g.fill();
    g.restore();

    pillTag(g, u, '🔥 TITIK LEBUR EMAS: 1.064 °C (TUNGKU ±1.200 °C)', cx, fy - 75 * u, '#EA580C', '#FFFFFF', 1, 28);

    // Aliran emas cair parabola + percikan pijar ke cetakan bawah
    const pour = clamp01((localSec - 1.2) / 1.0) * (1 - clamp01((localSec - 6.2) / 0.7));
    const moldY = h * 0.62;
    if (pour > 0.02) {
      g.save();
      g.globalAlpha = pour;
      g.strokeStyle = '#FFD447';
      g.lineWidth = 22 * u;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx + 125 * u, fy + 140 * u);
      g.quadraticCurveTo(cx + 150 * u, fy + 310 * u, cx + 30 * u, moldY + 18 * u);
      g.stroke();
      g.strokeStyle = '#FFF7CC';
      g.lineWidth = 8 * u;
      g.stroke();

      for (let i = 0; i < 16; i++) {
        const ph = ((localSec * 1.9 + i * 0.11) % 1 + 1) % 1;
        const sx = cx + 30 * u + Math.cos(i * 2.4) * ph * 155 * u;
        const sy = moldY + 10 * u - Math.sin(ph * Math.PI) * 120 * u;
        g.fillStyle = '#FFE57F';
        g.beginPath();
        g.arc(sx, sy, (5 - ph * 3.5) * u, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    // Cetakan grafit + Batang Emas Doré 2.5D isometrik berkilau
    const fillBar = clamp01((localSec - 1.8) / 3.4);
    isoBox(g, cx, moldY + 46 * u, 250 * u, 86 * u, 74 * u, '#262C36', '#1B2028', '#13171D');
    if (fillBar > 0.02) {
      const bh = (20 + fillBar * 66) * u;
      isoBox(g, cx, moldY + 36 * u - fillBar * 42 * u, 205 * u, 68 * u, bh, '#FFE680', '#F59E0B', '#B45309');
      g.save();
      g.fillStyle = 'rgba(105, 58, 6, 0.88)';
      g.font = `900 ${40 * u}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('DORÉ · Au-Ag', cx, moldY + 34 * u - fillBar * 42 * u);
      g.restore();
    }

    // Penjelasan pemurnian akhir
    const infoA = ease((localSec - 3.2) / 0.6);
    if (infoA > 0) {
      g.save();
      g.globalAlpha = infoA;
      g.fillStyle = 'rgba(255,255,255,0.08)';
      rr(g, w * 0.08, h * 0.77, w * 0.84, 185 * u, 26 * u);
      g.fill();
      g.fillStyle = YEL;
      g.font = `800 ${34 * u}px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('Batang Doré (±85–90% Emas + Perak)', cx, h * 0.77 + 58 * u);
      g.fillStyle = '#E6EEF8';
      g.font = `500 ${31 * u}px ${FONT}`;
      g.fillText('Dikirim ke Refinery untuk dimurnikan jadi emas 99,99% (24 Karat)!', cx, h * 0.77 + 124 * u);
      g.restore();
    }

    return { hide3D: true, clear: 0x120c08 };
  },
});

// 4) 2.5D PAYOFF AKHIR: 40.000 KG BATU VS KUBUS EMAS 1,24 CM = 36 GRAM! (9.0 s)
registerMotionScene({
  id: 'gm_payoff_scale_25d',
  label: '2.5D · 40 Ton Batu = Kubus Emas 36 Gram!',
  defaultMode: 'full2d',
  defaultSec: 9.0,
  color: '#EAB308',
  clear: 0x0a1220,
  draw: (env: MotionSceneEnv) => {
    const { g, w, h, u, localSec } = env;
    draw25DBackdrop(g, w, h, u, localSec, '#152540', '#09101D', 'JAWABAN AKHIR · SKALA & EKONOMI TAMBANG');
    bigText(g, w, u, 'Jadi, 1 Truk 40 Ton = Berapa Emas?', h * 0.13, 56, '#FFFFFF', ease(localSec / 0.35), 900);

    const rows: Array<[string, string, number]> = [
      ['1 · Muatan Bijih 1 Haul Truck', '40.000 kg (40 Ton)', 0.4],
      ['2 · × Kadar Emas Rata-Rata', '±1,0 gram / ton', 0.9],
      ['3 · × Efisiensi Pabrik (Recovery)', '±90% terambil', 1.4],
    ];
    const x0 = w * 0.08;
    const cw = w * 0.84;
    rows.forEach(([k, v, d], i) => {
      const a = ease((localSec - d) / 0.35);
      if (a <= 0) return;
      const y = h * 0.205 + i * 88 * u;
      g.save();
      g.globalAlpha = a;
      g.fillStyle = 'rgba(255,255,255,0.07)';
      rr(g, x0, y, cw, 74 * u, 18 * u);
      g.fill();
      g.fillStyle = '#C9D7E6';
      g.font = `600 ${33 * u}px ${FONT}`;
      g.textBaseline = 'middle';
      g.fillText(k, x0 + 26 * u, y + 38 * u);
      g.fillStyle = '#FFFFFF';
      g.font = `800 ${36 * u}px ${FONT}`;
      g.textAlign = 'right';
      g.fillText(v, x0 + cw - 26 * u, y + 38 * u);
      g.restore();
    });

    // Banner Hasil Utama 36 Gram Emas
    if (localSec > 2.0) {
      const sc = outBack((localSec - 2.0) / 0.45);
      const cyRes = h * 0.425;
      g.save();
      g.translate(w / 2, cyRes);
      g.scale(sc, sc);
      g.fillStyle = goldGrad(g, -cw / 2, -64 * u, cw / 2, 64 * u);
      rr(g, -cw / 2, -62 * u, cw, 124 * u, 28 * u);
      g.fill();
      g.fillStyle = INK;
      g.font = `900 ${66 * u}px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('= 36 GRAM EMAS MURNI!', 0, 3 * u);
      g.restore();
    }

    // Perbandingan Visual 2.5D: Siluet Haul Truck 40 Ton vs Kubus Emas 1,24 cm!
    const compA = ease((localSec - 2.7) / 0.5);
    if (compA > 0) {
      const by = h * 0.54;
      g.save();
      g.globalAlpha = compA;
      // Truk raksasa di kiri
      const tx = w * 0.11;
      const tw = w * 0.48;
      g.fillStyle = '#E8A81A';
      g.beginPath();
      g.moveTo(tx, by + 40 * u);
      g.lineTo(tx + tw * 0.74, by + 8 * u);
      g.lineTo(tx + tw * 0.74, by + 150 * u);
      g.lineTo(tx, by + 150 * u);
      g.closePath();
      g.fill();
      g.fillRect(tx + tw * 0.75, by + 68 * u, tw * 0.25, 82 * u);
      g.fillStyle = '#8B6F56';
      g.beginPath();
      g.ellipse(tx + tw * 0.37, by + 38 * u, tw * 0.34, 38 * u, -0.1, Math.PI, 0);
      g.fill();
      g.fillStyle = '#1E2228';
      for (const wx of [0.2, 0.86]) {
        g.beginPath();
        g.arc(tx + tw * wx, by + 166 * u, 42 * u, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#FFFFFF';
      g.font = `800 ${33 * u}px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('40.000 KG BATU', tx + tw * 0.5, by + 250 * u);

      // Kubus emas 2.5D mungil 1,24 cm di kanan (dengan ring pendaran!)
      const gx = w * 0.79;
      const gy = by + 126 * u;
      const pulseR = (54 + Math.sin(localSec * 6) * 10) * u;
      g.strokeStyle = 'rgba(255, 214, 70, 0.55)';
      g.lineWidth = 4 * u;
      g.beginPath();
      g.arc(gx, gy + 12 * u, pulseR, 0, Math.PI * 2);
      g.stroke();
      isoBox(g, gx, gy, 32 * u, 18 * u, 30 * u, '#FFF0A0', '#F59E0B', '#B45309');

      g.fillStyle = YEL;
      g.font = `900 ${36 * u}px ${FONT}`;
      g.fillText('36 GRAM', gx, by + 236 * u);
      g.fillStyle = '#CBD7E6';
      g.font = `600 ${27 * u}px ${FONT}`;
      g.fillText('Kubus ±1,24 cm!', gx, by + 276 * u);
      g.restore();
    }

    // Kenapa tetap untung? (Skala ekonomi ratusan truk per hari!)
    const econA = ease((localSec - 3.6) / 0.5);
    if (econA > 0) {
      g.save();
      g.globalAlpha = econA;
      g.fillStyle = 'rgba(56, 189, 248, 0.14)';
      g.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      g.lineWidth = 2.5 * u;
      rr(g, x0, h * 0.77, cw, 180 * u, 24 * u);
      g.fill();
      g.stroke();
      g.fillStyle = '#7DD3FC';
      g.font = `800 ${32 * u}px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('Kok Masih Untung Besar?', w / 2, h * 0.77 + 50 * u);
      g.fillStyle = '#FFFFFF';
      g.font = `600 ${30 * u}px ${FONT}`;
      g.fillText('36 g ≈ Rp 50+ Juta/truk × ratusan ritase truk tiap hari non-stop 24 jam!', w / 2, h * 0.77 + 116 * u);
      g.restore();
    }

    return { hide3D: true, clear: 0x0a1220 };
  },
});

// 5) TEMPLATE BONUS SIAP PAKAI DI MENU `+ APPEND` / `+ SHIFT` TIMELINE
registerMotionScene({
  id: 'gm_quiz_cta_2d',
  label: '2D · Quiz Cepat & Outro Edukasi Tambang',
  defaultMode: 'full2d',
  defaultSec: 6.0,
  color: '#10B981',
  clear: 0x081a17,
  draw: (env: MotionSceneEnv) => {
    const { g, w, h, u, localSec } = env;
    draw25DBackdrop(g, w, h, u, localSec, '#0F2E28', '#071513', 'QUIZ CEPAT · EDUKASI PERTAMBANGAN');
    bigText(g, w, u, 'Kalau 1 Cincin Emas = 5 Gram…', h * 0.3, 60, '#FFFFFF', ease(localSec / 0.4), 900);
    bigText(g, w, u, '1 Truk 40 Ton Batu Bisa Jadi ±7 Cincin Emas!', h * 0.44, 62, YEL, ease((localSec - 0.8) / 0.45), 900);
    pillTag(g, u, 'Komoditas tambang apa lagi yang mau dibahas? Tulis di komentar!', w / 2, h * 0.64, 'rgba(255,255,255,0.12)', '#A7F3D0', ease((localSec - 1.5) / 0.45), 29);
    return { hide3D: true, clear: 0x081a17 };
  },
});

function smooth01(x: number) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}
