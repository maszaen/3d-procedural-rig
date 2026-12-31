/**
 * Dua orang dan satu benda: menyerahkan sesuatu dari tangan ke tangan, dan menyuapkan minum ke orang yang berbaring. Juga yang terjadi pada
 * orang yang berjalan dalam gelap: menyusuri dinding dengan telapaknya, keningnya terbentur, bahunya menyenggol batu.
 */
import * as T from 'three';
import { DIM } from '../dims';
import { smoothstep } from '../mathx';
import { bodily, standing } from './bodily';
import type { Human, V3 } from './human';
import { note } from './moveList';

type Side = 'L' | 'R';
type Spot = (t: number) => T.Vector3;
const sign = (s: Side) => (s === 'L' ? 1 : -1);

export interface PassOpts {
  /** Mulai disodorkan, tangan penerimanya sampai, dan dilepas pemberinya. */
  offer: number; meet: number; give: number;
  /** Titik pegangannya waktu disodorkan, ruang set, dan arah gagangnya. */
  at: Spot; along: V3;
  from?: Side; to?: Side;
  /** Jarak kedua kepalan di gagangnya, meter. */
  gap?: number;
  /** Berapa frame tangan pemberinya masih terulur sesudah melepas. */
  after?: number;
}
/**
 * Menyerahkan benda bergagang (lampu, ember, tas): disodorkan, digenggam berdua sebentar, baru dilepas. Kembaliannya letak gagangnya selama
 * itu; sebelum dan sesudahnya benda itu milik tangan masing-masing.
 */
export function passOver(giver: Human, taker: Human, o: PassOpts) {
  const a = o.from ?? 'R', b = o.to ?? 'R', along = new T.Vector3(...o.along).normalize(), gap = (o.gap ?? 0.085) / 2, end = o.give + (o.after ?? 10), dir = () => along;
  giver.pin(a, o.offer, end, (t) => o.at(t).clone().addScaledVector(along, gap), { in: Math.max(8, Math.min(22, o.meet - o.offer - 6)), out: 12, along: dir });
  taker.pin(b, o.meet - 13, o.give + 9, (t) => o.at(t).clone().addScaledVector(along, -gap), { in: 13, out: 9, along: dir });
  taker.hand(o.meet - 12, b, 'buka', 8).hand(o.meet - 1, b, 'genggam', 6); giver.hand(o.give, a, 'buka', 6).hand(end - 2, a, 'santai', 12);
  note(giver, o.offer, 'menyerahkan', 'disodorkan dengan gagangnya, dilepas sesudah digenggam'); note(taker, o.meet - 13, 'menerima', 'tangannya menyusul di gagang yang sama');
  return { /** 0 = masih di tangan pemberinya, 1 = sudah di tangan penerimanya */ whose: (t: number) => smoothstep(o.give - 1, o.give + 5, t), at: o.at };
}

export interface DrinkOpts {
  /** Tangannya menyelinap ke belakang kepalanya, kepalanya diangkat, botolnya sampai di bibirnya, dan selesai. */
  reach: number; lift: number; drink: number; done: number;
  /** Direbahkan lagi. */
  lay: number;
  /** Tangan yang memegang botolnya. */
  hand?: Side;
  /** Panjang botolnya dari tengah genggaman ke mulut botolnya, meter. */
  neck?: number;
  /** Teguknya, frame. */
  sips?: number[];
}
/** Benda tegak (botol, gelas) di dalam genggaman: sumbunya dari kelingking ke jempol. `up` = dari tengah genggamannya ke titik nol bendanya, meter. */
export function gripped(h: Human, side: Side, t: number, up = 0) {
  const g = h.held(side, t), y = new T.Vector3(side === 'R' ? 1 : -1, 0, 0), z = new T.Vector3(0, 0, 1), q = g.q.clone().multiply(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y, z), y, z)));
  return { p: g.p.addScaledVector(y.set(0, 1, 0).applyQuaternion(q), up * h.home.scale), q };
}
/**
 * Menyuapkan minum: satu telapak menyangga belakang kepalanya, tangan lain membawa botolnya ke bibirnya dan memiringkannya sedikit demi
 * sedikit. Botolnya tetap di genggamannya (`gripped`) sepanjang itu; `sip(t)` = sudah seberapa banyak yang diminum, 0..1.
 */
export function giveDrink(carer: Human, child: Human, o: DrinkOpts) {
  const hand = o.hand ?? 'R', prop = hand === 'R' ? 'L' : 'R', long = o.neck ?? 0.062, nape: Spot = (t) => child.part('head', t, [0.015 * sign(prop), -0.035, -0.178]), lip: Spot = (t) => child.part('head', t, [0, -0.083, 0.182]);
  const tilt = (t: number) => smoothstep(o.drink - 4, o.drink + 18, t) * (1 - smoothstep(o.done, o.done + 9, t));
  const place = (t: number) => {
    // Dari bibirnya ke dasar botolnya: ke luar mukanya, condong ke yang menyuapi. Mula-mula dasarnya masih rendah.
    const m = lip(t), face = new T.Vector3(0, 0, 1).applyQuaternion(child.facing('head', t)), to = carer.part('chest', t).sub(m).setY(0).normalize(), k = tilt(t), away = smoothstep(o.done + 2, o.done + 16, t) + (1 - smoothstep(o.drink - 16, o.drink - 1, t));
    const base = face.multiplyScalar(0.55).addScaledVector(to, 0.75).add(new T.Vector3(0, -0.34 + 0.5 * k, 0)).normalize();
    return { p: m.clone().addScaledVector(base, long + 0.1 * away), axis: base.negate() };
  };
  carer.pin(prop, o.reach, o.lay + 6, nape, { space: 'world', in: 16, out: 14, by: 'palm' }).hand(o.reach + 2, prop, 'santai', 14, { roll: -40, flex: 6 });
  carer.pin(hand, o.drink - 22, o.done + 24, (t) => place(t).p, { space: 'world', in: 16, out: 16, along: (t) => place(t).axis, tool: true }).hand(o.drink - 24, hand, 'genggam', 8);
  for (const t of o.sips ?? []) child.kick(t, 'hp', -2.2, 1.6, 6);
  note(carer, o.reach, 'menyuapkan minum', 'kepalanya disangga dari belakang, botolnya dimiringkan sedikit demi sedikit');
  const sips = o.sips?.length ? o.sips : [o.drink + 18, (o.drink + 18 + o.done) / 2];
  return { place, tilt, from: o.drink - 22, to: o.done + 24, sip: (t: number) => sips.reduce((sum, at) => sum + smoothstep(at - 3, at + 7, t), 0) / sips.length };
}

/**
 * Menutup mulutnya sendiri: kaget, atau menahan tangis. Kedua tangannya bertumpuk, satu di atas yang lain; `hands` = satu saja. Kepalanya
 * sendiri yang membawa tangannya, jadi ia boleh berjalan, menoleh, dan gemetar sambil begitu.
 */
export function coverMouth(h: Human, t0: number, t1: number, o: { hands?: 'A' | Side; in?: number; out?: number } = {}) {
  const sides = (o.hands ?? 'A') === 'A' ? (['R', 'L'] as const) : ([o.hands as Side] as const), into = o.in ?? 10, two = sides.length > 1;
  sides.forEach((side, i) => {
    const k = sign(side);
    h.pin(side, t0 + 2 * i, t1 + 2 * i, (t) => h.part('head', t, [0.028 * k, -0.118 - 0.012 * i, 0.205 + 0.026 * i]), { space: 'world', by: 'palm', in: into, out: o.out ?? 16 });
    h.hand(t0 + 2 * i, side, 'rata', into, { roll: two ? 70 : 52, flex: two ? 30 : 40, spread: 2 }).hand(t1 + 2 * i, side, 'santai', o.out ?? 16);
    // Sikunya jatuh di depan dadanya, bukan melebar ke samping.
    h.pose(t0 + 2 * i, { [side === 'L' ? 'le' : 're']: two ? -60 : -42 }, into, 'soft').pose(t1 + 2 * i, { [side === 'L' ? 'le' : 're']: 0 }, o.out ?? 16, 'soft');
  });
  note(h, t0, 'menutup mulutnya', two ? 'dua tangan bertumpuk' : `tangan ${sides[0] === 'L' ? 'kiri' : 'kanan'}`);
  return { from: t0, to: t1 };
}
/**
 * Menyentuh orang lain dengan ujung jarinya, pelan: pipinya, lehernya, lengan bajunya. `at` = titiknya di badan orang itu, dunia. `stroke` =
 * jarinya bergeser sejauh ini bolak-balik di situ, meter.
 */
export function touchGently(h: Human, side: Side, t0: number, meet: number, t1: number, at: Spot, o: { stroke?: V3; pace?: number; out?: number; roll?: number; flex?: number } = {}) {
  const s = o.stroke ? new T.Vector3(...o.stroke) : null, pace = o.pace ?? 22;
  h.pin(side, t0, t1, (t) => { const p = at(t).clone(); return s && t > meet ? p.addScaledVector(s, 0.5 - 0.5 * Math.cos(((t - meet) / pace) * Math.PI)) : p; }, { space: 'world', by: 'index', in: Math.max(6, meet - t0), out: o.out ?? 16 });
  h.hand(t0, side, 'rata', Math.max(6, (meet - t0) * 0.7), { roll: o.roll ?? 20, flex: o.flex ?? 14, spread: 5, i1: 10, m1: 14, r1: 20, p1: 26 }).hand(t1, side, 'santai', o.out ?? 16);
  note(h, meet, 'menyentuh pelan', `ujung jari tangan ${side === 'L' ? 'kiri' : 'kanan'}`);
  return { from: t0, meet, to: t1 };
}

/** Telapaknya menyusuri dinding sambil berjalan. `wall(t)` = titik di dinding, sedikit di depan bahunya. Tersendat-sendat, bukan meluncur. */
export function feelWall(h: Human, side: Side, t0: number, t1: number, wall: Spot, o: { in?: number; out?: number; space?: 'set' | 'world' } = {}) {
  const hold = 7, at: Spot = (t) => { const n = Math.floor((t - t0) / hold), u = (t - t0) / hold - n; return wall(t0 + (n + 0.45 * smoothstep(0, 1, u) + 0.55 * smoothstep(0.62, 1, u)) * hold); };
  h.pin(side, t0, t1, at, { in: o.in ?? 9, out: o.out ?? 10, by: 'palm', space: o.space }).hand(t0, side, 'buka', 8, { flex: -46, spread: 9 }).hand(t1 - 8, side, 'santai', 10);
  note(h, t0, 'meraba dinding', `tangan ${side === 'L' ? 'kiri' : 'kanan'}, sambil berjalan`);
  return h;
}
/** Bahunya menyenggol batu di sisi itu: badannya terpental sedikit ke sisi lain, kepalanya menyusul. */
export function graze(h: Human, t: number, side: Side, hard = 1) {
  const d = sign(side);
  h.kick(t, 'side', -13 * d * hard, 2.1, 9).kick(t, 'twist', 15 * d * hard, 1.8, 9).kick(t + 1, 'hr', 12 * d * hard, 2.2, 8).kick(t, 'ox', -0.07 * d * hard, 1.6, 10).kick(t, 'hip', -0.035 * hard, 2.4, 7);
  note(h, t, 'menyenggol dinding', `bahu ${side === 'L' ? 'kiri' : 'kanan'}`);
  return h;
}
/**
 * Berlari dan keningnya terbentur batu yang menggantung: kepalanya terhentak ke belakang, badannya berhenti di tempat, satu kaki mundur
 * menahan, lalu ia melipat ke depan dengan satu tangan di keningnya. Sesudah `to` ia berdiri dan bisa jalan lagi.
 */
export function conk(h: Human, t: number, o: { hand?: Side; hold?: number; hard?: number } = {}) {
  const side = o.hand ?? 'R', hard = o.hard ?? 1, hold = o.hold ?? 40, now = standing(h, t), back: Side = now.L.at[2] < now.R.at[2] ? 'L' : 'R', front = back === 'L' ? 'R' : 'L', x = (k: Side) => 0.09 * sign(k), y = DIM.ankleH;
  bodily(h, t, [
    { t: 2.5, pelvis: [0, now.pelvis[1] - 0.02, 0.07 * hard], bend: -7 * hard }, { t: 8, pelvis: [0, 0.88, -0.07 * hard], bend: -3, [front]: { at: [x(front), y, 0.16], heel: 0, lift: 0.02 }, [back]: { at: [x(back), 0.1, -0.24], heel: 20, lift: 0.03 } },
    { t: 15, pelvis: [0, 0.86, -0.14 * hard], bend: 16, [back]: { at: [x(back), y, -0.32], heel: 0, turn: 14 * sign(back), lift: 0.02 } }, { t: 24, pelvis: [0.01, 0.85, -0.12 * hard], bend: 27 }, { t: hold - 6, pelvis: [0, 0.86, -0.1 * hard], bend: 24 },
    { t: hold + 6, pelvis: [0, 0.94, -0.02], bend: 7, [back]: { at: [x(back), y, 0.02], heel: 0, turn: 0, lift: 0.05 }, [front]: { at: [x(front), y, 0.1], heel: 0 } }, { t: hold + 9 },
  ], { in: 2, arms: [side === 'L' ? 0 : 0.5, side === 'R' ? 0 : 0.5] });
  h.kick(t, 'hp', 24 * hard, 1.9, 7).kick(t + 1, 'hr', -5 * sign(side), 1.8, 9);
  h.pin(side, t + 4, t + hold, (q) => h.part('head', q, [-0.03 * -sign(side), 0.085, 0.158]), { space: 'world', by: 'palm', in: 6, out: 12 }).hand(t + 2, side, 'santai', 6, { roll: -20, flex: 12 }).pose(t + 9, { hp: -14 }, 10, 'soft').pose(t + hold - 6, { hp: 0 }, 16, 'soft');
  note(h, t, 'keningnya terbentur', 'terhentak ke belakang, lalu memegang keningnya');
  return { from: t, to: t + hold + 9 };
}
