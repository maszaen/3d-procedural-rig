/** Semalam · 5. Gudang, tengah malam. Satu papan berderit, satu botol, dan satu koin yang ditinggalkan di meja. */
import { medicineBottle } from 'rigmo/assets/fieldProps';
import { single } from 'rigmo/sim/acting/framing';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head, snore } from 'rigmo/sim/acting/moves';
import { legsUp } from 'rigmo/sim/acting/postures';
import { travel } from 'rigmo/sim/acting/travel';
import { flicker } from 'rigmo/studio/acting/lamps';
import { Pendant } from 'rigmo/studio/acting/ropes';
import { bottleAt, chair, dangling, door, HERO, hung, inShot, lampAt, nudge, pegWorld, wick } from './gudang';
import { BIG, coin, palmCoin, pinchCoin } from './koin';
import { bunga, captain, cue, DESK, F, guard, jack, lamps, leave, lying, ramp, recruit, say, sergeant, show, SOLDIERS, stage, v, wife } from './panggung';

/** Sudut kamera, berurutan. */
const BOARD = 158, SILENT = 252, FREEZE = 372, BOTTLE = 452, NECK = 640, OWE = 752, PAY = 878, GO = 992, WIND = 1078, WAKE = 1152, EMPTY = 1284, CRY = 1330, LEN = 1404;
const CREAK = BOARD + 58, LIFT = BOTTLE + 62, LAID = v(-0.4, DESK + 0.004, 0.05), CHAIR = -1.55, SEAT = { x: CHAIR + 0.08, z: -0.05 };
/** Bersilang di atas meja. Dari pinggul: ke samping, dari lantai, ke depan. */
const legs = (R: [number, number, number]) => legsUp(sergeant, { seat: 0.475, L: [-0.02, 0.735, 0.88], R, toes: 60 });
const hero = stage.inSet(pegWorld(HERO));

const jam = (n: number) => show.find('curi').f(n);
show.shot('curi', LEN, {
  setups: [
    { f: 0, name: 'asleep', fstop: 5.6, shake: 0, cam: [{ f: 0, eye: [-2.28, 1.5, 0.42], at: [1.1, 1.0, 0.42], mm: 25, via: 'line' }, { f: BOARD, eye: [-2.22, 1.49, 0.42] }] },
    { f: BOARD, name: 'board', fstop: 2.8, shake: 0.002, cam: [{ f: BOARD, eye: [0.92, 0.44, 0.7], at: [1.98, 0.3, 1.3], mm: 40 }] },
    { f: SILENT, name: 'silence', fstop: 2.5, shake: 0.003, cam: [{ f: SILENT, eye: [-0.52, 1.24, -0.86], at: [-1.5, 1.2, -0.08], mm: 46, via: 'line' }, { f: FREEZE, eye: [-0.58, 1.24, -0.82] }] },
    { f: FREEZE, name: 'frozen', fstop: 2.2, shake: 0.004, cam: [{ ...single(jack, jam, FREEZE + 4, { f: FREEZE, size: 'close', from: -24, mm: 50, x: -0.12 }), via: 'line' }, single(jack, jam, FREEZE + 4, { f: BOTTLE, size: 'close', from: -24, mm: 50, x: -0.12, tight: 1.06 })] },
    { f: BOTTLE, name: 'bottle', fstop: 2.8, shake: 0.003, cam: [{ f: BOTTLE, eye: [0.7, 1.62, 1.84], at: [1.74, 1.62, 1.9], mm: 29, via: 'line' }, { f: NECK, eye: [0.76, 1.61, 1.84] }] },
    { f: NECK, name: 'neck', fstop: 2.5, shake: 0.004, cam: [{ ...single(jack, jam, NECK + 60, { f: NECK, size: 'chest', from: 12, mm: 38, x: 0.08, tight: 0.94 }), via: 'line' }, single(jack, jam, NECK + 60, { f: OWE, size: 'chest', from: 12, mm: 38, x: 0.08, tight: 1.04 })] },
    { f: OWE, name: 'debt', fstop: 4, shake: 0.003, cam: [{ f: OWE, eye: [2.45, 1.54, 2.14], at: [0.62, 1.28, 0.72], mm: 25 }] },
    { f: PAY, name: 'the same desk', fstop: 3.2, shake: 0, cam: [{ f: PAY, eye: [-0.17, 1.0, -0.5], at: [-0.47, DESK + 0.03, 0.05], mm: 52, via: 'line' }, { f: GO, eye: [-0.19, 0.99, -0.47] }] },
    { f: GO, name: 'door', fstop: 5.6, shake: 0.002, cam: [{ f: GO, eye: [-0.35, 1.42, -0.9], at: [2.3, 1.12, 1.05], mm: 31 }] },
    { f: WIND, name: 'wind', fstop: 2.5, shake: 0.004, cam: [{ f: WIND, eye: [0.28, 1.64, 1.62], at: [2.1, 1.47, 1.98], mm: 42, focus: () => bottleAt(HERO - 3) }, { f: WIND + 34, focus: () => bottleAt(HERO - 3), via: 'soft' }, { f: WIND + 48, focus: [2.6, 1.4, 1.2] }] },
    { f: WAKE, name: 'wakes', fstop: 3.2, shake: 0.003, cam: [{ f: WAKE, eye: [-0.06, 1.24, -0.92], at: [-1.32, 1.12, -0.02], mm: 35 }] },
    { f: EMPTY, name: 'empty peg', fstop: 2.8, shake: 0.003, cam: [{ f: EMPTY, eye: [-0.3, 1.56, 0.9], at: [hero.x - 0.04, 1.6, 2.17], mm: 66 }] },
    { f: CRY, name: 'thief', fstop: 2.8, shake: 0.006, cam: [{ f: CRY, eye: [0.2, 1.46, -0.52], at: [-1.24, 1.46, 0.06], mm: 40 }] },
  ],
}, (f) => {
  leave(f(-0.5), captain, wife, bunga, recruit, guard, ...SOLDIERS);
  door.to(f(-1), 0.62, 0.01, 'cut'); wick.to(f(-1), 0.32, 0.01, 'cut'); lampAt.x.to(f(-1), -0.8, 0.01, 'cut'); lampAt.z.to(f(-1), 0.61, 0.01, 'cut'); chair.x.to(f(-1), CHAIR, 0.01, 'cut');
  for (let i = 0; i < HERO; i++) hung(i, f(-1), f(LEN) + 0.5);
  hung(HERO, f(-1), f(LIFT)); hung(HERO + 1, f(-1), f(LEN) + 0.5);

  /* ───────── Sersan: bot di atas meja, dengkur yang jadi jam malam ini ───────── */
  sergeant.pose(f(-0.5), { ...flat, ...SEAT, y: F, yaw: 90, ...legs([-0.13, 0.84, 0.86]), bend: -13, hp: -26, hr: 8, hatT: 16, le: 0, re: 0 }, 1, 'cut').look(f(-0.5), 'tidur.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1);
  const belly = (s: number) => (t: number) => sergeant.part('pelvis', t, [0.045 * s, 0.2, 0.155]), zzz = (t: number) => cue(t, 'dengkur', 0.9);
  sergeant.pin('L', f(-0.5), f(WAKE + 32), belly(1), { space: 'world', in: 0, out: 10, by: 'palm' }).pin('R', f(-0.5), f(WAKE + 30), belly(-1), { space: 'world', in: 0, out: 10, by: 'palm' }).hand(f(-0.5), 'A', 'santai', 1, { roll: 66 }, 'cut');
  snore(sergeant, f(6), f(CREAK - 6), zzz);
  // Papan berderit: dengkurnya berhenti di tengah. Empat detik tidak ada bunyi apa-apa. Lalu ia mengecap, memutar kepala, dan mendengkur lagi.
  sergeant.look(f(CREAK + 3), 'sakit.5', 5, { eyeOpen: 0.04, grit: 0 }).pose(f(CREAK + 4), { hp: -18, hr: 2 }, 10, 'soft'); cue(f(CREAK + 3), 'dengus', 0.9);
  sergeant.look(f(SILENT + 46), 'kunyah.1', 6, { eyeOpen: 0.04 }).look(f(SILENT + 54), 'kunyah.2', 5, { eyeOpen: 0.04 }).look(f(SILENT + 61), 'kunyah.1', 5, { eyeOpen: 0.04 }).pose(f(SILENT + 60), { hp: -14, hr: -13, bend: -9 }, 20, 'soft').look(f(SILENT + 74), 'tidur.1', 10);
  snore(sergeant, f(SILENT + 92), f(LIFT - 4), zzz);
  sergeant.look(f(LIFT + 5), 'sakit.5', 5, { eyeOpen: 0.04, grit: 0 }).look(f(LIFT + 26), 'tidur.1', 10).pose(f(LIFT + 10), { hp: -20, hr: 9 }, 18, 'soft');
  snore(sergeant, f(LIFT + 44), f(WIND + 8), zzz);

  /* ───────── Jack: masuk, dan satu papan ───────── */
  jack.pose(f(-0.5), { ...flat, x: 2.98, z: 1.14, y: F, yaw: -96, hip: 0.88, bend: 12, L: [0.3, -0.6, 0.4], R: [0.3, -0.64, 0.34] }, 1, 'cut').look(f(-0.5), 'takut.3', 1, { sweat: 0.5 }, 'cut').gaze(f(-0.5), head(sergeant), 0.8, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  const enter = travel(jack, f(4), [[2.46, 1.1]], { stance: 'sneak', speed: 0.55, swing: 0.4 }), inside = travel(jack, f(92), [[2.2, 1.12]], { stance: 'sneak', speed: 0.42, swing: 0.4, face: -86, until: f(BOARD) });
  stage.footsteps(jack, 'langkah endap', f(92), inside.to, 0.3);
  const leaf = (t: number, up: number) => { const a = door.at(t); return v(2.8 + Math.sin(a) * 0.93, up, 0.465 + Math.cos(a) * 0.93); };
  // Pintunya dirapatkan pelan-pelan dari dalam, tanpa berbunyi.
  jack.pin('L', f(-0.5), f(84), (t) => leaf(t, 1.02).add(v(-0.05, 0, 0.0)), { in: 0, out: 14, by: 'palm' }).hand(f(-0.4), 'L', 'cengkeram', 0.1); door.to(f(3), 0.24, 32, 'soft'); door.to(f(42), 0.07, 36, 'soft'); cue(f(44), 'pintu pelan', 0.5);
  stage.footsteps(jack, 'langkah endap', f(4), enter.to, 0.3); jack.pose(f(14), { twist: 24 }, 18, 'soft').pose(f(80), { twist: 0 }, 16, 'soft');
  jack.gaze(f(110), () => bottleAt(HERO), 0.6, 14).gaze(f(136), head(sergeant), 0.8, 12);
  // Satu langkah, dua langkah, dan papannya berderit.
  const step = travel(jack, f(BOARD + 22), [[1.86, 1.3]], { stance: 'sneak', speed: 0.42, swing: 0.4, face: -70, until: f(CREAK + 6) });
  stage.footsteps(jack, 'langkah endap', step.from, step.to, 0.35);
  cue(f(CREAK), 'papan derit', 1);
  jack.pose(f(CREAK + 6), { ...flat, hip: 0.89, bend: 13, yaw: -72, stance: 0.09, stag: 0.13, L: [0.46, -0.52, 0.32], R: [0.44, -0.56, 0.3] }, 5, 'soft').hand(f(CREAK + 2), 'A', 'buka', 5, { spread: 5 }).look(f(CREAK + 1), 'sadar.3', 4, { sweat: 0.6 }).gaze(f(CREAK + 4), head(sergeant), 0.9, 6).look(f(CREAK + 20), 'takut.2', 8, { sweat: 0.8 });
  // Tidak bernapas. Baru sesudah dengkurnya kembali, pelan-pelan.
  jack.look(f(FREEZE - 4), 'takut.1', 10, { sweat: 0.9 }).look(f(FREEZE + 22), 'lega.1', 16, { eyeOpen: 0.85, lidL: 0.8, lidR: 0.8, sweat: 0.7 }).pose(f(FREEZE + 20), { bend: 16, hip: 0.9, hp: -5 }, 20, 'soft').gaze(f(FREEZE + 52), () => bottleAt(HERO), 0.85, 14).look(f(FREEZE + 56), 'sadar.3', 10, { sweat: 0.5 }).pose(f(FREEZE + 50), { bend: 9, hp: 2 }, 18, 'soft');

  /* ───────── Botol itu ───────── */
  jack.pose(f(BOTTLE - 0.5), { ...flat, x: 1.72, z: 1.67, y: F, yaw: -28, hip: 0.955, bend: 4, stance: 0.09, L: [0.2, -0.7, 0.3], R: [0.2, -0.75, 0.2] }, 1, 'cut').hand(f(BOTTLE - 0.5), 'A', 'santai', 1, {}, 'cut').look(f(BOTTLE - 0.5), 'polos.1', 1, { sweat: 0.5 }, 'cut').gaze(f(BOTTLE - 0.5), () => bottleAt(HERO), 0.7, 0.1);
  const high = (t: number) => ramp(f(LIFT), f(LIFT + 22), t), near = (t: number) => ramp(f(LIFT + 60), f(LIFT + 92), t);
  /** Puncak talinya di tangan kirinya: naik lepas dari paku, mundur, lalu ke depan matanya. */
  const cord = (t: number) => hero.clone().add(v(-0.01 * high(t), 0.045 * Math.sin(Math.PI * 0.5 * Math.min(1, high(t) * 1.6)), -0.1 * high(t))).lerp(v(1.43, 1.75, 1.93), near(t));
  jack.pose(f(LIFT + 54), { yaw: -70 }, 30, 'soft').pin('L', f(LIFT - 34), f(NECK + 40), cord, { in: 26, out: 10, by: 'pinch' }).hand(f(LIFT - 34), 'L', 'cubit', 18, { roll: 40, flex: 24 });
  dangling(f(LIFT), f(NECK + 26), (t) => jack.part('Ltip', t), { sway: (t) => 0.09 * Math.sin((t - f(LIFT)) * 0.21) * Math.exp(-(t - f(LIFT)) / 50) });
  cue(f(LIFT + 1), 'botol diangkat', 0.8); cue(f(LIFT + 10), 'botol bersentuhan', 1);
  for (const [i, d, a] of [[HERO - 1, 10, 0.3], [HERO - 2, 14, 0.14], [HERO - 3, 19, 0.08], [HERO - 4, 25, 0.04]] as const) nudge(i, f(LIFT + d), a, 70);
  // Yang di sebelahnya berdenting. Telunjuknya menahannya sampai diam.
  jack.look(f(LIFT + 12), 'sadar.3', 4, { mouthOpen: 0.1, sweat: 0.7 }).gaze(f(LIFT + 11), () => bottleAt(HERO - 1), 0.6, 5).pin('R', f(LIFT + 14), f(LIFT + 62), (t) => bottleAt(HERO - 1, t).add(v(0.0, 0.02, -0.035)), { in: 9, out: 14, by: 'index' }).hand(f(LIFT + 12), 'R', 'tunjuk', 8, { roll: 20, flex: 20 }).gaze(f(LIFT + 28), head(sergeant), 0.9, 9).look(f(LIFT + 30), 'takut.2', 7, { sweat: 0.8 }).gaze(f(LIFT + 58), () => bottleAt(HERO - 1), 0.6, 9);
  jack.gaze(f(LIFT + 72), (t) => cord(t).add(v(0, -0.25, 0)), 0.8, 14).look(f(LIFT + 76), 'polos.1', 14, { tear: 0.3, browTiltL: 0.7, browTiltR: 0.7, spark: 0.7 }).hand(f(LIFT + 64), 'R', 'santai', 12);
  // Dikalungkan, dan ditekan ke dadanya.
  const over = (s: number) => (t: number) => stage.inSet(jack.part('crown', t, [0.14 * s, -0.02, 0.05]));
  jack.pose(f(NECK - 0.5), { yaw: -84, x: 1.62, z: 1.62, bend: 2, hip: 0.96 }, 1, 'cut').pose(f(NECK + 26), { bend: 11, hp: -12 }, 14, 'soft').pin('R', f(NECK + 18), f(NECK + 48), over(-1), { in: 14, out: 12, by: 'pinch' }).pin('L', f(NECK + 24), f(NECK + 48), over(1), { in: 12, out: 12, by: 'pinch' }).hand(f(NECK + 18), 'R', 'cubit', 10).hand(f(NECK + 46), 'A', 'santai', 10).pose(f(NECK + 46), { bend: 4, hp: -8 }, 16, 'soft'); cue(f(NECK + 34), 'kain', 0.5);
  const breast = (t: number) => stage.inSet(jack.part('chest', t, [-0.02, -0.185, 0.178]));
  jack.pin('R', f(NECK + 58), f(OWE - 0.6), breast, { in: 14, out: 0, by: 'palm' }).hand(f(NECK + 56), 'R', 'cengkeram', 12, { roll: -40, flex: 29 }).pose(f(NECK + 58), { re: 38 }, 12, 'soft').gaze(f(NECK + 52), (t) => jack.headAt(t).add(v(-0.22, -0.42, 0)), 0.6, 12).look(f(NECK + 62), 'sedih.2', 16, { tear: 0.45 }).look(f(NECK + 92), 'sedih.1', 12);

  /* ───────── Utang ───────── */
  // Pintunya tinggal dua langkah. Tangannya di saku menyentuh koin itu.
  jack.pose(f(OWE - 0.5), { ...flat, x: 1.78, z: 1.36, y: F, yaw: 98, hip: 0.95, bend: 7, L: [0.2, -0.7, 0.3], R: [0.2, -0.85, 0.12] }, 1, 'cut').hand(f(OWE - 0.5), 'A', 'santai', 1, {}, 'cut').look(f(OWE - 0.5), 'takut.3', 1, { sweat: 0.4 }, 'cut').gaze(f(OWE - 0.5), () => v(3, 1.2, 1.1), 0.7, 0.1);
  jack.pin('R', f(OWE + 6), f(OWE + 30), (t) => stage.inSet(jack.part('pelvis', t, [-0.17, 0, 0.05])), { in: 12, out: 10, by: 'pinch' }).hand(f(OWE + 4), 'R', 'cubit', 10, { roll: -64, flex: -40, dev: -13 }); cue(f(OWE + 18), 'saku', 0.6);
  const PALM = (t: number) => stage.inSet(jack.part('chest', t, [-0.08, -0.2, 0.32]));
  jack.pin('R', f(OWE + 30), f(OWE + 78), PALM, { in: 14, out: 14, by: 'palm' }).hand(f(OWE + 30), 'R', 'buka', 14, { roll: -86, flex: 20, spread: 2, i1: 12, m1: 13, r1: 14, p1: 16 }).pose(f(OWE + 28), { re: -18 }, 12, 'soft'); palmCoin(jack, 'R', f(OWE + 38), f(OWE + 72));
  jack.gaze(f(OWE + 34), (t) => jack.headAt(t).add(v(0.3, -0.42, 0)), 0.7, 12).look(f(OWE + 40), 'sedih.1', 12).gaze(f(OWE + 62), () => v(3, 1.2, 1.1), 0.7, 11).look(f(OWE + 64), 'takut.3', 9, { sweat: 0.4 }).hand(f(OWE + 66), 'R', 'kepal', 9, { roll: -30, flex: 6 });
  // Ia bisa saja pergi. Ia berbalik.
  jack.look(f(OWE + 80), 'kesal.1', 10, { mouthOpen: 0 });
  const back = travel(jack, f(OWE + 84), [[1.1, 0.95], [0.14, 0.34]], { stance: 'sneak', speed: 0.95, swivel: 190, swing: [0.5, 0.2], until: f(PAY) - 1 });
  jack.gaze(f(OWE + 88), head(sergeant), 0.8, 12); stage.footsteps(jack, 'langkah endap', back.from, back.to, 0.35);
  // Tempat yang sama, gerakan yang sama.
  jack.pose(f(PAY - 0.5), { ...flat, x: 0.06, z: 0.25, y: F, yaw: -100, hip: 0.945, bend: 14, stance: 0.085 }, 1, 'cut').look(f(PAY - 0.5), 'tenang', 1, {}, 'cut').gaze(f(PAY - 0.5), () => LAID, 0.6, 0.1).hand(f(PAY - 0.5), 'R', 'cubit', 1, { roll: 58, flex: 34 }, 'cut');
  const put = (t: number) => v(-0.12, 1.12, 0.12).lerp(LAID.clone().add(v(0.012, 0.02, 0.004)), ramp(f(PAY + 14), f(PAY + 52), t)).add(v(0, 0.03 * Math.sin(Math.PI * ramp(f(PAY + 14), f(PAY + 52), t)), 0));
  jack.pose(f(PAY + 8), { bend: 28 }, 34, 'soft').pin('R', f(PAY - 0.5), f(PAY + 88), (t) => put(t).add(v(0.16 * ramp(f(PAY + 74), f(PAY + 100), t), 0.05 * ramp(f(PAY + 70), f(PAY + 90), t), 0)), { in: 0, out: 14, by: 'pinch' });
  pinchCoin(jack, f(PAY - 0.5), f(PAY + 54));
  coin.give(f(PAY + 54), f(PAY + 60), (t) => { const u = ramp(f(PAY + 54), f(PAY + 60), t), a = jack.pinched('R', t, 0.019); return { p: a.p.lerp(stage.world(LAID), u * u), q: a.q.slerp(lying(-14), u), s: BIG }; });
  coin.give(f(PAY + 60), f(WAKE + 92), () => ({ p: stage.world(LAID), q: lying(-14), s: BIG })); cue(f(PAY + 58), 'koin ditaruh', 0.55);
  sergeant.pose(f(PAY + 66), { RF: legs([-0.09, 0.835, 0.9]).RF! }, 9, 'soft'); cue(f(PAY + 66), 'bot geser', 0.7);

  /* ───────── Pintu yang tidak mau rapat ───────── */
  jack.pose(f(GO - 0.5), { ...flat, x: 1.5, z: 1.04, y: F, yaw: 90, hip: 0.9, bend: 10 }, 1, 'cut').look(f(GO - 0.5), 'takut.3', 1, { sweat: 0.4 }, 'cut').gaze(f(GO - 0.5), () => v(6.5, 1.3, 3.6), 0.6, 0.1).hand(f(GO - 0.5), 'A', 'santai', 1, {}, 'cut');
  const away = travel(jack, f(GO - 0.5), [[1.5, 1.04], [2.4, 0.92], [3.05, 0.94], [3.6, 1.7], [3.9, 3.2]], { stance: 'sneak', speed: 1.15, swing: [0.5, 0], rolling: true, until: f(GO + 80), floor: (x) => F * ramp(3.2, 2.7, x) });
  jack.pin('R', f(GO - 0.5), f(GO + 83), breast, { in: 0, out: 0, by: 'palm' }).hand(f(GO - 0.5), 'R', 'cengkeram', 1, { roll: -40, flex: 29 }, 'cut').pose(f(GO - 0.4), { re: 38 }, 0.1); stage.footsteps(jack, 'langkah endap', f(GO), away.to, 0.35);
  door.to(f(GO + 4), 0.95, 18, 'soft'); door.to(f(GO + 44), 0.02, 20, 'soft'); door.to(f(GO + 68), 0.16, 18, 'soft'); cue(f(GO + 6), 'pintu pelan', 0.5); cue(f(GO + 62), 'gerendel', 0.35);
  leave(f(GO + 82), jack);
  breathe(jack, f(-12), f(GO + 78), { rate: 28, deep: 0.6 });

  /* ───────── Angin ───────── */
  cue(f(WIND - 6), 'angin masuk', 0.9); door.to(f(WIND + 4), 0.42, 24, 'soft'); door.to(f(WIND + 34), 2.2, 12, 'line'); cue(f(WIND + 45), 'pintu terbanting', 1);
  for (let i = 4; i < HERO; i++) { const late = (HERO - i) * 1.6; nudge(i, f(WIND + 2 + late), 0.12 + 0.05 * Math.sin(i * 2.3), 60); nudge(i, f(WIND + 32 + late), 0.34 + 0.09 * Math.sin(i * 1.9), 120); }
  cue(f(WIND + 10), 'botol bersentuhan', 0.7); cue(f(WIND + 36), 'botol ramai', 1);

  /* ───────── "Hm?" ───────── */
  const at0 = (n: number) => f(WAKE + n);
  sergeant.look(at0(6), 'silau.1', 5).pose(at0(6), { bend: -4, hp: -6, hr: 0, hatT: 2 }, 12, 'soft'); cue(at0(4), 'dengus', 1); say(at0(20), 's_hm', { nod: 0.2 });
  sergeant.gaze(at0(18), () => v(2.6, 1.3, 1.1), 0.7, 9).look(at0(22), 'bingung.2', 8).pose(at0(26), { LF: legs([0.06, 0.865, 0.3]).RF! }, 9, 'soft').pose(at0(30), { RF: legs([0.08, 0.865, 0.29]).RF!, bend: 2 }, 9, 'soft').pose(at0(37), { LF: legs([0.06, 0.062, 0.3]).RF!, lft: 0, bend: 10, hp: 0 }, 10, 'soft').pose(at0(41), { RF: legs([0.08, 0.062, 0.28]).RF!, rft: 0 }, 10, 'soft'); cue(at0(46), 'bot jatuh', 0.9); cue(at0(50), 'bot jatuh', 0.6);
  // Koin di meja. Ia mengenalinya.
  sergeant.pose(at0(58), { R: [0.36, 0.3, 0.6] }, 12, 'soft').gaze(at0(60), () => LAID, 0.8, 9).look(at0(64), 'bingung.1', 9).pose(at0(66), { bend: 50, twist: 28, oz: 0.08 }, 18, 'soft').pin('R', at0(72), f(CRY + 26), (t) => LAID.clone().add(v(-0.02, 0.022, 0)).lerp(v(-0.92, 1.16 + 0.003 * Math.sin(t * 0.2), 0.06), ramp(at0(94), at0(114), t)), { in: 14, out: 10, by: 'pinch' }).hand(at0(70), 'R', 'cubit', 10, { roll: 40, flex: 14 });
  pinchCoin(sergeant, at0(92), f(LEN) + 1); cue(at0(92), 'koin digesek', 0.5);
  sergeant.pose(at0(94), { bend: 9, twist: 0, oz: 0 }, 18, 'soft').gaze(at0(98), () => v(-0.92, 1.18, 0.06), 0.6, 9).look(at0(104), 'sadar.3', 9);
  // Matanya naik ke dinding. Satu paku kosong.
  sergeant.gaze(f(EMPTY - 14), () => hero.clone().add(v(0, -0.1, 0)), 0.95, 10).pose(f(EMPTY - 12), { twist: -22 }, 12, 'soft');
  nudge(HERO + 1, f(EMPTY - 7), 0.17, 150); nudge(HERO - 1, f(EMPTY - 6), 0.16, 150); nudge(HERO - 2, f(EMPTY - 4), 0.1, 150);
  sergeant.look(f(CRY - 2), 'sadar.3', 1).pose(f(CRY - 0.5), { bend: 5, hp: 2, twist: -12 }, 1, 'cut'); say(f(CRY + 8), 's_maling', { nod: 0.4 });
  const rise = f(CRY + 26);
  sergeant.look(f(CRY + 30), 'marah.3', 6).pose(rise, { ...flat, x: -1.2, z: 0.56, y: F, yaw: 60, hip: 0.95, bend: 14, L: [0.4, -0.3, 0.5], R: [0.4, -0.2, 0.6], re: 0 }, 14, 'soft').gaze(rise, () => v(2.6, 1.5, 1.0), 0.9, 6).hand(rise, 'R', 'kepal', 5, { roll: 0, flex: 0, dev: 0 });
  chair.x.to(rise + 3, CHAIR - 0.24, 9, 'soft'); chair.fall.to(rise + 4, 84, 9, 'line'); cue(rise + 12, 'kursi jatuh', 1);
  say(rise + 12, 's_teriak', { nod: 0.8 });
  const run = travel(sergeant, rise + 15, [[-0.8, 1.32], [0.4, 1.3], [2.1, 1.02], [4.4, 1.2]], { speed: 5.2, until: f(LEN) - 1, floor: (x) => F * ramp(3.2, 2.7, x) });
  stage.footsteps(sergeant, 'lari papan', run.from, run.to, 0.8);
  for (let i = 0; i < 3; i++) cue(f(LEN - 14 + i * 13), 'lonceng', 1);
  cue(f(2), 'malam gudang', 0.6);
});
const S = show.find('curi').f;
/** Botol itu di dada Jack, dari sini sampai film selesai. */
export const vial = new Pendant(stage, jack, () => medicineBottle(), { from: S(NECK + 40), to: 1e6 });
vial.grab(S(NECK + 66), S(OWE - 0.6), 'R', { ease: 7 }); vial.grab(S(GO - 0.5), S(GO + 82), 'R', { ease: 0.1 });

/* ───────── Cahaya: bulan lewat jeruji, lampu meja yang dikecilkan, dan malam dari pintu ───────── */
const { from, to } = inShot('curi');
lamps.beam(from, to, { at: [-6.4, 2.75, -4.6], aim: [0.9, 1.25, 2.0], color: 0x9fc0f0, power: 28, angle: 13, soft: 0.2, reach: 24, near: 2.5 });
lamps.glow(from, to, { at: [-0.72, 1.2, 0.5], color: 0xffb868, power: flicker(1.15, 3), reach: 3.8 });
lamps.glow(from, to, { at: [2.5, 1.6, 1.05], color: 0x86a8e0, power: (t) => 0.3 + 1.1 * Math.min(1, door.at(t)), reach: 4.4 });
lamps.fill(from, to, { color: 0xdbe2f4, power: 0.85 });
