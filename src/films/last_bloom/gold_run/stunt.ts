/** Gerak Caleb di luar pelana: berdiri di punggung kuda, lompat ke gerbong, ambil emas, lompat balik.
 *  Posisi sendi per bingkai disimpan dalam kerangka gerbong emas (kiri, atas, depan; mm), lalu dibawa ke dunia. */
import * as T from 'three';
import { createWorldPose, rebuildDerivedJoints, type WorldPose } from '../../../sim/worldPose';
import { DIM } from '../../../sim/dims';
import { FPS, clamp, goldCar } from './marks';
import data from './stunt.json';

const { from_: FROM, rows } = data as { from_: number; rows: number[][] };
export const STUNT = { from: FROM / FPS, to: (FROM + rows.length - 1) / FPS };
const euler = new T.Euler(), turn = new T.Quaternion(), UP = new T.Vector3(0, 1, 0);

function decode(row: number[], out: WorldPose, yaw: number, x: number, z: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (v: T.Vector3, k: number) => {
    const a = row[k] / 1000, b = row[k + 2] / 1000;
    return v.set(x + a * c + b * s, row[k + 1] / 1000, z - a * s + b * c);
  };
  turn.setFromAxisAngle(UP, yaw);
  at(out.pelvis, 0);
  out.torsoQ.setFromEuler(euler.set(row[4] / 1000, row[3] / 1000, row[5] / 1000, 'YXZ')).premultiply(turn);
  out.headQ.setFromEuler(euler.set(row[37] / 1000, row[36] / 1000, 0, 'YXZ')).premultiply(turn);
  for (let i = 0; i < 2; i++) {
    at(out.knee[i], 6 + 3 * i);
    at(out.ankle[i], 12 + 3 * i);
    at(out.elbow[i], 18 + 3 * i);
    at(out.hand[i], 24 + 3 * i);
    const k = 30 + 3 * i, a = row[k] / 1000, b = row[k + 2] / 1000;
    out.toe[i].set(a * c + b * s, row[k + 1] / 1000, -a * s + b * c).multiplyScalar(DIM.footLen).add(out.ankle[i]);
  }
  out.groundY = Math.min(out.ankle[0].y, out.ankle[1].y) - DIM.ankleH;
  rebuildDerivedJoints(out);
  return out;
}

const mixed: number[] = [];
export function stuntPose(t: number, out = createWorldPose()) {
  const f = clamp(t * FPS - FROM, 0, rows.length - 1), i = Math.floor(f), u = f - i;
  const a = rows[i], b = rows[Math.min(i + 1, rows.length - 1)], car = goldCar(t);
  for (let k = 0; k < a.length; k++) mixed[k] = a[k] + (b[k] - a[k]) * u;
  return decode(mixed, out, car.yaw, car.x, car.z);
}
