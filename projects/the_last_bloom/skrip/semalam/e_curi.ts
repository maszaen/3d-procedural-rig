/**
 * Semalam · 6. Gudang, larut malam. Satu papan berderit, satu botol, dan satu koin yang ditinggalkan di meja. Di luar, orang tua di api
 * unggun masih memegang batu itu. Batu tidak bisa terbang sendiri.
 */
import { medicineBottle } from 'rigmo/assets/fieldProps';
import { STORE } from 'rigmo/assets/storehouse';
import { lantern } from 'rigmo/assets/westProps';
import { doing } from 'rigmo/sim/acting/doing';
import { single } from 'rigmo/sim/acting/framing';
import { breathe } from 'rigmo/sim/acting/idle';
import { before, flat, head, snore } from 'rigmo/sim/acting/moves';
import { legsUp } from 'rigmo/sim/acting/postures';
import type { Place } from 'rigmo/sim/acting/things';
import { carryLantern } from 'rigmo/studio/acting/drill';
import { flicker } from 'rigmo/studio/acting/lamps';
import { Pendant, putOn } from 'rigmo/studio/acting/ropes';
import { doorstep } from './a_ketuk';
import { FIRE, LANTERN, pebble, SPARE, standing, thief } from './d_ngendap';
import { bottleAt, chair, gate, HERO, hung, inShot, lampAt, pegWorld, unhook, wick } from './gudang';
import { BIG, coin, palmCoin, pinchCoin } from './koin';
import { bunga, captain, cue, DESK, F, guard, jack, joker, lamps, leave, lying, porch, ramp, recruit, say, secs, sergeant, show, stage, towerL, towerR, v, veteran, wife } from './panggung';

/** Kursinya jauh dari meja: hanya tumitnya yang sampai ke tepinya, kakinya nyaris lurus. */
const LAID = v(-0.4, DESK + 0.004, 0.05), CHAIR = -1.86, SEAT = { x: CHAIR + 0.08, z: -0.05 };
/** Dari pinggul: ke samping, dari lantai, ke depan. */
const legs = (R: [number, number, number]) => legsUp(sergeant, { seat: 0.475, L: [0.03, 0.735, 0.875], R, toes: 62 });
/** Kapan Jack mulai lari, dan jalan pulangnya sampai ke ujung gang: jalan yang sama dengan waktu ia masuk. Dipakai adegan lari. */
export const flee = { t: 0, way: [[3.36, 0.96], [4.3, 1.75], [4.5, 3.4], [3.4, 5.3], [1.0, 6.5], [-2.4, 7.2], [-5.0, 8.7], [-6.2, 11.6], [-6.4, 15.6], [-6.2, 20.4]] as Array<[number, number]> };
/** Rekrut dan sersan: dari mana dan kapan mereka mulai mengejar. */
export const after = { recruit: 0, sergeant: 0 };
/** Kapan botolnya ditekan tangannya dan dilepas. Bagian yang berlangsung di luar gudang, untuk look-nya. */
const mark = { press: 0, owe: 0, go: 0, freed: 0 };
export const outdoors: Array<[number, number]> = [];
const holds: NonNullable<ConstructorParameters<typeof Pendant>[3]['holds']> = [];
/** Lentera rekrut sesudah lepas dari tangannya. */
const dropped: { at: (t: number) => Place | null } = { at: () => null };
stage.things.prop(() => { const l = lantern(); l.light.removeFromParent(); return l.o; }, (t) => dropped.at(t));
let lamp = { from: 0, at: (_t: number) => v(0, 0, 0) };

const jam = (n: number) => show.find('curi').f(n);
show.scene('curi', (f) => {
  const rel = (t: number) => Math.round(t - f(0));
  leave(f(-0.5), captain, wife, bunga, guard, towerL, towerR, porch);
  wick.to(f(-1), 0.32, 0.01, 'cut'); lampAt.x.to(f(-1), -0.8, 0.01, 'cut'); lampAt.z.to(f(-1), 0.61, 0.01, 'cut'); chair.x.to(f(-1), CHAIR, 0.01, 'cut'); chair.z.to(f(-1), SEAT.z, 0.01, 'cut'); chair.turn.to(f(-1), 90, 0.01, 'cut');

  /* ───────── Jack: masuk, menutup pintunya dari dalam, dan satu papan ───────── */
  // Ia masih di ambang pintu, tepat seperti di luar tadi. Pintunya ditariknya rapat di belakangnya.
  const j = doing(stage, jack, thief.t, { steps: 'langkah endap', loud: 0.3 });
  jack.gaze(f(6), head(sergeant), 0.8, 12).look(f(8), 'takut.3', 10, { sweat: 0.5 }).gaze(thief.t + 6, () => bottleAt(HERO), 0.6, 14).gaze(thief.t + 32, head(sergeant), 0.8, 12);
  // Satu langkah, dua langkah, dan papannya berderit.
  j.wait(48).go([[1.84, 1.3]], { stance: 'sneak', speed: 0.45, swing: 0.4, face: -72, eyes: head(sergeant) });
  const BOARD = rel(j.way!.from) - 4, creak = j.way!.steps[j.way!.steps.length - 1]?.t ?? j.t, CREAK = rel(creak), SILENT = CREAK + 38, FREEZE = SILENT + 118, BOTTLE = FREEZE + 84;
  cue(f(CREAK), 'papan derit', 1);
  jack.pose(f(CREAK + 1), { bend: 6, L: [0.17, -0.8, 0.3], R: [0.15, -0.84, 0.26] }, 5, 'soft').hand(f(CREAK + 2), 'A', 'buka', 5, { spread: 3 }).look(f(CREAK + 1), 'sadar.3', 4, { sweat: 0.6 }).gaze(f(CREAK + 4), head(sergeant), 0.9, 6).look(f(CREAK + 20), 'takut.1', 8, { sweat: 0.8 });
  // Tidak bernapas. Baru sesudah dengkurnya kembali, pelan-pelan.
  jack.look(f(FREEZE - 4), 'takut.1', 10, { sweat: 0.9 }).look(f(FREEZE + 22), 'lega.1', 16, { eyeOpen: 0.85, lidL: 0.8, lidR: 0.8, sweat: 0.7 }).pose(f(FREEZE + 20), { bend: 9, hp: -5, A: [0.12, -0.96, 0.08] }, 20, 'soft').hand(f(FREEZE + 20), 'A', 'santai', 14).gaze(f(FREEZE + 52), () => bottleAt(HERO), 0.85, 14).look(f(FREEZE + 56), 'sadar.3', 10, { sweat: 0.5 }).pose(f(FREEZE + 50), { bend: 0, hp: 2 }, 18, 'soft');

  /* ───────── Botol itu: satu benda, dari pakunya sampai ke dadanya ───────── */
  j.until(f(BOTTLE - 10)).go([[1.69, 1.72]], { stance: (t) => (t > f(BOTTLE + 12) ? 'stand' : 'sneak'), speed: 0.6, turn: -6, swing: 0.4, eyes: () => bottleAt(HERO) });
  const LIFT = rel(j.t) + 32, NECK = LIFT + 112, peg = pegWorld(HERO), long = STORE.pegs.cord;
  for (let i = 0; i < HERO; i++) hung(i, f(-1), 1e6);
  hung(HERO + 1, f(-1), 1e6); unhook(HERO, f(-1));
  const high = (t: number) => ramp(f(LIFT + 2), f(LIFT + 26), t), near = (t: number) => ramp(f(LIFT + 24), f(LIFT + 64), t);
  /** Puncak talinya, di dunia: dari pakunya, naik lepas, mundur, lalu ke depan mukanya. */
  const grip = (t: number) => peg.clone().add(v(-0.01 * high(t), 0.05 * Math.sin(Math.PI * 0.5 * Math.min(1, high(t) * 1.7)), -0.045 - 0.03 * high(t))).lerp(jack.part('chest', t, [0.17, 0.16, 0.385]), near(t));
  // Tangan kiri mencubit talinya, tangan kanan menampung botolnya dari bawah supaya tidak menyentuh yang di sebelahnya.
  jack.pin('L', f(LIFT - 30), f(NECK), grip, { space: 'world', in: 24, out: 0, by: 'pinch' }).hand(f(LIFT - 30), 'L', 'cubit', 18, { roll: 40, flex: 24 });
  jack.pin('R', f(LIFT - 22), f(LIFT + 14), (t) => (t < f(LIFT) ? peg.clone() : grip(t)).add(v(0, -long - 0.112, 0)), { space: 'world', in: 18, out: 18, by: 'palm' }).hand(f(LIFT - 24), 'R', 'buka', 16, { roll: -82, flex: 12, spread: 2, i1: 12, m1: 13, r1: 14, p1: 16 }).hand(f(LIFT + 4), 'R', 'santai', 14);
  j.until(f(LIFT + 28)).face(-66, { swivel: 62, swing: 0 });
  cue(f(LIFT + 2), 'botol diangkat', 0.7);
  jack.look(f(LIFT - 26), 'selidik.1', 10, { sweat: 0.6 }).gaze(f(LIFT + 32), head(sergeant), 0.8, 10).look(f(LIFT + 34), 'takut.3', 8, { sweat: 0.7 }).gaze(f(LIFT + 52), before(jack, 0.15, -0.3, 0.37), 0.85, 14).look(f(LIFT + 60), 'polos.1', 14, { tear: 0.35, browTiltL: 0.7, browTiltR: 0.7, spark: 0.7, sweat: 0.3 });
  const worn = putOn(jack, f(NECK), { from: grip, hand: 'L', reach: long, face: 180, slow: 1.15 }), WORN = rel(worn.worn), OWE = WORN + 92;
  holds.push({ from: f(-1), to: f(LIFT), a: () => peg, reach: long, face: 180 }, { from: f(LIFT), to: f(NECK), a: (t) => peg.clone().lerp(jack.part('Ltip', t), ramp(f(LIFT), f(LIFT + 5), t)), reach: long, face: 180 }, worn.hold);
  cue(f(WORN - 14), 'kain', 0.5);
  // Ditekan ke dadanya. Sebentar saja.
  mark.press = f(WORN + 26); mark.owe = f(OWE - 4);
  const breast = (t: number) => stage.inSet(jack.part('chest', t, [-0.02, -0.185, 0.178]));
  jack.pin('R', f(WORN + 18), f(OWE - 2), breast, { in: 14, out: 8, by: 'palm' }).hand(f(WORN + 16), 'R', 'cengkeram', 12, { roll: -40, flex: 29 }).pose(f(WORN + 18), { re: 38 }, 12, 'soft').gaze(f(WORN + 8), (t) => jack.headAt(t).add(v(-0.22, -0.42, 0)), 0.6, 12).look(f(WORN + 20), 'sedih.2', 16, { tear: 0.45 }).look(f(WORN + 62), 'sedih.1', 12);

  /* ───────── Utang ───────── */
  // Pintunya tinggal dua langkah. Tangannya di saku menyentuh koin itu.
  j.until(f(OWE - 14)).go([[1.72, 1.34]], { stance: 'sneak', speed: 0.7, turn: 58, swing: [0.4, 0], eyes: () => v(3, 1.2, 1.1) });
  jack.look(f(OWE - 6), 'takut.3', 9, { sweat: 0.4 });
  const PURSE = Math.max(rel(j.t) - 4, OWE + 6), RETURN = PURSE + 74;
  jack.pin('R', f(PURSE), f(PURSE + 24), (t) => stage.inSet(jack.part('pelvis', t, [-0.17, 0, 0.05])), { in: 12, out: 10, by: 'pinch' }).hand(f(PURSE - 2), 'R', 'cubit', 10, { roll: -64, flex: -40, dev: -13 }); cue(f(PURSE + 12), 'saku', 0.6);
  const PALM = (t: number) => stage.inSet(jack.part('chest', t, [-0.08, -0.2, 0.32]));
  jack.pin('R', f(PURSE + 24), f(PURSE + 72), PALM, { in: 14, out: 14, by: 'palm' }).hand(f(PURSE + 24), 'R', 'buka', 14, { roll: -86, flex: 20, spread: 2, i1: 12, m1: 13, r1: 14, p1: 16 }).pose(f(PURSE + 22), { re: -18 }, 12, 'soft'); palmCoin(jack, 'R', f(PURSE + 32), f(PURSE + 66));
  jack.gaze(f(PURSE + 28), (t) => jack.headAt(t).add(v(0.3, -0.42, 0)), 0.7, 12).look(f(PURSE + 34), 'sedih.1', 12).gaze(f(PURSE + 56), () => v(3, 1.2, 1.1), 0.7, 11).look(f(PURSE + 58), 'takut.3', 9, { sweat: 0.4 }).hand(f(PURSE + 60), 'R', 'kepal', 9, { roll: -30, flex: 6 });
  // Ia bisa saja pergi. Ia berbalik.
  jack.look(f(RETURN), 'kesal.1', 10, { mouthOpen: 0 });
  j.until(f(RETURN + 4)).go([[1.15, 1.0], [0.06, 0.25]], { stance: 'sneak', speed: 1.0, swivel: 190, swing: [0.5, 0.2], turn: -100, eyes: head(sergeant) });
  // Tempat yang sama, gerakan yang sama.
  const PAY = rel(j.t) - 10, GO = PAY + 104; mark.go = f(GO);
  jack.gaze(f(PAY - 6), () => LAID, 0.6, 9).look(f(PAY), 'tenang', 9).hand(f(PAY - 8), 'R', 'cubit', 10, { roll: 58, flex: 34 }).pose(f(PAY - 6), { re: 0 }, 10, 'soft');
  const put = (t: number) => v(-0.27, 1.1, 0.1).lerp(LAID.clone().add(v(0.012, 0.02, 0.004)), ramp(f(PAY + 14), f(PAY + 52), t)).add(v(0, 0.03 * Math.sin(Math.PI * ramp(f(PAY + 14), f(PAY + 52), t)), 0));
  jack.pose(f(PAY + 8), { bend: 28 }, 34, 'soft').pose(f(PAY + 74), { bend: 0 }, 18, 'soft').pin('R', f(PAY - 8), f(PAY + 84), (t) => put(t).add(v(0.12 * ramp(f(PAY + 62), f(PAY + 78), t), 0.07 * ramp(f(PAY + 62), f(PAY + 78), t), 0)), { in: 10, out: 18, by: 'pinch' });
  // Tangan kirinya menahan badannya di tepi meja.
  jack.pin('L', f(PAY - 4), f(PAY + 74), v(-0.36, DESK + 0.024, 0.37).toArray(), { in: 14, out: 14, by: 'palm' }).hand(f(PAY - 4), 'L', 'rata', 12, { roll: 40, flex: 0 }).hand(f(PAY + 66), 'L', 'santai', 12);
  pinchCoin(jack, f(PAY - 6), f(PAY + 54));
  coin.give(f(PAY + 54), f(PAY + 60), (t) => { const u = ramp(f(PAY + 54), f(PAY + 60), t), a = jack.pinched('R', t, 0.019); return { p: a.p.lerp(stage.world(LAID), u * u), q: a.q.slerp(lying(-14), u), s: BIG }; });
  coin.give(f(PAY + 60), 1e6, () => ({ p: stage.world(LAID), q: lying(-14), s: BIG })); cue(f(PAY + 58), 'koin ditaruh', 0.55);


  /* ───────── Di luar: batu itu ───────── */
  const STONE = PAY + 92, SAYS = STONE + 34, ALONE = SAYS + Math.round(secs('p_sendiri') * 24) + 12, SENT = ALONE + 26;
  const palm = (t: number) => stage.inSet(veteran.part('chest', t, [-0.05, -0.2, 0.36]).lerp(veteran.part('chest', t, [-0.03, -0.06, 0.42]), ramp(f(STONE - 16), f(STONE + 4), t)));
  veteran.pin('R', f(-0.5), f(SENT + 30), palm, { in: 0, out: 10, by: 'pinch' }).gaze(f(STONE - 20), before(veteran, -0.05, -0.4, 0.36), 0.85, 10).look(f(STONE - 10), 'selidik.1', 10).pose(f(STONE - 10), { bend: 20 }, 18, 'soft'); say(f(SAYS), 'p_sendiri', { nod: 0.3 });
  // Matanya dari batu itu ke gerbang yang kosong, lalu ke gudang.
  veteran.gaze(f(SAYS + 26), () => v(21, 1.3, 31), 0.9, 12).pose(f(SAYS + 26), { twist: 22 }, 16, 'soft').look(f(SAYS + 34), 'bingung.1', 9).gaze(f(ALONE - 16), () => v(2.8, 1.5, 1.2), 0.95, 12).pose(f(ALONE - 16), { twist: -26, bend: 12 }, 14, 'soft').look(f(ALONE - 6), 'sadar.3', 7).look(f(ALONE + 6), 'marah.1', 8); say(f(ALONE), 'p_periksa', { nod: 0.6 });
  joker.gaze(f(STONE - 4), palm, 0.7, 10).look(f(STONE), 'senang.1', 10).gaze(f(SAYS + 4), head(veteran), 0.8, 9).look(f(SAYS + 20), 'bingung.2', 9).gaze(f(ALONE + 4), () => v(2.8, 1.5, 1.2), 0.8, 9).look(f(ALONE + 8), 'sadar.3', 8);
  recruit.gaze(f(SAYS + 6), head(veteran), 0.85, 9).look(f(SAYS + 10), 'bingung.1', 9).gaze(f(ALONE + 6), () => v(2.8, 1.5, 1.2), 0.9, 9).look(f(ALONE + 10), 'takut.3', 8).gaze(f(SENT - 4), () => SPARE.clone().setY(0.3), 0.7, 7);
  for (const h of [veteran, joker, recruit]) breathe(h, f(-12), f(SENT), { rate: 16, deep: 0.35 });
  const r = doing(stage, recruit, f(SENT), { steps: 'bot tanah', loud: 0.5 }), taken = r.t + 9, knob = gate.stand('pull').at;
  standing[standing.length - 1][1] = taken;
  recruit.pin('R', r.t + 1, taken, () => SPARE.clone().setY(0.36), { in: 8, out: 5, by: 'palm' });
  r.getUp({ slow: 0.85 }).go([[13.7, 10.0], [12.3, 7.5], [9.3, 4.6], [7.6, 2.5], [5.3, 2.05], knob], { speed: 2.5, swing: [0.8, 0], turn: -90, eyes: () => v(2.7, 1.2, 1.4) });
  pebble.give(f(SENT + 24), 1e6, () => null);
  recruit.pose(taken + 2, { R: [0.28, -0.5, 0.5] }, 14, 'soft').look(taken + 20, 'takut.3', 10).pose(r.t - 12, { R: [0.3, -0.12, 0.62] }, 14, 'soft').look(r.t - 8, 'selidik.1', 8);

  /* ───────── Di pintu ───────── */
  const COMES = SENT + 100, OPENS = rel(r.t) - 26, LISTEN = SENT + 22, open = r.t + 9;
  j.until(f(PAY + 78)).go([[1.25, 0.95], gate.stand('push').at], { stance: 'sneak', speed: 0.8, swing: [0.5, 0], turn: 90, eyes: () => v(2.8, 1.1, 1.3) });
  mark.go = f(PAY + 84);
  jack.pin('R', f(PAY + 84), open - 24, breast, { in: 14, out: 9, by: 'palm' }).hand(f(PAY + 84), 'R', 'cengkeram', 12, { roll: -40, flex: 29 }).pose(f(PAY + 84), { re: 38 }, 12, 'soft').pose(open - 26, { re: 0 }, 10, 'soft').look(f(PAY + 90), 'takut.3', 10, { sweat: 0.4 });
  // Telinganya ke papan pintunya. Lalu sekali lagi ke meja: koin itu masih di situ, dan sersannya masih mendengkur.
  jack.pose(f(LISTEN - 10), { bend: 9, side: 6, hr: 9 }, 14, 'soft').gaze(f(LISTEN - 6), () => v(3.4, 1.4, 1.4), 0.4, 10).look(f(LISTEN), 'selidik.1', 9, { sweat: 0.4 }).pose(f(LISTEN + 34), { side: 0, hr: 0, twist: -22, bend: 3 }, 14, 'soft').gaze(f(LISTEN + 34), () => LAID, 0.95, 12).look(f(LISTEN + 42), 'sedih.1', 12, { mouthOpen: 0 }).gaze(f(LISTEN + 60), () => gate.handle(f(LISTEN + 60), -1), 0.8, 20).pose(f(LISTEN + 60), { twist: 0 }, 16, 'soft').look(f(LISTEN + 74), 'kesal.1', 10, { mouthOpen: 0 });
  j.until(open - 22).push(gate, { slow: 1.7, wide: 62, sill: -0.17, walk: { stance: 'stand', floor: doorstep, swing: 0.2, speed: 0.55 } });
  cue(open - 3, 'gerendel', 0.4); cue(open + 1, 'pintu pelan', 0.6);
  // Tangan rekrut itu baru mau menyentuh gagangnya, dan gagangnya bergerak sendiri.
  recruit.pin('L', r.t - 6, open + 5, (t) => gate.handle(Math.min(t, open + 5), 1).add(v(0.05, 0, 0)), { in: 12, out: 10, by: 'palm' }).hand(r.t - 6, 'L', 'buka', 9, { roll: 20, flex: -10 }).gaze(r.t - 8, () => gate.handle(open, 1), 0.8, 8);
  const FACE = rel(open) + 22, SEES = FACE + 40, SHOUT = SEES + 22, yell = f(SHOUT);
  recruit.gaze(open + 10, head(jack), 0.95, 5).look(open + 12, 'syok.1', 4).look(open + 21, 'sadar.3', 5).pose(open + 14, { L: [0.4, -0.2, 0.6], bend: -4 }, 7, 'soft').hand(open + 14, 'L', 'buka', 6, { spread: 5 });
  jack.gaze(open + 8, head(recruit), 0.95, 5).look(open + 11, 'syok.1', 4, { sweat: 0.6 }).look(open + 20, 'takut.1', 5, { sweat: 0.8 }).pose(open + 12, { bend: -3 }, 6, 'soft');
  // Ia menggeleng. Jangan.
  jack.look(f(FACE + 14), 'sedih.2', 10, { tear: 0.4, sweat: 0.6 }).pose(f(FACE + 16), { hy: 8 }, 7, 'soft').pose(f(FACE + 24), { hy: -8 }, 8, 'soft').pose(f(FACE + 33), { hy: 0 }, 7, 'soft');
  // Matanya turun ke dada Jack, ke botol itu.
  recruit.gaze(f(SEES - 2), breast, 0.95, 8).look(f(SEES + 6), 'sadar.2', 6).gaze(f(SHOUT - 4), head(jack), 0.9, 5).look(f(SHOUT - 2), 'takut.2', 4).pose(f(SHOUT - 2), { bend: 9, hp: 4 }, 5, 'pop'); say(yell, 'p_maling', { nod: 0.7 });
  jack.look(yell + 3, 'takut.2', 4, { sweat: 0.9, tear: 0 });
  flee.t = yell + 13; mark.freed = open - 22;
  // Jack menerobos lewat di sampingnya. Bahunya mengenainya, dan rekrut itu terhuyung mundur.
  const brush = flee.t + 9;
  gate.to(flee.t + 1, 1.62, 8, 'soft'); cue(flee.t + 8, 'pintu terbanting', 0.6);
  r.until(brush).stumble({ way: 108, far: 0.62, resist: 0.2, first: 'L' }); recruit.look(brush, 'sakit.2', 4).look(brush + 14, 'marah.2', 6).gaze(brush + 6, head(jack), 0.9, 6);
  after.recruit = r.t + 14;
  // Lenteranya lepas dari tangannya, jatuh, dan tetap menyala di tanah.
  const slip = brush + 3, held = carryLantern(stage, recruit, 'R', taken, slip).flame, fell = slip + 9, lies = v(3.98, 0.16, 2.36);
  dropped.at = (t) => { const u = Math.min(1, (t - slip) / (fell - slip)), a = stage.inSet(recruit.part('R', slip)); return t < slip ? null : { p: stage.world(a.lerp(lies, u).setY(a.y + (lies.y - a.y) * u * u + 0.05 * Math.sin(Math.PI * ramp(fell, fell + 6, t)))), e: [0, 0.6, 1.45 * u] }; };
  lamp = { from: taken, at: (t) => (t < slip ? held(t) : stage.inSet(dropped.at(t)!.p.clone())) }; cue(fell, 'lentera jatuh', 0.7);
  jack.pose(flee.t - 2, { bend: 9, twist: 14 }, 6, 'soft').pose(flee.t + 14, { twist: 0, bend: 0 }, 10, 'soft').gaze(flee.t, () => v(4.8, 1.3, 5), 0.8, 6).look(flee.t + 8, 'kesal.1', 7, { mouthOpen: 0, sweat: 0.8 });
  const RUNS = rel(flee.t) - 5, WAKES = RUNS + 46, LEN = WAKES + 84;
  breathe(jack, f(-12), open, { rate: 26, deep: 0.6 });

  /* ───────── Sersan: bot di atas meja, dengkur yang jadi jam malam ini ───────── */
  sergeant.pose(f(-0.5), { ...flat, ...SEAT, y: F, yaw: 90, ...legs([0.08, 0.735, 0.875]), bend: -13, hp: -26, hr: 8, hatT: 16, le: 0, re: 0 }, 1, 'cut').look(f(-0.5), 'tidur.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1);
  const belly = (s: number) => (t: number) => sergeant.part('pelvis', t, [0.045 * s, 0.2, 0.155]), zzz = (t: number) => cue(t, 'dengkur', 0.9);
  sergeant.pin('L', f(-0.5), yell + 46, belly(1), { space: 'world', in: 0, out: 10, by: 'palm' }).pin('R', f(-0.5), yell + 44, belly(-1), { space: 'world', in: 0, out: 10, by: 'palm' }).hand(f(-0.5), 'A', 'santai', 1, { roll: 66 }, 'cut');
  snore(sergeant, f(6), f(CREAK - 6), zzz);
  // Papan berderit: dengkurnya berhenti di tengah. Empat detik tidak ada bunyi apa-apa. Lalu ia mengecap, memutar kepala, dan mendengkur lagi.
  sergeant.look(f(CREAK + 3), 'sakit.5', 5, { eyeOpen: 0.04, grit: 0 }).pose(f(CREAK + 4), { hp: -18, hr: 2 }, 10, 'soft'); cue(f(CREAK + 3), 'dengus', 0.9);
  sergeant.look(f(SILENT + 46), 'kunyah.1', 6, { eyeOpen: 0.04 }).look(f(SILENT + 54), 'kunyah.2', 5, { eyeOpen: 0.04 }).look(f(SILENT + 61), 'kunyah.1', 5, { eyeOpen: 0.04 }).pose(f(SILENT + 60), { hp: -14, hr: -13, bend: -9 }, 20, 'soft').look(f(SILENT + 74), 'tidur.1', 10);
  snore(sergeant, f(SILENT + 92), yell - 8, zzz);
  sergeant.pose(f(PAY + 66), { RF: legs([0.12, 0.735, 0.9]).RF! }, 9, 'soft'); cue(f(PAY + 66), 'bot geser', 0.7);
  // "Maling!" Matanya terbuka, tumitnya menolak tepi meja, kakinya jatuh satu per satu, dan ia terlonjak berdiri.
  sergeant.look(yell + 38, 'silau.1', 5).look(yell + 50, 'sadar.3', 4).look(yell + 62, 'marah.2', 6).pose(yell + 40, { hp: -2, hr: 0, hatT: 2, bend: -4 }, 9, 'soft').gaze(yell + 48, () => v(2.6, 1.3, 1.1), 0.9, 6).hand(yell + 46, 'A', 'santai', 8);
  const q = doing(stage, sergeant, yell + 56, { steps: 'langkah kayu', loud: 0.6 }).bootsDown({ first: 'R', slide: 0.17, slow: 0.72 });
  sergeant.pose(yell + 56, { bend: 0 }, 10, 'soft'); chair.x.to(yell + 59, CHAIR - 0.17, 7, 'soft'); cue(yell + 59, 'kursi geser', 0.8); cue(q.when.heel1, 'bot jatuh', 0.9); cue(q.when.heel2, 'bot jatuh', 0.6);
  // Di tepi meja ada satu koin. Ia melihatnya, tidak mengerti, dan lari.
  sergeant.gaze(q.t + 14, () => LAID, 0.9, 6).look(q.t + 16, 'bingung.1', 6).gaze(q.t + 34, () => v(2.6, 1.4, 1.1), 0.9, 7).look(q.t + 34, 'marah.3', 5);
  q.getUp({ slow: 0.7 }).wait(6).go([[-1.36, 0.6], [-1.15, 1.18], [0.1, 1.46], [2.2, 1.0], [4.5, 1.25]], { tight: true, speed: 4.6, floor: doorstep, steps: 'lari papan', loud: 0.8, eyes: null });
  after.sergeant = q.way!.arrive;

  for (let i = 0; i < 2; i++) cue(f(LEN - 14 + i * 13), 'lonceng', 1);
  cue(f(2), 'malam gudang', 0.6);
  outdoors.push([STONE, LISTEN - 6], [COMES, OPENS], [FACE, WAKES]);
  return { len: LEN, setups: [
    { f: 0, name: 'asleep', fstop: 5.6, shake: 0, cam: [{ f: 0, eye: [-2.3, 1.62, 0.5], at: [1.1, 1.0, 0.42], mm: 24, via: 'line' }, { f: BOARD, eye: [-2.24, 1.6, 0.5] }] },
    { f: BOARD, name: 'board', fstop: 2.8, shake: 0.002, cam: [{ f: BOARD, eye: [0.9, 0.44, 0.66], at: [1.94, 0.3, 1.24], mm: 40 }] },
    { f: SILENT, name: 'silence', fstop: 2.5, shake: 0.003, cam: [{ f: SILENT, eye: [-0.8, 1.26, -0.88], at: [-1.81, 1.27, -0.08], mm: 41, via: 'line' }, { f: FREEZE, eye: [-0.89, 1.24, -0.82] }] },
    { f: FREEZE, name: 'frozen', fstop: 2.2, shake: 0.004, cam: [{ ...single(jack, jam, FREEZE + 4, { f: FREEZE, size: 'close', from: -24, mm: 50, x: -0.12 }), via: 'line' }, single(jack, jam, FREEZE + 4, { f: BOTTLE, size: 'close', from: -24, mm: 50, x: -0.12, tight: 1.06 })] },
    { f: BOTTLE, name: 'bottle', fstop: 2.8, shake: 0.003, cam: [{ f: BOTTLE, eye: [0.62, 1.62, 1.62], at: [1.74, 1.56, 1.86], mm: 29, via: 'line' }, { f: NECK - 8, eye: [0.7, 1.6, 1.6] }] },
    { f: NECK - 8, name: 'neck', fstop: 3.5, shake: 0.004, cam: [{ ...single(jack, jam, NECK, { f: NECK - 8, size: 'chest', from: -12, mm: 36, x: 0.04, tight: 0.88 }), via: 'line' }, single(jack, jam, NECK, { f: OWE, size: 'chest', from: -12, mm: 36, x: 0.04, tight: 0.98 })] },
    { f: OWE, name: 'debt', fstop: 4, shake: 0.003, cam: [{ f: OWE, eye: [2.45, 1.54, 2.14], at: (t) => jack.headAt(t).add(v(-0.3, -0.24, -0.2)), mm: 25 }] },
    { f: PAY, name: 'the same desk', fstop: 3.2, shake: 0, cam: [{ f: PAY, eye: [-0.17, 1.0, -0.5], at: [-0.47, DESK + 0.03, 0.05], mm: 52, via: 'line' }, { f: STONE, eye: [-0.19, 0.99, -0.47] }] },
    { f: STONE, name: 'a stone cannot fly', fstop: 3.2, shake: 0.003, cam: [{ f: STONE, eye: [17.75, 1.3, 11.2], at: [14.72, 0.98, 12.98], mm: 47, via: 'line' }, { f: LISTEN - 6, eye: [17.62, 1.3, 11.28] }] },
    { f: LISTEN - 6, name: 'listening', fstop: 3.2, shake: 0.003, cam: [{ f: LISTEN - 6, eye: [0.72, 1.5, -0.5], at: [2.36, 1.34, 1.12], mm: 36 }] },
    { f: COMES, name: 'the lantern comes', fstop: 3.5, shake: 0.003, cam: [{ f: COMES, eye: [3.3, 1.18, -0.9], at: (t) => recruit.headAt(t).add(v(0, -0.3, 0)), mm: 40 }] },
    { f: OPENS, name: 'the door opens', fstop: 4, shake: 0.003, cam: [{ f: OPENS, eye: [1.42, 1.6, -0.16], at: [3.1, 1.34, 1.5], mm: 31 }] },
    { f: FACE, name: 'please', fstop: 2.8, shake: 0.004, cam: [{ f: FACE, eye: [5.25, 1.72, 1.66], at: [2.6, 1.44, 1.42], mm: 52, via: 'line' }, { f: SEES, eye: [5.12, 1.72, 1.65] }] },
    { f: SEES, name: 'the bottle on his chest', fstop: 2.8, shake: 0.004, cam: [{ f: SEES, eye: [2.3, 1.64, 0.24], at: [3.36, 1.44, 1.56], mm: 36 }] },
    { f: RUNS, name: 'he runs', fstop: 5.6, shake: 0.006, cam: [{ f: RUNS, eye: [6.8, 2.2, 2.95], at: [3.65, 1.0, 1.62], mm: 26 }] },
    { f: WAKES, name: 'boots down', fstop: 5.6, shake: 0.003, cam: [{ f: WAKES, eye: [-0.62, 1.12, -2.1], at: [-1.2, 0.98, 0], mm: 23 }] },
  ] };
});
/** Botol itu di dada Jack, dari sini sampai film selesai. */
export const vial = new Pendant(stage, jack, () => medicineBottle(), { from: show.find('curi').f(-1), to: 1e6, holds });
vial.grab(mark.press, mark.owe, 'R', { ease: 7 }); vial.grab(mark.go, mark.freed, 'R', { ease: 7 });

/* ───────── Cahaya: bulan lewat jeruji, lampu meja yang dikecilkan, dan malam dari pintu ───────── */
const { from, to } = inShot('curi');
const at = show.find('curi').f, inside: Array<[number, number]> = [];
outdoors.reduce((a, [p, q]) => { inside.push([a, at(p) - 0.5]); return at(q) - 0.5; }, from); inside.push([at(outdoors[outdoors.length - 1][1]) - 0.5, to]);
for (const [a, b] of inside) {
  lamps.beam(a, b, { at: [-6.4, 2.75, -4.6], aim: [0.9, 1.25, 2.0], color: 0x9fc0f0, power: 28, angle: 13, soft: 0.2, reach: 24, near: 2.5 });
  lamps.glow(a, b, { at: [-0.72, 1.2, 0.5], color: 0xffb868, power: flicker(1.15, 3), reach: 3.8 });
  // Pantulan dari dinding seberang: sol bot di atas meja terbaca sebagai bot.
  lamps.glow(a, b, { at: [0.05, 1.4, -0.5], color: 0xcdb79c, power: 1.15, reach: 2.4 });
}
lamps.glow(lamp.from, to, { at: lamp.at, color: LANTERN, power: flicker(2.5, 3), reach: 7 });
for (const [a, b] of outdoors.map(([p, q]) => [at(p) - 0.5, at(q) - 0.5])) lamps.glow(a, b, { at: [FIRE.x, 0.75, FIRE.z], color: 0xff9a48, power: flicker(4.6, 5, 0.3), reach: 9 });
lamps.fill(from, to, { color: 0xdbe2f4, power: 0.85 });
