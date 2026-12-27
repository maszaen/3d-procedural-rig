/**
 * Jatuh lemas: badannya diserahkan ke ragdoll aplikasi (`ragdollBaker.ts`), dari sikap dan lajunya tepat di saat itu, lalu direkam jadi
 * gerak pemain. Sesudah diam ia bisa dibiarkan tergeletak, atau bangun sendiri dengan mesin bangun yang sama dengan di Playtest.
 */
import * as T from 'three';
import { DIM } from '../dims';
import { smoothstep } from '../mathx';
import { bakeRagdollClip, unpackWorldPose, type BakedPoseFrame } from '../ragdollBaker';
import { Terrain } from '../terrain';
import { createWorldPose, copyWorldPose, type WorldPose } from '../worldPose';
import type { Human, V3 } from './human';
import { note } from './moveList';
import { BodyTake, takeFrame } from './take';

const DEG = Math.PI / 180, JOINTS = ['hip', 'knee', 'ankle', 'toe', 'shoulder', 'elbow', 'hand'] as const;

/** Sikapnya di frame `t`: ruang set, ukuran badan sebelum diskala, lantainya di 0. */
function poseOf(h: Human, t: number, floor: number): WorldPose {
  h.part('pelvis', t);
  const w = copyWorldPose(createWorldPose(), h.wp), m = h.space?.(t).clone().invert(), turn = new T.Quaternion(), s = h.home.scale, at = new T.Vector3();
  if (m) m.decompose(new T.Vector3(), turn, new T.Vector3());
  const pelvis = w.pelvis.clone(), base = pelvis.clone();
  if (m) base.applyMatrix4(m);
  base.y -= floor; base.multiplyScalar(1 / s);
  const move = (p: T.Vector3) => p.copy(at.copy(p).sub(pelvis).applyQuaternion(turn).add(base));
  for (const k of JOINTS) for (const p of w[k]) move(p);
  move(w.headC); move(w.neckBase); w.pelvis.copy(base); w.torsoQ.premultiply(turn); w.headQ.premultiply(turn); w.groundY = 0;
  return w;
}

export interface LimpOpts {
  /** Dorongannya, meter per detik di ruang set, di atas laju larinya sendiri. */
  push: V3;
  /** Titik kena dorongannya dari pinggul: tinggi 0,3 = dada. */
  high?: number;
  /** Bangun lagi sesudah tergeletak sekian detik. Tanpa ini ia tetap di tanah sampai gerak berikutnya. */
  rise?: number;
  /** Paling lama direkam, detik. */
  most?: number;
}
export interface Limp { from: number; to: number; /** punggungnya menghantam tanah */ hits: number; /** badannya diam */ still: number; /** mulai bangun */ up: number; at(t: number): T.Vector3; end: { x: number; z: number; yaw: number } }

/** Jatuhkan `h` di frame `t0`. */
export function fallLimp(h: Human, t0: number, o: LimpOpts): Limp {
  const s = h.home.scale, floor = h.get('y', t0), pose = poseOf(h, t0, floor), was = poseOf(h, t0 - 1, floor), v = pose.pelvis.clone().sub(was.pelvis).multiplyScalar(24), yaw0 = h.get('yaw', t0) * DEG, [px, py, pz] = o.push;
  const clip = bakeRagdollClip({
    terrain: new Terrain(), startX: pose.pelvis.x, startZ: pose.pelvis.z, headingDeg: yaw0 / DEG, fromExistingPose: pose, initialVx: v.x, initialVz: v.z, fps: 24,
    impulse: [px / s, py / s, pz / s], hitPointOffset: [0, o.high ?? 0.3, 0], includeRevive: o.rise !== undefined, maxSeconds: o.most ?? (o.rise ?? 1.5) + 6, config: { autoReviveDelay: o.rise ?? 1, ragdollMaxDuration: 1.7 },
  });
  const wp = createWorldPose(), q = takeFrame(), take = new BodyTake(t0, s), rows: Array<{ p: T.Vector3; chest: number }> = [], face = new T.Vector3(), last = clip.frames.length - 1;
  let hits = 0, up = last, yaw = yaw0;
  const load = (f: BakedPoseFrame) => unpackWorldPose(f, wp);
  clip.frames.forEach((f, n) => { load(f); rows.push({ p: wp.pelvis.clone(), chest: wp.neckBase.y }); if (!hits && wp.pelvis.y < 0.24) hits = n; });
  const still = Math.max(hits, Math.min(clip.settleFrame, last));
  if (o.rise !== undefined) { up = still; while (up < last && rows[up].p.distanceTo(rows[still].p) < 0.02 && Math.abs(rows[up].chest - rows[still].chest) < 0.03) up++; }
  const end = o.rise !== undefined ? clip.endPlacement.heading * DEG : yaw0, by = Math.atan2(Math.sin(end - yaw0), Math.cos(end - yaw0)), foot: [number, number] = [yaw0, yaw0];
  clip.frames.forEach((f, n) => {
    load(f);
    yaw = yaw0 + by * smoothstep(up, Math.max(up + 1, last), n);
    q.pelvis.copy(wp.pelvis).multiplyScalar(s); q.pelvis.y += floor; q.torso.copy(wp.torsoQ); q.head.copy(wp.headQ); q.axis.subVectors(wp.hip[0], wp.hip[1]).normalize(); q.yaw = yaw; q.floor = floor;
    for (const i of [0, 1] as const) {
      q.knee[i].subVectors(wp.knee[i], wp.pelvis); q.ankle[i].subVectors(wp.ankle[i], wp.pelvis); q.elbow[i].subVectors(wp.elbow[i], wp.pelvis); q.hand[i].subVectors(wp.hand[i], wp.pelvis); q.toe[i].subVectors(wp.toe[i], wp.ankle[i]).normalize();
      face.copy(q.toe[i]).setY(0);
      if (face.length() > 0.5) { const a = Math.atan2(face.x, face.z); foot[i] += Math.atan2(Math.sin(a - foot[i]), Math.cos(a - foot[i])); }
      q.foot[i] = foot[i]; q.down[i] = n === last && o.rise !== undefined && wp.ankle[i].y < DIM.ankleH + 0.03 ? 1 : 0;
    }
    take.push(q);
  });
  h.perform(take, { in: 1, out: 8, arms: [1, 1], limbs: 3, hold: o.rise === undefined, limp: { until: up, out: Math.max(6, last - up) } });
  note(h, t0, 'jatuh lemas', `terdorong ${Math.hypot(px, pz).toFixed(1)} m/dtk${o.rise === undefined ? ', tergeletak' : ', lalu bangun sendiri'}`);
  return { from: t0, to: t0 + last, hits: t0 + hits, still: t0 + still, up: t0 + up, at: (t) => take.at(t).pelvis.clone(), end: { x: take.at(take.to).pelvis.x, z: take.at(take.to).pelvis.z, yaw: (yaw0 + by) / DEG } };
}
