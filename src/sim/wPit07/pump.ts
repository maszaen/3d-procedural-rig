import * as T from 'three';
import { Kit, ink, ochre, iron, blue, brass, wrap, V } from './kit';
import { at, inlet, pump, pipeline, local, pacYaw, sumpLevel } from './plan';
import { ground, groundUV } from './ground';
import { buildHaulTruck, buildExcavator } from '../vehicles/vehicleModels';
import { hazardStripe } from '../vehicles/textures';

function pontoon(k: Kit) {
  const safety = new T.MeshStandardMaterial({ map: wrap(hazardStripe(), 7, 1) });
  const yellow = k.paint(0xf8ad16),
    enamel = k.paint(0x234e72);
  for (const z of [-1.2, 1.2]) {
    k.rod([-2.63, -0.46, z], [2.63, -0.46, z], 0.41, k.dark, 36);
    for (let j = -2; j <= 2; j++) k.rod([j * 1.26 - 0.04, -0.46, z], [j * 1.26 + 0.04, -0.46, z], 0.43, ink);
    k.box(0, -0.13, z * 1.32, 5.28, 0.135, 0.05, safety);
  }
  k.box(0, -0.081, 0, 5.28, 0.162, 3.12, k.grate, 0.035);
  for (let x of [-2.3, -1.17, 0, 1.17, 2.3]) k.box(x, -0.224, 0, 0.16, 0.18, 2.31, iron);
  for (const [x0, x1, z] of [
    [-2.54, 1.76, 1.52],
    [-2.54, 0.45, -1.52],
    [1.54, 2.54, -1.52],
  ]) {
    for (let j = 0; j <= Math.ceil((x1 - x0) / 1.3); j++) {
      const x = x0 + ((x1 - x0) * j) / Math.ceil((x1 - x0) / 1.3);
      k.cyl(x, 0.53, z, 0.034, 1.06, ochre);
      k.cyl(x, 0.084, z, 0.074, 0.168, k.dark);
    }
    for (let h of [0.55, 1.05]) k.rod([x0, h, z], [x1, h, z], 0.034, ochre);
  }
  for (let h of [0.55, 1.05]) k.rod([-2.54, h, -1.52], [-2.54, h, 1.52], 0.034, ochre);
  k.box(-0.25, 0.137, 0, 3.8, 0.27, 1.69, k.dark, 0.04);
  k.box(-0.79, 1.005, 0, 2.4, 1.32, 1.32, yellow, 0.061);
  for (let z of [-0.687, 0.687]) {
    for (let j = 0; j < 11; j++) k.box(-1.78 + 0.087 * j, 1.02, z, 0.051, 0.77, 0.044, k.dark, 0.009);
    for (let x of [-1.96, -0.73, 0.39]) {
      k.box(x, 1, z, 0.024, 1.24, 0.023, iron);
      for (let h of [0.48, 1.54]) k.rod([x, h, z], [x, h, z * 1.05], 0.026, k.zinc, 6);
    }
    k.box(-0.75, 0.348, z, 2.31, 0.088, 0.025, safety);
    k.box(-0.12, 1.05, z, 0.61, 0.67, 0.084, ink, 0.035);
    k.box(-0.12, 1.14, z * 1.07, 0.49, 0.23, 0.032, 0x8faaa0);
    for (let j = 0; j < 3; j++)
      k.rod(
        [-0.29 + 0.167 * j, 0.892, z * 1.06],
        [-0.29 + 0.167 * j, 0.892, z * 1.13],
        0.056,
        [0x349252, 0xe5d8ad, 0xb44024][j],
      );
  }
  for (let x of [-2.04, 0.49])
    for (let z of [-0.73, 0.73]) {
      k.box(x, 0.991, z, 0.076, 1.59, 0.076, k.dark, 0.008);
      k.box(x, 0.33, z, 0.14, 0.12, 0.14, k.zinc);
    }
  for (let z of [-0.73, 0.73]) k.box(-0.776, 1.787, z, 2.62, 0.082, 0.076, k.dark);
  for (let x of [-2.04, 0.49]) k.box(x, 1.787, 0, 0.086, 0.082, 1.52, k.dark);
  k.cyl(-1.51, 1.92, -0.22, 0.091, 0.58, ink);
  k.cyl(-1.51, 2.22, -0.22, 0.156, 0.068, k.dark);
  k.cyl(-0.46, 1.783, 0.25, 0.079, 0.249, 0xeb680b);
  k.rod([0.4, 0.86, 0], [1.62, 0.86, 0], 0.47, enamel, 42);
  for (let x of [0.62, 1.41]) {
    k.rod([x, 0.86, 0], [x + 0.093, 0.86, 0], 0.548, k.dark, 42);
    for (let j = 0; j < 12; j++) {
      let a = (j * Math.PI) / 6,
        y = 0.86 + 0.5 * Math.sin(a),
        z = 0.5 * Math.cos(a);
      k.rod([x + 0.09, y, z], [x + 0.147, y, z], 0.038, k.zinc, 6);
    }
  }
  k.box(1, 0.4, 0, 0.96, 0.14, 0.85, iron);
  k.pipe(
    [
      [1.62, 0.86, 0],
      [2.03, 0.86, 0],
      [2.55, 0.77, 0.63],
      [2.72, 0.43, 1.48],
      [2.97, -1.16, 2.85],
    ],
    0.184,
    ink,
    true,
    28,
  );
  for (let x of [1.65, 1.77, 1.89]) k.rod([x, 0.86, 0], [x + 0.045, 0.86, 0], 0.212, k.zinc);
  k.pipe(
    [
      [1, 0.99, 0],
      [1, 1.73, 0],
      [1, 1.93, -0.55],
      [1, 1.26, -1.75],
      [1, 0.08, -2.4],
      [1, -0.18, -3.1],
    ],
    0.172,
    k.dark,
    true,
  );
  for (let h of [1.37, 1.5]) k.cyl(1, h, 0, 0.25, 0.083, k.zinc);
  const o = k.ring(-1.87, 0.68, 1.572, 0.257, 0.068, 0xeb4a17);
  o.rotation.x = 0;
  for (let j = 0; j < 4; j++)
    k.mesh(new T.TorusGeometry(0.257, 0.072, 9, 10, 0.38), 0xf5ebc5, -1.87, 0.68, 1.572).rotation.z =
      0.61 + (j * Math.PI) / 2;
}
export function dewatering(k: Kit) {
  const h = sumpLevel + 0.36,
    angle = -Math.PI / 2 - 0.5;
  k.group('Pompa tambang • ponton', at(pump[0], h, pump[1]), angle, () => pontoon(k));
  for (let d of [-1, 1]) {
    const x = 74,
      v = 675 + d * 17,
      y = groundUV(x, v);
    k.cyl(...at(x, y + 0.35, v), 0.087, 0.7, iron);
    k.cyl(...at(x, y + 0.67, v), 0.094, 0.13, ochre);
    const a = local(pump, angle, d * 2.39, h + 0.1, -1.35),
      b = at(x, y + 0.5, v);
    k.rod(a, b, 0.022, brass);
  }
  const start = local(pump, angle, 1, h - 0.18, -3.1);
  const bend = local(inlet, pacYaw, -4, 0.31, -2.95);
  const control = [start, ...pipeline.slice(1, -1).map(([u, v]) => at(u, 0, v)), bend];
  const curve = new T.CatmullRomCurve3(control.map(V));
  const points = curve.getSpacedPoints(Math.ceil(curve.getLength() / 0.28));
  points.forEach((p, i) => {
    p.y = Math.max(sumpLevel + 0.172, ground(p.x, p.z) + 0.312);
    if (i === 0) p.copy(V(start));
    if (i === points.length - 1) p.copy(V(bend));
  });
  for (let k = 0; k < 4; k++)
    for (let i = 1; i < points.length - 1; i++) {
      const m = (points[i - 1].y + points[i + 1].y) * 0.5;
      points[i].y = Math.max(points[i].y, m);
    }
  const path = new T.CatmullRomCurve3(points);
  k.root.userData.wpFlowPath = path;
  k.mesh(new T.TubeGeometry(path, points.length, 0.193, 18), 0x113045, 0, 0, 0).name = 'Pipa HDPE dari sump';
  const stripe = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(p.x, p.y + 0.188, p.z)));
  k.mesh(new T.TubeGeometry(stripe, points.length, 0.043, 8), 0x219ad7, 0, 0, 0);
  for (let i = 0; i < points.length - 4; i += i < 18 ? 5 : 24) {
    const a = points[i],
      b = points[i + 1],
      floating = a.y < sumpLevel + 0.3;
    k.rod(a.toArray(), b.toArray(), floating ? 0.36 : 0.227, floating ? 0xea791b : blue);
    if (!floating && Math.abs(b.y - a.y) < 0.09) {
      const depth = Math.max(0.25, a.y - ground(a.x, a.z) + 0.075);
      const o = k.box(a.x, a.y - (depth + 0.189) * 0.5, a.z, 0.82, depth - 0.189, 0.31, k.cement, 0.012);
      o.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    }
  }
  const truck = buildHaulTruck('HT 07'),
    exc = buildExcavator('EX 03');
  truck.root.position.set(...at(88, groundUV(88, 785), 785));
  truck.root.rotation.y = 1.4;
  exc.root.position.set(...at(85, groundUV(85, 584), 584));
  exc.root.rotation.y = 1.2;
  exc.boom.rotation.x = -0.62;
  exc.stick.rotation.x = 2.49;
  exc.bucket.rotation.x = -1.47;
  exc.updateCylinders();
  truck.load.visible = exc.bucketLoad.visible = false;
  // Keep vehicle hierarchies intact, outside the static plant batch.
  k.root.parent!.add(truck.root, exc.root);
}
