/**
 * customMap.ts — Data sebuah map (`RigmoMapSpec`) dan lapisan perubahannya.
 *
 * Map = dunia dasar (`base`, dibangun kode, lihat worlds.ts) + `elements` (daftar perubahan, beberapa KB):
 * tambah bangunan / jalan / properti / kendaraan / model glb, atau kosongkan sebuah area (`clear`) lalu isi yang baru.
 * Menduplikat map hanya menyalin data ini. Dunia dasarnya tidak pernah ikut berubah.
 */
import * as THREE from 'three';
import { Kit, type MatKey, type Opening } from './kit';
import { Terrain } from './terrain';
import { barrel, bench, crate, fence, lamp, tree, wagon } from './props';
import type { NavBounds } from './nav';
import type { SceneTheme, TeleportSpot, World } from './world';
import { loadGlb, type GlbElement } from './glb';
import type { VehicleId } from './vehicles/catalog';
import { ASSETS, type AssetEntry, type AssetId } from '../assets/catalog';
import type { ClearZone } from './kit';
import { mulberry32 } from './mathx';

/** Dunia dasar. Pembangunnya di worlds.ts, daftar siap pakainya di src/maps/catalog.ts. `empty` = tanah datar. */
export type MapBaseId = 'empty' | 'arena' | 'town' | 'gold_mine' | 'wpit07' | 'nucleon' | 'np01';
export type GroundStyle = 'asphalt' | 'grass' | 'grid';

/** Perubahan di atas dunia dasar. Meter, `yaw` dalam derajat. */
export type MapElement =
  /** Kosongkan area dunia dasar (bangunan, properti, dinding yang berpusat di dalam kotak ini). Berlaku untuk `town`. */
  | ({ kind: 'clear' } & ClearZone)
  /** Kendaraan yang bisa dinaiki, dari katalog kendaraan. */
  | { kind: 'vehicle'; vehicle: VehicleId; x: number; z: number; yaw?: number; label?: string }
  /** Benda dari katalog aset. */
  | { kind: 'asset'; asset: AssetId; x: number; z: number; y0?: number; yaw?: number; scale?: number }
  | GlbElement
  | { kind: 'road'; rect: [number, number, number, number]; color?: string }
  | { kind: 'deck'; x: number; z: number; w: number; d: number; h: number; yaw?: number; mat?: MatKey; tag?: 'deck' | 'step' | 'curb' }
  | { kind: 'slab'; x: number; z: number; w: number; d: number; top: number; thickness?: number; yaw?: number; mat?: MatKey }
  | { kind: 'stairs'; x: number; z: number; yaw?: number; baseY?: number; steps: number; rise?: number; tread?: number; width?: number; mat?: MatKey }
  | { kind: 'ramp'; x: number; z: number; length: number; width: number; h: number; yaw?: number; smooth?: boolean; mat?: MatKey }
  | { kind: 'wall'; x: number; z: number; w: number; d: number; h: number; y0?: number; yaw?: number; mat?: MatKey }
  | {
      kind: 'building';
      id: string;
      x: number;
      z: number;
      yaw?: number;
      w: number;
      d: number;
      h?: number;
      floorY?: number;
      wall?: MatKey;
      roof?: MatKey;
      roofStyle?: 'flat' | 'gable';
      sign?: string;
      signStyle?: 'wood' | 'gold';
      doorX?: number;
      openDoor?: boolean;
      windows?: boolean;
    }
  | { kind: 'hill'; x: number; z: number; rx: number; rz: number; h: number; yaw?: number; phase?: number }
  | { kind: 'boulder'; x: number; z: number; rx: number; rz: number; h: number; phase?: number }
  | {
      kind: 'prop';
      prop: 'lamp' | 'barrel' | 'crate' | 'bench' | 'fence' | 'wagon' | 'tree' | 'pine' | 'hitch' | 'trough' | 'groundBench' | 'sack' | 'seatCrate';
      x: number;
      z: number;
      y0?: number;
      yaw?: number;
      size?: number;
      /** Benda padat tempat duduk: 'full' (bawaan), 'back' = hanya sandaran (tokoh bisa duduk di tengah dudukan), 'none'. */
      solid?: 'full' | 'back' | 'none';
      x2?: number;
      z2?: number;
    };

export interface RigmoMapSpec {
  /** Unik per map di dalam project. */
  id: string;
  name: string;
  /** Asal map ini di katalog base map, mis. `copper_valley@1`. */
  from?: string;
  base: MapBaseId;
  groundStyle?: GroundStyle;
  theme: SceneTheme;
  navBounds: NavBounds;
  spawn: { x: number; z: number; headingDeg: number; y?: number };
  hazards?: boolean;
  arenaNpcs?: boolean;
  townExtras?: boolean;
  /** Tampilan film di atas peta kota. `wp07` = langit, matahari, kabut dan pewarnaan film W.Pit 07. */
  look?: 'wp07';
  teleports?: TeleportSpot[];
  /** Perubahan di atas dunia dasar. Dunia dasarnya sendiri tidak disentuh. */
  elements?: MapElement[];
}

const rad = Math.PI / 180;

const PALETTE: Record<MatKey, number> = {
  wallCream: 0xd8c39a,
  wallWhite: 0xe9e6de,
  wallRed: 0xa84838,
  wallGreen: 0x5c7c64,
  wallBlue: 0x5b7c99,
  wallTan: 0xb58c63,
  wallGray: 0x7d8490,
  wallMustard: 0xc99c42,
  brick: 0x97513d,
  stone: 0xa8a49c,
  trim: 0xf1ece1,
  trimDark: 0x3b332d,
  door: 0x4d3527,
  roof: 0x4e463e,
  roofTin: 0x7e8791,
  roofDark: 0x2e3238,
  deck: 0x9c7853,
  deckDark: 0x695039,
  glass: 0x334756,
  post: 0x75573c,
  metal: 0x3c4148,
  leaf: 0x668a46,
  leafPine: 0x3d5c3a,
  trunk: 0x5b4030,
  rock: 0x7f858c,
  rockDark: 0x555b62,
  mountain: 0x8796a1,
  mountainFar: 0x9aa7b1,
  plaster: 0xe6dfd1,
  wallpaper: 0x9c5b4a,
  wallpaperBlue: 0x829ba6,
  floor: 0xb59469,
  floorDark: 0x6a4f35,
  cloth: 0x9e3b33,
  clothGreen: 0x386e4e,
  rug: 0x8a3a2e,
  goodsRed: 0xc24638,
  goodsYellow: 0xe0b64c,
  goodsBlue: 0x4770a1,
  brass: 0xcfa546,
  bottle: 0x4d7a52,
  chalk: 0x2f4436,
  paper: 0xece3cc,
  fireRed: 0xc93b2b,
  void: 0x0d0e12,
  hay: 0xd8bd6a,
  crop: 0x7c9b48,
  soil: 0x7d6347,
  gravel: 0x8d8d92,
  rail: 0x4b4e53,
  plaza: 0xc8c2b6,
  water: 0x5d94ab,
  redRock: 0xb5603f,
  redRockDark: 0x8a432e,
  sand: 0xd3ac7c,
  cactus: 0x5f7f46,
};

/** Terapkan seluruh elemen deklaratif `elements[]` ke dalam `Kit` (baik mode fisika maupun visual). */
export function applyDeclarativeElements(kit: Kit, elements: MapElement[] | undefined) {
  if (!elements || elements.length === 0) return;
  const t = kit.terrain;

  for (const el of elements) {
    switch (el.kind) {
      case 'asset':
      case 'glb': {
        const size = el.kind === 'glb' ? el.solid : (ASSETS[el.asset] as AssetEntry).solid;
        if (!size) break;
        const k = el.kind === 'asset' ? el.scale ?? 1 : 1;
        kit.setFrame(el.x, el.z, (el.yaw ?? 0) * rad);
        kit.obstacle('box', 0, 0, size[0] * k, size[1] * k, el.y0 ?? 0, size[2] * k);
        break;
      }

      case 'deck': {
        const yaw = (el.yaw ?? 0) * rad;
        kit.setFrame(el.x, el.z, yaw);
        kit.walk(el.mat ?? 'plaza', 0, 0, el.w, el.d, el.h, el.tag ?? 'deck', true);
        break;
      }

      case 'slab': {
        const yaw = (el.yaw ?? 0) * rad;
        kit.setFrame(el.x, el.z, yaw);
        kit.slab(el.mat ?? 'roofTin', 0, 0, el.w, el.d, el.top, el.thickness ?? 0.18, 'floor');
        break;
      }

      case 'stairs': {
        const yaw = (el.yaw ?? 0) * rad;
        const rise = el.rise ?? 0.18;
        const tread = el.tread ?? 0.32;
        const width = el.width ?? 2.6;
        const baseY = el.baseY ?? 0;
        const mat = el.mat ?? 'stone';
        const c = Math.cos(yaw);
        const s = Math.sin(yaw);
        kit.setFrame(el.x, el.z, yaw);
        for (let k = 0; k < el.steps; k++) {
          const u = (k + 0.5) * tread;
          const topH = baseY + (k + 1) * rise;
          t.addBox(el.x + u * c, el.z - u * s, tread + 0.02, width, topH, yaw, 'stair');
          kit.box(mat, u, baseY, 0, tread + 0.01, topH - baseY, width);
        }
        break;
      }

      case 'ramp': {
        const yaw = (el.yaw ?? 0) * rad;
        t.addRamp(el.x, el.z, el.length, el.width, el.h, yaw, el.smooth ?? true);
        if (kit.visual) {
          kit.setFrame(el.x, el.z, yaw);
          const steps = 12;
          for (let i = 0; i < steps; i++) {
            const u0 = -el.length / 2 + (i * el.length) / steps;
            const u1 = -el.length / 2 + ((i + 1) * el.length) / steps;
            const sNorm = (i + 0.5) / steps;
            const hh = Math.max(0.04, el.h * (el.smooth !== false ? sNorm * sNorm * (3 - 2 * sNorm) : sNorm));
            kit.box(el.mat ?? 'plaza', (u0 + u1) / 2, 0, 0, el.length / steps + 0.01, hh, el.width, 0, 35);
          }
        }
        break;
      }

      case 'wall': {
        const yaw = (el.yaw ?? 0) * rad;
        const y0 = el.y0 ?? 0;
        kit.setFrame(el.x, el.z, yaw);
        kit.box(el.mat ?? 'wallGray', 0, y0, 0, el.w, el.h, el.d);
        kit.obstacle(Math.min(el.w, el.d) < 0.55 ? 'fence' : 'box', 0, 0, el.w, el.d, y0, el.h);
        break;
      }

      case 'building': {
        const yaw = (el.yaw ?? 0) * rad;
        const h = el.h ?? 4.0;
        const fY = el.floorY ?? 0.18;
        const wallMat = el.wall ?? 'wallWhite';
        const roofMat = el.roof ?? 'roofDark';
        const wt = 0.22;
        const doorX = el.doorX ?? 0;
        const doorW = 1.65;
        const doorH = 2.35;

        kit.setFrame(el.x, el.z, yaw);
        // Lantai dasar bangunan + teras depan tipis agar nyaman dinaiki karakter
        kit.walk('plaza', 0, 0.55, el.w + 0.8, el.d + 1.5, fY, 'deck', true);
        if (kit.visual) {
          kit.box('floor', 0, fY - 0.02, 0, el.w - wt, 0.04, el.d - wt);
        }

        kit.room(el.id, 0, 0, el.w - wt, el.d - wt, fY, fY + h, () => {
          const frontOpenings: Opening[] = [{ x: doorX, w: doorW, y0: fY, h: doorH, door: el.openDoor !== false }];
          if (el.windows !== false && el.w >= 7.5) {
            const sideSpan = el.w / 2 - 1.5;
            if (Math.abs(-sideSpan - doorX) > 1.8) {
              frontOpenings.push({ x: -sideSpan, w: 1.7, y0: fY + 0.9, h: 1.35, door: false });
              kit.win(-sideSpan, fY + 0.9, el.d / 2, 1.7, 1.35, true);
            }
            if (Math.abs(sideSpan - doorX) > 1.8) {
              frontOpenings.push({ x: sideSpan, w: 1.7, y0: fY + 0.9, h: 1.35, door: false });
              kit.win(sideSpan, fY + 0.9, el.d / 2, 1.7, 1.35, true);
            }
          }
          // Dinding depan (+z), belakang (-z), kiri (-x), kanan (+x)
          kit.wallX(wallMat, -el.w / 2, el.w / 2, fY, fY + h, el.d / 2, wt, frontOpenings, true);
          kit.door(doorX, fY, el.d / 2, doorW, doorH, true, el.openDoor !== false);
          kit.wallX(wallMat, -el.w / 2, el.w / 2, fY, fY + h, -el.d / 2, wt, [], true);
          kit.wallZ(wallMat, -el.d / 2, el.d / 2, fY, fY + h, -el.w / 2, wt, [], true);
          kit.wallZ(wallMat, -el.d / 2, el.d / 2, fY, fY + h, el.w / 2, wt, [], true);

          // Atap & Lisplang
          if (el.roofStyle === 'gable') {
            kit.gable(wallMat, roofMat, 0, 0, el.w, el.d, fY + h, 1.4, 0.35, true);
          } else {
            kit.box(roofMat, 0, fY + h, 0, el.w + 0.5, 0.28, el.d + 0.5);
            kit.box('trim', 0, fY + h + 0.28, el.d / 2 + 0.16, el.w + 0.6, 0.42, 0.22);
          }

          if (el.sign) {
            kit.sign(el.sign, 0, fY + h - 0.55, el.d / 2 + wt / 2, Math.min(el.w * 0.72, 6.2), 0.78, el.signStyle ?? 'gold');
          }
        });
        break;
      }

      case 'hill': {
        kit.setFrame(el.x, el.z, (el.yaw ?? 0) * rad);
        kit.hill(0, 0, el.rx, el.rz, el.h, el.phase ?? 1.2);
        break;
      }

      case 'boulder': {
        t.addDome(el.x, el.z, el.rx, el.rz, el.h, 0, el.phase ?? 0.7, 0.38, 'boulder');
        if (kit.visual) {
          kit.setFrame(el.x, el.z, 0);
          kit.rock('rock', 0, el.h * 0.45, 0, el.rx * 0.92, el.h * 0.85, el.rz * 0.92, el.phase ?? 0.7);
        }
        break;
      }

      case 'prop': {
        const yaw = (el.yaw ?? 0) * rad;
        const y0 = el.y0 ?? t.heightAt(el.x, el.z, 0);
        kit.setFrame(el.x, el.z, yaw);
        switch (el.prop) {
          case 'lamp':
            lamp(kit, 0, 0, y0);
            break;
          case 'barrel':
            barrel(kit, 0, y0, 0);
            break;
          case 'crate':
            crate(kit, 0, y0, 0, el.size ?? 0.75);
            break;
          case 'bench':
            kit.setFrame(el.x, el.z, yaw);
            bench(kit, 0, 0);
            break;
          case 'wagon':
            kit.setFrame(0, 0, 0);
            wagon(kit, el.x, el.z, yaw);
            break;
          case 'fence':
            kit.setFrame(0, 0, 0);
            fence(kit, el.x, el.z, el.x2 ?? el.x + 4, el.z2 ?? el.z);
            break;
          case 'tree':
            kit.setFrame(0, 0, 0);
            tree(kit, el.x, el.z, el.size ?? 1.0, false, Math.round(Math.abs(el.x * 13 + el.z * 7)));
            break;
          case 'pine':
            kit.setFrame(0, 0, 0);
            tree(kit, el.x, el.z, el.size ?? 1.05, true, Math.round(Math.abs(el.x * 17 + el.z * 11)));
            break;
          case 'hitch': {
            // tiang tambat kuda (sejajar sumbu x lokal), panjang `size` m
            const len = el.size ?? 3;
            for (const sx of [-1, 1]) kit.box('post', (sx * len) / 2, y0, 0, 0.14, 1.05, 0.14);
            kit.box('post', 0, y0 + 0.95, 0, len + 0.2, 0.1, 0.1);
            kit.obstacle('fence', 0, 0, len + 0.2, 0.18, y0, 1.05);
            break;
          }
          case 'trough':
            kit.box('deckDark', 0, y0, 0, 2.2, 0.6, 0.7);
            kit.box('glass', 0, y0 + 0.5, 0, 2.0, 0.06, 0.5);
            kit.solid(0, 0, 2.2, 0.7);
            break;
          case 'groundBench': {
            // bangku kayu di permukaan tanah/trotoar: dudukan setinggi 0.46 m, sandaran di sisi −z lokal
            kit.box('deck', 0, y0 + 0.42, 0, 1.7, 0.06, 0.44);
            kit.box('deck', 0, y0 + 0.62, -0.2, 1.7, 0.32, 0.05);
            for (const sx of [-1, 1]) {
              kit.box('deckDark', sx * 0.74, y0, 0.14, 0.07, 0.42, 0.07);
              kit.box('deckDark', sx * 0.74, y0, -0.18, 0.07, 0.84, 0.07);
            }
            if (el.solid === 'back') kit.solid(0, -0.2, 1.7, 0.08);
            else if (el.solid !== 'none') kit.solid(0, -0.08, 1.7, 0.28);
            break;
          }
          case 'seatCrate': {
            // peti duduk: visual saja + inti padat kecil di belakang (aktor bisa duduk di bibir depannya)
            const sz = el.size ?? 0.5;
            kit.box('deck', 0, y0, 0, sz, sz, sz);
            kit.boxC('deckDark', 0, y0 + sz / 2, sz / 2 + 0.005, sz * 1.3, 0.07, 0.02, 0, 0, Math.PI / 4, 0);
            kit.solid(0, -sz * 0.3, sz, sz * 0.35);
            break;
          }
          case 'sack':
            kit.box('cloth', 0, y0, 0, 0.5, 0.42 * (el.size ?? 1), 0.35);
            kit.solid(0, 0, 0.5, 0.35);
            break;
        }
        break;
      }
    }
  }
}

function makeEnvGradient(): THREE.DataTexture {
  const data = new Uint8Array([168, 174, 186, 255, 228, 232, 240, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function makeSurfaceTexture(base: string, specks: string[], seed: number, gridLines = false) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  const rnd = mulberry32(seed);
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = specks[Math.floor(rnd() * specks.length)];
    g.globalAlpha = 0.22 + rnd() * 0.35;
    const s = 1 + rnd() * 3;
    g.fillRect(rnd() * 256, rnd() * 256, s, s);
  }
  g.globalAlpha = 1;
  if (gridLines) {
    g.strokeStyle = 'rgba(255,255,255,0.06)';
    g.lineWidth = 2;
    for (let k = 0; k <= 4; k++) {
      const p = (k * 256) / 4;
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, 256);
      g.moveTo(0, p);
      g.lineTo(256, p);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

type Layer = { setTheme: (theme: SceneTheme) => void; ready: Promise<void>; dispose: () => void };

/** Gambar `elements` ke dalam `group` milik sebuah dunia (dunia kosong maupun di atas dunia dasar). */
export function addElements(group: THREE.Group, elements: MapElement[], walkables: THREE.Object3D[]): Layer {
  const gradMap = makeEnvGradient();
  const roads = elements.filter((el) => el.kind === 'road');
  if (roads.length) {
    const roadTex = makeSurfaceTexture('#232730', ['#1d2028', '#2c313c'], 77);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.92,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    roads.forEach((el, idx) => {
      const [x0, z0, x1, z1] = el.rect;
      const w = Math.abs(x1 - x0), d = Math.abs(z1 - z0);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roadMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set((x0 + x1) / 2, 0.01 + (idx % 8) * 0.002, (z0 + z1) / 2);
      m.receiveShadow = true;
      group.add(m);
      walkables.push(m);
      // Marka garis tengah putus-putus untuk jalan lebar
      if (w > 18 && d >= 6) {
        const dash = new THREE.PlaneGeometry(2.2, 0.16), dashMat = new THREE.MeshBasicMaterial({ color: 0xeab308 });
        for (let x = Math.min(x0, x1) + 2; x < Math.max(x0, x1) - 2; x += 4.6) {
          const dm = new THREE.Mesh(dash, dashMat);
          dm.rotation.x = -Math.PI / 2;
          dm.position.set(x, 0.018, (z0 + z1) / 2);
          group.add(dm);
        }
      }
    });
  }

  const mats = {} as Record<MatKey, THREE.MeshToonMaterial>;
  for (const k of Object.keys(PALETTE) as MatKey[]) mats[k] = new THREE.MeshToonMaterial({ name: k, color: PALETTE[k], gradientMap: gradMap });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x0e1016 });
  const kit = new Kit(new Terrain(), true);
  applyDeclarativeElements(kit, elements);
  const notClickable: MatKey[] = ['leaf', 'leafPine', 'trunk', 'mountain', 'mountainFar'];
  for (const { key, mesh } of kit.finish(group, mats, edgeMat)) if (!notClickable.includes(key)) walkables.push(mesh);

  const placed = elements.filter((el) => el.kind === 'asset');
  const models = [
    ...elements.filter((el) => el.kind === 'glb'),
    ...placed.flatMap((el): GlbElement[] => {
      const { glb }: AssetEntry = ASSETS[el.asset];
      return glb ? [{ ...el, kind: 'glb', url: glb.url, scale: glb.scale * (el.scale ?? 1) }] : [];
    }),
  ].map((el) => loadGlb(group, el, walkables));
  for (const el of placed) {
    const { build }: AssetEntry = ASSETS[el.asset];
    if (!build) continue;
    const o = build();
    o.position.set(el.x, el.y0 ?? 0, el.z);
    o.rotation.y = (el.yaw ?? 0) * rad;
    o.scale.multiplyScalar(el.scale ?? 1);
    group.add(o);
    walkables.push(o);
  }
  return {
    ready: Promise.all(models.map((m) => m.ready)).then(() => undefined),
    setTheme(theme) {
      mats.glass.emissive.setHex(theme === 'dark' ? 0xffbe6b : 0x000000);
      mats.glass.emissiveIntensity = theme === 'dark' ? 0.9 : 0;
      edgeMat.color.setHex(theme === 'dark' ? 0x090b10 : 0x101218);
    },
    dispose() {
      models.forEach((m) => m.dispose());
      gradMap.dispose();
    },
  };
}

/** Dunia `empty`: tanah datar + lampu. Isinya seluruhnya dari `elements`. */
export function createEmptyWorld(scene: THREE.Scene, spec: RigmoMapSpec): World {
  const group = new THREE.Group();
  scene.add(group);
  const walkables: THREE.Object3D[] = [];

  const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.0);
  hemi.position.set(0, 26, 0);
  const sun = new THREE.DirectionalLight(0xffffff, 2.0);
  sun.position.set(16, 28, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 95 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  const rim = new THREE.DirectionalLight(0xe2e8f0, 0.35);
  rim.position.set(-16, 14, -14);
  scene.add(hemi, sun, sun.target, rim);

  const style = spec.groundStyle ?? 'asphalt';
  const groundTex =
    style === 'grass'
      ? makeSurfaceTexture('#8d9965', ['#7b8755', '#a1ad76', '#6f7a4c'], 41)
      : style === 'grid'
        ? makeSurfaceTexture('#252a36', ['#1f2430', '#2c3240'], 52, true)
        : makeSurfaceTexture('#323741', ['#2b303a', '#3b414d', '#252932'], 63, true);
  groundTex.repeat.set(60, 60);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  walkables.push(ground);

  const targetMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.24, 36),
    new THREE.MeshBasicMaterial({ color: 0xff5500, side: THREE.DoubleSide, depthWrite: false })
  );
  targetMarker.rotation.x = -Math.PI / 2;
  targetMarker.visible = false;
  group.add(targetMarker);

  const setTheme = (scn: THREE.Scene, renderer: THREE.WebGLRenderer, theme: SceneTheme) => {
    const dark = theme === 'dark', bg = dark ? 0x131824 : 0xd2e0ec;
    renderer.setClearColor(bg);
    scn.fog = dark ? new THREE.Fog(bg, 48, 210) : new THREE.Fog(bg, 65, 260);
    hemi.color.setHex(dark ? 0x8ea4cc : 0xf8f5ec);
    hemi.groundColor.setHex(dark ? 0x232733 : 0x575d68);
    hemi.intensity = dark ? 0.72 : 1.15;
    sun.color.setHex(dark ? 0xc7d6ff : 0xfff4de);
    sun.intensity = dark ? 1.25 : 2.15;
    rim.intensity = dark ? 0.32 : 0.38;
  };

  const dispose = (scn: THREE.Scene) => {
    scn.remove(group, hemi, sun, sun.target, rim);
    const seen = new Set<THREE.Material>();
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const mat of [m.material ?? []].flat()) seen.add(mat);
    });
    for (const m of seen) {
      (m as THREE.MeshStandardMaterial).map?.dispose();
      m.dispose();
    }
  };
  return { group, walkables, hemi, sun, rim, targetMarker, setTheme, dispose };
}
