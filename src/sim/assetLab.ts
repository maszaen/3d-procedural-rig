/**
 * assetLab.ts — Map uji aset glb (`asset_lab`): tanah rumput + langit dari peta kosong bawaan, lalu model glb
 * eksternal dimuat async (GLTFLoader), diskalakan ke meter, diletakkan di tengah dan menapak tanah.
 * Aset uji coba saja — lihat public/models/lab/LICENSE.txt (rumah: CC-BY-NC, tidak untuk konten berbayar).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createCustomSpecWorld, type RigmoMapSpec } from './customMap';
import type { Terrain } from './terrain';
import type { World } from './world';
import { LAB_FIELD, labGround, insideLabLot } from './labGround';

export const ASSET_LAB_MAP_ID = 'asset_lab';

export interface LabAsset {
  id: string;
  url: string;
  /** satuan file → meter (SketchUp/Sketchfab cm = 0.01) */
  scale: number;
  /** pusat tapak (x, z) dan tinggi dasar model (y) di dunia */
  position: [number, number, number];
  headingDeg: number;
  /** nama node yang dibuang (kamera SketchUp, dsb.) */
  dropNodes?: RegExp;
}

export const LAB_ASSETS: LabAsset[] = [
  {
    id: 'vintage_house',
    url: '/models/lab/american_vintage_house.glb',
    scale: 0.01,
    position: [0, 0, 0],
    headingDeg: 0,
    dropNodes: /skp_camera|^SketchUp$/,
  },
];

/** Info hasil muat (dibaca dari konsol / uji headless: `window.__assetLab`). */
export interface LabLoadInfo {
  id: string;
  ok: boolean;
  size?: [number, number, number];
  meshes?: number;
  error?: string;
}

export function createAssetLabWorld(scene: THREE.Scene, terrain: Terrain, spec: RigmoMapSpec): World {
  const world = createCustomSpecWorld(scene, terrain, spec);

  // Area bayangan matahari diperlebar agar menutup rumah + halaman (±45 m).
  const sc = world.sun.shadow.camera;
  sc.left = -45;
  sc.right = 45;
  sc.top = 45;
  sc.bottom = -45;
  sc.far = 140;
  world.sun.position.set(30, 52, 22);
  sc.updateProjectionMatrix();

  // Bidang rumput datar bawaan → mesh rumput yang mengikuti labGround (sedikit di bawah kavling di dalam tapak).
  const flat = world.group.children.find(
    (o) => (o as THREE.Mesh).isMesh && ((o as THREE.Mesh).geometry as THREE.PlaneGeometry).parameters?.width === 360
  ) as THREE.Mesh | undefined;
  if (flat) {
    const geo = new THREE.PlaneGeometry(360, 360, 240, 240);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      // plane diputar −90° di X: lokal (x, y) → dunia (x, −y); lokal z → dunia y
      const wx = pos.getX(i);
      const wz = -pos.getY(i);
      pos.setZ(i, labGround(wx, wz) - (insideLabLot(wx, wz) ? 0.12 : 0.02));
    }
    geo.computeVertexNormals();
    flat.geometry.dispose();
    flat.geometry = geo;
  }

  const info: LabLoadInfo[] = [];
  (window as unknown as { __assetLab?: LabLoadInfo[] }).__assetLab = info;

  let disposed = false;
  const loaded: THREE.Object3D[] = [];
  const loader = new GLTFLoader();

  for (const a of LAB_ASSETS) {
    loader.load(
      a.url,
      (gltf) => {
        if (disposed) return;
        const model = gltf.scene;
        if (a.dropNodes) {
          const drop: THREE.Object3D[] = [];
          model.traverse((o) => {
            if (a.dropNodes!.test(o.name) && !o.children.some((c) => (c as THREE.Mesh).isMesh)) drop.push(o);
          });
          for (const o of drop) o.removeFromParent();
        }
        model.scale.setScalar(a.scale);
        // Offset sama persis dengan precompute peta tinggi (labGround) → visual & pijakan karakter sejajar.
        model.position.set(LAB_FIELD.offset[0], LAB_FIELD.offset[1], LAB_FIELD.offset[2]);
        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);

        let meshes = 0;
        model.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          meshes++;
          m.castShadow = true;
          m.receiveShadow = true;
          world.walkables.push(m);
        });

        const holder = new THREE.Group();
        holder.name = `lab_${a.id}`;
        holder.add(model);
        holder.position.set(a.position[0], a.position[1], a.position[2]);
        holder.rotation.y = (a.headingDeg * Math.PI) / 180;
        world.group.add(holder);
        loaded.push(holder);

        const s = box.getSize(new THREE.Vector3());
        info.push({ id: a.id, ok: true, size: [+s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2)], meshes });
        console.info('[asset_lab] dimuat', a.id, info[info.length - 1]);
      },
      undefined,
      (err) => {
        info.push({ id: a.id, ok: false, error: String(err) });
        console.error('[asset_lab] gagal memuat', a.id, err);
      }
    );
  }

  const baseDispose = world.dispose;
  world.dispose = (scn: THREE.Scene) => {
    disposed = true;
    for (const h of loaded) {
      h.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mt of mats) {
          for (const v of Object.values(mt)) if (v instanceof THREE.Texture) v.dispose();
          mt.dispose();
        }
      });
      h.removeFromParent();
    }
    baseDispose(scn);
  };
  return world;
}
