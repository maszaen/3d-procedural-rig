/**
 * Tali yang hidup sendiri selama satu kejadian: jatuh bersama orangnya, mengambang di arus, digulung, tersangkut, ditarik. Dihitung sekali
 * waktu pertama kali dilihat, frame demi frame, jadi boleh digeser maju mundur. Titik mana pun bisa ditempelkan ke tangan, leher, atau batu.
 */
import * as T from 'three';
import { clamp } from '../mathx';
import type { Water } from './freebody';

export interface RopeRunOpts {
  /** Frame pertama dan terakhir. */
  from: number; to: number;
  nodes?: number;
  /** Panjang yang terurai, meter. Boleh berubah: digulung di lengan, dilepas lagi. */
  length: number | ((t: number) => number);
  /** Letak awalnya, 0 = pangkal, 1 = ujung bebas. */
  start: (u: number) => T.Vector3;
  /** Laju awalnya, m/dtk. */
  speed?: (u: number) => T.Vector3;
  /** Yang menempel: `u` = di mana di sepanjang talinya, `at` = tempatnya, null = lepas. `now` = letaknya sekarang, untuk yang ditarik pelan ke tempatnya. */
  pins: Array<{ u: number | ((t: number) => number); at: (t: number, now: T.Vector3) => T.Vector3 | null }>;
  water?: Water;
  /** Hambatan udaranya, per detik: tali yang tergantung berhenti mengayun lebih cepat kalau besar. */
  air?: number;
  /** Apung di air, m/dtk²: + naik ke muka air. Boleh beda di sepanjang talinya (`u` 0..1) dan berubah: ujung yang tenggelam, tengah yang mengambang. */
  float?: number | ((u: number, t: number) => number);
  /** Yang tidak boleh ditembusnya: kembaliannya dorongan keluar, atau null. */
  solid?: (p: T.Vector3, r: number, t: number) => T.Vector3 | null;
  /** Detik per frame akting. */
  sec?: number;
}

export class RopeRun {
  readonly nodes: number;
  private kept: Float32Array[] | null = null;
  constructor(readonly o: RopeRunOpts) { this.nodes = o.nodes ?? 48; }
  private get rows() { return (this.kept ??= this.run()); }
  private run() {
    const o = this.o, rows: Float32Array[] = [], n = this.nodes, dt = (o.sec ?? 1 / 24) / 8, p = Array.from({ length: n + 1 }, (_, i) => o.start(i / n)), was = p.map((q, i) => q.clone().addScaledVector(o.speed?.(i / n) ?? new T.Vector3(), -dt));
    const long = (t: number) => (typeof o.length === 'number' ? o.length : o.length(t)), lift = (u: number, t: number) => (typeof o.float === 'function' ? o.float(u, t) : (o.float ?? 0.5)), v = new T.Vector3(), d = new T.Vector3(), flow = new T.Vector3(), pull = new T.Vector3();
    const keep = () => rows.push(new Float32Array(p.flatMap((q) => [q.x, q.y, q.z])));
    keep();
    for (let f = 1; f <= o.to - o.from; f++) {
      for (let k = 1; k <= 8; k++) {
        const t = o.from + f - 1 + k / 8, seg = long(t) / n;
        p.forEach((q, i) => {
          v.subVectors(q, was[i]).multiplyScalar(1 / dt);
          let gy = -9.81;
          const top = o.water?.level(q.x, q.z, t) ?? -Infinity, wet = clamp((top - q.y) / 0.03 + 0.5, 0, 1);
          if (wet > 0) {
            // Ditahan air: ia hampir ikut arusnya, dan naik ke permukaan pelan-pelan.
            o.water!.flow(q, t, flow);
            // Di mukanya ia terapung, separuh tebalnya di atas air.
            const up = lift(i / n, t); gy += top - q.y > 0.03 || up < 0 ? (9.81 + up) * wet : 9.81 * Math.min(2.2, wet / 0.42) - v.y * 9 * wet;
            pull.subVectors(v, flow); const drag = (2.4 * pull.length() + 1.6) * wet;
            v.sub(flow).multiplyScalar(1 / (1 + drag * dt)).add(flow);
          } else v.multiplyScalar(1 / (1 + (o.air ?? 0.35) * dt));
          v.y += gy * dt;
          if (v.length() > 34) v.setLength(34);
          was[i].copy(q); q.addScaledVector(v, dt);
        });
        const held = o.pins.map((k) => { const i = clamp(typeof k.u === 'number' ? k.u : k.u(t), 0, 1) * n, a = Math.min(n - 1, Math.floor(i)); return { i, at: k.at(t, p[a].clone().lerp(p[a + 1], i - a)) }; }).filter((k) => k.at) as Array<{ i: number; at: T.Vector3 }>;
        const pin = () => { for (const k of held) { const a = Math.min(n - 1, Math.floor(k.i)), u = k.i - a; d.copy(p[a]).lerp(p[a + 1], u).sub(k.at).multiplyScalar(-1); p[a].addScaledVector(d, u < 0.5 ? 1 : 0.35); p[a + 1].addScaledVector(d, u < 0.5 ? 0.35 : 1); if (u < 1e-4) p[a].copy(k.at); if (u > 1 - 1e-4) p[a + 1].copy(k.at); } };
        for (let r = 0; r < 14; r++) {
          pin();
          for (let q = 0; q < n; q++) {
            const i = r % 2 ? n - 1 - q : q;
            d.subVectors(p[i + 1], p[i]); const l = d.length() || 1e-6;
            if (l <= seg) continue;
            d.multiplyScalar((l - seg) / l / 2); p[i].add(d); p[i + 1].sub(d);
          }
          // Tidak menekuk tajam: tali setebal ini melengkung.
          if (r > 9) for (let i = 1; i < n; i++) { d.copy(p[i - 1]).add(p[i + 1]).multiplyScalar(0.5).sub(p[i]); p[i].addScaledVector(d, 0.12); }
        }
        // Dari pegangan mana pun, talinya tidak pernah lebih jauh dari panjangnya.
        for (const k of held) p.forEach((q, i) => { const most = Math.abs(i - k.i) * seg * 1.004, l = d.subVectors(q, k.at).length(); if (l > most && l > 1e-6) q.copy(k.at).addScaledVector(d, most / l); });
        pin();
        if (o.solid) p.forEach((q) => { const out = o.solid!(q, 0.016, t); if (out) q.add(out); });
      }
      keep();
    }
    return rows;
  }
  /** Titik-titiknya di frame `t`, dari pangkal ke ujung. */
  at(t: number): T.Vector3[] {
    const rows = this.rows, f = clamp(t - this.o.from, 0, rows.length - 1), i = Math.floor(f), a = rows[i], b = rows[Math.min(i + 1, rows.length - 1)], u = f - i;
    return Array.from({ length: this.nodes + 1 }, (_, k) => new T.Vector3(a[k * 3] + (b[k * 3] - a[k * 3]) * u, a[k * 3 + 1] + (b[k * 3 + 1] - a[k * 3 + 1]) * u, a[k * 3 + 2] + (b[k * 3 + 2] - a[k * 3 + 2]) * u));
  }
  /** Satu titik di sepanjang talinya. */
  spot(u: number, t: number) { const p = this.at(t), x = clamp(u, 0, 1) * this.nodes, i = Math.min(this.nodes - 1, Math.floor(x)); return p[i].lerp(p[i + 1], x - i); }
}
