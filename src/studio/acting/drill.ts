/**
 * Tentara: senapan di samping kaki, membidik, hormat, tambur, dan lentera jaga. Letak dan waktunya di ruang dan jam panggung, jadi
 * bisa dipakai untuk pemeran maupun warga latar.
 */
import * as T from 'three';
import { drumStick, fieldDrum, rifle } from '../../assets/fieldProps';
import { lantern } from '../../assets/westProps';
import { Dangle } from '../../sim/acting/dangle';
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
  const brim = (q: number) => h.part('head', q).add(v(-0.172, 0.082, 0.078).multiplyScalar(h.home.scale).applyQuaternion(h.facing('chest', q)));
  h.hand(t, 'R', 'rata', 6, { roll: 30, dev: 4 }).pin('R', t, t + hold, brim, { space: 'world', by: 'pinch', in: 9, out: 11 }).hand(t + hold - 6, 'R', 'santai', 8);
  return h.pose(t - 2, { bend: -4, hp: 3, hsq: 0 }, 8, 'soft');
}
/** Memukul tambur yang tergantung di pinggang kiri depan. `beats` = frame tiap pukulan, bergantian kanan dan kiri. */
export function drummer(stage: AnyStage, h: Human, beats: number[], from: number, to: number, hit?: (t: number) => void) {
  const seat = (t: number) => h.part('pelvis', t, [0.055, 0.02, 0.315]), tilt = new T.Quaternion().setFromEuler(new T.Euler(0.42, 0, 0.12));
  const body = (t: number) => h.facing('chest', t);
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
/**
 * Membidik `at` (ruang set). `up` 0..1: dari senapan menyilang di dada sampai popornya di bahu. Tangan kanan di pangkal popor, tangan
 * kiri di bawah laras, dan pipinya turun ke popor.
 */
export function aimRifle(stage: AnyStage, h: Human, from: number, to: number, at: (t: number) => T.Vector3, up: (t: number) => number, o: { /** miringnya badan saat membidik, derajat */ blade?: number } = {}) {
  const s = h.home.scale, m = new T.Matrix4(), basis = (z: T.Vector3, sky: T.Vector3) => { const x = v(0, 0, 0).crossVectors(sky, z).normalize(); return new T.Quaternion().setFromRotationMatrix(m.makeBasis(x, v(0, 0, 0).crossVectors(z, x), z)); };
  const gun = (t: number) => {
    const chest = h.part('chest', t), q = h.facing('chest', t), u = Math.min(1, Math.max(0, up(t))), body = (...a: V3) => v(...a).applyQuaternion(q);
    // Siap: laras ke kiri atas, menyilang dada. Bidik: popor di lekuk bahu kanan.
    const rest = chest.clone().add(body(-0.13, -0.27, 0.2).multiplyScalar(s)), qr = basis(body(0.62, 0.74, 0.26).normalize(), body(0, 0.1, 1));
    const butt = chest.clone().add(body(-0.135, -0.03, 0.105).multiplyScalar(s)), dir = world(h, at(t).clone(), t).sub(butt).normalize(), grip = butt.clone().addScaledVector(dir, 0.325 * s), qa = basis(dir, v(0, 1, 0));
    // Di tengah jalan senapannya didorong ke depan dulu, supaya tangannya tidak terjepit di dada.
    return { p: rest.lerp(grip, u).addScaledVector(dir, 0.055 * s * Math.sin(Math.PI * u)), q: qr.slerp(qa, u) };
  };
  // Saat senapannya terangkat genggamannya berputar, jadi di tengah jalan pergelangannya dilonggarkan.
  const firm = (t: number) => { const u = Math.min(1, Math.max(0, up(t))); return 1 - T.MathUtils.smoothstep(u, 0, 0.14) + T.MathUtils.smoothstep(u, 0.45, 0.85); };
  const along = (t: number) => v(0, 0, 1).applyQuaternion(gun(t).q).multiplyScalar(firm(t)), on = (far: number, low: number) => (t: number) => { const g = gun(t); return g.p.add(v(0, low, far).multiplyScalar(s).applyQuaternion(g.q)); }, hold = { space: 'world' as const, in: 0, out: 6, along };
  // Bahu kirinya maju ke arah sasarannya, jadi tangan kirinya sampai di bawah laras.
  h.layer('twist', from, to, (q) => -(o.blade ?? 26) * T.MathUtils.smoothstep(up(from + q), 0, 0.45), { in: 0, out: 8 });
  // Tangan kirinya menggenggam sejauh lengannya sampai: waktu senapannya terangkat selagi berlari, ia bergeser mundur di sepanjang kayunya.
  const fore = (t: number) => { const g = gun(t), sh = h.part('chest', t, [0.151, -0.02, 0]).clone(), spot = (far: number) => g.p.clone().add(v(0, -0.002, far).multiplyScalar(s).applyQuaternion(g.q)); let far = 0.18; while (far > 0.05 && spot(far).distanceTo(sh) > 0.565 * s) far -= 0.005; return spot(far); };
  h.pin('R', from, to, on(-0.03, -0.012), hold).pin('L', from, to, fore, hold).hand(from, 'A', 'genggam', 0.1, {}, 'cut');
  stage.things.prop(rifle, (t) => (t < from || t >= to ? null : { ...gun(t), s }));
  /** Ujung larasnya di dunia, untuk kilatan atau sorot kamera. */
  return { muzzle: on(0.95, 0.034), gun };
}
/**
 * Mengisi senapan sesudah menembak: kuncinya dibuka dengan sentakan, satu peluru diambil dari tas di pinggang kanan, didorong masuk,
 * lalu kuncinya ditutup. Senapannya dari `aimRifle` dengan `up` 0. Kembaliannya frame selesainya. `clumsy` = tangannya gemetar, lebih lama.
 */
export function reload(h: Human, aim: { gun: (t: number) => { p: T.Vector3; q: T.Quaternion } }, t: number, o: { slow?: number; clumsy?: number } = {}) {
  const s = h.home.scale, k = o.slow ?? 1, n = (f: number) => t + f * k, lock = (far: number, high: number, side = 0) => (q: number) => { const g = aim.gun(q); return g.p.add(v(side, high, far).multiplyScalar(s).applyQuaternion(g.q)); }, world = { space: 'world' as const };
  const bag = (q: number) => h.part('pelvis', q, [-0.165, 0.03, 0.085]);
  // Matanya turun ke kuncinya. Tangan kirinya tetap memegang senapannya.
  h.pin('R', n(0), n(9), lock(0.05, 0.055, -0.02), { ...world, in: 5 * k, out: 5 * k, by: 'pinch' }).pin('R', n(14), n(24), bag, { ...world, in: 6 * k, out: 6 * k, by: 'pinch' }).pin('R', n(30), n(44), (q) => lock(0.05 + 0.05 * T.MathUtils.smoothstep(q, n(34), n(38)), 0.05, -0.02)(q), { ...world, in: 7 * k, out: 6 * k, by: 'pinch' });
  h.hand(n(-3), 'R', 'cubit', 4).hand(n(13), 'R', 'kuncup', 5).hand(n(20), 'R', 'cubit', 4).hand(n(44), 'R', 'genggam', 6);
  // Tatapannya dari sikap badannya, bukan dari senapannya: orang tidak bisa menatap tangannya sendiri selagi tangannya dihitung.
  const low = (left: number, up: number, ahead: number) => (q: number) => beside(h, q, left, up, ahead);
  h.gaze(n(-2), low(-0.08, 1.12, 0.34), 0.16, 8).gaze(n(12), low(-0.22, 1.0, 0.24), 0.2, 7).gaze(n(26), low(-0.08, 1.12, 0.34), 0.16, 8);
  if (o.clumsy) h.tremble(n(10), n(44), o.clumsy, 9);
  return n(52);
}
/** Senapan di bahu kanan untuk berjaga sambil berjalan: popornya di telapak kanan, larasnya miring ke belakang lewat atas bahu. */
export function shoulderArms(stage: AnyStage, h: Human, from: number, to: number) {
  const s = h.home.scale, m = new T.Matrix4();
  const gun = (t: number) => {
    const chest = h.part('chest', t), q = h.facing('chest', t), body = (...a: V3) => v(...a).applyQuaternion(q), dir = body(-0.13, 0.78, -0.61).normalize(), butt = chest.add(body(-0.178, -0.27, 0.215).multiplyScalar(s));
    const x = v(0, 0, 0).crossVectors(body(0, 0.61, 0.78), dir).normalize();
    return { p: butt.clone().addScaledVector(dir, 0.334 * s), q: new T.Quaternion().setFromRotationMatrix(m.clone().makeBasis(x, v(0, 0, 0).crossVectors(dir, x), dir)), butt, dir };
  };
  h.pin('R', from, to, (t) => { const g = gun(t); return g.butt.addScaledVector(g.dir, 0.07 * s); }, { space: 'world', in: 0, out: 6, along: (t: number) => gun(t).dir }).hand(from, 'R', 'genggam', 0.1, {}, 'cut');
  stage.things.prop(rifle, (t) => { if (t < from || t >= to) return null; const { p, q } = gun(t); return { p, q, s }; });
  return h;
}
/**
 * Lentera jaga yang tergantung di satu tangan dan berayun mengikuti langkahnya. Letak tangannya ditulis seperti biasa (`pose`, `pin`).
 * Kembalian `flame` = letak apinya di ruang set, untuk `Lamps.glow`.
 */
export function carryLantern(stage: AnyStage, h: Human, side: 'L' | 'R', from: number, to: number) {
  const s = h.home.scale, hand = (t: number) => h.part(side, t), swing = new Dangle(stage.show, { from: hand, length: 0.3, nodes: 3, weight: 16, drag: 0.05, seed: h.home.seed });
  h.hand(from, side, 'genggam', 0.1, {}, 'cut');
  stage.things.prop(() => { const l = lantern(); l.light.removeFromParent(); return l.o; }, (t) => (t < from || t >= to ? null : { p: hand(t), q: swing.end(t).q, s }));
  return { flame: (t: number) => stage.inSet(hand(t).add(v(0, -0.23 * s, 0).applyQuaternion(swing.end(t).q))) };
}
