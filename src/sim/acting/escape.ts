/**
 * Lepas dari tali: mengangkat jerat lewat kepala, dan memotong tali urat demi urat.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { smoothstep } from '../mathx';
import { DIM } from '../dims';
import type { Human } from './human';
import { note } from './moveList';
import type { Place } from './things';

/**
 * Jerat yang ditarik menjauh dari leher oleh tangan yang memegangnya: sejauh apa lingkarannya bergeser di sudut `w` (0 = depan, + = ke kanan
 * tokoh), ruang dada. `base` = lingkarannya tanpa dipegang, `L` dan `R` = letak kedua pegangannya, `on` = seberapa dipegang (kiri, kanan).
 * Di antara kedua tangan talinya lurus, sesudahnya kembali menempel ke leher. Dipakai `Noose` dan `liftOff`, jadi keduanya selalu sama.
 */
export function tugged(w: number, base: (w: number) => Vector3, L: Vector3, R: Vector3, on: readonly [number, number]): Vector3 {
  const a = Math.atan2(Math.sin(w), Math.cos(w)), q = Math.max(-1, Math.min(1, a / GRIP)), past = Math.max(0, Math.abs(a) - GRIP) / 0.75, fade = Math.exp(-past * past);
  return L.clone().sub(base(-GRIP)).multiplyScalar(0.5 * (1 - q) * on[0]).addScaledVector(R.clone().sub(base(GRIP)), 0.5 * (1 + q) * on[1]).multiplyScalar(fade);
}
/** Sudut pegangan kedua tangan di lingkarannya, radian dari depan. */
const GRIP = 1;
export interface LiftOffOpts {
  /** Mulai melonggarkannya di leher, lewat dari puncak kepala, sampai di depan dada, dan dilepas dari tangan. Frame. */
  start: number; clear: number; out: number; letGo: number;
  /** Letak simpulnya di leher: derajat dari belakang ke kiri tokoh. */
  side?: number;
  /** Letak tangan kirinya di jerat yang masih di leher, ruang dada; yang kanan bercermin. Samakan dengan `held` di `Noose`. */
  hold?: readonly [number, number, number];
  /** Ujung talinya dan arah tarikannya di frame itu, dunia: sesudah dilepas, lingkarannya menggantung dari sini. */
  rope: (t: number) => { p: Vector3; away: Vector3 };
  /** Lingkaran yang kosong itu terkulai ke mana, dunia. Bawaannya ke bawah; di dalam arus, ke hilir. */
  drape?: (t: number) => Vector3;
  /** Hanya satu tangan yang mengangkatnya, tangan lainnya memegang yang lain. */
  only?: 'L' | 'R';
}
/**
 * Mengangkat jerat dari lehernya sendiri dengan dua tangan: dilonggarkan dulu, naik lewat puncak kepala, turun di depan dada, lalu dilepas.
 * Tangan dan lingkarannya memakai kurva yang sama. `off` untuk `Noose`, `knot` = letak simpulnya selama masih dipegang (dunia).
 */
export function liftOff(h: Human, o: LiftOffOpts) {
  const s = h.home.scale, a = ((o.side ?? 34) * Math.PI) / 180 + Math.PI, slack = o.start + 0.42 * (o.clear - o.start);
  const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), radial = (w: number) => new Vector3(-Math.sin(w), 0, Math.cos(w));
  /** `mine`: menurut badannya yang terus bergerak, juga sesudah jeratnya dilepas. */
  const at = (q: number, mine = false) => {
    const t = Math.min(q, o.letGo), b = mine ? q : t, wide = smoothstep(o.start, slack, t), up = smoothstep(slack - 2, o.clear, t), fore = smoothstep(o.clear - 1, o.out, t);
    // Lingkarannya menyusur sumbu kepalanya, ke mana pun kepala itu sedang menengadah: dagu dan hidungnya lewat lebih dulu, baru tengkuknya.
    const r = (0.146 + (DIM.headR + 0.052 - 0.146) * wide) * s, tilt = -0.42 * Math.sin(Math.PI * up) + 1.15 * fore, chest = h.facing('chest', b), crown = smoothstep(0, 0.6, wide) * (1 - smoothstep(0.2, 1, fore));
    const over = h.part('head', b, [0, -0.2 + 0.56 * up, 0]), front = h.part('chest', b, [0, 0.62, 0.5]), rest = h.part('chest', b, [0, 0.14, 0.45]);
    // Dari atas ubun-ubun ke depan dulu, baru turun ke depan dadanya.
    const mid = h.part('chest', b, [0, 0.026, 0]).lerp(over, smoothstep(0, 0.6, wide)); if (fore > 0) mid.multiplyScalar((1 - fore) ** 2).addScaledVector(front, 2 * fore * (1 - fore)).addScaledVector(rest, fore * fore);
    const turn = chest.clone().slerp(h.facing('head', b), crown).multiply(new Quaternion().setFromAxisAngle(X, tilt));
    const circle = (w: number) => radial(w).multiplyScalar(r).addScaledVector(Y, 0), free = 1 - wide, low = (p: readonly [number, number, number], sd: number) => new Vector3(p[0] * sd, p[1] - 0.026, p[2]).multiplyScalar(s);
    const pulled = o.hold && free > 0 ? (w: number) => tugged(w, circle, low(o.hold!, 1), low(o.hold!, -1), [o.only === 'R' ? 0 : free, o.only === 'L' ? 0 : free]) : null;
    return { ring: (w: number) => { const p = circle(w); if (pulled) p.add(pulled(w)); return p.applyQuaternion(turn).add(mid); }, out: radial(a).applyQuaternion(turn) };
  };
  const hand = (side: 'L' | 'R') => (t: number) => at(t, true).ring((side === 'L' ? -1 : 1) * (1 + 0.4 * smoothstep(o.clear, o.out, t)));
  for (const side of ['L', 'R'] as const) if (!o.only || o.only === side) h.pin(side, o.start - 9, o.letGo + 11, hand(side), { space: 'world', by: 'palm', in: 9, out: 12 }).hand(o.start - 6, side, 'kait', 7).hand(o.start + 2, side, 'genggam', 6).hand(o.letGo - 0.5, side, 'buka', 5);
  h.pose(slack - 4, { hp: 10, bend: 2 }, 8, 'soft').pose(o.clear - 6, { hp: -14 }, 7, 'soft').pose(o.clear + 3, { hp: 4 }, 9, 'soft');
  note(h, o.start, 'angkat jerat', o.only ? 'satu tangan, lewat kepala' : 'dua tangan, lewat kepala');
  const knot = (t: number) => at(t).ring(a);
  const off = (t: number) => {
    const weight = smoothstep(o.start, o.start + 5, t);
    if (!weight) return null;
    const now = at(t), loose = smoothstep(o.letGo, o.letGo + 5, t), rope = o.rope(t), away = now.out.clone().lerp(rope.away, Math.max(loose, 0.25)).normalize();
    if (!loose) return { weight, knot: now.ring(a), ring: now.ring, away };
    // Kosong: lingkarannya terkulai dari simpulnya, bergoyang di ujung talinya.
    const k = (t - o.letGo) / 24, down = (o.drape?.(t).clone() ?? new Vector3(0, -1, 0)).lerp(rope.away.clone().negate(), 0.35 + 0.4 * Math.exp(-k * 1.4)).normalize(), side = new Vector3(Math.cos(k * 2.1), 0, Math.sin(k * 2.1)); side.addScaledVector(down, -side.dot(down)).normalize();
    const ring = (w: number) => { const f = w - a, free = rope.p.clone().addScaledVector(down, 0.235 * s * (1 - Math.cos(f)) * (1 + 0.05 * Math.sin(k * 9))).addScaledVector(side, 0.17 * s * Math.sin(f)); return loose < 1 ? now.ring(w).lerp(free, loose) : free; };
    return { weight, knot: loose < 1 ? now.ring(a).lerp(rope.p, loose) : rope.p.clone(), ring, away: loose < 1 ? away : rope.away };
  };
  return { off, knot, hand };
}

export interface SawOpts {
  /** Titik di tali yang dipotong dan arah talinya ke atas, ruang set. */
  at: Vector3; along: Vector3;
  /** Kapan saja ia menggergaji: [dari, sampai]. Di luar itu pisaunya diam menempel. */
  strokes: Array<[number, number]>;
  /** Pisaunya mulai menempel, dan kedua tangannya lepas. */
  from: number; to: number;
  /** Seberapa dalam matanya sudah masuk, 0..1. */
  deep: (t: number) => number;
}
/**
 * Memotong tali yang tegang: tangan kiri menggenggam talinya di atas potongan, tangan kanan menggergaji dengan pisau yang mata bilahnya
 * menjauh dari badannya. Kembaliannya letak pisaunya di dunia (`beltKnife`), dari saat menempel sampai dilepas.
 */
export function sawRope(h: Human, o: SawOpts, world: (p: Vector3) => Vector3) {
  const a = o.along.clone().normalize(), blade = new Vector3(1, 0, 0).addScaledVector(a, -a.x).normalize(), edge = new Vector3().crossVectors(blade, a).normalize(), q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(edge.clone().negate(), blade), edge.clone().negate(), blade));
  /** Jarak gergajinya: maju mundur, mulai dan berhenti pelan. */
  const push = (t: number) => { for (const [u, w] of o.strokes) if (t >= u && t <= w) { const k = smoothstep(u, u + 5, t) * (1 - smoothstep(w - 4, w, t)); return k * Math.sin((t - u) * 0.62) * 0.034; } return 0; };
  const knife = (t: number) => o.at.clone().addScaledVector(blade, -0.112 + push(t)).addScaledVector(edge, -0.024 + 0.027 * o.deep(t));
  h.pin('L', o.from - 4, o.to, (t) => o.at.clone().addScaledVector(a, 0.17 + 0.002 * Math.sin(t * 0.9)), { in: 12, out: 5, along: () => a.clone() }).hand(o.from - 6, 'L', 'genggam', 9);
  h.pin('R', o.from, o.to, knife, { in: 13, out: 8, along: () => blade.clone(), tool: true }).hand(o.from - 2, 'R', 'genggam', 6);
  h.pose(o.from - 6, { bend: 13, lean: 3 }, 16, 'soft').pose(o.to + 2, { bend: 0, lean: 0 }, 14, 'soft');
  for (const [u, w] of o.strokes) h.layer('twist', u, w, (t) => 3.4 * Math.sin(t * 0.62), { in: 5, out: 4 });
  note(h, o.from, 'memotong tali', `${o.strokes.length} kali menggergaji`);
  return { place: (t: number): Place => ({ p: world(knife(t)), q, s: h.home.scale }), push };
}
/** Pisau di kepalan kanan yang tidak sedang memotong: bilahnya keluar di sisi jempol, matanya ke depan. */
export const inFist = (h: Human, t: number): Place => { const g = h.held('R', t); return { p: g.p, q: g.q.multiply(FIST), s: h.home.scale }; };
const FIST = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(0, -1, 0), new Vector3(0, 0, -1), new Vector3(1, 0, 0)));
