/**
 * Lolos · 6. Jatuh, lalu diseret. Satu gambar utuh dari balok sampai ke air. Di dalamnya semua bunyi hilang, dan arusnya langsung mengambil
 * dia: terguling, dilewatkan di atas koin itu, lalu berenang ke cahaya dengan terdorong ke hilir tiap kali tangannya menjangkau.
 */
import { path } from 'rigmo/sim/acting/rail';
import { COIN } from './arus';
import { SNAP } from './e_pisau';
import { captain, cue, inSet, jack, LEVEL, recruit, sergeant, show, v } from './panggung';

/** Kakinya kena air sekian frame sesudah untai terakhir putus. */
export const HIT = 42, IN = SNAP + HIT;
const Q = show.length - SNAP;
/* ───────── Lima belas meter ───────── */
const JATUH = HIT - Q + 27;
show.shot('jatuh', JATUH, { fstop: 8, shake: 0.01, cam: [{ f: 0, eye: [6.6, LEVEL + 1.15, 14.6], at: (t) => tracked(t), mm: 46, via: 'line' }, { f: HIT - Q, mm: 46, via: 'line' }, { f: JATUH, mm: 45 }], jolts: [[HIT - Q, 0.4]] }, () => {
  recruit.look(SNAP + 1, 'syok.2', 2).look(SNAP + 9, 'takut.2', 5, { sweat: 1 }); sergeant.look(SNAP + 2, 'syok.1', 2).look(SNAP + 11, 'takut.3', 6); captain.look(SNAP + 6, 'sadar.1', 4);
  cue(SNAP + 3, 'angin jatuh', 1); cue(IN, 'badan masuk air', 1);
});
/** Kameranya mengikuti jatuhnya, sedikit terlambat, lalu berhenti di permukaannya. */
const tracked = (t: number) => { const p = inSet(jack.part('pelvis', Math.min(t, IN + 2))), q = inSet(jack.part('pelvis', Math.min(t - 2, IN + 2))); return v(0.1, Math.max(LEVEL + 0.7, 0.5 * (p.y + q.y) + 0.2), 2.5); };
/** Gambar di dalam air mulai dari saat ia menembus permukaannya, jadi jamnya mundur sebentar. */
export const OVER = JATUH + Q - HIT - 2, WET = show.length;

/* ───────── Diseret ───────── */
/** Badannya, dirata-rata satu detik: kameranya ikut hanyut bersamanya, tapi tidak ikut tersentak. */
export const eased = (from: number, to = 1e9) => (t: number, x: number, y: number, z: number) => { const p = v(x, y, z); for (const k of [-15, -9, -3, 3, 9, 15]) p.addScaledVector(inSet(jack.part('chest', Math.min(to, Math.max(from, t + k)))), 1 / 6); return p; };
const SERET = 128;
show.shot('diseret', SERET, { fstop: 5.6, shake: 0.05, cam: [{ f: 0, eye: (t) => eye1(t), at: (t) => at1(t), mm: 25, via: 'line' }, { f: 46, mm: 27, via: 'soft' }, { f: SERET, mm: 36 }] }, (f) => {
  cue(f(0), 'di dalam air', 1); for (let n = 26; n < SERET; n += 30) cue(f(n), 'jantung', 1);
  jack.look(f(-0.5), 'sakit.2', 1, {}, 'cut').look(f(34), 'takut.2', 6, { mouthOpen: 0.1 }).look(f(76), 'marah.2', 6).look(f(108), 'takut.4', 7); cue(f(84), 'tali berderit', 0.7); cue(f(104), 'gelembung', 0.9);
});
const D = show.find('diseret').f, by1 = eased(D(40));
const eye1 = path([[D(0), [3.1, LEVEL - 1.7, 5.3]], [D(34), [1.75, LEVEL - 3.1, 5.4]], [D(74), (t) => by1(t, 2.95, 0.25, -0.5)], [D(SERET), (t) => by1(t, 2.2, 0.2, -0.8)]]);
const at1 = path([[D(0), [0.05, LEVEL - 1.45, 3.0]], [D(24), (t) => inSet(jack.part('chest', t)).add(v(0, 0.1, 0))], [D(74), (t) => by1(t, 0, 0.08, 0)], [D(SERET), (t) => by1(t, 0, 0.22, 0)]]);

/* ───────── Koin itu, lewat begitu saja di bawahnya ───────── */
const KILAU = 42;
/** Koinnya di dasar sungai. */
export const DOWN = v(COIN.x, 0, COIN.z);
show.shot('koin di dasar', KILAU, { fstop: 5.6, shake: 0.03, cam: [{ f: 0, eye: () => DOWN.clone().add(v(-0.45, 0.95, -1.15)), at: (t) => glide(t), mm: 40, via: 'line', focus: () => DOWN }, { f: KILAU, eye: () => DOWN.clone().add(v(-0.35, 0.82, 0.05)), mm: 42 }] }, (f) => { cue(f(12), 'koin berkilau', 0.5); cue(f(6), 'jantung', 1); cue(f(34), 'jantung', 1); });
const KK = show.find('koin di dasar').f, glide = path([[KK(0), () => DOWN.clone().add(v(0.02, 0, -0.18))], [KK(KILAU), () => DOWN.clone().add(v(0.06, 0, 0.2))]]);

/* ───────── Ke cahaya ───────── */
const NAIK = 142, BAWAH = 90;
show.shot('ke cahaya', NAIK, { setups: [
  // Dari atasnya: mukanya, tenaganya, dan gelapnya dasar di bawah kakinya.
  { f: 0, name: 'mukanya', fstop: 5, shake: 0.05, cam: [{ f: 0, eye: (t) => by2(t, 1.5, 0.95, -0.42), at: (t) => by2(t, 0.04, 0.12, 0), mm: 30, via: 'line' }, { f: BAWAH, eye: (t) => by2(t, 1.16, 0.8, -0.3), mm: 33 }] },
  // Dari bawahnya: permukaannya sudah dekat.
  { f: BAWAH, name: 'permukaannya', fstop: 6.3, shake: 0.05, cam: [{ f: BAWAH, eye: (t) => by2(t, 1.75, -1.3, 0.35), at: (t) => by2(t, 0, 0.42, 0), mm: 25, via: 'line' }, { f: NAIK, eye: (t) => by2(t, 1.5, -1.25, 0.2), mm: 27 }] },
] }, (f) => {
  for (let n = 2; n < NAIK; n += 15) cue(f(n), 'jantung', 1); jack.look(f(0), 'takut.4', 6).look(f(36), 'marah.2', 8).look(f(78), 'sakit.2', 8, { mouthOpen: 0.35 }).look(f(112), 'sakit.5', 8);
});
const U = show.find('ke cahaya').f, by2 = eased(U(0));
/** Frame terakhir di dalam air. */
export const OUT = show.length;
