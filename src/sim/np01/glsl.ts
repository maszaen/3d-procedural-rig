/**
 * np01/glsl.ts — Potongan GLSL bersama.
 *   • snoise(vec3) — simplex noise 3D (Ashima Arts / Stefan Gustavson, lisensi MIT)
 *   • fbm3(vec3)   — 4 oktaf
 *   • dissolve berlubang: material dipotong dalam bola (pusat, radius) + pita warna tepi sayatan
 */
import * as THREE from 'three';

export const GLSL_NOISE = /* glsl */ `
#ifndef NP_NOISE
#define NP_NOISE
vec3 np_mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 np_mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 np_perm(vec4 x){return np_mod289(((x*34.0)+10.0)*x);}
vec4 np_tis(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=np_mod289(i);
  vec4 p=np_perm(np_perm(np_perm(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=np_tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm3(vec3 p){float a=0.5,s=0.0;for(int i=0;i<4;i++){s+=a*snoise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=0.5;}return s;}
#endif
`;

/** Uniform dissolve bersama: lubang bola di ruang dunia + pita tepi sayatan. */
export interface DissolveUniforms {
  uDisCenter: { value: THREE.Vector3 };
  uDisRadius: { value: number };
  uDisBand: { value: number };
  uDisEdge: { value: THREE.Color };
  uDisNoise: { value: number };
}

export function makeDissolveUniforms(edge: THREE.ColorRepresentation, band = 0.004): DissolveUniforms {
  return {
    uDisCenter: { value: new THREE.Vector3() },
    uDisRadius: { value: -1 },
    uDisBand: { value: band },
    uDisEdge: { value: new THREE.Color(edge) },
    uDisNoise: { value: 0.06 },
  };
}

/**
 * Pasang dissolve ke material apa pun (Standard/Physical/Toon/Basic). Aman dipasang pada material milik
 * aktor panggung: radius < 0 → tak berpengaruh. `onBeforeCompile` lama tetap dipanggil.
 */
export function applyDissolve(mat: THREE.Material, u: DissolveUniforms, key: string) {
  const ud = mat.userData as { np01Dissolve?: boolean };
  if (ud.np01Dissolve) return;
  ud.np01Dissolve = true;
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.call(mat, shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNpDisW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvNpDisW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vNpDisW;\nuniform vec3 uDisCenter;\nuniform float uDisRadius;\nuniform float uDisBand;\nuniform vec3 uDisEdge;\nuniform float uDisNoise;\n${GLSL_NOISE}`
      )
      .replace(
        'void main() {',
        `float npDisEdgeAmt = 0.0;\nvoid main() {\n  if (uDisRadius > 0.0) {\n    float dd = distance(vNpDisW, uDisCenter);\n    float wob = 1.0 + uDisNoise * snoise(vNpDisW * 70.0) + 0.25 * uDisNoise * snoise(vNpDisW * 220.0);\n    float rr = uDisRadius * wob;\n    if (dd < rr) discard;\n    npDisEdgeAmt = 1.0 - smoothstep(rr, rr + uDisBand, dd);\n  }`
      )
      .replace(
        '#include <dithering_fragment>',
        '#include <dithering_fragment>\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, uDisEdge, npDisEdgeAmt);'
      );
  };
  mat.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|np01dis:${key}`;
  mat.needsUpdate = true;
}
