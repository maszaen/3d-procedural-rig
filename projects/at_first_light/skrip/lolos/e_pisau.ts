/**
 * Lolos · 5. Pisau. Yang disuruh memotong adalah prajurit yang sejak tadi tidak bisa melihat Jack lama-lama. Dia tidak bicara dan sengaja
 * tidak melihat ke badan itu, jadi tidak ada yang tahu. Baru di helai terakhir kameranya menyusuri talinya sampai ke leher Jack: matanya
 * terbuka. Napas yang ditahannya habis, badannya meronta, dan satu helai tidak kuat menahan itu. Pisaunya sudah tidak di talinya.
 */
import { beltKnife } from 'rigmo/assets/handProps';
import { ropeCut } from 'rigmo/assets/ropeCut';
import { doing } from 'rigmo/sim/acting/doing';
import { inFist, sawRope } from 'rigmo/sim/acting/escape';
import { breathe } from 'rigmo/sim/acting/idle';
import { head } from 'rigmo/sim/acting/moves';
import { path } from 'rigmo/sim/acting/rail';
import { travel } from 'rigmo/sim/acting/travel';
import { ROPE } from '../jembatan/redrock';
import { captain, cue, inSet, jack, prop, ramp, recruit, say, sergeant, show, stage, v, wife, world } from './panggung';

/** Tempatnya berdiri di balik pagar, di samping tiang itu. */
const POST = v(-1.4, 0, -0.47);
/** Pisaunya mulai terlihat di frame ini. */
const draw = { at: 0 };
/** Mata prajurit itu waktu berdiri di sana. */
const his = (t: number) => recruit.headAt(t, 0.02);
/** Badan yang tergantung itu, dan tempat ia membuang mukanya. */
const body = (t: number) => inSet(jack.part('chest', t)), CUT = () => ROPE.cut;

/* ───────── Dia berjalan ke tiangnya ───────── */
const JALAN = 156;
show.shot('disuruh', JALAN, { fstop: 5, cam: [{ f: 0, eye: [-3.05, 1.42, -2.35], at: [1.6, 1.28, -1.15], mm: 36, via: 'line' }, { f: 70, eye: [-3.0, 1.42, -2.2], at: [0.6, 1.3, -1.0], mm: 36, via: 'soft' }, { f: JALAN, eye: [-2.85, 1.45, -1.75], at: [-1.1, 1.34, -0.3], mm: 40 }] }, (f) => {
  // Kapten tidak mengulang perintahnya. Dia cuma melihat ke prajurit itu, lalu berpaling.
  captain.gaze(f(-0.5), head(recruit), 0.8, 0.1).look(f(-0.5), 'kesal.1', 1, {}, 'cut');
  const off = doing(stage, captain, f(16), { steps: 'langkah' }); off.go([[2.05, -2.35], [3.1, -2.95]], { speed: 1.0, turn: 70 }); captain.gaze(f(26), null, 0, 16);
  recruit.look(f(-0.5), 'takut.2', 1, { sweat: 0.6 }, 'cut').gaze(f(-0.5), head(captain), 0.7, 0.1); breathe(recruit, f(0), f(900), { rate: 28, deep: 0.8 });
  const go = travel(recruit, f(8), [[2.1, -1.25], [0.6, -1.2], [-0.7, -0.88], [POST.x, POST.z]], { speed: 1.32, turn: 4 }); stage.footsteps(recruit, 'langkah', go.from, go.to, 0.8);
  // Sekali matanya sampai ke badan itu. Langsung dibuangnya, dan sesudah ini tidak kembali lagi.
  recruit.gaze(f(26), (t) => inSet(jack.part('pelvis', t)), 0.6, 10).look(f(29), 'takut.3', 6, { sweat: 0.6 }).gaze(f(43), [-0.6, 0.2, -2.6], 0.6, 8).look(f(46), 'sedih.1', 10, { sweat: 0.6 }).gaze(f(88), [-1.3, 1.25, 0.2], 0.7, 14).look(f(94), 'takut.3', 12, { sweat: 0.6 });
  // Baru di depan tiangnya pisaunya dicabut dari pinggang.
  recruit.pin('R', f(128), f(138), (t) => recruit.part('pelvis', t, [-0.18, 0.03, 0.07]), { space: 'world', in: 13, out: 14 }).hand(f(129), 'R', 'genggam', 9); draw.at = f(136); cue(f(137), 'pisau dicabut', 0.8);
  sergeant.gaze(f(20), head(recruit), 0.7, 10).look(f(24), 'tenang', 10).gaze(f(54), null, 0, 14);
  // Di ujung barat istrinya masih berlutut di papan itu.
  wife.pose(f(-0.5), { y: 0.075 }, 1, 'cut');
});

/* ───────── Pisaunya menempel, dan tidak bergerak. Badan itu ada di belakangnya, kabur ───────── */
const TEMPEL = 98, LIHAT = 60;
show.shot('pisaunya menempel', TEMPEL, { fstop: 2.8, cam: [{ f: 0, eye: [-2.84, 1.56, -1.63], at: [-0.47, 1.39, 1.5], mm: 42, via: 'line', focus: his }, { f: LIHAT, eye: [-2.82, 1.56, -1.6], mm: 43, via: 'soft', focus: his }, { f: LIHAT + 16, eye: [-2.81, 1.56, -1.59], mm: 43, via: 'line', focus: body }, { f: TEMPEL, eye: [-2.8, 1.56, -1.58], mm: 44, focus: body }] }, (f) => {
  recruit.look(f(-0.5), 'takut.2', 1, { sweat: 0.7 }, 'cut').gaze(f(4), CUT, 0.6, 10).look(f(26), 'sakit.4', 8, { sweat: 0.8 }).look(f(46), 'takut.3', 8, { sweat: 0.8 });
  // Napas ditarik dulu, bahunya naik. Tangannya sudah di sana, tapi belum bisa.
  recruit.kick(f(22), 'bend', -5, 8, 16).gaze(f(56), [0.9, 1.3, -1.6], 0.5, 9).gaze(f(82), CUT, 0.6, 8); recruit.hands[1].ch.flex.buzz(f(8), f(TEMPEL), 3, 12, 5); recruit.hands[1].ch.dev.buzz(f(8), f(TEMPEL), 2.2, 10, 7);
  cue(f(70), 'balok berderit', 0.5);
});

/* ───────── "Apa lagi?!" ───────── */
const APA = 46;
show.shot('apa lagi', APA, { fstop: 3.4, cam: [{ f: 0, eye: [1.72, 1.55, -1.52], at: (t) => captain.headAt(t, -0.03), mm: 54, via: 'line' }, { f: APA, mm: 57 }] }, (f) => {
  captain.gaze(f(2), head(recruit), 0.85, 6).look(f(4), 'marah.1', 5).pose(f(2), { twist: -26 }, 9, 'soft'); say(f(8), 'k_apalagi', { nod: 0.7 }); captain.kick(f(9), 'bend', 6, 4, 7).look(f(38), 'kesal.3', 8);
  recruit.kick(f(9), 'bend', -6, 4, 8);
});

/* ───────── Dia memotong. Yang dilihatnya cuma talinya ───────── */
const POTONG = 178, DEKAT = 54, JAUH = 106, S1 = 82, S2 = 146;
show.shot('memotong', POTONG, { setups: [
  { f: 0, name: 'prajurit', fstop: 3.2, cam: [{ f: 0, eye: [-0.44, 1.27, 0.9], at: (t) => his(t).lerp(ROPE.cut, 0.22), mm: 44, via: 'line' }, { f: DEKAT, eye: [-0.47, 1.27, 0.84], mm: 46 }] },
  { f: DEKAT, name: 'urat', fstop: 3.4, cam: [{ f: DEKAT, eye: [-0.76, 1.37, 0.43], at: ROPE.cut.toArray() as [number, number, number], mm: 82, via: 'line' }, { f: JAUH, eye: [-0.78, 1.35, 0.39], mm: 90 }] },
  // Dari balik badan itu: tidak ada yang bergerak di sana selain talinya.
  { f: JAUH, name: 'dari balik badan itu', fstop: 5, cam: [{ f: JAUH, eye: [-1.8, 1.58, 5.2], at: [-0.52, 1.46, 0], mm: 43, via: 'line', focus: his }, { f: POTONG, eye: [-1.74, 1.58, 5.05], mm: 45, focus: his }] },
] }, (f) => {
  captain.pose(f(4), { twist: 0 }, 12, 'soft').gaze(f(4), null, 0, 10);
  recruit.gaze(f(0), CUT, 0.6, 5).look(f(-0.5), 'takut.2', 1, { sweat: 0.9 }, 'cut').look(f(30), 'kesal.2', 9, { sweat: 0.9 }).look(f(DEKAT + 8), 'takut.2', 8, { sweat: 0.9 });
  for (let n = 12; n < S1; n += 10) cue(f(n), 'gergaji tali', 0.75); for (let n = S1 + 12; n < S2; n += 9) cue(f(n), 'gergaji tali', 0.8);
  cue(f(S1), 'urat putus', 0.9); cue(f(S2), 'urat putus', 1); cue(f(S2 + 3), 'balok berderit', 0.8);
  recruit.kick(f(S1), 'hp', 5, 4, 6).look(f(S1), 'sadar.1', 3).look(f(S1 + 8), 'takut.2', 6, { sweat: 1 });
  // Putus yang kedua mengagetkannya: talinya turun sedikit di genggamannya. Dia berhenti, menunggu, lalu menempelkan pisaunya lagi.
  recruit.kick(f(S2), 'bend', -7, 3, 9).look(f(S2), 'syok.1', 2).look(f(S2 + 8), 'takut.3', 6, { sweat: 1 }).kick(f(S2 + 18), 'bend', -4, 7, 12);
});
const PG = show.find('memotong').f;

/* ───────── Satu helai: dari pisaunya, sepanjang talinya, sampai ke leher ───────── */
const HELAI = 146, LOOK = 92;
const up = (n: number) => ROPE.path[n];
show.shot('satu helai', HELAI, { fstop: 4.5, cam: [{ f: 0, eye: [-0.46, 1.46, 0.56], at: (t) => v(...along(t)).add(v(0, 0.17 * (1 - ramp(N(18), N(34), t)), 0)), mm: 33, via: 'line', focus: (t) => along(t) }, { f: 24, eye: [-0.47, 1.47, 0.54], mm: 34, via: 'line' }, { f: 54, mm: 38, via: 'soft' }, { f: LOOK, eye: [-0.6, 1.66, 0.2], mm: 68, via: 'line' }, { f: HELAI, eye: [-0.58, 1.67, 0.24], mm: 78 }] }, (f) => {
  for (let n = 30; n < HELAI; n += 12) cue(f(n), 'gergaji tali', 0.55); cue(f(20), 'tali berderit', 0.6);
  recruit.look(f(-0.5), 'takut.3', 1, { sweat: 1 }, 'cut');
});
const N = show.find('satu helai').f, neck = (t: number) => inSet(jack.part('chest', t, [-0.03, 0.09, 0.05]));
const along = path([[N(0), () => ROPE.cut], [N(18), () => ROPE.cut], [N(38), () => up(3)], [N(54), () => up(5)], [N(74), () => up(12)], [N(LOOK), neck], [N(HELAI), neck]]);
/** Kepalannya gemetar, matanya terbuka, lalu napasnya habis dan badannya meronta. */
export const WAKE = N(LOOK + 8), WRITHE = N(LOOK + 26);
jack.gaze(WAKE + 6, his, 0, 6).look(WAKE, 'takut.4', 4, { tear: 0.5, sweat: 0.6 }).look(WRITHE - 3, 'syok.2', 2).look(WRITHE + 5, 'sakit.2', 4, { tear: 0.6, sweat: 1, mouthOpen: 0.9 }).look(WRITHE + 40, 'sakit.5', 6, { tear: 0.6, sweat: 1 });
cue(N(LOOK - 6), 'jantung', 0.7); cue(WAKE + 4, 'jantung', 0.8); say(WRITHE - 8, 'j_hirup', { nod: 0 });

/* ───────── Talinya hidup di tangannya ───────── */
const RONTA = 126, SERSAN = 40, HELAI2 = 88, PUTUS = 112;
show.shot('meronta', RONTA, { setups: [
  { f: 0, name: 'prajurit muda', fstop: 3, shake: 0.03, cam: [{ f: 0, eye: [-0.1, 1.68, 1.55], at: (t) => his(t).add(v(0.08, -0.12, 0.04)), mm: 50, via: 'line' }, { f: SERSAN, eye: [-0.16, 1.7, 1.42], mm: 52 }] },
  { f: SERSAN, name: 'sersan', fstop: 3.4, shake: 0.04, cam: [{ f: SERSAN, eye: [2.05, 1.52, -0.62], at: (t) => sergeant.headAt(t, -0.1), mm: 44, via: 'line' }, { f: HELAI2, mm: 48 }] },
  { f: HELAI2, name: 'helai terakhir', fstop: 3.4, shake: 0.05, cam: [{ f: HELAI2, eye: [-0.78, 1.36, 0.39], at: ROPE.cut.toArray() as [number, number, number], mm: 86, via: 'line' }, { f: RONTA, eye: [-0.8, 1.34, 0.35], mm: 94 }] },
] }, (f) => {
  // Talinya menyentak genggamannya. Dia mengikuti tali itu dengan matanya, untuk pertama kali. Pisaunya langsung diangkat.
  recruit.look(f(-0.5), 'bingung.3', 1, { sweat: 1 }, 'cut').gaze(f(3), [-0.1, 4.2, -0.4], 0.5, 6).gaze(f(11), head(jack), 0.8, 7).look(f(14), 'sadar.1', 3).look(f(18), 'syok.2', 2).look(f(26), 'takut.2', 4, { sweat: 1, tear: 0.4 });
  recruit.pose(f(19), { L: [0.42, -0.1, 0.55], R: [0.5, -0.05, 0.42], re: 10 }, 6, 'snap').pose(f(22), { bend: -9, lean: -2 }, 6, 'snap').hand(f(18), 'L', 'buka', 4);
  // Sersan yang lebih dulu bersuara.
  sergeant.gaze(f(16), head(jack), 0.85, 6).look(f(20), 'bingung.3', 5).look(f(SERSAN - 2), 'syok.1', 2).look(f(SERSAN + 6), 'takut.2', 4, { sweat: 0.6 });
  doing(stage, sergeant, f(8)).face(-8, { swivel: 260 }); sergeant.pose(f(SERSAN - 2), { R: [0.3, 0.12, 0.86], bend: 4 }, 7, 'snap').hand(f(SERSAN - 2), 'R', 'tunjuk', 5); say(f(SERSAN + 3), 's_hidup', { nod: 0.7 });
  captain.gaze(f(SERSAN + 10), head(sergeant), 0.8, 7).look(f(SERSAN + 14), 'bingung.3', 6);
  for (const n of [2, 20, 47, 70, 96]) cue(f(n), 'tali berderit', 0.9); for (const n of [8, 31, 58, 82]) cue(f(n), 'kaki menendang', 0.7); cue(f(PUTUS), 'tali putus', 1);
});
/** Kedua tangannya lepas dari talinya, dan untai terakhir putus. */
export const SHOCK = show.find('meronta').f(18), SNAP = show.find('meronta').f(PUTUS);

/* Pisaunya, dan talinya yang terkoyak. */
{
  const at = show.find('pisaunya menempel').f(8), gone = [PG(S1), PG(S2), SNAP] as const;
  const cut = sawRope(recruit, { at: ROPE.cut, along: ROPE.along, from: at, to: SHOCK, strokes: [[PG(8), PG(S1 + 1)], [PG(S1 + 9), PG(S2 + 1)], [N(28), SHOCK - 8]], deep: (t) => (t < PG(6) ? 0 : t > SNAP ? 1 : gone.slice(0, 2).reduce((n, g, i) => n + (t >= g ? 1 : 0.8 * ramp(i ? gone[i - 1] : PG(6), g, t) * (i && t < gone[i - 1] ? 0 : 1)) / 3, 0) + 0.1 * ramp(N(28), SHOCK, t)) }, world);
  prop(beltKnife, (t) => { if (t < draw.at) return null; const k = ramp(at - 6, at + 8, t) * (1 - ramp(SHOCK, SHOCK + 7, t)), a = inFist(recruit, t); if (k <= 0) return a; const b = cut.place(t); return { p: a.p.lerp(b.p, k), q: a.q!.slerp(b.q!, k), s: b.s }; });
  // Sisa helainya terurai pilinannya, dan tiap tendangan menariknya lebih tipis.
  const pull = (t: number) => (t < WRITHE ? 0.12 * ramp(PG(S2), PG(S2) + 6, t) : Math.min(1, 0.25 + 0.6 * ramp(WRITHE, SNAP, t) + 0.16 * Math.abs(Math.sin((t - WRITHE) * 0.33))));
  stage.add((set) => { const c = ropeCut(ROPE.r); set.add(c.group); return (t) => { c.shape({ at: world(ROPE.cut), along: ROPE.along, gone: gone.map((g) => t - g) as [number, number, number], half: t >= SNAP, strain: pull(t), spin: t < PG(S2) ? 0 : 0.9 * ramp(PG(S2), PG(S2) + 10, t) + 5.5 * ramp(WRITHE, SNAP, t) }); }; });
}
