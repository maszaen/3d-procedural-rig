/**
 * nucleonCity.ts — Metropolis Sisi Kiri (64 Gedung Unik Lintas 11 Arketipe),
 * Mansion Mewah di Gunung Crestwood, Showroom Nucleon X-1, SPBU, EV Hub, Bengkel,
 * Fasilitas Limbah Dry-Cask, dan Kompleks PLTN + Jaringan SUTET.
 *
 * Seluruh mesh memakai tekstur prosedural (`nucleonTextures.ts` / `vehicles/textures.ts`)
 * dan mendaftarkan fisik `Terrain` (`addBox`/`addStairs`/`addSolid`) serta `StaticCollider` kendaraan.
 */
import * as THREE from 'three';
import {
  concreteTex,
  paintTex,
  steelTex,
  glassTex,
  leafTex,
  barkTex,
  tankPanelTex,
  corrugatedTex,
  rubberTex,
  texMat,
} from './vehicles/textures';
import {
  curtainWallTex,
  curtainWallBump,
  precastRibConcreteTex,
  facadeBumpTex,
  urbanBrickFacadeTex,
  neoclassicalStoneTex,
  metallicPanelTex,
  roofGravelMembraneTex,
  helipadRoofTex,
  copperDomeTex,
  travertineWallTex,
  cedarWoodSlatTex,
  infinityPoolWaterTex,
  solarPanelGridTex,
  workshopEpoxyFloorTex,
  sidewalkTileTex,
  granitePlazaTex,
  paverBumpTex,
  spbuTotemTex,
  evTotemTex,
  spbuFasciaTex,
  fuelPumpScreenTex,
  evChargerScreenTex,
  nwTexMat,
} from './nucleonTextures';
import {
  buildNucleonShowroomStage,
  type ShowroomController,
} from './nucleonShowroomProps';
import {
  buildBillionaireGT,
  buildElectricFastback,
  buildGasolineSedan,
  buildLuxurySUV,
  buildHighwaySemiTruck,
} from './vehicles/nucleonVehicles';
import { VehicleRider } from './vehicles/riderAnim';
import { StickmanView } from './view';
import { FaceRig } from './face';
import type { Rig } from './rig';
import { solveTwoBone } from './mathx';
import { createWorldPose, rebuildDerivedJoints } from './worldPose';
import { CAST } from '../studio/cast';
import { Wardrobe } from '../studio/models';
import type { Terrain } from './terrain';
import type { StaticCollider } from './vehicles/vehiclePhysics';

export const MANSION_POS = { x: 265, z: -350, y: 42.0 } as const;
export const CITY_NS_X = [65, 155, 245, 345, 445, 545, 645] as const;
export const CITY_EW_Z = [-60, 60, 180, 300, 420, 540, 660, 780, 900] as const;

export interface CityBuildCtx {
  group: THREE.Group | null;
  terrain: Terrain | null;
  colliders: StaticCollider[];
  walkables?: THREE.Object3D[];
  groundAt: (x: number, z: number) => number;
}

interface CityMats {
  curtain: THREE.MeshStandardMaterial[];
  precast: THREE.MeshStandardMaterial[];
  brick: THREE.MeshStandardMaterial[];
  neoclassic: THREE.MeshStandardMaterial[];
  metallic: THREE.MeshStandardMaterial[];
  roofGrav: THREE.MeshStandardMaterial;
  helipad: THREE.MeshStandardMaterial;
  copperDome: THREE.MeshStandardMaterial;
  travertine: THREE.MeshStandardMaterial;
  cedar: THREE.MeshStandardMaterial;
  poolWater: THREE.MeshStandardMaterial;
  solar: THREE.MeshStandardMaterial;
  epoxyBlue: THREE.MeshStandardMaterial;
  epoxyAmber: THREE.MeshStandardMaterial;
  sidewalk: THREE.MeshStandardMaterial;
  plaza: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  glassClear: THREE.MeshStandardMaterial;
  glassGreenLead: THREE.MeshStandardMaterial;
  redPaint: THREE.MeshStandardMaterial;
  tealPaint: THREE.MeshStandardMaterial;
  amberPaint: THREE.MeshStandardMaterial;
  whitePaint: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  leafA: THREE.MeshStandardMaterial;
  leafB: THREE.MeshStandardMaterial;
  tankWhite: THREE.MeshStandardMaterial;
  shed: THREE.MeshStandardMaterial;
}

function makeCityMats(): CityMats {
  const cb = curtainWallBump();
  const fb = facadeBumpTex();
  const pb = paverBumpTex();
  const glassClear = texMat(glassTex(), { rough: 0.08, metal: 0.55 });
  glassClear.transparent = true;
  glassClear.opacity = 0.36;
  glassClear.depthWrite = false;
  const glassGreenLead = texMat(glassTex(), { rough: 0.08, metal: 0.45, color: 0x34d399 });
  glassGreenLead.transparent = true;
  glassGreenLead.opacity = 0.48;

  return {
    curtain: Array.from({ length: 8 }, (_, i) =>
      nwTexMat(curtainWallTex(i, 100 + i), { rough: 0.18, metal: 0.65, bump: cb, bumpScale: 0.35 })
    ),
    precast: [0xcbc6bc, 0xb8b3aa, 0xa8a6a1, 0xd4cfc4].map((h, i) =>
      nwTexMat(precastRibConcreteTex(h, 200 + i), { rough: 0.72, metal: 0.12, bump: fb, bumpScale: 0.45 })
    ),
    brick: [0x924a38, 0x7b4a3a, 0xa46c4a, 0x6f5a4f].map((h, i) =>
      nwTexMat(urbanBrickFacadeTex(h, 300 + i), { rough: 0.86, metal: 0.04, bump: fb, bumpScale: 0.35 })
    ),
    neoclassic: [0xdcd5c5, 0xcec5b4].map((h, i) =>
      nwTexMat(neoclassicalStoneTex(h, 400 + i), { rough: 0.78, metal: 0.06, bump: fb, bumpScale: 0.35 })
    ),
    metallic: [0x8b95a0, 0x64707d, 0xa59a89, 0x526373].map((h, i) =>
      nwTexMat(metallicPanelTex(h, 500 + i), { rough: 0.34, metal: 0.62, bump: cb, bumpScale: 0.25 })
    ),
    roofGrav: nwTexMat(roofGravelMembraneTex(600), { rough: 0.92, metal: 0.05, repeat: [2, 2] }),
    helipad: nwTexMat(helipadRoofTex(), { rough: 0.84, metal: 0.08 }),
    copperDome: nwTexMat(copperDomeTex(), { rough: 0.45, metal: 0.52 }),
    travertine: nwTexMat(travertineWallTex(710), { rough: 0.68, metal: 0.06, repeat: [2, 2] }),
    cedar: nwTexMat(cedarWoodSlatTex(), { rough: 0.72, metal: 0.05, repeat: [2, 2] }),
    poolWater: nwTexMat(infinityPoolWaterTex(), { rough: 0.12, metal: 0.22, repeat: [2, 2] }),
    solar: nwTexMat(solarPanelGridTex(), { rough: 0.2, metal: 0.55, repeat: [3, 2] }),
    epoxyBlue: nwTexMat(workshopEpoxyFloorTex(0x0284c7), { rough: 0.26, metal: 0.2, repeat: [3, 3] }),
    epoxyAmber: nwTexMat(workshopEpoxyFloorTex(0xd97706), { rough: 0.26, metal: 0.2, repeat: [3, 3] }),
    sidewalk: nwTexMat(sidewalkTileTex(11), { rough: 0.86, metal: 0.04, bump: pb, bumpScale: 0.35, repeat: [8, 8] }),
    plaza: nwTexMat(granitePlazaTex(0xc8c0b4, 21), { rough: 0.76, metal: 0.06, bump: pb, bumpScale: 0.25, repeat: [6, 6] }),
    concrete: texMat(concreteTex(), { rough: 0.88, metal: 0.04 }),
    steel: texMat(steelTex(false), { rough: 0.38, metal: 0.68 }),
    steelDark: texMat(steelTex(true), { rough: 0.48, metal: 0.62 }),
    glassClear,
    glassGreenLead,
    redPaint: texMat(paintTex(0xb91c1c, 0.1, 'cRed'), { rough: 0.42, metal: 0.3 }),
    tealPaint: texMat(paintTex(0x0f766e, 0.1, 'cTeal'), { rough: 0.42, metal: 0.3 }),
    amberPaint: texMat(paintTex(0xd97706, 0.12, 'cAmb'), { rough: 0.45, metal: 0.28 }),
    whitePaint: texMat(paintTex(0xeef2f6, 0.08, 'cWht'), { rough: 0.4, metal: 0.2 }),
    bark: texMat(barkTex(), { rough: 0.94, metal: 0 }),
    leafA: texMat(leafTex(), { rough: 0.88, metal: 0, color: 0x3e7430 }),
    leafB: texMat(leafTex(), { rough: 0.86, metal: 0, color: 0x528a3d }),
    tankWhite: texMat(tankPanelTex(), { rough: 0.42, metal: 0.38, color: 0xe2e8f0 }),
    shed: texMat(corrugatedTex(0xd4dce3), { rough: 0.52, metal: 0.36 }),
  };
}

/** Mengatur pengulangan UV sebanding ukuran fisik bangunan agar pola jendela konsisten dan tajam. */
function scaleWorldUV(geo: THREE.BufferGeometry, w: number, h: number, d: number, tileMeters = 18) {
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nrm.getX(i));
    const ny = Math.abs(nrm.getY(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (ny > 0.6) {
      uv.setXY(i, (x + w * 0.5) / tileMeters, (z + d * 0.5) / tileMeters);
    } else if (nx > 0.5) {
      uv.setXY(i, (z + d * 0.5) / tileMeters, (y + h * 0.5) / tileMeters);
    } else {
      uv.setXY(i, (x + w * 0.5) / tileMeters, (y + h * 0.5) / tileMeters);
    }
  }
  uv.needsUpdate = true;
}

function addTiledBox(
  group: THREE.Group,
  mat: THREE.Material | THREE.Material[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
  rx = 0,
  tileMeters = 18
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  scaleWorldUV(geo, w, h, d, tileMeters);
  const me = new THREE.Mesh(geo, mat);
  me.position.set(x, y, z);
  me.rotation.set(rx, ry, 0);
  me.castShadow = true;
  me.receiveShadow = true;
  group.add(me);
  return me;
}

function addCyl(
  group: THREE.Group,
  mat: THREE.Material | THREE.Material[],
  rBot: number,
  rTop: number,
  h: number,
  x: number,
  y: number,
  z: number,
  seg = 24,
  sx = 1,
  sz = 1,
  ry = 0
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, seg);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const circ = Math.max(1, Math.PI * (rBot + rTop));
  const repU = Math.max(1, Math.round(circ / 16));
  const repV = Math.max(1, h / 18);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repU, uv.getY(i) * repV);
  uv.needsUpdate = true;
  const me = new THREE.Mesh(geo, mat);
  me.position.set(x, y, z);
  me.scale.set(sx, 1, sz);
  me.rotation.y = ry;
  me.castShadow = true;
  me.receiveShadow = true;
  group.add(me);
  return me;
}

function registerBoxPhysics(
  ctx: CityBuildCtx,
  cx: number,
  cz: number,
  w: number,
  d: number,
  y0: number,
  y1: number,
  yaw = 0
) {
  ctx.terrain?.addSolid(cx, cz, w, d, yaw, y1, undefined, y0, y1);
  ctx.colliders.push({ kind: 'box', cx, cz, hx: w * 0.5, hz: d * 0.5, yaw, y0, y1 });
}

function registerWalkableSlab(
  ctx: CityBuildCtx,
  mat: THREE.Material,
  cx: number,
  cz: number,
  w: number,
  d: number,
  topY: number,
  thickness = 0.25,
  yaw = 0
) {
  ctx.terrain?.addBox(cx, cz, w, d, topY, yaw, 'deck');
  if (ctx.group) {
    const me = addTiledBox(ctx.group, mat, w, thickness, d, cx, topY - thickness * 0.5, cz, yaw, 0, 8);
    ctx.walkables?.push(me);
  }
}

export function placeCityTree(ctx: CityBuildCtx, M: CityMats, x: number, z: number, scale = 1, pine = false) {
  const gy = ctx.groundAt(x, z);
  ctx.terrain?.addSolid(x, z, 0.7 * scale, 0.7 * scale, 0, 0, undefined, gy, gy + 4 * scale);
  ctx.colliders.push({ kind: 'cyl', cx: x, cz: z, r: 0.4 * scale, y0: gy, y1: gy + 4 * scale });
  if (!ctx.group) return;
  const g = ctx.group;
  addCyl(g, M.bark, 0.26 * scale, 0.16 * scale, 2.8 * scale, x, gy + 1.4 * scale, z, 8);
  const leafM = (Math.abs(Math.round(x + z)) % 2 === 0) ? M.leafA : M.leafB;
  if (pine) {
    for (let k = 0; k < 3; k++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry((2.1 - k * 0.45) * scale, (3.2 - k * 0.4) * scale, 9),
        leafM
      );
      cone.position.set(x, gy + (2.9 + k * 1.65) * scale, z);
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);
    }
  } else {
    for (const [ox, oy, oz, rr] of [
      [0, 3.8, 0, 1.85],
      [0.8, 3.3, 0.5, 1.3],
      [-0.75, 3.4, -0.4, 1.25],
    ] as const) {
      const sp = new THREE.Mesh(new THREE.IcosahedronGeometry(rr * scale, 1), leafM);
      sp.position.set(x + ox * scale, gy + oy * scale, z + oz * scale);
      sp.castShadow = true;
      sp.receiveShadow = true;
      g.add(sp);
    }
  }
}

/* ═══════════════════════ 11 Arketipe Gedung Unik (Zero Plain Boxes) ═══════════════════════ */

function buildUniqueTower(
  ctx: CityBuildCtx,
  M: CityMats,
  archetype: number,
  cx: number,
  cz: number,
  w: number,
  d: number,
  H: number,
  seed: number
) {
  const gy = ctx.groundAt(cx, cz);
  const wallMat = M.curtain[seed % M.curtain.length];
  const frameMat = M.metallic[seed % M.metallic.length];
  const stoneMat = M.precast[seed % M.precast.length];
  const brickMat = M.brick[seed % M.brick.length];
  const neoMat = M.neoclassic[seed % M.neoclassic.length];
  const g = ctx.group;

  const arch = ((archetype % 10) + 10) % 10;

  if (arch === 0) {
    // 1. Wedding-Cake Setback Art-Deco Spire Supertall
    registerBoxPhysics(ctx, cx, cz, w, d, gy, gy + H);
    if (!g) return;
    const tiers = [
      [1.0, 0.24, stoneMat],
      [0.8, 0.34, wallMat],
      [0.6, 0.24, wallMat],
      [0.4, 0.14, frameMat],
    ] as const;
    let curY = gy;
    for (const [sc, frac, mat] of tiers) {
      const th = H * frac;
      const tw = w * sc;
      const td = d * sc;
      addTiledBox(g, [mat, mat, M.roofGrav, M.roofGrav, mat, mat], tw, th, td, cx, curY + th * 0.5, cz);
      // Pilar rusuk sudut luar
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addTiledBox(g, frameMat, 1.3, th + 0.8, 1.3, cx + sx * (tw * 0.48), curY + th * 0.5, cz + sz * (td * 0.48));
        }
      }
      curY += th;
    }
    // Mahkota & Menara Antena Puncak
    addCyl(g, frameMat, w * 0.14, w * 0.04, H * 0.12, cx, curY + H * 0.06, cz, 8);
    addCyl(g, M.steel, 0.45, 0.12, H * 0.16, cx, curY + H * 0.18, cz, 8);
  } else if (arch === 1) {
    // 2. Cylindrical & Elliptical Fluted Glass Skyscraper dengan cincin surya + helipad miring
    const rx = w * 0.46;
    const rz = d * 0.46;
    registerBoxPhysics(ctx, cx, cz, rx * 2, rz * 2, gy, gy + H);
    if (!g) return;
    // Podium dasar
    addTiledBox(g, stoneMat, w, 10, d, cx, gy + 5, cz);
    const shaftH = H - 10;
    addCyl(g, [wallMat, M.helipad, M.roofGrav], rx, rx * 0.94, shaftH, cx, gy + 10 + shaftH * 0.5, cz, 32, 1, rz / rx);
    // Cincin sabuk aluminium horizontal setiap 16 m
    for (let y = gy + 24; y < gy + H - 6; y += 18) {
      addCyl(g, frameMat, rx * 1.03, rx * 1.03, 1.2, cx, y, cz, 32, 1, rz / rx);
    }
  } else if (arch === 2) {
    // 3. Helical Twisted Stepped Tower (12 tingkat berotasi bertahap)
    registerBoxPhysics(ctx, cx, cz, w * 0.9, d * 0.9, gy, gy + H);
    if (!g) return;
    const steps = 11;
    const sh = H / steps;
    for (let i = 0; i < steps; i++) {
      const k = 1 - i * 0.024;
      const yaw = i * 0.085 * (seed % 2 === 0 ? 1 : -1);
      addTiledBox(
        g,
        [wallMat, wallMat, M.roofGrav, M.roofGrav, wallMat, wallMat],
        w * k,
        sh - 0.3,
        d * k,
        cx,
        gy + i * sh + sh * 0.5,
        cz,
        yaw
      );
      addTiledBox(g, frameMat, w * k + 0.6, 0.45, d * k + 0.6, cx, gy + (i + 1) * sh - 0.25, cz, yaw);
    }
  } else if (arch === 3) {
    // 4. Twin Skybridge Towers pada Podium Atrium Bersama
    registerBoxPhysics(ctx, cx, cz, w, d, gy, gy + H);
    if (!g) return;
    const podH = 14;
    addTiledBox(g, [stoneMat, stoneMat, M.roofGrav, M.roofGrav, stoneMat, stoneMat], w, podH, d, cx, gy + podH * 0.5, cz);
    const tw = w * 0.38;
    const td = d * 0.78;
    const off = w * 0.28;
    const tH = H - podH;
    for (const sx of [-1, 1]) {
      addTiledBox(g, [wallMat, wallMat, M.helipad, M.roofGrav, wallMat, wallMat], tw, tH, td, cx + sx * off, gy + podH + tH * 0.5, cz);
      addTiledBox(g, frameMat, tw * 0.6, 5, td * 0.6, cx + sx * off, gy + H + 2.5, cz);
    }
    // Jembatan langit (Skybridge 2 lantai) pada ketinggian 62%
    const brY = gy + podH + tH * 0.62;
    addTiledBox(g, frameMat, w * 0.52, 6.4, td * 0.42, cx, brY, cz);
    addTiledBox(g, wallMat, w * 0.5, 5.2, td * 0.44, cx, brY, cz);
  } else if (arch === 4) {
    // 5. Tapered Diagrid Exoskeleton Megatower
    registerBoxPhysics(ctx, cx, cz, w * 0.92, d * 0.92, gy, gy + H);
    if (!g) return;
    const segs = 6;
    const sh = H / segs;
    for (let i = 0; i < segs; i++) {
      const k = 1 - i * 0.06;
      const bw = w * k;
      const bd = d * k;
      const y0 = gy + i * sh;
      addTiledBox(g, [wallMat, wallMat, M.roofGrav, M.roofGrav, wallMat, wallMat], bw, sh, bd, cx, y0 + sh * 0.5, cz);
      // Diagrid X-bracing baja di muka depan & belakang
      for (const sz of [-1, 1]) {
        const zf = cz + sz * (bd * 0.5 + 0.35);
        for (const diag of [-1, 1]) {
          const a = new THREE.Vector3(cx - bw * 0.45, y0, zf);
          const b = new THREE.Vector3(cx + bw * 0.45, y0 + sh, zf);
          if (diag < 0) [a.x, b.x] = [b.x, a.x];
          const mid = a.clone().add(b).multiplyScalar(0.5);
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, a.distanceTo(b), 8), frameMat);
          bar.position.copy(mid);
          bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
          bar.castShadow = true;
          g.add(bar);
        }
      }
    }
  } else if (arch === 5) {
    // 6. Cantilevered Sky-Block Tower (blok atas menjorok keluar + penyangga diagonal)
    registerBoxPhysics(ctx, cx, cz, w, d, gy, gy + H);
    if (!g) return;
    addTiledBox(g, stoneMat, w, 12, d, cx, gy + 6, cz);
    const coreH = H * 0.52;
    addTiledBox(g, wallMat, w * 0.58, coreH, d * 0.7, cx - w * 0.14, gy + 12 + coreH * 0.5, cz);
    const topH = H - 12 - coreH;
    addTiledBox(
      g,
      [frameMat, frameMat, M.helipad, M.roofGrav, wallMat, wallMat],
      w * 0.96,
      topH,
      d * 0.84,
      cx + w * 0.08,
      gy + 12 + coreH + topH * 0.5,
      cz
    );
    // Strut baja penopang kantilever
    for (const sz of [-d * 0.25, d * 0.25]) {
      const a = new THREE.Vector3(cx + w * 0.12, gy + 12 + coreH - 12, cz + sz);
      const b = new THREE.Vector3(cx + w * 0.48, gy + 12 + coreH, cz + sz);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, a.distanceTo(b), 10), M.steelDark);
      strut.position.copy(a.clone().add(b).multiplyScalar(0.5));
      strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      strut.castShadow = true;
      g.add(strut);
    }
  } else if (arch === 6) {
    // 7. Tapered 4-Faceted Glass Obelisk / Shard Tower
    registerBoxPhysics(ctx, cx, cz, w * 0.85, d * 0.85, gy, gy + H);
    if (!g) return;
    const frustum = new THREE.CylinderGeometry(w * 0.22, w * 0.56, H, 4);
    const uv = frustum.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * (H / 18));
    uv.needsUpdate = true;
    const shard = new THREE.Mesh(frustum, wallMat);
    shard.position.set(cx, gy + H * 0.5, cz);
    shard.rotation.y = Math.PI * 0.25;
    shard.castShadow = true;
    shard.receiveShadow = true;
    g.add(shard);
    // Sirip asimetris puncak
    addTiledBox(g, frameMat, w * 0.12, H * 0.26, d * 0.34, cx + w * 0.14, gy + H * 0.94, cz);
    addCyl(g, M.steel, 0.35, 0.08, 18, cx, gy + H + 9, cz, 8);
  } else if (arch === 7) {
    // 8. Neo-Classical Domed Civic Landmark & Rotunda
    const civicH = Math.min(48, Math.max(28, H * 0.45));
    registerBoxPhysics(ctx, cx, cz, w, d, gy, gy + civicH);
    if (!g) return;
    // Alas tangga depan menghadap jalan (-x)
    addTiledBox(g, neoMat, w + 4, 2.2, d + 4, cx, gy + 1.1, cz);
    addTiledBox(g, neoMat, w * 0.94, civicH * 0.58, d * 0.86, cx, gy + 2.2 + civicH * 0.29, cz);
    // 8 Pilar Klasik di muka
    for (let k = -3; k <= 3; k++) {
      addCyl(g, neoMat, 0.68, 0.58, civicH * 0.56, cx - w * 0.49, gy + 2.2 + civicH * 0.28, cz + k * (d * 0.1), 14);
    }
    // Drum & Kubah Tembaga Patina
    const drumY = gy + 2.2 + civicH * 0.58;
    addCyl(g, neoMat, w * 0.32, w * 0.3, 8, cx, drumY + 4, cz, 24);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.3, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), M.copperDome);
    dome.position.set(cx, drumY + 8, cz);
    dome.castShadow = true;
    g.add(dome);
    addCyl(g, M.copperDome, 1.4, 0.5, 6, cx, drumY + 8 + w * 0.3 + 2, cz, 12);
  } else if (arch === 8) {
    // 9. Stepped U-Shaped Courtyard & Balcony Hotel/Apartment
    const resH = Math.min(56, Math.max(28, H * 0.55));
    registerBoxPhysics(ctx, cx, cz, w, d, gy, gy + resH);
    if (!g) return;
    // Sayap belakang + 2 sayap samping membentuk pelataran dalam + balkon tiap lantai
    addTiledBox(g, [stoneMat, stoneMat, M.roofGrav, M.roofGrav, stoneMat, stoneMat], w * 0.42, resH, d * 0.92, cx + w * 0.24, gy + resH * 0.5, cz);
    for (const sz of [-1, 1]) {
      addTiledBox(g, [brickMat, brickMat, M.roofGrav, M.roofGrav, brickMat, brickMat], w * 0.54, resH * 0.72, d * 0.28, cx - w * 0.18, gy + resH * 0.36, cz + sz * (d * 0.32));
    }
    for (let y = gy + 7; y < gy + resH * 0.7; y += 6) {
      addTiledBox(g, M.cedar, w * 0.52, 0.35, d * 0.36, cx - w * 0.2, y, cz);
    }
    addTiledBox(g, M.cedar, w * 0.38, 1.2, d * 0.6, cx + w * 0.24, gy + resH + 0.6, cz);
  } else {
    // 10. Chamfered Corner-Turret Masonry Emporium & Commercial Block
    const comH = Math.min(38, Math.max(18, H * 0.4));
    registerBoxPhysics(ctx, cx, cz, w, d, gy, gy + comH);
    if (!g) return;
    addTiledBox(g, [brickMat, brickMat, M.roofGrav, M.roofGrav, brickMat, brickMat], w * 0.88, comH, d * 0.86, cx, gy + comH * 0.5, cz);
    // Menara sudut berkubah runcing
    const tx = cx - w * 0.44;
    const tz = cz - d * 0.43;
    addCyl(g, neoMat, 4.4, 4.4, comH + 5, tx, gy + (comH + 5) * 0.5, tz, 18);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(4.8, 7.5, 18), M.copperDome);
    cap.position.set(tx, gy + comH + 8.75, tz);
    cap.castShadow = true;
    g.add(cap);
    // Kanopi pertokoan lantai dasar & unit HVAC atap
    addTiledBox(g, frameMat, w * 0.94, 0.45, d * 0.92, cx, gy + 4.4, cz);
    addTiledBox(g, M.shed, 5.5, 2.8, 4.2, cx + w * 0.18, gy + comH + 1.4, cz + d * 0.12);
    addCyl(g, M.cedar, 1.8, 1.8, 3.2, cx - w * 0.12, gy + comH + 3.2, cz + d * 0.22, 14);
  }
}

/* ═══════════════════════ Kompleks Cerita Khusus (Showroom, SPBU, EV, Bengkel, Nuclear Service, PLTN) ═══════════════════════ */

function buildNucleonShowroom(ctx: CityBuildCtx, M: CityMats, cx: number, cz: number): ShowroomController | null {
  const gy = ctx.groundAt(cx, cz);
  registerWalkableSlab(ctx, M.plaza, cx, cz, 56, 78, gy + 0.25, 0.3);
  // Dinding inti belakang padat (bagian depan kaca & pintu geser terbuka menghadap jalan -x)
  registerBoxPhysics(ctx, cx + 16, cz, 14, 58, gy, gy + 12);
  if (!ctx.group) return null;
  return buildNucleonShowroomStage(ctx.group, cx, cz, gy + 0.25);
}

/** Buat figur warga berdiri mengisi bensin dengan tangan memegang nozel ke titik pompa mobil. */
function placeStandingPumpPerson(
  g: THREE.Group,
  lookId: string,
  x: number,
  y: number,
  z: number,
  headingRad: number,
  nozzleWorld: THREE.Vector3
) {
  const look = CAST.find((c) => c.id === lookId) ?? CAST[0];
  const view = new StickmanView();
  const wardrobe = new Wardrobe(look, view);
  const wp = createWorldPose();
  const rig = {
    face: new FaceRig(),
    pose: {
      pelvis: new THREE.Vector3(),
      neckBase: new THREE.Vector3(),
      torsoQ: new THREE.Quaternion(),
      soleAnkle: [new THREE.Vector3(), new THREE.Vector3()] as [THREE.Vector3, THREE.Vector3],
      soleToe: [new THREE.Vector3(), new THREE.Vector3()] as [THREE.Vector3, THREE.Vector3],
    },
  } as unknown as Rig;

  wp.pelvis.set(x, y + 0.94, z);
  wp.torsoQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), headingRad);
  wp.headQ.copy(wp.torsoQ);
  const fwd = new THREE.Vector3(Math.sin(headingRad), 0, Math.cos(headingRad));
  const side = new THREE.Vector3(Math.cos(headingRad), 0, -Math.sin(headingRad));
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? 1 : -1;
    wp.ankle[i].set(x + side.x * s * 0.11, y + 0.048, z + side.z * s * 0.11);
    wp.toe[i].copy(wp.ankle[i]).addScaledVector(fwd, 0.16);
    wp.knee[i].set(x + side.x * s * 0.11 + fwd.x * 0.05, y + 0.49, z + side.z * s * 0.11 + fwd.z * 0.05);
  }
  rebuildDerivedJoints(wp);
  wp.hand[0].set(x + side.x * 0.21, y + 0.92, z + side.z * 0.21);
  wp.elbow[0].set(x + side.x * 0.22 - fwd.x * 0.04, y + 1.15, z + side.z * 0.22 - fwd.z * 0.04);
  const poleR = new THREE.Vector3(-side.x * 0.5, -0.5, -fwd.z * 0.3).normalize();
  solveTwoBone(wp.shoulder[1], nozzleWorld, 0.3, 0.28, poleR, wp.elbow[1], wp.hand[1]);
  rebuildDerivedJoints(wp);

  view.applyWorldPose(wp, rig);
  rig.pose.pelvis.copy(wp.pelvis);
  rig.pose.neckBase.copy(wp.neckBase);
  rig.pose.torsoQ.copy(wp.torsoQ);
  for (let i = 0; i < 2; i++) {
    rig.pose.soleAnkle[i].copy(wp.soleAnkle[i]);
    rig.pose.soleToe[i].copy(wp.soleToe[i]);
  }
  wardrobe.update(rig);
  g.add(view.group);
}

/** Buat pengemudi duduk menunggu di kursi kabin kendaraan (EV Charging). */
function placeSeatedDriverInCar(
  g: THREE.Group,
  lookId: string,
  car: { root: THREE.Group; access: import('./vehicles/vehicleModels').VehicleAccess }
) {
  car.root.updateMatrixWorld(true);
  const look = CAST.find((c) => c.id === lookId) ?? CAST[0];
  const view = new StickmanView();
  const wardrobe = new Wardrobe(look, view);
  const rider = new VehicleRider();
  const wp = createWorldPose();
  const rig = {
    face: new FaceRig(),
    pose: {
      pelvis: new THREE.Vector3(),
      neckBase: new THREE.Vector3(),
      torsoQ: new THREE.Quaternion(),
      soleAnkle: [new THREE.Vector3(), new THREE.Vector3()] as [THREE.Vector3, THREE.Vector3],
      soleToe: [new THREE.Vector3(), new THREE.Vector3()] as [THREE.Vector3, THREE.Vector3],
    },
  } as unknown as Rig;

  rider.seatNow('ev_wait', car.access);
  rider.pose(wp);
  view.applyWorldPose(wp, rig);
  rig.pose.pelvis.copy(wp.pelvis);
  rig.pose.neckBase.copy(wp.neckBase);
  rig.pose.torsoQ.copy(wp.torsoQ);
  for (let i = 0; i < 2; i++) {
    rig.pose.soleAnkle[i].copy(wp.soleAnkle[i]);
    rig.pose.soleToe[i].copy(wp.soleToe[i]);
  }
  wardrobe.update(rig);
  g.add(view.group);
}

/** Buat kabel/selang 3D melengkung bertekstur karet dari pompa ke lubang pengisian kendaraan. */
function addDrapedHose(g: THREE.Group, mat: THREE.Material, p0: THREE.Vector3, p1: THREE.Vector3, sagY: number, radius: number) {
  const mid = p0.clone().lerp(p1, 0.5);
  mid.y = sagY;
  const curve = new THREE.CatmullRomCurve3([p0, mid, p1]);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, radius, 8, false), mat);
  mesh.castShadow = true;
  g.add(mesh);
}

function buildGasStation(ctx: CityBuildCtx, M: CityMats, cx: number, cz: number, faceSign: 1 | -1, tagPrefix = 'CITY') {
  const gy = ctx.groundAt(cx, cz);
  registerWalkableSlab(ctx, M.concrete, cx, cz, 44, 46, gy + 0.14, 0.2);
  registerBoxPhysics(ctx, cx + faceSign * 14, cz, 12, 24, gy, gy + 5.2);
  for (const pz of [-10, 0, 10]) registerBoxPhysics(ctx, cx - faceSign * 4, cz + pz, 2.2, 4.4, gy, gy + 2.6);
  if (!ctx.group) return;
  const g = ctx.group;
  const y0 = gy + 0.14;
  const hoseMat = texMat(rubberTex(), { rough: 0.9, metal: 0.04 });
  const spbuTotemMat = nwTexMat(spbuTotemTex(), { rough: 0.3, metal: 0.15, emissive: 0x331111, emissiveIntensity: 0.25 });
  const fasciaMat = nwTexMat(spbuFasciaTex(), { rough: 0.28, metal: 0.12, emissive: 0x450a0a, emissiveIntensity: 0.25 });
  const pumpScreenMat = nwTexMat(fuelPumpScreenTex(), { rough: 0.22, metal: 0.1, emissive: 0x1e293b, emissiveIntensity: 0.5 });
  const ceilingLightMat = texMat(paintTex(0xf8fafc, 0.02, 'spbu_led'), { rough: 0.2, metal: 0.1 });
  ceilingLightMat.emissive.setHex(0xffffff);
  ceilingLightMat.emissiveIntensity = 0.7;

  // Kanopi SPBU berpita fascia merek `METRO ENERGY · SPBU 24 JAM` & lampu LED plafon
  addTiledBox(g, M.redPaint, 24, 1.15, 34, cx - faceSign * 4, y0 + 5.65, cz);
  addTiledBox(g, M.whitePaint, 23.4, 0.5, 33.4, cx - faceSign * 4, y0 + 4.92, cz);
  // Pita fascia grafis di kedua sisi samping & depan-belakang kanopi
  for (const sx of [-1, 1]) {
    const fSide = new THREE.Mesh(new THREE.PlaneGeometry(33.6, 1.05), fasciaMat);
    fSide.position.set(cx - faceSign * 4 + sx * 12.06, y0 + 5.65, cz);
    fSide.rotation.y = sx * Math.PI * 0.5;
    g.add(fSide);
  }
  for (const sz of [-1, 1]) {
    const fEnd = new THREE.Mesh(new THREE.PlaneGeometry(23.6, 1.05), fasciaMat);
    fEnd.position.set(cx - faceSign * 4, y0 + 5.65, cz + sz * 17.06);
    fEnd.rotation.y = sz < 0 ? Math.PI : 0;
    g.add(fEnd);
  }
  for (const px of [cx - faceSign * 12, cx + faceSign * 4]) {
    for (const pz of [cz - 10, cz + 10]) {
      addCyl(g, M.whitePaint, 0.36, 0.36, 4.9, px, y0 + 2.45, pz, 14);
      addCyl(g, M.redPaint, 0.42, 0.42, 0.75, px, y0 + 0.38, pz, 14);
    }
  }
  // Lampu LED recessed di plafon kanopi
  for (const lx of [-10, -4, 2]) {
    for (const lz of [-11, -3.5, 3.5, 11]) {
      addTiledBox(g, ceilingLightMat, 1.4, 0.08, 1.4, cx - faceSign * lx, y0 + 4.64, cz + lz);
    }
  }

  // Minimarket SPBU berfasad kaca dengan pintu ganda, pita atap merah, & rak barang di dalam
  addTiledBox(g, M.precast[0], 11, 4.8, 22, cx + faceSign * 14, y0 + 2.4, cz);
  addTiledBox(g, M.redPaint, 11.4, 0.75, 22.4, cx + faceSign * 14, y0 + 4.7, cz);
  addTiledBox(g, M.glassClear, 0.2, 3.1, 16, cx + faceSign * 8.4, y0 + 1.65, cz);
  addTiledBox(g, M.steelDark, 0.25, 2.4, 2.8, cx + faceSign * 8.35, y0 + 1.25, cz);
  for (const sz of [-5.5, 5.5]) addTiledBox(g, M.amberPaint, 1.2, 1.8, 4.2, cx + faceSign * 10.6, y0 + 1.0, cz + sz);

  // Tugu harga SPBU di tepi akses jalan raya
  const tx = cx - faceSign * 26;
  const tz = cz - 14;
  addTiledBox(g, M.steelDark, 0.5, 6.4, 0.5, tx, y0 + 3.2, tz);
  const totemFace = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.2, 0.45), spbuTotemMat);
  totemFace.position.set(tx, y0 + 4.2, tz);
  totemFace.rotation.y = faceSign < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
  totemFace.castShadow = true;
  g.add(totemFace);

  // Pulau pompa BBM berdetail tinggi (plinth beton, 4 bollard kuning pengaman, dispenser layar LCD + sarung nozel + lengkung selang)
  for (const pz of [-10, 0, 10]) {
    const ix = cx - faceSign * 4;
    addTiledBox(g, M.concrete, 2.3, 0.24, 5.2, ix, y0 + 0.12, cz + pz);
    // Bollard pengaman baja kuning di kedua ujung pulau pompa
    for (const bz of [-2.4, 2.4]) {
      for (const bxOff of [-0.65, 0.65]) addCyl(g, M.amberPaint, 0.08, 0.08, 0.92, ix + bxOff, y0 + 0.58, cz + pz + bz, 10);
    }
    for (const oz of [-1.2, 1.2]) {
      const dz = cz + pz + oz;
      // Rangka luar dispenser merah-baja + panel layar LCD harga/liter dua sisi + ceruk sarung nozel
      addTiledBox(g, M.steelDark, 0.96, 0.35, 0.72, ix, y0 + 0.42, dz);
      addTiledBox(g, M.whitePaint, 0.88, 1.25, 0.62, ix, y0 + 1.22, dz);
      addTiledBox(g, M.redPaint, 1.02, 0.36, 0.74, ix, y0 + 2.02, dz);
      for (const sx of [-1, 1]) {
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), pumpScreenMat);
        scr.position.set(ix + sx * 0.45, y0 + 1.4, dz);
        scr.rotation.y = sx * Math.PI * 0.5;
        g.add(scr);
        addTiledBox(g, M.steelDark, 0.08, 0.52, 0.48, ix + sx * 0.44, y0 + 0.84, dz);
      }
      // Pilar lengkung gantungan selang atas
      addCyl(g, M.steel, 0.035, 0.035, 2.25, ix, y0 + 1.25, dz + 0.36, 8);
    }
  }

  // Truk tangki BBM & antrean 3 mobil bensin beserta pengemudi memegang selang nozel
  const tanker = buildHighwaySemiTruck('tanker', 0xb91c1c, `${tagPrefix}-FUEL`);
  tanker.root.position.set(cx - faceSign * 11, y0, cz + 4);
  g.add(tanker.root);

  const gs1 = buildGasolineSedan(0x1d4ed8, `${tagPrefix}-SPBU-CAR1`);
  gs1.root.position.set(cx - faceSign * 1.35, y0, cz - 10);
  g.add(gs1.root);
  const noz1 = new THREE.Vector3(cx - faceSign * 2.35, y0 + 0.92, cz - 11.1);
  addDrapedHose(g, hoseMat, new THREE.Vector3(cx - faceSign * 3.55, y0 + 1.85, cz - 11.2), noz1, y0 + 0.58, 0.028);
  placeStandingPumpPerson(g, 'nw_civ_a', cx - faceSign * 2.7, y0, cz - 11.6, faceSign < 0 ? 0.3 : -0.3, noz1);

  const gsSuv = buildLuxurySUV(0x475569, `${tagPrefix}-SPBU-SUV`);
  gsSuv.root.position.set(cx - faceSign * 1.35, y0, cz + 0.5);
  g.add(gsSuv.root);
  const noz2 = new THREE.Vector3(cx - faceSign * 2.45, y0 + 0.98, cz - 0.8);
  addDrapedHose(g, hoseMat, new THREE.Vector3(cx - faceSign * 3.55, y0 + 1.85, cz - 1.2), noz2, y0 + 0.58, 0.028);
  placeStandingPumpPerson(g, 'nw_civ_b', cx - faceSign * 2.8, y0, cz - 1.3, faceSign < 0 ? 0.2 : -0.2, noz2);

  const gsQueue = buildGasolineSedan(0x991b1b, `${tagPrefix}-SPBU-QUEUE`);
  gsQueue.root.position.set(cx - faceSign * 1.2, y0, cz - 16.8);
  g.add(gsQueue.root);
}

function buildEvPlaza(ctx: CityBuildCtx, M: CityMats, cx: number, cz: number, faceSign: 1 | -1, tagPrefix = 'CITY') {
  const gy = ctx.groundAt(cx, cz);
  registerWalkableSlab(ctx, M.epoxyBlue, cx, cz, 44, 34, gy + 0.14, 0.2);
  registerBoxPhysics(ctx, cx + faceSign * 15, cz, 8, 12, gy, gy + 4.0);
  if (!ctx.group) return;
  const g = ctx.group;
  const y0 = gy + 0.14;
  const cableMat = texMat(rubberTex(), { rough: 0.82, metal: 0.08 });
  const evTotemMat = nwTexMat(evTotemTex(), { rough: 0.28, metal: 0.2, emissive: 0x0c3455, emissiveIntensity: 0.35 });
  const evScrMat = nwTexMat(evChargerScreenTex(), { rough: 0.18, metal: 0.1, emissive: 0x0ea5e9, emissiveIntensity: 0.55 });
  const cyanLedMat = texMat(paintTex(0x38bdf8, 0.02, 'ev_led'), { rough: 0.2, metal: 0.1 });
  cyanLedMat.emissive.setHex(0x38bdf8);
  cyanLedMat.emissiveIntensity = 1.2;

  // Kanopi panel surya bertiang miring arsitektural + 6 unit Supercharger 350 kW berlayar progres + wheel-stops & marka bay
  for (const bayZ of [-9, 0, 9]) {
    addTiledBox(g, M.steelDark, 0.42, 4.4, 0.42, cx - faceSign * 3, y0 + 2.2, cz + bayZ);
    // Balok diagonal penyangga kanopi surya
    addTiledBox(g, M.steel, 9.5, 0.22, 0.24, cx - faceSign * 3, y0 + 4.2, cz + bayZ);
    addTiledBox(g, M.solar, 14.5, 0.22, 7.6, cx - faceSign * 3, y0 + 4.45, cz + bayZ, 0, 0.14);
    // Marka bay parkir EV bercahaya cyan + wheel-stop beton
    addTiledBox(g, M.tealPaint, 6.6, 0.02, 0.14, cx - 2.6, y0 + 0.02, cz + bayZ - 1.5);
    addTiledBox(g, M.tealPaint, 6.6, 0.02, 0.14, cx - 2.6, y0 + 0.02, cz + bayZ + 2.5);
    addTiledBox(g, M.concrete, 0.28, 0.16, 2.2, cx + 0.4, y0 + 0.08, cz + bayZ + 0.5);

    for (const ox of [-5.5, 1.5]) {
      const chX = cx + ox;
      const chZ = cz + bayZ - 1.5;
      // Stasiun Supercharger 350 kW modern: plinth baja, kolom putih-grafit, LED status cyan vertikal, layar 68% 34 MENIT, lengan kabel atas
      addTiledBox(g, M.steelDark, 0.95, 0.24, 0.7, chX, y0 + 0.12, chZ);
      addTiledBox(g, M.whitePaint, 0.82, 2.35, 0.52, chX, y0 + 1.32, chZ);
      addTiledBox(g, M.steelDark, 0.62, 1.95, 0.55, chX, y0 + 1.32, chZ);
      addTiledBox(g, cyanLedMat, 0.06, 2.15, 0.57, chX + 0.36, y0 + 1.34, chZ);
      addTiledBox(g, cyanLedMat, 0.06, 2.15, 0.57, chX - 0.36, y0 + 1.34, chZ);
      // Layar progres pengisian dua sisi
      for (const sz of [-1, 1]) {
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.68), evScrMat);
        scr.position.set(chX, y0 + 1.52, chZ + sz * 0.285);
        scr.rotation.y = sz < 0 ? Math.PI : 0;
        g.add(scr);
      }
      // Lengan gantungan kabel CCS atas + 2 bollard pengaman
      addTiledBox(g, M.steel, 0.1, 0.1, 0.85, chX, y0 + 2.42, chZ + 0.35);
      for (const bxOff of [-0.58, 0.58]) addCyl(g, M.tealPaint, 0.06, 0.06, 0.78, chX + bxOff, y0 + 0.4, chZ + 0.55, 8);
    }
  }
  // Driver Waiting Lounge berkaca modern dengan pita cyan & kursi tunggu di dalam
  addTiledBox(g, M.precast[1], 8.0, 3.8, 12.5, cx + faceSign * 15, y0 + 1.9, cz);
  addTiledBox(g, M.tealPaint, 8.3, 0.45, 12.8, cx + faceSign * 15, y0 + 3.7, cz);
  addTiledBox(g, M.glassClear, 0.2, 2.8, 9.6, cx + faceSign * 10.9, y0 + 1.5, cz);

  // Tugu papan EV Supercharger Hub 350 kW
  const tx = cx - faceSign * 22;
  const tz = cz - 12;
  addTiledBox(g, M.steelDark, 0.45, 5.8, 0.45, tx, y0 + 2.9, tz);
  const totem = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.8, 0.42), evTotemMat);
  totem.position.set(tx, y0 + 3.9, tz);
  totem.rotation.y = faceSign < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
  totem.castShadow = true;
  g.add(totem);

  // 3 Mobil Listrik terparkir di bay pengisian dengan kabel CCS 350 kW tercolok + pengemudi duduk menunggu di dalam kabin
  const evConfigs: Array<[number, number, number, string]> = [
    [0x0ea5e9, -9, 1.5, `${tagPrefix}-EV-1`],
    [0xe2e8f0, 0, 1.5, `${tagPrefix}-EV-2`],
    [0x10b981, 9, 1.5, `${tagPrefix}-EV-3`],
  ];
  for (const [col, bz, ox, tag] of evConfigs) {
    const ev = buildElectricFastback(col, tag);
    ev.root.position.set(cx - 2.6, y0, cz + bz + 0.5);
    ev.root.rotation.y = Math.PI * 0.5;
    g.add(ev.root);
    addDrapedHose(
      g,
      cableMat,
      new THREE.Vector3(cx + ox, y0 + 2.38, cz + bz - 0.8),
      new THREE.Vector3(cx - 1.0, y0 + 0.88, cz + bz - 0.3),
      y0 + 0.48,
      0.036
    );
    placeSeatedDriverInCar(g, tag.endsWith('-2') ? 'nw_civ_a' : 'nw_civ_b', ev);
  }
}

function buildWorkshopFacility(ctx: CityBuildCtx, M: CityMats, cx: number, cz: number) {
  const gy = ctx.groundAt(cx, cz);
  registerWalkableSlab(ctx, M.epoxyAmber, cx, cz, 56, 62, gy + 0.18, 0.24);
  registerBoxPhysics(ctx, cx + 18, cz, 12, 46, gy, gy + 8);
  if (!ctx.group) return;
  const g = ctx.group;
  const y0 = gy + 0.18;
  addTiledBox(g, M.shed, 32, 8.2, 48, cx + 6, y0 + 4.1, cz);
  addTiledBox(g, M.roofGrav, 34, 0.5, 50, cx + 6, y0 + 8.3, cz);
  // 3 pintu garasi terbuka + lift hidrolik 2-tiang di dalam
  for (const bz of [-14, 0, 14]) {
    addTiledBox(g, M.steelDark, 0.35, 5.2, 8.8, cx - 10, y0 + 2.6, cz + bz);
    for (const sz of [-1.8, 1.8]) addTiledBox(g, M.amberPaint, 0.35, 3.4, 0.35, cx - 2, y0 + 1.7, cz + bz + sz);
  }
}

function buildNuclearDryCaskFacility(ctx: CityBuildCtx, M: CityMats, cx: number, cz: number) {
  const gy = ctx.groundAt(cx, cz);
  registerWalkableSlab(ctx, M.concrete, cx, cz, 68, 76, gy + 0.2, 0.25);
  registerBoxPhysics(ctx, cx + 12, cz - 14, 34, 32, gy, gy + 16);
  if (!ctx.group) return;
  const g = ctx.group;
  const y0 = gy + 0.2;

  // Gedung Hot-Cell berbeton tebal & kaca pelindung timbal hijau
  addTiledBox(g, M.concrete, 34, 15, 32, cx + 12, y0 + 7.5, cz - 14);
  addTiledBox(g, M.roofGrav, 35, 0.6, 33, cx + 12, y0 + 15.2, cz - 14);
  addTiledBox(g, M.glassGreenLead, 0.4, 4.2, 12, cx - 5.1, y0 + 5.5, cz - 14);
  // Kolam pendingin eksternal + 12 tabung penyimpanan Dry-Cask 4 m
  addTiledBox(g, M.steelDark, 24, 1.2, 18, cx - 16, y0 + 0.6, cz - 16);
  addTiledBox(g, M.poolWater, 21, 0.2, 15, cx - 16, y0 + 1.22, cz - 16);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const dx = cx - 18 + c * 11;
      const dz = cz + 10 + r * 10;
      addCyl(g, M.concrete, 2.0, 2.0, 4.4, dx, y0 + 2.2, dz, 20);
      addCyl(g, M.steel, 2.1, 2.1, 0.45, dx, y0 + 4.4, dz, 20);
      registerBoxPhysics(ctx, dx, dz, 4.0, 4.0, gy, gy + 4.6);
    }
  }
  const flatbed = buildHighwaySemiTruck('flatbed', 0x334155, 'CASK-HAUL');
  flatbed.root.position.set(cx - 24, y0, cz + 22);
  g.add(flatbed.root);
}

/* ═══════════════════════ Mansion Mewah di Gunung Crestwood ═══════════════════════ */

function buildHillsideMansion(ctx: CityBuildCtx, M: CityMats) {
  const { x: mx, z: mz, y: my } = MANSION_POS;
  // Pelataran granit datar di atas bukit (terpasang langsung di terrain plateau 42.0 m)
  registerWalkableSlab(ctx, M.plaza, mx, mz, 92, 82, my + 0.25, 0.4);
  registerBoxPhysics(ctx, mx + 8, mz + 6, 34, 42, my, my + 9.2);
  registerBoxPhysics(ctx, mx + 4, mz - 26, 22, 16, my, my + 5.0);
  if (!ctx.group) return;
  const g = ctx.group;
  const y0 = my + 0.25;
  const creamMat = texMat(paintTex(0xf5f0e4, 0.05, 'mansion_cream'), { rough: 0.85, metal: 0 });
  const warmGlow = texMat(paintTex(0xfde68a, 0.03, 'mansion_warm'), { rough: 0.2, metal: 0.1 });
  warmGlow.emissive.setHex(0xf59e0b);
  warmGlow.emissiveIntensity = 0.85;
  const bronzeMat = texMat(paintTex(0x926c3a, 0.06, 'mansion_bronze'), { rough: 0.26, metal: 0.82 });

  // Tembok penahan tebing, gerbang masuk ber-pilar lampu, & pagar kaca tanpa bingkai tepi jurang
  addTiledBox(g, M.travertine, 92, 6.0, 1.4, mx, my - 2.8, mz + 41);
  addTiledBox(g, M.travertine, 92, 6.0, 1.4, mx, my - 2.8, mz - 41);
  addTiledBox(g, M.travertine, 1.6, 3.4, 26, mx - 45, y0 + 1.7, mz + 26);
  addTiledBox(g, M.travertine, 1.6, 3.4, 26, mx - 45, y0 + 1.7, mz - 26);
  addTiledBox(g, M.glassClear, 0.14, 1.25, 36, mx - 44.5, y0 + 0.7, mz + 16);
  addTiledBox(g, M.glassClear, 86, 1.25, 0.14, mx, y0 + 0.7, mz + 40.2);

  // Air mancur bertingkat dengan patung tengah perunggu di halaman masuk
  addCyl(g, M.travertine, 6.0, 6.4, 0.72, mx - 24, y0 + 0.36, mz - 4, 32);
  addCyl(g, M.poolWater, 5.2, 5.2, 0.76, mx - 24, y0 + 0.38, mz - 4, 32);
  addCyl(g, M.travertine, 1.9, 2.2, 1.15, mx - 24, y0 + 1.0, mz - 4, 24);
  addCyl(g, M.poolWater, 1.5, 1.5, 1.2, mx - 24, y0 + 1.02, mz - 4, 24);
  addCyl(g, bronzeMat, 0.28, 0.42, 2.4, mx - 24, y0 + 2.35, mz - 4, 16);

  // Sayap Utama Vila 2 Lantai Malibu-Style (dinding kaca ber-mullion baja gelap + interior ruang tamu hangat terlihat di dalam!)
  // Lantai 1: ruang tamu terbuka berlapis kaca + dinding belakang travertine + sofa & lampu gantung hangat
  addTiledBox(g, M.travertine, 14, 4.6, 40, mx + 15, y0 + 2.3, mz + 4);
  addTiledBox(g, M.travertine, 28, 4.6, 1.6, mx + 8, y0 + 2.3, mz + 24);
  addTiledBox(g, M.travertine, 28, 4.6, 1.6, mx + 8, y0 + 2.3, mz - 16);
  addTiledBox(g, M.glassClear, 0.18, 4.3, 38, mx - 5.8, y0 + 2.2, mz + 4);
  // Mullion kolom arsitektural kokoh + interior ruang tamu hangat & lampu soffit tersembunyi terlihat jelas di balik kaca
  for (let mzOff = -14; mzOff <= 22; mzOff += 6.0) {
    addTiledBox(g, M.travertine, 0.55, 4.55, 0.55, mx - 5.8, y0 + 2.28, mz + mzOff);
  }
  addTiledBox(g, warmGlow, 0.12, 0.14, 38, mx - 6.8, y0 + 4.46, mz + 4);
  addTiledBox(g, warmGlow, 0.3, 3.4, 24, mx + 7.6, y0 + 2.2, mz + 4);
  addTiledBox(g, creamMat, 3.6, 0.9, 9.5, mx + 1.8, y0 + 0.5, mz + 4);
  addTiledBox(g, M.travertine, 2.0, 0.48, 4.6, mx - 1.6, y0 + 0.3, mz + 4);
  for (const lz of [mz - 4, mz + 4, mz + 12]) addCyl(g, warmGlow, 0.5, 0.5, 0.36, mx + 1.0, y0 + 3.65, lz, 14);

  // Pelat lantai 2 kantilever kayu cedar + pergola teras berbilah + balkon berpagar kaca
  addTiledBox(g, M.cedar, 35, 0.65, 46, mx + 6, y0 + 4.86, mz + 4);
  addTiledBox(g, M.steelDark, 35.2, 0.2, 46.2, mx + 6, y0 + 4.48, mz + 4);
  addTiledBox(g, M.glassClear, 0.14, 1.15, 44, mx - 11.2, y0 + 5.7, mz + 4);
  for (let pz = -14; pz <= 20; pz += 1.6) {
    addTiledBox(g, M.cedar, 6.2, 0.18, 0.24, mx - 8.8, y0 + 4.84, mz + pz);
  }

  // Lantai 2 bergeser asimetris dengan pilar travertine, interior hangat & atap kantilever lebar ber-LED soffit
  addTiledBox(g, M.travertine, 14, 4.2, 28, mx + 10, y0 + 7.25, mz + 2);
  addTiledBox(g, M.travertine, 24, 4.2, 1.4, mx + 5, y0 + 7.25, mz + 16);
  addTiledBox(g, M.travertine, 24, 4.2, 1.4, mx + 5, y0 + 7.25, mz - 12);
  addTiledBox(g, warmGlow, 0.25, 3.0, 18, mx + 2.8, y0 + 7.1, mz + 2);
  addTiledBox(g, M.glassClear, 0.18, 3.9, 26.5, mx - 6.8, y0 + 7.15, mz + 2);
  for (let mzOff = -10; mzOff <= 14; mzOff += 6.0) {
    addTiledBox(g, M.travertine, 0.48, 4.2, 0.48, mx - 6.8, y0 + 7.2, mz + mzOff);
  }
  addTiledBox(g, warmGlow, 0.12, 0.14, 30, mx - 8.5, y0 + 9.18, mz + 2);
  addTiledBox(g, M.cedar, 30, 0.65, 35, mx + 3, y0 + 9.6, mz + 2);
  addTiledBox(g, M.steelDark, 30.2, 0.2, 35.2, mx + 3, y0 + 9.22, mz + 2);

  // Kolam Infinity bertingkat dengan tepi kaca limpasan, 4 kursi jemur ergonomis bersandaran miring, meja & sunken firepit
  addTiledBox(g, M.travertine, 18, 1.45, 30, mx - 15, y0 + 0.72, mz + 17);
  addTiledBox(g, M.poolWater, 15.6, 1.48, 27.6, mx - 15, y0 + 0.75, mz + 17);
  addTiledBox(g, M.glassClear, 0.22, 1.5, 27.6, mx - 23.0, y0 + 0.78, mz + 17);
  // Planter box tanaman pagar hijau rapi di sekeliling plaza
  addTiledBox(g, M.travertine, 1.4, 0.85, 34, mx - 42.5, y0 + 0.42, mz + 16);
  addTiledBox(g, M.leafA, 1.1, 0.95, 33, mx - 42.5, y0 + 1.15, mz + 16);
  for (const lz of [mz + 8, mz + 13, mz + 21, mz + 26]) {
    addTiledBox(g, M.cedar, 2.35, 0.26, 1.02, mx - 26.8, y0 + 0.28, lz);
    addTiledBox(g, creamMat, 1.55, 0.16, 0.92, mx - 26.4, y0 + 0.48, lz);
    addTiledBox(g, creamMat, 0.78, 0.16, 0.92, mx - 27.55, y0 + 0.68, lz, 0, 0, -0.52);
  }
  for (const uz of [mz + 10.5, mz + 23.5]) {
    addCyl(g, M.steelDark, 0.06, 0.06, 3.1, mx - 28.4, y0 + 1.55, uz, 8);
    const umb = new THREE.Mesh(new THREE.ConeGeometry(2.6, 0.65, 8), creamMat);
    umb.position.set(mx - 28.4, y0 + 3.2, uz);
    umb.castShadow = true;
    g.add(umb);
  }
  // Sunken firepit lounge bundar dengan perapian menyala di sudut selatan teras
  addCyl(g, M.travertine, 4.4, 4.6, 0.55, mx - 32, y0 + 0.28, mz + 17, 24);
  addCyl(g, M.steelDark, 1.2, 1.3, 0.68, mx - 32, y0 + 0.55, mz + 17, 16);
  addCyl(g, warmGlow, 0.75, 0.75, 0.72, mx - 32, y0 + 0.58, mz + 17, 14);

  // Garasi galeri kaca 3-bay dengan 2 mobil mewah (SUV + Grand Tourer putih mutiara)
  addTiledBox(g, M.travertine, 20, 4.8, 16, mx + 4, y0 + 2.4, mz - 26);
  addTiledBox(g, M.glassClear, 0.2, 4.2, 13.5, mx - 6.1, y0 + 2.2, mz - 26);
  addTiledBox(g, M.cedar, 23, 0.52, 19, mx + 3, y0 + 5.05, mz - 26);
  const suv = buildLuxurySUV(0x0f172a, 'MANSION-SUV');
  suv.root.position.set(mx - 15, y0, mz - 14);
  suv.root.rotation.y = Math.PI * 0.24;
  g.add(suv.root);
  const pearlGt = buildBillionaireGT(0xf1f5f9, 'MANSION-GT');
  pearlGt.root.position.set(mx - 15, y0, mz - 24);
  pearlGt.root.rotation.y = Math.PI * 0.42;
  g.add(pearlGt.root);

  for (const [tx, tz] of [
    [mx - 38, mz + 33], [mx - 38, mz - 33], [mx + 34, mz + 28], [mx + 34, mz - 28],
    [mx + 22, mz + 34], [mx - 32, mz - 24], [mx - 32, mz + 34],
  ]) {
    placeCityTree(ctx, M, tx, tz, 1.45, true);
  }
}

/* ═══════════════════════ Kompleks PLTN Regional + Menara SUTET ═══════════════════════ */

function buildRegionalPowerPlant(ctx: CityBuildCtx, M: CityMats) {
  const cx = -340;
  const cz = 820;
  const gy = ctx.groundAt(cx, cz);
  registerWalkableSlab(ctx, M.concrete, cx, cz, 190, 170, gy + 0.25, 0.4);
  registerBoxPhysics(ctx, cx, cz - 20, 44, 44, gy, gy + 36);
  registerBoxPhysics(ctx, cx + 48, cz - 15, 34, 52, gy, gy + 20);
  if (!ctx.group) return;
  const g = ctx.group;
  const y0 = gy + 0.25;

  // Kubah Reaktor Kontainmen Beton Ganda
  addCyl(g, M.concrete, 21, 21, 24, cx, y0 + 12, cz - 20, 32);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(21, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), M.concrete);
  dome.position.set(cx, y0 + 24, cz - 20);
  dome.castShadow = true;
  g.add(dome);

  // 2 Menara Pendingin Hiperboloid Raksasa (74 m)
  for (const [kx, kz] of [[cx - 56, cz + 28], [cx - 56, cz - 42]] as const) {
    registerBoxPhysics(ctx, kx, kz, 42, 42, gy, gy + 74);
    addCyl(g, M.concrete, 24, 14, 46, kx, y0 + 23, kz, 32);
    addCyl(g, M.concrete, 14, 17, 28, kx, y0 + 60, kz, 32);
  }

  // Gedung Turbin & Gardu Induk SUTET
  addTiledBox(g, M.shed, 34, 19, 54, cx + 48, y0 + 9.5, cz - 15);
  for (let i = 0; i < 4; i++) {
    const px = cx + 68;
    const pz = cz - 55 + i * 32;
    addCyl(g, M.steelDark, 2.2, 0.6, 26, px, y0 + 13, pz, 8);
    addTiledBox(g, M.steel, 12, 0.45, 0.45, px, y0 + 22, pz);
    addTiledBox(g, M.steel, 9, 0.4, 0.4, px, y0 + 17, pz);
  }
}

/* ═══════════════════════ Builder Kota Utama (64 Gedung + Jalan + Taman + Infrastruktur) ═══════════════════════ */

export function buildNucleonCity(ctx: CityBuildCtx): { showroom: ShowroomController | null } {
  const M = makeCityMats();
  let showroom: ShowroomController | null = null;

  // 1. Mansion bukit & PLTN regional
  buildHillsideMansion(ctx, M);
  buildRegionalPowerPlant(ctx, M);

  // 2. Seluruh 48 blok grid metropolis (x ∈ [65..645], z ∈ [-60..900])
  const cols = CITY_NS_X.length - 1; // 6 kolom
  const rows = CITY_EW_Z.length - 1; // 8 baris
  let towerCount = 0;

  for (let c = 0; c < cols; c++) {
    const bx0 = CITY_NS_X[c] + 12;
    const bx1 = CITY_NS_X[c + 1] - 12;
    const bw = bx1 - bx0;
    const cx = (bx0 + bx1) * 0.5;

    for (let r = 0; r < rows; r++) {
      const bz0 = CITY_EW_Z[r] + 12;
      const bz1 = CITY_EW_Z[r + 1] - 12;
      const bd = bz1 - bz0;
      const cz = (bz0 + bz1) * 0.5;
      const gy = ctx.groundAt(cx, cz);

      // Dasar trotoar granit di setiap blok kota (100% bertekstur & walkable)
      registerWalkableSlab(ctx, M.sidewalk, cx, cz, bw, bd, gy + 0.18, 0.25);

      // Blok khusus cerita
      if (c === 0 && r === 2) {
        showroom = buildNucleonShowroom(ctx, M, cx, cz);
        continue;
      }
      if (c === 1 && r === 3) {
        buildGasStation(ctx, M, cx, cz - 18, 1, 'CITY');
        buildEvPlaza(ctx, M, cx, cz + 25, 1, 'CITY');
        continue;
      }
      if (c === 2 && r === 4) {
        buildWorkshopFacility(ctx, M, cx, cz);
        continue;
      }
      if (c === 5 && r === 7) {
        buildNuclearDryCaskFacility(ctx, M, cx, cz);
        continue;
      }

      // Taman kota hijau (2 blok bernapas agar kota terasa hidup seperti GTA)
      if ((c === 2 && r === 2) || (c === 3 && r === 5)) {
        if (ctx.group) {
          addCyl(ctx.group, M.travertine, 7.5, 8.0, 0.8, cx, gy + 0.58, cz, 28);
          addCyl(ctx.group, M.poolWater, 6.8, 6.8, 0.85, cx, gy + 0.6, cz, 28);
        }
        for (const ox of [-18, 0, 18]) {
          for (const oz of [-24, 24]) placeCityTree(ctx, M, cx + ox, cz + oz, 1.35, false);
        }
        continue;
      }

      // Blok kota komersial & pencakar langit PADAT (2–3 bangunan per blok = 120+ gedung unik + lampu jalan + mobil parkir!)
      const seed = c * 31 + r * 17 + 7;
      const distFactor = 1 - Math.min(0.4, Math.hypot(c - 1.8, r - 3.5) * 0.075);
      const baseH = (48 + ((seed * 47) % 132)) * distFactor;

      if (c <= 3 && r <= 6) {
        // Distrik CBD & Gedung Tinggi Padat: 1 menara utama + 1 gedung pendukung mid-rise + podium ritel depan
        const mainH = Math.max(60, baseH);
        const archMain = (c * 3 + r * 2) % 7;
        buildUniqueTower(ctx, M, archMain, cx, cz - bd * 0.22, bw * 0.76, bd * 0.44, mainH, seed);
        towerCount++;

        const archSub = 7 + ((c + r) % 3);
        buildUniqueTower(ctx, M, archSub, cx - bw * 0.14, cz + bd * 0.26, bw * 0.56, bd * 0.36, Math.max(22, mainH * 0.42), seed + 5);
        towerCount++;

        if (ctx.group && (c + r) % 2 === 0) {
          // Bangunan kafe/ruko sudut jalan + halte bus & mobil parkir tepi trotoar
          buildUniqueTower(ctx, M, 8, cx + bw * 0.26, cz + bd * 0.28, bw * 0.28, bd * 0.28, 12 + (seed % 10), seed + 13);
          towerCount++;
        }
      } else {
        const arch = (c + r * 3) % 10;
        buildUniqueTower(ctx, M, arch, cx, cz - bd * 0.14, bw * 0.72, bd * 0.48, Math.max(30, baseH), seed);
        buildUniqueTower(ctx, M, 7 + (seed % 3), cx, cz + bd * 0.28, bw * 0.64, bd * 0.3, Math.max(16, baseH * 0.38), seed + 9);
        towerCount += 2;
      }

      // Pohon tepi jalan kota + lampu penerangan jalan + mobil terparkir di sisi trotoar
      for (const sz of [-bd * 0.44, 0, bd * 0.44]) {
        placeCityTree(ctx, M, cx - bw * 0.44, cz + sz, 1.05, (c + r) % 3 === 0);
      }
      if (ctx.group && c <= 2) {
        const carCol = [0x1e293b, 0x991b1b, 0x2563eb, 0xf1f5f9, 0x0f766e, 0x475569][seed % 6];
        const parked = seed % 3 === 0 ? buildLuxurySUV(carCol, `CP${c}${r}`) : seed % 3 === 1 ? buildElectricFastback(carCol, `CP${c}${r}`) : buildGasolineSedan(carCol, `CP${c}${r}`);
        parked.root.position.set(cx - bw * 0.48 - 1.5, gy + 0.05, cz - 8);
        ctx.group.add(parked.root);
        // Tiang lampu jalan kota di tepi blok
        addCyl(ctx.group, M.steelDark, 0.09, 0.12, 6.4, cx - bw * 0.46, gy + 3.3, cz + 14, 8);
        addTiledBox(ctx.group, M.steel, 1.6, 0.12, 0.14, cx - bw * 0.46 - 0.7, gy + 6.4, cz + 14);
      }
    }
  }

  // 3. Stasiun SPBU & EV Hub tambahan di sisi kanan Jalan Tol (x = -64, z = 165 & z = 245)
  buildGasStation(ctx, M, -64, 165, -1, 'HWY');
  buildEvPlaza(ctx, M, -64, 245, -1, 'HWY');

  // 4. Pengembangan Koridor Komersial Rapat Tepi Tol Timur (x = 42, z = -760..880!):
  //    Ruko, perkantoran kaca, halte bus, lampu jalan, mobil parkir & pepohonan sepanjang koridor tol sehingga kota tampak sangat ramai & hidup!
  for (let bz = -740; bz <= 860; bz += 90) {
    if (Math.abs(bz + 640) < 42 || Math.abs(bz + 515) < 38 || Math.abs(bz - 650) < 38) continue;
    const gy = ctx.groundAt(43, bz);
    if (gy > 5) continue;
    registerWalkableSlab(ctx, M.sidewalk, 43, bz, 28, 76, gy + 0.16, 0.22);
    const seed = Math.abs(Math.round(bz * 0.41)) + 19;
    const hA = bz < -120 ? 12 + (seed % 14) : 18 + (seed % 26);
    const hB = bz < -120 ? 10 + ((seed * 3) % 12) : 14 + ((seed * 3) % 20);
    buildUniqueTower(ctx, M, 7 + (seed % 3), 45, bz - 18, 20, 28, hA, seed);
    buildUniqueTower(ctx, M, (seed + 2) % 10, 45, bz + 18, 20, 28, hB, seed + 7);
    if (ctx.group) {
      for (const tz of [-30, -8, 10, 30]) placeCityTree(ctx, M, 30.5, bz + tz, 1.15, (seed + tz) % 3 === 0);
      // Mobil parkir & halte komuter kaca di depan ruko tepi tol
      const pkTag = `PK_${bz >= 0 ? 'P' : 'M'}${Math.abs(bz)}`;
      const pk = seed % 2 === 0 ? buildGasolineSedan(0x334155, pkTag) : buildElectricFastback(0x0284c7, pkTag);
      pk.root.position.set(33.2, gy + 0.16, bz - 4);
      ctx.group.add(pk.root);
      addTiledBox(ctx.group, M.steelDark, 2.2, 2.7, 5.2, 25.5, gy + 1.5, bz + 16);
      addTiledBox(ctx.group, M.glassClear, 0.14, 2.3, 4.6, 26.4, gy + 1.4, bz + 16);
      // Pejalan kaki komuter di trotoar tepi ruko & halte (siluet manusia berwarna natural)
      for (let pi = 0; pi < 3; pi++) {
        const px = 26.2 + (pi % 2) * 2.2;
        const pz = bz - 18 + pi * 17;
        const shirtMat = pi === 0 ? M.amberPaint : pi === 1 ? M.redPaint : M.tealPaint;
        addCyl(ctx.group, M.steelDark, 0.16, 0.18, 0.85, px, gy + 0.6, pz, 8);
        addCyl(ctx.group, shirtMat, 0.21, 0.19, 0.68, px, gy + 1.25, pz, 8);
        addCyl(ctx.group, M.travertine, 0.15, 0.15, 0.28, px, gy + 1.72, pz, 10);
      }
    }
  }

  // 4B. Kawasan Komersial & Logistik Sisi Barat Tol (x = -56..-125, z = -220..115 & z = 310..620) agar sisi barat tidak kosong melompong
  for (const [wx, wz, ww, wd, wh, arch] of [
    [-64, -175, 28, 34, 18, 7],
    [-112, -175, 32, 36, 22, 8],
    [-68, -110, 26, 30, 16, 9],
    [-115, -108, 30, 32, 24, 7],
    [-64, 42, 30, 38, 20, 8],
    [-114, 42, 32, 38, 28, 9],
    [-66, 360, 28, 34, 22, 7],
    [-116, 360, 32, 36, 30, 8],
    [-66, 485, 30, 36, 26, 9],
    [-116, 485, 34, 38, 34, 7],
    [-66, 610, 30, 34, 24, 8],
    [-118, 610, 32, 36, 32, 9],
  ] as const) {
    const gy = ctx.groundAt(wx, wz);
    registerWalkableSlab(ctx, M.sidewalk, wx, wz, ww + 10, wd + 10, gy + 0.16, 0.22);
    buildUniqueTower(ctx, M, arch, wx, wz, ww, wd, wh, Math.abs(wx + wz));
    if (ctx.group) placeCityTree(ctx, M, wx + ww * 0.5 + 3, wz - wd * 0.4, 1.15, false);
  }

  // 5. Distrik Transisi Kaki Gunung & Pinggiran Selatan Kota (z ∈ [-180..-82], x ∈ [75..520]): apartemen & klaster vila rapat
  const foothillBlocks: Array<[number, number, number, number, number, number]> = [
    [88, -122, 28, 28, 30, 9],
    [124, -118, 26, 24, 24, 7],
    [82, -170, 24, 24, 20, 8],
    [292, -108, 28, 26, 26, 9],
    [340, -110, 30, 28, 32, 7],
    [410, -105, 32, 28, 36, 8],
    [480, -102, 28, 26, 28, 9],
  ];
  foothillBlocks.forEach(([fx, fz, fw, fd, fh, arch], idx) => {
    const gy = ctx.groundAt(fx, fz);
    if (gy < 12) {
      registerWalkableSlab(ctx, M.sidewalk, fx, fz, fw + 8, fd + 8, gy + 0.16, 0.22);
      buildUniqueTower(ctx, M, arch, fx, fz, fw, fd, fh, 101 + idx * 11);
    }
  });

  // 6. Sabuk Lanskap Pepohonan Rapat di Sepanjang Koridor Tol Selatan & Kaki Bukit (tanpa lahan datar kosong!)
  if (ctx.group) {
    for (let lz = -1320; lz <= -740; lz += 28) {
      for (const lx of [28 + ((Math.abs(lz) * 7) % 16), 52 + ((Math.abs(lz) * 11) % 24)]) {
        placeCityTree(ctx, M, lx, lz, 1.1 + ((Math.abs(lz) % 5) * 0.14), (lz + lx) % 2 === 0);
      }
      const rx = -28 - ((Math.abs(lz) * 13) % 26);
      placeCityTree(ctx, M, rx, lz, 1.05 + ((Math.abs(lz) % 4) * 0.15), (lz % 3) === 0);
    }
  }

  void towerCount;
  return { showroom };
}
