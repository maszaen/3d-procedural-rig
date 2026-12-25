/** Kunci · babak 1: pasar, dua tahanan, permen lewat, dan kunci yang berkilau. Satu gambar panjang tanpa potongan, lalu rencananya. */
import type { Human, V3 } from 'rigmo/sim/acting/human';
import { CANDY, F, KEY, NEST, keyEnd, beat, benny as B, cue, front, hen as H, jack as J, nearBar, on, queue, say, secs, show, swing, v, walt as W } from './panggung';

export const head = (h: Human, dy = 0) => (t: number) => h.headAt(t, dy);
export const keyPoint = () => v(...KEY).add(v(0, -0.12, 0));

// ── Walt tidur sepanjang film: tarik napas, tahan, lalu bibirnya bergetar ──
export function snore(from: number, to: number) {
  for (let t = from; t < to; t += 62) {
    W.pose(t, { bend: -13, sq: 0.035, hp: -18, hr: 5 }, 26, 'soft').pose(t + 30, { bend: -5, sq: -0.015, hp: -30, hr: -3 }, 24, 'soft');
    W.look(t + 4, 'tidur.2', 10).look(t + 34, 'tiup.1', 5, { eyeOpen: 0.02, lidL: 0, lidR: 0 }).look(t + 50, 'tidur.1', 6);
    cue(t + 2, 'dengkur', 0.6);
  }
}
W.pose(-30, { hip: 0.555, oz: -0.638, stance: 0.16, bend: -8, hp: -26, hy: 0, L: [0.12, -0.62, 0.42], R: [0.1, -0.6, 0.44], le: -20, re: -20, hatT: 30, life: 0.3 }, 1, 'cut').look(-30, 'tidur.1', 0.1, {}, 'cut');
H.pose(-30, { up: 0, lid: 1, N: [0, -0.05, -0.02] }, 1, 'cut');

/* ═════════ Pasar ═════════ */
show.shot('pasar', 92, {
  cam: [{ f: 0, eye: [2.6, 10.5, 19], at: [0.6, 1.4, -6], mm: 25, via: 'out' }, { f: 92, eye: [0.06, 2.34, 3.5], at: [0, 2.27, 0.6], mm: 44, via: 'line' }], near: true, fstop: 11,
}, (f) => {
  J.pose(f(-20), { x: 0.448, z: 0.36, yaw: 0, lean: 7, bend: 5, hr: 13, hy: -8, hp: -6, hip: 0.95, hsq: -0.05 }, 1, 'cut').look(f(-20), 'bosan.2', 1);
  B.pose(f(-20), { x: -0.452, z: 0.37, yaw: 0, lean: 7, bend: 6, hr: -9, hy: 10, hp: -4, hip: 0.94, hsq: -0.05 }, 1, 'cut').look(f(-20), 'bosan.3', 1);
  J.pose(f(24), { hr: -10, hy: 14 }, 8, 'soft').look(f(26), 'bosan.4', 3).pose(f(58), { hr: 13, hy: -8 }, 8, 'soft').look(f(60), 'bosan.2', 3).pose(f(84), { hr: 4, hy: -2 }, 7, 'soft');
  B.pose(f(34), { hr: 12, hy: -16 }, 9, 'soft').look(f(36), 'bosan.1', 3).pose(f(70), { hr: -12, hy: 6, bend: 9 }, 8, 'soft').look(f(72), 'sedih.1', 3);
  say(f(14), 'm_pai', { gain: 0.5 }); say(f(60), 'p_permen1', { gain: 0.45 });
});

/* ═════════ Lima menit ═════════ */
const [askAt, fiveAt, whatAt, talkEnd] = queue(3, ['b_lama', 4], ['j_lima', 8], ['b_lima', 7]);
show.shot('lima menit', talkEnd, { join: true, cam: [{ f: talkEnd, eye: [0.03, 2.34, 3.25], at: [0, 2.28, 0.6], mm: 45 }], near: true, fstop: 4 }, (f) => {
  // Benny menghela napas, menoleh dengan memelas. Jack menjawab tanpa menoleh.
  B.pose(f(askAt - 3), { sq: 0.03, hp: 8 }, 4, 'soft').look(f(askAt), 'sedih.1', 2.5).pose(f(askAt + 6), { sq: 0, hy: 28, hr: -14, hp: 2 }, 6, 'soft').gaze(f(askAt + 5), head(J), 0.15, 3).look(f(askAt + 26), 'bosan.3', 3).kick(f(askAt + 26), 'hr', -5, 1.6, 9);
  say(f(askAt), 'b_lama');
  J.fidget(f(0), f(fiveAt), 0.7).gaze(f(fiveAt - 4), head(B), 0.04, 2).look(f(fiveAt - 3), 'bosan.1', 2).kick(f(fiveAt + 6), 'hr', 5, 1.6, 8);
  say(f(fiveAt), 'j_lima', { nod: 0.7 });
  J.gaze(f(whatAt - 5), null, 0, 3).look(f(whatAt - 2), 'bosan.4', 3);
  // Lima MENIT?! Melompat, lalu lemas lagi di jeruji.
  B.look(f(whatAt - 8), 'polos.1', 2).blink(f(whatAt - 5), 3).look(f(whatAt), 'sadar.2', 1.5).pose(f(whatAt + 1), { hsq: 0.05, hr: 0, hy: 30, hip: 0.96 }, 3);
  say(f(whatAt), 'b_lima');
  const jolt = f(on(whatAt, 'b_lima', 1)), slump = f(on(whatAt, 'b_lima', 2));
  B.pose(jolt, { hsq: 0.13, sq: 0.05, hip: 0.985, hp: 8 }, 2.2, 'pop').look(jolt, 'takut.1', 1.5).kick(jolt, 'hat', 0.07, 3, 5);
  J.pose(jolt + 1, { hy: -14, hsq: -0.06, hr: 9 }, 2.5, 'pop').look(jolt + 1, 'silau.2', 1.5).pose(jolt + 9, { hsq: 0, hr: 6 }, 4).look(jolt + 10, 'kesal.1', 2);
  B.pose(slump, { hsq: -0.05, sq: -0.02, hip: 0.87, bend: 15, hp: -16, hy: 10, hr: -17 }, 6).look(slump, 'sedih.2', 2).gaze(slump, null, 0, 3).kick(slump + 14, 'hp', -6, 2, 8);
  J.gaze(slump + 8, [0.4, 4.4, 1.6], 0.1, 3).look(slump + 9, 'bosan.1', 2.5).pose(slump + 16, { hy: 6, hr: 9 }, 6, 'soft').gaze(slump + 20, null, 0, 3);
});

/* ═════════ Dua tahanan ═════════ */
const PUSH = on(38, 'j_pipi', 1), GROWL = PUSH + 30, [bellyAt, boltAt, sighAt] = queue(GROWL + 18, ['j_perut', 7], ['b_petir', 9]), SIT = sighAt + 26;
show.shot('dua tahanan', SIT, {
  join: true, near: true, fstop: 4,
  cam: [{ f: 3, at: (t) => { const x = -3.3 + CANDY * (t - show.at('permen lewat')); return [Math.max(-0.62, Math.min(0.42, x * 0.5)), 2.25, 0.62]; }, mm: 45, via: 'soft' }, { f: 46, via: 'soft' }, { f: 60, at: [-0.02, 2.27, 0.6], mm: 49 },
    // Turun ke perut Benny, lalu naik lagi ke muka mereka.
    { f: GROWL - 4 }, { f: GROWL + 5, at: [-0.36, 1.9, 0.5], mm: 70 }, { f: GROWL + 13 }, { f: GROWL + 23, at: [0, 2.26, 0.6], mm: 48, via: 'line' }, { f: SIT, eye: [0.02, 2.33, 3.05], at: [0, 2.24, 0.6], mm: 48 }],
}, (f) => {
  // Penjual permen lewat: mata, lalu kepala, lalu seluruh leher Benny ikut tertarik.
  const candy = (t: number) => v(-3.3 + CANDY * (t - f(0)), 2.0, 1.55);
  show.mark('permen lewat', f(0));
  say(f(-6), 'p_permen2', { gain: 0.9 });
  B.gaze(f(7), candy, 0.5, 3).look(f(9), 'sadar.1', 2).pose(f(10), { hsq: 0.04, hip: 0.965, hr: 0, bend: 6, hp: 0, hy: -14 }, 4).look(f(16), 'ngiler.1', 2.5);
  B.pose(f(16), { ox: -0.05, side: -7, hr: 4, neck: 0.03, hy: 0 }, 5).pose(f(23), { ox: 0.12, side: 20, hr: 2, neck: 0.1, sq: 0.05, hsq: 0.05, bend: 10 }, 9, 'soft').look(f(25), 'ngiler.3', 1.5, { lick: 1 }).pose(f(33), { ox: 0.21, side: 33, hr: -8, neck: 0.16, bend: 14 }, 3, 'slam').tremble(f(36), f(PUSH), 0.5);
  say(f(18), 'b_permen');
  J.pose(f(0), { hr: 4, hy: -4, ox: -0.02 }, 6, 'soft').pose(f(13), { hy: 12, hr: -7, ox: 0.02 }, 6).gaze(f(12), candy, 0.1, 3).look(f(14), 'selidik.3', 2.5).look(f(26), 'bosan.4', 2.5).gaze(f(26), null, 0, 3).layer('hip', f(4), f(32), (t) => 0.012 * Math.max(0, Math.sin(t * 0.62)));
  // Pipi ketemu pipi.
  J.pose(f(35.6), { side: 6, hr: 17, hsq: -0.13, ox: 0.04, hy: 8 }, 1.4, 'slam').look(f(35.6), 'sakit.5', 1); cue(f(35), 'tepuk kecil', 0.8);
  say(f(38), 'j_pipi'); J.look(f(40), 'marah.4', 2).gaze(f(40), head(B), 0, 2);
  // Didorong balik ke tempatnya. Boing.
  J.look(f(PUSH), 'marah.2', 1.5).pin('R', f(PUSH - 1), f(PUSH + 6), (t) => B.part('head', t, [0.09, -0.03, 0.2]), { in: 1.6, out: 2, space: 'world', stretch: 1.4 }).pose(f(PUSH + 1.5), { side: -6, hr: -4, hsq: 0, ox: -0.02, hy: -24, twist: -14 }, 2.6).pose(f(PUSH + 9), { side: 0, twist: 0, hy: 0 }, 5).look(f(PUSH + 12), 'kesal.1', 2).gaze(f(PUSH + 13), null, 0, 3);
  B.pose(f(PUSH + 1.5), { ox: -0.02, side: -8, hr: -16, neck: 0, sq: 0, hsq: -0.06, bend: 4 }, 2.8, 'pop').look(f(PUSH + 1.5), 'jijik.1', 1).look(f(PUSH + 6), 'ngiler.2', 2).pose(f(PUSH + 9), { side: 0, hsq: 0, ox: 0 }, 5); cue(f(PUSH + 1.5), 'boing', 0.7);
  B.face.to(f(PUSH + 6), { lickX: 1 }, 3, 'snap'); B.face.to(f(PUSH + 11), { lickX: -1 }, 4, 'snap'); B.face.to(f(PUSH + 17), { lickX: 0 }, 3, 'snap'); B.look(f(PUSH + 20), 'senang.5', 2.5).gaze(f(PUSH + 18), null, 0, 3).pose(f(PUSH + 18), { hy: 8, hr: -6 }, 6, 'soft');
  // Perut keroncongan: seluruh badannya bergetar.
  B.look(f(GROWL), 'sadar.3', 2).pose(f(GROWL), { hp: -20, hy: 0, bend: 10 }, 4); cue(f(GROWL), 'keroncong', 1);
  for (const n of [0, 6, 12, 18]) B.kick(f(GROWL + n), 'sq', 0.075 - n * 0.002, 9, 5).kick(f(GROWL + n), 'ox', 0.02, 11, 5);
  J.look(f(GROWL + 6), 'sadar.3', 2).pose(f(GROWL + 6), { hy: -34, hr: 4, hp: -12, hsq: 0.04 }, 4).gaze(f(GROWL + 6), () => v(-0.4, F + 0.75, 0.5), 0.15, 2);
  J.look(f(bellyAt), 'selidik.1', 2.5).pose(f(bellyAt), { hr: 14, hsq: 0 }, 5); say(f(bellyAt), 'j_perut'); J.gaze(f(on(bellyAt, 'j_perut', 1)), head(B), 0.05, 2);
  // Itu... petir. Matanya ke langit yang biru.
  B.look(f(bellyAt + 8), 'malu.1', 2.5).pose(f(bellyAt + 6), { hy: -18, hr: 8, hp: -4 }, 5).look(f(boltAt - 1), 'kaku.1', 2).gaze(f(boltAt), [-1.6, 5.5, 3], 0.3, 3).pose(f(boltAt), { hy: -24, hr: -8, hp: 4 }, 6); say(f(boltAt), 'b_petir', { nod: 0.6 });
  B.look(f(on(boltAt, 'b_petir', 1)), 'polos.2', 2).kick(f(on(boltAt, 'b_petir', 1)), 'sq', 0.03, 3, 5);
  J.look(f(on(boltAt, 'b_petir', 1) + 6), 'bosan.1', 3).blink(f(on(boltAt, 'b_petir', 1) + 10), 3).pose(f(sighAt - 9), { hy: 4, hr: 6 }, 6, 'soft').gaze(f(sighAt - 9), null, 0, 3); B.gaze(f(sighAt - 6), null, 0, 3).pose(f(sighAt - 6), { hy: 4 }, 6, 'soft');
  // Menghela napas bersama: naik dulu, lalu merosot di jeruji.
  J.pose(f(sighAt - 4), { sq: 0.04, hip: 0.98, hp: 10 }, 5, 'soft').look(f(sighAt - 4), 'kesal.2', 2); B.pose(f(sighAt - 3), { sq: 0.04, hip: 0.975, hp: 10 }, 5, 'soft').look(f(sighAt - 3), 'kesal.2', 2);
  say(f(sighAt), 'j_haah1', { nod: 0 }); say(f(sighAt + 3), 'b_haah1', { nod: 0 });
  J.pose(f(sighAt + 3), { sq: -0.03, hip: 0.87, bend: 14, hp: -18, hr: 16 }, 7).look(f(sighAt + 3), 'bosan.3', 2); B.pose(f(sighAt + 6), { sq: -0.035, hip: 0.85, bend: 16, hp: -20, hr: -15 }, 7).look(f(sighAt + 6), 'bosan.4', 2);
});

/* ═════════ Kilau ═════════ */
show.shot('kilau', 46, { join: true, near: true, fstop: 3.2, cam: [{ f: 2 }, { f: 14, eye: [0.2, 2.33, 2.95], at: [0.4, 2.3, 0.6], mm: 58, via: 'line' }, { f: 38, at: [0.42, 2.34, 0.6], mm: 60 }] }, (f) => {
  show.mark('kilau', f(4)); cue(f(4), 'ting', 0.7);
  // Kilau kena mata. Tangannya jadi topi, mencari dari mana asalnya.
  J.look(f(5), 'silau.2', 1.5).pose(f(5), { hy: -18, hp: 2, hr: 10, hip: 0.9, bend: 8 }, 3); say(f(7), 'j_silau');
  J.look(f(14), 'silau.1', 2).pose(f(14), { hy: 6, hr: -6, R: [-0.02, 0.62, 0.36] }, 4).blink(f(12), 2).blink(f(20), 2);
  B.gaze(f(10), head(J), 0.3, 3).look(f(11), 'bingung.2', 2.5).pose(f(11), { hip: 0.93, bend: 8, hy: 14, hp: 0 }, 5);
  J.look(f(29), 'selidik.2', 2).pose(f(29), { hy: 26, hp: 0, hr: 6, hip: 0.94 }, 4).gaze(f(28), keyPoint, 0.3, 2);
  J.look(f(37), 'sadar.2', 1.5).pose(f(37), { hsq: 0.12, hip: 0.975, hy: 36, hr: 0, hp: 4, R: [0.2, -0.3, 0.5] }, 2.4, 'pop').kick(f(37), 'hat', 0.09, 3, 5);
  B.gaze(f(40), keyPoint, 0.4, 3).look(f(42), 'sadar.1', 2).pose(f(41), { hy: 34 }, 5);
});

/* ═════════ Kuncinya ═════════ */
// Kamera berputar mengikuti pandangan Jack: dari mukanya ke pinggang Walt, lalu naik ke muka Walt yang tidur.
const MUMBLE = 58, KEYLEN = MUMBLE + beat(secs('w_aman1')) + 10;
show.shot('kuncinya', KEYLEN, { join: true, fstop: 4, cam: [{ f: 0 }, { f: 17, eye: [1.75, 2.08, 2.55], at: [2.1, 1.56, 0.08], mm: 70, via: 'line' }, { f: 42, eye: [1.95, 2.06, 2.5], mm: 80, via: 'soft' }, { f: 62, eye: [3.7, 2.1, 2.45], at: [2.42, 1.98, 0.08], mm: 50, via: 'line' }, { f: KEYLEN, eye: [3.8, 2.1, 2.3], mm: 52 }] }, (f) => {
  swing.kick(f(2), 24, 1.5, 26); swing.kick(f(34), 12, 1.5, 20);
  show.mark('kunci berkilau', f(17)); show.mark('kunci berkilau 2', f(33)); cue(f(17), 'ting', 1); cue(f(33), 'ting', 0.8);
  say(f(-3), 'j_ooh', { nod: 0.5 }); J.look(f(0), 'kagum.1', 2).pose(f(0), { hsq: 0.02, bend: 3 }, 4).look(f(12), 'kagum.2', 2);
  // Ayam di petinya mengintip sebentar.
  H.pose(f(20), { lid: 0.6, N: [0, 0, 0], hr: 10 }, 4).pose(f(36), { lid: 1, N: [0, -0.05, -0.02], hr: 0 }, 6);
  say(f(MUMBLE), 'w_aman1', { nod: 1.4 }); W.kick(f(MUMBLE + 12), 'hr', 6, 1, 12).kick(f(MUMBLE + 34), 'hr', -5, 1, 12);
  // Tangan mereka di jeruji selama seluruh gambar ini.
  const cut = f(KEYLEN) - 0.01, start = -60, hold = { in: 0, out: 0 }, push = show.find('dua tahanan').f(PUSH - 2), back = show.find('dua tahanan').f(PUSH + 14), flash = show.find('kilau').f(13);
  B.pin('L', start, cut, () => nearBar(4, 1.16), hold).pin('R', start, cut, () => nearBar(3, 1.08), hold);
  J.pin('L', start, cut, () => nearBar(7, 1.2), hold).pin('R', start, push, () => nearBar(6, 1.28), { in: 0, out: 2 }).pin('R', back, flash, () => nearBar(6, 1.28), { in: 4, out: 3 });
});

/* ═════════ Ikut ayunan ═════════ */
// Dari belakang dua kepala: kuncinya berayun di tengah, dua kepala mengikutinya. Kiri, kanan, tiap kata satu ayunan. Lalu
// mereka saling menoleh, dan kuncinya masih menggantung di antara dua muka itu.
const SWING = 15, STOP = 6 + SWING * 4, [sameAt, lunchAt, dullAt, ohAt, planEnd] = queue(STOP + 14, ['j_sama', 3], ['b_siang', 9], ['j_kunciben', 5], ['b_ohiya', 6]), PLAN = planEnd + 15;
const between = (k: number, y: number, x = 1.5) => (t: number): V3 => [x, y, 0.04 + k * keyEnd(t).z];
show.shot('ikut ayunan', PLAN, { fstop: 8, cam: [{ f: 0, eye: [-1.14, 2.36, 0.05], at: between(0.7, 2.08), mm: 32, via: 'line' }, { f: STOP - 2, eye: [-1.06, 2.34, 0.05], at: between(0.7, 2.1), mm: 34, via: 'soft' }, { f: STOP + 12, eye: [-1.06, 2.3, 0.05], at: between(0.15, 2.14), mm: 35, via: 'line' }, { f: dullAt - 4, eye: [-1.02, 2.28, 0.05], at: between(0.15, 2.14), mm: 36 }, { f: dullAt + 12, at: between(0.6, 1.9, 2.0), mm: 60, via: 'line' }, { f: ohAt - 3, mm: 64 }, { f: ohAt + 8, eye: [-1.0, 2.28, 0.05], at: between(0.15, 2.14), mm: 36, via: 'line' }, { f: PLAN - 2, eye: [-0.95, 2.28, 0.08], mm: 36 }] }, (f) => {
  const start = { lean: 7, bend: 5, hy: 0, hp: -10, hr: 0, hip: 0.95, hsq: 0, sq: 0, ox: 0, oz: 0, side: 0, twist: 0, neck: 0 };
  J.pose(f(-0.5), { x: 0.93, z: 0.5, yaw: 90, ...start }, 1, 'cut').look(f(-0.5), 'kagum.1', 1, {}, 'cut').gaze(f(-0.5), null);
  B.pose(f(-0.5), { x: 0.93, z: -0.5, yaw: 90, ...start }, 1, 'cut').look(f(-0.5), 'polos.1', 1, {}, 'cut').gaze(f(-0.5), null);
  J.pin('L', f(-0.5), f(STOP + 7), () => front(0.267, 1.12), { in: 0 }).pin('R', f(-0.5), f(STOP + 7), () => front(0.79, 1.16), { in: 0 });
  B.pin('L', f(-0.5), f(STOP + 9), () => front(-0.79, 1.12), { in: 0 }).pin('R', f(-0.5), f(STOP + 9), () => front(-0.267, 1.0), { in: 0 });
  // Dua kepala mengikuti kunci seperti menonton tenis.
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? -1 : 1, t = f(5 + i * SWING), side = () => v(2.1, 1.62, -1.1 * s);
    swing.to(t - 1, 58 * s, SWING, 'soft'); cue(t + 5, i % 2 ? 'tok' : 'tik', 0.6);
    J.pose(t, { hy: 40 * s, hr: 15 * s, ox: 0.07 * s, hp: -9 }, 9, 'soft').gaze(t - 1, side, 0, 5); B.pose(t + 1.5, { hy: 40 * s, hr: 17 * s, ox: 0.08 * s, hp: -9 }, 9, 'soft').gaze(t + 0.5, side, 0, 5);
    say(t + 1, i % 2 ? 'b_kanan' : 'j_kiri', { gain: i > 1 ? 0.9 : 1 });
  }
  swing.to(f(5 + 4 * SWING), 0, 9, 'flop');
  J.look(f(20), 'kagum.2', 2).look(f(40), 'licik.4', 2); B.look(f(16), 'kagum.1', 2).look(f(36), 'ngiler.1', 2);
  // Berhenti. Berbalik, saling lihat.
  J.pose(f(STOP), { hy: 0, hr: 0, hp: 0, ox: 0 }, 4).look(f(STOP), 'polos.2', 2).gaze(f(STOP - 1), null).blink(f(STOP + 3), 3); B.pose(f(STOP + 2), { hy: 0, hr: 0, hp: 0, ox: 0 }, 4).look(f(STOP + 2), 'polos.1', 2).gaze(f(STOP + 1), null).blink(f(STOP + 6), 3);
  J.pose(f(STOP + 8), { yaw: 196, hy: 8, hr: 6, hsq: 0.04, lean: 2, L: [0.15, -0.5, 0.45], R: [0.2, -0.75, 0.25] }, 5).gaze(f(STOP + 8), head(B), 0, 2).look(f(STOP + 11), 'licik.3', 2); B.pose(f(STOP + 10), { yaw: -20, hy: -6, hp: 4, hsq: 0.04, lean: 2, L: [0.2, -0.75, 0.25], R: [0.15, -0.5, 0.45] }, 5).gaze(f(STOP + 10), head(J), 0, 2);
  say(f(sameAt), 'j_sama'); for (const n of [4, 12, 19]) { J.face.ch.browYL.kick(f(sameAt + n), 0.6, 4, 3); J.face.ch.browYR.kick(f(sameAt + n), 0.6, 4, 3); } J.kick(f(sameAt + 8), 'hy', 10, 2, 6); B.look(f(sameAt + 8), 'sadar.1', 2).look(f(sameAt + 16), 'senang.2', 2).pose(f(sameAt + 14), { hp: -8 }, 3).pose(f(sameAt + 18), { hp: 6 }, 3);
  // Makan siang!
  say(f(lunchAt), 'b_siang'); B.look(f(lunchAt), 'senang.3', 1.5).pose(f(lunchAt), { A: [0.12, 0.2, 0.46], hip: 0.99, hsq: 0.08 }, 2.5, 'pop').hop(f(lunchAt + 5), 6, 0.12).look(f(lunchAt + 14), 'ngiler.2', 2, { lick: 1.2 });
  J.look(f(lunchAt + 9), 'polos.1', 2).look(f(lunchAt + 15), 'bosan.1', 3).pose(f(lunchAt + 14), { hsq: -0.05, hr: -8, hp: -4 }, 5);
  // Jack menunjuk ke antara mereka berdua. Kamera ikut telunjuknya.
  say(f(dullAt), 'j_kunciben', { nod: 0.5 }); J.pose(f(dullAt - 3), { L: [0.5, 0.05, 0.62], twist: 24, hr: 4 }, 4).gaze(f(dullAt + 2), keyPoint, 0.35, 3).gaze(f(on(dullAt, 'j_kunciben', 1) + 4), head(B), 0, 3); swing.kick(f(on(dullAt, 'j_kunciben', 0)), 22, 1.5, 22); show.mark('kunci di antara', f(dullAt + 13)); cue(f(dullAt + 13), 'ting', 0.7);
  B.look(f(on(dullAt, 'j_kunciben', 1) - 2), 'sadar.3', 2).gaze(f(dullAt + 3), keyPoint, 0.5, 3).pose(f(on(dullAt, 'j_kunciben', 1)), { hsq: 0, hip: 0.95, A: [0.1, -0.2, 0.5] }, 4);
  say(f(ohAt), 'b_ohiya'); B.gaze(f(ohAt + 2), head(J), 0, 3).look(f(ohAt), 'malu.1', 2).pose(f(ohAt + 2), { hr: 12, hp: 2, R: [-0.02, 0.62, 0.2], L: [0.2, -0.7, 0.2] }, 4).kick(f(ohAt + 8), 'ry', 0.05, 5, 6).look(f(planEnd), 'senang.5', 2.5);
  J.pose(f(ohAt), { L: [0.15, -0.5, 0.45], twist: 0 }, 5).gaze(f(ohAt + 8), [0.9, 4.4, 0.4], 0.1, 3).look(f(ohAt + 9), 'kesal.2', 2);
  J.gaze(f(planEnd), keyPoint, 0.2, 3).look(f(planEnd + 1), 'licik.4', 2).pose(f(planEnd), { yaw: 120, hy: 0, twist: 0, hr: 0, hsq: 0.02 }, 5).pose(f(planEnd + 3), { L: [0.02, -0.42, 0.62], R: [-0.3, -0.42, 0.62] }, 4).kick(f(planEnd + 7), 'lx', 0.12, 6, 7).kick(f(planEnd + 7), 'rx', -0.12, 6, 7); B.gaze(f(planEnd + 3), keyPoint, 0.3, 3).pose(f(planEnd + 3), { yaw: 60, hy: 0, twist: 0, hr: 0, R: [0.1, -0.35, 0.55], L: [0.1, -0.35, 0.55] }, 6);
});
export const nest: V3 = NEST;
