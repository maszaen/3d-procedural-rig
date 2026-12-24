/**
 * Batu untuk semua map: bongkah sungai, tebing, reruntuhan. Bentuk dan fotonya dibuat `npm run rocks` (scripts/rocks).
 * Tiap batu punya ukuran sendiri di tiga arah. Fotonya menempel ke dunia (triplanar), jadi batu besar dan kecil sama tajamnya.
 */
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { dress, FADE, Field, PLACED, SHOW, SHOW_SHADE, STRIDE, swap, type Compile, type Model } from './field';
import data from './rocks.json';

/** Batu lembap berlumut kerak (sungai, gunung) atau batu kering berdebu (gurun, ngarai merah). */
export type RockSkin = 'mossy' | 'dry';
export interface Rock {
  x: number;
  y: number;
  z: number;
  /** Setengah ukuran di tiga arah (m). */
  sx: number;
  sy: number;
  sz: number;
  yaw: number;
  /** Nama bahan di palet map: warna rata-ratanya. */
  mat: string;
  skin: RockSkin;
  /** Bentuk tertentu. Bawaannya dipilih menurut besar batu. */
  form?: RockForm;
}

const FORMS = data.forms;
export type RockForm = keyof typeof FORMS;
export const ROCK_FORMS = Object.keys(FORMS) as RockForm[];
const hash = (n: number) => {
  const s = Math.sin(n * 91.7 + 47.3) * 43758.5453;
  return s - Math.floor(s);
};
const seedOf = (r: Rock) => r.x * 1.37 + r.z * 0.71 + r.y * 0.33;
/** Batu kecil bulat seperti kerikil sungai, batu besar bersudut dan berlapis seperti pecahan tebing. */
export function rockForm(r: Rock): RockForm {
  if (r.form) return r.form;
  const size = Math.max(r.sx, r.sy, r.sz), pick = hash(seedOf(r));
  const from: RockForm[] = size < 0.45 ? ['cobble1', 'cobble2'] : size < 1.1 ? ['cobble1', 'cobble2', 'boulder1', 'boulder2'] : size < 2.6 ? ['boulder1', 'boulder2', 'block1', 'block2'] : ['boulder2', 'block1', 'block2', 'crag1'];
  return from[Math.floor(pick * from.length)];
}

/** Tinggi di layar (piksel) tempat bentuknya berganti. */
const STEPS = { near: 230, mid: 62, gone: 2.5 };

/* ───────── bahan ───────── */

/** Foto disimpan dengan rata-rata 0,36 di ketiga warna, jadi warna batu persis warna yang diminta map. */
export const GAIN = (1 / 0.36).toFixed(4);
const PLACE = `${PLACED}varying vec3 rockTone, rockAt, rockUp, rockLook;\n`;
const place = (s: Compile) => {
  s.vertexShader = PLACE + swap(s.vertexShader, [
    ['#include <color_vertex>', 'rockLook = color.rgb; rockTone = plant.rgb;'],
    ['#include <begin_vertex>', `vec3 transformed = position;
      plantFade = plant.w;
      mat3 turn = mat3(instanceMatrix);
      rockAt = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;
      rockUp = normalize(mat3(modelMatrix) * (turn * (normal / vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2])))));`],
  ]);
};
const PHOTO = /* glsl */ `
varying vec3 rockTone, rockAt, rockUp, rockLook;
uniform sampler2D rockMap, rockBump;
uniform vec4 rockSkin; // ulangan foto per meter, lumut kerak di atas, lumut kerak di sisi, debu di atas
uniform vec3 rockDust;
uniform float rockSnow;
vec3 rockN, rockW;
/** Arah foto ditempel mengikuti muka batunya, bukan cuma arah halusnya, jadi tidak melar di lekukan. */
void rockFrame() {
  rockN = normalize(rockUp);
  vec3 face = cross(dFdx(rockAt), dFdy(rockAt));
  face *= sign(dot(face, rockN)) / max(length(face), 1e-9);
  rockW = pow(abs(normalize(rockN + 1.7 * face)), vec3(12.));
  rockW /= rockW.x + rockW.y + rockW.z;
}
vec3 rockColor() {
  vec3 p = rockAt * rockSkin.x;
  vec3 c = (texture2D(rockMap, p.zy).rgb * rockW.x + texture2D(rockMap, p.xz + .37).rgb * rockW.y + texture2D(rockMap, p.xy + .71).rgb * rockW.z) * ${GAIN};
  float open = rockLook.r, worn = rockLook.g - .5, patchy = rockLook.b - .5;
  float top = smoothstep(.05, .85, rockN.y + patchy * .9);
  // Lumut kerak tumbuh di sisi yang kena langit. Tanpa itu yang tersisa abu-abu batunya.
  c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, mix(rockSkin.z, rockSkin.y, top));
  c *= rockTone * (1. + .34 * patchy) * mix(.36, 1.1, open) * (1. + clamp(worn, -.3, .3) * 1.1);
  c = mix(c, rockDust * mix(.6, 1., open), rockSkin.w * smoothstep(.35, .95, rockN.y + patchy * .7) * open);
  return mix(c, vec3(.83, .86, .9), smoothstep(-14., 16., rockAt.y - rockSnow + patchy * 30.) * smoothstep(.25, .6, rockN.y + patchy * .3));
}
`;
const BUMP = /* glsl */ `
  vec3 rp = rockAt * rockSkin.x;
  vec3 bx = texture2D(rockBump, rp.zy).xyz * 2. - 1., by = texture2D(rockBump, rp.xz + .37).xyz * 2. - 1., bz = texture2D(rockBump, rp.xy + .71).xyz * 2. - 1.;
  bx = vec3(bx.xy * 1.25 + rockN.zy, abs(bx.z) * rockN.x);
  by = vec3(by.xy * 1.25 + rockN.xz, abs(by.z) * rockN.y);
  bz = vec3(bz.xy * 1.25 + rockN.xy, abs(bz.z) * rockN.z);
  normal = normalize((viewMatrix * vec4(bx.zyx * rockW.x + by.xzy * rockW.y + bz.xyz * rockW.z, 0.)).xyz);
`;
interface Skin { near: T.Material; far: T.Material }
function skin(map: T.Texture, bump: T.Texture, look: T.Vector4, dust: number, snow: { value: number }): Skin {
  const uniforms = { rockMap: { value: map }, rockBump: { value: bump }, rockSkin: { value: look }, rockDust: { value: new T.Color(dust) }, rockSnow: snow };
  const make = (rich: boolean) => dress(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, alphaToCoverage: true }), `rock-${rich}`, (s) => {
    Object.assign(s.uniforms, uniforms);
    place(s);
    s.fragmentShader = FADE + PHOTO + swap(s.fragmentShader, [
      SHOW,
      ['#include <map_fragment>', 'rockFrame();\ndiffuseColor.rgb *= rockColor();'],
      ['#include <color_fragment>', ''],
      ...(rich ? [['#include <normal_fragment_maps>', BUMP] as [string, string]] : []),
    ]);
  });
  return { near: make(true), far: make(false) };
}
function shade() {
  return dress(new T.MeshDepthMaterial(), 'rock-depth', (s) => {
    s.vertexShader = PLACED + swap(s.vertexShader, [['#include <begin_vertex>', 'vec3 transformed = position; plantFade = plant.w;']]);
    s.fragmentShader = FADE + swap(s.fragmentShader, [SHOW_SHADE]);
  });
}

/* ───────── berkas ───────── */

const ROOT = '/models/rocks/';
/** Foto dan relief satu kulit batu. Dipakai bersama batu dan lereng (cliff.ts), dilepas kalau sudah tidak ada yang memakai. */
const photos = new Map<RockSkin, { users: number; pair: Promise<[T.Texture, T.Texture]> }>();
export function borrowPhoto(skin: RockSkin) {
  const own = photos.get(skin) ?? { users: 0, pair: Promise.all([picture(skin, true), picture(`${skin}-normal`, false)]) };
  photos.set(skin, own);
  own.users++;
  let held = true;
  return {
    pair: own.pair,
    giveBack() {
      if (!held) return;
      held = false;
      if (--own.users > 0) return;
      photos.delete(skin);
      void own.pair.then((p) => p.forEach((t) => t.dispose()), () => undefined);
    },
  };
}
interface Stock { model: (name: string) => Model; free: () => void }
/** Garis salju (m). Batu di atasnya bertopi salju. */
const snow = { value: 1e6 };
let stock: Promise<Stock> | undefined, users = 0;
async function picture(name: string, color: boolean) {
  const bits = await createImageBitmap(await (await fetch(`${ROOT}${name}.webp`)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new T.Texture(bits as unknown as HTMLImageElement);
  t.flipY = false;
  t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
const load = () => (stock ??= (async (): Promise<Stock> => {
  const loans = [borrowPhoto('mossy'), borrowPhoto('dry')], [{ scene }, mossy, dry] = await Promise.all([new GLTFLoader().loadAsync(`${ROOT}rocks.glb`), loans[0].pair, loans[1].pair]);
  const shapes = new Map<string, T.BufferGeometry>();
  scene.traverse((o) => { if (o instanceof T.Mesh) shapes.set(o.name.replace(/[^a-z0-9]/g, ''), o.geometry); });
  const skins: Record<RockSkin, Skin> = {
    mossy: skin(...mossy, new T.Vector4(1 / 2.6, 0.95, 0.4, 0), 0xffffff, snow),
    dry: skin(...dry, new T.Vector4(1 / 2.2, 0.8, 0.8, 0.4), 0xc9a57c, snow),
  }, depth = shade();
  return {
    model(name) {
      const [form, kind] = name.split('|') as [string, RockSkin], { near, far } = skins[kind], shape = (level: string) => shapes.get(form + level)!;
      return { near: [{ shape: shape('near'), material: near, depth }], mid: [{ shape: shape('mid'), material: near, depth }], far: [{ shape: shape('far'), material: far, depth }], plain: [shape('mid')] };
    },
    free() {
      for (const x of [...shapes.values(), ...Object.values(skins).flatMap((k) => [k.near, k.far]), depth]) x.dispose();
      loans.forEach((l) => l.giveBack());
    },
  };
})());

/* ───────── semua batu sebuah map ───────── */

const probe = new T.Mesh(), ball = new T.Sphere(), box = new T.Box3(), corner = [new T.Vector3(), new T.Vector3(), new T.Vector3()];

export class Rocks extends Field {
  readonly ready: Promise<void>;

  constructor(rocks: Rock[], colors: Record<string, number>) {
    super();
    this.name = 'Rocks';
    const groups = new Map<string, Rock[]>(), o = new T.Object3D(), c = new T.Color();
    for (const r of rocks) {
      const k = `${rockForm(r)}|${r.skin}`;
      (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
    }
    for (const [name, list] of groups) {
      const d = new Float32Array(list.length * STRIDE), { reach } = FORMS[name.split('|')[0] as RockForm];
      list.forEach((r, i) => {
        const light = 1 + (hash(seedOf(r) + 3.1) - 0.5) * 0.26, warm = (hash(seedOf(r) + 9.7) - 0.5) * 0.1, size = Math.max(r.sx, r.sy, r.sz);
        o.position.set(r.x, r.y, r.z);
        o.rotation.y = r.yaw;
        o.scale.set(r.sx, r.sy, r.sz);
        o.updateMatrix();
        c.setHex(colors[r.mat]);
        d.set(o.matrix.elements, i * STRIDE);
        d.set([c.r * light * (1 + warm), c.g * light, c.b * light * (1 - warm), r.x, r.y, r.z, size * reach, size * 2], i * STRIDE + 16);
      });
      this.rows.push({ name, n: list.length, data: d, steps: STEPS });
    }
    users++;
    this.ready = load().then((s) => {
      if (!this.gone) for (const row of this.rows) this.dressRow(row, s.model(row.name));
    }).catch((e) => console.warn('The rock models could not be loaded', e));
  }

  /** Batu yang mungkin kena, satu per satu: `probe` jadi batu itu. */
  private each(near: (ball: T.Sphere) => boolean, hit: () => void) {
    for (const { n, data: d, model } of this.rows) for (let i = 0, a = 0; model && i < n; i++, a += STRIDE) {
      ball.center.set(d[a + 19], d[a + 20], d[a + 21]);
      ball.radius = d[a + 22];
      if (!near(ball)) continue;
      probe.geometry = model.plain[0];
      probe.matrixWorld.fromArray(d, a);
      hit();
    }
  }
  /** Klik lantai dan titik bidik kamera mengenai batu, sama seperti permukaan map lainnya. */
  raycast(ray: T.Raycaster, hits: T.Intersection[]) {
    this.each((b) => ray.ray.intersectsSphere(b), () => probe.raycast(ray, hits));
  }
  /** Segitiga batu di dalam kotak ini (titik dunia), untuk mencari tempat duduk. */
  trianglesIn(area: T.Box3, out: number[]) {
    this.each((b) => area.intersectsSphere(b), () => {
      const { index, attributes: { position } } = probe.geometry;
      for (let k = 0; k < index!.count; k += 3) {
        corner.forEach((v, j) => v.fromBufferAttribute(position, index!.getX(k + j)).applyMatrix4(probe.matrixWorld));
        if (box.setFromPoints(corner).intersectsBox(area)) for (const v of corner) out.push(v.x, v.y, v.z);
      }
    });
  }

  dispose() {
    if (this.gone) return;
    super.dispose();
    if (--users > 0) return;
    const old = stock;
    stock = undefined;
    void old?.then((s) => s.free(), () => undefined);
  }
}

/** Pasang batu sebuah map. `snowline` = ketinggian mulai bersalju (m). Tidak ada batu = tidak ada yang dimuat. */
export function layRocks(root: T.Object3D, rocks: Rock[], colors: Record<string, number>, snowline = 1e6): Rocks | null {
  if (!rocks.length) return null;
  snow.value = snowline;
  const f = new Rocks(rocks, colors);
  root.add(f);
  return f;
}
