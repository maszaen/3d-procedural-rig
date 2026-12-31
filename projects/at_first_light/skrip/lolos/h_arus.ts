/**
 * Lolos · 8. Air terjun. Di ujung sungai dia muncul sekali lagi, dan baru sekarang mendengarnya: gemuruh. Di depannya sungainya habis,
 * sesudah itu cuma langit. Dia berbalik dan berenang menjauh dengan sisa tenaganya. Satu batu terakhir. Lalu tidak ada apa-apa lagi.
 */
import { path } from 'rigmo/sim/acting/rail';
import { fx } from './air';
import { LAST } from './bibir';
import { cue, inSet, jack, level, LIP, say, show, v, world } from './panggung';

const face = (t: number) => jack.headAt(t);
/** Titik di dekatnya yang ikut hanyut tapi tidak ikut terangguk: `up` dari muka air, sisanya dari letak kepalanya yang dirata-rata mulai frame `from`. */
const calm = (from: number, to = 1e9) => (t: number, x: number, up: number, z: number) => { const p = v(0, 0, 0); for (const k of [-14, -5, 5, 14]) p.addScaledVector(face(Math.min(to, Math.max(from, t + k))), 0.25); return v(p.x + x, level(p.x, Math.min(p.z, LIP - 0.2)) + up, p.z + z); };

/* ───────── Gemuruh ───────── */
const GEMURUH = 106, MUKA = 64;
show.shot('gemuruh', GEMURUH, { setups: [
  { f: 0, name: 'dari belakang', fstop: 7, shake: 0.07, cam: [{ f: 0, eye: (t) => behind(t), at: (t) => edge(t), mm: 28, via: 'line' }, { f: MUKA, mm: 34 }] },
  { f: MUKA, name: 'muka', fstop: 3.4, shake: 0.07, cam: [{ f: MUKA, eye: (t) => near(t, 0.42, 0.3, 1.3), at: (t) => near(t, 0, 0.14, 0), mm: 42, via: 'line' }, { f: GEMURUH, eye: (t) => near(t, 0.36, 0.28, 1.12), mm: 46 }] },
] }, (f) => {
  cue(f(8), 'napas panjang', 1); cue(f(0), 'gemuruh', 1); jack.look(f(0), 'sakit.2', 2, { mouthOpen: 0.85, sweat: 1 }).look(f(26), 'takut.4', 8, { sweat: 0.8 });
  // Baru sekarang ia mendengarnya. Tangannya berhenti.
  jack.look(f(MUKA - 6), 'sadar.3', 5, { sweat: 0.8 }).look(f(MUKA + 10), 'sadar.1', 5, { sweat: 0.8, mouthOpen: 0.25 }).look(f(MUKA + 24), 'takut.2', 5, { sweat: 0.8 }); cue(f(MUKA + 4), 'jantung', 0.8); cue(f(MUKA + 20), 'jantung', 0.9);
});
export const AR = show.find('gemuruh').f;
const near = calm(AR(10)), behind = path([[AR(0), (t) => near(t, -0.55, 0.52, -2.15)], [AR(MUKA), (t) => near(t, -0.36, 0.34, -1.45)]]), edge = path([[AR(0), (t) => near(t, 0.3, 0.1, 3)], [AR(MUKA), (t) => near(t, 0.55, 0.06, 3)]]);

/* ───────── Berenang menjauh ───────── */
const LAWAN = 128;
show.shot('melawan', LAWAN, { fstop: 6.3, shake: 0.1, cam: [{ f: 0, eye: (t) => ahead(t), at: (t) => near2(t, 0.08, 0.12, 0), mm: 42, via: 'line' }, { f: LAWAN, mm: 54 }] }, (f) => {
  say(f(6), 'j_napas', { nod: 0 }); jack.look(f(-0.5), 'takut.2', 1, { sweat: 0.8 }, 'cut').look(f(10), 'marah.2', 6, { sweat: 1 }).look(f(52), 'sakit.2', 7, { sweat: 1 }).look(f(96), 'takut.4', 9, { sweat: 1 });
});
export const LW = show.find('melawan').f;
const near2 = calm(LW(4)), ahead = path([[LW(0), (t) => near2(t, 0.75, 0.42, -2.5)], [LW(LAWAN), (t) => near2(t, 0.55, 0.36, -2.15)]]);

/* ───────── Batu terakhir ───────── */
const BATU = 62, SAMPAI = 22, HABIS = 50;
/** Tangannya menyambar batu itu, dan jarinya habis. */
export const CLUTCH = show.length + SAMPAI, GONE = show.length + HABIS;
show.shot('batu terakhir', BATU, { fstop: 4.5, shake: 0.1, cam: [{ f: 0, eye: () => LAST.clone().add(v(2.2, 0.72, -1.5)), at: () => LAST.clone().add(v(0.16, 0.02, 0.12)), mm: 32, via: 'line', focus: () => LAST }, { f: HABIS, eye: () => LAST.clone().add(v(2.0, 0.66, -1.38)), mm: 35, via: 'soft', focus: () => LAST }, { f: BATU, at: () => LAST.clone().add(v(0.4, -0.08, 0.7)), mm: 33, focus: () => LAST }], jolts: [[SAMPAI, 0.5]] }, (f) => {
  cue(CLUTCH, 'tangan di batu', 1); cue(GONE, 'tali terlepas', 0.5); jack.look(f(-0.5), 'takut.2', 1, { sweat: 1 }, 'cut').look(CLUTCH - 2, 'marah.3', 3, { sweat: 1 }).look(CLUTCH + 14, 'sakit.2', 5, { sweat: 1 }).look(GONE - 3, 'takut.2', 3, { sweat: 1, mouthOpen: 0.7 }).look(GONE + 9, 'takut.4', 5, { sweat: 1 }); say(GONE - 2, 'j_hirup', { nod: 0 });
});
export const BT = show.find('batu terakhir').f;

/* ───────── Lewat bibirnya, bersama airnya ───────── */
const LEWAT = 62;
/** Gambarnya mundur sebentar: sapuan arusnya dilihat sekali lagi dari samping. */
export const AGAIN = 12;
show.shot('lewat bibir', LEWAT, { fstop: 9, shake: 0.05, cam: [{ f: 0, eye: [10.6, -13.75, 30.9], at: [6.35, -15.15, 31.35], mm: 36, via: 'line' }, { f: LEWAT, eye: [10.75, -13.6, 31.1], at: [6.6, -16.1, 32.0], mm: 35 }] }, (f) => { cue(f(0), 'air terjun', 1); });
export const LB = show.find('lewat bibir').f;

/* ───────── Dari atas bibirnya, ke bawah: airnya jatuh terus sampai ke lembah. Dia tidak kelihatan ───────── */
const TERJUN = 92;
show.shot('air terjun', TERJUN, { fstop: 16, shake: 0.012, cam: [{ f: 0, eye: [16.4, -5.6, 46.6], at: [4.2, -90, 38.4], mm: 20, via: 'line' }, { f: TERJUN, eye: [15.2, -9.4, 46], at: [4, -92, 38.6], mm: 21 }] }, () => {});

/* Semburan di batu itu. */
fx.spurt(CLUTCH, () => world(LAST), { up: 2.8, wide: 1.1, n: 60, size: 0.011 }).spurt(GONE, () => world(LAST), { up: 2.4, wide: 0.9, n: 40, size: 0.01 });
void inSet;
