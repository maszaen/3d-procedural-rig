/** Kunci · babak 7: kejar-kejaran keliling kereta, lalu satu-satunya tempat aman: kandangnya sendiri. */
import * as T from 'three';
import { JAIL } from 'rigmo/assets/jailWagon';
import { dizzyStars, egg, halo, pie, splat, tomato } from 'rigmo/assets/slapstick';
import type { Human, V3 } from 'rigmo/sim/acting/human';
import { F, KEY, arc, benny as B, billy as K, bursts, clara as C, cue, doc as D, hank as N, hen as H, jack as J, local, moe as M, nearBar, onLens, prop, rock, rosa as R, show, swing, v, walt as W, wear, world } from './panggung';
import { head } from './a_buka';
import { Toy } from 'rigmo/assets/toy';
import { flat } from './b_tangan';
import { run, type Way } from './lari';
import { door, lock, revenge, shade } from './f_bebas';

const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const free = { spin: 0, tumble: 0, turn: 0, air: 0, lw: 0, rw: 0 };
const henRun = (t0: number, t1: number, way: Way) => {
  const turn = (t: number) => { const [ax, az] = way(t - 0.6), [bx, bz] = way(t + 0.6); return (Math.atan2(bx - ax, bz - az) * 180) / Math.PI; };
  H.pose(t0 - 0.5, { x: way(t0)[0], z: way(t0)[1], y: 0, up: 1, lid: 0.55, brow: -1, beak: 0.6, N: [0, -0.03, 0.09], pitch: 6, comb: 1, tail: 1, air: 0, hr: 0, sq: 0, W: 0.5 }, 1, 'cut').layer('x', t0 - 0.5, t1, (t) => way(t0 - 0.5 + t)[0], true).layer('z', t0 - 0.5, t1, (t) => way(t0 - 0.5 + t)[1], true).layer('yaw', t0 - 0.5, t1, (t) => turn(t0 - 0.5 + t), true).flap(t0, t1, 7, 0.5, 0.9).pose(t1 - 0.45, { x: way(t1)[0], z: way(t1)[1], yaw: turn(t1) }, 0.01, 'line');
};

/** Letak di lintasan dari laju per frame: dijumlah sekali, lalu dibaca halus. */
const track = (len: number, speed: (t: number) => number) => { const sum = [0]; for (let i = 1; i <= len * 4 + 8; i++) sum.push(sum[i - 1] + speed((i - 0.5) / 4) / 4); return (t: number) => { const f = Math.max(0, Math.min(sum.length - 1.001, t * 4)), i = Math.floor(f); return sum[i] + (sum[i + 1] - sum[i]) * (f - i); }; };
const everyone = [M, R, K, C, N, D];

/* ═════════ Lari di tempat ═════════ */
shade.to = show.length - 0.5;
show.shot('lari di tempat', 36, { cam: [{ f: 0, eye: [-2.6, 1.05, 6.8], at: [-2.4, 0.98, 0.8], mm: 38, via: 'out' }, { f: 20, eye: [-2.5, 1.0, 6.3], at: [-2.3, 0.96, 0.8], mm: 38, via: 'soft' }, { f: 36, eye: [-1.7, 1.0, 6.6], at: [-1.0, 0.98, 0.8], mm: 36 }], near: true, fstop: 8, shake: 0.1 }, (f) => {
  // Balik badan, kakinya sudah berputar, badannya belum ke mana-mana.
  for (const [h, x, z, d] of [[J, -3.0, 1.3, 0], [B, -2.15, 1.7, 1]] as const) {
    h.pose(f(-0.5), { ...flat, ...free, x, y: 0, z, yaw: 84, hip: 0.86, lean: 6, A: [0.34, -0.4, 0.4], air: 1, LF: [0.05, -0.8, 0.1], RF: [0.05, -0.8, -0.1] }, 1, 'cut').look(f(-0.5), d ? 'teriak.1' : 'takut.2', 1, {}, 'cut').gaze(f(-0.5), null);
    const w = (k: number) => (t: number) => t * 1.35 + k * Math.PI + d, opt = { set: true, in: 1, out: 1 };
    for (const [s, k] of [['l', 0], ['r', 1]] as const) { const a = w(k); h.layer(`${s}fz`, f(0), f(20), (t) => 0.62 * Math.sin(a(t)), opt).layer(`${s}fy`, f(0), f(20), (t) => -0.66 + 0.24 * Math.cos(a(t)), opt).layer(`${s}fr`, f(0), f(20), (t) => Math.hypot(0.62 * Math.sin(a(t)), 0.66 - 0.24 * Math.cos(a(t))), opt).layer(`${s}ft`, f(0), f(20), (t) => 40 * Math.sin(a(t)), opt); }
    h.layer('ly', f(0), f(20), (t) => 0.35 * Math.sin(t * 1.35)).layer('ry', f(0), f(20), (t) => -0.35 * Math.sin(t * 1.35)).pose(f(3), { lean: 20 }, 14, 'soft').layer('hy', f(4), f(18), (t) => -34 * Math.sin((t / 14) * Math.PI));
    for (let n = 1; n < 20; n += 2) bursts.add('puff', f(n), world(v(x - 0.1, 0.05, z), 0), { n: 3, size: 0.06, speed: 0.4, dir: [-2.0, 0.4, 0] });
    run(h, f(20) + d, f(35.9), (t) => { const u = Math.max(0, t - f(20) - d); return [x + 0.5 * u + 0.012 * u * u, z]; }, { lean: 22 });
  }
  J.look(f(6), 'teriak.2', 2).look(f(20), 'ngeden.1', 1.5); B.look(f(8), 'takut.2', 2).look(f(21), 'teriak.1', 1.5); cue(f(0), 'gulung', 1); cue(f(20), 'wus', 1);
  for (const n of [20, 21.5]) bursts.add('puff', f(n), world(v(-2.8, 0.1, 1.5), 0), { n: 9, size: 0.12, speed: 1.2, dir: [-0.8, 0.4, 0] });
  // Gerombolan lewat.
  const lag: Array<[Human, number, number, 'pump' | 'fist']> = [[M, 0, 1.0, 'fist'], [R, 2.6, 1.9, 'fist'], [K, 5, 1.35, 'pump'], [C, 7, 1.8, 'pump'], [N, 9.4, 1.15, 'fist'], [D, 11.6, 1.95, 'pump']];
  for (const [h, d, z, arms] of lag) { run(h, f(0), f(35.9), (t) => [-8.6 - d * 0.32 + 0.4 * (t - f(4)), z], { arms }); h.look(f(0), arms === 'fist' ? 'marah.3' : 'marah.2', 1).gaze(f(0), null); }
  henRun(f(0), f(35.9), (t) => [-7.3 + 0.41 * (t - f(4)), 1.5]); cue(f(14), 'gerombolan', 1); cue(f(16), 'petok galak', 1);
});

/* ═════════ Keliling ═════════ */
const CX = 1.9, A = 5.4, Bz = 2.75;
/** Lintasan lonjong mengelilingi kereta dan kudanya: 0 = belakang kereta, lalu lewat depan penonton ke kanan. `s` = putaran. */
const ring = (s: number, wide = 0): [number, number] => { const a = Math.PI - s * Math.PI * 2; return [CX + (A + wide) * Math.cos(a), (Bz + wide * 0.8) * Math.sin(a)]; };
show.shot('keliling', 96, { cam: [{ f: 0, eye: [1.2, 2.3, 10.3], at: [1.2, 1.72, 0], mm: 36, via: 'out' }, { f: 50, eye: [2.9, 2.2, 9.9], at: [2.8, 1.66, 0], mm: 36, via: 'soft' }, { f: 72, eye: [3.6, 1.75, 8.3], at: [3.5, 1.4, 0.6], mm: 38, via: 'soft' }, { f: 96, eye: [0.6, 2.1, 9.6], at: [0.4, 1.6, 0], mm: 36 }], near: true, fstop: 11 }, (f) => {
  door.to(f(-0.5), 104, 1, 'cut');
  // Jack dan Benny jauh lebih cepat, sampai mereka menyusul ekor gerombolannya sendiri lalu ikut mengejar.
  const mix = (a: number, b: number, u: number) => a + (b - a) * u, bump = (t: number) => { const u = Math.min(1, Math.max(0, (t - 6) / 46)); return (0.56 * 30 * u * u * (1 - u) * (1 - u)) / 46; };
  const duo = track(96, (t) => (t < 67 ? 0.0105 + bump(t) : mix(0.0105, -0.0175, ease(67, 73, t)))), crowd = track(96, (t) => mix(0.0105, -0.0125, ease(71, 78, t)));
  run(J, f(0), f(95.9), (t) => ring(0.1 + duo(t - f(0)), 0.1), { arms: 'pump', lean: 15 }).look(f(0), 'teriak.2', 1).gaze(f(0), null); run(B, f(0), f(95.9), (t) => ring(0.065 + duo(t - f(0)), -0.25), { arms: 'up', lean: 12 }).look(f(0), 'teriak.1', 1).gaze(f(0), null);
  const crew: Array<[Human, number, 'pump' | 'fist']> = [[M, 0.06, 'fist'], [R, 0.1, 'fist'], [K, 0.138, 'pump'], [C, 0.18, 'pump'], [N, 0.222, 'fist'], [D, 0.268, 'pump']];
  for (const [h, d, arms] of crew) run(h, f(0), f(95.9), (t) => ring(-d + crowd(t - f(0)), ((d * 37) % 1) * 0.6 - 0.2), { arms }).look(f(0), 'marah.3', 1).gaze(f(0), null);
  henRun(f(0), f(95.9), (t) => ring(-0.025 + crowd(t - f(0)), 0.1));
  // Tinjunya ikut diangkat. Orang terakhir menoleh. Semua mengerem. Balik arah!
  J.look(f(48), 'marah.3', 3).pose(f(52), { R: [0.35, 0.8, 0.3] }, 3); B.look(f(50), 'marah.2', 3); for (let n = 0; n < 96; n += 4) cue(f(n), 'langkah ramai', 0.6);
  D.pose(f(58), { hy: 78, twist: 34 }, 3).look(f(60), 'selidik.2', 2).look(f(64), 'sadar.1', 1.5).pose(f(74), { hy: 0, twist: 0 }, 3).look(f(74), 'marah.3', 2); J.look(f(64), 'kaku.1', 1.5).pose(f(64), { R: [0.45, 0.5, 0.35] }, 2, 'pop').layer('rx', f(65), f(70), (t) => 0.16 * Math.sin(t * 1.4)).look(f(70), 'teriak.2', 1.5).pose(f(71), { A: [0.34, -0.5, 0.34] }, 2); B.look(f(65), 'kaku.2', 1.5).look(f(71), 'teriak.1', 1.5); cue(f(64), 'sadar', 0.9); cue(f(69), 'decit', 1); cue(f(74), 'decit', 0.8);
  for (let n = 0; n < 96; n += 3) { const [x, z] = ring(0.1 + duo(n - 1), 0); bursts.add('puff', f(n), world(v(x, 0.05, z), 0), { n: 2, size: 0.1, speed: 0.5 }); const [a, b] = ring(-0.16 + crowd(n - 1), 0); bursts.add('puff', f(n), world(v(a, 0.05, b), 0), { n: 3, size: 0.12, speed: 0.6 }); }
});

/* ═════════ Terkepung ═════════ */
const JX = -2.75, BX = -2.05;
show.shot('terkepung', 24, { cam: [{ f: 0, eye: [-2.6, 1.35, 6.9], at: [-2.1, 1.25, 0.6], mm: 31, via: 'out' }, { f: 24, eye: [-3.0, 1.4, 6.2], at: [-2.4, 1.3, 0.8], mm: 32 }], near: true, fstop: 8, shake: 0.1 }, (f) => {
  const slide = (to: number, d: number) => (t: number): [number, number] => { const u = Math.min(1, Math.max(0, (t - f(0) - d) / 14)); return [to + 5.0 * (1 - u) ** 1.7, d ? 1.66 : 1.15]; };
  for (const [h, x, d] of [[J, JX, 0], [B, BX, 1.5]] as const) {
    run(h, f(0), f(12) + d, slide(x, d), { arms: d ? 'up' : 'pump', lean: 14 }).look(f(0), d ? 'teriak.1' : 'teriak.2', 1).gaze(f(0), null);
    h.pose(f(8) + d, { lean: -16 }, 3).pose(f(12) + d, { ...flat, ...free, x, z: d ? 1.66 : 1.15, y: 0, yaw: -78, hip: 0.84, lean: -10, A: [0.6, 0.2, 0.3], swing: 1, high: 0, stance: 0.1 }, 1, 'cut').pose(f(15) + d, { lean: 0, hip: 0.94, yaw: -30, A: [0.35, 0.05, 0.4] }, 3).look(f(13) + d, 'takut.2', 1.5).gaze(f(13) + d, [-8, 1.5, 1.4], 0.8, 2);
  }
  J.gaze(f(19), [4, 1.5, 1.4], 0.8, 2).look(f(19), 'takut.1', 1.5); B.gaze(f(20), [4, 1.5, 1.4], 0.8, 2).look(f(20), 'takut.4', 1.5); cue(f(8), 'decit', 1);
  for (const n of [8, 9.5, 11]) bursts.add('puff', f(n), world(v(-2.1 - (n - 8) * 0.25, 0.05, 1.3), 0), { n: 4, size: 0.07, speed: 0.6, dir: [-1.4, 0.3, 0] });
  // Separuh gerombolan mengejar dari kanan, separuhnya lagi sudah menunggu dari kiri.
  for (const [h, x, z] of [[M, 5.2, 1.0], [R, 6.2, 1.8]] as Array<[Human, number, number]>) run(h, f(0), f(23.9), (t) => [x - 0.265 * (t - f(0)), z], { arms: 'fist' }).look(f(0), 'marah.3', 1).gaze(f(0), null);
  henRun(f(0), f(23.9), (t) => [4.3 - 0.265 * (t - f(0)), 1.4]);
  for (const [h, x, z, arms] of [[N, -11.6, 1.1, 'fist'], [C, -12.5, 1.8, 'pump'], [D, -13.4, 1.25, 'fist'], [K, -12.0, 1.95, 'pump']] as Array<[Human, number, number, 'fist']>) run(h, f(0), f(23.9), (t) => [x + 0.31 * (t - f(0)), z], { arms }).look(f(0), 'marah.2', 1).gaze(f(0), null);
  cue(f(6), 'gerombolan', 1); cue(f(10), 'petok galak', 0.9);
});

/* ═════════ Ide ═════════ */
show.shot('ide', 30, { cam: [{ f: 0, eye: [-3.15, 1.72, 4.55], at: [-2.38, 1.52, 1.2], mm: 46, via: 'out' }, { f: 30, eye: [-3.0, 1.7, 4.15], at: [-2.34, 1.54, 1.2], mm: 46 }], near: true, fstop: 4 }, (f) => {
  for (const h of everyone) h.pose(f(-0.5), { x: 60 }, 1, 'cut'); H.pose(f(-0.5), { x: 60 }, 1, 'cut');
  J.pose(f(-0.5), { x: JX + 0.08, z: 1.2, yaw: 18, hip: 0.9, L: [0.2, -0.1, 0.45], R: [0.34, -0.62, 0.2], bend: 4 }, 1, 'cut').look(f(-0.5), 'takut.1', 1, {}, 'cut').gaze(f(-0.5), [-8, 1.5, 1.6], 0.8, 0.1); B.pose(f(-0.5), { x: BX, z: 1.34, yaw: -8, hip: 0.9, A: [0.2, -0.1, 0.45], bend: 4 }, 1, 'cut').look(f(-0.5), 'takut.4', 1, {}, 'cut').gaze(f(-0.5), [-8, 1.5, 1.6], 0.8, 0.1);
  // Kanan! Kiri! Berpelukan, pasrah.
  J.gaze(f(4), [4, 1.5, 1.8], 0.8, 1.5).look(f(4), 'takut.2', 1.5); B.gaze(f(5), [4, 1.5, 1.8], 0.8, 1.5).look(f(5), 'teriak.2', 1.5); cue(f(4), 'tik', 0.4); cue(f(5), 'tik', 0.4);
  J.gaze(f(10), null).pose(f(10), { x: JX + 0.24, yaw: 48, hr: -8, hsq: -0.05 }, 2.5).look(f(10), 'sakit.5', 1.5).tremble(f(10), f(17), 1); B.gaze(f(10), null).pose(f(10), { x: BX - 0.14, yaw: -44, hr: 8, hsq: -0.05 }, 2.5).look(f(10.5), 'sakit.4', 1.5).tremble(f(10), f(20), 1);
  J.pin('L', f(11), f(19), (t) => B.part('chest', t, [0.12, 0.02, -0.12]), { in: 2, out: 2, space: 'world' }); B.pin('R', f(11), f(20), (t) => J.part('chest', t, [-0.1, -0.02, -0.12]), { in: 2, out: 2, space: 'world' }); cue(f(11), 'peluk', 0.5);
  // Satu mata Jack terbuka, melirik pintu kandang yang masih menganga. Ting!
  J.look(f(15), 'silau.2', 1.5).gaze(f(15), [-1.5, 2.0, 0.2], 0.15, 2).look(f(18), 'sadar.1', 1.2).pose(f(18), { hsq: 0.08, hip: 0.97, hr: 0, yaw: 4 }, 2, 'pop').look(f(21), 'licik.5', 1.5).pose(f(21), { yaw: -4, hsq: 0, R: [0.3, 0.9, 0.25] }, 2, 'pop'); cue(f(19), 'ide', 1);
  B.look(f(20), 'bingung.1', 1.5).gaze(f(20), head(J), 0.3, 1.5).pose(f(20), { hr: 0, hsq: 0 }, 2); J.pose(f(25), { R: [-0.35, 0.35, 0.75] }, 2, 'slam'); B.gaze(f(25), [-1.5, 2.0, 0.2], 0.7, 1.5).look(f(26), 'senang.2', 1.2).pose(f(26), { hip: 0.99 }, 2, 'pop');
});

/* ═════════ Loncat masuk ═════════ */
show.shot('loncat', 40, { cam: [{ f: 0, eye: [-6.6, 1.45, 2.95], at: [-2.1, 1.42, 0.35], mm: 29, via: 'out' }, { f: 40, eye: [-6.0, 1.55, 2.9], at: [-2.0, 1.45, 0.35], mm: 29 }], near: true, fstop: 8, shake: 0.08, jolts: [[22, 0.35], [27, 0.5]] }, (f) => {
  // Benny jadi anak tangga. Jack naik, menerkam ke dalam. Benny menyusul.
  B.pose(f(-0.5), { ...flat, ...free, x: -2.7, z: 0.7, y: 0, yaw: 140, hip: 0.9, lean: 8 }, 1, 'cut').look(f(-0.5), 'ngeden.1', 1, {}, 'cut').gaze(f(-0.5), null).pose(f(0), { x: -2.45, z: 0.08, yaw: 88, bend: 52, hip: 0.62, A: [0.12, -0.3, 0.75], lean: 0 }, 4);
  J.pose(f(-0.5), { ...flat, ...free, x: -3.3, z: 0.95, y: 0, yaw: 130, hip: 0.86, lean: 10, A: [0.3, -0.4, 0.3] }, 1, 'cut').look(f(-0.5), 'marah.3', 1, {}, 'cut').gaze(f(-0.5), null);
  J.hop(f(2), 5, 0.35).pose(f(2), { x: -2.45, z: 0.06, y: 0.72, yaw: 92, hip: 0.74, bend: 12 }, 5, 'line').look(f(4), 'teriak.2', 1.5); cue(f(7), 'boing', 0.9); B.kick(f(7), 'sq', -0.22, 6, 5).look(f(7), 'sakit.5', 1);
  J.hop(f(8), 8, 0.5).pose(f(8), { x: -0.55, z: -0.02, y: F, yaw: 88, bend: 20, lean: 30, hip: 0.8, A: [0.12, 0.45, 0.9], LF: [0.05, -0.8, -0.55], RF: [0.05, -0.75, -0.45] }, 8, 'line').pose(f(16), { ...flat, lw: 0, rw: 0, hip: 0.6, bend: 16, x: -0.4 }, 2.5).look(f(16), 'ngeden.3', 1.5); rock(f(16), 0.7); cue(f(16), 'gedebuk', 0.8);
  B.pose(f(10), { hip: 0.7, bend: 10, lean: 6 }, 2).hop(f(12), 7, 0.55).pose(f(12), { x: -0.85, z: 0.12, y: F, yaw: 88, bend: 24, lean: 26, hip: 0.8, A: [0.15, 0.4, 0.9], LF: [0.05, -0.8, -0.5], RF: [0.05, -0.8, -0.35] }, 7, 'line').look(f(12), 'teriak.1', 1.5).pose(f(19), { ...flat, lw: 0, rw: 0, hip: 0.55, bend: 16, x: -0.35, z: -0.25 }, 2.5).look(f(20), 'takut.2', 1.5); cue(f(12), 'boing', 0.8); rock(f(19), 0.7);
  // Pintu dibanting tepat di depan hidung.
  J.pose(f(17), { x: -0.8, z: 0.1, yaw: -92, hip: 0.88, bend: 4, lean: 0, A: [0.3, -0.2, 0.5] }, 3); J.pin('L', f(18), f(24), (t) => { const a = (door.at(t) * Math.PI) / 180; return v(JAIL.hinge[0] - 0.8 * Math.sin(a), F + 1.0, JAIL.hinge[2] + 0.8 * Math.cos(a)); }, { in: 2, out: 2, stretch: 2.0 });
  door.to(f(18), 0, 4, 'slam'); cue(f(22), 'banting', 1); rock(f(22), 1.1); J.look(f(18), 'marah.3', 1.2).look(f(24), 'lega.1', 1.5);
  // Dua gerombolan bertabrakan. BRUK.
  const hit = f(27), side: Array<[Human, number, number, number, number]> = [[M, 1.7, 0.72, 1, 0], [R, 2.5, 1.35, 1, 1], [N, -7.3, 0.8, -1, 0], [C, -8.1, 1.4, -1, 1], [D, -8.9, 0.95, -1, 2], [K, -7.8, 1.75, -1, 1]];
  for (const [h, x, z, s, k] of side) { const end = -2.5 + s * (0.28 + 0.34 * k); run(h, f(0), hit, (t) => [x + ((end - x) * (t - f(0))) / 27, z], { arms: k % 2 ? 'pump' : 'fist' }).look(f(0), 'marah.3', 1).gaze(f(0), null); h.pose(hit, { ...flat, ...free, swing: 1, high: 0, x: end, z, y: 0, yaw: -s * 90, lean: 10, hip: 0.86, A: [0.5, 0.5, 0.4], hsq: -0.2 }, 0.5, 'cut').look(hit, 'sakit.5', 0.8).hop(hit + 0.5, 9, 0.4 + 0.1 * k).pose(hit + 0.5, { x: end + s * (0.7 + 0.15 * k), lean: -64, hip: 0.6, hsq: 0, A: [0.7, 0.5, 0.2], LF: [0.15, -0.6, 0.6], RF: [0.1, -0.5, 0.7] }, 9, 'line'); }
  run(M, f(0), hit, (t) => [1.7 + ((-2.22 - 1.7) * (t - f(0))) / 27, 0.72], { arms: 'fist' }); henRun(f(0), hit, (t) => [0.9 - 0.118 * (t - f(0)), 1.05]); H.pose(hit, { x: -2.4, y: 1.4, z: 1.05, air: 1, beak: 1 }, 5, 'pop').flap(hit, f(39.9), 9, 0.8, 1).pose(hit + 5, { y: 0.9 }, 9, 'soft');
  cue(hit, 'tabrakan', 1); for (const q of [0, 2, 4, 6]) bursts.add('puff', hit + q, world(v(-2.5, 0.5 + 0.2 * (q % 3), 1.0), 0), { n: 9, size: 0.17, speed: 1.5, up: 0.7, box: 0.7 }); bursts.add('star', hit, world(v(-2.5, 1.5, 1.1), 0), { n: 9, size: 0.06, speed: 2.4 }).add('feather', hit, world(v(-2.5, 1.0, 1.1), 0), { n: 8, size: 0.05, speed: 1.4 });
});

/* ═════════ Kunci lagi ═════════ */
export const keyThrow = { hand: 0, from: 0, land: 0, path: null as null | ((t: number) => T.Vector3) };
show.shot('kunci lagi', 48, { cam: [{ f: 0, eye: [-4.95, 2.02, 0.42], at: [-1.0, 2.02, 0.08], mm: 44, via: 'out' }, { f: 48, eye: [-4.7, 2.0, 0.32], at: [-1.0, 2.04, 0.05], mm: 45 }], fstop: 4 }, (f) => {
  J.pose(f(-0.5), { ...flat, ...free, x: -0.93, z: 0.12, y: F, yaw: -92, hip: 0.94, bend: 6, hy: 8, L: [0.3, -0.62, 0.25] }, 1, 'cut').look(f(-0.5), 'ngeden.3', 1, {}, 'cut').gaze(f(-0.5), () => v(...JAIL.lock), 0.1, 0.1);
  B.pose(f(-0.5), { ...flat, ...free, x: -0.72, z: -0.42, y: F, yaw: -86, hip: 0.86, bend: 8, A: [-0.1, 0.05, 0.42] }, 1, 'cut').look(f(-0.5), 'takut.1', 1, {}, 'cut').gaze(f(-0.5), [-4, 1.5, 0], 0.1, 0.1);
  lock.back = f(1); J.pin('R', f(-0.5), f(14), () => v(JAIL.lock[0] - 0.06, JAIL.lock[1] - 0.01, JAIL.lock[2]), { in: 0, out: 2, stretch: 1.4 }); cue(f(2), 'cekrek', 1); cue(f(10), 'klik', 1);
  // Aman. Lidah menjulur, jari menari di telinga.
  J.look(f(12), 'lega.1', 1.5).gaze(f(12), null); B.look(f(13), 'lega.2', 1.5).pose(f(13), { hip: 0.965, bend: 0, A: [0.25, -0.8, 0.15] }, 4);
  J.look(f(18), 'licik.3', 1.5, { lick: 1.4 }).pose(f(18), { hy: 0, A: [0.34, 0.42, 0.12], bend: 10, hip: 0.9 }, 2.5, 'pop').layer('lx', f(20), f(32), (t) => 0.1 * Math.sin(t * 1.7)).layer('rx', f(20), f(32), (t) => 0.1 * Math.sin(t * 1.7)).layer('hr', f(20), f(32), (t) => 14 * Math.sin(t * 0.85)); cue(f(18), 'wee', 0.9);
  B.look(f(20), 'senang.3', 1.5, { lick: 1.4 }).pose(f(20), { A: [0.34, 0.42, 0.12], bend: 10, hip: 0.9 }, 2.5, 'pop').layer('lx', f(22), f(40), (t) => 0.1 * Math.sin(t * 1.7 + 1)).layer('rx', f(22), f(40), (t) => 0.1 * Math.sin(t * 1.7 + 1)).layer('hr', f(22), f(40), (t) => -14 * Math.sin(t * 0.85));
  // Kepala-kepala pusing muncul dari bawah layar, tangannya meraih. Tidak sampai.
  const heads: Array<[Human, number, number, number]> = [[M, -2.55, -0.82, 8], [N, -2.6, 0.98, 11], [D, -3.0, -0.12, 15]];
  for (const h of [R, C, K]) h.pose(f(-0.5), { x: 60 }, 1, 'cut'); H.pose(f(-0.5), { x: 60 }, 1, 'cut');
  for (const [h, x, z, n] of heads) { h.pose(f(-0.5), { ...flat, ...free, x, z, y: -0.75, yaw: 92, hip: 0.8, A: [0.2, -0.5, 0.3], hsq: 0 }, 1, 'cut').look(f(-0.5), 'sakit.3', 1, {}, 'cut').pose(f(n), { y: 0 }, 4, 'pop').layer('hr', f(n), f(n + 8), (t) => 16 * Math.sin(t * 0.9)).look(f(n + 8), 'marah.3', 1.5).pose(f(n + 8), { A: [0.12, 0.62, 0.8], hip: 0.98 }, 2.5, 'pop').layer('ly', f(n + 9), f(48), (t) => 0.2 * Math.sin(t * 0.9)).layer('ry', f(n + 9), f(48), (t) => 0.2 * Math.sin(t * 0.9 + 2)); cue(f(n), 'pusing', 0.6); }
  // Kunci dibuang ke belakang. Tidak dilihat ke mana.
  J.look(f(34), 'licik.4', 1.5).pose(f(34), { R: [0.3, -0.25, 0.5], L: [0.3, -0.7, 0.2], bend: 0, hip: 0.96 }, 3).look(f(40), 'licik.1', 1.5).pose(f(40), { R: [0.2, 0.85, -0.45], bend: -8, twist: -16 }, 2.2, 'slam').pose(f(43), { R: [0.3, -0.5, 0.35], twist: 0 }, 4); cue(f(41), 'wus', 0.8); keyThrow.from = f(42);
});
for (const [who, n] of [['moe', 8], ['hank', 11], ['doc', 15]] as const) wear(who, dizzyStars, (t) => { const a = t - (keyThrow.from - 42 + n); return a > 0 && a < 12 ? { p: v(0, 0.24, 0), e: [0.1, a * 0.3, 0] } : null; });

/* ═════════ Kunci terbang ═════════ */
show.shot('kunci terbang', 50, { cam: [{ f: 0, eye: [-1.4, 2.3, 8.0], at: [-0.5, 2.14, 0], mm: 33, via: 'out' }, { f: 27, eye: [-0.2, 2.35, 7.8], at: [0.8, 2.18, 0], mm: 33, via: 'soft' }, { f: 38, eye: [1.9, 2.35, 5.0], at: [1.75, 2.05, 0], mm: 38, via: 'soft' }, { f: 50, eye: [2.6, 2.05, 3.3], at: [2.1, 1.86, 0.1], mm: 42 }], near: true, fstop: 8 }, (f) => {
  keyThrow.land = f(34);
  const from = keyThrow.from, a0 = world(v(-0.72, F + 1.78, 0.35), from), a1 = world(v(-0.35, F + 2.0, 1.05), f(2)), a2 = world(v(...KEY).add(v(0, 0.02, 0)), f(34)), fly1 = arc(a0, a1, from, f(2), 0.05), fly2 = arc(a1, a2, f(2), f(34), 1.7);
  keyThrow.path = (t) => (t < f(2) ? fly1(t) : fly2(t)); const seen = (lead: number) => (t: number) => local(keyThrow.path!(Math.min(t + lead, f(34))), t);
  for (let n = 3; n < 33; n += 5) cue(f(n), 'putar kunci', 0.5); show.mark('kunci berkilau 5', f(16));
  J.pose(f(-0.5), { ...flat, ...free, x: -0.72, z: 0.3, y: F, yaw: -60, hip: 0.965, A: [-0.28, -0.42, 0.42] }, 1, 'cut').look(f(-0.5), 'licik.1', 1, {}, 'cut').gaze(f(-0.5), null); B.pose(f(-0.5), { ...flat, ...free, x: -0.1, z: 0.32, y: F, yaw: -30, hip: 0.965, A: [0.34, 0.42, 0.12] }, 1, 'cut').look(f(-0.5), 'senang.3', 1, { lick: 1.2 }, 'cut').gaze(f(-0.5), null);
  B.gaze(f(4), seen(0), 0.75, 2).look(f(5), 'kagum.1', 2).pose(f(5), { yaw: 10, A: [0.3, 0.3, 0.4], hip: 0.985 }, 4).pose(f(14), { yaw: 60 }, 12, 'soft').look(f(22), 'bingung.2', 2); J.gaze(f(8), seen(0), 0.75, 2).look(f(9), 'sadar.3', 2).pose(f(9), { yaw: 0, A: [0.25, -0.4, 0.35] }, 4).pose(f(16), { yaw: 50 }, 12, 'soft').look(f(24), 'takut.1', 2);
  // Semua kepala berputar bersama, mengikuti kuncinya.
  const spots: Array<[Human, number, number, number]> = [[M, -2.55, 1.35, 60], [R, -1.75, 2.1, 40], [K, -0.95, 1.85, 30], [N, -3.1, 0.55, 80], [C, -0.1, 2.35, 10], [D, 0.75, 1.95, -10]];
  spots.forEach(([h, x, z, yaw], i) => { h.pose(f(-0.5), { ...flat, ...free, x, z, y: 0, yaw: yaw + 20, hip: 0.96, stance: 0.13, A: [0.3, 0.3 + 0.1 * (i % 3), 0.5] }, 1, 'cut').look(f(-0.5), 'marah.2', 1, {}, 'cut').gaze(f(-0.5), [-0.4, 2.2, 0.2], 0.3, 0.1).gaze(f(1 + i * 0.4), seen(0), 0.8, 2).look(f(2 + i * 0.4), i % 2 ? 'sadar.3' : 'kagum.1', 2).pose(f(3), { yaw: yaw + 55, A: [0.2, -0.45, 0.3] }, 5).pose(f(12), { yaw: yaw + 95 }, 16, 'soft').layer('tip', f(8), f(30), (t) => 12 * Math.sin((t / 22) * Math.PI)).look(f(24), i % 2 ? 'bingung.2' : 'sadar.2', 2); });
  H.pose(f(-0.5), { x: -1.35, z: 2.6, y: 0, yaw: 60, up: 1, W: 0, beak: 0, N: [0, 0.05, 0], hr: 0, hp: 0, brow: 0, lid: 0.45, air: 0, pitch: 0 }, 1, 'cut').gaze(f(1), seen(0));
  // Mendarat tepat di pinggang Walt.
  swing.kick(f(34), 52, 1.5, 24); cue(f(34), 'ting', 1); W.look(f(35), 'senang.5', 3, { eyeOpen: 0.02, lidL: 0, lidR: 0 }).kick(f(35), 'hr', 6, 3, 6).look(f(48), 'tidur.1', 4);
});

/* ═════════ Lempar! ═════════ */
type Ammo = 'pie' | 'tomat' | 'telur';
const make = (a: Ammo) => (a === 'pie' ? pie() : a === 'tomat' ? tomato() : egg(0.042));
const squad: Array<[Human, number, number, Ammo, number]> = [[M, -0.95, 3.75, 'pie', 9], [R, 0.12, 3.8, 'tomat', 11.5], [K, 0.82, 3.42, 'telur', 7], [C, -1.85, 4.35, 'tomat', 13], [N, -0.42, 4.6, 'telur', 14.5], [D, 1.55, 4.3, 'pie', 17]];
revenge.to = show.length;
const volley = show.length;
show.shot('lempar', 27, { cam: [{ f: 0, eye: [0.0, 1.66, 0.85], at: [-0.1, 1.42, 3.9], mm: 31, via: 'out' }, { f: 27, eye: [0.0, 1.64, 1.05], at: [-0.1, 1.44, 3.9], mm: 31 }], fstop: 8, jolts: [[22, 0.5]] }, (f) => {
  J.pose(f(-0.5), { x: 60 }, 1, 'cut'); B.pose(f(-0.5), { x: 60 }, 1, 'cut');
  H.pose(f(-0.5), { x: -0.35, y: 0, z: 2.75, yaw: 180, up: 1, brow: -1, lid: 0.6, W: 0.4, beak: 0.3, N: [0, 0, 0], hp: 10, hr: 0 }, 1, 'cut').gaze(f(-0.5), [0, 2, 0]).flap(f(2), f(27), 6, 0.6, 0.9).hop(f(6), 6, 0.25).hop(f(14), 6, 0.25);
  squad.forEach(([h, x, z, what, n], i) => {
    h.pose(f(-0.5), { ...flat, ...free, x, z, y: 0, yaw: 180, hip: 0.95, stance: 0.15, L: [0.3, 0.0, 0.5], R: [0.35, -0.1, 0.5] }, 1, 'cut').look(f(-0.5), i % 2 ? 'marah.2' : 'marah.4', 1, {}, 'cut').gaze(f(-0.5), [0, 1.9, 0], 0, 0.1);
    h.look(f(2 + i * 0.5), i % 2 ? 'licik.3' : 'marah.3', 1.5).pose(f(n - 6), { R: [0.45, 0.55, -0.6], twist: -30, bend: -10, hip: 0.9 }, 3).pose(f(n - 1), { R: [0.0, 0.15, 1.1], twist: 30, bend: 18, hip: 0.95 }, 1.8, 'slam').look(f(n - 1), i % 2 ? 'marah.3' : 'teriak.2', 1).pose(f(n + 3), { twist: 0, bend: 4, R: [0.4, 0.3, 0.3] }, 3).look(f(n + 4), i % 2 ? 'marah.2' : 'licik.2', 1.5); cue(f(n), 'wus', 0.6);
    const go = f(n + 0.6), last = what === 'pie' && n > 15, to = last ? v(0.02, 1.71, 1.35) : v(-1.2 + i * 0.55, 1.9 + 0.2 * (i % 2), 0.2), fly = arc(world(v(x, 1.75, z - 0.65), 0), world(to, 0), go, go + (last ? 4.4 : 6), last ? 0.12 : 0.3);
    prop(() => make(what), (t) => (t < f(-0.5) || t >= go + (last ? 4.4 : 6) ? null : t < go ? { p: h.part('R', t).add(v(0, 0.05, 0)), s: what === 'telur' ? 1.2 : 1 } : { p: fly(t), e: last ? [1.5 - (t - go) * 0.05, 0, (t - go) * 0.5] : [-(t - go) * 0.3, 0, (t - go) * 0.2], s: what === 'telur' ? 1.2 : 1 }));
  });
  cue(f(22), 'plok', 1);
});
/** Pai mendarat di lensa: layar jadi krim, lalu meluncur turun di shot berikutnya. */
const smear = volley + 22;
// Warnanya rata tanpa cahaya, supaya sama sebelum dan sesudah potongan.
onLens(() => { const t = new Toy(0.004), m = new T.MeshBasicMaterial({ color: 0xfff4e2, toneMapped: false }); t.ball(m, [0, 0, 0], [0.25, 0.22, 0.05], undefined, 72); for (let i = 0; i < 11; i++) { const a = i * 0.571 + 0.2, k = 0.05 + 0.022 * ((i * 7) % 5); t.ball(m, [Math.cos(a) * 0.26, Math.sin(a) * 0.23, 0], [k, k, 0.03], undefined, 36); } return t.done(false); }, (t) => { const a = t - smear; return a >= 0 && a < 14 ? { p: v(0.01, 0.01 - 0.5 * ease(6, 14, a), -0.3), e: [0, 0, 0.3], s: [Math.min(1.25, 0.6 + a * 0.4), Math.min(1.25, 0.6 + a * 0.4), 0.3] } : null; });
onLens(() => new T.Mesh(new T.PlaneGeometry(1.4, 1.0), new T.MeshBasicMaterial({ color: 0xfff4e2, toneMapped: false })), (t) => { const a = t - smear; return a >= 2 && a < 12 ? { p: v(0, -0.75 * ease(5, 11, a), -0.29) } : null; });

/* ═════════ Hujan pai ═════════ */
const rain = show.length;
const MUCK: Record<Ammo, number> = { pie: 0xfff4e2, tomat: 0xd8352c, telur: 0xffb81f };
export const muck: Array<{ t: number; at: V3; color: number; r: number }> = [];
/** Jeruji ke berapa, tinggi dari lantai, isinya. Bagian muka dibiarkan kosong. */
const HITS: Array<[number, number, Ammo]> = [[2, 1.3, 'pie'], [8, 1.12, 'tomat'], [5, 0.4, 'telur'], [1, 0.8, 'tomat'], [9, 0.72, 'pie'], [3, 1.78, 'telur'], [7, 0.52, 'pie'], [4, 0.3, 'tomat'], [9.45, 1.86, 'telur'], [2, 0.5, 'telur'], [6, 1.9, 'tomat'], [1.3, 1.72, 'pie']];
show.shot('hujan pai', 50, { cam: [{ f: 0, eye: [0.5, 2.15, 4.1], at: [0.02, 2.0, 0.2], mm: 38, via: 'out' }, { f: 50, eye: [0.35, 2.1, 3.6], at: [0.02, 1.98, 0.2], mm: 38 }], near: true, fstop: 8, jolts: [[8, 0.2], [16, 0.25], [24, 0.2], [32, 0.3]] }, (f) => {
  J.pose(f(-0.5), { ...flat, ...free, x: 0.27, z: -0.12, y: F, yaw: 4, hip: 0.66, bend: 12, A: [0.1, 0.05, 0.45] }, 1, 'cut').look(f(-0.5), 'takut.4', 1, {}, 'cut').gaze(f(-0.5), [0, 1.6, 4], 0, 0.1);
  B.pose(f(-0.5), { ...flat, ...free, x: -0.25, z: -0.1, y: F, yaw: 2, hip: 0.68, bend: 12, A: [0.1, 0.05, 0.45] }, 1, 'cut').look(f(-0.5), 'takut.1', 1, {}, 'cut').gaze(f(-0.5), [0, 1.6, 4], 0, 0.1);
  J.pin('L', f(-0.5), f(49.9), (t) => B.part('chest', t, [-0.14, 0.02, 0.08]), { in: 0, out: 0, space: 'world' }); B.pin('R', f(-0.5), f(30), (t) => J.part('pelvis', t, [0.12, 0.25, 0.08]), { in: 0, space: 'world' }); J.tremble(f(0), f(50), 0.9); B.tremble(f(0), f(30), 0.9);
  HITS.forEach(([bar, y, what], i) => {
    const n = 5 + i * 3.3, t0 = f(n - 6), t1 = f(n), to = nearBar(bar, y), x = squad[i % 6][1], fly = arc(world(v(x, 1.7, 3.2), 0), world(to, 0), t0, t1, 0.35);
    prop(() => make(what), (t) => (t >= Math.max(t0, f(0)) && t < t1 ? { p: fly(t), e: [-(t - t0) * 0.28, 0, (t - t0) * 0.2], s: 1.15 } : null));
    muck.push({ t: t1, at: [to.x, y, to.z + 0.02], color: MUCK[what], r: 0.095 }); cue(t1, 'plok', 0.75); bursts.add(what === 'pie' ? 'cream' : 'crumb', t1, world(to, 0), { n: 5, size: 0.014, speed: 1.2 });
  });
  // Tiga lolos dari celah jeruji: kening Jack, pipi Jack, dan mulut Benny. Hap. Enak juga.
  const slip = (n: number, what: Ammo, to: () => T.Vector3) => { const t0 = f(n - 6), t1 = f(n); let fly: null | ((t: number) => T.Vector3) = null; prop(() => make(what), (t) => { if (t < Math.max(t0, f(0)) || t >= t1) return null; fly ??= arc(world(v(0.1, 1.7, 3.2), 0), to(), t0, t1, 0.3); return { p: fly(t), e: [-(t - t0) * 0.28, 0, (t - t0) * 0.2] }; }); cue(t1, 'plok', 1); };
  slip(12, 'pie', () => J.part('head', f(12), [0, 0.1, 0.2])); slip(21, 'tomat', () => J.part('head', f(21), [0.1, -0.02, 0.2])); slip(30, 'pie', () => B.part('head', f(30), [0, -0.05, 0.25]));
  J.kick(f(12), 'hp', 16, 5, 4).look(f(12), 'sakit.5', 1).look(f(17), 'kesal.1', 1.5).kick(f(21), 'hr', 14, 5, 4).look(f(21), 'sakit.5', 1).look(f(26), 'marah.1', 1.5);
  B.look(f(26), 'ngiler.3', 1.5).pose(f(27), { hp: 14, hsq: 0.05 }, 2.5).look(f(30), 'kunyah.2', 1.2).look(f(33), 'kunyah.1', 1.3).look(f(36), 'sadar.3', 1.5, { puff: 0.6 }).look(f(39), 'senang.5', 1.5).look(f(42), 'kunyah.2', 1.3).look(f(45), 'kunyah.1', 1.3).pose(f(37), { hp: 0, hip: 0.74, R: [0.2, -0.5, 0.35] }, 3); cue(f(30), 'hap', 0.9); cue(f(37), 'nyam', 0.7);
  J.gaze(f(38), head(B), 0.4, 2).look(f(38), 'jijik.1', 2);
});
const wiped = { t: 1e9 };
export const wipe = (t: number) => { wiped.t = t; };
wear('jack', () => splat(0xfff4e2, 0.1, 4), (t) => (t >= rain + 12 && t < wiped.t ? { p: v(-0.05, 0.15, 0.14), e: [-0.72, -0.25, 0.4], s: Math.min(1, 0.4 + (t - rain - 12) / 3) } : null));
wear('jack', () => splat(0xd8352c, 0.062, 9), (t) => (t >= rain + 21 && t < wiped.t ? { p: v(0.125, -0.06, 0.15), e: [0.2, 0.68, 1.4], s: Math.min(1, 0.4 + (t - rain - 21) / 3) } : null));

/* ═════════ Walt bangun ═════════ */
const yawn = show.length;
/** Tempat berdiri gerombolan dilihat dari samping bangku kusir. */
const YARD: Array<[Human, number, number]> = [[M, 1.0, 2.9], [R, 0.2, 3.9], [K, 1.6, 3.7], [C, -1.3, 5.5], [N, -1.2, 2.3], [D, -0.2, 4.6]];
show.shot('walt bangun', 56, { cam: [{ f: 0, eye: [6.3, 2.25, 2.4], at: [0.6, 1.72, 1.8], mm: 30, via: 'out' }, { f: 13, eye: [6.15, 2.22, 2.42], at: [0.58, 1.72, 1.84], mm: 30, via: 'cut' },
  // Dari mata Walt: sebaris orang yang tidak tahu apa-apa. Lalu mata Walt sendiri.
  { f: 14, eye: [4.75, 1.95, 3.15], at: [0.3, 1.36, 3.62], mm: 35, via: 'out' }, { f: 37, eye: [4.3, 1.9, 3.2], at: [0.3, 1.38, 3.62], mm: 35, via: 'cut' },
  { f: 38, eye: [3.7, 2.38, 2.35], at: [2.22, 2.28, 0.12], mm: 44, via: 'out' }, { f: 56, eye: [3.5, 2.36, 2.1], at: [2.22, 2.28, 0.12], mm: 45 }], near: true, fstop: 8 }, (f) => {
  // Menggeliat. Semua lemparan membeku di udara, lalu disembunyikan di balik punggung.
  W.pose(f(1), { A: [0.55, 0.9, 0.1], bend: -16, hp: 26, sq: 0.06, hatT: 0 }, 7, 'soft').look(f(2), 'tidur.2', 3, { mouthOpen: 1.1 }).look(f(13), 'tidur.1', 3); cue(f(2), 'menguap', 1);
  W.look(f(17), 'silau.1', 3, { teeth: 0 }).pose(f(16), { L: [0.12, -0.62, 0.42], R: [-0.05, 0.3, 0.45], bend: 0, hp: 0, sq: 0 }, 5).look(f(28), 'silau.2', 2.5, { teeth: 0 }).pose(f(26), { twist: -34, hy: -44, R: [0.3, -0.55, 0.2] }, 4);
  // Menyipit. Dari kiri ke kanan, satu per satu.
  W.gaze(f(37), [-1.4, 1.5, 4], 0.1, 0.1).look(f(40), 'selidik.1', 2).kick(f(40), 'hat', 0.03, 4, 4).gaze(f(41), [0.2, 1.5, 4], 0.1, 2).gaze(f(45), [1.6, 1.4, 3.7], 0.1, 2).look(f(46), 'selidik.3', 2).pose(f(46), { hr: 10, bend: 8 }, 3).gaze(f(49), [-0.2, 1.5, 4], 0.1, 2).look(f(51), 'bingung.2', 2).pose(f(51), { hr: -6, bend: 0 }, 3); cue(f(40), 'derit', 0.4); cue(f(46), 'derit', 0.4);
  YARD.forEach(([h, x, z], i) => {
    h.pose(f(-0.5), { ...flat, ...free, x, z, yaw: 172, hip: 0.93, stance: 0.15, R: [0.45, 0.55, -0.45], L: [0.3, 0.1, 0.6], twist: -20, bend: -6 }, 1, 'cut').look(f(-0.5), 'marah.3', 1, {}, 'cut').gaze(f(-0.5), [0, 2, 0], 0, 0.1).pose(f(1), { R: [0.4, 0.7, -0.3], twist: -8 }, 3);
    h.look(f(5 + i * 0.4), 'sadar.1', 1.2).gaze(f(5 + i * 0.4), [2.3, 2.2, 0.1], 0.4, 1.5).pose(f(9 + i * 0.5), { R: [0.22, -0.5, -0.62], L: [0.22, -0.5, -0.62], yaw: [110, 95, 130, 80, 100, 150][i], hip: 0.985, twist: 0, bend: 0 }, 2.5, 'pop');
    // Bersiul, melihat awan, pura-pura tidak kenal.
    h.look(f(15 + i * 0.7), ['tiup.1', 'polos.2', 'tiup.1', 'polos.1', 'manis.1', 'tiup.1'][i], 2).gaze(f(14 + i * 0.7), [6 - i * 1.4, 5.8, 1 - i * 0.6], 0.5, 3).layer('hr', f(17), f(55), (t) => 9 * Math.sin(t * 0.34 + i)).layer('tip', f(18), f(55), (t) => 16 * Math.max(0, Math.sin(t * 0.4 + i * 1.7)));
    // Sekali-sekali melirik: sudah belum?
    h.gaze(f(26 + i * 1.3), [2.3, 2.2, 0.1], 0.15, 1.2).look(f(26 + i * 1.3), i % 2 ? 'takut.3' : 'kaku.1', 1.2).gaze(f(30 + i * 1.3), [6 - i * 1.4, 5.8, 1 - i * 0.6], 0.5, 1.5).look(f(30 + i * 1.3), ['polos.1', 'tiup.1', 'polos.2', 'tiup.1', 'tiup.1', 'manis.1'][i], 1.5);
  });
  R.pose(f(20), { L: [0.12, 0.62, 0.16] }, 3).layer('lx', f(23), f(55), (t) => 0.1 * Math.sin(t * 0.8)); K.pose(f(20), { RF: [0.05, -0.82, 0.3] }, 3).layer('rfz', f(21), f(55), (t) => 0.25 * Math.sin(t * 0.7)); cue(f(17), 'siul ramai', 0.9);
  H.pose(f(-0.5), { x: 0.55, z: 2.55, y: 0, yaw: 180, brow: -1, lid: 0.55, W: 0.5, up: 1, hr: 0, hp: 0, beak: 0.3, N: [0, 0, 0] }, 1, 'cut').gaze(f(-0.5), [0, 2, 0]).pose(f(8), { W: 0, brow: 0.4, lid: 0.42, yaw: 110, beak: 0 }, 2.5, 'pop').gaze(f(8), null).peck(f(18), [0, -0.3, 0.1], -62).peck(f(26), [0.02, -0.3, 0.1], -62).peck(f(34), [-0.02, -0.3, 0.1], -62).peck(f(42), [0, -0.3, 0.1], -62); for (const n of [18, 26, 34, 42]) cue(f(n), 'tok', 0.4);
  J.pose(f(-0.5), { ...flat, ...free, x: 0.42, z: 0.08, y: F, yaw: 70, hip: 0.66, bend: 10, A: [0.2, 0.1, 0.4] }, 1, 'cut').look(f(-0.5), 'takut.2', 1, {}, 'cut').gaze(f(-0.5), head(W), 0, 0.1); B.pose(f(-0.5), { ...flat, ...free, x: -0.05, z: 0.3, y: F, yaw: 66, hip: 0.68, bend: 10, L: [0.1, -0.4, 0.5], R: [-0.1, -0.05, 0.42] }, 1, 'cut').look(f(-0.5), 'kunyah.1', 1, {}, 'cut').gaze(f(-0.5), null);
  J.look(f(8), 'sadar.1', 1.5).look(f(20), 'takut.3', 2); for (const n of [5, 9, 13, 17, 21, 25, 29, 33, 37, 41, 45, 49, 53]) B.look(f(n), n % 8 === 1 ? 'kunyah.2' : 'kunyah.1', 1.3).kick(f(n), 'hp', -7, 5, 3).pose(f(n), { hr: n % 8 === 1 ? 6 : -6 }, 2.5);
});
squad.forEach(([h, , , what]) => prop(() => make(what), (t) => (t >= yawn - 0.5 && t < yawn + 130 ? { p: h.part('R', t).add(v(0, 0.05, 0)), s: what === 'telur' ? 1.2 : 1 } : null)));

/* ═════════ Dua malaikat ═════════ */
show.shot('malaikat', 46, { cam: [{ f: 0, eye: [1.2, 2.3, 4.0], at: [1.02, 2.2, 0], mm: 37, via: 'out' }, { f: 46, eye: [1.1, 2.32, 3.55], at: [0.98, 2.24, 0], mm: 37 }], fstop: 5.6 }, (f) => {
  for (const [h] of squad) h.pose(f(-0.5), { x: h.body.ch.x.goal(f(-1)) }, 1, 'cut');
  // Kunci? Ada. Tahanan?
  W.pose(f(-0.5), { twist: -34, hy: -84, hp: -20, R: [0.25, -0.5, -0.5] }, 1, 'cut').look(f(-0.5), 'selidik.3', 1, {}, 'cut').gaze(f(-0.5), [2.1, 1.5, 0.1], 0, 0.1); swing.kick(f(3), 26, 1.8, 12); cue(f(3), 'ting', 0.7);
  J.pose(f(-0.5), { ...flat, ...free, x: 0.62, z: 0.06, y: F, yaw: 62, hip: 0.74, bend: 10, A: [0.2, 0.1, 0.4] }, 1, 'cut').look(f(-0.5), 'takut.2', 1, {}, 'cut').gaze(f(-0.5), head(W), 0, 0.1); B.pose(f(-0.5), { ...flat, ...free, x: -0.02, z: 0.12, y: F, yaw: 56, hip: 0.8, bend: 6, L: [0.1, -0.4, 0.5], R: [-0.1, -0.05, 0.42] }, 1, 'cut').look(f(-0.5), 'kunyah.2', 1, {}, 'cut').gaze(f(-0.5), null);
  B.look(f(3), 'kunyah.1', 1.3).look(f(6), 'kunyah.2', 1.3);
  J.look(f(7), 'sadar.3', 1.2).pose(f(9), { hip: 0.965, bend: 0, A: [-0.28, -0.42, 0.42], stance: 0.05, yaw: 34 }, 2.5, 'pop').look(f(10), 'manis.2', 1.5).gaze(f(9), head(W), 0.2, 1.5); B.look(f(9), 'sadar.1', 1.2).pose(f(11), { hip: 0.965, bend: 0, A: [-0.28, -0.42, 0.42], stance: 0.05, yaw: 30 }, 2.5, 'pop').look(f(12), 'manis.1', 1.5, { puff: 0.7 }).gaze(f(11), head(W), 0.2, 1.5);
  show.mark('malaikat', f(11)); cue(f(11), 'malaikat', 0.9);
  W.pose(f(12), { twist: -52, hy: -88, hp: 4 }, 3.5).look(f(13), 'selidik.1', 2).gaze(f(12), head(J), 0, 2).pose(f(19), { hp: -4, hr: 14, bend: 8 }, 3).look(f(19), 'selidik.3', 2);
  // Lidah Benny menyambar krim di pipi Jack. Secepat kilat, lalu suci lagi.
  B.pose(f(23), { x: 0.16, hy: 52, lean: 0, side: -8, hsq: 0.04 }, 1.6).look(f(23), 'ngiler.2', 1, { lick: 1.8 }).look(f(27), 'manis.2', 1.2).pose(f(27), { x: -0.02, hy: 0, side: 0, hsq: 0 }, 1.6, 'pop'); J.look(f(24), 'jijik.1', 1).look(f(28), 'manis.1', 1.2); cue(f(24), 'jilat', 1);
  B.blink(f(31), 3).blink(f(35), 3); J.blink(f(33), 3); W.look(f(30), 'bingung.2', 1.5).pose(f(30), { hr: -10 }, 2.5).look(f(36), 'senang.5', 2).pose(f(36), { hr: 0, bend: 0 }, 3); for (const n of [39, 43]) W.pose(f(n), { hp: -14 }, 1.8).pose(f(n + 2), { hp: 6 }, 1.8);
});
const angel = show.at('malaikat');
wear('jack', halo, (t) => { const a = t - angel; return a > 0 && a < 35.4 ? { p: v(0, 0.44 + 0.012 * Math.sin(a * 0.3), 0), s: Math.min(1, a / 3) } : null; });
wear('benny', halo, (t) => { const a = t - angel - 2; return a > 0 && a < 33.4 ? { p: v(0, 0.38 + 0.012 * Math.sin(a * 0.3 + 1), 0), s: Math.min(1, a / 3) } : null; });

/* ═════════ Tidur lagi ═════════ */
show.shot('tidur lagi', 34, { cam: [{ f: 0, eye: [6.1, 2.25, 2.4], at: [0.6, 1.72, 1.8], mm: 30, via: 'out' }, { f: 34, eye: [5.8, 2.2, 2.5], at: [0.5, 1.72, 1.9], mm: 30 }], near: true, fstop: 11 }, (f) => {
  W.pose(f(-0.5), { twist: -10, hy: -10, hp: 0, hr: 0, bend: 0, R: [0.3, -0.55, 0.2] }, 1, 'cut').look(f(-0.5), 'senang.5', 1, {}, 'cut').gaze(f(-0.5), null);
  // Beres. Kembali tidur seketika.
  W.pose(f(4), { L: [0.05, 0.62, 0.3] }, 3).pose(f(9), { twist: 0, hy: 0, bend: -8, hp: -26, hatT: 30 }, 3).look(f(9), 'tidur.1', 2).pose(f(12), { L: [0.12, -0.62, 0.42], R: [0.1, -0.6, 0.44] }, 4); cue(f(14), 'dengkur', 0.9);
  J.pose(f(-0.5), { ...flat, ...free, x: 0.42, z: 0.12, y: F, yaw: 70, hip: 0.965, A: [-0.28, -0.42, 0.42], stance: 0.05 }, 1, 'cut').look(f(-0.5), 'manis.2', 1, {}, 'cut').gaze(f(-0.5), head(W), 0.1, 0.1); B.pose(f(-0.5), { ...flat, ...free, x: -0.05, z: 0.34, y: F, yaw: 66, hip: 0.965, A: [-0.28, -0.42, 0.42], stance: 0.05 }, 1, 'cut').look(f(-0.5), 'manis.1', 1, {}, 'cut').gaze(f(-0.5), head(W), 0.1, 0.1);
  // Dua malaikat melambai manis ke gerombolan, lalu cepat-cepat melipat tangan lagi.
  J.look(f(10), 'licik.4', 2).gaze(f(10), [0.4, 1.4, 4], 0.35, 2).pose(f(12), { L: [0.42, 0.5, 0.34] }, 2.5, 'pop').layer('lx', f(13), f(25), (t) => 0.2 * Math.sin(t * 1.25)).layer('hr', f(3), f(33), (t) => 6 * Math.sin(t * 0.45)).look(f(18), 'senang.2', 2).pose(f(26), { L: [-0.28, -0.42, 0.42] }, 3).look(f(27), 'manis.2', 2);
  B.look(f(13), 'tawa.2', 2).gaze(f(12), [0.2, 1.4, 4], 0.35, 2).pose(f(14), { R: [0.42, 0.55, 0.34] }, 2.5, 'pop').layer('rx', f(15), f(26), (t) => 0.2 * Math.sin(t * 1.25 + 1)).layer('hr', f(4), f(33), (t) => -6 * Math.sin(t * 0.45)).pose(f(27), { R: [-0.28, -0.42, 0.42] }, 3).look(f(28), 'manis.1', 2);
  // Gerombolan bubar, menggerutu.
  YARD.forEach(([h, x, z], i) => { h.pose(f(-0.5), { ...flat, ...free, x, z, yaw: [110, 95, 130, 80, 100, 150][i], hip: 0.985, stance: 0.13, R: [0.22, -0.5, -0.62], L: [0.22, -0.5, -0.62] }, 1, 'cut').look(f(-0.5), i % 2 ? 'polos.2' : 'tiup.1', 1, {}, 'cut').gaze(f(-0.5), [6 - i * 1.4, 5.8, 1 - i * 0.6], 0.5, 0.1).gaze(f(10 + i * 0.6), head(W), 0.4, 2).look(f(11 + i * 0.6), 'selidik.1', 2).look(f(16 + i), i % 2 ? 'kesal.1' : 'kesal.3', 2).pose(f(17 + i), { A: [0.45, -0.3, 0.3], hsq: -0.05 }, 2.5, 'pop').gaze(f(20 + i), null).pose(f(20 + i), { yaw: i % 2 ? 80 : -86, hsq: 0, A: [0.2, -0.85, 0.1] }, 3).pose(f(22 + i), { x: (i % 2 ? 1 : -1) * 5 + x }, 60, 'line'); });
  H.pose(f(-0.5), { x: 0.55, z: 2.55, yaw: 110, W: 0, lid: 0.42, brow: 0 }, 1, 'cut').gaze(f(12), [0.2, 2.0, 0.2]).pose(f(13), { brow: -1, lid: 0.6, N: [0, 0.04, 0.03], yaw: 200 }, 2.5).pose(f(20), { x: -0.9, z: 1.9, yaw: 230 }, 14, 'line'); cue(f(14), 'petok kecil', 0.7);
});
