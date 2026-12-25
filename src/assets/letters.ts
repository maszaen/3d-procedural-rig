/** Huruf balok gaya western untuk judul: timbul, bergaris tinta, bisa dimainkan satu per satu. Bentuknya dari Rye (OFL, Sorkin Type Co). */
import * as T from 'three';
import glyphs from './letters.json';
import { Toy, toon } from './toy';

type Glyph = { w: number; c: number[][] };
const DATA = glyphs as Record<string, Glyph>;
const inside = (x: number, y: number, p: T.Vector2[]) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i].y > y !== p[j].y > y && x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) on = !on; return on; };
/** Bentuk datar satu huruf, tinggi huruf besar ≈ 0,7. Untuk huruf timbul di koin, papan, atau plat. */
export function shapesOf(ch: string) {
  const loops = DATA[ch].c.map((c) => Array.from({ length: c.length / 2 }, (_, i) => new T.Vector2(c[i * 2] / 1000, c[i * 2 + 1] / 1000)));
  const outer = loops.filter((l) => T.ShapeUtils.isClockWise(l)).map((l) => ({ l, s: new T.Shape(l) }));
  for (const h of loops) if (!T.ShapeUtils.isClockWise(h)) outer.find((o) => inside(h[0].x, h[0].y, o.l))?.s.holes.push(new T.Path(h));
  return outer.map((o) => o.s);
}
/** Lebar huruf (tinggi huruf besar ≈ 0,7). Spasi = 0,3. */
export const letterWidth = (ch: string) => (DATA[ch]?.w ?? 300) / 1000;
/** Satu huruf besar, angka, atau tanda & ! ? ' . Tengah bawah di asal, tinggi sekitar 0,7 m, muka +z. `side` = warna tebalnya. */
export function letter(ch: string, color: number, side = 0x7a2d1c, depth = 0.16, rim?: number) {
  const t = new Toy(0.022), w = letterWidth(ch);
  // Tepi stiker: siluet yang dilebarkan di belakang hurufnya, supaya terbaca di latar yang ramai.
  if (rim !== undefined) for (const s of shapesOf(ch)) t.shape(toon(rim), new T.Shape(s.getPoints()), 0.03, [-w / 2, 0, -depth - 0.06], undefined, 0.062);
  for (const s of shapesOf(ch)) t.shape(toon(side), s, depth, [-w / 2, 0, -depth]).shape(toon(color), s, 0.03, [-w / 2, 0, 0]);
  return t.done(false);
}
/** Letak tengah tiap huruf dalam satu baris yang terpusat. */
export function spread(text: string, gap = 0.02) {
  const w = [...text].map(letterWidth), all = w.reduce((a, b) => a + b + gap, -gap); let x = -all / 2;
  return { width: all, at: w.map((k) => { const c = x + k / 2; x += k + gap; return c; }) };
}
