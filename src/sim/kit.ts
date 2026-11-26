/**
 * kit.ts — Pembangun geometri kota yang SAMA untuk tabrakan & visual.
 *
 * Satu fungsi layout (town.ts) dipanggil dua kali:
 *   1) visual = false → hanya mencatat lantai pijak (Terrain prim) & dinding padat (Terrain solid).
 *   2) visual = true  → juga membuat geometri, lalu digabung per-material (≈20 draw call untuk seluruh kota).
 * Karena layout deterministik, yang terlihat = yang ditabrak.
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
  | 'mountain'
  | 'mountainFar';

const ONE = new THREE.Vector3(1, 1, 1);

interface Frame {
  x: number;
  z: number;
  y: number;
  yaw: number;
}

export class Kit {
  readonly terrain: Terrain;
  readonly visual: boolean;
  private geos = new Map<MatKey, THREE.BufferGeometry[]>();
  private edgePos: number[] = [];
  private extras: THREE.Object3D[] = [];
  private f: Frame = { x: 0, z: 0, y: 0, yaw: 0 };
  private stack: Frame[] = [];
  private frameM = new THREE.Matrix4();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();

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

  /* ───────── fisika ───────── */
  /** Dinding padat (tapak w × d di lokal, berpusat di lx,lz). */
  /** h > 0 = dinding cukup tinggi untuk menghalangi kamera (bangunan). */
  solid(lx: number, lz: number, w: number, d: number, ry = 0, h = 0) {
    const c = this.toWorld(lx, lz);
    this.terrain.addSolid(c.x, c.z, w, d, this.f.yaw + ry, h);
  }
  /** Lantai pijak (boardwalk/teras/anak tangga) setinggi h dari tanah, sekaligus digambar dengan material mat. */
  walk(mat: MatKey, lx: number, lz: number, w: number, d: number, h: number, tag: PrimBase['tag'] = 'deck') {
    const c = this.toWorld(lx, lz);
    this.terrain.addBox(c.x, c.z, w, d, h, this.f.yaw, tag);
    this.box(mat, lx, 0, lz, w, h, d);
  }

  /* ───────── geometri (no-op saat visual = false) ───────── */
  /** Kotak dengan DASAR di y0 (bukan pusat). */
  box(mat: MatKey, x: number, y0: number, z: number, w: number, h: number, d: number, ry = 0, edge = 25) {
    if (!this.visual) return;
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
      // pusat lempeng di tengah garis bubungan → tepi talang, digeser keluar setebal t/2
      const ox = (side * run) / 2 + side * Math.sin(a) * (t / 2);
      const oy = y0 + rise - (run * Math.tan(a)) / 2 + Math.cos(a) * (t / 2);
      const lx = ridgeAlongZ ? ox : 0;
      const lz = ridgeAlongZ ? 0 : -ox;
      this.boxC(roofMat, cx + lx, oy, cz + lz, slab, t, len + 2 * ov, 0, ry, -side * a);
    }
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
  /** Pintu berbingkai (dua daun bila double). */
  door(x: number, y0: number, z: number, w: number, h: number, double = false) {
    if (!this.visual) return;
    const b = 0.1;
    this.box('door', x, y0, z + 0.02, w, h, 0.04);
    this.box('trim', x, y0 + h, z + 0.045, w + 2 * b, b, 0.09);
    this.box('trim', x - w / 2 - b / 2, y0, z + 0.045, b, h, 0.09);
    this.box('trim', x + w / 2 + b / 2, y0, z + 0.045, b, h, 0.09);
    if (double) this.box('trimDark', x, y0, z + 0.045, 0.04, h, 0.05, 0, 0);
    this.box('trimDark', x, y0 + h * 0.62, z + 0.045, w * (double ? 1 : 0.8), 0.05, 0.05, 0, 0);
  }
  /** Papan nama bertulisan (mesh terpisah bertekstur kanvas). */
  sign(text: string, x: number, yc: number, z: number, w: number, h: number) {
    if (!this.visual) return;
    this.box('trimDark', x, yc - h / 2 - 0.07, z + 0.03, w + 0.14, h + 0.14, 0.06);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), signMaterial(text, w / h));
    mesh.position.set(x, yc, z + 0.065);
    mesh.updateMatrix();
    mesh.matrix.premultiply(this.frameM);
    mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    this.extras.push(mesh);
  }

  private put(mat: MatKey, g: THREE.BufferGeometry, x: number, y: number, z: number, rx: number, ry: number, rz: number, edge: number) {
    this.e.set(rx, ry, rz);
    this.q.setFromEuler(this.e);
    this.p.set(x, y, z);
    this.m.compose(this.p, this.q, ONE).premultiply(this.frameM);
    g.applyMatrix4(this.m);
    if (edge > 0) {
      const eg = new THREE.EdgesGeometry(g, edge);
      const a = eg.attributes.position.array;
      for (let i = 0; i < a.length; i++) this.edgePos.push(a[i]);
      eg.dispose();
    }
    const ng = g.index ? g.toNonIndexed() : g;
    if (ng !== g) g.dispose();
    for (const k of Object.keys(ng.attributes)) if (k !== 'position' && k !== 'normal') ng.deleteAttribute(k);
    ng.clearGroups();
    let list = this.geos.get(mat);
    if (!list) this.geos.set(mat, (list = []));
    list.push(ng);
  }

  /** Gabungkan semua geometri per material → satu mesh per material. */
  finish(group: THREE.Group, mats: Record<MatKey, THREE.Material>, edgeMat: THREE.LineBasicMaterial, noShadow: MatKey[] = []) {
    const meshes: Array<{ key: MatKey; mesh: THREE.Mesh }> = [];
    for (const [k, list] of this.geos) {
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mats[k]);
      const shadow = !noShadow.includes(k);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      group.add(mesh);
      meshes.push({ key: k, mesh });
    }
    this.geos.clear();
    if (this.edgePos.length) {
      const eg = new THREE.BufferGeometry();
      eg.setAttribute('position', new THREE.Float32BufferAttribute(this.edgePos, 3));
      group.add(new THREE.LineSegments(eg, edgeMat));
      this.edgePos = [];
    }
    for (const x of this.extras) group.add(x);
    this.extras = [];
    return meshes;
  }
}

/* ───────── papan nama ───────── */
function signMaterial(text: string, aspect: number) {
  const W = 512;
  const H = Math.max(64, Math.round(W / Math.max(aspect, 0.5)));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e9dcb6';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#5a3d27';
  g.lineWidth = Math.max(6, H * 0.08);
  g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth);
  g.fillStyle = '#2d1f15';
  let size = H * 0.62;
  g.font = `700 ${size}px Georgia, 'Times New Roman', serif`;
  while (g.measureText(text).width > W * 0.86 && size > 10) {
    size -= 2;
    g.font = `700 ${size}px Georgia, 'Times New Roman', serif`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, W / 2, H / 2 + size * 0.04);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.MeshToonMaterial({ map: tex });
}
