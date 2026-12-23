import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { POST } from './watchPost';
import { box, flat, grain, group, mat, oval, ring, rod } from './woodwork';

// Batch within the same rigid object only. Hinges, grip points and lights
// remain independent and no geometry is merged across map sectors.
function batchParts(parent: T.Group) {
  const batches = new Map<T.Material, T.Mesh[]>();
  for (const mesh of parent.children) {
    if (!(mesh instanceof T.Mesh) || Array.isArray(mesh.material)) continue;
    const batch = batches.get(mesh.material) ?? [];
    batch.push(mesh);
    batches.set(mesh.material, batch);
  }
  for (const [material, parts] of batches) {
    if (parts.length < 2) continue;
    const pieces = parts.map((part) => {
      part.updateMatrix();
      const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      return g.applyMatrix4(part.matrix);
    });
    const geometry = mergeGeometries(pieces);
    for (const g of pieces) g.dispose();
    if (!geometry) continue;
    for (const part of parts) {
      parent.remove(part);
      part.geometry.dispose();
    }
    parent.add(new T.Mesh(geometry, material));
  }
}

function lockInsert(p: T.Group) {
  const iron = grain(0x514942),
    brass = mat(0xc89046, 46, 0xc5ad81),
    wood = grain(0x75422a, true);
  const gate = group(p, -0.92, 0, 0);
  for (let j = 0; j < 5; j++) box(gate, wood, [0.1 + j * 0.2, 1, 0], [0.194, 2.3, 0.083], 0.007);
  for (const y of [0.839, 1.161]) {
    box(gate, iron, [0.485, y, 0.054], [1.01, 0.064, 0.025], 0.008);
    for (let j = 0; j < 6; j++) oval(gate, iron, [0.077 + j * 0.167, y, 0.07], [0.013, 0.012, 0.008]);
  }
  box(gate, iron, [0.89, 1, 0.066], [0.182, 0.213, 0.044], 0.012);
  for (const x of [0.82, 0.96]) for (const y of [0.916, 1.084]) oval(gate, brass, [x, y, 0.09], [0.009, 0.009, 0.009]);
  ring(gate, brass, [0.92, 1, 0.093], 0.037, 0.004);
  oval(gate, flat(0x0c090a), [0.92, 1, 0.09], [0.015, 0.014, 0.005]);
  box(gate, flat(0x0c090a), [0.92, 0.98, 0.09], [0.014, 0.035, 0.006]);
  box(p, wood, [0.161, 1, 0], [0.149, 2.4, 0.155]);
  batchParts(gate);
}

function cell(p: T.Group) {
  const wood = grain(0x98694b, true),
    beam = grain(0x54382b, true),
    iron = mat(0x463f39, 36);
  for (const x of [-1.58, -1.048, 1.58]) {
    box(p, beam, [x, 1.31, 0], [0.143, 2.69, 0.165], 0.011);
    for (const y of [0.13, 2.42]) box(p, iron, [x, y, 0], [0.161, 0.12, 0.177]);
  }
  for (let i = 0; i < 12; i++) {
    const x = -1.43 + i * 0.255;
    box(p, wood, [x, 1.21, -2.56], [0.244, 2.54, 0.095]);
    for (const side of [-1, 1]) box(p, wood, [side * 1.56, 1.21, (i + 0.5) * -0.214], [0.086, 2.5, 0.249]);
  }
  box(p, beam, [0, 2.438, 0], [3.45, 0.184, 0.192], 0.01);
  box(p, wood, [0, 2.536, -1.28], [3.22, 0.057, 2.64]);
  for (const x of [-1.36, -1.22, 0.357, 0.54, 0.73, 0.92, 1.11, 1.3, 1.45])
    rod(p, iron, [x, 0.01, 0], [x, 2.4, 0], 0.026);
  for (const y of [0.12, 0.77, 1.84, 2.26]) box(p, beam, [0.894, y, 0], [1.34, 0.11, 0.093], 0.007);
  rod(p, iron, [-1.27, 1.918, 0], [-1.27, 1.918, 0.264], 0.018);
  rod(p, iron, [-1.27, 1.917, 0.26], [-1.27, 1.96, 0.26], 0.015);
  lockInsert(group(p, 0, 0.17, 0));
}


/** Sel kayu di samping kandang besi pos jaga karst timur. */
export function timberCell(root: T.Group) {
  const room = group(root, POST.x + 5.8, POST.y, POST.z + 9.55);
  room.name = 'Karst Timur · sel kayu';
  room.rotation.y = Math.PI;
  cell(room);
  batchParts(room);
}
