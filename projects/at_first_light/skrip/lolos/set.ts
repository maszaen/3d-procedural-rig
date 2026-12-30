import { HangRope } from 'rigmo/studio/acting/ropes';
import { head } from 'rigmo/sim/acting/moves';
import { breathe } from 'rigmo/sim/acting/idle';
import { liftLoop, backflip } from 'rigmo/sim/acting/escape';
import { bridgeSet, v, KNOT, PLANK } from '../jembatan/redrock';
import {
  bonds,
  stage,
  span,
  captain,
  sergeant,
  jack,
  recruit,
  show,
  lever,
  cue,
  FLICK,
  FREE,
  LIFT,
  CLEAR,
  OFF,
  track,
  END,
  IMPACT,
  inSet,
} from './panggung';
import { coinFlight, observers } from './pasukan';
import { followDive } from './ikuti';
import { splash } from './sungai';

export let lift: ReturnType<typeof liftLoop>;
// Satu aksi menerus dari pagi di atas papan sampai air menyambut sepatu Jack.
show.shot(
  'lolos',
  END,
  {
    setups: [
      {
        f: 0,
        name: 'the edge',
        fstop: 10,
        cam: [
          { f: 0, eye: [4.3, 3.7, 0.96], at: [0, 1.24, 2.22], mm: 31, via: 'line' },
          { f: 77, eye: [3.14, 2.14, 0.99], at: [0, 1.61, 2.14], mm: 34 },
        ],
      },
      {
        f: 78,
        name: 'first light',
        fstop: 3.6,
        cam: [
          { f: 78, eye: [0.82, 2.14, 0.76], at: [0, 2.01, 2.25], mm: 48, via: 'line' },
          { f: 150, eye: [0.65, 2.23, 0.95], at: [0, 2.12, 2.23], mm: 51 },
        ],
      },
      {
        f: 151,
        name: 'the order',
        fstop: 6,
        cam: [
          { f: 151, eye: [3.2, 2.16, 0.39], at: [0.71, 1.81, -0.91], mm: 42, via: 'soft' },
          { f: 207, eye: [3.06, 2.16, 0.34], at: [0.35, 1.7, -1.25], mm: 39, via: 'line' },
          { f: 233, eye: [3.02, 2.12, 0.34], at: [0.28, 1.7, -1.29], mm: 39 },
        ],
      },
      {
        f: 234,
        name: 'one last pull',
        fstop: 4,
        cam: [
          { f: 234, eye: [0.6, 1.76, 3.28], at: (t) => inSet(jack.part('Rwrist', t)), mm: 63, via: 'line' },
          { f: 268, eye: [0.49, 1.83, 3.24], at: (t) => inSet(jack.part('Rwrist', t)), mm: 68 },
        ],
      },
      {
        f: 269,
        name: 'eyes up',
        fstop: 9,
        cam: [
          { f: 269, eye: [1.14, 1.93, 2.93], at: [0.77, 1.42, -1.04], mm: 34, via: 'line' },
          { f: 301, eye: [1.08, 1.88, 2.71], at: [0.81, 1.66, -1.05], mm: 35, via: 'out' },
          { f: 305, eye: [1.07, 1.9, 2.7], at: [0.81, 1.89, -1.05], mm: 35 },
        ],
      },
      {
        f: 306,
        name: 'clear',
        fstop: 7,
        cam: [
          { f: 306, eye: [2.19, 1.79, 3.53], at: [0, 1.65, 2.27], mm: 38, via: 'soft' },
          { f: 325, eye: [2.08, 1.99, 2.32], at: [0, 1.95, 2.18], mm: 37, via: 'line' },
          { f: 339, eye: [2.08, 2.14, 1.88], at: [0, 2, 2.12], mm: 36 },
        ],
      },
      {
        f: 340,
        name: 'over the river',
        fstop: 12,
        shake: 0,
        cam: followDive(),
      },
    ],
  },
  () => {
    jack
      .pose(-1, { hip: 0.962, stance: 0.072 }, 1, 'cut')
      .look(-1, 'kesal.1', 1, {}, 'cut')
      .gaze(-1, head(captain), 0.5, 0.1)
      .hand(-1, 'R', 'cubit', 1, { flex: 34 }, 'cut')
      .hand(-1, 'L', 'santai', 1, { flex: -4 }, 'cut');
    breathe(jack, 0, FLICK, { rate: 22, deep: 0.73 });
    // Tatap botolnya, lalu cahaya pagi dan prajurit di pagar.
    jack
      .pose(17, { hr: -4, side: 1.8, hip: 0.95 }, 22, 'soft')
      .look(24, 'takut.1', 14)
      .gaze(38, [0, -1.5, -0.5], 0.7, 14)
      .pose(52, { bend: 6 }, 13, 'soft')
      .look(73, 'sedih.1', 13, { tear: 0.17 })
      .gaze(87, [0, 1.16, 1.91], 0.88, 12)
      .pose(105, { bend: 1, hr: 1 }, 20, 'soft')
      .gaze(114, [0.3, 2.6, -16], 0.85, 17)
      .look(119, 'polos.2', 14, { mouthCurve: -0.15 })
      .gaze(154, head(captain), 0.7, 8)
      .look(177, 'kesal.1', 11)
      .gaze(222, head(recruit), 0.6, 11);
    for (const [c, x] of [
      [bonds.grab, 1],
      [bonds.loose, 0.42],
      [bonds.strain, 0.15],
      [bonds.tail, 0.161],
    ] as const)
      c.to(-1, x, 1, 'cut');
    jack
      .wrist(237, 'R', { flex: 6, dev: -8 }, 14)
      .hand(241, 'L', 'cakar', 8)
      .pose(239, { side: 3, twist: -3 }, 14, 'soft')
      .pose(259, { side: 0, twist: 0 }, 10, 'soft')
      .hand(260, 'R', 'cubit', 7, { flex: 24 })
      .gaze(267, head(captain), 0.5, 10)
      .gaze(291, head(recruit), 0.56, 8)
      .look(FLICK + 4, 'sadar.2', 4);
    bonds.strain.to(239, 1, 14, 'soft');
    bonds.strain.to(258, 0.23, 10, 'soft');
    bonds.tail.to(246, 0.21, 10, 'soft');
    bonds.loose.to(251, 0.76, 8, 'soft');
    bonds.loose.to(FREE, 1, 6, 'soft');
    bonds.slip.to(FREE, 1, 7, 'soft');
    bonds.grab.to(FREE - 1, 0, 4, 'soft');
    jack
      .hand(FREE, 'R', 'rata', 5)
      .pose(FREE, { R: [0.4, -0.76, -0.38], re: 8 }, 7, 'soft')
      .gaze(FREE + 3, null, 0, 6)
      .pose(FREE + 5, { hp: -5, hr: -5 }, 7, 'soft')
      .look(FREE + 6, 'kesal.2', 5)
      .pose(CLEAR - 6, { L: [0.3, -0.79, -0.43] }, 7, 'soft');
    lift = liftLoop(jack, LIFT, CLEAR, 32, stage.world(v(...KNOT)));
    new HangRope(stage, jack, { ...span, beam: KNOT, slack: 0.1, side: 32, wind: 0.45, set: () => 0, lift });
    backflip(jack, track, PLANK.outer);
    jack
      .look(OFF - 3, 'takut.2', 6)
      .hand(OFF, 'L', 'buka', 7)
      .look(OFF + 15, 'kesal.1', 8);

    lever.flex.to(OFF, 0, 6, 'soft');
    lever.flex.kick(OFF + 3, 0.016, 4, 10);
    captain
      .pose(-1, { hip: 0.962, twist: 6, ox: 0.02, side: -2, hr: 2, R: [0.22, 0.45, 0.6], re: -25, L: [0.2, -0.93, 0.1] }, 1, 'cut')
      .look(-1, 'licik.4', 1, {}, 'cut')
      .hand(-1, 'R', 'cubit', 1, { roll: 86, flex: -54, dev: -20 }, 'cut')
      .gaze(-1, head(jack), 0.7, 0.1)
      .pose(48, { hr: -3, twist: 2 }, 19, 'soft')
      .blink(54, 5)
      .pose(126, { yaw: -71, twist: -13, side: 1 }, 32, 'soft')
      .gaze(146, head(sergeant), 0.76, 12)
      .look(154, 'kesal.1', 8)
      .pose(178, { hr: 4, L: [0.4, -0.54, 0.44] }, 15, 'soft');
    stage.say(164, 'perintah', { nod: 0.45 });
    captain
      .pose(198, { L: [0.22, -0.85, 0.16], hr: 1 }, 11, 'soft')
      .gaze(217, head(jack), 0.72, 14)
      .pose(216, { yaw: -17, twist: 3 }, 26, 'soft')
      .look(229, 'licik.1', 11);
    sergeant
      .pose(-1, { hip: 0.962, stance: 0.1 }, 1, 'cut')
      .look(-1, 'bosan.2', 1, {}, 'cut')
      .gaze(-1, head(captain), 0.4, 0.1)
      .gaze(78, head(jack), 0.5, 10)
      .gaze(149, head(captain), 0.7, 10)
      .look(159, 'tenang', 9)
      .gaze(191, [0.05, 0.62, -1.22], 0.85, 9)
      .pose(190, { bend: 8, ox: -0.05, hip: 0.94 }, 14, 'soft')
      .pose(208, { bend: 0, ox: -0.028, hip: 0.966 }, 13, 'soft')
      .gaze(211, head(captain), 0.7, 8)
      .pose(218, { hp: -6 }, 5, 'soft')
      .pose(225, { hp: 0 }, 7, 'soft');
    recruit
      .look(-1, 'malu.1', 1, {}, 'cut')
      .gaze(-1, head(captain), 0.52, 0.1)
      .gaze(40, head(jack), 0.65, 13)
      .pose(63, { hr: 6, hip: 0.95 }, 17, 'soft')
      .look(84, 'takut.1', 14)
      .gaze(161, head(captain), 0.7, 10)
      .gaze(228, head(jack), 0.7, 14)
      .pose(249, { bend: 6, hr: 1 }, 15, 'soft');
    coinFlight();
    for (const [t, id, gain] of [
      [28, 'kain', 0.34],
      [203, 'derit papan', 0.6],
      [240, 'serat', 0.88],
      [255, 'simpul', 0.63],
      [FREE, 'serat', 0.87],
      [LIFT, 'kain', 0.81],
      [CLEAR, 'simpul', 0.41],
      [OFF - 3, 'derit papan', 0.82],

      [IMPACT, 'cebur', 1],
    ] as const)
      cue(t, id, gain);
  }
);
observers();
bridgeSet(stage, lever);
splash();
stage.open();
