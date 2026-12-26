/**
 * Tali yang terikat ke orang: ikatan pergelangan di balik punggung yang bisa dilonggarkan, tali gantungan dengan jerat di leher,
 * dan benda kecil yang dikalungkan. Semuanya mengikuti badan yang bergerak dan boleh digeser maju mundur.
 */
import * as T from 'three';
import { nooseKnot, RopeMesh, wrap } from '../../assets/rope';
import { Channel } from '../../sim/acting/curve';
import { Dangle } from '../../sim/acting/dangle';
import type { Human, V3 } from '../../sim/acting/human';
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

export interface BondOpts extends Span { r?: number; color?: number; turns?: number }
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
  constructor(stage: AnyStage, readonly h: Human, private o: BondOpts) {
    const hold = { by: 'wrist' as const, space: 'world' as const, in: 0, out: 0 };
    h.pin('R', o.from, o.to, (t) => h.part('pelvis', t, this.wrist(1, t)), hold).pin('L', o.from, o.to, (t) => h.part('pelvis', t, this.wrist(0, t)), hold);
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
    const { h } = this, s = h.home.scale, a = axes(h, t), R = h.part('Rwrist', t), L = h.part('Lwrist', t), mid = R.clone().lerp(L, 0.5), loose = clamp(this.loose.at(t), 0, 1.2), slip = clamp(this.slip.at(t), 0, 1.1), strain = this.strain.at(t);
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
    out.push(bow, hold, end);
    return out;
  }
}

/* ───────── Tali gantungan ───────── */

export interface HangOpts extends Span {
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
    const low = (t: number) => h.part('chest', t, [dir[0] * 0.152, 0.03, dir[2] * 0.138]), high = (t: number) => h.part('chest', t, [dir[0] * 0.262, 0.03 + tall * 0.9, dir[2] * 0.262]);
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
        for (let i = 0; i <= N; i++) {
          const w = a + Math.PI + 0.1 + ((Math.PI * 2 - 0.2) * i) / N, sx = -Math.sin(w), sz = Math.cos(w), front = Math.max(0, sz), tight = 1 - 0.05 * tug;
          loop.push(h.part('chest', t, [sx * 0.142 * tight, 0.026 - 0.05 * front ** 1.5 * (1 - 0.5 * tug) + 0.01 * tug, sz * (0.124 + 0.018 * front) * tight]));
        }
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

/** Benda kecil bertali di dada: botol, liontin, medali. Berayun sendiri mengikuti gerak badannya, tidak pernah masuk ke dada. */
export class Pendant {
  readonly swing: Dangle;
  private grabs: Array<{ from: number; to: number; side: 'L' | 'R'; off: V3; ease: number; by: Human }> = [];
  constructor(stage: AnyStage, readonly h: Human, make: () => T.Object3D, o: Span & { length?: number; weight?: number; gap?: number; cord?: number }) {
    const long = o.length ?? 0.17, gap = o.gap ?? 0.03;
    let at = NaN, body = axes(h, o.from + 0.5);
    const frame = (t: number) => { if (at !== t) { body = axes(h, t); at = t; } return body; };
    this.swing = new Dangle(stage.show, {
      from: (t) => h.part('chest', t, [0, -0.012, 0.142]), length: long * h.home.scale, nodes: 5, weight: 7, wind: 0.6, windDir: [1, 0, 0.2], drag: 0.045, seed: 8,
      keepOut: (p, t) => {
        const f = frame(t), s = h.home.scale, l = p.clone().sub(f.pelvis).applyQuaternion(f.q.clone().invert()).multiplyScalar(1 / s), wide = 0.146 + gap, deep = 0.118 + gap, k = Math.hypot(l.x / wide, l.z / deep);
        if (k >= 1 || k < 1e-4 || l.y < -0.1 || l.y > 0.42) return;
        l.z = Math.sqrt(Math.max(0, 1 - (l.x / wide) ** 2)) * deep * (l.z < 0 ? -1 : 1);
        p.copy(l.multiplyScalar(s).applyQuaternion(f.q).add(f.pelvis));
      },
    });
    stage.add((set) => {
      const thing = make(), cords = [0, 1].map(() => new RopeMesh({ r: 0.0026, length: 0.45, color: o.cord ?? 0x6b4a2e, lay: 5, ink: 0.0011 })), face = v(0, 0, 1);
      set.add(thing, ...cords.map((c) => c.group));
      return (t) => {
        const on = t >= o.from && t < o.to;
        thing.visible = cords[0].group.visible = cords[1].group.visible = on;
        if (!on) return;
        const { p, q } = this.swing.end(t), turn = h.facing('chest', t);
        const up = v(0, 1, 0).applyQuaternion(q), g = this.grabs.find((k) => t >= k.from && t < k.to);
        if (g) {
          // Digenggam: tidak berayun lagi, tegak di balik telapaknya.
          const w = Math.min(1, (t - g.from) / g.ease, (g.to - t) / g.ease), k = w * w * (3 - 2 * w), high = v(0, 1, 0).applyQuaternion(turn);
          p.lerp(g.by.part(g.side, t).add(v(...g.off).multiplyScalar(h.home.scale).applyQuaternion(turn)), k); up.lerp(high, k).normalize();
        }
        const front = face.clone().applyQuaternion(turn), side = v(0, 0, 0).crossVectors(up, front).normalize(), z = v(0, 0, 0).crossVectors(side, up);
        thing.position.copy(p); thing.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side, up, z)); thing.scale.setScalar(h.home.scale);
        cords.forEach((c, i) => { const sd = i ? -1 : 1, top = h.part('chest', t, [sd * 0.118, 0.035, 0.01]), rim = h.part('chest', t, [sd * 0.082, 0.004, 0.118]), end = p.clone().addScaledVector(side, sd * 0.009); c.shape([top, rim, rim.clone().lerp(end, 0.5).addScaledVector(front, 0.004), end]); });
      };
    });
  }
  /**
   * Digenggam tangan `side` dari `from` sampai `to`: bendanya ikut telapak itu dan berhenti berayun. `off` = puncaknya dari tengah
   * telapak, di ruang badan. `by` = orang lain yang memegangnya. Letak tangannya ditulis seperti biasa dengan `pin`.
   */
  grab(from: number, to: number, side: 'L' | 'R', o: { off?: V3; ease?: number; by?: Human } = {}) { this.grabs.push({ from, to, side, off: o.off ?? [0, 0.05, -0.03], ease: o.ease ?? 6, by: o.by ?? this.h }); return this; }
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
