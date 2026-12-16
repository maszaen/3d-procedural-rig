/**
 * Before the Rope · Adegan 01 · Silver Cut — tanda posisi dan ketukan waktu.
 * Satu-satunya tempat angka adegan. Koordinat dunia (meter): +x timur, −z utara. Waktu = detik film.
 * Denah: docs/before-the-rope/scene01/denah-s01.jpg · Rencana: docs/before-the-rope/scene01/Rencana-Scene-01.md
 */
import { DWELL, timetable } from '../../../sim/railway';

export const SILVER_CUT = 'btr_s01_silver_cut';
export const DURATION = 150;

/** Dek muat Silver Cut (railway.ts: walk 'deck' 6 × 18 m, tinggi 0.42). */
export const DECK = { x0: 77.2, x1: 83.2, z0: -139, z1: -121, y: 0.42 };

/** Gerbong barang berharga saat berhenti: pusat (85.2, −123.8), yaw 180°. Lokal (u, v) → dunia. */
export const CAR = { x: 85.2, z: -123.8, floor: 1.56 };
export const car = (u: number, v: number): [number, number] => [CAR.x - u, CAR.z - v];

type Spot = { x: number; z: number; h: number };
export const MARK = {
  billy: { x: 67.6, z: -134.6, h: 54 } as Spot, // memegang tiga tali, menghadap jalur ke ujung selatan dek
  bay: { x: 67.2, z: -133.0, h: 80 } as Spot, // kuda Billy (selatan Billy)
  paint: { x: 68.3, z: -135.9, h: 70 } as Spot, // kuda belang sewaan Cole (utara Billy, terdekat)
  spare: { x: 66.4, z: -136.6, h: 70 } as Spot, // kuda cadangan
  cole: { x: 68.9, z: -132.4, h: 20 } as Spot,
  coleTurn: { x: 74.0, z: -130.0, h: -126 } as Spot, // titik Cole menoleh ke Billy
  coleDeck: { x: 79.2, z: -121.7, h: 0 } as Spot, // ujung selatan dek
  coleDoor: { x: 82.95, z: -123.55, h: 90 } as Spot, // di depan pintu gerbong
  murphyStart: { x: 81.2, z: -138.6, h: -110 } as Spot,
  murphy: { x: 78.0, z: -136.6, h: -100 } as Spot, // tepi barat dek, dekat tiang papan
  pail: { x: 77.42, z: -136.2, h: -90 } as Spot, // kotak makan di tepi dek
  stone: { x: 76.95, z: -136.05, h: 0 } as Spot, // batu di bawah tepi dek
  looseCrate: { x: 78.55, z: -137.5, h: -84 } as Spot, // peti yang diturunkan Ellis di dekat kaki Murphy
};

/** Ketukan cerita (detik film). */
export const BEAT = {
  watch1: [12.2, 13.8] as const, // buka-tutup pertama
  wipe: 14.1,
  watch2: [15.0, 20.9] as const, // buka lagi: jarum menit belum bergeser (insert)
  whistle: 44,
  trainStop: 52,
  pailDown: 50.9,
  watchGlint: [53.9, 55.6] as const,
  greet: [55.6, 57.0] as const,
  pailEdge: 58.0,
  crateDown: 59.5,
  knock: [76.0, 76.24, 76.98] as const,
  doorOpen: 76.6, // pintu digeser dari dalam
  doorHalf: 80.2, // pintu bergeser setengah tertutup
  watch3: [82.0, 89.3] as const, // dimiringkan, ukiran, lalu disumpal ke rompi saat letusan
  shot: 88.5,
  bump: 99.7,
  fall: 100.0,
  pailHit: 100.55,
  watchSlide: 117.4, // jam meluncur dari rompi ke kerah Murphy
  lift: [118.3, 120.4] as const,
  tear: 120.4,
  watchOut: 124.7, // Murphy mengeluarkan jam dari kerah
  watchBack: 127.9,
  watchClosed: 128.8,
  grab: 135.0,
  cuffs: 144.6,
  black: 145,
};

// Kereta arah utara berhenti di Silver Cut dengan gerbong barang berharga tepat di seberang deret peti.
// Sebelum berhenti, jadwal diperlambat 0,8× supaya kereta sudah berangkat dari Dust Creek ±130 m di selatan
// selagi Cole dan Billy bicara, dan lokomotif lewat di belakang dek setelah dialog mereka.
const stop = timetable.find(s => s.name === 'Silver Cut' && s.start < 1000)!;
const APPROACH = 0.8;
export function railTime(t: number) {
  if (t < BEAT.trainStop) return stop.arrival - (BEAT.trainStop - t) * APPROACH;
  return stop.arrival + Math.min(t - BEAT.trainStop, DWELL - 1);
}
