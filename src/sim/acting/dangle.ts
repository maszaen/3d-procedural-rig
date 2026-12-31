/**
 * Yang menggantung dan berayun sendiri: tali kendur di antara dua titik, liontin, lentera, lonceng. Dihitung dengan gravitasi
 * sungguhan selagi filmnya diputar, frame demi frame, dan disimpan, jadi aman digeser maju mundur. Waktu dalam frame akting,
 * letak di dunia.
 */
import * as T from 'three';
import { smoothNoise } from '../mathx';
import type { Show } from './show';

export type Hook = (t: number) => T.Vector3;
export interface DangleOpts {
  /** Titik gantung atas. */
  from: Hook;
  /** Titik ujung bawah. Tanpa ini ujungnya bebas. */
  to?: Hook;
  /** Panjang tali, meter. Boleh berubah, misalnya ditarik. */
  length: number | ((t: number) => number);
  /** Jumlah ruas. */
  nodes?: number;
  /** Beban di ujung bebas dibanding satu ruas tali: botol 6, lentera 20. */
  weight?: number;
  /** Kekuatan angin (m/dtk²) dan arahnya. */
  wind?: number; windDir?: [number, number, number];
  /** Seberapa cepat ayunannya mereda, 0..1 per frame. Boleh berubah: di dalam air 0,35. */
  drag?: number | ((t: number) => number);
  /** Tarikan ke bawah, m/dtk². Tanpa ini 9,81. Minus = mengapung. */
  gravity?: (t: number) => number;
  /** Tarikan lain di seluruh talinya, m/dtk²: arus di dalam air, orang yang berlari. */
  pull?: (t: number) => readonly [number, number, number];
  /** Permukaan yang tidak boleh ditembus: geser titiknya keluar. Dipanggil untuk tiap ruas. */
  keepOut?: (p: T.Vector3, t: number) => void;
  seed?: number;
  /** Yang membawanya sudah bergerak waktu gambarnya mulai (dipotong di tengah lari): bendanya ikut melaju, tidak tertinggal. */
  moving?: boolean;
}

/** Satu hitungan: mulai tenang di frame film `from`, lalu maju frame demi frame. `path` = letak semua titiknya di tiap frame. */
interface Run { from: number; p: T.Vector3[]; old: T.Vector3[]; path: Float32Array[] }
/** Langkah hitungan per frame film. */
const SUB = 6;
/**
 * Ayunan lama mereda dalam dua detik, jadi tidak perlu dihitung dari awal adegan. Tiap jendela dua detik punya hitungannya sendiri yang
 * sudah mulai satu jendela sebelumnya, dan di ujung jendela ia melebur ke hitungan berikutnya. Hasilnya sama dari mana pun filmnya
 * diputar, dan melompat ke frame mana pun paling banyak menghitung enam detik.
 */
const WINDOW = 48, MELT = 14;

export class Dangle {
  private readonly n: number;
  /** Frame film tempat tiap potongan gambar mulai, menaik. Ayunannya selalu mulai tenang di situ. */
  private starts?: number[];
  private runs = new Map<string, Run>();
  /** Titik gantung di frame film itu, dibaca sekali. */
  private hooks = new Map<number, readonly [T.Vector3, T.Vector3]>();
  constructor(private show: Show, private o: DangleOpts) { this.n = (o.nodes ?? 12) + 1; }

  private hook(f: number) {
    let q = this.hooks.get(f);
    if (!q) {
      const { o, show } = this, t = show.script(f) + 1e-3;
      if (this.hooks.size > 600) this.hooks.clear();
      this.hooks.set(f, (q = [o.from(t).clone(), o.to ? o.to(t).clone() : new T.Vector3()]));
    }
    return q;
  }
  private step({ p, old }: Run, a: T.Vector3, b: T.Vector3, t: number, clock: number) {
    const { o, n } = this, dt = 1 / 24 / SUB, damp = (1 - (typeof o.drag === 'function' ? o.drag(t) : o.drag ?? 0.03)) ** (1 / SUB), g = o.gravity ? o.gravity(t) : 9.81, long = typeof o.length === 'number' ? o.length : o.length(t), pull = o.pull?.(t), seg = long / (n - 1), d = new T.Vector3();
    const gust = (o.wind ?? 0) * (0.35 + 0.65 * smoothNoise(clock * 0.9, o.seed ?? 3)), push = d.set(...(o.windDir ?? [1, 0, 0.3])).normalize().multiplyScalar(gust * dt * dt).clone();
    for (let i = 1; i < n; i++) {
      if (o.to && i === n - 1) continue;
      d.subVectors(p[i], old[i]).multiplyScalar(damp); old[i].copy(p[i]);
      p[i].add(d).add(push); p[i].y -= g * dt * dt;
      if (pull) { p[i].x += pull[0] * dt * dt; p[i].y += pull[1] * dt * dt; p[i].z += pull[2] * dt * dt; }
    }
    for (let k = 0; k < 22; k++) {
      p[0].copy(a); if (o.to) p[n - 1].copy(b);
      for (let i = 1; i < n; i++) {
        d.subVectors(p[i], p[i - 1]);
        const l = d.length() || 1e-6;
        // Tali hanya menahan tarikan: ruas yang lebih pendek dibiarkan kendur sampai batasnya menekuk.
        const off = l > seg ? (l - seg) / l : l < seg * 0.55 ? (l - seg * 0.55) / l : 0;
        if (!off) continue;
        const ma = i === 1 ? 0 : 1, mb = i === n - 1 ? (o.to ? 0 : 1 / (o.weight ?? 1)) : 1, w = ma + mb;
        if (!w) continue;
        p[i - 1].addScaledVector(d, (off * ma) / w); p[i].addScaledVector(d, (-off * mb) / w);
      }
      if (o.keepOut && k > 15) for (let i = 1; i < n - (o.to ? 1 : 0); i++) o.keepOut(p[i], t);
    }
  }
  /** Hitungan jendela ke-`k` dari potongan yang mulai di frame `start`, maju sampai frame `f`. */
  private run(start: number, k: number, f: number): Run {
    const { o, n, show } = this, key = `${start}/${k}`, from = start + Math.max(0, k - 1) * WINDOW;
    let r = this.runs.get(key);
    if (!r) {
      const t = show.script(from) + 1e-3, [a, b] = this.hook(from), long = typeof o.length === 'number' ? o.length : o.length(t), low = (o.to ? b : a).clone(), p: T.Vector3[] = [];
      if (!o.to) low.y -= long;
      for (let i = 0; i < n; i++) p.push(a.clone().lerp(low, i / (n - 1)));
      r = { from, p, old: p.map((q) => q.clone()), path: [] };
      // Digantung dulu sampai tenang, baru dipakai.
      for (let q = 0; q < 40 * SUB; q++) { if (q % 60 === 0) r.old.forEach((v, i) => v.lerp(p[i], 0.8)); this.step(r, a, b, t, from / 24 - 40 / 24 + q / 24 / SUB); }
      if (o.moving) { const go = this.hook(from + 1)[0].clone().sub(a); if (go.length() < 0.6) r.old.forEach((q, i) => q.copy(p[i]).addScaledVector(go, -1 / SUB)); }
      r.path.push(this.pack(p));
      // Yang sudah lama lewat dilepas: menghitungnya lagi nanti hasilnya sama.
      if (this.runs.size > 12) this.runs.delete(this.runs.keys().next().value!);
      this.runs.set(key, r);
    }
    const a = new T.Vector3(), b = new T.Vector3();
    for (let q = from + r.path.length; q <= f; q++) {
      const [a0, b0] = this.hook(q - 1), [a1, b1] = this.hook(q);
      for (let i = 1; i <= SUB; i++) { a.lerpVectors(a0, a1, i / SUB); b.lerpVectors(b0, b1, i / SUB); this.step(r, a, b, show.script(q - 1 + i / SUB), (q - 1 + i / SUB) / 24); }
      r.path.push(this.pack(r.p));
    }
    return r;
  }
  private pack(p: T.Vector3[]) { const out = new Float32Array(p.length * 3); p.forEach((q, i) => q.toArray(out, i * 3)); return out; }
  /** Semua titik tali di frame film `f` (bulat). */
  private film(f: number): T.Vector3[] {
    const { n, show } = this;
    this.starts ??= [...new Set([0, ...show.breaks.map((t) => Math.round(show.film(t)))])].sort((a, b) => a - b);
    let start = 0;
    for (const q of this.starts) { if (q > f) break; start = q; }
    const k = Math.floor((f - start) / WINDOW), now = this.run(start, k, f), next = this.run(start, k + 1, f), u = Math.max(0, (f - start - (k + 1) * WINDOW + MELT) / MELT), w = u * u * (3 - 2 * u), A = now.path[f - now.from], B = next.path[f - next.from];
    return Array.from({ length: n }, (_, i) => { const q = new T.Vector3().fromArray(A, i * 3); return w ? q.lerp(new T.Vector3().fromArray(B, i * 3), w) : q; });
  }
  /** Semua titik tali pada frame `t`, dari atas ke bawah. */
  at(t: number): T.Vector3[] {
    const { show } = this, x = Math.min(Math.ceil(show.film24) + 1, Math.max(0, show.film(t))), f = Math.floor(x + 1e-6), u = x - f, p = this.film(f);
    if (u < 1e-4 || this.starts!.includes(f + 1)) return p;
    const q = this.film(f + 1);
    return p.map((v, i) => v.lerp(q[i], u));
  }
  /** Ujung bebasnya, dan putaran benda yang tergantung di situ (sumbu y = arah tali). */
  end(t: number) {
    const p = this.at(t), n = p.length, up = new T.Vector3().subVectors(p[Math.max(0, n - 3)], p[n - 1]).normalize();
    return { p: p[n - 1], q: new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), up) };
  }
}
