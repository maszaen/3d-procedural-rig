/** Kunci · babak 4: jejak jagung. Ayamnya mengambilkan kunci, hampir sampai di tangan, lalu ditelan. */
import * as T from 'three';
import { corn, kernel } from 'rigmo/assets/slapstick';
import type { V3 } from 'rigmo/sim/acting/human';
import { F, NEST, arc, benny as B, bursts, cue, front, hen as H, jack as J, moe as M, prop, rosa as R, show, swing, v, walt as W, world } from './panggung';
import { head, keyPoint } from './a_buka';
import { flat } from './b_tangan';
import { munch } from './c_karet';

/** Kapan kunci pindah tangan. */
export const keyLife = { beak: 0, gone: 0 };
const deck = (x: number, z: number, y = 0.02) => v(x, F + y, z);

/* ═════════ Jagung jatuh ═════════ */
const eaten = { grain: 0 };
let steal = 0;
show.shot('jagung jatuh', 78, { cam: [{ f: 0, eye: [2.6, 1.78, 3.25], at: [1.2, 1.54, 0.12], mm: 41, via: 'out' }, { f: 43, eye: [2.45, 1.68, 2.95], at: [1.36, 1.5, 0.12], mm: 43, via: 'cut' },
  // Muka Jack di sela jeruji: butir, ayam, kunci. Idenya kelihatan datang.
  { f: 44, eye: [2.16, 1.3, 0.62], at: [1.2, 1.29, 0.09], mm: 40, via: 'out' }, { f: 67, eye: [2.0, 1.28, 0.54], at: [1.2, 1.28, 0.09], mm: 40, via: 'cut' },
  { f: 68, eye: [2.55, 1.85, 3.0], at: [1.02, 1.62, 0.25], mm: 44, via: 'out' }, { f: 78, eye: [2.5, 1.85, 2.9], at: [1.0, 1.63, 0.25], mm: 44 }], fstop: 5.6 }, (f) => {
  M.pose(f(-0.5), { x: 40 }, 1, 'cut'); R.pose(f(-0.5), { x: 40 }, 1, 'cut');
  // Jack tiarap, dagu di lantai. Benny di sebelahnya makan jagung dengan tenang.
  J.pose(f(-0.5), { ...flat, x: 0.78, z: -0.02, y: F - 0.02, yaw: 72, air: 1, hip: 0.17, spin: 97, bend: 2, hp: 97, hy: -16, LF: [0.12, -0.98, 0.02], RF: [0.14, -0.96, 0.02], L: [0.55, 0.55, 0.3], R: [0.55, 0.5, 0.35], neck: 0 }, 1, 'cut').look(f(-0.5), 'bosan.4', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pose(f(-0.5), { ...flat, x: 0.62, z: 0.52, y: F, yaw: 52, hip: 0.2, bend: 8, LF: [0.22, -0.4, 0.86] as V3, RF: [0.12, -0.32, 0.9] as V3, air: 0, spin: 0 }, 1, 'cut').gaze(f(-0.5), [2.4, 3.6, 3], 0.1, 0.1);
  munch(f(-0.5), f(76));
  J.look(f(8), 'kesal.2', 2).look(f(13), 'sedih.1', 2); cue(f(8), 'helaan', 0.6);
  // Dagunya diguling-gulingkan, jarinya mengetuk lantai, kakinya mengayun. Bosan setengah mati.
  J.layer('hr', f(0), f(20), (t) => 9 * Math.sin(t * 0.42)).layer('ry', f(0), f(48), (t) => 0.07 * Math.max(0, Math.sin(t * 1.1))).layer('ly', f(0), f(48), (t) => 0.07 * Math.max(0, Math.sin(t * 1.1 + 1.4))).layer('lfz', f(0), f(66), (t) => -0.32 * Math.max(0, Math.sin(t * 0.3))).layer('rfz', f(0), f(66), (t) => -0.32 * Math.max(0, Math.sin(t * 0.3 + 3.1))).kick(f(9), 'hp', -7, 2.2, 6);
  // Satu butir menggelinding keluar jeruji.
  const drop = f(12), land = f(22), grain = deck(1.66, 0.1, 0.0);
  prop(kernel, (t) => (t >= drop && t < eaten.grain ? { p: world(t < f(18) ? arc(v(0.86, F + 0.72, 0.62), deck(1.35, 0.3), drop, f(18), 0.1)(t) : arc(deck(1.35, 0.3), grain, f(18), land, 0.05)(t), t), e: [0, 0, (t - drop) * 0.5 * (t < land ? 1 : 0)], s: 1.7 } : null));
  cue(f(18), 'tik', 0.8); cue(land, 'tik', 0.5);
  J.look(f(20), 'selidik.2', 2).gaze(f(19), () => grain, 0, 2);
  // Ayam turun, berjalan sok penting, mematuk.
  H.pose(f(-0.5), { x: NEST[0], y: NEST[1], z: NEST[2], yaw: -90, up: 0.4, lid: 0.6, brow: 0, N: [0, 0, 0], beak: 0, comb: 0 }, 1, 'cut').gaze(f(16), () => grain).pose(f(17), { lid: 0.42, N: [0, 0.05, 0.03], hr: 18, brow: 0.3 }, 2.5); cue(f(17), 'petok kecil', 0.7);
  H.hop(f(22), 7, 0.22).flap(f(22), f(30), 10, 0.6, 0.9).pose(f(22), { x: 2.02, z: 0.18, y: F, yaw: -88, hr: 0, up: 0.86 }, 7, 'line').pose(f(30), { x: 1.9 }, 9, 'line'); cue(f(29), 'tap', 0.5);
  eaten.grain = f(43); H.pose(f(39), { x: 1.86, yaw: -96 }, 3).peck(f(43), [0, -0.27, 0.1], -62); cue(f(43), 'tok', 0.9);
  H.hop(f(44), 6, 0.08).pose(f(44), { x: 1.53, z: -0.44, yaw: 20 }, 6, 'line').pose(f(47), { N: [0, 0.07, -0.02], hp: 24, lid: 0.8 }, 2.5).kick(f(48), 'ny', 0.02, 6, 6).pose(f(54), { hp: 0, lid: 0.42, N: [0, 0.02, 0] }, 3); cue(f(48), 'glek', 0.5);
  // Butir. Ayam. Kunci. Ayam. Kunci. Ohoo.
  J.look(f(43), 'sadar.3', 1.5).pose(f(43), { hsq: 0.05 }, 2, 'pop').look(f(48), 'selidik.3', 2).pose(f(49), { hsq: 0 }, 3);
  const hop: Array<[number, () => ReturnType<typeof v>, number]> = [[47, () => H.headAt(f(47)), -20], [50.5, keyPoint, -9], [54, () => H.headAt(f(54)), -20], [57.5, keyPoint, -9]];
  for (const [n, to, hy] of hop) { J.gaze(f(n), to, 0, 1.5).pose(f(n), { hy }, 2); J.face.ch.browYL.kick(f(n), 0.4, 5, 3); cue(f(n), 'tik', 0.5); }
  J.look(f(54), 'bingung.1', 1.5).look(f(58), 'sadar.1', 1.5).look(f(61), 'licik.4', 1.5).gaze(f(61), null, 0, 1.5).pose(f(61), { hy: -6, hr: 6 }, 2.5).look(f(64), 'licik.3', 1.5).pose(f(68), { spin: 84, bend: -14, hp: 74 }, 4); cue(f(58), 'ide', 0.8);
  for (const n of [65, 67.5]) { J.face.ch.browYL.kick(f(n), 0.7, 5, 2.5); J.face.ch.browYR.kick(f(n), 0.7, 5, 2.5); }
  // Tangannya merayap ke jagung Benny.
  steal = f(75);
  J.pin('R', f(69), f(77.9), (t) => B.part('L', t), { in: 5, out: 0, space: 'world', stretch: 1.4 });
  J.look(f(71), 'licik.5', 1.5).gaze(f(69), () => B.headAt(f(69)), 0.2, 1.5); B.look(f(77), 'bingung.1', 1.5);
});

/* ═════════ Jejak jagung ═════════ */
const spots = [deck(1.74, 0.12), v(NEST[0] - 0.06, F + 0.75, NEST[2] + 0.12), v(2.2, 1.42, -0.12), v(2.12, 1.62, 0.1)];
const pecked = [0, 0, 0, 0], shot2 = show.length;
show.shot('jejak jagung', 106, { cam: [{ f: 0, eye: [1.85, 2.1, 4.6], at: [1.22, 1.82, 0], mm: 43, via: 'out' }, { f: 51, eye: [1.9, 2.1, 4.1], at: [1.4, 1.86, 0], mm: 43, via: 'cut' },
  // Dari dekat: ayam mematuk gantungan kunci di punggung Walt sampai lepas.
  { f: 52, eye: [1.12, 1.96, 1.42], at: [2.0, 1.68, 0.02], mm: 40, via: 'out' }, { f: 79, eye: [1.2, 1.96, 1.24], at: [2.02, 1.74, 0], mm: 42, via: 'cut' },
  { f: 80, eye: [1.3, 2.25, 4.3], at: [0.72, 2.2, 0.1], mm: 38, via: 'soft' }, { f: 106, eye: [1.1, 2.15, 3.7], at: [0.66, 1.9, 0.1], mm: 42 }], fstop: 5.6 }, (f) => {
  J.pose(f(-0.5), { ...flat, x: 0.86, z: 0.12, y: F, yaw: 70, air: 0, spin: 0, hip: 0.52, bend: 12, stag: 0.18, L: [0.05, -0.28, 0.5], R: [0.1, -0.1, 0.62], hy: -30, neck: 0 }, 1, 'cut').look(f(-0.5), 'licik.2', 1, {}, 'cut');
  B.pose(f(-0.5), { ...flat, x: 0.2, z: 0.36, y: F, yaw: 62, hip: 0.6, bend: 14, lw: 0, rw: 0, A: [0.1, -0.5, 0.5] }, 1, 'cut').look(f(-0.5), 'bingung.1', 1, {}, 'cut').gaze(f(-0.5), head(J), 0.2, 0.1).pose(f(10), { hy: -26 }, 3).look(f(12), 'selidik.2', 2).gaze(f(12), (t) => H.headAt(t), 0.15, 3).look(f(25), 'kagum.1', 2).pose(f(24), { hip: 0.66, A: [-0.1, 0.02, 0.42] }, 3).look(f(39), 'takut.1', 2).look(f(47), 'kagum.2', 2);
  // Setiap langkah ayam, Benny ikut naik turun.
  for (const n of [12, 26, 42]) B.kick(f(n), 'hip', -0.05, 5, 5).kick(f(n), 'hp', -7, 5, 5);
  H.pose(f(-0.5), { x: 1.56, z: -0.4, y: F, yaw: 30, up: 0.86, lid: 0.42, brow: 0, hr: 0 }, 1, 'cut').gaze(f(-0.5), (t) => J.part('R', t).add(v(1.5, 0, -1.6))).pose(f(4), { x: 1.98, z: 0.2, yaw: 30 }, 5, 'line').pose(f(8), { yaw: -84 }, 2.5);
  // Jentikan: butir melayang, ayam mengikuti, butir berikutnya lebih tinggi.
  const flick = [2, 16, 31, 48], hit = [12, 26, 42, 60];
  flick.forEach((n, i) => {
    J.pose(f(n - 1.5), { R: [0.05, -0.05, 0.42], twist: -12 }, 1.5).pose(f(n), { R: [0.05, 0.18, 0.92], twist: 12 }, 1.2, 'slam').pose(f(n + 3), { R: [0.1, -0.1, 0.6], twist: 0 }, 3); cue(f(n), 'jentik', 0.8);
    pecked[i] = f(hit[i]);
    const from = v(1.42, F + 1.05, 0.12), to = spots[i], fly = arc(from, to, f(n), f(n + 6), 0.32);
    prop(kernel, (t) => (t >= f(n) && t < pecked[i] ? { p: world(fly(t), t), e: [0, 0, t < f(n + 6) ? (t - f(n)) * 0.8 : 0], s: 1.7 } : null));
    cue(f(n + 6), 'tik', 0.6);
  });
  J.look(f(6), 'licik.4', 2).gaze(f(2), (t) => H.headAt(t), 0.12, 2).look(f(13), 'senang.5', 2).look(f(18), 'licik.1', 2).look(f(27), 'licik.4', 2).look(f(33), 'licik.5', 2).look(f(43), 'selidik.2', 2);
  for (const n of [12, 26, 42]) J.kick(f(n), 'hp', -8, 5, 5).kick(f(n), 'hat', 0.03, 4, 4);
  H.gaze(f(3), () => spots[0]).peck(pecked[0], [0, -0.26, 0.1], -62); cue(pecked[0], 'tok', 0.8);
  H.gaze(f(17), () => spots[1]).pose(f(14), { N: [0, 0.03, 0], yaw: 200 }, 3).hop(f(18), 6, 0.34).flap(f(18), f(25), 10, 0.6, 0.9).pose(f(18), { x: NEST[0] + 0.02, z: NEST[2] - 0.02, y: NEST[1], yaw: 20 }, 6, 'line').peck(pecked[1], [0, -0.22, 0.05], -66); cue(f(24), 'tap', 0.5); cue(pecked[1], 'tok', 0.8);
  // Butir ketiga di bangku, di belakang Walt. Butir keempat tepat di gantungan kunci.
  H.gaze(f(32), () => spots[2]).pose(f(30), { yaw: 52 }, 3).hop(f(35), 5, 0.12).pose(f(35), { x: 2.16, z: -0.34, y: 1.4, yaw: 12, up: 0.7 }, 5, 'line').peck(pecked[2], [0, -0.2, 0.06], -60); cue(pecked[2], 'tok', 0.8);
  H.gaze(f(49), () => spots[3]).pose(f(48), { hr: 22, lid: 0.5 }, 3).pose(f(53), { hr: -18 }, 3).pose(f(56), { hr: 0, yaw: -12, lid: 0.62 }, 2).peck(pecked[3], [0, -0.25, 0.13], -42); cue(pecked[3], 'tok', 1);
  // Walt kegelian dalam tidurnya.
  W.look(f(60), 'senang.5', 2, { eyeOpen: 0.02, lidL: 0, lidR: 0 }).look(f(63), 'tawa.2', 2, { happy: 0, eyeOpen: 0.02 }).layer('hip', f(61), f(76), (t) => 0.012 * Math.sin(t * 2.2)).pose(f(61), { bend: -2, hr: 14 }, 3).look(f(78), 'tidur.1', 4).pose(f(78), { hr: 0, bend: -8 }, 5); cue(f(63), 'kikik', 0.6);
  H.peck(f(66), [0, -0.26, 0.13], -44); cue(f(66), 'tok', 0.9);
  // Tarik. Cincinnya lepas. Kuncinya di paruh!
  keyLife.beak = f(72); swing.kick(f(66), 24, 3, 8);
  H.pose(f(68.5), { N: [0, -0.24, 0.13], hp: -40, beak: 0.3 }, 2).pose(f(72), { beak: 0.12, N: [0, 0.02, 0], hp: 0 }, 2).pose(f(77), { N: [0, 0.07, -0.02], hp: 10, lid: 0.5, yaw: -40 }, 3); cue(f(72), 'ting', 1); cue(f(72), 'cekrek', 0.6);
  // Sorak tanpa suara, lalu buru-buru saling membungkam.
  J.look(f(66), 'kagum.1', 2).pose(f(76), { yaw: 40, hy: 0 }, 2).gaze(f(76), null).look(f(81), 'senang.3', 1.5).pose(f(81), { hip: 0.95, A: [0.4, 0.95, 0.1], hsq: 0.1, bend: 0 }, 2, 'pop').hop(f(82), 6, 0.1);
  B.look(f(66), 'kagum.2', 2).pose(f(76), { yaw: 26, hy: 0 }, 2).gaze(f(76), null).look(f(82), 'senang.3', 1.5).pose(f(82), { hip: 0.98, A: [0.45, 0.95, 0.1], x: 0.3, hsq: 0.1, bend: 0 }, 2, 'pop').hop(f(82), 6, 0.13).hop(f(88), 5, 0.1);
  J.look(f(92), 'takut.3', 1.5).pose(f(92), { hip: 0.62, yaw: 8, bend: 12, hsq: 0, hy: -14, R: [-0.12, 0.2, 0.5], L: [0.2, -0.1, 0.62] }, 2.5).gaze(f(91), head(B), 0, 1.5).gaze(f(99), [2.3, 2.2, 0.1], 0.1, 1.5); cue(f(93), 'sst', 0.8);
  B.look(f(94), 'malu.1', 1.5).pose(f(94), { hip: 0.62, bend: 14, hsq: 0, A: [0.0, 0.2, 0.42] }, 2.5).gaze(f(93), head(J), 0.2, 1.5).gaze(f(100), [2.3, 2.2, 0.1], 0.1, 1.5).look(f(100), 'senang.5', 1.5);
});
prop(corn, (t) => (t >= shot2 - 80 && t < steal ? (() => { const l = B.part('L', t), r = B.part('R', t); return { p: l.clone().lerp(r, 0.5), q: quat(l.sub(r)) }; })() : t >= steal && t < shot2 + 200 ? { p: J.part(t < shot2 ? 'R' : 'L', t), e: [0, 0.6, 0.9] } : null));
function quat(d: T.Vector3) { return new T.Quaternion().setFromUnitVectors(v(1, 0, 0), d.normalize()); }

/* ═════════ Sini, sayang ═════════ */
const PALM = v(1.6, F + 0.98, 0.12);
show.shot('sini sayang', 84, { cam: [{ f: 0, eye: [2.3, 2.2, 3.9], at: [1.2, 2.0, 0.05], mm: 46, via: 'out' }, { f: 50, eye: [2.2, 2.14, 3.3], at: [1.3, 2.05, 0], mm: 47, via: 'soft' }, { f: 63, eye: [2.17, 2.16, 3.25], at: [1.33, 2.21, 0], mm: 45, via: 'soft' }, { f: 84, eye: [2.1, 2.14, 3.0], at: [1.32, 2.1, -0.05], mm: 46 }], fstop: 4 }, (f) => {
  J.pose(f(-0.5), { ...flat, x: 0.72, z: 0.14, y: F, yaw: 74, hip: 0.72, bend: 12, lean: 3, hy: -36, L: [0.1, -0.1, 0.7], stag: 0.1 }, 1, 'cut').look(f(-0.5), 'manis.1', 1, {}, 'cut').gaze(f(-0.5), (t) => H.headAt(t), 0, 0.1);
  B.pose(f(-0.5), { ...flat, x: 0.2, z: 0.34, y: F, yaw: 70, hip: 0.76, bend: 14, lean: 4, hy: -32, A: [-0.16, -0.02, 0.42] }, 1, 'cut').look(f(-0.5), 'manis.2', 1, {}, 'cut').gaze(f(-0.5), (t) => H.headAt(t), 0, 0.1);
  // Memanggil dengan jari: dua cara merayu yang berbeda.
  J.pin('R', f(-0.5), f(74), (t) => PALM.clone().add(v(t < f(24) ? -0.07 * Math.max(0, Math.sin((t - f(0)) * 0.75)) : 0, 0, 0)), { in: 0, out: 1, stretch: 1.7 });
  B.layer('hr', f(0), f(26), (t) => 12 * Math.sin(t * 0.5)).look(f(9), 'cinta.1', 2, { mouthW: 0.1, mouthOpen: 0.2, mouthRound: 1 }).look(f(18), 'manis.1', 2).look(f(27), 'senang.5', 2).look(f(44), 'takut.1', 3).pose(f(44), { A: [-0.16, 0.02, 0.4], hip: 0.72 }, 3);
  J.look(f(11), 'manis.2', 2).look(f(21), 'manis.1', 2).look(f(31), 'kaku.1', 3); for (const n of [2, 10, 18]) cue(f(n), 'cup', 0.4);
  H.pose(f(-0.5), { x: NEST[0] + 0.06, y: NEST[1], z: NEST[2] + 0.1, yaw: -74, up: 0.86, beak: 0.12, lid: 0.5, brow: 0, N: [0, 0.03, 0], hr: 0, hp: 0 }, 1, 'cut').gaze(f(-0.5), head(J));
  H.pose(f(5), { hr: 24 }, 2.5).pose(f(12), { hr: -24 }, 2.5).pose(f(18), { hr: 0 }, 2.5).pose(f(22), { x: NEST[0], yaw: -84 }, 5).pose(f(30), { x: NEST[0] - 0.06, N: [0, 0.0, 0.06] }, 5);
  // Lehernya memanjang ke telapak tangan. Tinggal sejengkal.
  H.pose(f(38), { N: [0, -0.02, 0.12], hp: -8 }, 8, 'soft').pose(f(48), { N: [0, -0.04, 0.17], hp: -12 }, 6, 'soft'); for (let n = 34; n < 56; n += 2) cue(f(n), 'genderang', 0.25 + (n - 34) * 0.02);
  J.look(f(40), 'kagum.3', 3).tremble(f(42), f(58), 0.7);
  // Matanya beralih ke benjol. Dia ingat.
  H.gaze(f(52), () => J.headAt(f(52), 0.12)).pose(f(52), { lid: 0.7 }, 2).pose(f(56), { brow: -0.9, browY: -0.5, lid: 0.66, comb: 0.8 }, 2.5); cue(f(56), 'petok kecil', 0.6);
  J.look(f(58), 'kaku.2', 1.5);
  // Lempar ke atas, buka paruh, hap. GLEK.
  keyLife.gone = f(68);
  H.pose(f(59), { N: [0, -0.02, 0.02], hp: -24 }, 2).pose(f(61), { N: [0, 0.1, -0.03], hp: 62, beak: 1.1 }, 2, 'pop').pose(f(68), { beak: 0, hp: 30 }, 1.2, 'slam').gaze(f(60), null); cue(f(61), 'wus', 0.6); cue(f(68), 'hap', 0.9);
  H.pose(f(69), { lump: 1 }, 0.1, 'cut').pose(f(70), { lump: 0, lid: 0.95, hp: 10, N: [0, 0.07, -0.02] }, 9, 'soft').pose(f(79), { lump: -1 }, 0.1, 'cut').kick(f(79), 'sq', 0.12, 5, 5); cue(f(71), 'glek', 1);
  H.pose(f(80), { lid: 0.5, hp: 0, brow: 0.2, N: [0, 0, 0] }, 2);
  J.look(f(62), 'sadar.1', 1.5).gaze(f(61), (t) => H.headAt(t).add(v(0, 0.3, 0)), 0.3, 1.5); B.look(f(62), 'sadar.2', 1.5).gaze(f(61), (t) => H.headAt(t).add(v(0, 0.3, 0)), 0.3, 1.5);
});
/** Kunci dilempar ayam: naik, berputar, turun ke paruh. */
export const keyToss = (t: number) => { const a = keyLife.gone - 7, u = Math.min(1, Math.max(0, (t - a) / 7)); return { on: t >= a && t < keyLife.gone, up: 0.34 * 4 * u * (1 - u), spin: u * 9 }; };

/* ═════════ Ditelan ═════════ */
show.shot('ditelan', 58, { cam: [{ f: 0, eye: [2.25, 2.3, 2.75], at: [0.86, 2.2, 0.0], mm: 46, via: 'out' }, { f: 30, eye: [2.05, 2.28, 2.6], at: [0.86, 2.2, 0.0], mm: 47, via: 'soft' }, { f: 58, eye: [2.05, 2.3, 2.7], at: [0.74, 2.26, 0.0], mm: 46 }], fstop: 4, jolts: [[53, 0.25]] }, (f) => {
  J.pose(f(-0.5), { hip: 0.84, bend: 6, hy: -14, hp: 4, x: 0.96, z: 0.16, yaw: 66, R: [0.15, -0.2, 0.7], hsq: 0 }, 1, 'cut').look(f(-0.5), 'syok.1', 1, {}, 'cut').gaze(f(-0.5), (t) => H.headAt(t), 0, 0.1);
  B.pose(f(-0.5), { hip: 0.84, bend: 6, hy: -14, hp: 4, x: 0.42, z: 0.3, yaw: 58, A: [0.25, 0.1, 0.4], hsq: 0 }, 1, 'cut').look(f(-0.5), 'syok.2', 1, {}, 'cut').gaze(f(-0.5), (t) => H.headAt(t), 0, 0.1);
  // Rahang jatuh bersamaan. Sesudah itu runtuh satu-satu.
  J.kick(f(1), 'hsq', 0.16, 4, 6).look(f(9), 'takut.1', 2).look(f(15), 'sedih.2', 2).pose(f(14), { hip: 0.72, hp: -12, hr: 10 }, 5).tremble(f(15), f(27), 0.8);
  B.kick(f(2), 'hsq', 0.16, 4, 6).look(f(10), 'sedih.2', 2).pose(f(12), { hr: -14, hp: -8 }, 4).look(f(20), 'sakit.4', 2);
  B.pin('R', f(20), f(33), (t) => J.part('chest', t, [0.12, 0.02, 0.05]), { in: 3, space: 'world' }); for (const n of [23, 27, 31]) { B.kick(f(n), 'ry', -0.1, 8, 2); cue(f(n), 'tepuk kecil', 0.4); }
  // Sedih jadi geram. Topinya terangkat uap.
  J.look(f(27), 'kesal.1', 2).look(f(32), 'marah.1', 2).pose(f(32), { hip: 0.8, hp: -4, hr: 0, A: [0.35, -0.55, 0.35] }, 3).look(f(38), 'marah.2', 1.5).tremble(f(36), f(50), 1.1).pose(f(38), { hip: 0.94, hsq: 0.06, A: [0.5, -0.35, 0.3] }, 5); J.body.to(f(40), { hat: 0.07 }, 3, 'pop'); J.body.to(f(50), { hat: 0 }, 3, 'snap');
  for (const n of [40, 43, 46]) for (const s of [-1, 1]) bursts.add('puff', f(n), () => J.part('head', f(n), [s * 0.26, 0.04, -0.02]), { n: 2, size: 0.032, speed: 0.25, dir: [s * 0.45, 0.7, -s * 0.9], life: 9 }); cue(f(40), 'uap', 0.9);
  B.look(f(36), 'takut.3', 2).pose(f(37), { x: 0.22, lean: -8, A: [0.3, 0.2, 0.3] }, 3).gaze(f(36), head(J), 0.2, 2);
  // Menerkam.
  J.look(f(50), 'marah.3', 1.2).pose(f(49), { A: [0.5, 0.2, -0.3], lean: -8, bend: -8 }, 2.5).pose(f(53), { A: [0.12, 0.0, 1.25], lean: 14, bend: 14, twist: 0 }, 2, 'slam'); cue(f(53), 'wus', 1);
});
void front;
