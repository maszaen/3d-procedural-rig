import { TRACK_X, END_Z, ROUTE_LENGTH } from '../../sim/railway';
import { CARS, EXPRESS_CAR, carPose } from '../../sim/train';
export const id = 'last_bloom_s01',
  X = TRACK_X,
  V = 9.6,
  Z = (t: number) => 81.2 - V * t;
export const service = (t: number) => ({
  s: ROUTE_LENGTH + END_Z - Z(t) - CARS[EXPRESS_CAR].offset,
  speed: V,
});
// The westbound ride takes three extra seconds. Keep all stunt cues in their own clock.
export const approach = 72;
export const bounds = [
  0,
  82,
  173 + approach,
  276 + approach,
  365 + approach,
  468 + approach,
  648 + approach,
  792 + approach,
];
export const names = [
  '01   Copper Valley',
  '02A   Midnight',
  '02B   Across the gap',
  '03A   Wrong side',
  '03B   There you are',
  '04   Homeward',
  '05   Ten Days Later',
];
export const S = (a: number, b: number, t: number) => {
  let s = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return s * s * (3 - 2 * s);
};
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

export const car = (t: number) => carPose(CARS[EXPRESS_CAR], service(t).s);
export const H = X + 2.7;
