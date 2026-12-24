/** Kunci · babak 5: kuncinya di dalam ayam. Dikocok, diperas, jadi senapan telur, sampai telur terakhir. */
import * as T from 'three';
import { crackedEgg, egg, lollipop, parasol, pie, splat } from 'rigmo/assets/slapstick';
import type { V3 } from 'rigmo/sim/acting/human';
import { F, arc, benny as B, billy as K, bursts, cue, hen as H, jack as J, moe as M, prop, rosa as R, show, v, walt as W, wear, world } from './panggung';
import { head } from './a_buka';
import { flat } from './b_tangan';

const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Jack memegang ayam: jalur ayamnya ditulis dulu, dua tangan Jack menempel di sisinya. */
const hold = (t0: number, t1: number, path: (t: number) => T.Vector3, yaw: number | ((t: number) => number), o: { wide?: (t: number) => number; dir?: V3; in?: number } = {}) => {
  const dir = v(...(o.dir ?? [1, 0, 0])).normalize(), w = o.wide ?? (() => 0.17);
  H.carry(t0, t1, (t) => ({ p: world(path(t), t), yaw: typeof yaw === 'number' ? yaw : yaw(t) }));
  J.pin('L', t0, t1 - 0.01, (t) => path(t).addScaledVector(dir, w(t)).add(v(0, -0.03, 0)), { in: o.in ?? 0, out: 0, stretch: 1.4 }).pin('R', t0, t1 - 0.01, (t) => path(t).addScaledVector(dir, -w(t)).add(v(0, -0.03, 0)), { in: o.in ?? 0, out: 0, stretch: 1.4 });
};
const YOLK = 0xffb81f;
export const eggLife = { pop: 0, open: 0, take: 0 };

/* ═════════ Tangkap ═════════ */
show.shot('tangkap', 26, { cam: [{ f: 0, eye: [3.6, 2.2, 2.9], at: [1.5, 1.95, 0], mm: 42, via: 'out' }, { f: 26, eye: [3.3, 2.2, 3.0], at: [1.0, 1.95, 0], mm: 42 }], fstop: 5.6, jolts: [[9, 0.3]] }, (f) => {
  J.pose(f(-0.5), { ...flat, x: 0.98, z: -0.12, yaw: 84, hip: 0.86, lean: 14, bend: 12, A: [0.12, 0.0, 1.2] }, 1, 'cut').look(f(-0.5), 'marah.3', 1, {}, 'cut').gaze(f(-0.5), [1.7, 2.25, -0.25], 0, 0.1);
  B.pose(f(-0.5), { ...flat, x: 0.3, z: 0.34, yaw: 66, hip: 0.92, A: [0.3, 0.3, 0.3] }, 1, 'cut').look(f(-0.5), 'takut.2', 1, {}, 'cut').gaze(f(-0.5), (t) => H.headAt(t), 0.2, 0.1);
  const henMid = (s: number) => (t: number) => { const h = H.headAt(t); return h.add(v(0.12, -0.25, s * 0.13)); };
  J.pin('L', f(0), f(4.99), henMid(-1), { in: 2, out: 0, stretch: 1.6 }).pin('R', f(0), f(4.99), henMid(1), { in: 2, out: 0, stretch: 1.6 });
  H.pose(f(1), { lid: 0.18, brow: 0.8, browY: 1, beak: 0.9, W: 1.2, up: 1, comb: 1 }, 1.5, 'pop'); cue(f(2), 'petok kaget', 1);
  // Ditarik lewat celah jeruji: ayamnya jadi panjang dan tipis.
  const go = f(5), pop = f(10);
  const out = v(1.95, 1.94, -0.32), mid = v(1.36, 2.05, -0.13), inn = v(0.72, F + 0.98, 0.42);
  hold(go, f(26), (t) => (t < f(7.5) ? out.clone().lerp(mid, ease(go, f(7.5), t)) : mid.clone().lerp(inn, ease(f(7.5), f(12), t)).add(v(0, 0.05 * Math.sin((t - f(12)) * 0.9) * Math.exp(-Math.max(0, t - f(12)) / 5), 0))), (t) => (t < pop ? -90 : 40), { dir: [0.3, 0, 1], wide: (t) => (t < pop ? 0.11 : 0.17) });
  J.pose(go, { x: 0.45, lean: -10, bend: -6, hip: 0.9, twist: 0 }, 5, 'slam').look(go, 'ngeden.1', 1);
  H.pose(f(6), { sq: 0.7, thick: 0.72, W: 0.1 }, 1.5).pose(pop, { sq: 0, thick: 1, W: 1.3 }, 3, 'flop'); cue(pop, 'pop', 1);
  bursts.add('feather', f(8), world([1.4, 2.1, -0.1], f(8)), { n: 12, size: 0.05, speed: 1.1 });
  J.pose(f(13), { yaw: 34, lean: 0, bend: 4, hy: 0 }, 4).look(f(13), 'marah.2', 1.5); B.pose(f(13), { x: -0.25, z: 0.2, yaw: 60 }, 5).look(f(14), 'sadar.3', 2);
});

/* ═════════ Kocok ═════════ */
show.shot('kocok', 78, { cam: [{ f: 0, eye: [1.55, 2.1, 3.3], at: [0.12, 2.0, 0.1], mm: 42, via: 'out' }, { f: 40, eye: [1.4, 2.05, 2.9], at: [0.1, 1.98, 0.1], mm: 42, via: 'soft' }, { f: 78, eye: [1.35, 2.05, 2.6], at: [0.1, 2.0, 0.1], mm: 44 }], fstop: 5.6 }, (f) => {
  J.pose(f(-0.5), { ...flat, x: 0.42, z: 0.0, yaw: 12, hip: 0.92 }, 1, 'cut').look(f(-0.5), 'marah.2', 1, {}, 'cut').gaze(f(-0.5), null);
  const base = v(0.46, F + 0.86, 0.44), osc = (t: number, a: number, b: number, hz: number, amp: number) => (t > f(a) && t < f(b) ? amp * Math.sin(((t - f(a)) / 24) * hz * Math.PI * 2) * Math.min(1, (t - f(a)) / 2, (f(b) - t) / 2) : 0), tap = (t: number, n: number) => { const a = t - f(n); return a > 0 ? 0.09 * Math.exp(-a / 3) * Math.sin(a * 1.8) : 0; };
  const squash = (t: number) => ease(f(62), f(65), t) * (1 - ease(f(70), f(73), t));
  hold(f(-0.5), f(78), (t) => base.clone().add(v(0, osc(t, 0, 19, 5, 0.2) + osc(t, 24, 37, 6.5, 0.12) + 0.14 * ease(f(19), f(23), t) * (1 - ease(f(37), f(41), t)) + tap(t, 46) + tap(t, 51), 0)), 26, { wide: (t) => 0.17 - 0.075 * squash(t) });
  B.pose(f(-0.5), { ...flat, x: -0.42, z: 0.12, yaw: 50, hip: 0.92, A: [0.05, -0.4, 0.5] }, 1, 'cut').look(f(-0.5), 'sadar.3', 1, {}, 'cut').gaze(f(-0.5), (t) => H.headAt(t), 0.3, 0.1);
  // Atas bawah atas bawah. Kuncinya bergemerincing di dalam.
  const shake = (a: number, b: number, hz: number, amp: number) => { void amp; J.layer('hip', f(a), f(b), (t) => -0.028 * Math.sin((t / 24) * hz * Math.PI * 2 + 0.6)).layer('hp', f(a), f(b), (t) => 5 * Math.sin((t / 24) * hz * Math.PI * 2)); H.layer('ny', f(a), f(b), (t) => -0.11 * Math.sin((t / 24) * hz * Math.PI * 2 - 0.9)).layer('hp', f(a), f(b), (t) => 34 * Math.sin((t / 24) * hz * Math.PI * 2 - 1.2)).layer('wl', f(a), f(b), (t) => 0.7 * Math.sin((t / 24) * hz * Math.PI * 2 - 1.4)).layer('wr', f(a), f(b), (t) => 0.7 * Math.sin((t / 24) * hz * Math.PI * 2 - 1.4)); for (let n = a; n < b; n += 24 / hz / 2) cue(f(n), 'gemerincing', 0.7); };
  H.pose(f(-0.5), { lid: 0.3, brow: 0.9, browY: 0.6, W: 0.6, beak: 0.5, sq: 0, thick: 1 }, 1, 'cut').gaze(f(-0.5), null);
  shake(0, 19, 5, 0.36); J.look(f(5), 'ngeden.1', 1.5).look(f(12), 'marah.2', 1.5);
  B.look(f(6), 'selidik.2', 2).pose(f(6), { R: [0.02, 0.5, 0.34], hr: 14, hy: -10 }, 3); cue(f(2), 'petok panjang', 0.9);
  bursts.add('feather', f(6), world([0.5, 2.1, 0.5], f(6)), { n: 6, size: 0.04, speed: 0.8 }).add('feather', f(15), world([0.5, 2.1, 0.5], f(15)), { n: 5, size: 0.04, speed: 0.8 });
  // Dibalik. Benny menadah.
  H.pose(f(21), { tumble: 180, W: 1.5, lid: 0.22 }, 4).pose(f(38), { tumble: 0, W: 0.4 }, 4);
  J.pose(f(20), { hip: 0.97 }, 4).pose(f(38), { hip: 0.93 }, 4); shake(24, 37, 6.5, 0.18);
  J.look(f(23), 'ngeden.3', 1.5).look(f(31), 'ngeden.2', 1.5).look(f(38), 'selidik.1', 2);
  B.pose(f(21), { x: -0.05, z: 0.4, yaw: 74, hip: 0.6, bend: 10, A: [-0.1, -0.32, 0.72], hr: 0, hp: 18 }, 4).look(f(22), 'kagum.1', 2);
  // Ditempelkan telinga ke perutnya. Kling, kling. Betul, di situ.
  B.pose(f(40), { x: 0.02, z: 0.42, yaw: 96, hip: 0.86, bend: 16, hr: -30, hp: 0, A: [0.25, -0.7, 0.2] }, 4).look(f(41), 'selidik.3', 2).gaze(f(40), [0, 4, 3], 0, 2);
  cue(f(46), 'gemerincing', 1); cue(f(51), 'gemerincing', 1);
  B.look(f(47), 'sadar.1', 1.5).look(f(52), 'senang.2', 1.5).pose(f(54), { hr: 0, bend: 0, hip: 0.97, x: -0.3, z: 0.3, yaw: 40, R: [0.12, 0.3, 0.5] }, 3).kick(f(56), 'hp', 9, 5, 8).gaze(f(53), head(J), 0.3, 2);
  H.pose(f(40), { lid: 0.62, brow: 0, beak: 0, hr: 20 }, 4);
  // Diperas seperti akordeon.
  J.look(f(58), 'licik.2', 2).look(f(63), 'ngeden.4', 1.5).pose(f(64), { hip: 0.86, bend: 12 }, 2, 'slam');
  H.pose(f(64), { sq: 0.42, lid: 0.95, brow: 1, hr: 0, W: 0.2, hsq: 0.12, up: 1 }, 2, 'pop').buzz(f(64), f(70), 'hr', 6, 14); cue(f(64), 'peras', 0.9);
  const first = f(70), way = arc(world(v(0.45, 2.05, 0.75), first), world(v(-1.6, 1.0, 5.2), first), first, first + 12, 0.7);
  H.pose(first, { sq: -0.12, lid: 0.2, beak: 0.8, tail: 1 }, 1, 'pop').pose(first + 4, { sq: 0, beak: 0 }, 4); cue(first, 'pop telur', 1);
  prop(() => egg(0.042), (t) => (t >= first && t < first + 12 ? { p: way(t), e: [(t - first) * 0.8, 0, (t - first) * 0.5] } : null));
  J.look(first + 1, 'sadar.1', 1).look(first + 5, 'licik.3', 1.5).gaze(first, [-1, 2, 4], 0.3, 1.5); B.look(first + 1, 'sadar.2', 1).look(first + 6, 'senang.3', 1.5).gaze(first, [-1, 2, 4], 0.3, 1.5);
});

/* ═════════ Senapan telur ═════════ */
const shots: number[] = [];
const GUN = v(0.28, F + 0.84, 0.5), MUZZLE = (t: number) => world(GUN.clone().add(v(0, 0.02, 0.3)), t);
show.shot('senapan', 34, { cam: [{ f: 0, eye: [0.75, 1.95, 3.3], at: [0.1, 2.02, 0.2], mm: 36, via: 'out' }, { f: 34, eye: [0.6, 1.98, 2.9], at: [0.1, 2.04, 0.2], mm: 36 }], fstop: 5.6 }, (f) => {
  J.pose(f(-0.5), { ...flat, x: 0.28, z: 0.12, yaw: 0, hip: 0.88, lean: 4, stance: 0.17 }, 1, 'cut').look(f(-0.5), 'licik.3', 1, {}, 'cut').gaze(f(-0.5), [0.3, 1.5, 4], 0, 0.1);
  B.pose(f(-0.5), { ...flat, x: -0.42, z: 0.16, yaw: 20, hip: 0.92, A: [0.2, 0.1, 0.5] }, 1, 'cut').look(f(-0.5), 'senang.2', 1, {}, 'cut').gaze(f(-0.5), [-0.4, 1.4, 4], 0, 0.1);
  const bang = [4, 10, 15, 19.5, 23.5, 27, 30], jab = (t: number) => bang.reduce((m, n) => { const a = t - f(n); return a > -1.6 && a < 5 ? Math.max(m, a < 0 ? 1 + a / 1.6 : Math.exp(-a / 1.6)) : m; }, 0);
  hold(f(-0.5), f(34), (t) => GUN.clone().add(v(0, 0.02 * jab(t), -0.1 * jab(t))), 180, { wide: (t) => 0.17 - 0.07 * jab(t) });
  H.pose(f(-0.5), { sq: 0, lid: 0.4, brow: 0.8, W: 0.5, hp: 10, tail: 1, up: 1, N: [0, 0.03, 0.02] }, 1, 'cut');
  bang.forEach((n, i) => {
    const t = f(n); shots.push(t);
    J.kick(t, 'bend', -7, 8, 3).kick(t, 'hp', 6, 8, 3).look(t, i % 2 ? 'tawa.1' : 'marah.2', 1).look(t + 2, i % 2 ? 'licik.3' : 'licik.5', 1);
    H.pose(t, { sq: 0.34, lid: 0.95, beak: 0.9 }, 0.8, 'slam').pose(t + 1.4, { sq: 0, lid: 0.3, beak: 0.2 }, 2, 'pop'); cue(t, 'pop telur', 0.9);
    B.kick(t, 'hip', 0.05, 7, 4).pose(t, { A: [0.3, i % 2 ? 0.85 : 0.45, 0.25] }, 2, 'pop');
    const from = MUZZLE(t), to = world(v(-0.9 + (i * 0.73) % 2.0, 1.55, 5.6), t), fly = arc(from, to, t, t + 7, 0.28);
    prop(() => egg(0.042), (q) => (q >= t && q < t + 7 ? { p: fly(q), e: [(q - t) * 0.9, 0.3 * i, 0] } : null)); bursts.add('puff', t, from, { n: 3, size: 0.04, speed: 0.5, life: 7 });
  });
  B.look(f(8), 'tawa.1', 2).look(f(18), 'senang.3', 2);
});
/** Telur mengenai muka: terbang masuk, plok, meleleh. */
const hitFace = (who: 'moe' | 'rosa' | 'billy' | 'walt', t: number, from: V3, at: V3, tilt: V3, size = 0.11, until = 1e9) => {
  const h = { moe: M, rosa: R, billy: K, walt: W }[who], end = (q: number) => h.part('head', q, [at[0], at[1], at[2] + 0.03]);
  prop(() => egg(0.042), (q) => (q >= t - 5 && q < t ? { p: v(...from).applyMatrix4(new T.Matrix4().makeTranslation(-1.5, 0, 1.6)).lerp(end(t), (q - t + 5) / 5), e: [q, 0, q * 0.7] } : null));
  wear(who, () => splat(YOLK, size, t % 7), (q) => { const a = q - t; return a >= 0 && q < until ? { p: v(at[0], at[1] - 0.018 * ease(0, 30, a), at[2]), e: tilt, s: [Math.min(1, 0.5 + a / 3), Math.min(1.15, 0.4 + a / 3) , 1] } : null; });
  cue(t, 'plok', 1); bursts.add('shell', t, end(t), { n: 7, size: 0.022, speed: 1.4, floor: 0.01 });
};
const outside = { spin: 0, tumble: 0, turn: 0, air: 0, lw: 0, rw: 0 };
const pieHand = show.length;
show.shot('kena moe', 26, { cam: [{ f: 0, eye: [0.2, 1.72, 1.6], at: [-0.55, 1.58, 4.0], mm: 46, via: 'out' }, { f: 26, eye: [0.1, 1.7, 1.95], at: [-0.55, 1.6, 4.0], mm: 50 }], fstop: 4, jolts: [[8, 0.25]] }, (f) => {
  M.pose(f(-0.5), { ...flat, ...outside, x: -0.75, z: 4.6, yaw: 172, hip: 0.95, R: [0.35, 0.1, 0.45], L: [0.3, 0.55, 0.35], hr: 0, hy: 0 }, 1, 'cut').look(f(-0.5), 'marah.3', 1, {}, 'cut').gaze(f(-0.5), [0.2, 2.1, 0.3], 0, 0.1).pose(f(-0.5), { z: 4.05, x: -0.6 }, 8, 'line').kick(f(1), 'ly', 0.2, 5, 9);
  M.look(f(4), 'sadar.3', 1).pose(f(8), { hp: 24, bend: -12, lean: -8, A: [0.7, 0.3, 0.2], hsq: -0.14 }, 1, 'slam').look(f(8), 'sakit.5', 0.8).pose(f(11), { hp: 0, bend: 2, lean: 0, hsq: 0 }, 3, 'pop'); hitFace('moe', f(8), [0.2, 2.0, 1.2], [0.02, 0.145, 0.15], [-0.72, 0, 0.3], 0.105);
  M.look(f(11), 'silau.1', 1).look(f(14), 'telan.1', 1).look(f(17), 'marah.4', 1.5).pose(f(17), { A: [0.45, -0.3, 0.35], hip: 0.99 }, 3).tremble(f(17), f(26), 1); cue(f(17), 'geram', 0.9);
});
prop(() => pie(), (t) => { const a = t - pieHand; return a >= -1 && a < 8 ? { p: M.part('R', t).add(v(0, 0.03, 0)) } : a >= 8 && a < 22 ? { p: M.part('R', pieHand + 7.9).add(v(0.1 + a * 0.012, 0.35 - 0.02 * (a - 8 - 5) ** 2 + 0.2, -0.1)), e: [a * 0.4, 0, a * 0.3] } : null; });
show.shot('kena rosa', 32, { cam: [{ f: 0, eye: [2.75, 1.72, 2.75], at: [0.72, 1.4, 3.85], mm: 38, via: 'out' }, { f: 32, eye: [2.4, 1.66, 2.6], at: [0.72, 1.46, 3.95], mm: 40 }], fstop: 4, jolts: [[20, 0.25]] }, (f) => {
  R.pose(f(-0.5), { ...flat, ...outside, x: 0.8, z: 4.1, yaw: 172, hip: 0.86, L: [0.05, -0.16, 0.55], R: [0.0, -0.2, 0.6], bend: 10, hy: 0, hp: 0 }, 1, 'cut').look(f(-0.5), 'takut.4', 1, {}, 'cut').gaze(f(-0.5), [0.3, 2.1, 0.3], 0, 0.1);
  // Moe mengelap telur dari alisnya, lalu menertawakan Rosa. Sampai Rosa menoleh.
  M.pose(f(-0.5), { yaw: 150, L: [0.35, -0.6, 0.2], R: [-0.1, 0.42, 0.36] }, 1, 'cut').look(f(-0.5), 'kesal.1', 1, {}, 'cut').layer('rx', f(0), f(16), (t) => 0.2 * Math.sin(t * 0.9)).pose(f(16), { R: [0.3, -0.6, 0.25], yaw: 120 }, 3).look(f(16), 'selidik.1', 2).look(f(22), 'tawa.1', 1.5).pose(f(22), { R: [0.25, 0.1, 0.85], L: [0.0, -0.4, 0.4], bend: 14 }, 2.5, 'pop').layer('hip', f(22), f(32), (t) => 0.02 * Math.sin(t * 2.2));
  cue(f(5), 'plok', 0.8); bursts.add('shell', f(5), world(v(0.72, 1.42, 3.0), 0), { n: 5, size: 0.02, speed: 1.1, floor: 0.01 }); R.kick(f(5), 'oz', -0.06, 6, 4).kick(f(5), 'rz', -0.14, 7, 4);
  R.look(f(9), 'sadar.3', 1.5).pose(f(10), { R: [0.42, -0.5, 0.42], hip: 0.98, bend: 0, hp: 8, hy: -26 }, 4).look(f(12), 'licik.4', 2).look(f(16), 'senang.5', 2);
  R.pose(f(20), { hp: 26, bend: -10, lean: -8, A: [0.6, 0.3, 0.2], hsq: -0.14 }, 1, 'slam').look(f(20), 'sakit.5', 0.8).pose(f(23), { hp: 2, bend: 2, lean: 0, hsq: 0 }, 3, 'pop').look(f(24), 'teriak.1', 1.5).tremble(f(24), f(32), 1.2); hitFace('rosa', f(20), [0.3, 2.0, 1.2], [-0.03, 0.16, 0.12], [-0.9, 0.1, -0.4], 0.105); cue(f(24), 'jerit', 0.7);
});
const parasolFrom = show.length - 32;
export const parasolOn = { from: parasolFrom };
prop(parasol, (t) => { const a = t - parasolFrom; if (a < -1 || a > 32) return null; const p = R.part('R', t), open = ease(8, 14, a); return { p, e: [-1.32 + 1.1 * open, 0, 0.28 - 1.3 * open], s: 0.58 }; });
prop(() => splat(YOLK, 0.12, 3), (t) => { const a = t - parasolFrom - 5; if (a < 0 || a > 27) return null; const p = R.part('R', t), open = ease(4, 9, a); return open > 0.02 && a > 9 ? null : { p: p.add(v(0.02, 0.16, -0.62)), e: [0.2, Math.PI, 0.4], s: Math.min(1, 0.4 + a / 3) }; });
show.shot('kena billy', 30, { cam: [{ f: 0, eye: [-0.35, 1.3, 2.0], at: [0.0, 1.02, 4.2], mm: 48, via: 'out' }, { f: 30, eye: [-0.25, 1.28, 2.25], at: [0.0, 1.04, 4.2], mm: 52 }], fstop: 4 }, (f) => {
  M.pose(f(-0.5), { x: 40 }, 1, 'cut'); R.pose(f(-0.5), { x: 40 }, 1, 'cut');
  K.pose(f(-0.5), { ...flat, ...outside, x: 0.02, z: 4.25, yaw: 188, hip: 0.96, R: [-0.06, -0.36, 0.5], L: [0.25, -0.75, 0.15], hy: 0, hp: 0 }, 1, 'cut').look(f(-0.5), 'ngiler.2', 1, {}, 'cut').gaze(f(-0.5), null);
  for (const n of [0, 4, 8]) { K.look(f(n), 'ngiler.2', 1, { lick: 1.2 }).look(f(n + 2), 'senang.5', 1).kick(f(n), 'hp', 5, 6, 3); cue(f(n + 1), 'jilat', 0.6); }
  cue(f(10), 'plok', 0.9); K.kick(f(10), 'rx', 0.16, 7, 4).kick(f(10), 'hr', 8, 6, 4).look(f(11), 'telan.1', 1);
  K.look(f(14), 'ngiler.2', 1, { lick: 1.3 }).kick(f(14), 'hp', 5, 6, 3).look(f(17), 'bingung.1', 1.5).look(f(20), 'jijik.1', 1.5, { lick: 1.4 }).pose(f(20), { bend: -6, R: [0.2, 0.05, 0.6], hsq: -0.05 }, 2.5).look(f(25), 'marah.1', 1.5).pose(f(25), { hip: 0.99, bend: 4, hp: -6, hsq: 0 }, 2.5, 'pop'); cue(f(20), 'huek', 0.7); cue(f(25), 'geram', 0.6);
});
const candyFrom = show.length - 30, candyAt = (t: number) => K.part('R', t);
prop(lollipop, (t) => { const a = t - candyFrom; return a >= -1 && a < 10 ? { p: candyAt(t), e: [0.12, 0.2, 0.1], s: 0.86 } : a >= 10 && a < 24 ? { p: candyAt(candyFrom + 10).add(v(-0.04 * (a - 10), 0.1 + 0.075 * (a - 10) - 0.009 * (a - 10) ** 2, 0.03 * (a - 10))), e: [a * 0.5, 0, a * 0.4], s: 0.86 } : null; });
prop(() => { const g = new T.Group(), s = splat(YOLK, 0.075, 5); s.position.set(0, 0.26, 0); s.rotation.y = Math.PI; g.add(s); const st = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.22, 8), new T.MeshBasicMaterial({ color: 0xffffff })); st.position.y = 0.11; g.add(st); return g; }, (t) => { const a = t - candyFrom; return a >= 10 && a < 30 ? { p: candyAt(t), e: [0.12, 0.2, 0.1], s: 0.86 } : null; });
prop(() => egg(0.042), (t) => { const a = t - candyFrom; return a >= 5 && a < 10 ? { p: world(v(0.2, 2.0, 1.4), t).lerp(candyAt(candyFrom + 10).add(v(0, 0.25, 0)), (a - 5) / 5), e: [t, 0, t] } : null; });

/* ═════════ Telur terakhir ═════════ */
const t18 = (t0: number) => (t: number) => { const a = t - t0; return a > 0 ? 0.13 * Math.exp(-a / 4) * Math.sin(a * 1.8) : 0; };
const EGG_R = 0.105;
show.shot('telur terakhir', 92, { cam: [{ f: 0, eye: [0.5, 2.05, 3.5], at: [0.02, 2.02, 0.1], mm: 42, via: 'out' }, { f: 44, eye: [0.35, 2.02, 3.1], at: [0.0, 2.02, 0.15], mm: 42, via: 'soft' }, { f: 92, eye: [0.05, 2.1, 2.75], at: [-0.04, 2.0, 0.2], mm: 42 }], fstop: 4 }, (f) => {
  const E = eggLife; E.pop = f(46); E.open = f(82);
  J.pose(f(-0.5), { ...flat, x: 0.36, z: 0.0, yaw: -22, hip: 0.94 }, 1, 'cut').look(f(-0.5), 'licik.5', 1, {}, 'cut').gaze(f(-0.5), [0.05, F + 1.25, 0.55], 0, 0.1);
  B.pose(f(-0.5), { ...flat, x: -0.4, z: 0.02, yaw: 24, hip: 0.95, A: [0.05, -0.5, 0.45] }, 1, 'cut').look(f(-0.5), 'senang.5', 1, {}, 'cut').gaze(f(-0.5), (t) => H.headAt(t), 0.2, 0.1);
  const nip = [4, 11], pinch = (t: number) => Math.max(...nip.map((n) => { const a = t - f(n); return a < 0 ? Math.max(0, 1 + a / 1.4) : Math.exp(-a / 2); }), ease(f(26), f(34), t) * (1 - ease(E.pop - 0.5, E.pop, t))), jig = t18(f(18));
  const at0 = v(0.06, F + 0.84, 0.46), low = v(0.52, F + 0.46, 0.34);
  hold(f(-0.5), f(92), (t) => at0.clone().lerp(low, ease(E.pop + 2, E.pop + 9, t)).add(v(0, jig(t), 0)), (t) => 20 + 40 * ease(E.pop, E.pop + 8, t), { wide: (t) => 0.18 - 0.07 * pinch(t) + 0.06 * ease(f(28), f(40), t) * (1 - ease(E.pop - 0.5, E.pop, t)) });
  H.pose(f(-0.5), { sq: 0, lid: 0.8, brow: 0.6, W: 0.1, hp: -10, hr: 14, beak: 0.2, tail: 0, N: [0, -0.02, 0.02], up: 0.8 }, 1, 'cut');
  // Diperas: kosong. Diperas lagi: cuma angin. Dikocok: masih ada!
  const squeeze = (n: number) => { J.kick(f(n), 'bend', 5, 6, 3); H.pose(f(n), { sq: 0.3, beak: 0.6 }, 1.2, 'slam').pose(f(n + 3), { sq: 0, beak: 0.1 }, 3, 'pop'); };
  squeeze(4); cue(f(4), 'kempes', 0.7); J.look(f(7), 'sadar.3', 1.5); squeeze(11); cue(f(11), 'kempes', 0.6); J.look(f(12), 'ngeden.4', 1.5).look(f(15), 'bingung.1', 1.5);
  cue(f(18), 'gemerincing', 1); J.look(f(21), 'licik.3', 1.5); B.look(f(20), 'sadar.1', 1.5).look(f(24), 'marah.2', 1.5);
  // Dua lawan satu.
  B.pose(f(24), { x: -0.36, yaw: 44, lean: 9, hip: 0.86 }, 4); J.pose(f(26), { yaw: -30, lean: 8, hip: 0.86 }, 4);
  B.pin('L', f(26), f(45), v(0.02, F + 0.7, 0.62).toArray(), { in: 3, out: 1 }).pin('R', f(26), f(45), v(-0.1, F + 0.92, 0.56).toArray(), { in: 3, out: 1 });
  H.pose(f(28), { belly: 0.35, lid: 0.98, brow: 1.2, hsq: 0.1, hr: 0, hp: 18 }, 5).pose(f(36), { belly: 0.8, hsq: 0.18, thick: 1.15, comb: 1 }, 6).buzz(f(28), f(46), 'hr', 8, 15).buzz(f(28), f(46), 'pitch', 6, 13); for (const n of [28, 34, 40]) cue(f(n), 'peras', 0.6 + (n - 28) * 0.03);
  J.look(f(28), 'ngeden.1', 1.5).look(f(35), 'ngeden.5', 1.5).look(f(41), 'ngeden.2', 1.5).tremble(f(28), f(46), 1.2); B.look(f(29), 'ngeden.4', 1.5).look(f(36), 'ngeden.1', 1.5).look(f(42), 'ngeden.3', 1.5).tremble(f(28), f(46), 1.1);
  // PLOP. Telur besar jatuh di telapak Benny.
  H.pose(E.pop, { belly: -0.12, sq: -0.2, lid: 0.25, brow: 0.3, beak: 1, hsq: 0, thick: 0.85, comb: 0 }, 1.5, 'pop').pose(f(52), { sq: 0.04, belly: 0, lid: 0.86, beak: 0.3, hp: -30, N: [0, -0.1, 0.03], thick: 0.95, hr: -20 }, 6); cue(E.pop, 'pop besar', 1); cue(f(53), 'helaan ayam', 0.7);
  B.pose(f(45), { hip: 0.72, bend: 14, lean: 0, yaw: 26, L: [-0.2, -0.5, 0.56], R: [-0.08, -0.5, 0.56], x: -0.32 }, 3).look(f(47), 'sadar.2', 1.2).pose(f(55), { hip: 0.94, bend: 4, L: [-0.2, -0.6, 0.55], R: [-0.08, -0.6, 0.55] }, 5).gaze(f(47), [-0.1, F + 0.85, 0.55], 0.3, 2);
  J.look(f(47), 'sadar.1', 1.2).pose(f(49), { lean: 2, yaw: -34, hip: 0.92, bend: 8 }, 5).gaze(f(48), [-0.1, F + 0.85, 0.55], 0.3, 2);
  // Telurnya bergoyang, retak, terbuka.
  for (const n of [60, 66, 71]) cue(f(n), 'krek', 0.6 + (n - 60) * 0.03);
  J.look(f(60), 'selidik.2', 2).look(f(67), 'kagum.1', 2); B.look(f(61), 'bingung.2', 2).look(f(68), 'kagum.1', 2);
  J.look(E.open, 'kagum.2', 2).pose(E.open, { hsq: 0.05, hp: -8 }, 3); B.look(E.open + 1, 'kagum.2', 2).pose(E.open, { hsq: 0.05, hp: -8 }, 3); cue(E.open, 'krek', 1); cue(E.open + 2, 'surga', 1);
});
const eggAt = (t: number) => { const a = Math.max(0, t - eggLife.pop), palm = B.part('L', t).lerp(B.part('R', t), 0.5).add(v(0, EGG_R * 1.32 + 0.02, 0)); return a < 5 ? H.headAt(eggLife.pop).add(v(-1.5 - 0.15, -0.3, 1.6)).lerp(palm, (a / 5) ** 1.6) : palm; };
const wob = (t: number) => [60, 66, 71].reduce((s, n) => { const a = t - (eggLife.pop - 46 + n); return a > 0 ? s + 0.3 * Math.exp(-a / 3) * Math.sin(a * 2.2) : s; }, 0);
export const lastEgg = () => {
  const { group, top, low } = crackedEgg(EGG_R);
  return { group, set: (t: number) => { const on = t >= eggLife.pop && t < eggLife.open + 34; group.visible = on; if (!on) return; group.position.copy(eggAt(t)); group.rotation.set(0, 0.3, wob(t)); const o = ease(eggLife.open, eggLife.open + 6, t); top.position.set(-0.13 * o, 0.09 * o + 0.05 * Math.sin(o * Math.PI), 0); top.rotation.z = 1.5 * o; low.position.y = 0; } };
};
export const eggSpot = (t: number) => eggAt(t);

/* ═════════ Bersinar ═════════ */
show.shot('bersinar', 82, { cam: [{ f: 0, eye: [0.62, 1.55, 1.75], at: [0.0, 2.18, 0.1], mm: 38, via: 'out' }, { f: 26, eye: [0.7, 1.6, 1.95], at: [0.0, 2.2, 0.1], mm: 38, via: 'soft' }, { f: 44, eye: [1.1, 2.1, 3.7], at: [0.0, 2.05, 0], mm: 40, via: 'out' }, { f: 82, eye: [0.9, 2.1, 3.9], at: [0, 2.0, 0], mm: 40 }], fstop: 5.6 }, (f) => {
  J.pose(f(-0.5), { ...flat, x: 0.26, z: 0.02, yaw: -26, hip: 0.92, bend: 8, hp: -6, R: [-0.2, -0.3, 0.6] }, 1, 'cut').look(f(-0.5), 'kagum.2', 1, {}, 'cut').gaze(f(-0.5), [-0.05, F + 0.85, 0.5], 0.2, 0.1);
  B.pose(f(-0.5), { ...flat, x: -0.28, z: 0.04, yaw: 30, hip: 0.94, bend: 4, hp: -6, L: [-0.2, -0.6, 0.55], R: [-0.08, -0.6, 0.55] }, 1, 'cut').look(f(-0.5), 'kagum.2', 1, {}, 'cut').gaze(f(-0.5), [-0.05, F + 0.85, 0.5], 0.2, 0.1);
  J.look(f(8), 'kagum.3', 3); B.look(f(10), 'senang.4', 3).look(f(17), 'kagum.3', 2);
  // Kuncinya diangkat tinggi.
  eggLife.take = f(13); J.pin('R', f(10), f(14), (t) => eggAt(t).add(v(0, 0.1, 0)), { in: 3, out: 2, space: 'world' }).pose(f(14), { R: [0.1, 0.95, 0.35], hp: 24, hip: 0.98, bend: 0, hsq: 0.06 }, 3, 'pop').look(f(15), 'senang.3', 1.5).gaze(f(14), [0.1, 3.4, 0.5], 0.2, 2); cue(f(15), 'ting', 1);
  B.pose(f(16), { hp: 22, hip: 0.98, bend: 0, A: [0.3, 0.6, 0.35] }, 3, 'pop').gaze(f(15), [0.1, 3.4, 0.5], 0.2, 2).look(f(22), 'senang.3', 2);
  // Ayamnya dipeluk, dicium, lalu dilempar begitu saja.
  // Dikempit di lengan kiri Jack, lalu diangkat ke muka untuk dicium.
  const tuck = v(0.6, F + 0.56, 0.2), kiss = v(0.36, F + 0.98, 0.42), fling = v(0.62, F + 1.5, -0.2);
  const birdAt = (t: number) => tuck.clone().lerp(kiss, ease(f(25), f(29), t)).lerp(tuck, ease(f(38), f(42), t)).lerp(fling, ease(f(43), f(47), t));
  H.carry(f(-0.5), f(47), (t) => ({ p: world(birdAt(t), t), yaw: 62 - 30 * ease(f(25), f(29), t) })); J.pin('L', f(-0.5), f(47), (t) => birdAt(t).add(v(0.06, -0.06, 0.06)), { in: 0, out: 1, stretch: 1.3 });
  H.pose(f(-0.5), { lid: 0.9, hp: -26, N: [0, -0.1, 0.03], sq: 0, belly: 0, hr: -16, W: 0.1, beak: 0.2 }, 1, 'cut');
  J.pose(f(27), { hy: 22, hp: -4 }, 3).look(f(30), 'cinta.1', 1.5, { mouthW: 0.1, mouthOpen: 0.2, mouthRound: 1, eyeOpen: 0.05, lidL: 0, lidR: 0 }).pose(f(31), { hp: -16 }, 2).pose(f(35), { hp: 2 }, 2).look(f(35), 'senang.2', 1.5); cue(f(32), 'cup', 0.9); H.pose(f(32), { lid: 0.3, brow: 0.4, hsq: -0.12, N: [0, 0, 0], hp: 0, hr: 0 }, 2, 'pop').pose(f(36), { hsq: 0, lid: 0.5 }, 3);
  J.pose(f(41), { twist: 20 }, 3).pose(f(46), { L: [0.35, 0.85, -0.45], twist: -26, bend: -8 }, 2.5, 'slam'); cue(f(46), 'wus', 0.9);
  // Terbang lewat atas jeruji, jatuh di debu.
  const land = f(61);
  H.pose(f(47), { x: 0.2, y: F + 1.6, z: -0.2, yaw: 150, air: 1, lid: 0.2, brow: 1, beak: 1, W: 1.4 }, 0.1, 'cut').flap(f(47), land, 11, 0.8, 1).pose(f(47), { x: -0.7, z: -2.3 }, 14, 'line').layer('y', f(47), land, (_, u) => (F + 1.6) * (1 - u) + 1.1 * 4 * u * (1 - u) * 0.5, true).pose(land, { y: 0, air: 0, sq: -0.4, W: 0.9 }, 0.5, 'cut').pose(land + 1, { sq: 0, W: 0 }, 4, 'pop'); cue(f(47), 'petok kaget', 0.9); cue(land, 'gedebuk', 0.7); bursts.add('puff', land, world(v(-0.7, 0.05, -2.3), 0), { n: 9, size: 0.12, speed: 1.1 });
  // Menari: gandeng tangan, berputar.
  J.look(f(50), 'senang.3', 1.5).pose(f(50), { x: 0.3, z: 0.06, yaw: -70, L: [0.4, -0.05, 0.62], R: [0.2, 0.9, 0.2], twist: 0, bend: 0, hp: 6 }, 3).gaze(f(50), null); B.look(f(50), 'tawa.1', 1.5).pose(f(50), { x: -0.3, z: 0.06, yaw: 76, R: [0.4, -0.05, 0.62], L: [0.2, 0.9, 0.2], hp: 6 }, 3).gaze(f(50), null);
  const mid = v(0, 0, 0.05), spinA = (t: number) => ((t * 16) * Math.PI) / 180;
  for (const [h, o] of [[J, 0], [B, Math.PI]] as const) h.layer('x', f(54), f(81.9), (t) => mid.x + 0.32 * Math.cos(spinA(t) + o), { set: true, in: 2, out: 0 }).layer('z', f(54), f(81.9), (t) => mid.z + 0.3 * Math.sin(spinA(t) + o), { set: true, in: 2, out: 0 }).layer('yaw', f(54), f(81.9), (t) => (o ? 76 : -70) - t * 16, { set: true, in: 2, out: 0 });
  for (let n = 54; n < 82; n += 6) { J.hop(f(n), 5, 0.1); B.hop(f(n + 3), 5, 0.12); cue(f(n), 'tap', 0.5); cue(f(n + 3), 'tap', 0.5); }
  J.layer('hr', f(54), f(81.9), (t) => 14 * Math.sin(t * 0.55)); B.layer('hr', f(54), f(81.9), (t) => -14 * Math.sin(t * 0.55));
});
