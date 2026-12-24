/**
 * Pohon, semak, bunga, kaktus, dan tanaman lain untuk semua map. Modelnya dibuat `npm run trees` (scripts/trees).
 * Satu `Forest` menggambar semua tumbuhan sebuah map. Cara memilih tingkat rincinya di `field.ts`.
 */
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { dress, FADE, Field, PLACED, SHOW, SHOW_SHADE, STRIDE, swap, type Compile, type Model, type Part } from './field';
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
  /** Putaran tetap (radian), untuk yang berbaris seperti pagar tanaman. */
  yaw?: number;
  /** Bentuk tertentu (0, 1, ...), misalnya banyak lengan saguaro. Bawaannya dipilih benih. */
  form?: number;
  /** Panjang sepanjang sumbu x-nya sendiri, dibanding bentuk aslinya: batang rebah, pagar tanaman. */
  long?: number;
}
interface Form { name: string; tall: number; wide: number; reach: number; under: number; scale: number; half: number[]; hull: number[] }

const KINDS = data.kinds as Record<PlantKind, { bark: string; sheet: string; bare?: boolean; forms: Form[] }>;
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
  saguaro: { name: 'Saguaro', about: 'Kaktus tinggi berusuk dan berduri. `form` 0 sampai 3 = banyak lengannya.', tall: 3.4 },
  hedge: { name: 'Pagar tanaman', about: 'Sepotong 1 m, dipangkas rata. Dijajarkan searah `yaw`, `long` = panjangnya.', tall: 0.9 },
  daisy: { name: 'Bunga daisy', about: 'Rumpun bunga putih berpusat kuning.', tall: 0.45 },
  susan: { name: 'Bunga susan', about: 'Rumpun bunga kuning berpusat cokelat tua.', tall: 0.45 },
  cornflower: { name: 'Bunga cornflower', about: 'Rumpun bunga biru.', tall: 0.45 },
  poppy: { name: 'Bunga poppy', about: 'Rumpun bunga merah.', tall: 0.45 },
  reed: { name: 'Alang-alang', about: 'Rumpun tinggi di tepi air, dengan bulir cokelat.', tall: 1.15 },
  wheat: { name: 'Gandum', about: 'Rumpun gandum masak. Ladang.', tall: 0.9 },
  greens: { name: 'Sayuran', about: 'Tanaman ladang berdaun lebar.', tall: 0.5 },
  lily: { name: 'Teratai', about: 'Daun mengapung, `form` 1 berbunga. `tall` = jari-jari daun besarnya.', tall: 0.45 },
  knee: { name: 'Akar napas', about: 'Tonggak akar cypress di rawa.', tall: 0.7 },
  log: { name: 'Batang rebah', about: 'Kayu gelondong 2 m di sumbu x, `tall` = garis tengahnya, `long` = panjangnya dibagi 2.', tall: 0.44 },
};
/** Yang bertajuk: besarnya boleh disesuaikan dengan ruang di sekitarnya (grove.ts). */
export const TREES: ReadonlySet<PlantKind> = new Set(['fir', 'pine', 'oak', 'cottonwood', 'aspen', 'goldaspen', 'cypress', 'liveoak']);
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const formOf = (p: Pick<Plant, 'kind' | 'seed' | 'form'>) => KINDS[p.kind].forms[p.form ?? Math.floor(hash(p.seed) * KINDS[p.kind].forms.length)];
/** Jari-jari tajuk (m), tanpa beberapa ranting yang menjulur sendiri. */
export const spreadOf = (p: Plant) => (formOf(p).wide / formOf(p).tall) * p.tall;
/** Ujung ranting terjauh dari batangnya (m). */
export const reachOf = (p: Plant) => (formOf(p).reach / formOf(p).tall) * p.tall;

/** Warna dasar tiap jenis di atas fotonya, dan seberapa beda satu pohon dengan tetangganya. */
const TINT: Record<PlantKind, [r: number, g: number, b: number, vary: number]> = {
  fir: [0.98, 1, 0.98, 0.16], pine: [1.1, 1.06, 0.92, 0.12], oak: [1.05, 0.98, 0.84, 0.14], cottonwood: [1.08, 1.08, 0.86, 0.13],
  aspen: [1.12, 1.08, 0.84, 0.13], goldaspen: [1.02, 0.98, 0.9, 0.12], cypress: [1.12, 1.04, 0.86, 0.12], liveoak: [0.96, 0.94, 0.84, 0.1], bush: [1.08, 0.98, 0.78, 0.22], sage: [1.95, 1.32, 1.7, 0.18],
  saguaro: [1, 1, 1, 0], hedge: [0.98, 1, 0.8, 0.05], daisy: [1, 1, 1, 0.08], susan: [1, 1, 1, 0.08], cornflower: [1, 1, 1, 0.08], poppy: [1, 1, 1, 0.08],
  reed: [1.05, 1, 0.9, 0.18], wheat: [1, 0.97, 0.9, 0.12], greens: [1.12, 1.18, 0.72, 0.16], lily: [1, 1, 1, 0.12], knee: [1, 1, 1, 0], log: [1, 1, 1, 0],
};

const STEPS = { near: 300, mid: 112, gone: 2.5 };

/* ───────── bahan ───────── */

const wind = { plantTime: { value: 0 }, plantWind: { value: new T.Vector3(0.83, 0.56, 1) } };

/** Angin. Batang melentur makin ke atas, ujung dahan dan daun ikut bergetar. `loose` 0 = batang, 1 = ujung ranting. */
const SWAY = /* glsl */ `
${PLACED}
uniform float plantTime;
uniform vec3 plantWind;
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
const LEAF = /* glsl */ `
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
const FLAT_NORMAL = 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;';

/** Bahan tumbuhan ikut ditiup angin. */
const alive = <M extends T.Material>(mat: M, key: string, edit: (s: Compile) => void) => dress(mat, key, (s) => {
  Object.assign(s.uniforms, wind);
  edit(s);
});
const COLOR = '#ifndef USE_COLOR_ALPHA\nattribute vec4 color;\n#endif\n';
const bend = (s: Compile) => {
  s.vertexShader = COLOR + SWAY + swap(s.vertexShader, [['#include <begin_vertex>', 'vec3 transformed = position + plantSway(position, color.a); plantFade = plant.w;']]);
};

function woodMaterial(map: T.Texture, normalMap: T.Texture) {
  return alive(new T.MeshStandardMaterial({ map, normalMap, vertexColors: true, roughness: 0.96, normalScale: new T.Vector2(1.2, 1.2), alphaToCoverage: true }), 'wood', (s) => {
    bend(s);
    s.vertexShader = swap(s.vertexShader, [['#include <color_vertex>', '#include <color_vertex>\nvColor.a = 1.;']]);
    s.fragmentShader = FADE + swap(s.fragmentShader, [SHOW]);
  });
}
/** `flat` = lembarnya juga memuat yang memang rata (teratai, penampang kayu), jadi tidak memudar dilihat dari samping. */
function leafMaterial(map: T.Texture, flat: boolean) {
  const m = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.86, side: T.DoubleSide, alphaTest: 0.36, alphaToCoverage: true });
  return alive(m, `leaf-${flat}`, (s) => {
    bend(s);
    s.vertexShader = swap(s.vertexShader, [['#include <color_vertex>', '#include <color_vertex>\nvColor = vec4(vColor.rgb * plant.rgb, 1.);']]);
    s.fragmentShader = FADE + LEAF + swap(s.fragmentShader, [
      SHOW,
      // Kartu yang tampak dari sisinya memudar, supaya tidak terlihat seperti garis.
      ['#include <map_fragment>', `#include <map_fragment>
        diffuseColor.a = plantAlpha(map, vMapUv, diffuseColor.a);
        vec3 plantFace = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
        float plantEdge = smoothstep(.05, .3, abs(dot(plantFace, normalize(vViewPosition))));
        diffuseColor.a *= ${flat ? 'max(plantEdge, smoothstep(.9, .96, abs(dot(plantFace, normalize(vNormal)))))' : 'plantEdge'};`],
      ['#include <normal_fragment_begin>', FLAT_NORMAL],
      ['#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${GLOW}`],
    ]);
  });
}
function depthMaterial(key: 'wood' | 'leaf') {
  return alive(new T.MeshDepthMaterial(), `depth-${key}`, (s) => {
    bend(s);
    s.fragmentShader = FADE + LEAF + swap(s.fragmentShader, [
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
  const paint = alive(new T.MeshStandardMaterial({ roughness: 0.9, alphaTest: 0.36, alphaToCoverage: true, shadowSide: T.DoubleSide }), 'far', (s) => {
    place(s);
    s.uniforms.plantFacing = { value: facing };
    s.vertexShader = `varying vec3 plantTone;\n${swap(s.vertexShader, [['#include <color_vertex>', 'plantTone = plant.rgb;']])}`;
    s.fragmentShader = FADE + LEAF + FAR_FRAGMENT + swap(s.fragmentShader, [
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
  const depth = alive(new T.MeshDepthMaterial(), 'depth-far', (s) => {
    place(s);
    s.fragmentShader = FADE + LEAF + FAR_FRAGMENT + swap(s.fragmentShader, [SHOW_SHADE, ['#include <map_fragment>', 'if (plantPicture().a < .5) discard;']]);
  });
  return [paint, depth] as const;
}

/* ───────── berkas ───────── */

const ROOT = '/models/trees/';
interface Stock { model: (form: string) => Model; free: () => void }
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
  const [{ scene }, leaves, small, ...rest] = await Promise.all([
    new GLTFLoader().loadAsync(`${ROOT}trees.glb`), take('leaves', true), take('small', true),
    ...barks.map(async (b) => [b, woodMaterial(await take(`bark-${b}`, true), await take(`bark-${b}-normal`, false))] as const),
  ]);
  const far = await Promise.all(forms.map(async (f) => [f.name, farMaterial(await take(`far-${f.name}`, true), await take(`far-${f.name}-normal`, false), f)] as const));
  const shapes = new Map<string, T.BufferGeometry>();
  scene.traverse((o) => { if (o instanceof T.Mesh) shapes.set(o.name.replace(/[^a-z0-9]/g, ''), o.geometry); });
  const sheets: Record<string, [T.Material, T.Material]> = { leaves: [leafMaterial(leaves, false), depthMaterial('leaf')], small: [leafMaterial(small, true), depthMaterial('leaf')] }, wood = depthMaterial('wood'), bark = Object.fromEntries(rest), distant = Object.fromEntries(far), extra: T.BufferGeometry[] = [];
  return {
    model(name) {
      const kind = Object.values(KINDS).find((k) => k.forms.some((f) => f.name === name))!, form = kind.forms.find((f) => f.name === name)!, picked = distant[name], body = hull(form);
      const [leaf, twig] = sheets[kind.sheet], stem = shapes.get(`${name}midwood`), parts = (level: 'near' | 'mid') => [
        { shape: shapes.get(`${name}${level}wood`), material: bark[kind.bark], depth: wood }, { shape: shapes.get(`${name}${level}leaf`), material: leaf, depth: twig },
      ].filter((p): p is Part => !!p.shape);
      extra.push(body);
      return { near: parts('near'), mid: parts('mid'), far: picked && [{ shape: card, material: picked[0], depth: picked[1], shaded: false }], plain: kind.bare ? [stem ?? shapes.get(`${name}midleaf`)!] : stem ? [body, stem] : [body], dim: 0.14 };
    },
    free: () => [...textures, ...shapes.values(), ...extra, ...Object.values(sheets).flat(), wood, ...rest.map((r) => r[1]), ...far.flatMap((f) => f[1])].forEach((x) => x.dispose()),
  };
})());

/* ───────── hutan ───────── */

const card = new T.PlaneGeometry(2, 2);
/** Tajuk polos untuk tampilan Solid dan Wireframe. */
function hull(f: Form) {
  const pts = [new T.Vector2(0, f.under), ...f.hull.map((r, i) => new T.Vector2(Math.max(0.02, r), f.under + ((f.tall - f.under) * i) / (f.hull.length - 1))), new T.Vector2(0, f.tall)];
  return new T.LatheGeometry(pts, 9).scale(1 / f.scale, 1 / f.scale, 1 / f.scale);
}

export class Forest extends Field {
  readonly ready: Promise<void>;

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
        const s = p.tall / form.tall, long = p.long ?? 1, reach = form.reach * s * Math.max(1, long), [r, g, b, vary] = TINT[p.kind], light = 1 + (hash(p.seed + 3.1) - 0.5) * 2 * vary, warm = (hash(p.seed + 9.7) - 0.45) * vary;
        o.position.set(p.x, p.y, p.z);
        o.rotation.y = p.yaw ?? hash(p.seed + 1.7) * Math.PI * 2;
        o.scale.set(s * form.scale * long, s * form.scale, s * form.scale);
        o.updateMatrix();
        d.set(o.matrix.elements, i * STRIDE);
        d.set([r * light * (1 + warm), g * light, b * light * (1 - warm), p.x, p.y + p.tall / 2, p.z, Math.hypot(p.tall / 2, reach), Math.max(p.tall, reach)], i * STRIDE + 16);
      });
      this.rows.push({ name: form.name, n: list.length, data: d, steps: STEPS });
    }
    users++;
    this.ready = load().then((s) => {
      if (!this.gone) for (const row of this.rows) this.dressRow(row, s.model(row.name));
    }).catch((e) => console.warn('The plant models could not be loaded', e));
  }

  /** Jam angin (detik film). */
  tick(time: number) {
    wind.plantTime.value = time;
  }

  dispose() {
    if (this.gone) return;
    super.dispose();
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
