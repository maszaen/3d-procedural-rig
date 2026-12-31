/**
 * Tali yang terikat ke orang: ikatan pergelangan di balik punggung yang bisa dilonggarkan, tali gantungan dengan jerat di leher,
 * dan benda kecil yang dikalungkan. Semuanya mengikuti badan yang bergerak dan boleh digeser maju mundur.
 */
import * as T from 'three';
import { toon } from '../../assets/toy';
import { nooseKnot, RopeMesh, wrap } from '../../assets/rope';
import { Channel } from '../../sim/acting/curve';
import { Dangle, type Hook } from '../../sim/acting/dangle';
import type { Human, V3 } from '../../sim/acting/human';
import { note } from '../../sim/acting/moveList';
import { before } from '../../sim/acting/moves';
import { DIM } from '../../sim/dims';
import { shapeHead } from '../../sim/headShape';
import { clamp, lerp, smoothstep } from '../../sim/mathx';
import { smoothNoise } from '../../sim/mathx';
import type { AnyStage } from './stage';

const v = (...a: V3) => new T.Vector3(...a);
/** Sumbu badan atas tokoh ini di dunia: ke kiri, ke atas, ke belakang. */
function axes(h: Human, t: number) {
  const pelvis = h.part('pelvis', t), q = h.facing('chest', t);
  return { pelvis, q, left: v(1, 0, 0).applyQuaternion(q), up: v(0, 1, 0).applyQuaternion(q), back: v(0, 0, -1).applyQuaternion(q) };
}
/** Di mana benda ini boleh terlihat. */
export interface Span { from: number; to: number }

/* ───────── Ikatan tangan ───────── */

export interface BondOpts extends Span {
  /** Frame ketika tiap tangan mulai menyelinap keluar. Lilitan tersisa di kiri. */
  free?: { right: number; left: number; ease: number };
  r?: number; color?: number; turns?: number }
/** Kedua pergelangan diikat bersilang di balik punggung. Semua kanalnya 0..1. */
export class WristBonds {
  /** Lilitannya longgar. */
  readonly loose = new Channel(0);
  /** Lilitan terluar terlepas dan menggantung. */
  readonly slip = new Channel(0);
  /** Kedua pergelangan ditarik saling menjauh melawan talinya. */
  readonly strain = new Channel(0);
  /** Ujung talinya dicubit jari tangan kanan. */
  readonly grab = new Channel(0);
  /** Panjang ujung tali yang sudah keluar dari simpulnya, meter. */
  readonly tail = new Channel(0.085);
  /** Ujung talinya dipegang orang lain, misalnya yang sedang mengencangkannya: letak tangannya di dunia. */
  pulled?: Span & { by: Hook };
  private ties: Record<'left' | 'right', { t1: number; out: number }>;
  /** Tangan `side` tercabut dari lilitannya mulai frame `t`, selama `ease` frame. Lilitannya tertinggal di pergelangan yang satunya. */
  slipOut(side: 'left' | 'right', t: number, ease = 5) { this.o.free = { right: 1e7, left: 1e7, ease, ...this.o.free, [side]: t }; this.o.free.ease = ease; this.ties[side].t1 = t + ease; this.ties[side].out = ease; return this; }
  constructor(stage: AnyStage, readonly h: Human, private o: BondOpts) {
    const hold = { by: 'wrist' as const, space: 'world' as const, in: 0, out: 0 };
    const free = o.free;
    const end = (side: 'left' | 'right') => free ? free[side] + free.ease : o.to;
    if (free) hold.out = free.ease;
    this.ties = { right: h.pin('R', o.from, end('right'), (t) => h.part('pelvis', t, this.wrist(1, t)), hold).newest, left: h.pin('L', o.from, end('left'), (t) => h.part('pelvis', t, this.wrist(0, t)), hold).newest };
    stage.add((set) => {
      const r = o.r ?? 0.0062, rope = new RopeMesh({ r, length: 1.9, color: o.color ?? 0xe6d9b4, lay: 3.8, ink: 0.0016 });
      set.add(rope.group);
      return (t) => { if ((rope.group.visible = t >= o.from && t < o.to)) rope.shape(this.points(t)); };
    });
  }
  /** Letak pergelangan (0 kiri, 1 kanan) dari pinggul, di ruang badan. */
  private wrist(i: 0 | 1, t: number): V3 {
    const s = this.strain.at(t), l = this.loose.at(t), away = 0.02 * s + 0.016 * l * (0.4 + 0.6 * s);
    return i ? [0.013 - away, 0.026 + 0.008 * s, -0.196 - 0.006 * l] : [-0.013 + away, 0.012 - 0.004 * s, -0.149 + 0.002 * l];
  }
  points(t: number) {
    const { h } = this, s = h.home.scale, a = axes(h, t), R = h.part('Rwrist', t), L = h.part('Lwrist', t);
    const releasing = this.o.free;
    if (releasing) R.lerp(L, smoothstep(releasing.right, releasing.right + releasing.ease, t));
    const mid = R.clone().lerp(L, 0.5), loose = clamp(this.loose.at(t), 0, 1.2), slip = clamp(this.slip.at(t), 0, 1.1), strain = this.strain.at(t);
    const n = this.o.turns ?? 4, r = this.o.r ?? 0.0062, gap = Math.abs(R.clone().sub(L).dot(a.back)), half = gap / 2 + (0.0268 + r) * s, tall = (0.0275 + r) * s, pitch = r * 2.12 * (1 + 0.35 * loose), out: T.Vector3[] = [], STEP = 12;
    for (let i = 0; i <= n * STEP; i++) {
      const u = i / STEP, k = Math.min(n - 1, Math.floor(u)), w = u * Math.PI * 2 + 2.2, big = 1 + loose * (0.1 + 0.09 * ((k * 7) % 3)) - 0.035 * strain, last = k === n - 1 ? slip * smoothstep(0, 0.5, u - k) : 0, wide = big + last * 0.55, drop = -(big - 1) * tall * 0.8 - last * tall * 1.35;
      out.push(mid.clone().addScaledVector(a.left, (u - n / 2) * pitch + 0.004 * loose * Math.sin(u * 5) + last * 0.012).addScaledVector(a.back, Math.cos(w) * half * wide).addScaledVector(a.up, Math.sin(w) * tall * wide + drop));
    }
    // Simpul di sisi luar, lalu ujungnya: dicubit jari, atau menjuntai.
    const knot = mid.clone().addScaledVector(a.back, half * (1 + 0.1 * loose) + r * 1.6).addScaledVector(a.left, 0.004).addScaledVector(a.up, -0.006 - 0.012 * slip), kr = r * (1.9 + 0.9 * loose);
    for (let i = 0; i <= 14; i++) { const w = (i / 14) * Math.PI * 4 * 0.86 + 0.4, q = 2 + Math.cos(1.5 * w); out.push(knot.clone().addScaledVector(a.left, (Math.cos(w) * q * kr) / 2.4).addScaledVector(a.up, (Math.sin(w) * q * kr) / 2.4).addScaledVector(a.back, Math.sin(1.5 * w) * kr * 0.5)); }
    const grab = clamp(this.grab.at(t), 0, 1), long = this.tail.at(t), free = knot.clone().addScaledVector(a.left, 0.012 + 0.012 * smoothNoise(t / 18, 4)).addScaledVector(a.back, 0.016 + 0.006 * smoothNoise(t / 14, 9)).addScaledVector(v(0, -1, 0), long * 0.8), tip = h.part('Rtip', t), hold = free.lerp(tip, grab), end = hold.clone().addScaledVector(v(0, -1, 0), lerp(0.018, 0.034, grab)).addScaledVector(a.left, 0.008 + 0.008 * grab);
    const bow = knot.clone().lerp(hold, 0.5).addScaledVector(v(0, -1, 0), 0.012 * (1 - grab) + 0.006 * loose).addScaledVector(a.back, 0.008);
    if (this.pulled && t >= this.pulled.from && t < this.pulled.to) { const p = this.pulled.by(t); out.push(knot.clone().lerp(p, 0.35).add(v(0, -0.012 * (1 - strain), 0)), knot.clone().lerp(p, 0.75), p, p.clone().add(v(0, -0.05, 0))); return out; }
    out.push(bow, hold, end);
    return out;
  }
}

/* ───────── Tali gantungan ───────── */

export interface HangOpts extends Span {
  /** Lintasan pelepasan. Semua titik dalam ruang dunia. */
  lift?: (t: number) => { knot: T.Vector3; ring: (angle: number) => T.Vector3; weight: number };
  /** Titik ikatannya di atas, ruang set. */
  beam: V3;
  /** Kendurnya, meter. */
  slack?: number;
  /** Letak simpul mengelilingi leher, derajat dari belakang ke kiri tokoh. */
  side?: number;
  r?: number; color?: number; wind?: number;
  /** Mulai frame ini orangnya sudah di tempatnya dan panjang talinya tetap. Sebelumnya talinya diulur mengikuti letaknya, tetap nyaris lurus. */
  set?: () => number;
}
export class HangRope {
  readonly line: Dangle;
  constructor(stage: AnyStage, readonly h: Human, o: HangOpts) {
    const r = o.r ?? 0.0155, a = ((o.side ?? 34) * Math.PI) / 180, dir: V3 = [Math.sin(a), 0, -Math.cos(a)], tall = 6 * r * 2.05, beam = stage.world(v(...o.beam)), color = o.color;
    // Pangkal simpul menempel di jeratnya, puncaknya condong keluar supaya lewat di luar kepala.
    const collar = (t: number) => h.part('chest', t, [dir[0] * 0.152, 0.03, dir[2] * 0.138]), top = (t: number) => h.part('chest', t, [dir[0] * 0.262, 0.03 + tall * 0.9, dir[2] * 0.262]);
    const low = (t: number) => {
      const lift = o.lift?.(t);
      return lift?.weight ? collar(t).lerp(lift.knot, lift.weight) : collar(t);
    };
    const high = (t: number) => {
      const lift = o.lift?.(t);
      if (!lift?.weight) return top(t);
      const end = lift.knot.clone().addScaledVector(beam.clone().sub(lift.knot).normalize(), tall * h.home.scale);
      return top(t).lerp(end, lift.weight);
    };
    let need = 0;
    const far = () => (need ||= beam.distanceTo(high(o.set?.() ?? o.from + 0.5)) + (o.slack ?? 0.12));
    this.line = new Dangle(stage.show, { from: () => beam, to: high, length: (t) => (o.set && t < o.set() ? Math.max(far(), beam.distanceTo(high(t)) + 0.05) : far()), nodes: 22, wind: o.wind ?? 0.5, windDir: [1, 0, 0.4], drag: 0.05, seed: 5 });
    stage.add((set) => {
      const knot = nooseKnot(r, 6, color), rope = new RopeMesh({ r, length: 6, color }), ring = new RopeMesh({ r, length: 1.15, color }), up = v(0, 1, 0);
      set.add(knot.group, rope.group, ring.group);
      return (t) => {
        const on = t >= o.from && t < o.to;
        knot.group.visible = rope.group.visible = ring.group.visible = on;
        if (!on) return;
        const p0 = low(t), p1 = high(t), axis = p1.clone().sub(p0).normalize(), s = h.home.scale;
        knot.group.position.copy(p0); knot.group.quaternion.setFromUnitVectors(up, axis); knot.group.scale.setScalar(s);
        // Jerat di leher: duduk di kerah, turun sedikit di dada, dan kedua ujungnya masuk ke simpul.
        const loop: T.Vector3[] = [], N = 26, tug = clamp((beam.distanceTo(p1) - far() + 0.05) / 0.05, 0, 1);
        const lift = o.lift?.(t);
        for (let i = 0; i <= N; i++) {
          const w = a + Math.PI + 0.1 + ((Math.PI * 2 - 0.2) * i) / N, sx = -Math.sin(w), sz = Math.cos(w), front = Math.max(0, sz), tight = 1 - 0.05 * tug;
          loop.push(h.part('chest', t, [sx * 0.142 * tight, 0.026 - 0.05 * front ** 1.5 * (1 - 0.5 * tug) + 0.01 * tug, sz * (0.124 + 0.018 * front) * tight]));
        }
        if (lift?.weight) loop.forEach((p, i) => p.lerp(lift.ring(a + Math.PI + 0.1 + (Math.PI * 2 - 0.2) * i / N), lift.weight));
        loop.unshift(p0.clone().addScaledVector(axis, 0.03)); loop.push(p0.clone().addScaledVector(axis, 0.03));
        ring.shape(loop);
        const line = this.line.at(t);
        line.push(p0.clone().addScaledVector(axis, tall * 0.55 * s));
        rope.shape(line);
      };
    });
  }
  /** Seberapa kencang talinya pada frame `t`: 0 kendur, 1 tegang lurus. */
  taut(t: number) { const p = this.line.at(t), a = p[0], b = p[p.length - 1]; let len = 0; for (let i = 1; i < p.length; i++) len += p[i].distanceTo(p[i - 1]); return clamp(1 - (len - a.distanceTo(b)) / 0.06, 0, 1); }
}

/* ───────── Dikalungkan ───────── */

/** Tali kalungnya selagi belum di leher: tergantung di paku, dicubit jari, atau lingkarannya dibentangkan dua tangan. Semua titiknya di dunia. */
export interface CordHold extends Span {
  /** Tempat talinya dipegang. `b` = pegangan keduanya. */
  a: Hook; b?: Hook;
  /** Panjang satu sisi talinya dari pegangannya ke bendanya, meter. */
  reach: number | ((t: number) => number);
  /** Hadap bendanya, derajat di ruang set. Selagi lingkarannya turun ke leher, hadapnya menyusul dada pemakainya. */
  face?: number;
  /** Sejauh mana lingkarannya sudah lewat kepala: 0 masih di depan muka, 1 di leher. */
  over?: (t: number) => number;
}
export interface PendantOpts extends Span { length?: number; weight?: number; gap?: number; cord?: number; /** di dalam air: tarikan, hambatan, dan arusnya, lihat `Dangle` */ gravity?: (t: number) => number; drag?: (t: number) => number; pull?: (t: number) => readonly [number, number, number]; /** tinggi lantai di titik itu, dunia: orang yang tergeletak, bendanya ikut tergeletak di lantai */ floor?: (x: number, z: number) => number; /** sebelum di leher, berurutan. Sesudah yang terakhir ia terkalung. */ holds?: CordHold[] }
/** Letak tenang bendanya, titik ayunnya, dan kedua pegangan talinya. */
interface Rest { a: T.Vector3; b: T.Vector3; end: T.Vector3; drop: number; over: number; hold?: CordHold }
const NECK: V3 = [0.118, 0.035, 0.01], RIM: V3 = [0.082, 0.004, 0.118], NAPE: V3 = [0, 0.05, -0.112];
/** Benda kecil bertali di dada: botol, liontin, medali. Satu benda dan satu tali dari paku sampai di leher, berayun sendiri mengikuti gerak badannya, tidak pernah masuk ke dada. */
export class Pendant {
  readonly swing: Dangle;
  private grabs: Array<{ from: number; to: number; side: 'L' | 'R'; off: V3; ease: number; by: Human }> = [];
  constructor(stage: AnyStage, readonly h: Human, make: () => T.Object3D, o: PendantOpts) {
    const long = (o.length ?? 0.17) * h.home.scale, gap = o.gap ?? 0.03, s = h.home.scale, holds = o.holds ?? [], R = (DIM.headR + 0.014) * s, side3 = (p: V3, sd: number): V3 => [p[0] * sd, p[1], p[2]];
    /** Di luar kepala: titik yang masuk digeser keluar mendatar. */
    const clearHead = (p: T.Vector3, head: T.Vector3) => { const d = p.clone().sub(head), flat = Math.hypot(d.x, d.z), room = R * R - d.y * d.y; if (room > 0 && flat < Math.sqrt(room)) { const k = Math.sqrt(room) / Math.max(1e-4, flat); p.x = head.x + d.x * k; p.z = head.z + d.z * k; } return p; };
    const place = (t: number): Rest => {
      const hold = holds.find((q) => t >= q.from && t < q.to), neck = (sd: number) => h.part('chest', t, side3(NECK, sd));
      if (!hold) return { a: neck(1), b: neck(-1), end: h.part('chest', t, [0, -0.012, 0.142]).add(v(0, -long, 0)), drop: long, over: 1 };
      const a = hold.a(t).clone(), b = hold.b ? hold.b(t).clone() : a.clone(), reach = typeof hold.reach === 'number' ? hold.reach : hold.reach(t), over = clamp(hold.over?.(t) ?? 0, 0, 1), mid = a.clone().lerp(b, 0.5);
      if (!over) { const x = a.distanceTo(b) / 2, drop = Math.sqrt(Math.max(0.0016, reach * reach - x * x)); return { a, b, end: mid.clone().add(v(0, -drop, 0)), drop, over, hold }; }
      // Kepalanya di antara kedua pegangan: bendanya menggantung di depan muka, lalu di depan dada.
      const { left, back } = axes(h, t), chest = h.part('chest', t), head = h.part('head', t), ahead = back.clone().negate().setY(0).normalize(), out = (p: T.Vector3) => p.clone().sub(chest).dot(ahead), end = mid.clone();
      let far = Math.max(out(mid), 0.15 * s), drop = 0;
      for (let i = 0; i < 4; i++) {
        const p = chest.clone().addScaledVector(ahead, far), wide = Math.hypot(a.distanceTo(b) / 2, p.clone().sub(mid).setY(0).length());
        drop = Math.sqrt(Math.max(0.0036, reach * reach - wide * wide)); end.set(p.x, mid.y - drop, p.z);
        const y = end.y + 0.03 - head.y, face = Math.abs(y) < R ? out(head) + Math.sqrt(R * R - y * y) + 0.02 : 0;
        far = Math.max(0.15 * s, face, out(mid) * (1 - over));
      }
      void left;
      const down = smoothstep(0.72, 1, over), rest = h.part('chest', t, [0, -0.012, 0.142]).add(v(0, -long, 0));
      return { a: a.lerp(neck(1), down), b: b.lerp(neck(-1), down), end: end.lerp(rest, down), drop: lerp(Math.max(0.12, drop), long, down), over, hold };
    };
    // Badan dan letak tenangnya dibaca sekali per frame akting, di antaranya diluruskan: ayunannya dihitung enam kali per frame.
    const known = new Map<number, { rest: Rest; body: ReturnType<typeof axes> }>();
    const whole = (n: number) => { let b = known.get(n); if (!b) { if (known.size > 400) known.clear(); known.set(n, (b = { rest: place(n + 1e-3), body: axes(h, n + 1e-3) })); } return b; };
    const frame = (t: number) => { const n = Math.floor(t + 1e-6), u = t - n, a = whole(n).body; if (u < 2e-3) return a; const b = whole(n + 1).body; return { pelvis: a.pelvis.clone().lerp(b.pelvis, u), q: a.q.clone().slerp(b.q, u) }; };
    const hang = (t: number) => { const n = Math.floor(t + 1e-6), u = t - n, a = whole(n).rest; return u < 2e-3 ? a.drop : lerp(a.drop, whole(n + 1).rest.drop, u); };
    this.swing = new Dangle(stage.show, {
      from: (t) => { const { rest } = whole(Math.floor(t + 1e-6)); return rest.end.clone().add(v(0, rest.drop, 0)); }, length: hang, nodes: 5, weight: 7, wind: 0.35, windDir: [1, 0, 0.2], drag: o.drag ?? 0.06, gravity: o.gravity, pull: o.pull, seed: 8,
      keepOut: (p, t) => {
        if (o.floor) p.y = Math.max(p.y, o.floor(p.x, p.z) + 0.03);
        const f = frame(t), l = p.clone().sub(f.pelvis).applyQuaternion(f.q.clone().invert()).multiplyScalar(1 / s), wide = 0.146 + gap, deep = 0.118 + gap, k = Math.hypot(l.x / wide, l.z / deep);
        if (k >= 1 || k < 1e-4 || l.y < -0.1 || l.y > 0.42) return;
        l.z = Math.sqrt(Math.max(0, 1 - (l.x / wide) ** 2)) * deep * (l.z < 0 ? -1 : 1);
        p.copy(l.multiplyScalar(s).applyQuaternion(f.q).add(f.pelvis));
      },
    });
    stage.add((set) => {
      const thing = make(), look = { r: 0.0026, color: o.cord ?? 0x86643c, lay: 5, ink: 0.0011 }, cords = [0, 1].map(() => new RopeMesh({ ...look, length: 0.45 })), nape = new RopeMesh({ ...look, length: 0.5 }), ropes = [...cords, nape].map((c) => c.group);
      set.add(thing, ...ropes);
      return (t) => {
        const on = t >= o.from && t < o.to;
        thing.visible = on;
        for (const c of ropes) c.visible = on;
        if (!on) return;
        const { p, q } = this.swing.end(t), at = place(t), turn = h.facing('chest', t), chestFront = v(0, 0, 1).applyQuaternion(turn);
        const up = v(0, 1, 0).applyQuaternion(q), g = this.grabs.find((k) => t >= k.from && t < k.to);
        if (g) {
          // Digenggam: tidak berayun lagi, tegak di balik telapaknya.
          const w = Math.min(1, (t - g.from) / g.ease, (g.to - t) / g.ease), k = w * w * (3 - 2 * w), high = v(0, 1, 0).applyQuaternion(turn);
          p.lerp(g.by.part(g.side, t).add(v(...g.off).multiplyScalar(s).applyQuaternion(turn)), k); up.lerp(high, k).normalize();
        }
        const front = chestFront.clone();
        if (at.hold?.face !== undefined) { const a = (at.hold.face * Math.PI) / 180, b = Math.atan2(chestFront.x, chestFront.z), d = ((b - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI, y = a + d * smoothstep(0, 0.8, at.over); front.set(Math.sin(y), 0, Math.cos(y)); }
        const side = v(0, 0, 0).crossVectors(up, front).normalize(), z = v(0, 0, 0).crossVectors(side, up);
        thing.position.copy(p); thing.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side, up, z)); thing.scale.setScalar(s);
        // Dua sisi talinya: lurus dari pegangannya, menekuk di pipi dan kerah, lalu ke leher botolnya.
        const worn = at.hold ? smoothstep(0.72, 1, at.over) : 1, head = at.over ? h.part('head', t) : null, apart = at.hold && !at.hold.b ? 0.005 : 0;
        cords.forEach((c, i) => {
          const sd = i ? -1 : 1, top = (i ? at.b : at.a).clone().addScaledVector(side, sd * apart), end = p.clone().addScaledVector(side, sd * 0.009), rim = h.part('chest', t, side3(RIM, sd)), bend = [0.3, 0.55, 0.8].map((u) => { const m = top.clone().lerp(end, u); return head ? clearHead(m, head) : m; });
          const neckway = [rim, rim.clone().lerp(end, 0.4), rim.clone().lerp(end, 0.75)];
          c.shape([top, ...bend.map((m, k) => m.lerp(neckway[k], worn)), end], true);
        });
        // Sisi belakangnya: di antara dua tangan, lewat ubun-ubun, turun ke tengkuk.
        nape.group.visible = !at.hold || !!at.hold.b;
        if (!nape.group.visible) return;
        const { back } = axes(h, t), mid = at.a.clone().lerp(at.b, 0.5), low = h.part('chest', t, NAPE), w = at.over, skull = head ?? h.part('head', t);
        const a = lerp(0.35, 1.32, smoothstep(0.08, 0.75, w)) * Math.PI, ring = skull.clone().addScaledVector(back, -Math.cos(a) * (R + 0.012)).add(v(0, Math.max(0, Math.sin(a)) * (R + 0.02) - 0.05 * smoothstep(0.55, 0.75, w), 0));
        ring.y = Math.max(ring.y, mid.y - 0.05);
        const open = mid.clone().add(v(0, -0.035 * Math.min(1, at.a.distanceTo(at.b) / 0.2), 0)).addScaledVector(back, 0.03), far = open.lerp(ring, smoothstep(0.02, 0.3, w)).lerp(low, worn), half = (q: T.Vector3) => { const m = q.clone().lerp(far, 0.5).addScaledVector(back, 0.02 * w); return w && w < 1 ? clearHead(m, skull) : m; };
        nape.shape([at.a, half(at.a), far, half(at.b), at.b], true);
      };
    });
  }
  /**
   * Digenggam tangan `side` dari `from` sampai `to`: bendanya ikut telapak itu dan berhenti berayun. `off` = puncaknya dari tengah
   * telapak, di ruang badan. `by` = orang lain yang memegangnya. Letak tangannya ditulis seperti biasa dengan `pin`.
   */
  grab(from: number, to: number, side: 'L' | 'R', o: { off?: V3; ease?: number; by?: Human } = {}) { this.grabs.push({ from, to, side, off: o.off ?? [0, 0.05, -0.03], ease: o.ease ?? 6, by: o.by ?? this.h }); return this; }
}

/**
 * Mengalungkan benda bertali. Tangan `hand` sudah memegang talinya di titik `from`. Tangan satunya ikut mencubit, lingkarannya dibuka,
 * kepalanya menunduk, talinya lewat ubun-ubun, turun ke leher, dan dilepas. Kembaliannya `hold` untuk `Pendant` dan frame-framenya.
 */
export function putOn(h: Human, t0: number, o: { from: Hook; hand?: 'L' | 'R'; slow?: number; /** panjang satu sisi talinya di awal, meter */ reach?: number; face?: number }) {
  const k = o.slow ?? 1, first = o.hand ?? 'L', T1 = t0 + 14 * k, T2 = t0 + 30 * k, T3 = t0 + 47 * k, T4 = t0 + 57 * k, T5 = t0 + 72 * k, start = o.from(t0).clone();
  /** Jalan tangan sisi `sd`: menyatu di depan dagu, membentang, naik ke atas dahi, lewat samping kepala, turun ke leher. */
  const way = (sd: number) => (t: number) => {
    const p0 = start.clone(), p1 = h.part('chest', t, [0.022 * sd, 0.03, 0.33]), p2 = h.part('chest', t, [0.165 * sd, 0.05, 0.33]), p3 = h.part('head', t, [0.225 * sd, 0.2, 0.09]), p4 = h.part('head', t, [0.24 * sd, 0.02, -0.03]), p5 = h.part('chest', t, [0.135 * sd, 0.03, 0.02]);
    const legs: Array<[number, T.Vector3]> = [[t0, p0], [T1, p1], [T2, p2], [T3, p3], [T4, p4], [T5, p5]];
    if (t <= t0) return p0;
    for (let i = 1; i < legs.length; i++) if (t < legs[i][0]) {
      const [a, A] = legs[i - 1], [b, B] = legs[i], u = (t - a) / (b - a), Z = legs[Math.max(0, i - 2)][1], C = legs[Math.min(legs.length - 1, i + 1)][1];
      // Berhenti sebentar di dua tempat pertama, sesudah itu satu gerakan yang tidak putus.
      const e = i <= 2 ? u * u * (3 - 2 * u) : i === 3 ? u * u * (2 - u) : i === 5 ? u * (1 + u - u * u) : u, m = (P: T.Vector3, Q: T.Vector3) => Q.clone().sub(P).multiplyScalar(0.5), mA = i <= 3 ? new T.Vector3() : m(Z, B), mB = i <= 2 || i === 5 ? new T.Vector3() : m(A, C), e2 = e * e, e3 = e2 * e;
      return A.clone().multiplyScalar(2 * e3 - 3 * e2 + 1).addScaledVector(mA, e3 - 2 * e2 + e).addScaledVector(B, -2 * e3 + 3 * e2).addScaledVector(mB, e3 - e2);
    }
    return legs[5][1];
  };
  const hands = { L: way(1), R: way(-1) }, other = first === 'L' ? 'R' : 'L', off = T5 + 1;
  h.pin(first, t0, off, hands[first], { space: 'world', in: 0, out: 14 * k, by: 'pinch' }).pin(other, t0 + 1, off, hands[other], { space: 'world', in: 12 * k, out: 14 * k, by: 'pinch' });
  h.hand(t0, 'A', 'cubit', 10 * k).hand(off + 1, 'A', 'santai', 10 * k);
  // Kepalanya menunduk masuk ke lingkarannya, lalu tegak lagi.
  h.pose(T2 - 2, { hp: -17, bend: 9 }, 14 * k, 'soft').pose(T4 - 2, { hp: 0, bend: 2 }, 16 * k, 'soft');
  h.gaze(t0 + 2, before(h, 0, -0.3, 0.4), 0.6, 9).gaze(T2, null, 0, 9);
  note(h, t0, 'mengalungkan', `tangan ${first === 'L' ? 'kiri' : 'kanan'} yang memegangnya dulu`);
  const tip = (side: 'L' | 'R'): Hook => (t) => h.part(`${side}tip`, t), from = o.reach ?? 0.2, spread = (t: number) => smoothstep(T1 - 2, T2, t);
  const hold: CordHold = { from: t0, to: T5, a: (t) => { const own = tip('L')(t); return first === 'L' ? own : tip('R')(t).lerp(own, smoothstep(T1 - 8, T1, t)); }, b: (t) => { const own = tip('R')(t); return first === 'R' ? own : tip('L')(t).lerp(own, smoothstep(T1 - 8, T1, t)); }, reach: (t) => lerp(lerp(from, 0.31, spread(t)), 0.3825, smoothstep(T2, T3, t)) - 0.1 * smoothstep(T4, T5, t), face: o.face, over: (t) => clamp((t - T2) / (T5 - T2), 0, 1) };
  return { from: t0, open: T2, over: T3, /** Talinya di leher, tangannya melepas. */ worn: T5, to: T5 + 14 * k, hold };
}
/**
 * Bekas tali di leher: garis lecet merah di kulit bawah rahangnya, tempat jeratnya tadi menekan (`Noose`), dengan guratan pilinan talinya.
 * Tidak penuh melingkar: di belakang hilang di bawah rambut. `level` = sejelas apa, 0..1.
 */
export function ropeBurn(stage: AnyStage, h: Human, o: Span & { level?: number | ((t: number) => number) }) {
  stage.add((set) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d')!, across = g.createLinearGradient(0, 0, 0, 64);
    for (const [u, tone] of [[0, 'rgba(150,84,66,0)'], [0.2, 'rgba(146,72,60,.34)'], [0.38, 'rgba(132,44,38,.72)'], [0.52, 'rgba(140,46,38,.82)'], [0.68, 'rgba(126,44,44,.6)'], [0.84, 'rgba(140,70,66,.28)'], [1, 'rgba(150,84,72,0)']] as const) across.addColorStop(u, tone);
    g.fillStyle = across; g.fillRect(0, 0, 512, 64); g.globalCompositeOperation = 'source-atop'; g.lineWidth = 4; g.strokeStyle = 'rgba(92,24,24,.42)'; for (let x = -64; x < 560; x += 15) { g.beginPath(); g.moveTo(x, 54); g.lineTo(x + 22, 10); g.stroke(); }
    g.globalCompositeOperation = 'destination-out'; const ends = g.createLinearGradient(0, 0, 512, 0); ends.addColorStop(0, 'rgba(0,0,0,1)'); ends.addColorStop(0.12, 'rgba(0,0,0,0)'); ends.addColorStop(0.88, 'rgba(0,0,0,0)'); ends.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = ends; g.fillRect(0, 0, 512, 64);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
    // Sejajar kulit kepalanya: lebih rendah di depan, naik ke bawah telinga.
    const n = 60, R = DIM.headR * 1.006, pos: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
    for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * 4.9, mid = -0.86 + 0.15 * (1 - Math.cos(a)) ** 1.1; for (const k of [0, 0.25, 0.5, 0.75, 1]) { const lat = mid + (k - 0.5) * 0.2, y = Math.sin(lat), r = Math.cos(lat); normal.push(Math.sin(a) * r, y, Math.cos(a) * r); pos.push(Math.sin(a) * r * R, y * R, Math.cos(a) * r * R); uv.push(i / n, k); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k, b = a + 5; index.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(index); shapeHead(geo);
    const skin = toon(0xffffff, { map, side: T.DoubleSide }), band = new T.Mesh(geo, skin); skin.transparent = true; skin.depthWrite = false; skin.polygonOffset = true; skin.polygonOffsetFactor = -1; skin.polygonOffsetUnits = -1; band.name = 'Rope burn'; band.renderOrder = 3; band.receiveShadow = true; set.add(band);
    return (t) => { const on = t >= o.from && t < o.to && !stage.parked(h, t); band.visible = on; if (!on) return; band.position.copy(h.part('head', t)); band.quaternion.copy(h.facing('head', t)); band.scale.setScalar(h.home.scale); skin.opacity = typeof o.level === 'function' ? o.level(t) : (o.level ?? 1); };
  });
}


/**
 * Menyentak benda dari kalungnya: genggamannya menutup di bendanya, lalu ditarik sekali sampai talinya putus di tengkuk. Kepala dan bahunya
 * ikut tertarik. Sejak frame `snap` bendanya milik tangan itu: habiskan `Pendant`-nya di situ dan tulis letaknya dengan `gripped`. Sisa talinya
 * menggantung dari kepalannya sampai `lost`.
 */
export function snapCord(stage: AnyStage, h: Human, side: 'L' | 'R', t0: number, o: { lost?: number; cord?: number; to?: V3; hold?: number } = {}) {
  const sd = side === 'L' ? 1 : -1, snap = t0 + 13, lost = o.lost ?? snap + 60, at = o.to ?? [0.05 * sd, -0.2, 0.36], up = () => v(0, 1, 0);
  const held: Hook = (t) => (t < snap ? h.part('chest', t, [0.012 * sd, -0.215, 0.2]) : h.part('chest', t, [at[0], at[1] - 0.05 * Math.exp(-(t - snap) / 4), at[2] + 0.05 * Math.exp(-(t - snap) / 4)]));
  h.pin(side, t0, snap, held, { space: 'world', in: 9, out: 2, by: 'palm', along: up, tool: true }).hand(t0, side, 'buka', 6).hand(t0 + 8, side, 'genggam', 4);
  h.pin(side, snap - 1, o.hold ?? lost, (t) => held(Math.max(t, snap)), { space: 'world', in: 3, out: 12, by: 'palm', along: up, tool: true });
  h.pose(snap - 5, { hp: -6 }, 5, 'soft').kick(snap - 1, 'hp', -15, 2.1, 6).kick(snap - 1, 'bend', 7, 1.7, 8).pose(snap + 4, { hp: -10 }, 10, 'soft');
  stage.add((set) => {
    const swing = new Dangle(stage.show, { from: (t) => h.part(side, t, [0, 0, 0]), length: 0.27, nodes: 7, weight: 1, drag: 0.2, seed: 5, moving: true }), rope = new RopeMesh({ r: 0.0026, color: o.cord ?? 0x86643c, lay: 5, ink: 0.0011, length: 0.27 }); set.add(rope.group);
    return (t) => { if ((rope.group.visible = t >= snap && t < lost)) rope.shape(swing.at(t)); };
  });
  note(h, t0, 'menyentak kalungnya', `tangan ${side === 'L' ? 'kiri' : 'kanan'}, talinya putus di tengkuk`);
  return { from: t0, snap, lost, /** letak telapak yang menggenggamnya, kepalannya tegak */ at: held };
}

/** Lilitan pengikat di silangan dua kayu, atau kayu dan tiang: dua arah bersilang. */
export function lashing(center: T.Vector3, along: T.Vector3, across: T.Vector3, a: number, b: number, r = 0.012, color?: number, turns = 4) {
  const g = new T.Group(), one = along.clone().normalize(), two = across.clone().normalize(), deep = v(0, 0, 0).crossVectors(one, two).normalize();
  for (const s of [-1, 1]) {
    const axis = one.clone().addScaledVector(two, s).normalize(), side = v(0, 0, 0).crossVectors(axis, deep).normalize(), pts = wrap(center, axis, side, a, b, turns, r * 2.05, s > 0 ? 0.4 : 2.1, 16);
    const m = new RopeMesh({ r, length: turns * Math.PI * (a + b) * 1.05, color });
    g.add(m.shape(pts).group);
  }
  return g;
}
