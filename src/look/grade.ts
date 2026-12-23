/**
 * Pewarnaan akhir: bayangan lipatan, ketajaman, bloom, kabut jauh, filter warna, vinyet, dan grain. Satu shader untuk
 * semua look; tiap slider adalah uniform, jadi tidak ada shader baru per film. Bekerja di cahaya linear, sebelum
 * kurva cahaya (ACES / AgX) di OutputPass.
 */
import * as T from 'three';
import type { LookValues } from './params';

export const gradeUniforms = () => ({
  contact: { value: 1 }, sharpen: { value: 0 }, bloom: { value: 1 }, bloomFrom: { value: 1.02 },
  haze: { value: 0 }, air: { value: new T.Color(0.72, 0.81, 0.92) },
  saturation: { value: 1 }, vibrance: { value: 0 }, contrast: { value: 1 }, hdr: { value: 0 }, fade: { value: 0 },
  balance: { value: new T.Vector3(1, 1, 1) }, shadowTint: { value: new T.Vector3(1, 1, 1) }, highTint: { value: new T.Vector3(1, 1, 1) },
  vignette: { value: 0 }, grain: { value: 0 }, seed: { value: 0 },
});

export const gradeShader = /* glsl */ `
#include <common>
#include <packing>
varying vec2 vUv;
uniform sampler2D tColor, tDepth;
uniform vec2 invRes;
uniform float nearClip, farClip;
uniform float contact, sharpen, bloom, bloomFrom, haze, saturation, vibrance, contrast, hdr, fade, vignette, grain, seed;
uniform vec3 air, balance, shadowTint, highTint;

const vec3 luma = vec3(0.2126, 0.7152, 0.0722);
float depthAt(vec2 p) {
  float raw = texture2D(tDepth, p).x;
  #if PERSPECTIVE_CAMERA == 1
    return -perspectiveDepthToViewZ(raw, nearClip, farClip);
  #else
    return -orthographicDepthToViewZ(raw, nearClip, farClip);
  #endif
}
// Sampel berlawanan membatalkan kemiringan bidang. Loncatan jarak ditolak supaya siluet tidak dobel.
float fold(vec2 o, float center, float reach) {
  float a = center - depthAt(vUv + o), b = center - depthAt(vUv - o);
  float span = max(abs(a), abs(b));
  return (1. - smoothstep(reach * .32, reach, span)) * smoothstep(.012, .19, (a + b) / reach);
}
vec3 hot(vec3 c) {
  float y = dot(c, luma);
  return c * min(1., 3. / max(y, .001)) * smoothstep(bloomFrom, bloomFrom * 2.206, y);
}
float noise(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
void main() {
  vec3 src = max(vec3(0.), texture2D(tColor, vUv).rgb);
  float d = depthAt(vUv);
  float res = clamp(1. / (1080. * invRes.y), .65, 3.);
  bool open = d >= farClip * .98;
  vec3 c = src;

  if (contact > 0. && !open) {
    float occ = 0., radius = res * clamp(7. / sqrt(max(1., d * .22)), 2., 7.), reach = clamp(.085 + .019 * d, .09, 2.4);
    vec2 o = vec2(1., 0.);
    for (int i = 0; i < 8; ++i) {
      float r = mod(float(i), 2.) == 0. ? .53 : 1.28;
      occ += fold(o * invRes * radius * r, d, reach * r);
      o = mat2(.9238795, .3826834, -.3826834, .9238795) * o;
    }
    c *= max(0., 1. - .28 * contact * occ / 8.);
  }
  if (sharpen > 0. && !open) {
    vec2 px = invRes * 1.3 * res;
    vec3 soft = .25 * (texture2D(tColor, vUv + vec2(px.x, 0.)).rgb + texture2D(tColor, vUv - vec2(px.x, 0.)).rgb
      + texture2D(tColor, vUv + vec2(0., px.y)).rgb + texture2D(tColor, vUv - vec2(0., px.y)).rgb);
    c = max(vec3(0.), c + clamp(src - soft, -.6, .6) * sharpen);
  }
  if (bloom > 0.) {
    vec3 glow = hot(src);
    float weight = 1.;
    vec2 v = vec2(1., 0.);
    for (int i = 0; i < 28; ++i) {
      float r2 = (float(i) + .5) / 28., w = exp(-3. * r2);
      glow += w * hot(texture2D(tColor, vUv + v * sqrt(r2) * invRes * 10. * res * (1. + .55 * max(0., bloom - 1.))).rgb);
      weight += w;
      v = mat2(-.7373689, .6754903, -.6754903, -.7373689) * v;
    }
    c += glow / weight * vec3(.083, .078, .068) * bloom * mix(.14, 1., smoothstep(.01, .38, dot(src, luma)));
  }
  if (haze > 0. && !open) c = mix(c, air, smoothstep(190., 940., d) * haze);

  c *= balance;
  float y = dot(c, luma);
  if (hdr > 0.) {
    c *= clamp(pow(max(y, .002) / .2, -.42 * hdr), .3, 3.2);
    y = dot(c, luma);
  }
  float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
  float sat = saturation + .0506 * saturation * smoothstep(.48, 1.5, y) + vibrance * (1. - (hi - lo) / max(hi, 1e-4) * .72);
  c = max(vec3(0.), mix(vec3(y), c, sat));
  c *= mix(shadowTint, highTint, smoothstep(.035, .52, y));
  c *= max(0., 1. + contrast * mix(-.16, .02, smoothstep(0., .37, y)));
  c = c * (1. - fade) + fade * vec3(.52, .5, .54) * .42;
  vec2 edge = vUv - .5;
  c *= max(0., 1. - 2. * vignette * dot(edge, edge));
  if (grain > 0.) {
    float g = noise(gl_FragCoord.xy / max(1., res) + seed * 61.7) - .5;
    c *= max(0., 1. + g * grain * mix(1.1, .28, smoothstep(.02, .8, y)));
  }
  gl_FragColor = vec4(c, 1.);
}`;

export function setGrade(u: ReturnType<typeof gradeUniforms>, v: LookValues, frame: number) {
  for (const k of ['contact', 'sharpen', 'bloom', 'bloomFrom', 'haze', 'saturation', 'vibrance', 'contrast', 'hdr', 'fade', 'vignette', 'grain'] as const) u[k].value = v[k];
  u.air.value.set(v.airColor);
  u.balance.value.set(1 + 0.16 * v.temperature + 0.05 * v.tint, 1 - 0.09 * v.tint, 1 - 0.2 * v.temperature + 0.05 * v.tint);
  u.shadowTint.value.set(1 - 0.072 * v.shadowCool, 1 - 0.015 * v.shadowCool, 1 + 0.055 * v.shadowCool);
  u.highTint.value.set(1 + 0.014 * v.highWarm, 1, 1 - 0.028 * v.highWarm);
  // Butiran berganti tiap frame film, tapi sama setiap kali frame itu dirender.
  u.seed.value = frame % 997;
}
