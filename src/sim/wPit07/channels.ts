import * as T from 'three';
import { at, links, ponds, crossings } from './plan';
import { Kit, iron, ochre, ink } from './kit';
import { surface } from './terrain';

export function channels(k: Kit) {
  for (let i = 0; i < links.length; i++) {
    const { mid, length, yaw, width: w } = crossings[i];
    const h = ponds[i].level,
      l = ponds[i + 1].level;
    k.group('Saluran penghubung ' + (i + 1), at(mid[0], 0, mid[1]), yaw, () => {
      const span = length + 0.38;
      const top = h + 0.8;
      for (let x of [-1.29, 1.29]) {
        k.box(x, top - 0.84, 0, 0.23, 1.68, span, k.cement);
        k.box(x, top, 0, 0.28, 0.08, span, 0xd1c8aa);
        for (let dir of [-1, 1])
          k.box(x * 1.2, h - 0.26, dir * (span * 0.5 + 0.49), 0.23, 1.04, 1.33, k.cement).rotation.y =
            Math.sign(x) * dir * 0.43;
      }
      k.box(0, l - 0.56, 0, 2.58, 0.26, span, k.cement);
      const len = Math.sqrt(span * span + (l - h) ** 2);
      const plane = new T.PlaneGeometry(2.42, len).rotateX(-Math.PI / 2);
      const o = k.mesh(plane, surface(ponds[i].color), 0, (l + h) / 2 + 0.012, 0);
      o.rotation.x = Math.atan2(h - l, span);
      o.castShadow = false;
      for (let j = 0; j < 18; j++) {
        let z = (j % 2 ? 1 : -1) * span * (0.32 + 0.024 * (j % 6)),
          x = 0.96 * Math.sin(19 * j);
        k.box(
          x,
          (l + h) / 2 + ((l - h) * z) / span + 0.023,
          z,
          0.021,
          0.007,
          0.25 * (1 + (j % 3)),
          0xc4d8cc,
        ).rotation.x = o.rotation.x;
      }
      k.box(0, top + 0.12, 0, 3.42, 0.19, w, k.cement);
      for (let side of [-1, 1]) {
        k.box(side * 1.536, top - 0.241, 0, 0.34, 0.557, w, k.cement);
        k.box(side * 1.704, top + 0.156, 0, 0.052, 0.077, w, iron);
      }
      for (let sign of [-1, 1]) {
        const z = sign * (w / 2 - 0.085);
        for (let x of [-1.57, 0, 1.57]) {
          k.cyl(x, top + 0.7, z, 0.044, 1.05, ochre);
          k.cyl(x, top + 0.28, z, 0.07, 0.21, iron);
          k.cyl(x, top + 1.01, z, 0.045, 0.15, ink);
        }
        for (let y of [0.74, 1.21]) k.rod([-1.59, top + y, z], [1.59, top + y, z], 0.039, ochre);
      }
    });
  }
}
