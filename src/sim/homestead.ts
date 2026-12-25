/** Rumah sendirian di hutan balik Granite Pass, setengah hari jalan kaki dari Sky Hole: kebun bunga, ayunan, sumur, dan jemuran.
 *  Mukanya menghadap utara, ke arah orang yang pulang lewat hutan. */
import type { PlantKind } from '../assets/plants';
import type { Kit, MatKey } from './kit';
import { mulberry32 } from './mathx';
import { barrel, bush, tree } from './props';

export const HOME = { x: 150, z: 1046, x0: 126, z0: 1002, x1: 174, z1: 1066 };
/** Jalan setapak dari pagar sampai hilang di hutan. */
export const HOME_PATH: [number, number][] = [[150, 1040.6], [149.4, 1032], [151.5, 1020], [148, 1006], [152, 988], [157, 968], [152, 946], [146, 922]];
/** Pohon acak hutan tidak tumbuh di halaman. */
export const atHome = (x: number, z: number) => x > HOME.x0 && x < HOME.x1 && z > HOME.z0 && z < HOME.z1;

type House = (kit: Kit, w: number, d: number, wall: MatKey, roof: MatKey, ridge: boolean, seed: number) => void;

export function buildHomestead(k: Kit, house: House) {
  const rnd = mulberry32(1887), π = Math.PI;
  // Sumbu lokal: +z = ke luar pintu (utara), +x = barat.
  k.setFrame(HOME.x, HOME.z, π);
  house(k, 8, 8, 'wallWhite', 'roofDark', true, 1);

  // Kebun bunga di kedua sisi jalan masuk. Rapat di dekat pagar, makin jarang ke arah hutan.
  const kinds: PlantKind[] = ['poppy', 'daisy', 'susan', 'cornflower'];
  for (let i = 0; i < 420; i++) {
    const t = rnd() ** 1.35, z = 5.9 + t * 30, side = rnd() < 0.5 ? -1 : 1, x = side * (1.7 + rnd() ** 0.8 * (10.5 + 3 * t));
    // Tiap jenis bergerombol, jadi dari jauh kelihatan bercak merah, putih, kuning, dan biru.
    const patch = Math.sin(x * 0.42 + 1.3) + Math.sin(z * 0.37 + x * 0.21), kind = kinds[Math.min(3, Math.max(0, Math.floor((patch + 2) * 0.99 + (rnd() - 0.5) * 0.7)))];
    k.plant(kind, x, -0.02, z, 0.34 + rnd() * 0.24, i * 3.7);
  }
  for (const [x, z] of [[-5.1, 5.5], [-3.4, 5.6], [3.3, 5.6], [5.2, 5.5], [-1.5, 4.4], [1.5, 4.4]]) for (let i = 0; i < 4; i++) k.plant(kinds[i], x + rnd() - 0.5, 0, z + rnd() * 0.5, 0.4 + rnd() * 0.12, x * 3 + i);

  // Ayunan: dua kaki segitiga, balok, tali, dan papan duduk.
  k.withLocal(-9.4, 1.6, 0.35, () => {
    for (const s of [-1, 1]) {
      for (const f of [-1, 1]) k.boxC('post', s * 1.5, 1.28, f * 0.62, 0.11, 2.72, 0.11, f * 0.45, 0, 0);
      k.box('post', s * 1.5, 1.05, 0, 0.08, 0.08, 0.98);
      k.solid(s * 1.5, 0, 0.2, 1.6);
    }
    k.box('post', 0, 2.44, 0, 3.4, 0.13, 0.13);
    for (const s of [-1, 1]) k.cyl('hay', s * 0.3, 0.52, 0.02, 0.016, 1.95, 6);
    k.box('deck', 0, 0.47, 0.02, 0.78, 0.05, 0.26);
  });

  // Sumur beratap di sisi lain, dengan ember di bibirnya.
  k.withLocal(9.2, 2.6, -0.2, () => {
    k.lathe('stone', 0, 0, 0, [[0.92, 0], [0.92, 0.78], [0.66, 0.78], [0.66, 0.1]], 28);
    k.disc('water', 0, 0.36, 0, 0.66);
    for (const s of [-1, 1]) k.box('post', s * 0.82, 0.3, 0, 0.12, 2.0, 0.12);
    k.cylC('post', 0, 1.72, 0, 0.07, 1.7, 0, 0, π / 2, 10);
    k.cyl('hay', 0.05, 0.95, 0, 0.016, 0.76, 6);
    k.gable('deckDark', 'roof', 0, 0, 1.9, 1.5, 2.25, 0.62, 0.14, false);
    k.cyl('deckDark', 0.62, 0.78, 0.45, 0.13, 0.26, 12, 0.16);
    k.solid(0, 0, 1.9, 1.9);
  });

  // Jemuran di samping rumah.
  k.withLocal(8.3, -4.6, 0, () => {
    for (const s of [-1, 1]) {
      k.box('post', 0, 0, s * 2.4, 0.1, 2.05, 0.1);
      k.box('post', 0, 1.92, s * 2.4, 0.8, 0.08, 0.08);
      k.solid(0, s * 2.4, 0.2, 0.2);
    }
    k.tube('hay', [[0, 1.96, -2.4], [0, 1.84, 0], [0, 1.96, 2.4]], 0.012, 12, 5);
    for (const [z, w, h, mat] of [[-1.7, 0.8, 1.0, 'trim'], [-0.7, 0.55, 0.62, 'cloth'], [0.12, 0.8, 0.95, 'trim'], [1.02, 0.42, 0.55, 'goodsYellow'], [1.66, 0.5, 0.7, 'goodsBlue']] as Array<[number, number, number, MatKey]>)
      k.box(mat, 0, 1.86 - h, z, 0.025, h, w);
  });

  // Kebun sayur, tumpukan kayu, dan tong air hujan.
  k.box('soil', -8.6, -0.05, -5.4, 4.4, 0.1, 5.2);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 8; j++) k.plant('greens', -10.3 + i * 0.86, 0.03, -7.6 + j * 0.62, 0.34 + rnd() * 0.12, i * 11 + j);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - row; i++) k.plant('log', 5.4, 0.02 + row * 0.24, -7.6 + i * 0.3 + row * 0.15, 0.28, i * 7 + row, { yaw: 0, long: 0.7 });
  k.solid(5.4, -6.8, 1.6, 2.1, 0, 0, [0, 0.9]);
  barrel(k, -4.5, 0, -0.9);

  // Cemara di belakang rumah dan dua aspen di ujung kebun bunga.
  for (const [x, z, size, pine] of [[-9.5, -13, 1.5, 1], [-4.5, -15.5, 1.75, 1], [1.5, -13.8, 1.4, 1], [6.5, -15.2, 1.8, 1], [12.5, -12, 1.55, 1], [-15, -8, 1.6, 1], [16.5, -5, 1.5, 1], [-15.5, 6, 1.35, 1], [-13.5, 22, 1.2, 0], [13.8, 24, 1.25, 0], [17, 12, 1.4, 1]]) tree(k, x, z, size, !!pine, rnd());
  for (let i = 0; i < 18; i++) bush(k, (rnd() < 0.5 ? -1 : 1) * (12 + rnd() * 6), 0, -12 + rnd() * 40, 0.4 + rnd() * 0.6);
  k.setFrame(0, 0, 0);
}
