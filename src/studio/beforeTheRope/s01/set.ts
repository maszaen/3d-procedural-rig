/**
 * Before the Rope · Adegan 01 — set film Silver Cut.
 * Gerbong barang berharga, kantong upah di meja hitung, kotak makan Murphy, batu, peti lepas, dressing dek,
 * kerikil yang bergetar oleh rel, lampu minyak gerbong, cahaya siang dari pintu, tali tiga kuda di tangan Billy,
 * jam saku yang berpindah tangan, kancing kerah Thomas, sobekan baju Murphy.
 * Semua posisi dihitung tiap frame dari waktu film (aman di-scrub maju-mundur). Angka waktu di marks.ts.
 */
import * as THREE from 'three';
import { registerFilmSet, type FilmSet, type FilmSetActors, type FilmSetWorld } from '../../filmSets';
import { EXPRESS } from '../../../sim/train';
import { EXPRESS_LAMP } from '../../../sim/trainModel';
import { planted, point, pulse, mix, promise, type Performer } from './acting';
import { rescue } from './rescue';
import { vec, type V } from '../../../sim/blackwood/props';
import {
  CREWS,
  crate as crateModel,
  apple as fruitModel,
  lunchPail,
  payBag,
  pocketWatch,
  stone,
  watchChain,
} from '../props';
import { DUE, ARRIVAL, SILVER_CUT, railTime } from './marks';

const smooth = (a: number, b: number, t: number) => THREE.MathUtils.smoothstep(t, a, b);

function std(color: number, roughness = 0.7, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}
function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ── Dressing dek ──
function waterBarrel() {
  const g = new THREE.Group();
  const staves = std(0x8b5e34, 0.85),
    hoop = std(0x2d2f30, 0.5, 0.6),
    tin = std(0xa7a9a3, 0.35, 0.8);
  const profile = [
    [0.24, 0],
    [0.27, 0.15],
    [0.285, 0.36],
    [0.27, 0.57],
    [0.24, 0.72],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  add(g, new THREE.LatheGeometry(profile, 28), staves);
  for (const y of [0.06, 0.2, 0.52, 0.66])
    add(
      g,
      new THREE.TorusGeometry(y < 0.36 ? 0.255 + y * 0.12 : 0.255 + (0.72 - y) * 0.12, 0.008, 6, 32).rotateX(
        Math.PI / 2,
      ),
      hoop,
      0,
      y,
      0,
    );
  add(g, new THREE.CircleGeometry(0.235, 28).rotateX(-Math.PI / 2), std(0x3b2a1a, 0.9), 0, 0.68, 0);
  add(
    g,
    new THREE.CircleGeometry(0.22, 28).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1d2a2c, roughness: 0.05, metalness: 0.2 }),
    0,
    0.64,
    0,
  );
  add(g, new THREE.CylinderGeometry(0.2, 0.2, 0.025, 28), std(0x7a5230, 0.85), 0.07, 0.735, 0.09).rotation.z = 0.04;
  const dipper = new THREE.Group();
  dipper.position.set(-0.16, 0.72, -0.05);
  dipper.rotation.z = 0.5;
  add(dipper, new THREE.CylinderGeometry(0.05, 0.045, 0.07, 18, 1, true), tin);
  add(dipper, new THREE.CylinderGeometry(0.006, 0.006, 0.32, 8).rotateZ(Math.PI / 2), tin, -0.19, 0.02, 0);
  g.add(dipper);
  return g;
}
function handTruck() {
  const g = new THREE.Group();
  const iron = std(0x30302d, 0.55, 0.5),
    wood = std(0x8a6038, 0.8);
  for (const s of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.035, 1.25, 0.045), wood, s * 0.2, 0.68, 0);
    add(g, new THREE.TorusGeometry(0.17, 0.025, 8, 24).rotateY(Math.PI / 2), iron, s * 0.27, 0.17, 0.05);
    for (let k = 0; k < 6; k++)
      add(g, new THREE.CylinderGeometry(0.01, 0.01, 0.32, 6), iron, s * 0.27, 0.17, 0.05).rotation.x =
        (k * Math.PI) / 6;
    add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.1, 10).rotateZ(Math.PI / 2), iron, s * 0.25, 1.27, 0);
  }
  add(g, new THREE.CylinderGeometry(0.015, 0.015, 0.6, 10).rotateZ(Math.PI / 2), iron, 0, 0.17, 0.05);
  for (const y of [0.45, 0.8, 1.1]) add(g, new THREE.BoxGeometry(0.4, 0.03, 0.03), wood, 0, y, 0);
  add(g, new THREE.BoxGeometry(0.42, 0.02, 0.22), iron, 0, 0.06, 0.11);
  return g;
}
function ropeCoil() {
  const g = new THREE.Group();
  const rope = std(0x9a8059, 0.95);
  for (let i = 0; i < 7; i++)
    add(
      g,
      new THREE.TorusGeometry(0.2 - i * 0.012, 0.014, 8, 36).rotateX(Math.PI / 2),
      rope,
      (i % 2) * 0.006,
      0.014 + i * 0.022,
      0,
    );
  const tail = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.19, 0.15, 0),
    new THREE.Vector3(0.3, 0.04, 0.1),
    new THREE.Vector3(0.52, 0.014, 0.16),
  ]);
  add(g, new THREE.TubeGeometry(tail, 16, 0.014, 8), rope);
  return g;
}
function emptySacks() {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const s = add(
      g,
      new THREE.BoxGeometry(0.62, 0.035, 0.42, 6, 1, 4),
      std(i % 2 ? 0xb39a6d : 0xa38a5c, 0.95),
      ((i % 2) - 0.5) * 0.04,
      0.02 + i * 0.034,
      ((i % 3) - 1) * 0.03,
    );
    s.rotation.y = (i - 2) * 0.07;
    const p = s.geometry.attributes.position;
    for (let k = 0; k < p.count; k++)
      p.setY(k, p.getY(k) + 0.008 * Math.sin(p.getX(k) * 17 + i) * Math.cos(p.getZ(k) * 13));
    s.geometry.computeVertexNormals();
  }
  return g;
}
function pickaxe() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.018, 0.022, 0.9, 10), std(0x8d6a43, 0.8), 0, 0.45, 0);
  add(
    g,
    new THREE.CylinderGeometry(0.02, 0.008, 0.56, 10).rotateZ(Math.PI / 2),
    std(0x3a3c3d, 0.5, 0.6),
    0,
    0.88,
    0,
  ).scale.set(1, 1, 0.7);
  return g;
}

/** Tali tuntun: silinder kecil berderet sepanjang kurva melengkung (instanced, satu draw per tali). */
function leadRope(
  parent: THREE.Object3D,
  segments = 26,
  geo: THREE.BufferGeometry = new THREE.CylinderGeometry(0.0065, 0.0065, 1, 6),
  mat: THREE.Material = std(0x6e5233, 0.9),
) {
  const mesh = new THREE.InstancedMesh(geo, mat, segments);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  parent.add(mesh);
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3(),
    p = new THREE.Vector3(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    d = new THREE.Vector3();
  return {
    mesh,
    lay(from: THREE.Vector3, to: THREE.Vector3, sag: number) {
      const mid = from.clone().lerp(to, 0.5);
      mid.y -= sag;
      const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
      for (let i = 0; i < segments; i++) {
        curve.getPoint(i / segments, a);
        curve.getPoint((i + 1) / segments, b);
        d.copy(b).sub(a);
        const len = d.length();
        q.setFromUnitVectors(up, d.normalize());
        p.copy(a).lerp(b, 0.5);
        s.set(1, len + 0.002, 1);
        m.compose(p, q, s);
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function buildSet(world: FilmSetWorld): FilmSet {
  const { root, train } = world;
  const set = new THREE.Group();
  set.name = 'Before the Rope · S01 set';
  root.add(set);
  train?.setExpress(true);
  const D = 0.42;

  // ── Properti dek ──
  const tin = lunchPail(),
    pail = tin.group;
  set.add(pail);
  const rock = stone(31);
  rock.position.set(76.741, 0, -136.57);
  rock.rotation.y = 0.6;
  set.add(rock);
  const crate = crateModel(9).group,
    apple = fruitModel();
  set.add(crate, apple);
  for (const [o, x, z, r] of [
    [waterBarrel(), 79.95, -138.35, 0],
    [handTruck(), 81.45, -126.95, Math.PI],
    [ropeCoil(), 81.7, -129.6, 0],
    [emptySacks(), 82.35, -131.9, 0.3],
    [pickaxe(), 79.13, -134.12, 0.4],
  ] as const) {
    o.position.set(x, D, z);
    o.rotation.y = r;
    if (o.children.length && x === 81.45) o.rotation.x = -0.22;
    if (x === 79.13) o.rotation.z = -0.2;
    set.add(o);
  }
  const gravel: Array<{ m: THREE.Mesh; base: THREE.Vector3; phase: number }> = [];
  const pebble = std(0x8f877a, 0.9);
  for (let i = 0; i < 14; i++) {
    const r = 0.006 + ((i * 37) % 11) / 1100;
    const m = add(
      set,
      new THREE.IcosahedronGeometry(r, 1),
      pebble,
      79.75 + ((i * 53) % 50) / 100,
      1.34 + r * 0.7,
      -122.3 + ((i * 29) % 60) / 100,
    );
    m.scale.y = 0.7;
    gravel.push({ m, base: m.position.clone(), phase: i * 1.7 });
  }

  // ── Jam saku Billy + rantai, kilau ──
  const piece = pocketWatch(),
    watch = new THREE.Group();
  watch.name = 'Billy · pocket watch';
  piece.group.rotation.x = Math.PI / 2;
  watch.add(piece.group);
  watch.scale.setScalar(1.42);
  set.add(watch);
  const chain = watchChain();
  set.add(chain.group);

  // ── Tali tiga kuda ──
  const ropes = ['bay', 'gray', 'paint'].map(() => leadRope(set));

  // ── Sobekan baju Murphy dan kancing kerah Thomas ──
  const shirt = std(0xb88a52, 0.9);
  shirt.side = THREE.DoubleSide;
  const hem = leadRope(set, 14, new THREE.BoxGeometry(0.075, 1, 0.006), shirt);
  const scrap = add(set, new THREE.BoxGeometry(0.09, 0.006, 0.07), shirt);
  const button = add(set, new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12), std(0xc39545, 0.3, 0.9));

  // ── Gerbong: kantong upah, lampu minyak, cahaya siang lewat pintu ──
  const body = root.getObjectByName('Copper Valley No. 27 · express');
  const car4 = new THREE.Group();
  car4.name = 'Express car · payroll';
  (body ?? set).add(car4);
  const { table } = EXPRESS;
  CREWS.forEach((crew, i) => {
    const bag = payBag(crew, i + 1);
    bag.position.set(table.u + table.w / 2 - 0.105, table.top, -0.25 + i * 0.3);
    bag.rotation.y = Math.PI / 2 + (i % 2 ? 0.08 : -0.06);
    car4.add(bag);
  });
  const lamp = new THREE.PointLight(0xffb565, 3.2, 6.5, 1.6);
  lamp.position.set(EXPRESS_LAMP.x, EXPRESS_LAMP.y - 0.05, EXPRESS_LAMP.z);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.bias = -0.002;
  car4.add(lamp);
  // Pintu menghadap barat: siang memantul dari papan dek yang tersinari masuk ke gerbong.
  const day = new THREE.SpotLight(0xfff0d8, 0, 9, 0.62, 0.55, 1.4);
  const [ox, oz, ix, iz] = [82, -123.8, 86.4, -124.2];
  day.position.set(ox, 2.35, oz);
  day.target.position.set(ix, 2.7, iz);
  day.castShadow = true;
  day.shadow.mapSize.set(1024, 1024);
  day.shadow.bias = -0.0015;
  set.add(day, day.target);

  const props = { hem, scrap, button, tin, pail, watch, crate };
  return {
    update(t: number, cast: FilmSetActors) {
      const { actors, horses } = cast;
      const e = (a: number, b: number) => smooth(a, b, t),
        p = (a: number, b: number, c: number, d: number) => pulse(t, a, b, c, d);
      const door = e(76.61, 77.79) - 0.46 * e(78.3, 79.04);
      if (train) train.expressFrame.door = door;
      day.intensity = door * (11 - 9 * p(77.42, 77.64, 77.89, 78.22));
      lamp.intensity = 3.4 + 0.047 * Math.sin(13 * t);
      const hum = 1 - e(ARRIVAL - 10, ARRIVAL);
      for (const g of gravel) g.m.position.copy(g.base).addScalar(hum * 0.001 * Math.sin(t * 71 + g.phase));
      const B = actors.get('billy'),
        C = actors.get('cole'),
        J = actors.get('jack'),
        Tomas = actors.get('thomas'),
        M = actors.get('murphy');
      if (!B || !C || !J || !Tomas || !M) return;
      const breath = Math.sin(t * 3.54) * 0.005;
      const paint = horses.get('paint')?.model;
      const eat = p(32, 33.4, 33.7, 34.8) * 0.43 + p(37.2, 38.63, 39.3, 40.35) * 0.69;
      for (const [i, h] of [...horses.values()].entries()) {
        const listen = p(7.35 + i * 0.19, 7.62 + i * 0.19, 8.6 + i * 0.16, 9.5 + i * 0.16);
        h.model.earLeftGroup.rotation.z += listen * 0.57;
        h.model.earRightGroup.rotation.z -= listen * 0.35;
      }
      if (paint) {
        paint.neckGroup.rotation.x += 0.265 * eat;
        paint.headGroup.rotation.x += 0.24 * eat + 0.051 * Math.sin(t * 14) * p(38.5, 38.8, 42.6, 43.5);
      }
      const muzzle = paint?.headGroup.localToWorld(new THREE.Vector3(0, -0.084, 0.302));
      B.view.group.visible = true;
      C.view.group.visible = t < 88;
      Tomas.view.group.visible = t >= 61 && t < 88;
      J.view.group.visible = (t >= 61 && t < 77.1) || t >= 135;
      const wave = p(30, 30.43, 31.58, 32.07),
        answer = p(31.32, 31.95, 33.14, 33.66);
      promise(C.view, wave, 0.79);
      promise(B.view, answer, -1.55);
      if (wave)
        planted(
          C,
          [78.75, 1.35, -123],
          -137,
          3,
          -140,
          3,
          0.42,
          undefined,
          mix([78.86, 1.17, -123.15], [78.93, 1.884, -123.48], wave),
        );

      const raise = p(11.65, 12.67, 16.58, 17.56);
      piece.open(p(12.27, 12.83, 16.58, 17.05));
      const minute = 10 * 60 + 40 + Math.floor((t - DUE) / 60);
      piece.setTime(Math.floor(minute / 60), minute % 60, 0);
      const getApple = p(34.2, 35.8, 40, 41.6);
      const jump = p(88, 88.17, 88.21, 88.81);
      const wipe = p(17.6, 18.26, 18.58, 19.2);
      const reach = p(89, 89.57, 90.74, 91.8);
      watch.visible = raise > 0 || (t >= 116 && t < 135);
      apple.visible = t >= 34.45 && t < 38.78;
      if (t < 94.05) {
        const chin = raise * 29 + wipe * 13 + getApple * 19 - 12 * jump + 8 * p(16.9, 17.12, 17.19, 17.47);
        const turn = p(32.2, 33, 42.9, 43.65);
        const left: V = [71.38 + 0.23 * reach, 1.04 + breath + 0.31 * jump, -132.38 + 0.25 * reach];
        const pick: V = [71.08, 1.086, -132.34];
        let hand = mix(pick, [71.26, 1.288 + breath + 0.1 * jump, -132.17], raise);
        hand = mix(hand, [71.005, 0.8, -132.27 + 0.056 * Math.sin(t * 16)], wipe);
        hand = mix(hand, [71.167, 1.472, -132.094], answer);
        const fruit: V = [71.114, 1.085, -131.981];
        hand = mix(hand, fruit, getApple);
        if (muzzle) {
          const contact = p(32.74, 33.28, 33.47, 34.07) + p(37.4, 38.4, 38.62, 39.16);
          hand = mix(hand, [muzzle.x + 0.04, muzzle.y - 0.04, muzzle.z - 0.026], contact);
        }
        hand = mix(hand, [71.28, 1.18, -131.94], reach);
        const look =
          46 -
          28 * turn +
          41 * p(43, 43.6, 55, 57) -
          33 * reach +
          6 * Math.sin(t * 0.89) +
          58 * p(56, 57, 58, 59) +
          26 * p(78, 80, 88.1, 88.5);
        hand = mix(hand, [71.275, 1.13, -132.21], p(78, 80, 86, 88));
        hand = mix(hand, [71.371, 1.21, -132.326], jump);
        planted(
          B,
          [71 - 0.06 * jump, 0.931 - 0.07 * jump - 0.045 * reach, -132.5],
          55 - 29 * turn,
          4 - 14 * jump + 12 * reach,
          look,
          chin,
          0,
          left,
          hand,
          [
            [71.12, 0.048, -132.62],
            [70.94, 0.048, -132.36],
          ],
        );
        const grip = point(B.view.hands[1]);
        apple.position.copy(grip);
        apple.position.y += 0.017;
        if (muzzle) apple.position.lerp(muzzle, e(38.2, 38.68));
        apple.scale.setScalar(1 - 0.15 * e(38.6, 38.78));
        watch.position.copy(grip).add(vec([0.021, 0.054, -0.006]));
        // Dial towards Billy, bezel caught in sunlight when he tips his wrist.
        watch.rotation.set(-0.34, -1.72, 0.015, 'YXZ');
      }
      for (const [i, id] of ['bay', 'gray', 'paint'].entries()) {
        const h = horses.get(id)?.model;
        const slack = e(88 + i * 0.077, 88.54 + i * 0.07);
        const end = point(B.view.hands[0]);
        const a = h?.headGroup.localToWorld(new THREE.Vector3(0.074, -0.056, 0.152));
        if (!a) continue;
        end.lerp(a.clone().add(vec([0.16, -0.8, 0.24])), slack);
        ropes[i].mesh.visible = t < 89.1;
        if (t < 89.1) ropes[i].lay(a, end, 0.55 * (1 - slack));
      }
      if (t < 94.4) {
        const salute = p(56.67, 57.65, 58.82, 59.65);
        const crouch = p(55.5, 56.4, 56.53, 57.37) + p(59.01, 59.89, 60.01, 60.95);
        const tilt = p(88.22, 88.46, 89, 90);
        const grip: V = [77.33, 0.586 + 1.035 * salute, -136.23];
        pail.position.set(...grip);
        pail.position.y -= 0.166;
        pail.rotation.set(0.12 * salute, 0.38, 0);
        tin.damage(0);
        const grab = p(55.5, 56.45, 60, 60.9);
        planted(
          M,
          [77.64, 1.35 - 0.394 * crouch - 0.062 * tilt, -136],
          -61,
          4 + 37 * crouch,
          -61 - 38 * tilt,
          4 + 24 * crouch,
          0.42,
          undefined,
          mix([77.48, 1.11, -136.16], grip, grab),
        );
        const loader = actors.get('lee');
        const down = e(59.9, 60.98);
        if (loader) {
          const chest = point(loader.view.torsoCyl);
          const front = loader.view.group.getWorldQuaternion(new THREE.Quaternion());
          crate.position
            .copy(chest)
            .add(vec([0, -0.41, 0.46]).applyQuaternion(front))
            .lerp(vec([77.8, 0.42, -135.15]), down);
          crate.rotation.set(0, 0, 0);
          if (t >= 53 && t < 59.85) {
            crate.quaternion.copy(front);
            crate.position.y += 0.036;
          }
          if (t >= 59.85 && t < 62.15) {
            const lift = p(59.85, 60.98, 61.19, 62.15);
            crate.position.set(77.8, 1.06 - 0.64 * down, -135.15);
            planted(
              loader,
              [78.4, 1.347 - 0.384 * lift, -135.15],
              -90,
              6 + 41 * lift,
              -90,
              23,
              0.42,
              [78.16, 1.31 - 0.64 * lift, -134.89],
              [78.16, 1.31 - 0.64 * lift, -135.41],
            );
          }
        }
      }

      inside(t, button, Tomas, J, C);
      if (t < 94.4) hem.mesh.visible = scrap.visible = false;
      else rescue(t, props, B, M, J, actors);
      chain.group.visible = watch.visible;
      if (watch.visible) chain.lay(point(piece.bow), B.view.torsoCyl.localToWorld(vec([0.058, -0.083, 0.137])), 0.065);
    },
    hide() {
      train?.setExpress(false);
      set.removeFromParent();
      car4.removeFromParent();
    },
  };
}
registerFilmSet(SILVER_CUT, { worldTime: railTime, build: buildSet });

export type Props = {
  hem: ReturnType<typeof leadRope>;
  scrap: THREE.Mesh;
  button: THREE.Mesh;
  tin: ReturnType<typeof lunchPail>;
  pail: THREE.Group;
  watch: THREE.Group;
  crate: THREE.Group;
};

// Count along the desk, then turn from the roster to the other guard.
function inside(t: number, buttonMesh: THREE.Mesh, thomas: Performer, jack: Performer, cole: Performer) {
  const e = (a: number, b: number) => smooth(a, b, t),
    p = (a: number, b: number, c: number, d: number) => pulse(t, a, b, c, d);
  buttonMesh.visible = t > 72.48 && t < 75.2;
  const climb = e(73.8, 77.96);
  if (t > 72 && t < 88) {
    const knock = p(74.8, 75.08, 76.17, 76.74);
    const tap = [75.16, 75.39, 76.04].reduce((total, x) => total + p(x - 0.09, x, x + 0.02, x + 0.14), 0);
    const step = (i: number) => e(74.94 + i * 0.58, 75.43 + i * 0.58);
    const feet: [V, V] = [
      [82.95, 0.468, -124],
      [82.93, 0.468, -123.6],
    ];
    for (let i = 0; i < 5; i++) {
      feet[i % 2][0] += 0.22 * step(i);
      feet[i % 2][1] += (i < 2 ? 0.285 : 0.57) * step(i);
    }
    planted(
      cole,
      [82.98 + 0.49 * climb, 1.35 + 0.78 * e(75.1, 77.42), -123.8],
      90,
      5,
      90,
      -18,
      0.42,
      [83.44, 1.53 + 0.64 * climb, -124.03],
      [83.23 + 0.24 * knock + 0.15 * tap + 0.43 * climb, 1.27 + 0.62 * knock + 0.84 * climb, -123.63],
      feet,
    );
  }
  if (t < 61 || t >= 88) return;

  const count = Math.min(5, Math.max(0, (t - 61.24) / 0.83));
  const index = Math.floor(count) + smooth(0.24, 0.91, count % 1);
  const touch = Math.sin(Math.PI * (count % 1)) ** 2;
  const lean = p(60.7, 61, 65.6, 66.7);
  const turn = e(75.12, 77.04);
  const collar = p(68.93, 70.13, 72.58, 73.08);
  const pocket = p(72.23, 72.61, 75, 75.54);
  const withdraw = e(74.1, 74.75);
  const z = -123.55 - 0.3 * index;
  const target: V = [85.526, 2.856, -124.777];
  const hand = mix(
    mix([85.56, 2.339, z + 0.153], [85.91, 2.68 + 0.071 * touch, z], lean),
    mix(target, [85.55, 2.714, -124.795], withdraw),
    pocket,
  );
  const nod = p(69.6, 70.06, 72.56, 73.2);
  planted(
    thomas,
    [85.363 + 0.09 * turn, 2.488 + 0.006 * Math.sin(3 * t), -124.69 + lean * (z + 124.81) - 0.15 * turn],
    93 - 21 * nod - 161 * turn,
    3 + 18 * lean,
    90 - 70 * nod - 173 * turn,
    34 * lean + 27 * pocket - 8 * nod,
    1.56,
    undefined,
    hand,
  );
  buttonMesh.position.copy(point(thomas.view.hands[1]));
  buttonMesh.position.z += 0.032;
  if (t < 77.1) {
    const enter = e(68.6, 69.95),
      leave = e(74.88, 77.09);
    const x = 85.329 - 1.36 * leave;
    const jz = -123.35 - 0.622 * enter - 0.22 * leave;
    planted(
      jack,
      [x, 2.491 + 0.019 * Math.sin(t * 11) * (1 - enter + leave), jz],
      164 + 101 * leave,
      6 * collar,
      165 + 102 * leave,
      15 * collar,
      1.56,
      mix([x - 0.15, 2.36, jz - 0.14], [85.465, 2.84, -124.594], collar),
      mix([x + 0.16, 2.36, jz - 0.04], target, collar),
    );
  }
}
