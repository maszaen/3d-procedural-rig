/** Jembatan · 2. Sersan memberi hormat, dan nyawa Jack hampir ikut terangkat bersama sepatunya. */
import { doing } from 'rigmo/sim/acting/doing';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { path } from 'rigmo/sim/acting/rail';
import { salute } from 'rigmo/studio/acting/drill';
import { bonds, captain, cue, jack, JACK_Z, lever, PLANK, recruit, sergeant, SERGEANT_Z, show, stage, v } from './panggung';

const LIFT = 46, STOMP = LIFT + 29, GO = STOMP + 62, LEN = GO + 106;
/** Kaki kanan sersan menapak di peti, di samping papan. */
const BESIDE = v(-0.29, 0.6, SERGEANT_Z - 0.07);
show.shot('hormat', LEN, {
  fstop: 9,
  cam: [{ f: 0, eye: (t) => eye(t), at: (t) => at(t), mm: 118, via: 'line' }, { f: 9, mm: 116, via: 'soft' }, { f: 31, mm: 39, via: 'line' }, { f: LIFT + 3, mm: 40, via: 'soft' }, { f: LIFT + 14, mm: 84, via: 'line' }, { f: STOMP + 1, mm: 88, via: 'soft' }, { f: STOMP + 11, mm: 142, via: 'line' }, { f: STOMP + 36, mm: 150, via: 'soft' }, { f: STOMP + 54, mm: 45, via: 'line' }, { f: GO - 2, mm: 44, via: 'soft' }, { f: LEN - 26, mm: 38, via: 'line' }, { f: LEN, mm: 40 }],
}, (f) => {
  jack.pose(f(-0.5), { ...flat, x: 0, z: JACK_Z, y: PLANK.top, yaw: 180, hip: 0.962, stance: 0.072 }, 1, 'cut').look(f(-0.5), 'kesal.1', 1, {}, 'cut').gaze(f(-0.5), head(captain), 0.35, 0.1);
  jack.hand(f(-0.5), 'R', 'cengkeram', 1, { flex: 22 }, 'cut').hand(f(-0.5), 'L', 'kepal', 1, {}, 'cut');
  for (const [c, x] of [[bonds.grab, 1], [bonds.strain, 0], [bonds.loose, 0.2], [bonds.tail, 0.123]] as const) c.to(f(-0.5), x, 1, 'cut');
  sergeant.pose(f(-0.5), { ...flat, x: 0, z: SERGEANT_Z, y: PLANK.top, yaw: 0, hip: 0.965, stance: 0.1 }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.4, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  captain.pose(f(-0.5), { ...flat, x: 2.56, z: -2.25, yaw: -92, hip: 0.968 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.6, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  recruit.pose(f(-0.5), { ...flat, x: 3.1, z: -0.85, yaw: -26, hip: 0.965 }, 1, 'cut').look(f(-0.5), 'takut.1', 1, {}, 'cut').gaze(f(-0.5), head(captain), 0.6, 0.1);

  breathe(jack, f(0), f(STOMP + 14), { rate: 40, deep: 0.8 });

  /* ── Kapten masuk ── */
  captain.layer('x', f(0), f(GO), (t) => walkIn(t), { in: 0, out: 0, set: true }).pose(f(8), { z: -1.95, yaw: -74 }, 30, 'soft').body.to(f(GO - 20), { x: walkIn(1e3) }, 0.1, 'cut');

  /* ── Refleks prajurit: tumit dirapatkan, tangan ke topi. Berat badannya ikut pindah dari papan ke peti ── */
  sergeant.gaze(f(16), head(captain), 0.55, 6).look(f(18), 'sadar.3', 5).pose(f(25), { hip: 0.972, bend: -4, stance: 0.07 }, 8, 'soft');
  sergeant.gaze(f(LIFT - 18), [0, 2.75, 24], 0.95, 5);
  salute(sergeant, f(LIFT - 15), 38);
  sergeant.pin('RF', f(LIFT - 5), f(STOMP), () => BESIDE, { in: 6, out: 5 }).pose(f(LIFT - 5), { ox: -0.17, side: 4, twist: -5 }, 9, 'soft').hand(f(LIFT - 8), 'L', 'rata', 8);
  cue(f(LIFT - 4), 'tumit', 0.8);

  /* ── Papannya terangkat di ujung sersan, turun di ujung Jack ── */
  lever.angle.to(f(LIFT), 1.95, 6, 'slam'); lever.flex.to(f(LIFT + 1), 0.05, 6, 'soft'); lever.angle.kick(f(LIFT + 6), 0.35, 2.6, 7);
  cue(f(LIFT), 'derit papan', 1); cue(f(LIFT + 5), 'tali tegang', 1);
  jack.pose(f(LIFT + 1), { hip: 0.9, bend: -11, oz: 0.045, stag: 0.05 }, 6, 'soft').pose(f(LIFT + 4), { hp: 16, hr: 9, hy: -6 }, 5, 'snap').look(f(LIFT + 3), 'syok.2', 2).look(f(LIFT + 11), 'takut.2', 3).gaze(f(LIFT + 3), null);
  bonds.strain.to(f(LIFT + 2), 1, 4, 'soft'); jack.hand(f(LIFT + 2), 'A', 'cakar', 4, { flex: 6 }).tremble(f(LIFT + 6), f(STOMP + 4), 0.8, 9);
  jack.pose(f(LIFT + 13), { bend: 9, hip: 0.915, oz: -0.03, hp: 6, hr: -5, side: 4 }, 8, 'soft').look(f(LIFT + 20), 'takut.4', 4).gaze(f(LIFT + 17), [0, 0.75, SERGEANT_Z], 0.3, 5); cue(f(LIFT + 6), 'kaget', 1);

  /* ── Telapak kapten: diam. Tamburnya ikut berhenti ── */
  show.mark('diam', f(LIFT + 13));
  captain.pose(f(LIFT + 7), { R: [0.16, 0.3, 0.6], twist: 6, hip: 0.965 }, 10, 'soft').hand(f(LIFT + 7), 'R', 'buka', 8, { flex: -52, roll: 24, spread: 4 }).look(f(LIFT + 7), 'marah.1', 4).gaze(f(LIFT + 9), [0, 0.7, SERGEANT_Z], 0.6, 5);
  // Sersan melihat kakinya sendiri, lalu Jack, lalu menginjak papannya lagi keras-keras.
  sergeant.look(f(LIFT + 11), 'sadar.2', 3).gaze(f(LIFT + 13), [-0.25, 0.6, -1.7], 0.85, 5).look(f(LIFT + 19), 'takut.2', 3).gaze(f(STOMP - 3), head(jack), 0.7, 4);
  sergeant.pose(f(STOMP - 5), { ox: 0.03, side: 0, twist: 0, hip: 0.93, bend: 5 }, 7, 'soft').pose(f(STOMP + 6), { ox: 0, hip: 0.96, bend: -2 }, 12, 'soft').rest(f(STOMP - 1), 9, 'soft');
  lever.angle.to(f(STOMP), 0, 5, 'slam'); lever.angle.kick(f(STOMP + 5), -0.75, 2.4, 9); lever.flex.to(f(STOMP + 2), 0.022, 5, 'soft'); lever.flex.kick(f(STOMP + 5), -0.02, 3.1, 11);
  cue(f(STOMP + 4), 'injak', 1); cue(f(STOMP + 7), 'derit papan', 0.6);
  // Jack terdorong ke atas, oleng, dan menemukan lagi keseimbangannya tanpa tangan.
  jack.pose(f(STOMP + 4), { hip: 0.955, bend: 5, oz: 0.01, hp: -4, side: -5, roll: -2.4 }, 7, 'soft').look(f(STOMP + 6), 'takut.4', 4).pose(f(STOMP + 14), { side: 6, roll: 2.2, bend: -5, twist: 5, hr: 5 }, 9, 'soft').pose(f(STOMP + 25), { side: -3, roll: -1.2, bend: 4, twist: -3, hr: -4 }, 10, 'soft').pose(f(STOMP + 37), { side: 0, roll: 0, bend: 1, twist: 0, hr: 0, hip: 0.96, hp: 0, stag: 0 }, 13, 'soft');
  bonds.strain.to(f(STOMP + 26), 0, 10, 'soft'); jack.hand(f(STOMP + 24), 'R', 'cengkeram', 8, { flex: 22 }).hand(f(STOMP + 24), 'L', 'kepal', 8);
  jack.look(f(STOMP + 24), 'takut.2', 5).look(f(STOMP + 44), 'takut.1', 7).gaze(f(STOMP + 30), head(sergeant), 0.4, 6).gaze(f(GO + 26), head(captain), 0.5, 8).look(f(GO + 40), 'kesal.1', 12);
  breathe(jack, f(STOMP + 20), f(LEN) - 0.1, { rate: 54, deep: 1.25 });
  sergeant.look(f(STOMP + 12), 'takut.3', 5).gaze(f(STOMP + 22), head(captain), 0.5, 6).look(f(GO + 14), 'kaku.2', 8, { happy: 0, lidL: 0.62, lidR: 0.62, grit: 0, mouthW: 0.3, mouthOpen: 0, mouthCurve: -0.2 }).gaze(f(GO + 26), head(jack), 0.5, 7);
  recruit.look(f(LIFT + 6), 'sadar.2', 3).gaze(f(LIFT + 5), head(jack), 0.8, 4).pose(f(LIFT + 6), { bend: -8, oz: -0.05, L: [0.25, -0.25, 0.7] }, 7, 'soft').hand(f(LIFT + 6), 'L', 'buka', 6).look(f(LIFT + 22), 'takut.2', 4).pose(f(STOMP + 22), { bend: 0, oz: 0 }, 14, 'soft').rest(f(STOMP + 26), 14, 'soft').look(f(STOMP + 40), 'lega.1', 8, { eyeOpen: 1, lidL: 0.55, lidR: 0.55 }).look(f(GO + 30), 'takut.3', 8);

  doing(stage, recruit, f(GO + 34)).step({ to: [2.75, -0.8] });

  /* ── Kapten menurunkan tangannya, dan maju ke pagar ── */
  captain.look(f(STOMP + 18), 'kesal.1', 8).gaze(f(STOMP + 22), head(sergeant), 0.5, 6).pose(f(GO - 10), { R: [0.18, -0.9, 0.12], twist: 0 }, 14, 'soft').hand(f(GO - 8), 'R', 'santai', 12).gaze(f(GO + 4), head(jack), 0.6, 9).look(f(GO + 12), 'licik.4', 14);
  captain.pose(f(GO + 2), { x: 0.98 }, 50, 'soft').pose(f(GO + 2), { z: -0.74 }, 50, 'soft').pose(f(GO + 2), { yaw: -17 }, 40, 'soft').pose(f(GO + 56), { hip: 0.962, ox: 0.025, side: -2 }, 18, 'soft');
});

/** Berjalan masuk lalu berhenti: laju tetap, lalu melambat dalam satu langkah. */
function walkIn(t: number) { const stop = 16, slow = 15, a = Math.min(t, stop), b = Math.min(slow, Math.max(0, t - stop)); return 2.56 - 0.05 * (a + b - (b * b) / (2 * slow)); }
const F = show.find('hormat').f, face = (t: number) => jack.headAt(t).multiplyScalar(0.35).add(v(-0.02, 1.215, 1.47));
/** Kamera berdiri di pagar seberang. Selama kejadiannya ia hanya menoleh dan zoom, lalu maju menyusul kapten. */
const POST = [1.22, 0.8, -6.5] as [number, number, number];
const eye = path([[F(0), POST], [F(GO - 6), [1.26, 0.9, -6.35]], [F(GO + 40), [1.9, 2.0, -4.3]], [F(LEN - 30), [2.02, 2.24, -2.4]], [F(LEN), [2.06, 2.22, -2.32]]]);
const at = path([[F(0), [-0.04, 0.74, SERGEANT_Z]], [F(10), [-0.04, 0.76, SERGEANT_Z]], [F(32), [0.36, 1.66, -1]], [F(LIFT + 3), [0.34, 1.66, -1]], [F(LIFT + 15), [-0.24, 1.42, 1.4]], [F(STOMP + 1), [-0.2, 1.46, 1.4]], [F(STOMP + 12), face], [F(STOMP + 36), face], [F(STOMP + 54), [0.72, 1.64, -1.95]], [F(GO), [0.78, 1.66, -1.9]], [F(GO + 34), [0.5, 2.0, 0]], [F(LEN - 30), [0.22, 1.78, 1.2]], [F(LEN), [0.2, 1.8, 1.3]]]);
