/** Semalam · 7. Dikepung. Semuanya berhenti. Kapten datang pelan-pelan, membawa yang tertinggal di mejanya. */
import * as T from 'three';
import type { Human } from 'rigmo/sim/acting/human';
import { single, two } from 'rigmo/sim/acting/framing';
import { breathe, stand } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { travel } from 'rigmo/sim/acting/travel';
import { aimRifle } from 'rigmo/studio/acting/drill';
import { flicker } from 'rigmo/studio/acting/lamps';
import { LANTERN } from './d_ngendap';
import { vial } from './e_curi';
import { HALT, lift } from './f_lari';
import { inShot } from './gudang';
import { pinchCoin } from './koin';
import { bunga, captain, cue, DECK, guard, jack, joker, lamps, leave, porch, ramp, recruit, say, sergeant, show, stage, towerL, towerR, v, veteran, wife } from './panggung';

/** Sudut kamera, berurutan. */
const RIFLE = 156, COME = 268, TWO = 360, COIN = 490, PLEA = 598, NECK = 706, SEE = 806, AWAY = 884, HEAR = 998, LAST = 1130, LEN = 1196;
const Y = DECK.y, Z = DECK.z, FRONT = { x: HALT.x + 1.12, z: Z - 0.06 }, STOP = { x: -47.9, z: Z - 0.3 };
const jam = (n: number) => show.find('kepung').f(n), flames: Array<(t: number) => T.Vector3> = [];
/** Titik di sekitar kapten waktu ia berhenti memunggungi Jack: [ke kirinya, tinggi, ke depannya]. */
const by = (x: number, y: number, z: number) => v(STOP.x + z, Y + y, STOP.z - x);

show.shot('kepung', LEN, {
  setups: [
    { f: 0, name: 'surrounded', fstop: 8, shake: 0, cam: [{ f: 0, eye: [-53.0, Y + 9.9, Z + 0.06], at: [-53.0, Y, Z], mm: 22, via: 'line' }, { f: RIFLE, eye: [-53.0, Y + 9.5, Z + 0.06] }] },
    { f: RIFLE, name: 'the youngest', fstop: 2.8, shake: 0.003, cam: [{ f: RIFLE, eye: [-50.2, Y + 1.38, Z - 0.5], at: [-44.8, Y + 1.27, Z + 0.4], mm: 112 }] },
    { f: COME, name: 'captain comes', fstop: 3.2, shake: 0.002, cam: [{ f: COME, eye: [-52.3, Y + 1.5, Z + 0.62], at: [-45, Y + 1.28, Z - 0.3], mm: 66 }] },
    { f: TWO, name: 'face to face', fstop: 5, shake: 0.002, cam: [{ ...two(jack, captain, jam, TWO + 60, { f: TWO, side: -1, size: 'waist', mm: 40 }), via: 'line' }, two(jack, captain, jam, TWO + 60, { f: COIN, side: -1, size: 'waist', mm: 40, tight: 1.07 })] },
    { f: COIN, name: 'coin', fstop: 2.8, shake: 0.004, cam: [{ ...single(captain, jam, COIN + 30, { f: COIN, size: 'close', from: 26, mm: 60, x: 0.34 }), via: 'line' }, single(captain, jam, COIN + 30, { f: PLEA, size: 'close', from: 26, mm: 60, x: 0.34, tight: 1.06 })] },
    { f: PLEA, name: 'paid', fstop: 2.5, shake: 0.005, cam: [{ ...single(jack, jam, PLEA + 20, { f: PLEA, size: 'close', from: -28, mm: 60, x: 0.16 }), via: 'line' }, single(jack, jam, PLEA + 20, { f: NECK, size: 'close', from: -28, mm: 60, x: 0.16, tight: 1.08 })] },
    { f: NECK, name: 'around his neck', fstop: 3.2, shake: 0.003, cam: [{ f: NECK, eye: [-52.62, Y + 1.2, Z - 0.98], at: [-53.08, Y + 1.03, Z - 0.02], mm: 64 }] },
    { f: SEE, name: 'let them see', fstop: 2.8, shake: 0.004, cam: [single(captain, jam, SEE + 20, { f: SEE, size: 'close', from: 28, mm: 60, x: -0.16 })] },
    { f: AWAY, name: 'tomorrow', fstop: 4, shake: 0.002, cam: [{ f: AWAY, eye: [-55.3, Y + 1.72, Z + 0.95], at: [-48.4, Y + 1.24, Z - 0.35], mm: 38 }] },
    { f: HEAR, name: 'he hears it', fstop: 2.2, shake: 0.005, cam: [{ ...single(jack, jam, HEAR + 20, { f: HEAR, size: 'close', from: -20, mm: 66, x: 0.1 }), via: 'line' }, single(jack, jam, HEAR + 20, { f: LAST, size: 'face', from: -20, mm: 66, x: 0.08, tight: 0.92 })] },
    // Gambar yang sama dengan gambar terakhir scene 1.
    { f: LAST, name: 'the coin again', fstop: 2.2, shake: 0.003, cam: [{ f: LAST, eye: by(-0.365, 1.521, 1.121).toArray(), at: (t) => stage.inSet(captain.part('Rtip', t)).add(v(0, 0.012, 0)), mm: 78 }] },
  ],
}, (f) => {
  leave(f(-0.5), wife, bunga);

  /* ───────── Kapten datang ───────── */
  captain.pose(f(-0.5), { ...flat, x: -39.4, z: Z - 0.5, y: Y, yaw: -90, hip: 0.962, L: [0.2, -0.93, 0.08], R: [0.2, -0.9, 0.12] }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.5, 0.1).hand(f(-0.5), 'L', 'santai', 1, {}, 'cut').hand(f(-0.5), 'R', 'kepal', 1, {}, 'cut');
  const come = travel(captain, f(148), [[-45.5, Z - 0.42], [FRONT.x, FRONT.z]], { speed: 1.14, swing: [0.55, 0.35], low: 0.02 });
  stage.footsteps(captain, 'langkah jembatan', come.from, come.to, 1);
  const HERE = come.arrive, RAISE = HERE + 34;

  /* ───────── Jack ───────── */
  jack.pose(f(-0.5), { ...flat, ...HALT, y: Y, yaw: -90, hip: 0.94, stance: 0.12, bend: 9, L: [0.42, -0.5, 0.36], R: [0.1, -0.35, 0.42] }, 1, 'cut').look(f(-0.5), 'takut.2', 1, { sweat: 1 }, 'cut').gaze(f(-0.5), head(porch), 0.8, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  breathe(jack, f(-12), f(TWO), { rate: 42, deep: 1.1 }).layer('bend', f(TWO), f(LEN) - 0.1, (t) => -1.6 * Math.sin(t * 0.14), { in: 20, out: 0 });
  say(f(14), 'p_berhenti', { nod: 0.6, by: towerR });
  // Tangan kirinya terangkat, yang kanan menutup botolnya.
  const bottle = (x: number, y = -0.185) => (t: number) => stage.inSet(jack.part('chest', t, [x, y, 0.178]));
  jack.pose(f(20), { L: [0.62, 0.12, 0.52] }, 16, 'soft').hand(f(20), 'L', 'buka', 12, { roll: 10, flex: -20 }).pin('R', f(18), f(NECK + 6), bottle(-0.02), { in: 12, out: 16, by: 'palm' }).hand(f(18), 'R', 'cengkeram', 10, { roll: -40, flex: 29, dev: 0 }).pose(f(18), { re: 38 }, 10, 'soft');
  vial.grab(f(28), f(NECK + 10), 'R', { ease: 8 });
  // Derap kuda dari belakang. Ia berbalik pelan.
  jack.look(f(66), 'sadar.3', 8, { sweat: 0.9 }).gaze(f(64), () => v(-40, Y + 1.5, Z + 2), 0.9, 12);
  travel(jack, f(82), [], { turn: 90, swivel: 95, swing: 0, out: 10 });
  jack.gaze(f(104), () => v(-42, Y + 1.5, Z - 0.3), 0.7, 14).look(f(110), 'takut.3', 12, { sweat: 0.8 }).pose(f(120), { L: [0.24, -0.78, 0.2], bend: 5, hip: 0.95 }, 26, 'soft').hand(f(120), 'L', 'santai', 14);
  jack.gaze(f(COME + 4), head(captain), 0.7, 12).look(f(TWO - 20), 'takut.1', 14, { sweat: 0.5 }).gaze(RAISE + 14, () => coinAt.clone(), 0.6, 12).look(RAISE + 18, 'sadar.3', 12, { sweat: 0.4 });
  // "Itu bayarannya." Pelan, dan masih berharap.
  jack.gaze(f(PLEA + 4), head(captain), 0.7, 12).look(f(PLEA + 6), 'takut.1', 12, { sweat: 0.3 }).look(f(PLEA + 24), 'sedih.1', 10).pose(f(PLEA + 22), { hp: 4, bend: 8 }, 18, 'soft'); say(f(PLEA + 34), 'j_bayar', { nod: 0.4 });
  jack.look(f(PLEA + 66), 'sedih.2', 16, { tear: 0.45 }).gaze(f(NECK + 6), (t) => jack.headAt(t).add(v(0.3, -0.45, 0)), 0.6, 14).gaze(f(NECK + 78), head(captain), 0.7, 12).look(f(NECK + 70), 'sadar.3', 12, { tear: 0.3 });
  jack.pose(f(NECK + 6), { R: [0.2, -0.82, 0.16], re: 0 }, 18, 'soft').hand(f(NECK + 8), 'R', 'santai', 12);
  // "Besok pagi." Dua kata yang tadi ia janjikan sendiri.
  jack.gaze(f(AWAY + 20), head(captain), 0.7, 12).look(f(HEAR - 6), 'sadar.3', 8, { tear: 0.2 }).look(f(HEAR + 26), 'sedih.1', 22, { tear: 0.4 }).gaze(f(HEAR + 44), () => v(-20, Y + 15, Z - 16), 0.8, 30).look(f(HEAR + 64), 'sedih.2', 24, { tear: 0.9 }).pose(f(HEAR + 40), { bend: 3 }, 40, 'soft');

  /* ───────── Kapten ───────── */
  // Botol di dada Jack dulu, baru matanya.
  captain.gaze(HERE - 2, (t) => stage.inSet(vial.swing.end(t).p), 0.6, 12).look(HERE + 2, 'bosan.4', 10).gaze(HERE + 26, head(jack), 0.7, 12).look(HERE + 28, 'tenang', 10);
  captain.hand(RAISE - 4, 'R', 'tunjukkan', 14, { roll: 84, flex: -54, dev: -20 }).pose(RAISE - 4, { R: [0.22, 0.45, 0.6], re: -25, twist: 6, side: -2, lean: 2, hr: 2 }, 22, 'soft').pose(f(NECK - 14), { R: [0.2, -0.72, 0.36], re: 0, twist: 0, side: 0, lean: 0, hr: 0 }, 18, 'soft').wrist(f(NECK - 14), 'R', { roll: 0, flex: 0, dev: 0 }, 14);
  pinchCoin(captain, RAISE - 2, f(NECK + 2)); cue(RAISE + 14, 'koin digesek', 0.7);
  say(f(COIN + 12), 'k_koinmu', { nod: 0.35 });
  captain.look(f(COIN + 44), 'bosan.4', 14).pose(f(COIN + 40), { hr: 5, hp: -2 }, 18, 'soft').pose(f(PLEA - 10), { hr: 0, hp: 0 }, 14, 'soft').gaze(f(PLEA + 60), (t) => stage.inSet(vial.swing.end(t).p), 0.6, 14);
  // Dua jarinya mengangkat botol itu dari dada Jack, menimbangnya, lalu mengembalikannya.
  const hung0 = (t: number) => stage.inSet(jack.part('chest', t, [0.0, -0.13, 0.2]));
  captain.pin('R', f(NECK + 14), f(NECK + 84), (t) => hung0(t).add(v(0.05 * ramp(f(NECK + 26), f(NECK + 40), t) * (1 - ramp(f(NECK + 66), f(NECK + 80), t)), 0.03 * ramp(f(NECK + 26), f(NECK + 40), t) * (1 - ramp(f(NECK + 66), f(NECK + 80), t)), 0)), { in: 14, out: 14, by: 'pinch' }).hand(f(NECK + 12), 'R', 'apit', 10, { roll: 10, flex: 6 }).pose(f(NECK + 10), { bend: 20, twist: 28, oz: 0.1, re: 10 }, 16, 'soft').pose(f(NECK + 80), { bend: 2, twist: 0, oz: 0, re: 0 }, 18, 'soft').hand(f(NECK + 82), 'R', 'santai', 12);
  vial.grab(f(NECK + 28), f(NECK + 78), 'R', { ease: 6, by: captain, off: [0, -0.01, 0.01] });
  say(f(NECK + 40), 'k_leher', { nod: 0.25 });
  captain.look(f(NECK + 34), 'tenang', 10).gaze(f(SEE - 8), head(jack), 0.7, 10); say(f(SEE + 18), 'k_lihat', { nod: 0.3 });
  captain.look(f(SEE + 10), 'bosan.1', 10).pose(f(SEE + 14), { hp: 3 }, 14, 'soft');
  // Ia pergi, berhenti, dan tidak menoleh.
  const off = travel(captain, f(SEE + 62), [[-50, Z - 0.3], [STOP.x, STOP.z]], { speed: 1.05, swivel: 130, swing: [0.55, 0.3] });
  stage.footsteps(captain, 'langkah jembatan', off.from, off.to, 0.9);
  captain.gaze(f(SEE + 62), null, 0, 10); say(f(AWAY + 88), 'k_besok', { nod: 0.25 });
  captain.hand(f(HEAR + 10), 'R', 'tunjukkan', 1, { roll: 84, flex: -54, dev: -20 }, 'cut').pose(f(HEAR + 10), { R: [0.22, 0.45, 0.6], re: -25, twist: 6, side: -2, ox: 0.02, lean: 2, hr: 2, bend: 0 }, 20, 'soft').look(f(HEAR + 20), 'tenang', 8).gaze(f(HEAR + 20), (t) => captain.headAt(t).add(v(0.5, 0.0, 0.2)), 0.4, 10);
  pinchCoin(captain, f(HEAR + 12), f(LEN) + 1, (t) => 5 * Math.sin(t * 0.09));
  breathe(captain, f(-12), f(LEN) - 0.1, { rate: 14, deep: 0.35 });

  /* ───────── Yang mengepung ───────── */
  const end = f(LEN) - 0.6, us = head(jack), breast = (t: number) => stage.inSet(jack.part('chest', t, [0, -0.12, 0]));
  // Barat: dua senapan dan satu lentera.
  for (const [h, x, dz] of [[porch, -61.2, 0.1], [towerL, -60.4, -1.35], [towerR, -60.0, 1.35]] as const) h.pose(f(-0.5), { ...flat, x, z: Z + dz, y: Y, yaw: 90, hip: 0.945, stag: h === porch ? 0 : 0.16, stance: 0.12, bend: h === porch ? 4 : 9, twist: h === porch ? 0 : -36 }, 1, 'cut').look(f(-0.5), 'marah.1', 1, {}, 'cut').gaze(f(-0.5), us, 0.6, 0.1);
  const lower = (t: number) => 1 - ramp(f(COME + 90), f(COME + 124), t);
  for (const h of [towerL, towerR]) aimRifle(stage, h, f(-0.5), f(LEN), breast, (t) => ramp(f(-6), f(8), t) * lower(t));
  flames.push(lift(porch, 'L', f(-0.5), f(LEN), () => 0.85));
  stand(porch, f(10), end, { at: [us, us, head(captain), us], faces: ['tenang', 'marah.1', 'kesal.1'], every: 62, amp: 0.5, hands: '' });
  // Timur: mereka tiba terengah, lalu menutup jalan.
  const east: Array<[Human, number, number, 'L' | 'R' | '']> = [[guard, -45.6, 1.45, 'L'], [joker, -45.0, -1.75, 'R'], [veteran, -44.0, 2.35, 'L'], [sergeant, -44.4, -2.3, ''], [recruit, -44.7, 0.55, '']];
  for (const [h, x, dz, side] of east) {
    h.pose(f(-0.5), { ...flat, x, z: Z + dz, y: Y, yaw: -90 + dz * 4, hip: 0.94, bend: 14 }, 1, 'cut').look(f(-0.5), 'ngeden.2', 1, { sweat: 0.6 }, 'cut').gaze(f(-0.5), us, 0.6, 0.1).pose(f(40 + dz * 6), { bend: 4, hip: 0.957 }, 30, 'soft').look(f(50 + dz * 7), 'marah.1', 12);
    breathe(h, f(-12), f(150), { rate: 40, deep: 0.9 });
    if (h !== recruit) stand(h, f(110), end, { at: [us, us, us, head(captain)], faces: ['tenang', 'marah.1', 'kesal.1', 'selidik.3'], every: 60, amp: 0.55, hands: '' });
    if (side) flames.push(lift(h, side, f(-0.5), f(LEN), () => (h === guard ? 0.9 : 0.75)));
  }
  // Rekrut itu gemetar. Ia belum pernah membidik orang.
  aimRifle(stage, recruit, f(-0.5), f(LEN), breast, (t) => ramp(f(20), f(44), t) * (1 - ramp(f(RIFLE + 78), f(RIFLE + 104), t)));
  recruit.pose(f(8), { stag: 0.16, stance: 0.12, twist: -36, re: -45 }, 14, 'soft').look(f(30), 'takut.2', 10, { sweat: 0.7 }).tremble(f(30), f(RIFLE + 84), 0.5, 8).look(f(RIFLE + 20), 'takut.1', 10, { sweat: 0.8 }).gaze(f(RIFLE + 60), head(captain), 0.7, 11).look(f(RIFLE + 64), 'sadar.3', 9).pose(f(RIFLE + 82), { twist: 0 }, 20, 'soft').look(f(RIFLE + 96), 'sedih.1', 14).gaze(f(COME + 60), us, 0.6, 14);
  // Dua orang memegang lengan Jack sesudah kapten berpaling.
  const horse0 = (n: number) => cue(f(n), 'derap', 0.9); horse0(52); cue(f(112), 'dengus kuda', 0.6);
  cue(f(2), 'sungai malam', 0.9); cue(f(HEAR + 34), 'menahan tangis', 0.9); cue(f(HEAR + 78), 'tarik napas', 0.8);
});
/** Koin yang diangkat kapten di samping mukanya. */
const coinAt = v(FRONT.x - 0.487, Y + 1.612, FRONT.z - 0.24);

/** Kuda kapten: derapnya dulu, lalu orangnya. */
const S = show.find('kepung').f;
stage.horse('kuda_jembatan', { coat: 'bay', x: -38.6, z: Z - 1.9, yaw: -80 }).only(S(-1), S(LEN) + 60).idle(S(0), S(LEN));

/* ───────── Cahaya lentera ───────── */
const { from, to } = inShot('kepung'), [west, near, far] = flames;
lamps.glow(from, to, { at: west, color: LANTERN, power: flicker(2.8, 5), reach: 9 });
lamps.glow(from, to, { at: near, color: LANTERN, power: flicker(2.6, 3), reach: 9 });
lamps.glow(from, to, { at: far, color: LANTERN, power: flicker(2.3, 7), reach: 8 });
// Lentera yang diangkat di dekat mereka: muka kapten, muka Jack, dan koinnya.
lamps.glow(from, to, { at: (t) => (t < S(HEAR + 8) ? v(HALT.x + 0.7, Y + 1.95, Z - 1.7) : t < S(LAST) - 0.5 ? v(HALT.x + 1.2, Y + 1.8, Z - 1.4) : by(-0.9, 1.9, 1.3)), color: 0xffc888, power: (t) => 0.5 + 1.2 * ramp(S(COME + 60), S(TWO + 20), t), reach: 4.6 });
