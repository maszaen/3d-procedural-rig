/**
 * mountain.ts — Gunung Pinecrest: massif tinggi (±265 m) di barat Pinecrest yang BISA DIDAKI.
 *
 * Bentuk: profil gaussian (landai di kaki & puncak, curam di pinggang) + punggungan memancar (ridged noise) +
 * puncak sekunder + tonjolan batu; jejak kaki tak bulat. Jalan gunung melingkar naik dengan kemiringan tetap
 * (JALAN_GRADE) dipahat sebagai bangku datar di lereng. Fisika (`addField`) & mesh visual memakai GRID TINGGI YANG
 * SAMA (sel 2 m) → kaki selalu tepat di permukaan yang terlihat.
 */
import * as THREE from 'three';
import type { Kit } from './kit';
import { tree } from './props';

export const MOUNTAIN = {
  cx: -645,
  cz: -320,
  /** radius kaki gunung (m) */
  R: 300,
  /** tinggi puncak utama (m) */
  peak: 265,
  cell: 2,
} as const;
const GRADE = 0.14;
const TRAIL_HALF = 2.2; // setengah lebar bangku jalan
const TRAIL_FADE = 12; // jarak pudar ke lereng asli (lebar → galian/timbunan menurun bertahap, tanpa tangga)
const SNOW_LINE = 215;
const TREE_LINE = 165;

/* ───────── noise deterministik ───────── */
function hash2(ix: number, iz: number) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x: number, z: number) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return (a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz) * 2 - 1;
}
function fbm(x: number, z: number, oct: number) {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f, z * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}
/** ridged: 1 − |noise| → garis punggungan tajam */
function ridged(x: number, z: number, oct: number) {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    const n = 1 - Math.abs(vnoise(x * f + 17.3 * i, z * f - 9.1 * i));
    s += a * n * n;
    f *= 2.1;
    a *= 0.5;
  }
  return s;
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Tinggi gunung mentah (tanpa jalan). */
function rawHeight(x: number, z: number) {
  const M = MOUNTAIN;
  // domain warp: koordinat dibengkokkan noise besar → punggungan & lembah berkelok alami (bukan kerucut)
  const wx = x + 55 * fbm(x / 230 + 3.1, z / 230 - 1.7, 3);
  const wz = z + 55 * fbm(x / 230 - 5.2, z / 230 + 2.4, 3);
  const dx0 = wx - M.cx;
  const dz0 = wz - M.cz;
  // massif lonjong & miring (sumbu panjang ±35° dari barat-timur)
  const ca = Math.cos(0.6);
  const sa = Math.sin(0.6);
  const dx = (dx0 * ca + dz0 * sa) / 1.18;
  const dz = (-dx0 * sa + dz0 * ca) / 0.86;
  const th = Math.atan2(dz, dx);
  // jejak kaki tak bulat
  const Rth = M.R * (1 + 0.11 * Math.sin(3 * th + 1.2) + 0.07 * Math.sin(5 * th + 2.6) + 0.04 * Math.sin(8 * th + 0.4));
  const rho = Math.hypot(dx, dz) / Rth;
  if (rho >= 1.05) return 0;
  const foot = 1 - smooth(0.8, 1.02, rho);
  let h = M.peak * Math.exp(-((rho * 2.05) ** 2)) * foot;
  // punggungan tajam & lembah/jurang (ridged) — kuat di pinggang & bahu, nol di kaki; puncak tetap bergerigi
  const belt = Math.sin(Math.PI * Math.min(1, rho * 1.1 + 0.08)) * foot;
  h += 85 * (ridged(wx / 150, wz / 150, 5) - 0.5) * belt;
  h += 22 * (ridged(wx / 55, wz / 55, 3) - 0.5) * belt;
  h += 7 * fbm(x / 30, z / 30, 4) * foot;
  // puncak sekunder di barat laut + bahu di selatan
  const s1 = Math.hypot(x - (M.cx - 140), z - (M.cz - 120));
  h += 150 * Math.exp(-((s1 / 85) ** 2));
  const s2 = Math.hypot(x - (M.cx + 40), z - (M.cz + 160));
  h += 70 * Math.exp(-((s2 / 70) ** 2));
  // tidak masuk danau (tepi danau z = 30): kaki gunung memudar ke tanah datar sebelum z ≈ +15
  h *= 1 - smooth(-30, 15, z);
  return Math.max(0, h);
}

/* ───────── jalan gunung melingkar (kemiringan tetap) ───────── */
export interface TrailPt {
  x: number;
  z: number;
  h: number;
}
let TRAIL: TrailPt[] | null = null;
/** puncak tertinggi sebenarnya (dihitung saat jalan dibuat) */
let PEAK: { x: number; z: number; h: number } | null = null;
export function mountainPeak() {
  mountainTrail();
  return PEAK!;
}
/** Jalan: mulai di kaki timur (menghadap Pinecrest), melingkar berlawanan jarum jam naik GRADE sampai dekat puncak. */
export function mountainTrail(): TrailPt[] {
  if (TRAIL) return TRAIL;
  const M = MOUNTAIN;
  const pts: TrailPt[] = [];
  // puncak SEBENARNYA (setelah domain warp & puncak sekunder) — spiral memutari titik ini sampai dataran puncak
  let pk: { x: number; z: number; h: number } = { x: M.cx, z: M.cz, h: 0 };
  for (let x = M.cx - M.R * 1.2; x <= M.cx + M.R * 1.2; x += 6)
    for (let z = M.cz - M.R * 1.2; z <= M.cz + M.R * 1.2; z += 6) {
      const h = rawHeight(x, z);
      if (h > pk.h) pk = { x, z, h };
    }
  for (let it = 0; it < 3; it++) {
    const st = 6 / (it + 2);
    const base = { ...pk };
    for (let dx = -6; dx <= 6; dx += st)
      for (let dz = -6; dz <= 6; dz += st) {
        const h = rawHeight(base.x + dx, base.z + dz);
        if (h > pk.h) pk = { x: base.x + dx, z: base.z + dz, h };
      }
  }
  PEAK = pk;
  // radius dari puncak di arah th di mana lereng setinggi target (pindai dari luar ke dalam: perpotongan pertama)
  const RMAX = M.R * 1.6;
  const radiusAt = (th: number, target: number) => {
    const ux = Math.cos(th);
    const uz = Math.sin(th);
    let prev = RMAX;
    for (let r = RMAX; r > 3; r -= 3) {
      if (rawHeight(pk.x + ux * r, pk.z + uz * r) >= target) {
        let lo = r;
        let hi = prev;
        for (let i = 0; i < 18; i++) {
          const mid = (lo + hi) / 2;
          if (rawHeight(pk.x + ux * mid, pk.z + uz * mid) >= target) lo = mid;
          else hi = mid;
        }
        return (lo + hi) / 2;
      }
      prev = r;
    }
    return 3;
  };
  // mulai di kaki TENGGARA (di luar bukit Pinecrest); saat melingkar lewat sisi timur jalan sudah ±25 m (> bukit 18 m)
  // sudut awal = arah dari puncak ke kaki tenggara (di luar bukit Pinecrest)
  // mulai di kaki TIMUR LAUT, menghadap Pinecrest tapi di utara bukitnya (bukit Pinecrest z −207…−17)
  let th = Math.atan2(-260 - pk.z, -385 - pk.x);
  let h = 1.5;
  const step = 2;
  for (let guard = 0; guard < 6000 && h < pk.h - 5; guard++) {
    const r = radiusAt(th, h);
    // dekat puncak putaran terlalu rapat (saling tumpang) → berhenti; sisanya dataran puncak (lihat grid())
    if (r < 14) break;
    pts.push({ x: pk.x + Math.cos(th) * r, z: pk.z + Math.sin(th) * r, h });
    th -= step / Math.max(25, r); // berlawanan arah jarum jam dilihat dari atas
    h += GRADE * step;
  }
  TRAIL = pts;
  return pts;
}

/* ───────── grid tinggi bersama (fisika + visual) ───────── */
interface Grid {
  x0: number;
  z0: number;
  nx: number;
  nz: number;
  h: Float32Array;
}
let GRID: Grid | null = null;
function grid(): Grid {
  if (GRID) return GRID;
  const M = MOUNTAIN;
  const c = M.cell;
  const span = M.R * 1.15 + 20;
  const x0 = M.cx - span;
  const z0 = M.cz - span;
  const nx = Math.ceil((2 * span) / c) + 1;
  const nz = nx;
  const h = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = rawHeight(x0 + i * c, z0 + j * c);
  // Puncak = titik TERTINGGI: dalam 70 m dari puncak, tanah dibatasi MENURUN dari dataran (−0.6 m/m) sebelum jalan
  // dipahat → tidak ada bibir/punggungan yang lebih tinggi dari dataran (bukan kawah).
  const trail0 = mountainTrail();
  const pk = mountainPeak();
  const plateau = trail0[trail0.length - 1].h;
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const d = Math.hypot(x0 + i * c - pk.x, z0 + j * c - pk.z);
      if (d > 70) continue;
      const cap = plateau - Math.max(0, d - 12) * 0.6;
      const id = j * nx + i;
      if (h[id] > cap) h[id] = cap;
    }
  // pahat jalan: bangku datar selebar TRAIL_HALF, memudar ke lereng asli sampai TRAIL_FADE
  const trail = mountainTrail();
  const w = new Float32Array(nx * nz);
  const th = new Float32Array(nx * nz);
  const R = Math.ceil(TRAIL_FADE / c) + 1;
  for (const p of trail) {
    const ci = Math.round((p.x - x0) / c);
    const cj = Math.round((p.z - z0) / c);
    for (let dj = -R; dj <= R; dj++) {
      for (let di = -R; di <= R; di++) {
        const i = ci + di;
        const j = cj + dj;
        if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
        const d = Math.hypot(x0 + i * c - p.x, z0 + j * c - p.z);
        const k = d <= TRAIL_HALF ? 1 : 1 - smooth(TRAIL_HALF, TRAIL_FADE, d);
        const id = j * nx + i;
        if (k > w[id]) {
          w[id] = k;
          th[id] = p.h;
        }
      }
    }
  }
  for (let id = 0; id < h.length; id++) if (w[id] > 0) h[id] = h[id] + (th[id] - h[id]) * w[id];
  // haluskan ZONA PERALIHAN bangku jalan ↔ lereng asli (bukan permukaan jalannya) → tidak ada pola gigi gergaji
  for (let pass = 0; pass < 5; pass++) {
    const src = h.slice();
    for (let j = 1; j < nz - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const id = j * nx + i;
        if (w[id] <= 0.02 || w[id] >= 0.97) continue;
        let sum = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) sum += src[id + dj * nx + di];
        h[id] = sum / 9;
      }
  }
  // dataran puncak rata (12 m, memudar ke 20 m) — terakhir, setelah jalan dipahat
  for (let jj = 0; jj < nz; jj++)
    for (let ii = 0; ii < nx; ii++) {
      const d = Math.hypot(x0 + ii * c - pk.x, z0 + jj * c - pk.z);
      if (d >= 20) continue;
      const id = jj * nx + ii;
      h[id] = h[id] + (plateau - h[id]) * (1 - smooth(12, 20, d));
    }
  GRID = { x0, z0, nx, nz, h };
  return GRID;
}
/** Tinggi gunung (bilinear dari grid yang sama dengan mesh). */
export function mountainHeight(x: number, z: number) {
  const g = grid();
  const c = MOUNTAIN.cell;
  const fx = (x - g.x0) / c;
  const fz = (z - g.z0) / c;
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= g.nx - 1 || j >= g.nz - 1) return 0;
  const tx = fx - i;
  const tz = fz - j;
  const a = g.h[j * g.nx + i];
  const b = g.h[j * g.nx + i + 1];
  const cc = g.h[(j + 1) * g.nx + i];
  const d = g.h[(j + 1) * g.nx + i + 1];
  // segitiga sama dengan pembagian quad PlaneGeometry (a,c,b) & (c,d,b) → fisika = visual
  if (tx + tz <= 1) return a + (b - a) * tx + (cc - a) * tz;
  return d + (cc - d) * (1 - tx) + (b - d) * (1 - tz);
}
function trailDist(x: number, z: number) {
  let best = Infinity;
  for (const p of mountainTrail()) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** Jejak kaki gunung untuk menyaring objek lain (mis. kerucut gunung latar). */
export function inMountainFootprint(x: number, z: number, margin = 0) {
  return Math.hypot(x - MOUNTAIN.cx, z - MOUNTAIN.cz) < MOUNTAIN.R * 1.2 + margin;
}

/* ───────── perakitan: medan fisika + batu + pohon + penanda ───────── */
export function buildMountain(kit: Kit) {
  const g = grid();
  const c = MOUNTAIN.cell;
  kit.terrain.addField(g.x0, g.z0, g.x0 + (g.nx - 1) * c, g.z0 + (g.nz - 1) * c, mountainHeight);
  kit.setFrame(0, 0, 0);
  const trail = mountainTrail();
  let seed = 90210;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967295;
  };
  const slopeAt = (x: number, z: number) => {
    const e = 1.5;
    return Math.hypot(mountainHeight(x + e, z) - mountainHeight(x - e, z), mountainHeight(x, z + e) - mountainHeight(x, z - e)) / (2 * e);
  };
  const M = MOUNTAIN;
  // hanya cek jarak-ke-jalan untuk kandidat (mahal) setelah lolos saringan murah
  const sampleXZ = () => {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * M.R * 1.1;
    return [M.cx + Math.cos(a) * r, M.cz + Math.sin(a) * r] as const;
  };

  // pinus: rapat di lereng bawah, menipis ke batas pohon; tidak di lereng sangat curam & tidak di jalan
  let placed = 0;
  for (let tries = 0; tries < 9000 && placed < 1300; tries++) {
    const [x, z] = sampleXZ();
    const h = mountainHeight(x, z);
    if (h < 0.5 || h > TREE_LINE + 20 * rnd()) continue;
    if (rnd() > 1 - (h / TREE_LINE) ** 2 * 0.85) continue;
    if (slopeAt(x, z) > 0.95) continue;
    if (x > -345 && z > -235) continue; // jangan masuk hutan/kota Pinecrest
    if (trailDist(x, z) < 5.5) continue;
    const s = 0.9 + rnd() * 0.9 * (1 - 0.4 * (h / TREE_LINE));
    tree(kit, x, z, s, true, rnd());
    placed++;
  }
  // semak rendah di sela pinus
  for (let i = 0, n = 0; i < 3000 && n < 420; i++) {
    const [x, z] = sampleXZ();
    const h = mountainHeight(x, z);
    if (h < 0.5 || h > TREE_LINE + 30 || slopeAt(x, z) > 0.8 || trailDist(x, z) < 3.5) continue;
    kit.blob(rnd() < 0.5 ? 'leaf' : 'leafPine', x, h - 0.15, z, 0.5 + rnd() * 0.7, 0.55, 1);
    n++;
  }
  // batu: makin banyak di atas & di lereng curam; batu besar padat
  for (let i = 0, n = 0; i < 6000 && n < 800; i++) {
    const [x, z] = sampleXZ();
    const h = mountainHeight(x, z);
    if (h < 0.3) continue;
    const sl = slopeAt(x, z);
    const want = 0.15 + 0.5 * Math.min(1, h / M.peak) + 0.4 * Math.min(1, sl);
    if (rnd() > want) continue;
    const big = rnd() < 0.18;
    const sx = big ? 1.6 + rnd() * 2.4 : 0.35 + rnd() * 0.9;
    // jarak dari jalan menurut ukuran batu (benda padat batu besar selebar ±1.4·sx tidak boleh menjorok ke badan jalan)
    if (trailDist(x, z) < TRAIL_HALF + 1.2 + sx * (big ? 0.9 : 0.6)) continue;
    const sy = sx * (0.45 + rnd() * 0.4);
    const sz = sx * (0.7 + rnd() * 0.5);
    // dibenamkan sesuai kemiringan: di lereng curam sisi atas batu tertanam, sisi bawah tidak menggantung
    kit.rock(rnd() < 0.55 ? 'rock' : 'rockDark', x, h - sy * (0.35 + 0.55 * Math.min(1.2, sl)), z, sx, sy, sz, rnd() * 6.28);
    if (big) kit.solid(x, z, sx * 1.4, sz * 1.4, 0, h + sy * 0.6);
    n++;
  }
  // penanda: papan jalan di kaki gunung & tugu batu + tiang bendera di puncak
  const t0 = trail[0];
  const t1 = trail[3];
  const yaw = Math.atan2(t1.x - t0.x, t1.z - t0.z);
  kit.setFrame(t0.x + Math.cos(yaw) * 3.4, t0.z - Math.sin(yaw) * 3.4, yaw);
  kit.cyl('trunk', 0, mountainHeight(t0.x, t0.z) - 0.2, 0, 0.12, 2.6, 8);
  kit.sign('JALUR PUNCAK', 0, mountainHeight(t0.x, t0.z) + 2.1, 0.13, 2.4, 0.5);
  kit.setFrame(0, 0, 0);
  const pk = mountainPeak();
  const top = { x: pk.x, z: pk.z, h: mountainHeight(pk.x, pk.z) };
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    const r = 0.9 - (k % 3) * 0.25;
    kit.rock('rock', top.x + Math.cos(a) * r, top.h + (k % 3) * 0.4, top.z + Math.sin(a) * r, 0.55, 0.4, 0.5, a);
  }
  kit.cyl('trunk', top.x, top.h, top.z, 0.06, 3.4, 6);
  kit.box('cloth', top.x + 0.45, top.h + 2.75, top.z, 0.8, 0.5, 0.03);
}

/* ───────── mesh visual (grid yang sama) ───────── */
export function buildMountainMesh(tex?: THREE.Texture, gradientMap?: THREE.Texture): THREE.Mesh {
  const g = grid();
  const c = MOUNTAIN.cell;
  const W = (g.nx - 1) * c;
  const D = (g.nz - 1) * c;
  const geo = new THREE.PlaneGeometry(W, D, g.nx - 1, g.nz - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const cx = g.x0 + W / 2;
  const cz = g.z0 + D / 2;
  // PlaneGeometry setelah rotateX: baris pertama di z = −D/2 (j = 0) → cocok dengan indeks grid
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx;
    const z = pos.getZ(i) + cz;
    const ii = Math.round((x - g.x0) / c);
    const jj = Math.round((z - g.z0) / c);
    const h = g.h[jj * g.nx + ii];
    // di luar gunung turun sedikit di bawah tanah dasar agar tidak berkedip (z-fight) dengan bidang tanah
    pos.setY(i, h > 0.05 ? h : -0.08); // di luar gunung tepat di bawah tanah dasar → tepi mulus, tidak bergerigi
  }
  geo.computeVertexNormals();
  // UV ruang-dunia (1 ulangan / 6 m); permukaan tegak memakai tinggi (v = y) agar tekstur tidak tertarik jadi garis
  const uvA = geo.attributes.uv as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx;
    const z = pos.getZ(i) + cz;
    const ny = nrm.getY(i);
    if (ny < 0.6) {
      const ax = Math.abs(nrm.getX(i));
      const az = Math.abs(nrm.getZ(i));
      uvA.setXY(i, (ax > az ? z : x) / 6, pos.getY(i) / 6);
    } else uvA.setXY(i, x / 6, z / 6);
  }
  const trail = mountainTrail();
  const tHash = new Map<number, TrailPt[]>();
  for (const p of trail) {
    const k = Math.floor(p.x / 8) * 100000 + Math.floor(p.z / 8);
    let a = tHash.get(k);
    if (!a) tHash.set(k, (a = []));
    a.push(p);
  }
  const nearTrail = (x: number, z: number) => {
    let best = Infinity;
    const bx = Math.floor(x / 8);
    const bz = Math.floor(z / 8);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const a = tHash.get((bx + i) * 100000 + bz + j);
        if (a) for (const p of a) best = Math.min(best, (p.x - x) ** 2 + (p.z - z) ** 2);
      }
    return Math.sqrt(best);
  };
  const dirt = new THREE.Color('#9a7b55');
  const townGround = new THREE.Color('#a9a46f');
  const col = new Float32Array(pos.count * 3);
  const grass = new THREE.Color('#7d8b4e');
  const forest = new THREE.Color('#5f6d3c');
  const rock = new THREE.Color('#a39b8d');
  const rockDark = new THREE.Color('#87807a');
  const snow = new THREE.Color('#eef1f4');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + cx;
    const z = pos.getZ(i) + cz;
    const h = Math.max(0, pos.getY(i));
    const ny = nrm.getY(i);
    const steep = 1 - ny; // 0 datar … 1 tegak
    const n = fbm(x / 22, z / 22, 3);
    tmp.copy(grass).lerp(forest, smooth(20, 90, h + 25 * n));
    tmp.lerp(rock, smooth(TREE_LINE - 20, TREE_LINE + 35, h + 30 * n));
    tmp.lerp(rockDark, smooth(0.28, 0.5, steep + 0.08 * n));
    const snowK = smooth(SNOW_LINE - 15, SNOW_LINE + 20, h + 22 * n) * (1 - smooth(0.32, 0.55, steep));
    tmp.lerp(snow, snowK);
    // kaki gunung menyatu dengan warna tanah kota (tanpa garis potong warna)
    tmp.lerp(townGround, 1 - smooth(0.2, 4, h));
    // jalur pendakian: tanah cokelat terinjak (tepi memudar)
    tmp.lerp(dirt, 1 - smooth(TRAIL_HALF - 0.6, TRAIL_HALF + 0.9, nearTrail(x, z)));
    col[i * 3] = tmp.r;
    col[i * 3 + 1] = tmp.g;
    col[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (tex) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
  }
  // toon seperti material kota (sisi teduh tetap terbaca, tidak hitam pekat)
  const mat = gradientMap
    ? new THREE.MeshToonMaterial({ vertexColors: true, map: tex ?? null, gradientMap })
    : new THREE.MeshStandardMaterial({ vertexColors: true, map: tex ?? null, roughness: 1, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(cx, 0, cz);
  mesh.receiveShadow = true;
  mesh.name = 'PinecrestMountain';
  return mesh;
}
