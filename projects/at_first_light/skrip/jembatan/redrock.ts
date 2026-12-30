/** Jembatan · benda yang hanya ada di adegan ini: papan, peti penyangganya, dan balok gantungan yang diikat ke rangka jembatan. */
import * as T from 'three';
import { springBoard, timber } from 'rigmo/assets/fieldProps';
import { crate } from 'rigmo/assets/handProps';
import { rope, wrap } from 'rigmo/assets/rope';
import { lashing } from 'rigmo/studio/acting/ropes';
import type { AnyStage } from 'rigmo/studio/acting/stage';
import type { Lever } from 'rigmo/sim/acting/platform';
import type { V3 } from 'rigmo/sim/acting/human';
import { solidBox } from 'rigmo/sim/acting/anatomy';

export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export const bridgeOrigin: V3 = [149.2, 0.12, 26];
/** Papan: sisi atasnya, ujung dalam (tempat sersan) dan ujung luar (tempat Jack). Bertumpu di tepi luar gelagar jembatan. */
export const PLANK = { top: 0.62, inner: -2.3, outer: 2.42, wide: 0.32, pivot: 0.5 };
/** Tempat Jack dan sersan berdiri di papan. */
export const JACK_Z = 2.27,
  SERGEANT_Z = -1.78;
/** Balok gantungan di atas kepala Jack, dan titik ikatan talinya. */
export const BOOM = { y: 4.42, from: -1.35, to: 2.78 },
  KNOT: V3 = [0, 4.34, 2.52];

export function bridgeLever(stage: AnyStage) {
  const lever = stage.lever({ y: 0.56, z: PLANK.pivot }, PLANK.outer, 0.022);

  /* ───────── Benda padat di sekitarnya (pagar, tiang, dan gelagar jembatan yang ada di map) ───────── */
  const X0 = 102 - 149.2,
    X1 = 210 - 149.2;
  for (const s of [1, -1]) {
    const rail = s > 0 ? -0.15 : -6.85,
      truss = s > 0 ? 0.25 : -7.25;
    const sections =
      s > 0
        ? [
            [X0, -0.7],
            [2.3, X1],
          ]
        : [[X0, X1]];
    for (const [left, right] of sections)
      for (const y of [0.53, 1.04]) stage.solids.push(solidBox('pagar', [(left + right) / 2, y, rail], [right - left, 0.08, 0.085]));
    stage.solids.push(solidBox('gelagar', [(X0 + X1) / 2, 0.265, truss], [X1 - X0, 0.53, 0.52]));
    for (let x = X0; x <= X1; x += 1.5)
      if (Math.abs(x) < 9 && (s < 0 || Math.abs(x - 0.8) > 0.01))
        stage.solids.push(solidBox('tiang pagar', [x, 0.525, rail], [0.092, 1.05, 0.092]));
    for (let x = -27 + 6.8; x <= 34; x += 9)
      if (Math.abs(x) < 10) stage.solids.push(solidBox('tiang rangka', [x, 4.3, truss], [0.48, 8.6, 0.56]));
  }
  for (const x of [-1.3, 1.3]) stage.solids.push(solidBox('tiang ikat', [x, 2.51, 0.25], [0.16, 3.96, 0.16]));
  stage.solids.push(solidBox('lantai jembatan', [(X0 + X1) / 2, -0.3, -3.3], [X1 - X0, 0.6, 8.4]));

  for (const solid of stage.solids) solid.drawn = true;
  return lever;
}

export function bridgeSet(stage: AnyStage, lever: Lever) {
  const ORIGIN = stage.origin;
  stage.add((set) => {
    const g = new T.Group(),
      put = (o: T.Object3D, x: number, y: number, z: number, turn = 0) => {
        o.position.set(x, y, z);
        o.rotation.y = turn;
        g.add(o);
        return o;
      };
    g.position.set(...ORIGIN);
    set.add(g);
    const plank = springBoard(PLANK.inner, PLANK.outer, PLANK.wide, 0.058),
      box = crate().group;
    plank.group.position.y = PLANK.top;
    g.add(plank.group);
    box.scale.setScalar(0.561 / 0.47);
    put(box, 0, 0, -1.95, 0.06);
    // Tiang sementara dijepit pada gelagar tepi. Tali penahan menarik ekor balok ke bawah.
    const len = BOOM.to - BOOM.from,
      log = BOOM.y - 0.08 - 0.07,
      right = v(1, 0, 0),
      up = v(0, 1, 0),
      out = v(0, 0, 1);
    for (const x of [-1.3, 1.3]) {
      const pole = put(timber(3.96, 0.16, 0.16, 18 + Math.sign(x), 0x805029), x, 2.51, 0.25);
      pole.rotation.x = -Math.PI / 2;
      const metal = new T.MeshStandardMaterial({ color: 0x47382c, metalness: 0.54, roughness: 0.63 });
      for (const y of [0.615, 0.825]) put(new T.Mesh(new T.BoxGeometry(0.2, 0.081, 0.2), metal), x, y, 0.25);
      for (const side of [-1, 1]) put(new T.Mesh(new T.BoxGeometry(0.044, 0.71, 0.28), metal), x + side * 0.105, 0.541, 0.25);
      const a = v(x, 3.45, 0.26),
        b = v(x * 0.42, log - 0.04, 0.135);
      const brace = put(timber(a.distanceTo(b), 0.108, 0.108, 14, 0x846142), (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      brace.quaternion.setFromUnitVectors(out, b.sub(a).normalize());
    }
    put(timber(len, 0.16, 0.16, 5), 0, BOOM.y, (BOOM.to + BOOM.from) / 2);
    put(timber(3.5, 0.14, 0.14, 11, 0x8a6238), 0, log, 0.105, Math.PI / 2);
    for (const x of [-1.3, 1.3]) g.add(lashing(v(x, log, 0.175), right, up, 0.125, 0.15, 0.0125, 0xb98f58));
    g.add(lashing(v(0, BOOM.y - 0.07, 0.105), right, out, 0.115, 0.165, 0.0125, 0xb98f58));
    g.add(rope(wrap(v(KNOT[0], BOOM.y, KNOT[2]), out, right, 0.102, 0.102, 4, 0.0335, -Math.PI / 2), 0.0155));
    const tail = v(0, BOOM.y, BOOM.from + 0.16),
      foot = v(-1.3, 1.3, 0.25);
    g.add(
      rope(wrap(tail, out, right, 0.1, 0.1, 3, 0.027), 0.0125, { color: 0xb98f58 }),
      rope(wrap(foot, up, right, 0.088, 0.088, 5, 0.027), 0.0125, { color: 0xb98f58 })
    );
    g.add(
      rope(
        [
          tail.clone().add(v(-0.1, -0.02, 0)),
          tail
            .clone()
            .lerp(foot, 0.5)
            .add(v(0, -0.07, 0)),
          foot.clone().add(v(0.02, 0.07, -0.088)),
        ],
        0.0125,
        { color: 0xb98f58 }
      )
    );
    return (t) => plank.bend((z) => lever.drop(z, t));
  });
}
