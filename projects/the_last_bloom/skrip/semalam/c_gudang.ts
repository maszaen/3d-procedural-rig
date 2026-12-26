/** Semalam · 3. Tengah malam di gudang. Sersan mendengkur dengan bot di atas meja. Jack mengambil satu botol, dan meninggalkan koinnya. */
import * as T from 'three';
import { medicineBottle } from 'rigmo/assets/fieldProps';
import { STORE } from 'rigmo/assets/storehouse';
import { sprint } from 'rigmo/sim/acting/gait';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head, snore } from 'rigmo/sim/acting/moves';
import { kneel, legsUp } from 'rigmo/sim/acting/postures';
import { Channel } from 'rigmo/sim/acting/curve';
import { path } from 'rigmo/sim/acting/rail';
import { carryLantern } from 'rigmo/studio/acting/drill';
import { flicker } from 'rigmo/studio/acting/lamps';
import { Pendant } from 'rigmo/studio/acting/ropes';
import { bell, bottleAt, chair, dangling, door, HERO, hung, inShot, lampAt, nudge, pegWorld, ringer, wick } from './gudang';
import { BIG, coin, drop, pinchCoin } from './koin';
import { bunga, captain, cue, DESK, F, guard, jack, lamps, leave, lying, ramp, recruit, say, sergeant, show, stage, v, wife } from './panggung';

const DOOR = 38, PEEK = 50, IN = 70, WALK = 86, CREAK = 106, DUCK = 118, LOOKIN = 138, GONE = 172, UP = 190, PEG = 222, LIFT = 232, WEAR = 260, BACK = 282, PAY = BACK + 30, OUT = PAY + 15, SLIP = OUT + 38, FALL = SLIP + 9, HM = FALL + 15, PICK = HM + 10, SEEN = PICK + 24, SHOUT = SEEN + 32, RUN = SHOUT + 8, RING = RUN + 54, LEN = RING + 34;
/** Tempat koin ditinggalkan, tepi meja tempatnya terseret, dan tempatnya jatuh di sebelah kursi. */
const PAID = v(-0.82, DESK + 0.004, 0.4), EDGE = v(-0.95, DESK + 0.004, 0.39), FLOOR = v(-1.07, F + 0.004, 0.38), CHAIR = -1.55, SEAT = { x: CHAIR + 0.08, z: -0.05 };
/** Bersilang di atas meja, lalu yang kanan meluncur ke samping. Dari pinggul: ke samping, dari lantai, ke depan. */
const legs = (R: [number, number, number]) => legsUp(sergeant, { seat: 0.475, L: [-0.02, 0.735, 0.88], R, toes: 60 });

show.shot('gudang', LEN, {
  fstop: 4,
  cam: [{ f: 0, eye: (t) => eye(t), at: (t) => at(t), mm: 58, via: 'line' }, { f: 8, mm: 56, via: 'soft' }, { f: 22, mm: 34, via: 'line' }, { f: DOOR, mm: 27, via: 'soft' }, { f: PEEK + 10, mm: 28, via: 'line' }, { f: IN + 10, mm: 32, via: 'soft' }, { f: WALK + 10, mm: 40, via: 'line' }, { f: DUCK - 2, mm: 42, via: 'soft' }, { f: DUCK + 9, mm: 30, via: 'line' }, { f: DUCK + 21, mm: 28, via: 'line' }, { f: GONE, mm: 30, via: 'soft' }, { f: UP + 16, mm: 32, via: 'line' }, { f: PEG + 2, mm: 30, via: 'soft' }, { f: LIFT + 8, mm: 35, via: 'line' }, { f: WEAR, mm: 40, via: 'soft' }, { f: BACK + 4, mm: 34, via: 'line' }, { f: PAY - 10, mm: 27, via: 'soft' }, { f: OUT + 2, mm: 27, via: 'line' }, { f: OUT + 26, mm: 30, via: 'soft' }, { f: SLIP - 1, mm: 46, via: 'line' }, { f: FALL + 13, mm: 44, via: 'soft' }, { f: HM + 9, mm: 38, via: 'line' }, { f: PICK + 3, mm: 25, via: 'soft' }, { f: PICK + 11, mm: 27, via: 'line' }, { f: SEEN - 5, mm: 42, via: 'soft' }, { f: SEEN + 5, mm: 44, via: 'soft' }, { f: SEEN + 16, mm: 47, via: 'line' }, { f: SEEN + 23, mm: 40, via: 'soft' }, { f: SHOUT, mm: 34, via: 'line' }, { f: RUN + 14, mm: 27, via: 'soft' }, { f: LEN, mm: 38 }],
}, (f) => {
  leave(f(-0.5), captain, wife, bunga, recruit);
  door.to(f(-1), 0, 0.01, 'cut'); wick.to(f(-1), 0.32, 0.01, 'cut'); lampAt.x.to(f(-1), -0.44, 0.01, 'cut'); lampAt.z.to(f(-1), -0.42, 0.01, 'cut'); chair.x.to(f(-1), CHAIR, 0.01, 'cut');
  for (let i = 0; i < 18; i++) if (i !== HERO) hung(i, f(-1), f(LEN) + 0.5);
  hung(HERO, f(-1), f(LIFT));

  /* ── Sersan: tidur dengan bot di atas meja ── */
  sergeant.pose(f(-0.5), { ...flat, ...SEAT, y: F, yaw: 90, ...legs([-0.13, 0.84, 0.86]), bend: -13, hp: -26, hr: 8, hatT: 16, le: 0, re: 0 }, 1, 'cut').look(f(-0.5), 'tidur.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1);
  const belly = (s: number) => (t: number) => sergeant.part('pelvis', t, [0.045 * s, 0.2, 0.155]);
  sergeant.pin('L', f(-0.5), f(HM + 5), belly(1), { space: 'world', in: 0, out: 8, by: 'palm' }).pin('R', f(-0.5), f(HM + 3), belly(-1), { space: 'world', in: 0, out: 8, by: 'palm' }).hand(f(-0.5), 'A', 'santai', 1, { roll: 66 }, 'cut');
  const zzz = (t: number) => cue(t, 'dengkur', 0.9);
  snore(sergeant, f(4), f(CREAK - 8), zzz);
  // Papan berderit: dengkurnya putus, kepalanya berpindah sisi, lalu tidur lagi.
  sergeant.look(f(CREAK + 3), 'sakit.5', 4, { eyeOpen: 0.03, grit: 0 }).pose(f(CREAK + 3), { hp: -14, hr: -12, bend: -9 }, 9, 'soft').look(f(CREAK + 14), 'tidur.1', 8); cue(f(CREAK + 3), 'dengus', 1);
  snore(sergeant, f(DUCK + 10), f(LIFT - 6), zzz);
  sergeant.pose(f(LOOKIN + 14), { RF: legs([-0.09, 0.835, 0.9]).RF! }, 7, 'soft'); cue(f(LOOKIN + 14), 'bot geser', 0.8);
  sergeant.look(f(LIFT + 7), 'tidur.1', 6).pose(f(LIFT + 7), { hp: -20, hr: 9, bend: -11 }, 10, 'soft'); cue(f(LIFT + 8), 'dengus', 0.6);
  snore(sergeant, f(LIFT + 26), f(SLIP - 8), zzz);

  /* ── Jack: menyelinap ── */
  jack.pose(f(-0.5), { ...flat, x: 4.8, z: 1.75, y: 0, yaw: -90, hip: 0.95, stance: 0.09 }, 1, 'cut').pose(f(-0.5), { x: 3.5, z: 1.6 }, 34, 'soft').look(f(-0.5), 'takut.1', 1, {}, 'cut').hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  door.to(f(DOOR), 1.05, 30, 'soft'); cue(f(DOOR), 'pintu pelan', 0.9);
  jack.gaze(f(PEEK - 6), head(sergeant), 0.8, 1).pose(f(DOOR), { x: 2.98, z: 1.13, y: F }, 18, 'soft').pose(f(PEEK), { side: 13, bend: 12, hr: 6 }, 12, 'soft').look(f(PEEK + 6), 'takut.3', 6);
  jack.pose(f(IN), { x: 2.14, z: 1.0, side: 0, bend: 13, hr: 0, hip: 0.915, high: 0.35, L: [0.36, -0.62, 0.3], R: [0.36, -0.66, 0.24] }, 22, 'soft').gaze(f(IN + 4), () => bottleAt(HERO), 0.7, 7).look(f(IN + 6), 'sadar.3', 7);
  jack.gaze(f(WALK - 2), head(sergeant), 0.8, 7).look(f(WALK), 'takut.1', 6).pose(f(WALK), { x: 1.04, z: 1.02 }, CREAK - WALK, 'soft');
  // Papan lantai. Ia membeku dengan satu kaki masih berjinjit.
  cue(f(CREAK), 'papan derit', 1);
  jack.look(f(CREAK + 1), 'sadar.2', 3, { mouthOpen: 0.12 }).pose(f(CREAK), { bend: 6, hip: 0.945, tip: 10, L: [0.5, -0.46, 0.34], R: [0.52, -0.5, 0.28] }, 4, 'snap').gaze(f(CREAK + 1), () => v(1.0, F, 1.1), 0.5, 3).gaze(f(CREAK + 6), head(sergeant), 0.9, 4).look(f(CREAK + 6), 'takut.2', 4);
  // Cahaya lentera di jendela: ia menjatuhkan diri ke depan meja, di bawah bot sersan. Matanya mengikuti bayangan jeruji di dinding.
  jack.gaze(f(DUCK - 3), () => v(-2.7, 1.7, -0.4), 0.8, 3).look(f(DUCK - 2), 'takut.2', 3).pose(f(DUCK), { x: 0.34, z: 0.5, yaw: 160, tip: 0, high: 0, bend: 26, hip: 0.86 }, 13, 'soft').pose(f(DUCK + 9), { x: 0.17, z: 0.1, yaw: 86, ...kneel(jack, { low: 0.92 }), bend: 52, L: [0.05, -0.66, 0.46], R: [0.1, -0.7, 0.4] }, 12, 'soft');
  cue(f(DUCK + 12), 'lutut', 0.7);
  const sweep = path([[f(DUCK + 10), [2.2, 0.7, 1.2]], [f(LOOKIN + 6), [2.4, 1.1, 0.2]], [f(GONE - 8), [2.4, 1.1, 0.1]], [f(GONE + 6), [2.0, 0.6, -1.6]]]);
  jack.gaze(f(DUCK + 12), (t) => v(...sweep(t)), 0.8, 5).look(f(DUCK + 14), 'takut.1', 5).pose(f(LOOKIN - 2), { bend: 60 }, 8, 'soft').look(f(LOOKIN + 6), 'ngeden.4', 6, { sweat: 0.8, puff: 0.6 }).look(f(LOOKIN + 16), 'takut.2', 4).pose(f(LOOKIN + 15), { bend: 66 }, 5, 'soft').look(f(LOOKIN + 26), 'takut.3', 6);
  jack.look(f(GONE + 3), 'lega.1', 6, { eyeOpen: 0.9, lidL: 0.78, lidR: 0.78 }).pose(f(GONE + 3), { bend: 48, hr: 4 }, 10, 'soft').look(f(GONE + 14), 'takut.3', 5);
  // Ke deretan botol di dinding: badannya menyamping, supaya matanya bisa ke sersan dan ke botol.
  jack.pose(f(UP - 2), { ...flat, x: 0.24, z: 0.72, y: F, yaw: -20, hip: 0.9, bend: 20, high: 0.3, L: [0.32, -0.66, 0.3], R: [0.26, -0.78, 0.12] }, 13, 'soft').gaze(f(UP), head(sergeant), 0.8, 6).look(f(UP + 3), 'takut.1', 6).pose(f(UP + 8), { x: -0.16, z: 1.3, yaw: -62, bend: 12 }, 15, 'soft').pose(f(UP + 20), { x: -0.9, z: 1.66, yaw: -78, high: 0.2 }, PEG - UP - 18, 'soft').gaze(f(UP + 18), () => bottleAt(HERO), 0.8, 8).pose(f(PEG - 4), { bend: 2, hip: 0.96, high: 0 }, 11, 'soft');
  // Tali kalungnya diangkat dari paku. Botol di sebelahnya tersenggol.
  const peg = stage.inSet(pegWorld(HERO)), high = (t: number) => ramp(f(LIFT), f(LIFT + 12), t), near = (t: number) => ramp(f(LIFT + 13), f(WEAR - 5), t);
  /** Puncak talinya di tangan kirinya: naik lepas dari paku, mundur, lalu ke depan mukanya. */
  const cord = (t: number) => peg.clone().add(v(-0.02 * high(t), 0.05 * Math.sin(Math.PI * 0.5 * Math.min(1, high(t) * 1.6)), -0.12 * high(t))).lerp(v(-1.22, 1.78, 1.8), near(t));
  jack.pin('L', f(LIFT - 13), f(WEAR + 13), cord, { in: 11, out: 7, by: 'pinch' }).hand(f(LIFT - 11), 'L', 'cubit', 7, { roll: 100, flex: 32, dev: -2 }).wrist(f(LIFT + 14), 'L', { roll: 90, flex: 45, dev: -12 }, 12).pose(f(LIFT + 14), { le: -47 }, 12, 'soft');
  dangling(f(LIFT), f(WEAR + 6), (t) => jack.part('Ltip', t), { sway: (t) => 0.1 * Math.sin((t - f(LIFT)) * 0.21) * Math.exp(-(t - f(LIFT)) / 40) });
  jack.look(f(PEG + 2), 'polos.1', 7, { sweat: 0.6 }).look(f(LIFT - 2), 'ngeden.3', 5, { eyeOpen: 0.9, lidL: 0.7, lidR: 0.7, lick: 0, mouthCurve: -0.1, sweat: 0.7 });
  cue(f(LIFT), 'botol diangkat', 1); cue(f(LIFT + 5), 'botol bersentuhan', 1);
  for (const [i, d, a] of [[HERO - 1, 5, 0.32], [HERO + 1, 6, 0.17], [HERO - 2, 8, 0.13], [HERO + 2, 9, 0.1], [HERO + 3, 12, 0.05]] as const) nudge(i, f(LIFT + d), a, 60);
  jack.look(f(LIFT + 6), 'sadar.2', 3, { mouthOpen: 0.14 }).gaze(f(LIFT + 6), () => bottleAt(HERO - 1), 0.7, 3).pose(f(LIFT + 5), { bend: 7, twist: 14, x: -0.93, z: 1.68 }, 7, 'soft').pin('R', f(LIFT + 6), f(LIFT + 24), (t) => bottleAt(HERO - 1, t).add(v(0.03, 0.03, -0.042)), { in: 6, out: 8, by: 'index' }).hand(f(LIFT + 4), 'R', 'tunjuk', 5, { roll: 28, flex: 27, dev: -24 }).pose(f(LIFT + 4), { re: 17 }, 5, 'soft').gaze(f(LIFT + 12), head(sergeant), 0.9, 5).look(f(LIFT + 13), 'takut.2', 5);
  // Botolnya di depan mata. Lalu dikalungkan.
  jack.gaze(f(LIFT + 21), (t) => cord(t).add(v(0, -0.25, 0)), 0.7, 6).look(f(LIFT + 22), 'polos.1', 8, { tear: 0.35, browTiltL: 0.8, browTiltR: 0.8, spark: 0.8 }).pose(f(LIFT + 18), { bend: 0, twist: 0 }, 10, 'soft');
  const over = (s: number) => (t: number) => stage.inSet(jack.part('crown', t, [0.14 * s, -0.02, 0.05]));
  jack.pin('R', f(WEAR - 2), f(WEAR + 13), over(-1), { in: 8, out: 6, by: 'pinch' }).pin('L', f(WEAR + 1), f(WEAR + 14), over(1), { in: 6, out: 6, by: 'pinch' }).hand(f(WEAR - 2), 'A', 'cubit', 6, { roll: 0, flex: 0, dev: 0 }).pose(f(WEAR + 4), { bend: 12, hp: -14, le: 0, re: 0 }, 9, 'soft').pose(f(WEAR + 13), { bend: 4, hp: 0 }, 9, 'soft').hand(f(WEAR + 14), 'A', 'santai', 7);
  cue(f(WEAR + 8), 'kain', 0.6);

  /* ── Koin itu ── */
  // Ia berputar ke arah pintu, dan di tengah putaran itu matanya jatuh ke meja. Utangnya masih di saku.
  jack.pose(f(WEAR + 13), { yaw: -128, hip: 0.945, bend: 8 }, 18, 'soft').gaze(f(WEAR + 13), head(sergeant), 0.8, 7).look(f(WEAR + 15), 'takut.3', 7);
  jack.look(f(BACK), 'sadar.3', 7).gaze(f(BACK), () => PAID.clone(), 0.7, 8).pose(f(BACK + 6), { x: -0.66, z: 1.2, yaw: -152 }, 17, 'soft');
  jack.pin('R', f(BACK), f(BACK + 15), (t) => stage.inSet(jack.part('pelvis', t, [-0.17, 0, 0.05])), { in: 8, out: 8, by: 'pinch' }).hand(f(BACK - 2), 'R', 'cubit', 7, { roll: -64, flex: -50, dev: -13 }).pose(f(BACK - 2), { re: -30 }, 7, 'soft'); cue(f(BACK + 6), 'saku', 0.8);
  jack.pin('R', f(BACK + 11), f(PAY - 2), (t) => stage.inSet(jack.part('chest', t, [-0.07, -0.04, 0.34])), { in: 9, out: 7, by: 'pinch' }).hand(f(BACK + 11), 'R', 'tunjukkan', 8, { roll: 17, flex: -50, dev: 20 }).pose(f(BACK + 11), { re: -3 }, 8, 'soft').gaze(f(BACK + 14), () => v(-0.86, 1.3, 0.75), 0.6, 6).look(f(BACK + 15), 'sedih.1', 7, { mouthCurve: -0.5 });
  jack.pin('R', f(PAY - 10), f(PAY + 10), (t) => PAID.clone().add(v(0.01, 0.02 + 0.08 * (1 - ramp(f(PAY - 5), f(PAY + 2), t)), 0.03)), { in: 9, out: 9, by: 'pinch' }).pose(f(PAY - 14), { bend: 47, hip: 0.92, twist: 10, re: 25, z: 1.15 }, 14, 'soft').hand(f(PAY - 10), 'R', 'cubit', 8, { roll: 20, flex: 10, dev: -20 }).gaze(f(PAY - 9), () => PAID.clone(), 0.6, 6).look(f(PAY - 5), 'tenang', 7, { browTiltL: 0.55, browTiltR: 0.55, mouthCurve: -0.25, lidL: 0.7, lidR: 0.7, sweat: 0.5 });
  pinchCoin(jack, f(BACK + 10), f(PAY + 1), () => 0);
  coin.give(f(PAY + 1), f(PAY + 4), (t) => { const u = ramp(f(PAY + 1), f(PAY + 4), t), a = jack.pinched('R', f(PAY + 1), 0.019); return { p: a.p.lerp(stage.world(PAID), u), q: a.q.slerp(lying(-20), u), s: BIG }; });
  cue(f(PAY + 3), 'koin ditaruh', 0.7);
  // Satu lirikan ke sersan, lalu mundur ke pintu.
  jack.gaze(f(PAY + 7), head(sergeant), 0.8, 6).look(f(PAY + 8), 'takut.3', 6).pose(f(PAY + 8), { bend: 10, twist: 0, hip: 0.93 }, 13, 'soft').pin('R', f(PAY + 11), f(OUT + 40), (t) => stage.inSet(jack.part('chest', t, [-0.02, -0.185, 0.178])), { in: 9, out: 0, by: 'palm' }).hand(f(PAY + 10), 'R', 'cengkeram', 9, { roll: -40, flex: 29, dev: 0 }).pose(f(PAY + 11), { re: 38 }, 9, 'soft');
  jack.pose(f(OUT), { x: 0.5, z: 1.18, yaw: -262, high: 0.25, bend: 12 }, 16, 'soft').gaze(f(OUT + 4), () => v(2.8, 1.5, 1.0), 0.7, 8).pose(f(OUT + 14), { x: 2.3, z: 1.0, yaw: -270 }, 14, 'line').pose(f(OUT + 27), { x: 3.5, z: 1.2, y: 0, high: 0 }, 15, 'soft').pose(f(OUT + 43), { x: 60 }, 1, 'cut');
  door.to(f(OUT + 32), 0.05, 14, 'soft'); cue(f(OUT + 32), 'pintu pelan', 0.6);
  breathe(jack, f(DOOR), f(OUT + 38), { rate: 34, deep: 0.6 });

  /* ── Penjaga di luar jendela ── */
  guard.pose(f(-0.5), { ...flat, x: -3.42, y: 0.36, z: -4.6, yaw: 0, hip: 0.96 }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut');
  guard.pose(f(CREAK - 6), { z: -0.42 }, LOOKIN - CREAK + 8, 'line').pose(f(LOOKIN - 6), { yaw: 88, bend: 9, x: -3.3 }, 11, 'soft').gaze(f(CREAK), () => v(-2.6, 1.6, -0.1), 0.6, 5).gaze(f(LOOKIN), head(sergeant), 0.8, 6).look(f(LOOKIN), 'selidik.1', 6).look(f(LOOKIN + 14), 'bosan.2', 7).pose(f(LOOKIN + 16), { hr: 6, hp: -4 }, 9, 'soft').pose(f(GONE - 8), { yaw: 0, bend: 0, hr: 0, hp: 0 }, 9, 'soft').gaze(f(GONE - 8), null, 0, 6).pose(f(GONE - 4), { z: 3.4 }, 26, 'line').pose(f(UP + 12), { x: 60 }, 1, 'cut');
  const raise = (t: number) => ramp(f(CREAK + 2), f(LOOKIN - 4), t) * (1 - ramp(f(GONE - 6), f(GONE + 8), t));
  guard.pin('L', f(CREAK - 6), f(UP + 11), (t) => stage.inSet(guard.part('chest', t, [0.3, -0.3 + 0.42 * raise(t), 0.2 + 0.16 * raise(t)])), { in: 0, out: 0 });
  const flame = carryLantern(stage, guard, 'L', f(CREAK - 6), f(UP + 11)).flame, lit = (t: number) => ramp(f(CREAK - 6), f(CREAK + 4), t);
  stage.footsteps(guard, 'bot tanah', f(CREAK - 4), f(UP + 10), 0.7);
  lamps.beam(f(CREAK - 6), f(UP + 11), { at: flame, aim: (t) => flame(t).add(v(3, -0.55, 0.1 + 0.4 * (1 - raise(t)))), color: 0xffb25a, power: (t) => 15 * lit(t), angle: 58, soft: 0.5, reach: 11, near: 0.12, decay: 0.7 });
  lamps.glow(f(CREAK - 6), f(UP + 11), { at: flame, color: 0xffb25a, power: (t) => 1.5 * lit(t), reach: 2.6 });

  /* ── Kakinya meluncur, koinnya ikut terseret, dan jatuh ── */
  sergeant.pose(f(SLIP), { RF: legs([0.3, 0.735, 0.84]).RF! }, 5, 'soft').pose(f(SLIP + 4), { RF: legs([0.31, 0.735, 0.38]).RF! }, 7, 'line').pose(f(SLIP + 11), { RF: legs([0.2, 0.1, 0.32]).RF!, rft: 0 }, 6, 'soft'); cue(f(SLIP + 1), 'bot geser', 1); cue(f(SLIP + 17), 'bot jatuh', 1);
  coin.give(f(PAY + 4), f(SLIP + 7), () => ({ p: stage.world(PAID), q: lying(-20), s: BIG }));
  coin.give(f(SLIP + 7), f(FALL), (t) => { const u = (t - f(SLIP + 7)) / (FALL - SLIP - 7); return { p: stage.world(PAID.clone().lerp(EDGE, u)), q: lying(-20 + 60 * u), s: BIG }; });
  const hit = drop(f(FALL), stage.world(EDGE), stage.world(FLOOR), 0.75, lying(40));
  // Berputar di lantai di tepinya, makin rebah makin cepat, lalu diam.
  coin.give(hit, f(PICK + 9), (t) => { const u = Math.min(1, (t - hit) / 17), tilt = (1 - u) ** 1.4 * 0.95, w = (t - hit) * 0.8 + 19 * u * u, axis = v(Math.cos(w), 0, Math.sin(w)); return { p: stage.world(FLOOR.clone().add(v(0.03 * Math.sin(w) * (1 - u), 0.024 * Math.sin(tilt), 0.03 * Math.cos(w) * (1 - u)))), q: new T.Quaternion().setFromAxisAngle(axis, tilt).multiply(lying(40 + 90 * u)), s: BIG }; });
  cue(hit, 'koin jatuh', 1);

  /* ── "Hm?" ── */
  say(f(HM), 's_hm', { nod: 0.2 });
  sergeant.look(f(HM - 3), 'silau.1', 4).pose(f(HM - 3), { bend: 4, hp: 2, hr: 0, hatT: -9 }, 9, 'soft').gaze(f(HM + 2), () => FLOOR.clone(), 0.6, 6).look(f(HM + 6), 'bingung.2', 6);
  sergeant.pose(f(HM + 1), { LF: legs([0.06, 0.76, 0.36]).RF! }, 5, 'soft').pose(f(HM + 5), { LF: legs([0.06, 0.062, 0.36]).RF!, RF: legs([0.08, 0.062, 0.34]).RF!, lft: 0, rft: 0 }, 9, 'soft').pose(f(PICK), { bend: 72, side: -15, hp: 2, hr: 6, re: 0 }, 10, 'soft').pin('R', f(PICK), f(PICK + 12), () => FLOOR.clone().add(v(0, 0.02, 0)), { in: 8, out: 8, by: 'pinch' }).hand(f(PICK - 2), 'R', 'cubit', 6, { roll: 30, flex: -7 });
  pinchCoin(sergeant, f(PICK + 9), f(LEN) + 1, () => 0); cue(f(PICK + 9), 'koin digesek', 0.6);
  sergeant.pose(f(PICK + 10), { bend: 10, side: 0, hp: 0, hr: 0, re: -20 }, 11, 'soft').pin('R', f(PICK + 10), f(SEEN + 6), [-1.0, 1.12, 0.14], { in: 11, out: 10, by: 'pinch' }).hand(f(PICK + 12), 'R', 'tunjukkan', 8, { roll: -66, flex: 38, dev: 16 }).gaze(f(PICK + 12), () => v(-1.0, 1.15, 0.14), 0.7, 6).look(f(PICK + 14), 'bingung.1', 6);
  // Matanya naik ke dinding. Satu paku kosong, dan yang di sebelahnya masih berayun.
  sergeant.gaze(f(SEEN), () => bottleAt(HERO), 0.95, 7).pose(f(SEEN), { twist: -24 }, 9, 'soft').look(f(SEEN + 3), 'selidik.1', 6);
  for (const [i, a] of [[HERO + 1, 0.2], [HERO - 1, 0.17], [HERO + 2, 0.08], [HERO - 2, 0.07]] as const) nudge(i, f(OUT + 30), a, 150);
  sergeant.look(f(SEEN + 16), 'sadar.2', 4).pose(f(SEEN + 16), { bend: 3, hp: 3 }, 5, 'snap');
  say(f(SEEN + 19), 's_maling', { nod: 0.4 });

  /* ── "Maling!" ── */
  sergeant.look(f(SHOUT - 3), 'marah.3', 4).gaze(f(SHOUT - 2), () => v(2.6, 1.5, 1.0), 0.9, 5).pose(f(SHOUT - 4), { ...flat, x: -1.24, z: 0.53, y: F, yaw: 36, hip: 0.95, bend: 14, L: [0.5, -0.3, 0.5], R: [0.4, -0.2, 0.6], re: 0 }, 11, 'soft').hand(f(SHOUT - 2), 'R', 'kepal', 5, { roll: 0, flex: 0, dev: 0 });
  say(f(SHOUT), 's_teriak', { nod: 0.8 }); say(f(RING + 12), 's_teriak', { nod: 0.8 });
  chair.x.to(f(SHOUT - 1), CHAIR - 0.24, 9, 'soft'); chair.fall.to(f(SHOUT), 84, 9, 'line'); cue(f(SHOUT + 8), 'kursi jatuh', 1);
  // Memutari ujung meja, lalu lurus ke pintu dan lonceng. Langkah pertamanya pendek, di pintu ia sudah berlari penuh.
  const track = new T.CatmullRomCurve3([[-1.24, 0.53], [-1.22, 0.98], [-0.82, 1.36], [0.3, 1.3], [2.1, 1.02], [3.7, 1.04], [4.98, 1.22]].map(([x, z]) => v(x, 0, z)), false, 'centripetal');
  const along = (t: number) => { const u = Math.min(1, Math.max(0, (t - f(RUN)) / (RING - RUN))), a = 0.38, b = 0.24, full = 1 - (a + b) / 2; return (u < a ? (u * u) / (2 * a) : u > 1 - b ? full - (1 - u) ** 2 / (2 * b) : u - a / 2) / full; };
  const run = sprint(sergeant, f(RUN), f(RING), (t) => { const p = track.getPointAt(along(t)); return [p.x, p.z]; }, { arms: 'L', first: 'R', y: (t) => F * (1 - ramp(f(RUN + 38), f(RUN + 43), t)) });
  for (const t of run.steps) cue(t, 'lari papan', 0.8);
  door.to(f(RUN + 32), 2.3, 6, 'line'); cue(f(RUN + 33), 'pintu didobrak', 1);
  sergeant.gaze(f(RUN + 30), () => v(...STORE.bell), 0.7, 6).pose(f(RING), { ...flat, x: 4.98, z: 1.22, y: 0, yaw: 196, hip: 0.95, stance: 0.12, bend: 4, R: [0.22, -0.9, 0.14] }, 6, 'soft').gaze(f(RING + 7), () => v(1.6, 1.5, 0.4), 0.8, 5).look(f(RING + 7), 'marah.3', 4);
  // Tangan kirinya menyentak tali pemukul lonceng, ke sana kemari.
  const pull = new Channel(0), rope = (t: number) => v(STORE.bell[0] + 0.05, 1.93 - 0.05 * Math.abs(pull.at(t)), STORE.bell[2] + 0.04 + 0.15 * pull.at(t));
  sergeant.pin('L', f(RING - 1), f(LEN) - 0.6, rope, { in: 9, out: 0, by: 'palm' }).hand(f(RING - 3), 'L', 'kepal', 9);
  Object.assign(ringer, { from: f(RING + 7), to: f(LEN), at: (t: number) => stage.inSet(sergeant.part('L', t)) });
  for (let i = 0; i < 5; i++) { const t = f(RING + 8 + i * 5), sd = i % 2 ? -1 : 1; pull.to(t, sd, 5, 'soft'); bell.to(t + 3, -0.34 * sd, 5, 'soft'); cue(t + 4, 'lonceng', 1); }
});
const S = show.find('gudang').f, us = head(jack), him = head(sergeant), hero = bottleAt(HERO), mix = (a: (t: number) => T.Vector3, b: (t: number) => T.Vector3, u: number, lift = 0) => (t: number) => a(t).lerp(b(t), u).add(v(0, lift, 0));
/** Botol itu di dada Jack, dari sini sampai film selesai. */
export const vial = new Pendant(stage, jack, () => medicineBottle(), { from: S(WEAR + 6), to: 1e6 });
vial.grab(S(PAY + 15), S(OUT + 42), 'R', { ease: 7 });
const eye = path([[S(0), [-1.02, 1.45, 1.36]], [S(8), [-0.98, 1.46, 1.2]], [S(22), [-0.72, 1.57, 0.0]], [S(DOOR), [-1.85, 1.6, -1.72]], [S(PEEK + 10), [-1.78, 1.58, -1.58]], [S(IN + 10), [-1.2, 1.54, -1.15]], [S(WALK + 10), [-0.35, 1.42, -0.55]], [S(DUCK - 2), [-0.24, 1.36, -0.6]], [S(DUCK + 9), [1.3, 1.24, -1.45]], [S(DUCK + 21), [1.36, 0.66, -0.36]], [S(GONE), [1.24, 0.64, -0.3]], [S(UP), [0.3, 1.5, -1.2]], [S(UP + 14), [-1.95, 1.72, -0.86]], [S(UP + 24), [-2.24, 1.9, 0.12]], [S(PEG + 3), [-2.12, 1.5, 1.2]], [S(LIFT + 8), [-2.0, 1.5, 1.32]], [S(WEAR), [-1.94, 1.52, 1.34]], [S(BACK + 4), [-1.98, 1.46, 1.36]], [S(PAY - 10), [-2.12, 1.44, 1.42]], [S(OUT + 2), [-2.06, 1.4, 1.46]], [S(OUT + 26), [-2.0, 1.34, 1.36]], [S(SLIP - 1), [-1.74, 1.14, 1.06]], [S(FALL + 13), [-1.7, 1.02, 1.14]], [S(HM + 9), [-0.52, 1.24, 0.92]], [S(PICK + 2), [-0.42, 1.14, 1.32]], [S(PICK + 11), [-0.42, 1.12, 1.3]], [S(SEEN - 5), [-0.42, 1.16, 0.82]], [S(SEEN + 16), [-0.32, 1.36, 0.8]], [S(SHOUT), [0.12, 1.42, 0.3]], [S(RUN + 14), [0.3, 1.46, 0.06]], [S(RUN + 32), [0.6, 1.48, 0.5]], [S(LEN), [1.3, 1.5, 0.98]]]);
const at = path([[S(0), () => hero.clone().add(v(-0.09, 0.01, 0))], [S(8), () => hero.clone().add(v(-0.09, 0.02, 0))], [S(22), () => v(-0.86, 1.2, 1.5)], [S(DOOR), () => v(-0.2, 1.08, 0.9)], [S(PEEK + 10), () => v(0.15, 1.1, 0.95)], [S(IN + 10), us], [S(WALK + 10), us], [S(DUCK - 2), us], [S(DUCK + 9), (t) => us(t).add(v(-0.16, -0.16, -0.1))], [S(DUCK + 20), () => v(-0.4, 0.98, 0.02)], [S(GONE), () => v(-0.4, 0.96, 0.02)], [S(UP + 2), mix(us, him, 0.3)], [S(UP + 16), us], [S(PEG + 2), mix(us, () => hero, 0.3)], [S(LIFT + 8), mix(us, () => hero, 0.36)], [S(WEAR), mix(us, () => hero, 0.2)], [S(BACK + 4), us], [S(PAY - 10), mix(us, () => PAID, 0.4)], [S(PAY + 4), mix(us, () => PAID, 0.42)], [S(OUT + 2), mix(us, () => PAID, 0.36)], [S(OUT + 24), () => v(-0.3, 1.02, 0.72)], [S(SLIP - 1), () => v(-0.87, 0.88, 0.3)], [S(FALL), () => v(-0.96, 0.82, 0.37)], [S(FALL + 8), () => v(-1.06, 0.3, 0.38)], [S(FALL + 13), () => v(-1.06, 0.28, 0.38)], [S(HM + 9), him], [S(PICK + 2), mix(him, () => FLOOR, 0.26)], [S(PICK + 9), mix(him, () => FLOOR, 0.26)], [S(PICK + 19), him], [S(SEEN - 2), him], [S(SEEN + 5), () => hero.clone().add(v(0, 0.1, 0))], [S(SEEN + 15), () => hero.clone().add(v(0, 0.1, 0))], [S(SEEN + 22), him], [S(RUN + 38), him], [S(LEN), () => v(4.9, 1.66, 1.12)]]);

/* ── Cahaya: bulan lewat jeruji ke deretan botol, lampu meja yang dikecilkan, dan malam dari pintu ── */
const { from, to } = inShot('gudang'), fire = flicker(0.85, 3);
lamps.beam(from, to, { at: [-6.4, 2.55, -5.5], aim: [-1.0, 1.42, 2.1], color: 0x9fc0f0, power: 26, angle: 13, soft: 0.2, reach: 24, near: 2.5 });
lamps.glow(from, to, { at: [-0.42, 1.16, -0.36], color: 0xffb868, power: (t) => fire(t) * (1 - 0.55 * ramp(S(DUCK + 4), S(DUCK + 14), t) * (1 - ramp(S(GONE), S(UP), t))), reach: 3.4 });
lamps.glow(from, to, { at: [2.5, 1.6, 1.05], color: 0x86a8e0, power: (t) => 0.25 + 1.1 * Math.min(1, door.at(t)), reach: 4.2 });
lamps.fill(from, to, { color: 0xdbe2f4, power: 0.95 });
