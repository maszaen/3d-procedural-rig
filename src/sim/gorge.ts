/** Jurang selatan. Mesh dan kaki memakai segitiga yang sama, termasuk jalan
 * berkelok di tebing barat. Datum pusat kota = 0, Willow Bend = -160 m. */
import * as THREE from 'three';
import { Kit } from './kit';
import { mulberry32 } from './mathx';
import { EAST, WEST, LAKE_Z, riverGrid, addSpray } from './watershed';
import { tree } from './props';
import { TRACK_X } from './railway';

export const FLOOR = -160;
export const CUT = { x0: -320, x1: 420, z0: LAKE_Z, z1: 464 };
const STEP = 2;
const nx = (CUT.x1 - CUT.x0) / STEP, nz = (CUT.z1 - CUT.z0) / STEP;
const streams = [{ x: -248, half: 3.15 }, WEST, EAST];
const clamp = (v: number) => Math.max(0, Math.min(1, v));
function ease(t: number) {
  const a = clamp(t);
  return a * a * (3 - 2 * a);
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const trunk = (x: number) => 289 + 7 * Math.sin(x / 26) + 3 * Math.sin(x / 11);
const riverY = (x: number) => FLOOR - 0.16 - (EAST.x - x) * 0.0013;
const falls = 58, landing = 94;

export function streamAt(r: typeof streams[number], z: number) {
  const plunge = clamp((z - falls) / (landing - falls));
  const y = z < falls ? 0.03 - 0.0004 * (z - LAKE_Z)
    : mix(0.0188, FLOOR - 0.05, plunge * plunge)
      - (FLOOR - 0.05 - riverY(r.x)) * clamp((z - landing) / (trunk(r.x) - landing));
  const curve = ease((z - 114) / 42) * (1 - ease((z - 239) / 38));
  const x = r.x + curve * (4 * Math.sin(z / 21) + 1.6 * Math.cos(z / 8));
  const pool = Math.exp(-(((z - 102) / 12) ** 2));
  const w = mix(r.half, r === EAST ? 7 : 3.4, ease((z - LAKE_Z) / 28)) + pool * 6;
  return { x, y, w, plunge, pool };
}

// Cekungan bertingkat dengan lapisan batu yang tersingkap pada lereng curam.
function rockFace(x: number, z: number) {
  const wave = 7 * Math.sin(x / 15) + 3.8 * Math.sin(x / 6) + 2 * Math.cos(x / 3);
  const abutment = ease((Math.abs(x - TRACK_X) - 7) / 22);
  const near = 54 + abutment * (wave - 5 * Math.cos(x / 39) - 9 * Math.exp(-(((x - 12) / 13) ** 2)));
  const far = 442 - abutment * (wave + 10 + 8 * Math.cos(x / 37));
  const ribs = Math.sin(x / 9 + 0.4 * Math.cos(z / 8)) + 0.56 * Math.sin(x / 3.8 + Math.cos(z / 17));
  const rough = 0.064 * ribs + 0.025 * Math.sin(x / 2.5 + z / 6) + 0.009 * Math.cos(x * 4.76 - z * 2.37);
  const t = Math.min((z - near) / (151 - near), (far - z) / (far - 335),
    (x + 320) / (50 + 6 * Math.sin(z / 23)), (420 - x) / (110 + 34 * Math.sin(z / 35)));
  const f = clamp(t + (rough + 0.017 * Math.sin(x / 19 + 0.8 * z)) * Math.sin(Math.PI * clamp(t)));
  return FLOOR * (0.22 * ease(f / 0.19) + 0.42 * ease((f - 0.21) / 0.3)
    + 0.18 * ease((f - 0.54) / 0.19) + 0.18 * ease((f - 0.7) / 0.3));
}

const left = -218, right = -110;
const roadZ = (i: number) => 62 + i * 22;
function cutRoad(x: number, z: number, y: number) {
  if (x < left - 18 || x > right + 18 || z > 174) return y;
  const a = clamp((x - left) / (right - left));
  const run = (i: number) => FLOOR / 5 * (i + (i % 2 ? 1 - a : a));
  const i = Math.floor((z - roadZ(0)) / 22);
  const top = i < 0 ? 0 : run(i);
  const bottom = i >= 4 ? FLOOR : run(i + 1);
  const side = Math.sin(x / 3.8 + z / 7) + 0.35 * Math.sin(x / 1.7);
  const h = i < -1 ? 0 : i > 4 ? FLOOR : mix(top, bottom, ease((z - roadZ(i) - 6 + side * 1.25) / 10));
  return mix(y, h, ease((Math.min(x - left, right - x) + 18) / 12));
}

function elevation(x: number, z: number) {
  let y = cutRoad(x, z, rockFace(x, z));
  if (z < 316) for (const r of streams) {
    if (Math.abs(x - r.x) > 35 || z > trunk(r.x) + 6) continue;
    const a = streamAt(r, z);
    const d = Math.abs(x - a.x) - a.w;
    // Cekungan di balik air terjun mundur dari lintasan parabola air.
    const bed = z < landing ? Math.min(0, streamAt(r, z + 6 * ease((z - 51) / 7)).y - 1.1) : a.y - 1.1;
    const bank = z < falls ? 0 : Math.min(0, a.y + 0.7);
    const cut = mix(bed, bank, ease((d + 1.5) / 2.4));
    y = mix(cut, y, ease((d - 1.5) / 12));
  }
  if (x >= -278 && x <= EAST.x + 12 && z > 266) {
    const edge = Math.max(Math.abs(z - trunk(x)) - 9, x - EAST.x - 7);
    const bottom = riverY(x) - 1.35;
    y = mix(Math.min(y, bottom), y, ease((edge + 1.5) / 2.5));
  }
  return y;
}

// Simpan grid sekali untuk visual, tabrakan dan navigasi.
let samples: Float32Array | undefined;
function data() {
  if (!samples) {
    samples = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++)
      samples[j * (nx + 1) + i] = elevation(CUT.x0 + i * STEP, CUT.z0 + j * STEP);
  }
  return samples;
}
export function canyonY(x: number, z: number) {
  if (x < CUT.x0 || x >= CUT.x1 || z < CUT.z0 || z >= CUT.z1) return 0;
  const ax = (x - CUT.x0) / STEP, az = (z - CUT.z0) / STEP;
  const i = Math.floor(ax), j = Math.floor(az);
  const k = i + (nx + 1) * j, u = ax - i, v = az - j;
  const h = data();
  return h[k] * (1 - Math.max(u, v)) + h[k + nx + 2] * Math.min(u, v)
    + (u > v ? h[k + 1] * (u - v) : h[k + nx + 1] * (v - u));
}

export function buildGorge(k: Kit) {
  k.setFrame(0, 0, 0);
  k.terrain.districts.push({
    x0: -272, z0: 51, x1: 266, z1: 342, floor: FLOOR, link: { x: left - 2, z: 56 },
    accepts: (x, z, y) => y < -0.6 || (x >= left - 7 && x <= right + 7 && z >= 56),
  });
  // Jembatan kecil di atas Cedar menyambung jalan turun ke pasar desa.
  k.terrain.basin = { ...CUT, height: (x, z) =>
    x >= -96 && x <= -66 && Math.abs(z - 206) < 3 ? FLOOR + 0.19 : canyonY(x, z) };
  k.box('deck', -81, FLOOR - 0.28, 206, 30, 0.47, 6);
  for (const s of [-1, 1]) {
    k.box('post', -81, FLOOR + 1.04, 206 + s * 2.9, 30, 0.14, 0.14);
    k.solid(-81, 206 + s * 2.9, 30, 0.18, 0, 0, [FLOOR, FLOOR + 1.5]);
    for (let x = -95; x < -66; x += 2.8)
      k.cyl('trunk', x, FLOOR - 2.3, 206 + s * 2.9, 0.17, 3.53, 7);
  }
  for (const r of streams) {
    for (let z = LAKE_Z + 1; z < trunk(r.x); z += 2) {
      if (r === WEST && Math.abs(z - 206) <= 3) continue;
      const a = streamAt(r, z);
      k.solid(a.x, z, 2 * a.w, 2.02, 0, 0, [FLOOR - 4, 1]);
    }
  }
  for (let x = -278; x <= EAST.x + 6; x += 2)
    k.solid(x, trunk(x), 2.02, 18, 0, 0, [FLOOR - 4, FLOOR + 3]);

  // Saluran keluar menghilang di bawah tebing kapur di barat.
  k.withLocal(-266, trunk(-266), Math.PI / 2, () => {
    k.box('void', 0, FLOOR - 2, 0, 20, 11, 1);
    for (let i = -5; i <= 5; i++) k.rock('rockDark', i * 2.6, FLOOR + 12 - i * i * 0.47, 0.5, 5.6, 5.8, 6, i, 0);
  });
  // Pengaman di tepi tebing, mengikuti kontur; sisi jalur rel terbuka.
  for (let x = -65; x <= 125; x += 2) {
    if (Math.abs(x - TRACK_X) < 5 || Math.abs(x - 12) < 3) continue;
    let z = 31;
    while (z < 80 && canyonY(x, z + 1) >= -0.1) z++;
    k.rock('rock', x, -0.28, z, 1.45, 0.68, 1.38, x, 0);
    k.solid(x, z, 2.2, 1.3, 0, 0, [-2, 2]);
  }
  // Patok jalan setapak dan batuan runtuh di luar lebar jalan.
  const rnd = mulberry32(1944);
  for (let i = 0; i < 5; i++) {
    for (let x = left + 9; x < right - 5; x += 7) {
      const z = roadZ(i) + 3.4, y = canyonY(x, z);
      k.cyl('trunk', x, y - 0.32, z, 0.16, 1.38, 7);
      k.cyl('trim', x, y + 0.73, z, 0.164, 0.18, 7);
      const d = 0.72 + rnd() * 2;
      k.rock('rockDark', x, canyonY(x, z - 10) - 0.4, z - 10, 1.8 * d, 1.6 * d, d, 0, 0);
    }
  }
  // Semak di jalur pandang antara promenade dan jurang.
  for (let i = 0; i < 128; i++) {
    const x = rnd() * 181 - 62, z = 32 + rnd() * 22;
    if (canyonY(x, z + 2) < -0.02 || Math.abs(x - 12) < 5 || Math.abs(x - TRACK_X) < 8) continue;
    if (i % 6 === 0) tree(k, x, z, rnd() * 0.7 + 0.68, i % 12 === 0, rnd());
    else k.blob(i % 3 ? 'leaf' : 'crop', x, 0.25, z, 0.37 + rnd() * 0.86, 0.72, 0);
  }
  for (let i = 0; i < 2330; i++) {
    const x = CUT.x0 + rnd() * (CUT.x1 - CUT.x0), z = 31 + rnd() * 430;
    if (Math.abs(x - TRACK_X) < 17 || (x > -234 && x < -96 && z < 217)
      || (x > -73 && x < 69 && z < 277) || Math.abs(z - trunk(x)) < 13
      || streams.some(r => Math.abs(streamAt(r, z).x - x) < streamAt(r, z).w + 3)) continue;
    const y = canyonY(x, z);
    const slope = Math.abs(canyonY(x + 1, z) - y) + Math.abs(canyonY(x, z + 1) - y);
    if (slope > 0.65) {
      if (rnd() > 0.33) continue;
      const size = 2 + 4 * rnd();
      for (let j = -1; j <= 1; j++) {
        const u = x + j * size * 0.91;
        k.rock('rockDark', u, canyonY(u, z) - 1.8, z, size * 1.28, size * (1.14 - Math.abs(j) * 0.42), size * 0.84, rnd() * 3, 0);
      }
    } else if (x < 265 && rnd() < 0.68) {
      k.atLevel(y, () => tree(k, x, z, 0.63 + rnd() * 1.53, true, rnd()));
    }
  }
}

export function addGorge(group: THREE.Group, walkables: THREE.Object3D[], texture: THREE.Texture) {
  const h = data();
  const grass = new THREE.Color(0xa9a46f), shale = new THREE.Color(0x59473f);
  const stone = new THREE.Color(0xad8461), pine = new THREE.Color(0x778049);
  const color = new THREE.Color(), tint = new THREE.Color();
  const geo = riverGrid(nx, nz, (i, j) => {
    const x = CUT.x0 + STEP * i, z = CUT.z0 + STEP * j, idx = i + j * (nx + 1);
    const y = h[idx];
    const steep = Math.abs(h[idx - 1] - y || 0) + Math.abs(h[idx - nx - 1] - y || 0);
    const strata = 0.48 + 0.31 * Math.cos(0.3 * y + x / 53) + 0.14 * Math.sin(y / 9 + x / 48) + 0.13 * Math.cos(z * 3 - x);
    color.copy(grass).lerp(pine, ease(-y / 120))
      .lerp(tint.copy(shale).lerp(stone, strata), ease(steep / 2.4));
    color.multiplyScalar(0.97 + 0.063 * Math.sin(z * 1.18 + x * 1.76) * Math.cos(4.82 * z) + 0.1 * Math.cos(x / 15 + Math.sin(z / 6)) * Math.cos(z / 14));
    return [x, y, z, 0, 0, color.r, color.g, color.b];
  });
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
  ground.receiveShadow = true;
  ground.name = 'Willow Gorge';
  group.add(ground);
  walkables.push(ground);

  const road = new THREE.MeshStandardMaterial({ color: 0xad855b, roughness: 1 });
  const trail = (x0: number, z0: number, x1: number, z1: number) => {
    const g = riverGrid(x1 - x0, z1 - z0, (i, j) => {
      const x = x0 + i, z = z0 + j;
      return [x, canyonY(x, z) + 0.039, z, 0, 0, 1, 1, 1];
    });
    group.add(new THREE.Mesh(g, road));
  };
  trail(left - 4, 30, left + 2, 59);
  for (let i = 0; i < 5; i++) {
    const x = i % 2 ? left - 4 : right;
    trail(left - 4, roadZ(i) - 3, right + 4, roadZ(i) + 3);
    trail(x, roadZ(i) + 3, x + 4, i === 4 ? 203 : roadZ(i + 1) - 3);
  }
  trail(right, 203, -96, 209);

  const flow = texture.clone();
  flow.repeat.set(1, 1);
  const water = new THREE.MeshStandardMaterial({ map: flow, side: THREE.DoubleSide, vertexColors: true, roughness: 0.4 });
  const spray = streams.map((r, i) => {
    const a = streamAt(r, landing);
    return addSpray(group, a.x, a.y, landing, a.w, 170 + i, 1.8);
  });
  for (const r of streams) {
    const rows = Math.ceil((trunk(r.x) - LAKE_Z) * 3);
    const sheet = riverGrid(18, rows, (i, j) => {
      const z = LAKE_Z + j / 3;
      const { x, y, w, plunge, pool } = streamAt(r, z);
      const u = i / 9 - 1;
      const rapids = Math.sin(Math.PI * plunge);
      const foam = 0.24 * Math.pow(u, 6) + pool * 0.54 + rapids * (0.53 + 0.22 * Math.sin(i * 2.5));
      return [x + u * w, y, z + rapids * 0.32 * Math.cos(i * 4), u * 3, z / 5 - y / 14,
        0.05 + foam * 0.72, 0.245 + foam * 0.57, 0.32 + foam * 0.54];
    });
    group.add(new THREE.Mesh(sheet, water));
  }
  const stream = riverGrid(16, 442, (i, j) => {
    const x = EAST.x + 7 - j, t = i / 8 - 1;
    return [x, riverY(x) - 0.012, trunk(x) + t * 9, 2 * t, j / 7, 0.07, 0.3, 0.36];
  });
  group.add(new THREE.Mesh(stream, water));
  return (seconds: number) => {
    flow.offset.y = -0.54 * seconds;
    for (const update of spray) update(seconds);
  };
}
