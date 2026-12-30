/** Semalam · 2. Senja di Jembatan Redrock. Satu gambar, dari belakang, menembus gerbangnya: Jack sendirian, kecil, membawa pulang koinnya. */
import { stand } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { travel } from 'rigmo/sim/acting/travel';
import { orderArms } from 'rigmo/studio/acting/drill';
import { bunga, captain, DECK, guard, jack, leave, recruit, sergeant, show, stage, wife } from './panggung';

const LEN = 176;
show.shot('senja', LEN, {
  setups: [{ f: 0, name: 'bridge', fstop: 11, shake: 0, cam: [{ f: 0, eye: [7.6, DECK.y + 2.3, DECK.z + 0.35], at: [-24, DECK.y + 4.1, DECK.z], mm: 37, via: 'line' }, { f: LEN, eye: [5.8, DECK.y + 2.8, DECK.z + 0.2] }] }],
}, (f) => {
  leave(f(-0.5), captain, sergeant, bunga, wife);
  jack.pose(f(-0.5), { ...flat, x: -21, y: DECK.y, z: DECK.z - 0.6, yaw: -90, bend: 11, hp: -13, L: [0.2, -0.92, 0.1], R: [0.2, -0.92, 0.1] }, 1, 'cut').look(f(-0.5), 'sedih.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1).hand(f(-0.5), 'R', 'kepal', 1, {}, 'cut').hand(f(-0.5), 'L', 'santai', 1, {}, 'cut');
  const home = travel(jack, f(-0.5), [[-21, DECK.z - 0.6], [-36, DECK.z - 0.5]], { speed: 0.86, swing: 0.45, low: 0.1, rolling: true, until: f(LEN) - 1 });
  stage.footsteps(jack, 'langkah jembatan', f(0), home.to, 0.4);
  // Dua penjaga di gerbang jembatan. Yang satu menoleh mengikutinya, yang lain sudah tidak peduli.
  for (const [h, x, dz, yaw] of [[guard, -14.9, 2.4, -170], [recruit, -15.2, -2.6, -20]] as const) {
    h.pose(f(-0.5), { ...flat, x, z: DECK.z + dz, y: DECK.y, yaw, hip: 0.96 }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1);
    orderArms(stage, h, f(-0.5), f(LEN));
  }
  stand(guard, f(0), f(LEN), { at: [null, head(recruit)], faces: ['bosan.1', 'bosan.4'], every: 50, amp: 0.7, hands: 'L' });
  recruit.gaze(f(26), head(jack), 0.8, 14).pose(f(90), { yaw: -46 }, 26, 'soft');
  stand(recruit, f(100), f(LEN), { at: [head(jack)], every: 60, amp: 0.5, hands: 'L' });
});
