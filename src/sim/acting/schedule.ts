/**
 * Jadwal suara satu panggung: jam tiap shot, tanda, bunyi, dan ucapan, serta letak tiap tokoh di layar. Dibaca
 * scripts/suara/campur.py. Semua waktunya frame film.
 */
import type { Human } from './human';
import type { ActingStage } from './show';

export function soundSchedule({ show, cues = [], voices = [], people = {} }: ActingStage) {
  const F = (t: number) => Math.round(show.film(t) * 100) / 100;
  /** Kiri-kanan layar (−1..1) dan jarak tokoh terhadap kamera pada frame `t`. */
  const seen = (h: Human, t: number) => {
    const c = show.camera(t), p = h.headAt(t), f = [c.at[0] - c.eye[0], c.at[1] - c.eye[1], c.at[2] - c.eye[2]], d = [p.x - c.eye[0], p.y - c.eye[1], p.z - c.eye[2]];
    const deep = (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) / Math.hypot(...f), side = (-d[0] * f[2] + d[2] * f[0]) / (Math.hypot(f[0], f[2]) || 1);
    return [Math.round((side / Math.max(0.3, deep * (18 / c.mm))) * 100) / 100, Math.round(deep * 10) / 10];
  };
  return {
    frames: show.film24,
    takes: show.takes.map((k) => F(k.from)),
    shots: show.shots.map((s) => [s.name, s.film0, s.filmLen]),
    marks: Object.fromEntries([...show.marks].map(([k, t]) => [k, F(t)])),
    cues: cues.filter((c) => c.t >= 0 && c.t < show.length).sort((a, b) => a.t - b.t).map((c) => [F(c.t), c.name, c.gain, show.shotAt(c.t).name]),
    voices: [...voices].sort((a, b) => a.t - b.t).map((q) => [F(q.t), q.id, q.who, q.gain]),
    track: Object.fromEntries(Object.entries(people).map(([id, h]) => [id, Array.from({ length: Math.ceil(show.film24 / 6) }, (_, i) => seen(h, show.script(i * 6)))])),
  };
}
