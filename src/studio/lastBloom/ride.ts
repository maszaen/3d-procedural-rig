import { HorseLocomotion } from '../../sim/horseLocomotion';
import { HorseMountController } from '../../sim/horseRider';
import { HorseModel } from '../../sim/horseModel';
import { Locomotion } from '../../sim/locomotion';
import { buildTerrain } from '../../sim/world';
import { Rig } from '../../sim/rig';
import { ActionMachine } from '../../sim/actionMachine';
import { copyWorldPose, createWorldPose } from '../../sim/worldPose';
import { H, S, Z, V, approach } from './marks';

// Ride west from Redrock toward the crossing. Warm up the Playtest gait
// before the first camera frame. One 24 fps sample for every five physics steps.
export function bake(model: HorseModel) {
  const ground = buildTerrain('town');
  const horse = new HorseLocomotion(ground),
    human = new Locomotion(ground);
  const rig = new Rig(human),
    act = new ActionMachine(human, rig),
    mount = new HorseMountController();
  horse.autonomousRoam = false;
  horse.setIdlePersona(0.341);
  horse.reset(198.83, 23.5, -Math.PI / 2, 0);
  horse.vx = -13.45;
  horse.speed = 13.45;
  mount.setMountedImmediate(human, rig, act, horse, model);
  const cache = [],
    runIn = [];
  for (let tick = -approach * 5; tick <= 648 * 5; tick++) {
    const t = tick / 120;
    const turn = S(22.05, 25.62, t) * 3.04;
    const speed = V - 3.15 * S(21.95, 23.5, t) + 2 * S(25, 27, t);
    if (t < 6.45) {
      const theta = (Math.PI / 2) * S(5.0, 6.35, t);
      const roadSpeed = 13.45 - 7.3 * S(3.45, 5.36, t) + 2.8 * S(6.12, 6.65, t);
      horse.setVelocityCommand(-roadSpeed * Math.cos(theta), -roadSpeed * Math.sin(theta));
    } else if (t <= 22) horse.setVelocityCommand((H - horse.x) * 2.05, -V + 2.5 * (Z(t) - horse.z));
    else horse.setVelocityCommand(Math.sin(turn) * speed, -Math.cos(turn) * speed);
    horse.setMountWeightReaction(
      0,
      0.045 * (S(8.85, 9.1, t) - S(9.1, 9.4, t)) + 0.062 * (S(21.72, 21.86, t) - S(21.86, 22.17, t)),
    );
    horse.step(1 / 120);
    if (tick % 5) continue;
    horse.applyToModel(model);
    mount.gazeYaw = -0.65 * (S(5.4, 6.12, t) - S(6.59, 7.23, t)) - 0.74 * S(7.97, 8.52, t) * (1 - S(10, 11, t));
    mount.step(1 / 24, human, rig, act, horse, model, horse.heading + Math.PI);

    const snap = horse.curSnap;
    const sample = {
      snap: { ...snap, hoovesWorld: snap.hooves.map((p) => ({ ...p })) },
      ride: copyWorldPose(createWorldPose(), mount.curRiderPose),
      speed: horse.speed,
    };
    if (tick < 0) runIn.push(sample);
    else cache.push(sample);
  }
  return Object.assign(cache, { runIn });
}
