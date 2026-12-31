/** Semalam · kamar Bunga: pintu, selimut yang bernapas, lampu, tungku, dan bunga terakhir yang kelopaknya gugur satu (`HomeSet` di mesinnya). */
import { HomeSet, MATTRESS } from 'rigmo/studio/acting/homeSet';
import { bunga, ROOM_AT, stage } from './panggung';

export const home = new HomeSet(stage, { at: ROOM_AT, sleeper: bunga });
export { MATTRESS };
export const { cover, wilt, draught, gust, fall, onQuilt } = home, homeDoor = home.door, LAND = home.land, bed = home.bed, FLOWER = home.flower, EMPTY = home.empty;
/** Muka Bunga di bantal: mulutnya, dan dahinya, ruang set. */
export const mouthOf = (t: number) => stage.inSet(bunga.part('head', t, [0, -0.075, 0.172])), browOf = (t: number) => stage.inSet(bunga.part('head', t, [0.02, 0.09, 0.15]));
