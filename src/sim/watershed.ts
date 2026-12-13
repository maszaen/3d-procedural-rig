/** Hulu → ambang batu → kolam terjun → dataran banjir → bibir jurang.
 * Satu penampang tiap z dipakai oleh renderer, batas air dan penempatan objek.
 */
import * as THREE from 'three';
import { Kit } from './kit';
import { mulberry32 } from './mathx';
import { tree } from './props';

/** Sambungan ke lereng selatan. Nama lama masih dipakai oleh berkas adegan. */
export const LAKE_Z = 30;
export const CREEK = { x0: -80.5, x1: -75.5, bridgeZ: 0, footZ: -60, northBridgeZ: -45 };
export const WEST = { x: -78, lip: -168, rise: 19, half: 2.5, seed: 5150 };
export const EAST = { x: 156, lip: -145, rise: 32, half: 16, seed: 6061 };
type River = typeof WEST;
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const fallRun = 5;
const sourceRun = 34;

export function sectionAt(r: River, z: number) {
  const west = r === WEST;
  const d = z - r.lip;
  const fall = Math.max(0, Math.min(1, d / fallRun));
  // Kecepatan mendatar konstan, jarak jatuh sebanding dengan kuadrat waktu.
  const pool = Math.exp(-(((d - 11) / 6) ** 2));
  const low = 0.03 + 0.00065 * (LAKE_Z - z);
  const y = low + r.rise * (1 - fall ** 2) + Math.max(0, -d) * 0.052;
  const fan = smooth((d - fallRun) / 8);
  const lower = west
    ? smooth((-68 - z) / 14) * smooth((d - 12) / 20)
    : smooth((13 - z) / 26) * smooth((d - 12) / 16);
  const swing = lower * (Math.sin(z * 0.084) + 0.35 * Math.sin(z * 0.175));
  const x = r.x + (west ? 4.6 : 7) * swing + 2.5 * Math.sin(d * 0.14) * smooth(-d / 12);
  const channel = west ? 2.5 : 7 + 9 * smooth((z + 40) / 53);
  const spray = 1 + 0.24 * fall ** 2;
  const w = (west ? 1.9 : 4.6) * spray * (1 - fan) + channel * fan
    + pool * (west ? 4.6 : 7) + lower * Math.sin(z * 0.18) * (west ? 0.65 : 1.55);
  return { x, y, w, fall, pool };
}

export function nearRiver(r: River, x: number, z: number, margin: number) {
  if (z < r.lip - sourceRun || z > LAKE_Z) return false;
  const s = sectionAt(r, z);
  return Math.abs(s.x - x) < s.w + margin;
}

/** Tebing dipahat alur air. Dinding batu mundur di balik tirai air. */
function headland(r: River, x: number, z: number) {
  const d = z - r.lip;
  const s = sectionAt(r, z);
  const off = Math.abs(x - s.x);
  const edge = off - s.w;
  const flank = smooth((edge + 1) / 6);
  const apron = smooth((d + 54) / 14) * smooth((32 - Math.abs(x - r.x)) / 15);
  const lip = smooth((1 - d + flank * (9 + 3 * Math.sin(x * 0.7))) / (2 + flank * 9));
  const crag = 5 + 3 * Math.sin(x * 0.47 + z * 0.22) + 1.7 * Math.sin(z * 0.62 - x * 0.28);
  const crest = smooth((-d - 31) / 6) * 7;
  return apron * lip * (r.rise - 0.55 + Math.max(0, -d) * 0.052 + flank * crag + crest);
}

function atBridge(r: River, z: number, pad = 0) {
  if (r === EAST) return Math.abs(z - 22.5) <= 4 + pad;
  return Math.abs(z) <= 3 + pad || Math.abs(z + 45) <= 2.3 + pad || Math.abs(z + 60) <= 0.75 + pad;
}

export function buildWatersheds(kit: Kit) {
  kit.setFrame(0, 0, 0);
  for (const r of [WEST, EAST]) {
    const rnd = mulberry32(r.seed);
    kit.terrain.addField(r.x - 32, r.lip - 54, r.x + 32, r.lip + 14, (x, z) => headland(r, x, z));
    // Batas air tiap setengah meter, dengan celah sepanjang lebar dek jembatan.
    for (let z = r.lip - sourceRun; z < LAKE_Z; z += 0.5) {
      if (atBridge(r, z + 0.25)) continue;
      const { x, w } = sectionAt(r, z + 0.25);
      kit.solid(x, z + 0.25, w * 2, 0.51, 0, 0, [-1, r.rise + 10]);
    }
    for (const side of [-1, 1]) {
      for (let z = r.lip + 6; z < LAKE_Z - 1; z += 1.2 + rnd() * 3) {
        if (atBridge(r, z, 4)) continue;
        const { x, w, pool } = sectionAt(r, z);
        const px = x + side * (w + 0.1 + rnd() * 0.8);
        const size = 0.2 + rnd() * (0.7 + 1.1 * pool);
        const gy = kit.groundAt(px, z);
        kit.rock(rnd() > 0.3 ? 'rock' : 'rockDark', px, gy + size * 0.18, z, size, size * 0.68, size * 1.3, rnd() * 3, 0);
        if (rnd() < 0.48) for (let k = 0; k < 6; k++) {
          kit.cyl('crop', px + rnd() - 0.5, gy, z + rnd(), 0.035, 0.35 + rnd() * 0.65, 4, 0.01, 0);
        }
      }
      // Batu di kedua sisi tebing menyisakan celah untuk terjunan.
      for (let i = 0; i < 38; i++) {
        const size = 1.4 + rnd() * 3;
        const x = r.x + side * (sectionAt(r, r.lip).w + size + rnd() * 13);
        const z = r.lip + rnd() * 3 - 1.5;
        const y = rnd() * r.rise * 0.95;
        kit.rock(i % 4 ? 'rock' : 'rockDark', x, y, z, size, size * 1.6, size, rnd() * 3, 0);
      }
      for (let i = 0; i < 28; i++) {
        const x = r.x + side * (10 + rnd() * 19);
        const z = r.lip - 5 - rnd() * 35;
        const h = kit.groundAt(x, z);
        if (Math.abs(kit.groundAt(x + 0.5, z) - h) < 0.8)
          tree(kit, x, z, 1.1 + rnd() * 0.85, true, rnd());
      }
    }
  }
}

// Mesh menghadap ke atas, baris dari hulu sampai hilir.
export function riverGrid(nx: number, nz: number, sample: (i: number, j: number) => number[]) {
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const [x, y, z, u, v, red, green, blue] = sample(i, j);
    pos.push(x, y, z);
    uv.push(u, v);
    col.push(red, green, blue);
    if (j && i) {
      const k = j * (nx + 1) + i;
      idx.push(k - nx - 2, k - 1, k, k - nx - 2, k, k - nx - 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, values, size] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3]] as const) {
    geo.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
  }
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function addWatersheds(group: THREE.Group, walkables: THREE.Object3D[], tex: THREE.Texture) {
  const flow = tex.clone();
  flow.repeat.set(1, 1);
  const water = new THREE.MeshStandardMaterial({ map: flow, vertexColors: true, roughness: 0.38, side: THREE.DoubleSide });
  const land = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
  const sprayUpdates: Array<(time: number) => void> = [];
  for (const r of [WEST, EAST]) {
    const impact = sectionAt(r, r.lip + fallRun);
    sprayUpdates.push(addSpray(group, impact.x, impact.y, r.lip + fallRun, impact.w, r.seed + 1));
    const plateau = riverGrid(96, 102, (i, j) => {
      const x = r.x + (i - 48) * 2 / 3, z = r.lip - 54 + j * 2 / 3;
      const y = headland(r, x, z);
      const f = 0.78 + 0.12 * Math.sin(4 * y) + 0.08 * Math.sin(x * 2 + z);
      const high = y > r.rise - 0.7 && z < r.lip - 2;
      return [x, y - 0.01, z, 0, 0, f * 0.25, f * (high ? 0.26 : 0.19), f * 0.135];
    });
    const hill = new THREE.Mesh(plateau, land);
    hill.receiveShadow = true;
    group.add(hill);
    walkables.push(hill);
    const start = r.lip - sourceRun;
    const rows = (LAKE_Z - start) * 4;
    const river = riverGrid(24, rows, (i, j) => {
      const z = start + j / 4;
      const { x, y, w, fall, pool } = sectionAt(r, z);
      const u = i / 12 - 1;
      const rapids = Math.sin(Math.PI * fall);
      const streak = 0.5 + 0.5 * Math.cos(i * 4.1 + Math.sin(i * 2.1));
      const impact = Math.exp(-(((z - r.lip - fallRun - 0.5) / 1.65) ** 2));
      const foam = Math.min(1, rapids * (0.56 + streak * 0.59) + impact + pool * 0.25 + Math.abs(u) ** 6 * 0.26);
      const ripple = Math.sin(z * 4 + u * 13) * 0.022 * (1 + pool) * smooth((LAKE_Z - z) / 5);
      return [x + u * w, y + ripple, z + rapids * streak * 0.34, u * (2 + rapids * 2), z / 5 - y / 18,
        0.055 + foam * 0.65, 0.245 + foam * 0.56, 0.32 + foam * 0.56];
    });
    group.add(new THREE.Mesh(river, water));
    for (const side of [-1, 1]) {
      const bank = riverGrid(5, rows, (i, j) => {
        const z = start + j / 4;
        const { x, y, w } = sectionAt(r, z);
        const t = (side === 1 ? i : 5 - i) / 5;
        const px = x + side * (w - 0.25 + 2.25 * t);
        const h = 0.03 + 0.00065 * (LAKE_Z - z);
        // Lahan kering berakhir di bibir. Hindari dinding vertikal pada tepi pita.
        const slope = smooth((r.lip + 0.25 - z) / 3);
        const high = slope * (y - h) * (1 - smooth((t - 0.45) / 0.55));
        const k = 0.65 + 0.15 * Math.cos(z * 1.2 + i) + 0.15 * Math.sin(z * 3);
        const ridge = h + high - 0.12 + (0.17 + 0.29 * k) * Math.sin(Math.PI * t);
        const height = atBridge(r, z, 1) ? Math.min(0.045, ridge) : ridge;
        return [px, height, z, t, z, 0.36 * k, 0.26 * k, 0.145 * k];
      });
      group.add(new THREE.Mesh(bank, land));
    }
  }
  return (time: number) => {
    flow.offset.y = -time * 0.32;
    for (const update of sprayUpdates) update(time);
  };
}

/** Buih di kaki terjunan, satu draw call per sungai. Posisi fungsi waktu
 * absolut, agar scrub dan render ulang menghasilkan percikan yang sama. */
export function addSpray(group: THREE.Group, x: number, y: number, z: number, w: number, seed: number, scale = 1) {
  const rnd = mulberry32(seed);
  const drops = Array.from({ length: 240 }, (_, i) => ({
    u: rnd() * 2 - 1, phase: rnd(), drift: rnd() - 0.5,
    speed: 2 + rnd() * 3, lift: 2 + rnd() * 4, size: i < 70 ? 0.24 + rnd() * 0.32 : 0.035 + rnd() * 0.08,
  }));
  const spray = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ color: 0xe4f7f8, transparent: true, opacity: 0.53, depthWrite: false }), drops.length);
  spray.position.set(x, y, z);
  spray.scale.setScalar(scale);
  spray.boundingSphere = new THREE.Sphere(new THREE.Vector3(), w + 9);
  spray.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(spray);
  const m = new THREE.Matrix4();
  const update = (time: number) => {
    drops.forEach((p, i) => {
      const life = 2 * p.lift / 9.81;
      const t = (time + p.phase * life) % life;
      const size = p.size * (1 - t / life);
      const h = p.lift * t - 4.905 * t * t;
      m.makeScale(size * 1.6, size, size);
      m.setPosition(p.u * w / scale + p.drift * t, i < 70 ? h * 0.22 : h, t * p.speed);
      spray.setMatrixAt(i, m);
    });
    spray.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return update;
}
