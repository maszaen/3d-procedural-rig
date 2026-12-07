/**
 * gm_01/emasSatuTruk.ts — Konten edukasi 9:16: "1 truk = berapa gram emas?"
 *
 * Proses (logika tambang emas terbuka + pabrik CIL, angka tipikal):
 *   1 Pengeboran pola bench (±6 m) → 2 Peledakan (ANFO) → 3 Pemuatan (excavator, 4 bucket ≈ 40 t)
 *   → 4 Pengangkutan lewat ramp → 5 Crusher primer → 6 Penggilingan SAG + ball mill (P80 ±75 µm)
 *   → 7 Pelarutan CIL (sianida encer + karbon aktif) → 8 Elusi & elektrowinning → 9 Peleburan → doré
 *   Hasil: 40 t × ±1 g/t × ±90% perolehan ≈ 36 g (± kubus emas 1,2 cm; massa jenis 19,3 g/cm³).
 * 3D = peta `gold_mine` (src/sim/goldMine.ts). Layer 2D = `registerOverlay` (filmOverlay.ts); segmen 2D murni pakai hide3D.
 */
import * as THREE from 'three';
import { SceneBuilder, type TK } from '../filmKit';
import type { RigmoProject } from '../rigmoFormat';
import { registerOverlay, type OverlayDraw, type OverlayProject } from '../filmOverlay';
import { GM_T, GM_POS, truckPose } from '../../sim/goldMine';

export const GM01_ID = 'gm01_emas';
type V3 = [number, number, number];

/* ═══════════════════════ Waktu segmen (detik film) ═══════════════════════ */
const T = {
  hookEnd: GM_T.drill0,
  drillEnd: GM_T.rigGone,
  blastEnd: 13.8,
  loadCloseEnd: 21.0,
  loadEnd: GM_T.depart,
  haulCut: GM_T.haulCut,
  dumpShot: GM_T.dump0,
  millShot: 41.0,
  cilShot: 45.0,
  to2D: 51.0,
  smelt: 55.6,
  result: 58.8,
  end: 65.0,
};

/* ═══════════════════════ Kamera ═══════════════════════ */
function pk(at: number, eye: V3, target: V3, curve: TK['curve'] = 'linear'): TK {
  return { at, mode: 'point', eye, target, curve };
}
/** Kamera mengikuti truk: key tiap 0.25 s (posisi dari fungsi truk yang sama dengan animasi). */
function followTruck(t0: number, t1: number, eyeOf: (p: { x: number; y: number; z: number; heading: number }, t: number) => V3, aimY = 2.5): TK[] {
  const keys: TK[] = [];
  for (let t = t0; t <= t1 + 1e-6; t += 0.25) {
    const p = truckPose(t);
    keys.push(pk(t, eyeOf(p, t), [p.x, p.y + aimY, p.z]));
  }
  return keys;
}

export function buildGM01(): RigmoProject {
  const b = new SceneBuilder(GM01_ID, 'Tambang Emas · 1 Truk = Berapa Gram Emas?', { lines: {} });

  // 1. Hook: drone turun pelan di atas pit
  b.shot(0, {
    label: 'Hook · drone di atas pit',
    focal: 24,
    aperture: 11,
    keys: [pk(0, [140, 115, 150], [-10, -14, 0], 'sineInOut'), pk(T.hookEnd, [112, 88, 122], [-14, -16, 2], 'sineInOut')],
  });
  // 2. Pengeboran: sudut rendah, dorong pelan ke mast
  b.shot(T.hookEnd, {
    label: 'Pengeboran · drill rig',
    focal: 26,
    aperture: 8,
    keys: [pk(T.hookEnd, [-40.5, -16.4, 23], [-50.4, -11.5, 13.5], 'sineInOut'), pk(T.drillEnd, [-42.2, -16.6, 20.5], [-50.4, -13.2, 13.8], 'sineInOut')],
  });
  // 3. Peledakan: wide dari bibir pit (jarak aman)
  b.shot(T.drillEnd, {
    label: 'Peledakan · wide dari bibir pit',
    focal: 42,
    aperture: 11,
    jolts: [[GM_T.blast + 0.12, 0.5, 14]],
    keys: [pk(T.drillEnd, [6, 6, 72], [-56, -10, 9], 'sineInOut'), pk(T.blastEnd, [2, 7.5, 70], [-56, -6, 9], 'sineInOut')],
  });
  // 4. Pemuatan dekat
  b.shot(T.blastEnd, {
    label: 'Pemuatan · excavator ke truk',
    focal: 30,
    aperture: 8,
    keys: [pk(T.blastEnd, [-23, -13.2, -13], [-44, -14.5, 5], 'sineInOut'), pk(T.loadCloseEnd, [-26, -13.6, -9], [-44, -14.5, 6], 'sineInOut')],
  });
  // 5. Pemuatan dari atas (counter tonase)
  b.shot(T.loadCloseEnd, {
    label: 'Pemuatan · tinggi',
    focal: 28,
    aperture: 11,
    keys: [pk(T.loadCloseEnd, [-14, 12, -26], [-45, -17, 6], 'sineInOut'), pk(T.loadEnd, [-20, 15, -30], [-44, -17, 4], 'sineInOut')],
  });
  // 6. Angkut dalam pit: drone mengikuti dari belakang-atas
  b.shot(T.loadEnd, {
    label: 'Angkut · truk menuju ramp',
    focal: 28,
    aperture: 11,
    keys: followTruck(T.loadEnd, T.haulCut, (p, t) => {
      const u = (t - T.loadEnd) / (T.haulCut - T.loadEnd);
      return [p.x + 22 - u * 6, p.y + 24 - u * 4, p.z + 26 - u * 4];
    }),
  });
  // 7. Tiba di ROM pad & mundur ke hopper
  b.shot(T.haulCut, {
    label: 'Angkut · tiba di pad crusher',
    focal: 30,
    aperture: 11,
    keys: followTruck(T.haulCut, T.dumpShot, (p, t) => {
      const u = (t - T.haulCut) / (T.dumpShot - T.haulCut);
      return [lerp(232, 228, u), p.y + lerp(14, 11, u), lerp(-70, -60, u)];
    }, 2.2),
  });
  // 8. Curah ke hopper (dari sisi utara, crusher terlihat)
  b.shot(T.dumpShot, {
    label: 'Crusher · curah ke hopper',
    focal: 30,
    aperture: 8,
    keys: [pk(T.dumpShot, [228, 13, -4], [206, 6.5, -25], 'sineInOut'), pk(T.millShot, [226, 12, -2], [206, 6, -24], 'sineInOut')],
  });
  // 9. Conveyor → mill
  b.shot(T.millShot, {
    label: 'Penggilingan · conveyor ke mill',
    focal: 26,
    aperture: 11,
    keys: [pk(T.millShot, [240, 26, 6], [206, 8, 36], 'sineInOut'), pk(T.cilShot, [238, 24, 40], [204, 8, 74], 'sineInOut')],
  });
  // 10. Tangki CIL dari udara
  b.shot(T.cilShot, {
    label: 'CIL · tangki pelarutan',
    focal: 26,
    aperture: 11,
    keys: [pk(T.cilShot, [312, 62, 14], [268, 6, 75], 'sineInOut'), pk(T.end, [296, 54, 30], [268, 6, 76], 'sineInOut')],
  });

  b.sfx(GM_T.blast, 'thunder', 1.0);
  b.sfx(GM_T.blast + 0.05, 'impact', 0.8);
  for (let k = 0; k < GM_T.passes; k++) b.sfx(GM_T.load0 + k * GM_T.pass + 2.3, 'impact', 0.35);
  b.sfx(GM_T.dump0 + 0.7, 'impact', 0.5);

  const p = b.build(T.end, {
    aspect: '9:16',
    summary: 'Konten edukasi tambang emas: dari pengeboran sampai doré — 1 truk 40 ton ≈ 36 gram emas.',
  });
  return p;
}

/* ═══════════════════════ Layer 2D ═══════════════════════ */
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
/** 0→1 masuk (dur), 1→0 keluar di akhir. */
function life(t: number, t0: number, t1: number, inD = 0.35, outD = 0.3) {
  return Math.min(ease((t - t0) / inD), ease((t1 - t) / outD));
}
const FONT = '"Segoe UI", "Inter", Arial, sans-serif';
const YEL = '#FFC21A';
const INK = '#0E1726';

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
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

interface Ctx {
  g: CanvasRenderingContext2D;
  w: number;
  h: number;
  u: number; // 1 unit = 1 px pada 1080×1920
  t: number;
  proj: OverlayProject;
}

/** Kartu langkah di atas (aman dari UI TikTok). */
function stepCard(c: Ctx, n: number, title: string, body: string, t0: number, t1: number) {
  const a = life(c.t, t0, t1);
  if (a <= 0) return;
  const { g, w, u } = c;
  const x = w * 0.06;
  const cw = w * 0.88;
  const y = c.h * 0.085 - (1 - a) * 40 * u;
  g.save();
  g.globalAlpha = a;
  g.font = `500 ${40 * u}px ${FONT}`;
  const lines = wrap(g, body, cw - 64 * u);
  const ch = 150 * u + lines.length * 52 * u;
  g.fillStyle = 'rgba(10,16,26,0.78)';
  rr(g, x, y, cw, ch, 34 * u);
  g.fill();
  // badge nomor
  g.fillStyle = YEL;
  g.beginPath();
  g.arc(x + 70 * u, y + 72 * u, 40 * u, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = INK;
  g.font = `800 ${46 * u}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(n), x + 70 * u, y + 74 * u);
  g.textAlign = 'left';
  g.fillStyle = '#FFFFFF';
  g.font = `800 ${54 * u}px ${FONT}`;
  g.fillText(title, x + 132 * u, y + 74 * u);
  g.fillStyle = '#E6EDF5';
  g.font = `500 ${40 * u}px ${FONT}`;
  lines.forEach((ln, i) => g.fillText(ln, x + 32 * u, y + 150 * u + i * 52 * u));
  // garis progres langkah (9 langkah)
  g.fillStyle = 'rgba(255,255,255,0.18)';
  rr(g, x + 32 * u, y + ch - 22 * u, cw - 64 * u, 6 * u, 3 * u);
  g.fill();
  g.fillStyle = YEL;
  rr(g, x + 32 * u, y + ch - 22 * u, (cw - 64 * u) * (n / 9), 6 * u, 3 * u);
  g.fill();
  g.restore();
}

/** Label menempel ke titik 3D (pill + garis + titik). */
function label3d(c: Ctx, v: THREE.Vector3, text: string, t0: number, t1: number, dx = 0, dy = -150) {
  const a = life(c.t, t0, t1, 0.3, 0.25);
  if (a <= 0) return;
  const s = c.proj(v);
  if (!s) return;
  const { g, u } = c;
  const lx = s.x + dx * u;
  const ly = s.y + dy * u * outBack((c.t - t0) / 0.45);
  g.save();
  g.globalAlpha = a;
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineWidth = 4 * u;
  g.beginPath();
  g.moveTo(s.x, s.y);
  g.lineTo(lx, ly);
  g.stroke();
  g.fillStyle = YEL;
  g.beginPath();
  g.arc(s.x, s.y, 11 * u, 0, Math.PI * 2);
  g.fill();
  g.font = `700 ${38 * u}px ${FONT}`;
  const tw = g.measureText(text).width;
  const pw = tw + 44 * u;
  const ph = 66 * u;
  const px = Math.max(16 * u, Math.min(c.w - pw - 16 * u, lx - pw / 2));
  g.fillStyle = 'rgba(255,255,255,0.96)';
  rr(g, px, ly - ph, pw, ph, ph / 2);
  g.fill();
  g.fillStyle = INK;
  g.textBaseline = 'middle';
  g.fillText(text, px + 22 * u, ly - ph / 2 + 2 * u);
  g.restore();
}

function bigText(c: Ctx, text: string, y: number, size: number, color: string, a: number, weight = 800) {
  const { g, w, u } = c;
  g.save();
  g.globalAlpha = a;
  g.font = `${weight} ${size * u}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lines = wrap(g, text, w * 0.86);
  lines.forEach((ln, i) => {
    const yy = y + (i - (lines.length - 1) / 2) * size * 1.18 * u;
    g.lineWidth = size * 0.16 * u;
    g.strokeStyle = 'rgba(8,12,20,0.85)';
    g.lineJoin = 'round';
    g.strokeText(ln, w / 2, yy);
    g.fillStyle = color;
    g.fillText(ln, w / 2, yy);
  });
  g.restore();
}

function tag(c: Ctx, text: string, x: number, y: number, bg: string, fg: string, a: number, size = 34) {
  const { g, u } = c;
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

/** Counter muatan truk saat pemuatan. */
function loadCounter(c: Ctx) {
  const a = life(c.t, T.blastEnd + 0.3, T.loadEnd + 0.8);
  if (a <= 0) return;
  const { g, w, u } = c;
  const fill = truckPose(Math.min(c.t, GM_T.dump0)).fill;
  const ton = Math.round(fill * 40);
  const x = w * 0.14;
  const y = c.h * 0.6;
  const cw = w * 0.72;
  g.save();
  g.globalAlpha = a;
  g.fillStyle = 'rgba(10,16,26,0.8)';
  rr(g, x, y, cw, 210 * u, 30 * u);
  g.fill();
  g.fillStyle = '#AFC0D2';
  g.font = `700 ${32 * u}px ${FONT}`;
  g.fillText('MUATAN TRUK', x + 34 * u, y + 56 * u);
  g.fillStyle = '#FFFFFF';
  g.font = `800 ${78 * u}px ${FONT}`;
  g.textAlign = 'right';
  g.fillText(`${ton} ton`, x + cw - 34 * u, y + 82 * u);
  g.textAlign = 'left';
  g.fillStyle = 'rgba(255,255,255,0.15)';
  rr(g, x + 34 * u, y + 118 * u, cw - 68 * u, 26 * u, 13 * u);
  g.fill();
  g.fillStyle = YEL;
  rr(g, x + 34 * u, y + 118 * u, Math.max(26 * u, (cw - 68 * u) * fill), 26 * u, 13 * u);
  g.fill();
  g.fillStyle = '#E6EDF5';
  g.font = `500 ${30 * u}px ${FONT}`;
  const passes = Math.round(fill * 4);
  g.fillText(`Bucket ${passes}/4  ·  kadar bijih ±1 gram emas/ton`, x + 34 * u, y + 184 * u);
  g.restore();
}

/* ── 2D murni ── */
function bg2d(c: Ctx) {
  const { g, w, h } = c;
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#13233A');
  gr.addColorStop(1, '#0A1220');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  // grid halus
  g.strokeStyle = 'rgba(255,255,255,0.04)';
  g.lineWidth = 2 * c.u;
  for (let x = 0; x < w; x += 90 * c.u) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, h);
    g.stroke();
  }
  for (let y = 0; y < h; y += 90 * c.u) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }
}
function arrowDown(c: Ctx, x: number, y0: number, y1: number, a: number) {
  const { g, u, t } = c;
  g.save();
  g.globalAlpha = a;
  g.strokeStyle = 'rgba(255,255,255,0.6)';
  g.lineWidth = 6 * u;
  g.setLineDash([16 * u, 14 * u]);
  g.lineDashOffset = -t * 60 * u;
  g.beginPath();
  g.moveTo(x, y0);
  g.lineTo(x, y1 - 26 * u);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.moveTo(x - 22 * u, y1 - 30 * u);
  g.lineTo(x + 22 * u, y1 - 30 * u);
  g.lineTo(x, y1);
  g.closePath();
  g.fill();
  g.restore();
}
function sub(c: Ctx, text: string, y: number, a: number, size = 36, color = '#DDE6F0') {
  const { g, w, u } = c;
  g.save();
  g.globalAlpha = a;
  g.font = `500 ${size * u}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  wrap(g, text, w * 0.8).forEach((ln, i) => g.fillText(ln, w / 2, y + i * size * 1.3 * u));
  g.restore();
}
function goldGrad(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, '#FFE58A');
  gr.addColorStop(0.45, '#F4C02E');
  gr.addColorStop(1, '#B9831A');
  return gr;
}

function sceneElution(c: Ctx) {
  const { g, w, h, u, t } = c;
  const lt = t - T.to2D;
  const cx = w / 2;
  // kolom elusi (karbon aktif)
  const a1 = ease(lt / 0.5);
  const colW = 260 * u;
  const colH = 420 * u;
  const colY = h * 0.3;
  g.save();
  g.globalAlpha = a1;
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.lineWidth = 5 * u;
  rr(g, cx - colW / 2, colY, colW, colH, 40 * u);
  g.fill();
  g.stroke();
  // butir karbon: emas memudar dari karbon seiring waktu
  const strip = clamp01((lt - 0.6) / 2.2);
  for (let i = 0; i < 90; i++) {
    const px = cx - colW / 2 + 30 * u + ((i * 53) % 200) * u;
    const py = colY + 40 * u + ((i * 97) % 340) * u;
    g.fillStyle = '#1B1B1B';
    g.beginPath();
    g.arc(px, py, 13 * u, 0, Math.PI * 2);
    g.fill();
    if ((i * 7) % 3 === 0 && hashPhase(i) > strip) {
      g.fillStyle = YEL;
      g.beginPath();
      g.arc(px + 4 * u, py - 3 * u, 4.5 * u, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
  tag(c, 'Karbon aktif berisi emas', cx, colY - 50 * u, YEL, INK, a1);
  sub(c, 'Larutan panas (±110 °C) melepas emas dari karbon', colY + colH + 60 * u, ease((lt - 0.4) / 0.5));
  // panah ke sel elektrowinning
  const a2 = ease((lt - 1.4) / 0.5);
  arrowDown(c, cx, colY + colH + 120 * u, colY + colH + 230 * u, a2);
  // sel elektrowinning
  const cellY = colY + colH + 250 * u;
  const cellW = 560 * u;
  const cellH = 300 * u;
  g.save();
  g.globalAlpha = a2;
  g.fillStyle = 'rgba(90,150,210,0.25)';
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.lineWidth = 5 * u;
  rr(g, cx - cellW / 2, cellY, cellW, cellH, 26 * u);
  g.fill();
  g.stroke();
  const grow = clamp01((lt - 2.0) / 2.2);
  for (let k = 0; k < 5; k++) {
    const kx = cx - cellW / 2 + 80 * u + k * 100 * u;
    // katoda (wol baja) → lapisan emas menebal
    g.fillStyle = '#8A949E';
    g.fillRect(kx - 14 * u, cellY - 30 * u, 28 * u, cellH - 10 * u);
    g.fillStyle = goldGrad(g, kx - 20 * u, cellY, kx + 20 * u, cellY + cellH);
    const gw = (4 + grow * 12) * u;
    g.fillRect(kx - 14 * u - gw, cellY + 30 * u, gw, (cellH - 60 * u) * grow + 6 * u);
    g.fillRect(kx + 14 * u, cellY + 30 * u, gw, (cellH - 60 * u) * grow + 6 * u);
    // ion emas bergerak ke katoda
    for (let j = 0; j < 3; j++) {
      const ph = (lt * 0.9 + j / 3 + k * 0.13) % 1;
      g.fillStyle = 'rgba(255,214,90,0.9)';
      g.beginPath();
      g.arc(kx - 50 * u + ph * 34 * u, cellY + 60 * u + j * 70 * u, 6 * u, 0, Math.PI * 2);
      g.fill();
    }
  }
  // kutub listrik
  g.fillStyle = '#E2474B';
  g.font = `800 ${40 * u}px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('−  arus listrik  +', cx, cellY - 60 * u);
  g.restore();
  tag(c, 'Elektrowinning', cx, cellY + cellH + 60 * u, '#FFFFFF', INK, a2);
  sub(c, 'Emas menempel di katoda lalu dikerok', cellY + cellH + 140 * u, ease((lt - 2.2) / 0.5));
}
function hashPhase(i: number) {
  const s = Math.sin(i * 91.7) * 43758.5;
  return s - Math.floor(s);
}

function sceneSmelt(c: Ctx) {
  const { g, w, h, u, t } = c;
  const lt = t - T.smelt;
  const cx = w / 2;
  const a = ease(lt / 0.4);
  // tungku
  const fy = h * 0.32;
  g.save();
  g.globalAlpha = a;
  g.fillStyle = '#3B4452';
  rr(g, cx - 250 * u, fy, 500 * u, 360 * u, 40 * u);
  g.fill();
  const glow = g.createRadialGradient(cx, fy + 200 * u, 10 * u, cx, fy + 200 * u, 220 * u);
  glow.addColorStop(0, 'rgba(255,190,80,1)');
  glow.addColorStop(0.5, 'rgba(255,110,30,0.8)');
  glow.addColorStop(1, 'rgba(255,60,0,0)');
  g.fillStyle = glow;
  g.fillRect(cx - 240 * u, fy + 20 * u, 480 * u, 330 * u);
  g.restore();
  tag(c, 'Tungku ±1.200 °C', cx, fy - 50 * u, '#FF7A2E', '#FFFFFF', a);
  // tuangan ke cetakan
  const pour = clamp01((lt - 0.8) / 0.9);
  const my = fy + 520 * u;
  if (pour > 0) {
    g.save();
    g.globalAlpha = a;
    g.strokeStyle = '#FFB13B';
    g.lineWidth = 18 * u;
    g.beginPath();
    g.moveTo(cx + 140 * u, fy + 330 * u);
    g.quadraticCurveTo(cx + 120 * u, fy + 430 * u, cx + 40 * u, my + 10 * u - (1 - pour) * 60 * u);
    g.stroke();
    g.restore();
  }
  // batang doré
  const bar = ease((lt - 1.6) / 0.6);
  const bw = 420 * u;
  const bh = 150 * u;
  g.save();
  g.globalAlpha = a;
  g.fillStyle = '#2A313B';
  rr(g, cx - bw / 2 - 20 * u, my, bw + 40 * u, bh + 30 * u, 18 * u);
  g.fill();
  if (bar > 0) {
    g.globalAlpha = a * bar;
    g.fillStyle = goldGrad(g, cx - bw / 2, my, cx + bw / 2, my + bh);
    rr(g, cx - bw / 2, my + 12 * u, bw, bh, 16 * u);
    g.fill();
    g.fillStyle = 'rgba(120,80,10,0.8)';
    g.font = `800 ${54 * u}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('DORÉ', cx, my + 12 * u + bh / 2);
  }
  g.restore();
  sub(c, 'Doré = campuran emas + perak.', my + bh + 110 * u, ease((lt - 1.8) / 0.5), 40, '#FFFFFF');
  sub(c, 'Dikirim ke refinery untuk dimurnikan jadi emas 99,99%.', my + bh + 170 * u, ease((lt - 2.1) / 0.5));
}

function sceneResult(c: Ctx) {
  const { g, w, h, u, t } = c;
  const lt = t - T.result;
  const cx = w / 2;
  bigText(c, 'Jadi, 1 truk = berapa emas?', h * 0.12, 64, '#FFFFFF', ease(lt / 0.4));
  const rows: Array<[string, string, number]> = [
    ['Bijih dalam 1 truk', '40 ton', 0.5],
    ['× Kadar emas', '±1 g/ton', 1.1],
    ['× Perolehan pabrik', '±90%', 1.7],
  ];
  const x0 = w * 0.1;
  const x1 = w * 0.9;
  rows.forEach(([k, v, d], i) => {
    const a = ease((lt - d) / 0.35);
    const y = h * 0.22 + i * 96 * u;
    g.save();
    g.globalAlpha = a;
    g.fillStyle = 'rgba(255,255,255,0.07)';
    rr(g, x0, y, x1 - x0, 80 * u, 20 * u);
    g.fill();
    g.fillStyle = '#C9D5E2';
    g.font = `600 ${38 * u}px ${FONT}`;
    g.textBaseline = 'middle';
    g.fillText(k, x0 + 30 * u, y + 42 * u);
    g.fillStyle = '#FFFFFF';
    g.font = `800 ${44 * u}px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(v, x1 - 30 * u, y + 42 * u);
    g.restore();
  });
  // hasil
  const ar = outBack((lt - 2.4) / 0.5);
  const ay = h * 0.22 + 3 * 96 * u + 40 * u;
  if (lt > 2.4) {
    g.save();
    g.globalAlpha = clamp01((lt - 2.4) / 0.2);
    g.translate(cx, ay + 70 * u);
    g.scale(ar, ar);
    g.fillStyle = YEL;
    rr(g, -(x1 - x0) / 2, -70 * u, x1 - x0, 140 * u, 30 * u);
    g.fill();
    g.fillStyle = INK;
    g.font = `900 ${72 * u}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('≈ 36 gram emas', 0, 4 * u);
    g.restore();
  }
  // perbandingan: truk vs kubus emas 1,2 cm
  const ac = ease((lt - 3.2) / 0.5);
  const by = h * 0.62;
  g.save();
  g.globalAlpha = ac;
  // siluet truk
  const tx = w * 0.12;
  const tw = w * 0.5;
  g.fillStyle = '#E7A919';
  g.beginPath();
  g.moveTo(tx, by + 40 * u);
  g.lineTo(tx + tw * 0.72, by + 10 * u);
  g.lineTo(tx + tw * 0.72, by + 150 * u);
  g.lineTo(tx, by + 150 * u);
  g.closePath();
  g.fill();
  g.fillRect(tx + tw * 0.74, by + 70 * u, tw * 0.26, 80 * u);
  g.fillStyle = '#8A6F58';
  g.beginPath();
  g.ellipse(tx + tw * 0.36, by + 40 * u, tw * 0.34, 40 * u, -0.12, Math.PI, 0);
  g.fill();
  g.fillStyle = '#16181B';
  for (const wx of [0.16, 0.56, 0.9]) {
    g.beginPath();
    g.arc(tx + tw * wx, by + 170 * u, 42 * u, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#FFFFFF';
  g.font = `700 ${34 * u}px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('40.000 kg batu', tx + tw / 2, by + 270 * u);
  // kubus emas kecil
  const gx = w * 0.8;
  const gy = by + 150 * u;
  const s = 34 * u;
  g.fillStyle = goldGrad(g, gx - s, gy - s, gx + s, gy + s);
  g.fillRect(gx - s / 2, gy - s, s, s);
  g.fillStyle = '#FFE9A0';
  g.beginPath();
  g.moveTo(gx - s / 2, gy - s);
  g.lineTo(gx - s / 2 + s * 0.35, gy - s * 1.3);
  g.lineTo(gx + s / 2 + s * 0.35, gy - s * 1.3);
  g.lineTo(gx + s / 2, gy - s);
  g.closePath();
  g.fill();
  g.fillStyle = '#C08A1C';
  g.beginPath();
  g.moveTo(gx + s / 2, gy - s);
  g.lineTo(gx + s / 2 + s * 0.35, gy - s * 1.3);
  g.lineTo(gx + s / 2 + s * 0.35, gy - s * 0.3);
  g.lineTo(gx + s / 2, gy);
  g.closePath();
  g.fill();
  g.fillStyle = '#FFFFFF';
  g.fillText('36 g', gx, by + 270 * u);
  g.fillStyle = '#C9D5E2';
  g.font = `500 ${30 * u}px ${FONT}`;
  g.fillText('kubus ±1,2 cm', gx, by + 312 * u);
  g.restore();
  sub(c, 'Sisa batuan (tailing) didetoksifikasi lalu disimpan di bendungan tailing.', h * 0.84, ease((lt - 4.2) / 0.5), 34);
}

/** Fungsi gambar utama konten (dipanggil engine tiap frame). */
const drawGM01: OverlayDraw = (g, w, h, t, proj) => {
  const c: Ctx = { g, w, h, u: h / 1920, t, proj };
  // ── transisi 3D → panel 2D (geser dari bawah)
  if (t >= T.to2D - 0.45 && t < T.to2D) {
    const k = ease((t - (T.to2D - 0.45)) / 0.45);
    g.save();
    g.translate(0, h * (1 - k));
    bg2d(c);
    g.restore();
    return;
  }
  if (t >= T.to2D) {
    bg2d(c);
    if (t < T.smelt) {
      stepCard(c, 8, 'ELUSI & ELEKTROWINNING', 'Emas dilepas dari karbon, lalu diendapkan dengan arus listrik.', T.to2D, T.smelt);
      sceneElution(c);
    } else if (t < T.result) {
      stepCard(c, 9, 'PELEBURAN', 'Endapan emas dilebur dan dicetak jadi batang doré.', T.smelt, T.result);
      sceneSmelt(c);
    } else {
      sceneResult(c);
      // fade akhir
      const f = ease((t - (T.end - 0.6)) / 0.6);
      if (f > 0) {
        g.fillStyle = `rgba(0,0,0,${f})`;
        g.fillRect(0, 0, w, h);
      }
    }
    return { hide3D: true, clear: 0x0a1220 };
  }

  // ── segmen 3D + overlay
  // hook
  if (t < T.hookEnd) {
    const a = life(t, 0.15, T.hookEnd, 0.4, 0.3);
    tag(c, 'PROSES TAMBANG EMAS', w / 2, h * 0.11, YEL, INK, a, 36);
    bigText(c, '1 truk tambang membawa ±40 ton batu.', h * 0.3, 70, '#FFFFFF', life(t, 0.3, T.hookEnd, 0.4, 0.3));
    const a2 = life(t, 1.3, T.hookEnd, 0.3, 0.3);
    if (a2 > 0) {
      g.save();
      const sc = outBack((t - 1.3) / 0.45);
      g.translate(w / 2, h * 0.43);
      g.scale(sc, sc);
      g.translate(-w / 2, -h * 0.43);
      bigText(c, 'Emas yang didapat… berapa gram?', h * 0.43, 76, YEL, a2, 900);
      g.restore();
    }
  }
  stepCard(c, 1, 'PENGEBORAN', 'Bench dibor berpola sedalam ±6 m sebagai tempat bahan peledak.', T.hookEnd, T.drillEnd);
  stepCard(c, 2, 'PELEDAKAN', 'Lubang diisi bahan peledak (ANFO), lalu diledakkan untuk memecah batuan keras.', T.drillEnd, T.blastEnd);
  if (t > T.drillEnd && t < GM_T.blast) {
    const blink = Math.sin(t * 14) > 0 ? 1 : 0.55;
    tag(c, '⚠  AREA DIKOSONGKAN', w / 2, h * 0.62, '#E2474B', '#FFFFFF', life(t, T.drillEnd + 0.1, GM_T.blast, 0.2, 0.15) * blink, 38);
  }
  stepCard(c, 3, 'PEMUATAN', 'Excavator memuat bijih ke truk angkut: 4 bucket ≈ 40 ton.', T.blastEnd, T.loadEnd);
  loadCounter(c);
  stepCard(c, 4, 'PENGANGKUTAN', 'Truk naik lewat ramp keluar pit menuju crusher.', T.loadEnd, T.dumpShot);
  stepCard(c, 5, 'PENGHANCURAN', 'Bijih dicurahkan ke hopper; crusher memecah bongkah jadi ±15 cm.', T.dumpShot, T.millShot);
  label3d(c, GM_POS.hopper, 'Hopper', T.dumpShot + 0.5, T.millShot, -170, -180);
  label3d(c, GM_POS.crusher, 'Crusher primer', T.dumpShot + 1.2, T.millShot, 120, 220);
  stepCard(c, 6, 'PENGGILINGAN', 'Batu + air digiling di mill jadi lumpur halus (slurry) ±0,075 mm.', T.millShot, T.cilShot);
  label3d(c, GM_POS.conveyorMid, 'Conveyor', T.millShot + 0.3, T.cilShot, -160, -120);
  label3d(c, GM_POS.sagMill, 'SAG mill', T.millShot + 1.4, T.cilShot, -40, -170);
  label3d(c, GM_POS.ballMill, 'Ball mill', T.millShot + 2.0, T.cilShot, 150, 140);
  stepCard(c, 7, 'PELARUTAN (CIL)', 'Sianida encer melarutkan emas; karbon aktif di dalam tangki menyerapnya.', T.cilShot, T.to2D - 0.4);
  label3d(c, GM_POS.cil, 'Tangki CIL', T.cilShot + 0.4, T.to2D - 0.4, -120, -210);
  label3d(c, new THREE.Vector3(252, 3.5, 30), 'Thickener', T.cilShot + 1.2, T.to2D - 0.4, -60, 170);
  label3d(c, new THREE.Vector3(300, 6.5, 40), 'Gold room', T.cilShot + 2.0, T.to2D - 0.4, 120, 160);
  return undefined;
};

registerOverlay(GM01_ID, drawGM01);
