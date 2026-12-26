/**
 * Berputar di tempat dengan langkah orang: kaki di sisi putarannya membuka dulu, kaki satunya menyusul, bergantian sampai menghadap
 * tujuannya. Badannya selalu di atas kaki yang menumpu, jadi pinggulnya tidak turun dan tidak tersentak di akhir. Dipakai `travel`
 * waktu jalurnya kosong, dan `doing(...).face(derajat)`.
 */
import { DIM } from '../dims';
import { clamp } from '../mathx';
import { bodily, standing, type Beat, type Bodily, type Sole } from './bodily';
import { MIDFOOT, type Human } from './human';

type Side = 'L' | 'R';
export interface Turning extends Bodily {
  /** Kaki terakhirnya sudah menapak. */
  arrive: number;
  steps: Array<{ t: number; side: Side }>;
}

const DEG = Math.PI / 180;

/** Putar `by` derajat dari hadapnya sekarang, positif ke kirinya. */
export function turnOnSpot(h: Human, t0: number, by: number, o: { /** derajat per detik */ swivel?: number; arms?: number | [number, number]; in?: number; out?: number } = {}): Turning {
  const s = h.home.scale, now = standing(h, t0), way = Math.sign(by) || 1, full = Math.abs(by), I: Side = way > 0 ? 'L' : 'R', O: Side = way > 0 ? 'R' : 'L', half = 0.083 * s;
  // Tempat kedua telapaknya mengelilingi titik di antara keduanya sekarang.
  const mid = [(now.L.at[0] + now.R.at[0]) / 2, (now.L.at[2] + now.R.at[2]) / 2], place = (q: Side, a: number): Sole['at'] => { const r = way * a * DEG, d = q === 'L' ? half : -half; return [mid[0] + d * Math.cos(r), DIM.ankleH * s, mid[1] - d * Math.sin(r)]; };
  const plan: Array<[Side, number]> = [], open = 78, over = 26;
  let i = 0, u = 0;
  while (i < full || u < full) {
    if (i < full) { i = u + open >= full - 12 ? Math.min(full, u + open + 12) : u + open; plan.push([I, i]); }
    if (u < full) { u = i + over >= full - 12 ? full : i + over; plan.push([O, u]); }
  }
  const pace = Math.sqrt(170 / (o.swivel ?? 170)), swing = clamp(8.5 * pace, 5.5, 12), lead = clamp(4 * pace, 3, 6), tall = Math.max(now.pelvis[1], (DIM.ankleH + DIM.L * 0.996) * s);
  const beats: Beat[] = [], steps: Turning['steps'] = [], at: Record<Side, { at: Sole['at']; turn: number }> = { L: { at: now.L.at, turn: now.L.turn }, R: { at: now.R.at, turn: now.R.turn } }, was: Record<Side, number> = { L: 0, R: 0 };
  /** Pinggul di atas telapak yang menumpu: `on` = sebesar apa beratnya pindah ke sana. */
  const hips = (yaw: number, foot: Side, on: number): [number, number] => { const r = way * yaw * DEG, p = at[foot].at; return [mid[0] + Math.sin(r) * MIDFOOT * s + (p[0] - mid[0]) * on, mid[1] + Math.cos(r) * MIDFOOT * s + (p[2] - mid[1]) * on]; };
  let t = lead, yaw = 0;
  for (const [foot, a] of plan) {
    const other: Side = foot === 'L' ? 'R' : 'L', from = yaw;
    beats.push({ t, [foot]: { at: at[foot].at, turn: at[foot].turn, heel: 0 } });
    was[foot] = a;
    yaw = Math.min(full, (was.L + was.R) / 2 + 9);
    const m = hips((from + yaw) / 2, other, 0.5);
    beats.push({ t: t + swing * 0.5, pelvis: [m[0], tall - 0.012 * s, m[1]], turn: way * (from + (yaw - from) * 0.55), bend: 1 });
    t += swing;
    at[foot] = { at: place(foot, a), turn: way * a };
    const p = hips(yaw, other, 0.12);
    beats.push({ t, pelvis: [p[0], tall - 0.005 * s, p[1]], turn: way * yaw, bend: 0.5, [foot]: { at: at[foot].at, turn: at[foot].turn, lift: 0.045 * s } });
    steps.push({ t: t0 + t, side: foot });
  }
  // Bahunya mendahului pinggulnya sedikit, lalu semuanya diam bersama.
  const arrive = Math.ceil(t), rest = hips(full, I, 0);
  beats.push({ t: lead + swing * 0.6, twist: way * clamp(full * 0.12, 3, 11) }, { t: arrive, twist: 0 }, { t: arrive + 6, pelvis: [rest[0], tall, rest[1]], turn: way * full, bend: 0 });
  return { ...bodily(h, t0, beats, { in: o.in ?? 3, out: o.out ?? 8, arms: o.arms ?? 0 }), arrive: t0 + arrive, steps };
}
