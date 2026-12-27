/** Semalam · koin perak itu, dari tangan Jack sampai ke jari kapten. Ukurannya sama dengan di scene 1. */
import * as T from 'three';
import { silverDollar } from 'rigmo/assets/fieldProps';
import type { Human } from 'rigmo/sim/acting/human';
import { stage, v } from './panggung';

export const BIG = 1.45, R = 0.019 * BIG;
export const coin = stage.things.handover(silverDollar);
/** Dicubit ujung jari tangan kanan. Bintangnya tegak di mata penonton, `tilt` memiringkannya (derajat). */
export function pinchCoin(h: Human, from: number, to: number, tilt: (t: number) => number = () => 0, back = false) {
  coin.give(from, to, (t) => {
    const flat = h.pinched('R', t, 0.019, { back }), x = new T.Vector3(1, 0, 0).applyQuaternion(flat.q).y, y = new T.Vector3(0, 1, 0).applyQuaternion(flat.q).y;
    return { ...h.pinched('R', t, 0.019, { back, turn: (Math.atan2(-x, y) * 180) / Math.PI + tilt(t) }), s: BIG };
  });
}
/** Di telapak tangan `side` yang terbuka. */
export function palmCoin(h: Human, side: 'L' | 'R', from: number, to: number) {
  const flat = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0.6));
  coin.give(from, to, (t) => ({ ...h.held(side, t, 'palm', [0, -0.012, 0.006], flat), s: BIG }));
}
/** Di dalam kepalan tangan kanan: dibawa lari, hanya tepinya yang mengintip di antara jarinya. */
export function fistCoin(h: Human, from: number, to: number) {
  const flat = new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI / 2, 0));
  coin.give(from, to, (t) => ({ ...h.held('R', t, 'palm', [0, -0.004, 0.012], flat), s: BIG }));
}
/** Jatuh dari `a` ke `b` dengan gravitasi sungguhan mulai frame `t0`, sambil berputar `spin` kali. Kembalian: frame mendarat. */
export function drop(t0: number, a: T.Vector3, b: T.Vector3, spin: number, q0: T.Quaternion, axis = new T.Vector3(0.2, 0, 1)) {
  const end = t0 + Math.sqrt((2 * Math.max(0.001, a.y - b.y)) / 9.81) * 24, w = axis.clone().normalize();
  coin.give(t0, end, (t) => { const u = (t - t0) / (end - t0); return { p: v(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u * u, a.z + (b.z - a.z) * u), q: new T.Quaternion().setFromAxisAngle(w, u * spin * Math.PI * 2).multiply(q0), s: BIG }; });
  return end;
}
