/**
 * Lolos · 6. Jatuh, lalu sunyi. Satu gambar utuh dari balok sampai ke air. Di dalamnya semua bunyi hilang: tinggal cahaya dari atas,
 * detak jantungnya, botol yang masih utuh, dan jerat yang mengunci.
 */
import { path } from 'rigmo/sim/acting/rail';
import { SNAP } from './e_pisau';
import { captain, cue, inSet, jack, LEVEL, recruit, sergeant, show, v } from './panggung';

/** Kakinya kena air sekian frame sesudah untai terakhir putus. */
export const HIT = 42, IN = SNAP + HIT;
const Q = show.length - SNAP;
/* ───────── Lima belas meter ───────── */
const JATUH = HIT - Q + 27;
show.shot('jatuh', JATUH, { fstop: 8, shake: 0.01, cam: [{ f: 0, eye: [8.2, LEVEL + 1.5, 20.4], at: (t) => tracked(t), mm: 58, via: 'line' }, { f: HIT - Q, mm: 58, via: 'line' }, { f: JATUH, mm: 56 }], jolts: [[HIT - Q, 0.25]] }, () => {
  recruit.look(SNAP + 1, 'syok.2', 2).look(SNAP + 9, 'takut.2', 5, { sweat: 1 }); sergeant.look(SNAP + 2, 'syok.1', 2).look(SNAP + 11, 'takut.3', 6); captain.look(SNAP + 6, 'sadar.1', 4);
  cue(SNAP + 3, 'angin jatuh', 1); cue(IN, 'badan masuk air', 1);
});
/** Kameranya mengikuti jatuhnya, sedikit terlambat, lalu berhenti di permukaannya. */
const tracked = (t: number) => { const p = inSet(jack.part('pelvis', Math.min(t, IN + 2))), q = inSet(jack.part('pelvis', Math.min(t - 2, IN + 2))); return v(0.1, Math.max(LEVEL + 0.7, 0.5 * (p.y + q.y) + 0.2), 2.5); };
/** Gambar di dalam air mulai dari saat ia menembus permukaannya, jadi jamnya mundur sebentar. */
export const OVER = JATUH + Q - HIT - 2, WET = show.length;

/* ───────── Di dalam ───────── */
const DALAM = 132, spot = (t: number) => inSet(jack.part('pelvis', t));
show.shot('di dalam air', DALAM, { fstop: 5.6, shake: 0.01, cam: [{ f: 0, eye: (t) => eye1(t), at: (t) => at1(t), mm: 26, via: 'line' }, { f: 40, mm: 27, via: 'soft' }, { f: DALAM, mm: 34 }] }, (f) => {
  cue(f(0), 'di dalam air', 1); for (let n = 26; n < DALAM; n += 38) cue(f(n), 'jantung', 1);
  jack.look(f(-0.5), 'kesal.2', 1, {}, 'cut').look(f(30), 'sadar.1', 9, { mouthOpen: 0.05 }).look(f(70), 'takut.3', 10);
});
const D = show.find('di dalam air').f, still = (t: number) => spot(Math.max(t, D(26)));
const eye1 = path([[D(0), [2.3, LEVEL - 1.75, 5.6]], [D(40), [2.2, LEVEL - 2.35, 5.4]], [D(DALAM), (t) => still(t).add(v(1.25, 0.25, 1.9))]]);
const at1 = path([[D(0), [0.05, LEVEL - 1.35, 2.7]], [D(24), (t) => spot(t).add(v(0, 0.3, 0))], [D(DALAM), (t) => jack.headAt(t, -0.1)]]);

/* ───────── Botolnya masih utuh ───────── */
const UTUH = 72;
show.shot('botolnya utuh', UTUH, { fstop: 3.2, cam: [{ f: 0, eye: (t) => face(t, -0.36, 0.0, 1.12), at: (t) => face(t, 0.07, -0.13, 0.12), mm: 41, via: 'line' }, { f: UTUH, mm: 46 }] }, (f) => {
  for (let n = 14; n < UTUH; n += 34) cue(f(n), 'jantung', 1);
  jack.look(f(10), 'sadar.3', 7).look(f(38), 'sedih.2', 9); cue(f(30), 'botol digenggam', 0.5);
});
/** Titik di depan mukanya: ke kirinya, ke atas, ke depan, meter. Ikut badannya, bukan kepalanya. */
export const face = (t: number, left: number, up: number, ahead: number) => { const q = jack.facing('chest', t), a = v(0, 0, 1).applyQuaternion(q).setY(0).normalize(); return jack.headAt(t).add(v(a.z, 0, -a.x).multiplyScalar(left)).addScaledVector(a, ahead).add(v(0, up, 0)); };

/* ───────── Koin itu ───────── */
const KILAU = 58;
/** Koinnya di dasar sungai, dilihat dari tempatnya melayang. */
export const DOWN = v(-3.1, 0, 1.75);
show.shot('koin di dasar', KILAU, { fstop: 5.6, cam: [{ f: 0, eye: (t) => face(t, 0, -0.1, 0.5), at: () => DOWN, mm: 70, via: 'line', focus: () => DOWN }, { f: 8, mm: 80, via: 'soft' }, { f: 34, mm: 240, via: 'line' }, { f: KILAU, mm: 262 }] }, (f) => { cue(f(8), 'koin berkilau', 0.5); cue(f(16), 'jantung', 1); });

/* ───────── Simpulnya mengunci ───────── */
const KUNCI = 112;
show.shot('simpulnya mengunci', KUNCI, { fstop: 3.4, shake: 0.02, cam: [{ f: 0, eye: (t) => face(t, -0.42, -0.02, 1.0), at: (t) => jack.headAt(t, -0.16), mm: 42, via: 'line' }, { f: KUNCI, mm: 50 }] }, (f) => {
  for (let n = 4, w = 30; n < KUNCI; n += w, w = Math.max(15, w - 4)) cue(f(n), 'jantung', 1);
  jack.look(f(0), 'kesal.1', 6).look(f(16), 'marah.2', 7).look(f(52), 'takut.2', 8).look(f(86), 'takut.4', 7); cue(f(18), 'tali berderit', 0.7); cue(f(58), 'tali berderit', 0.8); cue(f(88), 'gelembung', 1);
});

/* ───────── Ke cahaya ───────── */
const NAIK = 98;
show.shot('ke cahaya', NAIK, { fstop: 5.6, cam: [{ f: 0, eye: (t) => below(t), at: (t) => inSet(jack.part('chest', t)).add(v(0, 0.5, 0)), mm: 25, via: 'line' }, { f: NAIK, mm: 27 }] }, (f) => {
  for (let n = 2; n < NAIK; n += 14) cue(f(n), 'jantung', 1); jack.look(f(0), 'takut.4', 6).look(f(40), 'sakit.2', 8);
});
const U = show.find('ke cahaya').f, root = () => spot(U(0));
const below = path([[U(0), () => root().add(v(0.9, -1.75, 0.5))], [U(NAIK), () => root().add(v(0.75, -0.65, 0.9))]]);
/** Frame terakhir di dalam air. */
export const OUT = show.length;
