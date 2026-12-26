import * as THREE from 'three';
import { shapeHead } from './headShape';
import { characterMaterial } from './toon';

type Angles = [yaw: number, latitude: number];
type Lock = [root: Angles, bend: Angles, tip: Angles, halfWidth: number, depth: number, color: number];

// Arah belahan, lebar dan ketebalan tiap rumpun rambut, dalam satuan radius kepala.
const LOCKS: Lock[] = [
  [[-136, 56], [-151, 8], [-163, -55], 0.35, 0.059, 0x92503f],
  [[147, 61], [162, 12], [170, -56], 0.38, 0.065, 0x894a3a],
  [[-76, 69], [-109, 23], [-121, -46], 0.35, 0.075, 0x95523d],
  [[78, 68], [106, 24], [120, -45], 0.35, 0.077, 0x94503c],
  [[-23, 73], [-78, 45], [-70, -15], 0.27, 0.073, 0x98543e],
  [[50, 71], [81, 43], [70, -14], 0.28, 0.076, 0x99533b],
  [[-42, 53], [-80, 35], [-63, -10], 0.125, 0.055, 0x9e563f],
  [[42, 53], [80, 35], [63, -10], 0.125, 0.055, 0x9e563f],
  [[19, 77], [-29, 65], [-53, 23], 0.30, 0.086, 0xa65b42],
  [[42, 74], [13, 53], [-32, 28], 0.29, 0.094, 0xad6248],
  [[53, 71], [44, 49], [1, 33], 0.25, 0.078, 0xa45a40],
  [[50, 67], [67, 51], [50, 24], 0.22, 0.070, 0x9c553e],
];

const RAD = Math.PI / 180;
const TAU = 2 * Math.PI;

function direction(yaw: number, lat: number) {
  return new THREE.Vector3(Math.sin(yaw) * Math.cos(lat), Math.sin(lat), Math.cos(yaw) * Math.cos(lat));
}

export function makeHair(headR: number) {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const dark = new THREE.Color(0x693937);
  const chestnut = new THREE.Color(0x9b5742);
  const color = new THREE.Color();
  function vertex(p: THREE.Vector3, tint: THREE.Color) {
    positions.push(p.x, p.y, p.z);
    colors.push(tint.r, tint.g, tint.b);
    return positions.length / 3 - 1;
  }
  function joinRings(lower: number, upper: number, count: number) {
    for (let j = 0; j < count; j++) {
      const k = (j + 1) % count;
      indices.push(lower + j, lower + k, upper + j, lower + k, upper + k, upper + j);
    }
  }

  // Dasar rambut tertutup dari tengkuk sampai ubun-ubun, dengan bibir bawah masuk ke kulit.
  // Setengah garis potong dalam derajat: dahi, cambang, lengkung di atas telinga, lalu tengkuk.
  const edge = new THREE.Path();
  edge.moveTo(0, 39);
  edge.bezierCurveTo(10, 39, 16, 34, 26, 32);
  edge.bezierCurveTo(43, 29, 53, 26, 59, 18);
  edge.bezierCurveTo(64, 11, 63, 1, 64, -8);
  edge.bezierCurveTo(66, -8, 68, -10, 70, -12);
  edge.bezierCurveTo(75, -7, 80, -3, 84, -4);
  edge.bezierCurveTo(94, -6, 99, -16, 102, -25);
  edge.bezierCurveTo(105, -36, 113, -42, 123, -47);
  edge.bezierCurveTo(145, -55, 167, -56, 180, -56);
  const halfRim = edge.getSpacedPoints(80);
  const segments = 2 * (halfRim.length - 1);
  const layers = 32;
  for (let row = 0; row < layers; row++) {
    const t = Math.max(0, row - 1) / (layers - 1);
    for (let j = 0; j < segments; j++) {
      const rim = halfRim[Math.min(j, segments - j)];
      const yaw = (j <= segments / 2 ? rim.x : -rim.x) * RAD;
      const lat = THREE.MathUtils.lerp(rim.y * RAD, Math.PI / 2, t);
      const wave = Math.sin(yaw * 7 + lat * 3);
      const bevel = 0.019 * THREE.MathUtils.smoothstep(t, 0, 0.13);
      const radius = row === 0 ? 0.988 : 1.014 + bevel + 0.058 * t + 0.016 * Math.sin(Math.PI * t) * wave;
      const p = direction(yaw, lat).multiplyScalar(radius);
      p.x -= 0.035 * t * t;
      vertex(p, color.copy(dark).lerp(chestnut, row === 0 ? 0 : 0.39 + 0.55 * t + 0.06 * wave * (1 - t)));
    }
    if (row > 0) joinRings((row - 1) * segments, row * segments, segments);
  }
  const crown = vertex(new THREE.Vector3(-0.035, 1.091, 0), chestnut);
  const inside = vertex(new THREE.Vector3(), dark);
  for (let j = 0; j < segments; j++) {
    const k = (j + 1) % segments;
    indices.push(crown - segments + j, crown - segments + k, crown, k, j, inside);
  }

  // Setiap rumpun punya penampang padat, punggung cembung dan ujung runcing di atas kulit.
  const sections = 22;
  const sides = 16;
  for (const [root, bend, tip, width, depth, hex] of LOCKS) {
    const tint = new THREE.Color(hex);
    const tipRadius = tip[1] < -35 ? 1.014 : 1.03;
    const curve = new THREE.QuadraticBezierCurve(
      new THREE.Vector2(...root).multiplyScalar(RAD),
      new THREE.Vector2(...bend).multiplyScalar(RAD),
      new THREE.Vector2(...tip).multiplyScalar(RAD),
    );
    const first = positions.length / 3;
    for (let i = 0; i < sections; i++) {
      const t = i / sections;
      const { x: yaw, y: lat } = curve.getPoint(t);
      const normal = direction(yaw, lat);
      const ahead = curve.getPoint(t + 0.001);
      const across = normal.clone().cross(direction(ahead.x, ahead.y)).normalize();
      const fullness = Math.pow(1 - t, 0.64) * (0.6 + Math.sin(Math.PI * t));
      const rise = THREE.MathUtils.smoothstep(t, 0, 0.25);
      const lift = 1 - 0.36 * THREE.MathUtils.smoothstep(-normal.z, 0.2, 0.85);
      const tuck = (1.033 - tipRadius) * THREE.MathUtils.smoothstep(t, 0.78, 1);
      const radius = 0.994 + rise * (0.039 + 0.062 * lift * Math.sin(Math.PI * t)) - tuck;
      for (let j = 0; j < sides; j++) {
        const angle = TAU * j / sides;
        const ridge = Math.sin(angle);
        const offset = Math.cos(angle) * width * fullness;
        const p = normal.clone().multiplyScalar(Math.cos(offset)).addScaledVector(across, Math.sin(offset));
        p.multiplyScalar(radius + depth * lift * fullness * ridge * (ridge > 0 ? 1 : 0.45));
        vertex(p, color.copy(dark).lerp(tint, 0.22 + 0.78 * Math.max(0, ridge)));
      }
      if (i > 0) joinRings(first + (i - 1) * sides, first + i * sides, sides);
    }
    const point = vertex(direction(tip[0] * RAD, tip[1] * RAD).multiplyScalar(tipRadius), dark);
    const base = vertex(direction(root[0] * RAD, root[1] * RAD).multiplyScalar(0.99), dark);
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides;
      indices.push(point - sides + j, point - sides + k, point, first + k, first + j, base);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  shapeHead(geometry);
  // Tepi tiap rumpun menghadap ke samping, jadi lampu dari samping menyalakannya jadi garis putus-putus. Arah permukaannya didekatkan ke
  // lengkung kepala: cahayanya jatuh lembut, bentuk rumpunnya tetap terbaca dari warnanya.
  const points = geometry.getAttribute('position'), normals = geometry.getAttribute('normal'), out = new THREE.Vector3(), way = new THREE.Vector3();
  for (let i = 0; i < points.count; i++) {
    out.fromBufferAttribute(points, i).normalize();
    way.fromBufferAttribute(normals, i).lerp(out, 0.72).normalize();
    normals.setXYZ(i, way.x, way.y, way.z);
  }
  const mesh = new THREE.Mesh(geometry, characterMaterial({ vertexColors: true, roughness: 1, keep: 0.08 }));
  mesh.name = 'Hair';
  mesh.scale.setScalar(headR);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
