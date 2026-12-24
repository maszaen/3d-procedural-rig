/**
 * Bagian-bagian yang membuat sebuah kotak jadi gedung: lis atap bertopang, cerobong, atap datar bertepi, talang, dan dinding
 * samping serta belakang yang berjendela. Semuanya hanya gambar: dinding padatnya tetap dari bangunannya sendiri.
 * Bingkai lokalnya sama dengan bangunan: muka di z = 0 menghadap +z, badan ke arah -z, x = 0 di tengah.
 */
import type { Kit, MatKey } from './kit';

/** Cerobong bata dari `y0` setinggi `h`: leher bertingkat, tutup batu, dan pipa tanah liat. */
export function chimney(k: Kit, x: number, y0: number, z: number, h: number, w = 0.62, mat: MatKey = 'brick') {
  k.box(mat, x, y0, z, w, h - 0.34, w);
  k.box(mat, x, y0 + h - 0.36, z, w + 0.12, 0.13, w + 0.12);
  k.box(mat, x, y0 + h - 0.24, z, w + 0.24, 0.17, w + 0.24);
  k.box(mat === 'stone' ? 'rockDark' : 'stone', x, y0 + h - 0.08, z, w + 0.3, 0.09, w + 0.3);
  k.cyl(mat === 'stone' ? 'rockDark' : 'brick', x, y0 + h, z, w * 0.24, 0.32, 10, w * 0.2, 0);
}

/** Lis atap selebar `w`, dasarnya di `y`, menempel di bidang `z` dan menonjol `out`: pita, topang siku, lalu bibir. Tinggi 0,5 m. */
export function cornice(k: Kit, mat: MatKey, w: number, y: number, z: number, out = 0.4, step = 0.72) {
  k.box(mat, 0, y, z + out * 0.16, w + 0.06, 0.1, out * 0.32, 0, 0);
  const n = Math.max(2, Math.round(w / step));
  for (let i = 0; i <= n; i++) k.box(mat, -w / 2 + 0.09 + (i * (w - 0.18)) / n, y + 0.09, z + out * 0.38, 0.1, 0.27, out * 0.76, 0, 0);
  k.box(mat, 0, y + 0.34, z + out * 0.48, w + 0.16, 0.08, out * 0.96);
  k.box(mat, 0, y + 0.42, z + out * 0.56, w + 0.26, 0.08, out * 1.12);
}

type Edge = 'left' | 'right' | 'back' | 'front';
/**
 * Atap datar di atas badan selebar `w` sedalam `d`, puncak badannya di `y`: permukaan ter, tepi berdinding bertutup batu di sisi
 * `edges`, palka, pipa angin, dan cerobong. `z0` = letak muka depannya.
 */
export function flatRoof(k: Kit, w: number, d: number, y: number, wall: MatKey, { edges = ['left', 'right', 'back'] as Edge[], cap = 'stone' as MatKey, h = 0.42, z0 = 0, seed = 1, stack = true } = {}) {
  const cz = z0 - d / 2, t = 0.2, r = (n: number) => { const s = Math.sin(seed * 12.9 + n * 78.2) * 43758.5; return s - Math.floor(s); };
  k.box('roofDark', 0, y + 0.012, cz, w - 0.02, 0.05, d - 0.02, 0, 0);
  for (const e of edges) {
    const side = e === 'left' ? -1 : e === 'right' ? 1 : 0;
    if (side) {
      k.box(wall, side * (w / 2 - t / 2), y, cz, t, h, d);
      k.box(cap, side * (w / 2 - t / 2), y + h, cz, t + 0.12, 0.07, d + 0.06);
    } else {
      const z = e === 'back' ? z0 - d + t / 2 : z0 - t / 2;
      k.box(wall, 0, y, z, w - 2 * t, h - 0.004, t);
      k.box(cap, 0, y + h - 0.004, z, w - 2 * t, 0.07, t + 0.12);
    }
  }
  const hx = (r(1) - 0.5) * w * 0.4, hz = cz - d * (0.05 + 0.2 * r(2));
  if (w > 5 && d > 6) {
    k.box('deckDark', hx, y, hz, 0.95, 0.34, 0.95);
    k.box('roofTin', hx, y + 0.34, hz, 1.08, 0.06, 1.08);
  }
  k.cyl('metal', -hx * 1.3 + 0.6, y, cz + d * 0.12, 0.07, 0.7, 8, 0.07, 0);
  k.cone('metal', -hx * 1.3 + 0.6, y + 0.7, cz + d * 0.12, 0.13, 0.14, 8);
  if (stack) chimney(k, (r(3) < 0.5 ? -1 : 1) * w * 0.3, y, cz - d * 0.28, 1.7);
}

/** Talang tegak di dinding (bingkai menghadap keluar), dari `y0` sampai `y1`. */
export function downspout(k: Kit, x: number, y0: number, y1: number) {
  k.cyl('metal', x, y0 + 0.12, 0.09, 0.045, y1 - y0 - 0.2, 7, 0.045, 0);
  k.box('metal', x, y1 - 0.16, 0.1, 0.2, 0.18, 0.16, 0, 0);
  k.boxC('metal', x, y0 + 0.1, 0.16, 0.09, 0.08, 0.24, 0.5, 0, 0, 0);
  for (let y = y0 + 1; y < y1 - 0.5; y += 1.7) k.box('metal', x, y, 0.05, 0.16, 0.04, 0.1, 0, 0);
}

/** Jendela berderet rata di dinding selebar `len`: satu baris untuk tiap ambang di `sills`. Bingkai menghadap keluar. */
export function windowRow(k: Kit, len: number, sills: number[], w: number, h: number, { every = 2.7, shutters, skip }: { every?: number; shutters?: MatKey; skip?: (x: number, row: number) => boolean } = {}) {
  const n = Math.max(1, Math.floor((len - 1) / every));
  sills.forEach((y, row) => {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (len / n);
      if (skip?.(x, row)) continue;
      k.win(x, y, 0, w, h);
      if (shutters) for (const s of [-1, 1]) k.box(shutters, x + s * (w / 2 + 0.27), y - 0.04, 0.05, 0.34, h + 0.08, 0.05);
    }
  });
}

export interface Sides {
  /** Setengah lebar dan dalam badannya. */
  w: number;
  d: number;
  /** Puncak dinding. */
  h: number;
  /** Tinggi ambang jendela tiap lantai. */
  sills: number[];
  win?: [w: number, h: number];
  /** Dinding yang terbuka ke jalan. Yang menempel tetangga tidak perlu. */
  left?: boolean;
  right?: boolean;
  back?: boolean;
  /** Pintu servis di dinding belakang, lantainya di sini. */
  door?: number;
  shutters?: MatKey;
  every?: number;
  /** Kaki dinding yang menonjol sekian meter (alas batu): pintunya di mukanya. */
  foot?: number;
}
/** Dinding samping dan belakang sebuah badan kotak: jendela tiap lantai, pintu servis, dan talang. */
export function sideWalls(k: Kit, { w, d, h, sills, win: [ww, wh] = [0.95, 1.4], left, right, back, door, shutters, every, foot = 0 }: Sides) {
  for (const s of [-1, 1]) if (s < 0 ? left : right) k.withLocal(s * (w / 2), -d / 2, (s * Math.PI) / 2, () => {
    windowRow(k, d, sills, ww, wh, { shutters, every });
    downspout(k, (-s * d) / 2 + s * 0.25, 0, h);
  });
  if (!back) return;
  k.withLocal(0, -d, Math.PI, () => {
    windowRow(k, w, sills, ww, wh, { shutters, every, skip: (x, row) => door !== undefined && row === 0 && Math.abs(x) < 1.25 });
    if (door !== undefined) {
      k.door(0, door, foot + 0.004, 1.05, 2.15);
      k.boxC('roofTin', 0, door + 2.62, 0.45, 1.75, 0.06, 0.95, 0.25, 0, 0);
      for (const s of [-1, 1]) k.boxC('post', s * 0.72, door + 2.36, 0.3, 0.07, 0.07, 0.72, -0.75, 0, 0, 0);
    }
    downspout(k, -w / 2 + 0.3, 0, h);
  });
}
