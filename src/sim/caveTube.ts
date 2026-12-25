/**
 * Lorong gua menurut garis tengah tiga dimensi: berbelok, turun, naik, melebar jadi ruang, lalu menyempit lagi.
 *
 * Penampangnya selalu tegak lurus garis tengah. Lantai dan atap yang sama dipakai mesh, pijakan kaki, kamera, dan pencarian
 * jalan, jadi yang terlihat = yang dipijak. Ujungnya bisa dijahit ke lubang di dinding gua lain (`sew`).
 * Dipakai peta mana pun: tulis titik-titiknya, daftarkan `layer()` ke `terrain.caves`, gambar lewat `caveRock.ts`.
 */
import type { CaveLayer } from './terrain';

export interface Station {
  x: number;
  z: number;
  /** Tinggi lantai. */
  y: number;
  /** Setengah lebar. */
  half: number;
  /** Tinggi atap di tengah. */
  high: number;
}
export type Point = [x: number, y: number, z: number];

export interface TubeRow {
  /** Jarak dari awal lorong (m). */
  s: number;
  x: number;
  y: number;
  z: number;
  /** Arah jalan dan arah melintang (satuan). Melintang positif = kiri orang yang berjalan. */
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  half: number;
  high: number;
  floor: Float32Array;
  roof: Float32Array;
  /** Letak mesh yang digeser supaya pas dengan jahitan. Kosong = lurus menurut penampangnya. */
  sewn?: { floor: Point[]; roof: Point[] };
}

const { sin, cos, abs, min, max, hypot, floor: down, PI } = Math;
export const smooth = (t: number) => {
  const a = max(0, min(1, t));
  return a * a * (3 - 2 * a);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const CELL = 6;
const cellKey = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768);

/** Titik di kurva Catmull-Rom sentripetal antara b dan c. Sentripetal tidak pernah melingkar di tikungan rapat. */
function curve(a: Station, b: Station, c: Station, d: Station, t: number): [number, number] {
  const gap = (p: Station, q: Station) => max(1e-4, hypot(p.x - q.x, p.z - q.z) ** 0.5);
  const t1 = gap(a, b), t2 = t1 + gap(b, c), t3 = t2 + gap(c, d), u = mix(t1, t2, t);
  const axis = (k: 'x' | 'z') => {
    const p = ((t1 - u) * a[k] + u * b[k]) / t1, q = ((t2 - u) * b[k] + (u - t1) * c[k]) / (t2 - t1), r = ((t3 - u) * c[k] + (u - t2) * d[k]) / (t3 - t2);
    const m = ((t2 - u) * p + u * q) / t2, n = ((t3 - u) * q + (u - t1) * r) / (t3 - t1);
    return ((t2 - u) * m + (u - t1) * n) / (t2 - t1);
  };
  return [axis('x'), axis('z')];
}

export interface TubeOptions {
  seed: number;
  /** Jarak antar penampang (m). */
  step?: number;
  cols?: number;
  /** Panjang satu undakan alami: bagian landai lalu bagian curam. */
  bench?: number;
  /** 0 = turunan rata, 0.5 = undakan terasa. */
  steps?: number;
  /** Sejauh ini dari tiap ujung batunya halus supaya pas dengan jahitan. */
  calm?: [number, number];
}

export class CaveTube {
  readonly rows: TubeRow[] = [];
  readonly cols: number;
  readonly length: number;
  readonly box = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity };
  private cells = new Map<number, number[]>();

  constructor(readonly id: string, stations: Station[], opts: TubeOptions) {
    const cols = (this.cols = opts.cols ?? 20), step = opts.step ?? 1.6, seed = opts.seed;
    // 1) garis tengah rapat beserta jarak tempuhnya
    const line: Array<{ x: number; z: number; s: number }> = [], at: number[] = [];
    let s = 0;
    for (let i = 0; i < stations.length - 1; i++) {
      const b = stations[i], c = stations[i + 1];
      const a = stations[i - 1] ?? { ...b, x: 2 * b.x - c.x, z: 2 * b.z - c.z }, d = stations[i + 2] ?? { ...c, x: 2 * c.x - b.x, z: 2 * c.z - b.z };
      at.push(s);
      for (let k = i ? 1 : 0; k <= 40; k++) {
        const [x, z] = curve(a, b, c, d, k / 40), p = line[line.length - 1];
        if (p) s += hypot(x - p.x, z - p.z);
        line.push({ x, z, s });
      }
    }
    at.push(s);
    this.length = s;
    const n = Math.round(s / step), calm = opts.calm ?? [0, 0];
    const benches = max(1, Math.round(s / (opts.bench ?? 26))), wave = s / benches, amp = opts.steps ?? 0.4;
    let j = 0;
    const point = (d: number) => {
      const want = max(0, min(s, d));
      while (j < line.length - 2 && line[j + 1].s < want) j++;
      while (j > 0 && line[j].s > want) j--;
      const a = line[j], b = line[j + 1], t = (want - a.s) / max(1e-9, b.s - a.s);
      return { x: mix(a.x, b.x, t), z: mix(a.z, b.z, t) };
    };
    /** Nilai stasiun di jarak d. `even` = lurus (lantai), selain itu melengkung halus (lebar dan tinggi). */
    const value = (key: 'y' | 'half' | 'high', d: number, even = false) => {
      let i = 0;
      while (i < at.length - 2 && at[i + 1] < d) i++;
      const t = (d - at[i]) / max(1e-9, at[i + 1] - at[i]);
      return mix(stations[i][key], stations[i + 1][key], even ? max(0, min(1, t)) : smooth(t));
    };
    // 2) penampang
    for (let k = 0; k <= n; k++) {
      const d = (s * k) / n, p = point(d), q0 = point(d - 0.6), q1 = point(d + 0.6), l = hypot(q1.x - q0.x, q1.z - q0.z);
      const tx = (q1.x - q0.x) / l, tz = (q1.z - q0.z) / l, rx = tz, rz = -tx;
      const warp = smooth((d - calm[0]) / 9) * smooth((s - calm[1] - d) / 9);
      const half = value('half', d) * (1 + warp * (0.11 * sin(d / 7.3 + seed) + 0.05 * cos(d / 3.1 + seed * 2)));
      const high = value('high', d) * (1 + warp * (0.12 * sin(d / 9.7 + seed * 3) + 0.05 * sin(d / 2.9 + seed)));
      // Undakan: jarak semu maju mundur di sekitar jarak sebenarnya, jadi landai dan curam berganti tanpa mengubah kedua ujungnya.
      const y = value('y', d + ((amp * wave) / (2 * PI)) * sin((2 * PI * d) / wave), true);
      const floor = new Float32Array(cols + 1), roof = new Float32Array(cols + 1);
      for (let i = 0; i <= cols; i++) {
        const u = (2 * i) / cols - 1, px = p.x + rx * u * half, pz = p.z + rz * u * half;
        const edge = smooth((abs(u) - 0.58) / 0.42), rock = sin(px * 0.56 + pz * 0.23 + seed) + 0.6 * cos(px * 0.96 - pz * 0.47);
        const rill = 0.05 * sin(pz * 0.36 + px * 0.24) + 0.035 * cos(px * 0.72 - pz * 0.24);
        floor[i] = y + warp * (rill + 0.13 * rock * smooth(abs(u) * 2.2)) + edge * (min(1.5, half * 0.2) + warp * 0.32 * rock);
        const arch = Math.pow(max(0, 1 - u * u), 0.52);
        const folds = 0.1 * sin(5 * u + d * 0.21 + seed) + 0.05 * cos(px * 0.63 + pz * 0.52) + 0.045 * sin(px * 1.18 - pz * 0.74) + 0.035 * cos(px * 0.31 + pz * 1.34);
        roof[i] = floor[i] + arch * (y - floor[i] + high * (1 + warp * folds));
      }
      this.rows.push({ s: d, x: p.x, y, z: p.z, tx, tz, rx, rz, half, high, floor, roof });
    }
    this.index();
  }

  /** Letak kolom i di penampang k. */
  at(k: number, i: number): { x: number; z: number } {
    const r = this.rows[k], u = (2 * i) / this.cols - 1;
    return { x: r.x + r.rx * u * r.half, z: r.z + r.rz * u * r.half };
  }

  /**
   * Jahit satu ujung lorong ke sebuah lubang: titik lantai dan titik atap dari u = -1 ke u = +1, masing-masing `cols + 1`.
   * Bentuknya berubah perlahan sepanjang `rows` penampang terakhir, jadi tidak ada celah dan tidak ada bibir kaku.
   */
  sew(end: 'start' | 'finish', hole: { floor: Point[]; roof: Point[] }, count = 5) {
    const last = end === 'start' ? 0 : this.rows.length - 1, dir = end === 'start' ? 1 : -1, own = this.rows[last];
    const base = (r: TubeRow, i: number, key: 'floor' | 'roof'): Point => {
      const u = (2 * i) / this.cols - 1;
      return [r.x + r.rx * u * r.half, r[key][i], r.z + r.rz * u * r.half];
    };
    const shift = (key: 'floor' | 'roof') => hole[key].map((p, i) => {
      const q = base(own, i, key);
      return [p[0] - q[0], p[1] - q[1], p[2] - q[2]] as Point;
    });
    const df = shift('floor'), dr = shift('roof');
    for (let c = 0; c < count; c++) {
      const r = this.rows[last + dir * c], w = smooth(1 - c / count);
      const move = (key: 'floor' | 'roof', delta: Point[]) => delta.map((d, i) => {
        const q = base(r, i, key);
        return [q[0] + d[0] * w, q[1] + d[1] * w, q[2] + d[2] * w] as Point;
      });
      r.sewn = { floor: move('floor', df), roof: move('roof', dr) };
      for (let i = 0; i <= this.cols; i++) {
        r.floor[i] = r.sewn.floor[i][1];
        r.roof[i] = r.sewn.roof[i][1];
      }
    }
  }

  private index() {
    for (let k = 0; k < this.rows.length; k++) {
      const a = this.rows[k], b = this.rows[min(k + 1, this.rows.length - 1)];
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const r of [a, b]) for (const u of [-1, 1]) {
        const x = r.x + r.rx * u * r.half, z = r.z + r.rz * u * r.half;
        x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z);
      }
      const box = this.box;
      box.x0 = min(box.x0, x0); box.x1 = max(box.x1, x1); box.z0 = min(box.z0, z0); box.z1 = max(box.z1, z1);
      for (let i = 0; i <= this.cols; i++) {
        box.y0 = min(box.y0, a.floor[i]);
        box.y1 = max(box.y1, a.roof[i]);
      }
      if (a === b) continue;
      for (let i = down(x0 / CELL); i <= down(x1 / CELL); i++) for (let j = down(z0 / CELL); j <= down(z1 / CELL); j++) {
        const key = cellKey(i, j), list = this.cells.get(key);
        if (list) list.push(k);
        else this.cells.set(key, [k]);
      }
    }
  }

  /** Penampang k, bagian t menuju penampang berikutnya, dan letak melintang u (-1..1) dari sebuah titik. */
  find(x: number, z: number): { k: number; t: number; u: number } | undefined {
    const list = this.cells.get(cellKey(down(x / CELL), down(z / CELL)));
    if (!list) return undefined;
    for (const k of list) {
      const a = this.rows[k], b = this.rows[k + 1];
      const before = (x - a.x) * a.tx + (z - a.z) * a.tz, after = (x - b.x) * b.tx + (z - b.z) * b.tz;
      if (before < -1e-7 || after > 1e-7) continue;
      let t = before / max(1e-9, before - after), u = 0;
      const ax = a.rx * a.half, az = a.rz * a.half, bx = b.rx * b.half, bz = b.rz * b.half;
      for (let n = 0; n < 4; n++) {
        const vx = mix(ax, bx, t), vz = mix(az, bz, t), ex = x - mix(a.x, b.x, t), ez = z - mix(a.z, b.z, t);
        u = (ex * vx + ez * vz) / (vx * vx + vz * vz);
        const gx = b.x - a.x + u * (bx - ax), gz = b.z - a.z + u * (bz - az);
        t = max(0, min(1, t + ((ex - u * vx) * gx + (ez - u * vz) * gz) / (gx * gx + gz * gz)));
      }
      if (abs(u) <= 1 + 1e-6) return { k, t, u: max(-1, min(1, u)) };
    }
    return undefined;
  }

  /** Tinggi memakai segitiga yang sama dengan mesh-nya. */
  private height(at: { k: number; t: number; u: number }, key: 'floor' | 'roof') {
    const p = ((at.u + 1) / 2) * this.cols, i = min(this.cols - 1, down(p)), f = p - i, { t } = at;
    const near = this.rows[at.k][key], far = this.rows[at.k + 1][key], a = near[i], b = near[i + 1], c = far[i], d = far[i + 1];
    return t >= f ? a + t * (c - a) + f * (d - c) : a + f * (b - a) + t * (d - b);
  }
  floorAt(x: number, z: number) {
    const at = this.find(x, z);
    return at && this.height(at, 'floor');
  }
  roofAt(x: number, z: number) {
    const at = this.find(x, z);
    return at && this.height(at, 'roof');
  }
  /** Titik di tengah lorong pada jarak d dari awal, beserta arah jalannya (derajat). */
  middle(d: number) {
    const r = this.rows[max(0, min(this.rows.length - 1, Math.round((d / this.length) * (this.rows.length - 1))))];
    return { x: r.x, z: r.z, y: this.floorAt(r.x, r.z) ?? r.y, headingDeg: (Math.atan2(r.tx, r.tz) * 180) / PI };
  }
  /** Seberapa jauh dari awal sebuah titik di dalam lorong ini. */
  distanceAt(x: number, z: number) {
    const at = this.find(x, z);
    return at && mix(this.rows[at.k].s, this.rows[at.k + 1].s, at.t);
  }
  layer(): CaveLayer {
    const { x0, z0, x1, z1, y0, y1 } = this.box;
    return {
      id: this.id, x0, z0, x1, z1, y0, y1,
      height: (x, z) => this.floorAt(x, z), ceiling: (x, z) => this.roofAt(x, z),
    };
  }
}
