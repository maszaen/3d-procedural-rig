/**
 * Lolos · 5. Pisau. Yang disuruh memotong adalah prajurit yang sejak tadi tidak bisa melihat Jack lama-lama. Matanya mengikuti tali itu dari
 * pisaunya sampai ke leher orangnya, dan di sana ada kepalan yang gemetar. Tiap untai yang putus membuat sersan makin dekat.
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
import { captain, cue, inSet, jack, prop, ramp, recruit, say, sergeant, show, stage, v, world } from './panggung';

/** Tempatnya berdiri di balik pagar, di samping tiang itu. */
const POST = v(-1.4, 0, -0.37);
/** Pisaunya mulai terlihat di frame ini. */
const draw = { at: 0 };
/** Mata prajurit itu waktu berdiri di sana. */
const his = (t: number) => recruit.headAt(t, 0.02);

/* ───────── Dia berjalan ke tiangnya ───────── */
const JALAN = 158;
show.shot('disuruh', JALAN, { fstop: 5, cam: [{ f: 0, eye: [-3.05, 1.42, -2.35], at: [1.6, 1.28, -1.15], mm: 36, via: 'line' }, { f: 70, eye: [-3.0, 1.42, -2.2], at: [0.6, 1.3, -1.0], mm: 36, via: 'soft' }, { f: JALAN, eye: [-2.85, 1.45, -1.75], at: [-1.1, 1.34, -0.3], mm: 40 }] }, (f) => {
  // Kapten tidak mengulang perintahnya. Dia cuma melihat ke prajurit itu, lalu berpaling.
  captain.gaze(f(-0.5), head(recruit), 0.8, 0.1).look(f(-0.5), 'kesal.1', 1, {}, 'cut');
  const off = doing(stage, captain, f(44), { steps: 'langkah' }); off.go([[2.05, -2.35], [3.1, -2.95]], { speed: 1.0, turn: 70 }); captain.gaze(f(60), null, 0, 16);
  recruit.look(f(-0.5), 'takut.2', 1, { sweat: 0.6 }, 'cut').gaze(f(-0.5), head(captain), 0.7, 0.1); breathe(recruit, f(0), f(900), { rate: 28, deep: 0.8 });
  const go = travel(recruit, f(10), [[1.9, -2.7], [0.2, -3.05], [-1.15, -1.75], [POST.x, POST.z]], { speed: 1.32, turn: 4 }); stage.footsteps(recruit, 'langkah', go.from, go.to, 0.8);
  recruit.gaze(f(26), (t) => inSet(jack.part('pelvis', t)), 0.6, 14).look(f(30), 'sedih.1', 12).gaze(f(84), [-1.3, 1.3, 0.2], 0.7, 14).look(f(90), 'takut.3', 12);
  // Pisaunya dicabut dari pinggang selagi berjalan.
  recruit.pin('R', f(56), f(76), (t) => recruit.part('pelvis', t, [-0.15, 0.03, 0.09]), { space: 'world', in: 12, out: 12 }).hand(f(58), 'R', 'genggam', 10); draw.at = f(70); cue(f(70), 'pisau dicabut', 0.8);
  sergeant.gaze(f(20), head(recruit), 0.7, 10).look(f(24), 'tenang', 10);
});

/* ───────── Dari pisau, sepanjang talinya, sampai ke leher ───────── */
const TALI = 150, LOOK = 104;
const up = (n: number) => ROPE.path[n];
show.shot('sepanjang tali', TALI, { fstop: 4.5, cam: [{ f: 0, eye: [-1.12, 1.74, -0.42], at: (t) => along(t), mm: 34, via: 'line', focus: (t) => along(t) }, { f: 26, mm: 34, via: 'line' }, { f: 60, mm: 40, via: 'soft' }, { f: 104, eye: [-0.76, 1.72, -0.3], mm: 84, via: 'line' }, { f: TALI, eye: [-0.74, 1.72, -0.27], mm: 94 }] }, () => {});
const N = show.find('sepanjang tali').f, neck = (t: number) => inSet(jack.part('chest', t, [-0.03, 0.09, 0.05]));
const along = path([[N(0), () => ROPE.cut], [N(20), () => ROPE.cut], [N(44), () => up(3)], [N(62), () => up(5)], [N(84), () => up(12)], [N(LOOK), neck], [N(TALI), neck]]);

/* Di ujung tali itu matanya terbuka. */
jack.gaze(N(LOOK + 18), his, 0, 6).look(N(LOOK + 14), 'takut.4', 7, { tear: 0.5, sweat: 0.6 }); cue(N(LOOK + 6), 'jantung', 0.7);

/* ───────── "Kau masih hidup" ───────── */
const HIDUP = 94;
show.shot('masih hidup', HIDUP, { fstop: 3, cam: [{ f: 0, eye: [-0.1, 1.68, 1.55], at: (t) => his(t).add(v(0.05, -0.06, 0)), mm: 58, via: 'line' }, { f: HIDUP, eye: [-0.2, 1.7, 1.38], mm: 60 }] }, (f) => {
  recruit.look(f(-0.5), 'sadar.1', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.6, 0.1).look(f(6), 'syok.2', 2).look(f(14), 'takut.2', 3, { sweat: 0.9 }).pose(f(4), { bend: 6, lean: -1 }, 11, 'soft');
  say(f(14), 'm_hidup', { nod: 0.2 }); recruit.look(f(60), 'takut.1', 10, { sweat: 0.9 }).gaze(f(72), head(captain), 0.7, 8);
});

/* ───────── "Apa lagi?!" ───────── */
const APA = 46;
show.shot('apa lagi', APA, { fstop: 3.4, cam: [{ f: 0, eye: [1.72, 1.55, -1.52], at: (t) => captain.headAt(t, -0.03), mm: 54, via: 'line' }, { f: APA, mm: 57 }] }, (f) => {
  captain.gaze(f(2), head(recruit), 0.85, 6).look(f(4), 'marah.1', 5).pose(f(2), { twist: -26 }, 9, 'soft'); say(f(8), 'k_apalagi', { nod: 0.7 }); captain.kick(f(9), 'bend', 6, 4, 7).look(f(38), 'kesal.3', 8);
  recruit.kick(f(9), 'bend', -6, 4, 8);
});

/* ───────── Botolnya ───────── */
const BOTOL = 50, tonic = (t: number) => inSet(jack.part('chest', t, [0, -0.15, 0.15]));
show.shot('botolnya', BOTOL, { fstop: 3, cam: [{ f: 0, eye: (t) => his(t).add(v(0.2, 0.02, 0.34)), at: tonic, mm: 186, via: 'line', focus: tonic }, { f: BOTOL, mm: 204 }] }, (f) => {
  recruit.gaze(f(0), tonic, 0.5, 6).look(f(6), 'sedih.2', 10);
});

/* ───────── Dia memotong ───────── */
const GERAK = 116, DEKAT = 50, S1 = 66, S2 = 100;
show.shot('jangan gerak', GERAK, { setups: [
  { f: 0, name: 'prajurit', fstop: 3.2, cam: [{ f: 0, eye: [-0.5, 1.7, 0.86], at: (t) => his(t).lerp(ROPE.cut, 0.3), mm: 44, via: 'line' }, { f: DEKAT, eye: [-0.52, 1.7, 0.8], mm: 45 }] },
  { f: DEKAT, name: 'urat', fstop: 3.4, cam: [{ f: DEKAT, eye: [-0.76, 1.37, 0.43], at: ROPE.cut.toArray() as [number, number, number], mm: 82, via: 'line' }, { f: GERAK, eye: [-0.78, 1.35, 0.39], mm: 90 }] },
] }, (f) => {
  recruit.gaze(f(2), () => ROPE.cut, 0.6, 7).look(f(4), 'takut.2', 8, { sweat: 0.9 }).pose(f(0), { twist: 0 }, 10, 'soft'); say(f(10), 'm_gerak', { nod: 0.15 });
  for (const n of [14, 24, 34, 44, 54, 62, 74, 84, 94, 106]) cue(f(n), 'gergaji tali', 0.7); cue(f(S1), 'urat putus', 0.9); cue(f(S2), 'urat putus', 1);
  recruit.kick(f(S1), 'hp', 6, 4, 6).look(f(S1), 'sadar.1', 3).look(f(S1 + 8), 'takut.2', 6, { sweat: 1 });
});
const GG = show.find('jangan gerak').f;

/* ───────── "Lama amat, sih!" ───────── */
const LAMA = 78;
show.shot('lama amat', LAMA, { fstop: 4, cam: [{ f: 0, eye: [-0.42, 1.6, 1.42], at: [-0.88, 1.48, -0.7], mm: 40, via: 'line' }, { f: LAMA, eye: [-0.46, 1.6, 1.28], at: [-0.82, 1.52, -0.7], mm: 43 }] }, (f) => {
  const come = travel(sergeant, f(-16), [[-0.34, -1.12]], { speed: 1.25, turn: -34, rolling: true }); stage.footsteps(sergeant, 'langkah', come.from, come.to, 0.9);
  say(f(8), 's_lama', { nod: 0.4 }); sergeant.look(f(6), 'bosan.4', 6).gaze(f(0), head(recruit), 0.7, 6).look(f(40), 'kesal.1', 8);
  // Prajurit itu menggeser badannya, menutupi. Terlambat.
  recruit.gaze(f(12), head(sergeant), 0.6, 5).look(f(12), 'takut.3', 5, { sweat: 1 }).gaze(f(30), () => ROPE.cut, 0.6, 7).pose(f(26), { ox: 0.06, side: -4 }, 12, 'soft').look(f(32), 'takut.2', 6, { sweat: 1 });
  sergeant.gaze(f(50), (t) => inSet(jack.part('R', t)), 0.85, 7).look(f(54), 'bingung.3', 6).look(f(66), 'sadar.1', 4);
  for (const n of [34, 42, 50, 58, 66, 74]) cue(f(n), 'gergaji tali', 0.8);
});
const LM = show.find('lama amat').f;

/* ───────── "Kapten! Dia masih" ───────── */
const MASIH = 52, URAT = 30, PUTUS = 44;
show.shot('dia masih', MASIH, { setups: [
  { f: 0, name: 'sersan', fstop: 3, shake: 0.03, cam: [{ f: 0, eye: [-1.0, 1.62, 0.62], at: (t) => sergeant.headAt(t, -0.04), mm: 62, via: 'line' }, { f: URAT, mm: 68 }] },
  { f: URAT, name: 'urat terakhir', fstop: 3.4, shake: 0.04, cam: [{ f: URAT, eye: [-0.78, 1.36, 0.39], at: ROPE.cut.toArray() as [number, number, number], mm: 88, via: 'line' }, { f: MASIH, eye: [-0.8, 1.34, 0.35], mm: 94 }] },
] }, (f) => {
  sergeant.look(f(0), 'syok.1', 2).look(f(6), 'takut.2', 4).pose(f(0), { bend: -4, R: [0.5, 0.2, 0.7] }, 6, 'snap').hand(f(0), 'R', 'tunjuk', 5); say(f(3), 's_hidup', { nod: 0.7 });
  captain.gaze(f(12), head(sergeant), 0.8, 6).look(f(14), 'bingung.3', 6);
  recruit.look(f(2), 'takut.4', 4, { sweat: 1, tear: 0.4 }); for (const n of [6, 13, 20, 27, 34, 40]) cue(f(n), 'gergaji tali', 1); cue(f(PUTUS), 'tali putus', 1);
});
/** Untai terakhir putus. */
export const SNAP = show.find('dia masih').f(PUTUS);

/* Pisaunya, dan talinya yang terkoyak. */
{
  const at = N(8), gone = [GG(S1), GG(S2), SNAP] as const, MM = show.find('dia masih').f;
  const cut = sawRope(recruit, { at: ROPE.cut, along: ROPE.along, from: at, to: SNAP + 8, strokes: [[GG(8), GG(S1 + 1)], [GG(S1 + 8), GG(S2 + 1)], [LM(30), LM(LAMA)], [MM(2), SNAP]], deep: (t) => (t > SNAP ? 1 : gone.reduce((n, g, i) => n + (t >= g ? 1 : 0.8 * ramp(i ? gone[i - 1] : at, g, t) * (i && t < gone[i - 1] ? 0 : 1)) / 3, 0)) }, world);
  prop(beltKnife, (t) => { if (t < draw.at) return null; const k = ramp(at - 6, at + 8, t) * (1 - ramp(SNAP + 6, SNAP + 14, t)), a = inFist(recruit, t); if (k <= 0) return a; const b = cut.place(t); return { p: a.p.lerp(b.p, k), q: a.q!.slerp(b.q!, k), s: b.s }; });
  stage.add((set) => { const c = ropeCut(ROPE.r); set.add(c.group); return (t) => { c.shape({ at: world(ROPE.cut), along: ROPE.along, gone: gone.map((g) => t - g) as [number, number, number], half: t >= SNAP }); }; });
}
