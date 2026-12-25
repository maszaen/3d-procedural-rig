/**
 * Percikan kartun: kepulan debu, bintang, bulu, remah, tetes, garis gerak. Semua dihitung dari jam film, aman digeser maju mundur.
 * Satu draw call per jenis dan warna. Waktu dalam frame (24 per detik), letak di dunia.
 */
import * as T from 'three';
import { mulberry32 } from '../sim/mathx';
import { inkMaterial, toon } from './toy';

export type BurstKind = 'puff' | 'star' | 'feather' | 'crumb' | 'shell' | 'drop' | 'butter' | 'corn' | 'cream';
interface Bit { t: number; life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; drag: number; r0: number; r1: number; spin: number; seed: number; floor: number }
export interface BurstOpts { n?: number; speed?: number; up?: number; size?: number; life?: number; dir?: [number, number, number]; spread?: number; floor?: number; box?: number }

const star = () => {
  const s = new T.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.42 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const g = new T.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 1 });
  g.translate(0, 0, -0.15);
  return g;
};
const feather = () => { const g = new T.SphereGeometry(1, 12, 9); g.scale(0.3, 1, 0.07); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.22 * p.getY(i) ** 2); g.computeVertexNormals(); return g; };
const shell = () => { const g = new T.SphereGeometry(1, 8, 5, 0, 1.9, 0.4, 1.1); return g; };
const SHAPE: Record<BurstKind, { geo: () => T.BufferGeometry; color: number; ink: number; g: number; drag: number; life: number; up: number }> = {
  puff: { geo: () => new T.SphereGeometry(1, 16, 12), color: 0xecd6aa, ink: 1.05, g: -0.6, drag: 0.16, life: 15, up: 0.5 },
  star: { geo: star, color: 0xffd23f, ink: 1.18, g: 3, drag: 0.08, life: 15, up: 1.4 },
  feather: { geo: feather, color: 0xfdf6e8, ink: 1.1, g: 1.3, drag: 0.13, life: 58, up: 1.5 },
  crumb: { geo: () => new T.IcosahedronGeometry(1, 0), color: 0xd79a4e, ink: 1.16, g: 9, drag: 0.02, life: 30, up: 1.6 },
  shell: { geo: shell, color: 0xfdf3df, ink: 0, g: 9, drag: 0.03, life: 30, up: 1.7 },
  drop: { geo: () => { const g = new T.SphereGeometry(1, 12, 10); g.scale(0.7, 1.15, 0.7); return g; }, color: 0xa9dcf5, ink: 1.16, g: 8, drag: 0.02, life: 16, up: 1.2 },
  butter: { geo: () => { const g = new T.SphereGeometry(1, 12, 10); g.scale(0.7, 1.15, 0.7); return g; }, color: 0xffd35a, ink: 1.16, g: 8, drag: 0.02, life: 16, up: 1.2 },
  corn: { geo: () => { const g = new T.SphereGeometry(1, 12, 9); g.scale(0.8, 1, 0.62); return g; }, color: 0xffcf33, ink: 1.16, g: 9, drag: 0.02, life: 30, up: 1.4 },
  cream: { geo: () => new T.SphereGeometry(1, 12, 9), color: 0xfff6e6, ink: 1.12, g: 9, drag: 0.02, life: 26, up: 1.6 },
};

export class Bursts {
  readonly group = new T.Group();
  private bits: Partial<Record<BurstKind, Bit[]>> = {};
  private mesh: Partial<Record<BurstKind, { fill: T.InstancedMesh; ink?: T.InstancedMesh }>> = {};
  private rnd: () => number;
  private late: Array<{ bits: Bit[]; at: () => T.Vector3 }> = [];
  constructor(seed = 7) { this.rnd = mulberry32(seed); this.group.name = 'Bursts'; }

  /** `at` boleh fungsi: dihitung saat pertama digambar, setelah semua akting selesai ditulis. */
  add(kind: BurstKind, t: number, at: [number, number, number] | T.Vector3 | (() => T.Vector3), o: BurstOpts = {}) {
    const from = this.bits[kind]?.length ?? 0, late = typeof at === 'function';
    const { rnd } = this, S = SHAPE[kind], [x, y, z] = late ? [0, 0, 0] : Array.isArray(at) ? at : at.toArray(), list = (this.bits[kind] ??= []), n = o.n ?? 8, dir = o.dir, spread = o.spread ?? 1, box = o.box ?? 0.04;
    for (let i = 0; i < n; i++) {
      const a = ((i + rnd() * 0.7) / n) * Math.PI * 2, v = (o.speed ?? 1.4) * (0.55 + 0.75 * rnd()), size = (o.size ?? 0.05) * (0.65 + 0.7 * rnd());
      list.push({
        t: t + rnd() * 1.5, life: (o.life ?? S.life) * (0.75 + 0.5 * rnd()), x: x + (rnd() - 0.5) * box, y: y + (rnd() - 0.5) * box, z: z + (rnd() - 0.5) * box,
        vx: (dir?.[0] ?? 0) + Math.cos(a) * v * spread, vy: (dir?.[1] ?? 0) + (o.up ?? S.up) * (0.5 + rnd() * 0.8), vz: (dir?.[2] ?? 0) + Math.sin(a) * v * spread,
        g: S.g, drag: S.drag, r0: kind === 'puff' ? size * 0.5 : size, r1: kind === 'puff' ? size * 1.7 : size, spin: (rnd() - 0.5) * 16, seed: rnd() * 6.28, floor: o.floor ?? 0.02,
      });
    }
    if (late) this.late.push({ bits: list.slice(from), at });
    return this;
  }
  private build() {
    for (const l of this.late) { const p = l.at(); for (const b of l.bits) { b.x += p.x; b.y += p.y; b.z += p.z; } }
    this.late.length = 0;
    for (const k of Object.keys(this.bits) as BurstKind[]) {
      if (this.mesh[k]) continue;
      const list = this.bits[k]!.sort((a, b) => a.t - b.t), S = SHAPE[k], most = Math.max(...list.map((b) => list.filter((q) => q.t <= b.t && q.t + q.life > b.t).length), 1) + 4, geo = S.geo();
      const make = (m: T.Material) => { const o = new T.InstancedMesh(geo, m, most); o.frustumCulled = false; o.count = 0; o.instanceMatrix.setUsage(T.DynamicDrawUsage); this.group.add(o); return o; };
      const fill = make(toon(S.color, { side: k === 'shell' ? T.DoubleSide : T.FrontSide }));
      fill.castShadow = k !== 'puff';
      this.mesh[k] = { fill, ink: S.ink ? make(inkMaterial) : undefined };
    }
  }
  update(t: number) {
    this.build();
    const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3();
    for (const k of Object.keys(this.bits) as BurstKind[]) {
      const list = this.bits[k]!, { fill, ink } = this.mesh[k]!, thick = SHAPE[k].ink;
      let n = 0;
      for (const b of list) {
        if (b.t > t) break;
        const age = t - b.t;
        if (age > b.life || n >= fill.instanceMatrix.count) continue;
        const u = age / b.life, sec = age / 24, slow = b.drag ? (1 - Math.exp(-b.drag * age)) / b.drag / 24 : sec;
        p.set(b.x + b.vx * slow, b.y + b.vy * (b.g > 0 && b.drag < 0.1 ? sec : slow) - 0.5 * b.g * sec * sec * (b.drag > 0.1 ? 0.35 : 1), b.z + b.vz * slow);
        if (k === 'feather') { p.x += 0.09 * Math.sin(age * 0.16 + b.seed) * Math.min(1, age / 12); p.y -= 0.3 * Math.max(0, sec - 0.35); }
        const landed = p.y < b.floor + b.r0 * 0.4 && b.g > 0;
        if (landed) p.y = b.floor + b.r0 * 0.4;
        const r = k === 'puff' ? (b.r0 + (b.r1 - b.r0) * (1 - (1 - u) ** 3)) * (1 - u ** 3) : b.r0 * Math.min(1, age / 1.5 + 0.3) * (u > 0.75 ? (1 - u) / 0.25 : 1);
        q.setFromEuler(k === 'feather' ? e.set(1.2 * Math.sin(age * 0.11 + b.seed), b.seed, 1.3 + 0.7 * Math.cos(age * 0.16 + b.seed)) : landed ? e.set(1.5, b.seed, 0) : e.set(b.spin * sec + b.seed, b.spin * 0.7 * sec, b.spin * 1.1 * sec));
        fill.setMatrixAt(n, m.compose(p, q, s.setScalar(Math.max(1e-4, r))));
        ink?.setMatrixAt(n, m.compose(p, q, s.setScalar(Math.max(1e-4, r * thick + 0.0015))));
        n++;
      }
      for (const o of [fill, ink]) if (o) { o.count = n; o.instanceMatrix.needsUpdate = true; o.visible = n > 0; }
    }
  }
}
