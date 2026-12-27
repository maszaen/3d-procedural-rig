/** Jembatan · 4. Jack tidak menjawab. Koinnya, botolnya, lalu kapten: tiga pandangan yang menjelaskan semuanya. */
import { doing } from 'rigmo/sim/acting/doing';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { path } from 'rigmo/sim/acting/rail';
import { COIN } from './c_koin';
import { pinchCoin } from './koin';
import { bonds, captain, cue, jack, JACK_Z, PLANK, recruit, sergeant, SERGEANT_Z, show, stage, v } from './panggung';

const LEN = 92;
/** Kapten menunggu dengan koin di tangan, dipakai juga di shot berikutnya. */
export function waiting(t: number, len: number) {
  captain.pose(t, { ...flat, x: 0.98, z: -0.74, yaw: -17, hip: 0.962, twist: 6, lean: 2, side: -2, hr: 3, R: [0.22, 0.45, 0.6], re: -25, L: [0.2, -0.93, 0.1] }, 1, 'cut').look(t, 'licik.1', 1, {}, 'cut').gaze(t, head(jack), 0.7, 0.1);
  captain.hand(t, 'R', 'cubit', 1, { roll: 80, flex: -54, dev: -20 }, 'cut').hand(t, 'L', 'santai', 1, {}, 'cut');
  pinchCoin(t, t + len, (q) => 5 * Math.sin(q * 0.09));
}
show.shot('diam', LEN, {
  fstop: 3.6, cam: [{ f: 0, eye: (t) => eye(t), at: (t) => at(t), mm: 35, via: 'line' }, { f: 46, mm: 36, via: 'soft' }, { f: LEN, mm: 46 }],
}, (f) => {
  jack.pose(f(-0.5), { ...flat, x: 0, z: JACK_Z, y: PLANK.top, yaw: 180, hip: 0.962, stance: 0.072 }, 1, 'cut').look(f(-0.5), 'sadar.3', 1, {}, 'cut').gaze(f(-0.5), COIN, 0.5, 0.1);
  jack.hand(f(-0.5), 'R', 'cengkeram', 1, { flex: 22 }, 'cut').hand(f(-0.5), 'L', 'kepal', 1, {}, 'cut');
  for (const [c, x] of [[bonds.grab, 1], [bonds.strain, 0], [bonds.loose, 0.2], [bonds.tail, 0.123]] as const) c.to(f(-0.5), x, 1, 'cut');
  waiting(f(-0.5), LEN + 0.5);
  sergeant.pose(f(-0.5), { ...flat, x: 0, z: SERGEANT_Z, y: PLANK.top, yaw: 0, hip: 0.962, stance: 0.1 }, 1, 'cut').look(f(-0.5), 'bosan.2', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.4, 0.1);
  recruit.pose(f(-0.5), { ...flat, x: 2.3, z: -0.72, yaw: -26, hip: 0.963 }, 1, 'cut').look(f(-0.5), 'bingung.3', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.5, 0.1);
  breathe(jack, f(0), f(LEN) - 0.1, { rate: 30, deep: 0.8 });
  doing(stage, recruit, f(26)).step({ to: [2.02, -0.62] });
  // Botolnya: untuk ini dia ada di sini.
  jack.gaze(f(20), (t) => jack.headAt(t).add(v(0.03, -0.46, -0.42)), 0.45, 8).look(f(23), 'sedih.1', 8).pose(f(20), { bend: 4, hr: -4 }, 16, 'soft'); cue(f(26), 'napas', 0.7);
  // Lalu balik ke mata kapten. Rahangnya mengeras.
  jack.gaze(f(52), head(captain), 0.6, 8).look(f(55), 'kesal.1', 9).pose(f(50), { bend: -2, hr: 2, hp: 2 }, 15, 'soft');
  // Bahunya bergerak lagi. Jarinya sudah bekerja.
  jack.hand(f(66), 'R', 'cubit', 7, { flex: 34 });
  for (const n of [72, 82]) { jack.pose(f(n), { twist: -5, side: 3 }, 5, 'soft').pose(f(n + 5), { twist: 0, side: 0 }, 5, 'soft'); cue(f(n), 'serat', 0.45); }
  bonds.strain.to(f(70), 0.8, 5, 'soft');
});
const F = show.find('diam').f;
const eye = path([[F(0), [1.0, 2.02, 1.12]], [F(LEN), [0.84, 1.98, 1.2]]]), at = path([[F(0), (t) => jack.headAt(t, -0.2)], [F(46), (t) => jack.headAt(t, -0.23)], [F(LEN), (t) => jack.headAt(t, -0.12)]]);
