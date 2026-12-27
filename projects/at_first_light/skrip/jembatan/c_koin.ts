/** Jembatan · 3. Satu koin buat satu botol. Dari dua orang yang dipisah tiang, kameranya menyeberang ke depan kapten dan menengadah. */
import { doing } from 'rigmo/sim/acting/doing';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { path } from 'rigmo/sim/acting/rail';
import { flickCoin, pinchCoin } from './koin';
import { bonds, bottle, captain, cue, inSet, jack, JACK_Z, on, PLANK, recruit, say, sergeant, SERGEANT_Z, show, stage, v } from './panggung';

const POCKET = 26, FLICK = 76, SAY = 114, DONE = SAY + 80, LEN = DONE + 12;
show.shot('koin', LEN, {
  fstop: 5,
  cam: [{ f: 0, eye: (t) => eye(t), at: (t) => at(t), mm: 27, via: 'line' }, { f: 12, mm: 28, via: 'soft' }, { f: 62, mm: 46, via: 'line' }, { f: SAY - 4, mm: 46, via: 'soft' }, { f: SAY + 60, mm: 47, via: 'line' }, { f: LEN, mm: 47 }],
}, (f) => {
  jack.pose(f(-0.5), { ...flat, x: 0, z: JACK_Z, y: PLANK.top, yaw: 180, hip: 0.962, stance: 0.072 }, 1, 'cut').look(f(-0.5), 'kesal.1', 1, {}, 'cut').gaze(f(-0.5), head(captain), 0.5, 0.1);
  jack.hand(f(-0.5), 'R', 'cengkeram', 1, { flex: 22 }, 'cut').hand(f(-0.5), 'L', 'kepal', 1, {}, 'cut');
  for (const [c, x] of [[bonds.grab, 1], [bonds.strain, 0], [bonds.loose, 0.2], [bonds.tail, 0.123]] as const) c.to(f(-0.5), x, 1, 'cut');
  sergeant.pose(f(-0.5), { ...flat, x: 0, z: SERGEANT_Z, y: PLANK.top, yaw: 0, hip: 0.962, stance: 0.1 }, 1, 'cut').look(f(-0.5), 'bosan.4', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.4, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  captain.pose(f(-0.5), { ...flat, x: 0.98, z: -0.74, yaw: -17, hip: 0.962, ox: 0.025, side: -2, R: [0.18, -0.9, 0.12], L: [0.2, -0.94, 0.1] }, 1, 'cut').look(f(-0.5), 'licik.4', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.7, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  recruit.pose(f(-0.5), { ...flat, x: 2.75, z: -0.8, yaw: -26, hip: 0.963 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, {}, 'cut').gaze(f(-0.5), head(captain), 0.5, 0.1);

  /* ── Kapten menimbang orang di ujung papan itu. Matanya berhenti di botolnya ── */
  captain.gaze(f(9), vial, 0.55, 8).look(f(13), 'licik.1', 8).pose(f(8), { hr: 5, twist: -4 }, 16, 'soft');
  // Merogoh saku jasnya.
  captain.hand(f(POCKET - 8), 'R', 'rata', 8, { flex: 12 }).pin('R', f(POCKET - 6), f(POCKET + 18), (t) => captain.part('pelvis', t, [-0.115, 0.085, 0.165]), { space: 'world', in: 12, out: 9, by: 'pinch' }).hand(f(POCKET + 7), 'R', 'cubit', 7, { flex: 8 });
  captain.pose(f(POCKET - 6), { twist: 5, side: 3 }, 14, 'soft').gaze(f(POCKET - 4), head(jack), 0.7, 8).look(f(POCKET - 2), 'licik.4', 8); cue(f(POCKET + 4), 'kain', 0.7);
  // Mengangkatnya, membolak-baliknya sebentar di depan mata.
  pinchCoin(f(POCKET + 9), f(FLICK), (t) => 14 * Math.sin((t - f(POCKET)) * 0.14));
  captain.pose(f(POCKET + 14), { R: [0.24, 0.24, 0.56], re: -15, twist: -3, side: 0, hr: -3 }, 18, 'soft').wrist(f(POCKET + 16), 'R', { roll: 76, flex: -40, dev: -12 }, 16).gaze(f(POCKET + 20), COIN, 0.5, 9).look(f(POCKET + 30), 'selidik.2', 7);
  captain.wrist(f(POCKET + 36), 'R', { roll: 36 }, 8).wrist(f(POCKET + 44), 'R', { roll: 74 }, 7);
  // Dijentik. Ditangkap tanpa dilihat: matanya sudah kembali ke Jack.
  captain.pose(f(FLICK - 8), { R: [0.26, 0.12, 0.56], re: 0 }, 7, 'soft').wrist(f(FLICK - 7), 'R', { roll: -24, flex: 4 }, 6).pose(f(FLICK - 1), { R: [0.26, 0.22, 0.58] }, 3, 'snap').hand(f(FLICK), 'R', 'buka', 3, { roll: -78, flex: -4, spread: 2 });
  const caught = flickCoin(f(FLICK), 0.24);
  captain.hand(caught - 0.5, 'R', 'kepal', 3, { roll: -66, flex: 6 }).pose(caught, { R: [0.26, 0.13, 0.58] }, 3, 'snap').gaze(f(FLICK + 1), () => v(0.62, 1.8, -0.34), 0.3, 3).gaze(f(FLICK + 8), head(jack), 0.75, 6).look(f(FLICK + 8), 'licik.4', 7);
  // Ditunjukkan ke Jack: lengannya tegak, muka koinnya menghadap ujung papan.
  captain.hand(f(FLICK + 16), 'R', 'tunjukkan', 10, { roll: 80, flex: -52, dev: -18 }).pose(f(FLICK + 14), { R: [0.22, 0.41, 0.58], re: -25, twist: 8, lean: 2, ox: 0 }, 17, 'soft');
  pinchCoin(f(FLICK + 23), f(LEN), (t) => 5 * Math.sin(t * 0.09));

  /* ── "Satu koin... buat satu botol?" ── */
  say(f(SAY), 'k_koin', { nod: 0.55 });
  captain.pose(on(f(SAY), 'k_koin', 1) - 4, { hp: 4, R: [0.22, 0.47, 0.6] }, 8, 'soft').pose(on(f(SAY), 'k_koin', 2) - 6, { hr: 9, hp: -3, L: [0.34, -0.42, 0.62], twist: 4 }, 13, 'soft').hand(on(f(SAY), 'k_koin', 2) - 5, 'L', 'buka', 11, { roll: -72, spread: 4, flex: -6 });
  captain.gaze(on(f(SAY), 'k_koin', 2) - 4, vial, 0.6, 6).look(on(f(SAY), 'k_koin', 2) - 2, 'selidik.1', 7).look(on(f(SAY), 'k_koin', 4) + 6, 'licik.1', 8).gaze(f(DONE - 4), head(jack), 0.7, 7).pose(f(DONE + 4), { hr: 3, L: [0.2, -0.93, 0.1] }, 16, 'soft').hand(f(DONE + 6), 'L', 'santai', 10);

  breathe(jack, f(0), f(LEN) - 0.1, { rate: 22, deep: 0.7 });
  jack.gaze(f(FLICK - 2), COIN, 0.45, 5).look(f(FLICK + 2), 'sadar.3', 6);
  sergeant.pose(f(3), { ox: 0.024, side: -2.4, hr: 3 }, 24, 'soft');
  sergeant.gaze(f(FLICK + 4), COIN, 0.6, 6).look(f(FLICK + 10), 'sadar.3', 7).gaze(f(SAY + 60), head(jack), 0.5, 7).look(f(DONE + 10), 'bosan.2', 9).pose(f(DONE - 20), { ox: -0.02, side: 2, hr: 4 }, 22, 'soft');
  // Ia ingin melihat koinnya juga.
  doing(stage, recruit, f(FLICK + 26)).step({ to: [2.3, -0.72] });
  recruit.gaze(f(FLICK + 6), COIN, 0.6, 6).look(f(SAY + 20), 'bingung.3', 8).gaze(f(DONE), head(jack), 0.6, 7);
});
/** Di sekitar sini koinnya ditunjukkan. Titik tetap, supaya tatapan kapten tidak bergantung pada tangannya sendiri. */
export function COIN() { return v(0.58, 1.62, -0.33); }
/** Botol di dada Jack, ruang set. */
export function vial(t: number) { return inSet(bottle.swing.end(t).p).add(v(0, -0.05, 0)); }

const F = show.find('koin').f, two = v(0.6, 1.58, 0.72), bust = (t: number) => captain.headAt(t).add(v(-0.1, 0.1, 0.1));
const eye = path([[F(0), [3.72, 1.84, 1.16]], [F(12), [3.62, 1.82, 1.18]], [F(62), [0.66, 1.36, 1.84]], [F(SAY), [0.68, 1.36, 1.74]], [F(LEN), [0.7, 1.36, 1.56]]]);
const at = path([[F(0), () => two], [F(12), () => two], [F(58), bust], [F(LEN), bust]]);
