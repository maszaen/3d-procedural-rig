/**
 * Susunan film akting: deret shot dengan panjangnya, kameranya, dan aktingnya. Geser panjang satu shot, sisanya ikut.
 *
 * Dua jam: akting ditulis dalam FRAME AKTING, gambar dan suara berjalan dalam FRAME FILM (24 per detik). `pace` = berapa
 * frame film untuk satu frame akting. Mengubah tempo film cukup lewat angka itu, tidak ada pose yang perlu ditulis ulang.
 * `film(t)` dan `script(T)` memindahkan waktu dari satu jam ke jam lainnya.
 */
import type { Vector3 } from 'three';
import type { Solid } from './anatomy';
import type { Human, V3 } from './human';

/** Titik yang ditatap kamera atau letaknya: tetap, atau mengikuti benda. `still` = dihitung dari letak pemain, tapi tidak bergerak. */
export type Aim = V3 | (((t: number) => V3 | Vector3) & { still?: boolean });
/**
 * Kunci kamera: frame di dalam shot, letak mata, titik yang dilihat, panjang lensa (mm). Yang tidak ditulis = sama dengan
 * kunci sebelumnya, jadi `{ f: 40, at: … }` murni memutar kamera di tempatnya. `via` = cara menuju kunci berikutnya.
 * `add` = sekian frame akting sesudah `f`, untuk kunci di tengah sebuah jeda. `focus` = yang tajam, kalau bukan titik yang dilihat.
 */
export interface CamKey { f: number; add?: number; eye?: Aim; at?: Aim; mm?: number; via?: 'soft' | 'out' | 'line' | 'cut'; focus?: Aim }
/** Satu sudut kamera di dalam sebuah adegan, mulai frame `f` adegan itu. Aktingnya jalan terus, hanya kameranya yang dipotong. */
export interface Setup { f: number; name?: string; cam: CamKey[]; fstop?: number; shake?: number; jolts?: Array<[number, number]> }
export interface ShotOpts {
  cam?: CamKey[];
  /** Satu adegan dari beberapa sudut kamera, seperti syuting film: aktingnya ditulis sekali, gambarnya dipotong di frame-frame ini. Yang pertama mulai di 0. */
  setups?: Setup[];
  /** kameranya melanjutkan shot sebelumnya tanpa potongan: satu pengambilan gambar panjang */
  join?: boolean;
  /** frame film per frame akting di shot ini */
  pace?: number;
  /** jeda yang disisipkan: [frame shot, detik film]. Kejadian sesudahnya mundur, gerak yang berulang jalan terus */
  wait?: Array<[number, number]>;
  /** bagian yang dilambatkan atau dipercepat: [dari, sampai, kali] */
  tempo?: Array<[number, number, number]>;
  /** f-stop: kecil = latar kabur */
  fstop?: number;
  shake?: number;
  /** hentakan kamera: [frame, besar] */
  jolts?: Array<[number, number]>;
}
/** `f(n)` = frame ke-n shot ini di jam akting, jeda sudah dihitung. */
export type Clock = (n: number) => number;
export interface Shot extends ShotOpts { name: string; from: number; len: number; f: Clock; film0: number; filmLen: number; take: number; pace: number }
export interface TakeKey { t: number; eye: Aim; at: Aim; mm: number; via: 'soft' | 'out' | 'line' | 'cut'; focus?: Aim }
/** Satu pengambilan gambar: shot yang kameranya menyambung, atau satu sudut dari sebuah adegan (`setup`). */
export interface Take { from: number; shots: Shot[]; keys: TakeKey[]; setup?: Setup; /** sudut kedua dan seterusnya: aktingnya tidak terputus di sini */ inside?: boolean }

const SUB = 8;
const point = (a: Aim, t: number): V3 => { if (typeof a !== 'function') return a; const p = a(t); return Array.isArray(p) ? p : [p.x, p.y, p.z]; };
const ease = (via: TakeKey['via'], x: number) => (via === 'line' ? x : via === 'out' ? 1 - (1 - x) ** 3 : via === 'cut' ? 0 : x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

export class Show {
  readonly shots: Shot[] = [];
  readonly takes: Take[] = [];
  readonly marks = new Map<string, number>();
  private end = 0;
  private filmEnd = 0;
  /** Jumlah frame film sampai tiap seperdelapan frame akting, per shot. */
  private tables: Float64Array[] = [];
  constructor(readonly pace = 1) {}
  /** Panjang film dalam frame akting. */
  get length() { return this.end; }
  /** Panjang film dalam frame film. */
  get film24() { return this.filmEnd; }
  /** Shot yang sedang ditulis. */
  get now() { return this.shots[this.shots.length - 1]; }
  /** Frame akting → detik film, untuk `wait`. */
  sec = (frames: number) => (frames * this.pace) / 24;
  /** Detik film → frame akting di shot yang sedang ditulis. */
  frames(sec: number) { return (sec * 24) / (this.now?.pace ?? this.pace); }

  /** Tambah shot sepanjang `len` frame akting, belum termasuk jeda. */
  shot(name: string, len: number, o: ShotOpts, act: (f: Clock) => void) {
    const pace = o.pace ?? this.pace, from = this.end, waits = (o.wait ?? []).map(([n, s]) => [n, (s * 24) / pace] as const);
    const f: Clock = (n) => { let t = from + n; for (const [m, w] of waits) if (n > m) t += w; return t; };
    const all = len + waits.reduce((s, [, w]) => s + w, 0), slow = (o.tempo ?? []).map(([a, b, k]) => [f(a), f(b), k] as const);
    // Laju tiap saat. Pergantian lajunya landai dua frame, lalu dibulatkan supaya potongan jatuh di frame film yang utuh.
    const rate = (t: number) => { let k = pace; for (const [a, b, q] of slow) k *= 1 + (q - 1) * Math.min(1, Math.max(0, Math.min((t - a) / 2 + 0.5, (b - t) / 2 + 0.5))); return k; };
    const n = Math.max(1, Math.round(all * SUB)), table = new Float64Array(n + 1);
    for (let i = 1; i <= n; i++) table[i] = table[i - 1] + (rate(from + ((i - 0.5) / n) * all) * all) / n;
    const filmLen = Math.max(1, Math.round(table[n])), fix = filmLen / table[n];
    for (let i = 0; i <= n; i++) table[i] *= fix;
    const join = !!o.join && this.takes.length > 0, s: Shot = { ...o, name, from, len: all, f, film0: this.filmEnd, filmLen, pace, take: join ? this.takes.length - 1 : this.takes.length };
    this.shots.push(s);
    this.tables.push(table);
    if (!join && !o.setups) this.takes.push({ from, shots: [], keys: [] });
    const film = (take: Take, cam: CamKey[], label: string) => {
      take.shots.push(s);
      for (const k of cam) {
        const last = take.keys[take.keys.length - 1], eye = k.eye ?? last?.eye, at = k.at ?? last?.at;
        if (!eye || !at) throw new Error(`Kamera pertama "${label}" butuh eye dan at`);
        const t = f(k.f) + (k.add ?? 0);
        if (last && t < last.t - 1e-6) throw new Error(`Kunci kamera "${label}" tidak urut di frame ${k.f}`);
        take.keys.push({ t, eye, at, mm: k.mm ?? last?.mm ?? 35, via: k.via ?? 'soft', focus: k.focus ?? last?.focus });
      }
    };
    if (o.setups) o.setups.forEach((q, i) => {
      if (i ? q.f <= o.setups![i - 1].f : q.f !== 0) throw new Error(`Sudut kamera "${name}" tidak urut di frame ${q.f}`);
      const take: Take = { from: i ? f(q.f) : from, shots: [], keys: [], setup: q, inside: i > 0 };
      this.takes.push(take);
      film(take, q.cam, `${name} ${q.name ?? i + 1}`);
    });
    else film(this.takes[this.takes.length - 1], o.cam ?? [], name);
    this.end += all;
    this.filmEnd += filmLen;
    act(f);
    return this;
  }
  /**
   * Adegannya dulu, kameranya belakangan: `act` memainkan semuanya, lalu mengembalikan panjang dan sudut-sudut kameranya. Potongannya
   * mengikuti aktingnya (`j.when.ketuk`), jadi gerak yang berubah panjang tidak perlu dihitung ulang dengan tangan.
   */
  scene(name: string, act: (f: Clock) => Omit<ShotOpts, 'cam' | 'wait' | 'tempo' | 'join' | 'setups'> & { len: number; setups: NonNullable<ShotOpts['setups']> }) {
    const from = this.end, { len, setups, ...rest } = act((n) => from + n);
    return this.shot(name, Math.ceil(len), { ...rest, setups: setups.map((q) => ({ ...q, f: Math.round(q.f), cam: q.cam.map((k, i) => (i ? k : { ...k, f: Math.round(k.f) })) })) }, () => {});
  }
  /** Kunci kamera yang ditulis di dalam akting, pada frame akting `t`. Harus urut. */
  aim(t: number, k: Omit<CamKey, 'f' | 'add'>) {
    const keys = this.takes[this.takes.length - 1].keys, last = keys[keys.length - 1], eye = k.eye ?? last?.eye, at = k.at ?? last?.at;
    if (!eye || !at) throw new Error(`Kamera pertama "${this.now.name}" butuh eye dan at`);
    if (last && t < last.t - 1e-6) throw new Error(`Kunci kamera "${this.now.name}" tidak urut: ${t.toFixed(1)} sesudah ${last.t.toFixed(1)}`);
    keys.push({ t, eye, at, mm: k.mm ?? last?.mm ?? 35, via: k.via ?? 'soft' });
    return this;
  }
  /** Lebar gambar (m) pada jarak `far` dari lensa, untuk benda yang menutupi layar. */
  wide(t: number, far: number) { return (far * 36) / this.camera(t).mm; }
  mark(name: string, t: number) { this.marks.set(name, t); return t; }
  at(name: string) {
    const t = this.marks.get(name);
    if (t === undefined) throw new Error(`Tanda "${name}" belum dibuat`);
    return t;
  }
  /** Shot bernama ini. */
  find(name: string) {
    const s = this.shots.find((q) => q.name === name);
    if (!s) throw new Error(`Shot "${name}" tidak ada`);
    return s;
  }
  private index(t: number) {
    let lo = 0, hi = this.shots.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.shots[m].from <= t + 1e-6) lo = m; else hi = m - 1; }
    return lo;
  }
  shotAt(t: number) { return this.shots[this.index(t)]; }
  /** Nomor pengambilan gambar yang sedang tampil. */
  takeAt(t: number) {
    let lo = 0, hi = this.takes.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.takes[m].from <= t + 1e-6) lo = m; else hi = m - 1; }
    return lo;
  }
  /** Frame akting saat aktingnya sendiri terputus: awal tiap adegan, bukan pergantian sudut di dalamnya. */
  get breaks() { return this.takes.filter((k) => !k.inside).map((k) => k.from); }
  /** Frame akting → frame film. */
  film(t: number) {
    if (!this.shots.length || t <= 0) return t * this.pace;
    if (t >= this.end) return this.filmEnd + (t - this.end) * this.pace;
    const i = this.index(t), s = this.shots[i], q = this.tables[i], x = ((t - s.from) / s.len) * (q.length - 1), k = Math.min(q.length - 2, Math.max(0, Math.floor(x)));
    return s.film0 + q[k] + (q[k + 1] - q[k]) * (x - k);
  }
  /** Frame film → frame akting. */
  script(T: number) {
    if (!this.shots.length || T <= 0) return T / this.pace;
    if (T >= this.filmEnd) return this.end + (T - this.filmEnd) / this.pace;
    let lo = 0, hi = this.shots.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.shots[m].film0 <= T + 1e-9) lo = m; else hi = m - 1; }
    const s = this.shots[lo], q = this.tables[lo], u = T - s.film0;
    let a = 0, b = q.length - 1;
    while (a < b - 1) { const m = (a + b) >> 1; if (q[m] <= u) a = m; else b = m; }
    return s.from + ((a + (u - q[a]) / Math.max(1e-9, q[b] - q[a])) / (q.length - 1)) * s.len;
  }
  /** Kamera pada frame akting `t`. Dua kunci dengan sasaran yang bergerak: sasarannya diikuti selama perpindahan.
   *  `take` = kamera pengambilan itu, juga tepat di ujungnya (tanpa ini, saat potongan jatuh sudah milik kamera berikutnya). */
  camera(t: number, take = this.takeAt(t)) {
    const s = this.shotAt(t), k = this.takes[take].keys;
    let i = 0;
    while (i < k.length - 1 && k[i + 1].t <= t + 1e-6) i++;
    const a = k[i], b = k[Math.min(i + 1, k.length - 1)];
    const Ta = Math.round(this.film(a.t)), span = Math.max(1e-6, Math.round(this.film(b.t)) - Ta), w = a === b ? 0 : ease(a.via, Math.min(1, Math.max(0, (this.film(t) - Ta) / span)));
    const mix = (p: Aim, q: Aim): V3 => { const x = point(p, t); if (p === q || !w) return x; const y = point(q, t); return [x[0] + (y[0] - x[0]) * w, x[1] + (y[1] - x[1]) * w, x[2] + (y[2] - x[2]) * w]; };
    return { shot: s, eye: mix(a.eye, b.eye), at: mix(a.at, b.at), mm: a.mm + (b.mm - a.mm) * w, focus: a.focus || b.focus ? mix(a.focus ?? a.at, b.focus ?? b.at) : undefined };
  }
}
/** Sasaran yang diikuti dengan tenang: rata-rata letaknya dari `w` frame sebelum sampai `w` frame sesudah, ditambah `off`. */
export const calm = (fn: (t: number) => Vector3, w = 4, off: V3 = [0, 0, 0]) => (t: number): V3 => {
  let x = 0, y = 0, z = 0;
  for (let i = -3; i <= 3; i++) { const p = fn(t + (i / 3) * w); x += p.x; y += p.y; z += p.z; }
  return [x / 7 + off[0], y / 7 + off[1], z / 7 + off[2]];
};
/**
 * Seperti `calm`, tapi tidak pernah mengintip gambar sebelum dan sesudahnya: orang yang dipindah di potongannya tidak menyeret kameranya.
 * Di tepi gambarnya lajunya diteruskan. Untuk kamera yang berjalan bersama orangnya dari frame pertama sampai terakhir.
 */
export const steady = (show: Show, fn: (t: number) => Vector3, w = 9) => (t: number): V3 => {
  const n = show.shots.filter((q) => q.from <= t + 1e-3).length, from = (show.shots[n - 1]?.from ?? 0) + 0.1, to = (show.shots[n]?.from ?? 1e9) - 0.6, sum: V3 = [0, 0, 0];
  for (let i = -4; i <= 4; i++) {
    const x = t + (i / 4) * w, edge = x < from ? from : x > to ? to : null, p = fn(edge === null ? x : Math.min(to, Math.max(from, 2 * edge - x))), k = edge === null ? 1 : -1;
    sum[0] += k * p.x; sum[1] += k * p.y; sum[2] += k * p.z;
    if (edge !== null) { const e = fn(edge); sum[0] += 2 * e.x; sum[1] += 2 * e.y; sum[2] += 2 * e.z; }
  }
  return [sum[0] / 9, sum[1] / 9, sum[2] / 9];
};

/** Isi satu panggung akting: susunan shot, titik nolnya di dunia, dan pemerannya, untuk panggung uji (`npm run akting`), jadwal suara, dan uji aturan. */
export interface ActingStage {
  show: Show;
  origin: V3;
  /** wujud tiap id aktor */
  cast: Record<string, string>;
  horses?: Array<{ id: string; coat: string; x: number; z: number; yaw: number }>;
  people?: Record<string, Human>;
  /** warga yang hanya ada di panggung ini */
  extras?: Array<{ h: Human }>;
  cues?: Array<{ t: number; name: string; gain: number }>;
  voices?: Array<{ t: number; id: string; who: string; gain: number }>;
  /** benda padat map di sekitar panggung, digambar sebagai pengganti map di panggung uji */
  solids?: readonly Solid[];
}
export const stages = new Map<string, ActingStage>();
/** Dipanggil dari film set sesudah `registerFilmSet`, dengan id yang sama. `Stage.open` sudah melakukannya. */
export const registerStage = (id: string, stage: ActingStage) => stages.set(id, stage);
