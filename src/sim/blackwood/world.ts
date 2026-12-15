import * as T from 'three';
import { filmAnimators } from '../filmAnimators';
import type { World } from '../world';
import { hand, samuel, woman } from './cast';
import { cavern, rocks, valley } from './landscape';
import { box, ease, flat, grain, group, lantern, mat, mix, oval, put, ring, rod, span } from './props';

function lockInsert(p: T.Group) {
  const iron = grain(0x514942),
    brass = mat(0xc89046, 46, 0xc5ad81),
    wood = grain(0x75422a, true);
  const gate = group(p, -0.92, 0, 0);
  for (let j = 0; j < 5; j++) box(gate, wood, [0.1 + j * 0.2, 1, 0], [0.194, 2.3, 0.083], 0.007);
  for (const y of [0.839, 1.161]) {
    box(gate, iron, [0.485, y, 0.054], [1.01, 0.064, 0.025], 0.008);
    for (let j = 0; j < 6; j++) oval(gate, iron, [0.077 + j * 0.167, y, 0.07], [0.013, 0.012, 0.008]);
  }
  box(gate, iron, [0.89, 1, 0.066], [0.182, 0.213, 0.044], 0.012);
  for (const x of [0.82, 0.96]) for (const y of [0.916, 1.084]) oval(gate, brass, [x, y, 0.09], [0.009, 0.009, 0.009]);
  ring(gate, brass, [0.92, 1, 0.093], 0.037, 0.004);
  oval(gate, flat(0x0c090a), [0.92, 1, 0.09], [0.015, 0.014, 0.005]);
  box(gate, flat(0x0c090a), [0.92, 0.98, 0.09], [0.014, 0.035, 0.006]);
  box(p, wood, [0.161, 1, 0], [0.149, 2.4, 0.155]);
  const key = group(gate, 0.92, 1, 0.09),
    palm = hand(key, true),
    support = hand(key);
  ring(key, brass, [0, 0, 0.103], 0.029, 0.006).rotation.y = Math.PI / 2;
  rod(key, brass, [0, 0, -0.02], [0, 0, 0.083], 0.007);
  palm.position.set(-0.091, -0.015, 0.113);
  support.rotation.y = Math.PI;
  const fore = rod(key, grain(0x406a9c), [0, 0, 0], [0, 1, 0], 0.061, 0.041);
  rod(key, grain(0x9e8160), [-0.39, -0.16, 0.19], [-0.12, -0.024, 0.118], 0.062, 0.042);
  return (t: number) => {
    const steady = ease(11.5, 12.52, t),
      turn = ease(12.8, 13.31, t);
    const shake = 0.014 * (1 - steady);
    key.position.set(
      0.92 + shake * Math.sin(t * 23),
      1 + shake * Math.cos(31 * t),
      0.094 + 0.069 * (1 - ease(11, 12.79, t)),
    );
    key.rotation.z = 0.06 * Math.cos(21 * t) * (1 - steady) - 0.75 * turn;
    support.position.set(0.32 - 0.26 * steady, 0.14 - 0.092 * steady, 0.12);
    span(fore, [0.39, 0.08 + 0.18 * turn, 0.23], support.position.toArray());
    gate.rotation.y = -1.48 * ease(13.54, 15.23, t);
  };
}

function quarters(p: T.Group) {
  const wood = grain(0x714228, true),
    iron = mat(0x27212a),
    { rand, stone, rock } = rocks(p);
  box(p, rock, [0, -0.12, -4], [13, 0.24, 14]);
  for (let i = -4; i <= 4; i++) {
    stone([i, 1.1, -3], [0.91, 2, 0.74]);
    for (const side of [-1, 1]) stone([side * 2.93, 1.26, i - 2], [1.15, 2, 0.82]);
  }
  for (let i = 0; i < 5; i++) {
    const z = 0.9 - i * 0.94;
    for (const s of [-1, 1]) {
      box(p, wood, [s * 1.65, 1.28, z], [0.19, 2.68, 0.205], 0.01);
      rod(p, wood, [s * 1.65, 1.72, z], [s * 0.86, 2.55, z], 0.096, 0.096, 4);
    }
    box(p, wood, [0, 2.58, z], [3.63, 0.24, 0.231], 0.007);
  }
  for (let j = 0; j < 18; j++) rod(p, iron, [-1.66 + j * 0.19, 0, -1.05], [-1.66 + j * 0.19, 2.45, -1.05], 0.026);
  for (const y of [0.17, 1.74, 2.21]) box(p, wood, [0, y, -1.05], [3.48, 0.128, 0.105]);
  box(p, wood, [-0.69, 0.39, -0.18], [0.71, 0.13, 0.59], 0.01);
  for (const x of [-0.94, -0.41]) box(p, wood, [x, 0.17, -0.18], [0.123, 0.35, 0.51]);
  const hanging = lantern(p);
  hanging.o.position.set(-1.19, 1.52, 0.24);
  rod(p, iron, [-1.19, 1.52, 0.24], [-1.19, 2.59, 0.24], 0.006);
  const dust = new T.BufferGeometry(),
    xyz = [];
  for (let j = 0; j < 230; j++) xyz.push(rand() * 3 - 1.5, rand() * 2.5, rand() * 2 - 1.35);
  dust.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  const motes = put(
    p,
    new T.Points(dust, new T.PointsMaterial({ color: 0xffcf90, size: 0.005, opacity: 0.37, transparent: true })),
  );
  const entry = group(p),
    unlock = lockInsert(entry);
  const players = group(p),
    old = samuel(players),
    girl = woman(players);
  const book = group(players),
    gilt = mat(0xefbe62, 39, 0xac7639),
    leather = grain(0x763317, true);
  box(book, mat(0xd6b784), [0, 0, 0], [0.21, 0.273, 0.039]);
  for (const z of [-0.024, 0.024]) {
    box(book, leather, [0, 0, z], [0.227, 0.291, 0.009], 0.005);
    for (const x of [-0.099, 0.099])
      for (const y of [-0.13, 0.13]) box(book, gilt, [x, y, z], [0.027, 0.028, 0.014], 0.002);
  }
  box(book, leather, [-0.106, 0, 0], [0.021, 0.292, 0.056], 0.01);
  for (const y of [-0.109, -0.081, 0.081, 0.109]) box(book, gilt, [-0.106, y, 0], [0.023, 0.007, 0.059]);
  box(book, gilt, [0, 0.049, 0.029], [0.135, 0.053, 0.002]);
  box(book, mat(0x331c19), [0, 0.049, 0.031], [0.128, 0.045, 0.002]);
  const label = document.createElement('canvas');
  label.width = 512;
  label.height = 128;
  const ctx = label.getContext('2d')!;
  ctx.fillStyle = '#f5c973';
  ctx.font = 'bold 89px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('LEDGER', 256, 96);
  put(
    book,
    new T.Mesh(
      new T.PlaneGeometry(0.115, 0.03),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(label), transparent: true }),
    ),
    0,
    0.049,
    0.033,
  );
  const fill = put(p, new T.PointLight(0xffb766, 1.76, 4), 0.11, 1.52, 1.03);
  put(p, new T.PointLight(0x729bdc, 3.5, 6), 0.74, 1.94, -1.43);
  return (t: number) => {
    entry.visible = t < 14.5;
    players.visible = !entry.visible;
    if (entry.visible) unlock(t);
    motes.position.set(0.12 * Math.sin(t * 0.5), t * 0.011 - 0.24, 0);
    hanging.light.intensity = 2.4 + 0.21 * Math.cos(12 * t) + 0.13 * Math.sin(17 * t);
    fill.position.y = t >= 14.5 && t < 16.67 ? 0.55 : 1.52;
    fill.intensity = (entry.visible ? 0.89 : 1.33) + 0.079 * Math.sin(21 * t);
    const give = ease(24.75, 26.8, t),
      take = ease(27.3, 29.2, t);
    const pos = mix(mix([-0.275, 0.663, 0.084], [0.008, 1.141, 0.221], give), [0.185, 1.185, 0.212], take);
    book.position.set(...pos);
    book.rotation.set(-0.23, 0.46 - 0.82 * take, 0.16 - 0.23 * take);
    book.visible = t >= 24.75 && t < 41.4;
    old(t, pos);
    girl(t, pos);
  };
}

export function createBlackwood(scene: T.Scene): World {
  const root = group(scene),
    ridge = group(root),
    mine = group(root),
    forks = group(root);
  const train = valley(ridge),
    play = quarters(mine),
    water = cavern(forks),
    run = woman(forks, true);
  const hemi = put(root, new T.HemisphereLight(0x9bbfe7, 0x634937, 0.4));
  const sun = put(root, new T.DirectionalLight(0x000000, 0));
  sun.visible = false;
  const rim = put(root, new T.DirectionalLight(0x89b6df, 0.9), -3, 5, -6);
  const targetMarker = put(root, new T.Mesh(new T.RingGeometry(0.1, 0.2), flat(0xeeeeee)));
  targetMarker.visible = false;
  const fog = new T.FogExp2(0x071122, 0.059);
  function animate(t: number) {
    ridge.visible = t < 10;
    mine.visible = t >= 10 && t < 43;
    forks.visible = t >= 43;
    scene.fog = ridge.visible ? null : fog;
    fog.density = mine.visible ? 0.14 : 0.041;
    rim.intensity = mine.visible ? 0.72 : 1.81;
    hemi.intensity = mine.visible ? 0.48 : 0.82;
    if (ridge.visible) train(t);
    else if (mine.visible) play(t);
    else {
      water(t);
      run(t);
    }
  }
  animate(0);
  filmAnimators.add(animate);
  return {
    group: root,
    hemi,
    sun,
    rim,
    targetMarker,
    walkables: [],
    setTheme(s) {
      s.background = new T.Color(0x040912);
      s.environment = null;
    },
    dispose(s) {
      filmAnimators.delete(animate);
      s.remove(root);
      if (s.fog === fog) s.fog = null;
      const mats = new Set<T.Material>();
      root.traverse((o) => {
        if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Sprite) {
          if (!(o instanceof T.Sprite)) o.geometry.dispose();
          mats.add(o.material);
        }
      });
      for (const m of mats) {
        if ('map' in m && m.map instanceof T.Texture) m.map.dispose();
        m.dispose();
      }
    },
  };
}
