/** Properti barat lama: dek, gudang, dan kantor. Satuan meter, alas di y = 0 kecuali disebut. */
import * as T from 'three';
import { box, cord, flat, glow, grain, mat, oval, put, ring, rod } from '../sim/woodwork';

function std(color: number, roughness = 0.7, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}
function add(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function waterBarrel() {
  const g = new T.Group();
  const staves = std(0x8b5e34, 0.85),
    hoop = std(0x2d2f30, 0.5, 0.6),
    tin = std(0xa7a9a3, 0.35, 0.8);
  const profile = [
    [0.24, 0],
    [0.27, 0.15],
    [0.285, 0.36],
    [0.27, 0.57],
    [0.24, 0.72],
  ].map(([r, y]) => new T.Vector2(r, y));
  add(g, new T.LatheGeometry(profile, 28), staves);
  for (const y of [0.06, 0.2, 0.52, 0.66])
    add(
      g,
      new T.TorusGeometry(y < 0.36 ? 0.255 + y * 0.12 : 0.255 + (0.72 - y) * 0.12, 0.008, 6, 32).rotateX(
        Math.PI / 2,
      ),
      hoop,
      0,
      y,
      0,
    );
  add(g, new T.CircleGeometry(0.235, 28).rotateX(-Math.PI / 2), std(0x3b2a1a, 0.9), 0, 0.68, 0);
  add(
    g,
    new T.CircleGeometry(0.22, 28).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ color: 0x1d2a2c, roughness: 0.05, metalness: 0.2 }),
    0,
    0.64,
    0,
  );
  add(g, new T.CylinderGeometry(0.2, 0.2, 0.025, 28), std(0x7a5230, 0.85), 0.07, 0.735, 0.09).rotation.z =
    0.04;
  const dipper = new T.Group();
  dipper.position.set(-0.16, 0.72, -0.05);
  dipper.rotation.z = 0.5;
  add(dipper, new T.CylinderGeometry(0.05, 0.045, 0.07, 18, 1, true), tin);
  add(dipper, new T.CylinderGeometry(0.006, 0.006, 0.32, 8).rotateZ(Math.PI / 2), tin, -0.19, 0.02, 0);
  g.add(dipper);
  return g;
}
export function handTruck() {
  const g = new T.Group();
  const iron = std(0x30302d, 0.55, 0.5),
    wood = std(0x8a6038, 0.8);
  for (const s of [-1, 1]) {
    add(g, new T.BoxGeometry(0.035, 1.25, 0.045), wood, s * 0.2, 0.68, 0);
    add(g, new T.TorusGeometry(0.17, 0.025, 8, 24).rotateY(Math.PI / 2), iron, s * 0.27, 0.17, 0.05);
    for (let k = 0; k < 6; k++)
      add(g, new T.CylinderGeometry(0.01, 0.01, 0.32, 6), iron, s * 0.27, 0.17, 0.05).rotation.x =
        (k * Math.PI) / 6;
    add(g, new T.CylinderGeometry(0.018, 0.018, 0.1, 10).rotateZ(Math.PI / 2), iron, s * 0.25, 1.27, 0);
  }
  add(g, new T.CylinderGeometry(0.015, 0.015, 0.6, 10).rotateZ(Math.PI / 2), iron, 0, 0.17, 0.05);
  for (const y of [0.45, 0.8, 1.1]) add(g, new T.BoxGeometry(0.4, 0.03, 0.03), wood, 0, y, 0);
  add(g, new T.BoxGeometry(0.42, 0.02, 0.22), iron, 0, 0.06, 0.11);
  return g;
}
export function ropeCoil() {
  const g = new T.Group();
  const rope = std(0x9a8059, 0.95);
  g.name = 'Deck line';
  const grip = new T.CatmullRomCurve3([
    new T.Vector3(-0.14, 0.12, 0),
    new T.Vector3(-0.08, 0.3, 0),
    new T.Vector3(0, 0.32, 0),
    new T.Vector3(0.08, 0.3, 0),
    new T.Vector3(0.14, 0.12, 0),
  ]);
  add(g, new T.TubeGeometry(grip, 20, 0.014, 8), rope);
  for (let i = 0; i < 7; i++)
    add(
      g,
      new T.TorusGeometry(0.2 - i * 0.012, 0.014, 8, 36).rotateX(Math.PI / 2),
      rope,
      (i % 2) * 0.006,
      0.014 + i * 0.022,
      0,
    );
  const tail = new T.CatmullRomCurve3([
    new T.Vector3(0.19, 0.15, 0),
    new T.Vector3(0.3, 0.04, 0.1),
    new T.Vector3(0.16, 0.014, 0.16),
  ]);
  add(g, new T.TubeGeometry(tail, 16, 0.014, 8), rope);
  return g;
}
export function emptySacks() {
  const g = new T.Group();
  for (let i = 0; i < 5; i++) {
    const s = add(
      g,
      new T.BoxGeometry(0.62, 0.035, 0.42, 6, 1, 4),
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
export function pickaxe() {
  const g = new T.Group();
  add(g, new T.CylinderGeometry(0.018, 0.022, 0.9, 10), std(0x8d6a43, 0.8), 0, 0.45, 0);
  add(
    g,
    new T.CylinderGeometry(0.02, 0.008, 0.56, 10).rotateZ(Math.PI / 2),
    std(0x3a3c3d, 0.5, 0.6),
    0,
    0.88,
    0,
  ).scale.set(1, 1, 0.7);
  return g;
}

/** Tali tuntun: silinder kecil berderet sepanjang kurva melengkung (instanced, satu draw per tali). */
export function leadRope(
  parent: T.Object3D,
  segments = 26,
  geo: T.BufferGeometry = new T.CylinderGeometry(0.0065, 0.0065, 1, 6),
  mat: T.Material = std(0x6e5233, 0.9),
) {
  const mesh = new T.InstancedMesh(geo, mat, segments);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  parent.add(mesh);
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    s = new T.Vector3(),
    p = new T.Vector3(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    d = new T.Vector3();
  return {
    mesh,
    lay(from: T.Vector3, to: T.Vector3, sag: number) {
      const mid = from.clone().lerp(to, 0.5);
      mid.y -= sag;
      const curve = new T.QuadraticBezierCurve3(from, mid, to);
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

/** Buku besar bersampul kulit, 21 × 27 cm. */
export function ledger() {
  const book = new T.Group(),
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
  return book;
}

/** Lentera minyak yang menyala. `light` dan `halo` bisa dibuat berkedip. */
export function lantern() {
  const o = new T.Group(),
    brass = mat(0x754c26, 38, 0x916536),
    iron = mat(0x292123);
  cord(o, iron, 0.005, [-0.094, -0.185, 0], [-0.07, -0.026, 0], [0, 0, 0], [0.07, -0.026, 0], [0.094, -0.185, 0]);
  rod(o, brass, [0, -0.158, 0], [0, -0.103, 0], 0.082, 0.043);
  rod(o, iron, [0, -0.355, 0], [0, -0.3, 0], 0.09, 0.071);
  for (const y of [-0.155, -0.3, -0.34]) ring(o, brass, [0, y, 0], 0.077, 0.007).rotation.x = 1.57;
  oval(o, flat(0xffeaaa), [0, -0.23, 0], [0.065, 0.088, 0.065]);
  for (const x of [-0.076, 0.076]) rod(o, iron, [x, -0.319, 0], [x, -0.134, 0], 0.007);
  const light = put(o, new T.PointLight(0xffae57, 2, 5, 1.65), 0, -0.225, 0.012);
  const halo = glow(o, [0, -0.23, 0.075], 1.05);
  return { o, light, halo };
}
