/** Browser test. Run await import('/scripts/test-mounted-terrain.ts') on Vite. */
import { Quaternion, Vector3 } from 'three';
import { ActionMachine } from '../src/sim/actionMachine';
import { DIM } from '../src/sim/dims';
import { REDROCK } from '../src/sim/frontier';
import { HorseLocomotion } from '../src/sim/horseLocomotion';
import { HorseModel, HORSE_DIM } from '../src/sim/horseModel';
import { HorseMountController } from '../src/sim/horseRider';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { buildTerrain } from '../src/sim/world';

const terrain = buildTerrain('town');
const model = new HorseModel();
const up = new Vector3(0, 1, 0);
const dt = 1 / 120;
const anchors = {
  seat: new Vector3(), bodyQuat: new Quaternion(), stirrupL: new Vector3(), stirrupR: new Vector3(),
  pommel: new Vector3(), cantle: new Vector3(), croupTop: new Vector3(), neckMid: new Vector3(), reinsGrip: new Vector3(),
};

function ride(route: 'left' | 'right' | 'up' | 'down', riderTicks: 1 | 5) {
  const turn = route === 'left' ? 1 : route === 'right' ? -1 : 0;
  const speed = turn ? 9.8 : 14;
  const yaw = turn < 0 ? 0 : Math.PI / 2;
  const x = turn ? REDROCK.canyonX - (turn > 0 ? 8.5 : 0)
    : (route === 'up' ? REDROCK.deckX0 - REDROCK.rampLen : REDROCK.deckX1) - 6;
  const z = REDROCK.roadZ - (turn < 0 ? 8.5 : 0);
  const horse = new HorseLocomotion(terrain);
  const actor = new Locomotion(terrain);
  const rig = new Rig(actor);
  const actions = new ActionMachine(actor, rig);
  const mount = new HorseMountController();
  horse.autonomousRoam = false;
  horse.setIdlePersona(0.341);
  const x0 = x - speed * Math.sin(yaw), z0 = z - speed * Math.cos(yaw);
  horse.reset(x0, z0, yaw, terrain.heightAt(x0, z0));
  horse.vx = speed * Math.sin(yaw);
  horse.vz = speed * Math.cos(yaw);
  horse.speed = speed;
  horse.applyToModel(model);
  mount.setMountedImmediate(actor, rig, actions, horse, model);

  let maxSlip = 0, maxSwing = 0, lean = 0, samples = 0;
  const prevHoof = Array.from({ length: 4 }, () => new Vector3());
  for (let tick = -119; tick < 240; tick++) {
    const check = (ok: boolean, what: string) => {
      if (!ok) throw new Error(route + ' @ ' + tick + ' (' + 120 / riderTicks + ' Hz) ' + what);
    };
    const dir = yaw + turn * Math.PI / 2 * Math.max(0, Math.min(1, (tick - 15) / 60));
    horse.setVelocityCommand(speed * Math.sin(dir), speed * Math.cos(dir));
    horse.step(dt);
    if (tick >= 0 && !turn) {
      // A distant landing point up a ramp must not get pushed to the edge as if it hit a wall.
      horse.curSnap.hooves.forEach((hoof, i) => {
        const relative = new Vector3(hoof.x - horse.x, hoof.y - horse.groundY, hoof.z - horse.z);
        if (tick) maxSwing = Math.max(maxSwing, relative.distanceTo(prevHoof[i]));
        prevHoof[i].copy(relative);
      });
      check(maxSwing < 0.18, 'hoof target jumped ' + maxSwing);
    }
    if (tick % riderTicks) continue;
    horse.applyToModel(model);
    mount.step(dt * riderTicks, actor, rig, actions, horse, model, horse.heading + Math.PI);
    if (tick < 0) continue;
    const pose = mount.curRiderPose;
    model.getRiderWorldAnchors(anchors);
    const inv = anchors.bodyQuat.clone().invert();
    const hip = pose.pelvis.clone().sub(anchors.seat).applyQuaternion(inv);
    maxSlip = Math.max(maxSlip, Math.abs(hip.x));
    check(maxSlip < 0.005 && hip.y > 0.11 && hip.y < 0.19 && Math.abs(hip.z + 0.025) < 0.015, 'seat drift');
    const torso = up.clone().applyQuaternion(pose.torsoQ).applyAxisAngle(up, -horse.heading);
    if (tick >= 80 && tick <= 140) {
      lean += Math.atan2(torso.z, torso.y) * 180 / Math.PI;
      samples++;
    }
    if (turn && tick >= 55 && Math.abs(horse.curSnap.bodyRollDeg) > 8) {
      check(turn * torso.x > 0.045, 'leaned out of turn');
    }
    for (let i = 0; i < 2; i++) {
      const tread = i === 0 ? anchors.stirrupL : anchors.stirrupR;
      const sole = pose.soleAnkle[i].clone().lerp(pose.soleToe[i], 0.4).sub(tread).applyQuaternion(inv);
      check(Math.hypot(sole.x, sole.z) < 0.035 && Math.abs(sole.y - DIM.limbR * 0.95) < 0.02, 'missed stirrup ' + i);
      check(pose.hand[i].distanceTo(anchors.reinsGrip) < 0.19, 'lost grip ' + i);
      check(Math.abs(pose.hip[i].distanceTo(pose.knee[i]) - DIM.thigh) < 1e-6, 'thigh length');
      check(Math.abs(pose.knee[i].distanceTo(pose.ankle[i]) - DIM.shin) < 1e-6, 'shin length');
    }
    const joints = model.getComputedJoints();
    for (let i = 0; i < 4; i++) {
      const upper = i < 2 ? HORSE_DIM.frontUpperLen : HORSE_DIM.hindUpperLen;
      const lower = i < 2 ? HORSE_DIM.frontLowerLen : HORSE_DIM.hindLowerLen;
      check(Math.abs(joints.top[i].distanceTo(joints.mid[i]) - upper) < 1e-6, 'horse upper length');
      check(Math.abs(joints.mid[i].distanceTo(joints.fetlock[i]) - lower) < 1e-6, 'horse lower length');
      const foot = model.group.localToWorld(joints.hoof[i].clone());
      const gap = foot.y - terrain.heightAt(foot.x, foot.z);
      check(gap > -0.003 && gap < 0.38, 'hoof clearance ' + i + ' = ' + gap);
    }
  }
  const avg = lean / samples;
  if (turn && (horse.heading - yaw) * turn < 1.45) throw new Error('turn incomplete');
  if (route === 'up' && (avg < 28 || horse.groundY < REDROCK.deckH - 0.01)) throw new Error('uphill posture');
  if (route === 'down' && (avg > 14 || horse.groundY > 0.01)) throw new Error('downhill posture');
  console.log('OK', route, 120 / riderTicks, 'Hz, lean', avg.toFixed(1), 'deg, lateral drift', (maxSlip * 1000).toFixed(1), 'mm');
}

for (const route of ['left', 'right', 'up', 'down'] as const) {
  ride(route, 1);
  ride(route, 5);
}
model.dispose();
