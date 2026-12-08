/**
 * filmAnimators.ts — Registry animasi objek peta yang digerakkan WAKTU FILM (deterministik, aman di-scrub).
 * Peta mendaftarkan fungsi saat dibangun dan melepasnya saat dispose; stage memanggil semua tiap frame.
 */
export type FilmAnimator = (filmSec: number) => void;

export const filmAnimators = new Set<FilmAnimator>();

export function runFilmAnimators(filmSec: number) {
  for (const f of filmAnimators) f(filmSec);
}

/**
 * Visibilitas aktor panggung per proyek film: `(actorId, filmSec) => boolean` (false = disembunyikan).
 * Dipakai untuk kru yang sudah naik kendaraan (diwakili operator kabin) atau yang belum masuk adegan.
 */
export type ActorVisibility = (actorId: string, filmSec: number) => boolean;
export const actorVisibility = new Map<string, ActorVisibility>();
