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
import { frameOf, FreeBody } from './freebody';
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
  const soles = [sole('LF'), sole('RF')], take = new BodyTake(t0, s), q = takeFrame(), qy = new T.Quaternion().setFromAxisAngle(UP, yaw0), root = new T.Vector3(), pole = new T.Vector3(), low = (p: T.Vector3, gap: number) => { const x = p.x * s + q.pelvis.x, z = p.z * s + q.pelvis.z, least = (ground(x, z) - q.pelvis.y) / s + gap; if (p.y < least) p.y = least; };
  q.yaw = now.yaw;
  for (let n = 0; n <= Math.ceil(end); n++) {
    const t = Math.min(n, end);
    q.pelvis.copy(spot(pelvis(t))); q.torso.set(qs[0](t), qs[1](t), qs[2](t), qs[3](t)).normalize().premultiply(qy);
    const [hp, hy, hr] = head(t), ahead = new T.Vector3(0, 0, 1).applyQuaternion(q.torso), spine = UP.clone().applyQuaternion(q.torso);
    q.head.copy(q.torso).multiply(new T.Quaternion().setFromEuler(new T.Euler(-hp * DEG, hy * DEG, -hr * DEG, 'YXZ'))); q.axis.set(1, 0, 0).applyQuaternion(q.torso); q.floor = ground(q.pelvis.x, q.pelvis.z);
    const way = Math.hypot(ahead.x, ahead.z) > 0.5 && spine.y > -0.3 ? ahead : spine, goal = Math.atan2(way.x, way.z), off = Math.atan2(Math.sin(goal - q.yaw), Math.cos(goal - q.yaw)); q.yaw += n ? clamp(off, -0.22, 0.22) : 0;
    for (const i of [0, 1] as const) {
      const sd = i ? -1 : 1, f = soles[i](t);
      root.copy(q.axis).multiplyScalar(sd * DIM.hipHalf); q.ankle[i].copy(spot(f.at)).sub(q.pelvis).multiplyScalar(1 / s); q.toe[i].copy(dirOut(f.toe)).normalize(); q.foot[i] = Math.atan2(q.toe[i].x, q.toe[i].z); q.down[i] = f.still ? 1 : 0;
      pole.copy(ahead).addScaledVector(q.axis, sd * 0.2).addScaledVector(spine, 0.12); elbow(root, q.ankle[i], DIM.thigh, DIM.shin, pole, q.knee[i]); low(q.knee[i], 0.058);
      root.set(sd * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0).applyQuaternion(q.torso);
      const to = spot(hands[i](t)).sub(q.pelvis).multiplyScalar(1 / s), own = to.clone().sub(root).multiplyScalar(1 / ARM).applyQuaternion(q.torso.clone().invert()), high = smoothstep(-0.25, 0.75, own.y), front = smoothstep(0.1, 0.6, own.z) * (1 - high);
      pole.set(0.52, -0.42, -0.74).lerp(new T.Vector3(0.62, -0.72, -0.2), front).lerp(new T.Vector3(0.9, -0.25, 0.05), high); pole.x *= sd; pole.applyQuaternion(q.torso);
      // Sikunya tidak masuk ke lantai: arah tekuknya diangkat sampai lewat di atasnya.
      for (let k = 0; k < 8; k++) { const end = elbow(root, to.clone(), DIM.upperArm, 0.31, pole, q.elbow[i]); if (q.elbow[i].y * s + q.pelvis.y > ground(q.pelvis.x + q.elbow[i].x * s, q.pelvis.z + q.elbow[i].z * s) + 0.042 * s || k === 7) { q.hand[i].copy(end).sub(q.elbow[i]).normalize().multiplyScalar(DIM.foreArm).add(q.elbow[i]); break; } pole.normalize().addScaledVector(UP, 0.35); }
      low(q.elbow[i], 0.04); low(q.hand[i], 0.035);
    }
    take.push(q);
  }
  h.perform(take, { in: o.in ?? 0, out: o.out ?? 6, arms: o.arms ?? [1, 1], limbs: 0, hold: o.hold ?? true, limp: o.limp ?? { until: t0 + end, out: 6 } });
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
  /** Laju badannya waktu mulai, m/dtk. Bawaannya laju geraknya sekarang. */
  speed?: V3;
  /** Telapak di sisi rebahnya sedang di titik ini (ruang set) waktu tenaganya habis: ia sedang menjangkau sesuatu. */
  reaching?: T.Vector3;
  /** Berakhir tepat di sikap ini (dari `sprawled`): dipakai potongan gambar yang menyamakan badannya. */
  into?: TakeFrame;
}
export interface Crumple { from: number; to: number; /** lututnya, pinggulnya, dan kepalanya kena lantai */ knees: number; hits: number; head: number; /** badannya diam */ still: number; at(t: number): TakeFrame; end: TakeFrame }
const plain = (floor: (x: number, z: number) => number) => (p: T.Vector3, r: number) => { const low = floor(p.x, p.z) + r; return p.y < low ? new T.Vector3(0, low - p.y, 0) : null; };

/** Simulasi satu badan yang kehilangan tenaganya: lututnya dulu yang lepas, lalu ia rebah miring dengan satu lengan terulur ke depan kepalanya. */
function lose(start: TakeFrame, scale: number, t0: number, o: Required<Pick<CrumpleOpts, 'way' | 'side' | 'frames' | 'floor'>> & { speed: T.Vector3 }) {
  const near = o.side === 'R' ? 'R' : 'L', far = near === 'R' ? 'L' : 'R', sd = near === 'R' ? 1 : -1, yaw = o.way * DEG, ahead = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), left = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const lie = facingOf(ahead.clone().setY(0.12), left.clone().multiplyScalar(sd).setY(-0.1)), body = new FreeBody({ scale, solid: plain(o.floor), rub: 0.75, drag: 1.4, quick: 5 }).stand(start, o.speed), mark = { knees: 0, hits: 0, head: 0, still: 0 };
  // Pinggulnya turun lurus selagi lututnya melipat, lalu badannya terbawa ke depan dan ke samping. Lebih lambat dari jatuh bebas: kakinya masih menahan sedikit.
  const p0 = start.pelvis, y0 = o.floor(p0.x, p0.z), tall = p0.y - y0, FALL = 17, path = (u: number) => { const d = Math.min(1, u / FALL) ** 1.9, f = smoothstep(4, 25, u), p = p0.clone().addScaledVector(ahead, 0.34 * scale * f).addScaledVector(left, -sd * 0.12 * scale * f); return p.setY(o.floor(p.x, p.z) + lerp(tall, 0.17 * scale, d)); };
  const take = body.record(t0, o.frames, (t, q, b) => {
    const u = t - t0, gone = smoothstep(1, 12, u), down = smoothstep(14, 30, u), limp = smoothstep(26, 46, u);
    q.look = null; q.wind = null; q.upright = 0; q.thrust.set(0, 0, 0); q.lock = 0;
    q.legs = lerp(lerp(10, 3.4, gone), 0.7, limp); q.arms = lerp(lerp(9, 4.2, gone), 0.6, limp); q.neck = lerp(lerp(10, 3, gone), 1.2, limp); q.hp = -20 * gone * (1 - down); q.hr = sd * 12 * gone * (1 - down);
    // Kakinya melipat waktu ia turun, lalu tertinggal terjulur di belakangnya. Yang di atas menekuk lebih jauh.
    q[`${near}F`] = [0.05, lerp(-0.86, -0.93, down), lerp(0.24, 0.16, down)]; q[`${far}F`] = [0.05, lerp(-0.84, -0.8, down), lerp(0.2, 0.42, down)]; q.toes = 45;
    // Satu lengan masih menjangkau yang tadi ditujunya, yang lain jatuh di depan dadanya.
    q[near] = [0.1, lerp(0.3, 0.95, smoothstep(4, 22, u)), lerp(0.8, 0.2, smoothstep(4, 22, u))]; q[far] = [0.0, lerp(-0.5, -0.1, down), lerp(0.4, 0.62, down)];
    q.face = start.torso.clone().slerp(lie, smoothstep(2, 21, u)); q.turn = 7 * smoothstep(0, 4, u) * (1 - smoothstep(24, 38, u));
    q.to = u < 30 ? path(u) : null; q.pull = 11 * (1 - smoothstep(20, 30, u)); q.most = 34;
    if (!mark.knees && Math.min(b.at('kneeL').y, b.at('kneeR').y) < o.floor(b.at('pelvis').x, b.at('pelvis').z) + 0.1 * scale) mark.knees = t; if (!mark.hits && b.at('pelvis').y < o.floor(b.at('pelvis').x, b.at('pelvis').z) + 0.2 * scale) mark.hits = t; if (!mark.head && b.at('head').y < o.floor(b.at('head').x, b.at('head').z) + 0.25 * scale) mark.head = t;
  });
  const a = takeFrame(), b = takeFrame(); mark.still = take.to; for (let t = take.to; t > t0 + 10; t--) { take.at(t, a); take.at(t - 1, b); if (a.pelvis.distanceTo(b.pelvis) > 0.004 || a.torso.angleTo(b.torso) > 0.012) { mark.still = t; break; } }
  return { take, mark };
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
    const { take } = lose(start, scale, 0, { way: 0, side, frames: 96, floor: () => 0, speed: new T.Vector3(0, 0, 0.5) }); kept.set(key, (q = copyFrame(take.at(take.to)))); q.pelvis.x = q.pelvis.z = q.floor = 0;
    // Kepalanya rebah di pangkal lengannya: pipinya di bawah, mukanya ke samping, bukan ke lantai.
    q.head.copy(facingOf(new T.Vector3(0.03 * sd, -0.05, 1), new T.Vector3(-sd, -0.12, 0.1)));
  }
  return turned(q, o.way * DEG, new T.Vector3(o.x, o.y, o.z));
}
/** Pasang satu sikap diam sebagai badannya, dari frame `t0` sampai gerak berikutnya. */
export function lieStill(h: Human, t0: number, q: TakeFrame, to = t0 + 1) { const take = new BodyTake(t0, h.home.scale); take.push(q); take.push(q); while (take.to < to) take.push(q); h.perform(take, { in: 0, out: 0, arms: [1, 1], limbs: 0, hold: true, limp: { until: 1e7, out: 1 } }); return take; }

/** Pingsan: tenaganya habis di frame `t0`, dan badannya rebah sendiri. Kembaliannya frame-frame benturannya. */
export function crumple(h: Human, t0: number, o: CrumpleOpts = {}): Crumple {
  const start = bodyNow(h, t0), was = bodyNow(h, t0 - 1), s = h.home.scale, y = h.get('y', t0), floor = o.floor ?? (() => y), frames = o.frames ?? 84, way = o.way ?? h.get('yaw', t0), side = o.side ?? 'R';
  if (o.reaching) {
    const i = side === 'R' ? 1 : 0, sd = i ? -1 : 1, root = new T.Vector3(sd * DIM.shoulderHalf, DIM.torsoLen - DIM.shoulderDrop, 0).applyQuaternion(start.torso), pole = new T.Vector3(0.5 * sd, -0.8, -0.3).applyQuaternion(start.torso);
    const end = elbow(root, o.reaching.clone().sub(start.pelvis).multiplyScalar(1 / s), DIM.upperArm, 0.31, pole, start.elbow[i]); start.hand[i].copy(end).sub(start.elbow[i]).normalize().multiplyScalar(DIM.foreArm).add(start.elbow[i]);
  }
  const { take, mark } = lose(start, s, t0, { way, side, frames, floor, speed: o.speed ? vec(o.speed) : start.pelvis.clone().sub(was.pelvis).multiplyScalar(24) });
  let play = take;
  if (o.into) {
    // Menjelang diam badannya menetap di sikap yang diminta: bedanya beberapa senti saja, karena jatuhnya dari simulasi yang sama.
    play = new BodyTake(t0, s); const a = Math.max(mark.head, mark.hits) - t0 + 2, b = Math.min(frames, a + 20);
    for (let n = 0; n <= frames; n++) { const u = smoothstep(a, b, n); play.push(u > 0 ? mixFrames(take.at(t0 + n), o.into, u) : take.at(t0 + n)); }
  }
  h.perform(play, { in: 4, out: 6, arms: [1, 1], limbs: o.reaching ? 0 : 5, hold: true, limp: { until: 1e7, out: 1 } });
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
  const keys: FloorKey[] = [];
  coughs.forEach((c, i) => { const m = 1 + 0.35 * i; keys.push({ t: c, pelvis: out([0.02, 0.125, 0.03 * m]), spine: [0.05 * sd, 0.12 + 0.07 * m, 1], chest: [sd, -0.14 * m, 0.02], head: [-20 - 9 * m, 0, -4 * sd] }, { t: c + 5, pelvis: out([0.02, 0.12, 0.02 * m]), spine: [0.03 * sd, 0.1 + 0.03 * i, 1], chest: [sd, -0.06 * m, 0], head: [-6, 0, 0] }); });
  // Yang meringkuk bangun di atas lututnya yang sudah terlipat. Yang tengkurap menarik lututnya ke bawah pinggulnya.
  const knee = (now.knee[0].x + now.knee[1].x) * 0.5 * Math.sin(yaw0) + (now.knee[0].z + now.knee[1].z) * 0.5 * Math.cos(yaw0), curled = knee > -0.05, z = curled ? 0.3 : 0.02, feet = (y: number, at: number, w: 1 | -1): Partial<FloorKey> => ({ [`${low}F`]: { at: out([-0.04, 0.078, at + shinsAt(y, w)]), toe: back, lift: 0.006 }, [`${high}F`]: { at: out([0.14, 0.078, at + shinsAt(y + 0.012, w)]), toe: back, lift: 0.006 } });
  const F = (n: number) => a + n * k, back: V3 = [0, -0.25, -1], w = curled ? 1 : -1;
  keys.push(
    { t: F(9), pelvis: out([0.05, curled ? 0.17 : 0.15, 0.04]), spine: [0.02 * sd, 0.22, 1], chest: [0.8 * sd, -0.55, 0.12], head: [6, 0, 0], [low]: out([-0.2, 0.03, 0.58]), [high]: out([0.27, 0.03, 0.5]), ...feet(curled ? 0.17 : 0.15, 0.04, w) },
    { t: F(20), pelvis: out([0.05, 0.28, 0.02]), spine: [0, 0.36, 0.93], chest: [0.2 * sd, -0.9, 0.36], head: [-14, 0, 0], [low]: out([-0.19, 0.03, 0.52]), [high]: out([0.24, 0.03, 0.52]), ...feet(0.28, 0.02, w) },
    { t: F(33), pelvis: out([0.05, 0.495, z]), spine: [0, 0.24, 0.97], chest: [0.04 * sd, -0.97, 0.24], head: [-22, 0, 0], [low]: out([-0.17, 0.03, z + 0.42]), [high]: out([0.25, 0.03, z + 0.42]), ...feet(0.495, z, 1) },
    { t: F(50), pelvis: out([0.05, 0.5, z]), spine: [0, 1, 0.2], chest: [0, -0.2, 1], head: [-8, 0, 0], [low]: out([-0.2, 0.52, z + 0.24]), [high]: out([0.26, 0.52, z + 0.24]), ...feet(0.495, z, 1) },
  );
  const act = floorwork(h, t0, keys, { floor: o.floor, hold: true, out: 8 }), push = t0 + F(7), lifted = t0 + F(38), free = o.guard;
  // Telapaknya rata menekan lantai, lalu lepas waktu punggungnya tegak.
  for (const side of [low, high] as const) if (side !== free) h.hand(push - 6, side, 'rata', 7, { flex: -58, spread: 7 }).hand(lifted, side, 'santai', 10);
  note(h, t0, 'bangun dari lantai', `${coughs.length ? 'tersentak sambil batuk, ' : ''}${free ? 'satu tangan melindungi dadanya, ' : ''}${o.to === 'stand' ? 'sampai berdiri' : 'sampai berlutut'}`);
  return { from: t0, push, fours: t0 + F(33), knees: t0 + F(50), to: act.to, yaw: act.yaw };
}
