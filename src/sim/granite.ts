/** Permukiman sepanjang jalur selatan. Willow Bend tumbuh di jalan turun,
 * Granite City tumbuh dari emplasemen barang dan alun-alun pengadilan. */
import type * as THREE from 'three';
import { lane, addTrails } from './trails';
import { Kit, type MatKey } from './kit';
import { mulberry32 } from './mathx';
import { FLOOR } from './gorge';
import { SKY } from './karstLinks';
import { atHome, HOME_PATH } from './homestead';
import { GRANITE_Z, TRACK_X, railDistance } from './railway';
import { chimney, cornice, downspout, flatRoof } from './facade';
import { bush, lamp, produce, wagon, tree, crate, barrel, hitchRail, trough, fence } from './props';

const walls: MatKey[] = ['wallRed', 'wallCream', 'wallGreen', 'wallBlue', 'wallMustard', 'wallWhite', 'wallTan'];
const roofs: MatKey[] = ['roofDark', 'roof', 'roofTin'];
const π = Math.PI;

function cottage(k: Kit, x: number, z: number, yaw: number, n: number, sign?: string) {
  const w = 6.8 + n % 4, d = 8, h = sign && n % 2 ? 6.4 : 3.35 + n % 4 * 0.21;
  const wall = walls[n % walls.length];
  k.withLocal(x, z, yaw, () => {
    k.box(wall, 0, 0, 0, w, h, d);
    k.solid(0, 0, w, d, 0, h);
    k.box('rockDark', 0, 0, 0, w + 0.22, 0.36, d + 0.22);
    k.gable(wall, roofs[n % 3], 0, 0, w, d, h, 1.35 + n % 4 * 0.48, 0.48, n % 3 !== 0);
    chimney(k, w * 0.24, h, -2, 2.8, 0.62);
    k.door(0, 0.1, 4, 1.34, 2.23);
    k.boxC(n % 4 === 0 ? 'roofTin' : 'deckDark', 0, 2.89, 5, w + 0.32, 0.15, 2.35, 0.14);
    if (n % 3 === 0) {
      k.box(wall, 0, h - 0.1, 2.83, 2.8, 1.52, 2.72);
      k.gable(wall, roofs[n % 3], 0, 2.83, 2.8, 2.8, h + 1.41, 0.94, 0.21, true);
      k.win(0, h + 0.12, 4.2, 1.04, 1.11);
    } else if (!sign) {
      for (const s of [-1, 1]) {
        k.box('post', s * w * 0.31, 0.68, 5.92, w * 0.31, 0.1, 0.11);
        for (let j = 0; j < 6; j++) k.box('trim', s * (w * 0.155 + j * w * 0.057), 0, 5.92, 0.07, 0.7, 0.07);
      }
    }
    for (const s of [-1, 1]) {
      k.win(s * w * 0.32, 0.92, 4, 1.25, 1.39);
      k.withLocal(s * w * 0.23, -4, π, () => k.win(0, 1, 0, 1.18, 1.31, false));
      k.box('trim', s * (w / 2 - 0.13), 0, 5.93, 0.16, 2.81, 0.16);
      k.solid(s * (w / 2 - 0.13), 5.93, 0.18, 0.18);
      if (h > 5) k.win(s * w * 0.28, 4.26, 4, 1.14, 1.57);
      k.withLocal(s * w / 2, 0, s * π / 2, () => {
        for (const a of [-2, 2]) k.win(a, 1, 0, 1.04, 1.38, false);
      });
    }
    if (sign) {
      k.box(wall, 0, h - 0.05, 4, w, 1.45, 0.26);
      k.box('trim', 0, h + 1.36, 4, w + 0.38, 0.19, 0.65);
      k.sign(sign, 0, 3.57, 4.26, w * 0.93, 0.86, 'gold');
    }
  });
}

function stall(k: Kit, x: number, z: number, yaw: number, n: number) {
  const stock: MatKey[] = ['goodsYellow', 'goodsRed', 'crop', 'sand', 'fireRed'];
  k.withLocal(x, z, yaw, () => {
    k.box('deckDark', 0, 0, 0, 3.48, 0.91, 1.25);
    k.solid(0, -0.17, 3.6, 1.74);
    for (const s of [-1, 1]) k.box('post', s * 1.62, 0, -0.8, 0.13, 2.58, 0.13);
    for (let i = -4; i <= 4; i++) {
      const cloth = i % 2 ? 'trim' : n % 2 ? 'cloth' : 'clothGreen';
      k.boxC(cloth, i * 0.46, 2.57, -0.15, 0.46, 0.11, 2.66, 0.18, 0, 0, 0);
      k.box(cloth, i * 0.46, 2.08, 1.12, 0.46, 0.28, 0.11, 0, 0);
    }
    for (let i = 0; i < 4; i++) produce(k, stock[(i + n) % 5], (i - 1.5) * 0.86, 0.91, 0.06, 0.8, 1.02, i + n * 5);
  });
}

/** Oven pengering, lumbung, dan penggilingan di tikungan Cedar. */
function mill(k: Kit) {
  k.withLocal(-71, 233, 0, () => {
    k.box('wallTan', 0, 0, 0, 11, 7.6, 12);
    k.solid(0, 0, 11, 12, 0, FLOOR + 8);
    k.gable('wallTan', 'roofDark', 0, 0, 11, 12, 7.6, 3.6, 0.58, true);
    for (const s of [-1, 1]) k.withLocal(0, 6 * s, s < 0 ? π : 0, () => {
      k.door(0, 0.05, 0, 3.4, 3.6, true);
      for (const dx of [-3.9, 0, 3.9]) k.win(dx, 4.84, 0, 1.52, 1.84);
      k.box('post', 0, 4.02, 0, 11, 0.32, 0.28);
      k.sign('CEDAR MILL', 0, 7.42, 0.12, 7.4, 1.26, 'gold');
    });
    for (const s of [-1, 1]) k.withLocal(s * 5.51, 0, s * π / 2, () => {
      k.box('post', 0, 4.02, 0, 12, 0.32, 0.28);
      for (const u of [-5.84, -1.98, 1.98, 5.84]) k.box('trunk', u, 0, 0, 0.22, 7.66, 0.26);
      for (const u of [-3.9, 0, 3.9]) k.win(u, 4.84, 0, 1.49, 1.95);
    });
    k.box('post', -8, 2.63, 0, 5.8, 0.49, 0.49);
    k.solid(-8.4, 0, 5.8, 7.5);
    for (let i = 0; i < 20; i++) {
      const a = i * π / 10;
      const y = 2.87 + 3.39 * Math.cos(a), z = 3.39 * Math.sin(a);
      k.boxC('deck', -9.54, y, z, 2.26, 0.62, 0.14, a);
      for (const side of [-10.43, -8.65]) {
        k.boxC('trimDark', side, y, z, 0.2, 0.26, 1.14, a);
        if (i % 2 === 0) k.boxC('post', side, 2.87, 0, 0.16, 6.8, 0.18, a);
      }
    }
  });
}

function barn(k: Kit, x: number, z: number, yaw: number) {
  k.withLocal(x, z, yaw, () => {
    k.box('wallRed', 0, 0, 0, 12, 5.82, 15);
    k.solid(0, 0, 12, 15);
    k.gable('wallRed', 'roofTin', 0, 0, 12, 15, 5.82, 4.23, 0.58, true);
    k.box('wallWhite', 0, 9, 0, 2.6, 2.24, 2.6);
    k.cone('roofDark', 0, 11.24, 0, 2.43, 1.95, 4, π / 4);
    for (const s of [-1, 1]) k.withLocal(0, s * 7.52, s > 0 ? 0 : π, () => {
      k.door(0, 0, 0, 5, 4.12, true);
      for (const a of [-1, 1]) {
        k.boxC('trim', 0, 2.08, 0.13, 6.46, 0.15, 0.09, 0, 0, a * 0.68);
        k.win(a * 4.25, 1.8, 0, 1.27, 1.4);
        k.box('trim', a * 5.84, 0, 0, 0.22, 5.85, 0.22);
      }
      k.win(0, 6, 0, 1.72, 1.94);
    });
    for (const s of [-1, 1]) k.withLocal(s * 6, 0, s * π / 2, () => {
      for (const u of [-6, -3, 0, 3, 6]) k.win(u, 2.76, 0, 1.4, 1.48, false);
      for (const u of [-7.37, 7.37]) k.box('trim', u, 0, 0, 0.21, 5.83, 0.24);
    });
    for (let i = 0; i < 7; i++) k.box('hay', 7.4, i > 4 ? 0.9 : 0, -4 + (i % 5) * 1.55, 2, 0.91, 1.48);
  });
}

export function buildWillow(k: Kit) {
  k.setFrame(0, 0, 0);
  const rnd = mulberry32(7203);
  k.atLevel(FLOOR, () => k.withLocal(0, 0, 0, () => {
    mill(k);
    barn(k, 46, 166, -0.17);
    barn(k, -42, 254, π - 0.24);
    // Rumah menghadap percabangan jalan, menyisakan halaman kerja di belakang.
    const plots = [
      [-52, 193, 0.28], [-44, 173, 0.74], [-23, 164, -0.16], [4, 166, -0.35], [21, 169, 0.22],
      [46, 190, -0.31], [65, 183, -1.31], [-47, 217, π - 0.3], [48, 220, π + 0.21],
      [-18, 252, π - 0.22], [13, 256, π + 0.29], [38, 254, π - 0.47], [60, 247, -1.93],
      [-62, 177, 0.35], [-52, 232, 1.26], [64, 225, -1.5],
    ];
    plots.forEach(([x, z, yaw], i) => {
      cottage(k, x, z, yaw, i + 2);
      if (i % 2 === 0) k.withLocal(x, z, yaw, () => {
        fence(k, -5.7, -5.6, 5.7, -5.6);
        for (const a of [-2.5, 2.5]) k.box('post', a, 0, -5, 0.1, 2.58, 0.1);
        k.box('metal', 0, 2.36, -5, 5, 0.04, 0.04);
        for (let j = 0; j < 4; j++) k.box(j % 2 ? 'clothGreen' : 'paper', j - 1.5, 1.26, -5, 0.82, 1.1, 0.06);
      });
    });
    for (const [x, z, yaw] of [[-54, 161, 0.12], [17, 232, -0.19], [-22, 233, 0.15], [62, 163, 0.11], [57, 262, 0.3]]) {
      k.withLocal(x, z, yaw, () => {
        k.box('soil', 0, -0.04, 0, 13, 0.09, 8);
        for (let i = -5; i <= 5; i++) {
          k.box('soil', i * 1.1, 0, 0, 0.72, 0.16, 7.6);
          for (let j = -4; j <= 4; j++) k.plant(x > 0 ? 'greens' : 'wheat', i * 1.1, 0.12, 0.82 * j, (x > 0 ? 0.42 : 0.72) + rnd() * 0.2, i * 9 + j);
        }
        for (const a of [-1, 1]) fence(k, a * 6.57, -4, a * 6.57, 4);
      });
    }
    const shops = ['FEED & SEED', 'BAKERY', 'WILLOW INN', 'COBBLER', 'POST', 'GROCER', 'DOCTOR', 'TAILOR'];
    let n = 0;
    for (const s of [-1, 1]) {
      for (const x of [-25, -12, 11, 24]) {
        cottage(k, x + rnd() - 0.5, 206 + s * (14 + rnd() * 2), (s < 0 ? 0 : π) + rnd() * 0.24 - 0.12, ++n, shops.shift());
      }
      for (const x of [-25, -18, -11, 11, 18, 25]) stall(k, x, 206 + s * 5.6, s < 0 ? 0 : π, ++n);
      for (const x of [-29, -6, 6, 29]) lamp(k, x, 206 + s * 4.5, 0);
      wagon(k, s * 44, 206 + s * 5.3, s * π / 2);
      trough(k, s * 50, 206 + s * 6.65);
      barrel(k, s * 31, 0, 200);
    }
    // Sumur dan atap sirap di simpang ladang.
    k.cyl('stone', 7, 0, 232, 1.44, 0.97, 12);
    k.cyl('void', 7, 0.97, 232, 1.14, 0.04, 12);
    k.solid(7, 232, 2.9, 2.9);
    for (const x of [5.6, 8.4]) k.box('post', x, 0, 232, 0.18, 3.23, 0.22);
    k.gable('deck', 'roof', 7, 232, 3.5, 2.95, 3.21, 1.18, 0.34, true);
    k.box('post', 7, 2.15, 232, 3.4, 0.19, 0.2);
    k.box('metal', 7, 0.98, 232, 0.05, 1.22, 0.05);
    // Pintu pasar di tengah alun-alun. Lebar bersih untuk gerobak 8 m.
    k.withLocal(-57, 206, -π / 2, () => {
      for (const s of [-1, 1]) {
        k.box('post', 4.5 * s, 0, 0, 0.38, 5.55, 0.38);
        k.solid(4.5 * s, 0, 0.44, 0.44);
      }
      k.box('deckDark', 0, 4.85, 0, 11.2, 0.48, 0.52);
      k.sign('WILLOW BEND', 0, 5, 0.31, 8.5, 1.19, 'gold');
    });
    // Rumah pertemuan dengan menara lonceng di ujung jalan.
    cottage(k, 0, 261, π, 5);
    k.box('wallWhite', 0, 3.3, 259, 3.5, 5.5, 3.5);
    k.box('trimDark', 0, 7.1, 257.21, 1.58, 1.53, 0.1);
    k.cone('roofDark', 0, 8.8, 259, 3.2, 5.5, 4, π / 4);
    for (let i = 0; i < 4; i++) {
      crate(k, -59 + i * 1.1, 0, 217, 0.84);
      barrel(k, 55, 0, 215 + i);
    }
  }, FLOOR));
  for (let i = 0; i < 180; i++) {
    const x = rnd() * 135 - 66, z = rnd() * 110 + 154;
    if (Math.abs(z - 206) < 11 || (Math.abs(x) < 59 && z > 158 && z < 259)) continue;
    for (let j = 0; j < 4; j++) bush(k, x + rnd() * 2, FLOOR, z + rnd(), rnd() * 0.46 + 0.23);
  }
  for (const [x, z] of [[-60, 192], [-50, 181], [-33, 164], [-53, 246], [-29, 251], [11, 182],
    [38, 190], [65, 196], [-8, 236], [34, 249], [25, 263], [-8, 263], [63, 236], [18, 246],
    [-40, 232], [-12, 184], [49, 232], [-35, 264], [58, 189], [-17, 171], [28, 190]]) {
    k.atLevel(FLOOR, () => tree(k, x, z, 1.12 + rnd() * 0.86, z < 180, rnd()));
  }
}

const CX = -212;
const streets = [902, 944, 986, 1028];
const avenues = [-304, -258, CX, -166, -120];
export const GRANITE_ROADS: Array<[number, number, number, number]> = [
  ...streets.map((z): [number, number, number, number] => [z <= 944 ? -354 : -308, z - 4, z <= 944 ? -70 : -116, z + 4]),
  ...avenues.map((x): [number, number, number, number] => [x - 4, x === CX ? 897 : 898, x + 4, x === CX ? 944 : 1028]),
  [-354, 822, -69, 830], [-354, 854, -69, 862],
  [-354, 824, -346, 943], [-78, 824, -70, 943], [-262, 858, -254, 902], [-170, 858, -162, 902],
];

export function addGraniteLanes(group: THREE.Group, map: THREE.Texture) {
  addTrails(group, map, [
    lane(5, [TRACK_X + 2, 712], [93, 713], [103, 711], [107, 708]),
    lane(6, [-350, 942], [-344, 968], [-333, 1004], [-320, 1020], [-302, 1028]),
    lane(5, [-304, 986], [-317, 992], [-337, 991]),
    lane(6, [-74, 942], [-87, 973], [-92, 1005], [-110, 1025], [-120, 1028]),
    lane(5, [-120, 986], [-101, 982], [-86, 981]),
    lane(6, [-305, 1027], [-281, 1049], [-244, 1063], [-210, 1055], [-160, 1066], [-136, 1056], [-119, 1026]),
    lane(4, [-212, 1028], [-213, 1043], [-210, 1057]),
    lane(4, [-304, 965], [-281, 966], [-258, 959]),
    lane(4, [-282, 946], [-276, 968], [-282, 986]),
    lane(5, [-338, 829], [-324, 812], [-284, 812], [-233, 821], [-211, 827]),
    { ...lane(1.9, ...HOME_PATH), overgrown: true },
  ]);
}

const storefronts = ['SADDLERY', 'TELEGRAPH', 'STATIONERS', 'GENERAL STORE', 'PRINT WORKS', 'APOTHECARY',
  'FLORIST', 'BOOKS', 'BANK & TRUST', 'HARDWARE', 'MINERS UNION', 'DRESSMAKER', 'MILLINERY', 'BARBER'];

// Bangunan sudut memiliki fasad samping. Halaman belakang terhubung gang servis.
function building(k: Kit, x: number, z: number, yaw: number, width: number, depth: number, floors: number, n: number) {
  const h = floors * 3.54 + 0.55;
  const wall = n % 3 === 0 ? 'brick' : walls[n % walls.length];
  const trim = n % 2 ? 'trim' : 'trimDark';
  k.withLocal(x, z, yaw, () => {
    k.box(wall, 0, 0, 0, width, h, depth);
    k.solid(0, 0, width, depth, 0, h);
    k.box('stone', 0, 0, 0, width + 0.2, 0.74, depth + 0.2);
    // Gedung berdempetan: lis tetangganya digeser beberapa milimeter supaya mukanya tidak berebut.
    const lift = (n % 7) * 0.006;
    for (const y of [3.48, h - 0.18]) k.box(trim, 0, y + lift, 0, width + 0.44, 0.32, depth + 0.44);
    k.withLocal(0, depth / 2, 0, () => {
      cornice(k, trim, width - 0.1, h - 0.6 + lift, 0, 0.42, 0.66);
      if (n % 4 !== 1) flatRoof(k, width - 0.06, depth - 0.5, h + 0.14 + lift, wall, { z0: -0.5, seed: n + width });
      else chimney(k, width * 0.31, h + 0.5, -depth * 0.75, 3.6, 0.8);
      // Ambang batu di atas jendela depan, dan pojok bersusun batu.
      for (let f = 1; f < floors; f++) for (const a of [-1, 0, 1]) k.box('stone', width * a * 0.314, f * 3.54 + 3.17, 0.05, 1.74, 0.2, 0.16, 0, 0);
      for (const s of [-1, 1]) for (let y = 0.8, i = 0; y < h - 0.9; y += 0.42, i++) k.box('stone', s * (width / 2 - 0.02 - (i % 2) * 0.08), y, 0, i % 2 ? 0.34 : 0.5, 0.36, 0.09, 0, 0);
    });
    if (n % 4 === 1) {
      k.gable(wall, 'roofDark', 0, 0, width, depth, h, 3.7, 0.2, true);
      k.win(0, h + 0.45, depth / 2, 1.42, 1.73);
    } else if (n % 4 === 2) {
      for (let i = 0; i < 3; i++) {
        const w = width * (1 - i * 0.27);
        k.box(wall, 0, h + i * 0.58, depth / 2 - 0.22, w, 0.66, 0.44);
        k.box(trim, 0, h + i * 0.58 + 0.54, depth / 2 - 0.22, w + 0.36, 0.16, 0.66);
      }
    } else {
      k.box(wall, 0, h, depth / 2 - 0.22, width, 0.84, 0.44);
      k.box(trim, 0, h + 0.84, depth / 2 - 0.22, width + 0.36, 0.21, 0.76);
      for (let i = -5; i <= 5; i++) k.box(trim, i * width / 11, h + 0.52, depth / 2, 0.26, 0.37, 0.46);
    }
    k.withLocal(0, depth / 2, 0, () => {
      k.door(0, 0.2, 0, 1.84, 2.4, true);
      for (const s of [-1, 1]) k.win(s * width * 0.307, 0.84, 0, width * 0.28, 1.82, true);
      if (n % 3 === 2) {
        for (const x of [-1, 1]) k.boxC('roofTin', x * width * 0.3, 3.17, 0.71, width * 0.33, 0.16, 1.64, 0.35);
      } else if (n % 3 === 1) {
        for (let i = -7; i <= 7; i++) k.boxC(i % 2 ? 'trim' : 'clothGreen', i * width / 16, 3.17, 1.07, width / 16, 0.13, 2.56, 0.23);
      } else k.boxC('cloth', 0, 3.17, 1.07, width - 0.56, 0.13, 2.56, 0.23);
      k.sign(storefronts[n % storefronts.length], 0, 4.08, 0.12, width - 1, 0.88, 'gold');
      for (let f = 1; f < floors; f++) {
        for (const a of [-1, 0, 1]) k.win(width * a * 0.314, f * 3.54 + 1.22, 0, 1.34, 1.84);
        if (n % 3 === 0) {
          const y = 3.54 * f + 0.97;
          k.box('deckDark', 0, y, 0.71, width, 0.14, 1.42);
          k.box('metal', 0, y + 0.93, 1.33, width, 0.08, 0.09);
          for (let i = -5; i <= 5; i++) k.box('metal', i * width / 10, y + 0.1, 1.33, 0.06, 0.87, 0.08, 0, 0);
        }
      }
    });
    for (const s of [-1, 1]) k.withLocal(s * width / 2, 0, s * π / 2, () => {
      for (let f = 0; f < floors; f++) for (const a of [-1, 1]) {
        k.win(a * depth / 4, 1.22 + f * 3.54, 0, 1.18, 1.7);
      }
    });
    k.withLocal(0, -depth / 2, π, () => {
      k.door(0, 0.21, 0, 1.31, 2.31);
      for (let f = 0; f < floors; f++) for (const s of [-1, 1]) k.win(s * 2.5, 1.23 + f * 3.54, 0, 1.18, 1.7);
      for (const s of [-1, 1]) downspout(k, s * (width / 2 - 0.35), 0.7, h - 0.3);
    });
  });
}

function civicCenter(k: Kit) {
  k.withLocal(CX, 965, 0, () => {
    k.walk('plaza', 0, 0, 84, 34, 0.15, 'curb');
    k.cyl('stone', 0, 0.15, 0, 5.5, 0.68, 24);
    k.cyl('water', 0, 0.82, 0, 5.1, 0.05, 24);
    k.cyl('stone', 0, 0.88, 0, 0.72, 1.6, 10, 0.51);
    k.cyl('stone', 0, 2.45, 0, 2.12, 0.31, 20, 2.32);
    k.cyl('water', 0, 2.75, 0, 2.16, 0.055, 20);
    k.cyl('stone', 0, 2.8, 0, 0.4, 1.2, 10);
    k.blob('brass', 0, 4.06, 0, 0.55, 1);
    k.solid(0, 0, 10.3, 10.3);
    for (const s of [-1, 1]) {
      for (const d of [-1, 1]) {
        lamp(k, s * 10, d * 10, 0.15);
        for (const x of [19, 29, 38]) {
          tree(k, x * s, 12 * d, 1.4, false, 0.5);
          k.box('deck', x * s, 0.56, 9 * d, 2.72, 0.13, 0.56);
          k.box('deck', x * s, 0.68, 9.26 * d, 2.72, 0.47, 0.11);
          for (const a of [-1, 1]) k.box('metal', x * s + a, 0.15, 9 * d, 0.11, 0.44, 0.4);
          k.solid(x * s, 9 * d, 2.72, 0.56);
        }
      }
      for (let i = 0; i < 4; i++) k.withLocal(0, 0, 0, () => stall(k, s * (17 + 6 * i), 3, π, i), 0.15);
    }
  });
  k.withLocal(CX, 1007, π, () => {
    k.walk('stone', 0, 0, 84, 34, 0.15, 'curb');
    k.box('brick', 0, 0, 0, 46, 12, 19);
    k.solid(0, 0, 46, 19, 0, 12);
    k.gable('brick', 'roofDark', 0, 0, 46, 19, 12, 3.5, 0.8, false);
    for (const s of [-1, 1]) {
      for (const y of [0.8, 5.8, 11.5]) k.box('stone', 0, y, s * 9.46, 46.58, 0.44, 0.65);
      for (let i = -6; i <= 6; i++) {
        if (s === 1 && !i) continue;
        k.withLocal(i * 3.5, s * 9.51, s > 0 ? 0 : π, () => {
          for (const y of [2.2, 7.15]) k.win(0, y, 0, 1.6, 2.76);
        });
      }
      for (const x of [29, 37]) for (const z of [-10, 0, 10]) tree(k, x * s, z, 1.6, false, 0);
    }
    for (let i = 0; i < 4; i++) k.walk('stone', 0, 12.7 - i * 0.26, 22.2 - i * 0.77, 7 - i * 0.52, 0.31 + i * 0.16, 'stair');
    for (const x of [-9, -5.4, -2.2, 2.2, 5.4, 9]) {
      k.cyl('trim', x, 0.74, 13.45, 0.55, 8.55, 12, 0.46);
      for (const y of [0.74, 8.85]) k.box('stone', x, y, 13.45, 1.41, 0.56, 1.41);
      k.solid(x, 13.45, 1.1, 1.1, 0, 9.4);
    }
    k.door(0, 0.78, 9.51, 3.67, 4.9, true);
    k.box('stone', 0, 9.33, 12, 21, 1.85, 6);
    k.sign('GRANITE COUNTY COURT', 0, 10.27, 15.05, 17, 1.43, 'gold');
    k.prism('trim', 0, 11.16, 12, 22.6, 3.41, 6.7);
    // Jam empat sisi menghadap jalan-jalan utama.
    k.box('brick', 0, 12, 0, 8, 13, 8);
    for (const y of [16, 23.4, 24.8]) k.box('stone', 0, y, 0, 9.27, 0.5, 9.27);
    for (let i = 0; i < 4; i++) k.withLocal(0, 0, i * π / 2, () => {
      k.cylC('brass', 0, 20, 4.1, 2.93, 0.3, π / 2, 0, 0, 24);
      k.cylC('paper', 0, 20, 4.28, 2.59, 0.19, π / 2, 0, 0, 24);
      for (let n = 0; n < 12; n++) {
        const a = n * π / 6;
        k.boxC('metal', Math.sin(a) * 2.18, 20 + Math.cos(a) * 2.18, 4.41, 0.13, 0.39, 0.08, 0, 0, -a);
      }
      k.boxC('metal', 0.81, 20.5, 4.5, 0.16, 2.1, 0.12, 0, 0, -1.01);
      k.boxC('metal', -0.54, 20.31, 4.5, 0.24, 1.49, 0.14, 0, 0, 1.02);
    });
    k.cone('roofDark', 0, 25.17, 0, 6.87, 9, 4, π / 4);
    k.cyl('brass', 0, 34, 0, 0.17, 2.47, 8);
    k.blob('brass', 0, 36.5, 0, 0.48, 1);
  });
}

function station(k: Kit) {
  k.withLocal(CX, GRANITE_Z, 0, () => {
    k.walk('deck', 0, 7.86, 76, 11.8, 0.36, 'boardwalk');
    for (const s of [-1, 1]) {
      k.withLocal(18 * s, 10, 0, () => {
        k.box('brick', 0, 0, 0, 24, 5.84, 7);
        k.solid(0, 0, 24, 7, 0, 6);
        k.gable('wallCream', 'roofDark', 0, 0, 24, 7, 5.84, 2.67, 0.57, false);
        for (const a of [-1, 1]) k.withLocal(0, 3.51 * a, a > 0 ? 0 : π, () => {
          k.door(0, 0.35, 0, 2.2, 2.77, true);
          for (const dx of [-9, -5, 5, 9]) k.win(dx, 1, 0, 2.05, 2.35);
          k.sign(s < 0 ? 'TICKETS' : 'EXPRESS PARCELS', 0, 4.98, 0.08, 10, 1.03, 'gold');
        });
      });
      for (let i = 0; i < 6; i++) {
        k.box('metal', s * (5 + i * 6), 0.36, 2.78, 0.18, 4.04, 0.18);
        k.solid(s * (5 + i * 6), 2.78, 0.22, 0.22);
      }
      k.withLocal(0, 10 + 3.6 * s, s > 0 ? 0 : π, () => k.sign('GRANITE CITY', 0, 5.25, 0, 12.45, 1.44, 'gold'));
    }
    k.box('roofTin', 0, 4.31, 4.21, 72, 0.19, 5.55);
    k.box('trimDark', 0, 4.53, 10, 12, 1.7, 7);
    k.prism('roofDark', 0, 6.12, 10, 14, 2.95, 8.22);
    for (let i = 0; i < 5; i++) crate(k, 32 + i * 1.22, 0.36, 11, 1);
  });
  for (const x of [-326, -235, -141]) {
    k.withLocal(x, GRANITE_Z - 16, 0, () => {
      k.walk('deckDark', 0, 1.35, 31.5, 10.71, 0.38);
      k.box('wallTan', 0, 0, 0, 27, 5.4, 8);
      k.solid(0, 0, 27, 8, 0, 6);
      k.gable('wallTan', 'roofTin', 0, 0, 27, 8, 5.4, 2.36, 0.69, false);
      for (const dx of [-9, 0, 9]) k.door(dx, 0.36, 4, 4, 3.8, true);
      for (let i = 0; i < 3; i++) crate(k, i * 1.2 + 4, 0.38, 5.6, 1.02);
    });
  }
  // Penumpukan kayu terbuka, lalu gudang distribusi di seberang stasiun.
  for (const x of [-283, -190, -98]) {
    k.walk('gravel', x, 867, 28, 9, 0.1);
    for (let i = 0; i < 6; i++) {
      const px = x - 11 + i * 3.7;
      if (x === -283) {
        for (let j = 0; j < 4; j++) k.box('deck', px, 0.1 + j * 0.36, 867, 2.9, 0.32, 6.45);
      } else {
        for (let j = 0; j <= (i * 97) % 3; j++) crate(k, px, 0.1 + j * 1.36, 866, 1.36);
        barrel(k, px, 0.1, 868);
      }
    }
  }
  for (const [x, w, h] of [[-320, 32, 7], [-242, 44, 12], [-183, 27, 8], [-117, 33, 6]]) {
    k.box('brick', x, 0, 842, w, h, 16);
    k.solid(x, 842, w, 16, 0, h);
    k.gable('wallTan', 'roofDark', x, 842, w, 16, h, 3, 0.57, false);
    for (let i = -3; i <= 3; i++) {
      k.win(x + i * w / 8, h - 2.4, 850.02, 2.6, 2, false);
      if (i % 3 === 0) k.door(x + i * w / 8, 0, 850, 2.7, 3.41, true);
    }
    if (h >= 8) {
      k.cyl('brick', x + 9, h, 840, 2.36, 16, 12, 1.28);
      k.cyl('stone', x + 9, 16 + h, 840, 1.57, 0.97, 12);
    }
  }
  for (const x of [-168, -160, -152, -144]) {
    k.cyl('wallGray', x, 0, 813, 3.7, 11, 14);
    k.cone('roofTin', x, 11, 813, 3.9, 3, 14);
    k.solid(x, 813, 7.4, 7.4, 0, 14);
  }
  barn(k, -287, 840, 0.16);
  barn(k, -249, 801, -0.09);
  for (let i = 0; i < 6; i++) {
    cottage(k, -324 + 13 * i, 800, 0.09 * i, 8 + i);
    tree(k, -319 + 13 * i, 805, 1.2, false, i / 6);
  }
  for (const [x, z] of [[-215, 807], [-194, 815], [-130, 804], [-94, 813], [-335, 810]]) tree(k, x, z, 1.6, true, 0);
}

function hotel(k: Kit) {
  k.withLocal(-235, 923, π / 2, () => {
    k.box('brick', 0, 0, -1, 28, 15.9, 22);
    k.solid(0, -1, 28, 22, 0, 16);
    k.gable('brick', 'roofDark', 0, -1, 28, 22, 15.9, 4, 0.52, false);
    for (const a of [-9, 0, 9]) chimney(k, a, 17.6, -6.5, 3.4, 0.95);
    for (const s of [-1, 1]) {
      k.withLocal(0, s * 11 - 1, s > 0 ? 0 : π, () => {
        for (let f = 0; f < 4; f++) {
          const y = f * 3.89;
          for (let i = -3; i <= 3; i++) {
            if (i || f > 0) k.win(i * 3.76, y + 1.13, 0, 1.75, 2.26);
          }
          k.box('stone', 0, y + 0.35, 0, 28.43, 0.42, 0.44);
          if (s < 0) continue;
          k.box('deckDark', 0, y + 3.85, 1.44, 28.08, 0.27, 3.21);
          for (let i = -12; i <= 12; i++) k.box('deck', i * 1.14, y + 3.73, 1.5, 0.12, 0.14, 2.9, 0, 0);
          if (f > 0) {
            k.box('trim', 0, y + 1.34, 2.8, 28, 0.1, 0.16);
            for (let i = -33; i <= 33; i++) k.box('metal', i * 0.42, y, 2.8, 0.06, 1.34, 0.07, 0, 0);
          }
        }
        k.door(0, 0.2, 0, 3.07, 3.1, true);
      });
      k.withLocal(s * 14, -1, s * π / 2, () => {
        for (let f = 0; f < 4; f++) for (let i = -2; i <= 2; i++)
          k.win(i * 3.84, 1.22 + f * 3.89, 0, 1.68, 2.25, false);
      });
    }
    for (const x of [-13.5, -9.65, -5.8, -1.95, 1.95, 5.8, 9.65, 13.5]) {
      k.cyl('trim', x, 0, 12.79, 0.2, 15.9, 8);
      k.solid(x, 12.79, 0.42, 0.42);
    }
    k.sign('GRANITE HOTEL', 0, 4.12, 13.23, 13, 1.54, 'gold');
    k.cyl('wallCream', -12, 0, 9.5, 4.22, 20.3, 8);
    k.solid(-12, 9.5, 7.6, 7.6, 0, 20.3);
    for (let i = 0; i < 8; i++) k.withLocal(-12, 9.5, (i + 0.5) * π / 4, () => {
      k.win(0, 16.72, 3.92, 1.48, 2.47);
      if (i < 2 || i === 7) for (const y of [1.33, 5.27, 9.21, 13.11]) {
        k.win(0, y, 3.94, 1.38, 2.14);
        k.box('stone', 0, y - 0.12, 4, 1.88, 0.16, 0.33);
      }
    });
    for (const y of [0.2, 4.23, 8.21, 12.07, 15.92, 20.1]) k.cyl('stone', -12, y, 9.5, 4.49, 0.27, 8);
    k.cone('roofDark', -12, 20.3, 9.5, 4.94, 7.64, 8);
    k.cyl('brass', -12, 27.8, 9.5, 0.09, 1.85);
    k.blob('brass', -12, 29.56, 9.5, 0.37, 1);
  });
}

function theatre(k: Kit) {
  k.withLocal(-143, 965, -π / 2, () => {
    k.box('brick', 0, 0, -1, 24, 11, 24);
    k.solid(0, -1, 24, 24, 0, 12);
    k.gable('brick', 'roofTin', 0, -1, 24, 24, 11, 3.61, 0.37, true);
    k.box('plaster', 0, 0, 11, 25, 13.46, 1.17);
    k.prism('stone', 0, 13.45, 11, 26.2, 3.33, 1.85);
    for (const a of [-1, 0, 1]) k.door(4.5 * a, 0.2, 11.62, 3.2, 3.4, true);
    for (let a = -3; a <= 3; a++) k.win(3.12 * a, 7.74, 11.61, 1.64, 3.33);
    for (const x of [-11.52, -8.12, 8.12, 11.52]) k.cyl('stone', x, 0, 12, 0.59, 12.75, 10);
    k.box('stone', 0, 12.56, 11, 26.3, 0.72, 3.48);
    k.box('trimDark', 0, 4.25, 13.76, 16.7, 0.41, 5.27);
    k.box('wallRed', 0, 4.43, 16.23, 16.58, 2.16, 0.36);
    k.sign('GRAND THEATRE', 0, 5.48, 16.45, 14.3, 1.56, 'gold');
    for (const y of [4.49, 6.52]) for (let i = -14; i <= 14; i++)
      k.blob('goodsYellow', 0.56 * i, y, 16.49, 0.1, 1);
    for (const s of [-1, 1]) k.withLocal(12 * s, 0, s * π / 2, () => {
      for (let j = -2; j <= 2; j++) k.win(j * 4, 3.74, 0, 1.82, 4.34, false);
    });
  });
}

function parkAndChapel(k: Kit) {
  k.withLocal(-281, 1006, π, () => {
    k.box('wallWhite', 0, 0, 0, 14, 7.9, 22);
    k.solid(0, 0, 14, 22, 0, 10);
    k.gable('wallWhite', 'roofDark', 0, 0, 14, 22, 7.9, 5.8, 0.72, true);
    k.box('wallWhite', 0, 0, 10, 5.3, 15.68, 6);
    k.solid(0, 10, 5.3, 6, 0, 16);
    k.door(0, 0, 13.01, 2.84, 3.5, true);
    k.win(0, 6, 13.01, 1.42, 3.48);
    for (let i = 0; i < 4; i++) k.withLocal(0, 10, i * π / 2, () => {
      k.box('void', 0, 12.4, i % 2 ? 2.66 : 3.01, 2.45, 2.4, 0.08);
    });
    k.cone('roofDark', 0, 15.68, 10, 4.88, 11.5, 4, π / 4);
    for (const s of [-1, 1]) k.withLocal(s * 7, 0, s * π / 2, () => {
      for (const x of [-8, -4, 0, 4, 8]) k.win(x, 2, 0, 1.47, 4.2);
    });
  });
  // Kios musik di samping persimpangan setapak.
  k.cyl('deck', -290, 0, 975, 5.4, 0.65, 8);
  k.solid(-290, 975, 9.8, 9.8);
  k.cone('roof', -290, 5.24, 975, 6.1, 3.2, 8);
  for (let i = 0; i < 8; i++) {
    const a = i * π / 4;
    k.cyl('trim', -290 + 5 * Math.cos(a), 0.6, 975 + 5 * Math.sin(a), 0.14, 4.68);
  }
  for (const [x, z] of [[-296, 954], [-288, 956], [-272, 953], [-265, 974], [-270, 967], [-272, 978], [-300, 975]]) {
    tree(k, x, z, 1.9, false, Math.sin(x) ** 2);
    bush(k, x + 1, 0, z, 1.1);
  }
  for (const x of [-294, -286, -267]) {
    k.box('deckDark', x, 0.48, 961, 3.1, 0.14, 0.75);
    k.box('deck', x, 0.68, 960.65, 3.1, 0.49, 0.11);
    for (const a of [-1, 1]) k.box('post', x + a * 1.28, 0, 961, 0.15, 0.56, 0.44);
    k.solid(x, 961, 3.1, 0.83);
  }
}

export function buildGraniteCity(k: Kit) {
  k.setFrame(0, 0, 0);
  const rnd = mulberry32(8024);
  k.terrain.districts.push({
    x0: -385, z0: 695, x1: 240, z1: 1100, floor: 0, link: { x: TRACK_X - 2.7, z: 700 },
    accepts: (_x, z) => z >= 700,
  });
  station(k);
  civicCenter(k);
  parkAndChapel(k);
  let lot = 0;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    if (j && i !== 3) continue;
    const x = avenues[i] + 23, z = streets[j] + 21;
    k.walk('stone', x, z, 38, 34, 0.18, 'curb');
    if (j === 0 && i === 1) hotel(k);
    else if (j === 1) theatre(k);
    else {
      // Lebar dan jarak antarfasad mengikuti ukuran tiap persil.
      const boulevard = i === 2;
      for (const side of [-1, 1]) {
        const widths = boulevard ? [8.6, 11.2, 9.3] : (i + j + side + 3) % 3 === 0 ? [15, 17] : [11, 9, 12.5];
        let edge = boulevard ? -15 : -17;
        for (const w of widths) {
          const yaw = boulevard ? side * π / 2 : side < 0 ? π : 0;
          const height = (boulevard ? 3 : 2) + Math.floor(rnd() * (j === 2 ? 2 : 3));
          const along = edge + w * 0.5;
          const off = side * ((boulevard ? 9.7 : 8.5) + rnd() * 0.66);
          building(k, x + (boulevard ? off : along), z + (boulevard ? along : off),
            yaw, w, (boulevard ? 12 : 9.6) + rnd() * 1.95, height, lot++);
          edge += w + 0.35;
        }
      }
    }
    for (const s of [-1, 1]) lamp(k, x + 17.91 * s, z - 15.44, 0.18);
  }
  k.walk('stone', -97, 914, 38, 16, 0.18, 'curb');
  building(k, -106, 914, π, 14, 12, 3, 10);
  building(k, -88, 914, π, 15, 12, 2, 12);
  // Rumah pekerja, sekolah, dan halaman di sepanjang jalan luar.
  const lots = [
    [-339, 918, 0.08], [-324, 917, 0.3], [-318, 932, 0.1], [-337, 934, 0.14],
    [-108, 930, 0.25], [-94, 931, 0.04], [-83, 932, -0.12],
    [-355, 967, 1.27], [-333, 964, -1.39], [-322, 978, -1.76], [-346, 995, 1.13],
    [-318, 1004, -1.76], [-331, 1021, 2.31], [-312, 1041, 2.22],
    [-79, 978, -1.61], [-102, 967, 1.8], [-78, 1001, -1.45], [-107, 1000, 1.59], [-97, 1026, -2.46],
    [-292, 1057, 2.14], [-271, 1041, -0.32], [-264, 1068, 2.97], [-240, 1050, 0.14],
    [-226, 1070, -2.91], [-196, 1043, 0.04], [-183, 1073, 3.04], [-164, 1051, -0.18],
    [-142, 1072, -2.8], [-122, 1055, -2.1],
  ];
  lots.forEach(([x, z, yaw], i) => {
    cottage(k, x, z, yaw, i + 1, i === 2 ? 'SCHOOL' : i === 5 ? 'LAUNDRY' : undefined);
    if (i % 2) k.withLocal(x, z, yaw, () => fence(k, -5.3, -6, 5.3, -6));
  });
  for (const [x, z] of [[-322, 959], [-335, 979], [-344, 1008], [-309, 1017], [-93, 952], [-112, 973],
    [-103, 1016], [-90, 1011], [-286, 1067], [-255, 1043], [-231, 1044], [-205, 1071], [-154, 1040], [-139, 1040]]) {
    tree(k, x, z, 1.72, false, rnd());
  }
  // Kebun, pohon peneduh dan pagar memperjelas batas belakang tiap halaman.
  for (const [x, z, yaw] of lots) k.withLocal(x, z, yaw, () => {
    const side = x % 2 ? -1 : 1;
    for (let j = -2; j <= 2; j++) bush(k, side * 5.7, 0, 1.1 * j, 0.65 + rnd() * 0.39);
    if (z > 1030 || x < -345) {
      fence(k, side * 6.2, -5.5, side * 6.2, 4.6);
      k.box('soil', 0, -0.05, -6.8, 7, 0.08, 3.2);
      for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) k.plant('greens', i, 0, -6.8 + j * 0.62, 0.42, i * 5 + j);
    }
  });
  for (const x of [-258, -166]) k.walk('deck', x, 879, 8, 10, 0.22, 'step');
  for (const x of [-342, -306, -232, -179, -124, -91]) {
    wagon(k, x, 899, π / 2);
    lamp(k, x, 897, 0);
  }
  for (const z of [909, 918, 928, 938]) for (const s of [-1, 1]) lamp(k, CX + s * 4.41, z, 0.18);
  cottage(k, TRACK_X + 17, 703, 0, 1, 'PASS LODGE');
  hitchRail(k, TRACK_X + 7, 706, 4.2);
  wagon(k, TRACK_X + 14, 716.5, π / 2);
  // Sabuk pepohonan dan kebun di antara kota, kaki gunung dan jalur.
  for (let i = 0; i < 1350; i++) {
    const x = -428 + rnd() * 653, z = 465 + rnd() * 645;
    if (x > -368 && x < -60 && z > 795 && z < 1083) continue;
    if (railDistance(x, z) < 8 || (z < 727 && Math.abs(x - TRACK_X) < 32)) continue;
    const y = k.groundAt(x, z);
    // Hindari juga jalur terowongan yang secara fisik berada di bawah puncak.
    if (y > 0.04 || (z < 695 && z >= 468) || k.groundAt(x + 2, z) > 0.28 || k.groundAt(x - 2, z) > 0.28) continue;
    const size = 1 + 1.2 * rnd(), pick = rnd();
    // Lubang runtuhan di hutan timur (karstLinks.ts) dan halaman rumah di selatannya.
    if (SKY.inside(x, z, 4) || atHome(x, z)) continue;
    k.atLevel(y, () => tree(k, x, z, size, true, pick));
  }
}
