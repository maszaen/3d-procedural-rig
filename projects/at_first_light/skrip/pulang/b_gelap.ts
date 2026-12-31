/** Pulang · 2. Gua, panjang, tanpa cahaya. Dinding yang diraba, bahu dan kening yang kena batu, lutut yang habis di tengah langkah. */
import * as T from 'three';
import { standUp } from 'rigmo/sim/acting/actions';
import { conk, feelWall, graze } from 'rigmo/sim/acting/care';
import { riseUp, tripDown } from 'rigmo/sim/acting/floorwork';
import { breathe } from 'rigmo/sim/acting/idle';
import { before, flat } from 'rigmo/sim/acting/moves';
import { travel } from 'rigmo/sim/acting/travel';
import { dash } from './a_bangun';
import { bottle, cue, gua, jack, lamps, mood, plain, ramp, show, stage, v } from './panggung';
import { LOW, seep, shine, soaked } from './tempat';

/** Kameranya melayang di lorong itu: tempatnya dihaluskan supaya tidak ikut tiap langkahnya. */
const calm = (fn: (t: number) => T.Vector3, w = 9) => (t: number) => { const from = show.shots.filter((q) => q.from <= t + 1e-3).pop()?.from ?? 0, o = v(0, 0, 0); for (let i = -4; i <= 4; i++) o.add(fn(Math.max(from + 0.1, t + (i / 4) * w))); return o.multiplyScalar(1 / 9); };
const head = (t: number) => jack.headAt(t), here = (t: number) => gua.along(jack, t);
/** Dikelir pelan: napasnya, bajunya, dan sikap orang yang kehabisan tenaga tapi tidak mau berhenti. */
const start = (f0: number, s: number, side: number) => { const [x, z] = gua.spot(s, side); jack.pose(f0, { ...flat, x, z, y: gua.floor(x, z), yaw: gua.yaw(s) }, 1, 'cut'); };
/** Tangan yang menutupi botol di dadanya. */
const hold = (a: number, b: number, side: 'L' | 'R') => { const sd = side === 'L' ? 1 : -1; jack.pin(side, a, b, (t) => jack.part('chest', t, [0.02 * sd, -0.2, 0.205]), { space: 'world', in: 8, out: 12, by: 'palm' }).hand(a, side, 'genggam', 8, { roll: 30, flex: 10 }); bottle.grab(a + 6, b - 4, side, { off: [0, 0.085, 0.004] }); };
const moodOf = (name: string, fill: number, day: number, k: number) => { const s = show.find(name), from = s.f(0) - 0.5, to = s.f(s.len) - 0.5; mood.spans.push({ from, to, fill, day }); shine.push({ from, to, k }); return { from, to, f: s.f }; };

/* ───────── Dari terang ke gelap. Ia lari ke arah kita, lalu dari kita. ───────── */
const PAST = 88, IN = 236;
show.shot('masuk', IN, {
  setups: [
    { f: 0, name: 'into the dark', fstop: 6, shake: 0.004, cam: [{ f: 0, eye: gua.at(17.6, -0.95, 0.7).toArray(), at: (t) => gua.at(9.5, -0.1, 1.25).lerp(head(t), 0.55), mm: 27 }] },
    { f: PAST, name: 'swallowed', fstop: 6, shake: 0.012, cam: [{ f: PAST, eye: calm((t) => gua.at(Math.min(here(t), 23.5) - 2.7, 0.35, 1.72)), at: calm((t) => gua.at(here(t) + 1.2, 0, 1.2)), mm: 29 }] },
  ],
}, (f) => {
  soaked(f(0), f(IN), 0.9);
  jack.look(f(4), 'takut.3', 12, { sweat: 0 }).gaze(f(6), (t) => gua.at(here(t) + 7, 0, 0.9), 0.5, 12);
  stage.footsteps(jack, 'langkah batu', dash.from, f(IN), (t) => 1 - 0.5 * ramp(f(PAST), f(IN), t));
  // Tangan kanannya terulur ke depan begitu matanya tidak lagi melihat apa-apa.
  jack.pin('R', f(PAST + 34), f(IN + 1), (t) => gua.at(here(t) + 0.52, -0.16, 1.28).add(v(0, 0.05 * Math.sin(t * 0.21), 0)), { in: 18, out: 1, by: 'palm' }).hand(f(PAST + 34), 'R', 'buka', 12, { flex: -34, spread: 9 });
  hold(f(PAST + 30), f(IN + 1), 'L');
});
{
  const { from, f } = moodOf('masuk', 0.16, 1, 0.55);
  // Cahaya siang dari mulut guanya habis sebelum tikungan pertama.
  const reach = (t: number) => 1 - ramp(12, 31, here(t));
  lamps.beam(from, f(IN) - 0.5, { at: [156.3, -17.4, 69], aim: gua.at(17, 0, 1).toArray(), color: 0xdcecff, power: (t) => 30 * reach(t), angle: 30, soft: 0.9, reach: 60, near: 4 });
  lamps.glow(from, f(IN) - 0.5, { at: gua.at(3, 0, 2.2).toArray(), color: 0xcfe4ff, power: 3.4, reach: 24, decay: 1 });
  lamps.fill(from, f(IN) - 0.5, { color: 0x8fb0e6, power: (t) => 0.34 * (0.35 + 0.65 * reach(t)), reach: 7 });
}

/* ───────── Dinding. Telapaknya menyusuri batunya, dan bahunya kena. ───────── */
const HIT = 96, WALL = 178, s0 = 37.5, PACE = 2.35;
show.shot('meraba', WALL, {
  setups: [{ f: 0, name: 'the wall', fstop: 4, shake: 0.008, cam: [{ f: 0, eye: calm((t) => { const s = here(t), side = gua.beside(s, 'L', 0.55); return gua.at(s + 1.7, side - 2.7, 0).setY(gua.at(s, side).y + 1.3); }, 14), at: calm((t) => head(t).add(v(0, -0.2, 0)), 5), mm: 37 }] }],
}, (f) => {
  const near = (n: number, reach: number): [number, number] => { const s = s0 + (n * PACE) / 24; return [s, gua.beside(s, 'L', reach)]; };
  start(f(-0.5), ...near(0, 0.6)); soaked(f(0), f(WALL), 0.8);
  jack.look(f(-0.5), 'takut.3', 1, { sweat: 0 }, 'cut').gaze(f(-0.5), (t) => gua.at(here(t) + 5, gua.beside(here(t), 'L', 1), 1.1), 0.4, 0.1);
  travel(jack, f(-0.5), gua.way(near(0, 0.6), near(26, 0.55), near(60, 0.5), near(HIT - 7, 0.16), near(HIT + 1, 0.12), near(HIT + 20, 0.52), near(HIT + 44, 0.44), near(WALL + 30, 0.44)), { speed: (t) => PACE * (1 - 0.45 * Math.exp(-(((t - f(HIT + 8)) / 13) ** 2))), rolling: true, low: 0.3, sway: 1.9, swing: 0, floor: gua.floor, until: f(WALL + 1) });
  const wall = (t: number) => { const { pelvis } = jack.lastFrame(Math.max(f(0), t))!, { s, side } = gua.where(pelvis.x, pelvis.z); return gua.wall(s + 0.34, 'L', 1.22, 0.012, side); };
  feelWall(jack, 'L', f(-0.5), f(HIT - 3), wall, { in: 0, out: 7 }); feelWall(jack, 'L', f(HIT + 26), f(WALL + 1), wall, { in: 14, out: 0 });
  graze(jack, f(HIT), 'L', 1.15); jack.look(f(HIT), 'sakit.5', 3, plain).look(f(HIT + 18), 'takut.3', 12, plain); cue(f(HIT), 'bahu batu', 1);
  hold(f(-14), f(WALL + 1), 'R'); breathe(jack, f(-12), f(WALL + 1), { rate: 36, deep: 1 });
  stage.footsteps(jack, 'langkah batu', f(0), f(WALL), 0.8); cue(f(4), 'telapak dinding', 0.6);
});
{
  const { from, to } = moodOf('meraba', 0.32, 0.2, 0.28), at = (t: number) => gua.at(here(t) - 2.4, 1.6, 2.6);
  // Sisa cahaya di belakangnya: tepi badannya, dan bayangannya di dinding yang dirabanya.
  lamps.glow(from, to, { at, color: 0x9dbdf0, power: 2, reach: 9, decay: 0.7 });
  lamps.fill(from, to, { color: 0x7d9bd2, power: 0.42, reach: 7 });
}

/* ───────── Batu yang menggantung setinggi keningnya. ───────── */
const ROCK = LOW.s, OUCH = 122, V2 = 2.2, s1 = 59.2;
show.shot('kening', OUCH, {
  setups: [{ f: 0, name: 'low rock', fstop: 3.4, shake: 0.006, cam: [{ f: 0, eye: gua.at(ROCK + 0.5, -2.25, 1.42).toArray(), at: gua.at(ROCK - 0.62, 0.1, 1.36).toArray(), mm: 36, via: 'line' }, { f: OUCH, eye: gua.at(ROCK + 0.45, -2.12, 1.42).toArray(), at: gua.at(ROCK - 0.52, 0.1, 1.34).toArray() }] }],
}, (f) => {
  start(f(-0.5), s1, 0.1); soaked(f(0), f(OUCH), 0.7);
  jack.look(f(-0.5), 'takut.3', 1, { sweat: 0 }, 'cut').gaze(f(-0.5), (t) => gua.at(here(t) + 5, 0, 1.0), 0.3, 0.1);
  travel(jack, f(-0.5), gua.way([s1, 0.1], [ROCK - 2, 0.08], [ROCK + 3, 0.05]), { speed: V2, rolling: true, low: 0.2, sway: 1.6, swing: 0, floor: gua.floor, until: f(70) });
  // Kepalanya sampai di batunya di frame ini.
  let hit = f(10); while (hit < f(68) && here(hit) < ROCK - 0.3) hit += 0.5;
  jack.pin('R', f(-0.5), hit - 4, (t) => gua.at(here(t) + 0.5, -0.2, 1.12).add(v(0, 0.05 * Math.sin(t * 0.23), 0)), { in: 0, out: 8, by: 'palm' }).hand(f(-0.5), 'R', 'buka', 1, { flex: -34, spread: 9 }, 'cut');
  hold(f(-14), f(OUCH + 1), 'L');
  const bump = conk(jack, hit, { hand: 'R', hold: 46, hard: 1.1 });
  jack.look(hit, 'sakit.5', 2, plain).look(hit + 44, 'kesal.1', 10, { mouthOpen: 0.1 }); cue(hit, 'kening batu', 1); cue(hit + 3, 'j aduh', 0.8);
  // Menunduk di bawahnya, dan jalan lagi.
  jack.pose(bump.to - 6, { hp: -8 }, 10, 'soft').gaze(bump.to - 14, (t) => gua.at(here(t) + 3, -0.5, 0.8), 0.4, 12);
  travel(jack, bump.to - 1, gua.way([ROCK + 0.6, -0.55], [ROCK + 6, -0.3]), { speed: 1.9, low: 0.5, sway: 1.8, swing: [0, 0.5], floor: gua.floor, until: f(OUCH + 1) });
  breathe(jack, f(-12), f(OUCH + 1), { rate: 34, deep: 1 }); stage.footsteps(jack, 'langkah batu', f(0), f(OUCH), 0.8);
  seep(f(0), f(OUCH), ...gua.spot(ROCK + 0.75, 0.75), 41);
});
{
  const { from, to } = moodOf('kening', 0.26, 0, 0.26);
  lamps.glow(from, to, { at: gua.at(ROCK - 5.2, 0.9, 2.7).toArray(), color: 0x9dbdf0, power: 1.5, reach: 11, decay: 0.8 });
  lamps.fill(from, to, { color: 0x7d9bd2, power: 0.4, reach: 5, side: 0.7 });
}

/* ───────── Lututnya habis. Tangan yang memegang botol itu yang terangkat lebih dulu. ───────── */
const FALL = 44, FACE = 118, RISE = 196, DOWN = 300, s2 = 69;
show.shot('tersungkur', DOWN, {
  setups: [
    { f: 0, name: 'his knees', fstop: 4, shake: 0.007, cam: [{ f: 0, eye: gua.at(s2 + 8.0, -0.62, 0.3).toArray(), at: gua.at(s2 + 5.0, 0.0, 0.6).toArray(), mm: 30 }] },
    { f: FACE, name: 'on the ground', fstop: 2.6, shake: 0.004, cam: [{ f: FACE, eye: gua.at(s2 + 7.5, 0.3, 0.17).toArray(), at: (t) => jack.headAt(t).add(v(0, -0.05, 0)), mm: 42 }] },
    { f: RISE, name: 'up again', fstop: 5.6, shake: 0.006, cam: [{ f: RISE, eye: gua.at(s2 + 3.0, -1.35, 1.15).toArray(), at: gua.at(s2 + 6.0, 0, 0.72).toArray(), mm: 33, via: 'line' }, { f: DOWN, eye: gua.at(s2 + 3.3, -1.25, 1.2).toArray(), at: gua.at(s2 + 6.6, 0, 0.95).toArray() }] },
  ],
}, (f) => {
  start(f(-0.5), s2, 0.1); soaked(f(0), f(DOWN), 0.6);
  jack.look(f(-0.5), 'takut.3', 1, plain, 'cut').gaze(f(-0.5), (t) => gua.at(here(t) + 5, 0, 0.9), 0.3, 0.1);
  travel(jack, f(-0.5), gua.way([s2, 0.1], [s2 + 3, -0.05], [s2 + 9, 0]), { speed: 2.6, rolling: true, low: 0.34, sway: 2.2, swing: [0, 0.9], floor: gua.floor, until: f(FALL + 6) });
  hold(f(-14), f(FALL + 4), 'L');
  const trip = tripDown(jack, f(FALL), { guard: 'L', stay: RISE - FALL - 37, floor: gua.floor, raise: FACE - FALL + 4 });
  bottle.grab(f(FALL), f(RISE + 60), 'L', { off: [0, 0.085, 0.004], ease: 1 }); jack.pin('L', f(RISE - 26), f(DOWN + 1), (t) => jack.part('chest', t, [0.02, -0.2, 0.205]), { space: 'world', in: 10, out: 0, by: 'palm' }); jack.hand(f(FALL), 'L', 'genggam', 4, { roll: 30, flex: 10 });
  jack.look(trip.knees - 4, 'sakit.5', 3, plain).look(trip.still, 'sakit.5', 8, { ...plain, mouthOpen: 0.4 }).gaze(trip.still - 6, null, 0, 8);
  cue(trip.knees, 'lutut batu', 1); cue(trip.hand, 'telapak basah', 1); cue(trip.hand + 1, 'badan batu', 0.8);
  // Napasnya saja. Lalu ia melihat apa yang masih digenggamnya.
  jack.look(f(FACE + 10), 'sedih.1', 14).gaze(f(FACE + 30), before(jack, 0.14, -0.12, 0.34), 0.5, 14).look(f(FACE + 44), 'sedih.2', 14, plain).look(f(FACE + 66), 'kesal.1', 10, { mouthOpen: 0.12 });
  const up = riseUp(jack, f(RISE - 14), { guard: 'L', floor: gua.floor }), stood = standUp(jack, up.to, { first: 'R' });
  cue(up.push, 'telapak basah', 0.6); cue(up.fours, 'lutut batu', 0.4);
  jack.gaze(up.fours, (t) => gua.at(here(t) + 5, 0, 1.0), 0.5, 12).look(up.knees, 'kesal.1', 12, { mouthOpen: 0.12 });
  if (stood.to < f(DOWN)) travel(jack, stood.to - 3, gua.way([s2 + 12, 0]), { speed: 1.8, low: 0.4, sway: 2.1, swing: [0, 0.6], floor: gua.floor, until: f(DOWN + 1) });
  breathe(jack, f(-12), f(DOWN + 1), { rate: 38, deep: 1 }); stage.footsteps(jack, 'langkah batu', f(0), f(FALL), 0.8); stage.footsteps(jack, 'langkah batu', stood.to, f(DOWN), 0.7);
  seep(f(0), f(DOWN), ...gua.spot(s2 + 6.6, 1.35), 53, 2.8);
});
{
  const { from, to } = moodOf('tersungkur', 0.3, 0, 0.26);
  lamps.glow(from, to, { at: gua.at(s2 + 2.4, 1.6, 2.7).toArray(), color: 0x9dbdf0, power: 2.3, reach: 13, decay: 0.7 });
  lamps.fill(from, to, { color: 0x7d9bd2, power: 0.46, reach: 6 });
}

/* ───────── Tikungan. Warna yang pertama sesudah lama sekali. ───────── */
const GLOW = 132, s3 = 663;
show.shot('cahaya', GLOW, {
  setups: [{ f: 0, name: 'a warm wall', fstop: 6, shake: 0.007, cam: [{ f: 0, eye: calm((t) => gua.at(here(t) - 2.9, -0.7, 1.6), 14), at: calm((t) => gua.at(here(t) + 3.5, 0.35, 1.05), 14), mm: 30 }] }],
}, (f) => {
  start(f(-0.5), s3, -0.4); soaked(f(0), f(GLOW), 0.5);
  jack.look(f(-0.5), 'takut.3', 1, plain, 'cut').gaze(f(-0.5), (t) => gua.at(here(t) + 5, 0, 0.9), 0.3, 0.1);
  travel(jack, f(-0.5), gua.way([s3, -0.4], [s3 + 6, -0.3], [s3 + 14, 0.2], [s3 + 22, 0.6]), { speed: (t) => 2.1 - 1.2 * ramp(f(34), f(58), t) + 1.7 * ramp(f(78), f(108), t), rolling: true, low: 0.32, sway: 2, swing: [0, 0.6], floor: gua.floor, until: f(GLOW + 1) });
  hold(f(-14), f(GLOW + 1), 'L'); jack.gaze(f(36), () => gua.at(675, -2.5, 1.7), 0.85, 10).pose(f(36), { hp: 4 }, 14, 'soft');
  breathe(jack, f(-12), f(GLOW + 1), { rate: 34, deep: 1 }); stage.footsteps(jack, 'langkah batu', f(0), f(GLOW), 0.7); cue(f(30), 'api kecil', 0.5);
});
{
  const { from, to } = moodOf('cahaya', 0.2, 0, 0.3);
  lamps.fill(from, to, { color: 0x7d9bd2, power: 0.4, reach: 6 });
}
