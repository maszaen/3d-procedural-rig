import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from './kit';

export const tau = Math.PI * 2;
export const { sin, cos, abs, exp } = Math;
export const smooth = T.MathUtils.smoothstep;
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export type Paint = T.MeshStandardMaterial;
export const finish = (color: number, roughness = 0.76, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness });

export function part(parent: T.Object3D, geo: T.BufferGeometry, mat: Paint, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}

export function tab(
  parent: T.Object3D,
  mat: Paint,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0.002,
) {
  return part(parent, new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z);
}

export function piping(parent: T.Object3D, mat: Paint, path: T.Vector3[], radius: number, loop = false) {
  const curve = new T.CatmullRomCurve3(path, loop);
  return part(parent, new T.TubeGeometry(curve, Math.max(12, path.length * 2), radius, 6, loop), mat);
}

// A continuous panel with the back seam at +/- PI and the front at zero.
export function panel(
  w: number,
  h: number,
  point: (a: number, v: number) => T.Vector3,
  start = -Math.PI,
  end = Math.PI,
) {
  const g = new T.PlaneGeometry(1, 1, w, h);
  const { position, uv } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const p = point(start + (end - start) * uv.getX(i), uv.getY(i));
    position.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  if (end - start === tau) {
    const n = g.attributes.normal,
      tmp = V(),
      other = V();
    for (let i = 0; i < position.count; i += w + 1) {
      tmp
        .fromBufferAttribute(n, i)
        .add(other.fromBufferAttribute(n, i + w))
        .normalize();
      for (const j of [i, i + w]) n.setXYZ(j, tmp.x, tmp.y, tmp.z);
    }
  }
  return g;
}

// The section may turn back on itself, e.g. around a hem or rolled brim.
export function turned(rows: number[][], segments = 48, detail?: (p: T.Vector3, a: number, i: number) => void) {
  return panel(segments, rows.length - 1, (a, t) => {
    const i = Math.round(t * (rows.length - 1));
    const [y, x, z = x, offset = 0] = rows[i];
    const p = V(x * sin(a), y, offset + z * cos(a));
    detail?.(p, a, i);
    return p;
  });
}

export function painted(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Thread and dye stay in pattern space as the sleeve bends. Different UV
// densities keep the weave at about the same pitch on arms and body.
export function textiles() {
  const random = rng(7196);
  const size = 512;
  const yarn = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const twill = sin(((x + y) * tau) / 8) * cos(((x - y) * tau) / 16);
      yarn[y * size + x] = 126 + 53 * twill + 39 * sin((y * tau) / 4) + 30 * (random() - 0.5);
    }
  }
  const weave = new T.DataTexture(yarn, size, size, T.RedFormat);
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  weave.generateMipmaps = true;
  weave.minFilter = T.LinearMipmapLinearFilter;
  weave.magFilter = T.LinearFilter;
  weave.needsUpdate = true;
  function cloth(color: number, u = 1, v = 1, map?: T.Texture) {
    const bumpMap = weave.clone();
    bumpMap.repeat.set(u, v);
    return new T.MeshStandardMaterial({
      color,
      bumpMap,
      bumpScale: 0.00064,
      map: map ?? null,
      roughness: 0.83,
    });
  }
  return {
    cloth,
    orange: cloth(0xf67a23),
    navy: cloth(0x253a50),
    hem: cloth(0x152635),
    thread: finish(0xf9b361),
    snap: finish(0x9aa5a4, 0.33, 0.48),
    rubber: finish(0x1d2731, 0.59),
  };
}

export type Textiles = ReturnType<typeof textiles>;

export function seam(c: CanvasRenderingContext2D, x: number, y: number, x2: number, y2: number) {
  c.save();
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.lineWidth = 5;
  c.strokeStyle = 'rgba(29,15,9,.21)';
  c.stroke();
  c.lineWidth = 2;
  c.setLineDash([5, 4]);
  c.strokeStyle = 'rgba(255,240,202,.78)';
  c.stroke();
  c.restore();
}

export function reflective(c: CanvasRenderingContext2D, y: number, h: number) {
  const w = c.canvas.width;
  const tape = c.createLinearGradient(0, y, 0, y + h);
  for (const [offset, color] of [
    [0, '#37474c'],
    [0.055, '#d5deda'],
    [0.22, '#f4f6e9'],
    [0.61, '#c8d4d4'],
    [0.93, '#adbcbc'],
    [1, '#37474c'],
  ] as const)
    tape.addColorStop(offset, color);
  c.fillStyle = tape;
  c.fillRect(0, y, w, h);
  for (const edge of [y + 5, y + h - 5]) seam(c, 0, edge, w, edge);
}

export function dye(c: CanvasRenderingContext2D) {
  const { width, height } = c.canvas;
  // Uneven dye absorption and a few fine stray fibres, fixed to the piece
  // of cloth. Mipmaps keep these from flickering in the wide shots.
  const fleck = rng(107);
  c.save();
  for (let i = 0; i < (width * height) / 610; i++) {
    const x = fleck() * width,
      y = fleck() * height;
    c.fillStyle = i % 2 ? 'rgba(57,37,24,.042)' : 'rgba(255,226,160,.049)';
    c.beginPath();
    c.ellipse(x, y, 1 + fleck() * 7, 1 + fleck() * 3, -0.68, 0, tau);
    c.fill();
  }
  c.restore();
  const image = c.getImageData(0, 0, width, height);
  const data = image.data,
    random = rng(3901);
  const warp = Array.from({ length: width }, () => 8 * (random() - 0.5));
  for (let y = 0, i = 0; y < height; y++) {
    const row = 4 * sin((y * Math.PI) / 2) + 7 * (random() - 0.5);
    for (let x = 0; x < width; x++, i += 4) {
      const d = warp[x] + row + 18 * (random() - 0.5) + ((x + y) % 8 < 3 ? 8 : -4);
      data[i] += d;
      data[i + 1] += d;
      data[i + 2] += d;
    }
  }
  c.putImageData(image, 0, 0);
}
