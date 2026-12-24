/**
 * Set film per proyek: properti, dressing dan cahaya yang hanya ada di satu adegan.
 * RigmoStage membangunnya sekali per dunia (saat proyek dibuka di mode Animate),
 * memanggil `update` setiap frame setelah pose aktor dihitung, dan `hide` saat proyek ditinggalkan.
 * Data adegan (posisi, waktu) tetap di file adegan; set hanya menggambar dan menggerakkan properti.
 */
import type * as THREE from 'three';
import type { Rig } from '../sim/rig';
import type { Wardrobe } from './models';
import type { StickmanView } from '../sim/view';
import type { HorseModel } from '../sim/horseModel';
import type { Train } from '../sim/train';
import type { World } from '../sim/world';

export interface FilmSetActors {
  readonly locate: import('./cameraEval').ActorLocator;
  readonly actors: ReadonlyMap<string, { view: StickmanView; rig: Rig; wardrobe?: Wardrobe }>;
  readonly horses: ReadonlyMap<string, { model: HorseModel }>;
}

export interface FilmSetWorld {
  readonly root: THREE.Group;
  readonly scene: THREE.Scene;
  readonly train?: Train;
  /** Aksi bawaan map, misalnya operator PAC di W.Pit 07 (src/sim/wPit07/film.ts). */
  readonly acts?: World['acts'];
}

export interface FilmSet {
  /** t = detik film (frame / FPS). */
  update(t: number, cast: FilmSetActors): void;
  /** Proyek lain aktif: sembunyikan properti dan kembalikan dunia ke keadaan playtest. */
  hide(): void;
}

export interface FilmSetSpec {
  /** Waktu dunia (jadwal kereta, air, dll.) untuk detik film t. Default: waktu global sesi. */
  worldTime?(t: number): number;
  build(world: FilmSetWorld): FilmSet;
}

const registry = new Map<string, FilmSetSpec>();

export function registerFilmSet(projectId: string, spec: FilmSetSpec) {
  registry.set(projectId, spec);
}

/** Skrip project lain akan dimuat, atau skrip yang sama dimuat ulang. */
export const forgetFilmSets = () => registry.clear();

export function filmSetSpec(projectId: string) {
  return registry.get(projectId);
}
