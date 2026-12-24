/**
 * kit.ts — Pembangun geometri kota yang SAMA untuk tabrakan & visual.
 *
 * Satu fungsi layout (town.ts) dipanggil dua kali:
 *   1) visual = false → hanya mencatat lantai pijak (Terrain prim), dinding padat (Terrain solid) & ruangan.
 *   2) visual = true  → juga membuat geometri, lalu digabung per-(layer, material) → sedikit draw call.
 * Karena layout deterministik, yang terlihat = yang ditabrak.
 *
 * Interior: kit.room(id, ...) mendaftarkan tapak ruangan (lantai & plafon) untuk kamera & nama zona.
 * Lantai 2: kit.slab() = lempeng melayang; kit.atLevel(y) = dinding/perabot bertumpu di level y.
 *
 * Semua koordinat memakai "frame lokal" (setFrame/withLocal): +z lokal = arah hadap fasad.
 */
import * as THREE from 'three';
import { cut, Pile, stamp, type Stamp } from './stamps';
import { Terrain, PrimBase } from './terrain';
import type { Plant, PlantKind } from '../assets/plants';
import type { Rock, RockForm, RockSkin } from '../assets/rocks';

export type MatKey =
  | 'wallCream'
  | 'wallWhite'
  | 'wallRed'
  | 'wallGreen'
  | 'wallBlue'
  | 'wallTan'
  | 'wallGray'
  | 'wallMustard'
  | 'brick'
  | 'stone'
  | 'trim'
  | 'trimDark'
  | 'door'
  | 'roof'
  | 'roofTin'
  | 'roofDark'
  | 'deck'
  | 'deckDark'
  | 'glass'
  | 'post'
  | 'metal'
  | 'leaf'
  | 'leafPine'
  | 'trunk'
  | 'rock'
  | 'rockDark'
  | 'mountain'
  | 'mountainFar'
  /* interior */
  | 'plaster'
  | 'wallpaper'
  | 'wallpaperBlue'
  | 'floor'
  | 'floorDark'
  | 'cloth'
  | 'clothGreen'
  | 'rug'
  | 'goodsRed'
  | 'goodsYellow'
  | 'goodsBlue'
  | 'brass'
  | 'bottle'
  | 'chalk'
  | 'paper'
  | 'fireRed'
  | 'void'
  /* luar kota */
  | 'hay'
  | 'crop'
  | 'soil'
  | 'gravel'
  | 'rail'
  | 'plaza'
  | 'water'
  /* perluasan Redrock */
  | 'redRock'
  | 'redRockDark'
  | 'sand'
  | 'cactus'
  /* bagian bangunan */
  | 'curtain';

const ONE = new THREE.Vector3(1, 1, 1);
const box = (edge: number) => stamp(`kotak|${edge}`, () => cut(new THREE.BoxGeometry(1, 1, 1), edge));
/** Ukuran petak gabungan: cukup besar agar jumlah objek rendah, cukup kecil agar yang di luar layar terbuang. */
const TILE = 90;
/** Papan dan bata mengulang tiap 2,2 meter dunia, jadi sambungannya pas di bangunan mana pun. */
const UV = 1 / 2.2;
const tileOf = (x: number, z: number) => `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
/** Tempat menghitung satu bentuk sebelum ditulis ke petaknya. */
let work = { pos: new Float32Array(3072), nor: new Float32Array(3072), uv: new Float32Array(2048) };

interface Frame {
  x: number;
  z: number;
  y: number;
  yaw: number;
}

/**
 * Bukaan di dinding. Bukaan "pintu" (default: dasarnya ≤ 0.5 m di atas dasar dinding, atau door: true)
 * ikut membuka dinding padat pada rentang tingginya; jendela tetap padat (ambang bawahnya menahan karakter).
 */
export interface Opening {
  x: number;
  w: number;
  y0: number;
  h: number;
  door?: boolean;
}

export interface MatMesh {
  key: MatKey;
  mesh: THREE.Mesh;
}

/** Gunung di cakrawala: puncak, jari-jari kaki, dan tinggi (m). */
export interface Peak { x: number; z: number; r: number; h: number }

export interface ClearZone {
  x: number;
  z: number;
  w: number;
  d: number;
  yaw?: number;
}

export class Kit {
  readonly terrain: Terrain;
  readonly visual: boolean;
  private piles = new Map<MatKey, Map<string, Pile>>();
  private edgePos: number[] = [];
  private extras: THREE.Object3D[] = [];
  private f: Frame = { x: 0, z: 0, y: 0, yaw: 0 };
  private stack: Frame[] = [];
  private frameM = new THREE.Matrix4();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();

  /** ruangan aktif (dinding padat ditandai milik ruangan ini → kamera di dalam tidak terhalang) */
  private roomId: string | null = null;
  /** level dasar tabrakan untuk solid() (lantai 2, puncak bukit) */
  private levelY = 0;

  /** Pohon dan semak yang dicatat `plant`. Digambar sekaligus oleh `plantForest` (src/assets/plants.ts). */
  readonly plants: Plant[] = [];
  /** Jenis pohon yang tumbuh di sebuah tempat. `pick` 0..1. Map boleh menggantinya. */
  flora: (x: number, z: number, y: number, pine: boolean, pick: number) => PlantKind = (_x, _z, _y, pine) => (pine ? 'fir' : 'oak');

  /** Batu yang dicatat `rock`. Digambar sekaligus oleh `layRocks` (src/assets/rocks.ts). */
  readonly rocks: Rock[] = [];
  /** Gunung di cakrawala yang dicatat `peak`. Digambar `addPeaks` (ranges.ts). */
  readonly peaks: Peak[] = [];
  /** Kulit batu abu-abu di sebuah tempat: lembap berlumut kerak atau kering berdebu. Map boleh menggantinya. */
  stone: (x: number, z: number, y: number) => RockSkin = () => 'mossy';

  /** Area base map yang dikosongkan (elemen `clear`): bentuk dan dinding yang berpusat di dalamnya tidak dibuat. */
  clear: ClearZone[] = [];

  constructor(terrain: Terrain, visual: boolean, clear: ClearZone[] = []) {
    this.terrain = terrain;
    this.visual = visual;
    this.clear = clear;
  }
  private cleared(x: number, z: number) {
    return this.clear.some((c) => {
      const s = Math.sin(c.yaw ?? 0), k = Math.cos(c.yaw ?? 0), dx = x - c.x, dz = z - c.z;
      return Math.abs(dx * k - dz * s) <= c.w / 2 && Math.abs(dx * s + dz * k) <= c.d / 2;
    });
  }

  /* ───────── frame lokal ───────── */
  setFrame(x: number, z: number, yaw: number) {
    this.stack.length = 0;
    this.f = { x, z, y: 0, yaw };
    this.levelY = 0;
    this.syncFrame();
  }
  withLocal(lx: number, lz: number, ry: number, fn: () => void, ly = 0) {
    this.stack.push(this.f);
    const w = this.toWorld(lx, lz);
    this.f = { x: w.x, z: w.z, y: this.f.y + ly, yaw: this.f.yaw + ry };
    this.syncFrame();
    fn();
    this.f = this.stack.pop()!;
    this.syncFrame();
  }
  private syncFrame() {
    this.frameM.makeRotationY(this.f.yaw).setPosition(this.f.x, this.f.y, this.f.z);
  }
  toWorld(lx: number, lz: number) {
    const c = Math.cos(this.f.yaw);
    const s = Math.sin(this.f.yaw);
    return { x: this.f.x + lx * c + lz * s, z: this.f.z - lx * s + lz * c };
  }
  get yaw() {
    return this.f.yaw;
  }
  /** Tinggi tanah di titik lokal (untuk menaruh objek di atas bukit). */
  groundAt(lx: number, lz: number) {
    const w = this.toWorld(lx, lz);
    return this.terrain.heightAt(w.x, w.z, 0);
  }

  /* ───────── ruangan & level ───────── */
  /**
   * Ruangan interior: tapak dalam (lx,lz,w,d) di frame lokal, lantai floorY, plafon ceilY.
   * Dinding padat yang dibuat di dalam fn ditandai milik ruangan ini.
   */
  room(id: string, lx: number, lz: number, w: number, d: number, floorY: number, ceilY: number, fn: () => void) {
    const c = this.toWorld(lx, lz);
    this.terrain.addRoom(id, c.x, c.z, w, d, this.f.yaw, floorY, ceilY);
    const prev = this.roomId;
    this.roomId = id;
    fn();
    this.roomId = prev;
  }
  /** Semua solid() di dalam fn bertumpu di level y (lantai 2, puncak bukit). */
  atLevel(y: number, fn: () => void) {
    const prev = this.levelY;
    this.levelY = y;
    fn();
    this.levelY = prev;
  }
  /** Pengelompokan perabot interior (semantik saja). */
  furnish(fn: () => void) {
    fn();
  }

  /* ───────── fisika ───────── */
  /**
   * Dinding padat (tapak w × d di lokal, berpusat di lx,lz). h > 0 = puncak dinding (menghalangi kamera).
   * yRange = rentang tinggi tabrakan [y0, y1] (default: dari level aktif setinggi h, minimal 2.7 m).
   */
  solid(lx: number, lz: number, w: number, d: number, ry = 0, h = 0, yRange?: [number, number]) {
    const c = this.toWorld(lx, lz);
    if (this.cleared(c.x, c.z)) return;
    const y0 = yRange ? yRange[0] : this.levelY;
    const y1 = yRange ? yRange[1] : Math.max(h, this.levelY + 2.7);
    this.terrain.addSolid(c.x, c.z, w, d, this.f.yaw + ry, h, this.roomId ?? undefined, y0, y1);
  }
  obstacle(kind: 'fence' | 'box', x: number, z: number, w: number, d: number, bottom: number, height: number) {
    const y = this.f.y + bottom, before = this.terrain.solids.length;
    this.solid(x, z, w, d, 0, y + height, [y, y + height]);
    if (this.terrain.solids.length > before) this.terrain.solids[before].climb = kind;
  }
  /** Lantai pijak setinggi h dari tanah, sekaligus digambar dengan material mat. */
  walk(mat: MatKey, lx: number, lz: number, w: number, d: number, h: number, tag: PrimBase['tag'] = 'deck', visual = true) {
    const c = this.toWorld(lx, lz);
    if (this.cleared(c.x, c.z)) return;
    this.terrain.addBox(c.x, c.z, w, d, h, this.f.yaw, tag);
    if (visual) this.box(mat, lx, 0, lz, w, h, d);
  }
  /** Lempeng lantai melayang (lantai 2 / balkon): permukaan setinggi top, tebal t. */
  slab(mat: MatKey, lx: number, lz: number, w: number, d: number, top: number, t = 0.16, tag: PrimBase['tag'] = 'floor') {
    const c = this.toWorld(lx, lz);
    if (this.cleared(c.x, c.z)) return;
    this.terrain.addSlab(c.x, c.z, w, d, top, top - t, this.f.yaw, tag);
    this.box(mat, lx, top - t, lz, w, t, d);
  }
  /** Bukit landai (bisa didaki): kubah berprofil (1−ρ²)² → kemiringan maks ≈ 0.77·h/r. */
  hill(lx: number, lz: number, rx: number, rz: number, h: number, ph: number) {
    const c = this.toWorld(lx, lz);
    this.terrain.addDome(c.x, c.z, rx, rz, h, this.f.yaw, ph, 2, 'hill');
  }

  /* ───────── geometri (no-op saat visual = false) ───────── */
  /** Kotak dengan DASAR di y0 (bukan pusat). */
  box(mat: MatKey, x: number, y0: number, z: number, w: number, h: number, d: number, ry = 0, edge = 25) {
    if (!this.visual) return;
    this.put(mat, box(edge), w, h, d, x, y0 + h / 2, z, 0, ry, 0);
  }
  /** Kotak berpusat di (x,y,z) dengan rotasi Euler XYZ. */
  boxC(mat: MatKey, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0, edge = 25) {
    if (!this.visual) return;
    this.put(mat, box(edge), w, h, d, x, y, z, rx, ry, rz);
  }
  cyl(mat: MatKey, x: number, y0: number, z: number, r: number, h: number, seg = 8, rTop = r, edge = 50) {
    if (!this.visual) return;
    const s = stamp(`tabung|${rTop / r}|${h / r}|${seg}|${edge}`, () => cut(new THREE.CylinderGeometry(rTop / r, 1, h / r, seg), edge));
    this.put(mat, s, r, r, r, x, y0 + h / 2, z, 0, 0, 0);
  }
  cylC(mat: MatKey, x: number, y: number, z: number, r: number, h: number, rx: number, ry: number, rz: number, seg = 10, edge = 50) {
    if (!this.visual) return;
    this.put(mat, stamp(`tabung|${seg}|${edge}`, () => cut(new THREE.CylinderGeometry(1, 1, 1, seg), edge)), r, h, r, x, y, z, rx, ry, rz);
  }
  cone(mat: MatKey, x: number, y0: number, z: number, r: number, h: number, seg = 8, ry = 0, edge = 0) {
    if (!this.visual) return;
    this.put(mat, stamp(`kerucut|${h / r}|${seg}|${edge}`, () => cut(new THREE.ConeGeometry(1, h / r, seg), edge)), r, r, r, x, y0 + h / 2, z, 0, ry, 0);
  }
  /** Bola, dipenyet setinggi `sy`. Makin besar makin halus, jadi pinggirnya tidak pernah bersegi. */
  blob(mat: MatKey, x: number, y: number, z: number, r: number, sy = 1) {
    if (!this.visual) return;
    const detail = r > 2 ? 9 : r > 0.6 ? 6 : r > 0.2 ? 4 : r > 0.12 ? 3 : 2;
    this.put(mat, stamp(`bola|${detail}`, () => cut(new THREE.IcosahedronGeometry(1, detail), 0)), r, r * sy, r, x, y, z, 0, 0, 0);
  }
  /** Bentuk putar: profil [jari-jari, tinggi] dari bawah ke atas diputar mengelilingi (x, z). Mangkuk, kolam, vas, tiang. */
  lathe(mat: MatKey, x: number, y0: number, z: number, profile: Array<[number, number]>, seg = 40) {
    if (!this.visual) return;
    // Tiap ruas profil berdiri sendiri, jadi sudutnya tajam dan kelilingnya halus.
    for (let i = 1; i < profile.length; i++) {
      const g = new THREE.LatheGeometry(profile.slice(i - 1, i + 1).map(([r, y]) => new THREE.Vector2(r, y)), seg);
      this.put(mat, cut(g, 0), 1, 1, 1, x, y0, z, 0, 0, 0);
    }
  }
  /** Lempeng elips mendatar menghadap ke atas: muka air, permadani bulat. */
  disc(mat: MatKey, x: number, y: number, z: number, rx: number, rz = rx) {
    if (!this.visual) return;
    this.put(mat, stamp('cakram', () => cut(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), 0)), rx, 1, rz, x, y, z, 0, 0, 0);
  }
  /** Pipa halus melewati titik-titik ini, jari-jari `r`: pancuran, selang, pegangan. */
  tube(mat: MatKey, points: Array<[number, number, number]>, r: number, seg = 14, sides = 7) {
    if (!this.visual) return;
    this.put(mat, cut(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, sides), 0), 1, 1, 1, 0, 0, 0, 0, 0, 0);
  }
  /** Batu berpusat di (x, y, z), setengah ukurannya sx, sy, sz: kerikil sungai, bongkah, sampai tebing. */
  rock(mat: MatKey, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, form?: RockForm) {
    if (!this.visual) return;
    const c = this.toWorld(x, z), up = this.f.y + y;
    if (!this.cleared(c.x, c.z)) this.rocks.push({ x: c.x, y: up, z: c.z, sx, sy, sz, yaw: this.f.yaw + ry, mat, skin: mat.startsWith('red') ? 'dry' : this.stone(c.x, c.z, up), form });
  }
  /** Gunung jauh yang tidak bisa didatangi. */
  peak(x: number, z: number, r: number, h: number) {
    if (this.visual) this.peaks.push({ x, z, r, h });
  }
  /** Tumbuhan bermodel setinggi `tall`, akarnya di (x, y, z). `own` = putaran, bentuk, dan panjangnya sendiri. */
  plant(kind: PlantKind, x: number, y: number, z: number, tall: number, seed: number, own: Pick<Plant, 'yaw' | 'form' | 'long'> = {}) {
    if (!this.visual) return;
    const c = this.toWorld(x, z);
    if (!this.cleared(c.x, c.z)) this.plants.push({ kind, x: c.x, y: this.f.y + y, z: c.z, tall, seed, ...own, ...(own.yaw === undefined ? {} : { yaw: this.f.yaw + own.yaw }) });
  }
  /** Prisma segitiga (alas lebar `span`, tinggi `rise`) diekstrusi sepanjang `len`, berpusat di (x, y0, z). */
  prism(mat: MatKey, x: number, y0: number, z: number, span: number, rise: number, len: number, ry = 0) {
    this.poly(mat, x, y0, z, [
      [-span / 2, 0],
      [span / 2, 0],
      [0, rise],
    ], len, ry);
  }
  /** Poligon (titik [x, y] di bidang lokal x-y) diekstrusi sepanjang `len` (sumbu z), berpusat di (x, y0, z). */
  poly(mat: MatKey, x: number, y0: number, z: number, pts: Array<[number, number]>, len: number, ry = 0) {
    if (!this.visual) return;
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -len / 2);
    this.put(mat, cut(g, 25), 1, 1, 1, x, y0, z, 0, ry, 0);
  }
  /**
   * Lempeng atap tebal t yang muka BAWAHNYA tepat melewati garis profil (ax,ay)→(bx,by) di bidang x-y lokal,
   * memanjang `len` searah z dan berpusat di cz. Dipakai agar sambungan atap (bubungan/lipatan) presisi.
   */
  roofSpan(mat: MatKey, ax: number, ay: number, bx: number, by: number, cz: number, len: number, t = 0.12) {
    if (!this.visual) return;
    const dx = bx - ax;
    const dy = by - ay;
    const L = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    // normal ke atas-luar dari garis profil
    let nx = -dy / L;
    let ny = dx / L;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    this.boxC(mat, (ax + bx) / 2 + (nx * t) / 2, (ay + by) / 2 + (ny * t) / 2, cz, L, t, len, 0, 0, ang);
  }

  /**
   * Atap pelana: dinding segitiga (prisma) + dua lempeng atap miring dengan overhang.
   * ridgeAlongZ = true → bubungan searah kedalaman (pelana menghadap depan, khas ruko false-front).
   */
  gable(wallMat: MatKey, roofMat: MatKey, cx: number, cz: number, w: number, d: number, y0: number, rise: number, ov = 0.35, ridgeAlongZ = true) {
    if (!this.visual) return;
    const span = ridgeAlongZ ? w : d;
    const len = ridgeAlongZ ? d : w;
    const ry = ridgeAlongZ ? 0 : Math.PI / 2;
    this.prism(wallMat, cx, y0, cz, span, rise, len, ry);
    const a = Math.atan2(rise, span / 2);
    const run = span / 2 + ov;
    const slab = run / Math.cos(a);
    const t = 0.12, end = len / 2 + ov, edge: MatKey = wallMat === 'trunk' || wallMat === 'floorDark' || wallMat === 'deck' ? 'post' : 'trim';
    // Titik di lereng sisi `side`: `s` meter dari bubungan, `n` meter di atas muka bawah atap, `v` meter sepanjang bubungan.
    const lay = (mat: MatKey, side: number, s: number, n: number, v: number, w: number, h: number, l: number, tilt = -side * a) => {
      const u = side * (s * Math.cos(a) + n * Math.sin(a)), y = y0 + rise - s * Math.sin(a) + n * Math.cos(a);
      this.boxC(mat, ridgeAlongZ ? cx + u : cx + v, y, ridgeAlongZ ? cz + v : cz - u, w, h, l, 0, ry, tilt, mat === roofMat && l > 1 ? 25 : 0);
    };
    for (const side of [1, -1]) {
      lay(roofMat, side, slab / 2, t / 2, 0, slab, t, 2 * end);
      lay(roofMat, side, 0.09, t + 0.02, 0, 0.2, 0.05, 2 * end + 0.1); // bubungan
      for (const e of [1, -1]) lay(edge, side, slab / 2 + 0.01, t + 0.018 - 0.11, e * (end + 0.02), slab + 0.02, 0.22, 0.05); // papan lis di ujung
      lay(edge, side, slab + 0.012, 0.03, 0, 0.045, 0.19, 2 * end + 0.085, 0); // papan lis di tritisan
    }
  }

  /**
   * Dinding sepanjang sumbu x lokal (x0→x1) di kedalaman z (tebal t), dari y0 sampai y1, dengan bukaan.
   * Dinding dipecah per segmen x, lalu per potongan vertikal di antara bukaan; tiap potongan = kotak visual
   * + solid dengan rentang tinggi potongan itu. Hasilnya pintu lantai bawah tidak ikut membolongi lantai atas.
   */
  wallX(mat: MatKey, x0: number, x1: number, y0: number, y1: number, z: number, t: number, openings: Opening[] = [], solid = true) {
    const xs = new Set<number>([x0, x1]);
    for (const o of openings) {
      xs.add(Math.min(x1, Math.max(x0, o.x - o.w / 2)));
      xs.add(Math.min(x1, Math.max(x0, o.x + o.w / 2)));
    }
    const cuts = [...xs].sort((a, b) => a - b);
    type Piece = { p0: number; p1: number; pass: boolean };
    const piecesAt = (mid: number): Piece[] => {
      const holes = openings
        .filter((o) => Math.abs(mid - o.x) < o.w / 2)
        .map((o) => ({ a: Math.max(y0, o.y0), b: Math.min(y1, o.y0 + o.h), door: o.door ?? o.y0 - y0 <= 0.5 }))
        .sort((p, q) => p.a - q.a);
      const out: Piece[] = [];
      let cur = y0;
      for (const hole of holes) {
        if (hole.a > cur + 0.001) out.push({ p0: cur, p1: hole.a, pass: false });
        // jendela: bukaan tetap padat untuk tabrakan, tidak digambar
        if (!hole.door) out.push({ p0: hole.a, p1: hole.b, pass: true });
        cur = Math.max(cur, hole.b);
      }
      if (y1 > cur + 0.001) out.push({ p0: cur, p1: y1, pass: false });
      return out;
    };
    // gabungkan segmen bertetangga dengan struktur potongan sama (lebih sedikit solid/kotak)
    let a = cuts[0];
    let prevKey = '';
    let prevPieces: Piece[] = [];
    const flush = (from: number, to: number, pieces: Piece[]) => {
      if (to - from < 0.001) return;
      const cx = (from + to) / 2;
      for (const pc of pieces) {
        // Di bawah ambang pintu dindingnya berhenti sedikit lebih rendah dari lantai, supaya mukanya tidak berebut.
        const sill = openings.some((o) => (o.door ?? o.y0 - y0 <= 0.5) && Math.abs(o.y0 - pc.p1) < 0.001 && Math.abs(cx - o.x) < o.w / 2);
        if (!pc.pass) this.box(mat, cx, pc.p0, z, to - from, pc.p1 - pc.p0 - (sill ? 0.02 : 0), t);
      }
      if (!solid) return;
      // solid: gabungkan potongan bersambung (jendela ikut padat)
      let s0: number | null = null;
      let s1 = 0;
      for (const pc of pieces) {
        if (s0 === null) {
          s0 = pc.p0;
          s1 = pc.p1;
        } else if (Math.abs(pc.p0 - s1) < 0.001) s1 = pc.p1;
        else {
          this.solid(cx, z, to - from, t, 0, y1, [s0, s1]);
          s0 = pc.p0;
          s1 = pc.p1;
        }
      }
      if (s0 !== null) this.solid(cx, z, to - from, t, 0, y1, [s0, s1]);
    };
    for (let i = 0; i < cuts.length - 1; i++) {
      const l = cuts[i];
      const r = cuts[i + 1];
      if (r - l < 0.001) continue;
      const pieces = piecesAt((l + r) / 2);
      const key = pieces.map((p) => `${p.p0.toFixed(3)}:${p.p1.toFixed(3)}:${p.pass}`).join('|');
      if (key !== prevKey) {
        flush(a, l, prevPieces);
        a = l;
        prevKey = key;
        prevPieces = pieces;
      }
    }
    flush(a, cuts[cuts.length - 1], prevPieces);
  }
  /** Dinding sepanjang sumbu z lokal (z0→z1) di posisi x. Bukaan memakai koordinat z (o.x = posisi z). */
  wallZ(mat: MatKey, z0: number, z1: number, y0: number, y1: number, x: number, t: number, openings: Opening[] = [], solid = true) {
    // frame berputar +90°: x' lokal = −z induk
    this.withLocal(x, 0, Math.PI / 2, () => {
      this.wallX(mat, -z1, -z0, y0, y1, 0, t, openings.map((o) => ({ ...o, x: -o.x })), solid);
    });
  }

  /** Tirai di balik kaca, berbeda di tiap jendela: sepasang, kerai separuh, tirai rendah, atau tidak ada. */
  private drape(x: number, y0: number, z: number, w: number, h: number) {
    const c = this.toWorld(x, z), s = Math.sin(c.x * 3.71 + c.z * 5.33 + (this.f.y + y0) * 7.97) * 43758.5453, r = s - Math.floor(s);
    if (r < 0.4) for (const side of [-1, 1]) this.box('curtain', x + side * w * 0.39, y0, z, w * 0.22, h, 0.004, 0, 0);
    else if (r < 0.6) this.box('curtain', x, y0 + h * 0.58, z, w, h * 0.42, 0.004, 0, 0);
    else if (r < 0.72) this.box('curtain', x, y0, z, w, h * 0.45, 0.004, 0, 0);
  }
  /** Jendela berbingkai: kaca, tirai, palang, kepala dan ambang yang menonjol. Menghadap +z lokal pada bidang z. */
  win(x: number, y0: number, z: number, w: number, h: number, mull = true) {
    if (!this.visual) return;
    const b = 0.09;
    this.box('glass', x, y0, z + 0.015, w, h, 0.03);
    this.drape(x, y0, z + 0.031, w, h);
    this.box('trim', x, y0 + h + b, z + 0.06, w + 2 * b + 0.12, 0.045, 0.12, 0, 0);
    for (const s of [-1, 1]) this.box('trim', x + s * (w / 2 - 0.02), y0 - b - 0.15, z + 0.053, 0.07, 0.1, 0.106, 0, 0);
    this.box('trim', x, y0 - b, z + 0.04, w + 2 * b, b, 0.08);
    this.box('trim', x, y0 + h, z + 0.04, w + 2 * b, b, 0.08);
    this.box('trim', x - w / 2 - b / 2, y0, z + 0.04, b, h, 0.08);
    this.box('trim', x + w / 2 + b / 2, y0, z + 0.04, b, h, 0.08);
    this.box('trim', x, y0 - b - 0.05, z + 0.07, w + 2 * b + 0.1, 0.05, 0.16); // ambang jendela
    if (mull) {
      this.box('trim', x, y0, z + 0.035, 0.045, h, 0.04, 0, 0);
      this.box('trim', x, y0 + h * 0.55, z + 0.035, w, 0.045, 0.04, 0, 0);
    }
  }
  /** Sisi dalam jendela (kaca + bingkai tipis), menghadap −z lokal pada bidang z (muka dalam dinding). */
  winInner(x: number, y0: number, z: number, w: number, h: number) {
    if (!this.visual) return;
    this.box('glass', x, y0, z - 0.015, w, h, 0.03, 0, 0);
    this.box('trim', x, y0 - 0.07, z - 0.05, w + 0.16, 0.07, 0.1, 0, 0);
    this.box('trim', x, y0 + h, z - 0.03, w + 0.16, 0.06, 0.06, 0, 0);
  }
  /** Pintu berbingkai dan berpanel (dua daun bila double, panel atasnya kaca). open = hanya bingkai (bukaan nyata). */
  door(x: number, y0: number, z: number, w: number, h: number, double = false, open = false) {
    if (!this.visual) return;
    const b = 0.1;
    if (!open) this.box('door', x, y0, z + 0.02, w, h, 0.04);
    this.box('trim', x, y0 + h, z + 0.045, w + 2 * b, b, 0.09);
    this.box('trim', x - w / 2 - b / 2, y0, z + 0.045, b, h, 0.09);
    this.box('trim', x + w / 2 + b / 2, y0, z + 0.045, b, h, 0.09);
    this.box('trim', x, y0 + h + b, z + 0.06, w + 2 * b + 0.14, 0.05, 0.14, 0, 0);
    if (open) return;
    const n = double ? 2 : 1, lw = w / n, mid = Math.max(0.8, h * 0.4);
    for (let i = 0; i < n; i++) {
      const cx = x + (i - (n - 1) / 2) * lw, bar = Math.min(0.13, lw * 0.16);
      // Rangka daun menonjol, panelnya masuk.
      for (const s of [-1, 1]) this.box('door', cx + s * (lw / 2 - bar / 2 - 0.006), y0 + 0.01, z + 0.052, bar, h - 0.02, 0.026, 0, 0);
      for (const [y, t] of [[0.01, 0.24], [mid, 0.15], [h - 0.17, 0.16]]) this.box('door', cx, y0 + y, z + 0.052, lw - 2 * bar - 0.01, t, 0.025, 0, 0);
      if (double) this.box('glass', cx, y0 + mid + 0.15, z + 0.046, lw - 2 * bar - 0.02, h - mid - 0.32, 0.01, 0, 0);
      else this.box('door', cx, y0 + mid + 0.15 + (h - mid - 0.32) * 0.5 - 0.03, z + 0.052, lw - 2 * bar - 0.01, 0.06, 0.025, 0, 0);
      this.blob('brass', cx + (double ? (i ? -1 : 1) : 1) * (lw / 2 - bar / 2 - 0.006), y0 + mid + 0.06, z + 0.095, 0.036);
    }
    if (double) this.box('trimDark', x, y0, z + 0.05, 0.022, h, 0.05, 0, 0);
  }
  /** Papan nama bertulisan (mesh terpisah bertekstur kanvas). */
  sign(text: string, x: number, yc: number, z: number, w: number, h: number, style: 'wood' | 'gold' = 'wood') {
    if (!this.visual) return;
    this.box('trimDark', x, yc - h / 2 - 0.07, z + 0.037, w + 0.14, h + 0.14, 0.06);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), signMaterial(text, w / h, style));
    mesh.position.set(x, yc, z + 0.072);
    this.addExtra(mesh);
  }
  /** Poster/lukisan datar bertekstur (WANTED, peta, papan tulis) di bidang z menghadap +z lokal. */
  poster(kind: 'wanted' | 'map' | 'notice' | 'painting' | 'chalk', x: number, yc: number, z: number, w: number, h: number, seed = 0) {
    if (!this.visual) return;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), posterMaterial(kind, w / h, seed));
    mesh.position.set(x, yc, z + 0.012);
    this.addExtra(mesh);
  }
  /**
   * Kotak bernama sebagai mesh terpisah (tidak digabung) — untuk objek yang digerakkan sutradara (mis. daun pintu geser).
   * Dasar di y0. Bisa dicari lewat scene.getObjectByName(name).
   */
  namedBox(name: string, color: number, x: number, y0: number, z: number, w: number, h: number, d: number) {
    if (!this.visual) return;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
    mesh.position.set(x, y0 + h / 2, z);
    mesh.name = name;
    this.addExtra(mesh);
    mesh.castShadow = true;
  }
  private addExtra(mesh: THREE.Mesh) {
    mesh.updateMatrix();
    mesh.matrix.premultiply(this.frameM);
    mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    if (this.cleared(mesh.position.x, mesh.position.z)) return;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    this.extras.push(mesh);
  }

  /** Tempel satu cetakan: diskalakan, diputar, dipindah, lalu ditulis ke petak material di bawahnya. */
  private put(mat: MatKey, s: Stamp, sx: number, sy: number, sz: number, x: number, y: number, z: number, rx: number, ry: number, rz: number) {
    this.e.set(rx, ry, rz);
    this.q.setFromEuler(this.e);
    this.p.set(x, y, z);
    const e = this.m.compose(this.p, this.q, ONE).premultiply(this.frameM).elements;
    if (this.clear.length && this.cleared(e[12], e[14])) return;
    const { pos, nor, edges } = s, n = pos.length / 3;
    if (work.pos.length < pos.length) work = { pos: new Float32Array(pos.length), nor: new Float32Array(pos.length), uv: new Float32Array(n * 2) };
    const P = work.pos, N = work.nor, U = work.uv, skew = sx !== sy || sy !== sz;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0, a = 0; i < n; i++, a += 3) {
      const lx = pos[a] * sx, ly = pos[a + 1] * sy, lz = pos[a + 2] * sz;
      P[a] = e[0] * lx + e[4] * ly + e[8] * lz + e[12];
      P[a + 1] = e[1] * lx + e[5] * ly + e[9] * lz + e[13];
      P[a + 2] = e[2] * lx + e[6] * ly + e[10] * lz + e[14];
      let nx = nor[a], ny = nor[a + 1], nz = nor[a + 2];
      if (skew) {
        nx /= sx;
        ny /= sy;
        nz /= sz;
        const l = 1 / Math.hypot(nx, ny, nz);
        nx *= l;
        ny *= l;
        nz *= l;
      }
      N[a] = e[0] * nx + e[4] * ny + e[8] * nz;
      N[a + 1] = e[1] * nx + e[5] * ny + e[9] * nz;
      N[a + 2] = e[2] * nx + e[6] * ny + e[10] * nz;
      const px = P[a], py = P[a + 1], pz = P[a + 2], ax = Math.abs(N[a]), ay = Math.abs(N[a + 1]), az = Math.abs(N[a + 2]);
      const top = ay >= ax && ay >= az, side = !top && ax >= az;
      U[i * 2] = (side ? pz : px) * UV;
      U[i * 2 + 1] = (top ? pz : py) * UV;
      if (px < x0) x0 = px;
      if (px > x1) x1 = px;
      if (py < y0) y0 = py;
      if (py > y1) y1 = py;
      if (pz < z0) z0 = pz;
      if (pz > z1) z1 = pz;
    }
    for (let v = 0; v < edges.length; v += 3) {
      const lx = edges[v] * sx, ly = edges[v + 1] * sy, lz = edges[v + 2] * sz;
      this.edgePos.push(e[0] * lx + e[4] * ly + e[8] * lz + e[12], e[1] * lx + e[5] * ly + e[9] * lz + e[13], e[2] * lx + e[6] * ly + e[10] * lz + e[14]);
    }
    // Yang datar di tanah (jalan, trotoar, lantai) tidak menggambar bayangan, jadi petaknya terpisah.
    const low = y1 - y0 < 0.25 && y1 < 0.6, key = tileOf((x0 + x1) / 2, (z0 + z1) / 2) + (low ? '|flat' : '');
    let tiles = this.piles.get(mat);
    if (!tiles) this.piles.set(mat, (tiles = new Map()));
    let pile = tiles.get(key);
    if (!pile) tiles.set(key, (pile = new Pile()));
    pile.add(P, N, U, n);
  }
  /** Jadikan satu mesh per material per petak, supaya bagian kota di luar layar tidak ikut digambar. */
  finish(group: THREE.Group, mats: Record<MatKey, THREE.Material>, edgeMat: THREE.LineBasicMaterial, noShadow: MatKey[] = []) {
    const meshes: MatMesh[] = [];
    for (const [k, tiles] of this.piles) {
      for (const [key, pile] of tiles) {
        const mesh = new THREE.Mesh(pile.geometry(), mats[k]);
        mesh.castShadow = !noShadow.includes(k) && !key.endsWith('|flat');
        mesh.receiveShadow = true;
        mesh.matrixAutoUpdate = false;
        group.add(mesh);
        meshes.push({ key: k, mesh });
      }
    }
    this.piles.clear();
    if (this.edgePos.length) {
      // garis tepi juga dipetakan per petak (titik tengah segmen)
      const ep = this.edgePos;
      const parts = new Map<string, number[]>();
      for (let i = 0; i + 5 < ep.length; i += 6) {
        const key = tileOf((ep[i] + ep[i + 3]) * 0.5, (ep[i + 2] + ep[i + 5]) * 0.5);
        let arr = parts.get(key);
        if (!arr) parts.set(key, (arr = []));
        arr.push(ep[i], ep[i + 1], ep[i + 2], ep[i + 3], ep[i + 4], ep[i + 5]);
      }
      for (const arr of parts.values()) {
        const eg = new THREE.BufferGeometry();
        eg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
        eg.computeBoundingSphere();
        const ls = new THREE.LineSegments(eg, edgeMat);
        ls.matrixAutoUpdate = false;
        group.add(ls);
      }
      this.edgePos = [];
    }
    for (const x of this.extras) group.add(x);
    this.extras = [];
    return meshes;
  }
}

/* ───────── tekstur kanvas: papan nama & poster ───────── */
function canvasTex(c: HTMLCanvasElement) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function signMaterial(text: string, aspect: number, style: 'wood' | 'gold') {
  const W = 512;
  const H = Math.max(64, Math.round(W / Math.max(aspect, 0.5)));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = style === 'gold' ? '#27313a' : '#e9dcb6';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = style === 'gold' ? '#c9a24a' : '#5a3d27';
  g.lineWidth = Math.max(6, H * 0.08);
  g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth);
  g.fillStyle = style === 'gold' ? '#e8c56a' : '#2d1f15';
  let size = H * 0.62;
  g.font = `700 ${size}px Georgia, 'Times New Roman', serif`;
  while (g.measureText(text).width > W * 0.86 && size > 10) {
    size -= 2;
    g.font = `700 ${size}px Georgia, 'Times New Roman', serif`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, W / 2, H / 2 + size * 0.04);
  return new THREE.MeshToonMaterial({ map: canvasTex(c) });
}

function posterMaterial(kind: 'wanted' | 'map' | 'notice' | 'painting' | 'chalk', aspect: number, seed: number) {
  const W = 256;
  const H = Math.max(64, Math.round(W / Math.max(aspect, 0.3)));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const serif = (px: number) => `700 ${px}px Georgia, 'Times New Roman', serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (kind === 'wanted') {
    g.fillStyle = '#e4d2a4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#3a2414';
    g.font = serif(H * 0.13);
    g.fillText('WANTED', W / 2, H * 0.12);
    // wajah stickman kartun
    g.lineWidth = 6;
    g.strokeStyle = '#3a2414';
    g.beginPath();
    g.arc(W / 2, H * 0.42, H * 0.15, 0, Math.PI * 2);
    g.stroke();
    g.fillRect(W / 2 - H * 0.07, H * 0.38, H * 0.03, H * 0.03);
    g.fillRect(W / 2 + H * 0.04, H * 0.38, H * 0.03, H * 0.03);
    g.font = serif(H * 0.08);
    g.fillText('DEAD OR ALIVE', W / 2, H * 0.7);
    g.font = serif(H * 0.11);
    g.fillText(`$${(seed % 9) + 1}00`, W / 2, H * 0.85);
  } else if (kind === 'map') {
    g.fillStyle = '#dcc79a';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#6b4b2c';
    g.lineWidth = 4;
    g.strokeRect(6, 6, W - 12, H - 12);
    g.fillStyle = '#7fa0b0';
    g.fillRect(10, H * 0.7, W - 20, H * 0.25);
    g.strokeStyle = '#6b4b2c';
    g.setLineDash([8, 6]);
    g.beginPath();
    g.moveTo(W * 0.15, H * 0.6);
    g.bezierCurveTo(W * 0.4, H * 0.2, W * 0.6, H * 0.8, W * 0.82, H * 0.3);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#a3301f';
    g.font = serif(H * 0.18);
    g.fillText('X', W * 0.82, H * 0.3);
  } else if (kind === 'notice') {
    g.fillStyle = '#7b5b3f';
    g.fillRect(0, 0, W, H);
    const rnd = (k: number) => ((Math.sin((seed + 1) * 97.3 + k * 12.9) * 43758.5) % 1 + 1) % 1;
    for (let i = 0; i < 6; i++) {
      const x = 14 + rnd(i) * (W - 90);
      const y = 12 + rnd(i + 9) * (H - 80);
      g.fillStyle = i % 2 ? '#efe6cf' : '#e4d2a4';
      g.fillRect(x, y, 70, 60);
      g.fillStyle = '#5a3d27';
      for (let l = 0; l < 4; l++) g.fillRect(x + 8, y + 12 + l * 11, 54 - (l % 2) * 16, 4);
    }
  } else if (kind === 'painting') {
    g.fillStyle = '#c9a24a';
    g.fillRect(0, 0, W, H);
    const sky = ['#8fb3c9', '#e0a26b', '#9fb88f'][seed % 3];
    g.fillStyle = sky;
    g.fillRect(14, 14, W - 28, H - 28);
    g.fillStyle = '#6d7f8c';
    g.beginPath();
    g.moveTo(14, H - 14);
    g.lineTo(W * 0.4, H * 0.35);
    g.lineTo(W * 0.65, H * 0.6);
    g.lineTo(W * 0.85, H * 0.4);
    g.lineTo(W - 14, H - 14);
    g.fill();
  } else {
    g.fillStyle = '#2f4436';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8efe6';
    g.font = serif(H * 0.16);
    g.fillText('A B C', W * 0.3, H * 0.3);
    g.fillText('1 + 1 = 2', W * 0.6, H * 0.62);
    g.strokeStyle = '#8a6a48';
    g.lineWidth = 10;
    g.strokeRect(5, 5, W - 10, H - 10);
  }
  return new THREE.MeshToonMaterial({ map: canvasTex(c) });
}
