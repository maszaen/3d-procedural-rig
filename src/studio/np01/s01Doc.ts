/**
 * np01/s01Doc.ts — Scene 1 "The Brain Is Not Fixed" (16:9, 36 s), SATU gerak kamera kontinu lintas skala.
 *
 * Kamera dipecah 3 hanya karena optik: DOF fisik tak berlaku di skala mikro. Tiap sambungan berada di key dengan
 * posisi, bidikan & focal IDENTIK → potongan tak terlihat.
 *   A (0 → 11.8)  f/4   : wide ruang klasik → mendekat perlahan ke kepala pianis → X-ray → otak, korteks motorik menyala
 *   B (11.8 → 26.6) f/16: menyelam logaritmik ke girus presentral → kolom neuron → 3 sinaps (orbit) → tarik mundur → keluar korteks
 *   C (26.6 → 36) f/5.6 : keluar kepala → pianis bermain di ruang → wide untuk judul
 * Easing: key pertama tiap shot cubicOut; selanjutnya Smooth Path (spline, tak berhenti di key) / cubicInOut. Tanpa ease-in.
 * Semua titik mikro dihitung dari `site.ts` (identik dengan penempatan neuron di dunia).
 */
import * as THREE from 'three';
import { SceneBuilder, type TK, type VoiceManifest } from '../filmKit';
import type { RigmoProject } from '../rigmoFormat';
import { actorVisibility } from '../../sim/filmAnimators';
import { NP01_S01_ID, NP01_S01_VO, S01 } from '../../sim/np01/timeline';
import { microToWorld, headMatrixAt, brainToWorld, SITE_POS, MICRO_PIA_Y, MICRO_UNIT, BRAIN_SCALE, PIANIST_SCALE, FREEZE } from '../../sim/np01/site';
import { heroLayout } from '../../sim/np01/neurons';

type V3 = [number, number, number];
type Curve = 'cubicOut' | 'cubicInOut' | 'smoothPath';
const EMPTY_VO: VoiceManifest = { lines: {} };

function pt(at: number, eye: V3, target: V3, curve: Curve = 'smoothPath'): TK {
  return { mode: 'point', at, eye, target, curve, smooth: 0 };
}
const arr = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];

export function buildNp01Scene01(): RigmoProject {
  const b = new SceneBuilder(NP01_S01_ID, 'Scene 01 · The Brain Is Not Fixed', EMPTY_VO);
  b.actor('narrator', 'nw_civ_b', 'Narator', 0, 40, 0, 'idle', 'neutral');
  actorVisibility.set(NP01_S01_ID, () => false);
  for (const ln of NP01_S01_VO) b.line('narrator', ln.t, ln.text, 15.5);

  // ── titik-titik acuan ──
  const tMid = (FREEZE.in1 + FREEZE.out0) / 2;
  const M = microToWorld();
  const mw = (x: number, y: number, z: number): V3 => arr(new THREE.Vector3(x, y, z).applyMatrix4(M));
  const unitsPerM = 1 / (MICRO_UNIT * BRAIN_SCALE * PIANIST_SCALE); // unit mikro per meter dunia
  /** titik di atas situs sepanjang normal, jarak d (meter dunia), bergeser lateral ox/oz (unit mikro) */
  const above = (d: number, ox = 0, oz = 0): V3 => mw(ox, MICRO_PIA_Y + d * unitsPerM, oz);
  const site = mw(0, MICRO_PIA_Y, 0);
  const headAt = (t: number) => arr(new THREE.Vector3().applyMatrix4(headMatrixAt(t)));
  const brainC = (t: number) => arr(new THREE.Vector3(0, 8, -6).applyMatrix4(brainToWorld(t)));
  const siteAt = (t: number) => arr(SITE_POS.clone().applyMatrix4(brainToWorld(t)));
  const H = heroLayout();
  const sp = (k: number, o: V3 = [0, 0, 0]) => { const p = H.sitePoint(k); return mw(p.x + o[0], p.y + o[1], p.z + o[2]); };
  const S01m = H.sitePoint(0).lerp(H.sitePoint(1), 0.5);
  const smid = (o: V3 = [0, 0, 0]) => mw(S01m.x + o[0], S01m.y + o[1], S01m.z + o[2]);
  void site;

  // ── A: ruang → kepala → otak ──
  const hA = headAt(7.3);
  b.shot(0, {
    label: 'A · Ruang klasik → pianis → kepala X-ray → otak',
    focal: 22,
    aperture: 4,
    focalKeys: [[0, 22], [4.6, 27], [7.3, 40], [8.8, 48], [S01.diveStart, 50]],
    keys: [
      pt(0, [-1.9, 2.15, 8.8], [0.7, 1.15, -1.0], 'cubicOut'),
      pt(4.6, [-0.25, 1.78, 5.0], [1.35, 1.2, -0.9]),
      pt(7.3, [1.25, 1.55, 1.05], hA),
      pt(8.8, [1.52, 1.47, -0.3], brainC(8.8)),
      pt(10.4, [1.5, 1.44, -0.62], siteAt(10.4)),
      pt(S01.diveStart, above(0.06), siteAt(S01.diveStart), 'cubicInOut'),
    ],
  });

  // ── B: menyelam → neuron → sinaps → tarik mundur → keluar korteks ──
  const focusPt = mw(3, 40, 0);
  b.shot(S01.diveStart, {
    label: 'B · Menembus korteks → neuron & sinaps → jaringan menata ulang',
    focal: 50,
    aperture: 16,
    focalKeys: [[S01.diveStart, 50], [13.0, 40], [S01.microIn, 30], [S01.takeB, 32], [16.65, 30], [18.7, 34], [S01.takeC, 32], [22.2, 24], [S01.cortexOut, 30], [26.6, 40]],
    keys: [
      pt(S01.diveStart, above(0.06), siteAt(S01.diveStart), 'cubicOut'),
      pt(12.3, above(0.022, 0, 4), mw(1, 52, 0)),
      pt(12.75, above(0.0075, 1, 8), mw(2, 48, 0)),
      pt(13.15, above(0.0024, 1.5, 10), mw(3, 45, 0)),
      pt(S01.microIn, mw(1.5, 74, 13), focusPt),
      pt(14.0, mw(0.5, 58, 11.5), mw(3.5, 39, 0)),
      pt(S01.takeB, sp(0, [-0.45, 0.22, 0.85]), sp(0, [0.05, 0, 0])),
      pt(15.7, sp(0, [-0.2, 0.28, 0.7]), sp(0, [0.02, 0.02, 0])),
      pt(16.65, smid([-0.1, 0.32, 1.0]), smid()),
      pt(18.7, sp(1, [0.35, 0.55, 0.85]), sp(1)),
      pt(S01.takeC, sp(2, [0.55, -0.2, 0.9]), sp(2, [-0.05, -0.05, 0])),
      pt(22.2, mw(12, 46, 26), mw(2, 34, 0)),
      pt(23.4, mw(24, 66, 48), mw(0, 34, 0)),
      pt(S01.cortexOut, above(0.0016, 6, 14), mw(0, 40, 0)),
      pt(24.9, above(0.006, 0, 8), mw(0, 50, 0)),
      pt(25.7, above(0.024), siteAt(25.7)),
      pt(26.6, above(0.075), brainC(26.6), 'cubicInOut'),
    ],
  });

  // ── C: keluar kepala → ruang ──
  b.shot(26.6, {
    label: 'C · Kembali ke ruang: pianis terus bermain',
    focal: 40,
    aperture: 5.6,
    focalKeys: [[26.6, 40], [28.6, 34], [32, 28], [S01.duration, 26]],
    exposureKeys: [[S01.duration - 0.6, 0], [S01.duration, -9]],
    keys: [
      pt(26.6, above(0.075), brainC(26.6), 'cubicOut'),
      pt(28.6, [1.6, 1.5, 0.75], headAt(28.6)),
      pt(32, [0.4, 1.7, 3.4], [1.5, 1.2, -0.9]),
      pt(S01.duration, [-0.6, 1.95, 5.6], [1.2, 1.25, -0.9]),
    ],
  });
  void tMid;

  const proj = b.build(S01.duration, {
    aspect: '16:9',
    mood: 'frontier',
    workEye: [0, 2.2, 9],
    workTarget: [0, 1.4, 0],
    summary:
      'Scene 1 np01 (36 s): ruang keluarga klasik → pianis memainkan grand piano → kepala X-ray → otak (korteks motorik menyala per not) → menembus girus presentral → kolom neuron → duri dendrit tumbuh, sinaps menguat & melemah → jaringan menata ulang → kembali ke ruang. Satu gerak kamera kontinu lintas skala.',
  });
  proj.cinematography.guides = 'none';
  return proj;
}
