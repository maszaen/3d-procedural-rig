/**
 * Lereng batu: gunung, tebing air terjun, dan ngarai. Bahan permukaan biasa ditambah foto batu yang menempel dari tiga arah
 * dalam tiga ukuran, jadi dari jauh kelihatan retakan besarnya dan dari dekat kelihatan butirnya. Tanah landai tetap seperti
 * semula, salju menempel di yang landai dan batunya keluar di yang curam. Bentuk dan ketinggiannya tidak berubah.
 */
import * as T from 'three';
import { swap } from './field';
import { borrowPhoto, GAIN, type RockSkin } from './rocks';

const VERTEX = 'varying vec3 cliffAt, cliffUp;\n';
const FRAGMENT = /* glsl */ `
varying vec3 cliffAt, cliffUp;
uniform sampler2D cliffMap, cliffBump;
uniform vec4 cliffLook; // kemiringan mulai berbatu, penuh batu, kuat relief, salju (0 atau 1)
vec3 cliffN, cliffW, cliffTone, cliffLean;
float cliffRock;
/** Satu ukuran foto. Arah yang tidak kelihatan dilewati. */
void cliffLayer(float k, float o, float tone, float bump) {
  vec3 p = cliffAt * k + o, dx = dFdx(cliffAt) * k, dy = dFdy(cliffAt) * k, c = vec3(0.), l = vec3(0.), t;
  if (cliffW.x > .02) { c += textureGrad(cliffMap, p.zy, dx.zy, dy.zy).rgb * cliffW.x; t = textureGrad(cliffBump, p.zy, dx.zy, dy.zy).xyz * 2. - 1.; l += vec3(0., t.y, t.x) * cliffW.x; }
  if (cliffW.y > .02) { c += textureGrad(cliffMap, p.xz, dx.xz, dy.xz).rgb * cliffW.y; t = textureGrad(cliffBump, p.xz, dx.xz, dy.xz).xyz * 2. - 1.; l += vec3(t.x, 0., t.y) * cliffW.y; }
  if (cliffW.z > .02) { c += textureGrad(cliffMap, p.xy, dx.xy, dy.xy).rgb * cliffW.z; t = textureGrad(cliffBump, p.xy, dx.xy, dy.xy).xyz * 2. - 1.; l += vec3(t.x, t.y, 0.) * cliffW.z; }
  cliffTone *= mix(vec3(1.), c * ${GAIN}, tone);
  cliffLean += l * bump;
}
void cliffRead() {
  cliffN = normalize(cliffUp);
  vec3 face = cross(dFdx(cliffAt), dFdy(cliffAt));
  face *= sign(dot(face, cliffN)) / max(length(face), 1e-9);
  cliffW = pow(abs(normalize(cliffN + face)), vec3(8.));
  cliffW /= cliffW.x + cliffW.y + cliffW.z;
  cliffW = max(cliffW - .02, 0.);
  cliffW /= cliffW.x + cliffW.y + cliffW.z;
  cliffTone = vec3(1.);
  cliffLean = vec3(0.);
  cliffLayer(1. / 41., .13, .62, 1.5);
  cliffLayer(1. / 11.3, .57, .7, 1.15);
  if (length(cliffAt - cameraPosition) < 130.) cliffLayer(1. / 2.7, .31, .75 * smoothstep(130., 60., length(cliffAt - cameraPosition)), .8);
  float lum = dot(cliffTone, vec3(.2126, .7152, .0722));
  cliffTone = mix(vec3(lum), cliffTone, .45);
  cliffRock = smoothstep(cliffLook.x, cliffLook.y, 1. - cliffN.y + (lum - 1.) * .12);
  cliffLean *= cliffLook.z;
}
vec3 cliffColor(vec3 ground) {
  vec3 bent = normalize(cliffN + cliffLean), rocky = ground * cliffTone;
  // Salju: warna dasarnya putih. Di muka yang curam batunya yang keluar.
  float snow = cliffLook.w * smoothstep(.34, .6, ground.g), bare = smoothstep(.66, .42, bent.y);
  rocky = mix(rocky, mix(ground * mix(vec3(1.), cliffTone, .12), vec3(.17, .16, .165) * cliffTone, bare), snow);
  return mix(ground * mix(vec3(1.), cliffTone, .3), rocky, max(cliffRock, snow));
}
`;

const blank = (r: number, g: number, b: number) => {
  const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};
const PLAIN = [blank(92, 92, 92), blank(128, 128, 255)] as const;

/**
 * Jadikan `mat` lereng berbatu. `from` dan `to` = kemiringan (0 datar, 1 tegak) tempat batunya mulai dan penuh.
 * `bump` = kuatnya relief. `snow` = bagian yang putih adalah salju.
 */
export function cliff<M extends T.MeshStandardMaterial | T.MeshToonMaterial>(mat: M, skin: RockSkin, { from = 0.08, to = 0.32, bump = 1, snow = false } = {}): M {
  const uniforms = { cliffMap: { value: PLAIN[0] as T.Texture }, cliffBump: { value: PLAIN[1] as T.Texture }, cliffLook: { value: new T.Vector4(from, to, bump, snow ? 1 : 0) } }, photo = borrowPhoto(skin);
  photo.pair.then(([map, relief]) => {
    uniforms.cliffMap.value = map;
    uniforms.cliffBump.value = relief;
  }).catch((e) => console.warn('The rock photo could not be loaded', e));
  mat.addEventListener('dispose', () => photo.giveBack());
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = VERTEX + swap(s.vertexShader, [['#include <begin_vertex>', '#include <begin_vertex>\ncliffAt = (modelMatrix * vec4(transformed, 1.)).xyz; cliffUp = mat3(modelMatrix) * objectNormal;']]);
    s.fragmentShader = FRAGMENT + swap(s.fragmentShader, [
      ['#include <color_fragment>', '#include <color_fragment>\ncliffRead();\ndiffuseColor.rgb = cliffColor(diffuseColor.rgb);'],
      ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(cliffLean * max(cliffRock, .35), 0.)).xyz);'],
    ]);
  };
  mat.customProgramCacheKey = () => 'cliff';
  return mat;
}
