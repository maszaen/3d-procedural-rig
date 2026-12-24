/**
 * belleRive.ts — Port Belle Rive: kota pelabuhan sungai bergaya Selatan 1890-an di ujung timur Gurun Luas.
 * Desain orisinal: grid 4×7 blok, ruko bata & stucco pastel berbalkon besi tempa/galeri bertiang besi,
 * Katedral + Alun-alun berpatung & air mancur, Balai Kota neoklasik berkubah, Hotel 5 lantai beratap mansard,
 * Emporium dengan menara sudut berkubah, Pasar Tepi Sungai, gudang bata bercerobong, perumahan, taman ber-bandstand,
 * boulevard dengan rel & trem + kabel atas, tiang telegraf, lampu jalan, gapura kota, dermaga & kapal uap.
 *
 * Konvensi bangunan: muka di z = 0 lokal menghadap +z, badan ke −z (sama dengan `house`).
 */
import { Kit, MatKey } from './kit';
import { mulberry32 } from './mathx';
import { cornice, flatRoof, sideWalls } from './facade';
import { barrel, crate, lamp, steamboat, tree, produce } from './props';

type Rect = [number, number, number, number];

export const BELLE = {
  x0: 900,
  x1: 1128,
  z0: -195,
  z1: 155,
  riverX: 1140,
  blvdZ: 22.5,
} as const;

const SW = 0.15; // tinggi trotoar / alas blok
const INSET = 3.2; // lebar trotoar
const FH = 3.6; // tinggi satu lantai

/** Jalan utara-selatan [x pusat, setengah lebar] & avenue barat-timur [z pusat, setengah lebar]. */
const NS: Array<[number, number]> = [
  [905, 5],
  [960, 5],
  [1015, 5],
  [1070, 5],
];
const LEVEE: [number, number] = [1112, 1128];
const EW: Array<[number, number]> = [
  [-150, 5],
  [-95, 5],
  [-40, 5],
  [BELLE.blvdZ, 8],
  [75, 5],
  [125, 5],
];

const BX: Array<[number, number]> = [
  [910, 955],
  [965, 1010],
  [1020, 1065],
  [1075, 1112],
];
const BZ: Array<[number, number]> = [
  [-195, -155],
  [-145, -100],
  [-90, -45],
  [-35, 14.5],
  [30.5, 70],
  [80, 120],
  [130, 155],
];

/** Permukaan jalan kota (batu jalan) untuk visual. */
export const CITY_STREETS: Rect[] = [
  ...NS.map(([x, h]) => [x - h, BELLE.z0, x + h, BELLE.z1] as Rect),
  [LEVEE[0], BELLE.z0, LEVEE[1], BELLE.z1],
  ...EW.map(([z, h]) => [BELLE.x0, z - h, LEVEE[1], z + h] as Rect),
];

export type CityHouseFn = (kit: Kit, w: number, d: number, wall: MatKey, roof: MatKey, ridgeAlongZ: boolean, seed: number) => void;

const PASTEL: MatKey[] = ['wallCream', 'wallBlue', 'wallGreen', 'wallMustard', 'wallRed', 'wallWhite', 'brick', 'wallTan', 'wallGray'];
const SHOPS = [
  'PHARMACY', 'TAILOR', 'CAFÉ', 'OYSTER BAR', 'MILLINERY', 'PAWN SHOP', 'BOOKS', 'TOBACCO', 'JEWELER',
  'GROCER', 'BAKERY', 'BARBER', 'GUNSMITH', 'PHOTOGRAPHER', 'SHOES', 'SALOON', 'DRY GOODS', 'APOTHECARY',
  'TELEGRAPH', 'LAWYER', 'DENTIST', 'HARDWARE', 'WINE & SPIRITS', 'SEAFOOD', 'HABERDASHER', 'PIANOS',
];

export function buildBelleRive(kit: Kit, house: CityHouseFn) {
  const rnd = mulberry32(189907);
  fixtures.length = 0;
  kit.setFrame(0, 0, 0);
  for (let i = 0; i < BX.length; i++) {
    for (let j = 0; j < BZ.length; j++) {
      const [x0, x1] = BX[i];
      const [z0, z1] = BZ[j];
      const id = `${i},${j}`;
      switch (id) {
        case '1,1':
          blockBase(kit, x0, z0, x1, z1, 'stone');
          cathedral(kit, (x0 + x1) / 2, z1 - INSET);
          break;
        case '1,2':
          square(kit, x0, z0, x1, z1, rnd);
          break;
        case '2,3':
          blockBase(kit, x0, z0, x1, z1, 'stone');
          cityHall(kit, (x0 + x1) / 2, z1 - INSET);
          rowFrontage(kit, x0, z0, x1, z1, 'N', rnd, 13);
          break;
        case '0,3':
          blockBase(kit, x0, z0, x1, z1, 'stone');
          grandHotel(kit, x0, z1, x1, rnd);
          rowFrontage(kit, x0, z0, x1, z1, 'N', rnd, 12);
          break;
        case '1,4':
          blockBase(kit, x0, z0, x1, z1, 'stone');
          emporium(kit, x0, z0, x1);
          rowFrontage(kit, x0, z0, x1, z1, 'S', rnd, 12);
          break;
        case '3,4':
          blockBase(kit, x0, z0, x1, z1, 'plaza');
          market(kit, x0, z0, x1, z1, rnd);
          break;
        case '3,0':
        case '3,1':
          blockBase(kit, x0, z0, x1, z1, 'stone');
          warehouse(kit, x1 - INSET, (z0 + z1) / 2, z1 - z0 - 2 * INSET, j === 0 ? 'WAREHOUSE No.1' : 'WAREHOUSE No.2', rnd);
          break;
        case '0,5':
          park(kit, x0, z0, x1, z1, rnd);
          break;
        case '1,5':
        case '2,5':
        case '0,6':
        case '1,6':
        case '2,6':
          residential(kit, x0, z0, x1, z1, j === 6, house, rnd);
          break;
        default:
          blockBase(kit, x0, z0, x1, z1, 'stone');
          rowBlock(kit, x0, z0, x1, z1, rnd);
      }
    }
  }
  boulevard(kit, rnd);
  streetLamps(kit);
  wharf(kit, rnd);
  gateway(kit);
  kit.setFrame(0, 0, 0);
}

/* ───────── alas blok & trotoar ───────── */

function blockBase(kit: Kit, x0: number, z0: number, x1: number, z1: number, mat: MatKey) {
  kit.setFrame(0, 0, 0);
  kit.walk(mat, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, SW, 'curb');
  kit.box('stone', (x0 + x1) / 2, SW - 0.02, (z0 + z1) / 2, x1 - x0 + 0.1, 0.04, z1 - z0 + 0.1, 0, 0);
}

/** Cincin trotoar saja (blok berhalaman rumput). */
function sidewalkRing(kit: Kit, x0: number, z0: number, x1: number, z1: number) {
  kit.setFrame(0, 0, 0);
  const w = INSET;
  kit.walk('stone', (x0 + x1) / 2, z0 + w / 2, x1 - x0, w, SW, 'curb');
  kit.walk('stone', (x0 + x1) / 2, z1 - w / 2, x1 - x0, w, SW, 'curb');
  kit.walk('stone', x0 + w / 2, (z0 + z1) / 2, w, z1 - z0 - 2 * w, SW, 'curb');
  kit.walk('stone', x1 - w / 2, (z0 + z1) / 2, w, z1 - z0 - 2 * w, SW, 'curb');
}

/* ───────── ruko ───────── */

interface RowOpts {
  balcony: boolean;
  gallery: boolean;
  sign?: string;
  awning?: MatKey;
  trim: MatKey;
  roof: 'flat' | 'hip' | 'mansard';
  /** Ujung deretan [kiri, kanan]: dinding sampingnya kelihatan. */
  ends?: [boolean, boolean];
}

function rowBuilding(kit: Kit, w: number, d: number, floors: number, wall: MatKey, o: RowOpts) {
  const H = floors * FH + 0.5;
  // Rumah deret berdempetan: lis tetangganya digeser beberapa milimeter supaya mukanya tidak berebut.
  const mark = Math.abs(Math.sin(kit.toWorld(0, 0).x * 1.7 + kit.toWorld(0, 0).z * 2.9)), lift = Math.floor(mark * 7) * 0.006;
  kit.box(wall, 0, 0, -d / 2, w, H, d);
  kit.box('stone', 0, 0, -d / 2, w + 0.08, 0.55, d + 0.08);
  for (let f = 1; f < floors; f++) kit.box(o.trim, 0, f * FH - 0.08 + lift, -0.05, w + 0.03, 0.16, 0.22);
  cornice(kit, o.trim, w - 0.22, H - 0.42 + lift, 0, 0.36, 0.55);
  kit.box(wall, 0, H, -0.2, w, 0.8, 0.4);
  kit.box(o.trim, 0, H + 0.8 + lift, -0.2, w + 0.03, 0.12, 0.5);
  if (o.roof === 'flat') flatRoof(kit, w - 0.01, d - 0.42, H + lift, wall, { z0: -0.42, cap: o.trim, seed: mark * 99 });
  else if (o.roof === 'hip') kit.prism('roofTin', 0, H, -d / 2 - 0.4, w - 0.6, 2.2, d - 1.4);
  else {
    kit.box('roofDark', 0, H, -d / 2 - 0.4, w - 0.9, 2.6, d - 1.8);
    const nd = Math.max(1, Math.floor(w / 3.4));
    for (let i = 0; i < nd; i++) {
      const x = -w / 2 + (w / nd) * (i + 0.5);
      kit.box(wall, x, H + 0.4, -1.3, 1.3, 1.7, 0.9);
      kit.prism('roofDark', x, H + 2.1, -1.3, 1.6, 0.6, 0.9);
      kit.win(x, H + 0.65, -0.83, 0.7, 1.1, false);
    }
  }
  sideWalls(kit, { w: w - 0.02, d, h: H, sills: Array.from({ length: floors }, (_, f) => f * FH + 0.95), win: [0.95, 1.7], left: o.ends?.[0], right: o.ends?.[1], back: true, door: 0.2, foot: 0.04, shutters: mark > 0.55 ? 'trimDark' : undefined, every: 2.6 });
  // jendela & pintu
  const n = Math.max(1, Math.floor((w - 0.8) / 2.5));
  const xs = (i: number) => -w / 2 + (w / n) * (i + 0.5);
  const doorI = n > 2 ? Math.floor(n / 2) : 0;
  for (let i = 0; i < n; i++) {
    if (i === doorI) kit.door(xs(i), 0.55, 0, 1.3, 2.3, n > 3);
    else kit.win(xs(i), 0.95, 0, Math.min(1.9, w / n - 0.6), 1.75, false);
    for (let f = 1; f < floors; f++) kit.win(xs(i), f * FH + 0.75, 0, 1.0, 2.0);
  }
  if (o.sign) kit.sign(o.sign, 0, 3.05, 0.06, Math.min(w - 1, 5.2), 0.44);
  // balkon besi tempa
  if (o.balcony) {
    for (let f = 1; f < floors; f++) {
      const y = f * FH;
      kit.box('deckDark', 0, y - 0.12, 0.75, w, 0.14, 1.5);
      kit.box('metal', 0, y + 0.95, 1.45, w, 0.05, 0.05, 0, 0);
      kit.box('metal', 0, y + 0.1, 1.45, w, 0.04, 0.04, 0, 0);
      for (let x = -w / 2 + 0.15; x <= w / 2 - 0.1; x += 0.32) kit.box('metal', x, y + 0.02, 1.45, 0.03, 0.95, 0.03, 0, 0);
      for (const s of [-1, 1]) kit.box('metal', (s * w) / 2, y + 0.95, 0.75, 0.05, 0.05, 1.5, 0, 0);
    }
  }
  // galeri bertiang besi (trotoar beratap balkon lantai 2)
  if (o.gallery && floors > 1) {
    for (let x = -w / 2 + 0.2; x <= w / 2 - 0.1; x += Math.max(2.2, w / Math.max(1, Math.round(w / 2.6)))) {
      kit.cyl('metal', x, 0, 1.42, 0.07, FH - 0.12, 8);
      kit.solid(x, 1.42, 0.18, 0.18);
    }
  } else if (o.awning) {
    kit.boxC(o.awning, 0, 3.0, 0.65, w * 0.92, 0.06, 1.45, 0.38, 0, 0);
  }
  kit.solid(0, -d / 2, w, d, 0, H);
}

type Side = 'N' | 'S' | 'W' | 'E';

/** Deret ruko di satu sisi blok (sisi N = muka utara blok, menghadap −z). */
function rowFrontage(kit: Kit, x0: number, z0: number, x1: number, z1: number, side: Side, rnd: () => number, depth = 12, a0?: number, a1?: number) {
  const horiz = side === 'N' || side === 'S';
  const lo = a0 ?? (horiz ? x0 + INSET : z0 + INSET);
  const hi = a1 ?? (horiz ? x1 - INSET : z1 - INSET);
  let a = lo;
  while (hi - a > 5.5) {
    let w = 7 + rnd() * 5.5;
    if (hi - a - w < 6) w = hi - a;
    const c = a + w / 2;
    let fx: number;
    let fz: number;
    let yaw: number;
    if (side === 'N') [fx, fz, yaw] = [c, z0 + INSET, Math.PI];
    else if (side === 'S') [fx, fz, yaw] = [c, z1 - INSET, 0];
    else if (side === 'W') [fx, fz, yaw] = [x0 + INSET, c, -Math.PI / 2];
    else [fx, fz, yaw] = [x1 - INSET, c, Math.PI / 2];
    const floors = 2 + Math.floor(rnd() * 3);
    const wall = PASTEL[Math.floor(rnd() * PASTEL.length)];
    const style = rnd();
    const opts: RowOpts = {
      balcony: style < 0.7,
      gallery: style < 0.3,
      sign: rnd() < 0.6 ? SHOPS[Math.floor(rnd() * SHOPS.length)] : undefined,
      awning: rnd() < 0.5 ? (rnd() < 0.5 ? 'cloth' : 'clothGreen') : undefined,
      trim: rnd() < 0.6 ? 'trim' : 'trimDark',
      roof: rnd() < 0.15 ? 'mansard' : rnd() < 0.3 ? 'hip' : 'flat',
    };
    // Sumbu x bingkainya searah deretan di sisi S dan W, berlawanan di N dan E.
    const first = a === lo, last = a + w >= hi - 5.5;
    opts.ends = side === 'S' || side === 'W' ? [first, last] : [last, first];
    kit.setFrame(fx, fz, yaw);
    kit.withLocal(0, 0, 0, () => rowBuilding(kit, w - 0.05, depth, floors, wall, opts), SW);
    a += w;
  }
  kit.setFrame(0, 0, 0);
}

function rowBlock(kit: Kit, x0: number, z0: number, x1: number, z1: number, rnd: () => number) {
  const D = Math.min(12, (z1 - z0 - 2 * INSET) / 2 - 0.5);
  rowFrontage(kit, x0, z0, x1, z1, 'N', rnd, D);
  rowFrontage(kit, x0, z0, x1, z1, 'S', rnd, D);
  const za = z0 + INSET + D + 0.3;
  const zb = z1 - INSET - D - 0.3;
  if (zb - za > 6) {
    rowFrontage(kit, x0, z0, x1, z1, 'W', rnd, 10, za, zb);
    rowFrontage(kit, x0, z0, x1, z1, 'E', rnd, 10, za, zb);
  }
}

/* ───────── landmark ───────── */

function cathedral(kit: Kit, cx: number, frontZ: number) {
  kit.setFrame(cx, frontZ, 0);
  kit.withLocal(0, 0, 0, () => {
    const w = 24;
    const d = 34;
    const H = 15;
    kit.box('wallWhite', 0, 0, -d / 2 - 2, w, H, d);
    kit.box('stone', 0, 0, -d / 2 - 2, w + 0.2, 0.8, d + 0.2);
    kit.prism('roofDark', 0, H, -d / 2 - 2, w + 0.6, 7, d);
    // menara tengah + menara samping
    kit.box('wallWhite', 0, 0, -2.5, 8, 27, 5);
    kit.box('trim', 0, 27, -2.5, 8.4, 0.6, 5.4);
    kit.cone('roofDark', 0, 27.6, -2.5, 4.6, 14, 4, Math.PI / 4);
    kit.box('brass', 0, 41.6, -2.5, 0.18, 2.2, 0.18);
    kit.box('brass', 0, 42.6, -2.5, 1.2, 0.18, 0.18);
    for (const s of [-1, 1]) {
      kit.box('wallWhite', s * 9.5, 0, -2.2, 5, 21, 4.4);
      kit.box('trim', s * 9.5, 21, -2.2, 5.4, 0.5, 4.8);
      kit.cone('roofDark', s * 9.5, 21.5, -2.2, 3.1, 9, 4, Math.PI / 4);
    }
    // pintu besar, jendela mawar, jam, jendela tinggi
    kit.door(0, 0.8, 0, 3.0, 5.0, true);
    kit.box('trim', 0, 5.8, 0.05, 4.2, 0.5, 0.2);
    kit.cylC('glass', 0, 11.5, 0.05, 1.7, 0.12, Math.PI / 2, 0, 0, 20);
    kit.cylC('trim', 0, 11.5, 0.0, 1.95, 0.1, Math.PI / 2, 0, 0, 20);
    kit.cylC('paper', 0, 22.5, 0.05, 1.3, 0.12, Math.PI / 2, 0, 0, 20);
    for (const s of [-1, 1]) {
      kit.door(s * 9.5, 0.8, 0.0, 1.6, 3.4);
      kit.win(s * 9.5, 8, 0, 1.2, 3.4);
      kit.win(s * 9.5, 14.5, 0, 1.0, 2.6);
    }
    for (let z = -8; z > -d; z -= 5) for (const s of [-1, 1]) kit.withLocal((s * w) / 2, z, (s * Math.PI) / 2, () => kit.win(0, 4, 0, 1.6, 6.5, false));
    // tangga depan
    for (let k = 0; k < 3; k++) kit.walk('stone', 0, 1.2 - k * 0.45, 14 + k * 1.2, 1.0, SW + 0.25 * (3 - k), 'step');
    kit.solid(0, -d / 2 - 2, w, d, 0, H);
    kit.solid(0, -2.5, 8, 5, 0, 27);
    for (const s of [-1, 1]) kit.solid(s * 9.5, -2.2, 5, 4.4, 0, 21);
  }, SW);
  kit.setFrame(0, 0, 0);
}

function square(kit: Kit, x0: number, z0: number, x1: number, z1: number, rnd: () => number) {
  blockBase(kit, x0, z0, x1, z1, 'plaza');
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  kit.setFrame(0, 0, 0);
  // patung di atas tumpuan
  kit.box('stone', cx, SW, cz, 3.2, 0.6, 3.2);
  kit.box('stone', cx, SW + 0.6, cz, 2.2, 2.6, 2.2);
  kit.box('trim', cx, SW + 3.2, cz, 2.6, 0.3, 2.6);
  const y = SW + 3.5;
  for (const s of [-1, 1]) kit.cyl('metal', cx + s * 0.18, y, cz, 0.16, 1.1, 8);
  kit.cyl('metal', cx, y + 1.1, cz, 0.42, 1.2, 10, 0.34);
  kit.blob('metal', cx, y + 2.6, cz, 0.24, 1.1);
  kit.boxC('metal', cx + 0.5, y + 1.9, cz + 0.3, 0.14, 0.9, 0.14, 0.6, 0, -0.5);
  kit.box('metal', cx - 0.5, y + 1.15, cz, 0.13, 0.95, 0.13);
  kit.solid(cx, cz, 3.4, 3.4, 0, 6);
  // air mancur bertingkat
  const fz = z0 + 10;
  kit.cyl('stone', cx, SW, fz, 3.6, 0.7, 24);
  kit.cyl('water', cx, SW + 0.62, fz, 3.3, 0.06, 24);
  kit.cyl('stone', cx, SW, fz, 0.45, 2.0, 10);
  kit.cyl('stone', cx, SW + 2.0, fz, 1.4, 0.3, 16);
  kit.cyl('water', cx, SW + 2.27, fz, 1.2, 0.05, 16);
  kit.cyl('stone', cx, SW + 2.3, fz, 0.25, 0.9, 8);
  kit.solid(cx, fz, 7.0, 7.0, 0, 1.2);
  // pepohonan rindang, bangku, lampu
  for (const [dx, dz] of [
    [-16, -16], [16, -16], [-16, 16], [16, 16], [-17, 0], [17, 0], [-8, 18], [8, 18],
  ] as const) tree(kit, cx + dx, cz + dz, 1.15 + rnd() * 0.3, false, rnd());
  for (const [dx, dz, ry] of [
    [-6, 4, 0], [6, 4, 0], [-6, -4, Math.PI], [6, -4, Math.PI],
  ] as const) cityBench(kit, cx + dx, cz + dz, ry);
  for (const [dx, dz] of [
    [-10, -10], [10, -10], [-10, 10], [10, 10],
  ] as const) lamp(kit, cx + dx, cz + dz, SW);
}

function cityBench(kit: Kit, x: number, z: number, ry: number) {
  kit.withLocal(x, z, ry, () => {
    kit.box('deck', 0, SW + 0.42, 0, 1.8, 0.08, 0.45);
    kit.box('deck', 0, SW + 0.75, -0.2, 1.8, 0.35, 0.06);
    for (const s of [-1, 1]) kit.box('metal', s * 0.8, SW, 0, 0.08, 0.42, 0.42);
    kit.solid(0, 0, 1.8, 0.5);
  });
}

function cityHall(kit: Kit, cx: number, frontZ: number) {
  kit.setFrame(cx, frontZ, 0);
  kit.withLocal(0, 0, 0, () => {
    const w = 34;
    const d = 22;
    const H = 13;
    const bz = -5.5; // muka badan (portiko di depannya)
    kit.box('wallCream', 0, 0, bz - d / 2, w, H, d);
    kit.box('stone', 0, 0, bz - d / 2, w + 0.2, 1.2, d + 0.2);
    kit.box('trim', 0, H - 0.6, bz - d / 2, w + 0.6, 0.6, d + 0.6);
    for (let x = -w / 2 + 0.6; x <= w / 2 - 0.5; x += 0.9) kit.box('trim', x, H, bz + 0.1, 0.18, 0.9, 0.18, 0, 0);
    kit.box('trim', 0, H + 0.9, bz + 0.1, w, 0.15, 0.3);
    kit.box('roofDark', 0, H - 0.02, bz - d / 2, w - 0.4, 0.06, d - 0.4);
    for (let i = 0; i < 6; i++) {
      const x = -w / 2 + 2.5 + i * ((w - 5) / 5);
      if (Math.abs(x) < 6) continue;
      kit.win(x, 2.2, bz, 1.4, 2.8);
      kit.win(x, 7.6, bz, 1.4, 2.8);
    }
    // podium & portiko tiang klasik
    const pw = 22;
    const pz = -2.8;
    kit.walk('stone', 0, pz, pw, 5.4, 1.2, 'deck');
    for (let k = 0; k < 3; k++) kit.walk('stone', 0, 0.3 + k * 0.5, pw - 2, 0.5, 0.4 * (3 - k), 'step');
    const nc = 8;
    for (let i = 0; i < nc; i++) {
      const x = -pw / 2 + 1 + (i * (pw - 2)) / (nc - 1);
      kit.cyl('stone', x, 1.2, pz + 1.6, 0.55, 9, 14, 0.48);
      kit.box('stone', x, 1.2, pz + 1.6, 1.3, 0.35, 1.3);
      kit.box('stone', x, 9.9, pz + 1.6, 1.3, 0.3, 1.3);
      kit.solid(x, pz + 1.6, 1.2, 1.2, 0, 10);
    }
    kit.box('stone', 0, 10.2, pz, pw + 0.6, 1.1, 5.8);
    kit.prism('stone', 0, 11.3, pz, pw + 0.6, 3.4, 5.8);
    kit.door(0, 1.2, bz + 0.02, 2.4, 4.0, true);
    kit.sign('CITY HALL', 0, 10.75, pz + 2.95, 6, 0.7, 'gold');
    // kubah
    kit.cyl('wallCream', 0, H, bz - d / 2, 5.2, 4, 20);
    kit.box('trim', 0, H + 4, bz - d / 2, 0.1, 0.1, 0.1);
    kit.blob('wallGreen', 0, H + 4, bz - d / 2, 5.0, 0.85);
    kit.cyl('wallCream', 0, H + 8.1, bz - d / 2, 0.9, 1.6, 10);
    kit.cone('wallGreen', 0, H + 9.7, bz - d / 2, 1.1, 1.8, 10);
    kit.solid(0, bz - d / 2, w, d, 0, H);
  }, SW);
  kit.setFrame(0, 0, 0);
}

function grandHotel(kit: Kit, x0: number, z1: number, x1: number, rnd: () => number) {
  kit.setFrame((x0 + x1) / 2, z1 - INSET, 0);
  kit.withLocal(0, 0, 0, () => {
    rowBuilding(kit, x1 - x0 - 2 * INSET, 20, 5, 'brick', { balcony: true, gallery: true, trim: 'trim', roof: 'mansard' });
    kit.sign('HOTEL BELLE RIVE', 0, 3.05, 1.55, 9, 0.7, 'gold');
    kit.door(0, 0.55, 0.02, 2.4, 2.4, true);
  }, SW);
  void rnd;
  kit.setFrame(0, 0, 0);
}

function emporium(kit: Kit, x0: number, z0: number, x1: number) {
  // muka utara menghadap boulevard; menara bulat berkubah di sudut timur laut (persimpangan)
  const w = x1 - x0 - 2 * INSET;
  kit.setFrame((x0 + x1) / 2, z0 + INSET, Math.PI);
  kit.withLocal(0, 0, 0, () => {
    rowBuilding(kit, w, 20, 4, 'wallCream', { balcony: true, gallery: false, awning: 'cloth', trim: 'trimDark', roof: 'flat' });
    kit.sign('EMPORIUM', 0, 3.05, 1.55, 8, 0.75, 'gold');
  }, SW);
  kit.setFrame(0, 0, 0);
  const tx = x1 - INSET - 3.0;
  const tz = z0 + INSET + 3.0;
  const H = 4 * FH + 0.5;
  kit.cyl('wallCream', tx, SW, tz, 4.2, H + 3.5, 20);
  for (let f = 1; f <= 4; f++) kit.cyl('trimDark', tx, SW + f * FH - 0.1, tz, 4.35, 0.22, 20);
  for (let f = 0; f < 5; f++) {
    for (const a of [Math.PI * 0.6, Math.PI * 0.75, Math.PI * 0.9]) {
      kit.withLocal(tx + Math.sin(a) * 4.2, tz + Math.cos(a) * 4.2, a, () => kit.win(0, SW + f * FH + 0.8, 0, 1.0, 2.0), 0);
    }
  }
  kit.cyl('trimDark', tx, SW + H + 3.5, tz, 4.5, 0.4, 20);
  kit.blob('roofTin', tx, SW + H + 3.9, tz, 4.0, 1.05);
  kit.cyl('brass', tx, SW + H + 7.9, tz, 0.5, 1.6, 10);
  kit.cone('brass', tx, SW + H + 9.5, tz, 0.6, 1.6, 10);
  kit.setFrame(tx, tz, (Math.PI * 3) / 4);
  kit.sign('EMPORIUM', 0, SW + H + 1.6, 4.25, 4.6, 0.8, 'gold');
  kit.setFrame(0, 0, 0);
  kit.solid(tx, tz, 8.4, 8.4, 0, H);
}

function market(kit: Kit, x0: number, z0: number, x1: number, z1: number, rnd: () => number) {
  kit.setFrame(0, 0, 0);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const w = x1 - x0 - 6;
  const d = z1 - z0 - 6;
  for (let x = cx - w / 2; x <= cx + w / 2 + 0.01; x += w / 5) {
    for (const z of [cz - d / 2, cz + d / 2]) {
      kit.cyl('metal', x, SW, z, 0.14, 5, 8);
      kit.solid(x, z, 0.3, 0.3);
    }
  }
  kit.box('trimDark', cx, SW + 5, cz, w + 0.6, 0.4, d + 0.6);
  kit.prism('roofTin', cx, SW + 5.4, cz, w + 2, 3.2, d + 2);
  kit.setFrame(cx, cz + d / 2 + 0.9, 0);
  kit.sign('RIVERSIDE MARKET', 0, SW + 4.6, 0, 7, 0.7, 'gold');
  kit.setFrame(0, 0, 0);
  const goods: MatKey[] = ['goodsRed', 'goodsYellow', 'fireRed', 'crop', 'sand'];
  for (let i = 0; i < 8; i++) {
    const x = cx - w / 2 + 3 + (i % 4) * ((w - 6) / 3);
    const z = i < 4 ? cz - d / 4 : cz + d / 4;
    kit.box('deck', x, SW, z, 3.2, 0.9, 1.4);
    kit.box('cloth', x, SW + 2.4, z, 3.4, 0.06, 1.8);
    for (const s of [-1, 1]) kit.box('post', x + s * 1.5, SW, z - 0.6, 0.08, 2.4, 0.08);
    for (let k = 0; k < 3; k++) produce(kit, goods[Math.floor(rnd() * goods.length)], x - 1 + k, SW + 0.9, z, 0.92, 1.1, i * 3 + k);
    kit.solid(x, z, 3.2, 1.4);
  }
  for (let i = 0; i < 5; i++) crate(kit, x1 - 2.5, SW, z0 + 4 + i * 1.4, 0.7);
  barrel(kit, x0 + 2.2, SW, z1 - 2.5);
}

function warehouse(kit: Kit, frontX: number, cz: number, len: number, name: string, rnd: () => number) {
  kit.setFrame(frontX, cz, Math.PI / 2);
  kit.withLocal(0, 0, 0, () => {
    const d = 26;
    const H = 3 * FH + 0.5;
    kit.box('brick', 0, 0, -d / 2, len, H, d);
    kit.box('stone', 0, 0, -d / 2, len + 0.1, 0.6, d + 0.1);
    kit.prism('roofTin', 0, H, -d / 2, len + 0.4, 3.2, d + 0.4);
    cornice(kit, 'stone', len, H - 0.5, 0, 0.36, 0.9);
    sideWalls(kit, { w: len, d, h: H, sills: [FH + 1.2, 2 * FH + 1], win: [1.3, 1.8], left: true, right: true, back: true, every: 3.4 });
    for (let i = 0; i < 3; i++) {
      const x = -len / 2 + (len / 3) * (i + 0.5);
      kit.box('door', x, 0.55, 0.055, 3.6, 4.2, 0.06);
      for (const b of [-1, 1]) kit.boxC('post', x + b * 0.9, 2.65, 0.1, 0.12, 4.4, 0.05, 0, 0, b * 0.36, 0);
      kit.box('trim', x, 4.75, 0.06, 4.0, 0.25, 0.12);
      kit.win(x - 2.2, FH + 1.2, 0, 1.2, 1.8);
      kit.win(x + 2.2, FH + 1.2, 0, 1.2, 1.8);
      kit.win(x, 2 * FH + 0.9, 0, 1.4, 1.6);
    }
    kit.sign(name, 0, H - 1.1, 0.06, 9, 0.85);
    // cerobong pabrik
    for (const s of [-1, 1]) {
      const x = s * (len / 2 - 3);
      kit.cyl('brick', x, 0, -d + 2.5, 1.3, H + 15, 12, 1.0);
      kit.cyl('trimDark', x, H + 15, -d + 2.5, 1.2, 0.6, 12);
      kit.solid(x, -d + 2.5, 2.6, 2.6, 0, H + 15);
    }
    kit.solid(0, -d / 2, len, d, 0, H);
    for (let i = 0; i < 6; i++) crate(kit, -len / 2 + 2 + rnd() * (len - 4), 0, 1.6 + rnd() * 0.6, 0.7 + rnd() * 0.3);
  }, SW);
  kit.setFrame(0, 0, 0);
}

function park(kit: Kit, x0: number, z0: number, x1: number, z1: number, rnd: () => number) {
  sidewalkRing(kit, x0, z0, x1, z1);
  kit.setFrame(0, 0, 0);
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  // bandstand segi delapan
  kit.walk('stone', cx, cz, 9, 9, 0.6, 'deck');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    kit.cyl('trim', cx + Math.cos(a) * 4, 0.6, cz + Math.sin(a) * 4, 0.12, 3.2, 8);
    kit.solid(cx + Math.cos(a) * 4, cz + Math.sin(a) * 4, 0.3, 0.3, 0, 4);
  }
  kit.cyl('trim', cx, 3.8, cz, 4.8, 0.3, 8);
  kit.cone('roofDark', cx, 4.1, cz, 5.0, 2.6, 8, Math.PI / 8);
  kit.blob('brass', cx, 6.8, cz, 0.3, 1);
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 9 + rnd() * 8;
    tree(kit, cx + Math.cos(a) * r, cz + Math.sin(a) * r * 0.75, 1.0 + rnd() * 0.5, false, rnd());
  }
  for (const [dx, ry] of [
    [-7, Math.PI / 2],
    [7, -Math.PI / 2],
  ] as const) cityBench(kit, cx + dx, cz, ry);
}

function residential(kit: Kit, x0: number, z0: number, x1: number, z1: number, oneSide: boolean, house: CityHouseFn, rnd: () => number) {
  sidewalkRing(kit, x0, z0, x1, z1);
  const roofs: MatKey[] = ['roofDark', 'roof', 'roofTin'];
  const lotW = 12.5;
  const n = Math.floor((x1 - x0 - 2 * INSET) / lotW);
  const off = (x1 - x0 - n * lotW) / 2;
  for (const side of oneSide ? ['N'] : ['N', 'S']) {
    for (let i = 0; i < n; i++) {
      const x = x0 + off + lotW * (i + 0.5);
      const w = 7.5 + rnd() * 2;
      const d = 7 + rnd() * 1.5;
      const wall = PASTEL[Math.floor(rnd() * PASTEL.length)];
      const roof = roofs[Math.floor(rnd() * roofs.length)];
      if (side === 'N') kit.setFrame(x, z0 + INSET + 3.2, Math.PI);
      else kit.setFrame(x, z1 - INSET - 3.2, 0);
      house(kit, w, d, wall, roof, rnd() < 0.5, Math.floor(rnd() * 9));
      kit.setFrame(0, 0, 0);
      const tz = side === 'N' ? z0 + INSET + 3.2 + d + 2.5 : z1 - INSET - 3.2 - d - 2.5;
      if (rnd() < 0.7) tree(kit, x + (rnd() - 0.5) * 6, tz, 0.9 + rnd() * 0.4, false, rnd());
    }
  }
}

/* ───────── boulevard, trem, kabel, lampu ───────── */

/** Tiang/pohon/lampu hanya di trotoar blok (bukan di badan jalan/persimpangan) dan tidak saling tumpang. */
const inBlockX = (x: number, m = 1.8) => BX.some(([a, b]) => x > a + m && x < b - m);
const fixtures: Array<[number, number]> = [];
const freeSpot = (x: number, z: number, r = 1.8) => !fixtures.some(([fx, fz]) => Math.abs(fx - x) < r && Math.abs(fz - z) < r);

function boulevard(kit: Kit, rnd: () => number) {
  kit.setFrame(0, 0, 0);
  const z = BELLE.blvdZ;
  const xa = BELLE.x0 - 4;
  const xb = LEVEE[0] - 2;
  const len = xb - xa;
  // rel trem ganda (rata dengan jalan)
  for (const tz of [z - 1.6, z + 1.6]) {
    for (const s of [-1, 1]) kit.box('rail', (xa + xb) / 2, 0, tz + s * 0.72, len, 0.05, 0.08, 0, 0);
  }
  // tiang kabel trem besi di tepi trotoar kiri-kanan + kabel melintang + kabel atas rel
  for (let x = BELLE.x0 + 14; x <= xb; x += 24) {
    if (!inBlockX(x)) continue;
    for (const s of [-1, 1]) {
      const pz = z + s * 8.4;
      kit.cyl('metal', x, SW, pz, 0.12, 7.2, 8, 0.09);
      kit.solid(x, pz, 0.3, 0.3);
      fixtures.push([x, pz]);
    }
    kit.box('metal', x, 6.9, z, 0.06, 0.06, 16.8, 0, 0);
  }
  for (const tz of [z - 1.6, z + 1.6]) kit.box('metal', (xa + xb) / 2, 6.0, tz, len, 0.025, 0.025, 0, 0);
  // trem berhenti di boulevard
  tram(kit, 982, z - 1.6, 'BOULEVARD LINE');
  tram(kit, 1058, z + 1.6, 'RIVERFRONT');
  // tiang telegraf dengan banyak kabel di trotoar selatan boulevard
  let prev: number | null = null;
  const tz = z + 10.0;
  for (let x = BELLE.x0 + 13; x <= xb; x += 30) {
    if (!inBlockX(x) || !freeSpot(x, tz)) continue;
    kit.cyl('post', x, SW, tz, 0.14, 9, 6, 0.1);
    for (const y of [8.2, 7.4]) kit.box('post', x, SW + y, tz, 0.12, 0.12, 2.2);
    kit.solid(x, tz, 0.32, 0.32);
    fixtures.push([x, tz]);
    if (prev !== null) {
      for (const y of [8.32, 7.52]) for (const dz of [-0.9, -0.3, 0.3, 0.9]) kit.box('metal', (x + prev) / 2, SW + y, tz + dz, x - prev, 0.02, 0.02, 0, 0);
    }
    prev = x;
  }
  // pohon peneduh di trotoar utara boulevard
  for (let x = BELLE.x0 + 16; x < xb; x += 26) {
    const keep = rnd() >= 0.25;
    const sc = 0.95 + rnd() * 0.3;
    const tr = rnd();
    const pz = z - 10.0;
    if (!keep || !inBlockX(x, 2.5) || !freeSpot(x, pz, 2.6)) continue;
    tree(kit, x, pz, sc, false, tr);
    fixtures.push([x, pz]);
  }
}

function tram(kit: Kit, x: number, z: number, route: string) {
  kit.setFrame(x, z, -Math.PI / 2);
  kit.withLocal(0, 0, 0, () => {
    const L = 9.5;
    kit.box('wallGreen', 0, 0.45, 0, 2.3, 1.1, L);
    kit.box('wallCream', 0, 1.55, 0, 2.3, 1.2, L - 0.4);
    kit.box('wallGreen', 0, 2.75, 0, 2.4, 0.35, L);
    kit.box('roofDark', 0, 3.1, 0, 2.1, 0.25, L - 1);
    for (let k = -3; k <= 3; k++) for (const s of [-1, 1]) kit.box('glass', s * 1.16, 1.7, k * 1.25, 0.03, 0.85, 0.95, 0, 0);
    for (const s of [-1, 1]) kit.box('glass', 0, 1.7, s * (L / 2 - 0.19), 1.6, 0.85, 0.03, 0, 0);
    for (const s of [-1, 1]) for (const zz of [-3, 3]) kit.cylC('metal', s * 0.75, 0.38, zz, 0.36, 0.12, 0, 0, Math.PI / 2, 10);
    beamPole(kit);
  });
  kit.setFrame(x, z, -Math.PI / 2);
  kit.sign(route, 0, 2.9, 4.78, 2.0, 0.3, 'gold');
  kit.setFrame(0, 0, 0);
  kit.solid(x, z, 9.6, 2.4);
}

function beamPole(kit: Kit) {
  kit.boxC('metal', 0, 4.55, -1.2, 0.05, 0.05, 3.2, -0.42, 0, 0);
}

function streetLamps(kit: Kit) {
  kit.setFrame(0, 0, 0);
  for (let x = BELLE.x0 + 8; x < LEVEE[0]; x += 18) {
    for (const [lx, lz] of [
      [x, BELLE.blvdZ - 9.2],
      [x + 9, BELLE.blvdZ + 9.2],
    ] as const) {
      if (!inBlockX(lx) || !freeSpot(lx, lz)) continue;
      lamp(kit, lx, lz, SW);
      fixtures.push([lx, lz]);
    }
  }
  for (const [x0, x1] of BX) {
    for (const [z0, z1] of BZ) {
      for (const [x, z] of [
        [x0 + 0.6, z0 + 0.6],
        [x1 - 0.6, z1 - 0.6],
      ] as const) lamp(kit, x, z, SW);
    }
  }
}

/* ───────── dermaga & gapura ───────── */

function wharf(kit: Kit, rnd: () => number) {
  kit.setFrame(0, 0, 0);
  const x0 = LEVEE[1];
  const x1 = BELLE.riverX;
  const zc = (BELLE.z0 + BELLE.z1) / 2;
  const len = BELLE.z1 - BELLE.z0;
  kit.walk('deck', (x0 + x1) / 2, zc, x1 - x0, len, 0.4, 'pier');
  for (let z = BELLE.z0 + 2; z < BELLE.z1; z += 3) kit.cyl('post', x1 - 0.3, -1.6, z, 0.22, 1.9, 8);
  for (let z = BELLE.z0 + 4; z < BELLE.z1; z += 8) kit.cyl('metal', x1 - 0.8, 0.4, z, 0.22, 0.6, 10, 0.18);
  kit.solid(x1 - 0.1, zc, 0.4, len, 0, 3);
  steamboat(kit, x1 + 4.5, -70);
  steamboat(kit, x1 + 4.5, 58);
  steamboat(kit, x1 + 22, -10);
  for (let i = 0; i < 26; i++) {
    const z = BELLE.z0 + 6 + rnd() * (len - 12);
    const x = x0 + 2 + rnd() * 7;
    if (Math.abs(z - BELLE.blvdZ) < 9) continue;
    if (rnd() < 0.5) crate(kit, x, 0.4, z, 0.7 + rnd() * 0.3);
    else barrel(kit, x, 0.4, z);
  }
}

function gateway(kit: Kit) {
  kit.setFrame(0, 0, 0);
  const x = BELLE.x0 - 3;
  const z = BELLE.blvdZ;
  for (const s of [-1, 1]) {
    kit.box('stone', x, 0, z + s * 9.6, 1.8, 7.2, 1.8);
    kit.box('trim', x, 7.2, z + s * 9.6, 2.1, 0.4, 2.1);
    kit.cone('metal', x, 7.6, z + s * 9.6, 0.8, 1.2, 4, Math.PI / 4);
    kit.solid(x, z + s * 9.6, 1.9, 1.9, 0, 8);
  }
  kit.box('metal', x, 6.4, z, 0.3, 0.35, 18.4);
  for (let k = 0; k < 9; k++) {
    const t = (k + 0.5) / 9;
    const zz = z - 9 + t * 18;
    const yy = 6.4 + Math.sin(t * Math.PI) * 1.4;
    kit.box('metal', x, 6.4, zz, 0.06, yy - 6.4 + 0.05, 0.06, 0, 0);
  }
  kit.setFrame(x - 0.2, z, -Math.PI / 2);
  kit.sign('PORT BELLE RIVE', 0, 5.6, 0, 7.5, 0.9, 'gold');
  kit.setFrame(x + 0.2, z, Math.PI / 2);
  kit.sign('PORT BELLE RIVE', 0, 5.6, 0, 7.5, 0.9, 'gold');
  kit.setFrame(0, 0, 0);
}
