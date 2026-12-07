/**
 * filmOverlay.ts — Layer 2D motion (overlay) di atas render 3D.
 * Konten mendaftarkan fungsi gambar per projectId. Fungsi menggambar ke Canvas2D seukuran frame film dan boleh
 * mengembalikan { hide3D: true } → engine TIDAK merender 3D pada frame itu (mode 2D murni, ringan).
 * Hasilnya digabung ke kanvas WebGL sebelum frame ditangkap renderer film → ikut masuk video.
 */
import * as THREE from 'three';

export interface OverlayResult {
  hide3D?: boolean;
  /** Warna latar saat hide3D (default hitam). */
  clear?: number;
}
/** Proyeksi titik dunia → piksel kanvas overlay (null bila di belakang kamera). */
export type OverlayProject = (v: THREE.Vector3) => { x: number; y: number } | null;
export type OverlayDraw = (g: CanvasRenderingContext2D, w: number, h: number, t: number, proj: OverlayProject) => OverlayResult | void;

const registry = new Map<string, OverlayDraw>();
export function registerOverlay(projectId: string, draw: OverlayDraw) {
  registry.set(projectId, draw);
}
export function overlayFor(projectId: string): OverlayDraw | undefined {
  return registry.get(projectId);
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

  /** Tahap 1: gambar ke kanvas 2D (sebelum render 3D) → tahu apakah 3D perlu dirender. */
  private pv = new THREE.Vector3();
  draw(draw: OverlayDraw, w: number, h: number, t: number, cam: THREE.Camera): OverlayResult {
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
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

  /** Tahap 2: tempel ke kanvas WebGL (sesudah render 3D). */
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
