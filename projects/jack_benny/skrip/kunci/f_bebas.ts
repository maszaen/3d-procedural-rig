/** Kunci · babak 6: gembok terbuka, menghirup kebebasan, dan semua yang tadi kena ulah mereka sudah menunggu. */
import * as T from 'three';
import { JAIL } from 'rigmo/assets/jailWagon';
import { padlock, rollingPin, slingshot, splat } from 'rigmo/assets/slapstick';
import { Channel } from 'rigmo/sim/acting/curve';
import type { Human, V3 } from 'rigmo/sim/acting/human';
import { F, benny as B, billy as K, bursts, clara as C, cue, doc as D, hank as N, hen as H, jack as J, moe as M, prop, rock, rosa as R, show, v, wear, world } from './panggung';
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
show.shot('kebebasan', 104, { cam: [{ f: 0, eye: [-5.1, 0.75, 2.7], at: [-1.75, 2.0, 0], mm: 30, via: 'soft' }, { f: 56, eye: [-5.4, 0.8, 2.5], at: [-2.6, 1.35, 0], mm: 32, via: 'soft' }, { f: 104, eye: [-5.2, 1.0, 1.9], at: [-2.75, 1.4, 0], mm: 38 }], fstop: 5.6 }, (f) => {
  door.to(f(-0.5), 118, 1, 'cut');
  J.pose(f(-0.5), { ...flat, ...free, x: -1.12, z: 0.06, y: F, yaw: -84, hip: 0.96, A: [0.3, -0.75, 0.1] }, 1, 'cut').look(f(-0.5), 'licik.4', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pose(f(-0.5), { ...flat, ...free, x: -0.5, z: -0.12, y: F, yaw: -84, hip: 0.95, hsq: 0 }, 1, 'cut').look(f(-0.5), 'kagum.1', 1, {}, 'cut').gaze(f(-0.5), [-4, 2.4, 0], 0.2, 0.1);
  cue(f(0), 'surga', 0.9);
  // Berdiri di ambang pintu, dada membusung, lalu turun selangkah demi selangkah.
  J.pose(f(4), { bend: -12, hp: 12, sq: 0.05, A: [0.6, -0.2, 0.0] }, 9, 'soft').look(f(6), 'lega.2', 3);
  const steps: Array<[number, number, number]> = [[16, -1.6, 0.65], [27, -1.92, 0.33], [38, -2.6, 0]];
  steps.forEach(([n, x, y], i) => { J.pose(f(n), { x, y }, 9, 'soft').layer('high', f(n - 1), f(n + 9), () => 0.5); cue(f(n + 8), 'tap', 0.6); B.pose(f(n + 9), { x: x + (i === 2 ? 0.05 : 0), y, z: i === 2 ? -0.75 : -0.12 }, 9, 'soft').hop(f(n + 11), 6, 0.12); cue(f(n + 17), 'tap', 0.5); });
  B.look(f(12), 'senang.2', 3).pose(f(14), { A: [0.7, 0.1, 0.1] }, 8, 'soft').layer('ly', f(20), f(62), (t) => 0.4 * Math.sin(t * 0.5)).layer('ry', f(20), f(62), (t) => 0.4 * Math.sin(t * 0.5)).look(f(30), 'senang.3', 3);
  // Tangan terbentang, mata terpejam, menghirup udara bebas.
  J.pose(f(50), { yaw: -62, A: [1.0, 0.18, 0.05], bend: -14, hp: 22, sq: 0.06 }, 12, 'soft').look(f(50), 'lega.1', 4).pose(f(68), { sq: -0.02, hp: 14 }, 10, 'soft').look(f(68), 'lega.2', 4).layer('hr', f(52), f(104), (t) => 6 * Math.sin(t * 0.11));
  B.pose(f(58), { yaw: -66, A: [1.0, 0.3, 0.05], bend: -12, hp: 20, sq: 0.06 }, 10, 'soft').look(f(60), 'lega.1', 4).pose(f(76), { sq: -0.02, hp: 14 }, 10, 'soft').look(f(76), 'lega.2', 4).layer('hr', f(62), f(104), (t) => -7 * Math.sin(t * 0.12));
  cue(f(52), 'hirup', 0.7); cue(f(70), 'helaan', 0.7);
  bursts.add('feather', f(40), world(v(-2.6, 3.1, 0.2), 0), { n: 7, size: 0.045, speed: 0.5, up: 0.4, life: 80 });
});

/* ═════════ Bayangan ═════════ */
export const shade = { from: 0, full: 0 };
show.shot('bayangan', 66, { cam: [{ f: 0, eye: [-5.0, 1.62, 1.35], at: [-2.62, 1.5, -0.32], mm: 46, via: 'out' }, { f: 66, eye: [-4.55, 1.62, 1.1], at: [-2.62, 1.52, -0.32], mm: 48 }], fstop: 4 }, (f) => {
  shade.from = f(8); shade.full = f(24); cue(f(8), 'gelap', 0.9);
  J.pose(f(-0.5), { ...flat, ...free, x: -2.6, y: 0, z: 0.02, yaw: -62, hip: 0.965, A: [1.0, 0.1, 0.05], bend: -8, hp: 12 }, 1, 'cut').look(f(-0.5), 'lega.2', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pose(f(-0.5), { ...flat, ...free, x: -2.55, y: 0, z: -0.72, yaw: -66, hip: 0.965, A: [1.0, 0.1, 0.05], bend: -8, hp: 12 }, 1, 'cut').look(f(-0.5), 'lega.2', 1, {}, 'cut').gaze(f(-0.5), null);
  // Dingin. Satu mata terbuka. Senyumnya kaku.
  J.kick(f(24), 'hr', 5, 9, 4).look(f(28), 'silau.2', 2.5).pose(f(29), { hp: 2 }, 4).gaze(f(29), [-6, 1.5, 0], 0, 2).look(f(37), 'kaku.1', 3).pose(f(37), { bend: 0, A: [0.75, -0.2, 0.15] }, 5);
  B.look(f(33), 'polos.2', 2).pose(f(33), { hp: 0 }, 3).gaze(f(33), [-6, 1.4, -0.4], 0, 2).look(f(38), 'senang.5', 2).pose(f(38), { R: [0.4, 0.62, 0.3], L: [0.3, -0.8, 0.1] }, 3).layer('rx', f(41), f(53), (t) => 0.22 * Math.sin(t * 1.0));
  J.look(f(47), 'takut.3', 2).pose(f(47), { hy: -52 }, 2.5).gaze(f(46), head(B), 0, 1.5).pin('R', f(50), f(66), (t) => B.part('R', Math.min(t, f(50))).add(v(0, -0.02 - 0.05 * Math.max(0, Math.min(8, t - f(52))), 0)), { in: 2, space: 'world', stretch: 1.3 });
  B.pin('R', f(52), f(66), (t) => J.part('R', t), { in: 1, space: 'world' }).look(f(53), 'bingung.1', 1.5).look(f(59), 'takut.1', 2); J.pose(f(56), { hy: 0 }, 3).gaze(f(56), [-6, 1.5, 0], 0, 1.5).look(f(57), 'takut.2', 2); cue(f(60), 'glek', 0.8);
});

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
