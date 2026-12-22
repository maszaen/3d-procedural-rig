// All operations here are in scene-linear light. OutputPass applies ACES once.
export const mineDaylightGrade = /* glsl */ `
#include <common>
#include <packing>
varying vec2 vUv;
uniform sampler2D tColor, tDepth;
uniform vec2 invRes;
uniform float nearClip, farClip;

const vec3 luma = vec3(0.2126, 0.7152, 0.0722);
float depthAt(vec2 p) {
  float raw = texture2D(tDepth, p).x;
  #if PERSPECTIVE_CAMERA == 1
    return -perspectiveDepthToViewZ(raw, nearClip, farClip);
  #else
    return -orthographicDepthToViewZ(raw, nearClip, farClip);
  #endif
}

// Opposed samples cancel a planar slope. Reject depth breaks instead of
// drawing a displaced silhouette on the water or on a distant bank.
float contact(vec2 o, float center, float reach) {
  float a = center - depthAt(vUv + o);
  float b = center - depthAt(vUv - o);
  float span = max(abs(a), abs(b));
  float weight = 1.0 - smoothstep(reach * .32, reach, span);
  return weight * smoothstep(.012, .19, (a+b) / reach);
}

vec3 hot(vec3 c) {
  float y = dot(c, luma);
  return c * min(1., 3.0 / max(y, .001)) * smoothstep(1.02, 2.25, y);
}
void main() {
  vec3 src = max(vec3(0.), texture2D(tColor, vUv).rgb);
  float d = depthAt(vUv);
  float resScale = clamp(1.0 / (1080. * invRes.y), .65, 3.0);
  float occ = 0.;
  if (d < farClip * .98) {
    float radius = resScale * clamp(7. / sqrt(max(1., d * .22)), 2., 7.);
    float reach = clamp(.085 + .019 * d, .09, 2.4);
    vec2 offset = vec2(1., 0.);
    for (int i=0; i<8; ++i) {
      float r = mod(float(i),2.) == 0. ? .53 : 1.28;
      occ += contact(offset * invRes * radius * r, d, reach * r);
      offset = mat2(.9238795, .3826834, -.3826834, .9238795) * offset;
    }
  }
  vec3 c = src * (1. - .28 * occ / 8.);

  // A continuous falloff across a small disk of highlight samples. Limit
  // both source energy and spill onto the dark side of high-contrast edges.
  vec3 glow = hot(src);
  float weight = 1.;
  vec2 v = vec2(1.,0.);
  for (int i=0; i<28; ++i) {
    float r2 = (float(i) + .5) / 28.;
    float w = exp(-3. * r2);
    glow += w * hot(texture2D(tColor, vUv + v * sqrt(r2) * invRes * 10. * resScale).rgb);
    weight += w;
    v = mat2(-.7373689, .6754903, -.6754903, -.7373689) * v;
  }
  c += glow / weight * vec3(.083,.078,.068) * mix(.14,1.,smoothstep(.01,.38,dot(src,luma)));

  float y = dot(c, luma);
  // Protect neutral whites, keep detail in shade and restrain the very
  // saturated canopies, workwear and tanks without bleaching the soil.
  c = mix(vec3(y), c, .89 + .045 * smoothstep(.48, 1.5, y));
  c *= mix(vec3(.928,.985,1.055),vec3(1.014,1.,.972),smoothstep(.035,.52,y));
  c *= mix(.84,1.02,smoothstep(.0,.37,y));
  vec2 edge = vUv - .5;
  c *= 1. - .13 * dot(edge, edge);
  gl_FragColor = vec4(c, 1.);
}`;
