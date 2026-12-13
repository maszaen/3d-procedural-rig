/**
 * np01/room/tex.ts — Tekstur PBR prosedural untuk ruang klasik (kanvas → CanvasTexture), deterministik.
 *   • noise2 / fbm2: simplex 2D (Gustavson) + oktaf
 *   • heightToNormal: peta tinggi → normal map tangent-space
 *   • kayu (serat + cincin tahun + pori), plester, tenun kain, karpet klasik bundar, kertas/kanvas lukisan
 */
import * as THREE from 'three';

/* ── noise ── */
const GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
function makePerm(seed: number) {
  const p = new Uint8Array(512);
  const a = Array.from({ length: 256 }, (_, i) => i);
  let s = seed >>> 0;
  for (let i = 255; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  for (let i = 0; i < 512; i++) p[i] = a[i & 255];
  return p;
}
const PERMS = new Map<number, Uint8Array>();
export function noise2(x: number, y: number, seed = 1): number {
  let perm = PERMS.get(seed);
  if (!perm) { perm = makePerm(seed); PERMS.set(seed, perm); }
  const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
  const s = (x + y) * F2;
  const i = Math.floor(x + s), j = Math.floor(y + s);
  const t = (i + j) * G2;
  const x0 = x - (i - t), y0 = y - (j - t);
  const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
  const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
  const ii = i & 255, jj = j & 255;
  let n = 0;
  const c = (gx: number, gy: number, g: number) => {
    const tt = 0.5 - gx * gx - gy * gy;
    if (tt < 0) return 0;
    const gr = GRAD[g & 7];
    return tt * tt * tt * tt * (gr[0] * gx + gr[1] * gy);
  };
  n += c(x0, y0, perm[ii + perm[jj]]);
  n += c(x1, y1, perm[ii + i1 + perm[jj + j1]]);
  n += c(x2, y2, perm[ii + 1 + perm[jj + 1]]);
  return 70 * n;
}
export function fbm2(x: number, y: number, oct = 4, seed = 1) {
  let a = 0.5, s = 0, f = 1;
  for (let o = 0; o < oct; o++) { s += a * noise2(x * f, y * f, seed + o * 17); f *= 2.03; a *= 0.5; }
  return s;
}

/* ── kanvas ── */
export function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d', { willReadFrequently: true })! };
}
export function tex(c: HTMLCanvasElement, srgb = true, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.needsUpdate = true;
  return t;
}
/** Peta per piksel: fn(u, v) → [r,g,b] 0..255 untuk albedo, dan tinggi 0..1 untuk normal/roughness. */
export function pixelMaps(w: number, h: number, fn: (x: number, y: number) => { rgb: [number, number, number]; h: number; r?: number }) {
  const A = canvas(w, h), H = new Float32Array(w * h), R = canvas(w, h);
  const ia = A.g.createImageData(w, h), ir = R.g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = fn(x, y);
      const k = (y * w + x) * 4;
      ia.data[k] = o.rgb[0]; ia.data[k + 1] = o.rgb[1]; ia.data[k + 2] = o.rgb[2]; ia.data[k + 3] = 255;
      H[y * w + x] = o.h;
      const rr = Math.round((o.r ?? 0.6) * 255);
      ir.data[k] = rr; ir.data[k + 1] = rr; ir.data[k + 2] = rr; ir.data[k + 3] = 255;
    }
  }
  A.g.putImageData(ia, 0, 0);
  R.g.putImageData(ir, 0, 0);
  return { albedo: A.c, height: H, rough: R.c, w, h };
}
/** Normal map dari tinggi (wrap seamless). */
export function heightToNormal(H: Float32Array, w: number, h: number, strength: number) {
  const N = canvas(w, h);
  const im = N.g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = H[y * w + ((x - 1 + w) % w)], r = H[y * w + ((x + 1) % w)];
      const u = H[((y - 1 + h) % h) * w + x], d = H[((y + 1) % h) * w + x];
      let nx = (l - r) * strength, ny = (d - u) * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const k = (y * w + x) * 4;
      im.data[k] = Math.round((nx * 0.5 + 0.5) * 255);
      im.data[k + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      im.data[k + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      im.data[k + 3] = 255;
    }
  }
  N.g.putImageData(im, 0, 0);
  return N.c;
}

export interface PBRSet { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }
const cache = new Map<string, PBRSet>();
function pbr(key: string, make: () => { albedo: HTMLCanvasElement; height: Float32Array; rough: HTMLCanvasElement; w: number; h: number }, nStrength: number): PBRSet {
  const hit = cache.get(key);
  if (hit) return hit;
  const m = make();
  const set = { map: tex(m.albedo), normalMap: tex(heightToNormal(m.height, m.w, m.h, nStrength), false), roughnessMap: tex(m.rough, false) };
  cache.set(key, set);
  return set;
}
export function disposeTextures() {
  for (const s of cache.values()) { s.map.dispose(); s.normalMap.dispose(); s.roughnessMap.dispose(); }
  cache.clear();
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lerpC = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/**
 * Kayu: serat sepanjang sumbu U (x tekstur). Atlas 2048×1024 dibagi 8 lajur → tiap papan mengambil lajur & offset berbeda.
 * species: 'oak' (lantai), 'walnut' (furnitur), 'mahogany' (pintu/rak).
 */
export function woodPBR(species: 'oak' | 'walnut' | 'mahogany' | 'ebony') {
  const pal: Record<string, [string, string, string]> = {
    oak: ['#a8835c', '#7a5839', '#c7a57c'],
    walnut: ['#5a3a24', '#36210f', '#7a5236'],
    mahogany: ['#6e2f1c', '#43190d', '#8c4630'],
    ebony: ['#1a1412', '#0b0807', '#2a211d'],
  };
  const [base, dark, light] = pal[species].map(hex);
  return pbr(`wood_${species}`, () =>
    pixelMaps(1024, 512, (x, y) => {
      const lane = Math.floor(y / 64);
      const v = (y % 64) / 64;
      const u = x / 1024;
      const seed = 11 + lane * 7;
      // cincin tahun: garis bergelombang sepanjang U dengan "cathedral" sesekali
      const warp = fbm2(u * 2.2, v * 0.8 + lane, 3, seed) * 0.35;
      // serat lurus rapat (quarter/rift sawn) + sesekali lengkung "cathedral" lembut
      const cath = Math.max(0, 1 - Math.abs(v - 0.5 - 0.25 * Math.sin(u * 3 + lane)) * 3) * Math.sin(u * Math.PI * 2 * (0.6 + (lane % 3) * 0.2)) * 0.6;
      const ring = v * 22 + warp + cath + fbm2(u * 30, v * 8, 2, seed + 9) * 0.12;
      const rf = ring - Math.floor(ring);
      const late = Math.pow(Math.abs(rf - 0.5) * 2, 6);
      const pores = noise2(x * 0.9, y * 0.25, seed + 3) > 0.62 ? 1 : 0;
      const streak = fbm2(u * 40, v * 3, 2, seed + 5) * 0.5 + 0.5;
      const laneTone = (noise2(lane * 3.1, 0.5, 99) * 0.5 + 0.5) * 0.35;
      let c = lerpC(base, dark, late * 0.75 + laneTone * 0.5);
      c = lerpC(c, light, streak * 0.25 * (1 - late));
      c = lerpC(c, dark, pores * 0.35);
      const hgt = 0.5 + 0.18 * late - 0.25 * pores + 0.05 * streak;
      return { rgb: c, h: hgt, r: species === 'oak' ? 0.52 + 0.16 * late + 0.15 * pores : 0.28 + 0.12 * late + 0.1 * pores };
    }),
    2.2
  );
}

/** Plester cat gading halus dengan butir & ketidakrataan lembut. */
export function plasterPBR() {
  const base = hex('#efe6d6');
  return pbr('plaster', () =>
    pixelMaps(512, 512, (x, y) => {
      const n1 = fbm2(x / 90, y / 90, 4, 3), n2 = noise2(x * 0.45, y * 0.45, 4), n3 = fbm2(x / 18, y / 18, 2, 8);
      const t = n1 * 0.018 + n2 * 0.012 + n3 * 0.01;
      return { rgb: [base[0] * (1 + t), base[1] * (1 + t), base[2] * (1 + t * 1.1)], h: 0.5 + n1 * 0.2 + n2 * 0.25 + n3 * 0.2, r: 0.82 + n2 * 0.06 };
    }),
    1.4
  );
}

/** Tenun kain (polos/twill) untuk tirai, pelapis kursi, bangku piano. */
export function fabricPBR(key: string, color: string, twill = false, scale = 6) {
  const c0 = hex(color);
  return pbr(`fab_${key}`, () =>
    pixelMaps(512, 512, (x, y) => {
      const cell = 512 / (scale * 16);
      const wx = (x / cell) % 2, wy = (y / cell) % 2;
      const sx = Math.sin(((x + (twill ? y : 0)) / cell) * Math.PI), sy = Math.sin((y / cell) * Math.PI);
      const over = ((Math.floor(x / cell) + Math.floor(y / cell) + (twill ? Math.floor(y / cell) : 0)) & 1) === 0;
      const thread = over ? Math.abs(sx) : Math.abs(sy);
      const slub = fbm2(x / 60, y / 4, 2, 21) * 0.08 + fbm2(x / 4, y / 70, 2, 22) * 0.06;
      const k = 0.86 + 0.14 * thread + slub;
      void wx; void wy;
      return { rgb: [c0[0] * k, c0[1] * k, c0[2] * k], h: thread * 0.8 + slub, r: 0.9 - thread * 0.1 };
    }),
    2.6
  );
}

/** Karpet bundar klasik: medali tengah, bidang krem, border emas pudar, rumbai. Tekstur radial 2048². */
export function rugTextures() {
  const hit = cache.get('rug');
  if (hit) return hit;
  const S = 1024;
  const cream = hex('#e6dcc3'), beige = hex('#cbb894'), gold = hex('#a8874c'), deep = hex('#6e5a3c'), rose = hex('#9a6b5a');
  const m = pixelMaps(S, S, (x, y) => {
    const u = (x / S) * 2 - 1, v = (y / S) * 2 - 1;
    const r = Math.hypot(u, v), a = Math.atan2(v, u);
    let c = cream;
    let h = 0.5;
    // bidang dengan pola sulur halus
    const vine = Math.sin(a * 16 + Math.sin(r * 22) * 1.4) * Math.sin(r * 38);
    c = lerpC(c, beige, Math.max(0, vine) * 0.45);
    // medali tengah berkelopak
    const petal = 0.26 + 0.05 * Math.cos(a * 8) + 0.02 * Math.cos(a * 24);
    if (r < petal) {
      c = lerpC(beige, gold, 0.5 + 0.5 * Math.cos(r * 60));
      if (r < 0.1) c = lerpC(rose, gold, 0.5 + 0.5 * Math.cos(a * 12));
      if (Math.abs(r - petal) < 0.012) c = deep;
    }
    // cincin border
    const ringBand = (r0: number, r1: number) => r > r0 && r < r1;
    if (ringBand(0.78, 0.92)) {
      const motif = Math.cos(a * 48) * Math.cos((r - 0.85) * 90);
      c = lerpC(gold, beige, 0.5 + 0.5 * motif);
      if (Math.abs(r - 0.78) < 0.006 || Math.abs(r - 0.92) < 0.006) c = deep;
    }
    if (ringBand(0.92, 0.985)) c = lerpC(beige, cream, 0.5 + 0.5 * Math.cos(a * 96));
    // serat: butir halus
    const fib = noise2(x * 0.9, y * 0.9, 31) * 0.5 + noise2(x * 2.3, y * 2.3, 32) * 0.3;
    const k = 0.9 + 0.1 * fib + 0.05 * fbm2(x / 80, y / 80, 3, 33);
    h = 0.55 + 0.35 * fib;
    // tepi luar: rumbai
    if (r > 0.985) {
      const fringe = Math.abs(Math.sin(a * 900)) > 0.5 ? 1 : 0;
      c = cream;
      h = fringe ? 0.6 : 0.0;
      return { rgb: [c[0], c[1], c[2]], h, r: 0.95 };
    }
    return { rgb: [c[0] * k, c[1] * k, c[2] * k], h, r: 0.96 };
  });
  const set = { map: tex(m.albedo), normalMap: tex(heightToNormal(m.height, m.w, m.h, 3.2), false), roughnessMap: tex(m.rough, false) };
  for (const t of [set.map, set.normalMap, set.roughnessMap]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  cache.set('rug', set);
  return set;
}

/** Lukisan pemandangan klasik prosedural (langit, bukit, pohon, danau) — gaya minyak dengan sapuan kuas. */
export function paintingTexture(seed: number, w = 512, h = 384) {
  const key = `paint_${seed}_${w}`;
  const hit = cache.get(key);
  if (hit) return hit.map;
  const { c, g } = canvas(w, h);
  const r = (k: number) => noise2(seed * 13.1 + k * 1.7, seed * 3.3 - k, 77) * 0.5 + 0.5;
  // langit gradasi senja/siang
  const sky = g.createLinearGradient(0, 0, 0, h * 0.62);
  const warm = r(1) > 0.5;
  sky.addColorStop(0, warm ? '#7d93a8' : '#6f8fb0');
  sky.addColorStop(0.7, warm ? '#e2c79a' : '#cfdbe0');
  sky.addColorStop(1, warm ? '#efd4a4' : '#e8e2cc');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // awan sapuan
  for (let i = 0; i < 140; i++) {
    const x = r(i + 3) * w, y = r(i + 9) * h * 0.45, rw = 20 + r(i + 5) * 70;
    g.fillStyle = `rgba(255,248,236,${0.05 + r(i + 7) * 0.1})`;
    g.beginPath();
    g.ellipse(x, y, rw, rw * 0.22, 0, 0, Math.PI * 2);
    g.fill();
  }
  // bukit berlapis (atmosferik)
  const hills = ['#8a9a8a', '#6f7f5e', '#55663f', '#3f4e2c'];
  hills.forEach((col, k) => {
    g.fillStyle = col;
    g.beginPath();
    const base = h * (0.5 + k * 0.09);
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) g.lineTo(x, base - (fbm2(x / (160 - k * 20), k * 3 + seed, 3, 41) * 0.5 + 0.5) * h * (0.16 - k * 0.02));
    g.lineTo(w, h);
    g.fill();
  });
  // danau
  g.fillStyle = 'rgba(160,180,190,0.75)';
  g.beginPath();
  g.ellipse(w * (0.3 + r(20) * 0.4), h * 0.8, w * 0.28, h * 0.05, 0, 0, Math.PI * 2);
  g.fill();
  // pohon
  for (let i = 0; i < 9; i++) {
    const x = r(i + 30) * w, y = h * (0.7 + r(i + 40) * 0.22), s = 14 + r(i + 50) * 30;
    g.fillStyle = '#3a2a1c';
    g.fillRect(x - s * 0.06, y - s * 0.2, s * 0.12, s * 0.9);
    for (let k = 0; k < 14; k++) {
      g.fillStyle = `rgba(${40 + k * 3},${62 + k * 4},${30 + k * 2},0.8)`;
      g.beginPath();
      g.arc(x + (r(i * 9 + k) - 0.5) * s, y - s * 0.6 + (r(i * 7 + k) - 0.5) * s * 0.7, s * (0.25 + r(i + k) * 0.2), 0, Math.PI * 2);
      g.fill();
    }
  }
  // tekstur kanvas & sapuan halus
  const im = g.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4;
    const n = noise2(x * 0.8, y * 0.8, 51) * 6 + ((x + y) % 3 === 0 ? -3 : 2) + fbm2(x / 6, y / 30, 2, 52) * 8;
    im.data[k] += n; im.data[k + 1] += n; im.data[k + 2] += n * 0.9;
  }
  g.putImageData(im, 0, 0);
  // varnis menguning
  g.fillStyle = 'rgba(160,120,40,0.08)';
  g.fillRect(0, 0, w, h);
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, { map: t, normalMap: t, roughnessMap: t });
  return t;
}
