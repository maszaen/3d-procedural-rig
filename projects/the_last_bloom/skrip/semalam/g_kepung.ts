/**
 * Semalam · 8. Dikepung. Semuanya berhenti, dan langitnya mulai pucat di timur. Kapten datang pelan-pelan, membawa yang tertinggal di
 * mejanya. Ia tidak marah dulu: ia menikmatinya. Lalu tangannya diikat, dan papannya disiapkan.
 */
import { single, two } from 'rigmo/sim/acting/framing';
import { breathe, stand } from 'rigmo/sim/acting/idle';
import { before, flat, head } from 'rigmo/sim/acting/moves';
import { travel } from 'rigmo/sim/acting/travel';
import { aimRifle } from 'rigmo/studio/acting/drill';
import { flicker } from 'rigmo/studio/acting/lamps';
import { WristBonds } from 'rigmo/studio/acting/ropes';
import { LANTERN } from './d_ngendap';
import { vial } from './e_curi';
import { ease, flames, RING } from './f_lari';
import { HALT } from './jalan';
import { inShot } from './gudang';
import { fistCoin, coin, BIG, pinchCoin } from './koin';
import { bunga, captain, cue, DECK, guard, jack, joker, lamps, leave, on, ramp, recruit, say, sergeant, show, stage, v, veteran, west1, west2, west3, wife } from './panggung';

/** Sudut kamera, berurutan. */
const BETWEEN = 60, RIFLE = 156, COME = 268, TWO = 356, COIN = 448, MOCK = 568, PLEA = 664, ANGRY = 806, TIE = 914, SEE = 1034, KNOT = 1140, ORDER = 1206, HEAR = 1412, LAST = 1540, LEN = 1610;
const Y = DECK.y, Z = DECK.z, FRONT = { x: HALT.x + 1.12, z: Z - 0.06 }, STOP = { x: -47.9, z: Z - 0.3 };
const jam = (n: number) => show.find('kepung').f(n);
/** Titik di sekitar kapten waktu ia berhenti memunggungi Jack: [ke kirinya, tinggi, ke depannya]. */
const by = (x: number, y: number, z: number) => v(STOP.x + z, Y + y, STOP.z - x);
/** Kapan kedua pergelangan Jack sudah di belakang punggungnya, dan talinya melingkar. */
const BOUND = TIE + 130;

show.shot('kepung', LEN, {
  setups: [
    { f: 0, name: 'halt', fstop: 4, shake: 0.004, cam: [{ f: 0, eye: [-55.3, Y + 1.34, Z + 0.3], at: [-60.6, Y + 1.24, Z + 0.06], mm: 38, via: 'line' }, { f: BETWEEN, eye: [-55.6, Y + 1.34, Z + 0.29] }] },
    { f: BETWEEN, name: 'between the rifles', fstop: 3.5, shake: 0.002, cam: [{ f: BETWEEN, eye: [-64.4, Y + 1.2, Z + 0.86], at: [-53.2, Y + 1.22, Z - 0.05], mm: 40, focus: head(jack), via: 'line' }, { f: RIFLE, eye: [-64.0, Y + 1.2, Z + 0.84], focus: head(jack) }] },
    { f: RIFLE, name: 'the youngest', fstop: 2.8, shake: 0.003, cam: [{ f: RIFLE, eye: [-50.2, Y + 1.38, Z - 0.5], at: [-44.8, Y + 1.27, Z + 0.4], mm: 112 }] },
    { f: COME - 40, name: 'the coin from the desk', fstop: 3.5, shake: 0.002, cam: [{ f: COME - 40, eye: [-48.3, Y + 1.42, Z + 0.42], at: [-44.42, Y + 1.2, Z - 0.72], mm: 60 }] },
    { f: COME + 6, name: 'captain comes', fstop: 3.2, shake: 0.002, cam: [{ f: COME + 6, eye: [-52.3, Y + 1.5, Z + 0.62], at: [-45, Y + 1.28, Z - 0.3], mm: 66 }] },
    { f: TWO, name: 'face to face', fstop: 5, shake: 0.002, cam: [{ ...two(jack, captain, jam, TWO + 74, { f: TWO, side: -1, size: 'waist', mm: 40 }), via: 'line' }, two(jack, captain, jam, TWO + 74, { f: COIN, side: -1, size: 'waist', mm: 40, tight: 1.07 })] },
    { f: COIN, name: 'your coin', fstop: 3.2, shake: 0.004, cam: [{ ...single(captain, jam, COIN + 40, { f: COIN, size: 'close', from: -21, mm: 46, x: 0.2, y: 0.1, tight: 0.8 }), via: 'line' }, single(captain, jam, COIN + 40, { f: MOCK, size: 'close', from: -21, mm: 46, x: 0.2, y: 0.1, tight: 0.88 })] },
    { f: MOCK, name: 'only to give it back', fstop: 4, shake: 0.003, cam: [two(jack, captain, jam, MOCK + 40, { f: MOCK, side: -1, size: 'chest', mm: 46, from: -22 })] },
    { f: PLEA, name: 'paid', fstop: 2.8, shake: 0.005, cam: [{ ...single(jack, jam, PLEA + 20, { f: PLEA, size: 'close', from: -28, mm: 56, x: 0.14, tight: 0.96 }), via: 'line' }, single(jack, jam, PLEA + 20, { f: ANGRY, size: 'close', from: -28, mm: 56, x: 0.14, tight: 1.08 })] },
    { f: ANGRY, name: 'not for sale', fstop: 3.5, shake: 0.006, cam: [{ ...single(captain, jam, ANGRY + 30, { f: ANGRY, size: 'chest', from: 40, up: -0.3, mm: 46, x: 0.2, y: 0.2 }), via: 'line' }, single(captain, jam, ANGRY + 30, { f: TIE, size: 'chest', from: 40, up: -0.3, mm: 46, x: 0.2, y: 0.2, tight: 1.12 })] },
    { f: TIE, name: 'tie him', fstop: 5.6, shake: 0.003, cam: [{ f: TIE, eye: [-53.25, Y + 1.5, Z + 3.0], at: [-53.05, Y + 1.2, Z], mm: 33, via: 'line' }, { f: SEE, eye: [-53.25, Y + 1.48, Z + 2.86] }] },
    { f: SEE, name: 'let them see', fstop: 2.8, shake: 0.004, cam: [single(captain, jam, SEE + 30, { f: SEE, size: 'close', from: 28, mm: 56, x: -0.14, y: 0.06, tight: 0.94 })] },
    { f: KNOT, name: 'the knot', fstop: 3.2, shake: 0.004, cam: [{ f: KNOT, eye: [-54.25, Y + 1.3, Z + 0.86], at: [-53.52, Y + 0.95, Z + 0.02], mm: 52 }] },
    { f: ORDER, name: 'before the sun is up', fstop: 5.6, shake: 0.002, cam: [{ f: ORDER, eye: [-55.5, Y + 1.74, Z + 1.0], at: [-48.4, Y + 1.3, Z - 0.35], mm: 34, via: 'line' }, { f: HEAR, eye: [-55.3, Y + 1.72, Z + 0.95] }] },
    { f: HEAR, name: 'he hears it', fstop: 2.5, shake: 0.005, cam: [{ ...single(jack, jam, HEAR + 20, { f: HEAR, size: 'close', from: -20, mm: 62, x: 0.1 }), via: 'line' }, single(jack, jam, HEAR + 20, { f: LAST, size: 'face', from: -20, mm: 62, x: 0.08, tight: 0.92 })] },
    // Gambar yang sama dengan gambar terakhir scene 1.
    { f: LAST, name: 'the coin again', fstop: 2.2, shake: 0.003, cam: [{ f: LAST, eye: by(-0.365, 1.521, 1.121).toArray(), at: (t) => stage.inSet(captain.part('Rtip', t)).add(v(0, 0.012, 0)), mm: 78 }] },
  ],
}, (f) => {
  leave(f(-0.5), wife, bunga);
  const end = f(LEN) - 0.6, us = head(jack), breast = (t: number) => stage.inSet(jack.part('chest', t, [0, -0.12, 0])), tonic = (t: number) => stage.inSet(vial.swing.end(t).p);

  /* ───────── Kapten datang ───────── */
  captain.pose(f(-0.5), { ...flat, x: -39.4, z: Z - 0.5, y: Y, yaw: -90, hip: 0.962, L: [0.2, -0.93, 0.08], R: [0.2, -0.93, 0.08] }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), us, 0.5, 0.1).hand(f(-0.5), 'L', 'santai', 1, {}, 'cut').hand(f(-0.5), 'R', 'santai', 1, {}, 'cut');
  const come = travel(captain, f(142), [[-45.5, Z - 0.42], [FRONT.x, FRONT.z]], { speed: 1.16, swing: [0.55, 0.35], low: 0.02 });
  stage.footsteps(captain, 'langkah jembatan', come.from, come.to, 1);
  const HERE = come.arrive, RAISE = f(COIN - 14);
  // Sersan membawa koin dari meja itu. Waktu kapten lewat di depannya, koin itu disodorkan, dan kapten mengambilnya tanpa berhenti.
  const from = sergeant.get('x', f(110)), PASS = (() => { let t = come.from; while (t < come.to && come.at(t).x > from + 0.16) t += 0.5; return Math.round(t); })(), GIVEN = v(from - 0.04, Y + 1.13, Z - 0.9);
  const toHim = travel(sergeant, PASS - 58, [], { turn: 14, swivel: 110, swing: 0, out: 10 });
  sergeant.gaze(PASS - 60, head(captain), 0.8, 9).look(PASS - 40, 'kesal.1', 9).pin('R', PASS - 26, PASS + 12, () => GIVEN.clone(), { in: 16, out: 12, by: 'pinch' }).hand(PASS - 30, 'R', 'cubit', 10, { roll: 40, flex: 10 }).pose(PASS - 24, { bend: 9 }, 14, 'soft').pose(PASS + 4, { bend: 0 }, 14, 'soft').hand(PASS + 8, 'R', 'santai', 10);
  coin.give(PASS - 18, PASS, (t) => ({ ...sergeant.pinched('R', t, 0.019), s: BIG }));
  captain.pin('R', PASS - 14, PASS + 14, () => GIVEN.clone().add(v(0, 0.012, 0.012)), { in: 12, out: 12, by: 'pinch' }).hand(PASS - 14, 'R', 'cubit', 9, { roll: 10, flex: 0 }).gaze(PASS - 18, () => GIVEN.clone(), 0.6, 7).gaze(PASS + 6, us, 0.6, 10).look(PASS + 8, 'licik.4', 12);
  pinchCoin(captain, PASS, PASS + 16); captain.hand(PASS + 14, 'R', 'kepal', 8, { roll: 0, flex: 6 }); fistCoin(captain, PASS + 16, RAISE - 1); cue(PASS, 'koin digesek', 0.5);
  travel(sergeant, Math.max(toHim.to, PASS + 18), [], { turn: -84, swivel: 100, swing: 0, out: 10 });

  /* ───────── Jack ───────── */
  // Ia berdiri tepat di tempat larinya berhenti.
  jack.look(f(0), 'takut.1', 6, { sweat: 1 }).gaze(f(0), head(west1), 0.8, 8);
  breathe(jack, f(-12), f(TWO), { rate: 34, deep: 1.1 }); breathe(jack, f(TWO) - 12, f(LEN) - 0.1, { rate: 22, deep: 0.8 });
  say(f(14), 'p_berhenti', { nod: 0.6, by: west3 });
  // Tangan kirinya terangkat, yang kanan menutup botolnya.
  const bottle = (x: number, y = -0.185) => (t: number) => stage.inSet(jack.part('chest', t, [x, y, 0.178])), OPEN = f(PLEA + 34);
  jack.pose(f(20), { L: [0.62, 0.12, 0.52] }, 16, 'soft').hand(f(20), 'L', 'buka', 12, { roll: 10, flex: -20 }).pin('R', f(18), OPEN, bottle(-0.02), { in: 12, out: 16, by: 'palm' }).hand(f(18), 'R', 'cengkeram', 10, { roll: -40, flex: 29, dev: 0 }).pose(f(18), { re: 38 }, 10, 'soft');
  vial.grab(f(28), OPEN + 2, 'R', { ease: 8 });
  // Derap kuda dari belakang. Ia berbalik pelan.
  jack.look(f(66), 'sadar.3', 8, { sweat: 0.9 }).gaze(f(64), () => v(-46, Y + 1.5, Z + 6), 0.9, 12);
  travel(jack, f(82), [], { turn: 90, swivel: 95, swing: 0, out: 10 });
  jack.gaze(f(104), () => v(-42, Y + 1.5, Z - 0.3), 0.7, 14).look(f(110), 'takut.3', 12, { sweat: 0.8 }).pose(f(120), { L: [0.24, -0.78, 0.2], bend: 3 }, 26, 'soft').hand(f(120), 'L', 'santai', 14);
  jack.gaze(f(COME + 4), head(captain), 0.7, 12).look(f(TWO - 20), 'takut.1', 14, { sweat: 0.5 }).gaze(RAISE + 16, () => coinAt.clone(), 0.6, 12).look(RAISE + 20, 'sadar.3', 12, { sweat: 0.4 });
  // Koin itu disodorkan ke mukanya. Ia tidak mengambilnya. "Itu bayarannya, Kapten! Itu semua yang saya punya!"
  jack.gaze(f(MOCK + 14), (t) => stage.inSet(captain.part('Rtip', t)), 0.7, 10).look(f(MOCK + 30), 'bingung.3', 12, { sweat: 0.3 }).gaze(f(PLEA - 2), head(captain), 0.75, 9).look(f(PLEA + 2), 'takut.1', 8, { sweat: 0.3, tear: 0.2 });
  say(f(PLEA + 8), 'j_bayar', { nod: 0.6 }); say(f(PLEA + 86), 'j_nunggu', { nod: 0.45 });
  jack.pose(f(PLEA + 8), { bend: 8, hp: 2 }, 10, 'soft').look(f(PLEA + 42), 'sedih.2', 10, { tear: 0.5 }).pose(OPEN, { re: 0, R: [0.3, -0.42, 0.62], L: [0.3, -0.42, 0.62] }, 14, 'soft').hand(OPEN, 'A', 'buka', 12, { roll: -76, spread: 3 }).pose(f(PLEA + 84), { bend: 12, hp: 6, hr: 4 }, 16, 'soft').look(f(PLEA + 88), 'sedih.1', 10, { tear: 0.8 });
  // Talinya ditarik kapten: badannya ikut maju.
  const jerk1 = on(f(ANGRY + 8), 'k_sudah', 7), jerk2 = on(f(ANGRY + 8), 'k_sudah', 8);
  jack.pose(f(ANGRY + 6), { L: [0.32, -0.62, 0.4], R: [0.32, -0.62, 0.4], bend: 6, hr: 0 }, 14, 'soft').hand(f(ANGRY + 8), 'A', 'santai', 12).look(f(ANGRY + 14), 'takut.1', 8, { tear: 0.7 });
  for (const q of [jerk1, jerk2]) jack.kick(q, 'bend', 4, 2.4, 9).kick(q, 'hp', -3, 2.4, 7).look(q, 'sakit.2', 3, { tear: 0.7 }).look(q + 9, 'takut.1', 7, { tear: 0.7 });
  jack.look(f(TIE + 6), 'sedih.1', 10, { tear: 0.8 }).kick(f(TIE + 24), 'bend', -7, 3, 8);
  // Kedua lengannya ditarik ke belakang.
  const PULL = f(BOUND - 26), wrists = (s: number) => (t: number) => jack.part('pelvis', t, s > 0 ? [-0.013, 0.012, -0.149] : [0.013, 0.026, -0.196]);
  jack.pin('L', PULL, f(BOUND), wrists(1), { by: 'wrist', space: 'world', in: 20, out: 0 }).pin('R', PULL + 3, f(BOUND), wrists(-1), { by: 'wrist', space: 'world', in: 19, out: 0 }).hand(PULL, 'A', 'kepal', 10);
  jack.look(PULL + 8, 'sakit.2', 5, { tear: 0.7 }).pose(PULL + 6, { bend: -6, twist: 6 }, 9, 'soft').pose(PULL + 24, { bend: 5, twist: 0 }, 14, 'soft').look(PULL + 30, 'sedih.1', 12, { tear: 0.8 }).gaze(f(BOUND - 6), before(jack, 0.06, -0.42, 0.24), 0.6, 10).gaze(f(SEE + 20), head(captain), 0.7, 12);
  const bonds = new WristBonds(stage, jack, { from: f(BOUND), to: 1e6 });
  // Ujung talinya di tangan sersan sampai simpulnya mati.
  bonds.pulled = { from: f(BOUND), to: f(KNOT + 54), by: (t) => sergeant.part('Rtip', t) };
  for (const [n, x, w] of [[8, 1, 5], [20, 0.3, 9], [32, 1, 4], [48, 0.2, 12]] as const) bonds.strain.to(f(KNOT + n), x, w, 'soft');
  bonds.tail.to(f(KNOT + 8), 0.2, 5, 'soft'); bonds.tail.to(f(KNOT + 50), 0.1, 10, 'soft');
  for (const q of [KNOT + 8, KNOT + 32]) { jack.kick(f(q), 'bend', -5, 3, 7).look(f(q), 'sakit.2', 3, { tear: 0.7 }); cue(f(q), 'tali dikencangkan', 0.9); }
  // "Begitu matahari terbit." Tadi malam ia menjanjikan matahari yang sama.
  jack.look(f(KNOT + 54), 'sedih.1', 10, { tear: 0.7 }).gaze(f(ORDER + 10), head(captain), 0.7, 12).look(on(f(ORDER + 74), 'k_gantung', 5), 'sadar.3', 8, { tear: 0.5 }).look(f(HEAR + 26), 'sedih.1', 22, { tear: 0.6 }).gaze(f(HEAR + 40), () => v(-20, Y + 9, Z - 5), 0.85, 30).look(f(HEAR + 64), 'sedih.2', 24, { tear: 1 }).pose(f(HEAR + 40), { bend: 2, hp: 5 }, 40, 'soft');

  /* ───────── Kapten ───────── */
  // Botol di dada Jack dulu, baru matanya. Ia menggeleng sedikit, hampir geli.
  captain.gaze(HERE - 2, tonic, 0.6, 12).look(HERE + 2, 'bosan.4', 10).gaze(HERE + 20, us, 0.75, 12).look(HERE + 22, 'licik.4', 10);
  captain.hand(RAISE - 4, 'R', 'tunjukkan', 14, { roll: 84, flex: -54, dev: -20 }).pose(RAISE - 4, { R: [0.22, 0.45, 0.6], re: -25, twist: 6, side: -2, lean: 2, hr: 2 }, 22, 'soft');
  pinchCoin(captain, RAISE - 1, f(ANGRY - 6), (t) => 5 * Math.sin((t - f(0)) * 0.09)); cue(RAISE + 14, 'koin digesek', 0.7);
  // "Hei, bodoh." Alisnya naik. "Koinmu tadi... ketinggalan di mejaku."
  const mine = f(COIN + 10), far = f(MOCK + 6), told = f(ANGRY + 8); say(mine, 'k_koinmu', { nod: 0.45 }); say(far, 'k_jauh', { nod: 0.35 }); say(told, 'k_sudah', { nod: 0.7 });
  captain.look(mine - 2, 'licik.1', 8).pose(mine, { hr: 6, hp: -3 }, 12, 'soft').kick(on(mine, 'k_koinmu', 2) + 8, 'bend', -3, 1.6, 6).kick(on(mine, 'k_koinmu', 2) + 15, 'bend', -2.4, 1.6, 6).gaze(on(mine, 'k_koinmu', 3) - 4, () => coinAt.clone(), 0.5, 8).look(on(mine, 'k_koinmu', 3), 'licik.4', 9).gaze(on(mine, 'k_koinmu', 5) + 4, us, 0.75, 9).pose(on(mine, 'k_koinmu', 5), { hr: -5, hp: 3 }, 14, 'soft').look(on(mine, 'k_koinmu', 5), 'licik.1', 9);
  // "Jauh-jauh aku ke sini... cuma mau mengembalikannya." Disodorkan, seperti orang baik. Waktu tangannya terbuka, koinnya ditarik lagi.
  captain.pose(far + 2, { R: [0.06, 0.34, 0.72], re: 20, twist: -8, lean: 0, side: 0, bend: 7, hr: 7 }, 20, 'soft').wrist(far + 4, 'R', { roll: 84, flex: -54, dev: -8 }, 18).look(far + 6, 'licik.4', 9).pose(on(far, 'k_jauh', 5), { hr: -6, hp: 5 }, 14, 'soft').look(on(far, 'k_jauh', 7), 'licik.1', 9);
  // Senyumnya hilang. Koinnya masuk kepalan, tangan kirinya mencengkeram botol itu di dada Jack.
  captain.look(f(PLEA + 60), 'bosan.4', 14).look(f(PLEA + 122), 'kesal.1', 10, { mouthOpen: 0 }).hand(f(ANGRY - 12), 'R', 'kepal', 9, { roll: 0, flex: 6 }).pose(f(ANGRY - 14), { R: [0.24, -0.62, 0.42], twist: 0, bend: 4, hr: 0, hp: 0 }, 16, 'soft').gaze(f(ANGRY - 10), tonic, 0.7, 9);
  const hung0 = (t: number) => stage.inSet(jack.part('chest', t, [0.0, -0.13, 0.2])), lifted = (t: number) => ramp(on(told, 'k_sudah', 5) - 4, on(told, 'k_sudah', 5) + 8, t) * (1 - ramp(f(TIE + 4), f(TIE + 14), t)), tug = (t: number) => [jerk1, jerk2].reduce((a, q) => a + (t > q - 2 && t < q + 12 ? Math.sin((Math.PI * (t - q + 2)) / 14) : 0), 0);
  captain.pin('L', f(ANGRY - 6), f(TIE + 8), (t) => hung0(t).add(v(0.07 * lifted(t) + 0.035 * tug(t), 0.13 * lifted(t), 0)), { in: 12, out: 9, by: 'palm' }).hand(f(ANGRY - 8), 'L', 'cengkeram', 9, { roll: 30, flex: 10 }).pose(f(ANGRY - 12), { bend: 18, twist: -14, oz: 0.08 }, 15, 'soft');
  vial.grab(f(ANGRY + 4), f(TIE + 8), 'L', { ease: 6, by: captain, off: [0, 0.02, -0.01] });
  captain.gaze(told + 2, us, 0.9, 6).look(told - 2, 'marah.1', 6).look(on(told, 'k_sudah', 5), 'marah.4', 6).look(jerk1 - 2, 'teriak.1', 4).look(jerk2 + 14, 'marah.1', 8); for (const q of [jerk1, jerk2]) captain.kick(q, 'bend', 3.6, 2, 8).kick(q, 'hp', 2.8, 2, 7);
  // "Kau diam di sini, bodoh." Telapaknya mendorong dada Jack. Lalu mukanya sudah ke sersannya.
  say(f(TIE + 4), 'k_diam', { nod: 0.5 }); say(f(TIE + 46), 'k_ikat', { nod: 0.7 });
  captain.pin('L', f(TIE + 14), f(TIE + 30), (t) => hung0(t).add(v(0.02 + 0.08 * (1 - ramp(f(TIE + 17), f(TIE + 24), t)), 0.05, 0)), { in: 7, out: 12, by: 'palm' }).hand(f(TIE + 12), 'L', 'buka', 6, { roll: 0, flex: -50 }).pose(f(TIE + 14), { bend: 6, twist: 0, oz: 0.03 }, 12, 'soft').look(f(TIE + 24), 'kesal.1', 8);
  captain.gaze(f(TIE + 38), head(sergeant), 0.95, 7).look(f(TIE + 42), 'marah.3', 5).pose(f(TIE + 42), { twist: 24, bend: 2, oz: 0, L: [0.5, -0.34, 0.6] }, 9, 'soft').hand(f(TIE + 42), 'L', 'tunjuk', 7, { roll: -20 }).look(f(TIE + 72), 'marah.1', 9).pose(f(TIE + 76), { twist: 0, L: [0.2, -0.92, 0.12] }, 16, 'soft').hand(f(TIE + 76), 'L', 'santai', 10).gaze(f(TIE + 70), us, 0.8, 11);
  // Tangan prajurit tua itu ke botolnya. "Biarkan... di lehernya. Biar semua orang lihat."
  captain.gaze(f(SEE - 10), (t) => stage.inSet(veteran.part('Rtip', t)), 0.7, 8).look(f(SEE - 4), 'tenang', 9); say(f(SEE + 8), 'k_leher', { nod: 0.3 }); say(f(SEE + 56), 'k_lihat', { nod: 0.35 });
  captain.pose(f(SEE - 2), { L: [0.3, 0.0, 0.7] }, 12, 'soft').hand(f(SEE - 2), 'L', 'buka', 10, { roll: -10, flex: -40 }).pose(f(SEE + 40), { L: [0.2, -0.92, 0.12] }, 18, 'soft').hand(f(SEE + 40), 'L', 'santai', 12).gaze(f(SEE + 44), us, 0.8, 11).look(f(SEE + 50), 'licik.4', 10).pose(f(SEE + 56), { hr: 6, hp: -4 }, 14, 'soft').look(f(SEE + 92), 'bosan.4', 10).pose(f(SEE + 98), { hr: 0, hp: 0 }, 12, 'soft');
  // Ia berbalik ke anak buahnya, memunggungi Jack. "Hei, kalian! Siapkan eksekusi!"
  const off = travel(captain, f(ORDER - 8), [[-50, Z - 0.3], [STOP.x, STOP.z]], { speed: 1.05, swivel: 150, swing: [0.3, 0.3] }), call = f(ORDER + 14), sun = f(ORDER + 74);
  stage.footsteps(captain, 'langkah jembatan', off.from, off.to, 0.9);
  captain.gaze(f(ORDER - 8), null, 0, 9).gaze(call - 4, head(guard), 0.8, 9).look(call - 2, 'marah.3', 6); say(call, 'k_siap', { nod: 0.6 }); say(sun, 'k_gantung', { nod: 0.35 });
  captain.pose(call - 2, { L: [0.62, 0.02, 0.62] }, 10, 'soft').hand(call - 2, 'L', 'tunjuk', 8, { roll: 0 }).pose(call + 40, { L: [0.2, -0.92, 0.12] }, 18, 'soft').hand(call + 40, 'L', 'santai', 12).look(sun - 4, 'tenang', 10).gaze(sun - 2, null, 0, 14).gaze(on(sun, 'k_gantung', 3) - 6, () => v(-20, Y + 5, Z - 3), 0.6, 14).look(on(sun, 'k_gantung', 6), 'licik.4', 12);
  captain.hand(f(HEAR + 10), 'R', 'tunjukkan', 1, { roll: 84, flex: -54, dev: -20 }, 'cut').pose(f(HEAR + 10), { R: [0.22, 0.45, 0.6], re: -25, twist: 6, side: -2, ox: 0.02, lean: 2, hr: 2, bend: 0 }, 20, 'soft').look(f(HEAR + 20), 'tenang', 8).gaze(f(HEAR + 20), (t) => captain.headAt(t).add(v(0.5, 0.0, 0.2)), 0.4, 10);
  pinchCoin(captain, f(HEAR + 12), f(LEN) + 1, (t) => 5 * Math.sin(t * 0.09));
  breathe(captain, f(-12), f(LEN) - 0.1, { rate: 14, deep: 0.35 });

  /* ───────── Yang mengepung ───────── */
  // Barat: dua senapan dan satu lentera. Senapannya turun waktu kapten datang.
  ease.from = f(COME + 90); ease.to = f(COME + 124);
  stand(west1, f(10), end, { at: [us, us, head(captain), us], faces: ['tenang', 'marah.1', 'kesal.1'], every: 62, amp: 0.5, hands: '' });
  // Dua yang membidik: napasnya habis berlari, beratnya pindah kaki, dan sekali-sekali melirik kapten.
  [west2, west3].forEach((h, i) => { breathe(h, f(-40), end, { rate: 20 + i * 2, deep: 0.6 }); stand(h, f(14 + i * 9), end, { at: [us, us, head(captain), us], faces: ['marah.1', 'kesal.1', 'tenang', 'selidik.3'], every: 74 + i * 11, amp: 0.3, hands: '' }); });
  // Timur: mereka tiba terengah, lalu menutup jalan.
  const busy: Array<[typeof sergeant, number]> = [[sergeant, Math.round(PASS - f(0)) - 56], [veteran, COIN + 30], [guard, ORDER + 40], [joker, ORDER + 48], [recruit, 0]];
  for (const [h, , dz] of RING) {
    const until = busy.find((q) => q[0] === h)![1];
    h.look(f(4 + dz), 'takut.3', 6, { sweat: 0.8 }).look(f(50 + dz * 7), 'marah.1', 12).gaze(f(-0.5), us, 0.6, 8);
    breathe(h, f(-40), f(150), { rate: 33, deep: 0.9 });
    if (until) stand(h, f(110), f(until) - 8, { at: [us, us, us, head(captain)], faces: ['tenang', 'marah.1', 'kesal.1', 'selidik.3'], every: 60, amp: 0.55, hands: '' });
  }
  // Rekrut itu gemetar. Ia belum pernah membidik orang.
  aimRifle(stage, recruit, f(-0.5), f(LEN), breast, (t) => ramp(f(20), f(44), t) * (1 - ramp(f(RIFLE + 78), f(RIFLE + 104), t)), { blade: 0 });
  recruit.pose(f(8), { twist: -36, re: -45 }, 14, 'soft').look(f(30), 'takut.1', 10, { sweat: 0.7 }).tremble(f(30), f(RIFLE + 84), 0.5, 8).look(f(RIFLE + 20), 'takut.1', 10, { sweat: 0.8 }).gaze(f(RIFLE + 60), head(captain), 0.7, 11).look(f(RIFLE + 64), 'sadar.3', 9).pose(f(RIFLE + 82), { twist: 0 }, 20, 'soft').look(f(RIFLE + 96), 'sedih.1', 14).gaze(f(COME + 60), us, 0.6, 14).gaze(f(ORDER + 100), () => v(-44, Y, Z + 1.4), 0.6, 16).look(f(ORDER + 60), 'sedih.1', 14);

  /* ───────── Sersan mengikatnya ───────── */
  // Selagi kapten bicara ia sudah mendekat, talinya di tangan. Disuruh, ia memutar ke belakang Jack.
  const near = travel(sergeant, f(COIN), [[-48.4, Z - 1.95], [-50.7, Z - 1.55]], { speed: 1.3, swing: [0.4, 0.4], turn: -64 });
  sergeant.gaze(f(COIN + 10), us, 0.7, 12).look(near.to, 'kesal.1', 10); breathe(sergeant, near.to, f(TIE), { rate: 17, deep: 0.4 });
  const round = travel(sergeant, f(TIE + 58), [[-52.3, Z - 1.42], [-53.75, Z - 1.12], [-54.02, Z - 0.16]], { speed: 2.8, turn: 90, swing: [0.4, 0.4], swivel: 260 });
  stage.footsteps(sergeant, 'langkah jembatan', round.from, round.to, 0.7);
  sergeant.look(f(TIE + 56), 'marah.1', 7).gaze(f(TIE + 70), (t) => stage.inSet(jack.part('pelvis', t)), 0.7, 10);
  const joint = (s: number) => (t: number) => stage.inSet(jack.part(s > 0 ? 'Lwrist' : 'Rwrist', t)).add(v(-0.05, 0.02, 0));
  sergeant.pin('L', f(BOUND - 28), f(KNOT + 58), joint(1), { in: 12, out: 14, by: 'palm' }).pin('R', f(BOUND - 12), f(KNOT + 2), joint(-1), { in: 13, out: 4, by: 'palm' }).pin('R', f(KNOT + 2), f(KNOT + 54), (t) => joint(-1)(t).add(v(-0.05 - 0.13 * (ramp(f(KNOT + 5), f(KNOT + 11), t) - ramp(f(KNOT + 20), f(KNOT + 28), t) + ramp(f(KNOT + 29), f(KNOT + 34), t)), 0.03, 0)), { in: 4, out: 14, by: 'pinch' }).hand(f(BOUND - 28), 'A', 'cengkeram', 9).pose(f(BOUND - 24), { bend: 22 }, 14, 'soft').pose(f(KNOT + 52), { bend: 2 }, 16, 'soft').hand(f(KNOT + 54), 'A', 'santai', 12);
  for (const q of [KNOT + 8, KNOT + 32]) sergeant.kick(f(q), 'bend', -6, 3, 7).look(f(q) - 2, 'sakit.4', 3).look(f(q) + 10, 'kesal.1', 7);
  sergeant.gaze(f(KNOT + 56), head(captain), 0.7, 12); stand(sergeant, f(KNOT + 70), end, { at: [head(captain), us], faces: ['tenang', 'kesal.1'], every: 66, amp: 0.4, hands: '' });

  /* ───────── Prajurit tua: tangannya ke botol itu, dan ditahan ───────── */
  const closer = travel(veteran, f(COIN + 30), [[-48.2, Z + 1.75], [-50.6, Z + 1.42]], { speed: 1.2, swing: 0.4, turn: -118 }), reach = travel(veteran, f(SEE - 34), [[-52.72, Z + 0.98]], { speed: 1.5, swing: 0.3, turn: -150 });
  veteran.gaze(closer.from, us, 0.7, 12).look(closer.to, 'tenang', 12).gaze(reach.from, tonic, 0.8, 10); breathe(veteran, closer.to, reach.from, { rate: 15, deep: 0.4 });
  veteran.pin('R', f(SEE + 2), f(SEE + 26), (t) => tonic(t).add(v(0.05, 0.0, 0.06)), { in: 14, out: 16, by: 'pinch' }).hand(f(SEE - 4), 'R', 'cubit', 10).pose(f(SEE - 6), { bend: 12 }, 14, 'soft').gaze(f(SEE + 14), head(captain), 0.85, 7).look(f(SEE + 16), 'sadar.3', 7).pose(f(SEE + 26), { bend: 0 }, 14, 'soft').hand(f(SEE + 26), 'R', 'santai', 12).look(f(SEE + 40), 'tenang', 12);
  travel(veteran, f(SEE + 50), [[-52.0, Z + 1.7]], { speed: 0.8, face: -150, swing: 0.3 }); stand(veteran, f(SEE + 104), end, { at: [head(captain), us], faces: ['tenang', 'bosan.4'], every: 70, amp: 0.4, hands: '' });

  /* ───────── "Siapkan eksekusi!" Dua orang berlari ke benteng, lenteranya menjauh ───────── */
  for (const [h, late, way] of [[guard, 0, [[-41, Z + 1.3], [-24, Z + 0.9]]], [joker, 7, [[-41, Z - 1.5], [-24, Z - 1.0]]]] as Array<[typeof guard, number, Array<[number, number]>]>) { const go = travel(h, call + 38 + late, way, { speed: 5.4, swing: h === guard ? 0 : [1, 0], swivel: 300, until: f(LEN) }); stage.footsteps(h, 'lari jembatan', go.from, go.to, 0.6); h.gaze(call + 4, head(captain), 0.8, 8).look(call + 8, 'sadar.3', 7).gaze(call + 40 + late, null, 0, 10); }

  cue(f(52), 'derap', 0.9); cue(f(112), 'dengus kuda', 0.6);
  cue(f(2), 'sungai malam', 0.9); cue(f(TIE + 88), 'kain', 0.8); cue(f(HEAR + 34), 'menahan tangis', 0.9); cue(f(HEAR + 78), 'tarik napas', 0.8);
});
/** Koin yang diangkat kapten di samping mukanya. */
const coinAt = v(FRONT.x - 0.487, Y + 1.612, FRONT.z - 0.24);

/** Kuda kapten: derapnya dulu, lalu orangnya. */
const S = show.find('kepung').f;
stage.horse('kuda_jembatan', { coat: 'bay', x: -38.6, z: Z - 1.9, yaw: -80 }).only(S(-1), S(LEN) + 60).idle(S(0), S(LEN));

/* ───────── Cahaya lentera ───────── */
const { from, to } = inShot('kepung'), [near, far, west] = flames;
lamps.glow(from, to, { at: west, color: LANTERN, power: flicker(2.8, 5), reach: 9 });
lamps.glow(from, to, { at: near, color: LANTERN, power: flicker(2.6, 3), reach: 9 });
lamps.glow(from, to, { at: far, color: LANTERN, power: flicker(2.3, 7), reach: 8 });
// Lentera yang diangkat di dekat mereka: muka kapten, muka Jack, dan koinnya.
lamps.glow(from, to, { at: (t) => (t < S(HEAR + 8) ? v(HALT.x + 0.7, Y + 1.95, Z - 1.7) : t < S(LAST) - 0.5 ? v(HALT.x + 1.2, Y + 1.8, Z - 1.4) : by(-0.9, 1.9, 1.3)), color: 0xffc888, power: (t) => 0.5 + 1.2 * ramp(S(COME + 60), S(TWO + 20), t), reach: 4.6 });
