/**
 * Karst Timur tembus ke atas di dua ujung.
 *
 *  - `falls`: lorong dari ceruk di balik Air Terjun Redrock, 6,5 m di bawah bibirnya, turun di dalam tebing dan lewat di bawah
 *    dasar lembah, sampai ke dinding barat gua (Twilight Passage).
 *  - `climb`: dari dinding barat Pillar Hall naik di bawah pegunungan Granite, sampai ke dasar Sky Hole.
 *  - `SKY`: lubang terbuka di hutan balik gunung. Birai melingkar di dindingnya membawa orang naik ke permukaan.
 *
 * Bentuknya (CaveTube, sinkhole) alat umum. Di berkas ini hanya letaknya di Copper Valley.
 */
import type { Kit } from './kit';
import { mulberry32 } from './mathx';
import { bush, tree } from './props';
import { CaveTube, type Point, type Station } from './caveTube';
import { bankX, caveFloor, COLS, sections, MOUTH, STEP_Z } from './karst';
import { Sinkhole } from './sinkhole';
import type { CaveLayer } from './terrain';

const stations = (rows: number[][]): Station[] => rows.map(([x, z, y, half, high]) => ({ x, z, y, half, high }));

/** Birai di balik air terjun: lantai ceruknya, dan sejauh mana ia menjorok dari mulut lorong. */
export const LEDGE = { x: 156, z0: 57, z1: 62.6, y: -6.6, half: 7.2 };
/** Kotak di mesh tebing (Willow Gorge) yang dilubangi untuk mulut lorong. */
export const FALLS_HOLE = { x0: 150, x1: 162, z0: 56, z1: 60 };

const fallsPath = stations([
  [156, 62.6, -6.6, 7.2, 4], [156, 57.5, -6.6, 6.2, 3.6], [155.4, 51, -7.4, 3.8, 3.6], [152, 38, -11, 3.4, 5], [160, 16, -19, 5.5, 8], [190, -4, -33, 4, 6],
  [234, -16, -52, 8, 13], [276, -4, -71, 4.2, 7], [303, 24, -88, 5, 8], [288, 54, -104, 4, 6], [252, 66, -121, 6.5, 10], [214, 70, -138, 4.2, 6],
  [193, 90, -152, 4, 7], [203, 116, -166, 5, 8], [230, 138, -180, 4, 6], [258, 160, -195, 5.5, 8], [284, 186, -207, 4, 6], [313, 214, -219, 6, 9],
  [344, 244, -231, 4.2, 6], [366, 280, -245, 4.5, 7], [370, 314, -258, 4, 7], [382, 338, -267, 4.4, 6.5], [400.8, 339, -270.4, 5.2, 6.8],
]);
const makeFalls = (path:Station[])=>new CaveTube('falls',path,{seed:1.7,calm:[13,5],steps:.42});
export const falls = makeFalls(fallsPath);
// Di versi 6 teras mengikuti ambang baru. Turunkan juga kubah lorong di bawah kolam dalam.
// Enam stasiun berikutnya menyatu kembali dengan lorong asli di bawah benteng.
const floors = [-21.7,-21.7,-25.32,-32.5,-38.6,-41];
export const deepFalls = makeFalls(fallsPath.map((p,i)=>({...p,y:floors[i]??p.y})));
export const deepLedge = {...LEDGE, y:floors[0]};

export const SKY = new Sinkhole({ x: 152, z: 792, r: 20, y: -39, ledge: 4.6, from: -35, sweep: -290, door: 13, doorHigh: 8, seed: 3 });

export const climb = new CaveTube('climb', stations([
  [422, 482, -315.4, 6, 20], [409, 490, -311, 5.2, 13], [384, 492, -301.5, 5, 8], [352, 480, -289, 7.5, 12], [320, 486, -276, 4.4, 7], [304, 512, -262, 4.2, 7],
  [322, 544, -247, 9, 15], [354, 562, -232, 4.4, 7], [372, 592, -217, 4.2, 8], [352, 624, -202, 6, 9], [314, 632, -186, 4.2, 6], [276, 630, -170, 9, 16],
  [244, 644, -155, 4.4, 7], [232, 678, -140, 4.2, 8], [252, 710, -125, 6, 9], [284, 728, -110, 4.2, 7], [298, 758, -95, 4.4, 7], [278, 784, -80, 7, 11],
  [244, 796, -65, 4.2, 7], [208, 791, -52, 4.4, 7], [172, 792, -39, 4.6, 8],
]), { seed: 4.1, calm: [7, 7], steps: 0.42 });

/** Pintu di dinding barat gua lama: baris z0..z1 di atap `sections`, dari tepi sampai kolom `cols`. */
export interface Door { z0: number; z1: number; cols: number }
export const DOORS: Record<'falls' | 'climb', Door> = {
  falls: { z0: 334, z1: 344, cols: 4 },
  climb: { z0: 476, z1: 488, cols: 1 },
};
const row = (z: number) => sections[(z - MOUTH.z) / STEP_Z];
/** Apakah sel atap (kolom i, baris j menurut riverGrid) terbuka untuk pintu. */
export const doorCell = (x: number, z: number) => Object.values(DOORS).some((d) => z > d.z0 && z <= d.z1 && x <= bankX(row(z), (2 * d.cols) / COLS - 1) + 1e-6);
/** Dekat pintu tidak ada stalagmit atau reruntuhan yang menghalangi. */
export const nearDoor = (x: number, z: number) => Object.values(DOORS).some((d) => z > d.z0 - 2 && z < d.z1 + 2 && x < bankX(row(Math.max(d.z0, Math.min(d.z1, 2 * Math.round(z / 2)))), -1) + 9);
export const doorAt = (z: number) => Object.values(DOORS).some((d) => z >= d.z0 && z < d.z1);

/** Bagi rata sebuah garis patah jadi n titik. Semua sudut aslinya tetap ada, jadi jahitannya rapat. */
export function spread(line: Point[], n: number): Point[] {
  const parts = line.slice(1).map((b, i) => ({ a: line[i], b, k: 1, l: Math.hypot(b[0] - line[i][0], b[1] - line[i][1], b[2] - line[i][2]) }));
  for (let left = n - 1 - parts.length; left > 0; left--) parts.reduce((x, y) => (y.l / y.k > x.l / x.k ? y : x)).k++;
  const out: Point[] = [line[0]];
  for (const { a, b, k } of parts) for (let i = 1; i <= k; i++) out.push([0, 1, 2].map((c) => a[c] + ((b[c] - a[c]) * i) / k) as Point);
  return out;
}
/** Tepi pintu di gua lama, dari z kecil ke z besar: ambang (lantai) dan bingkai (atap). */
export function doorway(d: Door) {
  const sill: Point[] = [], frame: Point[] = [], point = (z: number, i: number): Point => [bankX(row(z), (2 * i) / COLS - 1), row(z).roof[i], z];
  for (let z = d.z0; z <= d.z1; z += STEP_Z) sill.push([bankX(row(z), -1), row(z).heights[0], z]);
  for (let i = 0; i <= d.cols; i++) frame.push(point(d.z0, i));
  for (let z = d.z0 + STEP_Z; z <= d.z1; z += STEP_Z) frame.push(point(z, d.cols));
  for (let i = d.cols - 1; i >= 0; i--) frame.push(point(d.z1, i));
  return { sill, frame };
}
const seam = (hole: { sill: Point[]; frame: Point[] }, n: number, flip: boolean) => {
  const floor = spread(hole.sill, n + 1), roof = spread(hole.frame, n + 1);
  return flip ? { floor: floor.reverse(), roof: roof.reverse() } : { floor, roof };
};
// Melintang positif = kiri orang yang berjalan. Lorong air terjun datang ke timur (kiri = utara, z kecil), lorong naik
// berangkat ke barat (kiri = selatan, z besar).
falls.sew('finish', seam(doorway(DOORS.falls), falls.cols, true), 6);
deepFalls.sew('finish', seam(doorway(DOORS.falls),deepFalls.cols,true),6);
climb.sew('start', seam(doorway(DOORS.climb), climb.cols, false), 9);
climb.sew('finish', seam(SKY.doorway(), climb.cols, false), 5);

const LINKS = [falls, climb];
export { LINKS };

export function linkZone(x: number, z: number, y: number, redrock=false): string | undefined {
  if (y < -1 && SKY.inside(x, z)) return 'Sky Hole';
  for (const t of (redrock ? [deepFalls,climb] : LINKS)) {
    const roof = t.roofAt(x, z);
    if (roof === undefined || y > roof || y < t.floorAt(x, z)! - 3) continue;
    return t !== climb ? (t.distanceAt(x, z)! < 14 ? 'Behind Redrock Falls' : 'East Karst · Falls Passage') : 'East Karst · Long Climb';
  }
  return undefined;
}

const spot = (id: string, label: string, t: CaveTube, d: number) => ({ id, label, ...t.middle(d) });
export const linkSpots = [
  spot('fallsLedge', 'Behind Redrock Falls', falls, 3),
  spot('fallsPassage', 'East Karst · Falls Passage', falls, 122),
  spot('longClimb', 'East Karst · Long Climb', climb, 262),
  { id: 'skyHole', label: 'Sky Hole · Bottom', x: SKY.x + 9, z: SKY.z, y: SKY.height(SKY.x + 9, SKY.z), headingDeg: -90 },
  { id: 'skyRim', label: 'Sky Hole · Rim', ...SKY.exit(6) },
];

/** Dinding padat, lapisan pijakan, dan jalur pencarian. Tanpa gambar. */
export function buildLinks(k: Kit, redrock = false, surface?: (x:number,z:number)=>number) {
  const passage = redrock ? deepFalls : falls, ledge=redrock ? deepLedge : LEDGE;
  const t = k.terrain;
  for (const tube of [passage,climb]) {
    const layer = tube.layer();
    t.caves.push(layer);
    for (let i = 0; i < tube.rows.length - 1; i++) {
      const a = tube.rows[i], b = tube.rows[i + 1];
      for (const side of [-1, 1]) {
        const ax = a.x + a.rx * side * (a.half - 0.75), az = a.z + a.rz * side * (a.half - 0.75), bx = b.x + b.rx * side * (b.half - 0.75), bz = b.z + b.rz * side * (b.half - 0.75);
        k.solid((ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) + 0.3, 1, Math.atan2(az - bz, bx - ax), 0, [Math.min(a.y, b.y) - 2, Math.max(a.y + a.high, b.y + b.high) + 1]);
      }
    }
  }
  // Tepi luar birai: selangkah lagi jatuh 150 meter.
  k.solid(LEDGE.x, LEDGE.z1 - 0.2, LEDGE.half * 2, 0.5, 0, 0, [ledge.y - 1, ledge.y + 1.1]);
  t.pits.push(SKY);
  SKY.walls((x, z, w, d, yaw, y) => k.solid(x, z, w, d, yaw, 0, y));
  dress(k, passage, ledge, surface);
  const near = (tube: CaveTube) => (x: number, z: number, y: number) => {
    const roof = tube.roofAt(x, z);
    return roof !== undefined && y <= roof && y >= tube.floorAt(x, z)! - 1.5;
  };
  const inKarst = (d: Door) => {
    // Selangkah di dalam ambang: masih terjangkau dari kedua sisi.
    const z = (d.z0 + d.z1) / 2, r = row(z - (z % STEP_Z)), x = bankX(r, -1) + 0.7;
    return { x, z: r.z, y: caveFloor(x, r.z)! };
  };
  const foot = { x: SKY.x + SKY.r - 0.8, z: SKY.z };
  // Kisinya lebih luas sedikit dari lorongnya, supaya pintu di seberang ambang ikut terjangkau.
  const [down, up] = t.caves.slice(-2), room = (c: CaveLayer) => ({ x0: c.x0 - 4, z0: c.z0 - 4, x1: c.x1 + 4, z1: c.z1 + 4, cave: c, maxNodes: 400000 });
  t.districts.push(
    { ...room(down), floor: -140, link: inKarst(DOORS.falls), accepts: near(passage) },
    { ...room(up), floor: -180, link: inKarst(DOORS.climb), accepts: near(climb), doors: [{ ...foot, y: SKY.height(foot.x, foot.z) }] },
  );
}

/** Batu, akar, dan tumbuhan di dua tempat yang kena langit: ceruk di balik air terjun dan Sky Hole. */
function dress(k: Kit, falls: CaveTube, LEDGE: typeof deepLedge, surface?: (x:number,z:number)=>number) {
  const rnd = mulberry32(7741), { x: cx, z: cz } = SKY, rad = Math.PI / 180, at = (a: number, r: number) => [cx + r * Math.cos(a * rad), cz + r * Math.sin(a * rad)] as const;
  const stone = (x: number, y: number, z: number, size: number, flat = 0.8) => k.rock(rnd() < 0.6 ? 'rockDark' : 'rock', x, y, z, size * (0.9 + rnd() * 0.4), size * flat, size * (0.8 + rnd() * 0.4), rnd() * 6);
  // Ceruk: batu di kedua sisi mulut lorong dan sepanjang bibir birai.
  for (let i = 0; i <= 14; i++) {
    const u = (2 * i) / 14 - 1, size = 0.28 + 0.3 * rnd() + 0.35 * Math.abs(u) ** 3;
    stone(LEDGE.x + u * (LEDGE.half - 0.4), LEDGE.y - 0.05 + 0.12 * size, LEDGE.z1 - 0.15 - 0.25 * rnd(), size, 0.75);
  }
  // Kaki dinding ceruk: bongkah besar di pojok, mengecil ke arah birai. Semuanya menapak di lantai.
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
    const t = i / 8, size = 0.95 - 0.55 * t + rnd() * 0.25, x = LEDGE.x + side * (4.4 + 1.9 * t + rnd() * 0.5), z = 55.9 + 5.6 * t;
    stone(x, (falls.floorAt(x, z) ?? LEDGE.y + 0.9) + size * 0.18, z, size, 0.85);
  }
  // Bibir sungai di atas mulut lorong: batu yang terjepit di tepi dasar sungai, separuhnya tertanam.
  for (let x = -5.6; x < 5.8;) {
    const size = 0.28 + rnd() ** 1.7 * 1.15;
    const inset = rnd() * 0.22, z = 55.8 + rnd() * 0.5;
    const y = surface ? surface(LEDGE.x + x, z) : -2.02;
    stone(LEDGE.x + x, y - inset, z, size, 0.45 + rnd() * 0.35);
    x += size * (0.7 + rnd() * 0.9);
  }
  // Bibir Sky Hole: batu, semak, dan pohon yang akarnya menggantung ke dalam.
  const end = SKY.spec.from + SKY.spec.sweep, away = (a: number) => Math.abs(((((a - end + 180) % 360) + 360) % 360) - 180);
  for (let a = 0; a < 360; a += 7) {
    const b = a + rnd() * 5;
    if (away(b) < 15) continue;
    const size = 0.35 + rnd() ** 2 * 1.15, [x, z] = at(b, SKY.rim(b) + 0.9 + rnd() * 0.8);
    stone(x, size * 0.12, z, size, 0.7);
    if (rnd() < 0.55) {
      const [bx, bz] = at(b + 3, SKY.rim(b + 3) + 1.6 + rnd() * 2.2);
      bush(k, bx, -0.05, bz, 0.45 + rnd() * 0.7);
    }
  }
  for (const [a, out, size, pine] of [[62, 4.5, 1.1, 1], [98, 5.5, 1.5, 0], [131, 4, 1.25, 1], [171, 6, 1.7, 1], [205, 4.2, 1.1, 0], [238, 6.5, 1.5, 1], [277, 4.6, 1.3, 1], [318, 6, 1.6, 0], [352, 5, 1.2, 1]]) {
    const [x, z] = at(a, SKY.rim(a) + out);
    tree(k, x, z, size, !!pine, rnd());
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 360 + rnd() * 9, r = SKY.rim(a), len = 1.6 + rnd() * 5.5, sway = rnd() * 2.4 - 1.2;
    if (away(a) < 16) continue;
    const p = (d: number, y: number, s: number) => { const [x, z] = at(a + s, d); return [x, y, z] as [number, number, number]; };
    k.tube('trunk', [p(r + 1.1, 0.05, 0), p(r + 0.1, -0.1, 0), p(r - 0.35, -len * 0.35, sway * 2), p(r - 0.2, -len * 0.7, sway * 4), p(r - 0.45, -len, sway * 5)], 0.025 + rnd() * 0.05, 14, 6);
  }
  // Birai: batu di tepi dalamnya, rumput dan semak kecil di pangkal dinding.
  for (let d = 3; d < Math.abs(SKY.spec.sweep) - 12; d += 4.6) {
    const a = SKY.spec.from + Math.sign(SKY.spec.sweep) * (d + rnd() * 2), { width, y } = SKY.ramp(a), rim = SKY.rim(a), size = 0.24 + rnd() * 0.32;
    const [x, z] = at(a, rim - width + 0.1);
    stone(x, y + size * 0.2, z, size, 0.85);
    if (rnd() < 0.5) {
      const [bx, bz] = at(a, rim - 0.35 - rnd() * 0.5);
      bush(k, bx, y - 0.1, bz, 0.22 + rnd() * 0.36);
    }
  }
  // Dasar: runtuhan atap lama, genangan, dan yang tumbuh di bawah cahaya.
  for (let i = 0; i < 26; i++) {
    const x = cx - 7 + (rnd() - 0.5) * 11, z = cz - 5 + (rnd() - 0.5) * 9, size = 0.3 + rnd() ** 2 * 1.9;
    if (Math.hypot(x - cx, z - cz) < SKY.r - 6) stone(x, SKY.height(x, z) + size * 0.25, z, size);
  }
  // Bingkai pintu lorong: bongkah tertanam di dinding, paling besar di kedua sudut atas, jadi bukaannya membulat.
  const { door, doorHigh } = SKY.spec, rise = doorHigh + 0.4;
  for (const [a, up, size] of [[-1, 0.4, 1.5], [-1.03, 2.4, 1.15], [-1.02, 4.3, 1.35], [-0.92, 6.4, 2.1], [-0.55, rise, 1.6], [-0.1, rise + 0.3, 1.15], [0.36, rise + 0.1, 1.45], [0.8, 6.9, 2.3], [1.03, 4.9, 1.5], [1.02, 2.9, 1.1], [1.02, 0.7, 1.7], [-1.35, 0.2, 1.9], [1.4, 0.3, 1.5], [-1.6, 1.8, 1.1]]) {
    const [x, z] = at(a * door, SKY.r + 0.35 * size);
    stone(x, SKY.y + up, z, size, 0.92);
  }
  for (let i = 0; i < 60; i++) {
    const a = rnd() * 360, r = 2 + rnd() * (SKY.r - 7), [x, z] = at(a, r), y = SKY.height(x, z);
    if (Math.abs(z - cz) < 1.6 && x > cx - 2) continue;
    if (Math.hypot((x - cx + 1.5) / 3.4, (z - cz - 4) / 2.9) < 1) {
      if (rnd() < 0.5) k.plant('reed', x, y, z, 0.6 + rnd() * 0.7, i);
    } else if (i % 3) k.plant('greens', x, y, z, 0.25 + rnd() * 0.35, i);
    else bush(k, x, y - 0.05, z, 0.2 + rnd() * 0.5);
  }
  k.plant('log', cx + 1, SKY.height(cx + 1, cz - 6) + 0.05, cz - 6, 0.5, 3, { yaw: 0.6, long: 2.2 });
}
