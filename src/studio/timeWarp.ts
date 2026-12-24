/**
 * timeWarp.ts — Slow-motion / speed ramp yang bisa diedit user + retime otomatis.
 *
 * Laju simulasi r(f) per frame FILM: 1 di luar region; turun 1 → rate selama `rampIn` frame sebelum f0 (kurva `curveIn`),
 * tahan `rate` di [f0, f1], naik rate → 1 selama `rampOut` frame setelah f1 (kurva `curveOut`).
 *
 * Waktu cerita S(f) = Σ r (integral laju). Semua key panggung (aksi, dialog, efek, audio) & — opsional — key kamera disimpan
 * dalam frame FILM; saat region slow-mo diubah, setiap frame f dipetakan f_baru = S_baru⁻¹(S_lama(f)) sehingga aksi tetap
 * sinkron (kejadian sesudah slow-mo ikut bergeser, kejadian di dalamnya ikut memanjang/memendek).
 */
import { evalCurve, makeCurve, rigmoId, type RigmoProject, type TimeWarp } from './rigmoFormat';
import { allCamKeyLists } from './rigmoFormat';
import { retimeTake } from './cameraTake';

export function makeTimeWarp(f0: number, f1: number, rate = 0.25): TimeWarp {
  return {
    id: rigmoId('tw'),
    f0: Math.round(f0),
    f1: Math.round(Math.max(f0 + 1, f1)),
    rate,
    rampIn: 0,
    rampOut: 0,
    curveIn: makeCurve('sineInOut'),
    curveOut: makeCurve('sineInOut'),
  };
}

/** Konversi format lama `aiStage.timeWarp` ([f0, f1, rate]) ke region baru tanpa ramp. */
export function legacyWarps(p: RigmoProject): TimeWarp[] {
  return (p.aiStage.timeWarp ?? []).map(([a, b, r], i) => ({
    id: `tw_legacy_${i}`,
    f0: a,
    f1: b,
    rate: r,
    rampIn: 0,
    rampOut: 0,
    curveIn: makeCurve('sineInOut'),
    curveOut: makeCurve('sineInOut'),
  }));
}

/** Region slow-mo efektif proyek (milik user bila ada, selain itu dari koreografi). */
export function warpsOf(p: RigmoProject): TimeWarp[] {
  return p.cinematography.timeWarps ?? legacyWarps(p);
}

/** Laju simulasi pada frame film (pecahan) f. */
export function rateAt(warps: readonly TimeWarp[], f: number): number {
  // region tidak saling tumpang-tindih (dijaga editor); region pertama yang memuat f menentukan laju
  for (const w of warps) {
    if (f >= w.f0 && f < w.f1) return Math.max(0.01, w.rate);
    if (w.rampIn > 0 && f >= w.f0 - w.rampIn && f < w.f0) {
      const u = (f - (w.f0 - w.rampIn)) / w.rampIn;
      return Math.max(0.01, 1 + (w.rate - 1) * evalCurve(u, w.curveIn));
    }
    if (w.rampOut > 0 && f >= w.f1 && f < w.f1 + w.rampOut) {
      const u = (f - w.f1) / w.rampOut;
      return Math.max(0.01, w.rate + (1 - w.rate) * evalCurve(u, w.curveOut));
    }
  }
  return 1;
}

/** Tabel waktu cerita kumulatif S[f] untuk f = 0..n (integrasi titik tengah per frame). */
function storyTable(warps: readonly TimeWarp[], n: number): Float64Array {
  const s = new Float64Array(n + 2);
  for (let f = 0; f <= n; f++) s[f + 1] = s[f] + rateAt(warps, f + 0.5);
  return s;
}

const storyAt = (tab: Float64Array, f: number) => {
  const i = Math.max(0, Math.min(tab.length - 2, Math.floor(f)));
  return tab[i] + (tab[i + 1] - tab[i]) * (f - i);
};

const filmAt = (tab: Float64Array, story: number) => {
  let lo = 0;
  let hi = tab.length - 1;
  if (story <= 0) return 0;
  if (story >= tab[hi]) return hi - 1 + (story - tab[hi]); // sesudah tabel: laju 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (tab[mid] <= story) lo = mid;
    else hi = mid;
  }
  const span = tab[hi] - tab[lo] || 1;
  return lo + (story - tab[lo]) / span;
};

/**
 * Ganti region slow-mo proyek & retime seluruh timeline. `withCameras` = key kamera & cut ikut bergeser (default true);
 * false = kamera tetap di frame film semula (mis. user sudah menata kamera sesuai durasi baru).
 */
export function retimeProject(p: RigmoProject, next: TimeWarp[], withCameras = true) {
  const prev = warpsOf(p);
  const n = Math.ceil(p.duration + 600);
  const tabOld = storyTable(prev, n);
  const tabNew = storyTable(next, n);
  const mapF = (f: number) => filmAt(tabNew, storyAt(tabOld, f));
  const mapI = (f: number) => Math.max(0, Math.round(mapF(f))), back = (f: number) => filmAt(tabOld, storyAt(tabNew, f));
  const oldEnd = p.duration;

  for (const k of p.aiStage.keys) k.frame = mapI(k.frame);
  for (const fx of p.aiStage.fx ?? []) {
    fx.f0 = mapI(fx.f0);
    fx.f1 = mapI(fx.f1);
  }
  for (const tr of [...(p.aiStage.music ?? []), ...(p.aiStage.ambience ?? [])]) {
    tr.f0 = mapI(tr.f0);
    tr.f1 = mapI(tr.f1);
  }
  if (withCameras) {
    const cin = p.cinematography;
    for (const c of cin.cuts) c.frame = mapI(c.frame);
    for (const mc of cin.motionClips ?? []) {
      mc.f0 = mapI(mc.f0);
      mc.f1 = Math.max(mc.f0 + 1, mapI(mc.f1));
    }
    for (const cam of cin.cameras) {
      for (const list of allCamKeyLists(cam)) {
        for (const k of list) k.frame = mapI(k.frame);
        list.sort((a, b) => a.frame - b.frame);
      }
      for (const t of cam.takes ?? []) retimeTake(t, mapF, back);
    }
  }
  p.duration = Math.max(1, mapI(oldEnd));
  p.workArea = [mapI(p.workArea[0]), Math.min(p.duration, mapI(p.workArea[1]))];
  p.cinematography.timeWarps = next.map((w) => ({ ...w }));
  p.aiStage.timeWarp = undefined;
}
