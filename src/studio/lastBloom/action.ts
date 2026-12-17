import * as T from 'three';
import { DIM } from '../../sim/dims';
import { G } from '../../sim/locomotion';
import { solveTwoBone } from '../../sim/mathx';
import { DECK } from '../../sim/train';
import { createWorldPose, rebuildDerivedJoints, type WorldPose } from '../../sim/worldPose';
import { X, Z, S, lerp } from './marks';
import type { bake } from './ride';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  d = Math.PI / 180;
type Key = [number, number, ...number[]];
function key(f: number, a: Key[], n = 1) {
  for (let i = 1; i < a.length; i++) {
    const p = a[i - 1],
      q = a[i];
    if (f <= q[0]) return lerp(p[n], q[n], S(p[0], q[0], f));
  }
  return a[a.length - 1][n];
}
// Approximate segment masses, not the animated root. Preserve the trajectory
// even while tucking the legs and rotating the torso in flight.
export function centroid(p: WorldPose) {
  const c = p.pelvis
    .clone()
    .multiplyScalar(0.32)
    .addScaledVector(p.neckBase, 0.18)
    .addScaledVector(p.headC, 0.1);
  for (let i = 0; i < 2; i++)
    c.addScaledVector(p.knee[i], 0.095)
      .addScaledVector(p.ankle[i], 0.04)
      .addScaledVector(p.elbow[i], 0.04)
      .addScaledVector(p.hand[i], 0.025);
  return c;
}
export const flights = [
  [225, 241],
  [504, 522],
];
export const goldAt = (f: number) => v(X - 0.595, 2.25, Z(f / 24) - 1.34);
export function animate(cache: ReturnType<typeof bake>) {
  const positions: Key[] = [
    [195, 2.7, 1.61, -0.04],
    [211, 2.67, 1.68, -0.03],
    [219, 2.62, 1.56, -0.03],
    [225, 2.47, 1.865, -0.04],
    [241, 0.78, 2.41, -0.05],
    [246, 0.55, 2.102, -0.08],
    [258, 0.32, 2.394, -0.21],
    [274, 0.22, 2.44, -0.38],
    [291, 0.35, 2.411, -0.59],
    [306, 0.64, 2.44, -0.79],
    [321, 0.69, 2.436, -0.82],
    [337, 0.4, 2.42, -0.93],
    [354, 0.135, 2.444, -1.13],
    [371, -0.085, 2.39, -1.28],
    [384, -0.106, 2.203, -1.27],
    [407, -0.11, 2.19, -1.26],
    [423, -0.112, 2.145, -1.26],
    [436, -0.108, 2.25, -1.25],
    [453, -0.074, 2.428, -1.22],
    [461, -0.026, 2.426, -1.2],
    [475, 0.315, 2.41, -0.81],
    [489, 0.635, 2.395, -0.38],
    [498, 0.746, 2.136, -0.22],
    [504, 0.99, 2.427, -0.12],
    [522, 2.7, 1.716, -0.04],
    [526, 2.7, 1.448, -0.045],
    [540, 2.7, 1.51, -0.04],
  ];
  // One foot stays fixed in the deck's frame until the other is carrying weight.
  const steps: Key[][] = [
    [
      [241, 0.551, -0.15],
      [252, 0.551, -0.15],
      [262, 0.045, -0.47],
      [290, 0.045, -0.47],
      [302, 0.475, -0.99],
      [313, 0.475, -0.99],
      [325, 0.372, -0.99],
      [337, 0.372, -0.99],
      [352, -0.19, -1.09],
      [464, -0.19, -1.09],
      [475, 0.09, -0.566],
      [480, 0.09, -0.566],
      [491, 0.527, -0.271],
      [498, 0.527, -0.271],
      [504, 0.714, -0.245],
    ],
    [
      [241, 1.126, 0.12],
      [248, 0.898, 0.11],
      [264, 0.898, 0.11],
      [278, 0.471, -0.4],
      [281, 0.471, -0.4],
      [294, 0.837, -0.715],
      [324, 0.837, -0.715],
      [338, 0.622, -1.206],
      [352, 0.622, -1.206],
      [365, 0.057, -1.444],
      [455, 0.057, -1.444],
      [465, 0.215, -1.115],
      [469, 0.215, -1.115],
      [482, 0.495, -0.707],
      [487, 0.495, -0.707],
      [497, 0.909, -0.067],
      [504, 0.909, -0.067],
    ],
  ];
  function foot(f: number, i: number) {
    const a = steps[i];
    let h = 0;
    for (let j = 1; j < a.length; j++) {
      const p = a[j - 1],
        q = a[j];
      if (f > p[0] && f < q[0] && p[1] !== q[1]) h = 0.114 * Math.sin(Math.PI * S(p[0], q[0], f));
    }
    return v(
      key(f, a, 1),
      DECK +
        DIM.ankleH +
        h +
        (i === 1 ? 0.141 * (1 - S(241, 248, f)) : 0) +
        (i === 0 ? 0.126 * S(498, 504, f) : 0),
      key(f, a, 2),
    );
  }
  function pose(f: number) {
    const ride = cache[f].ride;
    if (f <= 196 || f >= 541) return ride;
    const p = createWorldPose(),
      base = v(X, 0, Z(f / 24)),
      e = (a: number, b: number) => S(a, b, f);
    const w = e(196, 215) * (1 - e(522, 541));
    const a = f < 250,
      air = a ? e(225, 241) : e(504, 522);
    const swing = Math.sin(air * Math.PI);
    const hip = v(key(f, positions), key(f, positions, 2), key(f, positions, 3));
    for (const [l, r] of flights)
      if (f >= l && f <= r) {
        const u = (f - l) / (r - l);
        hip.x = lerp(key(l, positions), key(r, positions), u);
        hip.y = lerp(key(l, positions, 2), key(r, positions, 2), u) + ((G / 2) * (f - l) * (r - f)) / 576;
      }
    // Match vertical velocity at release and dissipate it over a finite contact.
    for (const [l, r] of [
      [219, 225],
      [498, 504],
      [241, 246],
      [522, 526],
    ])
      if (f >= l && f <= r) {
        const u = (f - l) / (r - l),
          release = l === 219 || l === 498;
        hip.y = lerp(key(l, positions, 2), key(r, positions, 2), release ? u * u : 1 - (1 - u) ** 2);
      }
    // Dust Creek island platform lifts the saddle on departure.
    if (f <= 241) hip.y += cache[225].snap.groundY * (1 - e(225, 241));
    const yaw = key(f, [
      [196, 180],
      [222, 207],
      [236, 239],
      [251, 212],
      [274, 183],
      [302, 146],
      [320, 157],
      [348, 212],
      [377, 249],
      [441, 252],
      [466, 116],
      [487, 133],
      [504, 111],
      [522, 178],
      [541, 180],
    ]);
    const face = key(f, [
      [196, 220],
      [223, 239],
      [243, 230],
      [261, 181],
      [293, 114],
      [306, 113],
      [331, 230],
      [367, 232],
      [392, 206],
      [410, 212],
      [423, 237],
      [436, 231],
      [458, 151],
      [474, 101],
      [505, 113],
      [522, 177],
    ]);
    const lean = key(f, [
      [196, 23],
      [219, 43],
      [225, 15],
      [237, 22],
      [246, 46],
      [266, 10],
      [351, 9],
      [383, 34],
      [412, 35],
      [423, 45],
      [451, 7],
      [491, 14],
      [498, 43],
      [504, 14],
      [519, 26],
      [527, 45],
      [541, 22],
    ]);
    const pitch = key(f, [
      [196, 5],
      [232, 21],
      [249, 30],
      [270, 5],
      [301, 22],
      [316, 2],
      [355, 19],
      [374, 18],
      [390, 31],
      [404, 23],
      [423, 38],
      [446, 24],
      [461, 2],
      [497, 17],
      [515, 22],
      [540, 6],
    ]);
    const dir = (x: number, y: number, z: number) => v(x, y, z).applyAxisAngle(v(0, 1, 0), yaw * d);
    p.pelvis.copy(ride.pelvis).lerp(hip.add(base), w);
    p.torsoQ
      .copy(ride.torsoQ)
      .slerp(new T.Quaternion().setFromEuler(new T.Euler(lean * d, yaw * d, -0.06 * swing, 'YXZ')), w);
    p.headQ
      .copy(ride.headQ)
      .slerp(new T.Quaternion().setFromEuler(new T.Euler(pitch * d, face * d, 0, 'YXZ')), w);
    p.groundY = DECK;
    rebuildDerivedJoints(p);
    for (const i of [0, 1]) {
      const s = 1 - i * 2;
      const seat = ride.ankle[i].clone();
      if (i === 1 && f >= 220 && f <= 225) seat.y += 0.125 * e(220, 225);
      if (f < 241) {
        seat.x -= 0.085 * e(211, 225);
        seat.y += (i ? 0.19 : 0) * e(220, 225);
      }
      const ankle = foot(f, i).add(base);
      let goal = seat.clone().lerp(ankle, e(225, 241) * (1 - e(504, 522)));
      if (swing > 1e-6) {
        const tuck = p.pelvis.clone().add(dir(s * (a ? 0.24 : 0.36), -0.405 + 0.082 * s, -0.129 * s));
        // Asymmetric tuck clears the side rail and saddle before the legs extend.
        goal.lerp(tuck, Math.pow(swing, 0.82));
        if (!a) goal.x += s * 0.12 * swing;
        if (i === 1) {
          // Bring the outside boot over the cantle before bringing the legs together.
          const over = a ? e(225, 228) * (1 - e(229, 234)) : e(514, 518) * (1 - e(518, 521));
          goal.x += a ? 0.17 * over : 0.26 * over;
          goal.y += a ? 0.475 * over : 0.316 * over;
          goal.z += 0.33 * over;
        }
      }
      const kneePole = dir(s * (0.18 + 0.6 * (1 - e(225, 241) + e(504, 522))), 0, 1);
      solveTwoBone(p.hip[i], goal, DIM.thigh, DIM.shin, kneePole, p.knee[i], p.ankle[i]);
      p.toe[i].copy(p.ankle[i]).add(dir(0.1 * s, -0.08 * swing, 1));
      const impulse = key(f, [
        [196, 0.36],
        [218, -0.39],
        [227, 0.48],
        [235, 0.37],
        [246, 0.32],
        [260, 0],
        [487, 0],
        [498, -0.39],
        [507, 0.48],
        [519, 0.35],
        [527, 0.43],
      ]);
      const gait =
        Math.sin(f * 0.242) * 0.12 * (e(255, 275) * (1 - e(351, 370)) + e(453, 468) * (1 - e(486, 499)));
      const hand = p.shoulder[i]
        .clone()
        .add(
          dir(
            s * (0.089 + 0.25 * swing),
            -0.506 + Math.abs(impulse) * 0.69 + 0.19 * swing,
            impulse + s * gait + 0.08,
          ),
        );
      hand.lerp(ride.hand[i], 1 - w);
      if (!i) {
        hand.lerp(v(X - 0.515, 2.205, base.z - 1.06), e(365, 383) * (1 - e(427, 451)));
      } else {
        hand.lerp(goldAt(f), e(406, 422) * (1 - e(426, 439)));
        hand.lerp(p.pelvis.clone().add(dir(-0.2, 0.255, 0.29)), e(425, 438) * (1 - e(440, 449)));
        hand.lerp(p.pelvis.clone().add(dir(-0.199, 0.065, 0.154)), e(440, 449) * (1 - e(453, 467)));
      }
      solveTwoBone(
        p.shoulder[i],
        hand,
        DIM.upperArm,
        DIM.foreArm,
        dir(s * 0.67, -1, -0.59),
        p.elbow[i],
        p.hand[i],
      );
      p.knee[i].lerp(ride.knee[i], 1 - w);
      p.elbow[i].lerp(ride.elbow[i], 1 - w);
      p.toe[i].lerp(ride.toe[i], 1 - w);
    }
    rebuildDerivedJoints(p);
    return p;
  }
  const poses = cache.map((_, f) => pose(f));
  for (const [l, r] of flights) {
    const start = centroid(poses[l]),
      end = centroid(poses[r]);
    for (let f = l + 1; f < r; f++) {
      const p = poses[f],
        delta = start
          .clone()
          .lerp(end, (f - l) / (r - l))
          .sub(centroid(p));
      delta.y += (G * 0.5 * (f - l) * (r - f)) / 576;
      p.pelvis.add(delta);
      for (const list of [p.knee, p.ankle, p.toe, p.elbow, p.hand]) for (const j of list) j.add(delta);
      rebuildDerivedJoints(p);
    }
  }
  return poses;
}
