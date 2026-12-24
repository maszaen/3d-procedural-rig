/** Model glb di atas map (elemen `glb`): dimuat async, bayangan dan pijakan ikut, dilepas bersama map. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface GlbElement {
  kind: 'glb';
  /** Dari `public/`, mis. `/models/lab/american_vintage_house.glb`. Daftarnya di katalog aset. */
  url: string;
  x: number;
  z: number;
  y0?: number;
  /** Derajat. */
  yaw?: number;
  /** Satuan file ke meter. */
  scale?: number;
  /** Tapak yang tidak bisa ditembus [lebar x, dalam z, tinggi]. */
  solid?: [number, number, number];
}

const loader = new GLTFLoader();

export function loadGlb(group: THREE.Group, el: GlbElement, walkables: THREE.Object3D[]) {
  const holder = new THREE.Group();
  holder.name = `glb:${el.url}`;
  holder.position.set(el.x, el.y0 ?? 0, el.z);
  holder.rotation.y = ((el.yaw ?? 0) * Math.PI) / 180;
  group.add(holder);
  let gone = false;
  const free = (root: THREE.Object3D) => root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as THREE.Material[]) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    }
  });
  const ready = loader.loadAsync(el.url).then(({ scene: model }) => {
    if (gone) return free(model);
    // Kamera dan lampu bawaan aplikasi asal tidak dipakai.
    const drop: THREE.Object3D[] = [];
    model.traverse((o) => { if (o instanceof THREE.Camera || o instanceof THREE.Light) drop.push(o); });
    drop.forEach((o) => o.removeFromParent());
    model.scale.setScalar(el.scale ?? 1);
    // Pusat tapak di titik (x, z) dan alasnya menapak tanah.
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model), mid = box.getCenter(new THREE.Vector3());
    model.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z));
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      walkables.push(o);
    });
    holder.add(model);
  }).catch((error) => console.warn('The glb model could not be loaded', el.url, error));
  return { ready: ready as Promise<void>, dispose: () => { gone = true; free(holder); holder.removeFromParent(); } };
}
