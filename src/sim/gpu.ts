/** Memori kartu grafis. */
import * as THREE from 'three';

/**
 * Lepaskan semua yang dipakai cabang ini dari kartu grafis: geometri, material, dan tekstur, termasuk yang di dalam
 * uniform. Objeknya tetap sah: tekstur yang disimpan untuk dipakai lagi akan diunggah ulang sendiri.
 */
export function freeTree(root: THREE.Object3D) {
  const materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  const take = (v: unknown) => {
    if (v instanceof THREE.Texture) textures.add(v);
    else if (Array.isArray(v)) v.forEach(take);
  };
  root.traverse((o) => {
    const m = o as THREE.Mesh & { dispose?: () => void };
    m.geometry?.dispose();
    if (o instanceof THREE.InstancedMesh || o instanceof THREE.SkinnedMesh) m.dispose?.();
    for (const x of [m.material, m.customDepthMaterial, m.customDistanceMaterial].flat()) if (x) materials.add(x);
  });
  for (const m of materials) {
    Object.values(m).forEach(take);
    Object.values((m as THREE.ShaderMaterial).uniforms ?? {}).forEach((u) => take(u?.value));
    m.dispose();
  }
  textures.forEach((t) => t.dispose());
}
