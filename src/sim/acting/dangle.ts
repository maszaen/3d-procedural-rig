/**
 * Yang menggantung dan berayun sendiri: tali kendur di antara dua titik, liontin, lentera, lonceng. Dihitung sekali untuk
 * seluruh film dengan gravitasi sungguhan, lalu dibaca di frame mana pun, jadi aman digeser maju mundur. Waktu dalam frame
 * akting, letak di dunia.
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
  /** Seberapa cepat ayunannya mereda, 0..1 per frame. */
  drag?: number;
  /** Permukaan yang tidak boleh ditembus: geser titiknya keluar. Dipanggil untuk tiap ruas. */
  keepOut?: (p: T.Vector3, t: number) => void;
  seed?: number;
}

export class Dangle {
  private table?: Float32Array;
  private readonly n: number;
  constructor(private show: Show, private o: DangleOpts) { this.n = (o.nodes ?? 12) + 1; }

  /** Hitung dari sedikit sebelum tiap potongan gambar, supaya talinya sudah tenang saat potongan itu mulai. */
  private bake() {
    const { o, n, show } = this, F = Math.ceil(show.film24) + 2, table = (this.table = new Float32Array(F * n * 3)), p = Array.from({ length: n }, () => new T.Vector3()), old = p.map((q) => q.clone()), a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(), push = new T.Vector3(...(o.windDir ?? [1, 0, 0.3])).normalize();
    const starts = new Set(show.takes.map((k) => Math.round(show.film(k.from)))), SUB = 6, dt = 1 / 24 / SUB, damp = (1 - (o.drag ?? 0.03)) ** (1 / SUB), seed = o.seed ?? 3, len = (t: number) => (typeof o.length === 'number' ? o.length : o.length(t));
    // Titik gantungnya cukup dibaca sekali tiap frame film, di antaranya lurus.
    let seen = -1, a0 = a.clone(), a1 = a.clone(), b0 = a.clone(), b1 = a.clone();
    const read = (f: number) => { const t = show.script(f) + 1e-3; return [o.from(t).clone(), o.to ? o.to(t).clone() : new T.Vector3()] as const; };
    const hooks = (f: number, u: number) => {
      if (f !== seen) { [a0, b0] = seen === f - 1 && !starts.has(f - 1) ? [a1, b1] : read(f - 1); [a1, b1] = read(f); seen = f; }
      a.lerpVectors(a0, a1, u); b.lerpVectors(b0, b1, u);
    };
    const step = (t: number, clock: number) => {
      const seg = len(t) / (n - 1), gust = (o.wind ?? 0) * (0.35 + 0.65 * smoothNoise(clock * 0.9, seed));
      for (let i = 1; i < n; i++) {
        if (o.to && i === n - 1) continue;
        d.subVectors(p[i], old[i]).multiplyScalar(damp); old[i].copy(p[i]);
        p[i].add(d); p[i].y -= 9.81 * dt * dt; p[i].addScaledVector(push, gust * dt * dt);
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
    };
    for (let f = 0; f < F; f++) {
      if (!f || starts.has(f)) {
        const t = show.script(f) + 1e-3, low = new T.Vector3();
        [a1, b1] = read(f); seen = f; a.copy(a1); b.copy(b1);
        low.copy(o.to ? b : a).addScaledVector(new T.Vector3(0, -1, 0), o.to ? 0 : len(t));
        p.forEach((q, i) => { q.lerpVectors(a, low, i / (n - 1)); old[i].copy(q); });
        for (let k = 0; k < 40 * SUB; k++) { if (k % 60 === 0) old.forEach((q, i) => q.lerp(p[i], 0.8)); step(t, f / 24 - 40 / 24 + k * dt); }
      } else for (let k = 1; k <= SUB; k++) { hooks(f, k / SUB); step(show.script(f - 1 + k / SUB), (f - 1 + k / SUB) / 24); }
      p.forEach((q, i) => q.toArray(table, (f * n + i) * 3));
    }
  }
  /** Semua titik tali pada frame `t`, dari atas ke bawah. */
  at(t: number): T.Vector3[] {
    if (!this.table) this.bake();
    const { n } = this, table = this.table!, last = table.length / (n * 3) - 1, x = Math.min(last, Math.max(0, this.show.film(t))), f = Math.floor(x), g = Math.min(last, f + 1), cut = this.show.takes.some((k) => Math.round(this.show.film(k.from)) === g), u = cut ? 0 : x - f;
    return Array.from({ length: n }, (_, i) => new T.Vector3().fromArray(table, (f * n + i) * 3).lerp(new T.Vector3().fromArray(table, (g * n + i) * 3), u));
  }
  /** Ujung bebasnya, dan putaran benda yang tergantung di situ (sumbu y = arah tali). */
  end(t: number) {
    const p = this.at(t), n = p.length, up = new T.Vector3().subVectors(p[Math.max(0, n - 3)], p[n - 1]).normalize();
    return { p: p[n - 1], q: new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), up) };
  }
}
