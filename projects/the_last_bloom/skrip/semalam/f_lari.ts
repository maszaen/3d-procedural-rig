/**
 * Semalam · 7. Lari. Dari gang di samping barak, lewat gerbang, ngarai, tikungan, sampai ke tengah jembatan: satu lari utuh, tidak ada
 * yang dipotong dan tidak ada yang dipindah. Yang mengejar juga berlari sepanjang itu. Di ujung sana ada cahaya yang seharusnya tidak ada.
 */
import * as T from 'three';
import { lantern } from 'rigmo/assets/westProps';
import { getUp } from 'rigmo/sim/acting/actions';
import { doing } from 'rigmo/sim/acting/doing';
import type { Human } from 'rigmo/sim/acting/human';
import { single } from 'rigmo/sim/acting/framing';
import { flat, head } from 'rigmo/sim/acting/moves';
import { sit } from 'rigmo/sim/acting/postures';
import { travel, type Travel } from 'rigmo/sim/acting/travel';
import { aimRifle, carryLantern, shoulderArms } from 'rigmo/studio/acting/drill';
import { flicker } from 'rigmo/studio/acting/lamps';
import { LANTERN } from './d_ngendap';
import { flee, vial } from './e_curi';
import { inShot } from './gudang';
import { bunga, captain, cue, DECK, guard, jack, joker, lamps, leave, porch, ramp, recruit, say, sergeant, show, stage, towerL, towerR, v, veteran, west1, west2, west3, wife } from './panggung';

export const HALT = { x: -53.4, z: DECK.z };
/** Tinggi pijakan di jalan naik ke jembatan dari timur. */
export const slope = (x: number) => DECK.y * Math.min(1, Math.max(0, (DECK.east + 12 - x) / 12));
const FAST = 9;
/** Api lentera penjaga gerbang, si pelawak, dan pos barat: dibawa terus sampai film selesai. */
export const flames: Array<(t: number) => T.Vector3> = [];
/** Kapan senapan di ujung barat diturunkan: diisi adegan berikutnya. */
export const ease = { from: 1e9, to: 1e9 };
/** Lentera di tangan yang terangkat setinggi bahu. */
export const lift = (h: Human, side: 'L' | 'R', from: number, to: number, up: (t: number) => number, slow = 6) => {
  const sd = side === 'L' ? 1 : -1;
  h.pin(side, from, to, (t) => stage.inSet(h.part('chest', t, [0.27 * sd, -0.3 + 0.36 * up(t), 0.2 + 0.14 * up(t)])), { in: slow, out: 0 });
  return carryLantern(stage, h, side, from, to).flame;
};
/** Tempat orang-orang berhenti mengepung, dari tengah lantai jembatan. */
export const RING: Array<[Human, number, number]> = [[guard, -45.6, 1.45], [joker, -45.0, -1.75], [veteran, -44.0, 2.35], [sergeant, -44.4, -2.3], [recruit, -44.7, 0.55]];
export const WEST: Array<[Human, number, number]> = [[west1, -61.2, 0.1], [west2, -60.4, -1.35], [west3, -60.0, 1.35]];
const jam = (n: number) => show.find('lari').f(n);
/** Kapan cahayanya berganti lampu. */
const mark = { ahead: 0, face: 0 };

show.scene('lari', (f) => {
  leave(f(-0.5), captain, wife, bunga, towerL, towerR, porch);
  const rel = (t: number) => Math.round(t - f(0));

  /* ───────── Jack ───────── */
  // Teriakan itu sampai ke gang. Ia membeku, menoleh, lalu lari sekencang-kencangnya.
  const hold = (t: number) => stage.inSet(jack.part('chest', t, [-0.02, -0.185, 0.178])), heard = flee.t - 2;
  say(f(2), 's_teriak', { nod: 0.8 });
  jack.look(heard, 'sadar.2', 4, { sweat: 0.6, mouthOpen: 0.1 }).pose(heard, { bend: -3 }, 5, 'soft').gaze(heard + 2, () => v(2, 1.6, 0), 0.95, 6).look(heard + 14, 'takut.1', 6, { sweat: 0.8 }).gaze(heard + 18, () => v(8, 1.2, 40), 0.6, 6).pose(heard + 16, { bend: 0 }, 6, 'soft');
  jack.hand(heard + 4, 'R', 'cengkeram', 8, { roll: -38, flex: 24, dev: 4 });
  const j = doing(stage, jack, heard + 18), way: Array<[number, number]> = [[-4.1, 24.0], [-1.2, 26.4], [6, 28.0], [13, 28.7], [17.4, 29.7], [19.3, 32.2], [21.2, 37], [22.5, 46], [22.2, 58], [21.1, 72], [21.1, 86], [21.8, 100], [20.4, 111.5], [16.2, 120.4], [8.5, 125.6], [-2, 127.2], [-16, DECK.z], [-34, DECK.z + 0.1], [HALT.x, HALT.z]];
  j.go(way, { speed: FAST, swing: [1, 0], floor: (x) => slope(x), eyes: null });
  const run = j.way as Travel, past = (test: (p: T.Vector3) => boolean) => { let t = run.from; while (t < run.arrive && !test(run.at(t))) t += 1; return t; };
  const YARD = run.from + 20, OPEN = past((p) => p.x > 5.2 && p.z < 40), GATE = past((p) => p.x > 16.4 && p.z < 40), OUT = past((p) => p.z > 45), DEEP = past((p) => p.z > 79), BEND = past((p) => p.z > 104), ROAD = past((p) => p.x < -4 && p.z > 100), AHEAD = past((p) => p.x < -39), stop = run.arrive;
  stage.footsteps(jack, 'lari tanah', run.from, past((p) => p.x < DECK.east && p.z > 100), 1); stage.footsteps(jack, 'lari jembatan', past((p) => p.x < DECK.east && p.z > 100), run.to, 1);
  // Mulutnya tertutup, matanya ke depan. Di ngarai ia menoleh sekali: lentera, makin dekat.
  jack.look(run.from + 6, 'kesal.1', 6, { mouthOpen: 0, sweat: 0.8 }).gaze(run.from + 12, null, 0, 10);
  const behind = (t: number) => { const p = jack.headAt(t); return v(p.x + (p.z > 118 && p.x < 10 ? 8 : 0), p.y, p.z + (p.z > 118 && p.x < 10 ? 0.4 : -8)); };
  jack.gaze(DEEP + 8, behind, 0.85, 7).look(DEEP + 12, 'takut.3', 6, { sweat: 1 }).gaze(DEEP + 23, null, 0, 7).look(DEEP + 27, 'kesal.1', 7, { mouthOpen: 0, sweat: 1 });
  // Sebentar lagi hutan, sebentar lagi rumah.
  jack.look(ROAD + 34, 'polos.1', 12, { spark: 0.3, sweat: 0.9, tear: 0 });

  /* ───────── Ujung barat: tiga orang pos seberang keluar dari gelap ───────── */
  const LIGHT = AHEAD + 8;
  jack.look(LIGHT + 12, 'sadar.3', 4, { sweat: 0.9 }); cue(LIGHT + 24, 'mengerem', 1);
  WEST.forEach(([h, x, dz], i) => {
    const side = i === 2 ? 1 : -1, late = [0, 8, 12][i];
    h.pose(f(-0.5), { ...flat, x: -67.2 - 0.05 * late, z: DECK.z + side * (4.9 + late * 0.03), y: DECK.y, yaw: 70 }, 1, 'cut').look(f(-0.5), 'tenang', 1, {}, 'cut').gaze(f(-0.5), head(jack), 0.6, 0.1);
    const out = travel(h, LIGHT - 24 + late, [[-65.6, DECK.z + side * 2.5], [-63.6, DECK.z + side * 1.2 + dz * 0.4], [x, DECK.z + dz]], { speed: 4.4, swing: i ? [0, 0] : [0, 1], turn: 90 });
    h.look(LIGHT + late, 'marah.1', 6); stage.footsteps(h, 'lari jembatan', LIGHT + late, out.to, 0.45);
  });
  cue(LIGHT + 34, 'senapan dikokang', 1);
  const breast = (t: number) => stage.inSet(jack.part('chest', t, [0, -0.12, 0]));
  for (const h of [west2, west3]) aimRifle(stage, h, LIGHT - 10, 1e6, breast, (t) => ramp(LIGHT + 14, LIGHT + 32, t) * (1 - ramp(ease.from, ease.to, t)));
  // Terengah. Ke depan senapan, ke belakang lentera.
  const FACE = stop + 6, front = () => v(-60, DECK.y + 1.4, DECK.z), LEN = rel(FACE) + 84;
  jack.pin('R', heard + 4, f(LEN) + 22, hold, { in: 10, out: 10, by: 'palm' });
  jack.gaze(FACE - 10, front, 0.7, 9).look(FACE - 4, 'takut.1', 8, { sweat: 1 }).gaze(FACE + 24, (t) => v(jack.headAt(t).x + 8, DECK.y + 1.2, DECK.z + 4.4), 0.95, 9).look(FACE + 28, 'takut.3', 7, { sweat: 1 }).gaze(FACE + 52, front, 0.8, 9).look(FACE + 58, 'sedih.2', 10, { sweat: 0.8, tear: 0.3 });
  for (let i = 0; i < 8; i++) jack.kick(FACE - 12 + i * 13, 'bend', -4.5, 1.1, 13);
  cue(FACE - 6, 'terengah', 1); vial.grab(heard + 10, f(LEN) + 14, 'R', { ease: 6 });

  /* ───────── Pengejar ───────── */
  const floor = (x: number) => slope(x), rest = (dz: number): Array<[number, number]> => way.slice(6, -1).map(([x, z], i): [number, number] => { const on = i > 8; return [x + (on ? 0 : dz * 0.42), z + (on ? dz * 0.9 : i > 6 ? dz * 0.5 : 0)]; });
  const last = (h: Human) => { const q = RING.find((r) => r[0] === h)!; return [q[1], DECK.z + q[2]] as [number, number]; }, lane = (h: Human) => RING.find((r) => r[0] === h)![2];
  const chase = (h: Human, t: number, first: Array<[number, number]>, speed: number, swing: [number, number]) => {
    const r = travel(h, t, [...first, ...rest(lane(h)), last(h)], { speed, swing, floor, turn: -90 + lane(h) * 4 });
    h.look(t + 4, 'marah.1', 6).gaze(t + 6, head(jack), 0.4, 8);
    return r;
  };
  // Penjaga gerbang: berbalik, melihatnya, mencegat, dan luput sejengkal.
  guard.pose(f(-0.5), { ...flat, x: 26.4, z: 34.1, y: 0, yaw: 96 }, 1, 'cut').look(f(-0.5), 'bosan.1', 1, {}, 'cut').gaze(f(-0.5), null, 0, 0.1).gaze(f(8), () => v(6, 1.4, 14), 0.95, 6).look(f(10), 'sadar.3', 5);
  const g = doing(stage, guard, f(12)).face(-118, { swivel: 340, swing: 0 }); guard.gaze(g.t - 4, head(jack), 0.9, 6);
  say(Math.max(g.t + 4, GATE - 62), 'p_itu', { nod: 0.6, gain: 1.4 });
  g.until(GATE - 46).go([[21.7, 33.0]], { speed: 5, swing: 0, turn: -122, eyes: head(jack) });
  const lunge = GATE + 3; guard.pose(lunge - 4, { bend: 24, twist: 16 }, 5, 'pop').pin('R', lunge - 5, lunge + 6, (t) => { const s = stage.inSet(guard.part('chest', t, [-0.16, -0.02, 0])), d = jack.headAt(t).add(v(0.45, -0.32, 0.1)).sub(s); return s.add(d.clampLength(0.2, 0.55)); }, { in: 6, out: 12, by: 'palm' }).hand(lunge - 5, 'R', 'cakar', 5, {}).pose(lunge + 8, { bend: 0, twist: 0 }, 12, 'soft').hand(lunge + 12, 'R', 'kepal', 8).look(lunge - 2, 'marah.1', 4);
  g.until(lunge + 8); const chased = chase(guard, g.t, [[21.5, 35.6]], 8.5, [0, 1]);
  // Para pemain dadu: menoleh ke teriakan itu, melompat berdiri, mencari, dan melihatnya keluar dari balik barak.
  const seat = (h: Human, x: number, z: number, yaw: number) => { const a = (yaw * Math.PI) / 180; return { ...flat, x: x + Math.sin(a) * 0.3, z: z + Math.cos(a) * 0.3, y: 0, yaw, ...sit(h, { seat: 0.4, back: 0.3, wide: 0.13 }), bend: 17, hp: -4 }; };
  const crew: Array<[Human, number, number, number, number]> = [[recruit, 16.58, 12.98, -90, 0], [joker, 14.58, 12.86, 86, 4], [veteran, 15.62, 14.02, 180, 9]], runs: Travel[] = [];
  for (const [h, x, z, yaw, late] of crew) {
    h.pose(f(-0.5), seat(h, x, z, yaw) as never, 1, 'cut').look(f(-0.5), 'sadar.3', 1, {}, 'cut').gaze(f(-0.5), () => v(4, 1.4, 1), 0.9, 0.1).hand(f(-0.5), 'A', 'santai', 1, {}, 'cut');
    const up = getUp(h, YARD - 7 + late, { slow: 0.62 }); h.pose(YARD - 7 + late, { hp: 0, bend: 0 }, 8, 'soft').gaze(YARD + 8 + late, () => v(3, 1.4, 19), 0.9, 7).gaze(OPEN + 1 + late * 0.6, head(jack), 0.95, 5).look(OPEN + 4 + late * 0.6, 'marah.1', 5);
    // Mereka celingukan dulu. Sampai di gerbang satu setengah sampai dua setengah detik sesudahnya.
    runs.push(chase(h, Math.max(up.to + 6, GATE + (h === recruit ? -35 : h === joker ? -26 : -16)), h === veteran ? [[17.6, 24], [19.6, 31.4]] : h === recruit ? [[18.6, 20.5], [20.2, 31.2]] : [[13.6, 16.5], [16.8, 26], [18.8, 31]], h === recruit ? 8.5 : h === joker ? 8.4 : 8.3, h === joker ? [1, 0] : [1, 1]));
  }
  void runs;
  // Lentera di sebelah tempat duduk si pelawak: diambilnya sambil berdiri.
  const LAMP0 = v(14.25, 0, 12.3), taken = YARD + 9;
  joker.pin('R', YARD - 3, YARD + 7, () => LAMP0.clone().setY(0.36), { in: 7, out: 4, by: 'palm' });
  flames.push(lift(guard, 'L', f(-0.5), 1e6, (t) => 0.35 + 0.25 * ramp(GATE - 10, GATE, t) + 0.3 * ramp(FACE, FACE + 50, t)), lift(joker, 'R', taken, 1e6, (t) => 0.6 * ramp(taken + 8, taken + 34, t) + 0.15 * ramp(FACE, FACE + 50, t), 16));
  const standing = lantern(); standing.light.removeFromParent();
  stage.things.prop(() => standing.o, (t) => (t < show.find('ngendap').from - 1 || t >= taken ? null : { p: stage.world(LAMP0.clone().setY(0.36)) }));
  shoulderArms(stage, recruit, OUT - 4, f(LEN) - 0.5);
  // Sersan: keluar dari gudang, menarik loncengnya, lalu ikut mengejar.
  sergeant.gaze(f(10), () => v(4.7, 1.9, 1), 0.8, 6).look(f(8), 'marah.3', 5);
  const s = doing(stage, sergeant, Math.max(f(46), GATE - 62));
  sergeant.gaze(s.t + 6, head(jack), 0.7, 9).look(s.t + 6, 'marah.1', 7);
  const boss = chase(sergeant, s.t, [[8.5, 6.5], [15.2, 20], [18.9, 31]], 8.6, [1, 1]);
  void chased; void boss;
  for (const [h, k] of [[guard, 0.5], [sergeant, 0.35]] as const) stage.footsteps(h, 'lari tanah', OUT, ROAD, k);
  for (let i = 0; i < 20; i++) cue(f(4 + i * 13), 'lonceng', Math.max(0.1, 1 - i * 0.055));
  cue(ROAD, 'sungai malam', 0.7);
  flames.push(lift(west1, 'L', f(-0.5), 1e6, (t) => 0.3 + 0.55 * ramp(LIGHT + 8, LIGHT + 26, t)));
  mark.ahead = AHEAD; mark.face = FACE;

  /* ───────── Kamera ───────── */
  const face = (dy = -0.2) => (t: number) => jack.headAt(t).add(v(0, dy, 0));
  // Berlari di sampingnya: kameranya di depan bahunya, ikut laju badannya, bukan ikut langkahnya.
  const beside = (t: number) => { const p = run.at(t), q = run.at(Math.min(run.arrive, t + 6)), d = q.clone().sub(p).setY(0).normalize(); return p.add(v(d.x * 2.5 - d.z * 1.35, 1.36, d.z * 2.5 + d.x * 1.35)).toArray(); };
  return { len: LEN, setups: [
    { f: 0, name: 'he hears it', fstop: 3.2, shake: 0.004, cam: [{ f: 0, eye: [-3.55, 1.42, 25.6], at: (t) => face(-0.16)(t), mm: 40 }] },
    { f: rel(YARD), name: 'the yard', fstop: 5.6, shake: 0.004, cam: [{ f: rel(YARD), eye: [14.2, 0.62, 8.2], at: [15.5, 1.15, 13.2], mm: 32 }] },
    { f: rel(OPEN) - 2, name: 'out in the open', fstop: 4, shake: 0.004, cam: [{ f: rel(OPEN) - 2, eye: [16, 1.3, 17], at: (t) => face(-0.34)(t), mm: 66 }] },
    { f: rel(GATE) - 4, name: 'gate', fstop: 5.6, shake: 0.005, cam: [{ f: rel(GATE) - 4, eye: [24.0, 0.85, 45.8], at: (t) => v(20.2, 1.6, 31.5).lerp(face(-0.15)(t), ramp(GATE + 8, GATE + 26, t)), mm: 32 }] },
    { f: rel(OUT), name: 'canyon', fstop: 4, shake: 0.003, cam: [{ f: rel(OUT), eye: [22.6, 1.5, 108], at: (t) => face(-0.25)(t), mm: 165 }] },
    { f: rel(DEEP), name: 'beside him', fstop: 2.8, shake: 0.007, cam: [{ f: rel(DEEP), eye: beside, at: (t) => face(-0.14)(t), mm: 32 }] },
    { f: rel(BEND), name: 'the bend', fstop: 5.6, shake: 0.004, cam: [{ f: rel(BEND), eye: [12.6, 1.05, 128.6], at: (t) => face(-0.2)(t), mm: 44 }] },
    { f: rel(ROAD) + 27, name: 'long bridge', fstop: 4, shake: 0.002, cam: [{ f: rel(ROAD) + 27, eye: [-62.5, DECK.y + 1.5, DECK.z + 0.55], at: (t) => face(-0.35)(t), mm: 135 }] },
    { f: rel(AHEAD), name: 'lights ahead', fstop: 5, shake: 0.004, cam: [{ f: rel(AHEAD), eye: [-46.8, DECK.y + 1.45, DECK.z + 1.0], at: [-60, DECK.y + 1.15, DECK.z - 0.1], mm: 33 }] },
    { f: rel(FACE), name: 'trapped', fstop: 2.5, shake: 0.007, cam: [{ ...single(jack, jam, rel(FACE) + 4, { f: rel(FACE), size: 'close', from: 24, mm: 50, x: 0.14 }), via: 'line' }, single(jack, jam, rel(FACE) + 4, { f: LEN, size: 'close', from: 24, mm: 50, x: 0.14, tight: 1.08 })] },
  ] };
});

/* ───────── Cahaya lentera ───────── */
const { from, to } = inShot('lari'), [one, two, west] = flames;
lamps.glow(from, to, { at: one, color: LANTERN, power: flicker(2.3, 3), reach: 7 });
lamps.glow(from, to, { at: two, color: LANTERN, power: flicker(2.2, 7), reach: 7 });
lamps.glow(from, to, { at: west, color: LANTERN, power: (t) => (t < mark.ahead - 20 ? 0 : 3.0), reach: 8.5 });
lamps.fill(from, to, { color: 0xc6d2f0, power: (t) => (t > mark.face - 0.5 ? 0.75 : 0.35) });
