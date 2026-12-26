/** Semalam · 1. Koin yang sama, sehari sebelumnya, di jari Jack. Kapten menjentikkannya kembali. Yang tersisa di matanya: satu botol yang masih berayun. */
import { pegAt } from 'rigmo/assets/storehouse';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { sit } from 'rigmo/sim/acting/postures';
import { path } from 'rigmo/sim/acting/rail';
import { BOOK, bottleAt, dangling, door, HERO, hung, inShot, nudge, pegWorld, pen, writing } from './gudang';
import { BIG, coin, drop, palmCoin, pinchCoin } from './koin';
import { captain, cue, DESK, F, jack, lamps, leave, lying, on, ramp, say, sergeant, show, stage, v, wife, bunga, recruit, guard } from './panggung';

const SAY = 26, DOWN = 18, TAP = 36, PUSH = 46, LOOK = 126, NO = 148, NEVER = NO + 56, FLICK = NEVER + 5, LEN = 330;
/** Koin saat ditunjukkan, saat diletakkan, dan sesudah didorong ke buku kapten. */
const SHOW = v(-0.34, 1.175, 0), LAID = v(-0.395, DESK + 0.004, 0.0), OFFER = v(-0.51, DESK + 0.004, -0.02), EDGE = v(-0.285, DESK + 0.004, 0.03), HANDS = v(-0.17, DESK - 0.09, 0.07);
const STAND = { x: 0.02, z: 0.3 }, SEAT = { x: -0.98, z: -0.05 };

show.shot('koin', LEN, {
  fstop: 4,
  cam: [{ f: 0, eye: (t) => eye(t), at: (t) => at(t), mm: 78, via: 'line' }, { f: 12, mm: 78, via: 'soft' }, { f: 50, mm: 56, via: 'soft' }, { f: 88, mm: 42, via: 'line' }, { f: LOOK - 4, mm: 43, via: 'soft' }, { f: NO + 2, mm: 30, via: 'line' }, { f: NEVER - 10, mm: 31, via: 'soft' }, { f: FLICK, mm: 34, via: 'line' }, { f: FLICK + 20, mm: 42, via: 'soft' }, { f: FLICK + 37, mm: 41, via: 'line' }, { f: 263, mm: 28, via: 'line' }, { f: 284, mm: 29, via: 'soft' }, { f: 312, mm: 70, via: 'line' }, { f: LEN, mm: 72 }],
}, (f) => {
  leave(f(-0.5), wife, bunga, recruit, guard);
  door.to(f(-1), 2.5, 0.01, 'cut');
  for (let i = HERO + 2; i < 18; i++) hung(i, f(-1), f(LEN) + 0.5);

  /* ── Jack: koinnya diangkat, diletakkan, didorong ── */
  jack.pose(f(-0.5), { ...flat, ...STAND, y: F, yaw: -100, hip: 0.963, stance: 0.09, bend: 6, re: -20 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, {}, 'cut').gaze(f(-0.5), head(captain), 0.6, 0.1);
  jack.hand(f(-0.5), 'R', 'tunjukkan', 1, { roll: -90, flex: 20 }, 'cut').hand(f(-0.5), 'L', 'santai', 1, {}, 'cut');
  const reach = (t: number) => { const u = ramp(f(DOWN), f(TAP), t), p = ramp(f(PUSH), f(PUSH + 17), t), low = LAID.clone().lerp(OFFER, p).add(v(0.012, 0.02, 0.004)); return SHOW.clone().lerp(low, u).add(v(0, 0.05 * Math.sin(Math.PI * u), 0)); };
  jack.pin('R', f(-0.5), f(TAP + 17), reach, { in: 0, out: 1, by: 'pinch' });
  // Satu telunjuk di atas koin, didorong pelan ke buku kapten.
  const nudgeIt = (t: number) => LAID.clone().lerp(OFFER, ramp(f(PUSH), f(PUSH + 17), t)).add(v(0.006, 0.007 + 0.026 * (1 - ramp(f(TAP + 3), f(PUSH - 1), t)), 0));
  jack.pin('R', f(TAP + 1), f(PUSH + 26), nudgeIt, { in: 11, out: 12, by: 'index' });
  jack.wrist(f(DOWN), 'R', { roll: 58, flex: 34, dev: 0 }, 17).pose(f(DOWN), { bend: 28, re: 0, hp: -4 }, 17, 'soft').pose(f(PUSH - 4), { bend: 33, ox: 0.02, hip: 0.935 }, 18, 'soft').hand(f(TAP + 1), 'R', 'tunjuk', 10, { roll: 66, flex: 22, i1: 22, i2: 16 });
  pinchCoin(jack, f(-0.5), f(DOWN + 12), (t) => 6 * Math.sin((t - f(0)) * 0.11));
  const tip = f(DOWN + 12), held = (t: number) => { const q = jack.pinched('R', t, 0.019); return q; };
  coin.give(tip, f(TAP), (t) => { const u = ramp(tip, f(TAP), t), a = held(t); return { p: a.p.lerp(stage.world(LAID), u * u), q: a.q.slerp(lying(12), u), s: BIG }; });
  coin.give(f(TAP), f(FLICK), (t) => ({ p: stage.world(LAID.clone().lerp(OFFER, ramp(f(PUSH), f(PUSH + 17), t))), q: lying(12 + 26 * ramp(f(PUSH), f(PUSH + 17), t)), s: BIG }));
  cue(f(TAP), 'koin ditaruh', 1); cue(f(PUSH + 1), 'koin didorong', 0.9);
  // "Satu botol, Kapten. Anak saya sakit."
  say(f(SAY), 'j_satu', { nod: 0.5 });
  jack.gaze(f(22), () => LAID, 0.6, 7).gaze(on(f(SAY), 'j_satu', 2) - 2, head(captain), 0.7, 7).look(f(PUSH + 6), 'takut.1', 8);
  jack.pose(f(PUSH + 24), { bend: 12, hip: 0.963, R: [0.16, -0.62, 0.42], ox: 0 }, 16, 'soft').hand(f(PUSH + 24), 'R', 'santai', 10).look(on(f(SAY), 'j_satu', 3) - 4, 'sedih.1', 8).pose(on(f(SAY), 'j_satu', 3), { hr: 5, hp: 2 }, 12, 'soft').pose(on(f(SAY), 'j_satu', 5), { hp: -6, hr: 2 }, 12, 'soft').blink(f(LOOK - 12), 4);
  jack.look(f(LOOK - 2), 'takut.3', 8).gaze(f(LOOK + 6), () => OFFER, 0.35, 6).gaze(f(NO - 2), head(captain), 0.7, 6).look(on(f(NO), 'k_tentara', 3), 'sadar.3', 8).pose(f(NO + 22), { bend: 9, hp: 0, hr: 0 }, 18, 'soft');
  // Koinnya meluncur balik. Kedua tangannya menangkap di bawah tepi meja.
  // Sesudah tertangkap, kedua tangannya mendekat ke perutnya sambil ia menegakkan badan.
  const belly = (t: number) => stage.inSet(jack.part('chest', t, [0, -0.3, 0.25]));
  const cup = (s: number) => (t: number) => HANDS.clone().lerp(belly(t), ramp(caught + 3, caught + 18, t)).add(v(0.004, -0.016 - 0.02 * Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - f(FLICK + 17)) / 9)) * Math.PI)), 0.045 * s));
  jack.gaze(f(FLICK + 1), () => EDGE, 0.7, 4).look(f(FLICK + 2), 'sadar.2', 4).pose(f(FLICK + 1), { bend: 25, hip: 0.8, z: 0.16, x: 0.06 }, 12, 'soft').pin('L', f(FLICK + 1), f(FLICK + 35), cup(1), { in: 12, out: 10, by: 'palm' }).pin('R', f(FLICK + 1), f(FLICK + 33), cup(-1), { in: 12, out: 10, by: 'palm' }).hand(f(FLICK + 1), 'A', 'buka', 9, { roll: -108, flex: 58, dev: 2, spread: 2, i1: 16, m1: 17, r1: 18, p1: 20 }).pose(f(FLICK + 1), { le: -20, re: -5 }, 9, 'soft');
  const over = f(FLICK + 13), q0 = lying(210);
  coin.give(f(FLICK), over, (t) => { const u = (t - f(FLICK)) / 13, s = 1 - (1 - u) ** 1.7; return { p: stage.world(OFFER.clone().lerp(EDGE, s)), q: lying(38 + 172 * s), s: BIG }; });
  const caught = drop(over, stage.world(EDGE), stage.world(HANDS), 0.4, q0);
  palmCoin(jack, 'R', caught, f(268)); cue(f(FLICK), 'koin dijentik kapten', 1); cue(caught, 'koin ditangkap', 0.8);
  jack.gaze(caught - 1, () => HANDS.clone().add(v(0.02, 0.03, 0.03)), 0.8, 4).look(caught + 3, 'sedih.1', 8).pose(caught + 4, { bend: 12, hip: 0.96, ...STAND, le: 0, re: 0 }, 16, 'soft').hand(caught + 6, 'R', 'cengkeram', 14, { roll: -70, flex: 4 });
  // Dari koin itu ke rak di belakang kapten: ratusan botol.
  const bottles = path([[f(238), [-2.3, 1.9, -1.3]], [f(252), [-2.3, 1.3, 1.1]], [f(262), [-0.9, 1.5, 2.1]]]);
  jack.gaze(f(236), (t) => v(...bottles(t)), 0.7, 7).look(f(241), 'sadar.3', 7).pose(f(236), { bend: 4, hp: 3 }, 14, 'soft').look(f(254), 'kesal.1', 8).hand(f(250), 'R', 'kepal', 8, { roll: -50, flex: 8 });

  /* ── Kapten: tidak menoleh, selesaikan dulu barisnya ── */
  const ink = writing(f(-10), f(LOOK));
  captain.pose(f(-0.5), { ...flat, ...SEAT, y: F, yaw: 90, ...sit(captain, { seat: 0.475, back: 0.36, wide: 0.13 }), bend: 15, hp: -12, L: [0.3, -0.33, 0.62] }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), ink, 0.8, 0.1);
  captain.hand(f(-0.5), 'R', 'cubit', 1, { roll: 36, flex: 14 }, 'cut').hand(f(-0.5), 'L', 'rata', 1, { roll: 60, flex: 10 }, 'cut');
  captain.pin('R', f(-0.5), f(LEN), (t) => ink(t).add(v(-0.03, 0.05, 0.012)), { in: 0, out: 0, by: 'pinch' }).pin('L', f(-0.5), f(FLICK - 12), [BOOK[0] - 0.03, DESK + 0.035, BOOK[2] - 0.12], { in: 0, out: 10, by: 'palm' });
  pen(f(-0.5), f(LEN), ink);
  for (let t = 4; t < LOOK - 6; t += 31) cue(f(t), 'pena', 0.8);
  // Penanya berhenti. Matanya naik ke koin itu, baru ke orangnya.
  captain.gaze(f(LOOK), () => OFFER, 0.7, 7).look(f(LOOK + 3), 'tenang', 7).pose(f(LOOK), { hp: -6 }, 12, 'soft').gaze(f(NO - 8), head(jack), 0.8, 8).look(f(NO - 5), 'bosan.4', 8).pose(f(NO - 8), { bend: 9, hp: 2 }, 14, 'soft');
  say(f(NO), 'k_tentara', { nod: 0.45 });
  captain.pose(on(f(NO), 'k_tentara', 2), { hr: -5 }, 12, 'soft').look(on(f(NO), 'k_tentara', 3) + 4, 'licik.4', 8);
  // Jari telunjuk kirinya di belakang koin itu. "Nggak dijual."
  const flick = (t: number) => { const q = ramp(f(FLICK - 1), f(FLICK + 3), t), back = ramp(f(FLICK - 7), f(FLICK - 2), t) * (1 - q); return OFFER.clone().add(v(-0.036 - 0.02 * back + 0.075 * q, 0.018 + 0.03 * q, 0.004)); };
  captain.pose(f(FLICK - 18), { bend: 30, twist: -14 }, 15, 'soft').gaze(f(FLICK - 14), () => OFFER, 0.6, 6).pin('L', f(FLICK - 16), f(FLICK + 14), flick, { in: 11, out: 12, by: 'pinch' }).hand(f(FLICK - 16), 'L', 'cubit', 9, { roll: 52, flex: 26 }).hand(f(FLICK - 2), 'L', 'tunjuk', 6, { roll: 50, flex: 14 });
  say(f(NEVER), 'k_dijual', { nod: 0.4 });
  captain.gaze(f(FLICK + 4), head(jack), 0.8, 6).look(f(FLICK + 8), 'bosan.4', 8).hand(f(FLICK + 14), 'L', 'santai', 10, { roll: 50 }).pose(f(FLICK - 16), { L: [0.36, 0.1, 0.62] }, 12, 'soft').pose(f(FLICK + 11), { bend: 14, twist: 0 }, 16, 'soft').pose(f(FLICK + 20), { L: [0.3, -0.2, 0.6] }, 14, 'soft');
  // Satu anggukan ke sersan, lalu kembali menulis.
  captain.gaze(f(FLICK + 22), head(sergeant), 0.8, 6).pose(f(FLICK + 24), { hp: 9, hr: 3 }, 6, 'soft').pose(f(FLICK + 30), { hp: -10, hr: 0 }, 8, 'soft').gaze(f(FLICK + 38), ink, 0.8, 8).look(f(FLICK + 36), 'bosan.1', 8);

  /* ── Sersan: menggantung botol satu per satu ── */
  const pegs = [HERO + 1, HERO], when = [30, FLICK - 4], side = (i: number) => pegAt(i)[0];
  sergeant.pose(f(-0.5), { ...flat, x: side(HERO + 1) + 0.08, z: 1.74, y: F, yaw: 6, hip: 0.962, stance: 0.1, L: [0.12, -0.5, 0.5] }, 1, 'cut').look(f(-0.5), 'bosan.2', 1, {}, 'cut').gaze(f(-0.5), () => bottleAt(HERO + 1), 0.5, 0.1);
  sergeant.hand(f(-0.5), 'L', 'kepal', 1, { flex: 6 }, 'cut').hand(f(-0.5), 'R', 'cubit', 1, {}, 'cut');
  pegs.forEach((i, k) => {
    const t0 = f(when[k]), peg = pegWorld(i);
    // Tangan kanannya menjemput satu dari genggaman kiri, lalu mengaitkan talinya ke paku.
    const from = (t: number) => sergeant.part('Ltip', t, [0, 0.01, 0.02]);
    sergeant.pin('R', t0 - 24, t0 + 5, (t) => from(t).lerp(peg.clone().add(v(0, 0.012 + 0.05 * Math.sin(Math.PI * ramp(t0 - 17, t0, t)), -0.012)), ramp(t0 - 17, t0, t)), { space: 'world', in: 8, out: 10, by: 'pinch' });
    dangling(t0 - 17, t0, (t) => sergeant.part('Rtip', t));
    hung(i, t0, f(LEN) + 0.5); nudge(i, t0, k ? 0.3 : 0.24, k ? 70 : 50); nudge(i + 1, t0 + 3, 0.1); cue(t0, 'botol digantung', k ? 1 : 0.6);
    sergeant.gaze(t0 - 22, (t) => sergeant.headAt(t).add(v(0.12, -0.45, 0.3)), 0.5, 6).gaze(t0 - 14, () => stage.inSet(peg), 0.6, 6);
  });
  [2, 1, 0].forEach((k) => dangling(f(-1), k === 2 ? f(when[0] - 17) : k === 1 ? f(when[1] - 17) : f(262), (t) => sergeant.part('L', t, [0.01, -0.03, 0.016 * (k - 1)]), { sway: (t) => 0.09 * Math.sin(t * 0.19 + k * 1.4), turn: Math.PI + (k - 1) * 0.5 }));
  sergeant.look(f(40), 'bosan.4', 8).pose(f(44), { x: side(HERO) + 0.06 }, 26, 'soft').gaze(f(58), head(jack), 0.75, 9).look(f(64), 'bosan.2', 8).gaze(f(112), () => v(-1.1, 0.95, 2.2), 0.5, 9).gaze(f(NO + 6), head(jack), 0.6, 9).look(f(NO + 12), 'tenang', 8);
  // Dipanggil dengan satu anggukan: digiring keluar.
  const go = f(FLICK + 30);
  sergeant.gaze(go - 3, head(captain), 0.7, 5).look(go, 'kesal.1', 6).pose(go - 2, { yaw: 118 }, 13, 'soft').gaze(go + 6, head(jack), 0.7, 6).pose(go + 1, { x: 0.27, z: 0.7, L: [0.2, -0.9, 0.12] }, 26, 'soft');
  sergeant.pin('R', go + 28, f(290), (t) => jack.part('chest', t, [0.15, 0.035, -0.02]), { space: 'world', in: 11, out: 9, by: 'palm' }).hand(go + 20, 'R', 'cengkeram', 9, { roll: 60 }).pose(go + 38, { yaw: 60 }, 24, 'soft').pose(go + 46, { x: 0.98, z: 0.94 }, 38, 'soft').gaze(go + 50, () => v(2.8, 1.4, 1.0), 0.6, 8);

  /* ── Digiring: badannya sudah diputar, matanya masih di botol itu ── */
  const turn = go + 27;
  jack.look(turn, 'sadar.1', 5).kick(turn, 'ox', 0.03, 2.4, 9).pose(turn + 2, { yaw: -20, bend: 4 }, 20, 'soft').gaze(turn + 6, (t) => bottleAt(HERO, t), 0.85, 8).look(turn + 12, 'sadar.3', 8).pose(turn + 16, { yaw: 48, x: 0.62, z: 0.66 }, 40, 'soft');
  cue(turn, 'kain', 0.8);
  coin.give(f(268), f(LEN), () => null);
  breathe(jack, f(-12), f(LEN) - 0.1, { rate: 26, deep: 0.45 });
  cue(f(SAY + 2), 'suasana', 0.5);
});
const Q = show.find('koin').f, face = head(jack, -0.02), both = v(-0.7, 1.29, 0.05), fly = (t: number) => { const p = coin.at(t)?.p; return p ? stage.inSet(p).add(v(0, 0.04, 0)) : HANDS.clone(); };
const track = (t: number) => { const p = coin.at(t)?.p; return p ? stage.inSet(p).add(v(0, 0.004, 0)) : LAID.clone(); };
const eye = path([[Q(0), [0.36, 1.2, -0.13]], [Q(12), [0.35, 1.2, -0.145]], [Q(30), [0.24, 1.1, -0.42]], [Q(46), [0.06, 1.05, -0.56]], [Q(60), [-0.16, 1.12, -0.78]], [Q(88), [-1.0, 1.4, -1.0]], [Q(LOOK - 4), [-1.04, 1.42, -0.92]], [Q(NO), [0.1, 1.52, -1.8]], [Q(NEVER - 10), [0.08, 1.5, -1.7]], [Q(FLICK), [-0.06, 1.36, -1.24]], [Q(FLICK + 20), [-0.4, 1.24, -1.02]], [Q(FLICK + 37), [-0.94, 1.4, -0.86]], [Q(263), [-0.76, 1.5, -0.08]], [Q(275), [-0.82, 1.53, 0.4]], [Q(290), [-0.92, 1.54, 0.86]], [Q(312), [-1.1, 1.44, 1.36]], [Q(LEN), [-1.11, 1.43, 1.4]]]);
const at = path([[Q(0), track], [Q(40), track], [Q(60), () => OFFER.clone().add(v(0, 0.03, 0))], [Q(86), face], [Q(LOOK - 4), face], [Q(NO), () => both], [Q(NEVER - 10), () => both], [Q(FLICK), () => v(-0.74, 1.12, 0)], [Q(FLICK + 9), fly], [Q(FLICK + 20), fly], [Q(FLICK + 37), face], [Q(264), face], [Q(282), (t) => face(t).add(v(0.05, 0, 0.1))], [Q(302), (t) => bottleAt(HERO, t)], [Q(LEN), () => bottleAt(HERO, 0)]]);

/* ── Cahaya: matahari sore lewat jeruji di belakang kapten, dan halaman yang terang di balik pintu ── */
const { from, to } = inShot('koin');
lamps.beam(from, to, { at: [-6.9, 2.2, -0.5], aim: [0.02, 1.6, 0.2], color: 0xffb870, power: 21, angle: 12, soft: 0.25, reach: 22, near: 3 });
lamps.glow(from, to, { at: [1.7, 1.7, 0.95], color: 0xffc99a, power: 0.95, reach: 5.5 });
lamps.glow(from, to, { at: [-0.9, 1.75, -1.5], color: 0xffc296, power: 0.55, reach: 4.2 });
lamps.fill(from, to, { color: 0xffe0c4, power: 0.3 });
