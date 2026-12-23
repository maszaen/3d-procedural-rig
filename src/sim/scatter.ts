/**
 * Benda yang diulang ribuan kali (pohon, semak, batu). Dipecah per petak supaya yang di luar layar tidak digambar, dan
 * petak yang isinya tampak kecil memakai bentuk ringkas atau tidak digambar sama sekali.
 */
import * as THREE from 'three';

/** Letak x y z, ukuran x y z, putaran (radian), warna. */
export type Placed = [x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, color: number];
/** Bentuk yang dipakai selama benda di petak itu tampak berjari-jari paling sedikit `px` piksel (layar 1080p). */
export interface Level {
  px: number;
  geo: THREE.BufferGeometry;
  /** Bentuk ringkas khusus untuk bayangannya. */
  shade?: THREE.BufferGeometry;
}
/** Tidak tampak, hanya menjatuhkan bayangan. */
const shadeOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

const eye = new THREE.Vector3();

/** Satu petak. three.js memanggil `update` tiap kali sebuah kamera akan menggambarnya, sama seperti THREE.LOD. */
class Clump extends THREE.Object3D {
  readonly isLOD = true;
  autoUpdate = true;
  constructor(private middle: THREE.Vector3, private reach: number, private size: number, private levels: Array<{ px: number; meshes: THREE.InstancedMesh[] }>) {
    super();
    for (const l of levels) this.add(...l.meshes);
  }
  update(camera: THREE.Camera) {
    const near = Math.max(1, eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(this.middle) - this.reach);
    const flat = (camera as THREE.OrthographicCamera).isOrthographicCamera;
    const px = this.size * camera.projectionMatrix.elements[5] * 540 / (flat ? 1 : near);
    const use = this.levels.find((l) => px >= l.px);
    for (const l of this.levels) for (const m of l.meshes) m.visible = l === use;
  }
}

export function scatter(root: THREE.Object3D, name: string, levels: Level[], mat: THREE.Material, items: Placed[], { cell = 74, shadow = true } = {}) {
  const tiles = new Map<string, Placed[]>(), o = new THREE.Object3D(), tint = new THREE.Color();
  for (const p of items) {
    const key = `${Math.floor(p[0] / cell)}_${Math.floor(p[2] / cell)}`;
    (tiles.get(key) ?? tiles.set(key, []).get(key)!).push(p);
  }
  // Dari yang paling rinci. Yang lebih kecil dari batas terakhir tidak digambar.
  const order = [...levels].sort((a, b) => b.px - a.px);
  for (const list of tiles.values()) {
    const first = new THREE.InstancedMesh(order[0].geo, mat, list.length);
    let size = 0;
    list.forEach(([x, y, z, w, h, d, yaw, color], i) => {
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      o.rotation.y = yaw;
      o.updateMatrix();
      first.setMatrixAt(i, o.matrix);
      first.setColorAt(i, tint.set(color));
      size = Math.max(size, w, h, d);
    });
    first.computeBoundingSphere();
    const { center, radius } = first.boundingSphere!;
    const make = (geo: THREE.BufferGeometry, material: THREE.Material, casts: boolean) => {
      const own = geo === order[0].geo && material === mat, mesh = own ? first : new THREE.InstancedMesh(geo, material, 0);
      if (!own) {
        mesh.count = list.length;
        mesh.instanceMatrix = first.instanceMatrix;
        mesh.instanceColor = first.instanceColor;
        mesh.boundingSphere = first.boundingSphere;
      }
      mesh.name = name;
      mesh.castShadow = casts;
      mesh.receiveShadow = material === mat;
      return mesh;
    };
    const meshes = order.map(({ px, geo, shade }) => ({ px, meshes: [make(geo, mat, shadow && !shade), ...(shadow && shade ? [make(shade, shadeOnly, true)] : [])] }));
    root.add(new Clump(center.clone(), radius, size, meshes));
  }
}
