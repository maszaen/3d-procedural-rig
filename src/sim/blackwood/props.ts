import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type V = [number, number, number];
export const vec = (p: V) => new T.Vector3(...p);
export const mix = (a: V, b: V, u: number): V => vec(a).lerp(vec(b), u).toArray();
export const ease = (a: number, b: number, t: number) => T.MathUtils.smoothstep(t, a, b);
export function random(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}
export function put<O extends T.Object3D>(parent: T.Object3D, item: O, x = 0, y = 0, z = 0) {
  parent.add(item);
  item.position.set(x, y, z);
  return item;
}
export const group = (p: T.Object3D, x = 0, y = 0, z = 0) => put(p, new T.Group(), x, y, z);
export const mat = (color: number, shine = 4, specular = 0x161211) =>
  new T.MeshPhongMaterial({ color, shininess: shine, specular });
export const flat = (color: number) => new T.MeshBasicMaterial({ color });
export function box(p: T.Object3D, m: T.Material, pos: V, size: V, r = 0) {
  return put(p, new T.Mesh(r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size), m), ...pos);
}
export function oval(p: T.Object3D, m: T.Material, pos: V, r: V) {
  const o = put(p, new T.Mesh(new T.SphereGeometry(1, 20, 14), m), ...pos);
  o.scale.set(...r);
  return o;
}
export function span(o: T.Object3D, a: V, b: V) {
  const d = vec(b).sub(vec(a));
  o.position.copy(vec(a).addScaledVector(d, 0.5));
  o.scale.y = d.length();
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
}
export function rod(p: T.Object3D, m: T.Material, a: V, b: V, r: number, end = r, n = 12) {
  const o = put(p, new T.Mesh(new T.CylinderGeometry(end, r, 1, n), m));
  span(o, a, b);
  return o;
}
export function cord(p: T.Object3D, m: T.Material, r: number, ...points: V[]) {
  return put(p, new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vec)), 20, r, 7), m));
}
export function ring(p: T.Object3D, m: T.Material, pos: V, r: number, w: number) {
  return put(p, new T.Mesh(new T.TorusGeometry(r, w, 8, 32), m), ...pos);
}
export function glow(p: T.Object3D, pos: V, size: number, color = 0xff8a2f) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!,
    gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [i, a] of [
    [0, 1],
    [0.09, 0.62],
    [0.26, 0.22],
    [0.55, 0.06],
    [1, 0],
  ])
    gradient.addColorStop(i, 'rgba(255,255,255,' + a + ')');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 128, 128);
  const s = put(
    p,
    new T.Sprite(
      new T.SpriteMaterial({
        map: new T.CanvasTexture(c),
        color,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
    ...pos,
  );
  s.scale.setScalar(size);
  return s;
}

export function grain(color: number, wood = false) {
  const rand = random(color),
    c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!,
    d = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4,
        u = x + 3 * Math.cos(y * 0.05 + x * 0.08);
      const streak = wood
        ? 28 * Math.sin(u * 0.41) + 15 * Math.sin(u * 1.3)
        : 18 * Math.sin(x * 0.22 + y * 0.08) * Math.sin(y * 0.4);
      d.data[i] = d.data[i + 1] = d.data[i + 2] = 186 + rand() * 62 + streak;
      d.data[i + 3] = 255;
    }
  g.putImageData(d, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  const m = mat(color, wood ? 12 : 21, wood ? 0x191613 : 0x27303c);
  m.map = tex;
  m.bumpMap = tex;
  m.bumpScale = wood ? 0.006 : 0.021;
  return m;
}
export function lantern(p: T.Object3D) {
  const o = group(p),
    brass = mat(0x754c26, 38, 0x916536),
    iron = mat(0x292123);
  cord(o, iron, 0.005, [-0.094, -0.185, 0], [-0.07, -0.026, 0], [0, 0, 0], [0.07, -0.026, 0], [0.094, -0.185, 0]);
  rod(o, brass, [0, -0.158, 0], [0, -0.103, 0], 0.082, 0.043);
  rod(o, iron, [0, -0.355, 0], [0, -0.3, 0], 0.09, 0.071);
  for (const y of [-0.155, -0.3, -0.34]) ring(o, brass, [0, y, 0], 0.077, 0.007).rotation.x = 1.57;
  oval(o, flat(0xffeaaa), [0, -0.23, 0], [0.065, 0.088, 0.065]);
  for (const x of [-0.076, 0.076]) rod(o, iron, [x, -0.319, 0], [x, -0.134, 0], 0.007);
  const light = put(o, new T.PointLight(0xffae57, 2, 5, 1.65), 0, -0.225, 0.012);
  const halo = glow(o, [0, -0.23, 0.075], 1.05);
  return { o, light, halo };
}
