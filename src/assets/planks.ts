/**
 * Pertukangan kayu gaya gambar: papan yang seratnya searah panjangnya, dinding balok bertumpuk dengan bukaan, lantai, dan daun pintu
 * papan. Dipakai membangun ruangan dan perabot yang dilihat dari dekat. Satuan meter.
 *
 *   const t = new Toy(), kayu = timberTones(0x8d6540, 3);
 *   floorBoards(t, kayu, { x0: -2, x1: 2, z0: -2, z1: 2 });
 *   logWall(t, kayu, [-2, -2], [-2, 2], { high: 2.7, holes: [{ from: 1.5, to: 2.5, y0: 1.35, y1: 2.025 }] });
 */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mulberry32 } from '../sim/mathx';
import { woodGrain } from './fieldProps';
import { toon, type P3, type Toy } from './toy';

/** Beberapa papan dari jenis kayu yang sama: warna dan seratnya sedikit berbeda satu sama lain. */
export function timberTones(color: number, n = 3, seed = 1, worn = 0.6): T.MeshToonMaterial[] {
  const hsl = { h: 0, s: 0, l: 0 };
  new T.Color(color).getHSL(hsl);
  return Array.from({ length: n }, (_, i) => {
    const k = i - (n - 1) / 2;
    return toon(0xffffff, { map: woodGrain(new T.Color().setHSL(hsl.h + k * 0.005, hsl.s * (1 - Math.abs(k) * 0.05), hsl.l * (1 + k * 0.1)).getHex(), seed * 31 + i * 7, worn) });
  });
}

export interface BoardOpts {
  /** Arah sisi tebalnya. Bawaan ke atas. */
  up?: P3;
  /** Tumpulnya sudut, meter. */
  round?: number;
  /** Bagian tekstur yang dipakai: beda angka, beda serat. */
  cut?: number;
}
/** Papan atau balok dari `a` ke `b` (tengah penampangnya), selebar `wide`, setebal `thick`. */
export function board(t: Toy, m: T.Material, a: P3, b: P3, wide: number, thick: number, o: BoardOpts = {}) {
  const from = new T.Vector3(...a), to = new T.Vector3(...b), z = to.clone().sub(from), len = z.length();
  z.multiplyScalar(1 / Math.max(1e-6, len));
  const y = new T.Vector3(...(o.up ?? ([0, 1, 0] as P3)));
  y.addScaledVector(z, -y.dot(z));
  if (y.lengthSq() < 1e-6) y.set(1, 0, 0).addScaledVector(z, -z.x);
  y.normalize();
  const r = Math.min(o.round ?? 0.005, wide * 0.45, thick * 0.45), g = r > 0 ? new RoundedBoxGeometry(wide, thick, len, 1, r) : new T.BoxGeometry(wide, thick, len).toNonIndexed();
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, du = ((o.cut ?? 0) * 0.37) % 1, dv = ((o.cut ?? 0) * 0.613) % 1;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    if (nz > 0.8) uv.setXY(i, p.getX(i) / 0.3 + du, p.getY(i) / 1.4 + dv);
    else uv.setXY(i, (ny >= nx ? p.getX(i) : p.getY(i)) / 0.3 + du, p.getZ(i) * 0.45 + dv);
  }
  g.applyMatrix4(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y, z), y, z).setPosition(from.lerp(to, 0.5)));
  return t.add(m, g);
}

/** Lantai papan. Sisi atasnya di `y`, papannya searah sumbu `along`. `sag` = papan yang sedikit lebih rendah atau tinggi dari tetangganya. */
export function floorBoards(t: Toy, tones: T.Material[], o: { x0: number; x1: number; z0: number; z1: number; y?: number; wide?: number; thick?: number; along?: 'x' | 'z'; gap?: number; sag?: number; seed?: number }) {
  const { x0, x1, z0, z1, y = 0, wide = 0.21, thick = 0.035, along = 'x', gap = 0.006, sag = 0.0025, seed = 3 } = o, rnd = mulberry32(seed), [a0, a1, b0, b1] = along === 'x' ? [z0, z1, x0, x1] : [x0, x1, z0, z1];
  const n = Math.max(1, Math.round((a1 - a0) / wide)), w = (a1 - a0) / n;
  for (let i = 0; i < n; i++) {
    // Papannya tidak sepanjang ruangan: disambung di atas balok penyangga, sambungannya berselang.
    const at = a0 + (i + 0.5) * w, joint = b0 + (b1 - b0) * (0.24 + 0.52 * rnd()), parts = b1 - b0 > 2.6 ? [[b0, joint - gap / 2], [joint + gap / 2, b1]] : [[b0, b1]];
    for (const [p, q] of parts) {
      const top = y - thick / 2 - rnd() * sag, cut = rnd() * 40, m = tones[Math.floor(rnd() * tones.length)];
      board(t, m, along === 'x' ? [p, top, at] : [at, top, p], along === 'x' ? [q, top, at] : [at, top, q], w - gap, thick, { cut, round: 0.004 });
    }
  }
  return t;
}

/** Bukaan di dinding: jarak dari ujung `a`, dan tingginya. */
export interface Hole { from: number; to: number; y0: number; y1: number }
const spans = (len: number, y0: number, y1: number, holes: Hole[]) => {
  let list: Array<[number, number]> = [[0, len]];
  for (const h of holes) {
    if (h.y1 <= y0 + 1e-4 || h.y0 >= y1 - 1e-4) continue;
    list = list.flatMap(([p, q]): Array<[number, number]> => (h.to <= p || h.from >= q ? [[p, q]] : [[p, Math.min(q, h.from)], [Math.max(p, h.to), q]])).filter(([p, q]) => q - p > 0.01);
  }
  return list;
};
/**
 * Dinding balok bertumpuk dari `a` ke `b` di lantai, setinggi `high`. Celah antar baloknya ditambal lumpur (`mud`). Tinggi bukaan
 * sebaiknya kelipatan `course`, supaya baloknya tidak terpotong memanjang.
 */
export function logWall(t: Toy, tones: T.Material[], mud: T.Material, a: [number, number], b: [number, number], o: { high: number; y?: number; course?: number; thick?: number; holes?: Hole[]; seed?: number; overhang?: number }) {
  const { high, y = 0, course = 0.225, thick = 0.17, holes = [], seed = 5, overhang = 0 } = o, rnd = mulberry32(seed), dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
  const at = (d: number, h: number): P3 => [a[0] + ux * d, h, a[1] + uz * d];
  for (let k = 0; k * course < high - 0.02; k++) {
    const low = k * course, tall = Math.min(course, high - low), mid = y + low + tall / 2, out = k % 2 ? overhang : 0;
    for (const [p, q] of spans(len, low, low + tall, holes)) {
      const p0 = p <= 0 ? -out : p, q0 = q >= len ? len + out : q;
      board(t, tones[Math.floor(rnd() * tones.length)], at(p0, mid), at(q0, mid), thick * (0.96 + rnd() * 0.08), tall - 0.02, { cut: rnd() * 40, round: 0.022 });
      t.box(mud, at((p + q) / 2, mid), [Math.abs(ux) * (q - p) + Math.abs(uz) * thick * 0.62, tall, Math.abs(uz) * (q - p) + Math.abs(ux) * thick * 0.62]);
    }
  }
  return t;
}

/** Bingkai kayu di sekeliling bukaan dinding: dua tiang, ambang atas, dan ambang bawah bila `sill`. Letak di ruang dinding `at(d, y)`. */
export function casing(t: Toy, m: T.Material, at: (d: number, y: number) => P3, hole: Hole, face: P3, o: { wide?: number; thick?: number; sill?: boolean } = {}) {
  const { wide = 0.09, thick = 0.24, sill = false } = o, { from, to, y0, y1 } = hole, opt = { up: face, round: 0.006 };
  board(t, m, at(from + wide * 0.36, y0), at(from + wide * 0.36, y1), wide * 0.72, thick, { ...opt, cut: 3 });
  board(t, m, at(to - wide * 0.36, y0), at(to - wide * 0.36, y1), wide * 0.72, thick, { ...opt, cut: 8 });
  board(t, m, at(from - wide * 0.4, y1 - wide * 0.3), at(to + wide * 0.4, y1 - wide * 0.3), wide, thick * 1.06, { ...opt, cut: 12 });
  if (sill) board(t, m, at(from - wide * 0.3, y0 + wide * 0.2), at(to + wide * 0.3, y0 + wide * 0.2), wide * 0.66, thick * 1.16, { ...opt, cut: 17 });
  return t;
}

/**
 * Daun pintu papan dengan dua ambang, palang miring, engsel besi panjang, dan gagang cincin. Engselnya di x = 0, daunnya ke +x, sisi
 * palangnya menghadap +z. Alas di y = 0.
 */
export function plankDoor(t: Toy, tones: T.Material[], iron: T.Material, o: { w: number; h: number; thick?: number; seed?: number }) {
  const { w, h, thick = 0.038, seed = 11 } = o, rnd = mulberry32(seed), n = Math.max(3, Math.round(w / 0.19)), pw = w / n;
  for (let i = 0; i < n; i++) board(t, tones[Math.floor(rnd() * tones.length)], [(i + 0.5) * pw, 0.012, 0], [(i + 0.5) * pw, h - rnd() * 0.006, 0], pw - 0.005, thick, { up: [0, 0, 1], cut: rnd() * 40 });
  const back = thick / 2 + 0.013, m = tones[0], low = h * 0.17, top = h * 0.83;
  for (const y of [low, top]) board(t, m, [0.03, y, back], [w - 0.03, y, back], 0.12, 0.026, { up: [0, 0, 1], cut: y * 9 });
  board(t, m, [0.09, low + 0.07, back], [w - 0.09, top - 0.07, back], 0.105, 0.024, { up: [0, 0, 1], cut: 5 });
  for (const s of [1, -1]) for (const y of [low, top]) {
    const z = s > 0 ? back + 0.016 : -thick / 2 - 0.003;
    t.box(iron, [w * 0.31, y, z], [w * 0.62, 0.034, 0.006], 0.002).ball(iron, [w * 0.63, y, z], [0.026, 0.03, 0.005], undefined, 12);
    for (let i = 0; i < 4; i++) t.ball(iron, [0.05 + i * w * 0.17, y, z + s * 0.004], [0.0085, 0.0085, 0.005], undefined, 8);
  }
  for (const y of [low, top]) t.rod(iron, [0, y - 0.045, 0], [0, y + 0.045, 0], 0.016, 0.016, 12);
  for (const s of [1, -1]) t.box(iron, [w - 0.075, h * 0.49, s * (thick / 2 + 0.004)], [0.05, 0.1, 0.008], 0.003).ring(iron, [w - 0.075, h * 0.49 - 0.03, s * (thick / 2 + 0.018)], 0.034, 0.0058);
  return t;
}
