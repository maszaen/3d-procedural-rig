/**
 * Rekaman gerak badan di tempat yang ikut bergerak: gerbong, perahu, punggung kuda. Letak sendi tiap bingkai disimpan terhadap
 * tempatnya (kiri, atas, depan, milimeter), jadi aksinya dihitung sekali lalu diputar pas di mana pun tempat itu berada.
 */
import * as T from 'three';
import { DIM } from './dims';
import { clamp } from './mathx';
import { createWorldPose, rebuildDerivedJoints, type WorldPose } from './worldPose';

/** Letak tempatnya di lantai dunia dan hadapnya, radian. */
export interface Ground { x: number; z: number; yaw: number }
/** Isi berkasnya: bingkai film pertama, lalu satu baris angka per bingkai. */
export interface PoseRows { from_: number; rows: number[][] }

const euler = new T.Euler(), turn = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), mm = (n: number) => Math.round(n * 1000);

/** Satu pose jadi satu baris angka, terhadap tempat berdirinya. */
export function packPose(p: WorldPose, { x, z, yaw }: Ground): number[] {
  const c = Math.cos(yaw), s = Math.sin(yaw), row: number[] = [];
  const at = (v: T.Vector3) => { const dx = v.x - x, dz = v.z - z; row.push(mm(dx * c - dz * s), mm(v.y), mm(dx * s + dz * c)); };
  const back = turn.setFromAxisAngle(UP, -yaw).clone(), torso = new T.Euler().setFromQuaternion(back.clone().multiply(p.torsoQ), 'YXZ'), head = new T.Euler().setFromQuaternion(back.clone().multiply(p.headQ), 'YXZ');
  at(p.pelvis);
  row.push(mm(torso.y), mm(torso.x), mm(torso.z));
  for (const pair of [p.knee, p.ankle, p.elbow, p.hand]) for (const v of pair) at(v);
  for (let i = 0; i < 2; i++) { const d = p.toe[i].clone().sub(p.ankle[i]).normalize(); row.push(mm(d.x * c - d.z * s), mm(d.y), mm(d.x * s + d.z * c)); }
  row.push(mm(head.y), mm(head.x));
  return row;
}

function decode(row: number[], out: WorldPose, { x, z, yaw }: Ground) {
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

/** Alat putar: `at(detik film)` = pose di dunia, `from` dan `to` = rentangnya. `place` = letak tempatnya pada detik itu. */
export function poseTake({ from_, rows }: PoseRows, fps: number, place: (t: number) => Ground) {
  const mixed: number[] = [];
  return {
    from: from_ / fps,
    to: (from_ + rows.length - 1) / fps,
    at(t: number, out = createWorldPose()) {
      const f = clamp(t * fps - from_, 0, rows.length - 1), i = Math.floor(f), u = f - i, a = rows[i], b = rows[Math.min(i + 1, rows.length - 1)];
      for (let k = 0; k < a.length; k++) mixed[k] = a[k] + (b[k] - a[k]) * u;
      return decode(mixed, out, place(t));
    },
  };
}
