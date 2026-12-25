/** Kunci · daftar bunyi untuk musik dan efek: npm run ts -- projects/jack_benny/skrip/kunci/bunyi.ts <keluar.json>
 *  Isinya jam tiap shot, tiap tanda, tiap bunyi, dan letak tokoh di layar. suara.py membuat mix-nya dari sini. */
import { writeFileSync } from 'node:fs';
import type { Human } from 'rigmo/sim/acting/human';
import { cues, people, show, voices } from './panggung';
import './set';

/** Kiri-kanan layar (−1..1) dan jarak tokoh terhadap kamera pada frame `t`. */
function seen(h: Human, t: number) {
  const c = show.camera(t), p = h.headAt(t), f = [c.at[0] - c.eye[0], c.at[1] - c.eye[1], c.at[2] - c.eye[2]], n = Math.hypot(...f), d = [p.x - c.eye[0], p.y - c.eye[1], p.z - c.eye[2]], deep = (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) / n, flat = Math.hypot(f[0], f[2]) || 1, side = (-d[0] * f[2] + d[2] * f[0]) / flat;
  return [Math.round((side / Math.max(0.3, deep * (18 / c.mm))) * 100) / 100, Math.round(deep * 10) / 10];
}
const F = (t: number) => Math.round(show.film(t) * 100) / 100, track: Record<string, number[][]> = {};
for (const [id, h] of Object.entries(people)) track[id] = Array.from({ length: Math.ceil(show.film24 / 6) }, (_, i) => seen(h, show.script(i * 6)));
/** Semua waktu di keluaran = frame film. */
writeFileSync(process.argv[2], JSON.stringify({
  frames: show.film24, takes: show.takes.map((k) => F(k.from)), shots: show.shots.map((s) => [s.name, s.film0, s.filmLen]), marks: Object.fromEntries([...show.marks].map(([k, t]) => [k, F(t)])),
  cues: cues.filter((c) => c.t >= 0 && c.t < show.length).sort((a, b) => a.t - b.t).map((c) => [F(c.t), c.name, c.gain, show.shotAt(c.t).name]),
  voices: voices.sort((a, b) => a.t - b.t).map((q) => [F(q.t), q.id, q.who, q.gain]), track,
}));
console.log(process.argv[2], show.film24, 'frame film', cues.length, 'bunyi', voices.length, 'ucapan');
