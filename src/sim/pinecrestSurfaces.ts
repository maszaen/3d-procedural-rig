/**
 * pinecrestSurfaces.ts — permukaan menerus Pinecrest: jalan tanah berkelok & sungai kecil sebagai MESH PITA yang
 * mengikuti kontur bukit (bukan kotak-kotak pendek). Kurva Catmull-Rom halus → tikungan tanpa gerigi; tiap baris
 * melintang disampel di beberapa titik sehingga pita menempel ke lereng samping; tepi memudar (alpha) ke rumput.
 */
import * as THREE from 'three';
import { PINE_CH, PINE_PATHS, PINE_ROAD, PINE_SPURS, PINE_STREAM, pineCurve } from './pinecrest';
import { makeSpeckleTex } from './townTextures';

interface RibbonOpts {
  /** offset melintang (m) dari sumbu; negatif = kiri */
  offsets: number[];
  /** alpha per offset (0 = transparan) */
  alpha: number[];
  /** warna per offset (pengali tekstur) */
  tint?: Array<[number, number, number]>;
  /** tinggi di atas tanah per offset */
  lift: number[];
  step: number;
  /** skala UV (m per ulangan tekstur) */
  uvScale: number;
}

const smoothPath = pineCurve;

/** Tinggi permukaan yang BENAR-BENAR dirender (mesh bukit bersegmen), bukan tinggi analitik. */
export type SurfaceAt = (x: number, z: number) => number;

function ribbon(surf: SurfaceAt, pts: Array<[number, number]>, o: RibbonOpts) {
  const path = smoothPath(pts, o.step);
  const cols = o.offsets.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  let s = 0;
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(path.length - 1, i + 1)];
    let tx = b.x - a.x;
    let tz = b.z - a.z;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    if (i > 0) s += Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z);
    // normal kiri horizontal
    const nx = -tz;
    const nz = tx;
    for (let c = 0; c < cols; c++) {
      const off = o.offsets[c];
      const x = p.x + nx * off;
      const z = p.z + nz * off;
      const y = surf(x, z) + o.lift[c];
      pos.push(x, y, z);
      uv.push(s / o.uvScale, off / o.uvScale);
      const t = o.tint?.[c] ?? [1, 1, 1];
      col.push(t[0], t[1], t[2], o.alpha[c]);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < path.length - 1; i++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = i * cols + c;
      const b = a + 1;
      const d = a + cols;
      const e = d + 1;
      idx.push(a, b, d, b, e, d); // CCW dilihat dari atas (normal ke +y)
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export interface PinecrestSurfaceMats {
  roadTex: THREE.Texture;
  waterTex: THREE.Texture;
  /** kedalaman cekungan alur sungai (Terrain.carveAt) */
  carve: (x: number, z: number) => number;
  /** material tanah/bukit: dilubangi (discard) di dalam alur sungai agar cekungan terlihat */
  groundMat: THREE.Material;
}

/**
 * Lubangi material tanah di dalam alur sungai (jarak ke polyline < r) — cekungan digambar mesh alur.
 * Memakai TEKSTUR MASK (satu sampel per fragmen, tanpa loop) agar kompilasi shader di Windows/ANGLE tetap instan.
 */
function holeGround(mat: THREE.Material, pts: THREE.Vector3[], r: number) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  x0 -= r + 1; x1 += r + 1; z0 -= r + 1; z1 += r + 1;
  const RES = 0.2; // m per piksel
  const W = Math.ceil((x1 - x0) / RES);
  const H = Math.ceil((z1 - z0) / RES);
  const data = new Uint8Array(W * H);
  // isi mask: tiap segmen menandai piksel dalam radius r (O(segmen × piksel lokal))
  const rp = Math.ceil(r / RES) + 1;
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k];
    const b = pts[k + 1];
    const bx = b.x - a.x;
    const bz = b.z - a.z;
    const L2 = bx * bx + bz * bz || 1;
    const px0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - x0) / RES) - rp);
    const px1 = Math.min(W - 1, Math.ceil((Math.max(a.x, b.x) - x0) / RES) + rp);
    const pz0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - z0) / RES) - rp);
    const pz1 = Math.min(H - 1, Math.ceil((Math.max(a.z, b.z) - z0) / RES) + rp);
    for (let pz = pz0; pz <= pz1; pz++) {
      for (let px = px0; px <= px1; px++) {
        const x = x0 + (px + 0.5) * RES;
        const z = z0 + (pz + 0.5) * RES;
        const t = Math.max(0, Math.min(1, ((x - a.x) * bx + (z - a.z) * bz) / L2));
        const ex = x - a.x - bx * t;
        const ez = z - a.z - bz * t;
        if (ex * ex + ez * ez < r * r) data[pz * W + px] = 255;
      }
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, rd) => {
    prev?.call(mat, sh, rd);
    sh.uniforms.uChMask = { value: tex };
    sh.uniforms.uChBox = { value: new THREE.Vector4(x0, z0, x1, z1) };
    sh.vertexShader =
      'varying vec2 vChW;\n' +
      sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vChW = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader =
      'varying vec2 vChW;\nuniform sampler2D uChMask;\nuniform vec4 uChBox;\n' +
      sh.fragmentShader.replace(
        'void main() {',
        `void main() {
  if (vChW.x > uChBox.x && vChW.x < uChBox.z && vChW.y > uChBox.y && vChW.y < uChBox.w) {
    vec2 uvm = (vChW - uChBox.xy) / (uChBox.zw - uChBox.xy);
    if (texture2D(uChMask, uvm).r > 0.5) discard;
  }`,
      );
  };
  mat.customProgramCacheKey = () => 'pineChannelHoleMask';
  mat.needsUpdate = true;
}

/** Bangun jalan & sungai Pinecrest; kembalikan mesh (untuk walkables & tema). */
export function buildPinecrestSurfaces(group: THREE.Group, surf: SurfaceAt, m: PinecrestSurfaceMats) {
  const out: THREE.Mesh[] = [];
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, order: number) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.renderOrder = order;
    group.add(mesh);
    out.push(mesh);
    return mesh;
  };

  /* ── jalan: inti tanah beralur roda + bahu yang memudar ke rumput ── */
  const roadTex = m.roadTex.clone();
  roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
  roadTex.needsUpdate = true;
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    roughness: 0.97,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const half = 2.9;
  const verge = 1.6;
  add(
    ribbon(surf, PINE_ROAD, {
      offsets: [-half - verge, -half - 0.5, -half + 0.4, -1.2, 0, 1.2, half - 0.4, half + 0.5, half + verge],
      alpha: [0, 0.55, 1, 1, 1, 1, 1, 0.55, 0],
      // bahu sedikit lebih gelap & kehijauan (rumput terinjak), tengah sedikit lebih terang (lintasan roda kering)
      tint: [
        [0.86, 0.9, 0.78],
        [0.9, 0.9, 0.82],
        [0.97, 0.95, 0.92],
        [1, 1, 1],
        [1.04, 1.02, 1],
        [1, 1, 1],
        [0.97, 0.95, 0.92],
        [0.9, 0.9, 0.82],
        [0.86, 0.9, 0.78],
      ],
      lift: [0.02, 0.035, 0.05, 0.055, 0.055, 0.055, 0.05, 0.035, 0.02],
      step: 0.8,
      uvScale: 6.5,
    }),
    roadMat,
    2,
  );

  /* ── jalan cabang ke penggergajian (menyeberang lewat jembatan gerobak) ── */
  for (const spur of PINE_SPURS) {
    add(
      ribbon(surf, spur, {
        offsets: [-3.6, -2.6, -1.8, 0, 1.8, 2.6, 3.6],
        alpha: [0, 0.6, 1, 1, 1, 0.6, 0],
        tint: [
          [0.86, 0.9, 0.78],
          [0.9, 0.9, 0.82],
          [0.97, 0.95, 0.92],
          [1, 1, 1],
          [0.97, 0.95, 0.92],
          [0.9, 0.9, 0.82],
          [0.86, 0.9, 0.78],
        ],
        lift: [0.02, 0.035, 0.05, 0.055, 0.05, 0.035, 0.02],
        step: 0.8,
        uvScale: 6.5,
      }),
      roadMat,
      2,
    );
  }

  /* ── jalan setapak tanah dari pintu-pintu ke jalan ── */
  for (const path of PINE_PATHS) {
    if (path.length < 2) continue;
    add(
      ribbon(surf, path, {
        offsets: [-1.5, -0.9, -0.45, 0, 0.45, 0.9, 1.5],
        alpha: [0, 0.55, 1, 1, 1, 0.55, 0],
        tint: [[0.88, 0.9, 0.8], [0.9, 0.88, 0.82], [0.95, 0.92, 0.88], [1, 0.97, 0.94], [0.95, 0.92, 0.88], [0.9, 0.88, 0.82], [0.88, 0.9, 0.8]],
        lift: [0.02, 0.03, 0.04, 0.045, 0.04, 0.03, 0.02],
        step: 0.5,
        uvScale: 4.5,
      }),
      roadMat,
      2,
    );
  }

  /* ── sungai: CEKUNGAN nyata (tanah dilubangi) — tebing lumpur, dasar kerikil gelap, air bergradasi kedalaman ── */
  const C = PINE_CH;
  const streamPts = pineCurve(PINE_STREAM, 0.7);
  holeGround(m.groundMat, streamPts, C.halfTop - 0.05);
  const carved: SurfaceAt = (x, z) => surf(x, z) - m.carve(x, z);
  const mudTex = makeSpeckleTex('#5b4a37', ['#463828', '#6b5843', '#3a2f22', '#74654d'], 5151, 3800);
  // bibir tebing (di luar lubang) memudar ke rumput
  const vergeMat = new THREE.MeshStandardMaterial({
    map: mudTex, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.9, metalness: 0,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const T = C.halfTop;
  add(
    ribbon(surf, PINE_STREAM, {
      offsets: [-T - 1.3, -T - 0.5, -T + 0.05, T - 0.05, T + 0.5, T + 1.3],
      alpha: [0, 0.7, 1, 1, 0.7, 0],
      tint: [[0.95, 1, 0.85], [0.9, 0.95, 0.82], [0.85, 0.85, 0.8], [0.85, 0.85, 0.8], [0.9, 0.95, 0.82], [0.95, 1, 0.85]],
      lift: [0.02, 0.03, 0.03, 0.03, 0.03, 0.02],
      step: 0.7,
      uvScale: 3,
    }),
    vergeMat,
    3,
  );
  // dinding & dasar alur (opak, mengikuti cekungan fisika)
  const bankMat = new THREE.MeshStandardMaterial({ map: mudTex, vertexColors: true, roughness: 0.9, metalness: 0 });
  const offs = [-T, -3.7, -3.2, -2.7, -C.halfBed, -1.1, 0, 1.1, C.halfBed, 2.7, 3.2, 3.7, T];
  add(
    ribbon(carved, PINE_STREAM, {
      offsets: offs,
      alpha: offs.map(() => 1),
      // atas tebing tanah kering → tebing lumpur → garis basah gelap → dasar kerikil sangat gelap
      tint: offs.map((o) => {
        const d = Math.abs(o);
        if (d >= 3.7) return [0.85, 0.82, 0.74] as [number, number, number];
        if (d >= 3.2) return [0.7, 0.66, 0.6] as [number, number, number];
        if (d >= 2.7) return [0.5, 0.47, 0.44] as [number, number, number];
        return [0.36, 0.36, 0.36] as [number, number, number];
      }),
      lift: offs.map(() => 0),
      step: 0.7,
      uvScale: 2.5,
    }),
    bankMat,
    3,
  );
  // muka air: datar melintang per baris (tinggi = dasar di sumbu + kedalaman air), lebih lebar dari dasar → menyentuh tebing
  const waterTex = m.waterTex.clone();
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
  waterTex.repeat.set(1, 1);
  waterTex.needsUpdate = true;
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex, vertexColors: true, transparent: true, opacity: 0.82, depthWrite: false,
    roughness: 0.12, metalness: 0.08, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  {
    const path = streamPts;
    const wHalf = 3.15;
    const wo = [-wHalf, -2.2, -1.0, 0, 1.0, 2.2, wHalf];
    const pos: number[] = [];
    const uv: number[] = [];
    const col: number[] = [];
    let sAcc = 0;
    let upstream = Infinity;
    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      const a = path[Math.max(0, i - 1)];
      const b = path[Math.min(path.length - 1, i + 1)];
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = -(b.z - a.z) / L;
      const nz = (b.x - a.x) / L;
      if (i > 0) sAcc += Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z);
      // Tahan muka air di elevasi danau pada hilir. Lewati tonjolan kecil
      // di mata air tanpa membalik arah aliran.
      const y = Math.max(0.03 + (30 - p.z) * 0.0009, Math.min(upstream, carved(p.x, p.z) + C.water));
      upstream = y;
      for (const o of wo) {
        pos.push(p.x + nx * o, y, p.z + nz * o);
        uv.push(sAcc / 4, o / 4);
        const dpt = 1 - Math.abs(o) / wHalf; // 1 = tengah (dalam)
        col.push(0.78 - 0.36 * dpt, 0.86 - 0.3 * dpt, 0.82 - 0.12 * dpt, 0.78 + 0.2 * dpt);
      }
    }
    const idx: number[] = [];
    const cols = wo.length;
    for (let i = 0; i < path.length - 1; i++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = i * cols + c;
        idx.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g, waterMat, 4);
  }
  return { meshes: out, water: waterMat, waterTex };
}
