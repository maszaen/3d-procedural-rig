/**
 * Semalam · 5. Benteng, larut malam. Penjaga lentera berangkat berkeliling pagar. Di gerbang tinggal tiga orang yang main dadu, dan satu
 * di antaranya duduk menghadap ke luar. Jack melempar batu ke dalam halaman: ketiganya menoleh, satu orang pergi mengecek, dan di balik
 * punggung mereka ia masuk. Satu jalur dari batu di jalan sampai ke pintu gudang, tanpa ada yang dipindah.
 */
import * as T from 'three';
import { waterBarrel } from 'rigmo/assets/westProps';
import { campfire, die, logSeat } from 'rigmo/assets/campProps';
import { crate, stone } from 'rigmo/assets/handProps';
import { stool } from 'rigmo/assets/homeProps';
import { lantern } from 'rigmo/assets/westProps';
import { doing } from 'rigmo/sim/acting/doing';
import { travel } from 'rigmo/sim/acting/travel';
import { single } from 'rigmo/sim/acting/framing';
import { breathe, stand } from 'rigmo/sim/acting/idle';
import { arc, before, flat, head } from 'rigmo/sim/acting/moves';
import type { Human } from 'rigmo/sim/acting/human';
import { sit } from 'rigmo/sim/acting/postures';
import { carryLantern, orderArms, shoulderArms } from 'rigmo/studio/acting/drill';
import { flicker } from 'rigmo/studio/acting/lamps';
import { doorstep } from './a_ketuk';
import { door, gate, inShot } from './gudang';
import { bunga, captain, cue, guard, jack, joker, lamps, leave, ORIGIN, porch, ramp, recruit, say, sergeant, show, stage, towerL, towerR, v, veteran, wife } from './panggung';

/** Batu tempat Jack bersembunyi, api unggun, peti dadunya, kuda kapten, dan tong air di dekat kandang, jauh dari gerbang. */
const ROCK = { x: 24.0, z: 59.34 }, HORSE = { x: 5.9, z: 4.1, yaw: -43 }, BARREL = { x: 30.0, z: 9.3 };
export const FIRE = { x: 18.15, z: 12.55 }, TABLE = { x: 15.6, z: 13 };
/**
 * Tempat duduk ketiganya, dan hadapnya. Hanya rekrut yang menghadap ke gerbang. Tidak seorang pun menghadap ke barat, ke arah barak dan
 * gudang: di sanalah Jack lewat. Lentera si pelawak di sebelah kanannya.
 */
export const SEATS = { recruit: [15.6, 12.02, 0], veteran: [14.6, 13.06, 90], joker: [15.2, 14.04, 166] } as const, LAMP = v(15.68, 0, 14.26);
/** Lentera di sebelah kaki rekrut: dibawanya tiap kali ia disuruh mengecek. */
export const SPARE = v(15.02, 0, 11.78);
/** Di bawah lantai menara kiri, di luar pagar, rapat ke kayunya. */
const UNDER: [number, number] = [15.9, 31.74];
const TOP = 5.8, SEAT = 0.4;
export const HIGH = 0.46;
export const seated = (h: Human, [x, z, yaw]: readonly [number, number, number]) => { const a = (yaw * Math.PI) / 180; return { ...flat, x: x + Math.sin(a) * 0.3, z: z + Math.cos(a) * 0.3, y: 0, yaw, ...sit(h, { seat: SEAT, back: 0.3, wide: 0.13 }), bend: 17, hp: -4, L: [0.24, -0.52, 0.5], R: [0.22, -0.5, 0.52] }; };
/** Batu yang dilempar Jack: siapa yang memegangnya, sampai adegan berikutnya. */
export const pebble = stage.things.handover(() => { const o = stone(9); o.scale.setScalar(0.23); const w = new T.Group(); w.add(o); return w; });
/** Lentera rekrut selagi berdiri di tanah: daftar [dari, sampai]. */
export const standing: Array<[number, number]> = [];

/** Api lentera penjaga gerbang dan rekrut, untuk lampunya. */
const flames: Array<{ from: number; to: number; at: (t: number) => T.Vector3 }> = [];
/** Frame yang dipakai benda dan cahaya di bawah: kapan kudanya terusik, kapan muka orang dekat ke kamera. */
const when = { snort: 0, cross: 0, faces: [] as Array<[number, number]> };
export const thief = { t: 0 };
const jam = (n: number) => show.find('ngendap').f(n);
show.scene('ngendap', (f) => {
  leave(f(-0.5), captain, sergeant, wife, bunga);
  door.to(f(-1), 0, 0.01, 'cut');
  const rel = (t: number) => Math.round(t - f(0)), table = () => v(TABLE.x, HIGH, TABLE.z), yard = () => v(TABLE.x + 1, 2.5, TABLE.z);

  /* ───────── Sudut kamera yang waktunya tetap. Dari `GO` ke bawah waktunya mengikuti langkah Jack ───────── */
  const DICE = 150, TOWER = 258, WAIT = 366, FAR = 506, GO = 590;

  /* ───────── Penjaga lentera: berangkat berkeliling pagar, menjauh, dan tidak kembali sebelum satu putaran ───────── */
  guard.pose(f(-0.5), { ...flat, x: 23.0, z: 33.3, y: 0, yaw: 84, L: [0.24, -0.86, 0.16] }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1);
  shoulderArms(stage, guard, f(-0.5), 1e6);
  const round = doing(stage, guard, f(-0.5), { steps: 'bot tanah', loud: 0.35 }).go([[23.0, 33.3], [28, 33.7], [66, 33.8]], { speed: 1.04, swing: 0, eyes: null, rolling: true });
  flames.push({ from: f(-1), to: round.way!.to, at: carryLantern(stage, guard, 'L', f(-0.5), 1e6).flame });
  leave(round.way!.to + 4, guard);

  /* ───────── Jack di balik batu ───────── */
  // Jongkok, satu tangan di batunya. Matanya mengikuti lentera itu ke kanan sampai kecil, baru ke gerbang.
  jack.pose(f(-0.5), { ...flat, ...ROCK, y: 0, yaw: 188, hip: 0.62, bend: 20, hp: 6, side: 9, ox: 0.1, stance: 0.13, stag: 0.18, L: [0.04, -0.62, 0.44], R: [0.1, -0.4, 0.62], le: -20 }, 1, 'cut').look(f(-0.5), 'takut.3', 1, { sweat: 0 }, 'cut').gaze(f(-0.5), head(guard), 0.8, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  const knee = (s: number) => (t: number) => stage.inSet(jack.part('pelvis', t, [0.1 * s, -0.02, 0.33]));
  jack.pin('R', f(-0.5), f(DICE - 6), [24.12, 1.0, 58.72], { in: 0, out: 8, by: 'palm' }).hand(f(-0.5), 'R', 'buka', 1, { flex: -48, spread: 4 }, 'cut').pin('L', f(-0.5), f(GO - 4), knee(1), { in: 0, out: 12, by: 'palm' }).pin('R', f(DICE + 4), f(GO - 4), knee(-1), { in: 10, out: 12, by: 'palm' }).hand(f(DICE), 'R', 'santai', 10);
  jack.pose(f(30), { hip: 0.67, bend: 16 }, 40, 'soft').gaze(f(DICE - 14), () => v(TABLE.x, 1, TABLE.z), 0.7, 16).gaze(f(TOWER - 10), () => v(15.6, 7.2, 31), 0.7, 16);
  jack.pose(f(WAIT - 10), { hip: 0.64, bend: 20, hp: 4 }, 12, 'soft').gaze(f(WAIT - 12), head(guard), 0.85, 8).look(f(WAIT - 4), 'takut.3', 8, { sweat: 0.2, mouthCurve: -0.35 });
  jack.gaze(f(WAIT + 66), () => v(TABLE.x, 1, TABLE.z), 0.8, 16).look(f(WAIT + 84), 'telan.1', 6).look(f(WAIT + 94), 'takut.3', 9, { sweat: 0.3 }).gaze(f(FAR + 4), head(guard), 0.85, 10);
  jack.look(f(GO - 12), 'kesal.1', 10, { mouthOpen: 0, sweat: 0.3 }).gaze(f(GO - 14), () => v(17, 1.2, 33), 0.8, 12).pose(f(GO - 10), { hip: 0.58, bend: 28, stag: 0.24 }, 12, 'soft');
  // Penjaganya sudah kecil dan memunggunginya. Ia keluar, merunduk, dari bayangan ke bayangan, sampai ke kaki menara.
  const j = doing(stage, jack, f(GO), { steps: 'langkah endap', loud: 0.4 });
  j.go([[23.0, 57.8], [21.2, 53.5], [18.6, 45], [17.5, 36.5], [16.75, 33.2], UNDER], { stance: (t) => (t > f(GO + 320) ? 'stand' : 'sneak'), speed: 2.0, swing: 0.6, turn: 6, swivel: 260, eyes: () => v(17, 1, 32) });
  jack.gaze(f(GO + 60), head(guard), 0.7, 12).gaze(f(GO + 92), () => v(16.4, 1.4, 31.5), 0.6, 14).look(f(GO + 20), 'takut.3', 10, { sweat: 0.4 });
  const hide = j.t, ABOVE = GO + 160, ARRIVE = ABOVE + 130;
  // Punggungnya rapat ke kayu pagar. Di atasnya papan berderit: kepalanya ke atas, lalu ia menunggu.
  jack.pose(hide - 2, { bend: -3, hp: -4, L: [0.3, -0.9, -0.2], R: [0.3, -0.9, -0.2] }, 12, 'soft').hand(hide - 2, 'A', 'buka', 10, { roll: 70, flex: -30, spread: 4 }).look(hide - 4, 'takut.1', 8, { sweat: 0.7 }).gaze(hide - 6, () => v(15.9, 1.2, 40), 0.4, 9);
  cue(hide + 24, 'papan menara', 0.8); jack.gaze(hide + 28, () => v(15.7, TOP, 31.2), 0.75, 7).look(hide + 29, 'sadar.3', 6, { sweat: 0.7 }).gaze(hide + 66, () => v(18, 1.3, 30), 0.8, 12).look(hide + 68, 'takut.3', 9, { sweat: 0.6 });

  /* ───────── Mengintip dari balik tiang gerbang ───────── */
  const LEAN = hide + 88;
  jack.pose(LEAN - 4, { bend: 0, hp: 0, A: [0.091, -0.989, 0.036] }, 10, 'soft').hand(LEAN - 4, 'A', 'santai', 10);
  j.until(LEAN).go([[16.6, 33.0], [17.5, 33.0]], { stance: 'sneak', speed: 0.7, turn: 184, swivel: 120, swing: 0.3, eyes: () => v(17.9, 1.4, 31) });
  const peek = j.t, POST: [number, number, number] = [17.14, 1.28, 32.48], SPOTTED = peek + 66;
  jack.pin('L', peek - 1, SPOTTED + 4, POST, { in: 24, out: 8, by: 'palm' }).hand(peek - 2, 'L', 'buka', 10, { flex: -34, roll: 0, spread: 4 }).hand(SPOTTED + 6, 'L', 'santai', 10).pose(peek, { side: -13, bend: 8, ox: -0.05 }, 18, 'soft').gaze(peek + 2, () => v(TABLE.x, 1, TABLE.z), 0.95, 12).look(peek + 16, 'selidik.1', 9, { sweat: 0.4 });
  // Yang duduk di seberang mengangkat mukanya, ke arah gerbang. Jack menarik diri.
  recruit.gaze(SPOTTED - 8, () => v(19.5, 1.6, 31), 0.8, 11).look(SPOTTED - 4, 'bosan.1', 10).gaze(SPOTTED + 46, table, 0.7, 14);
  j.until(SPOTTED - 4).go([[16.98, 33.02]], { stance: 'sneak', speed: 1.3, face: 176, turn: 176, swing: 0, lead: 2, eyes: null });
  jack.pose(SPOTTED, { side: 5, bend: 1, ox: 0.03 }, 6, 'soft').look(SPOTTED, 'sadar.3', 4, { sweat: 0.7 }).gaze(SPOTTED + 3, () => v(16.4, 1.5, 30), 0.5, 7).look(SPOTTED + 14, 'takut.1', 8, { sweat: 0.7 });
  // Lewat situ tidak mungkin. Lalu matanya jatuh ke batu di dekat kakinya.
  const STONE = v(16.76, 0.026, 32.67), SEEN = SPOTTED + 40;
  jack.gaze(SEEN, () => STONE, 0.8, 11).look(SEEN + 8, 'sadar.3', 8, { sweat: 0.5 }).pose(SEEN, { side: 0, ox: 0 }, 12, 'soft');
  j.until(SEEN + 22).pick(STONE, { hand: 'L', slow: 1.6 });
  const grab = j.when.grab;
  // Batunya ditimbang di tangannya. Matanya ke halaman, ke seberang api, sejauh mungkin dari gerbang.
  const chest = (t: number) => stage.inSet(jack.part('chest', t, [0.07, -0.2, 0.31]));
  jack.gaze(j.t - 8, before(jack, 0.07, -0.38, 0.3), 0.7, 10).look(j.t - 4, 'selidik.1', 10, { sweat: 0.4 }).pin('L', j.t - 6, j.t + 60, (t) => chest(t).add(v(0, 0.022 * Math.max(0, Math.sin((t - j.t) * 0.42)), 0)), { in: 12, out: 12, by: 'pinch' }).gaze(j.t + 32, () => v(BARREL.x, 1.2, BARREL.z), 0.8, 12);
  j.wait(44).go([[17.1, 33.75]], { stance: 'sneak', speed: 0.6, swing: [0, 0.4], turn: 150, swivel: 120, steps: 'langkah endap', loud: 0.3, eyes: () => v(BARREL.x, 1.2, BARREL.z) });

  /* ───────── Dilempar ke dalam ───────── */
  const THROW = j.t + 10, AIM = v(BARREL.x - 0.08, 1.0, BARREL.z + 0.1);
  j.until(THROW).toss(AIM, { hand: 'L', power: 1 });
  const release = j.when.release, hit = release + 46;
  jack.look(THROW, 'kesal.1', 6, { mouthOpen: 0 }).look(release + 10, 'takut.3', 8, { sweat: 0.6 });
  // Selagi batunya masih di udara ia sudah kembali ke balik tiang.
  j.wait(-6).go([[17.02, 33.0]], { stance: 'sneak', speed: 1.3, swing: 0.4, turn: 176, eyes: () => v(17.6, 1.4, 31) });
  const back = j.t;
  jack.pin('R', back - 4, hit + 176, POST, { in: 12, out: 12, by: 'palm' }).hand(back - 4, 'R', 'buka', 10, { flex: -34, spread: 4 }).pose(hit + 24, { side: -13, bend: 7, ox: -0.05 }, 18, 'soft').gaze(hit + 6, () => v(TABLE.x, 1, TABLE.z), 0.9, 10).look(hit + 60, 'sadar.3', 9, { sweat: 0.5 }).gaze(hit + 128, head(recruit), 0.9, 12).pose(hit + 164, { side: 0, bend: 2, ox: 0 }, 12, 'soft').look(hit + 158, 'kesal.1', 9, { mouthOpen: 0 });
  // Batunya: di tanah, di tangannya, di udara, memantul dari tong, dan diam di dekat kandang.
  const REST = v(BARREL.x - 0.62, 0.03, BARREL.z + 0.86), from0 = stage.inSet(jack.part('Ltip', release)), fly = arc(from0, AIM, release, hit, 5.2);
  pebble.give(f(-1), grab, () => ({ p: stage.world(STONE) })).give(grab, release, (t) => ({ p: jack.part('Ltip', t, [0, -0.012, 0.004]) }));
  pebble.give(release, hit, (t) => ({ p: stage.world(fly(t)), q: new T.Quaternion().setFromEuler(new T.Euler(t * 0.9, t * 0.5, 0)) }));
  pebble.give(hit, hit + 11, (t) => { const u = (t - hit) / 11; return { p: stage.world(v(AIM.x + (REST.x - AIM.x) * u, 0.03 + (AIM.y - 0.03) * (1 - u * u), AIM.z + (REST.z - AIM.z) * u)) }; });
  cue(hit, 'batu tong', 1);

  /* ───────── Tiga orang dan dua dadu ───────── */
  for (const [h, who, face] of [[recruit, 'recruit', 'polos.1'], [veteran, 'veteran', 'tenang'], [joker, 'joker', 'senang.1']] as const) h.pose(f(-0.5), seated(h, SEATS[who]) as never, 1, 'cut').look(f(-0.5), face, 1, {}, 'cut').gaze(f(-0.5), table, 0.7, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
  const three = [recruit, veteran, joker], clack = () => v(BARREL.x, 0.9, BARREL.z);
  // Kepala mereka satu per satu: yang menghadap ke sana duluan.
  veteran.gaze(hit + 4, clack, 0.95, 6).look(hit + 5, 'selidik.1', 6).pose(hit + 6, { twist: -12, bend: 10 }, 9, 'soft');
  recruit.gaze(hit + 6, clack, 0.95, 6).look(hit + 7, 'sadar.3', 5).pose(hit + 8, { twist: 24, bend: 8 }, 9, 'soft'); say(hit + 20, 'p_suara', { nod: 0.3 });
  joker.gaze(hit + 8, clack, 0.95, 8).look(hit + 9, 'bingung.2', 7).pose(hit + 10, { twist: -38, bend: 8 }, 12, 'soft');
  // "Coba kau cek sana." Dagunya saja yang menunjuk. Yang paling muda yang berangkat.
  const ORDER = hit + 54, c = doing(stage, recruit, ORDER + 34, { steps: 'bot tanah', loud: 0.45 });
  veteran.gaze(ORDER - 8, head(recruit), 0.8, 8).look(ORDER, 'bosan.4', 8); say(ORDER, 'p_cek', { nod: 0.5 }); veteran.pose(ORDER + 14, { hp: 7, hr: -5 }, 9, 'soft').pose(ORDER + 32, { hp: 0, hr: 0 }, 12, 'soft').gaze(ORDER + 50, head(recruit), 0.8, 12);
  recruit.gaze(ORDER + 8, head(veteran), 0.8, 8).look(ORDER + 12, 'takut.3', 8).look(ORDER + 30, 'malu.1', 8).pose(ORDER + 26, { twist: 0 }, 10, 'soft').gaze(ORDER + 36, () => SPARE.clone().setY(0.3), 0.7, 8);
  joker.gaze(ORDER + 22, head(recruit), 0.8, 9).look(ORDER + 30, 'tawa.2', 8).look(ORDER + 70, 'bosan.4', 12).pose(ORDER + 60, { twist: -30 }, 16, 'soft');
  // Lenteranya diambil sambil berdiri.
  const taken = c.t + 11; standing.push([f(-1), taken]);
  recruit.pin('R', c.t + 1, taken, () => SPARE.clone().setY(0.36), { in: 9, out: 5, by: 'palm' });
  c.getUp({ slow: 1.1 }).go([[16.9, 11.2], [22, 10.4], [REST.x - 0.43, REST.z + 0.1]], { speed: 1.5, swing: [0.7, 0], turn: 96, eyes: clack });
  const there = c.t;
  recruit.pose(taken + 2, { R: [0.26, -0.6, 0.42] }, 16, 'soft').look(taken + 20, 'takut.3', 12);
  // Lenteranya diangkat ke balik tong, ke pagar kandang. Tidak ada siapa-siapa. Lalu ke tanah.
  recruit.pose(there - 12, { R: [0.2, 0.06, 0.64] }, 16, 'soft').gaze(there - 4, () => v(BARREL.x + 0.5, 0.8, BARREL.z - 0.6), 0.85, 9).look(there + 2, 'selidik.1', 9).pose(there + 4, { bend: 14, twist: -16 }, 16, 'soft').gaze(there + 30, () => v(BARREL.x + 1.4, 1.1, BARREL.z + 4), 0.85, 12).pose(there + 30, { twist: 14 }, 16, 'soft').gaze(there + 58, () => REST, 0.85, 10).look(there + 62, 'bingung.1', 8).pose(there + 54, { bend: 4, twist: 0, R: [0.26, -0.5, 0.5] }, 14, 'soft');
  c.until(there + 72).pick(REST, { hand: 'L', slow: 1.2 });
  const found = c.when.grab, FOUND = c.t, own = (t: number) => stage.inSet(recruit.part('chest', t, [0.09, -0.16, 0.33]));
  pebble.give(hit + 11, found, () => ({ p: stage.world(REST) })).give(found, 1e6, (t) => ({ p: recruit.part('Ltip', t, [0, -0.012, 0.004]) }));
  recruit.pin('L', FOUND - 6, FOUND + 34, own, { in: 12, out: 14, by: 'pinch' }).gaze(FOUND - 6, before(recruit, 0.09, -0.36, 0.32), 0.8, 9).look(FOUND, 'lega.1', 9, { eyeOpen: 1, lidL: 0.7, lidR: 0.7 });
  say(FOUND + 12, 'p_batu', { nod: 0.3 }); recruit.pose(FOUND + 12, { twist: -34 }, 14, 'soft').pose(FOUND + 50, { twist: 0 }, 16, 'soft').gaze(FOUND + 16, head(veteran), 0.8, 12).gaze(FOUND + 48, before(recruit, 0.09, -0.36, 0.32), 0.6, 9);
  // Kembali ke api. Batunya ditaruh di peti, dan ia duduk lagi.
  c.until(FOUND + 66).go([[22, 10.2], [17.0, 11.3], [16.3, 12.36], [15.6, 12.32]], { speed: 1.65, swing: [0.7, 0], turn: 0, eyes: () => v(TABLE.x, 0.8, TABLE.z) });
  const DROP = v(15.27, HIGH + 0.03, 12.87), put = c.t + 4, down = c.t + 8;
  standing.push([down, 1e6]);
  recruit.pin('L', put - 12, put + 4, () => DROP, { in: 10, out: 12, by: 'pinch' }).pose(put - 14, { bend: 24 }, 12, 'soft').pin('R', down - 12, down, () => SPARE.clone().setY(0.36), { in: 11, out: 8, by: 'palm' });
  const lamp = carryLantern(stage, recruit, 'R', taken, down); flames.push({ from: taken, to: down, at: lamp.flame });
  c.until(down + 4).sit({ seat: SEAT, back: 0.3, wide: 0.13, rest: 17 });
  const home = c.t;
  recruit.pose(home - 10, { L: [0.24, -0.52, 0.5], R: [0.22, -0.5, 0.52] }, 14, 'soft').hand(home - 10, 'A', 'santai', 10).look(home - 20, 'malu.1', 10).gaze(home - 24, table, 0.7, 10);
  joker.gaze(put - 60, head(recruit), 0.8, 14).pose(put - 60, { twist: 0, bend: 17 }, 18, 'soft').look(put - 6, 'tawa.1', 8).look(home + 20, 'senang.1', 14).gaze(home, table, 0.7, 12); for (let q = 0; q < 4; q++) joker.kick(put + 2 + q * 8, 'bend', -4, 1.3, 9);
  // Yang tua mengambil batu itu. Kecil, bulat, licin. Ia tidak berkata apa-apa.
  const TAKE = home + 8, palm = (t: number) => stage.inSet(veteran.part('chest', t, [-0.05, -0.2, 0.36]));
  pebble.give(put, TAKE, () => ({ p: stage.world(DROP) })).give(TAKE, 1e6, (t) => ({ p: veteran.part('Rtip', t, [0, -0.01, 0.006]), q: new T.Quaternion().setFromEuler(new T.Euler(0.4 * Math.sin(t * 0.07), 0.6 * Math.sin(t * 0.05), 0)) }));
  veteran.pose(put - 50, { twist: 0, bend: 17 }, 18, 'soft').gaze(put - 6, () => DROP, 0.8, 10).look(put, 'tenang', 10).pose(TAKE - 14, { bend: 31 }, 12, 'soft').hand(TAKE - 10, 'R', 'cubit', 9, { roll: 20 }).pose(TAKE + 4, { bend: 17 }, 16, 'soft').gaze(TAKE + 8, before(veteran, -0.05, -0.4, 0.36), 0.8, 12).look(TAKE + 20, 'selidik.1', 12);

  /* ───────── Masuk di balik punggung mereka ───────── */
  const slip = Math.max(back + 20, hit + 172);
  j.until(slip).go([[17.62, 32.6], [17.9, 31.1], [17.4, 29.1], [15.6, 28.3], [8, 28.05], [1, 27.3], [-2.9, 25.7], [-4.15, 23.4]], { stance: 'sneak', speed: 1.75, swing: 0.6, turn: 178, eyes: null, loud: 0.3 });
  const walk = j.way!, cornered = j.t, past = (test: (p: T.Vector3) => boolean) => { let t = walk.from; while (t < walk.arrive && !test(walk.at(t))) t += 1; return t; }, FENCE = past((p) => p.x < 14.6), HALF = past((p) => p.x < 3);
  jack.look(slip + 4, 'takut.3', 8, { sweat: 0.6 }).gaze(slip + 8, () => v(TABLE.x, 1.1, TABLE.z), 0.75, 12).gaze(FENCE, null, 0, 14).gaze(FENCE + 60, () => v(TABLE.x, 1.1, TABLE.z), 0.7, 14).gaze(HALF, null, 0, 14);
  // Di balik sudut barak: sekali menengok ke belakang, ke api itu. Tidak ada yang menyusul.
  jack.pin('R', cornered - 2, cornered + 46, [-3.67, 1.22, 23.03], { in: 22, out: 14, by: 'palm' }).hand(cornered - 2, 'R', 'buka', 9, { flex: -30, roll: -30, spread: 4 }).gaze(cornered + 4, () => v(6, 1.4, 27), 0.95, 12).look(cornered + 8, 'takut.3', 9, { sweat: 0.6 }).gaze(cornered + 40, () => v(-4.6, 1.3, 8), 0.5, 13).look(cornered + 44, 'tenang', 12, { sweat: 0.5 }).hand(cornered + 48, 'R', 'santai', 12);
  // Gang di samping barak: gelap, jendelanya mati, semua orang tidur. Ia berjalan pelan, tidak berhenti.
  j.wait(48).go([[-4.6, 21.0], [-4.7, 13], [-4.45, 9.3]], { stance: 'sneak', speed: 1.5, swing: 0.6, steps: 'langkah endap', loud: 0.45, turn: 150, eyes: null });
  const alley = j.way!.from, north = j.wait(6).t, WALL = { x: 4.02, z: 8.62 };
  j.go([[-3.4, 8.2], [2.8, 8.15], [WALL.x, WALL.z]], { stance: 'sneak', speed: 1.35, swing: 0.6, turn: 86, steps: 'langkah endap', loud: 0.4, eyes: null });
  jack.gaze(north + 24, () => v(5.4, 1.2, 6), 0.4, 12);
  const at0 = j.t;
  // Mengintip ke api, lalu ke pintu gudang. Tujuh meter terbuka, dan hanya kuda itu yang menutupinya.
  jack.pin('R', at0 - 4, at0 + 84, [4.5, 1.2, 8.98], { in: 10, out: 12, by: 'palm' }).hand(at0 - 4, 'R', 'buka', 9, { flex: -30, roll: -40, spread: 5 }).hand(at0 + 86, 'R', 'santai', 12).pose(at0 + 2, { side: -8, bend: 9 }, 16, 'soft').gaze(at0 + 4, head(joker), 0.85, 11).look(at0 + 14, 'selidik.1', 8, { sweat: 0.5 }).gaze(at0 + 46, () => v(3.2, 1.2, 1.4), 0.9, 13).look(at0 + 52, 'takut.3', 9, { sweat: 0.5 }).gaze(at0 + 74, head(joker), 0.85, 11);
  /** Giliran melempar: ambil dadunya, kocok, lempar, semua mencondong, lalu tertawa atau menggerutu. */
  const land = (i: number, k: number) => v(TABLE.x + 0.06 + 0.08 * i + 0.03 * Math.sin(k * 2.1 + i), HIGH + 0.013, TABLE.z + 0.06 + 0.05 * Math.cos(k * 1.7 + i * 2));
  const spin = (k: number, i: number, u: number) => new T.Quaternion().setFromEuler(new T.Euler((Math.PI / 2) * (k + i) + (1 - u) * 13, (k * 0.7 + i) + (1 - u) * 7, (Math.PI / 2) * (k * 2 + i) + (1 - u) * 9));
  const dice = [0, 1].map(() => stage.things.handover(die));
  let again = at0 + 14; while (again - 178 > home + 30) again -= 178;
  // Yang terakhir sebelum batu itu sudah selesai: tawanya reda, dan "tok" jatuh tepat di sepinya.
  const turns: Array<[number, Human, number]> = [[f(-40), joker, 1], [f(134), joker, 1], [f(330), recruit, 0], [f(560), joker, 0], [f(746), recruit, 1], [f(980), joker, 1]].filter(([t]) => (t as number) < hit - 190) as never;
  turns.push([hit - 160, joker, 0]); for (let t = again, k = 0; t < again + 1300; t += 178, k++) turns.push([t, k % 2 ? recruit : joker, k % 3 ? 1 : 0]);
  turns.forEach(([pick, h, win], k) => {
    const shake = pick + 16, go = pick + 58, next = turns[k + 1] ? turns[k + 1][0] + 8 : 1e6, cup = (t: number) => stage.inSet(h.part('chest', t, [-0.13, -0.16, 0.34])).add(v(0, 0.035 * Math.sin((t - shake) * 1.55), 0)), far = sit(h, { seat: SEAT, back: 0.3 }).oz!;
    h.pose(pick - 10, { bend: 46, twist: 18, oz: far + 0.1, hp: -8 }, 15, 'soft').pose(pick + 11, { bend: 18, twist: 0, oz: far, hp: 0 }, 16, 'soft');
    h.pin('R', pick, go + 7, (t) => { const a = land(0, k - 1).lerp(land(1, k - 1), 0.5).add(v(0, 0.03, 0)), b = land(0, k).add(v(0, 0.14, 0)); const p = a.lerp(cup(t), ramp(pick + 8, pick + 22, t)).lerp(b, ramp(go - 6, go + 2, t)), s = stage.inSet(h.part('chest', t, [-0.151, -0.02, 0])); return s.clone().add(p.sub(s).clampLength(0, 0.54)); }, { in: 8, out: 14, by: 'palm' }).hand(pick, 'R', 'cengkeram', 8, { flex: 10 }).hand(pick + 9, 'R', 'kepal', 6).hand(go - 1, 'R', 'buka', 4, { spread: 6 }).hand(go + 12, 'R', 'santai', 10);
    dice.forEach((d, i) => {
      d.give(pick + 8, go, (t) => ({ p: h.part('R', t, [0, -0.02, 0.02 * i]), q: spin(k, i, 0) }));
      d.give(go, next, (t) => { const u = Math.min(1, (t - go) / (15 + 4 * i)), a = stage.inSet(h.part('R', go)), hop = Math.abs(Math.sin(Math.PI * u * 2.5)) * 0.07 * (1 - u) ** 1.5; return { p: stage.world(a.lerp(land(i, k), 1 - (1 - u) ** 2).setY(T.MathUtils.lerp(a.y, land(i, k).y, Math.min(1, u * 2.6)) + hop)), q: spin(k, i, 1 - (1 - u) ** 2) }; });
    });
    cue(shake, 'dadu kocok', 0.7); cue(go + 3, 'dadu jatuh', 0.8); cue(go + 22, 'tawa prajurit', win ? 0.9 : 0.6);
    const calm = pick < hit;
    for (const [i, p] of three.entries()) {
      // Sesudah batu itu yang tua tidak ikut tertawa lagi.
      if (!calm && p === veteran) continue;
      (p === h ? p.gaze(shake + i * 3, () => land(0, k).add(v(0, 0.3, 0)), 0.5, 9) : p.gaze(shake + i * 3, head(h), 0.5, 9)).gaze(go - 4 + i, () => land(0, k), 0.8, 7).pose(go - 2 + i * 2, { bend: 25, hp: 2 }, 11, 'soft').pose(go + 34 + i * 5, { bend: 16 - 3 * i, hp: -2 }, 16, 'soft');
      const glad = win ? p === h : p !== h;
      p.look(go + 20 + i * 2, glad ? 'tawa.1' : 'kesal.2', 6).look(go + 62 + i * 7, ['tenang', 'bosan.4', 'senang.1'][i], 12);
      if (glad) for (let q = 0; q < 4; q++) p.kick(go + 24 + q * 8 + i * 3, 'bend', -4, 1.3, 9);
      p.gaze(go + 40 + i * 4, head(three[(i + 1) % 3]), 0.6, 10);
    }
  });

  // Baru waktu mereka tertawa.
  const laugh = turns.map(([t]) => t + 78).find((t) => t > at0 + 86) ?? at0 + 90, go1 = laugh + 4;
  when.cross = laugh - 80;
  jack.look(go1 - 8, 'kesal.1', 8, { mouthOpen: 0 }).pose(go1 - 8, { side: 0 }, 10, 'soft');
  j.until(go1).go([[4.5, 7.3], [4.82, 5.06]], { stance: 'sneak', speed: 1.15, swing: 0.7, turn: 118, steps: 'langkah endap', loud: 0.35, eyes: () => v(4, 1.3, 3) });
  jack.gaze(go1 + 22, head(joker), 0.8, 12).gaze(j.t - 26, () => v(5.3, 1.5, 4.7), 0.7, 10);
  // Kudanya mengangkat kepala. Tangannya di moncongnya, muka mereka berdekatan. Tidak ada yang menoleh.
  const snort = j.t - 6, MUZZLE = rel(snort) - 8, CALM = MUZZLE + 104, nose = (t: number) => v(5.23, 1.42 + 0.01 * Math.sin(t * 0.13), 4.83);
  when.snort = snort; cue(snort, 'dengus kuda', 0.7); cue(f(CALM), 'kuda tenang', 0.8);
  jack.gaze(f(MUZZLE + 10), nose, 0.8, 4).look(f(MUZZLE + 10), 'sadar.3', 4, { sweat: 0.6 }).pin('L', f(MUZZLE + 9), f(CALM + 44), (t) => { const s = stage.inSet(jack.part('chest', t, [0.15, -0.02, 0])); return s.clone().add(nose(t).add(v(-0.02, 0.09, -0.03)).sub(s).clampLength(0, 0.56)); }, { in: 14, out: 16, by: 'palm' }).pin('R', f(MUZZLE + 12), f(CALM + 40), (t) => nose(t).add(v(-0.02, -0.14, -0.07)), { in: 14, out: 16, by: 'palm' }).hand(f(MUZZLE + 11), 'L', 'buka', 8, { spread: 2, roll: 97, flex: 37, dev: -15 }).hand(f(MUZZLE + 13), 'R', 'buka', 8, { spread: 2, roll: 118, flex: -56, dev: 8 }).pose(f(MUZZLE + 11), { le: -57, re: -110 }, 9, 'soft');
  jack.pose(f(MUZZLE + 13), { bend: 9 }, 9, 'soft'); say(f(MUZZLE + 24), 'j_ssst', { nod: 0.2 });
  jack.look(f(MUZZLE + 24), 'takut.3', 8, { sweat: 0.6 }).gaze(f(MUZZLE + 64), head(joker), 0.7, 10).gaze(f(CALM - 8), nose, 0.9, 10).look(f(CALM - 2), 'lega.1', 12, { eyeOpen: 0.95, lidL: 0.8, lidR: 0.8, sweat: 0.4 }).pose(f(CALM), { bend: 13, hp: -6 }, 16, 'soft').pose(f(CALM + 42), { le: 0, re: 0, bend: 0, hp: 0 }, 12, 'soft').hand(f(CALM + 34), 'A', 'santai', 20).look(f(CALM + 34), 'kesal.1', 10, { mouthOpen: 0 }).gaze(f(CALM + 40), () => v(2.9, 1.2, 1.2), 0.8, 10);

  /* ───────── Pintu gudang: ditarik pelan, masuk, dan ditutup lagi dari dalam ───────── */
  const knob = gate.stand('pull').at;
  j.until(f(CALM + 50)).go([[4.3, 3.3], knob], { stance: 'sneak', speed: 1.0, swing: 0.6, turn: -90, steps: 'langkah endap', loud: 0.35, eyes: () => v(2.8, 1.1, 1.3) });
  jack.gaze(j.t - 2, head(joker), 0.95, 11).look(j.t, 'takut.3', 8, { sweat: 0.4 });
  j.wait(26).pull(gate, { slow: 1.9, to: [[2.3, 1.0], [2.08, 1.14]], walk: { stance: 'sneak', floor: doorstep, turn: -84 } });
  stage.footsteps(jack, 'langkah endap', j.when.open, j.t, 0.3);
  jack.look(j.when.open - 6, 'kesal.1', 8, { mouthOpen: 0, sweat: 0.4 });
  cue(j.when.open - 3, 'gerendel', 0.5); cue(j.when.open + 1, 'pintu pelan', 0.8);
  thief.t = j.t;
  const LEN = rel(j.when.open) + 30;
  veteran.pin('R', TAKE - 10, f(LEN) - 0.5, (t) => DROP.clone().lerp(palm(t), ramp(TAKE + 2, TAKE + 20, t)), { in: 10, out: 0, by: 'pinch' });
  breathe(jack, f(-12), f(LEN), { rate: 26, deep: 0.6 });
  for (const h of three) breathe(h, f(-12), f(LEN), { rate: 16, deep: 0.35 });

  /* ───────── Menara: yang kiri bersandar ke pagarnya dan memunggungi jalan. Yang kanan menghadap ngarai di timur ───────── */
  const belt = (x: number) => (t: number) => stage.inSet(towerL.part('pelvis', t, [0.115 * x, 0.07, 0.135]));
  towerL.pose(f(-0.5), { ...flat, x: 15.75, z: 32.16, y: TOP, yaw: 180, bend: -7, hp: 9, stance: 0.12 }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), yard, 0.6, 0.1).hand(f(-0.5), 'A', 'santai', 1, { roll: 40 }, 'cut');
  for (const [side, x] of [['L', 1], ['R', -1]] as const) towerL.pin(side, f(-0.5), f(TOWER + 10), belt(x), { in: 0, out: 10, by: 'palm' }).pin(side, f(TOWER + 78), 1e6, belt(x), { in: 14, out: 0, by: 'palm' });
  // Menggeliat: kedua lengannya terangkat tinggi, menguap lebar, lalu bersandar lagi.
  towerL.pose(f(TOWER + 10), { L: [0.42, 0.78, -0.12], R: [0.38, 0.8, -0.05], bend: -11, hp: -8 }, 22, 'soft').hand(f(TOWER + 12), 'A', 'kepal', 12).look(f(TOWER + 16), 'teriak.1', 14, { eyeOpen: 0.05, lidL: 0, lidR: 0, mouthOpen: 0.8 }).tremble(f(TOWER + 32), f(TOWER + 56), 0.5, 7).look(f(TOWER + 62), 'bosan.1', 12).pose(f(TOWER + 62), { L: [0.3, -0.6, -0.3], R: [0.3, -0.6, -0.3], bend: -7, hp: 9 }, 18, 'soft').hand(f(TOWER + 66), 'A', 'santai', 12, { roll: 40 });
  // Sesuatu terdengar di belakangnya. Kepalanya baru menoleh separuh waktu di bawah ada yang tertawa.
  const almost = f(ABOVE + 16);
  towerL.gaze(almost, () => v(8, TOP + 1.3, 33), 0.75, 12).look(almost + 4, 'bingung.2', 8).gaze(almost + 32, yard, 0.6, 9).look(almost + 38, 'senang.5', 8).kick(almost + 40, 'bend', 4, 2, 9).look(almost + 80, 'bosan.1', 16);
  towerL.pose(hide + 14, { ox: 0.06 }, 16, 'soft').gaze(hit + 8, clack, 0.8, 10).look(hit + 12, 'bingung.2', 9).gaze(there + 60, null, 0, 14).look(there + 60, 'bosan.1', 14);
  // Cuma batu. Ia ingat tugasnya: berbalik ke jalan, memunggungi halaman.
  travel(towerL, there + 66, [], { turn: 10, swivel: 90, swing: 0 }); towerL.pose(there + 90, { bend: 5, hp: -2 }, 20, 'soft');
  towerR.pose(f(-0.5), { ...flat, x: 26.3, z: 30.6, y: TOP, yaw: 104 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), () => v(70, 9, 20), 0.5, 0.1);
  orderArms(stage, towerR, f(-0.5), 1e6);
  stand(towerR, f(2), f(LEN) - 2, { at: [null, () => v(70, 9, 20)], every: 70, amp: 0.7, hands: 'L' });
  porch.pose(f(-0.5), { ...flat, x: 23.2, z: -12.6, y: 0, yaw: 100 }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1);
  orderArms(stage, porch, f(-0.5), 1e6); stand(porch, f(2), f(LEN) - 2, { every: 80, amp: 0.6, hands: 'L' });

  /* ───────── Kamera ───────── */
  const R = rel, follow = (dy: number) => (t: number) => jack.headAt(t).add(v(0, dy, 0)), PEEK = R(peek) - 16, FACES = R(SPOTTED) - 30, PICK = R(SPOTTED) + 18, TOSS = R(THROW) - 22, HIT = R(hit) - 24, WHAT = R(hit) + 16, AWAY = R(slip) - 16, WALLED = R(FENCE), ONLY = Math.max(WALLED + 130, R(there) + 40), TURN = Math.max(ONLY + 130, R(cornered) - 34), ALLEY = R(alley) + 34, SITS = Math.max(ALLEY + 110, R(put) - 30), CORNER = Math.max(SITS + 100, R(at0) - 40), CROSS = R(go1) - 26;
  cue(f(2), 'malam benteng', 0.7);
  for (const [n, k] of [[DICE, 0.35], [WHAT, 0.7], [AWAY, 0.6], [SITS, 0.8], [CROSS, 0.7]] as const) cue(f(n), 'api unggun', k);
  when.faces = [[WAIT, FAR], [ARRIVE, PEEK], [PICK, TOSS], [ALLEY, SITS], [CORNER, CROSS], [MUZZLE, LEN]].map(([a, b]) => [f(a), f(b)]);
  return { len: LEN, setups: [
    { f: 0, name: 'the fort', fstop: 8, shake: 0.003, cam: [{ f: 0, eye: [25.7, 1.62, 62.7], at: [21.6, 2.7, 31], mm: 30, via: 'line' }, { f: DICE, eye: [25.5, 1.62, 62.2] }] },
    { f: DICE, name: 'three men', fstop: 4, shake: 0.002, cam: [{ f: DICE, eye: [22.9, 1.4, 59.2], at: [15.65, 0.95, 12.9], mm: 300 }] },
    { f: TOWER, name: 'tower', fstop: 4, shake: 0.002, cam: [{ f: TOWER, eye: [22.9, 1.4, 59.2], at: [15.75, 7.15, 32], mm: 290 }] },
    { f: WAIT, name: 'waiting', fstop: 2.8, shake: 0.004, cam: [{ ...single(jack, jam, WAIT + 20, { f: WAIT, size: 'close', from: 24, mm: 62, x: 0.1 }), via: 'line' }, single(jack, jam, WAIT + 20, { f: FAR, size: 'close', from: 24, mm: 62, x: 0.1, tight: 1.07 })] },
    { f: FAR, name: 'the lantern goes', fstop: 4, shake: 0.002, cam: [{ f: FAR, eye: [25.4, 1.32, 35.3], at: (t) => guard.headAt(t).add(v(0, -0.2, 0.5)), mm: 70, via: 'line' }] },
    { f: GO, name: 'out of the shadow', fstop: 8, shake: 0.003, cam: [{ f: GO, eye: [26.6, 1.75, 62.9], at: (t) => follow(-0.25)(t).lerp(v(17.6, 3.2, 31), 0.5), mm: 40 }] },
    { f: ABOVE, name: 'in the tower', fstop: 3.2, shake: 0.003, cam: [{ f: ABOVE, eye: [14.7, 7.32, 29.75], at: [15.62, 7.2, 32], mm: 36 }] },
    { f: ARRIVE, name: 'under the tower', fstop: 3.5, shake: 0.003, cam: [{ f: ARRIVE, eye: [18.6, 1.35, 36.6], at: (t) => v(17.0, 1.2, 33.0).lerp(follow(-0.24)(t), ramp(hide - 60, hide - 10, t)), mm: 40, via: 'line' }, { f: PEEK, eye: [18.4, 1.35, 36.1], mm: 46 }] },
    { f: PEEK, name: 'around the post', fstop: 4, shake: 0.003, cam: [{ f: PEEK, eye: [18.95, 1.72, 36.1], at: [17.5, 1.34, 29], mm: 42, focus: head(jack), via: 'line' }, { f: PEEK + 34, focus: head(jack), via: 'soft' }, { f: PEEK + 50, focus: head(recruit) }] },
    { f: FACES, name: 'one of them faces the gate', fstop: 3.5, shake: 0.003, cam: [{ f: FACES, eye: [18.5, 1.54, 32.4], at: [15.7, 0.98, 12.6], mm: 135 }] },
    { f: PICK, name: 'stone', fstop: 3.2, shake: 0.003, cam: [{ f: PICK, eye: [15.35, 0.86, 34.7], at: (t) => follow(-0.3)(t).lerp(v(16.85, 0.5, 32.75), ramp(grab - 34, grab - 12, t) * (1 - ramp(grab + 8, grab + 34, t))), mm: 34 }] },
    { f: TOSS, name: 'throw', fstop: 5.6, shake: 0.004, cam: [{ f: TOSS, eye: [15.1, 1.72, 36.2], at: [19.0, 1.75, 30.0], mm: 32 }] },
    { f: HIT, name: 'clack', fstop: 3.2, shake: 0.002, cam: [{ f: HIT, eye: [31.75, 1.3, 10.25], at: [28.9, 0.98, 9.05], mm: 40, focus: () => clack() }] },
    { f: WHAT, name: 'what was that', fstop: 3.2, shake: 0.002, cam: [{ f: WHAT, eye: [19.9, 1.4, 15.9], at: [15.3, 1.0, 12.85], mm: 40 }] },
    { f: AWAY, name: 'behind their backs', fstop: 4, shake: 0.002, cam: [{ f: AWAY, eye: [16.7, 1.5, 8.3], at: [16.1, 1.2, 30], mm: 40, focus: head(jack) }] },
    { f: WALLED, name: 'along the fence', fstop: 4, shake: 0.003, cam: [{ f: WALLED, eye: [-1.0, 1.25, 24.4], at: (t) => follow(-0.25)(t), mm: 36 }] },
    { f: ONLY, name: 'only a stone', fstop: 3.2, shake: 0.002, cam: [{ f: ONLY, eye: [31.5, 1.0, 11.7], at: (t) => recruit.headAt(t).add(v(0.1, -0.34, 0)), mm: 34 }] },
    { f: TURN, name: 'the corner', fstop: 3.2, shake: 0.003, cam: [{ f: TURN, eye: [-6.3, 1.45, 21.2], at: (t) => v(-4.4, 1.3, 24.4).lerp(follow(-0.2)(t), ramp(cornered - 24, cornered - 4, t)), mm: 38 }] },
    { f: ALLEY, name: 'alley', fstop: 4, shake: 0.003, cam: [{ f: ALLEY, eye: [-5.7, 1.35, 10.4], at: (t) => follow(-0.24)(t), mm: 34 }] },
    { f: SITS, name: 'the stone on the crate', fstop: 3.2, shake: 0.002, cam: [{ f: SITS, eye: [18.15, 1.38, 10.95], at: [14.95, 0.86, 12.95], mm: 37 }] },
    { f: CORNER, name: 'behind the barrack', fstop: 4, shake: 0.003, cam: [{ f: CORNER, eye: [6.3, 1.36, 6.6], at: (t) => v(3.4, 1.25, 8.6).lerp(follow(-0.18)(t), 0.7), mm: 38 }] },
    { f: CROSS, name: 'behind the fire', fstop: 2.8, shake: 0.002, cam: [{ f: CROSS, eye: [23.6, 1.34, 13.7], at: [7.3, 0.98, 9.0], mm: 60, focus: head(recruit) }, { f: CROSS + 24, focus: head(recruit), via: 'soft' }, { f: CROSS + 44, focus: head(jack), via: 'line' }, { f: MUZZLE, focus: head(jack) }] },
    { f: MUZZLE, name: 'muzzle', fstop: 2.8, shake: 0.004, cam: [{ f: MUZZLE, eye: [2.5, 1.5, 3.3], at: [4.9, 1.42, 4.9], mm: 38 }] },
    { f: CALM + 54, name: 'latch', fstop: 3.2, shake: 0.004, cam: [{ f: CALM + 54, eye: [5.6, 1.42, 3.0], at: (t) => follow(-0.24)(t).lerp(v(3.12, 1.16, 1.42), ramp(f(CALM + 108), f(CALM + 158), t)), mm: 32 }] },
  ] };
});
stage.dialog.lend('veteran', veteran);

/* ───────── Benda di halaman ───────── */
const { from, to } = inShot('ngendap'), fire = campfire(), spare = lantern();
spare.light.removeFromParent();
stage.add((set) => {
  const yard = new T.Group(), put = (o: T.Object3D, x: number, y: number, z: number, turn = 0) => { o.position.set(x, y, z); o.rotation.y = turn; yard.add(o); return o; };
  yard.position.set(...ORIGIN);
  put(fire.group, FIRE.x, 0, FIRE.z); put(crate().group, TABLE.x, 0, TABLE.z, 0.08); put(stool(), 15.6, 0, 12.02); put(stool(), 14.6, 0, 13.06, 1); put(logSeat(0.9), SEATS.joker[0], 0, SEATS.joker[1], (SEATS.joker[2] * Math.PI) / 180);
  put(waterBarrel(), BARREL.x, 0, BARREL.z); put(crate().group, BARREL.x + 0.34, 0, BARREL.z - 0.92, 0.3);
  const spot = put(spare.o, SPARE.x, 0.36, SPARE.z, 0.4);
  set.add(yard);
  return (t) => { yard.visible = t > from - 1; fire.burn(1.25, t); spot.visible = standing.some(([a, b]) => t >= a && t < b); };
});
/** Kuda kapten, tertambat di dekat lonceng. */
export const horse = stage.horse('kuda', { coat: 'bay', ...HORSE });
horse.only(from - 1, to + 2800).idle(from, when.snort - 20);
horse.ear.to(when.cross + 90, 22, 6, 'soft'); horse.look.to(when.cross + 98, 24, 16, 'soft');
{ const s = when.snort - 6; horse.neck.to(s + 6, -16, 3, 'pop'); horse.nod.to(s + 6, 16, 3, 'pop'); horse.nod.to(s + 13, -6, 5, 'soft'); horse.neck.to(s + 14, -2, 9, 'soft'); horse.nod.to(s + 24, 0, 10, 'soft'); horse.ear.to(s + 6, -20, 2, 'pop'); horse.ear.to(s + 40, 8, 10, 'soft'); }

/* ───────── Cahaya: bulan dari look, lentera, dan api unggun ───────── */
export const LANTERN = 0xffc070;
for (const q of flames) lamps.glow(q.from, q.to, { at: q.at, color: LANTERN, power: flicker(2.4, 3), reach: 7 });
lamps.glow(from, to, { at: [FIRE.x, 0.75, FIRE.z], color: 0xff9a48, power: flicker(4.6, 5, 0.3), reach: 9 });
lamps.fill(from, to, { color: 0xb9c9ee, power: (t) => (when.faces.some(([a, b]) => t >= a - 0.5 && t < b - 0.5) ? 0.55 : 0) });
