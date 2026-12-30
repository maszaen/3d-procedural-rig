/**
 * Satu koin yang berpindah tempat sepanjang adegan: dicubit, ditaruh di atas jempol, dijentik, melayang dengan gravitasi sungguhan, dan
 * jatuh. Yang mulai paling akhir yang berlaku. Letak di dunia, waktu dalam frame akting.
 */
import * as T from 'three';
import { silverDollar } from '../../assets/fieldProps';
import type { Human } from '../../sim/acting/human';
import type { Handover, Place } from '../../sim/acting/things';
import type { AnyStage } from './stage';

const FPS = 24, G = 9.81;
export class Coin {
  private hold: Handover;
  constructor(readonly stage: AnyStage, readonly size = 1.45, make: () => T.Object3D = silverDollar) { this.hold = stage.things.handover(make); }
  /** Koin yang jauh tetap terbaca: tidak pernah lebih kecil dari `least` bagian tinggi gambarnya, menurut kameranya saat itu. */
  far(p: T.Vector3, t: number, least = 0.03) {
    const c = this.stage.show.camera(t), eye = new T.Vector3(...c.eye), deep = this.stage.inSet(p.clone()).distanceTo(eye), tall = (deep * 20.25) / c.mm;
    return Math.max(this.size, (tall * least) / 0.0381);
  }
  at(t: number) { return this.hold.at(t); }
  give(from: number, to: number, at: (t: number) => Place | null) { this.hold.give(from, to, at); return this; }
  /** Dicubit jempol dan telunjuk. Mukanya selalu tegak di mata penonton, `tilt` memiringkannya, derajat. */
  pinch(h: Human, side: 'L' | 'R', from: number, to: number, tilt: (t: number) => number = () => 0) {
    return this.give(from, to, (t) => {
      const flat = h.pinched(side, t, 0.019), x = new T.Vector3(1, 0, 0).applyQuaternion(flat.q).y, y = new T.Vector3(0, 1, 0).applyQuaternion(flat.q).y;
      return { ...h.pinched(side, t, 0.019, { turn: (Math.atan2(-x, y) * 180) / Math.PI + tilt(t) }), s: this.size };
    });
  }
  /** Tergeletak di atas kuku jempol, siap dijentik (bentuk tangan `jentik`). */
  thumb(h: Human, side: 'L' | 'R', from: number, to: number) { return this.give(from, to, (t) => this.onThumb(h, side, t)); }
  private onThumb(h: Human, side: 'L' | 'R', t: number): Place {
    const tip = h.part(`${side}tip`, t), q = h.held(side, t).q, up = new T.Vector3(side === 'R' ? 1 : -1, 0.1, 0.12).applyQuaternion(q).normalize();
    return { p: tip.addScaledVector(up, 0.016), q: new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), up), s: this.size };
  }
  /** Melayang dari `a` dengan laju `v` m/dtk (dunia) mulai frame `t0` sampai `t1`, berputar `spin` kali per detik. Kembaliannya letaknya di tiap frame. */
  fly(t0: number, t1: number, a: () => T.Vector3, v: T.Vector3, spin = 7, axis = new T.Vector3(0.5, 0, 0.86)) {
    let from: T.Vector3 | undefined;
    const way = (t: number) => { from ??= a().clone(); const s = (t - t0) / FPS; return new T.Vector3(from.x + v.x * s, from.y + v.y * s - (G / 2) * s * s, from.z + v.z * s); }, side = axis.clone().normalize();
    this.give(t0, t1, (t) => { const p = way(t); return { p, q: new T.Quaternion().setFromAxisAngle(side, ((t - t0) / FPS) * spin * Math.PI * 2 + 1.2), s: this.far(p, t) }; });
    return way;
  }
  /** Dijentik dari atas jempol setinggi `high` meter. Kembaliannya letaknya, juga sesudah keluar dari gambar. */
  flick(h: Human, side: 'L' | 'R', t0: number, t1: number, high: number, drift: [number, number] = [0, 0]) {
    return this.fly(t0, t1, () => this.onThumb(h, side, t0 - 0.01).p, new T.Vector3(drift[0], Math.sqrt(2 * G * high), drift[1]), 9);
  }
}
