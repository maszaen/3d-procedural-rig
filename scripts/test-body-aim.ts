/** Exercise the actual interpolated Playtest pose, including both passes of leg IK. */
import { strict as assert } from 'node:assert';
import { Line3, Quaternion, Vector3 } from 'three';
import { Terrain } from '../src/sim/terrain';
import { Locomotion } from '../src/sim/locomotion';
import { Rig } from '../src/sim/rig';
import { wrapAngle } from '../src/sim/mathx';
import { DIM } from '../src/sim/dims';
import { createWorldPose, captureWorldPose, blendWorldPoses, copyWorldPose } from '../src/sim/worldPose';

const dt = 1 / 120;
// Checking the ankles alone misses shins intersecting halfway up the leg.
function checkShins(pose: ReturnType<typeof createWorldPose>) {
  const other = new Line3(pose.knee[1], pose.ankle[1]);
  const point = new Vector3(), closest = new Vector3();
  for (let i = 0; i <= 12; i++) {
    point.lerpVectors(pose.knee[0], pose.ankle[0], i / 12);
    other.closestPointToPoint(point, true, closest);
    assert(point.distanceTo(closest) >= 2 * DIM.limbR, 'shins intersect during sidestep');
  }
}

const yaw = (q: Quaternion) => {
  const v = new Vector3(0, 0, 1).applyQuaternion(q);
  return Math.atan2(v.x, v.z);
};
function simulation(heading = 0) {
  const l = new Locomotion(new Terrain());
  l.reset(0, 0, heading, 0);
  const rig = new Rig(l);
  const prev = createWorldPose(), cur = createWorldPose(), pose = createWorldPose();
  rig.update(0);
  captureWorldPose(l, rig, cur);
  function tick() {
    copyWorldPose(prev, cur);
    l.step(dt);
    rig.update(dt);
    captureWorldPose(l, rig, cur);
    blendWorldPoses(prev, cur, 0.7, pose, l.aimWeight > 0);
    for (let j = 0; j < 2; ++j) {
      assert(Math.abs(pose.hip[j].distanceTo(pose.knee[j]) - DIM.thigh) < 0.0001);
      assert(Math.abs(pose.knee[j].distanceTo(pose.ankle[j]) - DIM.shin) < 0.0001);
    }
  }
  return { l, rig, pose, tick };
}

for (const running of [false, true]) for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
  if (!x && !z) continue;
  const a = 2.98; // The hip axis passes through the yaw wrap.
  const { l, pose, tick } = simulation(a);
  const c = Math.cos(a), s = Math.sin(a);
  const speed = running ? 5.6 / Math.hypot(x, z) : 1 / Math.hypot(x / 1.38, z / (z < 0 ? 1.55 : 2));
  const swings = [0, 0];
  const contacts = [0, 0];
  const contactFrames: number[] = [];
  let widest = 0;
  let straightSamples = 0, closingSamples = 0;
  const armRange = [[9, -9], [9, -9]];
  let flight = 0, first = -1;
  let armSum = 0, thighSum = 0, product = 0, samples = 0;
  l.setBodyAim(a, 0.12);
  for (let i = 0; i < 450; i++) {
    const prevSide = pose.pelvis.x * c - pose.pelvis.z * s;
    l.setVelocity(speed * (x * c + z * s), speed * (z * c - x * s));
    tick();
    if (first < 0) first = l.legs.findIndex(leg => leg.mode === 'swing');
    if (i < 210) continue;
    assert(Math.abs(wrapAngle(yaw(pose.headQ) - a)) < 0.015, 'head left aim');
    const chest = wrapAngle(yaw(pose.torsoQ) - a);
    assert(Math.abs(chest) < (running ? 0.60 : 0.35), 'excess chest turn');
    if (!running) assert(Math.abs(new Vector3(0, 0, 1).applyQuaternion(pose.torsoQ).y) < 0.035, 'hunched walk');
    if (l.legs.every(leg => leg.mode === 'swing')) flight++;
    if (!x) {
      const arm = pose.elbow[0].clone().sub(pose.shoulder[0]);
      const thigh = pose.knee[0].clone().sub(pose.hip[0]);
      const armZ = arm.x * s + arm.z * c;
      const thighZ = thigh.x * s + thigh.z * c;
      armSum += armZ;
      thighSum += thighZ;
      product += armZ * thighZ;
      samples++;
    }
    if (x && z && !running) {
      const axis = pose.hip[0].clone().sub(pose.hip[1]);
      const hip = x * z * wrapAngle(Math.atan2(-axis.z, axis.x) - a);
      assert(hip > 0.32 && hip < 0.54, 'lost diagonal hip turn ' + hip);
    }
    if (!z) {
      if (!running) {
        checkShins(pose);
        const sideSpeed = x * (pose.pelvis.x * c - pose.pelvis.z * s - prevSide) / dt;
        assert(Math.abs(sideSpeed - speed) < 0.09, 'pelvis paused on closing step ' + sideSpeed);
      }
      widest = Math.max(widest, pose.ankle[0].distanceTo(pose.ankle[1]));
      const axis = pose.hip[0].clone().sub(pose.hip[1]);
      const hip = x * wrapAngle(Math.atan2(-axis.z, axis.x) - a);
      if (running) {
        assert(hip > 0.85 && hip < 1.24, 'running hip angle ' + hip);
        assert(chest * x > 0.13 && chest * x < hip - 0.12, 'shoulders and pelvis turned as one');
      } else {
        const free = l.legs.find(leg => leg.mode === 'swing');
        assert(hip > -0.36 && hip < 0.03, 'hips turned the wrong way ' + hip);
        assert(Math.abs(chest) < 0.10, 'shoulders followed too much of the hip turn');
        if (free && free.side === x && free.s > 0.8) {
          straightSamples++;
          assert(hip > -0.16, 'waist stayed turned on opening step ' + hip);
        }
        if (free && free.side !== x && free.s > 0.9) {
          closingSamples++;
          // The hip over the crossing foot should actually move back in aim space.
          assert(hip < -0.13, 'rear hip did not follow crossing foot ' + hip);
        }
        for (const j of [0, 1]) {
          const arm = pose.hand[j].clone().sub(pose.shoulder[j]);
          assert(arm.y < -0.45, 'arm did not hang');
          const swing = Math.atan2(arm.x * s + arm.z * c, -arm.y);
          armRange[j][0] = Math.min(armRange[j][0], swing);
          armRange[j][1] = Math.max(armRange[j][1], swing);
        }
      }
    }
    l.legs.forEach((leg, j) => {
      if (!running && !z) {
        // Measure the rendered toes and bend direction in camera space.
        // A trailing knee can point outwards even when the shins stay apart.
        const toe = pose.toe[j].clone().sub(pose.ankle[j]);
        const toeAngle = x * wrapAngle(Math.atan2(toe.x, toe.z) - a);
        const lead = x * leg.side > 0;
        assert(lead ? toeAngle > -0.12 && toeAngle < 0.15 : toeAngle > -0.36 && toeAngle < 0.12, 'excess toe flare ' + toeAngle);
        const midpoint = pose.hip[j].clone().lerp(pose.ankle[j], 0.5);
        const bend = pose.knee[j].clone().sub(midpoint);
        if (bend.length() > 0.06) {
          const kneeAngle = x * wrapAngle(Math.atan2(bend.x, bend.z) - a);
          assert(Math.abs(kneeAngle - toeAngle) < 0.25, 'knee twisted away from toes ' + kneeAngle);
        }
      }
      if (leg.mode === 'swing') swings[j]++;
      if (leg.mode === 'stance' && leg.stanceT <= dt) {
        contactFrames.push(i);
        contacts[j]++;
        if (!running && !z) {
          const forward = (pose.ankle[j].x - l.x) * s + (pose.ankle[j].z - l.z) * c;
          assert(x * leg.side > 0 ? forward > 0.02 : forward < -0.14, 'lead must plant ahead, trailing foot behind');
          if (x * leg.side < 0) {
            const side = x * ((pose.ankle[j].x - l.x) * c - (pose.ankle[j].z - l.z) * s);
            assert(side > 0.16 && side < 0.32, 'trailing foot did not cross past the hips ' + side);
          }
        }
      }
    });
  }
  assert(swings.every(n => n > 25) && contacts.every(n => n >= 2), 'both feet must step');
  if (!running) {
    const elapsed = (contactFrames[contactFrames.length - 1] - contactFrames[0]) * dt;
    const cadence = 60 * (contactFrames.length - 1) / elapsed;
    assert(z ? cadence >= 150 && cadence <= 166 : cadence >= 162 && cadence <= 172, `walk (${x},${z}) at ${cadence} steps/min`);
    if (!z) {
      assert(widest > 0.62 && widest < 0.80, 'sidestep reach ' + widest);
      assert(straightSamples > 10 && closingSamples > 5, 'missing sidestep phases');
      // Relaxed, but not frozen: well short of the swing of a forward walk.
      for (const [low, high] of armRange) assert(high - low > 0.05 && high - low < 0.28, 'arm swing ' + (high - low));
    }
  }
  assert((l.x * c - l.z * s) * x > 2 || !x);
  assert((l.z * c + l.x * s) * z > 2 || !z);
  assert(Math.abs(l.speed - Math.hypot(x, z) * speed) < 0.02);
  assert(running ? flight > 40 && l.gaitLabel === 'run' : flight === 0);
  if (!z) assert.equal(first, x > 0 ? 0 : 1);
  if (!x) assert(product * samples < armSum * thighSum, 'same-side arm and thigh move together');
}

// Reverse at every point of the stride. The feet have to come around with the
// body instead of trailing behind it, without snapping, colliding or crossing over.
for (const sign of [-1, 1]) for (let phase = 0; phase < 88; phase += 4) {
  const { l, pose, tick } = simulation();
  l.setBodyAim(0);
  const last = [0, 1].map(() => [new Vector3(), new Vector3()]);
  let hips = 0;
  for (let i = 0; i < 520 + phase; i++) {
    const dir = i < 360 + phase ? sign : -sign;
    l.setVelocity(dir * 1.38, 0);
    tick();
    const axis = pose.hip[0].clone().sub(pose.hip[1]);
    const turn = Math.atan2(-axis.z, axis.x);
    if (i > 300) {
      assert(Math.abs(turn - hips) < 0.03, 'waist jerked during A/D reversal ' + (turn - hips));
      assert(Math.abs(yaw(pose.torsoQ)) < 0.10, 'chest jerked during A/D reversal');
      pose.ankle.forEach((ankle, j) => {
        const jolt = ankle.clone().add(last[j][1]).addScaledVector(last[j][0], -2).length();
        assert(jolt < 0.025, 'foot snapped during A/D reversal ' + jolt);
      });
    }
    hips = turn;
    pose.ankle.forEach((ankle, j) => { last[j][1].copy(last[j][0]); last[j][0].copy(ankle); });
    if (dir === sign) continue;
    checkShins(pose);
    assert(l.legs.some(leg => leg.mode === 'stance'), 'no support during A/D reversal');
    const behind = Math.min(...pose.ankle.map(ankle => dir * (pose.pelvis.x - ankle.x)));
    assert(behind < 0.25, 'both feet left behind on reversal ' + behind);
  }
}

// Hammering A/D and letting go anywhere: legs keep clear of each other, loaded
// soles stay on the floor, and the last step ends in a normal stance.
for (const ticks of [25, 40, 60, 95, 120]) {
  const { l, pose, tick } = simulation();
  l.setBodyAim(0);
  const end = 10 * ticks;
  for (let i = 0; i < end + 180; i++) {
    if (i < end) l.setVelocity(Math.floor(i / ticks) % 2 ? -1.38 : 1.38, 0);
    else l.stopCommand();
    tick();
    checkShins(pose);
    l.legs.forEach((leg, j) => {
      if (leg.mode !== 'stance') return;
      const gap = Math.min(pose.soleHeel[j].y, pose.soleToe[j].y) - DIM.limbR * 0.95;
      assert(gap > -0.002 && gap < 0.04, 'loaded foot left the floor ' + gap);
    });
  }
  assert.equal(l.state, 'idle', 'did not settle after A/D');
  assert(pose.ankle[0].x - pose.ankle[1].x > 0.12, 'stopped with crossed feet');
}

// Rapid taps, releases during a swing, changes of axis, and sprint transitions.
for (const [keys, ticks, sprint] of [
  [['A', '', 'A', '', 'D', ''], 10, false],
  [['D', 'A', 'S', 'W'], 20, false],
  [['W', 'A', 'S', 'D', '', 'WA', 'SD', 'WD', 'SA'], 18, false],
  [['W', 'W', 'A', '', 'D', 'S', ''], 26, true],
] as const) {
  const { l, pose, tick } = simulation();
  l.setBodyAim(0);
  const last = pose.ankle.map(() => new Vector3());
  const end = 5 * keys.length * ticks;
  for (let i = 0; i < end + 180; i++) {
    const key = i < end ? keys[Math.floor(i / ticks) % keys.length] : '';
    const x = Number(key.includes('A')) - Number(key.includes('D'));
    const z = Number(key.includes('W')) - Number(key.includes('S'));
    if (key) {
      const speed = sprint ? 5.6 : 1 / Math.hypot(x / 1.38, z / (z < 0 ? 1.55 : 2));
      l.setVelocity(x * speed, z * speed);
    } else l.stopCommand();
    tick();
    if (!sprint) assert(l.legs.some(g => g.mode === 'stance'), 'walking tap lost support');
    pose.ankle.forEach((ankle, j) => {
      if (i) assert(ankle.distanceTo(last[j]) < (sprint ? 0.12 : 0.07), 'foot jumped on tap ' + i);
      last[j].copy(ankle);
    });
  }
  assert.equal(l.state, 'idle', 'did not finish the last step');
  assert(l.legs.every(g => g.mode === 'stance'));
}

for (const sign of [-1, 1]) {
  const { l, pose, tick } = simulation();
  const lifts: number[] = [];
  let previous = -1;
  const planted = pose.ankle.map(() => new Vector3());
  const toes = pose.toe.map(() => new Vector3());
  for (let i = 0; i < 260; ++i) {
    const angle = sign * Math.PI / 2 * Math.min(1, Math.max(0, (i - 30) / 35));
    l.setBodyAim(angle);
    tick();
    const lifted = l.legs.findIndex(leg => leg.mode !== 'stance');
    if (lifted !== previous && lifted !== -1) lifts.push(lifted);
    assert(l.legs.some(leg => leg.mode === 'stance'), 'no support during turn');
    for (let j = 0; j < 2; ++j) {
      if (j === lifted) continue;
      if (i === 0 || previous === j) {
        planted[j].copy(pose.ankle[j]);
        toes[j].copy(pose.toe[j]);
      } else {
        assert(pose.ankle[j].distanceTo(planted[j]) < 0.005, 'sliding heel in turn');
        assert(pose.toe[j].distanceTo(toes[j]) < 0.006, 'sliding toe in turn');
      }
    }
    if (!lifts.length) assert(Math.abs(l.heading) < 0.001, 'pelvis turned before opening step');
    previous = lifted;
  }
  assert.equal(lifts.length, 2, 'quick 90° turn should only open and close once');
  lifts.forEach((foot, i) => assert.equal(foot, (i + (sign === 1 ? 0 : 1)) % 2));
  assert(Math.abs(wrapAngle(l.heading - sign * Math.PI / 2)) < 0.22);
  assert(Math.hypot(l.x, l.z) < 0.01);
}

// The same mouse sweep should use longer steps at a leisurely pace, while
// a flick should finish in one open/close pair. Sample input at 30 fps.
function sweep(degrees: number, seconds: number) {
  const { l, tick } = simulation();
  const lifts: number[] = [];
  let previous = -1;
  const target = degrees * Math.PI / 180;
  for (let i = 0; i < (seconds + 2) / dt; i++) {
    if (i % 4 === 0) {
      const u = Math.min(1, i * dt / seconds);
      l.setBodyAim(target * (0.5 - 0.5 * Math.cos(Math.PI * u)));
    }
    tick();
    const lifted = l.legs.findIndex(leg => leg.mode !== 'stance');
    if (lifted !== previous && lifted !== -1) lifts.push(i);
    assert(l.legs.some(leg => leg.mode === 'stance'), 'no planted foot during sweep');
    previous = lifted;
  }
  assert(Math.abs(wrapAngle(l.heading - target)) <= 0.53, 'body left behind after sweep');
  assert.equal(previous, -1, 'feet did not settle');
  return lifts;
}
assert.equal(sweep(20, 1.5).length, 0);
const flick = sweep(90, 0.25);
const pan = sweep(90, 2.4);
assert.equal(flick.length, 2);
assert.equal(pan.length, 4);
assert(pan[1] - pan[0] > 1.3 * (flick[1] - flick[0]), 'slow pan rushed the closing step');
assert.equal(sweep(-160, 1.25).length, 4);

// Small aim adjustments across the yaw wrap should not shuffle the feet.
{
  const start = Math.PI - 0.05;
  const { l, pose, tick } = simulation(start);
  for (let i = 0; i < 240; ++i) {
    const look = wrapAngle(start + 0.13 * Math.sin(i / 24));
    l.setBodyAim(look);
    tick();
    assert(l.legs.every(leg => leg.mode === 'stance'), 'idle foot lifted for a small look adjustment');
    if (i > 30) assert(Math.abs(wrapAngle(yaw(pose.headQ) - look)) < 0.035);
  }
}

const { l, pose, tick } = simulation();
l.faceTo(0.5);
l.setBodyAim(0);
tick();
assert(l.aimWeight > 0 && l.aimWeight < 0.05);
for (let i = 0; i < 1200; i++) {
  l.setVelocity(i % 240 < 120 ? -1.38 : 1.38, 0);
  tick();
  const span = pose.ankle[0].distanceTo(pose.ankle[1]);
  checkShins(pose);
  assert(span > 0.12 && span < 0.97, 'ankle spacing during reversal ' + span);
  assert(Math.abs(yaw(pose.headQ)) < 0.04, 'head drift during reversal');
}
l.stopCommand();
l.setBodyAim(null);
tick();
assert(!l.aiming && l.aimWeight > 0.95);
for (let i = 0; i < 180; i++) tick();
assert.equal(l.aimWeight, 0);
assert(Math.abs(wrapAngle(l.heading - 0.5)) < 0.03, 'restore scripted heading');
l.faceTo(null);
l.setVelocity(0, -1.6);
for (let i = 0; i < 300; i++) tick();
assert(Math.abs(wrapAngle(l.heading - Math.PI)) < 0.03, 'free movement restored');
console.log('Body aim passed: eight walks and runs, hips, foot tracks, planted turns, reversals and unlock');
