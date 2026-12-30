/** Hulu → ambang batu → kolam terjun → dataran banjir → bibir jurang.
 * Satu penampang tiap z dipakai oleh renderer, batas air dan penempatan objek.
 */
import * as THREE from 'three';
import { cliff } from '../assets/cliff';
import { Kit } from './kit';
import { mulberry32 } from './mathx';
import { LINE_Z, NORTH_BORE, railDistance } from './railway';
import { bush, tree } from './props';

/** Sambungan ke lereng selatan. Nama lama masih dipakai oleh berkas adegan. */
export const LAKE_Z = 30;
export const CREEK = { x0: -80.5, x1: -75.5, bridgeZ: 0, footZ: -60, northBridgeZ: -45 };
export const WEST = { x: -78, fallX: -78, lip: -292, span: 87, rise: 54, half: 2.5, seed: 5150 };
export const EAST = { x: 156, fallX: (NORTH_BORE.start + NORTH_BORE.end) / 2, lip: -229, span: (NORTH_BORE.end - NORTH_BORE.start) / 2, rise: 61, half: 16, seed: 6061 };
type River = typeof WEST;
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const fallRun = 8;
export const SOURCE_RUN = 148;

export function sectionAt(r: River, z: number) {
  const west = r === WEST;
  const d = z - r.lip;
  const fall = Math.max(0, Math.min(1, d / fallRun));
  // Kecepatan mendatar konstan, jarak jatuh sebanding dengan kuadrat waktu.
  const pool = Math.exp(-(((d - 11) / 6) ** 2));
  const low = 0.03 + 0.00065 * (LAKE_Z - z);
  // Telaga di cekungan granit memberi makan jeram dan dua ambang batu.
  const up = Math.max(0, Math.min(110, -d));
  const y = low + r.rise * (1 - fall ** 2) + up * 0.145
    + 5 * smooth((up - 29) / 10) + 8 * smooth((up - 70) / 9);
  const fan = smooth((d - fallRun) / 8);
  const lower = west
    ? smooth((-68 - z) / 14) * smooth((d - 12) / 20)
    : smooth((13 - z) / 26) * smooth((d - 52) / 30);
  const swing = lower * (Math.sin(z * 0.084) + 0.35 * Math.sin(z * 0.175));
  const x = r.x + (r.fallX - r.x) * (1 - smooth((d - 16) / 68))
    + (west ? 4.6 : 7) * swing + (4.2 * Math.sin(d * 0.11) + 3 * Math.sin(d * 0.055)) * smooth(-d / 12);
  const tarn = Math.sqrt(Math.max(0, 1 - ((d + 129) / 19) ** 2));
  const channel = west ? 2.5 : 7 + 9 * smooth((z + 40) / 53);
  const spray = 1 + 0.24 * fall ** 2;
  const w = (west ? 2.8 : 4.8) * spray * (1 - fan) * smooth((d + SOURCE_RUN + 1) / 9)
    + tarn * (13 + 1.4 * Math.sin(d * 0.41)) + channel * fan
    + pool * (west ? 4.6 : 7) + lower * Math.sin(z * 0.18) * (west ? 0.65 : 1.55);
  return { x, y, w, fall, pool };
}

export function nearRiver(r: River, x: number, z: number, margin: number) {
  if (z < r.lip - SOURCE_RUN || z > LAKE_Z) return false;
  const s = sectionAt(r, z);
  return Math.abs(s.x - x) < s.w + margin;
}

/** Tebing dipahat alur air. Dinding batu mundur di balik tirai air. */
function headland(r: River, x: number, z: number) {
  const d = z - r.lip;
  const s = sectionAt(r, z);
  const off = Math.abs(x - s.x);
  const edge = off - s.w;
  const side = Math.abs(x - r.fallX);
  const flank = smooth((edge + 0.4) / 5);
  const rail = r === EAST ? smooth((railDistance(x, z) - 7) / 36) : 1;
  const apron = smooth((d + SOURCE_RUN + 50) / 26) * smooth((r.span + rail * 55 - side) / (r.span - 12 + rail * 40));
  const shoulder = smooth((side - 9) / 49);
  const buttress = (8 * Math.sin(x / 11) + 5 * Math.cos(x / 5) + 4 * Math.sin(z / 12)) * shoulder;
  const brow = 12 + shoulder * 36 + buttress + 3 * Math.sin(x * 0.32) - 12 * smooth((45 - side) / 12) * shoulder;
  const lip = smooth((0.6 - d + flank * brow) / (1.5 + flank * (brow + 9 + shoulder * 28)));
  const draw = d > 0 ? smooth(edge / 10) : 1;
  const crag = 10 + 4 * Math.sin(x * 0.47 + z * 0.22) + 1.7 * Math.sin(z * 0.62 - x * 0.28)
    + (7 + 6 * Math.sin(x * 0.135 - z * 0.09)) * smooth(edge / 13);
  const rim = 19 * smooth((-d - SOURCE_RUN + 1) / 9);
  const height = apron * lip * (Math.max(s.y, r.rise) - 0.78 + flank * crag + rim)
    * (1 - smooth(d / 8) * (1 - draw));
  // Penampang atap tepat bertemu dua portal terowongan.
  const roof = r === EAST && side <= r.span ? 12 * Math.min(1, Math.max(0, (24 - Math.abs(z - LINE_Z)) / 12)) : 0;
  return Math.max(roof, height);
}

function atBridge(r: River, z: number, pad = 0) {
  if (r === EAST) return Math.abs(z - 22.5) <= 4 + pad;
  return Math.abs(z) <= 3 + pad || Math.abs(z + 45) <= 2.3 + pad || Math.abs(z + 60) <= 0.75 + pad;
}

export function buildWatersheds(kit: Kit) {
  kit.setFrame(0, 0, 0);
  for (const r of [WEST, EAST]) {
    const rnd = mulberry32(r.seed);
    kit.terrain.addField(r.fallX - r.span - 55, r.lip - SOURCE_RUN - 50, r.fallX + r.span + 55, r.lip + 72,
      (x, z, refY) => r === EAST && refY < 9 && Math.abs(z - LINE_Z) < 5 ? 0 : headland(r, x, z));
    // Kelompok batu basah, kerikil dan pakis mengikuti garis kolam.
    const shore = mulberry32(r.seed + 87);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 26; i++) {
        const z = r.lip + 8 + shore() * 27;
        const s = sectionAt(r, z);
        const x = s.x + side * (s.w + 0.32 + 2.6 * shore());
        const size = 0.47 + shore() * (0.52 + 1.6 * s.pool);
        for (let j = 0; j < 5; j++) {
          const px = x + shore() * 2 - 1, pz = z + shore() * 2 - 1;
          const y = kit.groundAt(px, pz);
          const radius = size * (j ? 0.12 + shore() * 0.42 : 1);
          kit.rock(j % 3 ? 'rock' : 'rockDark', px, y + 0.09, pz, radius, radius * 0.73, radius * 1.43, shore() * 3);
          if (j > 2 && y < 3 && !nearRiver(r, px, pz, 0.4))
            bush(kit, px, y, pz, radius * 1.26);
        }
      }
      for (let i = 0; i < 43; i++) {
        const z = r.lip + 14 + shore() * 55;
        const s = sectionAt(r, z);
        const x = s.x + side * (s.w + 2.4 + shore() * 12);
        const y = kit.groundAt(x, z);
        if (y < 3 && Math.abs(kit.groundAt(x + 1, z) - y) < 0.65) {
          bush(kit, x, y, z, 0.54 + shore() * 1.19);
        }
      }
    }
    // Batas air tiap setengah meter, dengan celah sepanjang lebar dek jembatan.
    for (let z = r.lip - SOURCE_RUN; z < LAKE_Z; z += 0.5) {
      if (atBridge(r, z + 0.25)) continue;
      const { x, w, y } = sectionAt(r, z + 0.25);
      kit.solid(x, z + 0.25, w * 2, 0.51, 0, 0, [z < r.lip ? y - 2 : -1, y + 8]);
    }
    for (const side of [-1, 1]) {
      for (let z = r.lip + 6; z < LAKE_Z - 1; z += 1.2 + rnd() * 3) {
        if (atBridge(r, z, 4)) continue;
        const { x, w, pool } = sectionAt(r, z);
        const px = x + side * (w + 0.1 + rnd() * 0.8);
        const size = 0.2 + rnd() * (0.7 + 1.1 * pool);
        const gy = kit.groundAt(px, z);
        kit.rock(rnd() > 0.3 ? 'rock' : 'rockDark', px, gy + size * 0.18, z, size, size * 0.68, size * 1.3, rnd() * 3);
        if (rnd() < 0.48) for (let k = 0; k < 6; k++) {
          const rx = px + rnd() - 0.5, rz = z + rnd(), h = 0.45 + rnd() * 0.65;
          if (k % 3 === 0) kit.plant('reed', rx, gy - 0.03, rz, h, rx + rz);
        }
      }
      // Batu di kedua sisi tebing menyisakan celah untuk terjunan.
      for (let i = 0; i < 38; i++) {
        const size = 1.4 + rnd() * 3;
        const x = r.fallX + side * (sectionAt(r, r.lip).w + size + rnd() * 13);
        const z = r.lip + rnd() * 4 - 2;
        const y = (0.78 + 0.2 * rnd()) * headland(r, x, z);
        kit.rock(i % 4 ? 'rockDark' : 'rock', x, y, z, size, size * 1.3, size, rnd() * 3);
      }
      // Runtuhan batu di kaki tebing.
      for (let i = 0; i < 105; i++) {
        const z = r.lip + 4 + rnd() * 52;
        const x = r.fallX + side * (6 + rnd() * 68);
        if (nearRiver(r, x, z, 2) || Math.hypot(x - (r === EAST ? 232 : -59), z - r.lip - 24) < 6) continue;
        const y = headland(r, x, z);
        if (y > 28 || y < 0.08) continue;
        const size = 0.4 + rnd() * 3;
        kit.rock(i % 3 ? 'rockDark' : 'rock', x, y - 0.24, z, size, size * 1.25, size * 1.6, i);
      }
      for (let i = 0; i < 28; i++) {
        const x = r.fallX + side * (10 + rnd() * 19);
        const z = r.lip - 5 - rnd() * 77;
        if (nearRiver(r, x, z, 2) || (r === EAST && Math.abs(z - LINE_Z) < 6)) continue;
        const h = kit.groundAt(x, z);
        if (Math.abs(kit.groundAt(x + 0.5, z) - h) < 0.8)
          tree(kit, x, z, 1.1 + rnd() * 0.85, true, rnd());
      }
    }
  }
}

// Mesh menghadap ke atas, baris dari hulu sampai hilir.
export function riverGrid(nx: number, nz: number, sample: (i: number, j: number) => number[],
  omit?: (x: number, z: number) => boolean) {
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const [x, y, z, u, v, red, green, blue] = sample(i, j);
    pos.push(x, y, z);
    uv.push(u, v);
    col.push(red, green, blue);
    if (j && i && !omit?.(x, z)) {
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

export function addWatersheds(group: THREE.Group, walkables: THREE.Object3D[], tex: THREE.Texture, detail: THREE.Texture, cut?: { z0: number; section:(z:number)=>{center:number; half:number; level:number} }) {
  const flow = tex.clone();
  flow.repeat.set(1, 1);
  const water = new THREE.MeshStandardMaterial({ name: 'water', map: flow, vertexColors: true, roughness: 0.38, side: THREE.DoubleSide });
  water.userData.mirror = !!cut;
  const face = cliff(new THREE.MeshStandardMaterial({ map: detail, vertexColors: true, roughness: 1 }), 'mossy', { snow: true }), land = new THREE.MeshStandardMaterial({ map: detail, vertexColors: true, roughness: 1 });
  const sprayUpdates: Array<(time: number) => void> = [];
  for (const r of [WEST, EAST]) {
    const impact = sectionAt(r, r.lip + fallRun);
    sprayUpdates.push(addSpray(group, impact.x, impact.y, r.lip + fallRun, impact.w, r.seed + 1));
    const base = new THREE.Color(), lowland = new THREE.Color(0x636749);
    const granite = new THREE.Color(0x827b78), ice = new THREE.Color(0xe8edf1);
    const plateau = riverGrid((r.span + 55) * 2, SOURCE_RUN + 122, (i, j) => {
      const x = r.fallX - r.span - 55 + i, z = r.lip - SOURCE_RUN - 50 + j;
      const y = headland(r, x, z);
      const f = 0.9 + 0.08 * Math.sin(2 * y) + 0.07 * Math.sin(x * 2 + z);
      const snow = smooth((y + 3 * Math.sin(x / 4 + z / 7) - 86) / 13);
      base.copy(lowland).lerp(granite, smooth((y - 10) / 52))
        .lerp(ice, snow).multiplyScalar(f);
      return [x, y - 0.01, z, x / 7, (z - y) / 7, base.r, base.g, base.b];
    }, (x, z) => r === EAST && (x <= NORTH_BORE.start || x > NORTH_BORE.end)
      && Math.abs(z - 0.5 - LINE_Z) < 6);
    const hill = new THREE.Mesh(plateau, face);
    hill.receiveShadow = true;
    group.add(hill);
    walkables.push(hill);
    const start = r.lip - SOURCE_RUN;
    const rows = (LAKE_Z - start) * 4;
    const omit = cut && r === EAST ? (_x: number, z: number) => z > cut.z0 : undefined;
    const cols = cut && r===EAST ? 48 : 24;
    const river = riverGrid(cols, rows, (i, j) => {
      const z = start + j / 4;
      const source = sectionAt(r, z);
      const {fall,pool} = source;
      const a = r===EAST && cut && z>=cut.z0 ? cut.section(z) : undefined;
      const x=a?.center??source.x, y=a?.level??source.y, w=a?.half??source.w;
      const u = 2*i / cols - 1;
      const rapids = Math.sin(Math.PI * fall);
      const streak = 0.5 + 0.5 * Math.cos(i * 4.1 + Math.sin(i * 2.1));
      const impact = Math.exp(-(((z - r.lip - fallRun - 0.5) / 1.65) ** 2));
      const foam = Math.min(1, rapids * (0.49 + streak * 0.55 + 0.12 * Math.sin(y * 0.87 + i)) + impact + pool * 0.25 + Math.abs(u) ** 6 * 0.26);
      const ripple = Math.sin(z * 4 + u * 13) * (a ? .003 : .022) * (1 + pool) * smooth((LAKE_Z - z) / 5);
      const brokenEdge = rapids * (0.34 * Math.sin(17 * u + y * 0.35) + 0.22 * Math.cos(y * 0.76 + u));
      return [x + u * (w + brokenEdge), y + ripple, z + rapids * streak * 0.55, u * (2 + rapids * 2 + (a?smooth((z-cut!.z0)/65):0)), z / 5 - y / (a?14:18),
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
        // Tepi telaga harus berakhir di batuan hulu, bukan menjuntai
        // sampai dasar dunia dan memotong lorong rel di bawah air terjun.
        const bed = z < r.lip ? headland(r, px, z) - 0.35 : -Infinity;
        const height = atBridge(r, z, 1) ? Math.min(0.045, ridge) : Math.max(bed, ridge);
        return [px, height, z, px / 5, z / 5, 0.36 * k, 0.26 * k, 0.145 * k];
      }, omit);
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
