/**
 * Membingkai seperti film: sudut dan ukuran gambarnya disebut dengan bahasa kamera (close-up, setengah badan, lewat bahu), letak
 * kameranya dihitung dari letak pemainnya. Hasilnya `{ eye, at, mm }` untuk satu kunci kamera di show.ts. Letak di ruang set.
 *
 *   setups: [
 *     { f: 0, name: 'berdua', cam: [two(jack, kapten, 40, { size: 'waist', from: 80 })] },
 *     { f: 96, name: 'jack', cam: [{ ...single(jack, 96, { size: 'close', from: 35, mm: 75 }) }, { ...single(jack, 96, { size: 'close', from: 35, mm: 75, tight: 1.12 }), f: 180, via: 'line' }] },
 *     { f: 180, name: 'kapten', cam: [over(jack, kapten, 180, { size: 'chest' })] },
 *   ]
 *
 * Kameranya diam di letak pemain pada frame itu, kecuali `follow`: ia ikut bergerak bersama pemainnya.
 */
import * as T from 'three';
import { fovFromFocal } from '../cameraRig';
import { DIM } from '../dims';
import type { Human, V3 } from './human';
import type { Aim, CamKey } from './show';

/** Ukuran gambar: seberapa tinggi kepala di layar. `eyes` = mata saja, `face`, `close` = kepala dan bahu, `chest`, `waist`, `knees`, `full` = seluruh badan, `wide` = orang kecil di tempatnya. */
export type Size = 'eyes' | 'face' | 'close' | 'chest' | 'waist' | 'knees' | 'full' | 'wide';
const HEAD: Record<Size, number> = { eyes: 1.25, face: 0.82, close: 0.56, chest: 0.4, waist: 0.285, knees: 0.225, full: 0.185, wide: 0.1 };
export interface FrameOpts {
  /** Frame adegan kunci kameranya. */
  f?: number;
  size?: Size;
  /** Dari mana kameranya melihat, derajat: 0 = tepat di depan muka pemainnya, 90 = dari sisi kirinya, −90 = dari kanannya, 180 = dari belakang. */
  from?: number;
  /** Arah kamera dihitung dari ruang set, bukan dari hadap pemainnya: 0 = kamera di sisi +z, 90 = di sisi +x. */
  set?: boolean;
  /** Tinggi kamera dibanding mata pemainnya, meter. */
  up?: number;
  mm?: number;
  /** Letak pemainnya di layar: −1 tepi kiri, 0 tengah, 1 tepi kanan. */
  x?: number;
  /** Letak matanya di layar: 0 tengah, 1 tepi atas. Bawaan di sepertiga atas. */
  y?: number;
  /** Lebih rapat (lebih dari 1) atau lebih longgar dari ukurannya. */
  tight?: number;
  /** Kameranya ikut pemainnya, dengan tenang selama sekian frame. */
  follow?: number;
  via?: CamKey['via'];
  focus?: Aim;
}
const DEG = Math.PI / 180, ASPECT = 16 / 9, TALL = 0.4;
/** Tinggi gambar pada jarak 1 meter dari lensa `mm`, sama dengan kamera Studio. */
const tall = (mm: number) => 2 * Math.tan((fovFromFocal(mm) * DEG) / 2);
const V = (p: T.Vector3): V3 => [p.x, p.y, p.z];
const smooth = (fn: (t: number) => T.Vector3, w: number) => (t: number) => { const o = new T.Vector3(); for (let i = -3; i <= 3; i++) o.add(fn(t + (i / 3) * w)); return o.multiplyScalar(1 / 7); };
/** Dihitung sekali di frame itu, lalu diam. */
const fixed = (fn: () => V3): Aim => { let kept: V3 | undefined; return Object.assign(() => (kept ??= fn()), { still: true }); };

/** Kamera pada sumbu `dir` (arah dari pemain ke kamera), pemainnya digeser ke (x, y) di layar. */
function place(spot: T.Vector3, dir: T.Vector3, far: number, mm: number, x: number, y: number) {
  const eye = spot.clone().addScaledVector(dir, far), look = dir.clone().negate(), right = new T.Vector3().crossVectors(look, new T.Vector3(0, 1, 0)).normalize(), up = new T.Vector3().crossVectors(right, look), h = far * tall(mm) * 0.5;
  return { eye, at: spot.clone().addScaledVector(right, -x * h * ASPECT).addScaledVector(up, -y * h) };
}
const eyes = (h: Human, t: number) => h.headAt(t, 0.02 * h.home.scale);
type Clock = (n: number) => number;

/** Satu orang. `f` = jam adegannya (`(n) => frame akting`), `n` = frame letaknya diukur. */
export function single(h: Human, f: Clock, n: number, o: FrameOpts = {}): CamKey {
  const { size = 'chest', from = 25, up = 0, mm = 50, x = 0, y = size === 'face' || size === 'eyes' ? 0.1 : size === 'full' || size === 'wide' ? 0.42 : 0.3, tight = 1 } = o, far = (TALL * h.home.scale) / (HEAD[size] * tight * tall(mm));
  const shot = (t: number) => {
    const p = eyes(h, t), yaw = (o.set ? from : h.get('yaw', o.follow ? t : f(n)) + from) * DEG, dir = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(far).setY(up).normalize();
    return place(p, dir, far, mm, x, y);
  };
  if (o.follow) { const w = o.follow; return { f: o.f ?? n, eye: smooth((t) => shot(t).eye, w), at: smooth((t) => shot(t).at, w), mm, via: o.via, focus: o.focus }; }
  return { f: o.f ?? n, eye: fixed(() => V(shot(f(n)).eye)), at: fixed(() => V(shot(f(n)).at)), mm, via: o.via, focus: o.focus };
}
/**
 * Lewat bahu `a` ke arah `b`: bahu dan belakang kepala `a` kabur di tepi layar, `b` di sisi seberangnya. `side` 1 = kamera di atas
 * bahu kiri `a`, −1 = bahu kanannya. Pakai sisi yang sama terus di satu percakapan, supaya arah pandang mereka tidak pernah tertukar.
 */
export function over(a: Human, b: Human, f: Clock, n: number, o: FrameOpts & { side?: 1 | -1; /** jarak kamera di belakang kepala `a`, meter */ back?: number; /** geseran ke samping, meter */ out?: number } = {}): CamKey {
  const { size = 'chest', up = 0.08, mm = 50, y = 0.26, tight = 1, side = 1, out = 0.34 } = o;
  const shot = (t: number) => {
    const p = eyes(a, t), q = eyes(b, t), line = q.clone().sub(p).setY(0), gap = line.length();
    line.normalize();
    const left = new T.Vector3(line.z, 0, -line.x), far = Math.max(gap + 0.55, (TALL * b.home.scale) / (HEAD[size] * tight * tall(mm))), eye = p.clone().addScaledVector(line, -(o.back ?? far - gap)).addScaledVector(left, side * out).setY(q.y + up);
    const dir = eye.clone().sub(q), d = dir.length();
    return { eye, at: place(q, dir.normalize(), d, mm, o.x ?? side * -0.3, y).at };
  };
  return { f: o.f ?? n, eye: fixed(() => V(shot(f(n)).eye)), at: fixed(() => V(shot(f(n)).at)), mm, via: o.via, focus: o.focus ?? fixed(() => V(eyes(b, f(n)))) };
}
/** Dua orang sekaligus, tegak lurus garis di antara mereka. `from` = geseran dari tegak lurus itu, derajat. `side` −1 = dari seberangnya. */
export function two(a: Human, b: Human, f: Clock, n: number, o: FrameOpts & { side?: 1 | -1 } = {}): CamKey {
  const { size = 'waist', from = 0, up = 0, mm = 40, x = 0, y = 0.28, tight = 1, side = 1 } = o;
  const shot = (t: number) => {
    const p = eyes(a, t), q = eyes(b, t), mid = p.clone().add(q).multiplyScalar(0.5), line = q.clone().sub(p).setY(0), gap = line.length(), yaw = Math.atan2(line.x, line.z) + side * 90 * DEG + from * DEG;
    const far = Math.max((TALL * a.home.scale) / (HEAD[size] * tight * tall(mm)), ((gap + 0.75) / (tall(mm) * ASPECT * tight)) * Math.max(0.5, Math.cos(from * DEG)));
    return place(mid, new T.Vector3(Math.sin(yaw) * far, up, Math.cos(yaw) * far).normalize(), far, mm, x, y);
  };
  return { f: o.f ?? n, eye: fixed(() => V(shot(f(n)).eye)), at: fixed(() => V(shot(f(n)).at)), mm, via: o.via, focus: o.focus };
}
/** Tinggi mata orang ini saat berdiri, untuk kamera yang ditulis dengan angka. */
export const eyeLevel = (h: Human) => (DIM.ankleH + DIM.L * 0.965 + DIM.torsoLen + DIM.headR * 1.1) * h.home.scale;
