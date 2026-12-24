/** Kunci · babak 8: aman. Kecuali satu hal: ayamnya ikut terkunci di dalam. */
import * as T from 'three';
import { pie } from 'rigmo/assets/slapstick';
import { Toy, toon } from 'rigmo/assets/toy';
import type { V3 } from 'rigmo/sim/acting/human';
import { F, benny as B, bursts, cue, hen as H, jack as J, keyHang, nearBar, prop, rock, show, swing, v, walt as W, world } from './panggung';
import { head } from './a_buka';
import { flat } from './b_tangan';
import { wipe } from './g_kejar';

const free = { spin: 0, tumble: 0, turn: 0, air: 0, lw: 0, rw: 0 };
const sit = { hip: 0.2, LF: [0.18, -0.4, 0.86] as V3, RF: [0.18, -0.4, 0.86] as V3 };
const slice = { from: 0, to: 0 };

/* ═════════ Lega ═════════ */
show.shot('lega', 70, { cam: [{ f: 0, eye: [0.35, 2.3, 4.0], at: [0.0, 2.16, 0], mm: 42, via: 'out' }, { f: 12, eye: [0.33, 2.28, 3.8], at: [0.0, 2.14, 0], mm: 42, via: 'soft' }, { f: 24, eye: [0.3, 1.86, 3.5], at: [0.0, 1.72, 0], mm: 43, via: 'soft' }, { f: 70, eye: [0.22, 1.8, 3.0], at: [0.0, 1.68, 0], mm: 43 }], fstop: 5.6 }, (f) => {
  J.pose(f(-0.5), { ...flat, ...free, x: 0.36, z: 0, y: F, yaw: 14, hip: 0.965, A: [-0.28, -0.42, 0.42], stance: 0.05 }, 1, 'cut').look(f(-0.5), 'manis.2', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pose(f(-0.5), { ...flat, ...free, x: -0.36, z: 0, y: F, yaw: -8, hip: 0.965, A: [-0.28, -0.42, 0.42], stance: 0.05 }, 1, 'cut').look(f(-0.5), 'manis.1', 1, { puff: 0.7 }, 'cut').gaze(f(-0.5), null);
  // Senyumnya ditahan... ditahan... lalu lepas seperti balon kempes.
  J.look(f(5), 'kaku.2', 2).tremble(f(4), f(12), 0.8); B.look(f(6), 'kaku.1', 2).tremble(f(4), f(12), 0.8);
  J.look(f(12), 'lega.1', 1.5).pose(f(12), { ...sit, bend: 12, hp: -14, A: [0.3, -0.85, 0.15], sq: -0.05, stance: 0.1 }, 8, 'soft').pose(f(21), { sq: 0, hp: 0 }, 4, 'pop'); B.look(f(13), 'lega.1', 1.5).pose(f(13), { ...sit, bend: 12, hp: -14, A: [0.3, -0.85, 0.15], sq: -0.05, stance: 0.1 }, 8, 'soft').pose(f(22), { sq: 0, hp: 0 }, 4, 'pop');
  cue(f(12), 'helaan', 1); cue(f(20), 'duduk', 0.7); cue(f(21), 'duduk', 0.7); rock(f(20), 0.25);
  // Jack mengusap krim dari mukanya. Sudah kotor begitu, dicicip saja. Hm!
  J.pin('R', f(24), f(31), (t) => J.part('head', t, [0.17 - 0.07 * (t - f(24)), 0.1 - 0.12 * Math.sin((t - f(24)) * 0.6), 0.2]), { in: 1.5, out: 1.5, space: 'world', stretch: 1.3 }).look(f(24), 'sakit.5', 1.2); wipe(f(28)); cue(f(26), 'usap', 0.7);
  J.look(f(30), 'kesal.1', 1.5).pose(f(30), { R: [-0.05, 0.12, 0.5], hp: -4 }, 2.5).gaze(f(30), [0.2, F + 0.95, 0.5], 0, 1.5).look(f(34), 'ngiler.2', 1.5, { lick: 1.4 }).look(f(38), 'sadar.3', 1.5).look(f(41), 'ngiler.3', 1.5).pose(f(41), { R: [0.25, -0.6, 0.35] }, 3); cue(f(35), 'jilat', 0.6);
  // Benny menarik pai yang disembunyikannya tadi dari balik punggung.
  slice.from = f(37); slice.to = f(70);
  B.look(f(26), 'tawa.2', 2).gaze(f(26), head(J), 0.3, 2).look(f(33), 'licik.2', 2).pose(f(32), { L: [0.12, -0.5, -0.45], bend: 10 }, 3).pose(f(38), { L: [0.36, -0.06, 0.66], bend: 6 }, 2.5, 'pop').look(f(39), 'senang.2', 1.5);
  J.pose(f(42), { hy: -34, hp: -8 }, 2.5).gaze(f(41), [-0.02, F + 0.95, 0.5], 0, 2).pose(f(46), { hp: -18, bend: 20, x: 0.3 }, 2.5).look(f(47), 'kunyah.2', 1.2).pose(f(49), { hp: 6, bend: 8, x: 0.36 }, 3).look(f(50), 'kunyah.1', 1.3).look(f(53), 'cinta.1', 1.5); cue(f(47), 'hap', 0.6);
  // Tos!
  J.pose(f(56), { L: [0.1, -0.6, 0.4], R: [0.05, 0.3, 0.55], hy: -20 }, 2.5).look(f(57), 'senang.2', 1.5); B.pose(f(56), { R: [0.15, -0.6, 0.4], L: [0.05, 0.34, 0.55], hy: 20 }, 2.5); J.pin('R', f(59), f(62), v(0.0, F + 1.28, 0.36).toArray() as V3, { in: 1.4, out: 3 }); B.pin('L', f(59), f(62), v(-0.02, F + 1.28, 0.36).toArray() as V3, { in: 1.4, out: 3 }); cue(f(60), 'tos', 1); bursts.add('star', f(60), world(v(0, F + 1.3, 0.38), 0), { n: 5, size: 0.035, speed: 1.2 });
  J.look(f(60), 'senang.3', 1.2).pose(f(65), { R: [0.3, -0.85, 0.15], L: [0.3, -0.85, 0.15], hy: 0 }, 4); B.look(f(60), 'tawa.1', 1.2).pose(f(65), { L: [0.3, -0.85, 0.15], hy: 0 }, 4);
});
prop(() => pie(), (t) => (t >= slice.from && t < slice.from + 20 ? { p: B.part('L', t).add(v(0, 0.02, 0.02)), s: 0.8 } : null));

/* ═════════ Puk ═════════ */
show.shot('puk', 96, { cam: [{ f: 0, eye: [0.05, 1.72, 2.9], at: [0.0, 1.66, 0], mm: 46, via: 'soft' }, { f: 58, eye: [0.02, 1.72, 2.35], at: [0.0, 1.72, 0], mm: 48, via: 'soft' }, { f: 96, eye: [0.0, 1.74, 2.1], at: [0.0, 1.74, 0], mm: 48 }], fstop: 3.2 }, (f) => {
  J.pose(f(-0.5), { ...flat, ...free, ...sit, x: 0.38, z: 0, y: F, yaw: 6, bend: 8, A: [0.3, -0.85, 0.15] }, 1, 'cut').look(f(-0.5), 'lega.2', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pose(f(-0.5), { ...flat, ...free, ...sit, x: -0.38, z: 0, y: F, yaw: -6, bend: 8, A: [0.3, -0.85, 0.15] }, 1, 'cut').look(f(-0.5), 'senang.5', 1, {}, 'cut').gaze(f(-0.5), null);
  // Sehelai bulu turun di antara mereka. Dua pasang mata mengikutinya sampai ke lantai.
  const fall = (t: number) => { const u = Math.min(1, Math.max(0, (t - f(4)) / 26)); return v(0.09 * Math.sin((t - f(4)) * 0.24), F + 1.55 - 1.5 * u, 0.36); };
  prop(() => featherProp(), (t) => (t >= f(4) && t < f(96) ? { p: world(fall(t), t), e: [0.5, 0, 1.2 + 0.6 * Math.cos((t - f(4)) * 0.24) * (t < f(30) ? 1 : 0.3)] } : null));
  J.look(f(8), 'polos.2', 2).gaze(f(7), fall, 0.35, 2); B.look(f(9), 'polos.1', 2).gaze(f(8), fall, 0.35, 2);
  J.look(f(20), 'selidik.2', 2); B.look(f(21), 'bingung.2', 2);
  // Di belakang mereka, pelan-pelan, sebuah jengger naik.
  H.pose(f(-0.5), { x: 60 }, 1, 'cut').pose(f(19.5), { x: 0, y: F - 0.12, z: -0.5, yaw: 0, up: 0.0, N: [0, -0.16, 0.02], brow: -1, browY: -0.5, lid: 0.62, comb: 1, W: 0, beak: 0, hr: 0, hp: 0, air: 0, belly: 0, sq: 0 }, 1, 'cut').gaze(f(19.5), null).pose(f(21), { up: 1, y: F + 0.24, N: [0, 0.12, 0.04] }, 17, 'soft'); cue(f(24), 'gelap', 0.7);
  cue(f(41), 'puk', 1); H.kick(f(41), 'ny', 0.03, 7, 3).pose(f(41), { beak: 0.5 }, 1).pose(f(43), { beak: 0 }, 1.5);
  // Membeku. Lirik. Menoleh, seperempat demi seperempat.
  J.look(f(42), 'takut.3', 1.2).gaze(f(42), null).pose(f(42), { hsq: 0.05 }, 1.5); B.look(f(42.6), 'takut.3', 1.2).gaze(f(42), null).pose(f(42.6), { hsq: 0.05 }, 1.5);
  J.gaze(f(47), [0, F + 1.0, -0.4], 0, 2); B.gaze(f(48), [0, F + 1.0, -0.4], 0, 2);
  [[51, 24], [55, 50], [59, 82]].forEach(([n, a]) => { J.pose(f(n), { hy: -a, twist: -a * 0.3 }, 2.2); B.pose(f(n), { hy: a, twist: a * 0.3 }, 2.2); cue(f(n), 'derit', 0.6); });
  // KRETEK. KRETEK. Lalu Benny: disapa manis. Jack: dilihat lama.
  H.pose(f(64), { hr: 50 }, 1.5).pose(f(69), { hr: -50 }, 1.5).pose(f(73), { hr: 0 }, 2); cue(f(65), 'kretek', 1); cue(f(70), 'kretek', 1);
  H.gaze(f(75), () => v(-0.4, F + 1.0, 0.3)).pose(f(75), { brow: 0.4, lid: 0.5, browY: 0.3, hy: -34 }, 2); B.look(f(76), 'kaku.2', 1.5).look(f(80), 'polos.2', 2);
  H.gaze(f(83), () => v(0.4, F + 1.0, 0.3)).pose(f(83), { brow: -1.2, lid: 0.7, browY: -0.8, hy: 34, comb: 1 }, 1.5); cue(f(83), 'gelap', 1);
  J.look(f(66), 'kaku.1', 1.5).look(f(76), 'takut.1', 1.5).look(f(85), 'syok.1', 1.2).pose(f(85), { hsq: 0.16, bend: -8, hy: -60 }, 1.5, 'pop').kick(f(85), 'hat', 0.14, 3, 5).tremble(f(86), f(96), 1.2); cue(f(86), 'jerit', 1);
});
function featherProp() { const g = new T.SphereGeometry(1, 14, 10); g.scale(0.026, 0.09, 0.007); return new Toy(0.003).add(toon(0xfdf6e8), g).rod(toon(0xcbb48e), [0, -0.12, 0], [0, -0.05, 0], 0.003).done(); }

/* ═════════ Kandang berguncang ═════════ */
const fight = show.length;
show.shot('berguncang', 112, { cam: [{ f: 0, eye: [0.9, 2.1, 7.2], at: [0.6, 1.85, 0], mm: 34, via: 'out' }, { f: 23, eye: [0.85, 2.05, 6.6], at: [0.6, 1.9, 0], mm: 34, via: 'cut' }, { f: 24, eye: [1.35, 2.36, 3.0], at: [0.9, 2.34, 0.4], mm: 46, via: 'out' }, { f: 47, eye: [1.25, 2.34, 2.6], at: [0.92, 2.32, 0.4], mm: 47, via: 'cut' }, { f: 48, eye: [-0.55, 1.75, 3.3], at: [-0.5, 1.72, 0.3], mm: 40, via: 'out' }, { f: 79, eye: [-0.62, 1.72, 2.8], at: [-0.52, 1.72, 0.3], mm: 40, via: 'cut' }, { f: 80, eye: [0.7, 2.2, 6.6], at: [0.55, 1.9, 0], mm: 33, via: 'soft' }, { f: 112, eye: [0.5, 2.5, 8.4], at: [0.5, 2.0, 0], mm: 31 }], near: true, fstop: 8, shake: 0.12 }, (f) => {
  // Guncangan beruntun, bulu di mana-mana.
  for (let n = 0; n < 104; n += 5.5) { rock(f(n), n % 11 ? 0.9 : -1.0, n % 11 ? 0.5 : -0.5); cue(f(n), n % 11 ? 'buk' : 'jeruji', 0.7); bursts.add('feather', f(n), world(v(0.3 + 0.7 * Math.sin(n), F + 1.2, 0.5), f(n)), { n: 4, size: 0.05, speed: 1.3, up: 1.6 }); if (n % 11 === 0) bursts.add('puff', f(n), world(v(0.4, F + 0.6, 0.0), f(n)), { n: 5, size: 0.11, speed: 0.8 }).add('star', f(n), world(v(0.4, F + 1.3, 0.5), f(n)), { n: 3, size: 0.05, speed: 1.6 }); }
  cue(f(0), 'petok perang', 1); cue(f(50), 'petok perang', 0.8); cue(f(84), 'petok perang', 0.9);
  // Jack berputar-putar dipatuk, mukanya menempel di jeruji, ditarik lagi ke dalam.
  J.pose(f(-0.5), { ...flat, ...free, x: 0.5, z: 0, y: F, yaw: 0, hip: 0.9, A: [0.5, 0.7, 0.2], hsq: 0 }, 1, 'cut').look(f(-0.5), 'teriak.1', 1, {}, 'cut').gaze(f(-0.5), null);
  const pain = ['sakit.1', 'sakit.5', 'teriak.2', 'sakit.2', 'teriak.1', 'takut.4'];
  const dash: Array<[number, number, number, number]> = [[0, 1.0, -0.4, 120], [6, 0.0, 0.4, -40], [12, 1.0, 0.2, 60], [18, 0.3, -0.45, 200], [24, 0.945, 0.53, 0], [44, 0.4, -0.45, 200], [52, 1.1, 0.0, 60], [60, 0.35, -0.3, -90], [68, 0.95, -0.3, 160], [76, 0.3, 0.0, 20], [84, 0.945, 0.53, 0], [104, 0.6, -0.4, 180]];
  dash.forEach(([n, x, z, yaw], i) => { const stuck = z > 0.5; J.pose(f(n), { x, z, yaw, hip: stuck ? 0.94 : 0.8, bend: stuck ? 8 : 16, lean: stuck ? 6 : 0, A: stuck ? [0.35, 0.25, 0.42] : [0.35, 0.72, 0.25], hsq: stuck ? -0.1 : 0 }, 4.5).look(f(n + 2), pain[i % 6], 1.5).look(f(n + 5), pain[(i + 3) % 6], 1.5); });
  for (const [a, b, i] of [[27, 44, 8], [87, 104, 8]] as const) { J.pin('L', f(a), f(b), () => nearBar(i + 1, 1.25), { in: 1.5, out: 1 }).pin('R', f(a), f(b), () => nearBar(i, 1.2), { in: 1.5, out: 1 }); for (let n = a + 2; n < b - 2; n += 3) J.kick(f(n), 'hp', 10, 7, 2.5).look(f(n), pain[Math.round(n) % 6], 1); }
  // Ayam selalu di punggung atau kepalanya.
  H.pose(f(-0.5), { brow: -1.2, lid: 0.5, beak: 0.4, comb: 1, W: 1, tail: 1, N: [0, 0, 0], hr: 0, hp: 0, hy: 0 }, 1, 'cut').gaze(f(-0.5), null); H.carry(f(-0.5), f(111.9), (t) => { const p = J.part('crown', t), a = (t - f(0)) * 0.21; return { p: p.add(v(0.16 * Math.sin(a), 0.16 + 0.07 * Math.sin(a * 2.3), -0.05 + 0.1 * Math.cos(a))), yaw: 180 + 60 * Math.sin(a * 0.7) }; }).flap(f(0), f(112), 9, 0.7, 1.0);
  for (let n = 4; n < 110; n += 4.2) { H.pose(f(n), { N: [0.02 * Math.sin(n), -0.17, 0.07], hp: -66 }, 1.2, 'slam').pose(f(n + 1.6), { N: [0, 0.02, 0], hp: 0 }, 1.8, 'pop'); cue(f(n), 'tok', 0.6); }
  // Benny duduk di pojok, makan pai dengan tenang. Sebutir jagung ditawarkan ke ayam yang lewat.
  B.pose(f(-0.5), { ...flat, ...free, x: -0.72, z: 0.34, y: F, yaw: 16, hip: 0.2, bend: 6, LF: [0.18, -0.4, 0.86], RF: [0.12, -0.34, 0.9], L: [0.1, -0.45, 0.62], R: [-0.1, -0.12, 0.52] }, 1, 'cut').look(f(-0.5), 'kunyah.1', 1, {}, 'cut').gaze(f(-0.5), [-0.6, 3.4, 4], 0, 0.1);
  for (let n = 2; n < 108; n += 13) { B.pose(f(n), { R: [-0.1, -0.42, 0.62] }, 3).pose(f(n + 4), { R: [-0.18, 0.16, 0.4], hp: -6 }, 3).look(f(n + 5), 'ngiler.2', 1.4, { lick: 0 }).look(f(n + 7), 'kunyah.2', 1.4).look(f(n + 10), 'kunyah.1', 1.4).pose(f(n + 8), { hp: 4 }, 3); }
  B.gaze(f(56), head(J), 0.5, 3).look(f(58), 'polos.2', 2).look(f(63), 'senang.5', 2).gaze(f(70), [-0.6, 3.4, 4], 0, 3).look(f(71), 'lega.2', 2);
  // Walt tidur nyenyak, senyum.
  W.look(f(20), 'senang.5', 3, { eyeOpen: 0.02, lidL: 0, lidR: 0 });
});
prop(() => pie(), (t) => (t >= fight - 0.5 && t < fight + 112 ? { p: B.part('L', t).add(v(0, 0.02, 0.03)), s: 0.85 } : null));

/* ═════════ Ting ═════════ */
export const iris = { from: 0, hold: 0, shut: 0, black: 0 };
show.shot('ting', 100, { cam: [{ f: 0, eye: [2.15, 2.3, 3.85], at: [1.6, 2.06, 0], mm: 42, via: 'out' }, { f: 36, eye: [2.12, 2.26, 3.5], at: [1.64, 2.04, 0], mm: 42, via: 'soft' }, { f: 56, eye: [1.6, 1.9, 2.4], at: [2.0, 1.76, 0.1], mm: 46, via: 'soft' }, { f: 100, eye: [1.72, 1.78, 1.75], at: [2.04, 1.6, 0.12], mm: 48 }], fstop: 4 }, (f) => {
  swing.kick(f(-3), 30, 1.5, 26); cue(f(8), 'ting', 1); show.mark('kunci berkilau 3', f(8)); show.mark('kunci berkilau 4', f(60));
  // Sebuah tangan menyelinap dari jeruji. Kurang sejengkal. Lagi.
  J.pose(f(-0.5), { ...flat, ...free, x: 1.0, z: -0.02, y: F, yaw: 84, hip: 0.9, bend: 12, lean: 10, hy: -26, R: [0.05, -0.4, 0.5], L: [0.3, -0.6, 0.3], hsq: 0 }, 1, 'cut').look(f(-0.5), 'sakit.3', 1, {}, 'cut').gaze(f(-0.5), () => keyHang(f(0)).at, 0, 0.1); H.pose(f(-0.5), { x: 60 }, 1, 'cut');
  J.look(f(10), 'licik.4', 2).pose(f(12), { R: [0.02, -0.5, 1.12] }, 6).look(f(16), 'ngeden.3', 2).pose(f(21), { R: [0.02, -0.5, 1.34], lean: 15 }, 4).tremble(f(22), f(36), 0.8).look(f(24), 'ngeden.2', 2); B.pose(f(-0.5), { x: -0.9, z: -0.4, yaw: 60 }, 1, 'cut'); for (let n = 20; n < 34; n += 2) cue(f(n), 'genderang', 0.2 + (n - 20) * 0.03);
  // Bayangan ayam di belakangnya. Ditarik lagi ke dalam.
  H.pose(f(28), { x: 0.56, y: F + 0.9, z: -0.3, yaw: 84, air: 1, up: 1, brow: -1.2, lid: 0.6, N: [0, 0, 0], W: 0.2 }, 0.1, 'cut').pose(f(28.5), { y: F + 1.0 }, 5, 'snap').flap(f(28), f(44), 9, 0.72, 1.0).layer('y', f(33), f(43), (t) => 0.045 * Math.sin(t * 1.25)); cue(f(30), 'petok kecil', 0.8); J.look(f(33), 'kaku.1', 1.5).look(f(38), 'takut.2', 1.2).pose(f(40), { x: -0.2, R: [0.3, 0.3, 0.9], lean: -20, bend: -10 }, 4.5, 'snap').look(f(40), 'teriak.1', 1.2); H.pose(f(40), { x: -0.6 }, 3, 'slam'); cue(f(38), 'petok galak', 1); cue(f(40), 'wus', 0.9); bursts.add('feather', f(41), world(v(1.35, 2.1, 0.1), f(41)), { n: 8, size: 0.05, speed: 0.9 }); swing.kick(f(41), 22, 1.6, 22);
  for (const n of [46, 51.5, 57]) { rock(f(n), 0.5, 0.3); cue(f(n), 'buk', 0.5); }
  cue(f(60), 'ting', 1); iris.from = f(48); iris.hold = f(62); iris.shut = f(74); iris.black = f(82); W.look(f(4), 'tidur.2', 4).look(f(30), 'tidur.1', 4); cue(f(82), 'tamat', 1);
});
