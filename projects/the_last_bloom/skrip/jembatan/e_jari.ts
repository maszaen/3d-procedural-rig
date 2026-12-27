/** Jembatan · 5. Hampir ketahuan. Dari jarinya, ke prajurit yang melongok, kembali ke jarinya, lalu naik ke koin itu. */
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { path } from 'rigmo/sim/acting/rail';
import { waiting } from './d_diam';
import { bonds, captain, cue, freeze, inSet, jack, JACK_Z, PLANK, recruit, sergeant, SERGEANT_Z, show, tug, v } from './panggung';

const PEEK = 26, SEE = PEEK + 42, GUST = SEE + 40, AGAIN = GUST + 36, UP = AGAIN + 38, LEN = UP + 116;
show.shot('jari', LEN, {
  fstop: 3.6,
  cam: [{ f: 0, eye: (t) => eye(t), at: (t) => at(t), mm: 62, via: 'line' }, { f: PEEK - 4, mm: 64, via: 'soft' }, { f: PEEK + 20, mm: 62, via: 'line' }, { f: GUST + 4, mm: 70, via: 'soft' }, { f: AGAIN - 2, mm: 66, via: 'line' }, { f: UP - 6, mm: 68, via: 'soft' }, { f: UP + 44, mm: 52, via: 'soft' }, { f: LEN - 34, mm: 74, via: 'line' }, { f: LEN, mm: 78 }],
}, (f) => {
  jack.pose(f(-0.5), { ...flat, x: 0, z: JACK_Z, y: PLANK.top, yaw: 180, hip: 0.962, stance: 0.072 }, 1, 'cut').look(f(-0.5), 'kesal.1', 1, {}, 'cut').gaze(f(-0.5), head(captain), 0.5, 0.1);
  jack.hand(f(-0.5), 'R', 'cubit', 1, { flex: 32 }, 'cut').hand(f(-0.5), 'L', 'santai', 1, { flex: -4 }, 'cut');
  for (const [c, x] of [[bonds.grab, 1], [bonds.strain, 0.2], [bonds.loose, 0.2], [bonds.tail, 0.123]] as const) c.to(f(-0.5), x, 1, 'cut');
  waiting(f(-0.5), LEN + 1);
  sergeant.pose(f(-0.5), { ...flat, x: 0, z: SERGEANT_Z, y: PLANK.top, yaw: 0, hip: 0.962, stance: 0.1 }, 1, 'cut').look(f(-0.5), 'bosan.2', 1, {}, 'cut').gaze(f(-0.5), head(captain), 0.4, 0.1);
  recruit.pose(f(-0.5), { ...flat, x: 2.02, z: -0.62, yaw: -26, hip: 0.963, L: [0.2, -0.9, 0.15] }, 1, 'cut').pose(f(2), { yaw: -8 }, 18, 'soft').look(f(-0.5), 'bingung.3', 1, {}, 'cut').gaze(f(-0.5), [1.6, -2.4, 3], 0.6, 0.1);
  breathe(jack, f(0), f(LEN) - 0.1, { rate: 34, deep: 0.7 });

  tug(f(1), 0.012);
  captain.pose(f(18), { ox: -0.03, side: 2, hr: -4, hip: 0.956 }, 22, 'soft').gaze(f(44), head(sergeant), 0.4, 7).look(f(47), 'selidik.2', 8).wrist(f(58), 'R', { roll: 54 }, 9).wrist(f(70), 'R', { roll: 88 }, 10).gaze(f(74), head(jack), 0.7, 8).look(f(80), 'licik.4', 9).pose(f(84), { ox: 0.02, side: -2, hr: 5, hip: 0.962, L: [0.26, -0.8, 0.3] }, 20, 'soft').wrist(f(104), 'R', { roll: 76 }, 12).pose(f(128), { L: [0.2, -0.93, 0.1], hr: 2 }, 18, 'soft');

  /* ── Prajurit muda itu melongok lewat pagar: sedalam apa airnya? ── */
  recruit.pin('L', f(PEEK - 8), f(GUST - 2), () => v(2.38, 1.1, -0.15), { in: 12, out: 9, by: 'palm' }).hand(f(PEEK - 8), 'L', 'genggam', 9, { flex: 10 });
  recruit.pose(f(PEEK - 6), { bend: 17, lean: 5, z: -0.6 }, 22, 'soft').gaze(f(PEEK - 2), [1.5, -3.2, 6.5], 0.6, 8).look(f(PEEK), 'selidik.2', 7).look(f(PEEK + 18), 'takut.1', 7); cue(f(PEEK - 2), 'kayu', 0.8);
  freeze(f(PEEK + 2));
  // Matanya pindah ke punggung Jack. Dari sana tangannya kelihatan.
  recruit.gaze(f(SEE), (t) => inSet(jack.part('chest', t)).add(v(0.1, -0.15, 0)), 0.85, 8).look(f(SEE + 3), 'bingung.1', 6).pose(f(SEE + 14), { bend: 19, hr: 7 }, 16, 'soft').gaze(f(SEE + 18), (t) => inSet(jack.part('Rwrist', t)), 0.9, 7).look(f(SEE + 21), 'selidik.1', 6);
  // Angin. Topinya hampir terbang, dan ia lupa apa yang tadi dilihatnya.
  cue(f(GUST - 6), 'angin', 1);
  recruit.pose(f(GUST - 3), { hat: 0.1, hatT: -20 }, 5, 'snap').pose(f(GUST + 3), { hat: 0.13, hatT: -26 }, 5, 'soft').pin('R', f(GUST + 1), f(GUST + 38), (t) => recruit.part('crown', t, [-0.11, 0.05 + 0.55 * recruit.body.ch.hat.at(t), 0.03]), { space: 'world', in: 11, out: 12 }).hand(f(GUST), 'R', 'rata', 6, { roll: -85, flex: 72, i1: 12, m1: 13, r1: 14, p1: 14, i2: 10, m2: 10, r2: 10, p2: 10 }).look(f(GUST + 1), 'sadar.2', 3).gaze(f(GUST + 2), null).pose(f(GUST + 8), { hat: 0, hatT: 0 }, 5, 'soft').pose(f(GUST + 5), { bend: -2, lean: 0, z: -0.74, hr: 0, hp: 0 }, 12, 'soft').look(f(GUST + 16), 'malu.1', 7).gaze(f(GUST + 16), head(captain), 0.6, 6).rest(f(GUST + 30), 14, 'soft').hand(f(GUST + 4), 'L', 'santai', 8);

  /* ── Jarinya bekerja lagi, lebih cepat ── */
  jack.hand(f(AGAIN - 8), 'R', 'cubit', 6, { flex: 34 }).hand(f(AGAIN - 8), 'L', 'santai', 7, { flex: -4 });
  tug(f(AGAIN), 0.026, 1.25); bonds.loose.to(f(AGAIN + 10), 0.42, 6, 'soft'); cue(f(AGAIN + 11), 'simpul', 0.9);

  /* ── Koin itu lagi ── */
  cue(f(UP + 30), 'koin digesek', 0.8);
  captain.wrist(f(UP + 40), 'R', { roll: 62 }, 14).wrist(f(UP + 60), 'R', { roll: 86 }, 22).look(f(UP + 10), 'licik.4', 8);
});
const F = show.find('jari').f, hands = (t: number) => inSet(jack.part('Rwrist', t)), coin = (t: number) => inSet(captain.part('Rtip', t)).add(v(0, 0.012, 0)), him = (t: number) => recruit.headAt(t).add(v(-0.34, -0.01, 0));
const eye = path([[F(0), [0.34, 1.86, 3.5]], [F(PEEK + 20), [0.72, 1.9, 3.5]], [F(GUST + 19), [0.74, 1.9, 3.46]], [F(AGAIN), [0.3, 1.84, 3.36]], [F(UP - 4), [0.3, 1.84, 3.32]], [F(UP + 40), [0.62, 2.16, 2.6]], [F(LEN - 34), [0.3, 1.52, 0.24]], [F(LEN), [0.31, 1.525, 0.19]]]);
const at = path([[F(0), hands], [F(PEEK - 2), hands], [F(PEEK + 22), him], [F(SEE + 30), him], [F(GUST + 19), him], [F(AGAIN - 2), hands], [F(UP - 4), hands], [F(UP + 40), () => v(0.5, 1.84, -0.33)], [F(LEN - 34), coin], [F(LEN), coin]]);
