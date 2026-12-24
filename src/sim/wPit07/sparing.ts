import * as T from 'three';
import { Kit, ink, iron, rng } from './kit';
import { FILM_FONT } from '../../graphics/font';

// A model of the monitoring station. Sample values are explicitly identified
// on the instrument itself, and do not represent field measurements.
function displaySurface() {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const panel = (x: number, y: number, w: number, h: number, r: number, color: string | CanvasGradient) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const print = (str: string, x: number, y: number, size: number, color: string, weight = 600) => {
    ctx.font = `${weight} ${size}px ${FILM_FONT}`;
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  };
  const glass = ctx.createLinearGradient(0, 0, 1440, 1024);
  glass.addColorStop(0, '#1a3442');
  glass.addColorStop(0.45, '#0b1c28');
  glass.addColorStop(0.57, '#07141c');
  glass.addColorStop(1, '#122632');
  ctx.fillStyle = '#0a1118';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  panel(6, 6, 1524, 1012, 64, glass);
  const green = '#51efb1',
    white = '#e7f9ff',
    blue = '#83e8fa';
  print('W.PIT 07', 72, 116, 75, white, 700);
  panel(1020, 37, 390, 98, 29, '#234550');
  print('SIMULASI', 1069, 110, 65, '#b9eef9');
  for (let i = 0; i < 4; i++) panel(1433 + i * 16, 105 - 14 * i, 10, 15 + 14 * i, 4, green);
  panel(70, 169, 1396, 3, 1, '#395563');
  panel(76, 234, 28, 292, 14, green);
  print('pH', 163, 429, 177, green);
  print('7,24', 527, 490, 370, white, 700);
  for (const [x, label, reading, unit] of [
    [60, 'TSS', '36', 'mg/L'],
    [785, 'DEBIT', '42,6', 'L/s'],
  ] as const) {
    panel(x, 617, 690, 348, 44, '#16333d');
    panel(x + 40, 665, 15, 82, 7, green);
    print(label, x + 86, 735, 86, blue, 700);
    print(reading, x + 38, 899, 158, white, 700);
    print(unit, x + 433, 897, 80, '#a4d8dc');
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshBasicMaterial({ map, color: 0xf1ffff });
}

function cabinet(k: Kit) {
  const casing = new T.MeshStandardMaterial({ color: 0xc3c9c3, metalness: 0.18, roughness: 0.53 });
  const seal = new T.MeshStandardMaterial({ color: 0x182329, roughness: 0.58 });
  k.box(-1.48, -0.138, 0, 1.25, 0.851, 1.42, k.cement);
  for (const z of [-0.28, 0.28]) {
    k.box(-1.44, 0.78, z, 0.071, 1.15, 0.071, iron);
    k.box(-1.44, 0.302, z, 0.216, 0.031, 0.2, k.zinc, 0.004);
    for (const dz of [-0.067, 0.067]) k.cyl(-1.37, 0.33, z + dz, 0.016, 0.028, k.zinc, 0.016, 6);
  }
  k.box(-1.44, 1.603, 0, 0.486, 0.965, 0.86, casing, 0.029);
  k.box(-1.415, 2.107, 0, 0.71, 0.048, 1.008, iron, 0.012);
  k.box(-1.068, 2.086, 0, 0.024, 0.046, 0.992, iron, 0.006);
  k.box(-1.192, 1.603, 0, 0.029, 0.893, 0.823, seal, 0.012);
  k.box(-1.165, 1.603, 0, 0.052, 0.882, 0.811, 0xdbe1db, 0.018);
  k.box(-1.13, 1.614, 0, 0.032, 0.531, 0.75, 0x58676a, 0.014);
  k.box(-1.11, 1.614, 0, 0.049, 0.504, 0.722, seal, 0.022);
  const screen = k.mesh(new T.PlaneGeometry(0.669, 0.446), displaySurface(), -1.084, 1.614, 0);
  screen.name = 'SPARING • layar pH, TSS, debit';
  screen.rotation.y = Math.PI / 2;
  screen.castShadow = false;
  screen.receiveShadow = false;
  k.decal('S P A R I N G', -1.137, 1.944, 0, 0.48, 0.104, '#112e39', '#dbe1db', Math.PI / 2);
  for (const z of [-0.367, 0.367]) {
    for (const y of [1.205, 2.001]) {
      k.rod([-1.14, y, z], [-1.128, y, z], 0.014, k.zinc, 18);
      k.box(-1.127, y, z, 0.003, 0.004, 0.018, ink).rotation.x = 0.58;
    }
    for (let i = 0; i < 6; i++)
      k.box(-1.462, 1.365 + i * 0.056, Math.sign(z) * 0.435, 0.272, 0.027, 0.027, iron, 0.006);
  }
  for (let j = 0; j < 3; j++) {
    const z = (j - 1) * 0.15;
    k.rod([-1.15, 1.263, z], [-1.114, 1.263, z], 0.045, seal, 32);
    k.rod([-1.115, 1.263, z], [-1.102, 1.263, z], 0.038, k.zinc, 32);
    k.rod([-1.102, 1.263, z], [-1.087, 1.263, z], 0.03, [0x249772, 0xe0aa37, 0x9a3d36][j], 32);
  }
}

function sleeveMaterial() {
  const a = document.createElement('canvas');
  a.width = 256;
  a.height = 512;
  const c = a.getContext('2d')!;
  c.fillStyle = '#98283a';
  c.fillRect(0, 0, 256, 512);
  const random = rng(724);
  for (const slope of [-1, 1]) {
    for (let j = -520; j < 780; j += 5) {
      c.strokeStyle = slope === 1 ? 'rgba(255,159,132,.54)' : 'rgba(61,15,23,.68)';
      c.lineWidth = 1.5 + random();
      c.beginPath();
      c.moveTo(0, j);
      c.lineTo(256, j + slope * 256);
      c.stroke();
    }
  }
  const map = new T.CanvasTexture(a);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshStandardMaterial({
    map,
    roughness: 0.87,
    bumpMap: map,
    bumpScale: 0.0008,
    side: T.DoubleSide,
  });
}

// A small, view-dependent reflection model for the cylindrical probe housings.
// The channel has no HDR environment map. Broad bands stand in for the bank,
// open sky and metal rails, with a fine horizontal brushed finish.
function probeSteel() {
  const metal = new T.MeshStandardMaterial({ color: 0xb6bfbd, metalness: 0.88, roughness: 0.31 });
  metal.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 rWorld = transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float bank = .5+.5*dot(rWorld.xz,vec2(.85,-.527));
      float sky = smoothstep(.21,.37,bank)*(1.-smoothstep(.57,.79,bank));
      float strip = exp(-pow(abs((bank-.89)*22.),2.));
      vec3 wp = (vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
      float brush = fract(sin(floor(wp.y*750.)*17.73)*1378.64)-.5;
      vec3 reflected = mix(vec3(.055,.064,.061),vec3(.71,.79,.84),sky)
                     + vec3(.96,.89,.72)*strip;
      outgoingLight += reflected*(.83+.16*brush);
      #include <opaque_fragment>
    `,
    );
  };
  return metal;
}

function probeRack(k: Kit) {
  const rubber = new T.MeshStandardMaterial({ color: 0x161e22, roughness: 0.54 });
  const chrome = probeSteel();
  const strap = new T.MeshStandardMaterial({ color: 0x283136, metalness: 0.15, roughness: 0.56 });
  // The wall bracket carries a central stainless spine. Both probes hang
  // from this spine, with two cable ties and slack to the cabinet glands.
  k.box(-0.245, -0.25, 0, 0.089, 0.44, 0.425, k.zinc, 0.012);
  for (const z of [-0.155, 0.155])
    for (const y of [-0.11, -0.394]) k.rod([-0.206, y, z], [-0.176, y, z], 0.027, chrome, 6);
  k.box(-0.098, -0.23, 0, 0.258, 0.07, 0.128, k.zinc, 0.008);
  k.cyl(0.016, -0.587, 0, 0.031, 1.72, chrome, 0.031, 32);
  k.cyl(0.016, 0.285, 0, 0.044, 0.058, strap, 0.044, 12);
  for (const side of [1, -1]) {
    const z = 0.133 * side,
      x = 0.05;
    const piece = (y: number, r: number, h: number, mat: T.Material, top = r, n = 40) =>
      k.cyl(x, y, z, r, h, mat, top, n);
    piece(-0.725, 0.081, 1.03, chrome);
    piece(-0.197, 0.087, 0.066, rubber);
    piece(-0.151, 0.073, 0.039, chrome, 0.073, 6);
    piece(-0.102, 0.054, 0.085, rubber, 0.039);
    for (let i = 0; i < 6; i++) piece(-0.142 + i * 0.017, 0.061 - i * 0.003, 0.009, strap);
    piece(-0.045, 0.032, 0.046, chrome, 0.032, 6);
    piece(-0.012, 0.024, 0.034, rubber);
    k.pipe(
      [
        [x, 0, z],
        [0.037, 0.135, z],
        [0.009, 0.346, z],
        [-0.158, 0.537, z],
        [-0.414, 0.554, z],
        [-0.81, 0.539, z],
        [-1.238, 0.579, z],
        [-1.378, 0.805, z],
        [-1.378, 1.135, z],
      ],
      0.016,
      rubber,
      true,
      18,
    );
    k.cyl(-1.378, 1.098, z, 0.043, 0.075, chrome, 0.043, 6);
    k.cyl(-1.378, 1.051, z, 0.032, 0.039, rubber);
    if (side === 1) {
      const sleeve = sleeveMaterial();
      const wrap = new T.CylinderGeometry(0.096, 0.088, 1.07, 64, 50, true);
      const p = wrap.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i),
          v = p.getY(i),
          w = p.getZ(i);
        const theta = Math.atan2(u, w);
        const crease = 1 + 0.044 * Math.cos(8 * theta + 2 * v) + 0.029 * Math.sin(29 * v + 3 * theta);
        p.setXYZ(i, u * crease, v, w * crease);
      }
      wrap.computeVertexNormals();
      k.mesh(wrap, sleeve, x, -0.776, z).name = 'Pelindung anyaman merah';
      for (const dz of [-0.012, 0.012])
        k.rod([0.149, -0.244, z + dz], [0.141, -1.302, z + dz], 0.006, sleeve);
      k.ring(x, -0.247, z, 0.096, 0.006, sleeve);
      k.ring(x, -1.298, z, 0.09, 0.006, sleeve);
    } else {
      for (const y of [-0.525, -0.939]) {
        piece(y, 0.082, 0.084, chrome);
        for (const d of [-1, 1]) piece(y + d * 0.036, 0.083, 0.012, k.mat(0x167288));
      }
      k.decal('pH', 0.134, -0.525, z, 0.086, 0.049, '#0b535c', '#cdd5c9', Math.PI / 2);
      piece(-1.108, 0.085, 0.068, rubber);
      piece(-1.247, 0.035, 0.273, chrome);
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI) / 3;
        k.box(
          x + 0.071 * Math.cos(a),
          -1.252,
          z + 0.071 * Math.sin(a),
          0.024,
          0.252,
          0.038,
          rubber,
          0.004,
        ).rotation.y = -a;
      }
      piece(-1.386, 0.086, 0.038, rubber);
    }
    for (const y of [-0.348, -1.014]) {
      const r = side === 1 ? 0.102 : 0.086;
      piece(y, r, 0.041, strap);
      k.box(x - 0.034, y, z * 0.48, 0.106, 0.038, 0.114, rubber, 0.005);
      k.box(x + r, y, z, 0.024, 0.05, 0.049, rubber, 0.006);
    }
  }
}

export function sparingStation(k: Kit, water: T.ShaderMaterial) {
  const mount = k.group('SPARING • TSS, pH dan debit', [-1.167, 0, -5.02], 0, () => {
    cabinet(k);
    probeRack(k);
  });
  const a = mount.localToWorld(new T.Vector3(0.05, 0, 0.133));
  const b = mount.localToWorld(new T.Vector3(0.05, 0, -0.133));
  water.defines.PROBE_RIPPLES = 1;
  water.uniforms.probeCenters = { value: new T.Vector4(a.x, a.z, b.x, b.z) };
}
