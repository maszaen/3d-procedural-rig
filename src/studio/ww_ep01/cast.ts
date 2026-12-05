/**
 * cast.ts — Registri pemeran & kuda Wild West Episode 1.
 *
 * Satu sumber identitas untuk SEMUA scene: id, look, nama, dan warna kuda selalu sama, sehingga setiap scene
 * memakai "objek yang sama". Tiap scene mengekspor `END_STATE`-nya; scene berikutnya memulai pemeran tepat dari
 * posisi itu (kontinuitas), jadi perbedaan antar-scene hanyalah kamera & aksi lanjutan.
 */
import type { HorseCoatId } from '../../sim/horseModel';
import type { Expression } from '../../sim/face';
import type { Gesture } from '../cast';
import type { SceneBuilder } from '../filmKit';

export const EP01_CAST = {
  nora: { character: 'clara', name: 'Nora Vale' },
  toby: { character: 'billy', name: 'Toby' },
  hank: { character: 'eli', name: 'Hank Dorsey' },
  mara: { character: 'mara', name: 'Mara Quinn' },
  doc: { character: 'doc', name: 'Doc' },
  silas: { character: 'silas', name: 'Silas Kane' },
  jack: { character: 'jack', name: 'Jack' },
  rider: { character: 'moe', name: 'Penunggang Geng' },
  rider2: { character: 'hank', name: 'Penunggang Geng 2' },
  guard: { character: 'cole', name: 'Penjaga Benteng' },
  walt: { character: 'walt', name: 'Walt Vale' },
} as const;
export type CastId = keyof typeof EP01_CAST;

export const EP01_HORSES = {
  noraH: { coat: 'chestnut', name: 'Kuda Nora' },
  jackH: { coat: 'bay', name: 'Kuda Jack' },
  riderH: { coat: 'buckskin', name: 'Kuda Penunggang' },
  rider2H: { coat: 'dappleGray', name: 'Kuda Penunggang 2' },
  maraH: { coat: 'grulla', name: 'Kuda Mara' },
  tobyH: { coat: 'palomino', name: 'Kuda Toby' },
  hankH: { coat: 'blueRoan', name: 'Kuda Hank' },
  // kuda-kuda penghuni kandang peternakan (STABLES), di biliknya masing-masing
  dustyH: { coat: 'pintoTobiano', name: 'Dusty' },
  belleH: { coat: 'cremello', name: 'Belle' },
  rangerH: { coat: 'appaloosaLeopard', name: 'Ranger' },
  rosieH: { coat: 'strawberryRoan', name: 'Rosie' },
} as const satisfies Record<string, { coat: HorseCoatId; name: string }>;
export type HorseId = keyof typeof EP01_HORSES;

/** Kuda kandang di bilik lumbung peternakan (−126, −2; pintu menghadap timur), badan menyamping sejajar lorong. */
export const BARN_STALL_HORSES: Array<[HorseId, CastState]> = [
  // menyamping (badan sejajar lorong) di tengah bilik: aman dari palung (sisi luar) & pintu setengah (sisi lorong)
  ['dustyH', { x: -128.75, z: 1.2, heading: 90 }],
  ['belleH', { x: -132.45, z: 1.2, heading: -90 }],
  ['rangerH', { x: -128.75, z: -5.2, heading: -90 }],
  ['rosieH', { x: -132.45, z: -5.2, heading: 90 }],
];

/** Posisi/arah pemeran pada akhir sebuah scene (titik mulai scene berikutnya). */
export interface CastState {
  x: number;
  z: number;
  heading: number;
  y?: number;
  pose?: Gesture;
  expression?: Expression;
}
export type SceneEndState = { actors: Partial<Record<CastId, CastState>>; horses: Partial<Record<HorseId, CastState & { rider?: CastId }>> };

/** Pasang pemeran dari registri. */
export function cast(b: SceneBuilder, id: CastId, st: CastState) {
  const c = EP01_CAST[id];
  b.actor(id, c.character, c.name, st.x, st.z, st.heading, st.pose ?? 'idle', st.expression ?? 'neutral', 0, st.y);
}
/** Pasang kuda dari registri (opsional langsung ditunggangi). */
export function horse(b: SceneBuilder, id: HorseId, st: CastState, rider?: CastId) {
  const h = EP01_HORSES[id];
  b.horse(id, h.name, h.coat, st.x, st.z, st.heading, rider);
}
/** Pasang seluruh pemeran & kuda persis seperti akhir scene sebelumnya. */
export function continueFrom(b: SceneBuilder, prev: SceneEndState) {
  for (const [id, st] of Object.entries(prev.actors)) if (st) cast(b, id as CastId, st);
  for (const [id, st] of Object.entries(prev.horses)) if (st) horse(b, id as HorseId, st, st.rider);
}
