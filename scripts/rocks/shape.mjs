/**
 * Memahat batu: bongkah dipotong bidang-bidang acak, pinggirnya aus dan gompal, berlapis, lalu dikasarkan.
 * Semua batu mengisi kotak -0,95 sampai 0,95, jadi besarnya cukup diatur dari skala. Dipakai `bake.mjs`.
 */
import { IcosahedronGeometry, Vector3 as V } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { random } from '../trees/grow.mjs';

const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Derau halus 3D (-1..1), sama untuk benih yang sama. */
function noise(seed) {
  const rnd = random(seed), perm = new Uint8Array(512), gx = new Float32Array(256), gy = new Float32Array(256), gz = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const z = rnd() * 2 - 1, a = rnd() * 6.2832, f = Math.sqrt(1 - z * z);
    (gx[i] = Math.cos(a) * f), (gy[i] = Math.sin(a) * f), (gz[i] = z), (perm[i] = i);
  }
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const s = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, u = s(fx), v = s(fy), w = s(fz);
    const g = (i, j, k) => { const h = perm[perm[perm[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)]; return gx[h] * (fx - i) + gy[h] * (fy - j) + gz[h] * (fz - k); };
    return 1.6 * mix(mix(mix(g(0, 0, 0), g(1, 0, 0), u), mix(g(0, 1, 0), g(1, 1, 0), u), v), mix(mix(g(0, 0, 1), g(1, 0, 1), u), mix(g(0, 1, 1), g(1, 1, 1), u), v), w);
  };
}

/**
 * Bentuk batu. `cuts` = bidang potong [banyak, dalam terkecil, dalam terbesar]. `wear` = lebar pinggir yang aus.
 * `chips` = gompalan di pojok. `beds` = lapisan [arah, rapat, tebal undak]. `rough` = kasar [besar, sedang, halus].
 * `joints` = bidang tegak (batu tebing). `warp` = bengkoknya bidang. `taper` = meruncing ke atas (stalagmit).
 */
export const ROCKS = {
  cobble1: { seed: 4, cuts: [12, 0.66, 0.98], wear: 0.34, chips: 3, rough: [0.06, 0.02, 0.006], warp: 0.12 },
  cobble2: { seed: 23, cuts: [9, 0.6, 1], wear: 0.26, chips: 5, rough: [0.07, 0.026, 0.007], warp: 0.14 },
  boulder1: { seed: 7, cuts: [13, 0.62, 0.98], wear: 0.13, chips: 12, beds: [[0.2, 1, 0.1], 2.1, 0.03], rough: [0.06, 0.03, 0.009], warp: 0.1 },
  boulder2: { seed: 31, cuts: [10, 0.55, 0.95], wear: 0.1, chips: 16, beds: [[-0.35, 1, 0.3], 2.6, 0.04], rough: [0.055, 0.032, 0.01], warp: 0.09 },
  block1: { seed: 12, cuts: [6, 0.6, 0.95], joints: 5, wear: 0.06, chips: 20, beds: [[0.16, 1, -0.12], 3.1, 0.055], rough: [0.045, 0.03, 0.011], warp: 0.07 },
  block2: { seed: 45, cuts: [7, 0.52, 0.92], joints: 4, wear: 0.05, chips: 24, beds: [[-0.28, 1, 0.2], 2.7, 0.07], rough: [0.05, 0.034, 0.012], warp: 0.08 },
  spire: { seed: 77, cuts: [9, 0.7, 0.98], joints: 5, wear: 0.16, chips: 8, beds: [[0.1, 1, 0.05], 5, 0.04], rough: [0.07, 0.04, 0.01], warp: 0.12, taper: 0.8 },
  crag1: { seed: 58, cuts: [4, 0.62, 0.95], joints: 9, wear: 0.05, chips: 22, beds: [[0.1, 1, 0.22], 2.4, 0.08], cracks: 3, rough: [0.06, 0.038, 0.012], warp: 0.1 },
};

/** Jarak bertanda ke permukaan batu (negatif = di dalam). */
function body(o) {
  const rnd = random(o.seed * 7919), n1 = noise(o.seed + 100), n2 = noise(o.seed + 200), planes = [], turn = rnd() * 6.28;
  const [many, lo, hi] = o.cuts;
  for (let i = 0; i < many; i++) {
    const y = 1 - (2 * (i + 0.5)) / many, a = i * GOLDEN + turn, f = Math.sqrt(1 - y * y);
    planes.push([new V(Math.cos(a) * f, y, Math.sin(a) * f).add(new V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.75)).normalize(), mix(lo, hi, rnd())]);
  }
  for (let i = 0; i < (o.joints ?? 0); i++) {
    const a = turn + (i / o.joints) * 6.28 + (rnd() - 0.5) * 0.7;
    planes.push([new V(Math.cos(a), (rnd() - 0.5) * 0.3, Math.sin(a)).normalize(), mix(0.6, 0.9, rnd())]);
  }
  const bed = o.beds && new V(...o.beds[0]).normalize(), q = new V();
  const cracks = Array.from({ length: o.cracks ?? 0 }, () => { const a = rnd() * 6.28; return [new V(Math.cos(a), (rnd() - 0.5) * 0.5, Math.sin(a)).normalize(), (rnd() - 0.5) * 0.9, mix(0.02, 0.05, rnd())]; });
  const core = (p, k = o.wear) => {
    q.set(p.x + o.warp * n1(p.x * 1.3, p.y * 1.3, p.z * 1.3), p.y + o.warp * n1(p.y * 1.3 + 9, p.z * 1.3, p.x * 1.3), p.z + o.warp * n1(p.z * 1.3, p.x * 1.3 + 5, p.y * 1.3));
    if (o.taper) (q.x /= 1 - o.taper * clamp((p.y + 1) / 2.1)), (q.z /= 1 - o.taper * clamp((p.y + 1) / 2.1));
    // Undak lapisan: tiap lapis menjorok sedikit berbeda.
    let step = 0;
    if (bed) {
      const h = q.dot(bed) * o.beds[1] + 0.35 * n1(p.x * 0.9, p.y * 0.9 + 3, p.z * 0.9), i = Math.floor(h), f = h - i, level = (j) => Math.sin(j * 12.9898 + o.seed) * 0.5 + 0.5;
      step = o.beds[2] * mix(level(i), level(i + 1), ease(0.86, 1, f)) + o.beds[2] * 0.5 * (ease(0.8, 0.93, f) - ease(0.93, 1, f));
    }
    let d = -9;
    for (const [n, w] of planes) {
      const x = q.dot(n) - w + step * (1 - Math.abs(bed ? n.dot(bed) : 0)), h = clamp(0.5 + (0.5 * (x - d)) / k);
      d = mix(d, x, h) + k * h * (1 - h);
    }
    for (const [n, c, w] of cracks) d = Math.max(d, 1.7 * w - Math.abs(q.dot(n) - c + 0.1 * n2(p.x * 2, p.y * 2, p.z * 2)) - Math.max(0, -d) * 0.35);
    return d;
  };
  // Gompalan: bidang yang hanya mengiris pojok terluar.
  const outer = (n) => { let best = 0; for (let i = 0; i < 400; i++) { const y = 1 - (2 * (i + 0.5)) / 400, a = i * GOLDEN, f = Math.sqrt(1 - y * y), d = new V(Math.cos(a) * f, y, Math.sin(a) * f), r = reach(core, d); best = Math.max(best, d.dot(n) * r); } return best; };
  const chips = [];
  for (let i = 0; i < o.chips; i++) {
    const y = rnd() * 2 - 1, a = rnd() * 6.28, f = Math.sqrt(1 - y * y), n = new V(Math.cos(a) * f, y, Math.sin(a) * f);
    chips.push([n, outer(n) - mix(0.03, 0.15, rnd() ** 1.5)]);
  }
  const [r1, r2, r3] = o.rough;
  return (p) => {
    let d = core(p);
    for (const [n, w] of chips) { const x = p.dot(n) - w + 0.02 * n2(p.x * 5, p.y * 5, p.z * 5), h = clamp(0.5 + (0.5 * (x - d)) / 0.025); d = mix(d, x, h) + 0.025 * h * (1 - h); }
    const ridge = 1 - Math.abs(n2(p.x * 3.1 + 7, p.y * 3.1, p.z * 3.1)) * 2;
    return d - r1 * n1(p.x * 1.9, p.y * 1.9 + 4, p.z * 1.9) - r2 * n2(p.x * 5, p.y * 5, p.z * 5) - r3 * n1(p.x * 13, p.y * 13, p.z * 13) + r2 * 0.55 * ease(0.55, 1, ridge);
  };
}
function reach(f, dir) {
  let a = 0.1, b = 1.9;
  const p = new V();
  for (let i = 0; i < 17; i++) {
    const m = (a + b) / 2;
    if (f(p.copy(dir).multiplyScalar(m)) > 0) b = m;
    else a = m;
  }
  return (a + b) / 2;
}

/** Satu batu dengan tiga tingkat rinci. Warna titik: r = langit yang terlihat, g = pinggir yang aus, b = belang. */
export async function carve(o, budget = [4200, 640, 92]) {
  await MeshoptSimplifier.ready;
  const f = body(o), ball = mergeVertices(new IcosahedronGeometry(1, 72).deleteAttribute('uv').deleteAttribute('normal')), at = ball.attributes.position, n = at.count, pts = [], lo = new V(9, 9, 9), hi = new V(-9, -9, -9);
  for (let i = 0; i < n; i++) {
    const d = new V().fromBufferAttribute(at, i).normalize(), p = d.multiplyScalar(reach(f, d));
    pts.push(p);
    lo.min(p);
    hi.max(p);
  }
  const mid = lo.clone().add(hi).multiplyScalar(0.5), half = hi.clone().sub(lo).multiplyScalar(0.5 / 0.95), index = new Uint32Array(ball.index.array), tint = noise(o.seed + 300);
  const position = new Float32Array(n * 3), q = new V(), e = new V();
  pts.forEach((p, i) => position.set([(p.x - mid.x) / half.x, (p.y - mid.y) / half.y, (p.z - mid.z) / half.z], i * 3));
  /** Arah hadap dari bentuk jaraknya. `h` besar = lebih halus, untuk versi yang jarang titiknya. */
  const facing = (h) => {
    const out = new Float32Array(n * 3);
    pts.forEach((p, i) => {
      const g = (x, y, z) => f(q.set(p.x + x, p.y + y, p.z + z));
      e.set((g(h, 0, 0) - g(-h, 0, 0)) * half.x, (g(0, h, 0) - g(0, -h, 0)) * half.y, (g(0, 0, h) - g(0, 0, -h)) * half.z).normalize().toArray(out, i * 3);
    });
    return out;
  };
  const fine = facing(0.012), color = new Float32Array(n * 3), dir = new V(), side = new V(), up = new V();
  pts.forEach((p, i) => {
    dir.set(fine[i * 3] / half.x, fine[i * 3 + 1] / half.y, fine[i * 3 + 2] / half.z).normalize();
    side.set(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
    if (Math.abs(dir.y) > 0.95) side.set(1, 0, 0);
    up.copy(dir).cross(side);
    // Langit yang terlihat: lekukan dan sisi bawah gelap.
    let open = 0, bulge = 0;
    for (const [h, w] of [[0.03, 0.3], [0.07, 0.3], [0.15, 0.24], [0.3, 0.16]]) open += w * clamp(f(q.copy(p).addScaledVector(dir, h)) / h);
    for (let k = 0; k < 6; k++) bulge += f(q.copy(p).addScaledVector(side, 0.045 * Math.cos(k * 1.047)).addScaledVector(up, 0.045 * Math.sin(k * 1.047))) / 0.045 / 6;
    const y = position[i * 3 + 1], ground = mix(0.45, 1, ease(-1, -0.1, y)) * mix(0.62, 1, ease(-0.9, 0.35, dir.y));
    color.set([clamp(open ** 1.25 * ground), clamp(0.5 + bulge * 1.9), clamp(0.5 + 0.5 * tint(p.x * 1.6, p.y * 1.6, p.z * 1.6) + 0.22 * tint(p.x * 5, p.y * 5, p.z * 5))], i * 3);
  });
  const looks = [fine, facing(0.035), facing(0.1)];
  return budget.map((many, level) => {
    const normal = looks[level], extra = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) extra.set([normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2], color[i * 3], color[i * 3 + 1], color[i * 3 + 2]], i * 6);
    const [less] = MeshoptSimplifier.simplifyWithAttributes(index, position, 3, extra, 6, [0.22, 0.22, 0.22, 0.1, 0.05, 0.02], null, many * 3, 1, []);
    const old = new Map(), m = { position: [], normal: [], color: [], index: [] };
    for (const i of less) {
      if (!old.has(i)) {
        old.set(i, m.position.length / 3);
        for (let k = 0; k < 3; k++) (m.position.push(position[i * 3 + k]), m.normal.push(normal[i * 3 + k]), m.color.push(color[i * 3 + k]));
        m.color.push(1);
      }
      m.index.push(old.get(i));
    }
    return m;
  });
}
