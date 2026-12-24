/**
 * props.ts — Perabot & objek luar ruangan yang dipakai ulang di seluruh kota
 *            (lampu, tong, peti, pagar, gerobak, perahu, pohon, ...).
 */
import { PLANTS } from '../assets/plants';
import { Kit } from './kit';

/** Tinggi boardwalk/promenade/dermaga (m). */
export const BW_H = 0.3;

/* ───────────────────────── PERABOT ───────────────────────── */

export function lamp(kit: Kit, x: number, z: number, y0: number) {
  kit.box('metal', x, y0, z, 0.12, 3.0, 0.12);
  kit.box('metal', x, y0, z, 0.26, 0.25, 0.26);
  kit.box('glass', x, y0 + 3.0, z, 0.3, 0.38, 0.3);
  kit.box('metal', x, y0 + 3.38, z, 0.4, 0.08, 0.4);
  kit.cone('metal', x, y0 + 3.46, z, 0.26, 0.22, 4, Math.PI / 4, 25);
  kit.solid(x, z, 0.26, 0.26);
}

export function barrel(kit: Kit, x: number, y0: number, z: number) {
  kit.cyl('post', x, y0, z, 0.3, 0.9, 10, 0.3);
  kit.cyl('metal', x, y0 + 0.15, z, 0.315, 0.06, 10);
  kit.cyl('metal', x, y0 + 0.7, z, 0.315, 0.06, 10);
  kit.solid(x, z, 0.62, 0.62);
}

export function crate(kit: Kit, x: number, y0: number, z: number, s: number) {
  kit.box('deck', x, y0, z, s, s, s);
  kit.boxC('deckDark', x, y0 + s / 2, z + s / 2 + 0.005, s * 1.3, 0.08, 0.02, 0, 0, Math.PI / 4, 0);
  kit.obstacle('box', x, z, s + 0.02, s + 0.02, y0, s);
}

export function hitchRail(kit: Kit, x: number, z: number, len: number) {
  if (len <= 0) return;
  for (const s of [-1, 1]) kit.box('post', x + (s * len) / 2, 0, z, 0.14, 1.05, 0.14);
  kit.box('post', x, 0.95, z, len + 0.2, 0.1, 0.1);
  kit.obstacle('fence', x, z, len + 0.2, 0.18, 0, 1.05);
}

export function trough(kit: Kit, x: number, z: number) {
  kit.box('deckDark', x, 0, z, 2.2, 0.6, 0.7);
  kit.box('glass', x, 0.45, z, 2.0, 0.1, 0.5, 0, 0);
  kit.solid(x, z, 2.2, 0.7);
}

export function bench(kit: Kit, x: number, z: number) {
  kit.box('deck', x, BW_H + 0.42, z, 1.6, 0.08, 0.42);
  kit.box('deck', x, BW_H + 0.75, z + 0.2, 1.6, 0.3, 0.06);
  for (const s of [-1, 1]) kit.box('deckDark', x + s * 0.7, BW_H, z, 0.08, 0.42, 0.4);
  kit.solid(x, z, 1.6, 0.45);
}

export function railRun(kit: Kit, x0: number, x1: number, z: number) {
  const len = x1 - x0;
  kit.box('trim', (x0 + x1) / 2, BW_H + 0.95, z, len, 0.08, 0.1);
  kit.box('trim', (x0 + x1) / 2, BW_H + 0.5, z, len, 0.06, 0.06, 0, 0);
}

export function railing(kit: Kit, x0: number, x1: number, z: number, y0: number) {
  const len = x1 - x0;
  kit.box('trim', (x0 + x1) / 2, y0 + 0.9, z, len, 0.08, 0.1);
  kit.box('trim', (x0 + x1) / 2, y0 + 0.08, z, len, 0.06, 0.06, 0, 0);
  for (let x = x0 + 0.2; x < x1; x += 0.42) kit.box('trim', x, y0, z, 0.05, 0.9, 0.05, 0, 0);
}

/** Pagar piket kayu sepanjang segmen lokal (x0,z0)→(x1,z1) + dinding padat tipis. */
export function fence(kit: Kit, x0: number, z0: number, x1: number, z1: number) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const ry = Math.atan2(-dz, dx); // sumbu lokal x pagar searah segmen
  kit.withLocal((x0 + x1) / 2, (z0 + z1) / 2, ry, () => {
    kit.box('trim', 0, 0.3, 0, len, 0.07, 0.05, 0, 0);
    kit.box('trim', 0, 0.75, 0, len, 0.07, 0.05, 0, 0);
    const n = Math.max(2, Math.round(len / 0.3));
    for (let i = 0; i <= n; i++) {
      const x = -len / 2 + (i * len) / n;
      kit.box('trim', x, 0, 0.04, 0.09, 1.0, 0.03, 0, 0);
    }
    for (const s of [-1, 1]) kit.box('post', (s * len) / 2, 0, 0, 0.12, 1.1, 0.12);
    kit.obstacle('fence', 0, 0, len + 0.1, 0.12, 0, 1);
  });
}

export function wagon(kit: Kit, x: number, z: number, yaw: number) {
  kit.withLocal(x, z, yaw, () => {
    kit.box('deck', 0, 0.75, 0, 1.45, 0.5, 3.2);
    kit.box('deckDark', 0, 0.7, 0, 1.2, 0.08, 3.0);
    kit.box('deck', 0, 1.3, 1.1, 1.3, 0.1, 0.45);
    kit.box('deck', 0, 1.4, 1.32, 1.3, 0.4, 0.06);
    kit.box('post', 0, 0.45, 2.3, 0.12, 0.12, 1.9);
    for (const [wz, r] of [
      [1.05, 0.45],
      [-1.05, 0.62],
    ] as const) {
      for (const s of [-1, 1]) {
        kit.cylC('deckDark', s * 0.82, r, wz, r, 0.08, 0, 0, Math.PI / 2, 14);
        kit.cylC('metal', s * 0.82, r, wz, 0.1, 0.16, 0, 0, Math.PI / 2, 8, 0);
      }
    }
    kit.box('deckDark', 0, 0.55, 1.05, 1.64, 0.08, 0.08, 0, 0);
    kit.box('deckDark', 0, 0.7, -1.05, 1.64, 0.08, 0.08, 0, 0);
    barrel(kit, 0.3, 1.0, -0.7);
    kit.box('deck', -0.3, 1.0, -0.9, 0.55, 0.5, 0.55);
    kit.solid(0, 0.4, 1.8, 4.2);
  });
}

export function rowboat(kit: Kit, x: number, z: number, yaw: number) {
  kit.withLocal(x, z, yaw, () => {
    kit.box('deckDark', 0, -0.05, 0, 1.15, 0.4, 3.0);
    kit.box('deck', 0, 0.12, 0, 0.9, 0.2, 2.6, 0, 0);
    kit.boxC('deckDark', 0, 0.15, 1.75, 0.7, 0.4, 0.7, 0, Math.PI / 4, 0);
    kit.box('deck', 0, 0.3, 0.3, 1.0, 0.06, 0.3);
  });
}

export function steamboat(kit: Kit, x: number, z: number) {
  kit.withLocal(x, z, 0, () => {
    kit.box('wallWhite', 0, -0.2, 0, 3.4, 1.1, 11);
    kit.boxC('wallWhite', 0, 0.35, 5.9, 2.4, 1.1, 2.4, 0, Math.PI / 4, 0);
    kit.box('wallRed', 0, -0.2, 0, 3.46, 0.3, 11.06, 0, 0);
    kit.box('deck', 0, 0.9, 0, 3.5, 0.1, 11.2);
    kit.box('wallCream', 0, 1.0, -1.2, 2.6, 2.0, 5.5);
    for (let i = 0; i < 4; i++) {
      kit.withLocal(1.3, -3.2 + i * 1.3, Math.PI / 2, () => kit.win(0, 1.6, 0, 0.6, 0.7, false));
      kit.withLocal(-1.3, -3.2 + i * 1.3, -Math.PI / 2, () => kit.win(0, 1.6, 0, 0.6, 0.7, false));
    }
    kit.box('roofTin', 0, 3.0, -1.2, 3.0, 0.12, 6.2);
    kit.box('wallCream', 0, 3.12, 0.8, 1.6, 1.2, 1.6);
    kit.box('roofTin', 0, 4.32, 0.8, 2.0, 0.1, 2.0);
    kit.cyl('metal', 0, 3.1, -2.6, 0.32, 3.4, 10);
    kit.cyl('metal', 0, 6.5, -2.6, 0.45, 0.25, 10);
    kit.cylC('wallRed', 0, 1.5, -5.2, 1.5, 0.7, 0, 0, Math.PI / 2, 16);
  });
}

/** Angka tetap untuk sebuah titik, supaya pohon yang sama selalu tumbuh di sana. */
const spotSeed = (kit: Kit, x: number, z: number) => {
  const c = kit.toWorld(x, z);
  return Math.round(c.x * 10) * 0.137 + Math.round(c.z * 10) * 0.071;
};

/** Pohon. Jenisnya mengikuti tempatnya (`kit.flora`): `pine` = berdaun jarum, selain itu berdaun lebar. */
export function tree(kit: Kit, x: number, z: number, s: number, pine: boolean, r: number) {
  const y = kit.groundAt(x, z) - 0.05, c = kit.toWorld(x, z), seed = spotSeed(kit, x, z) + r, pick = Math.abs(Math.sin(seed * 57.3 + 4.1) * 9301.7) % 1;
  const kind = kit.flora(c.x, c.z, y, pine, pick);
  kit.plant(kind, x, y, z, s * PLANTS[kind].tall, seed);
  kit.solid(x, z, 0.55 * s, 0.55 * s);
}

/** Semak berjari-jari `r`, alasnya di `y`. `dry` = semak kering gurun. */
export function bush(kit: Kit, x: number, y: number, z: number, r: number, dry = false) {
  kit.plant(dry ? 'sage' : 'bush', x, y - 0.04, z, r * 1.6, spotSeed(kit, x, z));
}
