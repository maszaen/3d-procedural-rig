/**
 * Lolos · 2. Teriakan. Istrinya datang sendirian ke ujung barat jembatan dan ditahan dua penjaga. Koinnya naik tepat waktu semua orang
 * melihat ke sana. Kalimatnya dibekap sesudah kata pertama, dan Jack cuma mengerti satu hal dari itu.
 */
import { single } from 'rigmo/sim/acting/framing';
import { muffle } from 'rigmo/sim/acting/flee';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { bonds, fist } from './a_koin';
import { captain, coin, cue, inSet, jack, rank, recruit, say, sergeant, show, v, west1, west2, WEST, wife } from './panggung';

/** Tempat para penjaga mencengkeram lengannya. */
export const armOf = (side: 'L' | 'R') => (t: number) => inSet(wife.part(side === 'L' ? 'Lwrist' : 'Rwrist', t)).lerp(inSet(wife.part('chest', t, [side === 'L' ? 0.17 : -0.17, -0.08, 0])), 0.62);
export const far = v(WEST.x, 1.35, WEST.z);
/** Panjang tiap gambar di bagian ini, dan saat gigitannya di gambar berikutnya. */
const JAUH = 74, DENGAR = 62, ISTRI = 78, WAH = 134, TING = 30, NAMA = 64;
export const BITE = 20;
/** Kedua penjaga memegangnya sampai di sini, dihitung dari awal bagian ini. Tangan kanan penjaga pertama pindah ke mulutnya lebih dulu. */
const HELD = JAUH + DENGAR + ISTRI + WAH + TING + NAMA + BITE + 6, SHUT = HELD - 6 - BITE - NAMA + 17;
/** Istrinya meronta di antara dua orang yang memegangnya, dari frame `a` sampai `b`. */
export function struggle(a: number, b: number, hard = 1) {
  for (let t = a, i = 0; t < b - 6; t += 9 + (i % 3) * 3, i++) wife.pose(t, { twist: (i % 2 ? 13 : -15) * hard, side: (i % 2 ? -5 : 6) * hard, lean: 6 + 3 * (i % 2), ox: (i % 2 ? 0.04 : -0.05) * hard, hy: (i % 2 ? -8 : 9) }, 8, 'soft');
}

/* ───────── Semua kepala menengok ke barat ───────── */
export const HUSH = show.length + 12;
show.shot('jauh', JAUH, { fstop: 9, cam: [{ f: 0, eye: [4.7, 1.96, -2.95], at: [-6, 1.42, -2.0], mm: 29, via: 'line' }, { f: JAUH, eye: [4.35, 1.95, -2.92], mm: 30 }] }, (f) => {
  jack.gaze(f(-0.5), head(captain), 0.5, 0.1).look(f(-0.5), 'kesal.1', 1, {}, 'cut').pose(f(-0.5), { ...flat, twist: 0, side: 0, bend: 0, hp: 0 }, 1, 'cut');
  // Dia sudah di sana: dua orang memegang lengannya, badannya condong ke arah jembatan.
  wife.pose(f(-20), { ...flat, x: WEST.x, z: WEST.z, yaw: 88, lean: 7, L: [0.5, -0.62, -0.1], R: [0.5, -0.62, -0.1] }, 1, 'cut').look(f(-20), 'takut.2', 1, { tear: 0.8 }, 'cut').gaze(f(-20), head(jack), 0.6, 0.1); breathe(wife, f(-20), f(420), { rate: 36, deep: 1 });
  west1.pin('R', f(-20), f(SHUT - 2), armOf('L'), { in: 0, out: 3 }).hand(f(-20), 'R', 'genggam', 1, {}, 'cut').gaze(f(-20), head(wife), 0.7, 0.1).look(f(-20), 'kesal.1', 1, {}, 'cut').pose(f(-20), { ...flat, lean: -3 }, 1, 'cut');
  west2.pin('L', f(-20), f(HELD + 6), armOf('R'), { in: 0, out: 5 }).hand(f(-20), 'L', 'genggam', 1, {}, 'cut').gaze(f(-20), head(wife), 0.7, 0.1).look(f(-20), 'marah.1', 1, {}, 'cut').pose(f(-20), { ...flat, lean: -4 }, 1, 'cut');
  struggle(f(0), f(230));
  say(f(9), 'i_jack', { gain: 0.5, nod: 0.2 }); cue(f(12), 'tambur berhenti', 0.8);
  // Satu per satu, menurut dekatnya: barisan, sersan, prajurit muda, lalu kapten paling akhir, karena dia tidak suka diganggu.
  const west = () => far;
  rank.forEach((h, i) => { const t = f([14, 17, 22, 25][i]); h.gaze(t, west, 0.95, 7).look(t + 2, i % 2 ? 'sadar.3' : 'bingung.3', 6).pose(t + 2, { twist: 16, side: 0 }, 14, 'soft'); });
  sergeant.gaze(f(18), west, 0.95, 8).look(f(20), 'sadar.3', 7).pose(f(20), { twist: 22, bend: 0, hp: 0 }, 14, 'soft');
  recruit.gaze(f(26), west, 0.95, 8).look(f(28), 'takut.3', 7).pose(f(28), { twist: 24, hp: 0, bend: 0 }, 14, 'soft');
  captain.gaze(f(34), west, 0.95, 11).look(f(36), 'kesal.3', 8).pose(f(35), { twist: 26, R: [0.12, -0.2, 0.62] }, 18, 'soft');
  cue(f(20), 'kain', 0.5);
});

/* ───────── Jack mendengarnya paling akhir ───────── */
show.shot('dengar', DENGAR, { fstop: 3, cam: [{ ...single(jack, show.now.f, 0, { size: 'close', from: 24, mm: 72, x: 0.18 }), via: 'line' }, { ...single(jack, show.now.f, 0, { f: DENGAR, size: 'close', from: 24, mm: 72, x: 0.18, tight: 1.08 }) }] }, (f) => {
  jack.gaze(f(3), () => far, 0.95, 7).look(f(5), 'sadar.1', 5).pose(f(5), { twist: 24, bend: -2 }, 12, 'soft').look(f(20), 'takut.2', 9, { tear: 0.3 }).pose(f(24), { lean: 2, hp: 3 }, 16, 'soft').look(f(42), 'sedih.2', 9);
  bonds.strain.to(f(8), 0.7, 6, 'soft'); bonds.strain.to(f(34), 0, 10, 'soft'); jack.hand(f(6), 'A', 'kepal', 6, {}); cue(f(6), 'tarik napas', 0.9);
});

/* ───────── Kecil sekali di ujung sana ───────── */
show.shot('istri', ISTRI, { fstop: 6, shake: 0.03, cam: [{ f: 0, eye: [-3.2, 1.92, -1.5], at: [WEST.x, 0.75, WEST.z - 0.22], mm: 344, via: 'line' }, { f: ISTRI, mm: 366 }] }, (f) => {
  wife.look(f(4), 'takut.4', 6, { tear: 0.9 }).look(f(30), 'sakit.2', 7, { tear: 0.8 }).look(f(56), 'takut.2', 7, { tear: 0.8 });
  // Setiap kali ia menarik ke depan, yang memegangnya membalas dengan berat badannya sendiri.
  west2.look(f(20), 'marah.2', 5); west1.look(f(36), 'marah.1', 6);
  for (const [h, n, base, pull] of [[west2, 16, -4, 1], [west1, 32, -3, 5], [west2, 50, -4, 1]] as const) h.pose(f(n), { lean: base - pull, bend: 5 }, 7, 'soft').pose(f(n + 9), { lean: base, bend: 0 }, 12, 'soft');
});

/* ───────── Wah, istrinya datang ───────── */
show.shot('biar dia lihat', WAH, { fstop: 3, cam: [{ f: 0, eye: [-0.42, 1.52, 0.72], at: (t) => captain.headAt(t, -0.04), mm: 58, via: 'line' }, { f: WAH, eye: [-0.34, 1.53, 0.56], mm: 60 }] }, (f) => {
  // Masih melihat ke barat. Senangnya datang pelan, dari satu sudut mulutnya.
  captain.gaze(f(-0.5), () => far, 0.95, 0.1).pose(f(-0.5), { ...flat, x: 0.98, z: -0.74, yaw: -17, hip: 0.962, twist: 26, R: [0.12, -0.2, 0.62], re: 12, L: [0.2, -0.93, 0.1] }, 1, 'cut').look(f(-0.5), 'kesal.3', 1, {}, 'cut');
  say(f(6), 'k_bagus', { nod: 0.3 }); captain.look(f(5), 'sadar.3', 6).look(f(30), 'licik.1', 12);
  // "Bagus." Baru di sini mukanya kembali ke Jack.
  captain.gaze(f(62), head(jack), 0.62, 13).pose(f(62), { twist: 2, hp: 5 }, 18, 'soft').look(f(66), 'licik.2', 10).look(f(116), 'licik.4', 8);
  captain.hand(f(-0.5), 'R', 'jentik', 1, { roll: -58, flex: -4, dev: 10 }, 'cut');
});

/* ───────── Ting ───────── */
const SNAP = 17;
export const flickAt = show.length + SNAP;
show.shot('ting', TING, { fstop: 2.8, cam: [{ f: 0, eye: [0.22, 1.85, 0.3], at: (t) => fist(Math.min(t, flickAt - 4)).add(v(0.02, 0.06, 0)), mm: 78, via: 'line', focus: fist }, { f: TING, eye: [0.23, 1.85, 0.28], mm: 80 }] }, (f) => {
  captain.pose(f(8), { R: [0.06, -0.17, 0.62], bend: 2 }, 7, 'soft').pose(f(SNAP - 2), { R: [0.06, -0.02, 0.67], bend: 0 }, 4, 'snap').hand(f(SNAP), 'R', 'terjentik', 1.6, { roll: -58, flex: -10, dev: 14 }, 'snap');
  cue(f(SNAP), 'koin dijentik', 1);
});
/** Setinggi apa koinnya dijentik, meter: lebih dari dua detik di udara. */
export const HIGH = 6.6;
export const coinUp = coin.flick(captain, 'R', flickAt, flickAt + 30, HIGH, [-0.05, 0.1]);

/* ───────── "Bunga..." Dari sini sampai menit terakhir film, koinnya masih di udara ───────── */
export const nameAt = show.length + 6;
show.shot('nama', NAMA, { fstop: 2.4, cam: [{ ...single(jack, show.now.f, 0, { size: 'face', from: 20, mm: 85, x: 0.14, y: 0.02 }), via: 'line' }, { ...single(jack, show.now.f, 0, { f: NAMA, size: 'face', from: 20, mm: 85, x: 0.14, y: 0.02, tight: 1.1 }) }] }, (f) => {
  jack.pose(f(-0.5), { ...flat, twist: 0 }, 1, 'cut').gaze(f(-0.5), [0.6, 3.4, -0.4], 0.8, 0.1).gaze(f(1), [0.55, 7.4, -0.3], 0.8, 11).look(f(-0.5), 'sadar.3', 1, {}, 'cut');
  say(f(6), 'i_bunga', { gain: 0.62, nod: 0.3 });
  // Namanya sampai. Matanya jatuh dari koin itu ke barat.
  jack.gaze(f(19), () => far, 0.95, 5).look(f(20), 'takut.2', 4, { sweat: 0.4 }).pose(f(20), { twist: 22 }, 9, 'soft');
  // Yang terburuk. Cuma itu yang mungkin.
  jack.look(f(38), 'sedih.2', 7, { tear: 0.7 }).look(f(52), 'marah.1', 8, { tear: 0.6 }).pose(f(50), { hp: -4, bend: 4 }, 9, 'soft'); bonds.strain.to(f(50), 1, 6, 'soft');
  cue(f(20), 'tarik napas', 1);
  // Telapak penjaga itu menutup mulutnya di tengah kalimat.
  muffle(west1, wife, 'R', f(17), f(NAMA + BITE + 1));
  wife.look(f(4), 'takut.2', 5, { tear: 0.9 });
});

