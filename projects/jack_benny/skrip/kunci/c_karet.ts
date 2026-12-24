/** Kunci · babak 3: karet suspender Benny jadi pancing. Pai, wig, lalu kuncinya, lalu ketapel. */
import * as T from 'three';
import { corn, creamFace, dizzyStars, heart, pie, wig } from 'rigmo/assets/slapstick';
import { Toy, toon } from 'rigmo/assets/toy';
import type { V3 } from 'rigmo/sim/acting/human';
import { F, arc, benny as B, bursts, cue, doc as D, front, hen as H, jack as J, local, moe as M, prop, rock, ropes, rosa as R, keyEnd, show, swing, tug, v, walt as W, wear, world } from './panggung';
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
const quarter = new T.Quaternion();
/** Tongkol mengikuti dua tangan Benny. */
const cobAt = (t: number) => {
  const l = B.part('L', t), r = B.part('R', t);
  return { p: mix(l, r, 0.5), q: quarter.setFromUnitVectors(v(1, 0, 0), l.sub(r).normalize()).clone() };
};
const clip = () => new Toy(0.003).box(toon(0xf2b632), [0, 0, 0], [0.05, 0.06, 0.016], 0.006).ring(toon(0xb9c0c8), [0, -0.045, 0], 0.024, 0.007).done();
export const rope = (t0: number, t1: number, a: (t: number) => T.Vector3, b: (t: number) => T.Vector3, o: { sag?: (t: number) => number; wave?: (t: number) => number; r?: number } = {}) => ropes.push({ t0, t1, a, b, ...o });

/* ═════════ Ide karet ═════════ */
show.shot('ide karet', 72, { cam: [{ f: 0, eye: [1.0, 1.95, 3.1], at: [-0.5, 1.72, 0.1], mm: 42, via: 'out' }, { f: 46, eye: [0.9, 1.92, 2.7], at: [-0.42, 1.74, 0.1], mm: 42, via: 'soft' }, { f: 72, eye: [1.0, 2.15, 4.0], at: [-0.1, 1.95, 0], mm: 40 }], fstop: 5.6 }, (f) => {
  const sit = { hip: 0.2, bend: 8, LF: [0.2, -0.38, 0.88] as V3, RF: [0.1, -0.3, 0.92] as V3 };
  J.pose(f(-0.5), { ...flat, ...sit, x: -0.12, z: 0.1, yaw: 28, y: F, A: [0.3, -0.85, 0.2] }, 1, 'cut').look(f(-0.5), 'sakit.4', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pose(f(-0.5), { ...flat, ...sit, x: -0.86, z: 0.12, yaw: 34, y: F, hr: -4 }, 1, 'cut').gaze(f(-0.5), [0.4, 4, 3], 0.1, 0.1);
  cob.from = f(-0.5); munch(f(-0.5), f(34));
  // Jack mengusap benjolnya. Bunyi kunyahan. Menoleh pelan-pelan.
  J.pin('L', f(0), f(20), (t) => J.headAt(t, 0.17).add(v(0.02, 0, 0.17)), { in: 2 });
  J.look(f(4), 'marah.4', 2).kick(f(6), 'hp', -5, 6, 4).look(f(11), 'kesal.2', 2).look(f(16), 'kesal.3', 2).pose(f(15), { hy: 34 }, 5, 'soft').gaze(f(14), head(B), 0, 2);
  J.look(f(22), 'selidik.3', 2).gaze(f(21), () => v(-0.8, F + 0.62, 0.2), 0, 2).pose(f(22), { hp: -12, bend: 12 }, 3);
  // Ditarik sedikit, TWANG. Ditarik jauh, TWANG!
  const strap = (t: number) => B.part('chest', t, [0.06, -0.12, 0.13]);
  J.pin('R', f(25), f(34), (t) => mix(strap(t), v(-0.2, F + 0.78, 0.44).applyMatrix4(new T.Matrix4().makeTranslation(-1.5, 0, 1.6)), ease(f(27), f(31), t)), { in: 2, out: 0, space: 'world', stretch: 1.3 });
  J.look(f(27), 'bingung.1', 1.5);
  B.kick(f(34), 'sq', -0.1, 9, 5).kick(f(34), 'hp', 16, 7, 5).kick(f(34), 'ox', 0.04, 9, 5).look(f(34), 'sadar.2', 1.2, { puff: 0.7 }).look(f(39), 'bingung.2', 2, { puff: 0.7 }).gaze(f(38), () => v(-0.8, F + 0.6, 0.4), 0.3, 2); cue(f(34), 'twang', 0.8);
  B.pose(f(34), { L: [0.6, 0.1, 0.4], R: [0.35, -0.5, 0.5] }, 2, 'pop');
  J.look(f(35), 'licik.1', 1.5).gaze(f(36), head(B), 0, 2);
  J.pin('R', f(38), f(49), (t) => mix(strap(t), v(0.42, F + 1.0, 0.5).applyMatrix4(new T.Matrix4().makeTranslation(-1.5, 0, 1.6)), ease(f(40), f(47), t)), { in: 2, out: 0, space: 'world', stretch: 1.7 });
  J.pose(f(41), { bend: -14, twist: -30, hp: 6 }, 5).look(f(42), 'ngeden.3', 2); B.look(f(43), 'takut.1', 2, { puff: 0.7 }).pose(f(42), { bend: 18 }, 4);
  cue(f(41), 'karet tarik', 0.8);
  B.kick(f(49), 'sq', -0.2, 8, 7).kick(f(49), 'hp', 26, 6, 6).kick(f(49), 'ox', 0.07, 8, 6).look(f(49), 'telan.1', 1).look(f(53), 'sakit.3', 1.5).pose(f(49), { bend: -6 }, 2); cue(f(49), 'twang', 1); cue(f(51), 'glek', 0.8);
  // Matanya ke karet, ke kunci. Dapat.
  J.look(f(50), 'licik.4', 1.5).pose(f(50), { bend: 4, twist: 0, hp: 4 }, 3).gaze(f(51), keyPoint, 0.5, 2).look(f(55), 'licik.5', 2).kick(f(55), 'hat', 0.05, 4, 4);
  // Disentak: Jack mundur, Benny berputar seperti gasing sambil terseret berdiri.
  const yank = f(60);
  show.mark('karet lepas', yank);
  J.gaze(f(58), head(B), 0.2, 1.5).pose(f(57), { bend: 16, lean: 6 }, 2.5);
  J.pose(yank, { ...flat, lw: 0, rw: 0, hip: 0.86, x: 0.62, z: 0.05, yaw: -70, lean: -18, A: [0.05, 0.05, 0.7], hy: -10 }, 5).look(yank, 'ngeden.1', 1.5); cue(yank, 'wus', 1);
  B.plant(yank, 3).pose(yank, { hip: 0.94, bend: 0, x: -0.62, z: 0.02, hp: 0, hr: 0, A: [1.0, 0.15, 0.1] }, 4).pose(yank, { turn: -1440 }, 15, 'soft').look(yank, 'teriak.2', 1.5);
  cue(f(61), 'gasing', 1);
});
rope(show.at('karet lepas') - 34, show.at('karet lepas') - 26, (t) => B.part('chest', t, [0.06, -0.12, 0.13]), (t) => J.part('R', t));
rope(show.at('karet lepas') - 22, show.at('karet lepas') - 11, (t) => B.part('chest', t, [0.06, -0.12, 0.13]), (t) => J.part('R', t));
rope(show.at('karet lepas'), show.at('karet lepas') + 14, (t) => B.part('pelvis', t, [0.1, 0.05, 0.1]), (t) => J.part('R', t), { wave: () => 0.03 });
prop(corn, (t) => (t > cob.from && t < cob.from + 38 ? cobAt(t) : null));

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
show.shot('lempar pai', 62, { cam: [{ f: 0, eye: [4.6, 2.5, 4.7], at: [1.55, 2.12, -0.3], mm: 36, via: 'out' }, { f: 30, eye: [4.5, 2.45, 4.5], at: [1.7, 2.15, -0.5], mm: 36, via: 'soft' }, { f: 42, eye: [3.6, 2.4, 4.4], at: [0.7, 2.05, -0.1], mm: 38, via: 'out' }, { f: 62, eye: [3.4, 2.35, 4.2], at: [0.55, 2.05, 0], mm: 38 }], fstop: 8, jolts: [[42, 0.35]] }, (f) => {
  const w1 = whirl(f(3), f(24), 4.5);
  J.pose(f(-0.5), { ...flat, x: 0.86, z: 0.06, yaw: 74, hip: 0.95, stag: 0.1, L: [0.3, -0.5, 0.4], turn: 0 }, 1, 'cut').look(f(-0.5), 'licik.2', 1, {}, 'cut').gaze(f(-0.5), keyPoint, 0.2, 0.1);
  B.pose(f(-0.5), { ...flat, x: -0.25, z: 0.08, yaw: 62, hip: 0.92, L: [-0.05, -0.62, 0.35], R: [-0.05, -0.62, 0.35] }, 1, 'cut').look(f(-0.5), 'sakit.3', 1, {}, 'cut').gaze(f(-0.5), null).layer('hr', f(-0.5), f(12), (t) => 12 * Math.sin(t * 0.7) * (1 - t / 13), { in: 0 });
  J.pin('R', f(0), f(24), swingHand(w1), { in: 2, out: 0.5, stretch: 1.4 });
  J.look(f(8), 'ngeden.3', 2).look(f(16), 'licik.5', 2).layer('hip', f(3), f(24), (t) => 0.025 * Math.sin(t * 0.9)).layer('ox', f(3), f(24), (t) => 0.03 * Math.sin(t * 0.9 + 1));
  for (let i = 0; i < 6; i++) cue(f(5 + i * 3.4), 'wus', 0.35 + i * 0.08);
  // Benny ikut memutar kepala, celananya dipegangi.
  B.look(f(10), 'kagum.1', 2).gaze(f(9), (t) => local(swingHook(w1)(t), t), 0.3, 2).layer('hr', f(12), f(25), (t) => 9 * Math.sin(t * 0.95), {}).layer('hy', f(12), f(25), (t) => 10 * Math.cos(t * 0.95), {});
  // Moe lewat, bersiul.
  M.pose(f(-0.5), { ...flat, x: 5.5, z: -1.5, yaw: -90, hip: 0.96 }, 1, 'cut').look(f(-0.5), 'tiup.1', 1, {}, 'cut'); carry(f(-0.5), f(30));
  M.pose(f(-0.5), { x: 3.35 }, 30, 'line').layer('hr', f(0), f(30), (t) => 6 * Math.sin(t * 0.26)); M.look(f(14), 'senang.5', 3).look(f(22), 'tiup.1', 3); cue(f(2), 'siul moe', 0.7);
  // Lempar. Nyangkut di pai paling atas.
  thrown.hookAt = f(29); thrown.back = f(34); thrown.hit = f(42);
  const top = (t: number) => trayAt(t).add(v(0, 0.36, 0)), faceB = () => world(v(-0.07, 2.28, 0.13), f(42)), path = new T.QuadraticBezierCurve3(top(f(34)), world(v(1.5, 2.95, -0.1), f(38)), faceB());
  hook = (t) => (t < f(24) ? swingHook(w1)(t) : t < f(29) ? mix(swingHook(w1)(f(24)), top(f(29)), ease(f(24), f(29), t)).add(v(0, 0.25 * Math.sin(Math.PI * ease(f(24), f(29), t)), 0)) : t < f(34) ? top(t) : path.getPoint(Math.min(1, ((t - f(34)) / 8) ** 1.5)));
  J.pose(f(23), { R: [0.2, 0.75, -0.4], bend: -8, lean: -5 }, 1.5).pose(f(25), { R: [0.05, 0.12, 1.12], bend: 14, lean: 10, twist: 24 }, 2, 'slam').look(f(24), 'ngeden.1', 1).look(f(29), 'senang.3', 1.5); cue(f(24), 'wus', 1); cue(f(29), 'cekrek', 0.8);
  B.look(f(29), 'senang.2', 1.5).hop(f(30), 6, 0.1).gaze(f(28), (t) => local(hook(t), t), 0.3, 1.5);
  M.kick(f(29), 'ly', 0.1, 6, 4).pose(f(31), { x: 3.3 }, 5).look(f(30), 'sadar.3', 2).pose(f(30), { hr: 0, hy: 0 }, 3);
  // Ditarik sambil merem. Baru sadar yang datang bukan kunci.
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
prop(tray, (t) => (t >= show.shotAt(thrown.hookAt).from && t < show.shotAt(thrown.hookAt).from + 104 ? { p: trayAt(t) } : null));
for (const k of [0, 1]) prop(pie, (t) => (t >= show.shotAt(thrown.hookAt).from && t < show.shotAt(thrown.hookAt).from + 104 ? { p: trayAt(t).add(v(k ? 0.012 : -0.01, 0.02 + k * 0.15, 0)), e: [0, k, 0] } : null));
prop(pie, (t) => (t >= show.shotAt(thrown.hookAt).from && t < thrown.hit ? (t < thrown.back ? { p: trayAt(t).add(v(0, 0.32, 0)) } : { p: hook(t), e: [0, 0, -1.6 * ease(thrown.back, thrown.hit, t)] }) : null));

/* ═════════ Moe menghitung ═════════ */
show.shot('moe menghitung', 34, { cam: [{ f: 0, eye: [2.55, 1.85, 1.35], at: [3.22, 1.78, -1.5], mm: 36, via: 'out' }, { f: 34, eye: [2.75, 1.82, 0.85], at: [3.24, 1.8, -1.5], mm: 38 }], fstop: 4 }, (f) => {
  M.pose(f(-0.5), { ...flat, x: 3.3, z: -1.5, yaw: -14, hip: 0.96, hy: 0 }, 1, 'cut').look(f(-0.5), 'tiup.1', 1, {}, 'cut'); carry(f(-0.5), f(34));
  M.look(f(3), 'bingung.2', 2).pose(f(3), { hp: 26, hr: -10 }, 3).gaze(f(2), [3.05, 2.45, -1.35], 0.2, 2);
  // Satu, dua, ... telunjuknya berhenti di tempat kosong.
  for (const [i, n] of [7, 11, 16].entries()) M.pose(f(n), { L: [-0.3 + 0.06 * i, 1.12, -0.05], hr: i % 2 ? 8 : -8, hsq: -0.03 }, 2.4).kick(f(n), 'ly', 0.07, 8, 2);
  M.look(f(11), 'selidik.2', 2).look(f(16), 'sadar.1', 2).look(f(20), 'selidik.1', 1.5).pose(f(20), { hy: 48, hp: 0, hr: 0 }, 2.5).pose(f(24), { hy: -48 }, 2.5).gaze(f(20), null);
  M.look(f(27), 'marah.1', 1.5).pose(f(27), { hy: -26, L: [0.25, 0.4, 0.4], hip: 0.99, bend: 4 }, 2, 'pop').kick(f(28), 'ly', 0.16, 6, 8).kick(f(28), 'hp', -5, 6, 8); cue(f(27), 'geram', 0.8);
});

/* ═════════ Pai di muka ═════════ */
const clean = show.length;
show.shot('pai di muka', 68, { cam: [{ f: 0, eye: [1.35, 2.28, 3.2], at: [0.02, 2.16, 0.05], mm: 46, via: 'out' }, { f: 68, eye: [1.15, 2.26, 2.75], at: [0.02, 2.17, 0.05], mm: 46 }], fstop: 4 }, (f) => {
  B.pose(f(-0.5), { ...flat, x: -0.4, z: 0.02, yaw: 34, hip: 0.955, A: [0.6, -0.55, 0.3] }, 1, 'cut').look(f(-0.5), 'telan.1', 1, {}, 'cut').gaze(f(-0.5), null);
  J.pose(f(-0.5), { ...flat, x: 0.5, z: 0.12, yaw: 10, hip: 0.6, bend: 10, hy: -46, A: [0.2, -0.3, 0.55] }, 1, 'cut').look(f(-0.5), 'licik.4', 1, {}, 'cut').gaze(f(-0.5), head(B), 0, 0.1);
  // Loyangnya merosot. Mata berkedip dari balik krim.
  B.kick(f(9), 'hp', 5, 5, 4).look(f(14), 'polos.1', 1.2).blink(f(17), 2.4).blink(f(20.5), 2.4); cue(f(13), 'loyang', 0.8); cue(f(17), 'kedip', 0.5); cue(f(20.5), 'kedip', 0.5);
  J.pose(f(4), { hip: 0.9, bend: 4 }, 8, 'soft').look(f(9), 'tawa.2', 2).look(f(15), 'tawa.1', 2).layer('hp', f(9), f(24), (t) => 5 * Math.sin(t * 1.5)).pose(f(10), { R: [-0.1, 0.3, 0.42] }, 3); cue(f(10), 'kikik', 0.7);
  // Sekali sapu, dua kali sapu, bersih.
  const lick = (n: number, x: number, face = 'ngiler.2') => { B.look(f(n), face, 1.4, { lick: 1.7 }); B.face.to(f(n), { lickX: x }, 3, 'snap'); B.pose(f(n), { hr: -14 * x, hy: 10 * x }, 3); cue(f(n), 'jilat', 0.8); };
  lick(24, -1); lick(29, 1); lick(34, -0.7); B.face.to(f(38), { lickX: 0 }, 2, 'snap');
  B.look(f(38), 'sadar.3', 1.5).pose(f(38), { hr: 0, hy: 0 }, 2).look(f(42), 'senang.3', 1.5).pose(f(42), { hsq: 0.1, hip: 0.99, A: [0.15, 0.05, 0.42] }, 2, 'pop').hop(f(43), 6, 0.09).hop(f(50), 6, 0.09).layer('oz', f(43), f(66), () => 0);
  J.look(f(26), 'jijik.1', 2).pose(f(26), { bend: -8, hp: 6, R: [0.3, 0.2, 0.5] }, 3).look(f(36), 'jijik.1', 1);
  // Minta lagi. Jack menepuk muka.
  B.pose(f(49), { yaw: 58, A: [0.02, -0.1, 0.78], hy: 0 }, 3).gaze(f(49), head(J), 0.2, 2).look(f(50), 'ngiler.1', 2); for (const n of [52, 56, 60]) B.pose(f(n), { hp: -16 }, 2).pose(f(n + 2), { hp: 6 }, 2);
  J.look(f(47), 'kesal.2', 2).pin('R', f(50), f(63), (t) => J.headAt(t, 0.04 - 0.012 * Math.max(0, t - f(55))).add(v(-0.06, 0, 0.18)), { in: 2 }).pose(f(50), { bend: 10, hp: -10, hy: -20 }, 3).look(f(62), 'kesal.1', 2); cue(f(52), 'tepuk', 0.8);
});
wear('benny', () => pie({ fill: false }), (t) => { const a = t - clean; return t >= thrown.hit && a < 14 ? { p: v(0, -0.03 - 0.34 * ease(9, 14, a) ** 1.6, 0.215 + 0.03 * ease(9, 14, a)), e: [-1.45 - 0.5 * ease(9, 14, a), 0, 0.12] } : null; });
wear('benny', creamFace, (t) => { const a = t - clean; return t >= thrown.hit && a < 36 ? { p: v(0, 0, 0), s: a < 25 ? 1 : [1 - 0.12 * ease(25, 36, a), 1 - 0.55 * ease(28, 36, a), 1 - 0.3 * ease(25, 36, a)] } : null; });

/* ═════════ Lempar dua: wig ═════════ */
const hair = { hook: 0, back: 0, land: 0, off: 0, horse: 0 };
const wigPath = { up: null as null | ((t: number) => T.Vector3), away: null as null | ((t: number) => T.Vector3) };
/** Kepala Dusty, tempat wig mendarat. */
export const HORSE_CROWN: V3 = [5.9, 2.18, 0.0];
show.shot('lempar wig', 80, { cam: [{ f: 0, eye: [4.3, 2.45, 4.2], at: [1.5, 2.0, -0.4], mm: 36, via: 'out' }, { f: 22, eye: [4.2, 2.4, 4.1], at: [1.65, 1.95, -0.5], mm: 36, via: 'soft' }, { f: 34, eye: [2.6, 2.3, 3.3], at: [0.35, 2.12, 0], mm: 42, via: 'out' }, { f: 88, eye: [2.35, 2.3, 2.95], at: [0.3, 2.12, 0], mm: 42 }], fstop: 8 }, (f) => {
  const w2 = whirl(f(0), f(12), 2.4);
  J.pose(f(-0.5), { ...flat, x: 0.86, z: 0.06, yaw: 74, hip: 0.95, stag: 0.1, L: [0.3, -0.5, 0.4] }, 1, 'cut').look(f(-0.5), 'marah.1', 1, {}, 'cut').gaze(f(-0.5), keyPoint, 0.2, 0.1);
  B.pose(f(-0.5), { ...flat, x: 0.12, z: 0.3, yaw: 58, hip: 0.94, A: [-0.05, -0.62, 0.35] }, 1, 'cut').look(f(-0.5), 'senang.5', 1, {}, 'cut').gaze(f(-0.5), keyPoint, 0.2, 0.1);
  J.pin('R', f(-0.5), f(12), swingHand(w2), { in: 1, out: 0.5, stretch: 1.4 }).look(f(5), 'ngeden.3', 1.5);
  R.pose(f(-0.5), { ...flat, x: 2.55, z: -1.35, yaw: 78, hip: 0.97, L: [0.3, -0.55, 0.3], R: [0.1, 0.1, 0.38], re: -20, hp: 10 }, 1, 'cut').look(f(-0.5), 'lega.2', 1, {}, 'cut').pose(f(-0.5), { x: 4.5 }, 38, 'line').layer('hr', f(-0.5), f(30), (t) => 7 * Math.sin(t * 0.3)).layer('ox', f(-0.5), f(36), (t) => 0.03 * Math.sin(t * 0.42));
  M.pose(f(-0.5), { x: 40 }, 1, 'cut');
  hair.hook = f(17); hair.back = f(20); hair.land = f(27); hair.off = f(66); hair.horse = f(84);
  const onRosa = (t: number) => R.part('crown', t).add(v(0, 0.16, 0)), onJack = (t: number) => J.part('crown', t).add(v(0, 0.02, 0));
  wigPath.up = (t) => { const u = Math.min(1, (t - f(20)) / 7), a = onRosa(f(20)), b = onJack(f(27)); return a.lerp(b, u ** 1.3).add(v(0, 0.75 * 4 * u * (1 - u) * 0.6, 0)); };
  const before = hook;
  hook = (t) => (t < f(0) ? before(t) : t < f(12) ? swingHook(w2)(t) : t < f(17) ? mix(swingHook(w2)(f(12)), onRosa(f(17)), ease(f(12), f(17), t)).add(v(0, 0.2 * Math.sin(Math.PI * ease(f(12), f(17), t)), 0)) : t < f(20) ? onRosa(t) : wigPath.up!(Math.min(t, f(27))));
  J.pose(f(11), { R: [0.2, 0.75, -0.4], bend: -8, lean: -5 }, 1.5).pose(f(13), { R: [0.05, 0.08, 1.12], bend: 14, lean: 10, twist: 24 }, 2, 'slam').look(f(13), 'marah.3', 1).look(f(17), 'licik.3', 1.5); cue(f(13), 'wus', 1); cue(f(17), 'cekrek', 0.8);
  J.pose(f(20), { x: 0.6, R: [0.35, -0.2, -0.35], bend: -8, lean: -14, twist: -26 }, 2.5).look(f(20), 'ngeden.1', 1); cue(f(20), 'karet balik', 1); cue(f(20), 'pop', 0.7);
  // Rosa tetap jalan anggun, kepalanya terasa dingin. Raba, raba, menjerit.
  R.look(f(24), 'sadar.3', 2).pose(f(24), { hr: 0, hp: 0, L: [0.1, 0.72, 0.3] }, 3).kick(f(27), 'ly', 0.08, 7, 6).look(f(31), 'teriak.2', 1.5).pose(f(31), { A: [0.05, 0.42, 0.3], le: 40, re: 40, hip: 0.92, hsq: 0.1 }, 2, 'pop').tremble(f(31), f(44), 1.2); cue(f(31), 'jerit', 0.8);
  // Wig mendarat di Jack.
  J.pose(f(27), { ...flat, x: 0.62, yaw: 44, hsq: -0.12, hip: 0.9, L: [0.3, -0.75, 0.25], R: [0.3, -0.75, 0.25] }, 1.5, 'slam').pose(f(29), { hsq: 0, hip: 0.96 }, 3, 'pop').look(f(27), 'telan.1', 1).look(f(32), 'bingung.2', 2).gaze(f(31), [0.6, 4, 1.2], 0, 2); cue(f(27), 'plup', 0.8);
  J.pose(f(35), { hy: 20, hr: 8 }, 3).pose(f(40), { hy: -20, hr: -8 }, 3).look(f(39), 'selidik.2', 2);
  // Benny jatuh cinta.
  B.gaze(f(26), head(J), 0.3, 2).look(f(29), 'sadar.1', 2).look(f(34), 'cinta.1', 2.5).pose(f(34), { yaw: 80, A: [-0.12, 0.05, 0.4], hr: 14, hip: 0.97 }, 4).kick(f(36), 'hr', 6, 2.4, 14); cue(f(34), 'cinta', 0.9);
  B.pose(f(44), { RF: [0.02, -0.55, -0.6], lean: 9, bend: 10, hp: 6, x: 0.2 }, 5).look(f(45), 'cinta.1', 2, { mouthW: 0.1, mouthOpen: 0.2, mouthRound: 1, eyeOpen: 0.05, lidL: 0, lidR: 0 }); cue(f(47), 'cup', 0.6);
  J.gaze(f(45), head(B), 0.5, 2).pose(f(45), { hy: 0, hr: 0 }, 3).look(f(46), 'sadar.3', 1.5).look(f(51), 'jijik.1', 1.5).pose(f(51), { lean: -8, bend: -6 }, 2.5);
  J.pin('L', f(54), f(63), (t) => B.part('head', t, [0, -0.02, 0.2]), { in: 1.6, out: 2, space: 'world', stretch: 1.2 }).look(f(54), 'marah.2', 1.2);
  B.plant(f(55), 2).pose(f(55), { hsq: -0.2, lean: -14, hp: 14, bend: -8, A: [0.6, 0.2, 0.3], x: 0.0 }, 1.6, 'pop').look(f(55), 'sakit.5', 1.2); cue(f(55), 'tepuk', 1);
  // Dicabut, dilempar keluar. Dapat pemilik baru.
  J.pin('R', f(60), f(67), (t) => J.part('crown', t).add(v(0, 0.2, 0.05)), { in: 2, out: 0, space: 'world', stretch: 1.3 }).pose(f(66), { R: [0.1, 0.3, 1.1], twist: 28, bend: 12, lean: 6, hy: -30 }, 2, 'slam').look(f(66), 'marah.3', 1.5); cue(f(66), 'wus', 0.9);
  wigPath.away = arc(world(v(1.0, 2.6, 0.2), f(66)), world(v(...HORSE_CROWN), f(84)), f(66), f(84), 1.3);
  B.pose(f(64), { hsq: 0, lean: 0, hp: 0, bend: 0, A: [0.2, -0.8, 0.2] }, 4).look(f(63), 'sedih.2', 2).gaze(f(67), (t) => local(wigPath.away!(Math.min(t, f(84))), t), 0.5, 2);
  J.pose(f(74), { ...flat, x: 0.62, yaw: 60, bend: 4 }, 4).rest(f(74), 4).look(f(74), 'kesal.3', 2).gaze(f(72), (t) => local(wigPath.away!(Math.min(t, f(84))), t), 0.4, 2);
});
/* ═════════ Nyonya cantik ═════════ */
show.shot('nyonya cantik', 46, { cam: [{ f: 0, eye: [8.6, 2.45, 3.0], at: [6.3, 1.92, -0.1], mm: 40, via: 'out' }, { f: 46, eye: [8.25, 2.3, 2.6], at: [6.35, 1.86, -0.2], mm: 42 }], near: true, fstop: 5.6 }, (f) => {
  R.pose(f(-0.5), { x: 60 }, 1, 'cut'); cue(f(4), 'plup', 1);
  // Wig mendarat di Dusty. Doc lewat, terpesona, mengangkat topi dan membungkuk.
  D.pose(f(-0.5), { ...flat, x: 8.9, z: -2.1, y: 0, yaw: -84, hip: 0.96, hy: 0, hp: 0, A: [0.2, -0.85, 0.1] }, 1, 'cut').look(f(-0.5), 'tiup.1', 1, {}, 'cut').pose(f(0), { x: 6.7, z: -1.6 }, 14, 'line'); cue(f(1), 'siul moe', 0.5);
  D.look(f(12), 'sadar.3', 1.5).gaze(f(11), [6.0, 2.15, 0], 0.4, 2).pose(f(14), { yaw: -14, hip: 0.985, hsq: 0.06 }, 3, 'pop').look(f(16), 'cinta.1', 2).pose(f(17), { R: [-0.02, 0.62, 0.3], hsq: 0 }, 3); cue(f(16), 'cinta', 0.9);
  D.pose(f(20), { hat: 0.24, R: [0.12, 0.78, 0.4] }, 2.5, 'pop').pose(f(23), { bend: 26, hp: 8, L: [0.15, -0.35, -0.3] }, 4).look(f(24), 'manis.2', 2);
  // Prrrt. Ternyata kuda.
  cue(f(29), 'prrt', 1); bursts.add('drop', f(30), world(v(6.4, 1.9, -0.25), 0), { n: 14, size: 0.024, speed: 0.9, dir: [0.5, 0.2, -2.0] });
  D.look(f(31), 'sakit.5', 1).pose(f(31), { bend: -6, lean: -6, hp: 14 }, 2, 'slam').look(f(35), 'sadar.1', 1.3).pose(f(35), { bend: 0, lean: 0, hp: 0, hsq: 0.08 }, 2, 'pop').look(f(39), 'malu.1', 1.5).pose(f(39), { hat: 0, hsq: -0.04, R: [0.1, 0.55, 0.3] }, 2.5).pose(f(42), { yaw: 95, x: 7.6, R: [0.2, -0.6, 0.3] }, 5); cue(f(39), 'cekikik', 0.4);
});
for (let i = 0; i < 4; i++) prop(() => heart(), (t) => { const a = t - (hair.horse + 12 + i * 3), u = a / 18; if (u < 0 || u > 1) return null; return { p: D.part('crown', hair.horse + 12 + i * 3).add(v(0.1 * Math.sin(a * 0.3 + i), 0.25 + u * 0.5, 0.08 * (i % 2))), s: 0.055 * Math.min(1, u * 5) * (u > 0.75 ? (1 - u) * 4 : 1), e: [0, 0.6, 0.2 * Math.sin(a * 0.4)] }; });
export { hair };
const inWig = (t: number) => t >= show.shotAt(hair.hook).from;
rope(show.shotAt(hair.hook).from, hair.land, (t) => J.part('R', t), (t) => hook(t), { sag: (t) => (t > hair.back ? 0.08 : 0) });
prop(clip, (t) => (inWig(t) && t < hair.hook ? { p: hook(t), e: [0, 0, t] } : null));
prop(wig, (t) => (t >= hair.back && t < hair.land ? { p: wigPath.up!(t), e: [0.4 * Math.sin(t * 0.5), t * 0.3, 0.5 * Math.sin(t * 0.7)], s: 0.95 } : t >= hair.off && t < hair.horse ? { p: wigPath.away!(t), e: [t * 0.42, 0, t * 0.3], s: 0.95 } : null));
wear('rosa', wig, (t) => (t < hair.back ? { p: v(0, 0, 0) } : null));
wear('jack', wig, (t) => { const u = t - hair.land; return u >= 0 && t < hair.off ? { p: v(0, 0.13 + 0.05 * Math.exp(-u / 3) * Math.cos(u * 1.4), -0.01), e: [0.1 * Math.exp(-u / 4) * Math.sin(u), 0, 0], s: [1.04, 1 - 0.2 * Math.exp(-u / 2), 1.04] } : null; });
for (let i = 0; i < 5; i++) prop(() => heart(), (t) => { const a = t - (hair.land + 8 + i * 3.2), u = a / 22; if (u < 0 || u > 1) return null; const p = B.headAt(hair.land + 8 + i * 3.2, 0.2); return { p: world(p.add(v(0.08 * Math.sin(a * 0.3 + i) + 0.05 * (i % 3), u * 0.55, 0.06 * (i % 2))), t), s: 0.055 * Math.min(1, u * 5) * (u > 0.75 ? (1 - u) * 4 : 1), e: [0, 0.4, 0.2 * Math.sin(a * 0.4)] }; });

D.pose(show.length - 0.5, { x: 60 }, 1, 'cut');
/* ═════════ Lempar tiga: kuncinya ═════════ */
const pull = { hook: 0, from: 0, snap: 0 };
const keyRing = (t: number) => world(keyEnd(t), t);
show.shot('kena kuncinya', 70, { cam: [{ f: 0, eye: [3.0, 2.4, 4.7], at: [1.2, 2.04, 0], mm: 40, via: 'out' }, { f: 17, eye: [2.9, 2.35, 4.4], at: [1.3, 2.02, 0], mm: 41, via: 'cut' },
  // Dari dekat: pengaitnya datang, cekrek, kuncinya kena.
  { f: 18, eye: [1.36, 1.98, 0.94], at: [1.98, 1.6, 0.1], mm: 38, via: 'out' }, { f: 25, eye: [1.4, 1.95, 0.88], at: [1.98, 1.59, 0.1], mm: 40, via: 'cut' },
  { f: 26, eye: [2.35, 2.25, 4.3], at: [1.2, 2.0, 0], mm: 42, via: 'soft' }, { f: 70, eye: [1.7, 2.25, 4.8], at: [0.6, 1.92, 0], mm: 39 }], fstop: 8 }, (f) => {
  const w3 = whirl(f(4), f(16), 2.4);
  J.pose(f(-0.5), { ...flat, x: 0.88, z: 0.06, yaw: 72, hip: 0.94, stag: 0.1, L: [0.3, -0.5, 0.4], R: [0.02, 0.18, 0.75] }, 1, 'cut').look(f(-0.5), 'silau.2', 1, {}, 'cut').gaze(f(-0.5), keyPoint, 0.2, 0.1);
  B.pose(f(-0.5), { ...flat, x: 0.05, z: 0.3, yaw: 62, hip: 0.9, A: [-0.12, 0.42, 0.3], le: 30, re: 30, hy: 0 }, 1, 'cut').look(f(-0.5), 'takut.4', 1, {}, 'cut').gaze(f(-0.5), keyPoint, 0.2, 0.1);
  J.pin('R', f(3), f(16), swingHand(w3), { in: 2, out: 0.5, stretch: 1.4 }).look(f(6), 'marah.2', 1.5);
  pull.hook = f(21); pull.from = f(36); pull.snap = f(70) + 40;
  const before = hook;
  hook = (t) => (t < f(0) ? before(t) : t < f(16) ? swingHook(w3)(t) : t < f(21) ? mix(swingHook(w3)(f(16)), keyRing(f(21)), ease(f(16), f(21), t)).add(v(0, 0.3 * Math.sin(Math.PI * ease(f(16), f(21), t)), 0)) : keyRing(t));
  J.pose(f(15), { R: [0.2, 0.75, -0.4], bend: -8, lean: -5 }, 1.5).pose(f(17), { R: [0.05, -0.05, 1.12], bend: 14, lean: 10, twist: 24 }, 2, 'slam').look(f(17), 'ngeden.1', 1); cue(f(17), 'wus', 1);
  swing.kick(f(21), 30, 2, 14); tug.to(f(21), 0.55, 1.5, 'pop'); cue(f(21), 'ting', 1); cue(f(21), 'cekrek', 0.8);
  // Tidak percaya. Lalu percaya.
  J.look(f(23), 'sadar.3', 1.2).pose(f(23), { hsq: 0.08, lean: 4, hy: -14 }, 2, 'pop').blink(f(26.5), 2).look(f(29), 'senang.3', 1.5).pose(f(29), { L: [0.3, 0.9, 0.2], hsq: 0.02 }, 2.5, 'pop').kick(f(31), 'hip', -0.05, 5, 6);
  B.look(f(25), 'selidik.2', 1.5).pose(f(25), { A: [0.3, 0.5, 0.3] }, 2).look(f(30), 'senang.3', 1.5).pose(f(30), { A: [0.45, 0.95, 0.1], hip: 1 }, 2, 'pop').hop(f(30), 6, 0.14).hop(f(37), 6, 0.1);
  H.pose(f(22), { lid: 0.5, up: 0.5, N: [0, 0.05, 0], hp: -20 }, 3).gaze(f(22), keyPoint);
  // Tarik, tangan ganti tangan, mundur melintasi kandang.
  J.look(f(36), 'ngeden.2', 1.5);
  [36, 44, 52, 60].forEach((n, i) => {
    tug.to(f(n + 3), 0.75 + 0.09 * i, 2, 'pop');
    J.pose(f(n), { lean: -4, bend: 12, hip: 0.86, x: 0.8 - i * 0.36, yaw: 82, twist: i % 2 ? 26 : -26, [i % 2 ? 'L' : 'R']: [0.02, 0.0, 1.0], [i % 2 ? 'R' : 'L']: [0.1, -0.25, 0.35] }, 3).pose(f(n + 3.5), { lean: -22 - 2 * i, bend: -4, x: 0.6 - i * 0.38, twist: 0, [i % 2 ? 'L' : 'R']: [0.05, -0.12, 0.42] }, 3).look(f(n + 3), ['ngeden.1', 'ngeden.4', 'ngeden.2', 'ngeden.5'][i], 1.5);
    cue(f(n + 3), 'karet tarik', 0.6 + 0.12 * i);
  });
  B.look(f(40), 'marah.2', 2).pose(f(41), { x: -0.95, z: 0.34, yaw: 74, hip: 0.88, A: [0.1, -0.3, 0.7] }, 8).look(f(52), 'ngeden.1', 2).pose(f(52), { lean: -14 }, 4);
  B.pin('L', f(52), f(70), (t) => J.part('pelvis', t, [0.13, 0.2, 0.02]), { in: 3, out: 0, space: 'world' }).pin('R', f(52), f(70), (t) => J.part('pelvis', t, [-0.05, 0.2, 0.12]), { in: 3, out: 0, space: 'world' });
  for (const n of [39, 47, 55, 63]) W.kick(f(n), 'bend', -7, 4, 5).kick(f(n), 'hat', 0.03, 4, 5);
  W.pose(f(50), { bend: -18, hp: -10 }, 6); W.look(f(52), 'bingung.3', 3, { eyeOpen: 0.03, lidL: 0, lidR: 0 }).look(f(64), 'tidur.1', 3);
});
const hands = (t: number) => J.part('R', t).lerp(J.part('L', t), 0.5);

/* ═════════ Melar ═════════ */
show.shot('melar', 48, { cam: [{ f: 0, eye: [1.35, 1.72, 2.5], at: [-0.72, 1.86, 0.05], mm: 42, via: 'out' }, { f: 36, eye: [0.75, 1.8, 2.1], at: [-0.72, 1.98, 0.05], mm: 46, via: 'soft' }, { f: 48, eye: [0.7, 1.82, 2.05], at: [-0.7, 1.98, 0.05], mm: 46 }], fstop: 4 }, (f) => {
  J.pose(f(-0.5), { ...flat, x: -0.42, z: 0.06, yaw: 74, hip: 0.8, lean: -30, bend: -2, hp: 14, stag: 0.16, stance: 0.13, L: [-0.12, -0.5, 0.74], R: [-0.12, -0.46, 0.6] }, 1, 'cut').look(f(-0.5), 'ngeden.2', 1, {}, 'cut').gaze(f(-0.5), keyPoint, 0, 0.1).tremble(f(0), f(47), 1.3);
  B.pose(f(-0.5), { ...flat, x: -0.98, z: 0.34, yaw: 66, hip: 0.86, lean: -14, bend: 0, hp: 6, hr: 10, stance: 0.13, stag: -0.1 }, 1, 'cut').look(f(-0.5), 'ngeden.1', 1, {}, 'cut').gaze(f(-0.5), null).tremble(f(0), f(47), 1.2);
  B.pin('L', f(-0.5), f(47.9), (t) => J.part('pelvis', t, [0.13, 0.2, 0.06]), { in: 0, out: 0, space: 'world' }).pin('R', f(-0.5), f(47.9), (t) => J.part('pelvis', t, [-0.13, 0.2, 0.06]), { in: 0, out: 0, space: 'world' });
  J.look(f(7), 'ngeden.4', 1.5).look(f(14), 'ngeden.1', 1.5).look(f(20), 'ngeden.2', 1.5); B.look(f(5), 'ngeden.5', 1.5).look(f(12), 'ngeden.3', 1.5).look(f(19), 'ngeden.1', 1.5);
  // Kaki mulai selip, sejengkal demi sejengkal.
  for (const n of [10, 18, 24]) { J.pose(f(n), { x: -0.42 + (n - 8) * 0.012 }, 1.5); B.pose(f(n + 0.5), { x: -0.98 + (n - 8) * 0.012 }, 1.5); cue(f(n), 'decit', 0.6); bursts.add('puff', f(n), world([-0.35, F + 0.03, 0.12], f(n)), { n: 3, size: 0.04, speed: 0.5 }); }
  // Genggamannya licin. Mereka saling lihat. Telan ludah.
  J.look(f(28), 'sadar.3', 1.5).pose(f(28), { hp: -12, L: [-0.12, -0.42, 0.84], R: [-0.12, -0.38, 0.72] }, 1.5).gaze(f(27), [0.0, F + 1.0, 0.12], 0, 1.5); cue(f(28), 'decit', 0.8);
  J.look(f(33), 'takut.3', 1.5).pose(f(34), { hy: -76, hp: 4, twist: -16 }, 2.5).gaze(f(33), head(B), 0, 1.5).look(f(38), 'kaku.1', 1.5); B.look(f(33), 'takut.1', 1.5).pose(f(34), { hy: -20, hp: 16, hr: 0 }, 2.5).gaze(f(33), head(J), 0, 1.5).look(f(39), 'kaku.2', 1.5);
  cue(f(41), 'glek', 0.9); J.kick(f(41), 'hsq', 0.06, 5, 3); B.kick(f(42), 'hsq', 0.06, 5, 3);
  J.look(f(45), 'takut.2', 1);
});
pull.snap = show.length;
rope(show.shotAt(pull.hook).from, pull.snap + 5, (t) => (t < pull.from ? J.part('R', t) : hands(t)), (t) => hook(t));
prop(clip, (t) => (t >= show.shotAt(pull.hook).from && t < pull.snap + 5 ? { p: hook(t), e: [0, 0, t < pull.hook ? t : 1.4] } : null));

/* ═════════ Gong ═════════ */
const gong = show.length;
show.shot('gong', 62, { cam: [{ f: 0, eye: [4.5, 2.3, 3.0], at: [0.9, 1.95, 0], mm: 38, via: 'out' }, { f: 8, eye: [4.1, 2.4, 3.1], at: [1.15, 2.2, 0], mm: 37, via: 'line' }, { f: 20, eye: [4.05, 2.38, 3.05], at: [1.15, 2.16, 0], mm: 37, via: 'soft' }, { f: 62, eye: [3.5, 1.95, 2.55], at: [1.12, 1.64, 0], mm: 40 }], fstop: 8, jolts: [[5, 1.2], [9, 0.8]] }, (f) => {
  // Terbang mendatar, memanjang, lalu GONG.
  J.pose(f(-0.5), { ...flat, air: 1, spin: 62, y: F + 0.35, x: -0.5, z: 0.03, yaw: 90, hip: 0.8, sqa: 1, sq: 0.34, A: [0.05, 0.35, 1.05], LF: [0.04, -1.0, -0.1], RF: [0.04, -1.0, 0.05], hp: 50, hy: -20 }, 1, 'cut').look(f(-0.5), 'teriak.2', 1, {}, 'cut').gaze(f(-0.5), null);
  J.pose(f(0), { x: 0.95 }, 5, 'slam'); cue(f(0), 'ketapel', 1);
  B.pose(f(-0.5), { ...flat, x: -1.0, z: 0.0, yaw: 84, hip: 0.8, lean: -8, A: [0.1, 0.1, 0.9] }, 1, 'cut').look(f(-0.5), 'sadar.2', 1, {}, 'cut').gaze(f(-0.5), head(J), 0, 0.1);
  const hit = f(5), hit2 = f(10); tug.to(f(3), 0, 5, 'flop');
  J.pose(hit, { ...flat, sqa: 0, air: 1, y: F + 0.24, x: 1.12, z: 0.0, yaw: 66, spin: 0, hip: 0.86, sq: 0, hsq: -0.3, A: [1.0, 0.62, 0.12], LF: [0.55, -0.78, 0.02], RF: [0.5, -0.82, 0.02], hp: 0, hy: 0 }, 1, 'slam').look(hit, 'sakit.5', 0.6).pose(f(8), { hsq: -0.08 }, 3, 'flop');
  rock(hit, 2.2); cue(hit, 'gong', 1); bursts.add('star', hit, world([1.35, 2.25, 0.1], hit), { n: 9, size: 0.055, speed: 2.1, up: 2 });
  J.kick(hit, 'hr', 10, 9, 8).kick(hit, 'side', 6, 9, 8);
  B.pose(f(5), { x: 0.72, lean: 24, air: 1, y: F + 0.2, spin: 30, LF: [0.05, -0.9, -0.4], RF: [0.05, -0.9, -0.3], A: [0.3, 0.2, 0.9] }, 5, 'slam').look(f(5), 'teriak.1', 1);
  B.pose(hit2, { ...flat, air: 1, y: F + 0.26, x: 0.93, z: 0.04, yaw: 70, spin: 0, hip: 0.86, hsq: -0.26, A: [0.95, 0.5, 0.35], LF: [0.55, -0.72, 0.3], RF: [0.55, -0.72, 0.3], hy: -30 }, 1, 'slam').look(hit2, 'sakit.2', 0.8).pose(f(13), { hsq: 0 }, 3, 'flop'); J.pose(hit2, { hsq: -0.32 }, 1, 'slam').look(hit2, 'sakit.1', 0.8).pose(f(13), { hsq: -0.04 }, 3, 'flop');
  rock(hit2, 1.4); cue(hit2, 'gong', 0.8); bursts.add('star', hit2, world([1.3, 2.3, 0.2], hit2), { n: 6, size: 0.045, speed: 1.7 });
  // Ayam terlonjak, Walt terpental dari bangku, mendarat, tetap tidur.
  H.hop(f(6), 12, 0.42).flap(f(5), f(19), 9, 0.8, 1.1).pose(f(5), { lid: 0.2, brow: 0.6, up: 0.9, beak: 0.7 }, 1.5).pose(f(20), { lid: 0.6, brow: -0.8, beak: 0, up: 0.6 }, 3); cue(f(6), 'petok kaget', 1); bursts.add('feather', f(6), world([1.95, 2.2, -0.3], f(6)), { n: 7, size: 0.045, speed: 0.9 });
  W.hop(f(6), 9, 0.34).pose(f(6), { A: [0.7, 0.2, 0.3] }, 2.5).pose(f(15), { L: [0.12, -0.62, 0.42], R: [0.1, -0.6, 0.44], sq: -0.06 }, 2.5).pose(f(18), { sq: 0 }, 4, 'pop').look(f(18), 'tidur.2', 3).look(f(27), 'tidur.1', 3); cue(f(15), 'duduk', 0.8); swing.kick(f(6), 70, 1.6, 22);
  // Melorot, mukanya berdecit di jeruji.
  J.pose(f(18), { y: F, hip: 0.24, LF: [0.25, -0.42, 0.85], RF: [0.32, -0.38, 0.8], A: [0.75, 0.55, 0.15], x: 1.0 }, 20, 'soft').look(f(17), 'sakit.3', 2); cue(f(18), 'decit panjang', 0.9);
  B.pose(f(18), { y: F, hip: 0.3, LF: [0.3, -0.5, 0.72], RF: [0.3, -0.5, 0.72], x: 0.52, z: 0.18, A: [0.5, 0.35, 0.4], hy: 0 }, 19, 'soft').look(f(20), 'sakit.3', 2);
  J.pose(f(38), { A: [0.3, -0.85, 0.15], bend: 14, hp: -12, hr: 14, air: 0, yaw: 50 }, 4).layer('hr', f(40), f(62), (t) => 9 * Math.sin(t * 0.4)).look(f(46), 'sakit.4', 2);
  B.pose(f(39), { A: [0.3, -0.85, 0.15], bend: 12, hp: -8, hr: -12, air: 0, yaw: 44 }, 4).layer('hr', f(41), f(62), (t) => -9 * Math.sin(t * 0.36)).look(f(50), 'lega.2', 2);
});
wear('jack', dizzyStars, (t) => { const a = t - gong - 20; return a > 0 && a < 60 ? { p: v(0, 0.36, 0), e: [0.2, a * 0.22, 0], s: Math.min(1, a / 5) } : null; });
export const flyAway = gong + 5;
rope(flyAway, flyAway + 16, (t) => world(v(2.2 + (t - flyAway) * 0.3, 2.6 + (t - flyAway) * 0.2, -0.4), t), (t) => world(v(2.7 + (t - flyAway) * 0.32, 2.3 + (t - flyAway) * 0.26, -0.3), t), { wave: () => 0.12 });
void front;
