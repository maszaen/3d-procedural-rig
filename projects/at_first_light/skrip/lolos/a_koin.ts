/**
 * Lolos · 1. Koin. Kenyataan, pelan. Gambar pertamanya sama dengan gambar terakhir Semalam: koin yang sama, di jari yang sama, sekarang
 * di bawah langit pagi. Kapten membuat nyawa orang jadi permainan, dan dia menikmatinya.
 */
import { doing } from 'rigmo/sim/acting/doing';
import { breathe } from 'rigmo/sim/acting/idle';
import { before, flat, head } from 'rigmo/sim/acting/moves';
import { path } from 'rigmo/sim/acting/rail';
import { HangRope, Pendant, WristBonds } from 'rigmo/studio/acting/ropes';
import { gust } from './arus';
import { captain, coin, cue, inSet, jack, JACK_Z, KNOT, medicineBottle, part, PLANK, recruit, say, sergeant, SERGEANT_Z, show, stage, v } from './panggung';

/** Sampai di sini talinya masih seperti di scene 1. Diisi c_kacau.ts. */
export const until = { tip: 1e6 };
/** Selama ini dia di dalam air: botolnya mengapung di ujung talinya. Diisi badan.ts. */
export const under: Array<[from: number, to: number, lift?: number, drift?: number]> = [];
const wet = (t: number) => under.find(([a, b]) => t >= a && t < b);
export const noose = new HangRope(stage, jack, { from: -30, get to() { return until.tip; }, beam: KNOT, slack: 0.1, side: 32, wind: 0.45, set: () => show.find('koin').f(0) });
export const bonds = new WristBonds(stage, jack, { from: -30, to: 1e6 });
export const bottle = new Pendant(stage, jack, medicineBottle, { from: -30, to: 1e6, length: 0.15, gravity: (t) => { const w = wet(t); return w ? -(w[2] ?? 2.6) : 9.81; }, drag: (t) => (wet(t) ? 0.2 : 0.06), pull: (t) => [0, 0, (wet(t)?.[3] ?? 0) * (0.7 + 0.8 * gust.at(t))] });

/** Koinnya di depan mukanya, seperti di akhir scene 1. */
export const HOLD = { x: 0.98, z: -0.74, yaw: -17, hip: 0.962, twist: 6, lean: 2, side: -2, hr: 3, R: [0.22, 0.45, 0.6] as [number, number, number], re: -25, L: [0.2, -0.93, 0.1] as [number, number, number] };
const onTip = (t: number) => inSet(captain.part('Rtip', t)).add(v(0, 0.012, 0));

/* ───────── Kata orang, koin itu bawa untung ───────── */
const UNTUNG = 138;
show.shot('koin', UNTUNG, {
  fstop: 3.2,
  cam: [{ f: 0, eye: (t) => eye1(t), at: (t) => at1(t), mm: 78, via: 'line', focus: (t) => (t < K(38) ? onTip(t) : captain.headAt(t)) }, { f: 34, mm: 78, via: 'soft' }, { f: 66, mm: 62, via: 'line' }, { f: UNTUNG, mm: 66 }],
}, (f) => {
  jack.pose(f(-0.5), { ...flat, x: 0, z: JACK_Z, y: PLANK.top, yaw: 180, hip: 0.962, stance: 0.072 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, {}, 'cut').gaze(f(-0.5), onTip, 0.5, 0.1);
  jack.hand(f(-0.5), 'R', 'cengkeram', 1, { flex: 22 }, 'cut').hand(f(-0.5), 'L', 'kepal', 1, {}, 'cut');
  for (const [c, x] of [[bonds.grab, 0], [bonds.strain, 0], [bonds.loose, 0.55], [bonds.slip, 0.25], [bonds.tail, 0.21]] as const) c.to(f(-0.5), x, 1, 'cut');
  captain.pose(f(-0.5), { ...flat, ...HOLD }, 1, 'cut').look(f(-0.5), 'licik.4', 1, {}, 'cut').gaze(f(-0.5), before(captain, -0.24, 0.02, 0.44), 0.35, 0.1);
  captain.hand(f(-0.5), 'R', 'cubit', 1, { roll: 80, flex: -54, dev: -20 }, 'cut').hand(f(-0.5), 'L', 'santai', 1, {}, 'cut');
  sergeant.pose(f(-0.5), { ...flat, x: 0, z: SERGEANT_Z, y: PLANK.top, yaw: 0, hip: 0.962, stance: 0.1 }, 1, 'cut').look(f(-0.5), 'bosan.2', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.4, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  recruit.pose(f(-0.5), { ...flat, x: 2.02, z: -0.62, yaw: -8, hip: 0.963, L: [0.2, -0.93, 0.1], R: [0.2, -0.93, 0.1] }, 1, 'cut').look(f(-0.5), 'takut.3', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.5, 0.1);
  breathe(captain, f(0), f(400), { rate: 14, deep: 0.35 }); breathe(jack, f(0), f(440), { rate: 26, deep: 0.8 });
  coin.pinch(captain, 'R', f(-1), f(382), (t) => 6 * Math.sin(t * 0.09));
  // Koinnya diputar di antara jarinya, lalu matanya pindah ke orang yang mau mati itu.
  captain.wrist(f(6), 'R', { roll: 58 }, 13).wrist(f(22), 'R', { roll: 84 }, 14); cue(f(8), 'koin digesek', 0.6);
  say(f(12), 'k_untung', { nod: 0.35 });
  captain.look(f(34), 'selidik.2', 9).gaze(f(48), head(jack), 0.62, 9).look(f(58), 'licik.1', 10).pose(f(46), { hr: -5, hp: 5, twist: 2 }, 18, 'soft').look(f(100), 'licik.4', 9).pose(f(96), { hr: 3, hp: 7, ox: 0.012 }, 16, 'soft');
});
const K = show.find('koin').f;
const eye1 = path([[K(0), [0.31, 1.525, 0.19]], [K(34), [0.316, 1.527, 0.185]], [K(66), [0.42, 1.545, 0.36]], [K(UNTUNG), [0.45, 1.55, 0.32]]]);
const at1 = path([[K(0), onTip], [K(34), onTip], [K(66), (t) => captain.headAt(t, 0.03).lerp(onTip(t), 0.3)], [K(UNTUNG), (t) => captain.headAt(t, 0.03).lerp(onTip(t), 0.3)]]);

/* ───────── Coba kita lihat, punyamu bawa apa? ───────── */
const LIHAT = 104;
show.shot('punyamu', LIHAT, { fstop: 4, cam: [{ f: 0, eye: [0.98, 1.5, -0.52], at: [0.2, 1.94, 2.27], mm: 48, via: 'line', focus: head(jack) }, { f: LIHAT, eye: [0.92, 1.52, -0.4], mm: 50 }] }, (f) => {
  say(f(5), 'k_lihat', { nod: 0.4 });
  // Koinnya disodorkan ke atas, ke arah muka Jack, lalu ditarik lagi. Jawabannya bukan milik Jack.
  captain.pose(f(12), { R: [0.04, 0.5, 0.82], re: -10, twist: 11, lean: 3.5, hp: 9 }, 16, 'soft').pose(f(62), { R: HOLD.R, re: HOLD.re, twist: 4, lean: 1.5, hp: 5 }, 20, 'soft').look(f(20), 'licik.2', 8).look(f(66), 'licik.4', 9);
  jack.gaze(f(14), onTip, 0.6, 7).look(f(16), 'takut.1', 8, { sweat: 0.6 }).gaze(f(48), head(captain), 0.55, 8).look(f(52), 'kesal.1', 9).pose(f(50), { bend: -3, hp: 3, hr: 4 }, 14, 'soft');
  // Menelan ludah. Talinya ikut bergerak.
  jack.kick(f(74), 'hp', 5, 4, 7).look(f(74), 'kesal.2', 4).look(f(84), 'kesal.1', 7); cue(f(74), 'telan', 0.6);
});

/* ───────── Ikatannya sudah longgar, tangannya belum bisa keluar ───────── */
const IKAT = 74;
show.shot('ikatan', IKAT, { fstop: 3.2, cam: [{ f: 0, eye: [0.42, 1.8, 3.42], at: part(jack, 'pelvis', [0, 0.02, -0.17]), mm: 66, via: 'line' }, { f: IKAT, eye: [0.36, 1.77, 3.3], mm: 68 }] }, (f) => {
  jack.hand(f(2), 'R', 'kuncup', 10, { flex: 6 }).hand(f(3), 'L', 'cengkeram', 9, { flex: -8 });
  // Dua tarikan: buku-buku jarinya selalu tersangkut di lilitan yang sama.
  for (const [n, k] of [[10, 0.9], [40, 1.25]] as const) {
    bonds.strain.to(f(n), k, 9, 'soft'); jack.pose(f(n), { twist: -3.4 * k, side: 2.2 * k }, 10, 'soft'); jack.hands[1].ch.flex.buzz(f(n + 8), f(n + 20), 2.4 * k, 9, n); jack.hands[1].ch.dev.buzz(f(n + 8), f(n + 20), 1.8 * k, 7.4, n + 2);
    bonds.strain.to(f(n + 20), 0.1, 6, 'soft'); jack.pose(f(n + 20), { twist: 0, side: 0 }, 9, 'soft'); cue(f(n + 4), 'serat', 0.7 * k);
  }
  bonds.loose.to(f(48), 0.8, 8, 'soft'); jack.hand(f(63), 'A', 'kepal', 6, { flex: 8 });
});

/* ───────── Sersan. Begitu jatuh, kau turun ───────── */
const SURUH = 132;
show.shot('perintah', SURUH, { fstop: 4, cam: [{ f: 0, eye: [-1.2, 1.72, 1.5], at: [0.56, 1.72, -1.3], mm: 38, via: 'line' }, { f: SURUH, eye: [-1.05, 1.76, 1.22], at: [0.5, 1.78, -1.36], mm: 40 }] }, (f) => {
  captain.gaze(f(-0.5), head(jack), 0.6, 0.1).look(f(0), 'licik.4', 6).pose(f(-0.5), { R: [0.2, 0.1, 0.62], re: -20 }, 1, 'cut');
  // Tanpa menoleh ke sersan. Orang yang disuruh tidak perlu dilihat.
  say(f(10), 'k_jatuh', { nod: 0.2 }); captain.look(f(9), 'bosan.4', 7).pose(f(8), { hr: 3, hp: 2, twist: 0 }, 14, 'soft').look(f(76), 'licik.1', 10).wrist(f(80), 'R', { roll: 60 }, 12).wrist(f(96), 'R', { roll: 84 }, 14);
  sergeant.gaze(f(16), head(captain), 0.7, 7).look(f(18), 'sadar.3', 7).pose(f(20), { hp: -6, bend: 3 }, 12, 'soft').kick(f(72), 'hp', -7, 4, 9);
  // Dia melihat sepatunya sendiri. Cuma itu yang menahan orang di ujung sana.
  sergeant.gaze(f(82), [0.02, 0.6, -1.3], 0.95, 11).look(f(86), 'takut.3', 10).pose(f(82), { bend: 9, hp: -14 }, 16, 'soft');
  doing(stage, recruit, f(88)).wait(0); recruit.gaze(f(70), [2.0, 0, 0.1], 0.85, 12).look(f(74), 'sedih.1', 12).pose(f(72), { hp: -12, bend: 4 }, 18, 'soft');
  jack.gaze(f(20), head(sergeant), 0.55, 8).look(f(22), 'takut.1', 8);
});

/* ───────── Sepatu di papan ───────── */
const SEPATU = 52;
show.shot('sepatu', SEPATU, { fstop: 3.4, cam: [{ f: 0, eye: [0.86, 0.98, -2.72], at: [0.02, 0.74, -1.5], mm: 52, via: 'line' }, { f: SEPATU, eye: [0.8, 0.95, -2.6], mm: 54 }] }, (f) => {
  // Beratnya pindah dari tumit ke ujung kaki. Papannya berderit sampai ke ujung.
  sergeant.pose(f(8), { ox: 0.045, hip: 0.95, side: -3 }, 16, 'soft').pose(f(30), { ox: -0.03, side: 2, hip: 0.957 }, 16, 'soft'); cue(f(10), 'kayu', 0.9); cue(f(33), 'kayu', 0.6);
  jack.pose(f(14), { lean: 1.2 }, 10, 'soft').pose(f(28), { lean: 0 }, 14, 'soft').gaze(f(6), [0, -3, 3.6], 0.9, 9);
});

/* ───────── Koinnya ditaruh di atas jempol ───────── */
const JEMPOL = 60, fist = (t: number) => inSet(captain.part('R', t));
show.shot('jempol', JEMPOL, { fstop: 2.8, cam: [{ f: 0, eye: [0.2, 1.86, 0.36], at: (t) => fist(t).add(v(0.02, 0.05, 0)), mm: 74, via: 'line', focus: fist }, { f: JEMPOL, eye: [0.22, 1.85, 0.3], mm: 80 }] }, (f) => {
  captain.pose(f(0), { R: [0.06, -0.12, 0.66], re: 12, twist: 0, lean: 1, hr: 0, hp: 0 }, 18, 'soft').hand(f(6), 'R', 'jentik', 12, { roll: -58, flex: -4, dev: 10 }).gaze(f(0), before(captain, -0.12, -0.42, 0.5), 0.6, 9);
  coin.thumb(captain, 'R', f(14), 1e6); cue(f(18), 'koin digesek', 0.8);
  captain.gaze(f(40), head(jack), 0.6, 9).look(f(42), 'licik.1', 9);
});
/** Kepalan kapten di pagi itu, dipakai bagian berikutnya. */
export { fist };
