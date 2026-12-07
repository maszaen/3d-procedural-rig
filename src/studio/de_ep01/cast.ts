/**
 * cast.ts — Registri pemeran & kuda series DEAD EYE (Episode 1).
 * Empat tokoh utama memakai look khusus (`de_*` di studio/cast.ts + Wardrobe di models.ts); figuran memakai look umum.
 */
import type { HorseCoatId } from '../../sim/horseModel';
import type { Expression } from '../../sim/face';
import type { Gesture } from '../cast';
import type { SceneBuilder } from '../filmKit';

export const DE_CAST = {
  cole: { character: 'de_cole', name: 'Cole' },
  benny: { character: 'de_benny', name: 'Benny' },
  abe: { character: 'de_abe', name: 'Abe' },
  walt: { character: 'de_walt', name: 'Walt' },
  // figuran Port Belle Rive & jalan gurun
  gentA: { character: 'doc', name: 'Tuan berjas' },
  gentB: { character: 'vance', name: 'Tuan bertopi tinggi' },
  mom: { character: 'rosa', name: 'Ibu' },
  kid: { character: 'billy', name: 'Anak' },
  keeper: { character: 'moe', name: 'Pemilik toko' },
  riderIn: { character: 'hank', name: 'Pengelana' },
  riderOut: { character: 'eli', name: 'Kurir' },
  oldTimer: { character: 'abe', name: 'Penambang tua' },
  walkerA: { character: 'mara', name: 'Perempuan berjas' },
  walkerB: { character: 'clara', name: 'Gadis peternak' },
} as const;
export type DeCastId = keyof typeof DE_CAST;

export const DE_HORSES = {
  coleH: { coat: 'bay', name: 'Kuda Cole' },
  bennyH: { coat: 'palomino', name: 'Kuda Benny' },
  abeH: { coat: 'blueRoan', name: 'Kuda Abe' },
  waltH: { coat: 'dappleGray', name: 'Kuda Walt' },
  riderInH: { coat: 'chestnut', name: 'Kuda pengelana' },
  riderOutH: { coat: 'buckskin', name: 'Kuda kurir' },
  oldTimerH: { coat: 'grulla', name: 'Kuda penambang' },
} as const satisfies Record<string, { coat: HorseCoatId; name: string }>;
export type DeHorseId = keyof typeof DE_HORSES;

export interface DeState {
  x: number;
  z: number;
  heading: number;
  y?: number;
  pose?: Gesture;
  expression?: Expression;
}

export function deCast(b: SceneBuilder, id: DeCastId, st: DeState) {
  const c = DE_CAST[id];
  b.actor(id, c.character, c.name, st.x, st.z, st.heading, st.pose ?? 'idle', st.expression ?? 'neutral', 0, st.y);
}
export function deHorse(b: SceneBuilder, id: DeHorseId, st: DeState, rider?: DeCastId) {
  const h = DE_HORSES[id];
  b.horse(id, h.name, h.coat, st.x, st.z, st.heading, rider);
}
