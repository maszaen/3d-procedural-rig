/**
 * Letak di sepanjang jalur apa pun di atas tanah: setapak di hutan, birai yang menanjak, lantai gua yang luas. Cara pakainya sama dengan
 * `TubePath` untuk lorong: jarak dari pangkalnya, ke kiri, dan ke atas. Semua di ruang set.
 *
 *   const setapak = new WayPath([[172, 806], [150, 880], [148, 1006]], () => 0);
 *   travel(jack, f(0), setapak.way([10, 0], [60, 0]), { speed: 3.4, floor: setapak.floor });
 */
import * as T from 'three';
import type { Human } from './human';

const STEP = 0.25;
export class WayPath {
  readonly length: number;
  private x: number[] = []; private z: number[] = [];
  constructor(points: Array<[number, number]>, readonly floor: (x: number, z: number) => number) {
    const line = points.length > 2 ? new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal') : new T.LineCurve3(new T.Vector3(points[0][0], 0, points[0][1]), new T.Vector3(points[1][0], 0, points[1][1]));
    const long = line.getLength(), n = Math.max(2, Math.round(long / STEP)); (line as T.CatmullRomCurve3).arcLengthDivisions = Math.max(200, n);
    line.updateArcLengths(); for (const p of line.getSpacedPoints(n)) { this.x.push(p.x); this.z.push(p.z); }
    this.length = long;
  }
  private row(s: number) {
    const n = this.x.length - 1, k = (s / this.length) * n, i = Math.max(0, Math.min(n - 1, Math.floor(k))), u = k - i, mix = (a: number[], j: number, w: number) => a[j] + (a[j + 1] - a[j]) * w, a = Math.max(0, i - 2), b = Math.min(n, i + 3), l = Math.hypot(this.x[b] - this.x[a], this.z[b] - this.z[a]) || 1;
    return { x: mix(this.x, i, u), z: mix(this.z, i, u), tx: (this.x[b] - this.x[a]) / l, tz: (this.z[b] - this.z[a]) / l };
  }
  /** [x, z] sejauh `s` meter dari pangkalnya, `side` meter ke kiri orang yang berjalan. */
  spot = (s: number, side = 0): [number, number] => { const r = this.row(s); return [r.x + r.tz * side, r.z - r.tx * side]; };
  /** Titik setinggi `up` di atas tanah. */
  at = (s: number, side = 0, up = 0) => { const [x, z] = this.spot(s, side); return new T.Vector3(x, this.floor(x, z) + up, z); };
  way = (...list: Array<[number, number]>) => list.map(([s, side]) => this.spot(s, side));
  yaw = (s: number) => { const r = this.row(s); return (Math.atan2(r.tx, r.tz) * 180) / Math.PI; };
  /** Sejauh apa sebuah titik dari pangkal jalurnya. */
  where = (x: number, z: number) => { let best = 0, far = Infinity; for (let i = 0; i < this.x.length; i++) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < far) { far = d; best = i; } } const n = this.x.length - 1, i = Math.min(n - 1, best), r = this.row((best / n) * this.length); return { s: (best / n) * this.length + (x - this.x[best]) * r.tx + (z - this.z[best]) * r.tz, side: (x - this.x[best]) * r.tz - (z - this.z[best]) * r.tx, i }; };
  along = (h: Human, t: number) => { const q = h.lastFrame(t); return q ? this.where(q.pelvis.x, q.pelvis.z).s : this.where(h.get('x', t), h.get('z', t)).s; };
}
