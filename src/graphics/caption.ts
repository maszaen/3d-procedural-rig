/**
 * Caption per kata: 3 sampai 5 kata sekali tampil, kata yang sedang diucapkan diberi kapsul kuning.
 * Waktu tiap kata dibaca dari kerasnya rekaman suara: jeda nyata dicocokkan ke tanda baca.
 */
import type { Line } from '../studio/scene';
import { FPS } from '../studio/scene';
import { clamp01, SANS, type Pen } from './pen';

export interface Word {
  text: string;
  /** Detik scene. */
  from: number;
  to: number;
}
type Chunk = Word[];

/** Jarak antar cuplikan `levels`, detik. */
const STEP = 0.02;
const ends = (w: string) => /[,.;:?!]$/.test(w);
const size = (w: string) => w.replace(/[^\p{L}\p{N}]/gu, '').length + 2;

/** Waktu tiap kata, detik sejak awal rekaman. */
export function wordTimes(text: string, levels: number[], speechEnd: number): Word[] {
  const words = text.split(/\s+/).filter(Boolean);
  const first = Math.max(0, levels.findIndex((v) => v > 0)), start = first * STEP, end = Math.max(start + 0.3, speechEnd);
  const gaps: Array<[number, number]> = [];
  for (let i = first, run = -1; i * STEP < end; i++) {
    if (!levels[i]) run = run < 0 ? i : run;
    else if (run >= 0) {
      if ((i - run) * STEP >= 0.16) gaps.push([run * STEP, i * STEP]);
      run = -1;
    }
  }
  // Tebakan awal menurut panjang kata, lalu akhir frasa ditempelkan ke jeda nyata terdekat.
  const cost = words.map((w, i) => size(w) + (ends(w) && i < words.length - 1 ? 5 : 0)), total = cost.reduce((a, b) => a + b, 0);
  const guess: number[] = [];
  cost.reduce((at, c, i) => ((guess[i] = start + (at / total) * (end - start)), at + c), 0);
  const cuts: Array<{ after: number; stop: number; next: number }> = [], taken = new Set<number>();
  for (let i = 0; i < words.length - 1; i++) {
    if (!ends(words[i])) continue;
    const want = (guess[i] + guess[i + 1]) / 2 + 0.1;
    let best = -1, far = 0.5;
    gaps.forEach(([a, b], k) => {
      const d = Math.abs((a + b) / 2 - want);
      if (!taken.has(k) && d < far) [far, best] = [d, k];
    });
    if (best < 0) continue;
    taken.add(best);
    cuts.push({ after: i, stop: gaps[best][0], next: gaps[best][1] });
  }
  cuts.sort((a, b) => a.after - b.after);
  const out: Word[] = [];
  let t = start;
  for (const cut of [...cuts, { after: words.length - 1, stop: end, next: end }]) {
    const part = words.slice(out.length, cut.after + 1), sum = part.reduce((a, w) => a + size(w), 0), len = Math.max(0.05, cut.stop - t);
    for (const w of part) {
      const d = (len * size(w)) / sum;
      out.push({ text: w, from: t, to: t + d });
      t += d;
    }
    t = Math.max(t, cut.next);
  }
  return out;
}

/** 3 sampai 5 kata sekali tampil, mengikuti frasa. */
export function chunkWords(words: Word[]): Chunk[] {
  const phrases: Word[][] = [[]];
  for (const w of words) {
    phrases[phrases.length - 1].push(w);
    if (ends(w.text)) phrases.push([]);
  }
  const groups: Word[][] = [];
  let carry: Word[] = [];
  for (const p of phrases) {
    const now = [...carry, ...p];
    carry = [];
    if (now.length < 3) carry = now;
    else groups.push(now);
  }
  if (carry.length) groups.length ? groups[groups.length - 1].push(...carry) : groups.push(carry);
  return groups.flatMap((g) => {
    const n = Math.ceil(g.length / 5), out: Chunk[] = [];
    for (let i = 0, at = 0; i < n; i++) {
      const len = Math.floor(g.length / n) + (i < g.length % n ? 1 : 0);
      out.push(g.slice(at, (at += len)));
    }
    return out;
  });
}

const cache = new WeakMap<Line, Chunk[]>();
/** Caption satu dialog, detik scene. Tanpa rekaman, waktunya dikira dari panjang kata. */
export function lineChunks(l: Line): Chunk[] {
  let got = cache.get(l);
  if (!got) {
    const len = l.voice?.duration ?? l.dur ?? l.text.length / 15;
    const levels = l.voice?.levels ?? [], last = levels.reduce((a, v, i) => (v > 0 ? i : a), -1);
    const at = l.frame / FPS;
    got = chunkWords(wordTimes(l.text, levels, last < 0 ? len : Math.min(len, (last + 1) * STEP))).map((c) => c.map((w) => ({ ...w, from: at + w.from, to: at + w.to })));
    cache.set(l, got);
  }
  return got;
}

/** Gambar caption yang aktif pada detik scene `t`. `y` = tinggi di layar, 0 atas sampai 1 bawah. */
export function drawCaption(pen: Pen, lines: Line[], t: number, y = 0.8) {
  const chunks = lines.flatMap(lineChunks).sort((a, b) => a[0].from - b[0].from);
  const i = chunks.findIndex((c, k) => t >= c[0].from - 0.04 && t < Math.min(c[c.length - 1].to + 0.45, chunks[k + 1]?.[0].from ?? Infinity));
  if (i < 0) return;
  const { g, s, w, h } = pen, words = chunks[i], px = Math.round(22 * s), gap = px * 0.42;
  g.save();
  g.globalAlpha = clamp01((t - words[0].from + 0.04) / 0.08);
  g.font = `700 ${px}px ${SANS}`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  const widths = words.map((x) => g.measureText(x.text).width);
  const rows: number[][] = [[]];
  let used = 0;
  widths.forEach((ww, k) => {
    const row = rows[rows.length - 1], add = ww + (row.length ? gap : 0);
    if (row.length && used + add > w * 0.92) {
      rows.push([k]);
      used = ww;
    } else {
      row.push(k);
      used += add;
    }
  });
  const lead = px * 1.32;
  rows.forEach((row, r) => {
    let x = (w - row.reduce((a, k, n) => a + widths[k] + (n ? gap : 0), 0)) / 2;
    const cy = h * y + (r - (rows.length - 1) / 2) * lead;
    for (const k of row) {
      const word = words[k], on = t >= word.from && t < word.to;
      g.shadowColor = `rgba(0,0,0,${on ? 0.35 : 0.6})`;
      g.shadowBlur = (on ? 10 : 8) * s;
      if (on) {
        pen.rect(x - 6 * s, cy - px / 2 - 4 * s, widths[k] + 12 * s, px + 8 * s, 8 * s, '#FFD60A');
        g.shadowColor = 'transparent';
      }
      g.fillStyle = on ? '#111111' : t >= word.to ? 'rgba(255,255,255,0.98)' : 'rgba(255,255,255,0.82)';
      g.fillText(word.text, x, cy + s);
      x += widths[k] + gap;
    }
  });
  g.restore();
}
