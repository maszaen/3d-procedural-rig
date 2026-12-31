/**
 * Gerak seluruh badan dari beberapa sikap kunci: letak pinggul, condong punggung, dan letak kedua telapaknya. Di antaranya badannya
 * melengkung halus, kaki yang berpindah diangkat, kaki yang diam benar-benar diam di lantai, dan lututnya dihitung dari panjang
 * tulangnya. Dipakai gerakan di actions.ts (berlutut, berdiri, memungut, melempar, mendorong). Jalan dan lari ada di travel.ts.
 *
 * Letak dari titik di bawah pinggulnya saat mulai: [ke kirinya, dari lantai, ke depannya], meter.
 */
import * as T from 'three';
import { clamp, lerp, smoothstep } from '../mathx';
import { DIM } from '../dims';
import { kneeOf } from './balance';
import { MIDFOOT, type BodyKey, Human, type V3 } from './human';
import { BodyTake, takeFrame, type TakeFrame } from './take';

export interface Sole {
  /** Mata kaki. */
  at: V3;
  /** Tumit terangkat, derajat: 0 = rata, 50 = bertumpu di ujung kaki, 90 = punggung kaki di lantai. */
  heel?: number;
  /** Hadap telapak terhadap hadap mulainya, derajat. */
  turn?: number;
  /** Setinggi apa ia diangkat selagi berpindah, meter. */
  lift?: number;
}
export interface Beat {
  /** Frame sesudah mulai. */
  t: number;
  /** Sendi pinggul. */
  pelvis?: V3;
  /** Punggung: membungkuk, miring ke kiri, puntir ke kiri, derajat. */
  bend?: number; side?: number; twist?: number;
  /** Hadap badannya terhadap hadap mulainya, derajat. */
  turn?: number;
  L?: Sole; R?: Sole;
}
export interface Bodily { from: number; to: number; /** Sikap di frame itu, ruang set. */ at(t: number): TakeFrame; /** Titik di ruang geraknya → ruang set. */ spot(p: V3): T.Vector3 }
export interface Stand { x: number; y: number; z: number; yaw: number; pelvis: V3; bend: number; L: Required<Omit<Sole, 'lift'>>; R: Required<Omit<Sole, 'lift'>> }

const DEG = Math.PI / 180, X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);

/** Sikap badannya di frame `t`, di ruang geraknya sendiri. Dari ujung gerak sebelumnya, atau dari pose yang tertulis. */
export function standing(h: Human, t: number): Stand {
  const s = h.home.scale;
  let q = h.lastFrame(t);
  if (!q) {
    // Bayangannya memakai semua angka pose di frame itu, jadi duduk dan berlutut yang ditulis langsung juga terbaca.
    const g = new Human('bayangan', { ...h.home }), pose: Record<string, number> = {};
    for (const k of Object.keys(h.body.ch) as BodyKey[]) pose[k] = h.body.ch[k].at(t);
    g.body.to(-60, pose as never, 0.01, 'cut');
    g.prepare(-30, 6);
    const p = g.part('pelvis', 0), w = g.wp;
    q = takeFrame();
    q.pelvis.copy(p); q.yaw = pose.yaw * DEG; q.torso.copy(w.torsoQ); q.floor = pose.y;
    for (const i of [0, 1] as const) { q.ankle[i].copy(w.ankle[i]).sub(w.pelvis); q.toe[i].copy(w.toe[i]).sub(w.ankle[i]).normalize(); q.foot[i] = Math.atan2(q.toe[i].x, q.toe[i].z); }
  }
  const sn = Math.sin(q.yaw), cs = Math.cos(q.yaw), local = (a: T.Vector3): V3 => { const p = a.clone().multiplyScalar(s); return [p.x * cs - p.z * sn, p.y + q!.pelvis.y - q!.floor, p.x * sn + p.z * cs]; }, e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromAxisAngle(Y, -q.yaw).multiply(q.torso), 'YXZ');
  const sole = (i: 0 | 1) => ({ at: local(q!.ankle[i]), heel: clamp(-Math.asin(clamp(q!.toe[i].y, -1, 1)) / DEG, -80, 90), turn: Math.atan2(Math.sin(q!.foot[i] - q!.yaw), Math.cos(q!.foot[i] - q!.yaw)) / DEG });
  return { x: q.pelvis.x, y: q.floor, z: q.pelvis.z, yaw: q.yaw / DEG, pelvis: [0, q.pelvis.y - q.floor, 0], bend: e.x / DEG, L: sole(0), R: sole(1) };
}

/** Lengkung halus lewat angka-angka kunci, diam di kedua ujungnya. `m0` = laju di ujung awalnya, untuk gerak yang melanjutkan gerak lain. */
export function curve(ts: number[], vs: number[], m0 = 0) {
  const n = ts.length, m = vs.map((_, i) => (i === 0 ? (n > 1 ? m0 : 0) : i === n - 1 ? 0 : (() => { const a = (vs[i] - vs[i - 1]) / (ts[i] - ts[i - 1]), b = (vs[i + 1] - vs[i]) / (ts[i + 1] - ts[i]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); })()));
  return (t: number) => {
    if (t <= ts[0]) return vs[0];
    if (t >= ts[n - 1]) return vs[n - 1];
    let i = 0;
    while (ts[i + 1] < t) i++;
    const d = ts[i + 1] - ts[i], u = (t - ts[i]) / d, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * vs[i] + (u3 - 2 * u2 + u) * d * m[i] + (-2 * u3 + 3 * u2) * vs[i + 1] + (u3 - u2) * d * m[i + 1];
  };
}

/** Lama badannya mengumpulkan laju di awal geraknya, frame. */
const WAKE = 6;
/**
 * Jalankan sikap-sikap ini mulai frame `t0`. Sikap mulainya diambil dari badannya sekarang. Yang tidak ditulis di satu sikap mengikuti
 * sikap sebelum dan sesudahnya. `hold` = bertahan di sikap terakhirnya (berlutut, jongkok) sampai gerak berikutnya.
 */
export function bodily(h: Human, t0: number, beats: Beat[], o: { hold?: boolean; arms?: number | [number, number]; in?: number; out?: number; /** lantainya pindah `by` meter ke bawah mulai frame `at`: melompat turun */ drop?: { at: number; by: number } } = {}): Bodily {
  const s = h.home.scale, now = standing(h, t0), list: Beat[] = [{ t: 0, pelvis: now.pelvis, bend: now.bend, side: 0, twist: 0, turn: 0, L: now.L, R: now.R }, ...beats].sort((a, b) => a.t - b.t), end = list[list.length - 1].t;
  const line = (pick: (b: Beat) => number | undefined) => { const k = list.filter((b) => pick(b) !== undefined); return curve(k.map((b) => b.t), k.map((b) => pick(b)!)); };
  const px = line((b) => b.pelvis?.[0]), py = line((b) => b.pelvis?.[1]), pz = line((b) => b.pelvis?.[2]), bend = line((b) => b.bend), side = line((b) => b.side), twist = line((b) => b.twist), turn = line((b) => b.turn);
  const sole = (k: 'L' | 'R') => {
    const keys = list.filter((b) => b[k]).map((b) => ({ t: b.t, heel: 0, turn: 0, lift: undefined as number | undefined, ...b[k]! }));
    return (t: number) => {
      let i = 0;
      while (i < keys.length - 2 && keys[i + 1].t < t) i++;
      const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], u = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 1, w = u * u * (3 - 2 * u), far = Math.hypot(b.at[0] - a.at[0], b.at[2] - a.at[2]), up = far > 0.02 ? (b.lift ?? clamp(far * 0.22, 0.02, 0.09)) : 0;
      return { at: [lerp(a.at[0], b.at[0], w), lerp(a.at[1], b.at[1], w) + up * Math.sin(Math.PI * u) ** 1.2, lerp(a.at[2], b.at[2], w)] as V3, heel: lerp(a.heel, b.heel, w), turn: lerp(a.turn, b.turn, w), down: far <= 0.02 || u <= 0.02 || u >= 0.98 };
    };
  };
  const soles = [sole('L'), sole('R')], take = new BodyTake(t0, s), q = takeFrame(), yaw0 = now.yaw * DEG, sn0 = Math.sin(yaw0), cs0 = Math.cos(yaw0), spot = ([l, u, a]: V3) => new T.Vector3(now.x + cs0 * l + sn0 * a, now.y + u, now.z - sn0 * l + cs0 * a);
  // Berangkat dari diam: beratnya baru sampai di laju penuhnya sesudah beberapa frame, lalu jamnya tepat lagi.
  const wake = Math.min(WAKE, end / 2);
  for (let k = 0; k <= Math.ceil(end); k++) {
    const u = k / wake, n = u < 1 ? wake * u * u * (2 - u) : k, yaw = yaw0 + turn(n) * DEG, sn = Math.sin(yaw), cs = Math.cos(yaw);
    q.yaw = yaw; q.floor = now.y - (o.drop && k >= o.drop.at ? o.drop.by : 0);
    q.pelvis.copy(spot([px(n), py(n), pz(n)]));
    q.torso.setFromAxisAngle(Y, yaw).multiply(new T.Quaternion().setFromAxisAngle(X, bend(n) * DEG)).multiply(new T.Quaternion().setFromAxisAngle(Z, -side(n) * DEG)).multiply(new T.Quaternion().setFromAxisAngle(Y, twist(n) * DEG));
    q.head.setFromAxisAngle(Y, yaw).multiply(new T.Quaternion().setFromAxisAngle(X, bend(n) * 0.35 * DEG));
    q.axis.set(cs, 0, -sn);
    for (const i of [0, 1] as const) {
      const sd = i ? -1 : 1, f = soles[i](n), fy = yaw0 + f.turn * DEG, dir = new T.Vector3(Math.sin(fy), 0, Math.cos(fy));
      q.ankle[i].copy(spot(f.at)).sub(q.pelvis).multiplyScalar(1 / s);
      q.toe[i].copy(dir).multiplyScalar(Math.cos(f.heel * DEG)).setY(-Math.sin(f.heel * DEG));
      q.foot[i] = fy; q.down[i] = f.down ? 1 : 0;
      // Lutut menekuk ke depan untuk kaki yang turun, dan ke atas untuk kaki yang terjulur di atas meja.
      const hip = q.axis.clone().multiplyScalar(sd * DIM.hipHalf), leg = q.ankle[i].clone().sub(hip).normalize(), pole = (leg.y > -0.12 ? dir.clone().multiplyScalar(Math.max(0, -leg.y)).add(new T.Vector3(0, Math.max(0.2, leg.dot(dir)), 0)) : dir.clone()).addScaledVector(q.axis, sd * 0.16), knee = kneeOf(hip, q.ankle[i], pole), low = (now.y - (o.drop?.by ?? 0) - q.pelvis.y) / s + 0.052;
      // Lutut yang turun berhenti di lantai.
      if (knee.y < low) knee.y = low;
      q.knee[i].copy(knee);
      // Lengannya menggantung lurus ke bawah, juga selagi badannya membungkuk.
      const root = new T.Vector3(sd * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0).applyQuaternion(q.torso), out = new T.Vector3(cs * sd * 0.1 + sn * 0.05, -1, -sn * sd * 0.1 + cs * 0.05).normalize();
      q.elbow[i].copy(root).addScaledVector(out, DIM.upperArm * 0.995); q.hand[i].copy(q.elbow[i]).addScaledVector(out, DIM.foreArm).addScaledVector(new T.Vector3(sn, 0, cs), 0.03);
    }
    take.push(q);
  }
  const arms = typeof o.arms === 'number' ? [o.arms, o.arms] as [number, number] : (o.arms ?? [1, 1]);
  h.perform(take, { in: o.in ?? 2, out: o.out ?? 8, arms, limbs: 8, hold: o.hold });
  return { from: t0, to: t0 + end, at: (t) => take.at(t), spot };
}

/** Letak berdiri lagi sesudah gerak itu: kedua telapak rata di bawah pinggul. */
export const upright = (o: { ahead?: number; left?: number; /** ukuran orangnya, `h.home.scale` */ s?: number } = {}): Pick<Beat, 'pelvis' | 'bend' | 'side' | 'twist' | 'L' | 'R'> => { const a = o.ahead ?? 0, l = o.left ?? 0, s = o.s ?? 1, z = a - MIDFOOT * s; return { pelvis: [l, (DIM.ankleH + DIM.L * 0.998) * s, a], bend: 0, side: 0, twist: 0, L: { at: [l + 0.08 * s, DIM.ankleH * s, z] }, R: { at: [l - 0.08 * s, DIM.ankleH * s, z] } }; };
export { smoothstep };
