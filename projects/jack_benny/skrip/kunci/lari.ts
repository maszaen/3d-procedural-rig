/** Kunci · orang berlari menyusuri jalur. Dipakai gerombolan pengejar dan warga pasar. */
import type { Human } from 'rigmo/sim/acting/human';
import { flat } from './b_tangan';

const free = { spin: 0, tumble: 0, turn: 0, air: 0, lw: 0, rw: 0 };
export type Way = (t: number) => [number, number];
/** Lari menyusuri jalur: badan condong, lengan memompa, kaki menyesuaikan sendiri. */
export function run(h: Human, t0: number, t1: number, way: Way, o: { lean?: number; arms?: 'pump' | 'up' | 'fist' } = {}) {
  const turn = (t: number) => { const [ax, az] = way(t - 0.6), [bx, bz] = way(t + 0.6); return (Math.atan2(bx - ax, bz - az) * 180) / Math.PI; };
  let last = turn(t0); const yaw: number[] = [];
  for (let t = t0; t <= t1 + 1; t++) { let a = turn(t); while (a - last > 180) a -= 360; while (a - last < -180) a += 360; yaw.push((last = a)); }
  const at = (t: number) => { const f = Math.max(0, Math.min(yaw.length - 1.001, t - t0)), i = Math.floor(f); return yaw[i] + (yaw[i + 1] - yaw[i]) * (f - i); }, opt = { set: true, in: 0, out: 0 };
  h.pose(t0 - 0.5, { ...flat, ...free, x: way(t0)[0], z: way(t0)[1], y: 0, hip: 0.9, lean: o.lean ?? 13, bend: 8, swing: o.arms === 'up' ? 0.3 : 1.7, high: 0.25, stance: 0.07 }, 1, 'cut');
  h.pose(t0 - 0.5, o.arms === 'up' ? { A: [0.42, 0.86, 0.15] } : o.arms === 'fist' ? { R: [0.35, 0.75, 0.3], L: [0.35, -0.5, 0.35] } : { A: [0.34, -0.5, 0.34] }, 1, 'cut');
  h.layer('x', t0 - 0.5, t1, (t) => way(t0 - 0.5 + t)[0], opt).layer('z', t0 - 0.5, t1, (t) => way(t0 - 0.5 + t)[1], opt).layer('yaw', t0 - 0.5, t1, (t) => at(t0 - 0.5 + t), opt);
  if (o.arms === 'up') h.layer('hr', t0, t1, (t) => 10 * Math.sin(t * 1.1)).layer('lx', t0, t1, (t) => 0.2 * Math.sin(t * 1.3)).layer('rx', t0, t1, (t) => 0.2 * Math.sin(t * 1.3 + 2));
  return h;
}
