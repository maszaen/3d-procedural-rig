import * as T from 'three';
import { cord, ease, grain, group, lantern, mat, mix, oval, ring, rod, span, vec, type V } from './props';

const { sin, cos, PI } = Math;
const skin = 0xc3835d;
export function hand(p: T.Group, old = false) {
  // Local +X points toward the fingertips. Thumb is on the camera side.
  const h = group(p),
    m = mat(old ? 0xaf7154 : skin, 12);
  oval(h, m, [0.009, 0, 0], [0.06, 0.03, 0.046]);
  for (let i = 0; i < 4; i++) {
    const l = [0.103, 0.116, 0.112, 0.093][i],
      z = (i - 1.5) * 0.021;
    cord(h, m, 0.0115, [0.033, 0, z], [0.067, -0.004, z], [l - 0.008, -0.014, z], [l, -0.03, z]);
    oval(h, m, [l, -0.03, z], [0.011, 0.011, 0.011]);
  }
  cord(h, m, 0.015, [-0.006, 0, 0.02], [0.024, 0.009, 0.05], [0.057, -0.014, 0.054]);
  if (old)
    for (let i = 0; i < 3; i++)
      cord(h, mat(0x91553e), 0.0016, [-0.02, 0.024, i * 0.012], [0.018, 0.029, i * 0.008], [0.05, 0.017, i * 0.01]);
  return h;
}
function sleeve(p: T.Group, cloth: T.Material, old = false) {
  const h = hand(p, old);
  const top = rod(p, cloth, [0, 0, 0], [0, 1, 0], 0.082, 0.057);
  const elbow = oval(p, cloth, [0, 0, 0], [0.059, 0.062, 0.06]);
  const fore = rod(p, cloth, [0, 0, 0], [0, 1, 0], 0.061, 0.037);
  const cuff = rod(p, mat(old ? 0xcebb94 : 0x90adc1), [0, 0, 0], [0, 1, 0], 0.047, 0.043);
  return (shoulder: V, wrist: V, turn: number, bend: number, back = 0) => {
    const e = mix(shoulder, wrist, 0.5);
    e[1] -= Math.sqrt(Math.max(0.002, 0.32 ** 2 - vec(shoulder).distanceToSquared(vec(wrist)) * 0.25)) * 0.93;
    e[2] += back;
    elbow.position.set(...e);
    span(top, shoulder, e);
    span(fore, e, wrist);
    span(cuff, mix(e, wrist, 0.78), wrist);
    h.position.set(...wrist);
    h.rotation.set(0, turn, bend, 'YXZ');
  };
}
function shirt(p: T.Group, old: boolean, cloth: T.Material) {
  const body = group(p),
    trim = mat(old ? 0x493122 : 0x123455),
    button = mat(0xbb894a, 32);
  rod(body, cloth, [0, -0.29, 0], [0, 0.14, 0], 0.138, 0.197, 24).scale.z = 0.72;
  oval(body, cloth, [0, 0.129, 0], [0.234, 0.098, 0.14]);
  rod(body, trim, [0, -0.24, 0], [0, -0.165, 0], 0.158, 0.158, 32).scale.z = 0.76;
  for (const i of [-1, 1]) {
    cord(body, trim, 0.028, [i * 0.11, 0.19, 0.05], [i * 0.08, 0.11, 0.132], [0, -0.055, 0.13]);
    oval(body, cloth, [i * 0.19, 0.121, 0], [0.087, 0.105, 0.103]);
  }
  for (let i = 0; i < 6; i++) oval(body, button, [0, 0.145 - i * 0.058, 0.138 - i * 0.005], [0.008, 0.008, 0.006]);
  rod(body, mat(skin), [0, 0.17, 0], [0, 0.32, 0], 0.071, 0.066);
  return body;
}
function leg(p: T.Group, old: boolean) {
  const m = mat(old ? 0x443834 : skin);
  const upper = rod(p, m, [0, 0, 0], [0, 1, 0], 0.091, 0.065);
  const shin = rod(p, m, [0, 0, 0], [0, 1, 0], 0.068, old ? 0.066 : 0.034);
  const knee = oval(p, m, [0, 0, 0], [0.069, 0.07, 0.067]);
  const foot = group(p),
    shoe = old ? mat(0x352623) : m;
  oval(foot, shoe, [0.046, 0.048, 0], [0.128, 0.053, 0.052]);
  if (!old)
    for (let j = 0; j < 5; j++) oval(foot, m, [0.149 + j * 0.004, 0.027, 0.04 - j * 0.02], [0.026, 0.017, 0.012]);
  return (hip: V, ankle: V) => {
    const k = mix(hip, ankle, 0.5);
    k[0] += Math.sqrt(Math.max(0.001, 0.437 ** 2 - vec(hip).distanceToSquared(vec(ankle)) * 0.25));
    span(upper, hip, k);
    span(shin, k, ankle);
    knee.position.set(...k);
    foot.position.set(...ankle);
    foot.position.y -= 0.06;
  };
}

export function samuel(p: T.Group) {
  const cloth = grain(0x9e8160),
    body = shirt(p, true, cloth),
    head = group(body, 0, 0.339, 0.032);
  const beard = mat(0xb7ac94),
    silver = mat(0xe3d7c0),
    face = mat(0xbc815e, 12);
  oval(head, face, [0, 0.014, 0], [0.137, 0.179, 0.144]);
  oval(head, beard, [0, -0.09, 0.032], [0.131, 0.14, 0.139]);
  oval(head, beard, [0, 0.06, -0.052], [0.15, 0.15, 0.134]);
  const mouth = oval(head, mat(0x432226), [0, -0.096, 0.168], [0.046, 0.009, 0.009]);
  const eyes: T.Group[] = [];
  for (const i of [-1, 1]) {
    oval(head, face, [i * 0.136, -0.012, 0], [0.031, 0.052, 0.026]);
    const eye = group(head, i * 0.055, 0.003, 0.124);
    oval(eye, mat(0xf6d6a6), [0, 0, 0], [0.033, 0.018, 0.015]);
    oval(eye, mat(0x231b17), [0.005, 0, 0.012], [0.014, 0.015, 0.008]);
    oval(eye, mat(0xffffff), [0.009, 0.005, 0.019], [0.003, 0.003, 0.002]);
    eyes.push(eye);
    oval(head, silver, [i * 0.058, 0.037, 0.134], [0.053, 0.017, 0.018]).rotation.z = -i * 0.22;
    oval(head, silver, [i * 0.04, -0.074, 0.168], [0.054, 0.023, 0.026]).rotation.z = -i * 0.31;
    for (let j = 0; j < 5; j++)
      oval(
        head,
        j % 2 ? beard : silver,
        [i * (0.023 + j * 0.019), -0.142 + j * 0.012, 0.132 - j * 0.009],
        [0.032, 0.065, 0.027],
      ).rotation.z = -i * 0.27;
  }
  oval(head, face, [0, -0.024, 0.151], [0.033, 0.052, 0.036]);
  for (let j = 0; j < 3; j++)
    cord(
      head,
      mat(0x915637),
      0.0018,
      [-0.064, 0.064 + j * 0.014, 0.109 - j * 0.007],
      [0, 0.061 + j * 0.014, 0.139 - j * 0.006],
      [0.064, 0.064 + j * 0.014, 0.109 - j * 0.007],
    );
  const left = leg(p, true),
    right = leg(p, true),
    forward = sleeve(p, cloth, true),
    far = sleeve(p, cloth, true);
  const ribbon = group(p),
    red = mat(0xcc1824, 16);
  ring(ribbon, red, [0, 0, 0], 0.048, 0.012).rotation.y = PI / 2;
  for (const i of [-1, 1])
    cord(ribbon, red, 0.009, [0, 0.02, 0.041], [i * 0.04, 0.066, 0.045], [0, 0.02, 0.043], [i * 0.029, -0.09, 0.053]);
  return (t: number, ledger: V) => {
    const rise = ease(14.4, 16, t) - ease(16, 16.62, t) * 0.91;
    const y = 0.991 + 0.212 * rise + 0.006 * sin(t * 3.6);
    body.position.set(-0.437 + 0.072 * rise, y, -0.04);
    body.rotation.set(0.07, 0.91, -0.04);
    head.rotation.set(
      0.21 - 0.21 * ease(18, 20, t) + 0.093 * sin(3 * t) * rise + 0.12 * ease(40, 41, t),
      0.16 - 0.82 * (ease(22, 23, t) - ease(25, 26, t) + ease(39, 40, t)),
      0.03 * sin(1.5 * t),
    );
    const speaking = (t > 18.7 && t < 23) || (t > 26 && t < 28) || (t > 35.9 && t < 38) || (t > 40.4 && t < 41.04);
    mouth.scale.y = speaking ? 0.014 + 0.009 * sin(24 * t) : 0.005;
    for (const eye of eyes) eye.scale.y = 1 - 0.95 * Math.pow(Math.max(0, cos(t * 1.63)), 245);
    left([-0.45, y - 0.225, 0.056], [-0.28 + 0.16 * ease(15.94, 16.66, t), 0.06, 0.17]);
    right([-0.46, y - 0.225, -0.15], [-0.47 + rise * 0.19, 0.06, -0.145]);
    const give = ease(24.8, 26.9, t) - ease(28, 29.6, t);
    const wrist = mix([-0.051, 0.984, 0.235], [ledger[0] - 0.124, ledger[1] - 0.048, ledger[2] + 0.04], give);
    forward([-0.53, y + 0.12, 0.106], wrist, 0, 0.03);
    ribbon.position.set(wrist[0] - 0.083, wrist[1] - 0.012, wrist[2]);
    ribbon.scale.setScalar(ease(32.1, 33.35, t));
    far([-0.311, y + 0.1, -0.154], [-0.166, 0.82, -0.09], 0, -0.6);
  };
}

export function woman(p: T.Group, running: true): (t: number) => void;
export function woman(p: T.Group, running?: false): (t: number, ledger: V) => void;
export function woman(p: T.Group, running = false) {
  const root = group(p),
    blue = grain(0x406a9c),
    hair = mat(0x301820, 23, 0x524041);
  const body = shirt(root, false, blue),
    head = group(body, 0, 0.352, 0);
  oval(head, mat(skin), [0, 0, 0], [0.128, 0.165, 0.126]);
  oval(head, hair, [0, 0.037, -0.024], [0.156, 0.165, 0.159]);
  const locks = group(head);
  for (let j = -6; j <= 6; j++) {
    const x = j * 0.022,
      z = -0.151 + x * x * 6;
    cord(
      locks,
      hair,
      0.032,
      [x, 0.108, z * 0.72],
      [x, 0.008, z],
      [x * 0.97, -0.156, z - 0.029],
      [x * 0.78 + 0.02 * cos(j), -0.328 + 0.036 * cos(j), z - 0.086],
    );
  }
  const bow = group(head, 0, -0.058, -0.19);
  for (const i of [-1, 1])
    cord(bow, mat(0xdf1625), 0.015, [0, 0, 0], [0.085 * i, 0.031, 0], [0, 0, 0], [0.054 * i, -0.157, -0.055]);
  const loose = group(root);
  cord(loose, mat(0xce192a), 0.011, [0, 0, 0], [0.031, -0.042, 0.022], [-0.02, -0.103, 0.04], [-0.016, -0.16, 0.065]);
  loose.visible = false;
  const dress = new T.CylinderGeometry(0.151, 0.35, 0.601, 56, 6, true);
  const v = dress.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const a = Math.atan2(v.getX(i), v.getZ(i)),
      d = 0.28 - v.getY(i);
    const s = 1 + 0.12 * d * cos(14 * a);
    v.setXYZ(i, v.getX(i) * s, v.getY(i) + d ** 5 * (sin(8 * a) + 0.56 * cos(19 * a)), v.getZ(i) * s);
  }
  dress.computeVertexNormals();
  blue.side = T.DoubleSide;
  const skirt = group(root);
  skirt.add(new T.Mesh(dress, blue));
  skirt.children[0].position.y = -0.281;
  const left = leg(root, false),
    right = leg(root, false),
    near = sleeve(root, blue),
    far = sleeve(root, blue);
  const lamp = lantern(root);
  // The ledger stays under her belt when she needs both hands on the ledge.
  if (running) {
    const book = group(body, 0.14, -0.167, -0.102);
    book.rotation.z = -0.27;
    rod(book, mat(0x572c19), [0, -0.12, 0], [0, 0.13, 0], 0.133, 0.133, 4).scale.z = 0.34;
    rod(book, mat(0x221511), [0, -0.036, 0], [0, 0.024, 0], 0.139, 0.139, 4).scale.z = 0.39;
  }
  const pose = (x: number, y: number, z: number, yaw: number) => {
    body.position.set(x, y, z);
    body.rotation.y = yaw;
    skirt.position.set(x, y - 0.18, z);
  };
  function mine(t: number, ledger: V) {
    lamp.o.visible = false;
    const lean = ease(15.76, 16.74, t) - ease(17.3, 19.1, t);
    const exit = ease(41, 43, t);
    root.position.set(-0.49 * exit, 0, exit * 1.4);
    pose(0.383 - 0.106 * lean, 1.23 - 0.122 * lean + 0.006 * sin(4 * t), 0.342, -2.02 - 1.7 * exit);
    left([0.36, 0.925, 0.43], [0.29, 0.06, 0.49]);
    right([0.4, 0.925, 0.24], [0.318, 0.06, 0.15]);
    skirt.rotation.z = -0.11 * lean;
    const reach = ease(29.1, 30.6, t) - ease(30.85, 32.3, t),
      knot = ease(31.6, 32.2, t) - ease(34.2, 35.5, t);
    const take = ease(25.9, 27.6, t);
    // Withdraw from his shoulder before the ledger crosses between them.
    const support = mix(
      [-0.222, 1.103 + 0.062 * (1 - lean) - 0.073 * ease(18.8, 20, t), 0.112],
      [0.219, 1.014, 0.323],
      ease(24, 25.6, t),
    );
    const receive = mix(support, [ledger[0] + 0.113, ledger[1] - 0.048, ledger[2] + 0.06], take);
    const fingers = mix(mix(receive, [0.635, 1.548, 0.506], reach), [-0.019, 1.018 + 0.031 * cos(t * 7), 0.29], knot);
    near([body.position.x - 0.083, body.position.y + 0.123, 0.49], fingers, PI, -0.046);
    far(
      [body.position.x + 0.072, body.position.y + 0.13, 0.19],
      mix([0.04, 1.1, 0.025], [ledger[0] + 0.079, ledger[1] - 0.102, ledger[2] - 0.044], take),
      PI,
      0,
    );
    const pull = ease(30.56, 30.94, t);
    bow.position.set(0.026 * pull, -0.058 - 0.132 * pull, -0.19 - 0.124 * pull);
    loose.visible = t > 30.64 && t < 33.12;
    loose.position.set(fingers[0] - 0.091, fingers[1] - 0.021, fingers[2]);
    loose.rotation.z = 0.17 * Math.sin(t * 7);
    loose.scale.setScalar(ease(30.64, 31.13, t) - ease(32.16, 33.12, t));
    bow.scale.setScalar(1 - pull);
    locks.rotation.x = 0.07 * cos(t * 3) + exit * 0.71;
    head.rotation.x = 0.12 + 0.09 * sin(t * 2);
  }
  function dash(t: number) {
    const fall = ease(49, 50.24, t) - ease(51.95, 54.2, t);
    const skid = ease(49, 49.8, t) - ease(52.2, 53.4, t);
    const step = (Math.min(49, t) - 43 + Math.max(t - 53.5, 0)) * Math.PI * 2;
    const x = runX(t);
    root.position.set(x, 0, -0.59 + 0.43 * skid);
    const bounce = 0.051 * Math.abs(sin(step));
    pose(0.048, 1.186 + bounce - 0.34 * fall, 0, 2.04);
    body.rotation.x = 0.18 + 0.29 * fall;
    skirt.rotation.z = -0.16 + 0.071 * sin(step);
    locks.rotation.x = 0.42 + 0.104 * cos(step);
    bow.visible = false;
    for (const i of [-1, 1]) {
      const a = step + (i === -1 ? PI : 0);
      // Keep the planted foot still in world space for half the cycle.
      const phase = (a / (2 * PI)) % 1,
        stride = t < 53.5 ? 0.56 : 0.69;
      const plant = phase < 0.5 ? 0.5 - 2 * phase : ease(0.5, 1, phase) - 0.5;
      const foot: V = [
        stride * plant + 0.26 * skid * i,
        0.06 + 0.184 * Math.max(0, -sin(a)),
        i * 0.096 + (i === 1 ? 0.16 * skid : 0),
      ];
      (i === 1 ? left : right)([0, body.position.y - 0.28, i * 0.09], foot);
    }
    const wrist: V = [0.267 + 0.156 * sin(step), 0.95 + bounce - 0.22 * fall, 0.299 + 0.38 * fall];
    near([0, body.position.y + 0.1, 0.151], wrist, -1.34, -0.8);
    far([0.08, body.position.y + 0.08, -0.166], [0.32, 1.12 - 0.13 * skid, -0.438 - 0.41 * skid], 1.45, 0.35);
    lamp.o.position.set(wrist[0], wrist[1] - 0.022, wrist[2] + 0.055);
    lamp.o.rotation.set(-0.92 * fall, 0, 0.51 * sin(step - 0.94) + 0.34 * sin(t * 6) * fall);
    lamp.light.intensity = 2.8 + 0.19 * sin(t * 32);
    lamp.halo.material.opacity = 0.83 + sin(t * 27) * 0.09;
  }
  if (running) return dash;
  return mine;
}
export function runX(t: number) {
  return -6.85 + 1.12 * (Math.min(t, 49) - 43) + 0.65 * ease(49, 50.3, t) + 1.38 * Math.max(0, t - 53.5);
}
