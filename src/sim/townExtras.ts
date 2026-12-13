/** Figuran latar, tanpa tabrakan atau track aktor. Satu batch per bentuk
 * per lokasi, semua gerakan diambil dari waktu absolut film. */
import * as THREE from 'three';
import { FLOOR } from './gorge';

type Part = [number, number, number];
// Posisi relatif, arah (radian), panjang lintasan pergi-pulang (nol = diam).
type Extra = [number, number, number, number];
const coats = [0x7d4433, 0x354e55, 0x506742, 0xb08047, 0x683e47, 0x37546e];
const hats = [0x442f27, 0xc99a5c, 0x292529];

export function townExtras(parent: THREE.Group) {
  const group = new THREE.Group();
  group.name = 'Willow Bend & Granite City · background cast';
  parent.add(group);
  const market: Extra[] = [], square: Extra[] = [];
  for (const s of [-1, 1]) {
    for (const x of [-25, -18, -11, 11, 18, 25]) {
      market.push([x + s * 0.42, s * 6.81, s > 0 ? Math.PI : 0, 0]);
      if ((x + s) % 3 !== 0) market.push([x - 0.48, s * 4.27, s > 0 ? 0.24 : 2.9, 0]);
    }
    market.push([s * -26, s * 2.54, s * Math.PI / 2, 52], [s * 15, -s * 1.18, -s * Math.PI / 2, 27]);
    square.push([s * -34, s * 6.8, s * Math.PI / 2, 68], [s * 35, -s * 4, -s * Math.PI / 2, 19]);
    for (let i = 0; i < 4; i++) square.push([s * (17 + 6 * i), 1.57, 0.21, 0]);
  }
  const batches = [
    crowd(group, 0, FLOOR + 0.035, 206, market),
    crowd(group, -212, 0.15, 965, square),
    crowd(group, -212, 0.18, 923, [[5.72, -13, 0, 26], [-5.78, 14, Math.PI, 28]]),
  ];
  const update = (t: number) => {
    if (group.visible) for (const f of batches) f(t);
  };
  update(0);
  return { group, update };
}

function crowd(group: THREE.Group, x: number, y: number, z: number, people: Extra[]) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.91, flatShading: true });
  const limbs = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), mat, 16 * people.length);
  const round = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat, 10 * people.length);
  for (const mesh of [limbs, round]) {
    mesh.position.set(x, y, z);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 43);
    mesh.castShadow = true;
    group.add(mesh);
  }
  const up = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3();
  const local = new THREE.Object3D(), body = new THREE.Matrix4(), color = new THREE.Color();
  let initialized = false;
  const draw = (mesh: THREE.InstancedMesh, hex: number) => {
    local.updateMatrix();
    mesh.setMatrixAt(mesh.count, local.matrix.premultiply(body));
    if (!initialized) mesh.setColorAt(mesh.count, color.setHex(hex));
    mesh.count++;
  };
  const segment = (a: Part, b: Part, r: number, hex: number) => {
    direction.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    local.scale.set(r, direction.length(), r);
    local.quaternion.setFromUnitVectors(up, direction.normalize());
    local.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    draw(limbs, hex);
  };
  const blob = (at: Part, w: number, h: number, depth: number, hex: number) => {
    local.position.set(...at);
    local.quaternion.identity();
    local.scale.set(w, h, depth);
    draw(round, hex);
  };
  return (time: number) => {
    limbs.count = round.count = 0;
    people.forEach(([px, pz, heading, length], i) => {
      const t = time + i * 1.713;
      const speed = 1.17 + i % 3 * 0.11, walk = length / speed;
      const lap = (t % (2 * walk + 2) + 2 * walk + 2) % (2 * walk + 2);
      const back = lap > walk + 1, half = lap % (walk + 1);
      const d = Math.min(half, walk) * speed;
      const s = back ? length - d : d;
      const turn = Math.max(0, half - walk);
      const yaw = heading + (length ? Math.PI * (Number(back) + turn * turn * (3 - 2 * turn)) : Math.sin(t * 1.6) * 0.13);
      body.makeRotationY(yaw).setPosition(px + Math.sin(heading) * s, 0, pz + Math.cos(heading) * s);
      const coat = coats[i % coats.length], hat = hats[i % hats.length];
      const skin = [0xe9b280, 0xb97d53, 0xd49969, 0x8e583c][i % 4];
      const phase = (d / 1.28) % 1;
      const stride = Math.min(1, d * 3, (length - d) * 3);
      const hip = 0.88 + stride * 0.024 * Math.sin(4 * Math.PI * phase);
      const chest = hip + 0.37 + 0.009 * Math.sin(3 * t);
      blob([0, hip + 0.2, 0], 0.205, 0.33, 0.15, coat);
      segment([0, hip - 0.04, 0], [0, hip + 0.025, 0], 0.16, 0x40291e);
      segment([0, chest, 0], [0, chest + 0.18, 0], 0.089, 0x99372c);
      blob([0, chest + 0.28, 0.024], 0.147, 0.185, 0.15, skin);
      segment([0, chest + 0.365, 0], [0, chest + 0.4, 0], 0.266, hat);
      segment([0, chest + 0.4, 0], [0, chest + 0.537, 0], 0.155, hat);
      for (const side of [-1, 1]) {
        const f = (phase + (side === 1 ? 0.5 : 0)) % 1;
        const lift = f > 0.5 ? Math.sin(2 * Math.PI * (f - 0.5)) * stride : 0;
        const foot = (f < 0.5 ? 0.32 - f * 1.28 : -0.32 * Math.cos(2 * Math.PI * (f - 0.5))) * stride;
        const ankle = 0.092 + 0.14 * lift, shin = 0.445;
        // Posisi lutut di bidang sagital untuk dua segmen kaki dengan panjang tetap.
        const reach = Math.hypot(hip - ankle, foot);
        const k = Math.sqrt(Math.max(0, shin ** 2 - reach ** 2 / 4)) / reach;
        const knee: Part = [side * 0.104, (ankle + hip) / 2 + foot * k, foot / 2 + (hip - ankle) * k];
        segment([side * 0.104, hip, 0], knee, 0.096, 0x35404a);
        segment(knee, [side * 0.104, ankle, foot], 0.074, 0x363131);
        blob([side * 0.104, ankle - 0.028, foot + 0.053], 0.08, 0.073, 0.148, 0x352722);
        const swing = length ? -foot * 0.68 : 0.12 * Math.sin(t * 2.4 + side);
        const elbow: Part = [side * 0.255, chest - 0.23, swing * 0.58];
        const hand: Part = [side * 0.205, chest - (length ? 0.452 : 0.3) + Math.abs(swing) * 0.32, (length ? 0.1 : 0.245) + swing];
        segment([side * 0.164, chest, 0], elbow, 0.079, coat);
        segment(elbow, hand, 0.061, coat);
        blob(hand, 0.064, 0.075, 0.068, skin);
      }
    });
    initialized = true;
    limbs.instanceMatrix.needsUpdate = round.instanceMatrix.needsUpdate = true;
  };
}
