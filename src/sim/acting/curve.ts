/**
 * Kurva akting kartun. Satu saluran (tinggi pinggul, angguk kepala, letak tangan, ...) adalah deret langkah: tiap pose baru
 * menambahkan satu langkah dari nilai lama ke nilai baru, jadi pose yang datang sebelum pose lama tenang tetap menyambung
 * tanpa patah. Semua fungsi dari waktu, aman digeser maju mundur. Waktu dalam FRAME (24 per detik).
 */

/**
 * Cara sampai ke pose baru dalam `d` frame:
 *  snap = cepat, lewat sedikit, lalu tenang (bawaan) · pop = lewatnya banyak · flop = lentur, bergoyang lama
 *  soft = halus di dua ujung · slam = makin kencang lalu berhenti mendadak (benturan) · wind = ancang-ancang mundur dulu
 *  line = rata · cut = langsung
 */
export type Snap = 'snap' | 'pop' | 'flop' | 'soft' | 'slam' | 'wind' | 'line' | 'cut';

const spring = (zeta: number) => {
  const root = Math.sqrt(1 - zeta * zeta), wd = Math.PI - Math.acos(zeta), decay = (wd / root) * zeta, side = zeta / root;
  return (u: number) => 1 - Math.exp(-decay * u) * (Math.cos(wd * u) + side * Math.sin(wd * u));
};
const SNAP = spring(0.6), POP = spring(0.4), FLOP = spring(0.24), WIND = 0.36, BACK = 0.16;

/** Dari 0 (u = 0) ke 1. u = 1 tepat saat pose pertama kali tercapai. */
export function reach(kind: Snap, u: number): number {
  if (u <= 0) return 0;
  switch (kind) {
    case 'cut': return 1;
    case 'line': return Math.min(1, u);
    case 'soft': return u >= 1 ? 1 : u * u * u * (u * (u * 6 - 15) + 10);
    case 'slam': return u >= 1 ? 1 : u ** 2.3;
    case 'pop': return POP(u);
    case 'flop': return FLOP(u);
    case 'wind': return u < WIND ? -BACK * Math.sin((u / WIND) * (Math.PI / 2)) : -BACK + (1 + BACK) * SNAP((u - WIND) / (1 - WIND));
    default: return SNAP(u);
  }
}
/** Berapa kali `d` sampai benar-benar diam. */
const REST: Record<Snap, number> = { snap: 4.2, pop: 8, flop: 14, soft: 1, slam: 1, wind: 3.4, line: 1, cut: 0 };

interface Step { t: number; d: number; to: number; kind: Snap; by: number; sum: number; calm: number }
interface Kick { t: number; amp: number; hz: number; fade: number }
interface Buzz { t0: number; t1: number; amp: number; hz: number; seed: number }

export class Channel {
  private steps: Step[] = [];
  private kicks: Kick[] = [];
  private buzzes: Buzz[] = [];
  private ready = false;
  constructor(readonly base: number) {}

  /** Mulai bergerak ke `to` pada frame `t`, sampai dalam `d` frame. */
  to(t: number, to: number, d: number, kind: Snap) {
    this.steps.push({ t, d: Math.max(0.01, d), to, kind, by: 0, sum: 0, calm: 0 });
    this.ready = false;
  }
  /** Hentakan yang memudar: `amp` di puncak pertama, `hz` ayunan per detik, `fade` frame sampai tinggal sepertiga. */
  kick(t: number, amp: number, hz = 6, fade = 5) {
    this.kicks.push({ t, amp, hz, fade });
  }
  /** Gemetar dari t0 sampai t1. */
  buzz(t0: number, t1: number, amp: number, hz = 11, seed = 0) {
    this.buzzes.push({ t0, t1, amp, hz, seed });
  }
  private settle() {
    this.steps.sort((a, b) => a.t - b.t);
    let from = this.base, calm = -1e9;
    for (const s of this.steps) {
      s.by = s.to - from;
      from = s.sum = s.to;
      s.calm = calm = Math.max(calm, s.t + s.d * REST[s.kind]);
    }
    this.kicks.sort((a, b) => a.t - b.t);
    this.ready = true;
  }
  /** Pose yang sedang dituju pada frame `t` (tanpa ayunan). */
  goal(t: number) {
    if (!this.ready) this.settle();
    let v = this.base;
    for (const s of this.steps) { if (s.t > t) break; v = s.to; }
    return v;
  }
  at(t: number): number {
    if (!this.ready) this.settle();
    const { steps } = this;
    let lo = 0, hi = steps.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (steps[m].t <= t) lo = m + 1; else hi = m; }
    let v = this.base;
    let live = 0;
    for (let i = lo - 1; i >= 0; i--) {
      const s = steps[i];
      if (s.calm <= t) { v = s.sum; break; }
      live += s.by * reach(s.kind, (t - s.t) / s.d);
    }
    v += live;
    for (const k of this.kicks) {
      const a = t - k.t;
      if (a < 0) break;
      if (a < k.fade * 6) v += k.amp * Math.exp(-a / k.fade) * Math.sin((a / 24) * k.hz * Math.PI * 2) * 1.35;
    }
    for (const b of this.buzzes) {
      if (t < b.t0 || t > b.t1) continue;
      const edge = Math.min(1, (t - b.t0) / 2, (b.t1 - t) / 2), a = (t / 24) * b.hz * Math.PI * 2;
      v += b.amp * Math.max(0, edge) * (0.7 * Math.sin(a + b.seed) + 0.42 * Math.sin(a * 1.63 + b.seed * 2.1));
    }
    return v;
  }
}

/** Sekumpulan saluran bernama dengan nilai dasar masing-masing. */
export class Channels<K extends string> {
  readonly ch = {} as Record<K, Channel>;
  constructor(base: Record<K, number>) {
    for (const k of Object.keys(base) as K[]) this.ch[k] = new Channel(base[k]);
  }
  to(t: number, pose: Partial<Record<K, number>>, d: number, kind: Snap) {
    for (const k of Object.keys(pose) as K[]) {
      const v = pose[k];
      if (v !== undefined) (this.ch[k] ?? missing(k)).to(t, v, d, kind);
    }
  }
}
function missing(k: string): never {
  throw new Error(`Saluran akting "${k}" tidak ada`);
}
