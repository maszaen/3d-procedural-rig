/** Susunan film akting: deret shot dengan panjangnya, kameranya, dan aktingnya. Geser panjang satu shot, sisanya ikut. Waktu dalam FRAME. */
import type { V3 } from './human';

/** Kunci kamera: frame di dalam shot, letak mata, titik yang dilihat, panjang lensa (mm). `via` = cara menuju kunci berikutnya. */
export interface CamKey { f: number; eye: V3; at: V3; mm?: number; via?: 'soft' | 'out' | 'line' | 'cut' }
export interface ShotOpts {
  cam: CamKey[];
  /** jeruji atau dinding di depan kamera ditampilkan */
  near?: boolean;
  /** f-stop: kecil = latar kabur */
  fstop?: number;
  shake?: number;
  /** hentakan kamera: [frame, besar] */
  jolts?: Array<[number, number]>;
}
export interface Shot extends ShotOpts { name: string; from: number; len: number }
type Clock = (n: number) => number;

export class Show {
  readonly shots: Shot[] = [];
  readonly marks = new Map<string, number>();
  private end = 0;
  get length() { return this.end; }

  /** Tambah shot sepanjang `len` frame. `act(f)`: `f(12)` = frame ke-12 shot ini di jam film. */
  shot(name: string, len: number, o: ShotOpts, act: (f: Clock) => void) {
    const from = this.end;
    this.shots.push({ name, from, len, ...o });
    this.end += len;
    act((n) => from + n);
    return this;
  }
  mark(name: string, t: number) { this.marks.set(name, t); return t; }
  at(name: string) {
    const t = this.marks.get(name);
    if (t === undefined) throw new Error(`Tanda "${name}" belum dibuat`);
    return t;
  }
  shotAt(t: number) {
    let s = this.shots[0];
    for (const q of this.shots) { if (q.from > t + 1e-6) break; s = q; }
    return s;
  }
  camera(t: number) {
    const s = this.shotAt(t), u = t - s.from, k = s.cam;
    let i = 0;
    while (i < k.length - 1 && k[i + 1].f <= u) i++;
    const a = k[i], b = k[Math.min(i + 1, k.length - 1)], span = Math.max(1e-6, b.f - a.f), x = Math.min(1, Math.max(0, (u - a.f) / span));
    const w = a === b ? 0 : a.via === 'line' ? x : a.via === 'out' ? 1 - (1 - x) ** 3 : a.via === 'cut' ? 0 : x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
    const mix = (p: V3, q: V3): V3 => [p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w, p[2] + (q[2] - p[2]) * w], mm = a.mm ?? 35;
    return { shot: s, eye: mix(a.eye, b.eye), at: mix(a.at, b.at), mm: mm + ((b.mm ?? mm) - mm) * w };
  }
}

/** Yang dibutuhkan panggung uji (`npm run akting`): susunan shot, titik nol set di dunia, dan pemeran tiap id aktor. */
export interface ActingStage { show: Show; origin: V3; cast: Record<string, string> }
export const stages = new Map<string, ActingStage>();
/** Dipanggil dari film set sesudah `registerFilmSet`, dengan id yang sama. */
export const registerStage = (id: string, stage: ActingStage) => stages.set(id, stage);
