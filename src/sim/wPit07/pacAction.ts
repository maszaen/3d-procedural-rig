import * as T from 'three';
import { DIM } from '../dims';
import { Locomotion } from '../locomotion';
import { solveTwoBone } from '../mathx';
import { Rig } from '../rig';
import { Terrain } from '../terrain';
import { StickmanView } from '../view';
import { pacUniform } from './pacUniform';
import { pacMustache } from './pacMustache';
import { blendBakedWorldPoses, captureWorldPose, createWorldPose, rebuildDerivedJoints } from '../worldPose';
import { cuts, fps } from './operatorCues.json';
import { makeSack, topRight, bottomRight, glove, spout } from './pacBag';
import { mixing } from './pacMix';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const ease = (t: number, a: number, b: number) => T.MathUtils.smoothstep(t, a, b);
const distance = 1.15, heading = .22;
const c = Math.cos(heading), s = Math.sin(heading);
const finish = v(0, 0, distance);
const start = finish.clone().sub(v(s, 0, c).multiplyScalar(distance));

// Bake the same locomotor used by Rigmo's procedural walk on a local copy of
// the flat service pad. Rendering an arbitrary frame must never advance a gait.
function approach() {
  const loco = new Locomotion(new Terrain());
  loco.reset(start.x, start.z, heading);
  const rig = new Rig(loco);
  const tick = () => {
    loco.step(1 / 120);
    rig.update(1 / 120);
  };
  for (let i = 0; i < 72; i++) tick();
  loco.moveTo(finish.x, finish.z, .67, false, 0);
  const poses = Array.from({ length: 57 }, () => {
    const p = captureWorldPose(loco, rig, createWorldPose());
    for (let j = 0; j < 5; j++) tick();
    return p;
  });
  const pose = createWorldPose();
  function sample(f: number) {
    const u = T.MathUtils.clamp(f, 0, poses.length - 1);
    const i = Math.min(poses.length - 2, Math.floor(u));
    return blendBakedWorldPoses(poses[i], poses[i + 1], u - i, pose);
  }
  return { rig, sample };
}

export function pacAction(root: T.Group) {
  const drum = root.getObjectByName('Drum biru')!;
  const stage = new T.Group();
  stage.name = 'Penyiapan larutan PAC';
  drum.parent!.add(stage);
  stage.rotation.y = Math.PI - .44;
  stage.position.set(-1.26, 0, 1.58).sub(finish.clone().applyQuaternion(stage.quaternion));
  stage.translateZ(.11);
  const view = new StickmanView();
  const wardrobe = pacUniform(view);
  const smile = pacMustache(view);
  view.group.name = 'Budi • operator PAC';
  view.group.userData.keepSurface = true;
  const { sack, deform } = makeSack();
  stage.add(view.group, sack);
  glove(sack, true);
  glove(sack, false);
  const { rig, sample } = approach();
  rig.face.setExpression('neutral');
  const left = v(), right = v(), hipAxis = v(c, 0, -s);
  const tiltQ = new T.Quaternion(), spin = new T.Euler();
  const rollQ = new T.Quaternion(), seamAxis = v(0, 1, 0);
  const mark = cuts[5];
  // Carry the load across the body with both grips on the right seam.
  // Guide the mouth forward with the left hand and lift the base with the right.
  function hold(f: number, pelvis: T.Vector3) {
    const t = f / fps;
    const planted = ease(f, -13, 0);
    const brace = ease(f, -32, -12);
    const reach = ease(f, -1, 25);
    const turn = ease(f, -6, 31);
    const strain = ease(f, 27, 39);
    const wobble = strain * (.014 * Math.sin(t * 5.4) + .008 * Math.cos(t * 8.6));
    // On the last stride, bring the hanging edge level with the rim before
    // extending either arm. Keep the open end uphill until both feet settle.
    const angle = .83 + .565 * brace + .247 * turn + wobble;
    const yaw = 1.46 - .15 * ease(f, -9, 28) + .016 * Math.sin(t * 3) * strain;
    rollQ.setFromAxisAngle(seamAxis, -2.46 - .47 * brace + .22 * turn);
    tiltQ.setFromEuler(spin.set(angle, yaw, 0, 'YXZ')).multiply(rollQ);
    left.set(
      .182 + pelvis.x * (1 - planted) - .037 * reach,
      // Lower the mouth only after the belly has cleared the drum rim.
      1.13 + (pelvis.y - .926) * .76 * (1 - planted) - .009 * ease(f, 8, 30),
      .284 + T.MathUtils.lerp(pelvis.z, distance, planted) + .066 * reach + wobble * .17,
    );
    sack.quaternion.copy(tiltQ);
    sack.position.copy(topRight).applyQuaternion(tiltQ).negate().add(left);
    right.copy(bottomRight).applyQuaternion(tiltQ).add(sack.position);
    return { brace, turn };
  }
  // Sample the mouth in drum space, including its arc during the initial tip.
  const toDrum = stage.position.clone().sub(drum.position);
  function release(f: number) {
    hold(f, finish);
    return spout.clone().applyQuaternion(tiltQ).add(sack.position).applyQuaternion(stage.quaternion).add(toDrum);
  }
  const pour = mixing(drum, release, fps);
  return (n: number) => {
    const f = n - mark, t = f / fps;
    stage.visible = n >= cuts[3] && n < cuts[7];
    pour(f, n / fps, stage.visible);
    if (!stage.visible) return;
    const step = (f + 58) * .89;
    const p = sample(step);
    const plant = ease(step, 37, 51);
    const lean = ease(f, -1, 25);
    const twist = ease(f, -4, 31);
    const breath = Math.sin(t * 3.2 + .64);
    // Broaden the stance only during swing. Both loaded soles then remain
    // locked as the pelvis lowers and the weight moves to the front boot.
    for (let i = 0; i < 2; i++) {
      const offset = i === 0 ? ease(step, 29, 36) : ease(step, 37, 43);
      const delta = v(i ? -.056 : .049, 0, i ? -.069 : .046).multiplyScalar(offset);
      p.ankle[i].add(delta);
      p.toe[i].add(delta);
    }
    p.pelvis.x += .016 * lean;
    // Sink on the last step, then brace through the legs before tipping.
    // Keep his face and helmet above the upper fold of the load.
    p.pelvis.y -= .026 - .004 * plant + .009 * Math.sin(Math.PI * plant) - .0025 * breath;
    p.pelvis.z -= .007 * lean;
    p.torsoQ.slerp(tiltQ.setFromEuler(spin.set(.078, .07, -.024, 'YXZ')), .49 + .51 * plant);
    p.torsoQ.multiply(tiltQ.setFromEuler(spin.set(.039 + .112 * lean, .143 * twist, .049 * twist, 'YXZ')));
    p.headQ.setFromEuler(spin.set(.245 + .055 * ease(f, -24, 6) + .01 * breath,
      .04 + .048 * Math.sin(t * 1.68) - .11 * twist, .037 * twist, 'YXZ'));
    rebuildDerivedJoints(p, hipAxis);
    const { brace, turn } = hold(f, p.pelvis);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      solveTwoBone(p.hip[i], p.ankle[i], DIM.thigh, DIM.shin, v(s + .1 * side, 0, c), p.knee[i], p.ankle[i]);
      const pole = i ? v(-.91, -.9, -.85) : v(1.38 - .62 * brace, -.75 - .25 * brace, -.55);
      solveTwoBone(p.shoulder[i], i ? right : left, DIM.upperArm, DIM.foreArm, pole, p.elbow[i], p.hand[i]);
    }
    rebuildDerivedJoints(p, hipAxis);
    deform(turn, ease(f, 15, 177), t);
    rig.face.sampleAt(n / fps);
    // Lift one corner as the bag tips, reaching the full smile just after the pour begins.
    smile(ease(f, 17, 29) * (1 - .08 * ease(f, 40, 55)));
    view.applyWorldPose(p, rig);
    wardrobe.updateWorld(p);
  };
}
