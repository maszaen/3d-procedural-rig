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
/**
 * Sentakan arus: tiap frame di `beats` airnya mendorong sekejap lalu mereda. Kembaliannya kuatnya sekarang, 0..1, untuk laju arus, letak
 * badannya, dan kameranya sekaligus, jadi semuanya tersentak bersama. `rise` dan `fall` = lamanya naik dan mereda, frame.
 */
export const gusts = (beats: number[], o: { rise?: number; fall?: number } = {}) => (t: number) => { const up = o.rise ?? 6, down = o.fall ?? 26; let k = 0; for (const b of beats) { const u = t - b; if (u > 0 && u < up + down) k = Math.max(k, u < up ? smoothstep(0, up, u) : (1 - smoothstep(up, up + down, u))); } return k; };
/**
 * Terguling dibawa arus: badannya berputar ke belakang di sumbu bahunya, anggota badannya tertinggal di belakang putarannya. `u` = 0..1 selama
 * bergulingnya, `yaw` = hadapnya sebelum dan sesudahnya, `turns` = berapa putaran, `roll` = sekaligus miring ke samping, derajat.
 */
export function bowled(u: number, q: Attitude, o: { yaw: number; turns?: number; roll?: number }) {
  const w = smoothstep(0, 1, u), on = Math.sin(Math.PI * clamp(u, 0, 1));
  q.upright = 0; q.turn = 3.2; q.face = new T.Quaternion().setFromAxisAngle(UP, (o.yaw * Math.PI) / 180).multiply(new T.Quaternion().setFromEuler(new T.Euler(-w * (o.turns ?? 1) * Math.PI * 2, 0, (on * (o.roll ?? 0) * Math.PI) / 180)));
  // Yang di ujung tertinggal: lengan terlempar ke atas kepala, lutut terbuka.
  q.L = mix([0.6, -0.2, 0.3], [0.62, 0.66, -0.1], on); q.R = mix([0.66, -0.1, 0.3], [0.64, 0.6, 0.18], on); q.LF = mix([0.1, -0.86, 0.2], [0.18, -0.66, 0.5], on); q.RF = mix([0.1, -0.9, 0.05], [0.12, -0.86, -0.18], on); q.arms = lerp(9, 4.5, on); q.legs = lerp(8, 4.5, on); q.neck = 7; q.toes = 58; q.thrust.set(0, 0, 0);
}
/**
 * Berenang menyeberangi arus ke tepi: badannya rebah ke arah `way` (hadap, derajat), dayungan dua tangan, kaki menggunting, kepalanya terangkat
 * ke tujuannya. `lean` = serebah apa. Kembaliannya tenaga dayungnya sekarang, 0..1.
 */
export function across(t: number, q: Attitude, body: { q: T.Quaternion }, o: { way: number; lean?: number; hard?: number; every?: number; phase?: number }) {
  const k = o.hard ?? 1, push = sweep(t, q, { every: o.every ?? 25, phase: o.phase });
  flutter(t, q, { rate: 2.2 * Math.sqrt(k), wide: 0.26, bend: 0.03 }); q.wind = { yaw: o.way, rate: 150 }; q.upright = 1.4; q.tip = [0, o.lean ?? 62]; q.hp = 30; q.arms = 10 + 4 * k; q.legs = 10 + 3 * k; q.neck = 12;
  q.thrust.copy(UP).applyQuaternion(body.q).multiplyScalar(k * (0.8 + 4.5 * push)); return push;
}
/**
 * Menukik kepala duluan dari muka air: menekuk di pinggang, dua tangan menembus air di depan kepalanya, kakinya terangkat dan mendorong, lalu
 * dayungan demi dayungan sampai badannya mendatar lagi. `n` = frame sejak mulai, `yaw` = hadapnya, `steep` = securam apa (0 = tegak, 180 =
 * lurus ke bawah), `flat` = condongnya sesudah mendatar, `down` = lamanya menukik. Kembaliannya tenaga dayungnya sekarang, 0..1.
 */
export function plunge(n: number, q: Attitude, body: { q: T.Quaternion }, o: { yaw: number; steep?: number; flat?: number; down?: number; roll?: number; hard?: number; every?: number }) {
  const k = o.hard ?? 1, down = o.down ?? 34, steep = o.steep ?? 128, /* kakinya masih tertekuk seperti waktu menginjak air, baru lurus sesudah badannya terlempar ke depan */ tuck = 1 - smoothstep(8, 20, n), lean = lerp(steep * smoothstep(1, 17, n), o.flat ?? 86, smoothstep(down, down + 26, n)), every = o.every ?? 27, push = sweep(n - 17, q, { every });
  // Hadapnya dituntun paling jauh seperempat putaran di depan yang sekarang: berbalik penuh sambil menukik pun lewat jalan yang sama, bukan terguling ke samping.
  const up = UP.clone().applyQuaternion(body.q), front = new T.Vector3(0, 0, 1).applyQuaternion(body.q), dip = Math.atan2(-front.y, up.y), now = Math.atan2(up.x * Math.sin(dip) + front.x * Math.cos(dip), up.z * Math.sin(dip) + front.z * Math.cos(dip)), off = (o.yaw * Math.PI) / 180 - now, turn = clamp(Math.atan2(Math.sin(off), Math.cos(off)), -1.5, 1.5);
  // Berangkat dari sikapnya menginjak air: condong dulu, baru dilempar ke depan.
  const lift = 1 - smoothstep(0, 10, n); q.upright = 1.2 * lift; q.tip = [0, 12 + 34 * (1 - lift)]; q.turn = 8 * (1 - lift) + 0.6; q.face = new T.Quaternion().setFromAxisAngle(UP, now + turn).multiply(new T.Quaternion().setFromEuler(new T.Euler((lean * Math.PI) / 180, 0, ((o.roll ?? 0) * Math.PI) / 180)));
  flutter(n, q, { rate: 2.5 * Math.sqrt(k), wide: 0.24, bend: 0.03 }); q.LF = mix(q.LF, [0.06, -0.78, 0.5], tuck); q.RF = mix(q.RF, [0.06, -0.82, 0.42], tuck);
  const pierce = 1 - smoothstep(14, 21, n); q.L = mix(q.L, [0.1, 0.5 + 0.46 * smoothstep(3, 12, n), 0.72 - 0.56 * smoothstep(3, 12, n)], pierce); q.R = mix(q.R, [0.1, 0.44 + 0.52 * smoothstep(4, 13, n), 0.76 - 0.6 * smoothstep(4, 13, n)], pierce);
  q.arms = 11 + 3 * k; q.legs = 10 + 3 * k; q.neck = 4.5 + 7.5 * smoothstep(3, 15, n); q.hp = -16 * pierce; q.air = 1 - 0.6 * smoothstep(0, 12, n);
  q.thrust.copy(UP).applyQuaternion(body.q).multiplyScalar(k * (2 + 11 * push + 14 * smoothstep(5, 11, n) * pierce)); return push;
}
/**
 * Terbentang di arus seperti bendera, tertahan di satu titik: kepalanya ke arah `to` (mendatar), kakinya ke hilir, ke mana pun badannya sedang
 * menghadap. `lean` = serebah apa, derajat. Hadapnya sendiri tetap ditulis lewat `q.wind`.
 */
export function streamer(q: Attitude, body: { q: T.Quaternion }, to: T.Vector3, lean = 62, sway: [number, number] = [0, 0]) {
  const front = new T.Vector3(0, 0, 1).applyQuaternion(body.q).setY(0); if (front.lengthSq() < 1e-4) front.set(0, 0, 1); front.normalize();
  const side = new T.Vector3().crossVectors(UP, front), d = to.clone().setY(0).normalize(), k = Math.tan((lean * Math.PI) / 180), deg = (x: number) => (Math.atan(x) * 180) / Math.PI;
  q.tip = [deg(k * d.dot(side)) + sway[0], deg(k * d.dot(front)) + sway[1]];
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
