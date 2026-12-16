import { ease, vec, type V } from '../../../sim/blackwood/props';
import { planted, point, pulse, mix, xyz, type Performer } from './acting';
import type { Props } from './set';

// The deck lip is 42 cm high. Murphy's right hand braces on the dirt,
// his legs remain on the boards. The load traps the hem, not his torso.
export function rescue(
  t: number,
  o: Props,
  B: Performer,
  M: Performer,
  J: Performer,
  actors: ReadonlyMap<string, Performer>,
) {
  const e = (a: number, b: number) => ease(a, b, t);
  const p = (a: number, b: number, c: number, d: number) => pulse(t, a, b, c, d);
  const hit = e(94.4, 94.77),
    fall = e(94.62, 95.52),
    snag = e(94.94, 95.65);
  const lift = e(120.7, 123.46),
    rip = e(123.37, 123.74),
    sit = e(123.43, 124.47);
  const slip = e(116.75, 117.37),
    find = e(126.27, 127.89),
    give = e(130.17, 131.46),
    take = e(131.7, 132.27);
  const bend = p(114.5, 116.93, 121.44, 124.3);
  const mBreathe = 0.01 * Math.sin(t * 5);
  const bReach = p(135.41, 136.96, 143.5, 145.6);
  const faint = e(135.8, 139.91);
  // Pivot on the far bottom rail. Keep it on the deck throughout the lift.
  const angle = 0.08 * (snag - rip) + 0.32 * (lift - rip);
  const edge = 0.31;
  o.crate.position.set(
    77.8 - 0.29 * hit - 0.085 * snag + 0.31 * rip + edge * (1 - Math.cos(angle)),
    0.42 + edge * Math.sin(angle),
    -135.15 - 0.41 * hit + 0.23 * rip,
  );
  o.crate.rotation.set(0, Math.PI - 0.125 * hit, angle, 'YXZ');
  // The handle is still in Murphy's right hand on the cut. It slips free
  // as he reaches for support, then hits the rock before it rolls onto its side.
  const drop = Math.max(0, t - 94.61);
  const flight = Math.min(drop, 0.406);
  const clank = e(95.016, 95.31);
  o.pail.position.set(
    77.48 - 2.21 * flight - 0.133 * clank,
    0.94 - 0.12 * flight - 4.905 * flight * flight + 0.053 * Math.sin(Math.PI * clank),
    -136.16 - 1.43 * flight - 0.129 * clank,
  );
  o.pail.rotation.set(0.5 * clank, -0.385 + 2.8 * flight, 2.96 * flight + 0.37 * clank);
  o.tin.damage(e(95.016, 95.07));
  const pass = p(130.21, 131.43, 132.22, 133.25);
  const mHip: V = [
    77.64 - 0.222 * fall - 0.14 * sit - 0.043 * pass,
    1.35 - 0.812 * fall + 0.04 * sit,
    -136 - 0.48 * fall + 0.067 * sit,
  ];
  const collar: V = [77.002 + 0.023 * sit, 0.605 + mBreathe + 0.351 * sit, -136.129 - 0.113 * sit];
  const read: V = [76.952, 0.978, -136.213];
  const exchange: V = [76.632, 0.819, -136.093];
  const watchM = mix(mix(collar, read, find), exchange, give);
  const brace = mix([77.48, 1.11, -136.16], [76.808, 0.044, -136.64], fall);
  const handle = p(125.4, 126.28, 132, 133.15);
  const left = mix(
    [77.1, 0.56, -136.055],
    mix(watchM, [watchM[0] + 0.024, watchM[1] - 0.035, watchM[2] - 0.012], find),
    handle,
  );
  const strain = p(103.3, 104.3, 104.71, 105.18) + p(109.1, 109.53, 109.95, 111.23);
  planted(
    M,
    mHip,
    -78,
    4 + 86 * fall - 82 * sit + 6 * pass + faint * 21 + mBreathe * 170,
    -61 - 21 * fall + 4 * strain + 29 * sit,
    8 + 34 * fall - 27 * strain - 31 * sit + 18 * handle + 10 * faint,
    0.42,
    mix([77.57, 1.09, -135.84], left, fall),
    mix(mix(brace, [76.722, 0.042, -136.55], strain), [77.261, 0.437, -136.64], sit),
    [
      mix([77.74, 0.468, -135.89], [78.04, 0.468, -136.214], fall),
      mix([77.53, 0.468, -136.11], [78.04, 0.468, -136.668], fall),
    ],
    -5 * fall,
  );
  if (faint > 0) {
    const { p: face, version } = M.rig.face;
    M.view.face.draw({ ...face, eyeOpen: face.eyeOpen * (1 - faint), mouthOpen: 0.06 }, -2 - version);
  }
  // A folded hem runs taut from his side to the low corner, then snaps back.
  o.hem.mesh.visible = fall > 0.68 && rip < 1;
  const anchor = o.crate.localToWorld(vec([0.237, 0, 0.205]));
  if (o.hem.mesh.visible)
    o.hem.lay(vec([77.265, 0.536 + 0.032 * strain, -136.287]), anchor, 0.055 - 0.047 * strain);
  o.scrap.visible = rip > 0;
  o.scrap.position.set(77.22, 0.425, -135.81);
  if (t < 114.5) return;
  const start = e(114.5, 115.9);
  const hips: V = [
    76.35 + 0.15 * bend - 0.106 * sit + 0.08 * lift * (1 - sit),
    0.929 - 0.486 * bend * (1 - sit) - 0.65 * sit - 0.167 * lift * (1 - sit),
    -135.8 - 0.109 * bend - 0.13 * sit,
  ];
  const watchB = mix([76.732, 0.678, -136.04], watchM, slip);
  const pocket: V = [76.337, 0.537, -135.821];
  o.watch.position.set(...mix(watchB, mix(exchange, pocket, e(133.63, 134.95)), take));
  o.watch.rotation.set(-0.16 - 0.24 * find, -1.51 + 0.76 * find + 0.19 * give, 0.32 * (1 - find), 'YXZ');
  const get = p(130.45, 131.43, 134.97, 135.6);
  const hand = mix([76.46, 0.47, -136.067], xyz(o.watch.position), get);
  const lower = p(115.53, 118.52, 123.44, 124.19);
  const corner = (z: number) => xyz(o.crate.localToWorld(vec([0.322, 0.076, -z])));
  const pulled = e(139.53, 140.51);
  const offer: V = [76.689 + 0.06 * pulled, 0.998 + 0.066 * pulled, -135.681];
  const support = mix([76.54, 0.19, -135.635], offer, bReach);
  const armL = mix(support, corner(-0.214), lower);
  const armR = mix(hand, corner(0.05), lower);
  const leftFoot: V = [76.43, 0.048, -135.54],
    rightFoot: V = [76.29, 0.048, -136.13];
  planted(
    B,
    hips,
    101 - 54 * sit,
    3 + 41 * bend + 14 * e(115, 116) - 12 * sit - 11 * lift + 8 * bReach,
    102 - 24 * bend + 18 * sit - 61 * bReach + 48 * e(142.3, 143.54),
    22 + 11 * bend - 23 * sit + 24 * get - 36 * bReach + 24 * e(142.25, 143.5),
    0,
    mix([76.58, 0.75, -135.67], armL, start),
    mix([76.37, 0.741, -135.997], armR, start),
    [mix(leftFoot, [76.72, 0.048, -135.34], sit), mix(rightFoot, [76.91, 0.048, -135.785], sit)],
  );
  if (t >= 137.45) {
    const approach = e(137.45, 138.97),
      grab = e(138.77, 139.64);
    const shift = 1 - approach;
    const footX = 77.206 + shift * 0.042;
    const wrist = point(B.view.hands[0]).lerp(point(B.view.elbows[0]), 0.165);
    const weight = 0.25 * grab - 0.027 * pulled;
    planted(
      J,
      [footX, 0.42 + 0.92 - weight, -135.463 + shift * 0.221],
      -111,
      7 + 31 * grab - 4 * pulled,
      -121,
      35,
      0.42,
      undefined,
      mix([footX - 0.16, 1.094, -135.63], xyz(wrist), grab),
      [
        [footX + 0.11, 0.468 + shift * 0.052 * Math.abs(Math.sin(t * 5)), -135.25],
        [footX - 0.02, 0.468 + shift * 0.04 * Math.abs(Math.cos(t * 5)), -135.58],
      ],
    );
  }
  if (t > 141) {
    const closeIn = e(141, 142.68),
      takeHold = e(142.32, 144.36);
    for (const [i, id] of ['ellis', 'lee'].entries()) {
      const a = actors.get(id);
      if (!a) continue;
      const s = i === 0 ? 1 : -1;
      const target = xyz(point(B.view.shoulders[i]));
      const hip: V = [
        76.13 + 0.208 * (1 - takeHold),
        0.931 - 0.244 * takeHold,
        -135.93 + s * (0.615 + 0.211 * (1 - takeHold)),
      ];
      const hand = mix(xyz(point(a.view.hands[1])), target, e(141.26, 143.67));
      const root = mix(xyz(point(a.view.pelvisCap)), hip, closeIn);
      const feet: [V, V] = [0, 1].map((j) =>
        mix(
          xyz(point(a.view.ankles[j])),
          [hip[0] - 0.1 + (j ? 0.12 : -0.12) * s, 0.048, hip[2] + (j ? 0.04 : -0.04)],
          closeIn,
        ),
      ) as [V, V];
      planted(
        a,
        root,
        i ? 21 : 165,
        29 * takeHold,
        i ? 21 : 165,
        25 + 20 * takeHold,
        0,
        undefined,
        hand,
        feet,
      );
    }
  }
}
