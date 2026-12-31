/**
 * Lampu bergagang yang dibawa ke mana-mana: berdiri di lantai, digenggam, disodorkan, pindah tangan, dan berayun sendiri mengikuti
 * langkah yang membawanya. Satu lampu untuk seluruh adegan, jadi tidak pernah ada dua.
 *
 *   const lampu = new HandLamp(stage, antlerLamp);
 *   lampu.stand(f(0), f(90), [389, -268.3, 338], 40).carry(f(90), f(400), pemburu, 'R').carry(f(400), 1e6, jack, 'L');
 *   lamps.glow(f(0), 1e6, { at: lampu.flame, power: flicker(2, 3), reach: 7 });
 */
import * as T from 'three';
import type { P3 } from '../../assets/toy';
import { Dangle } from '../../sim/acting/dangle';
import type { Human, V3 } from '../../sim/acting/human';
import { note } from '../../sim/acting/moveList';
import { smoothstep } from '../../sim/mathx';
import type { AnyStage } from './stage';

/** Model lampunya: titik nolnya di pegangannya. `antlerLamp` di src/assets/camp.ts. */
export interface LampModel { o: T.Object3D; flame: P3; foot: number; /** `glare` = pendarnya di lensa: 1 dari dekat, 3 sampai 5 untuk lampu yang cuma satu titik di gambar yang sangat jauh */ burn(level: number, t: number, glare?: number): void }
interface Held { from: number; to: number; /** pegangannya, dunia */ at: (t: number) => T.Vector3; /** arah gagangnya, mendatar */ along: (t: number) => T.Vector3; free: number; ease: number }

export class HandLamp {
  private spans: Held[] = [];
  private swing: Dangle;
  private flameAt: P3 = [0, -0.255, 0]; private foot = 0.355;
  constructor(private stage: AnyStage, make: () => LampModel, o: { level?: (t: number) => number; glare?: (t: number) => number; from?: number; to?: number; foot?: number; seed?: number } = {}) {
    if (o.foot) this.foot = o.foot;
    this.swing = new Dangle(stage.show, { from: (t) => this.grip(t), length: 0.27, nodes: 2, weight: 9, drag: 0.13, moving: true, seed: o.seed ?? 4 });
    stage.add((set) => {
      const lamp = make(), x = new T.Vector3(), y = new T.Vector3(), z = new T.Vector3(), m = new T.Matrix4(); this.flameAt = lamp.flame; set.add(lamp.o);
      return (t) => {
        const on = !!this.holding(t); lamp.o.visible = on; if (!on) return;
        const { p, up, along } = this.pose(t); y.copy(up); x.copy(along).addScaledVector(y, -along.dot(y)).normalize(); z.crossVectors(x, y);
        lamp.o.position.copy(p); lamp.o.quaternion.setFromRotationMatrix(m.makeBasis(x, y, z)); lamp.burn(o.level?.(t) ?? 1, t, o.glare?.(t) ?? 1);
      };
    });
  }
  private add(from: number, to: number, at: Held['at'], along: Held['along'], free: number, ease: number) { this.spans.push({ from, to, at, along, free, ease }); return this; }
  /** Berdiri di lantai atau di meja di titik ini, ruang set. */
  stand(from: number, to: number, at: V3 | T.Vector3, yaw = 0, ease = 5) { const p = this.stage.world(at).add(new T.Vector3(0, this.foot, 0)), a = (yaw * Math.PI) / 180, d = new T.Vector3(Math.cos(a), 0, -Math.sin(a)); return this.add(from, to, () => p, () => d, 0, ease); }
  /** Digenggam tangan `side`: ikut kepalannya, dan rumah lampunya berayun di bawahnya. `off` = titik gagangnya dari tengah telapak, ruang tangan. */
  carry(from: number, to: number, h: Human, side: 'L' | 'R', o: { ease?: number; free?: number; off?: V3 } = {}) { return this.add(from, to, (t) => h.part(side, t, o.off ?? [0, 0, 0]), (t) => new T.Vector3(1, 0, 0).applyQuaternion(h.held(side, t).q), o.free ?? 0.4, o.ease ?? 7); }
  /** Pegangannya di titik yang ditulis sendiri, dunia: selagi disodorkan dan digenggam dua orang (`passOver`). */
  at(from: number, to: number, at: (t: number) => T.Vector3, along: V3, ease = 5) { const d = new T.Vector3(...along).normalize(); return this.add(from, to, at, () => d, 0.55, ease); }

  private holding(t: number) { for (let i = this.spans.length - 1; i >= 0; i--) { const q = this.spans[i]; if (t >= q.from && t < q.to) return { q, before: this.spans.slice(0, i).reverse().find((b) => b.to > q.from - 1 && b.from <= q.from) }; } return null; }
  /** Bagian yang masih milik pemegang sebelumnya: 1 = baru saja berpindah, 0 = sudah sepenuhnya yang sekarang. */
  private blend(t: number) { const h = this.holding(t); if (!h) return null; return { ...h, w: h.before ? 1 - smoothstep(0, h.q.ease, t - h.q.from) : 0 }; }
  /** Letak pegangannya, dunia. */
  grip = (t: number) => { const b = this.blend(t); if (!b) return new T.Vector3(0, -1e3, 0); const p = b.q.at(t).clone(); return b.w > 0 ? p.lerp(b.before!.at(t), b.w) : p; };
  private pose(t: number) {
    const b = this.blend(t)!, p = this.grip(t), low = this.swing.end(t).p, free = b.w > 0 ? b.q.free + (b.before!.free - b.q.free) * b.w : b.q.free, up = p.clone().sub(low).normalize().lerp(new T.Vector3(0, 1, 0), 1 - free).normalize();
    const along = b.q.along(t).clone().setY(0); if (b.w > 0) { const a = b.before!.along(t).clone().setY(0); if (a.dot(along) < 0) a.negate(); along.lerp(a, b.w); }
    if (along.lengthSq() < 1e-4) along.set(1, 0, 0);
    return { p, up, along: along.normalize() };
  }
  /** Letak apinya, ruang set: untuk `Lamps.glow`. */
  flame = (t: number) => { if (!this.holding(t)) return new T.Vector3(0, -1e3, 0); const { p, up } = this.pose(t), [ox, oy, oz] = this.stage.origin; return p.addScaledVector(up, this.flameAt[1]).sub(new T.Vector3(ox, oy, oz)); };
}

export interface CarryOpts {
  /** `side` = di samping pinggulnya, lengannya hampir lurus; `ahead` = terangkat di depannya untuk melihat jalan. */
  how?: 'side' | 'ahead'; in?: number; out?: number;
}
/** Lengan yang membawa lampu sambil berjalan atau berlari. Lampunya sendiri ditulis dengan `HandLamp.carry`. */
export function lampArm(h: Human, side: 'L' | 'R', from: number, to: number, o: CarryOpts = {}) {
  const sd = side === 'L' ? 1 : -1, high = o.how === 'ahead', left = (t: number) => new T.Vector3(1, 0, 0).applyQuaternion(h.facing('chest', t)).setY(0).normalize(), front = (t: number) => { const l = left(t); return new T.Vector3(-l.z, 0, l.x); };
  h.pin(side, from, to, (t) => h.part('chest', t).addScaledVector(left(t), (high ? 0.33 : 0.3) * sd).addScaledVector(front(t), high ? 0.4 : 0.2).add(new T.Vector3(0, high ? -0.27 : -0.47, 0)), { space: 'world', in: o.in ?? 10, out: o.out ?? 12, by: 'palm', along: high ? (t) => left(t).multiplyScalar(-sd) : front, tool: true }).hand(from, side, 'genggam', 8).pose(from, { [side === 'L' ? 'le' : 're']: high ? -30 : 0 }, o.in ?? 10, 'soft');
  note(h, from, 'membawa lampu', `tangan ${side === 'L' ? 'kiri' : 'kanan'}, ${high ? 'terangkat di depannya' : 'di samping pinggulnya'}`);
  return h;
}
