/**
 * spatialChunks.ts — Partisi spasial mesh statis raksasa (ala game engine).
 *
 * three.js hanya membuang (frustum cull) per OBJEK. Terrain, pegunungan, gorge, dsb. adalah satu mesh selebar peta,
 * jadi selalu "terlihat" dan SELURUH segitiganya digambar — termasuk bagian di belakang kamera (terukur 58–88 %
 * segitiga per frame di peta Wild West). Fungsi ini memecah mesh semacam itu SEKALI saat peta selesai dibangun
 * menjadi potongan grid XZ (128 m). Potongan berbagi BufferAttribute & material yang sama (tanpa salinan vertex, tanpa
 * rebuild/remount saat main); masing-masing punya bounding sphere sendiri, sehingga potongan di luar frustum kamera
 * (dan di luar kotak bayangan) tidak dirender sama sekali.
 *
 * Mesh asli tetap di tempatnya untuk raycast/kolisi & referensi kode lain, tetapi tidak digambar (material tak terlihat
 * dengan `side` yang sama). Potongan adalah anak mesh asli (transform identitas) → ikut `visible`/transform induknya,
 * dan raycast-nya dimatikan agar tidak terjadi hit ganda.
 */
import * as THREE from 'three';

export interface ChunkOptions {
  /** jari-jari dunia minimum mesh yang dipecah (m) */
  minRadius?: number;
  /** jumlah segitiga minimum */
  minTris?: number;
  /** ukuran sel grid XZ (m) */
  cell?: number;
}

export interface ChunkStats {
  meshes: number;
  chunks: number;
}

const _v = new THREE.Vector3();
const _box = new THREE.Box3();
const _ws = new THREE.Vector3();

export function chunkLargeMeshes(root: THREE.Object3D, opts: ChunkOptions = {}): ChunkStats {
  const minRadius = opts.minRadius ?? 120;
  const minTris = opts.minTris ?? 1500;
  const cell = opts.cell ?? 128;
  root.updateMatrixWorld(true);

  const targets: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
    if (m.userData.chunked || m.userData.chunkOf || m.userData.noChunk) return;
    if (Array.isArray(m.material) || !m.material) return;
    const g = m.geometry as THREE.BufferGeometry;
    if (!g?.attributes?.position || g.morphAttributes.position || g.groups.length > 1) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const bs = g.boundingSphere;
    if (!bs || !Number.isFinite(bs.radius)) return;
    m.getWorldScale(_ws);
    const r = bs.radius * Math.max(Math.abs(_ws.x), Math.abs(_ws.y), Math.abs(_ws.z));
    const vCount = g.attributes.position.count;
    const tris = (g.index ? g.index.count : vCount) / 3;
    if (r < minRadius || tris < minTris) return;
    targets.push(m);
  });

  let chunks = 0;
  let meshes = 0;
  for (const m of targets) {
    const n = splitMesh(m, cell);
    if (n > 0) {
      chunks += n;
      meshes++;
    }
  }
  return { meshes, chunks };
}

function splitMesh(m: THREE.Mesh, cell: number): number {
  const g = m.geometry as THREE.BufferGeometry;
  const pos = g.attributes.position;
  const idx = g.index;
  const total = idx ? idx.count : pos.count;
  const start = Math.max(0, g.drawRange.start);
  const end = Math.min(total, g.drawRange.count === Infinity ? total : start + g.drawRange.count);
  const triStart = Math.floor(start / 3);
  const triEnd = Math.floor(end / 3);
  const mw = m.matrixWorld;
  const vi = (k: number) => (idx ? idx.getX(k) : k);

  // Kelompokkan segitiga per sel grid berdasar titik berat di koordinat dunia.
  const buckets = new Map<string, number[]>();
  for (let t = triStart; t < triEnd; t++) {
    const a = vi(t * 3), b = vi(t * 3 + 1), c = vi(t * 3 + 2);
    _v.set(
      (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3,
      (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3,
      (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3,
    ).applyMatrix4(mw);
    const key = `${Math.floor(_v.x / cell)},${Math.floor(_v.z / cell)}`;
    let arr = buckets.get(key);
    if (!arr) {
      arr = [];
      buckets.set(key, arr);
    }
    arr.push(a, b, c);
  }
  if (buckets.size <= 1) return 0;

  const src = m.material as THREE.Material;
  const big = pos.count > 65535;
  for (const [key, list] of buckets) {
    const cg = new THREE.BufferGeometry();
    for (const name of Object.keys(g.attributes)) cg.setAttribute(name, g.attributes[name]);
    cg.setIndex(new THREE.BufferAttribute(big ? new Uint32Array(list) : new Uint16Array(list), 1));
    // Bounding volume HANYA dari vertex potongan ini (computeBoundingSphere memakai semua vertex atribut bersama).
    _box.makeEmpty();
    for (let i = 0; i < list.length; i++) {
      const k = list[i];
      _v.set(pos.getX(k), pos.getY(k), pos.getZ(k));
      _box.expandByPoint(_v);
    }
    cg.boundingBox = _box.clone();
    const center = _box.getCenter(new THREE.Vector3());
    let r2 = 0;
    for (let i = 0; i < list.length; i++) {
      const k = list[i];
      _v.set(pos.getX(k), pos.getY(k), pos.getZ(k));
      r2 = Math.max(r2, _v.distanceToSquared(center));
    }
    cg.boundingSphere = new THREE.Sphere(center, Math.sqrt(r2));

    const piece = new THREE.Mesh(cg, src);
    piece.name = `${m.name || 'mesh'}#${key}`;
    piece.castShadow = m.castShadow;
    piece.receiveShadow = m.receiveShadow;
    piece.renderOrder = m.renderOrder;
    piece.frustumCulled = true;
    piece.userData.chunkOf = m;
    piece.raycast = () => {};
    m.add(piece);
  }

  // Mesh asli: tetap untuk raycast/kolisi, tidak digambar (renderer & shadow map melewati material.visible=false).
  m.userData.chunked = true;
  m.userData.chunkSourceMaterial = src;
  const hidden = new THREE.MeshBasicMaterial({ visible: false, side: src.side });
  hidden.name = 'ChunkedSourceHidden';
  m.material = hidden;
  return buckets.size;
}

/**
 * Culling ukuran-layar (mode game/fullscreen): objek kecil yang jaraknya membuat proyeksinya < `minPx` piksel tidak
 * digambar. Disembunyikan lewat LAYER (bukan `visible`, bukan remove) → tidak bentrok dengan kode yang mengatur
 * `visible`, tidak ada rebuild; anak-anaknya tetap dinilai sendiri. `release()` mengembalikan semua layer.
 */
const HIDDEN_LAYER = 31;
export class ScreenSizeCuller {
  private items: THREE.Object3D[] = [];
  private hidden = new Set<THREE.Object3D>();
  private root: THREE.Object3D | null = null;
  private readonly sph = new THREE.Sphere();
  active = false;

  constructor(
    public minPx = 1.5,
    public maxRadius = 25,
  ) {}

  /** Kumpulkan kandidat (mesh/instanced kecil di akar peta). Panggil ulang setelah peta berganti. */
  attach(root: THREE.Object3D) {
    this.release();
    this.root = root;
    this.items = [];
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!(m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine)) return;
      if (!m.frustumCulled || m.userData.chunkOf || m.userData.chunked) return;
      const g = m.geometry as THREE.BufferGeometry | undefined;
      if (!g?.attributes?.position) return;
      const inst = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh) : null;
      if (inst) {
        if (!inst.boundingSphere) inst.computeBoundingSphere();
      } else if (!g.boundingSphere) g.computeBoundingSphere();
      this.items.push(m);
    });
  }

  update(camera: THREE.PerspectiveCamera, viewportH: number) {
    if (!this.active || !this.root) return;
    const k = viewportH / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const cp = camera.position;
    for (const o of this.items) {
      const inst = (o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh) : null;
      const bs = inst ? inst.boundingSphere : (o as THREE.Mesh).geometry.boundingSphere;
      if (!bs) continue;
      this.sph.copy(bs).applyMatrix4(o.matrixWorld);
      let hide = false;
      if (this.sph.radius < this.maxRadius) {
        const d = Math.max(0.1, this.sph.center.distanceTo(cp) - this.sph.radius);
        hide = (this.sph.radius / d) * k < this.minPx;
      }
      const isHidden = this.hidden.has(o);
      if (hide && !isHidden) {
        o.userData.cullLayerMask = o.layers.mask;
        o.layers.set(HIDDEN_LAYER);
        this.hidden.add(o);
      } else if (!hide && isHidden) {
        o.layers.mask = o.userData.cullLayerMask ?? 1;
        this.hidden.delete(o);
      }
    }
  }

  get hiddenCount() {
    return this.hidden.size;
  }

  release() {
    for (const o of this.hidden) o.layers.mask = o.userData.cullLayerMask ?? 1;
    this.hidden.clear();
  }

  setActive(on: boolean) {
    this.active = on;
    if (!on) this.release();
  }
}
