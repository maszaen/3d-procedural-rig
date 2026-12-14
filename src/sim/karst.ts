/** Gua Karst Timur. +Z ke selatan. Penampang sungai dan jalur kering
 * memakai baris yang sama untuk mesh, navigasi, dan pijakan karakter. */
import type { Kit } from './kit';

export const MOUTH = { x: 452, z: 182, y: -218, half: 32 };
export const END = 1682;
export const STEP_Z = 2, COLS = 32;
const { sin, cos, abs, min, max } = Math;
export function smooth(t: number) {
  t = max(0, min(t, 1));
  return t * t * (3 - 2 * t);
}

export const valleyEdge = 576;

// Tikungan alur purba, setengah lebar, tinggi atap, kedalaman dasar dari mulut.
// Di lubuk sungai jalur mengikuti teras kapur di atas muka air.
const stations = [
  [182,452,32,45,0], [222,452,28,29,9], [276,428,13,15,29],
  [328,410,9,12,50], [388,435,23,36,73], [458,458,46,76,96],
  [512,465,32,54,112], [570,438,12,15,134], [626,412,17,22,156],
  [684,425,26,34,178], [750,457,16,25,201], [808,470,14,19,224],
  [896,438,42,65,255], [980,409,33,41,290], [1044,398,11,15,314],
  [1110,419,18,31,341], [1190,448,49,47,370], [1260,461,42,38,370],
  [1320,460,19,22,389], [1388,432,10,13,416], [1450,421,19,25,439],
  [1534,440,47,69,470], [1610,464,53,81,493], [1660,471,25,29,506],
  [1682,468,11,13,510],
];

function section(z: number) {
  let i = 0;
  while (i < stations.length - 2 && z > stations[i + 1][0]) i++;
  const a = stations[i], b = stations[i + 1];
  const t = (z - a[0]) / (b[0] - a[0]);
  // Komponen elevasi linier agar lereng tidak curam di tengah segmen.
  const blend = (n: number) => a[n] + (b[n] - a[n]) * smooth(t);
  const warp = smooth((z - MOUTH.z) / 40);
  const x = blend(1) + warp * (2.3 * sin(z / 11) + 0.55 * cos(z / 4.5));
  const w = blend(2) * (1 + warp * (0.046 * cos(z / 9) + 0.024 * cos(z / 3.5)));
  const h = blend(3) * (1 + warp * (0.086 * sin(z / 11) + 0.028 * sin(z / 3)));
  const y = MOUTH.y - a[4] - (b[4] - a[4]) * t;
  const sink = smooth((z - 822) / 48) * (1 - smooth((z - 930) / 136));
  const lake = smooth((z - 1122) / 68) * (1 - smooth((z - 1260) / 54));
  const spring = smooth((z - 298) / 40);
  // Terjunan di patahan, lalu lereng setapak menyusul dasar sungai di hilir.
  const plunge = 31 * smooth((z - 844) / 10) * (1 - smooth((z - 878) / 166));
  const water = y - 0.64 - plunge;
  const channel = -0.32 + 0.075 * sin(z / 23) + 0.04 * cos(z / 9);
  const half = (0.18 + 0.046 * sin(z / 31) + 0.10 * sink + 0.31 * lake) * spring;
  const heights = new Float32Array(COLS + 1);
  for (let j = 0; j <= COLS; j++) {
    const u = j * 2 / COLS - 1;
    const dx = u * w;
    const rim = smooth((abs(u) - 0.65) / 0.35);
    const bank = smooth((half + 0.095 - abs(u - channel)) / 0.16) * spring;
    const rock = sin(dx * .56 + z * .23) + .6 * cos(dx * .96 - z * .47);
    const rill = sin(z * .36 + dx * .24) * .065 + .043 * cos(dx * .72 - z * .24);
    heights[j] = y + warp * (rill + rock * .28 * smooth(abs(u - .43) * 3))
      + rim * (min(6, .16 * w) + .47 * rock)
      - bank * (plunge + 1.72 + lake * 6.4);
  }
  // Kubah asimetris. Ujung kubah dan tepi lantai berbagi koordinat.
  const roof = new Float32Array(COLS + 1);
  for (let j = 0; j <= COLS; j++) {
    const u = j * 2 / COLS - 1, px = x + u*w;
    const arch = Math.pow(max(0, 1 - u*u), .53);
    const folds = .093*sin(5*u + z*.067) + .047*cos(px*.63 + z*.12)
      + .036*sin(px*1.18 + .26*z) + .028*cos(px*.09 + z*1.34);
    roof[j] = heights[j] + arch * (y - heights[j] + h * (1 + folds));
  }
  return { x, z, w, h, y, channel, half, water, heights, roof };
}
export const sections = Array.from({ length: (END - MOUTH.z) / STEP_Z + 1 },
  (_, j) => section(MOUTH.z + STEP_Z * j));
export type Section = typeof sections[number];
export const bankX = (r: Section, u: number) => r.x + r.w * u;
export const pathX = (r: Section) => bankX(r, .4375);

// Interpolasi dua segitiga pada sel trapesium, termasuk di bagian yang menyempit.
function interpolate(x: number, z: number, key: 'heights' | 'roof') {
  if (z < MOUTH.z || z > END || x < 360 || x > 530) return undefined;
  const row = (z - MOUTH.z) / STEP_Z;
  const k = min(sections.length - 2, Math.floor(row)), t = row - k;
  const a = sections[k], b = sections[k + 1];
  const half = a.w + (b.w - a.w) * t;
  const u = (x - (a.x + (b.x - a.x) * t)) / half;
  if (abs(u) > 1) return undefined;
  const p = (u + 1) * COLS * .5;
  const i = min(COLS - 1, Math.floor(p)), d = (p - i) * half;
  const da = max(0, d - t * b.w) / a.w, db = min(t, d / b.w);
  return (1 - t - da) * a[key][i] + da * a[key][i + 1]
    + (t - db) * b[key][i] + db * b[key][i + 1];
}

export const caveFloor = (x: number, z: number) => interpolate(x, z, 'heights');
export const caveRoof = (x: number, z: number) => interpolate(x, z, 'roof');

export function insideKarst(x: number, z: number, y: number) {
  return y < -188 && y <= (caveRoof(x, z) ?? -Infinity);
}

const places: [number, string][] = [
  [182, 'Mulut Gua'], [274, 'Lorong Senja'], [378, 'Aula Pilar'],
  [550, 'Sungai Bawah Tanah'], [808, 'Tebing Air Terjun'], [1096, 'Danau Pucat'],
  [1320, 'Celah Kapur'], [1460, 'Ruang Terdalam'],
];
export function caveZone(z: number) {
  let i = places.length - 1;
  while (i && z < places[i][0]) i--;
  return 'Karst Timur · ' + places[i][1];
}
export const caveSpots = [300, 416, 650, 838, 1198, 1544].map(z => {
  const i = (z - MOUTH.z) / STEP_Z, x = pathX(sections[i]);
  const headingDeg = Math.atan2(pathX(sections[i + 5]) - x - 6, 10) * 180 / Math.PI;
  return { id: 'karst' + z, label: caveZone(z), x, z, y: caveFloor(x, z)!, headingDeg };
});

// Bentuk punggung di sebelah selatan pintu. Garis potong z=182/184
// dijahit ke lengkungan batu di mesh, tanpa bidang yang melintang di mulut.
export function eastValley(x: number, z: number, original: number) {
  if (x <= 184) return original;
  const dx = x - MOUTH.x;
  const depth = smooth((x - 184) / 244);
  const terrace = -160 - 58 * depth;
  const wave = 3 * sin(x / 9) + 7 * cos(x / 21) + 2.4 * cos(z / 5 + x / 4);
  const shoulder = smooth((128 + wave - z) / 44);
  const outcrop = smooth((x - 491 + 6 * cos(z / 13)) / 46);
  const south = smooth((z - 228 - wave - 29 * cos(x / 29)) / 107);
  const crag = 1.8 * sin(z / 9) * cos(x / 8) + .7 * sin(x / 3.5 + z / 6);
  let y = terrace + depth * crag;
  y += max(shoulder, outcrop, south) * (50 + 4 * wave);
  y = original + (y - original) * smooth((x - 184) / 74) *
    smooth((z - 60) / 65) * (1 - smooth((z - 288) / 82)) * (1 - smooth((x - 495) / 68));
  // Teras barat menuju gerbang, menghindari lereng utara dan jepitan tebing.
  const track = 206 - 73 * smooth((x - 220) / 202);
  const valley = smooth((x - 188) / 18) * (1 - smooth((x - 455) / 38)) * (1 - smooth((abs(z - track) - 6) / 14));
  y += (terrace - y) * valley;
  const edge = abs(dx);
  // Bentuk punggung lebar di belakang ambang; sisi luarnya turun bertahap
  // ke lereng, sehingga muka bukit tidak berhenti di kedua ujung kubah.
  const near = (1 - smooth((edge - 46) / 76)) * (1 - smooth((z - 244) / 117));
  const buttress = smooth((edge - 32) / 37);
  const ridge = -126 + 8 * sin(dx / 12 + z / 24) + 1.35 * wave + 2 * sin(x)
    + 26 * smooth((z - 184) / 54);
  const approach = smooth((z - 157 + 9 * buttress) / 25);
  const ramp = smooth((z - 184) / 40);
  const wall = 1 - smooth((edge - 46) / 40);
  if (z <= MOUTH.z) {
    const toe = edge <= MOUTH.half ? caveFloor(x, MOUTH.z)! : MOUTH.y + 5 + min(70,(edge - 32) * 1.4);
    const lip = toe + buttress * (wave * .52 + 2 * crag);
    y += (lip - y) * approach * near;
    y += (ridge - y) * buttress * near * smooth((z - 150 - wave) / 40);
  } else {
    y += (ridge - y) * near * (wall + (1 - wall) * (.67 + .33 * ramp));
  }
  return y;
}

export function pillars(emit: (r: Section, u: number, radius: number) => void) {
  for (const [z, u, radius] of [
    [208,-.64,2.3], [412,-.62,2.1], [438,.03,3.1], [450,.79,2.3], [468,-.68,4.2],
    [490,.01,2.5], [504,.72,1.8], [712,-.65,2.1], [890,.78,2.4], [1184,-.79,2.4],
    [1226,-.53,3.8], [1256,.73,1.7], [1508,-.11,3.8], [1542,.73,2.2],
    [1582,-.64,4.1], [1604,.04,3.4], [1636,.73,2.8],
  ]) emit(sections[(z - MOUTH.z) / STEP_Z], u, radius);
}

export function buildKarst(k: Kit) {
  const t = k.terrain;
  t.underground = { height: caveFloor, ceiling: caveRoof, below: -188, x0: 360, x1: 530, z0: MOUTH.z, z1: END };
  t.districts.push({ ...t.underground, z0: 178, floor: -220, link: { x: 462, z: 180, y: MOUTH.y },
    accepts: (x, z, y) => insideKarst(x, z, y) });
  // Bentang kecil menutup dinding dan air dalam pada ketinggian lokal saja.
  for (let j = 0; j < sections.length - 1; j++) {
    const a = sections[j], b = sections[j + 1];
    for (const side of [-1, 1]) {
      const x = bankX(a, side) - side * 1.12, next = bankX(b, side) - side * 1.12;
      k.solid((x + next) / 2, a.z + 1, Math.hypot(next - x, 2) + .32, 1.18,
        Math.atan2(-2, next - x), 0, [a.y - 62, a.y + a.h + 2]);
    }
    if (a.half > .07) {
      const waterX = bankX(a, a.channel);
      k.solid(waterX, a.z + 1, a.half * a.w * 2 + .56, 2.1, 0, 0, [a.water - 12, a.y + 5]);
    }
  }
  const end = sections[sections.length - 1];
  k.solid(end.x, END - 1, end.w * 2 + 2, 2, 0, 0, [end.y - 10, end.y + 25]);
  pillars((r, u, radius) => {
    k.solid(bankX(r, u), r.z, radius * 2.1, radius * 2.1, 0, r.y + r.h + 2, [r.y - 18, r.y + r.h + 2]);
  });
}
