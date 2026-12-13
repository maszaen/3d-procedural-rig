/** Tabel panjang busur untuk jalur yang mengikuti kontur, dalam meter.
 * Posisi bogie, geometri dan jarak bebas memakai garis tengah yang sama. */
type Point = { x: number; z: number };
type Knot = Point & { s: number };
type Bezier = [number, number, number, number, number, number];

export class RailCurve {
  private readonly points: Knot[];
  private readonly spans: { from: number; to: number; x: number; z: number; radius: number }[] = [];
  readonly length: number;

  constructor(start: Point, curves: Bezier[]) {
    const points = this.points = [{ ...start, s: 0 }];
    let last = points[0];
    for (const [bx, bz, cx, cz, dx, dz] of curves) {
      const a = last;
      const net = Math.hypot(bx - a.x, bz - a.z) + Math.hypot(cx - bx, cz - bz) + Math.hypot(dx - cx, dz - cz);
      const steps = Math.ceil(net / 0.2);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, u = 1 - t;
        const x = u ** 3 * a.x + 3 * u * u * t * bx + 3 * u * t * t * cx + t ** 3 * dx;
        const z = u ** 3 * a.z + 3 * u * u * t * bz + 3 * u * t * t * cz + t ** 3 * dz;
        last = { x, z, s: last.s + Math.hypot(x - last.x, z - last.z) };
        points.push(last);
      }
    }
    this.length = last.s;
    // Batas jarak dari awal tiap blok tidak melebihi panjang busurnya.
    for (let from = 0; from < points.length - 1; from += 128) {
      const to = Math.min(from + 128, points.length - 1);
      const { x, z, s } = points[from];
      this.spans.push({ from, to, x, z, radius: points[to].s - s });
    }
  }

  at(s: number): Point {
    let lo = 0, hi = this.points.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.points[mid].s < s) lo = mid;
      else hi = mid;
    }
    const a = this.points[lo], b = this.points[hi];
    const t = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s)));
    return { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) };
  }

  /** Proyeksi ke ruas-ruas terdekat, dibatasi jarak ke jalur lain. */
  distance(x: number, z: number, limit: number) {
    let best = limit * limit;
    for (const block of this.spans) {
      if ((x - block.x) ** 2 + (z - block.z) ** 2 > (limit + block.radius) ** 2) continue;
      const prev = best;
      for (let i = block.from; i < block.to; i++) {
        const a = this.points[i], b = this.points[i + 1];
        const dx = b.x - a.x, dz = b.z - a.z;
        const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
        best = Math.min(best, (a.x + dx * t - x) ** 2 + (a.z + dz * t - z) ** 2);
      }
      if (best < prev) limit = Math.sqrt(best);
    }
    return limit;
  }

  /** Titik paling utara pada tiap meter x untuk membentuk kaki pegunungan. */
  northernEdge(x0: number, x1: number, fallback: number) {
    const edge = new Float64Array(x1 - x0 + 1).fill(fallback);
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1], b = this.points[i];
      const x = Math.floor(a.x);
      if (x < x0 || x > x1 || b.x >= x) continue;
      const t = (x - a.x) / (b.x - a.x);
      edge[x - x0] = Math.min(edge[x - x0], a.z + (b.z - a.z) * t);
    }
    return (x: number) => {
      if (x <= x0) return fallback;
      const u = Math.min(x, x1) - x0, i = Math.floor(u);
      return edge[i] + (u - i) * (edge[Math.ceil(u)] - edge[i]);
    };
  }
}
