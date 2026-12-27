/** Jembatan · 1. Siapa dia, di mana dia berdiri, dan apa yang dikerjakan jarinya. Satu gambar yang mengitarinya dari muka sampai ke balik punggung. */
import { doing } from 'rigmo/sim/acting/doing';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { orbit, path, rail } from 'rigmo/sim/acting/rail';
import { bonds, captain, cue, freeze, inSet, jack, JACK_Z, PACE, PLANK, recruit, sergeant, SERGEANT_Z, show, stage, tug } from './panggung';

const LEN = 354, TURN = 112, STEPS = 268;
show.shot('jack', LEN, {
  fstop: 4.5,
  cam: [{ f: 0, eye: (t) => ring(t), at: (t) => look(t), mm: 30, via: 'line' }, { f: TURN - 8, mm: 33, via: 'soft' }, { f: 178, mm: 54, via: 'line' }, { f: STEPS - 4, mm: 60, via: 'soft' }, { f: STEPS + 58, mm: 34, via: 'line' }, { f: LEN, mm: 35 }],
}, (f) => {
  /* ── Orang-orangnya ── */
  jack.pose(f(-0.5), { ...flat, x: 0, z: JACK_Z, y: PLANK.top, yaw: 180, hip: 0.962, stance: 0.072, bend: 2 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, {}, 'cut').gaze(f(-0.5), head(sergeant), 0.5, 0.1);
  jack.hand(f(-0.5), 'R', 'cubit', 1, { flex: 34 }, 'cut').hand(f(-0.5), 'L', 'santai', 1, { flex: -4 }, 'cut');
  for (const [c, x] of [[bonds.grab, 1], [bonds.strain, 0.15], [bonds.loose, 0.06], [bonds.tail, 0.085]] as const) c.to(f(-0.5), x, 1, 'cut');
  sergeant.pose(f(-0.5), { ...flat, x: 0, z: SERGEANT_Z, y: PLANK.top, yaw: 0, hip: 0.965, stance: 0.1 }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.4, 0.1);
  captain.pose(f(-0.5), { ...flat, x: 2.54 + PACE * (LEN - 40), z: -2.25, yaw: -92, hip: 0.968 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.5, 0.1);
  recruit.pose(f(-0.5), { ...flat, x: 3.3, z: -0.85, yaw: -26, hip: 0.963 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.5, 0.1);

  /* ── Muka Jack: matanya tidak diam, tapi kepalanya ditahan ── */
  breathe(jack, f(-24), f(LEN) - 0.1, { rate: 23, deep: 0.8 });
  jack.gaze(f(16), head(recruit), 0.15, 5).look(f(17), 'takut.1', 5).blink(f(16), 3);
  jack.gaze(f(38), head(sergeant), 0.4, 5).look(f(39), 'sadar.3', 6).pose(f(38), { hr: 3 }, 12, 'soft');
  // Turun ke sepatu bot sersan: itu yang menahan papannya. Lalu ke suara air terjun di belakangnya.
  jack.gaze(f(54), [0, 0.8, SERGEANT_Z], 0.3, 6).look(f(56), 'takut.3', 6);
  jack.gaze(f(72), [-9, -2.4, 3.4], 0.75, 8).look(f(76), 'takut.1', 6).pose(f(72), { bend: -2, hr: -4 }, 14, 'soft'); cue(f(76), 'napas', 0.8);
  // Ada langkah di jembatan. Rahangnya dikatupkan, mukanya dibuat tenang.
  jack.gaze(f(99), head(captain), 0.35, 8).look(f(104), 'sadar.3', 6).pose(f(98), { bend: 0, hr: 0 }, 14, 'soft').look(f(126), 'kesal.1', 9).gaze(f(150), head(sergeant), 0.4, 8);

  /* ── Di balik punggung ── */
  for (const [t, give] of [[TURN + 6, 0], [TURN + 44, 0.006], [TURN + 84, 0.012], [TURN + 122, 0.02]]) tug(f(t), give);
  bonds.loose.to(f(TURN + 132), 0.2, 8, 'soft');
  // Sepatu bot berhenti berjalan jauh: seseorang datang. Semua jarinya membeku.
  freeze(f(STEPS));

  /* ── Yang lain ── */
  sergeant.look(f(120), 'bosan.4', 8).pose(f(150), { ox: 0.02, side: -2, hr: -4 }, 22, 'soft').gaze(f(196), head(captain), 0.5, 7).look(f(200), 'sadar.3', 7).pose(f(200), { ox: 0, side: 0, hr: 0 }, 14, 'soft');
  recruit.gaze(f(170), head(captain), 0.6, 7).look(f(176), 'takut.1', 6).pose(f(182), { hip: 0.968, bend: -3 }, 12, 'soft').gaze(f(286), head(jack), 0.5, 7);
  captain.layer('x', f(40), f(LEN) - 0.1, (t) => 2.54 + PACE * (LEN - 40 - t), { in: 0, out: 0, set: true });
  // Prajurit muda itu menggeser kakinya di sepanjang pagar, makin dekat tiap kali: ia tidak mau melihat, dan tetap melihat.
  doing(stage, recruit, f(212)).step({ to: [3.1, -0.85] });
  captain.gaze(f(250), head(jack), 0.7, 10).look(f(300), 'licik.4', 14);
});

/* ── Kamera ── */
const F = show.find('jack').f, hands = (t: number) => inSet(jack.part('Rwrist', t)), face = head(jack, -0.18);
const ring = orbit((t) => { const p = jack.headAt(t); return p.setZ(JACK_Z + 0.02).setX(0); }, {
  angle: rail([[F(0), 16], [F(60), 22], [F(TURN), 34], [F(150), 92], [F(186), 150], [F(STEPS - 6), 163], [F(STEPS + 60), 154], [F(LEN), 151]]),
  r: rail([[F(0), 1.42], [F(TURN), 1.3], [F(150), 1.55], [F(190), 1.24], [F(STEPS - 6), 1.06], [F(STEPS + 60), 1.72], [F(LEN), 1.86]]),
  y: rail([[F(0), 2.1], [F(TURN), 2.04], [F(150), 1.98], [F(190), 1.8], [F(STEPS - 6), 1.78], [F(STEPS + 60), 2.5], [F(LEN), 2.56]]),
});
const look = path([[F(0), face], [F(TURN + 6), face], [F(178), hands], [F(STEPS - 4), hands], [F(STEPS + 58), [0.62, 1.42, -1.7]], [F(LEN), [0.72, 1.4, -1.7]]]);
