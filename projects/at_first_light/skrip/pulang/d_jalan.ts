/** Pulang · 4. Perjalanan. Sekarang ada cahaya, dan baru kelihatan sebesar apa guanya. Lalu langit, hutan, dan satu jendela. */
import { breathe } from 'rigmo/sim/acting/idle';
import { flat } from 'rigmo/sim/acting/moves';
import type { TubePath } from 'rigmo/sim/acting/tubePath';
import { travel } from 'rigmo/sim/acting/travel';
import type { WayPath } from 'rigmo/sim/acting/wayPath';
import { flicker } from 'rigmo/studio/acting/lamps';
import { lampArm } from 'rigmo/studio/acting/handLamp';
import { thicket } from 'rigmo/studio/acting/thicket';
import { far, lampu } from './kemah';
import { balai, birai, bottle, calm, cue, jack, lamps, mood, naik, plain, setapak, show, stage, v } from './panggung';
import { shine, soaked } from './tempat';

type Road = WayPath | TubePath;
const head = (t: number) => jack.headAt(t);
/** Ia berlari di jalur itu sepanjang satu gambar: lampunya terangkat di tangan kanan, tangan kirinya menjaga botolnya. */
function run(name: string, f: (n: number) => number, len: number, road: Road, s0: number, o: { speed?: number; low?: number; side?: number; step?: string; how?: 'side' | 'ahead'; guard?: boolean } = {}) {
  const speed = o.speed ?? 3.3, side = o.side ?? 0, [x, z] = road.spot(s0, side), far = (speed * (len + 4)) / 24;
  jack.pose(f(-0.5), { ...flat, x, z, y: road.floor(x, z), yaw: road.yaw(s0) }, 1, 'cut').look(f(-0.5), 'takut.3', 1, { ...plain, mouthOpen: 0.2, browTiltL: 0.12, browTiltR: 0.12 }, 'cut').gaze(f(-0.5), (t) => road.at(road.along(jack, t) + 8, side, 1.1), 0.4, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  travel(jack, f(-0.5), road.way(...Array.from({ length: 7 }, (_, i): [number, number] => [s0 + ((far + 6) * i) / 6, side])), { speed, rolling: true, low: o.low ?? 0.2, sway: 1.4, swing: 0, floor: road.floor, until: f(len) + 1 });
  lampArm(jack, 'R', f(-0.5), f(len) + 1, { how: o.how, in: 0, out: 0 });
  if (o.guard ?? true) { jack.pin('L', f(-0.5), f(len) + 1, (t) => jack.part('chest', t, [0.02, -0.2, 0.205]), { space: 'world', in: 0, out: 0, by: 'palm' }).hand(f(-0.5), 'L', 'genggam', 1, { roll: 30, flex: 10 }, 'cut'); bottle.grab(f(-0.5), f(len) + 1, 'L', { off: [0, 0.085, 0.004], ease: 0.5 }); }
  breathe(jack, f(-12), f(len) + 1, { rate: 34, deep: 1 }); stage.footsteps(jack, o.step ?? 'langkah batu', f(0), f(len), 0.7); soaked(f(0), f(len), 0.35); void name;
  return (t: number) => road.along(jack, t);
}
const span = (name: string) => { const s = show.find(name); return { from: s.f(0) - 0.5, to: s.f(s.len) - 0.5, f: s.f, len: s.len }; };
/** Lampu di tangannya: hangat, dan bergoyang bersama ayunannya. `more` = cahaya tambahan untuk gambar yang sangat jauh. */
function lit(name: string, o: { power?: number; reach?: number; fill?: number; cave?: number; k?: number; fillColor?: number; far?: number } = {}) {
  const { from, to } = span(name);
  lamps.glow(from, to, { at: lampu.flame, color: 0xffb866, power: flicker(o.power ?? 2.1, 3, 0.1), reach: o.reach ?? 9, decay: 1 });
  if (o.fill) lamps.fill(from, to, { color: o.fillColor ?? 0x8fb0e6, power: o.fill, reach: 6 });
  mood.spans.push({ from, to, fill: o.cave ?? 0.14, day: 0 }); shine.push({ from, to, k: o.k ?? 0.22 }); if (o.far) far.push({ from, to, k: o.far });
}

/* ───────── Mukanya, dan lampunya. Bayangannya sendiri sebesar gua itu. ───────── */
const FACE = 92;
show.shot('terang', FACE, {
  setups: [{ f: 0, name: 'he can see', fstop: 3.6, shake: 0.012, cam: [{ f: 0, eye: calm((t) => balai.at(balai.along(jack, t) + 2.7, -0.75, 1.32), 12), at: calm((t) => head(t).add(v(0, -0.16, 0)), 4), mm: 37 }] }],
}, (f) => { run('terang', f, FACE, balai, 34, { speed: 3.2, how: 'ahead' }); });
lit('terang', { fill: 0.22, cave: 0.16 });

/* ───────── Balairung pilar. Lampunya satu titik. ───────── */
const HALL = 138, h0 = balai.where(462, 424).s;
show.shot('balairung', HALL, {
  setups: [{ f: 0, name: 'one light', fstop: 11, shake: 0, cam: [{ f: 0, eye: [484, -307.4, 466], at: [466.5, -300, 428], mm: 21, via: 'line' }, { f: HALL, eye: [484.8, -307.9, 464.2], at: [467.5, -300.6, 428.5] }] }],
}, (f) => { run('balairung', f, HALL, balai, h0, { speed: 3.6 }); cue(f(0), 'gua besar', 1); });
lit('balairung', { far: 3.4, power: 3, reach: 14, cave: 0.42 });
// Dari sejauh itu cahayanya harus sampai ke pilar di sekitarnya.
{ const { from, to } = span('balairung'); lamps.glow(from, to, { at: (t) => lampu.flame(t).add(v(0, 1.6, 0)), color: 0xffa95a, power: flicker(15, 4, 0.08), reach: 46, decay: 1 }); }

/* ───────── Naik, sampai ada udara. ───────── */
const UP = 96, u0 = 655;
show.shot('naik', UP, {
  setups: [{ f: 0, name: 'the way up', fstop: 6, shake: 0.01, cam: [{ f: 0, eye: calm((t) => naik.at(naik.along(jack, t) - 3.0, 0.9, 1.25), 14), at: calm((t) => naik.at(naik.along(jack, t) + 4.5, -0.3, 1.75), 14), mm: 28 }] }],
}, (f) => { run('naik', f, UP, naik, u0, { speed: 2.7, low: 0.34 }); });
lit('naik', { fill: 0.3, cave: 0.3 });

/* ───────── Sky Hole. Langit, bintang, dan satu cahaya yang memutari dindingnya. ───────── */
const SKYLIGHT = 132, l0 = birai.where(138.3, 785.6).s;
show.shot('langit', SKYLIGHT, {
  setups: [{ f: 0, name: 'night sky', fstop: 9, shake: 0, cam: [{ f: 0, eye: [167.6, -27.5, 789.5], at: [138.0, -16.6, 792.5], mm: 20, via: 'line' }, { f: SKYLIGHT, eye: [167.2, -26.8, 790.5], at: [138.0, -13.6, 795.5] }] }],
}, (f) => { run('langit', f, SKYLIGHT, birai, l0, { speed: 2.9, low: 0.3 }); cue(f(0), 'angin lubang', 1); });
lit('langit', { power: 6.5, reach: 20, cave: 0.4, far: 4.6 });

/* ───────── Hutan. Batangnya lewat satu-satu. ───────── */
const WOODS = 142, SIDE = 78, w0 = setapak.where(148, 930).s;
thicket(stage, { path: setapak, from: w0 - 58, to: w0 + 60, gap: 2.1, deep: 26, trees: 170, bushes: 90, kinds: ['pine', 'pine', 'aspen', 'pine'], seed: 6, keep: (x, z) => { const p = setapak.where(x, z); return p.s > w0 + 9 && p.s < w0 + 25 && p.side < -5.6 && p.side > -10; } });
// Di belakangnya hutannya rapat: tidak ada yang mengintip dari seberang rel.
thicket(stage, { path: setapak, from: w0 - 62, to: w0 - 16, gap: 1.7, deep: 9, trees: 60, bushes: 20, kinds: ['pine', 'fir', 'pine'], seed: 23 });
show.shot('hutan', WOODS, {
  setups: [
    { f: 0, name: 'trees', fstop: 3.4, shake: 0.012, cam: [{ f: 0, eye: calm((t) => setapak.at(setapak.along(jack, t) + 3.4, 0.8, 1.35), 12), at: calm((t) => head(t).add(v(0, -0.22, 0)), 4), mm: 38 }] },
    { f: SIDE, name: 'through the trunks', fstop: 3.2, shake: 0.006, cam: [{ f: SIDE, eye: setapak.at(w0 + 17, -8.6, 1.25).toArray(), at: calm((t) => setapak.at(setapak.along(jack, t) + 0.6, 0, 1.1), 10), mm: 52 }] },
  ],
}, (f) => { run('hutan', f, WOODS, setapak, w0, { speed: 3.7, low: 0.2, step: 'langkah rumput' }); cue(f(0), 'malam hutan', 1); });
lit('hutan', { power: 2.3, reach: 10, fill: 0.2 });
