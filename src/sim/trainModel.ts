/** Copper Valley Limited. Ukuran lokal dalam meter, +Z ke arah lokomotif.
 * Setiap badan gerbong dibatch per bahan. Roda dan batang penggerak punya pivot sendiri. */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { serviceAt } from './railway';
import { BAYS, CARGO, DECK, GUARD, LOW_GRAB, REAR_BAR, carPose, type Car, type Train } from './train';
import { makeWoodPlankTexture } from './townTextures';
import { mulberry32 } from './mathx';

const black = 0x161e22, iron = 0x344049, nickel = 0x99a6a6, brass = 0xc39545, ivory = 0xf3ddb0;
const mahogany = 0x572918, walnut = 0x915331, oxblood = 0x722d27, green = 0x17483d;
const pi = Math.PI, half = pi / 2;
type Vec = [number, number, number];
type Finish = 'paint' | 'metal' | 'light' | 'timber';
type Materials = Record<Finish, T.MeshStandardMaterial>;

class Workshop {
  readonly group = new T.Group();
  private batches = new Map<Finish, T.BufferGeometry[]>();
  constructor(readonly mats: Materials) {}

  put(g: T.BufferGeometry, color: number, x: number, y: number, z: number, finish: Finish = 'paint') {
    const geo = g.index ? g.toNonIndexed() : g;
    if (g !== geo) g.dispose();
    geo.translate(x, y, z);
    const col = new T.Color(color), n = geo.attributes.position.count;
    const values = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(values, i * 3);
    geo.setAttribute('color', new T.BufferAttribute(values, 3));
    if (finish !== 'timber') geo.deleteAttribute('uv');
    if (!this.batches.has(finish)) this.batches.set(finish, []);
    this.batches.get(finish)!.push(geo);
  }

  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number,
    finish: Finish = 'paint', round = 0) {
    const g = round ? new RoundedBoxGeometry(w, h, d, 2, round) : new T.BoxGeometry(w, h, d);
    this.put(g, color, x, y, z, finish);
  }

  cyl(color: number, x: number, y: number, z: number, r: number, len: number, axis: 'x' | 'y' | 'z' = 'y',
    top = r, finish: Finish = 'metal') {
    const g = new T.CylinderGeometry(top, r, len, r > 0.32 ? 40 : r > 0.08 ? 20 : 10);
    if (axis === 'z') g.rotateX(half);
    if (axis === 'x') g.rotateZ(-half);
    this.put(g, color, x, y, z, finish);
  }

  rod(color: number, a: Vec, b: Vec, r: number) {
    const start = new T.Vector3(...a), end = new T.Vector3(...b);
    const dir = end.clone().sub(start);
    const g = new T.CylinderGeometry(r, r, dir.length(), 10);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()));
    const p = start.lerp(end, 0.5);
    this.put(g, color, p.x, p.y, p.z, 'metal');
  }

  arch(y: number, d: number, w: number, rise: number, z = 0) {
    const profile = new T.Shape();
    profile.moveTo(-w / 2, 0);
    profile.quadraticCurveTo(0, rise * 2, w / 2, 0);
    profile.lineTo(w / 2, -0.095);
    profile.quadraticCurveTo(0, rise * 2 - 0.095, -w / 2, -0.095);
    profile.closePath();
    const g = new T.ExtrudeGeometry(profile, { depth: d, bevelEnabled: false, curveSegments: 24 });
    this.put(g, black, 0, y, z - d / 2, 'metal');
  }

  plate(text: string, x: number, y: number, z: number, w: number, h: number, yaw: number) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = Math.max(56, Math.round(1024 * h / w));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#152624';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#d5ab5d';
    ctx.lineWidth = canvas.height * 0.046;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
    ctx.font = 'bold ' + canvas.height * 0.7 + 'px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe5ac';
    ctx.fillText(text, 512, canvas.height * 0.54, 938);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map }));
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    this.group.add(mesh);
  }

  finish() {
    for (const [finish, parts] of this.batches) {
      const mesh = new T.Mesh(mergeGeometries(parts), this.mats[finish]);
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
      for (const p of parts) p.dispose();
    }
    this.batches.clear();
    return this.group;
  }
}

// Satu poros lengkap. Cincin roda bersentuhan dengan kepala rel pada Y=0.26.
function axle(mats: Materials, r: number) {
  const w = new Workshop(mats);
  w.cyl(iron, 0, 0, 0, 0.095, 1.93, 'x');
  for (const s of [-1, 1]) {
    const x = s * 0.72;
    w.put(new T.TorusGeometry(r - 0.054, 0.054, 10, 40).rotateY(half), nickel, x, 0, 0, 'metal');
    w.put(new T.TorusGeometry(r - 0.106, 0.035, 8, 40).rotateY(half), iron, x, 0, 0, 'metal');
    w.cyl(black, x, 0, 0, 0.14, 0.28, 'x');
    w.cyl(brass, s * 0.88, 0, 0, 0.085, 0.075, 'x');
    for (let j = 0; j < 16; j++) {
      const a = j * pi / 8;
      w.rod(r > 0.6 ? oxblood : iron, [x, 0, 0], [x, (r - 0.1) * Math.sin(a), (r - 0.1) * Math.cos(a)], 0.032);
    }
  }
  return w.finish();
}

function underframe(w: Workshop, car: Car) {
  const d = car.length;
  if (car.kind === 'engine') {
    // Rangka utama masuk di antara roda penggerak besar, geladak hanya di kabin.
    w.box(black, 0, 1.32, 0, 1.13, 0.52, d, 'metal');
    w.box(walnut, 0, DECK - 0.048, -4.67, 3.04, 0.096, 3.61, 'timber');
    w.box(black, 0, 1.45, 4.62, 2.81, 0.16, 3.31, 'metal');
    w.box(iron, 0, 1.19, -4.61, 2.86, 0.4, 3.76, 'metal');
    return;
  }
  w.box(iron, 0, 1.33, 0, 2.82, 0.29, d);
  w.box(walnut, 0, DECK - 0.048, 0, 3.04, 0.096, d, 'timber');
  for (const s of [-1, 1]) {
    w.box(black, s * 1.35, 1.23, 0, 0.15, 0.3, d, 'metal');
    w.box(brass, s * 1.434, 1.32, 0, 0.02, 0.025, d, 'metal');
    w.box(iron, 0, 1.1, s * (d / 2 + 0.14), 0.46, 0.26, 0.38, 'metal');
    if (car.kind !== 'tender') {
      w.box(black, 0, 1.52, s * d / 2, 1.32, 0.08, 0.88, 'metal');
      w.cyl(iron, s * 0.54, 0.96, 0, 0.22, 2.62, 'z');
      for (let j = -1; j <= 1; j += 2) {
        const u = d * 0.33 * j;
        w.box(iron, s * 1.01, 0.81, u, 0.17, 0.16, 2.24, 'metal');
        for (const a of [-1, 1]) {
          w.box(black, s * 1.01, 0.68, u + 0.82 * a, 0.24, 0.29, 0.35);
          for (let k = 0; k < 5; k++) w.cyl(nickel, s * 1.015, 0.9 + k * 0.047, u + 0.38 * a, 0.087, 0.026);
        }
      }
    }
  }
}

function engine(w: Workshop) {
  // Ketel berpaku keling, kubah uap dan cerobong.
  w.cyl(0x193932, 0, 2.67, 0.74, 1.03, 7.82, 'z');
  w.cyl(black, 0, 2.67, 4.48, 1.044, 1.65, 'z');
  for (const z of [-2.69, -1.41, -0.12, 1.15, 2.45, 3.63, 5.23])
    w.cyl(z > 4 ? nickel : brass, 0, 2.67, z, 1.058, 0.074, 'z');
  w.cyl(iron, 0, 2.67, 5.34, 0.895, 0.14, 'z');
  w.cyl(black, 0, 2.67, 5.425, 0.78, 0.055, 'z');
  w.cyl(brass, 0, 2.67, 5.49, 0.33, 0.08, 'z');
  w.plate('27', 0, 2.67, 5.54, 0.49, 0.37, 0);
  for (let i = 0; i < 24; i++) {
    const a = 2 * pi * i / 24;
    w.cyl(nickel, 0.84 * Math.sin(a), 2.67 + 0.84 * Math.cos(a), 5.426, 0.038, 0.082, 'z');
  }
  w.cyl(black, 0, 3.69, 4.39, 0.49, 0.32, 'y', 0.32);
  w.cyl(black, 0, 4.19, 4.39, 0.32, 0.74, 'y', 0.41);
  w.cyl(brass, 0, 4.58, 4.39, 0.45, 0.09);
  w.cyl(black, 0, 4.67, 4.39, 0.49, 0.12);
  for (const z of [-1.73, 1.13]) {
    w.cyl(black, 0, 3.77, z, 0.44, 0.37);
    w.put(new T.SphereGeometry(0.44, 24, 12), 0x20352d, 0, 3.94, z, 'metal');
    w.cyl(brass, 0, 3.84, z, 0.46, 0.075);
  }
  w.box(iron, 0, 3.68, 5.2, 0.64, 0.18, 0.52);
  w.cyl(brass, 0, 3.99, 5.28, 0.3, 0.45, 'z');
  w.cyl(0xffebae, 0, 3.99, 5.52, 0.24, 0.06, 'z', 0.24, 'light');
  w.box(oxblood, 0, 1.33, 5.93, 3.11, 0.35, 0.34, 'metal');
  for (let i = -8; i <= 8; i++) w.rod(iron, [i * 0.164, 1.19, 5.92], [i * 0.187, 0.42, 6.52 - Math.abs(i) * 0.045], 0.043);
  for (const s of [-1, 1]) {
    w.box(black, s * 1.18, 1.96, 1.31, 0.63, 0.13, 8.29);
    w.cyl(iron, s * 1.06, 1.21, 3.72, 0.343, 1.29, 'z');
    w.cyl(nickel, s * 1.06, 1.21, 4.39, 0.29, 0.05, 'z');
    for (const y of [2.45, 2.66, 3.18]) {
      w.rod(y > 3 ? brass : nickel, [s * 1.07, y, -3], [s * 1.07, y, 4.64], 0.038);
      for (let j = -2; j <= 4; j++) w.rod(iron, [s * 0.82, y, j], [s * 1.09, y, j], 0.044);
    }
    w.box(green, s * 1.46, 2.15, -4.64, 0.1, 1.2, 3.38);
    w.box(green, s * 1.46, 4.03, -4.64, 0.1, 0.41, 3.38);
    for (const z of [-6.29, -5.24, -4.15, -3.01]) w.box(mahogany, s * 1.46, 3.29, z, 0.12, 1.16, 0.11);
    w.plate('C V   •   27', s * 1.52, 2.25, -4.74, 2.2, 0.52, half * s);
    w.rod(brass, [s * 1.45, 1.62, -6.34], [s * 1.45, 3.18, -6.34], 0.038);
    for (let i = 0; i < 3; i++) w.box(iron, s * 1.49, 0.63 + 0.31 * i, -5.9, 0.3, 0.06, 0.78);
  }
  w.arch(4.25, 3.86, 3.29, 0.42, -4.63);
  w.box(black, 0, 2.88, -2.98, 2.9, 2.66, 0.18);
  w.cyl(iron, 0, 2.42, -3.32, 0.79, 0.37, 'z');
  w.cyl(black, 0, 2.42, -3.56, 0.48, 0.18, 'z');
  w.cyl(brass, 0, 2.42, -3.67, 0.116, 0.12, 'z');
  for (let j = 0; j < 12; j++) {
    const a = pi * j / 6;
    w.cyl(nickel, 0.61 * Math.cos(a), 2.42 + 0.61 * Math.sin(a), -3.533, 0.043, 0.069, 'z');
    if (j % 3 === 0) w.rod(nickel, [0, 2.42, -3.72], [0.294 * Math.cos(a), 2.42 + 0.294 * Math.sin(a), -3.72], 0.026);
  }
  w.put(new T.TorusGeometry(0.291, 0.032, 9, 28), oxblood, 0, 2.42, -3.72, 'metal');
  w.box(green, 0, 4.32, -2.98, 2.42, 0.31, 0.18);
  for (const x of [-0.72, 0, 0.72]) {
    w.cyl(brass, x, 3.46, -3.14, 0.235, 0.17, 'z');
    w.cyl(ivory, x, 3.46, -3.24, 0.19, 0.04, 'z', 0.19, 'paint');
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.5;
      w.rod(iron, [x + Math.sin(a) * 0.13, 3.46 + Math.cos(a) * 0.13, -3.265],
        [x + Math.sin(a) * 0.17, 3.46 + Math.cos(a) * 0.17, -3.265], 0.007);
    }
    w.rod(oxblood, [x, 3.46, -3.27], [x + 0.144 * Math.sin(x * 1.3 + 0.23), 3.46 + 0.144 * Math.cos(x * 1.3 + 0.23), -3.27], 0.012);
    w.rod(brass, [x, 3.25, -3.16], [x, 2.63, -3.16], 0.038);
  }
  for (const x of [-0.97, 0.97]) {
    w.rod(nickel, [x, 1.55, -3.65], [x, 2.48, -3.97], 0.033);
    w.put(new T.SphereGeometry(0.087, 12, 8), oxblood, x, 2.48, -3.97);
    w.box(mahogany, x, 2.02, -5.15, 0.62, 0.17, 0.62, 'timber');
    w.cyl(black, x, 1.79, -5.15, 0.08, 0.42);
  }
}

function passenger(w: Workshop, kind: 'coach' | 'dining' | 'sleeper' | 'parlor', number: number, rear: boolean) {
  const [title, paint, fabric] = {
    coach: ['HIGH PRAIRIE', green, 0x346653],
    dining: ['GRAND DINER', oxblood, 0x913a2b],
    sleeper: ['NIGHT STAR', 0x253951, 0x36546b],
    parlor: ['GRANITE CLUB', 0x513845, 0x855359],
  }[kind] as [string, number, number];
  const name = String(number).padStart(2, '0') + '    •    ' + title;
  w.arch(4.13, 13.52, 3.24, 0.325);
  w.box(iron, 0, 4.445, 0, 1.36, 0.23, 10.76);
  w.arch(4.59, 11, 1.52, 0.14);
  w.box(0xffdfaa, 0, 4.22, 0, 2.81, 0.066, 10.74);
  for (const z of [-5, -3, -1, 1, 3, 5]) w.box(mahogany, 0, 4.149, z, 2.89, 0.091, 0.12);
  w.box(fabric, 0, DECK + 0.01, 0, 1.01, 0.019, 10.69);
  for (const side of [-1, 1]) {
    w.box(brass, side * 0.458, DECK + 0.022, 0, 0.025, 0.009, 10.69);
    const x = side * 1.46;
    w.box(paint, x, 2.046, 0, 0.14, 0.97, 10.86);
    w.box(ivory, x, 3.91, 0, 0.14, 0.47, 10.86);
    w.box(walnut, side * 1.386, 2.035, 0, 0.032, 0.93, 10.76, 'timber');
    for (const y of [1.7, 2.42, 3.74, 4.08]) w.box(brass, side * 1.537, y, 0, 0.03, 0.039, 10.86, 'metal');
    for (let i = 0; i <= 10; i++) {
      const z = (i - 5) * 1.064;
      w.box(mahogany, x, 3.105, z, 0.14, 1.17, 0.14);
      w.box(brass, x, 2.05, z, 0.162, 0.71, 0.025, 'metal');
      if (i === 10) continue;
      w.box(walnut, x, 3.11, z + 0.532, 0.09, 0.049, 0.95);
      w.box(walnut, x, 2.54, z + 0.532, 0.23, 0.079, 1.02, 'timber');
      w.box(brass, x, 3.66, z + 0.532, 0.14, 0.05, 1.02);
      if (kind !== 'coach') for (let k = 0; k < 3; k++)
        w.box(k % 2 ? mahogany : fabric, side * 1.356, 3.13, z + 0.13 + k * 0.049, 0.05, 1.05, 0.062);
    }
    w.plate('C O P P E R    V A L L E Y     •     ' + name, side * 1.548, 3.914, 0, 7.31, 0.34, side * half);
    for (const end of [-1, 1]) {
      // Dua batang pegangan di kiri dan kanan tangga balkon.
      for (const v of [5.55, 6.43]) {
        w.rod(brass, [side * 1.48, DECK, end * v], [side * 1.48, 2.49, end * v], 0.028);
      }
      w.box(paint, side * 1.04, 2.85, end * 5.36, 0.91, 2.58, 0.12);
      w.box(mahogany, side * 0.61, 2.61, end * 5.36, 0.075, 2.09, 0.17);
      w.rod(brass, [side * 1.44, 1.61, end * 6.55], [side * 1.44, 4.1, end * 6.55], 0.043);
      for (const y of [1.81, 2.21, REAR_BAR]) w.rod(brass, [side * 1.46, y, end * 6.55], [side * 0.68, y, end * 6.55], 0.032);
      w.rod(brass, [side * 0.68, DECK, end * 6.55], [side * 0.68, REAR_BAR, end * 6.55], 0.036);
      // Dua anak tangga di bawah pegangan, sekaligus tumpuan menuju atap.
      for (const y of [1.17, 1.94]) w.box(iron, side * 1.065, y, end * 6.66, 0.68, 0.055, 0.23, 'metal');
      w.rod(brass, [side * 0.95, 4.43, end * 6.69], [side * 0.4, 4.47, end * 6.69], 0.035);
      if (rear && end < 0) {
        const { height, outset } = LOW_GRAB;
        w.rod(brass, [side * 0.68, height, -6.55 - outset], [side * 1.46, height, -6.55 - outset], 0.031);
        for (const u of [0.68, 1.46])
          w.rod(brass, [side * u, height, -6.55], [side * u, height, -6.55 - outset], 0.03);
        w.cyl(brass, side * 1.41, 2.88, -6.61, 0.145, 0.12, 'z');
        w.cyl(0xc21f14, side * 1.41, 2.88, -6.69, 0.111, 0.06, 'z');
      }
      for (let j = 0; j < 3; j++)
        w.box(iron, side * 1.43, 0.68 + 0.29 * j, end * 5.99, 0.38, 0.062, 0.94, 'metal');
    }
    if (kind === 'sleeper') {
      for (const z of [-3.69, -1.23, 1.23, 3.69]) {
        for (const y of [1.99, 3.07]) {
          w.box(walnut, side * 0.985, y - 0.139, z, 0.87, 0.16, 2.4, 'timber');
          w.box(ivory, side * 0.985, y, z, 0.83, 0.18, 2.35, 'paint', 0.065);
          w.box(fabric, side * 0.985, y + 0.084, z - 0.32, 0.84, 0.11, 1.58, 'paint', 0.042);
          w.box(0xffefdd, side * 0.985, y + 0.148, z + 0.86, 0.65, 0.18, 0.46, 'paint', 0.08);
        }
        w.box(walnut, side * 0.985, 2.7, z - 1.18, 0.86, 2.29, 0.068, 'timber');
        for (let i = 0; i < 5; i++) w.rod(brass, [side * 0.52, 1.86 + i * 0.26, z + 0.7],
          [side * 0.52, 1.86 + i * 0.26, z + 1.11], 0.021);
        for (const a of [0.7, 1.11]) w.rod(brass, [side * 0.52, DECK, z + a], [side * 0.52, 3.39, z + a], 0.026);
      }
    } else if (kind === 'dining') {
      const u = side * 0.98;
      for (const z of [-3.27, 0, 3.27]) {
        w.cyl(brass, u, 1.93, z, 0.083, 0.75);
        w.box(0xfff3df, u, 2.32, z, 0.89, 0.095, 1.08, 'paint', 0.035);
        w.box(fabric, u, 2.37, z, 0.22, 0.02, 1.06);
        for (const a of [-1, 1]) {
          w.box(mahogany, u, 1.81, z + a * 0.913, 0.78, 0.51, 0.64, 'timber');
          w.box(fabric, u, 2.32, z + a * 1.19, 0.82, 0.76, 0.21, 'paint', 0.089);
          w.cyl(0xfffefa, u, 2.402, z + a * 0.352, 0.138, 0.022);
          w.cyl(ivory, u + side * 0.25, 2.45, z + a * 0.22, 0.058, 0.15);
        }
        w.cyl(brass, u + side * 0.26, 2.56, z, 0.023, 0.39);
        w.cyl(ivory, u + side * 0.26, 2.78, z, 0.14, 0.17, 'y', 0.082, 'light');
      }
    } else for (const z of BAYS) {
      const u = 0.98 * side;
      const lounge = kind === 'parlor';
      w.box(mahogany, u, 1.79, z, 0.78, 0.39, 0.72, 'timber');
      w.box(fabric, u, 2.02, z, 0.81, 0.21, 0.77, 'paint', 0.085);
      w.box(fabric, u, 2.39, z - 0.38, 0.81, lounge ? 1.03 : 0.84, 0.21, 'paint', 0.094);
      for (let j = -2; j <= 2; j++) {
        w.cyl(brass, u + j * 0.125, 2.48, z - 0.269, 0.019, 0.024, 'z');
        w.cyl(brass, u + j * 0.125, 2.48, z - 0.49, 0.019, 0.024, 'z');
      }
      w.box(mahogany, u, 2.2, z - 0.492, 0.76, 0.12, 0.045, 'timber');
      if (lounge) {
        w.box(ivory, u, 2.78, z - 0.259, 0.5, 0.17, 0.074, 'paint', 0.03);
        w.cyl(brass, u, 1.91, z + 0.94, 0.049, 0.71);
        w.cyl(walnut, u, 2.26, z + 0.94, 0.31, 0.064);
      }
      for (const a of [-1, 1]) {
        w.box(walnut, u + a * 0.36, 2.25, z, 0.099, 0.075, 0.73, 'timber');
        w.cyl(brass, u + a * 0.36, 2.07, z + 0.27, 0.029, 0.38);
      }
      if (!lounge) w.box(walnut, u, 3.66, z, 0.77, 0.095, 2.09, 'timber');
    }
  }
  for (const a of [-1, 1]) {
    w.box(paint, 0, 3.89, a * 5.36, 1.16, 0.49, 0.12);
    w.plate(name, 0, 3.89, a * 5.437, 2.22, 0.31, a < 0 ? pi : 0);
  }
  for (const z of BAYS) {
    w.cyl(brass, 0, 4.09, z, 0.033, 0.55);
    w.cyl(brass, 0, 3.86, z, 0.22, 0.07);
    w.put(new T.SphereGeometry(0.15, 14, 9), 0xffdf9f, 0, 3.77, z, 'light');
    w.cyl(iron, 0, 4.75, z, 0.135, 0.17);
    w.cyl(nickel, 0, 4.84, z, 0.19, 0.04);
  }
}

function freight(w: Workshop, car: Extract<Car, { kind: 'flat' | 'tender' }>) {
  if (car.kind === 'tender') {
    w.box(green, 0, 2.41, 0, 2.99, 1.73, 7.65, 'paint', 0.14);
    for (const s of [-1, 1]) {
      for (const y of [1.75, 3.09]) w.box(brass, 1.5 * s, y, 0, 0.04, 0.05, 7.31);
      for (const end of [-1, 1]) {
        for (let j = 0; j < 5; j++) w.cyl(brass, s * 1.497, 1.83 + j * 0.28, end * 3.48, 0.039, 0.05, 'x');
        w.box(iron, 1.5 * s, 2.42, end * 3.29, 0.057, 1.35, 0.084);
      }
      w.plate('COPPER VALLEY', 1.51 * s, 2.43, 0, 5.74, 0.81, s * half);
    }
    const rnd = mulberry32(27365);
    for (let i = 0; i < 240; i++) {
      const x = rnd() * 2.45 - 1.225;
      w.put(new T.IcosahedronGeometry(0.16 + 0.21 * rnd()), i % 2 ? black : 0x292727, x,
        3.34 + 0.37 * (1 - Math.abs(x)) + 0.21 * rnd(), rnd() * 6.9 - 3.45);
    }
    return;
  }
  for (const side of [-1, 1]) {
    const u = side * 1.36;
    const outside = u + side * LOW_GRAB.outset;
    w.rod(brass, [outside, LOW_GRAB.height, -5.88], [outside, LOW_GRAB.height, 5.88], 0.029);
    w.box(mahogany, u, DECK + 0.12, 0, 0.09, 0.24, 11.84, 'timber');
    for (const y of [DECK + 0.44, GUARD - 0.036]) {
      w.box(y > 2.2 ? walnut : iron, u, y, 0, 0.113, 0.072, 11.86, 'paint', 0.021);
    }
    for (let i = -4; i <= 4; i++) {
      const v = i * 1.47;
      w.rod(iron, [u, LOW_GRAB.height, v], [outside, LOW_GRAB.height, v], 0.025);
      w.box(iron, u, DECK + 0.33, v, 0.08, 0.74, 0.079, 'metal');
      w.cyl(brass, u + side * 0.05, DECK + 0.15, v, 0.034, 0.04, 'x');
    }
    for (const z of [-4, 0, 4]) {
      for (const y of [0.74, 1.1]) w.box(iron, side * 1.49, y, z, 0.29, 0.06, 1.3, 'metal');
      for (const v of [-0.6, 0.6]) w.box(iron, side * 1.43, 1.1, z + v, 0.06, 0.78, 0.07);
    }
    w.plate('SUPPLIES   •   ' + (car.supply ? 'B' : 'A'), side * 1.45, 1.34, 0, 1.93, 0.22, side * half);
  }
  for (const [kind, x, z, width, d, h] of CARGO[car.supply]) {
    const y = DECK + h / 2;
    if (kind === 'barrel') {
      w.cyl(walnut, x, y, z, width * 0.47, h, 'y', width * 0.47, 'timber');
      for (const dy of [-0.41, 0, 0.41]) w.cyl(iron, x, y + dy * h, z, width * 0.5, 0.057);
      w.cyl(black, x + 0.12, DECK + h, z, 0.048, 0.015);
    } else if (kind === 'sacks') {
      for (let j = 0; j < 3; j++) {
        const g = new T.SphereGeometry(1, 16, 10).scale(width / 2, h * 0.29, d * 0.25);
        g.rotateY(j === 2 ? 0.31 : -0.13);
        w.put(g, j === 2 ? 0x9a7948 : 0xc8aa78, x, DECK + h * (j === 2 ? 0.71 : 0.264), z + (j === 2 ? 0 : (j - 0.5) * d * 0.48));
      }
    } else if (kind === 'canvas') {
      // Lipatan kanvas tertarik pada kedua tali pengikat.
      const g = new RoundedBoxGeometry(width, h, d, 5, 0.16);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const v = p.getZ(i), a = p.getY(i);
        const wrinkle = 0.027 * Math.sin(v * 19 + a * 3) + 0.015 * Math.cos(v * 32 - a * 2);
        const scale = 1 + wrinkle - 0.04 * Math.exp(-((Math.abs(v) - d * 0.29) ** 2) / 0.004);
        p.setXYZ(i, p.getX(i) * scale, a + wrinkle * (a / h + 0.5), v);
      }
      g.computeVertexNormals();
      w.put(g, car.supply ? 0x556d66 : 0x9d9166, x, y, z);
      for (const s of [-1, 1]) {
        const v = z + s * d * 0.29;
        w.box(0x593823, x, DECK + h + 0.01, v, width, 0.031, 0.059);
        for (const a of [-1, 1]) w.box(0x593823, x + a * width / 2, y, v, 0.035, h, 0.059);
      }
    } else {
      const trunk = kind === 'trunk';
      w.box(trunk ? 0x283c37 : walnut, x, y, z, width, h, d, trunk ? 'paint' : 'timber', trunk ? 0.065 : 0.01);
      for (const dy of [0.06, h - 0.1])
        w.box(trunk ? iron : mahogany, x, DECK + dy, z, width + 0.036, 0.07, d + 0.036);
      for (const s of [-1, 1])
        w.box(trunk ? brass : iron, x, y, z + s * d * 0.32, width + 0.049, h + 0.026, 0.045, 'metal');
      if (trunk) {
        w.box(brass, x - width / 2 - 0.021, DECK + h - 0.13, z, 0.034, 0.17, 0.13, 'metal');
        w.plate('ARMORY', x - width / 2 - 0.024, y - 0.048, z, 0.48, 0.105, -half);
      }
    }
  }
}

export function addTrain(parent: T.Group, train: Train) {
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.64 });
  const mats: Materials = {
    paint,
    metal: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.42 }),
    timber: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.71, map: makeWoodPlankTexture(0xf6e9ce, 736, 7, true) }),
    light: new T.MeshStandardMaterial({ vertexColors: true, emissive: 0xffba61, emissiveIntensity: 0.66 }),
  };
  const rolling: Array<{ wheel: T.Group; r: number }> = [];
  const cranks: Array<{ side: number; rod: T.Group; piston: T.Group }> = [];
  const small = axle(mats, 0.42), driver = axle(mats, 0.83);
  let number = 0;
  const groups = train.frames.map(({ car, tail }) => {
    const w = new Workshop(mats);
    underframe(w, car);
    const wheels = (z: number, large = false) => {
      const r = large ? 0.83 : 0.42;
      const wheel = (large ? driver : small).clone();
      wheel.position.set(0, 0.26 + r, z);
      w.group.add(wheel);
      rolling.push({ wheel, r });
    };
    if (car.kind === 'engine') {
      engine(w);
      for (const z of [-5.18, -4.05, 4.45, 5.53]) wheels(z);
      for (const z of [-1.92, -0.19, 1.54]) wheels(z, true);
      for (const side of [-1, 1]) {
        const rod = new Workshop(mats), piston = new Workshop(mats);
        rod.box(nickel, 0, 0, -0.19, 0.113, 0.116, 3.53, 'metal');
        for (const z of [-1.92, -0.19, 1.54]) rod.cyl(brass, 0, 0, z, 0.149, 0.22, 'x');
        piston.box(nickel, 0, 0, 0, 0.123, 0.126, 3.1, 'metal');
        cranks.push({ side, rod: rod.finish(), piston: piston.finish() });
        w.group.add(rod.group, piston.group);
      }
    } else {
      for (const sign of [-1, 1]) for (const a of [-1, 1]) wheels(sign * car.length * 0.33 + a * 0.82);
      if (car.kind === 'tender' || car.kind === 'flat') freight(w, car);
      else passenger(w, car.kind, ++number, tail);
    }
    const group = w.finish();
    group.name = 'Copper Valley No. 27 · ' + car.kind;
    parent.add(group);
    return group;
  });
  const smoke = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1),
    new T.MeshBasicMaterial({ color: 0xaaa8a3, opacity: 0.21, transparent: true, depthWrite: false }), 32);
  smoke.frustumCulled = false;
  parent.add(smoke);
  const matrix = new T.Matrix4();
  return (physicsTime: number, time = physicsTime) => {
    // Pisahkan posisi untuk tabrakan dari waktu render di antara dua tick.
    train.update(physicsTime);
    const { s, speed } = time === physicsTime ? train.service : serviceAt(time);
    groups.forEach((group, i) => {
      const f = carPose(train.frames[i].car, s);
      group.position.set(f.x, 0, f.z);
      group.rotation.y = f.yaw;
    });
    for (const { wheel, r } of rolling) wheel.rotation.x = s / r;
    for (const { side, rod, piston } of cranks) {
      const a = s / 0.83 + side * pi / 4;
      const y = 1.09 + Math.cos(a) * 0.345, z = Math.sin(a) * 0.345;
      rod.position.set(side * 0.96, y, z);
      const dz = Math.sqrt(3.1 ** 2 - (y - 1.21) ** 2);
      piston.rotation.x = Math.atan2(y - 1.21, dz);
      piston.position.set(side * 1.134, (y + 1.21) / 2, z - 0.19 + dz / 2);
    }
    const f = carPose(train.frames[0].car, s);
    for (let i = 0; i < smoke.count; i++) {
      const u = (time * 0.47 + i / smoke.count) % 1;
      const z = 4.39 - u * speed * 1.87;
      const size = (0.28 + u * 1.16) * Math.min(1, 4 * (1 - u));
      matrix.makeScale(size, size * 1.18, size);
      matrix.setPosition(f.x + Math.sin(f.yaw) * z + u * (1.6 + 0.51 * Math.sin(i)),
        4.83 + u * 6.82, f.z + Math.cos(f.yaw) * z + 0.63 * u * Math.cos(i));
      smoke.setMatrixAt(i, matrix);
    }
    smoke.instanceMatrix.needsUpdate = true;
  };
}
