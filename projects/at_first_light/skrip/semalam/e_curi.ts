/**
 * Semalam · 6. Gudang, larut malam. Satu papan berderit, satu botol, dan satu koin yang ditinggalkan di meja. Di luar, orang tua di api
 * unggun masih memegang batu itu. Batu tidak bisa terbang sendiri.
 */
import { medicineBottle } from 'rigmo/assets/fieldProps';
import { STORE } from 'rigmo/assets/storehouse';
import { lantern } from 'rigmo/assets/westProps';
import { ram, snatch } from 'rigmo/sim/acting/actions';
import { doing } from 'rigmo/sim/acting/doing';
import { single } from 'rigmo/sim/acting/framing';
import { Human } from 'rigmo/sim/acting/human';
import { breathe } from 'rigmo/sim/acting/idle';
import { fallLimp } from 'rigmo/sim/acting/limp';
import { before, flat, head, snore } from 'rigmo/sim/acting/moves';
import { legsUp } from 'rigmo/sim/acting/postures';
import type { Place } from 'rigmo/sim/acting/things';
import { travel, wayTime, type Travel, type TravelOpts } from 'rigmo/sim/acting/travel';
import { carryLantern } from 'rigmo/studio/acting/drill';
import { flicker } from 'rigmo/studio/acting/lamps';
import { Pendant, putOn } from 'rigmo/studio/acting/ropes';
import { doorstep } from './a_ketuk';
import { FIRE, LANTERN, pebble, SPARE, standing, thief } from './d_ngendap';
import { CORNER, ESCAPE, FAST, slope } from './jalan';
import { bottleAt, chair, gate, HERO, hung, inShot, lampAt, pegWorld, unhook, wick } from './gudang';
import { BIG, coin, fistCoin, palmCoin, pinchCoin } from './koin';
import { bunga, captain, cue, DESK, F, guard, jack, joker, lamps, leave, lying, porch, ramp, recruit, say, secs, sergeant, show, stage, towerL, towerR, v, veteran, wife } from './panggung';

/** Kursinya jauh dari meja: hanya tumitnya yang sampai ke tepinya, kakinya nyaris lurus. */
const LAID = v(-0.4, DESK + 0.004, 0.05), CHAIR = -1.86, SEAT = { x: CHAIR + 0.08, z: -0.05 };
/** Dari pinggul: ke samping, dari lantai, ke depan. */
const legs = (R: [number, number, number]) => legsUp(sergeant, { seat: 0.475, L: [0.03, 0.735, 0.875], R, toes: 62 });
/** Lari Jack, dari pintu sampai jembatan. `hit` = ia menabrak prajurit itu, `yell` = "Maling!". Dipakai adegan lari. */
export const flee = { t: 0, hit: 0, yell: 0, run: null as unknown as Travel };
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
  const r = doing(stage, recruit, f(SENT), { steps: 'bot tanah', loud: 0.5 }), taken = r.t + 9;
  standing[standing.length - 1][1] = taken;
  recruit.pin('R', r.t + 1, taken, () => SPARE.clone().setY(0.36), { in: 8, out: 5, by: 'palm' });
  r.getUp({ slow: 0.85 });
  pebble.give(f(SENT + 24), 1e6, () => null);

  /* ───────── Di pintu: ia keluar, dan prajurit itu sudah di halaman ───────── */
  // Prajurit itu berjalan cepat dengan lenteranya. Di `SIGHT` pintunya terbuka di depannya, dan ia lari ke situ.
  const toYard: Array<[number, number]> = [[13.7, 10.0], [12.3, 7.5], [10.4, 4.9], [8.9, 3.4]], SIGHT = Math.round(rel(r.t) + wayTime([[15.6, 12.02], ...toYard], 2.9)), OPENS = SIGHT - 15, yell = f(SIGHT + 4), DOOR = OPENS - 13, LEAVES = DOOR - 27;
  r.go([...toYard, [7.4, 2.3], [6.0, 1.8], [4.4, 1.68]], { speed: (t) => (t < f(SIGHT) ? 2.9 : t < f(SIGHT + 10) ? 0.5 : 6.6), swing: [1, 0], eyes: () => v(2.7, 1.2, 1.4) });
  recruit.pose(taken + 2, { R: [0.28, -0.5, 0.5] }, 14, 'soft').look(taken + 20, 'takut.3', 10);
  // Jack langsung ke pintu, mendorongnya, dan melangkah keluar.
  j.until(f(DOOR - 60)).go([[1.25, 0.95], gate.stand('push').at], { stance: (t) => (t > f(DOOR - 14) ? 'stand' : 'sneak'), speed: 1.5, swing: [0.5, 0], turn: 90, eyes: () => v(2.8, 1.1, 1.3) });
  mark.go = f(DOOR - 34);
  jack.pin('R', f(DOOR - 34), f(DOOR - 2), breast, { in: 10, out: 9, by: 'palm' }).hand(f(DOOR - 34), 'R', 'cengkeram', 10, { roll: -40, flex: 29 }).pose(f(DOOR - 34), { re: 38 }, 10, 'soft').pose(f(DOOR - 3), { re: 0 }, 9, 'soft').look(f(DOOR - 30), 'takut.3', 10, { sweat: 0.4 }).look(f(DOOR - 6), 'kesal.1', 8, { mouthOpen: 0, sweat: 0.4 });
  // Tangannya sudah ke gagang selagi langkah terakhirnya belum selesai.
  j.t = f(DOOR); j.push(gate, { slow: 0.95, wide: 84, sill: 0.42, walk: { stance: 'stand', floor: doorstep, swing: 0.4, speed: 1.5 } });
  const open = j.when.open; mark.freed = f(DOOR);
  cue(open - 3, 'gerendel', 0.7); cue(open + 1, 'pintu pelan', 0.6);
  // Mereka saling melihat. Sekejap dua-duanya diam.
  recruit.gaze(f(SIGHT - 4), head(jack), 0.95, 5).look(f(SIGHT), 'syok.1', 3).look(f(SIGHT + 6), 'marah.2', 4).kick(f(SIGHT + 1), 'bend', -6, 3, 5); say(yell, 'p_maling', { nod: 0.7 });
  jack.gaze(f(SIGHT - 6), head(recruit), 0.95, 5).look(f(SIGHT - 1), 'sadar.3', 4, { sweat: 0.7 }).look(f(SIGHT + 7), 'takut.1', 5, { sweat: 0.9 });
  // Lalu dua-duanya lari, ke arah yang sama. Jack berangkat sedemikian rupa sehingga mereka bertemu di tengah.
  const run: TravelOpts = { speed: FAST, corner: CORNER, swing: [1, 1], floor: (x, z) => (z > 60 ? slope(x) : z < 2.6 && x > -2.6 && x < 3.5 ? doorstep(x) : 0) }, MEET = 4.62;
  const first = (w: { from: number; to: number; at(t: number): { x: number; z: number } }, ok: (p: { x: number; z: number }) => boolean) => { let t = w.from; while (t < w.to && !ok(w.at(t))) t += 0.5; return t; }, there = first(r.way!, (p) => p.x <= MEET + 0.8);
  // Berapa lama dari ambang pintu sampai titik temunya: dicoba dulu oleh bayangannya.
  flee.t = f(SIGHT + 14); flee.yell = yell;
  for (let k = 0; k < 2; k++) {
    const shade = new Human('bayangan', { ...jack.home }); shade.pose(-60, { ...flat, x: jack.get('x', flee.t), z: jack.get('z', flee.t), yaw: jack.get('yaw', flee.t) }, 0.01, 'cut'); shade.prepare(-30, 6);
    flee.t = Math.max(f(SIGHT + 8), Math.round(there - first(travel(shade, 0, ESCAPE.slice(0, 4), run), (p) => p.x >= MEET)));
  }
  flee.run = doing(stage, jack, flee.t).go(ESCAPE, { ...run, eyes: null }).way!;
  const hit = Math.round(first({ ...flee.run, at: (t) => { const a = flee.run.at(t), b = r.way!.at(t); return { x: Math.hypot(a.x - b.x, a.z - b.z), z: 0 }; } }, (p) => p.x <= 0.86)); flee.hit = hit;
  recruit.pose(hit - 12, { L: [0.24, 0.05, 0.86] }, 9, 'soft').hand(hit - 12, 'L', 'cakar', 6);
  // Didorong dengan kedua tangan, dengan seluruh lajunya. Prajurit itu terlempar.
  ram(jack, recruit, hit); cue(hit, 'buk', 0.7); cue(hit, 'kain', 1);
  jack.look(hit - 8, 'marah.2', 5, { sweat: 0.9 }).look(hit + 8, 'takut.1', 7, { sweat: 0.9 }).gaze(hit + 6, null, 0, 8);
  gate.to(flee.t + 2, 1.62, 9, 'soft'); cue(flee.t + 9, 'pintu terbanting', 0.6);
  // Lenteranya lepas dari tangannya, jatuh, dan tetap menyala di tanah.
  const slip = hit + 1, held = carryLantern(stage, recruit, 'R', taken, slip).flame, fell = slip + 13, lies = v(7.7, 0.16, 0.7);
  dropped.at = (t) => { const u = Math.min(1, (t - slip) / (fell - slip)), a = stage.inSet(recruit.part('R', slip)); return t < slip ? null : { p: stage.world(a.lerp(lies, u).setY(a.y + (lies.y - a.y) * u * u + 0.32 * u * (1 - u) + 0.05 * Math.sin(Math.PI * ramp(fell, fell + 6, t)))), e: [0, 0.6 + 2.4 * u, 1.45 * u] }; };
  lamp = { from: taken, at: (t) => (t < slip ? held(t) : stage.inSet(dropped.at(t)!.p.clone())) }; cue(fell, 'lentera jatuh', 0.7);
  const fall = fallLimp(recruit, hit, { push: [5.4, 1.5, 0.1], high: 0.2, rise: 2.4 }); cue(fall.hits, 'gedebuk', 0.8);
  recruit.look(hit, 'sakit.2', 3).look(fall.hits, 'sakit.4', 3).gaze(hit, null, 0, 3).hand(hit, 'A', 'buka', 5);
  // Punggungnya masih di tanah. Kepalanya terangkat, tangannya menunjuk ke arah Jack hilang. "Kejar dia! Cepat!"
  const CALL = Math.round(rel(fall.hits)) + 16, call = f(CALL), away = () => v(0.5, 1.4, 6.4), done = call + Math.round(secs('p_kejar') * 24);
  recruit.pose(call - 8, { bend: 46, hp: -30 }, 11, 'soft').look(call - 6, 'marah.2', 6).pin('L', call - 7, done + 10, (t) => { const s = recruit.part('chest', t, [0.16, -0.05, 0]); return s.add(stage.world(away()).sub(s).setLength(0.56)); }, { in: 9, out: 10, by: 'palm', space: 'world' }).hand(call - 6, 'L', 'tunjuk', 6); say(call, 'p_kejar', { nod: 0.6 });
  recruit.pose(done + 6, { bend: 0, hp: 0 }, 14, 'soft').look(done + 8, 'sakit.2', 8);
  after.recruit = fall.to + 1;
  const WAKES = rel(done) + 4, W = f(WAKES), LEN = WAKES + 110;
  breathe(jack, f(-12), open, { rate: 20, deep: 0.6 });

  /* ───────── Sersan: bot di atas meja, dengkur yang jadi jam malam ini ───────── */
  sergeant.pose(f(-0.5), { ...flat, ...SEAT, y: F, yaw: 90, ...legs([0.08, 0.735, 0.875]), bend: -13, hp: -26, hr: 8, hatT: 16, le: 0, re: 0 }, 1, 'cut').look(f(-0.5), 'tidur.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1);
  const belly = (s: number) => (t: number) => sergeant.part('pelvis', t, [0.045 * s, 0.2, 0.155 + 0.009 * sergeant.breath(t)]), zzz = (t: number) => cue(t, 'dengkur', 0.9);
  sergeant.pin('L', f(-0.5), W + 6, belly(1), { space: 'world', in: 0, out: 10, by: 'palm' }).pin('R', f(-0.5), W + 5, belly(-1), { space: 'world', in: 0, out: 10, by: 'palm' }).hand(f(-0.5), 'A', 'santai', 1, { roll: 66 }, 'cut');
  snore(sergeant, f(6), f(CREAK - 6), zzz);
  // Papan berderit: dengkurnya berhenti di tengah. Empat detik tidak ada bunyi apa-apa. Lalu ia mengecap, memutar kepala, dan mendengkur lagi.
  sergeant.look(f(CREAK + 3), 'sakit.5', 5, { eyeOpen: 0.04, grit: 0 }).pose(f(CREAK + 4), { hp: -18, hr: 2 }, 10, 'soft'); cue(f(CREAK + 3), 'dengus', 0.9);
  sergeant.look(f(SILENT + 46), 'kunyah.1', 6, { eyeOpen: 0.04 }).look(f(SILENT + 54), 'kunyah.2', 5, { eyeOpen: 0.04 }).look(f(SILENT + 61), 'kunyah.1', 5, { eyeOpen: 0.04 }).pose(f(SILENT + 60), { hp: -14, hr: -13, bend: -9 }, 20, 'soft').look(f(SILENT + 74), 'tidur.1', 10);
  snore(sergeant, f(SILENT + 92), yell - 8, zzz);
  sergeant.pose(f(PAY + 66), { RF: legs([0.12, 0.735, 0.9]).RF! }, 9, 'soft'); cue(f(PAY + 66), 'bot geser', 0.7);
  // Teriakan pertama hanya memutus dengkurnya. Yang kedua membangunkannya: tumitnya menolak tepi meja, kakinya jatuh, dan ia terlonjak berdiri.
  cue(yell + 6, 'dengus', 0.7); sergeant.look(yell + 8, 'sakit.5', 5, { eyeOpen: 0.04, grit: 0 }).look(W - 3, 'silau.1', 4).look(W + 6, 'sadar.3', 4).pose(W - 2, { hp: -2, hr: 0, hatT: 2, bend: -4 }, 7, 'soft').gaze(W + 5, () => v(2.6, 1.3, 1.1), 0.9, 6).hand(W, 'A', 'santai', 8);
  const q = doing(stage, sergeant, W + 2, { steps: 'langkah kayu', loud: 0.6 }).bootsDown({ first: 'R', slide: 0.17, slow: 0.56 });
  sergeant.pose(W + 2, { bend: 0 }, 8, 'soft'); chair.x.to(W + 3, CHAIR - 0.17, 6, 'soft'); cue(W + 3, 'kursi geser', 0.8); cue(q.when.heel1, 'bot jatuh', 0.9); cue(q.when.heel2, 'bot jatuh', 0.6);
  q.getUp({ slow: 0.52 });
  // Matanya menyapu deretan botol di dinding, dan berhenti di satu paku yang kosong.
  const gap = stage.inSet(peg.clone()).add(v(0, -0.12, 0)), GAP = rel(q.t) + 3, SPOTS = GAP + 19;
  sergeant.gaze(f(GAP - 9), () => gap.clone().add(v(-1.1, 0, 0)), 0.9, 7).gaze(f(GAP), () => gap, 0.95, 6).look(f(GAP + 3), 'syok.2', 4).look(f(GAP + 11), 'marah.1', 5);
  // Lalu koin itu, di mejanya. Langsung disambar.
  q.until(f(SPOTS + 1)); const take = snatch(sergeant, q.t, LAID.clone().add(v(0, 0.02, 0)), { hand: 'R', room: 0.36, brace: v(-0.86, DESK + 0.024, -0.38) }), took = Math.round(take.grab);
  sergeant.look(f(SPOTS + 3), 'bingung.1', 5).look(took + 6, 'marah.3', 5);
  // Diangkat ke depan matanya, sekejap.
  sergeant.pin('R', took + 2, took + 22, (t) => stage.inSet(sergeant.part('chest', t, [-0.08, 0.0, 0.42])), { in: 12, out: 9, by: 'pinch' }).wrist(took + 4, 'R', { roll: 76, flex: -30 }, 8).gaze(took + 7, before(sergeant, -0.08, -0.02, 0.42), 0.8, 5);
  coin.give(took, 1e6, (t) => ({ ...sergeant.pinched('R', t, 0.019), s: BIG })); cue(took, 'koin digesek', 0.8);
  // Koinnya masuk kepalan, dan ia lari keluar membawanya.
  sergeant.hand(took + 18, 'R', 'kepal', 6, { roll: 0, flex: 6 }); fistCoin(sergeant, took + 20, 1e6);
  sergeant.pose(took + 12, { L: [0.2, -0.8, -0.3], le: 0 }, 8, 'soft');
  q.until(took + 15).go([[-1.45, 0.55], [-1.2, 1.16], [0.1, 1.46], [2.2, 1.02], [3.62, 1.06]], { tight: true, speed: 5.4, swing: [0.1, 1], floor: doorstep, steps: 'lari papan', loud: 0.8, eyes: null });
  sergeant.gaze(took + 17, () => v(2.8, 1.3, 1.2), 0.9, 6).look(took + 20, 'marah.4', 5); say(took + 22, 's_teriak', { nod: 0.8 });
  after.sergeant = q.way!.arrive;

  for (let i = 0; i < 2; i++) cue(f(LEN - 14 + i * 13), 'lonceng', 1);
  cue(f(2), 'malam gudang', 0.6);
  outdoors.push([STONE, LEAVES], [OPENS + 9, WAKES]);
  return { len: LEN, setups: [
    { f: 0, name: 'asleep', fstop: 5.6, shake: 0, cam: [{ f: 0, eye: [-2.3, 1.62, 0.5], at: [1.1, 1.0, 0.42], mm: 24, via: 'line' }, { f: BOARD, eye: [-2.24, 1.6, 0.5] }] },
    { f: BOARD, name: 'board', fstop: 2.8, shake: 0.002, cam: [{ f: BOARD, eye: [0.9, 0.44, 0.66], at: [1.94, 0.3, 1.24], mm: 40 }] },
    { f: SILENT, name: 'silence', fstop: 2.5, shake: 0.003, cam: [{ f: SILENT, eye: [-0.8, 1.26, -0.88], at: [-1.81, 1.27, -0.08], mm: 41, via: 'line' }, { f: FREEZE, eye: [-0.89, 1.24, -0.82] }] },
    { f: FREEZE, name: 'frozen', fstop: 2.2, shake: 0.004, cam: [{ ...single(jack, jam, FREEZE + 4, { f: FREEZE, size: 'close', from: -24, mm: 50, x: -0.12 }), via: 'line' }, single(jack, jam, FREEZE + 4, { f: BOTTLE, size: 'close', from: -24, mm: 50, x: -0.12, tight: 1.06 })] },
    { f: BOTTLE, name: 'bottle', fstop: 2.8, shake: 0.003, cam: [{ f: BOTTLE, eye: [0.62, 1.62, 1.62], at: [1.74, 1.56, 1.86], mm: 29, via: 'line' }, { f: NECK - 8, eye: [0.7, 1.6, 1.6] }] },
    { f: NECK - 8, name: 'neck', fstop: 3.5, shake: 0.004, cam: [{ ...single(jack, jam, NECK, { f: NECK - 8, size: 'chest', from: -12, mm: 36, x: 0.04, tight: 0.88 }), via: 'line' }, single(jack, jam, NECK, { f: OWE, size: 'chest', from: -12, mm: 36, x: 0.04, tight: 0.98 })] },
    { f: OWE, name: 'debt', fstop: 4, shake: 0.003, cam: [{ f: OWE, eye: [2.45, 1.54, 2.14], at: (t) => jack.headAt(t).add(v(-0.3, -0.24, -0.2)), mm: 25 }] },
    { f: PAY, name: 'the same desk', fstop: 3.2, shake: 0, cam: [{ f: PAY, eye: [-0.17, 1.0, -0.5], at: [-0.47, DESK + 0.03, 0.05], mm: 52, via: 'line' }, { f: STONE, eye: [-0.19, 0.99, -0.47] }] },
    { f: STONE, name: 'a stone cannot fly', fstop: 3.2, shake: 0.003, cam: [{ f: STONE, eye: [17.75, 1.3, 11.2], at: [14.72, 0.98, 12.98], mm: 47, via: 'line' }, { f: LEAVES, eye: [17.62, 1.3, 11.28] }] },
    { f: LEAVES, name: 'straight out', fstop: 3.5, shake: 0.004, cam: [{ f: LEAVES, eye: [0.66, 1.52, -0.36], at: [2.5, 1.3, 1.16], mm: 32, via: 'line' }, { f: OPENS + 9, eye: [0.86, 1.52, -0.2] }] },
    { f: OPENS + 9, name: 'a lantern in the yard', fstop: 5.6, shake: 0.003, cam: [{ f: OPENS + 9, eye: [12.5, 1.8, 4.3], at: [4.4, 1.15, 1.75], mm: 46 }] },
    { f: SIGHT + 9, name: 'thief', fstop: 3.5, shake: 0.006, cam: [{ f: SIGHT + 9, eye: [3.95, 1.5, 1.95], at: (t) => recruit.headAt(Math.min(t, hit - 8)).add(v(0, -0.12, 0)), mm: 40 }] },
    { f: rel(hit) - 10, name: 'the push', fstop: 5.6, shake: 0.008, cam: [{ f: rel(hit) - 10, eye: [8.9, 1.05, -1.5], at: [5.1, 1.0, 1.7], mm: 32, via: 'line' }, { f: CALL - 9, at: [5.7, 0.8, 1.7] }] },
    { f: CALL - 9, name: 'after him', fstop: 4, shake: 0.004, cam: [{ f: CALL - 9, eye: [5.3, 0.62, 0.1], at: [6.75, 0.56, 1.75], mm: 33 }] },
    { f: WAKES, name: 'boots down', fstop: 5.6, shake: 0.003, cam: [{ f: WAKES, eye: [0.36, 1.36, -1.78], at: [-1.42, 1.2, 0.05], mm: 24 }] },
    { f: GAP + 4, name: 'an empty peg', fstop: 3.2, shake: 0.002, cam: [{ f: GAP + 4, eye: [gap.x - 0.95, 1.6, gap.z - 1.15], at: [gap.x, gap.y - 0.06, gap.z], mm: 44 }] },
    { f: SPOTS, name: 'his coin', fstop: 4.5, shake: 0.004, cam: [{ f: SPOTS, eye: [0.52, 1.14, -0.66], at: [-0.86, 1.27, 0.06], mm: 25 }] },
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
