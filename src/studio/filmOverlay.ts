/**
 * filmOverlay.ts — Sistem Motion 2D / 2.5D & Layer Overlay Timeline Rigmo Max.
 *
 * Mendukung dua mekanisme yang bekerja berdampingan:
 *   1. `MotionClip2D` pada Timeline (`p.cinematography.motionClips`):
 *      - Klip `mode === 'full2d'` mematikan render 3D sepenuhnya (`hide3D: true` → nol beban GPU 3D!) dan menjeda
 *        jam simulasi peta 3D (`threeDFrameAt`) selama durasi klip, sehingga klip 2D/2.5D bebas di-append di akhir
 *        atau di-insert (ripple-shift) di tengah timeline tanpa merusak sinkronisasi kamera & animasi 3D.
 *      - Klip `mode === 'overlay3d'` merender HUD / motion grafis / label pelacak titik 3D transparan di atas 3D.
 *   2. `registerOverlay(projectId, draw)`: fungsi gambar latar proyek (mis. HUD otomatis sepanjang 3D), menerima
 *      waktu `t` = detik simulasi 3D efektif (`threeDSec`).
 */
import * as THREE from 'three';
import type { MotionClip2D, MotionClipMode, RigmoProject } from './rigmoFormat';

export interface OverlayResult {
  hide3D?: boolean;
  /** Warna latar saat hide3D (default hitam). */
  clear?: number;
}
/** Proyeksi titik dunia → piksel kanvas overlay (null bila di belakang kamera). */
export type OverlayProject = (v: THREE.Vector3) => { x: number; y: number } | null;
export type OverlayDraw = (g: CanvasRenderingContext2D, w: number, h: number, t: number, proj: OverlayProject) => OverlayResult | void;

/* ═══════════════════════ 1. Registry Overlay Proyek ═══════════════════════ */
const registry = new Map<string, OverlayDraw>();
export function registerOverlay(projectId: string, draw: OverlayDraw) {
  registry.set(projectId, draw);
}
export function overlayFor(projectId: string): OverlayDraw | undefined {
  return registry.get(projectId);
}

/* ═══════════════════════ 2. Registry Template Klip Motion 2D / 2.5D Timeline ═══════════════════════ */
export interface MotionSceneEnv {
  g: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** skala piksel relatif tinggi referensi 1920 px */
  u: number;
  /** progres klip ternormalisasi 0..1 */
  progress: number;
  /** detik lokal sejak `clip.f0` */
  localSec: number;
  /** durasi klip dalam detik */
  durSec: number;
  /** detik simulasi 3D efektif saat ini */
  threeDSec: number;
  /** proyeksi titik 3D dunia ke kanvas 2D */
  proj: OverlayProject;
  mode: MotionClipMode;
  clip: MotionClip2D;
}

export interface MotionSceneSpec {
  id: string;
  label: string;
  defaultMode: MotionClipMode;
  defaultSec: number;
  color: string;
  clear?: number;
  draw: (env: MotionSceneEnv) => OverlayResult | void;
}

const motionScenes = new Map<string, MotionSceneSpec>();
export function registerMotionScene(spec: MotionSceneSpec) {
  motionScenes.set(spec.id, spec);
}
export function getMotionScene(id: string): MotionSceneSpec | undefined {
  return motionScenes.get(id);
}
export function listMotionScenes(): MotionSceneSpec[] {
  return [...motionScenes.values()];
}

/**
 * Hitung frame simulasi 3D efektif pada `filmFrame`:
 * Selama klip `full2d` aktif, render 3D dimatikan dan waktu simulasi 3D dijeda agar klip `full2d`
 * yang disisipkan (ripple-shift) atau di-append di timeline tidak pernah menggeser sinkronisasi adegan 3D.
 */
export function threeDFrameAt(clips: readonly MotionClip2D[] | undefined, filmFrame: number): number {
  if (!clips || clips.length === 0 || filmFrame <= 0) return Math.max(0, filmFrame);
  const fulls = clips
    .filter((c) => c.mode === 'full2d' && c.f1 > c.f0 && c.f0 < filmFrame)
    .map((c) => [Math.max(0, c.f0), Math.min(filmFrame, c.f1)] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  if (fulls.length === 0) return filmFrame;
  let paused = 0;
  let curA = fulls[0][0];
  let curB = fulls[0][1];
  for (let i = 1; i < fulls.length; i++) {
    const [a, b] = fulls[i];
    if (a <= curB) curB = Math.max(curB, b);
    else {
      paused += curB - curA;
      curA = a;
      curB = b;
    }
  }
  paused += curB - curA;
  return Math.max(0, filmFrame - paused);
}

/** Apakah frame saat ini berada di dalam segmen `full2d` (3D tidak dirender). */
export function activeFull2DClipAt(clips: readonly MotionClip2D[] | undefined, filmFrame: number): MotionClip2D | null {
  if (!clips) return null;
  for (let i = clips.length - 1; i >= 0; i--) {
    const c = clips[i];
    if (c.mode === 'full2d' && filmFrame >= c.f0 && filmFrame < c.f1) return c;
  }
  return null;
}

/**
 * Gabungkan base overlay proyek + seluruh `MotionClip2D` aktif pada `filmFrame` menjadi satu `OverlayDraw` siap komposit.
 */
export function resolveTimelineOverlay(project: RigmoProject, filmFrame: number): { draw: OverlayDraw; threeDSec: number } | null {
  const fps = project.fps || 24;
  const clips = project.cinematography.motionClips ?? [];
  const threeDFrame = threeDFrameAt(clips, filmFrame);
  const threeDSec = threeDFrame / fps;
  const baseDraw = registry.get(project.id);
  const activeClips = clips.filter((c) => filmFrame >= c.f0 && filmFrame < c.f1 && motionScenes.has(c.sceneId));

  if (!baseDraw && activeClips.length === 0) return null;

  const fullClip = activeClips.find((c) => c.mode === 'full2d');
  const draw: OverlayDraw = (g, w, h, _t, proj) => {
    const u = h / 1920;
    // Bila ada klip `full2d` aktif, hanya render klip `full2d` (+ klip overlay di atasnya), LEWATI render 3D sepenuhnya!
    if (fullClip) {
      const spec = motionScenes.get(fullClip.sceneId)!;
      const durF = Math.max(1, fullClip.f1 - fullClip.f0);
      const localF = Math.max(0, filmFrame - fullClip.f0);
      const res = spec.draw({
        g,
        w,
        h,
        u,
        progress: Math.min(1, localF / durF),
        localSec: localF / fps,
        durSec: durF / fps,
        threeDSec,
        proj,
        mode: 'full2d',
        clip: fullClip,
      });
      // Render klip overlay tambahan yang kebetulan ditumpuk di atas rentang yang sama
      for (const oc of activeClips) {
        if (oc === fullClip || oc.mode !== 'overlay3d') continue;
        const oSpec = motionScenes.get(oc.sceneId);
        if (!oSpec) continue;
        const oDur = Math.max(1, oc.f1 - oc.f0);
        const oLoc = Math.max(0, filmFrame - oc.f0);
        oSpec.draw({
          g,
          w,
          h,
          u,
          progress: Math.min(1, oLoc / oDur),
          localSec: oLoc / fps,
          durSec: oDur / fps,
          threeDSec,
          proj,
          mode: 'overlay3d',
          clip: oc,
        });
      }
      return { hide3D: true, clear: res?.clear ?? spec.clear ?? 0x0a1220 };
    }

    // Mode 3D aktif: jalankan base overlay proyek (dengan `threeDSec`) lalu klip `overlay3d` aktif di atasnya
    let out: OverlayResult | undefined;
    if (baseDraw) {
      const r = baseDraw(g, w, h, threeDSec, proj);
      if (r) out = r;
    }
    for (const oc of activeClips) {
      const oSpec = motionScenes.get(oc.sceneId);
      if (!oSpec) continue;
      const oDur = Math.max(1, oc.f1 - oc.f0);
      const oLoc = Math.max(0, filmFrame - oc.f0);
      const r = oSpec.draw({
        g,
        w,
        h,
        u,
        progress: Math.min(1, oLoc / oDur),
        localSec: oLoc / fps,
        durSec: oDur / fps,
        threeDSec,
        proj,
        mode: oc.mode,
        clip: oc,
      });
      if (r?.hide3D) out = r;
    }
    return out;
  };

  return { draw, threeDSec };
}

/** Menggambar overlay ke tekstur dan menempelkannya penuh di viewport aktif. */
export class OverlayCompositor {
  private canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  private tex = new THREE.CanvasTexture(this.canvas);
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: THREE.MeshBasicMaterial;

  constructor() {
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.generateMipmaps = false;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    q.frustumCulled = false;
    this.scene.add(q);
  }

  private pv = new THREE.Vector3();
  draw(draw: OverlayDraw, w: number, h: number, t: number, cam: THREE.Camera): OverlayResult {
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.tex.dispose();
      this.tex = new THREE.CanvasTexture(this.canvas);
      this.tex.colorSpace = THREE.SRGBColorSpace;
      this.tex.minFilter = THREE.LinearFilter;
      this.tex.generateMipmaps = false;
      this.mat.map = this.tex;
      this.mat.needsUpdate = true;
    }
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.clearRect(0, 0, w, h);
    cam.updateMatrixWorld();
    const proj: OverlayProject = (v) => {
      this.pv.copy(v).project(cam);
      if (this.pv.z > 1 || this.pv.z < -1) return null;
      return { x: ((this.pv.x + 1) / 2) * w, y: ((1 - this.pv.y) / 2) * h };
    };
    return draw(this.g, w, h, t, proj) ?? {};
  }

  composite(renderer: THREE.WebGLRenderer) {
    this.tex.needsUpdate = true;
    const prev = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.cam);
    renderer.autoClear = prev;
  }

  dispose() {
    this.tex.dispose();
    this.mat.dispose();
  }
}
