/**
 * Jerat di leher dengan satu tali panjang yang jalannya bebas: lurus ke balok, jatuh di belakang orangnya, mengambang di air, atau ditarik
 * orang lain. Simpulnya berputar mengelilingi leher ke arah tarikannya. Kepalan tangan boleh ada di antara tali dan leher, dan lingkarannya
 * bisa dibuka lewat kepala (`liftOff` di src/sim/acting/escape.ts).
 */
import * as T from 'three';
import { nooseKnot, RopeMesh } from '../../assets/rope';
import type { Human, V3 } from '../../sim/acting/human';
import { tugged } from '../../sim/acting/escape';
import { smoothstep } from '../../sim/mathx';
import type { Span } from './ropes';
import type { AnyStage } from './stage';

/** Lingkaran jerat yang sudah tidak di leher: `weight` 0 = masih di leher, 1 = sepenuhnya di tangan. */
export interface LoopOff { weight: number; knot: T.Vector3; ring: (angle: number) => T.Vector3; /** arah talinya dari simpul */ away: T.Vector3 }
export interface NooseOpts extends Span {
  /** Talinya, dunia: dari ujung jauhnya sampai dekat simpul. */
  line: (t: number) => T.Vector3[];
  /** Panjang talinya yang terpanjang, meter. */
  long: number;
  /** Letak simpul waktu talinya tegak lurus ke atas, derajat dari belakang ke kiri tokoh. */
  side?: number;
  r?: number; color?: number;
  /** Kepalan di dalam jerat: sudutnya mengelilingi leher (0 = belakang, 180 = depan, ke kiri tokoh +), dan setebal apa. */
  fist?: { at: number; out: number; /** seberapa kepalannya di dalam, 0..1 */ on?: (t: number) => number };
  /** Tangan yang memegang lingkarannya dan menahannya dari leher: letaknya di ruang dada, dan seberapa dipegang (kiri, kanan) di frame itu. */
  held?: { L: V3; R: V3; on: (t: number) => readonly [number, number] };
  /** Simpulnya rebah ke arah tarikan talinya, tidak berdiri di depan muka: 0..1. Untuk leher yang terendam dan tali yang mengapung di depannya. */
  flat?: (t: number) => number;
  /** Lingkarannya sedang dilepas. */
  off?: (t: number) => LoopOff | null;
}
export class Noose {
  constructor(stage: AnyStage, readonly h: Human, readonly o: NooseOpts) {
    const r = o.r ?? 0.0155, color = o.color, tall = 6 * r * 2.05;
    stage.add((set) => {
      const knot = nooseKnot(r, 6, color), rope = new RopeMesh({ r, length: o.long, color }), ring = new RopeMesh({ r, length: 1.3, color });
      set.add(knot.group, rope.group, ring.group);
      return (t) => {
        const on = t >= o.from && t < o.to;
        knot.group.visible = rope.group.visible = ring.group.visible = on;
        if (!on) return;
        const s = h.home.scale, line = this.near(t, o.line(t)), { p0, p1, a, ease } = this.seat(t, line[line.length - 1]), axis = p1.clone().sub(p0).normalize(), off = o.off?.(t), w = off?.weight ?? 0;
        if (w) { p0.lerp(off!.knot, w); axis.lerp(off!.away, w).normalize(); }
        knot.group.position.copy(p0); knot.group.quaternion.setFromUnitVectors(UP, axis); knot.group.scale.setScalar(s);
        const N = 30, loop: T.Vector3[] = [], grip = o.held?.on(t), tight = grip && grip[0] + grip[1] > 0;
        /** Lingkarannya di leher, ruang dada. */
        const bare = (q: number) => {
          const sx = -Math.sin(q), sz = Math.cos(q), front = Math.max(0, sz);
          // Jarak sudut dari simpulnya: sisi yang jauh ditarik masuk ke leher, sisi simpul terangkat.
          let out = 1 - 0.05 * ease;
          if (o.fist) { const f = (o.fist.at * Math.PI) / 180, d = Math.atan2(Math.sin(q - f), Math.cos(q - f)); out += (((o.fist.on?.(t) ?? 1) * o.fist.out) / 0.14) * Math.exp(-((d / 0.62) ** 2)); }
          const near = 0.5 + 0.5 * Math.cos(q - a);
          return new T.Vector3(sx * 0.142 * out, 0.026 - 0.05 * front ** 1.5 * (1 - 0.5 * ease) + 0.028 * ease * near, sz * (0.124 + 0.018 * front) * out);
        };
        const L = o.held && new T.Vector3(...o.held.L), R = o.held && new T.Vector3(...o.held.R);
        for (let i = 0; i <= N; i++) {
          const q = a + Math.PI + 0.1 + ((Math.PI * 2 - 0.2) * i) / N, local = bare(q);
          if (tight) local.add(tugged(q, bare, L!, R!, grip));
          const p = h.part('chest', t, local.toArray() as V3);
          loop.push(w ? p.lerp(off!.ring(q), w) : p);
        }
        const root = p0.clone().addScaledVector(axis, 0.03 * s);
        loop.unshift(root.clone()); loop.push(root);
        ring.shape(loop);
        line.push(p0.clone().addScaledVector(axis, tall * 0.55 * s));
        rope.shape(line);
      };
    });
  }
  /**
   * Setengah meter terakhir sebelum lehernya talinya lurus ke simpul. Tali yang dihitung sendiri terikat di tengkuk, jadi kalau tarikannya
   * dari depan, bagian terdekatnya lewat di dalam leher: dari luar lingkaran itulah arah tarikannya dibaca.
   */
  private near(t: number, line: T.Vector3[]) {
    const neck = this.h.part('chest', t, [0, 0.03, 0]), far = line.map((q) => q.distanceTo(neck)), R = 0.5; let i = line.length - 1;
    while (i >= 0 && far[i] < R) i--;
    if (i < 0 || i === line.length - 1) return line;
    return [...line.slice(0, i + 1), line[i].clone().lerp(line[i + 1], (far[i] - R) / Math.max(1e-6, far[i] - far[i + 1]))];
  }
  /** Pangkal dan puncak simpulnya di leher, menurut arah datangnya tali. */
  private seat(t: number, from: T.Vector3) {
    const { h, o } = this, r = o.r ?? 0.0155, tall = 6 * r * 2.05, q = h.facing('chest', t), neck = h.part('chest', t, [0, 0.03, 0]), pull = from.clone().sub(neck).applyQuaternion(q.clone().invert()), flat = Math.hypot(pull.x, pull.z), steep = flat / (pull.length() || 1);
    const rest = ((o.side ?? 34) * Math.PI) / 180, want = Math.atan2(pull.x, -pull.z), turn = Math.atan2(Math.sin(want - rest), Math.cos(want - rest)) * smoothstep(0.3, 0.85, steep), a = rest + turn, dir: V3 = [Math.sin(a), 0, -Math.cos(a)];
    // Tarikan ke bawah: simpulnya terkulai di dada atau punggung, bukan berdiri.
    const up = pull.y / (pull.length() || 1), low = o.flat?.(t) ?? 0, out = T.MathUtils.lerp(0.262 + 0.05 * steep, 0.31, low), rise = T.MathUtils.lerp(0.03 + tall * Math.max(-0.75, Math.min(0.9, 0.9 * (up + 0.35))), -0.07, low);
    return { p0: h.part('chest', t, [dir[0] * 0.152, 0.03, dir[2] * 0.138]), p1: h.part('chest', t, [dir[0] * out, rise, dir[2] * out]), a, ease: smoothstep(0.5, 0.95, Math.max(up, steep)) };
  }
  /** Puncak simpul: dari sini talinya berangkat. Untuk menyambung `line`. */
  top(t: number, from: T.Vector3) { const { p0, p1 } = this.seat(t, from); return p1.add(p1.clone().sub(p0).multiplyScalar(0.06)); }
}
const UP = new T.Vector3(0, 1, 0);
/** Tanpa pemakainya: letak simpul di leher untuk mengikat tali yang dihitung (`RopeRun`) sebelum gambarnya ada. */
export const collarOf = (h: Human, t: number, side = 34): T.Vector3 => { const a = (side * Math.PI) / 180; return h.part('chest', t, [Math.sin(a) * 0.17, 0.05, -Math.cos(a) * 0.17]); };
