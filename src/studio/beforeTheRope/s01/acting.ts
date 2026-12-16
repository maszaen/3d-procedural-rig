import * as T from 'three';
import { createWorldPose, rebuildDerivedJoints } from '../../../sim/worldPose';
import { solveTwoBone } from '../../../sim/mathx';
import { DIM } from '../../../sim/dims';
import type { Rig } from '../../../sim/rig';
import type { StickmanView } from '../../../sim/view';
import type { Wardrobe } from '../../models';
import { ease, vec, type V } from '../../../sim/blackwood/props';

export type Performer = { rig: Rig; view: StickmanView; wardrobe?: Wardrobe };
export const point = (o: T.Object3D) => o.getWorldPosition(new T.Vector3());
export const xyz = (v: T.Vector3): V => [v.x, v.y, v.z];
export const mix = (a: V, b: V, t: number): V => xyz(vec(a).lerp(vec(b), t));
export const pulse = (t: number, a: number, b: number, c: number, d: number) => ease(a, b, t) - ease(c, d, t);
export const deg = Math.PI / 180;
const wp = createWorldPose();

// A planted performance is expressed in world metres. Re-solve elbows and knees
// against the grip, cloth, support surface and foot marks on each sample.
export function planted(
  actor: Performer,
  hips: V,
  yaw: number,
  lean: number,
  look: number,
  pitch: number,
  ground: number,
  left?: V,
  right?: V,
  feet?: [V, V],
  roll = 0,
) {
  const { view, wardrobe } = actor;
  const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw * deg);
  wp.pelvis.set(...hips);
  wp.groundY = ground;
  wp.torsoQ.setFromEuler(new T.Euler(lean * deg, yaw * deg, roll * deg, 'YXZ'));
  wp.headQ.setFromEuler(new T.Euler(pitch * deg, look * deg, roll * 0.6 * deg, 'YXZ'));
  rebuildDerivedJoints(wp);
  for (const i of [0, 1]) {
    const s = i === 0 ? 1 : -1;
    const local = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyQuaternion(q);
    const target = i === 0 ? left : right;
    const grip = target ? vec(target) : local(s * 0.205, -0.21, 0.102).add(wp.pelvis);
    solveTwoBone(wp.shoulder[i], grip, DIM.upperArm, DIM.foreArm, local(s * 0.45, -1, -0.56), wp.elbow[i], wp.hand[i]);
    const ankle = feet
      ? vec(feet[i])
      : local(s * 0.132, 0, s * 0.05)
          .add(wp.pelvis)
          .setY(ground + DIM.ankleH);
    solveTwoBone(wp.hip[i], ankle, DIM.thigh, DIM.shin, local(0.21 * s, 0, 1), wp.knee[i], wp.ankle[i]);
    wp.toe[i].copy(wp.ankle[i]).add(local(0.15 * s, 0, 1));
  }
  rebuildDerivedJoints(wp);
  view.applyWorldPose(wp, actor.rig);
  wardrobe?.updateWorld(wp);
}

// Extra articulation only on the fingers used for the exchange across the yard.
export function promise(view: StickmanView, amount: number, yaw: number) {
  const h = view.hands[1];
  let fingers = h.getObjectByName('Three hundred');
  if (!fingers) {
    fingers = new T.Group();
    fingers.name = 'Three hundred';
    h.add(fingers);
    for (let i = -1; i <= 1; i++) {
      const finger = new T.Mesh(new T.CapsuleGeometry(0.276, 1.42 - 0.19 * Math.abs(i), 4, 8), h.material);
      finger.rotation.z = -i * 0.138;
      finger.position.set(i * 0.63, 1.39, 0.04);
      fingers.add(finger);
    }
  }
  fingers.rotation.y = yaw;
  fingers.visible = amount > 0;
  fingers.scale.y = Math.max(0.001, amount);
}
