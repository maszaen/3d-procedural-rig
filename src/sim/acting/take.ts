/**
 * Rekaman gerak seluruh badan untuk pemeran film: letak sendinya tiap frame akting, ruang set. `Human.perform` memakainya sebagai
 * badan, lalu aktingnya (tatapan, wajah, tangan yang memegang, bungkuk, sikap) ditulis di atasnya seperti biasa. Rekamannya
 * dibuat `travel` (animasi prosedural aplikasi) di travel.ts.
 */
import * as T from 'three';
import { clamp, lerp } from '../mathx';

/** Satu frame: pinggul di ruang set, sendi lain terhadap pinggul dalam ukuran badan sebelum diskala. */
export interface TakeFrame {
  pelvis: T.Vector3; torso: T.Quaternion; head: T.Quaternion;
  /** arah pinggul kanan ke kiri */
  axis: T.Vector3;
  knee: [T.Vector3, T.Vector3]; ankle: [T.Vector3, T.Vector3];
  /** arah jari kaki */
  toe: [T.Vector3, T.Vector3];
  elbow: [T.Vector3, T.Vector3]; hand: [T.Vector3, T.Vector3];
  /** hadap badan, radian, tidak pernah melompat satu putaran */
  yaw: number;
  /** hadap kedua telapak, radian */
  foot: [number, number];
  /** 1 = telapaknya menapak */
  down: [number, number];
  /** tinggi lantai di bawahnya */
  floor: number;
}
const N = 3 + 4 + 4 + 3 + 5 * 6 + 1 + 2 + 2 + 1, V = () => new T.Vector3(), two = (): [T.Vector3, T.Vector3] => [V(), V()];
export const takeFrame = (): TakeFrame => ({ pelvis: V(), torso: new T.Quaternion(), head: new T.Quaternion(), axis: V(), knee: two(), ankle: two(), toe: two(), elbow: two(), hand: two(), yaw: 0, foot: [0, 0], down: [1, 1], floor: 0 });

/** Peralihan dari satu rekaman ke rekaman berikutnya: `a` di w = 0, `b` di w = 1. */
export function mixFrames(a: TakeFrame, b: TakeFrame, w: number, out = takeFrame()): TakeFrame {
  out.pelvis.lerpVectors(a.pelvis, b.pelvis, w); out.torso.slerpQuaternions(a.torso, b.torso, w); out.head.slerpQuaternions(a.head, b.head, w); out.axis.lerpVectors(a.axis, b.axis, w).normalize();
  for (const i of [0, 1] as const) {
    for (const k of ['knee', 'ankle', 'elbow', 'hand'] as const) out[k][i].lerpVectors(a[k][i], b[k][i], w);
    out.toe[i].lerpVectors(a.toe[i], b.toe[i], w).normalize();
    out.foot[i] = a.foot[i] + Math.atan2(Math.sin(b.foot[i] - a.foot[i]), Math.cos(b.foot[i] - a.foot[i])) * w;
    out.down[i] = w < 0.5 ? a.down[i] : b.down[i];
  }
  out.yaw = b.yaw - Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * (1 - w); out.floor = lerp(a.floor, b.floor, w);
  return out;
}

/** Sikap yang sama di tempat lain: diputar `yaw` radian di sumbu tegak lewat pinggulnya, lalu dipindah ke `at` (lantainya setinggi `at.y`). */
export function turned(q: TakeFrame, yaw: number, at: T.Vector3, out = takeFrame()): TakeFrame {
  const r = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), go = (p: T.Vector3, to: T.Vector3) => to.copy(p).applyQuaternion(r);
  out.pelvis.set(at.x, at.y + q.pelvis.y - q.floor, at.z); out.torso.copy(q.torso).premultiply(r); out.head.copy(q.head).premultiply(r); go(q.axis, out.axis);
  for (const i of [0, 1] as const) { for (const k of ['knee', 'ankle', 'toe', 'elbow', 'hand'] as const) go(q[k][i], out[k][i]); out.foot[i] = q.foot[i] + yaw; out.down[i] = q.down[i]; }
  out.yaw = q.yaw + yaw; out.floor = at.y;
  return out;
}

export class BodyTake {
  private rows: number[] = [];
  /** `from` = frame akting baris pertama. */
  constructor(readonly from: number, readonly scale = 1) {}
  get length() { return this.rows.length / N; }
  get to() { return this.from + this.length - 1; }
  push(q: TakeFrame) {
    const r = this.rows, v = (p: T.Vector3) => r.push(p.x, p.y, p.z);
    v(q.pelvis); r.push(q.torso.x, q.torso.y, q.torso.z, q.torso.w, q.head.x, q.head.y, q.head.z, q.head.w); v(q.axis);
    for (const pair of [q.knee, q.ankle, q.toe, q.elbow, q.hand]) { v(pair[0]); v(pair[1]); }
    r.push(q.yaw, ...q.foot, ...q.down, q.floor);
  }
  /** Tulis ulang tiap barisnya: `fn` mengubah posenya di tempat. */
  edit(fn: (q: TakeFrame, n: number) => void) {
    const all = Array.from({ length: this.length }, (_, n) => this.at(this.from + n)); this.rows = [];
    all.forEach((q, n) => { fn(q, n); this.push(q); });
    return this;
  }
  /** Pose di frame `t`, di antara dua baris dihaluskan. Di luar rentangnya = ujung rekamannya. */
  at(t: number, out = takeFrame()): TakeFrame {
    const f = clamp(t - this.from, 0, this.length - 1), i = Math.floor(f) * N, j = Math.min(Math.floor(f) + 1, this.length - 1) * N, u = f - Math.floor(f), r = this.rows;
    let k = 0;
    const n = () => { const x = r[i + k]; const y = r[j + k]; k++; return u ? lerp(x, y, u) : x; }, v = (p: T.Vector3) => p.set(n(), n(), n());
    const turn = (q: T.Quaternion) => { const s = u && r[i + k] * r[j + k] + r[i + k + 1] * r[j + k + 1] + r[i + k + 2] * r[j + k + 2] + r[i + k + 3] * r[j + k + 3] < 0 ? -1 : 1, c = [0, 1, 2, 3].map((m) => lerp(r[i + k + m], s * r[j + k + m], u)); k += 4; return q.set(c[0], c[1], c[2], c[3]).normalize(); };
    v(out.pelvis); turn(out.torso); turn(out.head); v(out.axis).normalize();
    for (const pair of [out.knee, out.ankle, out.toe, out.elbow, out.hand]) { v(pair[0]); v(pair[1]); }
    out.yaw = n(); out.foot = [n(), n()]; out.down = [n(), n()]; out.floor = n();
    return out;
  }
}
