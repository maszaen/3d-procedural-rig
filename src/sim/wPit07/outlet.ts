import { sparingStation } from './sparing';
import * as T from 'three';
import { Kit, ink, iron, ochre, blue, wood, rng, type Finish } from './kit';
import { at, gate, gateYaw, elbow, ponds } from './plan';
import { surface } from './terrain';
import { jet } from './flow';
import { wear } from './wear';
import { concreteTex } from '../vehicles/textures';

function railing(k: Kit, z: number, y: number) {
  const paint = k.paint(0xf6b919, 0.9);
  for (let x of [-1.61, 0, 1.61]) {
    k.box(x, y + 0.5, z, 0.096, 1.052, 0.096, ink, 0.005);
    k.box(x, y + 0.82, z, 0.102, 0.31, 0.102, paint);
    k.box(x, y + 0.1, z, 0.18, 0.11, 0.17, k.zinc);
  }
  for (let h of [0.48, 0.97])
    for (let j = 0; j < 14; j++)
      k.box(
        -1.625 + (3.25 * (j + 0.5)) / 14,
        y + h,
        z,
        3.25 / 14,
        0.132,
        0.081,
        j % 2 === 0 ? paint : ink,
        0.003,
      );
}
function plug(k: Kit, x: number, z: number, h: number, id: number, coat: Finish) {
  k.group('Pipa penutup ' + id, [x, 0, z], id % 2 ? 0.55 : 0.14, () => {
    const r = 0.149;
    const band = (bottom: number, top: number, arc = 2 * Math.PI) => {
      const start = arc === 2 * Math.PI ? 0 : 0.735;
      const a = k.mesh(
        new T.CylinderGeometry(r, r, top - bottom, 42, 1, true, start, arc),
        coat,
        0,
        (top + bottom) / 2,
        0,
      );
      a.material.side = T.DoubleSide;
      const inner = k.mesh(
        new T.CylinderGeometry(r - 0.009, r - 0.009, top - bottom, 42, 1, true, start, arc),
        0x928b71,
        0,
        (top + bottom) / 2,
        0,
      );
      inner.material.side = T.DoubleSide;
    };
    band(-0.46, h - 0.184);
    band(h - 0.184, h - 0.081, 2 * Math.PI - 1.47);
    band(h - 0.081, h);
    k.ring(0, h, 0, r - 0.004, 0.005, 0xf5eee2);
    k.ring(0, 0.075, 0, r + 0.001, 0.008, 0x877d66);
    k.cyl(0, 0.052, 0, r - 0.008, 0.002, 0x3a463c);
    k.decal(String(id), 0, h - 0.251, 0.152, 0.125, 0.134, '#222420', '#e7dfc6');
  });
}
function gauge(k: Kit, water: T.ShaderMaterial) {
  sparingStation(k, water);
  // Alternating graduation marks on the opposite bank. No fabricated readings.
  k.box(1.36, -0.84, -4.74, 0.225, 1.86, 0.218, 0xc5c6b6);
  for (let j = 0; j < 17; j++) {
    k.box(
      1.24,
      -1.66 + j * 0.098,
      -4.74 + (j % 2 ? 0.042 : -0.042),
      0.016,
      0.087,
      0.105,
      j % 4 < 2 ? 0xcd3824 : 0x3c815d,
    );
    for (let n = 0; n < 4; n++) k.box(1.234, -1.654 + j * 0.098 + n * 0.022, -4.74, 0.017, 0.004, 0.063, ink);
  }
}
function ferns(k: Kit) {
  let r = rng(230),
    v: number[] = [],
    c: number[] = [];
  for (let j = 0; j < 168; j++) {
    const x = (j % 2 ? -1 : 1) * (1.81 + r() * 0.57),
      z = -5.57 - r() * 6.2,
      y = -0.52 + r() * 0.49;
    if ((x > 0 && z > -8.6) || (x < 0 && z > -6.45)) continue;
    for (let t = 0; t < 7; t++) {
      const a = r() * Math.PI * 2,
        d = 0.47 + r() * 0.94,
        u = Math.cos(a) * d,
        w = Math.sin(a) * d;
      const point = (s: number, side: number) => [
        x + s * u - side * w,
        y + d * (1.63 * s - 1.34 * s * s) - Math.abs(side) * 0.28,
        z + s * w + side * u,
      ];
      let color = new T.Color([0x65893a, 0x4e7835, 0x769539, 0x3f7337, 0x598f3e][t % 5]).multiplyScalar(
        0.63 + r() * 0.54,
      );
      for (let l = 0; l < 14; l++) {
        let s = l / 14,
          sw = Math.sin(s * Math.PI) * 0.116;
        for (let k of [-1, 1]) {
          v.push(...point(s, 0), ...point(s + 0.076, 0), ...point(s + 0.088, k * sw));
          for (let scale of [0.71, 1.07, 1.2]) c.push(color.r * scale, color.g * scale, color.b * scale);
        }
      }
    }
  }
  let b = new T.BufferGeometry();
  b.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  b.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  b.computeVertexNormals();
  k.mesh(b, new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true }), 0, 0, 0).name =
    'Pakis saluran';
}
export function outlet(k: Kit) {
  k.group('Titik penaatan • outlet', at(gate[0], ponds[7].level, gate[1]), gateYaw, () => {
    const damp = wear(new T.MeshStandardMaterial({ color: 0x94a777, map: concreteTex() }), 'concrete');
    const wall = wear(k.cement.clone(), 'concrete'),
      stain = wear(k.paint(0xf3efe1, 0.47), 'pvc');
    const sheet = (y: number, z: number, width: number, length: number, color: number) => {
      const water = surface(color);
      const q = k.mesh(new T.PlaneGeometry(width, length).rotateX(-Math.PI / 2), water, 0, y, z);
      q.castShadow = false;
      return water;
    };
    sheet(0.005, 2.28, 3.16, 5.19, 0x83a398);
    sheet(-1.276, -2.87, 3.17, 4.46, 0x516e70);
    // Raised footing behind each wall at the mouth, with a worn upstream lip.
    for (let d of [-1, 1]) {
      k.box(d * 1.806, -0.35, 0.12, 0.196, 1.073, 2.37, wall, 0.01);
      k.box(d * 1.676, -0.67, 2.22, 0.322, 2.31, 5.29, wall);
      k.box(d * 1.676, 0.49, 2.22, 0.36, 0.074, 5.29, 0xb2aa93);
      const length = d < 0 ? elbow + 1.44 - 0.43 : elbow - 1.45 - 0.43;
      k.box(d * 1.794, -0.872, -0.43 - length / 2, 0.666, 2.635, length, wall);
      k.box(d * 1.79, 0.463, -0.43 - length / 2, 0.69, 0.089, length, 0xc4baa7);
    }
    k.box(0, -0.778, -0.45, 3.28, 2.042, 0.487, wall);
    k.box(0, 0.306, -0.374, 3.765, 0.342, 1.038, wall);
    k.box(0, 0.495, -0.374, 3.692, 0.047, 1.018, k.grate);
    railing(k, 0.058, 0.52);
    k.box(0, -0.235, 1.063, 3.155, 0.382, 1.69, wall);
    const plugs = [
      [0.72, 0.61, 0.88],
      [0.22, 0.66, 1.02],
      [-0.293, 0.55, 1.13],
      [0.91, 1.04, 0.72],
      [0.41, 1.131, 1.02],
      [-0.105, 1.04, 0.829],
      [0.724, 1.474, 0.891],
      [0.12, 1.52, 1.024],
      [-0.736, 1.252, 1.547],
    ];
    plugs.forEach(([x, z, h], j) => plug(k, x, z, h, j + 1, stain));
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.547;
      k.rod([x, -0.269, -0.616], [x, -0.269, -0.799], 0.203, ink, 38);
      k.rod([x, -0.269, -0.789], [x, -0.269, -0.832], 0.182, 0x8c8977, 42);
      jet(k, [x, -0.269, -0.833], [x, -1.276, -1.93], 0.154, 'outlet');
    }
    // Outside corner and the second straight section leading past the gauge.
    k.box(-0.04, -0.872, -elbow - 1.79, 4.04, 2.635, 0.65, wall);
    k.box(-0.04, 0.463, -elbow - 1.79, 4.04, 0.089, 0.69, 0xc4baa7);
    k.group('Siku menuju sungai', [0, 0, -elbow], -Math.PI / 2, () => {
      const sensorPool = sheet(-1.276, -3.963, 3.16, 4.934, 0x516e70);
      sheet(-1.538, -8.25, 3.044, 3.77, 0x4a746f);
      for (let d of [-1, 1]) {
        k.box(d * 1.794, -0.872, -4.063, 0.666, 2.635, 5.074, wall);
        k.box(d * 1.79, 0.463, -4.063, 0.69, 0.089, 5.074, 0xc4baa7);
        k.box(d * 1.456, -1.271, -4.063, 0.021, 0.24, 5.074, damp);
        k.box(d * 1.714, -1.148, -8.371, 0.53, 2.416, 3.87, damp);
      }
      for (let z of [-3.44, -6.39]) k.box(0, 0.401, z, 3.59, 0.179, 0.227, wall, 0.017);
      // Narrow the outflow between two concrete cheeks at the gauge.
      for (let d of [-1, 1]) {
        const face = new T.Shape(
          [
            [0.103, -2.21],
            [1.61, -2.21],
            [1.61, -0.263],
            [0.61, -0.797],
            [0.103, -1.52],
          ].map(([x, y]) => new T.Vector2(d * x, y)),
        );
        k.mesh(
          new T.ExtrudeGeometry(face, { depth: 0.37, bevelSize: 0.009, bevelThickness: 0.009, bevelSegments: 1 }),
          damp,
          0,
          0,
          -6.57,
        );
        k.box(d * 1.524, -0.19, -6.406, 0.105, 1.02, 0.261, wall);
      }
      k.box(0, -1.61, -6.439, 2, 0.31, 0.384, wall);
      jet(k, [0, -1.334, -6.159], [0, -1.538, -7.122], 0.177, 'weir');
      gauge(k, sensorPool);
      for (let x of [1.092, 1.676]) {
        k.rod([x, 0.354, -5.72], [x, -0.567, -7.86], 0.051, iron);
        k.box(x, -1.27, -7.63, 0.082, 1.646, 0.091, iron);
      }
      for (let j = 0; j < 6; j++) {
        const y = 0.469 - j * 0.159,
          z = -5.83 - j * 0.373;
        for (let a = 0; a < 8; a++) k.box(1.391, y, z - 0.144 + a * 0.043, 0.666, 0.044, 0.022, 0x765239);
        for (let x of [1.092, 1.676]) k.box(x, y - 0.048, z, 0.058, 0.101, 0.362, iron);
      }
      for (let x of [1.074, 1.705]) {
        for (let a of [0, 2, 5]) k.cyl(x, 0.964 - a * 0.159, -5.83 - a * 0.373, 0.033, 1.027, ochre);
        k.rod([x, 1.49, -5.83], [x, 0.695, -7.695], 0.036, ochre);
      }

      for (let j = 0; j < 4; j++)
        k.ring(1.37, 0.489 + j * 0.015, -6.391, 0.134, 0.018, blue).rotation.set(0, 0, Math.PI / 2);
      ferns(k);
    });
    for (let j = 0; j < 3; j++)
      k.box(0.76 + j * 0.26, 0.017, 3.88 + j * 0.166, 0.078, 0.614 + j * 0.089, 0.084, wood).rotation.z =
        0.084 * j;
  });
}
