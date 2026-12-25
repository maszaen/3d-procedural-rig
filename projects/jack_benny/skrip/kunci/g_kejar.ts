/** Kunci · babak 7: kejar-kejaran keliling kereta, lalu satu-satunya tempat aman: kandangnya sendiri. */
import * as T from 'three';
import { JAIL } from 'rigmo/assets/jailWagon';
import { dizzyStars, egg, halo, pie, splat, tomato } from 'rigmo/assets/slapstick';
import type { Human, V3 } from 'rigmo/sim/acting/human';
import { calm } from 'rigmo/sim/acting/show';
import { F, KEY, arc, beat, benny as B, billy as K, bursts, clara as C, cue, doc as D, hank as N, hen as H, jack as J, local, moe as M, nearBar, on, onLens, prop, queue, rock, rosa as R, say, secs, show, swing, v, walt as W, wear, world } from './panggung';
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


/* ═════════ Lari di tempat ═════════ */
// Satu putaran penuh mengelilingi kereta dan kudanya, tanpa potongan. `s` = putaran: 0 di belakang kereta, 0,25 di depan
// penonton, 0,5 di depan kuda, 0,75 di sisi pasar. Sebelum masuk lintasan, gerombolannya datang lurus dari barat.
const CX = 1.9, A = 5.4, Bz = 2.75, LAP = 26.4, S0 = 0.069;
const ring = (s: number, wide = 0): [number, number] => { const a = Math.PI - s * Math.PI * 2; return [CX + (A + wide) * Math.cos(a), (Bz + wide * 0.8) * Math.sin(a)]; };
const course = (s: number, wide = 0): [number, number] => { if (s >= S0) return ring(s, wide); const [x, z] = ring(S0, wide); return [x + (s - S0) * LAP, z]; };
/** Kecepatan bertahap: [mulai frame, putaran per frame]. Pergantiannya landai `soft` frame. */
const pacer = (from: number, list: Array<[number, number]>, end: number, soft = 9) => { const n = Math.ceil(end) + 2, sum = new Float64Array(n + 1); for (let i = 1; i <= n; i++) { let v0 = list[0][1]; for (let k = 1; k < list.length; k++) v0 += (list[k][1] - list[k - 1][1]) * ease(list[k][0] - soft / 2, list[k][0] + soft / 2, i - 0.5); sum[i] = sum[i - 1] + v0; } return (t: number) => { const x = Math.min(n - 1.001, Math.max(0, t)), i = Math.floor(x); return from + sum[i] + (sum[i + 1] - sum[i]) * (x - i); }; };
shade.to = show.length - 0.5;
const SPIN = 24, OUT = 36, [whereAt, thereAt, chaseAt, huhAt, itsAt, ehAt] = queue(136 - OUT, ['j_kemana', 2], ['d_kesana', 1], ['j_kejar', 4], ['d_lho', 3], ['d_itu', 2]), KABUR = ehAt + beat(secs('j_eh')) + 1, ROUND = KABUR + 14, ALL = OUT + ROUND;
const mobAt = pacer(S0 - 0.287, [[0, 0.0105], [127, 0.0027], [OUT + chaseAt + 6, 0.0046], [OUT + itsAt + 2, 0.0004], [OUT + KABUR + 5, -0.0085]], ALL);
/** Letak Jack: tancap gas satu putaran, menempel di belakang Doc, lalu kabur berbalik arah. */
const BEHIND = 0.206, CATCH = 128, stuck = (t: number) => 1 + mobAt(t) - BEHIND;
const duoAt = (q: number) => { const t = q + SPIN, go = Math.min(1, q / 9), k = OUT + KABUR; if (t < CATCH) return S0 + (stuck(CATCH) - S0) * ((q * go) / (CATCH - SPIN)); return t < k ? stuck(t) : stuck(k) - 0.0175 * Math.max(0, t - k - 2) * Math.min(1, (t - k) / 8); };
const crew: Array<[Human, number, 'pump' | 'fist']> = [[M, 0, 'fist'], [R, 0.036, 'fist'], [K, 0.066, 'pump'], [C, 0.097, 'pump'], [N, 0.13, 'fist'], [D, 0.168, 'pump']];
/** Kamera pendamping: `ahead` meter di depan rombongan, `out` meter di sisi luar lintasan. */
const beside = (ahead: number, out: number, y: number) => (t: number): V3 => { const p = tail(t), a = Math.PI - (mobAt(t - show.find('lari di tempat').from) - 0.19) * Math.PI * 2, tx = A * Math.sin(a), tz = -Bz * Math.cos(a), n = Math.hypot(tx, tz) || 1; return [p.x + (tx * ahead - tz * out) / n, y, p.z + (tz * ahead + tx * out) / n]; };
/** Doc dan Jack, dua orang yang bercakap sambil lari. */
const tail = (t: number) => D.headAt(t).lerp(J.headAt(t), 0.45);
show.shot('lari di tempat', OUT, { near: true, fstop: 8, shake: 0.06, cam: [{ f: 0, eye: [-2.7, 1.2, 6.9], at: [-2.75, 1.02, 1.2], mm: 38, via: 'line' }, { f: SPIN - 2, eye: [-2.6, 1.15, 6.6], at: [-3.1, 1.02, 1.2], mm: 37, via: 'soft' }, { f: OUT - 1, eye: [-1.7, 1.45, 7.3], at: calm(head(M), 5, [0.5, -0.25, 0]), mm: 37, via: 'line' }] }, (f) => {
  const zero = f(0), end = zero + ALL - 0.1;
  // Balik badan, kakinya sudah berputar, badannya belum ke mana-mana.
  say(f(1), 'b_lari', { nod: 0 });
  for (const [h, lead, wide, d] of [[J, 0, 0.25, 0], [B, 0.041, -0.2, 1]] as const) {
    const [x, z] = course(S0 + lead, wide), go = f(SPIN) + d;
    h.pose(f(-0.5), { ...flat, ...free, x, y: 0, z, yaw: 78, hip: 0.86, lean: 6, A: [0.34, -0.4, 0.4], air: 1, LF: [0.05, -0.8, 0.1], RF: [0.05, -0.8, -0.1] }, 1, 'cut').look(f(-0.5), d ? 'teriak.1' : 'takut.2', 1, {}, 'cut').gaze(f(-0.5), null);
    const w = (k: number) => (t: number) => t * 1.05 + k * Math.PI + d, opt = { set: true, in: 1, out: 1 };
    for (const [q, k] of [['l', 0], ['r', 1]] as const) { const a = w(k); h.layer(`${q}fz`, f(0), go, (t) => 0.62 * Math.sin(a(t)), opt).layer(`${q}fy`, f(0), go, (t) => -0.66 + 0.24 * Math.cos(a(t)), opt).layer(`${q}fr`, f(0), go, (t) => Math.hypot(0.62 * Math.sin(a(t)), 0.66 - 0.24 * Math.cos(a(t))), opt).layer(`${q}ft`, f(0), go, (t) => 40 * Math.sin(a(t)), opt); }
    h.layer('ly', f(0), go, (t) => 0.35 * Math.sin(t * 1.05)).layer('ry', f(0), go, (t) => -0.35 * Math.sin(t * 1.05)).pose(f(3), { lean: 20 }, 16, 'soft').layer('hy', f(4), f(SPIN - 2), (t) => -34 * Math.sin((t / (SPIN - 6)) * Math.PI));
    for (let n = 1; n < SPIN; n += 2.4) bursts.add('puff', f(n), world(v(x - 0.1, 0.05, z), 0), { n: 3, size: 0.06, speed: 0.4, dir: [-2.0, 0.4, 0] });
    run(h, go, end, (t) => course(duoAt(t - go) + (d ? lead - 0.071 * ease(go + 56, go + 98, t) : 0), wide), { lean: 20, arms: d ? 'up' : 'pump' });
  }
  J.look(f(6), 'teriak.2', 2).look(f(SPIN), 'ngeden.1', 1.5); B.look(f(8), 'takut.2', 2).look(f(SPIN + 1), 'teriak.1', 1.5); cue(f(0), 'gulung', 1); cue(f(SPIN), 'wus', 1);
  for (const n of [SPIN, SPIN + 2]) bursts.add('puff', f(n), world(v(-2.8, 0.1, 1.5), 0), { n: 9, size: 0.12, speed: 1.2, dir: [-0.8, 0.4, 0] });
  // Gerombolannya datang.
  for (const [h, d, arms] of crew) run(h, zero, end, (t) => course(mobAt(t - zero) - d, ((d * 37) % 1) * 0.6 - 0.2), { arms }).look(f(0), arms === 'fist' ? 'marah.3' : 'marah.2', 1).gaze(f(0), null);
  henRun(zero, end, (t) => course(mobAt(t - zero) + 0.022, 0.25)); cue(f(12), 'gerombolan', 1); cue(f(16), 'petok galak', 1);
  say(f(SPIN - 2), 'm_balikin', { nod: 0.4 });
  for (let n = 4; n < ALL - 14; n += 5.6) cue(zero + n, 'langkah ramai', n < 127 || n > OUT + chaseAt + 6 ? 0.6 : 0.3);
  for (let n = SPIN; n < ALL - 8; n += 4) { const [x, z] = course(duoAt(n - 1 - SPIN), 0); bursts.add('puff', zero + n, world(v(x, 0.05, z), 0), { n: 2, size: 0.1, speed: 0.5 }); const [a, b] = course(mobAt(n - 1) - 0.1, 0); bursts.add('puff', zero + n, world(v(a, 0.05, b), 0), { n: 3, size: 0.12, speed: 0.6 }); }
});

/* ═════════ Keliling ═════════ */
show.shot('keliling', ROUND, { join: true, near: true, fstop: 9, cam: [{ f: 0 }, { f: 64 - OUT, eye: [1.4, 2.0, 9.0], at: calm(head(M), 6, [0.3, -0.2, 0]), mm: 40, via: 'line' },
  // Jack dan Benny sudah muncul lagi dari kiri. Terlalu cepat: mereka menyusul ekor gerombolannya sendiri.
  { f: 77 - OUT, eye: [1.2, 2.1, 9.2], at: calm(head(J), 6, [0.8, -0.1, 0]), mm: 40, via: 'soft' }, { f: 103 - OUT, eye: [2.6, 2.1, 9.0], at: calm(head(J), 6, [0.3, -0.1, 0]), mm: 41, via: 'line' }, { f: 124 - OUT, eye: [-0.9, 1.9, 8.2], at: [-2.5, 1.35, 1.2], mm: 40, via: 'soft' },
  // Ikut dari samping selagi mereka bercakap.
  { f: whereAt - 2, eye: beside(2.3, 4.0, 1.75), at: calm(tail, 5, [0, -0.14, 0]), mm: 44, via: 'soft' }, { f: chaseAt, eye: beside(2.4, 3.8, 1.72), at: calm(tail, 5, [0, -0.12, 0]), mm: 48, via: 'soft' }, { f: huhAt + 12, eye: beside(2.6, 3.4, 1.72), at: calm(tail, 5, [0, -0.1, 0]), mm: 50, via: 'soft' }, { f: KABUR - 2, mm: 52, via: 'soft' }, { f: ROUND, eye: beside(1.6, 5.4, 1.9), at: calm(tail, 5, [-0.6, -0.2, 0]), mm: 40, via: 'soft' }] }, (f) => {
  door.to(f(0), 104, 1, 'soft');
  say(f(42 - OUT), 'r_tangkap', { nod: 0.4 }); say(f(66 - OUT), 'c_lolos', { nod: 0.4 }); say(f(84 - OUT), 'n_kabur', { nod: 0.4 });
  // Lari sambil menengok ke belakang. Aman? Tidak ada siapa-siapa. Menoleh ke depan: punggung Doc.
  J.look(f(50 - OUT), 'ngeden.3', 2).pose(f(72 - OUT), { hy: -84, twist: -26 }, 5).look(f(74 - OUT), 'bingung.1', 2).look(f(88 - OUT), 'lega.2', 2); B.look(f(52 - OUT), 'teriak.2', 2).pose(f(76 - OUT), { hy: -90, twist: -22, A: [0.34, -0.5, 0.34] }, 5).look(f(78 - OUT), 'selidik.2', 2).look(f(90 - OUT), 'senang.5', 2);
  const saw = whereAt - 13; J.pose(f(saw), { hy: 0, twist: 0 }, 3).look(f(saw + 1), 'sadar.2', 1.2).pose(f(saw + 2), { hsq: 0.1 }, 2, 'pop').pose(f(saw + 6), { hsq: 0 }, 3); B.pose(f(saw + 2), { hy: 0, twist: 0 }, 3).look(f(saw + 3), 'sadar.1', 1.2); cue(f(saw + 1), 'sadar', 0.9);
  // Pura-pura ikut mengejar. Tinjunya ikut diangkat.
  say(f(whereAt), 'j_kemana', { nod: 0.6 }); J.look(f(whereAt - 3), 'marah.3', 1.5).pose(f(whereAt - 4), { R: [0.35, 0.8, 0.3] }, 3, 'pop').kick(f(whereAt + 12), 'ry', -0.16, 4, 7); B.look(f(whereAt), 'marah.2', 2).pose(f(whereAt + 2), { L: [0.35, 0.75, 0.3] }, 4);
  say(f(thereAt), 'd_kesana', { nod: 0.6 }); D.look(f(thereAt), 'marah.3', 1.5).pose(f(thereAt - 1), { L: [0.05, 0.2, 1.0] }, 3, 'pop'); for (const [h, k] of [[M, 0], [R, 5], [N, 9], [C, 3]] as Array<[Human, number]>) h.pose(f(whereAt - 8 + k), { hy: 40 }, 5).pose(f(whereAt + 10 + k), { hy: -40 }, 6).pose(f(thereAt + 8 + k * 0.5), { hy: 0 }, 5);
  say(f(chaseAt), 'j_kejar', { nod: 0 }); J.look(f(chaseAt), 'teriak.1', 1.5).pose(f(chaseAt), { R: [0.05, 0.25, 1.0], hsq: 0.06 }, 3, 'pop'); B.look(f(chaseAt + 3), 'marah.3', 1.5); D.pose(f(chaseAt + 5), { L: [0.34, -0.5, 0.34] }, 4);
  // Lho? Menoleh ke belakang. Jack dan Benny melambai. ITU MEREKA! Eh.
  say(f(huhAt), 'd_lho', { nod: 0.4 }); D.look(f(huhAt), 'selidik.1', 2).pose(f(huhAt + 2), { hy: -96, twist: -30 }, 6, 'soft').look(f(on(huhAt, 'd_lho', 0)), 'sadar.1', 1.5); J.look(f(huhAt + 8), 'kaku.1', 1.5).pose(f(huhAt + 8), { R: [0.45, 0.5, 0.35], hsq: 0 }, 3, 'pop').layer('rx', f(huhAt + 10), f(ehAt), (t) => 0.16 * Math.sin(t * 0.9)); B.look(f(huhAt + 10), 'kaku.2', 1.5).pose(f(huhAt + 10), { L: [0.45, 0.5, 0.35] }, 3).layer('lx', f(huhAt + 12), f(ehAt), (t) => 0.16 * Math.sin(t * 1.0));
  say(f(itsAt), 'd_itu', { nod: 0.4 }); D.look(f(itsAt), 'marah.3', 1.2).pose(f(itsAt), { L: [0.3, -0.5, 0.35], R: [0.75, 0.2, -0.55], twist: -52, hy: -92 }, 3, 'pop'); cue(f(itsAt + 1), 'decit', 1); for (const [i, h] of [M, R, K, C, N].entries()) h.pose(f(itsAt + 5 + i), { hy: -84, twist: -30 }, 4).look(f(itsAt + 6 + i), i % 2 ? 'marah.2' : 'marah.3', 1.5);
  say(f(ehAt), 'j_eh', { nod: 0.3 }); J.look(f(ehAt), 'malu.1', 1.5).pose(f(ehAt), { R: [0.3, -0.5, 0.4] }, 4); B.look(f(ehAt + 1), 'malu.1', 1.5).pose(f(ehAt + 1), { L: [0.3, -0.5, 0.4] }, 4);
  J.look(f(KABUR), 'teriak.2', 1.2).pose(f(KABUR), { A: [0.34, -0.5, 0.34], hsq: 0.08 }, 2, 'pop'); B.look(f(KABUR + 1), 'teriak.1', 1.2).pose(f(KABUR + 1), { A: [0.42, 0.86, 0.15] }, 2, 'pop'); cue(f(KABUR), 'decit', 0.8); cue(f(KABUR + 2), 'wus', 0.9); D.pose(f(KABUR + 3), { hy: 0, twist: 0, A: [0.34, -0.5, 0.34] }, 4); for (const h of [M, R, K, C, N]) h.pose(f(KABUR + 4), { hy: 0, twist: 0 }, 4);
});

/* ═════════ Terkepung ═════════ */
// Rem mendadak. Kiri ada. Kanan ada. Mereka melangkah pelan dari dua arah. Tinggal satu lubang: pintu kandang.
const JX = -2.95, BX = -2.3, JZ = 1.5, BZ = 1.72, STOPS = 14, [leftAt, rightAt, doneAt, breadAt, whatAt, cageAt, outAt, inAt, terkEnd] = queue(STOPS + 9, ['b_kiri', 6], ['j_kanan', 9], ['b_tamat', 4], ['b_roti', 4], ['j_apa', 7], ['j_kandang', 2], ['b_keluar', 1], ['j_masuk', 0]);
const BREAD = on(breadAt, 'b_roti', 2), WHAT2 = on(whatAt, 'j_apa', 3), DOORAT: V3 = [-1.7, 2.05, 0.1];
/** Langkah mengancam: maju selangkah tiap 14 frame, serempak. */
const creep = (t: number) => { const u = t / 14, i = Math.floor(u); return i + ease(0.1, 0.62, u - i); };
const sides: Array<[Human, number, number, number, 'pump' | 'fist']> = [[N, -9.5, 1.5, 1, 'fist'], [C, -10.3, 2.2, 1, 'pump'], [D, -10.9, 1.45, 1, 'fist'], [K, -9.8, 2.75, 1, 'pump'], [M, 4.6, 1.6, -1, 'fist'], [R, 5.4, 2.25, -1, 'fist']];
const STEP = 0.2, nearing = (x: number, d: number, t: number) => x + d * STEP * creep(Math.max(0, t));
show.shot('terkepung', terkEnd, { near: true, fstop: 8, shake: 0.05, cam: [{ f: 0, eye: [-2.4, 1.5, 7.0], at: [-1.7, 1.25, 1.4], mm: 36, via: 'line' }, { f: STOPS, eye: [-2.6, 1.5, 6.4], at: [-2.62, 1.3, 1.6], mm: 40, via: 'soft' }, { f: leftAt - 2, mm: 40, via: 'line' }, { f: leftAt + 5, at: [-9.3, 1.25, 1.9], mm: 48, via: 'soft' }, { f: rightAt - 5, mm: 53, via: 'line' }, { f: rightAt + 5, at: [3.9, 1.3, 1.8], mm: 48, via: 'soft' }, { f: doneAt - 8, mm: 51, via: 'line' }, { f: doneAt + 1, eye: [-2.66, 1.5, 5.6], at: [-2.62, 1.44, 1.6], mm: 52, via: 'soft' }, { f: breadAt + 30, eye: [-2.66, 1.52, 5.2], mm: 56, via: 'soft' }, { f: whatAt + 12, at: [-2.75, 1.48, 1.6], mm: 58, via: 'soft' }, { f: cageAt - 3, mm: 60, via: 'line' },
  // Pandangan Jack: pintu kandang yang masih menganga.
  { f: cageAt + 5, eye: [-3.4, 1.7, 5.4], at: [-1.4, 2.02, 0.05], mm: 60, via: 'soft' }, { f: outAt - 2, mm: 64, via: 'line' }, { f: outAt + 5, eye: [-2.8, 1.6, 5.6], at: [-2.6, 1.45, 1.55], mm: 48, via: 'soft' }, { f: terkEnd, eye: [-3.4, 1.6, 6.2], at: [-2.55, 1.5, 1.2], mm: 38 }] }, (f) => {
  const slide = (to: number, z: number, d: number) => (t: number): [number, number] => { const u = Math.min(1, Math.max(0, (t - f(0) - d) / (STOPS + 2))); return [to + 5.4 * (1 - u) ** 1.7 + 0.001 * (f(STOPS) - t), z]; };
  for (const [h, x, z, d] of [[J, JX, JZ, 0], [B, BX, BZ, 1.5]] as const) {
    run(h, f(0), f(STOPS) + d, slide(x, z, d), { arms: d ? 'up' : 'pump', lean: 14 }).look(f(0), d ? 'teriak.1' : 'teriak.2', 1).gaze(f(0), null);
    h.pose(f(STOPS - 5) + d, { lean: -16 }, 3).pose(f(STOPS) + d, { ...flat, ...free, x, z, y: 0, yaw: -78, hip: 0.84, lean: -10, A: [0.6, 0.2, 0.3], swing: 1, high: 0, stance: 0.1 }, 1, 'cut').pose(f(STOPS + 3) + d, { lean: 0, hip: 0.94, yaw: d ? -24 : 20, A: [0.35, 0.05, 0.4] }, 4);
  }
  cue(f(STOPS - 6), 'decit', 1); for (const n of [STOPS - 6, STOPS - 4, STOPS - 2]) bursts.add('puff', f(n), world(v(-2.1 - (n - STOPS + 6) * 0.15, 0.05, 1.7), 0), { n: 4, size: 0.07, speed: 0.6, dir: [-1.4, 0.3, 0] });
  // Kiri ada! Kanan ada!
  say(f(leftAt), 'b_kiri', { nod: 0.5 }); B.look(f(leftAt - 4), 'takut.2', 1.5).gaze(f(leftAt - 5), [-9, 1.5, 1.8], 0.8, 2).pose(f(leftAt - 1), { R: [0.62, 0.1, 0.6] }, 3); J.gaze(f(leftAt + 2), [-9, 1.5, 1.8], 0.8, 2).look(f(leftAt + 3), 'takut.2', 1.5);
  say(f(rightAt), 'j_kanan', { nod: 0.5 }); J.gaze(f(rightAt - 5), [4, 1.5, 1.8], 0.8, 2).look(f(rightAt - 3), 'takut.1', 1.5).pose(f(rightAt - 1), { L: [0.62, 0.1, 0.6] }, 3); B.gaze(f(rightAt + 1), [4, 1.5, 1.8], 0.8, 2).look(f(rightAt + 2), 'takut.4', 1.5).pose(f(rightAt), { R: [0.3, -0.4, 0.4] }, 4);
  for (const [h, x, z, d, arms] of sides) run(h, f(0), f(terkEnd) - 0.1, (t) => [nearing(x, d, t - f(0)) + d * 0.0005 * (t - f(0)), z], { arms, lean: 6 }).look(f(0), arms === 'fist' ? 'marah.3' : 'marah.4', 1).gaze(f(0), null);
  henRun(f(0), f(terkEnd) - 0.1, (t) => [nearing(3.9, -1, t - f(0)) - 0.0005 * (t - f(0)), 1.95]); for (let n = 14 * 1.6; n < terkEnd; n += 14) cue(f(n - 5), 'dum', n < doneAt ? 0.6 : 0.4); cue(f(leftAt - 2), 'gerombolan', 0.8); cue(f(rightAt + 6), 'petok galak', 0.9);
  // Kita tamat, Jack! Berpelukan. Pengakuan terakhir.
  say(f(doneAt), 'b_tamat', { nod: 0.5 }); J.gaze(f(doneAt - 7), null).pose(f(doneAt - 6), { x: JX + 0.1, yaw: 48, hr: -8, hsq: -0.05, L: [0.2, -0.1, 0.5] }, 4).look(f(doneAt - 6), 'sakit.5', 1.5).tremble(f(doneAt - 5), f(BREAD), 0.9); B.gaze(f(doneAt - 7), null).pose(f(doneAt - 6), { x: BX - 0.06, yaw: -44, hr: 8, hsq: -0.05 }, 4).look(f(doneAt - 5), 'sakit.4', 1.5).tremble(f(doneAt - 5), f(breadAt), 0.9);
  J.pin('L', f(doneAt - 4), f(WHAT2 - 2), (t) => B.part('chest', t, [0.12, 0.02, -0.12]), { in: 3, out: 2, space: 'world' }); B.pin('R', f(doneAt - 4), f(WHAT2 + 2), (t) => J.part('chest', t, [-0.1, -0.02, -0.12]), { in: 3, out: 3, space: 'world' }); cue(f(doneAt - 4), 'peluk', 0.5);
  say(f(breadAt), 'b_roti', { nod: 0.5 }); B.look(f(breadAt), 'sedih.1', 2).gaze(f(breadAt + 6), head(J), 0.2, 3).look(f(BREAD), 'malu.1', 2).gaze(f(on(breadAt, 'b_roti', 4) - 6), [-2.2, 0.4, 2.6], 0.2, 3).look(f(on(breadAt, 'b_roti', 4)), 'sedih.2', 2); J.look(f(breadAt + 4), 'sedih.1', 2).pose(f(breadAt + 6), { hsq: 0 }, 4).pose(f(breadAt + 30), { hr: -14 }, 6, 'soft');
  // Nggak apa-apa, Ben... APA?!
  say(f(whatAt), 'j_apa', { nod: 0.5 }); J.look(f(whatAt), 'lega.2', 2).gaze(f(whatAt + 6), head(B), 0.1, 3).look(f(WHAT2 - 7), 'sadar.3', 2).look(f(WHAT2), 'marah.3', 1.2).pose(f(WHAT2), { hsq: 0.12, hr: 0, x: JX - 0.05, L: [0.4, 0.3, 0.4], R: [0.4, 0.3, 0.4] }, 2.5, 'pop'); B.look(f(WHAT2 + 1), 'malu.1', 1.5).pose(f(WHAT2 + 1), { lean: -8, x: BX + 0.05, hr: 0 }, 3).gaze(f(WHAT2 + 4), [-2, 3.4, 2.6], 0.1, 3); cue(f(WHAT2), 'sadar', 0.8);
  // Matanya jatuh ke pintu kandang. Ting! KANDANGNYA!
  J.gaze(f(cageAt - 5), DOORAT, 0.5, 2).look(f(cageAt - 3), 'sadar.1', 1.2).pose(f(cageAt - 3), { hsq: 0.05, hip: 0.97, yaw: 60 }, 3, 'pop').look(f(cageAt + 5), 'licik.5', 1.5); cue(f(cageAt - 2), 'ide', 1); say(f(cageAt), 'j_kandang', { nod: 0.4 }); J.pose(f(on(cageAt, 'j_kandang', 0) - 2), { L: [0.35, 0.35, 0.8], R: [0.3, -0.5, 0.3], hsq: 0 }, 3, 'slam'); B.gaze(f(cageAt + 8), DOORAT, 0.6, 2).look(f(cageAt + 9), 'bingung.1', 1.5).pose(f(cageAt + 8), { lean: 0, yaw: 30 }, 4);
  say(f(outAt), 'b_keluar', { nod: 0.8 }); B.look(f(outAt), 'sadar.2', 1.5).gaze(f(outAt), head(J), 0.3, 2).pose(f(outAt + 2), { A: [0.42, 0.05, 0.45], hsq: 0.06 }, 3).look(f(on(outAt, 'b_keluar', 2)), 'marah.3', 1.5).pose(f(on(outAt, 'b_keluar', 4)), { A: [0.5, 0.45, 0.35] }, 3); J.gaze(f(outAt + 2), head(B), 0.3, 2).look(f(outAt + 6), 'kesal.3', 1.5);
  say(f(inAt), 'j_masuk', { nod: 0 }); J.look(f(inAt), 'teriak.1', 1.2).pose(f(inAt), { L: [0.1, 0.1, 1.0], lean: 8 }, 3, 'pop').gaze(f(inAt), null); B.look(f(inAt + 5), 'takut.2', 1.5).gaze(f(inAt + 4), null).pose(f(inAt + 5), { hsq: 0, lean: 6, A: [0.3, -0.3, 0.4] }, 4);
});

/* ═════════ Loncat masuk ═════════ */
show.shot('loncat', 46, { join: true, pace: 1.85, near: true, fstop: 8, shake: 0.08, jolts: [[27, 0.35], [32, 0.5]], cam: [{ f: 0 }, { f: 6, eye: [-3.0, 1.75, 7.2], at: [-2.2, 1.55, 0.6], mm: 36, via: 'soft' }, { f: 22, eye: [-2.8, 1.75, 7.0], at: [-1.95, 1.58, 0.6], mm: 38, via: 'soft' }, { f: 31, mm: 37, via: 'line' }, { f: 46, eye: [-2.9, 1.8, 7.4], at: [-2.2, 1.45, 0.8], mm: 34 }] }, (f) => {
  // Benny jadi anak tangga. Jack naik, menerkam ke dalam. Benny menyusul.
  B.pose(f(0), { x: -2.75, z: 0.75, yaw: 150, hip: 0.9, lean: 10 }, 4).look(f(0), 'ngeden.1', 1).pose(f(4), { x: -2.45, z: 0.08, yaw: 88, bend: 52, hip: 0.62, A: [0.12, -0.3, 0.75], lean: 0 }, 4);
  J.pose(f(0), { x: -3.3, z: 0.95, yaw: 150, hip: 0.86, lean: 10, A: [0.3, -0.4, 0.3], hsq: 0 }, 5).look(f(0), 'marah.3', 1);
  J.pose(f(5), { yaw: 104 }, 3).hop(f(7), 5, 0.35).pose(f(7), { x: -2.45, z: 0.06, y: 0.72, yaw: 92, hip: 0.74, bend: 12 }, 5, 'line').look(f(9), 'teriak.2', 1.5); cue(f(12), 'boing', 0.9); B.kick(f(12), 'sq', -0.22, 6, 5).look(f(12), 'sakit.5', 1);
  J.hop(f(13), 8, 0.5).pose(f(13), { x: -0.55, z: -0.02, y: F, yaw: 88, bend: 20, lean: 30, hip: 0.8, A: [0.12, 0.45, 0.9], LF: [0.05, -0.8, -0.55], RF: [0.05, -0.75, -0.45] }, 8, 'line').pose(f(21), { ...flat, lw: 0, rw: 0, hip: 0.6, bend: 16, x: -0.4 }, 2.5).look(f(21), 'ngeden.3', 1.5); rock(f(21), 0.7); cue(f(21), 'gedebuk', 0.8);
  B.pose(f(15), { hip: 0.7, bend: 10, lean: 6 }, 2).hop(f(17), 7, 0.55).pose(f(17), { x: -0.85, z: 0.12, y: F, yaw: 88, bend: 24, lean: 26, hip: 0.8, A: [0.15, 0.4, 0.9], LF: [0.05, -0.8, -0.5], RF: [0.05, -0.8, -0.35] }, 7, 'line').look(f(17), 'teriak.1', 1.5).pose(f(24), { ...flat, lw: 0, rw: 0, hip: 0.55, bend: 16, x: -0.35, z: -0.25 }, 2.5).look(f(25), 'takut.2', 1.5); cue(f(17), 'boing', 0.8); rock(f(24), 0.7);
  // Pintu dibanting tepat di depan hidung.
  J.pose(f(22), { x: -0.8, z: 0.1, yaw: -92, hip: 0.88, bend: 4, lean: 0, A: [0.3, -0.2, 0.5] }, 3); J.pin('L', f(23), f(29), (t) => { const a = (door.at(t) * Math.PI) / 180; return v(JAIL.hinge[0] - 0.8 * Math.sin(a), F + 1.0, JAIL.hinge[2] + 0.8 * Math.cos(a)); }, { in: 2, out: 2, stretch: 2.0 });
  door.to(f(23), 0, 4, 'slam'); cue(f(27), 'banting', 1); rock(f(27), 1.1); J.look(f(23), 'marah.3', 1.2).look(f(29), 'lega.1', 1.5);
  // Dua gerombolan bertabrakan. BRUK.
  const hit = f(32), T0 = f(0), was = (x: number, d: number) => nearing(x, d, terkEnd);
  sides.forEach(([h, x0, z, d], k) => {
    const s = -d, x = was(x0, d), lane = [0, 1, 2, 1, 0, 1][k], end = -2.55 + s * (0.3 + 0.36 * lane);
    run(h, T0, hit, (t) => { const u = Math.min(1, (t - T0) / (hit - T0)); return [x + (end - x) * (0.35 * u + 0.65 * u * u), z]; }, { arms: k % 2 ? 'pump' : 'fist' }).look(T0, 'marah.3', 1).gaze(T0, null);
    h.pose(hit, { ...flat, ...free, swing: 1, high: 0, x: end, z, y: 0, yaw: -s * 90, lean: 10, hip: 0.86, A: [0.5, 0.5, 0.4], hsq: -0.2 }, 0.5, 'cut').look(hit, 'sakit.5', 0.8).hop(hit + 0.5, 9, 0.4 + 0.1 * lane).pose(hit + 0.5, { x: end + s * (0.7 + 0.15 * lane), lean: -64, hip: 0.6, hsq: 0, A: [0.7, 0.5, 0.2], LF: [0.15, -0.6, 0.6], RF: [0.1, -0.5, 0.7] }, 9, 'line');
  });
  henRun(T0, hit, (t) => [was(3.9, -1) + ((-2.3 - was(3.9, -1)) * (t - T0)) / (hit - T0), 1.95]); H.pose(hit, { x: -2.4, y: 1.4, z: 1.75, air: 1, beak: 1 }, 5, 'pop').flap(hit, f(45.9), 9, 0.8, 1).pose(hit + 5, { y: 0.9 }, 9, 'soft');
  cue(f(2), 'gerombolan', 1); cue(hit, 'tabrakan', 1); for (const q of [0, 2, 4, 6]) bursts.add('puff', hit + q, world(v(-2.5, 0.5 + 0.2 * (q % 3), 1.8), 0), { n: 9, size: 0.17, speed: 1.5, up: 0.7, box: 0.7 }); bursts.add('star', hit, world(v(-2.5, 1.5, 1.9), 0), { n: 9, size: 0.06, speed: 2.4 }).add('feather', hit, world(v(-2.5, 1.0, 1.9), 0), { n: 8, size: 0.05, speed: 1.4 });
});

/* ═════════ Kunci lagi ═════════ */
export const keyThrow = { hand: 0, from: 0, land: 0, path: null as null | ((t: number) => T.Vector3) };
const [safeAt, weeAt, tossAt, again] = queue(20, ['j_aman', 14], ['j_wee', 6], ['j_buang', 6]), FLUNG = on(tossAt, 'j_buang', 3) + 1, POPS = [safeAt + 12, safeAt + 18, safeAt + 25];
show.shot('kunci lagi', again, { fstop: 4, cam: [{ f: 0, eye: [-4.0, 2.2, 0.6], at: [-1.1, 2.18, 0.16], mm: 48, via: 'line' }, { f: 15, mm: 52, via: 'soft' }, { f: safeAt + 9, eye: [-4.7, 2.14, 0.5], at: [-0.95, 2.2, 0.0], mm: 45, via: 'soft' }, { f: weeAt + 4, eye: [-5.1, 2.0, 0.42], at: [-1.0, 1.9, 0.05], mm: 38, via: 'line' }, { f: weeAt + 40, eye: [-4.9, 2.0, 0.38], mm: 39, via: 'soft' }, { f: tossAt + 4, eye: [-4.3, 2.14, 0.36], at: [-0.95, 2.26, 0.1], mm: 50, via: 'soft' }, { f: FLUNG, mm: 52, via: 'soft' }, { f: again, mm: 47 }] }, (f) => {
  J.pose(f(-0.5), { ...flat, ...free, x: -0.93, z: 0.12, y: F, yaw: -92, hip: 0.94, bend: 6, hy: 8, L: [0.3, -0.62, 0.25] }, 1, 'cut').look(f(-0.5), 'ngeden.3', 1, {}, 'cut').gaze(f(-0.5), () => v(...JAIL.lock), 0.1, 0.1);
  B.pose(f(-0.5), { ...flat, ...free, x: -0.72, z: -0.42, y: F, yaw: -86, hip: 0.86, bend: 8, A: [-0.1, 0.05, 0.42] }, 1, 'cut').look(f(-0.5), 'takut.1', 1, {}, 'cut').gaze(f(-0.5), [-4, 1.5, 0], 0.1, 0.1).fidget(f(0), f(safeAt), 1.4);
  lock.back = f(3); J.pin('R', f(-0.5), f(18), () => v(JAIL.lock[0] - 0.06, JAIL.lock[1] - 0.01, JAIL.lock[2]), { in: 0, out: 2, stretch: 1.4 }); cue(f(4), 'cekrek', 1); cue(f(13), 'klik', 1);
  // Aman...
  say(f(safeAt), 'j_aman', { nod: 0.5 }); J.look(f(safeAt - 2), 'lega.1', 1.5).gaze(f(safeAt - 2), null).pose(f(safeAt + 2), { sq: -0.02, bend: 10, hp: -10 }, 6); B.look(f(safeAt), 'lega.2', 1.5).pose(f(safeAt), { hip: 0.965, bend: 0, A: [0.25, -0.8, 0.15] }, 5);
  // Kepala-kepala pusing muncul dari bawah layar, tangannya meraih. Tidak sampai.
  const heads: Array<[Human, number, number, number]> = [[M, -2.75, -0.82, POPS[0]], [N, -2.8, 0.98, POPS[1]], [D, -3.2, -0.12, POPS[2]]];
  for (const h of [R, C, K]) h.pose(f(-0.5), { x: 60 }, 1, 'cut'); H.pose(f(-0.5), { x: 60 }, 1, 'cut');
  for (const [h, x, z, n] of heads) { h.pose(f(-0.5), { ...flat, ...free, x, z, y: -0.75, yaw: 92, hip: 0.8, A: [0.2, -0.5, 0.3], hsq: 0 }, 1, 'cut').look(f(-0.5), 'sakit.3', 1, {}, 'cut').pose(f(n), { y: 0 }, 5, 'pop').layer('hr', f(n), f(n + 14), (t) => 16 * Math.sin(t * 0.6)).look(f(n + 14), 'marah.3', 1.5).pose(f(n + 14), { A: [0.12, 0.62, 0.8], hip: 0.98 }, 3.5, 'pop').layer('ly', f(n + 16), f(again), (t) => 0.2 * Math.sin(t * 0.6)).layer('ry', f(n + 16), f(again), (t) => 0.2 * Math.sin(t * 0.6 + 2)); cue(f(n), 'pusing', 0.6); }
  // Weeee! Lidah menjulur, jari menari di telinga.
  const noTouch = on(weeAt, 'j_wee', 1), wee2 = on(weeAt, 'j_wee', 4), ears = { A: [0.34, 0.42, 0.12] as V3, bend: 10, hip: 0.9, hp: 0, sq: 0 };
  say(f(weeAt), 'j_wee', { nod: 0.4 }); say(f(weeAt + 9), 'b_wee', { nod: 0.4 }); cue(f(weeAt), 'wee', 0.5);
  J.look(f(weeAt), 'licik.3', 1.5, { lick: 1.4 }).pose(f(weeAt), { hy: 0, ...ears }, 3, 'pop').look(f(noTouch), 'licik.5', 1.5).pose(f(noTouch), { L: [0.1, -0.05, 0.85], R: [0.3, -0.5, 0.35], hip: 0.96, bend: 4 }, 3).kick(f(noTouch + 6), 'lx', 0.16, 4, 9).look(f(wee2), 'licik.3', 1.5, { lick: 1.4 }).pose(f(wee2), { ...ears }, 3, 'pop').layer('lx', f(weeAt + 2), f(noTouch), (t) => 0.1 * Math.sin(t * 1.15)).layer('rx', f(weeAt + 2), f(noTouch), (t) => 0.1 * Math.sin(t * 1.15)).layer('lx', f(wee2 + 2), f(tossAt - 1), (t) => 0.1 * Math.sin(t * 1.15)).layer('rx', f(wee2 + 2), f(tossAt - 1), (t) => 0.1 * Math.sin(t * 1.15)).layer('hr', f(weeAt + 2), f(tossAt - 1), (t) => 12 * Math.sin(t * 0.55));
  B.look(f(weeAt + 9), 'senang.3', 1.5, { lick: 1.4 }).pose(f(weeAt + 8), { ...ears }, 3, 'pop').layer('lx', f(weeAt + 11), f(tossAt + 6), (t) => 0.1 * Math.sin(t * 1.15 + 1)).layer('rx', f(weeAt + 11), f(tossAt + 6), (t) => 0.1 * Math.sin(t * 1.15 + 1)).layer('hr', f(weeAt + 11), f(tossAt + 6), (t) => -13 * Math.sin(t * 0.55));
  // Nggak butuh INI lagi! Dibuang ke belakang. Tidak dilihat ke mana.
  say(f(tossAt), 'j_buang', { nod: 0.6 }); J.look(f(tossAt), 'licik.4', 1.5).pose(f(tossAt), { R: [0.12, 0.12, 0.62], L: [0.3, -0.7, 0.2], bend: 0, hip: 0.96 }, 5).look(f(on(tossAt, 'j_buang', 2)), 'licik.1', 1.5).pose(f(FLUNG - 5), { R: [0.2, 0.2, 0.7] }, 3).pose(f(FLUNG - 1), { R: [0.2, 0.85, -0.45], bend: -8, twist: -16 }, 2.6, 'slam').pose(f(FLUNG + 4), { R: [0.3, -0.5, 0.35], twist: 0 }, 4); cue(f(FLUNG), 'wus', 0.8); keyThrow.from = f(FLUNG + 1);
  B.look(f(tossAt + 8), 'senang.5', 2).pose(f(tossAt + 7), { A: [0.3, -0.6, 0.3], hip: 0.965, bend: 0 }, 5).gaze(f(FLUNG - 6), () => v(-0.9, F + 1.4, 0.4), 0.3, 3);
});
for (const [who, n] of [['moe', 0], ['hank', 1], ['doc', 2]] as const) wear(who, dizzyStars, (t) => { const a = t - show.find('kunci lagi').f(POPS[n]); return a > 0 && a < 16 ? { p: v(0, 0.24, 0), e: [0.1, a * 0.22, 0] } : null; });

/* ═════════ Kunci terbang ═════════ */
// Kamera ikut kuncinya melewati semua kepala, sampai mendarat tepat di pinggang Walt.
const LANDK = 25, [ourAt, ohAt2, mineAt] = queue(LANDK + 19, ['b_kuncikita', 6], ['j_oh', 6], ['w_aman2', 0]);
const flown = (t: number) => keyThrow.path!(Math.min(t, keyThrow.land));
const keySet = (t: number): T.Vector3 => { const p = flown(t); return v(p.x + 1.5, p.y, p.z - 1.6); };
show.shot('kunci terbang', mineAt + 62, { near: true, fstop: 8, tempo: [[4, LANDK - 4, 2.3]], cam: [{ f: 0, eye: [-1.0, 2.2, 6.6], at: calm(keySet, 3, [0, -0.4, 0]), mm: 42, via: 'line' }, { f: LANDK - 3, eye: [1.4, 2.2, 5.6], at: calm(keySet, 3, [0, -0.15, 0]), mm: 50, via: 'soft' }, { f: LANDK + 6, eye: [2.25, 1.98, 3.4], at: [2.03, 1.66, 0.1], mm: 74, via: 'line' }, { f: LANDK + 14, mm: 78, via: 'soft' }, { f: ourAt - 1, eye: [1.3, 2.2, 4.6], at: [-0.3, 2.16, 0.2], mm: 50, via: 'line' }, { f: ohAt2 - 3, eye: [1.2, 2.2, 4.4], mm: 53, via: 'soft' }, { f: ohAt2 + 9, at: [-0.5, 2.2, 0.2], mm: 60, via: 'soft' }, { f: mineAt + 12, eye: [3.0, 2.24, 3.3], at: [2.3, 2.12, 0.1], mm: 50, via: 'soft' }, { f: mineAt + 62, eye: [3.1, 2.24, 3.1], mm: 55 }] }, (f) => {
  keyThrow.land = f(LANDK);
  const from = keyThrow.from, a0 = world(v(-0.72, F + 1.78, 0.35), from), a1 = world(v(-0.35, F + 2.0, 1.05), f(2)), a2 = world(v(...KEY).add(v(0, 0.02, 0)), f(LANDK)), fly1 = arc(a0, a1, from, f(2), 0.05), fly2 = arc(a1, a2, f(2), f(LANDK), 1.55);
  keyThrow.path = (t) => (t < f(2) ? fly1(t) : fly2(t)); const seen = (lead: number) => (t: number) => local(keyThrow.path!(Math.min(t + lead, f(LANDK))), t);
  for (let n = 3; n < LANDK; n += 3.4) cue(f(n), 'putar kunci', 0.5); show.mark('kunci di puncak', f(12)); cue(f(3), 'peluit naik', 0.8); cue(f(14), 'peluit turun', 0.9);
  J.pose(f(-0.5), { ...flat, ...free, x: -0.72, z: 0.3, y: F, yaw: -60, hip: 0.965, A: [-0.28, -0.42, 0.42] }, 1, 'cut').look(f(-0.5), 'licik.1', 1, {}, 'cut').gaze(f(-0.5), null); B.pose(f(-0.5), { ...flat, ...free, x: -0.1, z: 0.32, y: F, yaw: -30, hip: 0.965, A: [0.34, 0.42, 0.12] }, 1, 'cut').look(f(-0.5), 'senang.3', 1, { lick: 1.2 }, 'cut').gaze(f(-0.5), null);
  B.gaze(f(3), seen(0), 0.75, 2).look(f(4), 'kagum.1', 2).pose(f(4), { yaw: 10, A: [0.3, 0.3, 0.4], hip: 0.985 }, 4).pose(f(10), { yaw: 60 }, 10, 'soft').look(f(17), 'bingung.2', 2).look(f(LANDK + 3), 'sadar.3', 2); J.gaze(f(6), seen(0), 0.75, 2).look(f(7), 'sadar.3', 2).pose(f(7), { yaw: 0, A: [0.25, -0.4, 0.35] }, 4).pose(f(12), { yaw: 50 }, 10, 'soft').look(f(18), 'takut.1', 2);
  // Semua kepala berputar bersama, mengikuti kuncinya.
  const spots: Array<[Human, number, number, number]> = [[M, -2.55, 1.35, 60], [R, -1.75, 2.1, 40], [K, -0.95, 1.85, 30], [N, -3.1, 0.55, 80], [C, -0.1, 2.35, 10], [D, 0.75, 1.95, -10]];
  spots.forEach(([h, x, z, yaw], i) => { h.pose(f(-0.5), { ...flat, ...free, x, z, y: 0, yaw: yaw + 20, hip: 0.96, stance: 0.13, A: [0.3, 0.3 + 0.1 * (i % 3), 0.5] }, 1, 'cut').look(f(-0.5), 'marah.2', 1, {}, 'cut').gaze(f(-0.5), [-0.4, 2.2, 0.2], 0.3, 0.1).gaze(f(1 + i * 0.4), seen(0), 0.8, 2).look(f(2 + i * 0.4), i % 2 ? 'sadar.3' : 'kagum.1', 2).pose(f(3), { yaw: yaw + 55, A: [0.2, -0.45, 0.3] }, 5).pose(f(9), { yaw: yaw + 95 }, 13, 'soft').layer('tip', f(5), f(LANDK - 2), (t) => 12 * Math.sin((t / (LANDK - 7)) * Math.PI)).look(f(18), i % 2 ? 'bingung.2' : 'sadar.2', 2)
    // Pelan-pelan semuanya menoleh lagi ke kandang. Menyeringai.
    .gaze(f(ourAt + 16 + i * 3), [-0.4, 2.2, 0.2], 0.7, 3).pose(f(ourAt + 16 + i * 3), { yaw: yaw + (x > -0.6 ? 150 : 10) }, 7).look(f(ourAt + 22 + i * 3), ['licik.3', 'licik.5', 'licik.2'][i % 3], 2).fidget(f(LANDK), f(mineAt + 62), 1); });
  H.pose(f(-0.5), { x: -1.35, z: 2.6, y: 0, yaw: 60, up: 1, W: 0, beak: 0, N: [0, 0.05, 0], hr: 0, hp: 0, brow: 0, lid: 0.45, air: 0, pitch: 0 }, 1, 'cut').gaze(f(1), seen(0)).pose(f(20), { hr: 18 }, 3).pose(f(30), { hr: -14 }, 3).pose(f(ourAt + 20), { yaw: 170, brow: -1, hr: 0 }, 5).gaze(f(ourAt + 20), [-0.4, 2.2, 0.2]);
  // Mendarat tepat di pinggang Walt. Ting.
  swing.kick(f(LANDK), 52, 1.5, 24); cue(f(LANDK), 'ting', 1); cue(f(LANDK), 'cekrek', 0.7); show.mark('kunci pulang', f(LANDK + 2)); W.kick(f(LANDK + 1), 'hr', 6, 3, 6);
  // Jack... itu kan kunci kita. Oh.
  say(f(ourAt), 'b_kuncikita', { nod: 0.5 }); B.gaze(f(ourAt), head(J), 0.3, 3).look(f(ourAt), 'bingung.1', 2).pose(f(on(ourAt, 'b_kuncikita', 1)), { yaw: 40, L: [0.5, 0.05, 0.7], A: undefined }, 4).gaze(f(on(ourAt, 'b_kuncikita', 1)), KEY, 0.4, 3).gaze(f(on(ourAt, 'b_kuncikita', 4)), head(J), 0.3, 3); J.look(f(ourAt + 8), 'kaku.1', 2).gaze(f(ourAt + 10), KEY, 0.2, 3).look(f(on(ourAt, 'b_kuncikita', 3)), 'sadar.3', 2).blink(f(ohAt2 - 6), 3);
  say(f(ohAt2), 'j_oh', { nod: 0.4 }); J.look(f(ohAt2), 'kaku.2', 2).gaze(f(ohAt2 + 4), [-0.2, 2.4, 4], 0.1, 3).pose(f(ohAt2 + 4), { hsq: -0.05, hp: -4 }, 4); B.pose(f(ohAt2 + 2), { L: [0.3, -0.6, 0.3], yaw: 20 }, 5).look(f(ohAt2 + 4), 'polos.1', 2);
  // Mmm... kuncinya... aman...
  say(f(mineAt - 14), 'w_aman2', { nod: 1.2 }); W.look(f(mineAt), 'senang.5', 3, { eyeOpen: 0.02, lidL: 0, lidR: 0 }).pose(f(mineAt + 6), { R: [0.32, -0.62, -0.22], hr: 8 }, 8, 'soft').kick(f(mineAt + 18), 'ry', 0.05, 4, 4).kick(f(mineAt + 24), 'ry', 0.05, 4, 4).pose(f(mineAt + 44), { R: [0.1, -0.6, 0.44], hr: 0 }, 9, 'soft').look(f(mineAt + 48), 'tidur.1', 4);
});

/* ═════════ Lempar! ═════════ */
type Ammo = 'pie' | 'tomat' | 'telur';
const make = (a: Ammo) => (a === 'pie' ? pie() : a === 'tomat' ? tomato() : egg(0.042));
const squad: Array<[Human, number, number, Ammo, number]> = [[M, -0.95, 3.75, 'pie', 19], [R, 0.12, 3.8, 'tomat', 23], [K, 0.82, 3.42, 'telur', 16], [C, -1.85, 4.35, 'tomat', 26], [N, -0.42, 4.6, 'telur', 28], [D, 1.55, 4.3, 'pie', 32]];
revenge.to = show.length;
const volley = show.length, SMEAR = 40;
show.shot('lempar', 46, { fstop: 8, jolts: [[SMEAR, 0.5]], cam: [{ f: 0, eye: [0.0, 1.7, 0.75], at: [-0.1, 1.5, 3.9], mm: 34, via: 'line' }, { f: 12, eye: [0.0, 1.68, 0.8], at: [-0.35, 1.5, 3.85], mm: 38, via: 'soft' }, { f: 32, eye: [0.0, 1.66, 0.95], at: [-0.05, 1.46, 3.9], mm: 32, via: 'line' }, { f: 46, mm: 32 }] }, (f) => {
  J.pose(f(-0.5), { x: 60 }, 1, 'cut'); B.pose(f(-0.5), { x: 60 }, 1, 'cut');
  H.pose(f(-0.5), { x: -0.35, y: 0, z: 2.75, yaw: 180, up: 1, brow: -1, lid: 0.6, W: 0.4, beak: 0.3, N: [0, 0, 0], hp: 10, hr: 0 }, 1, 'cut').gaze(f(-0.5), [0, 2, 0]).flap(f(2), f(46), 5, 0.6, 0.9); for (const n of [5, 16, 27, 38]) H.hop(f(n), 7, 0.25);
  say(f(5), 'm_lempar', { nod: 0 });
  squad.forEach(([h, x, z, what, n], i) => {
    h.pose(f(-0.5), { ...flat, ...free, x, z, y: 0, yaw: 180, hip: 0.95, stance: 0.15, L: [0.3, 0.0, 0.5], R: [0.35, -0.1, 0.5] }, 1, 'cut').look(f(-0.5), i % 2 ? 'marah.2' : 'marah.4', 1, {}, 'cut').gaze(f(-0.5), [0, 1.9, 0], 0, 0.1);
    h.look(f(2 + i * 0.8), i % 2 ? 'licik.3' : 'marah.3', 1.5).pose(f(n - 8), { R: [0.45, 0.55, -0.6], twist: -30, bend: -10, hip: 0.9 }, 4).pose(f(n - 1), { R: [0.0, 0.15, 1.1], twist: 30, bend: 18, hip: 0.95 }, 1.8, 'slam').look(f(n - 1), i % 2 ? 'marah.3' : 'teriak.2', 1).pose(f(n + 5), { twist: 0, bend: 4, R: [0.4, 0.3, 0.3] }, 4).look(f(n + 6), i % 2 ? 'marah.2' : 'licik.2', 1.5); cue(f(n), 'wus', 0.6);
    const last = what === 'pie' && n > 30, fly = last ? 7.4 : 9, go = f(n + 0.6), to = last ? v(0.02, 1.71, 1.25) : v(-1.2 + i * 0.55, 1.9 + 0.2 * (i % 2), 0.2), path = arc(world(v(x, 1.75, z - 0.65), 0), world(to, 0), go, go + fly, last ? 0.2 : 0.4);
    prop(() => make(what), (t) => (t < f(-0.5) || t >= go + fly ? null : t < go ? { p: h.part('R', t).add(v(0, 0.05, 0)), s: what === 'telur' ? 1.2 : 1 } : { p: path(t), e: last ? [1.5 - (t - go) * 0.05, 0, (t - go) * 0.36] : [-(t - go) * 0.22, 0, (t - go) * 0.15], s: what === 'telur' ? 1.2 : 1 }));
  });
  M.pose(f(3), { L: [0.1, 0.9, 0.3] }, 3, 'pop').pose(f(9), { L: [0.05, 0.15, 1.05] }, 2, 'slam').look(f(5), 'teriak.2', 1.5); cue(f(SMEAR), 'plok', 1);
});
/** Pai mendarat di lensa: layar jadi krim, lalu meluncur turun di shot berikutnya. */
const smear = volley + SMEAR;
// Warnanya rata tanpa cahaya, supaya sama sebelum dan sesudah potongan.
onLens(() => { const t = new Toy(0.004), m = new T.MeshBasicMaterial({ color: 0xfff4e2, toneMapped: false }); t.ball(m, [0, 0, 0], [0.25, 0.22, 0.05], undefined, 72); for (let i = 0; i < 11; i++) { const a = i * 0.571 + 0.2, k = 0.05 + 0.022 * ((i * 7) % 5); t.ball(m, [Math.cos(a) * 0.26, Math.sin(a) * 0.23, 0], [k, k, 0.03], undefined, 36); } return t.done(false); }, (t) => { const a = t - smear; return a >= 0 && a < 18 ? { p: v(0.01, 0.01 - 0.5 * ease(8, 18, a), -0.3), e: [0, 0, 0.3], s: [Math.min(1.25, 0.6 + a * 0.4), Math.min(1.25, 0.6 + a * 0.4), 0.3] } : null; });
onLens(() => new T.Mesh(new T.PlaneGeometry(1.4, 1.0), new T.MeshBasicMaterial({ color: 0xfff4e2, toneMapped: false })), (t) => { const a = t - smear; return a >= 2 && a < 15 ? { p: v(0, -0.75 * ease(7, 14, a), -0.29) } : null; });

/* ═════════ Hujan pai ═════════ */
const rain = show.length;
const MUCK: Record<Ammo, number> = { pie: 0xfff4e2, tomat: 0xd8352c, telur: 0xffb81f };
export const muck: Array<{ t: number; at: V3; color: number; r: number }> = [];
/** Jeruji ke berapa, tinggi dari lantai, isinya. Bagian muka dibiarkan kosong. */
const HITS: Array<[number, number, Ammo]> = [[2, 1.3, 'pie'], [8, 1.12, 'tomat'], [5, 0.4, 'telur'], [1, 0.8, 'tomat'], [9, 0.72, 'pie'], [3, 1.78, 'telur'], [7, 0.52, 'pie'], [4, 0.3, 'tomat'], [9.45, 1.86, 'telur'], [2, 0.5, 'telur'], [6, 1.9, 'tomat'], [1.3, 1.72, 'pie']];
// Hujan pai! ASYIIIK! Mulutnya dibuka lebar, satu pai masuk. Kamu seneng, ya?
const BROW = 13, JOY = 21, CHEEK = JOY + 14, HAP = on(JOY, 'b_hujan', 2) + 12, FUN = HAP + 20, RAINEND = FUN + beat(secs('j_seneng')) + 16;
show.shot('hujan pai', RAINEND, { near: true, fstop: 8, jolts: [[10, 0.2], [24, 0.25], [38, 0.2], [52, 0.3]], cam: [{ f: 0, eye: [0.45, 2.15, 4.1], at: [0.02, 2.04, 0.2], mm: 38, via: 'line' }, { f: JOY - 2, mm: 40, via: 'soft' }, { f: JOY + 9, eye: [0.2, 2.14, 3.8], at: [-0.14, 2.08, 0.2], mm: 48, via: 'line' }, { f: HAP + 8, eye: [0.15, 2.12, 3.6], at: [-0.14, 2.06, 0.2], mm: 52, via: 'soft' }, { f: FUN + 2, eye: [0.25, 2.12, 3.7], at: [0.04, 2.08, 0.1], mm: 48, via: 'line' }, { f: RAINEND, mm: 50 }] }, (f) => {
  J.pose(f(-0.5), { ...flat, ...free, x: 0.27, z: -0.12, y: F, yaw: 4, hip: 0.66, bend: 12, A: [0.1, 0.05, 0.45] }, 1, 'cut').look(f(-0.5), 'takut.4', 1, {}, 'cut').gaze(f(-0.5), [0, 1.6, 4], 0, 0.1);
  B.pose(f(-0.5), { ...flat, ...free, x: -0.25, z: -0.1, y: F, yaw: 2, hip: 0.68, bend: 12, A: [0.1, 0.05, 0.45] }, 1, 'cut').look(f(-0.5), 'takut.1', 1, {}, 'cut').gaze(f(-0.5), [0, 1.6, 4], 0, 0.1);
  J.pin('L', f(-0.5), f(FUN - 4), (t) => B.part('chest', t, [-0.14, 0.02, 0.08]), { in: 0, out: 3, space: 'world' }); B.pin('R', f(-0.5), f(JOY - 3), (t) => J.part('pelvis', t, [0.12, 0.25, 0.08]), { in: 0, space: 'world' }); J.tremble(f(0), f(FUN - 6), 0.9); B.tremble(f(0), f(JOY - 3), 0.9);
  HITS.forEach(([bar, y, what], i) => {
    const n = 6 + i * ((RAINEND - 14) / HITS.length), t0 = f(n - 8), t1 = f(n), to = nearBar(bar, y), x = squad[i % 6][1], fly = arc(world(v(x, 1.7, 3.2), 0), world(to, 0), t0, t1, 0.35);
    prop(() => make(what), (t) => (t >= Math.max(t0, f(0)) && t < t1 ? { p: fly(t), e: [-(t - t0) * 0.2, 0, (t - t0) * 0.15], s: 1.15 } : null));
    muck.push({ t: t1, at: [to.x, y, to.z + 0.02], color: MUCK[what], r: 0.095 }); cue(t1, 'plok', 0.6); bursts.add(what === 'pie' ? 'cream' : 'crumb', t1, world(to, 0), { n: 5, size: 0.014, speed: 1.2 });
  });
  // Tiga lolos dari celah jeruji: kening Jack, pipi Jack, dan mulut Benny. Hap. Enak juga.
  const slip = (n: number, what: Ammo, to: () => T.Vector3) => { const t0 = f(n - 8), t1 = f(n); let fly: null | ((t: number) => T.Vector3) = null; prop(() => make(what), (t) => { if (t < Math.max(t0, f(0)) || t >= t1) return null; fly ??= arc(world(v(0.1, 1.7, 3.2), 0), to(), t0, t1, 0.3); return { p: fly(t), e: [-(t - t0) * 0.2, 0, (t - t0) * 0.15] }; }); cue(t1, 'plok', 1); };
  slip(BROW, 'pie', () => J.part('head', f(BROW), [0, 0.1, 0.2])); slip(CHEEK, 'tomat', () => J.part('head', f(CHEEK), [0.1, -0.02, 0.2])); slip(HAP, 'pie', () => B.part('head', f(HAP), [0, -0.05, 0.25]));
  J.kick(f(BROW), 'hp', 16, 5, 4).look(f(BROW), 'sakit.5', 1).look(f(BROW + 7), 'kesal.1', 1.5).kick(f(CHEEK), 'hr', 14, 5, 4).look(f(CHEEK), 'sakit.5', 1).look(f(CHEEK + 7), 'marah.1', 1.5);
  say(f(JOY), 'b_hujan', { nod: 0.4 }); B.look(f(JOY - 4), 'sadar.1', 1.5).look(f(JOY + 2), 'kagum.2', 1.5).pose(f(JOY - 2), { hip: 0.86, bend: 4, hsq: 0.05 }, 4).look(f(on(JOY, 'b_hujan', 2)), 'senang.3', 1.5).pose(f(on(JOY, 'b_hujan', 2)), { A: [0.4, 0.75, 0.25], hip: 0.95, hp: 12 }, 3, 'pop').kick(f(HAP), 'hp', 8, 5, 4).look(f(HAP), 'kunyah.2', 1.2).pose(f(HAP + 4), { A: [0.0, 0.0, 0.42], hp: 0, hsq: 0, hip: 0.9 }, 4).look(f(HAP + 4), 'cinta.1', 1.5, { puff: 0.7 }); cue(f(HAP), 'hap', 0.9); cue(f(HAP + 8), 'nyam', 0.7);
  for (let n = HAP + 9, i = 0; n < RAINEND - 2; n += 6, i++) B.look(f(n), i % 2 ? 'kunyah.1' : 'kunyah.2', 1.4).kick(f(n), 'hp', -3, 6, 3);
  // Jack menatapnya. Benny mengangguk dengan pipi penuh.
  J.gaze(f(FUN - 8), head(B), 0.4, 3).look(f(FUN - 7), 'jijik.1', 2).look(f(FUN), 'bosan.1', 2).pose(f(FUN - 5), { hip: 0.86, bend: 6, L: [0.3, -0.5, 0.3] }, 5); say(f(FUN), 'j_seneng', { nod: 0.5 }); B.gaze(f(FUN + 12), head(J), 0.3, 3); for (const n of [FUN + 17, FUN + 23]) B.pose(f(n), { hp: -14 }, 2.6).pose(f(n + 3), { hp: 6 }, 2.6);
});
const wiped = { t: 1e9 };
export const wipe = (t: number) => { wiped.t = t; };
wear('jack', () => splat(0xfff4e2, 0.1, 4), (t) => (t >= rain + BROW && t < wiped.t ? { p: v(-0.05, 0.15, 0.14), e: [-0.72, -0.25, 0.4], s: Math.min(1, 0.4 + (t - rain - BROW) / 3) } : null));
wear('jack', () => splat(0xd8352c, 0.062, 9), (t) => (t >= rain + CHEEK && t < wiped.t ? { p: v(0.125, -0.06, 0.15), e: [0.2, 0.68, 1.4], s: Math.min(1, 0.4 + (t - rain - CHEEK) / 3) } : null));

/* ═════════ Walt bangun ═════════ */
// Satu tempat kamera di samping bangku kusir: berputar dari Walt ke gerombolan, balik ke Walt, lalu ke kandang.
const yawn = show.length;
/** Tempat berdiri gerombolan dilihat dari samping bangku kusir. */
const YARD: Array<[Human, number, number]> = [[M, 1.0, 2.9], [R, 0.2, 3.9], [K, 1.6, 3.7], [C, -1.3, 5.5], [N, -1.2, 2.3], [D, -0.2, 4.6]];
const SEATCAM: V3 = [5.0, 2.3, 3.3], CROWD: V3 = [0.1, 1.28, 3.5], WALTFACE: V3 = [2.32, 2.28, 0.12];
const NOISE = 4, FREEZE = NOISE + 14, NOPE = NOISE + beat(secs('w_ribut')) + 5, NOPEEND = NOPE + beat(secs('m_nggakada')), HMM = NOPEEND + 14, SQUINT = HMM + beat(secs('w_hmm')) + 16;
show.shot('walt bangun', SQUINT, { fstop: 8, cam: [{ f: 0, eye: [4.6, 2.3, 3.0], at: WALTFACE, mm: 46, via: 'line' }, { f: FREEZE - 3, eye: SEATCAM, at: [2.2, 2.26, 0.3], mm: 42, via: 'soft' }, { f: FREEZE + 5, at: CROWD, mm: 36, via: 'soft' }, { f: NOPE - 4, mm: 38, via: 'line' }, { f: NOPE + 5, at: calm(head(M), 3, [-0.1, -0.05, 0]), mm: 58, via: 'soft' }, { f: NOPEEND, mm: 60, via: 'line' }, { f: NOPEEND + 9, eye: [4.7, 2.36, 3.0], at: WALTFACE, mm: 60, via: 'soft' }, { f: SQUINT, eye: [4.5, 2.36, 2.8], mm: 66, via: 'line' }] }, (f) => {
  // Hoaaaahm... ada ribut apa ini? Semua membeku, lalu senjatanya lenyap ke balik punggung.
  say(f(NOISE), 'w_ribut', { nod: 0.8 }); W.pose(f(1), { A: [0.55, 0.9, 0.1], bend: -16, hp: 26, sq: 0.06, hatT: 0 }, 9, 'soft').look(f(2), 'tidur.2', 3, { mouthOpen: 1.1 }).look(f(on(NOISE, 'w_ribut', 1) - 4), 'silau.1', 3, { teeth: 0 }).pose(f(on(NOISE, 'w_ribut', 1) - 5), { L: [0.12, -0.62, 0.42], R: [-0.05, 0.3, 0.45], bend: 0, hp: 0, sq: 0 }, 7).pose(f(NOPE - 8), { twist: -34, hy: -44, R: [0.3, -0.55, 0.2] }, 6).look(f(NOPE - 6), 'silau.2', 2.5, { teeth: 0 }); cue(f(2), 'menguap', 0.6);
  YARD.forEach(([h, x, z], i) => {
    const q = FREEZE + 3 + i * 1.2;
    h.pose(f(-0.5), { ...flat, ...free, x, z, yaw: 172, hip: 0.93, stance: 0.15, R: [0.45, 0.55, -0.45], L: [0.3, 0.1, 0.6], twist: -20, bend: -6 }, 1, 'cut').look(f(-0.5), 'marah.3', 1, {}, 'cut').gaze(f(-0.5), [0, 2, 0], 0, 0.1).pose(f(1), { R: [0.4, 0.7, -0.3], twist: -8 }, 3);
    h.look(f(q), 'sadar.1', 1.2).gaze(f(q), [2.3, 2.2, 0.1], 0.4, 1.5).pose(f(q + 6), { R: [0.22, -0.5, -0.62], L: [0.22, -0.5, -0.62], yaw: [100, 95, 120, 80, 100, 130][i], hip: 0.985, twist: 0, bend: 0 }, 3, 'pop');
    // Bersiul, melihat awan, pura-pura tidak kenal. Sekali-sekali melirik: sudah belum?
    if (h !== M) { h.look(f(q + 11), ['tiup.1', 'polos.2', 'tiup.1', 'polos.1', 'manis.1', 'tiup.1'][i], 2).gaze(f(q + 10), [6 - i * 1.4, 5.8, 1 - i * 0.6], 0.5, 3); h.gaze(f(NOPE + 6 + i * 3), [2.3, 2.2, 0.1], 0.15, 1.6).look(f(NOPE + 6 + i * 3), i % 2 ? 'takut.3' : 'kaku.1', 1.2).gaze(f(NOPE + 14 + i * 3), [6 - i * 1.4, 5.8, 1 - i * 0.6], 0.5, 2).look(f(NOPE + 14 + i * 3), ['polos.1', 'tiup.1', 'polos.2', 'tiup.1', 'tiup.1', 'manis.1'][i], 1.5); }
    h.layer('hr', f(q + 12), f(SQUINT + 200), (t) => 9 * Math.sin(t * 0.24 + i)).layer('tip', f(q + 13), f(SQUINT + 200), (t) => 16 * Math.max(0, Math.sin(t * 0.28 + i * 1.7)));
  });
  R.pose(f(FREEZE + 16), { L: [0.12, 0.62, 0.16] }, 4).layer('lx', f(FREEZE + 20), f(SQUINT + 60), (t) => 0.1 * Math.sin(t * 0.55)); K.pose(f(FREEZE + 16), { RF: [0.05, -0.82, 0.3] }, 4).layer('rfz', f(FREEZE + 18), f(SQUINT + 60), (t) => 0.25 * Math.sin(t * 0.5)); cue(f(FREEZE + 14), 'siul ramai', 0.9);
  // Moe menyeringai: nggak ada apa-apa, Pak Sheriff!
  M.look(f(FREEZE + 14), 'kaku.2', 2).gaze(f(FREEZE + 14), head(W), 0.3, 2); say(f(NOPE), 'm_nggakada', { nod: 0.9 }); M.pose(f(NOPE - 1), { L: [0.42, 0.35, 0.4] }, 3, 'pop').layer('lx', f(NOPE + 2), f(NOPEEND - 3), (t) => 0.18 * Math.sin(t * 0.8)).look(f(NOPE + 10), 'manis.2', 2).pose(f(NOPEEND - 2), { L: [0.22, -0.5, -0.62] }, 3).look(f(NOPEEND), 'tiup.1', 2).gaze(f(NOPEEND + 1), [6, 5.8, 1], 0.5, 3);
  // Hmmmmm... Menyipit, dari kiri ke kanan, satu per satu.
  say(f(HMM), 'w_hmm', { nod: 0.3 }); W.gaze(f(NOPEEND + 4), [-1.4, 1.5, 4], 0.1, 2).look(f(HMM), 'selidik.1', 2).kick(f(HMM), 'hat', 0.03, 4, 4).gaze(f(HMM + 6), [0.2, 1.5, 4], 0.1, 4).gaze(f(HMM + 14), [1.6, 1.4, 3.7], 0.1, 4).look(f(HMM + 14), 'selidik.3', 2).pose(f(HMM + 14), { hr: 10, bend: 8 }, 4).gaze(f(HMM + 22), [-0.2, 1.5, 4], 0.1, 3).look(f(HMM + 24), 'bingung.2', 2).pose(f(HMM + 24), { hr: -6, bend: 0 }, 4);
  H.pose(f(-0.5), { x: 0.55, z: 2.55, y: 0, yaw: 180, brow: -1, lid: 0.55, W: 0.5, up: 1, hr: 0, hp: 0, beak: 0.3, N: [0, 0, 0] }, 1, 'cut').gaze(f(-0.5), [0, 2, 0]).pose(f(FREEZE + 8), { W: 0, brow: 0.4, lid: 0.42, yaw: 110, beak: 0 }, 3, 'pop').gaze(f(FREEZE + 8), null); for (let n = FREEZE + 18, i = 0; n < SQUINT; n += 13, i++) { H.peck(f(n), [0.02 * (i % 3 - 1), -0.3, 0.1], -62); cue(f(n), 'tok', 0.4); }
  J.pose(f(-0.5), { ...flat, ...free, x: 0.42, z: 0.08, y: F, yaw: 70, hip: 0.66, bend: 10, A: [0.2, 0.1, 0.4] }, 1, 'cut').look(f(-0.5), 'takut.2', 1, {}, 'cut').gaze(f(-0.5), head(W), 0, 0.1); B.pose(f(-0.5), { ...flat, ...free, x: -0.05, z: 0.3, y: F, yaw: 66, hip: 0.68, bend: 10, L: [0.1, -0.4, 0.5], R: [-0.1, -0.05, 0.42] }, 1, 'cut').look(f(-0.5), 'kunyah.1', 1, {}, 'cut').gaze(f(-0.5), null);
  J.look(f(12), 'sadar.1', 1.5).look(f(30), 'takut.3', 2); for (let n = 5, i = 0; n < SQUINT; n += 6, i++) B.look(f(n), i % 2 ? 'kunyah.2' : 'kunyah.1', 1.3).kick(f(n), 'hp', -5, 5, 3).pose(f(n), { hr: i % 2 ? 6 : -6 }, 3);
});
const ammoEnd = { t: 1e9 };
squad.forEach(([h, , , what]) => prop(() => make(what), (t) => (t >= yawn - 0.5 && t < ammoEnd.t ? { p: h.part('R', t).add(v(0, 0.05, 0)), s: what === 'telur' ? 1.2 : 1 } : null)));

/* ═════════ Dua malaikat ═════════ */
// Tahanan...? Siang, Pak Sheriff. Dua lingkaran suci. Satu jilatan secepat kilat.
const ASK2 = 7, HALO = ASK2 + beat(secs('w_tahanan')) - 2, NOON = HALO + 8, NOONEND = NOON + 4 + beat(secs('b_siangpak')), LICK = NOONEND + 7, GOOD = LICK + 17, NOD = GOOD + beat(secs('w_anak')) + 2;
show.shot('malaikat', NOD, { join: true, fstop: 8, cam: [{ f: 0 }, { f: HALO - 6, eye: [4.4, 2.36, 2.8], at: [2.2, 2.27, 0.12], mm: 60, via: 'line' }, { f: HALO + 2, eye: [2.6, 2.36, 3.9], at: [0.46, 2.34, 0.1], mm: 46, via: 'soft' }, { f: LICK, eye: [2.3, 2.36, 3.7], at: [0.44, 2.34, 0.1], mm: 50, via: 'soft' }, { f: LICK + 9, mm: 52, via: 'line' }, { f: GOOD + 1, eye: [4.3, 2.36, 3.0], at: [2.0, 2.27, 0.1], mm: 50, via: 'soft' }, { f: NOD, mm: 52, via: 'line' }] }, (f) => {
  // Kunci? Ada. Tahanan?
  W.gaze(f(0), null).pose(f(1), { twist: -34, hy: -84, hp: -20, R: [0.25, -0.5, -0.5], hr: 0 }, 5).look(f(1), 'selidik.3', 2); swing.kick(f(5), 26, 1.8, 12); cue(f(5), 'ting', 0.7);
  say(f(ASK2), 'w_tahanan', { nod: 0.4 }); W.pose(f(ASK2 + 3), { twist: -52, hy: -88, hp: 4 }, 5).gaze(f(ASK2 + 3), head(J), 0, 2);
  J.pose(f(1), { ...flat, ...free, x: 0.72, z: 0.08, y: F, yaw: 62, hip: 0.74, bend: 10, A: [0.2, 0.1, 0.4] }, 5, 'soft').look(f(HALO - 5), 'sadar.3', 1.2).pose(f(HALO - 3), { hip: 0.965, bend: 0, A: [-0.28, -0.42, 0.42], stance: 0.05, yaw: 48 }, 3, 'pop').look(f(HALO - 2), 'manis.2', 1.5).gaze(f(HALO - 3), head(W), 0.2, 1.5);
  B.pose(f(1), { ...flat, ...free, x: 0.08, z: 0.16, y: F, yaw: 56, hip: 0.8, bend: 6, L: [0.1, -0.4, 0.5], R: [-0.1, -0.05, 0.42] }, 5, 'soft').look(f(HALO - 4), 'sadar.1', 1.2).pose(f(HALO - 1), { hip: 0.965, bend: 0, A: [-0.28, -0.42, 0.42], stance: 0.05, yaw: 44 }, 3, 'pop').look(f(HALO), 'manis.1', 1.5, { puff: 0.7 }).gaze(f(HALO - 1), head(W), 0.2, 1.5);
  show.mark('malaikat', f(HALO)); cue(f(HALO), 'malaikat', 0.9);
  say(f(NOON), 'j_siang', { nod: 0.6 }); say(f(NOON + 4), 'b_siangpak', { nod: 0.6 }); J.layer('hr', f(NOON), f(LICK - 2), (t) => 6 * Math.sin(t * 0.24)); B.layer('hr', f(NOON), f(LICK - 2), (t) => -6 * Math.sin(t * 0.24));
  // Lidah Benny menyambar krim di pipi Jack. Secepat kilat, lalu suci lagi.
  B.pose(f(LICK), { x: 0.26, hy: 52, lean: 0, side: -8, hsq: 0.04 }, 2).look(f(LICK), 'ngiler.2', 1, { lick: 1.8 }).look(f(LICK + 6), 'manis.2', 1.2).pose(f(LICK + 6), { x: 0.08, hy: 0, side: 0, hsq: 0 }, 2, 'pop'); J.look(f(LICK + 1), 'jijik.1', 1).look(f(LICK + 8), 'manis.1', 1.2); cue(f(LICK + 1), 'jilat', 1);
  B.blink(f(LICK + 11), 3).blink(f(LICK + 16), 3); J.blink(f(LICK + 13), 3);
  // Hmm. Anak baik.
  W.look(f(LICK - 8), 'selidik.1', 2).pose(f(LICK - 6), { hp: -4, hr: 12, bend: 8 }, 5).look(f(LICK + 8), 'bingung.2', 1.5).pose(f(LICK + 8), { hr: -8, bend: 2 }, 4); say(f(GOOD), 'w_anak', { nod: 0.6 }); W.look(f(on(GOOD, 'w_anak', 1) - 3), 'senang.5', 2).pose(f(on(GOOD, 'w_anak', 1) - 3), { hr: 0, bend: 0 }, 4); for (const w of [1, 2]) W.pose(f(on(GOOD, 'w_anak', w)), { hp: -14 }, 2.6).pose(f(on(GOOD, 'w_anak', w) + 4), { hp: 6 }, 3);
});
const angel = show.at('malaikat'), halosEnd = { t: 1e9 };
wear('jack', halo, (t) => { const a = t - angel; return a > 0 && t < halosEnd.t ? { p: v(0, 0.44 + 0.012 * Math.sin(a * 0.2), 0), s: Math.min(1, a / 4) } : null; });
wear('benny', halo, (t) => { const a = t - angel - 2; return a > 0 && t < halosEnd.t ? { p: v(0, 0.38 + 0.012 * Math.sin(a * 0.2 + 1), 0), s: Math.min(1, a / 4) } : null; });

/* ═════════ Tidur lagi ═════════ */
const NAP = 6, YAAH = NAP + 14, WAVE = YAAH + beat(secs('k_yaah')) + 2, QUIET = WAVE + 30;
show.shot('tidur lagi', QUIET, { join: true, fstop: 9, cam: [{ f: 0 }, { f: NAP + 7, eye: [4.6, 2.34, 3.1], at: [2.3, 2.2, 0.1], mm: 48, via: 'line' }, { f: YAAH + 1, eye: SEATCAM, at: CROWD, mm: 37, via: 'soft' }, { f: WAVE - 3, mm: 38, via: 'line' }, { f: WAVE + 7, eye: [4.6, 2.3, 4.2], at: [0.35, 2.0, 0.7], mm: 36, via: 'soft' }, { f: QUIET, eye: [4.8, 2.3, 4.6], at: [0.3, 1.9, 0.9], mm: 34 }] }, (f) => {
  // Beres. Kembali tidur seketika.
  W.gaze(f(0), null).pose(f(1), { L: [0.05, 0.62, 0.3], twist: -8, hy: -8, hp: 0 }, 4).pose(f(NAP), { twist: 0, hy: 0, bend: -8, hp: -26, hatT: 30 }, 3).look(f(NAP), 'tidur.1', 2).pose(f(NAP + 4), { L: [0.12, -0.62, 0.42], R: [0.1, -0.6, 0.44] }, 5); cue(f(NAP + 7), 'dengkur', 0.9);
  // Yaaaah... Gerombolan bubar, menggerutu.
  say(f(YAAH), 'k_yaah', { nod: 0.5 }); K.plant(f(YAAH - 6), 3);
  YARD.forEach(([h, x, z], i) => { h.gaze(f(YAAH - 8 + i), head(W), 0.4, 2).look(f(YAAH - 7 + i), 'selidik.1', 2).look(f(YAAH + i), i % 2 ? 'kesal.1' : 'kesal.3', 2).pose(f(YAAH + i), { A: [0.45, -0.3, 0.3], hsq: -0.05, hip: 0.92 }, 3, 'pop').gaze(f(YAAH + 14 + i), null).pose(f(YAAH + 14 + i * 1.5), { yaw: i % 2 ? 80 : -86, hsq: 0, A: [0.2, -0.85, 0.1], hip: 0.95 }, 5).pose(f(YAAH + 18 + i * 1.5), { x: (i % 2 ? 1 : -1) * 5 + x, z }, 74, 'line'); });
  H.gaze(f(YAAH), [0.2, 2.0, 0.2]).pose(f(YAAH + 2), { brow: -1, lid: 0.6, N: [0, 0.04, 0.03], yaw: 200 }, 4).pose(f(YAAH + 14), { x: -0.9, z: 1.9, yaw: 230 }, 20, 'line').pose(f(QUIET - 22), { x: -2.0, z: 1.3 }, 20, 'line'); cue(f(YAAH + 4), 'petok galak', 0.6);
  // Dua malaikat melambai manis ke gerombolan, lalu cepat-cepat melipat tangan lagi.
  J.look(f(WAVE - 2), 'licik.4', 2).gaze(f(WAVE - 2), [0.4, 1.4, 4], 0.35, 2).pose(f(WAVE), { L: [0.42, 0.5, 0.34], yaw: 40 }, 3, 'pop').layer('lx', f(WAVE + 2), f(QUIET - 4), (t) => 0.2 * Math.sin(t * 0.8)).look(f(WAVE + 8), 'senang.2', 2); B.look(f(WAVE), 'tawa.2', 2).gaze(f(WAVE - 1), [0.2, 1.4, 4], 0.35, 2).pose(f(WAVE + 2), { R: [0.42, 0.55, 0.34], yaw: 36 }, 3, 'pop').layer('rx', f(WAVE + 4), f(QUIET - 3), (t) => 0.2 * Math.sin(t * 0.85 + 1));
  J.pose(f(QUIET - 5), { L: [-0.28, -0.42, 0.42] }, 4).look(f(QUIET - 5), 'manis.2', 2); B.pose(f(QUIET - 4), { R: [-0.28, -0.42, 0.42] }, 4).look(f(QUIET - 4), 'manis.1', 2);
});
ammoEnd.t = show.find('tidur lagi').f(YAAH); halosEnd.t = show.find('tidur lagi').f(WAVE - 1);
