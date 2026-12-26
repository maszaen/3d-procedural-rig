/**
 * Semalam · 5. Benteng, tengah malam. Semua orang sibuk dengan urusannya sendiri. Jack menunggu, lari ke kaki menara di luar gerbang,
 * melempar batu, dan menyelinap di belakang punggung penjaganya. Satu jalur dari batu sampai ke pintu gudang, tanpa ada yang dipindah.
 */
import * as T from 'three';
import { waterBarrel } from 'rigmo/assets/westProps';
import { campfire, die, litWindow, logSeat } from 'rigmo/assets/campProps';
import { crate, stone } from 'rigmo/assets/handProps';
import { stool } from 'rigmo/assets/homeProps';
import { doing } from 'rigmo/sim/acting/doing';
import { single } from 'rigmo/sim/acting/framing';
import { breathe, stand } from 'rigmo/sim/acting/idle';
import { arc, flat, head } from 'rigmo/sim/acting/moves';
import type { Human } from 'rigmo/sim/acting/human';
import { sit } from 'rigmo/sim/acting/postures';
import { carryLantern, orderArms, shoulderArms } from 'rigmo/studio/acting/drill';
import { flicker } from 'rigmo/studio/acting/lamps';
import { doorstep } from './a_ketuk';
import { door, gate, inShot } from './gudang';
import { bunga, captain, cue, guard, Handover, jack, joker, lamps, leave, ORIGIN, porch, ramp, recruit, say, secs, sergeant, show, stage, towerL, towerR, v, veteran, wife } from './panggung';

/** Batu tempat Jack bersembunyi, api unggun dan peti dadunya, jendela barak, kuda kapten, dan tong air di luar pagar sebelah kanan. */
const ROCK = { x: 24.0, z: 59.34 }, FIRE = { x: 18.15, z: 12.55 }, TABLE = { x: 15.6, z: 13 }, PANE = { x: -3.56, y: 1.62, z: 18.6 }, HORSE = { x: 5.9, z: 4.1, yaw: -43 }, BARREL = { x: 35.6, z: 33.7 };
/** Penjaga gerbang: dari mulut gerbang ke kanan dan kembali. Di mulut gerbang ia selalu berhenti, menonton yang main dadu. */
const POST: [number, number] = [20.6, 32.5], FAR: [number, number] = [26.3, 34.1], PACE = 1.04;
/** Di bawah lantai menara kiri, di luar pagar, rapat ke kayunya. */
const UNDER: [number, number] = [15.9, 31.74];
const TOP = 5.8, SEAT = 0.4, HIGH = 0.46;

/** Api lentera penjaga gerbang, untuk lampunya. */
let flame = (_t: number) => v(0, 0, 0);
/** Frame yang dipakai benda dan cahaya di bawah: kapan bayangan orang lewat di jendela, kapan kudanya terusik. */
const when = { window: 0, snort: 0, who: 0, calm: 0, latch: 0, cross: 0, faces: [] as Array<[number, number]> };
export const thief = { t: 0 };
const jam = (n: number) => show.find('ngendap').f(n);
show.scene('ngendap', (f) => {
  leave(f(-0.5), captain, sergeant, wife, bunga);
  door.to(f(-1), 0, 0.01, 'cut');
  const rel = (t: number) => t - f(0);

  /* ───────── Penjaga gerbang, dan hitungannya ───────── */
  guard.pose(f(-0.5), { ...flat, x: 23.2, z: 33.2, y: 0, yaw: 74, L: [0.24, -0.86, 0.16] }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1);
  shoulderArms(stage, guard, f(-0.5), 1e6);
  flame = carryLantern(stage, guard, 'L', f(-0.5), 1e6).flame;
  const g = doing(stage, guard, f(-0.5), { steps: 'bot tanah', loud: 0.35 }), beat = { speed: PACE, swing: 0, eyes: null } as const;
  g.go([[23.2, 33.2], FAR], { ...beat, rolling: true }).face(-100, { swivel: 150 }).go([POST], { ...beat, turn: 180 }).wait(10);
  // Satu putaran penuh = sepuluh hitungan Jack.
  const ONE = Math.round(rel(g.t)) - 6, LAMP = ONE + 148, TEN = ONE + 268, BACKS = ONE + 350, RUN = ONE + 372;
  g.go([FAR], beat).face(-100, { swivel: 150 }).go([POST], { ...beat, turn: 180 });
  const home1 = g.t;
  // Di mulut gerbang ia menonton dadu itu. Kesal karena tidak ikut main.
  const envy = (t: number) => guard.gaze(t, () => v(TABLE.x, 0.9, TABLE.z), 0.7, 12).look(t + 4, 'bosan.4', 12).pose(t + 6, { side: 2.5, ox: 0.02, hr: -5 }, 20, 'soft').look(t + 44, 'polos.2', 12).pose(t + 56, { side: 0, ox: 0, hr: 0 }, 16, 'soft').gaze(t + 62, null, 0, 12).look(t + 60, 'bosan.1', 12);
  envy(home1);
  g.until(f(RUN + 70)).go([FAR], beat).face(-100, { swivel: 150 }).go([POST], { ...beat, turn: 180 });
  const back = g.t; envy(back);

  /* ───────── Jack ───────── */
  // Di balik batu: jongkok, satu tangan di batunya, hanya matanya yang bergerak.
  jack.pose(f(-0.5), { ...flat, ...ROCK, y: 0, yaw: 188, hip: 0.62, bend: 20, hp: 6, side: 9, ox: 0.1, stance: 0.13, stag: 0.18, L: [0.04, -0.62, 0.44], R: [0.1, -0.4, 0.62], le: -20 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, { sweat: 0 }, 'cut').gaze(f(-0.5), head(guard), 0.7, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  const DICE = 100, TOWER = 178, knee = (s: number) => (t: number) => stage.inSet(jack.part('pelvis', t, [0.1 * s, -0.02, 0.33]));
  jack.pin('R', f(-0.5), f(DICE - 6), [24.12, 1.0, 58.72], { in: 0, out: 6, by: 'palm' }).hand(f(-0.5), 'R', 'buka', 1, { flex: -48, spread: 4 }, 'cut').pin('L', f(-0.5), f(RUN - 6), knee(1), { in: 0, out: 12, by: 'palm' }).pin('R', f(DICE + 2), f(RUN - 6), knee(-1), { in: 8, out: 12, by: 'palm' }).hand(f(DICE), 'R', 'santai', 10);
  jack.pose(f(22), { hip: 0.67, bend: 16 }, 34, 'soft').gaze(f(56), () => v(TABLE.x, 1, TABLE.z), 0.7, 16).gaze(f(90), () => v(15.6, 7.2, 30), 0.7, 16);
  jack.pose(f(ONE - 10), { hip: 0.64, bend: 20, hp: 4 }, 12, 'soft').gaze(f(ONE - 10), head(guard), 0.7, 8).look(f(ONE - 4), 'takut.3', 8, { sweat: 0.2, mouthCurve: -0.35 });
  say(f(ONE + 6), 'j_hitung1', { nod: 0.22 }); say(f(LAMP + 4), 'j_hitung2', { nod: 0.2 }); say(f(TEN + 26), 'j_hitung3', { nod: 0.25 });
  jack.look(f(TEN - 4), 'takut.3', 10, { sweat: 0.4 }).look(f(BACKS - 8), 'kesal.1', 10, { mouthOpen: 0, sweat: 0.4 }).pose(f(RUN - 16), { hip: 0.56, bend: 30, stag: 0.26 }, 12, 'soft');
  // Tiga punggung sekaligus. Ia lari merunduk ke kaki menara, tepat di bawah orang yang menontonnya ke arah lain.
  const j = doing(stage, jack, f(RUN), { steps: 'lari tanah', loud: 0.45 });
  j.go([[23.0, 57.8], [21.2, 53.5], [18.6, 45], [17.5, 36.5], [16.75, 33.2], UNDER], { stance: (t) => (t > f(RUN + 172) ? 'stand' : 'crouch'), speed: (t) => (t > f(RUN + 158) ? 2.4 : 5.0), swing: 0.8, turn: 6, swivel: 330, eyes: () => v(17, 1, 32) });
  jack.look(f(RUN + 6), 'kesal.1', 8, { mouthOpen: 0, sweat: 0.6 });
  const hide = j.t;
  // Punggungnya rapat ke kayu pagar. Di atasnya papan berderit.
  jack.pose(hide - 2, { bend: -3, hp: -4, L: [0.3, -0.9, -0.2], R: [0.3, -0.9, -0.2] }, 12, 'soft').hand(hide - 2, 'A', 'buka', 10, { roll: 70, flex: -30, spread: 4 }).look(hide - 4, 'takut.1', 8, { sweat: 0.7 }).gaze(hide - 6, () => v(15.9, 1.2, 40), 0.4, 9);
  cue(hide + 26, 'papan menara', 0.8); jack.gaze(hide + 30, () => v(15.7, TOP, 31.2), 0.75, 7).look(hide + 31, 'sadar.3', 6, { sweat: 0.7 }).gaze(hide + 62, head(guard), 0.9, 11).look(hide + 64, 'takut.3', 9, { sweat: 0.6 });
  // Penjaganya balik lagi, lenteranya makin dekat. Lewat situ tidak mungkin. Lalu matanya jatuh ke batu di dekat botnya.
  const STONE = v(16.42, 0.026, 32.26), PEER = hide + 74, SEEN = PEER + 74;
  jack.gaze(SEEN - 14, () => STONE, 0.75, 9).look(SEEN - 8, 'sadar.3', 8, { sweat: 0.5 }).pose(SEEN - 6, { bend: 0, hp: 0, A: [0.091, -0.989, 0.036] }, 10, 'soft').hand(SEEN - 6, 'A', 'santai', 10);
  j.until(SEEN + 4).face(40, { swing: 0.4 }).pick(STONE, { hand: 'L', slow: 1.4 });
  const grab = j.when.grab;
  // Menunggu sampai ia berhenti di mulut gerbang dan memunggunginya.
  jack.gaze(j.t - 6, head(guard), 0.8, 10).look(j.t, 'kesal.1', 10, { mouthOpen: 0, sweat: 0.5 }).pin('L', j.t - 4, Math.max(j.t + 8, back - 8), (t) => stage.inSet(jack.part('chest', t, [0.07, -0.21, 0.31])), { in: 12, out: 10, by: 'pinch' });
  j.until(Math.max(j.t + 6, back - 26)).go([[16.75, 33.45]], { stance: 'sneak', speed: 0.9, swing: [0, 0.4], steps: 'langkah endap', loud: 0.3, eyes: head(guard) });
  const THROW = Math.max(j.t + 4, back + 16), AIM = v(BARREL.x - 0.3, 0.62, BARREL.z);
  j.until(THROW).toss(AIM, { hand: 'L', power: 1 });
  const release = j.when.release, hit = release + 38, slip = hit + 128;
  jack.look(THROW, 'kesal.1', 6, { mouthOpen: 0 }).look(release + 6, 'takut.3', 8, { sweat: 0.6 });
  j.wait(-6).go([[16.55, 32.75]], { stance: 'crouch', speed: 1.6, swing: 0.4, steps: 'langkah endap', loud: 0.3, turn: 60, eyes: head(guard) });
  const pebble = new Handover(() => { const o = stone(9); o.scale.setScalar(0.17); const w = new T.Group(); w.add(o); return w; }), hand = (t: number) => ({ p: jack.part('Ltip', t, [0, -0.012, 0.004]) });
  pebble.give(f(-1), grab, () => ({ p: stage.world(STONE) })); pebble.give(grab, release, hand);
  const from0 = stage.inSet(jack.part('Ltip', release)), fly = arc(from0, AIM, release, hit, 3.6);
  pebble.give(release, hit, (t) => ({ p: stage.world(fly(t)), q: new T.Quaternion().setFromEuler(new T.Euler(t * 0.9, t * 0.5, 0)) }));
  pebble.give(hit, hit + 9, (t) => { const u = (t - hit) / 9; return { p: stage.world(v(AIM.x - 0.3 * u, 0.03 + (AIM.y - 0.03) * (1 - u * u), AIM.z + 0.12 * u)) }; });
  pebble.give(hit + 9, 1e6, () => ({ p: stage.world(v(AIM.x - 0.3, 0.03, AIM.z + 0.12)) }));
  cue(hit, 'batu tong', 1);

  /* ───────── Penjaganya mengecek, santai ───────── */
  const clack = () => v(BARREL.x, 1.0, BARREL.z);
  guard.gaze(hit + 4, clack, 0.95, 6).look(hit + 5, 'bingung.2', 6); say(hit + 14, 'p_apa', { nod: 0.3 });
  g.until(hit + 20).face(94, { swivel: 140, swing: 0 }).wait(6);
  // Lenteranya diangkat, lalu ia jalan ke sana seperti orang yang tidak punya urusan lain.
  const lift = g.t; guard.pose(lift, { L: [0.26, 0.0, 0.62] }, 16, 'soft').look(lift + 6, 'bosan.2', 12).pose(lift + 60, { L: [0.24, -0.62, 0.4] }, 24, 'soft');
  g.go([[27, 34.0], [BARREL.x - 1.15, BARREL.z + 0.55]], { speed: PACE, swing: 0, sway: 1.6, turn: 112, eyes: clack });
  const there = g.t;
  guard.pose(there - 14, { L: [0.18, 0.1, 0.66] }, 16, 'soft').pose(there + 4, { bend: 26, twist: 10 }, 16, 'soft').gaze(there - 4, () => v(BARREL.x + 0.3, 0.2, BARREL.z - 0.5), 0.8, 10).look(there + 2, 'selidik.1', 9).gaze(there + 30, () => v(BARREL.x - 0.3, 0.1, BARREL.z + 0.4), 0.7, 11).pose(there + 48, { bend: 0, twist: 0, L: [0.24, -0.8, 0.22] }, 18, 'soft').look(there + 46, 'bosan.4', 9);
  say(there + 50, 'p_kucing', { nod: 0.3 }); guard.pose(there + 54, { hr: 6 }, 12, 'soft').pose(there + 78, { hr: 0 }, 14, 'soft').gaze(there + 60, null, 0, 14);

  /* ───────── Masuk lewat bayangan pagar ───────── */
  jack.gaze(hit + 6, head(guard), 0.9, 8).look(hit + 60, 'sadar.3', 9, { sweat: 0.4 });
  j.until(slip).go([[17.75, 32.95], [18.15, 31.3], [17.7, 29.5], [16.3, 28.4], [10, 28.05], [3, 27.3], [-2.4, 26.0], [-4.35, 24.1]], { stance: 'crouch', speed: 3.5, swing: 0.7, turn: 170, eyes: null, loud: 0.3 });
  jack.look(slip + 4, 'kesal.1', 8, { mouthOpen: 0, sweat: 0.6 }).gaze(slip + 30, () => v(TABLE.x, 1, TABLE.z), 0.6, 12).gaze(slip + 74, null, 0, 12);
  // Di sudut barak ia menengok ke belakang: lentera itu masih jauh di kanan.
  const corner = j.t; jack.gaze(corner - 4, () => v(30, 1.4, 33), 0.9, 10).look(corner, 'takut.3', 9, { sweat: 0.6 }).gaze(corner + 34, () => v(-4.6, 1.2, 8), 0.5, 11);
  const CHECK = Math.max(corner - 60, there - 26), ALLEY = CHECK + 104;
  // Gang di samping barak. Di bawah jendela yang menyala ia jongkok.
  j.until(Math.max(corner + 40, ALLEY - 34));
  const alley = j.t, low = (t: number) => t > alley + 44 && t < alley + 112;
  j.go([[-4.65, 22], [-4.7, 13], [-4.45, 9.3]], { stance: (t) => (low(t) ? 'crouch' : 'sneak'), speed: (t) => (low(t) ? 1.7 : 1.9), swing: 0.7, steps: 'langkah endap', loud: 0.45, turn: 140, eyes: null });
  jack.gaze(alley + 26, () => v(PANE.x, PANE.y, PANE.z), 0.6, 10).gaze(alley + 70, () => v(-4.6, 1.0, 8), 0.4, 12);
  when.window = alley + 48;
  // Lewat belakang barak sampai ke sudut yang menghadap gudang.
  const north = j.wait(8).t, WALL = { x: 4.02, z: 8.62 };
  j.go([[-3.4, 8.2], [2.8, 8.15], [WALL.x, WALL.z]], { stance: (t) => (t > north + 22 && t < north + 92 ? 'crouch' : 'sneak'), speed: 1.75, swing: 0.6, turn: 86, steps: 'langkah endap', loud: 0.4, eyes: null });
  jack.gaze(north + 24, () => v(5.4, 1.2, 6), 0.4, 12);
  const at0 = j.t, PEEK = Math.round(rel(north)) + 44;
  // Mengintip, menarik diri, menunggu mereka tertawa.
  jack.pin('R', at0 - 4, at0 + 74, [4.5, 1.2, 8.98], { in: 10, out: 12, by: 'palm' }).hand(at0 - 4, 'R', 'buka', 9, { flex: -30, roll: -40, spread: 5 }).pose(at0 + 2, { side: -8, bend: 9 }, 14, 'soft').gaze(at0 + 4, head(recruit), 0.8, 9).look(at0 + 14, 'sadar.3', 6, { sweat: 0.6 }).pose(at0 + 26, { side: 5, bend: 2 }, 7, 'soft').look(at0 + 32, 'takut.1', 6, { sweat: 0.7 }).gaze(at0 + 34, () => v(6.4, 1.7, 5), 0.5, 8).pose(at0 + 56, { side: -6, bend: 10 }, 13, 'soft').gaze(at0 + 56, head(recruit), 0.8, 9).look(at0 + 60, 'kesal.1', 9, { mouthOpen: 0 });
  const CROSS = Math.round(rel(at0)) + 66, go1 = f(CROSS + 80);
  when.cross = f(CROSS);
  // Menyeberangi tempat terbuka, di belakang mereka yang sedang tertawa.
  jack.pose(go1 - 8, { side: 0 }, 10, 'soft');
  j.until(go1).go([[4.5, 7.3], [4.82, 5.06]], { stance: 'sneak', speed: 1.15, swing: 0.7, turn: 118, steps: 'langkah endap', loud: 0.35, eyes: () => v(4, 1.3, 3) });
  jack.gaze(go1 + 30, head(recruit), 0.8, 12).gaze(j.t - 34, () => v(3, 1.2, 1.4), 0.5, 10);
  // Kudanya mendengus. Tangannya di moncongnya, muka mereka berdekatan.
  const snort = j.t - 6, MUZZLE = Math.round(rel(snort)) - 8, WHO = MUZZLE + 82, CALM = WHO + 148, nose = (t: number) => v(5.23, 1.42 + 0.01 * Math.sin(t * 0.13), 4.83);
  when.snort = snort; when.who = f(WHO); when.calm = f(CALM);
  cue(snort, 'dengus kuda', 1); cue(f(CALM + 16), 'kuda tenang', 0.8);
  jack.gaze(f(MUZZLE + 10), nose, 0.8, 4).look(f(MUZZLE + 10), 'sadar.3', 4, { sweat: 0.7 }).pin('L', f(MUZZLE + 9), f(CALM + 44), (t) => { const s = stage.inSet(jack.part('chest', t, [0.15, -0.02, 0])); return s.clone().add(nose(t).add(v(-0.02, 0.09, -0.03)).sub(s).clampLength(0, 0.56)); }, { in: 14, out: 16, by: 'palm' }).pin('R', f(MUZZLE + 12), f(CALM + 40), (t) => nose(t).add(v(-0.02, -0.14, -0.07)), { in: 14, out: 16, by: 'palm' }).hand(f(MUZZLE + 11), 'L', 'buka', 8, { spread: 2, roll: 97, flex: 37, dev: -15 }).hand(f(MUZZLE + 13), 'R', 'buka', 8, { spread: 2, roll: 118, flex: -56, dev: 8 }).pose(f(MUZZLE + 11), { le: -57, re: -110 }, 9, 'soft');
  jack.pose(f(MUZZLE + 13), { bend: 9 }, 9, 'soft'); say(f(MUZZLE + 24), 'j_ssst', { nod: 0.2 });
  jack.look(f(MUZZLE + 20), 'takut.1', 6, { sweat: 0.7 }).gaze(f(MUZZLE + 62), head(recruit), 0.6, 8).look(f(MUZZLE + 64), 'takut.3', 6, { sweat: 0.9 });
  // Baru sesudah mereka tertawa lagi napasnya keluar.
  jack.look(f(CALM + 6), 'lega.1', 12, { eyeOpen: 0.9, lidL: 0.8, lidR: 0.8, sweat: 0.5 }).gaze(f(CALM + 4), nose, 0.9, 10).pose(f(CALM + 6), { bend: 13, hp: -6 }, 16, 'soft').pose(f(CALM + 42), { le: 0, re: 0, bend: 0, hp: 0 }, 12, 'soft').hand(f(CALM + 42), 'A', 'santai', 12).look(f(CALM + 34), 'kesal.1', 10, { mouthOpen: 0 }).gaze(f(CALM + 40), () => v(2.9, 1.2, 1.2), 0.8, 10);

  /* ───────── Pintu gudang: ditarik pelan, masuk, dan ditutup lagi dari dalam ───────── */
  const knob = gate.stand('pull').at;
  j.until(f(CALM + 50)).go([[4.3, 3.3], knob], { stance: 'sneak', speed: 1.1, swing: 0.6, turn: -90, steps: 'langkah endap', loud: 0.35, eyes: () => v(2.8, 1.1, 1.3) });
  jack.gaze(j.t - 2, head(recruit), 0.95, 9).look(j.t, 'takut.3', 8, { sweat: 0.4 });
  j.wait(24).pull(gate, { slow: 1.9, to: [[2.3, 1.0], [2.08, 1.14]], walk: { stance: 'sneak', floor: doorstep, turn: -84 } });
  stage.footsteps(jack, 'langkah endap', j.when.open, j.t, 0.3);
  jack.look(j.when.open - 6, 'kesal.1', 8, { mouthOpen: 0, sweat: 0.4 });
  cue(j.when.open - 3, 'gerendel', 0.5); cue(j.when.open + 1, 'pintu pelan', 0.8);
  thief.t = j.t; when.latch = j.when.open;
  const LEN = Math.round(rel(j.when.open)) + 30;
  breathe(jack, f(-12), f(LEN), { rate: 30, deep: 0.6 });

  /* ───────── Menara: yang kiri bersandar ke pagarnya dan memunggungi jalan. Yang kanan menghadap ngarai di timur. ───────── */
  const belt = (x: number) => (t: number) => stage.inSet(towerL.part('pelvis', t, [0.115 * x, 0.07, 0.135])), yard = () => v(TABLE.x + 1, 2.5, TABLE.z);
  towerL.pose(f(-0.5), { ...flat, x: 15.75, z: 32.16, y: TOP, yaw: 180, bend: -7, hp: 9, stance: 0.12 }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), yard, 0.6, 0.1).hand(f(-0.5), 'A', 'santai', 1, { roll: 40 }, 'cut');
  for (const [side, x] of [['L', 1], ['R', -1]] as const) towerL.pin(side, f(-0.5), f(TOWER + 8), belt(x), { in: 0, out: 10, by: 'palm' }).pin(side, f(TOWER + 74), 1e6, belt(x), { in: 14, out: 0, by: 'palm' });
  // Menggeliat: kedua lengannya terangkat tinggi, menguap lebar, lalu bersandar lagi.
  towerL.pose(f(TOWER + 8), { L: [0.42, 0.78, -0.12], R: [0.38, 0.8, -0.05], bend: -11, hp: -8 }, 20, 'soft').hand(f(TOWER + 10), 'A', 'kepal', 12).look(f(TOWER + 14), 'teriak.1', 14, { eyeOpen: 0.05, lidL: 0, lidR: 0, mouthOpen: 0.8 }).tremble(f(TOWER + 28), f(TOWER + 52), 0.5, 7).look(f(TOWER + 58), 'bosan.1', 12).pose(f(TOWER + 58), { L: [0.3, -0.6, -0.3], R: [0.3, -0.6, -0.3], bend: -7, hp: 9 }, 18, 'soft').hand(f(TOWER + 62), 'A', 'santai', 12, { roll: 40 });
  // Sesuatu terdengar di belakangnya. Kepalanya baru menoleh separuh waktu di bawah ada yang tertawa.
  const INSIDE = RUN + 82, almost = f(INSIDE + 10);
  towerL.gaze(almost, () => v(8, TOP + 1.3, 33), 0.75, 12).look(almost + 4, 'bingung.2', 8).gaze(almost + 27, yard, 0.6, 8).look(almost + 31, 'senang.5', 8).kick(almost + 34, 'bend', 4, 2, 9).look(almost + 70, 'bosan.1', 16);
  towerL.pose(hide + 16, { ox: 0.06 }, 16, 'soft');
  towerR.pose(f(-0.5), { ...flat, x: 26.3, z: 30.6, y: TOP, yaw: 104 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), () => v(70, 9, 20), 0.5, 0.1);
  orderArms(stage, towerR, f(-0.5), 1e6);
  stand(towerR, f(2), f(LEN) - 2, { at: [null, () => v(70, 9, 20)], every: 70, amp: 0.7, hands: 'L' });
  porch.pose(f(-0.5), { ...flat, x: 23.2, z: -12.6, y: 0, yaw: 100 }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1);
  orderArms(stage, porch, f(-0.5), 1e6); stand(porch, f(2), f(LEN) - 2, { every: 80, amp: 0.6, hands: 'L' });

  /* ───────── Tiga orang dan dua dadu. Tidak ada yang menghadap gerbang. ───────── */
  const seat = (h: Human, x: number, z: number, yaw: number) => { const a = (yaw * Math.PI) / 180; return { ...flat, x: x + Math.sin(a) * 0.3, z: z + Math.cos(a) * 0.3, y: 0, yaw, ...sit(h, { seat: SEAT, back: 0.3, wide: 0.13 }), bend: 17, hp: -4, L: [0.24, -0.52, 0.5], R: [0.22, -0.5, 0.52] }; };
  recruit.pose(f(-0.5), seat(recruit, 16.58, 12.98, -90) as never, 1, 'cut').look(f(-0.5), 'polos.1', 1, {}, 'cut').gaze(f(-0.5), () => v(TABLE.x, HIGH, TABLE.z), 0.7, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  veteran.pose(f(-0.5), { ...seat(veteran, 15.62, 14.02, 180), hp: 7, bend: 22 } as never, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), () => v(TABLE.x, HIGH, TABLE.z), 0.7, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  joker.pose(f(-0.5), seat(joker, 14.58, 12.86, 86) as never, 1, 'cut').look(f(-0.5), 'senang.1', 1, {}, 'cut').gaze(f(-0.5), () => v(TABLE.x, HIGH, TABLE.z), 0.7, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  /** Giliran melempar: ambil dadunya, kocok, lempar, semua mencondong, lalu tertawa atau menggerutu. Tawa di `CROSS` memberi Jack jalan. */
  const three = [recruit, veteran, joker], turns: Array<[number, Human, number]> = [[WHO + 132, recruit, 0]];
  for (let n = CROSS, k = 0; n > -130; n -= 186, k++) turns.unshift([n, [recruit, joker, veteran][k % 3], k % 2 ? 0 : 1]);
  // Tawa yang menarik kembali kepala orang di menara.
  const loudest = turns.reduce((a, q) => (Math.abs(q[0] + 80 - (INSIDE + 36)) < Math.abs(a[0] + 80 - (INSIDE + 36)) ? q : a)), shift = INSIDE + 36 - (loudest[0] + 80); loudest[0] += Math.max(-28, Math.min(28, shift));
  const near2 = (k: number) => { const h = turns[k + 1]?.[1] ?? veteran, d = v(h.get('x', f(0)) - TABLE.x, 0, h.get('z', f(0)) - TABLE.z).normalize(); return d.multiplyScalar(0.17); };
  const land = (i: number, k: number) => v(TABLE.x - 0.04 + 0.08 * i + 0.03 * Math.sin(k * 2.1 + i), HIGH + 0.013, TABLE.z + 0.05 * Math.cos(k * 1.7 + i * 2)).add(near2(k));
  const spin = (k: number, i: number, u: number) => new T.Quaternion().setFromEuler(new T.Euler((Math.PI / 2) * (k + i) + (1 - u) * 13, (k * 0.7 + i) + (1 - u) * 7, (Math.PI / 2) * (k * 2 + i) + (1 - u) * 9));
  const dice = [0, 1].map(() => new Handover(die));
  turns.forEach(([n, h, win], k) => {
    const pick = f(n), shake = pick + 16, go = pick + 58, next = turns[k + 1] ? f(turns[k + 1][0]) + 8 : f(LEN) + 200, cup = (t: number) => stage.inSet(h.part('chest', t, [-0.13, -0.16, 0.34])).add(v(0, 0.035 * Math.sin((t - shake) * 1.55), 0));
    h.pose(pick - 10, { bend: 52, twist: 20, oz: sit(h, { seat: SEAT, back: 0.3 }).oz! + 0.1, hp: -8 }, 15, 'soft').pose(pick + 11, { bend: 18, twist: 0, oz: sit(h, { seat: SEAT, back: 0.3 }).oz!, hp: 0 }, 16, 'soft');
    h.pin('R', pick, go + 7, (t) => { const a = land(0, k - 1).lerp(land(1, k - 1), 0.5).add(v(0, 0.03, 0)), b = land(0, k).add(v(0, 0.14, 0)); const p = a.lerp(cup(t), ramp(pick + 8, pick + 22, t)).lerp(b, ramp(go - 6, go + 2, t)), s = stage.inSet(h.part('chest', t, [-0.151, -0.02, 0])); return s.clone().add(p.sub(s).clampLength(0, 0.54)); }, { in: 8, out: 14, by: 'palm' }).hand(pick, 'R', 'cengkeram', 8, { flex: 10 }).hand(pick + 9, 'R', 'kepal', 6).hand(go - 1, 'R', 'buka', 4, { spread: 6 }).hand(go + 12, 'R', 'santai', 10);
    dice.forEach((d, i) => {
      d.give(pick + 8, go, (t) => ({ p: h.part('R', t, [0, -0.02, 0.02 * i]), q: spin(k, i, 0) }));
      d.give(go, next, (t) => { const u = Math.min(1, (t - go) / (15 + 4 * i)), a = stage.inSet(h.part('R', go)), hop = Math.abs(Math.sin(Math.PI * u * 2.5)) * 0.07 * (1 - u) ** 1.5; return { p: stage.world(a.lerp(land(i, k), 1 - (1 - u) ** 2).setY(T.MathUtils.lerp(a.y, land(i, k).y, Math.min(1, u * 2.6)) + hop)), q: spin(k, i, 1 - (1 - u) ** 2) }; });
    });
    cue(shake, 'dadu kocok', 0.7); cue(go + 3, 'dadu jatuh', 0.8);
    for (const [i, p] of three.entries()) {
      (p === h ? p.gaze(shake + i * 3, () => land(0, k).add(v(0, 0.3, 0)), 0.5, 9) : p.gaze(shake + i * 3, head(h), 0.5, 9)).gaze(go - 4 + i, () => land(0, k), 0.8, 7).pose(go - 2 + i * 2, { bend: 25, hp: 2 }, 11, 'soft').pose(go + 34 + i * 5, { bend: 16 - 3 * i, hp: -2 }, 16, 'soft');
      const glad = win ? p === h : p !== h;
      p.look(go + 20 + i * 2, glad ? 'tawa.1' : 'kesal.2', 6).look(go + 62 + i * 7, ['tenang', 'bosan.4', 'senang.1'][i], 12);
      if (glad) for (let q = 0; q < 4; q++) p.kick(go + 24 + q * 8 + i * 3, 'bend', -4, 1.3, 9);
      p.gaze(go + 40 + i * 4, head(three[(i + 1) % 3]), 0.6, 10);
    }
    cue(go + 22, 'tawa prajurit', win ? 0.9 : 0.6);
  });
  // Kuda mendengus. Hanya rekrut yang menghadap ke sana.
  const near = head(jack);
  recruit.gaze(f(MUZZLE + 16), near, 0.9, 6).look(f(MUZZLE + 18), 'selidik.1', 7).pose(f(WHO + 2), { hip: 0.72, bend: 26, oz: -0.16 }, 14, 'soft').look(f(WHO + 6), 'selidik.2', 7);
  say(f(WHO + 22), 'p_siapa', { nod: 0.4 }); say(f(WHO + 58), 'p_kuda', { nod: 0.2 }); say(f(WHO + 96), 'p_giliran', { nod: 0.4 });
  recruit.pin('L', f(WHO + 10), f(WHO + 78), (t) => stage.inSet(recruit.part('head', t, [0.1, 0.1, 0.24])), { in: 10, out: 14, by: 'palm' }).hand(f(WHO + 8), 'L', 'rata', 8, { roll: -20, flex: 10 });
  veteran.gaze(f(MUZZLE + 40), () => v(TABLE.x, HIGH, TABLE.z), 0.6, 8).look(f(WHO + 40), 'bosan.4', 8).gaze(f(WHO + 90), head(recruit), 0.7, 10).look(f(WHO + 92), 'bosan.1', 8);
  joker.gaze(f(WHO + 34), near, 0.7, 10).look(f(WHO + 36), 'bingung.1', 8).look(f(WHO + 74), 'tawa.2', 7).gaze(f(WHO + 76), head(veteran), 0.7, 9);
  recruit.look(f(WHO + 74), 'bingung.3', 9).pose(f(WHO + 84), { hip: sit(recruit, { seat: SEAT, back: 0.3 }).hip, oz: sit(recruit, { seat: SEAT, back: 0.3 }).oz, bend: 17 }, 14, 'soft').gaze(f(WHO + 100), () => land(0, 9), 0.7, 9).look(f(WHO + 104), 'malu.1', 9);
  for (const h of three) breathe(h, f(-12), f(LEN), { rate: 16, deep: 0.35 });
  cue(f(2), 'malam benteng', 0.7); cue(f(DICE), 'api unggun', 0.35); cue(slip - 8, 'api unggun', 0.5); cue(f(CROSS), 'api unggun', 0.9); cue(f(WHO), 'api unggun', 0.6);

  /* ───────── Kamera ───────── */
  const R = (t: number) => Math.round(rel(t)), SLIP = R(slip) - 10, SHADE = SLIP + 96, LOOK = R(hide) - 34, N = R(north);
  const follow = (dy: number, a = v(0, 0, 0)) => (t: number) => jack.headAt(t).add(v(a.x, dy, a.z));
  when.faces = [[ONE, LAMP], [TEN, BACKS], [LOOK, R(THROW)], [R(ALLEY), N], [PEEK, CROSS], [MUZZLE, WHO], [CALM, LEN]].map(([a, b]) => [f(a), f(b)]);
  return { len: LEN, setups: [
    { f: 0, name: 'the fort', fstop: 8, shake: 0.003, cam: [{ f: 0, eye: [25.7, 1.62, 62.7], at: [20.4, 2.9, 31], mm: 30, via: 'line' }, { f: DICE, eye: [25.5, 1.62, 62.2] }] },
    { f: DICE, name: 'dice', fstop: 4, shake: 0.002, cam: [{ f: DICE, eye: [22.9, 1.4, 59.2], at: [15.75, 0.95, 13.2], mm: 300 }] },
    { f: TOWER, name: 'tower', fstop: 4, shake: 0.002, cam: [{ f: TOWER, eye: [22.9, 1.4, 59.2], at: [15.75, 7.15, 32], mm: 290 }] },
    { f: ONE, name: 'counting', fstop: 2.8, shake: 0.004, cam: [{ ...single(jack, jam, ONE + 20, { f: ONE, size: 'close', from: 30, mm: 62, x: 0.14 }), via: 'line' }, single(jack, jam, ONE + 20, { f: LAMP, size: 'close', from: 30, mm: 62, x: 0.14, tight: 1.06 })] },
    { f: LAMP, name: 'lantern', fstop: 3.2, shake: 0, cam: [{ f: LAMP, eye: [24.7, 0.5, 38.2], at: [25.7, 1.15, 34.1], mm: 34 }] },
    { f: TEN, name: 'ten', fstop: 2.2, shake: 0.004, cam: [{ ...single(jack, jam, TEN + 20, { f: TEN, size: 'face', from: 30, mm: 78, x: 0.1 }), via: 'line' }, single(jack, jam, TEN + 20, { f: BACKS, size: 'face', from: 30, mm: 78, x: 0.1, tight: 1.05 })] },
    { f: BACKS, name: 'all backs turned', fstop: 8, shake: 0.003, cam: [{ f: BACKS, eye: [26.2, 1.75, 62.4], at: (t) => follow(-0.25)(t).lerp(v(17.6, 3.2, 31), 0.55), mm: 42 }] },
    { f: INSIDE, name: 'in the tower', fstop: 3.2, shake: 0.003, cam: [{ f: INSIDE, eye: [14.7, 7.32, 29.75], at: [15.62, 7.2, 32], mm: 36 }] },
    { f: LOOK, name: 'under the tower', fstop: 3.5, shake: 0.003, cam: [{ f: LOOK, eye: [18.45, 1.3, 36.2], at: (t) => v(16.3, 1.15, 32.0).lerp(follow(-0.24)(t), ramp(hide - 16, hide + 10, t)), mm: 46, via: 'line' }, { f: R(PEER), eye: [18.3, 1.3, 35.9], mm: 50 }] },
    { f: R(PEER), name: 'the way in', fstop: 4, shake: 0.003, cam: [{ f: R(PEER), eye: [14.95, 2.0, 31.25], at: [24, 1.0, 35.0], mm: 33, focus: head(guard) }] },
    { f: R(SEEN) - 6, name: 'stone', fstop: 3.2, shake: 0.003, cam: [{ f: R(SEEN) - 6, eye: [17.75, 0.72, 34.35], at: (t) => v(16.3, 0.9, 32.0).lerp(v(16.35, 0.42, 32.2), ramp(grab - 20, grab - 4, t)).lerp(follow(-0.28)(t), ramp(grab + 6, grab + 26, t)), mm: 36 }] },
    { f: R(back) - 34, name: 'his back', fstop: 4, shake: 0.003, cam: [{ f: R(back) - 34, eye: [14.9, 1.75, 34.9], at: [19.6, 1.15, 32.6], mm: 32 }] },
    { f: R(hit) - 6, name: 'what was that', fstop: 3.2, shake: 0.002, cam: [{ f: R(hit) - 6, eye: [22.7, 1.42, 34.9], at: (t) => guard.headAt(t).add(v(0.1, -0.24, 0)), mm: 40 }] },
    { f: SLIP, name: 'slips in', fstop: 5.6, shake: 0.002, cam: [{ f: SLIP, eye: [13.3, 1.5, 9.6], at: [16.2, 1.3, 30], mm: 47 }] },
    { f: SHADE, name: 'along the fence', fstop: 4, shake: 0.003, cam: [{ f: SHADE, eye: [-1.0, 1.2, 24.1], at: (t) => follow(-0.25)(t), mm: 34 }] },
    { f: R(CHECK), name: 'only a cat', fstop: 3.2, shake: 0.002, cam: [{ f: R(CHECK), eye: [37.1, 0.95, 35.9], at: (t) => v(35.2, 0.95, 34).lerp(guard.headAt(t).add(v(0.1, -0.3, -0.1)), 0.6), mm: 32 }] },
    { f: R(ALLEY), name: 'alley', fstop: 4, shake: 0.003, cam: [{ f: R(ALLEY), eye: [-5.95, 0.95, 11.6], at: (t) => v(-4.5, 1.2, 18).lerp(follow(-0.2)(t), ramp(alley + 100, alley + 140, t)), mm: 32 }] },
    { f: N, name: 'behind the barrack', fstop: 4, shake: 0.003, cam: [{ f: N, eye: [6.2, 1.32, 6.9], at: (t) => follow(-0.18)(t), mm: 36 }] },
    { f: CROSS, name: 'behind the fire', fstop: 2.8, shake: 0.002, cam: [{ f: CROSS, eye: [21.8, 1.18, 19.4], at: [9.9, 0.98, 9.7], mm: 80, focus: head(recruit) }, { f: CROSS + 56, focus: head(recruit), via: 'soft' }, { f: CROSS + 78, focus: head(jack), via: 'line' }, { f: MUZZLE, focus: head(jack) }] },
    { f: MUZZLE, name: 'muzzle', fstop: 2.8, shake: 0.004, cam: [{ f: MUZZLE, eye: [2.5, 1.5, 3.3], at: [4.9, 1.42, 4.9], mm: 38 }] },
    { f: WHO, name: 'who is there', fstop: 3.2, shake: 0.002, cam: [{ f: WHO, eye: [12.6, 1.3, 10.2], at: [15.75, 0.98, 13.1], mm: 38 }] },
    { f: CALM, name: 'only a horse', fstop: 2.5, shake: 0.004, cam: [{ f: CALM, eye: [2.75, 1.5, 3.55], at: [4.85, 1.46, 4.9], mm: 48 }] },
    { f: CALM + 54, name: 'latch', fstop: 3.2, shake: 0.004, cam: [{ f: CALM + 54, eye: [5.6, 1.42, 3.0], at: (t) => follow(-0.24)(t).lerp(v(3.12, 1.16, 1.42), ramp(f(CALM + 108), f(CALM + 158), t)), mm: 32 }] },
  ] };
});
stage.dialog.lend('veteran', veteran);
void secs;

/* ───────── Benda di halaman ───────── */
const { from, to } = inShot('ngendap'), fire = campfire(), pane = litWindow();
stage.add((set) => {
  const yard = new T.Group(), put = (o: T.Object3D, x: number, y: number, z: number, turn = 0) => { o.position.set(x, y, z); o.rotation.y = turn; yard.add(o); };
  yard.position.set(...ORIGIN);
  put(fire.group, FIRE.x, 0, FIRE.z); put(crate().group, TABLE.x, 0, TABLE.z, 0.08); put(stool(), 16.58, 0, 12.98); put(stool(), 15.62, 0, 14.02, 1); put(logSeat(0.9), 14.58, 0, 12.86, Math.PI / 2);
  put(pane.group, PANE.x, PANE.y, PANE.z, -Math.PI / 2); put(waterBarrel(), BARREL.x, 0, BARREL.z);
  set.add(yard);
  return (t) => {
    yard.visible = t > from - 1; fire.burn(1.25, t);
    // Seseorang lewat di dalam barak, tepat waktu Jack ada di bawah jendelanya.
    const u = (t - when.window) / 60; pane.shade(u > 0 && u < 1 ? -0.72 + 1.44 * u : null);
  };
});
/** Kuda kapten, tertambat di dekat lonceng. */
export const horse = stage.horse('kuda', { coat: 'bay', ...HORSE });
horse.only(from - 1, to + 1).idle(from, when.snort - 20);
horse.ear.to(when.cross + 110, 22, 6, 'soft'); horse.look.to(when.cross + 118, 24, 16, 'soft');
{ const s = when.snort - 6; horse.neck.to(s + 6, -16, 3, 'pop'); horse.nod.to(s + 6, 16, 3, 'pop'); horse.nod.to(s + 13, -6, 5, 'soft'); horse.neck.to(s + 14, -2, 9, 'soft'); horse.nod.to(s + 24, 0, 10, 'soft'); horse.ear.to(s + 6, -20, 2, 'pop'); horse.ear.to(s + 40, 8, 10, 'soft'); }

/* ───────── Cahaya: bulan dari look, lentera penjaga, api unggun, jendela barak ───────── */
export const LANTERN = 0xffc070;
lamps.glow(from, to, { at: flame, color: LANTERN, power: flicker(2.4, 3), reach: 7 });
lamps.glow(from, to, { at: [FIRE.x, 0.75, FIRE.z], color: 0xff9a48, power: flicker(4.6, 5, 0.3), reach: 9 });
lamps.glow(from, to, { at: [PANE.x - 0.5, PANE.y, PANE.z], color: 0xffb35c, power: 1.6, reach: 4.4 });
lamps.fill(from, to, { color: 0xb9c9ee, power: (t) => (when.faces.some(([a, b]) => t >= a - 0.5 && t < b - 0.5) ? 0.55 : 0) });
