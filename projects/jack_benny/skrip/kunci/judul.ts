/** Kunci · judul yang melompat masuk huruf demi huruf, dan kilau di kunci. Dua-duanya menempel di lensa atau di benda. */
import * as T from 'three';
import { letter, spread } from 'rigmo/assets/letters';
import { Toy, toon } from 'rigmo/assets/toy';
import { cue, onLens, show, v } from './panggung';

const ease = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Huruf jatuh, gepeng saat mendarat, lalu melompat pergi. Besarnya di layar tetap walau lensanya mendekat. */
const bounce = (a: number) => (a < 0 ? null : a < 5 ? { y: 1.5 * (1 - a / 5) ** 1.4, s: 1.12 } : { y: 0.16 * Math.abs(Math.sin((a - 5) * 0.52)) * Math.exp(-(a - 5) / 5), s: 1 - 0.34 * Math.exp(-(a - 5) / 2.6) * Math.cos((a - 5) * 0.9) });
const line = (text: string, colors: number[], size: number, y: number, z: number, t0: number, step: number, out: number, side: number) => {
  const { at } = spread(text, 0.05);
  [...text].forEach((ch, i) => {
    if (ch === ' ') return;
    const start = t0 + i * step, leave = out + i * 0.8; cue(start + 5, 'pop huruf', 0.5);
    onLens(() => letter(ch, colors[i % colors.length], side, 0.16, 0xfff6e2), (t) => { const b = bounce(t - start); if (!b || t > leave + 9) return null; const u = Math.max(0, t - leave), dip = -0.12 * Math.sin(Math.min(1, u / 3) * Math.PI) + 1.9 * ease(3, 9, u) ** 1.5; const k = 24.5 / show.camera(t).mm; return { p: v(at[i] * size * k, (y + (b.y + dip) * size * 1.2) * k, z), e: [0.06, 0, 0.05 * Math.sin(t * 0.22 + i * 1.3)], s: [size * (2 - b.s) ** 0.6 * k, size * b.s * k, size * k] }; });
  });
};
const T0 = 5, OUT = 56;
line('JACK & BENNY', [0xf2483d, 0xf9b934, 0x35a89a, 0x4a8fe0, 0xf58ba4], 0.262, 0.33, -2, T0, 1.6, OUT, 0x5b2a1e);
line('KUNCINYA!', [0xf9b934], 0.18, 0.145, -1.98, T0 + 23, 1.2, OUT + 6, 0x7a4a24);

/** Bintang kilau empat sudut: muncul, berputar, hilang dalam sembilan frame. */
export function glint() {
  const s = new T.Shape(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.3 : 0.17; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const o = new Toy().shape(toon(0xfffbe0, { glow: 1 }), s, 0.02).done(false); o.traverse((c) => { if (c instanceof T.Mesh) c.material = new T.MeshBasicMaterial({ color: 0xfffdf0, toneMapped: false }); });
  return o;
}
/** Kapan kuncinya berkilau: semua tanda yang namanya diawali `kunci`. */
export const GLINTS = [...show.marks].filter(([n]) => n.startsWith('kunci')).map(([, t]) => t).sort((a, b) => a - b);
