/**
 * Lolos · 8b. Kapten. Dia turun sendirian, tidak buru-buru, dan memungut tali itu. Jack menarik badannya ke arahnya, sejengkal demi
 * sejengkal, sampai talinya kendur. Itu yang ia tunggu: jerat yang kendur bisa dibuka.
 */
import { path } from 'rigmo/sim/acting/rail';
import { travel } from 'rigmo/sim/acting/travel';
import { note } from 'rigmo/sim/acting/moveList';
import { pickUp } from 'rigmo/sim/acting/actions';
import { breathe } from 'rigmo/sim/acting/idle';
import { Coin } from 'rigmo/studio/acting/coin';
import { coiled } from 'rigmo/studio/acting/coiled';
import { footing, TOP } from './bibir';
import { AWAY, captain, cue, jack, ramp, say, show, stage, v } from './panggung';
import { lean, leave } from './g_asap';

/** Tempat kapten berdiri di punggung batunya, dan hadapnya. */
export const PERCH = { x: 10.0, z: 28.2, yaw: -18 };
const him = (t: number) => jack.headAt(t);
/** Titik di dekat kepalanya, dirata-rata mulai frame `from`, jadi kameranya tidak ikut terangguk. */
const calm = (from: number) => (t: number, x: number, y: number, z: number) => { const p = v(x, y, z); for (const k of [-15, -5, 5, 15]) p.addScaledVector(him(Math.max(from, t + k)), 0.25); return p; };

/* ───────── Dia turun ───────── */
const TURUN = 84;
show.shot('kapten turun', TURUN, { fstop: 11, shake: 0, cam: [{ f: 0, eye: [30.5, -7.4, 37.6], at: [11.6, -14.9, 28.9], mm: 62, via: 'line' }, { f: TURUN, eye: [30.1, -7.6, 37.3], mm: 66 }] }, () => {});
export const KD = show.find('kapten turun').f;

/* ───────── "Nah, dapat juga kau." ───────── */
const DAPAT = 158, MUKA = 50;
/** Sepatunya menginjak tali itu, dan tangannya memungutnya. */
export const TREAD = show.length + 29, GRAB = show.length + DAPAT + 10;
show.shot('dapat juga', DAPAT, { setups: [
  { f: 0, name: 'sepatu', fstop: 4, shake: 0.02, cam: [{ f: 0, eye: [8.86, -14.16, 29.0], at: [10.0, -14.3, 28.1], mm: 40, via: 'line' }, { f: MUKA, eye: [8.92, -14.16, 28.95], mm: 43 }] },
  { f: MUKA, name: 'kapten', fstop: 5, shake: 0.02, cam: [{ f: MUKA, eye: [9.12, -14.56, 30.0], at: (t) => captain.headAt(t, -0.1), mm: 32, via: 'line' }, { f: DAPAT, eye: [9.16, -14.5, 29.85], mm: 35 }] },
] }, (f) => {
  cue(f(10), 'sepatu di batu', 0.8); cue(TREAD, 'sepatu di batu', 1); cue(TREAD + 12, 'sepatu di batu', 0.7);
  captain.gaze(f(MUKA - 14), him, 0.8, 8).look(f(MUKA - 10), 'licik.1', 8).look(f(MUKA + 30), 'licik.2', 8); say(f(MUKA + 8), 'k_dapat', { nod: 0.3 });
  captain.pose(f(MUKA + 4), { hp: 4, bend: 3 }, 12, 'soft').look(f(MUKA + 78), 'licik.4', 8);
});
export const DP = show.find('dapat juga').f;

/* ───────── Sekali di sarung tangannya ───────── */
const LILIT = 92, TARIK = 50;
show.shot('lilit', LILIT, { setups: [
  { f: 0, name: 'sarung tangan', fstop: 3.4, cam: [{ f: 0, eye: [8.72, -13.95, 29.3], at: (t) => fist(t), mm: 58, via: 'line' }, { f: TARIK, eye: [8.76, -13.92, 29.25], mm: 62 }] },
  { f: TARIK, name: 'tertarik', fstop: 4, shake: 0.06, cam: [{ f: TARIK, eye: (t) => nearJack(t, 0.74, 0.24, -1.22), at: (t) => nearJack(t, 0, -0.06, 0), mm: 40, via: 'line' }, { f: LILIT, mm: 43 }] },
] }, (f) => {
  cue(GRAB, 'tali digenggam', 0.7); cue(f(30), 'tali berderit', 0.8); cue(f(TARIK - 3), 'tali tegang', 0.8);
  jack.look(f(TARIK - 2), 'sakit.2', 3, { sweat: 1 }).look(f(TARIK + 24), 'sakit.4', 7, { sweat: 0.8 });
});
export const LI = show.find('lilit').f;
/** Kapan talinya ditarik. */
export const HEAVE = LI(TARIK - 4);
const nearJack = calm(LI(TARIK));

/* ───────── "Ayo naik. Kita ulang dari awal." ───────── */
const NAIK = 150, KOIN = 84;
show.shot('ayo naik', NAIK, { fstop: 5.6, shake: 0.02, cam: [{ f: 0, eye: (t) => overHim(t), at: (t) => nearNa(t, 0, 0, 0).lerp(captain.headAt(t), 0.54), mm: 35, via: 'line' }, { f: NAIK, mm: 40 }] }, (f) => {
  captain.gaze(f(0), him, 0.8, 6).look(f(0), 'licik.1', 6); say(f(5), 'k_naik', { nod: 0.3 });
  // Tangannya diulurkan, seperti menolong.
  captain.pose(f(4), { L: [0.02, -0.5, 0.84], bend: 34, hp: 14 }, 16, 'soft').hand(f(4), 'L', 'buka', 10, { roll: 60, flex: 10 }).look(f(40), 'licik.2', 8);
  // Lalu koin itu, dari saku rompinya. Dia masih punya banyak.
  captain.pose(f(KOIN - 24), { L: [0.02, -0.62, 0.36], bend: 8, hp: 0 }, 13, 'soft').hand(f(KOIN - 20), 'L', 'cubit', 8).pose(f(KOIN - 4), { L: [0.1, -0.24, 0.66], bend: 13 }, 11, 'soft'); say(f(KOIN), 'k_koin', { nod: 0.3 }); captain.look(f(KOIN + 8), 'licik.4', 8); cue(f(KOIN - 2), 'koin', 0.6);
  jack.look(f(0), 'sakit.4', 4, { sweat: 0.7 }).look(f(30), 'takut.3', 8, { sweat: 0.6 });
});
export const NA = show.find('ayo naik').f;
const nearNa = calm(NA(0)), overHim = path([[NA(0), (t) => nearNa(t, -1.02, 0.36, 2.12)], [NA(NAIK), (t) => nearNa(t, -0.95, 0.34, 1.98)]]);
new Coin(stage).pinch(captain, 'L', NA(KOIN - 14), show.length + 120);

/* ───────── Di balik gunung itu rumahnya ───────── */
const RUMAH = 104, SANA = 50;
show.shot('rumahnya', RUMAH, { setups: [
  { f: 0, name: 'jack', fstop: 3.4, shake: 0.03, cam: [{ f: 0, eye: (t) => nearRm(t, 1.24, 0.12, -0.2), at: (t) => nearRm(t, 0, -0.05, 0), mm: 44, via: 'line' }, { f: SANA, mm: 50 }] },
  { f: SANA, name: 'lembah', fstop: 11, shake: 0.01, cam: [{ f: SANA, eye: [9.1, -14.5, 31.2], at: [22, -4.5, 92], mm: 44, via: 'line' }, { f: RUMAH, at: [22.8, -3.6, 92], mm: 49 }] },
] }, (f) => {
  jack.look(f(0), 'takut.4', 6, { sweat: 0.6 }).look(f(26), 'sadar.3', 7, { sweat: 0.5 }); cue(f(SANA), 'angin lembah', 0.8);
});
export const RM = show.find('rumahnya').f;
const nearRm = calm(RM(0));

/* ───────── Sejengkal demi sejengkal ───────── */
const TANGAN = 134, SENYUM = 92;
/** Ia mulai menarik badannya sendiri, dan sampai di balik batu. */
export const HAUL = show.length + 6, LEE = show.length + SENYUM - 4;
show.shot('sejengkal', TANGAN, { setups: [
  { f: 0, name: 'tangannya', fstop: 6.3, shake: 0.03, cam: [{ f: 0, eye: [7.05, -14.12, 30.15], at: [9.5, -14.45, 29.6], mm: 30, via: 'line' }, { f: SENYUM, eye: [7.2, -14.12, 29.95], at: [9.6, -14.4, 29.2], mm: 33 }] },
  { f: SENYUM, name: 'kapten', fstop: 3.4, cam: [{ f: SENYUM, eye: [9.0, -13.55, 29.75], at: (t) => captain.headAt(t, -0.06), mm: 50, via: 'line' }, { f: TANGAN, mm: 54 }] },
] }, (f) => {
  jack.look(f(0), 'marah.2', 6, { sweat: 0.8 }).look(f(30), 'sakit.2', 6, { sweat: 1 }).look(f(62), 'marah.1', 8, { sweat: 0.8 });
  captain.look(f(20), 'licik.1', 10).look(f(SENYUM + 6), 'licik.2', 8); for (const n of [18, 46, 72]) cue(f(n), 'tali digenggam', 0.6);
});
export const SJ = show.find('sejengkal').f;

/* ───────── "Anak saya... nungguin." ───────── */
const ANAK = 172;
show.shot('anak saya', ANAK, { fstop: 3.2, shake: 0.02, cam: [{ f: 0, eye: (t) => above(t), at: (t) => nearNg(t, 0, -0.08, 0), mm: 42, via: 'line' }, { f: ANAK, mm: 58 }] }, (f) => {
  // Semalam kalimat ini untuk memohon. Sekarang bukan.
  say(f(10), 'j_anak', { nod: 0.15 }); jack.look(f(0), 'sakit.5', 6, { sweat: 0.6 }).look(f(14), 'sedih.2', 10, { tear: 0.6 }).look(f(84), 'sedih.1', 10, { tear: 0.8 }).look(f(126), 'tenang', 12, { tear: 0.8 });
});
export const NG = show.find('anak saya').f;
const nearNg = calm(NG(0)), above = path([[NG(0), (t) => nearNg(t, 0.78, 0.62, -1.16)], [NG(ANAK), (t) => nearNg(t, 0.52, 0.42, -1.02)]]);

/* ───────── Jerat itu dilepas ───────── */
const LEPAS = 138, JAUH = 62;
/** Tangannya membuka: jeratnya lepas, badannya milik arus. */
export const FREE = show.length + JAUH + 12, LIFT = show.length + 6;
/** Tangannya membuka: tali itu dibiarkan jatuh ke air. */
export const DROP = FREE + 398;
show.shot('lepas jerat', LEPAS, { setups: [
  { f: 0, name: 'lewat kepalanya', fstop: 4, shake: 0.03, cam: [{ f: 0, eye: (t) => nearLj(t, -0.46, 0.58, -1.12), at: (t) => nearLj(t, 0.04, 0.12, 0), mm: 27, via: 'line' }, { f: JAUH, mm: 32 }] },
  { f: JAUH, name: 'dari belakang kapten', fstop: 8, shake: 0.03, cam: [{ f: JAUH, eye: [11.35, -12.35, 26.1], at: [9.3, -14.5, 30.4], mm: 32, via: 'line' }, { f: LEPAS, at: [9.1, -14.7, 31.2], mm: 34 }] },
] }, (f) => {
  jack.look(f(0), 'marah.1', 8, { tear: 0.7 }).look(f(30), 'tenang', 9, { tear: 0.7 }); cue(LIFT + 8, 'tali berderit', 0.7); cue(FREE, 'jerat lepas', 1);
  captain.look(f(18), 'bingung.3', 7).look(f(44), 'sadar.1', 5).look(FREE + 2, 'syok.2', 2).look(FREE + 10, 'marah.3', 5); cue(FREE + 10, 'tali disentak', 0.9);
});
export const LJ = show.find('lepas jerat').f;
const nearLj = calm(LJ(0));

/* ───────── Kapten: jalannya, tangannya ───────── */
/** Tinju kanannya yang memegang tali itu, ruang set. Tali dan badan Jack menurut titik ini. */
const fistWay = path([
  [GRAB - 12, [9.52, -14.3, 28.42]], [GRAB, [9.52, -14.36, 28.42]], [GRAB + 14, [9.608, -13.815, 28.485]], [GRAB + 18, [9.65, -13.69, 28.454]], [GRAB + 22, [9.674, -13.618, 28.446]], [HEAVE - 4, [9.66, -13.59, 28.5]], [HEAVE + 8, [9.74, -13.5, 28.3]], [NA(0), [9.72, -13.56, 28.36]], [NA(NAIK), [9.7, -13.6, 28.4]],
  [SJ(0), [9.7, -13.6, 28.4]], [LEE, [9.68, -13.66, 28.44]], [LJ(0), [9.68, -13.68, 28.44]], [FREE + 4, [9.68, -13.66, 28.44]], [FREE + 13, [9.8, -13.34, 28.3]], [FREE + 26, [9.78, -13.38, 28.34]], [FREE + 40, [9.76, -13.24, 28.36]], [FREE + 64, [9.72, -13.12, 28.5]], [FREE + 120, [9.72, -13.14, 28.5]], [FREE + 330, [9.7, -13.36, 28.42]], [DROP + 40, [9.72, -13.5, 28.34]],
]);
export const fist = (t: number) => v(...fistWay(t));
/** Jalannya turun ke batu itu. */
export let on: ReturnType<typeof travel>;
{
  // Dari jembatan ke sini jalannya lewat ujung timur dan lereng batu. Tangannya sudah lepas dari pagar.
  lean.pin.t1 = leave.at;
  captain.pose(leave.at + 60, { x: AWAY }, 1, 'cut');
  const place = (t: number, x: number, z: number, yaw: number) => captain.pose(t, { x, z, y: footing(x, z), yaw, bend: 0, lean: 0, hp: 0, twist: 0, side: 0, L: [0.2, -0.92, 0.1], R: [0.2, -0.92, 0.1] }, 1, 'cut').hand(t, 'A', 'santai', 1, {}, 'cut');
  // Satu jalan dari tepi sungai sampai ke atas talinya, lewat dua gambar.
  place(KD(-6), 15.95, 27.5, -60); on = travel(captain, KD(-5), [[14.7, 28.45], [13.95, 28.68], [12.7, 28.34], [11.6, 28.24], [PERCH.x, PERCH.z]], { speed: 1.28, floor: footing, turn: PERCH.yaw, swing: 0.4 });
  captain.pose(on.to + 1, { x: PERCH.x, z: PERCH.z, y: TOP, yaw: PERCH.yaw }, 6, 'soft'); note(captain, TREAD, 'menginjak', 'tali yang tersampir di batu');
  // Dipungut dari sela batunya, dililit sekali di telapak, lalu ditarik.
  pickUp(captain, GRAB - 21, v(9.52, TOP + 0.03, 28.42), { hand: 'R', slow: 1.1 }); captain.gaze(GRAB + 8, him, 0.8, 12);
  captain.pose(HEAVE - 6, { bend: 14 }, 6, 'soft').pose(HEAVE, { bend: -4, lean: -3 }, 9, 'snap').pose(HEAVE + 14, { bend: 6, lean: 0 }, 14, 'soft');
  captain.pin('R', GRAB - 14, DROP + 5, fist, { in: 13, out: 9 }).hand(GRAB - 12, 'R', 'buka', 6).hand(GRAB - 2, 'R', 'cengkeram', 4);
  // Satu putaran di telapaknya.
  for (const [k, w] of [[14, 38], [22, -30], [30, 34], [37, 0]] as const) captain.wrist(LI(k), 'R', { roll: w * 1.4, dev: w * 0.5 }, 7);
  captain.pose(LI(8), { L: [0.06, -0.16, 0.66] }, 10, 'soft').pose(LI(TARIK - 6), { L: [0.24, -0.86, 0.16] }, 12, 'soft').hand(LI(4), 'L', 'santai', 8);
  captain.pose(FREE + 4, { bend: -9, lean: -5, twist: 12 }, 7, 'snap').pose(FREE + 20, { bend: 4, lean: 0, twist: 0 }, 14, 'soft').pose(NA(NAIK) + 20, { L: [0.2, -0.92, 0.12] }, 16, 'soft').hand(NA(NAIK) + 20, 'L', 'santai', 12);
  breathe(captain, DP(MUKA), LJ(LEPAS), { rate: 20, deep: 0.6 });
  coiled(stage, captain, 'R', (t) => 0.55 * ramp(LI(12), LI(38), t) * (1 - ramp(DROP + 2, DROP + 11, t)), { turns: 4, around: 0.05, up: -0.055, r: 0.0145, slip: (t) => ramp(DROP - 3, DROP + 11, t) });
}
