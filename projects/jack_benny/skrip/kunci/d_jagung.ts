/** Kunci · babak 4: jejak jagung. Ayamnya mengambilkan kunci, hampir sampai di tangan, lalu ditelan. */
import * as T from 'three';
import { corn, kernel } from 'rigmo/assets/slapstick';
import type { V3 } from 'rigmo/sim/acting/human';
import { calm } from 'rigmo/sim/acting/show';
import { F, NEST, arc, beat, benny as B, bursts, cue, hen as H, inSet, jack as J, moe as M, on, prop, queue, rock, rosa as R, say, secs, show, swing, v, walt as W, word, world } from './panggung';
import { head, keyPoint } from './a_buka';
import { flat } from './b_tangan';
import { munch } from './c_karet';

/** Kapan kunci pindah tangan. */
export const keyLife = { beak: 0, gone: 0 };
const deck = (x: number, z: number, y = 0.02) => v(x, F + y, z);
const henHead = (t: number) => H.headAt(t);
const both = (t: number) => B.part('L', t).lerp(B.part('R', t), 0.5);

/* ═════════ Jagung jatuh ═════════ */
// Sebutir jagung jatuh, ayam turun memakannya, dan Jack menyambung tiga hal: ayam, jagung, kunci.
const OLD = 4, DROPS = OLD + beat(secs('j_tua')) - 4, LANDS = DROPS + 13, PEEP = LANDS - 4, DOWN = PEEP + 11, PECK = DOWN + 23, [likesAt, thinkAt, ideaAt, noAt, grabAt] = queue(PECK + 6, ['j_suka', 6], ['j_nyambung', 6], ['j_ide2', 4], ['b_ohnggak', 3]), STEAL = grabAt + 2, COBEND = STEAL + beat(secs('b_jagungku')) + 6;
const [henWord, cornWord, keyWord] = [0, 1, 2].map((n) => on(thinkAt, 'j_nyambung', n));
/** Tiarap dengan dagu di lantai, muka menoleh ke penonton. Badannya rebah, jadi tiga sudut kepalanya ikut terputar. */
const FACING = { hp: 33, hy: -94, hr: -98 };
/** Arah mata saat tiarap: kiri +, atas +. */
const peek = (t: number, x: number, y: number) => J.face.to(t, { lookX: x, lookY: y }, 2, 'snap');
const eaten = { grain: 0 };
let steal = 0;
show.shot('jagung jatuh', COBEND, { fstop: 5.6, cam: [{ f: 0, eye: [1.75, 1.74, 3.4], at: [0.92, 1.54, 0.2], mm: 43, via: 'line' }, { f: DROPS - 1, eye: [1.7, 1.68, 3.2], at: [0.95, 1.52, 0.2], mm: 44, via: 'soft' },
  // Ikut butirnya, lalu ayam yang turun, sampai dipatuk.
  { f: LANDS + 1, eye: [1.9, 1.62, 3.0], at: [1.44, 1.2, 0.12], mm: 50, via: 'soft' }, { f: DOWN - 1, at: [1.64, 1.45, -0.02], mm: 45, via: 'line' }, { f: DOWN + 9, eye: [1.85, 1.56, 2.9], at: [1.54, 1.28, 0.08], mm: 47, via: 'soft' }, { f: PECK - 1, at: [1.52, 1.24, 0.06], mm: 54, via: 'soft' }, { f: likesAt + 3, eye: [1.45, 1.5, 2.6], at: [1.33, 1.34, 0], mm: 60, via: 'line' }, { f: henWord - 2, mm: 62, via: 'out' },
  // Ayam. Jagung. Kunci. Kamera menunjuk satu-satu mengikuti pikirannya.
  { f: henWord + 3, at: [1.54, 1.4, -0.44], mm: 84, via: 'line' }, { f: cornWord - 3, mm: 87, via: 'out' }, { f: cornWord + 2.5, at: calm((t) => inSet(both(t)), 2), mm: 84, via: 'line' }, { f: keyWord - 3, mm: 87, via: 'out' }, { f: keyWord + 2.5, at: [2.07, 1.57, 0.12], mm: 90, via: 'line' }, { f: keyWord + 11, mm: 95, via: 'out' }, { f: ideaAt - 1, at: [1.22, 1.42, 0.05], mm: 62, via: 'line' }, { f: ideaAt + 14, eye: [1.5, 1.52, 2.4], at: [1.2, 1.46, 0.05], mm: 64 },
  { f: noAt + 5, eye: [1.75, 1.95, 3.5], at: [0.84, 1.88, 0.25], mm: 45, via: 'line' }, { f: COBEND, eye: [1.65, 1.95, 3.35], mm: 46 }] }, (f) => {
  M.pose(f(-0.5), { x: 60 }, 1, 'cut'); R.pose(f(-0.5), { x: 60 }, 1, 'cut');
  // Jack tiarap, dagu di lantai. Benny di sebelahnya makan jagung dengan tenang.
  J.pose(f(-0.5), { ...flat, x: 0.78, z: -0.02, y: F - 0.02, yaw: 72, air: 1, hip: 0.17, spin: 97, bend: 2, ...FACING, LF: [0.12, -0.98, 0.02], RF: [0.14, -0.96, 0.02], L: [0.55, 0.55, 0.3], R: [0.55, 0.5, 0.35], neck: 0 }, 1, 'cut').look(f(-0.5), 'bosan.4', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pose(f(-0.5), { ...flat, x: 0.62, z: 0.52, y: F, yaw: 52, hip: 0.22, bend: 8, LF: [0.22, -0.2, 0.93] as V3, RF: [0.12, -0.18, 0.95] as V3, air: 0, spin: 0, A: [-0.12, -0.12, 0.5] }, 1, 'cut').gaze(f(-0.5), [2.4, 3.6, 3], 0.1, 0.1);
  munch(f(-0.5), f(noAt - 2));
  say(f(OLD), 'j_tua', { nod: 0.4 }); J.look(f(OLD + 12), 'sedih.1', 2).look(f(OLD + 28), 'bosan.1', 2); cue(f(1), 'helaan', 0.6);
  // Dagunya diguling-gulingkan, jarinya mengetuk lantai, kakinya mengayun. Bosan setengah mati.
  J.layer('hr', f(0), f(LANDS - 3), (t) => 7 * Math.sin(t * 0.26)).layer('ry', f(0), f(likesAt), (t) => 0.07 * Math.max(0, Math.sin(t * 0.8))).layer('ly', f(0), f(likesAt), (t) => 0.07 * Math.max(0, Math.sin(t * 0.8 + 1.4))).layer('lfz', f(0), f(ideaAt), (t) => -0.32 * Math.max(0, Math.sin(t * 0.2))).layer('rfz', f(0), f(ideaAt), (t) => -0.32 * Math.max(0, Math.sin(t * 0.2 + 3.1))).kick(f(OLD + 4), 'hp', -7, 1.6, 8);
  // Satu butir menggelinding keluar jeruji.
  const drop = f(DROPS), bounce = f(DROPS + 7), land = f(LANDS), grain = deck(1.66, 0.1, 0.0);
  eaten.grain = f(PECK);
  prop(kernel, (t) => (t >= drop && t < eaten.grain ? { p: world(t < bounce ? arc(v(0.86, F + 0.72, 0.62), deck(1.35, 0.3), drop, bounce, 0.1)(t) : arc(deck(1.35, 0.3), grain, bounce, land, 0.05)(t), t), e: [0, 0, (t - drop) * 0.5 * (t < land ? 1 : 0)], s: 1.7 } : null));
  cue(bounce, 'tik', 0.8); cue(land, 'tik', 0.5);
  J.look(f(LANDS - 2), 'selidik.2', 2); peek(f(LANDS - 3), 0.7, -0.6); peek(f(DOWN + 2), 1, 0.4); peek(f(PECK - 6), 0.9, -0.2);
  // Ayam membuka satu mata, turun, berjalan sok penting, mematuk.
  H.pose(f(-0.5), { x: NEST[0], y: NEST[1], z: NEST[2], yaw: -90, up: 0.4, lid: 0.8, brow: 0, N: [0, 0, 0], beak: 0, comb: 0 }, 1, 'cut').gaze(f(PEEP), () => grain).pose(f(PEEP), { lid: 0.42, N: [0, 0.05, 0.03], hr: 18, brow: 0.3 }, 2.5).pose(f(PEEP + 6), { hr: -14 }, 2.5); cue(f(PEEP + 1), 'petok kecil', 0.7);
  H.hop(f(DOWN), 9, 0.22).flap(f(DOWN), f(DOWN + 10), 8, 0.6, 0.9).pose(f(DOWN), { x: 2.02, z: 0.18, y: F, yaw: -88, hr: 0, up: 0.86 }, 9, 'line').pose(f(DOWN + 10), { x: 1.88 }, 10, 'line'); cue(f(DOWN + 9), 'tap', 0.5);
  H.pose(f(PECK - 5), { x: 1.86, yaw: -96 }, 3).peck(f(PECK), [0, -0.27, 0.1], -62); cue(f(PECK), 'tok', 0.9);
  H.hop(f(PECK + 2), 7, 0.08).pose(f(PECK + 2), { x: 1.53, z: -0.44, yaw: 20 }, 7, 'line').pose(f(PECK + 6), { N: [0, 0.07, -0.02], hp: 24, lid: 0.8 }, 3).kick(f(PECK + 7), 'ny', 0.02, 6, 6).pose(f(PECK + 14), { hp: 0, lid: 0.42, N: [0, 0.02, 0] }, 4); cue(f(PECK + 7), 'glek', 0.5);
  for (const n of [likesAt + 14, likesAt + 30, henWord + 6]) H.pose(f(n), { hr: 20, hy: 24 }, 2.5).pose(f(n + 7), { hr: -6, hy: 0 }, 2.5); cue(f(henWord + 3), 'petok kecil', 0.6);
  // Ayam... suka jagung. Ayam. Jagung. Kunci.
  J.look(f(PECK + 1), 'sadar.3', 1.5).pose(f(PECK + 1), { hsq: 0.05 }, 2, 'pop').pose(f(PECK + 7), { hsq: 0 }, 3); say(f(likesAt), 'j_suka', { nod: 0.4 }); J.look(f(likesAt + 2), 'selidik.3', 2); peek(f(likesAt - 1), 1, 0.15); J.look(f(on(likesAt, 'j_suka', 1)), 'bingung.1', 2);
  say(f(thinkAt), 'j_nyambung', { nod: 0.4 }); [[henWord, 1, 0.1], [cornWord, -0.55, 0.95], [keyWord, 0.95, 0.75]].forEach(([n, x, y], i) => { peek(f(n - 1), x, y); J.kick(f(n), 'hr', i === 1 ? -5 : 5, 3, 5); J.face.ch.browYL.kick(f(n), 0.4, 5, 3); cue(f(n + 1), ['tik', 'tik', 'ting'][i], i === 2 ? 0.8 : 0.5); }); show.mark('kunci dilirik', f(keyWord + 3));
  J.look(f(keyWord), 'sadar.1', 1.5).look(f(keyWord + 8), 'licik.4', 1.5);
  // AKU PUNYA IDE!
  say(f(ideaAt), 'j_ide2', { nod: 0.3 }); peek(f(ideaAt - 3), -0.1, 0.1); J.pose(f(ideaAt - 1), { spin: 84, bend: -14, hsq: 0.1 }, 3, 'pop').look(f(ideaAt), 'licik.5', 1.5).look(f(on(ideaAt, 'j_ide2', 2)), 'senang.3', 1.5).pose(f(ideaAt + 10), { hsq: 0 }, 4); cue(f(ideaAt - 2), 'ide', 0.9);
  // Benny berhenti mengunyah, memeluk jagungnya.
  B.look(f(noAt - 3), 'sadar.3', 1.5).pose(f(noAt - 3), { hy: 34, hp: -8, A: [-0.14, -0.2, 0.42] }, 4).gaze(f(noAt - 3), head(J), 0.2, 2); say(f(noAt), 'b_ohnggak', { nod: 0.5 }); B.look(f(noAt + 8), 'takut.3', 2).pose(f(noAt + 8), { lean: -6, bend: 14, A: [-0.18, -0.1, 0.34] }, 4);
  J.pose(f(noAt - 1), { ...flat, x: 1.04, z: -0.02, y: F, yaw: -26, hip: 0.4, bend: 12, hsq: 0, A: [0.12, -0.35, 0.45] }, 6).look(f(noAt + 2), 'licik.3', 1.5).gaze(f(noAt + 4), () => inSet(both(f(noAt + 6))), 0.1, 2); for (const n of [noAt + 6, noAt + 11, noAt + 16]) { J.face.ch.browYL.kick(f(n), 0.7, 5, 2.5); J.face.ch.browYR.kick(f(n), 0.7, 5, 2.5); }
  // Tangannya merayap ke jagung Benny. Hap.
  steal = f(STEAL);
  J.pin('R', f(noAt + 5), f(STEAL), (t) => B.part('L', t).add(v(0.02, -0.12 * (1 - Math.min(1, Math.max(0, (t - f(noAt + 5)) / 18))), 0.05)), { in: 18, out: 0, space: 'world', stretch: 1.6 });
  J.pose(f(STEAL), { R: [0.35, 0.75, 0.25], hy: 0, hip: 0.5, bend: 4 }, 3, 'pop').look(f(STEAL), 'licik.5', 1.5).gaze(f(STEAL + 1), [0.8, 2.5, 0.5], 0.2, 2); cue(f(STEAL), 'hap', 0.8);
  B.look(f(STEAL), 'sadar.1', 1.5).pose(f(STEAL), { A: [0.0, 0.1, 0.62], lean: 6, bend: 8, hsq: 0.08 }, 2.5, 'pop'); say(f(STEAL + 2), 'b_jagungku', { nod: 0.8 }); B.look(f(STEAL + 5), 'marah.4', 2).pose(f(STEAL + 6), { L: [0.0, 0.2, 0.95], hsq: 0 }, 4).look(f(STEAL + 20), 'sedih.2', 2);
});

/* ═════════ Jejak jagung ═════════ */
// Jentik, tok. Makin dekat ke kunci. Kamera naik bersama ayamnya.
const spots = [deck(1.74, 0.12), v(NEST[0] - 0.06, F + 0.75, NEST[2] + 0.12), v(2.2, 1.42, -0.12), v(2.12, 1.62, 0.1)];
const pecked = [0, 0, 0, 0], shot2 = show.length;
const FLICK = [5, 33, 61, 90], UPON = 50, HIT = [23, 66, 88, 117], LOOSE = 133, CHEER = LOOSE + 12, BONK = CHEER + 9, SHUSH = CHEER + beat(secs('b_yeee')) + 2, SOFT = SHUSH + beat(secs('j_sst2')) + 14, TRAIL = SOFT + beat(secs('b_yeee2')) + 4;
show.shot('jejak jagung', TRAIL, { fstop: 5.6, jolts: [[BONK, 0.3]], cam: [{ f: 0, eye: [1.95, 2.1, 4.5], at: [1.3, 1.82, 0], mm: 44, via: 'line' }, { f: 26, eye: [1.98, 2.06, 4.1], at: [1.42, 1.76, 0], mm: 46, via: 'soft' }, { f: 44, at: [1.5, 1.85, 0], mm: 45, via: 'soft' }, { f: 62, eye: [1.9, 2.1, 4.0], at: calm(henHead, 7, [-0.42, -0.02, 0.05]), mm: 47, via: 'line' }, { f: 84, eye: [1.05, 2.16, 2.8], at: calm(henHead, 7, [-0.22, -0.08, 0]), mm: 47, via: 'line' }, { f: 106, eye: [0.98, 2.1, 2.35], at: [2.06, 1.82, -0.05], mm: 52, via: 'soft' }, { f: LOOSE, eye: [1.02, 2.06, 2.15], at: [2.08, 1.82, -0.02], mm: 58 }, { f: CHEER - 2, mm: 58, via: 'soft' },
  // Sorak, kepala kena atap, lalu menengok Walt.
  { f: CHEER + 4, eye: [1.5, 2.12, 4.4], at: [0.72, 2.34, 0.1], mm: 36, via: 'line' }, { f: SHUSH - 2, eye: [1.55, 2.12, 4.3], mm: 37, via: 'soft' }, { f: SHUSH + 6, eye: [1.4, 2.14, 3.7], at: [0.7, 1.98, 0.1], mm: 43, via: 'line' }, { f: SOFT - 13, mm: 44, via: 'soft' }, { f: SOFT - 9, eye: [1.7, 2.14, 3.7], at: [1.62, 1.98, 0.1], mm: 38, via: 'line' }, { f: SOFT - 2, mm: 38, via: 'soft' }, { f: SOFT + 5, eye: [1.35, 2.1, 3.5], at: [0.55, 1.95, 0.2], mm: 47, via: 'line' }, { f: TRAIL, mm: 48 }] }, (f) => {
  J.pose(f(-0.5), { ...flat, x: 0.86, z: 0.12, y: F, yaw: 70, air: 0, spin: 0, hip: 0.52, bend: 12, stag: 0.18, L: [0.05, -0.28, 0.5], R: [0.1, -0.1, 0.62], hy: -30, neck: 0 }, 1, 'cut').look(f(-0.5), 'licik.2', 1, {}, 'cut');
  B.pose(f(-0.5), { ...flat, x: 0.2, z: 0.36, y: F, yaw: 62, hip: 0.6, bend: 14, lw: 0, rw: 0, A: [0.1, -0.5, 0.5] }, 1, 'cut').look(f(-0.5), 'bingung.1', 1, {}, 'cut').gaze(f(-0.5), head(J), 0.2, 0.1).pose(f(16), { hy: -26 }, 4).look(f(20), 'selidik.2', 2).gaze(f(18), henHead, 0.15, 3).look(f(44), 'kagum.1', 2).pose(f(42), { hip: 0.66, A: [-0.1, 0.02, 0.42] }, 3).look(f(72), 'takut.1', 2).look(f(94), 'kagum.2', 2);
  say(f(1), 'j_pinter', { nod: 0.6 }); say(f(UPON), 'j_naik', { nod: 0.6 }); say(f(HIT[3] - 14), 'b_dikitlagi', { nod: 0.5 });
  // Setiap patukan, dua orang di balik jeruji ikut mengangguk.
  for (const n of HIT) { B.kick(f(n), 'hip', -0.05, 5, 5).kick(f(n), 'hp', -7, 5, 5); J.kick(f(n), 'hp', -8, 5, 5).kick(f(n), 'hat', 0.03, 4, 4); }
  H.pose(f(-0.5), { x: 1.56, z: -0.4, y: F, yaw: 30, up: 0.86, lid: 0.42, brow: 0, hr: 0, hy: 0 }, 1, 'cut').gaze(f(-0.5), (t) => J.part('R', t).add(v(1.5, 0, -1.6))).pose(f(9), { x: 1.98, z: 0.2, yaw: 30 }, 8, 'line').pose(f(16), { yaw: -84 }, 3.5);
  // Jentikan: butir melayang, ayam mengikuti, butir berikutnya lebih tinggi.
  FLICK.forEach((n, i) => {
    J.pose(f(n - 2), { R: [0.05, -0.05, 0.42], twist: -12 }, 2).pose(f(n), { R: [0.05, 0.18, 0.92], twist: 12 }, 1.2, 'slam').pose(f(n + 4), { R: [0.1, -0.1, 0.6], twist: 0 }, 4); cue(f(n), 'jentik', 0.8);
    pecked[i] = f(HIT[i]);
    const from = v(1.42, F + 1.05, 0.12), to = spots[i], fly = arc(from, to, f(n), f(n + 7), 0.32);
    prop(kernel, (t) => (t >= f(n) && t < pecked[i] ? { p: world(fly(t), t), e: [0, 0, t < f(n + 7) ? (t - f(n)) * 0.8 : 0], s: 1.7 } : null));
    cue(f(n + 7), 'tik', 0.6);
  });
  J.look(f(8), 'licik.4', 2).gaze(f(2), henHead, 0.12, 2).look(f(24), 'senang.5', 2).look(f(34), 'licik.1', 2).look(f(52), 'licik.4', 2).look(f(68), 'senang.5', 2).look(f(86), 'licik.5', 2).look(f(100), 'selidik.2', 2);
  H.gaze(f(6), () => spots[0]).peck(pecked[0], [0, -0.26, 0.1], -62); cue(pecked[0], 'tok', 0.8);
  // Naik ke peti.
  H.gaze(f(FLICK[1] + 1), () => spots[1]).pose(f(FLICK[1] + 6), { N: [0, 0.03, 0], yaw: 200, hr: 16 }, 4).pose(f(UPON - 2), { hr: 0, up: 0.55 }, 3).hop(f(UPON + 2), 8, 0.34).flap(f(UPON + 2), f(UPON + 11), 8, 0.6, 0.9).pose(f(UPON + 2), { x: NEST[0] + 0.02, z: NEST[2] - 0.02, y: NEST[1], yaw: 20, up: 0.8 }, 8, 'line').peck(pecked[1], [0, -0.22, 0.05], -66); cue(f(UPON + 10), 'tap', 0.5); cue(pecked[1], 'tok', 0.8);
  // Butir ketiga di bangku, di belakang Walt. Butir keempat tepat di gantungan kunci.
  H.gaze(f(FLICK[2] + 8), () => spots[2]).pose(f(FLICK[2] + 10), { yaw: 52 }, 3).hop(f(76), 6, 0.12).pose(f(76), { x: 2.16, z: -0.34, y: 1.4, yaw: 12, up: 0.7 }, 6, 'line').peck(pecked[2], [0, -0.2, 0.06], -60); cue(pecked[2], 'tok', 0.8);
  H.gaze(f(FLICK[3] + 2), () => spots[3]).pose(f(FLICK[3] + 6), { hr: 22, lid: 0.5 }, 4).pose(f(FLICK[3] + 14), { hr: -18 }, 4).pose(f(HIT[3] - 6), { hr: 0, yaw: -12, lid: 0.62 }, 3).peck(pecked[3], [0, -0.25, 0.13], -42); cue(pecked[3], 'tok', 1);
  // Walt kegelian dalam tidurnya.
  W.look(f(HIT[3]), 'senang.5', 2, { eyeOpen: 0.02, lidL: 0, lidR: 0 }).look(f(HIT[3] + 4), 'tawa.2', 2, { happy: 0, eyeOpen: 0.02 }).layer('hip', f(HIT[3] + 1), f(LOOSE + 6), (t) => 0.012 * Math.sin(t * 1.7)).pose(f(HIT[3] + 1), { bend: -2, hr: 14 }, 4).look(f(LOOSE + 9), 'tidur.1', 4).pose(f(LOOSE + 9), { hr: 0, bend: -8 }, 6); cue(f(HIT[3] + 3), 'kikik', 0.6);
  H.peck(f(HIT[3] + 7), [0, -0.26, 0.13], -44); cue(f(HIT[3] + 7), 'tok', 0.9); swing.kick(f(HIT[3]), 14, 3, 8);
  // Tarik. Cincinnya lepas. Kuncinya di paruh!
  keyLife.beak = f(LOOSE); swing.kick(f(HIT[3] + 7), 24, 3, 8);
  H.pose(f(LOOSE - 4), { N: [0, -0.24, 0.13], hp: -40, beak: 0.3 }, 3).pose(f(LOOSE), { beak: 0.12, N: [0, 0.02, 0], hp: 0 }, 3).pose(f(LOOSE + 6), { N: [0, 0.07, -0.02], hp: 10, lid: 0.5, yaw: -40 }, 4); cue(f(LOOSE), 'ting', 1); cue(f(LOOSE), 'cekrek', 0.6); show.mark('kunci di paruh', f(LOOSE + 5));
  J.look(f(HIT[3] + 2), 'kagum.1', 2); B.look(f(HIT[3] + 2), 'kagum.2', 2);
  // YEEEE! Jack melompat, kepalanya kena atap. TOK.
  say(f(CHEER), 'b_yeee', { nod: 0 });
  B.pose(f(CHEER - 4), { yaw: 26, hy: 0 }, 3).gaze(f(CHEER - 4), null).look(f(CHEER), 'senang.3', 1.5).pose(f(CHEER), { hip: 0.98, A: [0.45, 0.95, 0.1], x: 0.12, hsq: 0.1, bend: 0 }, 2.5, 'pop').hop(f(CHEER + 1), 7, 0.18).hop(f(CHEER + 9), 7, 0.16);
  J.pose(f(CHEER - 4), { yaw: 32, hy: 0 }, 3).gaze(f(CHEER - 4), null).look(f(CHEER - 1), 'senang.3', 1.5).pose(f(CHEER - 1), { hip: 0.72, bend: 6, A: [0.3, -0.4, -0.3] }, 4).pose(f(BONK - 5), { hip: 0.99, A: [0.3, 0.55, 0.3], hsq: 0.08, bend: 0 }, 2.5, 'pop').hop(f(BONK - 5), 10, 0.38);
  J.pose(f(BONK), { hsq: -0.24, hp: -10 }, 1, 'slam').look(f(BONK), 'sakit.5', 1).pose(f(BONK + 3), { hsq: 0.05 }, 3, 'pop'); cue(f(BONK), 'tok atap', 1); rock(f(BONK), 0.4); bursts.add('star', f(BONK), world([0.92, 3.02, 0.2], f(BONK)), { n: 7, size: 0.05, speed: 1.6 }); show.mark('benjol 2', f(BONK + 2)); cue(f(BONK + 2), 'benjol', 0.9);
  J.pose(f(BONK + 5), { hip: 0.86, bend: 10, hsq: -0.06, A: [0.2, -0.3, 0.4] }, 2, 'slam').look(f(BONK + 5), 'sakit.3', 1.5).pose(f(BONK + 8), { hip: 0.93, hsq: 0 }, 4);
  // SSSST! Dua-duanya jongkok, menengok Walt.
  say(f(SHUSH), 'j_sst2', { nod: 0 }); J.look(f(SHUSH), 'takut.3', 1.5).pose(f(SHUSH), { hip: 0.62, yaw: 8, bend: 12, hsq: 0, hy: -14, R: [-0.12, 0.2, 0.5], L: [0.2, -0.1, 0.62] }, 3).gaze(f(SHUSH - 1), head(B), 0, 1.5).gaze(f(SOFT - 12), head(W), 0.1, 1.5).look(f(SOFT - 2), 'lega.1', 2); cue(f(SHUSH), 'sst', 0.6);
  B.look(f(SHUSH + 3), 'malu.1', 1.5).pose(f(SHUSH + 3), { hip: 0.62, bend: 14, hsq: 0, A: [0.0, 0.2, 0.42] }, 3).gaze(f(SHUSH + 2), head(J), 0.2, 1.5).gaze(f(SOFT - 11), head(W), 0.1, 1.5);
  // yeeee, pelan sekali.
  say(f(SOFT), 'b_yeee2', { nod: 0.3 }); B.look(f(SOFT), 'senang.2', 1.5).gaze(f(SOFT), null, 0, 2).pose(f(SOFT), { A: [0.2, 0.35, 0.3], hip: 0.66 }, 3).layer('ly', f(SOFT + 2), f(TRAIL), (t) => 0.06 * Math.sin(t * 1.3)).layer('ry', f(SOFT + 2), f(TRAIL), (t) => 0.06 * Math.sin(t * 1.3 + 2)); J.gaze(f(SOFT + 3), head(B), 0.1, 2).look(f(SOFT + 5), 'senang.5', 2).pin('L', f(BONK + 9), f(SHUSH - 1), (t) => J.headAt(t, 0.16).add(v(0.06, 0, 0.16)), { in: 3, out: 2 });
});
prop(corn, (t) => (t >= shot2 - 400 && t >= show.find('jagung jatuh').from && t < steal ? (() => { const l = B.part('L', t), r = B.part('R', t); return { p: l.clone().lerp(r, 0.5), q: quat(l.sub(r)) }; })() : t >= steal && t < tossed.end ? { p: J.part(t < shot2 ? 'R' : 'L', t), e: [0, 0.6, 0.9] } : null));
function quat(d: T.Vector3) { return new T.Quaternion().setFromUnitVectors(v(1, 0, 0), d.normalize()); }

/* ═════════ Sini, sayang ═════════ */
// Tinggal sejengkal dari telapak tangan. Lalu matanya melihat benjol itu, dan dia ingat.
const PALM = v(1.5, F + 0.98, 0.14), SWEET = 5, PRETTY = SWEET + beat(secs('j_sayang')) - 4, NEAR = PRETTY + beat(secs('b_ayampinter')) + 6, BUMP = NEAR + 9, SORRY = BUMP + 9, FLING = SORRY + beat(secs('j_temenan')) + 6, AIR = 11, CATCH = FLING + AIR, SWALLOW = CATCH + 3, COAX = SWALLOW + 26;
/** Kunci di udara: mulai, mendarat di paruh, dan habisnya jagung di tangan Jack. */
const tossed = { from: 0, land: 0, end: 0 }, HIGH = 0.52;
/** Kunci dilempar ayam: naik, berputar pelan di puncak, jatuh ke paruh yang menganga, masuk. null = masih di paruh. */
export const keyToss = (t: number) => {
  if (t < tossed.from || t >= keyLife.gone) return null;
  const u = Math.min(1, (t - tossed.from) / (tossed.land - tossed.from)), k = Math.max(0, (t - tossed.land) / (keyLife.gone - tossed.land));
  return { up: 0.17 * Math.min(1, u * 3) + HIGH * 4 * u * (1 - u) - 0.24 * k, turn: 4 * Math.PI * (u * u * (3 - 2 * u)), size: 1 - 0.45 * k };
};
const keyAir = (t: number) => { const k = keyToss(t), p = henHead(t); return k ? p.add(v(-0.03, 0.12 + k.up, 0)) : p.add(v(-0.1, 0, 0.03)); };
/** Kunci di atas, paruh yang menganga di bawah: dua-duanya di dalam bingkai. */
const aloft = (t: number): V3 => [1.6, 2.34 + 0.55 * (keyToss(t)?.up ?? 0), -0.05];
show.shot('sini sayang', COAX, { join: true, fstop: 4, tempo: [[FLING + 2.6, CATCH - 2, 3.4]], cam: [{ f: 0 }, { f: 12, eye: [2.35, 2.2, 3.9], at: [1.32, 2.02, 0.02], mm: 46, via: 'line' }, { f: PRETTY + 18, eye: [2.3, 2.18, 3.6], at: [1.38, 2.02, 0], mm: 47, via: 'soft' },
  // Mendekat ke paruh dan telapak tangan.
  { f: NEAR - 14, eye: [2.2, 2.14, 3.2], at: [1.68, 1.98, 0.02], mm: 72, via: 'line' }, { f: BUMP - 1, mm: 78, via: 'soft' }, { f: BUMP + 5, at: (t) => { const p = J.headAt(t); return [p.x + 0.06, p.y + 0.02, p.z]; }, mm: 84, via: 'line' }, { f: SORRY - 1, mm: 86, via: 'soft' }, { f: SORRY + 6, eye: [2.25, 2.16, 3.3], at: [1.42, 2.08, 0], mm: 52, via: 'line' }, { f: FLING - 1, eye: [2.2, 2.16, 3.2], at: [1.46, 2.1, 0], mm: 52, via: 'line' },
  // Kuncinya naik, kamera ikut naik. Kuncinya jatuh, kamera ikut turun ke lehernya.
  { f: FLING + 3, eye: [2.25, 2.1, 3.3], at: aloft, mm: 43, via: 'line' }, { f: CATCH - 1, eye: [2.3, 2.12, 3.1], at: aloft, mm: 50, via: 'line' }, { f: SWALLOW + 4, eye: [2.3, 2.16, 3.0], at: [1.82, 2.16, -0.12], mm: 62, via: 'line' }, { f: COAX, mm: 66 }] }, (f) => {
  tossed.from = f(FLING); tossed.land = f(CATCH); tossed.end = f(SORRY); keyLife.gone = f(SWALLOW);
  J.pose(f(0), { ...flat, x: 0.72, z: 0.14, y: F, yaw: 74, hip: 0.72, bend: 12, lean: 3, hy: -36, L: [0.1, -0.1, 0.7], stag: 0.1 }, 8, 'soft').look(f(3), 'manis.1', 2).gaze(f(1), henHead, 0, 3);
  B.pose(f(1), { ...flat, x: 0.2, z: 0.34, y: F, yaw: 70, hip: 0.76, bend: 14, lean: 4, hy: -32, A: [-0.16, -0.02, 0.42] }, 8, 'soft').look(f(4), 'manis.2', 2).gaze(f(2), henHead, 0, 3);
  // Memanggil dengan jari: dua cara merayu yang berbeda.
  say(f(SWEET), 'j_sayang', { nod: 0.6 }); say(f(PRETTY), 'b_ayampinter', { nod: 0.7 });
  J.pin('R', f(3), f(FLING - 1), (t) => PALM.clone().add(v(t < f(PRETTY + 16) ? -0.07 * Math.max(0, Math.sin((t - f(3)) * 0.5)) : 0, 0, 0)), { in: 6, out: 2, stretch: 1.7 });
  B.layer('hr', f(4), f(NEAR - 20), (t) => 10 * Math.sin(t * 0.32)).look(f(PRETTY + 2), 'cinta.1', 2).look(f(PRETTY + 22), 'manis.1', 2).look(f(PRETTY + 34), 'senang.5', 2).look(f(NEAR - 14), 'takut.1', 3).pose(f(NEAR - 14), { A: [-0.16, 0.02, 0.4], hip: 0.72 }, 4);
  J.look(f(SWEET + 18), 'manis.2', 2).look(f(SWEET + 38), 'manis.1', 2).look(f(NEAR - 24), 'kaku.1', 3);
  // Ayam kembali ke petinya, melirik kiri, melirik kanan, lalu tertarik.
  H.gaze(f(0), head(J)).hop(f(2), 8, 0.2).flap(f(2), f(11), 8, 0.5, 0.8).pose(f(2), { x: NEST[0] + 0.06, y: NEST[1], z: NEST[2] + 0.1, yaw: -74, up: 0.86, beak: 0.12, lid: 0.5, brow: 0, N: [0, 0.03, 0], hr: 0, hp: 0 }, 8, 'line'); cue(f(10), 'tap', 0.4);
  H.pose(f(15), { hr: 24 }, 3.5).pose(f(26), { hr: -24 }, 3.5).pose(f(37), { hr: 0 }, 3.5).pose(f(PRETTY + 6), { x: NEST[0], yaw: -84 }, 6).pose(f(PRETTY + 20), { x: NEST[0] - 0.06, N: [0, 0.0, 0.06] }, 6); cue(f(16), 'petok kecil', 0.5);
  H.pose(f(NEAR - 24), { N: [0, -0.01, 0.05], hp: -8 }, 9, 'soft').pose(f(NEAR - 9), { N: [0, -0.03, 0.085], hp: -12 }, 8, 'soft'); for (let n = NEAR - 30, i = 0; n < BUMP; n += 2.5, i++) cue(f(n), 'genderang', 0.22 + i * 0.02);
  J.look(f(NEAR - 10), 'kagum.3', 3).tremble(f(NEAR - 12), f(BUMP + 4), 0.6);
  // Matanya beralih ke benjol. Dia ingat.
  H.gaze(f(BUMP - 2), (t) => J.headAt(t, 0.12)).pose(f(BUMP - 2), { lid: 0.7, hr: 8 }, 3).pose(f(SORRY + 3), { brow: -0.9, browY: -0.5, lid: 0.66, comb: 0.8, hr: 0, N: [0, 0.02, 0.06], hp: 0 }, 3.5); cue(f(SORRY + 4), 'petok galak', 0.6); J.look(f(BUMP + 1), 'kaku.1', 2).gaze(f(BUMP + 4), [1.0, 3.6, 0.3], 0, 2).gaze(f(SORRY - 2), henHead, 0, 2);
  say(f(SORRY), 'j_temenan', { nod: 0.5 }); J.look(f(SORRY + 2), 'manis.2', 2).look(f(on(SORRY, 'j_temenan', 3)), 'malu.1', 2).look(f(on(SORRY, 'j_temenan', 6)), 'manis.2', 2).pose(f(SORRY + 4), { hr: 10, L: [0.1, 0.1, 0.5] }, 5); B.look(f(SORRY + 8), 'manis.2', 2).pose(f(SORRY + 30), { hp: -12 }, 3).pose(f(SORRY + 34), { hp: 6 }, 3).pose(f(SORRY + 38), { hp: -12 }, 3).pose(f(SORRY + 42), { hp: 4 }, 3);
  // Lempar ke atas. Kuncinya berputar di udara. Paruhnya menganga. Hap. GLEK.
  H.pose(f(FLING - 5), { N: [0, -0.05, 0.03], hp: -26, hr: 0, beak: 0.12 }, 3).pose(f(FLING - 0.4), { N: [0, 0.09, -0.02], hp: 70, beak: 0.5 }, 1.6, 'pop').pose(f(FLING + 2), { gape: 1.15, lid: 0.3, hp: 78, comb: 1 }, 2.5, 'pop').gaze(f(FLING - 2), null).pose(f(SWALLOW - 0.6), { gape: 0, beak: 0, hp: 46 }, 1.2, 'slam');
  cue(f(FLING), 'wus', 0.7); cue(f(FLING + 1), 'peluit naik', 0.8); cue(f(CATCH - 3), 'peluit turun', 0.9); cue(f(SWALLOW), 'hap', 1); show.mark('kunci melayang', f(FLING + 4)); cue(f(FLING + 4), 'ting', 0.7);
  J.look(f(FLING), 'sadar.1', 1.5).gaze(f(FLING), (t) => keyAir(t), 0.35, 1.5).look(f(FLING + 1.8), 'teriak.2', 1.2).look(f(FLING + 6), 'takut.1', 1).look(f(CATCH - 1.5), 'takut.3', 1).pose(f(FLING + 1), { R: [0.05, 0.35, 1.2], hip: 0.88, hr: 0, hsq: 0.06 }, 3); say(f(FLING + 2), 'j_jangan', { nod: 0 });
  B.look(f(FLING + 0.5), 'sadar.2', 1.5).gaze(f(FLING + 0.5), (t) => keyAir(t), 0.35, 1.5).look(f(FLING + 3), 'takut.2', 1.5).pose(f(FLING + 1.5), { A: [0.2, 0.75, 0.5], hip: 0.86, hsq: 0.08 }, 3); say(f(FLING + 3.6), 'b_jangan', { nod: 0 });
  // Benjolannya turun di leher, pelan-pelan, sampai ke perut.
  H.pose(f(SWALLOW + 1), { lump: 1 }, 0.1, 'cut').pose(f(SWALLOW + 2), { lump: 0, lid: 0.95, hp: 10, N: [0, 0.07, -0.02], comb: 0 }, 15, 'soft').pose(f(SWALLOW + 17), { lump: -1 }, 0.1, 'cut').kick(f(SWALLOW + 17), 'sq', 0.12, 5, 5).pose(f(SWALLOW + 19), { lid: 0.5, hp: 0, brow: 0.2, N: [0, 0, 0] }, 3); cue(f(SWALLOW + 3), 'glek', 1); cue(f(SWALLOW + 18), 'sendawa', 0.7);
  J.look(f(SWALLOW), 'kaku.1', 1.2).gaze(f(SWALLOW + 1), henHead, 0, 1.5); B.look(f(SWALLOW + 1), 'kaku.1', 1.2).gaze(f(SWALLOW + 1), henHead, 0, 1.5);
});

/* ═════════ Ditelan ═════════ */
const [flatAt, sameAt2, cryAt, rageAt] = queue(13, ['b_dia1', 5], ['j_dia', 4], ['b_dia2', 2]), LUNGE = on(rageAt, 'j_kembali', 1), GULPED = LUNGE + 9;
show.shot('ditelan', GULPED, { join: true, fstop: 4, jolts: [[LUNGE + 1, 0.25]], cam: [{ f: 0 }, { f: 7, eye: [2.35, 2.3, 3.1], at: [0.86, 2.24, 0.04], mm: 50, via: 'line' }, { f: sameAt2 + 16, eye: [2.2, 2.28, 2.85], at: [0.84, 2.22, 0.04], mm: 52, via: 'soft' }, { f: cryAt + 14, eye: [2.05, 2.28, 2.7], at: [0.7, 2.18, 0.1], mm: 54, via: 'soft' }, { f: rageAt - 14, at: [0.98, 2.28, 0.04], mm: 68, via: 'soft' }, { f: rageAt - 1, mm: 70, via: 'line' }, { f: LUNGE + 1, eye: [2.5, 2.3, 3.5], at: [1.25, 2.12, 0], mm: 46, via: 'out' }, { f: GULPED, mm: 46 }] }, (f) => {
  // Rahang jatuh bersamaan. Datar. Datar. Lalu runtuh.
  J.pose(f(0), { hip: 0.84, bend: 6, hy: -14, hp: 4, x: 0.92, z: 0.16, yaw: 66, R: [0.15, -0.2, 0.7], L: [0.2, -0.5, 0.4], hsq: 0 }, 5).look(f(1), 'syok.1', 1).kick(f(1), 'hsq', 0.16, 4, 6).look(f(9), 'sadar.3', 2);
  B.pose(f(1), { hip: 0.84, bend: 6, hy: -14, hp: 4, x: 0.36, z: 0.3, yaw: 58, A: [0.25, 0.1, 0.4], hsq: 0 }, 5).look(f(2), 'syok.2', 1).kick(f(2), 'hsq', 0.16, 4, 6).look(f(10), 'sadar.3', 2);
  say(f(flatAt), 'b_dia1', { nod: 0.3 }); B.gaze(f(flatAt + 16), head(J), 0.2, 4).look(f(flatAt + 18), 'bingung.3', 2); say(f(sameAt2), 'j_dia', { nod: 0.3 }); J.look(f(sameAt2), 'bosan.4', 2).pose(f(sameAt2 + 10), { hr: 8 }, 6, 'soft').blink(f(sameAt2 + 8), 3).look(f(sameAt2 + 22), 'kesal.2', 2);
  say(f(cryAt), 'b_dia2', { nod: 0.5 }); B.look(f(cryAt), 'sedih.2', 2).pose(f(cryAt + 4), { hr: -14, hp: -8, hip: 0.8 }, 4).look(f(on(cryAt, 'b_dia2', 2)), 'sakit.4', 2);
  B.pin('R', f(cryAt + 8), f(rageAt - 8), (t) => J.part('chest', t, [0.12, 0.02, 0.05]), { in: 3, space: 'world' }); for (const n of [12, 18, 24, 30]) { B.kick(f(cryAt + n), 'ry', -0.1, 6, 3); J.kick(f(cryAt + n), 'ox', -0.02, 6, 3); cue(f(cryAt + n), 'tepuk kecil', 0.4); }
  // Sedih jadi geram. Topinya terangkat uap.
  J.look(f(cryAt + 14), 'kesal.1', 2).look(f(cryAt + 24), 'marah.1', 2).pose(f(cryAt + 24), { hip: 0.82, hp: -4, hr: 0, A: [0.35, -0.55, 0.35] }, 4).look(f(cryAt + 34), 'marah.2', 1.5).tremble(f(cryAt + 30), f(rageAt), 1.1).pose(f(cryAt + 34), { hip: 0.94, hsq: 0.06, A: [0.5, -0.35, 0.3] }, 6); J.body.to(f(cryAt + 36), { hat: 0.07 }, 3, 'pop'); J.body.to(f(rageAt), { hat: 0 }, 3, 'snap');
  for (const n of [36, 41, 46]) for (const s of [-1, 1]) bursts.add('puff', f(cryAt + n), () => J.part('head', f(cryAt + n), [s * 0.26, 0.04, -0.02]), { n: 2, size: 0.032, speed: 0.25, dir: [s * 0.45, 0.7, -s * 0.9], life: 11 }); cue(f(cryAt + 36), 'uap', 0.9);
  B.look(f(rageAt - 8), 'takut.3', 2).pose(f(rageAt - 7), { x: 0.14, lean: -8, A: [0.3, 0.2, 0.3] }, 4).gaze(f(rageAt - 8), head(J), 0.2, 2);
  H.pose(f(cryAt), { hr: 16 }, 3).pose(f(cryAt + 20), { hr: -10 }, 3).pose(f(rageAt - 4), { lid: 0.3, hr: 0, brow: 0.6, N: [0, 0.05, -0.04] }, 2);
  // KEMBALIKAN KUNCIKU! Menerkam.
  say(f(rageAt), 'j_kembali', { nod: 0 }); J.look(f(rageAt), 'marah.3', 1.2).pose(f(LUNGE - 5), { A: [0.5, 0.2, -0.3], lean: -8, bend: -8 }, 3.5).pose(f(LUNGE), { A: [0.12, 0.0, 1.25], lean: 14, bend: 14, twist: 0 }, 2, 'slam'); cue(f(LUNGE), 'wus', 1);
});
void word; void keyPoint;
