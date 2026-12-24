/** Kunci · daftar bunyi untuk musik dan efek: npm run ts -- projects/jack_benny/skrip/kunci/bunyi.ts <keluar.json>
 *  Isinya jam tiap shot, tiap tanda, tiap bunyi, dan letak tokoh di layar. suara.py membuat mix-nya dari sini. */
import { writeFileSync } from 'node:fs';
import type { Human } from 'rigmo/sim/acting/human';
import { cues, people, show } from './panggung';
import './set';

/** Kiri-kanan layar (−1..1) dan jarak tokoh terhadap kamera pada frame `t`. */
function seen(h: Human, t: number) {
  const c = show.camera(t), p = h.headAt(t), f = [c.at[0] - c.eye[0], c.at[1] - c.eye[1], c.at[2] - c.eye[2]], n = Math.hypot(...f), d = [p.x - c.eye[0], p.y - c.eye[1], p.z - c.eye[2]], deep = (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) / n, flat = Math.hypot(f[0], f[2]) || 1, side = (-d[0] * f[2] + d[2] * f[0]) / flat;
  return [Math.round((side / Math.max(0.3, deep * (18 / c.mm))) * 100) / 100, Math.round(deep * 10) / 10];
}
const track: Record<string, number[][]> = {};
for (const [id, h] of Object.entries(people)) track[id] = Array.from({ length: Math.ceil(show.length / 6) }, (_, i) => seen(h, i * 6));
/** Wajah yang terlihat di layar: [frame, tokoh, wajah, kiri-kanan, jarak]. */
const looks = Object.entries(people).flatMap(([id, h]) => h.looks.filter(([t]) => t >= 0 && t < show.length).map(([t, name]) => [Math.round(t * 10) / 10, id, name, ...seen(h, t + 1)] as [number, string, string, number, number]).filter(([, , , x, d]) => Math.abs(x) < 1.1 && d > 0.4 && d < 13)).sort((a, b) => a[0] - b[0]);
writeFileSync(process.argv[2], JSON.stringify({ frames: show.length, shots: show.shots.map((s) => [s.name, s.from, s.len]), marks: Object.fromEntries(show.marks), cues: cues.filter((c) => c.t >= 0 && c.t < show.length).sort((a, b) => a.t - b.t).map((c) => [Math.round(c.t * 100) / 100, c.name, c.gain, show.shotAt(c.t).name]), looks, track }));
console.log(process.argv[2], show.length, 'frame', cues.length, 'bunyi');
