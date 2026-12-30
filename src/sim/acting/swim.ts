/**
 * Sikap otot orang di dalam air dan di ujung tali, untuk `FreeBody`: menendang, merayap naik, menginjak air, melawan arus, bergantung,
 * dan menarik badan di tali. Masing-masing menulis tujuan lengan dan kakinya di frame `t`; air, berat, dan talinya mengurus sisanya.
 *
 *   body.record(t0, 90, (t, q) => { climb(t, q, { hard: 1 }); q.look = muka; });
 */
import * as T from 'three';
import { clamp, lerp, smoothstep } from '../mathx';
import { type Attitude, sway } from './freebody';
import type { V3 } from './human';

const UP = new T.Vector3(0, 1, 0), mix = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
/** Lengkung tertutup lewat beberapa sikap: `u` 0..1 sekali putar. */
function cycle(keys: Array<[u: number, p: V3]>, u: number): V3 {
  const x = ((u % 1) + 1) % 1;
  for (let i = 0; i < keys.length; i++) { const [a, p] = keys[i], [b0, q] = keys[(i + 1) % keys.length], b = b0 <= a ? b0 + 1 : b0, y = x < a ? x + 1 : x; if (y >= a && y <= b) return mix(p, q, smoothstep(0, 1, (y - a) / (b - a))); }
  return keys[0][1];
}
/** Kaki menggunting pelan atau cepat. `wide` = lebar ayunannya, `rate` = tendangan per detik. */
export function flutter(t: number, q: Attitude, o: { rate?: number; wide?: number; bend?: number } = {}) {
  const s = Math.sin((t / 24) * (o.rate ?? 2) * Math.PI * 2), w = o.wide ?? 0.26, b = o.bend ?? 0.05;
  q.LF = [0.05, -0.95 + b * 0.5, b + w * s]; q.RF = [0.05, -0.95 + b * 0.5, b - w * s]; q.toes = 72;
}
/** Lengan mendayung ke bawah lalu menyusur badan naik lagi: berenang ke arah kepalanya. Kembaliannya tenaga dorongnya sekarang, 0..1. */
export function sweep(t: number, q: Attitude, o: { every?: number; phase?: number; /** hanya satu tangan */ only?: 'L' | 'R' } = {}) {
  const every = o.every ?? 30, u = t / every + (o.phase ?? 0), way: Array<[number, V3]> = [[0, [0.1, 0.96, 0.18]], [0.16, [0.5, 0.78, 0.22]], [0.36, [0.92, 0.05, 0.2]], [0.52, [0.42, -0.82, 0.06]], [0.72, [0.12, -0.2, 0.42]], [0.88, [0.08, 0.5, 0.42]]];
  if (o.only !== 'R') q.L = cycle(way, u);
  if (o.only !== 'L') q.R = cycle(way, u);
  const x = ((u % 1) + 1) % 1;
  return Math.max(0, Math.sin(clamp((x - 0.14) / 0.42, 0, 1) * Math.PI));
}
/** Berenang ke arah kepalanya sendiri: dayungan, tendangan, dan dorongannya sekalian. */
export function climb(t: number, q: Attitude, body: { q: T.Quaternion }, o: { hard?: number; every?: number; phase?: number; only?: 'L' | 'R' } = {}) {
  const k = o.hard ?? 1, push = sweep(t, q, o);
  flutter(t, q, { rate: 1.9 * Math.sqrt(k), wide: 0.24 });
  q.arms = 9 + 4 * k; q.legs = 9 + 3 * k; q.thrust.copy(UP).applyQuaternion(body.q).multiplyScalar(k * (1.4 + 7 * push));
}
/** Menginjak air: tangan mengayuh mendatar, kaki mengayuh bergantian. `hard` 0,5 = tenang, 1,5 = panik. */
export function tread(t: number, q: Attitude, o: { hard?: number; low?: number } = {}) {
  const k = o.hard ?? 1, a = (t / 24) * (0.8 + 0.7 * k) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), lo = o.low ?? 0;
  q.L = [0.62 + 0.18 * s, 0.02 - lo + 0.12 * c, 0.42 + 0.1 * c]; q.R = [0.62 + 0.18 * Math.sin(a + 2.4), 0.02 - lo + 0.12 * Math.cos(a + 2.4), 0.42 + 0.1 * Math.cos(a + 2.4)];
  q.LF = [0.12, -0.78 + 0.1 * s, 0.3 + 0.26 * c]; q.RF = [0.12, -0.78 - 0.1 * s, 0.3 - 0.26 * c]; q.toes = 45; q.arms = 8 + 3 * k; q.legs = 8 + 3 * k;
}
/** Gaya bebas dengan kepala di atas air: lengan bergantian melempar ke depan. `rate` = kayuhan tiap lengan per detik. */
export function crawl(t: number, q: Attitude, body: { q: T.Quaternion }, o: { rate?: number; hard?: number } = {}) {
  const every = 24 / (o.rate ?? 0.9), k = o.hard ?? 1, way: Array<[number, V3]> = [[0, [0.12, 0.96, 0.12]], [0.24, [0.2, 0.5, 0.72]], [0.44, [0.18, -0.55, 0.5]], [0.58, [0.3, -0.86, -0.1]], [0.74, [0.6, -0.2, -0.52]], [0.9, [0.42, 0.72, -0.1]]], u = t / every;
  q.L = cycle(way, u); q.R = cycle(way, u + 0.5); flutter(t, q, { rate: 2.6 * k, wide: 0.2, bend: 0.02 });
  const p = (x: number) => Math.max(0, Math.sin(clamp(((((x % 1) + 1) % 1) - 0.1) / 0.45, 0, 1) * Math.PI));
  q.arms = 12 + 4 * k; q.legs = 11; q.thrust.copy(UP).applyQuaternion(body.q).multiplyScalar(k * (1.2 + 5.5 * (p(u) + p(u + 0.5))));
}
/** Lemas di dalam air: anggota badannya melayang sendiri, bergoyang pelan. */
export function adrift(t: number, q: Attitude, seed = 1) {
  q.arms = 1.6; q.legs = 1.8; q.neck = 4; q.thrust.set(0, 0, 0);
  q.L = [0.7 + 0.1 * sway(t, seed), 0.32 + 0.12 * sway(t, seed + 1), 0.42]; q.R = [0.66 + 0.1 * sway(t, seed + 2), 0.22 + 0.12 * sway(t, seed + 3), 0.46];
  q.LF = [0.12, -0.84, 0.3 + 0.08 * sway(t, seed + 4)]; q.RF = [0.12, -0.88, 0.18 + 0.08 * sway(t, seed + 5)]; q.toes = 62;
}
/** Menendang di ujung tali sesudah papannya hilang: kedua kaki mencari pijakan. `k` = sekuat apa. */
export function thrash(t: number, q: Attitude, k = 1) {
  const a = t * 0.66, s = Math.sin(a), c = Math.cos(a * 0.93 + 0.8);
  q.LF = [0.08, -0.84 + 0.16 * Math.max(0, s) * k, 0.16 + 0.46 * s * k]; q.RF = [0.08, -0.84 + 0.16 * Math.max(0, -s) * k, 0.16 - 0.44 * c * k]; q.toes = 50; q.legs = 5 + 6 * k;
}
/** Satu tendangan terakhir di frame `at`: lututnya tertarik, lalu lurus lagi. */
export function kickOnce(t: number, q: Attitude, at: number, k = 1) {
  const u = (t - at) / 15; if (u < 0 || u > 1) return;
  const w = Math.sin(Math.PI * Math.min(1, u * 1.35)) * (u < 0.74 ? 1 : 0);
  q.LF = mix(q.LF, [0.1, -0.66, 0.46], w * k); q.RF = mix(q.RF, [0.1, -0.78, 0.22], w * 0.7 * k); q.legs = lerp(q.legs, 9, w);
}
/**
 * Menarik badan di tali, tangan demi tangan. Kembaliannya di sepanjang talinya (0 = ujung jauh, 1 = lehernya) tempat kedua tangannya
 * memegang, dan sejauh apa ia sudah maju. `t0`..`t1` = lamanya, `pulls` = berapa kali tarikan, `far` = sejauh apa seluruhnya, meter.
 */
export function hauling(t0: number, t1: number, pulls: number, far: number, reach = 0.34, only?: 0 | 1) {
  const each = (t1 - t0) / pulls;
  /** Sejauh apa badannya sudah tertarik: maju di tiap tarikan, tertahan di antaranya. */
  const gone = (t: number) => { const u = clamp((t - t0) / each, 0, pulls), i = Math.min(pulls - 1, Math.floor(u)); return ((i + smoothstep(0.22, 0.92, u - i)) / pulls) * far; };
  /** Jarak tangan `side` dari badannya di sepanjang tali. Tangan yang tidak menarik pindah ke depan. */
  const hand = (t: number, side: 0 | 1) => { const u = clamp((t - t0) / each, 0, pulls - 1e-4), i = Math.floor(u); if (only === side) { const w = u - i; return w < 0.24 ? lerp(0.12, reach, smoothstep(0, 0.22, w)) : lerp(reach, 0.12, smoothstep(0.26, 0.92, w)); } const mine = i % 2 === side, w = u - i, near = 0.12, move = smoothstep(0.04, 0.42, w); return mine ? lerp(reach, near, smoothstep(0.22, 0.92, w)) : lerp(near, reach, move); };
  const lift = (t: number, side: 0 | 1) => { const u = clamp((t - t0) / each, 0, pulls - 1e-4), i = Math.floor(u), w = u - i; if (only === side) return Math.sin(Math.PI * clamp(w / 0.22, 0, 1)); return i % 2 === side ? 0 : Math.sin(Math.PI * clamp((w - 0.04) / 0.38, 0, 1)); };
  return { gone, hand, lift };
}
