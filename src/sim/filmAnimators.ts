/**
 * filmAnimators.ts — Registry animasi objek peta yang digerakkan WAKTU FILM (deterministik, aman di-scrub).
 * Peta mendaftarkan fungsi saat dibangun dan melepasnya saat dispose; stage memanggil semua tiap frame.
 */
import type * as THREE from 'three';

export type FilmAnimator = (filmSec: number, projectId?: string) => void;

export const filmAnimators = new Set<FilmAnimator>();

export function runFilmAnimators(filmSec: number, projectId?: string) {
  for (const f of filmAnimators) f(filmSec, projectId);
}

/**
 * Override clip kamera film (null = bawaan 0.1 / 3800). Diisi animator peta yang butuh close-up ekstrem
 * (np01: kamera menembus kulit kepala → near beberapa mm) dan WAJIB dikembalikan ke null saat proyek lain / dispose.
 */
export const filmCameraClip: {
  near: number | null;
  far: number | null;
  /** clip dinamis dari posisi mata kamera (dipakai untuk zoom lintas skala); juga menerima posisi mata terakhir */
  auto?: ((eye: THREE.Vector3) => { near: number; far: number }) | null;
} = { near: null, far: null, auto: null };

/** Hook pra-render untuk render-to-texture 3D langsung (mis. layar TV Micro-LED Showroom). */
export type PreRenderHook = (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => void;
export const preRenderHooks = new Set<PreRenderHook>();

export function runPreRenderHooks(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  for (const h of preRenderHooks) h(renderer, scene);
}

/**
 * Visibilitas aktor panggung per proyek film: `(actorId, filmSec) => boolean` (false = disembunyikan).
 * Dipakai untuk kru yang sudah naik kendaraan (diwakili operator kabin) atau yang belum masuk adegan.
 */
export type ActorVisibility = (actorId: string, filmSec: number) => boolean;
export const actorVisibility = new Map<string, ActorVisibility>();
