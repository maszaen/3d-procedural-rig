// Image-space digitisation of temp123/map.jpg (851 × 864). Numbers in this file
// refer to pixels in that image. Dimensions are visual estimates, not a survey.
export const WP07_ID = 'gold_mine_wp07';
export const WP07_FILM_ID = 'gold_mine_wp07_film';
export type UV = [number, number];
export type XYZ = [number, number, number];
export const X = (u: number) => (u - 425) * 0.5;
export const Z = (v: number) => (v - 432) * 0.5;
export const at = (u: number, h: number, v: number): XYZ => [X(u), h, Z(v)];
export const inlet: UV = [695, 711],
  gate: UV = [369, 148],
  pump: UV = [46, 675];
export const gateYaw = 0.45;
export const elbow = 3.6;
export const pacYaw = 0.58;
export const approach = (x: number): UV => [
  inlet[0] + 2 * (x * Math.cos(pacYaw) - 2.95 * Math.sin(pacYaw)),
  inlet[1] + 2 * (-2.95 * Math.cos(pacYaw) - x * Math.sin(pacYaw)),
];
export const sumpLevel = -22.4;
export const haul: UV[] = [
  [22, 785],
  [89, 804],
  [164, 812],
  [254, 824],
  [285, 809],
  [304, 758],
  [307, 680],
  [290, 595],
  [246, 511],
  [201, 439],
  [169, 381],
  [125, 360],
  [74, 367],
  [-75, 336],
];
export const pipeline: UV[] = [
  [46, 675],
  [65, 662],
  [87, 647],
  [101, 643],
  [114, 645],
  [142, 668],
  [184, 693],
  [222, 711],
  [240, 712],
  [276, 707],
  [294, 705],
  [320, 708],
  [359, 694],
  [374, 694],
  [391, 679],
  [432, 668],
  [454, 654],
  [502, 617],
  [515, 618],
  [540, 609],
  [559, 608],
  [586, 615],
  [595, 624],
  [605, 652],
  [622, 686],
  [638, 710],
  [649, 724],
  [655, 727],
  approach(-16),
  approach(-12),
  approach(-8),
  approach(-4),
];
export const river: UV[] = [
  [384, 133],
  [379, 115],
  [375, 101],
  [390, 94],
  [415, 95],
  [455, 107],
  [493, 112],
  [539, 108],
  [565, 101],
  [599, 104],
  [626, 101],
  [647, 84],
  [680, 81],
  [705, 64],
  [743, 60],
  [780, 42],
  [812, 34],
  [834, 18],
  [850, -7],
  [897, -31],
  [972, -19],
  [1070, -38],
  [1130, -50],
  [1192, -95],
  [1240, -101],
  [1337, -133],
  [1408, -122],
  [1489, -64],
  [1630, -103],
  [1995, -393],
  [2348, -410],
];
export const roads: UV[][] = [
  [
    [255, -85],
    [237, 145],
    [238, 339],
    [267, 430],
    [339, 532],
    [399, 630],
    [385, 704],
    [358, 786],
    [318, 918],
  ],
  [
    [268, 94],
    [329, 162],
    [309, 214],
    [328, 246],
    [396, 319],
    [404, 353],
    [416, 396],
    [451, 448],
    [499, 516],
    [554, 562],
    [600, 595],
    [633, 653],
    [680, 720],
    [711, 756],
    [751, 715],
    [814, 665],
    [853, 613],
    [842, 565],
    [796, 484],
    [738, 422],
    [690, 352],
    [644, 305],
    [602, 241],
    [515, 259],
    [445, 289],
    [419, 278],
    [372, 248],
    [415, 210],
    [353, 162],
    [333, 165],
  ],
  [
    [358, 166],
    [398, 191],
    [444, 216],
    [460, 195],
    [433, 153],
    [383, 122],
    [347, 124],
    [329, 162],
  ],
  [
    [450, 435],
    [491, 411],
    [550, 373],
    [599, 338],
    [634, 310],
  ],
  [
    [512, 518],
    [555, 489],
    [614, 458],
    [691, 412],
    [711, 397],
  ],
  [
    [600, 595],
    [707, 526],
    [779, 489],
  ],
  [
    [696, 538],
    [760, 647],
    [841, 590],
  ],
  [
    [685, 723],
    [760, 668],
    [814, 637],
    [848, 605],
  ],
  [
    [558, 566],
    [546, 656],
    [540, 756],
    [432, 813],
    [342, 858],
  ],
  [
    [629, 315],
    [719, 358],
    [759, 324],
    [799, 230],
    [835, 179],
    [841, 106],
    [821, 15],
  ],
  [
    [343, 147],
    [355, 88],
    [360, -90],
  ],
];
// The last large pond and the first small downstream pond share the same water tint.
const downstreamTint = 0x94b991;
// Downstream order only. The imagery does not establish official cell IDs.
export const ponds: { name: string; edge: UV[]; level: number; color: number }[] = [
  {
    name: 'Inlet · barat daya',
    level: -0.82,
    color: 0xb3a281,
    edge: [
      [614, 614],
      [620, 602],
      [672, 563],
      [681, 561],
      [717, 607],
      [752, 662],
      [707, 694],
      [686, 708],
      [678, 706],
      [636, 650],
    ],
  },
  {
    name: 'Timur bawah',
    level: -1.06,
    color: 0xbab49f,
    edge: [
      [703, 557],
      [766, 516],
      [777, 520],
      [813, 566],
      [832, 601],
      [810, 622],
      [775, 646],
      [762, 649],
      [735, 606],
    ],
  },
  {
    name: 'Memanjang · selatan',
    level: -1.31,
    color: 0xb5ac98,
    edge: [
      [514, 520],
      [548, 497],
      [595, 470],
      [682, 425],
      [698, 426],
      [729, 457],
      [741, 481],
      [717, 501],
      [596, 587],
      [578, 572],
      [545, 544],
    ],
  },
  {
    name: 'Memanjang · tengah',
    level: -1.55,
    color: 0xa8a993,
    edge: [
      [458, 447],
      [509, 414],
      [626, 342],
      [645, 354],
      [677, 392],
      [673, 405],
      [607, 448],
      [511, 509],
      [480, 481],
    ],
  },
  {
    name: 'Memanjang · utara',
    level: -1.81,
    color: downstreamTint,
    edge: [
      [411, 354],
      [418, 331],
      [440, 316],
      [504, 290],
      [558, 256],
      [574, 265],
      [605, 310],
      [590, 330],
      [538, 366],
      [446, 426],
      [427, 402],
      [416, 379],
    ],
  },
  {
    name: 'Hilir · timur',
    level: -2.07,
    color: downstreamTint,
    edge: [
      [378, 246],
      [402, 218],
      [417, 214],
      [435, 231],
      [449, 257],
      [425, 276],
      [403, 275],
      [385, 264],
    ],
  },
  {
    name: 'Hilir · barat',
    level: -2.34,
    color: 0x88b38c,
    edge: [
      [321, 216],
      [342, 185],
      [361, 172],
      [383, 184],
      [401, 202],
      [385, 223],
      [367, 239],
      [338, 230],
    ],
  },
  {
    name: 'Hilir · titik penaatan',
    level: -2.58,
    color: 0x689e80,
    edge: [
      [360, 151],
      [380, 144],
      [402, 152],
      [446, 192],
      [433, 208],
      [394, 180],
      [366, 161],
    ],
  },
];
export const sump: (typeof ponds)[number] = {
  name: 'Sump',
  level: sumpLevel,
  color: 0x867260,
  edge: [
    [-5, 612],
    [20, 602],
    [42, 610],
    [53, 641],
    [56, 667],
    [60, 696],
    [51, 718],
    [27, 747],
    [6, 753],
    [-15, 744],
    [-20, 700],
    [-14, 661],
  ],
};
// Ends extend into each pool. A short open flume passes under each road crossing.
export const links: [UV, UV][] = [
  [
    [716, 631],
    [748, 610],
  ],
  [
    [743, 545],
    [706, 488],
  ],
  [
    [555, 511],
    [533, 480],
  ],
  [
    [627, 373],
    [587, 315],
  ],
  [
    [442, 337],
    [419, 256],
  ],
  [
    [406, 250],
    [367, 213],
  ],
  [
    [388, 210],
    [407, 171],
  ],
];
export function segment(u: number, v: number, a: UV, b: UV) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dz) / (dx * dx + dz * dz)));
  const x = u - a[0] - dx * t,
    z = v - a[1] - dz * t;
  return x * x + z * z;
}
export function signedDistance(u: number, v: number, path: UV[]) {
  let d = Infinity,
    inside = false;
  for (let i = 0, k = path.length - 1; i < path.length; k = i++) {
    const a = path[k],
      b = path[i];
    d = Math.min(d, segment(u, v, a, b));
    if (a[1] > v !== b[1] > v && u < a[0] + ((v - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) inside = !inside;
  }
  return Math.sqrt(d) * (inside ? -1 : 1);
}
export const local = (origin: UV, yaw: number, x: number, y: number, z: number): XYZ => [
  X(origin[0]) + x * Math.cos(yaw) + z * Math.sin(yaw),
  y,
  Z(origin[1]) + z * Math.cos(yaw) - x * Math.sin(yaw),
];
export const outletPoint = (x: number, y: number, z: number) => local(gate, gateYaw, x, y, z);
export const armPoint = (x: number, y: number, z: number) => outletPoint(-z, y, x - elbow);
export const views: { name: string; eye: XYZ; target: XYZ; span?: number }[] = [
  { name: 'Denah W.Pit 07', eye: at(425, 600, 432.01), target: at(425, 0, 432), span: 884 * 0.5 },
  { name: 'Seluruh kawasan', eye: at(388, 436, 949), target: at(421, -4, 482) },
  { name: 'Settling pond', eye: at(403, 297, 765), target: at(565, -1, 420) },
  { name: 'Sump dan pompa', eye: at(22, -15, 697), target: at(47, -21.27, 675) },
  { name: 'Instalasi PAC', eye: local(inlet, pacYaw, 7.4, 5.65, 10.3), target: local(inlet, pacYaw, 0, 1, 0) },
  {
    name: 'Pertemuan dua aliran',
    eye: local(inlet, pacYaw, -0.72, 2.08, -9.75),
    target: local(inlet, pacYaw, 3.2, 0.29, -5.1),
  },
  { name: 'Saluran antarkolam', eye: at(538, 7.1, 524), target: at(544, -1.11, 495) },
  { name: 'Pipa penutup dan pintu air', eye: outletPoint(4.7, 2.7, 6.2), target: outletPoint(0.55, -2.06, -0.7) },
  { name: 'Titik penaatan · SPARING', eye: armPoint(-0.65, 1.74, -2.12), target: armPoint(0, -3.18, -5.34) },
  { name: 'Aliran ke sungai', eye: outletPoint(3, 22, 1.5), target: outletPoint(7, -3, -4.7) },
  { name: 'Keluaran pintu air', eye: outletPoint(-2, 0.49, -3.2), target: outletPoint(0, -3.4, -1.3) },
  {
    name: 'Drum pencampur dan stok PAC',
    eye: local(inlet, pacYaw, 2.61, 2.5, 5.36),
    target: local(inlet, pacYaw, -0.63, 0.92, 1.1),
  },
];

// Fit each culvert to the two mapped banks, not the centroid of its pond.
export function endpoints(i: number) {
  const [a, b] = links[i];
  const d = Math.hypot(a[0] - b[0], a[1] - b[1]),
    dx = (b[0] - a[0]) / d,
    dz = (b[1] - a[1]) / d;
  function along(t: number): UV {
    return [a[0] + t * dx, a[1] + t * dz];
  }
  let u = 0,
    v = d;
  while (u < d && signedDistance(...along(u), ponds[i].edge) < -0.48) u += 0.1;
  while (v > 0 && signedDistance(...along(v), ponds[i + 1].edge) < -0.48) v -= 0.1;
  return {
    mid: along(0.5 * (u + v)),
    length: (v - u) * 0.5,
    yaw: Math.atan2(dx, dz),
    up: along(u),
    down: along(v),
  };
}
export const crossings = links.map((_, i) => {
  const p = endpoints(i);
  return { ...p, deck: ponds[i].level + 1.015, width: Math.min(2.84, p.length * 0.61) };
});
