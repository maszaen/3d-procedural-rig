// Bundle with esbuild --platform=node. Distances are in metres, angles in degrees.
import assert from 'node:assert/strict';
import { DIM } from '../src/sim/dims';
import { Locomotion, V_WALK_MAX } from '../src/sim/locomotion';
import { Terrain } from '../src/sim/terrain';
import { Rig } from '../src/sim/rig';
import { captureWorldPose, createWorldPose } from '../src/sim/worldPose';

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
