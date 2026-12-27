/** Semalam · 3. Rumah, malam. Senyum yang dilatih di depan pintu, satu bunga yang tersisa, dan satu janji. */
import * as T from 'three';
import { ROOM } from 'rigmo/assets/farmhouse';
import { compress } from 'rigmo/assets/homeProps';
import { single } from 'rigmo/sim/acting/framing';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { claspHands, kneelDown, kneeWalk, standUp } from 'rigmo/sim/acting/actions';
import { doing } from 'rigmo/sim/acting/doing';
import { lie, sit } from 'rigmo/sim/acting/postures';
import { calm } from 'rigmo/sim/acting/show';
import { travel } from 'rigmo/sim/acting/travel';
import { flicker } from 'rigmo/studio/acting/lamps';
import { inShot } from './gudang';
import { bed, cover, draught, EMPTY, fall, FLOWER, gust, homeDoor, LAND, MATTRESS, onQuilt, wilt } from './kamar';
import { palmCoin } from './koin';
import { bunga, captain, cue, guard, jack, kamar, lamps, leave, on, prop, ramp, recruit, ROOM_AT, say, sergeant, show, stage, v, wife } from './panggung';

/** Sudut kamera, berurutan. */
const MASK = 62, IN = 226, EYES = 346, PALM = 432, TURN = 496, CALL = 574, SMILE = 640, ONE = 742, BLOOM = 878, SEED = 962, WORRY = 1092, HOLD = 1206, ASK = 1354, HOOK = 1452, MORNING = 1546, TRUTH = 1694, EMPTIES = 1800, STOP = 1884, SWEAR = 2032, GO = 2168, PETAL = 2284, LEN = 2378;
const FLOOR = ROOM_AT[1], k = (x: number, y: number, z: number) => v(...kamar(x, y, z)), at0 = (x: number, z: number) => { const p = kamar(x, 0, z); return { x: p[0], z: p[2] }; }, way = (...l: Array<[number, number]>) => l.map(([x, z]): [number, number] => { const p = kamar(x, 0, z); return [p[0], p[2]]; });
const HIP = { x: ROOM.stool.x, z: ROOM.stool.z };
/** Duduk berputar di bangku: pinggulnya diam, kakinya yang berpindah. */
const turned = (yaw: number, back = 0.2) => { const a = (yaw * Math.PI) / 180; return { ...at0(HIP.x + Math.sin(a) * back, HIP.z + Math.cos(a) * back), yaw, ...sit(wife, { seat: 0.4, back, wide: 0.1 }) }; };
/** Tinggi pijakan: teras sedikit lebih rendah dari lantai kamar. */
const sill = ROOM_AT[2] + ROOM.z0, floorAt = (_x: number, z: number) => FLOOR - 0.05 * (1 - ramp(sill - 0.12, sill + 0.06, z));
/** Tempat koinnya diperlihatkan, dan tempat kedua kelingking bertemu. */
const SHOWN = k(-0.95, 1.02, -1.02), LINK = k(0.05, 0.84, -1.34);
const jam = (n: number) => show.find('rumah').f(n), P = kamar, near = { size: 'close', mm: 66 } as const;
/** Muka Bunga di bantal: kamera di atas selimut, sedikit dari sisi ayahnya. */
const pillowCam = (f: number, tight = 1) => { const a = P(-0.02 - 0.02 * tight, 0.98 - 0.02 * tight, -0.98), b = P(0.1, 0.63, -1.6); return { f, eye: a, at: b, mm: 46 * tight }; };

/** Muka Jack di sepertiga kanan gambar, istrinya di belakangnya di kiri. */
const beside = calm(head(jack), 14, [0.05, -0.03, 0.15]);
show.shot('rumah', LEN, {
  setups: [
    { f: 0, name: 'porch', fstop: 4, shake: 0, cam: [{ f: 0, eye: P(-0.15, 1.42, -5.7), at: P(-1.36, 1.24, -2.7), mm: 40 }] },
    { f: MASK, name: 'mask', fstop: 2.5, shake: 0.004, cam: [{ f: MASK, eye: P(-1.2, 1.5, -4.55), at: P(-1.46, 1.42, -2.75), mm: 46, via: 'line' }, { f: IN, eye: P(-1.21, 1.5, -4.4) }] },
    { f: IN, name: 'room', fstop: 5.6, shake: 0, cam: [{ f: IN, eye: P(1.62, 1.52, 1.62), at: P(-0.42, 1.0, -1.35), mm: 25 }] },
    { f: EYES, name: 'wife', fstop: 2.5, shake: 0.004, cam: [{ ...single(wife, jam, EYES + 10, { ...near, f: EYES, from: 16, x: 0.12 }), via: 'line' }, single(wife, jam, EYES + 10, { ...near, f: PALM, from: 16, x: 0.12, tight: 1.08 })] },
    { f: PALM, name: 'palm', fstop: 2.5, shake: 0.003, cam: [{ f: PALM, eye: P(-0.58, 1.3, -0.72), at: P(-0.95, 1.03, -1.03), mm: 56 }] },
    { f: TURN, name: 'she turns away', fstop: 3.5, shake: 0.003, cam: [{ f: TURN, eye: P(-0.9, 1.45, 0.62), at: P(0.62, 1.2, -0.82), mm: 40 }] },
    { f: CALL, name: 'Bunga', fstop: 2.8, shake: 0.003, cam: [pillowCam(CALL)] },
    { f: SMILE, name: 'smile', fstop: 2.5, shake: 0.004, cam: [{ f: SMILE, eye: P(0.52, 1.08, -1.04), at: (t) => jack.headAt(t).add(v(0.02, -0.2, 0)), mm: 27 }] },
    { f: ONE, name: 'father and daughter', fstop: 4, shake: 0, cam: [{ f: ONE, eye: P(-0.3, 1.78, -0.3), at: P(-0.08, 0.73, -1.62), mm: 36, via: 'line' }, { f: BLOOM, eye: P(-0.28, 1.73, -0.4) }] },
    { f: BLOOM, name: 'flower', fstop: 2.2, shake: 0.003, cam: [{ f: BLOOM, eye: P(-0.06, 0.85, -1.64), at: P(-0.47, 0.755, -1.87), mm: 48, via: 'line' }, { f: SEED, eye: P(-0.1, 0.84, -1.67) }] },
    { f: SEED, name: 'Jack', fstop: 2.5, shake: 0.004, cam: [{ f: SEED, eye: P(0.54, 0.95, -1.62), at: beside, mm: 36, via: 'line' }, { f: WORRY, eye: P(0.48, 0.95, -1.6) }] },
    { f: WORRY, name: 'Bunga worries', fstop: 2.8, shake: 0.003, cam: [{ ...pillowCam(WORRY, 1.05), via: 'line' }, pillowCam(HOLD, 1.13)] },
    { f: HOLD, name: 'Jack holds', fstop: 2.5, shake: 0.004, cam: [{ f: HOLD, eye: P(0.53, 0.95, -1.62), at: beside, mm: 36, via: 'line' }, { f: ASK, eye: P(0.46, 0.96, -1.6) }] },
    { f: ASK, name: 'little finger', fstop: 3.2, shake: 0.003, cam: [{ f: ASK, eye: P(0.36, 1.3, -0.47), at: P(-0.09, 0.93, -1.5), mm: 30 }] },
    { f: HOOK, name: 'promise', fstop: 2.8, shake: 0.002, cam: [{ f: HOOK, eye: P(0.09, 0.98, -0.76), at: P(0.06, 0.85, -1.34), mm: 56, via: 'line' }, { f: MORNING, eye: P(0.085, 0.975, -0.8) }] },
    { f: MORNING, name: 'morning', fstop: 3.5, shake: 0.003, cam: [{ f: MORNING, eye: P(0.74, 1.2, -0.5), at: P(-0.24, 0.86, -1.42), mm: 31, via: 'line' }, { f: TRUTH, eye: P(0.67, 1.17, -0.57) }] },
    { f: TRUTH, name: 'truth', fstop: 3.5, shake: 0.004, cam: [{ f: TRUTH, eye: P(0.46, 1.05, -1.86), at: P(-0.49, 1.13, -1.04), mm: 39, focus: head(jack), via: 'line' }, { f: EMPTIES, eye: P(0.42, 1.05, -1.83), focus: head(jack) }] },
    { f: EMPTIES, name: 'empty bottles', fstop: 2.8, shake: 0.003, cam: [{ f: EMPTIES, eye: P(0.3, 1.0, -1.86), at: P(-0.5, 0.92, -1.52), mm: 23, focus: () => v(...EMPTY) }, { f: EMPTIES + 18, at: (t) => v(...P(-0.5, 0.92, -1.52)).lerp(jack.headAt(t).add(v(0, -0.08, 0)), ramp(jam(EMPTIES + 14), jam(EMPTIES + 56), t)), focus: head(jack), via: 'soft' }] },
    { f: STOP, name: 'her hand', fstop: 3.5, shake: 0.004, cam: [{ f: STOP, eye: P(0.62, 1.42, -0.6), at: P(-1.12, 1.24, -1.12), mm: 34 }] },
    { f: SWEAR, name: 'resolve', fstop: 2.5, shake: 0.004, cam: [{ f: SWEAR, eye: P(0.36, 1.54, -1.2), at: P(-1.2, 1.46, -1.3), mm: 38, via: 'line' }, { f: GO, eye: P(0.29, 1.54, -1.21) }] },
    { f: GO, name: 'gone', fstop: 5.6, shake: 0, cam: [{ f: GO, eye: P(1.7, 1.5, -0.1), at: P(-1.1, 1.05, -1.6), mm: 32 }] },
    { f: PETAL, name: 'petal', fstop: 2.5, shake: 0.003, cam: [{ f: PETAL, eye: P(0.08, 0.95, -1.42), at: P(-0.42, 0.72, -1.83), mm: 56, via: 'line' }, { f: LEN, at: P(-0.39, 0.62, -1.8) }] },
  ],
}, (f) => {
  leave(f(-0.5), captain, sergeant, recruit, guard);
  const word = (t: number, id: Parameters<typeof on>[1], n: number) => on(f(t), id, n);

  /* ───────── Di depan pintu ───────── */
  const [px, pz] = homeDoor.stand('push').at;
  jack.pose(f(-0.5), { ...flat, x: px, z: pz, y: FLOOR - 0.05, yaw: 0, bend: 5, hp: -14 }, 1, 'cut').look(f(-0.5), 'sedih.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1).hand(f(-0.5), 'R', 'kepal', 1, {}, 'cut');
  jack.pin('L', f(-0.5), f(44), (t) => homeDoor.handle(t, -1).add(v(0, 0.012, 0)), { in: 0, out: 16, by: 'palm' }).hand(f(-0.5), 'L', 'genggam', 1, { roll: 62, flex: 6 }, 'cut');
  // Dari dalam, batuk kecil. Tangannya lepas dari gerendel.
  cue(f(24), 'batuk jauh', 0.8);
  jack.gaze(f(27), () => k(-1.4, 1.3, -2.1), 0.3, 6).look(f(28), 'sadar.3', 7).pose(f(27), { hp: 2, bend: 3 }, 9, 'soft').look(f(42), 'sedih.1', 9).hand(f(38), 'L', 'santai', 14);
  // Berbalik memunggungi pintu, supaya tidak ada yang melihat mukanya.
  const away = travel(jack, f(46), [], { turn: 172, swing: 0, out: 8 });
  jack.gaze(f(47), null, 0, 12).pose(away.to - 14, { hp: -10, bend: 9 }, 18, 'soft');
  const face = (t: number) => jack.headAt(t).add(v(0.03, -0.03, -0.236)), wipe = (t: number) => { const u = ramp(f(MASK + 26), f(MASK + 44), t), w = ramp(f(MASK + 44), f(MASK + 52), t); return face(t).add(v(0, 0.05 - 0.17 * u, -0.012 - 0.05 * w)); };
  jack.pin('L', f(MASK + 2), f(MASK + 54), wipe, { in: 24, out: 18, by: 'palm' }).pose(f(MASK + 2), { le: 55 }, 14, 'soft').pose(f(MASK + 58), { le: 0 }, 14, 'soft').hand(f(MASK + 3), 'L', 'rata', 18, { roll: -30, flex: 32, spread: 4, i1: 14, m1: 15, r1: 16, p1: 20 }).look(f(MASK + 24), 'telan.1', 5).hand(f(MASK + 54), 'L', 'santai', 14);
  jack.pose(f(MASK + 50), { hp: 1, bend: 4 }, 16, 'soft').look(f(MASK + 48), 'tenang', 8).gaze(f(MASK + 50), () => k(-1.3, 1.45, -7), 0.3, 10);
  // Senyum pertama tidak jadi. Yang kedua dipaksa tinggal.
  jack.look(f(MASK + 64), 'polos.2', 9).look(f(MASK + 82), 'sedih.1', 11).pose(f(MASK + 80), { hp: -9 }, 14, 'soft').pose(f(MASK + 100), { hp: 2, bend: 1 }, 18, 'soft').look(f(MASK + 104), 'tenang', 7).look(f(MASK + 114), 'polos.2', 12, { mouthCurve: 0.7 }).pose(f(MASK + 130), { hp: -4 }, 6, 'soft').pose(f(MASK + 137), { hp: 1 }, 8, 'soft');
  jack.gaze(f(MASK + 114), () => k(-1.42, 1.2, -1.95), 0.6, 14);
  travel(jack, f(MASK + 122), [], { turn: 360, swivel: 230, swing: 0, out: 6 });

  /* ───────── Masuk. Istrinya melihat tangannya lebih dulu dari mukanya. ───────── */
  draught.to(f(IN), 0.8, 12, 'soft'); draught.to(f(IN + 58), 0.12, 34, 'soft'); gust.to(f(IN), 0.6, 10, 'soft'); gust.to(f(IN + 54), 0, 16, 'soft');
  // Gagangnya diputar dan daunnya didorong. Sesudah lewat, tangannya sendiri yang menutupnya di belakang punggung.
  const j = doing(stage, jack, f(IN - 15), { steps: 'langkah kayu', loud: 0.5 });
  j.push(homeDoor, { to: way([-1.28, -1.13]), walk: { floor: floorAt, turn: 66 } });
  const shut = homeDoor.shut(jack, j.when.through - 10, 'behind');
  cue(j.when.open - 3, 'gerendel', 1); cue(j.when.open + 2, 'pintu kamar', 0.7); cue(shut.shut, 'gerendel', 0.6);
  jack.gaze(f(IN + 4), head(bunga), 0.7, 12).gaze(f(IN + 40), head(wife), 0.7, 14).look(f(IN + 46), 'tenang', 12).look(f(EYES + 30), 'takut.3', 14, { sweat: 0 });
  // Kepalannya terangkat dan terbuka. Cuma koin itu.
  jack.pin('R', f(PALM - 22), f(TURN + 20), () => SHOWN, { in: 18, out: 18, by: 'palm' }).pose(f(PALM - 24), { re: -20 }, 14, 'soft').hand(f(PALM - 22), 'R', 'kepal', 12, { roll: -86, flex: 14 }).hand(f(PALM + 12), 'R', 'buka', 20, { roll: -86, flex: 6, spread: 3, i1: 8, m1: 8, r1: 10, p1: 12 });
  palmCoin(jack, 'R', f(PALM - 10), f(TURN + 10));
  jack.gaze(f(PALM + 2), () => SHOWN, 0.6, 12).look(f(PALM + 10), 'sedih.1', 12).hand(f(TURN + 4), 'R', 'kepal', 14, { roll: -50, flex: 6 }).gaze(f(TURN + 6), head(wife), 0.7, 12);

  /* ───────── Istri ───────── */
  wife.pose(f(-0.5), { ...flat, ...turned(-104), y: FLOOR, bend: 43, twist: 22, hp: -4, L: [0.1, -0.6, 0.5], R: [0.14, -0.26, 0.46] }, 1, 'cut').look(f(-0.5), 'sedih.1', 1, {}, 'cut').gaze(f(-0.5), head(bunga), 0.7, 0.1);
  const brow = (t: number) => stage.inSet(bunga.part('head', t, [-0.03, 0.105, 0.17]));
  wife.pin('R', f(-0.5), f(IN + 18), brow, { in: 0, out: 20, by: 'palm' }).hand(f(-0.5), 'R', 'rata', 1, { roll: 60, flex: 12 }, 'cut').hand(f(IN + 14), 'R', 'santai', 14);
  wife.gaze(f(IN + 2), () => k(-1.5, 1.3, -2.0), 0.9, 8).look(f(IN + 6), 'sadar.3', 9).gaze(f(IN + 16), head(jack), 0.9, 10);
  const up = f(IN + 26);
  wife.pose(up - 4, { twist: 0, hp: 0, bend: 0, A: [0.091, -0.989, 0.036] }, 18, 'soft');
  doing(stage, wife, up).getUp({ slow: 1.5 }).face(-84);
  wife.look(f(IN + 44), 'polos.1', 12);
  // Mukanya, lalu tangannya yang mengepal, lalu mukanya lagi.
  wife.gaze(f(EYES + 26), () => SHOWN.clone().add(v(0, -0.12, 0)), 0.45, 12).look(f(EYES + 40), 'takut.3', 14, { sweat: 0 }).gaze(f(EYES + 66), head(jack), 0.6, 12).gaze(f(PALM + 6), () => SHOWN, 0.6, 10).look(f(PALM + 30), 'sedih.1', 14);
  wife.look(f(TURN + 6), 'telan.1', 9).pose(f(TURN + 4), { hp: -12, bend: 9 }, 20, 'soft').gaze(f(TURN + 8), null, 0, 12);
  const hide = travel(wife, f(TURN + 26), way([0.95, -0.5], [1.12, 0.02]), { speed: 0.75, swing: 0.3, turn: 52, out: 10 });
  stage.footsteps(wife, 'langkah kain', f(TURN + 26), hide.to, 0.4);
  wife.look(f(TURN + 40), 'sedih.2', 16, { tear: 0.5 }).pin('R', f(TURN + 52), f(ONE - 10), (t) => wife.headAt(t).add(v(0.1, -0.13, 0.17)), { in: 18, out: 18, by: 'palm' }).hand(f(TURN + 50), 'R', 'cengkeram', 14, { roll: 0, flex: 26 });
  // Diam-diam ia berpindah ke dekat pintu, di belakang Jack.
  wife.gaze(f(ONE + 20), head(bunga), 0.8, 16).look(f(ONE + 24), 'sedih.1', 16).pose(f(ONE + 10), { hp: 0, bend: 5 }, 24, 'soft').hand(f(ONE), 'A', 'santai', 14);
  const behind = travel(wife, f(SEED - 10), way([0.6, 0.55], [-0.3, 0.64], [-0.74, 0.36], [-0.74, 0.0]), { speed: 0.6, swing: 0.3, turn: 160, out: 10 });
  stage.footsteps(wife, 'langkah kain', f(SEED - 10), behind.to, 0.25);
  wife.gaze(f(MORNING - 60), head(bunga), 0.5, 16).pose(f(MORNING - 40), { hp: -5 }, 24, 'soft');
  claspHands(wife, f(MORNING - 40), f(EMPTIES + 46), { wring: 1, in: 22 });

  /* ───────── Bunga ───────── */
  const hot = { blush: 1, sweat: 0.4 }, pillow = bed(0.04, 0, -0.12);
  bunga.pose(f(-0.5), { x: pillow.x, z: pillow.z, yaw: 0, life: 0, ...lie(bunga, { on: FLOOR + MATTRESS, rise: 12 }) }, 1, 'cut').look(f(-0.5), 'tidur.1', 1, { ...hot }, 'cut').gaze(f(-0.5), null, 0, 0.1);
  bunga.pin('L', f(-1), f(LEN) + 1, onQuilt(0.17, -0.12), { in: 0, out: 0 }).hand(f(-0.5), 'A', 'santai', 1, { roll: 30 }, 'cut');
  // Tubuhnya diam di kasur. Yang bernapas hanya dadanya, pelan, dan selimutnya terangkat oleh dada itu.
  breathe(bunga, f(-14), f(LEN) + 1, { rate: 15, deep: 1 });
  bunga.look(f(CALL + 2), 'sedih.1', 12, { ...hot, eyeOpen: 0.55, lidL: 0.8, lidR: 0.8 }).gaze(f(CALL + 6), head(jack), 0.8, 16);
  say(f(CALL + 24), 'b_ayah', { nod: 0.3 });
  bunga.look(f(CALL + 46), 'polos.1', 12, { ...hot, eyeOpen: 0.75, lidL: 0.6, lidR: 0.6 });
  say(f(ONE + 34), 'b_satu', { nod: 0.3 });
  bunga.gaze(f(ONE + 24), () => v(...FLOWER), 0.8, 14).look(f(ONE + 30), 'sedih.1', 12, { ...hot, eyeOpen: 0.75 }).gaze(f(ONE + 100), head(jack), 0.7, 12).look(f(SEED + 60), 'polos.1', 16, { ...hot, spark: 0.3 });
  bunga.look(f(WORRY + 4), 'polos.2', 12, { ...hot, eyeOpen: 0.8 }).gaze(f(WORRY + 30), () => v(...FLOWER), 0.7, 12).look(f(WORRY + 40), 'sedih.1', 14, { ...hot, eyeOpen: 0.8 }).gaze(f(WORRY + 62), head(jack), 0.8, 12);
  say(f(WORRY + 58), 'b_gugur', { nod: 0.3 });
  // Tangannya keluar dari selimut, kelingkingnya terbuka.
  say(f(ASK + 20), 'b_janji', { nod: 0.3 });
  const mine = (t: number) => LINK.clone().add(v(0.004, 0.003 * Math.sin(t * 0.21) - 0.3 * (1 - ramp(f(ASK + 34), f(ASK + 62), t)), 0.03 * (1 - ramp(f(ASK + 34), f(ASK + 62), t))));
  bunga.look(f(ASK + 14), 'polos.1', 10, { ...hot, spark: 0.4 }).pin('R', f(ASK + 24), f(MORNING + 112), mine, { in: 20, out: 26, by: 'little' }).pose(f(ASK + 22), { re: -60 }, 14, 'soft').hand(f(ASK + 22), 'R', 'kelingking', 16, { roll: 91, flex: -15, dev: -22 }).hand(f(HOOK + 26), 'R', 'berjanji', 12, { roll: 91, flex: -15, dev: -22 }).look(f(HOOK + 30), 'polos.2', 14, { ...hot, spark: 0.5 });
  // Matanya makin berat. Tangannya lepas sendiri.
  bunga.look(f(MORNING + 56), 'polos.2', 18, { ...hot, eyeOpen: 0.55, lidL: 0.85, lidR: 0.85 }).look(f(MORNING + 88), 'tidur.1', 18, { ...hot, mouthCurve: 0.25 }).hand(f(MORNING + 96), 'R', 'santai', 20, { roll: 30 }).gaze(f(MORNING + 90), null, 0, 16).pose(f(MORNING + 92), { hr: -7 }, 26, 'soft');
  cover.up.to(f(TRUTH - 20), 0.06, 16, 'soft');
  prop(compress, (t) => (t < f(-1) || t > f(LEN) + 1 ? null : { p: bunga.part('head', t, [0.0, 0.098, 0.148]), q: bunga.facing('head', t).multiply(new T.Quaternion().setFromEuler(new T.Euler(-0.5, 0, 0.05))) }));

  /* ───────── Ayah dan anak ───────── */
  // Senyum yang tadi dilatih di depan pintu.
  jack.gaze(f(CALL + 26), head(bunga), 0.95, 8).look(f(CALL + 30), 'sadar.3', 6);
  jack.look(f(SMILE + 8), 'polos.2', 12, { mouthCurve: 0.7, browTiltL: 0.5, browTiltR: 0.5 });
  const come = doing(stage, jack, f(SMILE - 34), { steps: 'langkah kayu', loud: 0.35 }).go(way([-1.06, -1.09], [-0.94, -1.16]), { speed: 0.8, swing: 0.4, turn: 96, eyes: null });
  const down = come.t - 1, knelt = kneelDown(jack, down, { first: 'R', drift: 0.24, low: 0.12, brace: false });
  jack.pose(down + 10, { bend: 16, hp: -6, L: [0.1, -0.5, 0.56], R: [0.18, -0.5, 0.56] }, 24, 'soft'); knelt.knees.forEach((t, i) => cue(t, 'lutut', 0.6 - 0.15 * i));
  // Mendekat ke tempat tidurnya dengan lututnya.
  kneeWalk(jack, knelt.to - 2, 0.23);
  say(f(SMILE + 56), 'j_disini', { nod: 0.3 });
  // Tangan kirinya di selimut, di atas perut Bunga.
  jack.pin('L', down + 14, f(EMPTIES + 28), onQuilt(-0.36, -0.02, 0.02), { in: 20, out: 14, by: 'palm' }).hand(down + 12, 'L', 'santai', 16, { roll: 28, flex: 7, dev: 4 }).pose(down + 14, { le: 14 }, 14, 'soft');
  jack.gaze(f(ONE + 40), () => v(...FLOWER), 0.8, 14).look(f(ONE + 44), 'sedih.1', 14).gaze(f(BLOOM + 40), head(bunga), 0.9, 14).look(f(BLOOM + 44), 'polos.2', 14, { mouthCurve: 0.5, browTiltL: 0.7, browTiltR: 0.7 });
  say(f(BLOOM + 34), 'j_cukup', { nod: 0.3 }); say(f(SEED + 14), 'j_kebun', { nod: 0.35 });
  jack.pose(word(SEED + 14, 'j_kebun', 1), { hr: 5, hp: -3 }, 16, 'soft').pose(word(SEED + 14, 'j_kebun', 4), { hr: -3, hp: -7 }, 18, 'soft').look(word(SEED + 14, 'j_kebun', 5), 'manis.1', 14, { blush: 0, spark: 0.4 });
  // "Kalau yang ini gugur?" Dua detik ia tidak punya jawaban.
  jack.look(f(HOLD - 6), 'sadar.3', 8).gaze(f(HOLD + 14), () => v(...FLOWER), 0.55, 12).look(f(HOLD + 26), 'sedih.2', 16, { tear: 0.35 }).look(f(HOLD + 50), 'telan.1', 5).look(f(HOLD + 58), 'sedih.1', 8).gaze(f(HOLD + 56), head(bunga), 0.9, 12);
  say(f(HOLD + 72), 'j_nggak', { nod: 0.4 }); say(f(HOLD + 108), 'j_jaga', { nod: 0.4 });
  jack.look(f(HOLD + 68), 'kesal.1', 10, { mouthCurve: 0, browTiltL: 0.4, browTiltR: 0.4 }).pose(f(HOLD + 72), { hp: -12 }, 7, 'soft').pose(f(HOLD + 80), { hp: -6 }, 9, 'soft').look(f(HOLD + 112), 'polos.2', 14, { mouthCurve: 0.45, browTiltL: 0.8, browTiltR: 0.8 });
  const his = (t: number) => { const u = 1 - ramp(f(HOOK - 14), f(HOOK + 22), t); return LINK.clone().add(v(-0.004 - 0.19 * u, 0.003 * Math.sin(t * 0.21) - 0.1 * u, 0.13 * u)); };
  jack.pin('R', f(HOOK - 26), f(MORNING + 118), his, { in: 16, out: 24, by: 'little' }).pose(f(HOOK - 26), { re: 30 }, 14, 'soft').hand(f(HOOK - 26), 'R', 'kelingking', 14, { roll: -58, flex: -33, dev: -17 }).hand(f(HOOK + 22), 'R', 'berjanji', 12, { roll: -58, flex: -33, dev: -17 });
  jack.pose(f(ASK + 40), { bend: 3, hp: -8 }, 26, 'soft').gaze(f(ASK + 60), () => LINK, 0.6, 12).look(f(ASK + 66), 'manis.1', 14, { blush: 0, spark: 0.5, browTiltL: 0.6, browTiltR: 0.6 }).gaze(f(HOOK + 44), head(bunga), 0.9, 12);
  say(f(HOOK + 46), 'j_janji', { nod: 0.4 }); say(f(MORNING + 12), 'j_matahari', { nod: 0.3 });
  jack.pose(word(MORNING + 12, 'j_matahari', 2), { hr: 4 }, 16, 'soft').hand(f(MORNING + 112), 'R', 'santai', 18, { roll: 20 }).gaze(f(MORNING + 108), head(bunga), 0.95, 12).look(f(MORNING + 120), 'polos.2', 16, { mouthCurve: 0.3, browTiltL: 0.8, browTiltR: 0.8 });
  // Dari belakangnya: "Dia nggak akan sampai pagi, Jack." Senyumnya habis.
  say(f(TRUTH + 14), 'i_pagi', { nod: 0.3 });
  wife.look(f(TRUTH + 4), 'sedih.2', 12, { tear: 0.6 });
  jack.look(word(TRUTH + 14, 'i_pagi', 4), 'sedih.1', 16).gaze(word(TRUTH + 14, 'i_pagi', 4) - 4, () => k(0.3, 0.74, -1.0), 0.4, 16).look(f(TRUTH + 72), 'sedih.2', 18, { tear: 0.6 }).gaze(f(TRUTH + 88), () => v(...EMPTY), 0.8, 14);
  jack.look(f(EMPTIES + 20), 'kesal.1', 14, { mouthOpen: 0 });

  /* ───────── "Jangan." ───────── */
  const rise = f(EMPTIES + 22);
  jack.pose(rise, { bend: 0, hp: 0, hr: 0, side: 0, A: [0.091, -0.989, 0.036], le: 0, re: 0 }, 22, 'soft').hand(rise, 'A', 'kepal', 12); cue(rise + 3, 'lutut', 0.4);
  // Berdiri di sisi gagangnya, di luar sapuan daunnya.
  const [dx, dz] = homeDoor.stand('pull').at, leaveBed = travel(jack, standUp(jack, kneeWalk(jack, rise, -0.24).to - 2, { first: 'L', back: true }).to - 3, [[dx - 0.12, dz + 0.3], [dx, dz]], { speed: 1.0, swing: 0.4, turn: 180, out: 6 });
  stage.footsteps(jack, 'langkah kayu', leaveBed.from, leaveBed.to, 0.5);
  jack.gaze(rise + 20, () => k(-1.5, 1.2, -2.1), 0.7, 12);
  // Tangannya menahan lengan Jack dari belakang.
  const grab = f(STOP + 30), sleeve = (t: number) => jack.part('R', t, [-0.02, 0.035, -0.2]);
  const chase = travel(wife, grab - 32, way([-0.99, -1.02]), { speed: 1.3, swing: 0.2, out: 6 });
  stage.footsteps(wife, 'langkah kain', grab - 24, chase.to, 0.5);
  wife.gaze(f(EMPTIES + 30), head(jack), 0.9, 12).look(f(STOP + 6), 'takut.1', 10, { sweat: 0 }).pin('R', grab, f(GO + 36), sleeve, { space: 'world', in: 12, out: 14, by: 'palm' }).hand(grab, 'R', 'genggam', 12, { roll: 40, flex: 10 }).pose(grab - 4, { bend: 18, twist: 12 }, 16, 'soft').pose(grab + 26, { bend: 10, twist: 30 }, 24, 'soft').pose(f(STOP + 98), { bend: 3 }, 22, 'soft').pose(f(GO + 38), { twist: 0 }, 22, 'soft');
  // Waktu ia berbalik, istrinya mundur setengah langkah. Lengan bajunya tidak dilepas.
  doing(stage, wife, f(STOP + 100), { steps: 'langkah kain', loud: 0.3 }).step({ way: 180, far: 0.16 });
  cue(grab + 10, 'kain', 0.7);
  jack.look(grab + 12, 'sadar.3', 7).kick(grab + 12, 'ox', 0.02, 2, 9).gaze(grab + 18, () => k(-1.3, 1.1, -2.1), 0.4, 10).look(grab + 24, 'sedih.1', 12).pose(grab + 16, { hp: -8 }, 18, 'soft');
  say(f(STOP + 56), 'i_jangan', { nod: 0.4 }); say(f(STOP + 84), 'i_bunuh', { nod: 0.4 });
  wife.look(f(STOP + 50), 'sakit.4', 12, { tear: 0.5 }).pose(f(STOP + 80), { hr: -5, hp: 3 }, 14, 'soft');
  // Ia berbalik separuh. Matanya ke istrinya, lalu ke Bunga.
  travel(jack, f(STOP + 104), [], { turn: 84, swivel: 95, swing: 0, out: 10 });
  jack.pose(f(STOP + 108), { hp: 0 }, 22, 'soft').gaze(f(STOP + 108), head(wife), 0.9, 16).look(f(STOP + 120), 'sedih.1', 14);
  say(f(SWEAR + 18), 'j_diam', { nod: 0.3 });
  jack.look(f(SWEAR + 6), 'takut.3', 12, { sweat: 0 }).gaze(word(SWEAR + 18, 'j_diam', 5) - 8, head(bunga), 0.7, 16).look(word(SWEAR + 18, 'j_diam', 5), 'sedih.2', 14, { tear: 0.6 }).gaze(f(GO - 26), head(wife), 0.8, 12);
  wife.look(f(SWEAR + 110), 'sedih.2', 14, { tear: 0.7 });
  // Tangannya sendiri yang melepas jari-jari istrinya.
  jack.pin('L', f(GO - 8), f(GO + 21), (t) => stage.inSet(jack.part('chest', t, [-0.2, -0.4, 0.04])), { in: 11, out: 13, by: 'palm' }).hand(f(GO - 9), 'L', 'genggam', 11, { roll: 40 }).hand(f(GO + 12), 'L', 'santai', 8);
  jack.gaze(f(GO + 28), null, 0, 10).look(f(GO + 30), 'kesal.1', 10, { mouthOpen: 0 });
  wife.hand(f(GO + 24), 'R', 'buka', 12, { spread: 4 }).pin('R', f(GO + 36), f(PETAL + 20), (t) => wife.headAt(t).add(v(-0.1, -0.36, -0.42)), { in: 14, out: 30, by: 'palm' }).pose(f(GO + 70), { bend: 5, hp: -6 }, 26, 'soft');
  // Menarik gagangnya, lewat, dan menariknya tertutup dari luar tanpa menoleh.
  const g = doing(stage, jack, f(GO + 20)).face(180, { swivel: 230, swing: 0 }).wait(5).pull(homeDoor, { to: way([-1.6, -6.5]), walk: { floor: floorAt, speed: 1.5, until: f(LEN) - 1 } }), OPEN = g.when.open;
  stage.footsteps(jack, 'langkah kayu', OPEN, g.when.shut + 10, 0.6); cue(OPEN - 3, 'gerendel', 0.9); cue(OPEN + 2, 'pintu kamar', 0.7); cue(g.when.shut, 'gerendel', 0.8);
  draught.to(OPEN + 4, 0.95, 9, 'soft'); draught.to(f(PETAL + 20), 0.12, 40, 'soft'); gust.to(OPEN + 4, 0.8, 8, 'soft'); gust.to(f(PETAL + 22), 0, 22, 'soft'); wilt.to(OPEN + 6, 0.8, 9, 'soft'); wilt.to(f(PETAL + 40), 0.6, 20, 'soft');
  fall.at = f(PETAL + 22); fall.long = 42; cue(f(PETAL + 22), 'kelopak', 0.6); void LAND;
  breathe(jack, f(-12), f(LEN) - 1, { rate: 15, deep: 0.5 }); breathe(wife, f(-12), f(LEN) - 1, { rate: 16, deep: 0.5 });
  cue(f(2), 'malam hutan', 0.6); cue(f(IN), 'kamar', 0.6);
});

/* ───────── Cahaya: lampu minyak di samping bantal, tungku di sudut. Di teras: celah pintu dan bulan. ───────── */
const { from, to, f: S } = inShot('rumah'), door = S(IN) - 0.5;
lamps.glow(from, door, { at: kamar(-1.02, 1.25, -2.5), color: 0xffb46a, power: flicker(0.95, 3), reach: 3.2, decay: 1 });
lamps.glow(from, door, { at: kamar(-0.4, 1.7, -4.6), color: 0xb9ccff, power: 1.0, reach: 5, decay: 0.7 });
lamps.glow(door, to, { at: kamar(ROOM.stand.x - 0.02, 0.86, ROOM.stand.z + 0.24), color: 0xffc484, power: flicker(2.1, 2), reach: 4.8, decay: 0.9 });
lamps.glow(door, to, { at: kamar(ROOM.stove.x - 0.36, 0.5, ROOM.stove.z - 0.16), color: 0xff8a42, power: flicker(1.3, 5, 0.3), reach: 4.4, decay: 0.9 });
lamps.beam(door, to, { at: kamar(1.7, 1.9, 1.5), aim: kamar(-0.1, 0.8, -1.5), color: 0xffb877, power: flicker(7, 9, 0.08), angle: 38, soft: 0.8, reach: 9, near: 0.5 });
lamps.fill(door, to, { color: 0xffd9b0, power: 0.3 });
