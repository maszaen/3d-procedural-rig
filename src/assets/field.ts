/**
 * Menggambar ribuan benda alam sekaligus (pohon, semak, batu). Dasar bersama `plants.ts` dan `rocks.ts`.
 *
 * Tiap kali sebuah kamera akan menggambar, setiap benda dinilai sendiri: di luar layar dilewati (kecuali bayangannya masih
 * jatuh ke dalam layar), yang besar memakai bentuk rinci, yang sedang bentuk ringan, dan yang kecil bentuk atau gambar jarak
 * jauh. Pergantiannya memudar, jadi tidak ada yang melompat di film.
 */
import * as T from 'three';

/** Satu bagian benda: bentuk, bahan, dan bahan bayangannya. */
export interface Part {
  shape: T.BufferGeometry;
  material: T.Material;
  depth: T.Material;
  /** Menerima bayangan. Bawaan ya. */
  shaded?: boolean;
}
export interface Model {
  near: Part[];
  mid: Part[];
  far?: Part[];
  /** Bentuk untuk tampilan Solid dan Wireframe. */
  plain: T.BufferGeometry[];
  /** Gelapnya versi jauh di dalam kotak bayangan (0..1), pengganti bayangan di dalam bendanya sendiri. */
  dim?: number;
}
/** Tinggi di layar (piksel) tempat rinci berganti ringan, ringan berganti jauh, dan berhenti digambar. */
export interface Steps { near: number; mid: number; gone: number }

/** Benda sejenis. Per benda: matriks (16), warna (3), titik tengah (3), jari-jari, ukuran yang dilihat di layar. */
export const STRIDE = 24;
export interface Row { name: string; n: number; data: Float32Array; steps: Steps; model?: Model; levels?: Levels }
/** [berbayang, di luar kotak bayangan]. Yang kedua tidak ikut digambar ulang ke peta bayangan. */
type Pair = [Batch, Batch];
interface Levels { near: Pair; mid: Pair; far?: Pair; plain: Batch }

/* ───────── sisipan shader ───────── */

export type Compile = Parameters<T.Material['onBeforeCompile']>[0];
export const swap = (code: string, pairs: Array<[string, string]>) => pairs.reduce((s, [a, b]) => {
  if (!s.includes(a)) throw new Error(`Shader part not found: ${a}`);
  return s.replace(a, b);
}, code);
export function dress<M extends T.Material>(mat: M, key: string, edit: (s: Compile) => void) {
  mat.onBeforeCompile = edit;
  mat.customProgramCacheKey = () => `field-${key}`;
  return mat;
}
/** Per benda: warna (rgb) dan seberapa muncul (w). Shader titik mengisi `plantFade = plant.w`. */
export const PLACED = 'attribute vec4 plant;\nvarying float plantFade;\n';
/** Pergantian tingkat: yang baru muncul di atas yang lama, lalu yang lama pergi. Jadi tidak pernah berlubang. */
export const FADE = /* glsl */ `
varying float plantFade;
float plantShow(float a) {
  if (plantFade >= 1.) return a;
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  return a * clamp(plantFade + (n - .5) * .25, 0., 1.);
}
`;
export const SHOW: [string, string] = ['#include <alphatest_fragment>', '#include <alphatest_fragment>\ndiffuseColor.a = plantShow(diffuseColor.a);\nif (diffuseColor.a < .02) discard;'];
export const SHOW_SHADE: [string, string] = ['#include <alphatest_fragment>', '#include <alphatest_fragment>\nif (plantFade < .5) discard;'];

/* ───────── gambar ───────── */

const PLAIN = new T.MeshBasicMaterial();

/** Semua benda sejenis di satu tingkat: letak dan warnanya diisi ulang untuk tiap kamera. */
class Batch {
  readonly spots: T.InstancedBufferAttribute;
  readonly looks: T.InstancedBufferAttribute;
  readonly meshes: T.InstancedMesh[] = [];
  n = 0;
  constructor(private home: T.Object3D, private room: number, private name: string) {
    this.spots = new T.InstancedBufferAttribute(new Float32Array(room * 16), 16);
    this.looks = new T.InstancedBufferAttribute(new Float32Array(room * 4), 4);
    this.spots.setUsage(T.DynamicDrawUsage);
    this.looks.setUsage(T.DynamicDrawUsage);
  }
  add(shape: T.BufferGeometry, material: T.Material, depth?: T.Material, shaded = true) {
    const g = new T.BufferGeometry();
    g.setIndex(shape.index);
    for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
    g.setAttribute('plant', this.looks);
    const m = new T.InstancedMesh(g, material, 0);
    m.instanceMatrix = this.spots;
    m.name = this.name;
    m.castShadow = !!depth;
    m.receiveShadow = shaded && material !== PLAIN;
    m.customDepthMaterial = depth;
    m.frustumCulled = m.matrixAutoUpdate = false;
    // Sinar pilih melewati benda alam: tidak ada yang perlu diklik di sana.
    m.raycast = () => {};
    this.home.add(m);
    this.meshes.push(m);
  }
  put(from: Float32Array, i: number, fade: number, dim = 1) {
    const { n } = this, m = this.spots.array as Float32Array, l = this.looks.array as Float32Array;
    if (n >= this.room) return;
    for (let k = 0, a = n * 16, b = i * STRIDE; k < 16; k++) m[a + k] = from[b + k];
    for (let k = 0; k < 3; k++) l[n * 4 + k] = from[i * STRIDE + 16 + k] * dim;
    l[n * 4 + 3] = fade;
    this.n++;
  }
  done() {
    for (const [a, size] of [[this.spots, 16], [this.looks, 4]] as const) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * size);
      if (this.n) a.needsUpdate = true;
    }
    for (const m of this.meshes) (m.count = this.n), (m.visible = this.n > 0);
  }
}

/** Pergantian berlangsung di sekitar batasnya, selebar ini. */
const BAND = 0.16;

export class Field extends T.Object3D {
  /** three.js memanggil `update` untuk tiap kamera yang akan menggambar, sama seperti THREE.LOD. */
  readonly isLOD = true;
  autoUpdate = true;
  /** Banyak benda per tingkat pada gambar terakhir. */
  readonly drawn = { near: 0, mid: 0, far: 0 };
  protected rows: Row[] = [];
  protected gone = false;
  private sun: T.DirectionalLight | null = null;
  private looked = 0;
  private view = new T.Matrix4();
  private frustum = new T.Frustum();
  private eye = new T.Vector3();
  private ball = new T.Sphere();
  private lit = new T.Vector3();

  /** Bentuk sebuah baris sudah ada: siapkan tempat menggambarnya. */
  protected dressRow(row: Row, model: Model) {
    const { n, name } = row, pair = (parts: Part[]) => [true, false].map((shade) => {
      const b = new Batch(this, n, name);
      for (const p of parts) if (p.shape.index!.count) b.add(p.shape, p.material, shade ? p.depth : undefined, p.shaded);
      return b;
    }) as Pair;
    const plain = new Batch(this, n, name);
    for (const s of model.plain) plain.add(s, PLAIN);
    row.model = model;
    row.levels = { near: pair(model.near), mid: pair(model.mid), far: model.far && pair(model.far), plain };
  }

  update(camera: T.Camera) {
    let scene: T.Object3D = this;
    while (scene.parent) scene = scene.parent;
    const solid = !!(scene as T.Scene).overrideMaterial, flat = (camera as T.OrthographicCamera).isOrthographicCamera === true;
    if (!this.sun?.parent && this.looked++ % 90 === 0) this.sun = (scene.getObjectByName('Sun') as T.DirectionalLight | undefined) ?? null;
    this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    // Piksel per meter di jarak satu meter.
    const high = (camera.userData.pixelsHigh as number | undefined) ?? 1080, k = (camera.projectionMatrix.elements[5] * high) / 2;
    const { sun, eye, ball, lit, drawn } = this, box = sun?.castShadow && !solid ? sun.shadow.camera : null, reach = box?.right ?? 0;
    if (box) sun!.shadow.updateMatrices(sun!);
    drawn.near = drawn.mid = drawn.far = 0;
    for (const { n, data: d, steps, model, levels } of this.rows) {
      if (!levels || !model) continue;
      const { near, mid, far, plain } = levels, all = far ? [near, mid, far] : [near, mid];
      for (const p of all) p[0].n = p[1].n = 0;
      plain.n = 0;
      for (let i = 0, a = 0; i < n; i++, a += STRIDE) {
        const x = d[a + 19], y = d[a + 20], z = d[a + 21], r = d[a + 22], px = (d[a + 23] * k) / (flat ? 1 : Math.max(0.5, Math.hypot(x - eye.x, y - eye.y, z - eye.z)));
        if (px < steps.gone) continue;
        ball.center.set(x, y, z);
        ball.radius = r;
        // Di dalam kotak bayangan. Yang di luar layar tetap digambar: bayangannya mungkin jatuh ke dalam.
        const shade = !!box && px > 14 && Math.abs(lit.copy(ball.center).applyMatrix4(box.matrixWorldInverse).x) < reach + r && Math.abs(lit.y) < reach + r;
        if (!shade && !this.frustum.intersectsSphere(ball)) continue;
        if (solid) {
          plain.put(d, i, 1);
          continue;
        }
        const fine = Math.min(1, Math.max(0, (px / steps.near - 1 + BAND) / (2 * BAND))), rough = far ? Math.min(1, Math.max(0, (px / steps.mid - 1 + BAND) / (2 * BAND))) : 1, side = shade ? 0 : 1;
        if (fine > 0) near[side].put(d, i, Math.min(1, fine * 2));
        if (fine < 1 && rough > 0) mid[side].put(d, i, Math.min(1, 2 - fine * 2, rough * 2));
        if (rough < 1) far![side].put(d, i, Math.min(1, 2 - rough * 2), shade && model.dim ? 1 - model.dim * Math.min(1, Math.max(0, (reach - Math.max(Math.abs(lit.x), Math.abs(lit.y))) / (0.3 * reach))) : 1);
      }
      for (const p of all) (p[0].done(), p[1].done());
      plain.done();
      drawn.near += near[0].n + near[1].n;
      drawn.mid += mid[0].n + mid[1].n;
      if (far) drawn.far += far[0].n + far[1].n;
    }
  }

  dispose() {
    this.gone = true;
    for (const m of this.children as T.InstancedMesh[]) {
      m.geometry.dispose();
      m.dispose();
    }
    this.removeFromParent();
  }
}
