/** Alat membuat benda kartun: bahan tiga tingkat terang seperti dunia Rigmo, garis tinta, dan penggabungan per bahan. */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toonGradient } from '../sim/toon';

export type P3 = [number, number, number];
const INK = 0x2a1d24;
let steps: T.DataTexture | undefined;
/** Bahan kartun. `map` = tekstur kanvas (warnanya sudah di gambar). */
export function toon(color: number, o: { map?: T.Texture; side?: T.Side; glow?: number; name?: string } = {}) {
  const m = new T.MeshToonMaterial({ color: o.map ? 0xffffff : color, map: o.map ?? null, gradientMap: (steps ??= toonGradient()), side: o.side ?? T.FrontSide });
  if (o.glow) { m.emissive.setHex(color); m.emissiveIntensity = o.glow; }
  if (o.name) m.name = o.name;
  return m;
}
const ink = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });

/** Buang segitiga gepeng yang tidak punya arah muka (titik kembar di garis luar huruf): terangnya tidak bisa dihitung, dan gambarnya berbintik hitam. */
function solid(g: T.BufferGeometry) {
  const n = g.attributes.normal, keep: number[] = [];
  if (!n) return g;
  for (let i = 0; i + 2 < n.count; i += 3) if ([i, i + 1, i + 2].every((k) => Math.hypot(n.getX(k), n.getY(k), n.getZ(k)) > 0.5)) keep.push(i, i + 1, i + 2);
  if (keep.length === n.count) return g;
  for (const [name, a] of Object.entries(g.attributes)) g.setAttribute(name, new T.Float32BufferAttribute(keep.flatMap((k) => Array.from({ length: a.itemSize }, (_, c) => a.getComponent(k, c))), a.itemSize));
  return g;
}

/** Kumpulan bentuk per bahan yang digabung jadi satu mesh saat `done`. */
export class Toy {
  readonly group = new T.Group();
  private parts = new Map<T.Material, T.BufferGeometry[]>();
  constructor(readonly outline = 0) {}

  add(m: T.Material, g: T.BufferGeometry, at: P3 = [0, 0, 0], turn: P3 = [0, 0, 0], size: P3 | number = 1) {
    const geo = g.index ? g.toNonIndexed() : g, s = typeof size === 'number' ? [size, size, size] : size;
    geo.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...turn)), new T.Vector3(...(s as P3))));
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    let list = this.parts.get(m);
    if (!list) this.parts.set(m, (list = []));
    list.push(solid(geo));
    return this;
  }
  box(m: T.Material, at: P3, size: P3, round = 0, turn?: P3) {
    return this.add(m, round ? new RoundedBoxGeometry(...size, 2, round) : new T.BoxGeometry(...size), at, turn);
  }
  ball(m: T.Material, at: P3, r: number | P3, turn?: P3, detail = 24) {
    return this.add(m, new T.SphereGeometry(1, detail, Math.round(detail * 0.7)), at, turn, r);
  }
  /** Batang dari a ke b. */
  rod(m: T.Material, a: P3, b: P3, r: number, end = r, n = 14) {
    const from = new T.Vector3(...a), to = new T.Vector3(...b), dir = to.clone().sub(from), g = new T.CylinderGeometry(end, r, dir.length(), n);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize()));
    return this.add(m, g, from.add(to).multiplyScalar(0.5).toArray() as P3);
  }
  lathe(m: T.Material, points: Array<[number, number]>, at: P3 = [0, 0, 0], turn?: P3, n = 40) {
    return this.add(m, new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), n), at, turn);
  }
  tube(m: T.Material, path: P3[], r: number, closed = false, n = 40) {
    return this.add(m, new T.TubeGeometry(new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)), closed), n, r, 9, closed));
  }
  ring(m: T.Material, at: P3, r: number, w: number, turn?: P3, arc = Math.PI * 2) {
    return this.add(m, new T.TorusGeometry(r, w, 12, 40, arc), at, turn);
  }
  shape(m: T.Material, s: T.Shape, depth: number, at: P3 = [0, 0, 0], turn?: P3, bevel = 0) {
    return this.add(m, new T.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 20 }), at, turn);
  }
  /** Gabungkan. Benda kecil yang harus terbaca diberi garis tinta setebal `outline` meter, dan tidak dibayangi dirinya sendiri. */
  done(shadow = true, receive = shadow && !this.outline) {
    const hull: T.BufferGeometry[] = [];
    for (const [m, list] of this.parts) {
      const g = mergeGeometries(list, false)!;
      const mesh = new T.Mesh(g, m);
      mesh.castShadow = shadow;
      mesh.receiveShadow = receive;
      this.group.add(mesh);
      if (this.outline) hull.push(puffed(g, this.outline));
      for (const p of list) p.dispose();
    }
    if (hull.length) {
      const o = new T.Mesh(mergeGeometries(hull, false)!, ink);
      o.name = 'Ink';
      this.group.add(o);
    }
    this.parts.clear();
    return this.group;
  }
}
/** Kulit luar setebal `t`, normalnya diratakan supaya sudut tajam tidak robek. */
function puffed(g: T.BufferGeometry, t: number) {
  const pos = g.attributes.position, nor = g.attributes.normal, sum = new Map<string, T.Vector3>(), key = (i: number) => `${Math.round(pos.getX(i) * 2e3)},${Math.round(pos.getY(i) * 2e3)},${Math.round(pos.getZ(i) * 2e3)}`;
  for (let i = 0; i < pos.count; i++) { const k = key(i), v = sum.get(k) ?? new T.Vector3(); v.x += nor.getX(i); v.y += nor.getY(i); v.z += nor.getZ(i); sum.set(k, v); }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const v = sum.get(key(i))!, l = v.length() || 1;
    out[i * 3] = pos.getX(i) + (v.x / l) * t; out[i * 3 + 1] = pos.getY(i) + (v.y / l) * t; out[i * 3 + 2] = pos.getZ(i) + (v.z / l) * t;
  }
  const o = new T.BufferGeometry();
  o.setAttribute('position', new T.BufferAttribute(out, 3));
  return o;
}
export const inkMaterial = ink;
