/**
 * Pekerjaan tangan orang yang duduk sendirian: meraut kayu dengan pisau. Kedua tangannya bekerja di depan dadanya, matanya di pekerjaannya,
 * dan ia berhenti sendiri sebentar untuk meniup serutannya. Kembaliannya letak bendanya, dunia.
 */
import * as T from 'three';
import { smoothstep } from '../mathx';
import type { Human, V3 } from './human';
import { before } from './moves';
import { note } from './moveList';

export interface WhittleOpts { /** satu sayatan, frame */ every?: number; /** tangan yang memegang pisaunya */ knife?: 'L' | 'R'; /** letak kayunya di ruang dada: [ke kiri, ke atas, ke depan] */ at?: V3; in?: number; out?: number }
/** Meraut sebatang kayu dari `t0` sampai `t1`: sayatannya menjauh dari badannya, sekali-sekali kayunya diputar. */
export function whittle(h: Human, t0: number, t1: number, o: WhittleOpts = {}) {
  const K = o.knife ?? 'R', S = K === 'R' ? 'L' : 'R', sd = S === 'L' ? 1 : -1, every = o.every ?? 22, [x, y, z] = o.at ?? [0.05, -0.32, 0.34], pins = { in: o.in ?? 0, out: o.out ?? 10, space: 'world' as const };
  const stroke = (t: number) => { const n = Math.floor((t - t0) / every), u = (t - t0) / every - n, rest = n % 5 === 4 ? 0.25 : 1; return { push: rest * (smoothstep(0.08, 0.5, u) - smoothstep(0.56, 0.98, u)), lift: rest * Math.max(0, Math.sin((u - 0.52) * Math.PI * 2)) * (u > 0.52 ? 1 : 0), turn: n * 0.8 + 0.8 * smoothstep(0.6, 0.9, u) }; };
  const body = (t: number, p: V3) => h.part('chest', t, p), dir = (t: number, d: V3) => new T.Vector3(...d).applyQuaternion(h.facing('chest', t)).normalize();
  const wood = (t: number) => body(t, [x + 0.075 * sd, y, z - 0.03]), way = (t: number) => dir(t, [-0.8 * sd, 0.06, 0.5]);
  const blade = (t: number) => { const { push, lift } = stroke(t); return wood(t).addScaledVector(way(t), 0.085 + 0.085 * push).add(dir(t, [0, 1, 0]).multiplyScalar(0.036 + 0.028 * lift)); }, edge = (t: number) => dir(t, [0.8 * sd, 0.45, -0.1]);
  h.pin(S, t0, t1, wood, { ...pins, along: way, tool: true }).hand(t0, S, 'genggam', 1, {}, 'cut'); h.pin(K, t0, t1, blade, { ...pins, along: edge, tool: true }).hand(t0, K, 'genggam', 1, {}, 'cut');
  h.gaze(t0, before(h, 0, -0.4, 0.3), 0.55, 1);
  note(h, t0, 'meraut kayu', `pisau di tangan ${K === 'R' ? 'kanan' : 'kiri'}`);
  const frame = (y1: T.Vector3, z1: T.Vector3) => { const b = y1.clone().normalize(), c = z1.clone().addScaledVector(b, -z1.dot(b)).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(b, c), b, c)); };
  return {
    /** Kayunya: batangnya searah +y, dari genggaman tangannya. */
    wood: (t: number) => ({ p: h.part(S, t), q: frame(way(t), dir(t, [0, 0, 1])).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), stroke(t).turn)) }),
    /** Pisaunya (`beltKnife`): bilahnya searah +z, punggungnya ke +y. */
    knife: (t: number) => { const e = edge(t), up = dir(t, [-0.3 * sd, 0.9, -0.2]); up.addScaledVector(e, -up.dot(e)).normalize(); return { p: h.part(K, t), q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(up, e), up, e)) }; },
    /** Frame tiap sayatannya: untuk bunyi dan serutan yang jatuh. */
    cuts: Array.from({ length: Math.floor((t1 - t0) / every) }, (_, n) => t0 + (n + 0.3) * every).filter((_, n) => n % 5 !== 4),
  };
}
