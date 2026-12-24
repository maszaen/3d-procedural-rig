/**
 * Gerakan kamera yang direkam: diterbangkan dengan drone, satu penerbangan = satu klip. Isinya pose kamera di tiap frame
 * film, jadi hasil render selalu sama dengan yang diterbangkan. Kehalusan, kemiringan, dan anginnya dihitung saat diputar,
 * jadi masih bisa diubah tanpa terbang ulang.
 *
 * Di dalam klip, posisi dan arah kamera mengikuti rekamannya. Di luar klip kembali ke baris Position dan Aim, dan ujung
 * klip berlaku sebagai key di sana supaya kameranya tidak melompat.
 */
import type { DroneAssist, DroneTune } from '../sim/drone';
import { smoothNoise } from '../sim/mathx';
import { makeCurve } from './curves';
import type { ActorTargetBone, CamAimKey, CamPositionKey, RigmoCamera } from './rigmoFormat';
import type { V3 } from './scene';

export interface CameraTake {
  id: string;
  name: string;
  /** Frame film tempat sampel `inF` diputar. */
  f0: number;
  /** Bagian rekaman yang dipakai, sampel pertama dan terakhir. Yang terpotong tetap tersimpan. */
  inF: number;
  outF: number;
  /** Enam angka per frame film: x, y, z (m), tilt, pan, miring (derajat). Pan tidak dilipat ke 360. */
  path: number[];
  /** 0 sampai 100. */
  smooth: number;
  /** Berapa banyak kemiringan badannya yang dipakai, 0 sampai 100. */
  bank: number;
  wind: number;
  /** Arahnya ikut baris Aim, hanya posisinya yang dari rekaman. */
  aimByKeys?: boolean;
  /** Seluruh jalurnya digeser (m), dan arahnya diputar (tilt, pan, derajat). */
  offset?: V3;
  turn?: [number, number];
}

/** Setelan drone milik satu kamera. */
export interface DroneSetup {
  tune: DroneTune;
  assist: DroneAssist;
  /** Benda yang dikunci. Kosong = titik di tengah pandangan. */
  subject: { actorId: string; bone: ActorTargetBone } | null;
  /** °/s. + = memutar ke kanan. */
  orbitSpeed: number;
  turnWith: boolean;
  /** Tidak menembus tanah dan tembok. */
  avoid: boolean;
  /** Kehalusan rekaman baru. */
  smooth: number;
}

const N = 6, FPS = 24;
export const takeLast = (t: CameraTake) => t.f0 + t.outF - t.inF;
export const takeAt = (cam: RigmoCamera, frame: number) => cam.takes?.find((t) => frame >= t.f0 && frame <= takeLast(t));

/* ───────── kehalusan ───────── */

const cache = new WeakMap<number[], { smooth: number; path: ArrayLike<number> }>();
/** Jalur yang sudah dihaluskan. Kedua ujungnya tidak bergeser, dan tidak ada yang jadi terlambat. */
export function smoothPath(path: number[], smooth: number): ArrayLike<number> {
  if (smooth <= 0) return path;
  const old = cache.get(path);
  if (old?.smooth === smooth) return old.path;
  const n = path.length / N, sigma = 22 * (smooth / 100) ** 1.35, r = Math.min(n - 1, Math.ceil(sigma * 3)), out = new Float64Array(path.length);
  const w = Array.from({ length: r + 1 }, (_, k) => Math.exp(-0.5 * (k / Math.max(1e-6, sigma)) ** 2)), sum = w[0] + 2 * w.slice(1).reduce((a, b) => a + b, 0);
  for (let c = 0; c < N; c++) {
    // Di luar ujungnya diteruskan lurus, seolah dicerminkan pada titik ujung itu.
    const at = (i: number): number => (i < 0 ? 2 * path[c] - path[-i * N + c] : i >= n ? 2 * path[(n - 1) * N + c] - path[(2 * (n - 1) - i) * N + c] : path[i * N + c]);
    for (let i = 0; i < n; i++) {
      let s = w[0] * path[i * N + c];
      for (let k = 1; k <= r; k++) s += w[k] * (at(i - k) + at(i + k));
      out[i * N + c] = s / sum;
    }
  }
  cache.set(path, { smooth, path: out });
  return out;
}

/** Enam angka pada sampel pecahan `x`, lewat kurva yang mulus di antara dua frame. */
function sampleAt(path: ArrayLike<number>, x: number): number[] {
  const n = path.length / N, q = Math.max(0, Math.min(n - 1, x)), i = Math.min(n - 1, Math.floor(q + 1e-6)), u = Math.max(0, q - i);
  const p = (k: number, c: number) => path[Math.max(0, Math.min(n - 1, k)) * N + c];
  return Array.from({ length: N }, (_, c) => {
    if (u < 1e-5) return p(i, c);
    const a = p(i - 1, c), b = p(i, c), d = p(i + 1, c), e = p(i + 2, c);
    return b + 0.5 * u * (d - a + u * (2 * a - 5 * b + 4 * d - e + u * (3 * (b - d) + e - a)));
  });
}

/* ───────── angin ───────── */

const seedOf = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) * 0.13;
/** Goyangan angin pada detik `t`: geseran (m) dan putaran (derajat). Selalu sama untuk benih yang sama. */
export function windAt(id: string, t: number, wind: number): { move: V3; turn: V3 } {
  const w = wind / 100, s = seedOf(id), n = (rate: number, k: number) => smoothNoise(t * rate, s + k);
  return {
    move: [0.55 * w * w * n(0.32, 1) + 0.14 * w * n(1.3, 2), 0.32 * w * w * n(0.37, 3) + 0.09 * w * n(1.5, 4), 0.55 * w * w * n(0.29, 5) + 0.14 * w * n(1.2, 6)],
    turn: [0.9 * w * n(0.55, 7) + 0.35 * w * w * n(2.6, 8), 1.1 * w * n(0.47, 9) + 0.35 * w * w * n(2.9, 10), 1.6 * w * n(0.6, 11) + 0.5 * w * w * n(2.2, 12)],
  };
}

/** Pose kamera rekaman pada satu frame film. `rot` = tilt, pan, roll. */
export function takePose(t: CameraTake, frame: number, wind = t.wind): { eye: V3; rot: V3 } {
  const [x, y, z, tilt, pan, lean] = sampleAt(smoothPath(t.path, t.smooth), t.inF + Math.max(0, Math.min(t.outF - t.inF, frame - t.f0)));
  const air = wind > 0 ? windAt(t.id, frame / FPS, wind) : null, o = t.offset, m = air?.move ?? [0, 0, 0], r = air?.turn ?? [0, 0, 0];
  return {
    eye: [x + m[0] + (o?.[0] ?? 0), y + m[1] + (o?.[1] ?? 0), z + m[2] + (o?.[2] ?? 0)],
    rot: [Math.max(-89.5, Math.min(89.5, tilt + r[0] + (t.turn?.[0] ?? 0))), pan + r[1] + (t.turn?.[1] ?? 0), (lean * t.bank) / 100 + r[2]],
  };
}
/** Kecepatan (m/s) rekaman pada satu frame, untuk menyambung terbang dari sini. */
export function takeVelocity(t: CameraTake, frame: number): V3 {
  const a = takePose(t, frame - 0.5, 0).eye, b = takePose(t, frame + 0.5, 0).eye, edge = frame <= t.f0 || frame >= takeLast(t) ? 2 : 1;
  return [(b[0] - a[0]) * FPS * edge, (b[1] - a[1]) * FPS * edge, (b[2] - a[2]) * FPS * edge];
}

/* ───────── mengubah klip ───────── */

/** Sisa klip-klip ini sesudah rentang `a` sampai `b` dikosongkan. */
export function carve(takes: CameraTake[], a: number, b: number, newId: () => string): CameraTake[] {
  return takes.flatMap((t) => {
    const end = takeLast(t);
    if (end < a || t.f0 > b) return [t];
    const left = t.f0 < a ? { ...t, outF: t.inF + a - 1 - t.f0 } : null, right = end > b ? { ...t, id: left ? newId() : t.id, f0: b + 1, inF: t.inF + b + 1 - t.f0 } : null;
    return [left, right && left ? { ...right, path: [...right.path] } : right].filter((x): x is CameraTake => !!x && x.outF > x.inF);
  });
}

/** Lanjutkan klip lama sampai tepat sebelum frame `f`, lalu isi dengan rekaman baru. */
export function joinTake(old: CameraTake, f: number, path: number[]): CameraTake {
  const keep = old.inF + f - old.f0, soft = smoothPath(old.path, old.smooth), o = old.offset ?? [0, 0, 0], turn = old.turn ?? [0, 0];
  const next = Array.from({ length: keep * N }, (_, i) => soft[i]);
  const spin = Math.round(((next[(keep - 1) * N + 4] ?? 0) - (path[4] - turn[1])) / 360) * 360;
  for (let i = 0; i < path.length; i += N) next.push(path[i] - o[0], path[i + 1] - o[1], path[i + 2] - o[2], path[i + 3] - turn[0], path[i + 4] - turn[1] + spin, path[i + 5]);
  return { ...old, path: next.map(tidy), outF: next.length / N - 1 };
}
/** Milimeter dan seperseribu derajat sudah lebih dari cukup, dan berkasnya jauh lebih kecil. */
export const tidy = (v: number) => Math.round(v * 1000) / 1000;

/** Ikut slow-mo yang berubah. `to` memetakan frame lama ke baru, `back` sebaliknya. */
export function retimeTake(t: CameraTake, to: (f: number) => number, back: (f: number) => number) {
  const a = Math.round(to(t.f0)), b = Math.max(a + 1, Math.round(to(takeLast(t)))), len = t.outF - t.inF;
  // Hanya bergeser: isinya tidak disentuh.
  if (b - a === len && Math.abs(to(t.f0 + len / 2) - (a + len / 2)) < 0.5) return void (t.f0 = a);
  const path: number[] = [];
  for (let f = a; f <= b; f++) path.push(...sampleAt(t.path, t.inF + Math.max(0, Math.min(len, back(f) - t.f0))).map(tidy));
  Object.assign(t, { f0: a, inF: 0, outF: b - a, path });
}

/* ───────── menjadi key ───────── */

/** Frame yang cukup untuk menggambar ulang deret ini lewat Smooth Path, dengan selisih paling jauh 1. */
function pickFrames(n: number, value: (f: number) => number[], tol: number[]): number[] {
  const all = Array.from({ length: n }, (_, f) => value(f)), keys = [0, n - 1], dims = tol.length;
  while (keys.length < Math.max(4, n / 2)) {
    let worst = 1, at = -1;
    for (let s = 0; s + 1 < keys.length; s++) {
      const a = keys[s], b = keys[s + 1], span = b - a;
      const slope = (k: number, d: number) => (k === 0 || k === keys.length - 1 ? 0 : (all[keys[k + 1]][d] - all[keys[k - 1]][d]) / (keys[k + 1] - keys[k - 1]));
      for (let f = a + 1; f < b; f++) {
        const u = (f - a) / span, u2 = u * u, u3 = u2 * u;
        let miss = 0;
        for (let d = 0; d < dims; d++) {
          const v = (2 * u3 - 3 * u2 + 1) * all[a][d] + (u3 - 2 * u2 + u) * span * slope(s, d) + (3 * u2 - 2 * u3) * all[b][d] + (u3 - u2) * span * slope(s + 1, d);
          miss = Math.max(miss, Math.abs(v - all[f][d]) / tol[d]);
        }
        if (miss > worst) [worst, at] = [miss, f];
      }
    }
    if (at < 0) break;
    keys.push(at);
    keys.sort((x, y) => x - y);
  }
  return keys;
}

/** Klip menjadi key Position dan Aim yang bisa dibentuk di Graph Editor. Anginnya tidak ikut. */
export function takeToKeys(t: CameraTake, newId: (kind: 'position' | 'aim') => string): { positionKeys: CamPositionKey[]; aimKeys: CamAimKey[] } {
  const n = t.outF - t.inF + 1, pose = Array.from({ length: n }, (_, i) => takePose(t, t.f0 + i, 0)), far = pose.reduce((s, p, i) => s + (i ? Math.hypot(...p.eye.map((v, k) => v - pose[i - 1].eye[k])) : 0), 0);
  // Penerbangan yang cepat boleh meleset sedikit lebih jauh: di layar sama tidak terlihatnya.
  const near = Math.max(0.03, Math.min(0.25, (far / n) * 0.4)), curve = () => makeCurve('smoothPath'), v3 = (v: V3): V3 => [tidy(v[0]), tidy(v[1]), tidy(v[2])];
  return {
    positionKeys: pickFrames(n, (f) => pose[f].eye, [near, near, near]).map((f) => ({ id: newId('position'), frame: t.f0 + f, eye: v3(pose[f].eye), curve: curve() })),
    aimKeys: t.aimByKeys ? [] : pickFrames(n, (f) => pose[f].rot, [0.35, 0.35, 0.5]).map((f) => ({ id: newId('aim'), frame: t.f0 + f, aimMode: 'rotation', target: [0, 0, 0], rot: v3(pose[f].rot), curve: curve() })),
  };
}

/* ───────── klip di antara key ───────── */

const outside = <K extends { frame: number }>(keys: K[], takes: CameraTake[]) => keys.filter((k) => !takes.some((t) => k.frame >= t.f0 && k.frame <= takeLast(t)));
const byFrame = (a: { frame: number }, b: { frame: number }) => a.frame - b.frame;
const EDGE = makeCurve('cubicInOut');
/** Key Position yang berlaku: di dalam klip diam, dan ujung klip ikut jadi key. */
export function positionsAround(cam: RigmoCamera): CamPositionKey[] {
  const takes = cam.takes;
  if (!takes?.length) return cam.positionKeys;
  const edges = takes.flatMap((t) => [t.f0, takeLast(t)].map((frame) => ({ id: '', frame, eye: takePose(t, frame).eye, curve: EDGE })));
  return [...outside(cam.positionKeys, takes), ...edges].sort(byFrame);
}
export function aimsAround(cam: RigmoCamera): CamAimKey[] {
  const takes = cam.takes?.filter((t) => !t.aimByKeys);
  if (!takes?.length) return cam.aimKeys;
  const edges = takes.flatMap((t) => [t.f0, takeLast(t)].map((frame): CamAimKey => ({ id: '', frame, aimMode: 'rotation', target: [0, 0, 0], rot: takePose(t, frame).rot, curve: EDGE })));
  return [...outside(cam.aimKeys, takes), ...edges].sort(byFrame);
}

/** Setelan yang dibaca dari file dilengkapi, jadi versi lama tetap terbang. */
export const setupOf = (s: Partial<DroneSetup> | undefined, tune: DroneTune): DroneSetup => ({
  assist: 'free', subject: null, orbitSpeed: 12, turnWith: false, avoid: true, smooth: 20, ...s, tune: { ...tune, ...s?.tune },
});
