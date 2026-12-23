// Generator pola gyri otak np01 (offline, deterministik).
// Jalankan: node --experimental-strip-types scripts/np01/gen_brain.ts [iters]
// Output per hemisfer (icosphere level 7):
//   public/models/np01/brain_{L,R}.bin   — Float32 nilai V reaction-diffusion
//   public/models/np01/brain_{L,R}_d.bin — Float32 jarak geodesik (mm) ke garis dasar sulcus → profil gyrus membulat
import fs from 'node:fs';
import path from 'node:path';
import { icosphere, hemiBase, grayScottOnMesh, type ShapeOut } from '../../src/sim/np01/brainShape.ts';

const iters = Number(process.argv[2] ?? 6000);
const outDir = path.resolve('public/models/np01');
fs.mkdirSync(outDir, { recursive: true });

const lo = icosphere(6);
const hi = icosphere(7);
const n6 = lo.pos.length / 3;
const n7 = hi.pos.length / 3;
console.log('level6', n6, 'level7', n7);

const tmp: ShapeOut = { x: 0, y: 0, z: 0, pin: 0, groove: 0, lateral: 0 };
const base6 = new Float32Array(n6 * 3);
const pin = new Float32Array(n6);
for (let i = 0; i < n6; i++) {
  hemiBase(lo.pos[i * 3], lo.pos[i * 3 + 1], lo.pos[i * 3 + 2], tmp);
  base6[i * 3] = tmp.x; base6[i * 3 + 1] = tmp.y; base6[i * 3 + 2] = tmp.z;
  pin[i] = tmp.pin;
}
const base7 = new Float32Array(n7 * 3);
for (let i = 0; i < n7; i++) {
  hemiBase(hi.pos[i * 3], hi.pos[i * 3 + 1], hi.pos[i * 3 + 2], tmp);
  base7[i * 3] = tmp.x; base7[i * 3 + 1] = tmp.y; base7[i * 3 + 2] = tmp.z;
}
// graf tetangga level 7 (CSR)
const nbSets: Set<number>[] = Array.from({ length: n7 }, () => new Set<number>());
for (let f = 0; f < hi.idx.length; f += 3) {
  const a = hi.idx[f], b = hi.idx[f + 1], c = hi.idx[f + 2];
  nbSets[a].add(b); nbSets[a].add(c); nbSets[b].add(a); nbSets[b].add(c); nbSets[c].add(a); nbSets[c].add(b);
}
const off = new Uint32Array(n7 + 1);
for (let i = 0; i < n7; i++) off[i + 1] = off[i] + nbSets[i].size;
const nbi = new Uint32Array(off[n7]);
const nbw = new Float32Array(off[n7]);
for (let i = 0; i < n7; i++) {
  let k = off[i];
  for (const j of nbSets[i]) {
    nbi[k] = j;
    nbw[k] = Math.hypot(base7[j * 3] - base7[i * 3], base7[j * 3 + 1] - base7[i * 3 + 1], base7[j * 3 + 2] - base7[i * 3 + 2]);
    k++;
  }
}

/** Dijkstra multi-sumber (heap biner). */
function geodesic(seed: Uint8Array): Float32Array {
  const dist = new Float32Array(n7).fill(1e9);
  const heap: number[] = [];
  const hd: number[] = [];
  const push = (v: number, d: number) => {
    heap.push(v); hd.push(d);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hd[p] <= hd[i]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      [hd[p], hd[i]] = [hd[i], hd[p]];
      i = p;
    }
  };
  const pop = () => {
    const v = heap[0], d = hd[0];
    const lv = heap.pop()!, ld = hd.pop()!;
    if (heap.length) {
      heap[0] = lv; hd[0] = ld;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < heap.length && hd[l] < hd[m]) m = l;
        if (r < heap.length && hd[r] < hd[m]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        [hd[m], hd[i]] = [hd[i], hd[m]];
        i = m;
      }
    }
    return [v, d] as const;
  };
  for (let i = 0; i < n7; i++) if (seed[i]) { dist[i] = 0; push(i, 0); }
  while (heap.length) {
    const [v, d] = pop();
    if (d > dist[v]) continue;
    if (d > 8) continue;
    for (let q = off[v]; q < off[v + 1]; q++) {
      const j = nbi[q], nd = d + nbw[q];
      if (nd < dist[j]) { dist[j] = nd; push(j, nd); }
    }
  }
  return dist;
}

for (const [side, seed] of [['L', 1307], ['R', 4421]] as const) {
  const t0 = Date.now();
  const V6 = grayScottOnMesh(base6, lo.idx, pin, seed, iters);
  const V7 = new Float32Array(n7);
  V7.set(V6.subarray(0, n6));
  for (let i = n6; i < n7; i++) V7[i] = 0.5 * (V6[hi.midA[i - n6]] + V6[hi.midB[i - n6]]);
  // batas gyrus/sulcus = iso-kontur V pada persentil 38% → jarak geodesik BERTANDA (+ gyrus, − sulcus)
  const sorted = Array.from(V7).sort((x, y) => x - y);
  const iso = sorted[Math.floor(sorted.length * 0.3)];
  const seedMask = new Uint8Array(n7);
  for (let i = 0; i < n7; i++) {
    const a = V7[i] >= iso;
    for (let q = off[i]; q < off[i + 1]; q++) if ((V7[nbi[q]] >= iso) !== a) { seedMask[i] = 1; break; }
  }
  const D = geodesic(seedMask);
  for (let i = 0; i < n7; i++) { if (D[i] > 1e8) D[i] = 8; if (V7[i] < iso) D[i] = -D[i]; }
  // haluskan medan jarak bertanda (hilangkan tangga dari Dijkstra graf) — 10 iterasi rata-rata tetangga berbobot
  {
    let A: Float32Array = D, B: Float32Array = new Float32Array(n7);
    for (let it = 0; it < 10; it++) {
      for (let i = 0; i < n7; i++) {
        let s = A[i] * 2, w = 2;
        for (let q = off[i]; q < off[i + 1]; q++) { s += A[nbi[q]]; w += 1; }
        B[i] = s / w;
      }
      [A, B] = [B, A];
    }
    D.set(A);
  }
  fs.writeFileSync(path.join(outDir, `brain_${side}.bin`), Buffer.from(V7.buffer));
  fs.writeFileSync(path.join(outDir, `brain_${side}_d.bin`), Buffer.from(D.buffer));
  let mx = 0, cnt = 0;
  for (const d of D) { mx = Math.max(mx, d); if (d < -0.0001) cnt++; }
  console.log(side, ((Date.now() - t0) / 1000).toFixed(1) + 's', 'dist max', mx.toFixed(2), 'sulcus verts', cnt, 'iso', iso.toFixed(4), 'seed frac', (seedMask.reduce((a, b) => a + b, 0) / n7).toFixed(3));
}
