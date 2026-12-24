/**
 * props.ts — Perabot & objek luar ruangan yang dipakai ulang di seluruh kota
 *            (lampu, tong, peti, pagar, gerobak, perahu, pohon, ...).
 */
import { formOf, PLANTS } from '../assets/plants';
import { Kit, type MatKey } from './kit';
import { mulberry32 } from './mathx';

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

/** Peti buah atau sayur terbuka di meja lapak: alasnya di `y`, isinya menggunung di tengah. `crop` = selada berdaun. */
export function produce(kit: Kit, mat: MatKey, x: number, y: number, z: number, w: number, d: number, seed = 0) {
  const r = 0.085, nx = Math.max(2, Math.floor((w - 0.08) / (r * 2.05))), nz = Math.max(2, Math.floor((d - 0.08) / (r * 2.05))), rnd = mulberry32(7 + seed * 31);
  kit.box('deck', x, y, z, w, 0.03, d, 0, 0);
  for (const s of [-1, 1]) {
    kit.box('deck', x, y + 0.03, z + s * (d / 2 - 0.012), w, 0.13, 0.024, 0, 0);
    kit.box('deck', x + s * (w / 2 - 0.012), y + 0.03, z, 0.024, 0.13, d - 0.05, 0, 0);
  }
  if (mat === 'crop') {
    for (const dx of [-0.28, 0, 0.28]) for (const dz of [-0.2, 0.2]) kit.plant('greens', x + dx * w, y + 0.05, z + dz * d, 0.2 + rnd() * 0.05, x * 7 + z * 3 + dx * 11 + dz);
    return;
  }
  for (let layer = 0; layer < 2; layer++) for (let i = 0; i < nx - layer; i++) for (let j = 0; j < nz - layer; j++) {
    const size = r * (0.9 + rnd() * 0.16);
    kit.blob(mat, x + (i - (nx - layer - 1) / 2) * r * 2.02 + (rnd() - 0.5) * 0.02, y + 0.03 + r + layer * r * 1.5, z + (j - (nz - layer - 1) / 2) * r * 2.02 + (rnd() - 0.5) * 0.02, size, 0.88);
  }
}

/** Kaktus saguaro setinggi `h` dengan 0 sampai 3 lengan. */
export function saguaro(kit: Kit, x: number, y: number, z: number, h: number, arms: number) {
  kit.plant('saguaro', x, y, z, h, x * 0.31 + z * 0.17, { form: Math.min(3, arms) });
}

/** Kayu gelondong rebah berpusat di (x, y, z), berjari-jari `r` sepanjang `len`, memanjang searah `yaw`. */
export function timber(kit: Kit, x: number, y: number, z: number, r: number, len: number, yaw = 0) {
  kit.plant('log', x, y - r, z, r * 2, x + z, { yaw, long: (len * formOf({ kind: 'log', seed: 0 }).tall) / (r * 4) });
}

/** Pagar tanaman sepanjang `len` di sumbu x lokal, berpusat di titik nol. */
export function hedgeRow(kit: Kit, len: number) {
  const n = Math.max(1, Math.round(len)), step = len / n;
  for (let i = 0; i < n; i++) kit.plant('hedge', (i + 0.5) * step - len / 2, 0, 0, PLANTS.hedge.tall, i * 3.7 + len, { yaw: (i % 2) * Math.PI, long: step });
  kit.solid(0, 0, len, 0.8);
}

/**
 * Selimuti kotak x0..x1, z0..z1 setinggi `h` dengan bongkah batu, supaya bangunannya tampak seperti singkapan tebing.
 * Pintu di sisi +z tetap terbuka. Dinding setebal `t` juga dilapisi dari dalam, menjorok paling jauh `into` meter.
 * Hanya gambar: dinding padatnya dari bangunannya sendiri.
 */
export function rockShell(kit: Kit, [x0, x1, z0, z1]: [number, number, number, number], h: number, door: { x: number; w: number; h: number }, t: number, into: number, seed: number) {
  const rnd = mulberry32(seed), put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number) => kit.rock(rnd() < 0.55 ? 'rock' : 'rockDark', x, y, z, sx, sy, sz, yaw + (rnd() - 0.5) * 0.3);
  for (const [ax, az, bx, bz, yaw] of [[x0, z1, x1, z1, 0], [x1, z1, x1, z0, Math.PI / 2], [x1, z0, x0, z0, Math.PI], [x0, z0, x0, z1, -Math.PI / 2]]) {
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 1.35);
    for (let i = 0; i <= n; i++) for (let y = 0.45; y < h + 0.4; y += 1.15) {
      const t = (i + (rnd() - 0.5) * 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, sx = 0.95 + rnd() * 0.4, sy = 0.8 + rnd() * 0.35, up = y + (rnd() - 0.5) * 0.3;
      if (yaw === 0 && Math.abs(x - door.x) < door.w / 2 + sx && up - sy < door.h) continue;
      put(x, up, z, sx, sy, 0.6 + rnd() * 0.35, yaw);
    }
  }
  // Kusen dan ambang mulutnya dari batu yang lebih kecil, rapat ke pinggir lubang.
  for (const s of [-1, 1]) for (let y = 0.4; y < door.h; y += 0.85) put(door.x + s * (door.w / 2 + 0.52), y, z1 + 0.12, 0.56, 0.62, 0.5, 0);
  for (let i = -2; i <= 2; i++) put(door.x + (i * door.w) / 3.6, door.h + 0.42, z1 + 0.16, 0.62, 0.46, 0.55, 0);
  // Sisi dalam: kiri, kanan, belakang.
  for (const [ax, az, bx, bz, yaw] of [[x0 + t, z0 + t, x0 + t, z1 - t, Math.PI / 2], [x1 - t, z0 + t, x1 - t, z1 - t, -Math.PI / 2], [x0 + t, z0 + t, x1 - t, z0 + t, 0]]) {
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.8), back = 0.5 - into;
    for (let i = 0; i <= n; i++) for (let y = 0.3; y < h + 0.3; y += 0.72) {
      const k = i / n, deep = back + rnd() * 0.12;
      put(ax + (bx - ax) * k - Math.sin(yaw) * deep, y + (rnd() - 0.5) * 0.3, az + (bz - az) * k - Math.cos(yaw) * deep, 0.75 + rnd() * 0.3, 0.65 + rnd() * 0.3, 0.52, yaw);
    }
  }
  // Atapnya membukit ke tengah, tidak menjorok menutupi mulutnya.
  const w = x1 - x0, d = z1 - z0 - 1.2, nx = Math.round(w / 1.6), nz = Math.round(d / 1.6);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const u = i / nx, v = j / nz, high = 4 * Math.min(u * (1 - u), v * (1 - v));
    put(x0 + w * u + rnd() - 0.5, h + 0.4 + high * 0.8, z0 + d * v + rnd() - 0.5, 1.1 + rnd() * 0.5, 0.75 + rnd() * 0.5, 1.1 + rnd() * 0.5, rnd() * 6);
  }
}

/** Gundukan batu pecah atau bijih, setinggi `h`. */
export function rubble(kit: Kit, mats: MatKey[], x: number, z: number, r: number, h: number, seed: number) {
  const rnd = mulberry32(seed);
  kit.rock(mats[0], x, 0, z, r * 0.86, h * 0.86, r * 0.86, seed);
  for (let i = 0; i < 90 * r; i++) {
    const a = i * 2.4, d = Math.sqrt((i + 0.5) / (90 * r)), s = (0.07 + 0.12 * rnd()) * (0.7 + 0.6 * d);
    kit.rock(mats[Math.floor(rnd() * mats.length)], x + Math.cos(a) * d * r, h * (1 - d) ** 0.85 * 0.95 + s * 0.2, z + Math.sin(a) * d * r, s * 1.2, s * 0.8, s, rnd() * 6);
  }
}
