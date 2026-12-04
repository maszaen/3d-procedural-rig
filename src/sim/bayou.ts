/**
 * bayou.ts — Rawa Bayou di selatan Port Belle Rive (peta Wild West, base `town`):
 *   · Tanah rendah bergundukan (medan analitik `swampHeight`) dengan kanal & genangan air keruh (bidang air y = 0.12):
 *     bagian di bawah 0.12 m tergenang (bisa diarungi), gundukan di atasnya kering.
 *   · Ratusan pohon besar: cypress rawa berlumut gantung + akar lutut, dan oak raksasa bercabang lebar.
 *   · Alang-alang, teratai, kayu tumbang.
 *   · Jalur tanah dari kota → Kamp Bukit (di atas gundukan bukit kecil) & Kamp Lembah (diapit tiga punggung bukit).
 *
 * Dipanggil SETELAH buildDesert (pohon kota lama tak berubah).
 */
import { BELLE } from './belleRive';
import { Kit, MatKey } from './kit';
import { mulberry32 } from './mathx';
import { barrel, crate, wagon } from './props';

type Rect = [number, number, number, number];

export const BAYOU = { x0: 600, x1: BELLE.riverX, z0: 168, z1: 478, waterY: 0.12, dryY: 0.32 } as const;

/** Kamp: posisi & tipe. Bukit = di puncak gundukan; Lembah = di dasar lembah. */
export const CAMP_HILL = { x: 700, z: 300, r: 26, h: 6 } as const;
export const CAMP_VALLEY = { x: 1022, z: 425 } as const;

/** Jalur tanah kering (rect) — dari ujung Jalan 1070 kota ke kedua kamp. */
export const BAYOU_TRAILS: Rect[] = [
  [1066, BELLE.z1, 1074, 304],
  [722, 296, 1074, 304],
  [1018, 296, 1026, 404],
];

/** Bidang air rawa (dalam inti bayou, jauh dari tepi). */
export const BAYOU_WATER: Rect = [BAYOU.x0 + 35, BAYOU.z0 + 35, BAYOU.x1 - 0.5, BAYOU.z1 - 35];

const ss = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 1 di dalam rawa, 0 di luar; tepi bergelombang alami (sisi timur = sungai). */
export function bayouMask(x: number, z: number): number {
  if (x < BAYOU.x0 - 40 || z < BAYOU.z0 - 40 || z > BAYOU.z1 + 40) return 0;
  const wob = 9 * Math.sin(z * 0.05 + 1.1) + 7 * Math.sin(x * 0.043 + 0.3);
  const d = Math.max(BAYOU.x0 - x, BAYOU.z0 - z, z - BAYOU.z1) + wob;
  return 1 - ss(-18, 12, d);
}

const rectDist = (x: number, z: number, r: Rect) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));

/** Seberapa "kering & rata" titik ini (jalur, area kamp) — 1 = kering penuh. */
function dryness(x: number, z: number) {
  let d = 0;
  for (const t of BAYOU_TRAILS) d = Math.max(d, 1 - ss(0.5, 4, rectDist(x, z, t)));
  d = Math.max(d, 1 - ss(30, 42, Math.hypot(x - CAMP_VALLEY.x, z - CAMP_VALLEY.z)));
  d = Math.max(d, 1 - ss(CAMP_HILL.r, CAMP_HILL.r + 10, Math.hypot(x - CAMP_HILL.x, z - CAMP_HILL.z)));
  return d;
}

/** Tinggi tanah rawa (m). < waterY = tergenang. */
export function swampHeight(x: number, z: number): number {
  const m = bayouMask(x, z);
  if (m <= 0) return 0;
  const n =
    0.5 * Math.sin(x * 0.061 + 1.7 * Math.sin(z * 0.037)) +
    0.35 * Math.sin(z * 0.083 + 1.3 * Math.sin(x * 0.029)) +
    0.2 * Math.sin((x + z) * 0.17);
  let h = Math.max(0, 0.18 + 0.34 * n);
  const dry = dryness(x, z);
  h = h * (1 - dry) + BAYOU.dryY * dry;
  const core = ss(0.6, 1.0, m);
  h = h * core + 0.3 * (1 - core);
  return h * m;
}

export function buildBayou(kit: Kit) {
  kit.setFrame(0, 0, 0);
  kit.terrain.addField(BAYOU.x0 - 40, BAYOU.z0 - 40, BAYOU.x1, BAYOU.z1 + 40, swampHeight);
  // gundukan bukit Kamp Bukit + tiga punggung bukit pengapit Kamp Lembah
  kit.hill(CAMP_HILL.x, CAMP_HILL.z, CAMP_HILL.r + 4, CAMP_HILL.r, CAMP_HILL.h, 0.8);
  kit.hill(CAMP_VALLEY.x - 40, CAMP_VALLEY.z + 4, 20, 58, 12, 1.9);
  kit.hill(CAMP_VALLEY.x + 40, CAMP_VALLEY.z + 2, 22, 60, 14, 3.1);
  kit.hill(CAMP_VALLEY.x, CAMP_VALLEY.z + 56, 54, 18, 10, 4.4);
  trees(kit);
  wetlandDecor(kit);
  camp(kit, CAMP_HILL.x, CAMP_HILL.z, 'hill');
  camp(kit, CAMP_VALLEY.x, CAMP_VALLEY.z, 'valley');
  kit.setFrame(0, 0, 0);
}

/* ───────── pohon besar ───────── */

function cypress(kit: Kit, x: number, z: number, s: number, rnd: () => number) {
  const y = kit.groundAt(x, z) - 0.1;
  const H = (9 + rnd() * 6) * s;
  kit.cyl('trunk', x, y, z, 1.0 * s, 1.8 * s, 9, 0.48 * s);
  kit.cyl('trunk', x, y + 1.8 * s, z, 0.48 * s, H - 1.8 * s, 7, 0.2 * s);
  for (let k = 0; k < 4; k++) {
    kit.blob(k % 2 ? 'leafPine' : 'leaf', x + (rnd() - 0.5) * 3.2 * s, y + H - 0.4 * s - k * 1.3 * s, z + (rnd() - 0.5) * 3.2 * s, (2.0 + rnd() * 1.3) * s, 0.42, 1);
  }
  for (let k = 0; k < 7; k++) {
    const a = rnd() * Math.PI * 2;
    const r = (1.0 + rnd() * 2.0) * s;
    const len = (1.4 + rnd() * 2.0) * s;
    kit.box('wallGreen', x + Math.cos(a) * r, y + H - 1.6 * s - len, z + Math.sin(a) * r, 0.14, len, 0.14, 0, 0);
  }
  for (let k = 0; k < 4; k++) {
    const a = rnd() * Math.PI * 2;
    const r = (1.6 + rnd() * 1.4) * s;
    kit.cone('trunk', x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0.16 * s, (0.4 + rnd() * 0.4) * s, 5);
  }
  kit.atLevel(y, () => kit.solid(x, z, 1.4 * s, 1.4 * s, 0, H));
}

function liveOak(kit: Kit, x: number, z: number, s: number, rnd: () => number) {
  const y = kit.groundAt(x, z) - 0.1;
  const T = 3.4 * s;
  kit.cyl('trunk', x, y, z, 0.75 * s, T, 8, 0.55 * s);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + rnd() * 0.8;
    const L = (3.5 + rnd() * 2.5) * s;
    const ex = x + Math.cos(a) * L;
    const ez = z + Math.sin(a) * L;
    const ey = y + T + (1.2 + rnd() * 1.2) * s;
    const mx = (x + ex) / 2;
    const mz = (z + ez) / 2;
    const my = (y + T + ey) / 2;
    const len = Math.hypot(ex - x, ey - (y + T), ez - z);
    // sumbu silinder (y) diarahkan ke ujung dahan: rz = kemiringan, ry = π − arah (Euler XYZ)
    const tilt = Math.atan2(Math.hypot(ex - x, ez - z), ey - (y + T));
    kit.cylC('trunk', mx, my, mz, 0.3 * s, len, 0, Math.PI - a, tilt, 7);
    kit.blob('leaf', ex, ey + 0.8 * s, ez, (2.6 + rnd() * 1.2) * s, 0.5, 1);
    for (let m = 0; m < 3; m++) {
      const len2 = (1.2 + rnd() * 1.8) * s;
      kit.box('wallGreen', ex + (rnd() - 0.5) * 3 * s, ey - len2, ez + (rnd() - 0.5) * 3 * s, 0.14, len2, 0.14, 0, 0);
    }
  }
  kit.blob('leafPine', x, y + T + 3.2 * s, z, 3.6 * s, 0.5, 1);
  kit.atLevel(y, () => kit.solid(x, z, 1.3 * s, 1.3 * s, 0, T + 4));
}

function trees(kit: Kit) {
  const rnd = mulberry32(31337);
  const near = (x: number, z: number) =>
    BAYOU_TRAILS.some((t) => rectDist(x, z, t) < 5) ||
    Math.hypot(x - CAMP_HILL.x, z - CAMP_HILL.z) < 16 ||
    Math.hypot(x - CAMP_VALLEY.x, z - CAMP_VALLEY.z) < 28 ||
    x > BAYOU.x1 - 6;
  const placed: Array<[number, number, number]> = [];
  for (let tries = 0; tries < 9000 && placed.length < 430; tries++) {
    const x = BAYOU.x0 - 20 + rnd() * (BAYOU.x1 - BAYOU.x0 + 14);
    const z = BAYOU.z0 - 20 + rnd() * (BAYOU.z1 - BAYOU.z0 + 40);
    const s = 0.85 + rnd() * 0.65;
    const kind = rnd();
    const seed = rnd();
    if (bayouMask(x, z) < 0.5 || near(x, z)) continue;
    if (placed.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < (pr + s) * 3.2)) continue;
    const r2 = mulberry32(Math.floor(seed * 1e9));
    if (kind < 0.68) cypress(kit, x, z, s, r2);
    else liveOak(kit, x, z, s, r2);
    placed.push([x, z, s]);
  }
}

/* ───────── alang-alang, teratai, kayu tumbang ───────── */

function wetlandDecor(kit: Kit) {
  const rnd = mulberry32(8812);
  const [wx0, wz0, wx1, wz1] = BAYOU_WATER;
  let reeds = 0;
  let pads = 0;
  for (let i = 0; i < 9000 && (reeds < 700 || pads < 500); i++) {
    const x = wx0 + rnd() * (wx1 - wx0);
    const z = wz0 + rnd() * (wz1 - wz0);
    const h = swampHeight(x, z);
    const pick = rnd();
    if (kit.terrain.heightAt(x, z) > BAYOU.waterY + 0.25) continue;
    if (h < BAYOU.waterY - 0.04 && pads < 500 && pick < 0.6) {
      kit.cyl('crop', x, BAYOU.waterY + 0.005, z, 0.25 + rnd() * 0.3, 0.02, 7, undefined, 0);
      pads++;
    } else if (Math.abs(h - BAYOU.waterY) < 0.08 && reeds < 700) {
      for (let k = 0; k < 4; k++) {
        const rh = 0.8 + rnd() * 1.1;
        kit.cyl(rnd() < 0.5 ? 'crop' : 'hay', x + (rnd() - 0.5) * 0.7, h, z + (rnd() - 0.5) * 0.7, 0.025, rh, 4, 0.01, 0);
      }
      reeds++;
    }
  }
  // kayu tumbang
  for (let i = 0; i < 40; i++) {
    const x = BAYOU.x0 + 20 + rnd() * (BAYOU.x1 - BAYOU.x0 - 40);
    const z = BAYOU.z0 + 20 + rnd() * (BAYOU.z1 - BAYOU.z0 - 40);
    const a = rnd() * Math.PI;
    const L = 4 + rnd() * 5;
    if (BAYOU_TRAILS.some((t) => rectDist(x, z, t) < L / 2 + 3) || Math.hypot(x - CAMP_VALLEY.x, z - CAMP_VALLEY.z) < 40) continue;
    const y = Math.max(kit.groundAt(x, z), BAYOU.waterY) + 0.15;
    kit.cylC('trunk', x, y, z, 0.32, L, 0, -a, Math.PI / 2, 8);
    kit.atLevel(y - 0.2, () => kit.solid(x, z, L, 0.6, a, 0.7));
  }
}

/* ───────── kamp ───────── */

function tent(kit: Kit, x: number, z: number, ry: number, mat: MatKey, big: boolean) {
  const y = kit.groundAt(x, z);
  const span = big ? 3.4 : 2.6;
  const rise = big ? 2.4 : 1.9;
  const len = big ? 4.2 : 3.2;
  kit.withLocal(x, z, ry, () => {
    kit.prism(mat, 0, y, 0, span, rise, len, 0);
    kit.box('trimDark', 0, y, len / 2 + 0.01, 0.9, rise * 0.75, 0.04);
    for (const s of [-1, 1]) kit.box('post', 0, y, (s * len) / 2, 0.08, rise + 0.25, 0.08);
    kit.box('post', 0, y + rise, 0, 0.06, 0.06, len + 0.3);
    kit.atLevel(y, () => kit.solid(0, 0, span, len, 0, rise));
  });
}

function campfire(kit: Kit, x: number, z: number) {
  const y = kit.groundAt(x, z);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    kit.rock('rock', x + Math.cos(a) * 0.75, y + 0.1, z + Math.sin(a) * 0.75, 0.2, 0.14, 0.18, a);
  }
  for (let i = 0; i < 3; i++) kit.cylC('trunk', x, y + 0.12, z, 0.07, 1.0, 0, (i / 3) * Math.PI, Math.PI / 2 - 0.25, 6);
  kit.blob('fireRed', x, y + 0.25, z, 0.22, 1.3, 0);
  kit.cone('goodsYellow', x, y + 0.15, z, 0.14, 0.5, 6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    kit.boxC('metal', x + Math.cos(a) * 0.5, y + 0.75, z + Math.sin(a) * 0.5, 0.04, 1.6, 0.04, Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32);
  }
  kit.cyl('metal', x, y + 0.65, z, 0.2, 0.28, 10, 0.24);
  // batang kayu tempat duduk
  for (const [dx, dz, a] of [
    [0, 2.1, 0],
    [-2.0, -0.6, 1.2],
    [2.0, -0.7, -1.2],
  ] as const) {
    kit.cylC('trunk', x + dx, y + 0.22, z + dz, 0.22, 2.0, 0, a, Math.PI / 2, 8);
    kit.atLevel(y, () => kit.solid(x + dx, z + dz, 2.0, 0.45, a, 0.5));
  }
  kit.atLevel(y, () => kit.solid(x, z, 1.7, 1.7, 0, 0.4));
}

function lanternPost(kit: Kit, x: number, z: number) {
  const y = kit.groundAt(x, z);
  kit.box('post', x, y, z, 0.12, 2.4, 0.12);
  kit.box('post', x + 0.3, y + 2.3, z, 0.6, 0.08, 0.08);
  kit.box('glass', x + 0.55, y + 1.85, z, 0.22, 0.32, 0.22);
  kit.atLevel(y, () => kit.solid(x, z, 0.2, 0.2));
}

function hitchRail(kit: Kit, x: number, z: number, len: number, ry: number) {
  const y = kit.groundAt(x, z);
  kit.withLocal(x, z, ry, () => {
    for (const s of [-1, 1]) kit.box('post', (s * len) / 2, y, 0, 0.14, 1.05, 0.14);
    kit.box('post', 0, y + 0.95, 0, len + 0.2, 0.1, 0.1);
    kit.atLevel(y, () => kit.solid(0, 0, len + 0.2, 0.25, 0, 1.1));
  });
}

function camp(kit: Kit, cx: number, cz: number, kind: 'hill' | 'valley') {
  kit.setFrame(0, 0, 0);
  const rnd = mulberry32(kind === 'hill' ? 5001 : 5002);
  campfire(kit, cx, cz);
  const tents: Array<[number, number, number, MatKey, boolean]> =
    kind === 'hill'
      ? [
          [cx - 6, cz - 4.5, 0.6, 'paper', true],
          [cx + 5.5, cz - 5, -0.5, 'cloth', false],
          [cx + 6.5, cz + 4.5, -2.4, 'paper', false],
        ]
      : [
          [cx - 8, cz + 6, 2.6, 'paper', true],
          [cx - 9, cz - 4, 1.4, 'clothGreen', false],
          [cx + 8, cz - 6, -1.2, 'paper', true],
          [cx + 9, cz + 5, -2.0, 'cloth', false],
        ];
  for (const [x, z, ry, mat, big] of tents) tent(kit, x, z, ry, mat, big);
  // gerobak, perbekalan, tambatan kuda, lentera
  const wx = kind === 'hill' ? cx - 1 : cx + 1;
  const wz = kind === 'hill' ? cz + 8.5 : cz - 12;
  const wy = kit.groundAt(wx, wz);
  kit.withLocal(0, 0, 0, () => wagon(kit, wx, wz, kind === 'hill' ? 1.3 : 0.2), wy);
  kit.atLevel(wy, () => kit.solid(wx, wz, 3.4, 3.4));
  for (let i = 0; i < 4; i++) {
    const x = cx + (kind === 'hill' ? -9 : 11) + (rnd() - 0.5) * 2;
    const z = cz + (kind === 'hill' ? 3 : 0) + i * 1.1;
    const y = kit.groundAt(x, z);
    if (i % 2) crate(kit, x, y, z, 0.7);
    else barrel(kit, x, y, z);
    kit.atLevel(y, () => kit.solid(x, z, 0.8, 0.8));
  }
  hitchRail(kit, cx + (kind === 'hill' ? 2 : -3), cz + (kind === 'hill' ? -10 : 13), 3.2, kind === 'hill' ? 0.2 : 0);
  lanternPost(kit, cx + 3.2, cz + 2.6);
  lanternPost(kit, cx - 3.4, cz - 2.2);
  // tali jemuran di antara dua tiang
  const ly = kit.groundAt(cx - 3, cz + 4.5);
  for (const dx of [-5, -1]) kit.box('post', cx + dx, ly, cz + 4.5, 0.08, 1.9, 0.08);
  kit.box('metal', cx - 3, ly + 1.8, cz + 4.5, 4, 0.02, 0.02, 0, 0);
  for (const [dx, m] of [
    [-4.2, 'paper'],
    [-3.2, 'cloth'],
    [-2.0, 'clothGreen'],
  ] as const) kit.box(m, cx + dx, ly + 1.15, cz + 4.5, 0.7, 0.65, 0.03, 0, 0);
}
