/**
 * post.ts — Rantai post-processing:
 *   Render (MSAA 4× + DepthTexture) → Depth-of-Field (Bokeh) → Motion Blur → Cinematic Grade (AO + Bloom + Filmic) → Output.
 *
 * Motion blur = akumulasi temporal (shutter terbuka lebih lama):
 *     out = mix( frame_baru , out_sebelumnya , k ) ,   k = S^(Δt·60)
 *
 * GradePass aktif khusus pada mode `Rendered` (bola shading paling kanan) & saat export video final:
 *   • Screen-Space Contact Ambient Occlusion (SSAO ringan dari DepthTexture tanpa render ulang geometri)
 *   • Soft HDR Sunlight Bloom (pendaran lembut highlight matahari, krom, lampu & suar)
 *   • Perspektif atmosferik kedalaman & Filmic Color Grading (kontras S-curve, vibrance alami, highlight hangat & bayangan langit sejuk)
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { gradeShader, gradeUniforms, setGrade } from '../look/grade';
import type { LookValues } from '../look/params';

/**
 * Pola sampel bokeh yang sama dengan BokehShader three.js (cincin 0.4 dengan skala 1 / 0.9 / 0.7 / 0.4).
 * Bedanya: tiap sampel hanya diterima bila lingkar blur MILIKNYA SENDIRI menjangkau piksel ini.
 */
function bokehShader() {
  const ring = [
    [0, 0.4], [0.15, 0.37], [0.29, 0.29], [-0.37, 0.15], [0.4, 0], [0.37, -0.15], [0.29, -0.29], [-0.15, -0.37],
    [0, -0.4], [-0.15, 0.37], [-0.29, 0.29], [0.37, 0.15], [-0.4, 0], [-0.37, -0.15], [-0.29, -0.29], [0.15, -0.37],
  ];
  const pick = (idx: number[], k: number) => idx.map((i) => [ring[i][0] * k, ring[i][1] * k]);
  const taps = [
    ...pick([...ring.keys()], 1),
    ...pick([1, 3, 5, 7, 9, 11, 13, 15], 0.9),
    ...pick([2, 4, 6, 8, 10, 12, 14, 0], 0.7),
    ...pick([2, 4, 6, 8, 10, 12, 14, 0], 0.4),
  ];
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
float coc(const in vec2 p) {
  if (physical > 0.5) {
    float z = max(-getViewZ(getDepth(p)), 1e-3);
    return min(maxblur, aperture * abs(z - focus) / z);
  }
  return abs(clamp((focus + getViewZ(getDepth(p))) * aperture, -maxblur, maxblur));
}
/* Satu piksel yang angkanya rusak (negatif besar, tak hingga, bukan angka) tidak boleh menyebar jadi bercak. */
vec4 pick(const in vec2 p) {
  vec4 c = texture2D(tColor, p);
  return vec4(c.r > 0.0 ? min(c.r, 500.0) : 0.0, c.g > 0.0 ? min(c.g, 500.0) : 0.0, c.b > 0.0 ? min(c.b, 500.0) : 0.0, 1.0);
}
void main() {
  vec2 aspectcorrect = vec2(1.0, aspect);
  float radius = coc(vUv);
  vec4 col = pick(vUv);
  float total = 1.0;
  for (int i = 0; i < TAPS; i++) {
    vec2 o = OFFSETS[i];
    vec2 p = vUv + o * aspectcorrect * radius;
    float reach = length(o) * radius;
    float w = smoothstep(reach * 0.5, reach + 1e-5, coc(p) * 0.4);
    col += pick(p) * w;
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
 * DOF yang membaca DEPTH TEXTURE dari render utama.
 */
export class DofPass extends Pass {
  camera: THREE.Camera;
  /** depth texture scene (milik render target scene khusus, valid setiap frame) */
  depthTex: THREE.Texture | null = null;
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
    this.uniforms.tDepth.value = this.depthTex ?? readBuffer.depthTexture;
    this.uniforms.nearClip.value = cam.near;
    this.uniforms.farClip.value = cam.far;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
}

/** Pewarnaan akhir satu frame. Rumusnya di src/look/grade.ts. */
export class GradePass extends Pass {
  camera: THREE.Camera;
  depthTexture: THREE.DepthTexture;
  readonly look = gradeUniforms();
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: Record<string, THREE.IUniform>;
  private quad: FullScreenQuad;

  constructor(camera: THREE.Camera, depthTexture: THREE.DepthTexture) {
    super();
    this.camera = camera;
    this.depthTexture = depthTexture;
    this.uniforms = {
      ...this.look,
      tColor: { value: null },
      tDepth: { value: depthTexture },
      invRes: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
      nearClip: { value: 0.1 },
      farClip: { value: 1000 },
    };
    this.material = new THREE.ShaderMaterial({
      defines: { PERSPECTIVE_CAMERA: 1 }, uniforms: this.uniforms, vertexShader: VS, fragmentShader: gradeShader, depthTest: false, depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.material);
  }

  setSize(w: number, h: number) {
    (this.uniforms.invRes.value as THREE.Vector2).set(1 / Math.max(1, w), 1 / Math.max(1, h));
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const cam = this.camera as THREE.PerspectiveCamera;
    const persp = cam.isPerspectiveCamera ? 1 : 0;
    if (this.material.defines.PERSPECTIVE_CAMERA !== persp) {
      this.material.defines.PERSPECTIVE_CAMERA = persp;
      this.material.needsUpdate = true;
    }
    this.uniforms.tColor.value = readBuffer.texture;
    this.uniforms.tDepth.value = this.depthTexture;
    this.uniforms.nearClip.value = cam.near;
    this.uniforms.farClip.value = cam.far;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
}

/**
 * Render scene ke render target KHUSUS yang memegang depth texture, lalu salin warnanya ke rantai post.
 * (Dulu RenderPass menulis ke buffer ping-pong composer → dengan jumlah pass bertukar ganjil, depth texture
 *  bergantian valid / terhapus tiap frame → AO, aerial & DOF berkedip walau timeline di-pause.)
 */
class SceneRenderPass extends Pass {
  camera: THREE.Camera;
  /** Piksel yang hitungan cahayanya gagal (bukan angka) diganti rata-rata tetangganya. Kalau lolos, efek fokus dan pendar melebarkannya jadi bulatan hitam. */
  private copyMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform sampler2D tDiffuse;
      bool sound(const in vec3 c){ return all(greaterThanEqual(c, vec3(-65504.))) && all(lessThanEqual(c, vec3(65504.))); }
      void main(){
        vec4 color = texture2D(tDiffuse,vUv);
        if (!sound(color.rgb)) {
          ivec2 at = ivec2(gl_FragCoord.xy), end = textureSize(tDiffuse, 0) - 1;
          vec4 sum = vec4(0.);
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec3 beside = texelFetch(tDiffuse, clamp(at + ivec2(x, y), ivec2(0), end), 0).rgb;
            if (sound(beside)) sum += vec4(beside, 1.);
          }
          color = vec4(sum.rgb / max(sum.a, 1.), 1.);
        }
        gl_FragColor = color;
      }`,
    depthTest: false,
    depthWrite: false,
  });
  private quad = new FullScreenQuad(this.copyMat);
  /**
   * Diisi saat peta baru dibuka: bingkai berikutnya tidak digambar. `look` = lewati saja, `shader` = minta kartu grafis
   * menyiapkan semua shader yang akan dipakai, bersamaan dan tanpa membekukan layar.
   */
  hold: { want: 'look' | 'shader'; done: () => void } | null = null;
  constructor(
    private scene: THREE.Scene,
    camera: THREE.Camera,
    readonly target: THREE.WebGLRenderTarget
  ) {
    super();
    this.camera = camera;
    this.needsSwap = true;
  }
  /** Bingkai yang ditahan (`hold`). true = tidak ada yang digambar di bingkai ini. */
  held(renderer: THREE.WebGLRenderer) {
    if (!this.hold) return false;
    const { want, done } = this.hold;
    this.hold = null;
    if (want === 'look') done();
    else {
      renderer.setRenderTarget(this.target);
      this.scene.onBeforeRender(renderer, this.scene, this.camera, this.target as never, null as never, null as never);
      void renderer.compileAsync(this.scene, this.camera).then(done, done);
      renderer.setRenderTarget(null);
    }
    return true;
  }
  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget) {
    const prevAuto = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
    renderer.autoClear = prevAuto;
    this.copyMat.uniforms.tDiffuse.value = this.target.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
}

/**
 * Monitor kecil kamera film. Digambar ke buffernya sendiri dengan shader yang sama dengan gambar utama, lalu ditempel ke
 * layar. Isinya tidak perlu diperbarui di setiap bingkai.
 */
export class Monitor {
  private buffer = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
  private quad = new FullScreenQuad(new THREE.MeshBasicMaterial({ map: this.buffer.texture, depthTest: false, depthWrite: false }));
  private age = Infinity;

  /** `every` = sekali per berapa bingkai isinya digambar ulang. `draw` menggambar ke buffer yang sedang terpasang. */
  show(renderer: THREE.WebGLRenderer, x: number, y: number, w: number, h: number, every: number, draw: () => void) {
    const pr = renderer.getPixelRatio(), bw = Math.round(w * pr), bh = Math.round(h * pr), auto = renderer.autoClear;
    if (this.buffer.width !== bw || this.buffer.height !== bh) {
      this.buffer.setSize(bw, bh);
      this.age = Infinity;
    }
    if (++this.age >= every) {
      this.age = 0;
      renderer.autoClear = true;
      renderer.setRenderTarget(this.buffer);
      draw();
      renderer.setRenderTarget(null);
    }
    renderer.autoClear = false;
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.setScissorTest(true);
    this.quad.render(renderer);
    renderer.setScissorTest(false);
    renderer.autoClear = auto;
  }
  dispose() {
    this.buffer.dispose();
    this.quad.dispose();
  }
}

export class PostFX {
  composer: EffectComposer;
  renderPass: SceneRenderPass;
  private sceneRT: THREE.WebGLRenderTarget;
  bokeh: DofPass;
  motion = new MotionBlurPass();
  grade: GradePass;
  output = new OutputPass();
  readonly depthTexture: THREE.DepthTexture;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, w: number, h: number) {
    this.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: this.depthTexture });
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    this.composer = new EffectComposer(renderer, rt);
    this.renderPass = new SceneRenderPass(scene, camera, this.sceneRT);
    this.bokeh = new DofPass(camera);
    this.bokeh.depthTex = this.depthTexture;
    this.bokeh.enabled = false;
    this.motion.enabled = false;
    this.grade = new GradePass(camera, this.depthTexture);
    this.grade.enabled = false;
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bokeh);
    this.composer.addPass(this.motion);
    this.composer.addPass(this.grade);
    this.composer.addPass(this.output);
  }

  setCamera(c: THREE.Camera) {
    this.renderPass.camera = c;
    this.bokeh.camera = c;
    this.grade.camera = c;
  }
  setSize(w: number, h: number, pr: number) {
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.sceneRT.setSize(Math.round(w * pr), Math.round(h * pr));
    this.grade.setSize(Math.round(w * pr), Math.round(h * pr));
  }
  /** null = tanpa pewarnaan (mode Solid / Material). */
  setLook(v: LookValues | null, frame: number) {
    this.grade.enabled = !!v;
    if (v) setGrade(this.grade.look, v, frame);
  }
  setDof(focus: number, amount: number, phys?: { fstop: number; focalMm: number; aspect: number }) {
    const u = this.bokeh.uniforms as unknown as Record<string, { value: number }>;
    u.focus.value = focus;
    if (phys && phys.fstop > 0) {
      const f = Math.max(0.008, phys.focalMm / 1000);
      const s1 = Math.max(focus, f + 0.05);
      const cocFrame = (f * f) / (phys.fstop * (s1 - f)) / 0.024;
      const k = (1.25 * cocFrame) / Math.max(0.2, phys.aspect);
      this.bokeh.enabled = k > 0.00025;
      if (u.physical) u.physical.value = 1;
      u.aperture.value = k;
      u.maxblur.value = 0.03;
      return;
    }
    const on = amount > 0.005;
    this.bokeh.enabled = on;
    if (u.physical) u.physical.value = 0;
    u.aperture.value = amount * 0.0002;
    u.maxblur.value = 0.025;
  }
  setMotion(strength01: number) {
    const on = strength01 > 0.002;
    if (on && !this.motion.enabled) this.motion.fresh = true;
    this.motion.enabled = on;
    this.motion.strength = strength01 * 0.93;
  }
  render(dt: number) {
    // Bingkai yang ditahan dilewati seluruhnya. Lintasan sesudahnya membaca kedalaman gambar yang belum ada, dan ukuran
    // lamanya tertinggal di kartu grafis: viewport lalu hitam sampai jendelanya diubah ukurannya.
    if (!this.renderPass.held(this.composer.renderer)) this.composer.render(dt);
  }
}
