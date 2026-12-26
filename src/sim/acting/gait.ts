/**
 * Lari untuk badan sungguhan: telapak menapak dan diam di tanah, tumit terangkat, badan melayang di antara dua langkah, lutut maju,
 * lengan memompa berlawanan dengan kakinya. Untuk badan karet kartun pakai run.ts. Waktu dalam frame akting, letak di ruang set.
 *
 *   const lari = sprint(jack, f(0), f(180), (t) => [30 - 0.17 * (t - f(0)), 0], { arms: 'R' });
 *   for (const t of lari.steps) cue(t, 'lari');
 */
import * as T from 'three';
import { DIM } from '../dims';
import { clamp, lerp, smoothstep } from '../mathx';
import type { BodyKey, Human } from './human';
import type { Way } from './run';

export interface SprintOpts {
  /** Lengan yang memompa. `L` atau `R` = hanya satu, yang satunya bebas ditulis sendiri. */
  arms?: 'A' | 'L' | 'R' | '';
  /** Condong badan pada laju penuh, derajat. */
  lean?: number;
  /** Tinggi pijakan (y) di ruang set, boleh berubah di jalan: turun dari ambang, naik tangga. */
  y?: number | ((t: number) => number);
  /** Kaki yang menapak pertama. */
  first?: 'L' | 'R';
}
export interface Sprint {
  /** Tiap kali telapak menyentuh tanah, frame. */
  steps: number[];
  /** Laju pada frame `t`, meter per frame. */
  speed(t: number): number;
}

/** Panjang satu langkah menurut laju (meter per frame, 24 per detik), untuk badan setinggi 1,7 m. */
const stride = (v: number) => clamp(0.42 + 6.1 * v, 0.45, 1.75);
/** Bagian langkah saat telapaknya menapak: berjalan lebih dari satu (dua kaki bersama), berlari kurang dari satu. */
const contact = (v: number) => lerp(1.12, 0.66, smoothstep(0.05, 0.16, v));

export function sprint(h: Human, t0: number, t1: number, way: Way, o: SprintOpts = {}): Sprint {
  const { arms = 'A', lean = 11, first = 'L' } = o, s = h.home.scale, level = o.y ?? h.get('y', t0), floor = (t: number) => (typeof level === 'function' ? level(t) : level), SUB = 4, from = t0 - 26, n = Math.ceil((t1 - from + 26) * SUB);
  const clampT = (t: number) => Math.min(t1, Math.max(t0, t)), at = (t: number) => way(clampT(t));
  // Sebelum dan sesudah potongannya jalurnya diteruskan lurus, supaya langkah pertama dan terakhir tidak pincang.
  const slope = (t: number) => { const a = way(clampT(t - 0.5)), b = way(clampT(t + 0.5)), d = clampT(t + 0.5) - clampT(t - 0.5); return [(b[0] - a[0]) / d, (b[1] - a[1]) / d] as const; };
  const path = (t: number): [number, number] => { const p = at(t); if (t >= t0 && t <= t1) return p; const e = t < t0 ? t0 : t1, v = slope(e); return [p[0] + v[0] * (t - e), p[1] + v[1] * (t - e)]; };
  const speed = (t: number) => { const a = path(t - 0.5), b = path(t + 0.5); return Math.hypot(b[0] - a[0], b[1] - a[1]) / s; };
  const heading = (t: number) => { const a = path(t - 0.8), b = path(t + 0.8); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
  /** Jumlah langkah yang sudah ditempuh. Bilangan bulat = badan tepat di atas satu telapak. */
  const phase = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) { const v = speed(from + (i - 0.5) / SUB); phase[i] = phase[i - 1] + v / stride(v) / SUB; }
  const base = phase[Math.round((t0 - from) * SUB)], shift = first === 'L' ? 0.3 : 1.3;
  const psi = (t: number) => { const x = clamp((t - from) * SUB, 0, n - 1e-6), i = Math.floor(x); return phase[i] + (phase[i + 1] - phase[i]) * (x - i) - base + shift; };
  /** Kapan langkah ke-`k` tepat di bawah badan. */
  const when = (k: number) => { let a = 0, b = n; const want = k + base - shift; if (phase[n] < want) return from + n / SUB; while (a < b - 1) { const m = (a + b) >> 1; if (phase[m] <= want) a = m; else b = m; } return from + (a + (want - phase[a]) / Math.max(1e-9, phase[b] - phase[a])) / SUB; };
  const memo = new Map<number, { x: number; z: number; c: number }>();
  const spot = (k: number) => { let q = memo.get(k); if (!q) { const t = when(k), [x, z] = path(t), a = heading(t), side = (k % 2 ? -1 : 1) * 0.045 * s; memo.set(k, (q = { x: x + Math.cos(a) * side, z: z - Math.sin(a) * side, c: contact(speed(t)) })); } return q; };
  const FRONT = 0.42;
  /** Letak mata kaki, tinggi, dan sudut telapak kaki `i` (0 kiri, 1 kanan). */
  const foot = (i: 0 | 1, t: number) => {
    const p = psi(t), k = Math.floor((p - i) / 2 + 0.5) * 2 + i;
    // Langkah yang sedang atau terakhir dipijak kaki ini.
    let a = k;
    while (p < a - spot(a).c * FRONT) a -= 2;
    while (p >= a + 2 - spot(a + 2).c * FRONT) a += 2;
    const now = spot(a), next = spot(a + 2), off = a + now.c * (1 - FRONT), on = a + 2 - next.c * FRONT, run = smoothstep(0.05, 0.16, speed(t));
    const roll = (pitch: number) => { const g = -Math.min(0, pitch) * (Math.PI / 180); return { up: Math.sin(g) * DIM.footLen * 0.82, ahead: (1 - Math.cos(g)) * DIM.footLen * 0.82 }; };
    const push = -58 * run - 34 * (1 - run);
    if (p <= off) {
      const u = (p - (a - now.c * FRONT)) / now.c, pitch = u < 0.12 ? lerp(11, 0, u / 0.12) : u < 0.58 ? 0 : push * smoothstep(0.58, 1.06, u), r = roll(pitch), b = heading(when(a));
      return { x: now.x + Math.sin(b) * r.ahead * s, z: now.z + Math.cos(b) * r.ahead * s, y: r.up, pitch };
    }
    const w = clamp((p - off) / Math.max(1e-6, on - off), 0, 1), r = roll(push * 0.9), b = heading(when(a)), e = w - (0.52 / (2 * Math.PI)) * Math.sin(2 * Math.PI * w);
    // Tumit tertarik ke belakang atas, lutut maju, lalu telapaknya turun hampir datar.
    const high = lerp(0.16, 0.5, run) * Math.sin(Math.PI * Math.pow(w, lerp(0.82, 0.7, run))) ** 1.15, leave = 1 - smoothstep(0, 0.3, w);
    return { x: lerp(now.x + Math.sin(b) * r.ahead * s, next.x, e), z: lerp(now.z + Math.cos(b) * r.ahead * s, next.z, e), y: Math.max(high, r.up * leave), pitch: w < 0.42 ? lerp(push * 0.9, -74 * run - 30 * (1 - run), Math.sin((w / 0.42) * Math.PI * 0.5)) : lerp(-74 * run - 30 * (1 - run), 11, smoothstep(0.42, 0.96, w)) };
  };
  const at3 = (i: 0 | 1) => (t: number) => { const q = foot(i, t); return new T.Vector3(q.x, floor(t) + (DIM.ankleH + q.y) * s, q.z); }, opt = { set: true, in: 0, out: 0 }, start = t0 - 0.5;
  h.pose(start, { lean: 0, roll: 0, spin: 0, tumble: 0, turn: 0, side: 0, twist: 0, bend: 5, ox: 0, oz: 0, air: 1, swing: 0, y: floor(t0) }, 1, 'cut');
  ([0, 1] as const).forEach((i) => h.pin(i ? 'RF' : 'LF', start, t1, at3(i), { in: 0, out: 0, stretch: 1.03, pitch: (t) => foot(i, t).pitch }));
  let turn = heading(t0);
  const yaw: number[] = [];
  for (let t = Math.floor(start); t <= t1 + 1; t++) { let a = heading(t); while (a - turn > Math.PI) a -= 2 * Math.PI; while (a - turn < -Math.PI) a += 2 * Math.PI; yaw.push((turn = a)); }
  const layer = (k: BodyKey, fn: (t: number) => number) => h.layer(k, start, t1, (q) => fn(start + q), opt), run = (t: number) => smoothstep(0.05, 0.16, speed(t));
  layer('x', (t) => path(t)[0]); layer('z', (t) => path(t)[1]);
  if (typeof level === 'function') layer('y', floor);
  layer('yaw', (t) => { const f = clamp(t - Math.floor(start), 0, yaw.length - 1.001), i = Math.floor(f); return ((yaw[i] + (yaw[i + 1] - yaw[i]) * (f - i)) * 180) / Math.PI; });
  // Terendah saat menumpu, tertinggi saat melayang. Berjalan sebaliknya: tertinggi di atas kaki yang menumpu.
  const beat = (t: number) => psi(t) * Math.PI * 2;
  layer('hip', (t) => lerp(0.955, 0.905, run(t)) - lerp(-0.012, 0.042, run(t)) * Math.cos(beat(t) - 0.5));
  layer('lean', (t) => lean * run(t) + 1.2 * run(t) * Math.cos(beat(t) + 0.9));
  // Bahu berputar melawan pinggul: kaki kiri di depan, bahu kanan maju.
  const sway = (t: number) => Math.cos(psi(t) * Math.PI);
  layer('twist', (t) => -lerp(4, 9, run(t)) * Math.sin(psi(t) * Math.PI + 1.1));
  layer('ox', (t) => 0.012 * sway(t));
  layer('side', (t) => -1.8 * sway(t));
  for (const [k, sd] of [['l', 1], ['r', -1]] as const) {
    if (!(arms === 'A' || arms.toLowerCase() === k)) continue;
    // 1 = lengan ini di depan. Lengan kiri maju bersama kaki kanan.
    const fore = (t: number) => { const a = -sd * Math.sin(psi(t) * Math.PI + 1.25); return 0.5 + 0.5 * Math.sign(a) * Math.abs(a) ** 0.8; };
    const y = (t: number) => lerp(lerp(-0.92, -0.6, run(t)), lerp(-0.9, -0.24, run(t)), fore(t)), z = (t: number) => lerp(lerp(-0.12, -0.36, run(t)), lerp(0.24, 0.5, run(t)), fore(t)), x = (t: number) => lerp(0.24, 0.1, fore(t) * run(t));
    layer(`${k}x`, x); layer(`${k}y`, y); layer(`${k}z`, z); layer(`${k}r`, (t) => Math.hypot(x(t), y(t), z(t)));
  }
  // Sesudah potongannya ia tetap di ujung jalurnya, bukan kembali ke letak pose lamanya.
  const [ex, ez] = path(t1);
  h.pose(t1 - 0.5, { x: ex, z: ez, yaw: (yaw[yaw.length - 2] * 180) / Math.PI, y: floor(t1) }, 0.1, 'cut');
  const steps: number[] = [];
  for (let k = Math.ceil(psi(t0)); k <= psi(t1) + 1; k++) { const q = spot(k).c * FRONT, t = when(k - q); if (t >= t0 && t < t1) steps.push(t); }
  return { steps, speed: (t) => speed(t) * s };
}
