/**
 * interiors.ts — Bangunan berongga (bisa dimasuki) + perabot interior.
 *
 * shell() membangun 4 dinding (pintu = celah nyata di dinding padat), lapisan dinding dalam, dan lantai pijak,
 * lalu mendaftarkan ruangan (lantai + plafon) untuk kamera & nama zona. Isi ruangan diisi lewat callback `furnish` dalam koordinat lokal
 * bangunan: x = kiri↔kanan fasad, z = 0 di muka depan, makin negatif makin ke dalam.
 */
import { Kit, MatKey, Opening } from './kit';
import { barrel, bush, crate } from './props';

export interface ShellOpts {
  id: string;
  /** tapak luar: x ∈ [−w/2, w/2], z ∈ [−d, 0] */
  w: number;
  d: number;
  /** tinggi permukaan lantai dalam */
  F: number;
  /** dasar dinding (default 0 = dari tanah) */
  y0?: number;
  /** puncak dinding samping & belakang */
  wallH: number;
  /** plafon ruangan bawah (default wallH; lebih rendah bila ada lantai 2) */
  ceil?: number;
  wall: MatKey;
  lining: MatKey;
  floor: MatKey;
  t?: number;
  /** dinding depan (fasad) — pusat z, tebal, tinggi, bukaan */
  front: { z: number; t: number; h: number; openings: Opening[]; mat?: MatKey };
  left?: Opening[];
  right?: Opening[];
  back?: Opening[];
  /** jendela sisi dalam (dekorasi) */
  inner?: Array<{ wall: 'front' | 'left' | 'right'; x: number; y0: number; w: number; h: number }>;
}

export interface Inner {
  /** batas dalam */
  x0: number;
  x1: number;
  zF: number;
  zB: number;
  F: number;
}

export function shell(kit: Kit, o: ShellOpts, furnish: (r: Inner) => void, exterior?: () => void) {
  const t = o.t ?? 0.2;
  const y0 = o.y0 ?? 0;
  const { w, d, F } = o;
  const zF = o.front.z - o.front.t / 2;
  const zB = -d + t;
  const xi = w / 2 - t;
  const inner: Inner = { x0: -xi, x1: xi, zF, zB, F };
  kit.room(o.id, 0, (zF + zB) / 2, 2 * xi, zF - zB, F, o.ceil ?? o.wallH, () => {
    // dinding luar (padat)
    kit.wallX(o.front.mat ?? o.wall, -w / 2, w / 2, y0, o.front.h, o.front.z, o.front.t, o.front.openings);
    kit.wallX(o.wall, -w / 2, w / 2, y0, o.wallH, -d + t / 2, t, o.back ?? []);
    kit.wallZ(o.wall, -d + t, zF, y0, o.wallH, -w / 2 + t / 2, t, o.left ?? []);
    kit.wallZ(o.wall, -d + t, zF, y0, o.wallH, w / 2 - t / 2, t, o.right ?? []);
    // lapisan dinding dalam (visual)
    const top = Math.min(o.front.h, o.wallH) - 0.02;
    kit.wallX(o.lining, -xi, xi, F, top, zF - 0.011, 0.02, o.front.openings, false);
    kit.wallX(o.lining, -xi, xi, F, o.wallH - 0.02, zB + 0.011, 0.02, o.back ?? [], false);
    kit.wallZ(o.lining, zB, zF, F, o.wallH - 0.02, -xi + 0.011, 0.02, o.left ?? [], false);
    kit.wallZ(o.lining, zB, zF, F, o.wallH - 0.02, xi - 0.011, 0.02, o.right ?? [], false);
    exterior?.();
    // lantai (menerus sampai muka luar dinding depan → ambang pintu tanpa celah)
    const zO = o.front.z + o.front.t / 2;
    kit.walk(o.floor, 0, (zO + zB) / 2, 2 * xi + 0.02, zO - zB + 0.02, F, 'floor', false);
    kit.box(o.floor, 0, 0, (zO - 0.07 + zB) / 2, 2 * xi + 0.02, F, zO - 0.07 - zB + 0.02);
    // Papan ambang di tiap pintu depan menutup sambungan lantai dengan teras.
    for (const door of o.front.openings ?? []) if (Math.abs(door.y0 - F) < 0.01) kit.box('floorDark', door.x, F - 0.03, o.front.z + o.front.t / 2 - 0.12, door.w, 0.042, 0.3, 0, 0);
    kit.furnish(() => {
      kit.box('floorDark', 0, F - 0.01, zB + 0.06, 2 * xi, 0.12, 0.1, 0, 0); // plint belakang
      for (const iw of o.inner ?? []) {
        if (iw.wall === 'front') kit.winInner(iw.x, iw.y0, zF - 0.022, iw.w, iw.h);
        else if (iw.wall === 'left') kit.withLocal(-xi + 0.022, 0, -Math.PI / 2, () => kit.winInner(iw.x, iw.y0, 0, iw.w, iw.h));
        else kit.withLocal(xi - 0.022, 0, Math.PI / 2, () => kit.winInner(-iw.x, iw.y0, 0, iw.w, iw.h));
      }
      furnish(inner);
    });
  });
  return inner;
}

/* ───────────────────────── PERABOT ───────────────────────── */

export function table(kit: Kit, x: number, z: number, w: number, d: number, F: number, top: MatKey = 'floorDark', ry = 0) {
  kit.withLocal(x, z, ry, () => {
    kit.box(top, 0, F + 0.72, 0, w, 0.06, d);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('floorDark', sx * (w / 2 - 0.06), F, sz * (d / 2 - 0.06), 0.07, 0.72, 0.07, 0, 0);
    kit.solid(0, 0, w, d);
  });
}

export function roundTable(kit: Kit, x: number, z: number, r: number, F: number, top: MatKey = 'floorDark') {
  kit.cyl(top, x, F + 0.72, z, r, 0.05, 14);
  kit.cyl('floorDark', x, F, z, 0.06, 0.72, 6, 0.06, 0);
  kit.cyl('floorDark', x, F, z, r * 0.45, 0.05, 8);
  kit.solid(x, z, r * 1.7, r * 1.7);
}

/** Kursi; ry = arah hadap duduk (0 = menghadap +z lokal). */
export function chair(kit: Kit, x: number, z: number, ry: number, F: number, mat: MatKey = 'floorDark') {
  kit.withLocal(x, z, ry, () => {
    kit.box(mat, 0, F + 0.42, 0, 0.42, 0.05, 0.42);
    kit.box(mat, 0, F + 0.47, -0.19, 0.42, 0.5, 0.05);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box(mat, sx * 0.18, F, sz * 0.18, 0.04, 0.42, 0.04, 0, 0);
    kit.solid(0, 0, 0.42, 0.42);
  });
}

export function stool(kit: Kit, x: number, z: number, F: number) {
  kit.cyl('cloth', x, F + 0.7, z, 0.19, 0.06, 10);
  kit.cyl('floorDark', x, F, z, 0.04, 0.7, 6, 0.04, 0);
  kit.cyl('floorDark', x, F + 0.22, z, 0.16, 0.03, 8, 0.16, 0);
  kit.solid(x, z, 0.36, 0.36);
}

export function counter(kit: Kit, x: number, z: number, w: number, d: number, F: number, ry = 0, body: MatKey = 'floorDark', h = 1.05) {
  kit.withLocal(x, z, ry, () => {
    kit.box(body, 0, F, 0, w, h - 0.06, d);
    kit.box('deck', 0, F + h - 0.06, 0.03, w + 0.08, 0.06, d + 0.1);
    kit.box('trimDark', 0, F, d / 2 + 0.01, w, 0.12, 0.02, 0, 0);
    kit.solid(0, 0, w + 0.08, d + 0.1);
  });
}

/** Rak dinding berisi barang. ry = arah hadap muka rak. */
export function shelf(kit: Kit, x: number, z: number, w: number, h: number, F: number, ry = 0, goods: 'goods' | 'bottles' | 'books' = 'goods', d = 0.45) {
  kit.withLocal(x, z, ry, () => {
    kit.box('floorDark', 0, F, -d / 2 + 0.02, w, h, 0.04);
    for (const s of [-1, 1]) kit.box('floorDark', s * (w / 2 - 0.02), F, 0, 0.04, h, d);
    const n = Math.max(2, Math.round(h / 0.5));
    const mats: MatKey[] = goods === 'bottles' ? ['bottle', 'goodsYellow', 'bottle'] : goods === 'books' ? ['goodsRed', 'goodsBlue', 'clothGreen', 'paper'] : ['goodsRed', 'goodsYellow', 'goodsBlue', 'paper', 'clothGreen'];
    for (let i = 0; i <= n; i++) {
      const y = F + 0.08 + (i * (h - 0.12)) / n;
      kit.box('floorDark', 0, y - 0.03, 0, w - 0.06, 0.03, d - 0.02, 0, 0);
      if (i === n) break;
      let px = -w / 2 + 0.12;
      let k = i * 3;
      while (px < w / 2 - 0.16) {
        const m = mats[k % mats.length];
        if (goods === 'bottles') {
          kit.cyl(m, px + 0.05, y, 0, 0.045, 0.3, 6, 0.04, 0);
          px += 0.14;
        } else if (goods === 'books') {
          const bw = 0.05 + ((k * 7) % 4) * 0.012;
          kit.box(m, px + bw / 2, y, 0, bw, 0.26 + ((k * 5) % 3) * 0.03, 0.22, 0, 0);
          px += bw + 0.008;
        } else {
          const bw = 0.16 + ((k * 7) % 3) * 0.05;
          kit.box(m, px + bw / 2, y, 0.02, bw, 0.16 + ((k * 5) % 3) * 0.07, 0.24, 0, 0);
          px += bw + 0.05;
        }
        k++;
      }
    }
    kit.solid(0, 0, w, d);
  });
}

export function stove(kit: Kit, x: number, z: number, F: number, pipeTop: number) {
  kit.box('metal', x, F + 0.15, z, 0.7, 0.62, 0.55);
  kit.box('metal', x, F + 0.77, z, 0.78, 0.05, 0.62);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('metal', x + sx * 0.28, F, z + sz * 0.2, 0.06, 0.15, 0.06, 0, 0);
  kit.box('fireRed', x, F + 0.3, z + 0.28, 0.3, 0.2, 0.01, 0, 0);
  kit.cyl('metal', x, F + 0.82, z - 0.12, 0.07, pipeTop - F - 0.82, 8, 0.07, 0);
  kit.solid(x, z, 0.78, 0.62);
}

/** Ranjang; ry = 0 → kepala ranjang di −z (menempel dinding belakang). */
export function bed(kit: Kit, x: number, z: number, ry: number, F: number, w = 1.15, l = 2.0, quilt: MatKey = 'goodsRed') {
  kit.withLocal(x, z, ry, () => {
    kit.box('floorDark', 0, F + 0.2, 0, w, 0.2, l);
    kit.box('paper', 0, F + 0.4, 0, w - 0.06, 0.14, l - 0.06);
    kit.box(quilt, 0, F + 0.47, 0.2, w + 0.02, 0.1, l - 0.56);
    kit.box('paper', 0, F + 0.54, -l / 2 + 0.3, w * 0.7, 0.12, 0.34);
    kit.box('floorDark', 0, F, -l / 2 + 0.03, w + 0.08, 1.1, 0.06);
    kit.box('floorDark', 0, F, l / 2 - 0.03, w + 0.08, 0.6, 0.06);
    kit.solid(0, 0, w + 0.08, l);
  });
}

export function wardrobe(kit: Kit, x: number, z: number, ry: number, F: number, w = 1.0) {
  kit.withLocal(x, z, ry, () => {
    kit.box('floorDark', 0, F, 0, w, 2.0, 0.55);
    kit.box('trimDark', 0, F + 0.1, 0.28, 0.02, 1.8, 0.01, 0, 0);
    for (const s of [-1, 1]) kit.box('brass', s * 0.08, F + 1.0, 0.29, 0.03, 0.1, 0.02, 0, 0);
    kit.solid(0, 0, w, 0.55);
  });
}

export function piano(kit: Kit, x: number, z: number, ry: number, F: number) {
  kit.withLocal(x, z, ry, () => {
    kit.box('floorDark', 0, F, 0, 1.5, 1.3, 0.6);
    kit.box('paper', 0, F + 0.74, 0.31, 1.3, 0.04, 0.18, 0, 0);
    for (let i = 0; i < 18; i++) kit.box('trimDark', -0.62 + i * 0.073, F + 0.77, 0.33, 0.025, 0.02, 0.1, 0, 0);
    kit.box('floorDark', 0, F + 0.7, 0.36, 1.5, 0.05, 0.25);
    kit.solid(0, 0.1, 1.5, 0.85);
  });
  stoolBench(kit, x, z, ry, F);
}
function stoolBench(kit: Kit, x: number, z: number, ry: number, F: number) {
  kit.withLocal(x, z, ry, () => {
    kit.box('cloth', 0, F + 0.45, 0.95, 0.8, 0.06, 0.34);
    for (const s of [-1, 1]) kit.box('floorDark', s * 0.34, F, 0.95, 0.05, 0.45, 0.3, 0, 0);
    kit.solid(0, 0.95, 0.8, 0.34);
  });
}

export function rug(kit: Kit, x: number, z: number, w: number, d: number, F: number, mat: MatKey = 'rug') {
  kit.box(mat, x, F, z, w, 0.012, d, 0, 0);
  kit.box('goodsYellow', x, F + 0.004, z, w - 0.25, 0.012, d - 0.25, 0, 0);
  kit.box(mat, x, F + 0.008, z, w - 0.4, 0.012, d - 0.4, 0, 0);
}

/** Perapian batu menempel dinding; ry = arah hadap (muka perapian). */
export function fireplace(kit: Kit, x: number, z: number, ry: number, F: number, topY: number) {
  kit.withLocal(x, z, ry, () => {
    kit.box('stone', 0, F, 0, 1.5, 1.25, 0.5);
    kit.box('void', 0, F, 0.2, 0.8, 0.75, 0.12, 0, 0);
    kit.box('fireRed', 0, F, 0.24, 0.5, 0.18, 0.06, 0, 0);
    kit.box('floorDark', 0, F + 1.25, 0.05, 1.7, 0.08, 0.62);
    kit.box('stone', 0, F + 1.33, -0.08, 0.9, topY - F - 1.33, 0.34);
    kit.box('stone', 0, F, 0.45, 1.7, 0.04, 0.5, 0, 0);
    kit.solid(0, 0.1, 1.7, 0.75);
  });
}

/**
 * Deretan jeruji sel dari titik a ke b (lokal), dengan pintu sel terbuka (lebar 0.9 m) di jarak `doors`
 * dari a (lebar pintu 1.1 m). Daun pintu terbuka ke sisi +z lokal deretan (untuk a→b searah +x: ke arah depan ruangan).
 */
export function bars(kit: Kit, ax: number, az: number, bx: number, bz: number, F: number, h: number, doors: number[] = []) {
  const len = Math.hypot(bx - ax, bz - az);
  const ry = Math.atan2(-(bz - az), bx - ax);
  kit.withLocal(ax, az, ry, () => {
    const ds = [...doors].sort((p, q) => p - q);
    let from = 0;
    for (const dp of ds) {
      const l = dp - 0.55;
      if (l - from > 0.05) kit.solid((from + l) / 2, 0, l - from, 0.1);
      from = dp + 0.55;
    }
    if (len - from > 0.05) kit.solid((from + len) / 2, 0, len - from, 0.1);
    kit.box('metal', len / 2, F + h - 0.06, 0, len, 0.06, 0.06, 0, 0);
    for (let x = 0.08; x < len - 0.04; x += 0.16) {
      if (ds.some((dp) => Math.abs(x - dp) < 0.55)) continue;
      kit.box('metal', x, F, 0, 0.03, h, 0.03, 0, 0);
    }
    for (const dp of ds) {
      kit.withLocal(dp + 0.55, 0, -Math.PI / 2, () => {
        kit.box('metal', 0.52, F + h - 0.14, 0, 1.04, 0.05, 0.05, 0, 0);
        kit.box('metal', 0.52, F + 0.15, 0, 1.04, 0.05, 0.05, 0, 0);
        for (let x = 0.08; x < 1.04; x += 0.16) kit.box('metal', x, F + 0.1, 0, 0.03, h - 0.24, 0.03, 0, 0);
      });
    }
  });
}

export function desk(kit: Kit, x: number, z: number, ry: number, F: number, w = 1.4) {
  kit.withLocal(x, z, ry, () => {
    kit.box('floorDark', 0, F + 0.72, 0, w, 0.06, 0.75);
    kit.box('floorDark', -w / 2 + 0.25, F, 0, 0.46, 0.72, 0.7);
    kit.box('floorDark', w / 2 - 0.06, F, 0, 0.06, 0.72, 0.7, 0, 0);
    for (let i = 0; i < 3; i++) kit.box('brass', -w / 2 + 0.25, F + 0.18 + i * 0.22, 0.36, 0.1, 0.025, 0.02, 0, 0);
    kit.box('paper', 0.15, F + 0.78, 0.05, 0.35, 0.01, 0.25, 0, 0);
    kit.solid(0, 0, w, 0.75);
  });
}

/** Meja + bangku murid (satu unit), menghadap +z lokal ry. */
export function schoolDesk(kit: Kit, x: number, z: number, ry: number, F: number) {
  kit.withLocal(x, z, ry, () => {
    kit.boxC('floorDark', 0, F + 0.68, 0.18, 0.9, 0.04, 0.42, -0.12, 0, 0);
    kit.box('floorDark', 0, F, 0.36, 0.86, 0.66, 0.04, 0, 0);
    kit.box('floorDark', 0, F + 0.38, -0.25, 0.9, 0.05, 0.3);
    kit.box('floorDark', 0, F + 0.43, -0.4, 0.9, 0.35, 0.04);
    for (const s of [-1, 1]) kit.box('metal', s * 0.42, F, -0.05, 0.03, 0.62, 0.7, 0, 0);
    kit.solid(0, -0.02, 0.92, 0.82);
  });
}

export function coatRack(kit: Kit, x: number, z: number, F: number) {
  kit.cyl('floorDark', x, F, z, 0.03, 1.8, 6, 0.03, 0);
  kit.cyl('floorDark', x, F, z, 0.22, 0.04, 8, 0.22, 0);
  kit.boxC('trimDark', x + 0.12, F + 1.65, z, 0.22, 0.35, 0.14, 0, 0, 0.4, 0);
  kit.cyl('trimDark', x - 0.1, F + 1.72, z + 0.04, 0.16, 0.08, 10, 0.12, 0);
  kit.solid(x, z, 0.3, 0.3);
}

export function sack(kit: Kit, x: number, z: number, F: number, s = 1) {
  kit.blob('paper', x, F + 0.28 * s, z, 0.3 * s, 1.1);
  kit.cyl('trimDark', x, F + 0.55 * s, z, 0.09 * s, 0.1, 6, 0.06 * s, 0);
  kit.solid(x, z, 0.55 * s, 0.55 * s);
}

export function spittoon(kit: Kit, x: number, z: number, F: number) {
  kit.cyl('brass', x, F, z, 0.13, 0.2, 10, 0.1, 0);
}

/**
 * Tangga yang BISA DINAIKI dari tepi bawah A (ax,az) ke tepi atas B (bx,bz), lebar w, dari lantai yB ke yT.
 * Tiap anak tangga = kotak lantai dari tanah (≤ 0.2 m per anak tangga). railSide = sisi pegangan (+1/−1, 0 = tidak ada).
 * Mendaftarkan titik penghubung (anak tangga pertama) untuk pencarian jalan antar-lantai menuju ruangan `upperRoom`.
 */
export function stairs(kit: Kit, ax: number, az: number, bx: number, bz: number, w: number, yB: number, yT: number, upperRoom: string, railSide = 1) {
  const len = Math.hypot(bx - ax, bz - az);
  const ry = Math.atan2(-(bz - az), bx - ax);
  const n = Math.max(2, Math.ceil((yT - yB) / 0.2));
  const rise = (yT - yB) / n;
  const tread = len / n;
  kit.withLocal(ax, az, ry, () => {
    for (let i = 0; i < n; i++) {
      const h = yB + (i + 1) * rise;
      kit.walk('floorDark', (i + 0.5) * tread, 0, tread + 0.005, w, h, 'step', false);
      kit.box('floorDark', (i + 0.5) * tread, 0, 0, tread + 0.005, h - 0.025, w);
      kit.box('floor', (i + 0.5) * tread, h - 0.03, 0, tread + 0.02, 0.03, w + 0.02, 0, 0);
    }
    if (railSide !== 0) {
      const zr = railSide * (w / 2 - 0.04);
      for (const t of [0.5, n - 0.5]) kit.box('trimDark', t * tread, yB + (t + 0.5) * rise, zr, 0.07, 0.95, 0.07, 0, 0);
      kit.boxC('trimDark', len / 2, yB + (yT - yB) / 2 + rise / 2 + 0.95, zr, Math.hypot(len, yT - yB), 0.06, 0.06, 0, 0, Math.atan2(yT - yB, len), 0);
    }
    const p = kit.toWorld(tread * 0.5, 0);
    kit.terrain.links.push({ upper: upperRoom, x: p.x, z: p.z });
  });
}

export interface HoleRect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/**
 * Lantai atas berlubang tangga: lempeng melayang di level U (persegi dalam dikurangi lubang),
 * pagar pengaman di tepi lubang kecuali tepi `open` (tempat tangga tiba), lalu ruangan `id` dengan plafon ceil.
 * Perabot di dalam furnish() otomatis bertumpu di level U.
 */
export function upperFloor(kit: Kit, r: Inner, id: string, U: number, ceil: number, hole: HoleRect, open: 'x0' | 'x1' | 'z0' | 'z1', furnish: (r2: Inner) => void, floorMat: MatKey = 'floor') {
  const r2: Inner = { x0: r.x0, x1: r.x1, zF: r.zF, zB: r.zB, F: U };
  const zMax = r.zF;
  const zMin = r.zB;
  const rects: Array<[number, number, number, number]> = [
    [r.x0, hole.z1, r.x1, zMax], // depan lubang
    [r.x0, zMin, r.x1, hole.z0], // belakang lubang
    [r.x0, hole.z0, hole.x0, hole.z1], // kiri lubang
    [hole.x1, hole.z0, r.x1, hole.z1], // kanan lubang
  ];
  kit.room(id, 0, (zMax + zMin) / 2, r.x1 - r.x0, zMax - zMin, U, ceil, () => {
    kit.atLevel(U, () => {
      for (const [x0, z0, x1, z1] of rects) {
        if (x1 - x0 > 0.01 && z1 - z0 > 0.01) kit.slab(floorMat, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 0.02, z1 - z0 + 0.02, U);
      }
      // pagar tepi lubang (tepi yang menempel dinding luar dilewati)
      const edges: Array<[typeof open, number, number, number, number]> = [
        ['x0', hole.x0, hole.z0, hole.x0, hole.z1],
        ['x1', hole.x1, hole.z0, hole.x1, hole.z1],
        ['z0', hole.x0, hole.z0, hole.x1, hole.z0],
        ['z1', hole.x0, hole.z1, hole.x1, hole.z1],
      ];
      for (const [k, ax, az, bx, bz] of edges) {
        if (k === open) continue;
        const onWall =
          (ax === bx && (Math.abs(ax - r.x0) < 0.05 || Math.abs(ax - r.x1) < 0.05)) ||
          (az === bz && (Math.abs(az - r.zB) < 0.05 || Math.abs(az - r.zF) < 0.05));
        if (onWall) continue;
        const len = Math.hypot(bx - ax, bz - az);
        const ry = Math.atan2(-(bz - az), bx - ax);
        kit.withLocal((ax + bx) / 2, (az + bz) / 2, ry, () => {
          kit.box('trimDark', 0, U + 0.9, 0, len, 0.07, 0.09, 0, 0);
          for (let x = -len / 2; x <= len / 2 + 0.01; x += len / Math.max(1, Math.round(len / 0.35))) kit.box('trimDark', x, U, 0, 0.05, 0.9, 0.05, 0, 0);
          kit.solid(0, 0, len + 0.06, 0.1);
        });
      }
      furnish(r2);
    });
  });
  return r2;
}

/** Kursi santai bersandaran empuk (sofa kecil / settee). */
export function settee(kit: Kit, x: number, z: number, ry: number, F: number, w = 1.5, mat: MatKey = 'cloth') {
  kit.withLocal(x, z, ry, () => {
    kit.box(mat, 0, F + 0.42, 0, w, 0.12, 0.6);
    kit.box(mat, 0, F + 0.54, -0.25, w, 0.45, 0.12);
    for (const s of [-1, 1]) kit.box(mat, s * (w / 2 - 0.06), F + 0.42, 0, 0.12, 0.3, 0.6);
    kit.box('floorDark', 0, F, 0, w - 0.1, 0.42, 0.5);
    kit.solid(0, 0, w, 0.62);
  });
}

/** Meja cuci (baskom + kendi) menempel dinding. */
export function washstand(kit: Kit, x: number, z: number, ry: number, F: number) {
  kit.withLocal(x, z, ry, () => {
    kit.box('floorDark', 0, F, 0, 0.8, 0.8, 0.45);
    kit.cyl('paper', 0, F + 0.8, 0.02, 0.2, 0.08, 10, 0.24);
    kit.cyl('paper', 0.25, F + 0.8, -0.08, 0.06, 0.24, 8, 0.05);
    kit.box('glass', 0, F + 1.1, -0.215, 0.5, 0.6, 0.02, 0, 0);
    kit.solid(0, 0, 0.8, 0.45);
  });
}

/** Peti / koper kayu. */
export function trunk(kit: Kit, x: number, z: number, ry: number, F: number) {
  kit.withLocal(x, z, ry, () => {
    kit.box('floorDark', 0, F, 0, 0.9, 0.45, 0.5);
    kit.cylC('floorDark', 0, F + 0.45, 0, 0.25, 0.9, 0, 0, Math.PI / 2, 10);
    kit.box('brass', 0, F, 0, 0.92, 0.06, 0.52, 0, 0);
    kit.box('brass', 0, F + 0.3, 0.26, 0.12, 0.14, 0.02, 0, 0);
    kit.solid(0, 0, 0.95, 0.55);
  });
}

/** Ranjang susun (bunk) untuk deputi. */
export function bunk(kit: Kit, x: number, z: number, ry: number, F: number) {
  kit.withLocal(x, z, ry, () => {
    for (const y of [0.3, 1.35]) {
      kit.box('floorDark', 0, F + y, 0, 0.95, 0.12, 1.95);
      kit.box('clothGreen', 0, F + y + 0.12, 0.15, 0.9, 0.08, 1.55, 0, 0);
      kit.box('paper', 0, F + y + 0.12, -0.75, 0.6, 0.1, 0.3, 0, 0);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('floorDark', sx * 0.45, F, sz * 0.95, 0.07, 1.9, 0.07, 0, 0);
    kit.solid(0, 0, 1.0, 2.0);
  });
}

/** Brankas besi. */
export function safe(kit: Kit, x: number, z: number, ry: number, F: number) {
  kit.withLocal(x, z, ry, () => {
    kit.box('metal', 0, F, 0, 0.75, 0.95, 0.7);
    kit.cylC('brass', 0.12, F + 0.55, 0.36, 0.09, 0.03, Math.PI / 2, 0, 0, 10, 0);
    kit.box('brass', -0.2, F + 0.45, 0.36, 0.05, 0.2, 0.03, 0, 0);
    kit.solid(0, 0, 0.75, 0.7);
  });
}

export function gunRack(kit: Kit, x: number, z: number, ry: number, F: number) {
  kit.withLocal(x, z, ry, () => {
    kit.box('floorDark', 0, F + 0.9, -0.05, 1.3, 1.1, 0.06);
    for (let i = 0; i < 5; i++) {
      kit.box('floorDark', -0.5 + i * 0.25, F + 0.95, 0.0, 0.05, 0.4, 0.05, 0, 0);
      kit.box('metal', -0.5 + i * 0.25, F + 1.35, 0.0, 0.025, 0.6, 0.025, 0, 0);
    }
  });
}

export function cot(kit: Kit, x: number, z: number, ry: number, F: number) {
  kit.withLocal(x, z, ry, () => {
    kit.box('floorDark', 0, F + 0.35, 0, 0.8, 0.06, 1.9);
    kit.box('clothGreen', 0, F + 0.41, 0.15, 0.78, 0.06, 1.5, 0, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('metal', sx * 0.36, F, sz * 0.88, 0.04, 0.35, 0.04, 0, 0);
    kit.solid(0, 0, 0.8, 1.9);
  });
}

export function bucket(kit: Kit, x: number, z: number, F: number, mat: MatKey = 'metal') {
  kit.cyl(mat, x, F, z, 0.15, 0.3, 10, 0.18, 0);
}

/* ───────────────────────── ISI INTERIOR ───────────────────────── */

/** Lantai atas Saloon & Sheriff (diakses lewat tangga di dalam). */
export const SALOON_U = 3.46;
export const SHERIFF_U = 3.5;

/** Saloon lantai bawah: bar panjang + rak botol, meja kartu, piano, tangga di dinding belakang ke lantai 2. */
export function furnishSaloon(kit: Kit, r: Inner) {
  const F = r.F;
  counter(kit, 3.3, -4.9, 5.2, 0.62, F, Math.PI / 2, 'floorDark', 1.08);
  shelf(kit, r.x1 - 0.25, -5.0, 5.0, 2.2, F, -Math.PI / 2, 'bottles');
  kit.box('glass', r.x1 - 0.04, F + 1.45, -5.0, 0.02, 0.7, 3.4, 0, 0); // cermin bar
  for (let i = 0; i < 5; i++) stool(kit, 2.55, -2.9 - i * 1.0, F);
  spittoon(kit, 2.45, -2.3, F);
  spittoon(kit, 2.45, -7.0, F);
  for (const [tx, tz, felt] of [
    [-3.4, -3.4, false],
    [-3.0, -6.0, true],
    [0.0, -4.9, false],
  ] as const) {
    roundTable(kit, tx, tz, 0.5, F, felt ? 'clothGreen' : 'floorDark');
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      chair(kit, tx + Math.sin(a) * 0.85, tz + Math.cos(a) * 0.85, a + Math.PI, F);
    }
  }
  kit.cyl('brass', -3.0, F + 0.78, -6.0, 0.05, 0.05, 8); // tumpukan koin
  kit.box('paper', -2.85, F + 0.775, -5.85, 0.09, 0.01, 0.13, 0.3, 0);
  piano(kit, -4.5, r.zF - 0.32, Math.PI, F);
  // tangga sepanjang dinding belakang: naik ke arah −x, tiba di bordes kiri-belakang
  stairs(kit, 1.2, r.zB + 0.5, -3.3, r.zB + 0.5, 1.0, F, SALOON_U, 'saloon2', -1);
  kit.withLocal(r.x0 + 0.02, -2.6, Math.PI / 2, () => kit.poster('painting', 0, F + 1.9, 0, 1.4, 0.9, 1));
  kit.withLocal(-2.2, r.zF - 0.03, Math.PI, () => kit.poster('wanted', 0, F + 1.7, 0, 0.5, 0.7, 3));
  rug(kit, -1.4, -3.0, 2.4, 1.6, F);
}

/** Saloon lantai 2: lorong belakang + 3 ruangan (2 kamar sewa & ruang duduk) dengan pintu ke balkon. */
export function furnishSaloonUpper(kit: Kit, r: Inner, wallTop: number) {
  const U = r.F;
  const zc = -5.9; // dinding lorong (lorong ±1.7 m di depan lubang tangga)
  const xs = 1.95; // sekat antar kamar
  kit.wallX('wallpaper', r.x0, r.x1, U, wallTop, zc, 0.12, [
    { x: -3.9, w: 1.1, y0: U, h: 2.2 },
    { x: 0, w: 1.6, y0: U, h: 2.4 },
    { x: 3.9, w: 1.1, y0: U, h: 2.2 },
  ]);
  for (const s of [-1, 1]) kit.wallZ('wallpaper', zc, r.zF, U, wallTop, s * xs, 0.12);
  // kamar kiri
  bed(kit, -4.75, -2.9, Math.PI / 2, U, 1.2, 2.0, 'goodsRed');
  washstand(kit, -2.35, -5.2, -Math.PI / 2, U);
  wardrobe(kit, -2.55, -1.3, -Math.PI / 2, U, 0.9);
  chair(kit, -3.0, -4.3, 0.6, U);
  rug(kit, -3.6, -3.2, 1.4, 1.2, U, 'clothGreen');
  // ruang duduk tengah (akses balkon)
  settee(kit, -1.5, -3.2, Math.PI / 2, U, 1.6);
  roundTable(kit, -0.2, -3.2, 0.45, U);
  chair(kit, 0.95, -2.75, -Math.PI / 2, U);
  chair(kit, 0.95, -3.7, -Math.PI / 2, U);
  rug(kit, -0.2, -3.2, 2.4, 2.0, U);
  kit.cyl('floorDark', 1.45, U, -0.8, 0.18, 0.4, 8, 0.14); // pot tanaman
  bush(kit, 1.45, U + 0.36, -0.8, 0.42);
  // kamar kanan
  bed(kit, 4.75, -2.9, -Math.PI / 2, U, 1.2, 2.0, 'goodsBlue');
  washstand(kit, 2.35, -5.2, Math.PI / 2, U);
  trunk(kit, 2.6, -1.3, Math.PI / 2, U);
  chair(kit, 3.0, -4.3, -0.6, U);
  // lorong: lukisan + tanaman
  kit.withLocal(3.5, r.zB + 0.02, 0, () => kit.poster('painting', 0, U + 1.6, 0, 1.2, 0.8, 2));
  kit.cyl('floorDark', 5.3, U, -7.3, 0.18, 0.4, 8, 0.14);
  bush(kit, 5.3, U + 0.36, -7.3, 0.42);
}

/** Kantor Sheriff lantai bawah: meja kerja, rak senapan, papan buronan, kompor, 2 sel; tangga di dinding kanan. */
export function furnishSheriff(kit: Kit, r: Inner) {
  const F = r.F;
  const zBars = -6.7;
  // deretan jeruji depan sel (2 pintu terbuka) + sekat jeruji antar sel di x = 0.4
  bars(kit, r.x0, zBars, r.x1, zBars, F, 2.3, [-2.0 - r.x0, 2.2 - r.x0]);
  bars(kit, 0.4, zBars - 0.05, 0.4, r.zB, F, 2.3);
  cot(kit, -2.6, r.zB + 1.05, 0, F);
  cot(kit, 2.6, r.zB + 1.05, 0, F);
  bucket(kit, -0.4, r.zB + 0.3, F);
  bucket(kit, 1.1, r.zB + 0.3, F);
  desk(kit, 1.2, -3.3, Math.PI, F, 1.5);
  chair(kit, 1.2, -4.05, 0, F);
  chair(kit, 1.2, -2.4, Math.PI, F);
  kit.cyl('brass', 0.7, F + 0.78, -3.35, 0.08, 0.22, 8, 0.05); // lampu minyak
  kit.box('metal', 1.7, F + 0.78, -3.4, 0.22, 0.06, 0.14, 0, 0); // borgol/kotak
  gunRack(kit, r.x0 + 0.05, -3.1, Math.PI / 2, F);
  kit.withLocal(r.x0 + 0.02, -1.3, Math.PI / 2, () => {
    kit.box('floorDark', 0, F + 1.1, -0.02, 1.3, 0.95, 0.03);
    kit.poster('wanted', -0.32, F + 1.58, 0.01, 0.5, 0.7, 1);
    kit.poster('wanted', 0.32, F + 1.58, 0.01, 0.5, 0.7, 6);
  });
  kit.withLocal(r.x0 + 0.02, -4.5, Math.PI / 2, () => kit.poster('map', 0, F + 1.8, 0, 1.0, 0.7));
  stove(kit, -2.7, -5.4, F, F + 2.9);
  shelf(kit, r.x1 - 0.25, -6.15, 0.8, 1.6, F, -Math.PI / 2, 'books');
  coatRack(kit, -1.25, -0.55, F);
  kit.withLocal(-2.45, r.zF - 0.25, Math.PI, () => {
    kit.box('floorDark', 0, F + 0.42, 0, 1.6, 0.06, 0.4);
    for (const s of [-1, 1]) kit.box('floorDark', s * 0.7, F, 0, 0.06, 0.42, 0.36, 0, 0);
    kit.solid(0, 0, 1.6, 0.4);
  });
  // tangga sepanjang dinding kanan: naik ke arah belakang (−z)
  stairs(kit, r.x1 - 0.5, -1.2, r.x1 - 0.5, -5.7, 1.0, F, SHERIFF_U, 'sheriff2', -1);
}

/** Sheriff lantai 2: kamar sheriff di depan, kamar deputi + gudang barang bukti di belakang. */
export function furnishSheriffUpper(kit: Kit, r: Inner, wallTop: number) {
  const U = r.F;
  const zp = -6.5;
  kit.wallX('plaster', r.x0, r.x1, U, wallTop, zp, 0.12, [{ x: 1.6, w: 1.1, y0: U, h: 2.2 }]);
  // kamar sheriff
  bed(kit, -2.75, -3.0, Math.PI / 2, U, 1.3, 2.0, 'goodsBlue');
  table(kit, -3.3, -1.0, 0.5, 0.45, U);
  kit.cyl('brass', -3.3, U + 0.78, -1.0, 0.06, 0.2, 8, 0.04);
  wardrobe(kit, -3.45, -5.4, Math.PI / 2, U);
  desk(kit, 0.4, -0.65, Math.PI, U, 1.3);
  chair(kit, 0.4, -1.35, 0, U);
  washstand(kit, 0.2, -6.15, 0, U);
  chair(kit, -0.9, -4.6, 0.8, U, 'cloth');
  rug(kit, -1.2, -3.0, 2.2, 1.6, U);
  kit.withLocal(r.x0 + 0.02, -3.0, Math.PI / 2, () => kit.poster('painting', 0, U + 1.7, 0, 1.1, 0.7, 0));
  // kamar deputi + barang bukti
  bunk(kit, -3.25, -8.9, 0, U);
  bunk(kit, -1.9, -8.9, 0, U);
  trunk(kit, -2.55, -7.2, 0, U);
  safe(kit, 3.3, r.zB + 0.45, 0, U);
  crate(kit, 2.0, U, r.zB + 0.45, 0.7);
  crate(kit, 2.0, U + 0.7, r.zB + 0.45, 0.55);
  shelf(kit, r.x1 - 0.24, -8.6, 1.6, 1.8, U, -Math.PI / 2, 'goods');
  table(kit, 0.7, -8.8, 0.9, 0.7, U);
  chair(kit, 0.7, -8.05, Math.PI, U);
}

/** General Store: konter + rak barang di tiga sisi, tong, karung, meja dam dekat kompor. */
export function furnishStore(kit: Kit, r: Inner) {
  const F = r.F;
  counter(kit, 1.6, -5.0, 4.6, 0.6, F, Math.PI / 2);
  kit.box('brass', 1.6, F + 1.05, -3.4, 0.32, 0.26, 0.26, 0, 0); // mesin kasir
  kit.cyl('metal', 1.6, F + 1.05, -6.4, 0.16, 0.04, 10); // timbangan
  kit.box('metal', 1.6, F + 1.09, -6.4, 0.04, 0.25, 0.04, 0, 0);
  shelf(kit, r.x1 - 0.24, -6.0, 7.6, 2.4, F, -Math.PI / 2);
  shelf(kit, r.x0 + 0.24, -6.0, 7.6, 2.2, F, Math.PI / 2);
  shelf(kit, -0.9, r.zB + 0.24, 3.0, 2.2, F, 0, 'books');
  barrel(kit, -0.6, F, -3.6);
  kit.cyl('paper', -0.6, F + 0.9, -3.6, 0.27, 0.02, 10);
  barrel(kit, -1.4, F, -2.2);
  sack(kit, -1.9, -5.0, F);
  sack(kit, -1.7, -5.6, F, 0.85);
  crate(kit, -2.3, F, -1.2, 0.6);
  crate(kit, -2.3, F + 0.6, -1.2, 0.5);
  stove(kit, 0.3, -9.0, F, F + 2.9);
  table(kit, -1.6, -8.4, 0.7, 0.7, F, 'goodsRed');
  chair(kit, -1.6, -7.7, Math.PI, F);
  chair(kit, -1.6, -9.1, 0, F);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) kit.box('trimDark', -1.83 + i * 0.15, F + 0.781, -8.63 + j * 0.15, 0.15, 0.005, 0.15, 0, 0);
}

/** Rumah keluarga: ruang tamu dengan perapian, dapur & meja makan, kamar tidur bersekat, pojok belajar. */
export function furnishHouse(kit: Kit, r: Inner, wallTop: number) {
  const F = r.F;
  const px = 1.0;
  const pz = -4.4;
  // sekat kamar tidur
  kit.wallZ('plaster', r.zB, pz, F, wallTop, px, 0.12);
  kit.wallX('plaster', px - 0.06, r.x1, F, wallTop, pz, 0.12, [{ x: 2.5, w: 1.1, y0: F, h: 2.1 }]);
  // ruang tamu
  fireplace(kit, r.x0 + 0.25, -4.25, Math.PI / 2, F, wallTop);
  rug(kit, -2.3, -3.0, 2.2, 1.8, F);
  chair(kit, -2.6, -2.6, -Math.PI / 2 - 0.4, F, 'cloth');
  kit.withLocal(-1.0, -2.0, -Math.PI / 2 - 0.3, () => {
    kit.box('cloth', 0, F + 0.42, 0, 1.5, 0.12, 0.6);
    kit.box('cloth', 0, F + 0.54, -0.25, 1.5, 0.45, 0.12);
    for (const s of [-1, 1]) kit.box('cloth', s * 0.72, F + 0.42, 0, 0.12, 0.3, 0.6);
    kit.box('floorDark', 0, F, 0, 1.4, 0.42, 0.5);
    kit.solid(0, 0, 1.5, 0.62);
  });
  coatRack(kit, -0.85, -0.6, F);
  kit.withLocal(r.x0 + 0.02, -1.6, Math.PI / 2, () => kit.poster('painting', 0, F + 1.75, 0, 0.9, 0.65, 2));
  // dapur
  stove(kit, -3.3, r.zB + 0.35, F, wallTop);
  kit.withLocal(-1.9, r.zB + 0.28, 0, () => {
    kit.box('floorDark', 0, F, 0, 1.2, 0.9, 0.5);
    kit.box('floorDark', 0, F + 1.3, 0.05, 1.2, 0.8, 0.35);
    for (let i = 0; i < 4; i++) kit.cyl(i % 2 ? 'paper' : 'goodsBlue', -0.42 + i * 0.28, F + 1.62, 0.08, 0.08, 0.14, 8);
    kit.solid(0, 0, 1.2, 0.5);
  });
  table(kit, -1.7, -6.3, 1.3, 0.85, F);
  kit.box('paper', -1.7, F + 0.781, -6.3, 1.1, 0.004, 0.65, 0, 0);
  chair(kit, -1.7, -5.55, Math.PI, F);
  chair(kit, -1.7, -7.05, 0, F);
  chair(kit, -2.65, -6.3, Math.PI / 2, F);
  chair(kit, -0.75, -6.3, -Math.PI / 2, F);
  kit.withLocal(0.55, -7.5, -Math.PI / 2, () => {
    kit.box('floorDark', 0, F, 0, 1.0, 0.85, 0.5);
    kit.cyl('metal', 0, F + 0.85, 0.02, 0.2, 0.12, 10, 0.24);
    kit.solid(0, 0, 1.0, 0.5);
  });
  // kamar tidur
  bed(kit, 2.6, r.zB + 1.05, 0, F, 1.3, 2.0, 'goodsBlue');
  wardrobe(kit, r.x1 - 0.3, -5.3, -Math.PI / 2, F);
  table(kit, 1.45, r.zB + 0.3, 0.45, 0.4, F);
  kit.cyl('brass', 1.45, F + 0.78, r.zB + 0.3, 0.06, 0.2, 8, 0.04);
  rug(kit, 2.6, -5.4, 1.6, 1.0, F, 'clothGreen');
  // pojok belajar
  desk(kit, 2.5, -0.65, Math.PI, F, 1.2);
  chair(kit, 2.5, -1.35, 0, F);
  kit.withLocal(3.45, -3.6, -Math.PI / 2, () => {
    kit.box('goodsRed', 0, F, 0, 0.9, 0.5, 0.5);
    kit.box('brass', 0, F + 0.5, 0.25, 0.2, 0.08, 0.02, 0, 0);
    kit.solid(0, 0, 0.9, 0.5);
  });
  shelf(kit, 1.5, -4.17, 0.8, 1.2, F, 0, 'books', 0.3);
}

/** Sekolah satu ruang: papan tulis, meja guru, 4×4 meja murid, kompor, rak buku. */
export function furnishSchool(kit: Kit, r: Inner) {
  const F = r.F;
  kit.walk('floorDark', 0, r.zB + 1.0, 4.4, 2.0, F + 0.18, 'step'); // panggung guru (bisa dinaiki)
  kit.box('floorDark', 0, F + 0.9, r.zB + 0.04, 3.4, 1.4, 0.06);
  kit.poster('chalk', 0, F + 1.6, r.zB + 0.075, 3.2, 1.2);
  kit.box('floorDark', 0, F + 0.85, r.zB + 0.12, 3.2, 0.04, 0.12, 0, 0);
  desk(kit, 0.6, r.zB + 1.4, 0, F + 0.18, 1.4);
  chair(kit, 0.6, r.zB + 0.75, 0, F + 0.18);
  kit.blob('goodsBlue', -0.05, F + 1.12, r.zB + 1.45, 0.14, 1); // bola dunia
  kit.cyl('brass', -0.05, F + 0.96, r.zB + 1.45, 0.06, 0.04, 6);
  kit.box('goodsRed', 1.0, F + 0.96, r.zB + 1.35, 0.12, 0.12, 0.12, 0, 0); // apel untuk guru
  kit.cyl('floorDark', -1.9, F + 0.18, r.zB + 0.9, 0.02, 2.2, 6, 0.02, 0); // tiang bendera
  kit.box('goodsRed', -1.6, F + 1.85, r.zB + 0.9, 0.6, 0.38, 0.01, 0, 0);
  for (let row = 0; row < 4; row++) {
    for (const cx of [-2.35, -1.05, 1.05, 2.35]) schoolDesk(kit, cx, -2.6 - row * 1.35, Math.PI, F);
  }
  stove(kit, r.x0 + 0.7, -1.6, F, F + 3.0);
  shelf(kit, r.x1 - 0.22, -1.7, 1.8, 1.8, F, -Math.PI / 2, 'books', 0.35);
  kit.withLocal(r.x1 - 0.02, -5.3, -Math.PI / 2, () => kit.poster('map', 0, F + 1.8, 0, 1.6, 1.0));
  for (let i = 0; i < 6; i++) kit.box('brass', -3.0 + i * 0.25, F + 1.7, r.zF - 0.05, 0.04, 0.04, 0.1, 0, 0); // gantungan mantel
  bucket(kit, r.x0 + 0.45, -0.7, F, 'floorDark');
}

/** Pos pemadam: kereta pompa tangan, gerobak gulungan selang, tangga, ember, tiang luncur. */
export function furnishFirehouse(kit: Kit, r: Inner, bayX: number) {
  const F = r.F;
  // kereta pompa tangan (menghadap pintu)
  kit.withLocal(bayX, -4.4, 0, () => {
    kit.box('fireRed', 0, F + 0.7, 0, 1.3, 0.6, 3.0);
    kit.box('brass', 0, F + 1.3, -0.4, 0.5, 0.25, 0.5);
    kit.cyl('brass', 0, F + 1.55, -0.4, 0.28, 0.55, 12, 0.18);
    kit.blob('brass', 0, F + 2.12, -0.4, 0.2, 1);
    kit.box('floorDark', 0, F + 1.9, -0.4, 2.6, 0.06, 0.08); // batang pompa
    kit.box('floorDark', 0, F + 0.6, 2.2, 0.1, 0.1, 1.6); // tongkat tarik
    for (const wz of [1.05, -1.05]) {
      for (const s of [-1, 1]) {
        kit.cylC('fireRed', s * 0.74, F + 0.55, wz, 0.55, 0.08, 0, 0, Math.PI / 2, 16);
        kit.cylC('brass', s * 0.74, F + 0.55, wz, 0.12, 0.16, 0, 0, Math.PI / 2, 8, 0);
      }
    }
    kit.solid(0, 0.3, 1.7, 3.8);
  });
  // gerobak selang
  kit.withLocal(r.x1 - 1.4, -5.2, 0, () => {
    kit.cylC('goodsYellow', 0, F + 0.65, 0, 0.42, 0.8, 0, 0, Math.PI / 2, 14);
    for (const s of [-1, 1]) kit.cylC('fireRed', s * 0.5, F + 0.6, 0, 0.6, 0.06, 0, 0, Math.PI / 2, 16);
    kit.box('floorDark', 0, F + 0.6, 1.0, 0.08, 0.08, 1.4);
    kit.solid(0, 0.2, 1.2, 1.7);
  });
  // tangga di dinding kanan
  for (let k = 0; k < 2; k++) {
    kit.withLocal(r.x1 - 0.06, -2.2 - k * 2.6, -Math.PI / 2, () => {
      for (const s of [-1, 1]) kit.box('floor', s * 0.25, F + 0.4 + k * 0.6, 0, 2.2, 0.06, 0.04, 0, 0);
      for (let i = 0; i < 7; i++) kit.box('floor', -1.0 + i * 0.33, F + 0.4 + k * 0.6, 0, 0.04, 0.5, 0.03, 0, 0);
    });
  }
  // ember di dinding kiri
  for (let i = 0; i < 5; i++) bucket(kit, r.x0 + 0.25, -1.6 - i * 0.5, F + 1.3, 'fireRed');
  kit.box('floorDark', r.x0 + 0.12, F + 1.27, -2.6, 0.2, 0.04, 2.6, 0, 0);
  // tiang luncur kuningan
  kit.cyl('brass', r.x1 - 1.0, F, r.zB + 1.0, 0.05, 4.8, 8, 0.05, 0);
  kit.cyl('rug', r.x1 - 1.0, F, r.zB + 1.0, 0.55, 0.04, 12, 0.55, 0);
  kit.solid(r.x1 - 1.0, r.zB + 1.0, 0.14, 0.14);
  // bangku + helm + sepatu bot
  kit.withLocal(r.x0 + 0.3, -4.9, Math.PI / 2, () => {
    kit.box('floorDark', 0, F + 0.42, 0, 1.8, 0.06, 0.4);
    for (const s of [-1, 1]) kit.box('floorDark', s * 0.8, F, 0, 0.06, 0.42, 0.36, 0, 0);
    for (let i = 0; i < 3; i++) {
      kit.blob('fireRed', -0.55 + i * 0.55, F + 0.56, 0, 0.13, 0.6);
      kit.box('trimDark', -0.6 + i * 0.55, F, 0.32, 0.12, 0.3, 0.2, 0, 0);
      kit.box('trimDark', -0.45 + i * 0.55, F, 0.32, 0.12, 0.3, 0.2, 0, 0);
    }
    kit.solid(0, 0.1, 1.8, 0.6);
  });
  desk(kit, 1.2, r.zB + 0.45, 0, F, 1.2);
  chair(kit, 1.2, r.zB + 1.15, Math.PI, F);
  kit.withLocal(r.x0 + 0.02, -7.2, Math.PI / 2, () => kit.poster('notice', 0, F + 1.9, 0, 1.4, 0.9, 4));
}
