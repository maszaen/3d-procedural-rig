/**
 * Letak di dalam lorong gua (`CaveTube`) menurut jarak dari mulutnya: di mana orang berdiri, jalurnya untuk `travel`, tinggi lantainya, dan
 * titik di dindingnya untuk tangan yang meraba. Semua di ruang set.
 *
 *   const gua = new TubePath(deepFalls);
 *   travel(jack, f(0), gua.way([4, 0], [12, 0.8], [20, -0.4]), { speed: 3.2, floor: gua.floor });
 *   feelWall(jack, 'L', f(20), f(80), (t) => gua.wall(gua.along(jack, t) + 0.35, 'L', 1.15));
 */
import * as T from 'three';
import type { CaveTube } from '../caveTube';
import type { Human, V3 } from './human';

export class TubePath {
  constructor(readonly tube: CaveTube, private zero: V3 = [0, 0, 0]) {}
  private row(s: number) {
    const { rows } = this.tube, k = Math.max(0, Math.min(rows.length - 1.001, (s / this.tube.length) * (rows.length - 1))), i = Math.floor(k), u = k - i, a = rows[i], b = rows[i + 1], mix = (p: 'x' | 'z' | 'rx' | 'rz' | 'tx' | 'tz' | 'half' | 'y') => a[p] + (b[p] - a[p]) * u;
    return { x: mix('x'), z: mix('z'), rx: mix('rx'), rz: mix('rz'), tx: mix('tx'), tz: mix('tz'), half: mix('half'), y: mix('y') };
  }
  /** [x, z] sejauh `s` meter dari mulutnya, `side` meter ke kiri orang yang masuk. */
  spot = (s: number, side = 0): [number, number] => { const r = this.row(s); return [r.x + r.rx * side - this.zero[0], r.z + r.rz * side - this.zero[2]]; };
  /** Tinggi lantainya. Di luar lorongnya: lantai mulutnya. */
  floor = (x: number, z: number) => (this.tube.floorAt(x + this.zero[0], z + this.zero[2]) ?? this.tube.rows[0].y) - this.zero[1];
  /** Titik setinggi `up` di atas lantai. */
  at = (s: number, side = 0, up = 0) => { const [x, z] = this.spot(s, side); return new T.Vector3(x, this.floor(x, z) + up, z); };
  /** Jalur dari titik-titik [jarak, ke kiri]. */
  way = (...list: Array<[number, number]>) => list.map(([s, side]) => this.spot(s, side));
  /** Hadap orang yang berjalan masuk, derajat. */
  yaw = (s: number) => { const r = this.row(s); return (Math.atan2(r.tx, r.tz) * 180) / Math.PI; };
  /** Sejauh apa sebuah titik dari mulutnya, dan ke samping. */
  where = (x: number, z: number) => { const s = this.tube.distanceAt(x + this.zero[0], z + this.zero[2]) ?? this.nearest(x + this.zero[0], z + this.zero[2]), r = this.row(s); return { s, side: (x + this.zero[0] - r.x) * r.rx + (z + this.zero[2] - r.z) * r.rz }; };
  /** Di luar penampangnya, misalnya tepat di jahitan kedua ujungnya: diukur dari garis tengah yang terdekat. */
  private nearest(x: number, z: number) { const { rows } = this.tube; let best = rows[0], far = Infinity; for (const r of rows) { const d = (r.x - x) ** 2 + (r.z - z) ** 2; if (d < far) { far = d; best = r; } } return Math.max(0, Math.min(this.tube.length, best.s + (x - best.x) * best.tx + (z - best.z) * best.tz)); }
  /** Sejauh apa orang ini dari mulutnya sekarang. */
  along = (h: Human, t: number) => { const q = h.lastFrame(t); return q ? this.where(q.pelvis.x, q.pelvis.z).s : this.where(h.get('x', t), h.get('z', t)).s; };
  /**
   * Sejauh apa dindingnya dari tengah lorong, meter, setinggi `up` di atas pijakan orang yang berdiri `foot` meter dari tengahnya. Lantainya
   * naik ke tepi, jadi yang berjalan di dekat dinding meraba lebih tinggi.
   */
  wide = (s: number, side: 'L' | 'R', up: number, foot = 0) => {
    const r = this.row(s), sd = side === 'L' ? 1 : -1, spot = (d: number) => [r.x + r.rx * d * sd, r.z + r.rz * d * sd] as const, y = (this.tube.floorAt(...spot(foot)) ?? r.y) + up; let far = foot;
    for (let d = foot + 0.02; d < r.half * 0.998; d += 0.02) { const high = this.tube.roofAt(...spot(d)), low = this.tube.floorAt(...spot(d)); if (high === undefined || low === undefined || high < y || low > y) break; far = d; }
    return far;
  };
  /** Titik di dindingnya, `gap` meter di depan batunya. */
  wall = (s: number, side: 'L' | 'R', up: number, gap = 0, foot = 0) => { const r = this.row(s), sd = side === 'L' ? 1 : -1, d = this.wide(s, side, up, foot) - gap, y = this.tube.floorAt(r.x + r.rx * foot * sd, r.z + r.rz * foot * sd) ?? r.y; return new T.Vector3(r.x + r.rx * d * sd - this.zero[0], y + up - this.zero[1], r.z + r.rz * d * sd - this.zero[2]); };
  /** Berjalan menyusuri dinding: sejauh apa dari tengah lorong supaya dindingnya `reach` meter di sampingnya setinggi `up`. */
  beside = (s: number, side: 'L' | 'R', reach: number, up = 1.2) => { const { half } = this.row(s); for (let d = half * 0.96; d > 0; d -= 0.03) if (this.wide(s, side, up, d) - d >= reach) return d; return 0; };
}
