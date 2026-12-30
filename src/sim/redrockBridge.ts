import { parker, type Joint } from './redrockTruss';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32, smoothstep } from './mathx';
import { REDROCK_V6 as r, REACH, channelAt, reachHeight } from './redrockReach';

/** Redrock. Dua bentang pendek di tebing dan rangka utama sepanjang 72 m di atas air. */
export function buildRedrock(parent: T.Group, walkables: T.Object3D[], grass: T.Texture, groundSpan: number) {
  const group = new T.Group(),
    rand = mulberry32(1889),
    loader = new T.TextureLoader(),
    pending: Promise<void>[] = [];
  group.name = 'Redrock · Parker through truss';
  parent.add(group);
  group.position.set(r.x, 0, r.z);
  const textures: T.Texture[] = [];
  function texture(id: string, name: string) {
    let box!: T.Texture;
    pending.push(
      new Promise<void>((resolve, reject) => {
        box = loader.load('/textures/crossing/' + id + '_' + name + '.webp', () => resolve(), undefined, reject);
      })
    );
    box.wrapS = box.wrapT = T.RepeatWrapping;
    box.anisotropy = 4;
    if (name === 'albedo') box.colorSpace = T.SRGBColorSpace;
    textures.push(box);
    return box;
  }
  function surface(id: string, metalness = 0, strength = 0.75) {
    return new T.MeshStandardMaterial({
      name: id,
      map: texture(id, 'albedo'),
      normalMap: texture(id, 'normal'),
      normalScale: new T.Vector2(strength, strength),
      roughnessMap: texture(id, 'roughness'),
      metalness,
    });
  }
  const stone = surface('old_stone_wall_02'),
    steel = surface('green_metal_rust', 0.57),
    oak = surface('weathered_planks'),
    gravel = surface('gravel_stones', 0, 0.55);
  const trim = new T.MeshStandardMaterial({ color: 0x4a3a30, metalness: 0.56, roughness: 0.58 });
  const cap = new T.MeshStandardMaterial({ color: 0x948475, roughness: 0.87 });
  const brass = new T.MeshStandardMaterial({ color: 0xc28b4c, metalness: 0.53, roughness: 0.42 });
  const iron = new T.MeshStandardMaterial({ color: 0x282728, metalness: 0.45, roughness: 0.65 });
  const lamp = new T.MeshStandardMaterial({ color: 0xffdf98, emissive: 0xff8933, emissiveIntensity: 1.3 });
  const H = r.deck,
    A = r.span / 2;
  function mesh(g: T.BufferGeometry, m: T.Material, cast = true) {
    const o = new T.Mesh(g, m);
    o.receiveShadow = true;
    o.castShadow = cast;
    group.add(o);
    return o;
  }
  // UV dalam meter di semua sisi termasuk batang miring. Kelompokkan per bahan untuk menjaga biaya render.
  const parts = new Map<T.Material, T.BufferGeometry[]>();
  function add(m: T.Material, g: T.BufferGeometry) {
    if (!parts.has(m)) parts.set(m, []);
    parts.get(m)!.push(g);
  }
  function box(m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0, rx = 0) {
    const g = new T.BoxGeometry(w, h, d),
      { uv, normal, position: p } = g.attributes;
    const scale = m === stone ? 3.4 : m === oak ? 2.4 : 2.7;
    const u = m === oak ? x : rand() * 2,
      v = m === oak ? z : rand() * 2;
    for (let i = 0; i < p.count; i++) {
      const a = Math.abs(normal.getX(i)) > 0.9,
        b = Math.abs(normal.getY(i)) > 0.9;
      uv.setXY(i, (u + (a ? p.getZ(i) : p.getX(i))) / scale, (v + (b ? p.getZ(i) : p.getY(i))) / scale);
    }
    g.rotateX(rx);
    g.rotateZ(rz);
    g.rotateY(ry);
    g.translate(x, y, z);
    add(m, g);
  }
  function girder(m: T.Material, a: number, y: number, z: number, b: number, v: number, q: number, w: number, d = w) {
    box(
      m,
      (a + b) / 2,
      (y + v) / 2,
      (z + q) / 2,
      Math.hypot(b - a, v - y, q - z) + 0.03,
      w,
      d,
      Math.atan2(v - y, Math.hypot(b - a, q - z)),
      Math.atan2(z - q, b - a)
    );
  }
  const bolts: T.Matrix4[] = [];
  function bolt(x: number, y: number, z: number, radius = 0.037) {
    bolts.push(new T.Matrix4().makeScale(radius, radius, radius).setPosition(x, y, z));
  }
  const { lower, upper, bars, pitch } = parker();
  const P = r.pier,
    Z = 3.75;
  const oxide = new T.MeshStandardMaterial({ color: 0x47635d, metalness: 0.32, roughness: 0.63 });
  const joint = new T.MeshStandardMaterial({ color: 0x384e49, metalness: 0.43, roughness: 0.6 });
  const baseStone = new T.MeshStandardMaterial({ color: 0x685447, roughness: 0.93 });
  steel.color.setRGB(2.35, 2.7, 2.55);
  steel.metalness = 0.34;
  stone.color.setRGB(1.85, 1.7, 1.56);
  const pin = (x: number, y: number, z: number, radius: number, w: number, m: T.Material) =>
    add(m, new T.CylinderGeometry(radius, radius, w, 16).rotateX(Math.PI / 2).translate(x, y, z));

  // Badan pilar berbentuk segi enam. Lebih lebar di kaki, pemecah arus satu kesatuan dengan pasangan batu.
  function masonry(x: number, y: number, h: number, w: number, d: number, beak: number, batter: number, m: T.Material) {
    const outline = [
      [-w / 2, -d / 2],
      [0, -d / 2 - beak],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [0, d / 2 + beak],
      [-w / 2, d / 2],
    ];
    const positions: number[] = [],
      uv: number[] = [],
      idx: number[] = [];
    let u = 0;
    const scale = 1 + batter;
    for (let i = 0; i < 6; i++) {
      const [a, b] = outline[i],
        [c, e] = outline[(i + 1) % 6];
      const len = Math.hypot(c - a, e - b),
        k = i * 4;
      positions.push(x + a * scale, y, b * scale, x + a, y + h, b, x + c, y + h, e, x + c * scale, y, e * scale);
      uv.push(u / 3.6, y / 3.6, u / 3.6, (y + h) / 3.6, (u + len) / 3.6, (y + h) / 3.6, (u + len) / 3.6, y / 3.6);
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      u += len;
    }
    for (let i = 1; i < 5; i++) idx.push(1, 4 * i + 5, 4 * i + 1);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(m, g);
  }
  const seat = H - 1.95;
  function bearing(x: number, z: number, roller: boolean) {
    box(iron, x, seat + 0.07, z, 1.24, 0.14, 1.03);
    if (roller) {
      for (const dx of [-0.34, 0, 0.34]) pin(x + dx, seat + 0.305, z, 0.165, 0.93, oxide);
    } else {
      box(joint, x, seat + 0.305, z, 0.8, 0.33, 0.85);
      pin(x, seat + 0.305, z, 0.21, 1.02, iron);
    }
    box(oxide, x, seat + 0.535, z, 1.12, 0.13, 0.93);
    for (const dx of [-0.47, 0.47]) for (const dz of [-0.4, 0.4]) bolt(x + dx, seat + 0.15, z + dz, 0.05);
  }
  for (const side of [-1, 1]) {
    // Dudukan utama dan bentang samping terpisah pada kepala pilar yang sama.
    const x = side * (P + 0.75),
      foot = r.water - r.depth - 0.7;
    masonry(x, foot, r.water + 0.55 - foot, 5.48, 10.45, 1.75, 0.06, baseStone);
    masonry(x, r.water + 0.55, 0.48, 5.72, 10.66, 1.72, 0, cap);
    const top = seat - 1.24,
      bottom = r.water + 1.03;
    masonry(x, bottom, top - bottom, 4.08, 9.38, 1.36, 0.29, stone);
    for (let j = 1; j <= 4; j++) {
      const u = j / 5,
        b = 1 + 0.29 * (1 - u);
      masonry(x, bottom + u * (top - bottom), 0.105, 4.08 * b + 0.065, 9.38 * b + 0.065, 1.36 * b, 0, cap);
    }
    masonry(x, top, 0.22, 4.43, 9.65, 1.37, 0, baseStone);
    masonry(x, top + 0.22, 0.59, 4.57, 9.9, 1.38, 0, stone);
    masonry(x, top + 0.81, 0.15, 4.84, 10.18, 1.44, 0, baseStone);
    masonry(x, top + 0.96, 0.28, 5.08, 10.35, 1.49, 0, cap);

    // Fondasi kepala di belakang tebing, dinding sayap mengembang ke bahu jalan.
    const end = side * (A - 1.4);
    box(stone, end, seat - 3.7, 0, 3.5, 7.4, 9.26);
    box(cap, end, seat - 0.19, 0, 3.8, 0.38, 9.64);
    box(stone, side * (A - 0.2), H - 1.04, 0, 0.52, 1.94, 8.16);
    for (const k of [-1, 1]) {
      const z = k * Z;
      bearing(side * P, z, side > 0);
      bearing(side * (P + 1.56), z, false);
      bearing(end, z, true);
      for (let step = 0; step < 4; step++) {
        const half = 0.86,
          h = 1.05 - 0.19 * step;
        const tx = side * (A - 2.4 + 1.56 * step),
          tz = k * (4.63 + 0.48 * step);
        box(stone, tx, (h - 5.8) / 2, tz, 2 * half, h + 5.8, 1, 0, -side * k * 0.299);
        box(cap, tx, h + 0.1, tz, 2 * half + 0.04, 0.2, 1.18, 0, -side * k * 0.299);
      }
      // Gelagar pelat terpisah, dua dudukan di tiap ujung bentang samping.
      const mid = (side * (P + A + 0.35)) / 2,
        len = A - P - 0.69;
      box(steel, mid, H - 0.72, z, len, 1.14, 0.19);
      for (const dy of [-1.29, -0.15]) box(oxide, mid, H + dy, z, len, 0.12, 0.72);
      for (let i = 0; i <= 10; i++) {
        const sx = mid + ((i - 5) * (len - 0.32)) / 10;
        box(oxide, sx, H - 0.72, z, 0.14, 1.13, 0.5);
        for (let j = 0; j < 5; j++) bolt(sx, H - 1.14 + j * 0.21, z + k * 0.252, 0.032);
      }
    }
  }
  // Papan melintang terpisah, bekas roda memanjang dan pelat sambung di perletakan.
  box(iron, 0, H - 0.21, 0, r.span, 0.14, 7.95);
  for (let i = 0; i < 360; i++) {
    const x = -A + 0.15 + i * 0.3;
    box(oak, x, H - 0.07, 0, 0.296, 0.14, 8);
    for (const k of [-1, 1]) bolt(x, H - 0.006, k * 3.04, 0.022);
  }
  for (const k of [-1, 1]) {
    box(oak, 0, H + 0.011, k * 1.1, r.span, 0.022, 0.62);
    box(trim, 0, H + 0.073, k * 3.27, r.span, 0.146, 0.19);
  }
  // Lima gelagar memanjang tepat di bawah papan. Gelagar lantai menyalurkan beban ke simpul bawah.
  for (const z of [-2.7, -1.35, 0, 1.35, 2.7]) {
    box(iron, 0, H - 0.46, z, r.span, 0.55, 0.095);
    for (const y of [-0.19, -0.72]) box(oxide, 0, H + y, z, r.span, 0.09, 0.26);
  }
  const floorLines = [-A + 1.4, -45, -P - 1.56, ...lower.map((a) => a.x), P + 1.56, 45, A - 1.4];
  for (const [i, x] of floorLines.entries()) {
    box(steel, x, H - 0.79, 0, 0.18, 0.96, 2 * Z);
    for (const y of [-0.27, -1.28]) box(oxide, x, H + y, 0, 0.42, 0.1, 2 * Z + 0.48);
    if (i && x - floorLines[i - 1] > 2)
      for (const s of [-1, 1]) girder(iron, floorLines[i - 1], H - 1.22, Z * s, x, H - 1.22, -Z * s, 0.116);
  }

  // Profil baja tersusun dari dua sayap dan pelat pengikat bersilang.
  // Offset sepanjang normal batang dalam bidang rangka menjaga semua sumbu melewati pin.
  function member(a: Joint, b: Joint, z: number, height: number, depth: number) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy);
    function point(t: number, off: number) {
      return { x: a.x + t * dx - (off * dy) / len, y: a.y + t * dy + (off * dx) / len };
    }
    const gap = height * 0.42;
    for (const s of [-1, 1]) {
      const p = point(0, s * gap),
        q = point(1, s * gap);
      girder(steel, p.x, p.y, z, q.x, q.y, z, height * 0.22, depth);
      for (const face of [-1, 1])
        girder(oxide, p.x, p.y, z + face * depth * 0.48, q.x, q.y, z + face * depth * 0.48, height * 0.26, 0.055);
    }
    const steps = 2 * Math.ceil(len / (height * 2.6));
    for (let j = 0; j < steps; j++) {
      const offset = j % 2 ? gap : -gap;
      const p = point(j / steps, offset),
        q = point((j + 1) / steps, -offset);
      for (const face of [-1, 1]) {
        const line = z + face * (depth * 0.5 - 0.034);
        girder(oxide, p.x, p.y, line, q.x, q.y, line, 0.085, 0.055);
        bolt(p.x, p.y, z + face * (depth * 0.5 + 0.016), 0.032);
      }
    }
  }
  function node(p: Joint, z: number, s: number, isFoot: boolean) {
    const { x, y } = p,
      w = isFoot ? 1.36 : 1.04;
    for (const k of [-1, 1]) {
      const pos = z + k * 0.34;
      box(joint, x, y, pos, w, 1.04, 0.085);
      for (const u of [-0.4, 0.4]) for (const v of [-0.39, -0.13, 0.13, 0.39]) bolt(x + w * u, y + v, pos + k * 0.05, 0.048);
      for (const u of [-0.145, 0.145]) for (const v of [-0.39, 0.39]) bolt(x + w * u, y + v, pos + k * 0.05, 0.046);
    }
    pin(x, y, z, 0.24, 0.94, iron);
    pin(x, y, z + s * 0.48, 0.166, 0.078, cap);
    pin(x, y, z + s * 0.54, 0.11, 0.06, trim);
  }
  for (const s of [-1, 1]) {
    const z = s * Z;
    for (const { a, b, role } of bars) {
      if (role === 'tie') {
        // Batang tarik berpasangan dengan mata di kedua ujung pin.
        for (const d of [-0.21, 0.21]) {
          girder(steel, a.x, a.y, z + d, b.x, b.y, z + d, 0.215, 0.102);
          for (const p of [a, b]) pin(p.x, p.y, z + d, 0.32, 0.125, steel);
        }
      } else if (role === 'lower') {
        box(steel, (a.x + b.x) / 2, a.y, z, pitch, 1.14, 0.235);
        for (const off of [-0.57, 0.57]) box(oxide, (a.x + b.x) / 2, a.y + off, z, pitch, 0.12, 0.73);
      } else if (role === 'post') member(a, b, z, 0.48, 0.56);
      else member(a, b, z, role === 'end' ? 0.88 : 0.79, 0.66);
    }
    for (const p of lower) node(p, z, s, Math.abs(p.x) === P);
    for (const p of upper.slice(1, -1)) node(p, z, s, false);
    // Profil siku tepi dek dan pagar panel. Bukaan tunggal antara dua tiang utuh di tempat papan.
    box(steel, 0, H + 0.19, z, r.span, 0.56, 0.25);
    box(oxide, 0, H + 0.485, z, r.span, 0.09, 0.52);
    for (let i = 0; i <= 72; i++) {
      const x = -A + 1.5 * i,
        rail = s * 3.35;
      if (s === 1 && x === -6) continue;
      box(oxide, x, H + 0.525, rail, 0.092, 1.05, 0.092);
      box(joint, x, H + 0.14, rail, 0.17, 0.23, 0.16);
      if (i === 72 || (s === 1 && x === -7.5)) continue;
      box(steel, x + 0.75, H + 0.53, rail, 1.5, 0.058, 0.059);
      box(oxide, x + 0.75, H + 1.04, rail, 1.5, 0.088, 0.109);
      if (Math.abs(x) > P)
        for (const dir of [-1, 1])
          girder(joint, x, H + (dir > 0 ? 0.24 : 0.98), rail, x + 1.5, H + (dir > 0 ? 0.98 : 0.24), rail, 0.053);
    }
    for (let i = 0; i < 36; i++) {
      const x = -A + 3 * i;
      box(joint, x, H + 0.12, z, 0.19, 0.75, 0.41);
      for (const y of [0.04, 0.21, 0.38]) bolt(x, H + y, z + s * 0.21, 0.034);
    }
  }

  // Ikatan angin dan portal di antara dua pasang tiang tegak pertama.
  for (let i = 1; i < upper.length - 1; i++) {
    const p = upper[i],
      q = upper[i + 1],
      x = p.x,
      y = p.y,
      portal = i === 1 || i === upper.length - 2;
    box(steel, x, y, 0, 0.39, 0.48, 2 * Z);
    for (const dh of [-0.24, 0.24]) box(oxide, x, y + dh, 0, 0.56, 0.085, 2 * Z + 0.2);
    for (const s of [-1, 1]) {
      girder(oxide, x, y - (portal ? 3.25 : 1.95), s * Z, x, y - (portal ? 1.35 : 0.21), s * 1.88, 0.21, 0.27);
      if (i < upper.length - 2) girder(joint, x, y + 0.11, s * Z, q.x, q.y + 0.11, -s * Z, 0.16);
    }
    if (!portal) continue;
    const sign = Math.sign(x);
    box(steel, x, y - 1.32, 0, 0.47, 0.26, 2 * Z);
    for (let j = 0; j < 10; j++)
      for (const dy of [0, 1]) {
        const z = -Z + j * 0.75;
        girder(oxide, x, y - 0.18 - dy * 1.09, z, x, y - 1.27 + dy * 1.09, z + 0.75, 0.084, 0.09);
      }
    // Papan nama tuang di tengah portal, kaki lampu diikat ke kolom tegak.
    box(iron, x + sign * 0.275, y - 0.74, 0, 0.15, 1.06, 3.93);
    for (const dy of [-0.495, 0.495]) box(brass, x + sign * 0.37, y - 0.74 + dy, 0, 0.05, 0.04, 3.94);
    for (const s of [-1, 1]) {
      box(brass, x + sign * 0.37, y - 0.74, s * 1.94, 0.05, 1, 0.04);
      const z = s * Z;
      const u = x + sign * 0.69;
      box(oxide, x + sign * 0.35, H + 3.78, z, 0.99, 0.1, 0.13);
      girder(oxide, x, H + 3.13, z, u, H + 3.78, z, 0.087);
      box(iron, u, H + 3.49, z, 0.05, 0.64, 0.05);
      add(lamp, new T.CylinderGeometry(0.22, 0.161, 0.53, 8).translate(u, H + 3.04, z));
      for (const h of [2.74, 3.33]) box(iron, u, H + h, z, 0.46, 0.083, 0.46);
      add(oxide, new T.ConeGeometry(0.38, 0.23, 8).translate(u, H + 3.48, z));
      for (const a of [-1, 1]) for (const b of [-1, 1]) box(trim, u + a * 0.145, H + 3.04, z + b * 0.145, 0.026, 0.59, 0.026);
      pin(x, y + 0.08, z, 0.31, 0.84, oxide);
      box(joint, x, y + 0.51, z, 0.48, 0.33, 0.48);
      add(brass, new T.SphereGeometry(0.186, 10, 8).translate(x, y + 0.8, z));
    }
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 256;
      const g = canvas.getContext('2d')!;
      g.fillStyle = '#202e2a';
      g.fillRect(0, 0, 1024, 256);
      g.textAlign = 'center';
      g.fillStyle = '#ecc382';
      g.font = 'bold 126px Georgia, serif';
      g.fillText('R E D R O C K', 512, 138, 949);
      g.font = 'bold 58px Georgia, serif';
      g.fillText('•  1 8 8 7  •', 512, 218);
      const label = new T.CanvasTexture(canvas);
      label.colorSpace = T.SRGBColorSpace;
      textures.push(label);
      const signboard = mesh(new T.PlaneGeometry(3.81, 0.94), new T.MeshStandardMaterial({ map: label, roughness: 0.65 }), false);
      signboard.rotation.y = (sign * Math.PI) / 2;
      signboard.position.set(x + sign * 0.355, y - 0.74, 0);
    }
  }
  for (const [material, geos] of parts) {
    const obj = mesh(mergeGeometries(geos), material);
    obj.name = material.name || 'Bridge fittings';
    if (material === oak) walkables.push(obj);
    geos.forEach((g) => g.dispose());
  }
  const studs = new T.InstancedMesh(new T.SphereGeometry(1, 6, 4), brass, bolts.length);
  bolts.forEach((matrix, i) => studs.setMatrixAt(i, matrix));
  group.add(studs);
  // Permukaan ini menggantikan tanah datar sampai baris pertama Willow Gorge.
  // UV rumput tetap koordinat dunia. Batu tersingkap mengikuti kedalaman dan lapisan erosi.
  const { x0, x1, z0, z1 } = REACH;
  const land = new T.PlaneGeometry(x1 - x0, z1 - z0, x1 - x0, z1 - z0)
    .rotateX(-Math.PI / 2)
    .translate((x0 + x1) / 2 - r.x, 0, (z0 + z1) / 2 - r.z);
  const p = land.attributes.position;
  const tint = new T.Color(),
    colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + r.x,
      z = p.getZ(i) + r.z;
    let y = reachHeight(x, z);
    if (z === z1 && x % 2 !== 0) y = (reachHeight(x - 1, z) + reachHeight(x + 1, z)) / 2;
    p.setY(i, y);
    land.attributes.uv.setXY(i, x / groundSpan + 0.5, 0.5 - z / groundSpan);
    const a = channelAt(z),
      wet = 1 - smoothstep(-0.8, 1.45, y - a.level);
    const strata =
      0.5 + 0.28 * Math.sin(y * 2.73 + x * 0.2 + z * 0.22) + 0.17 * Math.sin(y * 6.77 + z * 0.39) + 0.14 * Math.cos(x + z * 0.92);
    tint
      .setRGB(2.7 + strata * 2, 1.53 + strata * 1.48, 1.04 + strata)
      .multiplyScalar(1 - wet * 0.58)
      .toArray(colors, 3 * i);
  }
  land.setAttribute('color', new T.BufferAttribute(colors, 3));
  land.computeVertexNormals();
  const bankMat = new T.MeshStandardMaterial({ map: grass, vertexColors: true, roughness: 1 });
  bankMat.onBeforeCompile = (shader) => {
    shader.uniforms.gravelMap = { value: gravel.map };
    shader.uniforms.roughStone = { value: gravel.roughnessMap };
    shader.uniforms.stoneNormal = { value: gravel.normalMap };
    shader.vertexShader =
      'varying vec3 bankPos;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbankPos=position;');
    shader.fragmentShader =
      'varying vec3 bankPos; uniform sampler2D gravelMap,roughStone,stoneNormal;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
       vec2 bankUV = vec2(bankPos.x + bankPos.z*.28, bankPos.z - bankPos.y*.85) / 5.1;
       vec3 grain = texture2D(gravelMap,bankUV).rgb;
       float rock = smoothstep(.01,1.7,-bankPos.y*(.68+grain.r*5.));
       diffuseColor.rgb = mix(diffuseColor.rgb,grain*vColor.rgb,rock);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,texture2D(roughStone,bankUV).g,rock);'
        )
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\nnormal=normalize(normal + rock*.33*mat3(viewMatrix)*vec3(texture2D(stoneNormal,bankUV).rg*2.-1.,0.).xzy);'
        );
  };
  const bed = mesh(land, bankMat, false);
  bed.name = 'Redrock · riverbed';
  bed.userData.noChunk = true;
  walkables.push(bed);
  const shoreRandom = mulberry32(433);
  const stones = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), cap, 1200);
  const pebble = new T.Object3D();
  for (let i = 0; i < stones.count; i++) {
    const z = z0 + 18 + shoreRandom() * (z1 - z0 - 20),
      section = channelAt(z);
    const s = shoreRandom() < 0.5 ? -1 : 1,
      distance = shoreRandom() ** 2 * 15 - 1;
    const x = section.center + s * (section.half + distance);
    const size = 0.05 + shoreRandom() ** 3 * (distance > 5 ? 1.75 : 0.86);
    pebble.position.set(x - r.x, reachHeight(x, z) - size * 0.24, z - r.z);
    pebble.scale.set(size * 1.32, size * 0.78, size * 1.45);
    pebble.rotation.set(shoreRandom() * 0.41, shoreRandom() * 6, shoreRandom() * 0.55);
    pebble.updateMatrix();
    stones.setMatrixAt(i, pebble.matrix);
    stones.setColorAt(i, tint.setRGB(0.95, 0.69, 0.49).multiplyScalar(0.44 + shoreRandom() * 0.66));
  }
  stones.receiveShadow = true;
  group.add(stones);
  return {
    ready: Promise.all(pending).then(() => undefined),
    dispose() {
      gravel.dispose();
      textures.forEach((t) => t.dispose());
    },
  };
}
