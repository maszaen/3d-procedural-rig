/** Jurang selatan. Mesh dan kaki memakai segitiga yang sama, termasuk jalan
 * berkelok di tebing barat. Datum pusat kota = 0, Willow Bend = -160 m. */
import * as THREE from 'three';
import { cliff } from '../assets/cliff';
import { Kit } from './kit';
import { mulberry32 } from './mathx';
import { EAST, WEST, LAKE_Z, riverGrid, addSpray } from './watershed';
import { bush, tree } from './props';
import { lane, addTrails } from './trails';
import { buildKarst, eastValley, MOUTH, BROW, valleyEdge, eastRim } from './karst';
import { addKarst } from './limestone';
import { bankClearance, channelAt, reachHeight, REACH } from './redrockReach';
import { buildLinks, doorAt, FALLS_HOLE, LEDGE, deepLedge } from './karstLinks';
import { TRACK_X } from './railway';

export const FLOOR = -160;
export const CUT = { x0: -320, x1: valleyEdge, z0: LAKE_Z, z1: 464 };
export const CEDAR_DECK = FLOOR + 1.1;
const STEP = 2;
const nx = (CUT.x1 - CUT.x0) / STEP, nz = (CUT.z1 - CUT.z0) / STEP;
const streams = [{ x: -248, half: 3.15 }, WEST, EAST];
const clamp = (v: number) => Math.max(0, Math.min(1, v));
function ease(t: number) {
  const a = clamp(t);
  return a * a * (3 - 2 * a);
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const trunk = (x: number) => 289 + 7 * Math.sin(x / 26) + 3 * Math.sin(x / 11);
const riverY = (x: number) => FLOOR - 0.16 - (EAST.x - x) * 0.0013;
const falls = 58, landing = 94;

export function streamAt(r: typeof streams[number], z: number, redrock = false) {
  const plunge = clamp((z - falls) / (landing - falls));
  const y = z < falls ? 0.03 - 0.0004 * (z - LAKE_Z)
    : mix(0.0188, FLOOR - 0.05, plunge * plunge)
      - (FLOOR - 0.05 - riverY(r.x)) * clamp((z - landing) / (trunk(r.x) - landing));
  if(redrock && r===EAST && z<landing){
    const a = channelAt(Math.min(z,falls));
    return {x:a.center,y:mix(a.level,FLOOR-.05,plunge*plunge),w:a.half+6*Math.exp(-(((z-102)/12)**2)),plunge,pool:Math.exp(-(((z-102)/12)**2))};
  }
  const curve = ease((z - 114) / 42) * (1 - ease((z - 239) / 38));
  const x = r.x + curve * (4 * Math.sin(z / 21) + 1.6 * Math.cos(z / 8));
  const pool = Math.exp(-(((z - 102) / 12) ** 2));
  const w = mix(r.half, r === EAST ? 7 : 3.4, ease((z - LAKE_Z) / 28)) + pool * 6;
  return { x, y, w, plunge, pool };
}

// Cekungan bertingkat dengan lapisan batu yang tersingkap pada lereng curam.
function rockFace(x: number, z: number) {
  const wave = 7 * Math.sin(x / 15) + 3.8 * Math.sin(x / 6) + 2 * Math.cos(x / 3);
  const abutment = ease((Math.abs(x - TRACK_X) - 7) / 22);
  const near = 54 + abutment * (wave - 5 * Math.cos(x / 39) - 9 * Math.exp(-(((x - 12) / 13) ** 2)));
  const far = 442 - abutment * (wave + 10 + 8 * Math.cos(x / 37));
  const ribs = Math.sin(x / 9 + 0.4 * Math.cos(z / 8)) + 0.56 * Math.sin(x / 3.8 + Math.cos(z / 17));
  const rough = 0.064 * ribs + 0.025 * Math.sin(x / 2.5 + z / 6) + 0.009 * Math.cos(x * 4.76 - z * 2.37);
  const t = Math.min((z - near) / (151 - near), (far - z) / (far - 335),
    (x + 320) / (50 + 6 * Math.sin(z / 23)), (eastRim(z) - x) / (93 + 23 * Math.sin(z / 35)));
  const f = clamp(t + (rough + 0.017 * Math.sin(x / 19 + 0.8 * z)) * Math.sin(Math.PI * clamp(t)));
  return FLOOR * (0.22 * ease(f / 0.19) + 0.42 * ease((f - 0.21) / 0.3)
    + 0.18 * ease((f - 0.54) / 0.19) + 0.18 * ease((f - 0.7) / 0.3));
}

// Jalan gerobak mengikuti punggung bukit, dengan lima lintasan yang berbeda
// panjangnya. Tinggi mengikuti jarak tempuh, termasuk di tikungan balik.
export const descent = lane(6.6, [-220, 30], [-220, 55], [-215, 62], [-197, 63], [-163, 57],
  [-135, 60], [-112, 57], [-104, 62], [-105, 70], [-115, 75], [-143, 82], [-176, 80],
  [-200, 87], [-215, 89], [-222, 96], [-219, 102], [-206, 106], [-184, 103], [-150, 109],
  [-122, 99], [-111, 102], [-108, 111], [-115, 118], [-134, 122], [-156, 130], [-193, 125],
  [-208, 130], [-210, 139], [-200, 146], [-179, 153], [-151, 151], [-125, 157], [-111, 168],
  [-114, 186], [-111, 201], [-104, 205], [-96, 206]);
const grade = descent.line.map(p => FLOOR * clamp((p.s - 30) / (descent.length - 86)));
function cutRoad(x: number, z: number, y: number) {
  if (x < -244 || x > -83 || z > 193) return y;
  let nearest = 22 ** 2, bed = y, sum = 0, weights = 0;
  for (let i = 0; i < descent.line.length; i++) {
    const p = descent.line[i];
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d >= 22 ** 2) continue;
    if (d < nearest) { nearest = d; bed = grade[i]; }
    const weight = (1 - d / 22 ** 2) ** 2;
    weights += weight;
    sum += grade[i] * weight;
  }
  if (!weights) return y;
  const distance = Math.sqrt(nearest);
  const ledge = ease((distance - 4.7) / 5.4);
  const rock = Math.sin(x / 2.9 + z / 4) + 0.4 * Math.sin(x / 1.7 - z * 1.15);
  const hillside = mix(sum / weights, y, ease((distance - 6) / 14)) + 2 * rock;
  return mix(bed, hillside, ledge);
}

function elevation(x: number, z: number, redrock=false) {
  let y = cutRoad(x, z, rockFace(x, z));
  if (z < 316) for (const r of streams) {
    if(redrock && r===EAST && z<=falls && x>=REACH.x0 && x<=REACH.x1) {
      const bank = reachHeight(x,z);
      if(z===LAKE_Z) return bank;
      const a=channelAt(z);
      const recess=ease((z-51)/7)*(1-ease((Math.abs(x-a.center)-6)/3));
      y=Math.min(y,bank - 5*recess);
      continue;
    }
    if (Math.abs(x - r.x) > 35 || z > trunk(r.x) + 6) continue;
    const a = streamAt(r, z,redrock);
    const d = Math.abs(x - a.x) - a.w;
    // Cekungan di balik air terjun mundur dari lintasan parabola air.
    const bed = z < landing ? Math.min(0, streamAt(r, z + 6 * ease((z - 51) / 7),redrock).y - 1.1) : a.y - 1.1;
    const bank = z < falls ? 0 : Math.min(0, a.y + 0.7);
    const cut = mix(bed, bank, ease((d + 1.5) / 2.4));
    y = mix(cut, y, ease((d - 1.5) / 12));
  }
  if (x >= -278 && x <= EAST.x + 12 && z > 266) {
    const edge = Math.max(Math.abs(z - trunk(x)) - 9, x - EAST.x - 7);
    const bottom = riverY(x) - 1.35;
    y = mix(Math.min(y, bottom), y, ease((edge + 1.5) / 2.5));
  }
  // Pangkal jembatan bertumpu di dua timbunan tanah. Rendahkan kedua
  // bibir aliran di bawah dek agar lapisan rumput tidak muncul di lantai.
  const end = Math.min(Math.abs(x + 96), Math.abs(x + 66));
  if (end <= 12 && Math.abs(z - 206) < 12) {
    const approach = ease((12 - end) / 11);
    const inner = x > -96 && x < -66;
    const embankment = inner ? Math.min(y, FLOOR + 0.25) : FLOOR;
    const mound = mix(embankment, CEDAR_DECK - 0.03, inner ? ease(1 - end / 5) : approach);
    y = mix(y, mound, ease((12 - Math.abs(z - 206)) / 7));
  }
  if (x > -96 && x < -66 && Math.abs(z - 206) < 5) y = Math.min(y, CEDAR_DECK - 0.24);
  if (x >= 126 && x <= 186 && Math.abs(z - 206) < 7) {
    const dist = Math.abs(x - 156);
    const shoulder = FLOOR + 1.12 * ease(1 - Math.abs(dist - 18) / 11);
    const approach = dist < 17 ? Math.min(y, FLOOR + .28) : shoulder;
    y = mix(y, approach, ease((7 - Math.abs(z - 206)) / 4));
  }
  y = eastValley(x, z, y);
  // Kunci seluruh perimeter grid ke bidang dataran luar, termasuk sisi jalan.
  const edge = Math.min(x - CUT.x0, CUT.x1 - x, z - CUT.z0, CUT.z1 - z);
  return y * (redrock && x>REACH.x0 && x<REACH.x1 && z<58 ? 1 : ease(edge / 6));
}

// Simpan grid sekali untuk visual, tabrakan dan navigasi.
const grids:Float32Array[]=[];
function data(redrock=false) {
  let samples=grids[+redrock];
  if (!samples) {
    samples = grids[+redrock] = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++)
      samples[j * (nx + 1) + i] = elevation(CUT.x0 + i * STEP, CUT.z0 + j * STEP,redrock);
  }
  return samples;
}
export function canyonY(x: number, z: number, redrock=false) {
  if (x < CUT.x0 || x >= CUT.x1 || z < CUT.z0 || z >= CUT.z1) return 0;
  const ax = (x - CUT.x0) / STEP, az = (z - CUT.z0) / STEP;
  const i = Math.floor(ax), j = Math.floor(az);
  const k = i + (nx + 1) * j, u = ax - i, v = az - j;
  const h = data(redrock);
  return h[k] * (1 - Math.max(u, v)) + h[k + nx + 2] * Math.min(u, v)
    + (u > v ? h[k + 1] * (u - v) : h[k + nx + 1] * (v - u));
}

export function buildGorge(k: Kit, redrock=false) {
  const ledge=redrock?deepLedge:LEDGE;
  k.setFrame(0, 0, 0);
  buildKarst(k, doorAt);
  const clear=k.clear;
  if(redrock) k.clear=clear.filter(zone=>!bankClearance.includes(zone));
  buildLinks(k, redrock, redrock ? (x,z)=>canyonY(x,z,true) : undefined);
  k.clear=clear;
  k.terrain.districts.push({
    // Pencarian balik dari pintu timur menuju tikungan atas menjelajahi kedua tepi sungai.
    maxNodes: 700000, x0: -272, z0: 51, x1: 537, z1: 342, floor: FLOOR, link: { x: -220, z: 56 },
    accepts: (x, z, y) => y < -0.6 || (x >= -228 && x <= -98 && z >= 56),
  });
  // Jembatan kecil di atas Cedar menyambung jalan turun ke pasar desa.
  k.terrain.basin = { ...CUT, height: (x, z) =>
    x >= 138 && x <= 174 && Math.abs(z - 206) < 2.25 ? FLOOR + 1.12 :
    x >= -96 && x <= -66 && Math.abs(z - 206) < 3 ? CEDAR_DECK : canyonY(x, z,redrock) };
  // Jembatan lintasan timur, dengan gelagar, kepala batu, dan tiang di sungai.
  for (const x of [139, 173]) k.box('stone', x, FLOOR - 1.6, 206, 2.4, 2.28, 4.9);
  for (let i = 0; i < 90; i++)
    k.box(i % 8 === 0 ? 'deckDark' : 'deck', 138.2 + i * .4, FLOOR + .93, 206, .40, .19, 4.5, 0, 0);
  for (const sign of [-1, 1]) {
    const z = 206 + sign * 2.08;
    k.box('trunk', 156, FLOOR + .57, z, 36, .36, .31);
    for (let x = 138; x <= 174; x += 3) {
      const foot = x % 6 === 0;
      k.cyl('post', x, FLOOR + (foot ? -2.4 : .76), z, foot ? .18 : .10, foot ? 4.64 : 1.48, 8);
      if (foot) k.box('metal', x, FLOOR + 1.95, z, .36, .11, .36);
    }
    for (const h of [1.52, 2.06]) k.box('post', 156, FLOOR + h, z, 36, .13, .15);
    k.solid(156, z, 36, .22, 0, 0, [FLOOR - 2, FLOOR + 2.5]);
  }
  k.box('deck', -81, CEDAR_DECK - 0.46, 206, 30, 0.46, 6);
  for (const x of [-94.8, -67.2]) k.box('stone', x, FLOOR - 1.7, 206, 2.46, 2.38, 6.32);
  for (const s of [-1, 1]) {
    k.box('post', -81, CEDAR_DECK + 0.97, 206 + s * 2.9, 30, 0.14, 0.14);
    k.solid(-81, 206 + s * 2.9, 30, 0.18, 0, 0, [FLOOR, CEDAR_DECK + 1.5]);
    for (let x = -95; x < -66; x += 2.8)
      k.cyl('trunk', x, FLOOR - 2.3, 206 + s * 2.9, 0.17, 4.47, 7);
  }
  for (const r of streams) {
    for (let z = LAKE_Z + 1; z < trunk(r.x); z += 2) {
      if ((r === WEST || r === EAST) && Math.abs(z - 206) <= 3) continue;
      const a = streamAt(r, z,redrock);
      // Lorong gua lewat di bawah dasar sungai timur, lalu terbuka di balik air terjunnya: airnya lewat di atas kepala.
      const over = r === EAST && z < LEDGE.z1 + 1.5;
      k.solid(a.x, z, 2 * a.w, 2.02, 0, 0, [over ? (redrock ? a.y-2.2 : Math.max(-2.2, a.y - 2.2)) : FLOOR - 4, 1]);
      if (over && z > LEDGE.z0 - 1) k.solid(a.x, z, 2 * a.w, 2.02, 0, 0, [FLOOR - 4, ledge.y - 1.2]);
    }
  }
  for (let x = -278; x <= EAST.x + 6; x += 2)
    k.solid(x, trunk(x), 2.02, 18, 0, 0, [FLOOR - 4, FLOOR + 3]);

  // Saluran keluar menghilang di bawah tebing kapur di barat.
  k.withLocal(-266, trunk(-266), Math.PI / 2, () => {
    k.box('void', 0, FLOOR - 2, 0, 20, 11, 1);
    for (let i = -5; i <= 5; i++) k.rock('rockDark', i * 2.6, FLOOR + 12 - i * i * 0.47, 0.5, 5.6, 5.8, 6, i);
  });
  // Pengaman di tepi tebing, mengikuti kontur; sisi jalur rel terbuka.
  for (let x = -65; x <= 125; x += 2) {
    if ((redrock && x>99) || Math.abs(x - TRACK_X) < 5 || Math.abs(x - 12) < 3) continue;
    let z = 31;
    while (z < 80 && canyonY(x, z + 1) >= -0.1) z++;
    k.rock('rock', x, -0.28, z, 1.45, 0.68, 1.38, x);
    k.solid(x, z, 2.2, 1.3, 0, 0, [-2, 2]);
  }
  // Patok jalan setapak dan batuan runtuh di luar lebar jalan.
  const rnd = mulberry32(1944);
  // Batu penahan dan pagar di kedua bahu mencegah rute memotong jurang.
  for (let i = 32; i < descent.line.length - 72; i += 4) {
    const a = descent.line[i], b = descent.line[i + 4];
    for (const side of [-3.65, 3.65]) {
      const x = a.x + side * a.dx, z = a.z + side * a.dz;
      const u = b.x + side * b.dx - x, v = b.z + side * b.dz - z;
      k.solid(x + u / 2, z + v / 2, Math.hypot(u, v) + 0.12, 0.34, Math.atan2(-v, u), 0, [FLOOR - 1, 2]);
      const y = canyonY(x, z);
      k.rock(i % 12 ? 'rockDark' : 'rock', x, y - 0.24, z, 0.54, 0.54 + rnd() * 0.4, 0.64, i);
    }
  }
  for (let i = 60; i < descent.line.length - 95; i += 9) {
    const { x, z, dx, dz } = descent.line[i];
    const outer = canyonY(x + 6 * dx, z + 6 * dz) < canyonY(x - 6 * dx, z - 6 * dz) ? 1 : -1;
    const px = x + outer * dx * 3.4, pz = z + outer * dz * 3.4;
    const py = canyonY(px, pz);
    if (py - canyonY(px + outer * dx * 4, pz + outer * dz * 4) > 2) {
      k.cyl('trunk', px, py - 0.45, pz, 0.13, 1.44, 7);
      k.cyl('trim', px, py + 0.64, pz, 0.14, 0.16, 7);
    }
    const d = outer * (5.3 + rnd() * 2.5);
    const u = x - d * dx, v = z - d * dz;
    const size = 0.65 + rnd() * 1.12;
    k.rock(rnd() < 0.6 ? 'rockDark' : 'rock', u, canyonY(u, v) - 0.36, v, size, size * 1.27, size, rnd() * 3);
    for (let j = 0; j < 4; j++) {
      const a = px + outer * dx * rnd() * 1.2 + rnd() - 0.5;
      const b = pz + outer * dz * rnd() * 1.2 + rnd() - 0.5;
      bush(k, a, canyonY(a, b), b, 0.17 + rnd() * 0.48);
    }
  }
  // Semak di jalur pandang antara promenade dan jurang.
  for (let i = 0; i < 128; i++) {
    const x = rnd() * 181 - 62, z = 32 + rnd() * 22;
    if (canyonY(x, z + 2) < -0.02 || Math.abs(x - 12) < 5 || Math.abs(x - TRACK_X) < 8) continue;
    if (i % 6 === 0) tree(k, x, z, rnd() * 0.7 + 0.68, i % 12 === 0, rnd());
    else {
      const size = 0.37 + rnd() * 0.86;
      const ground = redrock ? canyonY(x,z,true) : 0;
      if (ground > -2) bush(k, x, ground, z, size);
    }
  }
  for (let i = 0; i < 2330; i++) {
    const x = CUT.x0 + rnd() * (420 - CUT.x0), z = 31 + rnd() * 430;
    if (Math.abs(x - TRACK_X) < 17 || (x > -234 && x < -96 && z < 217)
      || (x > -73 && x < 69 && z < 277) || Math.abs(z - trunk(x)) < 13
      || streams.some(r => Math.abs(streamAt(r, z,redrock).x - x) < streamAt(r, z,redrock).w + 3)) continue;
    const y = canyonY(x, z);
    if (x > 72 && Math.abs(z - (206 - 73 * ease((x - 220) / 202))) < 6) continue;
    if (x > 399 && z > 146 && z < 198) continue;
    const slope = Math.abs(canyonY(x + 1, z) - y) + Math.abs(canyonY(x, z + 1) - y);
    if (slope > 0.65) {
      if (rnd() > 0.33) continue;
      const size = 2 + 4 * rnd();
      for (let j = -1; j <= 1; j++) {
        const u = x + j * size * 0.91;
        k.rock('rockDark', u, canyonY(u, z, redrock) - 1.8, z, size * 1.28, size * (1.14 - Math.abs(j) * 0.42), size * 0.84, rnd() * 3);
      }
    } else if (x < 265 && rnd() < 0.68) {
      k.atLevel(redrock ? canyonY(x,z,true) : y, () => tree(k, x, z, 0.63 + rnd() * 1.53, true, rnd()));
    }
  }
  // Serpihan mengikuti kontur bibir, dengan blok lebih besar di lereng.
  const scatter = mulberry32(139);
  for (let i = 0; i < 740; i++) {
    const z = 65 + scatter() * 356;
    const x = eastRim(z) + 5 - scatter() * 38;
    if (x < 514 || (z > 150 && z < 205 && x < 526)) continue;
    const y = canyonY(x,z), size = (.38 + scatter() ** 2 * 3.6) * (y < -5 ? 1.45 : .6);
    if (y > -1 && i % 3 === 0) bush(k, x, y, z, size * .65);
    else k.rock(i % 4 ? 'rockDark' : 'rock', x,y-size*.6,z,size*1.34,size*1.15,size*.92,scatter()*3);
  }
  for (let i = 0; i < 490; i++) {
    const x = 258 + rnd() * 252, z = 102 + rnd() * 188, y = canyonY(x, z);
    const track = 206 - 73 * ease((x - 220) / 202);
    if (Math.abs(z - track) < 6 || (Math.abs(x - 452) < 32 && z > 123)
      || Math.abs(y - canyonY(x + 1, z)) + Math.abs(y - canyonY(x, z + 1)) > .49) continue;
    if (i % 4 === 0) k.atLevel(y, () => tree(k, x, z, .73 + rnd() * 1.2, true, rnd()));
    else if (i % 3) bush(k, x, y, z, .24 + rnd() * .76);
    else k.rock('rock', x, y - .26, z, .8 + rnd(), .51 + rnd(), .8, i);
  }
}

export function addGorge(group: THREE.Group, walkables: THREE.Object3D[], texture: THREE.Texture, road: THREE.Texture, detail: THREE.Texture, redrock=false) {
  const h = data(redrock);
  const grass = new THREE.Color(0xa9a46f), shale = new THREE.Color(0x59473f);
  const stone = new THREE.Color(0xad8461), pine = new THREE.Color(0x778049);
  const color = new THREE.Color(), tint = new THREE.Color();
  const geo = riverGrid(nx, nz, (i, j) => {
    const x = CUT.x0 + STEP * i, z = CUT.z0 + STEP * j, idx = i + j * (nx + 1);
    const y = h[idx];
    const steep = Math.abs(h[idx - 1] - y || 0) + Math.abs(h[idx - nx - 1] - y || 0);
    const strata = 0.48 + 0.31 * Math.cos(0.3 * y + x / 53) + 0.14 * Math.sin(y / 9 + x / 48) + 0.13 * Math.cos(z * 3 - x);
    color.copy(grass).lerp(pine, ease(-y / 120))
      .lerp(tint.copy(shale).lerp(stone, strata), ease(steep / 2.4));
    color.multiplyScalar(0.97 + 0.063 * Math.sin(z * 1.18 + x * 1.76) * Math.cos(4.82 * z) + 0.1 * Math.cos(x / 15 + Math.sin(z / 6)) * Math.cos(z / 14));
    if (x > 270) {
      const lip = ease((x - eastRim(z) + 12) / 18);
      color.lerp(tint.setHex(0xb6a16d), lip * .85);
      const d = Math.hypot((x - MOUTH.x) * .88, z - MOUTH.z);
      color.lerp(tint.setHex(0x72665b), .86 * ease((65 - d) / 30));
      color.multiplyScalar(1 - .84 * ease((49 - d) / 44));
    }
    return [x, y, z, (x + 0.27 * y) / 6, (z - y * 0.73) / 6, color.r, color.g, color.b];
  }, (x, z) => z === MOUTH.z + STEP && x > MOUTH.x - BROW && x <= MOUTH.x + BROW
    || x > FALLS_HOLE.x0 && x <= FALLS_HOLE.x1 && z > FALLS_HOLE.z0 && z <= FALLS_HOLE.z1);
  const ground = new THREE.Mesh(geo, cliff(new THREE.MeshStandardMaterial({ map: detail, vertexColors: true, roughness: 1 }), 'dry', { from: 0.12, to: 0.4 }));
  ground.receiveShadow = true;
  ground.name = 'Willow Gorge';
  group.add(ground);
  walkables.push(ground);

  addTrails(group, road, [
    descent,
    lane(4.2, [68,206], [90,206], [108,206], [127,206], [138,206]),
    { ...lane(2.45, [174,206], [218,206], [264,197], [307,176], [353,153], [399,135],
      [425,133], [443,135], [456,146], [462,160], [462,181]), overgrown: true },
    lane(8, [-67, 206], [-44, 205.7], [-25, 206], [22, 206], [46, 206.6], [71, 206]),
    lane(4.5, [-61, 231], [-45, 226], [-36, 207], [-38, 188], [-28, 177], [-9, 175], [8, 180], [34, 178], [56, 172]),
    lane(5, [-57, 205], [-60, 214], [-58, 232], [-44, 242], [-12, 241], [3, 245], [31, 237], [50, 241]),
    lane(5.5, [-9, 165], [-3, 182], [0, 206], [-2, 229], [3, 246], [1, 258]),
    lane(4, [31, 164], [35, 180], [34, 206], [37, 223], [31, 239], [22, 256]),
    lane(3.5, [58, 173], [53, 191], [58, 206], [56, 232], [45, 250]),
  ], canyonY);

  const cave = addKarst(group, walkables, detail, texture, (x,z)=>canyonY(x,z,redrock),redrock);
  const flow = texture.clone();
  flow.repeat.set(1, 1);
  const water = new THREE.MeshStandardMaterial({ name: 'water', map: flow, side: THREE.DoubleSide, vertexColors: true, roughness: 0.4 });
  water.userData.mirror = redrock;
  const spray = streams.map((r, i) => {
    const a = streamAt(r, landing);
    return addSpray(group, a.x, a.y, landing, a.w, 170 + i, 1.8);
  });
  for (const r of streams) {
    const rows = Math.ceil((trunk(r.x) - LAKE_Z) * 3);
    const columns=redrock && r===EAST?48:18;
    const sheet = riverGrid(columns, rows, (i, j) => {
      const z = LAKE_Z + j / 3;
      const { x, y, w, plunge, pool } = streamAt(r, z,redrock);
      const u = 2*i / columns - 1;
      const rapids = Math.sin(Math.PI * plunge);
      const foam = 0.24 * Math.pow(u, 6) + pool * 0.54 + rapids * (0.53 + 0.22 * Math.sin(i * 2.5));
      return [x + u * w, y, z + rapids * 0.32 * Math.cos(i * 4), u * 3, z / 5 - y / 14,
        0.05 + foam * 0.72, 0.245 + foam * 0.57, 0.32 + foam * 0.54];
    });
    group.add(new THREE.Mesh(sheet, water));
  }
  const stream = riverGrid(16, 442, (i, j) => {
    const x = EAST.x + 7 - j, t = i / 8 - 1;
    return [x, riverY(x) - 0.012, trunk(x) + t * 9, 2 * t, j / 7, 0.07, 0.3, 0.36];
  });
  group.add(new THREE.Mesh(stream, water));
  /** `ground` = tanah datar di sekeliling Sky Hole, digambar dengan bahan tanah kota. */
  return { ground: cave.ground, bindLook: cave.bindLook, tick(seconds: number) {
    cave.tick(seconds);
    flow.offset.y = -0.54 * seconds;
    for (const update of spray) update(seconds);
  } };
}
