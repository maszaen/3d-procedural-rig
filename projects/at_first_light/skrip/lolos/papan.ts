/** Lolos · papannya sesudah sersan turun: menjungkit, meluncur di tepi gelagar, lalu jatuh ke sungai. */
import * as T from 'three';
import { fx } from './air';
import { TIP } from './c_kacau';
import { cue, level, lever, v, world } from './panggung';

/** Meluncur sesudah sekian detik, dan lepas dari tepinya sesudah itu. */
const SLIDE = 0.3, OFF = 0.95, W = 2.9;
const { y: Y, z: Z } = lever.pivot;
const state = (s: number) => {
  const a0 = 0.5 * 4.6 * SLIDE * SLIDE, a = s < SLIDE ? 0.5 * 4.6 * s * s : a0 + 1.25 * (s - SLIDE), slip = Math.max(0, s - SLIDE), far = 0.5 * 3.4 * Math.min(slip, OFF - SLIDE) ** 2 + (slip > OFF - SLIDE ? 3.4 * (OFF - SLIDE) * (slip - OFF + SLIDE) * 0.7 : 0), fall = Math.max(0, s - OFF);
  return { a: Math.min(a, 2.7), y: Y - Math.sin(a) * far * (s < OFF ? 1 : 0.6) - W * 0.2 * fall - 4.905 * fall * fall, z: Z + Math.cos(Math.min(a, 1.4)) * far };
};
/** Kapan ia masuk air. */
export const SUNK = (() => { let s = OFF; while (s < 4 && state(s).y > level(0, 3) + 0.9) s += 0.01; return TIP + s * 24; })();
/** Letak papannya di ruang set, atau null selagi masih di tumpuannya. */
export const board = (t: number) => {
  const s = (t - TIP) / 24;
  if (s <= 0) return null;
  const wet = s - (SUNK - TIP) / 24, q = state(Math.min(s, (SUNK - TIP) / 24));
  if (wet <= 0) return new T.Matrix4().makeRotationX(q.a).setPosition(0.02 * s, q.y, q.z);
  // Kayu mengapung: menyelam sebentar, naik lagi, lalu rebah dan hanyut.
  const flat = 1 - Math.exp(-wet * 1.6), dip = -2.6 * wet * Math.exp(-wet * 2.1) + 0.05 * Math.sin(wet * 3.1) * Math.exp(-wet * 0.5), z = q.z + 0.45 * wet, top = level(0, 3);
  return new T.Matrix4().makeRotationFromEuler(new T.Euler(q.a + (Math.PI - q.a) * flat * (q.a > 1.57 ? 1 : 0) - q.a * flat * (q.a > 1.57 ? 0 : 1), 0.5 * flat + 0.03 * wet, 0.04 * Math.sin(wet * 1.7), 'YXZ')).setPosition(0.4 * flat, q.y + (top + 0.01 - q.y) * flat + dip, z);
};
const at = () => { const q = state((SUNK - TIP) / 24); return world(v(0, level(0, q.z), q.z)); };
fx.ring(SUNK, at, { r: 2.4, life: 2.6, foam: 0.7, alpha: 0.9 }).ring(SUNK + 6, at, { r: 1.5, life: 2.2, foam: 0.8, alpha: 0.8 }).spurt(SUNK, at, { up: 7, wide: 1.7, n: 150, size: 0.02 }).spurt(SUNK + 3, at, { up: 5, wide: 2.2, n: 90, size: 0.017 });
cue(SUNK, 'papan masuk air', 0.9);
