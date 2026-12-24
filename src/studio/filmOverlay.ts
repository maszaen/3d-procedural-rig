/**
 * Grafis 2D di atas film.
 *  - Klip di timeline (`cinematography.motionClips`): isinya data, bentuknya dari contoh terdaftar (src/graphics/clips.ts).
 *    `overlay3d` digambar di atas gambar 3D. `full2d` menggantikannya: 3D tidak dirender dan jam dunianya dijeda, jadi
 *    klip bisa disisipkan di tengah tanpa menggeser gerak dan kamera.
 *  - `registerOverlay(idScene, gambar)`: grafis khusus satu scene yang ditulis sebagai kode.
 */
import * as THREE from 'three';
import { projector, type View, type ViewPose } from '../graphics/follow';
import { fadeIn, Pen } from '../graphics/pen';
import type { MotionClip2D, MotionClipMode, RigmoProject } from './rigmoFormat';
import type { V3 } from './scene';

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

type FieldValue = string | number;
/** Satu isian klip. Panel Grafis dan nilai awalnya dibuat dari sini. */
export type ClipField = { id: string; label: string; hint?: string } & (
  | { kind: 'text'; base: string }
  | { kind: 'number'; base: number; min: number; max: number; step: number; unit?: string }
  | { kind: 'color'; base: string }
  | { kind: 'choice'; base: string; options: Array<{ id: string; label: string }> }
  /** Benda atau pemeran di dunia. Tersimpan sebagai `id` dan `id` + `Bagian`. */
  | { kind: 'spot'; base: string }
);

export interface MotionSceneEnv {
  /** Pena dengan gaya grafis Rigmo. `pen.g` = kanvasnya. */
  pen: Pen;
  /** Isian klip, sudah dilengkapi nilai awal. */
  data: Record<string, FieldValue>;
  /** 0 sampai 1 sepanjang klip. */
  progress: number;
  /** Detik sejak klip mulai, dan panjang klip. */
  t: number;
  dur: number;
  /** Redup masuk dan keluar, 0 sampai 1. */
  fade: number;
  scene: RigmoProject;
  /** Detik scene. */
  filmSec: number;
  /** Titik dunia ke piksel. */
  proj: OverlayProject;
  /** Klip bersambung yang digambar sebagai satu grafis (lihat `chain`), urut waktu, dan klip mana yang sedang berjalan. */
  run: Array<{ f0: number; f1: number; data: Record<string, FieldValue> }>;
  step: number;
  /** Detik sejak rangkaiannya mulai, dan sisa waktunya. */
  since: number;
  left: number;
  /** Frame scene, dan pandangan kamera film pada frame mana pun. */
  frame: number;
  view: (frame: number) => View;
  /** Letak benda atau pemeran, meter. */
  spot(who: string, part: string): V3 | null;
}

export interface MotionSceneSpec {
  id: string;
  label: string;
  about: string;
  mode: MotionClipMode;
  sec: number;
  fields: ClipField[];
  /** Klip berurutan tanpa jeda dengan isian ini yang sama menjadi satu grafis: tidak meredup di sambungannya. */
  chain?: string;
  draw(env: MotionSceneEnv): void;
}

const motionScenes = new Map<string, MotionSceneSpec>();
export function registerMotionScene(spec: MotionSceneSpec) {
  motionScenes.set(spec.id, spec);
}
export const getMotionScene = (id: string) => motionScenes.get(id);
export const listMotionScenes = () => [...motionScenes.values()];
export const clipData = (spec: MotionSceneSpec, clip: MotionClip2D): Record<string, FieldValue> => ({ ...Object.fromEntries(spec.fields.map((f) => [f.id, f.base])), ...clip.data });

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

/** Klip yang menyambung dengan `clip`, termasuk dirinya, urut waktu. */
function runOf(clips: readonly MotionClip2D[], clip: MotionClip2D, spec: MotionSceneSpec): MotionClip2D[] {
  const key = spec.chain, run = [clip];
  if (!key) return run;
  const kin = clips.filter((c) => c !== clip && c.sceneId === clip.sceneId && clipData(spec, c)[key] === clipData(spec, clip)[key]);
  const next = (ok: (c: MotionClip2D) => boolean) => kin.find((c) => !run.includes(c) && ok(c));
  for (let c; (c = next((k) => k.f0 < run[0].f0 && k.f1 >= run[0].f0 - 1)); ) run.unshift(c);
  for (let c; (c = next((k) => k.f0 > run[run.length - 1].f0 && k.f0 <= run[run.length - 1].f1 + 1)); ) run.push(c);
  return run;
}

/** Semua grafis yang tampil pada satu frame, siap digambar. `cameraAt` = kamera film pada frame lain, untuk grafis yang mengikuti titik. */
export function resolveTimelineOverlay(scene: RigmoProject, filmFrame: number, spot: MotionSceneEnv['spot'], cameraAt?: (frame: number) => ViewPose): { draw: OverlayDraw; threeDSec: number } | null {
  const fps = scene.fps || 24, clips = scene.cinematography.motionClips ?? [], base = registry.get(scene.id);
  const threeDSec = threeDFrameAt(clips, filmFrame) / fps;
  const on = clips.filter((c) => filmFrame >= c.f0 && filmFrame < c.f1 && motionScenes.has(c.sceneId));
  if (!base && !on.length) return null;
  const full = on.find((c) => c.mode === 'full2d');
  return {
    threeDSec,
    draw(g, w, h, _t, proj) {
      const out: OverlayResult = full ? { hide3D: true } : base?.(g, w, h, threeDSec, proj) ?? {};
      for (const clip of full ? [full, ...on.filter((c) => c.mode !== 'full2d')] : on) {
        const spec = motionScenes.get(clip.sceneId)!, t = (filmFrame - clip.f0) / fps, dur = Math.max(1, clip.f1 - clip.f0) / fps;
        const run = runOf(clips, clip, spec), step = run.indexOf(clip), since = (filmFrame - run[0].f0) / fps, end = run[run.length - 1].f1;
        // Yang menemani sampai frame terakhir scene tidak menutup.
        const left = spec.chain && end >= scene.duration ? Infinity : (end - filmFrame) / fps;
        // Sambungan yang bertumpuk: klip berikutnya sudah mengambil alih.
        if (run[step + 1] && run[step + 1].f0 <= filmFrame) continue;
        const fade = fadeIn(since, since + left);
        const views = new Map<number, View>();
        const view = (frame: number) => {
          let v = views.get(frame);
          if (!v) views.set(frame, (v = cameraAt ? projector(cameraAt(frame), w, h) : (p) => proj(new THREE.Vector3(p[0], p[1], p[2])) ?? { x: w / 2, y: h * 9 }));
          return v;
        };
        g.save();
        // Layar penuh menutup gambar sejak bingkai pertama. Isinya yang meredup.
        g.globalAlpha = clip.mode === 'full2d' ? 1 : fade;
        spec.draw({ pen: new Pen(g, w, h), data: clipData(spec, clip), progress: Math.min(1, t / dur), t, dur, fade, scene, filmSec: filmFrame / fps, proj, spot, run: run.map((c) => ({ f0: c.f0, f1: c.f1, data: clipData(spec, c) })), step, since, left, frame: filmFrame, view });
        g.restore();
      }
      return out;
    },
  };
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
