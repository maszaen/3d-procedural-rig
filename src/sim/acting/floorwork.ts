/**
 * Gerak di lantai: tergeletak, tersentak bangun, merangkak, dan jatuh pingsan. Punggungnya boleh rebah ke mana saja, jadi yang ditulis ke
 * mana punggung dan dadanya menghadap, dan di mana telapak serta kakinya. Yang jatuh dikerjakan berat badannya sendiri (`FreeBody`).
 *
 * Letak dari titik di bawah pinggulnya saat mulai: [ke kirinya, dari lantai, ke depannya], meter. "Depan" orang yang tergeletak = ke arah kepalanya.
 */
import * as T from 'three';
import { clamp, lerp, smoothstep } from '../mathx';
import { DIM } from '../dims';
import { copyFrame } from './balance';
import { curve } from './bodily';
import { frameOf } from './freebody';
import { Human, type BodyKey, type V3 } from './human';
import { note } from './moveList';
import { BodyTake, mixFrames, takeFrame, turned, type TakeFrame } from './take';

export interface FloorSole { /** mata kaki */ at: V3; /** arah jarinya. Tanpa ini mengikuti kunci sebelumnya */ toe?: V3; /** setinggi apa diangkat selagi berpindah */ lift?: number }
export interface FloorKey {
  /** Frame sesudah mulai. */
  t: number;
  pelvis?: V3;
  /** Arah punggungnya dari pinggul ke leher, dan arah dadanya menghadap: [kiri, atas, depan]. */
  spine?: V3; chest?: V3;
  /** Kepala terhadap badannya, derajat: [mendongak, menoleh ke kiri, miring ke kiri]. */
  head?: V3;
  /** Kedua telapak tangannya. */
  L?: V3; R?: V3;
  LF?: FloorSole; RF?: FloorSole;
}
export interface FloorOpts { /** badannya melanjutkan laju geraknya sekarang: tersungkur sambil berlari */ carry?: boolean; hold?: boolean; in?: number; out?: number; arms?: [number, number]; /** tinggi lantai menurut letak, ruang set */ floor?: (x: number, z: number) => number; /** hadap "depan"-nya, derajat. Tanpa ini: ke arah kepalanya kalau rebah, ke arah hadapnya kalau tegak */ yaw?: number; limp?: { until: number; out: number } }
export interface FloorAct { from: number; to: number; at(t: number): TakeFrame; spot(p: V3): T.Vector3; yaw: number }

const DEG = Math.PI / 180, ARM = DIM.upperArm + 0.31, vec = (p: V3) => new T.Vector3(...p), UP = new T.Vector3(0, 1, 0);
/** Putaran badan yang punggungnya ke `spine` dan dadanya ke `chest`. */
export const facingOf = (spine: T.Vector3, chest: T.Vector3) => { const y = spine.clone().normalize(), z = chest.clone().addScaledVector(y, -chest.dot(y)).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y, z), y, z)); };
function elbow(root: T.Vector3, to: T.Vector3, a: number, b: number, pole: T.Vector3, mid: T.Vector3) {
  const dir = to.clone().sub(root), d = clamp(dir.length(), Math.abs(a - b) + 0.02, (a + b) * 0.999); dir.normalize();
  const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), side = pole.clone().addScaledVector(dir, -pole.dot(dir)); if (side.lengthSq() < 1e-6) side.set(0, 1, 0).addScaledVector(dir, -dir.y); side.normalize();
  mid.copy(root).addScaledVector(dir, a * c).addScaledVector(side, a * Math.sqrt(1 - c * c));
  return to.copy(root).addScaledVector(dir, d);
}
/**
 * Lutut atau siku yang akan masuk ke lantai diputar mengelilingi garis pangkal ke ujungnya sampai tepat di atasnya: panjang ruasnya tetap, dan
 * dari frame ke frame ia tidak pernah melompat. `least` = tinggi terendahnya, `was` = letaknya di frame sebelumnya: ia tetap di sisi yang sama.
 */
function over(root: T.Vector3, end: T.Vector3, mid: T.Vector3, least: number, was?: T.Vector3) {
  if (mid.y >= least) return mid;
  const dir = end.clone().sub(root).normalize(), hub = root.clone().addScaledVector(dir, mid.clone().sub(root).dot(dir)), side = mid.clone().sub(hub), wide = side.length(); if (wide < 1e-4) return mid;
  const up = UP.clone().addScaledVector(dir, -dir.y), tall = up.length(); if (tall < 1e-3) return mid;
  up.multiplyScalar(1 / tall); const out = new T.Vector3().crossVectors(dir, up), c = clamp((least - hub.y) / (wide * tall), -1, 1), way = (was ? was.clone().sub(hub) : side).dot(out) < 0 ? -1 : 1;
  return mid.copy(hub).addScaledVector(up, wide * c).addScaledVector(out, way * wide * Math.sqrt(1 - c * c));
}

/**
 * Sikap badannya di frame `t` selagi naskahnya masih ditulis: dari rekaman gerak yang sedang berjalan, atau dari pose yang tertulis. Langkah
 * kakinya baru dihitung waktu panggungnya dibuka, jadi `frameOf` belum bisa dipakai di sini.
 */
export function bodyNow(h: Human, t: number): TakeFrame {
  // Rekaman yang sudah lama habis bukan sikapnya lagi: punggung dan kepalanya sudah kembali ke posenya.
  const q = h.playing(t) ? h.lastFrame(t) : null;
  if (q) return copyFrame(q);
  const g = new Human('bayangan', { ...h.home }), pose: Record<string, number> = {};
  for (const k of Object.keys(h.body.ch) as BodyKey[]) pose[k] = h.body.ch[k].at(t);
  g.body.to(-60, pose as never, 0.01, 'cut'); g.prepare(-30, 6);
  const out = frameOf(g, 0); out.floor = pose.y; return out;
}

/**
 * Mata kaki orang yang lututnya di lantai sementara pinggulnya setinggi `y`: sejauh apa di belakang pinggulnya. `way` 1 = lututnya di
 * depan pinggulnya (meringkuk), −1 = di belakangnya (tengkurap). Ukuran badan 1.
 */
export const shinsAt = (y: number, way: 1 | -1) => way * Math.sqrt(Math.max(0, DIM.thigh ** 2 - (y - 0.058) ** 2)) - 0.449;

/** Jalankan sikap-sikap ini mulai frame `t0`, dari sikap badannya sekarang, apa pun itu. */
export function floorwork(h: Human, t0: number, keys: FloorKey[], o: FloorOpts = {}): FloorAct {
  const s = h.home.scale, now = bodyNow(h, t0), spine0 = UP.clone().applyQuaternion(now.torso), chest0 = new T.Vector3(0, 0, 1).applyQuaternion(now.torso), flat = spine0.y < 0.6 ? spine0 : chest0, yaw0 = o.yaw !== undefined ? o.yaw * DEG : Math.atan2(flat.x, flat.z);
  const y0 = o.floor ? o.floor(now.pelvis.x, now.pelvis.z) : h.get('y', t0), sn = Math.sin(yaw0), cs = Math.cos(yaw0), ox = now.pelvis.x, oz = now.pelvis.z;
  const dirOut = (p: T.Vector3) => new T.Vector3(p.x * cs + p.z * sn, p.y, -p.x * sn + p.z * cs), dirIn = (p: T.Vector3): V3 => [p.x * cs - p.z * sn, p.y, p.x * sn + p.z * cs];
  const ground = (x: number, z: number) => (o.floor ? o.floor(x, z) : y0), spot = (p: V3) => { const d = dirOut(vec(p)); d.x += ox; d.z += oz; d.y += ground(d.x, d.z); return d; }, inside = (p: T.Vector3): V3 => dirIn(new T.Vector3(p.x - ox, p.y - ground(p.x, p.z), p.z - oz));
  const joint = (off: T.Vector3) => off.clone().multiplyScalar(s).add(now.pelvis), palm = (i: 0 | 1) => { const e = now.elbow[i], d = now.hand[i].clone().sub(e).normalize(); return joint(e.clone().addScaledVector(d, 0.31)); };
  const rel = now.torso.clone().invert().multiply(now.head), eul = new T.Euler().setFromQuaternion(rel, 'YXZ');
  const list: FloorKey[] = [{ t: 0, pelvis: inside(now.pelvis), spine: dirIn(spine0), chest: dirIn(chest0), head: [-eul.x / DEG, eul.y / DEG, -eul.z / DEG] as V3, L: inside(palm(0)), R: inside(palm(1)), LF: { at: inside(joint(now.ankle[0])), toe: dirIn(now.toe[0]) }, RF: { at: inside(joint(now.ankle[1])), toe: dirIn(now.toe[1]) } }, ...keys].sort((a, b) => a.t - b.t), end = list[list.length - 1].t;
  const line3 = (pick: (k: FloorKey) => V3 | undefined, m0: V3 = [0, 0, 0]) => { const k = list.filter((q) => pick(q)), ts = k.map((q) => q.t), c = [0, 1, 2].map((n) => curve(ts, k.map((q) => pick(q)![n]), m0[n])); return (t: number): V3 => [c[0](t), c[1](t), c[2](t)]; };
  const going = o.carry ? now.pelvis.clone().sub(bodyNow(h, t0 - 1).pelvis) : null, drift = going ? dirIn(going) : undefined;
  const pelvis = line3((k) => k.pelvis, drift), head = line3((k) => k.head), hands = [line3((k) => k.L), line3((k) => k.R)];
  // Putaran badannya: empat angka yang searah, dihaluskan lalu dinormalkan.
  const turns = list.filter((k) => k.spine || k.chest).map((k, i, all) => ({ t: k.t, q: facingOf(vec(k.spine ?? all.slice(0, i).reverse().find((q) => q.spine)!.spine!), vec(k.chest ?? all.slice(0, i).reverse().find((q) => q.chest)!.chest!)) }));
  turns.forEach((k, i) => { if (i && k.q.dot(turns[i - 1].q) < 0) k.q.set(-k.q.x, -k.q.y, -k.q.z, -k.q.w); });
  const qs = (['x', 'y', 'z', 'w'] as const).map((c) => curve(turns.map((k) => k.t), turns.map((k) => k.q[c])));
  const sole = (pick: 'LF' | 'RF') => {
    const k = list.filter((q) => q[pick]).map((q, i, all) => ({ t: q.t, at: q[pick]!.at, lift: q[pick]!.lift, toe: q[pick]!.toe ?? all.slice(0, i).reverse().find((p) => p[pick]!.toe)![pick]!.toe! }));
    return (t: number) => { let i = 0; while (i < k.length - 2 && k[i + 1].t < t) i++; const a = k[i], b = k[Math.min(i + 1, k.length - 1)], u = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 1, w = u * u * (3 - 2 * u), far = Math.hypot(b.at[0] - a.at[0], b.at[2] - a.at[2]), up = far > 0.03 ? (b.lift ?? clamp(far * 0.16, 0.01, 0.07)) * Math.sin(Math.PI * u) ** 1.2 : 0; return { at: [lerp(a.at[0], b.at[0], w), lerp(a.at[1], b.at[1], w) + up, lerp(a.at[2], b.at[2], w)] as V3, toe: vec(a.toe).lerp(vec(b.toe), w).normalize(), still: far <= 0.03 || u <= 0.02 || u >= 0.98 }; };
  };
  const soles = [sole('LF'), sole('RF')], take = new BodyTake(t0, s), q = takeFrame(), qy = new T.Quaternion().setFromAxisAngle(UP, yaw0), root = new T.Vector3(), pole = new T.Vector3(), least = (p: T.Vector3, gap: number) => (ground(p.x * s + q.pelvis.x, p.z * s + q.pelvis.z) - q.pelvis.y) / s + gap;
  q.yaw = now.yaw; const knees: Array<T.Vector3 | undefined> = [undefined, undefined];
  for (let n = 0; n <= Math.ceil(end); n++) {
    const t = Math.min(n, end);
    q.pelvis.copy(spot(pelvis(t))); q.torso.set(qs[0](t), qs[1](t), qs[2](t), qs[3](t)).normalize().premultiply(qy);
    const [hp, hy, hr] = head(t), ahead = new T.Vector3(0, 0, 1).applyQuaternion(q.torso), spine = UP.clone().applyQuaternion(q.torso);
    q.head.copy(q.torso).multiply(new T.Quaternion().setFromEuler(new T.Euler(-hp * DEG, hy * DEG, -hr * DEG, 'YXZ'))); q.axis.set(1, 0, 0).applyQuaternion(q.torso); q.floor = ground(q.pelvis.x, q.pelvis.z);
    const way = Math.hypot(ahead.x, ahead.z) > 0.5 && spine.y > -0.3 ? ahead : spine, goal = Math.atan2(way.x, way.z), off = Math.atan2(Math.sin(goal - q.yaw), Math.cos(goal - q.yaw)); q.yaw += n ? clamp(off, -0.22, 0.22) : 0;
    for (const i of [0, 1] as const) {
      const sd = i ? -1 : 1, f = soles[i](t);
      root.copy(q.axis).multiplyScalar(sd * DIM.hipHalf); q.ankle[i].copy(spot(f.at)).sub(q.pelvis).multiplyScalar(1 / s); q.toe[i].copy(dirOut(f.toe)).normalize(); q.foot[i] = Math.atan2(q.toe[i].x, q.toe[i].z); q.down[i] = f.still ? 1 : 0;
      pole.copy(ahead).addScaledVector(q.axis, sd * 0.2).addScaledVector(spine, 0.12); elbow(root, q.ankle[i], DIM.thigh, DIM.shin, pole, q.knee[i]); over(root, q.ankle[i], q.knee[i], least(q.knee[i], 0.058), knees[i] ? knees[i]!.clone().sub(q.pelvis).multiplyScalar(1 / s) : undefined); (knees[i] ??= new T.Vector3()).copy(q.knee[i]).multiplyScalar(s).add(q.pelvis);
      armTo(q, i, spot(hands[i](t)).sub(q.pelvis).multiplyScalar(1 / s), s, ground);
    }
    take.push(q);
  }
  h.perform(take, { in: o.in ?? 0, out: o.out ?? 6, arms: o.arms ?? [1, 1], limbs: 4, hold: o.hold ?? true, limp: o.limp ?? { until: t0 + end, out: 6 } });
  return { from: t0, to: t0 + end, at: (t) => take.at(t), spot, yaw: yaw0 / DEG };
}

/* ───────── Tergeletak, dan jatuh sampai tergeletak ───────── */

export interface CrumpleOpts {
  /** Hadap (derajat) ke mana kepalanya jatuh. Bawaannya ke arah hadapnya. */
  way?: number;
  /** Rebah di sisi badan yang mana. Lengan di sisi itu terulur melewati kepalanya. */
  side?: 'L' | 'R';
  floor?: (x: number, z: number) => number;
  /** Paling lama jatuhnya, frame. */
  frames?: number;
  /** Telapak di sisi rebahnya sedang di titik ini (ruang set) waktu tenaganya habis: ia sedang menjangkau sesuatu. */
  reaching?: T.Vector3;
  /** Berakhir tepat di sikap ini (dari `sprawled`): dipakai potongan gambar yang menyamakan badannya. */
  into?: TakeFrame;
}
export interface Crumple { from: number; to: number; /** lututnya, pinggulnya, dan kepalanya kena lantai */ knees: number; hits: number; head: number; /** badannya diam */ still: number; at(t: number): TakeFrame; end: TakeFrame }

/** Kaki orang yang rebah miring, dari titik di bawah pinggulnya: [ke arah dadanya, dari lantai, ke arah kepalanya]. Yang di bawah hampir lurus, yang di atas menekuk dan lututnya di lantai. */
const REST = { low: [0.14, 0.05, -0.79] as V3, high: [0.29, 0.05, -0.62] as V3 };
/**
 * Kedua kaki orang yang jatuh: telapaknya tetap di tempatnya, badannya yang lewat di atasnya. Tumitnya terangkat, lututnya turun ke lantai,
 * lalu tungkainya rebah menyusul badannya. Ditulis ke rekaman jatuhnya sendiri.
 */
function legsOf(take: BodyTake, start: TakeFrame, o: { ahead: T.Vector3; chest: T.Vector3; near: 0 | 1; floor: (x: number, z: number) => number; scale: number; from: number; to: number }) {
  const s = o.scale, end = take.at(take.to).pelvis.clone(), root = new T.Vector3(), pole = new T.Vector3(), goal = new T.Vector3(), toe = new T.Vector3(), front = new T.Vector3(), spine = new T.Vector3();
  const from = ([0, 1] as const).map((i) => start.ankle[i].clone().multiplyScalar(s).add(start.pelvis)), into = ([0, 1] as const).map((i) => { const r = i === o.near ? REST.low : REST.high, p = end.clone().addScaledVector(o.chest, r[0] * s).addScaledVector(o.ahead, r[2] * s); p.y = o.floor(p.x, p.z) + r[1] * s; return p; });
  take.edit((q, n) => {
    front.set(0, 0, 1).applyQuaternion(q.torso); spine.set(0, 1, 0).applyQuaternion(q.torso); const lain = smoothstep(o.from, o.to, n), heel = smoothstep(1, o.from, n) * (1 - smoothstep(o.from + 4, o.to, n));
    for (const i of [0, 1] as const) {
      const sd = i ? -1 : 1; root.copy(q.axis).multiplyScalar(sd * DIM.hipHalf);
      goal.copy(from[i]).lerp(into[i], lain); goal.y += 0.045 * s * heel; goal.sub(q.pelvis).multiplyScalar(1 / s);
      pole.copy(o.ahead).multiplyScalar(1 - lain).addScaledVector(front, 0.25 + lain).addScaledVector(q.axis, sd * 0.05).addScaledVector(spine, 0.1 * lain);
      q.ankle[i].copy(elbow(root, goal, DIM.thigh, DIM.shin, pole, q.knee[i]));
      over(root, q.ankle[i], q.knee[i], (o.floor(q.pelvis.x + q.knee[i].x * s, q.pelvis.z + q.knee[i].z * s) - q.pelvis.y) / s + (i === o.near ? 0.06 : 0.066));
      // Ujung sepatunya: di lantai selagi tumitnya terangkat, lalu searah tulang keringnya waktu rebah.
      const shin = goal.copy(q.ankle[i]).sub(q.knee[i]).normalize(), was = start.toe[i]; toe.copy(was).setY(-0.75 * heel).normalize().lerp(shin.multiplyScalar(0.8).addScaledVector(front, 0.55), lain); q.toe[i].copy(toe.normalize());
      q.foot[i] = Math.atan2(q.toe[i].x, q.toe[i].z); q.down[i] = lain < 0.02 ? 1 : 0;
    }
  });
}
/** Lengannya sampai ke `to` (dari pinggulnya, ukuran badan 1): sikunya menekuk ke sisi yang wajar untuk letak tangannya, dan tidak pernah masuk ke lantai. `ahead` = sikunya di depan mukanya. */
function armTo(q: TakeFrame, i: 0 | 1, to: T.Vector3, s: number, ground: (x: number, z: number) => number, ahead = 0) {
  const sd = i ? -1 : 1, root = new T.Vector3(sd * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0).applyQuaternion(q.torso), own = to.clone().sub(root).multiplyScalar(1 / ARM).applyQuaternion(q.torso.clone().invert()), high = smoothstep(-0.25, 0.75, own.y), front = smoothstep(0.1, 0.6, own.z) * (1 - high);
  const pole = new T.Vector3(0.52, -0.42, -0.74).lerp(new T.Vector3(0.62, -0.72, -0.2), front).lerp(new T.Vector3(0.9, -0.25, 0.05), high); pole.x *= sd; pole.z += 1.6 * ahead; pole.applyQuaternion(q.torso);
  const least = (p: T.Vector3, gap: number) => (ground(q.pelvis.x + p.x * s, q.pelvis.z + p.z * s) - q.pelvis.y) / s + gap, end = elbow(root, to.clone(), DIM.upperArm, 0.31, pole, q.elbow[i]);
  over(root, end, q.elbow[i], least(q.elbow[i], 0.062)); q.hand[i].copy(end).sub(q.elbow[i]).normalize().multiplyScalar(DIM.foreArm).add(q.elbow[i]);
  const y = least(q.hand[i], 0.035); if (q.hand[i].y < y) q.hand[i].y = y;
}
/**
 * Satu badan yang kehilangan tenaganya. Lututnya yang habis dulu: ia turun di atas telapaknya yang diam sampai lututnya kena lantai, lalu
 * terbawa lewat di atas lututnya, ke depan dan ke samping, makin cepat, sampai pinggul, bahu, lalu kepalanya. Lengannya tertinggal, jatuh terakhir.
 */
function lose(start: TakeFrame, scale: number, t0: number, o: Required<Pick<CrumpleOpts, 'way' | 'side' | 'frames' | 'floor'>> & { land?: T.Vector3 }) {
  const s = scale, near = o.side === 'R' ? 1 : 0, sd = near ? 1 : -1, yaw = o.way * DEG, ahead = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), chest = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(sd), KNEES = 15, DOWN = 29;
  const p0 = start.pelvis, tall = p0.y - o.floor(p0.x, p0.z), thigh = DIM.thigh * s, spot = (p: V3) => { const q = new T.Vector3().addScaledVector(chest, p[0] * s).addScaledVector(ahead, p[2] * s); q.y = p[1] * s; return q; };
  const hop = (u: number, at: number, high: number, long: number) => { const v = (u - at) / long; return v > 0 && v < 1 ? high * 4 * v * (1 - v) : 0; };
  /** Selisih antara tempat ia jatuh dengan sendirinya dan tempat yang diminta: dibagi sepanjang jatuhnya. */
  let off: T.Vector3 | null = null;
  const path = (u: number) => {
    const a = Math.min(1, u / KNEES), b = clamp((u - KNEES) / (DOWN - KNEES), 0, 1) ** 1.8, tip = b * 77 * DEG, p = p0.clone().addScaledVector(ahead, 0.24 * s * smoothstep(0, 1, a) + thigh * Math.sin(tip)).addScaledVector(chest, -0.13 * s * b); if (off) p.addScaledVector(off, smoothstep(5, DOWN, u)); const low = o.floor(p.x, p.z);
    p.y = low + lerp(tall, lerp(0.49 * s, Math.max(0.148 * s, 0.05 * s + thigh * Math.cos(tip)), Math.min(1, b * 6)), a ** 1.8) + hop(u, DOWN, 0.016 * s, 5); return p;
  };
  if (o.land) off = o.land.clone().sub(path(1e3)).setY(0);
  const lie = facingOf(ahead.clone().setY(0.12), chest.clone().setY(-0.42)), lean = start.torso.clone().slerp(lie, 0.1), rel0 = start.torso.clone().invert().multiply(start.head), cheek = facingOf(ahead.clone().addScaledVector(chest, -0.03).setY(-0.05), chest.clone().addScaledVector(ahead, 0.1).setY(-0.12)), eul = new T.Euler();
  const end = path(1e3), hands = ([0, 1] as const).map((i) => start.elbow[i].clone().add(start.hand[i].clone().sub(start.elbow[i]).setLength(0.31)).multiplyScalar(s).add(p0)), rest = ([0, 1] as const).map((i) => { const p = end.clone().add(spot(i === near ? [0.39, 0, 0.75] : [0.33, 0, 0.31])); p.y = o.floor(p.x, p.z) + 0.036 * s; return p; });
  const take = new BodyTake(t0, s), q = takeFrame(), to = new T.Vector3(); q.yaw = start.yaw;
  for (let n = 0; n <= o.frames; n++) {
    q.pelvis.copy(path(n)); q.floor = o.floor(q.pelvis.x, q.pelvis.z);
    const tip = clamp((n - KNEES + 1) / (DOWN - KNEES + 1), 0, 1) ** 1.9; q.torso.copy(start.torso).slerp(lean, smoothstep(2, KNEES, n)).slerp(lie, tip);
    q.axis.set(1, 0, 0).applyQuaternion(q.torso); const w = Math.atan2(Math.sin(yaw - q.yaw), Math.cos(yaw - q.yaw)); q.yaw += clamp(w, -0.12, 0.12);
    // Kepalanya terkulai ke dada, tertinggal waktu badannya rebah, lalu sampai paling akhir dan memantul sedikit.
    const nod = 30 * smoothstep(1, 12, n) - 38 * smoothstep(KNEES + 2, DOWN - 2, n), fall = clamp((n - KNEES - 3) / (DOWN + 2 - KNEES - 3), 0, 1) ** 2, jolt = hop(n, DOWN + 2, 2.5, 6);
    q.head.copy(q.torso).multiply(rel0).multiply(new T.Quaternion().setFromEuler(eul.set(nod * DEG, 0, -sd * 9 * smoothstep(3, 14, n) * DEG, 'YXZ'))).slerp(cheek, fall).multiply(new T.Quaternion().setFromEuler(eul.set(0, 0, sd * jolt * DEG, 'YXZ')));
    for (const i of [0, 1] as const) {
      // Lengannya yang lemas duluan: jatuh menggantung dari bahunya selagi lututnya habis, lalu terlempar ke depan dan sampai sesudah badannya.
      const side = i ? -1 : 1, last = i === near ? DOWN + 2 : DOWN + 5, hang = to.set(side * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0).applyQuaternion(q.torso).multiplyScalar(s).add(q.pelvis).addScaledVector(ahead, 0.13 * s).addScaledVector(chest, side * sd * 0.05 * s); hang.y -= 0.5 * s;
      const loose = clamp((n - (i === near ? 1 : 3)) / 12, 0, 1) ** 1.7, thrown = clamp((n - KNEES + 1) / (last - KNEES + 1), 0, 1), a = hands[i], b = rest[i];
      to.set(lerp(a.x, hang.x, loose), lerp(a.y, hang.y, loose), lerp(a.z, hang.z, loose)); const flat = thrown ** 1.3, y = to.y; to.lerp(b, flat); to.y = lerp(y, b.y, thrown ** 1.7) + hop(n, last, 0.02 * s, 5); to.y = Math.max(to.y, o.floor(to.x, to.z) + 0.036 * s);
      to.sub(q.pelvis).multiplyScalar(1 / s); armTo(q, i, to, s, o.floor, i === near ? smoothstep(KNEES, DOWN - 2, n) : 0);
    }
    take.push(q);
  }
  legsOf(take, start, { ahead, chest, near, floor: o.floor, scale: s, from: KNEES - 3, to: DOWN + 3 });
  return { take, mark: { knees: t0 + KNEES, hits: t0 + DOWN, head: t0 + DOWN + 2, still: t0 + DOWN + 12 } };
}
/**
 * Sikap orang yang tergeletak miring sesudah pingsan: hasil jatuhnya sendiri, dari berdiri. Kepalanya ke hadap `way` (derajat), pinggulnya di (x, z).
 * Selalu sama persis untuk pilihan yang sama, jadi satu badan bisa muncul di dua tempat.
 */
const kept = new Map<string, TakeFrame>();
export function sprawled(o: { x: number; z: number; y: number; way: number; side?: 'L' | 'R'; scale?: number }): TakeFrame {
  const side = o.side ?? 'R', scale = o.scale ?? 1, key = `${side} ${scale}`;
  let q = kept.get(key);
  if (!q) {
    const start = takeFrame(), up = DIM.ankleH + DIM.L * 0.985; start.pelvis.set(0, up * scale, 0); start.axis.set(1, 0, 0);
    for (const i of [0, 1] as const) { const sd = i ? -1 : 1; start.ankle[i].set(sd * 0.08, DIM.ankleH - up, i ? -0.1 : 0.06); start.knee[i].set(sd * 0.08, -0.46, i ? -0.02 : 0.07); start.toe[i].set(sd * 0.1, 0, 1).normalize(); start.elbow[i].set(sd * 0.2, 0.05, 0.05); start.hand[i].set(sd * 0.2, -0.2, 0.12); }
    const near = side === 'R' ? 1 : 0, sd = near ? -1 : 1; start.elbow[near].set(sd * 0.18, 0.18, 0.24); start.hand[near].set(sd * 0.14, 0.24, 0.5);
    const { take } = lose(start, scale, 0, { way: 0, side, frames: 60, floor: () => 0 }); kept.set(key, (q = copyFrame(take.at(take.to)))); q.pelvis.x = q.pelvis.z = q.floor = 0;
  }
  return turned(q, o.way * DEG, new T.Vector3(o.x, o.y, o.z));
}
/** Pasang satu sikap diam sebagai badannya, dari frame `t0` sampai gerak berikutnya. */
export function lieStill(h: Human, t0: number, q: TakeFrame, to = t0 + 1) { note(h, t0, 'tergeletak', 'diam'); const take = new BodyTake(t0, h.home.scale); take.push(q); take.push(q); while (take.to < to) take.push(q); h.perform(take, { in: 0, out: 0, arms: [1, 1], limbs: 0, hold: true, limp: { until: 1e7, out: 1 } }); return take; }

/** Pingsan: tenaganya habis di frame `t0`, dan badannya rebah sendiri. Kembaliannya frame-frame benturannya. */
export function crumple(h: Human, t0: number, o: CrumpleOpts = {}): Crumple {
  const start = bodyNow(h, t0), s = h.home.scale, y = h.get('y', t0), floor = o.floor ?? (() => y), frames = o.frames ?? 60, way = o.way ?? h.get('yaw', t0), side = o.side ?? 'R';
  if (o.reaching) {
    const i = side === 'R' ? 1 : 0, sd = i ? -1 : 1, root = new T.Vector3(sd * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0).applyQuaternion(start.torso), pole = new T.Vector3(0.5 * sd, -0.8, -0.3).applyQuaternion(start.torso);
    const end = elbow(root, o.reaching.clone().sub(start.pelvis).multiplyScalar(1 / s), DIM.upperArm, 0.31, pole, start.elbow[i]); start.hand[i].copy(end).sub(start.elbow[i]).normalize().multiplyScalar(DIM.foreArm).add(start.elbow[i]);
  }
  const { take, mark } = lose(start, s, t0, { way, side, frames, floor, land: o.into?.pelvis });
  // Lantainya lantai yang sebenarnya, bukan titik terendah badannya: pinggulnya tidak turun mendadak di frame pertama. Menjelang diam
  // badannya menetap di sikap yang diminta: bedanya beberapa senti saja, karena jatuhnya dari simulasi yang sama.
  const play = new BodyTake(t0, s), from = Math.max(mark.head, mark.hits) - t0 + 2, till = Math.min(frames, from + 20);
  for (let n = 0; n <= frames; n++) { const u = o.into ? smoothstep(from, till, n) : 0, q = copyFrame(take.at(t0 + n)), now = u > 0 ? mixFrames(q, o.into!, u) : q; now.floor = floor(now.pelvis.x, now.pelvis.z); play.push(now); }
  // Tangannya baru lepas dari titik yang dijangkaunya waktu badannya sudah ikut turun.
  if (o.reaching) { const at = o.reaching.clone(); h.pin(side, t0 - 2, t0 + 5, () => at, { in: 2, out: 4 }); }
  h.perform(play, { in: 4, out: 6, arms: [1, 1], limbs: o.reaching ? [side === 'L' ? 0 : 5, side === 'R' ? 0 : 5] : 5, hold: true, limp: { until: 1e7, out: 1 } });
  note(h, t0, 'pingsan', `rebah ke sisi ${side === 'R' ? 'kanan' : 'kiri'}, satu lengan terulur`);
  return { from: t0, to: play.to, ...mark, at: (t) => play.at(t), end: play.at(play.to) };
}

/* ───────── Tersungkur ───────── */

export interface TripOpts { /** tangan yang melindungi sesuatu di dadanya: terangkat, tidak dipakai menahan */ guard?: 'L' | 'R'; /** terseret sejauh ini sesudah lututnya kena, meter */ slide?: number; floor?: (x: number, z: number) => number; /** bertahan di lantai sekian frame, terengah */ stay?: number; /** mukanya terangkat dari lantai mulai frame ini sesudah mulai jatuh, dan tetap terangkat */ raise?: number }
export interface Trip { from: number; /** lututnya, lalu telapaknya kena lantai */ knees: number; hand: number; /** berhenti */ still: number; to: number; yaw: number; spot(p: V3): T.Vector3 }
/**
 * Lututnya habis di tengah langkah: badannya terbawa lajunya, kedua lututnya kena dulu, lalu satu telapak menahan dan lengannya melipat.
 * Yang melindungi sesuatu tidak menahan dengan tangan itu. Sesudahnya `riseUp`.
 */
export function tripDown(h: Human, t0: number, o: TripOpts = {}): Trip {
  const s = h.home.scale, a = bodyNow(h, t0), b = bodyNow(h, t0 - 1), v = clamp(Math.hypot(a.pelvis.x - b.pelvis.x, a.pelvis.z - b.pelvis.z), 0.02, 0.2), hold = o.guard ?? 'L', brace = hold === 'L' ? 'R' : 'L', sd = brace === 'R' ? -1 : 1, far = v * 8.4 + (o.slide ?? 0.16), up = (p: V3): V3 => [p[0] * s, p[1] * s, p[2]], back: V3 = [0, -0.3, -1], stay = o.stay ?? 20;
  const palm: V3 = up([0.24 * sd, 0.03, far + 0.5 * s]);
  // Kaki depannya sempat menapak, tapi lututnya tidak menahan: badannya lewat di atasnya. Kaki belakangnya terseret menyusul.
  const run0 = new T.Vector3(a.pelvis.x - b.pelvis.x, 0, a.pelvis.z - b.pelvis.z).normalize(), ahead = (i: 0 | 1) => a.ankle[i].dot(run0), F = ahead(0) > ahead(1) ? 'LF' : 'RF', B = F === 'LF' ? 'RF' : 'LF', side = (k: 'LF' | 'RF') => (k === 'LF' ? 0.1 : -0.1), step = v * 3.4 + 0.12 * s, on: V3 = [0, 0, 1];
  const keys: FloorKey[] = [
    { t: 4, pelvis: up([0, 0.77, v * 3.8]), spine: [0, 0.92, 0.38], chest: [0, -0.38, 0.92], head: [10, 0, 0], [brace]: up([0.22 * sd, 0.72, v * 3.8 + 0.55 * s]), [F]: { at: up([side(F), DIM.ankleH, step]), toe: on, lift: 0.02 }, [B]: { at: up([side(B), 0.2, v * 3.8 - 0.34 * s]), toe: [0, -0.8, 0.6] } },
    { t: 9, pelvis: up([0.02, 0.5, v * 7]), spine: [0, 0.75, 0.66], chest: [0, -0.66, 0.75], head: [14, 0, 0], [brace]: up([0.25 * sd, 0.24, v * 7 + 0.62 * s]), [F]: { at: up([side(F), 0.1, Math.max(step, v * 7 - 0.4 * s)]), toe: [0, -0.7, 0.7], lift: 0.005 }, [B]: { at: up([side(B), 0.09, v * 7 - 0.36 * s]), toe: back, lift: 0.01 } },
    { t: 13, pelvis: up([0.02, 0.41, far - 0.12]), spine: [0, 0.45, 0.89], chest: [0, -0.89, 0.45], head: [4, 0, 0], [brace]: up([0.24 * sd, 0.03, far - 0.02 + 0.5 * s]), LF: { at: up([0.1, 0.085, far - 0.12 + shinsAt(0.41, -1) * s]), toe: back, lift: 0.004 }, RF: { at: up([-0.1, 0.085, far - 0.12 + shinsAt(0.42, -1) * s]), toe: back, lift: 0.004 } },
    { t: 18, pelvis: up([0.03, 0.32, far]), spine: [0.05 * sd, 0.2, 0.98], chest: [0.1 * sd, -0.98, 0.2], head: [-20, 0, 0], [brace]: palm, LF: { at: up([0.1, 0.08, far + shinsAt(0.32, -1) * s]), toe: back, lift: 0.004 }, RF: { at: up([-0.1, 0.08, far + shinsAt(0.335, -1) * s]), toe: back, lift: 0.004 } },
    { t: 25, pelvis: up([0.03, 0.34, far]), spine: [0.03 * sd, 0.26, 0.97], chest: [0.06 * sd, -0.97, 0.26], head: [-26, 0, 0], [brace]: palm },
  ];
  for (let n = 25; n < 25 + stay; n += 9) keys.push({ t: n + 4, spine: [0.03 * sd, 0.23, 0.97], chest: [0.06 * sd, -0.97, 0.23], pelvis: up([0.03, 0.34, far]) }, { t: n + 9, spine: [0.03 * sd, 0.27, 0.96], chest: [0.06 * sd, -0.96, 0.27], pelvis: up([0.03, 0.345, far]), head: n + 9 > (o.raise ?? 1e9) ? [26, 0, 0] : [-24, 0, 0], [brace]: palm });
  const run = floorwork(h, t0, keys, { floor: o.floor, carry: true, in: 0, yaw: Math.atan2(a.pelvis.x - b.pelvis.x, a.pelvis.z - b.pelvis.z) / DEG });
  h.hand(t0 + 3, brace, 'rata', 7, { flex: -58, spread: 8 });
  // Yang dijaganya terangkat lebih dulu dari badannya.
  h.pin(hold, t0, run.to, (t) => { const k = smoothstep(t0 + 2, t0 + 9, t) * (1 - smoothstep(t0 + 20, t0 + 34, t)), q = run.at(t), c = new T.Vector3((hold === 'L' ? 1 : -1) * 0.05, 0.3, 0.17).lerp(new T.Vector3((hold === 'L' ? 1 : -1) * 0.2, 0.42, 0.42), k).applyQuaternion(q.torso).multiplyScalar(s).add(q.pelvis); c.y += 0.1 * k * s; return c; }, { in: 5, out: 8 });
  note(h, t0, 'tersungkur', `lututnya habis sambil berlari, ${brace === 'R' ? 'tangan kanan' : 'tangan kiri'} menahan, yang lain melindungi dadanya`);
  return { from: t0, knees: t0 + 10.5, hand: t0 + 13, still: t0 + 25, to: run.to, yaw: run.yaw, spot: run.spot };
}

/* ───────── Bangun dari lantai ───────── */

export interface RiseOpts {
  /** Batuknya, frame sesudah mulai. Tiap batuk melipat badannya. */
  coughs?: number[];
  /** Tangan yang melindungi sesuatu di dadanya selagi bangun. */
  guard?: 'L' | 'R';
  /** Berapa kali lebih lambat dari biasa. */
  slow?: number;
  /** Sampai mana: `knees` = berlutut tegak, `stand` = berdiri. */
  to?: 'knees' | 'stand';
  floor?: (x: number, z: number) => number;
}
export interface Rise { from: number; /** telapaknya menumpu lantai */ push: number; /** badannya sudah di atas lutut dan tangannya */ fours: number; /** punggungnya tegak */ knees: number; to: number; yaw: number }
/**
 * Bangun dari tergeletak miring atau tengkurap: badannya digulingkan ke depan, kedua telapaknya mendorong lantai, lututnya ditarik ke bawah
 * pinggulnya, lalu punggungnya tegak. Batuknya dulu kalau ada. Menghadap ke arah kepalanya tadi.
 */
export function riseUp(h: Human, t0: number, o: RiseOpts = {}): Rise {
  const k = o.slow ?? 1, s = h.home.scale, now = bodyNow(h, t0), up = (p: V3): V3 => [p[0] * s, p[1] * s, p[2] * s], coughs = o.coughs ?? [], lastCough = coughs.length ? Math.max(...coughs) : 0, a = lastCough + (coughs.length ? 5 : 1);
  // Miring ke sisi mana ia tergeletak: dadanya menghadap ke kiri atau ke kanan dari arah kepalanya.
  const spine = UP.clone().applyQuaternion(now.torso), chest = new T.Vector3(0, 0, 1).applyQuaternion(now.torso), yaw0 = Math.atan2(spine.x, spine.z), left = chest.x * Math.cos(yaw0) - chest.z * Math.sin(yaw0), sd = left >= 0 ? 1 : -1, low = sd > 0 ? 'R' : 'L', high = low === 'R' ? 'L' : 'R', out = (p: V3): V3 => up([p[0] * sd, p[1], p[2]]);
  const keys: FloorKey[] = [], F = (n: number) => a + n * k, back: V3 = [0, -0.25, -1], flat = Math.abs(left) < 0.45;
  const knee = (now.knee[0].x + now.knee[1].x) * 0.5 * Math.sin(yaw0) + (now.knee[0].z + now.knee[1].z) * 0.5 * Math.cos(yaw0), curled = knee > -0.05;
  /** Kedua mata kakinya sekarang, di ruang yang sama dengan kunci-kuncinya: diam di situ sampai ia berguling. */
  const lain = (['L', 'R'] as const).map((_, i): V3 => { const p = now.ankle[i], x = p.x * Math.cos(yaw0) - p.z * Math.sin(yaw0); return [x * sd, 0.052, p.x * Math.sin(yaw0) + p.z * Math.cos(yaw0)]; }), li = low === 'L' ? 0 : 1, hi = 1 - li;
  const stay = (m = 0): Partial<FloorKey> => ({ [`${low}F`]: { at: out([lain[li][0] + 0.01 * m, lain[li][1], lain[li][2] + 0.025 * m]), lift: 0 }, [`${high}F`]: { at: out([lain[hi][0] + 0.03 * m, lain[hi][1], lain[hi][2] + 0.06 * m]), lift: 0 } });
  // Batuk sambil miring: dagunya ke dada, punggungnya melipat ke depan, lututnya tertarik sedikit di lantai.
  coughs.forEach((c, i) => {
    const m = 1 + 0.35 * i;
    keys.push({ t: c, pelvis: out([0.02, 0.135, 0.015 * m]), spine: [(flat ? 0.03 : 0.06 * m) * sd, 0.12 + 0.06 * m, 1], chest: [sd * (flat ? 0.15 : 1), flat ? -1 : -0.34, 0.02], head: [flat ? -20 - 9 * m : -11 - 9 * m, 0, -4 * sd], ...stay(m) }, { t: c + 5, pelvis: out([0.02, 0.14, 0.01 * m]), spine: [(flat ? 0.02 : 0.06) * sd, 0.12 + 0.03 * i, 1], chest: [sd * (flat ? 0.12 : 1), flat ? -1 : -0.38, 0], head: [-6, 0, 0], ...stay(0.5 * m), ...(flat ? {} : { [low]: out([0.38 + 0.03 * i, 0.036, 0.7 - 0.06 * i]) }) });
  });
  // Yang meringkuk bangun di atas lututnya yang sudah terlipat di depannya. Yang lain mendorong badannya ke belakang, ke atas lututnya yang
  // tinggal di tempat: yang tengkurap lurus ke belakang, yang miring sambil berguling ke depan.
  const z = curled ? 0.3 : flat ? -0.3 : -0.24, x = flat || curled ? 0.05 : 0.16, high0 = curled ? 0.495 : 0.506, way = curled ? 1 : -1;
  const feet = (y: number, at: number, w: 1 | -1): Partial<FloorKey> => ({ [`${low}F`]: { at: out([x - 0.09, 0.078, at + shinsAt(y, w)]), toe: back, lift: 0.006 }, [`${high}F`]: { at: out([x + 0.09, 0.078, at + shinsAt(y + 0.012, w)]), toe: back, lift: 0.006 } });
  const palms = (at: number, y = 0.03, dz = 0): Partial<FloorKey> => ({ [low]: out([x - 0.22, y, at + dz]), [high]: out([x + 0.2, y, at + dz]) });
  if (curled || flat) keys.push(
    { t: F(9), pelvis: out([x, curled ? 0.17 : 0.15, 0.04]), spine: [0.02 * sd, 0.22, 1], chest: [(flat ? 0.12 : 0.8) * sd, flat ? -0.99 : -0.6, 0.14], head: [6, 0, 0], [low]: out([-0.2, 0.03, 0.58]), [high]: out([0.27, 0.03, 0.5]), ...feet(curled ? 0.17 : 0.15, 0.04, way) },
    { t: F(20), pelvis: out([x, 0.28, 0.02]), spine: [0, 0.36, 0.93], chest: [0.2 * sd, -0.9, 0.36], head: [-14, 0, 0], ...palms(0.52), ...feet(0.28, 0.02, way) },
    // Pinggulnya melingkar di atas lututnya yang diam, sepanjang pahanya.
    ...(curled ? [] : [{ t: F(27), pelvis: out([x, 0.432, -0.125]), ...feet(0.432, -0.125, -1) }]),
  ); else keys.push(
    // Telapaknya mencari lantai di depan dadanya, badannya berguling ke atas lutut yang di depan, lalu pinggulnya melingkar naik di atas
    // kedua lutut itu, yang tidak berpindah.
    { t: Math.max(0.5, F(-1)), ...stay(0) }, { t: F(4), [low]: out([0.36, 0.036, 0.52]) },
    { t: F(10), pelvis: out([0.05, 0.19, 0.07]), spine: [0.03 * sd, 0.24, 1], chest: [0.62 * sd, -0.8, 0.1], head: [2, 0, 0], ...palms(0.33), [low]: out([0.15, 0.03, 0.38]), [`${low}F`]: { at: out([0.11, 0.062, -0.76]), toe: back, lift: 0.004 }, [`${high}F`]: { at: out([0.28, 0.062, -0.67]), toe: back, lift: 0.004 } },
    { t: F(21), pelvis: out([0.11, 0.35, 0.05]), spine: [0, 0.4, 0.92], chest: [0.14 * sd, -0.9, 0.38], head: [-14, 0, 0], ...palms(0.29), [`${low}F`]: { at: out([0.08, 0.075, -0.725]), toe: back, lift: 0.004 }, [`${high}F`]: { at: out([0.26, 0.075, -0.695]), toe: back, lift: 0.004 } },
  );
  keys.push(
    { t: F(33), pelvis: out([x, high0, z]), spine: [0, 0.24, 0.97], chest: [0.04 * sd, -0.97, 0.24], head: [-22, 0, 0], ...palms(z, 0.03, flat || curled ? 0.42 : 0.48), ...feet(high0, z, way) },
    { t: F(50), pelvis: out([x, high0 + (curled ? 0.005 : 0), z]), spine: [0, 1, 0.2], chest: [0, -0.2, 1], head: [-8, 0, 0], ...palms(z, 0.52, 0.24), ...feet(high0, z, way) },
  );
  const act = floorwork(h, t0, keys, { floor: o.floor, hold: true, out: 8 }), push = t0 + F(7), lifted = t0 + F(38), free = o.guard;
  // Telapaknya rata menekan lantai, lalu lepas waktu punggungnya tegak.
  for (const side of [low, high] as const) if (side !== free) h.hand(push - 6, side, 'rata', 7, { flex: -58, spread: 7 }).hand(lifted, side, 'santai', 10);
  note(h, t0, 'bangun dari lantai', `${coughs.length ? 'tersentak sambil batuk, ' : ''}${free ? 'satu tangan melindungi dadanya, ' : ''}${o.to === 'stand' ? 'sampai berdiri' : 'sampai berlutut'}`);
  return { from: t0, push, fours: t0 + F(33), knees: t0 + F(50), to: act.to, yaw: act.yaw };
}
