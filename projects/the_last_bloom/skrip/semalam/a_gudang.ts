/** Semalam · 1. Gudang obat, sore. Jack meminta satu botol, ditolak, tidak sanggup pulang, dan meminta sekali lagi sambil berlutut. */
import { pegAt } from 'rigmo/assets/storehouse';
import { single, two } from 'rigmo/sim/acting/framing';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { hipFor, kneel, sit } from 'rigmo/sim/acting/postures';
import { travel } from 'rigmo/sim/acting/travel';
import { BOOK, bottleAt, dangling, door, HERO, hung, INK, inShot, nudge, pegWorld, pen, writing } from './gudang';
import { BIG, coin, palmCoin, pinchCoin } from './koin';
import { bunga, captain, cue, DESK, F, guard, jack, lamps, leave, lying, on, ramp, recruit, say, sergeant, show, stage, v, wife } from './panggung';

/** Sudut kamera, berurutan. */
const BOTH = 104, ASK = 268, WRITE = 380, TABLE = 470, SINK = 628, SHELF = 716, WALK = 806, SILL = 1000, NEAR = 1062, TURN = 1140, BEG = 1222, HOPE = 1348, HANDS = 1582, FIST = 1668, LAST = 1802, LEN = 1966;
/** Koin saat ditunjukkan, saat diletakkan, saat didorong, dan sesudah dikembalikan kapten. */
const SHOW = v(-0.34, 1.175, 0), LAID = v(-0.4, DESK + 0.004, 0.02), OFFER = v(-0.5, DESK + 0.004, 0), EDGE = v(-0.335, DESK + 0.004, 0.06);
const STAND = { x: 0.05, z: 0.25 }, SEAT = { x: -0.98, z: -0.05 }, SPOT = { x: -0.8, z: 1.32 };
/** Tangannya yang terulur saat berlutut. */
const GIVE = v(-0.86, 0.84, 0.95);

const jam = (n: number) => show.find('koin').f(n), calm = { size: 'close', mm: 70 } as const;
show.shot('koin', LEN, {
  setups: [
    { f: 0, name: 'coin', fstop: 2.2, shake: 0.006, cam: [{ f: 0, eye: [0.36, 1.2, -0.13], at: [-0.34, 1.182, 0], mm: 66, focus: () => SHOW, via: 'line' }, { f: 58, eye: [0.345, 1.2, -0.13], via: 'soft', focus: () => SHOW }, { f: 74, eye: [0.341, 1.2, -0.13], focus: head(captain), via: 'line' }, { f: BOTH, eye: [0.335, 1.2, -0.13] }] },
    { f: BOTH, name: 'two', fstop: 5.6, shake: 0, cam: [two(jack, captain, jam, BOTH + 20, { f: BOTH, side: -1, size: 'waist', mm: 25, from: -4, up: 0.06, y: 0.24, x: 0.16 })] },
    { f: ASK, name: 'Jack', fstop: 2.8, shake: 0.004, cam: [single(jack, jam, ASK + 30, { f: ASK, size: 'chest', from: -31, mm: 31, x: -0.24 })] },
    { f: WRITE, name: 'captain', fstop: 2.8, shake: 0.004, cam: [single(captain, jam, WRITE + 20, { f: WRITE, size: 'chest', from: 34, up: -0.42, mm: 50, x: 0.2, y: 0.24 })] },
    { f: TABLE, name: 'desk', fstop: 3.2, shake: 0, cam: [{ f: TABLE, eye: [-0.17, 1.0, -0.5], at: [-0.47, DESK + 0.03, 0.05], mm: 52, via: 'line' }, { f: SINK, eye: [-0.19, 0.99, -0.47] }] },
    { f: SINK, name: 'Jack close', fstop: 2.5, shake: 0.004, cam: [{ ...single(jack, jam, SINK + 6, { ...calm, f: SINK, from: -30, x: -0.12 }), via: 'line' }, single(jack, jam, SINK + 6, { ...calm, f: SHELF, from: -30, x: -0.12, tight: 1.07 })] },
    { f: SHELF, name: 'bottles', fstop: 5.6, shake: 0, cam: [{ f: SHELF, eye: [-0.62, 1.46, -0.62], at: [-2.5, 0.98, -1.42], mm: 31, via: 'line' }, { f: WALK, at: [-2.5, 1.78, -1.42] }] },
    { f: WALK, name: 'door', fstop: 5.6, shake: 0, cam: [{ f: WALK, eye: [-2.12, 1.74, -1.46], at: [0.6, 1.24, 0.5], mm: 26 }] },
    { f: SILL, name: 'threshold', fstop: 2.8, shake: 0.004, cam: [{ ...single(jack, jam, SILL + 6, { f: SILL, size: 'close', from: -15, mm: 52, x: 0.3 }), via: 'line' }, single(jack, jam, SILL + 6, { f: NEAR, size: 'close', from: -15, mm: 52, x: 0.3, tight: 1.06 })] },
    { f: NEAR, name: 'one bottle', fstop: 2.2, shake: 0.004, cam: [{ f: NEAR, eye: [2.22, 1.6, 1.42], at: [1.72, 1.5, 2.17], mm: 58 }] },
    { f: NEAR + 40, name: 'threshold again', fstop: 2.8, shake: 0.004, cam: [single(jack, jam, SILL + 6, { f: NEAR + 40, size: 'close', from: -15, mm: 52, x: 0.3, tight: 1.12 })] },
    { f: TURN, name: 'knees', fstop: 5.6, shake: 0, cam: [{ f: TURN, eye: [1.95, 1.3, -1.25], at: [-0.72, 0.98, 0.82], mm: 26 }] },
    { f: BEG, name: 'begging', fstop: 2.8, shake: 0.004, cam: [{ ...single(jack, jam, BEG + 20, { f: BEG, size: 'waist', from: -36, up: 0.46, mm: 28, x: -0.16, y: 0.36 }), via: 'line' }, single(jack, jam, BEG + 20, { f: HOPE, size: 'waist', from: -36, up: 0.46, mm: 28, x: -0.16, y: 0.34, tight: 1.12 })] },
    { f: HOPE, name: 'captain looks', fstop: 2.8, shake: 0.004, cam: [{ ...single(captain, jam, HOPE + 40, { f: HOPE, size: 'close', set: true, from: 62, up: -0.3, mm: 58, x: -0.12 }), via: 'line' }, single(captain, jam, HOPE + 40, { f: HANDS, size: 'close', set: true, from: 62, up: -0.3, mm: 58, x: -0.12, tight: 1.1 })] },
    { f: HANDS, name: 'over him', fstop: 5.6, shake: 0, cam: [{ f: HANDS, eye: [1.75, 1.2, 0.95], at: [-0.92, 1.24, 0.5], mm: 28 }] },
    { f: FIST, name: 'fist', fstop: 3.5, shake: 0, cam: [{ f: FIST, eye: [-0.3, 1.36, 1.05], at: [GIVE.x, GIVE.y + 0.02, GIVE.z - 0.02], mm: 52, via: 'line' }, { f: LAST, eye: [-0.34, 1.34, 1.04] }] },
    { f: LAST, name: 'Jack alone', fstop: 2.5, shake: 0.004, cam: [{ ...single(jack, jam, LAST + 40, { f: LAST, size: 'close', from: -36, up: 0.02, mm: 60, x: -0.12 }), via: 'line' }, single(jack, jam, LAST + 40, { f: LEN, size: 'close', from: -36, up: 0.02, mm: 60, x: -0.12, tight: 1.25 })] },
  ],
}, (f) => {
  leave(f(-0.5), wife, bunga, recruit, guard);
  door.to(f(-1), 2.5, 0.01, 'cut');
  const words = (t: number, id: Parameters<typeof on>[1], n: number) => on(f(t), id, n);

  /* ───────── Jack ───────── */
  jack.pose(f(-0.5), { ...flat, ...STAND, y: F, yaw: -100, hip: 0.963, stance: 0.085, bend: 5, re: -20, L: [0.14, -0.86, 0.26] }, 1, 'cut').look(f(-0.5), 'takut.3', 1, { sweat: 0 }, 'cut').gaze(f(-0.5), head(captain), 0.6, 0.1);
  jack.hand(f(-0.5), 'R', 'tunjukkan', 1, { roll: -90, flex: 20 }, 'cut').hand(f(-0.5), 'L', 'santai', 1, {}, 'cut');
  // Koinnya diangkat. Tidak ada yang melihat. Pelan-pelan turun lagi ke depan dadanya.
  const LOW = v(-0.17, 1.03, 0.14), hold = (t: number) => SHOW.clone().add(v(0, 0.0125 * Math.sin((t - f(0)) * 0.11) + 0.002 * Math.sin((t - f(0)) * 0.37), 0.007 * Math.sin((t - f(0)) * 0.083))).lerp(LOW, ramp(f(BOTH + 26), f(BOTH + 60), t));
  jack.pin('R', f(-0.5), f(TABLE + 44), (t) => hold(t).lerp(LAID.clone().add(v(0.012, 0.02, 0.004)), ramp(f(TABLE - 6), f(TABLE + 30), t)).add(v(0, 0.05 * Math.sin(Math.PI * ramp(f(TABLE - 6), f(TABLE + 30), t)), 0)), { in: 0, out: 1, by: 'pinch' });
  pinchCoin(jack, f(-0.5), f(TABLE + 24), (t) => 5 * Math.sin((t - f(0)) * 0.09));
  jack.wrist(f(BOTH + 26), 'R', { roll: -52, flex: 12 }, 30).gaze(f(BOTH + 44), () => LOW, 0.5, 9).look(f(BOTH + 46), 'sedih.1', 10, { mouthW: 0.3 }).gaze(f(BOTH + 58), head(captain), 0.6, 9);
  say(f(BOTH + 62), 'j_botol', { nod: 0.35 });
  // Menunggu. Menelan ludah. Berat badannya pindah.
  jack.look(f(BOTH + 96), 'telan.1', 5).look(f(BOTH + 104), 'takut.3', 9, { sweat: 0 }).pose(f(BOTH + 100), { ox: 0.028, side: -2, bend: 8 }, 26, 'soft').gaze(f(BOTH + 116), () => LOW, 0.6, 10).pose(f(BOTH + 138), { ox: -0.012, side: 1 }, 24, 'soft');
  jack.gaze(f(ASK + 8), head(captain), 0.7, 11).pose(f(ASK + 6), { bend: 10, hr: 3, hp: 3 }, 18, 'soft');
  say(f(ASK + 20), 'j_sakit', { nod: 0.35 });
  jack.look(words(ASK + 20, 'j_sakit', 2) - 6, 'sedih.1', 10).pose(words(ASK + 20, 'j_sakit', 2) - 4, { hp: -7, hr: -4 }, 14, 'soft').gaze(words(ASK + 20, 'j_sakit', 2) - 2, () => v(-0.7, 0.9, 0.3), 0.4, 9).gaze(f(ASK + 84), head(captain), 0.7, 10).blink(f(ASK + 80), 4).pose(f(ASK + 82), { hp: 2, hr: 2 }, 16, 'soft').look(f(ASK + 88), 'takut.1', 10, { sweat: 0 });
  // Koinnya diletakkan. Telunjuknya menahan di atasnya, lalu mendorongnya.
  const push = (t: number) => ramp(f(TABLE + 56), f(TABLE + 84), t), press = (t: number) => LAID.clone().lerp(OFFER, push(t)).add(v(0.006, 0.0072 + 0.024 * (1 - ramp(f(TABLE + 36), f(TABLE + 46), t)), 0));
  jack.pose(f(TABLE - 8), { bend: 27, hp: 0, hr: 0, side: 0, ox: 0.01, re: 0, hip: 0.945 }, 30, 'soft').gaze(f(TABLE - 6), () => LAID, 0.6, 9).look(f(TABLE), 'sedih.1', 8).wrist(f(TABLE - 6), 'R', { roll: 58, flex: 34 }, 26);
  jack.pin('R', f(TABLE + 32), f(TABLE + 100), press, { in: 10, out: 18, by: 'index' }).hand(f(TABLE + 32), 'R', 'tunjuk', 10, { roll: 66, flex: 22, i1: 22, i2: 16 });
  coin.give(f(TABLE + 24), f(TABLE + 30), (t) => { const u = ramp(f(TABLE + 24), f(TABLE + 30), t), a = jack.pinched('R', t, 0.019); return { p: a.p.lerp(stage.world(LAID), u * u), q: a.q.slerp(lying(12), u), s: BIG }; });
  say(f(TABLE + 46), 'j_punya', { nod: 0.3 });
  cue(f(TABLE + 30), 'koin ditaruh', 0.8); cue(f(TABLE + 57), 'koin didorong', 0.7);
  jack.pose(f(TABLE + 100), { bend: 10, hip: 0.963, R: [0.16, -0.7, 0.36], ox: 0 }, 26, 'soft').hand(f(TABLE + 96), 'R', 'santai', 12).gaze(f(TABLE + 94), head(captain), 0.7, 10).look(f(TABLE + 98), 'takut.3', 10, { sweat: 0 });
  // Koin itu kembali ke arahnya.
  jack.gaze(f(TABLE + 118), () => EDGE, 0.6, 7).look(f(TABLE + 130), 'sadar.3', 7);
  jack.look(f(SINK + 8), 'sedih.1', 12).blink(f(SINK + 26), 5).gaze(f(SINK + 34), head(captain), 0.7, 12).pose(f(SINK + 30), { hp: 3 }, 16, 'soft').gaze(f(SINK + 58), () => v(-2.4, 1.75, -1.2), 0.75, 13).look(f(SINK + 62), 'sadar.3', 12).pose(f(SINK + 58), { bend: 5, hp: 5 }, 18, 'soft');
  // Diambil lagi, digenggam. Jalan ke pintu, pelan, kepalanya makin turun.
  jack.gaze(f(WALK - 8), () => EDGE, 0.6, 8).look(f(WALK - 4), 'sedih.1', 8).pose(f(WALK - 12), { bend: 22, hp: 0 }, 18, 'soft').pin('R', f(WALK - 12), f(WALK + 22), (t) => EDGE.clone().add(v(0.012, 0.022, 0.004)).lerp(v(0.0, 0.98, 0.3), ramp(f(WALK + 6), f(WALK + 24), t)), { in: 14, out: 10, by: 'pinch' }).hand(f(WALK - 12), 'R', 'cubit', 10, { roll: 58, flex: 30 }).hand(f(WALK + 12), 'R', 'kepal', 10, { roll: 0, flex: 6 });
  pinchCoin(jack, f(WALK + 3), f(WALK + 14));
  jack.pose(f(WALK + 14), { bend: 11, hp: -15, R: [0.18, -0.9, 0.16], L: [0.18, -0.93, 0.08] }, 22, 'soft').gaze(f(WALK + 18), null, 0, 12);
  const out = travel(jack, f(WALK + 24), [[0.55, 0.72], [1.4, 1.02], [2.36, 0.98]], { speed: 0.74, swivel: 125, swing: 0.4, low: 0.1, out: 14 });
  stage.footsteps(jack, 'langkah kayu', f(WALK + 20), out.to, 0.55);
  // Lewat di depan botol yang baru digantung. Setengah meter. Matanya ke situ, tangannya tidak.
  jack.gaze(out.arrive - 34, (t) => bottleAt(HERO, t), 0.7, 14).gaze(f(SILL - 30), () => v(9, 1.9, 1.2), 0.6, 18);
  // Di ambang pintu. Langitnya oranye. Dia harus pulang dengan tangan kosong.
  jack.look(f(SILL - 20), 'sedih.1', 12).pose(f(SILL - 24), { bend: 5, hp: -4, hr: 0 }, 22, 'soft');
  jack.pin('R', f(SILL + 14), f(SILL + 74), (t) => stage.inSet(jack.part('chest', t, [-0.1, -0.24, 0.27])), { in: 18, out: 16, by: 'palm' }).hand(f(SILL + 14), 'R', 'buka', 18, { roll: -86, flex: 34, spread: 2, i1: 14, m1: 15, r1: 16, p1: 18 });
  palmCoin(jack, 'R', f(SILL + 24), f(SILL + 60));
  jack.gaze(f(SILL + 18), (t) => jack.headAt(t).add(v(0.3, -0.42, 0.08)), 0.7, 12).look(f(SILL + 24), 'sedih.2', 14, { tear: 0 }).gaze(f(SILL + 54), (t) => bottleAt(HERO, t), 0.8, 13).look(f(SILL + 58), 'sadar.3', 10).hand(f(SILL + 54), 'R', 'kepal', 9, { roll: -40, flex: 8 });
  // Tinggal mengulurkan tangan. Dia menutup matanya sebentar, dan berbalik.
  jack.look(f(SILL + 100), 'kesal.1', 10, { mouthOpen: 0 }).gaze(f(SILL + 106), () => v(2.9, 1.0, 0.3), 0.5, 10).look(f(SILL + 122), 'sedih.1', 8).pose(f(SILL + 60), { R: [0.18, -0.8, 0.22] }, 18, 'soft');
  const back = travel(jack, f(TURN - 20), [[1.3, 1.24], [0.2, 1.46], [SPOT.x, SPOT.z]], { speed: 1.5, swing: 0.6, turn: -168, out: 10 });
  stage.footsteps(jack, 'langkah kayu', f(TURN - 20), back.to, 0.7);
  // Matanya lebih dulu berbalik, lalu kepalanya, lalu badannya.
  jack.gaze(f(TURN - 23), () => v(0.2, 1.4, 1.5), 0.8, 9).gaze(f(TURN + 2), head(captain), 0.8, 10).look(f(TURN + 4), 'takut.1', 8, { sweat: 0 });
  const down = back.arrive - 1;
  jack.pose(down, { ...kneel(jack, { low: 0.12 }), ...SPOT, yaw: -170, bend: 8, hp: 6 }, 17, 'soft');
  cue(down + 15, 'lutut jatuh', 1);
  // Dua tangannya terulur, koinnya di telapak.
  const offer = (s: number, y: number) => (t: number) => GIVE.clone().add(v(0.012 * s, y + 0.004 * Math.sin(t * 0.31 + s), 0.004));
  jack.pin('R', down + 14, f(LEN), offer(-1, 0), { in: 16, out: 0, by: 'palm' }).pin('L', down + 14, f(LEN), offer(1, -0.045), { in: 18, out: 0, by: 'palm' }).pose(down + 12, { re: -35, le: -32 }, 12, 'soft');
  jack.hand(down + 14, 'R', 'buka', 14, { roll: -66, flex: -22, dev: 17, spread: 1, i1: 12, m1: 13, r1: 14, p1: 15 }).hand(down + 14, 'L', 'buka', 14, { roll: -71, flex: -17, dev: 22, spread: 1, i1: 14, m1: 15, r1: 16, p1: 18 });
  palmCoin(jack, 'R', down + 26, f(FIST + 58));
  say(f(BEG + 8), 'j_namanya', { nod: 0.4 }); say(f(BEG + 58), 'j_umurnya', { nod: 0.4 });
  jack.look(f(BEG), 'sedih.1', 8).pose(words(BEG + 8, 'j_namanya', 1), { hr: 5, hp: 10 }, 14, 'soft').look(f(BEG + 40), 'telan.1', 6).look(f(BEG + 50), 'sedih.2', 10, { tear: 0.5 }).pose(words(BEG + 58, 'j_umurnya', 1), { hp: 3, hr: -3 }, 12, 'soft').pose(f(BEG + 110), { hp: 11, hr: 2 }, 18, 'soft').look(f(BEG + 108), 'takut.1', 12, { sweat: 0 });
  // Sedetik ia mengira akan diberi.
  jack.look(f(HOPE + 40), 'sadar.3', 12).look(f(HANDS + 6), 'sedih.1', 12).gaze(f(FIST - 8), () => GIVE, 0.6, 12);
  const shut = f(FIST + 34);
  jack.hand(shut, 'R', 'kepal', 24, { roll: -62, flex: -8, dev: 10 }).hand(shut + 4, 'L', 'cengkeram', 26, { roll: -70, flex: -10, dev: 16 }).look(shut + 10, 'sadar.3', 12);
  // "Temani dia malam ini." Ia mengerti.
  jack.gaze(f(FIST + 78), head(captain), 0.6, 10).look(f(FIST + 110), 'sadar.3', 10).pose(f(LAST - 10), { hp: 5, hr: 0 }, 16, 'soft').gaze(f(LAST + 26), () => v(-0.86, 0.8, 0.2), 0.45, 16).look(f(LAST + 34), 'sedih.1', 18).blink(f(LAST + 58), 6).look(f(LAST + 78), 'sedih.2', 20, { tear: 0.8 }).pose(f(LAST + 40), { bend: 13, hp: -3 }, 44, 'soft').gaze(f(LAST + 112), (t) => bottleAt(HERO, t), 0.8, 18).look(f(LAST + 122), 'sadar.3', 14, { tear: 0.5 });
  jack.tremble(f(LAST + 40), f(LEN), 0.25, 7);
  breathe(jack, f(-12), f(LEN) - 0.1, { rate: 24, deep: 0.5 });

  /* ───────── Kapten ───────── */
  const quill = writing(f(-10), f(TABLE + 96)), later = writing(f(SINK + 6), f(HOPE + 4)), again = writing(f(LAST + 78), f(LEN) + 5);
  // Ujung penanya: menulis, mencelup, lalu mendorong koin itu balik.
  const shove = (t: number) => { const u = ramp(f(TABLE + 118), f(TABLE + 142), t); return OFFER.clone().lerp(EDGE, u); };
  const ink = (t: number) => {
    if (t < f(TABLE + 96)) { const d = ramp(f(WRITE - 46), f(WRITE - 34), t) * (1 - ramp(f(WRITE - 24), f(WRITE - 10), t)); return quill(t).lerp(v(INK[0], DESK + 0.085, INK[2]), d).add(v(0, 0.06 * Math.sin(Math.PI * Math.min(1, Math.max(ramp(f(WRITE - 46), f(WRITE - 34), t) * (1 - ramp(f(WRITE - 34), f(WRITE - 33), t)), ramp(f(WRITE - 24), f(WRITE - 10), t) * (1 - ramp(f(WRITE - 10), f(WRITE - 9), t))))), 0)); }
    if (t < f(SINK + 6)) { const a = quill(f(TABLE + 96)), b = OFFER.clone().add(v(-0.036, 0.012, 0)), near = ramp(f(TABLE + 100), f(TABLE + 116), t), home = ramp(f(TABLE + 146), f(SINK + 4), t); return a.clone().lerp(b, near).add(shove(t).sub(OFFER)).lerp(later(f(SINK + 6)), home).add(v(0, 0.05 * Math.sin(Math.PI * near) + 0.05 * Math.sin(Math.PI * home), 0)); }
    // Penanya berhenti dan terangkat waktu ia mendengar umurnya, lalu turun lagi ke buku.
    const halt = later(f(HOPE + 4)).add(v(-0.02, 0.05, 0));
    return t < f(HOPE + 4) ? later(t) : t < f(LAST + 60) ? later(f(HOPE + 4)).lerp(halt, ramp(f(HOPE + 4), f(HOPE + 18), t)) : t < f(LAST + 78) ? halt.lerp(again(f(LAST + 78)), ramp(f(LAST + 60), f(LAST + 78), t)) : again(t);
  };
  coin.give(f(TABLE + 30), f(WALK + 3), (t) => ({ p: stage.world(t < f(TABLE + 100) ? LAID.clone().lerp(OFFER, push(t)) : shove(t)), q: lying(12 + 24 * push(t) + 40 * ramp(f(TABLE + 118), f(TABLE + 142), t)), s: BIG }));
  captain.pose(f(-0.5), { ...flat, ...SEAT, y: F, yaw: 90, ...sit(captain, { seat: 0.475, back: 0.36, wide: 0.13 }), bend: 15, hp: -12, L: [0.3, -0.33, 0.62] }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), ink, 0.8, 0.1);
  captain.hand(f(-0.5), 'R', 'cubit', 1, { roll: 36, flex: 14 }, 'cut').hand(f(-0.5), 'L', 'rata', 1, { roll: 60, flex: 10 }, 'cut');
  captain.pin('R', f(-0.5), f(HANDS + 2), (t) => ink(t).add(v(-0.03, 0.05, 0.012)), { in: 0, out: 12, by: 'pinch' }).pin('L', f(-0.5), f(HANDS + 2), [BOOK[0] - 0.03, DESK + 0.035, BOOK[2] - 0.12], { in: 0, out: 12, by: 'palm' });
  pen(f(-0.5), f(HANDS + 4), ink);
  for (const [a, b] of [[4, WRITE - 50], [WRITE - 6, TABLE + 92], [SINK + 10, HOPE], [LAST + 82, LEN - 12]]) for (let t = a; t < b; t += 31) cue(f(t), 'pena', 0.8);
  captain.gaze(f(WRITE - 48), () => v(...INK), 0.7, 6).gaze(f(WRITE - 20), ink, 0.8, 8).pose(f(WRITE - 50), { bend: 34, twist: 8 }, 14, 'soft').pose(f(WRITE - 22), { bend: 15, twist: 0 }, 16, 'soft');
  say(f(WRITE + 14), 'k_tentara', { nod: 0.3 });
  captain.look(f(WRITE + 6), 'bosan.4', 10).look(f(WRITE + 82), 'bosan.1', 10).pose(words(WRITE + 14, 'k_tentara', 2), { hr: -3 }, 14, 'soft').pose(f(WRITE + 84), { hr: 0 }, 12, 'soft');
  captain.gaze(f(TABLE + 98), () => OFFER, 0.6, 8).pose(f(TABLE + 98), { bend: 36, twist: 6 }, 18, 'soft').pose(f(TABLE + 118), { bend: 49, twist: 8 }, 20, 'soft').pose(f(TABLE + 146), { bend: 15, twist: 0 }, 20, 'soft').gaze(f(TABLE + 148), ink, 0.8, 9);
  say(f(TABLE + 128), 'k_dijual', { nod: 0.2 });
  cue(f(TABLE + 119), 'koin didorong', 0.9);
  // Penanya berhenti. Matanya dulu yang naik, lalu kepalanya.
  captain.gaze(f(HOPE + 6), head(jack), 0.25, 9).look(f(HOPE + 8), 'tenang', 12).gaze(f(HOPE + 20), head(jack), 0.9, 14).pose(f(HOPE + 14), { twist: 34, bend: 8, hp: -4 }, 24, 'soft').look(f(HOPE + 34), 'sedih.1', 18, { mouthOpen: 0 });
  captain.gaze(f(HOPE + 52), (t) => bottleAt(HERO, t), 0.55, 12).gaze(f(HOPE + 74), head(jack), 0.9, 12).look(f(HOPE + 72), 'tenang', 14, { mouthCurve: -0.5, browTiltL: 0.25, browTiltR: 0.25 }).blink(f(HOPE + 70), 5);
  say(f(HOPE + 84), 'k_seratus', { nod: 0.35 });
  captain.pose(words(HOPE + 84, 'k_seratus', 4), { hr: -5 }, 14, 'soft').pose(words(HOPE + 84, 'k_seratus', 5), { hr: 2, hp: -7 }, 16, 'soft').look(words(HOPE + 84, 'k_seratus', 6), 'bosan.4', 14);
  // Berdiri, dua langkah, membungkuk. Tangannya menutup tangan Jack.
  const rise = f(HANDS + 2), palmAt = (s: number, y: number) => (t: number) => GIVE.clone().add(v(0.018 * s, y, -0.012)).lerp(v(-0.98, 1.16, 0.62), ramp(f(FIST + 116), f(FIST + 134), t));
  captain.pose(rise - 9, { x: -1.14, bend: 18 }, 13, 'soft').pose(rise + 1, { twist: 0, x: -1.16, z: 0.0, oz: 0, hip: hipFor(captain, 0.9 * 1.05), bend: 14, hp: -6, hr: 0, stance: 0.1 }, 24, 'soft').pose(rise + 6, { L: [0.18, -0.9, 0.14], R: [0.18, -0.9, 0.14] }, 18, 'soft').hand(rise + 4, 'A', 'santai', 12);
  const step = travel(captain, rise + 25, [[-1.17, 0.62]], { speed: 1.0, swivel: 250, turn: 14, swing: 0.3, out: 6 });
  stage.footsteps(captain, 'langkah kayu', rise + 25, step.to, 0.8);
  captain.pose(step.arrive + 4, { bend: 52, hp: 4, hip: 0.86 }, 22, 'soft').gaze(step.arrive, () => GIVE, 0.7, 9).look(step.arrive, 'tenang', 9);
  captain.pin('R', f(FIST + 14), f(FIST + 136), palmAt(1, 0.034), { in: 26, out: 16, by: 'palm' }).pin('L', step.arrive + 2, f(FIST + 130), palmAt(-1, -0.085), { in: 18, out: 18, by: 'palm' });
  captain.pose(step.arrive, { re: -20, le: -5 }, 14, 'soft').hand(step.arrive, 'R', 'buka', 12, { roll: 107, flex: -17, dev: -22, spread: 0, i1: 10, m1: 10, r1: 12, p1: 14 }).hand(step.arrive, 'L', 'buka', 12, { roll: -108, flex: 52, dev: 14, spread: 0, i1: 12, m1: 12, r1: 14, p1: 16 }).hand(shut - 2, 'R', 'genggam', 22, { roll: 107, flex: -17, dev: -22 }).hand(shut, 'L', 'genggam', 22, { roll: -108, flex: 52, dev: 14 });
  say(f(FIST + 48), 'k_pulang', { nod: 0.25 }); say(f(FIST + 82), 'k_temani', { nod: 0.25 });
  captain.gaze(f(FIST + 44), head(jack), 0.7, 10).look(f(FIST + 40), 'sedih.1', 12, { mouthOpen: 0 });
  // Kembali ke bukunya, seolah tidak terjadi apa-apa.
  captain.pose(f(FIST + 118), { bend: 6, hp: 0, L: [0.18, -0.9, 0.12], R: [0.18, -0.9, 0.12], hip: 0.962 }, 20, 'soft').hand(f(FIST + 122), 'A', 'santai', 12).look(f(FIST + 126), 'tenang', 12);
  const home = travel(captain, f(LAST + 6), [[-1.14, 0.02]], { speed: 0.6, face: 14, turn: 90, swing: 0.4, out: 6 });
  captain.gaze(f(LAST + 4), () => v(-0.75, DESK, 0), 0.6, 12).pose(home.to - 6, { ...SEAT, x: -1.13, ...sit(captain, { seat: 0.475, back: 0.36, wide: 0.13 }), bend: 14, hp: -12, L: [0.3, -0.12, 0.6] }, 22, 'soft').pose(home.to + 12, { x: SEAT.x }, 18, 'soft');
  pen(home.to + 12, f(LEN) + 1, ink);
  captain.pin('L', home.to + 6, f(LEN) + 1, [BOOK[0] - 0.03, DESK + 0.035, BOOK[2] - 0.12], { in: 14, out: 0, by: 'palm' }).pin('R', home.to + 6, f(LEN) + 1, (t) => ink(t).add(v(-0.03, 0.05, 0.012)), { in: 20, out: 0, by: 'pinch' }).hand(home.to + 4, 'R', 'cubit', 10, { roll: 36, flex: 14 }).gaze(home.to + 8, ink, 0.8, 9).look(home.to + 8, 'bosan.1', 10);
  stage.footsteps(captain, 'langkah kayu', f(LAST + 6), home.to, 0.6);
  breathe(captain, f(-12), f(LEN) - 0.1, { rate: 15, deep: 0.35 });

  /* ───────── Sersan: menggantung botol satu per satu. Ia mendengar semuanya. ───────── */
  const pegs = [HERO - 2, HERO - 1, HERO], when = [150, 560, WALK + 40], side = (i: number) => pegAt(i)[0];
  for (let i = 0; i < HERO - 2; i++) hung(i, f(-1), f(LEN) + 0.5);
  hung(HERO + 1, f(-1), f(LEN) + 0.5);
  sergeant.pose(f(-0.5), { ...flat, x: side(HERO - 2) - 0.02, z: 1.7, y: F, yaw: 6, hip: 0.962, stance: 0.1, L: [0.12, -0.5, 0.5] }, 1, 'cut').look(f(-0.5), 'bosan.2', 1, {}, 'cut').gaze(f(-0.5), () => bottleAt(HERO - 2), 0.5, 0.1);
  sergeant.hand(f(-0.5), 'L', 'kepal', 1, { flex: 6 }, 'cut').hand(f(-0.5), 'R', 'cubit', 1, {}, 'cut');
  pegs.forEach((i, k) => {
    const t0 = f(when[k]), peg = pegWorld(i), from = (t: number) => sergeant.part('Ltip', t, [0, 0.01, 0.02]);
    sergeant.pin('R', t0 - 34, t0 + 6, (t) => from(t).lerp(peg.clone().add(v(0, 0.012 + 0.05 * Math.sin(Math.PI * ramp(t0 - 24, t0, t)), -0.012)), ramp(t0 - 24, t0, t)), { space: 'world', in: 10, out: 14, by: 'pinch' });
    dangling(t0 - 24, t0, (t) => sergeant.part('Rtip', t));
    hung(i, t0, f(LEN) + 0.5); nudge(i, t0, k === 2 ? 0.26 : 0.2, k === 2 ? 170 : 60); nudge(i - 1, t0 + 3, 0.08); cue(t0, 'botol digantung', k === 2 ? 0.9 : 0.6);
    sergeant.gaze(t0 - 32, (t) => sergeant.headAt(t).add(v(0.12, -0.45, 0.3)), 0.5, 8).gaze(t0 - 20, () => stage.inSet(peg), 0.6, 8);
  });
  [2, 1, 0].forEach((k) => dangling(f(-1), f(when[2 - k] - 24), (t) => sergeant.part('L', t, [0.01, -0.03, 0.016 * (k - 1)]), { sway: (t) => 0.07 * Math.sin(t * 0.13 + k * 1.4), turn: Math.PI + (k - 1) * 0.5 }));
  // Mundur ke peti untuk botol berikutnya. Waktu Jack bilang anaknya sakit, tangannya berhenti.
  const hear = travel(sergeant, f(ASK - 10), [[0.95, 1.5], [0.48, 1.42]], { speed: 0.72, turn: -152, sway: 1.7, swing: [0, 0.3] });
  stage.footsteps(sergeant, 'langkah kayu', hear.from, hear.to, 0.2);
  sergeant.gaze(f(BOTH + 70), head(jack), 0.6, 12).look(f(BOTH + 74), 'tenang', 10).gaze(f(BOTH + 112), () => v(1.1, 0.5, 1.4), 0.5, 11);
  sergeant.gaze(f(ASK + 50), head(jack), 0.8, 13).look(f(ASK + 56), 'sedih.1', 14, { mouthOpen: 0 }).gaze(f(WRITE + 10), () => v(0.6, 1.1, 2.0), 0.5, 13).look(f(WRITE + 14), 'bosan.2', 12);
  const along = travel(sergeant, f(TABLE + 6), [[side(HERO - 1) - 0.02, 1.7]], { speed: 0.6, turn: 6, sway: 1.7, swing: 0.3 });
  const next = travel(sergeant, f(when[1] + 40), [[side(HERO) - 0.05, 1.68]], { speed: 0.6, turn: 6, sway: 1.7, swing: 0.3 });
  stage.footsteps(sergeant, 'langkah kayu', along.from, along.to, 0.25); stage.footsteps(sergeant, 'langkah kayu', next.from, next.to, 0.25);
  // Jack lewat di belakangnya. Ia tidak berani menatapnya lama, lalu menyingkir ke peti.
  sergeant.pose(f(WALK + 74), { yaw: 72 }, 26, 'soft');
  const aside = travel(sergeant, f(WALK + 118), [[1.4, 1.8]], { speed: 0.65, turn: 118, sway: 1.7, swing: 0.3 });
  stage.footsteps(sergeant, 'langkah kayu', aside.from, aside.to, 0.25);
  sergeant.gaze(f(WALK + 62), head(jack), 0.85, 14).look(f(WALK + 66), 'sedih.1', 14, { mouthOpen: 0 }).pose(f(WALK + 64), { L: [0.18, -0.9, 0.14], R: [0.18, -0.9, 0.14] }, 24, 'soft').hand(f(WALK + 64), 'A', 'santai', 14).gaze(f(SILL - 26), () => v(1.2, 0.2, 1.2), 0.6, 15);
  sergeant.gaze(f(TURN + 4), head(jack), 0.85, 12).look(f(TURN + 10), 'sadar.3', 12).pose(f(TURN + 20), { yaw: -96, twist: 0 }, 40, 'soft').look(f(BEG + 20), 'sedih.1', 16, { mouthOpen: 0 }).gaze(f(HOPE + 60), head(captain), 0.6, 14).gaze(f(HOPE + 130), head(jack), 0.7, 14).gaze(f(FIST - 20), () => v(0.7, 0.1, 1.1), 0.7, 18).pose(f(FIST - 20), { hp: -8, bend: 6 }, 24, 'soft');
  breathe(sergeant, f(-12), f(LEN) - 0.1, { rate: 17, deep: 0.4 });
  cue(f(2), 'suasana sore', 0.6); cue(f(HOPE + 6), 'tarik napas', 0.6);
});

/* ───────── Cahaya: matahari sore lewat jeruji di belakang kapten, dan halaman yang terang di balik pintu ───────── */
const { from, to } = inShot('koin');
lamps.beam(from, to, { at: [-6.9, 2.2, -0.5], aim: [0.02, 1.6, 0.2], color: 0xffb870, power: 21, angle: 12, soft: 0.25, reach: 22, near: 3 });
lamps.glow(from, to, { at: [1.9, 1.75, 0.95], color: 0xffc99a, power: 1.0, reach: 5.5 });
lamps.glow(from, to, { at: [-0.9, 1.75, -1.5], color: 0xffc296, power: 0.55, reach: 4.2 });
lamps.glow(from, to, { at: [-5.3, 2.5, -0.1], color: 0xffb070, power: 5, reach: 5.6 });
lamps.fill(from, to, { color: 0xffe0c4, power: 0.32 });
