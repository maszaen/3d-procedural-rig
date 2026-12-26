/** Semalam · 4. Jembatan. Lonceng di belakang, lentera mengejar, dan di ujung sana cahaya yang seharusnya tidak ada. */
import { sprint } from 'rigmo/sim/acting/gait';
import { flat, head } from 'rigmo/sim/acting/moves';
import { path } from 'rigmo/sim/acting/rail';
import { vial } from './c_gudang';
import { bunga, captain, cue, DECK, jack, leave, show, stage, v, wife } from './panggung';

export const LANTERNS = 116, BRAKE = 150, STOP = 180;
const LEN = 214, V = 0.172, X0 = -21.9;
/** Letak Jack di jembatan `t` frame sesudah shot ini mulai: lari penuh, lalu mengerem. */
const far = (t: number) => { const u = Math.min(1, Math.max(0, (t - BRAKE) / (STOP - BRAKE))); return X0 - V * Math.min(t, BRAKE) - ((V * (STOP - BRAKE)) / 3) * (1 - (1 - u) ** 3); };
/** Tempat ia berhenti. */
export const HALT = { x: far(STOP), z: DECK.z };

show.shot('lari', LEN, {
  fstop: 5,
  cam: [{ f: 0, eye: (t) => eye(t), at: (t) => at(t), mm: 30, via: 'line' }, { f: 50, mm: 40, via: 'soft' }, { f: 88, mm: 42, via: 'line' }, { f: 112, mm: 32, via: 'soft' }, { f: 136, mm: 28, via: 'line' }, { f: 172, mm: 30, via: 'soft' }, { f: 194, mm: 40, via: 'line' }, { f: LEN, mm: 42 }],
}, (f) => {
  leave(f(-0.5), captain, wife, bunga);
  const way = (t: number): [number, number] => [far(t - f(0)), DECK.z + 0.14 * Math.sin((t - f(0)) * 0.045)];
  jack.pose(f(-0.5), { ...flat, x: X0, z: DECK.z, y: DECK.y, yaw: -90, hip: 0.95, re: 46 }, 1, 'cut').look(f(-0.5), 'takut.2', 1, {}, 'cut').hand(f(-0.5), 'L', 'kepal', 1, {}, 'cut').hand(f(-0.5), 'R', 'cengkeram', 1, { roll: -38, flex: 24, dev: 4 }, 'cut').gaze(f(-0.5), (t) => v(jack.get('x', t) - 6, DECK.y + 1.5, DECK.z), 0.5, 0.1);
  const run = sprint(jack, f(0), f(STOP), way, { arms: 'L', y: DECK.y, lean: 12 });
  for (const t of run.steps) cue(t, 'lari jembatan', 1);
  // Satu tangan menahan botol itu di dadanya.
  jack.pin('R', f(-0.5), f(BRAKE + 20), (t) => stage.inSet(jack.part('chest', t, [-0.02, -0.185, 0.178])), { in: 0, out: 10, by: 'palm' });
  vial.grab(f(-1), f(BRAKE + 14), 'R');
  // Menoleh ke belakang lewat bahu kanannya: lentera, makin dekat.
  const behind = (t: number) => v(jack.get('x', t) + 7, DECK.y + 1.2, DECK.z - 4.2);
  jack.look(f(18), 'ngeden.2', 6, { sweat: 1 }).look(f(38), 'takut.2', 6).gaze(f(54), behind, 0.95, 6).look(f(58), 'sadar.2', 4).look(f(66), 'takut.4', 6, { tear: 0 }).gaze(f(80), (t) => v(jack.get('x', t) - 6, DECK.y + 1.4, DECK.z), 0.6, 6).look(f(84), 'ngeden.2', 6, { sweat: 1 });
  // Ujung jembatan. Sebentar lagi hutan, sebentar lagi rumah.
  jack.look(f(102), 'kagum.1', 8, { spark: 0.4, mouthOpen: 0.24, sweat: 0.8 });
  jack.look(f(LANTERNS + 12), 'sadar.2', 4, { sweat: 0.8 }).gaze(f(LANTERNS + 10), () => v(-57, DECK.y + 1.3, DECK.z), 0.8, 5).look(f(LANTERNS + 24), 'takut.2', 5);
  jack.pose(f(BRAKE + 2), { L: [0.62, -0.18, 0.42] }, 12, 'soft').hand(f(BRAKE + 2), 'L', 'buka', 7, { roll: -20 }).look(f(BRAKE + 14), 'sadar.2', 4, { sweat: 1 }).look(f(BRAKE + 26), 'sedih.2', 7, { sweat: 1, tear: 0.2 });
  jack.pose(f(STOP), { ...flat, x: HALT.x, z: HALT.z, y: DECK.y, yaw: -90, hip: 0.93, stance: 0.13, bend: 15, re: 0, L: [0.4, -0.62, 0.3], R: [0.1, -0.35, 0.42] }, 8, 'soft').hand(f(STOP + 2), 'L', 'santai', 8);
  // Terengah. Ke depan senapan, ke belakang lentera.
  jack.gaze(f(STOP + 10), behind, 0.95, 8).look(f(STOP + 12), 'takut.4', 7, { tear: 0 }).gaze(f(STOP + 26), () => v(-57, DECK.y + 1.3, DECK.z), 0.8, 7);
  for (let i = 0; i < 6; i++) jack.kick(f(STOP + 4 + i * 11), 'bend', -4, 1.1, 14);
  cue(f(STOP - 10), 'terengah', 1);
});
const S = show.find('lari').f, me = (dx: number, dy: number, dz: number) => (t: number) => v(jack.get('x', t) + dx, DECK.y + dy, DECK.z + dz), face = head(jack);
const eye = path([[S(0), me(-3.4, 0.62, -1.15)], [S(50), me(-2.3, 1.36, -1.1)], [S(88), me(-2.15, 1.44, -1.2)], [S(112), me(-0.3, 1.6, -2.1)], [S(138), me(2.4, 1.82, -0.85)], [S(170), me(2.1, 1.74, -1.05)], [S(192), me(-1.2, 1.5, -1.3)], [S(LEN), me(-1.32, 1.5, -1.12)]]);
const at = path([[S(0), me(0.4, 1.12, 0)], [S(46), face], [S(92), face], [S(112), me(-0.2, 1.42, 0)], [S(126), me(-1.9, 1.38, 0.05)], [S(142), me(-4.5, 1.28, 0)], [S(166), me(-3, 1.3, 0)], [S(188), face], [S(LEN), face]]);
