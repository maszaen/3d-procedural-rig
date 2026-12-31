/**
 * Lampu film di dalam gua. Batu gua digambar tanpa lampu dunia: selagi bermain ia diterangi cahaya kecil di sekitar penjelajahnya. Di film
 * cahaya itu dimatikan, dan yang menerangi batunya lampu yang sama dengan yang menerangi orangnya, lengkap dengan bayangan orangnya di
 * dinding. Dipasang lewat `Lamps` (opsi `cave`), dan kembali ke keadaan bermain sendiri begitu panggungnya ditutup.
 */
import * as T from 'three';

/** Sebanyak ini lampu dan ruas badan yang bisa bermain di batunya sekaligus. */
export const CAVE_LAMPS = 4, CAVE_LIMBS = 14;
const list = <X>(n: number, make: () => X) => Array.from({ length: n }, make);
export const caveLight = {
  /** Letak lampunya di dunia, dan kuatnya. */
  caveLampAt: { value: list(CAVE_LAMPS, () => new T.Vector4()) },
  /** Warnanya, dan sejauh mana cahayanya habis. */
  caveLampTone: { value: list(CAVE_LAMPS, () => new T.Vector4(1, 1, 1, 1)) },
  /** Seberapa cepat meredup dengan jarak. */
  caveLampFall: { value: list(CAVE_LAMPS, () => 1) },
  /** Ruas badan yang menghalangi cahaya: pangkalnya dan tebalnya, lalu ujungnya. */
  caveLimbA: { value: list(CAVE_LIMBS, () => new T.Vector4()) }, caveLimbB: { value: list(CAVE_LIMBS, () => new T.Vector4()) },
  /** x = cahaya penjelajah di sekitar kamera, y = pantulan biru yang mengisi gelapnya, z = cahaya siang dari mulut guanya. */
  caveMood: { value: new T.Vector3(1, 1, 1) },
};
export interface CaveLamp { at: T.Vector3; power: number; color: T.Color; reach: number; decay: number }
export interface CaveLimb { a: T.Vector3; b: T.Vector3; r: number }

let owner: T.Object3D | null = null;
/** Pasang lampu film ini di batunya. `by` = benda panggung yang memasangnya. */
export function lightCave(by: T.Object3D, lamps: CaveLamp[], limbs: CaveLimb[], mood: { explorer: number; fill: number; day: number }) {
  owner = by;
  caveLight.caveLampAt.value.forEach((q, i) => { const l = lamps[i]; if (!l) { q.w = 0; return; } q.set(l.at.x, l.at.y, l.at.z, l.power); caveLight.caveLampTone.value[i].set(l.color.r, l.color.g, l.color.b, l.reach); caveLight.caveLampFall.value[i] = l.decay; });
  caveLight.caveLimbA.value.forEach((q, i) => { const l = limbs[i]; if (!l) { q.w = 0; return; } q.set(l.a.x, l.a.y, l.a.z, l.r); caveLight.caveLimbB.value[i].set(l.b.x, l.b.y, l.b.z, l.r); });
  caveLight.caveMood.value.set(mood.explorer, mood.fill, mood.day);
}
/** Panggungnya sudah ditutup: guanya kembali seperti waktu bermain. Dipanggil bahan batunya sebelum digambar. */
export function settleCave() {
  if (!owner) return;
  let top: T.Object3D = owner; while (top.parent) top = top.parent;
  if ((top as T.Scene).isScene) return;
  owner = null; caveLight.caveLampAt.value.forEach((q) => (q.w = 0)); caveLight.caveLimbA.value.forEach((q) => (q.w = 0)); caveLight.caveMood.value.set(1, 1, 1);
}

/** Bagian shader batunya: `caveLamps(letak, arah muka, arah mata, basah, kilap)` = cahaya semua lampu film di titik itu. */
export const caveLampShader = `
uniform vec4 caveLampAt[${CAVE_LAMPS}], caveLampTone[${CAVE_LAMPS}], caveLimbA[${CAVE_LIMBS}], caveLimbB[${CAVE_LIMBS}]; uniform float caveLampFall[${CAVE_LAMPS}]; uniform vec3 caveMood;
// Sejauh apa garis dari batunya ke lampunya lewat di dekat ruas-ruas badan itu.
float caveShade(vec3 p, vec3 l, float far) {
  float open = 1.; vec3 d = l / far;
  for (int i = 0; i < ${CAVE_LIMBS}; i++) {
    float r = caveLimbA[i].w; if (r <= 0.) continue;
    vec3 a = caveLimbA[i].xyz, u = caveLimbB[i].xyz - a, w = a - p; float uu = max(dot(u, u), 1e-5), ud = dot(u, d), uw = dot(u, w), dw = dot(d, w), den = uu - ud * ud;
    float s = den > 1e-5 ? clamp((ud * dw - uw) / den, 0., 1.) : 0., t = clamp(dw + ud * s, 0., far); s = clamp((ud * t - uw) / uu, 0., 1.);
    float gap = length(w + u * s - d * t), soft = r * .35 + .1 * t / far * (far - t + .4);
    if (t > .03 && t < far - .02) open *= mix(1., smoothstep(r - soft * .5, r + soft, gap), smoothstep(.03, .14, t));
  }
  return open;
}
vec3 caveLamps(vec3 p, vec3 n, vec3 toEye, float wet, out vec3 shine) {
  vec3 sum = vec3(0.); shine = vec3(0.);
  for (int i = 0; i < ${CAVE_LAMPS}; i++) {
    float power = caveLampAt[i].w; if (power <= 0.) continue;
    vec3 l = caveLampAt[i].xyz - p; float far = max(length(l), .02), reach = caveLampTone[i].w; if (far >= reach) continue;
    vec3 L = l / far; float edge = 1. - pow(far / reach, 4.), fade = edge * edge / max(pow(far, caveLampFall[i]), .06), face = max(dot(n, L), 0.);
    vec3 energy = caveLampTone[i].rgb * power * fade * caveShade(p + n * .02, l, far);
    sum += energy * (.1 + .62 * face);
    shine += energy * pow(max(dot(n, normalize(L + toEye)), 0.), 30.) * (.04 + .3 * wet) * step(.001, face);
  }
  return sum;
}`;
