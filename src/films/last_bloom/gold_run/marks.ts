/**
 * The Last Bloom · 01 · Gold Run: satu jam untuk seluruh adegan.
 * Kereta melaju tetap 10 m/s dari jembatan tinggi ke terowongan Redrock. Semua kejadian lain dihitung dari jam ini,
 * jadi kuda, loncatan, emas, kamera dan suara selalu bertemu di titik yang sama walau timeline di-scrub.
 */
import { END_Z, NORTH_BORE, ROUTE_LENGTH, mainLine, southLine } from '../../../sim/railway';
import { CARS, EXPRESS_CAR, carPose } from '../../../sim/train';

export const GOLD_RUN = 'tlb_s01_gold_run';
export const FPS = 24;
/** Laju kereta (m/s). */
export const V = 10;

/** Kejadian (detik film). */
export const GO = 11.4; // Ranger dipacu dari jembatan Redrock
export const ABREAST = 25.4; // sejajar gerbong emas
export const LEAP = 33.4; // kaki lepas dari punggung kuda
export const BACK = 51.2; // kaki lepas dari gerbong
export const END = 61;
/** Tembakan ke gembok, tutup peti dibuka, lalu tiga kali emas berpindah dari peti ke tas. */
export const SHOT = 37.68;
export const LID = 38.45;
export const GRABS = [
  { take: 40.66, stow: 41.36 },
  { take: 42.19, stow: 42.83 },
  { take: 43.54, stow: 44.18 },
];

/** Emas dikeluarkan dari tas lalu disimpan lagi. */
export const PRIZE = { out: 55.9, back: 58.2 };

/** Meter di sepanjang rel, 0 di Dust Creek, positif ke utara lalu masuk lengkung timur. */
export const LEAP_S = 172;
export const PORTAL_S = 361.5 + (NORTH_BORE.start - 205.2);
/** Titik tengah gerbong emas. */
export const carS = (t: number) => LEAP_S + V * (t - LEAP);
const GOLD_CAR = CARS[EXPRESS_CAR];
export const service = (t: number) => ({ s: ROUTE_LENGTH + carS(t) - GOLD_CAR.offset, speed: V });
export const goldCar = (t: number) => carPose(GOLD_CAR, service(t).s);

export const clamp = (u: number, a = 0, b = 1) => Math.min(b, Math.max(a, u));
export const ease = (a: number, b: number, t: number) => {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** Titik di samping rel: `s` meter di sepanjang rel, `out` meter ke kanan arah jalan (timur, sisi dalam lengkung). */
export function beside(s: number, out: number) {
  const at = (d: number) => (d < 0 ? southLine(-d) : mainLine(d));
  const a = at(s - 0.25), b = at(s + 0.25), p = at(s);
  const n = Math.hypot(b.x - a.x, b.z - a.z);
  const fx = (b.x - a.x) / n, fz = (b.z - a.z) / n;
  return { x: p.x - fz * out, z: p.z + fx * out, heading: Math.atan2(fx, fz) };
}
export { END_Z };
