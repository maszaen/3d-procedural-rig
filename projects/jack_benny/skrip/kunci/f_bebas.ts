/** Kunci · babak 6: gembok terbuka, menghirup kebebasan, dan semua yang tadi kena ulah mereka sudah menunggu. */
import * as T from 'three';
import { JAIL } from 'rigmo/assets/jailWagon';
import { heart, padlock, rollingPin, slingshot, splat } from 'rigmo/assets/slapstick';
import { Channel, reach } from 'rigmo/sim/acting/curve';
import type { Human, V3 } from 'rigmo/sim/acting/human';
import { F, benny as B, billy as K, bursts, clara as C, cue, doc as D, hank as N, hen as H, jack as J, moe as M, onLens, prop, rock, rosa as R, show, v, wear, world } from './panggung';
import { head } from './a_buka';
import { flat } from './b_tangan';

const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const free = { spin: 0, tumble: 0, turn: 0, air: 0, lw: 0, rw: 0 };
/** Sudut pintu belakang: 0 tertutup, positif membuka ke luar menjauhi penonton. */
export const door = new Channel(0);
export const lock = { insert: 0, open: 0, drop: 0, back: 0 };
const LOCK = v(JAIL.lock[0], JAIL.lock[1], JAIL.lock[2] - 0.02);

/* ═════════ Klik ═════════ */
show.shot('klik', 60, { cam: [{ f: 0, eye: [-3.2, 2.2, 0.3], at: [-1.0, 2.16, 0.12], mm: 44, via: 'out' }, { f: 26, eye: [-3.35, 2.24, 0.24], at: [-1.0, 2.2, 0.02], mm: 42, via: 'soft' }, { f: 60, eye: [-4.3, 2.15, 0.5], at: [-1.0, 2.08, 0.0], mm: 40 }], fstop: 4, jolts: [[47, 0.35]] }, (f) => {
  J.pose(f(-0.5), { ...flat, ...free, x: -0.93, z: 0.12, y: F, yaw: -92, hip: 0.93, bend: 8, hy: 8, L: [0.3, -0.62, 0.25] }, 1, 'cut').look(f(-0.5), 'ngeden.3', 1, {}, 'cut').gaze(f(-0.5), () => LOCK, 0.12, 0.1);
  B.pose(f(-0.5), { ...flat, ...free, x: -0.8, z: -0.42, y: F, yaw: -84, hip: 0.95, A: [-0.16, -0.1, 0.42], hy: 12 }, 1, 'cut').look(f(-0.5), 'kagum.1', 1, {}, 'cut').gaze(f(-0.5), () => LOCK, 0.2, 0.1);
  H.pose(f(-0.5), { x: 60 }, 1, 'cut');
  J.pin('R', f(-0.5), f(20), (t) => LOCK.clone().add(v(-0.13 + 0.07 * ease(f(6), f(9), t), -0.01, 0.02)), { in: 0, out: 2, stretch: 1.4 });
  lock.insert = f(8); cue(f(8), 'cekrek', 0.8);
  // Diputar. Tidak mau. Diputar lagi. KLIK.
  J.look(f(10), 'ngeden.2', 1.5).kick(f(11), 'twist', 8, 6, 4).look(f(14), 'selidik.3', 1.5); B.look(f(11), 'takut.1', 1.5); lock.open = f(17); cue(f(17), 'klik', 1);
  J.look(f(18), 'senang.2', 1.5); B.look(f(19), 'senang.3', 1.5).pose(f(19), { A: [0.4, 0.8, 0.2], hsq: 0.08 }, 2.5, 'pop').hop(f(20), 6, 0.1);
  lock.drop = f(22); cue(f(29), 'gedebuk', 0.6);
  // Benny mau keluar duluan. Telapak Jack mendarat di mukanya.
  B.pose(f(28), { x: -1.02, z: -0.3, yaw: -88, A: [0.12, 0.0, 0.75], hsq: 0, lean: 6 }, 5).look(f(29), 'senang.1', 2);
  J.look(f(31), 'kesal.1', 1.5).pose(f(31), { yaw: -128, hy: 0 }, 2.5).gaze(f(30), head(B), 0, 1.5);
  J.pin('L', f(33), f(41), (t) => B.part('head', t, [0, -0.02, 0.19]), { in: 1.6, out: 2, space: 'world', stretch: 1.2 }); cue(f(34), 'tepuk', 0.9);
  B.pose(f(35), { x: -0.5, z: -0.42, lean: -12, hp: 14, hsq: -0.18, A: [0.6, 0.2, 0.3] }, 4).look(f(34), 'sakit.5', 1).pose(f(42), { lean: 0, hp: 0, hsq: 0, A: [0.2, -0.85, 0.15] }, 4).look(f(41), 'kesal.3', 2);
  // Merapikan bandana, lalu menendang pintu. Pintunya balik, ditahan pakai satu tangan. Santai.
  J.pose(f(38), { x: -0.72, z: 0.04, yaw: -90, hy: 0, bend: -4, hip: 0.97, A: [-0.3, 0.02, 0.3] }, 4).look(f(39), 'licik.4', 2).gaze(f(38), null).kick(f(41), 'hy', 9, 5, 5);
  J.pose(f(44), { RF: [0.02, -0.55, 0.45], lean: -10 }, 2.5).pose(f(47), { RF: [0.0, -0.32, 0.98], lean: -16, A: [0.6, -0.3, -0.2] }, 1.6, 'slam').look(f(45), 'marah.3', 1.2).plant(f(51), 3).pose(f(51), { lean: 0, A: [0.35, -0.7, 0.1] }, 4).look(f(51), 'licik.1', 2);
  B.look(f(48), 'sadar.3', 1.5).look(f(53), 'senang.2', 2);
  door.to(f(47), 150, 4, 'slam'); door.to(f(51.5), 104, 6, 'snap'); cue(f(47), 'tendang', 1); cue(f(48), 'derit pintu', 0.7); rock(f(47), -0.5);
});
{
  const parts = padlock(), hang = new T.Group(); hang.add(parts.group);
  prop(() => hang, (t) => {
    const o = ease(lock.open, lock.open + 1.5, t); parts.shackle.position.y = 0.05 * o; parts.shackle.rotation.y = 1.4 * o;
    if (t < lock.drop) return { p: world(LOCK, t), e: [0, 0, lock.insert && t > lock.insert ? 0.05 * Math.sin((t - lock.insert) * 1.3) : 0] };
    if (lock.back && t >= lock.back) return { p: world(LOCK, t), e: [0, 0, 0.1 * Math.exp(-(t - lock.back) / 5) * Math.sin((t - lock.back) * 1.1)] };
    const a = (t - lock.drop) / 24, y = Math.max(0.05, LOCK.y - 4.9 * a * a);
    return { p: world(v(LOCK.x - 0.25 * Math.min(a, 0.6), y, LOCK.z + 0.1 * Math.min(a, 0.6)), 0), e: [Math.min(a, 0.6) * 5, 0, Math.min(a, 0.6) * 3] };
  });
}

/* ═════════ Kebebasan ═════════ */
show.shot('kebebasan', 90, { cam: [{ f: 0, eye: [-5.0, 0.8, 2.75], at: [-1.7, 1.98, 0], mm: 32, via: 'out' }, { f: 11, eye: [-5.1, 0.82, 2.75], at: [-1.95, 1.8, 0], mm: 32, via: 'soft' }, { f: 21, eye: [-5.3, 1.0, 2.75], at: [-2.35, 1.24, 0], mm: 28, via: 'soft' }, { f: 40, eye: [-5.2, 1.0, 2.6], at: [-2.42, 1.1, 0], mm: 33, via: 'soft' }, { f: 54, eye: [-5.25, 1.0, 2.5], at: [-2.55, 1.2, 0], mm: 30, via: 'soft' }, { f: 74, eye: [-5.3, 1.0, 2.3], at: [-2.72, 1.22, -0.1], mm: 31, via: 'soft' }, { f: 90, eye: [-5.2, 1.1, 1.9], at: [-2.66, 1.36, -0.2], mm: 37 }], fstop: 8, jolts: [[21, 0.55], [38, 0.25]] }, (f) => {
  door.to(f(-0.5), 118, 1, 'cut');
  const lie = { air: 1, hip: 0.17, spin: 97, bend: 2, hp: 86, y: -0.02, LF: [0.12, -0.98, 0.02] as V3, RF: [0.14, -0.96, 0.02] as V3 };
  J.pose(f(-0.5), { ...flat, ...free, x: -1.12, z: -0.1, y: F, yaw: -76, hip: 0.96, A: [0.32, -0.55, -0.1] }, 1, 'cut').look(f(-0.5), 'licik.4', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pose(f(-0.5), { ...flat, ...free, x: -0.74, z: 0.27, y: F, yaw: -80, hip: 0.95, hsq: 0, A: [0.12, 0.0, 0.42] }, 1, 'cut').look(f(-0.5), 'kagum.1', 1, {}, 'cut').gaze(f(-0.5), [-4, 2.2, 0.4], 0.2, 0.1);
  cue(f(0), 'surga', 0.9);
  // Jack berdiri gagah di ambang pintu, menghirup dalam-dalam. Benny sudah tidak tahan.
  J.pose(f(2), { bend: -14, hp: 16, sq: 0.07, hsq: 0.05, A: [0.5, -0.42, -0.15] }, 7, 'soft').look(f(2), 'lega.1', 2); cue(f(2), 'hirup', 0.7);
  B.hop(f(1), 4, 0.08).hop(f(5), 4, 0.1).look(f(3), 'senang.2', 1.5).pose(f(9), { hip: 0.62, bend: 28, A: [0.25, -0.5, -0.62] }, 2.5).look(f(9), 'senang.1', 1.5);
  // Terbang melewati Jack, mendarat perut duluan di kaki tangga. BUK.
  B.hop(f(12), 9, 0.62).pose(f(12), { ...lie, x: -2.3, z: 0.02, yaw: -86, A: [0.14, 0.78, 0.66] }, 9, 'line').look(f(12), 'senang.3', 1.2); cue(f(12), 'wus', 1);
  J.look(f(13), 'sadar.2', 1.2).pose(f(13), { sq: 0, hsq: 0, bend: 0, hp: 0, hr: -12, ox: -0.06, A: [0.6, 0.0, 0.3] }, 2, 'pop').kick(f(13), 'hat', 0.08, 3, 5).gaze(f(13), head(B), 0.35, 2).pose(f(18), { hr: 0, ox: 0, A: [0.3, -0.7, 0.1], hp: -14 }, 3);
  const down = f(21);
  B.pose(down, { sq: -0.16, hsq: -0.22 }, 1, 'slam').look(down, 'sakit.5', 1).pose(f(23), { sq: 0, hsq: 0, A: [0.75, 0.42, 0.2] }, 3, 'pop'); cue(down, 'buk', 0.9); cue(down, 'gedebuk', 0.6);
  for (const [x, z] of [[-2.2, 0.42], [-2.75, 0.4], [-2.4, -0.4]]) bursts.add('puff', down, world(v(x, 0.05, z), 0), { n: 4, size: 0.075, speed: 1.0, up: 0.2, box: 0.1 });
  // Tanah tercinta: dicium tiga kali, kakinya mengayun senang.
  B.layer('lfz', f(25), f(37), (t) => -0.42 * Math.max(0, Math.sin(t * 0.8)), { in: 1, out: 1 }).layer('rfz', f(25), f(37), (t) => -0.42 * Math.max(0, Math.sin(t * 0.8 + 3.1)), { in: 1, out: 1 });
  [25, 29, 33].forEach((n, k) => { B.pose(f(n), { hp: 44 }, 1.4, 'slam').look(f(n), 'tiup.1', 1).pose(f(n + 1.8), { hp: 90 }, 1.8, 'pop').look(f(n + 1.8), ['cinta.1', 'senang.1', 'cinta.1'][k], 1.2); cue(f(n + 0.6), 'cup', 0.9); });
  J.look(f(19), 'kesal.1', 1.5).look(f(24), 'licik.4', 2).gaze(f(24), null);
  // Jack turun dengan anggun. Anak tangga terakhirnya punggung Benny.
  J.pose(f(23), { x: -1.6, y: 0.64, yaw: -72 }, 4.5, 'soft').hop(f(23), 4.5, 0.08); J.pose(f(29), { x: -1.92, y: 0.32 }, 4.5, 'soft').hop(f(29), 4.5, 0.08); cue(f(27.5), 'tap', 0.7); cue(f(33.5), 'tap', 0.7);
  const mat = f(38);
  J.hop(f(34), 4, 0.16).pose(f(34), { x: -2.34, y: 0.31, z: 0.02, yaw: -64, stance: 0.07 }, 4, 'line').pose(mat, { hip: 0.86 }, 1.5).pose(f(40), { hip: 0.96, A: [0.3, -0.6, -0.2] }, 3); cue(mat, 'tepuk kecil', 1);
  B.pose(mat, { sq: -0.12, hsq: 0.12, hp: 98, A: [0.9, 0.35, 0.12] }, 1, 'slam').look(mat, 'sakit.1', 1).pose(f(40), { hsq: 0 }, 3, 'pop').gaze(f(40), [-3.6, 2.2, 0.8], 0, 1.5);
  // Sepatunya dibersihkan di keset. Srek, srek, srek.
  J.look(f(40), 'licik.1', 1.5);
  [40.5, 43.5, 46.5].forEach((n, k) => {
    J.pose(f(n), { RF: [0.04, -0.84, 0.3], hr: 5 }, 1.4).pose(f(n + 1.4), { RF: [0.04, -0.86, -0.36], hr: -5 }, 1.4, 'slam'); cue(f(n + 1.2), 'gesek', 0.9);
    B.pose(f(n + 0.4), { hr: 11, hsq: -0.05 }, 1.2).pose(f(n + 1.6), { hr: -11, hsq: 0.06 }, 1.2, 'pop').look(f(n + 0.4), ['ngeden.1', 'sakit.2', 'kesal.3'][k], 1);
    bursts.add('puff', f(n + 1.4), world(v(-2.2, 0.32, 0.05), 0), { n: 3, size: 0.04, speed: 0.7, dir: [0.8, 0.3, 0] });
  });
  J.plant(f(49), 1.5).look(f(48), 'licik.2', 1.5).hop(f(50), 5, 0.26).pose(f(50), { x: -2.8, y: 0, z: 0.38, hr: 0, stance: 0.1 }, 5, 'line').pose(f(55), { hip: 0.9 }, 1.5).pose(f(57), { hip: 0.965 }, 3); cue(f(55), 'tap', 0.8);
  // Benny bangun, mau marah, lalu ingat: bebas!
  B.hop(f(50), 6, 0.3).pose(f(50), { ...flat, ...free, x: -2.9, z: -0.66, y: 0, yaw: -58, hip: 0.95, A: [0.35, -0.35, 0.3], sq: 0, hsq: 0 }, 6, 'line').look(f(51), 'marah.1', 1.5).gaze(f(52), head(J), 0.4, 1.5).look(f(56), 'sadar.3', 1.2).gaze(f(56), null).pose(f(57), { hsq: 0.08 }, 2, 'pop').look(f(58), 'senang.2', 1.5);
  // Joget berdua: tendang kiri, tendang kanan.
  [59, 63.5, 68, 72.5].forEach((n, k) => {
    const s = k % 2 ? 1 : -1, kick = [0.08, -0.7, 0.55] as V3;
    J.hop(f(n), 4.5, 0.17).pose(f(n), { [s > 0 ? 'LF' : 'RF']: kick, [s > 0 ? 'rw' : 'lw']: 0, hr: 13 * s, side: 8 * s, hip: 0.97, R: [0.5, 0.78, 0.1], L: [0.45, k % 2 ? 0.6 : -0.3, 0.15], x: -2.72, z: 0.36 }, 2.6, 'pop').pose(f(n + 3.2), { hip: 0.88 }, 1.4);
    B.hop(f(n + 0.4), 4.4, 0.2).pose(f(n + 0.4), { [s > 0 ? 'RF' : 'LF']: kick, [s > 0 ? 'lw' : 'rw']: 0, hr: -14 * s, side: -9 * s, hip: 0.97, A: [0.5, 0.8, 0.1], x: -2.96, z: -0.66 }, 2.6, 'pop').pose(f(n + 3.4), { hip: 0.86 }, 1.4);
    J.look(f(n), ['senang.5', 'senang.2', 'tawa.2', 'senang.3'][k], 1.3); B.look(f(n + 0.4), ['senang.3', 'tawa.1', 'senang.1', 'senang.3'][k], 1.3); cue(f(n + 4.5), 'tap', 0.7);
  });
  // Tangan terbentang, mata terpejam. Aaah.
  J.plant(f(77), 2).pose(f(77), { x: -2.6, z: 0.02, yaw: -62, hip: 0.965, hr: 0, side: 0, A: [1.0, 0.18, 0.05], bend: -13, hp: 20, sq: 0.05 }, 4).look(f(77), 'lega.1', 2).look(f(84), 'lega.2', 2.5).pose(f(84), { sq: 0, bend: -8, hp: 12 }, 5, 'soft');
  B.plant(f(77.6), 2).pose(f(77.6), { x: -2.55, z: -0.72, yaw: -66, hip: 0.965, hr: 0, side: 0, A: [1.0, 0.26, 0.05], bend: -12, hp: 20, sq: 0.05 }, 4).look(f(77.6), 'lega.1', 2).look(f(85), 'lega.2', 2.5).pose(f(85), { sq: 0, bend: -8, hp: 12, A: [1.0, 0.1, 0.05] }, 5, 'soft');
  cue(f(77), 'hirup', 0.7); cue(f(84), 'helaan', 0.7);
});
/** Hati kecil dari tiap ciuman ke tanah. */
const smooch = show.shotAt(show.length - 1).from;
[26, 30, 34].forEach((n, i) => prop(() => heart(), (t) => { const a = t - smooch - n, u = a / 16; return u < 0 || u > 1 ? null : { p: world(v(-3.0 + 0.04 * Math.sin(a * 0.5 + i) - 0.05 * i, 0.3 + 0.55 * u, 0.12 - 0.12 * i), t), s: 0.05 * Math.min(1, u * 6) * (u > 0.7 ? (1 - u) * 3.3 : 1), e: [0, -1.0, 0.25 * Math.sin(a * 0.6)] }; }));

/* ═════════ Bayangan ═════════ */
/** `end` = akhir shot bayangan, `to` = saat gerombolannya bubar mengejar. */
export const shade = { from: 0, full: 0, end: 0, to: 0 };
show.shot('bayangan', 57, { cam: [{ f: 0, eye: [-5.0, 1.62, 1.35], at: [-2.62, 1.5, -0.32], mm: 46, via: 'out' }, { f: 57, eye: [-4.55, 1.62, 1.1], at: [-2.62, 1.52, -0.32], mm: 48 }], fstop: 4 }, (f) => {
  shade.from = f(2); shade.full = f(15); shade.end = f(56.9); cue(f(2), 'gelap', 0.9);
  J.pose(f(-0.5), { ...flat, ...free, x: -2.6, y: 0, z: 0.02, yaw: -62, hip: 0.965, A: [1.0, 0.1, 0.05], bend: -8, hp: 12 }, 1, 'cut').look(f(-0.5), 'lega.2', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pose(f(-0.5), { ...flat, ...free, x: -2.55, y: 0, z: -0.72, yaw: -66, hip: 0.965, A: [1.0, 0.1, 0.05], bend: -8, hp: 12 }, 1, 'cut').look(f(-0.5), 'lega.2', 1, {}, 'cut').gaze(f(-0.5), null);
  // Dingin. Satu mata terbuka. Senyumnya kaku.
  J.kick(f(14), 'hr', 7, 9, 5).kick(f(14), 'sq', -0.04, 9, 5).look(f(18), 'silau.2', 2).pose(f(19), { hp: 2 }, 4).gaze(f(19), [-6, 1.5, 0], 0, 2).look(f(27), 'kaku.1', 2.5).pose(f(27), { bend: 0, A: [0.75, -0.2, 0.15] }, 5);
  B.kick(f(16), 'hr', -6, 9, 5).look(f(23), 'polos.2', 2).pose(f(23), { hp: 0 }, 3).gaze(f(23), [-6, 1.4, -0.4], 0, 2).look(f(28), 'senang.5', 2).pose(f(28), { R: [0.4, 0.62, 0.3], L: [0.3, -0.8, 0.1] }, 3).layer('rx', f(31), f(43), (t) => 0.22 * Math.sin(t * 1.0));
  J.look(f(37), 'takut.3', 2).pose(f(37), { hy: -52 }, 2.5).gaze(f(36), head(B), 0, 1.5).pin('R', f(40), f(56.9), (t) => B.part('R', Math.min(t, f(40))).add(v(0, -0.02 - 0.05 * Math.max(0, Math.min(8, t - f(42))), 0)), { in: 2, out: 0, space: 'world', stretch: 1.3 });
  B.pin('R', f(42), f(56.9), (t) => J.part('R', t), { in: 1, out: 0, space: 'world' }).look(f(43), 'bingung.1', 1.5).look(f(49), 'takut.1', 2); J.pose(f(46), { hy: 0 }, 3).gaze(f(46), [-6, 1.5, 0], 0, 1.5).look(f(47), 'takut.2', 2); cue(f(50), 'glek', 0.8);
});

/** Siluet para korban naik dari bawah layar dan menutupi muka Jack dan Benny: topi, jambul, penggilas adonan, ketapel. */
onLens(() => {
  const W = 1024, H2 = 800, c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = W; c.height = H2; g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'round';
  const oval = (x: number, y: number, a: number, b = a) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, Math.PI * 2); g.fill(); }, box = (x: number, y: number, w: number, h: number, r = 0.3) => { g.beginPath(); g.roundRect(x - w / 2, y, w, h, Math.min(w, h) * r); g.fill(); }, arm = (pts: number[][], w = 30) => { g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const body = (x: number, y: number, r: number) => { oval(x, y, r, r * 1.08); box(x, y + r, r * 0.9, 90, 0.1); g.beginPath(); g.roundRect(x - r * 1.75, y + r * 1.22, r * 3.5, 900, r * 0.75); g.fill(); };
  // Clara bertopi lebar, Moe dengan penggilas adonan, Hank, ayam, Rosa mengepal, Billy dengan ketapel, Doc bertopi bundar.
  body(105, 330, 52); oval(105, 296, 98, 16); box(105, 240, 84, 60);
  body(292, 262, 60); oval(292, 214, 58, 34); arm([[340, 380], [392, 330], [398, 232]]); g.save(); g.translate(402, 212); g.rotate(-0.35); box(0, -19, 128, 38, 0.5); box(0, -8, 186, 16, 0.5); g.restore();
  body(486, 250, 60); oval(486, 210, 122, 18); box(486, 132, 112, 82);
  oval(590, 440, 40, 52); for (const [x, y] of [[572, 392], [590, 382], [608, 392]]) oval(x, y, 13, 18);
  body(694, 256, 61); arm([[744, 380], [792, 340], [790, 236]]); oval(790, 224, 27);
  body(846, 384, 45); oval(846, 350, 50, 20); arm([[882, 470], [906, 420], [908, 356]], 20); arm([[884, 306], [908, 352], [934, 308]], 13);
  body(968, 286, 56); oval(968, 250, 84, 12); oval(968, 236, 54, 46);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(0.262, (0.262 * H2) / W), new T.MeshBasicMaterial({ map, color: 0x0a0c26, transparent: true, opacity: 0.5, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
}, (t) => { const a = t - shade.from; return a >= 0 && t < shade.end ? { p: v(0.002 * Math.sin(a * 0.13), -0.0075 - 0.155 * (1 - reach('snap', a / 11)) + 0.0014 * Math.sin(a * 0.31), -0.3) } : null; });

/* ═════════ Semua korban ═════════ */
export const mob: Array<[Human, number, number]> = [[M, -5.0, -0.66], [R, -5.05, 0.6], [K, -4.62, 1.2], [C, -5.55, -1.4], [N, -5.8, -0.03], [D, -5.65, 1.5]];
export const revenge = { from: 0, to: 1e9 };
const place = (h: Human, x: number, z: number, t: number, o = {}) => h.pose(t, { ...flat, ...free, x, z, y: 0, yaw: 90, hip: 0.95, stance: 0.14, ...o }, 1, 'cut');
show.shot('semua korban', 70, { cam: [{ f: 0, eye: [-1.75, 0.6, 0.5], at: [-5, 1.0, 0.04], mm: 30, via: 'out' }, { f: 42, eye: [-2.05, 0.54, 0.35], at: [-5, 1.04, 0.04], mm: 30, via: 'soft' }, { f: 70, eye: [-1.8, 0.42, 0.2], at: [-4.6, 1.05, 0.04], mm: 29 }], fstop: 8, jolts: [[48, 0.35], [58, 0.45]] }, (f) => {
  revenge.from = f(0);
  J.pose(f(-0.5), { x: 60 }, 1, 'cut'); B.pose(f(-0.5), { x: 60 }, 1, 'cut');
  for (const [h, x, z] of mob) place(h, x, z, f(-0.5));
  // Moe menepuk-nepuk gilingan. Rosa memutar payung. Billy menarik ketapel.
  M.look(f(-0.5), 'marah.4', 1, {}, 'cut').pose(f(-0.5), { L: [-0.35, -0.42, 0.55], R: [0.4, 0.05, 0.42], yaw: 78 }, 1, 'cut'); for (let n = 3; n < 46; n += 9) { M.pose(f(n), { R: [-0.12, -0.32, 0.56] }, 1.6, 'slam').pose(f(n + 2.5), { R: [0.4, 0.08, 0.42] }, 4); cue(f(n + 1.5), 'tepuk', 0.7); }
  M.look(f(20), 'marah.2', 2).look(f(40), 'licik.3', 2);
  R.look(f(-0.5), 'marah.1', 1, {}, 'cut').pose(f(-0.5), { L: [0.42, -0.6, 0.1], le: -40, R: [0.35, 0.2, 0.45], yaw: 102 }, 1, 'cut').layer('rx', f(0), f(46), (t) => 0.16 * Math.sin(t * 0.5)).layer('ry', f(0), f(46), (t) => 0.16 * Math.cos(t * 0.5)).look(f(24), 'marah.4', 2);
  K.look(f(-0.5), 'marah.1', 1, {}, 'cut').pose(f(-0.5), { L: [0.02, 0.05, 0.9], R: [-0.1, 0.06, 0.6], yaw: 108 }, 1, 'cut').pose(f(12), { R: [0.12, 0.12, 0.0], twist: -14 }, 9, 'soft').tremble(f(22), f(46), 0.7).look(f(18), 'ngeden.3', 2);
  C.look(f(-0.5), 'marah.2', 1, {}, 'cut').pose(f(-0.5), { A: [0.45, 0.12, 0.35] }, 1, 'cut').layer('ly', f(0), f(46), (t) => 0.22 * Math.sin(t * 0.8)).layer('ry', f(0), f(46), (t) => 0.22 * Math.sin(t * 0.8 + 1));
  N.look(f(-0.5), 'marah.1', 1, {}, 'cut').pose(f(-0.5), { A: [0.1, -0.3, 0.5] }, 1, 'cut').layer('hr', f(0), f(46), (t) => 9 * Math.sin(t * 0.35)).look(f(26), 'marah.2', 2);
  D.look(f(-0.5), 'marah.4', 1, {}, 'cut').pose(f(-0.5), { R: [0.3, 0.55, 0.3], L: [0.42, -0.6, 0.1], le: -40 }, 1, 'cut').layer('ry', f(0), f(46), (t) => 0.2 * Math.sin(t * 0.9));
  for (const [i, h] of [M, R, K, C, N, D].entries()) h.layer('hip', f(0), f(46), (t) => 0.02 * Math.sin(t * 0.5 + i * 1.3));
  // Ayam di depan, panglimanya. Mengais tanah, uap dari paruh, leher dipatahkan kiri kanan.
  H.pose(f(-0.5), { x: -4.25, y: 0, z: 0.02, yaw: 90, up: 0.95, brow: -1, browY: -0.6, lid: 0.6, comb: 1, tail: 1, W: 0.25, N: [0, 0, 0], hp: -6, hr: 0, air: 0, sq: 0 }, 1, 'cut').gaze(f(-0.5), [-2.6, 1.4, 0]);
  for (const n of [6, 13]) { H.pose(f(n), { pitch: 8, roll: 8 }, 1.5).pose(f(n + 2), { pitch: -4, roll: 8 }, 1.5, 'slam').pose(f(n + 5), { roll: 0, pitch: 0 }, 2); bursts.add('puff', f(n + 2), world(v(-4.45, 0.03, -0.05), 0), { n: 5, size: 0.05, speed: 0.4, dir: [-1.3, 0.2, 0] }); cue(f(n + 1), 'gesek', 0.7); }
  H.pose(f(24), { hr: 48, nx: 0.04 }, 1.6).pose(f(30), { hr: -48, nx: -0.04 }, 1.6).pose(f(36), { hr: 0, nx: 0 }, 2); cue(f(25), 'kretek', 1); cue(f(31), 'kretek', 1);
  for (const n of [38, 42]) for (const s of [-1, 1]) bursts.add('puff', f(n), world(v(-4.02, 0.52, 0.04 * s), 0), { n: 2, size: 0.022, speed: 0.15, dir: [0.7, 0.1, s * 1.1], life: 9 }); cue(f(38), 'uap', 0.7);
  // Selangkah maju, serempak. DUM. DUM.
  for (const [i, n] of [46, 56].entries()) { for (const [h, x] of mob) { h.pose(f(n), { hip: 0.98, x: x + 0.24 + i * 0.46 }, 2.5).pose(f(n + 2), { hip: 0.86, bend: 8 }, 1.4, 'slam').pose(f(n + 5), { hip: 0.94, bend: 4 }, 3); } H.pose(f(n), { x: -4.25 + 0.2 + i * 0.3 }, 3).kick(f(n + 2), 'sq', -0.1, 6, 3); cue(f(n + 2), 'dum', 1); for (const z of [-1, 0, 1]) bursts.add('puff', f(n + 2), world(v(-5.0 + i * 0.4, 0.03, z), 0), { n: 4, size: 0.07, speed: 0.7 }); }
});
prop(rollingPin, (t) => (t >= revenge.from - 0.5 && t < revenge.to ? { p: M.part('R', t), e: [0.3, 0, 0.9] } : null));
prop(slingshot, (t) => (t >= revenge.from - 0.5 && t < revenge.to ? { p: K.part('L', t), e: [0, Math.PI / 2, 0] } : null));
wear('billy', () => splat(0xffb81f, 0.09, 8), (t) => (t >= revenge.from - 0.5 ? { p: v(0.05, 0.2, 0.06), e: [-1.1, 0.2, 0] } : null));
for (const [who, seed] of [['clara', 2], ['hank', 3], ['doc', 6]] as const) wear(who, () => splat(0xffb81f, 0.1, seed), (t) => (t >= revenge.from - 0.5 ? { p: v(seed % 2 ? -0.09 : 0.08, 0.17, 0.1), e: [-0.85, seed % 2 ? -0.4 : 0.35, seed % 3] as V3 } : null));

/* ═════════ Glup ═════════ */
show.shot('glup', 30, { cam: [{ f: 0, eye: [-4.4, 1.62, 0.75], at: [-2.6, 1.55, -0.3], mm: 44, via: 'out' }, { f: 30, eye: [-3.95, 1.62, 0.45], at: [-2.6, 1.55, -0.32], mm: 44 }], fstop: 4 }, (f) => {
  for (const [h] of mob) h.pose(f(-0.5), { x: 60 }, 1, 'cut'); H.pose(f(-0.5), { x: 60 }, 1, 'cut');
  J.pose(f(-0.5), { ...flat, ...free, x: -2.5, y: 0, z: 0.04, yaw: -76, hip: 0.95, L: [0.25, -0.5, 0.35], R: [0.2, -0.3, 0.5] }, 1, 'cut').look(f(-0.5), 'takut.2', 1, {}, 'cut').gaze(f(-0.5), [-6, 1.2, 0], 0, 0.1);
  B.pose(f(-0.5), { ...flat, ...free, x: -2.5, y: 0, z: -0.64, yaw: -74, hip: 0.95, A: [0.25, -0.5, 0.35] }, 1, 'cut').look(f(-0.5), 'takut.1', 1, {}, 'cut').gaze(f(-0.5), [-6, 1.2, 0], 0, 0.1);
  J.look(f(3), 'syok.2', 1.5).pose(f(3), { hsq: 0.12, hip: 0.99 }, 2, 'pop').kick(f(3), 'hat', 0.12, 3, 5); B.look(f(4), 'syok.1', 1.5).pose(f(4), { hsq: 0.12, hip: 0.99 }, 2, 'pop').kick(f(4), 'hat', 0.12, 3, 5);
  // Kuncinya cepat-cepat disembunyikan di balik punggung. Tangan satunya melambai manis.
  J.look(f(9), 'kaku.2', 2).pose(f(9), { hsq: 0, R: [0.1, -0.5, -0.42], L: [0.42, 0.42, 0.35] }, 3).layer('lx', f(11), f(20), (t) => 0.2 * Math.sin(t * 1.3)); B.look(f(12), 'kaku.1', 2).pose(f(12), { hsq: 0 }, 3); cue(f(12), 'glek', 1);
  J.pose(f(20), { hy: -46 }, 2).gaze(f(19), head(B), 0, 1.5); B.pose(f(20.5), { hy: 46 }, 2).gaze(f(19.5), head(J), 0, 1.5);
  J.look(f(24), 'teriak.2', 1.5).pose(f(24), { hy: 0, A: [0.5, 0.7, 0.2], hsq: 0.1 }, 2, 'pop'); B.look(f(24.5), 'teriak.2', 1.5).pose(f(24.5), { hy: 0, A: [0.5, 0.7, 0.2], hsq: 0.1 }, 2, 'pop'); cue(f(24), 'jerit', 0.9);
});
