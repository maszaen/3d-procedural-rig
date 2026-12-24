/**
 * pinecrest.ts — PINECREST: kota pegunungan kayu (rancangan orisinal) di lereng bukit barat peternakan.
 *
 * Karakter: satu jalan utama berkelok menanjak lewat tiga teras (bawah · tengah · puncak) di lereng berhutan pinus,
 * bangunan kayu gelondong & chalet berbalkon di atas fondasi batu yang mengikuti kemiringan, sungai kecil yang
 * menuruni lereng dengan air terjun bertingkat, penggergajian berkincir air, kapel kayu, dan lodge besar di puncak.
 *
 * Akses: ujung barat Main Street → jalur hutan barat → jembatan sungai utara (z −45) → Jalan Utara Peternakan
 * (z −47…−43) → gerbang Pinecrest (x −150) → jalan berkelok `PINE_ROAD`.
 * Semua koordinat dunia.
 */
import * as THREE from 'three';
import { Kit, MatKey } from './kit';
import { mulberry32 } from './mathx';
import { NAV_R, NavSystem } from './nav';
import { chimney, sideWalls } from './facade';
import { barrel, crate, lamp, timber, trough, tree, wagon } from './props';

/** Bukit dasar kota (landai, maks ±8°). */
export const PINE_HILL = { x: -265, z: -112, rx: 125, rz: 95, h: 18 } as const;
/** Jalan utama berkelok (bawah → puncak). */
export const PINE_ROAD: Array<[number, number]> = [
  [-150, -45],
  [-166, -41],
  [-186, -34],
  [-205, -32],
  [-221, -39],
  [-232, -53],
  [-226, -66],
  [-208, -73],
  [-191, -82],
  [-197, -95],
  [-216, -101],
];
/** Sungai kecil menuruni lereng (puncak → danau). */
export const PINE_STREAM: Array<[number, number]> = [
  [-238, -122],
  [-241, -100],
  [-247, -80],
  [-247, -61],
  [-243, -45], // di barat tikungan tajam jalan (x ≥ −235): sungai & jalan tidak bertumpuk
  [-237, -31],
  [-238, -13],
  [-244, 6],
  [-248, 30],
];
export const NORTH_BRIDGE_Z = -45;
/** Penampang sungai: dasar datar ±halfBed, tebing melandai sampai ±halfTop, dalam `depth` dari bibir; air `water` di atas dasar. */
export const PINE_CH = { halfBed: 2.2, halfTop: 4.3, depth: 1.1, water: 0.55 } as const;
/** Jalan cabang ke penggergajian (dua potong: jalan utama → kepala jembatan timur, kepala barat → halaman), diisi saat build. */
export const PINE_SPURS: Array<Array<[number, number]>> = [];

/** Jalan tanah datar baru (digabung ke ROADS kota). Jalan di lereng digambar sendiri mengikuti kontur. */
export const PINECREST_ROADS: Array<[number, number, number, number]> = [
  [-74, -47, -67, -43], // jalur hutan → kepala jembatan timur
  [-150, -47, -82.5, -43], // Jalan Utara Peternakan
];
/** Area tanpa pohon kota acak (kota menanam pohonnya sendiri). */
export const PINECREST_CLEAR: Array<[number, number, number, number]> = [[-330, -150, -145, 30]];

const rndOf = (seed: number) => mulberry32(seed);
/** Uji tabrakan solid di (x, z) pada level TANAH setempat (solid bangunan di lereng ber-yRange tinggi, bukan y 0). */
function hitAt(kit: Kit, x: number, z: number, r: number) {
  return kit.terrain.collideCircle(x, z, r, undefined, kit.terrain.heightAt(x, z, 0) + 0.5).hit;
}

/* ───────────────────────── util ───────────────────────── */

/** Titik & arah di sepanjang polyline (t = 0..1 per segmen i). */
function along(pts: Array<[number, number]>, i: number, t: number) {
  const [ax, az] = pts[i];
  const [bx, bz] = pts[i + 1];
  const dx = bx - ax;
  const dz = bz - az;
  const L = Math.hypot(dx, dz);
  return { x: ax + dx * t, z: az + dz * t, tx: dx / L, tz: dz / L };
}

/** Sampel kurva halus (Catmull-Rom sentripetal) — SAMA dengan mesh permukaan di pinecrestSurfaces.ts. */
export function pineCurve(pts: Array<[number, number]>, step: number) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  return curve.getSpacedPoints(Math.max(8, Math.ceil(curve.getLength() / step)));
}
let ROAD_S: THREE.Vector3[] | null = null;
let STREAM_S: THREE.Vector3[] | null = null;
/** Apakah tapak bangunan (w×d + teras depan) di frame (x,z,yaw) menabrak jalan (+bahu) atau sungai (+tebing)? */
function footprintHits(kit: Kit, x: number, z: number, yaw: number, w: number, d: number, porch: number) {
  ROAD_S ??= pineCurve(PINE_ROAD, 1.0);
  STREAM_S ??= pineCurve(PINE_STREAM, 1.0);
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const test = (pts: THREE.Vector3[], m: number, front: number) =>
    pts.some((p) => {
      const dx = p.x - x;
      const dz = p.z - z;
      const lx = dx * c - dz * sn;
      const lz = dx * sn + dz * c;
      return Math.abs(lx) < w / 2 + m && lz > -d / 2 - m && lz < d / 2 + front + m;
    });
  // ke sungai: sisakan juga ruang anak tangga depan (lantai di lereng bisa butuh beberapa anak tangga)
  if (test(ROAD_S, 3.6, porch) || test(STREAM_S, PINE_CH.halfTop + 1.2, porch + 3.0)) return true;
  // tumpang-tindih bangunan lain (solid yang sudah ada) — sampel grid tapak + teras pada level tanah setempat
  const toW = (lx: number, lz: number) => ({ x: x + lx * c + lz * sn, z: z - lx * sn + lz * c });
  let gmax = -Infinity;
  let front = -Infinity;
  // ruang bebas antarbangunan: ±2 m di samping & belakang, ±3.5 m di depan teras (tangga + halaman pintu, bukan lorong sempit)
  for (let lx = -w / 2 - 2.0; lx <= w / 2 + 2.01; lx += 1.0) {
    for (let lz = -d / 2 - 2.0; lz <= d / 2 + porch + 3.51; lz += 1.0) {
      const q = toW(lx, lz);
      if (hitAt(kit, q.x, q.z, 0.35)) return true;
      if (Math.abs(lx) <= w / 2 && Math.abs(lz) <= d / 2) gmax = Math.max(gmax, kit.terrain.heightAt(q.x, q.z, 0));
    }
    const qf = toW(lx * 0.9, d / 2 + 0.3);
    front = Math.max(front, kit.terrain.heightAt(qf.x, qf.z, 0));
  }
  // lereng terlalu curam di tapak: tangga depan > 1.3 m → cari tempat yang lebih landai
  return Math.max(front + 0.25, gmax - 0.6) - front > 1.3;
}

/**
 * Pasang frame bangunan di sisi jalan, muka (+z lokal) menghadap jalan. side +1 = kiri arah jalan, −1 = kanan.
 * Bila tapak (w×d + teras) menabrak jalan berkelok/sungai, bangunan dimundurkan dari jalan sampai bebas.
 */
function frameBeside(kit: Kit, i: number, t: number, side: number, off: number, w = 8, d = 8, porch = 2) {
  const p = along(PINE_ROAD, i, t);
  const nx = -p.tz * side;
  const nz = p.tx * side;
  const yaw = Math.atan2(-nx, -nz);
  let o = off;
  for (let k = 0; k < 90 && footprintHits(kit, p.x + nx * o, p.z + nz * o, yaw, w, d, porch); k++) o += 0.5;
  const x = p.x + nx * o;
  const z = p.z + nz * o;
  kit.setFrame(x, z, yaw);
  return { x, z };
}

/** Frame bebas (kabin lereng): geser menjauhi jalan/sungai terdekat bila tapaknya menabrak. */
function frameClear(kit: Kit, x: number, z: number, yaw: number, w: number, d: number) {
  ROAD_S ??= pineCurve(PINE_ROAD, 1.0);
  STREAM_S ??= pineCurve(PINE_STREAM, 1.0);
  for (let k = 0; k < 90 && footprintHits(kit, x, z, yaw, w, d, 2); k++) {
    let best = ROAD_S[0];
    let bd = Infinity;
    for (const q of [...ROAD_S, ...STREAM_S]) {
      const dd = Math.hypot(q.x - x, q.z - z);
      if (dd < bd) {
        bd = dd;
        best = q;
      }
    }
    x += ((x - best.x) / (bd || 1)) * 0.5;
    z += ((z - best.z) / (bd || 1)) * 0.5;
  }
  kit.setFrame(x, z, yaw);
}

/** Pintu semua bangunan (titik dunia di kaki tangga depan) — dipakai untuk jalan setapak ke jalan utama. */
export const PINE_DOORS: Array<{ x: number; z: number }> = [];
/** Jalan setapak tanah pintu → jalan utama (potongan; terputus di jembatan papan). */
export const PINE_PATHS: Array<Array<[number, number]>> = [];

/**
 * Lantai bangunan di LERENG: tinggi lantai diambil dari tanah di muka depan (pintu) + 0.25, bukan tanah tertinggi tapak —
 * sisi belakang yang lebih tinggi menanam ke lereng (seperti rumah gunung sungguhan), sisi yang menurun ditopang fondasi batu.
 */
function footing(kit: Kit, w: number, d: number) {
  let gmin = Infinity;
  let gmax = -Infinity;
  for (const sx of [-0.5, 0, 0.5]) {
    for (const sz of [-0.5, 0, 0.5]) {
      const g = kit.groundAt(sx * w, sz * d);
      gmin = Math.min(gmin, g);
      gmax = Math.max(gmax, g);
    }
  }
  let front = -Infinity;
  for (const sx of [-0.45, 0, 0.45]) front = Math.max(front, kit.groundAt(sx * w, d / 2 + 0.3));
  // sisi lereng boleh terbenam paling banyak 0.6 m (di bawah ambang jendela); selisih ke muka depan ditutup anak tangga
  const F = Math.max(front + 0.25, gmax - 0.6);
  kit.box('stone', 0, gmin - 0.4, 0, w + 0.3, Math.max(0.5, F - gmin + 0.4) - 0.02, d + 0.3);
  return { gmin, gmax, F };
}

/** Anak tangga kayu dari lantai/teras (tinggi F, tepi depan di lz = z0) turun ke tanah; catat titik pintu di kakinya. */
function frontSteps(kit: Kit, z0: number, F: number, width = 1.8) {
  let z = z0;
  let top = F;
  const wetAt = (lz: number) => {
    const p = kit.toWorld(0, lz);
    return kit.terrain.carveAt(p.x, p.z) > 0.02;
  };
  for (let i = 0; i < 14; i++) {
    if (wetAt(z + 0.3)) break; // jangan turun ke alur sungai
    const g = kit.groundAt(0, z + 0.3);
    if (top - g < 0.12) break;
    const rise = Math.min(0.19, top - g);
    top -= rise;
    kit.walk('deck', 0, z + 0.15, width, 0.32, top, 'step');
    z += 0.3;
  }
  const w = kit.toWorld(0, wetAt(z + 0.9) ? z + 0.15 : z + 0.9);
  PINE_DOORS.push({ x: w.x, z: w.z });
}

/** Papan nama gantung di lengan besi (tegak lurus fasad), di sudut kiri depan. */
function hangingSign(kit: Kit, text: string, x: number, y: number, z: number) {
  kit.box('trimDark', x, y + 0.55, z + 0.55, 0.06, 0.06, 1.2, 0, 0);
  kit.box('trimDark', x, y, z + 0.02, 0.08, 0.8, 0.08, 0, 0);
  kit.withLocal(x, z + 0.75, Math.PI / 2, () => {
    kit.sign(text, 0, y + 0.05, 0, 1.5, 0.55);
    kit.withLocal(0, 0, Math.PI, () => kit.sign(text, 0, y + 0.05, 0, 1.5, 0.55));
  });
}

/* ───────────────────────── gaya bangunan ───────────────────────── */

/** Kabin kayu gelondong: dinding batang horizontal bersilang di sudut, atap curam, cerobong batu, teras beratap. */
function logCabin(kit: Kit, w: number, d: number, seed: number, sign?: string) {
  const r = rndOf(seed);
  const { gmin, F } = footing(kit, w, d);
  const H = 2.9;
  for (let y = 0; y < H; y += 0.3) {
    const yc = F + y + 0.15;
    for (const s of [-1, 1]) {
      kit.cylC('trunk', 0, yc, (s * d) / 2, 0.16, w + 0.7, 0, 0, Math.PI / 2, 8);
      kit.cylC('trunk', (s * w) / 2, yc + 0.15, 0, 0.16, d + 0.7, Math.PI / 2, 0, 0, 8);
    }
  }
  kit.box('floorDark', 0, F, 0, w - 0.25, H, d - 0.25); // isi dinding
  const rise = d * 0.5;
  kit.gable('trunk', 'roofDark', 0, 0, w, d, F + H, rise, 0.7, false);
  // muka: pintu + jendela berdaun
  kit.door(-w * 0.18, F, d / 2 + 0.17, 1.0, 2.1);
  for (const wx of [w * 0.22]) {
    kit.win(wx, F + 0.95, d / 2 + 0.17, 0.95, 1.0);
    for (const s of [-1, 1]) kit.box('roofDark', wx + s * 0.62, F + 0.9, d / 2 + 0.2, 0.28, 1.1, 0.05);
  }
  // cerobong batu di sisi
  const cs = r() < 0.5 ? -1 : 1;
  chimney(kit, cs * (w / 2 + 0.47), gmin - 0.2, -d * 0.15, F + H + rise + 1 - gmin, 0.9, 'stone');
  for (const s of [-1, 1]) kit.withLocal(s * (w / 2), 0, (s * Math.PI) / 2, () => {
    for (const x of s === cs ? [-d * 0.32] : [-d * 0.24, d * 0.24]) kit.win(s === cs ? x * s : x, F + 0.95, 0.16, 0.85, 1);
  });
  kit.withLocal(0, -d / 2, Math.PI, () => { for (const x of [-w * 0.24, w * 0.24]) kit.win(x, F + 0.95, 0.16, 0.85, 1); });
  // teras beratap di depan
  kit.walk('deck', 0, d / 2 + 1.0, w, 1.8, F, 'porch');
  frontSteps(kit, d / 2 + 1.9, F, 1.6);
  for (const s of [-1, 1]) kit.box('trunk', s * (w / 2 - 0.15), F, d / 2 + 1.75, 0.16, 2.3, 0.16);
  kit.boxC('roofDark', 0, F + 2.45, d / 2 + 1.0, w + 0.3, 0.1, 2.1, 0.22, 0, 0, 0);
  for (let i = 0; i < 2; i++) barrel(kit, w / 2 - 0.5 - i * 0.7, F, d / 2 + 0.6);
  if (sign) hangingSign(kit, sign, -w / 2 + 0.3, F + 2.0, d / 2 + 1.9);
  kit.solid(0, 0, w + 0.4, d + 0.4, 0, 0, [F - 1, F + H + 1]);
  kit.solid(cs * (w / 2 + 0.45), -d * 0.15, 0.95, 0.95, 0, 0, [gmin - 1, F + 4]);
  for (const s of [-1, 1]) kit.solid(s * (w / 2 - 0.15), d / 2 + 1.75, 0.2, 0.2, 0, 0, [F - 1, F + 2.5]);
}

/** Chalet: lantai dasar batu, lantai atas papan gelap ber-rangka putih, balkon berpenyangga, atap curam bertritisan lebar. */
function chalet(kit: Kit, w: number, d: number, floors: number, sign: string, upper: MatKey = 'floorDark') {
  const { gmin, F } = footing(kit, w, d);
  const fh = 3.0;
  const top = F + fh * floors;
  kit.box('stone', 0, gmin - 0.2, 0, w, F + fh - gmin + 0.2, d);
  // Puncaknya tertutup atap. Dua chalet yang bersinggungan (DOCTOR dan SHERIFF) dibuat beda beberapa milimeter.
  if (floors > 1) kit.box(upper, 0, F + fh, 0, w, fh * (floors - 1) - (upper === 'stone' ? 0.012 : 0), d);
  // Sisi samping dan belakang: jendela berdaun tiap lantai, tiang sudut, dan balok lantai.
  kit.withLocal(0, d / 2, 0, () => sideWalls(kit, { w, d, h: top, sills: Array.from({ length: floors }, (_, f) => F + f * fh + 0.9), win: [0.9, 1.25], left: true, right: true, back: true, shutters: 'trimDark', every: 2.8 }));
  if (floors > 1) for (const s of [-1, 1]) {
    kit.box('trim', s * (w / 2 + 0.02), F + fh - 0.13, 0, 0.08, 0.18, d + 0.04);
    kit.box('trim', s * (w / 2 - 0.05), F + fh, -d / 2 - 0.03, 0.14, fh * (floors - 1), 0.08);
  }
  // rangka putih (tiang sudut & balok lantai)
  for (let f = 1; f <= floors; f++) kit.box('trim', 0, F + fh * f - 0.155, d / 2 + 0.02, w + 0.1, 0.16, 0.08);
  for (const s of [-1, 1]) kit.box('trim', s * (w / 2 - 0.05), F + fh, d / 2 + 0.03, 0.14, fh * (floors - 1), 0.08);
  // jendela tiap lantai + pintu kembar
  const cols = Math.max(2, Math.round(w / 2.6));
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const x = -w / 2 + (w / cols) * (c + 0.5);
      if (f === 0 && Math.abs(x) < 1.55) continue;
      kit.win(x, F + f * fh + 0.9, d / 2 + 0.02, 0.95, 1.35);
    }
  }
  kit.door(0, F, d / 2 + 0.02, 1.7, 2.3, true);
  kit.walk('stone' as MatKey, 0, d / 2 + 0.45, 2.4, 0.9, F, 'step'); // ambang batu di muka pintu
  frontSteps(kit, d / 2 + 0.9, F, 2.0);
  // balkon lantai 2 sepanjang muka + penyangga miring
  const by = F + fh;
  kit.box('deck', 0, by - 0.12, d / 2 + 0.75, w + 0.4, 0.14, 1.5);
  kit.box('trimDark', 0, by + 0.95, d / 2 + 1.45, w + 0.4, 0.08, 0.08);
  for (let i = 0; i <= Math.round(w / 0.5); i++) kit.box('trimDark', -w / 2 - 0.2 + i * 0.5, by, d / 2 + 1.45, 0.05, 0.95, 0.05);
  for (const s of [-1, 1]) for (const x of [s * (w / 2 - 0.3), s * (w / 6)]) kit.boxC('trunk', x, by - 0.6, d / 2 + 0.55, 0.14, 1.3, 0.14, 0.75, 0, 0, 0);
  // atap curam, gable menghadap jalan
  kit.gable(upper, 'roofDark', 0, 0, w, d, top, w * 0.5, 1.0, true);
  kit.box('trim', 0, top + w * 0.5 * 0.55, d / 2 + 0.05, 0.9, 0.9, 0.06); // jendela loteng (bingkai)
  kit.box('glass', 0, top + w * 0.5 * 0.55 + 0.1, d / 2 + 0.08, 0.6, 0.7, 0.03);
  kit.sign(sign, 0, by - 0.55, d / 2 + 1.52, Math.min(w - 0.8, 4.6), 0.6);
  // cerobong batu
  chimney(kit, w / 2 - 0.8, top, -d / 4, w * 0.5 + 1.3, 0.8, 'stone');
  kit.solid(0, 0, w + 0.2, d + 0.2, 0, 0, [F - 1, top + 1]);
}

/** Kapel kayu: badan memanjang, atap curam, menara lonceng + puncak menara di muka. */
function chapel(kit: Kit) {
  const w = 7;
  const d = 12;
  const { gmin, F } = footing(kit, w, d);
  kit.box('wallWhite', 0, F, 0, w, 3.6, d);
  kit.gable('wallWhite', 'roofDark', 0, 0, w, d, F + 3.6, 3.3, 0.5, true);
  for (const z of [-3.5, 0, 3.5]) for (const s of [-1, 1]) kit.withLocal((s * w) / 2, z, (s * Math.PI) / 2, () => kit.win(0, F + 1.2, 0.01, 0.8, 1.8, false));
  // menara
  const tz = d / 2 - 1.2;
  kit.box('wallWhite', 0, F + 3.6, tz, 2.4, 3.2, 2.4);
  kit.box('trim', 0, F + 6.8, tz, 2.6, 0.2, 2.6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('trim', sx * 1.0, F + 7.0, tz + sz * 1.0, 0.16, 1.4, 0.16);
  kit.cyl('brass', 0, F + 7.3, tz, 0.35, 0.55, 10, 0.18);
  kit.cone('roofDark', 0, F + 8.4, tz, 1.7, 4.2, 4, Math.PI / 4, 25);
  kit.box('trimDark', 0, F + 12.6, tz, 0.08, 0.9, 0.08);
  kit.box('trimDark', 0, F + 13.1, tz, 0.5, 0.08, 0.08);
  kit.door(0, F, d / 2 + 0.01, 1.4, 2.4, true);
  kit.walk('deck', 0, d / 2 + 0.9, 3.0, 1.6, F, 'step');
  frontSteps(kit, d / 2 + 1.7, F, 2.6);
  kit.solid(0, 0, w + 0.2, d + 0.2, 0, 0, [F - 1, F + 5]);
  void gmin;
}

/** Bengkel pandai besi: atap tanpa dinding depan, tungku batu menyala, landasan, perkakas. */
function smithy(kit: Kit) {
  const w = 7;
  const d = 6;
  const { F } = footing(kit, w, d);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('trunk', sx * (w / 2 - 0.2), F, sz * (d / 2 - 0.2), 0.25, 3.02, 0.25);
  kit.box('floorDark', 0, F, -d / 2 + 0.1, w, 3.0, 0.2); // dinding belakang
  kit.gable('trunk', 'roofTin' as MatKey, 0, 0, w + 0.4, d + 0.4, F + 3.0, 1.4, 0.4, false);
  kit.box('stone', -1.6, F, -1.6, 2.0, 1.0, 1.6);
  kit.box('fireRed', -1.6, F + 1.0, -1.6, 1.2, 0.08, 0.9, 0, 0);
  kit.box('stone', -1.6, F + 1.0, -2.1, 1.0, 4.4, 0.8);
  kit.box('metal', 0.8, F, 0.2, 0.5, 0.55, 0.4);
  kit.box('metal', 0.8, F + 0.55, 0.2, 0.9, 0.18, 0.32);
  for (let i = 0; i < 5; i++) kit.box('metal', 2.4, F + 1.1 + i * 0.25, -d / 2 + 0.25, 0.6, 0.04, 0.04, 0, 0);
  kit.cylC('metal', 2.6, F + 0.5, 1.4, 0.4, 0.25, 0, 0, Math.PI / 2, 12); // tapal/roda
  frontSteps(kit, d / 2 + 0.15, F, 3.0);
  hangingSign(kit, 'BLACKSMITH', -w / 2 + 0.2, F + 2.2, d / 2);
  kit.solid(-1.6, -1.6, 2.0, 1.6, 0, 0, [F - 1, F + 3]);
  kit.solid(0, -d / 2 + 0.1, w, 0.3, 0, 0, [F - 1, F + 3]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.solid(sx * (w / 2 - 0.2), sz * (d / 2 - 0.2), 0.3, 0.3, 0, 0, [F - 1, F + 3]);
}

/** Lodge besar 3 lantai di puncak: chalet lebar + sayap, balkon keliling, menara lonceng kecil, tiang bendera. */
function lodge(kit: Kit) {
  chalet(kit, 16, 11, 3, 'PINECREST LODGE');
  kit.withLocal(10.5, -1, 0, () => logCabin(kit, 5, 8, 77));
  kit.withLocal(-10.5, -1, 0, () => logCabin(kit, 5, 8, 78));
  // tiang bendera di sisi halaman (bukan segaris pintu utama)
  const fx = 6.2;
  const fy = kit.groundAt(fx, 8.6);
  kit.box('trimDark', fx, fy, 8.6, 0.14, 9.5, 0.14);
  kit.box('fireRed', fx + 0.65, fy + 8.2, 8.6, 1.2, 0.75, 0.03, 0, 0);
  kit.solid(fx, 8.6, 0.25, 0.25, 0, 0, [fy - 1, fy + 6]);
}

/** Penggergajian kayu: gudang terbuka, kincir air di sungai + talang, kereta gergaji, tumpukan kayu. */
function sawmill(kit: Kit, wheelOff = 1.4) {
  const w = 12;
  const d = 7;
  const { F } = footing(kit, w, d);
  for (let i = 0; i <= 4; i++) for (const sz of [-1, 1]) kit.box('trunk', -w / 2 + (i * w) / 4, F, sz * (d / 2 - 0.2), 0.28, 3.42, 0.28);
  kit.gable('trunk', 'roofTin' as MatKey, 0, 0, w + 0.6, d + 0.6, F + 3.4, 1.6, 0.5, false);
  kit.box('floorDark', 0, F, -d / 2 + 0.1, w, 3.4, 0.2);
  // kereta gergaji + gelondong di atasnya + gergaji bundar
  kit.box('floorDark', 0, F, 0, 9, 0.6, 1.2);
  kit.cylC('trunk', 0, F + 0.95, 0, 0.42, 7.5, 0, 0, Math.PI / 2, 10);
  kit.cylC('metal', 2.2, F + 1.0, 0.9, 0.75, 0.05, Math.PI / 2, 0, 0, 20);
  // kincir air undershot di tengah alur sungai (sisi kanan): tercelup ±0.35 m di aliran, poros menembus dinding gudang
  const wx = w / 2 + wheelOff;
  const bed = kit.groundAt(wx, 0);
  const wy = Math.max(bed + PINE_CH.water, 0.08) - 0.35 + 2.2;
  kit.cylC('trunk', wx, wy, 0, 2.2, 0.9, 0, 0, Math.PI / 2, 16);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    kit.boxC('floorDark', wx, wy + Math.sin(a) * 2.15, Math.cos(a) * 2.15, 1.0, 0.5, 0.08, a, 0, 0, 0);
  }
  kit.cylC('metal', (w / 2 + wx) / 2, wy, 0, 0.16, wx - w / 2 + 0.8, 0, 0, Math.PI / 2, 8); // poros ke gudang
  // dudukan poros: dua tiang kayu di dasar sungai + balok bantalan
  for (const s2 of [-1, 1]) kit.box('trunk', wx + s2 * 0.75, bed - 0.1, 0, 0.26, wy - bed + 0.3, 0.26);
  kit.box('trunk', wx, wy + 0.1, 0, 1.9, 0.22, 0.3);
  // tumpukan gelondong DI ATAS TANAHNYA SENDIRI (lereng): bantalan kayu melintang, gelondong bersarang piramida
  {
    const px = -w / 2 - 2.4;
    const g = Math.min(kit.groundAt(px, -3.4), kit.groundAt(px, 1.0), kit.groundAt(px - 2.6, -1.2), kit.groundAt(px + 2.6, -1.2));
    for (const dz of [-2.2, 2.2]) kit.boxC('floorDark', px, g + 0.08, -1.2 + dz, 3.2, 0.2, 0.22);
    const r = 0.36;
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4 - row; i++) timber(kit, px + (i - (3 - row) / 2) * (2 * r + 0.02), g + 0.18 + r + row * r * 1.72, -1.2, r - row * 0.02, 6.2, Math.PI / 2);
    }
  }
  // tumpukan papan gergajian: lapisan papan bercelah + ganjal melintang (bukan balok/peti padat)
  {
    const lx = -w / 2 + 1.6;
    const lz = d / 2 + 1.5;
    const g = Math.min(kit.groundAt(lx - 1.8, lz), kit.groundAt(lx + 1.8, lz));
    for (const sx of [-1.6, 0, 1.6]) kit.box('floorDark', lx + sx, g, lz, 0.12, 0.14, 1.1);
    for (let layer = 0; layer < 5; layer++) {
      const y = g + 0.14 + layer * 0.1;
      for (let b = 0; b < 4; b++) kit.box('floor', lx, y, lz - 0.42 + b * 0.28, 3.8, 0.05, 0.24);
      if (layer < 4) for (const sx of [-1.6, 0, 1.6]) kit.box('floorDark', lx + sx, y + 0.05, lz, 0.05, 0.05, 1.05);
    }
  }
  frontSteps(kit, d / 2 + 0.15, F, 3.0);
  hangingSign(kit, 'SAWMILL', -w / 2 + 0.2, F + 2.6, d / 2);
  kit.solid(0, 0, 9, 1.3, 0, 0, [F - 1, F + 2]);
  kit.solid(0, -d / 2 + 0.1, w, 0.3, 0, 0, [F - 1, F + 3.4]);
  kit.solid(-w / 2 - 2.2, -1, 2.6, 6.6, 0, 0, [F - 1, F + 3]);
  kit.solid(wx, 0, 1.0, 4.6, 0, 0, [bed - 1, wy + 2.4]);
}

/* ───────────────────────── perakitan ───────────────────────── */

export function buildPinecrest(kit: Kit) {
  PINE_DOORS.length = 0;
  kit.setFrame(0, 0, 0);
  const H = PINE_HILL;
  kit.hill(H.x, H.z, H.rx, H.rz, H.h, 2.3);
  kit.hill(-300, -40, 30, 26, 7, 0.9); // punggung bukit barat
  kit.hill(-172, -120, 34, 26, 8, 4.4); // bukit timur laut
  // alur sungai mencekung tanah (fisika + visual): harus sebelum apa pun memakai groundAt di dekat sungai
  kit.terrain.addChannel(pineCurve(PINE_STREAM, 1.0), PINE_CH.halfBed, PINE_CH.halfTop, PINE_CH.depth);

  /* jembatan sungai utara + jalan peternakan (datar) */
  buildNorthBridge(kit, NORTH_BRIDGE_Z);

  /* gerbang kayu Pinecrest */
  kit.setFrame(-150, -45, Math.PI / 2);
  for (const s of [-1, 1]) {
    kit.cyl('trunk', s * 4.2, 0, 0, 0.32, 6.0, 10);
    kit.solid(s * 4.2, 0, 0.7, 0.7);
  }
  kit.cylC('trunk', 0, 5.6, 0, 0.3, 9.2, 0, 0, Math.PI / 2, 10);
  kit.sign('PINECREST', 0, 4.9, 0.3, 4.6, 0.85);
  kit.withLocal(0, 0, Math.PI, () => kit.sign('PINECREST', 0, 4.9, 0.3, 4.6, 0.85));
  kit.sign('ELEV. 6200 FT', 0, 4.15, 0.3, 2.4, 0.34);

  /* jalan berkelok mengikuti kontur + bahu kerikil */
  // permukaan jalan = mesh pita menerus bertekstur (pinecrestSurfaces.ts, dibangun di world.ts)
  /* sungai kecil + air terjun bertingkat + bebatuan tepi */
  buildStream(kit);

  /* ───── TERAS BAWAH (jalan masuk → alun-alun kecil) ───── */
  frameBeside(kit, 1, 0.5, 1, 9.5, 9, 8);
  chalet(kit, 9, 8, 2, 'TRADING POST');
  frameBeside(kit, 2, 0.25, 1, 8.5, 7, 6, 0);
  smithy(kit);
  frameBeside(kit, 2, 0.75, 1, 8.5, 7, 6);
  logCabin(kit, 7, 6, 11, 'POST & TELEGRAPH');
  frameBeside(kit, 1, 0.55, -1, 8.5, 7, 6);
  logCabin(kit, 7, 6, 12, 'BAKERY');
  frameBeside(kit, 2, 0.45, -1, 9.5, 8, 8);
  chalet(kit, 8, 8, 2, 'DOCTOR', 'wallTan');
  // alun-alun kecil: sumur beratap, palung, papan pengumuman
  kit.setFrame(-205, -32, 0);
  const sq = kit.groundAt(0, 0);
  kit.cyl('stone', 0, sq, -5.5, 1.0, 0.9, 12);
  for (const s of [-1, 1]) kit.box('trunk', s * 0.9, sq, -5.5, 0.14, 2.4, 0.14);
  kit.gable('trunk', 'roofDark', 0, -5.5, 2.4, 2.0, sq + 2.4, 0.7, 0.2, true);
  kit.solid(0, -5.5, 2.1, 2.1, 0, 0, [sq - 1, sq + 2.5]);
  trough(kit, 3.2, -5.4);
  kit.box('trunk', -3.4, sq, -5.6, 0.12, 2.2, 0.12);
  kit.box('trunk', -2.2, sq, -5.6, 0.12, 2.2, 0.12);
  kit.box('floorDark', -2.8, sq + 1.2, -5.6, 1.4, 0.9, 0.06);
  kit.poster('notice', -2.8, sq + 1.65, -5.54, 1.2, 0.75, 9);

  /* ───── penggergajian di tepi sungai (bawah) ───── */
  placeSawmill(kit);
  // kolam gelondong di dataran dekat danau
  kit.setFrame(0, 0, 0);
  kit.box('water', -252, kit.groundAt(-252, 2) - 0.05, 2, 12, 0.06, 8, 0, 0);
  for (let i = 0; i < 7; i++) timber(kit, -256 + (i % 4) * 2.4, kit.groundAt(-252, 2) + 0.05, -0.5 + Math.floor(i / 4) * 3.2 + (i % 2) * 0.6, 0.35, 4.2, Math.PI / 2);

  /* ───── TERAS TENGAH (tikungan jembatan → putaran balik) ───── */
  frameBeside(kit, 4, 0.35, 1, 9.0, 8, 7);
  chalet(kit, 8, 7, 2, 'BATHHOUSE', 'wallGray');
  frameBeside(kit, 5, 0.85, -1, 12.5, 7, 12, 1.6);
  chapel(kit);
  frameBeside(kit, 6, 0.55, 1, 8.5, 8, 8);
  chalet(kit, 8, 8, 2, 'SHERIFF', 'stone' as MatKey);
  frameBeside(kit, 6, 0.4, -1, 8.5, 6, 6);
  logCabin(kit, 6, 6, 21);
  frameBeside(kit, 7, 0.5, -1, 8.5, 9, 8);
  chalet(kit, 9, 8, 2, 'OUTFITTER');

  /* ───── TERAS ATAS + LODGE di puncak ───── */
  frameBeside(kit, 7, 0.55, 1, 8.5, 6, 6);
  logCabin(kit, 6, 6, 31);
  frameBeside(kit, 8, 0.6, -1, 8.5, 7, 6);
  logCabin(kit, 7, 6, 32, 'ASSAY');
  frameBeside(kit, 9, 0.5, 1, 9.0, 6, 6);
  logCabin(kit, 6, 6, 33);
  frameClear(kit, -220, -112, 0.25, 31, 11); // kompleks lodge + dua sayap kabin: jaga ruang bebas dari kabin sekitar
  lodge(kit);

  /* kabin tersebar di lereng */
  for (const [x, z, yaw, seed] of [
    [-178, -58, 0.6, 41],
    [-170, -95, -0.4, 42],
    [-262, -78, 1.9, 43],
    [-272, -48, 1.4, 44],
    [-250, -102, 2.4, 45],
    [-196, -118, -0.8, 46],
  ] as const) {
    frameClear(kit, x, z, yaw, 5.5, 5);
    logCabin(kit, 5.5, 5, seed);
  }

  wagon(kit, -197, -27.5, 1.2);
  for (let i = 0; i < 4; i++) crate(kit, -212 + i * 0.9, kit.groundAt(-212, -27) + 0.0, -27, 0.75);

  /* jalan setapak dari setiap pintu ke jalan utama (+ jembatan papan bila menyeberang sungai) */
  buildFootpaths(kit);
  // pengait inspeksi (verifikasi pintu & jalan setapak dari konsol/preview)
  (globalThis as Record<string, unknown>).__pinecrest = { doors: PINE_DOORS, paths: PINE_PATHS };
  /* pagar kayu di sisi LUAR tikungan yang menurun + lampu jalan — mengikuti kurva halus jalan yang sebenarnya */
  kit.setFrame(0, 0, 0);
  {
    const road = pineCurve(PINE_ROAD, 1.0);
    const stream = pineCurve(PINE_STREAM, 1.0);
    const nearStream = (x: number, z: number, r: number) => stream.some((q) => Math.hypot(q.x - x, q.z - z) < r);
    // jangan memagari pintu/jalan setapak/jalan cabang: beri celah 2.2 m
    const nearAccess = (x: number, z: number) =>
      PINE_PATHS.some((pp) => pp.some(([px, pz]) => Math.hypot(px - x, pz - z) < 2.2)) ||
      PINE_SPURS.some((pp) => pp.some(([px, pz]) => Math.hypot(px - x, pz - z) < 4.5)) ||
      PINE_DOORS.some((d) => Math.hypot(d.x - x, d.z - z) < 3.0);
    const left = (k0: number) => {
      const k = Math.max(1, Math.min(road.length - 2, k0));
      const a = road[Math.max(0, k - 1)];
      const b = road[Math.min(road.length - 1, k + 1)];
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return { tx: (b.x - a.x) / L, tz: (b.z - a.z) / L, nx: -(b.z - a.z) / L, nz: (b.x - a.x) / L };
    };
    let prev: { x: number; z: number; g: number } | null = null;
    for (let k = 2; k < road.length - 2; k += 2) {
      const f = left(k);
      const f2 = left(k + 4);
      const turn = f.tx * f2.tz - f.tz * f2.tx; // >0 belok kiri
      const side = turn > 0 ? -1 : 1; // sisi luar tikungan
      const x = road[k].x + f.nx * side * 4.7;
      const z = road[k].z + f.nz * side * 4.7;
      const g = kit.groundAt(x, z);
      const drop = kit.groundAt(road[k].x, road[k].z) - g;
      const want = Math.abs(turn) > 0.04 && drop > 0.25 && !nearStream(x, z, 3.2) && !nearAccess(x, z) && !hitAt(kit, x, z, 0.3);
      if (!want) {
        prev = null;
        continue;
      }
      kit.box('trunk', x, g - 0.1, z, 0.14, 1.2, 0.14);
      kit.solid(x, z, 0.18, 0.18, 0, 0, [g - 1, g + 1.2]);
      if (prev && Math.hypot(prev.x - x, prev.z - z) < 3.2) {
        const L = Math.hypot(x - prev.x, z - prev.z);
        const p0 = prev;
        kit.withLocal((x + p0.x) / 2, (z + p0.z) / 2, Math.atan2(x - p0.x, z - p0.z), () => {
          for (const hy of [0.45, 0.9]) kit.boxC('trunk', 0, (g + p0.g) / 2 + hy, 0, 0.08, 0.1, L, -Math.atan2(g - p0.g, L), 0, 0, 0);
        });
        kit.setFrame(0, 0, 0);
      }
      prev = { x, z, g };
    }
    // lampu jalan tiap ±24 m, selang-seling sisi, tidak di jembatan/sungai/bangunan
    let n = 0;
    for (let k = 10; k < road.length - 4; k += 24) {
      const f = left(k);
      const side = n++ % 2 ? 1 : -1;
      const x = road[k].x + f.nx * side * 4.9;
      const z = road[k].z + f.nz * side * 4.9;
      if (nearStream(x, z, 4) || nearAccess(x, z) || hitAt(kit, x, z, 0.5)) continue;
      lamp(kit, x, z, kit.groundAt(x, z));
    }
  }

  /* hutan pinus lebat di lereng sekitar kota */
  const STREAM_TREE_S = pineCurve(PINE_STREAM, 2.0);
  const rr = rndOf(62006200);
  let placed = 0;
  for (let tries = 0; tries < 2600 && placed < 260; tries++) {
    const x = -325 + rr() * 175;
    const z = -150 + rr() * 175;
    const s = 0.9 + rr() * 0.8;
    const rv = rr();
    if (z > 24) continue;
    let near = false;
    for (let i = 0; i < PINE_ROAD.length - 1 && !near; i++) {
      for (let k = 0; k <= 4; k++) {
        const p = along(PINE_ROAD, i, k / 4);
        if (Math.hypot(p.x - x, p.z - z) < 15) {
          near = true;
          break;
        }
      }
    }
    if (near) continue;
    if (STREAM_TREE_S.some((q) => Math.hypot(q.x - x, q.z - z) < PINE_CH.halfTop + 2.2)) continue;
    if (PINE_PATHS.some((pp) => pp.some(([px, pz]) => Math.hypot(px - x, pz - z) < 3.2))) continue;
    if (x > -152 && z > -50 && z < -40) continue;
    if (x > -262 && x < -230 && z > -38 && z < 10) continue; // penggergajian, tumpukan kayu, kolam gelondong
    if (hitAt(kit, x, z, 2.6)) continue;
    kit.setFrame(0, 0, 0);
    tree(kit, x, z, s, rv < 0.88, rv);
    placed++;
  }
}

function buildStream(kit: Kit) {
  kit.setFrame(0, 0, 0);
  // air & tepi lumpur = mesh pita menerus (pinecrestSurfaces.ts); di sini hanya batu, air terjun, jembatan
  const rr = rndOf(4417);
  // Mata air di celah batu, menutup ujung atas potongan tanah.
  const [sx, sz] = PINE_STREAM[0];
  const spring = kit.groundAt(sx, sz);
  for (let i = -3; i <= 3; i++) {
    const x = sx + i * 1.45, z = sz - 1.8 + 0.25 * i * i;
    kit.rock('rockDark', x, spring + 0.7, z, 1.8, 2.5 - Math.abs(i) * 0.35, 2.2, i);
    kit.solid(x, z, 2, 2, 0, 0, [spring - 1, spring + 3]);
  }
  for (let i = 0; i < PINE_STREAM.length - 1; i++) {
    const p0 = PINE_STREAM[i];
    const p1 = PINE_STREAM[i + 1];
    for (let k = 0; k < 6; k++) {
      const p = along(PINE_STREAM, i, (k + rr()) / 6);
      const side = rr() < 0.5 ? -1 : 1;
      const x = p.x - p.tz * side * (1.7 + rr() * 0.6);
      const z = p.z + p.tx * side * (1.7 + rr() * 0.6);
      const mat = rr() < 0.5 ? 'rock' : 'rockDark', r = 0.35 + rr() * 0.45;
      kit.rock(mat, x, kit.groundAt(x, z) - 0.1, z, r, r * 0.6, r, x);
    }
    // air terjun kecil di setiap patahan lereng yang curam
    const g0 = kit.groundAt(p0[0], p0[1]);
    const g1 = kit.groundAt(p1[0], p1[1]);
    if (Math.abs(g0 - g1) > 1.2) {
      const mx = (p0[0] + p1[0]) / 2;
      const mz = (p0[1] + p1[1]) / 2;
      const gm = kit.groundAt(mx, mz);
      kit.withLocal(mx, mz, Math.atan2(p1[0] - p0[0], p1[1] - p0[1]), () => {
        for (const s of [-1, 1]) kit.rock('rockDark', 1.6 * s, gm - 0.3, 0, 0.8, 0.72, 0.8, s);
      });
    }
  }
}

function buildNorthBridge(kit: Kit, bz: number) {
  kit.setFrame(0, 0, 0);
  const bx0 = -82.5;
  const bx1 = -73.5;
  kit.walk('deck', (bx0 + bx1) / 2, bz, bx1 - bx0, 5.0, 0.4, 'deck');
  for (const ex of [bx0 - 0.25, bx1 + 0.25]) kit.walk('deck', ex, bz, 0.5, 4.2, 0.2, 'step');
  for (const rz of [bz - 2.4, bz + 2.4]) {
    for (let x = bx0; x <= bx1 + 0.01; x += (bx1 - bx0) / 3) kit.box('post', x, 0.4, rz, 0.16, 1.05, 0.16);
    kit.box('deckDark', (bx0 + bx1) / 2, 1.3, rz, bx1 - bx0, 0.1, 0.12);
    kit.solid((bx0 + bx1) / 2, rz, bx1 - bx0, 0.2);
  }
  kit.box('deckDark', (bx0 + bx1) / 2, -0.3, bz, bx1 - bx0 + 0.6, 0.35, 0.3);
}

/**
 * Penggergajian di tepi BARAT sungai: kincir tepat di tengah alur, muka gudang menghadap hilir. Jalan cabang dari jalan
 * utama menyeberang sungai lewat jembatan gerobak yang TEGAK LURUS aliran, lalu masuk halaman gudang.
 */
function placeSawmill(kit: Kit) {
  const st = pineCurve(PINE_STREAM, 1.0);
  let k = 0;
  st.forEach((q, i) => {
    if (Math.hypot(q.x + 238, q.z + 27) < Math.hypot(st[k].x + 238, st[k].z + 27)) k = i;
  });
  const dirAt = (i: number) => {
    const a = st[Math.max(0, i - 3)];
    const b = st[Math.min(st.length - 1, i + 3)];
    const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { dx: (b.x - a.x) / L, dz: (b.z - a.z) / L }; // arah hilir
  };
  const S = st[k];
  const D = dirAt(k);
  const U = { x: -D.dx, z: -D.dz }; // hulu
  const A = { x: -U.z, z: U.x }; // lokal +x gudang → menuju sungai
  const wheelOff = PINE_CH.halfTop + 0.6;
  const w = 12;
  const C = { x: S.x - A.x * (w / 2 + wheelOff), z: S.z - A.z * (w / 2 + wheelOff) };
  kit.setFrame(C.x, C.z, Math.atan2(-A.z, A.x));
  sawmill(kit, wheelOff);

  // jembatan gerobak 14 m di hilir kincir, tegak lurus aliran
  const kb = Math.min(st.length - 4, k + 14);
  const B = st[kb];
  const Db = dirAt(kb);
  const N = { x: -Db.dz, z: Db.dx }; // melintang aliran
  const half = PINE_CH.halfTop + 1.2;
  const E1 = { x: B.x + N.x * half, z: B.z + N.z * half };
  const E2 = { x: B.x - N.x * half, z: B.z - N.z * half };
  kit.setFrame(0, 0, 0);
  const g1 = kit.groundAt(E1.x, E1.z);
  const g2 = kit.groundAt(E2.x, E2.z);
  const top = Math.max(g1, g2) + 0.32;
  kit.setFrame(B.x, B.z, Math.atan2(N.x, N.z)); // lokal +z = melintang sungai
  const L = half * 2 + 0.6;
  kit.walk('deck', 0, 0, 4.0, L, top, 'deck', false); // fisika lantai saja
  kit.box('deck', 0, top - 0.14, 0, 4.0, 0.14, L);
  for (const sx of [-1.5, 0, 1.5]) kit.box('deckDark', sx, top - 0.42, 0, 0.22, 0.3, L, 0, 0); // gelagar
  const bedY = kit.groundAt(0, 0);
  for (const zz of [-2.4, 0, 2.4]) {
    for (const sx of [-1.7, 1.7]) kit.box('trunk', sx, bedY - 0.3, zz, 0.28, top - bedY + 0.2, 0.28); // tiang pancang
    kit.box('deckDark', 0, top - 0.7, zz, 3.8, 0.2, 0.24); // balok kepala
  }
  for (const s2 of [-1, 1]) {
    for (let i = 0; i <= 4; i++) kit.box('trunk', s2 * 1.9, top, -L / 2 + 0.3 + (i * (L - 0.6)) / 4, 0.14, 1.0, 0.14);
    kit.box('trunk', s2 * 1.9, top + 0.95, 0, 0.12, 0.14, L - 0.4);
    kit.box('trunk', s2 * 1.9, top + 0.5, 0, 0.08, 0.1, L - 0.4);
    kit.solid(s2 * 1.9, 0, 0.2, L, 0, 0, [top - 0.5, top + 1.1]);
    // kepala jembatan batu di kedua tebing
    kit.box('stone', 0, kit.groundAt(0, s2 * (half - 0.2)) - 0.6, s2 * (half - 0.2), 4.4, top - kit.groundAt(0, s2 * (half - 0.2)) + 0.57, 1.04);
  }
  // jalan cabang: jalan utama → kepala timur ; kepala barat → halaman depan gudang (muka gudang menghadap hilir)
  kit.setFrame(0, 0, 0);
  const road = pineCurve(PINE_ROAD, 1.0);
  const east = Math.hypot(E1.x - C.x, E1.z - C.z) > Math.hypot(E2.x - C.x, E2.z - C.z) ? E1 : E2;
  const west = east === E1 ? E2 : E1;
  let r = road[0];
  for (const q of road) if (Math.hypot(q.x - east.x, q.z - east.z) < Math.hypot(r.x - east.x, r.z - east.z)) r = q;
  const ex = { x: east.x + (east.x - B.x) * 0.25, z: east.z + (east.z - B.z) * 0.25 };
  const wy2 = { x: west.x + (west.x - B.x) * 0.25, z: west.z + (west.z - B.z) * 0.25 };
  const yard = { x: C.x + D.dx * 7.5, z: C.z + D.dz * 7.5 };
  PINE_SPURS.length = 0;
  PINE_SPURS.push(
    [[r.x, r.z], [(r.x + ex.x) / 2, (r.z + ex.z) / 2], [ex.x, ex.z], [east.x, east.z]],
    [[west.x, west.z], [wy2.x, wy2.z], [(wy2.x + yard.x) / 2, (wy2.z + yard.z) / 2], [yard.x, yard.z]],
  );
}

/** Jalan setapak tiap pintu → titik jalan utama/cabang terdekat; hindari bangunan; jembatan papan di atas alur sungai. */
function buildFootpaths(kit: Kit) {
  kit.setFrame(0, 0, 0);
  PINE_PATHS.length = 0;
  const targets = [...pineCurve(PINE_ROAD, 1.0).map((q) => ({ x: q.x, z: q.z }))];
  for (const sp of PINE_SPURS) for (const [x, z] of sp) targets.push({ x, z });
  const STREAM_P = pineCurve(PINE_STREAM, 1.0);
  const BRIDGES: Array<{ x: number; z: number }> = [];
  if (PINE_SPURS.length === 2) {
    // jembatan gerobak penggergajian sudah ada (ujung cabang timur ↔ ujung cabang barat)
    const e = PINE_SPURS[0][PINE_SPURS[0].length - 1];
    const w = PINE_SPURS[1][0];
    BRIDGES.push({ x: (e[0] + w[0]) / 2, z: (e[1] + w[1]) / 2 });
  }
  // 1) tujuan tiap pintu = titik jalan/cabang terdekat; garis lurus yang memotong sungai → jembatan papan di titik potong
  const plan: Array<{ door: { x: number; z: number }; to: { x: number; z: number } }> = [];
  for (const door of PINE_DOORS) {
    let best = targets[0];
    for (const q of targets) if (Math.hypot(q.x - door.x, q.z - door.z) < Math.hypot(best.x - door.x, best.z - door.z)) best = q;
    if (Math.hypot(best.x - door.x, best.z - door.z) < 2.5) continue; // pintu sudah di tepi jalan
    plan.push({ door, to: best });
    const L = Math.hypot(best.x - door.x, best.z - door.z);
    let inCh = -1;
    let prev: [number, number] = [door.x, door.z];
    for (let t = 0; t <= L; t += 0.5) {
      const x = door.x + ((best.x - door.x) * t) / L;
      const z = door.z + ((best.z - door.z) * t) / L;
      const wet = kit.terrain.carveAt(x, z) > 0.03;
      if (wet && inCh < 0) inCh = t;
      if (!wet && inCh >= 0) {
        const tm = (inCh + t) / 2;
        const mx = door.x + ((best.x - door.x) * tm) / L;
        const mz = door.z + ((best.z - door.z) * tm) / L;
        // jembatan TEGAK LURUS aliran di titik potong; satu jembatan cukup untuk pintu-pintu yang berdekatan
        if (!BRIDGES.some((b) => Math.hypot(b.x - mx, b.z - mz) < 14)) {
          let k = 0;
          for (let i = 0; i < STREAM_P.length; i++) if (Math.hypot(STREAM_P[i].x - mx, STREAM_P[i].z - mz) < Math.hypot(STREAM_P[k].x - mx, STREAM_P[k].z - mz)) k = i;
          const a = STREAM_P[Math.max(0, k - 3)];
          const b = STREAM_P[Math.min(STREAM_P.length - 1, k + 3)];
          const Lb = Math.hypot(b.x - a.x, b.z - a.z) || 1;
          const nx = -(b.z - a.z) / Lb;
          const nz = (b.x - a.x) / Lb;
          const c = STREAM_P[k];
          const half = PINE_CH.halfTop + 0.9;
          footbridge(kit, [c.x - nx * half, c.z - nz * half], [c.x + nx * half, c.z + nz * half]);
          BRIDGES.push({ x: c.x, z: c.z });
        }
        inCh = -1;
      }
      prev = [x, z];
    }
    void prev;
  }
  // 2) rute nyata dengan A* nav (memutari bangunan, pagar, sungai; lewat jembatan) — bukan garis tebakan
  //    grid nav KECIL per jalan (kotak pintu→tujuan + 10 m) dan cache rute (buildTown dipanggil dua kali: fisika & visual)
  for (const { door, to } of plan) {
    const key = `${door.x.toFixed(2)},${door.z.toFixed(2)}>${to.x.toFixed(2)},${to.z.toFixed(2)}`;
    let route = ROUTE_CACHE.get(key);
    if (route === undefined) {
      const m = 10;
      const nav = new NavSystem(
        kit.terrain,
        { x0: Math.min(door.x, to.x) - m, z0: Math.min(door.z, to.z) - m, x1: Math.max(door.x, to.x) + m, z1: Math.max(door.z, to.z) + m },
        Math.max(NAV_R, 0.7), // jalan setapak selebar ±1.4 m: jaga jarak dari dinding, cerobong, pagar
      );
      const gy = kit.terrain.heightAt(door.x, door.z, 0);
      route = nav.findPath(door.x, door.z, gy, to.x, to.z, kit.terrain.heightAt(to.x, to.z, 0));
      ROUTE_CACHE.set(key, route);
    }
    const pts: Array<[number, number]> = [[door.x, door.z], ...(route && route.length ? route.map((q) => [q.x, q.z] as [number, number]) : [[to.x, to.z] as [number, number]])];
    // potong di atas alur sungai (bagian itu = dek jembatan)
    let cur: Array<[number, number]> = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
      for (let k = 0; k < n; k++) {
        const x = ax + ((bx - ax) * k) / n;
        const z = az + ((bz - az) * k) / n;
        if (kit.terrain.carveAt(x, z) > 0.03) {
          if (cur.length > 1) PINE_PATHS.push(cur);
          cur = [];
        } else cur.push([x, z]);
      }
    }
    cur.push(pts[pts.length - 1]);
    if (cur.length > 1) PINE_PATHS.push(cur);
  }
}

const ROUTE_CACHE = new Map<string, Array<{ x: number; z: number }> | null>();

/** Jembatan papan pejalan kaki dari a ke b (melintang alur): dek 1.4 m, tiang di dasar, satu sandaran tiap sisi. */
function footbridge(kit: Kit, a: [number, number], b: [number, number]) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.6;
  const cx = (a[0] + b[0]) / 2;
  const cz = (a[1] + b[1]) / 2;
  kit.setFrame(0, 0, 0);
  const top = Math.max(kit.groundAt(a[0], a[1]), kit.groundAt(b[0], b[1])) + 0.22;
  kit.setFrame(cx, cz, Math.atan2(b[0] - a[0], b[1] - a[1]));
  kit.walk('deck', 0, 0, 1.4, L, top, 'deck', false); // fisika lantai saja (kotak visual walk menjulur dari y 0)
  kit.box('deck', 0, top - 0.1, 0, 1.4, 0.1, L);
  for (const sx of [-0.5, 0.5]) kit.box('deckDark', sx, top - 0.3, 0, 0.14, 0.2, L); // gelagar
  const bed = kit.groundAt(0, 0);
  for (const zz of [-L / 4, L / 4]) for (const sx of [-0.6, 0.6]) kit.box('trunk', sx, bed - 0.2, zz, 0.16, top - bed + 0.17, 0.16);
  for (const s2 of [-1, 1]) {
    for (let i = 0; i <= 3; i++) kit.box('trunk', s2 * 0.68, top, -L / 2 + 0.2 + (i * (L - 0.4)) / 3, 0.1, 0.95, 0.1);
    kit.box('trunk', s2 * 0.68, top + 0.9, 0, 0.08, 0.1, L - 0.3);
    kit.solid(s2 * 0.68, 0, 0.14, L, 0, 0, [top - 0.5, top + 1.0]);
  }
  kit.setFrame(0, 0, 0);
}
