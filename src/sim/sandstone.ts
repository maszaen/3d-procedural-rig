/** Batu pasir Redrock. Rusuk erosi memanjang melintasi beberapa lapisan.
 * Setiap singkapan punya kemiringan, ujung dan rekahan tersendiri. */
import * as THREE from 'three';
import type { Kit } from './kit';

// x, z, jari-jari x/z di kaki talus, tinggi, proporsi mahkota.
const outcrops = [
  [194, -5, 18, 18, 17, 0.42], [200, -23, 14, 23, 28, 0.52], [187, -35, 12, 19, 21, 0.32],
  [198, -46, 15, 18, 23, 0.48], [207, -49, 6, 9, 15, 0.28], [209, -15, 5, 6, 13, 0.29],
  [242, -7, 16, 20, 23, 0.45], [236, -18, 9, 13, 14, 0.37], [249, -29, 21, 25, 32, 0.54],
  [239, -43, 13, 16, 19, 0.44], [234, -50, 7, 9, 12, 0.29], [254, -46, 14, 17, 20, 0.32],
  [246, 7, 8, 7, 8, 0.23], [253, 2, 6, 8, 12, 0.26],
  [371, -35, 17, 25, 31, 0.37], [396, -49, 25, 39, 51, 0.47], [378, -87, 23, 33, 43, 0.56],
  [369, -101, 12, 19, 27, 0.29], [397, -116, 24, 26, 37, 0.27], [414, -139, 18, 23, 30, 0.32],
  [362, -154, 18, 17, 28, 0.36], [357, -169, 17, 20, 38, 0.31], [330, -179, 25, 24, 32, 0.52],
  [302, -168, 13, 13, 22, 0.33], [284, -165, 10, 10, 15, 0.29],
] as const;

const tau = 2 * Math.PI;
function rib(a: number, p: number, t: number) {
  const u = a + p + 0.07 * Math.sin(a * 4 + p) + 0.1 * t;
  const fissure = Math.max(0, Math.cos(11 * u + 0.6 * Math.sin(4 * a))) ** 10;
  return 1 + 0.055 * Math.sin(3 * u) + 0.041 * Math.sin(7 * a + p)
    + 0.029 * Math.cos(16 * u - p) - 0.14 * fissure - 0.04 * Math.abs(Math.sin(29 * u));
}

// Potong tapak tak beraturan menjadi baris tipis, tanpa kotak besar di sudut kosong.
export function buildSandstone(k: Kit, redrock = false) {
  outcrops.forEach(([x, z, rx, rz, h], i) => {
    if (redrock && x < 216) {
      // Pindahkan formasi barat ke dalam gurun tanpa menutup jalan benteng.
      x += 145; z -= 202;
    }
    const rows = Math.ceil(rz);
    const lo = new Float32Array(rows).fill(Infinity), hi = new Float32Array(rows).fill(-Infinity);
    for (let j = 0; j < 360; j++) {
      const a = tau * j / 360;
      const r = rib(a, i * 5.61, 0) * 0.93;
      const u = rx * r * Math.cos(a);
      const row = Math.floor(rows * (1 + r * Math.sin(a)) / 2);
      if (row >= 0 && row < rows) {
        lo[row] = Math.min(lo[row], u);
        hi[row] = Math.max(hi[row], u);
      }
    }
    for (let j = 0; j < rows; j++) if (lo[j] < hi[j]) {
      k.solid(x + (hi[j] + lo[j]) / 2, z - rz + (j + 0.5) * 2 * rz / rows, hi[j] - lo[j], 2 * rz / rows + 0.05, 0, h);
    }
  });
}

export function addSandstone(group: THREE.Group, detail: THREE.Texture, redrock = false) {
  const positions: number[] = [], colors: number[] = [], uv: number[] = [], idx: number[] = [];
  const rust = new THREE.Color(0x9c4932), ochre = new THREE.Color(0xdf8b54);
  const sand = new THREE.Color(0xf0b880), c = new THREE.Color();
  outcrops.forEach(([x, z, rx, rz, h, crown], i) => {
    if (redrock && x < 216) {
      // Pindahkan formasi barat ke dalam gurun tanpa menutup jalan benteng.
      x += 145; z -= 202;
    }
    const p = i * 5.61, n = h > 20 ? 96 : 64;
    // Kaki lereng, undakan, dinding tergerus, bibir batu dan puncak.
    const rings = [[-0.045, 1.04], [0.02, 1], [0.12, 0.88], [0.23, 0.76],
      [0.255, 0.75], [0.27, 0.68], [0.33, 0.65]];
    for (let j = 0; j < 26; j++) {
      const t = 0.35 + j * 0.022;
      const ledge = 0.035 * Math.sin(t * 33 + p) + 0.012 * Math.cos(t * 76);
      rings.push([t, 0.64 + (crown - 0.64) * (t - 0.35) / 0.55 + ledge]);
    }
    rings.push([0.92, crown * 0.94], [0.94, crown * 1.05], [0.98, crown], [1, crown * 0.82], [1.01, crown * 0.45], [1.02, 0]);
    rings.forEach(([t, scale], row) => {
      for (let j = 0; j <= n; j++) {
        const a = j / n * tau;
        const r = scale * rib(a, p, t);
        const u = x + rx * (r * Math.cos(a) + 0.1 * t * Math.sin(p));
        const v = z + rz * (r * Math.sin(a) + 0.08 * t * Math.cos(p));
        const warp = Math.sin(u / 6 + v / 12) + 0.45 * Math.sin(v / 3 + p) + 0.17 * Math.sin(u * 2 - v);
        const y = t * h + Math.min(1, Math.max(0, t * 6)) * warp * (0.38 + t * 0.54);
        const band = 0.46 + 0.27 * Math.sin(h * t * 1.2 + p) + 0.17 * Math.cos(h * t * 3.7);
        c.copy(rust).lerp(ochre, band).lerp(sand, t > 0.97 ? 0.62 : t < 0.14 ? 0.29 : 0);
        c.multiplyScalar(0.94 + 0.1 * Math.sin(5 * a + p) + 0.08 * Math.cos(a * 26 + t));
        const k = positions.length / 3;
        positions.push(u, y, v);
        colors.push(c.r, c.g, c.b);
        uv.push((u + 0.64 * v) / 5, (y - v * 0.67 + u * 0.27) / 5);
        if (row && j) idx.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1);
      }
    });
  });
  const geo = new THREE.BufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const formation = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: detail, roughness: 1, vertexColors: true }));
  formation.name = 'Redrock · sandstone';
  formation.castShadow = formation.receiveShadow = true;
  group.add(formation);
}
