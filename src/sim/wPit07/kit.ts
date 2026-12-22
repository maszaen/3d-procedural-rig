import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { concreteTex, diamondPlate, paintTex, steelTex } from '../vehicles/textures';
import type { XYZ } from './plan';
export const V = (a: XYZ) => new T.Vector3(...a);
export type Finish = T.Material | number;
export const pvc = 0xe3dfcc,
  ink = 0x192629,
  iron = 0x53605d,
  ochre = 0xe5ac2c,
  brass = 0xb08141,
  blue = 0x155489,
  wood = 0x916039;
export const wrap = (source: T.Texture, u = 1, v = 1) => {
  let a = source.clone();
  a.wrapS = a.wrapT = T.RepeatWrapping;
  a.repeat.set(u, v);
  a.needsUpdate = true;
  return a;
};
export function rng(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export class Kit {
  root: T.Group;
  cache = new Map<number, T.MeshStandardMaterial>();
  cement = new T.MeshStandardMaterial({ map: concreteTex(), color: 0xbab5a6, roughness: 0.93 });
  zinc = new T.MeshStandardMaterial({ map: steelTex(), color: 0xc4c3b6, metalness: 0.27, roughness: 0.6 });
  dark = new T.MeshStandardMaterial({ map: steelTex(true), color: 0x68746f, roughness: 0.71 });
  grate = new T.MeshStandardMaterial({ map: wrap(diamondPlate(), 4, 3), color: 0x8c8773 });
  constructor(parent: T.Group) {
    this.root = parent;
  }
  paint(color: number, dirt = 0.7) {
    return new T.MeshStandardMaterial({ map: paintTex(color, dirt), roughness: 0.57 });
  }
  mat(c: Finish) {
    if (typeof c !== 'number') return c;
    if (!this.cache.has(c)) this.cache.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.75 }));
    return this.cache.get(c)!;
  }
  mesh(geo: T.BufferGeometry, c: Finish, x: number, y: number, z: number) {
    const o = new T.Mesh(geo, this.mat(c));
    o.castShadow = o.receiveShadow = true;
    o.position.set(x, y, z);
    this.root.add(o);
    return o;
  }
  group(name: string, p: XYZ, yaw: number, build: () => void) {
    const base = this.root,
      g = new T.Group();
    g.name = name;
    g.position.set(...p);
    g.rotation.y = yaw;
    base.add(g);
    this.root = g;
    build();
    this.root = base;
    return g;
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: Finish, r = 0) {
    return this.mesh(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), c, x, y, z);
  }
  cyl(x: number, y: number, z: number, r: number, h: number, c: Finish, top = r, n = 24) {
    return this.mesh(new T.CylinderGeometry(top, r, h, n), c, x, y, z);
  }
  ring(x: number, y: number, z: number, r: number, d: number, c: Finish) {
    let o = this.mesh(new T.TorusGeometry(r, d, 8, 44), c, x, y, z);
    o.rotation.x = Math.PI / 2;
    return o;
  }
  rod(a: XYZ, b: XYZ, r: number, c: Finish, n = 14) {
    const u = V(a),
      v = V(b),
      m = u.clone().lerp(v, 0.5),
      l = u.distanceTo(v);
    const o = this.cyl(m.x, m.y, m.z, r, l, c, r, n);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.sub(u).normalize());
    return o;
  }
  pipe(pts: XYZ[], r: number, c: Finish, curved = false, n = 12) {
    const path = new T.CurvePath<T.Vector3>();
    let last = V(pts[0]);
    if (curved) path.add(new T.CatmullRomCurve3(pts.map(V)));
    else {
      for (let i = 1; i < pts.length - 1; i++) {
        const p = V(pts[i]),
          a = V(pts[i - 1]),
          b = V(pts[i + 1]),
          d = Math.min(1.66 * r, 0.4 * a.distanceTo(p), 0.4 * p.distanceTo(b));
        const before = a.sub(p).setLength(d).add(p),
          after = b.sub(p).setLength(d).add(p);
        path.add(new T.LineCurve3(last, before));
        path.add(new T.QuadraticBezierCurve3(before, p, after));
        this.rod(
          before.toArray(),
          before
            .clone()
            .lerp(last, Math.min(0.8, (r * 0.76) / before.distanceTo(last)))
            .toArray(),
          r * 1.19,
          c,
        );
        last = after;
      }
      path.add(new T.LineCurve3(last, V(pts.at(-1)!)));
    }
    if (!curved) {
      // CurvePath by arc length would undersample small elbows on a long PVC run.
      return path.curves.map((q) =>
        this.mesh(new T.TubeGeometry(q, q instanceof T.LineCurve3 ? 1 : 10, r, n, false), c, 0, 0, 0),
      );
    }
    return [this.mesh(new T.TubeGeometry(path, Math.max(20, pts.length * 5), r, n, false), c, 0, 0, 0)];
  }
  valve(x: number, y: number, z: number, yaw = 0, r = 0.03) {
    return this.group('Katup bola', [x, y, z], yaw, () => {
      for (let d of [-1, 1]) this.rod([0, 0, d * 0.035], [0, 0, d * 0.093], r * 1.42, ink);
      this.rod([0, 0, -0.052], [0, 0, 0.052], r * 1.62, brass, 8);
      this.cyl(0, r * 1.63, 0, r * 0.49, r * 1.57, this.zinc);
      this.box(0, r * 2.58, 0.038, 0.038, 0.023, 0.16, 0xbc2d19, 0.008);
      this.cyl(0, r * 2.98, 0, 0.011, 0.015, iron);
    });
  }
  // These are marks on physical objects only. The viewer has no HUD.
  decal(str: string, x: number, y: number, z: number, w: number, h: number, fg: string, bg: string, yaw = 0) {
    const a = document.createElement('canvas');
    a.width = Math.round((160 * w) / h);
    a.height = 160;
    const k = a.getContext('2d')!;
    k.fillStyle = bg;
    k.fillRect(0, 0, a.width, 160);
    k.fillStyle = fg;
    k.font = 'bold 117px Arial';
    k.textAlign = 'center';
    k.fillText(str, a.width * 0.5, 121, a.width * 0.946);
    const map = new T.CanvasTexture(a);
    map.colorSpace = T.SRGBColorSpace;
    let o = this.mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.3 }),
      x,
      y,
      z,
    );
    o.rotation.y = yaw;
    o.castShadow = false;
    return o;
  }
}
// Combine static detail within each assembly only. Preserve local coordinates and names.
export function batchParts(g: T.Group) {
  const groups = new Map<T.Material, T.Mesh[]>();
  for (const o of [...g.children]) {
    if (o instanceof T.Group) {
      batchParts(o);
      continue;
    }
    if (
      !(o instanceof T.Mesh) ||
      o.name ||
      o instanceof T.InstancedMesh ||
      Array.isArray(o.material) ||
      o.material.transparent
    )
      continue;
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material)!.push(o);
  }
  for (const [mat, items] of groups) {
    if (items.length < 3) continue;
    const parts = items.map((o) => {
      o.updateMatrix();
      const p = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      p.applyMatrix4(o.matrix);
      return p;
    });
    const merged = mergeGeometries(parts);
    if (merged) {
      const m = new T.Mesh(merged, mat);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      items.forEach((o) => {
        g.remove(o);
        o.geometry.dispose();
      });
    }
    parts.forEach((p) => p.dispose());
  }
}
export function instances(
  g: T.Group,
  name: string,
  geo: T.BufferGeometry,
  mat: T.Material,
  arr: [number, number, number, number, number, number, number, number][],
  shadow = true,
) {
  const im = new T.InstancedMesh(geo, mat, arr.length),
    o = new T.Object3D();
  im.name = name;
  im.castShadow = shadow;
  im.receiveShadow = true;
  arr.forEach(([x, y, z, w, h, d, yaw, c], i) => {
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.y = yaw;
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, new T.Color(c));
  });
  g.add(im);
  return im;
}
export type Scatter = Parameters<typeof instances>[4];
