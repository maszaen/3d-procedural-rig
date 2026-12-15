import * as T from 'three';
import { box, flat, glow, grain, group, mat, oval, put, random, rod, type V } from './props';

export function valley(p: T.Group) {
  const rand = random(1849),
    iron = flat(0x090e17),
    sky = group(p);
  const plane = new T.PlaneGeometry(600, 320, 1, 40),
    colors = [];
  for (let i = 0; i < plane.attributes.position.count; i++) {
    const h = plane.attributes.position.getY(i);
    colors.push(...new T.Color(0x10172b).lerp(new T.Color(0x84a7ad), Math.exp(-Math.pow((h - 1) / 41, 2))).toArray());
  }
  plane.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  put(sky, new T.Mesh(plane, new T.MeshBasicMaterial({ vertexColors: true, fog: false })), 0, 0, -190);
  const stars = [];
  for (let i = 0; i < 1100; i++) stars.push((rand() - 0.5) * 310, rand() * 75, -176);
  const dots = new T.BufferGeometry();
  dots.setAttribute('position', new T.Float32BufferAttribute(stars, 3));
  put(sky, new T.Points(dots, new T.PointsMaterial({ size: 0.128, color: 0x93b4db, fog: false })));
  oval(p, flat(0xffedce), [-35, 23, -130], [6, 6, 6]);
  glow(p, [-35, 23, -123], 61, 0x7087a2).material.opacity = 0.53;
  for (const [z, top, color] of [
    [-108, 19, 0x445d70],
    [-76, 13, 0x2c4256],
    [-40, 4, 0x19293a],
    [-15, -8, 0x101c28],
  ]) {
    const verts: number[] = [],
      faces: number[] = [];
    for (let i = 0; i <= 380; i++) {
      const x = i * 0.68 - 130;
      const y = top + 7 * Math.sin(x * 0.092 + z) + 3 * Math.cos(x * 0.27) + rand() * 2.3 + Math.abs(x) * 0.13;
      verts.push(x, -60, z, x, y, z + rand() * 4);
      if (i) faces.push(2 * i - 2, 2 * i, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i - 1);
      if (z === -15 && rand() < 0.76) rod(p, flat(color), [x, y - 3, z + 3], [x, y + rand() * 5, z + 3], 1, 0, 5);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    geo.setIndex(faces);
    put(p, new T.Mesh(geo, flat(color)));
  }
  box(p, iron, [0, -0.35, 0], [120, 0.7, 3.2]);
  for (let i = -7; i <= 7; i++) {
    const x = i * 7;
    for (const side of [-1, 1]) {
      rod(p, iron, [x + side * 2.7, -26, 0], [x + side * 0.86, 0, 0], 0.34, 0.24, 5);
      for (let j = 1; j <= 5; j++) rod(p, iron, [x + side * 1.5, -4 * j, 0], [x - side * 1.5, 4 - 4 * j, 0], 0.12);
    }
    for (let j = 1; j <= 5; j++) box(p, iron, [x, -4 * j, 0], [5, 0.25, 2]);
  }
  const car = group(p);
  const wheels = flat(0x121928),
    glass = flat(0x1a2430);
  for (let i = 0; i < 4; i++) {
    const x = -i * 12.55;
    box(car, iron, [x, 1.39, 0], [12, 1.83, 2.5]);
    box(car, iron, [x, 2.35, 0], [12.4, 0.18, 2.75]);
    box(car, iron, [x, 2.49, 0], [10, 0.25, 1.18]);
    for (let j = -4; j <= 4; j++) box(car, glass, [x + j * 1.17, 1.34, 1.25], [0.82, 0.88, 0.018]);
    for (const side of [-1, 1])
      for (const axle of [3.4, 4.54]) oval(car, wheels, [x + side * axle, 0.41, 0.87], [0.44, 0.44, 0.27]);
  }
  box(car, iron, [8.6, 1, 0], [4.6, 1.27, 2.31]);
  box(car, iron, [12.37, 1.49, 0], [2.55, 2.34, 2.5]);
  box(car, iron, [12.37, 2.7, 0], [2.95, 0.16, 2.72]);
  rod(car, iron, [13, 1.23, 0], [19, 1.23, 0], 0.93);
  rod(car, iron, [18.16, 1.88, 0], [18.16, 3.17, 0], 0.258, 0.53);
  for (let i = 0; i < 4; i++) oval(car, iron, [12.5 + 1.55 * i, 0.64, 0.89], [0.71, 0.71, 0.34]);
  for (let j = 0; j < 22; j++) {
    const puff = glow(car, [18 - 0.54 * j, 3.18 + 0.23 * j + rand(), 0], 2 + j * 0.32, 0x546579);
    puff.material.opacity = 0.19 - j * 0.007;
  }
  box(car, flat(0xffdfa0), [0, 1.34, 1.27], [0.85, 0.87, 0.04]);
  glow(car, [0, 1.34, 1.35], 6);
  for (const side of [-1, 1])
    for (let i = 0; i < 30; i++) {
      const x = side * (15 + rand() * 24),
        z = rand() * 17;
      const h = (Math.abs(x) - 16) * 0.83 + rand() * 6;
      const m = flat(0x060b13);
      rod(p, m, [x, -25, z], [x, h, z], 4, 0.07, 6);
      for (let j = 0; j < 6; j++)
        rod(p, m, [x, h - 1.4 - j * 1.17, z], [x, h + 2 - j * 1.17, z], 0.74 + j * 0.22, 0, 7);
    }
  return (t: number) => {
    car.position.x = -21 + 2.64 * t;
  };
}

export function rocks(p: T.Group) {
  const rand = random(1907),
    rock = grain(0x535461);
  function stone(pos: V, r: V) {
    const geo = new T.IcosahedronGeometry(1, 1),
      v = geo.attributes.position;
    for (let j = 0; j < v.count; j++) {
      const x = v.getX(j),
        y = v.getY(j),
        z = v.getZ(j);
      const s = 1 + 0.13 * Math.sin(x * 6 + y * 3 + pos[0]) * Math.cos(z * 8);
      v.setXYZ(j, x * s, y * s, z * s);
    }
    geo.computeVertexNormals();
    const o = put(p, new T.Mesh(geo, rock), ...pos);
    o.scale.set(...r);
    o.rotation.z = rand() * 0.32 - 0.16;
  }
  return { rand, stone, rock };
}

export function cavern(p: T.Group) {
  const { rand, stone, rock } = rocks(p);
  // Three dark bores, with a shared arch and a narrow lip above the river.
  for (let i = -1; i <= 1; i++) {
    const x = i * 6.4;
    for (let j = 0; j <= 16; j++) {
      const a = (j * Math.PI) / 16;
      stone([x + 3.12 * Math.cos(a), 0.4 + 4.6 * Math.sin(a), -5 - rand()], [1.1, 1.7, 3.7]);
    }
    for (let j = 0; j < 16; j++) {
      const u = x + rand() * 6 - 3;
      rod(p, rock, [u, 6, -3], [u, 2.8 + rand() * 2, -3], 0.16 + rand() * 0.42, 0.015, 7);
    }
    put(p, new T.PointLight(0x629edc, 56, 12), x, 2, -6);
  }
  for (let j = 0; j <= 32; j++) {
    const a = (j * Math.PI) / 32;
    stone([12 * Math.cos(a), 10 * Math.sin(a), -0.2], [2.3, 2.1, 3]);
  }
  box(p, rock, [0, -0.37, -3], [23, 0.72, 6.25]);
  for (let i = -24; i <= 24; i++) {
    const x = i * 0.5;
    stone([x, -4.035, -0.64], [0.9, 3.55, 1 + rand() * 0.18]);
    stone([x, -10, -2], [2, 6.1, 1.7 + rand()]);
    if (i % 3 === 0) rod(p, rock, [x, -0.31, -0.1], [x, -1.6 - rand() * 2, 0.03], 0.36, 0.01, 7);
    for (let j = 0; j < 3; j++) stone([x, 0, -1.04 - rand()], [0.23 * rand(), 0.08 * rand(), 0.13]);
  }
  // The rock she braces against projects from the eastern pier.
  stone([0.45, 0.39, -2.11], [0.97, 0.85, 1.16]);
  put(p, new T.PointLight(0x7badde, 87, 20), -2, 7, 4);
  const water = group(p);
  box(water, mat(0x264555), [0, -10.4, 2], [35, 0.25, 8]);
  const foam = flat(0x5795a1);
  for (let i = 0; i < 165; i++)
    oval(water, foam, [(rand() - 0.5) * 30, -10.21, rand() * 5], [rand() * 0.38, 0.025, 0.048]);
  put(p, new T.PointLight(0x549bba, 135, 16), 1, -7, 2);
  return (t: number) => {
    water.position.x = 1.4 * (t - 51);
  };
}
