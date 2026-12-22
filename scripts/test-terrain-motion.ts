/** Browser test. Run await import('/scripts/test-terrain-motion.ts') on Vite. */
import { Raycaster, Vector3 } from 'three';
import { DIM } from '../src/sim/dims';
import { Terrain } from '../src/sim/terrain';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { captureWorldPose, createWorldPose } from '../src/sim/worldPose';
import { HorseLocomotion } from '../src/sim/horseLocomotion';
import { HorseModel, HORSE_DIM } from '../src/sim/horseModel';

const dt = 1 / 120;
function check(ok: boolean, message: string) {
  if (!ok) throw new Error(message);
}
function turn(tick: number, side: number) {
  return side * Math.min(1, Math.max(0, (tick - 10) / 60)) * Math.PI * 0.55;
}

function human(speed: number, path: 'turn' | 'slope' | 'stairs', side: number) {
  const terrain = new Terrain();
  const walk = speed < 2;
  const yaw = -side * Math.PI / 2;
  const start = -22;
  const z = path === 'stairs' ? 5 - (walk ? 1.42 : 2.5) : path === 'slope' ? 5 - (walk ? 1.8 : 4) : 5;
  if (path === 'stairs') {
    terrain.addStairs(start, side > 0 ? 5 : 8.06, yaw, 9, 0.165, 0.34, 3.2);
    terrain.addBox(start, side > 0 ? 20.06 : -7, 12, 24, 1.485);
  }
  if (path === 'slope') terrain.addRamp(start, 5, 14, 10, 14 * 0.28, yaw, false);
  const l = new Locomotion(terrain);
  l.reset(start, z, 0, terrain.heightAt(start, z));
  const rig = new Rig(l);
  const pose = createWorldPose();
  const step = (angle: number) => {
    l.setVelocity(speed * Math.sin(angle), speed * Math.cos(angle));
    l.step(dt);
    rig.update(dt);
  };
  const warm = path === 'stairs' ? 400 : walk ? 100 : 124;
  for (let i = 0; i < warm && (path !== 'stairs' || l.z < 4.51); i++) step(0);
  const label = [speed, path, side].join(' ');
  let maxGap = 0, contacts = 0;
  const ticks = path === 'stairs' && walk ? 480 : path === 'turn' ? 200 : 160;
  for (let i = 0; i < ticks; i++) {
    step(path === 'turn' ? turn(i, side) : 0);
    captureWorldPose(l, rig, pose);
    for (const [j, leg] of l.legs.entries()) {
      const gap = (p: Vector3) => p.y - terrain.heightAt(p.x, p.z) - DIM.limbR * 0.95;
      const clearance = Math.min(gap(pose.soleHeel[j]), gap(pose.soleToe[j]));
      check(clearance >= -0.001, label + ' sole below floor at ' + i);
      if (leg.mode === 'stance') {
        maxGap = Math.max(maxGap, clearance);
        if (clearance < 0.005) contacts++;
      }
    }
  }
  console.log(label, 'stance gap mm', (maxGap * 1000).toFixed(1));
  check(maxGap < 0.04 && contacts > ticks * 0.25, label + ' lost contact');
  if (path === 'turn') check(l.heading * side > 1.4, label + ' incomplete turn');
  if (path === 'stairs') check(l.z > 8.3 && Math.abs(pose.groundY - (side > 0 ? 1.485 : 0)) < 0.02, label + ' incomplete stairs');
}

function horse(model: HorseModel, speed: number, side: number, grade: number) {
  const terrain = new Terrain();
  if (grade) terrain.addRamp(-22, 5, 50, 10, grade * 50, Math.PI / 2, false);
  const l = new HorseLocomotion(terrain);
  const startZ = grade ? -15 : 5;
  l.reset(-22, startZ, 0, terrain.heightAt(-22, startZ));
  l.isMountedOrBusy = true;
  const ray = new Raycaster();
  const up = new Vector3(0, 1, 0);
  const label = ['horse', speed, side, grade].join(' ');
  let contacts = 0, suspended = 0;
  for (let i = -245; i < 200; i++) {
    const angle = turn(i, side);
    l.setVelocityCommand(speed * Math.sin(angle), speed * Math.cos(angle));
    l.step(dt);
    if (i < 0) continue;
    l.applyToModel(model);
    const joints = model.getComputedJoints();
    let lowest = Infinity;
    for (let j = 0; j < 4; j++) {
      const top = joints.top[j], mid = joints.mid[j], fet = joints.fetlock[j], hoof = joints.hoof[j];
      const front = j < 2;
      const length = (actual: number, expected: number) =>
        check(Math.abs(actual - expected) < 1e-6, label + ' stretched leg ' + j + ' at tick ' + i);
      length(top.distanceTo(mid), front ? HORSE_DIM.frontUpperLen : HORSE_DIM.hindUpperLen);
      length(mid.distanceTo(fet), front ? HORSE_DIM.frontLowerLen : HORSE_DIM.hindLowerLen);
      length(fet.distanceTo(hoof), front ? HORSE_DIM.frontHoofH : HORSE_DIM.hindHoofH);
      // Hit the deformed chest or rump from below, including on the outside of a turn.
      ray.set(model.group.localToWorld(new Vector3(top.x, -0.8, top.z)), up);
      const hit = ray.intersectObject(model['barrelRootMesh'], false)[0];
      check(!!hit && hit.distance <= top.y + 0.8, label + ' detached leg ' + j + ' at tick ' + i);
      const foot = model.group.localToWorld(hoof.clone());
      lowest = Math.min(lowest, foot.y - terrain.heightAt(foot.x, foot.z));
    }
    check(lowest > -0.002, label + ' below ground at tick ' + i);
    if (lowest < 0.005) contacts++;
    if (lowest > 0.025) suspended++;
  }
  check(contacts > 20 && suspended > 0, label + ' missing contact or suspension');
  check(!l.isRagdolling && l.speed > 0.9 * speed, label + ' did not reach test speed');
  if (grade) check(Math.abs(l.groundY - terrain.heightAt(l.x, l.z)) < 0.005, label + ' delayed descent');
  console.log(label, 'ticks in contact', contacts, 'suspended', suspended);
}

for (const speed of [1.55, 4.2]) {
  for (const side of [-1, 1]) {
    human(speed, 'turn', side);
    human(speed, 'slope', side);
    human(speed, 'stairs', side);
  }
}
const model = new HorseModel();
try {
  for (const speed of [9, 14]) {
    for (const side of [-1, 1]) horse(model, speed, side, 0);
    for (const grade of [0.18, 0.32]) horse(model, speed, 0, grade);
  }
} finally {
  model.dispose();
}
console.log('Terrain motion checks passed');
