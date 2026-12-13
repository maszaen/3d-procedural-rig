/** Permukiman sepanjang jalur selatan. Willow Bend tumbuh di jalan turun,
 * Granite City tumbuh dari emplasemen barang dan alun-alun pengadilan. */
import { Kit, type MatKey } from './kit';
import { mulberry32 } from './mathx';
import { FLOOR } from './gorge';
import { GRANITE_Z, TRACK_X, TURN_R, TURN_Z } from './railway';
import { lamp, wagon, tree, crate, barrel, hitchRail, trough } from './props';

const walls: MatKey[] = ['wallRed', 'wallCream', 'wallGreen', 'wallBlue', 'wallMustard', 'wallWhite', 'wallTan'];
const roofs: MatKey[] = ['roofDark', 'roof', 'roofTin'];
const π = Math.PI;

function cottage(k: Kit, x: number, z: number, yaw: number, n: number, sign?: string) {
  const w = 7 + n % 3, d = 8, h = sign && n % 2 ? 6.4 : 3.4;
  const wall = walls[n % walls.length];
  k.withLocal(x, z, yaw, () => {
    k.box(wall, 0, 0, 0, w, h, d);
    k.solid(0, 0, w, d, 0, h);
    k.box('rockDark', 0, 0, 0, w + 0.18, 0.36, d + 0.18);
    k.gable(wall, roofs[n % 3], 0, 0, w, d, h, 1.85, 0.48, n % 3 !== 0);
    k.box('brick', w * 0.24, h, -2, 0.66, 2.56, 0.78);
    k.box('trim', w * 0.24, h + 2.5, -2, 0.8, 0.22, 0.9);
    k.door(0, 0.1, 4, 1.34, 2.23);
    k.boxC('deckDark', 0, 2.89, 5, w + 0.32, 0.15, 2.35, 0.14);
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
      k.sign(sign, 0, 3.57, 4.22, w * 0.93, 0.86, 'gold');
    }
  });
}

function stall(k: Kit, x: number, z: number, yaw: number, n: number) {
  const stock: MatKey[] = ['goodsYellow', 'goodsRed', 'crop', 'hay'];
  k.withLocal(x, z, yaw, () => {
    k.box('deckDark', 0, 0, 0, 3.48, 0.91, 1.25);
    k.solid(0, -0.17, 3.6, 1.74);
    for (const s of [-1, 1]) k.box('post', s * 1.62, 0, -0.8, 0.13, 2.58, 0.13);
    for (let i = -4; i <= 4; i++) {
      const cloth = i % 2 ? 'trim' : n % 2 ? 'cloth' : 'clothGreen';
      k.boxC(cloth, i * 0.46, 2.57, -0.15, 0.46, 0.11, 2.66, 0.18, 0, 0, 0);
      k.box(cloth, i * 0.46, 2.08, 1.12, 0.46, 0.28, 0.11, 0, 0);
      for (let j = 0; j < 3; j++) k.blob(stock[(j + n) % 4], i * 0.35, 1, (j - 1) * 0.34, 0.2, 0.84, 0);
    }
  });
}

export function buildWillow(k: Kit) {
  k.setFrame(0, 0, 0);
  const rnd = mulberry32(7203);
  k.atLevel(FLOOR, () => k.withLocal(0, 0, 0, () => {
    // Semua objek di sini bertumpu di dasar lembah.
    for (const z of [176, 206, 236])
      k.box('soil', z === 206 ? -3 : 0, -0.06, z, z === 206 ? 126 : 105, 0.09, z === 206 ? 8 : 5, 0, 0);
    for (const x of [-34, 0, 34]) k.box('soil', x, -0.04, 214, 5, 0.09, 83, 0, 0);
    const shops = ['FEED & SEED', 'BAKERY', 'WILLOW INN', 'COBBLER', 'POST', 'GROCER', 'DOCTOR', 'TAILOR'];
    let n = 0;
    for (const s of [-1, 1]) {
      for (const x of [-53, -42, -24, -12, 12, 24, 42, 53]) {
        const shop = Math.abs(x) < 30;
        cottage(k, x, 206 + s * (shop ? 14 : 12), s < 0 ? 0 : π, ++n, shop ? shops.shift() : undefined);
        if (!shop) hitchRail(k, x, 206 + s * 4.8, 3.7);
      }
      for (const x of [-50, -25, -11, 11, 25, 49]) {
        cottage(k, x, 206 + s * (40 + rnd() * 3), s < 0 ? 0 : π, ++n);
        k.withLocal(x, 206 + s * 50, 0, () => {
          k.box('soil', 0, -0.04, 0, 8, 0.08, 4);
          for (let i = 0; i < 6; i++) k.box(i % 2 ? 'crop' : 'hay', i * 1.2 - 3, 0, 0, 0.62, 0.32, 3.76);
        });
      }
      for (const x of [-25, -18, -11, 11, 18, 25]) stall(k, x, 206 + s * 5.6, s < 0 ? 0 : π, ++n);
      for (const x of [-29, -6, 6, 29]) lamp(k, x, 206 + s * 4.5, 0);
      wagon(k, s * 41, 206 + s * 5.3, s * π / 2);
      trough(k, s * 50, 206 + s * 6.65);
      barrel(k, s * 31, 0, 200);
    }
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
  for (const z of [164, 188, 220, 247, 262]) for (const x of [-61, -33, -5, 32, 61]) {
    if (z === 262 && x === -5) continue;
    const px = x + rnd() * 1.8;
    if (Math.abs(Math.abs(px) - 34) < 3.5 && z < 258) continue;
    k.atLevel(FLOOR, () => tree(k, px, z, 1.2 + rnd() * 0.8, z === 164, rnd()));
  }
}

const CX = -212;
const streets = [902, 944, 986, 1028, 1070];
const avenues = [-350, -304, -258, CX, -166, -120, -74];
export const GRANITE_ROADS: Array<[number, number, number, number]> = [
  ...streets.map((z): [number, number, number, number] => [-354, z - 4, -70, z + 4]),
  ...avenues.map((x): [number, number, number, number] => [x - 4, x === CX ? 897 : 898, x + 4, x === CX ? 944 : 1070]),
  [-354, 822, -69, 830], [-354, 854, -69, 862],
  [-354, 824, -346, 900], [-78, 824, -70, 900], [-262, 858, -254, 902], [-170, 858, -162, 902],
  [-216, 1028, -208, 1070],
];

const storefronts = ['SADDLERY', 'TELEGRAPH', 'STATIONERS', 'GENERAL STORE', 'PRINT WORKS', 'APOTHECARY',
  'GRANITE HOTEL', 'BOOKS', 'BANK & TRUST', 'HARDWARE', 'MINERS UNION', 'DRESSMAKER', 'GRAND THEATRE', 'BARBER'];

// Bangunan sudut memiliki fasad samping. Halaman belakang terhubung gang servis.
function building(k: Kit, x: number, z: number, yaw: number, width: number, depth: number, floors: number, n: number) {
  const h = floors * 3.54 + 0.55;
  const wall = n % 3 === 0 ? 'brick' : walls[n % walls.length];
  const trim = n % 2 ? 'trim' : 'trimDark';
  k.withLocal(x, z, yaw, () => {
    k.box(wall, 0, 0, 0, width, h, depth);
    k.solid(0, 0, width, depth, 0, h);
    k.box('stone', 0, 0, 0, width + 0.2, 0.74, depth + 0.2);
    for (const y of [3.48, h - 0.18]) k.box(trim, 0, y, 0, width + 0.44, 0.32, depth + 0.44);
    k.box('roofDark', 0, h, 0, width, 0.14, depth);
    k.box('brick', width * 0.31, h, -depth * 0.25, 0.94, 1.56, 1.17);
    k.box(wall, 0, h, depth / 2 - 0.22, width, 0.84, 0.44);
    k.box(trim, 0, h + 0.84, depth / 2 - 0.22, width + 0.36, 0.21, 0.76);
    k.withLocal(0, depth / 2, 0, () => {
      k.door(0, 0.2, 0, 1.84, 2.4, true);
      for (const s of [-1, 1]) k.win(s * width * 0.307, 0.84, 0, width * 0.28, 1.82, true);
      k.boxC(n % 2 ? 'cloth' : 'clothGreen', 0, 3.17, 1.07, width - 0.56, 0.13, 2.56, 0.23);
      k.sign(storefronts[n % storefronts.length], 0, 4.08, 0.12, width - 1, 0.88, 'gold');
      for (let f = 1; f < floors; f++) {
        for (const a of [-1, 0, 1]) k.win(width * a * 0.314, f * 3.54 + 1.22, 0, 1.34, 1.84);
        if (n % 3 === 0) {
          const y = 3.54 * f + 0.97;
          k.box('deckDark', 0, y, 0.71, width, 0.14, 1.42);
          k.box('metal', 0, y + 0.93, 1.33, width, 0.08, 0.09);
          for (let i = -5; i <= 5; i++) k.box('metal', i * width / 10, y, 1.33, 0.06, 0.97, 0.08, 0, 0);
        }
      }
    });
    for (const s of [-1, 1]) k.withLocal(s * width / 2, 0, s * π / 2, () => {
      for (let f = 0; f < floors; f++) for (const a of [-1, 1]) {
        k.box('glass', a * depth / 4, 1.19 + f * 3.54, 0, 1.22, 1.71, 0.07, 0, 0);
        k.box('stone', a * depth / 4, 1.08 + f * 3.54, 0, 1.54, 0.14, 0.24, 0, 0);
      }
    });
    k.withLocal(0, -depth / 2, π, () => {
      k.door(0, 0.21, 0, 1.31, 2.31);
      for (let f = 1; f < floors; f++) for (const s of [-1, 1])
        k.box('glass', s * 2.5, 1.23 + f * 3.54, 0, 1.24, 1.74, 0.05, 0, 0);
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
  for (const x of [-326, -283, -235, -189, -141, -97]) {
    k.withLocal(x, GRANITE_Z - 16, 0, () => {
      k.walk('deckDark', 0, 1.35, 31.5, 10.71, 0.38);
      k.box('wallTan', 0, 0, 0, 27, 5.4, 8);
      k.solid(0, 0, 27, 8, 0, 6);
      k.gable('wallTan', 'roofTin', 0, 0, 27, 8, 5.4, 2.36, 0.69, false);
      for (const dx of [-9, 0, 9]) k.door(dx, 0.36, 4, 4, 3.8, true);
      for (let i = 0; i < 3; i++) crate(k, i * 1.2 + 4, 0.38, 5.6, 1.02);
    });
  }
  // Pabrik, cerobong & barisan silo di sisi bongkar muat.
  for (let i = 0; i < 5; i++) {
    const x = -326 + i * 56;
    k.box('brick', x, 0, 842, 35, 7.65, 16);
    k.solid(x, 842, 35, 16, 0, 8);
    k.gable('wallTan', 'roofDark', x, 842, 35, 16, 7.65, 3, 0.57, false);
    for (let w = -4; w <= 4; w++) {
      k.win(x + w * 3.75, 4, 850.02, 2.6, 2.5, false);
      if (w % 3 === 0) k.door(x + w * 3.75, 0, 850, 2.7, 3.6, true);
    }
    k.cyl('brick', x + 12, 7.65, 840, 2.36, 13 + i, 12, 1.28);
    k.cyl('stone', x + 12, 20.65 + i, 840, 1.57, 0.97, 12);
    for (const dx of [-8, 0, 8]) {
      k.cyl('wallGray', x + dx, 0, 813, 3.7, 11, 14);
      k.cone('roofTin', x + dx, 11, 813, 3.9, 3, 14);
      k.solid(x + dx, 813, 7.4, 7.4, 0, 14);
    }
  }
}

export function buildGraniteCity(k: Kit) {
  k.setFrame(0, 0, 0);
  const rnd = mulberry32(8024);
  k.terrain.districts.push({
    x0: -385, z0: 695, x1: 180, z1: 1100, floor: 0, link: { x: TRACK_X - 2.7, z: 700 },
    accepts: (_x, z) => z >= 700,
  });
  station(k);
  civicCenter(k);
  let lot = 0;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
    if ((j === 1 || j === 2) && (i === 2 || i === 3)) continue;
    const x = avenues[i] + 23, z = streets[j] + 21;
    if (j === 3 || (i === 0 && j !== 0)) {
      for (const s of [-1, 1]) for (const a of [-1, 1]) {
        cottage(k, x + 8.4 * s, z + a * 7.84, a < 0 ? π : 0, ++lot);
        tree(k, x + 15 * s, z + a * 12, 0.9 + rnd() * 0.65, false, rnd());
      }
      k.box('soil', x, 0, z, 3.15, 0.03, 34);
    } else {
      k.walk('stone', x, z, 38, 34, 0.18, 'curb');
      const boulevard = j === 0 && (i === 2 || i === 3);
      for (const side of [-1, 1]) for (const a of [-1, 0, 1]) {
        const yaw = boulevard ? side * π / 2 : side < 0 ? π : 0;
        const height = (boulevard ? 4 : 2) + Math.floor(rnd() * 3);
        const b = boulevard ? 9.61 : 11.25;
        building(k, x + (boulevard ? side * 9.5 : a * b), z + (boulevard ? a * b : side * 8.52),
          yaw, b - 0.59, boulevard ? 13.5 : 11.2, height, ++lot);
      }
      for (const s of [-1, 1]) lamp(k, x + 17.91 * s, z - 15.44, 0.18);
    }
  }
  for (const x of [-258, -166]) k.walk('deck', x, 879, 8, 10, 0.22, 'step');
  for (const x of [-342, -306, -232, -179, -124, -91]) {
    wagon(k, x, 899, π / 2);
    lamp(k, x, 897, 0);
  }
  for (const z of [909, 918, 928, 938]) for (const s of [-1, 1]) lamp(k, CX + s * 4.41, z, 0.18);
  // Jalan pos mengikuti sisi luar tikungan lalu masuk jalan depan stasiun.
  for (let i = 0; i < 65; i++) {
    const a = (i + 0.5) * π / 130;
    k.box('soil', TRACK_X - TURN_R + 174 * Math.cos(a), 0, TURN_Z + 174 * Math.sin(a),
      4.52, 0.072 + (i % 2) * 0.003, 6.6, -π / 2 - a, 0);
  }
  k.box('soil', TRACK_X + 20, 0, 720, 6.6, 0.04, 16);
  k.box('soil', TRACK_X + 10, 0, 712, 22, 0.04, 6.6);
  cottage(k, TRACK_X + 17, 703, 0, 1, 'PASS LODGE');
  hitchRail(k, TRACK_X + 7, 706, 4.2);
  wagon(k, TRACK_X + 14, 716.5, π / 2);
  // Sabuk pepohonan dan kebun di antara kota, kaki gunung dan jalur.
  for (let i = 0; i < 1350; i++) {
    const x = -428 + rnd() * 653, z = 465 + rnd() * 645;
    if (x > -368 && x < -60 && z > 795 && z < 1083) continue;
    if (z < 727 && Math.abs(x - TRACK_X) < 32) continue;
    if (z >= TURN_Z && x > TRACK_X - TURN_R && Math.abs(Math.hypot(x - TRACK_X + TURN_R, z - TURN_Z) - TURN_R - 9) < 24) continue;
    if (x <= TRACK_X - TURN_R && Math.abs(z - GRANITE_Z) < 28) continue;
    const y = k.groundAt(x, z);
    if (y > 66 || Math.abs(k.groundAt(x + 1, z) - y) > 0.69) continue;
    k.atLevel(y, () => tree(k, x, z, 1 + 1.2 * rnd(), true, rnd()));
  }
}
