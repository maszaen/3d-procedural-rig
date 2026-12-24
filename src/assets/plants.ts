/**
 * Pohon dan semak bermodel, dipakai bersama oleh semua map. Modelnya dibuat `npm run trees` (scripts/trees).
 *
 * Satu `Forest` menggambar semua tumbuhan sebuah map. Tiap kali sebuah kamera akan menggambar, setiap pohon dinilai sendiri:
 * di luar layar dilewati (kecuali bayangannya masih jatuh ke dalam layar), yang besar memakai model rinci, yang sedang model
 * ringan, dan yang kecil gambar yang dipotret dari 64 arah. Pergantiannya memudar, jadi tidak ada yang melompat di film.
 */
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import data from './trees.json';

export type PlantKind = keyof typeof data.kinds;
export interface Plant {
  kind: PlantKind;
  x: number;
  y: number;
  z: number;
  /** Tinggi (m). */
  tall: number;
  /** Menentukan bentuk, putaran, dan warnanya. Benih yang sama selalu tumbuh sama. */
  seed: number;
}
interface Form { name: string; tall: number; wide: number; reach: number; under: number; scale: number; half: number[]; hull: number[] }

const KINDS = data.kinds as Record<PlantKind, { bark: string; forms: Form[] }>;
export const PLANT_KINDS = Object.keys(KINDS) as PlantKind[];
/** Semua jenis: isi untuk katalog, dan tinggi pohon ukuran 1 (m). Bentuknya di `scripts/trees/species.mjs`. */
export const PLANTS: Record<PlantKind, { name: string; about: string; tall: number }> = {
  fir: { name: 'Cemara', about: 'Kerucut rapat sampai dekat tanah. Hutan gunung.', tall: 10.5 },
  pine: { name: 'Ponderosa', about: 'Batang jingga tinggi dan bersih, jarum bergumpal. Lembah dan pinggir kota.', tall: 12 },
  oak: { name: 'Oak', about: 'Tajuk bulat lebar. Taman, halaman, jalan kota.', tall: 7 },
  cottonwood: { name: 'Cottonwood', about: 'Pohon peneduh besar di tepi sungai dan oasis.', tall: 8.8 },
  aspen: { name: 'Aspen', about: 'Batang putih ramping, tajuk sempit. Cocok di tempat sempit.', tall: 8.2 },
  goldaspen: { name: 'Aspen emas', about: 'Aspen musim gugur berdaun emas.', tall: 8.2 },
  cypress: { name: 'Cypress rawa', about: 'Pangkal batang melebar beralur, berjanggut lumut. Berdiri di air.', tall: 14 },
  liveoak: { name: 'Live oak', about: 'Dahan raksasa mendatar selebar rumah, berjanggut lumut. Pesisir selatan.', tall: 8.6 },
  bush: { name: 'Semak', about: 'Semak hijau daun lebar.', tall: 1.2 },
  sage: { name: 'Semak kering', about: 'Semak rendah kelabu di gurun.', tall: 0.9 },
};
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const formOf = (p: Pick<Plant, 'kind' | 'seed'>) => KINDS[p.kind].forms[Math.floor(hash(p.seed) * KINDS[p.kind].forms.length)];
/** Jari-jari tajuk (m), tanpa beberapa ranting yang menjulur sendiri. */
export const spreadOf = (p: Plant) => (formOf(p).wide / formOf(p).tall) * p.tall;
/** Ujung ranting terjauh dari batangnya (m). */
export const reachOf = (p: Plant) => (formOf(p).reach / formOf(p).tall) * p.tall;

/** Warna dasar tiap jenis di atas fotonya, dan seberapa beda satu pohon dengan tetangganya. */
const TINT: Record<PlantKind, [r: number, g: number, b: number, vary: number]> = {
  fir: [0.98, 1, 0.98, 0.16], pine: [1.1, 1.06, 0.92, 0.12], oak: [1.05, 0.98, 0.84, 0.14], cottonwood: [1.08, 1.08, 0.86, 0.13],
  aspen: [1.12, 1.08, 0.84, 0.13], goldaspen: [1.02, 0.98, 0.9, 0.12], cypress: [1.12, 1.04, 0.86, 0.12], liveoak: [0.96, 0.94, 0.84, 0.1], bush: [1.08, 0.98, 0.78, 0.22], sage: [1.95, 1.32, 1.7, 0.18],
};

/** Tinggi di layar (piksel) tempat model rinci berganti ringan, dan ringan berganti gambar. */
const NEAR = 300, MID = 112, GONE = 2.5, BAND = 0.16;

/* ───────── bahan ───────── */

const wind = { plantTime: { value: 0 }, plantWind: { value: new T.Vector3(0.83, 0.56, 1) } };

/** Angin. Batang melentur makin ke atas, ujung dahan dan daun ikut bergetar. `loose` 0 = batang, 1 = ujung ranting. */
const SWAY = /* glsl */ `
attribute vec4 plant;
uniform float plantTime;
uniform vec3 plantWind;
varying float plantFade;
vec3 plantSway(vec3 p, float loose) {
  mat3 m = mat3(instanceMatrix);
  vec3 root = instanceMatrix[3].xyz, w = m * p;
  float t = plantTime, gust = .5 + .5 * sin(t * .41 + root.x * .023 + root.z * .031);
  float lean = plantWind.z * (.25 + .75 * gust) * (.62 + .38 * sin(t * 1.1 + root.x * .37 + root.z * .21));
  float k = w.y * w.y / (w.y + 9.) * .0135 * lean, f = loose * plantWind.z * (.012 + .026 * gust);
  vec3 d = vec3(plantWind.x * k, 0., plantWind.y * k)
    + f * vec3(sin(t * 2.3 + w.y * 1.9 + root.x), .7 * sin(t * 1.9 + w.x * 1.7 + root.z), sin(t * 2.7 + w.z * 1.8 + w.y));
  return d * m / dot(m[1], m[1]);
}
`;
/** Pergantian tingkat: yang baru muncul di atas yang lama, lalu yang lama pergi. Jadi tidak pernah berlubang. */
const FADE = /* glsl */ `
varying float plantFade;
float plantShow(float a) {
  if (plantFade >= 1.) return a;
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  return a * clamp(plantFade + (n - .5) * .25, 0., 1.);
}
/** Daun tidak menipis di kejauhan: rata-rata alfa mipmap dikembalikan. */
float plantAlpha(sampler2D tex, vec2 at, float a) {
  vec2 px = at * vec2(textureSize(tex, 0)), dx = dFdx(px), dy = dFdy(px);
  return a * (1. + .22 * max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy)))));
}
`;
/** Cahaya matahari yang menembus daun: terang kuning kehijauan saat melihat ke arah matahari. */
const GLOW = /* glsl */ `
float plantThin = 1.;
void RE_Direct_Leaf(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  float turn = dot(geometryNormal, directLight.direction), along = max(0., dot(-geometryViewDir, directLight.direction));
  float through = .24 * smoothstep(-.9, .5, turn) * (1. - max(0., turn)) + .3 * max(0., -turn) + .62 * along * along * along;
  reflectedLight.directDiffuse += plantThin * through * RECIPROCAL_PI * directLight.color * material.diffuseColor * vec3(1.18, 1.12, .5);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Leaf
`;
const SHOW: [string, string] = ['#include <alphatest_fragment>', '#include <alphatest_fragment>\ndiffuseColor.a = plantShow(diffuseColor.a);\nif (diffuseColor.a < .02) discard;'];
const SHOW_SHADE: [string, string] = ['#include <alphatest_fragment>', '#include <alphatest_fragment>\nif (plantFade < .5) discard;'];
const FLAT_NORMAL = 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;';

type Compile = Parameters<T.Material['onBeforeCompile']>[0];
const swap = (code: string, pairs: Array<[string, string]>) => pairs.reduce((s, [a, b]) => {
  if (!s.includes(a)) throw new Error(`Shader part not found: ${a}`);
  return s.replace(a, b);
}, code);
function dress<M extends T.Material>(mat: M, key: string, edit: (s: Compile) => void) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wind);
    edit(s);
  };
  mat.customProgramCacheKey = () => `plant-${key}`;
  return mat;
}
const COLOR = '#ifndef USE_COLOR_ALPHA\nattribute vec4 color;\n#endif\n';
const bend = (s: Compile) => {
  s.vertexShader = COLOR + SWAY + swap(s.vertexShader, [['#include <begin_vertex>', 'vec3 transformed = position + plantSway(position, color.a); plantFade = plant.w;']]);
};

function woodMaterial(map: T.Texture, normalMap: T.Texture) {
  return dress(new T.MeshStandardMaterial({ map, normalMap, vertexColors: true, roughness: 0.96, normalScale: new T.Vector2(1.2, 1.2), alphaToCoverage: true }), 'wood', (s) => {
    bend(s);
    s.vertexShader = swap(s.vertexShader, [['#include <color_vertex>', '#include <color_vertex>\nvColor.a = 1.;']]);
    s.fragmentShader = FADE + swap(s.fragmentShader, [SHOW]);
  });
}
function leafMaterial(map: T.Texture) {
  const m = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.86, side: T.DoubleSide, alphaTest: 0.36, alphaToCoverage: true });
  return dress(m, 'leaf', (s) => {
    bend(s);
    s.vertexShader = swap(s.vertexShader, [['#include <color_vertex>', '#include <color_vertex>\nvColor = vec4(vColor.rgb * plant.rgb, 1.);']]);
    s.fragmentShader = FADE + swap(s.fragmentShader, [
      SHOW,
      // Kartu yang tampak dari sisinya memudar, supaya tidak terlihat seperti garis.
      ['#include <map_fragment>', `#include <map_fragment>
        diffuseColor.a = plantAlpha(map, vMapUv, diffuseColor.a);
        diffuseColor.a *= smoothstep(.05, .3, abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition))));`],
      ['#include <normal_fragment_begin>', FLAT_NORMAL],
      ['#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${GLOW}`],
    ]);
  });
}
function depthMaterial(key: 'wood' | 'leaf') {
  return dress(new T.MeshDepthMaterial(), `depth-${key}`, (s) => {
    bend(s);
    s.fragmentShader = FADE + swap(s.fragmentShader, [
      SHOW_SHADE,
      ...(key === 'leaf' ? [['#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a = plantAlpha(map, vMapUv, diffuseColor.a);'] as [string, string]] : []),
    ]);
  });
}

/** Pohon jauh: selembar gambar yang selalu menghadap kamera, dicampur dari tiga potret terdekat dengan arah pandangnya. */
const FAR_VERTEX = /* glsl */ `
uniform vec4 plantBox; // setengah lebar, setengah tinggi, tinggi titik tengah, jumlah potret per sisi
varying vec4 plantAt0, plantAt1, plantAt2;
varying vec3 plantMix;
varying vec2 plantTurn;
vec3 plantLook(vec2 cell) {
  vec2 e = cell / (plantBox.w - 1.) * 2. - 1.;
  float x = (e.x + e.y) * .5, z = (e.x - e.y) * .5;
  return normalize(vec3(x, 1. - abs(x) - abs(z), z));
}
vec4 plantShot(vec2 cell, vec3 p, vec3 eye, vec3 mid) {
  vec3 d = plantLook(cell), r = d.y > .999 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), d)), u = cross(d, r), ray = p - eye;
  vec3 hit = eye + ray * (dot(mid - eye, d) / min(-1e-3, dot(ray, d))) - mid;
  return vec4(cell, .5 + .5 * dot(hit, r) / plantBox.x, .5 + .5 * dot(hit, u) / plantBox.y);
}
vec3 plantCard() {
  mat3 m = mat3(instanceMatrix);
  float s2 = dot(m[1], m[1]);
  vec3 mid = vec3(0., plantBox.z, 0.), eye = projectionMatrix[2][3] == 0. ? mid + 400. * normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) * m) : (cameraPosition - instanceMatrix[3].xyz) * m / s2;
  vec3 d = normalize(eye - mid), r = abs(d.y) > .999 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), d)), u = cross(d, r);
  vec3 p = mid + r * position.x * plantBox.x + u * position.y * plantBox.y, o = normalize(vec3(d.x, max(d.y, 0.), d.z));
  o /= abs(o.x) + abs(o.y) + abs(o.z);
  vec2 g = (vec2(o.x + o.z, o.x - o.z) * .5 + .5) * (plantBox.w - 1.), c = min(floor(g), plantBox.w - 2.), f = g - c;
  bool low = f.x > f.y;
  plantMix = low ? vec3(1. - f.x, f.x - f.y, f.y) : vec3(1. - f.y, f.y - f.x, f.x);
  plantAt0 = plantShot(c, p, eye, mid);
  plantAt1 = plantShot(c + (low ? vec2(1., 0.) : vec2(0., 1.)), p, eye, mid);
  plantAt2 = plantShot(c + 1., p, eye, mid);
  plantTurn = m[0].xz / sqrt(s2);
  return p;
}
`;
const FAR_FRAGMENT = /* glsl */ `
uniform sampler2D map;
uniform vec4 plantBox;
varying vec4 plantAt0, plantAt1, plantAt2;
varying vec3 plantMix;
vec2 plantUv(vec4 at) { return (at.xy + clamp(at.zw, .004, .996)) / plantBox.w; }
vec4 plantTap(vec4 at) {
  vec2 uv = plantUv(at);
  vec4 c = texture2D(map, uv);
  c.a = plantAlpha(map, uv, c.a) * step(abs(at.z - .5), .5) * step(abs(at.w - .5), .5);
  return c;
}
vec4 plantPicture() {
  vec4 a = plantTap(plantAt0), b = plantTap(plantAt1), c = plantTap(plantAt2);
  vec3 w = plantMix * vec3(a.a, b.a, c.a);
  float sum = w.x + w.y + w.z;
  return vec4((a.rgb * w.x + b.rgb * w.y + c.rgb * w.z) / max(sum, 1e-4), sum);
}
`;
function farMaterial(map: T.Texture, facing: T.Texture, form: Form) {
  const box = { value: new T.Vector4(form.half[0] / form.scale, form.half[1] / form.scale, form.tall / 2 / form.scale, data.views) };
  const place = (s: Compile) => {
    s.uniforms.plantBox = box;
    s.uniforms.map = { value: map };
    s.vertexShader = COLOR + SWAY + FAR_VERTEX + swap(s.vertexShader, [['#include <begin_vertex>', 'vec3 transformed = plantCard(); transformed += plantSway(transformed, 0.); plantFade = plant.w;']]);
  };
  const paint = dress(new T.MeshStandardMaterial({ roughness: 0.9, alphaTest: 0.36, alphaToCoverage: true, shadowSide: T.DoubleSide }), 'far', (s) => {
    place(s);
    s.uniforms.plantFacing = { value: facing };
    s.vertexShader = `varying vec3 plantTone;\n${swap(s.vertexShader, [['#include <color_vertex>', 'plantTone = plant.rgb;']])}`;
    s.fragmentShader = FADE + FAR_FRAGMENT + swap(s.fragmentShader, [
      ['void main() {', `varying vec3 plantTone; varying vec2 plantTurn; uniform sampler2D plantFacing;
        void main() {`],
      SHOW,
      ['#include <map_fragment>', 'diffuseColor *= plantPicture() * vec4(plantTone, 1.);'],
      ['#include <normal_fragment_begin>', `vec3 lean = texture2D(plantFacing, plantUv(plantAt0)).xyz * plantMix.x + texture2D(plantFacing, plantUv(plantAt1)).xyz * plantMix.y + texture2D(plantFacing, plantUv(plantAt2)).xyz * plantMix.z;
        lean = normalize(lean * 2. - 1.);
        vec3 normal = normalize((viewMatrix * vec4(plantTurn.x * lean.x - plantTurn.y * lean.z, lean.y, plantTurn.y * lean.x + plantTurn.x * lean.z, 0.)).xyz), nonPerturbedNormal = normal; float faceDirection = 1.;`],
      ['#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${GLOW}`],
    ]);
  });
  const depth = dress(new T.MeshDepthMaterial(), 'depth-far', (s) => {
    place(s);
    s.fragmentShader = FADE + FAR_FRAGMENT + swap(s.fragmentShader, [SHOW_SHADE, ['#include <map_fragment>', 'if (plantPicture().a < .5) discard;']]);
  });
  return [paint, depth] as const;
}

/* ───────── berkas ───────── */

const ROOT = '/models/trees/';
interface Stock {
  shape: (form: string, level: 'near' | 'mid', part: 'wood' | 'leaf') => T.BufferGeometry;
  leaf: T.Material;
  bark: Record<string, T.Material>;
  far: Record<string, readonly [T.Material, T.Material]>;
  depth: Record<'wood' | 'leaf', T.Material>;
  free: () => void;
}
async function picture(name: string, color: boolean) {
  const bits = await createImageBitmap(await (await fetch(`${ROOT}${name}.webp`)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new T.Texture(bits as unknown as HTMLImageElement);
  t.flipY = false;
  t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
  t.anisotropy = 8;
  if (name.startsWith('bark')) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
let stock: Promise<Stock> | undefined, users = 0;
/** Tidak ada lagi map berpohon yang terbuka: lepas model dan gambarnya dari kartu grafis (sekitar 130 MB). */
function unload() {
  if (--users > 0) return;
  const old = stock;
  stock = undefined;
  void old?.then((s) => s.free(), () => undefined);
}
/** Dimuat sekali, dipakai bersama oleh semua hutan yang sedang terbuka. */
const load = () => (stock ??= (async (): Promise<Stock> => {
  const barks = [...new Set(Object.values(KINDS).map((k) => k.bark))], forms = Object.values(KINDS).flatMap((k) => k.forms).filter((f) => f.tall > 3);
  const textures: T.Texture[] = [], take = async (name: string, color: boolean) => {
    const t = await picture(name, color);
    textures.push(t);
    return t;
  };
  const [{ scene }, leaves, ...rest] = await Promise.all([
    new GLTFLoader().loadAsync(`${ROOT}trees.glb`), take('leaves', true),
    ...barks.map(async (b) => [b, woodMaterial(await take(`bark-${b}`, true), await take(`bark-${b}-normal`, false))] as const),
  ]);
  const far = await Promise.all(forms.map(async (f) => [f.name, farMaterial(await take(`far-${f.name}`, true), await take(`far-${f.name}-normal`, false), f)] as const));
  const shapes = new Map<string, T.BufferGeometry>();
  scene.traverse((o) => { if (o instanceof T.Mesh) shapes.set(o.name.replace(/[^a-z0-9]/g, ''), o.geometry); });
  const leaf = leafMaterial(leaves), depth = { wood: depthMaterial('wood'), leaf: depthMaterial('leaf') };
  return {
    shape: (form, level, part) => shapes.get(form + level + part)!,
    leaf, bark: Object.fromEntries(rest), far: Object.fromEntries(far), depth,
    free: () => [...textures, ...shapes.values(), leaf, depth.wood, depth.leaf, ...rest.map((r) => r[1]), ...far.flatMap((f) => f[1])].forEach((x) => x.dispose()),
  };
})());

/* ───────── hutan ───────── */

const card = new T.PlaneGeometry(2, 2), PLAIN = new T.MeshBasicMaterial();
/** Tajuk polos untuk tampilan Solid dan Wireframe. */
function hull(f: Form) {
  const pts = [new T.Vector2(0, f.under), ...f.hull.map((r, i) => new T.Vector2(Math.max(0.02, r), f.under + ((f.tall - f.under) * i) / (f.hull.length - 1))), new T.Vector2(0, f.tall)];
  return new T.LatheGeometry(pts, 9).scale(1 / f.scale, 1 / f.scale, 1 / f.scale);
}

/** Semua pohon satu bentuk di satu tingkat: letak dan warnanya diisi ulang untuk tiap kamera. */
class Batch {
  readonly spots: T.InstancedBufferAttribute;
  readonly looks: T.InstancedBufferAttribute;
  readonly meshes: T.InstancedMesh[] = [];
  n = 0;
  constructor(private home: T.Object3D, private room: number, name: string) {
    this.name = name;
    this.spots = new T.InstancedBufferAttribute(new Float32Array(room * 16), 16);
    this.looks = new T.InstancedBufferAttribute(new Float32Array(room * 4), 4);
    this.spots.setUsage(T.DynamicDrawUsage);
    this.looks.setUsage(T.DynamicDrawUsage);
  }
  private name: string;
  add(shape: T.BufferGeometry, material: T.Material, depth?: T.Material) {
    const g = new T.BufferGeometry();
    g.setIndex(shape.index);
    for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
    g.setAttribute('plant', this.looks);
    const m = new T.InstancedMesh(g, material, 0);
    m.instanceMatrix = this.spots;
    m.name = this.name;
    m.castShadow = !!depth;
    m.receiveShadow = material !== PLAIN;
    m.customDepthMaterial = depth;
    m.frustumCulled = m.matrixAutoUpdate = false;
    // Sinar pilih melewati pohon: tidak ada yang perlu diklik di sana.
    m.raycast = () => {};
    this.home.add(m);
    this.meshes.push(m);
    return m;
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

/** Per pohon: matriks (16), warna (3), titik tengah (3), jari-jari, tinggi. */
const STRIDE = 24;
interface Row { form: Form; n: number; data: Float32Array; near?: Pair; mid?: Pair; far?: Pair; plain?: Batch }
/** [berbayang, di luar kotak bayangan]. Yang kedua tidak ikut digambar ulang ke peta bayangan. */
type Pair = [Batch, Batch];

export class Forest extends T.Object3D {
  /** three.js memanggil `update` untuk tiap kamera yang akan menggambar, sama seperti THREE.LOD. */
  readonly isLOD = true;
  autoUpdate = true;
  readonly ready: Promise<void>;
  /** Banyak pohon per tingkat pada gambar terakhir. */
  readonly drawn = { near: 0, mid: 0, far: 0 };
  private rows: Row[] = [];
  private sun: T.DirectionalLight | null = null;
  private view = new T.Matrix4();
  private frustum = new T.Frustum();
  private eye = new T.Vector3();
  private ball = new T.Sphere();
  private lit = new T.Vector3();
  private looked = 0;
  private gone = false;

  constructor(plants: Plant[]) {
    super();
    this.name = 'Forest';
    const groups = new Map<Form, Plant[]>(), o = new T.Object3D();
    for (const p of plants) {
      const f = formOf(p);
      (groups.get(f) ?? groups.set(f, []).get(f)!).push(p);
    }
    for (const [form, list] of groups) {
      const d = new Float32Array(list.length * STRIDE);
      list.forEach((p, i) => {
        const s = p.tall / form.tall, [r, g, b, vary] = TINT[p.kind], light = 1 + (hash(p.seed + 3.1) - 0.5) * 2 * vary, warm = (hash(p.seed + 9.7) - 0.45) * vary;
        o.position.set(p.x, p.y, p.z);
        o.rotation.y = hash(p.seed + 1.7) * Math.PI * 2;
        o.scale.setScalar(s * form.scale);
        o.updateMatrix();
        d.set(o.matrix.elements, i * STRIDE);
        d.set([r * light * (1 + warm), g * light, b * light * (1 - warm), p.x, p.y + p.tall / 2, p.z, Math.hypot(p.tall / 2, form.wide * s), p.tall], i * STRIDE + 16);
      });
      this.rows.push({ form, n: list.length, data: d });
    }
    users++;
    this.ready = load().then((s) => this.fill(s)).catch((e) => console.warn('The tree models could not be loaded', e));
  }

  private fill(s: Stock) {
    if (this.gone) return;
    for (const row of this.rows) {
      const { form, n } = row, kind = PLANT_KINDS.find((k) => KINDS[k].forms.includes(form))!, bark = s.bark[KINDS[kind].bark];
      const pair = (fill: (b: Batch, shade: boolean) => void) => [true, false].map((shade) => {
        const b = new Batch(this, n, form.name);
        fill(b, shade);
        return b;
      }) as Pair;
      const twig = s.shape(form.name, 'mid', 'wood'), far = s.far[form.name];
      row.near = pair((b, shade) => {
        b.add(s.shape(form.name, 'near', 'wood'), bark, shade ? s.depth.wood : undefined);
        b.add(s.shape(form.name, 'near', 'leaf'), s.leaf, shade ? s.depth.leaf : undefined);
      });
      row.mid = pair((b, shade) => {
        if (twig.index!.count) b.add(twig, bark, shade ? s.depth.wood : undefined);
        b.add(s.shape(form.name, 'mid', 'leaf'), s.leaf, shade ? s.depth.leaf : undefined);
      });
      if (far) row.far = pair((b, shade) => void (b.add(card, far[0], shade ? far[1] : undefined).receiveShadow = false));
      row.plain = new Batch(this, n, form.name);
      row.plain.add(hull(form), PLAIN);
      if (twig.index!.count) row.plain.add(twig, PLAIN);
    }
  }

  /** Jam angin (detik film). */
  tick(time: number) {
    wind.plantTime.value = time;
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
    for (const { n, data: d, near, mid, far, plain } of this.rows) {
      if (!near || !mid) continue;
      for (const p of [near, mid, far]) if (p) p[0].n = p[1].n = 0;
      plain!.n = 0;
      for (let i = 0, a = 0; i < n; i++, a += STRIDE) {
        const x = d[a + 19], y = d[a + 20], z = d[a + 21], r = d[a + 22], px = (d[a + 23] * k) / (flat ? 1 : Math.max(0.5, Math.hypot(x - eye.x, y - eye.y, z - eye.z)));
        if (px < GONE) continue;
        ball.center.set(x, y, z);
        ball.radius = r;
        // Di dalam kotak bayangan. Yang di luar layar tetap digambar: bayangannya mungkin jatuh ke dalam.
        const shade = !!box && px > 14 && Math.abs(lit.copy(ball.center).applyMatrix4(box.matrixWorldInverse).x) < reach + r && Math.abs(lit.y) < reach + r;
        if (!shade && !this.frustum.intersectsSphere(ball)) continue;
        if (solid) {
          plain!.put(d, i, 1);
          continue;
        }
        const fine = Math.min(1, Math.max(0, (px / NEAR - 1 + BAND) / (2 * BAND))), rough = far ? Math.min(1, Math.max(0, (px / MID - 1 + BAND) / (2 * BAND))) : 1;
        const side = shade ? 0 : 1;
        if (fine > 0) near[side].put(d, i, Math.min(1, fine * 2));
        if (fine < 1 && rough > 0) mid[side].put(d, i, Math.min(1, 2 - fine * 2, rough * 2));
        // Gambar jauh tidak punya bayangan di dalam tajuknya. Di kotak bayangan warnanya digelapkan sebanyak itu.
        if (rough < 1) far![side].put(d, i, Math.min(1, 2 - rough * 2), shade ? 1 - 0.14 * Math.min(1, Math.max(0, (reach - Math.max(Math.abs(lit.x), Math.abs(lit.y))) / (0.3 * reach))) : 1);
      }
      for (const b of [...near, ...mid, ...(far ?? []), plain!]) b.done();
      drawn.near += near[0].n + near[1].n;
      drawn.mid += mid[0].n + mid[1].n;
      if (far) drawn.far += far[0].n + far[1].n;
    }
  }

  dispose() {
    if (this.gone) return;
    this.gone = true;
    for (const m of this.children as T.InstancedMesh[]) {
      m.geometry.dispose();
      m.dispose();
    }
    this.removeFromParent();
    unload();
  }
}
/** Pasang tumbuhan sebuah map. Tidak ada tumbuhan = tidak ada yang dimuat. */
export function plantForest(root: T.Object3D, plants: Plant[]): Forest | null {
  if (!plants.length) return null;
  const f = new Forest(plants);
  root.add(f);
  return f;
}
