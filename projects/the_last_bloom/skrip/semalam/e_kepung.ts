/** Semalam · 5. Di depan senapan, di belakang lentera. Kapten datang pelan-pelan, membawa yang tertinggal di mejanya. */
import * as T from 'three';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { path } from 'rigmo/sim/acting/rail';
import { vial } from './c_gudang';
import { HALT } from './d_lari';
import { pinchCoin } from './koin';
import { bunga, captain, cue, DECK, jack, leave, on, say, show, stage, v, wife } from './panggung';

export const HEAR = 26, TURN = 46, COME = 44, ARRIVE = 150;
const RAISE = 160, SAY = 174, SEE = 238, LAST = 266, LEN = 316;
/** Tempat kapten berhenti: selangkah di depan Jack, menghadap barat. */
const FRONT = { x: HALT.x + 1.55, z: DECK.z - 0.1 };

show.shot('kepung', LEN, {
  fstop: 3.6,
  cam: [{ f: 0, eye: (t) => eye(t), at: (t) => at(t), mm: 32, via: 'line' }, { f: 20, mm: 34, via: 'soft' }, { f: 46, mm: 38, via: 'line' }, { f: 74, mm: 34, via: 'soft' }, { f: 118, mm: 44, via: 'line' }, { f: ARRIVE, mm: 50, via: 'soft' }, { f: SEE - 6, mm: 54, via: 'line' }, { f: SEE + 12, mm: 38, via: 'soft' }, { f: LAST - 2, mm: 41, via: 'line' }, { f: LAST + 26, mm: 74, via: 'soft' }, { f: LEN, mm: 78 }],
}, (f) => {
  leave(f(-0.5), wife, bunga);
  jack.pose(f(-0.5), { ...flat, ...HALT, y: DECK.y, yaw: -90, hip: 0.94, stance: 0.12, bend: 9, L: [0.42, -0.5, 0.36], R: [0.1, -0.35, 0.42] }, 1, 'cut').look(f(-0.5), 'takut.2', 1, { sweat: 1 }, 'cut').gaze(f(-0.5), () => v(-55, DECK.y + 1.4, DECK.z), 0.8, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  breathe(jack, f(-12), f(LEN) - 0.1, { rate: 44, deep: 1.1 });
  // "Berhenti!" Tangan kirinya terangkat, yang kanan menutup botolnya.
  say(f(3), 'p_berhenti', { nod: 0.6 });
  const bottle = (x: number, y = -0.185) => (t: number) => stage.inSet(jack.part('chest', t, [x, y, 0.178]));
  jack.pose(f(8), { L: [0.62, 0.12, 0.52] }, 11, 'soft').hand(f(8), 'L', 'buka', 9, { roll: 10, flex: -20 }).pin('R', f(9), f(LEN) + 1, bottle(-0.02), { in: 10, out: 0, by: 'palm' }).hand(f(9), 'R', 'cengkeram', 9, { roll: -40, flex: 29, dev: 0 }).pose(f(9), { re: 38 }, 9, 'soft');
  vial.grab(f(17), 1e6, 'R');
  // Derap kuda dari belakang. Ia menoleh, lalu berbalik.
  jack.pose(f(HEAR + 2), { twist: -26 }, 12, 'soft').pose(f(TURN + 8), { twist: 0 }, 14, 'soft').look(f(HEAR), 'sadar.3', 6, { sweat: 1 }).gaze(f(HEAR + 2), () => v(-40, DECK.y + 1.5, DECK.z - 1), 0.9, 7).look(f(HEAR + 14), 'takut.1', 7).pose(f(TURN), { yaw: -176 }, 13, 'soft').pose(f(TURN + 10), { yaw: -272 }, 14, 'soft').gaze(f(TURN + 6), head(captain), 0.8, 8).pose(f(TURN + 8), { L: [0.3, -0.72, 0.24], bend: 4, hip: 0.95 }, 16, 'soft').hand(f(TURN + 10), 'L', 'santai', 9).look(f(TURN + 16), 'takut.3', 8, { sweat: 0.8 });

  /* ── Kapten ── */
  captain.pose(f(-0.5), { ...flat, x: -40.4, z: DECK.z - 0.6, y: DECK.y, yaw: -90, hip: 0.962, L: [0.2, -0.93, 0.08], R: [0.2, -0.9, 0.12] }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.4, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut').hand(f(-0.5), 'R', 'kepal', 1, {}, 'cut');
  captain.pose(f(COME), { x: FRONT.x, z: FRONT.z }, ARRIVE - COME, 'line');
  stage.footsteps(captain, 'langkah kayu', f(COME), f(ARRIVE + 4), 0.9);
  // Botol di dada Jack dulu, baru matanya.
  captain.gaze(f(ARRIVE - 16), (t) => stage.inSet(vial.swing.end(t).p), 0.6, 8).look(f(ARRIVE - 12), 'bosan.4', 8).gaze(f(RAISE + 6), head(jack), 0.7, 8).look(f(RAISE + 8), 'tenang', 8);
  captain.hand(f(RAISE - 4), 'R', 'tunjukkan', 11, { roll: 84, flex: -54, dev: -20 }).pose(f(RAISE - 4), { R: [0.22, 0.45, 0.6], re: -25, twist: 6, side: -2, ox: 0.02, lean: 2, hr: 2 }, 17, 'soft');
  pinchCoin(captain, f(RAISE + 3), f(LEN) + 1, (t) => 5 * Math.sin(t * 0.09)); cue(f(RAISE + 6), 'koin digesek', 0.8);
  say(f(SAY), 'k_koinmu', { nod: 0.45 });
  captain.look(on(f(SAY), 'k_koinmu', 1) + 4, 'licik.4', 9).pose(on(f(SAY), 'k_koinmu', 1), { hr: 7, hp: -2 }, 12, 'soft').pose(f(SEE - 6), { hr: 2, hp: 0 }, 14, 'soft').wrist(f(LAST + 8), 'R', { roll: 62 }, 14).wrist(f(LAST + 26), 'R', { roll: 86 }, 20);

  /* ── Jack mengenali koin itu ── */
  jack.gaze(f(RAISE + 6), () => COIN.clone(), 0.6, 7).look(f(RAISE + 10), 'sadar.3', 7, { sweat: 0.6 }).gaze(f(SAY + 20), head(captain), 0.6, 7).look(f(SAY + 24), 'takut.1', 7).gaze(f(SEE), () => COIN.clone(), 0.6, 6).look(f(SEE + 2), 'sedih.1', 7);
  jack.pin('L', f(SEE + 2), f(LEN) + 1, bottle(0.03, -0.21), { in: 13, out: 0, by: 'palm' }).hand(f(SEE + 2), 'L', 'cengkeram', 11, { roll: -34, flex: 45, dev: 0 }).pose(f(SEE + 2), { le: 20 }, 11, 'soft').pose(f(SEE + 4), { bend: 11, hp: -4 }, 14, 'soft').look(f(SEE + 14), 'sedih.2', 8, { tear: 0.4 });
});
const S = show.find('kepung').f, C = v(FRONT.x, DECK.y, FRONT.z), by = (x: number, y: number, z: number) => C.clone().add(v(-z, y, x)), J = (dx: number, dy: number, dz: number): [number, number, number] => [HALT.x + dx, DECK.y + dy, HALT.z + dz];
/** Koin di jarinya, dan kamera yang sama dengan gambar terakhir scene 1, diukur dari badan kapten. */
const COIN = by(-0.24, 1.612, 0.487), SAME = by(-0.365, 1.521, 1.121), tip = (t: number) => stage.inSet(captain.part('Rtip', t)).add(v(0, 0.012, 0));
const him = head(captain), us = head(jack), mix = (a: (t: number) => T.Vector3, b: (t: number) => T.Vector3, u: number) => (t: number) => a(t).lerp(b(t), u);
const eye = path([[S(0), J(1.25, 1.66, -0.62)], [S(20), J(1.1, 1.62, -0.78)], [S(46), J(-1.2, 1.5, -1.15)], [S(74), J(-1.35, 1.6, -0.8)], [S(118), J(-0.5, 1.6, -0.98)], [S(ARRIVE), J(-0.16, 1.56, -0.95)], [S(SEE - 6), J(0.02, 1.55, -0.9)], [S(SEE + 12), J(1.24, 1.55, -1.42)], [S(LAST), J(1.18, 1.55, -1.32)], [S(LAST + 26), () => SAME.clone().add(v(-0.03, 0, 0))], [S(LEN), () => SAME]]);
const at = path([[S(0), () => v(-55, DECK.y + 1.36, DECK.z - 0.2)], [S(20), () => v(-55, DECK.y + 1.36, DECK.z - 0.2)], [S(44), us], [S(58), us], [S(76), mix(us, him, 0.5)], [S(112), him], [S(RAISE), him], [S(SAY), mix(him, () => COIN, 0.3)], [S(SEE - 6), mix(him, () => COIN, 0.3)], [S(SEE + 12), mix(us, () => COIN, 0.34)], [S(LAST - 2), mix(us, () => COIN, 0.32)], [S(LAST + 18), tip], [S(LEN), tip]]);
