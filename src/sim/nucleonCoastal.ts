/**
 * nucleonCoastal.ts — Teluk Pesisir Barat-Selatan, Superyacht 70 m Berfisika Apung & Pulau Tropis Pribadi.
 *
 * Fitur Craftsmanship:
 *   • Permukaan laut 100% seamless tileable (`oceanWaterTex` + `oceanWaveBumpTex`) tanpa garis ubin.
 *   • Integrasi fisika apung Archimedes (spring-damper 4-titik terhadap fungsi gelombang laut `waveY`) pada Superyacht 70 m.
 *   • Pulau Tropis Pribadi `(-705, -935)`: 22 pohon kelapa tropis berpelepah melengkung 3-segmen menjuntai + gugus kelapa,
 *     batu karang pesisir, semak tropis, vila paviliun mewah beratap kayu cedar berkasau & pagar kaca, kolam infinity + daybed,
 *     tangga batu menuju dermaga berlampu & perahu cabin cruiser tertambat.
 */
import * as THREE from 'three';
import { barkTex, leafTex, concreteTex, paintTex, steelTex, glassTex, texMat } from './vehicles/textures';
import {
  oceanWaterTex,
  oceanWaveBumpTex,
  travertineWallTex,
  cedarWoodSlatTex,
  infinityPoolWaterTex,
  curtainWallTex,
  nwTexMat,
} from './nucleonTextures';
import { buildBillionaireYacht } from './vehicles/nucleonVehicles';
import type { CityBuildCtx } from './nucleonCity';

export const ISLAND_POS = { x: -705, z: -935, deckY: 4.8 } as const;
export const YACHT_BASE_POS = { x: -495, z: -875, waterY: -0.75, yaw: 0.36 } as const;
export const SEA_LEVEL_Y = -0.75;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Modifikasi ketinggian medan di teluk pesisir (`x ∈ [-1160, -320], z ∈ [-1240, -620]`) & Pulau Tropis Pribadi. */
export function coastalGroundHeight(x: number, z: number, baseH: number): number {
  if (x > -280 || x < -1180 || z > -600 || z < -1280) return baseH;

  const mBay =
    smooth(-1160, -1040, x) *
    (1 - smooth(-420, -320, x)) *
    smooth(-1240, -1120, z) *
    (1 - smooth(-720, -620, z));

  if (mBay <= 0.001) return baseH;

  let h = lerp(baseH, -6.2, mBay);

  const dx = x - ISLAND_POS.x;
  const dz = z - ISLAND_POS.z;
  const ang = Math.atan2(dz, dx);
  const organicR = 92 + 12 * Math.sin(ang * 3 + 0.6) + 7 * Math.cos(ang * 5 - 1.1);
  const d = Math.hypot(dx, dz);

  if (d < organicR + 24) {
    const mound = 1 - smooth(organicR * 0.42, organicR + 22, d);
    const islandTop = ISLAND_POS.deckY + 2.4 * Math.max(0, 1 - d / 56);
    h = Math.max(h, lerp(-6.2, islandTop, mound));

    if (d < 28) h = lerp(h, ISLAND_POS.deckY, 1 - smooth(15, 28, d));
    const dKnoll = Math.hypot(dx + 34, dz - 26);
    if (dKnoll < 40) h = Math.max(h, lerp(h, 13.8, 1 - smooth(6, 40, dKnoll)));
  }
  return h;
}

/** Tinggi permukaan gelombang laut analitik pada titik dunia `(x, z)` di waktu `t` (dipakai fisika apung kapal). */
function waveSurfaceY(x: number, z: number, t: number): number {
  return (
    SEA_LEVEL_Y +
    0.22 * Math.sin(x * 0.032 + z * 0.018 + t * 1.25) +
    0.14 * Math.cos(x * 0.021 - z * 0.037 + t * 0.92) +
    0.07 * Math.sin((x + z) * 0.055 - t * 1.75)
  );
}

export interface CoastalRuntimeRefs {
  update: (t: number) => void;
}

function addBox(
  g: THREE.Object3D,
  m: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
  rx = 0,
  rz = 0
) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z);
  me.rotation.set(rx, ry, rz);
  me.castShadow = true;
  me.receiveShadow = true;
  g.add(me);
  return me;
}

function addCyl(
  g: THREE.Object3D,
  m: THREE.Material,
  rt: number,
  rb: number,
  h: number,
  x: number,
  y: number,
  z: number,
  seg = 12
) {
  const me = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  me.position.set(x, y, z);
  me.castShadow = true;
  me.receiveShadow = true;
  g.add(me);
  return me;
}

/** Pohon kelapa tropis pahatan: batang melengkung 6-ruas + gugus kelapa + 10 pelepah lengkung menjuntai 3-segmen. */
function addTropicalPalmTree(
  g: THREE.Group,
  trunkMat: THREE.Material,
  frondMat: THREE.Material,
  coconutMat: THREE.Material,
  x: number,
  y: number,
  z: number,
  leanYaw: number,
  scale = 1
) {
  const tree = new THREE.Group();
  tree.position.set(x, y - 0.18, z);
  tree.rotation.y = leanYaw;
  g.add(tree);

  let curY = 0;
  let curZ = 0;
  const segs = 6;
  const hSeg = 1.55 * scale;
  for (let i = 0; i < segs; i++) {
    const rBot = (0.34 - i * 0.032) * scale;
    const rTop = (0.3 - i * 0.03) * scale;
    const tilt = 0.07 + i * 0.055;
    curY += Math.cos(tilt) * hSeg * 0.5;
    curZ += Math.sin(tilt) * hSeg * 0.5;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, hSeg * 1.06, 10), trunkMat);
    seg.position.set(0, curY, curZ);
    seg.rotation.x = tilt;
    seg.castShadow = true;
    tree.add(seg);
    curY += Math.cos(tilt) * hSeg * 0.5;
    curZ += Math.sin(tilt) * hSeg * 0.5;
  }

  // Gugus buah kelapa di pangkal mahkota
  for (let c = 0; c < 4; c++) {
    const ca = (c / 4) * Math.PI * 2 + 0.4;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.22 * scale, 10, 8), coconutMat);
    nut.position.set(Math.sin(ca) * 0.28 * scale, curY - 0.18 * scale, curZ + Math.cos(ca) * 0.28 * scale);
    tree.add(nut);
  }

  // 10 pelepah melengkung 3-segmen menjuntai anggun (2 tingkat mahkota)
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + (i % 2) * 0.12;
    const isUpper = i % 2 === 0;
    const fGrp = new THREE.Group();
    fGrp.position.set(0, curY + (isUpper ? 0.12 : -0.05) * scale, curZ);
    fGrp.rotation.y = a;
    tree.add(fGrp);

    // Segmen 1 (naik melengkung keluar) → Segmen 2 (mendatar lebar) → Segmen 3 (ujung meruncing menjuntai ke bawah)
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.9 * scale, 0.07 * scale, 1.85 * scale), frondMat);
    s1.position.set(0, 0.35 * scale, 0.85 * scale);
    s1.rotation.x = isUpper ? -0.32 : -0.1;
    s1.castShadow = true;
    fGrp.add(s1);

    const s2 = new THREE.Mesh(new THREE.BoxGeometry(1.15 * scale, 0.06 * scale, 2.0 * scale), frondMat);
    s2.position.set(0, (isUpper ? 0.45 : 0.12) * scale, 2.55 * scale);
    s2.rotation.x = isUpper ? 0.18 : 0.35;
    s2.castShadow = true;
    fGrp.add(s2);

    const s3 = new THREE.Mesh(new THREE.BoxGeometry(0.68 * scale, 0.05 * scale, 1.75 * scale), frondMat);
    s3.position.set(0, (isUpper ? -0.15 : -0.68) * scale, 4.15 * scale);
    s3.rotation.x = isUpper ? 0.65 : 0.82;
    s3.castShadow = true;
    fGrp.add(s3);
  }
}

/** Perahu speed-cruiser mewah 14 m tertambat di dermaga pulau pribadi. */
function buildMooredCruiser(teakMat: THREE.Material, glassMat: THREE.Material): THREE.Group {
  const whiteMat = texMat(paintTex(0xf8fafc, 0.08, 'cruiser_w'), { rough: 0.22, metal: 0.3 });
  const navyMat = texMat(paintTex(0x0f2942, 0.06, 'cruiser_n'), { rough: 0.28, metal: 0.35 });
  const creamMat = texMat(paintTex(0xf3ece0, 0.05, 'cruiser_c'), { rough: 0.82, metal: 0 });
  const chromeMat = texMat(steelTex(false), { rough: 0.2, metal: 0.85 });

  const boat = new THREE.Group();
  const hull = new THREE.Shape();
  hull.moveTo(-1.85, -6.2);
  hull.lineTo(1.85, -6.2);
  hull.lineTo(1.95, 1.2);
  hull.quadraticCurveTo(1.2, 5.2, 0, 7.2);
  hull.quadraticCurveTo(-1.2, 5.2, -1.95, 1.2);
  hull.closePath();
  const hGeo = new THREE.ExtrudeGeometry(hull, { depth: 1.45, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12 });
  hGeo.rotateX(Math.PI / 2);
  const hMesh = new THREE.Mesh(hGeo, whiteMat);
  hMesh.position.y = 1.2;
  hMesh.castShadow = true;
  boat.add(hMesh);

  addBox(boat, navyMat, 3.92, 0.35, 10.5, 0, 0.35, -0.8);
  addBox(boat, teakMat, 3.4, 0.12, 11.4, 0, 1.26, -0.4);
  addBox(boat, whiteMat, 2.7, 1.05, 5.2, 0, 1.75, 0.2);
  addBox(boat, glassMat, 2.78, 0.58, 2.4, 0, 2.15, 1.4, 0, -0.4);
  addBox(boat, whiteMat, 2.8, 0.16, 4.4, 0, 2.75, -0.6);
  addBox(boat, creamMat, 2.8, 0.45, 2.2, 0, 1.55, -4.4);
  addBox(boat, chromeMat, 0.08, 1.1, 0.12, -1.35, 2.2, -1.2, 0, -0.35);
  addBox(boat, chromeMat, 0.08, 1.1, 0.12, 1.35, 2.2, -1.2, 0, -0.35);
  return boat;
}

export function buildNucleonCoastal(ctx: CityBuildCtx): CoastalRuntimeRefs {
  if (!ctx.group) {
    return { update: () => {} };
  }
  const g = ctx.group;

  // 1. Bidang Laut Pesisir 100% Seamless Tileable (y = -0.75 m)
  const oceanTex = oceanWaterTex().clone();
  oceanTex.repeat.set(16, 14);
  oceanTex.needsUpdate = true;
  const waveBump = oceanWaveBumpTex().clone();
  waveBump.repeat.set(18, 16);
  waveBump.needsUpdate = true;

  const oceanMat = new THREE.MeshStandardMaterial({
    map: oceanTex,
    bumpMap: waveBump,
    bumpScale: 0.55,
    roughness: 0.12,
    metalness: 0.42,
    envMapIntensity: 1.45,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(860, 680), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(-725, SEA_LEVEL_Y, -935);
  ocean.receiveShadow = true;
  ocean.userData.noMerge = true;
  g.add(ocean);

  // 2. Material Pulau Pribadi Bertekstur Penuh
  const teakMat = nwTexMat(cedarWoodSlatTex(), { rough: 0.72, metal: 0.04, repeat: [6, 3] });
  const travMat = nwTexMat(travertineWallTex(77), { rough: 0.76, metal: 0.04, repeat: [3, 2] });
  const glassMat = nwTexMat(curtainWallTex(4, 77), { rough: 0.08, metal: 0.55, repeat: [2, 1] });
  const railGlassMat = texMat(glassTex(), { rough: 0.08, metal: 0.35 });
  railGlassMat.transparent = true;
  railGlassMat.opacity = 0.45;
  const poolMat = nwTexMat(infinityPoolWaterTex(), { rough: 0.08, metal: 0.15, emissive: 0x0c4a6e, emissiveIntensity: 0.25 });
  const trunkMat = texMat(barkTex(), { rough: 0.92, metal: 0, repeat: [1, 3] });
  const frondMat = texMat(leafTex(), { rough: 0.68, metal: 0, color: 0x2f7a32, repeat: [2, 2] });
  const bushMat = texMat(leafTex(), { rough: 0.78, metal: 0, color: 0x3b6e2c, repeat: [2, 2] });
  const coconutMat = texMat(barkTex(), { rough: 0.85, metal: 0, color: 0x5c3a21 });
  const rockMat = texMat(concreteTex(), { rough: 0.95, metal: 0.04, color: 0x857f74, repeat: [2, 2] });
  const creamMat = texMat(paintTex(0xf5efe4, 0.06, 'isl_cream'), { rough: 0.84, metal: 0 });
  const steelMat = texMat(steelTex(true), { rough: 0.38, metal: 0.7 });
  const lanternGlow = texMat(paintTex(0xfef08a, 0.04, 'isl_lamp'), { rough: 0.2, metal: 0.1 });
  lanternGlow.emissive.setHex(0xf59e0b);
  lanternGlow.emissiveIntensity = 0.65;

  // 3. Dermaga Kayu Jati Tunggal + Lampu Pilar + Tangga Batu ke Vila + Perahu Cabin Cruiser Tertambat
  const pierY = 0.65;
  addBox(g, teakMat, 52, 0.36, 4.8, -598, pierY, ISLAND_POS.z);
  addBox(g, travMat, 12, 1.9, 8.0, -628, pierY - 0.15, ISLAND_POS.z);
  for (let px = -622; px <= -574; px += 6) {
    for (const pz of [ISLAND_POS.z - 2.15, ISLAND_POS.z + 2.15]) {
      addCyl(g, trunkMat, 0.24, 0.28, 4.4, px, pierY - 1.5, pz, 10);
      addCyl(g, teakMat, 0.26, 0.26, 1.05, px, pierY + 0.62, pz, 10);
      addBox(g, lanternGlow, 0.22, 0.24, 0.22, px, pierY + 1.24, pz);
    }
  }
  // Tangga batu travertine berundak dari pangkal dermaga naik ke teras paviliun vila
  for (let st = 0; st < 14; st++) {
    const sx = -634 - st * 3.1;
    const sy = ctx.groundAt(sx, ISLAND_POS.z) + 0.12;
    addBox(g, travMat, 3.4, 0.35, 5.2, sx, sy, ISLAND_POS.z);
  }
  // Perahu speed-cruiser 14 m tertambat di sisi selatan dermaga
  const cruiser = buildMooredCruiser(teakMat, glassMat);
  cruiser.position.set(-586, SEA_LEVEL_Y + 0.02, ISLAND_POS.z - 5.8);
  cruiser.rotation.y = Math.PI * 0.5;
  cruiser.userData.noMerge = true;
  g.add(cruiser);

  // 4. Paviliun Vila Pulau Tropis Mewah (Atap Pelana Kayu Cedar Berkasau, Pagar Kaca, Kolam Infinity, Pergola & Daybed)
  const vx = ISLAND_POS.x - 4;
  const vz = ISLAND_POS.z;
  const vy = ISLAND_POS.deckY;
  // Plinth travertine bertingkat & dek kayu jati luas
  addBox(g, travMat, 38, 1.8, 30, vx + 2, vy - 0.7, vz);
  addBox(g, teakMat, 36, 0.26, 28, vx + 2, vy + 0.26, vz);
  // Pagar kaca tanpa bingkai di tepi dek laut
  addBox(g, railGlassMat, 0.12, 1.1, 27, vx + 19.6, vy + 0.9, vz);
  addBox(g, railGlassMat, 35, 1.1, 0.12, vx + 2, vy + 0.9, vz + 13.8);
  addBox(g, railGlassMat, 35, 1.1, 0.12, vx + 2, vy + 0.9, vz - 13.8);

  // Sayap utama paviliun + sayap tamu samping membentuk huruf L arsitektural
  addBox(g, travMat, 15, 4.4, 18, vx - 5, vy + 2.45, vz - 1);
  addBox(g, glassMat, 0.35, 3.8, 16, vx + 2.6, vy + 2.3, vz - 1);
  addBox(g, travMat, 12, 3.8, 10, vx + 1, vy + 2.15, vz + 9.5);
  addBox(g, glassMat, 10, 3.2, 0.35, vx + 1, vy + 2.0, vz + 4.4);
  // Kolom baja gelap & atap kayu cedar miring menjorok lebar berkasau
  for (const cz of [vz - 10, vz - 3, vz + 4, vz + 11]) {
    addCyl(g, steelMat, 0.18, 0.18, 4.4, vx + 5.2, vy + 2.45, cz, 10);
  }
  addBox(g, teakMat, 22, 0.42, 23, vx - 3, vy + 4.95, vz - 1, 0, 0, -0.09);
  addBox(g, teakMat, 16, 0.36, 13, vx + 1, vy + 4.35, vz + 9.5, 0, 0.08, 0);
  // Pergola bilah kayu di atas lounge teras
  for (let pz = -8; pz <= 2; pz += 1.4) {
    addBox(g, teakMat, 6.5, 0.16, 0.24, vx + 6.5, vy + 4.5, vz + pz);
  }
  // Kolam renang infinity tepi laut + 3 kursi daybed + payung teras
  addBox(g, travMat, 11, 1.0, 15, vx + 13.2, vy + 0.25, vz - 2);
  addBox(g, poolMat, 9.6, 1.04, 13.6, vx + 13.2, vy + 0.28, vz - 2);
  for (const lz of [vz - 6.5, vz - 2.0, vz + 2.5]) {
    addBox(g, teakMat, 2.2, 0.32, 1.1, vx + 6.4, vy + 0.52, lz);
    addBox(g, creamMat, 2.1, 0.18, 1.0, vx + 6.4, vy + 0.74, lz);
  }
  addCyl(g, steelMat, 0.06, 0.06, 3.0, vx + 6.4, vy + 1.8, vz - 4.2, 8);
  const islUmb = new THREE.Mesh(new THREE.ConeGeometry(2.6, 0.65, 8), creamMat);
  islUmb.position.set(vx + 6.4, vy + 3.4, vz - 4.2);
  islUmb.castShadow = true;
  g.add(islUmb);

  // 5. 22 Pohon Kelapa Tropis Melengkung 3-Segmen, Semak Tropis, & Batu Karang Pesisir
  const palmCoords: Array<[number, number, number, number]> = [
    [-644, -906, 0.4, 1.12], [-650, -962, 2.3, 1.18], [-668, -878, 1.1, 1.25], [-666, -988, -1.2, 1.08],
    [-690, -866, 0.8, 1.22], [-692, -996, -2.0, 1.15], [-725, -876, 1.7, 1.3], [-742, -902, 2.6, 1.35],
    [-754, -944, -2.5, 1.25], [-738, -978, -1.7, 1.2], [-714, -990, -0.8, 1.12], [-634, -920, 0.25, 1.02],
    [-635, -950, 1.6, 1.02], [-738, -915, 2.1, 1.4], [-748, -928, -2.9, 1.32], [-726, -962, -2.1, 1.24],
    [-686, -974, -1.4, 1.15], [-680, -890, 0.9, 1.15], [-654, -892, 0.65, 1.06], [-658, -976, -1.5, 1.1],
    [-712, -884, 1.35, 1.22], [-734, -952, -2.4, 1.28],
  ];
  for (const [px, pz, yaw, sc] of palmCoords) {
    const py = ctx.groundAt(px, pz);
    addTropicalPalmTree(g, trunkMat, frondMat, coconutMat, px, py, pz, yaw, sc);
  }
  // Semak tropis & batu karang alami di tepi pantai pulau
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const rad = i % 2 === 0 ? 74 + (i % 3) * 8 : 56 + (i % 4) * 5;
    const rx = ISLAND_POS.x + Math.cos(a) * rad;
    const rz = ISLAND_POS.z + Math.sin(a) * rad;
    if (Math.abs(rz - ISLAND_POS.z) < 10 && rx > ISLAND_POS.x + 40) continue;
    const ry = ctx.groundAt(rx, rz);
    if (i % 2 === 0) {
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.set(rx, ry + 0.4, rz);
      rock.scale.set(2.4 + (i % 3), 1.3 + (i % 2) * 0.6, 2.1 + (i % 2));
      rock.rotation.set(i * 0.4, i * 0.9, i * 0.2);
      rock.castShadow = true;
      rock.receiveShadow = true;
      g.add(rock);
    } else {
      const bush = new THREE.Mesh(rockGeo, bushMat);
      bush.position.set(rx, ry + 0.9, rz);
      bush.scale.set(2.6, 1.5, 2.4);
      bush.castShadow = true;
      g.add(bush);
    }
  }

  // 6. Superyacht Mewah 70 Meter dengan Integrasi Fisika Apung Archimedes (Pre-Simulasi 68 dtk @ 30 Hz!)
  const yacht = buildBillionaireYacht();
  yacht.root.userData.noMerge = true;
  g.add(yacht.root);

  interface YachtPose {
    x: number;
    y: number;
    z: number;
    pitch: number;
    roll: number;
  }
  const YACHT_HZ = 30;
  const yachtSnaps: YachtPose[] = [];
  const dirX = Math.sin(YACHT_BASE_POS.yaw);
  const dirZ = Math.cos(YACHT_BASE_POS.yaw);
  const rgtX = Math.cos(YACHT_BASE_POS.yaw);
  const rgtZ = -Math.sin(YACHT_BASE_POS.yaw);

  // Integrasi pegas-redaman apung 4-titik (Haluan, Buritan, Kiri, Kanan) + gaya dorong propeler vs drag air
  let yx = YACHT_BASE_POS.x;
  let yz = YACHT_BASE_POS.z;
  let spd = 2.6;
  let heave = SEA_LEVEL_Y;
  let vHeave = 0;
  let pitch = 0;
  let vPitch = 0;
  let roll = 0;
  let vRoll = 0;
  const subDt = 1 / 60;

  for (let f = 0; f <= 68 * YACHT_HZ; f++) {
    yachtSnaps.push({ x: yx, y: heave, z: yz, pitch, roll });
    for (let s = 0; s < 2; s++) {
      const t = (f + s * 0.5) / YACHT_HZ;
      // Gaya dorong mesin vs hambatan hidrodinamik (kuadrat kecepatan)
      const thrust = 4.2;
      const drag = 0.58 * spd * spd;
      spd += (thrust - drag) * subDt;
      yx += dirX * spd * subDt;
      yz += dirZ * spd * subDt;

      // 4 probe permukaan gelombang Archimedes (Bow, Stern, Port, Starboard)
      const wBow = waveSurfaceY(yx + dirX * 26, yz + dirZ * 26, t);
      const wStern = waveSurfaceY(yx - dirX * 26, yz - dirZ * 26, t);
      const wPort = waveSurfaceY(yx + rgtX * 5.8, yz + rgtZ * 5.8, t);
      const wStbd = waveSurfaceY(yx - rgtX * 5.8, yz - rgtZ * 5.8, t);
      const targetY = (wBow + wStern + wPort + wStbd) * 0.25;
      const targetPitch = Math.atan2(wBow - wStern, 52) * 1.15;
      const targetRoll = Math.atan2(wPort - wStbd, 11.6) * 0.95;

      // Hukum Hooke apung + redaman air laut
      vHeave += ((targetY - heave) * 9.5 - vHeave * 3.8) * subDt;
      heave += vHeave * subDt;
      vPitch += ((targetPitch - pitch) * 7.5 - vPitch * 3.4) * subDt;
      pitch += vPitch * subDt;
      vRoll += ((targetRoll - roll) * 8.0 - vRoll * 3.2) * subDt;
      roll += vRoll * subDt;
    }
  }

  const update = (t: number) => {
    oceanTex.offset.set(t * 0.011, t * 0.007);
    waveBump.offset.set(t * 0.016, -t * 0.01);
    const f = Math.max(0, Math.min(yachtSnaps.length - 1, t * YACHT_HZ));
    const i0 = Math.floor(f);
    const i1 = Math.min(yachtSnaps.length - 1, i0 + 1);
    const u = f - i0;
    const a = yachtSnaps[i0];
    const b = yachtSnaps[i1];
    yacht.root.position.set(lerp(a.x, b.x, u), lerp(a.y, b.y, u), lerp(a.z, b.z, u));
    yacht.root.rotation.set(lerp(a.pitch, b.pitch, u), YACHT_BASE_POS.yaw, lerp(a.roll, b.roll, u));
    yacht.radar.rotation.y = t * 2.4;
    // Perahu cabin cruiser ikut berayun pelan mengikuti gelombang dermaga
    cruiser.position.y = waveSurfaceY(-586, ISLAND_POS.z - 5.8, t) + 0.04;
    cruiser.rotation.z = Math.sin(t * 1.4) * 0.025;
  };

  return { update };
}
