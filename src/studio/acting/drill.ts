/**
 * Tentara: senapan di samping kaki, hormat, dan tambur. Letak dan waktunya di ruang dan jam panggung, jadi bisa dipakai untuk
 * pemeran maupun warga latar.
 */
import * as T from 'three';
import { drumStick, fieldDrum, rifle } from '../../assets/fieldProps';
import type { Human, V3 } from '../../sim/acting/human';
import type { AnyStage } from './stage';

const DEG = Math.PI / 180, v = (...a: V3) => new T.Vector3(...a);
/** Titik di sekitar kaki tokoh, ruang set: ke kirinya, tinggi dari pijakannya, ke depannya. Dalam ukuran badannya. */
const beside = (h: Human, t: number, left: number, up: number, ahead: number) => {
  const s = h.home.scale, yaw = h.get('yaw', t) * DEG, c = Math.cos(yaw), n = Math.sin(yaw);
  return v(h.get('x', t) + (left * c + ahead * n) * s, h.get('y', t) + up * s, h.get('z', t) + (-left * n + ahead * c) * s);
};
const world = (h: Human, p: T.Vector3, t: number) => (h.space ? p.applyMatrix4(h.space(t)) : p);

/** Sikap istirahat bersenjata: popor di lantai di samping kaki kanan, tangan kanan menggenggam larasnya. `sway` = senapannya ikut bergoyang. */
export function orderArms(stage: AnyStage, h: Human, from: number, to: number, o: { sway?: (t: number) => number; height?: number } = {}) {
  const high = o.height ?? 0.94, tilt = (t: number) => o.sway?.(t) ?? 0;
  const butt = (t: number) => beside(h, t, -0.235, 0.0, 0.1), axis = (t: number) => beside(h, t, -0.2 + tilt(t) * 0.1, 1, 0.085 - tilt(t) * 0.05).sub(butt(t)).normalize();
  h.pin('R', from, to, (t) => butt(t).addScaledVector(axis(t), high * h.home.scale), { in: 0, out: 6, along: axis }).hand(from, 'R', 'genggam', 0.1, {}, 'cut');
  stage.things.prop(rifle, (t) => {
    if (t < from || t >= to) return null;
    const up = axis(t), yaw = h.get('yaw', t) * DEG, face = v(-Math.sin(yaw), 0, -Math.cos(yaw)), side = v(0, 0, 0).crossVectors(face, up).normalize(), s = h.home.scale;
    // Laras (+z) ke atas, sisi pembidik (+y) menghadap pemegangnya.
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(side, v(0, 0, 0).crossVectors(up, side), up));
    return { p: world(h, butt(t).addScaledVector(up, 0.334 * s), t), q, s };
  });
  return h;
}
/**
 * Hormat: ujung jari kanan ke tepi topi, siku ke samping, dari frame `t` selama `hold` frame. Letaknya mengikuti dada, bukan muka,
 * jadi sikapnya terbaca juga dari belakang dan saat kepalanya menoleh.
 */
export function salute(h: Human, t: number, hold: number) {
  const brim = (q: number) => h.part('head', q).add(v(-0.172, 0.082, 0.078).multiplyScalar(h.home.scale).applyQuaternion(h.wp.torsoQ));
  h.hand(t, 'R', 'rata', 6, { roll: 30, dev: 4 }).pin('R', t, t + hold, brim, { space: 'world', by: 'pinch', in: 9, out: 11 }).hand(t + hold - 6, 'R', 'santai', 8);
  return h.pose(t - 2, { bend: -4, hp: 3, hsq: 0 }, 8, 'soft');
}
/** Memukul tambur yang tergantung di pinggang kiri depan. `beats` = frame tiap pukulan, bergantian kanan dan kiri. */
export function drummer(stage: AnyStage, h: Human, beats: number[], from: number, to: number, hit?: (t: number) => void) {
  const seat = (t: number) => h.part('pelvis', t, [0.055, 0.02, 0.315]), tilt = new T.Quaternion().setFromEuler(new T.Euler(0.42, 0, 0.12));
  const body = (t: number) => { h.part('pelvis', t); return h.wp.torsoQ.clone(); };
  /** Tinggi pemukul: terangkat sebelum pukulan, jatuh tepat di pukulannya, memantul sedikit. */
  const lift = (t: number, hand: 0 | 1) => {
    let up = 0.05;
    beats.forEach((b, i) => { if (i % 2 !== hand) return; const a = t - b; if (a > -9 && a < 0) up = Math.max(up * (1 + a / 9), 0.24 * Math.sin(Math.PI * Math.min(1, (a + 9) / 9) ** 0.7)); else if (a >= 0 && a < 7) up = 0.07 * Math.sin((Math.PI * a) / 7) + 0.05 * (a / 7); });
    return up;
  };
  ([['R', 0], ['L', 1]] as const).forEach(([side, i]) => {
    const sd = i ? 1 : -1;
    h.hand(from, side, 'cengkeram', 0.1, { roll: 38, flex: 0 }, 'cut');
    h.pin(side, from, to, (t) => h.part('pelvis', t, [0.055 + sd * 0.125, 0.235 + lift(t, i) * 0.55, 0.19]), { space: 'world', in: 0, out: 6 });
    stage.things.prop(drumStick, (t) => {
      if (t < from || t >= to) return null;
      const hand = h.part(side, t), aim = h.part('pelvis', t, [0.055 + sd * 0.03, 0.215 + lift(t, i), 0.4]);
      return { p: hand, q: new T.Quaternion().setFromUnitVectors(v(0, 0, 1), aim.sub(hand).normalize()), s: h.home.scale };
    });
  });
  stage.things.prop(fieldDrum, (t) => (t >= from && t < to ? { p: seat(t), q: body(t).multiply(tilt), s: h.home.scale } : null));
  if (hit) beats.filter((b) => b >= from && b < to).forEach(hit);
  return h;
}
