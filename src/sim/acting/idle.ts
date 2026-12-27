/**
 * Orang yang berdiri dan benar-benar hidup: berat badannya pindah kaki, kepalanya mencari sesuatu, wajahnya berubah sedikit, dan
 * jarinya tidak diam. Tiap jeda dan arahnya berbeda, jadi dua orang yang berdiri berdampingan tidak pernah bergerak bersamaan.
 * Waktu dalam frame akting.
 */
import { mulberry32 } from '../mathx';
import { lungs } from './chest';
import type { GazeAt, Human } from './human';

export interface StandOpts {
  /** Yang dilirik bergantian. `null` = kembali memandang lurus ke depan. */
  at?: GazeAt[];
  /** Wajah yang berganti-ganti. */
  faces?: string[];
  /** Rata-rata jeda antar gerak, frame. */
  every?: number;
  /** Besar geraknya. 0,4 = sikap siap, 1 = santai. */
  amp?: number;
  /** Tangan yang bebas bergerak. Tangan yang memegang sesuatu jangan disebut. */
  hands?: 'L' | 'R' | 'A' | '';
  seed?: number;
}

export function stand(h: Human, from: number, to: number, o: StandOpts = {}) {
  const { at = [null], faces = ['tenang'], every = 58, amp = 1, hands = 'A' } = o, rnd = mulberry32((o.seed ?? h.home.seed) * 97 + 13);
  let side = rnd() < 0.5 ? 1 : -1, last = -1;
  // Berat badan: bertumpu di satu kaki, badan atas mengimbangi ke arah sebaliknya.
  for (let t = from + rnd() * every * 0.7; t < to - 10; t += every * (1.1 + rnd() * 1.5)) {
    const w = (0.55 + rnd() * 0.45) * amp, d = 16 + rnd() * 12;
    h.pose(t, { ox: 0.034 * side * w, hip: 0.962 - 0.012 * w }, d, 'soft').pose(t + 3, { side: -2.6 * side * w, twist: (rnd() - 0.5) * 7 * amp, bend: (rnd() - 0.35) * 4 * amp }, d + 6, 'soft');
    if (rnd() < 0.8) side = -side as 1 | -1;
  }
  // Pandangan: lirikan pendek dan tolehan panjang bergantian.
  for (let t = from + rnd() * every * 0.5; t < to - 8; t += every * (0.55 + rnd() * 1.25)) {
    let i = Math.floor(rnd() * at.length);
    if (i === last && at.length > 1) i = (i + 1) % at.length;
    last = i;
    h.gaze(t, at[i], rnd() < 0.35 ? 0 : 0.35 + rnd() * 0.45, 4 + rnd() * 4);
    if (rnd() < 0.7) h.look(t + 1 + rnd() * 4, faces[Math.floor(rnd() * faces.length)], 7);
    if (rnd() < 0.4) h.blink(t + 1, 4);
  }
  // Kepala miring sedikit dan jari yang gelisah.
  for (let t = from + rnd() * every; t < to - 12; t += every * (0.8 + rnd() * 1.4)) h.pose(t, { hr: (rnd() - 0.5) * 9 * amp }, 14, 'soft');
  if (hands) for (let t = from + rnd() * every; t < to - 14; t += every * (0.9 + rnd() * 1.6)) h.hand(t, hands, rnd() < 0.5 ? 'cengkeram' : 'santai', 9, { flex: (rnd() - 0.5) * 16 }).hand(t + 12 + rnd() * 10, hands, 'santai', 10);
  return h;
}

/**
 * Napas yang kelihatan: dadanya mengembang dan mengempis, badannya diam. `rate` = tarikan per menit (tidur dan tenang 13 sampai 18, takut
 * 22 sampai 28, habis lari 32 sampai 38), `deep` 0,35 = tenang, 1 = habis berlari.
 */
export function breathe(h: Human, from: number, to: number, o: { rate?: number; deep?: number } = {}) {
  const { rate = 16, deep = 0.4 } = o, w = rate / 60 / 24, k = Math.min(1.1, 0.26 + 0.6 * deep), soft = { in: 12, out: 12 };
  if (h.elastic) { const wave = (t: number) => { const a = Math.sin(t * w * Math.PI * 2); return a > 0 ? a : a * 0.72; }; return h.layer('bend', from, to, (t) => -2.4 * deep * wave(t), soft).layer('hp', from, to, (t) => 1.7 * deep * wave(t - 3), soft).layer('sq', from, to, (t) => 0.012 * deep * wave(t), soft); }
  return h.layer('puff', from, to, (t) => k * lungs(t * w + h.home.seed * 0.37), soft).layer('paced', from, to, () => 1, soft);
}
