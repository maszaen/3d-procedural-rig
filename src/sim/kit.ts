/**
 * kit.ts — Pembangun geometri kota yang SAMA untuk tabrakan & visual.
 *
 * Satu fungsi layout (town.ts) dipanggil dua kali:
 *   1) visual = false → hanya mencatat lantai pijak (Terrain prim), dinding padat (Terrain solid) & ruangan.
 *   2) visual = true  → juga membuat geometri, lalu digabung per-(layer, material) → sedikit draw call.
 * Karena layout deterministik, yang terlihat = yang ditabrak.
 *
 * Interior & cutaway:
 *   kit.room(id, ...) mendaftarkan tapak ruangan. Selama di dalam blok room(), geometri yang berada DI ATAS
 *   garis potong (lantai + ~1.15 m) masuk ke layer `cut:<id>` (atap, dinding atas, papan nama, kanopi).
 *   Kotak dinding yang melintasi garis potong dibelah dua otomatis. Saat karakter masuk ruangan,
 *   layer itu disembunyikan sehingga kamera bisa melihat isi ruangan dari atas (gaya The Sims).
 *   Perabot di dalam blok kit.furnish() tidak pernah dipotong.
 *
 * Semua koordinat memakai "frame lokal" (setFrame/withLocal): +z lokal = arah hadap fasad.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Terrain, PrimBase } from './terrain';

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
  | 'water';

const ONE = new THREE.Vector3(1, 1, 1);
export const MAIN_LAYER = 'main';
export const CUT_H = 1.15;

interface Frame {
  x: number;
  z: number;
  y: number;
  yaw: number;
}

/** Bukaan di dinding (pintu: y0 dekat lantai → dinding padat ikut dibuka; jendela: hanya visual). */
export interface Opening {
  x: number;
  w: number;
  y0: number;
  h: number;
}

export interface LayerMesh {
  layer: string;
  key: MatKey;
  mesh: THREE.Mesh;
}

export class Kit {
  readonly terrain: Terrain;
  readonly visual: boolean;
  private geos = new Map<string, THREE.BufferGeometry[]>();
  private edges = new Map<string, number[]>();
  private extras = new Map<string, THREE.Object3D[]>();
  private f: Frame = { x: 0, z: 0, y: 0, yaw: 0 };
  private stack: Frame[] = [];
  private frameM = new THREE.Matrix4();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private v = new THREE.Vector3();

  /* cutaway */
  private roomId: string | null = null;
  private cutY: number | null = null;
  private noCut = 0;

  constructor(terrain: Terrain, visual: boolean) {
    this.terrain = terrain;
    this.visual = visual;
  }

  /* ───────── frame lokal ───────── */
  setFrame(x: number, z: number, yaw: number) {
    this.stack.length = 0;
    this.f = { x, z, y: 0, yaw };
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
  get y() {
    return this.f.y;
  }
  /** Tinggi tanah di titik lokal (untuk menaruh objek di atas bukit). */
  groundAt(lx: number, lz: number) {
    const w = this.toWorld(lx, lz);
    return this.terrain.heightAt(w.x, w.z);
  }

  /* ───────── ruangan & cutaway ───────── */
  /**
   * Ruangan interior: tapak dalam (lx,lz,w,d) di frame lokal, lantai setinggi floorY.
   * Semua dinding padat yang dibuat di dalam fn ditandai milik ruangan ini.
   */
  room(id: string, lx: number, lz: number, w: number, d: number, floorY: number, fn: () => void, cutH = CUT_H) {
    const c = this.toWorld(lx, lz);
    this.terrain.addRoom(id, c.x, c.z, w, d, this.f.yaw);
    const prevRoom = this.roomId;
    const prevCut = this.cutY;
    this.roomId = id;
    this.cutY = this.f.y + floorY + cutH;
    fn();
    this.roomId = prevRoom;
    this.cutY = prevCut;
  }
  /** Perabot interior: tidak pernah ikut disembunyikan cutaway. */
  furnish(fn: () => void) {
    this.noCut++;
    fn();
    this.noCut--;
  }
  /** Dinding dalam (sekat) di dalam furnish(): tetap ikut cutaway seperti dinding luar. */
  structural(fn: () => void) {
    const n = this.noCut;
    this.noCut = 0;
    fn();
    this.noCut = n;
  }
  private cutActive() {
    return this.cutY !== null && this.noCut === 0 && this.roomId !== null;
  }
  private layerFor(worldYCenter: number) {
    if (this.cutActive() && worldYCenter > this.cutY!) return `cut:${this.roomId}`;
    return MAIN_LAYER;
  }

  /* ───────── fisika ───────── */
  /** Dinding padat (tapak w × d di lokal, berpusat di lx,lz). h > 0 = menghalangi kamera. */
  solid(lx: number, lz: number, w: number, d: number, ry = 0, h = 0) {
    const c = this.toWorld(lx, lz);
    this.terrain.addSolid(c.x, c.z, w, d, this.f.yaw + ry, h, this.roomId ?? undefined);
  }
  /** Lantai pijak setinggi h dari tanah (frame y diabaikan), sekaligus digambar dengan material mat. */
  walk(mat: MatKey, lx: number, lz: number, w: number, d: number, h: number, tag: PrimBase['tag'] = 'deck', visual = true) {
    const c = this.toWorld(lx, lz);
    this.terrain.addBox(c.x, c.z, w, d, h, this.f.yaw, tag);
    if (visual) this.box(mat, lx, 0, lz, w, h, d);
  }
  /** Bukit landai (bisa didaki): kubah berprofil (1−ρ²)² → kemiringan maks ≈ 0.77·h/r. */
  hill(lx: number, lz: number, rx: number, rz: number, h: number, ph: number) {
    const c = this.toWorld(lx, lz);
    this.terrain.addDome(c.x, c.z, rx, rz, h, this.f.yaw, ph, 2, 'hill');
  }

  /* ───────── geometri (no-op saat visual = false) ───────── */
  /** Kotak dengan DASAR di y0 (bukan pusat). Di dalam ruangan, kotak yang melintasi garis potong dibelah. */
  box(mat: MatKey, x: number, y0: number, z: number, w: number, h: number, d: number, ry = 0, edge = 25) {
    if (!this.visual) return;
    if (this.cutActive()) {
      const cut = this.cutY! - this.f.y;
      if (y0 < cut - 0.02 && y0 + h > cut + 0.02) {
        this.put(mat, new THREE.BoxGeometry(w, cut - y0, d), x, (y0 + cut) / 2, z, 0, ry, 0, edge);
        this.put(mat, new THREE.BoxGeometry(w, y0 + h - cut, d), x, (cut + y0 + h) / 2, z, 0, ry, 0, edge);
        return;
      }
    }
    this.put(mat, new THREE.BoxGeometry(w, h, d), x, y0 + h / 2, z, 0, ry, 0, edge);
  }
  /** Kotak berpusat di (x,y,z) dengan rotasi Euler XYZ. */
  boxC(mat: MatKey, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0, edge = 25) {
    if (!this.visual) return;
    this.put(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz, edge);
  }
  cyl(mat: MatKey, x: number, y0: number, z: number, r: number, h: number, seg = 8, rTop = r, edge = 50) {
    if (!this.visual) return;
    this.put(mat, new THREE.CylinderGeometry(rTop, r, h, seg), x, y0 + h / 2, z, 0, 0, 0, edge);
  }
  cylC(mat: MatKey, x: number, y: number, z: number, r: number, h: number, rx: number, ry: number, rz: number, seg = 10, edge = 50) {
    if (!this.visual) return;
    this.put(mat, new THREE.CylinderGeometry(r, r, h, seg), x, y, z, rx, ry, rz, edge);
  }
  cone(mat: MatKey, x: number, y0: number, z: number, r: number, h: number, seg = 8, ry = 0, edge = 0) {
    if (!this.visual) return;
    this.put(mat, new THREE.ConeGeometry(r, h, seg), x, y0 + h / 2, z, 0, ry, 0, edge);
  }
  blob(mat: MatKey, x: number, y: number, z: number, r: number, sy = 1, detail = 1) {
    if (!this.visual) return;
    const g = new THREE.IcosahedronGeometry(r, detail);
    g.scale(1, sy, 1);
    this.put(mat, g, x, y, z, 0, 0, 0, 0);
  }
  /** Batu besar bersudut (dodecahedron gepeng) — tebing, gua, tambang. */
  rock(mat: MatKey, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, edge = 40) {
    if (!this.visual) return;
    const g = new THREE.DodecahedronGeometry(1, 0);
    g.scale(sx, sy, sz);
    this.put(mat, g, x, y, z, 0, ry, 0, edge);
  }
  /** Prisma segitiga (alas lebar `span`, tinggi `rise`) diekstrusi sepanjang `len`, berpusat di (x, y0, z). */
  prism(mat: MatKey, x: number, y0: number, z: number, span: number, rise: number, len: number, ry = 0) {
    if (!this.visual) return;
    const s = new THREE.Shape();
    s.moveTo(-span / 2, 0);
    s.lineTo(span / 2, 0);
    s.lineTo(0, rise);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -len / 2);
    this.put(mat, g, x, y0, z, 0, ry, 0, 25);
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
    const t = 0.12;
    for (const side of [1, -1]) {
      const ox = (side * run) / 2 + side * Math.sin(a) * (t / 2);
      const oy = y0 + rise - (run * Math.tan(a)) / 2 + Math.cos(a) * (t / 2);
      const lx = ridgeAlongZ ? ox : 0;
      const lz = ridgeAlongZ ? 0 : -ox;
      this.boxC(roofMat, cx + lx, oy, cz + lz, slab, t, len + 2 * ov, 0, ry, -side * a);
    }
  }

  /**
   * Dinding sepanjang sumbu x lokal (x0→x1) di kedalaman z (pusat tebal t), dari y0 sampai y1,
   * dengan bukaan. Bukaan yang dasarnya ≤ 0.5 m di atas y0 = pintu → dinding padat ikut terbuka.
   * Dinding padat ditandai milik ruangan aktif dan menghalangi kamera setinggi y1.
   */
  wallX(mat: MatKey, x0: number, x1: number, y0: number, y1: number, z: number, t: number, openings: Opening[] = [], solid = true) {
    const ops = [...openings].sort((a, b) => a.x - b.x);
    let cur = x0;
    let solidFrom = x0;
    const flushSolid = (to: number) => {
      if (solid && to - solidFrom > 0.02) this.solid((solidFrom + to) / 2, z, to - solidFrom, t, 0, y1);
    };
    for (const o of ops) {
      const l = Math.max(x0, o.x - o.w / 2);
      const r = Math.min(x1, o.x + o.w / 2);
      if (l > cur + 0.001) this.box(mat, (cur + l) / 2, y0, z, l - cur, y1 - y0, t);
      const top = o.y0 + o.h;
      if (top < y1 - 0.001) this.box(mat, (l + r) / 2, top, z, r - l, y1 - top, t);
      if (o.y0 > y0 + 0.001) this.box(mat, (l + r) / 2, y0, z, r - l, o.y0 - y0, t);
      if (o.y0 - y0 <= 0.5) {
        flushSolid(l);
        solidFrom = r;
      }
      cur = r;
    }
    if (x1 > cur + 0.001) this.box(mat, (cur + x1) / 2, y0, z, x1 - cur, y1 - y0, t);
    flushSolid(x1);
  }
  /** Dinding sepanjang sumbu z lokal (z0→z1) di posisi x. Bukaan memakai koordinat z (o.x = posisi z). */
  wallZ(mat: MatKey, z0: number, z1: number, y0: number, y1: number, x: number, t: number, openings: Opening[] = [], solid = true) {
    // frame berputar +90°: x' lokal = −z induk
    this.withLocal(x, 0, Math.PI / 2, () => {
      this.wallX(mat, -z1, -z0, y0, y1, 0, t, openings.map((o) => ({ ...o, x: -o.x })), solid);
    });
  }

  /** Jendela berbingkai + kaca + palang silang, menghadap +z lokal pada bidang z. */
  win(x: number, y0: number, z: number, w: number, h: number, mull = true) {
    if (!this.visual) return;
    const b = 0.09;
    this.box('glass', x, y0, z + 0.015, w, h, 0.03);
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
  /** Pintu berbingkai (dua daun bila double). open = hanya bingkai (bukaan nyata). */
  door(x: number, y0: number, z: number, w: number, h: number, double = false, open = false) {
    if (!this.visual) return;
    const b = 0.1;
    if (!open) this.box('door', x, y0, z + 0.02, w, h, 0.04);
    this.box('trim', x, y0 + h, z + 0.045, w + 2 * b, b, 0.09);
    this.box('trim', x - w / 2 - b / 2, y0, z + 0.045, b, h, 0.09);
    this.box('trim', x + w / 2 + b / 2, y0, z + 0.045, b, h, 0.09);
    if (open) return;
    if (double) this.box('trimDark', x, y0, z + 0.045, 0.04, h, 0.05, 0, 0);
    this.box('trimDark', x, y0 + h * 0.62, z + 0.045, w * (double ? 1 : 0.8), 0.05, 0.05, 0, 0);
  }
  /** Papan nama bertulisan (mesh terpisah bertekstur kanvas). */
  sign(text: string, x: number, yc: number, z: number, w: number, h: number, style: 'wood' | 'gold' = 'wood') {
    if (!this.visual) return;
    this.box('trimDark', x, yc - h / 2 - 0.07, z + 0.03, w + 0.14, h + 0.14, 0.06);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), signMaterial(text, w / h, style));
    mesh.position.set(x, yc, z + 0.065);
    this.addExtra(mesh, yc);
  }
  /** Poster/lukisan datar bertekstur (WANTED, peta, papan tulis) di bidang z menghadap +z lokal. */
  poster(kind: 'wanted' | 'map' | 'notice' | 'painting' | 'chalk', x: number, yc: number, z: number, w: number, h: number, seed = 0) {
    if (!this.visual) return;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), posterMaterial(kind, w / h, seed));
    mesh.position.set(x, yc, z + 0.012);
    this.addExtra(mesh, yc);
  }
  private addExtra(mesh: THREE.Mesh, yc: number) {
    mesh.updateMatrix();
    mesh.matrix.premultiply(this.frameM);
    mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    const layer = this.layerFor(yc + this.f.y);
    let list = this.extras.get(layer);
    if (!list) this.extras.set(layer, (list = []));
    list.push(mesh);
  }

  private put(mat: MatKey, g: THREE.BufferGeometry, x: number, y: number, z: number, rx: number, ry: number, rz: number, edge: number) {
    this.e.set(rx, ry, rz);
    this.q.setFromEuler(this.e);
    this.p.set(x, y, z);
    this.m.compose(this.p, this.q, ONE).premultiply(this.frameM);
    g.applyMatrix4(this.m);
    this.v.set(x, y, z).applyMatrix4(this.frameM);
    const layer = this.layerFor(this.v.y);
    if (edge > 0) {
      const eg = new THREE.EdgesGeometry(g, edge);
      const a = eg.attributes.position.array;
      let el = this.edges.get(layer);
      if (!el) this.edges.set(layer, (el = []));
      for (let i = 0; i < a.length; i++) el.push(a[i]);
      eg.dispose();
    }
    const ng = g.index ? g.toNonIndexed() : g;
    if (ng !== g) g.dispose();
    for (const k of Object.keys(ng.attributes)) if (k !== 'position' && k !== 'normal') ng.deleteAttribute(k);
    ng.clearGroups();
    const key = `${layer}|${mat}`;
    let list = this.geos.get(key);
    if (!list) this.geos.set(key, (list = []));
    list.push(ng);
  }

  /**
   * Gabungkan semua geometri per (layer, material). Layer selain 'main' ditaruh di grup anak sendiri
   * (nama = id layer) supaya bisa disembunyikan saat cutaway.
   */
  finish(group: THREE.Group, mats: Record<MatKey, THREE.Material>, edgeMat: THREE.LineBasicMaterial, noShadow: MatKey[] = []) {
    const layerGroups = new Map<string, THREE.Group>();
    const groupFor = (layer: string) => {
      if (layer === MAIN_LAYER) return group;
      let g = layerGroups.get(layer);
      if (!g) {
        g = new THREE.Group();
        g.name = layer;
        group.add(g);
        layerGroups.set(layer, g);
      }
      return g;
    };
    const meshes: LayerMesh[] = [];
    for (const [k, list] of this.geos) {
      const [layer, matKey] = k.split('|') as [string, MatKey];
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mats[matKey]);
      mesh.castShadow = !noShadow.includes(matKey);
      mesh.receiveShadow = true;
      groupFor(layer).add(mesh);
      meshes.push({ layer, key: matKey, mesh });
    }
    this.geos.clear();
    for (const [layer, pos] of this.edges) {
      const eg = new THREE.BufferGeometry();
      eg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      groupFor(layer).add(new THREE.LineSegments(eg, edgeMat));
    }
    this.edges.clear();
    for (const [layer, list] of this.extras) for (const x of list) groupFor(layer).add(x);
    this.extras.clear();
    return { meshes, layerGroups };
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
