/** Pulang · 3. Kemah pemburu. Satu orang yang tidak bertanya apa-apa, dan satu lampu. */
import * as T from 'three';
import { getUp } from 'rigmo/sim/acting/actions';
import { passOver } from 'rigmo/sim/acting/care';
import { whittle } from 'rigmo/sim/acting/handiwork';
import { breathe } from 'rigmo/sim/acting/idle';
import { flat, head } from 'rigmo/sim/acting/moves';
import { sit } from 'rigmo/sim/acting/postures';
import { travel } from 'rigmo/sim/acting/travel';
import { flicker } from 'rigmo/studio/acting/lamps';
import { FACING, FEET, FIRE, knife, LAMP0, lampu, PUT, SEAT, stick } from './kemah';
import { bottle, cue, gua, hunter, jack, lamps, mood, on, plain, prop, ramp, say, show, stage, v } from './panggung';
import { shine, soaked } from './tempat';

/** Tempat mereka berhadapan. */
const J: [number, number] = [686.0, 0.0], H: [number, number] = [686.98, 0.2], at = (s: number, side: number, up: number) => gua.at(s, side, up).toArray();
const COME = 0, FACE = 118, WHO = 196, NECK = 268, ASK = 326, THINK = 436, GIVE = 504, GO = 606, LEN = 700;
const jam = (n: number) => show.find('kemah').f(n);
show.shot('kemah', LEN, {
  setups: [
    { f: COME, name: 'a fire', fstop: 6, shake: 0.003, cam: [{ f: COME, eye: at(693.3, -1.7, 1.42), at: at(687.6, 0.95, 0.85), mm: 27, via: 'line' }, { f: FACE, eye: at(692.9, -1.6, 1.4) }] },
    { f: FACE, name: 'light on his face', fstop: 3.2, shake: 0.004, cam: [{ f: FACE, eye: at(687.75, -0.85, 1.32), at: () => jack.part('chest', jam(WHO - 12), [0, 0.02, 0]), mm: 42 }] },
    { f: WHO, name: 'the hunter', fstop: 3, shake: 0.004, cam: [{ f: WHO, eye: at(684.75, -0.98, 1.74), at: () => hunter.headAt(jam(WHO + 30)).lerp(jack.headAt(jam(WHO + 30)), 0.3).add(v(0, -0.08, 0)), mm: 50 }] },
    { f: NECK, name: 'neck and bottle', fstop: 2.8, shake: 0.004, cam: [{ f: NECK, eye: at(686.95, -0.52, 1.34), at: () => jack.part('head', jam(NECK + 8), [0, -0.12, 0.1]), mm: 70 }, { f: NECK + 22, at: () => jack.part('head', jam(NECK + 8), [0, -0.12, 0.1]) }, { f: ASK - 14, at: () => jack.part('chest', jam(NECK + 30), [0, -0.22, 0.14]) }] },
    { f: ASK, name: 'Jack asks', fstop: 2.6, shake: 0.005, cam: [{ f: ASK, eye: at(687.2, -0.42, 1.5), at: () => jack.headAt(jam(ASK + 30)).add(v(0, -0.07, 0)), mm: 54, via: 'line' }, { f: THINK, eye: at(687.12, -0.4, 1.5) }] },
    { f: THINK, name: 'no questions', fstop: 2.6, shake: 0.004, cam: [{ f: THINK, eye: at(685.55, 0.78, 1.55), at: () => hunter.headAt(jam(THINK + 20)).add(v(0, -0.06, 0)), mm: 56, via: 'line' }, { f: GIVE, eye: at(685.62, 0.76, 1.55) }] },
    { f: GIVE, name: 'the lamp', fstop: 4, shake: 0.003, cam: [{ f: GIVE, eye: at(686.42, -2.35, 1.2), at: at(686.5, 0.1, 1.17), mm: 37 }] },
    { f: GO, name: 'he runs on', fstop: 6, shake: 0.004, cam: [{ f: GO, eye: at(684.55, 0.95, 1.62), at: at(689.6, -0.95, 1.02), mm: 28, via: 'line' }, { f: LEN, eye: at(684.7, 0.95, 1.62), at: at(690.4, -0.45, 1.0) }] },
  ],
}, (f) => {
  const N = f(-0.5);
  /* ───────── Pemburu: duduk di apinya, meraut kayu ───────── */
  hunter.pose(N, { ...flat, x: FEET.x, z: FEET.z, y: FEET.y, yaw: FACING, ...sit(hunter, { seat: SEAT.y - FEET.y + 0.4, back: 0.44, wide: 0.15 }), bend: 17, hp: -9 }, 1, 'cut').look(N, 'tenang', 1, {}, 'cut');
  const HEAR = f(62), carve = whittle(hunter, f(-1), HEAR + 16, { every: 21, out: 12 }); carve.cuts.forEach((t) => t < HEAR && cue(t, 'raut kayu', 0.5));
  prop(stick, (t) => (t < f(-1) || t >= f(LEN) ? null : t < HEAR + 18 ? carve.wood(t) : { p: PUT.clone(), q: new T.Quaternion().setFromEuler(new T.Euler(0.2, 0.4, 1.5)) }));
  prop(knife, (t) => (t < f(-1) || t >= f(LEN) ? null : t < HEAR + 18 ? carve.knife(t) : { p: PUT.clone().add(v(0.05, 0.01, 0.06)), q: new T.Quaternion().setFromEuler(new T.Euler(0, 1.1, 1.57)) }));
  // Langkah kaki. Matanya dulu, baru kepalanya. Pisaunya berhenti, dan ia tidak kaget.
  hunter.gaze(HEAR, head(jack), 0.2, 5).gaze(HEAR + 7, head(jack), 0.9, 12).pose(HEAR + 6, { hp: 0, bend: 10 }, 14, 'soft').look(HEAR + 8, 'selidik.1', 12);
  for (const side of ['L', 'R'] as const) hunter.pin(side, HEAR + 14, HEAR + 34, () => PUT.clone().add(v(side === 'L' ? 0.02 : 0.06, 0.04, 0)), { in: 10, out: 10, by: 'palm' }).hand(HEAR + 22, side, 'buka', 8);
  const TAKE = HEAR + 44, lampGrip = () => LAMP0.clone().add(v(0, 0.36, 0));
  hunter.pin('L', TAKE - 14, TAKE + 5, lampGrip, { in: 13, out: 8, by: 'palm', along: () => v(1, 0, 0) }).hand(TAKE - 14, 'L', 'buka', 9).hand(TAKE - 2, 'L', 'genggam', 5).pose(TAKE - 14, { bend: 27, side: 7 }, 13, 'soft').pose(TAKE + 4, { side: 0 }, 14, 'soft').pose(TAKE + 40, { bend: 6, hp: 0 }, 20, 'soft');
  lampu.stand(f(-2), TAKE, LAMP0, 30).carry(TAKE, f(GIVE + 8), hunter, 'L');
  const up = getUp(hunter, TAKE + 5, { slow: 1.35 }), walk = travel(hunter, up.to - 3, gua.way([687.9, -0.25], H), { speed: 0.95, swing: 0, floor: gua.floor, turn: (() => { const a = gua.spot(...H), b = gua.spot(...J); return (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI; })(), swivel: 150, out: 8 });
  stage.footsteps(hunter, 'langkah tua', up.to, walk.to, 0.6); cue(TAKE, 'lampu besi', 0.8);
  // Lampunya naik ke muka orang itu, turun ke lehernya, ke botolnya, lalu turun.
  const RAISE = f(WHO - 28), spot = (t: number) => { const a = gua.at(H[0] - 0.33, H[1] - 0.42, 1.6), b = gua.at(H[0] - 0.36, H[1] - 0.42, 1.42), c = gua.at(H[0] - 0.3, H[1] - 0.4, 1.22); return a.lerp(b, ramp(f(NECK - 6), f(NECK + 14), t)).lerp(c, ramp(f(NECK + 24), f(ASK - 8), t)); };
  hunter.pin('L', RAISE, f(THINK + 20), spot, { in: 24, out: 26, along: () => v(0, 0, 1) }).look(f(WHO + 10), 'selidik.2', 12).look(f(NECK + 10), 'sadar.3', 12).look(f(ASK + 40), 'tenang', 18);
  hunter.gaze(f(NECK - 4), () => jack.part('chest', f(NECK), [0, 0.03, 0.12]), 0.8, 10).gaze(f(NECK + 28), () => jack.part('chest', f(NECK + 20), [0, -0.24, 0.14]), 0.75, 12).gaze(f(ASK + 4), head(jack), 0.95, 12);
  // Ia melihat botolnya sekali lagi, lalu orangnya. Tidak ada yang ditanyakannya.
  hunter.gaze(f(THINK + 6), () => jack.part('chest', f(NECK + 20), [0, -0.24, 0.14]), 0.7, 14).gaze(f(THINK + 34), head(jack), 0.95, 14).look(f(THINK + 30), 'sedih.1', 18).pose(f(THINK + 44), { hp: -7 }, 12, 'soft').pose(f(THINK + 58), { hp: 0 }, 14, 'soft');

  /* ───────── Jack ───────── */
  const [x, z] = gua.spot(678.6, 0.5); jack.pose(N, { ...flat, x, z, y: gua.floor(x, z), yaw: gua.yaw(678.6) }, 1, 'cut').look(N, 'takut.3', 1, plain, 'cut');
  const come = travel(jack, N, gua.way([681.5, 0.45], [684.2, 0.1], J), { speed: (t) => 2.1 - 1.1 * ramp(f(26), f(66), t), rolling: true, low: 0.36, sway: 2.2, swing: [0, 0.6], floor: gua.floor, turn: gua.yaw(686) - 6 });
  stage.footsteps(jack, 'langkah batu', f(0), come.to, 0.7); soaked(f(0), f(GO + 40), 0.5);
  const guard = (a: number, b: number) => { jack.pin('L', a, b, (t) => jack.part('chest', t, [0.02, -0.2, 0.205]), { space: 'world', in: 8, out: 14, by: 'palm' }).hand(a, 'L', 'genggam', 8, { roll: 30, flex: 10 }); bottle.grab(a + 6, b - 6, 'L', { off: [0, 0.085, 0.004] }); };
  guard(f(-14), come.to + 6);
  jack.gaze(f(4), () => FIRE.clone().add(v(0, 0.5, 0)), 0.9, 10).gaze(f(58), head(hunter), 0.85, 12);
  // Lututnya hampir tidak kuat: ia menumpu di pahanya sendiri dan menarik napas.
  const lean = come.to + 2, thigh = (i: 'L' | 'R') => () => { const s = i === 'L' ? 1 : -1, p = gua.at(J[0] + 0.13, J[1] + 0.12 * s, 0.64); return p; };
  jack.pose(lean, { bend: 38, hp: 16, hip: 0.9 }, 18, 'soft'); for (const i of ['L', 'R'] as const) jack.pin(i, lean + 3, f(WHO - 26), thigh(i), { in: 14, out: 18, by: 'palm' }).hand(lean + 3, i, 'santai', 10, { roll: 50, flex: 30 });
  jack.look(lean + 10, 'sedih.1', 14, plain).gaze(lean + 6, null, 0, 12).gaze(f(FACE + 26), head(hunter), 0.6, 12);
  // Cahayanya naik ke mukanya.
  jack.pose(f(WHO - 32), { bend: 5, hp: 0, hip: 0.975 }, 26, 'soft').look(f(WHO - 16), 'takut.3', 6, { ...plain, eyeOpen: 0.34, lidL: 0.5, lidR: 0.5 }).look(f(WHO + 8), 'takut.3', 16, plain).gaze(f(WHO - 20), head(hunter), 0.9, 12);
  jack.gaze(f(ASK - 6), head(hunter), 0.95, 8); say(f(ASK + 8), 'j_pinjam', { nod: 0.35 }); const word = (n: number) => on(f(ASK + 8), 'j_pinjam', n);
  jack.look(f(ASK + 2), 'sedih.1', 10, plain).gaze(word(2) - 3, () => lampu.flame(f(ASK + 40)).add(v(0, 0.2, 0)), 0.6, 8).gaze(word(4) - 2, head(hunter), 0.95, 9);
  // "Anak saya." Tangannya sudah di botol itu sebelum katanya keluar.
  guard(word(4) - 12, f(GIVE + 22)); jack.look(word(6), 'sedih.2', 12, plain).pose(word(4), { bend: 5, hp: 3 }, 16, 'soft');

  /* ───────── Lampunya pindah tangan ───────── */
  const mid = (t: number) => gua.at(686.62, 0.05, 1.05).lerp(gua.at(686.4, 0.06, 1.0), ramp(f(GIVE + 42), f(GIVE + 62), t)), across = gua.at(686.5, 1).sub(gua.at(686.5, 0)).setY(0).normalize().toArray() as [number, number, number];
  const pass = passOver(hunter, jack, { offer: f(GIVE), meet: f(GIVE + 36), give: f(GIVE + 52), at: mid, along: across, from: 'L', to: 'R' });
  lampu.at(f(GIVE + 8), f(GIVE + 58), mid, across, 12).carry(f(GIVE + 58), 1e6, jack, 'R', { ease: 9 }); cue(f(GIVE + 38), 'lampu besi', 0.6); void pass;
  say(f(GIVE + 6), 'h_bawa', { nod: 0.3 }); hunter.look(f(GIVE + 4), 'tenang', 10).pose(on(f(GIVE + 6), 'h_bawa', 1), { hr: 7, hp: 4 }, 12, 'soft').pose(on(f(GIVE + 6), 'h_bawa', 4) + 8, { hr: 0, hp: 0 }, 14, 'soft');
  jack.gaze(f(GIVE + 14), mid, 0.7, 10).look(f(GIVE + 40), 'sadar.3', 9).gaze(f(GIVE + 60), head(hunter), 0.95, 8).look(f(GIVE + 64), 'sedih.1', 10, { ...plain, mouthCurve: 0.25 }).pose(f(GIVE + 70), { hp: -24, bend: 16 }, 9, 'soft').pose(f(GIVE + 84), { hp: 0, bend: 4 }, 10, 'soft');
  const off = travel(jack, f(GIVE + 90), gua.way([686.7, -0.72], [688, -1.0], [691, -0.6], [696, 0], [700, 0]), { speed: (t) => 1.2 + 1.7 * ramp(f(GIVE + 96), f(GIVE + 130), t), low: 0.25, sway: 1.6, swing: [0, 0.7], floor: gua.floor, until: f(LEN) + 1 });
  stage.footsteps(jack, 'langkah batu', off.from, f(LEN), 0.7); jack.gaze(off.from, null, 0, 10);
  hunter.gaze(f(GO), head(jack), 0.95, 10); travel(hunter, f(GO + 14), [], { turn: gua.yaw(690) - 10, swivel: 110, swing: 0, floor: gua.floor, out: 8 });
  breathe(jack, f(-12), f(LEN) + 1, { rate: 32, deep: 1 }); breathe(hunter, f(-12), f(LEN), { rate: 13, deep: 0.4 }); cue(f(0), 'api unggun', 1);
});
{
  const s = show.find('kemah'), glow = show.find('cahaya'), a = glow.f(0) - 0.5, b = s.f(s.len) - 0.5, f = s.f, fire = () => FIRE.clone().add(v(0, 0.55, 0));
  mood.spans.push({ from: s.f(0) - 0.5, to: b, fill: 0.12, day: 0 }); shine.push({ from: s.f(0) - 0.5, to: b, k: 0.5 });
  // Apinya sudah terlihat dari tikungan, sebelum kemahnya.
  lamps.glow(a, b, { at: fire, color: 0xff9444, power: flicker(3.1, 5, 0.26), reach: 15, decay: 1 });
  lamps.glow(s.f(0) - 0.5, b, { at: lampu.flame, color: 0xffbd70, power: flicker(1.7, 2, 0.1), reach: 8, decay: 1 });
  lamps.fill(f(FACE), b, { color: 0xffcf9a, power: 0.16, reach: 5 });
}
