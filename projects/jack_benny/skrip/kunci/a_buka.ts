/** Kunci · babak 1: pasar, dua tahanan, kilau, dan kunci yang mengayun. */
import type { Human, V3 } from 'rigmo/sim/acting/human';
import { F, KEY, NEST, benny as B, cue, front, hen as H, jack as J, nearBar, show, swing, v, walt as W } from './panggung';

export const head = (h: Human, dy = 0) => (t: number) => h.headAt(t, dy);
export const keyPoint = () => v(...KEY).add(v(0, -0.12, 0));

// ── Walt tidur sepanjang film: tarik napas, tahan, lalu bibirnya bergetar ──
export function snore(from: number, to: number) {
  for (let t = from; t < to; t += 62) {
    W.pose(t, { bend: -13, sq: 0.035, hp: -18, hr: 5 }, 26, 'soft').pose(t + 30, { bend: -5, sq: -0.015, hp: -30, hr: -3 }, 24, 'soft');
    W.look(t + 4, 'tidur.2', 10).look(t + 34, 'tiup.1', 5, { eyeOpen: 0.02, lidL: 0, lidR: 0 }).look(t + 50, 'tidur.1', 6);
    cue(t + 2, 'dengkur', 0.6); cue(t + 32, 'siul', 0.5);
  }
}
W.pose(-30, { hip: 0.555, oz: -0.638, stance: 0.16, bend: -8, hp: -26, hy: 0, L: [0.12, -0.62, 0.42], R: [0.1, -0.6, 0.44], le: -20, re: -20, hatT: 30, life: 0.3 }, 1, 'cut').look(-30, 'tidur.1', 0.1, {}, 'cut');
H.pose(-30, { up: 0, lid: 1, N: [0, -0.05, -0.02] }, 1, 'cut');

const grip = (h: Human, a: number, b: number, l: [number, number], r: [number, number]) => h.pin('L', a, b, () => nearBar(...l), { in: 0 }).pin('R', a, b, () => nearBar(...r), { in: 0 });

/* ═════════ Pasar ═════════ */
show.shot('pasar', 92, {
  cam: [{ f: 0, eye: [2.6, 10.5, 19], at: [0.6, 1.4, -6], mm: 25, via: 'out' }, { f: 58, eye: [0.5, 3.1, 7.8], at: [0.2, 2.1, -0.4], mm: 30, via: 'soft' }, { f: 92, eye: [0.1, 2.36, 4.3], at: [0, 2.28, 0.6], mm: 40 }], near: true, fstop: 11,
}, (f) => {
  J.pose(f(-20), { x: 0.405, z: 0.36, yaw: 0, lean: 7, bend: 5, hr: 13, hy: -8, hp: -6, hip: 0.95, hsq: -0.05 }, 1, 'cut').look(f(-20), 'bosan.2', 1);
  B.pose(f(-20), { x: -0.405, z: 0.37, yaw: 0, lean: 7, bend: 6, hr: -9, hy: 10, hp: -4, hip: 0.94, hsq: -0.05 }, 1, 'cut').look(f(-20), 'bosan.3', 1);
  J.pose(f(18), { hr: -10, hy: 14 }, 7, 'soft').look(f(20), 'bosan.4', 3).pose(f(48), { hr: 13, hy: -8 }, 7, 'soft').look(f(50), 'bosan.2', 3);
  B.pose(f(26), { hr: 12, hy: -16 }, 8, 'soft').look(f(28), 'bosan.1', 3).pose(f(56), { hr: -9, hy: 10 }, 7, 'soft').look(f(58), 'bosan.3', 3);
  J.pose(f(74), { hr: -6, hy: 10 }, 7, 'soft').look(f(75), 'bosan.4', 3); B.pose(f(80), { hr: 8, hy: -12 }, 7, 'soft').look(f(81), 'bosan.1', 3);
});

/* ═════════ Dua tahanan ═════════ */
show.shot('dua tahanan', 64, { cam: [{ f: 0, eye: [0.05, 2.32, 3.35], at: [0, 2.26, 0.6], mm: 45, via: 'out' }, { f: 32, eye: [0.03, 2.32, 3.1], at: [0, 2.27, 0.6], mm: 45, via: 'soft' }, { f: 64, eye: [0.02, 2.34, 2.75], at: [0, 2.32, 0.6], mm: 48 }], near: true, fstop: 4 }, (f) => {
  grip(B, f(-130), f(70), [4, 1.16], [3, 1.08]);
  J.pin('L', f(-130), f(70), () => nearBar(7, 1.2), { in: 0 }).pin('R', f(-130), f(21), () => nearBar(6, 1.28), { in: 0, out: 1.5 }).pin('R', f(29), f(70), () => nearBar(6, 1.28), { in: 3 });
  // Anak lewat bawa permen: mata, lalu kepala, lalu badan Benny ikut tertarik.
  const candy = (t: number) => v(-3.3 + 0.2 * (t - f(0)), 2.0, 1.55);
  show.mark('permen lewat', f(0));
  B.gaze(f(2), candy, 0.55, 3).look(f(4), 'sadar.1', 2).pose(f(5), { hsq: 0.04, hip: 0.965, hr: 0 }, 3).look(f(10), 'ngiler.1', 2.5);
  // Lehernya memanjang mengejar permen, sampai pipinya menggencet pipi Jack.
  B.pose(f(9), { ox: -0.05, side: -7, hr: 4, neck: 0.03 }, 3).pose(f(13), { ox: 0.07, side: 20, hr: 2, neck: 0.1, sq: 0.05, hsq: 0.05, bend: 10 }, 4).look(f(14), 'ngiler.3', 1.5, { lick: 1 }).pose(f(17), { ox: 0.12, side: 33, hr: -8, neck: 0.16, bend: 14 }, 2, 'slam').tremble(f(18), f(23), 0.6);
  J.pose(f(18.6), { side: 6, hr: 17, hsq: -0.13, ox: 0.04, hy: 8 }, 1.2, 'slam').look(f(18.6), 'sakit.5', 1); cue(f(18), 'tepuk kecil', 0.8);
  // Tangan Jack mendorong mukanya balik ke tempat. Boing.
  J.look(f(21), 'kesal.3', 1.5).pin('R', f(22), f(26.5), (t) => B.part('head', t, [0.09, -0.03, 0.2]), { in: 1.2, out: 2, space: 'world', stretch: 1.4 }).pose(f(23.5), { side: -6, hr: -4, hsq: 0, ox: -0.02, hy: -24, twist: -14 }, 2.4).pose(f(28), { side: 0, twist: 0 }, 4);
  B.pose(f(23.5), { ox: -0.02, side: -8, hr: -16, neck: 0.0, sq: 0, hsq: -0.06, bend: 4 }, 2.6, 'pop').look(f(23.5), 'jijik.1', 1).look(f(26), 'ngiler.2', 2).pose(f(29), { side: 0, hsq: 0, ox: 0 }, 4); cue(f(23.5), 'boing', 0.7);
  B.face.to(f(26), { lickX: 1 }, 2, 'snap'); B.face.to(f(29), { lickX: -1 }, 3, 'snap'); B.face.to(f(33), { lickX: 0 }, 2, 'snap');
  // Jack mengetuk-ngetuk kaki, lalu cuma melirik: dia tidak sudi tergoda permen.
  J.pose(f(0), { hr: 4, hy: -4, ox: -0.02 }, 6, 'soft').pose(f(9), { hy: 12, hr: -7, ox: 0.03 }, 5).pose(f(28), { hy: 4, hr: 9, ox: -0.02 }, 4).layer('hip', f(0), f(17), (t) => 0.012 * Math.max(0, Math.sin(t * 0.62)));
  J.gaze(f(9), candy, 0.1, 3).look(f(10), 'selidik.3', 2.5).gaze(f(19), head(B), 0.1, 2).look(f(28), 'bosan.4', 2.5).gaze(f(28), null, 0, 3);
  // Perut keroncongan: badan Benny bergetar, Jack melirik, lalu memutar bola mata.
  B.gaze(f(33), null, 0, 3).look(f(33), 'sadar.3', 2).pose(f(33), { hp: -20, hy: 0, bend: 10 }, 3);
  B.kick(f(34), 'sq', 0.075, 9, 6).kick(f(34), 'ox', 0.02, 11, 6).kick(f(41), 'sq', 0.05, 10, 5);
  cue(f(34), 'keroncong', 1);
  J.look(f(35), 'sadar.3', 2).pose(f(35), { hy: -34, hr: 4, hp: -12, hsq: 0.04 }, 3).gaze(f(35), () => v(-0.4, F + 1.05, 0.5), 0.2, 2);
  J.look(f(40), 'selidik.1', 2.5).pose(f(41), { hr: 14 }, 4).look(f(45), 'kesal.1', 2).gaze(f(45), [0.3, 4.4, 1.6], 0.1, 3).pose(f(46), { hy: 4, hp: 10, hr: 6 }, 4);
  B.look(f(42), 'malu.1', 2.5).pose(f(43), { hy: 22, hr: 10, hp: -4 }, 4).gaze(f(43), head(J), 0.2, 2);
  // Menghela napas bersama: naik dulu, lalu merosot di jeruji.
  J.pose(f(49), { sq: 0.04, hip: 0.98, hp: 10 }, 4, 'soft').look(f(49), 'kesal.2', 2);
  B.pose(f(50), { sq: 0.04, hip: 0.975, hp: 10, hy: 4 }, 4, 'soft').look(f(50), 'kesal.2', 2).gaze(f(50), null);
  cue(f(54), 'helaan', 0.8);
  J.pose(f(54), { sq: -0.03, hip: 0.87, bend: 14, hp: -18, hr: 16 }, 5).look(f(54), 'bosan.3', 2).gaze(f(54), null);
  B.pose(f(56), { sq: -0.035, hip: 0.85, bend: 16, hp: -20, hr: -15 }, 5).look(f(56), 'bosan.4', 2);
});

/* ═════════ Kilau ═════════ */
show.shot('kilau', 36, { cam: [{ f: 0, eye: [0.44, 2.3, 2.75], at: [0.42, 2.36, 0.6], mm: 58, via: 'out' }, { f: 9, eye: [0.5, 2.31, 2.6], at: [0.42, 2.38, 0.6], mm: 58, via: 'soft' }, { f: 17, eye: [1.86, 2.36, 2.0], at: [0.5, 2.42, 0.52], mm: 56, via: 'out' }, { f: 36, eye: [1.78, 2.36, 1.84], at: [0.52, 2.45, 0.52], mm: 58 }], near: true, fstop: 3.2 }, (f) => {
  show.mark('kilau', f(3));
  cue(f(3), 'ting', 0.7);
  J.look(f(3), 'silau.2', 1.5).pose(f(3), { hy: -18, hp: 2, hr: 10, hip: 0.9 }, 2.5).look(f(8), 'silau.1', 1.5).pose(f(8), { hy: 8, hr: -6 }, 2.5).blink(f(6), 2);
  J.look(f(12), 'selidik.2', 2).pose(f(12), { hy: 24, hp: 0, hr: 6, hip: 0.94, bend: 8 }, 3).gaze(f(11), keyPoint, 0.3, 2);
  J.look(f(17), 'sadar.2', 1.5).pose(f(17), { hsq: 0.12, hip: 0.975, hy: 36, hr: 0, hp: 4 }, 2, 'pop').kick(f(17), 'hat', 0.09, 3, 5);
  J.look(f(22), 'kagum.1', 2).pose(f(22), { hsq: 0.02, bend: 3 }, 4).blink(f(26), 2).look(f(28), 'kagum.2', 2);
});

/* ═════════ Kuncinya ═════════ */
show.shot('kuncinya', 32, { cam: [{ f: 0, eye: [1.02, 2.02, 0.5], at: [2.1, 1.55, 0.05], mm: 38, via: 'out' }, { f: 32, eye: [1.3, 1.88, 0.42], at: [2.1, 1.53, 0.08], mm: 42 }], fstop: 4 }, (f) => {
  swing.kick(f(-4), 24, 1.5, 26);
  show.mark('kunci berkilau', f(7)); show.mark('kunci berkilau 2', f(21));
  cue(f(7), 'ting', 1); cue(f(21), 'ting', 0.8);
  H.pose(f(9), { lid: 0.6, N: [0, 0, 0], hr: 10 }, 3).pose(f(16), { lid: 1, N: [0, -0.05, -0.02], hr: 0 }, 5);
});

/* ═════════ Ikut ayunan ═════════ */
show.shot('ikut ayunan', 58, { cam: [{ f: 0, eye: [2.75, 2.3, 1.15], at: [0.9, 2.3, 0.0], mm: 40, via: 'out' }, { f: 58, eye: [2.5, 2.3, 1.0], at: [0.9, 2.3, 0.02], mm: 42 }], fstop: 4 }, (f) => {
  J.pin('L', f(-0.5), f(40), () => front(0.02, 1.12), { in: 0 }).pin('R', f(-0.5), f(40), () => front(0.535, 1.16), { in: 0 });
  B.pin('L', f(-0.5), f(40), () => front(-0.535, 1.12), { in: 0 }).pin('R', f(-0.5), f(40), () => front(-0.02, 1.0), { in: 0 });
  const start = { lean: 6, bend: 4, hy: 0, hp: -8, hr: 0, hip: 0.95, hsq: 0, sq: 0, ox: 0, oz: 0 };
  J.pose(f(-0.5), { x: 0.95, z: 0.27, yaw: 74, ...start }, 1, 'cut').look(f(-0.5), 'kagum.1', 1, {}, 'cut');
  B.pose(f(-0.5), { x: 0.95, z: -0.27, yaw: 82, ...start }, 1, 'cut').look(f(-0.5), 'polos.1', 1, {}, 'cut');
  // Dua kepala mengikuti kunci seperti menonton tenis.
  [0, 1, 2, 3].forEach((i) => {
    const s = i % 2 ? 1 : -1, t = f(2 + i * 8), side = () => v(2.1, 1.7, -0.85 * s);
    J.pose(t, { hy: 30 * s, hr: 9 * s, ox: 0.05 * s }, 4.5).gaze(t - 1.5, side, 0, 2);
    B.pose(t + 0.8, { hy: 30 * s, hr: 12 * s, ox: 0.06 * s }, 4.5).gaze(t - 0.6, side, 0, 2);
    cue(t + 2, i % 2 ? 'tok' : 'tik', 0.7);
  });
  J.look(f(12), 'licik.4', 2).look(f(26), 'kagum.2', 2); B.look(f(10), 'kagum.1', 2).look(f(20), 'ngiler.1', 2);
  // Berhenti. Saling lihat. Dua-duanya punya ide yang sama.
  J.pose(f(35), { hy: 0, hr: 0, hp: 0, ox: 0 }, 3).look(f(35), 'polos.2', 2).gaze(f(34), null).blink(f(36), 3);
  B.pose(f(36), { hy: 0, hr: 0, hp: 0, ox: 0 }, 3).look(f(36), 'polos.1', 2).gaze(f(35), null).blink(f(38), 3);
  J.pose(f(41), { hy: 17, twist: 4, hr: 6, hsq: 0.04 }, 2.5).gaze(f(40), head(B), 0, 1.5).look(f(42), 'licik.3', 2);
  B.pose(f(41.5), { hy: -56, hp: 4, twist: -14, hsq: 0.04 }, 2.5).gaze(f(40.5), head(J), 0, 1.5).look(f(43), 'senang.2', 2);
  for (const n of [48, 51.5]) { J.face.ch.browYL.kick(f(n), 0.7, 4, 3); J.face.ch.browYR.kick(f(n), 0.7, 4, 3); J.kick(f(n), 'hp', 4, 4, 4); }
  B.kick(f(47), 'hip', -0.05, 5, 7).kick(f(47), 'hp', 8, 5, 8).look(f(51), 'senang.3', 2);
  J.pose(f(43), { L: [0.02, -0.42, 0.62], R: [-0.3, -0.42, 0.62] }, 4).kick(f(46), 'lx', 0.12, 6, 9).kick(f(46), 'rx', -0.12, 6, 9);
});
export const nest: V3 = NEST;
