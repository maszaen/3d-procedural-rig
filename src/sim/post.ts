/**
 * post.ts — Rantai post-processing: Render → Depth-of-Field (Bokeh) → Motion Blur → Output (exposure/tone-map).
 *
 * Motion blur = akumulasi temporal (shutter terbuka lebih lama):
 *     out = mix( frame_baru , out_sebelumnya , k ) ,   k = S^(Δt·60)
 * Pangkat Δt·60 membuat efeknya SAMA pada 30/60/144 fps (kekuatan per-detik konstan).
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * Pola sampel bokeh yang sama dengan BokehShader three.js (cincin 0.4 dengan skala 1 / 0.9 / 0.7 / 0.4).
 * Bedanya: tiap sampel hanya diterima bila lingkar blur MILIKNYA SENDIRI menjangkau piksel ini.
 * Tanpa itu, piksel latar yang blur ikut mengambil warna objek tajam di sebelahnya, sehingga
 * tepi/outline objek yang sudah fokus terlihat berpendar (halo).
 */
function bokehShader() {
  const ring = [[0, 0.4], [0.15, 0.37], [0.29, 0.29], [-0.37, 0.15], [0.4, 0], [0.37, -0.15], [0.29, -0.29], [-0.15, -0.37],
    [0, -0.4], [-0.15, 0.37], [-0.29, 0.29], [0.37, 0.15], [-0.4, 0], [-0.37, -0.15], [-0.29, -0.29], [0.15, -0.37]];
  const pick = (idx: number[], k: number) => idx.map((i) => [ring[i][0] * k, ring[i][1] * k]);
  const taps = [...pick([...ring.keys()], 1), ...pick([1, 3, 5, 7, 9, 11, 13, 15], 0.9), ...pick([2, 4, 6, 8, 10, 12, 14, 0], 0.7), ...pick([2, 4, 6, 8, 10, 12, 14, 0], 0.4)];
  const list = taps.map(([x, y]) => `vec2(${x.toFixed(4)}, ${y.toFixed(4)})`).join(',\n    ');
  return /* glsl */ `
#include <common>
varying vec2 vUv;
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform float maxblur;
uniform float aperture;
uniform float nearClip;
uniform float farClip;
uniform float focus;
uniform float aspect;
uniform float physical;
#include <packing>
const int TAPS = ${taps.length};
const vec2 OFFSETS[TAPS] = vec2[TAPS](
    ${list});
float getDepth(const in vec2 p) {
  #if DEPTH_PACKING == 1
  return unpackRGBAToDepth(texture2D(tDepth, p));
  #else
  return texture2D(tDepth, p).x;
  #endif
}
float getViewZ(const in float depth) {
  #if PERSPECTIVE_CAMERA == 1
  return perspectiveDepthToViewZ(depth, nearClip, farClip);
  #else
  return orthographicDepthToViewZ(depth, nearClip, farClip);
  #endif
}
// Jari-jari blur (satuan UV) di titik p: sebanding dengan jarak dari bidang fokus.
float coc(const in vec2 p) {
  if (physical > 0.5) {
    // Lensa fisik: CoC ∝ |S2 − S1| / S2 → jenuh di kejauhan (latar jauh tidak kabur tanpa batas / tidak "miniatur").
    float z = max(-getViewZ(getDepth(p)), 1e-3);
    return min(maxblur, aperture * abs(z - focus) / z);
  }
  return abs(clamp((focus + getViewZ(getDepth(p))) * aperture, -maxblur, maxblur));
}
void main() {
  vec2 aspectcorrect = vec2(1.0, aspect);
  float radius = coc(vUv);
  vec4 col = texture2D(tColor, vUv);
  float total = 1.0;
  for (int i = 0; i < TAPS; i++) {
    vec2 o = OFFSETS[i];
    vec2 p = vUv + o * aspectcorrect * radius;
    // Jarak sampel dari piksel ini, dibandingkan dengan jari-jari blur sampel itu sendiri (cincin luar = 0.4).
    float reach = length(o) * radius;
    float w = smoothstep(reach * 0.5, reach + 1e-5, coc(p) * 0.4);
    col += texture2D(tColor, p) * w;
    total += w;
  }
  gl_FragColor = vec4(col.rgb / total, 1.0);
}`;
}

const VS = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

export class MotionBlurPass extends Pass {
  strength = 0; // 0..0.95
  fresh = true;
  private a = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private b = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private mixMat = new THREE.ShaderMaterial({
    uniforms: { tNew: { value: null }, tOld: { value: null }, k: { value: 0 } },
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform sampler2D tNew; uniform sampler2D tOld; uniform float k;
      void main(){ gl_FragColor = mix(texture2D(tNew,vUv), texture2D(tOld,vUv), k); }`,
    depthTest: false,
    depthWrite: false,
  });
  private copyMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform sampler2D tDiffuse;
      void main(){ gl_FragColor = texture2D(tDiffuse,vUv); }`,
    depthTest: false,
    depthWrite: false,
  });
  private qMix = new FullScreenQuad(this.mixMat);
  private qCopy = new FullScreenQuad(this.copyMat);

  setSize(w: number, h: number) {
    this.a.setSize(w, h);
    this.b.setSize(w, h);
    this.fresh = true;
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget, deltaTime: number) {
    const k = this.fresh ? 0 : Math.pow(this.strength, Math.min(deltaTime, 0.1) * 60);
    this.mixMat.uniforms.tNew.value = readBuffer.texture;
    this.mixMat.uniforms.tOld.value = this.b.texture;
    this.mixMat.uniforms.k.value = k;
    renderer.setRenderTarget(this.a);
    this.qMix.render(renderer);

    this.copyMat.uniforms.tDiffuse.value = this.a.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.qCopy.render(renderer);

    const t = this.a;
    this.a = this.b;
    this.b = t;
    this.fresh = false;
  }
}

/**
 * DOF yang membaca DEPTH TEXTURE dari render utama (bukan BokehPass three.js yang merender ulang seluruh scene
 * + peta bayangan dengan material kedalaman setiap frame — itu menggandakan draw call mode film).
 */
export class DofPass extends Pass {
  camera: THREE.Camera;
  readonly materialBokeh: THREE.ShaderMaterial;
  readonly uniforms: Record<string, THREE.IUniform>;
  private quad: FullScreenQuad;
  constructor(camera: THREE.Camera) {
    super();
    this.camera = camera;
    this.uniforms = {
      tColor: { value: null },
      tDepth: { value: null },
      focus: { value: 15 },
      aspect: { value: 1 },
      aperture: { value: 0 },
      maxblur: { value: 0.02 },
      nearClip: { value: 0.1 },
      farClip: { value: 1000 },
      physical: { value: 0 },
    };
    this.materialBokeh = new THREE.ShaderMaterial({
      defines: { DEPTH_PACKING: 0, PERSPECTIVE_CAMERA: 1 },
      uniforms: this.uniforms,
      vertexShader: VS,
      fragmentShader: bokehShader(),
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.materialBokeh);
  }
  setSize(w: number, h: number) {
    this.uniforms.aspect.value = w / Math.max(1, h);
  }
  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const cam = this.camera as THREE.PerspectiveCamera;
    const persp = cam.isPerspectiveCamera ? 1 : 0;
    if (this.materialBokeh.defines.PERSPECTIVE_CAMERA !== persp) {
      this.materialBokeh.defines.PERSPECTIVE_CAMERA = persp;
      this.materialBokeh.needsUpdate = true;
    }
    this.uniforms.tColor.value = readBuffer.texture;
    this.uniforms.tDepth.value = readBuffer.depthTexture;
    this.uniforms.nearClip.value = cam.near;
    this.uniforms.farClip.value = cam.far;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
}

export class PostFX {
  composer: EffectComposer;
  renderPass: RenderPass;
  bokeh: DofPass;
  motion = new MotionBlurPass();
  output = new OutputPass();

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, w: number, h: number) {
    // depth texture ikut di-resolve dari MSAA → dipakai DOF tanpa render ulang scene
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    this.composer = new EffectComposer(renderer, rt);
    this.renderPass = new RenderPass(scene, camera);
    this.bokeh = new DofPass(camera);
    this.bokeh.enabled = false;
    this.motion.enabled = false;
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bokeh);
    this.composer.addPass(this.motion);
    this.composer.addPass(this.output);
  }

  setCamera(c: THREE.Camera) {
    this.renderPass.camera = c;
    this.bokeh.camera = c;
  }
  setSize(w: number, h: number, pr: number) {
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
  }
  /**
   * DOF. Mode lama: `amount` = kekuatan blur (blur ∝ amount·|jarak − fokus|).
   * Mode fisik (bila `phys` diisi): CoC lensa asli = f²/(N·(S1−f)) · |S2−S1|/S2, dinormalisasi ke tinggi sensor 24 mm,
   * dikonversi ke satuan UV lebar layar (`aspect` = lebar/tinggi).
   */
  setDof(focus: number, amount: number, phys?: { fstop: number; focalMm: number; aspect: number }) {
    const u = this.bokeh.uniforms as unknown as Record<string, { value: number }>;
    u.focus.value = focus;
    if (phys && phys.fstop > 0) {
      const f = Math.max(0.008, phys.focalMm / 1000);
      const s1 = Math.max(focus, f + 0.05);
      const cocFrame = (f * f) / (phys.fstop * (s1 - f)) / 0.024; // diameter CoC di jarak tak hingga, pecahan tinggi bingkai
      const k = (1.25 * cocFrame) / Math.max(0.2, phys.aspect);
      this.bokeh.enabled = k > 0.00025;
      if (u.physical) u.physical.value = 1;
      u.aperture.value = k;
      u.maxblur.value = 0.03;
      return;
    }
    const on = amount > 0.5;
    this.bokeh.enabled = on;
    if (u.physical) u.physical.value = 0;
    u.aperture.value = amount * 0.0002;
    u.maxblur.value = 0.025;
  }
  setMotion(strength01: number) {
    const on = strength01 > 0.01;
    if (on && !this.motion.enabled) this.motion.fresh = true;
    this.motion.enabled = on;
    this.motion.strength = strength01 * 0.93;
  }
  render(dt: number) {
    this.composer.render(dt);
  }
}
