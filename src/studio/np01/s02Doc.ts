/**
 * np01/s02Doc.ts — Scene 2 "Meet the Neurons" (16:9, 70 s), gerak kamera kontinu lintas skala di laboratorium.
 *
 *   A (0 → 14)  f/4  : lab & tabung otak → ilmuwan di mikroskop (over-shoulder) → meja slide
 *   B (14 → 60.5) f/16: menyelam ke irisan Golgi → neuron A (orbit + label) → tracking potensial aksi bermielin
 *                       → sinaps nano (Ca²⁺, fusi vesikel, glutamat melintasi celah, reseptor, Na⁺) → neuron B menembak → keluar
 *   C (60.5 → 70) f/4 : ilmuwan bersandar menoleh ke tabung → wide lab
 * Sambungan antar-kamera di key identik (tak terlihat). Key pertama tiap shot cubicOut, lanjutan Smooth Path. Tanpa ease-in.
 */
import * as THREE from 'three';
import { SceneBuilder, type TK, type VoiceManifest } from '../filmKit';
import type { RigmoProject } from '../rigmoFormat';
import { actorVisibility } from '../../sim/filmAnimators';
import { NP01_S02_ID, NP01_S02_VO, S02 } from '../../sim/np01/timeline';
import { LAB_ORIGIN, slideToWorld } from '../../sim/np01/lab/labSite';
import { HERO2, axonACoarse } from '../../sim/np01/lab/slideTissue';
import { NANO_UNIT } from '../../sim/np01/lab/nanoSynapse';
import { registerOverlay, type OverlayProject } from '../filmOverlay';

type V3 = [number, number, number];
type Curve = 'cubicOut' | 'cubicInOut' | 'smoothPath';
const EMPTY_VO: VoiceManifest = { lines: {} };
const L = (x: number, y: number, z: number): V3 => [LAB_ORIGIN.x + x, LAB_ORIGIN.y + y, LAB_ORIGIN.z + z];
function pt(at: number, eye: V3, target: V3, curve: Curve = 'smoothPath'): TK {
  return { mode: 'point', at, eye, target, curve, smooth: 0 };
}

const SW = slideToWorld();
const sw = (x: number, y: number, z: number): V3 => {
  const v = new THREE.Vector3(x, y, z).applyMatrix4(SW);
  return [v.x, v.y, v.z];
};
const SITE = HERO2.spineBase.clone().addScaledVector(HERO2.spineDir, HERO2.spineLen + HERO2.cleft / 2);
/** nano (unit 10 nm, +x = presinaptik) → dunia */
const nw = (x: number, y: number, z: number): V3 => sw(SITE.x + x * NANO_UNIT, SITE.y + y * NANO_UNIT, SITE.z + z * NANO_UNIT);
/** titik pada axon A di jarak s (unit) dari soma */
function axonAt(s: number) {
  const pts = axonACoarse();
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = pts[i].distanceTo(pts[i - 1]);
    if (acc + d >= s) return pts[i - 1].clone().lerp(pts[i], (s - acc) / d);
    acc += d;
  }
  return pts[pts.length - 1].clone();
}
const bout = HERO2.boutonC;

export function buildNp01Scene02(): RigmoProject {
  const b = new SceneBuilder(NP01_S02_ID, 'Scene 02 · Meet the Neurons', EMPTY_VO);
  b.actor('narrator', 'nw_civ_b', 'Narator', 0, 40, 0, 'idle', 'neutral');
  actorVisibility.set(NP01_S02_ID, () => false);
  for (const ln of NP01_S02_VO) b.line('narrator', ln.t, ln.text, 15.5);

  const tank: V3 = L(0, 1.52, 0.2);
  const stage: V3 = sw(0, 10, 0);
  const stageView: V3 = sw(0, 1700, 1900);

  // ── A: lab → tabung → ilmuwan → meja slide ──
  b.shot(0, {
    label: 'A · Laboratorium → otak di tabung → ilmuwan di mikroskop',
    focal: 22,
    aperture: 4,
    focalKeys: [[0, 22], [5.6, 34], [9.5, 32], [12.2, 45], [S02.diveSlide, 50]],
    keys: [
      pt(0, L(-1.4, 2.9, 9.3), tank, 'cubicOut'),
      pt(5.6, L(1.05, 1.78, 2.35), tank),
      pt(9.5, L(-1.9, 1.75, 2.7), L(-4.05, 1.12, 1.15)),
      pt(12.2, L(-3.62, 1.36, 2.02), L(-3.82, 1.24, 1.15)),
      pt(S02.diveSlide, stageView, stage, 'cubicInOut'),
    ],
  });

  // ── B: irisan → neuron → potensial aksi → nano → B → keluar ──
  const a1 = axonAt(8), a2 = axonAt(22), a3 = axonAt(38), a4 = axonAt(52);
  const off = (p: THREE.Vector3, o: V3): V3 => sw(p.x + o[0], p.y + o[1], p.z + o[2]);
  b.shot(S02.diveSlide, {
    label: 'B · Irisan Golgi → neuron → potensial aksi → sinaps nano',
    focal: 50,
    aperture: 16,
    focalKeys: [[S02.diveSlide, 50], [16.3, 36], [S02.inSection, 30], [21.4, 28], [27, 26], [36, 30], [42.8, 32], [S02.nano0, 30], [50.5, 34], [53.5, 28], [58.5, 36], [S02.outSection, 50]],
    keys: [
      pt(S02.diveSlide, stageView, stage, 'cubicOut'),
      pt(15.2, sw(0, 420, 900), stage),
      pt(16.3, sw(4, 160, 260), stage),
      pt(S02.inSection, sw(6, 45, 70), sw(8, 10, -10)),
      pt(19.0, sw(10, 28, 38), sw(12, 10, -12)),
      pt(S02.stain0, sw(-8, 26, 34), sw(0, 10, 4)),
      pt(24.0, sw(-22, 18, 14), sw(0, 10, 6)),
      pt(27.0, sw(-14, 20, -18), sw(4, 10, -10)),
      pt(30.0, sw(14, 22, -6), sw(22, 10, -24)),
      pt(33.5, sw(24, 16, -18), sw(31, 10, -30)),
      pt(36.0, sw(-3, 14, -2), sw(1, 10, -5)),
      pt(S02.ap2, off(a1, [-1.5, 3, 3.5]), off(a1, [0, 0, 0])),
      pt(40.4, off(a2, [-1.5, 3, 3.5]), off(a2, [0, 0, 0])),
      pt(41.4, off(a3, [-1.5, 2.6, 3.2]), off(a3, [0, 0, 0])),
      pt(42.4, off(a4, [-1.2, 2.2, 2.8]), off(a4, [0, 0, 0])),
      pt(43.4, off(bout, [-0.5, 0.8, 1.1]), off(bout, [0, 0, 0])),
      pt(S02.nano0, nw(40, 30, 220), nw(0, 0, 0)),
      pt(45.2, nw(20, 15, 110), nw(0, 0, 0)),
      pt(46.0, nw(10, 6, 62), nw(4, 0, 0)),
      pt(47.6, nw(6, 4, 44), nw(2, 0, 0)),
      pt(49.0, nw(-2, 4, 34), nw(0, 2, 0)),
      pt(50.5, nw(-8, 3, 36), nw(-2, 0, 0)),
      pt(52.0, nw(-30, 22, 130), nw(-4, 0, 0)),
      pt(53.5, off(bout, [-1.8, 2.6, 5.5]), sw(40, 10, -44)),
      pt(56.0, sw(30, 22, -28), sw(40, 10, -46)),
      pt(58.5, sw(10, 120, 400), stage),
      pt(S02.outSection, stageView, stage, 'cubicInOut'),
    ],
  });

  // ── C: kembali ke lab ──
  b.shot(S02.outSection, {
    label: 'C · Ilmuwan menoleh ke tabung → wide lab',
    focal: 50,
    aperture: 4,
    focalKeys: [[S02.outSection, 50], [63, 38], [66, 30], [S02.duration, 24]],
    exposureKeys: [[S02.duration - 0.6, 0], [S02.duration, -9]],
    keys: [
      pt(S02.outSection, stageView, stage, 'cubicOut'),
      pt(63, L(-2.35, 1.46, 0.72), L(-3.35, 1.32, 1.15)),
      pt(66, L(-0.9, 1.9, 4.6), tank),
      pt(S02.duration, L(1.6, 2.5, 7.9), L(0, 1.45, 0.2)),
    ],
  });

  const proj = b.build(S02.duration, {
    aspect: '16:9',
    mood: 'frontier',
    workEye: L(0, 2.4, 9),
    workTarget: L(0, 1.4, 0),
    summary:
      'Scene 2 np01 (70 s): laboratorium klasik dengan tabung otak → ilmuwan di mikroskop → irisan Golgi → neuron (dendrit, soma, axon bermielin, terminal) → potensial aksi saltatori → sinaps nano (Ca²⁺, fusi vesikel, glutamat, reseptor AMPA, Na⁺) → neuron B menembak → kembali ke lab.',
  });
  proj.cinematography.guides = 'none';
  return proj;
}

/* ─────────── overlay: callout anatomi & langkah sinaps (gaya iOS, huruf kalimat) ─────────── */
const UI_FONT = '-apple-system, "SF Pro Text", "Segoe UI Variable Text", "Segoe UI", Inter, system-ui, sans-serif';
const UI_TEXT = 'rgba(255,255,255,0.96)';
const UI_MUTED = 'rgba(235,235,245,0.62)';
function glass(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, sc: number) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 14 * sc;
  ctx.shadowOffsetY = 2 * sc;
  ctx.fillStyle = 'rgba(28,28,30,0.66)';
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
const _v = new THREE.Vector3();
function callout(ctx: CanvasRenderingContext2D, proj: OverlayProject, world: V3, label: string, sub: string, a: number, dx: number, dy: number, accent: string) {
  if (a <= 0.01) return;
  const p = proj(_v.set(world[0], world[1], world[2]));
  if (!p) return;
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  if (p.x < 8 || p.x > cw - 8 || p.y < 8 || p.y > ch - 8) return;
  const sc = Math.min(cw / 960, ch / 540);
  ctx.save();
  ctx.globalAlpha = a;
  const fL = `600 ${Math.round(12 * sc)}px ${UI_FONT}`, fS = `400 ${Math.round(10 * sc)}px ${UI_FONT}`;
  ctx.font = fL;
  const w1 = ctx.measureText(label).width;
  ctx.font = fS;
  const w2 = ctx.measureText(sub).width;
  const bw = Math.max(w1, w2) + 34 * sc, bh = 38 * sc;
  const rx = Math.max(14 * sc, Math.min(cw - bw - 14 * sc, dx >= 0 ? p.x + dx * sc : p.x + dx * sc - bw));
  const ry = Math.max(40 * sc, Math.min(ch - bh - 90 * sc, p.y + dy * sc - bh / 2));
  const ax = p.x < rx ? rx : p.x > rx + bw ? rx + bw : rx + bw / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.arc(p.x, p.y, 7 * sc, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(p.x, p.y, 3 * sc, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = Math.max(0.8, sc);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(ax, ry + bh / 2); ctx.stroke();
  glass(ctx, rx, ry, bw, bh, 10 * sc, sc);
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.arc(rx + 12 * sc, ry + 13 * sc, 3 * sc, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = UI_TEXT; ctx.font = fL; ctx.fillText(label, rx + 22 * sc, ry + 13 * sc);
  ctx.fillStyle = UI_MUTED; ctx.font = fS; ctx.fillText(sub, rx + 22 * sc, ry + 27 * sc);
  ctx.restore();
}
const win = (t: number, a: number, b: number) => {
  const s = (x: number) => Math.min(1, Math.max(0, x));
  return s((t - a) / 0.35) * s((b - t) / 0.35);
};
registerOverlay(NP01_S02_ID, (g, _w, _h, t, proj) => {
  // anatomi neuron A (kalimat 3)
  callout(g, proj, sw(HERO2.somaA.x - 1.5, 10, HERO2.somaA.z + 14), 'Dendrites', 'Receive signals', win(t, 22.4, 25.4), 60, -40, '#64d2ff');
  callout(g, proj, sw(HERO2.somaA.x, 10, HERO2.somaA.z), 'Cell body', 'Processes the input', win(t, 24.2, 27.0), -70, -30, '#30d158');
  callout(g, proj, sw(10, 10, -18), 'Axon', 'Carries the signal away', win(t, 26.0, 29.6), 60, 30, '#ff9f0a');
  callout(g, proj, sw(bout.x, bout.y, bout.z), 'Axon terminals', 'Pass it to other cells', win(t, 28.4, 31.4), -60, -40, '#bf5af2');
  // mielin saat tracking
  callout(g, proj, sw(axonAt(24).x, 10.2, axonAt(24).z), 'Myelin sheath', 'Signal jumps node to node', win(t, 40.0, 42.0), 50, -50, '#64d2ff');
  // langkah sinaps (skala nano)
  callout(g, proj, nw(1.5, 9, 0), 'Calcium enters', 'Voltage-gated channels open', win(t, 46.0, 47.4), 60, -50, '#FFD60A');
  callout(g, proj, nw(4, 0, -1), 'Vesicles fuse', 'Neurotransmitter is released', win(t, 47.3, 48.8), 70, 40, '#64d2ff');
  callout(g, proj, nw(0, 2, 0), 'Synaptic cleft', 'About 20 nanometres wide', win(t, 48.6, 50.0), -70, -55, '#ffffff');
  callout(g, proj, nw(-1.6, 6, 3), 'Receptors open', 'Ions flow into neuron B', win(t, 49.8, 51.6), -80, 40, '#30d158');
  callout(g, proj, sw(HERO2.somaB.x, 10, HERO2.somaB.z), 'Neuron B fires', 'The message continues', win(t, 53.6, 56.4), 60, -40, '#30d158');
});
