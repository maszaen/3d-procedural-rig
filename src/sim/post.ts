/**
 * post.ts — Rantai post-processing:
 *   Render (MSAA 4× + DepthTexture) → Depth-of-Field (Bokeh) → Motion Blur → Cinematic Grade (AO + Bloom + Filmic) → Output.
 *
 * Motion blur = akumulasi temporal (shutter terbuka lebih lama):
 *     out = mix( frame_baru , out_sebelumnya , k ) ,   k = S^(Δt·60)
 *
 * CinematicGradePass aktif khusus pada mode `Rendered` (bola shading paling kanan) & saat export video final:
 *   • Screen-Space Contact Ambient Occlusion (SSAO ringan dari DepthTexture tanpa render ulang geometri)
 *   • Soft HDR Sunlight Bloom (pendaran lembut highlight matahari, krom, lampu & suar)
 *   • Perspektif atmosferik kedalaman & Filmic Color Grading (kontras S-curve, vibrance alami, highlight hangat & bayangan langit sejuk)
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { mineDaylightGrade } from './wPit07/grade';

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
void main() {
  vec2 aspectcorrect = vec2(1.0, aspect);
  float radius = coc(vUv);
  vec4 col = texture2D(tColor, vUv);
  float total = 1.0;
  for (int i = 0; i < TAPS; i++) {
    vec2 o = OFFSETS[i];
    vec2 p = vUv + o * aspectcorrect * radius;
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

/**
 * CinematicGradePass — Pass visual khusus mode `Rendered` (bola paling kanan) & Final Export:
 *   1. Contact Ambient Occlusion berbasis depth buffer (mempertegas lipatan bench tambang, roda/rantai, kolong kendaraan)
 *   2. Soft HDR Sunlight Bloom (pendaran hangat cahaya matahari & pantulan logam/lampu)
 *   3. Perspektif atmosferik halus di kejauhan + Filmic Color Grading (vibrance alami, highlight matahari hangat, shadow langit biru sejuk)
 */
export class CinematicGradePass extends Pass {
  private readonly standardGrade: string;
  camera: THREE.Camera;
  depthTexture: THREE.DepthTexture;
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: Record<string, THREE.IUniform>;
  private quad: FullScreenQuad;

  constructor(camera: THREE.Camera, depthTexture: THREE.DepthTexture) {
    super();
    this.camera = camera;
    this.depthTexture = depthTexture;
    this.uniforms = {
      tColor: { value: null },
      tDepth: { value: depthTexture },
      invRes: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
      nearClip: { value: 0.1 },
      farClip: { value: 1000 },
    };
    this.material = new THREE.ShaderMaterial({
      defines: { PERSPECTIVE_CAMERA: 1 },
      uniforms: this.uniforms,
      vertexShader: VS,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <packing>
        varying vec2 vUv;
        uniform sampler2D tColor;
        uniform sampler2D tDepth;
        uniform vec2 invRes;
        uniform float nearClip;
        uniform float farClip;

        float linearDist(const in vec2 uv) {
          float raw = texture2D(tDepth, uv).x;
          #if PERSPECTIVE_CAMERA == 1
          return max(-perspectiveDepthToViewZ(raw, nearClip, farClip), 1e-3);
          #else
          return max(-orthographicDepthToViewZ(raw, nearClip, farClip), 1e-3);
          #endif
        }

        vec3 brightPass(const in vec3 c) {
          float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float knee = smoothstep(1.32, 3.15, lum);
          return c * knee;
        }

        void main() {
          vec3 col = texture2D(tColor, vUv).rgb;
          float zC = linearDist(vUv);
          bool isSky = zC >= farClip * 0.94;

          // 1) Multi-Scale Contact Ambient Occlusion (stabil di segala sudut kamera, 100% bebas kedip)
          if (!isSky) {
            float radFine = clamp(17.0 / sqrt(max(1.0, zC * 0.25)), 2.5, 12.0);
            float radBroad = radFine * 2.25;
            float maxFine = clamp(0.18 + zC * 0.024, 0.22, 2.2);
            float maxBroad = clamp(0.72 + zC * 0.072, 0.85, 7.2);
            float minBias = 0.015 + zC * 0.0016;
            const vec2 DIRS[6] = vec2[6](
              vec2( 1.000,  0.000), vec2( 0.500,  0.866), vec2(-0.500,  0.866),
              vec2(-1.000,  0.000), vec2(-0.500, -0.866), vec2( 0.500, -0.866)
            );
            float occF = 0.0;
            float occB = 0.0;
            for (int i = 0; i < 6; i++) {
              vec2 uvF = clamp(vUv + DIRS[i] * invRes * radFine, vec2(0.001), vec2(0.999));
              float dzF = zC - linearDist(uvF);
              if (dzF > minBias && dzF < maxFine) {
                occF += 1.0 - smoothstep(maxFine * 0.4, maxFine, dzF);
              }
              vec2 dirB = vec2(DIRS[i].x * 0.866 - DIRS[i].y * 0.5, DIRS[i].x * 0.5 + DIRS[i].y * 0.866);
              vec2 uvB = clamp(vUv + dirB * invRes * radBroad, vec2(0.001), vec2(0.999));
              float dzB = zC - linearDist(uvB);
              if (dzB > minBias * 2.2 && dzB < maxBroad) {
                occB += 1.0 - smoothstep(maxBroad * 0.42, maxBroad, dzB);
              }
            }
            float occ = clamp((occF * 0.60 + occB * 0.46) / 3.9, 0.0, 1.0);
            col *= mix(vec3(1.0), vec3(0.42, 0.48, 0.60), occ * 0.88);

            vec3 blurNear = 0.25 * (
              texture2D(tColor, clamp(vUv + vec2( invRes.x, 0.0) * 1.3, vec2(0.001), vec2(0.999))).rgb +
              texture2D(tColor, clamp(vUv + vec2(-invRes.x, 0.0) * 1.3, vec2(0.001), vec2(0.999))).rgb +
              texture2D(tColor, clamp(vUv + vec2(0.0,  invRes.y) * 1.3, vec2(0.001), vec2(0.999))).rgb +
              texture2D(tColor, clamp(vUv + vec2(0.0, -invRes.y) * 1.3, vec2(0.001), vec2(0.999))).rgb
            );
            col = max(vec3(0.0), col + (col - blurNear) * 0.18);
          }

          // 2) HDR Specular Bloom konstan
          vec2 aspectStep = vec2(invRes.x * 14.0, invRes.y * 14.0);
          vec3 bloom = brightPass(col) * 0.18;
          const vec2 BDIRS[8] = vec2[8](
            vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0),
            vec2(0.707, 0.707), vec2(-0.707, 0.707), vec2(-0.707, -0.707), vec2(0.707, -0.707)
          );
          for (int i = 0; i < 8; i++) {
            bloom += brightPass(texture2D(tColor, clamp(vUv + BDIRS[i] * aspectStep, vec2(0.002), vec2(0.998))).rgb) * 0.05;
            bloom += brightPass(texture2D(tColor, clamp(vUv + BDIRS[i] * aspectStep * 2.4, vec2(0.002), vec2(0.998))).rgb) * 0.025;
          }
          col += bloom * vec3(1.04, 0.98, 0.88) * 0.18;

          // 3) Perspektif atmosferik kedalaman konstan (bebas kedip saat kamera berputar)
          if (!isSky) {
            float aerial = smoothstep(190.0, 940.0, zC) * 0.19;
            col = mix(col, vec3(0.72, 0.81, 0.92), aerial);
          }

          // 4) Filmic Color Grading seimbang
          float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
          vec3 shadowTone = col * vec3(0.91, 0.96, 1.06);
          vec3 highTone = col * vec3(1.05, 1.01, 0.94);
          col = mix(shadowTone, highTone, smoothstep(0.05, 0.56, lum));
          col = pow(max(col, vec3(0.0)), vec3(1.08)) * 1.01;

          float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
          float maxC = max(col.r, max(col.g, col.b));
          float minC = min(col.r, min(col.g, col.b));
          float sat = (maxC - minC) / max(maxC, 1e-4);
          float vib = 0.25 * (1.0 - sat * 0.72);
          col = mix(vec3(l2), col, 1.0 + vib);

          vec2 dUv = (vUv - 0.5) * vec2(1.05, 1.0);
          float vig = 1.0 - dot(dUv, dUv) * 0.16;
          col *= clamp(vig, 0.86, 1.0);

          gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });
    this.standardGrade = this.material.fragmentShader;
    this.quad = new FullScreenQuad(this.material);
  }

  setMineDaylight(enabled: boolean) {
    const shader = enabled ? mineDaylightGrade : this.standardGrade;
    if (this.material.fragmentShader === shader) return;
    this.material.fragmentShader = shader;
    this.material.needsUpdate = true;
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
  private copyMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform sampler2D tDiffuse;
      void main(){ gl_FragColor = texture2D(tDiffuse,vUv); }`,
    depthTest: false,
    depthWrite: false,
  });
  private quad = new FullScreenQuad(this.copyMat);
  constructor(
    private scene: THREE.Scene,
    camera: THREE.Camera,
    readonly target: THREE.WebGLRenderTarget
  ) {
    super();
    this.camera = camera;
    this.needsSwap = true;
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

export class PostFX {
  composer: EffectComposer;
  renderPass: SceneRenderPass;
  private sceneRT: THREE.WebGLRenderTarget;
  bokeh: DofPass;
  motion = new MotionBlurPass();
  grade: CinematicGradePass;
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
    this.grade = new CinematicGradePass(camera, this.depthTexture);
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
  setCinematic(enabled: boolean, wp07Film = false) {
    this.grade.setMineDaylight(wp07Film);
    this.grade.enabled = enabled;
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
