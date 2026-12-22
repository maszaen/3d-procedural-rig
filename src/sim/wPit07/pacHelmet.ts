import * as T from 'three';
import { batchParts, rng } from './kit';
import { V, abs, cos, exp, finish, painted, panel, part, piping, sin, smooth, tab, tau, turned } from './pacTailor';

export function hardHat(head: T.Group) {
  const hat = new T.Group();
  hat.name = 'Helm • cangkang dan suspensi';
  hat.rotation.x = -0.066;
  hat.position.set(0, 0.075, -0.014);
  head.add(hat);
  const plastic = finish(0xffb919, 0.39);
  const underside = finish(0xcb790c, 0.57);
  const liner = finish(0x293137, 0.71);
  const steel = finish(0x89989b, 0.4, 0.45);
  const tape = finish(0xf5f4de, 0.37, 0.11);
  const groove = finish(0x75420e, 0.76);
  const rnd = rng(981);
  plastic.map = painted(1024, 512, (c) => {
    c.fillStyle = '#fffefa';
    c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 520; i++) {
      const x = 1024 * rnd(),
        y = 512 * rnd();
      c.strokeStyle = 'rgba(86,73,54,' + (0.03 + 0.13 * rnd()) + ')';
      c.lineWidth = 0.35 + 0.8 * rnd();
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + rnd() * 9, y + rnd() * 3 - 1);
      c.stroke();
    }
  });
  // Mold the spine and two stiffening ribs into the actual crown. They
  // taper into the front panel, leaving room for the reflective inlay.
  const crown = (a: number, t: number) => {
    const phi = t * Math.PI * 0.5,
      r = Math.pow(Math.max(0, cos(phi)), 0.81);
    const x = 0.193 * sin(a) * r;
    const z = 0.212 * cos(a) * r;
    const rib = (offset: number, width: number) => exp(-(((abs(x) - offset) / width) ** 4));
    const y =
      0.006 +
      0.165 * sin(phi) +
      smooth(t, 0.14, 0.52) * (0.013 * rib(0, 0.024) + 0.008 * rib(0.076, 0.012) - 0.003 * rib(0.044, 0.009));
    return V(x, y, z - 0.007 * t);
  };
  part(hat, panel(144, 52, crown), plastic);
  const lip = (a: number, t: number) => {
    const peak = smooth(cos(a), 0.33, 1);
    return V(
      (0.191 + 0.017 * t) * sin(a),
      0.008 - t * (0.007 + 0.013 * peak) - 0.004 * sin(Math.PI * t),
      (0.211 + (0.014 + 0.064 * peak) * t) * cos(a),
    );
  };
  part(
    hat,
    panel(112, 10, (a, t) => lip(a, 1 - t)),
    plastic,
  );
  part(
    hat,
    panel(112, 9, (a, t) => lip(a, t).add(V(0, -0.0065, 0))),
    underside,
  );
  const edge = Array.from({ length: 112 }, (_, i) => lip((tau * i) / 112, 1).add(V(0, -0.003, 0)));
  piping(hat, plastic, edge, 0.0037, true);
  part(
    hat,
    turned(
      [
        [-0.014, 0.181, 0.205],
        [-0.011, 0.189, 0.211],
        [0.002, 0.194, 0.214],
        [0.012, 0.194, 0.212],
        [0.014, 0.192, 0.211],
      ],
      96,
    ),
    plastic,
  );
  part(
    hat,
    turned(
      [
        [-0.022, 0.182, 0.204],
        [-0.019, 0.19, 0.21],
        [-0.012, 0.191, 0.21],
        [-0.006, 0.187, 0.204],
      ],
      80,
    ),
    liner,
  );
  const inset = (a: number, t: number, delta: number) =>
    crown(a, t).addScaledVector(V(sin(a), t * 1.6, cos(a)).normalize(), delta);
  for (const side of [-1, 1]) {
    // The recesses and tape follow the curved wall, including its sloping ends.
    for (let k = 0; k < 3; k++) {
      const a = (1.27 + 0.183 * k) * side;
      const slot = Array.from({ length: 6 }, (_, j) => inset(a - 0.052 + j * 0.021, 0.234, 0.001));
      piping(hat, underside, slot, 0.0068);
      piping(
        hat,
        groove,
        slot.map((p) => p.clone().add(V(0.0035 * side, 0.002, 0))),
        0.004,
      );
    }
    for (const [a, b] of [
      [0.68, 1.25],
      [1.3, 1.46],
      [1.51, 1.67],
      [2.31, 2.94],
    ]) {
      part(
        hat,
        panel(
          18,
          6,
          (u, t) => inset(u + side * 0.062 * t, 0.065 + t * 0.096, 0.0017),
          side === 1 ? a : -b,
          side === 1 ? b : -a,
        ),
        tape,
      );
    }
    const mount = tab(hat, underside, side * 0.194, 0.009, -0.022, 0.012, 0.035, 0.075, 0.005);
    mount.rotation.y = 0.096 * side;
    tab(hat, liner, side * 0.201, 0.013, -0.021, 0.004, 0.012, 0.045);
    const stud = part(hat, new T.CylinderGeometry(0.006, 0.006, 0.006, 12), steel, side * 0.201, 0.008, -0.048);
    stud.rotation.z = Math.PI / 2;
  }
  part(
    hat,
    panel(32, 5, (u, t) => inset(u, 0.076 + 0.102 * t + 0.03 * abs(u), 0.0017), -0.205, 0.205),
    tape,
  );
  // Low-profile ratchet at the nape, underneath the rear flange.
  tab(hat, liner, 0, -0.045, -0.204, 0.114, 0.04, 0.019, 0.009);
  part(hat, new T.CylinderGeometry(0.024, 0.024, 0.018, 24), liner, 0, -0.041, -0.22).rotation.x = Math.PI / 2;
  part(hat, new T.CylinderGeometry(0.015, 0.015, 0.019, 18), steel, 0, -0.041, -0.221).rotation.x = Math.PI / 2;
  batchParts(hat);
}
