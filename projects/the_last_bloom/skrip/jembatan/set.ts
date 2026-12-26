/** Jembatan · benda yang hanya ada di adegan ini: papan, peti penyangganya, dan balok gantungan yang diikat ke rangka jembatan. */
import * as T from 'three';
import { springBoard, timber } from 'rigmo/assets/fieldProps';
import { crate } from 'rigmo/assets/handProps';
import { rope, wrap } from 'rigmo/assets/rope';
import { lashing } from 'rigmo/studio/acting/ropes';
import { BOOM, KNOT, lever, ORIGIN, PLANK, stage, v } from './panggung';
import './a_dorong';
import './a_jack';
import './b_hormat';
import './c_koin';
import './d_diam';
import './e_jari';
import './latar';

stage.add((set) => {
  const g = new T.Group(), put = (o: T.Object3D, x: number, y: number, z: number, turn = 0) => { o.position.set(x, y, z); o.rotation.y = turn; g.add(o); return o; };
  g.position.set(...ORIGIN);
  set.add(g);
  const plank = springBoard(PLANK.inner, PLANK.outer, PLANK.wide, 0.058), box = crate().group;
  plank.group.position.y = PLANK.top;
  g.add(plank.group);
  box.scale.setScalar(0.561 / 0.47);
  put(box, 0, 0, -1.95, 0.06);
  // Balok gantungan: menumpang di kayu melintang yang diikat ke dua penggantung jembatan, ekornya ditahan tali.
  const len = BOOM.to - BOOM.from, log = BOOM.y - 0.08 - 0.07, right = v(1, 0, 0), up = v(0, 1, 0), out = v(0, 0, 1);
  put(timber(len, 0.16, 0.16, 5), 0, BOOM.y, (BOOM.to + BOOM.from) / 2);
  put(timber(3.5, 0.14, 0.14, 11, 0x8a6238), 0, log, 0.105, Math.PI / 2);
  for (const x of [-1.3, 1.3]) g.add(lashing(v(x, log, 0.175), right, up, 0.125, 0.15, 0.0125, 0xb98f58));
  g.add(lashing(v(0, BOOM.y - 0.07, 0.105), right, out, 0.115, 0.165, 0.0125, 0xb98f58));
  g.add(rope(wrap(v(KNOT[0], BOOM.y, KNOT[2]), out, right, 0.102, 0.102, 4, 0.0335, -Math.PI / 2), 0.0155));
  const tail = v(0, BOOM.y, BOOM.from + 0.16), foot = v(-1.3, 1.3, 0.25);
  g.add(rope(wrap(tail, out, right, 0.1, 0.1, 3, 0.027), 0.0125, { color: 0xb98f58 }), rope(wrap(foot, up, right, 0.088, 0.088, 5, 0.027), 0.0125, { color: 0xb98f58 }));
  g.add(rope([tail.clone().add(v(-0.1, -0.02, 0)), tail.clone().lerp(foot, 0.5).add(v(0, -0.07, 0)), foot.clone().add(v(0.02, 0.07, -0.088))], 0.0125, { color: 0xb98f58 }));
  return (t) => plank.bend((z) => lever.drop(z, t));
});
stage.open();
