/** Pulang · 5. Rumah. Pintu yang terbuka sebelum ia sampai, satu botol yang akhirnya diminum, dan matahari di celah pintu. */
import * as T from 'three';
import { openBottle } from 'rigmo/assets/fieldProps';
import { ROOM } from 'rigmo/assets/farmhouse';
import { blanket } from 'rigmo/assets/homeProps';
import { kneelDown, kneeWalk, standUp } from 'rigmo/sim/acting/actions';
import { coverMouth, giveDrink, gripped, touchGently } from 'rigmo/sim/acting/care';
import { crumple, sprawled } from 'rigmo/sim/acting/floorwork';
import { breathe } from 'rigmo/sim/acting/idle';
import { before, flat, head } from 'rigmo/sim/acting/moves';
import { lie } from 'rigmo/sim/acting/postures';
import { travel } from 'rigmo/sim/acting/travel';
import { lampArm } from 'rigmo/studio/acting/handLamp';
import { MATTRESS } from 'rigmo/studio/acting/homeSet';
import { flicker } from 'rigmo/studio/acting/lamps';
import { snapCord } from 'rigmo/studio/acting/ropes';
import { lampu } from './kemah';
import { bottle, bunga, calm, cue, home, jack, kamar, lamps, lieCam, lieLamp, mood, on, plain, ramp, ROOM_AT, say, setapak, show, stage, v, vial, wife } from './panggung';
import { shine, soaked } from './tempat';

const FLOOR = ROOM_AT[1], P = kamar, k = (x: number, y: number, z: number) => v(...kamar(x, y, z)), way = (...l: Array<[number, number]>) => l.map(([x, z]): [number, number] => { const p = kamar(x, 0, z); return [p[0], p[2]]; });
/** Tempat ia akhirnya tergeletak: kepalanya ke pintu. Lampunya sudah berdiri di situ sejak ia berlutut. */
const BODY = { x: P(-0.58, 0, 0)[0], y: FLOOR, z: P(0, 0, -0.62)[2] }, LAMP = lieLamp(BODY);

/** Tempat ia berlutut: miring ke bantalnya, supaya kedua lengannya sampai ke kepala Bunga dan tidak menyenggol meja lampunya. */
const KNEEL = { z: -1.27, yaw: 108 };

/* ───────── Dari hutan ke pintunya. Satu perjalanan, tiga gambar. ───────── */
const HOME = 118, PORCH = 86, m0 = setapak.where(148.1, 1005.1).s;
show.shot('jendela', HOME, {
  setups: [{ f: 0, name: 'home', fstop: 6, shake: 0.007, cam: [{ f: 0, eye: calm((t) => setapak.at(Math.min(setapak.along(jack, t), m0 + 8) - 3.7, -0.75, 1.55), 16), at: calm((t) => setapak.at(setapak.along(jack, t) + 7, 0.3, 1.3).lerp(k(-1.2, 1.2, -2.4), 0.6), 16), mm: 34 }] }],
}, () => {});
show.shot('pintu', PORCH, {
  setups: [{ f: 0, name: 'she opens', fstop: 2.8, shake: 0.004, cam: [{ f: 0, eye: P(-0.98, 1.4, -4.5), at: P(-1.46, 1.3, -1.95), mm: 47, via: 'line' }, { f: PORCH, eye: P(-1.03, 1.4, -4.3) }] }],
}, () => {});

/** Sudut kamera di dalam, berurutan. */
const SEE = 142, TEAR = 220, DRINK = 284, WAIT = 476, WAKE = 540, LAUGH = 638, WET = 736, RIVER = 814, MARK = 896, STAY = 994, NO = 1060, GOLD = 1138, RISE = 1290, FALL = 1366, LEN = 1518;
const jam = (n: number) => show.find('rumah').f(n);
const pillow = (f: number, tight = 1) => ({ f, eye: P(-0.02 - 0.02 * tight, 0.98 - 0.02 * tight, -0.98), at: P(0.1, 0.63, -1.6), mm: 46 * tight }), beside = calm((t) => jack.headAt(t).add(v(0, -0.035, 0.11)), 14);
show.shot('rumah', LEN, {
  setups: [
    { f: 0, name: 'inside', fstop: 5.6, shake: 0, cam: [{ f: 0, eye: P(1.62, 1.5, 1.58), at: P(-0.5, 0.92, -1.35), mm: 25, via: 'line' }, { f: SEE, eye: P(1.5, 1.44, 1.4) }] },
    { f: SEE, name: 'Ayah di sini', fstop: 2.6, shake: 0.004, cam: [{ f: SEE, eye: P(1.24, 1.02, -1.7), at: beside, mm: 50, via: 'line' }, { f: TEAR, eye: P(1.14, 1.02, -1.68) }] },
    { f: TEAR, name: 'the bottle', fstop: 2.8, shake: 0.004, cam: [{ f: TEAR, eye: P(1.0, 1.1, -1.28), at: () => jack.part('chest', jam(TEAR + 26), [0, 0.03, 0.16]), mm: 37 }] },
    { f: DRINK, name: 'she drinks', fstop: 3.5, shake: 0.003, cam: [{ f: DRINK, eye: P(1.12, 1.24, -0.82), at: P(-0.1, 0.86, -1.55), mm: 38, via: 'line' }, { f: WAIT, eye: P(0.94, 1.15, -0.92) }] },
    { f: WAIT, name: 'waiting', fstop: 2.8, shake: 0.003, cam: [{ f: WAIT, eye: P(0.42, 1.12, -1.1), at: P(-0.95, 1.2, -1.0), mm: 40, focus: head(wife), via: 'line' }, { f: WAKE, eye: P(0.36, 1.12, -1.11), focus: head(wife) }] },
    { f: WAKE, name: 'Bunga', fstop: 2.8, shake: 0.003, cam: [{ ...pillow(WAKE), via: 'line' }, pillow(LAUGH, 1.06)] },
    { f: LAUGH, name: 'he laughs', fstop: 2.6, shake: 0.004, cam: [{ f: LAUGH, eye: P(1.2, 1.0, -1.68), at: beside, mm: 54, via: 'line' }, { f: WET, eye: P(1.08, 1.0, -1.66) }] },
    { f: WET, name: 'a wet sleeve', fstop: 3.2, shake: 0.003, cam: [{ f: WET, eye: P(0.64, 1.1, -0.6), at: P(0.0, 0.85, -1.5), mm: 38 }] },
    { f: RIVER, name: 'across the river', fstop: 3, shake: 0.004, cam: [{ f: RIVER, eye: P(1.16, 1.06, -1.72), at: P(-0.42, 1.18, -1.25), mm: 40, focus: head(jack), via: 'line' }, { f: MARK, eye: P(1.06, 1.06, -1.7), focus: head(jack) }] },
    { f: MARK, name: 'the mark', fstop: 2.6, shake: 0.003, cam: [{ f: MARK, eye: P(0.62, 1.2, -0.56), at: P(-0.4, 1.17, -1.18), mm: 33.5 }] },
    { f: STAY, name: 'don\'t go', fstop: 2.8, shake: 0.003, cam: [{ ...pillow(STAY, 1.04), via: 'line' }, pillow(NO, 1.1)] },
    { f: NO, name: 'I\'m here', fstop: 2.6, shake: 0.004, cam: [{ f: NO, eye: P(1.16, 1.0, -1.66), at: beside, mm: 56, via: 'line' }, { f: GOLD, eye: P(1.04, 1.0, -1.64) }] },
    { f: GOLD, name: 'the sun', fstop: 5, shake: 0.002, cam: [{ f: GOLD, eye: P(-0.08, 1.52, 1.74), at: P(0.24, 0.92, -1.75), mm: 26, via: 'line' }, { f: RISE, eye: P(-0.1, 1.46, 1.42) }] },
    { f: RISE, name: 'he stands', fstop: 4, shake: 0.004, cam: [{ f: RISE, eye: P(0.98, 1.24, -1.5), at: P(-0.72, 1.04, -0.92), mm: 27 }] },
    { f: FALL, name: 'the door', fstop: 3.6, shake: 0.004, cam: [{ f: FALL, eye: P(-2.02, 0.66, -1.12), at: (t) => jack.headAt(t).add(v(0, -0.2, -0.16)), mm: 25 }, { f: FALL + 56, eye: P(-2.0, 0.6, -1.16), at: (t) => jack.headAt(t).add(v(0, -0.2, -0.16)), mm: 25 }, { ...lieCam(FALL + 88, BODY), via: 'soft' }] },
  ],
}, (f) => {
  const A = f(-PORCH - HOME), D = f(-PORCH);
  /* ───────── Jack: dari hutan sampai lututnya di samping tempat tidur ───────── */
  const [x0, z0] = setapak.spot(m0), far = setapak.length - m0;
  jack.pose(A - 0.5, { ...flat, x: x0, z: z0, y: 0, yaw: setapak.yaw(m0) }, 1, 'cut').look(A - 0.5, 'takut.3', 1, { ...plain, mouthOpen: 0.2, browTiltL: 0.12, browTiltR: 0.12 }, 'cut').gaze(A - 0.5, () => k(-1.4, 1.2, -2), 0.4, 0.1).hand(A - 0.5, 'A', 'santai', 1, {}, 'cut');
  const run = travel(jack, A - 0.5, [...setapak.way(...Array.from({ length: 9 }, (_, i): [number, number] => [m0 + (far * i) / 8, 0])), ...way([-1.53, -3.3], [-1.53, -2.2], [-1.42, -1.72], [-0.94, KNEEL.z])], { tight: true, speed: (t) => 3.8 - 1.5 * ramp(f(-22), f(-6), t) - 1.0 * ramp(f(4), f(18), t), rolling: true, low: 0.26, sway: 1.4, swing: 0, floor: setapak.floor, turn: KNEEL.yaw, swivel: 260 });
  const BED = run.to - 7;
  stage.footsteps(jack, 'langkah rumput', A, f(-14), 0.7); stage.footsteps(jack, 'langkah kayu', f(-14), run.to, 0.8); soaked(A, D, 0.35); soaked(D, f(FALL), 0.8);
  jack.gaze(f(2), head(bunga), 0.9, 8);
  lampArm(jack, 'R', A - 0.5, BED + 14, { in: 0, out: 12 });
  jack.pin('L', A - 0.5, BED + 16, (t) => jack.part('chest', t, [0.02, -0.2, 0.205]), { space: 'world', in: 0, out: 14, by: 'palm' }).hand(A - 0.5, 'L', 'genggam', 1, { roll: 30, flex: 10 }, 'cut'); bottle.grab(A - 0.5, BED + 12, 'L', { off: [0, 0.085, 0.004], ease: 4 });
  const knelt = kneelDown(jack, BED, { first: 'R', drift: 0.24, low: 0.12, brace: false, slow: 0.86 }); knelt.knees.forEach((t, i) => cue(t, 'lutut kayu', 0.8 - 0.2 * i));
  // Lampunya diturunkan ke lantai di samping kanannya selagi lututnya turun.
  const SET = BED + 32, grip = () => LAMP.clone().add(v(0, 0.36, 0));
  jack.pin('R', SET - 14, SET + 4, grip, { in: 13, out: 12, by: 'palm', along: () => v(1, 0, 0) }).pose(SET - 16, { bend: 21, side: -20, twist: -16 }, 15, 'soft').pose(SET + 3, { side: 0, twist: 0, bend: 16, hp: -6 }, 16, 'soft').hand(SET + 3, 'R', 'santai', 8);
  lampu.stand(SET, 1e6, LAMP, 0, 3); cue(SET, 'lampu besi', 0.7);
  const near = kneeWalk(jack, knelt.to - 2, 0.23);
  // Telapaknya di dahinya: panasnya masih ada. Tangan itu tinggal di situ sampai gabusnya harus dicabut.
  const brow = (t: number) => bunga.part('head', t, [-0.03, 0.105, 0.195]);
  jack.pin('L', near.from + 4, f(TEAR + 34), brow, { space: 'world', in: 18, out: 12, by: 'palm' }).hand(near.from + 2, 'L', 'rata', 14, { roll: 60, flex: 12 }).look(near.from, 'sedih.1', 14, plain).pose(near.from + 6, { bend: 32, hp: -7 }, 20, 'soft');
  say(f(SEE + 14), 'j_disini', { nod: 0.3 }); jack.look(f(SEE + 8), 'sedih.1', 12, plain).look(f(SEE + 46), 'takut.3', 9, plain).pose(f(SEE + 60), { bend: 32, hp: -4 }, 14, 'soft');

  /* ───────── Obatnya ───────── */
  // Botolnya disentak dari kalungnya, gabusnya dicabut.
  const pull = snapCord(stage, jack, 'R', f(TEAR - 6), { lost: f(DRINK + 10), hold: f(DRINK + 40), to: [-0.17, -0.17, 0.34] }); vial.until = pull.snap;
  jack.gaze(f(TEAR - 12), before(jack, 0, -0.55, 0.5), 0.6, 10).look(f(TEAR - 4), 'kesal.1', 8, { ...plain, mouthOpen: 0, mouthCurve: 0, browTiltL: 0.4, browTiltR: 0.4 }); cue(pull.snap, 'tali kecil putus', 1);
  const T0 = f(DRINK - 2), GRIP = 0.08, model = openBottle(), mouth = (t: number) => pull.at(t).add(v(0, GRIP + 0.015, 0)), OPEN = f(TEAR + 38), DROP = OPEN + 13;
  jack.pin('L', OPEN - 14, T0 + 39, (t) => mouth(t).add(v(0.1, 0.12, 0.03).multiplyScalar(ramp(OPEN - 1, OPEN + 7, t))), { space: 'world', in: 12, out: 15, by: 'pinch' }).pose(OPEN - 22, { le: 66 }, 10, 'soft').pose(OPEN + 6, { le: 0 }, 16, 'soft').hand(OPEN - 14, 'L', 'cubit', 10).kick(OPEN, 'hp', -6, 2, 5); cue(OPEN, 'gabus', 1);
  const drink = giveDrink(jack, bunga, { neck: GRIP + 0.007, reach: T0 + 23, lift: T0 + 26, drink: T0 + 54, done: T0 + 108, lay: T0 + 140, sips: [T0 + 72, T0 + 86, T0 + 100] }), PUT = T0 + 158, rest = home.bed(-0.4, MATTRESS + 0.2, 0.24);
  [72, 86, 100].forEach((n) => cue(T0 + n, 'teguk', 0.8));
  jack.pin('R', PUT - 16, PUT + 2, () => rest.clone().add(v(0, 0.03, 0)), { in: 14, out: 14, by: 'palm', along: () => v(0, 0, -1), tool: true }).hand(PUT + 2, 'R', 'santai', 10);
  stage.add((set) => { set.add(model.o, model.cork); return (t) => {
    const on = t >= pull.snap; model.o.visible = on; model.cork.visible = on && t < f(LEN) + 1; if (!on) return;
    model.pour(1 - drink.sip(t), drink.tilt(t));
    if (t < PUT) { const g = gripped(jack, 'R', t, GRIP); model.o.position.copy(g.p); model.o.quaternion.copy(g.q); } else { model.o.position.copy(rest).y -= 0.004; model.o.quaternion.setFromEuler(new T.Euler(-Math.PI / 2, 0, 0.25)); }
    // Gabusnya: di lehernya, di jarinya, lalu jatuh ke selimut.
    if (t < OPEN) { model.cork.position.copy(model.o.position); model.cork.quaternion.copy(model.o.quaternion); } else { const p = jack.part('L', Math.min(t, DROP), [0, 0.02, 0.03]), fall = Math.max(0, t - DROP) / 24; p.y = Math.max(MATTRESS + FLOOR + 0.17, p.y - 4.9 * fall * fall); model.cork.position.copy(p); }
  }; });
  jack.pose(T0 - 6, { bend: 34, hp: -8 }, 22, 'soft').gaze(T0, head(bunga), 0.95, 8).look(T0 + 6, 'sedih.1', 12, plain).look(T0 + 100, 'takut.3', 14, plain).pose(PUT + 4, { bend: 20, hp: -6 }, 24, 'soft');
  jack.pin('L', T0 + 126, f(GOLD + 24), home.onQuilt(-0.3, -0.1, 0.02), { in: 22, out: 16, by: 'palm' }).hand(T0 + 126, 'L', 'santai', 16, { roll: 28, flex: 7, dev: 4 });

  /* ───────── Bunga ───────── */
  const hot = { ...plain, blush: 1 }, warm = { ...plain, blush: 0.45 }, pose = home.bed(-0.02, 0, -0.12);
  bunga.pose(A - 0.5, { x: pose.x, z: pose.z, yaw: 0, life: 0, ...lie(bunga, { on: FLOOR + MATTRESS, rise: 12 }) }, 1, 'cut').look(A - 0.5, 'tidur.1', 1, hot, 'cut').gaze(A - 0.5, null, 0, 0.1).hand(A - 0.5, 'A', 'santai', 1, { roll: 30 }, 'cut');
  bunga.pin('L', A - 0.5, f(GOLD + 34), home.onQuilt(0.17, -0.12), { in: 0, out: 10 }); breathe(bunga, A - 14, f(LEN) + 1, { rate: 15, deep: 1 });
  bunga.pose(T0 + 26, { bend: 40, hp: 6, hy: 25 }, 22, 'soft').look(T0 + 44, 'sedih.1', 12, { ...hot, eyeOpen: 0.4, lidL: 0.9, lidR: 0.9 }).look(T0 + 116, 'tidur.1', 14, hot).pose(T0 + 124, { bend: 17, hp: 0, hy: 0 }, 24, 'soft');
  // Kelopaknya bergerak dulu. Lalu matanya mencari siapa yang ada di situ.
  bunga.look(f(WAKE + 16), 'tidur.1', 5, { ...hot, browTiltL: 0.4, browTiltR: 0.4 }).look(f(WAKE + 26), 'sedih.1', 9, { ...hot, eyeOpen: 0.35, lidL: 0.95, lidR: 0.95 }).gaze(f(WAKE + 30), head(jack), 0.8, 14).look(f(WAKE + 40), 'polos.1', 12, { ...warm, eyeOpen: 0.7, lidL: 0.65, lidR: 0.65 });
  say(f(WAKE + 46), 'b_pagi', { nod: 0.3 });
  // Ujung jarinya di pipi ayahnya.
  const cheek = (t: number) => jack.part('head', t, [0.07, -0.075, 0.172]);
  touchGently(bunga, 'R', f(WET - 4), f(WET + 16), f(RIVER + 4), cheek, { stroke: [0, -0.03, 0], pace: 14 });
  bunga.gaze(f(WET - 2), head(jack), 0.9, 10).look(f(WET + 6), 'polos.1', 10, { ...warm, eyeOpen: 0.8 }); say(f(WET + 22), 'b_basah', { nod: 0.3 });
  bunga.look(f(STAY - 4), 'sedih.1', 12, { ...warm, eyeOpen: 0.85 }).gaze(f(STAY - 4), head(jack), 0.9, 10); say(f(STAY + 12), 'b_jangan', { nod: 0.35 });
  bunga.look(f(NO + 60), 'polos.2', 14, { ...warm, mouthCurve: 0.6 });
  // Cahaya di celah pintu. Ia yang melihatnya duluan, dan bangun bertumpu di kedua tangannya.
  const gap = () => k(-1.1, 0.95, -2.05);
  bunga.gaze(f(GOLD + 14), gap, 0.95, 10).look(f(GOLD + 18), 'sadar.3', 9, warm).pose(f(GOLD + 30), { bend: 52, hp: 4 }, 28, 'soft').look(f(GOLD + 44), 'polos.2', 14, { ...warm, mouthCurve: 0.9, spark: 0.5 });
  for (const s of ['L', 'R'] as const) bunga.pin(s, f(GOLD + 30), f(LEN + 2), home.onQuilt(s === 'L' ? 0.16 : -0.16, 0.02, 0.01), { in: 16, out: 12 }).hand(f(GOLD + 30), s, 'rata', 12, { flex: -30 });
  bunga.gaze(f(GOLD + 112), head(jack), 0.9, 12).gaze(f(RISE + 20), head(jack), 0.95, 8);

  /* ───────── Ia bangun ───────── */
  // Napasnya tertahan. Baru sesudah itu ia ketawa, dan air matanya jatuh bareng.
  jack.gaze(f(WAIT), head(bunga), 0.95, 10).look(f(WAKE + 30), 'sadar.3', 7, plain).look(f(LAUGH + 6), 'sadar.3', 4, { ...plain, tear: 0.2 }).look(f(LAUGH + 18), 'sedih.2', 8, { ...plain, tear: 0.65, mouthCurve: 0.2 }).look(f(LAUGH + 30), 'polos.2', 12, { ...plain, tear: 0.75, mouthCurve: 0.95, browTiltL: 0.8, browTiltR: 0.8 });
  for (const [t, a] of [[20, 1], [31, 0.8], [41, 0.7], [84, 0.5]] as const) jack.kick(f(LAUGH + t), 'bend', 4.5 * a, 2.1, 6).kick(f(LAUGH + t), 'hp', -6 * a, 2.1, 6);
  say(f(LAUGH + 50), 'j_bentar', { nod: 0.35 });
  jack.look(f(WET + 30), 'polos.2', 12, { ...plain, tear: 0.6, mouthCurve: 0.7, browTiltL: 0.7, browTiltR: 0.7 }).gaze(f(WET - 6), head(bunga), 0.95, 10).pose(f(WET - 14), { bend: 41, hp: 2 }, 18, 'soft').pose(f(RIVER + 2), { bend: 20, hp: -6 }, 16, 'soft');
  say(f(RIVER + 14), 'j_sungai', { nod: 0.4 }); jack.look(f(RIVER + 8), 'manis.1', 12, { ...plain, tear: 0.4, blush: 0, browTiltL: 0.6, browTiltR: 0.6 });

  /* ───────── Istrinya ───────── */
  const [px, pz] = home.door.stand('pull').at;
  wife.pose(A - 0.5, { ...flat, x: px, z: pz, y: FLOOR, yaw: home.door.stand('pull').yaw, bend: 3 }, 1, 'cut').look(A - 0.5, 'takut.3', 1, plain, 'cut').gaze(A - 0.5, null, 0, 0.1).hand(A - 0.5, 'A', 'santai', 1, {}, 'cut');
  const opens = home.door.draw(wife, D - 46, { wide: 88 }); cue(opens.turn - 2, 'gerendel', 0.8); cue(opens.turn + 3, 'pintu kamar', 0.8);
  const sill = travel(wife, opens.to - 8, way([-1.34, -1.72], [-1.5, -1.9]), { speed: 1.05, turn: 180, swing: 0.3, out: 8 }); stage.footsteps(wife, 'langkah kain', opens.to - 8, sill.to, 0.4);
  // Mula-mula hanya cahaya yang mendekat. Lalu mukanya.
  wife.gaze(D + 2, (t) => lampu.flame(t).add(v(0, 0.5, 0)), 0.7, 10).look(D + 10, 'takut.3', 10, plain).gaze(D + 26, head(jack), 0.9, 8).look(D + 28, 'sadar.3', 6, plain).kick(D + 29, 'bend', -5, 1.6, 9);
  coverMouth(wife, D + 33, f(1), { in: 9 }); wife.look(D + 40, 'sedih.2', 10, { ...plain, tear: 0.5 }).tremble(D + 40, f(20), 0.35, 9);
  // Ia mundur memberi jalan, tanpa melepas matanya. Lalu tangannya yang mendorong pintunya di belakang punggungnya. Tidak sampai rapat.
  const aside = travel(wife, f(-38), way([-1.7, -1.08]), { speed: 1.3, face: 176, swing: 0, turn: 60, out: 8 }); stage.footsteps(wife, 'langkah kain', f(-38), aside.to, 0.4);
  const shut = home.door.shut(wife, Math.max(aside.to, f(34)), 'behind', { ajar: 3.2, slow: 1.25 }); cue(shut.shut, 'pintu kamar', 0.5);
  wife.gaze(f(2), head(jack), 0.9, 8).gaze(f(60), head(bunga), 0.8, 14).look(f(70), 'sedih.1', 14, { ...plain, tear: 0.4 });
  const watch = travel(wife, shut.to + 4, way([-1.62, -0.5]), { speed: 0.8, turn: 106, swing: 0.2, out: 8 }); stage.footsteps(wife, 'langkah kain', watch.from, watch.to, 0.3); coverMouth(wife, f(DRINK + 30), f(WAKE + 60), { in: 20 });
  wife.gaze(f(WAIT + 10), head(bunga), 0.9, 10).look(f(WAIT + 20), 'takut.3', 16, { ...plain, tear: 0.5 }).look(f(WAKE + 52), 'sedih.2', 10, { ...plain, tear: 0.8, mouthCurve: 0.4 });
  const close = travel(wife, f(LAUGH + 82), way([-1.3, -0.44], [-0.86, -0.5], [-0.64, -0.92]), { speed: 0.85, swing: 0.2, turn: 152, out: 10 }); stage.footsteps(wife, 'langkah kain', close.from, close.to, 0.3);
  // Ujung jarinya di bekas tali itu. Ia tidak bertanya.
  const mark = (t: number) => jack.part('head', t, [-0.13, -0.175, 0.03]);
  touchGently(wife, 'L', f(RIVER + 66), f(MARK + 6), f(MARK + 66), mark, { stroke: [0, -0.012, 0.05], pace: 20 });
  wife.gaze(f(RIVER + 52), mark, 0.8, 12).look(f(RIVER + 60), 'takut.3', 14, { ...plain, tear: 0.4 }).pose(f(RIVER + 62), { bend: 13 }, 20, 'soft').look(f(MARK + 14), 'sedih.2', 14, { ...plain, tear: 0.7 }).gaze(f(MARK + 40), head(jack), 0.9, 10).pose(f(MARK + 72), { bend: 3 }, 16, 'soft');
  jack.kick(f(MARK + 7), 'hp', 3, 1.4, 8).look(f(MARK + 10), 'sedih.1', 8, { ...plain, tear: 0.4 }).gaze(f(MARK + 14), before(jack, 0.3, -0.7, 0.6), 0.5, 10).look(f(MARK + 24), 'telan.1', 5, plain).look(f(MARK + 34), 'sedih.1', 10, { ...plain, tear: 0.4 });
  // Tangannya menyusul di atas tangan istrinya.
  jack.pin('R', f(MARK + 30), f(MARK + 74), (t) => jack.part('chest', t, [-0.2, 0.06, 0.16]), { space: 'world', in: 16, out: 16, by: 'palm' }).pose(f(MARK + 30), { re: -45 }, 14, 'soft').pose(f(MARK + 60), { re: 0 }, 16, 'soft').hand(f(MARK + 30), 'R', 'rata', 14, { roll: 40, flex: 0 }).hand(f(MARK + 60), 'R', 'santai', 14).gaze(f(STAY - 8), head(bunga), 0.95, 10);
  jack.look(f(NO + 4), 'polos.2', 12, { ...plain, tear: 0.4, mouthCurve: 0.6, browTiltL: 0.8, browTiltR: 0.8 }); say(f(NO + 16), 'j_nggak', { nod: 0.4 }); jack.pose(f(NO + 14), { hp: -12 }, 8, 'soft').pose(f(NO + 24), { hp: -5, hr: 4 }, 12, 'soft');
  // Dari dekat tungku ia mengambil selimut kering buat Jack.
  const fetch = travel(wife, f(MARK + 92), way([-0.88, -0.46], [-0.6, 0.1], [0.45, 0.3], [0.98, 0.62]), { speed: 1.2, swing: 0.7, turn: 40, out: 8 }); stage.footsteps(wife, 'langkah kain', fetch.from, fetch.to, 0.4);
  wife.look(fetch.from, 'polos.1', 16, plain).gaze(fetch.from + 8, null, 0, 12);
  const back = travel(wife, f(GOLD + 6), way([1.24, -0.46]), { speed: 0.8, swing: 0, turn: 232, out: 10 }); wife.gaze(f(GOLD + 24), gap, 0.9, 14).look(f(GOLD + 30), 'polos.2', 16, { ...plain, mouthCurve: 0.5 }).gaze(f(GOLD + 120), head(jack), 0.8, 14); void back;

  /* ───────── Matahari di celah pintu ───────── */
  home.dawn.to(f(GOLD - 10), 0.35, 26, 'soft'); home.dawn.to(f(GOLD + 24), 1, 60, 'soft'); home.door.to(f(GOLD - 6), 0.155, 60, 'soft'); home.draught.to(f(GOLD), 0.5, 30, 'soft'); cue(f(GOLD + 2), 'burung pagi', 1);
  jack.gaze(f(GOLD + 30), gap, 0.95, 12).pose(f(GOLD + 28), { twist: 34, hp: 0, hr: 0 }, 18, 'soft').look(f(GOLD + 38), 'sadar.3', 9, plain).look(f(GOLD + 50), 'polos.2', 14, { ...plain, tear: 0.4, mouthCurve: 0.9, browTiltL: 0.7, browTiltR: 0.7 });
  say(f(GOLD + 50), 'j_matahari', { nod: 0.35 }); const word = (n: number) => on(f(GOLD + 50), 'j_matahari', n);
  jack.gaze(word(3) - 4, head(bunga), 0.95, 10).pose(word(3) - 4, { twist: 0 }, 14, 'soft');
  // Berdiri: satu tangan menekan tepi kasur. Terlalu cepat. Lantainya seperti bergeser.
  const UP = f(RISE - 16), edge = home.onQuilt(-0.42, 0.18, 0.0);
  jack.pose(UP, { bend: 0, hp: 0, hr: 0, A: [0.091, -0.989, 0.036] }, 20, 'soft'); const stood = standUp(jack, kneeWalk(jack, UP, -0.24, { slow: 0.8 }).to - 2, { first: 'L', back: true, slow: 0.95 });
  jack.pin('R', UP + 8, stood.to - 12, edge, { in: 12, out: 14, by: 'palm' }).hand(UP + 8, 'R', 'rata', 10, { flex: -40 }); cue(UP + 4, 'lutut kayu', 0.4);
  const sway = travel(jack, stood.to - 5, way([-0.84, -0.6], [-0.74, -0.2], [-0.71, 0.06]), { speed: 1.05, face: 186, sway: 3.2, low: 0.3, swing: 0.4, turn: 184, out: 6 }); stage.footsteps(jack, 'langkah kayu', sway.from, sway.to, 0.7);
  jack.look(stood.to - 2, 'takut.3', 9, { ...plain, eyeOpen: 0.6 }).gaze(stood.to - 4, gap, 0.6, 12).kick(stood.to + 6, 'hr', 9, 0.9, 20).kick(stood.to + 6, 'side', 6, 0.8, 22).pose(stood.to + 4, { hp: -16, bend: 10 }, 16, 'soft');
  const post = () => k(-0.24, 0.66, -0.37); jack.pin('R', sway.to - 14, sway.to + 16, post, { in: 12, out: 10, by: 'palm' }).hand(sway.to - 14, 'R', 'genggam', 9);
  // Tangannya lepas dari tiang tempat tidur, terulur ke gagang pintu.
  const LET = sway.to + 15, GO = LET + 17, REACH = () => k(-0.74, 1.0, -0.53);
  jack.pose(sway.to - 13, { bend: 22, side: -4 }, 12, 'soft').pose(sway.to + 9, { hp: 4, bend: 2, side: 0 }, 14, 'soft').look(sway.to + 4, 'polos.2', 12, { ...plain, eyeOpen: 0.7, mouthCurve: 0.5 }).gaze(sway.to + 2, gap, 0.95, 10).pin('R', LET, GO + 1, REACH, { in: 14, out: 0.5, by: 'palm' }).hand(LET, 'R', 'santai', 12, { roll: 24, flex: -4, spread: 7 });
  const down = crumple(jack, GO, { side: 'R', way: 180, reaching: REACH(), floor: () => FLOOR, into: sprawled({ ...BODY, way: 180, side: 'R' }) });
  cue(down.knees, 'lutut kayu', 1); cue(down.hits, 'badan kayu', 1); jack.look(GO - 1, 'sadar.3', 5, { ...plain, eyeOpen: 0.7 }).look(GO + 9, 'tidur.1', 10, plain).gaze(GO - 11, null, 0, 10).pose(GO - 9, { hp: 0, hr: 0, bend: 0, side: 0 }, 9, 'soft');
  // Selimut kering itu di kedua lengannya sampai ia melihat Jack jatuh.
  const cloth = blanket(), HOLD = f(NO + 60), LOSE = GO + 9;
  for (const s of ['L', 'R'] as const) wife.pin(s, HOLD - 14, LOSE - 2, (t) => wife.part('chest', t, [0.13 * (s === 'L' ? 1 : -1), -0.34, 0.24]), { space: 'world', in: 12, out: 8, by: 'palm' }).hand(HOLD - 14, s, 'santai', 10, { roll: -80, flex: -10 });
  stage.add((set) => { set.add(cloth); return (t) => { if (!(cloth.visible = t >= HOLD - 2 && t < f(LEN) + 1)) return; const q = Math.min(t, LOSE), p = wife.part('chest', q, [0, -0.315, 0.27]), fall = Math.max(0, t - LOSE) / 24; p.y = Math.max(FLOOR + 0.05, p.y - 4.9 * fall * fall); cloth.position.copy(p); cloth.quaternion.copy(wife.facing('chest', q)); }; });
  /* ───────── "Ayah?" ───────── */
  bunga.look(GO + 12, 'sadar.3', 7, warm).pose(GO + 14, { bend: 64, hp: 8 }, 14, 'soft'); say(f(LEN - 30), 'b_ayah', { nod: 0.3 });
  // Istrinya membawa selimut itu ke arahnya. Waktu ia terhuyung langkahnya terhenti sebentar, lalu ia melihat Jack senyum.
  const bring = travel(wife, f(RISE + 30), way([1.17, -0.08], [1.0, 0.14]), { speed: 0.95, swing: 0, turn: 238, out: 8 }); stage.footsteps(wife, 'langkah kain', bring.from, bring.to, 0.35);
  wife.gaze(bring.from, head(jack), 0.9, 10).look(stood.to + 12, 'takut.3', 9, plain).look(sway.to + 16, 'polos.2', 14, { ...plain, mouthCurve: 0.4 });
  // Lalu ia rebah. Istrinya sampai di sampingnya, berlutut, dan mengguncang pinggangnya.
  wife.look(GO + 8, 'takut.1', 6, plain).gaze(GO + 4, head(jack), 0.95, 6);
  const come = travel(wife, GO + 5, way([0.55, 0.42], [0.1, 0.47], [-0.18, 0.3], [-0.29, 0.0]), { speed: 2.5, swing: 0.6, out: 4 }), low = kneelDown(wife, come.to - 9, { first: 'R', brace: false, slow: 0.62 }), hold = low.to - 11; low.knees.forEach((t) => cue(t, 'lutut kayu', 0.45)); stage.footsteps(wife, 'langkah kain', come.from, come.to, 0.7);
  const shake = (t: number) => 0.016 * Math.sin((t - hold - 8) * 0.95) * ramp(hold + 8, hold + 12, t);
  wife.pose(come.to - 2, { bend: 69, hp: 8 }, 17, 'soft').pin('R', hold, f(LEN) + 1, (t) => jack.part('pelvis', t, [0.13, 0.1 + shake(t), -0.02]), { in: 9, out: 0, by: 'palm' }).pin('L', hold + 2, f(LEN) + 1, (t) => jack.part('pelvis', t, [0.13, -0.03 + shake(t), 0.05]), { in: 9, out: 0, by: 'palm' }).hand(hold, 'A', 'rata', 8, { flex: -14 });
  breathe(jack, A - 12, f(SEE), { rate: 34, deep: 1 }); breathe(jack, f(SEE), GO, { rate: 22, deep: 0.7 }); breathe(wife, A - 12, f(LEN) + 1, { rate: 17, deep: 0.5 });
  cue(A, 'malam hutan', 0.8); cue(f(0), 'kamar', 0.6);
  console.info(`rumah: tiba ${(BED - f(0)).toFixed(0)}, berlutut sampai ${(near.to - f(0)).toFixed(0)}, berdiri ${(stood.to - f(0)).toFixed(0)}, terhuyung ${(sway.to - f(0)).toFixed(0)}, jatuh ${(GO - f(0)).toFixed(0)}, lutut ${(down.knees - GO).toFixed(0)} pinggul ${(down.hits - GO).toFixed(0)} kepala ${(down.head - GO).toFixed(0)}`);
});

/* ───────── Cahaya. Di luar: lampunya mendekat, dan pintu yang membelah malam. Di dalam: lampu minyak, tungku, dan akhirnya matahari. ───────── */
{
  const s = show.find('rumah'), S = s.f, out = show.find('jendela').f(0) - 0.5, door = S(0) - 0.5, to = S(LEN) - 0.5, hand = (a: number, b: number, power: number, reach: number) => lamps.glow(a, b, { at: lampu.flame, color: 0xffb866, power: flicker(power, 3, 0.1), reach, decay: 1 });
  hand(out, door, 2.3, 10); hand(door, to, 1.3, 5);
  lamps.glow(out, to, { at: kamar(ROOM.stand.x - 0.02, 0.86, ROOM.stand.z + 0.24), color: 0xffc484, power: flicker(2.1, 2), reach: 4.8, decay: 0.9 });
  lamps.glow(out, to, { at: kamar(ROOM.stove.x - 0.36, 0.5, ROOM.stove.z - 0.16), color: 0xff8a42, power: flicker(1.3, 5, 0.3), reach: 4.4, decay: 0.9 });
  lamps.beam(out, door, { at: kamar(-1.0, 1.75, 0.9), aim: kamar(-1.55, 0.5, -3.6), color: 0xffb877, power: flicker(9, 9, 0.08), angle: 40, soft: 0.7, reach: 14, near: 0.5 });
  lamps.beam(door, to, { at: kamar(1.7, 1.9, 1.5), aim: kamar(-0.1, 0.8, -1.5), color: 0xffb877, power: flicker(7, 9, 0.08), angle: 38, soft: 0.8, reach: 9, near: 0.5 });
  lamps.fill(out, door, { color: 0x8fb0e6, power: 0.16, reach: 6 }); lamps.fill(door, to, { color: 0xffd9b0, power: (t) => 0.3 + 0.25 * home.dawn.at(t) });
  lamps.beam(S(GOLD - 12), to, home.sun(5));
  mood.spans.push({ from: out, to, fill: 0.14, day: 0 }); shine.push({ from: out, to: door, k: 0.22 }, { from: door, to, k: 0.5 });
}
