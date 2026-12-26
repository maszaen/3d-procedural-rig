/**
 * Satu benda digambar banyak kali: botol di rak, lilin, anak panah. Tiap bahannya jadi satu InstancedMesh, jadi seratus botol
 * seberat satu. Tiap salinannya boleh bergerak sendiri lewat `place`.
 *
 *   const rak = swarm(medicineBottle({ detail: 12 }), letak);          // letak: Matrix4 tiap salinan
 *   rak.place(7, matriksBaru); rak.done();                             // setelah menggeser beberapa
 */
import * as T from 'three';

const NONE = new T.Matrix4().makeScale(0, 0, 0);

export function swarm(proto: T.Object3D, places: readonly T.Matrix4[]) {
  const group = new T.Group(), parts: Array<{ mesh: T.InstancedMesh; own: T.Matrix4 }> = [], m = new T.Matrix4();
  proto.updateMatrixWorld(true);
  proto.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const mesh = new T.InstancedMesh(o.geometry, o.material, places.length);
    mesh.castShadow = o.castShadow; mesh.receiveShadow = o.receiveShadow; mesh.renderOrder = o.renderOrder; mesh.name = o.name;
    // Batas gambarnya dihitung sekali dari letak awal, jadi salinan yang bergerak bisa hilang di tepi layar.
    mesh.frustumCulled = false;
    parts.push({ mesh, own: o.matrixWorld.clone() });
    group.add(mesh);
  });
  const place = (i: number, at: T.Matrix4 | null) => { for (const { mesh, own } of parts) mesh.setMatrixAt(i, at ? m.multiplyMatrices(at, own) : NONE); };
  const done = () => { for (const { mesh } of parts) mesh.instanceMatrix.needsUpdate = true; };
  places.forEach((at, i) => place(i, at));
  done();
  return { group, place, done, count: places.length };
}
/** Letak salinan: titik, putaran (radian), dan ukuran. */
export const spotAt = (x: number, y: number, z: number, turn = 0, s = 1, tiltX = 0, tiltZ = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(tiltX, turn, tiltZ, 'YXZ')), new T.Vector3(s, s, s));
