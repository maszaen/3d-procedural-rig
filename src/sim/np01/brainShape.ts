/**
 * np01/brainShape.ts — Matematika murni (tanpa three.js / DOM) untuk otak prosedural np01.
 * Dipakai oleh generator offline (`scripts/np01/gen_brain.ts`, node --experimental-strip-types) DAN runtime.
 *
 * Satuan: milimeter. Sumbu lokal hemisfer: x = lateral (+ menjauhi garis tengah), y = atas, z = depan (anterior).
 * Hemisfer kanan dipasang di +x dunia, kiri dicerminkan.
 *
 * Anatomi yang dibentuk eksplisit (sebelum pola gyri reaction-diffusion):
 *   • dinding medial rata (fisura longitudinal), permukaan orbital frontal rata, tentorium (bawah oksipital) rata
 *   • lobus temporal turun di bawah fisura Sylvius, kutub temporal membulat, takik antara kutub temporal & frontal
 *   • fisura Sylvius (lateral), sulcus sentral + presentral + postsentral (dipaku sebagai sulcus pada solver RD)
 */

export interface Ico {
  /** posisi satuan (unit sphere) xyz */
  pos: Float32Array;
  idx: Uint32Array;
  /** jumlah vertex level sebelumnya (vertex [0, prevCount) identik dengan level sebelumnya) */
  prevCount: number;
  /** untuk vertex baru i ≥ prevCount: orang tua titik tengah (indeks level sebelumnya) */
  midA: Uint32Array;
  midB: Uint32Array;
}

/** Icosphere berindeks; urutan vertex stabil antar level (level n memuat semua vertex level n−1 di depan). */
export function icosphere(level: number): Ico {
  const t = (1 + Math.sqrt(5)) / 2;
  let verts: number[] = [
    -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0,
    0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t,
    t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1,
  ];
  for (let i = 0; i < verts.length; i += 3) {
    const l = Math.hypot(verts[i], verts[i + 1], verts[i + 2]);
    verts[i] /= l; verts[i + 1] /= l; verts[i + 2] /= l;
  }
  let faces: number[] = [
    0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11,
    1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
    3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
    4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
  ];
  let prevCount = 12;
  let midA: number[] = [];
  let midB: number[] = [];
  for (let L = 0; L < level; L++) {
    prevCount = verts.length / 3;
    midA = [];
    midB = [];
    const cache = new Map<number, number>();
    const mid = (a: number, b: number) => {
      const lo = Math.min(a, b), hi = Math.max(a, b);
      const key = lo * 4194304 + hi;
      const hit = cache.get(key);
      if (hit !== undefined) return hit;
      const x = verts[a * 3] + verts[b * 3], y = verts[a * 3 + 1] + verts[b * 3 + 1], z = verts[a * 3 + 2] + verts[b * 3 + 2];
      const l = Math.hypot(x, y, z);
      const id = verts.length / 3;
      verts.push(x / l, y / l, z / l);
      midA.push(lo);
      midB.push(hi);
      cache.set(key, id);
      return id;
    };
    const nf: number[] = [];
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i], b = faces[i + 1], c = faces[i + 2];
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      nf.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    faces = nf;
  }
  return {
    pos: new Float32Array(verts),
    idx: new Uint32Array(faces),
    prevCount,
    midA: new Uint32Array(midA),
    midB: new Uint32Array(midB),
  };
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const smooth = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
/** max halus (polynomial smooth max, lebar k mm) */
const smax = (a: number, b: number, k: number) => {
  const h = clamp(0.5 + (0.5 * (a - b)) / k, 0, 1);
  return b + (a - b) * h + k * h * (1 - h);
};

/** Jarak (mm) pusat hemisfer ke garis tengah. Dinding medial berada di x lokal = −MEDIAL_X → celah fisura 2·(HEMI_CX − MEDIAL_X). */
export const HEMI_CX = 35.5;
const MEDIAL_X = 34.7;

/** Tinggi fisura Sylvius pada permukaan lateral sebagai fungsi z (mm, lokal hemisfer). */
export function sylvianY(z: number) {
  return -11 + 0.42 * (26 - z) * smooth(-40, 26, z) + 4 * smooth(-10, -32, z);
}
/** z sulcus sentral sebagai fungsi tinggi y (miring ke depan-bawah, sedikit berliku). */
export function centralZ(y: number) {
  return -9 + 0.34 * (44 - y) + 2.2 * Math.sin(y * 0.21);
}

export interface ShapeOut {
  x: number;
  y: number;
  z: number;
  /** 0..1: kekuatan "sulcus terpaku" (Sylvius/sentral/presentral/postsentral) untuk solver RD & kedalaman */
  pin: number;
  /** kedalaman alur eksplisit (mm, positif = ke dalam) */
  groove: number;
  /** 0..1 permukaan lateral (bukan medial/bawah) */
  lateral: number;
}

/** Bentuk dasar hemisfer serebrum dari arah satuan d (hemisfer lokal, x>0 lateral). */
export function hemiBase(dx: number, dy: number, dz: number, out: ShapeOut): ShapeOut {
  const ax = 36.5;
  const ay = dy > 0 ? 46 : 41;
  const az = dz > 0 ? 79 : 82;
  // penampang koronal berbentuk "D": elipsoid berpusat di medial (−14 mm) bersumbu lateral besar,
  // lalu dipotong bidang garis tengah → dinding medial lebar & rata, puncak hemisfer ±21 mm dari garis tengah.
  let x = -14 + dx * (ax + 13.5), y = dy * ay, z = dz * az;

  // Siluet atas anatomis: terlebar di parietal (z ≈ −25), frontal lebih sempit membulat, kutub oksipital meruncing.
  const zz = dz * az;
  const widthK = 1 + 0.07 * Math.exp(-((zz + 25) * (zz + 25)) / 900) - 0.1 * smooth(25, 75, zz) - 0.16 * smooth(-50, -82, zz);
  x *= widthK;
  y -= 5 * smooth(-45, -80, zz) * smooth(-0.2, 0.6, dy);
  // Permukaan dorsal dekat garis tengah lebar & rata (girus frontal superior memanjang), bukan membulat ke dalam.
  x += 3.5 * smooth(0.35, 0.9, dy) * smooth(0.1, -0.7, dx);

  // Lobus temporal: menonjol ke lateral di bawah Sylvius.
  const temporal = smooth(36, 22, z) * smooth(-48, -30, z) * smooth(2, 16, x);
  x *= 1 + 0.07 * temporal * smooth(0, -26, y);

  // Batas bawah per region: orbital frontal rata (−18), lobus temporal turun (−42), tentorium oksipital (−23).
  const tMask = smooth(33, 24, z) * smooth(-2, 14, x);
  let yb = -18 + (-42 + 18) * tMask;
  yb = yb + (-24 - yb) * smooth(-30, -50, z) * (1 - 0.5 * tMask);
  y = smax(y, yb, 5);

  // Kutub temporal membulat: potong lancip depan-bawah, takik antara kutub temporal & lobus frontal.
  const notch = smooth(24, 34, z) * smooth(-12, -26, y) * smooth(4, 18, x);
  z -= 9 * notch;

  // Dinding medial rata (fisura longitudinal).
  x = smax(x, -MEDIAL_X, 2.2);

  const lateral = smooth(-6, 14, x) * smooth(yb + 2, yb + 12, y);

  // ── Alur eksplisit ──
  let groove = 0;
  let pin = 0;
  // Fisura Sylvius (lateral, dalam).
  const ys = sylvianY(z);
  const dS = Math.abs(y - ys);
  const sylvSpan = smooth(-36, -24, z) * smooth(36, 28, z) * smooth(6, 20, x);
  const sylv = Math.exp(-(dS * dS) / (2 * 2.2 * 2.2)) * sylvSpan;
  groove += 15 * sylv;
  pin = Math.max(pin, smooth(0.25, 0.7, Math.exp(-(dS * dS) / (2 * 3.2 * 3.2)) * sylvSpan));
  // Sulcus sentral + presentral + postsentral (di atas Sylvius).
  const above = smooth(ys + 3, ys + 9, y);
  const zc = centralZ(y);
  const dorsal = above * smooth(-MEDIAL_X + 1, -MEDIAL_X + 8, x);
  const lineGroove = (zz: number, depth: number, w: number) => {
    const d = Math.abs(z - zz);
    const g = Math.exp(-(d * d) / (2 * w * w)) * dorsal;
    groove += depth * g;
    pin = Math.max(pin, smooth(0.3, 0.75, Math.exp(-(d * d) / (2 * (w + 1) * (w + 1))) * dorsal));
  };
  lineGroove(zc, 10, 1.3);

  out.x = x; out.y = y; out.z = z; out.pin = pin; out.groove = groove; out.lateral = lateral;
  return out;
}

/**
 * Gray–Scott reaction-diffusion pada graf mesh (Laplacian ternormalisasi, bobot 1/len²).
 * Mengembalikan V (pola labirin = gyri). `pin` menahan alur eksplisit sebagai sulcus (V = 0).
 */
export function grayScottOnMesh(
  pos: Float32Array,
  idx: Uint32Array,
  pin: Float32Array,
  seed: number,
  iters: number,
  params = { F: 0.029, k: 0.057, Du: 0.55, Dv: 0.275, dt: 1.0 }
): Float32Array {
  const n = pos.length / 3;
  // tetangga unik
  const nb: Set<number>[] = Array.from({ length: n }, () => new Set<number>());
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    nb[a].add(b); nb[a].add(c); nb[b].add(a); nb[b].add(c); nb[c].add(a); nb[c].add(b);
  }
  const off = new Uint32Array(n + 1);
  for (let i = 0; i < n; i++) off[i + 1] = off[i] + nb[i].size;
  const nbi = new Uint32Array(off[n]);
  const nbw = new Float32Array(off[n]);
  for (let i = 0; i < n; i++) {
    let k = off[i], sw = 0;
    for (const j of nb[i]) {
      const dx = pos[j * 3] - pos[i * 3], dy = pos[j * 3 + 1] - pos[i * 3 + 1], dz = pos[j * 3 + 2] - pos[i * 3 + 2];
      const w = 1 / Math.max(1e-6, dx * dx + dy * dy + dz * dz);
      nbi[k] = j;
      nbw[k] = w;
      sw += w;
      k++;
    }
    for (let q = off[i]; q < off[i + 1]; q++) nbw[q] /= sw;
  }
  const rnd = mulberry32(seed);
  let U = new Float32Array(n).fill(1);
  let V = new Float32Array(n);
  // benih: bercak berjari-jari ±4.5 mm di titik acak (titik tunggal akan padam oleh difusi)
  const seeds = Math.max(40, Math.round(n / 260));
  for (let s = 0; s < seeds; s++) {
    const c = Math.floor(rnd() * n);
    const cx = pos[c * 3], cy = pos[c * 3 + 1], cz = pos[c * 3 + 2];
    for (let i = 0; i < n; i++) {
      const dx = pos[i * 3] - cx, dy = pos[i * 3 + 1] - cy, dz = pos[i * 3 + 2] - cz;
      if (dx * dx + dy * dy + dz * dz < 20) { U[i] = 0.5; V[i] = 0.25 + rnd() * 0.05; }
    }
  }
  let U2 = new Float32Array(n), V2 = new Float32Array(n);
  const { F, k, Du, Dv, dt } = params;
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < n; i++) {
      let lu = 0, lv = 0;
      const u = U[i], v = V[i];
      for (let q = off[i]; q < off[i + 1]; q++) {
        const j = nbi[q], w = nbw[q];
        lu += w * (U[j] - u);
        lv += w * (V[j] - v);
      }
      const uvv = u * v * v;
      let nu = u + dt * (Du * lu - uvv + F * (1 - u));
      let nv = v + dt * (Dv * lv + uvv - (F + k) * v);
      const p = pin[i];
      if (p > 0) { nu += (1 - nu) * p; nv *= 1 - p; }
      U2[i] = nu;
      V2[i] = nv;
    }
    const tu = U; U = U2; U2 = tu;
    const tv = V; V = V2; V2 = tv;
  }
  return V;
}

/** Peta pola V → tinggi gyrus 0 (dasar sulcus) .. 1 (puncak gyrus) yang lebar & membulat. */
export function gyrusHeight(v: number, vLo: number, vHi: number) {
  const s = smooth(vLo, vHi, v);
  return Math.sqrt(s);
}

/**
 * Profil gyrus dari jarak geodesik bertanda d (mm; + di gyrus, − di sulcus) → pergeseran KE DALAM (mm).
 * Bahu gyrus membulat (penampang ± setengah lingkaran), celah sulcus menyempit cepat ke dasar yang dalam.
 */
export function gyrusProfile(d: number) {
  const W = 2.8, DSH = 3.0, WS = 1.35, DSUL = 6.4;
  let h: number;
  if (d >= 0) {
    const k = Math.min(1, d / W);
    h = DSH * Math.sqrt(1 - (1 - k) * (1 - k));
  } else {
    const k = Math.min(1, -d / WS);
    h = -DSUL * (1 - (1 - k) * (1 - k));
  }
  return DSH - h;
}
