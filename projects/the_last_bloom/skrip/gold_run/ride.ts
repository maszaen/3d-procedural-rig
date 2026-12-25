/** Rencana lari Ranger: menunggu di jembatan Redrock, mengejar kereta, berlari sendiri di samping gerbong, lalu mengerem di
 *  mulut terowongan. Direkam `bake.ts` dengan fisika Playtest, hasilnya ride.json. */
import { chasePace, type RidePlan } from 'rigmo/sim/rideTake';
import { ABREAST, BACK, END, FPS, GO, LEAP, V, beside, carS, ease } from './marks';

const START = { x: 156, z: 23 };
const ARC = { x: 118.4, z: -3, r: 26 };

/** Jarak kuda dari rel. Mula-mula di antara rel simpang dan tiang telegraf, lalu merapat setelah wesel. */
export const laneOut = (s: number, t: number) => {
  const chase = 7.2 - 4.4 * ease(84, 132, s);
  const alone = 0.55 * ease(LEAP + 0.8, LEAP + 4, t) * (1 - ease(BACK - 4.6, BACK - 1.7, t));
  return chase + alone;
};
/** Posisi pelana terhadap tengah gerbong emas (+ = ke arah lokomotif). */
export const laneRel = (t: number) =>
  0.45 - 1.6 * ease(LEAP + 1, LEAP + 5, t) + 1.6 * ease(BACK - 5, BACK - 1.8, t);

const straight = START.x - ARC.x;
const arcLen = (ARC.r * Math.PI) / 2;
const join = 28 - ARC.z; // s rel di ujung lengkung
/** Jarak tempuh dari titik tunggu sampai sejajar gerbong emas pada ABREAST. */
const meet = straight + arcLen + (carS(ABREAST) + laneRel(ABREAST) - join);

function route(d: number, t: number) {
  if (d < straight) return { x: START.x - d, z: START.z };
  if (d < straight + arcLen) {
    const a = (d - straight) / ARC.r;
    return { x: ARC.x - ARC.r * Math.sin(a), z: ARC.z + ARC.r * Math.cos(a) };
  }
  const s = join + d - straight - arcLen;
  return beside(s, laneOut(s, t));
}

/** Laju kejar: tepat sejajar gerbong emas pada ABREAST, lalu mengikuti laju kereta. */
const pace = chasePace({ go: GO, at: ABREAST, distance: meet, join: V, range: [9, 17] });
/** Jarak tempuh yang dituju pada detik t. */
export const progress = (t: number) => (t < ABREAST ? pace(t) : straight + arcLen + carS(t) + laneRel(t) - join);

export const RIDE: RidePlan = { fps: FPS, start: { ...START, y: 3.2, heading: -Math.PI / 2 }, route, progress, go: GO, stop: BACK + 0.92, end: END };
