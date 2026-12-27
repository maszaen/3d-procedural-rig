/**
 * Gerak jadi untuk pemain kartun: badan netral, dua tangan yang memegang, memutar tali, tidur mendengkur, makan, dan rumus yang
 * berulang sepanjang film. Lari ada di run.ts. Waktu dalam frame akting, letak di ruang tokohnya.
 */
import * as T from 'three';
import { TAU, saturate, smoothstep } from '../mathx';
import { lungs } from './chest';
import type { BodyKey, Human, V3 } from './human';

/** Badan netral: tegak, kaki menapak. Dipakai membuka tiap adegan supaya tidak ada sisa pose sebelumnya. */
export const flat = { lean: 0, bend: 0, side: 0, twist: 0, hy: 0, hp: 0, hr: 0, ox: 0, oz: 0, sq: 0, hsq: 0, roll: 0, tip: 0, stag: 0, spin: 0, tumble: 0, turn: 0, neck: 0, lw: 0, rw: 0, air: 0 };

/** Sasaran tatapan atau kamera: kepala tokoh itu, `dy` meter di atasnya. */
export const head = (h: Human, dy = 0) => (t: number) => h.headAt(t, dy);
/**
 * Titik di depan mukanya sendiri, untuk tatapan ke benda yang dipegangnya: ke kirinya, ke atas, dan ke depan dari tengah kepalanya, meter.
 * Tatapan tidak boleh membaca tangannya sendiri (tangannya ikut kepalanya), jadi letaknya disebut dari kepala.
 */
export const before = (h: Human, left: number, up: number, ahead: number) => (t: number) => { const a = (h.get('yaw', t) * Math.PI) / 180, s = h.home.scale; return h.headAt(t).add(new T.Vector3((Math.cos(a) * left + Math.sin(a) * ahead) * s, up * s, (-Math.sin(a) * left + Math.cos(a) * ahead) * s)); };

/* ───────── Rumus ───────── */

/** Ayunan −1..1, sekali tiap `period` frame. */
export const wave = (t: number, period: number, phase = 0) => Math.sin((t / period + phase) * TAU);
/** Bergoyang lalu tenang, `a` frame sesudah kejadiannya: sebesar `amp`, mereda dalam ±`fade` frame. */
export const wobble = (a: number, amp: number, fade: number, speed: number) => (a > 0 ? amp * Math.exp(-a / fade) * Math.sin(a * speed) : 0);
/** Rumus yang berjalan terus dari `from` sampai `to`. `set` = menggantikan nilai posenya, bukan menambah. */
export const always = (h: Human, key: BodyKey, from: number, to: number, fn: (t: number) => number, set = false) => h.layer(key, from, to, (t) => fn(t + from), { in: 0, out: 0, set });

/* ───────── Benda yang melayang ───────── */

/** Lintasan lempar dari `a` ke `b` dengan laju tetap, puncaknya `high` meter di atas garis lurus. */
export const arc = (a: T.Vector3, b: T.Vector3, t0: number, t1: number, high: number) => (t: number) => {
  const u = saturate((t - t0) / (t1 - t0));
  return a.clone().lerp(b, u).add(new T.Vector3(0, high * 4 * u * (1 - u), 0));
};
/** Seperti `arc`, tapi berangkat dan tiba dengan lembut: ujung tali, pancing, benda yang disodorkan. */
export const swoop = (a: T.Vector3, b: T.Vector3, t0: number, t1: number, high: number) => (t: number) => {
  const u = smoothstep(t0, t1, t);
  return a.clone().lerp(b, u).add(new T.Vector3(0, high * Math.sin(Math.PI * u), 0));
};
/** Memutar tali di atas kepala seperti laso, makin lama makin cepat. `pivot` = pusat putarannya, `hand` = letak tangannya (untuk
 *  `pin`), `end` = ujung talinya. */
export function lasso(pivot: T.Vector3, t0: number, t1: number, turns: number, [wide, tall] = [0.66, 0.6]) {
  const u = (t: number) => saturate((t - t0) / (t1 - t0)), at = (t: number) => TAU * turns * u(t) ** 1.5 + 0.6;
  return {
    hand: (t: number) => { const a = at(t); return pivot.clone().add(new T.Vector3(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0)); },
    end: (t: number) => { const a = at(t) - 0.75, grow = Math.min(1, u(t) * 4); return pivot.clone().add(new T.Vector3(Math.cos(a) * wide * grow, Math.sin(a) * tall * grow, 0.1)); },
  };
}

/* ───────── Dua tangan ───────── */

/** Letak benda yang dipegang dua tangan (jagung, gagang, spanduk), di dunia: sumbu x-nya dari tangan kanan ke kiri. */
export function betweenHands(h: Human, t: number) {
  const l = h.part('L', t), r = h.part('R', t);
  return { p: l.clone().lerp(r, 0.5), q: new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), l.sub(r).normalize()) };
}
/** Dua tangan memegang sisi kiri dan kanan benda yang jalurnya `path`: ayam, peti, bola. `wide` = setengah lebar bendanya, `dir` = arah lebarnya. */
export function grip(h: Human, t0: number, t1: number, path: (t: number) => T.Vector3, o: { wide?: (t: number) => number; dir?: V3; in?: number; out?: number } = {}) {
  const dir = new T.Vector3(...(o.dir ?? ([1, 0, 0] as V3))).normalize(), opt = { in: o.in ?? 0, out: o.out ?? 0, stretch: 1.4 };
  const side = (s: number) => (t: number) => path(t).clone().addScaledVector(dir, s * (o.wide?.(t) ?? 0.17)).add(new T.Vector3(0, -0.03, 0));
  return h.pin('L', t0, t1, side(1), opt).pin('R', t0, t1, side(-1), opt);
}

/* ───────── Kebiasaan ───────── */

/** Tidur sambil duduk: tarik napas, tahan, lalu bibirnya bergetar. `heard` dipanggil di tiap dengkur. Badannya diam, hanya dadanya yang mengembang. */
export function snore(h: Human, from: number, to: number, heard?: (t: number) => void) {
  if (!h.elastic) {
    const LONG = 84;
    h.pose(from, { bend: -9, hp: -24, hr: 2 }, 26, 'soft').layer('puff', from, to, (t) => 0.95 * lungs(t / LONG), { in: 0, out: 10 }).layer('paced', from, to, () => 1, { in: 8, out: 10 });
    for (let t = from; t < to - 20; t += LONG) { h.look(t + 4, 'tidur.2', 12); if (t + 40 < to) h.look(t + 38, 'tiup.1', 6, { eyeOpen: 0.02, lidL: 0, lidR: 0 }); if (t + 66 < to) h.look(t + 66, 'tidur.1', 8); heard?.(t + 2); }
    return h;
  }
  for (let t = from; t < to; t += 62) {
    h.pose(t, { bend: -13, sq: 0.035, hp: -18, hr: 5 }, 26, 'soft').pose(t + 30, { bend: -5, sq: -0.015, hp: -30, hr: -3 }, 24, 'soft');
    h.look(t + 4, 'tidur.2', 10).look(t + 34, 'tiup.1', 5, { eyeOpen: 0.02, lidL: 0, lidR: 0 }).look(t + 50, 'tidur.1', 6);
    heard?.(t + 2);
  }
  return h;
}
/** Makan yang dipegang dua tangan (jagung, roti, semangka): digigit bolak-balik seperti mesin ketik. */
export function munch(h: Human, a: number, b: number, o: { bite?: (t: number) => void; crumb?: (t: number, at: T.Vector3) => void } = {}) {
  const slide = (t: number) => 0.075 * Math.sin(((t - a) / 13) * TAU), mouth = (t: number, side = 0) => h.part('head', t, [side, -0.075, 0.2]);
  h.pin('R', a, b, (t) => mouth(t, slide(t) - 0.075), { in: 3, out: 3, space: 'world' }).pin('L', a, b, (t) => mouth(t, slide(t) + 0.075), { in: 3, out: 3, space: 'world' });
  for (let t = a + 2; t < b - 2; t += 3.4) { h.look(t, Math.round((t - a) / 3.4) % 2 ? 'kunyah.1' : 'kunyah.2', 1.4).kick(t, 'hp', -2.5, 7, 2); o.bite?.(t); }
  if (o.crumb) for (let t = a + 4; t < b; t += 7) o.crumb(t, mouth(t));
  return h;
}
