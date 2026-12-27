/**
 * Tali pilin tiga untai. Bentuknya mengikuti deret titik mana pun dan boleh berubah tiap frame: tali gantungan, ikatan tangan,
 * lilitan di tiang, tali sampan. `loop` dan `wrap` membuat deret titik untuk lilitan.
 */
import * as T from 'three';
import { inkMaterial, toon } from './toy';

export const HEMP = 0xc49a62;
const AROUND = 18, V = () => new T.Vector3();

export interface RopeOpts {
  /** jari-jari, meter */
  r: number;
  color?: number;
  /** ruas per meter dan panjang terpanjang yang akan dibentuk */
  length: number;
  /** satu putaran pilinan tiap sekian kali garis tengah */
  lay?: number;
  /** tebal garis tinta, meter */
  ink?: number;
}

/** Penampang tiga untai: jari-jari dan turunannya di sudut `a`. Alurnya dibuat lebih dangkal dari aslinya supaya tidak bergerigi. */
const section = Array.from({ length: AROUND }, (_, k) => {
  const a = (k / AROUND) * Math.PI * 2, third = (Math.PI * 2) / 3, u = ((((a + third / 2) % third) + third) % third) - third / 2, d = 0.536, p = 0.464;
  const root = Math.sqrt(Math.max(1e-4, p * p - (d * Math.sin(u)) ** 2)), r = 0.42 + 0.58 * (d * Math.cos(u) + root), slope = 0.58 * (-d * Math.sin(u) - (d * d * Math.sin(u) * Math.cos(u)) / root);
  return { a, r, slope: T.MathUtils.clamp(slope, -1.1, 1.1) };
});

export class RopeMesh {
  static readonly lengths = new WeakMap<T.Object3D, number>();
  readonly group = new T.Group();
  readonly mesh: T.Mesh;
  private rings: number;
  private pos: T.BufferAttribute;
  private nor: T.BufferAttribute;
  private hull?: T.BufferAttribute;
  constructor(readonly o: RopeOpts) {
    const lay = (o.lay ?? 3.6) * 2 * o.r, n = (this.rings = Math.max(8, Math.ceil((o.length / lay) * 12))), g = new T.BufferGeometry(), idx: number[] = [], col = new Float32Array((n + 1) * AROUND * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < AROUND; k++) { const a = i * AROUND + k, b = i * AROUND + ((k + 1) % AROUND); idx.push(a, b, a + AROUND, b, b + AROUND, a + AROUND); }
    for (const [ring, back] of [[0, true], [n, false]] as const) for (let k = 1; k < AROUND - 1; k++) { const o0 = ring * AROUND; idx.push(...(back ? [o0, o0 + k + 1, o0 + k] : [o0, o0 + k, o0 + k + 1])); }
    // Alur di antara untai lebih gelap.
    for (let i = 0; i <= n; i++) section.forEach((s, k) => { const c = T.MathUtils.lerp(0.5, 1.04, T.MathUtils.smoothstep(s.r, 0.6, 0.95)); col.set([c, c * 0.985, c * 0.95], (i * AROUND + k) * 3); });
    this.pos = new T.BufferAttribute(new Float32Array((n + 1) * AROUND * 3), 3);
    this.nor = new T.BufferAttribute(new Float32Array((n + 1) * AROUND * 3), 3);
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(idx);
    const m = toon(o.color ?? HEMP);
    m.vertexColors = true;
    this.mesh = new T.Mesh(g, m);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    if (o.ink !== 0) {
      const h = new T.BufferGeometry();
      this.hull = new T.BufferAttribute(new Float32Array((n + 1) * AROUND * 3), 3);
      h.setAttribute('position', this.hull); h.setIndex(idx);
      const ink = new T.Mesh(h, inkMaterial);
      ink.frustumCulled = false;
      this.group.add(ink);
    }
  }
  /** Bentuk tali lewat titik-titik ini. `keep` = pilinannya dihitung dari ujung akhir, supaya tidak berputar saat ujung awalnya bergerak. */
  shape(points: T.Vector3[], keep = false) {
    const { r, lay = 3.6, ink = Math.min(0.0032, this.o.r * 0.28) } = this.o, n = this.rings, curve = new T.CatmullRomCurve3(points, false, 'centripetal');
    curve.arcLengthDivisions = Math.min(400, points.length * 12);
    const len = curve.getLength(), at = curve.getSpacedPoints(n), t = V(), side = V(), up = V(), prev = V(), q = new T.Quaternion(), turn = (Math.PI * 2) / (lay * 2 * r);
    RopeMesh.lengths.set(this.mesh, len);
    const { array: P } = this.pos, { array: N } = this.nor, H = this.hull?.array;
    for (let i = 0; i <= n; i++) {
      t.subVectors(at[Math.min(n, i + 1)], at[Math.max(0, i - 1)]).normalize();
      if (!i) { side.set(0, 1, 0).cross(t); if (side.lengthSq() < 1e-3) side.set(1, 0, 0); side.addScaledVector(t, -side.dot(t)).normalize(); } else { side.applyQuaternion(q.setFromUnitVectors(prev, t)); side.addScaledVector(t, -side.dot(t)).normalize(); }
      prev.copy(t);
      up.crossVectors(t, side);
      const s = (i / n) * len, spin = (keep ? s - len : s) * turn;
      for (let k = 0; k < AROUND; k++) {
        const c = section[k], a = c.a + spin, cs = Math.cos(a), sn = Math.sin(a), rr = r * c.r, o = (i * AROUND + k) * 3;
        const ex = side.x * cs + up.x * sn, ey = side.y * cs + up.y * sn, ez = side.z * cs + up.z * sn, tx = up.x * cs - side.x * sn, ty = up.y * cs - side.y * sn, tz = up.z * cs - side.z * sn, along = turn * r * c.slope;
        P[o] = at[i].x + ex * rr; P[o + 1] = at[i].y + ey * rr; P[o + 2] = at[i].z + ez * rr;
        const l = Math.hypot(c.r, c.slope, c.r * along), a0 = c.r / l, a1 = -c.slope / l, a2 = (c.r * along) / l;
        N[o] = ex * a0 + tx * a1 + t.x * a2; N[o + 1] = ey * a0 + ty * a1 + t.y * a2; N[o + 2] = ez * a0 + tz * a1 + t.z * a2;
        if (H) { const w = rr + ink; H[o] = at[i].x + ex * w; H[o + 1] = at[i].y + ey * w; H[o + 2] = at[i].z + ez * w; }
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
    if (this.hull) this.hull.needsUpdate = true;
    return this;
  }
}
/** Tali yang bentuknya tidak berubah. */
export function rope(points: T.Vector3[], r: number, o: Partial<RopeOpts> = {}) {
  const c = new T.CatmullRomCurve3(points, false, 'centripetal');
  return new RopeMesh({ r, length: c.getLength(), ...o }).shape(points).group;
}

/** Titik lilitan mengelilingi sumbu: `turns` putaran, `a` dan `b` = setengah lebar di dua arah tegak lurus sumbunya, naik `pitch` tiap putaran. */
export function wrap(center: T.Vector3, axis: T.Vector3, across: T.Vector3, a: number, b: number, turns: number, pitch: number, from = 0, steps = 14) {
  const z = axis.clone().normalize(), x = across.clone().addScaledVector(z, -across.dot(z)).normalize(), y = V().crossVectors(z, x), n = Math.ceil(turns * steps), rise = turns * pitch;
  return Array.from({ length: n + 1 }, (_, i) => { const w = (i / n) * turns * Math.PI * 2 + from; return center.clone().addScaledVector(x, Math.cos(w) * a).addScaledVector(y, Math.sin(w) * b).addScaledVector(z, (i / n) * rise - rise / 2); });
}

/** Jerat dengan simpul gantungan: lilitan di sekeliling tali utamanya. Asal di pangkal simpul, tali utama naik ke +y, lingkaran jeratnya di bawah. */
export function nooseKnot(r = 0.016, turns = 6, color = HEMP) {
  const g = new T.Group(), up = new T.Vector3(0, 1, 0), pitch = r * 2.05, h = turns * pitch;
  g.add(rope(wrap(new T.Vector3(0, h / 2, 0), up, new T.Vector3(1, 0, 0), r * 1.95, r * 1.95, turns, pitch, 0.6), r, { color }));
  g.add(rope([new T.Vector3(r * 0.9, -r * 2, 0), new T.Vector3(r * 0.8, h * 0.4, 0), new T.Vector3(r * 0.7, h + r * 2.4, 0.2 * r), new T.Vector3(r * 2.6, h + r * 4.6, r)], r, { color }));
  return { group: g, height: h };
}
