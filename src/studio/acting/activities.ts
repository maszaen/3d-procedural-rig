/**
 * Kesibukan warga yang siap pakai: satu fungsi = satu kejadian kecil lengkap dengan orangnya, bendanya, dan wajahnya, berjalan
 * sepanjang film. Letaknya di ruang set, `yaw` 0 = menghadap penonton.
 *
 *   juggler(crowd, { id: 'jeruk', look: 'btr_ellis', seed: 21 }, { x: -1.7, z: -4.7 });
 *   tag(crowd, [{ id: 'anak_a', look: 'billy', scale: 0.7 }, { id: 'anak_b', look: 'billy', scale: 0.7 }], { x: -7, z: 8 });
 */
import * as T from 'three';
import { balloons, banjo, broom, candyRack, fruit, hammer, handFan, ladder, mug, seesaw, stilt, type Fruit } from '../../assets/fair';
import { hoop } from '../../assets/slapstick';
import { waterBarrel } from '../../assets/westProps';
import type { V3 } from '../../sim/acting/human';
import { wave } from '../../sim/acting/moves';
import { loop, run, type Way } from '../../sim/acting/run';
import type { Crowd, Folk, Spot } from './crowd';

const TAU = Math.PI * 2, DEG = Math.PI / 180, still = { in: 0, out: 0 };
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z), UP = v(0, 1, 0);
/** Letak di dalam putaran `n` frame, 0..n, juga untuk waktu sebelum film mulai. */
const cycle = (t: number, n: number) => ((t % n) + n) % n;
/** Putaran benda (radian) di tempat yang menghadap `yaw` derajat. */
const turned = (yaw: number, x: number, y = 0, z = 0) => new T.Quaternion().setFromAxisAngle(UP, yaw * DEG).multiply(new T.Quaternion().setFromEuler(new T.Euler(x, y, z)));
/** Jalur berputar sejauh `points`, ditempuh `speed` meter per frame. */
export interface Track { points: V3[]; speed?: number; /** meter saat film mulai */ start?: number }

/* ───────── Di satu tempat ───────── */

/** Main sulap tiga buah. */
export function juggler(c: Crowd, who: Folk, at: Spot & { fruit?: Fruit; size?: number }) {
  const { yaw = 0 } = at, on = c.frame(at), body = c.frame({ ...at, yaw: yaw + 8 }), h = c.person(who, at.x, at.z, yaw + 8);
  h.pose(c.from, { A: [0.05, -0.46, 0.56], hip: 0.95, stance: 0.13 }, 1, 'cut').gaze(c.from, (t) => on(0.15 * wave(t, 24), 2.35 + 0.12 * wave(t, 12), 0.45), 0.5, 1);
  c.always(h, 'ly', (t) => 0.11 * wave(t, 16));
  c.always(h, 'ry', (t) => 0.11 * wave(t, 16, 0.5));
  c.always(h, 'hip', (t) => 0.02 * wave(t, 16, 0.2));
  c.always(h, 'hr', (t) => 7 * wave(t, 24));
  c.moods(h, ['ngeden.3', 'senang.1', 'ngeden.3', 'senang.2', 'kagum.1'], 40);
  for (let k = 0; k < 3; k++) c.prop(() => fruit(at.fruit ?? 'orange', at.size ?? 0.062), (t) => {
    // Naik dari satu tangan, turun di tangan satunya, diam sebentar di telapak.
    const p = t / 24 + (k * 2) / 3, side = Math.floor(p) % 2 ? 1 : -1, u = p - Math.floor(p), f = Math.min(1, u / 0.7);
    const x = u < 0.7 ? side * (-0.2 + 0.4 * f) : side * (0.2 + 0.03 * Math.sin((u - 0.7) * 10)), y = 1.12 + (u < 0.7 ? 4 * 0.92 * f * (1 - f) : -0.05 * Math.sin(((u - 0.7) / 0.3) * Math.PI));
    return { p: c.world(body(x, y, 0.4)), e: [t * 0.2, 0, 0] };
  });
  return h;
}
/** Penonton yang bertepuk tangan. */
export function clapper(c: Crowd, who: Folk, at: Spot) {
  const h = c.nosy(c.person(who, at.x, at.z, at.yaw ?? 0), 3);
  h.pose(c.from, { A: [0.12, -0.02, 0.56], hip: 0.965 }, 1, 'cut');
  for (const k of ['lx', 'rx'] as const) c.always(h, k, (t) => -0.26 * Math.max(0, wave(t, 7)));
  c.always(h, 'y', (t) => 0.06 * Math.max(0, wave(t, 20)));
  c.always(h, 'hr', (t) => 6 * wave(t, 40));
  return c.moods(h, ['kagum.2', 'tawa.1', 'senang.3', 'senang.2'], 30, 8);
}
/** Duduk memetik banjo, kakinya mengetuk mengikuti musik. Tempat duduknya ditaruh sendiri. */
export function banjoPlayer(c: Crowd, who: Folk, at: Spot) {
  const { yaw = 0 } = at, { beat } = c, on = c.frame(at), h = c.person(who, at.x, at.z, yaw);
  h.pose(c.from, { hip: 0.52, LF: [0.14, -0.62, 0.62], RF: [0.16, -0.62, 0.55], bend: 4, L: [0.3, -0.05, 0.6], R: [-0.05, -0.55, 0.45] }, 1, 'cut');
  c.moods(h, ['senang.1', 'lega.2', 'senang.3', 'tawa.2'], 44);
  c.always(h, 'rfy', (t) => 0.1 * Math.max(0, wave(t, beat)));
  c.always(h, 'hp', (t) => 7 * wave(t, beat));
  c.always(h, 'hr', (t) => 8 * wave(t, beat * 4));
  c.always(h, 'side', (t) => 4 * wave(t, beat * 4));
  c.prop(banjo, (t) => ({ p: c.world(on(-0.1, 0.98 + 0.012 * wave(t, beat), 0.3)), e: [0, yaw * DEG, 0.38 + 0.03 * wave(t, beat)] }));
  return h.pin('R', c.from, c.to, (t) => on(-0.1, 0.98 + 0.06 * wave(t, 5), 0.36), still).pin('L', c.from, c.to, (t) => on(0.32 + 0.07 * wave(t, 37), 1.15, 0.35), still);
}
/** Sepasang orang berdansa berputar. */
export function dancers(c: Crowd, pair: [Folk, Folk], at: Spot) {
  const { yaw = 0 } = at, on = c.frame(at);
  return pair.map((who, i) => {
    const o = i / 2, a = (t: number) => (t / (c.beat * 7) + o) * TAU, h = c.person(who, at.x, at.z, yaw);
    h.pose(c.from, { hip: 0.94, stance: 0.08, L: [0.42, 0.05, 0.6], R: [0.42, 0.05, 0.6] }, 1, 'cut');
    c.moods(h, i ? ['tawa.1', 'senang.3', 'senang.2'] : ['senang.3', 'cinta.1', 'tawa.2'], 36);
    c.walk(h, (t) => on(0.4 * Math.cos(a(t)), 0, 0.4 * Math.sin(a(t))));
    c.always(h, 'yaw', (t) => yaw - 90 - (a(t) * 180) / Math.PI, true);
    c.always(h, 'y', (t) => 0.09 * Math.abs(wave(t, c.beat * 2)));
    c.always(h, 'hr', (t) => 12 * wave(t, c.beat * 4, o));
    c.always(h, 'ly', (t) => 0.2 * wave(t, c.beat * 4));
    c.always(h, 'ry', (t) => 0.2 * wave(t, c.beat * 4, 0.5));
    return h;
  });
}
/** Penjual balon dengan segenggam balon yang melayang. */
export function balloonSeller(c: Crowd, who: Folk, at: Spot & { balloons?: number }) {
  const h = c.nosy(c.person(who, at.x, at.z, at.yaw ?? 0), 5, ['bingung.2', 'sadar.3']);
  h.pose(c.from, { L: [0.18, 0.66, 0.34], R: [0.3, -0.25, 0.5], hip: 0.965 }, 1, 'cut');
  c.always(h, 'lx', (t) => 0.08 * wave(t, 46));
  c.always(h, 'rx', (t) => 0.12 * wave(t, 30));
  c.always(h, 'ry', (t) => 0.1 * wave(t, 15));
  c.always(h, 'hr', (t) => 6 * wave(t, 60));
  c.moods(h, ['senang.2', 'teriak.1', 'senang.1', 'polos.2'], 38);
  c.stage.add((set) => {
    const bunch = balloons(at.balloons ?? 11);
    set.add(bunch.group);
    return (t) => { bunch.group.position.copy(h.part('L', t)); bunch.wave(t, 0.05 * wave(t, 80), 0.03 * wave(t, 66)); };
  });
  return h;
}
/** Anak melompat-lompat menggapai sesuatu di atasnya. */
export function reacher(c: Crowd, who: Folk, at: Spot & { target: V3 }) {
  const h = c.person(who, at.x, at.z, at.yaw ?? 0);
  h.pose(c.from, { R: [0.12, 0.92, 0.25], L: [0.35, 0.2, 0.2], hip: 0.96 }, 1, 'cut').gaze(c.from, at.target, 0.7, 1);
  c.always(h, 'y', (t) => 0.26 * Math.max(0, wave(t, 17)) ** 0.8);
  c.always(h, 'hip', (t) => -0.12 * Math.max(0, -wave(t, 17)));
  c.always(h, 'ry', (t) => 0.12 * wave(t, 17));
  c.always(h, 'high', () => 0.4);
  return c.moods(h, ['ngeden.3', 'kagum.1', 'ngeden.1', 'sedih.1'], 26);
}
/** Menyapu bolak-balik di jalur 2,6 m, debunya mengepul. */
export function sweeper(c: Crowd, who: Folk, at: Spot) {
  const { yaw = 0 } = at, on = c.frame(at), h = c.nosy(c.person(who, at.x, at.z, yaw + 10), 6);
  const go = (t: number) => 1.3 * wave(t, 420), swing = (t: number) => wave(t, 22);
  h.pose(c.from, { hip: 0.93, bend: 12, stance: 0.14 }, 1, 'cut');
  c.walk(h, (t) => on(go(t), 0, 0));
  c.always(h, 'twist', (t) => 16 * swing(t));
  c.always(h, 'hr', (t) => 5 * wave(t, 44));
  c.moods(h, ['ngeden.1', 'lega.1', 'kesal.1', 'tiup.1'], 42);
  const low = (t: number) => on(go(t) + 0.42 * swing(t), 0.02, 0.48), top = (t: number) => on(go(t) - 0.05 * swing(t), 1.36, 0.2), q = new T.Quaternion();
  h.pin('R', c.from, c.to, (t) => low(t).lerp(top(t), 0.62), still).pin('L', c.from, c.to, (t) => low(t).lerp(top(t), 0.9), still);
  c.prop(broom, (t) => ({ p: c.world(low(t)), q: q.setFromUnitVectors(UP, top(t).sub(low(t)).normalize()).clone() }));
  const side = c.frame({ x: 0, z: 0, yaw })(0.7, 0.2, 0).toArray() as V3;
  for (let t = 6; t < c.to; t += 22) c.stage.bursts.add('puff', t, c.world(on(go(t) + 0.5, 0.06, 0.6)), { n: 2, size: 0.055, speed: 0.4, dir: side });
  return h;
}
/** Bergosip di balik kipas. Dua orang saling menghadap, mukanya sedikit ke penonton. */
export function gossip(c: Crowd, pair: Array<Folk & Spot & { fan?: number }>) {
  return pair.map((p, i) => {
    const { yaw = 0 } = p, o = i / 2, h = c.nosy(c.person(p, p.x, p.z, yaw), 2 + i * 1.5, ['sadar.2', 'jijik.1', 'sadar.3']);
    h.pose(c.from, { R: [-0.02, 0.05, 0.5], L: [0.2, -0.55, 0.3], hip: 0.965, hy: -yaw * 0.35 }, 1, 'cut');
    c.always(h, 'bend', (t) => 7 + 6 * wave(t, 64, o));
    c.always(h, 'hr', (t) => 8 * wave(t, 32, o));
    c.always(h, 'ly', (t) => 0.25 * Math.max(0, wave(t, 26, o)));
    c.moods(h, i ? ['tawa.2', 'sadar.3', 'licik.1', 'tawa.1'] : ['licik.4', 'tawa.1', 'selidik.1', 'senang.3'], 32, i * 8);
    c.prop(() => handFan(p.fan ?? [0x3f9f8f, 0xf5b83d][i % 2]), (t) => ({ p: h.part('R', t).add(v(0, 0.04, 0)), e: [0, yaw * DEG, 0.42 * wave(t, 6, o)] }));
    return h;
  });
}
/** Dua kawan lama bertemu: yang satu melambai, yang lain bercerita dengan tangannya. */
export function oldFriends(c: Crowd, [a, b]: [Folk & Spot, Folk & Spot]) {
  const p = c.person(a, a.x, a.z, a.yaw ?? 0), q = c.person(b, b.x, b.z, b.yaw ?? 0);
  p.pose(c.from, { hip: 0.965, R: [0.2, 0.7, 0.4], L: [0.2, -0.5, 0.4] }, 1, 'cut');
  q.pose(c.from, { hip: 0.96, L: [0.25, 0.1, 0.55], R: [0.25, -0.2, 0.5] }, 1, 'cut');
  c.always(p, 'rx', (t) => 0.22 * wave(t, 15));
  c.always(p, 'ry', (t) => 0.12 * wave(t, 30));
  c.always(p, 'bend', (t) => 5 + 7 * Math.abs(wave(t, 40)));
  c.always(p, 'hr', (t) => 8 * wave(t, 52));
  c.moods(p, ['tawa.1', 'senang.3', 'senang.2'], 34);
  c.always(q, 'ly', (t) => 0.25 * wave(t, 24));
  c.always(q, 'lz', (t) => 0.2 * wave(t, 24, 0.25));
  c.always(q, 'bend', (t) => 4 + 6 * Math.abs(wave(t, 40, 0.4)));
  c.always(q, 'hr', (t) => 9 * wave(t, 46, 0.3));
  c.moods(q, ['senang.2', 'tawa.2', 'sadar.3'], 38, 12);
  return [p, q];
}
/** Anak yang melompat kegirangan sambil berputar ke kiri dan kanan. */
export function hopper(c: Crowd, who: Folk, at: Spot) {
  const h = c.person(who, at.x, at.z, at.yaw ?? 0);
  h.pose(c.from, { A: [0.5, 0.35, 0.2], hip: 0.96 }, 1, 'cut');
  c.always(h, 'y', (t) => 0.24 * Math.max(0, wave(t, 16)) ** 0.8);
  c.always(h, 'hip', (t) => -0.1 * Math.max(0, -wave(t, 16)));
  c.always(h, 'yaw', (t) => 40 * wave(t, 96));
  c.always(h, 'ly', (t) => 0.4 * wave(t, 16));
  c.always(h, 'ry', (t) => 0.4 * wave(t, 16));
  return c.moods(h, ['senang.3', 'tawa.1', 'senang.1'], 32);
}
/** Naik tangga, memaku sesuatu di (x, z). Dilihat dari belakangnya. */
export function nailer(c: Crowd, who: Folk, at: Spot) {
  const { yaw = 0 } = at, on = c.frame(at), feet = on(-0.18, 0, 0.42), h = c.person(who, feet.x, feet.z, yaw + 160, 1.45);
  h.pose(c.from, { hip: 0.9, L: [0.1, 0.35, 0.6], R: [0.3, 0.55, 0.2], stance: 0.08 }, 1, 'cut');
  c.moods(h, ['ngeden.3', 'kesal.1', 'ngeden.1'], 36);
  // Angkat pelan sembilan frame, pukul dua frame, pantul.
  const blow = (t: number, up: number, down: number) => { const u = cycle(t, 16); return u < 9 ? up * (u / 9) : down * Math.min(1, (u - 9) / 2) * (1 - Math.max(0, (u - 12) / 4)); };
  c.always(h, 'ry', (t) => blow(t, 0.1, -0.42));
  c.always(h, 'rz', (t) => blow(t, -0.1, 0.4));
  c.always(h, 'hp', (t) => 4 * wave(t, 16));
  c.prop(() => ladder(2.9), () => ({ p: c.world(on(-0.18, 0, 0.72)), q: turned(yaw, -0.2) }));
  c.prop(hammer, (t) => ({ p: h.part('R', t), q: turned(yaw, -0.9 + 0.9 * Math.max(0, wave(t, 16, 0.4)), Math.PI) }));
  return h;
}
/** Dua anak naik jungkat-jungkit. */
export function seesawKids(c: Crowd, kids: [Folk, Folk], at: Spot) {
  const { yaw = 0 } = at, tip = (t: number) => 0.2 * wave(t, 40), on = c.frame({ ...at, yaw: yaw + 90 });
  c.stage.add((set) => {
    const s = seesaw();
    s.group.position.copy(c.world(v(at.x, 0, at.z)));
    s.group.rotation.y = yaw * DEG;
    set.add(s.group);
    return (t) => { s.plank.rotation.z = tip(t); };
  });
  return kids.map((who, i) => {
    const s = i ? 1 : -1, h = c.person(who, at.x, at.z, yaw + (i ? -90 : 90)), seat = (t: number) => on(0, 0.62 + 1.25 * Math.sin(tip(t)) * s, s * 1.22 * Math.cos(tip(t)));
    h.pose(c.from, { hip: 0.34, air: 1, LF: [0.2, -0.62, 0.3], RF: [0.2, -0.62, 0.3], A: [0.02, -0.5, 0.5] }, 1, 'cut');
    c.walk(h, seat);
    c.always(h, 'y', (t) => seat(t).y - 0.24, true);
    c.always(h, 'bend', (t) => 6 * wave(t, 40, i ? 0.5 : 0));
    c.always(h, 'hat', (t) => 0.05 * Math.max(0, s * wave(t, 40, -0.2)));
    return c.moods(h, ['tawa.1', 'senang.3', 'teriak.1', 'tawa.2'], 28, s * 5 + 5);
  });
}
/** Menjemur baju, bergeser sepanjang jemurannya. Jemurannya sendiri dari `Fairground.laundry`. */
export function launderer(c: Crowd, who: Folk, at: Spot & { along?: number }) {
  const h = c.nosy(c.person(who, at.x, at.z, at.yaw ?? 0), 8), side = c.frame({ x: 0, z: 0, yaw: at.along ?? 0 });
  h.pose(c.from, { A: [0.2, 0.62, 0.42], hip: 0.985 }, 1, 'cut');
  c.always(h, 'lx', (t) => 0.22 * wave(t, 48));
  c.always(h, 'rx', (t) => 0.22 * wave(t, 48, 0.5));
  c.always(h, 'ly', (t) => 0.12 * wave(t, 24));
  c.always(h, 'ry', (t) => 0.12 * wave(t, 24, 0.5));
  c.always(h, 'x', (t) => side(0.7 * wave(t, 190), 0, 0).x);
  c.always(h, 'z', (t) => side(0.7 * wave(t, 190), 0, 0).z);
  return c.moods(h, ['tiup.1', 'senang.5', 'lega.2'], 44);
}
/** Lompat tali: dua memutar, satu melompat. */
export function jumpRope(c: Crowd, turners: [Folk, Folk], jumper: Folk, at: Spot) {
  const { yaw = 0 } = at, on = c.frame(at), turn = (t: number) => (t / 18) * TAU;
  const ends = turners.map((who, i) => {
    const s = i ? 1 : -1, p = on(s * 1.7, 0, 0), h = c.person(who, p.x, p.z, yaw - s * 90);
    h.pose(c.from, { R: [0.1, -0.2, 0.6], L: [0.3, -0.6, 0.2], hip: 0.96 }, 1, 'cut');
    c.always(h, 'ry', (t) => 0.3 * Math.cos(turn(t)));
    c.always(h, 'rx', (t) => s * 0.3 * Math.sin(turn(t)));
    c.always(h, 'hr', (t) => 6 * wave(t, 36));
    return c.moods(h, ['senang.2', 'tawa.1', 'senang.1'], 34);
  });
  c.stage.things.swing({ a: (t) => ends[0].part('R', t), b: (t) => ends[1].part('R', t), angle: turn, out: c.frame({ x: 0, z: 0, yaw })(0, 0, 1) });
  const h = c.person(jumper, at.x, at.z, yaw + 180);
  h.pose(c.from, { A: [0.4, -0.3, 0.15], hip: 0.95 }, 1, 'cut');
  c.always(h, 'y', (t) => 0.24 * Math.max(0, -Math.cos(turn(t) + 0.35)));
  for (const k of ['ly', 'ry'] as const) c.always(h, k, (t) => 0.3 * -Math.cos(turn(t)));
  c.moods(h, ['senang.3', 'tawa.1', 'ngeden.3'], 30);
  return [...ends, h];
}
/** Pedagang yang memanggil pembeli sambil melambai. */
export function hawker(c: Crowd, who: Folk, at: Spot) {
  const h = c.nosy(c.person(who, at.x, at.z, at.yaw ?? 0), 4);
  h.pose(c.from, { R: [0.3, 0.6, 0.3], L: [0.2, -0.3, 0.5], hip: 0.965 }, 1, 'cut');
  c.always(h, 'rx', (t) => 0.25 * wave(t, 18));
  c.always(h, 'hr', (t) => 8 * wave(t, 36));
  c.always(h, 'hip', (t) => 0.015 * wave(t, 18));
  return c.moods(h, ['teriak.1', 'senang.2', 'teriak.1', 'senang.1'], 28);
}
/** Bersulang, minum, lalu tertawa. */
export function toasting(c: Crowd, folk: Array<Folk & Spot>) {
  return folk.map((p, i) => {
    const u = (t: number) => cycle(t + i * 3, 72), sip = (t: number) => (u(t) > 34 && u(t) < 58 ? Math.sin(((u(t) - 34) / 24) * Math.PI) : 0), h = c.nosy(c.person(p, p.x, p.z, p.yaw ?? 0), 3 + i * 4, ['tawa.1', 'sadar.3']);
    h.pose(c.from, { R: [-0.02, -0.12, 0.62], L: [0.2, -0.7, 0.2], hip: 0.965 }, 1, 'cut');
    c.always(h, 'ry', (t) => (u(t) < 12 ? 0.35 * Math.sin((u(t) / 12) * Math.PI) : 0.42 * sip(t)));
    c.always(h, 'hp', (t) => 22 * sip(t));
    c.always(h, 'bend', (t) => 4 * wave(t, 36, i * 0.5));
    c.moods(h, ['tawa.1', 'senang.1', 'tawa.2', 'senang.3'], 30, i * 11);
    c.prop(mug, (t) => ({ p: h.part('R', t).add(v(0, -0.03, 0)) }));
    return h;
  });
}
/** Pedagang yang melempar-lempar dagangannya sendiri. */
export function tosser(c: Crowd, who: Folk, at: Spot & { fruit?: Fruit; size?: number }) {
  const h = c.nosy(c.person(who, at.x, at.z, at.yaw ?? 0), 4, ['sadar.3', 'bingung.2']), beat = (t: number) => cycle(t, 24) / 24, sink = (t: number) => Math.max(0, Math.sin(((beat(t) - 0.75) / 0.25) * Math.PI));
  h.pose(c.from, { L: [0.05, -0.3, 0.6], R: [0.05, -0.3, 0.6], hip: 0.955 }, 1, 'cut');
  for (const k of ['ly', 'ry'] as const) c.always(h, k, (t) => (beat(t) < 0.2 ? 0.45 * Math.sin((beat(t) / 0.2) * Math.PI) : -0.12 * sink(t)));
  c.always(h, 'hip', (t) => -0.05 * sink(t));
  c.always(h, 'hr', (t) => 7 * wave(t, 48));
  c.always(h, 'hp', (t) => 14 * Math.max(0, Math.sin(beat(t) * Math.PI)));
  c.moods(h, ['teriak.1', 'kagum.1', 'senang.2', 'teriak.1'], 30);
  c.prop(() => fruit(at.fruit ?? 'melon', at.size ?? 0.15), (t) => {
    const u = beat(t), f = (u - 0.1) / 0.65, y = u > 0.1 && u < 0.75 ? 4 * 0.95 * f * (1 - f) : 0;
    return { p: h.part('L', t).lerp(h.part('R', t), 0.5).add(v(0, 0.13 + y, 0)), e: [t * 0.14, 0, 0.3] };
  });
  return h;
}

/* ───────── Berkeliling ───────── */

/** Anak-anak menggelindingkan simpai menyusuri jalur. */
export function hoopRunners(c: Crowd, kids: Folk[], track: Track) {
  const path = loop(track.points), speed = track.speed ?? 0.165;
  return kids.map((who, i) => {
    const d = (t: number) => t * speed + (track.start ?? 0) + i * 2.1, way: Way = (t) => path.at(d(t)), h = c.person(who, ...way(c.from), 90);
    run(h, c.from, c.to, way, { arms: 'pump', lean: 9 });
    c.moods(h, ['senang.3', 'tawa.1', 'senang.2'], 40, i * 9);
    c.prop(() => hoop(0.3), (t) => {
      const [x, z] = path.at(d(t) + 0.75), [x2, z2] = path.at(d(t) + 0.85), q = new T.Quaternion().setFromAxisAngle(UP, Math.atan2(-(z2 - z), x2 - x));
      return { p: c.world(v(x, 0.315, z)), q: q.multiply(new T.Quaternion().setFromEuler(new T.Euler(0.08 * wave(t, 30), 0, -d(t) / 0.3))) };
    });
    return h;
  });
}
/** Mengejar ayam. Hampir. Menerkam. Lepas lagi. Sekali putaran 150 frame. */
export function henChase(c: Crowd, who: Folk, hen: { id: string; seed?: number; x?: number; z?: number }, track: Track) {
  const ROUND = 150, RUN = 98, speed = track.speed ?? 0.19, path = loop(track.points), { from, to } = c;
  const gone = (t: number, late: number) => { const n = Math.floor((t - late) / ROUND); return n * RUN * speed + speed * Math.min(RUN, t - late - n * ROUND); };
  const way: Way = (t) => path.at(gone(t, 0)), h = c.person(who, ...way(from), 90), bird = c.hen(hen.id, hen.x ?? track.points[0][0], hen.z ?? track.points[0][2], hen.seed);
  run(h, from, to, way, { arms: 'pump', lean: 16 }).pose(from, { A: [0.12, -0.12, 0.95] }, 1, 'cut');
  c.moods(h, ['marah.3', 'ngeden.1', 'marah.2'], 30);
  for (let n = Math.floor(from / ROUND); n * ROUND < to; n++) {
    const t = n * ROUND + RUN;
    if (t < from) continue;
    h.pose(t - 3, { hip: 0.72 }, 3).hop(t, 8, 0.35).pose(t, { lean: 78, hip: 0.6, A: [0.1, 0.5, 0.9], LF: [0.08, -0.85, -0.45], RF: [0.1, -0.8, -0.5], hp: 60 }, 7, 'line').look(t + 8, 'sakit.5', 1.5).look(t + 18, 'kesal.2', 2);
    h.pose(t + 8, { hsq: -0.1 }, 1.5, 'slam').pose(t + 26, { hsq: 0, lean: 30, hip: 0.6 }, 6, 'soft').plant(t + 30, 4).pose(t + 36, { lean: 16, hip: 0.9, hp: 0, A: [0.12, -0.12, 0.95] }, 6);
    c.stage.bursts.add('puff', t + 8, () => h.part('chest', t + 8), { n: 6, size: 0.1, speed: 0.8 });
  }
  // Ayamnya selalu sedikit di depan.
  const lead = (t: number) => gone(t, -4) + 1.15, turn = (t: number) => { const [a, b] = path.at(lead(t) - 0.05), [x, z] = path.at(lead(t) + 0.05); return Math.atan2(x - a, z - b) / DEG; };
  bird.pose(from, { y: 0, up: 1, lid: 0.45, N: [0, 0.02, 0.06], W: 0.5, beak: 0.4 }, 1, 'cut').layer('x', from, to, (t) => path.at(lead(t + from))[0], true).layer('z', from, to, (t) => path.at(lead(t + from))[1], true).layer('yaw', from, to, (t) => turn(t + from), true).flap(from, to, 7, 0.45, 0.8);
  return h;
}
/** Memanggul tangga menyusuri jalur. */
export function ladderCarrier(c: Crowd, who: Folk, track: Track) {
  const path = loop(track.points), way: Way = (t) => path.at(t * (track.speed ?? 0.075) + (track.start ?? 0)), h = c.person(who, ...way(c.from), 90);
  run(h, c.from, c.to, way, { arms: 'pump', lean: 3 }).pose(c.from, { R: [0.05, 0.3, 0.2], L: [0.3, -0.8, 0.1], high: 0, hip: 0.955, swing: 0.6 }, 1, 'cut');
  c.moods(h, ['tiup.1', 'polos.2', 'tiup.1', 'senang.5'], 50);
  c.prop(() => ladder(2.9), (t) => {
    const [a, b] = way(t), [x, z] = way(t + 1), q = new T.Quaternion().setFromAxisAngle(UP, Math.atan2(x - a, z - b));
    return { p: h.part('chest', t).add(v(-0.17, 0.14, -1.45).applyQuaternion(q)), q: q.multiply(new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2 - 0.03 + 0.02 * wave(t, 12), 0, 0))) };
  });
  return h;
}
/** Tokoh penting yang berjalan santai dan mengangkat topi ke semua orang. */
export function greeter(c: Crowd, who: Folk, track: Track) {
  const path = loop(track.points), way: Way = (t) => path.at(t * (track.speed ?? 0.062) + (track.start ?? 0)), h = c.person(who, ...way(c.from), 90);
  run(h, c.from, c.to, way, { arms: 'pump', lean: 1 }).pose(c.from, { A: [0.2, -0.85, 0.15], high: 0, hip: 0.96, swing: 0.8 }, 1, 'cut');
  c.moods(h, ['senang.2', 'manis.1', 'senang.5'], 40);
  for (let t = 20; t < c.to; t += 58) h.pose(t, { R: [-0.05, 0.62, 0.35], hy: 40 }, 4).pose(t + 6, { hat: 0.12 }, 3, 'pop').pose(t + 16, { hat: 0 }, 3).pose(t + 20, { R: [0.2, -0.85, 0.15], hy: 0 }, 5);
  return h;
}
/** Menggelindingkan tong bolak-balik di jalur 12 m. Di ujung ia berjalan memutari tongnya. */
export function barrelRoller(c: Crowd, who: Folk, at: Spot & { reach?: number; period?: number }) {
  const { yaw = 0, reach = 6, period = 520 } = at, on = c.frame(at), R = 0.3, go = (t: number) => reach * Math.cos((t / period) * TAU), dir = (t: number) => Math.tanh((go(t + 1) - go(t)) / 0.011);
  const h = c.person(who, at.x, at.z, yaw + 90), spin = new T.Quaternion().setFromAxisAngle(UP, yaw * DEG), lie = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0));
  run(h, c.from, c.to, (t) => { const p = on(go(t) - dir(t) * 0.72, 0, 0.78 * (1 - dir(t) ** 2)); return [p.x, p.z]; }, { lean: 20 });
  h.pose(c.from, { hip: 0.78, bend: 20, swing: 0, high: 0 }, 1, 'cut');
  for (const [k, z] of [['L', -0.15], ['R', 0.15]] as const) h.pin(k, c.from, c.to, (t) => on(go(t) - dir(t) * 0.16, 0.6, z), still);
  c.moods(h, ['ngeden.1', 'ngeden.4', 'kesal.2'], 34);
  c.prop(waterBarrel, (t) => ({ p: c.world(on(go(t), R + 0.02, -0.42)), q: spin.clone().multiply(new T.Quaternion().setFromAxisAngle(v(0, 0, 1), -(at.x + go(t)) / R)).multiply(lie), s: 0.95 }));
  return h;
}
/** Berjalan di atas egrang, mengitari lintasan kecil. */
export function stiltWalker(c: Crowd, who: Folk, at: Spot & { reach?: number; period?: number }) {
  const { yaw = 0, reach = 2.3, period = 300 } = at, on = c.frame(at), H = 0.62, h = c.person(who, at.x, at.z, yaw + 90);
  run(h, c.from, c.to, (t) => { const p = on(reach * Math.cos((t / period) * TAU), 0, 0.5 * wave(t, period, 0.25)); return [p.x, p.z]; }, { lean: 0 });
  h.pose(c.from, { A: [0.34, -0.42, 0.3], hip: 0.94, high: 0.35, swing: 0.3, stance: 0.13, y: H }, 1, 'cut');
  c.always(h, 'side', (t) => 7 * wave(t, 15));
  c.always(h, 'hr', (t) => 12 * wave(t, 30));
  c.moods(h, ['ngeden.3', 'senang.3', 'takut.2', 'senang.2'], 30);
  for (const s of ['L', 'R'] as const) c.prop(() => stilt(H), (t) => {
    const f = h.part(s === 'L' ? 'LF' : 'RF', t).add(v(0, -0.06, 0)), up = h.part(s, t).sub(f).normalize();
    return { p: f.addScaledVector(up, -H + 0.03), q: new T.Quaternion().setFromUnitVectors(UP, up) };
  });
  return h;
}
/** Anak-anak berkejaran memutari satu titik. */
export function tag(c: Crowd, kids: Folk[], at: Spot & { wide?: number; deep?: number }) {
  const on = c.frame(at);
  return kids.map((who, i) => {
    const a = (t: number) => (t / 66 - i * 0.12) * TAU, way: Way = (t) => { const p = on((at.wide ?? 2) * Math.cos(a(t)), 0, (at.deep ?? 1.4) * Math.sin(a(t))); return [p.x, p.z]; }, h = c.person(who, ...way(c.from), 0);
    run(h, c.from, c.to, way, { arms: i ? 'fist' : 'up', lean: 10 });
    return c.moods(h, i ? ['senang.3', 'ngeden.3', 'tawa.1'] : ['tawa.1', 'teriak.1', 'senang.3'], 32, i * 7);
  });
}
/** Penjual permen keliling dengan gagang permennya. `way` dan `yaw` = jalurnya. */
export function candySeller(c: Crowd, who: Folk, way: Way, yaw: (t: number) => number) {
  const h = c.person(who, ...way(c.from), 90);
  h.pose(c.from, { hip: 0.95, R: [0.0, 0.05, 0.5], L: [0.3, 0.55, 0.35] }, 1, 'cut');
  c.walk(h, (t) => { const [x, z] = way(t); return v(x, 0, z); });
  c.always(h, 'yaw', yaw, true);
  c.always(h, 'lx', (t) => 0.2 * wave(t, 18));
  c.always(h, 'hr', (t) => 6 * wave(t, 36));
  c.always(h, 'hip', (t) => 0.02 * wave(t, 20));
  for (let t = c.from, i = 0; t < c.to; t += 33, i++) h.look(t, ['teriak.1', 'senang.2', 'teriak.1', 'senang.1'][i % 4], 2.5);
  c.prop(candyRack, (t) => ({ p: h.part('R', t).setY(0.03 + 0.02 * Math.abs(wave(t, 20))), e: [0, t * 0.02, 0.05 * wave(t, 40)] }));
  return h;
}
