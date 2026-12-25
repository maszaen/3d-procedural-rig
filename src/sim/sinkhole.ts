/**
 * Lubang runtuhan (luweng, doline): sumur batu terbuka ke langit dengan birai melingkar di dindingnya, jadi orang bisa naik
 * sendiri dari dasar ke permukaan. Bentuk yang sama dipakai mesh dan pijakan.
 *
 * Sudut dihitung derajat dari +x ke +z. `from` = kaki birai di dasar, `sweep` = sejauh apa ia berputar sampai ke bibir
 * (negatif = berlawanan arah). `door` = setengah lebar pintu lorong di sudut 0, setinggi `doorHigh`.
 */
import type { Point } from './caveTube';

export interface SinkholeSpec {
  x: number;
  z: number;
  /** Jari-jari bibir. */
  r: number;
  /** Tinggi dasarnya. */
  y: number;
  /** Lebar birai. */
  ledge: number;
  from: number;
  sweep: number;
  door: number;
  doorHigh: number;
  seed: number;
}
const { sin, cos, abs, min, max, hypot, atan2, PI } = Math;
const RAD = PI / 180;
const smooth = (t: number) => {
  const a = max(0, min(1, t));
  return a * a * (3 - 2 * a);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Bibir tanah membulat sejauh ini dari tepi lubang. */
const BROW = 2.2;
/** Birai menipis habis sepanjang sekian derajat di kedua ujungnya. */
const TAPER = 20;

export class Sinkhole {
  readonly x: number;
  readonly z: number;
  readonly r: number;
  readonly y: number;
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
  constructor(readonly spec: SinkholeSpec) {
    this.x = spec.x; this.z = spec.z; this.r = spec.r; this.y = spec.y;
    const pad = Math.ceil((spec.r + 7) / 2) * 2;
    this.x0 = spec.x - pad; this.x1 = spec.x + pad; this.z0 = spec.z - pad; this.z1 = spec.z + pad;
  }

  /** Jari-jari bibir di sudut a. Di sekitar pintu bulat sempurna supaya jahitannya rapat. */
  rim(a: number) {
    const t = a * RAD, wild = smooth((abs(turn(a)) - this.spec.door - 2) / 24), s = this.spec.seed;
    return this.r + wild * (1.5 * sin(2 * t + 0.6 + s) + 0.9 * sin(5 * t + s * 2) + 0.45 * sin(11 * t + 1 + s));
  }
  /** Birai di sudut a: lebarnya, tingginya, dan bagian putaran yang sudah ditempuh (0 kaki, 1 bibir). */
  ramp(a: number) {
    const { from, sweep, ledge, door, doorHigh } = this.spec, dir = Math.sign(sweep), way = abs(sweep);
    // Sudut dari kaki birai searah naiknya, 0..360.
    let d = (((a - from) * dir) % 360 + 360) % 360;
    const over = d - way, before = d - 360;
    const width = d <= way ? ledge : ledge * max(smooth(1 - over / TAPER), smooth(1 + before / TAPER));
    let y: number;
    if (d <= way) y = mix(this.y, 0, d / way);
    else {
      // Ruas tanpa birai: garis tengahnya turun dari bibir, mendatar setinggi pintu, lalu turun ke dasar.
      // Turunnya baru setelah birainya habis menipis, jadi pangkalnya tetap serambi datar.
      const gap = 360 - way, top = this.y + doorHigh, l = (gap - 2 * door) / 2;
      y = over < l ? mix(0, top, smooth((over - TAPER) / (l - TAPER))) : over < l + 2 * door ? top : mix(top, this.y, smooth((over - l - 2 * door) / (l - TAPER)));
    }
    d = max(0, min(1, d / way));
    return { width, y, t: d, on: width > 0.01 };
  }
  /** Dasar: tanah lapang, tumpukan runtuhan di sisi barat, cekungan air di tengah. */
  bottom(r: number, a: number) {
    const t = a * RAD, x = r * cos(t), z = r * sin(t), s = this.spec.seed;
    const heap = 2.1 * Math.exp(-(((x + 7) / 5) ** 2) - (((z + 5) / 4.4) ** 2)), pool = -0.55 * Math.exp(-(((x + 1.5) / 3.6) ** 2) - (((z - 4) / 3) ** 2));
    return this.y + (heap + pool + 0.1 * sin(x * 0.9 + s) * cos(z * 0.8) + 0.05 * sin(x * 2.3 + z * 1.7)) * smooth((this.r - 1 - r) / 4);
  }
  polar(x: number, z: number) {
    return { r: hypot(x - this.x, z - this.z), a: atan2(z - this.z, x - this.x) / RAD };
  }
  inside(x: number, z: number, more = 0) {
    const { r, a } = this.polar(x, z);
    return r < this.rim(a) + more;
  }
  height(x: number, z: number) {
    const { r, a } = this.polar(x, z), rim = this.rim(a);
    if (r >= rim) return -0.32 * (1 - smooth((r - rim) / BROW));
    const { width, y } = this.ramp(a), inner = rim - width;
    if (width > 0.3 && r > inner) return min(-0.02, y - 0.12 * sin(((r - inner) / width) * PI) + 0.05 * sin(a * 0.9 + r));
    return this.bottom(r, a);
  }
  /** Tempat keluar di bibir, `out` meter dari tepi, menghadap menjauh dari lubang. */
  exit(out = 3) {
    const a = this.spec.from + this.spec.sweep, r = this.rim(a) + out, x = this.x + r * cos(a * RAD), z = this.z + r * sin(a * RAD);
    return { x, z, y: 0, headingDeg: 90 - a };
  }
  /** Bingkai pintu lorong, dari sudut kecil ke sudut besar: ambang dan bingkai atasnya. */
  doorway(parts = 6) {
    const { door, doorHigh } = this.spec, at = (a: number, y: number): Point => [this.x + this.r * cos(a * RAD), y, this.z + this.r * sin(a * RAD)];
    const arc = Array.from({ length: parts + 1 }, (_, i) => -door + (2 * door * i) / parts);
    return { sill: arc.map((a) => at(a, this.y)), frame: [at(-door, this.y), ...arc.map((a) => at(a, this.y + doorHigh)), at(door, this.y)] };
  }
  /** Dinding padat: bibir di permukaan, dinding di atas dan di bawah birai, dan batu di tepi dalam birai. */
  walls(solid: (x: number, z: number, w: number, d: number, yaw: number, y: [number, number]) => void) {
    const { door, from, sweep } = this.spec, step = 6, end = from + sweep;
    const seg = (a: number, r: number, thick: number, y: [number, number]) => {
      const m = (a + step / 2) * RAD;
      solid(this.x + r * cos(m), this.z + r * sin(m), 2 * r * sin((step / 2) * RAD) + 0.35, thick, -m - PI / 2, y);
    };
    for (let a = 0; a < 360; a += step) {
      const m = a + step / 2, rim = this.rim(m), { width, y } = this.ramp(m), gap = abs(turn(m)) < door, gate = abs(turn(m - end)) < 13;
      // Permukaan: orang tidak jatuh ke lubang, kecuali lewat pangkal birai.
      if (!gate) seg(a, rim + 0.75, 0.9, [-0.6, 2]);
      if (width > 0.6) {
        if (!gate) seg(a, rim + 0.2, 0.9, [y - 1, -0.7]);
        if (y > this.y + 0.6) seg(a, rim - width - 0.1, 0.5, [y - 0.5, y + 1.05]);
        if (y > this.y + 2.2) seg(a, rim - width + 0.45, 0.9, [this.y - 2, y - 1]);
      } else if (!gap) seg(a, rim + 0.3, 0.9, [this.y - 2, -0.7]);
    }
  }
}
/** Sudut dibawa ke -180..180. */
export const turn = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
