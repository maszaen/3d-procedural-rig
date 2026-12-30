/** Semalam · jalan pelarian Jack: dari pintu gudang, lewat gang yang tadi, gerbang, dan ngarai, sampai ke tengah jembatan. Satu lari utuh. */
import { DECK } from './panggung';

export const HALT = { x: -53.4, z: DECK.z };
/** Tinggi pijakan dari jalan ke lantai jembatan di ujung timurnya: selangkah saja. */
export const slope = (x: number) => DECK.y * Math.min(1, Math.max(0, (DECK.east + 1.2 - x) / 1.2));
/** Laju larinya dan sekencang apa ia berani membelok, meter per detik (kuadrat). */
export const FAST = 9, CORNER = 7;
/** Keluar pintu lurus ke arah prajurit itu, lalu membelok ke kiri begitu ia terdorong. */
const HOME = [[3.75, 1.45], [5.25, 1.7], [5.2, 2.9], [4.15, 4.3], [2.9, 5.5], [1.0, 6.5], [-2.4, 7.2], [-5.0, 8.7], [-6.2, 11.6], [-6.4, 15.6], [-6.2, 20.4]] as Array<[number, number]>;
export const ESCAPE: Array<[number, number]> = [...HOME, [-5.0, 24.4], [-1.9, 27.3], [3.4, 28.6], [9.6, 28.5], [14.6, 28.6], [18.2, 30.5], [20.4, 34.4], [21.8, 39.5], [22.4, 47], [22.2, 58], [21.1, 72], [21.1, 86], [21.8, 100], [21.2, 111], [18.6, 119.2], [14, 124.4], [8.8, 126.6], [-2, 127.3], [-16, DECK.z], [-34, DECK.z + 0.1], [HALT.x, HALT.z]];
/** Titik pertama di luar gerbang. */
export const OUTSIDE = HOME.length + 6;
