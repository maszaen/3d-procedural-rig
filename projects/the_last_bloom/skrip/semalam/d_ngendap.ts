/** Semalam · 4. Benteng, tengah malam. Semua orang sibuk dengan wilayah jaganya sendiri. Jack menunggu, menghitung, lalu mengendap. */
import * as T from 'three';
import { campfire, die, litWindow, logSeat } from 'rigmo/assets/campProps';
import { crate } from 'rigmo/assets/handProps';
import { stool } from 'rigmo/assets/homeProps';
import { single } from 'rigmo/sim/acting/framing';
import { breathe, stand } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import type { Human } from 'rigmo/sim/acting/human';
import { sit } from 'rigmo/sim/acting/postures';
import { travel } from 'rigmo/sim/acting/travel';
import { carryLantern, orderArms, shoulderArms } from 'rigmo/studio/acting/drill';
import { flicker } from 'rigmo/studio/acting/lamps';
import { door, inShot } from './gudang';
import { bunga, captain, cue, F, guard, Handover, jack, joker, lamps, leave, ORIGIN, porch, ramp, recruit, say, sergeant, show, stage, towerL, towerR, v, veteran, wife } from './panggung';

/** Sudut kamera, berurutan. */
const DICE = 150, TOWER = 262, ONE = 372, LAMP = 520, TEN = 640, ABOVE = 712, SHADOW = 850, ALLEY = 992, PEEK = 1160, CROSS = 1262, MUZZLE = 1420, WHO = 1500, CALM = 1648, LATCH = 1712, LEN = 1800;
/** Batu tempat Jack bersembunyi, api unggun dan peti dadunya, jendela barak, dan kuda kapten. */
const ROCK = { x: 24.0, z: 59.34 }, FIRE = { x: 18.15, z: 12.55 }, TABLE = { x: 15.6, z: 13 }, PANE = { x: -3.56, y: 1.62, z: 18.6 }, HORSE = { x: 5.9, z: 4.1, yaw: -43 };
/** Penjaga gerbang: dari ujung ke ujung sepuluh hitungan, lalu berputar. Jack mulai lari waktu ia berbalik di ujung kiri. */
const LEFT = 16, RIGHT = 27, BEAT = 34.3, PACE = 1.04, SPIN = 30, legs = [54, 372, 690, 1008, 1326, 1644];
const TOP = 5.8, SEAT = 0.4, HIGH = 0.46;

/** Api lentera penjaga gerbang, untuk lampunya. */
let flame = (_t: number) => v(0, 0, 0);
const jam = (n: number) => show.find('ngendap').f(n);
show.shot('ngendap', LEN, {
  setups: [
    { f: 0, name: 'the fort', fstop: 8, shake: 0.003, cam: [{ f: 0, eye: [25.7, 1.62, 62.7], at: [20.4, 2.9, 31], mm: 30, via: 'line' }, { f: DICE, eye: [25.5, 1.62, 62.2] }] },
    { f: DICE, name: 'dice', fstop: 4, shake: 0.002, cam: [{ f: DICE, eye: [22.9, 1.4, 59.2], at: [15.75, 0.95, 13.2], mm: 300 }] },
    { f: TOWER, name: 'tower', fstop: 4, shake: 0.002, cam: [{ f: TOWER, eye: [22.9, 1.4, 59.2], at: [15.7, 7.1, 32], mm: 290 }] },
    { f: ONE, name: 'counting', fstop: 2.8, shake: 0.004, cam: [{ ...single(jack, jam, ONE + 20, { f: ONE, size: 'close', from: 30, mm: 62, x: 0.14 }), via: 'line' }, single(jack, jam, ONE + 20, { f: LAMP, size: 'close', from: 30, mm: 62, x: 0.14, tight: 1.06 })] },
    { f: LAMP, name: 'lantern', fstop: 3.2, shake: 0, cam: [{ f: LAMP, eye: [19.6, 0.5, 37.6], at: [20.0, 1.15, 34.2], mm: 33 }] },
    { f: TEN, name: 'ten', fstop: 2.2, shake: 0.004, cam: [{ ...single(jack, jam, TEN + 20, { f: TEN, size: 'face', from: 30, mm: 78, x: 0.1 }), via: 'line' }, single(jack, jam, TEN + 20, { f: ABOVE, size: 'face', from: 30, mm: 78, x: 0.1, tight: 1.05 })] },
    { f: ABOVE, name: 'from the tower', fstop: 5.6, shake: 0.003, cam: [{ f: ABOVE, eye: [14.95, 7.75, 30.75], at: [19.4, 1.5, 46], mm: 38 }] },
    { f: SHADOW, name: 'into the shadow', fstop: 4, shake: 0.003, cam: [{ f: SHADOW, eye: [14.1, 1.25, 25.9], at: [18.1, 1.35, 30.4], mm: 30 }] },
    { f: ALLEY, name: 'alley', fstop: 4, shake: 0.003, cam: [{ f: ALLEY, eye: [-5.9, 0.95, 12.6], at: [-4.5, 1.2, 18.4], mm: 32 }] },
    { f: PEEK, name: 'corner', fstop: 2.8, shake: 0.004, cam: [{ f: PEEK, eye: [6.35, 1.42, 7.05], at: [4.35, 1.36, 8.75], mm: 40 }] },
    { f: CROSS, name: 'behind the fire', fstop: 2.8, shake: 0.002, cam: [{ f: CROSS, eye: [21.8, 1.18, 19.4], at: [9.9, 0.98, 9.7], mm: 80, focus: head(recruit) }, { f: CROSS + 52, focus: head(recruit), via: 'soft' }, { f: CROSS + 74, focus: head(jack), via: 'line' }, { f: MUZZLE, focus: head(jack) }] },
    { f: MUZZLE, name: 'muzzle', fstop: 2.8, shake: 0.004, cam: [{ f: MUZZLE, eye: [2.5, 1.5, 3.3], at: [4.9, 1.42, 4.9], mm: 38 }] },
    { f: WHO, name: 'who is there', fstop: 3.2, shake: 0.002, cam: [{ f: WHO, eye: [11.75, 1.3, 13.0], at: [15.7, 0.98, 12.72], mm: 42 }] },
    { f: CALM, name: 'only a horse', fstop: 2.5, shake: 0.004, cam: [{ f: CALM, eye: [2.75, 1.5, 3.55], at: [4.85, 1.46, 4.9], mm: 48 }] },
    { f: LATCH, name: 'latch', fstop: 3.2, shake: 0.004, cam: [{ f: LATCH, eye: [5.3, 1.42, 3.1], at: [2.95, 1.16, 1.25], mm: 38 }] },
  ],
}, (f) => {
  leave(f(-0.5), captain, sergeant, wife, bunga);
  door.to(f(-1), 0, 0.01, 'cut');

  /* ───────── Jack ───────── */
  // Di balik batu: jongkok, satu tangan di batunya, hanya matanya yang bergerak.
  jack.pose(f(-0.5), { ...flat, ...ROCK, y: 0, yaw: 188, hip: 0.62, bend: 20, hp: 6, side: 9, ox: 0.1, stance: 0.13, stag: 0.18, L: [0.04, -0.62, 0.44], R: [0.1, -0.4, 0.62], le: -20 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, { sweat: 0 }, 'cut').gaze(f(-0.5), head(guard), 0.7, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  // Tangan kanannya di batu, tangan kirinya di lutut. Selagi menghitung dua-duanya di lutut.
  jack.pin('R', f(-0.5), f(DICE), [24.12, 1.0, 58.72], { in: 0, out: 6, by: 'palm' }).hand(f(-0.5), 'R', 'buka', 1, { flex: -48, spread: 4 }, 'cut').pin('L', f(-0.5), f(TEN + 52), (t) => stage.inSet(jack.part('pelvis', t, [0.1, -0.02, 0.33])), { in: 0, out: 12, by: 'palm' });
  jack.pin('R', f(DICE + 8), f(TEN + 52), (t) => stage.inSet(jack.part('pelvis', t, [-0.1, -0.02, 0.33])), { in: 8, out: 12, by: 'palm' }).hand(f(DICE), 'R', 'santai', 10);
  jack.pose(f(26), { hip: 0.67, bend: 16 }, 34, 'soft').gaze(f(70), () => v(TABLE.x, 1, TABLE.z), 0.7, 16).gaze(f(118), () => v(15.6, 7.2, 32), 0.7, 16);
  jack.pose(f(ONE - 10), { hip: 0.64, bend: 20, hp: 4 }, 12, 'soft').gaze(f(ONE - 10), head(guard), 0.7, 8).look(f(ONE - 4), 'takut.3', 8, { sweat: 0.2, mouthCurve: -0.35 });
  say(f(ONE + 6), 'j_hitung1', { nod: 0.22 }); say(f(LAMP + 2), 'j_hitung2', { nod: 0.2 }); say(f(TEN + 4), 'j_hitung3', { nod: 0.25 });
  jack.look(f(TEN - 4), 'takut.3', 10, { sweat: 0.4 }).look(f(TEN + 40), 'kesal.1', 10, { mouthOpen: 0 }).pose(f(TEN + 44), { hip: 0.56, bend: 30, stag: 0.26 }, 14, 'soft');
  // Lari merunduk melewati jalan, tepat di belakang punggung penjaga itu.
  const dash = travel(jack, f(TEN + 60), [[23.15, 58.7], [22.85, 57.2], [22.2, 53.6], [20.6, 46], [19.0, 37], [18.5, 32.4], [18.4, 30.2], [17.75, 28.7], [17.1, 28.62]], { stance: 'crouch', speed: (t) => (t > f(SHADOW + 74) ? 2.6 : 3.9), swing: 0.8, turn: 178, swivel: 360 });
  stage.footsteps(jack, 'lari tanah', f(ABOVE), dash.to, 0.5);
  jack.gaze(f(TEN + 62), () => v(16.6, 1.1, 24), 0.5, 10).look(f(TEN + 60), 'ngeden.2', 8, { sweat: 0.6 });
  // Punggungnya rapat ke kaki menara. Napasnya ditahan. Di atasnya papan berderit.
  const flat0 = dash.arrive + 14;
  jack.pose(flat0, { ...flat, z: 28.95, hip: 0.93, bend: -4, hp: -4, stance: 0.1, L: [0.3, -0.9, -0.2], R: [0.3, -0.9, -0.2] }, 12, 'soft').hand(flat0, 'A', 'buka', 10, { roll: 70, flex: -30, spread: 4 }).gaze(flat0 - 4, () => v(21.5, 1.2, 30.8), 0.6, 7).look(flat0, 'takut.2', 8, { sweat: 0.7 });
  jack.gaze(f(SHADOW + 97), () => v(15.6, 7, 30), 0.75, 9).look(f(SHADOW + 99), 'takut.1', 8, { sweat: 0.7 }); cue(f(SHADOW + 90), 'papan menara', 0.8);
  // Gang di belakang barak. Di bawah jendela yang menyala ia jongkok.
  jack.pose(f(ALLEY - 0.5), { ...flat, x: -4.35, z: 23.2, y: 0, yaw: 180, hip: 0.86, bend: 14, L: [0.3, -0.62, 0.4], R: [0.3, -0.66, 0.34] }, 1, 'cut').look(f(ALLEY - 0.5), 'takut.3', 1, { sweat: 0.5 }, 'cut').gaze(f(ALLEY - 0.5), () => v(-4.6, 1.2, 8), 0.4, 0.1).hand(f(ALLEY - 0.5), 'A', 'santai', 1, {}, 'cut');
  const creep = travel(jack, f(ALLEY - 0.5), [[-4.35, 23.2], [-4.4, 12.6]], { stance: (t) => (t > f(ALLEY + 44) && t < f(ALLEY + 120) ? 'crouch' : 'sneak'), speed: (t) => (t > f(ALLEY + 44) && t < f(ALLEY + 120) ? 1.15 : 1.05), swing: 0.7, rolling: true, until: f(PEEK) - 1 });
  stage.footsteps(jack, 'langkah endap', f(ALLEY), creep.to, 0.45);
  jack.gaze(f(ALLEY + 34), () => v(PANE.x, PANE.y, PANE.z), 0.6, 10).gaze(f(ALLEY + 72), () => v(-4.6, 1.0, 8), 0.4, 12).gaze(f(ALLEY + 128), () => v(-2.5, 1.2, 7), 0.6, 12);
  // Sudut barak: mengintip, menarik diri, menunggu, mengintip lagi.
  const WALL = { x: 4.02, z: 8.66 };
  jack.pose(f(PEEK - 0.5), { ...flat, ...WALL, y: 0, yaw: 84, hip: 0.88, bend: 10, stance: 0.11, L: [0.2, -0.78, 0.2], R: [0.2, -0.6, 0.4] }, 1, 'cut').look(f(PEEK - 0.5), 'takut.3', 1, { sweat: 0.5 }, 'cut').gaze(f(PEEK - 0.5), head(recruit), 0.7, 0.1).hand(f(PEEK - 0.5), 'A', 'santai', 1, {}, 'cut');
  jack.pin('R', f(PEEK - 0.5), f(PEEK + 90), [4.5, 1.2, 8.98], { in: 0, out: 12, by: 'palm' }).hand(f(PEEK - 0.5), 'R', 'buka', 1, { flex: -30, roll: -40, spread: 5 }, 'cut');
  jack.pose(f(PEEK + 4), { side: -8, ox: -0.06 }, 18, 'soft').gaze(f(PEEK + 24), () => v(5.4, 1.2, 4), 0.6, 11).gaze(f(PEEK + 40), head(recruit), 0.7, 9);
  jack.look(f(PEEK + 46), 'sadar.3', 5, { sweat: 0.6 }).pose(f(PEEK + 47), { side: 6, ox: 0.07, bend: 2, hip: 0.9 }, 7, 'soft').look(f(PEEK + 56), 'takut.2', 6, { sweat: 0.7 }).gaze(f(PEEK + 54), () => v(6.4, 1.7, 5), 0.5, 7).pose(f(PEEK + 76), { side: -7, ox: -0.05, bend: 12 }, 13, 'soft').gaze(f(PEEK + 76), head(recruit), 0.7, 9).look(f(PEEK + 82), 'kesal.1', 9, { mouthOpen: 0 });
  // Menyeberangi tempat terbuka. Di belakang mereka yang sedang tertawa.
  jack.pose(f(CROSS - 0.5), { ...flat, x: 4.05, z: 8.62, yaw: 90, y: 0, hip: 0.88, bend: 10 }, 1, 'cut').hand(f(CROSS - 0.5), 'A', 'santai', 1, {}, 'cut');
  const over = travel(jack, f(CROSS + 78), [[4.45, 7.4], [4.7, 5.5]], { stance: 'sneak', speed: 1.0, swing: 0.7, until: f(MUZZLE) - 1 });
  stage.footsteps(jack, 'langkah endap', f(CROSS + 78), over.to, 0.35);
  jack.gaze(f(CROSS), head(recruit), 0.8, 1).gaze(f(CROSS + 84), () => v(4, 1.3, 3), 0.5, 12).gaze(f(CROSS + 118), head(recruit), 0.8, 12);
  // Kudanya mendengus. Tangannya di moncongnya, muka mereka berdekatan.
  const nose = (t: number) => v(5.23, 1.42 + 0.01 * Math.sin(t * 0.13), 4.83);
  jack.pose(f(MUZZLE - 0.5), { ...flat, x: 4.82, z: 5.03, y: 0, yaw: 118, hip: 0.93, bend: 6, stance: 0.1, L: [0.2, -0.6, 0.4], R: [0.2, -0.6, 0.4] }, 1, 'cut').look(f(MUZZLE - 0.5), 'takut.3', 1, { sweat: 0.6 }, 'cut').gaze(f(MUZZLE - 0.5), () => v(3, 1.2, 1.4), 0.5, 0.1).hand(f(MUZZLE - 0.5), 'A', 'santai', 1, {}, 'cut');
  cue(f(MUZZLE + 8), 'dengus kuda', 1); cue(f(CALM + 16), 'kuda tenang', 0.8);
  jack.gaze(f(MUZZLE + 10), nose, 0.8, 4).look(f(MUZZLE + 10), 'sadar.3', 4, { sweat: 0.7 }).pin('L', f(MUZZLE + 13), f(CALM + 44), (t) => nose(t).add(v(-0.02, 0.09, -0.03)), { in: 7, out: 16, by: 'palm' }).pin('R', f(MUZZLE + 16), f(CALM + 40), (t) => nose(t).add(v(-0.02, -0.14, -0.07)), { in: 8, out: 16, by: 'palm' }).hand(f(MUZZLE + 11), 'L', 'buka', 8, { spread: 2, roll: 97, flex: 37, dev: -15 }).hand(f(MUZZLE + 13), 'R', 'buka', 8, { spread: 2, roll: 118, flex: -56, dev: 8 }).pose(f(MUZZLE + 11), { le: -57, re: -90 }, 9, 'soft');
  jack.pose(f(MUZZLE + 13), { bend: 11, hip: 0.9 }, 9, 'soft'); say(f(MUZZLE + 24), 'j_ssst', { nod: 0.2 });
  jack.look(f(MUZZLE + 20), 'takut.1', 6, { sweat: 0.7 }).gaze(f(MUZZLE + 62), head(recruit), 0.6, 8).look(f(MUZZLE + 64), 'takut.2', 6, { sweat: 0.9 });
  // Baru sesudah mereka tertawa lagi napasnya keluar.
  jack.look(f(CALM + 6), 'lega.1', 12, { eyeOpen: 0.9, lidL: 0.8, lidR: 0.8, sweat: 0.5 }).gaze(f(CALM + 4), nose, 0.9, 10).pose(f(CALM + 6), { bend: 15, hp: -6 }, 16, 'soft').pose(f(CALM + 42), { le: 0, re: 0 }, 12, 'soft').look(f(CALM + 34), 'kesal.1', 10, { mouthOpen: 0 }).gaze(f(CALM + 40), () => v(2.9, 1.2, 1.2), 0.8, 10);
  // Gerendelnya.
  const leaf = (t: number, up: number) => { const a = door.at(t); return v(2.8 + Math.sin(a) * 0.93, up, 0.465 + Math.cos(a) * 0.93); };
  jack.pose(f(LATCH - 0.5), { ...flat, x: 3.4, z: 1.56, y: 0, yaw: -118, hip: 0.93, bend: 9, stance: 0.1, L: [0.2, -0.6, 0.4], R: [0.2, -0.6, 0.4] }, 1, 'cut').look(f(LATCH - 0.5), 'takut.3', 1, { sweat: 0.4 }, 'cut').gaze(f(LATCH - 0.5), (t) => leaf(t, 1.0), 0.6, 0.1);
  jack.pin('R', f(LATCH - 0.5), f(LATCH + 74), (t) => leaf(t, 0.98).add(v(0.05, 0, 0)), { in: 0, out: 10, by: 'palm' }).hand(f(LATCH - 0.5), 'R', 'genggam', 1, { roll: 20, flex: 6 }, 'cut').hand(f(LATCH - 0.5), 'L', 'santai', 1, {}, 'cut');
  jack.gaze(f(LATCH + 10), head(recruit), 0.95, 9).gaze(f(LATCH + 34), (t) => leaf(t, 1.0), 0.6, 9).look(f(LATCH + 36), 'kesal.1', 8, { mouthOpen: 0 }).gaze(f(LATCH + 66), null, 0, 10);
  door.to(f(LATCH + 40), 0.9, 34, 'soft'); cue(f(LATCH + 38), 'gerendel', 0.5); cue(f(LATCH + 42), 'pintu pelan', 0.8);
  const slip = travel(jack, f(LATCH + 58), [[3.1, 1.24], [2.5, 0.92], [1.2, 0.98]], { stance: 'sneak', speed: 1.0, swing: 0.6, until: f(LEN) - 1, floor: (x) => F * ramp(3.2, 2.7, x) });
  stage.footsteps(jack, 'langkah endap', f(LATCH + 58), slip.to, 0.4);
  breathe(jack, f(-12), f(LEN) - 0.1, { rate: 30, deep: 0.6 });

  /* ───────── Penjaga gerbang, lenteranya, dan hitungannya ───────── */
  guard.pose(f(-0.5), { ...flat, x: LEFT + (legs[0] / 24) * PACE, z: BEAT, y: 0, yaw: -90, L: [0.24, -0.86, 0.16] }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1);
  shoulderArms(stage, guard, f(-0.5), f(LEN));
  flame = carryLantern(stage, guard, 'L', f(-0.5), f(LEN)).flame;
  let at = travel(guard, f(-0.5), [[guard.get('x', f(-0.5)), BEAT], [LEFT, BEAT]], { speed: PACE, swing: 0, rolling: true, turn: 90, swivel: 150 });
  legs.forEach((n, i) => { if (n + SPIN > LEN - 40) return; const right = i % 2 === 0; at = travel(guard, Math.max(f(n + SPIN), at.to + 0.1), [[right ? RIGHT : LEFT, BEAT]], { speed: PACE, swing: 0, turn: right ? 270 : 90, swivel: 150, ...(n + 318 > LEN && { until: f(LEN) - 1 }) }); });
  stage.footsteps(guard, 'bot tanah', f(0), f(LEN), (t) => (t > f(LAMP) && t < f(TEN) ? 0.9 : 0.35));
  guard.gaze(f(LAMP + 20), () => v(14, 1.3, 40), 0.3, 14).look(f(LAMP + 30), 'bosan.4', 10).gaze(f(LAMP + 74), null, 0, 14).look(f(LAMP + 80), 'bosan.2', 10);

  /* ───────── Menara: yang kiri menatap cakrawala, yang kanan menghadap ngarai ───────── */
  const rail = 32.55;
  towerL.pose(f(-0.5), { ...flat, x: 15.75, z: 32.08, y: TOP, yaw: 4, hip: 0.95, bend: 27, hp: 6, stance: 0.12, stag: 0.08 }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), () => v(26, 9, 110), 0.5, 0.1).hand(f(-0.5), 'A', 'santai', 1, { roll: 60 }, 'cut');
  towerL.pin('L', f(-0.5), f(TOWER + 26), [16.02, TOP + 1.04, rail - 0.06], { in: 0, out: 12, by: 'palm' }).pin('R', f(-0.5), f(LEN), [15.5, TOP + 1.04, rail - 0.06], { in: 0, out: 0, by: 'palm' });
  // Menguap lebar, tangannya menutup mulut, lalu bersandar lagi.
  towerL.look(f(TOWER + 28), 'teriak.1', 14, { eyeOpen: 0.05, lidL: 0, lidR: 0, mouthOpen: 0.8 }).pose(f(TOWER + 24), { bend: 14, hp: 16 }, 18, 'soft').pin('L', f(TOWER + 34), f(TOWER + 68), (t) => stage.inSet(towerL.part('head', t, [0.03, -0.1, 0.33])), { in: 10, out: 14, by: 'palm' }).hand(f(TOWER + 32), 'L', 'rata', 10, { roll: 40, flex: 20 }).look(f(TOWER + 66), 'bosan.1', 12).pose(f(TOWER + 64), { bend: 27, hp: 6 }, 20, 'soft').pin('L', f(TOWER + 78), f(LEN), [16.02, TOP + 1.04, rail - 0.06], { in: 14, out: 0, by: 'palm' }).hand(f(TOWER + 76), 'L', 'santai', 10, { roll: 60 });
  towerL.gaze(f(TOWER + 80), () => v(34, 12, 90), 0.6, 18).gaze(f(ABOVE + 30), () => v(8, 14, 90), 0.6, 20).gaze(f(ABOVE + 100), () => v(30, 10, 90), 0.6, 22).pose(f(SHADOW + 88), { ox: 0.06, hip: 0.94 }, 16, 'soft');
  towerR.pose(f(-0.5), { ...flat, x: 26.1, z: 31.4, y: TOP, yaw: 58, hip: 0.96, stance: 0.1 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), () => v(60, 8, 60), 0.5, 0.1);
  orderArms(stage, towerR, f(-0.5), f(LEN));
  stand(towerR, f(2), f(LEN) - 2, { at: [null, () => v(60, 10, 50)], every: 70, amp: 0.7, hands: 'L' });
  porch.pose(f(-0.5), { ...flat, x: 23.2, z: -12.6, y: 0, yaw: 6, hip: 0.96 }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1);
  orderArms(stage, porch, f(-0.5), f(LEN)); stand(porch, f(2), f(LEN) - 2, { every: 80, amp: 0.6, hands: 'L' });

  /* ───────── Tiga orang dan dua dadu ───────── */
  const seat = (h: Human, x: number, z: number, yaw: number) => { const a = (yaw * Math.PI) / 180; return { ...flat, x: x + Math.sin(a) * 0.3, z: z + Math.cos(a) * 0.3, y: 0, yaw, ...sit(h, { seat: SEAT, back: 0.3, wide: 0.13 }), bend: 17, hp: -4, L: [0.24, -0.52, 0.5], R: [0.22, -0.5, 0.52] }; };
  recruit.pose(f(-0.5), seat(recruit, 16.55, 13.02, -90) as never, 1, 'cut').look(f(-0.5), 'polos.1', 1, {}, 'cut').gaze(f(-0.5), () => v(TABLE.x, HIGH, TABLE.z), 0.7, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  veteran.pose(f(-0.5), seat(veteran, 15.58, 12.0, 0) as never, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), () => v(TABLE.x, HIGH, TABLE.z), 0.7, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  joker.pose(f(-0.5), seat(joker, 14.6, 13.72, 126) as never, 1, 'cut').look(f(-0.5), 'senang.1', 1, {}, 'cut').gaze(f(-0.5), () => v(TABLE.x, HIGH, TABLE.z), 0.7, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  /** Giliran melempar: ambil dadunya, kocok, lempar, semua mencondong, lalu tertawa atau menggerutu. */
  const three = [recruit, veteran, joker];
  /** Dadunya berhenti di sisi orang yang mendapat giliran berikutnya. */
  const near2 = (k: number) => { const h = turns[k + 1]?.[1] ?? veteran, d = v(h.get('x', f(0)) - TABLE.x, 0, h.get('z', f(0)) - TABLE.z).normalize(); return d.multiplyScalar(0.17); };
  const land = (i: number, k: number) => v(TABLE.x - 0.04 + 0.08 * i + 0.03 * Math.sin(k * 2.1 + i), HIGH + 0.013, TABLE.z + 0.05 * Math.cos(k * 1.7 + i * 2)).add(near2(k));
  const spin = (k: number, i: number, u: number) => new T.Quaternion().setFromEuler(new T.Euler((Math.PI / 2) * (k + i) + (1 - u) * 13, (k * 0.7 + i) + (1 - u) * 7, (Math.PI / 2) * (k * 2 + i) + (1 - u) * 9));
  const turns: Array<[number, Human, number]> = [[-60, veteran, 0], [68, joker, 1], [250, recruit, 0], [430, veteran, 1], [610, joker, 0], [800, recruit, 1], [990, veteran, 0], [1150, joker, 1], [1262, recruit, 1]];
  const dice = [0, 1].map(() => new Handover(die));
  turns.forEach(([n, h, win], k) => {
    const pick = f(n), shake = pick + 16, go = pick + 58, next = turns[k + 1] ? f(turns[k + 1][0]) + 8 : f(LEN) + 1, cup = (t: number) => stage.inSet(h.part('chest', t, [-0.13, -0.16, 0.34])).add(v(0, 0.035 * Math.sin((t - shake) * 1.55), 0));
    // Membungkuk jauh ke atas petinya untuk mengambil dadunya.
    h.pose(pick - 10, { bend: h === joker ? 65 : 52, twist: 20, re: h === joker ? 24 : 0, oz: sit(h, { seat: SEAT, back: 0.3 }).oz! + 0.1, hp: -8 }, 15, 'soft').pose(pick + 11, { bend: 18, twist: 0, oz: sit(h, { seat: SEAT, back: 0.3 }).oz!, hp: 0 }, 16, 'soft').pose(go + 12, { re: 0 }, 12, 'soft');
    h.pin('R', pick, go + 7, (t) => { const a = land(0, k - 1).lerp(land(1, k - 1), 0.5).add(v(0, 0.03, 0)), b = land(0, k).add(v(0, 0.14, 0)); return a.lerp(cup(t), ramp(pick + 8, pick + 22, t)).lerp(b, ramp(go - (h === joker ? 10 : 6), go + 2, t)); }, { in: 8, out: 14, by: 'palm' }).hand(pick, 'R', 'cengkeram', 8, { flex: 10 }).hand(pick + 9, 'R', 'kepal', 6).hand(go - 1, 'R', 'buka', 4, { spread: 6 }).hand(go + 12, 'R', 'santai', 10);
    dice.forEach((d, i) => {
      d.give(pick + 8, go, (t) => ({ p: h.part('R', t, [0, -0.02, 0.02 * i]), q: spin(k, i, 0) }));
      d.give(go, next, (t) => { const u = Math.min(1, (t - go) / (15 + 4 * i)), a = stage.inSet(h.part('R', go)), hop = Math.abs(Math.sin(Math.PI * u * 2.5)) * 0.07 * (1 - u) ** 1.5; return { p: stage.world(a.lerp(land(i, k), 1 - (1 - u) ** 2).setY(T.MathUtils.lerp(a.y, land(i, k).y, Math.min(1, u * 2.6)) + hop)), q: spin(k, i, 1 - (1 - u) ** 2) }; });
    });
    cue(shake, 'dadu kocok', 0.7); cue(go + 3, 'dadu jatuh', 0.8);
    for (const [j, p] of three.entries()) {
      p.gaze(shake + j * 3, head(h), 0.5, 9).gaze(go - 4 + j, () => land(0, k), 0.8, 7).pose(go - 2 + j * 2, { bend: 25, hp: 2 }, 11, 'soft').pose(go + 34 + j * 5, { bend: 16 - 3 * j, hp: -2 }, 16, 'soft');
      const glad = win ? p === h : p !== h;
      p.look(go + 20 + j * 2, glad ? 'tawa.1' : 'kesal.2', 6).look(go + 62 + j * 7, ['tenang', 'bosan.4', 'senang.1'][j], 12);
      if (glad) for (let q = 0; q < 4; q++) p.kick(go + 24 + q * 8 + j * 3, 'bend', -4, 1.3, 9);
      p.gaze(go + 40 + j * 4, head(three[(j + 1) % 3]), 0.6, 10);
    }
    cue(go + 22, 'tawa prajurit', win ? 0.9 : 0.6);
  });
  // Rekrut itu berdiri meregangkan badan: Jack menarik kepalanya.
  // Kuda mendengus. Hanya ia yang menghadap ke sana.
  const near = head(jack);
  recruit.gaze(f(MUZZLE + 16), near, 0.9, 6).look(f(MUZZLE + 18), 'selidik.1', 7).pose(f(WHO + 2), { hip: 0.72, bend: 26, oz: -0.16 }, 14, 'soft').look(f(WHO + 6), 'selidik.2', 7);
  say(f(WHO + 22), 'p_siapa', { nod: 0.4 }); say(f(WHO + 58), 'p_kuda', { nod: 0.2 }); say(f(WHO + 96), 'p_giliran', { nod: 0.4 });
  recruit.pin('L', f(WHO + 10), f(WHO + 78), (t) => stage.inSet(recruit.part('head', t, [0.1, 0.1, 0.24])), { in: 10, out: 14, by: 'palm' }).hand(f(WHO + 8), 'L', 'rata', 8, { roll: -20, flex: 10 });
  veteran.gaze(f(MUZZLE + 40), () => v(TABLE.x, HIGH, TABLE.z), 0.6, 8).look(f(WHO + 40), 'bosan.4', 8).gaze(f(WHO + 90), head(recruit), 0.7, 10).look(f(WHO + 92), 'bosan.1', 8).pin('R', f(WHO + 92), f(WHO + 126), (t) => land(0, 9).add(v(0.02 * Math.sin(t * 0.6), 0.05, -0.16)), { in: 10, out: 12, by: 'index' }).hand(f(WHO + 90), 'R', 'tunjuk', 8);
  joker.gaze(f(WHO + 34), near, 0.7, 10).look(f(WHO + 36), 'bingung.1', 8).look(f(WHO + 74), 'tawa.2', 7).gaze(f(WHO + 76), head(veteran), 0.7, 9);
  recruit.look(f(WHO + 74), 'bingung.3', 9).pose(f(WHO + 86), { hip: sit(recruit, { seat: SEAT, back: 0.3 }).hip, oz: sit(recruit, { seat: SEAT, back: 0.3 }).oz, bend: 17 }, 14, 'soft').gaze(f(WHO + 100), () => land(0, 9), 0.7, 9).look(f(WHO + 104), 'malu.1', 9);
  for (const h of three) breathe(h, f(-12), f(LEN) - 0.1, { rate: 16, deep: 0.35 });
  cue(f(2), 'malam benteng', 0.7); cue(f(DICE), 'api unggun', 0.35); cue(f(CROSS), 'api unggun', 0.9); cue(f(WHO), 'api unggun', 0.6);
});
stage.dialog.lend('veteran', veteran);

/* ───────── Benda di halaman ───────── */
const S = show.find('ngendap').f, fire = campfire(), pane = litWindow();
stage.add((set) => {
  const yard = new T.Group(), put = (o: T.Object3D, x: number, y: number, z: number, turn = 0) => { o.position.set(x, y, z); o.rotation.y = turn; yard.add(o); };
  yard.position.set(...ORIGIN);
  put(fire.group, FIRE.x, 0, FIRE.z); put(crate().group, TABLE.x, 0, TABLE.z, 0.08); put(stool(), 16.55, 0, 13.02); put(stool(), 15.58, 0, 12.0, 1); put(logSeat(0.9), 14.6, 0, 13.72, 2.2);
  put(pane.group, PANE.x, PANE.y, PANE.z, -Math.PI / 2);
  set.add(yard);
  return (t) => {
    yard.visible = t > S(-1); fire.burn(1.25, t);
    // Seseorang lewat di dalam barak, tepat waktu Jack ada di bawah jendelanya.
    const u = (t - S(ALLEY + 58)) / 60; pane.shade(u > 0 && u < 1 ? -0.72 + 1.44 * u : null);
  };
});
/** Kuda kapten, tertambat di dekat lonceng. */
export const horse = stage.horse('kuda', { coat: 'bay', ...HORSE });
horse.only(S(-1), S(LEN) + 1).idle(S(0), S(MUZZLE - 20));
horse.ear.to(S(CROSS + 110), 22, 6, 'soft'); horse.look.to(S(CROSS + 118), 24, 16, 'soft');
horse.neck.to(S(MUZZLE + 6), -16, 3, 'pop'); horse.nod.to(S(MUZZLE + 6), 16, 3, 'pop'); horse.nod.to(S(MUZZLE + 13), -6, 5, 'soft'); horse.neck.to(S(MUZZLE + 14), -2, 9, 'soft'); horse.nod.to(S(MUZZLE + 24), 0, 10, 'soft'); horse.ear.to(S(MUZZLE + 6), -20, 2, 'pop'); horse.ear.to(S(MUZZLE + 40), 8, 10, 'soft');

/* ───────── Cahaya: bulan dari look, lentera penjaga, api unggun, jendela barak ───────── */
export const LANTERN = 0xffc070;
const { from, to } = inShot('ngendap');
lamps.glow(from, to, { at: flame, color: LANTERN, power: flicker(2.4, 3), reach: 7 });
lamps.glow(from, to, { at: [FIRE.x, 0.75, FIRE.z], color: 0xff9a48, power: flicker(4.6, 5, 0.3), reach: 9 });
lamps.glow(from, to, { at: [PANE.x - 0.5, PANE.y, PANE.z], color: 0xffb35c, power: 1.6, reach: 4.4 });
lamps.fill(from, to, { color: 0xb9c9ee, power: (t) => ([[ONE, LAMP], [TEN, ABOVE], [SHADOW, ALLEY], [PEEK, CROSS], [MUZZLE, WHO], [CALM, LEN]].some(([a, b]) => t >= S(a) - 0.5 && t < S(b) - 0.5) ? 0.55 : 0) });
