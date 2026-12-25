/** Jembatan · koin perak di tangan kapten: dicubit, dijentik ke udara, ditangkap. Letaknya dihitung dari jarinya. */
import * as T from 'three';
import { silverDollar } from 'rigmo/assets/fieldProps';
import type { Place } from 'rigmo/sim/acting/things';
import { captain, cue, prop, v } from './panggung';

type Hold = { from: number; to: number; at: (t: number) => Place | null };
const holds: Hold[] = [];
const SIZE = 1.45, BIG = { s: SIZE };
/** Dicubit jempol dan telunjuk dari `from` sampai `to`. Bintangnya selalu tegak di mata penonton, `tilt` memiringkannya (derajat). */
export function pinchCoin(from: number, to: number, tilt: (t: number) => number = () => 0) {
  holds.push({ from, to, at: (t) => {
    const flat = captain.pinched('R', t, 0.019), x = new T.Vector3(1, 0, 0).applyQuaternion(flat.q).y, y = new T.Vector3(0, 1, 0).applyQuaternion(flat.q).y;
    return { ...captain.pinched('R', t, 0.019, { turn: (Math.atan2(-x, y) * 180) / Math.PI + tilt(t) }), ...BIG };
  } });
}
/** Dijentik jempol: melayang `high` meter ke atas dengan gravitasi sungguhan, berputar, jatuh lagi di telapak. Kembalian: frame tertangkap. */
export function flickCoin(t0: number, high: number) {
  const time = 2 * Math.sqrt((2 * high) / 9.81), end = t0 + time * 24;
  holds.push({ from: t0, to: end, at: (t) => {
    const u = (t - t0) / (end - t0), a = captain.pinched('R', t0, 0.019), b = captain.part('R', end).add(v(0, 0.012, 0)), p = a.p.clone().lerp(b, u).add(new T.Vector3(0, high * 4 * u * (1 - u), 0));
    return { p, q: a.q.clone().premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0.5, 0, 0.86).normalize(), u * Math.PI * 9)), ...BIG };
  } });
  cue(t0, 'koin dijentik', 1); cue(end, 'koin ditangkap', 0.8);
  return end;
}
prop(silverDollar, (t) => { const h = holds.find((q) => t >= q.from && t < q.to); return h ? h.at(t) : null; });
