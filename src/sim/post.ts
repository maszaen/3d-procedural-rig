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
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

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

export class PostFX {
  composer: EffectComposer;
  renderPass: RenderPass;
  bokeh: BokehPass;
  motion = new MotionBlurPass();
  output = new OutputPass();

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, w: number, h: number) {
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, rt);
    this.renderPass = new RenderPass(scene, camera);
    this.bokeh = new BokehPass(scene, camera, { focus: 15, aperture: 0, maxblur: 0.02 });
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
  setDof(focus: number, amount: number) {
    // aperture (1/m): blur ∝ aperture·|jarak − fokus|, dibatasi maxblur
    const on = amount > 0.5;
    this.bokeh.enabled = on;
    const u = this.bokeh.uniforms as Record<string, { value: number }>;
    u.focus.value = focus;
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
