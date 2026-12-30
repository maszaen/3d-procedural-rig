/**
 * Lolos · 4. Mati. Satu gambar jauh yang tidak bergerak, dari tempat istrinya ditahan. Yang dilihat penonton sama dengan yang dilihat dia:
 * dua tendangan, lalu tidak ada apa-apa lagi. Baru sesudah itu kapten memungut topinya.
 */
import { pickUp, standUp } from 'rigmo/sim/acting/actions';
import { doing } from 'rigmo/sim/acting/doing';
import { breathe } from 'rigmo/sim/acting/idle';
import { head } from 'rigmo/sim/acting/moves';
import { bent, HAT, hat, TIP } from './c_kacau';
import { captain, cue, jack, rank, recruit, say, sergeant, show, stage, v, west1, west2, wife } from './panggung';

/* ───────── Kepalannya, lalu talinya ───────── */
const JERAT = 50;
show.shot('jerat', JERAT, { fstop: 3.4, shake: 0.04, cam: [{ f: 0, eye: [-0.78, 1.92, 0.42], at: (t) => jack.headAt(Math.min(t, TIP + 14), -0.1), mm: 40, via: 'line' }, { f: JERAT, eye: [-0.76, 1.84, 0.52], mm: 42 }], jolts: [[5, 0.6]] }, (f) => {
  cue(TIP + 7, 'tali tegang', 1); say(f(9), 'j_cekik', { nod: 0 }); jack.look(f(-2), 'takut.2', 2, { sweat: 0.8 }).look(f(5), 'syok.2', 2).look(f(12), 'sakit.2', 4, { sweat: 1, tear: 0.6 }).look(f(34), 'sakit.5', 6, { sweat: 0.8 });
});

/* ───────── Satu gambar jauh ───────── */
const MATI = 236, SHE = 152;
show.shot('mati', MATI, { setups: [
  { f: 0, name: 'jauh', fstop: 6, shake: 0, cam: [{ f: 0, eye: [-29.5, -0.9, 1.5], at: [0, 1.85, 1.9], mm: 124 }, { f: SHE }] },
  { f: SHE, name: 'istri', fstop: 3, cam: [{ f: SHE, eye: [-21.92, 1.52, -0.22], at: (t) => wife.headAt(t, -0.07), mm: 52, via: 'line' }, { f: MATI, eye: [-22.0, 1.46, -0.24], mm: 56 }] },
] }, (f) => {
  say(f(5), 'i_jangan', { nod: 0.3 }); cue(f(16), 'kaki menendang', 0.5); cue(f(38), 'kaki menendang', 0.5);
  for (const [n, g] of [[70, 0.7], [112, 0.55], [158, 0.6], [204, 0.5]]) cue(f(n), 'balok berderit', g);
  // Dia tidak melawan lagi. Badannya turun, dan kedua orang yang menahannya ikut diam.
  wife.pose(f(4), { lean: 9, bend: 14, hp: 8 }, 8, 'soft').pose(f(84), { bend: 10, hp: 2, lean: 0 }, 24, 'soft').look(f(80), 'takut.4', 10, { tear: 1 }).look(f(SHE + 14), 'sedih.2', 10, { tear: 1 }).look(f(SHE + 40), 'sakit.4', 12, { tear: 1 }).pose(f(SHE + 36), { bend: 27, hp: -20 }, 30, 'soft').gaze(f(SHE + 40), null, 0, 22);
  for (const [h, n, bend] of [[west1, 60, 26], [west2, 74, 46]] as const) h.gaze(f(n), head(jack), 0.8, 12).look(f(n + 4), 'takut.3', 12).pose(f(n), { bend, hp: 0 }, 24, 'soft').pose(f(SHE + 34), { bend: bend + 11 }, 30, 'soft');
  for (const h of rank) h.gaze(f(8), head(jack), 0.7, 8).look(f(10), 'takut.3', 8);
  recruit.gaze(f(4), head(jack), 0.7, 6).look(f(6), 'takut.2', 6).gaze(f(74), [2.6, 0, 0.6], 0.9, 14).look(f(80), 'sedih.1', 14).pose(f(76), { hp: -14, bend: 6 }, 20, 'soft');
  sergeant.gaze(f(4), head(jack), 0.7, 6).look(f(8), 'takut.3', 8); doing(stage, sergeant, f(100)).face(150, { swivel: 90 }); sergeant.gaze(f(104), [1.2, 1.2, -4], 0.6, 16);
  bent.at.let(f(96)); standUp(captain, f(98), { slow: 1.15, back: true, brace: false }); captain.gaze(f(10), head(jack), 0.7, 10).look(f(14), 'marah.1', 10).pose(f(98), { L: [0.2, -0.93, 0.1] }, 30, 'soft').pose(f(98), { R: [0.2, -0.93, 0.1] }, 30, 'soft').hand(f(112), 'A', 'santai', 12).look(f(140), 'kesal.1', 16);
});

/* ───────── Topinya ───────── */
/** Frame prajurit muda itu disuruh. */
export const order = { at: 0 };
const TOPI = 214;
// Dari balik bahu prajurit muda: orang yang memberi perintah, dan di belakangnya orang yang tergantung itu, dalam satu gambar.
show.shot('topi', TOPI, { fstop: 5.6, cam: [{ f: 0, eye: [4.0, 1.46, -2.55], at: [1.56, 0.78, -0.18], mm: 28, via: 'line', focus: (t) => captain.headAt(t) }, { f: 60, eye: [4.0, 1.46, -2.5], at: [1.46, 0.9, -0.16], mm: 29, via: 'line' }, { f: 104, eye: [3.94, 1.4, -2.34], at: [0.98, 1.4, 0.0], mm: 35, via: 'soft' }, { f: TOPI, eye: [3.8, 1.4, -2.2], at: [0.94, 1.43, 0.06], mm: 38, via: 'line' }] }, (f) => {
  const j = doing(stage, captain, f(-26), { steps: 'langkah' }); captain.gaze(f(-24), () => HAT, 0.9, 10);
  j.go([[1.38, -1.18]], { speed: 1.2, turn: 118, eyes: () => HAT });
  const get = pickUp(captain, Math.max(j.t, f(8)), HAT, { hand: 'R', slow: 1.1 }), up = get.to;
  hat.grab = get.grab;
  // Debunya ditepuk dua kali. Baru dia melihat orang yang tergantung itu, sebentar saja.
  captain.pose(up - 12, { R: [0.12, 0.1, 0.62], re: -6, L: [0.02, 0.16, 0.6] }, 14, 'soft').hand(up - 8, 'L', 'rata', 8, { flex: 10 }).gaze(up - 14, (t) => captain.headAt(t).add(v(0.2, -0.45, -0.3)), 0.6, 9).look(up - 10, 'kesal.1', 10);
  for (const n of [up + 6, up + 15]) { captain.pose(n - 3, { L: [0.12, 0.36, 0.56] }, 4, 'soft').pose(n, { L: [0.01, 0.12, 0.6] }, 2.5, 'snap'); cue(n + 1, 'topi ditepuk', 0.8); }
  const on = up + 34;
  captain.pose(up + 22, { R: [0.42, 0.72, 0.34], re: 24, L: [0.2, -0.9, 0.14] }, 12, 'soft').hand(up + 24, 'L', 'santai', 12); hat.on = on;
  // Badannya sudah menghadap orang yang akan disuruhnya. Menoleh sekali ke orang yang tergantung itu: "Sudah."
  doing(stage, captain, up + 14).face(72, { swivel: 90 });
  captain.gaze(on - 8, head(jack), 0.75, 9).look(on - 6, 'kesal.3', 9).pose(on - 10, { twist: -20 }, 13, 'soft');
  say(on + 6, 'k_potong', { nod: 0.3 }); captain.pose(on + 4, { R: [0.2, -0.93, 0.1], re: 0, hp: 3 }, 14, 'soft').hand(on + 6, 'R', 'santai', 10);
  // "Potong talinya." Ke muka prajurit itu. Lalu dagunya menunjuk ke bawah jembatan: "Biar sungai yang mengubur dia."
  captain.gaze(on + 25, head(recruit), 0.8, 9).look(on + 27, 'kesal.1', 8).pose(on + 24, { twist: 0 }, 12, 'soft');
  captain.look(on + 66, 'licik.1', 9).pose(on + 70, { hy: -16, hp: -7 }, 7, 'soft').pose(on + 88, { hy: 0, hp: 0 }, 12, 'soft');
  sergeant.gaze(on + 10, head(captain), 0.7, 9).look(on + 12, 'tenang', 9); recruit.gaze(on + 8, head(captain), 0.7, 9).look(on + 30, 'takut.2', 8).pose(on + 10, { hp: 0 }, 10, 'soft').kick(on + 40, 'bend', -4, 3, 8);
  breathe(captain, f(20), f(TOPI), { rate: 18, deep: 0.5 });
  order.at = on + 32;
});
