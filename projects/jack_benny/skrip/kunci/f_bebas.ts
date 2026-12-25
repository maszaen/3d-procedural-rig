/** Kunci · babak 6: gembok terbuka, menghirup kebebasan, dan semua yang tadi kena ulah mereka sudah menunggu. */
import * as T from 'three';
import { JAIL } from 'rigmo/assets/jailWagon';
import { heart, padlock, rollingPin, slingshot, splat } from 'rigmo/assets/slapstick';
import { Channel, reach } from 'rigmo/sim/acting/curve';
import type { Human, V3 } from 'rigmo/sim/acting/human';
import { calm } from 'rigmo/sim/acting/show';
import { F, beat, benny as B, billy as K, bursts, clara as C, cue, doc as D, hank as N, hen as H, jack as J, moe as M, on, onLens, prop, queue, rock, rosa as R, say, secs, show, v, wear, world } from './panggung';
import { head } from './a_buka';
import { flat } from './b_tangan';

const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const free = { spin: 0, tumble: 0, turn: 0, air: 0, lw: 0, rw: 0 };
/** Sudut pintu belakang: 0 tertutup, positif membuka ke luar menjauhi penonton. */
export const door = new Channel(0);
export const lock = { insert: 0, open: 0, drop: 0, back: 0 };
const LOCK = v(JAIL.lock[0], JAIL.lock[1], JAIL.lock[2] - 0.02);

/* ═════════ Klik ═════════ */
// Ayo... ayo... Tidak mau. Diputar lagi. KLIK. Benny mau duluan. "Yang ganteng duluan." Pintunya ditendang.
const IN = 11, STUCK = 17, CLICK = 37, FIRST = CLICK + 15, PALM = on(FIRST, 'b_duluan', 3) + 3, HANDSOME = PALM + 6, KICK = HANDSOME + beat(secs('j_ganteng')) + 9, GATE = KICK + 13;
show.shot('klik', GATE, { fstop: 5.6, jolts: [[KICK, 0.35]], cam: [{ f: 0, eye: [-3.4, 2.26, 0.42], at: [-1.0, 2.29, 0.08], mm: 42, via: 'line' }, { f: IN - 2, mm: 44, via: 'soft' }, { f: IN + 6, eye: [-3.1, 2.2, 0.5], at: [-1.24, 2.08, 0.28], mm: 66, via: 'line' }, { f: CLICK, mm: 72, via: 'soft' }, { f: CLICK + 6, eye: [-3.4, 2.26, 0.34], at: [-0.95, 2.32, -0.05], mm: 41, via: 'line' }, { f: PALM - 3, mm: 42, via: 'soft' }, { f: HANDSOME + 8, eye: [-3.3, 2.28, 0.3], at: [-0.82, 2.34, 0.0], mm: 48, via: 'soft' }, { f: KICK - 5, mm: 49, via: 'soft' }, { f: KICK + 7, eye: [-4.9, 1.5, 1.7], at: [-1.2, 2.05, 0.0], mm: 40, via: 'soft' }, { f: GATE, mm: 39, via: 'line' }] }, (f) => {
  J.pose(f(-0.5), { ...flat, ...free, x: -0.93, z: 0.12, y: F, yaw: -92, hip: 0.93, bend: 8, hy: 8, L: [0.3, -0.62, 0.25] }, 1, 'cut').look(f(-0.5), 'ngeden.3', 1, {}, 'cut').gaze(f(-0.5), () => LOCK, 0.12, 0.1);
  B.pose(f(-0.5), { ...flat, ...free, x: -0.8, z: -0.42, y: F, yaw: -84, hip: 0.95, A: [-0.16, -0.1, 0.42], hy: 12 }, 1, 'cut').look(f(-0.5), 'kagum.1', 1, {}, 'cut').gaze(f(-0.5), () => LOCK, 0.2, 0.1).fidget(f(0), f(CLICK), 1.2);
  H.pose(f(-0.5), { x: 60 }, 1, 'cut');
  say(f(2), 'j_ayo', { nod: 0.4 }); J.pin('R', f(-0.5), f(CLICK + 4), (t) => LOCK.clone().add(v(-0.13 + 0.07 * ease(f(IN - 2), f(IN + 2), t), -0.01, 0.02)), { in: 0, out: 2, stretch: 1.4 });
  lock.insert = f(IN); cue(f(IN), 'cekrek', 0.8);
  J.look(f(STUCK - 1), 'ngeden.2', 1.5).kick(f(STUCK), 'twist', 8, 6, 4).look(f(STUCK + 5), 'selidik.3', 1.5).kick(f(STUCK + 8), 'twist', -8, 6, 4).look(f(CLICK - 6), 'ngeden.1', 1.5); cue(f(STUCK), 'gemerincing', 0.5); cue(f(STUCK + 8), 'gemerincing', 0.5); B.look(f(STUCK + 1), 'takut.1', 1.5).look(f(CLICK - 7), 'takut.3', 2); lock.open = f(CLICK); cue(f(CLICK), 'klik', 1);
  J.look(f(CLICK + 2), 'senang.2', 1.5).pose(f(CLICK + 2), { hsq: 0.06, bend: 2 }, 3, 'pop'); B.look(f(CLICK + 3), 'senang.3', 1.5).pose(f(CLICK + 3), { A: [0.4, 0.8, 0.2], hsq: 0.08 }, 2.5, 'pop').hop(f(CLICK + 4), 7, 0.15);
  lock.drop = f(CLICK + 6); cue(f(CLICK + 14), 'gedebuk', 0.6);
  // Benny mau keluar duluan. Telapak Jack mendarat di mukanya.
  say(f(FIRST), 'b_duluan', { nod: 0.7 }); B.look(f(FIRST), 'senang.1', 2).pose(f(FIRST - 1), { A: [0.2, 0.4, 0.5], hsq: 0 }, 4).pose(f(FIRST + 9), { x: -0.97, z: -0.3, yaw: -88, A: [0.12, 0.0, 0.75], lean: 5 }, 9);
  J.look(f(FIRST + 3), 'sadar.3', 1.5).gaze(f(FIRST + 2), head(B), 0.2, 2).look(f(PALM - 5), 'kesal.1', 1.5).pose(f(PALM - 5), { yaw: -122, hy: 0, hsq: 0 }, 4);
  J.pin('L', f(PALM - 1.5), f(HANDSOME + 13), (t) => B.part('head', t, [0, -0.02, 0.19]), { in: 1.6, out: 3, space: 'world', stretch: 1.25 }); cue(f(PALM), 'tepuk', 0.9);
  B.pose(f(PALM), { x: -0.55, z: -0.42, lean: -12, hp: 14, hsq: -0.18, A: [0.6, 0.2, 0.3] }, 4).look(f(PALM), 'sakit.5', 1).pose(f(HANDSOME + 14), { lean: 0, hp: 0, hsq: 0, A: [0.2, -0.85, 0.15] }, 5).look(f(HANDSOME + 13), 'kesal.3', 2);
  // Yang ganteng duluan. Bandana dirapikan, pintu ditendang. Pintunya balik, ditahan pakai satu tangan. Santai.
  say(f(HANDSOME), 'j_ganteng', { nod: 0.6 }); J.look(f(HANDSOME), 'licik.1', 2).pose(f(HANDSOME + 14), { x: -0.72, z: 0.04, yaw: -90, hy: 0, bend: -4, hip: 0.97, L: [-0.32, 0.0, 0.3], R: [0.32, -0.72, 0.15] }, 5).look(f(HANDSOME + 12), 'licik.4', 2).gaze(f(HANDSOME + 6), null).kick(f(HANDSOME + 20), 'hy', 9, 4, 6).kick(f(HANDSOME + 27), 'hy', -9, 4, 6);
  J.pose(f(KICK - 4), { RF: [0.02, -0.55, 0.45], lean: -10 }, 3.5).pose(f(KICK), { RF: [0.0, -0.32, 0.98], lean: -16, A: [0.6, -0.3, -0.2] }, 1.6, 'slam').look(f(KICK - 3), 'marah.3', 1.2).plant(f(KICK + 5), 3).pose(f(KICK + 5), { lean: 0, A: [0.35, -0.7, 0.1] }, 4).look(f(KICK + 5), 'licik.1', 2);
  B.look(f(KICK + 1), 'sadar.3', 1.5).look(f(KICK + 7), 'senang.2', 2);
  door.to(f(KICK), 150, 5, 'slam'); door.to(f(KICK + 5.5), 104, 7, 'snap'); cue(f(KICK), 'tendang', 1); cue(f(KICK + 1), 'derit pintu', 0.7); rock(f(KICK), -0.5);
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
// Benny terbang melewati Jack dan mendarat jauh dari tangga. Tanahnya dicium. Jack memakainya sebagai keset.
const AIRY = 3, LEAP = AIRY + beat(secs('j_udara')) + 4, FLY = 15, FLOP = LEAP + FLY, SOIL = FLOP + 9, MUAH = [1, 4, 5].map((n) => on(SOIL, 'b_tanah', n)), MAT = SOIL + beat(secs('b_tanah')) - 3, WIPE = [6, 13, 20].map((n) => MAT + n), THANKS = MAT + 10, OFFMAT = on(THANKS, 'j_keset', 1) + 4, OY = OFFMAT + 10, PARTY = OY + beat(secs('b_hei')) + 9, BLISS = PARTY + 42, FREEDOM = BLISS + 14;
show.shot('kebebasan', FREEDOM, { join: true, fstop: 8, jolts: [[FLOP, 0.55], [MAT, 0.25]], cam: [{ f: 0 }, { f: 9, eye: [-5.7, 1.0, 2.9], at: [-1.75, 2.05, 0], mm: 35, via: 'soft' }, { f: LEAP - 1, eye: [-5.8, 1.0, 2.9], at: [-1.85, 2.0, 0], mm: 36, via: 'line' }, { f: FLOP, eye: [-6.0, 1.0, 2.9], at: [-3.15, 1.1, 0], mm: 31, via: 'soft' }, { f: SOIL + 8, eye: [-5.95, 0.8, 2.55], at: [-3.6, 0.72, 0], mm: 40, via: 'soft' }, { f: MAT - 38, mm: 42, via: 'soft' }, { f: MAT - 26, eye: [-6.0, 0.95, 2.8], at: [-2.9, 1.16, 0], mm: 31, via: 'soft' }, { f: MAT, eye: [-6.15, 0.95, 2.9], at: [-3.35, 1.2, 0], mm: 30, via: 'soft' }, { f: OFFMAT, eye: [-6.0, 0.95, 2.75], at: [-3.35, 1.18, 0.05], mm: 31, via: 'soft' }, { f: OY + 2, eye: [-5.9, 1.1, 2.6], at: [-3.6, 1.3, -0.1], mm: 36, via: 'soft' }, { f: BLISS - 2, eye: [-6.1, 1.25, 2.5], at: [-3.6, 1.32, -0.12], mm: 36, via: 'soft' }, { f: FREEDOM, eye: [-5.9, 1.52, 1.8], at: [-3.45, 1.5, -0.3], mm: 43, via: 'soft' }] }, (f) => {
  door.to(f(0), 118, 6, 'soft');
  const lie = { air: 1, hip: 0.17, spin: 97, bend: 2, hp: 86, y: -0.02, LF: [0.12, -0.98, 0.02] as V3, RF: [0.14, -0.96, 0.02] as V3 };
  J.pose(f(0), { ...flat, ...free, x: -1.12, z: -0.1, y: F, yaw: -76, hip: 0.96, A: [0.32, -0.55, -0.1] }, 5, 'soft').look(f(1), 'licik.4', 2).gaze(f(1), null);
  B.pose(f(0), { ...flat, ...free, x: -0.74, z: 0.27, y: F, yaw: -80, hip: 0.95, hsq: 0, A: [0.12, 0.0, 0.42] }, 6, 'soft').look(f(1), 'kagum.1', 2).gaze(f(1), [-4, 2.2, 0.4], 0.2, 2);
  cue(f(1), 'surga', 0.7);
  // Jack berdiri gagah di ambang pintu, menghirup dalam-dalam. Benny sudah tidak tahan.
  say(f(AIRY), 'j_udara', { nod: 0.5 }); J.pose(f(3), { bend: -14, hp: 16, sq: 0.07, hsq: 0.05, A: [0.5, -0.42, -0.15] }, 9, 'soft').look(f(3), 'lega.1', 2).look(f(on(AIRY, 'j_udara', 1)), 'lega.2', 2);
  for (const n of [8, 16, 24, 32]) B.hop(f(n), 6, 0.11); B.look(f(8), 'senang.2', 2).look(f(24), 'ngiler.1', 2).pose(f(LEAP - 7), { hip: 0.62, bend: 28, A: [0.25, -0.5, -0.62] }, 4).look(f(LEAP - 6), 'senang.1', 1.5);
  // AKU BEBAAAAAS! Terbang melewati Jack, mendarat perut duluan. BUK.
  say(f(LEAP - 5), 'b_bebas', { nod: 0 }); B.hop(f(LEAP), FLY, 0.94).pose(f(LEAP), { ...lie, x: -3.45, z: 0.02, yaw: -86, A: [0.14, 0.78, 0.66] }, FLY, 'line').look(f(LEAP), 'senang.3', 1.2); cue(f(LEAP), 'wus', 1);
  J.look(f(LEAP + 2), 'sadar.2', 1.2).pose(f(LEAP + 2), { sq: 0, hsq: 0, bend: 0, hp: 0, hr: -12, ox: -0.06, A: [0.6, 0.0, 0.3] }, 2.5, 'pop').kick(f(LEAP + 2), 'hat', 0.08, 3, 5).gaze(f(LEAP + 2), head(B), 0.35, 2).pose(f(LEAP + 11), { hr: 0, ox: 0, A: [0.3, -0.7, 0.1], hp: -14 }, 4);
  const down = f(FLOP);
  B.pose(down, { sq: -0.16, hsq: -0.22 }, 1, 'slam').look(down, 'sakit.5', 1).pose(down + 2.5, { sq: 0, hsq: 0, A: [0.75, 0.42, 0.2] }, 4, 'pop'); cue(down, 'buk', 1); cue(down, 'gedebuk', 0.8); J.look(down + 1, 'sakit.5', 1.5).look(down + 9, 'kesal.1', 2).look(f(SOIL + 12), 'licik.4', 2);
  for (const [x, z] of [[-3.3, 0.42], [-3.85, 0.4], [-3.5, -0.4], [-4.05, -0.2]]) bursts.add('puff', down, world(v(x, 0.05, z), 0), { n: 4, size: 0.085, speed: 1.1, up: 0.2, box: 0.1 });
  // Tanah! Muah! Aku kangen! Muah! Muah! Kakinya mengayun senang.
  say(f(SOIL), 'b_tanah', { nod: 0 }); B.look(f(SOIL - 2), 'senang.3', 2);
  B.layer('lfz', f(SOIL), f(MAT - 1), (t) => -0.42 * Math.max(0, Math.sin(t * 0.55)), { in: 1, out: 1 }).layer('rfz', f(SOIL), f(MAT - 1), (t) => -0.42 * Math.max(0, Math.sin(t * 0.55 + 3.1)), { in: 1, out: 1 });
  MUAH.forEach((n, k) => { B.pose(f(n), { hp: 44 }, 2, 'slam').look(f(n), 'tiup.1', 1).pose(f(n + 4), { hp: 90 }, 2.5, 'pop').look(f(n + 4), ['cinta.1', 'senang.1', 'cinta.1'][k], 1.2); cue(f(n + 1), 'cup', 0.9); });
  // Jack turun dengan anggun. Anak tangga terakhirnya punggung Benny.
  J.gaze(f(SOIL + 12), null).pose(f(MAT - 34), { x: -1.6, y: 0.64, yaw: -76 }, 6, 'soft').hop(f(MAT - 34), 6, 0.1); J.pose(f(MAT - 23), { x: -1.92, y: 0.32 }, 6, 'soft').hop(f(MAT - 23), 6, 0.1); cue(f(MAT - 28), 'tap', 0.7); cue(f(MAT - 17), 'tap', 0.7);
  const mat = f(MAT);
  J.pose(f(MAT - 11), { hip: 0.84, bend: 8 }, 3).hop(f(MAT - 8), 8, 0.34).pose(f(MAT - 8), { x: -3.48, y: 0.31, z: 0.02, yaw: -68, stance: 0.07, hip: 0.97, bend: 0 }, 8, 'line').pose(mat, { hip: 0.86 }, 1.5).pose(f(MAT + 3), { hip: 0.96, A: [0.3, -0.6, -0.2] }, 4); cue(mat, 'gedebuk', 0.8); cue(f(MAT - 8), 'wus', 0.6);
  B.pose(mat, { sq: -0.12, hsq: 0.12, hp: 98, A: [0.9, 0.35, 0.12] }, 1, 'slam').look(mat, 'sakit.1', 1).pose(f(MAT + 3), { hsq: 0 }, 4, 'pop').gaze(f(MAT + 3), [-4.4, 2.2, 0.8], 0, 1.5);
  // Sepatunya dibersihkan di keset. Srek, srek, srek. Makasih, Keset.
  J.look(f(MAT + 3), 'licik.1', 1.5); say(f(THANKS), 'j_keset', { nod: 0.6 });
  WIPE.forEach((n, k) => {
    J.pose(f(n), { RF: [0.04, -0.84, 0.3], hr: 5 }, 2.6).pose(f(n + 3), { RF: [0.04, -0.86, -0.36], hr: -5 }, 2, 'slam'); cue(f(n + 2.6), 'gesek', 0.9);
    B.pose(f(n + 1), { hr: 11, hsq: -0.05 }, 2).pose(f(n + 3.4), { hr: -11, hsq: 0.06 }, 2, 'pop').look(f(n + 1), ['ngeden.1', 'sakit.2', 'kesal.3'][k], 1);
    bursts.add('puff', f(n + 3), world(v(-3.3, 0.32, 0.05), 0), { n: 3, size: 0.04, speed: 0.7, dir: [0.8, 0.3, 0] });
  });
  J.plant(f(WIPE[2] + 6), 2).look(f(OFFMAT - 5), 'licik.2', 1.5).pose(f(OFFMAT - 3), { hip: 0.86 }, 2.5).hop(f(OFFMAT), 8, 0.26).pose(f(OFFMAT), { x: -3.62, y: 0, z: 0.44, hr: 0, hip: 0.97, stance: 0.1 }, 8, 'line').pose(f(OFFMAT + 8), { hip: 0.88 }, 1.5).pose(f(OFFMAT + 10), { hip: 0.965 }, 3); cue(f(OFFMAT + 8), 'tap', 0.8);
  // Hei! Benny bangun, mau marah, lalu ingat: bebas!
  B.hop(f(OFFMAT + 2), 8, 0.3).pose(f(OFFMAT + 2), { ...flat, ...free, x: -3.7, z: -0.66, y: 0, yaw: -58, hip: 0.95, A: [0.35, -0.35, 0.3], sq: 0, hsq: 0 }, 8, 'line').look(f(OFFMAT + 4), 'marah.1', 1.5).gaze(f(OY - 2), head(J), 0.4, 1.5); say(f(OY), 'b_hei', { nod: 0.8 }); B.kick(f(OY + 2), 'ry', 0.2, 5, 6); J.gaze(f(OY + 3), head(B), 0.2, 2).look(f(OY + 5), 'polos.2', 2);
  B.look(f(PARTY - 9), 'sadar.3', 1.2).gaze(f(PARTY - 9), null).pose(f(PARTY - 8), { hsq: 0.08 }, 2, 'pop').look(f(PARTY - 5), 'senang.2', 1.5); J.gaze(f(PARTY - 4), null).look(f(PARTY - 3), 'senang.2', 2);
  // Joget berdua: tendang kiri, tendang kanan, satu ketukan satu tendangan.
  [0, 10, 20, 30].forEach((d, k) => {
    const n = PARTY + d, s = k % 2 ? 1 : -1, kick = [0.08, -0.7, 0.55] as V3;
    J.hop(f(n), 6, 0.17).pose(f(n), { [s > 0 ? 'LF' : 'RF']: kick, [s > 0 ? 'rw' : 'lw']: 0, hr: 13 * s, side: 8 * s, hip: 0.97, R: [0.5, 0.78, 0.1], L: [0.45, k % 2 ? 0.6 : -0.3, 0.15], x: -3.52, z: 0.4 }, 4, 'pop').pose(f(n + 5.8), { hip: 0.88 }, 2);
    B.hop(f(n + 0.6), 6, 0.19).pose(f(n + 0.6), { [s > 0 ? 'RF' : 'LF']: kick, [s > 0 ? 'lw' : 'rw']: 0, hr: -14 * s, side: -9 * s, hip: 0.97, A: [0.5, 0.8, 0.1], x: -3.74, z: -0.66 }, 4, 'pop').pose(f(n + 6.4), { hip: 0.86 }, 2);
    J.look(f(n), ['senang.5', 'senang.2', 'tawa.2', 'senang.3'][k], 1.3); B.look(f(n + 0.4), ['senang.3', 'tawa.1', 'senang.1', 'senang.3'][k], 1.3); cue(f(n + 7), 'tap', 0.7);
  });
  // Tangan terbentang, mata terpejam. Aaah.
  J.plant(f(BLISS), 3).pose(f(BLISS), { x: -3.45, z: 0.06, yaw: -62, hip: 0.965, hr: 0, side: 0, L: [1.0, 0.18, 0.05], R: [0.42, 0.88, 0.1], bend: -13, hp: 20, sq: 0.05 }, 6).look(f(BLISS), 'lega.1', 2).look(f(BLISS + 9), 'lega.2', 2.5).pose(f(BLISS + 9), { sq: 0, bend: -8, hp: 12, L: [1.0, 0.1, 0.05], R: [0.42, 0.8, 0.1] }, 6, 'soft');
  B.plant(f(BLISS + 1), 3).pose(f(BLISS + 1), { x: -3.4, z: -0.72, yaw: -66, hip: 0.965, hr: 0, side: 0, A: [1.0, 0.26, 0.05], bend: -12, hp: 20, sq: 0.05 }, 6).look(f(BLISS + 1), 'lega.1', 2).look(f(BLISS + 10), 'lega.2', 2.5).pose(f(BLISS + 10), { sq: 0, bend: -8, hp: 12, A: [1.0, 0.1, 0.05] }, 6, 'soft');
  cue(f(BLISS), 'hirup', 0.7); cue(f(BLISS + 9), 'helaan', 0.7);
  /** Hati kecil dari tiap ciuman ke tanah. */
  MUAH.forEach((n, i) => prop(() => heart(), (t) => { const a = t - f(n) - 1, u = a / 20; return u < 0 || u > 1 ? null : { p: world(v(-4.15 + 0.04 * Math.sin(a * 0.4 + i) - 0.05 * i, 0.3 + 0.55 * u, 0.12 - 0.12 * i), t), s: 0.05 * Math.min(1, u * 6) * (u > 0.7 ? (1 - u) * 3.3 : 1), e: [0, -1.0, 0.25 * Math.sin(a * 0.45)] }; }));
});

/* ═════════ Bayangan ═════════ */
/** `end` = siluet di layar turun lagi, `to` = saat gerombolannya bubar mengejar. */
export const shade = { from: 0, full: 0, end: 0, to: 0 };
const CLOUDY = 27, NOTCLOUD = CLOUDY + beat(secs('b_mendung')) + 6, REALIZE = on(NOTCLOUD, 'j_awan', 1), DREAD = NOTCLOUD + beat(secs('j_awan')) + 14;
show.shot('bayangan', DREAD, { join: true, fstop: 4, cam: [{ f: 0 }, { f: 20, eye: [-5.75, 1.6, 1.35], at: [-3.45, 1.52, -0.3], mm: 46, via: 'line' }, { f: REALIZE, eye: [-5.6, 1.62, 1.15], at: [-3.44, 1.53, -0.3], mm: 48, via: 'soft' }, { f: DREAD - 2, eye: [-5.45, 1.62, 1.0], mm: 50, via: 'soft' }] }, (f) => {
  shade.from = f(4); shade.full = f(20); shade.end = f(DREAD + 3); cue(f(4), 'gelap', 0.9);
  // Dingin. Satu mata terbuka.
  J.kick(f(18), 'hr', 7, 9, 5).kick(f(18), 'sq', -0.04, 9, 5); B.kick(f(20), 'hr', -6, 9, 5).look(f(23), 'silau.2', 2).pose(f(23), { hp: 2 }, 4).gaze(f(23), [-3.6, 4.4, 0.2], 0.1, 3);
  say(f(CLOUDY), 'b_mendung', { nod: 0.4 }); B.look(f(CLOUDY + 3), 'polos.2', 2);
  J.look(f(CLOUDY + 14), 'silau.2', 2).pose(f(CLOUDY + 14), { hp: 2 }, 5).gaze(f(CLOUDY + 14), [-7.6, 1.6, 0], 0, 2);
  // Itu... bukan awan, Ben. Senyumnya kaku.
  say(f(NOTCLOUD), 'j_awan', { nod: 0.3 }); J.look(f(NOTCLOUD), 'sadar.3', 2).look(f(REALIZE + 4), 'kaku.1', 2.5).pose(f(REALIZE), { bend: 0, L: [0.75, -0.2, 0.15], R: [0.3, -0.62, 0.2] }, 6);
  B.gaze(f(REALIZE), [-7.6, 1.5, -0.4], 0, 2).pose(f(REALIZE), { hp: 0 }, 4).look(f(REALIZE + 5), 'bingung.1', 1.5).look(f(on(NOTCLOUD, 'j_awan', 3)), 'takut.1', 2).pose(f(on(NOTCLOUD, 'j_awan', 3)), { A: [0.4, -0.4, 0.3], bend: 0 }, 5); J.look(f(DREAD - 11), 'takut.3', 2); cue(f(DREAD - 8), 'glek', 0.9); J.kick(f(DREAD - 8), 'hsq', 0.06, 5, 3); B.kick(f(DREAD - 7), 'hsq', 0.06, 5, 3);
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
}, (t) => { const a = t - shade.from; return a >= 0 && t < shade.end ? { p: v(0.002 * Math.sin(a * 0.13), -0.0075 - 0.155 * (1 - reach('snap', a / 15)) - 0.19 * ease(shade.end - 7, shade.end, t) + 0.0014 * Math.sin(a * 0.31), -0.3) } : null; });

/* ═════════ Semua korban ═════════ */
export const mob: Array<[Human, number, number]> = [[M, -7.3, -0.66], [R, -7.35, 0.6], [K, -6.92, 1.2], [C, -7.85, -1.4], [N, -8.1, -0.03], [D, -7.95, 1.5]];
export const revenge = { from: 0, to: 1e9 };
const place = (h: Human, x: number, z: number, t: number, o = {}) => h.pose(t, { ...flat, ...free, x, z, y: 0, yaw: 90, hip: 0.95, stance: 0.14, ...o }, 1, 'cut');
// Kamera berputar ke belakang. Paiku. Rambutku. Permenku. Lalu panglimanya.
const [paiAt, hairAt, candyAt2, warAt] = queue(17, ['m_paiku', 7], ['r_rambutku', 7], ['k_permenku', 9]), CRICK = [warAt + 9, warAt + 18], DUM = [warAt + 36, warAt + 50], MOB = DUM[1] + 12;
/** Titik lewat saat kamera berputar setengah lingkaran, supaya arahnya lewat pasar. */
const AROUND: V3 = [-5.7, 1.4, -3.4];
show.shot('semua korban', MOB, { join: true, fstop: 8, jolts: [[DUM[0] + 2, 0.35], [DUM[1] + 2, 0.45]], cam: [{ f: 0 }, { f: 5, eye: [-5.3, 1.5, 0.9], at: AROUND, mm: 42, via: 'line' }, { f: 11, eye: [-4.75, 1.2, 0.5], at: [-7.4, 1.18, 0.05], mm: 33, via: 'line' }, { f: paiAt - 3, mm: 33, via: 'soft' }, { f: paiAt + 1, at: calm(head(M), 3), mm: 74, via: 'line' }, { f: hairAt - 5, mm: 76, via: 'soft' }, { f: hairAt, at: calm(head(R), 3), mm: 74, via: 'line' }, { f: candyAt2 - 5, mm: 76, via: 'soft' }, { f: candyAt2, at: calm(head(K), 3), mm: 74, via: 'line' }, { f: warAt - 6, mm: 76, via: 'soft' }, { f: warAt, eye: [-4.75, 0.9, 0.4], at: [-6.5, 0.52, 0.02], mm: 62, via: 'line' }, { f: DUM[0] - 6, mm: 66, via: 'soft' }, { f: DUM[0] + 1, eye: [-4.6, 0.62, 0.4], at: [-7.2, 1.08, 0.05], mm: 31, via: 'line' }, { f: MOB, eye: [-4.5, 0.55, 0.3], at: [-7.0, 1.1, 0.05], mm: 31 }] }, (f) => {
  revenge.from = f(0);
  for (const [h, x, z] of mob) place(h, x, z, f(-0.5));
  say(f(paiAt), 'm_paiku', { nod: 0.6 }); say(f(hairAt), 'r_rambutku', { nod: 0.6 }); say(f(candyAt2), 'k_permenku', { nod: 0.6 }); const ACT = DUM[0];
  // Moe menepuk-nepuk gilingan. Rosa memutar tangan. Billy menarik ketapel.
  M.look(f(-0.5), 'marah.4', 1, {}, 'cut').pose(f(-0.5), { L: [-0.35, -0.42, 0.55], R: [0.4, 0.05, 0.42], yaw: 78 }, 1, 'cut'); for (let n = 3; n < ACT - 6; n += 14) { M.pose(f(n), { R: [-0.12, -0.32, 0.56] }, 2.2, 'slam').pose(f(n + 4), { R: [0.4, 0.08, 0.42] }, 6); cue(f(n + 2), 'tepuk', 0.7); }
  M.look(f(paiAt), 'marah.1', 2).look(f(hairAt), 'marah.2', 2).look(f(ACT - 8), 'licik.3', 2);
  R.look(f(-0.5), 'marah.1', 1, {}, 'cut').pose(f(-0.5), { L: [0.42, -0.6, 0.1], le: -40, R: [0.35, 0.2, 0.45], yaw: 102 }, 1, 'cut').layer('rx', f(0), f(ACT), (t) => 0.16 * Math.sin(t * 0.35)).layer('ry', f(0), f(ACT), (t) => 0.16 * Math.cos(t * 0.35)).look(f(hairAt), 'marah.3', 2).look(f(candyAt2), 'marah.4', 2);
  K.look(f(-0.5), 'marah.1', 1, {}, 'cut').pose(f(-0.5), { L: [0.02, 0.05, 0.9], R: [-0.1, 0.06, 0.6], yaw: 108 }, 1, 'cut').pose(f(candyAt2 - 6), { R: [0.12, 0.12, 0.0], twist: -14 }, 14, 'soft').tremble(f(candyAt2 + 8), f(ACT), 0.7).look(f(candyAt2 - 4), 'marah.4', 2).look(f(warAt), 'ngeden.3', 2); cue(f(candyAt2 - 4), 'karet tarik', 0.6);
  C.look(f(-0.5), 'marah.2', 1, {}, 'cut').pose(f(-0.5), { A: [0.45, 0.12, 0.35] }, 1, 'cut').layer('ly', f(0), f(ACT), (t) => 0.22 * Math.sin(t * 0.55)).layer('ry', f(0), f(ACT), (t) => 0.22 * Math.sin(t * 0.55 + 1));
  N.look(f(-0.5), 'marah.1', 1, {}, 'cut').pose(f(-0.5), { A: [0.1, -0.3, 0.5] }, 1, 'cut').layer('hr', f(0), f(ACT), (t) => 9 * Math.sin(t * 0.25)).look(f(hairAt), 'marah.2', 2);
  D.look(f(-0.5), 'marah.4', 1, {}, 'cut').pose(f(-0.5), { R: [0.3, 0.55, 0.3], L: [0.42, -0.6, 0.1], le: -40 }, 1, 'cut').layer('ry', f(0), f(ACT), (t) => 0.2 * Math.sin(t * 0.6));
  for (const [i, h] of [M, R, K, C, N, D].entries()) h.layer('hip', f(0), f(ACT), (t) => 0.02 * Math.sin(t * 0.36 + i * 1.3));
  // Ayam di depan, panglimanya. Mengais tanah, leher dipatahkan kiri kanan, uap dari paruh.
  H.pose(f(-0.5), { x: -6.5, y: 0, z: 0.02, yaw: 90, up: 0.95, brow: -1, browY: -0.6, lid: 0.6, comb: 1, tail: 1, W: 0.25, N: [0, 0, 0], hp: -6, hr: 0, air: 0, sq: 0 }, 1, 'cut').gaze(f(-0.5), [-3.6, 1.4, 0]);
  for (const n of [4, warAt - 1]) { H.pose(f(n), { pitch: 8, roll: 8 }, 2).pose(f(n + 3), { pitch: -4, roll: 8 }, 2, 'slam').pose(f(n + 7), { roll: 0, pitch: 0 }, 3); bursts.add('puff', f(n + 3), world(v(-6.7, 0.03, -0.05), 0), { n: 5, size: 0.05, speed: 0.4, dir: [-1.3, 0.2, 0] }); cue(f(n + 2), 'gesek', 0.7); }
  cue(f(warAt - 1), 'petok galak', 0.9); H.pose(f(CRICK[0]), { hr: 48, nx: 0.04 }, 2).pose(f(CRICK[1]), { hr: -48, nx: -0.04 }, 2).pose(f(CRICK[1] + 8), { hr: 0, nx: 0 }, 3); for (const n of CRICK) cue(f(n + 1), 'kretek', 1);
  for (const n of [CRICK[1] + 9, CRICK[1] + 14]) for (const s of [-1, 1]) bursts.add('puff', f(n), world(v(-6.27, 0.52, 0.04 * s), 0), { n: 2, size: 0.022, speed: 0.15, dir: [0.7, 0.1, s * 1.1], life: 12 }); cue(f(CRICK[1] + 9), 'uap', 0.7);
  // Selangkah maju, serempak. DUM. DUM.
  for (const [i, n] of DUM.entries()) { for (const [h, x] of mob) { h.pose(f(n - 1), { hip: 0.98, x: x + 0.24 + i * 0.36 }, 3.5).pose(f(n + 2), { hip: 0.86, bend: 8 }, 1.6, 'slam').pose(f(n + 6), { hip: 0.94, bend: 4 }, 4); } H.pose(f(n - 1), { x: -6.5 + 0.2 + i * 0.26 }, 4).kick(f(n + 2), 'sq', -0.1, 6, 3); cue(f(n + 2), 'dum', 1); for (const z of [-1, 0, 1]) bursts.add('puff', f(n + 2), world(v(-7.2 + i * 0.3, 0.03, z), 0), { n: 4, size: 0.07, speed: 0.7 }); }
  // Jack dan Benny, di balik kamera, menunggu gilirannya.
  J.pose(f(12), { ...flat, ...free, x: -3.42, y: 0, z: 0.1, yaw: -80, hip: 0.95, L: [0.25, -0.5, 0.35], R: [0.2, -0.3, 0.5] }, 4).look(f(12), 'kaku.2', 2).gaze(f(12), [-7.4, 1.2, 0], 0, 2);
  B.pose(f(12), { ...flat, ...free, x: -3.42, y: 0, z: -0.66, yaw: -78, hip: 0.95, A: [0.25, -0.5, 0.35] }, 4).look(f(12), 'takut.1', 2).gaze(f(12), [-7.4, 1.2, 0], 0, 2);
});
prop(rollingPin, (t) => (t >= revenge.from - 0.5 && t < revenge.to ? { p: M.part('R', t), e: [0.3, 0, 0.9] } : null));
prop(slingshot, (t) => (t >= revenge.from - 0.5 && t < revenge.to ? { p: K.part('L', t), e: [0, Math.PI / 2, 0] } : null));
wear('billy', () => splat(0xffb81f, 0.09, 8), (t) => (t >= revenge.from - 0.5 ? { p: v(0.05, 0.2, 0.06), e: [-1.1, 0.2, 0] } : null));
for (const [who, seed] of [['clara', 2], ['hank', 3], ['doc', 6]] as const) wear(who, () => splat(0xffb81f, 0.1, seed), (t) => (t >= revenge.from - 0.5 ? { p: v(seed % 2 ? -0.09 : 0.08, 0.17, 0.1), e: [-0.85, seed % 2 ? -0.4 : 0.35, seed % 3] as V3 } : null));

/* ═════════ Glup ═════════ */
// Kamera berputar balik. Hai... Halo... Kuncinya disembunyikan. Saling lihat. LARIIII!
const [hiAt, helloAt, stareAt] = queue(12, ['j_hai', 4], ['b_halo', 0]), PEEK = stareAt + 4, RUN = PEEK + 12, GLUP = RUN + 21;
show.shot('glup', GLUP, { join: true, fstop: 4, cam: [{ f: 0 }, { f: 4, eye: [-5.0, 1.2, 0.6], at: AROUND, mm: 38, via: 'line' }, { f: 9, eye: [-5.5, 1.62, 1.0], at: [-3.42, 1.55, -0.28], mm: 45, via: 'line' }, { f: PEEK, mm: 48, via: 'soft' }, { f: RUN - 1, eye: [-5.3, 1.62, 0.85], mm: 47, via: 'line' }, { f: RUN + 6, eye: [-5.6, 1.6, 1.0], at: [-3.42, 1.6, -0.28], mm: 40, via: 'soft' }, { f: GLUP, mm: 40 }] }, (f) => {
  for (const [h] of mob) h.pose(f(10), { x: 60 }, 1, 'cut'); H.pose(f(10), { x: 60 }, 1, 'cut');
  J.look(f(5), 'syok.2', 1.5).pose(f(5), { hsq: 0.1, hip: 0.99 }, 2, 'pop').kick(f(5), 'hat', 0.1, 3, 5); B.look(f(5.5), 'syok.1', 1.5).pose(f(5.5), { hsq: 0.1, hip: 0.99 }, 2, 'pop').kick(f(5.5), 'hat', 0.1, 3, 5);
  // Kuncinya cepat-cepat disembunyikan di balik punggung. Tangan satunya melambai manis.
  say(f(hiAt), 'j_hai', { nod: 0.4 }); J.look(f(hiAt - 1), 'kaku.2', 2).pose(f(hiAt - 1), { hsq: 0, R: [0.1, -0.5, -0.42], L: [0.42, 0.42, 0.35] }, 4).layer('lx', f(hiAt + 1), f(PEEK), (t) => 0.2 * Math.sin(t * 0.85)); B.look(f(hiAt + 2), 'kaku.1', 2).pose(f(hiAt), { hsq: 0 }, 3);
  say(f(helloAt), 'b_halo', { nod: 0.4 }); B.pose(f(helloAt - 1), { R: [0.42, 0.45, 0.35] }, 4).layer('rx', f(helloAt), f(PEEK), (t) => 0.2 * Math.sin(t * 0.95)); cue(f(PEEK - 5), 'glek', 1);
  J.pose(f(PEEK), { hy: -46 }, 3).gaze(f(PEEK - 1), head(B), 0, 2).look(f(PEEK), 'takut.3', 2); B.pose(f(PEEK + 1), { hy: 46 }, 3).gaze(f(PEEK), head(J), 0, 2).look(f(PEEK + 1), 'takut.3', 2);
  say(f(RUN), 'j_lari', { nod: 0 }); J.look(f(RUN), 'teriak.2', 1.5).pose(f(RUN), { hy: 0, A: [0.5, 0.7, 0.2], hsq: 0.1 }, 2, 'pop').gaze(f(RUN), null); B.look(f(RUN + 1), 'teriak.2', 1.5).pose(f(RUN + 1), { hy: 0, A: [0.5, 0.7, 0.2], hsq: 0.1 }, 2, 'pop').gaze(f(RUN + 1), null); cue(f(RUN), 'jerit', 0.5);
  // Berbalik dan tancap gas ke luar layar.
  J.pose(f(RUN + 9), { yaw: 30, x: -3.2, z: 0.7, lean: 14, hsq: 0, A: [0.34, -0.4, 0.4] }, 6).pose(f(RUN + 13), { x: -2.0, z: 3.4 }, 9, 'line'); B.pose(f(RUN + 10), { yaw: 30, x: -3.2, z: 0.0, lean: 14, hsq: 0, A: [0.34, -0.4, 0.4] }, 6).pose(f(RUN + 14), { x: -2.1, z: 3.0 }, 9, 'line');
});
