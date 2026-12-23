/**
 * Gabungkan mesh saudara yang diam dan bermaterial sama menjadi satu. Mobil dan gedung disusun dari ratusan potongan
 * kecil. Tanpa ini setiap potongan jadi satu perintah gambar.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const plain = new THREE.Object3D();
/** Boleh dilebur: mesh biasa tanpa nama, tanpa anak, tanpa data, dan tidak bergerak sendiri. */
function loose(o: THREE.Object3D): o is THREE.Mesh<THREE.BufferGeometry, THREE.Material> {
  const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  return (
    Object.getPrototypeOf(o) === THREE.Mesh.prototype && !o.name && !o.children.length && o.visible && !Object.keys(o.userData).length && !!m.material && !Array.isArray(m.material) &&
    // Kaca diurutkan per benda, jadi dibiarkan terpisah.
    !m.material.transparent && !m.customDepthMaterial && o.onBeforeRender === plain.onBeforeRender && o.onAfterRender === plain.onAfterRender &&
    !Object.keys(m.geometry.morphAttributes).length && m.geometry.drawRange.count === Infinity
  );
}

/** Semua Object3D yang disebut di dalam data model (roda, pintu, tuas): digerakkan sendiri, jangan dilebur. */
export function partsOf(model: unknown, out = new Set<THREE.Object3D>(), depth = 0): Set<THREE.Object3D> {
  if (!model || typeof model !== 'object' || depth > 5) return out;
  if (model instanceof THREE.Object3D) out.add(model);
  else if (!(model instanceof THREE.Material) && !(model instanceof THREE.BufferGeometry)) for (const v of Object.values(model)) partsOf(v, out, depth + 1);
  return out;
}

/** Hasil: berapa mesh yang hilang. `skip` = cabang yang tidak disentuh sama sekali. */
export function mergeSiblings(root: THREE.Object3D, keep: ReadonlySet<THREE.Object3D> = new Set(), skip: (o: THREE.Object3D) => boolean = () => false): number {
  let gone = 0;
  const visit = (parent: THREE.Object3D) => {
    if (skip(parent)) return;
    const groups = new Map<string, Array<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>>();
    for (const o of parent.children) {
      if (!loose(o) || keep.has(o)) continue;
      o.updateMatrix();
      if (o.matrix.determinant() <= 0) continue;
      const a = o.geometry.attributes;
      const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, o.layers.mask, o.frustumCulled, !!o.geometry.index, ...Object.keys(a).sort().map((n) => n + a[n].itemSize + a[n].normalized)].join('|');
      (groups.get(key) ?? groups.set(key, []).get(key)!).push(o);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const parts = list.map((m) => {
        const g = m.geometry.clone().applyMatrix4(m.matrix);
        g.clearGroups();
        return g;
      });
      const geometry = mergeGeometries(parts, false);
      if (!geometry) continue;
      const [first] = list, mesh = new THREE.Mesh(geometry, first.material);
      Object.assign(mesh, { castShadow: first.castShadow, receiveShadow: first.receiveShadow, renderOrder: first.renderOrder, frustumCulled: first.frustumCulled });
      mesh.layers.mask = first.layers.mask;
      parent.remove(...list);
      parent.add(mesh);
      gone += list.length - 1;
    }
    for (const o of [...parent.children]) if (o.children.length) visit(o);
  };
  visit(root);
  return gone;
}

/** Benda yang berubah letak atau tampil-hilang saat dunia diputar. */
export function movers(root: THREE.Object3D, play: (sec: number) => void): Set<THREE.Object3D> {
  const all: THREE.Object3D[] = [], out = new Set<THREE.Object3D>();
  root.traverse((o) => void all.push(o));
  const state = (o: THREE.Object3D) => [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray(), +o.visible].join();
  play(0);
  const at0 = all.map(state);
  for (const t of [1.3, 5.7, 13.1, 29, 47.9]) {
    play(t);
    all.forEach((o, i) => state(o) !== at0[i] && out.add(o));
  }
  play(0);
  return out;
}
