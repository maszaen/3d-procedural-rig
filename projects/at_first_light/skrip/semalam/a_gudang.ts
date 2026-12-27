/** Semalam · 2. Gudang obat. Jack meminta satu botol, ditolak, tidak sanggup pulang, dan meminta sekali lagi sambil berlutut. */
import { doing } from 'rigmo/sim/acting/doing';
import { single, two } from 'rigmo/sim/acting/framing';
import { breathe } from 'rigmo/sim/acting/idle';
import { head } from 'rigmo/sim/acting/moves';
import { hipFor, sit } from 'rigmo/sim/acting/postures';
import { travel } from 'rigmo/sim/acting/travel';
import { daylight, doorstep, resumed, SEAT } from './a_ketuk';
import { BOOK, bottleAt, gate, HERO, INK, pen, writing } from './gudang';
import { BIG, coin, palmCoin, pinchCoin } from './koin';
import { captain, cue, DESK, jack, leave, lying, on, ramp, say, secs, sergeant, show, stage, v } from './panggung';

/** Sudut kamera, berurutan. Dari `SILL` ke bawah waktunya mengikuti langkah Jack. */
const BOTH = 0, ASK = 164, WRITE = 276, TABLE = 366, SHOO = 516, SINK = 582, SHELF = 666, WALK = 754;
/** Koin saat diletakkan, saat didorong, dan sesudah dikembalikan kapten. */
const LAID = v(-0.4, DESK + 0.004, 0.02), OFFER = v(-0.5, DESK + 0.004, 0), EDGE = v(-0.335, DESK + 0.004, 0.06);
/** Tempat ia berhenti sebelum berlutut: lututnya turun selangkah di depannya. */
const SPOT = { x: -0.76, z: 1.55 };
/** Tangannya yang terulur saat berlutut. */
const GIVE = v(-0.86, 0.84, 0.95);

const jam = (n: number) => show.find('koin').f(n), calm = { size: 'close', mm: 70 } as const;
show.scene('koin', (f) => {
  const words = (t: number, id: Parameters<typeof on>[1], n: number) => on(f(t), id, n);

  /* ───────── Jack ───────── */
  // Koinnya dikeluarkan dari saku dan diangkat ke depan dadanya.
  const LOW = v(-0.17, 1.03, 0.14), pocket = (t: number) => stage.inSet(jack.part('pelvis', t, [-0.17, 0, 0.05])), hold = (t: number) => pocket(t).lerp(LOW, ramp(f(20), f(46), t)).add(v(0, 0.002 * Math.sin((t - f(0)) * 0.37), 0));
  jack.pin('R', f(4), f(TABLE + 44), (t) => hold(t).lerp(LAID.clone().add(v(0.012, 0.02, 0.004)), ramp(f(TABLE - 6), f(TABLE + 30), t)).add(v(0, 0.05 * Math.sin(Math.PI * ramp(f(TABLE - 6), f(TABLE + 30), t)), 0)), { in: 12, out: 1, by: 'pinch' }).hand(f(3), 'R', 'cubit', 10, { roll: -64, flex: -40, dev: -13 }).hand(f(20), 'R', 'tunjukkan', 18, { roll: -52, flex: 12 }).pose(f(18), { re: -20 }, 14, 'soft'); cue(f(12), 'saku', 0.5);
  pinchCoin(jack, f(24), f(TABLE + 24), (t) => 5 * Math.sin((t - f(0)) * 0.09));
  jack.gaze(f(BOTH + 22), () => LOW, 0.6, 9).look(f(BOTH + 40), 'sedih.1', 10, { mouthW: 0.3 }).gaze(f(BOTH + 48), head(captain), 0.7, 10);
  say(f(BOTH + 62), 'j_botol', { nod: 0.35 });
  // Tangan kirinya ikut bicara: menunjuk ke botol-botol itu, ke dadanya sendiri, lalu terbuka kosong.
  jack.pose(f(BOTH + 56), { L: [0.42, -0.24, 0.6] }, 13, 'soft').hand(f(BOTH + 56), 'L', 'buka', 11, { roll: -50, spread: 2 }).pose(f(BOTH + 98), { L: [0.18, -0.93, 0.08] }, 18, 'soft').hand(f(BOTH + 98), 'L', 'santai', 14);
  jack.pose(f(ASK + 14), { L: [-0.2, -0.34, 0.42] }, 16, 'soft').hand(f(ASK + 14), 'L', 'santai', 12, { roll: 30, flex: 10 }).pose(f(ASK + 82), { L: [0.18, -0.93, 0.08] }, 24, 'soft').hand(f(ASK + 82), 'L', 'santai', 16);
  jack.pose(f(TABLE + 42), { L: [0.36, -0.36, 0.6] }, 14, 'soft').hand(f(TABLE + 42), 'L', 'buka', 12, { roll: -78, spread: 3 }).pose(f(TABLE + 104), { L: [0.18, -0.93, 0.08] }, 22, 'soft').hand(f(TABLE + 104), 'L', 'santai', 14);
  // Menunggu. Menelan ludah. Berat badannya pindah.
  jack.look(f(BOTH + 96), 'telan.1', 5).look(f(BOTH + 104), 'takut.3', 9, { sweat: 0 }).pose(f(BOTH + 100), { ox: 0.028, side: -2, bend: 8 }, 26, 'soft').gaze(f(BOTH + 116), () => LOW, 0.6, 10).pose(f(BOTH + 138), { ox: -0.012, side: 1 }, 24, 'soft');
  jack.gaze(f(ASK + 8), head(captain), 0.7, 11).pose(f(ASK + 6), { bend: 10, hr: 3, hp: 3 }, 18, 'soft');
  say(f(ASK + 20), 'j_sakit', { nod: 0.35 });
  jack.look(words(ASK + 20, 'j_sakit', 2) - 6, 'sedih.1', 10).pose(words(ASK + 20, 'j_sakit', 2) - 4, { hp: -7, hr: -4 }, 14, 'soft').gaze(words(ASK + 20, 'j_sakit', 2) - 2, () => v(-0.7, 0.9, 0.3), 0.4, 9).gaze(f(ASK + 84), head(captain), 0.7, 10).blink(f(ASK + 80), 4).pose(f(ASK + 82), { hp: 2, hr: 2 }, 16, 'soft').look(f(ASK + 88), 'takut.1', 10, { sweat: 0 });
  // Koinnya diletakkan. Telunjuknya menahan di atasnya, lalu mendorongnya.
  const push = (t: number) => ramp(f(TABLE + 56), f(TABLE + 84), t), press = (t: number) => LAID.clone().lerp(OFFER, push(t)).add(v(0.006, 0.0072 + 0.024 * (1 - ramp(f(TABLE + 36), f(TABLE + 46), t)), 0));
  jack.pose(f(TABLE - 8), { bend: 27, hp: 0, hr: 0, side: 0, ox: 0.01, re: 0, hip: 0.945 }, 30, 'soft').gaze(f(TABLE - 6), () => LAID, 0.6, 9).look(f(TABLE), 'sedih.1', 8).wrist(f(TABLE - 6), 'R', { roll: 58, flex: 34 }, 26);
  // Tangannya di ujung jangkauannya: badannya ikut condong sedikit ke meja.
  jack.pose(f(TABLE + 6), { oz: 0.035 }, 22, 'soft').pose(f(TABLE + 104), { oz: 0 }, 20, 'soft').pose(f(SHELF + 56), { oz: 0.035 }, 20, 'soft').pose(f(SHELF + 114), { oz: 0 }, 18, 'soft');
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
  const j = doing(stage, jack, f(WALK + 24), { steps: 'langkah kayu', loud: 0.55 });
  j.go([[0.55, 0.72], [1.5, 1.05], gate.stand('push').at], { speed: 0.78, swivel: 125, swing: 0.4, low: 0.08, eyes: null });
  // Lewat di depan botol yang baru digantung. Setengah meter. Matanya ke situ, tangannya tidak.
  jack.gaze(j.t - 40, (t) => bottleAt(HERO, t), 0.7, 14);
  // Pintunya didorong. Di ambang itu langitnya oranye. Dia harus pulang dengan tangan kosong.
  jack.pose(j.t - 22, { bend: 6 }, 16, 'soft');
  j.wait(3).push(gate, { sill: 0.12, wide: 78, slow: 1.25, walk: { floor: doorstep, low: 0.08 } });
  cue(j.when.open - 3, 'gerendel', 0.6); cue(j.when.open + 2, 'pintu pelan', 0.7);
  const SILL = Math.round(j.t - f(0)), NEAR = SILL + 62, TURN = SILL + 142;
  jack.gaze(f(SILL - 14), () => v(9, 2.1, 1.2), 0.6, 18).look(f(SILL - 10), 'sedih.1', 12).pose(f(SILL - 6), { bend: 4, hp: -4, hr: 0 }, 22, 'soft');
  jack.pin('R', f(SILL + 14), f(SILL + 74), (t) => stage.inSet(jack.part('chest', t, [-0.1, -0.24, 0.3])), { in: 18, out: 18, by: 'palm' }).hand(f(SILL + 14), 'R', 'buka', 18, { roll: -86, flex: 34, spread: 2, i1: 14, m1: 15, r1: 16, p1: 18 });
  palmCoin(jack, 'R', f(SILL + 24), f(SILL + 60));
  jack.gaze(f(SILL + 18), (t) => jack.headAt(t).add(v(0.3, -0.42, 0.08)), 0.7, 12).look(f(SILL + 24), 'sedih.2', 14, { tear: 0 }).gaze(f(SILL + 54), (t) => bottleAt(HERO, t), 0.8, 13).look(f(SILL + 58), 'sadar.3', 10).hand(f(SILL + 54), 'R', 'kepal', 9, { roll: -40, flex: 8 });
  // Tinggal mengulurkan tangan. Dia tidak bisa pulang begini. Dia berbalik.
  jack.look(f(SILL + 100), 'kesal.1', 10, { mouthOpen: 0 }).gaze(f(SILL + 106), () => v(9, 0.6, 1.2), 0.4, 10).look(f(SILL + 122), 'sedih.1', 8);
  j.until(f(TURN - 12)).go([[1.5, 1.2], [0.2, 1.55], [SPOT.x, SPOT.z]], { speed: 1.4, swing: 0.6, floor: doorstep, eyes: head(captain), loud: 0.7 }).face(-170, { swivel: 210, swing: 0 });
  jack.look(f(TURN + 4), 'takut.1', 8, { sweat: 0 });
  // Lemas: satu lutut dulu, baru yang kedua.
  j.wait(2).kneel({ first: 'R', drift: 0.24, low: 0.12, brace: false });
  const long = (id: Parameters<typeof secs>[0]) => Math.round(secs(id) * 24), PLEAD = 6, FEVER = PLEAD + long('j_mohon') + 8, NAME = 10, PLEASE = NAME + long('j_namanya') + 8;
  const down = j.t - 26, BEG = Math.round(j.t - f(0) + 2), SICK = BEG + FEVER - 4, CRIES = SICK + long('j_panas') + 14, HOPE = CRIES + PLEASE + long('j_tolong') + 12, HANDS = HOPE + 282, FIST = HANDS + 86, SMIRK = FIST + 112, LAST = SMIRK + 108, LEN = LAST + 164;
  jack.pose(j.t - 30, { bend: 8, hp: 6 }, 20, 'soft'); cue(j.t - 50, 'lutut jatuh', 0.9); cue(j.t - 28, 'lutut jatuh', 0.7);
  // Dua tangannya terulur, koinnya di telapak.
  const offer = (s: number, y: number) => (t: number) => GIVE.clone().add(v(0.012 * s, y + 0.004 * Math.sin(t * 0.31 + s), 0.004));
  // Kedua telapaknya berdampingan di depan dadanya, koinnya di yang kanan. Waktu kaptennya mendekat, yang kanan diulurkan lebih jauh.
  const reached = (t: number) => ramp(f(HANDS + 6), f(HANDS + 34), t);
  // Selagi ia menangis dagunya turun ke dada: kedua tangannya ikut turun, tidak pernah menyentuh mukanya.
  const sunk = (t: number) => v(0, -0.1, -0.035).multiplyScalar(ramp(f(BEG + 34), f(BEG + 64), t) * (1 - ramp(f(HOPE + 4), f(HOPE + 26), t)));
  jack.pin('R', down + 14, f(LAST + 130), (t) => offer(-1, 0)(t).add(v(0.05, 0.1, 0.13).multiplyScalar(1 - reached(t))).add(sunk(t)), { in: 16, out: 30, by: 'palm' }).pin('L', down + 14, f(LAST + 126), (t) => offer(1, 0)(t).add(v(-0.13, 0.05, 0.1)).add(sunk(t)), { in: 18, out: 30, by: 'palm' }).pose(down + 12, { re: -35, le: -32 }, 12, 'soft');
  jack.hand(down + 14, 'A', 'buka', 14, { roll: -72, flex: 2, spread: 1, i1: 13, m1: 14, r1: 15, p1: 17 }).wrist(f(HANDS + 8), 'R', { roll: -66, flex: -22, dev: 17 }, 24);
  palmCoin(jack, 'R', down + 26, f(FIST + 58));
  // "Kumohon! Satu aja, Kapten... anak saya butuh banget!" Lututnya baru menyentuh lantai, suaranya sudah pecah.
  const beg = f(BEG + PLEAD), sick = f(BEG + FEVER), name = f(CRIES + NAME), please = f(CRIES + PLEASE), sob = (t: number, k = 1) => { jack.kick(t, 'bend', 4.5 * k, 2.2, 6).kick(t + 1, 'hp', -5 * k, 2.4, 6); };
  say(beg, 'j_mohon', { nod: 0.7 }); say(sick, 'j_panas', { nod: 0.4 }); say(name, 'j_namanya', { nod: 0.35 }); say(please, 'j_tolong', { nod: 0.5 });
  jack.look(beg - 6, 'takut.1', 6, { sweat: 0, tear: 0.3 }).pose(beg - 2, { bend: 14, hp: 10 }, 9, 'soft').look(on(beg, 'j_mohon', 2), 'sedih.2', 8, { tear: 0.6 }).pose(on(beg, 'j_mohon', 4), { hp: 6, hr: 5, bend: 11 }, 12, 'soft').look(on(beg, 'j_mohon', 6), 'sedih.1', 7, { tear: 0.8 }).kick(on(beg, 'j_mohon', 8), 'bend', 5, 2.4, 9);
  // Badannya panas terus. Matanya turun, melihat anaknya di rumah.
  jack.gaze(sick - 4, () => v(-0.7, 0.62, 1.0), 0.5, 11).look(sick + 6, 'sedih.2', 9, { tear: 0.9 }).pose(sick, { hp: -9, hr: -4, bend: 9 }, 14, 'soft').gaze(on(sick, 'j_panas', 4) - 2, head(captain), 0.7, 11).pose(on(sick, 'j_panas', 4), { hp: 7, hr: 3 }, 14, 'soft').look(on(sick, 'j_panas', 7), 'sedih.1', 9, { tear: 1 });
  // Namanya. Ia harus berhenti di tengahnya.
  jack.look(name - 6, 'telan.1', 5, { tear: 1 }).gaze(name - 2, () => v(-0.6, 0.7, 0.8), 0.45, 10).look(name + 4, 'sedih.2', 8, { tear: 1 }).pose(name, { hp: -11, hr: 4, bend: 13 }, 14, 'soft').look(on(name, 'j_namanya', 3) - 14, 'sakit.5', 6, { tear: 1 }).pose(on(name, 'j_namanya', 3) - 2, { hp: 4, hr: -4 }, 14, 'soft').gaze(on(name, 'j_namanya', 3), head(captain), 0.7, 11).look(on(name, 'j_namanya', 3), 'sedih.1', 8, { tear: 1 });
  jack.look(please, 'sedih.2', 8, { tear: 1 }).pose(please, { hp: 9, hr: 5, bend: 15 }, 14, 'soft').pose(on(please, 'j_tolong', 3), { hp: -6, hr: 0, bend: 19 }, 14, 'soft').pose(f(HOPE + 8), { hp: 8, hr: 2, bend: 9 }, 20, 'soft').look(f(HOPE - 2), 'takut.1', 12, { sweat: 0, tear: 0.8 });
  for (const [t, k] of [[on(beg, 'j_mohon', 4) + 14, 0.8], [sick - 7, 1], [sick - 2, 0.7], [on(sick, 'j_panas', 4) - 9, 1], [on(sick, 'j_panas', 7) - 6, 0.7], [name - 8, 1], [on(name, 'j_namanya', 3) - 17, 1.1], [on(name, 'j_namanya', 3) - 10, 0.9], [please - 9, 1], [on(please, 'j_tolong', 3) - 10, 0.9], [f(HOPE - 6), 0.8], [f(HOPE + 22), 0.6]] as const) sob(t, k);
  // Sedetik ia mengira akan diberi.
  jack.look(f(HOPE + 40), 'sadar.3', 12, { tear: 0.7 }).look(words(HOPE + 84, 'k_seratus', 7) - 2, 'takut.1', 5, { sweat: 0, tear: 0.7 }).kick(words(HOPE + 84, 'k_seratus', 7), 'bend', -7, 3, 10).blink(words(HOPE + 84, 'k_seratus', 7) + 1, 4).look(f(HOPE + 196), 'sedih.1', 12, { tear: 0.7 }).gaze(f(HOPE + 214), () => GIVE, 0.6, 12).gaze(f(HANDS + 8), head(captain), 0.7, 12).gaze(f(FIST - 8), () => GIVE, 0.6, 12);
  const shut = f(FIST + 34);
  jack.hand(shut, 'R', 'kepal', 24, { roll: -62, flex: -8, dev: 10 }).hand(shut + 4, 'L', 'cengkeram', 26, { roll: -70, flex: -10, dev: 16 }).look(shut + 10, 'sadar.3', 12);
  // "Mumpung masih bisa." Ia mengerti.
  jack.gaze(f(FIST + 52), head(captain), 0.6, 10).look(words(SMIRK + 6, 'k_peluk', 5), 'sadar.3', 10, { tear: 0.3 }).pose(f(LAST - 10), { hp: 5, hr: 0 }, 16, 'soft').gaze(f(LAST + 26), () => v(-0.86, 0.8, 0.2), 0.45, 16).look(f(LAST + 34), 'sedih.1', 18).blink(f(LAST + 58), 6).look(f(LAST + 78), 'sedih.2', 20, { tear: 0.8 }).pose(f(LAST + 40), { bend: 13, hp: -3 }, 44, 'soft').gaze(f(LAST + 112), (t) => bottleAt(HERO, t), 0.8, 18).look(f(LAST + 122), 'sadar.3', 14, { tear: 0.5 });
  jack.tremble(f(LAST + 40), f(LEN), 0.25, 7);
  breathe(jack, f(-12), f(LEN) - 0.1, { rate: 18, deep: 0.5 });

  /* ───────── Kapten ───────── */
  const quill = writing(resumed.at, f(TABLE + 96)), later = writing(f(SINK + 6), f(HOPE + 4)), again = writing(f(LAST + 78), f(LEN) + 5);
  // Ujung penanya: menulis, mencelup, lalu mendorong koin itu balik.
  const shove = (t: number) => { const u = ramp(f(TABLE + 118), f(TABLE + 142), t); return OFFER.clone().lerp(EDGE, u); };
  const ink = (t: number) => {
    if (t < f(TABLE + 96)) { const d = ramp(f(WRITE - 46), f(WRITE - 34), t) * (1 - ramp(f(WRITE - 24), f(WRITE - 10), t)); return quill(t).lerp(v(INK[0], DESK + 0.085, INK[2]), d).add(v(0, 0.06 * Math.sin(Math.PI * Math.min(1, Math.max(ramp(f(WRITE - 46), f(WRITE - 34), t) * (1 - ramp(f(WRITE - 34), f(WRITE - 33), t)), ramp(f(WRITE - 24), f(WRITE - 10), t) * (1 - ramp(f(WRITE - 10), f(WRITE - 9), t))))), 0)); }
    if (t < f(SINK + 6)) { const a = quill(f(TABLE + 96)), b = OFFER.clone().add(v(-0.036, 0.012, 0)), near = ramp(f(TABLE + 100), f(TABLE + 116), t), home = ramp(f(TABLE + 138), f(SINK), t); return a.clone().lerp(b, near).add(shove(t).sub(OFFER)).lerp(later(f(SINK + 6)), home).add(v(0, 0.05 * Math.sin(Math.PI * near) + 0.05 * Math.sin(Math.PI * home), 0)); }
    // Penanya berhenti dan terangkat waktu ia mendengar umurnya, lalu turun lagi ke buku.
    const halt = later(f(HOPE + 4)).lerp(v(BOOK[0] - 0.02, DESK + 0.01, BOOK[2] + 0.02), 0.8).add(v(-0.02, 0.05, 0));
    return t < f(HOPE + 4) ? later(t) : t < f(LAST + 60) ? later(f(HOPE + 4)).lerp(halt, ramp(f(HOPE + 4), f(HOPE + 18), t)) : t < f(LAST + 78) ? halt.lerp(again(f(LAST + 78)), ramp(f(LAST + 60), f(LAST + 78), t)) : again(t);
  };
  coin.give(f(TABLE + 30), f(WALK + 3), (t) => ({ p: stage.world(t < f(TABLE + 100) ? LAID.clone().lerp(OFFER, push(t)) : shove(t)), q: lying(12 + 24 * push(t) + 40 * ramp(f(TABLE + 118), f(TABLE + 142), t)), s: BIG }));
  captain.gaze(f(-0.5), ink, 0.8, 0.1);
  captain.pin('R', f(-0.5), f(HANDS + 2), (t) => ink(t).add(v(-0.03, 0.05, 0.012)), { in: 0, out: 12, by: 'pinch' }).pin('L', f(-0.5), words(TABLE + 122, 'k_dijual', 3) - 6, [BOOK[0] - 0.03, DESK + 0.035, BOOK[2] - 0.12], { in: 0, out: 8, by: 'palm' }).pin('L', words(TABLE + 122, 'k_dijual', 6) + 14, words(HOPE + 84, 'k_seratus', 3), [BOOK[0] - 0.03, DESK + 0.035, BOOK[2] - 0.12], { in: 13, out: 8, by: 'palm' });
  pen(f(-0.5), f(HANDS + 4), ink);
  for (const [a, b] of [[4, WRITE - 50], [WRITE - 6, TABLE + 92], [SINK + 10, HOPE], [LAST + 82, LEN - 12]]) for (let t = a; t < b; t += 31) cue(f(t), 'pena', 0.8);
  captain.gaze(f(WRITE - 48), () => v(...INK), 0.7, 6).gaze(f(WRITE - 20), ink, 0.8, 8).pose(f(WRITE - 50), { bend: 34, twist: 8 }, 14, 'soft').pose(f(WRITE - 22), { bend: 15, twist: 0 }, 16, 'soft');
  say(f(WRITE + 14), 'k_tentara', { nod: 0.3 });
  captain.look(f(WRITE + 6), 'bosan.4', 10).look(f(WRITE + 82), 'bosan.1', 10).pose(words(WRITE + 14, 'k_tentara', 2), { hr: -3 }, 14, 'soft').pose(f(WRITE + 84), { hr: 0 }, 12, 'soft');
  captain.gaze(f(TABLE + 98), () => OFFER, 0.6, 8).pose(f(TABLE + 98), { bend: 36, twist: 6 }, 18, 'soft').pose(f(TABLE + 118), { bend: 49, twist: 8 }, 20, 'soft').pose(f(TABLE + 146), { bend: 39, twist: 6 }, 16, 'soft').pose(f(TABLE + 176), { bend: 15, twist: 0 }, 34, 'soft').gaze(f(TABLE + 148), ink, 0.8, 9);
  // "Tidak dijual." Matanya belum naik. "Pergi sana! Ganggu aja." Tangan kirinya mengusir, seperti mengusir lalat.
  const no = f(TABLE + 122); say(no, 'k_dijual', { nod: 0.35 });
  captain.look(no + 2, 'kesal.1', 8, { mouthOpen: 0 }).gaze(on(no, 'k_dijual', 3) - 5, head(jack), 0.75, 6).look(on(no, 'k_dijual', 3) - 3, 'marah.1', 5).look(on(no, 'k_dijual', 4) - 2, 'marah.3', 4).look(on(no, 'k_dijual', 5), 'kesal.2', 6);
  captain.hand(on(no, 'k_dijual', 3) - 2, 'L', 'buka', 6, { roll: -20, flex: 40, spread: 1 }).pose(on(no, 'k_dijual', 3) - 17, { L: [0.12, 0.14, 0.6], le: 30 }, 9, 'soft');
  // Dua kibasan: yang pertama lebar di "sana!", yang kedua lebih malas di "aja".
  captain.pose(on(no, 'k_dijual', 4) - 2, { L: [0.62, 0.2, 0.72] }, 5, 'soft').wrist(on(no, 'k_dijual', 4) - 1, 'L', { flex: -46 }, 4).kick(on(no, 'k_dijual', 4) - 1, 'hp', 4, 2, 7).pose(on(no, 'k_dijual', 5) - 3, { L: [0.2, 0.1, 0.62] }, 8, 'soft').wrist(on(no, 'k_dijual', 5) - 2, 'L', { flex: 38 }, 7).pose(on(no, 'k_dijual', 6) - 1, { L: [0.54, 0.12, 0.7] }, 6, 'soft').wrist(on(no, 'k_dijual', 6), 'L', { flex: -40 }, 5);
  const back = on(no, 'k_dijual', 6) + 16; captain.look(back + 4, 'bosan.1', 12).gaze(back, ink, 0.8, 11).hand(back, 'L', 'rata', 10, { roll: 60, flex: 10 }).pose(back, { le: 0 }, 10, 'soft');
  cue(f(TABLE + 119), 'koin didorong', 0.9);
  // Penanya berhenti. Matanya dulu yang naik, lalu kepalanya.
  captain.gaze(f(HOPE + 6), head(jack), 0.25, 9).look(f(HOPE + 8), 'tenang', 12).gaze(f(HOPE + 20), head(jack), 0.9, 14).pose(f(HOPE + 14), { twist: 34, bend: 8, hp: -4 }, 24, 'soft').look(f(HOPE + 34), 'sedih.1', 18, { mouthOpen: 0 });
  captain.gaze(f(HOPE + 52), (t) => bottleAt(HERO, t), 0.55, 12).gaze(f(HOPE + 74), head(jack), 0.9, 12).look(f(HOPE + 72), 'tenang', 14, { mouthCurve: -0.5, browTiltL: 0.25, browTiltR: 0.25 }).blink(f(HOPE + 70), 5);
  // "Satu": jarinya. "Seratus": mejanya digebrak. "Di sini": telunjuknya ke lantai tempat Jack berlutut.
  const said = (n: number) => words(HOPE + 84, 'k_seratus', n), one = said(5), slam = said(7), here = said(10), LEAN = f(HOPE + 192);
  say(f(HOPE + 84), 'k_seratus', { nod: 0.45 }); say(LEAN, 'k_sanggup', { nod: 0.3 });
  captain.look(f(HOPE + 82), 'kesal.1', 7).pose(said(3), { L: [0.2, 0.05, 0.72], le: 10 }, 8, 'soft').hand(said(3), 'L', 'tunjuk', 7, { roll: -20, flex: -30 }).look(one, 'marah.4', 6).pose(one, { bend: 15, hp: 2 }, 6, 'soft');
  captain.pin('L', slam - 5, here - 4, (t) => v(-0.62, DESK + 0.02 + 0.3 * (1 - ramp(slam - 5, slam, t)), -0.3), { in: 3, out: 6, by: 'palm' }).hand(slam - 5, 'L', 'rata', 4, { roll: 60, flex: 0 }).look(slam - 1, 'marah.3', 3).pose(slam - 3, { bend: 21, hp: 7, twist: 20 }, 4, 'pop').kick(slam, 'hp', 4, 2, 7); cue(slam, 'meja digebrak', 1);
  captain.pose(here - 5, { L: [-0.05, 0.14, 0.92], le: 0 }, 7, 'soft').hand(here - 6, 'L', 'tunjuk', 6, { roll: 10, flex: 24 }).kick(here + 3, 'bend', 4, 2, 7).look(here + 14, 'marah.1', 9);
  // "Lagipula..." Ia bersandar lagi, dan menilai Jack dari rambut sampai lututnya.
  captain.pose(LEAN - 8, { bend: 3, hp: -9, twist: 32, L: [0.42, -0.42, 0.46] }, 20, 'soft').hand(LEAN - 8, 'L', 'santai', 12, { roll: -40 }).look(LEAN - 2, 'bosan.4', 12, { mouthSkew: 0.7 }).gaze(LEAN + 6, () => v(-0.86, 0.35, 1.2), 0.5, 13).gaze(LEAN + 30, head(jack), 0.8, 12);
  captain.pose(on(LEAN, 'k_sanggup', 5) - 4, { hr: -7, hp: -5 }, 9, 'soft').look(on(LEAN, 'k_sanggup', 5), 'licik.4', 9).pose(LEAN + 62, { hr: 0 }, 14, 'soft');
  // Berdiri, dua langkah, membungkuk. Tangannya menutup tangan Jack, seperti orang baik. Mukanya tidak.
  const rise = f(HANDS + 2), palmAt = (s: number, y: number) => (t: number) => GIVE.clone().add(v(0.018 * s, y, -0.012)).lerp(v(-0.98, 1.16, 0.62), ramp(f(SMIRK - 18), f(SMIRK - 2), t));
  captain.pose(rise - 9, { x: -1.14, bend: 18 }, 13, 'soft').pose(rise + 1, { twist: 0, x: -1.16, z: 0.0, oz: 0, hip: hipFor(captain, 0.9 * 1.05), bend: 14, hp: -6, hr: 0, stance: 0.1 }, 24, 'soft').pose(rise + 6, { L: [0.18, -0.9, 0.14], R: [0.18, -0.9, 0.14] }, 18, 'soft').hand(rise + 4, 'A', 'santai', 12);
  const step = travel(captain, rise + 25, [[-1.17, 0.62]], { speed: 1.0, swivel: 250, turn: 14, swing: 0.3, out: 6 });
  stage.footsteps(captain, 'langkah kayu', rise + 25, step.to, 0.8);
  captain.pose(step.arrive + 4, { bend: 52, hp: 4, hip: 0.86 }, 22, 'soft').gaze(step.arrive, () => GIVE, 0.7, 9).look(step.arrive, 'tenang', 9);
  captain.pin('R', f(FIST + 14), f(SMIRK - 2), palmAt(1, 0.034), { in: 26, out: 16, by: 'palm' }).pin('L', step.arrive + 2, f(SMIRK - 6), palmAt(-1, -0.085), { in: 24, out: 18, by: 'palm' });
  captain.pose(step.arrive, { re: -20, le: -5 }, 14, 'soft').hand(step.arrive, 'R', 'buka', 12, { roll: 107, flex: -17, dev: -22, spread: 0, i1: 10, m1: 10, r1: 12, p1: 14 }).hand(step.arrive, 'L', 'buka', 12, { roll: -108, flex: 52, dev: 14, spread: 0, i1: 12, m1: 12, r1: 14, p1: 16 }).hand(shut - 2, 'R', 'genggam', 22, { roll: 107, flex: -17, dev: -22 }).hand(shut, 'L', 'genggam', 22, { roll: -108, flex: 52, dev: 14 }).hand(f(SMIRK - 34), 'L', 'santai', 26, { roll: -50, flex: 14 });
  say(f(FIST + 46), 'k_pulang', { nod: 0.35 }); say(f(SMIRK + 6), 'k_peluk', { nod: 0.3 });
  const jeer = (n: number) => words(SMIRK + 6, 'k_peluk', n);
  captain.gaze(f(FIST + 40), head(jack), 0.8, 10).look(f(FIST + 40), 'licik.4', 10).look(f(SMIRK - 4), 'licik.1', 10).pose(jeer(1), { hr: 9 }, 14, 'soft').look(jeer(4), 'licik.4', 9).kick(jeer(4) + 8, 'bend', -3, 1.5, 5).kick(jeer(4) + 14, 'bend', -3, 1.5, 6).pose(jeer(5) - 4, { hr: -7, hp: 8 }, 13, 'soft').look(jeer(5), 'licik.1', 8);
  // Kepalan itu ditepuknya dua kali.
  cue(f(SMIRK - 26), 'kain', 0.3);
  // Kembali ke bukunya, seolah tidak terjadi apa-apa.
  captain.pose(f(SMIRK - 18), { bend: 9, hp: 12, L: [0.18, -0.9, 0.12], R: [0.18, -0.9, 0.12], hip: 0.962 }, 20, 'soft').hand(f(SMIRK - 9), 'R', 'santai', 18).hand(f(SMIRK + 6), 'L', 'santai', 18).pose(f(LAST - 10), { bend: 2, hp: 2, hr: 0 }, 16, 'soft').look(f(LAST - 6), 'bosan.4', 12);
  const home = travel(captain, f(LAST + 6), [[-1.14, 0.02]], { speed: 0.6, face: 14, turn: 90, swing: 0.4, out: 6 });
  captain.gaze(f(LAST + 4), () => v(-0.75, DESK, 0), 0.6, 12).pose(home.to - 6, { ...SEAT, x: -1.13, ...sit(captain, { seat: 0.475, back: 0.36, wide: 0.13 }), bend: 14, hp: -12, L: [0.3, -0.12, 0.6] }, 22, 'soft').pose(home.to + 12, { x: SEAT.x }, 18, 'soft');
  pen(home.to + 12, f(LEN) + 1, ink);
  captain.pin('L', home.to + 6, f(LEN) + 1, [BOOK[0] - 0.03, DESK + 0.035, BOOK[2] - 0.12], { in: 14, out: 0, by: 'palm' }).pin('R', home.to + 6, f(LEN) + 1, (t) => ink(t).add(v(-0.03, 0.05, 0.012)), { in: 20, out: 0, by: 'pinch' }).hand(home.to + 4, 'R', 'cubit', 10, { roll: 36, flex: 14 }).gaze(home.to + 8, ink, 0.8, 9).look(home.to + 8, 'bosan.1', 10);
  stage.footsteps(captain, 'langkah kayu', f(LAST + 6), home.to, 0.6);
  breathe(captain, f(-12), f(LEN) - 0.1, { rate: 13, deep: 0.35 });

  /* ───────── Sersan: obatnya sudah tergantung semua. Ia keluar, lurus ke pintu, tanpa melihat siapa pun ───────── */
  const w = doing(stage, sergeant, f(4), { steps: 'langkah kayu', loud: 0.35 });
  sergeant.gaze(f(2), null, 0, 8).look(f(2), 'bosan.2', 10).pose(f(2), { L: [0.18, -0.9, 0.12], R: [0.18, -0.9, 0.12] }, 12, 'soft').hand(f(2), 'A', 'santai', 10);
  w.go([gate.stand('push').at], { speed: 1.0, turn: 90, swing: 0.5, eyes: null }).push(gate, { to: [[4.6, 1.5], [9, 3.4]], walk: { floor: doorstep, speed: 1.2 } });
  gate.to(w.when.through + 4, 0, 16, 'soft'); cue(w.when.open + 2, 'pintu pelan', 0.5); cue(w.when.through + 19, 'pintu gudang', 0.45);
  leave(w.way!.to + 12, sergeant);
  cue(f(2), 'suasana sore', 0.6); cue(f(HOPE + 6), 'tarik napas', 0.6);
  return { len: LEN, setups: [
    { f: BOTH, name: 'two', fstop: 5.6, shake: 0, cam: [two(jack, captain, jam, BOTH + 20, { f: BOTH, side: -1, size: 'waist', mm: 25, from: -4, up: 0.06, y: 0.24, x: 0.16 })] },
    { f: ASK, name: 'Jack', fstop: 2.8, shake: 0.004, cam: [single(jack, jam, ASK + 30, { f: ASK, size: 'chest', from: -31, mm: 31, x: -0.24 })] },
    { f: WRITE, name: 'captain', fstop: 2.8, shake: 0.004, cam: [single(captain, jam, WRITE + 20, { f: WRITE, size: 'chest', from: 34, up: -0.42, mm: 50, x: 0.2, y: 0.24 })] },
    { f: TABLE, name: 'desk', fstop: 3.2, shake: 0, cam: [{ f: TABLE, eye: [-0.17, 1.0, -0.5], at: [-0.47, DESK + 0.03, 0.05], mm: 52, via: 'line' }, { f: SHOO, eye: [-0.19, 0.99, -0.47] }] },
    { f: SHOO, name: 'go away', fstop: 5.6, shake: 0.004, cam: [{ f: SHOO, eye: [0.42, 1.14, -1.78], at: [-0.5, 1.27, 0.1], mm: 35 }] },
    { f: SINK, name: 'Jack close', fstop: 2.5, shake: 0.004, cam: [{ ...single(jack, jam, SINK + 6, { ...calm, f: SINK, from: -16, up: 0.24, x: -0.12 }), via: 'line' }, single(jack, jam, SINK + 6, { ...calm, f: SHELF, from: -16, up: 0.24, x: -0.12, tight: 1.07 })] },
    { f: SHELF, name: 'bottles', fstop: 5.6, shake: 0, cam: [{ f: SHELF, eye: [-0.62, 1.46, -0.62], at: [-2.5, 0.98, -1.42], mm: 31, via: 'line' }, { f: WALK, at: [-2.5, 1.78, -1.42] }] },
    { f: WALK, name: 'door', fstop: 5.6, shake: 0, cam: [{ f: WALK, eye: [-2.12, 1.74, -1.46], at: [0.6, 1.24, 0.5], mm: 26 }] },
    { f: SILL, name: 'threshold', fstop: 2.8, shake: 0.004, cam: [{ ...single(jack, jam, SILL + 6, { f: SILL, size: 'close', from: -15, mm: 52, x: 0.3 }), via: 'line' }, single(jack, jam, SILL + 6, { f: NEAR, size: 'close', from: -15, mm: 52, x: 0.3, tight: 1.06 })] },
    { f: NEAR, name: 'one bottle', fstop: 2.2, shake: 0.004, cam: [{ f: NEAR, eye: [2.22, 1.6, 1.42], at: [1.72, 1.5, 2.17], mm: 58 }] },
    { f: NEAR + 40, name: 'threshold again', fstop: 2.8, shake: 0.004, cam: [single(jack, jam, SILL + 6, { f: NEAR + 40, size: 'close', from: -15, mm: 52, x: 0.3, tight: 1.12 })] },
    { f: TURN, name: 'knees', fstop: 5.6, shake: 0, cam: [{ f: TURN, eye: [1.72, 1.32, -1.32], at: (t) => jack.headAt(t).setY(1.24).lerp(v(-0.8, 0.98, 0.95), ramp(f(TURN + 40), f(BEG - 44), t)), mm: 29 }] },
    { f: BEG, name: 'begging', fstop: 2.8, shake: 0.004, cam: [{ ...single(jack, jam, BEG + 20, { f: BEG, size: 'waist', from: -36, up: 0.46, mm: 28, x: -0.16, y: 0.36 }), via: 'line' }, single(jack, jam, BEG + 20, { f: SICK, size: 'waist', from: -36, up: 0.46, mm: 28, x: -0.16, y: 0.34, tight: 1.08 })] },
    { f: SICK, name: 'three days', fstop: 2.8, shake: 0.004, cam: [{ ...single(jack, jam, SICK + 30, { f: SICK, size: 'close', from: -30, up: 0.16, mm: 54, x: -0.12 }), via: 'line' }, single(jack, jam, SICK + 30, { f: CRIES, size: 'close', from: -30, up: 0.16, mm: 54, x: -0.12, tight: 1.08 })] },
    { f: CRIES, name: 'her name', fstop: 2.5, shake: 0.004, cam: [{ ...single(jack, jam, CRIES + 40, { f: CRIES, size: 'close', from: 9, up: 0.06, mm: 34, x: 0.06, tight: 1.1 }), via: 'line' }, single(jack, jam, CRIES + 40, { f: HOPE, size: 'close', from: 9, up: 0.06, mm: 34, x: 0.06, tight: 1.24 })] },
    { f: HOPE, name: 'captain looks', fstop: 2.8, shake: 0.004, cam: [{ ...single(captain, jam, HOPE + 40, { f: HOPE, size: 'chest', set: true, from: 58, up: -0.22, mm: 44, x: -0.1, y: 0.16 }), via: 'line' }, single(captain, jam, HOPE + 40, { f: HANDS, size: 'chest', set: true, from: 58, up: -0.22, mm: 44, x: -0.1, y: 0.16, tight: 1.1 })] },
    { f: HANDS, name: 'over him', fstop: 5.6, shake: 0, cam: [{ f: HANDS, eye: [1.75, 1.2, 0.95], at: [-0.92, 1.24, 0.5], mm: 28 }] },
    { f: FIST, name: 'fist', fstop: 3.5, shake: 0, cam: [{ f: FIST, eye: [-0.27, 1.2, 0.74], at: [GIVE.x, GIVE.y + 0.02, GIVE.z - 0.03], mm: 50, via: 'line' }, { f: LAST, eye: [-0.31, 1.18, 0.74] }] },
    { f: SMIRK, name: 'jeer', fstop: 2.8, shake: 0.004, cam: [{ ...single(captain, jam, SMIRK + 30, { f: SMIRK, size: 'close', set: true, from: -20, up: -0.55, mm: 46, x: -0.1, y: 0.08, tight: 0.92 }), via: 'line' }, single(captain, jam, SMIRK + 30, { f: LAST, size: 'close', set: true, from: -20, up: -0.55, mm: 46, x: -0.1, y: 0.08, tight: 0.98 })] },
    { f: LAST, name: 'Jack alone', fstop: 2.5, shake: 0.004, cam: [{ ...single(jack, jam, LAST + 40, { f: LAST, size: 'close', from: -36, up: 0.02, mm: 50, x: -0.12 }), via: 'line' }, single(jack, jam, LAST + 40, { f: LEN, size: 'close', from: -36, up: 0.02, mm: 50, x: -0.12, tight: 1.25 })] },
  ] };
});

daylight('koin');
