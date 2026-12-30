/**
 * Lolos · 8a. Arus. Dia lolos dari peluru, lalu baru mendengarnya: gemuruh. Sungainya habis di depan, sesudah itu cuma langit. Dia melawan
 * sampai tenaganya habis, lilitan talinya lepas, dan tali yang tadi mau membunuhnya sekarang menahannya di bibir jurang.
 */
import { path } from 'rigmo/sim/acting/rail';
import { fx } from './air';
import { EXIT, GAP } from './bibir';
import { cue, inSet, jack, level, LIP, say, show, v, world } from './panggung';

const face = (t: number) => jack.headAt(t);
/** Titik di dekatnya yang tidak ikut terangguk: `up` dari muka air, sisanya dari letak kepalanya yang dirata-rata mulai frame `from`. */
export const calm = (from: number) => (t: number, x: number, up: number, z: number) => { const p = v(0, 0, 0); for (const k of [-14, -5, 5, 14]) p.addScaledVector(face(Math.max(from, t + k)), 0.25); return v(p.x + x, level(p.x, Math.min(p.z, LIP - 0.2)) + up, p.z + z); };

/* ───────── Gemuruh ───────── */
const GEMURUH = 112, MUKA = 70;
show.shot('gemuruh', GEMURUH, { setups: [
  { f: 0, name: 'dari belakang', fstop: 7, shake: 0.05, cam: [{ f: 0, eye: (t) => behind(t), at: (t) => edge(t), mm: 30, via: 'line' }, { f: MUKA, mm: 38 }] },
  { f: MUKA, name: 'muka', fstop: 3.4, shake: 0.05, cam: [{ f: MUKA, eye: (t) => near(t, 0.42, 0.3, 1.3), at: (t) => near(t, 0, 0.14, 0), mm: 42, via: 'line' }, { f: GEMURUH, eye: (t) => near(t, 0.36, 0.28, 1.12), mm: 46 }] },
] }, (f) => {
  cue(f(10), 'napas panjang', 1); cue(f(0), 'gemuruh', 1); jack.look(f(0), 'sakit.2', 2, { mouthOpen: 0.8, sweat: 1 }).look(f(30), 'takut.4', 8, { sweat: 0.8 });
  // Baru sekarang ia mendengarnya. Tangannya berhenti.
  jack.look(f(MUKA - 6), 'sadar.3', 5, { sweat: 0.8 }).look(f(MUKA + 12), 'sadar.1', 5, { sweat: 0.8, mouthOpen: 0.25 }).look(f(MUKA + 27), 'takut.2', 5, { sweat: 0.8 }); cue(f(MUKA + 4), 'jantung', 0.8); cue(f(MUKA + 22), 'jantung', 0.9);
});
export const AR = show.find('gemuruh').f;
const near = calm(AR(12)), behind = path([[AR(0), (t) => near(t, -0.5, 0.5, -2.1)], [AR(MUKA), (t) => near(t, -0.34, 0.34, -1.42)]]), edge = path([[AR(0), (t) => near(t, 0.3, 0.1, 3)], [AR(MUKA), (t) => near(t, 0.55, 0.06, 3)]]);

/* ───────── Melawan ───────── */
const LAWAN = 138;
show.shot('melawan', LAWAN, { fstop: 6.3, shake: 0.09, cam: [{ f: 0, eye: (t) => ahead(t), at: (t) => near2(t, 0.08, 0.12, 0), mm: 44, via: 'line' }, { f: LAWAN, mm: 56 }] }, (f) => {
  say(f(6), 'j_napas', { nod: 0 }); jack.look(f(-0.5), 'takut.2', 1, { sweat: 0.8 }, 'cut').look(f(10), 'marah.2', 6, { sweat: 1 }).look(f(52), 'sakit.2', 7, { sweat: 1 }).look(f(100), 'takut.4', 9, { sweat: 1 });
});
export const LW = show.find('melawan').f;
const near2 = calm(LW(4)), ahead = path([[LW(0), (t) => near2(t, 0.75, 0.42, -2.5)], [LW(LAWAN), (t) => near2(t, 0.55, 0.36, -2.15)]]);

/* ───────── Lilitannya lepas ───────── */
const LEPAS = 62, BATU = 26;
/** Lilitannya mulai lepas, dan ujungnya masuk ke celah batu. */
export const SLIP = show.length + 5, JAM = show.length + 44;
show.shot('lilitannya lepas', LEPAS, { setups: [
  { f: 0, name: 'tangan', fstop: 3.4, shake: 0.08, cam: [{ f: 0, eye: (t) => near2(t, 0.62, 0.5, -1.5), at: (t) => { const p = inSet(jack.part('Lwrist', t)).lerp(jack.headAt(t, 0), 0.42); return v(p.x, Math.max(p.y, level(p.x, p.z) + 0.06), p.z); }, mm: 42, via: 'line' }, { f: BATU, mm: 39 }] },
  { f: BATU, name: 'celah batu', fstop: 5, shake: 0.05, cam: [{ f: BATU, eye: [7.75, -14.32, 26.75], at: [9.05, -14.8, 28.15], mm: 40, via: 'line' }, { f: LEPAS, eye: [7.9, -14.36, 26.85], at: [9.2, -14.82, 28.3], mm: 44 }] },
] }, (f) => {
  cue(SLIP, 'tali terlepas', 1); cue(JAM, 'tali tersangkut', 1); jack.look(f(0), 'takut.2', 4, { sweat: 1 });
});
export const LP = show.find('lilitannya lepas').f;

/* ───────── Tertahan ───────── */
const TAHAN = 156, LUAR = 62;
/** Talinya habis: ia tersentak di lehernya. */
export const YANK = show.length + 26;
show.shot('tertahan', TAHAN, { setups: [
  { f: 0, name: 'tersentak', fstop: 7, shake: 0.07, cam: [{ f: 0, eye: [12.35, -14.28, 31.05], at: [9.0, -14.75, 29.6], mm: 28, via: 'line' }, { f: 26, at: [9.0, -14.8, 30.4], mm: 30, via: 'soft' }, { f: LUAR, at: [9.15, -14.85, 30.9], mm: 34 }] },
  { f: LUAR, name: 'jurang', fstop: 9, shake: 0.03, cam: [{ f: LUAR, eye: (t) => over(t), at: (t) => under(t), mm: 32, via: 'line' }, { f: TAHAN, mm: 26 }] },
], jolts: [[26, 0.7]] }, (f) => {
  cue(YANK, 'tali tegang', 1); say(YANK + 1, 'j_cekik', { nod: 0 }); jack.look(YANK - 8, 'takut.2', 3, { sweat: 1 }).look(YANK, 'syok.2', 2).look(YANK + 7, 'sakit.2', 4, { sweat: 1 }).look(YANK + 46, 'sakit.5', 6, { sweat: 0.8 }).look(f(116), 'takut.4', 8, { sweat: 0.8 }); cue(f(LUAR), 'air terjun', 1);
});
export const TH = show.find('tertahan').f;
const over = path([[TH(LUAR), [10.6, -14.55, 32.9]], [TH(TAHAN), [15.6, -10.4, 38.6]]]), under = path([[TH(LUAR), [9.2, -14.95, 31.0]], [TH(TAHAN), [8.9, -18.2, 32.2]]]);

/* Semburan di tempat talinya masuk ke celah batu, dan waktu ia menegang. */
fx.spurt(JAM, () => world(GAP), { up: 2.6, wide: 0.9, n: 50, size: 0.012 }).spurt(YANK, () => world(EXIT), { up: 2.4, wide: 0.6, n: 40, size: 0.01 }).spurt(YANK, () => world(EXIT.clone().add(v(0, 0, 0.9))), { up: 2, wide: 0.6, n: 40, size: 0.01 });
