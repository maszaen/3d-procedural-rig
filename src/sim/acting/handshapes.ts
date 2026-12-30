/**
 * Bentuk tangan. Nama = gerak yang dilakukan jarinya, dipakai lewat `Human.hand(t, 'R', 'cubit')`. Angkanya sudut sendi (lihat
 * `HandPose` di src/assets/hand.ts), pindah bentuknya memakai kurva yang sama dengan pose badan.
 */
import type { HandPose } from '../../assets/hand';

/** Sudut jari dan pergelangan. `roll` = telapak menghadap bawah +, `flex` = pergelangan menekuk ke arah telapak +, `dev` = ke arah jempol +. */
export type HandKey = keyof HandPose | 'roll' | 'flex' | 'dev';

const all = (a: number, b: number, o: Partial<HandPose> = {}): HandPose => ({ i1: a, i2: b, m1: a, m2: b, r1: a, r2: b, p1: a, p2: b, spread: 0, ta: 24, tc: -16, to: 20, t1: 10, t2: 14, ...o });

export const HAND_SHAPES = {
  /** menggantung atau diam: jari menekuk sedikit, makin ke kelingking makin dalam */
  santai: { i1: 14, i2: 26, m1: 20, m2: 32, r1: 25, r2: 36, p1: 30, p2: 38, spread: 3, ta: 26, tc: -14, to: 24, t1: 12, t2: 18 },
  /** terbuka lebar, kaget atau menahan */
  buka: all(-4, 6, { spread: 13, ta: 12, tc: -50, to: 6, t1: -4, t2: -6 }),
  /** rapat dan lurus: hormat, menunjukkan arah dengan telapak */
  rata: all(0, 5, { spread: -1, ta: 8, tc: -6, to: 4, t1: 6, t2: 8 }),
  /** kepalan */
  kepal: all(82, 98, { i1: 78, ta: 52, tc: 2, to: 50, t1: 34, t2: 46 }),
  /** kepalan longgar orang berlari: jari menekuk ringan, jempol di atas telunjuk */
  longgar: { i1: 44, i2: 62, m1: 50, m2: 68, r1: 55, r2: 72, p1: 60, p2: 74, spread: 1, ta: 44, tc: -8, to: 40, t1: 18, t2: 26 },
  /** kepalan belum rapat, menahan sesuatu yang tipis: tali, kain */
  cengkeram: all(66, 88, { i1: 60, ta: 50, tc: -2, to: 50, t1: 26, t2: 34 }),
  /** memegang batang 3 sampai 5 cm: laras senapan, pagar, gagang */
  genggam: all(52, 66, { i1: 46, p1: 58, spread: 2, ta: 56, tc: -10, to: 60, t1: 18, t2: 26 }),
  /** jempol dan telunjuk bertemu, jari lain menekuk */
  cubit: { i1: 58, i2: 22, m1: 60, m2: 52, r1: 62, r2: 64, p1: 64, p2: 70, spread: 1, ta: 51, tc: -16, to: 68, t1: 2, t2: 4 },
  /** mencubit benda pipih untuk ditunjukkan: jari lain terbuka supaya bendanya terlihat */
  tunjukkan: { i1: 58, i2: 22, m1: 40, m2: 36, r1: 30, r2: 32, p1: 20, p2: 28, spread: 4, ta: 51, tc: -16, to: 68, t1: 2, t2: 4 },
  /** ujung jari mengapit benda bulat 5 cm dari sampingnya: botol kecil, gelas. Sumbu bendanya searah punggung tangan */
  apit: { i1: 32, i2: 22, m1: 35, m2: 27, r1: 41, r2: 36, p1: 47, p2: 44, spread: 0, ta: 30, tc: -50, to: 70, t1: 0, t2: 6 },
  /** siap menjentik: jempol tertekuk di bawah telunjuk, koinnya di atas kuku jempol */
  jentik: { i1: 56, i2: 62, m1: 72, m2: 88, r1: 78, r2: 94, p1: 82, p2: 96, spread: 0, ta: 34, tc: -6, to: 58, t1: 14, t2: 58 },
  /** sesudah menjentik: jempolnya lurus ke atas */
  terjentik: { i1: 58, i2: 66, m1: 74, m2: 90, r1: 80, r2: 95, p1: 83, p2: 96, spread: 0, ta: 4, tc: -26, to: 40, t1: -12, t2: -14 },
  /** jari dirapatkan dan jempol dilipat ke telapak, setipis mungkin: menyelinap keluar dari ikatan */
  kuncup: { i1: 12, i2: 10, m1: 9, m2: 8, r1: 11, r2: 10, p1: 17, p2: 14, spread: -2, ta: 40, tc: 34, to: 40, t1: 26, t2: 30 },
  tunjuk: { i1: 4, i2: 6, m1: 74, m2: 92, r1: 80, r2: 96, p1: 84, p2: 96, spread: 0, ta: 48, tc: -2, to: 50, t1: 28, t2: 36 },
  /** hanya kelingking yang terbuka: mengajak berjanji */
  kelingking: { i1: 72, i2: 92, m1: 78, m2: 96, r1: 74, r2: 92, p1: 6, p2: 22, spread: 3, ta: 50, tc: 0, to: 50, t1: 30, t2: 40 },
  /** kelingkingnya mengait kelingking orang lain */
  berjanji: { i1: 74, i2: 92, m1: 80, m2: 96, r1: 78, r2: 94, p1: 26, p2: 78, spread: 2, ta: 50, tc: 0, to: 50, t1: 30, t2: 40 },
  /** ujung jari menggaruk atau mencongkel */
  cakar: all(8, 58, { spread: 7, ta: 30, tc: -14, to: 40, t1: 14, t2: 30 }),
  /** jari-jari mengait, menarik */
  kait: all(26, 84, { spread: 1, ta: 34, tc: -6, to: 40, t1: 16, t2: 20 }),
} satisfies Record<string, HandPose>;
export type HandShape = keyof typeof HAND_SHAPES;

export const HAND_CALM: Record<HandKey, number> = { ...HAND_SHAPES.santai, roll: 0, flex: 0, dev: 0 };
