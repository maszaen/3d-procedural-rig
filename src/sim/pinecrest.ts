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
import { Kit, MatKey } from './kit';
import { mulberry32 } from './mathx';
import { barrel, crate, lamp, trough, tree, wagon } from './props';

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
const STREAM: Array<[number, number]> = [
  [-238, -122],
  [-233, -100],
  [-237, -80],
  [-232, -61],
  [-228, -47],
  [-232, -31],
  [-238, -13],
  [-244, 6],
  [-248, 30],
];
export const NORTH_BRIDGE_Z = -45;

/** Jalan tanah datar baru (digabung ke ROADS kota). Jalan di lereng digambar sendiri mengikuti kontur. */
export const PINECREST_ROADS: Array<[number, number, number, number]> = [
  [-74, -47, -67, -43], // jalur hutan → kepala jembatan timur
  [-150, -47, -82.5, -43], // Jalan Utara Peternakan
];
/** Area tanpa pohon kota acak (kota menanam pohonnya sendiri). */
export const PINECREST_CLEAR: Array<[number, number, number, number]> = [[-330, -150, -145, 30]];

const rndOf = (seed: number) => mulberry32(seed);

/* ───────────────────────── util ───────────────────────── */

/** Pita tanah/air yang mengikuti kontur (kotak-kotak pendek miring). */
function drape(kit: Kit, pts: Array<[number, number]>, width: number, mat: MatKey, lift = 0.03, step = 1.4, thick = 0.06) {
  kit.setFrame(0, 0, 0);
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(len / step));
    const yaw = Math.atan2(bx - ax, bz - az);
    for (let k = 0; k < n; k++) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      const x0 = ax + (bx - ax) * t0;
      const z0 = az + (bz - az) * t0;
      const x1 = ax + (bx - ax) * t1;
      const z1 = az + (bz - az) * t1;
      const y0 = kit.groundAt(x0, z0);
      const y1 = kit.groundAt(x1, z1);
      const seg = Math.hypot(x1 - x0, z1 - z0);
      const pitch = Math.atan2(y1 - y0, seg);
      kit.withLocal((x0 + x1) / 2, (z0 + z1) / 2, yaw, () => {
        kit.boxC(mat, 0, (y0 + y1) / 2 + lift, 0, width, thick, seg + 0.25, -pitch, 0, 0, 0);
      });
    }
  }
}

/** Titik & arah di sepanjang polyline (t = 0..1 per segmen i). */
function along(pts: Array<[number, number]>, i: number, t: number) {
  const [ax, az] = pts[i];
  const [bx, bz] = pts[i + 1];
  const dx = bx - ax;
  const dz = bz - az;
  const L = Math.hypot(dx, dz);
  return { x: ax + dx * t, z: az + dz * t, tx: dx / L, tz: dz / L };
}

/** Pasang frame bangunan di sisi jalan, muka (+z lokal) menghadap jalan. side +1 = kiri arah jalan, −1 = kanan. */
function frameBeside(kit: Kit, i: number, t: number, side: number, off: number) {
  const p = along(PINE_ROAD, i, t);
  const nx = -p.tz * side;
  const nz = p.tx * side;
  const x = p.x + nx * off;
  const z = p.z + nz * off;
  kit.setFrame(x, z, Math.atan2(-nx, -nz));
  return { x, z };
}

/** Lantai bangunan: tanah tertinggi di tapak + 0.35; fondasi batu dari tanah terendah. */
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
  const F = gmax + 0.35;
  kit.box('stone', 0, gmin - 0.4, 0, w + 0.3, F - gmin + 0.4, d + 0.3);
  return { gmin, F };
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
  kit.box('stone', cs * (w / 2 + 0.45), gmin - 0.2, -d * 0.15, 0.9, F + H + rise + 0.9 - gmin, 0.9);
  kit.box('rockDark', cs * (w / 2 + 0.45), F + H + rise + 0.7, -d * 0.15, 1.0, 0.18, 1.0);
  // teras beratap di depan
  kit.walk('deck', 0, d / 2 + 1.0, w, 1.8, F, 'porch');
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
  kit.box(upper, 0, F + fh, 0, w, fh * (floors - 1), d);
  // rangka putih (tiang sudut & balok lantai)
  for (let f = 1; f <= floors; f++) kit.box('trim', 0, F + fh * f - 0.12, d / 2 + 0.02, w + 0.1, 0.16, 0.08);
  for (const s of [-1, 1]) kit.box('trim', s * (w / 2 - 0.05), F + fh, d / 2 + 0.03, 0.14, fh * (floors - 1), 0.08);
  // jendela tiap lantai + pintu kembar
  const cols = Math.max(2, Math.round(w / 2.6));
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const x = -w / 2 + (w / cols) * (c + 0.5);
      if (f === 0 && Math.abs(x) < 1.1) continue;
      kit.win(x, F + f * fh + 0.9, d / 2 + 0.02, 0.95, 1.35);
    }
  }
  kit.door(0, F, d / 2 + 0.02, 1.7, 2.3, true);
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
  kit.box('stone', w / 2 - 0.8, top, -d / 4, 0.8, w * 0.5 + 1.2, 0.8);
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
  kit.solid(0, 0, w + 0.2, d + 0.2, 0, 0, [F - 1, F + 5]);
  void gmin;
}

/** Bengkel pandai besi: atap tanpa dinding depan, tungku batu menyala, landasan, perkakas. */
function smithy(kit: Kit) {
  const w = 7;
  const d = 6;
  const { F } = footing(kit, w, d);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('trunk', sx * (w / 2 - 0.2), F, sz * (d / 2 - 0.2), 0.25, 3.0, 0.25);
  kit.box('floorDark', 0, F, -d / 2 + 0.1, w, 3.0, 0.2); // dinding belakang
  kit.gable('trunk', 'roofTin' as MatKey, 0, 0, w + 0.4, d + 0.4, F + 3.0, 1.4, 0.4, false);
  kit.box('stone', -1.6, F, -1.6, 2.0, 1.0, 1.6);
  kit.box('fireRed', -1.6, F + 1.0, -1.6, 1.2, 0.08, 0.9, 0, 0);
  kit.box('stone', -1.6, F + 1.0, -2.1, 1.0, 4.4, 0.8);
  kit.box('metal', 0.8, F, 0.2, 0.5, 0.55, 0.4);
  kit.box('metal', 0.8, F + 0.55, 0.2, 0.9, 0.18, 0.32);
  for (let i = 0; i < 5; i++) kit.box('metal', 2.4, F + 1.1 + i * 0.25, -d / 2 + 0.25, 0.6, 0.04, 0.04, 0, 0);
  kit.cylC('metal', 2.6, F + 0.5, 1.4, 0.4, 0.25, 0, 0, Math.PI / 2, 12); // tapal/roda
  hangingSign(kit, 'BLACKSMITH', -w / 2 + 0.2, F + 2.2, d / 2);
  kit.solid(-1.6, -1.6, 2.0, 1.6, 0, 0, [F - 1, F + 3]);
  kit.solid(0, -d / 2 + 0.1, w, 0.3, 0, 0, [F - 1, F + 3]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.solid(sx * (w / 2 - 0.2), sz * (d / 2 - 0.2), 0.3, 0.3, 0, 0, [F - 1, F + 3]);
}

/** Lodge besar 3 lantai di puncak: chalet lebar + sayap, balkon keliling, menara lonceng kecil, tiang bendera. */
function lodge(kit: Kit) {
  chalet(kit, 16, 11, 3, 'PINECREST LODGE');
  const { F } = { F: kit.groundAt(0, 0) + 0.35 };
  kit.withLocal(10.5, -1, 0, () => logCabin(kit, 5, 8, 77));
  kit.withLocal(-10.5, -1, 0, () => logCabin(kit, 5, 8, 78));
  kit.box('trimDark', 0, F, 8.6, 0.14, 9.5, 0.14);
  kit.box('fireRed', 0.65, F + 8.2, 8.6, 1.2, 0.75, 0.03, 0, 0);
  kit.solid(0, 8.6, 0.25, 0.25, 0, 0, [F - 1, F + 6]);
}

/** Penggergajian kayu: gudang terbuka, kincir air di sungai + talang, kereta gergaji, tumpukan kayu. */
function sawmill(kit: Kit) {
  const w = 12;
  const d = 7;
  const { F } = footing(kit, w, d);
  for (let i = 0; i <= 4; i++) for (const sz of [-1, 1]) kit.box('trunk', -w / 2 + (i * w) / 4, F, sz * (d / 2 - 0.2), 0.28, 3.4, 0.28);
  kit.gable('trunk', 'roofTin' as MatKey, 0, 0, w + 0.6, d + 0.6, F + 3.4, 1.6, 0.5, false);
  kit.box('floorDark', 0, F, -d / 2 + 0.1, w, 3.4, 0.2);
  // kereta gergaji + gelondong di atasnya + gergaji bundar
  kit.box('floorDark', 0, F, 0, 9, 0.6, 1.2);
  kit.cylC('trunk', 0, F + 0.95, 0, 0.42, 7.5, 0, 0, Math.PI / 2, 10);
  kit.cylC('metal', 2.2, F + 1.0, 0.9, 0.75, 0.05, Math.PI / 2, 0, 0, 20);
  // kincir air di sisi sungai (sisi kanan)
  const wx = w / 2 + 1.4;
  kit.cylC('trunk', wx, F + 1.6, 0, 2.2, 0.9, 0, 0, Math.PI / 2, 16);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    kit.boxC('floorDark', wx, F + 1.6 + Math.sin(a) * 2.15, Math.cos(a) * 2.15, 1.0, 0.5, 0.08, a, 0, 0, 0);
  }
  kit.cylC('metal', wx, F + 1.6, 0, 0.18, 1.6, 0, 0, Math.PI / 2, 8);
  // talang air di atas tiang
  kit.box('floorDark', wx, F + 3.9, -6.0, 0.8, 0.35, 10.0);
  kit.box('water', wx, F + 4.15, -6.0, 0.6, 0.06, 10.0, 0, 0);
  for (let i = 0; i < 4; i++) kit.box('trunk', wx, kit.groundAt(wx, -2 - i * 2.8) - 0.2, -2 - i * 2.8, 0.2, F + 4.1 - kit.groundAt(wx, -2 - i * 2.8), 0.2);
  // tumpukan kayu gelondong & papan
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) kit.cylC('trunk', -w / 2 - 2.2, F - 0.1 + 0.42 + row * 0.75, -2.2 + i * 0.85 + row * 0.42, 0.4, 6.5, Math.PI / 2, 0, 0, 10);
  for (let i = 0; i < 6; i++) kit.box('floor', -w / 2 + 1.5, F + i * 0.12, d / 2 + 1.4, 4.0, 0.1, 1.2, 0, 0);
  hangingSign(kit, 'SAWMILL', -w / 2 + 0.2, F + 2.6, d / 2);
  kit.solid(0, 0, 9, 1.3, 0, 0, [F - 1, F + 2]);
  kit.solid(0, -d / 2 + 0.1, w, 0.3, 0, 0, [F - 1, F + 3.4]);
  kit.solid(-w / 2 - 2.2, -1, 2.6, 6.6, 0, 0, [F - 1, F + 3]);
  kit.solid(wx, 0, 1.0, 4.6, 0, 0, [F - 2, F + 4]);
}

/* ───────────────────────── perakitan ───────────────────────── */

export function buildPinecrest(kit: Kit) {
  kit.setFrame(0, 0, 0);
  const H = PINE_HILL;
  kit.hill(H.x, H.z, H.rx, H.rz, H.h, 2.3);
  kit.hill(-300, -40, 30, 26, 7, 0.9); // punggung bukit barat
  kit.hill(-172, -120, 34, 26, 8, 4.4); // bukit timur laut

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
  drape(kit, PINE_ROAD, 7.2, 'gravel', 0.02);
  drape(kit, PINE_ROAD, 5.6, 'soil', 0.05);
  // pagar kayu di sisi luar tikungan (lereng turun)
  for (const [i, side] of [
    [4, -1],
    [5, -1],
    [8, 1],
  ] as const) {
    for (let k = 0; k <= 6; k++) {
      const p = along(PINE_ROAD, i, k / 6);
      const nx = -p.tz * side;
      const nz = p.tx * side;
      const x = p.x + nx * 4.3;
      const z = p.z + nz * 4.3;
      kit.setFrame(0, 0, 0);
      const g = kit.groundAt(x, z);
      kit.box('trunk', x, g, z, 0.14, 1.1, 0.14);
      if (k < 6) {
        const q = along(PINE_ROAD, i, (k + 1) / 6);
        const x2 = q.x + nx * 4.3;
        const z2 = q.z + nz * 4.3;
        const g2 = kit.groundAt(x2, z2);
        const L = Math.hypot(x2 - x, z2 - z);
        kit.withLocal((x + x2) / 2, (z + z2) / 2, Math.atan2(x2 - x, z2 - z), () => {
          for (const hy of [0.45, 0.9]) kit.boxC('trunk', 0, (g + g2) / 2 + hy, 0, 0.08, 0.1, L, -Math.atan2(g2 - g, L), 0, 0, 0);
        });
      }
    }
  }

  /* sungai kecil + air terjun bertingkat + bebatuan tepi */
  buildStream(kit);

  /* ───── TERAS BAWAH (jalan masuk → alun-alun kecil) ───── */
  frameBeside(kit, 1, 0.5, 1, 9.5);
  chalet(kit, 9, 8, 2, 'TRADING POST');
  frameBeside(kit, 2, 0.25, 1, 8.5);
  smithy(kit);
  frameBeside(kit, 2, 0.75, 1, 8.5);
  logCabin(kit, 7, 6, 11, 'POST & TELEGRAPH');
  frameBeside(kit, 1, 0.55, -1, 8.5);
  logCabin(kit, 7, 6, 12, 'BAKERY');
  frameBeside(kit, 2, 0.45, -1, 9.5);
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
  kit.setFrame(-242, -26, Math.PI / 2 + 0.25);
  sawmill(kit);
  // kolam gelondong di dataran dekat danau
  kit.setFrame(0, 0, 0);
  kit.box('water', -252, kit.groundAt(-252, 2) - 0.05, 2, 12, 0.06, 8, 0, 0);
  for (let i = 0; i < 7; i++) kit.cylC('trunk', -256 + (i % 4) * 2.4, kit.groundAt(-252, 2) + 0.05, -0.5 + Math.floor(i / 4) * 3.2 + (i % 2) * 0.6, 0.35, 4.2, Math.PI / 2, 0.3 * (i % 3), 0, 10);

  /* ───── TERAS TENGAH (tikungan jembatan → putaran balik) ───── */
  frameBeside(kit, 4, 0.35, 1, 9.0);
  chalet(kit, 8, 7, 2, 'BATHHOUSE', 'wallGray');
  frameBeside(kit, 5, 0.85, -1, 12.5);
  chapel(kit);
  frameBeside(kit, 6, 0.55, 1, 8.5);
  chalet(kit, 8, 8, 2, 'SHERIFF', 'stone' as MatKey);
  frameBeside(kit, 6, 0.4, -1, 8.5);
  logCabin(kit, 6, 6, 21);
  frameBeside(kit, 7, 0.5, -1, 8.5);
  chalet(kit, 9, 8, 2, 'OUTFITTER');

  /* ───── TERAS ATAS + LODGE di puncak ───── */
  frameBeside(kit, 7, 0.55, 1, 8.5);
  logCabin(kit, 6, 6, 31);
  frameBeside(kit, 8, 0.6, -1, 8.5);
  logCabin(kit, 7, 6, 32, 'ASSAY');
  frameBeside(kit, 9, 0.5, 1, 9.0);
  logCabin(kit, 6, 6, 33);
  kit.setFrame(-220, -112, 0.25);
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
    kit.setFrame(x, z, yaw);
    logCabin(kit, 5.5, 5, seed);
  }

  /* lampu, kereta, properti di jalan */
  kit.setFrame(0, 0, 0);
  for (let i = 1; i < PINE_ROAD.length - 1; i++) {
    const p = along(PINE_ROAD, i, 0.5);
    const side = i % 2 ? 1 : -1;
    const x = p.x - p.tz * side * 4.2;
    const z = p.z + p.tx * side * 4.2;
    lamp(kit, x, z, kit.groundAt(x, z));
  }
  wagon(kit, -197, -27.5, 1.2);
  for (let i = 0; i < 4; i++) crate(kit, -212 + i * 0.9, kit.groundAt(-212, -27) + 0.0, -27, 0.75);

  /* hutan pinus lebat di lereng sekitar kota */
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
    if (STREAM.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 5)) continue;
    if (x > -152 && z > -50 && z < -40) continue;
    if (x > -262 && x < -230 && z > -38 && z < 10) continue; // penggergajian, tumpukan kayu, kolam gelondong
    if (kit.terrain.collideCircle(x, z, 2.6).hit) continue;
    kit.setFrame(0, 0, 0);
    tree(kit, x, z, s, rv < 0.88, rv);
    placed++;
  }
}

function buildStream(kit: Kit) {
  kit.setFrame(0, 0, 0);
  drape(kit, STREAM, 2.6, 'water', 0.04, 1.2, 0.05);
  drape(kit, STREAM, 3.6, 'gravel', 0.015, 1.6, 0.04);
  const rr = rndOf(4417);
  for (let i = 0; i < STREAM.length - 1; i++) {
    const p0 = STREAM[i];
    const p1 = STREAM[i + 1];
    for (let k = 0; k < 6; k++) {
      const p = along(STREAM, i, (k + rr()) / 6);
      const side = rr() < 0.5 ? -1 : 1;
      const x = p.x - p.tz * side * (1.7 + rr() * 0.6);
      const z = p.z + p.tx * side * (1.7 + rr() * 0.6);
      kit.blob(rr() < 0.5 ? 'rock' : 'rockDark', x, kit.groundAt(x, z) - 0.1, z, 0.35 + rr() * 0.45, 0.6, 1);
    }
    // air terjun kecil di setiap patahan lereng yang curam
    const g0 = kit.groundAt(p0[0], p0[1]);
    const g1 = kit.groundAt(p1[0], p1[1]);
    if (Math.abs(g0 - g1) > 1.2) {
      const mx = (p0[0] + p1[0]) / 2;
      const mz = (p0[1] + p1[1]) / 2;
      const gm = kit.groundAt(mx, mz);
      kit.withLocal(mx, mz, Math.atan2(p1[0] - p0[0], p1[1] - p0[1]), () => {
        kit.box('water', 0, gm - 0.2, 0, 2.6, 1.3, 0.12, 0, 0);
        kit.blob('rockDark', -1.6, gm - 0.3, 0, 0.8, 0.9, 1);
        kit.blob('rockDark', 1.6, gm - 0.3, 0, 0.8, 0.9, 1);
      });
    }
  }
  // jembatan kayu di tikungan jalan (segmen 4, menyeberangi sungai)
  const p = along(PINE_ROAD, 4, 0.62);
  kit.setFrame(p.x, p.z, Math.atan2(p.tx, p.tz));
  const g = kit.groundAt(0, 0);
  kit.walk('deck', 0, 0, 5.6, 5.0, g + 0.35, 'deck');
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 3; i++) kit.box('trunk', s * 2.7, g + 0.35, -2.4 + i * 1.6, 0.14, 1.0, 0.14);
    kit.box('trunk', s * 2.7, g + 1.3, 0, 0.12, 0.12, 5.0);
    kit.solid(s * 2.7, 0, 0.2, 5.0, 0, 0, [g - 1, g + 1.4]);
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
