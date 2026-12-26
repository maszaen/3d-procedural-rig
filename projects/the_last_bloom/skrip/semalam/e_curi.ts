/** Semalam · 6. Gudang, tengah malam. Satu papan berderit, satu botol, dan satu koin yang ditinggalkan di meja. */
import { medicineBottle } from 'rigmo/assets/fieldProps';
import { doing } from 'rigmo/sim/acting/doing';
import { single } from 'rigmo/sim/acting/framing';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head, snore } from 'rigmo/sim/acting/moves';
import { legsUp } from 'rigmo/sim/acting/postures';
import { flicker } from 'rigmo/studio/acting/lamps';
import { Pendant } from 'rigmo/studio/acting/ropes';
import { doorstep } from './a_ketuk';
import { thief } from './d_ngendap';
import { bottleAt, chair, dangling, door, gate, HERO, hung, inShot, lampAt, nudge, pegWorld, wick } from './gudang';
import { BIG, coin, palmCoin, pinchCoin } from './koin';
import { bunga, captain, cue, DESK, F, guard, jack, lamps, leave, lying, ramp, recruit, say, sergeant, show, SOLDIERS, stage, v, wife } from './panggung';

/** Kursinya jauh dari meja: hanya tumitnya yang sampai ke tepinya, kakinya nyaris lurus. */
const LAID = v(-0.4, DESK + 0.004, 0.05), CHAIR = -1.86, SEAT = { x: CHAIR + 0.08, z: -0.05 };
/** Dari pinggul: ke samping, dari lantai, ke depan. */
const legs = (R: [number, number, number]) => legsUp(sergeant, { seat: 0.475, L: [0.03, 0.735, 0.875], R, toes: 62 });
/** Tempat Jack berada waktu orang meneriakkannya, dan kapan: dipakai adegan lari. */
export const flee = { t: 0 };
const hero = stage.inSet(pegWorld(HERO));
/** Kapan botolnya tergantung di dada Jack, ditekan tangannya, dan dilepas. Kapan sersan mengambil koinnya. */
const mark = { hung: 0, press: 0, owe: 0, go: 0 };
let taken = () => 1e7;

const jam = (n: number) => show.find('curi').f(n);
show.scene('curi', (f) => {
  const rel = (t: number) => Math.round(t - f(0));
  leave(f(-0.5), captain, wife, bunga, recruit, guard, ...SOLDIERS);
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

  /* ───────── Botol itu ───────── */
  j.until(f(BOTTLE - 10)).go([[1.69, 1.74]], { stance: (t) => (t > f(BOTTLE + 12) ? 'stand' : 'sneak'), speed: 0.6, turn: -10, swing: 0.4, eyes: () => bottleAt(HERO) });
  const LIFT = rel(j.t) + 34, NECK = LIFT + 126, OWE = NECK + 106; mark.hung = f(NECK + 40); mark.press = f(NECK + 66); mark.owe = f(OWE - 4);
  const high = (t: number) => ramp(f(LIFT), f(LIFT + 22), t), near = (t: number) => ramp(f(LIFT + 60), f(LIFT + 92), t);
  for (let i = 0; i < HERO; i++) hung(i, f(-1), 1e6);
  hung(HERO, f(-1), f(LIFT)); hung(HERO + 1, f(-1), 1e6);

  /** Puncak talinya di tangan kirinya: naik lepas dari paku, mundur, lalu ke depan matanya. */
  const cord = (t: number) => hero.clone().add(v(-0.01 * high(t), 0.045 * Math.sin(Math.PI * 0.5 * Math.min(1, high(t) * 1.6)), -0.015 - 0.11 * high(t))).lerp(v(1.385, 1.72, 1.97), near(t));
  j.until(f(LIFT + 50)).face(-72, { swivel: 70, swing: 0 });
  jack.pin('L', f(LIFT - 34), f(NECK + 40), cord, { in: 26, out: 10, by: 'pinch' }).hand(f(LIFT - 34), 'L', 'cubit', 18, { roll: 40, flex: 24 });
  dangling(f(LIFT), f(NECK + 26), (t) => jack.part('Ltip', t), { sway: (t) => 0.09 * Math.sin((t - f(LIFT)) * 0.21) * Math.exp(-(t - f(LIFT)) / 50) });
  cue(f(LIFT + 1), 'botol diangkat', 0.8); cue(f(LIFT + 10), 'botol bersentuhan', 1);
  for (const [i, d, a] of [[HERO - 1, 10, 0.3], [HERO - 2, 14, 0.14], [HERO - 3, 19, 0.08], [HERO - 4, 25, 0.04]] as const) nudge(i, f(LIFT + d), a, 70);
  // Yang di sebelahnya berdenting. Telunjuknya menahannya sampai diam.
  jack.look(f(LIFT + 12), 'sadar.3', 4, { mouthOpen: 0.1, sweat: 0.7 }).gaze(f(LIFT + 11), () => bottleAt(HERO - 1), 0.6, 5).pin('R', f(LIFT + 14), f(LIFT + 62), (t) => bottleAt(HERO - 1, t).add(v(0.0, 0.02, -0.035)), { in: 9, out: 14, by: 'index' }).hand(f(LIFT + 12), 'R', 'tunjuk', 8, { roll: 20, flex: 20 }).gaze(f(LIFT + 28), head(sergeant), 0.9, 9).look(f(LIFT + 30), 'takut.3', 7, { sweat: 0.8 }).gaze(f(LIFT + 58), () => bottleAt(HERO - 1), 0.6, 9);
  jack.gaze(f(LIFT + 72), (t) => cord(t).add(v(0, -0.25, 0)), 0.8, 14).look(f(LIFT + 76), 'polos.1', 14, { tear: 0.3, browTiltL: 0.7, browTiltR: 0.7, spark: 0.7 }).hand(f(LIFT + 64), 'R', 'santai', 12);
  // Dikalungkan, dan ditekan ke dadanya.
  const over = (s: number) => (t: number) => stage.inSet(jack.part('crown', t, [0.155 * s, -0.01, 0.065]));
  jack.pose(f(NECK + 26), { bend: 11, hp: -12 }, 14, 'soft').pin('R', f(NECK + 18), f(NECK + 48), over(-1), { in: 14, out: 12, by: 'pinch' }).pin('L', f(NECK + 24), f(NECK + 48), over(1), { in: 12, out: 12, by: 'pinch' }).hand(f(NECK + 18), 'R', 'cubit', 10).hand(f(NECK + 46), 'A', 'santai', 10).pose(f(NECK + 46), { bend: 4, hp: -8 }, 16, 'soft'); cue(f(NECK + 34), 'kain', 0.5);
  const breast = (t: number) => stage.inSet(jack.part('chest', t, [-0.02, -0.185, 0.178]));
  jack.pin('R', f(NECK + 58), f(OWE - 2), breast, { in: 14, out: 8, by: 'palm' }).hand(f(NECK + 56), 'R', 'cengkeram', 12, { roll: -40, flex: 29 }).pose(f(NECK + 58), { re: 38 }, 12, 'soft').gaze(f(NECK + 52), (t) => jack.headAt(t).add(v(-0.22, -0.42, 0)), 0.6, 12).look(f(NECK + 62), 'sedih.2', 16, { tear: 0.45 }).look(f(NECK + 92), 'sedih.1', 12);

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
  coin.give(f(PAY + 60), 1e6, (t) => t > taken() ? null : ({ p: stage.world(LAID), q: lying(-14), s: BIG })); cue(f(PAY + 58), 'koin ditaruh', 0.55);

  /* ───────── Pintu yang tidak mau rapat ───────── */
  jack.pin('R', f(GO - 6), f(GO + 44), breast, { in: 12, out: 10, by: 'palm' }).hand(f(GO - 6), 'R', 'cengkeram', 12, { roll: -40, flex: 29 }).pose(f(GO - 6), { re: 38 }, 12, 'soft').pose(f(GO + 44), { re: 0 }, 10, 'soft').look(f(GO - 8), 'takut.3', 8, { sweat: 0.4 });
  j.until(f(GO - 14)).go([[1.25, 0.95], gate.stand('push').at], { stance: 'sneak', speed: 1.3, swing: [0.5, 0], turn: 90, eyes: () => v(2.8, 1.1, 1.3) });
  j.push(gate, { slow: 1.15, wide: 70, walk: { stance: 'sneak', floor: doorstep, swing: 0.4 } });
  const pushed = j.when.open, shut = gate.shut(jack, j.when.through, 'behind', { slow: 1.3 });
  stage.footsteps(jack, 'langkah endap', pushed, j.t, 0.3); cue(pushed - 3, 'gerendel', 0.4); cue(pushed + 2, 'pintu pelan', 0.5); cue(shut.shut, 'gerendel', 0.3);
  // Gerendelnya tidak masuk. Pintunya terbuka lagi sejari.
  gate.to(shut.shut + 6, 0.16, 22);
  const WIND = rel(shut.shut) + 34, WAKE = WIND + 74;
  breathe(jack, f(-12), shut.shut, { rate: 28, deep: 0.6 });

  /* ───────── Sersan: bot di atas meja, dengkur yang jadi jam malam ini ───────── */
  sergeant.pose(f(-0.5), { ...flat, ...SEAT, y: F, yaw: 90, ...legs([0.08, 0.735, 0.875]), bend: -13, hp: -26, hr: 8, hatT: 16, le: 0, re: 0 }, 1, 'cut').look(f(-0.5), 'tidur.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1);
  const belly = (s: number) => (t: number) => sergeant.part('pelvis', t, [0.045 * s, 0.2, 0.155]), zzz = (t: number) => cue(t, 'dengkur', 0.9);
  sergeant.pin('L', f(-0.5), f(WAKE + 32), belly(1), { space: 'world', in: 0, out: 10, by: 'palm' }).pin('R', f(-0.5), f(WAKE + 30), belly(-1), { space: 'world', in: 0, out: 10, by: 'palm' }).hand(f(-0.5), 'A', 'santai', 1, { roll: 66 }, 'cut');
  snore(sergeant, f(6), f(CREAK - 6), zzz);
  // Papan berderit: dengkurnya berhenti di tengah. Empat detik tidak ada bunyi apa-apa. Lalu ia mengecap, memutar kepala, dan mendengkur lagi.
  sergeant.look(f(CREAK + 3), 'sakit.5', 5, { eyeOpen: 0.04, grit: 0 }).pose(f(CREAK + 4), { hp: -18, hr: 2 }, 10, 'soft'); cue(f(CREAK + 3), 'dengus', 0.9);
  sergeant.look(f(SILENT + 46), 'kunyah.1', 6, { eyeOpen: 0.04 }).look(f(SILENT + 54), 'kunyah.2', 5, { eyeOpen: 0.04 }).look(f(SILENT + 61), 'kunyah.1', 5, { eyeOpen: 0.04 }).pose(f(SILENT + 60), { hp: -14, hr: -13, bend: -9 }, 20, 'soft').look(f(SILENT + 74), 'tidur.1', 10);
  snore(sergeant, f(SILENT + 92), f(LIFT - 4), zzz);
  sergeant.look(f(LIFT + 5), 'sakit.5', 5, { eyeOpen: 0.04, grit: 0 }).look(f(LIFT + 26), 'tidur.1', 10).pose(f(LIFT + 10), { hp: -20, hr: 9 }, 18, 'soft');
  snore(sergeant, f(LIFT + 44), f(WIND + 8), zzz);
  sergeant.pose(f(PAY + 66), { RF: legs([0.12, 0.735, 0.9]).RF! }, 9, 'soft'); cue(f(PAY + 66), 'bot geser', 0.7);

  /* ───────── Angin ───────── */
  cue(f(WIND - 6), 'angin masuk', 0.9); door.to(f(WIND + 4), 0.42, 24, 'soft'); door.to(f(WIND + 34), 2.2, 12, 'line'); cue(f(WIND + 45), 'pintu terbanting', 1);
  for (let i = 4; i < HERO; i++) { const late = (HERO - i) * 1.6; nudge(i, f(WIND + 2 + late), 0.12 + 0.05 * Math.sin(i * 2.3), 60); nudge(i, f(WIND + 32 + late), 0.34 + 0.09 * Math.sin(i * 1.9), 120); }
  cue(f(WIND + 10), 'botol bersentuhan', 0.7); cue(f(WIND + 36), 'botol ramai', 1);

  /* ───────── "Hm?" ───────── */
  const at0 = (n: number) => f(WAKE + n);
  sergeant.look(at0(6), 'silau.1', 5).pose(at0(6), { hp: -6, hr: 0, hatT: 2 }, 12, 'soft'); cue(at0(4), 'dengus', 1); say(at0(20), 's_hm', { nod: 0.2 });
  sergeant.gaze(at0(18), () => v(2.6, 1.3, 1.1), 0.7, 9).look(at0(22), 'bingung.2', 8).hand(at0(30), 'A', 'santai', 8);
  // Tumitnya menolak tepi meja, kursinya mundur, dan kakinya turun satu per satu.
  const q = doing(stage, sergeant, at0(34), { steps: 'langkah kayu', loud: 0.5 }).bootsDown({ first: 'R', slide: 0.17 }), SIDE = WAKE + 28;
  sergeant.pose(at0(34), { bend: 0 }, 14, 'soft'); chair.x.to(at0(37), CHAIR - 0.17, 8, 'soft'); cue(at0(37), 'kursi geser', 0.8); cue(q.when.heel1, 'bot jatuh', 0.9); cue(q.when.heel2, 'bot jatuh', 0.6);
  // Koin di tepi meja. Ia mengenalinya.
  sergeant.gaze(q.t - 8, () => LAID, 0.8, 9).look(q.t - 4, 'bingung.1', 9); say(q.t + 2, 's_apa', { nod: 0.3 });
  q.wait(6).mark('up').getUp().go([[-1.13, 0.0]], { speed: 0.8, swing: 0.4, turn: 88, eyes: () => LAID });
  const reach = q.t - 4, take = reach + 20;
  taken = () => take;
  const EMPTY = rel(take) + 44, CRY = EMPTY + 46, LEN = CRY + 62;
  sergeant.pose(reach, { bend: 45, twist: 22 }, 17, 'soft').pin('R', reach + 4, f(CRY + 30), (t) => LAID.clone().add(v(-0.02, 0.022, 0)).lerp(v(-0.62, 1.26 + 0.003 * Math.sin(t * 0.2), 0.02), ramp(take + 2, take + 22, t)), { in: 14, out: 10, by: 'pinch' }).hand(reach + 2, 'R', 'cubit', 10, { roll: 40, flex: 14 });
  pinchCoin(sergeant, take, f(CRY + 34)); cue(take, 'koin digesek', 0.5);
  sergeant.pose(take + 2, { bend: 5, twist: 0 }, 18, 'soft').gaze(take + 6, () => v(-0.62, 1.28, 0.02), 0.6, 9).look(take + 12, 'sadar.3', 9);
  // Matanya naik ke dinding. Satu paku kosong.
  sergeant.gaze(f(EMPTY - 14), () => hero.clone().add(v(0, -0.1, 0)), 0.95, 10).pose(f(EMPTY - 12), { twist: 22 }, 12, 'soft');
  nudge(HERO + 1, f(EMPTY - 7), 0.17, 150); nudge(HERO - 1, f(EMPTY - 6), 0.16, 150); nudge(HERO - 2, f(EMPTY - 4), 0.1, 150);
  sergeant.look(f(CRY - 8), 'marah.4', 6).pose(f(CRY - 3), { bend: -6, hp: -5 }, 7, 'soft').look(f(CRY + 6), 'marah.3', 4).pose(f(CRY + 5), { bend: 15, hp: 6, twist: 10 }, 4, 'pop'); say(f(CRY + 6), 's_maling', { nod: 0.8 });
  sergeant.gaze(f(CRY + 30), () => v(2.6, 1.5, 1.0), 0.9, 6).pose(f(CRY + 34), { bend: 0, twist: 0, hp: 0 }, 10, 'soft').hand(f(CRY + 30), 'R', 'kepal', 5, { roll: 0, flex: 0, dev: 0 });
  // Mundur selangkah dari meja dulu, baru berputar dan lari memutari sudutnya.
  q.until(f(CRY + 24)).step({ way: 180, far: 0.24, quick: 1.6 }).go([[-1.36, 0.6], [-1.15, 1.18], [0.1, 1.46], [2.2, 1.0], [4.5, 1.25]], { tight: true, speed: (t) => (t < f(CRY + 52) ? 3.4 : 5.4), until: f(LEN) + 40, floor: doorstep, steps: 'lari papan', loud: 0.8, eyes: null });
  // Sejak keluar tadi Jack terus mengendap lewat jalan yang sama. Waktu teriakan itu sampai, ia di ujung gang di samping barak.
  flee.t = f(LEN) + 8;
  j.go([[4.7, 3.6], [4.75, 6.6], [3.9, 8.2], [2.6, 8.15], [-3.4, 8.2], [-4.5, 9.6], [-4.7, 13], [-4.65, 21.6]], { stance: 'sneak', speed: 29.5 / Math.max(6, (flee.t - j.t) / 24 - 0.9), swing: 0.7, loud: 0 });
  for (let i = 0; i < 3; i++) cue(f(LEN - 8 + i * 13), 'lonceng', 1);
  cue(f(2), 'malam gudang', 0.6);
  return { len: LEN, setups: [
    { f: 0, name: 'asleep', fstop: 5.6, shake: 0, cam: [{ f: 0, eye: [-2.3, 1.62, 0.5], at: [1.1, 1.0, 0.42], mm: 24, via: 'line' }, { f: BOARD, eye: [-2.24, 1.6, 0.5] }] },
    { f: BOARD, name: 'board', fstop: 2.8, shake: 0.002, cam: [{ f: BOARD, eye: [0.9, 0.44, 0.66], at: [1.94, 0.3, 1.24], mm: 40 }] },
    { f: SILENT, name: 'silence', fstop: 2.5, shake: 0.003, cam: [{ f: SILENT, eye: [-0.8, 1.26, -0.88], at: [-1.81, 1.27, -0.08], mm: 41, via: 'line' }, { f: FREEZE, eye: [-0.89, 1.24, -0.82] }] },
    { f: FREEZE, name: 'frozen', fstop: 2.2, shake: 0.004, cam: [{ ...single(jack, jam, FREEZE + 4, { f: FREEZE, size: 'close', from: -24, mm: 50, x: -0.12 }), via: 'line' }, single(jack, jam, FREEZE + 4, { f: BOTTLE, size: 'close', from: -24, mm: 50, x: -0.12, tight: 1.06 })] },
    { f: BOTTLE, name: 'bottle', fstop: 2.8, shake: 0.003, cam: [{ f: BOTTLE, eye: [0.7, 1.62, 1.84], at: [1.74, 1.62, 1.9], mm: 29, via: 'line' }, { f: NECK, eye: [0.76, 1.61, 1.84] }] },
    { f: NECK, name: 'neck', fstop: 2.5, shake: 0.004, cam: [{ ...single(jack, jam, NECK + 60, { f: NECK, size: 'chest', from: -14, mm: 38, x: 0.08, tight: 0.94 }), via: 'line' }, single(jack, jam, NECK + 60, { f: OWE, size: 'chest', from: -14, mm: 38, x: 0.08, tight: 1.04 })] },
    { f: OWE, name: 'debt', fstop: 4, shake: 0.003, cam: [{ f: OWE, eye: [2.45, 1.54, 2.14], at: (t) => jack.headAt(t).add(v(-0.3, -0.24, -0.2)), mm: 25 }] },
    { f: PAY, name: 'the same desk', fstop: 3.2, shake: 0, cam: [{ f: PAY, eye: [-0.17, 1.0, -0.5], at: [-0.47, DESK + 0.03, 0.05], mm: 52, via: 'line' }, { f: GO, eye: [-0.19, 0.99, -0.47] }] },
    { f: GO, name: 'door', fstop: 5.6, shake: 0.002, cam: [{ f: GO, eye: [-0.9, 1.5, -1.5], at: (t) => jack.headAt(t).setY(1.2).lerp(v(2.3, 1.12, 1.05), ramp(f(GO + 4), f(GO + 40), t)), mm: 29 }] },
    { f: WIND, name: 'wind', fstop: 2.5, shake: 0.004, cam: [{ f: WIND, eye: [0.28, 1.64, 1.62], at: [2.1, 1.47, 1.98], mm: 42, focus: () => bottleAt(HERO - 3) }, { f: WIND + 34, focus: () => bottleAt(HERO - 3), via: 'soft' }, { f: WIND + 48, focus: [2.6, 1.4, 1.2] }] },
    { f: WAKE, name: 'wakes', fstop: 2.8, shake: 0.003, cam: [{ f: WAKE, eye: [-0.8, 1.22, -0.9], at: [-1.8, 1.2, -0.08], mm: 42 }] },
    { f: SIDE, name: 'boots down', fstop: 5.6, shake: 0.002, cam: [{ f: SIDE, eye: [-1.0, 1.02, -2.08], at: [-1.36, 0.84, 0], mm: 22, via: 'line' }, { f: rel(q.when.up), eye: [-0.98, 1.04, -2.08], at: [-1.32, 0.88, 0], via: 'soft' }, { f: rel(q.when.up) + 34, eye: [-0.98, 1.16, -2.12], at: [-1.2, 1.14, 0], via: 'line' }, { f: EMPTY, eye: [-0.98, 1.16, -2.12] }] },
    { f: EMPTY, name: 'empty peg', fstop: 2.8, shake: 0.003, cam: [{ f: EMPTY, eye: [-0.3, 1.56, 0.9], at: [hero.x + 0.02, 1.58, 2.17], mm: 98 }] },
    { f: CRY, name: 'thief', fstop: 2.8, shake: 0.006, cam: [{ f: CRY, eye: [0.3, 1.5, -0.66], at: [-1.0, 1.62, 0.0], mm: 32 }] },
  ] };
});
/** Botol itu di dada Jack, dari sini sampai film selesai. */
export const vial = new Pendant(stage, jack, () => medicineBottle(), { from: mark.hung, to: 1e6 });
vial.grab(mark.press, mark.owe, 'R', { ease: 7 }); vial.grab(mark.go, mark.go + 48, 'R', { ease: 7 });

/* ───────── Cahaya: bulan lewat jeruji, lampu meja yang dikecilkan, dan malam dari pintu ───────── */
const { from, to } = inShot('curi');
lamps.beam(from, to, { at: [-6.4, 2.75, -4.6], aim: [0.9, 1.25, 2.0], color: 0x9fc0f0, power: 28, angle: 13, soft: 0.2, reach: 24, near: 2.5 });
lamps.glow(from, to, { at: [-0.72, 1.2, 0.5], color: 0xffb868, power: flicker(1.15, 3), reach: 3.8 });
lamps.glow(from, to, { at: [2.5, 1.6, 1.05], color: 0x86a8e0, power: (t) => 0.3 + 1.1 * Math.min(1, door.at(t)), reach: 4.4 });
// Pantulan dari dinding seberang: sol bot di atas meja terbaca sebagai bot.
lamps.glow(from, to, { at: [0.05, 1.4, -0.5], color: 0xcdb79c, power: 1.15, reach: 2.4 });
lamps.fill(from, to, { color: 0xdbe2f4, power: 0.85 });
