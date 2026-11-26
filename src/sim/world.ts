/**
 * world.ts — Panggung 3D bergaya Toon Arsitektural Bersih (Cel-Shaded + Garis Siku EdgesGeometry).
 * Mendukung penuh Tema Siang Cerah (Vibrant Clean) & Tema Studio Gelap Kontras Tinggi.
 */
import * as THREE from 'three';
import { Terrain, rockWobble, rockProfile, evalRampHeight } from './terrain';
import { mulberry32 } from './mathx';

export type SceneTheme = 'dark' | 'light';

export const POINT_A = { x: -9, z: 7 };
export const POINT_B = { x: 9, z: 7 };

export interface TeleportSpot {
  id: string;
  label: string;
  x: number;
  z: number;
  headingDeg: number;
}

export const TELEPORT_SPOTS: TeleportSpot[] = [
  { id: 'center', label: 'Origin (0, 2)', x: 0, z: 2, headingDeg: 0 },
  { id: 'stairs', label: 'Tangga Berundak', x: 4.1, z: -4.8, headingDeg: 90 },
  { id: 'ramp', label: 'Tanjakan Halus', x: 9.2, z: -2.1, headingDeg: -90 },
  { id: 'boulders', label: 'Jalur Batu', x: -2.6, z: -2.0, headingDeg: -90 },
  { id: 'bridge', label: 'Jembatan Tangga', x: -5.2, z: -9.2, headingDeg: 90 },
  { id: 'sprint', label: 'Trek A–B', x: POINT_A.x, z: POINT_A.z, headingDeg: 90 },
];

export function buildDemoTerrain(): Terrain {
  const t = new Terrain();

  t.addStairs(5.0, -4.8, 0, 9, 0.18, 0.32, 2.6);
  t.addBox(7.88 + 1.6, -3.45, 3.2, 5.3, 9 * 0.18, 0, 'deck');
  t.addRamp(4.88, -2.1, 6.0, 2.6, 9 * 0.18, 0, true);

  t.addStairs(-4.2, -9.2, 0, 4, 0.18, 0.34, 2.4);
  t.addBox(-1.44, -9.2, 2.8, 2.4, 4 * 0.18, 0, 'deck');
  t.addStairs(1.32, -9.2, Math.PI, 4, 0.18, 0.34, 2.4);

  const steppingStones: Array<[number, number, number, number, number, number]> = [
    [-3.8, -2.0, 1.05, 0.95, 0.22, 0.5],
    [-5.6, -2.4, 1.2, 1.1, 0.46, 1.4],
    [-7.6, -1.9, 1.45, 1.35, 0.72, 2.3],
    [-9.5, -0.4, 1.65, 1.55, 0.95, 3.1],
    [-8.6, 1.7, 1.35, 1.25, 0.64, 4.0],
    [-6.6, 2.4, 1.2, 1.1, 0.38, 4.9],
    [-4.6, 2.1, 1.0, 0.95, 0.18, 5.7],
  ];
  for (const [cx, cz, rx, rz, h, ph] of steppingStones) {
    t.addDome(cx, cz, rx, rz, h, ph * 0.4, ph, 0.34, 'boulder');
  }

  t.addBox(-2.6, 4.3, 1.6, 1.0, 0.28, 0.25, 'curb');
  t.addBox(3.4, 4.3, 1.2, 1.0, 0.18, -0.35, 'curb');

  const rnd = mulberry32(20240607);
  for (let i = 0; i < 14; i++) {
    const cx = -11.5 + rnd() * 6.0;
    const cz = -6.0 - rnd() * 7.5;
    const r = 0.5 + rnd() * 0.6;
    const h = 0.12 + rnd() * 0.28;
    t.addDome(cx, cz, r * (0.9 + rnd() * 0.35), r * (0.9 + rnd() * 0.35), h, rnd() * Math.PI, rnd() * 6.28, 0.55);
  }

  return t;
}

export function describeTerrainZone(x: number, z: number, groundY: number): string {
  if (x >= 4.9 && x <= 7.95 && z >= -6.2 && z <= -3.4) return 'Tangga Berundak';
  if (x >= 7.85 && x <= 11.15 && z >= -6.2 && z <= -0.75) return 'Dek +1.62m';
  if (x >= 1.85 && x <= 7.9 && z >= -3.45 && z <= -0.75) return 'Tanjakan Halus';
  if (x >= -4.3 && x <= 1.4 && z >= -10.5 && z <= -7.9) return 'Jembatan Tangga';
  if (x < -2.6 && z >= -3.8 && z <= 3.6 && groundY > 0.03) return `Batu +${groundY.toFixed(2)}m`;
  if (z >= 5.6 && z <= 8.4 && Math.abs(x) <= 10.5) return 'Trek A–B';
  if (groundY > 0.03) return `Elevasi +${groundY.toFixed(2)}m`;
  return 'Lantai Utama';
}

function makeEnvGradient(): THREE.DataTexture {
  const data = new Uint8Array([
    168, 174, 186, 255,
    228, 232, 240, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function makeGridTexture(theme: SceneTheme) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  if (theme === 'dark') {
    // Abu-biru panggung studio agar batang kaki tinta hitam (#0b0d12) dan kepala putih sama-sama kontras tajam!
    g.fillStyle = '#242936';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(16, 18, 24, 0.35)';
    g.lineWidth = 2;
  } else {
    g.fillStyle = '#dfe6ee';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(16, 18, 24, 0.10)';
    g.lineWidth = 2;
  }
  const cell = 512 / 5;
  for (let i = 0; i <= 5; i++) {
    g.beginPath();
    g.moveTo(i * cell, 0);
    g.lineTo(i * cell, 512);
    g.moveTo(0, i * cell);
    g.lineTo(512, i * cell);
    g.stroke();
  }
  g.strokeStyle = theme === 'dark' ? 'rgba(16, 18, 24, 0.65)' : 'rgba(16, 18, 24, 0.24)';
  g.lineWidth = 3.5;
  g.strokeRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(40, 40);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function labelDisc(text: string, fillHex: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = fillHex;
  g.beginPath();
  g.arc(64, 64, 52, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = '#101218';
  g.stroke();
  g.fillStyle = '#101218';
  g.font = '700 58px Archivo, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 67);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(0.58, 32),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

function domeGeometry(rx: number, rz: number, h: number, ph: number, flatExp = 0.6) {
  const RINGS = 9;
  const SEGS = 24;
  const pos: number[] = [0, h, 0];
  for (let i = 1; i <= RINGS; i++) {
    const rho = i / RINGS;
    for (let j = 0; j < SEGS; j++) {
      const th = (j / SEGS) * Math.PI * 2;
      const w = rockWobble(th, ph);
      pos.push(rho * w * Math.cos(th) * rx, h * rockProfile(rho, flatExp), rho * w * Math.sin(th) * rz);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < SEGS; j++) idx.push(0, 1 + ((j + 1) % SEGS), 1 + j);
  for (let i = 1; i < RINGS; i++) {
    const a = 1 + (i - 1) * SEGS;
    const b = 1 + i * SEGS;
    for (let j = 0; j < SEGS; j++) {
      const j2 = (j + 1) % SEGS;
      idx.push(a + j, a + j2, b + j, a + j2, b + j2, b + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function rampGeometry(hu: number, hv: number, h: number, smooth = true) {
  const shape = new THREE.Shape();
  shape.moveTo(-hu, 0);
  shape.lineTo(hu, 0);
  const STEPS = smooth ? 32 : 1;
  for (let i = STEPS; i >= 0; i--) {
    const u = -hu + (2 * hu * i) / STEPS;
    shape.lineTo(u, evalRampHeight(u, hu, h, smooth));
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: hv * 2, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, -hv);
  geo.computeVertexNormals();
  return geo;
}

export interface World {
  group: THREE.Group;
  walkables: THREE.Object3D[];
  hemi: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  groundMat: THREE.MeshStandardMaterial;
  stairMat: THREE.MeshToonMaterial;
  platMat: THREE.MeshToonMaterial;
  rockMat: THREE.MeshToonMaterial;
  boulderMat: THREE.MeshToonMaterial;
  rampMat: THREE.MeshToonMaterial;
  edgeMat: THREE.LineBasicMaterial;
  targetMarker: THREE.Mesh;
  setTheme: (scene: THREE.Scene, renderer: THREE.WebGLRenderer, theme: SceneTheme) => void;
}

export function createWorld(scene: THREE.Scene, terrain: Terrain): World {
  const group = new THREE.Group();
  scene.add(group);
  const walkables: THREE.Object3D[] = [];

  const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.05);
  hemi.position.set(0, 24, 0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffffff, 2.0);
  sun.position.set(14, 26, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -22;
  sc.right = 22;
  sc.top = 22;
  sc.bottom = -22;
  sc.near = 1;
  sc.far = 90;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);

  const rim = new THREE.DirectionalLight(0xe2e8f0, 0.4);
  rim.position.set(-15, 12, -12);
  scene.add(rim);

  const darkTex = makeGridTexture('dark');
  const lightTex = makeGridTexture('light');
  const gradMap = makeEnvGradient();

  const groundMat = new THREE.MeshStandardMaterial({ map: lightTex, roughness: 0.95, metalness: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  walkables.push(ground);

  const stairMat = new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap: gradMap });
  const platMat = new THREE.MeshToonMaterial({ color: 0xcbd5e1, gradientMap: gradMap });
  const rampMat = new THREE.MeshToonMaterial({ color: 0x38bdf8, gradientMap: gradMap });
  const rockMat = new THREE.MeshToonMaterial({ color: 0x94a3b8, gradientMap: gradMap, side: THREE.DoubleSide });
  const boulderMat = new THREE.MeshToonMaterial({ color: 0x64748b, gradientMap: gradMap, side: THREE.DoubleSide });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x101218 });
  const hullMat = new THREE.MeshBasicMaterial({ color: 0x101218, side: THREE.BackSide });

  for (const p of terrain.prims) {
    let mesh: THREE.Mesh;
    if (p.kind === 'box') {
      const w = p.hu * 2;
      const d = p.hv * 2;
      const geo = new THREE.BoxGeometry(w, p.h, d);
      const mat = p.tag === 'deck' ? platMat : stairMat;
      mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p.cx, p.h / 2, p.cz);

      // Garis siku tinta arsitektural tegas (#101218) di setiap anak tangga & platform
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), edgeMat);
      mesh.add(edges);
    } else if (p.kind === 'ramp') {
      const geo = rampGeometry(p.hu, p.hv, p.h, p.smooth);
      mesh = new THREE.Mesh(geo, rampMat);
      mesh.position.set(p.cx, 0, p.cz);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28), edgeMat);
      mesh.add(edges);
    } else {
      const geo = domeGeometry(p.rx, p.rz, p.h, p.ph, p.flatExp ?? 0.6);
      const mat = p.tag === 'boulder' ? boulderMat : rockMat;
      mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p.cx, 0, p.cz);

      // Outline tinta tipis di luar siluet batu
      const outGeo = domeGeometry(p.rx + 0.025, p.rz + 0.025, p.h + 0.022, p.ph, p.flatExp ?? 0.6);
      const outMesh = new THREE.Mesh(outGeo, hullMat);
      outMesh.position.y = -0.004;
      mesh.add(outMesh);
    }
    mesh.rotation.y = p.yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    walkables.push(mesh);
  }

  const a = labelDisc('A', '#facc15');
  a.position.set(POINT_A.x, 0.02, POINT_A.z);
  const b = labelDisc('B', '#fb7185');
  b.position.set(POINT_B.x, 0.02, POINT_B.z);
  group.add(a, b);

  const targetMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.24, 36),
    new THREE.MeshBasicMaterial({ color: 0xff5500, side: THREE.DoubleSide, depthWrite: false })
  );
  targetMarker.rotation.x = -Math.PI / 2;
  targetMarker.visible = false;
  group.add(targetMarker);

  const setTheme = (scn: THREE.Scene, renderer: THREE.WebGLRenderer, theme: SceneTheme) => {
    if (theme === 'dark') {
      const bg = 0x1c212c;
      renderer.setClearColor(bg);
      scn.fog = new THREE.Fog(bg, 45, 150);
      groundMat.map = darkTex;
      groundMat.needsUpdate = true;

      hemi.intensity = 0.95;
      sun.intensity = 1.95;

      stairMat.color.setHex(0xf59e0b);
      platMat.color.setHex(0x3b4354);
      rampMat.color.setHex(0x0ea5e9);
      rockMat.color.setHex(0x475569);
      boulderMat.color.setHex(0x64748b);
      edgeMat.color.setHex(0x0b0d12);
    } else {
      const bg = 0xcfe2f7;
      renderer.setClearColor(bg);
      scn.fog = new THREE.Fog(bg, 50, 175);
      groundMat.map = lightTex;
      groundMat.needsUpdate = true;

      hemi.intensity = 1.15;
      sun.intensity = 2.1;

      stairMat.color.setHex(0xfacc15);
      platMat.color.setHex(0xcbd5e1);
      rampMat.color.setHex(0x38bdf8);
      rockMat.color.setHex(0x94a3b8);
      boulderMat.color.setHex(0x64748b);
      edgeMat.color.setHex(0x101218);
    }
  };

  return {
    group,
    walkables,
    hemi,
    sun,
    rim,
    groundMat,
    stairMat,
    platMat,
    rockMat,
    boulderMat,
    rampMat,
    edgeMat,
    targetMarker,
    setTheme,
  };
}
