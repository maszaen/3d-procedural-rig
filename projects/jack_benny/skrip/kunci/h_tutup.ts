/** Kunci · babak 8: aman. Kecuali satu hal: ayamnya ikut terkunci di dalam. */
import * as T from 'three';
import { pie } from 'rigmo/assets/slapstick';
import { Toy, toon } from 'rigmo/assets/toy';
import type { V3 } from 'rigmo/sim/acting/human';
import { F, beat, benny as B, billy, bursts, clara, cue, doc, hank, hen as H, jack as J, keyHang, moe, nearBar, on, prop, queue, rock, rosa, say, secs, show, swing, v, walt as W, world } from './panggung';
import { head } from './a_buka';
import { flat } from './b_tangan';
import { wipe } from './g_kejar';

const free = { spin: 0, tumble: 0, turn: 0, air: 0, lw: 0, rw: 0 };
const sit = { hip: 0.22, LF: [0.18, -0.21, 0.93] as V3, RF: [0.18, -0.21, 0.93] as V3 };
const slice = { from: 0, to: 0 };

/* ═════════ Lega ═════════ */
// Haaaaah. Untung dikunci, ya. Iya, paling aman sedunia. Mau? TOS!
const PHEW = 14, [luckyAt, safeAt, offerAt] = queue(PHEW + beat(secs('j_haah2')) + 1, ['b_untung', 2], ['j_sedunia', 4]), BITE = offerAt + beat(secs('b_mau')) + 10, [yumAt, fiveAt] = queue(BITE + 4, ['j_enak', 7]), CLAP = fiveAt + 6, RELAX = CLAP + 22;
show.shot('lega', RELAX, { fstop: 5.6, cam: [{ f: 0, eye: [0.5, 2.34, 4.2], at: [0.02, 2.24, 0], mm: 43, via: 'line' }, { f: PHEW - 1, eye: [0.45, 2.33, 4.0], mm: 45, via: 'soft' }, { f: PHEW + 16, eye: [0.35, 1.9, 3.7], at: [0.0, 1.78, 0], mm: 43, via: 'soft' }, { f: luckyAt + 6, eye: [0.28, 1.88, 3.5], mm: 45, via: 'line' }, { f: offerAt - 8, eye: [0.2, 1.86, 3.3], at: [0.0, 1.8, 0], mm: 46, via: 'soft' }, { f: BITE - 1, eye: [0.24, 1.86, 3.1], at: [0.16, 1.84, 0.05], mm: 56, via: 'soft' }, { f: fiveAt - 4, mm: 58, via: 'line' }, { f: fiveAt + 4, eye: [0.2, 1.86, 3.3], at: [0.0, 1.83, 0.05], mm: 46, via: 'soft' }, { f: RELAX, mm: 47 }] }, (f) => {
  J.pose(f(-0.5), { ...flat, ...free, x: 0.36, z: 0, y: F, yaw: 14, hip: 0.965, A: [-0.28, -0.42, 0.42], stance: 0.05 }, 1, 'cut').look(f(-0.5), 'manis.2', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pose(f(-0.5), { ...flat, ...free, x: -0.36, z: 0, y: F, yaw: -8, hip: 0.965, A: [-0.28, -0.42, 0.42], stance: 0.05 }, 1, 'cut').look(f(-0.5), 'manis.1', 1, { puff: 0.7 }, 'cut').gaze(f(-0.5), null);
  for (const h of [moe, rosa, billy, clara, hank, doc]) h.pose(f(-0.5), { x: 60 }, 1, 'cut'); H.pose(f(-0.5), { x: 60 }, 1, 'cut');
  // Senyumnya ditahan... ditahan... lalu lepas seperti balon kempes.
  J.look(f(4), 'kaku.2', 2).tremble(f(3), f(PHEW), 0.8); B.look(f(5), 'kaku.1', 2).tremble(f(3), f(PHEW), 0.8);
  say(f(PHEW), 'j_haah2', { nod: 0.2 }); say(f(PHEW + 1), 'b_haah2', { nod: 0.2 });
  for (const [h, d] of [[J, 0], [B, 1.4]] as const) h.look(f(PHEW + d), 'lega.1', 1.5).pose(f(PHEW + d), { ...sit, bend: 12, hp: -14, A: [0.3, -0.85, 0.15], sq: -0.05, stance: 0.1 }, 11, 'soft').pose(f(PHEW + 12 + d), { sq: -0.1 }, 1.5, 'slam').pose(f(PHEW + 14 + d), { sq: 0, hp: 0, bend: 8 }, 5, 'pop').look(f(PHEW + 24 + d), 'lega.2', 3);
  cue(f(PHEW + 12), 'duduk', 0.8); cue(f(PHEW + 13.4), 'duduk', 0.7); rock(f(PHEW + 12), 0.25);
  // Jack mengusap krim dari mukanya selagi Benny bicara.
  say(f(luckyAt), 'b_untung', { nod: 0.6 }); B.gaze(f(luckyAt - 2), head(J), 0.3, 3).look(f(luckyAt), 'senang.5', 2);
  const rub = luckyAt + 4; J.pin('R', f(rub), f(rub + 12), (t) => J.part('head', t, [0.17 - 0.035 * (t - f(rub)), 0.1 - 0.12 * Math.sin((t - f(rub)) * 0.45), 0.2]), { in: 2.5, out: 2.5, space: 'world', stretch: 1.3 }).look(f(rub), 'sakit.5', 1.5); wipe(f(rub + 7)); cue(f(rub + 3), 'usap', 0.7);
  J.look(f(rub + 13), 'kesal.1', 1.5).pose(f(rub + 12), { R: [-0.05, 0.12, 0.5], hp: -4 }, 3).gaze(f(rub + 12), [0.2, F + 0.95, 0.5], 0, 2);
  // Iya. Paling aman sedunia.
  say(f(safeAt), 'j_sedunia', { nod: 0.7 }); J.gaze(f(safeAt - 1), [0.6, 3.0, 3], 0.1, 3).look(f(safeAt - 1), 'lega.2', 2).pose(f(safeAt), { R: [0.2, -0.3, 0.6], hp: 2, bend: -4 }, 5).pose(f(on(safeAt, 'j_sedunia', 1)), { A: [0.5, 0.05, 0.45] }, 5).look(f(on(safeAt, 'j_sedunia', 1)), 'senang.5', 2).pose(f(offerAt - 4), { A: [0.3, -0.8, 0.15], bend: 6 }, 5);
  // Benny menarik pai yang disembunyikannya tadi dari balik punggung. Mau?
  slice.from = f(offerAt - 7); slice.to = f(BITE);
  B.look(f(offerAt - 18), 'licik.2', 2).pose(f(offerAt - 16), { L: [0.12, -0.5, -0.45], bend: 10 }, 5).pose(f(offerAt - 5), { L: [0.36, -0.06, 0.66], bend: 6 }, 3.5, 'pop').look(f(offerAt - 3), 'senang.2', 1.5); say(f(offerAt), 'b_mau', { nod: 0.6 });
  J.pose(f(offerAt - 1), { hy: -34, hp: -8 }, 4).gaze(f(offerAt - 2), [-0.02, F + 0.95, 0.5], 0, 2).look(f(offerAt + 1), 'sadar.3', 2).look(f(offerAt + 7), 'ngiler.3', 2);
  // Sekali hap. Mmm! Enak!
  J.pose(f(BITE - 5), { hp: 12, bend: 0 }, 3).pose(f(BITE), { hp: -18, bend: 22, x: 0.28 }, 2, 'slam').look(f(BITE - 2), 'teriak.1', 1.5).look(f(BITE), 'kunyah.2', 1).pose(f(BITE + 4), { hp: 6, bend: 8, x: 0.36 }, 4); cue(f(BITE), 'hap', 0.9); B.look(f(BITE), 'sadar.1', 1.5).look(f(BITE + 10), 'tawa.2', 2);
  say(f(yumAt), 'j_enak', { nod: 0.8 }); J.look(f(yumAt + 4), 'kunyah.1', 1.5).look(f(on(yumAt, 'j_enak', 1)), 'cinta.1', 1.5, { puff: 0.5 });
  // TOS!
  say(f(fiveAt), 'j_tos', { nod: 0.4 }); say(f(fiveAt + 1), 'b_tos', { nod: 0.4 }); J.pose(f(fiveAt - 2), { L: [0.1, -0.6, 0.4], R: [0.05, 0.3, 0.55], hy: -20 }, 4).look(f(fiveAt - 1), 'senang.2', 1.5); B.pose(f(fiveAt - 2), { R: [0.15, -0.6, 0.4], L: [0.05, 0.34, 0.55], hy: 20 }, 4);
  J.pin('R', f(CLAP - 1), f(CLAP + 4), v(0.0, F + 1.28, 0.36).toArray() as V3, { in: 1.4, out: 4 }); B.pin('L', f(CLAP - 1), f(CLAP + 4), v(-0.02, F + 1.28, 0.36).toArray() as V3, { in: 1.4, out: 4 }); cue(f(CLAP), 'tos', 1); bursts.add('star', f(CLAP), world(v(0, F + 1.3, 0.38), 0), { n: 5, size: 0.035, speed: 1.2 });
  J.look(f(CLAP), 'senang.3', 1.2).pose(f(CLAP + 8), { R: [0.3, -0.85, 0.15], L: [0.3, -0.85, 0.15], hy: 0 }, 5).look(f(CLAP + 12), 'lega.2', 3).gaze(f(CLAP + 8), null); B.look(f(CLAP), 'tawa.1', 1.2).pose(f(CLAP + 8), { L: [0.3, -0.85, 0.15], hy: 0 }, 5).look(f(CLAP + 13), 'senang.5', 3).gaze(f(CLAP + 8), null);
});
prop(() => pie(), (t) => (t >= slice.from && t < slice.to ? { p: B.part('L', t).add(v(0, 0.02, 0.02)), s: 0.8 } : null));

/* ═════════ Puk ═════════ */
// Sehelai bulu turun. Jack... ayamnya tadi... di mana? Di luar... kan? PUK.
const SETTLE = 40, [henAt, outAt] = queue(SETTLE + 5, ['b_dimana', 4], ['j_diluar', 6]), PUK = outAt + beat(secs('j_diluar')) + 7, TURN = [PUK + 16, PUK + 23, PUK + 30], NECK = [PUK + 40, PUK + 48], HELLO = PUK + 57, GLARE = HELLO + beat(secs('b_haiayam')) + 2, HELP = GLARE + 8, PANIC = HELP + beat(secs('j_pak')) - 2;
const fall0 = { t: 0 }, fall = (t: number) => { const u = Math.min(1, Math.max(0, (t - fall0.t) / (SETTLE - 4))); return v(0.09 * Math.sin((t - fall0.t) * 0.18), F + 1.62 - 1.57 * u, 0.36); };
show.shot('puk', PANIC, { join: true, fstop: 4, cam: [{ f: 0 }, { f: 9, eye: [0.12, 1.86, 3.3], at: (t) => [0, 0.55 * 1.8 + 0.45 * fall(t).y, 0], mm: 44, via: 'soft' }, { f: SETTLE, eye: [0.08, 1.8, 3.1], at: (t) => [0, 0.55 * 1.8 + 0.45 * fall(t).y, 0], mm: 44, via: 'soft' }, { f: henAt + 10, eye: [0.05, 1.8, 3.0], at: [0, 1.76, 0], mm: 45, via: 'line' }, { f: PUK - 1, eye: [0.03, 1.8, 2.8], at: [0, 1.78, 0], mm: 47, via: 'soft' }, { f: TURN[0], mm: 49, via: 'line' }, { f: NECK[1] + 6, eye: [0.0, 1.82, 2.55], at: [0, 1.84, -0.05], mm: 50, via: 'soft' }, { f: GLARE - 2, mm: 50, via: 'line' }, { f: GLARE + 5, at: [0.16, 1.86, -0.05], mm: 58, via: 'soft' }, { f: PANIC, mm: 60 }] }, (f) => {
  fall0.t = f(4);
  prop(() => featherProp(), (t) => (t >= f(4) && t < f(PANIC) ? { p: world(fall(t), t), e: [0.5, 0, 1.2 + 0.6 * Math.cos((t - f(4)) * 0.18) * (t < f(SETTLE) ? 1 : 0.3)] } : null));
  J.look(f(12), 'polos.2', 2).gaze(f(10), fall, 0.35, 3); B.look(f(13), 'polos.1', 2).gaze(f(11), fall, 0.35, 3);
  J.look(f(28), 'selidik.2', 2); B.look(f(30), 'bingung.2', 2);
  // Jack... ayamnya tadi... di mana? Di belakang mereka, pelan-pelan, sebuah jengger naik.
  say(f(henAt), 'b_dimana', { nod: 0.4 }); B.look(f(henAt), 'bingung.1', 2).gaze(f(on(henAt, 'b_dimana', 1)), head(J), 0.2, 3).look(f(on(henAt, 'b_dimana', 2)), 'sadar.3', 2).look(f(on(henAt, 'b_dimana', 3)), 'takut.3', 2); J.look(f(henAt + 16), 'bosan.4', 2).look(f(on(henAt, 'b_dimana', 3)), 'sadar.3', 2);
  H.pose(f(-0.5), { x: 60 }, 1, 'cut').pose(f(henAt + 8), { x: 0, y: F - 0.12, z: -0.5, yaw: 0, up: 0.0, N: [0, -0.16, 0.02], brow: -1, browY: -0.5, lid: 0.62, comb: 1, W: 0, beak: 0, hr: 0, hp: 0, air: 0, belly: 0, sq: 0, hy: 0, pitch: 0, tail: 0, gape: 0 }, 1, 'cut').gaze(f(henAt + 8), null).pose(f(henAt + 10), { up: 1, y: F + 0.24, N: [0, 0.12, 0.04] }, 34, 'soft'); cue(f(henAt + 14), 'gelap', 0.7);
  say(f(outAt), 'j_diluar', { nod: 0.4 }); J.look(f(outAt), 'kaku.1', 2).gaze(f(outAt + 2), head(B), 0.2, 3).look(f(on(outAt, 'j_diluar', 2)), 'takut.3', 2); B.look(f(outAt + 10), 'takut.1', 2);
  cue(f(PUK), 'puk', 1); H.kick(f(PUK), 'ny', 0.03, 7, 3).pose(f(PUK), { beak: 0.5 }, 1).pose(f(PUK + 3), { beak: 0 }, 2);
  // Membeku. Lirik. Menoleh, seperempat demi seperempat.
  J.look(f(PUK + 1), 'takut.3', 1.2).gaze(f(PUK + 1), null).pose(f(PUK + 1), { hsq: 0.05, hy: 0 }, 2); B.look(f(PUK + 2), 'takut.3', 1.2).gaze(f(PUK + 2), null).pose(f(PUK + 2), { hsq: 0.05, hy: 0 }, 2);
  J.gaze(f(PUK + 9), [0, F + 1.0, -0.4], 0, 3); B.gaze(f(PUK + 11), [0, F + 1.0, -0.4], 0, 3);
  [24, 50, 82].forEach((a, i) => { J.pose(f(TURN[i]), { hy: -a, twist: -a * 0.3 }, 3); B.pose(f(TURN[i]), { hy: a, twist: a * 0.3 }, 3); cue(f(TURN[i]), 'derit', 0.6); });
  // KRETEK. KRETEK. Hai... Ayam...
  H.pose(f(NECK[0]), { hr: 50 }, 2).pose(f(NECK[1]), { hr: -50 }, 2).pose(f(NECK[1] + 6), { hr: 0 }, 3); for (const n of NECK) cue(f(n + 1), 'kretek', 1); J.look(f(NECK[0] + 2), 'kaku.1', 1.5); B.look(f(NECK[0] + 3), 'kaku.2', 1.5);
  say(f(HELLO), 'b_haiayam', { nod: 0.5 }); B.look(f(HELLO), 'manis.2', 2).pose(f(HELLO + 3), { L: [0.42, 0.3, 0.3] }, 4).layer('lx', f(HELLO + 6), f(GLARE), (t) => 0.12 * Math.sin(t * 0.7)); H.gaze(f(HELLO + 5), () => v(-0.4, F + 1.0, 0.3)).pose(f(HELLO + 5), { brow: 0.4, lid: 0.5, browY: 0.3, hy: -34 }, 3).pose(f(HELLO + 18), { hr: 14 }, 3); J.look(f(HELLO + 8), 'takut.1', 2);
  // Lalu Jack: dilihat lama. PAK SHERIIIIFF!
  H.gaze(f(GLARE), () => v(0.4, F + 1.0, 0.3)).pose(f(GLARE), { brow: -1.2, lid: 0.7, browY: -0.8, hy: 34, hr: 0, comb: 1 }, 2); cue(f(GLARE), 'gelap', 1); J.look(f(GLARE + 2), 'syok.1', 1.2).pose(f(GLARE + 2), { hsq: 0.16, bend: -8, hy: -60 }, 2, 'pop').kick(f(GLARE + 2), 'hat', 0.14, 3, 5);
  say(f(HELP - 4), 'j_pak', { nod: 0 }); J.look(f(HELP), 'teriak.1', 1.2).pose(f(HELP), { hy: 20, twist: 10, hp: 10, A: [0.4, 0.4, 0.4] }, 3, 'pop').tremble(f(HELP), f(PANIC), 1.1); B.look(f(HELP), 'sakit.5', 1.5).pose(f(HELP), { lean: 0, x: -0.46, hsq: 0 }, 4); H.pose(f(HELP + 6), { W: 1.3, up: 1, N: [0, 0.14, -0.04], beak: 0.6 }, 4, 'pop').flap(f(HELP + 8), f(PANIC), 8, 0.6, 1.1);
});
function featherProp() { const g = new T.SphereGeometry(1, 14, 10); g.scale(0.026, 0.09, 0.007); return new Toy(0.003).add(toon(0xfdf6e8), g).rod(toon(0xcbb48e), [0, -0.12, 0], [0, -0.05, 0], 0.003).done(); }

/* ═════════ Kandang berguncang ═════════ */
// Satu gambar: keretanya berguncang, muka Jack menempel di jeruji, lalu kamera menoleh ke Benny yang makan pai dengan tenang.
const fight = show.length, PRESS = 26, LETGO = PRESS + beat(secs('j_tolong')) + 3, CALM = LETGO + 8, OFFER = CALM + 16, AWAY = OFFER + beat(secs('b_enaklho')) + 8, RUCKUS = AWAY + 40;
show.shot('berguncang', RUCKUS, { near: true, fstop: 8, shake: 0.1, cam: [{ f: 0, eye: [0.9, 2.1, 7.0], at: [0.55, 1.88, 0], mm: 35, via: 'line' }, { f: PRESS - 4, eye: [0.9, 2.12, 6.4], at: [0.6, 1.92, 0], mm: 37, via: 'soft' }, { f: PRESS + 6, eye: [1.3, 2.34, 3.6], at: [0.92, 2.32, 0.4], mm: 46, via: 'line' }, { f: LETGO - 4, eye: [1.25, 2.34, 3.0], mm: 48, via: 'soft' }, { f: CALM + 3, eye: [-0.42, 1.88, 3.3], at: [-0.6, 1.82, 0.3], mm: 46, via: 'line' }, { f: AWAY - 3, eye: [-0.46, 1.86, 3.1], mm: 50, via: 'soft' }, { f: AWAY + 14, eye: [0.7, 2.2, 6.6], at: [0.5, 1.92, 0], mm: 34, via: 'line' }, { f: RUCKUS, eye: [0.6, 2.5, 8.2], at: [0.5, 2.0, 0], mm: 32 }] }, (f) => {
  // Guncangan beruntun, bulu di mana-mana.
  for (let n = 0, i = 0; n < RUCKUS - 6; n += 7, i++) { rock(f(n), i % 2 ? 0.9 : -1.0, i % 2 ? 0.5 : -0.5); cue(f(n), i % 2 ? 'buk' : 'jeruji', 0.7); bursts.add('feather', f(n), world(v(0.3 + 0.7 * Math.sin(n), F + 1.2, 0.5), f(n)), { n: 4, size: 0.05, speed: 1.3, up: 1.6 }); if (i % 2 === 0) bursts.add('puff', f(n), world(v(0.45, F + 0.05, 0.05), f(n)), { n: 5, size: 0.042, speed: 0.9, up: 0.25, box: 0.6 }).add('star', f(n), world(v(0.4, F + 1.3, 0.5), f(n)), { n: 3, size: 0.05, speed: 1.6 }); }
  cue(f(0), 'petok perang', 1); cue(f(PRESS + 40), 'petok perang', 0.8); cue(f(AWAY), 'petok perang', 0.9);
  // Jack berputar-putar dipatuk, mukanya menempel di jeruji, ditarik lagi ke dalam. Aduh! Tolong! BUKAIN PINTUNYAAA!
  J.pose(f(-0.5), { ...flat, ...free, x: 0.5, z: 0, y: F, yaw: 0, hip: 0.9, A: [0.5, 0.7, 0.2], hsq: 0 }, 1, 'cut').look(f(-0.5), 'teriak.1', 1, {}, 'cut').gaze(f(-0.5), null);
  const pain = ['sakit.1', 'sakit.5', 'teriak.2', 'sakit.2', 'teriak.1', 'takut.4'];
  const dash: Array<[number, number, number, number]> = [[0, 1.0, -0.4, 120], [8, 0.0, 0.3, -40], [16, 1.0, 0.1, 60], [PRESS - 3, 0.945, 0.53, 0], [LETGO, 0.4, -0.45, 200], [LETGO + 10, 1.1, 0.0, 60], [LETGO + 20, 0.35, -0.3, -90], [LETGO + 30, 0.95, -0.3, 160], [AWAY, 0.3, 0.0, 20], [AWAY + 9, 0.945, 0.53, 0], [AWAY + 28, 0.6, -0.4, 180]];
  dash.forEach(([n, x, z, yaw], i) => { const press = z > 0.5; J.pose(f(n), { x, z, yaw, hip: press ? 0.94 : 0.8, bend: press ? 8 : 16, lean: press ? 6 : 0, A: press ? [0.35, 0.25, 0.42] : [0.35, 0.72, 0.25], hsq: press ? -0.1 : 0 }, 6).look(f(n + 3), press ? 'teriak.1' : pain[i % 6], 1.5).look(f(n + 7), press ? 'sakit.1' : pain[(i + 3) % 6], 1.5); });
  say(f(PRESS), 'j_tolong', { nod: 0.2 });
  for (const [a, b, i] of [[PRESS + 1, LETGO, 8], [AWAY + 12, AWAY + 28, 8]] as const) { J.pin('L', f(a), f(b), () => nearBar(i + 1, 1.25), { in: 2, out: 1.5 }).pin('R', f(a), f(b), () => nearBar(i, 1.2), { in: 2, out: 1.5 }); for (let n = a + 3, k = 0; n < b - 3; n += 7, k++) J.kick(f(n), 'hp', 10, 5, 3).look(f(n), ['sakit.2', 'teriak.1', 'sakit.1', 'takut.4'][k % 4], 1.5); }
  // Ayam selalu di punggung atau kepalanya.
  H.pose(f(-0.5), { brow: -1.2, lid: 0.5, beak: 0.4, comb: 1, W: 1, tail: 1, N: [0, 0, 0], hr: 0, hp: 0, hy: 0, up: 1 }, 1, 'cut').gaze(f(-0.5), null); H.carry(f(-0.5), f(RUCKUS) - 0.1, (t) => { const p = J.part('crown', t), a = (t - f(0)) * 0.15; return { p: p.add(v(0.16 * Math.sin(a), 0.16 + 0.07 * Math.sin(a * 2.3), -0.05 + 0.1 * Math.cos(a))), yaw: 180 + 60 * Math.sin(a * 0.7) }; }).flap(f(0), f(RUCKUS), 8, 0.7, 1.0);
  for (let n = 4; n < RUCKUS - 3; n += 5.6) { H.pose(f(n), { N: [0.02 * Math.sin(n), -0.17, 0.07], hp: -66 }, 1.5, 'slam').pose(f(n + 2.2), { N: [0, 0.02, 0], hp: 0 }, 2.4, 'pop'); cue(f(n), 'tok', 0.6); }
  // Benny duduk di pojok, makan pai dengan tenang. Enak, lho. Mau?
  B.pose(f(-0.5), { ...flat, ...free, x: -0.72, z: 0.34, y: F, yaw: 16, hip: 0.22, bend: 6, LF: [0.18, -0.21, 0.93], RF: [0.12, -0.19, 0.95], L: [0.1, -0.45, 0.62], R: [-0.1, -0.12, 0.52] }, 1, 'cut').look(f(-0.5), 'kunyah.1', 1, {}, 'cut').gaze(f(-0.5), [-0.6, 3.4, 4], 0, 0.1);
  for (let n = 2; n < RUCKUS - 12; n += 18) if (n + 14 < OFFER || n > AWAY - 6) { B.pose(f(n), { R: [-0.1, -0.42, 0.62] }, 4).pose(f(n + 6), { R: [-0.18, 0.16, 0.4], hp: -6 }, 4).look(f(n + 7), 'ngiler.2', 1.4, { lick: 0 }).look(f(n + 10), 'kunyah.2', 1.4).look(f(n + 14), 'kunyah.1', 1.4).pose(f(n + 11), { hp: 4 }, 4); }
  say(f(OFFER), 'b_enaklho', { nod: 0.7 }); B.gaze(f(OFFER - 5), head(J), 0.5, 3).look(f(OFFER - 4), 'polos.2', 2).look(f(OFFER), 'senang.5', 2).pose(f(OFFER - 2), { L: [0.3, -0.05, 0.75], hr: -8 }, 5).look(f(OFFER + 14), 'polos.1', 2).gaze(f(AWAY - 2), [-0.6, 3.4, 4], 0, 3).look(f(AWAY), 'lega.2', 2).pose(f(AWAY - 2), { L: [0.1, -0.45, 0.62], hr: 0 }, 5);
  // Walt tidur nyenyak, senyum.
  W.look(f(20), 'senang.5', 3, { eyeOpen: 0.02, lidL: 0, lidR: 0 });
});
const fightEnd = show.length;
prop(() => pie(), (t) => (t >= fight - 0.5 && t < fightEnd ? { p: B.part('L', t).add(v(0, 0.02, 0.03)), s: 0.85 } : null));

/* ═════════ Ting ═════════ */
export const iris = { from: 0, hold: 0, shut: 0, black: 0 };
// Sedikit... lagiii... Oh, nggak. NGGAAAK! Lubangnya menutup di kuncinya.
const BITT = 14, FAR = on(BITT, 'j_dikit2', 1), CLUCK = BITT + beat(secs('j_dikit2')) + 6, OHNO = CLUCK + 8, DRAG = OHNO + beat(secs('j_ohnggak')) + 3, SNOOZE = DRAG + 26, FIN = SNOOZE + beat(secs('w_aman3')) + 4;
show.shot('ting', FIN + 34, { fstop: 4, cam: [{ f: 0, eye: [2.2, 2.3, 3.9], at: [1.62, 2.1, 0], mm: 44, via: 'line' }, { f: FAR + 6, eye: [2.12, 2.24, 3.5], at: [1.72, 2.0, 0.02], mm: 48, via: 'soft' }, { f: CLUCK - 1, mm: 52, via: 'line' }, { f: OHNO, eye: [2.05, 2.24, 3.3], at: [1.3, 2.18, -0.02], mm: 54, via: 'soft' }, { f: DRAG - 1, mm: 56, via: 'line' }, { f: DRAG + 16, eye: [1.8, 1.95, 2.5], at: [1.96, 1.8, 0.1], mm: 48, via: 'soft' }, { f: SNOOZE + 22, eye: [1.76, 1.8, 1.85], at: [2.05, 1.6, 0.12], mm: 50, via: 'line' }, { f: FIN + 34, eye: [1.76, 1.78, 1.7], mm: 50 }] }, (f) => {
  swing.kick(f(-3), 30, 1.5, 26); cue(f(8), 'ting', 1); show.mark('kunci terakhir', f(8)); show.mark('kunci penutup', f(SNOOZE + 20));
  // Sebuah tangan menyelinap dari jeruji. Kurang sejengkal. Lagi.
  J.pose(f(-0.5), { ...flat, ...free, x: 1.0, z: -0.02, y: F, yaw: 84, hip: 0.9, bend: 12, lean: 10, hy: -26, R: [0.05, -0.4, 0.5], L: [0.3, -0.6, 0.3], hsq: 0 }, 1, 'cut').look(f(-0.5), 'sakit.3', 1, {}, 'cut').gaze(f(-0.5), () => keyHang(f(0)).at, 0, 0.1); H.pose(f(-0.5), { x: 60 }, 1, 'cut'); B.pose(f(-0.5), { x: -0.9, z: -0.4, yaw: 60 }, 1, 'cut');
  say(f(BITT), 'j_dikit2', { nod: 0.3 }); J.look(f(BITT - 3), 'licik.4', 2).pose(f(BITT), { R: [0.02, -0.5, 1.12] }, 8).look(f(BITT + 8), 'ngeden.3', 2).pose(f(FAR), { R: [0.02, -0.5, 1.36], lean: 15 }, 6).tremble(f(FAR + 2), f(CLUCK), 0.8).look(f(FAR + 4), 'ngeden.2', 2); for (let n = FAR, i = 0; n < CLUCK; n += 2.6, i++) cue(f(n), 'genderang', 0.2 + i * 0.04);
  // Bayangan ayam di belakangnya.
  H.pose(f(CLUCK - 9), { x: 0.56, y: F + 0.9, z: -0.3, yaw: 84, air: 1, up: 1, brow: -1.2, lid: 0.6, N: [0, 0, 0], W: 0.2, hy: 0, hp: 0, beak: 0 }, 0.1, 'cut').pose(f(CLUCK - 8), { y: F + 1.0 }, 7, 'snap').flap(f(CLUCK - 9), f(DRAG + 8), 7, 0.72, 1.0).layer('y', f(CLUCK - 1), f(DRAG + 6), (t) => 0.045 * Math.sin(t * 0.9)); cue(f(CLUCK), 'petok kecil', 1); H.pose(f(CLUCK), { beak: 0.6 }, 1).pose(f(CLUCK + 3), { beak: 0 }, 2);
  J.look(f(CLUCK + 1), 'kaku.1', 1.5).pose(f(CLUCK + 1), { hsq: 0.05, R: [0.02, -0.45, 1.1] }, 3); say(f(OHNO), 'j_ohnggak', { nod: 0.3 }); J.look(f(OHNO), 'takut.3', 1.5).look(f(on(OHNO, 'j_ohnggak', 1)), 'takut.2', 1.5).pose(f(OHNO + 6), { hy: -14 }, 6, 'soft').gaze(f(OHNO + 2), [2.4, 2.6, 3], 0.1, 4);
  // Ditarik lagi ke dalam. NGGAAAAAAAK!
  say(f(DRAG - 1), 'j_nggaaak', { nod: 0 }); J.look(f(DRAG), 'teriak.1', 1.2).pose(f(DRAG), { x: -0.2, R: [0.3, 0.3, 0.95], L: [0.3, 0.3, 0.8], lean: -20, bend: -10, hy: 0 }, 6, 'snap').gaze(f(DRAG), null); H.pose(f(DRAG), { x: -0.6 }, 4, 'slam'); cue(f(DRAG - 2), 'petok galak', 1); cue(f(DRAG), 'wus', 0.9); bursts.add('feather', f(DRAG + 1), world(v(1.35, 2.1, 0.1), f(DRAG)), { n: 9, size: 0.05, speed: 0.9 }); swing.kick(f(DRAG + 1), 22, 1.6, 22);
  J.pose(f(DRAG + 14), { x: 60 }, 1, 'cut'); H.pose(f(DRAG + 14), { x: 60 }, 1, 'cut');
  for (const n of [12, 20, 28, 40]) { rock(f(DRAG + n), 0.5, 0.3); cue(f(DRAG + n), 'buk', 0.4); }
  // Kuncinya... aman...
  say(f(SNOOZE - 12), 'w_aman3', { nod: 1 }); W.look(f(4), 'tidur.2', 4).look(f(40), 'tidur.1', 4); cue(f(SNOOZE + 20), 'ting', 0.9);
  iris.from = f(DRAG + 12); iris.hold = f(SNOOZE + 18); iris.shut = f(FIN); iris.black = f(FIN + 12); cue(f(FIN + 12), 'tamat', 1);
});
