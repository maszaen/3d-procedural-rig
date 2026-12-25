/** Kunci · babak 3: karet suspender Benny jadi pancing. Pai, wig, lalu kuncinya, lalu ketapel. */
import * as T from 'three';
import { corn, creamFace, dizzyStars, heart, pie, wig } from 'rigmo/assets/slapstick';
import { Toy, toon } from 'rigmo/assets/toy';
import { Channel } from 'rigmo/sim/acting/curve';
import type { V3 } from 'rigmo/sim/acting/human';
import { calm } from 'rigmo/sim/acting/show';
import { F, arc, beat, benny as B, bursts, cue, doc as D, hen as H, inSet, jack as J, local, moe as M, on, prop, queue, rock, ropes, rosa as R, keyEnd, say, secs, show, swing, tug, v, walt as W, wear, word, world } from './panggung';
import { head, keyPoint } from './a_buka';
import { flat } from './b_tangan';

const TAU = Math.PI * 2, ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const mix = (a: T.Vector3, b: T.Vector3, u: number) => a.clone().lerp(b, u);
/** Jagung Benny: digigit bolak-balik seperti mesin ketik. Dipakai dari sini sampai direbut Jack. */
export const cob = { from: 0, to: 0 };
const mouthOf = (t: number, side = 0) => B.part('head', t, [side, -0.075, 0.2]);
export function munch(a: number, b: number) {
  const slide = (t: number) => 0.075 * Math.sin(((t - a) / 13) * TAU);
  B.pin('R', a, b, (t) => mouthOf(t, slide(t) - 0.075), { in: 3, out: 3, space: 'world' }).pin('L', a, b, (t) => mouthOf(t, slide(t) + 0.075), { in: 3, out: 3, space: 'world' });
  for (let t = a + 2; t < b - 2; t += 3.4) { B.look(t, Math.round((t - a) / 3.4) % 2 ? 'kunyah.1' : 'kunyah.2', 1.4).kick(t, 'hp', -2.5, 7, 2); cue(t, 'kunyah', 0.45); }
  for (let t = a + 4; t < b; t += 7) bursts.add('corn', t, mouthOf(t), { n: 2, size: 0.009, speed: 0.6, up: 0.9, dir: [0.3, 0, 0.5], floor: F + 0.01 });
}
/** Frame akting → detik film, untuk jeda. */
const S = (n: number) => (n * show.pace) / 24;
const quarter = new T.Quaternion();
/** Tongkol mengikuti dua tangan Benny. */
const cobAt = (t: number) => {
  const l = B.part('L', t), r = B.part('R', t);
  return { p: mix(l, r, 0.5), q: quarter.setFromUnitVectors(v(1, 0, 0), l.sub(r).normalize()).clone() };
};
const clip = () => new Toy(0.003).box(toon(0xf2b632), [0, 0, 0], [0.05, 0.06, 0.016], 0.006).ring(toon(0xb9c0c8), [0, -0.045, 0], 0.024, 0.007).done();
export const rope = (t0: number, t1: number, a: (t: number) => T.Vector3, b: (t: number) => T.Vector3, o: { sag?: (t: number) => number; wave?: (t: number) => number; r?: number } = {}) => ropes.push({ t0, t1, a, b, ...o });

/* ═════════ Ide karet ═════════ */
const ASK = queue(0, ['j_makan', 3], ['b_laper', 5]), OW = beat(secs('b_aduh1')) - 4, PLOT = queue(0, ['j_ide1', 4], ['b_perasaan', 4]);
show.shot('ide karet', 72, {
  join: true, fstop: 5.6, wait: [[16.5, S(ASK[2]) - 0.2], [24.5, secs('j_tunggu') - 0.15], [37, S(OW) + secs('j_lentur') - 0.2], [52, secs('b_aduh2') - 0.7], [57, S(PLOT[2])]],
  cam: [{ f: 0 }, { f: 12, eye: [0.95, 1.98, 3.25], at: [-0.52, 1.7, 0.1], mm: 45, via: 'line' }, { f: 22, eye: [0.9, 1.96, 3.1], at: [-0.55, 1.68, 0.12], mm: 47 }, { f: 27, eye: [0.8, 1.9, 2.9], at: [-0.6, 1.62, 0.18], mm: 60, via: 'line' }, { f: 37.5, eye: [0.8, 1.9, 2.9], mm: 60 }, { f: 44, eye: [1.0, 1.95, 3.2], at: [-0.32, 1.72, 0.18], mm: 45, via: 'line' }, { f: 52.5, eye: [1.0, 1.95, 3.15], mm: 46 }, { f: 56, eye: [0.95, 1.95, 2.9], at: [-0.28, 1.72, 0.14], mm: 54, via: 'line' }, { f: 58, eye: [0.95, 1.96, 2.8], mm: 55 }, { f: 66, eye: [1.1, 2.18, 4.3], at: [-0.02, 1.95, 0], mm: 40, via: 'line' }, { f: 72, eye: [1.1, 2.18, 4.4], mm: 40 }],
}, (f) => {
  const sit = { hip: 0.22, bend: 8, LF: [0.2, -0.2, 0.94] as V3, RF: [0.1, -0.18, 0.95] as V3 };
  J.pose(f(0), { ...sit, x: -0.12, z: 0.1, yaw: 28, hr: 0, hy: 0, A: [0.3, -0.85, 0.2] }, 9, 'soft').look(f(2), 'sakit.4', 2).gaze(f(1), null);
  // Benny merogoh saku belakang. Jagung!
  B.pose(f(0), { ...sit, x: -0.86, z: 0.12, yaw: 34, hr: -4, hy: 0, R: [0.2, -0.6, -0.4] }, 5).look(f(2), 'senang.5', 2).gaze(f(5), [0.4, 4, 3], 0.1, 3);
  cob.from = f(3); cob.to = show.length; munch(f(6), f(34));
  // Jack mengusap benjolnya. Bunyi kunyahan. Menoleh pelan-pelan.
  J.pin('L', f(4), f(20), (t) => J.headAt(t, 0.1).add(v(0.04, 0, 0.2)), { in: 3 });
  J.look(f(8), 'marah.4', 2).kick(f(9), 'hp', -5, 6, 4).look(f(12), 'kesal.2', 2).look(f(15), 'kesal.3', 2).pose(f(14), { hy: 34 }, 6, 'soft').gaze(f(13), head(B), 0, 2);
  say(f(16.4), 'j_makan'); say(f(16.4) + ASK[1], 'b_laper', { nod: 0.6 }); B.gaze(f(16.4) + ASK[1] - 6, head(J), 0.2, 3).gaze(f(16.4) + ASK[2] + 3, [0.4, 4, 3], 0.1, 4); J.look(f(16.4) + ASK[1] + 9, 'bosan.1', 2.5).blink(f(16.4) + ASK[1] + 14, 3);
  J.look(f(22), 'selidik.3', 2).gaze(f(21), () => v(-0.8, F + 0.62, 0.2), 0, 2).pose(f(22), { hp: -12, bend: 12 }, 4);
  say(f(23), 'j_tunggu'); J.look(f(24.4) + 8, 'bingung.1', 2); B.look(f(24.4) + 10, 'bingung.2', 2, { puff: 0.7 });
  // Ditarik sedikit, TWANG. Ditarik jauh, TWANG!
  const strap = (t: number) => B.part('chest', t, [0.06, -0.12, 0.13]), pulled = (p: V3, a: number, b: number) => (t: number) => mix(strap(t), world(p, t), ease(a, b, t));
  J.pin('R', f(25), f(34), pulled([-0.2, F + 0.78, 0.44], f(27), f(32)), { in: 3, out: 0, space: 'world', stretch: 1.3 }); cue(f(28), 'karet tarik', 0.4);
  J.look(f(27), 'bingung.1', 1.5);
  B.kick(f(34), 'sq', -0.1, 9, 5).kick(f(34), 'hp', 16, 7, 5).kick(f(34), 'ox', 0.04, 9, 5).look(f(34), 'sadar.2', 1.2, { puff: 0.7 }).gaze(f(38), () => v(-0.8, F + 0.6, 0.4), 0.3, 2); cue(f(34), 'twang', 0.8); say(f(34) + 1, 'b_aduh1');
  B.pose(f(34), { L: [0.6, 0.1, 0.4], R: [0.35, -0.5, 0.5] }, 2.4, 'pop').look(f(37) + OW, 'bingung.2', 2, { puff: 0.7 });
  // Lentur!
  J.look(f(35), 'sadar.1', 1.5).gaze(f(35), () => v(-0.8, F + 0.72, 0.2), 0, 1.5); say(f(35) + OW, 'j_lentur'); J.look(f(35) + OW + 3, 'kagum.1', 2).look(on(f(35) + OW, 'j_lentur', 1), 'licik.1', 2).pose(f(35) + OW + 2, { hp: -4, hr: 10 }, 5).gaze(on(f(35) + OW, 'j_lentur', 1) + 9, head(B), 0, 2); B.look(on(f(35) + OW, 'j_lentur', 1), 'takut.3', 2, { puff: 0.7 });
  J.pin('R', f(38), f(49), pulled([0.42, F + 1.0, 0.5], f(40), f(47.5)), { in: 2, out: 0, space: 'world', stretch: 1.7 });
  J.pose(f(41), { bend: -14, twist: -30, hp: 6, hr: 0 }, 6).look(f(42), 'ngeden.3', 2); B.look(f(43), 'takut.1', 2, { puff: 0.7 }).pose(f(42), { bend: 18 }, 5);
  cue(f(41), 'karet tarik', 0.8);
  B.kick(f(49), 'sq', -0.2, 8, 7).kick(f(49), 'hp', 26, 6, 6).kick(f(49), 'ox', 0.07, 8, 6).look(f(49), 'telan.1', 1).look(f(50) + 3, 'sakit.1', 1.5).look(f(54), 'sakit.3', 1.5).pose(f(49), { bend: -6, A: [0.5, 0.15, 0.4] }, 2, 'pop').pose(f(54), { A: [0.15, -0.3, 0.45] }, 5); cue(f(49), 'twang', 1); say(f(49) - beat(0.55), 'b_aduh2');
  // Matanya ke karet, ke kunci. Dapat.
  J.look(f(50), 'licik.4', 1.5).pose(f(50), { bend: 4, twist: 0, hp: 4, hy: 10 }, 4).gaze(f(53), keyPoint, 0.5, 2).look(f(55), 'licik.5', 2).kick(f(55), 'hat', 0.05, 4, 4);
  const plan = f(56); say(plan + 2, 'j_ide1', { nod: 0.6 }); J.gaze(plan, head(B), 0.3, 2).pose(plan + 2, { R: [0.1, 0.42, 0.4], hr: 8 }, 4).look(plan + 16, 'licik.2', 2);
  say(plan + 2 + PLOT[1], 'b_perasaan'); B.gaze(plan + 4, head(J), 0.3, 3).look(plan + 12, 'takut.3', 2).look(plan + 4 + PLOT[1], 'takut.1', 2).pose(plan + 4 + PLOT[1], { hp: -6, hr: -8, bend: 12 }, 5); J.look(plan + 6 + PLOT[1], 'licik.3', 2).pose(plan + 8 + PLOT[1], { R: [0.15, -0.2, 0.6] }, 5);
  // Disentak: Jack mundur, Benny berputar seperti gasing sambil terseret berdiri.
  const yank = f(60);
  show.mark('karet lepas', yank);
  J.gaze(f(58), () => v(-0.8, F + 0.7, 0.2), 0.2, 1.5).pose(f(57.5), { bend: 16, lean: 6 }, 2.5);
  J.pose(yank, { ...flat, hip: 0.86, x: 0.62, z: 0.05, yaw: -70, lean: -18, A: [0.05, 0.05, 0.7], hy: -10 }, 5).look(yank, 'ngeden.1', 1.5); cue(yank, 'wus', 1);
  B.plant(yank, 3).pose(yank, { hip: 0.94, bend: 0, x: -0.62, z: 0.02, hp: 0, hr: 0, A: [1.0, 0.15, 0.1] }, 4).pose(yank, { turn: -1440 }, 15, 'soft').look(yank, 'teriak.2', 1.5);
  cue(f(61), 'gasing', 1); say(yank + 1, 'b_celana', { nod: 0 });
});
const twang1 = show.find('ide karet').f(27), twang2 = show.find('ide karet').f(39);
rope(twang1, show.find('ide karet').f(34),  (t) => B.part('chest', t, [0.06, -0.12, 0.13]), (t) => J.part('R', t));
rope(twang2, show.find('ide karet').f(49),  (t) => B.part('chest', t, [0.06, -0.12, 0.13]), (t) => J.part('R', t));
rope(show.at('karet lepas'), show.at('karet lepas') + 14, (t) => B.part('pelvis', t, [0.1, 0.05, 0.1]), (t) => J.part('R', t), { wave: () => 0.03 });
prop(corn, (t) => (t > cob.from && t < show.find('ide karet').f(36) ? cobAt(t) : null));

/* ── Baki Moe: menara tiga pai ── */
const tray = () => new Toy(0.004).lathe(toon(0xb9c0c8), [[0, 0], [0.2, 0], [0.215, 0.018], [0.205, 0.018], [0.19, 0.008], [0, 0.008]]).done();
export const trayAt = (t: number) => M.part('R', t).add(v(0, 0.045, 0));
/** Menara utuh, untuk dipamerkan sebelum satu painya dicuri. */
export function pieTower() { const g = new T.Group(); g.add(tray()); for (const [y, x] of [[0.02, -0.01], [0.17, 0.012], [0.32, 0]]) { const p = pie(); p.position.set(x, y, 0); g.add(p); } return g; }
const carry = (a: number, b: number) => M.pose(a, { R: [0.3, 0.86, 0.22], re: 20, L: [0.42, -0.62, 0.05], le: -40 }, 1, 'cut').layer('hip', a, b, (t) => 0.02 * Math.abs(Math.sin(t * 0.52)), { in: 0 });

/* ═════════ Lempar satu ═════════ */
const thrown = { hookAt: 0, back: 0, hit: 0 };
let hook: (t: number) => T.Vector3;
const whirl = (a: number, b: number, turns: number) => (t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))), th = TAU * turns * u ** 1.5 + 0.6; return { th, grow: Math.min(1, u * 4) }; };
const PIVOT = v(1.74, 2.56, 0.24);
const swingHand = (w: ReturnType<typeof whirl>) => (t: number) => { const { th } = w(t); return PIVOT.clone().add(v(Math.cos(th) * 0.09, Math.sin(th) * 0.09, 0)); };
const swingHook = (w: ReturnType<typeof whirl>) => (t: number) => { const { th, grow } = w(t); return world(PIVOT.clone().add(v(Math.cos(th - 0.75) * 0.66 * grow, Math.sin(th - 0.75) * 0.6 * grow, 0.1)), t); };
/** Letak pengait di ruang set, untuk kamera. */
const hookSet = (t: number) => inSet(hook(t));
const TOSS = beat(word('j_lempar', 2));
show.shot('lempar pai', 62, {
  fstop: 8, jolts: [[42, 0.35]], wait: [[12, S(TOSS - 19)], [31, 1.15], [44.5, 0.5]], tempo: [[35.4, 41.2, 4.2]],
  // Kamera berputar bersama pengaitnya, lalu bersama pai yang melayang pelan ke muka Benny.
  cam: [{ f: 0, eye: [4.5, 2.5, 4.9], at: [1.45, 2.12, -0.2], mm: 36, via: 'line' }, { f: 20, eye: [4.3, 2.48, 4.8], at: [1.55, 2.14, -0.25], mm: 37 }, { f: 28, eye: [4.1, 2.45, 4.7], at: [2.62, 1.92, -0.8], mm: 47, via: 'line' }, { f: 33.8, eye: [4.0, 2.44, 4.7], at: [2.55, 1.95, -0.75], mm: 48, via: 'soft' }, { f: 36.8, eye: [3.5, 2.42, 4.5], at: calm((t) => hookSet(t), 1.5), mm: 60, via: 'line' }, { f: 41.2, eye: [2.6, 2.38, 4.3], at: calm((t) => hookSet(t), 1.5, [-0.1, 0, 0]), mm: 58, via: 'out' }, { f: 47, eye: [2.4, 2.35, 4.15], at: [0.05, 2.06, 0.05], mm: 47, via: 'line' }, { f: 62, eye: [2.3, 2.34, 4.05], at: [0.08, 2.06, 0.05], mm: 47 }],
}, (f) => {
  say(f(24) - TOSS, 'j_lempar', { nod: 0.4 }); say(f(29.6), 'j_dapat'); say(f(35.2), 'j_bulat', { nod: 0.3 });
  const w1 = whirl(f(3), f(24), 4.5);
  J.pose(f(-0.5), { ...flat, x: 0.86, z: 0.06, yaw: 74, hip: 0.95, stag: 0.1, L: [0.3, -0.5, 0.4], turn: 0 }, 1, 'cut').look(f(-0.5), 'licik.2', 1, {}, 'cut').gaze(f(-0.5), keyPoint, 0.2, 0.1);
  B.pose(f(-0.5), { ...flat, x: -0.25, z: 0.08, yaw: 62, hip: 0.92, L: [-0.05, -0.62, 0.35], R: [-0.05, -0.62, 0.35] }, 1, 'cut').look(f(-0.5), 'sakit.3', 1, {}, 'cut').gaze(f(-0.5), null).layer('hr', f(-0.5), f(12), (t) => 12 * Math.sin(t * 0.7) * (1 - t / 13), { in: 0 });
  J.pin('R', f(0), f(24), swingHand(w1), { in: 2, out: 0.5, stretch: 1.4 });
  J.look(f(8), 'ngeden.3', 2).look(f(16), 'licik.5', 2).layer('hip', f(3), f(24), (t) => 0.025 * Math.sin(t * 0.9)).layer('ox', f(3), f(24), (t) => 0.03 * Math.sin(t * 0.9 + 1));
  for (let i = 0; i < 6; i++) cue(f(5 + i * 3.4), 'wus', 0.35 + i * 0.08);
  // Benny ikut memutar kepala, celananya dipegangi.
  B.look(f(10), 'kagum.1', 2).gaze(f(9), (t) => local(swingHook(w1)(t), t), 0.3, 2).layer('hr', f(12), f(25), (t) => 9 * Math.sin(t * 0.95), {}).layer('hy', f(12), f(25), (t) => 10 * Math.cos(t * 0.95), {});
  // Moe lewat, bersiul.
  M.pose(f(-0.5), { ...flat, x: 5.5, z: -1.5, yaw: -90, hip: 0.96 }, 1, 'cut').look(f(-0.5), 'tiup.1', 1, {}, 'cut'); carry(f(-0.5), f(43));
  M.pose(f(-0.5), { x: 3.35 }, f(29) - f(0), 'line').layer('hr', f(0), f(30), (t) => 6 * Math.sin(t * 0.26)); M.look(f(14), 'senang.5', 3).look(f(22), 'tiup.1', 3); cue(f(2), 'siul moe', 0.7);
  // Lempar. Nyangkut di pai paling atas.
  thrown.hookAt = f(29); thrown.back = f(34); thrown.hit = f(42);
  const top = (t: number) => trayAt(t).add(v(0, 0.36, 0)), faceB = () => world(v(-0.07, 2.28, 0.13), f(42)), path = new T.QuadraticBezierCurve3(top(f(34)), world(v(1.5, 2.95, -0.1), f(38)), faceB());
  hook = (t) => (t < f(24) ? swingHook(w1)(t) : t < f(29) ? mix(swingHook(w1)(f(24)), top(f(29)), ease(f(24), f(29), t)).add(v(0, 0.25 * Math.sin(Math.PI * ease(f(24), f(29), t)), 0)) : t < f(34) ? top(t) : path.getPoint(Math.min(1, ((t - f(34)) / 8) ** 1.5)));
  J.pose(f(23), { R: [0.2, 0.75, -0.4], bend: -8, lean: -5 }, 1.5).pose(f(25), { R: [0.05, 0.12, 1.12], bend: 14, lean: 10, twist: 24 }, 2, 'slam').look(f(24), 'ngeden.1', 1).look(f(29), 'senang.3', 1.5); cue(f(24), 'wus', 1); cue(f(29), 'cekrek', 0.8);
  B.look(f(29), 'senang.2', 1.5).hop(f(30), 6, 0.1).gaze(f(28), (t) => local(hook(t), t), 0.3, 1.5);
  // Moe berhenti menyapa pasar. Satu tarikan, satu painya hilang, dan dia belum sadar.
  M.kick(f(29), 'ly', 0.1, 6, 4).pose(f(30), { x: 3.3, hr: 0, hy: 26 }, 6).look(f(31), 'senang.2', 2).pose(f(31) + 4, { L: [0.4, 0.5, 0.35] }, 4).kick(f(31) + 9, 'lx', 0.16, 4, 8);
  // Ditarik sambil merem. Baru sadar yang datang bukan kunci.
  J.kick(f(31) + 5, 'hip', -0.05, 4, 7).kick(f(31) + 10, 'ly', 0.12, 4, 8); B.fidget(f(31), f(33), 1.2);
  J.look(f(32), 'licik.3', 1.5).pose(f(32), { R: [0.05, 0, 0.9], lean: 8 }, 1.5).pose(f(34), { x: 0.6, R: [0.35, -0.2, -0.35], L: [0.3, 0.1, 0.2], bend: -10, lean: -16, twist: -30 }, 2.5).look(f(34), 'ngeden.1', 1);
  cue(f(34), 'karet balik', 1);
  J.look(f(37), 'sadar.2', 1).gaze(f(37), (t) => local(hook(t), t), 0.2, 1);
  J.pose(f(39), { ...flat, x: 0.62, hip: 0.4, bend: 26, lean: 4, hp: -14, A: [0.35, 0.62, 0.35], le: 30, re: 30, stance: 0.16 }, 2.2).look(f(39), 'takut.4', 1);
  B.look(f(38), 'polos.1', 1.5);
  B.pose(f(42), { hp: 26, lean: -16, bend: -12, A: [0.95, 0.35, 0.1], hsq: -0.2, hip: 0.9, x: -0.4 }, 1.4, 'slam').pose(f(45), { hsq: 0, lean: -4, bend: 0, hp: 4, A: [0.75, 0.1, 0.25] }, 3, 'pop'); cue(f(42), 'plok', 1);
  rock(f(42), -0.4);
  bursts.add('cream', f(42), faceB(), { n: 14, size: 0.018, speed: 1.8, up: 1.8, floor: F + 0.01 }).add('crumb', f(42), faceB(), { n: 8, size: 0.013, speed: 1.5, floor: F + 0.01 });
  // Jack mengintip dari bawah: bukan dia yang kena.
  J.look(f(47), 'selidik.1', 2).pose(f(47), { hy: 88, twist: 34, bend: 14, hp: 14, A: [0.2, 0.3, 0.4], hip: 0.5 }, 3).gaze(f(46), head(B), 0, 2).look(f(54), 'licik.4', 2);
});
rope(show.shotAt(thrown.hookAt).from, thrown.hit, (t) => J.part('R', t), (t) => hook(t), { sag: (t) => (t > thrown.back ? 0.1 : 0), wave: (t) => (t > thrown.back ? 0.04 : 0) });
prop(clip, (t) => (t >= show.shotAt(thrown.hookAt).from && t < thrown.hookAt ? { p: hook(t), e: [0, 0, t] } : null));
const trays = { end: 0 };
prop(tray, (t) => (t >= show.shotAt(thrown.hookAt).from && t < trays.end ? { p: trayAt(t) } : null));
for (const k of [0, 1]) prop(pie, (t) => (t >= show.shotAt(thrown.hookAt).from && t < trays.end ? { p: trayAt(t).add(v(k ? 0.012 : -0.01, 0.02 + k * 0.15, 0)), e: [0, k, 0] } : null));
prop(pie, (t) => (t >= show.shotAt(thrown.hookAt).from && t < thrown.hit ? (t < thrown.back ? { p: trayAt(t).add(v(0, 0.32, 0)) } : { p: hook(t), e: [0, 0, -1.6 * ease(thrown.back, thrown.hit, t)] }) : null));

/* ═════════ Moe menghitung ═════════ */
const COUNTING = beat(secs('m_hitung')), WHO = COUNTING + 20, MOE = WHO + beat(secs('m_siapa')) + 5;
show.shot('moe menghitung', MOE, { join: true, fstop: 4, cam: [{ f: 0 }, { f: 9, eye: [3.75, 2.2, 3.6], at: [3.24, 1.78, -1.5], mm: 72, via: 'line' }, { f: WHO - 2, eye: [3.7, 2.14, 3.2], at: [3.22, 1.8, -1.5], mm: 74, via: 'out' }, { f: WHO + 6, eye: [3.6, 2.0, 2.4], at: [3.22, 1.72, -1.5], mm: 74, via: 'line' }, { f: MOE - 3, mm: 76 }] }, (f) => {
  M.pose(f(-0.5), { ...flat, x: 3.3, z: -1.5, yaw: -4, hip: 0.96, hy: 0 }, 1, 'cut').look(f(-0.5), 'senang.5', 1, {}, 'cut').gaze(f(-0.5), null); carry(f(-0.5), f(MOE));
  M.look(f(7), 'polos.2', 2).pose(f(7), { hp: 24, hr: -10 }, 4).gaze(f(6), [3.05, 2.45, -1.35], 0.2, 2);
  // Satu, dua, ... telunjuknya berhenti di tempat kosong.
  const c0 = 9; say(f(c0), 'm_hitung', { nod: 0.4 });
  [1, 3, 4].forEach((w, i) => { const t = f(on(c0, 'm_hitung', w)); M.pose(t - 2, { L: [-0.3 + 0.06 * i, 0.98 + 0.07 * i, -0.02], hr: i % 2 ? 8 : -8, hsq: -0.03 }, 4).kick(t, 'ly', 0.07, 8, 3); cue(t, 'tik', 0.4); });
  M.look(f(on(c0, 'm_hitung', 3)), 'selidik.2', 2).look(f(on(c0, 'm_hitung', 4) - 2), 'sadar.1', 2);
  const gone = on(c0, 'm_hitung', 4) + 9; M.look(f(gone), 'selidik.1', 1.5).pose(f(gone), { hy: 48, hp: 0, hr: 0 }, 3.5).pose(f(gone + 7), { hy: -48 }, 3.5).gaze(f(gone), null);
  M.look(f(WHO - 3), 'marah.1', 1.5).pose(f(WHO - 3), { hy: 0, L: [0.25, 0.4, 0.4], hip: 0.99, bend: 4 }, 3, 'pop'); say(f(WHO), 'm_siapa', { nod: 0.7 }); M.look(f(WHO + 1), 'marah.3', 1.5).kick(f(WHO + 6), 'ly', 0.16, 6, 8).kick(f(WHO + 14), 'ly', 0.16, 6, 8).kick(f(WHO + 4), 'hp', -5, 6, 8).tremble(f(WHO + 2), f(MOE), 0.7);
});

/* ═════════ Pai di muka ═════════ */
trays.end = show.length;
const clean = show.length;
show.shot('pai di muka', 72, { join: true, fstop: 4, wait: [[22, 1.55], [41, 0.75], [47.5, 0.55], [63, 1.1]], cam: [{ f: 0 }, { f: 8, eye: [1.5, 2.3, 3.5], at: [0.02, 2.14, 0.05], mm: 47, via: 'line' }, { f: 40, eye: [1.4, 2.28, 3.3], at: [-0.02, 2.15, 0.05], mm: 49 }, { f: 43, eye: [1.25, 2.26, 3.0], at: [-0.12, 2.17, 0.05], mm: 52, via: 'line' }, { f: 50, eye: [1.25, 2.26, 3.0], at: [0.05, 2.15, 0.05], mm: 48, via: 'line' }, { f: 72, eye: [1.2, 2.26, 2.9], at: [0.08, 2.15, 0.05], mm: 48 }] }, (f) => {
  say(f(10), 'j_haha', { nod: 0.5 }); say(f(42) - beat(word('b_enak', 1)), 'b_enak', { nod: 0.8 }); say(f(62.5), 'j_astaga', { nod: 0.3 });
  B.pose(f(-0.5), { ...flat, x: -0.4, z: 0.02, yaw: 34, hip: 0.955, A: [0.6, -0.55, 0.3] }, 1, 'cut').look(f(-0.5), 'telan.1', 1, {}, 'cut').gaze(f(-0.5), null);
  J.pose(f(-0.5), { ...flat, x: 0.5, z: 0.12, yaw: 10, hip: 0.6, bend: 10, hy: -46, A: [0.2, -0.3, 0.55] }, 1, 'cut').look(f(-0.5), 'licik.4', 1, {}, 'cut').gaze(f(-0.5), head(B), 0, 0.1);
  // Loyangnya merosot. Mata berkedip dari balik krim.
  B.kick(f(9), 'hp', 5, 5, 4).look(f(14), 'polos.1', 1.2).blink(f(17), 2.4).blink(f(20.5), 2.4); cue(f(13), 'loyang', 0.8); cue(f(17), 'kedip', 0.5); cue(f(20.5), 'kedip', 0.5);
  J.pose(f(4), { hip: 0.9, bend: 4 }, 8, 'soft').look(f(9), 'tawa.2', 2).look(f(15), 'tawa.1', 2).layer('hp', f(9), f(27), (t) => 5 * Math.sin(t * 0.95)).layer('hip', f(12), f(30), (t) => 0.018 * Math.sin(t * 1.1)).pose(f(10), { R: [-0.1, 0.3, 0.42] }, 3).pose(f(22) + 8, { R: [0.1, 0.25, 0.95], bend: 14, hr: 8 }, 3, 'pop').look(f(22) + 6, 'tawa.1', 2);
  // Benny berkedip dari balik krim, belum paham kenapa ditertawakan.
  B.blink(f(22) + 5, 3).blink(f(22) + 15, 3).pose(f(22) + 7, { hr: 12, hy: 16 }, 5).gaze(f(22) + 6, head(J), 0, 2);
  // Sekali sapu, dua kali sapu, bersih.
  const lick = (n: number, x: number, face = 'ngiler.2') => { B.look(f(n), face, 1.4, { lick: 1.7 }); B.face.to(f(n), { lickX: x }, 3, 'snap'); B.pose(f(n), { hr: -14 * x, hy: 10 * x }, 3); cue(f(n), 'jilat', 0.8); };
  lick(24, -1); lick(29, 1); lick(34, -0.7); B.face.to(f(38), { lickX: 0 }, 2, 'snap');
  B.look(f(38), 'sadar.3', 1.5).pose(f(38), { hr: 0, hy: 0 }, 2).look(f(42), 'senang.3', 1.5).pose(f(42), { hsq: 0.1, hip: 0.99, A: [0.15, 0.05, 0.42] }, 2, 'pop').hop(f(43), 6, 0.16).hop(f(50), 6, 0.16);
  J.look(f(26), 'jijik.1', 2).pose(f(26), { bend: -8, hp: 6, R: [0.3, 0.2, 0.5] }, 3).look(f(36), 'jijik.1', 1);
  // Minta lagi. Jack menepuk muka.
  B.pose(f(49), { yaw: 58, A: [0.02, -0.1, 0.78], hy: 0 }, 3).gaze(f(49), head(J), 0.2, 2).look(f(50), 'ngiler.1', 2); for (const w of [2, 4, 5]) { const t = on(f(42) - beat(word('b_enak', 1)), 'b_enak', w); B.pose(t, { hp: -16 }, 2.4).pose(t + 3, { hp: 6 }, 2.6); }
  J.look(f(47), 'kesal.2', 2).pin('R', f(56), f(70), (t) => J.headAt(t, 0.04 - 0.01 * Math.min(12, Math.max(0, t - f(62)))).add(v(-0.06, 0, 0.18)), { in: 2 }).pose(f(56), { bend: 10, hp: -10, hy: -20 }, 3).look(f(63), 'kesal.1', 2).look(f(68), 'bosan.1', 2); cue(f(58), 'tepuk', 0.8);
});
wear('benny', () => pie({ fill: false }), (t) => { const a = t - clean; return t >= thrown.hit && a < 14 ? { p: v(0, -0.03 - 0.34 * ease(9, 14, a) ** 1.6, 0.215 + 0.03 * ease(9, 14, a)), e: [-1.45 - 0.5 * ease(9, 14, a), 0, 0.12] } : null; });
wear('benny', creamFace, (t) => { const a = t - clean; return t >= thrown.hit && a < 36 ? { p: v(0, 0, 0), s: a < 25 ? 1 : [1 - 0.12 * ease(25, 36, a), 1 - 0.55 * ease(28, 36, a), 1 - 0.3 * ease(25, 36, a)] } : null; });

/* ═════════ Lempar dua: wig ═════════ */
const hair = { hook: 0, back: 0, land: 0, off: 0, horse: 0, love: 0, doc: 0 };
const wigPath = { up: null as null | ((t: number) => T.Vector3), away: null as null | ((t: number) => T.Vector3) };
/** Kepala Dusty, tempat wig mendarat. */
export const HORSE_CROWN: V3 = [5.9, 2.18, 0.0];
/** Rosa bernyanyi dulu, baru Jack melempar tepat di kata PASTI. */
const SURE = beat(word('j_pasti', 2)), SING = beat(2.75), HIT = 17, REVEAL = 50, [loveAt, itsMeAt, sweetAt, slapAt, afterLove] = queue(REVEAL + 13, ['b_cantik', 4], ['j_iniaku', 6], ['b_merdu', 5], ['j_akujack', 0]), OFF = afterLove - 2, WIG = OFF + 24;
const wigSet = (t: number) => inSet(t < hair.off ? J.part('crown', t) : wigPath.away!(Math.min(t, hair.horse)));
show.shot('lempar wig', WIG, {
  fstop: 8, wait: [[1, S(SING + SURE - 12)], [27.5, secs('r_dingin') - 0.25], [34, 0.75]],
  // Mengikuti Rosa berjalan. Wignya lenyap, kameranya tetap menatap Rosa. Baru sesudah itu berputar mencari siapa yang memakainya.
  cam: [{ f: 0, eye: [3.4, 2.3, 6.3], at: calm(head(R), 6, [-0.6, 0.1, -0.2]), mm: 46, via: 'line' }, { f: 1, add: 14, eye: [3.35, 2.32, 6.3], at: calm(head(R), 6, [-0.9, 0.2, -0.3]), mm: 44, via: 'soft' }, { f: 1, add: 40, eye: [3.2, 2.36, 6.4], at: [2.0, 2.0, 0.6], mm: 40, via: 'line' }, { f: 13, eye: [3.1, 2.34, 6.1], at: [2.05, 1.98, 0.8], mm: 41, via: 'soft' }, { f: 21, eye: [3.1, 2.1, 5.4], at: calm(head(R), 5, [-0.05, -0.12, 0]), mm: 58, via: 'line' }, { f: 32, eye: [3.05, 1.96, 4.9], at: calm(head(R), 5, [0, -0.14, 0]), mm: 64, via: 'line' }, { f: 41, eye: [3.02, 1.9, 4.6], at: calm(head(R), 5, [0, -0.12, 0]), mm: 68, via: 'soft' }, { f: REVEAL + 2, eye: [2.4, 2.36, 3.9], at: [0.36, 2.24, 0], mm: 45, via: 'line' }, { f: REVEAL + 9, eye: [2.25, 2.34, 3.75], at: [0.32, 2.24, 0], mm: 46 }, { f: loveAt + 8, eye: [1.75, 2.36, 3.3], at: [0.16, 2.3, 0.2], mm: 62, via: 'line' }, { f: itsMeAt - 5, eye: [1.65, 2.35, 3.2], at: [0.15, 2.29, 0.2], mm: 64 }, { f: itsMeAt + 6, at: [0.64, 2.36, 0.05], mm: 62, via: 'line' }, { f: sweetAt - 3, eye: [1.7, 2.35, 3.15], at: [0.64, 2.34, 0.05], mm: 64 }, { f: sweetAt + 9, eye: [2.2, 2.34, 3.6], at: [0.36, 2.23, 0], mm: 47, via: 'line' }, { f: slapAt - 3, eye: [2.15, 2.34, 3.5], at: [0.36, 2.23, 0], mm: 48 }, { f: slapAt + 8, eye: [2.25, 2.34, 3.6], at: [0.3, 2.2, 0], mm: 44, via: 'line' }, { f: OFF - 1, mm: 44, via: 'soft' }, { f: OFF + 9, eye: [4.6, 2.5, 4.6], at: calm(wigSet, 2), mm: 44, via: 'line' }, { f: WIG - 2, eye: [8.1, 2.42, 3.3], at: calm(wigSet, 2, [0.25, -0.2, 0]), mm: 40, via: 'out' }],
}, (f) => {
  const w2 = whirl(f(1) + SING + SURE - 30, f(12), 3.2);
  J.pose(f(-0.5), { ...flat, x: 0.86, z: 0.06, yaw: 74, hip: 0.95, stag: 0.1, L: [0.3, -0.5, 0.4] }, 1, 'cut').look(f(-0.5), 'marah.1', 1, {}, 'cut').gaze(f(-0.5), keyPoint, 0.2, 0.1);
  B.pose(f(-0.5), { ...flat, x: 0.12, z: 0.3, yaw: 58, hip: 0.94, A: [-0.05, -0.62, 0.35] }, 1, 'cut').look(f(-0.5), 'senang.5', 1, {}, 'cut').gaze(f(-0.5), keyPoint, 0.2, 0.1).gaze(f(1) + 8, head(R), 0.3, 4).look(f(1) + 10, 'kagum.1', 2).fidget(f(1), f(12), 1);
  J.pin('R', f(-0.5), f(12), swingHand(w2), { in: 1, out: 0.5, stretch: 1.4 }).look(f(1) + 12, 'silau.2', 2).look(f(1) + SING, 'marah.2', 2).look(f(6), 'ngeden.3', 1.5); for (let i = 0; i < 5; i++) cue(f(12) - 24 + i * 5, 'wus', 0.3 + i * 0.1);
  // Rosa lewat sambil bernyanyi, memamerkan rambutnya.
  const go = f(0), walk = f(25) - go, sway = f(20) - go;
  R.pose(f(-0.5), { ...flat, x: 5.7, z: 2.35, yaw: -78, hip: 0.97, L: [0.3, -0.55, 0.3], R: [0.1, 0.1, 0.38], re: -20, hp: 10 }, 1, 'cut').look(f(-0.5), 'lega.2', 1, {}, 'cut').pose(f(-0.5), { x: 2.55, z: 2.05 }, walk, 'line').layer('hr', f(-0.5), f(28), (t) => 7 * Math.sin(t * 0.3)).layer('ox', f(-0.5), f(40), (t) => 0.03 * Math.sin(t * 0.42)).layer('ly', go, go + sway, (t) => 0.12 * Math.max(0, Math.sin(t * 0.25)));
  say(f(0) + 1, 'r_lala', { nod: 1.2 }); say(f(13) - SURE, 'j_pasti', { nod: 0.5 }); R.look(f(0) + 14, 'cinta.1', 2.5).look(f(0) + 34, 'senang.1', 2.5);
  hair.hook = f(HIT); hair.back = f(20); hair.land = f(27); hair.off = f(OFF); hair.horse = f(WIG - 1);
  const onRosa = (t: number) => R.part('crown', t).add(v(0, 0.16, 0)), onJack = (t: number) => J.part('crown', t).add(v(0, 0.02, 0));
  wigPath.up = (t) => { const u = Math.min(1, (t - f(20)) / 7), a = onRosa(f(20)), b = onJack(f(27)); return a.lerp(b, u ** 1.3).add(v(0, 0.75 * 4 * u * (1 - u) * 0.6, 0)); };
  const before = hook;
  hook = (t) => (t < f(0) ? before(t) : t < f(12) ? swingHook(w2)(t) : t < f(HIT) ? mix(swingHook(w2)(f(12)), onRosa(f(HIT)), ease(f(12), f(HIT), t)).add(v(0, 0.2 * Math.sin(Math.PI * ease(f(12), f(HIT), t)), 0)) : t < f(20) ? onRosa(t) : wigPath.up!(Math.min(t, f(27))));
  J.pose(f(11), { R: [0.2, 0.75, -0.4], bend: -8, lean: -5 }, 1.5).pose(f(13), { R: [0.05, 0.08, 1.12], bend: 14, lean: 10, twist: 24 }, 2, 'slam').look(f(13), 'marah.3', 1).look(f(17), 'licik.3', 1.5); cue(f(13), 'wus', 1); cue(f(17), 'cekrek', 0.8);
  J.pose(f(20), { x: 0.6, R: [0.35, -0.2, -0.35], bend: -8, lean: -14, twist: -26 }, 2.5).look(f(20), 'ngeden.1', 1); cue(f(20), 'karet balik', 1); cue(f(20), 'pop', 0.7);
  // Rosa tetap jalan anggun, kepalanya terasa dingin. Raba, raba, menjerit.
  R.look(f(24), 'sadar.3', 2).pose(f(24), { hr: 0, hp: 0, yaw: 4 }, 5); say(f(25), 'r_dingin'); R.gaze(f(27.6), [4.2, 4, 1], 0.1, 3).look(f(27.6), 'bingung.2', 2).pose(f(27.6), { L: [0.1, 0.72, 0.3] }, 5).kick(f(27.6) + 8, 'ly', 0.08, 6, 5).kick(f(27.6) + 15, 'ly', 0.09, 6, 5).look(f(30), 'sadar.1', 1.5);
  R.gaze(f(32), null).look(f(32), 'teriak.2', 1.5).pose(f(32), { A: [0.05, 0.42, 0.3], le: 40, re: 40, hip: 0.92, hsq: 0.1, yaw: 12 }, 2.4, 'pop').tremble(f(32), f(46), 1.2); say(f(32), 'r_rambut', { nod: 0 });
  R.pose(f(REVEAL + 8), { yaw: 80 }, 4).pose(f(REVEAL + 12), { x: 9.5, z: 3.4 }, 70, 'line').look(f(REVEAL + 8), 'sakit.1', 2);
  // Wig mendarat di Jack.
  J.pose(f(27), { ...flat, x: 0.62, yaw: 44, hsq: -0.12, hip: 0.9, L: [0.3, -0.75, 0.25], R: [0.3, -0.75, 0.25] }, 1.5, 'slam').pose(f(29), { hsq: 0, hip: 0.96 }, 3, 'pop').look(f(27), 'telan.1', 1).look(f(34), 'bingung.2', 2); cue(f(27), 'plup', 0.8);
  J.gaze(f(REVEAL - 2), [0.6, 4, 1.2], 0, 2).pose(f(REVEAL - 2), { hy: 20, hr: 8 }, 4).look(f(REVEAL - 1), 'selidik.2', 2).pose(f(REVEAL + 5), { hy: -20, hr: -8, L: [0.1, 0.5, 0.3] }, 5).look(f(REVEAL + 6), 'bingung.1', 2).gaze(f(loveAt + 6), head(B), 0.3, 3).pose(f(loveAt + 6), { hy: -30, hr: 0, L: [0.3, -0.75, 0.25] }, 6).look(f(loveAt + 8), 'selidik.3', 2.5).look(f(loveAt + 28), 'sadar.3', 2).look(f(loveAt + 40), 'bosan.1', 3);
  // Benny jatuh cinta.
  B.gaze(f(REVEAL - 6), head(J), 0.3, 2).look(f(REVEAL - 6), 'sadar.1', 2).pose(f(REVEAL - 6), { yaw: 56, x: 0.02 }, 6); const swoon = f(REVEAL + 7);
  B.look(swoon, 'cinta.1', 2.5).pose(swoon, { yaw: 58, A: [-0.12, 0.05, 0.4], hr: 14, hip: 0.97 }, 5).kick(swoon + 3, 'hr', 6, 2.4, 14); cue(swoon, 'cinta', 0.9);
  say(f(loveAt), 'b_cantik', { nod: 0.8 }); B.layer('hr', f(loveAt), f(sweetAt), (t) => 5 * Math.sin(t * 0.16)).layer('ox', f(loveAt), f(sweetAt), (t) => 0.025 * Math.sin(t * 0.16));
  say(f(itsMeAt), 'j_iniaku', { nod: 0.5 }); J.look(f(on(itsMeAt, 'j_iniaku', 2)), 'kesal.1', 2).pose(f(on(itsMeAt, 'j_iniaku', 2)), { hp: -8, R: [-0.05, -0.05, 0.42] }, 4); B.blink(f(itsMeAt + 12), 3).look(f(itsMeAt + 24), 'manis.1', 2.5);
  // Bersandar, memonyongkan bibir.
  say(f(sweetAt), 'b_merdu'); B.look(f(sweetAt), 'cinta.1', 2); const lean = f(on(sweetAt, 'b_merdu', 2));
  B.pose(lean, { RF: [0.02, -0.55, -0.6], lean: 9, bend: 10, hp: 6, x: 0.2 }, 9, 'soft').look(f(slapAt - 6), 'cinta.1', 2, { mouthW: 0.1, mouthOpen: 0.2, mouthRound: 1, eyeOpen: 0.05, lidL: 0, lidR: 0 }); cue(f(slapAt - 5), 'cup', 0.6);
  J.look(lean, 'sadar.3', 1.5).pose(lean, { hy: -30, hr: 0, hp: 0, R: [0.3, -0.75, 0.25] }, 3).look(lean + 8, 'jijik.1', 1.5).pose(lean + 8, { lean: -8, bend: -6 }, 4);
  // Telapak Jack mendarat di mukanya.
  J.pin('L', f(slapAt - 1), f(slapAt + 13), (t) => B.part('head', t, [0, -0.02, 0.2]), { in: 1.6, out: 2, space: 'world', stretch: 1.2 }).look(f(slapAt), 'marah.3', 1.2); say(f(slapAt), 'j_akujack', { nod: 0.4 });
  B.plant(f(slapAt), 2).pose(f(slapAt), { hsq: -0.2, lean: -14, hp: 14, bend: -8, A: [0.6, 0.2, 0.3], x: 0.0 }, 1.8, 'pop').look(f(slapAt), 'sakit.5', 1.2); cue(f(slapAt), 'tepuk', 1);
  // Dicabut, dilempar keluar. Dapat pemilik baru.
  J.pin('R', f(OFF - 8), f(OFF + 1), (t) => J.part('crown', t).add(v(0, 0.2, 0.05)), { in: 3, out: 0, space: 'world', stretch: 1.3 }).pose(f(OFF), { R: [0.1, 0.3, 1.1], L: [0.3, -0.6, 0.3], twist: 28, bend: 12, lean: 6, hy: 0, yaw: 66 }, 2, 'slam').gaze(f(OFF - 2), null).look(f(OFF), 'marah.3', 1.5); cue(f(OFF), 'wus', 0.9);
  wigPath.away = arc(world(v(1.0, 2.6, 0.2), f(OFF)), world(v(...HORSE_CROWN), f(WIG - 1)), f(OFF), f(WIG - 1), 1.3);
  B.pose(f(slapAt + 14), { hsq: 0, lean: 0, hp: 0, bend: 0, A: [0.2, -0.8, 0.2] }, 4).look(f(slapAt + 13), 'sedih.2', 2).gaze(f(OFF + 1), (t) => local(wigPath.away!(Math.min(t, f(WIG - 1))), t), 0.5, 2);
  J.pose(f(OFF + 8), { ...flat, x: 0.62, yaw: 60, bend: 4 }, 4).rest(f(OFF + 8), 4).look(f(OFF + 8), 'kesal.3', 2).gaze(f(OFF + 6), (t) => local(wigPath.away!(Math.min(t, f(WIG - 1))), t), 0.4, 2);
  M.pose(f(-0.5), { x: 40 }, 1, 'cut'); hair.love = swoon;
});
/* ═════════ Nyonya cantik ═════════ */
const [wooAt, horseAt, docEnd] = queue(27, ['d_wahai', 13], ['d_kuda', 4]), LADY = docEnd + 12;
show.shot('nyonya cantik', LADY, { join: true, near: true, fstop: 5.6, cam: [{ f: 4, eye: [8.7, 2.42, 2.9], at: [6.15, 1.95, -0.2], mm: 38, via: 'line' }, { f: wooAt, eye: [8.75, 2.32, 2.6], at: [6.15, 1.88, -0.35], mm: 41, via: 'line' }, { f: horseAt - 4, eye: [8.65, 2.26, 2.4], at: [6.15, 1.88, -0.4], mm: 43, via: 'line' }, { f: LADY, eye: [8.7, 2.28, 2.5], at: [6.3, 1.88, -0.5], mm: 41 }] }, (f) => {
  R.pose(f(-0.5), { x: 60 }, 1, 'cut'); cue(f(0), 'plup', 1);
  // Wig mendarat di Dusty. Doc lewat, terpesona, mengangkat topi dan membungkuk.
  D.pose(f(-0.5), { ...flat, x: 8.4, z: -2.0, y: 0, yaw: -80, hip: 0.96, hy: 0, hp: 0, A: [0.2, -0.85, 0.1] }, 1, 'cut').look(f(-0.5), 'tiup.1', 1, {}, 'cut').pose(f(0), { x: 6.42, z: -1.25 }, 19, 'line'); cue(f(1), 'siul moe', 0.5);
  D.look(f(17), 'sadar.3', 1.5).gaze(f(16), [6.0, 2.15, 0], 0.4, 2).pose(f(19), { yaw: -14, hip: 0.985, hsq: 0.06 }, 4, 'pop').look(f(21), 'cinta.1', 2).pose(f(22), { R: [-0.02, 0.62, 0.3], hsq: 0 }, 4); cue(f(21), 'cinta', 0.9); hair.doc = f(21);
  // Wahai, Nona. Topi diangkat, badan membungkuk dalam-dalam.
  say(f(wooAt), 'd_wahai', { nod: 0.8 }); D.pose(f(wooAt), { hat: 0.24, R: [0.12, 0.78, 0.4] }, 3, 'pop').look(f(wooAt + 4), 'manis.2', 2).pose(f(on(wooAt, 'd_wahai', 1)), { L: [0.1, 0.05, 0.42], hr: 8 }, 4).look(f(on(wooAt, 'd_wahai', 1)), 'cinta.1', 2).pose(f(on(wooAt, 'd_wahai', 2)), { bend: 26, hp: 8, L: [0.15, -0.35, -0.3], hr: 0 }, 5).look(f(on(wooAt, 'd_wahai', 2) + 5), 'manis.2', 2);
  D.pin('R', f(wooAt - 5), f(horseAt + 13), (t) => D.part('head', t, [-0.2, 0.12 + D.body.ch.hat.at(t), 0.05]), { in: 3, out: 4, space: 'world', stretch: 1.3 });
  // Prrrt. Ternyata kuda.
  const prr = f(horseAt - 10); cue(prr, 'prrt', 1); bursts.add('drop', prr + 1, world(v(6.4, 1.9, -0.25), 0), { n: 18, size: 0.024, speed: 0.9, dir: [0.5, 0.2, -2.0] });
  D.look(prr + 2, 'sakit.5', 1).pose(prr + 2, { bend: -6, lean: -6, hp: 14 }, 2.4, 'slam').look(prr + 7, 'sadar.1', 1.3).pose(prr + 7, { bend: 0, lean: 0, hp: 0, hsq: 0.08 }, 2.4, 'pop');
  say(f(horseAt), 'd_kuda', { nod: 0.4 }); D.look(f(horseAt + 9), 'malu.1', 1.5).pose(f(horseAt + 9), { hat: 0, hsq: -0.04, R: [0.1, 0.55, 0.3], hr: -8 }, 3).blink(f(horseAt + 14), 3).pose(f(docEnd), { yaw: 95, R: [0.2, -0.6, 0.3], hr: 0 }, 5).pose(f(docEnd + 2), { x: 7.7 }, 11, 'line'); cue(f(horseAt + 20), 'cekikik', 0.4);
});
for (let i = 0; i < 9; i++) prop(() => heart(), (t) => { const at = hair.doc + i * 5, a = t - at, u = a / 22; if (u < 0 || u > 1) return null; return { p: D.part('crown', at).add(v(0.1 * Math.sin(a * 0.3 + i), 0.25 + u * 0.5, 0.08 * (i % 2))), s: 0.055 * Math.min(1, u * 5) * (u > 0.75 ? (1 - u) * 4 : 1), e: [0, 0.6, 0.2 * Math.sin(a * 0.4)] }; });
export { hair };
const inWig = (t: number) => t >= show.shotAt(hair.hook).from;
rope(show.shotAt(hair.hook).from, hair.land, (t) => J.part('R', t), (t) => hook(t), { sag: (t) => (t > hair.back ? 0.08 : 0) });
prop(clip, (t) => (inWig(t) && t < hair.hook ? { p: hook(t), e: [0, 0, t] } : null));
prop(wig, (t) => (t >= hair.back && t < hair.land ? { p: wigPath.up!(t), e: [0.4 * Math.sin(t * 0.5), t * 0.3, 0.5 * Math.sin(t * 0.7)], s: 0.95 } : t >= hair.off && t < hair.horse ? { p: wigPath.away!(t), e: [t * 0.42, 0, t * 0.3], s: 0.95 } : null));
wear('rosa', wig, (t) => (t < hair.back ? { p: v(0, 0, 0) } : null));
wear('jack', wig, (t) => { const u = t - hair.land; return u >= 0 && t < hair.off ? { p: v(0, 0.13 + 0.05 * Math.exp(-u / 3) * Math.cos(u * 1.4), -0.01), e: [0.1 * Math.exp(-u / 4) * Math.sin(u), 0, 0], s: [1.04, 1 - 0.2 * Math.exp(-u / 2), 1.04] } : null; });
for (let i = 0; i < 14; i++) prop(() => heart(), (t) => { const a = t - (hair.love + i * 5), u = a / 24; if (u < 0 || u > 1) return null; const p = B.headAt(hair.love + i * 5, 0.2); return { p: world(p.add(v(0.08 * Math.sin(a * 0.3 + i) + 0.05 * (i % 3), u * 0.55, 0.06 * (i % 2))), t), s: 0.055 * Math.min(1, u * 5) * (u > 0.75 ? (1 - u) * 4 : 1), e: [0, 0.4, 0.2 * Math.sin(a * 0.4)] }; });

D.pose(show.length - 0.5, { x: 60 }, 1, 'cut');
/* ═════════ Lempar tiga: kuncinya ═════════ */
const pull = { hook: 0, from: 0, snap: 0 };
const keyRing = (t: number) => world(keyEnd(t), t);
// Fokus, putar, lempar. Kamera berputar bersama pengaitnya ke pinggang Walt: CEKREK. Lalu kembali ke muka Jack.
const GO = 2 + beat(secs('j_fokus')), LET = GO + 13, HOOK = LET + 6, GOT = HOOK + 16, YES = on(GOT, 'j_kena2', 2), CALL = on(GOT, 'j_kena2', 3), CHEER = GOT + beat(secs('j_kena2')) - 5, PULL = CHEER + beat(secs('b_hore')) + 3, HEAVE = [PULL, on(PULL, 'j_terus', 1), on(PULL, 'j_terus', 2) + 2, PULL + 44], HOLD = PULL + 58;
/** Pinggang Walt dari samping: di sinilah kuncinya paling jelas. */
const KEYCAM = { eye: [2.25, 1.98, 3.2] as V3, at: [1.98, 1.62, 0.08] as V3, mm: 80 };
show.shot('kena kuncinya', HOLD, { fstop: 8, tempo: [[LET, HOOK, 1.6]], cam: [{ f: 0, eye: [2.7, 2.36, 4.3], at: [0.92, 2.12, 0], mm: 46, via: 'line' }, { f: GO, eye: [2.6, 2.36, 4.3], at: [1.05, 2.12, 0], mm: 44 }, { f: LET - 1, eye: [2.6, 2.34, 4.2], at: [1.25, 2.12, 0], mm: 43, via: 'soft' }, { f: HOOK, ...KEYCAM, via: 'line' }, { f: HOOK + 11, mm: 86 }, { f: GOT + 2, eye: [2.3, 2.3, 3.6], at: [0.84, 2.22, 0.02], mm: 62, via: 'line' }, { f: YES - 2, eye: [2.25, 2.3, 3.4], at: [0.86, 2.22, 0.02], mm: 64, via: 'soft' }, { f: CALL + 2, eye: [2.3, 2.3, 4.2], at: [0.6, 2.1, 0], mm: 44, via: 'line' }, { f: PULL - 2, eye: [2.25, 2.28, 4.2], at: [0.66, 2.08, 0], mm: 44 }, { f: HEAVE[1], eye: [1.9, 2.26, 4.7], at: [0.8, 1.98, 0], mm: 40, via: 'line' }, { f: HOLD, eye: [1.4, 2.2, 4.3], at: [0.35, 1.95, 0], mm: 42, via: 'line' }] }, (f) => {
  const w3 = whirl(f(GO - 3), f(LET), 2.8);
  J.pose(f(-0.5), { ...flat, x: 0.88, z: 0.06, yaw: 66, hip: 0.94, stag: 0.1, L: [0.3, -0.5, 0.4], R: [0.02, 0.18, 0.75] }, 1, 'cut').look(f(-0.5), 'silau.2', 1, {}, 'cut').gaze(f(-0.5), keyPoint, 0.2, 0.1);
  B.pose(f(-0.5), { ...flat, x: 0.05, z: 0.3, yaw: 58, hip: 0.9, A: [-0.12, 0.42, 0.3], le: 30, re: 30, hy: 0 }, 1, 'cut').look(f(-0.5), 'takut.4', 1, {}, 'cut').gaze(f(-0.5), keyPoint, 0.2, 0.1).fidget(f(0), f(LET), 1.2);
  // Napas dalam. Fokus.
  say(f(1), 'j_fokus', { nod: 0.4 }); J.pose(f(1), { sq: 0.03, hp: 6, hip: 0.97 }, 6, 'soft').pose(f(on(1, 'j_fokus', 1)), { sq: 0, hp: -4, hip: 0.92, bend: 6 }, 5).look(f(on(1, 'j_fokus', 1)), 'selidik.3', 2);
  J.pin('R', f(GO - 4), f(LET), swingHand(w3), { in: 2, out: 0.5, stretch: 1.4 }).look(f(GO + 2), 'marah.2', 1.5); for (let i = 0; i < 4; i++) cue(f(GO + i * 3.4), 'wus', 0.35 + i * 0.12);
  pull.hook = f(HOOK); pull.from = f(PULL - 1); pull.snap = f(HOLD) + 400;
  const before = hook;
  hook = (t) => (t < f(0) ? before(t) : t < f(LET) ? swingHook(w3)(t) : t < f(HOOK) ? mix(swingHook(w3)(f(LET)), keyRing(f(HOOK)), ease(f(LET), f(HOOK), t)).add(v(0, 0.3 * Math.sin(Math.PI * ease(f(LET), f(HOOK), t)), 0)) : keyRing(t));
  J.pose(f(LET - 1), { R: [0.2, 0.75, -0.4], bend: -8, lean: -5 }, 1.5).pose(f(LET + 1), { R: [0.05, -0.05, 1.12], bend: 14, lean: 10, twist: 24 }, 2, 'slam').look(f(LET + 1), 'ngeden.1', 1); cue(f(LET + 1), 'wus', 1);
  swing.kick(f(HOOK), 34, 2, 16); tug.to(f(HOOK), 0.55, 1.5, 'pop'); cue(f(HOOK), 'ting', 1); cue(f(HOOK), 'cekrek', 1);
  H.pose(f(HOOK + 1), { lid: 0.5, up: 0.5, N: [0, 0.05, 0], hp: -20 }, 3).gaze(f(HOOK + 1), keyPoint);
  // Kena...? KENA! Tidak percaya, lalu percaya, lalu memanggil Benny.
  J.look(f(HOOK + 2), 'sadar.3', 1.2).pose(f(HOOK + 3), { hsq: 0.08, lean: 4, hy: -10, twist: 0, bend: 4 }, 3, 'pop'); say(f(GOT), 'j_kena2'); J.blink(f(GOT + 10), 2).blink(f(GOT + 15), 2).look(f(GOT + 6), 'selidik.1', 2);
  J.look(f(YES), 'senang.3', 1.5).pose(f(YES), { L: [0.3, 0.9, 0.2], hsq: 0.06, hip: 0.99 }, 2.5, 'pop').kick(f(YES + 5), 'hip', -0.05, 5, 6).pose(f(CALL - 2), { hy: -52, L: [0.4, 0.3, 0.5] }, 3).gaze(f(CALL - 2), head(B), 0, 2);
  B.look(f(HOOK + 4), 'selidik.2', 1.5).pose(f(HOOK + 4), { A: [0.3, 0.5, 0.3] }, 2).look(f(YES + 2), 'sadar.1', 1.5).gaze(f(CALL), head(J), 0.3, 2);
  say(f(CHEER), 'b_hore', { nod: 0 }); B.look(f(CHEER), 'senang.3', 1.5).pose(f(CHEER), { A: [0.45, 0.95, 0.1], hip: 1 }, 2, 'pop').hop(f(CHEER), 7, 0.18).hop(f(CHEER + 8), 7, 0.18).hop(f(CHEER + 16), 6, 0.13);
  J.gaze(f(CHEER + 8), keyPoint, 0.1, 2).pose(f(PULL - 7), { hy: 0, hsq: 0, L: [0.08, -0.1, 0.8] }, 4);
  // Tarik! Terus! Tangan ganti tangan, mundur melintasi kandang.
  say(f(PULL), 'j_terus', { nod: 0.4 }); J.look(f(PULL), 'ngeden.2', 1.5);
  HEAVE.forEach((n, i) => {
    tug.to(f(n + 3), 0.75 + 0.09 * i, 2, 'pop');
    J.pose(f(n), { lean: -2, bend: 12, hip: 0.86, x: 0.8 - i * 0.3, yaw: 82, twist: i % 2 ? 26 : -26, [i % 2 ? 'L' : 'R']: [0.02, 0.0, 1.0], [i % 2 ? 'R' : 'L']: [0.1, -0.25, 0.35] }, 4).pose(f(n + 5), { lean: -18 - 2 * i, bend: -4, x: 0.6 - i * 0.3, twist: 0, [i % 2 ? 'L' : 'R']: [0.05, -0.12, 0.42] }, 4).look(f(n + 4), ['ngeden.1', 'ngeden.4', 'ngeden.2', 'ngeden.5'][i], 1.5);
    cue(f(n + 4), 'karet tarik', 0.6 + 0.12 * i);
  });
  // Benny memeluk pinggangnya dan ikut menarik.
  const grab = PULL + 28; B.look(f(PULL + 2), 'marah.2', 2).pose(f(PULL - 4), { x: -0.5, z: 0.32, yaw: 78, hip: 0.88, A: [0.1, -0.3, 0.7] }, 14, 'soft').look(f(grab), 'ngeden.1', 2).pose(f(grab), { lean: -7, x: -0.66 }, 6).pose(f(HEAVE[3] + 4), { lean: -9, x: -0.85 }, 6); say(f(grab + 3), 'b_pegang', { nod: 0.5 });
  B.pin('L', f(grab - 2), f(HOLD), (t) => J.part('pelvis', t, [0.13, 0.2, 0.04]), { in: 4, out: 0, space: 'world' }).pin('R', f(grab - 2), f(HOLD), (t) => J.part('pelvis', t, [-0.11, 0.2, 0.08]), { in: 4, out: 0, space: 'world' });
  for (const n of HEAVE) W.kick(f(n + 4), 'bend', -8, 3, 6).kick(f(n + 4), 'hat', 0.03, 4, 5);
  W.pose(f(HEAVE[2]), { bend: -18, hp: -10 }, 7); W.look(f(HEAVE[2] + 3), 'bingung.3', 3, { eyeOpen: 0.03, lidL: 0, lidR: 0 }).look(f(HOLD - 4), 'tidur.1', 3);
});
const hands = (t: number) => J.part('R', t).lerp(J.part('L', t), 0.5);

/* ═════════ Melar ═════════ */
// Dua orang sudah mentok. Karetnya makin tipis, tangannya makin licin.
const [noAt, slipAt, whyAt, butterAt, ohohAt, snapAt] = queue(6, ['j_lepas', 3], ['b_licin', 2], ['j_licin', 4], ['b_mentega', 5], ['j_ohoh', 1]), SNAP = snapAt + 9;
/** Tangan Benny melorot dari pinggang Jack, meter. */
const slide = new Channel(0);
show.shot('melar', SNAP, { join: true, fstop: 5.6, cam: [{ f: 8, eye: [1.05, 1.96, 3.1], at: [-0.38, 2.02, 0.05], mm: 44, via: 'line' }, { f: slipAt - 4, eye: [0.95, 1.96, 3.0], at: [-0.4, 2.03, 0.05], mm: 45 },
  // Turun ke tangan yang berkilat mentega, naik ke muka Benny, lalu ke Jack yang menoleh.
  { f: slipAt + 9, eye: [0.35, 2.02, 2.75], at: [-0.72, 2.06, 0.1], mm: 58, via: 'line' }, { f: on(slipAt, 'b_licin', 2) - 5, eye: [0.3, 2.0, 2.65], at: [-0.7, 2.04, 0.1], mm: 60 }, { f: whyAt + 3, eye: [0.6, 2.04, 2.9], at: [-0.52, 2.12, 0.1], mm: 52, via: 'line' }, { f: butterAt - 3, mm: 53 }, { f: butterAt + 8, eye: [0.35, 2.06, 2.9], at: [-0.68, 2.16, 0.15], mm: 60, via: 'line' }, { f: ohohAt - 2, mm: 61 }, { f: ohohAt + 9, eye: [0.8, 2.0, 3.0], at: [-0.5, 2.06, 0.05], mm: 47, via: 'line' }, { f: SNAP, eye: [0.7, 2.0, 2.8], mm: 48 }] }, (f) => {
  J.pose(f(0), { ...flat, x: -0.3, z: 0.06, yaw: 74, hip: 0.8, lean: -25, bend: -2, hp: 12, stag: 0.16, stance: 0.13, L: [-0.12, -0.5, 0.74], R: [-0.12, -0.46, 0.6] }, 5, 'soft').gaze(f(0), keyPoint, 0, 2).tremble(f(0), f(SNAP), 1.2);
  B.pose(f(0), { ...flat, x: -0.85, z: 0.36, yaw: 66, hip: 0.84, lean: -9, bend: 0, hp: 4, hr: 10, stance: 0.13, stag: -0.1 }, 5, 'soft').gaze(f(0), null).tremble(f(0), f(SNAP), 1.1);
  const grip = (s: number) => (t: number) => J.part('pelvis', t, [s * 0.13, 0.2 - slide.at(t), 0.06 - 0.3 * slide.at(t)]);
  B.pin('L', f(-0.01), f(SNAP), grip(1), { in: 0, out: 0, space: 'world' }).pin('R', f(-0.01), f(SNAP), grip(-1), { in: 0, out: 0, space: 'world' });
  // Kaki selip sejengkal demi sejengkal, karetnya berderit.
  for (const n of [4, 20, 46, 66, 98, 132, 160]) if (n < SNAP - 8) { J.pose(f(n), { ox: 0, oz: 0.02 + n * 0.0006 }, 1.5).kick(f(n), 'x', 0.03, 5, 4); B.kick(f(n + 0.5), 'x', 0.03, 5, 4); cue(f(n), 'decit', 0.55); bursts.add('puff', f(n), world([-0.35, F + 0.03, 0.12], f(n)), { n: 3, size: 0.04, speed: 0.5 }); }
  cue(f(2), 'karet derit', 0.8);
  // Jangan... lepas...
  say(f(noAt), 'j_lepas', { nod: 0.3 }); J.look(f(2), 'ngeden.4', 1.5).look(f(noAt + 14), 'ngeden.1', 1.5).look(f(noAt + 26), 'ngeden.2', 1.5); B.look(f(4), 'ngeden.5', 1.5).look(f(16), 'ngeden.3', 1.5).look(f(slipAt - 6), 'sadar.3', 1.5).gaze(f(slipAt - 8), () => v(-0.55, F + 0.95, 0.15), 0.1, 2);
  // Tanganku... licin...
  say(f(slipAt), 'b_licin', { nod: 0.4 }); slide.to(f(slipAt + 6), 0.05, 3, 'snap'); slide.to(f(slipAt + 18), 0.09, 3, 'snap'); slide.to(f(slipAt + 32), 0.14, 3, 'snap'); for (const n of [6, 18, 32]) { cue(f(slipAt + n), 'licin', 0.8); for (const s of [1, -1]) bursts.add('butter', f(slipAt + n), () => grip(s)(f(slipAt + n)), { n: 3, size: 0.014, speed: 0.4, floor: F + 0.01 }); }
  B.look(f(slipAt + 3), 'takut.1', 2).look(f(slipAt + 26), 'takut.3', 2);
  // Licin? Kok licin?
  J.look(f(whyAt - 7), 'sadar.3', 1.5).pose(f(whyAt - 6), { hy: -72, hp: 6, twist: -16, hr: -6 }, 4).gaze(f(whyAt - 7), head(B), 0, 2); say(f(whyAt), 'j_licin', { nod: 0.6 }); J.look(f(on(whyAt, 'j_licin', 1)), 'marah.1', 1.5); B.gaze(f(whyAt), head(J), 0, 2).look(f(whyAt + 8), 'malu.1', 2).pose(f(whyAt + 4), { hy: -18, hp: 14, hr: 0 }, 3);
  // Jagungnya... pakai mentega.
  say(f(butterAt), 'b_mentega', { nod: 0.4 }); B.look(f(butterAt + 2), 'malu.1', 2).look(f(on(butterAt, 'b_mentega', 1)), 'manis.2', 2).gaze(f(butterAt + 8), [0.2, 3.6, 1.4], 0.1, 3).gaze(f(on(butterAt, 'b_mentega', 1)), head(J), 0, 2); J.look(f(on(butterAt, 'b_mentega', 2)), 'kaku.1', 2).blink(f(on(butterAt, 'b_mentega', 2) + 8), 3); slide.to(f(butterAt + 24), 0.19, 4, 'snap'); cue(f(butterAt + 24), 'licin', 0.7);
  // Oh... oh. Dua-duanya menoleh ke kunci, menelan ludah.
  say(f(ohohAt), 'j_ohoh', { nod: 0.3 }); J.pose(f(ohohAt + 3), { hy: 0, twist: 0, hr: 0, hp: 14 }, 4).gaze(f(ohohAt + 2), keyPoint, 0, 2).look(f(on(ohohAt, 'j_ohoh', 1)), 'takut.3', 1.5); B.pose(f(ohohAt + 6), { hy: 0, hp: 8 }, 4).gaze(f(ohohAt + 5), keyPoint, 0, 2).look(f(ohohAt + 6), 'takut.1', 1.5);
  cue(f(snapAt + 1), 'glek', 0.9); J.kick(f(snapAt + 1), 'hsq', 0.06, 5, 3); B.kick(f(snapAt + 3), 'hsq', 0.06, 5, 3); J.look(f(SNAP - 3), 'takut.2', 1); slide.to(f(SNAP - 2.5), 0.4, 3, 'slam');
});
pull.snap = show.length;
rope(show.shotAt(pull.hook).from, pull.snap + 5, (t) => (t < pull.from ? J.part('R', t) : hands(t)), (t) => hook(t));
prop(clip, (t) => (t >= show.shotAt(pull.hook).from && t < pull.snap + 5 ? { p: hook(t), e: [0, 0, t < pull.hook ? t : 1.4] } : null));

/* ═════════ Gong ═════════ */
const gong = show.length;
const DROP = 24, ZZ = DROP + 22, MOM = ZZ + beat(secs('w_sarapan')) + 5, STARS = MOM + beat(secs('j_ibu')) + 5, WOOZY = STARS + beat(secs('b_bintang')) + 12;
show.shot('gong', WOOZY, { fstop: 8, jolts: [[5, 1.2], [9, 0.8], [DROP + 4, 0.35]], tempo: [[0.6, 4.4, 3.4]], cam: [{ f: 0, eye: [3.9, 2.2, 3.7], at: [0.1, 1.95, 0], mm: 38, via: 'line' }, { f: 4.8, eye: [4.3, 2.26, 3.3], at: [1.0, 2.0, 0], mm: 38, via: 'out' }, { f: DROP - 0.5, eye: [4.0, 2.3, 3.1], at: [1.12, 2.1, 0], mm: 39 }, { f: DROP + 5, eye: [3.8, 2.0, 2.9], at: [1.05, 1.66, 0.05], mm: 40, via: 'out' }, { f: ZZ - 6 }, { f: ZZ + 5, eye: [4.1, 2.05, 2.9], at: [2.42, 2.0, 0.1], mm: 50, via: 'line' }, { f: MOM - 10, mm: 53 }, { f: MOM + 2, eye: [3.3, 1.92, 2.75], at: [0.86, 1.66, 0.05], mm: 46, via: 'line' }, { f: WOOZY, eye: [3.1, 1.88, 2.55], mm: 48 }] }, (f) => {
  // Terbang mendatar, memanjang, lalu GONG.
  say(f(0.7), 'j_waaa', { nod: 0 }); say(f(1.2), 'b_waaa', { nod: 0, gain: 0.9 });
  J.pose(f(-0.5), { ...flat, air: 1, spin: 62, y: F + 0.35, x: -0.5, z: 0.03, yaw: 90, hip: 0.8, sqa: 1, sq: 0.34, A: [0.05, 0.35, 1.05], LF: [0.04, -1.0, -0.1], RF: [0.04, -1.0, 0.05], hp: 50, hy: -20 }, 1, 'cut').look(f(-0.5), 'teriak.2', 1, {}, 'cut').gaze(f(-0.5), null);
  J.pose(f(0), { x: 0.95 }, 5, 'line'); cue(f(0), 'ketapel', 1);
  B.pose(f(-0.5), { ...flat, x: -1.0, z: 0.0, yaw: 84, hip: 0.8, lean: -8, A: [0.1, 0.1, 0.9] }, 1, 'cut').look(f(-0.5), 'takut.1', 1, {}, 'cut').gaze(f(-0.5), head(J), 0, 0.1).pose(f(0.6), { air: 1, spin: 40, y: F + 0.3, x: -0.1, LF: [0.05, -0.95, -0.35], RF: [0.05, -0.95, -0.2], A: [0.2, 0.3, 1.0] }, 5, 'line');
  const hit = f(5), hit2 = f(10); tug.to(f(3), 0, 5, 'flop');
  J.pose(hit, { ...flat, sqa: 0, air: 1, y: F + 0.24, x: 1.12, z: 0.0, yaw: 66, spin: 0, hip: 0.86, sq: 0, hsq: -0.3, A: [1.0, 0.62, 0.12], LF: [0.55, -0.78, 0.02], RF: [0.5, -0.82, 0.02], hp: 0, hy: 0 }, 1, 'slam').look(hit, 'sakit.5', 0.6).pose(f(8), { hsq: -0.08 }, 3, 'flop');
  rock(hit, 2.2); cue(hit, 'gong', 1); bursts.add('star', hit, world([1.35, 2.25, 0.1], hit), { n: 9, size: 0.055, speed: 2.1, up: 2 });
  J.kick(hit, 'hr', 10, 9, 8).kick(hit, 'side', 6, 9, 8);
  B.pose(f(5), { x: 0.72, lean: 24, air: 1, y: F + 0.2, spin: 30, LF: [0.05, -0.9, -0.4], RF: [0.05, -0.9, -0.3], A: [0.3, 0.2, 0.9] }, 5, 'slam').look(f(5), 'teriak.1', 1);
  B.pose(hit2, { ...flat, air: 1, y: F + 0.26, x: 0.93, z: 0.04, yaw: 70, spin: 0, hip: 0.86, hsq: -0.26, A: [0.95, 0.5, 0.35], LF: [0.55, -0.72, 0.3], RF: [0.55, -0.72, 0.3], hy: -30 }, 1, 'slam').look(hit2, 'sakit.2', 0.8).pose(f(13), { hsq: 0 }, 3, 'flop'); J.pose(hit2, { hsq: -0.32 }, 1, 'slam').look(hit2, 'sakit.1', 0.8).pose(f(13), { hsq: -0.04 }, 3, 'flop');
  rock(hit2, 1.4); cue(hit2, 'gong', 0.8); bursts.add('star', hit2, world([1.3, 2.3, 0.2], hit2), { n: 6, size: 0.045, speed: 1.7 });
  J.tremble(f(6), f(DROP - 5), 0.9, 15); B.tremble(f(11), f(DROP - 5), 0.9, 15);
  // Ayam terlonjak, Walt terpental dari bangku, mendarat, tetap tidur.
  H.hop(f(6), 12, 0.42).flap(f(5), f(19), 9, 0.8, 1.1).pose(f(5), { lid: 0.2, brow: 0.6, up: 0.9, beak: 0.7 }, 1.5).pose(f(20), { lid: 0.6, brow: -0.8, beak: 0, up: 0.6 }, 3); cue(f(6), 'petok kaget', 1); bursts.add('feather', f(6), world([1.95, 2.2, -0.3], f(6)), { n: 7, size: 0.045, speed: 0.9 });
  W.hop(f(6), 9, 0.34).pose(f(6), { A: [0.7, 0.2, 0.3] }, 2.5).pose(f(15), { L: [0.12, -0.62, 0.42], R: [0.1, -0.6, 0.44], sq: -0.06 }, 2.5).pose(f(18), { sq: 0 }, 4, 'pop').look(f(18), 'tidur.2', 3).look(f(27), 'tidur.1', 3); cue(f(15), 'duduk', 0.8); swing.kick(f(6), 70, 1.6, 22);
  // Terkelupas dari jeruji: diam sebentar, lalu jatuh sungguhan. BUK. BUK.
  const legsJ = { LF: [0.25, -0.23, 0.92] as V3, RF: [0.32, -0.22, 0.88] as V3 }, legsB = { LF: [0.3, -0.28, 0.86] as V3, RF: [0.3, -0.28, 0.86] as V3 };
  J.look(f(DROP - 5), 'sakit.3', 2).kick(f(DROP - 5), 'hip', 0.02, 4, 4);
  J.pose(f(DROP), { y: F, hip: 0.24, ...legsJ, A: [0.75, 0.75, 0.15], x: 1.0 }, 4.4, 'slam').pose(f(DROP + 4.4), { sq: -0.14, hsq: -0.1, A: [0.45, -0.5, 0.35] }, 1.5, 'slam').pose(f(DROP + 7), { sq: 0, hsq: 0 }, 4, 'pop').look(f(DROP + 4.4), 'sakit.5', 1); cue(f(DROP + 4.4), 'buk', 0.9); rock(f(DROP + 4.4), 0.6); bursts.add('puff', f(DROP + 4.4), world([1.0, F + 0.04, 0.15], f(DROP)), { n: 7, size: 0.08, speed: 0.9 });
  B.pose(f(DROP + 4), { y: F, hip: 0.3, ...legsB, x: 0.52, z: 0.2, A: [0.6, 0.6, 0.4], hy: 0 }, 4.4, 'slam').pose(f(DROP + 8.4), { sq: -0.14, hsq: -0.1, A: [0.45, -0.5, 0.35] }, 1.5, 'slam').pose(f(DROP + 11), { sq: 0, hsq: 0 }, 4, 'pop').look(f(DROP + 8.4), 'sakit.2', 1); cue(f(DROP + 8.4), 'buk', 0.8); rock(f(DROP + 8.4), 0.5); bursts.add('puff', f(DROP + 8.4), world([0.5, F + 0.04, 0.3], f(DROP)), { n: 7, size: 0.08, speed: 0.9 });
  // Kepala berputar, bintang berputar.
  J.pose(f(DROP + 12), { A: [0.3, -0.85, 0.15], bend: 14, hp: -12, hr: 14, air: 0, yaw: 50 }, 5).layer('hr', f(DROP + 14), f(WOOZY), (t) => 9 * Math.sin(t * 0.3)).layer('side', f(DROP + 14), f(WOOZY), (t) => 5 * Math.sin(t * 0.3 + 0.8)).look(f(DROP + 14), 'sakit.4', 2);
  B.pose(f(DROP + 13), { A: [0.3, -0.85, 0.15], bend: 12, hp: -8, hr: -12, air: 0, yaw: 44 }, 5).layer('hr', f(DROP + 15), f(WOOZY), (t) => -9 * Math.sin(t * 0.27)).layer('side', f(DROP + 15), f(WOOZY), (t) => -5 * Math.sin(t * 0.27 + 0.8)).look(f(DROP + 15), 'sakit.3', 2);
  // Walt mengigau: sarapannya sudah siap?
  say(f(ZZ + 2), 'w_sarapan', { nod: 1.4 }); W.look(f(ZZ + 2), 'senang.5', 3, { eyeOpen: 0.02, lidL: 0, lidR: 0 }).pose(f(ZZ + 4), { hp: 4, hr: 8, R: [-0.05, -0.2, 0.42] }, 8, 'soft').pose(f(on(ZZ + 2, 'w_sarapan', 3) + 14), { hp: -28, hr: -3, R: [0.1, -0.6, 0.44] }, 9, 'soft').look(f(MOM), 'tidur.1', 4);
  say(f(MOM), 'j_ibu', { nod: 0.6 }); J.look(f(MOM - 2), 'manis.2', 2).pose(f(MOM), { L: [0.1, 0.1, 0.62] }, 5, 'soft').gaze(f(MOM), [3.2, 2.2, 1.0], 0.15, 3).look(f(MOM + 14), 'sedih.1', 2);
  say(f(STARS), 'b_bintang', { nod: 0.6 }); B.look(f(STARS - 2), 'kagum.1', 2).gaze(f(STARS), (t) => J.headAt(t, 0.45), 0.3, 3).pose(f(STARS + 3), { R: [0.1, 0.55, 0.5] }, 5).look(f(STARS + 24), 'lega.2', 2); J.pose(f(STARS + 4), { L: [0.3, -0.85, 0.15] }, 6);
});
const spinAt = show.find('gong').f(DROP + 9);
wear('jack', dizzyStars, (t) => { const a = t - spinAt; return a > 0 && t < show.find('gong').f(WOOZY) ? { p: v(0, 0.36, 0), e: [0.2, a * 0.22, 0], s: Math.min(1, a / 5) } : null; });
export const flyAway = gong + 5;
rope(flyAway, flyAway + 16, (t) => world(v(2.2 + (t - flyAway) * 0.3, 2.6 + (t - flyAway) * 0.2, -0.4), t), (t) => world(v(2.7 + (t - flyAway) * 0.32, 2.3 + (t - flyAway) * 0.26, -0.3), t), { wave: () => 0.12 });
