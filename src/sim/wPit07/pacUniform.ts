import * as T from 'three';
import type { WorldPose } from '../worldPose';
import { batchParts } from './kit';
import { hardHat } from './pacHelmet';
import type { StickmanView } from '../view';
import { CAST } from '../../studio/cast';
import { Wardrobe } from '../../studio/models';
import { BOOT, outfitOf } from '../../studio/wardrobeParts';
import { FILM_FONT } from '../../graphics/font';
import {
  V,
  abs,
  cos,
  dye,
  exp,
  painted,
  panel,
  part,
  piping,
  reflective,
  seam,
  sin,
  smooth,
  tab,
  textiles,
  turned,
  type Textiles,
} from './pacTailor';

function jacket(f: Textiles) {
  const body = new T.Group();
  body.name = 'Seragam lapangan • Budi';
  const map = painted(2048, 1024, (c) => {
    const orange = c.createLinearGradient(0, 0, 0, 1024);
    for (const [y, color] of [
      [0, '#b84610'],
      [0.08, '#ff8a25'],
      [0.46, '#f77017'],
      [0.76, '#e8560f'],
    ] as const)
      orange.addColorStop(y, color);
    c.fillStyle = orange;
    c.fillRect(0, 0, 2048, 1024);
    c.fillStyle = '#253a50';
    c.fillRect(0, 790, 2048, 234);
    // Over-shoulder braces meet a continuous high-visibility belt.
    for (const x of [199, 825, 1223, 1849]) {
      c.fillStyle = '#bc5014';
      c.fillRect(x - 45, 0, 90, 740);
      c.fillStyle = '#e2e7dc';
      c.fillRect(x - 41, 0, 82, 740);
      for (const dx of [-36, 36]) seam(c, x + dx, 0, x + dx, 740);
    }
    reflective(c, 690, 99);
    for (const y of [164, 171, 678, 796, 980, 988]) seam(c, 0, y, 2048, y);
    // Centre placket and zipper teeth. Leave the collar open at the top.
    c.fillStyle = '#182a3a';
    c.fillRect(1000, 0, 48, 1024);
    c.fillStyle = '#6e807f';
    c.fillRect(1022, 0, 4, 1024);
    for (let y = 0; y < 1024; y += 9) {
      c.fillStyle = '#bbc2b9';
      c.fillRect(1015, y, 10, 4);
      c.fillRect(1024, y + 4, 10, 4);
    }
    for (const x of [992, 1056, 504, 1544]) seam(c, x, 0, x, 1024);
    dye(c);
  });
  const fabric = f.cloth(0xffffff, 3.4, 1.7, map);
  // Gently taper the waist. Extra ease near the belt gathers into folds.
  function shell(a: number, v: number) {
    const tuck = exp(-(((v - 0.14) / 0.12) ** 2));
    const fold =
      tuck * (0.005 * sin(71 * v + 4 * sin(3 * a)) + 0.003 * cos(9 * a + 15 * v)) +
      0.002 * sin(8 * a + 9 * v) * sin(v * Math.PI) +
      0.0016 * cos(17 * a - 2 * v);
    const cap = smooth(v, 0.978, 1);
    const rx = 0.153 + 0.008 * smooth(v, 0.24, 0.79) - 0.049 * cap + 0.004 * tuck;
    const rz = 0.123 + 0.002 * smooth(v, 0.27, 0.61) - 0.034 * cap + 0.005 * tuck;
    const gather = 0.0038 * sin(36 * v + 5 * sin(3 * a) + a * 4) * exp(-(((v - 0.4) / 0.19) ** 2));
    return V((rx + fold + gather) * sin(a), -0.012 + 0.412 * v, (rz + fold + gather) * cos(a));
  }
  part(body, panel(104, 68, shell), fabric);
  const zipper = tab(body, f.snap, 0, 0.294, 0.129, 0.012, 0.023, 0.006, 0.002);
  zipper.rotation.z = -0.15;
  tab(body, f.hem, 0, 0.286, 0.134, 0.006, 0.014, 0.004);
  // Tailor the pocket, flap and name strip to the local curvature of the chest.
  const pocketMat = f.cloth(
    0xffffff,
    0.42,
    0.35,
    painted(384, 320, (c) => {
      c.fillStyle = '#ee6a1b';
      c.fillRect(0, 0, 384, 320);
      for (const x of [9, 17, 367, 375]) seam(c, x, 0, x, 320);
      seam(c, 0, 306, 384, 306);
      seam(c, 0, 298, 384, 298);
      c.fillStyle = 'rgba(102,42,13,.16)';
      c.fillRect(176, 0, 6, 320);
      c.fillRect(212, 0, 5, 320);
      dye(c);
    }),
  );
  const label = f.cloth(
    0xffffff,
    0.43,
    0.12,
    painted(384, 96, (c) => {
      c.fillStyle = '#203446';
      c.fillRect(0, 0, 384, 96);
      c.fillStyle = '#faf7de';
      c.textAlign = 'center';
      c.font = `700 62px ${FILM_FONT}`;
      c.fillText('B U D I', 192, 70);
      seam(c, 0, 6, 384, 6);
      seam(c, 0, 90, 384, 90);
      dye(c);
    }),
  );
  for (const side of [-1, 1]) {
    const center = 0.47 * side;
    const piece = (a: number, h: number, d: number) => {
      const angle = center + a * 0.289;
      return shell(angle, h).addScaledVector(V(sin(angle), 0, cos(angle)), d);
    };
    part(
      body,
      panel(
        20,
        10,
        (a, t) =>
          piece(
            a,
            0.414 + 0.182 * t - 0.019 * (1 - t) * (1 - abs(a)),
            0.004 + 0.005 * sin(t * Math.PI) * cos(1.57 * a),
          ),
        -1,
        1,
      ),
      pocketMat,
    );
    part(
      body,
      panel(20, 5, (a, t) => piece(a, 0.55 + 0.061 * t - 0.016 * (1 - t) * (1 - abs(a)), 0.012 - 0.006 * t), -1, 1),
      f.orange,
    );
    piping(
      body,
      f.thread,
      [-1, -0.65, 0, 0.65, 1].map((a) => piece(a, 0.56 - 0.016 * (1 - abs(a)), 0.012)),
      0.0012,
    );
    const stud = part(body, new T.CylinderGeometry(0.0048, 0.0048, 0.004, 12), f.snap);
    stud.position.copy(piece(0, 0.566, 0.013));
    stud.rotation.set(Math.PI / 2, center, 0, 'YXZ');
    if (side < 0)
      part(
        body,
        panel(16, 3, (a, t) => piece(a * 0.94, 0.624 + t * 0.057, 0.004), -1, 1),
        label,
      );
    else
      for (const [d, mat] of [
        [-0.12, f.navy],
        [0.02, f.snap],
      ] as const) {
        const pen = tab(body, mat, 0, 0, 0, 0.007, 0.033, 0.006);
        pen.position.copy(piece(d, 0.633, 0.008));
        pen.rotation.y = center;
      }
    // Two turned-down collar leaves, with a visible folded edge.
    const collar = (u: number, t: number) => {
      const a = side * (0.06 + 0.18 * (1 - t) + u * (0.89 - 0.23 * (1 - t)));
      const y = 0.397 - 0.021 * (1 - t) - 0.043 * (1 - t) * (1 - abs(2 * u - 1));
      const pad = 0.003 + 0.008 * (1 - t);
      return shell(a, (y + 0.012) / 0.412).addScaledVector(V(sin(a), 0, cos(a)), pad);
    };
    const leaf = panel(18, 9, (u, t) => collar(side === 1 ? u : 1 - u, t), 0, 1);
    part(body, leaf, f.navy);
    piping(
      body,
      f.hem,
      Array.from({ length: 13 }, (_, i) => collar(i / 12, 0)),
      0.002,
    );
    piping(
      body,
      f.thread,
      Array.from({ length: 13 }, (_, i) => collar(i / 12, 0.106).add(V(0, 0, 0.0007))),
      0.0006,
    );
  }
  part(
    body,
    turned([
      [0.354, 0.102, 0.085],
      [0.391, 0.096, 0.085],
      [0.408, 0.087, 0.079],
      [0.409, 0.078, 0.071],
      [0.365, 0.077, 0.068],
    ]),
    f.navy,
  );
  part(
    body,
    turned([
      [-0.028, 0.141, 0.109],
      [-0.024, 0.157, 0.128],
      [0.003, 0.157, 0.128],
      [0.009, 0.149, 0.114],
    ]),
    f.hem,
  );
  tab(body, f.snap, 0, -0.011, 0.13, 0.052, 0.029, 0.009);
  tab(body, f.rubber, 0, -0.011, 0.136, 0.037, 0.019, 0.004);
  for (const a of [-2.53, -1.25, -0.61, 0.61, 1.25, 2.53]) {
    const loop = tab(body, f.navy, 0.157 * sin(a), -0.008, 0.129 * cos(a), 0.016, 0.044, 0.01);
    loop.rotation.y = a;
  }
  batchParts(body);
  return body;
}

// Keep the stock limb meshes and the bone-local garment dimensions. The
// cylinder UV points down the limb, from the shoulder or hip to the cuff.
function limbCloth(f: Textiles, segment: 'upper' | 'fore' | 'thigh' | 'shin') {
  const map = painted(768, 1024, (c) => {
    c.fillStyle = '#2b4157';
    c.fillRect(0, 0, 768, 1024);
    if (segment === 'upper') {
      c.fillStyle = '#f47720';
      c.fillRect(0, 0, 768, 700);
      reflective(c, 478, 141);
      for (const y of [692, 708]) seam(c, 0, y, 768, y);
    } else if (segment === 'fore') {
      c.fillStyle = '#172b3b';
      c.fillRect(0, 789, 768, 235);
      for (const y of [769, 790, 925]) seam(c, 0, y, 768, y);
    } else if (segment === 'shin') {
      reflective(c, 314, 105);
    } else {
      c.fillStyle = '#213548';
      c.fillRect(0, 875, 768, 149);
      seam(c, 0, 866, 768, 866);
      seam(c, 0, 881, 768, 881);
    }
    for (const x of [41, 54, 714, 727]) seam(c, x, 0, x, 1024);
    dye(c);
  });
  return f.cloth(0xffffff, 1.1, 1.5, map);
}

// Add the welt and tread to the two existing wardrobe shoes. Follow the toe
// pitch as well as the default yaw, so the rig stays inside each boot in swing.
function dressBoots(groups: T.Object3D[], f: Textiles) {
  const leather = f.cloth(0x684430, 0.85, 0.7);
  const bootColor = new T.Color(BOOT);
  const shoes = groups.filter(
    (g) =>
      g instanceof T.Group &&
      g.children.some(
        (child) =>
          child instanceof T.Mesh &&
          child.geometry instanceof T.SphereGeometry &&
          child.material.color.equals(bootColor),
      ),
  );
  for (const shoe of shoes) {
    for (const child of shoe.children) {
      if (child instanceof T.Mesh && child.material.color.equals(bootColor)) child.material = leather;
    }
    tab(shoe, f.rubber, 0, -0.011, 0.005, 0.09, 0.031, 0.215, 0.014);
    tab(shoe, f.rubber, 0, 0.018, 0.093, 0.085, 0.044, 0.062, 0.019);
    tab(shoe, f.thread, 0, 0.003, 0.007, 0.092, 0.005, 0.214, 0.002);
    for (let k = 0; k < 3; k++)
      tab(shoe, f.hem, 0, 0.072 - 0.005 * k, 0.003 + 0.018 * k, 0.044, 0.005, 0.005).rotation.y =
        0.23 * (k % 2 ? 1 : -1);
    batchParts(shoe as T.Group);
  }
  return (p: WorldPose) =>
    shoes.forEach((shoe, i) => {
      const a = p.soleAnkle[i],
        t = p.soleToe[i];
      const pitch = -Math.atan2(t.y - a.y, Math.hypot(t.x - a.x, t.z - a.z));
      shoe.rotation.set(pitch, shoe.rotation.y, 0, 'YXZ');
    });
}

// A local costume override. Budi retains the native head, hair, expression,
// limbs, shoes and proportions, including the PAC scene's unit scale.
export function pacUniform(view: StickmanView) {
  const budi = CAST.find((a) => a.id === 'mine_crew')!;
  const base = outfitOf(budi).base;
  const initial = view.group.children.length;
  const wardrobe = new Wardrobe(
    {
      ...budi,
      face: { brow: budi.face?.brow },
      scale: 1,
      shirt: '#253a50',
      trim: '#253a50',
      pants: '#26394b',
      outfitSpec: { base: { ...base, pelvisPants: true }, pieces: [] },
    },
    view,
  );
  hardHat(view.headGroup);
  const f = textiles();
  const boots = dressBoots(view.group.children.slice(initial), f);
  const shirt = jacket(f);
  view.group.add(shirt);
  const fabric = {
    upper: limbCloth(f, 'upper'),
    fore: limbCloth(f, 'fore'),
    thigh: limbCloth(f, 'thigh'),
    shin: limbCloth(f, 'shin'),
  };
  for (let i = 0; i < 2; i++) {
    // The gloved fingers are attached to the two moving sack seams.
    view.hands[i].visible = view.handOutlines[i].visible = false;
    for (const key of ['upper', 'fore', 'thigh', 'shin'] as const) {
      const bone = view[key][i];
      for (const item of bone.children) {
        if (!(item instanceof T.Mesh) || !(item.geometry instanceof T.CylinderGeometry)) continue;
        const { radiusTop, radiusBottom, height } = item.geometry.parameters;
        if (height < 0.8) {
          // Leather overlays on the original boot shaft.
          item.material = f.cloth(0x644630, 0.85, 0.86);
          continue;
        }
        const cuts = 30;
        const sleeve = new T.CylinderGeometry(radiusTop, radiusBottom, height, 36, cuts);
        const { position, uv } = sleeve.attributes;
        for (let j = 0; j < (cuts + 1) * 37; j++) {
          const u = uv.getX(j),
            v = uv.getY(j),
            a = u * 2 * Math.PI;
          const crease = exp(-(((v - 0.84) / 0.143) ** 2)) + 0.8 * exp(-(((v - 0.14) / 0.13) ** 2));
          const fold =
            1 +
            sin(v * Math.PI) * (0.028 * sin(6 * a + v * 5) + 0.018 * cos(4 * a - v * 9)) +
            0.065 * crease * sin(v * 58 + 2 * sin(a * 2 + v * 5));
          uv.setY(j, 1 - v);
          position.setXYZ(j, position.getX(j) * fold, position.getY(j), position.getZ(j) * fold);
        }
        sleeve.computeVertexNormals();
        item.geometry.dispose();
        item.geometry = sleeve;
        item.material = fabric[key];
      }
    }
    for (const yoke of [...view.yokeBalls[i], ...view.yokeRods[i]]) yoke.material = f.orange;
    const shoulder = part(view.shoulders[i], new T.SphereGeometry(1.58, 24, 16), f.orange);
    shoulder.scale.y = 1.13;
    part(view.elbows[i], new T.SphereGeometry(1.56, 24, 16), f.navy);
    part(view.knees[i], new T.SphereGeometry(1.38, 24, 16), f.navy);
    part(view.fore[i], new T.CylinderGeometry(1.44, 1.52, 0.132, 32), f.rubber, 0, 0.405, 0);
    part(view.shin[i], new T.CylinderGeometry(1.64, 1.67, 0.05, 32), f.rubber, 0, 0.1, 0);
    part(view.shin[i], new T.CylinderGeometry(1.67, 1.67, 0.008, 32), f.thread, 0, 0.126, 0);
  }
  return {
    updateWorld(p: WorldPose) {
      wardrobe.updateWorld(p);
      boots(p);
      shirt.position.copy(p.pelvis);
      shirt.quaternion.copy(p.torsoQ);
    },
  };
}
