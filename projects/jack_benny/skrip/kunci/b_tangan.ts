/** Kunci · babak 2: coba pakai tangan. Kurang sejengkal, disundul Benny, ketemu ayam, ditarik lepas. */
import { Channel } from 'rigmo/sim/acting/curve';
import { F, KEY, beat, benny as B, bursts, cue, front, hen as H, jack as J, on, rock, say, secs, show, swing, v, walt as W, word, world } from './panggung';
import { head, keyPoint } from './a_buka';

/** Badan netral: tegak, kaki menapak. Dipakai membuka tiap adegan supaya tidak ada sisa pose sebelumnya. */
const flat = { lean: 0, bend: 0, side: 0, twist: 0, hy: 0, hp: 0, hr: 0, ox: 0, oz: 0, sq: 0, hsq: 0, roll: 0, tip: 0, stag: 0, spin: 0, tumble: 0, turn: 0, neck: 0, lw: 0, rw: 0, air: 0 };
export { flat };

/* ═════════ Raih ═════════ */
/** Tangan Jack terhadap kuncinya: berapa jauh lagi (m), dan melesetnya ke samping. */
const gap = new Channel(-0.6), miss = new Channel(0), lift = new Channel(0);
const EASY = beat(secs('j_gampang')) + 6;
show.shot('raih', 94, {
  join: true, fstop: 8, jolts: [[11, 0.25]], wait: [[0.5, (EASY * 1.4) / 24], [14, 0.75], [20, 0.85], [25, 1.25], [31, 0.45], [89, 0.75]],
  // Berputar ke samping kereta selagi Jack mundur, mendekat ke ujung jarinya, lalu menjauh saat kuncinya lolos.
  cam: [{ f: 0 }, { f: 0.5, add: 15, eye: [0.55, 2.28, 3.3], at: [0.62, 2.1, 0], mm: 37 }, { f: 2, eye: [2.35, 2.2, 4.1], at: [1.2, 1.94, 0], mm: 43, via: 'line' }, { f: 13, eye: [2.35, 2.18, 4.0], at: [1.32, 1.92, 0], mm: 45 }, { f: 23, eye: [2.3, 2.0, 3.3], at: [1.9, 1.66, 0.08], mm: 74, via: 'line' }, { f: 29.5, eye: [2.3, 1.98, 3.2], at: [1.98, 1.6, 0.08], mm: 82 }, { f: 37, eye: [2.35, 2.16, 3.9], at: [1.48, 1.95, 0], mm: 47, via: 'line' }, { f: 60, eye: [2.42, 2.18, 3.95], at: [1.4, 1.96, 0], mm: 47 }, { f: 72, eye: [2.7, 2.24, 4.35], at: [0.72, 1.97, 0], mm: 43, via: 'line' }, { f: 94, eye: [2.6, 2.24, 4.45], at: [0.62, 1.97, 0], mm: 43 }],
}, (f) => {
  // Jack mundur, pamer lengan. Gampang. Benny memberi tempat dan mengangguk-angguk.
  J.pose(f(0), { ...flat, x: 0.78, z: -0.02, yaw: 66, hip: 0.96, stag: 0.05, hsq: 0.02 }, 12, 'soft').look(f(0) + 2, 'licik.1', 2).gaze(f(0) + 2, head(B), 0.35, 3).pose(f(0) + 5, { L: [0.42, 0.42, 0.2], R: [0.16, -0.94, 0.1] }, 4, 'pop').kick(f(0) + 12, 'ly', 0.08, 5, 5);
  say(f(0) + 3, 'j_gampang'); J.gaze(f(0) + EASY - 9, keyPoint, 0.2, 3).look(f(0) + EASY - 9, 'licik.4', 2).pose(f(0) + EASY - 9, { L: [0.16, -0.94, 0.1], hsq: 0 }, 5);
  B.pose(f(0), { ...flat, x: -0.05, z: 0.12, yaw: 60, bend: 2, hip: 0.95, L: [0.1, -0.35, 0.62], R: [0.1, -0.35, 0.62] }, 17, 'soft').look(f(0) + 4, 'polos.2', 2).gaze(f(0) + 3, head(J), 0.2, 3).look(f(0) + 18, 'senang.5', 2).gaze(f(0) + EASY - 6, keyPoint, 0.3, 3); for (const n of [18, 25]) B.pose(f(0) + n, { hp: -12 }, 2.5).pose(f(0) + n + 3, { hp: 4 }, 3);
  // Ancang-ancang, sorong. Badannya menghantam jeruji, tangannya kurang sejengkal.
  J.pose(f(2), { R: [0.55, 0.2, -0.6], bend: -10, twist: -34, lean: -6, hip: 0.88 }, 4).look(f(3), 'licik.1', 2);
  J.pose(f(8), { x: 1.02, R: [0.02, -0.18, 1.02], L: [0.35, -0.3, 0.6], bend: 8, twist: 26, lean: 11, hip: 0.93, hr: -12, hy: -12, stag: -0.16 }, 3, 'slam').look(f(10), 'ngeden.1', 1.5);
  J.pin('L', f(10), f(64), () => front(-0.27, 1.05), { in: 2 });
  say(f(12), 'j_dikit', { nod: 0.3 });
  rock(f(11), 0.4); cue(f(8), 'wus', 0.8); cue(f(11), 'jeruji', 0.7);
  J.pose(f(11), { hsq: -0.12, sq: -0.05 }, 1.5, 'pop').pose(f(15), { hsq: 0, sq: 0 }, 4).tremble(f(12), f(27), 0.7);
  B.pose(f(11), { hip: 0.9, hsq: 0.05, bend: 8, A: [0.15, -0.1, 0.45] }, 3).look(f(11), 'kagum.1', 2).pose(f(16), { x: 0.14 }, 8, 'soft');
  // Jinjit, satu kaki terangkat, lengannya memanjang. Tinggal sejengkal, tinggal sejari.
  gap.to(f(8), -0.36, 3, 'slam'); gap.buzz(f(12), f(28), 0.012, 9); lift.buzz(f(12), f(28), 0.012, 11, 3); gap.to(f(18), -0.22, 4, 'snap'); gap.to(f(23), -0.09, 3, 'snap'); gap.to(f(26), -0.17, 1.6, 'soft'); gap.to(f(27.6), 0.01, 1.5, 'slam');
  J.pin('R', f(9), f(62), (t) => v(KEY[0] - 0.05 + gap.at(t), KEY[1] - 0.13 + lift.at(t), KEY[2] + miss.at(t)), { in: 2, out: 3, stretch: 1.85 });
  J.pose(f(18), { LF: [0.06, -0.62, -0.62], lean: 16, tip: 26, R: [0, -0.24, 1.14] }, 4).look(f(18), 'ngeden.3', 2);
  J.pose(f(24), { R: [0, -0.3, 1.34], lean: 18 }, 3.5).look(f(24), 'ngeden.2', 2);
  // Kesentuh! Kuncinya malah mengayun menjauh.
  const touch = f(29);
  show.mark('sentuh', touch);
  J.pose(f(27), { R: [0, -0.36, 1.56], tip: 34 }, 2, 'slam');
  swing.kick(touch, -46, 1.55, 40); cue(touch, 'ting', 1); say(touch + 1, 'j_kena');
  J.look(f(30), 'sadar.1', 1.5).pose(f(30), { hsq: 0.1, hip: 0.97 }, 2, 'pop');
  B.look(f(30), 'senang.3', 1.5).pose(f(30), { hip: 0.99, hsq: 0.1, A: [0.4, 0.75, 0.3] }, 2, 'pop').hop(f(30), 6, 0.08).pose(f(38), { A: [0.15, -0.05, 0.42], hsq: 0 }, 4);
  H.pose(f(30), { lid: 0.62, N: [0, 0.02, 0], hr: 12 }, 2.5).pose(f(40), { lid: 1, N: [0, -0.05, -0.02], hr: 0 }, 4);
  // Kuncinya bolak-balik, tangannya selalu terlambat.
  say(f(39) - beat(word('j_ehsini', 0)), 'j_ehsini', { nod: 0.4 });
  gap.to(f(31), -0.04, 2, 'pop'); miss.to(f(33), 0.16, 2.2, 'slam'); lift.to(f(33), 0.05, 2.2, 'snap'); miss.to(f(38), -0.16, 2.4, 'slam'); cue(f(34), 'wus', 0.6);
  [45, 54].forEach((n, i) => { const s = i ? -1 : 1; gap.to(f(n), -0.42, 2.5, 'snap'); miss.to(f(n), 0, 2.5, 'snap'); gap.to(f(n + 3), 0.02, 2, 'slam'); miss.to(f(n + 3), 0.15 * s, 2, 'slam'); gap.to(f(n + 5), -0.12, 2, 'pop'); });
  [36, 45, 54].forEach((n, i) => {
    const s = i % 2 ? 1 : -1;
    J.pose(f(n), { R: [0.02, -0.12, 1.12], bend: 4 }, 2.5).pose(f(n + 3), { R: [0.2 * s, -0.34, 1.46], bend: 10, side: -8 * s, hy: -12 + 10 * s }, 2, 'slam').pose(f(n + 5), { R: [0.2 * s, -0.5, 1.34] }, 2, 'pop');
    J.look(f(n), i === 1 ? 'ngeden.3' : 'ngeden.2', 1.5).look(f(n + 5.5), ['kesal.1', 'marah.1', 'marah.2'][i], 1.5).kick(f(n + 5), 'hp', -6, 5, 4);
    cue(f(n + 3), 'wus', 0.6);
    B.pose(f(n + 2), { hy: 14 * s, hr: 10 * s, hp: 6 }, 3).pose(f(n + 5), { hp: -10, hip: 0.9 }, 3).look(f(n + 1), 'kagum.1', 1.5).look(f(n + 5), i === 2 ? 'sedih.1' : 'sakit.5', 1.5);
  });
  // Marah: mengguncang jeruji.
  say(f(64.5), 'j_argh', { nod: 0 });
  J.plant(f(63), 2).pose(f(63), { x: 0.92, tip: 0, lean: 4, bend: 2, side: 0, twist: 0, stag: 0, R: [0.1, 0.05, 0.62], hip: 0.9, hr: 0, hy: -14 }, 3).look(f(63), 'marah.3', 1.5);
  J.pin('R', f(66), f(82), () => front(0.27, 1.2), { in: 2 }).pin('L', f(66), f(82), () => front(-0.27, 1.2), { in: 2 });
  [67, 70.5, 74, 77.5].forEach((n, i) => { J.pose(f(n), { oz: i % 2 ? 0.1 : -0.12, bend: i % 2 ? 16 : -12, hp: i % 2 ? -16 : 16 }, 2); rock(f(n + 1.5), i % 2 ? 0.5 : -0.5); cue(f(n + 1.5), 'jeruji', 0.8); });
  J.look(f(70), 'marah.2', 1.5).look(f(74), 'teriak.1', 1.5).look(f(80), 'kesal.2', 2).pose(f(80), { oz: 0, bend: 12, hp: -20, hip: 0.86 }, 4);
  B.look(f(66), 'takut.2', 1.5).pose(f(66), { hip: 0.86, A: [0.25, 0.3, 0.32], bend: -6 }, 3).kick(f(69), 'hr', 10, 6, 10);
  // Benny dapat ide: menggaruk dagu, lalu telunjuk naik.
  B.look(f(75), 'selidik.2', 2).pose(f(75), { R: [-0.12, 0.12, 0.42], L: [0.1, -0.5, 0.4], hr: 12, hp: 8, bend: 2, hip: 0.95, hy: 0 }, 3.5).gaze(f(75), [0.2, 4, 1], 0.2, 2);
  say(f(85), 'b_dorong'); B.look(f(84), 'senang.2', 1.5).pose(f(84), { R: [0.3, 1.0, 0.2], hsq: 0.12, hip: 1, hp: 6 }, 2, 'pop').hop(f(84), 6, 0.15).gaze(f(83), head(J), 0.3, 2); cue(f(84), 'ide', 1);
  J.look(f(88), 'selidik.1', 2).pose(f(88), { hy: 60, twist: 34, hp: 0 }, 3).gaze(f(87), head(B), 0, 2).rest(f(86), 4);
});

/* ═════════ Sundul ═════════ */
const PROUD = beat(secs('b_berhasil')), ONLY = beat(secs('j_kepala'));
show.shot('sundul', 58, {
  join: true, fstop: 8, jolts: [[26, 0.8]], wait: [[14.5, 0.95], [20.5, 0.75], [26.8, 0.22], [44, (PROUD * 1.4) / 24 - 0.2], [55, (ONLY * 1.4) / 24 - 0.1]],
  // Mundur bersama Benny, lalu disapu ikut sundulannya sampai ke kepala Jack yang meletus keluar.
  cam: [{ f: 0 }, { f: 13, eye: [2.3, 2.2, 4.7], at: [0.02, 1.94, 0], mm: 40, via: 'line' }, { f: 22, eye: [2.2, 2.18, 4.65], at: [-0.02, 1.94, 0], mm: 41 }, { f: 27.5, eye: [2.6, 2.2, 4.2], at: [1.12, 2.0, 0], mm: 45, via: 'out' }, { f: 35, eye: [2.75, 2.2, 3.7], at: [1.42, 2.06, -0.05], mm: 55 }, { f: 42, eye: [2.6, 2.2, 4.2], at: [0.85, 1.95, 0], mm: 45, via: 'line' }, { f: 47, eye: [2.6, 2.2, 4.15], at: [0.88, 1.95, 0], mm: 45 }, { f: 54, eye: [2.6, 2.24, 3.2], at: [1.6, 2.12, -0.12], mm: 60, via: 'line' }, { f: 58, eye: [2.55, 2.24, 3.0], mm: 62 }],
}, (f) => {
  // Benny memeragakan: "aku dorong". Jack menggeleng. Benny sudah pergi.
  B.pose(f(0), { A: [0.05, -0.1, 0.85], yaw: 70, lean: 6 }, 2.5).pose(f(3), { A: [0.1, -0.2, 0.4], lean: -4 }, 2).pose(f(6), { A: [0.05, -0.1, 0.9], lean: 7 }, 2).look(f(1), 'licik.3', 2);
  say(f(2), 'j_nggak', { nod: 0.4 }); say(f(20) + 5, 'b_hiya', { nod: 0 });
  // Selagi Jack memohon, tangannya sibuk menolak dan kepalanya menggeleng terus.
  for (const n of [2, 6, 10, 14]) J.pose(f(14) + 2 + n, { hy: n % 4 ? 24 : -24, L: [n % 4 ? -0.15 : 0.4, 0.08, 0.7], R: [n % 4 ? 0.4 : -0.15, 0.08, 0.7] }, 3);
  J.look(f(14) + 5, 'takut.4', 1.5).look(f(14) + 12, 'kaku.1', 1.5); B.kick(f(14) + 6, 'hp', 6, 3, 6).kick(f(14) + 12, 'hip', -0.04, 3, 6).look(f(14) + 9, 'ngeden.2', 2);
  J.look(f(3), 'takut.1', 1.5).pose(f(3), { yaw: -20, A: [0.3, 0.1, 0.7], hip: 0.93, hy: 10, twist: 0 }, 3);
  [5, 8, 11, 14].forEach((n, i) => J.pose(f(n), { hy: i % 2 ? 26 : -26, L: [i % 2 ? -0.2 : 0.4, 0.05, 0.72], R: [i % 2 ? 0.4 : -0.2, 0.05, 0.72] }, 2.4));
  B.pose(f(9), { x: -1.02, z: 0.02, yaw: 84, lean: -12, A: [0.4, -0.4, -0.5] }, 5).pose(f(13), { lean: 0, bend: 44, hip: 0.82, hp: 34, A: [0.32, -0.5, -0.55], stag: -0.1 }, 3).look(f(13), 'marah.1', 1.5).gaze(f(12), head(J, -0.4), 0, 2);
  // Seperti banteng: kaki mengais dua kali.
  for (const n of [15, 19]) { B.pose(f(n), { RF: [0.04, -0.82, 0.32] }, 1.6).pose(f(n + 1.8), { RF: [0.04, -0.86, -0.42] }, 1.6, 'slam'); bursts.add('puff', f(n + 2), world([-1.1, F + 0.04, 0.1], f(n)), { n: 4, size: 0.05, speed: 0.5, dir: [-0.8, 0, 0] }); cue(f(n + 1), 'gesek', 0.8); }
  B.plant(f(22), 1.5);
  J.look(f(16), 'takut.2', 1.5).pose(f(17), { yaw: 60, x: 1.0, hip: 0.88, bend: -8, A: [0.5, 0.35, 0.2], hy: 60 }, 2.5).gaze(f(15), head(B), 0, 2);
  // Lari, BUK. Gepeng dulu, tahan, baru kepala Jack meletus keluar jeruji.
  const hit = f(26);
  B.pose(f(22), { x: 0.66, lean: 20, bend: 40 }, 4, 'slam'); cue(f(22), 'wus', 1);
  J.pose(f(24), { yaw: 88, hy: 0, A: [0.4, 0.5, 0.3] }, 2);
  J.pose(hit, { x: 1.1, sq: -0.2, hsq: -0.22, lean: 14, bend: 2, hip: 0.86, hy: -20, A: [0.75, 0.2, 0.2] }, 1, 'slam').look(hit, 'sakit.5', 1);
  B.pose(hit, { sq: -0.14, hsq: -0.16 }, 1, 'slam').look(hit, 'ngeden.1', 1);
  rock(hit, 1.3); cue(hit, 'buk', 1); bursts.add('star', hit, world([0.95, F + 1.3, 0.2], hit), { n: 5, size: 0.05, speed: 1.5 });
  const pop = f(30);
  J.pose(pop, { x: 1.03, z: -0.13, sq: 0.1, hsq: 0.2, lean: 15, bend: 27, neck: 0.1, hy: -34, hp: 4, A: [0.5, -0.5, -0.3], hip: 0.92 }, 1.6, 'pop').look(pop, 'sadar.2', 1).pose(f(35), { sq: 0, hsq: 0, neck: 0.03 }, 4); cue(pop, 'pop', 1);
  B.pose(pop, { sq: 0.06, hsq: 0.05, x: 0.2, lean: -18, bend: -10, A: [0.7, 0.45, 0.3] }, 4).hop(f(31), 8, 0.28).pose(f(37), { hip: 0.2, lean: -10, bend: 14, oz: -0.1, LF: [0.18, -0.19, 0.95], RF: [0.18, -0.19, 0.95], A: [0.42, -0.72, -0.25], hp: 4, hy: -10, x: 0.16 }, 2.5).look(f(32), 'sadar.1', 1.5).look(f(40), 'bingung.1', 2);
  rock(f(39), -0.35); cue(f(39), 'duduk', 0.8);
  // Kepalanya nyangkut. Dorong, tidak bisa.
  J.pin('L', f(38), f(139.9), () => front(-0.267, 1.0), { in: 3, out: 0 }).pin('R', f(38), f(139.9), () => front(0.0, 0.92), { in: 3, out: 0 });
  J.look(f(36), 'sakit.3', 2).look(f(42), 'bingung.2', 2).pose(f(41), { hy: -50 }, 3).pose(f(45), { hy: 0 }, 3);
  [48, 52].forEach((n) => J.pose(f(n), { lean: 4, neck: 0.12, bend: 24 }, 2.4).pose(f(n + 2.4), { lean: 14, neck: 0.03, bend: 28 }, 1.6, 'pop').kick(f(n + 2), 'hp', 8, 6, 3));
  // Berhasil! ... Kepalaku doang.
  say(f(43), 'b_berhasil'); B.look(f(42.5), 'senang.1', 2).pose(f(42.5), { R: [0.2, 0.25, 0.62], hp: 8 }, 3).look(f(43) + 16, 'senang.3', 2).kick(f(43) + 18, 'ry', 0.1, 5, 6).pose(f(43) + 18, { A: [0.4, 0.75, 0.2], hsq: 0.06 }, 3, 'pop').pose(f(48), { A: [0.3, -0.7, 0.2], hsq: 0 }, 6); J.fidget(f(44), f(47), 0.6);
  J.look(f(47), 'ngeden.2', 1.5).look(f(53.5), 'marah.1', 1.5).pose(f(53.5), { hy: -58, hp: 2 }, 3).gaze(f(53.5), () => v(0.2, F + 0.7, 0.4), 0, 2);
  say(f(54.5), 'j_kepala'); J.look(f(54.5) + 6, 'marah.3', 1.5).look(f(57.5), 'kesal.1', 1.5); B.look(f(54.5) + 14, 'bingung.1', 2);
});

/* ═════════ Ketemu ayam ═════════ */
const PECK = [0, 1, 2, 2.6, 3, 4, 5, 5.5, 6].map((n) => { const i = Math.floor(n), w = (k: number) => word('j_aduh', k) - word('j_aduh', 0); return beat(i >= 6 ? w(5) + 0.42 : n % 1 ? (w(i) + (i === 5 ? w(5) + 0.42 : w(i + 1))) / 2 : w(i)); });
show.shot('ketemu ayam', 82, {
  join: true, fstop: 4, jolts: [[44, 0.15]], wait: [[10, 0.35], [17, 1.5], [66, (PECK[PECK.length - 1] * 1.4) / 24 - 1.15], [78, 1.55]],
  cam: [{ f: 5, eye: [2.42, 2.24, 2.35], at: [1.8, 2.13, -0.22], mm: 57, via: 'line' }, { f: 40, eye: [2.36, 2.22, 2.05], at: [1.77, 2.14, -0.22], mm: 58, via: 'soft' }, { f: 50, eye: [2.3, 2.22, 1.9], at: [1.76, 2.14, -0.22], mm: 57, via: 'line' }, { f: 76, eye: [2.3, 2.24, 2.0], at: [1.72, 2.17, -0.2], mm: 58, via: 'out' }, { f: 82, eye: [2.32, 2.26, 1.95], at: [1.72, 2.2, -0.2], mm: 54 }],
}, (f) => {
  J.pose(f(0), { hy: -26, hp: 2, hr: 0, lean: 14, bend: 27, neck: 0.03, x: 1.03 }, 4).look(f(1), 'sadar.3', 1.5).gaze(f(1), () => H.headAt(f(3)), 0, 2);
  // Satu mata ayam terbuka. Lalu lehernya naik pelan-pelan sampai sejajar.
  H.gaze(f(3), head(J, 0.05)).pose(f(3), { lid: 0.62, N: [0, 0.0, 0] }, 2.5).pose(f(8), { N: [0, 0.07, -0.02], up: 0.45, lid: 0.5, brow: -0.3 }, 4, 'soft'); cue(f(4), 'petok kecil', 0.7);
  J.look(f(6), 'sadar.1', 2).pose(f(6), { hsq: 0.06, neck: 0.06 }, 2, 'pop').look(f(12), 'kaku.1', 2).pose(f(12), { hsq: 0, neck: 0.03 }, 3).blink(f(15), 2);
  say(f(14), 'j_halo', { nod: 0.4 }); J.look(f(14) + 16, 'manis.2', 2).look(f(14) + 30, 'kaku.1', 2); H.pose(f(14) + 9, { hr: 12 }, 3).pose(f(14) + 24, { hr: -8 }, 3);
  // Saling meniru: miring kiri, miring kanan.
  H.pose(f(18), { hr: 26, nx: 0.02 }, 2.5).pose(f(25), { hr: -26, nx: -0.02 }, 2.5).pose(f(32), { hr: 0, nx: 0 }, 2.5);
  J.pose(f(20.5), { hr: 20 }, 2.5).look(f(20), 'polos.2', 2).pose(f(27.5), { hr: -20 }, 2.5).look(f(28), 'manis.1', 2).pose(f(34), { hr: 0 }, 2.5).look(f(34), 'manis.2', 2);
  // Ayamnya tidak suka.
  H.pose(f(36), { brow: -1, lid: 0.66, browY: -0.6, comb: 1, up: 0.75, N: [0, 0.09, -0.06], tail: 1 }, 2.5).kick(f(36), 'hsq', 0.1, 6, 4); cue(f(36), 'petok galak', 0.9);
  J.look(f(38), 'kaku.2', 2).pose(f(38), { neck: -0.02, hp: 4 }, 3);
  // TOK. Jeda. TOK. Lalu mesin jahit.
  // Tiap "aduh" satu patukan.
  const first = f(44), tok = PECK.map((n) => first + n); say(first - beat(word('j_aduh', 0)) + 1, 'j_aduh', { nod: 0 });
  tok.forEach((t, i) => {
    H.peck(t, [0, 0.035, 0.075], -8); cue(t, 'tok', 1);
    J.pose(t, { hp: 16, hsq: -0.12, hr: i % 2 ? 9 : -9 }, 1.2, 'slam').pose(t + 1.4, { hp: 2, hsq: 0.03, hr: 0 }, 2.4, 'pop').look(t, ['sakit.5', 'sakit.1', 'sakit.2', 'teriak.1', 'sakit.5', 'sakit.1', 'sakit.2'][i % 7], 1);
    bursts.add('star', t, world([1.72, 2.36, -0.16], t), { n: 3, size: 0.035, speed: 1.1 });
  });
  show.mark('benjol', f(70)); cue(f(70), 'benjol', 1);
  J.pose(f(69), { hp: -2, hsq: 0.06 }, 2, 'pop').look(f(69), 'sakit.3', 1.5).look(f(74), 'sakit.4', 1.5).tremble(f(72), f(77), 0.8).look(f(77.5), 'teriak.1', 1.5).pose(f(77.5), { hsq: 0.1, hp: 8, neck: 0.06 }, 2.5, 'pop').tremble(f(79), f(82), 0.8);
  say(f(77.5), 'j_tarik', { nod: 0 });
  H.pose(f(69), { N: [0, 0.03, -0.02], lid: 0.86, brow: 0, browY: 0.2, up: 0.3, hp: 16, tail: 0, comb: 0 }, 4).kick(f(72), 'sq', 0.06, 5, 6);
});

/* ═════════ Tarik ═════════ */
// Satu, dua, TIGA: tiap hitungan satu tarikan.
const COUNT = [0, 1, 2].map((n) => beat(word('b_tiga', n) - word('b_tiga', 0))), S = (n: number) => (n * 1.4) / 24;
show.shot('tarik', 74, {
  fstop: 8, jolts: [[47, 0.9]], wait: [[14, S(COUNT[1] - 11)], [26, S(COUNT[2] - COUNT[1] - 12)], [42, 0.85], [55.5, 2.35], [62.5, 1.0], [66.5, 0.5]],
  cam: [{ f: 0, eye: [1.7, 2.3, 5.0], at: [0.5, 1.95, 0], mm: 40, via: 'soft' }, { f: 40, eye: [1.35, 2.26, 4.7], at: [0.3, 1.95, 0], mm: 40, via: 'line' }, { f: 42.5, eye: [1.3, 2.26, 4.65], via: 'out' }, { f: 49, eye: [1.0, 2.1, 3.9], at: [-0.55, 1.68, 0], mm: 44, via: 'line' }, { f: 54, eye: [1.05, 2.1, 3.85], at: [-0.58, 1.66, 0], mm: 45 },
    // Berputar ke Walt: bangun tidak? Lalu balik ke dua orang yang membeku.
    { f: 56.5, at: [2.35, 2.0, 0.1], mm: 50, via: 'line' }, { f: 58.5, at: [2.38, 2.0, 0.1], mm: 52 }, { f: 62, eye: [0.8, 1.95, 3.2], at: [-0.66, 1.62, 0.05], mm: 45, via: 'line' }, { f: 74, eye: [0.78, 1.94, 3.1], at: [-0.64, 1.6, 0.05], mm: 46 }],
}, (f) => {
  say(f(4) - beat(word('b_tiga', 0)), 'b_tiga', { nod: 0 }); say(f(27) + 5, 'j_leher', { nod: 0 });
  // Benny memegang dua kaki Jack. Jack melintang seperti tali tambang.
  J.pose(f(-0.5), { ...flat, x: 0.62, z: -0.13, yaw: 90, y: F + 0.62, air: 1, spin: 84, hip: 0.6, neck: 0.06, LF: [0.03, -0.98, 0.0], RF: [0.03, -0.98, 0.0], hy: 0, hp: 78, sqa: 1 }, 1, 'cut').look(f(-0.5), 'sakit.4', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pose(f(-0.5), { ...flat, x: -0.62, z: -0.13, yaw: 88, hip: 0.86, lean: -8, bend: 8, stag: 0.12, stance: 0.12, lw: 0, rw: 0 }, 1, 'cut').look(f(-0.5), 'ngeden.4', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pin('L', f(-0.5), f(44), (t) => J.part('LF', t), { in: 0, out: 1, space: 'world', stretch: 1.5 }).pin('R', f(-0.5), f(44), (t) => J.part('RF', t), { in: 0, out: 1, space: 'world', stretch: 1.5 });
  // Makin kuat makin jongkok: punggungnya berhenti di depan jeruji belakang, mukanya tetap kelihatan.
  ([[4, 0.17, 'ngeden.1', -0.73, -12, 0.77], [15, 0.3, 'ngeden.2', -0.81, -11, 0.7], [27, 0.5, 'ngeden.5', -0.9, -9, 0.62]] as Array<[number, number, string, number, number, number]>).forEach(([t, d, face, back, tilt, low], i) => {
    B.pose(f(t - 2), { lean: 4, hip: 0.8 }, 2).pose(f(t), { x: back, lean: tilt, hip: low, bend: -5, stag: 0.2 }, 3.5).look(f(t), face, 1.5);
    J.pose(f(t), { x: 0.62 - d, neck: 0.06 + d * 0.94, sq: 0.1 + 0.08 * i }, 3.5).look(f(t), ['teriak.1', 'sakit.2', 'ngeden.5'][i], 1.5);
    cue(f(t), 'karet tarik', 0.7 + 0.15 * i);
    if (i < 2) { J.pose(f(t + 6), { x: 0.6, neck: 0.07, sq: 0 }, 2.5, 'flop').look(f(t + 6), 'sakit.3', 1.5); B.pose(f(t + 6), { x: -0.6, lean: 6, hip: 0.84, stag: 0.12 }, 2.5, 'pop').look(f(t + 6), 'kesal.2', 1.5); cue(f(t + 6), 'karet balik', 0.7); }
  });
  J.tremble(f(30), f(43), 1.2); B.tremble(f(30), f(43), 1.1);
  // Lepas! Dua-duanya terbang ke jeruji belakang.
  const pop = f(43), slam = f(47);
  J.pose(pop, { neck: 0, sq: 0.16, hsq: 0.22, x: -0.5 }, 2.2, 'slam').look(pop, 'sadar.2', 1); cue(pop, 'pop', 1);
  B.pose(pop, { x: -0.92, lean: -10, hip: 0.7 }, 3, 'slam').look(pop, 'takut.2', 1);
  J.pose(slam, { ...flat, sqa: 0, air: 0, y: F, x: -0.42, z: 0.16, yaw: 40, spin: 0, hip: 0.22, bend: -4, LF: [0.22, -0.2, 0.94], RF: [0.05, -0.12, 0.98], A: [0.7, 0.3, 0.25], hy: 0, hp: 0, hr: 16 }, 3).look(slam, 'sakit.3', 1.5);
  B.pose(slam, { x: -1.02, yaw: 60, sq: -0.18, hsq: -0.18, hip: 0.28, lean: 0, bend: -6, LF: [0.3, -0.26, 0.88], RF: [0.2, -0.24, 0.92], A: [0.8, 0.35, 0.1], z: 0.12 }, 1.6, 'slam').look(slam, 'sakit.5', 1).pose(f(50), { sq: 0, hsq: 0 }, 3, 'pop').look(f(52), 'sakit.3', 2);
  rock(slam, -1.6); cue(slam, 'gong', 0.9); bursts.add('star', slam, world([-1.2, F + 1.0, 0], slam), { n: 7, size: 0.05, speed: 1.6 }); bursts.add('puff', slam, world([-0.9, F + 0.05, 0.1], slam), { n: 8, size: 0.09, speed: 1 });
  // Walt menggumam. Semua membeku, hanya mata yang berani bergerak: ke Walt, saling lirik, ke Walt lagi.
  J.look(f(52), 'takut.3', 1.5).pose(f(52), { hr: 0, hy: 16, hsq: 0.05 }, 2.5).gaze(f(52), head(W), 0.2, 1.5); B.look(f(53), 'takut.1', 1.5).pose(f(53), { hy: -8, hsq: 0.05 }, 2.5).gaze(f(53), head(W), 0.2, 1.5);
  const hm = f(55.5) + 5; say(hm, 'w_siapa', { nod: 1.2 });
  W.pose(slam + 1, { bend: 6, hp: 0, sq: 0.03 }, 3).pose(hm, { bend: 8, hp: 6, hy: 22, hr: 4 }, 5, 'soft').pose(on(hm, 'w_siapa', 1) - 3, { hy: -72, hp: -4, hr: -5, bend: 4 }, 8, 'soft').pose(on(hm, 'w_siapa', 2) + 14, { hy: 0, hp: -28, bend: -6, hr: 0 }, 9, 'soft');
  J.gaze(f(62.5) + 4, head(B), 0, 1.5).gaze(f(64), head(W), 0, 1.5); B.gaze(f(62.5) + 1, head(J), 0, 1.5).gaze(f(65), head(W), 0, 1.5);
  // Dia bangun? Ssst!
  say(f(61.8), 'b_bangun', { nod: 0.4 }); B.pose(f(61.8), { hr: 10, hsq: 0 }, 4);
  say(f(66), 'j_sst1', { nod: 0 }); J.look(f(66), 'takut.3', 1.5).pose(f(66), { R: [-0.14, 0.2, 0.5], hy: -26 }, 2.5, 'pop'); B.look(f(66.5) + 3, 'malu.1', 1.5);
  J.pose(f(69), { hip: 0.21, bend: 12, hp: -10, hy: 0, A: [0.3, -0.8, 0.1] }, 5).look(f(69), 'lega.1', 2); B.pose(f(70), { hip: 0.26, bend: 12, hp: -8, hr: 0, A: [0.3, -0.8, 0.1] }, 5).look(f(70), 'lega.1', 2); cue(f(69), 'helaan', 0.7);
});
