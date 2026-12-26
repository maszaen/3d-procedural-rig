/**
 * Duduk, berlutut, dan berbaring untuk badan sungguhan. Tiap fungsi mengembalikan angka pose untuk `Human.pose`, dihitung dari
 * tinggi dudukan atau permukaannya, jadi pinggul, lutut, dan telapak tepat di tempatnya. Letak dalam meter, dari pijakan tokohnya.
 *
 *   kapten.pose(f(-0.5), { x: -1.0, z: 0, yaw: 90, ...sit(kapten, { seat: 0.47, back: 0.42 }) }, 1, 'cut');
 */
import { DIM } from '../dims';
import type { Human, Pose, V3 } from './human';

const LEG = DIM.L, DEG = Math.PI / 180;
/** Dari sendi pinggul ke bawah pantat, dan setengah tebal badan saat rebah, dalam ukuran badan 1. */
const RUMP = 0.108, FLAT = 0.112;
/** Tinggi pinggul (meter dari pijakan) → nilai `hip`. */
export const hipFor = (h: Human, high: number) => (high / h.home.scale - DIM.ankleH) / LEG;

/**
 * Duduk dengan kedua telapak menapak. `seat` = tinggi dudukan, `back` = pinggul sejauh ini di belakang telapaknya. Tokohnya berdiri
 * di telapaknya: `x` dan `z` pose adalah letak kaki.
 */
export const sit = (h: Human, o: { seat: number; back?: number; wide?: number }): Pose => ({ hip: hipFor(h, o.seat + RUMP * h.home.scale), oz: -(o.back ?? 0.4) / h.home.scale, stance: o.wide ?? 0.12, lean: 0, spin: 0, air: 0, lw: 0, rw: 0 });

/**
 * Berlutut. `one` = kaki yang menapak di depan (setengah berlutut), tanpa itu kedua lututnya di lantai. `low` 0..1 = duduk di atas
 * tumitnya. Pinggul tepat di atas lutut, jadi `x` dan `z` pose adalah letak lututnya.
 */
export function kneel(h: Human, o: { one?: 'L' | 'R'; low?: number; ahead?: number } = {}): Pose {
  const { low = 0, one } = o, s = h.home.scale, thigh = (DIM.thigh * 90) / 90, a = low * 58 * DEG;
  // Paha condong ke belakang sebesar `a`, lutut tetap di lantai.
  const high = (Math.cos(a) * thigh + 0.05) * s, back = Math.sin(a) * thigh, hip = hipFor(h, high);
  /** Mata kaki dari sendi pinggul, dalam panjang tungkai: di belakang lutut, menyentuh lantai. */
  const shin = 0.985 * DIM.shin, down: V3 = [0.075, -(high / s - 0.105) / LEG, (back - shin) / LEG], front: V3 = [0.1, -(high / s - DIM.ankleH - 0.004) / LEG, (o.ahead ?? 0.34) / LEG];
  const p: Pose = { hip, oz: -back, lean: 0, spin: 0, air: 0, stance: 0.09, lw: 1, rw: 1, lft: -72, rft: -72 };
  p.LF = one === 'L' ? front : down; p.RF = one === 'R' ? front : down;
  if (one === 'L') p.lft = 0;
  if (one === 'R') p.rft = 0;
  return p;
}

/**
 * Berbaring telentang di permukaan setinggi `on`. Kepalanya ke arah belakang hadapnya: `yaw` 0 = kepala di −z, muka ke atas.
 * `x` dan `z` pose adalah letak pinggulnya. `rise` = badan atas terganjal bantal, derajat.
 */
export function lie(h: Human, o: { on: number; rise?: number; apart?: number; knees?: number }): Pose {
  const s = h.home.scale, hip = 0.3, { rise = 8, apart = 0.05, knees = 0 } = o, far = 0.985 - 0.32 * knees;
  return { hip, y: o.on + FLAT * s - s * (DIM.ankleH + LEG * hip), ox: 0, oz: 0, spin: -90, tumble: 0, turn: 0, lean: 0, bend: rise, air: 1, LF: [apart, -far, 0.012 + 0.02 * knees], RF: [apart, -far, 0.012 + 0.02 * knees], lft: -42, rft: -42, A: [0.24, -0.86, 0.12] };
}

/**
 * Duduk bersandar dengan kedua kaki di atas meja. `x` dan `z` pose adalah letak pinggulnya, `feet` = letak kedua mata kaki dari situ:
 * [ke samping luar, dari pijakan, ke depan], meter. Bersilang = yang satu bernilai samping minus dan lebih tinggi.
 */
export function legsUp(h: Human, o: { seat: number; L: V3; R: V3; toes?: number }): Pose {
  const s = h.home.scale, high = o.seat + RUMP * s, far = LEG * s, leg = ([out, up, ahead]: V3): V3 => [out / far, (up - high) / far, ahead / far];
  return { hip: hipFor(h, high), ox: 0, oz: 0, lean: 0, spin: 0, stance: 0.09, air: 1, LF: leg(o.L), RF: leg(o.R), lft: o.toes ?? 14, rft: o.toes ?? 14 };
}
