/**
 * Garis tinta orang yang berbaju: satu garis tipis yang menyambung dari topi, badan, lengan, sampai sepatu, setipis garis tangannya
 * di pergelangan dan sedikit lebih tebal di bahu. Seluruh garis satu orang digambar sekali jalan: tiap ruas ikut mesh badannya
 * sendiri, jadi menekuk, meregang, dan mengecil bersamanya.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DIM } from '../sim/dims';
import type { StickmanView } from '../sim/view';

/** Tebal garis, meter. */
const WRIST = 0.0015, ELBOW = 0.0022, BODY = 0.0027;

/** Pasang setelah semua potongan bajunya jadi dan sebelum digabung. `made` = mesh bajunya, `jacket` = induk potongan di badan. */
export function bodyInk(view: StickmanView, made: THREE.Mesh[], jacket: THREE.Object3D, shoes: THREE.Object3D[]) {
  const bones: THREE.Object3D[] = [], parts: THREE.BufferGeometry[] = [], n = new THREE.Vector3(), size = new THREE.Vector3();
  /** Pembawa garisnya: batang (skalanya tebal, panjang, tebal) atau bukan, dan tebal garis di pangkal dan ujungnya. */
  const carry = new Map<THREE.Object3D, { rod: boolean; from: number; to: number }>();
  const add = (list: THREE.Object3D[], rod: boolean, from = BODY, to = from) => { for (const o of list) carry.set(o, { rod, from, to }); };
  add(view.upper, true, BODY, ELBOW); add(view.fore, true, ELBOW, WRIST); add(view.elbows, false, ELBOW);
  add([...view.yokeRods.flat(), ...view.thigh, ...view.shin], true);
  add([...view.yokeBalls.flat(), ...view.shoulders, ...view.ankles, ...shoes, jacket, view.pelvisCap, view.chestCap], false);
  view.headGroup.traverse((o) => { if (o.name === 'Hat') add([o], false); });
  const line = (o: THREE.Object3D, mesh: THREE.Mesh) => {
    const { rod, from, to } = carry.get(o)!, g = mesh.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (mesh !== o) { mesh.updateMatrix(); g.applyMatrix4(mesh.matrix); }
    // Di badan hanya kain yang melingkar: kancing, tali, dan lencana tidak bergaris sendiri-sendiri.
    if (o === jacket) { g.computeBoundingBox(); g.boundingBox!.getSize(size); if (size.x < 0.2 || size.z < 0.16) return; }
    if (!bones.includes(o)) bones.push(o);
    const p = g.attributes.position, m = g.attributes.normal, c = p.count, bone = bones.indexOf(o), index = new Uint16Array(c * 4), weight = new Float32Array(c * 4), wide = new Float32Array(c);
    for (let i = 0; i < c; i++) {
      // Batangnya diskala sangat memanjang: arah garisnya ditulis supaya tetap tegak lurus sesudah diskala.
      if (rod) { n.fromBufferAttribute(m, i); m.setXYZ(i, n.x, n.y * (DIM.limbR / DIM.foreArm) ** 2, n.z); }
      index[i * 4] = bone; weight[i * 4] = 1;
      wide[i] = THREE.MathUtils.lerp(from, to, THREE.MathUtils.clamp(p.getY(i) + 0.5, 0, 1));
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4)); g.setAttribute('inkWide', new THREE.BufferAttribute(wide, 1));
    parts.push(g.index ? g : g.setIndex([...Array(c).keys()]));
  };
  for (const o of carry.keys()) if (o instanceof THREE.Mesh && o.visible && o.material !== view.ink) line(o, o);
  for (const m of made) if (m.parent && carry.has(m.parent)) line(m.parent, m);
  const geometry = mergeGeometries(parts, false)!, material = new THREE.MeshBasicMaterial({ color: view.ink.color, side: THREE.BackSide });
  for (const g of parts) g.dispose();
  material.customProgramCacheKey = () => 'body-ink';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', 'attribute float inkWide;\n#include <common>').replace('#include <project_vertex>', 'transformed += normalize( objectNormal ) * inkWide;\n#include <project_vertex>');
  };
  const ink = new THREE.SkinnedMesh(geometry, material);
  ink.name = 'BodyInk';
  ink.frustumCulled = false;
  ink.boundingSphere = new THREE.Sphere();
  // Tulangnya = mesh badan itu sendiri.
  ink.bind(new THREE.Skeleton(bones as THREE.Bone[], bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  view.group.add(ink);
  // Garis tebal boneka polosnya tidak dipakai lagi.
  for (const o of [view.torsoOutCyl, view.pelvisOutCap, view.chestOutCap]) o.visible = false;
}
