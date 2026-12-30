import { smoothstep } from 'rigmo/sim/mathx';
import { stage, track, WATER } from './panggung';
import { PLANK } from '../jembatan/redrock';

// Jendela vertikal, pemusatan di atlet dan perlambatan di air dari camera() referensi.
// Kamera di sisi -X sehingga sisi sungai ada di kanan, sedikit serong agar pilar jauh tidak menimpa siluet.
export function followDive() {
  const { tWater, tOff, xEntry } = track.meta;
  return track.samples.map((q, i) => {
    const f = track.from + i,
      t = tWater + (f - track.impact) / track.fps;
    let v = 4.3 + 1.1 * smoothstep(0, 0.7, t - tOff);
    v += (9.6 - v) * smoothstep(-0.45, 0.15, t - tWater);
    const floor = 0.75 - 1.5 * smoothstep(0, 1.1, t - tWater),
      d = q[11] - floor;
    const cy = floor + Math.hypot(d, Math.sqrt(0.8)) + Math.min(0, d);
    const cx = q[10] + (xEntry - q[10]) * smoothstep(0, 0.5, t - tWater) * 0.7 - (v * (1 - smoothstep(0, 1.2, t - tOff))) / 16;
    const z = PLANK.outer + cx,
      y = Math.max(0.28, cy) + WATER - stage.origin[1];
    return {
      f,
      eye: [-5, y + 0.6, z - 1.25] as [number, number, number],
      at: [0, y, z] as [number, number, number],
      mm: (24 * Math.hypot(5, 0.6, 1.25)) / v,
      via: 'line' as const,
    };
  });
}
