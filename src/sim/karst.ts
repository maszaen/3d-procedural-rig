/** Gua Karst Timur. +Z ke selatan. Penampang sungai dan jalur kering
 * memakai baris yang sama untuk mesh, navigasi, dan pijakan karakter. */
import type { Kit } from './kit';
import { POST, postColliders } from './watchPost';

export const MOUTH = { x: 452, z: 182, y: -218, half: 32 };
export const END = 1682;
export const STEP_Z = 2, COLS = 32;
const { sin, cos, abs, min, max } = Math;
export function smooth(t: number) {
  t = max(0, min(t, 1));
  return t * t * (3 - 2 * t);
}

export const valleyEdge = 576;
export const BROW = 58; // batas bidang transisi, kelipatan grid 2 m
export function eastRim(z: number) {
  return valleyEdge - 16 + 6*sin(z/31) + 5*cos(z/13) + 2*sin(z/4.6);
}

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

// Menghadap selatan, +X di kiri. Dua penampang baru melebar dari
// teras kering yang sama, lalu batuan di antaranya turun hingga lantai.
export const HALL = 886, FORK = 950;

const at = (rows: Section[], z: number) => rows[(z - rows[0].z) / STEP_Z];
const lip = bankX(at(sections, FORK), 1);
const splitY = at(sections, FORK).y;
const centerline = [
  [FORK, lip+14, 14, 21, splitY], [1000,489,10,14,-514], [1064,526,21,30,-533],
  [1130,543,12,16,-548], [1210,557,22,29,-563], [1290,520,13,13,-578],
  [1360,507,10,16,-599], [1416,548,29,37,-610], [1460,566,57,60,-610],
  [1520,592,65,70,-610], [1576,590,46,43,-610], [1618,569,18,24,-610],
];
const leftline = [
  [FORK,lip+40,12,15,splitY], [1016,551,8,12,-506], [1090,595,19,34,-532],
  [1150,620,10,15,-547], [1220,661,24,34,-558], [1302,599,11,18,-583],
  [1376,638,16,14,-603], [1444,701,13,18,-626], [1518,732,27,51,-641],
  [1610,660,10,16,-658], [1684,625,18,21,-665], [1770,689,12,17,-681],
  [1844,735,22,35,-685], [1910,684,9,14,-696], [1984,651,13,16,-705],
  [2028,689,15,13,POST.y], [2050,POST.x,24,22,POST.y], [2080,POST.x,25,26,POST.y],
  [2114,712,13,14,-708], [2156,730,9,10,-717], [2200,703,16,19,-724],
];

function passage(line: number[][], parent: Section[]) {
  const middle = parent === sections;
  const rows: Section[] = [];
  let segment = 0;
  for (let z = HALL; z <= line[line.length-1][0]; z += STEP_Z) {
    while (z > line[segment+1][0]) segment++;
    const a = line[segment], b = line[segment+1];
    const t = max(0,(z-a[0])/(b[0]-a[0]));
    const blend = (i: number) => a[i] + (b[i]-a[i])*smooth(t);
    const bend = smooth((z-FORK)/35);
    const flat = middle ? 0 : 1-smooth((abs(z-POST.z)-19)/17);
    const lake = middle ? smooth((z-1418)/50) * smooth((1610-z)/48) : 0;
    const half = lake * (.705 + .04*sin(z*.21) + .03*cos(z*.39));
    const channel = .049*sin(z*.11);
    let x = blend(1) + (1-flat)*bend*(2.1*sin(z/11)+.65*sin(z/4.2));
    let w = blend(2) * (1 + bend*(.065*sin(z/9)+.025*cos(z/4)));
    const h = blend(3) * (1 + bend*(.14*sin(z/13)+.05*cos(z/5)));
    let y = a[4] + (b[4]-a[4])*t;
    const fan = smooth((z-HALL)/(FORK-HALL));
    const opening = smooth((z-HALL)/24)*smooth((FORK-z)/10);
    const join = at(parent, min(z,FORK));
    if (z <= FORK) {
      w *= fan;
      x = bankX(join,1)+w;
      y = join.y;
    }
    const heights = new Float32Array(COLS+1), roof = new Float32Array(COLS+1);
    for (let i=0; i<=COLS; i++) {
      const u = i*2/COLS-1, px = x+u*w;
      const edge = smooth((abs(u)-.64)/.36);
      const strata = sin(px*.47+z*.28)+.65*cos(px*.96-z*.47);
      const rim = edge * (u < 0 || middle ? 1-opening : 1);
      const bank = smooth((half+.065-abs(u-channel))/.14)*lake;
      const grade = (.07*strata + .22*strata*smooth(abs(u)*2)) * (1-flat);
      heights[i] = y + fan * (grade + rim*(min(w*.19,5)+.7*strata) - bank*9);
      const arch = Math.pow(max(0,1-u*u), .56);
      const folds = 1+.094*sin(px*.52+z*.17)+.047*cos(z*.69-u*4)+.069*cos(11*u+z/8);
      roof[i] = heights[i]+fan*arch*(h*folds+y-heights[i]);
      if (z <= FORK) {
        const apron = smooth((z-HALL)/26);
        heights[i] = lerpEdge(join.heights[COLS], heights[i], apron*smooth(i/4));
        roof[i] = lerpEdge(join.roof[COLS], roof[i], apron*smooth(i/8));
        if (middle) roof[i] += opening*(18+1.7*cos(z*.58))*smooth((i-23)/9);
        else if (i === COLS) roof[i] = heights[i];
      }
    }
    rows.push({ x,y,z,w,h,heights,roof,water:y-.8,channel,half });
  }
  return rows;
}
function lerpEdge(a: number, b: number, t: number) { return a+(b-a)*t; }

for (let z=HALL; z<=FORK; z+=STEP_Z) {
  const r = at(sections,z);
  const open = smooth((z-HALL)/22)*smooth((FORK-z)/10);
  for (let i=COLS-5; i<=COLS; i++) {
    const amount = open*smooth((i-COLS+5)/5);
    r.heights[i] += (r.y-r.heights[i])*amount;
    r.roof[i] += (23+1.7*sin(z*.4))*amount;
  }
}
export const center = passage(centerline,sections);
export const left = passage(leftline,center);
export const passages = [sections,center,left];
const farEnd = left[left.length-1].z;

// Interpolasi dua segitiga pada sel trapesium, termasuk di bagian yang menyempit.
function sample(rows: Section[], x: number, z: number, key: 'heights' | 'roof') {
  if (z < rows[0].z || z > rows[rows.length-1].z) return undefined;
  const row = (z - rows[0].z) / STEP_Z;
  const k = min(rows.length - 2, Math.floor(row)), t = row - k;
  const a = rows[k], b = rows[k + 1];
  const half = a.w + (b.w - a.w) * t;
  if (half <= 0) return undefined;
  const offset = x - (a.x + (b.x - a.x) * t);
  // Hindari celah pembulatan tepat pada rusuk yang dipakai dua penampang.
  if (abs(offset) > half + 1e-8) return undefined;
  const u = min(1,max(-1,offset/half));
  const p = (u + 1) * COLS * .5;
  const i = min(COLS - 1, Math.floor(p)), d = (p - i) * half;
  const da = a.w ? max(0, d - t * b.w) / a.w : 0, db = min(t, d / b.w);
  return (1 - t - da) * a[key][i] + da * a[key][i + 1]
    + (t - db) * b[key][i] + db * b[key][i + 1];
}

function interpolate(x: number, z: number, key: 'heights' | 'roof') {
  if (x < 360 || x > 780 || z < MOUTH.z || z > farEnd) return undefined;
  return sample(sections,x,z,key) ?? sample(center,x,z,key) ?? sample(left,x,z,key);
}

export const caveFloor = (x: number, z: number) => interpolate(x, z, 'heights');
export const caveRoof = (x: number, z: number) => interpolate(x, z, 'roof');

export function insideKarst(x: number, z: number, y: number) {
  return y < -188 && y <= (caveRoof(x, z) ?? -Infinity);
}

const places: [number, string][] = [
  [182, 'Cave Mouth'], [274, 'Twilight Passage'], [378, 'Pillar Hall'],
  [550, 'Underground River'], [808, 'Waterfall Cliff'], [HALL, 'Three-Way Junction'], [FORK, 'West Passage'], [1096, 'Pale Lake'],
  [1320, 'Limestone Cleft'], [1460, 'Deepest Chamber'],
];
export function caveZone(z: number, x?: number) {
  if (x !== undefined && z >= FORK) {
    if (sample(center,x,z,'heights') !== undefined)
      return 'East Karst · ' + (z < 1416 ? 'Middle Passage' : 'Mirror Lake');
    if (sample(left,x,z,'heights') !== undefined)
      return 'East Karst · ' + (z < 1530 ? 'Winding Passage' : z < 2028 ? 'East Bend' : z < 2100 ? 'Guard Post' : 'Silent Cleft');
  }
  let i = places.length - 1;
  while (i && z < places[i][0]) i--;
  return 'East Karst · ' + places[i][1];
}
export const caveSpots = [300, 416, 650, 838, 922, 1198, 1544].map(z => {
  const i = (z - MOUTH.z) / STEP_Z, x = z === 922 ? 464 : pathX(sections[i]);
  const headingDeg = z === 922 ? 0 : Math.atan2(pathX(sections[i + 5]) - x - 6, 10) * 180 / Math.PI;
  return { id: 'karst' + z, label: caveZone(z), x, z, y: caveFloor(x, z)!, headingDeg };
});

for (const [rows,z] of [[center,1080],[center,1422],[left,1220],[left,1770],[left,2050],[left,2192]] as const) {
  const r = at(rows,z), x = r.x;
  const headingDeg = z === 2192 ? 160 : Math.atan2(at(rows,z+8).x-x, 8) * 180/Math.PI;
  caveSpots.push({ id:'karst'+z, label:caveZone(z,x), x,z,y:caveFloor(x,z)!,headingDeg });
}

// Bentuk punggung di sebelah selatan pintu. Garis potong z=182/184
// dijahit ke lengkungan batu di mesh, tanpa bidang yang melintang di mulut.
export function eastValley(x: number, z: number, original: number) {
  if (x <= 184) return original;
  const dx = x - MOUTH.x;
  const rim = eastRim(z);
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
    smooth((z - 60) / 65) * (1 - smooth((z - 288) / 82)) * (1 - smooth((x - 495) / (rim - 502)));
  // Teras barat menuju gerbang, menghindari lereng utara dan jepitan tebing.
  const track = 206 - 73 * smooth((x - 220) / 202);
  const valley = smooth((x - 188) / 18) * (1 - smooth((x - 455) / 38)) * (1 - smooth((abs(z - track) - 6) / 14));
  y += (terrace - y) * valley;
  const edge = abs(dx);
  // Bentuk punggung lebar di belakang ambang; sisi luarnya turun bertahap
  // ke lereng, sehingga muka bukit tidak berhenti di kedua ujung kubah.
  const near = (1 - smooth((edge - 46) / (dx > 0 ? 47 : 76))) * (1 - smooth((z - 244) / 117));
  const buttress = smooth((edge - MOUTH.half) / (BROW - MOUTH.half));
  const ridge = -126 + 8 * sin(dx / 12 + z / 24) + 1.35 * wave + 2 * sin(x)
    + 26 * smooth((z - 184) / 54);
  // Sisi luar memakai permukaan yang sama di kedua sisi sambungan.
  // Di ujung bibir, pengaruh ambang dan tonjolan dinding habis bersamaan.
  const base = y + (ridge - y) * near * smooth((z - 157 - wave * .45) / 23);
  if (z > MOUTH.z || edge >= BROW) return base;
  const toe = edge <= MOUTH.half ? caveFloor(x, MOUTH.z)! : MOUTH.y + 5 + (edge - MOUTH.half) * .55;
  const approach = smooth((z - 157 + 8 * buttress) / (25 - 8 * buttress));
  y = y + (toe - y) * approach * (1 - buttress) + (base - y) * buttress;
  return y;
}

export function pillars(emit: (r: Section, u: number, radius: number) => void) {
  for (const [z, u, radius] of [
    [208,-.64,2.3], [412,-.62,2.1], [438,.03,3.1], [450,.79,2.3], [468,-.68,4.2],
    [490,.01,2.5], [504,.72,1.8], [712,-.65,2.1], [890,.78,2.4], [1184,-.79,2.4],
    [1226,-.53,3.8], [1256,.73,1.7], [1508,-.11,3.8], [1542,.73,2.2],
    [1582,-.64,4.1], [1604,.04,3.4], [1636,.73,2.8],
  ]) emit(at(sections,z),u,radius);
  // Pilar beralur di pangkal kedua penyekat lorong.
  emit(at(sections,FORK),1,2.72);
  emit(at(center,FORK),1,2.18);
  for (const [z,u,radius] of [[1062,-.56,1.5],[1188,.71,1.7],[1474,.56,3.2],[1506,-.36,4.1],[1532,-.49,2.4],[1560,.29,3.8]])
    emit(at(center,z),u,radius);
  for (const [z,u,radius] of [[1090,.6,1.7],[1228,-.56,1.9],[1514,.53,2.3],[1530,-.59,2.4],[1688,.59,1.4],[1848,-.57,2.5],[2068,.77,1.8],[2078,-.7,2.2]])
    emit(at(left,z),u,radius);
}

/** `door` = baris z yang dinding baratnya terbuka untuk lorong lain (karstLinks.ts). */
export function buildKarst(k: Kit, door: (z: number) => boolean = () => false) {
  const t = k.terrain;
  t.underground = { height: caveFloor, ceiling: caveRoof, below: -188, x0: 360, x1: 780, z0: MOUTH.z, z1: farEnd };
  t.districts.push({ ...t.underground, maxNodes: 600000, z0: 178, floor: -220, link: { x: 462, z: 180, y: MOUTH.y },
    accepts: (x, z, y) => insideKarst(x, z, y) });
  // Bentang kecil menutup dinding dan air dalam pada ketinggian lokal saja.
  for (const rows of passages) addBoundaries(k,rows,door);
  postColliders(k);
  pillars((r, u, radius) => {
    k.solid(bankX(r, u), r.z, radius * 2.1, radius * 2.1, 0, r.y + r.h + 2, [r.y - 18, r.y + r.h + 2]);
  });
}

function addBoundaries(k: Kit, rows: Section[], door: (z: number) => boolean) {
  for (let j = 0; j < rows.length - 1; j++) {
    const a = rows[j], b = rows[j + 1];
    for (const side of [-1, 1]) {
      if (a.z >= HALL && a.z < FORK &&
        !(rows === sections && side === -1 || rows === left && side === 1)) continue;
      if (rows === sections && side === -1 && door(a.z)) continue;
      const x = bankX(a, side) - side * 1.12, next = bankX(b, side) - side * 1.12;
      k.solid((x + next) / 2, a.z + 1, Math.hypot(next - x, 2) + .32, 1.18,
        Math.atan2(-2, next - x), 0, [a.y - 62, a.y + a.h + 2]);
    }
    if (a.half > (rows === center ? .04 : .07)) {
      const waterX = bankX(a, a.channel);
      const width = 2*a.w*(a.half + (rows === center ? .038 : 0));
      k.solid(waterX, a.z + 1, width + .56, 2.1, 0, 0, [a.water - 12, a.y + 5]);
    }
  }
  const end = rows[rows.length - 1];
  k.solid(end.x, end.z - 1, end.w * 2 + 2, 2, 0, 0, [end.y - 10, end.y + 25]);
}
