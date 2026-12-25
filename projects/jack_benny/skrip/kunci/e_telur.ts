/** Kunci · babak 5: kuncinya di dalam ayam. Dikocok, diperas, jadi senapan telur, sampai telur terakhir. */
import * as T from 'three';
import { crackedEgg, egg, lollipop, parasol, pie, splat } from 'rigmo/assets/slapstick';
import type { V3 } from 'rigmo/sim/acting/human';
import { calm } from 'rigmo/sim/acting/show';
import { F, arc, beat, benny as B, billy as K, bursts, cue, hen as H, inSet, jack as J, moe as M, on, prop, rosa as R, say, secs, show, v, walt as W, wear, world } from './panggung';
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
export const eggLife = { pop: 0, open: 0, take: 0, cracks: [] as number[] };

/* ═════════ Tangkap ═════════ */
const HENMID = (t: number) => H.headAt(t).add(v(0, -0.12, 0));
show.shot('tangkap', 30, { fstop: 5.6, jolts: [[10, 0.3]], tempo: [[4.4, 9.4, 2.4]], cam: [{ f: 0, eye: [2.7, 2.24, 3.7], at: [1.45, 2.02, 0], mm: 44, via: 'line' }, { f: 4, mm: 46, via: 'soft' }, { f: 12, eye: [2.3, 2.2, 3.7], at: [0.75, 2.02, 0.15], mm: 44, via: 'line' }, { f: 30, eye: [1.7, 2.14, 3.6], at: [0.3, 2.02, 0.1], mm: 44, via: 'line' }] }, (f) => {
  J.pose(f(-0.5), { ...flat, x: 0.98, z: -0.12, yaw: 84, hip: 0.86, lean: 14, bend: 12, A: [0.12, 0.0, 1.2] }, 1, 'cut').look(f(-0.5), 'marah.3', 1, {}, 'cut').gaze(f(-0.5), [1.7, 2.25, -0.25], 0, 0.1);
  B.pose(f(-0.5), { ...flat, x: 0.3, z: 0.34, yaw: 66, hip: 0.92, A: [0.3, 0.3, 0.3] }, 1, 'cut').look(f(-0.5), 'takut.2', 1, {}, 'cut').gaze(f(-0.5), (t) => H.headAt(t), 0.2, 0.1);
  const henMid = (s: number) => (t: number) => { const h = H.headAt(t); return h.add(v(0.12, -0.25, s * 0.13)); };
  J.pin('L', f(0), f(4.99), henMid(-1), { in: 2, out: 0, stretch: 1.6 }).pin('R', f(0), f(4.99), henMid(1), { in: 2, out: 0, stretch: 1.6 });
  H.pose(f(1), { lid: 0.18, brow: 0.8, browY: 1, beak: 0.9, W: 1.2, up: 1, comb: 1 }, 1.5, 'pop'); cue(f(2), 'petok kaget', 1);
  // Ditarik lewat celah jeruji: ayamnya jadi panjang dan tipis, lalu POP.
  const go = f(5), pop = f(10);
  const out = v(1.95, 1.94, -0.32), mid = v(1.36, 2.05, -0.13), inn = v(0.72, F + 0.98, 0.42);
  hold(go, f(30), (t) => (t < f(7.5) ? out.clone().lerp(mid, ease(go, f(7.5), t)) : mid.clone().lerp(inn, ease(f(7.5), f(12), t)).add(v(0, 0.05 * Math.sin((t - f(12)) * 0.7) * Math.exp(-Math.max(0, t - f(12)) / 6), 0))), (t) => (t < pop ? -90 : 40), { dir: [0.3, 0, 1], wide: (t) => (t < pop ? 0.11 : 0.17) });
  J.pose(go, { x: 0.45, lean: -10, bend: -6, hip: 0.9, twist: 0 }, 5, 'slam').look(go, 'ngeden.1', 1); cue(go, 'karet tarik', 0.9);
  H.pose(f(6), { sq: 0.7, thick: 0.72, W: 0.1 }, 1.5).pose(pop, { sq: 0, thick: 1, W: 1.3 }, 3, 'flop'); cue(pop, 'pop', 1);
  bursts.add('feather', f(9), world([1.4, 2.1, -0.1], f(9)), { n: 14, size: 0.05, speed: 1.1 });
  J.pose(f(14), { yaw: 24, lean: 0, bend: 4, hy: 0 }, 5).look(f(13), 'marah.2', 1.5); B.pose(f(13), { x: -0.25, z: 0.2, yaw: 60 }, 6).look(f(14), 'sadar.3', 2);
  // Muka ketemu muka: Jack melotot ke ayam, ayam menciut.
  H.pose(f(17), { W: 0.1, hy: -30, lid: 0.3, brow: 1, N: [0, -0.02, -0.04], beak: 0.1, comb: 0 }, 3); J.gaze(f(14), HENMID, 0.1, 2).look(f(20), 'marah.4', 2);
});

/* ═════════ Kocok ═════════ */
// Keluarin! Dikocok tiga kali, tiap teriakan satu kocokan. Ada bunyinya. Dibalik. Didengarkan. Diperas. PLOP.
const CRY = [0, 1, 2].map((n) => on(3, 'j_keluarin', n)), HEAR = 3 + beat(secs('j_keluarin')) + 5, FLIP = HEAR + beat(secs('b_bunyi')) + 6, BACK = FLIP + 28, EAR = BACK + 6, HERE = EAR + 16, WRING = HERE + beat(secs('b_disini')) + 3, PLOP = WRING + beat(secs('j_peras')) + 14, WHAT = PLOP + 19, AHA = WHAT + beat(secs('b_telur')) + 6, COCK = on(AHA, 'j_peluru', 1), SHAKEN = AHA + beat(secs('j_peluru')) + 10;
const popPath = { at: null as null | ((t: number) => T.Vector3) };
show.shot('kocok', SHAKEN, { join: true, fstop: 5.6, cam: [{ f: 0 }, { f: 6, eye: [1.5, 2.12, 3.6], at: [0.14, 2.13, 0.1], mm: 41, via: 'line' }, { f: HEAR - 2, eye: [1.4, 2.12, 3.3], at: [0.1, 2.14, 0.1], mm: 42, via: 'soft' }, { f: HEAR + 4, eye: [1.2, 2.14, 3.2], at: [-0.08, 2.2, 0.15], mm: 49, via: 'line' }, { f: FLIP - 2, mm: 50, via: 'soft' }, { f: FLIP + 6, eye: [1.4, 2.1, 3.4], at: [0.12, 2.06, 0.1], mm: 41, via: 'line' }, { f: BACK, mm: 42, via: 'soft' },
  // Telinga di perut ayam.
  { f: EAR + 6, eye: [0.95, 2.08, 3.0], at: [0.2, 2.08, 0.35], mm: 56, via: 'line' }, { f: HERE - 1, mm: 60, via: 'soft' }, { f: HERE + 8, eye: [1.2, 2.1, 3.3], at: [0.1, 2.12, 0.1], mm: 43, via: 'line' }, { f: WRING + 10, eye: [1.1, 2.08, 3.1], at: [0.14, 2.1, 0.15], mm: 44, via: 'soft' }, { f: PLOP, eye: [1.0, 2.08, 3.0], at: [0.18, 2.1, 0.2], mm: 46, via: 'line' },
  // Kamera melirik telurnya terbang, lalu kembali ke muka Jack yang baru dapat ide.
  { f: PLOP + 9, eye: [1.05, 2.12, 3.2], at: [-0.35, 2.12, 0.5], mm: 41, via: 'line' }, { f: WHAT - 3, mm: 41, via: 'soft' }, { f: WHAT + 4, eye: [1.0, 2.14, 3.1], at: [0.04, 2.16, 0.1], mm: 46, via: 'line' }, { f: AHA + 10, eye: [0.8, 2.16, 2.9], at: [0.34, 2.28, 0.1], mm: 60, via: 'soft' }, { f: COCK - 2, mm: 63, via: 'soft' }, { f: COCK + 9, eye: [0.9, 2.1, 3.4], at: [0.14, 2.14, 0.1], mm: 42, via: 'line' }, { f: SHAKEN, eye: [0.85, 2.08, 3.3], mm: 43 }] }, (f) => {
  J.pose(f(0), { ...flat, x: 0.42, z: 0.0, yaw: 12, hip: 0.92 }, 6, 'soft').look(f(0), 'marah.3', 2).gaze(f(1), null);
  const base = v(0.46, F + 0.86, 0.44), HZ = 4.2, bursts3 = CRY.map((n) => [n, n + 12] as const), rock2 = [FLIP + 9, FLIP + 25] as const;
  const env = (t: number, a: number, b: number) => (t > f(a) && t < f(b) ? Math.min(1, (t - f(a)) / 2, (f(b) - t) / 2) : 0), osc = (t: number, a: number, b: number, hz: number, amp: number) => amp * env(t, a, b) * Math.sin(((t - f(a)) / 24) * hz * Math.PI * 2), tap = (t: number, n: number) => { const a = t - f(n); return a > 0 ? 0.09 * Math.exp(-a / 3.4) * Math.sin(a * 1.4) : 0; };
  const squash = (t: number) => ease(f(WRING + 3), f(WRING + 8), t) * (1 - ease(f(PLOP), f(PLOP + 3), t)), gun = v(0.28, F + 0.84, 0.5);
  hold(f(-0.01), f(SHAKEN), (t) => base.clone().add(v(0, bursts3.reduce((s, [a, b]) => s + osc(t, a, b, HZ, 0.19), 0) + osc(t, rock2[0], rock2[1], 5.2, 0.12) + 0.14 * ease(f(FLIP), f(FLIP + 6), t) * (1 - ease(f(BACK), f(BACK + 6), t)) + tap(t, EAR + 6) + tap(t, EAR + 12), 0)).lerp(gun, ease(f(COCK), f(COCK + 6), t)).add(v(0, 0.06 * Math.exp(-Math.max(0, t - f(COCK + 8)) / 3) * (t > f(COCK + 8) ? Math.sin((t - f(COCK + 8)) * 1.5) : 0), 0)), (t) => 26 + 154 * ease(f(COCK - 2), f(COCK + 6), t), { wide: (t) => 0.17 - 0.075 * squash(t) });
  B.pose(f(0), { ...flat, x: -0.42, z: 0.12, yaw: 50, hip: 0.92, A: [0.05, -0.4, 0.5] }, 6, 'soft').look(f(1), 'sadar.3', 2).gaze(f(1), (t) => H.headAt(t), 0.3, 2);
  // Atas bawah atas bawah. Kuncinya bergemerincing di dalam.
  const shake = (a: number, b: number, hz: number) => { const w = (t: number, ph: number) => Math.sin((t / 24) * hz * Math.PI * 2 + ph); J.layer('hip', f(a), f(b), (t) => -0.028 * w(t, 0.6)).layer('hp', f(a), f(b), (t) => 5 * w(t, 0)); H.layer('ny', f(a), f(b), (t) => -0.11 * w(t, -0.9)).layer('hp', f(a), f(b), (t) => 34 * w(t, -1.2)).layer('wl', f(a), f(b), (t) => 0.7 * w(t, -1.4)).layer('wr', f(a), f(b), (t) => 0.7 * w(t, -1.4)); for (let n = a; n < b; n += 24 / hz / 2) cue(f(n), 'gemerincing', 0.7); };
  H.pose(f(0), { lid: 0.3, brow: 0.9, browY: 0.6, W: 0.6, beak: 0.5, sq: 0, thick: 1, hy: 0, N: [0, 0, 0] }, 3).gaze(f(-0.4), null);
  say(f(3), 'j_keluarin', { nod: 0.3 }); bursts3.forEach(([a, b], i) => { shake(a, b, HZ); J.look(f(a), ['marah.3', 'ngeden.1', 'marah.2'][i], 1.5); bursts.add('feather', f(a + 5), world([0.5, 2.1, 0.5], f(a)), { n: 5, size: 0.04, speed: 0.8 }); }); cue(f(4), 'petok panjang', 0.9);
  // Ada bunyinya!
  B.look(f(HEAR - 12), 'selidik.2', 2).pose(f(HEAR - 12), { R: [0.02, 0.5, 0.34], hr: 14, hy: -10 }, 4); say(f(HEAR), 'b_bunyi'); B.look(f(HEAR), 'sadar.1', 2).look(f(HEAR + 7), 'senang.2', 2).kick(f(HEAR + 5), 'ry', 0.08, 5, 5); J.gaze(f(HEAR + 2), head(B), 0.3, 2).look(f(HEAR + 3), 'selidik.1', 2).gaze(f(FLIP - 2), HENMID, 0, 2);
  // Dibalik. Benny menadah.
  H.pose(f(FLIP), { tumble: 180, W: 1.5, lid: 0.22 }, 6).pose(f(BACK), { tumble: 0, W: 0.4 }, 6); cue(f(FLIP), 'wus', 0.6);
  J.pose(f(FLIP), { hip: 0.97 }, 5).pose(f(BACK), { hip: 0.93 }, 5); shake(rock2[0], rock2[1], 5.2);
  J.look(f(FLIP + 6), 'ngeden.3', 1.5).look(f(FLIP + 17), 'ngeden.2', 1.5).look(f(BACK), 'selidik.1', 2);
  B.pose(f(FLIP + 1), { x: -0.05, z: 0.4, yaw: 74, hip: 0.6, bend: 10, A: [-0.1, -0.32, 0.72], hr: 0, hp: 18, hy: 0 }, 5).look(f(FLIP + 3), 'kagum.1', 2).look(f(BACK - 5), 'bingung.1', 2);
  // Ditempelkan telinga ke perutnya. Kling, kling. Betul, di situ.
  B.pose(f(EAR - 3), { x: 0.02, z: 0.42, yaw: 96, hip: 0.86, bend: 16, hr: -30, hp: 0, A: [0.25, -0.7, 0.2] }, 6).look(f(EAR), 'selidik.3', 2).gaze(f(EAR - 2), [0, 4, 3], 0, 2);
  cue(f(EAR + 6), 'gemerincing', 1); cue(f(EAR + 12), 'gemerincing', 1);
  say(f(HERE), 'b_disini'); B.look(f(HERE - 3), 'sadar.1', 1.5).look(f(HERE), 'senang.2', 1.5).pose(f(HERE + 3), { hr: 0, bend: 0, hip: 0.97, x: -0.3, z: 0.3, yaw: 52, R: [0.12, 0.1, 0.72] }, 4).kick(f(HERE + 6), 'rz', 0.16, 5, 4).kick(f(on(HERE, 'b_disini', 2) + 2), 'rz', 0.16, 5, 4).kick(f(HERE + 7), 'hp', 9, 4, 8).gaze(f(HERE + 5), head(J), 0.3, 2);
  H.pose(f(EAR - 2), { lid: 0.62, brow: 0, beak: 0, hr: 20 }, 4); J.look(f(HERE + 6), 'sadar.3', 2).look(f(WRING - 6), 'licik.4', 2);
  // Peras!
  say(f(WRING), 'j_peras'); J.look(f(WRING), 'licik.2', 1.5).look(f(WRING + 7), 'ngeden.4', 1.5).pose(f(WRING + 4), { hip: 0.86, bend: 12 }, 4, 'slam').tremble(f(WRING + 6), f(PLOP), 0.8); B.look(f(WRING + 6), 'ngeden.3', 2).pose(f(WRING + 3), { A: [0.1, 0.1, 0.5], hip: 0.9 }, 4);
  H.pose(f(WRING + 4), { sq: 0.42, lid: 0.95, brow: 1, hr: 0, W: 0.2, hsq: 0.12, up: 1 }, 4, 'pop').buzz(f(WRING + 5), f(PLOP), 'hr', 6, 14); cue(f(WRING + 4), 'peras', 0.9);
  const first = f(PLOP), way = arc(world(v(0.45, 2.05, 0.75), first), world(v(-1.6, 0.1, 5.2), first), first, first + 15, 1.0); popPath.at = way;
  H.pose(first, { sq: -0.12, lid: 0.2, beak: 0.8, tail: 1 }, 1, 'pop').pose(first + 5, { sq: 0, beak: 0 }, 4); cue(first, 'pop telur', 1); cue(first + 15, 'plok', 0.6);
  prop(() => egg(0.042), (t) => (t >= first && t < first + 15 ? { p: way(t), e: [(t - first) * 0.8, 0, (t - first) * 0.5] } : null));
  J.look(first + 1, 'sadar.1', 1).gaze(first, (t) => inSet(way(Math.min(t, first + 15))), 0.4, 1.5).pose(first + 3, { hip: 0.95, bend: 2 }, 4); B.look(first + 1, 'sadar.2', 1).gaze(first, (t) => inSet(way(Math.min(t, first + 15))), 0.4, 1.5).look(f(WHAT - 3), 'bingung.2', 2);
  // Telur? ... Ooooh. Peluru.
  say(f(WHAT), 'b_telur'); B.gaze(f(WHAT), HENMID, 0.2, 2).look(f(WHAT + 1), 'bingung.1', 1.5).pose(f(WHAT), { hr: 12 }, 4); J.gaze(f(WHAT + 3), HENMID, 0.2, 3).look(f(WHAT + 4), 'selidik.2', 2);
  say(f(AHA), 'j_peluru', { nod: 0.4 }); J.look(f(AHA + 1), 'kagum.1', 2).look(f(COCK - 4), 'licik.4', 2).pose(f(COCK - 2), { yaw: 0, x: 0.28, z: 0.12, hip: 0.88, lean: 4, stance: 0.17 }, 7).look(f(COCK + 5), 'licik.5', 2).gaze(f(COCK), [0.3, 1.6, 4], 0, 3); cue(f(COCK + 8), 'cekrek', 1); cue(f(COCK + 3), 'ide', 0.6);
  H.pose(f(COCK - 2), { lid: 0.3, brow: 0.9, hr: 0, beak: 0.3 }, 3).pose(f(COCK + 8), { sq: 0.14, lid: 0.18 }, 1.4, 'slam').pose(f(COCK + 11), { sq: 0 }, 3, 'pop');
  B.look(f(COCK - 3), 'sadar.1', 2).look(f(COCK + 5), 'senang.2', 2).pose(f(COCK + 4), { x: -0.42, z: 0.16, yaw: 20, hr: 0, hip: 0.95, A: [0.1, 0.25, 0.42] }, 6).gaze(f(COCK + 6), [-0.4, 1.4, 4], 0, 2);
});

/* ═════════ Senapan telur ═════════ */
const shots: number[] = [];
const GUN = v(0.28, F + 0.84, 0.5), MUZZLE = (t: number) => world(GUN.clone().add(v(0, 0.02, 0.3)), t);
/** Satu tempat kamera untuk seluruh baku tembak: berputar dari penembak ke korbannya, ikut telurnya. */
const TRIPOD: V3 = [1.9, 1.86, 1.75];
const jabs: number[] = [], jab = (t: number) => jabs.reduce((m, q) => { const a = t - q; return a > -1.6 && a < 6 ? Math.max(m, a < 0 ? 1 + a / 1.6 : Math.exp(-a / 1.9)) : m; }, 0);
/** Satu tembakan: ayam diremas, telur melesat ke `to` (ruang set) selama `d` frame. Kembalian: letak telurnya di ruang set. */
function shoot(t: number, to: V3 | ((t: number) => T.Vector3), d: number, i: number, high = 0.28) {
  shots.push(t); jabs.push(t);
  J.kick(t, 'bend', -7, 7, 3).kick(t, 'hp', 6, 7, 3).look(t, i % 2 ? 'tawa.1' : 'marah.2', 1).look(t + 3, i % 2 ? 'licik.3' : 'licik.5', 1);
  H.pose(t, { sq: 0.34, lid: 0.95, beak: 0.9 }, 0.8, 'slam').pose(t + 1.6, { sq: 0, lid: 0.3, beak: 0.2 }, 2.4, 'pop'); cue(t, 'pop telur', 0.9);
  B.kick(t, 'hip', 0.05, 6, 4).pose(t, { A: [0.3, i % 2 ? 0.85 : 0.45, 0.25] }, 2.4, 'pop');
  const from = MUZZLE(t), end = Array.isArray(to) ? world(v(...to), t) : to(t + d), fly = arc(from, end, t, t + d, high);
  prop(() => egg(0.042), (q) => (q >= t && q < t + d ? { p: fly(q), e: [(q - t) * 0.9, 0.3 * i, 0] } : null)); bursts.add('puff', t, from, { n: 3, size: 0.04, speed: 0.5, life: 9 });
  return (q: number) => inSet(fly(Math.min(t + d, Math.max(t, q))));
}
const FIRE = 1 + beat(secs('j_tembak')) * 0.45, GUNS = FIRE + 42;
const outside = { spin: 0, tumble: 0, turn: 0, air: 0, lw: 0, rw: 0 };
/** Jack menggenggam ayam seperti senapan sepanjang baku tembak. */
const aimed = { from: 0, to: 0 };
show.shot('senapan', GUNS, { fstop: 5.6, cam: [{ f: 0, eye: TRIPOD, at: [0.1, 2.13, 0.2], mm: 30, via: 'line' }, { f: FIRE - 1, mm: 32, via: 'out' }, { f: FIRE + 22, at: [0.06, 2.12, 0.2], mm: 29 }, { f: GUNS - 3, mm: 29, via: 'soft' }] }, (f) => {
  aimed.from = f(-0.5);
  J.pose(f(-0.5), { ...flat, x: 0.28, z: 0.12, yaw: 8, hip: 0.88, lean: 4, stance: 0.17 }, 1, 'cut').look(f(-0.5), 'licik.3', 1, {}, 'cut').gaze(f(-0.5), [0.3, 1.5, 4], 0, 0.1);
  B.pose(f(-0.5), { ...flat, x: -0.42, z: 0.16, yaw: 24, hip: 0.92, A: [0.2, 0.1, 0.5] }, 1, 'cut').look(f(-0.5), 'senang.2', 1, {}, 'cut').gaze(f(-0.5), [-0.4, 1.4, 4], 0, 0.1);
  H.pose(f(-0.5), { sq: 0, lid: 0.4, brow: 0.8, W: 0.5, hp: 10, tail: 1, up: 1, N: [0, 0.03, 0.02], hr: 0 }, 1, 'cut');
  say(f(1), 'j_tembak', { nod: 0.2 }); J.look(f(1), 'teriak.1', 1.5).pose(f(1), { hip: 0.92, hsq: 0.06 }, 3, 'pop').pose(f(FIRE - 1), { hip: 0.88, hsq: 0 }, 2);
  [0, 7, 14, 20, 25.5, 30.5, 35].forEach((n, i) => shoot(f(FIRE + n), [-1.6 + ((i * 0.73) % 2.2), 1.2, 5.6], 9, i));
  B.look(f(FIRE + 6), 'tawa.1', 2).look(f(FIRE + 22), 'senang.3', 2);
});
/** Telur mengenai muka: terbang masuk, plok, meleleh. */
const hitFace = (who: 'moe' | 'rosa' | 'billy' | 'walt', t: number, at: V3, tilt: V3, size = 0.11, until = 1e9) => {
  const h = { moe: M, rosa: R, billy: K, walt: W }[who], end = (q: number) => h.part('head', q, [at[0], at[1], at[2] + 0.03]);
  wear(who, () => splat(YOLK, size, t % 7), (q) => { const a = q - t; return a >= 0 && q < until ? { p: v(at[0], at[1] - 0.018 * ease(0, 30, a), at[2]), e: tilt, s: [Math.min(1, 0.5 + a / 3), Math.min(1.15, 0.4 + a / 3) , 1] } : null; });
  cue(t, 'plok', 1); bursts.add('shell', t, end(t), { n: 7, size: 0.022, speed: 1.4, floor: 0.01 });
};
// ── Moe: "Heh! Siapa yang ambil pai..." PLOK. "...ku." ──
const SAYS = 5, MOEHIT = SAYS + beat(secs('m_ambil')) + 1, KU = MOEHIT + 14, MOEEND = KU + beat(secs('m_ku')) + 12;
show.shot('kena moe', MOEEND, { join: true, jolts: [[MOEHIT, 0.25]], fstop: 5.6, cam: [{ f: 0 }, { f: 6, at: calm((t) => M.headAt(t), 4, [0.05, -0.06, 0]), mm: 50, via: 'line' }, { f: MOEHIT - 1, mm: 56, via: 'soft' }, { f: MOEHIT + 6, mm: 66, via: 'soft' }, { f: MOEEND - 2, mm: 72, via: 'soft' }] }, (f) => {
  M.pose(f(-0.5), { ...flat, ...outside, x: -0.95, z: 5.1, y: 0, yaw: 158, hip: 0.95, R: [0.35, 0.1, 0.45], L: [0.3, 0.55, 0.35], hr: 0, hy: 0 }, 1, 'cut').look(f(-0.5), 'marah.3', 1, {}, 'cut').gaze(f(-0.5), [0.2, 2.1, 0.3], 0, 0.1).pose(f(-0.5), { z: 4.05, x: -0.6 }, 16, 'line');
  say(f(SAYS), 'm_ambil', { nod: 1.2 }); for (const w of [1, 2, 3]) M.kick(f(on(SAYS, 'm_ambil', w)), 'ly', 0.2, 5, 7); M.look(f(SAYS + 10), 'marah.2', 2).look(f(SAYS + 20), 'marah.3', 2);
  shoot(f(MOEHIT - 8), (t) => M.part('head', t, [0.02, 0.145, 0.18]), 8, 0, 0.2);
  M.look(f(MOEHIT - 3), 'sadar.3', 1).pose(f(MOEHIT), { hp: 24, bend: -12, lean: -8, A: [0.7, 0.3, 0.2], hsq: -0.14 }, 1, 'slam').look(f(MOEHIT), 'sakit.5', 0.8).pose(f(MOEHIT + 4), { hp: 0, bend: 2, lean: 0, hsq: 0 }, 4, 'pop'); hitFace('moe', f(MOEHIT), [0.02, 0.145, 0.15], [-0.72, 0, 0.3], 0.105);
  // ...ku.
  M.look(f(MOEHIT + 5), 'telan.1', 1.5).blink(f(MOEHIT + 8), 3).look(f(KU - 2), 'bosan.4', 1.5); say(f(KU), 'm_ku', { nod: 0.3 }); M.look(f(KU + 12), 'marah.4', 1.5).pose(f(KU + 12), { A: [0.45, -0.3, 0.35], hip: 0.99 }, 4).tremble(f(KU + 12), f(MOEEND), 1); cue(f(KU + 13), 'geram', 0.9);
  const lostPie = f(MOEHIT); prop(() => pie(), (t) => { const a = t - lostPie; return t >= f(-0.5) && a < 0 ? { p: M.part('R', t).add(v(0, 0.03, 0)) } : a >= 0 && a < 13 ? { p: M.part('R', lostPie - 0.1).add(v(-0.03 * a, 0.03 + 0.2 * a - 0.0145 * a * a, 0.04 * a)), e: [a * 0.4, 0, a * 0.3] } : null; }); cue(lostPie + 13, 'plok', 0.6);
});
// ── Rosa: berlindung di balik payung. "Hah! Nggak kena!" PLOK ──
const PARA = 9, HAH = PARA + 8, ROSAHIT = HAH + beat(secs('r_nggakkena')) + 7, ROSAEND = ROSAHIT + beat(secs('r_aaa')) + 18;
export const parasolOn = { from: 0 };
show.shot('kena rosa', ROSAEND, { join: true, jolts: [[ROSAHIT, 0.25]], fstop: 5.6, cam: [{ f: 0 }, { f: 6, at: [0.74, 1.3, 3.9], mm: 44, via: 'line' }, { f: PARA + 3, mm: 45, via: 'soft' }, { f: HAH + 10, at: [0.76, 1.46, 4.1], mm: 58, via: 'soft' }, { f: ROSAHIT - 1, mm: 62, via: 'soft' }, { f: ROSAHIT + 8, at: [0.74, 1.46, 4.1], mm: 52, via: 'soft' }, { f: ROSAHIT + 20, at: [0.3, 1.5, 4.1], mm: 42, via: 'soft' }, { f: ROSAEND - 2, mm: 42, via: 'soft' }] }, (f) => {
  parasolOn.from = f(0);
  R.pose(f(-0.5), { ...flat, ...outside, x: 0.8, z: 4.1, y: 0, yaw: 168, hip: 0.74, L: [0.05, 0.1, 0.5], R: [0.12, 0.12, 0.62], bend: 12, hy: 0, hp: 0 }, 1, 'cut').look(f(-0.5), 'takut.4', 1, {}, 'cut').gaze(f(-0.5), [0.3, 2.1, 0.3], 0, 0.1).tremble(f(0), f(PARA), 0.6);
  // Telur pertama kena payungnya.
  shoot(f(PARA - 8), (t) => R.part('R', t).add(v(0.02, 0.16, -0.62)), 8, 1, 0.2); cue(f(PARA), 'plok', 0.8); bursts.add('shell', f(PARA), () => R.part('R', f(PARA)).add(v(0.02, 0.16, -0.62)), { n: 5, size: 0.02, speed: 1.1, floor: 0.01 }); R.kick(f(PARA), 'oz', -0.06, 6, 4).kick(f(PARA), 'rz', -0.14, 7, 4);
  R.look(f(PARA + 4), 'sadar.3', 1.5).pose(f(HAH - 3), { R: [0.42, -0.5, 0.42], hip: 0.98, bend: 0, hp: 8, hy: -14 }, 5).look(f(HAH), 'licik.4', 2); say(f(HAH), 'r_nggakkena', { nod: 1 }); R.look(f(on(HAH, 'r_nggakkena', 1)), 'senang.3', 2).pose(f(HAH + 4), { L: [-0.05, 0.05, 0.42], hr: 8 }, 4).look(f(ROSAHIT - 5), 'senang.5', 2);
  shoot(f(ROSAHIT - 8), (t) => R.part('head', t, [-0.03, 0.16, 0.15]), 8, 2, 0.2);
  R.pose(f(ROSAHIT), { hp: 26, bend: -10, lean: -8, A: [0.6, 0.3, 0.2], hsq: -0.14, hr: 0 }, 1, 'slam').look(f(ROSAHIT), 'sakit.5', 0.8).pose(f(ROSAHIT + 4), { hp: 2, bend: 2, lean: 0, hsq: 0, hy: -20 }, 4, 'pop').look(f(ROSAHIT + 5), 'teriak.1', 1.5).tremble(f(ROSAHIT + 5), f(ROSAEND), 1.1); hitFace('rosa', f(ROSAHIT), [-0.03, 0.16, 0.12], [-0.9, 0.1, -0.4], 0.105); say(f(ROSAHIT + 5), 'r_aaa', { nod: 0 });
  // Moe mengelap telur dari alisnya, lalu menertawakan Rosa. Sampai Rosa menoleh.
  M.pose(f(6), { yaw: 140, L: [0.35, -0.6, 0.2], R: [-0.1, 0.42, 0.36], x: -0.55 }, 5).look(f(6), 'kesal.1', 2).layer('rx', f(8), f(ROSAHIT), (t) => 0.16 * Math.sin(t * 0.6)).pose(f(ROSAHIT + 4), { R: [0.3, -0.6, 0.25], yaw: 112 }, 4).look(f(ROSAHIT + 3), 'selidik.1', 2).look(f(ROSAHIT + 14), 'tawa.1', 1.5).pose(f(ROSAHIT + 14), { R: [0.25, 0.1, 0.85], L: [0.0, -0.4, 0.4], bend: 14 }, 3, 'pop').layer('hip', f(ROSAHIT + 15), f(ROSAEND + 40), (t) => 0.02 * Math.sin(t * 1.5)); cue(f(ROSAHIT + 15), 'kikik', 0.6);
  R.look(f(ROSAEND - 7), 'marah.2', 1.5).pose(f(ROSAEND - 7), { hy: 0, yaw: 230, A: [0.4, -0.3, 0.4] }, 4); M.look(f(ROSAEND - 3), 'malu.1', 1.5);
});
prop(parasol, (t) => { const a = t - parasolOn.from; if (a < -0.5 || a > ROSAHIT + 2) return null; const p = R.part('R', t), open = ease(HAH - 4, HAH + 3, a); return { p, e: [-1.32 + 1.1 * open, 0, 0.28 - 1.3 * open], s: 0.58 }; });
prop(() => splat(YOLK, 0.12, 3), (t) => { const a = t - parasolOn.from - PARA; if (a < 0 || a > 8) return null; return { p: R.part('R', t).add(v(0.02, 0.16, -0.62)), e: [0.2, Math.PI, 0.4], s: Math.min(1, 0.4 + a / 3) }; });
// ── Billy: permennya diganti telur di tengah jilatan ──
const NYAM = 7, SWAP = on(NYAM, 'k_nyam', 1) + 4, YUCK = NYAM + beat(secs('k_nyam')) + 5, BILLYEND = YUCK + beat(secs('k_huek')) + 8;
show.shot('kena billy', BILLYEND, { join: true, fstop: 5.6, cam: [{ f: 0 }, { f: 8, eye: [1.9, 1.3, 1.75], at: [1.66, 1.14, 4.45], mm: 53, via: 'line' }, { f: SWAP, mm: 56, via: 'soft' }, { f: YUCK, mm: 62, via: 'soft' }, { f: BILLYEND - 1, mm: 64, via: 'soft' }] }, (f) => {
  K.pose(f(-0.5), { ...flat, ...outside, x: 1.5, z: 4.45, y: 0, yaw: 176, hip: 0.96, R: [-0.06, -0.36, 0.5], L: [0.25, -0.75, 0.15], hy: 0, hp: 0 }, 1, 'cut').look(f(-0.5), 'ngiler.2', 1, {}, 'cut').gaze(f(-0.5), null);
  say(f(NYAM), 'k_nyam', { nod: 0.6 }); for (const w of [0, 1, 2]) { const t = f(on(NYAM, 'k_nyam', w)); K.look(t, 'ngiler.2', 1.5, { lick: 1.2 }).look(t + 6, 'senang.5', 1.5).kick(t, 'hp', 5, 4, 4); cue(t + 1, 'jilat', 0.6); }
  shoot(f(SWAP - 8), (t) => K.part('R', t).add(v(0, 0.25, 0)), 8, 3, 0.2); cue(f(SWAP), 'plok', 0.9); K.kick(f(SWAP), 'rx', 0.16, 7, 4).kick(f(SWAP), 'hr', 8, 6, 4).look(f(SWAP + 1), 'telan.1', 1.5);
  // Hueeek! Kok telur?!
  K.look(f(YUCK - 6), 'bingung.1', 1.5); say(f(YUCK), 'k_huek', { nod: 0.5 }); K.look(f(YUCK), 'jijik.1', 1.5, { lick: 1.4 }).pose(f(YUCK), { bend: -6, R: [0.2, 0.05, 0.6], hsq: -0.05 }, 3).look(f(on(YUCK, 'k_huek', 1)), 'marah.1', 1.5).pose(f(on(YUCK, 'k_huek', 1)), { hip: 0.99, bend: 4, hp: -6, hsq: 0 }, 3, 'pop').gaze(f(on(YUCK, 'k_huek', 1)), [1.56, 1.35, 4.1], 0, 2); cue(f(YUCK), 'huek', 0.5); cue(f(BILLYEND - 9), 'geram', 0.5);
  const candyAt = (t: number) => K.part('R', t), gone = f(SWAP), from = f(-0.5);
  prop(lollipop, (t) => { const a = t - gone; return t >= from && a < 0 ? { p: candyAt(t), e: [0.12, 0.2, 0.1], s: 0.86 } : a >= 0 && a < 16 ? { p: candyAt(gone).add(v(0.04 * a, 0.1 + 0.13 * a - 0.0145 * a * a, 0.03 * a)), e: [a * 0.5, 0, a * 0.4], s: 0.86 } : null; });
  prop(() => { const g = new T.Group(), q = splat(YOLK, 0.075, 5); q.position.set(0, 0.26, 0); q.rotation.y = Math.PI; g.add(q); const st = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.22, 8), new T.MeshBasicMaterial({ color: 0xffffff })); st.position.y = 0.11; g.add(st); return g; }, (t) => (t >= gone && t < f(BILLYEND + 30) ? { p: candyAt(t), e: [0.12, 0.2, 0.1], s: 0.86 } : null));
});

aimed.to = show.length;
hold(aimed.from, aimed.to, (t) => GUN.clone().add(v(0, 0.02 * jab(t), -0.1 * jab(t))), 180, { wide: (t) => 0.17 - 0.07 * jab(t) });

/* ═════════ Telur terakhir ═════════ */
// Kamera berputar balik melewati korban yang masih menetes. Klik, klik. Habis? Masih ada!
const jig = (t0: number) => (t: number) => { const a = t - t0; return a > 0 ? 0.13 * Math.exp(-a / 4.5) * Math.sin(a * 1.4) : 0; };
const EGG_R = 0.105, NIP = [16, 25], EMPTY = 21, RATTLE = EMPTY + beat(secs('j_habis')) + 5, STILL = RATTLE + 5, PUSH = STILL + beat(secs('b_masih')) + 6, HNG = on(PUSH, 'j_dorong', 2), BIG = HNG + 29, HUGE = BIG + 10, CRACK = [0, 9, 17].map((n) => HUGE + beat(secs('b_gede')) + 6 + n), SPLIT = CRACK[0] + 2, OPEN = Math.max(CRACK[2] + 12, SPLIT + beat(secs('b_retak')) + 3), SEEN = OPEN + 9, LASTEGG = SEEN + beat(secs('j_kuncinya')) + 5;
show.shot('telur terakhir', LASTEGG, { join: true, fstop: 4, cam: [{ f: 0 }, { f: 7, eye: [1.8, 1.6, 1.9], at: [0.1, 1.5, 4.2], mm: 36, via: 'line' }, { f: 14, eye: [1.35, 2.0, 2.9], at: [0.1, 2.08, 0.2], mm: 36, via: 'line' }, { f: RATTLE - 3, eye: [0.7, 2.08, 3.3], at: [0.02, 2.12, 0.1], mm: 43, via: 'soft' }, { f: PUSH, eye: [0.6, 2.06, 3.3], at: [0.0, 2.1, 0.15], mm: 42, via: 'soft' }, { f: HNG, mm: 44, via: 'line' }, { f: BIG - 1, eye: [0.4, 2.04, 2.95], at: [0.0, 2.1, 0.2], mm: 48, via: 'out' }, { f: BIG + 8, eye: [0.2, 2.12, 3.1], at: [0, 2.1, 0.2], mm: 41, via: 'soft' }, { f: CRACK[0] + 4, eye: [0.12, 2.14, 2.85], at: [-0.02, 2.1, 0.22], mm: 45, via: 'soft' }, { f: OPEN - 1, eye: [0.08, 2.14, 2.75], at: [-0.02, 2.1, 0.22], mm: 47, via: 'soft' }, { f: LASTEGG, mm: 46 }] }, (f) => {
  const E = eggLife; E.pop = f(BIG); E.open = f(OPEN); E.cracks = CRACK.map(f);
  M.pose(f(15), { x: 60 }, 1, 'cut'); R.pose(f(15), { x: 60 }, 1, 'cut'); K.pose(f(15), { x: 60 }, 1, 'cut');
  J.pose(f(1), { ...flat, x: 0.36, z: 0.0, yaw: -22, hip: 0.94 }, 6, 'soft').look(f(1), 'licik.5', 2).gaze(f(1), [0.05, F + 1.25, 0.55], 0, 2);
  B.pose(f(1), { ...flat, x: -0.4, z: 0.02, yaw: 24, hip: 0.95, A: [0.05, -0.5, 0.45] }, 6, 'soft').look(f(1), 'senang.5', 2).gaze(f(1), (t) => H.headAt(t), 0.2, 2);
  const pinch = (t: number) => Math.max(...NIP.map((n) => { const a = t - f(n); return a < 0 ? Math.max(0, 1 + a / 1.6) : Math.exp(-a / 2.4); }), ease(f(HNG), f(HNG + 9), t) * (1 - ease(E.pop - 0.5, E.pop, t))), rattle = jig(f(RATTLE));
  const at0 = v(0.06, F + 0.84, 0.46), low = v(0.52, F + 0.46, 0.34);
  hold(f(0), f(LASTEGG), (t) => GUN.clone().lerp(at0, ease(f(0), f(8), t)).lerp(low, ease(E.pop + 2, E.pop + 11, t)).add(v(0, rattle(t), 0)), (t) => 180 - 160 * ease(f(1), f(10), t) + 40 * ease(E.pop, E.pop + 9, t), { wide: (t) => 0.18 - 0.07 * pinch(t) + 0.06 * ease(f(HNG), f(BIG - 8), t) * (1 - ease(E.pop - 0.5, E.pop, t)) });
  H.pose(f(1), { sq: 0, lid: 0.8, brow: 0.6, W: 0.1, hp: -10, hr: 14, beak: 0.2, tail: 0, N: [0, -0.02, 0.02], up: 0.8 }, 5);
  // Diperas: kosong. Diperas lagi: cuma angin.
  for (const n of NIP) { J.kick(f(n), 'bend', 5, 5, 3); H.pose(f(n), { sq: 0.3, beak: 0.6 }, 1.6, 'slam').pose(f(n + 4), { sq: 0, beak: 0.1 }, 3.5, 'pop'); cue(f(n), 'kempes', 0.7); }
  J.look(f(NIP[0] + 3), 'sadar.3', 1.5); say(f(EMPTY), 'j_habis'); J.look(f(NIP[1]), 'ngeden.4', 1.5).look(f(NIP[1] + 5), 'bingung.1', 1.5); B.look(f(EMPTY + 4), 'bingung.2', 2);
  // Dikocok sekali: KLING.
  cue(f(RATTLE), 'gemerincing', 1); cue(f(RATTLE + 4), 'gemerincing', 0.6); say(f(STILL), 'b_masih'); B.look(f(STILL - 2), 'sadar.1', 1.5).look(f(STILL + 6), 'senang.2', 1.5).pose(f(STILL), { R: [0.1, 0.2, 0.6], hsq: 0.05 }, 3, 'pop'); J.look(f(RATTLE + 3), 'sadar.1', 1.5).look(f(STILL + 10), 'licik.3', 1.5).gaze(f(STILL + 6), head(B), 0.2, 2);
  // Satu... dua... HNGGGGG! Dua lawan satu.
  say(f(PUSH), 'j_dorong', { nod: 0.4 }); say(f(HNG), 'b_dorong2', { nod: 0 });
  B.pose(f(PUSH - 2), { x: -0.36, yaw: 44, lean: 9, hip: 0.9, hsq: 0 }, 6).look(f(PUSH), 'marah.2', 2); J.pose(f(PUSH), { yaw: -30, lean: 8, hip: 0.9 }, 6).look(f(PUSH), 'marah.4', 2).gaze(f(PUSH), (t) => H.headAt(t), 0.1, 2);
  for (const n of [on(PUSH, 'j_dorong', 0), on(PUSH, 'j_dorong', 1)]) { B.pose(f(n), { hip: 0.82 }, 2.5).pose(f(n + 5), { hip: 0.9 }, 5); J.pose(f(n), { hip: 0.82 }, 2.5).pose(f(n + 5), { hip: 0.9 }, 5); H.kick(f(n), 'sq', -0.08, 5, 4); }
  B.pin('L', f(PUSH), f(BIG - 1), v(0.02, F + 0.7, 0.62).toArray(), { in: 5, out: 1 }).pin('R', f(PUSH), f(BIG - 1), v(-0.1, F + 0.92, 0.56).toArray(), { in: 5, out: 1 }); B.pose(f(HNG), { hip: 0.8 }, 4); J.pose(f(HNG), { hip: 0.8 }, 4);
  H.pose(f(PUSH), { lid: 0.5, brow: 1, hr: 0, hp: 6 }, 5).pose(f(HNG), { belly: 0.35, lid: 0.98, brow: 1.2, hsq: 0.1, hr: 0, hp: 18 }, 8).pose(f(HNG + 12), { belly: 0.85, hsq: 0.18, thick: 1.15, comb: 1 }, 10).buzz(f(HNG), f(BIG), 'hr', 8, 15).buzz(f(HNG), f(BIG), 'pitch', 6, 13); for (const n of [0, 9, 18]) cue(f(HNG + n), 'peras', 0.6 + n * 0.02);
  J.look(f(HNG), 'ngeden.1', 1.5).look(f(HNG + 10), 'ngeden.5', 1.5).look(f(HNG + 20), 'ngeden.2', 1.5).tremble(f(HNG), f(BIG), 1.2); B.look(f(HNG), 'ngeden.4', 1.5).look(f(HNG + 11), 'ngeden.1', 1.5).look(f(HNG + 21), 'ngeden.3', 1.5).tremble(f(HNG), f(BIG), 1.1);
  // PLOP. Telur besar jatuh di telapak Benny.
  H.pose(E.pop, { belly: -0.12, sq: -0.2, lid: 0.25, brow: 0.3, beak: 1, hsq: 0, thick: 0.85, comb: 0 }, 1.5, 'pop').pose(f(BIG + 7), { sq: 0.04, belly: 0, lid: 0.86, beak: 0.3, hp: -30, N: [0, -0.1, 0.03], thick: 0.95, hr: -20 }, 7); cue(E.pop, 'pop besar', 1); cue(f(BIG + 10), 'helaan ayam', 0.7);
  B.pose(f(BIG - 1), { hip: 0.72, bend: 14, lean: 0, yaw: 26, L: [-0.2, -0.5, 0.56], R: [-0.08, -0.5, 0.56], x: -0.32 }, 3.5).look(f(BIG + 1), 'sadar.2', 1.2).pose(f(BIG + 11), { hip: 0.94, bend: 4, L: [-0.2, -0.6, 0.55], R: [-0.08, -0.6, 0.55] }, 6).gaze(f(BIG + 1), [-0.1, F + 0.85, 0.55], 0.3, 2);
  J.look(f(BIG + 1), 'sadar.1', 1.2).pose(f(BIG + 4), { lean: 2, yaw: -34, hip: 0.92, bend: 8 }, 6).gaze(f(BIG + 2), [-0.1, F + 0.85, 0.55], 0.3, 2);
  say(f(HUGE), 'b_gede'); B.look(f(HUGE), 'kagum.1', 2);
  // Telurnya bergoyang, retak, terbuka.
  CRACK.forEach((n, i) => { cue(f(n), 'krek', 0.6 + i * 0.2); J.kick(f(n), 'hsq', 0.05, 5, 4); B.kick(f(n), 'hsq', 0.05, 5, 4); }); say(f(SPLIT), 'b_retak', { nod: 0.4 });
  J.look(f(CRACK[0]), 'selidik.2', 2).look(f(CRACK[2]), 'kagum.1', 2); B.look(f(CRACK[0] + 1), 'bingung.2', 2).look(f(CRACK[2] + 1), 'kagum.1', 2);
  J.look(E.open, 'kagum.2', 2).pose(E.open, { hsq: 0.05, hp: -8 }, 4); B.look(E.open + 1, 'kagum.2', 2).pose(E.open, { hsq: 0.05, hp: -8 }, 4); cue(E.open, 'krek', 1); cue(E.open + 2, 'surga', 1); say(f(SEEN), 'j_kuncinya', { nod: 0.3 });
});
const eggAt = (t: number) => { const a = Math.max(0, t - eggLife.pop), palm = B.part('L', t).lerp(B.part('R', t), 0.5).add(v(0, EGG_R * 1.32 + 0.02, 0)); return a < 5 ? H.headAt(eggLife.pop).add(v(-1.5 - 0.15, -0.3, 1.6)).lerp(palm, (a / 5) ** 1.6) : palm; };
const wob = (t: number) => eggLife.cracks.reduce((s, n) => { const a = t - n; return a > 0 ? s + 0.3 * Math.exp(-a / 3.6) * Math.sin(a * 1.6) : s; }, 0);
export const lastEgg = () => {
  const { group, top, low } = crackedEgg(EGG_R);
  return { group, set: (t: number) => { const on = t >= eggLife.pop && t < eggLife.take + 14; group.visible = on; if (!on) return; group.position.copy(eggAt(t)); group.rotation.set(0, 0.3, wob(t)); const o = ease(eggLife.open, eggLife.open + 8, t); top.position.set(-0.13 * o, 0.09 * o + 0.05 * Math.sin(o * Math.PI), 0); top.rotation.z = 1.5 * o; low.position.y = 0; } };
};
export const eggSpot = (t: number) => eggAt(t);

/* ═════════ Bersinar ═════════ */
const TAKE = 13, YES = 11, HOORAY = 19, KISS = HOORAY + beat(secs('b_hore2')) + 3, THROW = KISS + beat(secs('j_muah')) + 3, FALL = THROW + 17, FREE = THROW + 8, GLOW = FREE + beat(secs('j_bebas1')) + 26;
show.shot('bersinar', GLOW, { join: true, fstop: 5.6, cam: [{ f: 0 }, { f: 6, eye: [0.62, 1.58, 2.1], at: [0.02, 2.2, 0.12], mm: 32, via: 'line' }, { f: TAKE + 1, mm: 33, via: 'soft' }, { f: TAKE + 8, eye: [0.75, 1.62, 2.6], at: [0.08, 2.5, 0.1], mm: 31, via: 'line' }, { f: HOORAY + 6, eye: [0.85, 1.7, 2.9], at: [0.06, 2.46, 0.1], mm: 31, via: 'soft' }, { f: HOORAY + 26, eye: [1.1, 2.12, 3.9], at: [0.02, 2.3, 0], mm: 37, via: 'soft' }, { f: KISS - 1, eye: [1.05, 2.14, 3.4], at: [0.34, 2.2, 0.15], mm: 49, via: 'line' }, { f: THROW - 5, mm: 51, via: 'soft' }, { f: THROW + 5, eye: [1.1, 2.14, 4.0], at: [0.02, 2.34, -0.2], mm: 36, via: 'line' }, { f: FALL + 2, eye: [0.9, 2.12, 4.1], at: [0, 2.2, 0], mm: 37, via: 'soft' }, { f: GLOW, eye: [-0.5, 2.1, 4.1], at: [0, 2.18, 0], mm: 38 }] }, (f) => {
  J.pose(f(0), { ...flat, x: 0.26, z: 0.02, yaw: -26, hip: 0.92, bend: 8, hp: -6, R: [-0.2, -0.3, 0.6] }, 5, 'soft').gaze(f(0), [-0.05, F + 0.85, 0.5], 0.2, 2);
  B.pose(f(0), { ...flat, x: -0.28, z: 0.04, yaw: 30, hip: 0.94, bend: 4, hp: -6, L: [-0.2, -0.6, 0.55], R: [-0.08, -0.6, 0.55] }, 5, 'soft').gaze(f(0), [-0.05, F + 0.85, 0.5], 0.2, 2);
  J.look(f(5), 'kagum.3', 3); B.look(f(6), 'senang.4', 3).look(f(15), 'kagum.3', 2);
  // KUNCINYAAAA! Diangkat tinggi.
  eggLife.take = f(TAKE); say(f(YES), 'j_kuncinya2', { nod: 0 }); say(f(HOORAY), 'b_hore2', { nod: 0 });
  J.pin('R', f(TAKE - 4), f(TAKE + 1), (t) => eggAt(t).add(v(0, 0.1, 0)), { in: 3, out: 2, space: 'world' }).pose(f(TAKE + 1), { R: [0.1, 0.95, 0.35], hp: 24, hip: 0.98, bend: 0, hsq: 0.06 }, 4, 'pop').look(f(TAKE + 1), 'senang.3', 1.5).gaze(f(TAKE + 1), [0.1, 3.4, 0.5], 0.2, 2).kick(f(HOORAY + 6), 'ry', -0.08, 3, 7).kick(f(HOORAY + 16), 'ry', -0.08, 3, 7); cue(f(TAKE + 2), 'ting', 1);
  B.pose(f(HOORAY), { hp: 22, hip: 0.98, bend: 0, A: [0.4, 0.9, 0.2] }, 3.5, 'pop').gaze(f(HOORAY - 1), [0.1, 3.4, 0.5], 0.2, 2).look(f(HOORAY), 'senang.3', 2).hop(f(HOORAY + 2), 7, 0.18).hop(f(HOORAY + 11), 7, 0.18).hop(f(HOORAY + 21), 7, 0.18).hop(f(HOORAY + 30), 7, 0.15);
  // Ayamnya dikempit di lengan kiri Jack, lalu diangkat ke muka untuk dicium, lalu dilempar begitu saja.
  const tuck = v(0.6, F + 0.56, 0.2), kiss = v(0.36, F + 0.98, 0.42), fling = v(0.62, F + 1.5, -0.2);
  const birdAt = (t: number) => v(0.52, F + 0.46, 0.34).lerp(tuck, ease(f(0), f(8), t)).lerp(kiss, ease(f(KISS - 9), f(KISS - 3), t)).lerp(tuck, ease(f(THROW - 9), f(THROW - 3), t)).lerp(fling, ease(f(THROW - 2.5), f(THROW + 1), t));
  H.carry(f(0), f(THROW + 1), (t) => ({ p: world(birdAt(t), t), yaw: 60 - 28 * ease(f(KISS - 9), f(KISS - 3), t) })); J.pin('L', f(0), f(THROW + 1), (t) => birdAt(t).add(v(0.06, -0.06, 0.06)), { in: 5, out: 1, stretch: 1.3 });
  H.pose(f(0), { lid: 0.9, hp: -26, N: [0, -0.1, 0.03], sq: 0, belly: 0, hr: -16, W: 0.1, beak: 0.2 }, 4);
  say(f(KISS), 'j_muah', { nod: 0.4 }); J.pose(f(KISS - 7), { hy: 22, hp: -4, R: [0.3, 0.6, 0.4] }, 5).gaze(f(KISS - 7), HENMID, 0.1, 3).look(f(KISS - 2), 'cinta.1', 2, { mouthW: 0.1, mouthOpen: 0.2, mouthRound: 1, eyeOpen: 0.05, lidL: 0, lidR: 0 }).pose(f(KISS), { hp: -16 }, 2.5).pose(f(KISS + 7), { hp: 2 }, 3).look(f(KISS + 9), 'senang.2', 2); cue(f(KISS + 2), 'cup', 0.9);
  H.pose(f(KISS + 2), { lid: 0.3, brow: 0.4, hsq: -0.12, N: [0, 0, 0], hp: 0, hr: 0 }, 3, 'pop').pose(f(KISS + 9), { hsq: 0, lid: 0.6 }, 4).pose(f(KISS + 16), { hr: 14 }, 4); B.gaze(f(KISS - 4), HENMID, 0.2, 3).look(f(KISS), 'cinta.1', 2).pose(f(KISS - 4), { A: [-0.1, 0.05, 0.42], hp: 0 }, 5);
  J.pose(f(THROW - 8), { twist: 20 }, 4).pose(f(THROW), { L: [0.35, 0.85, -0.45], twist: -26, bend: -8 }, 2.5, 'slam'); cue(f(THROW), 'wus', 0.9);
  // Terbang lewat atas jeruji, jatuh di debu.
  const land = f(FALL);
  H.pose(f(THROW + 1), { x: 0.2, y: F + 1.6, z: -0.2, yaw: 150, air: 1, lid: 0.2, brow: 1, beak: 1, W: 1.4, hr: 0 }, 0.1, 'cut').flap(f(THROW + 1), land, 9, 0.8, 1).pose(f(THROW + 1), { x: -0.7, z: -2.3 }, 16, 'line').layer('y', f(THROW + 1), land, (_, u) => (F + 1.6) * (1 - u) + 1.1 * 4 * u * (1 - u) * 0.5, true).pose(land, { y: 0, air: 0, sq: -0.4, W: 0.9 }, 0.5, 'cut').pose(land + 1, { sq: 0, W: 0 }, 5, 'pop'); cue(f(THROW + 1), 'petok kaget', 0.9); cue(land, 'gedebuk', 0.7); bursts.add('puff', land, world(v(-0.7, 0.05, -2.3), 0), { n: 9, size: 0.12, speed: 1.1 });
  // Kita bebas! Gandeng tangan, berputar.
  say(f(FREE), 'j_bebas1', { nod: 0.4 }); say(f(FREE + 3), 'b_bebas1', { nod: 0.4 }); const DANCE = FREE + 5, end = f(GLOW) - 0.1;
  J.look(f(FREE - 3), 'senang.3', 1.5).pose(f(FREE - 3), { x: 0.3, z: 0.06, yaw: -70, L: [0.4, -0.05, 0.62], R: [0.2, 0.9, 0.2], twist: 0, bend: 0, hp: 6, hy: 0 }, 5).gaze(f(FREE - 3), null); B.look(f(FREE - 3), 'tawa.1', 1.5).pose(f(FREE - 3), { x: -0.3, z: 0.06, yaw: 76, R: [0.4, -0.05, 0.62], L: [0.2, 0.9, 0.2], hp: 6 }, 5).gaze(f(FREE - 3), null);
  const mid = v(0, 0, 0.05), spinA = (t: number) => (t * 10 * Math.PI) / 180;
  for (const [h, o] of [[J, 0], [B, Math.PI]] as const) h.layer('x', f(DANCE), end, (t) => mid.x + 0.32 * Math.cos(spinA(t) + o), { set: true, in: 3, out: 0 }).layer('z', f(DANCE), end, (t) => mid.z + 0.3 * Math.sin(spinA(t) + o), { set: true, in: 3, out: 0 }).layer('yaw', f(DANCE), end, (t) => (o ? 76 : -70) - t * 10, { set: true, in: 3, out: 0 });
  for (let n = DANCE; n < GLOW - 6; n += 10) { J.hop(f(n), 7, 0.16); B.hop(f(n + 5), 7, 0.17); cue(f(n + 7), 'tap', 0.5); cue(f(n + 12), 'tap', 0.5); }
  J.layer('hr', f(DANCE), end, (t) => 14 * Math.sin(t * 0.31)); B.layer('hr', f(DANCE), end, (t) => -14 * Math.sin(t * 0.31));
});
