// Bundle with esbuild --platform=node. Distances are in metres, angles in degrees.
import assert from 'node:assert/strict';
import { DIM } from '../src/sim/dims';
import { Locomotion, V_WALK_MAX } from '../src/sim/locomotion';
import { Terrain } from '../src/sim/terrain';
import { Rig } from '../src/sim/rig';
import { captureWorldPose, createWorldPose } from '../src/sim/worldPose';
import { Line3, Vector3 } from 'three';

const dt = 1 / 120;
function checkGait(speed: number, distance?: number) {
  const loco = new Locomotion(new Terrain());
  const rig = new Rig(loco);
  const pose = createWorldPose();
  if (distance) loco.moveTo(0, distance, speed);
  else loco.setVelocity(0, speed);

  let maxStanceGap = 0, maxAir = 0, maxSlip = 0, maxBend = 0;
  let legSin = 0, legCos = 0, armSin = 0, armCos = 0;
  const movingTime = distance ? 4 : 7;
  for (let tick = 0; tick < movingTime / dt; tick++) {
    loco.step(dt);
    rig.update(dt);
    // Velocity trials measure full strides. Target trials include starting and stopping.
    if (!distance && tick < 3 / dt) continue;
    captureWorldPose(loco, rig, pose);
    let gap = Infinity;
    for (const [i, leg] of loco.legs.entries()) {
      const heel = pose.soleHeel[i], toe = pose.soleToe[i];
      const clearance = Math.min(heel.y, toe.y) - DIM.limbR * 0.95;
      assert(clearance >= -0.001, `foot below ground at ${speed} m/s, tick ${tick}`);
      gap = Math.min(gap, clearance);
      if (leg.mode === 'stance') {
        maxStanceGap = Math.max(maxStanceGap, clearance);
        if (leg.stanceT > 0.04 && clearance < 0.005) {
          // The heel is the pivot on landing and the toe is the pivot on push-off.
          const pivot = leg.pitch > 0 ? heel : toe;
          const along = leg.pitch > 0 ? -DIM.heelBack : DIM.footLen;
          const x = leg.planted.x + along * Math.sin(leg.plantedYaw);
          const z = leg.planted.z + along * Math.cos(leg.plantedYaw);
          maxSlip = Math.max(maxSlip, Math.hypot(pivot.x - x, pivot.z - z));
        }
      } else {
        const thigh = pose.knee[i].clone().sub(pose.hip[i]);
        const shin = pose.ankle[i].clone().sub(pose.knee[i]);
        maxBend = Math.max(maxBend, thigh.angleTo(shin) * 180 / Math.PI);
      }
    }
    maxAir = Math.max(maxAir, gap);
    const shoulder = pose.shoulder[1], elbow = pose.elbow[1];
    const arm = Math.atan2(elbow.z - shoulder.z, shoulder.y - elbow.y);
    const sin = Math.sin(2 * Math.PI * loco.psi), cos = Math.cos(2 * Math.PI * loco.psi);
    legSin += rig.pose.thighPitch[0] * sin;
    legCos += rig.pose.thighPitch[0] * cos;
    armSin += arm * sin;
    armCos += arm * cos;
  }

  const phase = Math.atan2(legSin, legCos) - Math.atan2(armSin, armCos);
  const phaseError = Math.abs(Math.atan2(Math.sin(phase), Math.cos(phase))) * 180 / Math.PI;
  const label = `${speed} m/s, ${distance ? 'target' : 'steady'}`;
  console.log(label, 'stance mm', (maxStanceGap * 1000).toFixed(1), 'slip mm', (maxSlip * 1000).toFixed(1),
    'flight mm', (maxAir * 1000).toFixed(1), 'knee', Math.round(maxBend), 'arm phase', Math.round(phaseError));
  if (distance) {
    assert.equal(loco.state, 'idle');
    assert(Math.abs(loco.z - distance) < 0.04);
  } else {
    assert(phaseError < 22, `${label} opposite arm out of phase`);
  }
  assert(maxSlip < 0.006, `${label} foot sliding`);
  assert(maxStanceGap < 0.02, `${label} foot too high in stance`);
  if (speed < V_WALK_MAX) {
    assert(maxAir < 0.008, `${label} walk lost both contacts`);
    assert(maxBend > 35 && maxBend < 75, `${label} walking recovery`);
  } else {
    assert(maxAir > 0.015, `${label} run never leaves ground`);
    assert(maxBend > 88 && maxBend < 130, `${label} running recovery`);
  }
}
checkGait(1.55, 3.1);
checkGait(4.2, 6.5);
for (const speed of [0.7, 1.55, 1.95, 2.25, 3.5, 4.2, 6, 7.5]) checkGait(speed);

// A running stride: the foot trails and folds behind the hip, then lands under a bent knee.
for (const speed of [4.2, 5.6]) {
  const loco = new Locomotion(new Terrain());
  const rig = new Rig(loco);
  const pose = createWorldPose();
  const [leg] = loco.legs;
  let trailing = 0, landings = 0, planted = true;
  for (let tick = 0; tick < 6 / dt; tick++) {
    loco.setVelocity(0, speed);
    loco.step(dt);
    rig.update(dt);
    if (tick < 3 / dt) continue;
    captureWorldPose(loco, rig, pose);
    if (leg.mode === 'swing' && leg.s > 0.36 && leg.s < 0.42) {
      trailing++;
      assert(pose.ankle[0].z < pose.hip[0].z - 0.28, 'foot came through before it folded up');
    }
    if (leg.mode === 'stance' && !planted) {
      landings++;
      assert(rig.pose.kneeFlex[0] > 0.45, 'landed on a straight leg ' + rig.pose.kneeFlex[0]);
    }
    planted = leg.mode === 'stance';
  }
  assert(trailing > 5 && landings > 3, 'missing running strides');
}

// Stops, reversals and cuts out of a run, begun at every part of the stride.
function checkManoeuvre(name: string, vx: number, vz: number, jolt: number) {
  let maxJolt = 0, maxGap = 0, clearance = Infinity;
  for (let phase = 0; phase < 76; phase += 6) {
    const loco = new Locomotion(new Terrain());
    const rig = new Rig(loco);
    const pose = createWorldPose();
    const head = [new Vector3(), new Vector3()];
    const label = `${name}, phase ${phase}`;
    let leaned = 0;
    for (let tick = 0; tick < 390 + phase; tick++) {
      const after = tick - 200 - phase;
      if (after < 0) loco.setVelocity(0, 5.6);
      else if (vx || vz) loco.setVelocity(vx, vz);
      else loco.stopCommand();
      loco.step(dt);
      rig.update(dt);
      captureWorldPose(loco, rig, pose);
      const change = pose.headC.clone().add(head[1]).addScaledVector(head[0], -2).length() / dt ** 2;
      head[1].copy(head[0]);
      head[0].copy(pose.headC);
      if (after < 0) continue;
      maxJolt = Math.max(maxJolt, change);
      const shin = new Line3(pose.knee[1], pose.ankle[1]);
      const point = new Vector3(), closest = new Vector3();
      for (let k = 0; k <= 12; k++) {
        shin.closestPointToPoint(point.lerpVectors(pose.knee[0], pose.ankle[0], k / 12), true, closest);
        clearance = Math.min(clearance, point.distanceTo(closest));
      }
      loco.legs.forEach((leg, i) => {
        const gap = Math.min(pose.soleHeel[i].y, pose.soleToe[i].y) - DIM.limbR * 0.95;
        assert(gap > -0.001, `${label} foot below ground`);
        if (leg.mode === 'stance') maxGap = Math.max(maxGap, gap);
      });
      // The arms stay up until the run is really over.
      if (loco.speed > 1.2 || (vz < 0 && after < 100)) {
        assert(Math.min(...rig.pose.elbowFlex) > 0.7, `${label} arms dropped at ${after}`);
      }
      if (vz < 0) leaned = Math.max(leaned, new Vector3(0, 1, 0).applyQuaternion(pose.torsoQ).z * -1);
    }
    if (vz < 0) {
      assert(leaned > 0.2, `${label} did not lean into the new direction`);
      assert(loco.vz < -5.2 && Math.abs(loco.x) < 0.3, `${label} did not come straight back`);
    }
    if (!vx && !vz) assert.equal(loco.state, 'idle', `${label} did not stop`);
  }
  console.log(name, 'head jolt', Math.round(maxJolt), 'stance mm', (maxGap * 1000).toFixed(1), 'shins mm', (clearance * 1000).toFixed(0));
  assert(maxJolt < jolt, `${name} jerked the head`);
  assert(maxGap < 0.03, `${name} dragged a loaded foot`);
  assert(clearance > 1.7 * DIM.limbR, `${name} crossed the shins`);
}
checkManoeuvre('run stop', 0, 0, 120);
checkManoeuvre('run reversal', 0, -5.6, 120);
checkManoeuvre('run cut left', 5.6, 0, 190);
checkManoeuvre('run cut right', -5.6, 0, 190);
