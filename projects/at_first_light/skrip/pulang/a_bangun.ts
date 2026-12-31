/** Pulang · 1. Di balik air terjun. Tersentak bangun, batuk, meraba botolnya, dan lari ke dalam gelap. */
import { standUp } from 'rigmo/sim/acting/actions';
import { lieStill, riseUp, sprawled } from 'rigmo/sim/acting/floorwork';
import { breathe } from 'rigmo/sim/acting/idle';
import { before } from 'rigmo/sim/acting/moves';
import { travel } from 'rigmo/sim/acting/travel';
import { bottle, bunga, cue, gua, hunter, jack, lamps, leave, LIE, lieCam, mood, plain, ramp, say, show, v, wife } from './panggung';
import { falls, floorAt, shine, soaked, water } from './tempat';

const WIDE = 82, FEEL = 146, FULL = 176, LOOK = 212, BACK = 262, LEN = 326;
/** Larinya disambung ke gambar berikutnya. */
export const dash = { from: 0 };
const breath = (n: number) => show.find('bangun').f(n), head = (t: number) => jack.part('head', t);
/** Telapaknya di dadanya: meraba dulu, lalu diangkat ke cahayanya. */
const palm = (t: number): [number, number, number] => { const u = ramp(breath(FEEL + 16), breath(FULL + 2), t) * (1 - ramp(breath(LOOK + 4), breath(LOOK + 20), t)); return [-0.015 - 0.02 * u, -0.235 + 0.115 * u, 0.2 + 0.08 * u]; };
show.shot('bangun', LEN, {
  setups: [
    { f: 0, name: 'on the ledge', fstop: 4, shake: 0.004, cam: [{ ...lieCam(0, LIE), via: 'line' }, lieCam(WIDE, LIE, 0.93)] },
    { f: WIDE, name: 'behind the falls', fstop: 7, shake: 0.003, cam: [{ f: WIDE, eye: [153.6, -21.2, 56.1], at: [156.1, -20.75, 61.2], mm: 25, via: 'line' }, { f: FEEL, eye: [153.75, -21.2, 56.3] }] },
    { f: FEEL, name: 'the bottle', fstop: 2.8, shake: 0.004, cam: [{ f: FEEL, eye: [154.71, -20.66, 59.4], at: () => jack.part('chest', breath(FEEL + 30), [0, 0.07, 0.1]), mm: 36 }] },
    { f: FULL, name: 'still full', fstop: 2.4, shake: 0.002, cam: [{ f: FULL, eye: () => jack.part('chest', breath(FULL + 14), [0.42, -0.02, 0.66]), at: () => jack.part('chest', breath(FULL + 14), [-0.03, -0.068, 0.285]), mm: 74, via: 'line' }, { f: LOOK, eye: () => jack.part('chest', breath(FULL + 14), [0.39, -0.025, 0.65]) }] },
    { f: LOOK, name: 'Jack', fstop: 3.2, shake: 0.005, cam: [{ f: LOOK, eye: [155.24, -20.98, 58.89], at: (t) => head(t).add(v(0.05, -0.02, 0)), mm: 47 }] },
    { f: BACK, name: 'the dark', fstop: 8, shake: 0.006, cam: [{ f: BACK, eye: [157.0, -20.33, 62.75], at: [155.75, -21.25, 57.2], mm: 30, via: 'line' }, { f: LEN, eye: [156.9, -20.38, 62.4] }] },
  ],
}, (f) => {
  leave(f(-0.5), hunter, wife, bunga);
  // Badan yang sama akan terlihat lagi, dua kali.
  lieStill(jack, f(-40), sprawled(LIE), f(13));
  jack.look(f(-40), 'tidur.1', 1, { mouthOpen: 0.12 }, 'cut').gaze(f(-40), null, 0, 0.1).hand(f(-40), 'A', 'santai', 1, {}, 'cut');
  const COUGH = 14, coughs = [4, 28, 52], up = riseUp(jack, f(COUGH - 1), { coughs, floor: floorAt });
  say(f(COUGH + 1), 'j_batuk');
  jack.look(f(COUGH - 1), 'sakit.1', 3, { ...plain, teeth: 0 }).look(f(COUGH + 14), 'takut.1', 7, plain).look(f(COUGH + 25), 'sakit.1', 4, { ...plain, teeth: 0 }).look(f(COUGH + 40), 'takut.3', 6, plain).look(f(COUGH + 50), 'sakit.1', 4, { ...plain, teeth: 0 }).look(f(COUGH + 70), 'takut.3', 12, { sweat: 0 });
  coughs.forEach((c, i) => { const at = () => jack.part('head', f(COUGH + c), [0, -0.09, 0.19]); water.spurt(f(COUGH + c), at, { up: 0.7, wide: 0.42, n: [26, 46, 18][i], size: 0.0019, along: v(-1.3, 0.05, -0.2) }); });
  soaked(f(0), f(LEN), 1);
  cue(f(0), 'gemuruh dekat', 1); cue(up.push, 'telapak basah', 0.7); cue(up.fours, 'lutut batu', 0.5);
  // Tangannya langsung ke dadanya, sebelum yang lain. Masih ada, dan masih penuh.
  const grab = f(FEEL - 6);
  jack.pin('R', grab, f(LOOK + 26), (t) => jack.part('chest', t, palm(t)), { space: 'world', in: 14, out: 14, by: 'palm' }).hand(grab, 'R', 'genggam', 12, { roll: 30, flex: 10 }).hand(f(FEEL + 18), 'R', 'apit', 12, { roll: 60, flex: 14 });
  bottle.grab(grab + 13, f(LOOK + 22), 'R', { off: [0, 0.112, 0.004] }); cue(grab + 13, 'botol', 0.8);
  jack.pose(f(FEEL - 2), { hp: -26, bend: 14 }, 14, 'soft').gaze(f(FEEL), before(jack, 0, -0.42, 0.2), 0.5, 10).gaze(f(FEEL + 20), before(jack, -0.03, -0.32, 0.27), 0.6, 10).look(f(FEEL + 26), 'sadar.3', 7).look(f(FEEL + 44), 'manis.1', 12, { blush: 0, spark: 0.2, mouthOpen: 0.05 });
  // Lalu ia mendengar guanya.
  jack.gaze(f(LOOK + 12), () => v(155.6, -21.9, 54), 0.8, 12).pose(f(LOOK + 10), { hp: -4, bend: 6 }, 16, 'soft').look(f(LOOK + 14), 'takut.3', 10, { sweat: 0 }).look(f(LOOK + 40), 'kesal.1', 10, { mouthOpen: 0.1 });
  const stood = standUp(jack, f(BACK - 14), { first: 'L', slow: 0.85 });
  dash.from = stood.to - 5;
  travel(jack, dash.from, gua.way([4.4, 0.1], [9, 0.25], [15, -0.2], [21, 0.25], [27, -0.3], [33, 0.2], [40, 0]), { speed: (t) => 2.5 + 0.6 * ramp(dash.from + 10, dash.from + 60, t), low: 0.2, sway: 1.5, swing: [0.25, 0.75], floor: gua.floor, until: f(LEN) + 236 });
  jack.gaze(stood.to, null, 0, 10).hand(stood.to, 'A', 'santai', 10);
  breathe(jack, f(COUGH + 60), f(LEN) + 236, { rate: 34, deep: 1 });
  cue(dash.from, 'musik pulang', 1);
});
const s = show.find('bangun'), f = s.f, end = f(LEN) - 0.5;
falls.until = f(LEN) + 236; shine.push({ from: f(-40), to: end, k: 0.62 });
mood.spans.push({ from: f(-40), to: end, fill: 0.34, day: 1 });
// Cahaya siang yang menembus airnya: putih kebiruan, dari baliknya, rendah.
lamps.beam(f(-40), end, { at: [156.6, -18.6, 68.5], aim: [155.9, -21.4, 59.6], color: 0xdcecff, power: 26, angle: 40, soft: 0.8, reach: 30, near: 3 });
lamps.glow(f(-40), end, { at: [156.4, -20.2, 63.4], color: 0xcfe4ff, power: (t) => 2.6 * (1 + 0.1 * Math.sin(t * 0.9) + 0.06 * Math.sin(t * 2.3)), reach: 13, decay: 1 });
lamps.glow(f(-40), f(WIDE) - 0.5, { at: [154.6, -21.2, 59.2], color: 0xb9d0ee, power: 0.75, reach: 3.4, decay: 1, rock: 0.25 });
lamps.fill(f(WIDE), f(FEEL) - 0.5, { color: 0xa9c4ea, power: 0.5, reach: 9 });
lamps.fill(f(FEEL), f(BACK) - 0.5, { color: 0xb4cbea, power: 0.85, reach: 5 });
