import * as T from 'three';
import { Kit, blue, brass, ink, iron, pvc, rng, wood, type Finish } from './kit';
import { inlet, at, pacYaw, ponds } from './plan';
import { wear } from './wear';
import { jet } from './flow';
import { surface } from './terrain';

function tank(k: Kit, plastic: Finish) {
  const shape = [
    [0.02, 0.02],
    [0.89, 0.02],
    [0.96, 0.055],
    [0.982, 0.124],
    [0.982, 0.21],
    [0.977, 0.27],
    [0.978, 2.11],
    [0.99, 2.16],
    [0.987, 2.23],
    [0.964, 2.27],
    [0.93, 2.37],
    [0.74, 2.466],
    [0.52, 2.52],
    [0.385, 2.53],
    [0.374, 2.61],
    [0.37, 2.63],
    [0, 2.63],
  ];
  k.mesh(
    new T.LatheGeometry(
      shape.map((a) => new T.Vector2(...a)),
      80,
    ),
    plastic,
    0,
    0,
    0,
  );
  for (let h of [0.105, 0.178, 2.11, 2.225]) k.ring(0, h, 0, 0.98, 0.009, plastic);
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 2 + Math.PI * 0.25;
    k.group('Rusuk cetakan', [0, 0, 0], a, () => {
      k.box(0, 2.44, 0.655, 0.23, 0.195, 0.54, plastic, 0.032).rotation.x = 0.23;
    });
  }
  k.cyl(0, 2.645, 0, 0.294, 0.052, k.dark);
  k.ring(0, 2.644, 0, 0.285, 0.012, ink);
  k.rod([0, 0.21, 0.92], [0, 0.21, 1.022], 0.071, ink);
  k.rod([0, 0.21, 1.019], [0, 0.21, 1.105], 0.054, k.zinc, 8);
}
function motor(k: Kit, r: number, h: number) {
  k.cyl(0, h / 2, 0, r, h, blue);
  for (let j = 0; j < 14; j++) {
    let a = (Math.PI * j) / 7;
    k.box(r * Math.sin(a), h / 2, r * Math.cos(a), r * 0.22, h * 0.82, r * 0.29, 0x16416d, 0.004).rotation.y = a;
  }
  for (let y of [0.02, h - 0.02]) k.cyl(0, y, 0, r * 1.18, 0.038, blue);
  k.cyl(0, h, 0, r * 0.95, 0.021, ink);
  for (let j = -3; j <= 3; j++) k.box(0, h + 0.014, j * r * 0.22, 1.31 * r, 0.007, 0.009, iron);
  k.box(-r, 0.35 * h, 0, 0.065, 0.108, 0.107, blue, 0.006);
}
function mixDrum(k: Kit) {
  const section = [
    [0, 0.01],
    [0.292, 0.01],
    [0.32, 0.041],
    [0.32, 0.09],
    [0.313, 0.12],
    [0.329, 0.26],
    [0.335, 0.28],
    [0.335, 0.31],
    [0.32, 0.338],
    [0.321, 0.621],
    [0.339, 0.638],
    [0.339, 0.661],
    [0.323, 0.686],
    [0.31, 0.872],
    [0.326, 0.88],
    [0.326, 0.917],
    [0.298, 0.917],
    [0.299, 0.86],
    [0.295, 0.07],
    [0, 0.07],
  ];
  const drum = k.paint(0x124caf, 0.44);
  drum.roughness = 0.32;
  k.mesh(
    new T.LatheGeometry(
      section.map((a) => new T.Vector2(...a)),
      68,
    ),
    drum,
    0,
    0,
    0,
  ).name = 'Dinding drum PAC';
  for (let h of [0.071, 0.895]) k.ring(0, h, 0, 0.32, 0.011, 0x17376a);
  k.cyl(0, 0.731, 0, 0.299, 0.018, surface(0xc59f40)).name = 'Permukaan larutan PAC';
  for (let a of [-1, 1]) k.box(a * 0.176, 0.94, 0, 0.355, 0.037, 0.073, k.zinc);
  k.cyl(0, 0.82, 0, 0.014, 0.45, k.zinc);
  k.cyl(0, 0.962, 0, 0.108, 0.052, iron);
  k.group('Pengaduk', [0, 0.988, 0], 0, () => motor(k, 0.079, 0.217));
  k.group('Rotor PAC', [0, 0.176, 0], 0, () => {
    k.cyl(0, 0.32, 0, 0.016, 0.64, k.zinc);
    k.cyl(0, 0, 0, 0.044, 0.082, iron);
    k.cyl(0, 0.044, 0, 0.035, 0.014, k.zinc, 0.035, 8);
    k.cyl(0, 0.381, 0, 0.024, 0.055, iron);
    for (let j = 0; j < 3; j++) {
      k.group('Bilah pengaduk', [0, 0, 0], (j * 2 * Math.PI) / 3, () => {
        k.box(0, 0, 0.124, 0.083, 0.012, 0.18, k.zinc, 0.004).rotation.z = 0.58;
        k.box(0, 0, 0.207, 0.083, 0.014, 0.014, iron, 0.002).rotation.z = 0.58;
        k.cyl(0, 0.012, 0.054, 0.009, 0.018, ink, 0.009, 6);
      });
    }
  });
  k.pipe(
    [
      [-0.072, 1.068, 0],
      [-0.25, 1.057, -0.04],
      [-0.38, 0.82, 0.03],
      [-0.37, 0.12, 0.1],
      [-0.53, 0.027, 0.23],
    ],
    0.009,
    ink,
    true,
  );
}
function pallet(k: Kit) {
  for (let x of [-0.504, 0, 0.504]) {
    k.box(x, 0.064, 0, 0.082, 0.119, 1.09, 0x6b4527);
    k.box(x, 0.017, 0, 0.144, 0.032, 1.1, wood);
  }
  for (let i = 0; i < 8; i++)
    k.box(0, 0.135, -0.5 + i * 0.143, 1.23, 0.034, 0.117, [wood, 0xb48b59, 0x9c7341][i % 3], 0.004);
}
function bags(k: Kit, rows: number, wrapped: boolean) {
  const woven = k.paint(0xeee6cc, 0.18);
  for (let j = 0; j < rows; j++)
    for (let n = 0; n < 2; n++) {
      k.group('PAC 25 kg', [(n - 0.5) * 0.515, 0.243 + j * 0.172, 0], Math.sin(j + n) * 0.066, () => {
        let b = k.box(0, 0, 0, 0.52, 0.197, 0.96, woven, 0.085);
        const p = b.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i),
            crease = 0.009 * Math.sin(93 * z + 24 * x) + 0.006 * Math.cos(43 * x - z * 18);
          p.setXYZ(
            i,
            x + crease * 0.5,
            y * (1 + crease * 0.98 - 0.65 * Math.pow(Math.abs(z) / 0.5, 6)) + crease * 0.47,
            z,
          );
        }
        b.geometry.computeVertexNormals();
        for (let sign of [-1, 1]) k.box(0, 0, 0.471 * sign, 0.421, 0.022, 0.079, woven, 0.008);
        if (j === rows - 1) {
          k.decal('PAC', 0, 0.104, -0.048, 0.31, 0.121, '#343b37', '#eee6cc').rotation.x = -Math.PI / 2;
          k.decal('25 kg', 0, 0.104, 0.086, 0.17, 0.073, '#343b37', '#eee6cc').rotation.x = -Math.PI / 2;
        }
      });
    }
  if (wrapped) {
    const y = 0.153 + rows * 0.172;
    k.box(
      0,
      y / 2 + 0.081,
      0,
      1.083,
      y - 0.12,
      1.024,
      new T.MeshStandardMaterial({ color: 0xe8dfc7, transparent: true, opacity: 0.24, roughness: 0.2 }),
      0.075,
    );
    for (let x of [-0.315, 0.315]) {
      for (let z of [-0.502, 0.502]) k.box(x, y * 0.5 + 0.08, z, 0.021, y - 0.12, 0.026, 0x87682c);
      k.box(x, y + 0.018, 0, 0.018, 0.008, 1.01, 0x87682c);
    }
  }
}
function ibc(k: Kit) {
  pallet(k);
  k.box(0, 0.17, 0, 1.12, 0.077, 1.12, k.dark, 0.019);
  const resin = wear(k.paint(0xe5bb68, 0.56), 'basket');
  for (let s of [-1, 1]) {
    k.box(s * 0.484, 0.568, 0, 0.044, 0.84, 0.987, resin, 0.022);
    k.box(0, 0.568, s * 0.484, 0.987, 0.84, 0.044, resin, 0.022);
    for (let j = 0; j <= 6; j++) {
      const t = -0.517 + (1.034 * j) / 6;
      k.cyl(s * 0.517, 0.593, t, 0.016, 0.89, 0x514334);
      k.cyl(t, 0.593, s * 0.517, 0.016, 0.89, 0x514334);
    }
    for (let h of [0.21, 0.57, 1.034]) {
      k.rod([s * 0.522, h, -0.529], [s * 0.522, h, 0.529], 0.017, iron);
      k.rod([-0.529, h, s * 0.522], [0.529, h, s * 0.522], 0.017, iron);
    }
  }
  k.box(0, 0.672, 0, 0.937, 0.027, 0.937, surface(0xae842e));
  k.rod([0, 1.034, -0.519], [0, 1.034, 0.519], 0.016, iron);
  k.rod([0, 0.271, 0.493], [0, 0.271, 0.602], 0.054, ink);
  k.valve(0, 0.271, 0.571, 0, 0.032);
}
function stock(k: Kit) {
  for (let x of [2.54, 3.82]) k.group('Landasan palet', [x, 0, 2.806], 0, () => pallet(k));
  k.group('Palet PAC • terbuka', [1.24, 0, 3.87], 0.13, () => {
    pallet(k);
    bags(k, 2, false);
  });
  k.group('Palet PAC • terikat', [-0.56, 0, 3.58], -0.07, () => {
    pallet(k);
    bags(k, 5, true);
  });
  k.group('Palet PAC • terpal', [-2.47, 0, 3.38], 0.17, () => {
    pallet(k);
    bags(k, 4, false);
    const g = new T.SphereGeometry(1, 60, 40),
      p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      let x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j),
        fold = 0.027 * Math.cos(18 * x + 22 * z + 3 * y);
      const round = (a: number) => Math.sign(a) * Math.abs(a) ** 0.39;
      p.setXYZ(j, round(x) * 0.835 + fold, round(y) * 0.48 + 0.59 + fold, round(z) * 0.81 + fold);
    }
    g.computeVertexNormals();
    k.mesh(g, k.paint(0x2447a4, 0.31), 0, 0, 0);
  });
  // A torn bag and its visible yellow powder, not a dosage instruction.
  k.group('PAC • serbuk kuning', [0.32, 0, 2.29], -0.38, () => {
    const outer = new T.CylinderGeometry(0.206, 0.251, 0.52, 32, 8, true),
      p = outer.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i);
      p.setXYZ(i, a * 1.17, b + 0.043 * Math.cos(a * 26 + c * 21), c + 0.013 * Math.cos(45 * a + 8 * b));
    }
    outer.computeVertexNormals();
    const sack = k.paint(0xeee6cc, 0.18);
    sack.side = T.DoubleSide;
    k.mesh(outer, sack, 0, 0.263, 0);
    const powder = k.mesh(new T.SphereGeometry(0.199, 44, 19), 0xffd335, 0, 0.468, 0);
    powder.scale.set(1.19, 0.386, 0.96);
    k.decal('PAC', 0, 0.275, 0.242, 0.277, 0.113, '#343b37', '#eee6cc');
    const random = rng(387);
    for (let j = 0; j < 72; j++) {
      const a = random() * 6.28,
        d = random() * 0.177;
      k.mesh(
        new T.IcosahedronGeometry(0.009 * random() + 0.001),
        0xffcb20,
        d * Math.sin(a) * 1.12,
        0.468 + 0.078 * Math.sqrt(1 - (d / 0.199) ** 2),
        d * Math.cos(a),
      );
    }
  });
}
export function chemical(k: Kit) {
  k.group('PAC • dua tandon dan drum mixer', at(inlet[0], 0, inlet[1]), pacYaw, () => {
    const plastic = wear(k.paint(0xe33f25, 0.53), 'tank');
    for (const x of [-2.01, 0.15]) {
      k.cyl(x, -0.225, -1.23, 1.054, 0.482, k.cement, 1.031, 56);
      k.group('Tandon PAC', [x, 0, -1.23], 0, () => tank(k, plastic));
      k.rod([x, 0.21, -0.174], [x, 0.21, 0.343], 0.034, pvc);
      k.valve(x, 0.21, 0.103);
      k.pipe(
        [
          [x, 2.63, -1.23],
          [x, 2.875, -1.23],
          [x, 2.875, -0.047],
          [x < -1 ? -1.15 : -0.768, 2.875, -0.047],
          [x < -1 ? -1.15 : -0.768, 1.33, -0.047],
        ],
        0.035,
        pvc,
      );
      k.valve(x < -1 ? -1.15 : -0.768, 1.81, -0.047, 0, 0.029).rotation.x = Math.PI / 2;
    }
    k.pipe(
      [
        [-2.01, 0.21, 0.337],
        [0.15, 0.21, 0.337],
        [1.24, 0.21, 0.337],
        [1.24, 0.21, 1.26],
      ],
      0.034,
      pvc,
    );
    // Portable generator and bent tubular cage by the service side of the tanks.
    k.group('Genset', [-2.6, 0, 0.946], -0.16, () => {
      for (let x of [-0.38, 0.38]) {
        k.pipe(
          [
            [x, 0.068, -0.294],
            [x, 0.55, -0.294],
            [x, 0.55, 0.294],
            [x, 0.068, 0.294],
            [x, 0.068, -0.294],
          ],
          0.022,
          ink,
        );
        for (let z of [-0.244, 0.244]) k.box(x, 0.04, z, 0.074, 0.08, 0.108, k.dark, 0.006);
      }
      for (let y of [0.068, 0.55])
        for (let z of [-0.292, 0.292]) k.rod([-0.387, y, z], [0.387, y, z], 0.021, ink);
      k.box(0, 0.457, -0.02, 0.643, 0.145, 0.482, 0x2b616d, 0.039);
      k.cyl(0.164, 0.545, 0, 0.066, 0.023, ink);
      k.rod([-0.31, 0.242, 0], [0.276, 0.242, 0], 0.169, k.zinc);
      k.rod([0.301, 0.242, 0], [0.247, 0.242, 0], 0.128, k.dark);
      for (let i = 0; i < 8; i++) k.box(-0.312 + 0.035 * i, 0.23, 0.116, 0.019, 0.211, 0.098, iron);
      k.box(0.167, 0.278, 0.197, 0.307, 0.214, 0.074, ink, 0.016);
      for (let x of [0.077, 0.232]) k.rod([x, 0.272, 0.206], [x, 0.272, 0.255], 0.044, k.zinc);
    });
    k.pipe(
      [
        [-1.483, 0.027, 1.05],
        [-1.684, 0.012, 1.222],
        [-2.059, 0.014, 1.293],
        [-2.208, 0.13, 1.262],
        [-2.401, 0.273, 1.163],
      ],
      0.009,
      ink,
      true,
    );
    k.group('Drum biru', [-0.953, 0, 0.82], 0, () => mixDrum(k));
    for (let x of [-1.15, -0.768]) {
      k.pipe(
        [
          [x, 1.33, -0.047],
          [x, 1.33, 0.702],
          [x, 1.06, 0.702],
        ],
        0.026,
        pvc,
      );
      k.valve(x, 1.33, 0.26, 0, 0.026);
    }
    k.group('Pompa transfer', [1.24, 0, 1.44], 0, () => {
      k.box(0, 0.057, 0, 0.55, 0.114, 0.77, k.dark, 0.016);
      k.group('Motor', [0, 0.245, 0.24], 0, () => motor(k, 0.119, 0.373)).rotation.x = -Math.PI / 2;
      k.rod([0, 0.244, -0.36], [0, 0.244, -0.1], 0.159, iron, 32);
      k.rod([0, 0.244, -0.444], [0, 0.244, -0.35], 0.068, brass);
      k.box(0, 0.144, 0, 0.33, 0.1, 0.41, ink);
      k.cyl(0, 0.429, -0.236, 0.046, 0.122, brass);
    });
    for (let x of [2.48, 3.75]) k.group('Bak IBC', [x, 0, 1.62], 0, () => ibc(k));
    k.pipe(
      [
        [0.15, 2.734, -1.23],
        [0.15, 2.79, -1.23],
        [2.4, 2.79, -1.23],
        [2.4, 1.224, -1.23],
        [2.4, 1.224, 1.62],
        [3.75, 1.224, 1.62],
        [3.75, 0.9, 1.62],
      ],
      0.03,
      pvc,
    );
    k.rod([2.48, 1.224, 1.62], [2.48, 0.9, 1.62], 0.03, pvc);
    k.cyl(2.4, 0.603, 0.51, 0.024, 1.206, k.zinc);
    k.rod([2.4, 1.223, 0.473], [2.4, 1.223, 0.547], 0.037, iron);
    k.valve(2.4, 1.224, 0.86);
    k.valve(3.18, 1.224, 1.62, Math.PI / 2);
    k.pipe(
      [
        [-0.953, 0.132, 1.119],
        [-0.953, 0.132, 1.394],
        [0.76, 0.132, 1.394],
        [0.76, 0.239, 1.008],
        [1.24, 0.239, 1.008],
      ],
      0.03,
      pvc,
    );
    k.valve(-0.12, 0.132, 1.394, Math.PI / 2);
    stock(k);
    // HDPE and metering line terminate over the same jet.
    k.pipe(
      [
        [-4, 0.31, -2.95],
        [3.2, 0.69, -2.95],
        [3.2, 0.69, -5.1],
      ],
      0.193,
      ink,
    );
    for (let x of [-2.6, -0.5, 1.41, 2.84]) {
      const h = 0.31 + (0.38 * (x + 4)) / 7.2;
      k.box(x, (h - 0.196 - 1.91) / 2, -2.95, 0.265, h - 0.196 + 1.91, 0.69, k.cement, 0.012);
      k.rod([x - 0.05, h - 0.00264, -2.95], [x + 0.05, h + 0.00264, -2.95], 0.207, blue);
    }
    for (let z of [-3.94, -4.82]) {
      k.rod([3.2, 0.69, z], [3.2, 0.69, z - 0.052], 0.214, k.zinc);
      for (let x of [2.94, 3.46]) k.box(x, -1.347, z, 0.072, 3.81, 0.072, k.dark);
      k.box(3.2, 0.471, z, 0.68, 0.071, 0.089, iron);
    }
    k.pipe(
      [
        [1.24, 0.48, 1.204],
        [1.24, 0.605, 1.204],
        [1.63, 0.605, 1.204],
        [1.63, 0.605, -2.51],
        [1.63, 1.12, -2.51],
        [1.63, 1.12, -5.4],
        [2.759, 1.12, -5.4],
      ],
      0.031,
      pvc,
    );
    for (let z of [-2.51, -4.61]) k.cyl(1.63, -0.99, z, 0.037, 4.2, iron);
    k.valve(1.63, 1.12, -3.27);
    k.valve(2.455, 1.12, -5.4, Math.PI / 2);
    jet(k, [3.2, 0.69, -5.1], [3.2, ponds[0].level, -6.48], 0.168, 'pump');
    const hit = 0.69 - (0.69 - ponds[0].level) * (0.3 / 1.38) ** 2;
    jet(k, [2.759, 1.12, -5.4], [3.2, hit, -5.4], 0.027, 'dose');
    // Solar work light on the service strip.
    k.cyl(4.77, 1.81, 1.07, 0.046, 3.62, iron);
    k.box(4.77, 3.66, 1.08, 0.701, 0.068, 0.56, pvc).rotation.x = 0.24;
    k.box(4.77, 3.702, 1.08, 0.656, 0.02, 0.519, 0x283956).rotation.x = 0.24;
    k.box(4.77, 3.39, 1.34, 0.307, 0.075, 0.48, k.zinc).rotation.x = -0.36;
  });
}
