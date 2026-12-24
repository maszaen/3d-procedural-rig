/** Jembatan gelagar rangka di atas menara baja dan terowongan batu berpelengkung. */
import { Kit, type MatKey } from './kit';
import { TRACK_X, VIADUCT, BORE, NORTH_BORE, LINE_Z } from './railway';
import { lamp, crate, barrel } from './props';

type XYZ = [number, number, number];
function girder(k: Kit, [x, y, z]: XYZ, [a, b, c]: XYZ, w: number, mat: MatKey = 'metal') {
  const dx = a - x, dy = b - y, dz = c - z;
  k.withLocal((x + a) / 2, (z + c) / 2, Math.atan2(-dz, dx), () => {
    k.boxC(mat, 0, (y + b) / 2, 0, Math.hypot(dx, dy, dz) + 0.08, w, w, 0, 0,
      Math.atan2(dy, Math.hypot(dx, dz)), 0);
  });
}

function tower(k: Kit, z: number) {
  const bed = k.terrain.basin!.height(TRACK_X, z);
  const height = -bed - 12;
  const count = Math.max(2, Math.ceil(height / 13));
  const leg = (i: number, a: number, b: number): XYZ => {
    const d = i / count * height;
    return [a * (2.6 + 0.051 * d), -9 - d, z + b * (3.1 + 0.038 * d)];
  };
  k.box('rail', 0, -9.4, z, 6.6, 1.1, 8);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const [x, y, p] = leg(count, a, b);
    const foot = Math.min(y - 1, k.terrain.basin!.height(TRACK_X + x, p) - 3);
    k.box('rockDark', x, foot, p, 3.7, y - foot, 3.7);
    k.box('stone', x, y - 0.52, p, 4.1, 0.65, 4.1);
    k.solid(x, p, 3.9, 3.9, 0, 0, [foot, y + 1]);
    girder(k, leg(0, a, b), leg(count, a, b), 0.95);
    for (let i = 0; i < count; i++) {
      const next = leg(i + 1, a, b);
      if (a === 1) girder(k, next, leg(i + 1, -a, b), 0.54, 'rail');
      if (b === 1) girder(k, next, leg(i + 1, a, -b), 0.54, 'rail');
      girder(k, leg(i, -a, b), next, 0.34);
      girder(k, leg(i, a, -b), next, 0.34);
      k.boxC('deckDark', ...next, 1.17, 1, 1.17, 0, 0, 0, 0);
    }
  }
}

function trestle(k: Kit) {
  const { start, end, spans } = VIADUCT;
  const len = end - start, mid = (start + end) / 2;
  for (const z of [start, end]) {
    k.box('rockDark', 0, -18, z, 10.5, 17.4, 9);
    k.box('stone', 0, -1, z, 11, 0.93, 9.5);
    for (const s of [-1, 1]) lamp(k, 3.26 * s, z, 0.06);
  }
  for (let i = 1; i < spans; i++) tower(k, start + i * len / spans);
  for (const s of [-1, 1]) {
    // Jalur pejalan kaki dengan lantai terpisah dari dasar jurang.
    k.slab('deck', 2.8 * s, mid, 1.46, len, 0.1, 0.33, 'boardwalk');
    k.solid(3.45 * s, mid, 0.12, len, 0, 0, [-0.4, 2]);
    for (const y of [0.54, 1.14]) k.box('post', 3.45 * s, y, mid, 0.12, 0.12, len);
    for (const y of [-1.08, -8.6]) k.box('metal', 2.56 * s, y, mid, 0.68, 0.78, len);
    for (let i = 0; i <= spans * 8; i++) {
      const z = start + i * len / (spans * 8);
      k.box('metal', 3.45 * s, -0.3, z, 0.13, 1.6, 0.14);
      k.box('rail', 2.56 * s, -8, z, 0.38, 7.1, 0.39);
      if (s === 1) k.box('metal', 0, -0.98, z, 7.25, 0.61, 0.48);
      if (i === spans * 8) continue;
      const x = 2.56 * s;
      girder(k, [x, i % 2 ? -8.2 : -0.7, z], [x, i % 2 ? -0.7 : -8.2, z + len / (spans * 8)], 0.43);
      if (i % 2 === 0) k.box('post', s * 3.45, 0, z + 2.75, 0.12, 1.24, 0.12);
    }
  }
  for (let z = start + 2; z <= end; z += 22) {
    k.box('post', -3.52, -0.8, z, 0.24, 5.2, 0.24);
    k.box('trimDark', -3.52, 3.91, z, 1.7, 0.19, 0.19);
    for (const x of [-4.15, -2.89]) {
      k.cyl('glass', x, 4.1, z, 0.085, 0.18, 6);
      if (z + 22 < end) for (const t of [0, 11])
        girder(k, [x, t ? 3.76 : 4.2, z + t], [x, t ? 4.2 : 3.76, z + t + 11], 0.032);
    }
  }
}

function portal(k: Kit, name: string) {
  // Lengan tebing menutup kedua ujung mesh gunung, menyisakan lubang asli.
  for (const s of [-1, 1]) {
    k.poly('rockDark', 0, -0.03, -0.05, [[s * 8, 0], [s * 24, 0], [s * 12, 12], [s * 8, 12]], 0.45);
    k.box('rock', s * 6.1, 0, 0, 4.2, 12, 2.4);
    k.box('stone', s * 7.7, 0, 0.9, 1.62, 11.75, 2.75);
    k.box('rockDark', s * 7.7, 0, 1.1, 2, 1.32, 2.9);
    k.solid(s * 6.2, 1, 4.4, 2.6, 0, 12);
    for (let i = 0; i < 6; i++) k.box('stone', s * 4.49, i * 0.75, 1.36, 1.07, 0.72, 0.46);
    for (let i = 0; i < 4; i++) k.rock('rockDark', s * (11 + i * 3.2), 0.3, -0.4, 4.3, 8 - i * 1.72, 4.1, i);
    // Lengannya tertutup bongkah sampai ke puncak.
    for (let i = 0; i < 6; i++) for (let y = 1.6; y < Math.min(12.5, 24 - i * 2.4 - 9.6); y += 2.9)
      k.rock(i % 2 ? 'rock' : 'rockDark', s * (10.9 + i * 2.4), y, -0.2, 2.5, 2.2, 1.7, i * 1.7 + y);
    lamp(k, 5.65 * s, 2.2, 0);
  }
  const n = 15;
  const cut: [number, number][] = [[-4, 12], [4, 12]];
  for (let i = 0; i <= n; i++) {
    const a = i * Math.PI / n;
    cut.push([4 * Math.cos(a), 4.5 + 4 * Math.sin(a)]);
    if (i === n) continue;
    const angle = a + Math.PI / (2 * n);
    const key = i === 7;
    k.boxC(key ? 'trim' : 'stone', Math.cos(angle) * 4.48, 4.5 + Math.sin(angle) * 4.48,
      1.36, key ? 1.41 : 1.05, 0.91, key ? 0.68 : 0.45, 0, 0, angle);
  }
  k.poly('rock', 0, 0, 0, cut, 2.4);
  k.box('stone', 0, 11.55, 0, 17.9, 0.61, 3.6);
  k.box('trimDark', 0, 9.48, 1.28, 9.4, 1.7, 0.25);
  k.sign(name, 0, 10.34, 1.44, 9, 1.32, 'gold');
  crate(k, 7, 0, 4.2, 0.85);
  barrel(k, 7.8, 0, 4.8);
}

export function buildCrossing(k: Kit) {
  k.setFrame(TRACK_X, 0, 0);
  trestle(k);
  tunnel(k, BORE, 'GRANITE PASS   ·   1887');
  k.setFrame(0, LINE_Z, Math.PI / 2);
  tunnel(k, NORTH_BORE, 'REDROCK   ·   1884');
  k.setFrame(0, 0, 0);
}

function tunnel(k: Kit, { start, end }: typeof BORE, name: string) {
  const mid = (start + end) / 2;
  k.withLocal(0, start, Math.PI, () => portal(k, name));
  k.withLocal(0, end, 0, () => portal(k, name));
  for (const s of [-1, 1]) {
    k.box('rockDark', 4.59 * s, 0, mid, 0.98, 4.55, end - start);
    k.solid(4 * s, mid, 0.85, end - start, 0, 9);
    k.box('gravel', 2.94 * s, 0, mid, 2.32, 0.042, end - start);
  }
  function arch(z: number, r: number, d: number, mat: MatKey) {
    for (let i = 0; i < 14; i++) {
      const a = (i + 0.5) * Math.PI / 14;
      k.boxC(mat, Math.cos(a) * r, 4.5 + Math.sin(a) * r, z, 0.49, r * 0.24, d, 0, 0, a, 0);
    }
  }
  arch(mid, 4.32, end - start, 'rockDark');
  for (let z = start + 4; z < end; z += 8) {
    arch(z, 3.92, 0.39, 'trimDark');
    for (const s of [-1, 1]) {
      k.box('post', s * 3.92, 0, z, 0.55, 4.53, 0.48);
      k.box('metal', s * 3.92, 0, z, 0.64, 0.6, 0.63);
      k.box('goodsYellow', s * 3.58, 2.7, z, 0.27, 0.48, 0.24);
      k.box('metal', s * 3.58, 3.18, z, 0.43, 0.1, 0.38);
    }
  }
}
