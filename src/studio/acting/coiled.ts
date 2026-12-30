/** Tali yang dililitkan di badan: di lengan bawah orang yang menggulungnya, atau sekali putar di telapak orang yang menariknya. */
import * as T from 'three';
import { RopeMesh, wrap } from '../../assets/rope';
import type { Human } from '../../sim/acting/human';
import type { AnyStage } from './stage';

export interface CoiledOpts {
  /** Lilitan paling banyak, waktu `much` = 1. */
  turns?: number;
  /** Jari-jari lilitannya: lengan bawah 0,055, telapak bersarung 0,06. */
  around?: number;
  /** Di mana di sepanjang tangannya: + ke arah siku, meter dari pergelangan. */
  up?: number;
  r?: number; color?: number;
  /** Lilitannya sedang meluncur keluar lewat tangannya, 0..1. */
  slip?: (t: number) => number;
}
/** `much` 0..1 = sebanyak apa yang sudah tergulung di frame itu. 0 = tidak ada. */
export function coiled(stage: AnyStage, h: Human, side: 'L' | 'R', much: (t: number) => number, o: CoiledOpts = {}) {
  const turns = o.turns ?? 7, around = o.around ?? 0.052, r = o.r ?? 0.0135;
  stage.add((set) => {
    const m = new RopeMesh({ r, length: turns * around * 6.6 + 0.2, color: o.color }); set.add(m.group);
    return (t) => {
      const k = much(t); m.group.visible = k > 0.04;
      if (!m.group.visible) return;
      const s = h.home.scale, q = h.held(side, t).q, axis = new T.Vector3(0, 0, -1).applyQuaternion(q).normalize(), x = new T.Vector3(1, 0, 0).applyQuaternion(q), slip = o.slip?.(t) ?? 0, a = h.part(`${side}wrist`, t), fat = around * s * (1 + 0.5 * slip);
      // Meluncur keluar: lingkarannya melonggar, lewat telapak, lalu lepas dari ujung jarinya.
      m.shape(wrap(a.addScaledVector(axis, ((o.up ?? 0.1) - 0.36 * slip) * s), axis, x, fat + 0.006 * k, fat - 0.002 + 0.006 * k, 1 + (turns - 1) * k, r * 1.8, 0.6, 12));
    };
  });
}
