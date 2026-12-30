/**
 * Menghindar dan melepaskan diri: meloncat ke samping dari yang datang kencang, terhantam dari belakang sampai bertumpu di tepi, dan
 * menggigit tangan yang membekap mulutnya. Dari sikap-sikap kunci di bodily.ts, jadi badannya turun, menolak, melayang, dan mendarat.
 */
import * as T from 'three';
import { clamp } from '../mathx';
import { bodily, standing, upright } from './bodily';
import type { Human, V3 } from './human';
import { note } from './moveList';

const DEG = Math.PI / 180;
/** Titik ruang set menurut hadap dan tempat orang ini di frame `t`: [ke kirinya, ke depannya]. */
function seen(h: Human, t: number, to: [number, number]) { const s = standing(h, t), y = s.yaw * DEG, x = to[0] - s.x, z = to[1] - s.z; return { left: x * Math.cos(y) - z * Math.sin(y), ahead: x * Math.sin(y) + z * Math.cos(y), now: s }; }

/**
 * Meloncat minggir ke titik `to`: lututnya turun, kakinya menolak, melayang, mendarat dengan kaki depan, lalu menahan badannya.
 * `turn` = hadapnya sesudah mendarat dibanding hadapnya sekarang. `reel` = seberapa jauh ia masih terhuyung sesudah mendarat, meter.
 */
export function leapAside(h: Human, t0: number, to: [number, number], o: { turn?: number; high?: number; reel?: number; quick?: number; /** tempat mendaratnya lebih rendah sekian meter */ drop?: number } = {}) {
  const g = o.drop ?? 0, k = o.quick ?? 1, { left: L, ahead: A, now } = seen(h, t0, to), far = Math.hypot(L, A), s = h.home.scale, hip = now.pelvis[1], ul = L / (far || 1), ua = A / (far || 1), high = o.high ?? 0.16, reel = o.reel ?? 0.35, side = clamp(L * 26, -24, 24), bend = clamp(A * 24, -14, 26);
  const at = (d: number): V3 => [ul * d, 0, ua * d], foot = (d: number, sd: number, y = 0.08 * s, w = 0.11, low = g): V3 => [ul * d + sd * w * s, y - low, ua * d], T1 = 6 * k, T2 = 10 * k, T3 = 17 * k, T4 = 24 * k, T5 = 36 * k, lead = L >= 0 ? 'L' : 'R', back = lead === 'L' ? 'R' : 'L', sL = lead === 'L' ? 1 : -1;
  const p = (d: number, y: number): V3 => { const q = at(d); return [q[0], y, q[2]]; };
  bodily(h, t0, [
    { t: T1, pelvis: p(0.05, hip - 0.17 * s), bend: 16 + bend * 0.4, side: side * 0.4 },
    { t: T2, pelvis: p(far * 0.26, hip + 0.02), bend: 10 + bend, side, turn: (o.turn ?? 0) * 0.3, [lead]: { at: foot(far * 0.42, sL, 0.2 * s + high, 0.11, g * 0.2), heel: 20 }, [back]: { at: [now[back].at[0], now[back].at[1] + 0.095 * s, now[back].at[2]], heel: 46, lift: 0 } },
    { t: (T2 + T3) / 2, pelvis: p(far * 0.6, hip + high * 0.7 - g * 0.4), bend: 14 + bend, side: side * 0.8, turn: (o.turn ?? 0) * 0.6, [lead]: { at: foot(far * 0.86, sL, 0.16 * s + high * 0.7, 0.11, g * 0.6), heel: -6 }, [back]: { at: foot(far * 0.3, -sL, 0.22 * s + high, 0.11, g * 0.25), heel: 40 } },
    { t: T3, pelvis: p(far * 0.9, hip - 0.12 * s - g), bend: 22 + bend * 0.6, side: side * 0.3, turn: (o.turn ?? 0) * 0.85, [lead]: { at: foot(far + 0.1, sL), heel: 0 } },
    { t: T4, pelvis: p(far + reel * 0.55, hip - 0.2 * s - g), bend: 26, side: side * 0.1, turn: o.turn ?? 0, [back]: { at: foot(far + reel * 0.7, -sL), heel: 10 }, [lead]: { at: foot(far + 0.1, sL), heel: 24 } },
    { t: T5, pelvis: p(far + reel, hip - 0.02 - g), bend: 6, side: 0, turn: o.turn ?? 0, ...(({ L: l, R: r }) => ({ L: { ...l!, at: [l!.at[0] + ul * (far + reel), l!.at[1] - g, ua * (far + reel)] as V3, turn: o.turn ?? 0 }, R: { ...r!, at: [r!.at[0] + ul * (far + reel), r!.at[1] - g, ua * (far + reel)] as V3, turn: o.turn ?? 0 } }))(upright({ s })) },
  ], { arms: 0.25, ...(g && { drop: { at: Math.round((T2 + T3) / 2), by: g } }) });
  // Lengannya melempar ke atas waktu menolak, lalu mencari keseimbangan.
  h.pose(t0 + 2, { L: [0.42, -0.72, -0.34], R: [0.42, -0.72, -0.34] }, 5 * k, 'soft').pose(t0 + T1 + 1, { L: [0.78, 0.34, 0.4], R: [0.78, 0.3, 0.42] }, 6 * k, 'soft').pose(t0 + T3, { L: [0.62, -0.42, 0.34], R: [0.62, -0.36, 0.3] }, 8 * k, 'soft').pose(t0 + T5 - 4, { L: [0.2, -0.93, 0.1], R: [0.2, -0.93, 0.1] }, 16, 'soft');
  h.hand(t0 + 2, 'A', 'buka', 5).hand(t0 + T5, 'A', 'santai', 10);
  note(h, t0, 'meloncat minggir', `${far.toFixed(1)} m`);
  return { from: t0, off: t0 + T2, land: t0 + T3, to: t0 + T5 };
}

/**
 * Dihantam dari belakang: terdorong `far` meter, satu kaki menahan, lalu jatuh berlutut dengan kedua tangan bertumpu di tepi yang rendah
 * di depannya. `L` dan `R` = tempat tangannya di tepi itu, ruang set.
 */
export function slammed(h: Human, t0: number, o: { far?: number; L: V3; R: V3; low?: number; /** tangan kanannya baru turun sesudah sekian frame: masih meraih sesuatu */ reach?: number }) {
  const s = h.home.scale, far = o.far ?? 0.4, now = standing(h, t0), hip = now.pelvis[1], y = 0.08 * s, low = (o.low ?? 0.5) * s;
  bodily(h, t0, [
    { t: 3, pelvis: [0, hip - 0.03, far * 0.35], bend: -9 },
    { t: 7, pelvis: [0, hip - 0.1, far * 0.8], bend: 30, L: { at: [0.1 * s, y, far + 0.24], heel: 0, lift: 0.07 }, R: { at: now.R.at, heel: 38 } },
    { t: 13, pelvis: [0, hip - 0.3 * s, far], bend: 44, R: { at: [-0.12 * s, 0.1 * s, far - 0.34], heel: 62, lift: 0.05 } },
    { t: 19, pelvis: [0, low, far - 0.02], bend: 38, L: { at: [0.12 * s, y, far + 0.24], heel: 4 }, R: { at: [-0.12 * s, 0.09 * s, far - 0.42], heel: 78 } },
    { t: 30, pelvis: [0, low + 0.02, far - 0.04], bend: 32 },
  ], { arms: 0.1, hold: true });
  h.pose(t0, { L: [0.6, -0.1, 0.5], R: [0.6, 0.0, 0.5], hp: 14 }, 3, 'snap').pose(t0 + 6, { hp: -8 }, 8, 'soft');
  const a = h.pin('L', t0 + 5, 1e7, o.L, { in: 9, out: 10 }).newest, b = h.pin('R', t0 + 6 + (o.reach ?? 0), 1e7, o.R, { in: 9, out: 10 }).newest;
  h.hand(t0 + 1, 'A', 'buka', 3, { flex: -30 }).hand(t0 + 13, 'A', 'cakar', 5, { flex: -34 });
  note(h, t0, 'terhantam dari belakang', `terdorong ${far.toFixed(1)} m, bertumpu di tepi`);
  return { from: t0, down: t0 + 14, to: t0 + 30, /** kedua tangannya lepas dari tepi itu mulai frame `t` */ let(t: number) { a.t1 = t + 17; b.t1 = t + 21; a.out = b.out = 15; } };
}

/** Membekap mulut `who` dengan tangan `side` dari frame `t0` sampai `t1`. Kepalanya tertarik ke belakang. */
export function muffle(h: Human, who: Human, side: 'L' | 'R', t0: number, t1: number) {
  h.pin(side, t0 - 4, t1, (t) => who.part('head', t, [0, -0.085, 0.215]), { space: 'world', by: 'palm', in: 5, out: 5 }).hand(t0 - 4, side, 'rata', 4, { flex: 12 }).hand(t0 + 1, side, 'longgar', 4, { flex: 18 });
  who.pose(t0 - 1, { hp: 9 }, 4, 'snap').tremble(t0, t1, 0.7, 11);
  note(h, t0, 'membekap', who.id);
  return h;
}
/** Menggigit tangan yang membekapnya: rahangnya menutup, kepalanya menyentak, orangnya menarik tangannya dan mengibaskannya. */
export function biteFree(h: Human, holder: Human, side: 'L' | 'R', t: number) {
  h.pose(t - 5, { hp: 14 }, 4, 'soft').look(t - 3, 'marah.2', 2.5).pose(t - 1, { hp: -13, hr: 7 }, 2.2, 'snap').pose(t + 5, { hp: 0, hr: 0 }, 8, 'soft');
  const sd = side === 'L' ? 1 : -1;
  holder.look(t + 1, 'syok.2', 2).look(t + 8, 'sakit.2', 4).pose(t + 1, { bend: -14, hp: 16, side: -sd * 8, [side]: [0.5, 0.42, 0.42] as V3 }, 5, 'snap').hand(t + 2, side, 'buka', 3, { flex: 20 });
  for (let i = 0; i < 4; i++) holder.wrist(t + 7 + i * 4, side, { flex: i % 2 ? 34 : -34, dev: i % 2 ? 10 : -10 }, 3.4);
  holder.pose(t + 12, { bend: 10, hp: -10, side: 0, [side]: [0.24, -0.12, 0.44] as V3 }, 9, 'soft').hand(t + 24, side, 'cengkeram', 8);
  note(h, t, 'menggigit tangan', holder.id);
  return h;
}
void T;
