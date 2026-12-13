/**
 * nucleonAirport.ts — Bandara Internasional & Hanggar Jet Pribadi Eksekutif Penuh Detail
 * di sisi kanan Jalan Tol (`x ∈ [-700, -110], z ∈ [-660, +520], y = 0.0 m`).
 */
import * as THREE from 'three';
import { concreteTex, paintTex, steelTex, glassTex, tankPanelTex, corrugatedTex, texMat } from './vehicles/textures';
import {
  runwayAsphaltTex,
  taxiwayAsphaltTex,
  apronConcreteSlabTex,
  asphaltBumpTex,
  paverBumpTex,
  curtainWallTex,
  curtainWallBump,
  precastRibConcreteTex,
  facadeBumpTex,
  roofGravelMembraneTex,
  workshopEpoxyFloorTex,
  nwTexMat,
} from './nucleonTextures';
import {
  buildExecutiveJet,
  buildWidebodyAirliner,
  buildAirportTugAndCarts,
  buildJetwayBridge,
  buildLuxurySUV,
} from './vehicles/nucleonVehicles';
import type { CityBuildCtx } from './nucleonCity';

export interface AirportRefs {
  radarHead: THREE.Object3D | null;
}

function addBox(
  g: THREE.Group,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  me.position.set(x, y, z);
  me.rotation.set(rx, ry, rz);
  me.castShadow = true;
  me.receiveShadow = true;
  g.add(me);
  return me;
}

function addGroundStrip(
  ctx: CityBuildCtx,
  mat: THREE.Material,
  w: number,
  d: number,
  cx: number,
  cz: number,
  yOffset: number,
  repX: number,
  repY: number
) {
  if (!ctx.group) return;
  const m = (mat as THREE.MeshStandardMaterial).clone();
  if (m.map) {
    m.map = m.map.clone();
    m.map.repeat.set(repX, repY);
    m.map.needsUpdate = true;
  }
  if (m.bumpMap) {
    m.bumpMap = m.bumpMap.clone();
    m.bumpMap.repeat.set(repX, repY);
    m.bumpMap.needsUpdate = true;
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(cx, yOffset, cz);
  mesh.receiveShadow = true;
  ctx.group.add(mesh);
  ctx.walkables?.push(mesh);
}

function regSolid(ctx: CityBuildCtx, cx: number, cz: number, w: number, d: number, y0: number, y1: number) {
  ctx.terrain?.addSolid(cx, cz, w, d, 0, y1, undefined, y0, y1);
  ctx.colliders.push({ kind: 'box', cx, cz, hx: w * 0.5, hz: d * 0.5, yaw: 0, y0, y1 });
}

function runwayNumberTex(num: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2d323a';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#f8fafc';
  g.font = 'bold 150px "Arial Black", Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(num, 128, 134);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function archRoofGeo(spanX: number, lenZ: number, rise: number, thick = 0.8): THREE.BufferGeometry {
  const segs = 16;
  const s = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const u = -0.5 + i / segs;
    const x = u * spanX;
    const y = rise * (1 - 4 * u * u);
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const u = -0.5 + i / segs;
    const x = u * spanX;
    const y = rise * (1 - 4 * u * u) - thick;
    s.lineTo(x, y);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: lenZ, bevelEnabled: false });
  geo.translate(0, 0, -lenZ * 0.5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + spanX * 0.5) / 14, (pos.getZ(i) + lenZ * 0.5) / 14);
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function buildNucleonAirport(ctx: CityBuildCtx): AirportRefs {
  const refs: AirportRefs = { radarHead: null };

  // Fisik bangunan bandara didaftarkan untuk Playtest & collider kendaraan sebelum early-exit
  regSolid(ctx, -225, 0, 44, 280, 0, 18); // Gedung terminal penumpang
  regSolid(ctx, -225, 205, 16, 16, 0, 58); // Menara ATC
  regSolid(ctx, -235, 315, 28, 38, 0, 9); // Pos pemadam bandara
  regSolid(ctx, -235, 415, 34, 62, 0, 12); // Terminal kargo
  regSolid(ctx, -230, -510, 46, 56, 0, 12); // Depot avtur Jet-A1
  // Dinding samping & belakang Hanggar VIP (bagian barat menghadap apron terbuka agar jet bisa masuk)
  regSolid(ctx, -206, -330, 8, 50, 0, 18);
  regSolid(ctx, -235, -304, 58, 4, 0, 18);
  regSolid(ctx, -235, -356, 58, 4, 0, 18);

  if (!ctx.group) return refs;
  const g = ctx.group;

  const ab = asphaltBumpTex();
  const pb = paverBumpTex();
  const cb = curtainWallBump();
  const fb = facadeBumpTex();

  const rwyMat = nwTexMat(runwayAsphaltTex(), { rough: 0.9, metal: 0.04, bump: ab, bumpScale: 0.35, polygonOffset: true, polygonOffsetFactor: -1 });
  const twyMat = nwTexMat(taxiwayAsphaltTex(), { rough: 0.9, metal: 0.04, bump: ab, bumpScale: 0.35, polygonOffset: true, polygonOffsetFactor: -1 });
  const apronMat = nwTexMat(apronConcreteSlabTex(), { rough: 0.85, metal: 0.06, bump: pb, bumpScale: 0.3, polygonOffset: true, polygonOffsetFactor: -1 });
  const curtainMat = nwTexMat(curtainWallTex(4, 901), { rough: 0.16, metal: 0.65, bump: cb, bumpScale: 0.35 });
  const precastMat = nwTexMat(precastRibConcreteTex(0xd1cdc4, 902), { rough: 0.72, metal: 0.1, bump: fb, bumpScale: 0.4 });
  const roofMat = nwTexMat(roofGravelMembraneTex(903), { rough: 0.9, metal: 0.06, repeat: [6, 3] });
  const steelMat = texMat(steelTex(false), { rough: 0.35, metal: 0.72 });
  const steelDarkMat = texMat(steelTex(true), { rough: 0.45, metal: 0.65 });
  const shedMat = texMat(corrugatedTex(0xd8dfe6), { rough: 0.48, metal: 0.38, repeat: [4, 2] });
  const epoxyMat = nwTexMat(workshopEpoxyFloorTex(0x0ea5e9), { rough: 0.24, metal: 0.2, repeat: [5, 5] });
  const concreteMat = texMat(concreteTex(), { rough: 0.88, metal: 0.05 });
  const redMat = texMat(paintTex(0xdc2626, 0.08, 'apRed'), { rough: 0.42, metal: 0.25 });
  const whiteMat = texMat(paintTex(0xf1f5f9, 0.05, 'apWht'), { rough: 0.42, metal: 0.2 });
  const amberMat = texMat(paintTex(0xfacc15, 0.05, 'apAmb'), { rough: 0.45, metal: 0.2 });
  const tankMat = texMat(tankPanelTex(), { rough: 0.35, metal: 0.48, color: 0xeef2f6 });
  const glassMat = texMat(glassTex(), { rough: 0.08, metal: 0.55 });
  glassMat.transparent = true;
  glassMat.opacity = 0.42;

  /* ── 1. Landasan Pacu RWY 18/36 (1.080 m × 44 m), Taxiway Alpha & Apron ── */
  addGroundStrip(ctx, rwyMat, 44, 1080, -545, -20, 0.03, 1, 22);
  addGroundStrip(ctx, twyMat, 22, 1040, -435, -20, 0.025, 1, 20);
  // 5 jalur penghubung taxiway melintang dari landasan ke taxiway Alpha
  for (const tz of [-500, -280, -20, 240, 460]) {
    addGroundStrip(ctx, twyMat, 90, 22, -490, tz, 0.022, 1, 2);
  }
  // Apron Komersial & Apron VIP
  addGroundStrip(ctx, apronMat, 142, 370, -335, 0, 0.024, 6, 15);
  addGroundStrip(ctx, apronMat, 142, 210, -335, -330, 0.024, 6, 9);

  // Marka angka ambang landasan '36' (selatan, menghadap +z) & '18' (utara, menghadap -z) + Piano Keys
  for (const [zEnd, label, rotY] of [[-528, '36', 0], [488, '18', Math.PI]] as const) {
    const numMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 18),
      new THREE.MeshStandardMaterial({ map: runwayNumberTex(label), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    numMesh.rotation.x = -Math.PI / 2;
    numMesh.rotation.z = rotY;
    numMesh.position.set(-545, 0.045, zEnd);
    g.add(numMesh);

    const keyZ = zEnd < 0 ? zEnd - 22 : zEnd + 22;
    for (let k = -4; k <= 4; k++) {
      if (k === 0) continue;
      addGroundStrip(ctx, whiteMat, 2.2, 16, -545 + k * 4.4, keyZ, 0.045, 1, 1);
    }
    // Lampu Approach Lighting System (ALS) di ujung landasan
    for (let a = 1; a <= 5; a++) {
      const az = zEnd < 0 ? -565 - a * 18 : 525 + a * 18;
      addBox(g, steelDarkMat, 14, 0.25, 0.25, -545, 1.4, az);
      addBox(g, whiteMat, 0.4, 0.35, 0.4, -545, 1.6, az);
    }
  }
  // Lampu tepi landasan sepanjang 1.080 m
  for (let lz = -550; lz <= 510; lz += 40) {
    for (const lx of [-568, -522]) {
      addBox(g, amberMat, 0.35, 0.45, 0.35, lx, 0.24, lz);
    }
  }

  /* ── 2. Terminal Penumpang Atap Gelombang (290 m) + 4 Garbarata + 3 Pesawat Widebody ── */
  const termX = -225;
  addBox(g, precastMat, 44, 5.5, 280, termX, 2.75, 0);
  addBox(g, curtainMat, 45, 7.5, 276, termX, 9.25, 0);
  // Atap gelombang multi-segmen ikonik melengkung ke atas (+Y)
  const termArchLow = archRoofGeo(46, 30.8, 3.6, 0.85);
  const termArchHigh = archRoofGeo(46, 30.8, 4.8, 0.85);
  for (let s = -4; s <= 4; s++) {
    const segZ = s * 31;
    const arch = new THREE.Mesh(Math.abs(s) % 2 ? termArchHigh : termArchLow, roofMat);
    arch.position.set(termX, 13.0, segZ);
    arch.castShadow = true;
    arch.receiveShadow = true;
    g.add(arch);
  }
  // Kanopi curbside penjemputan timur menghadap jalan bandara
  addBox(g, steelMat, 14, 0.65, 240, termX + 28, 6.4, 0);
  for (let pz = -105; pz <= 105; pz += 35) addBox(g, steelDarkMat, 0.6, 6.4, 0.6, termX + 33, 3.2, pz);

  // 4 Garbarata & 2 Widebody Airliner terparkir di gate
  for (const [jz, hasPlane] of [[-95, true], [-32, false], [32, true], [95, false]] as const) {
    const jw = buildJetwayBridge(24, Math.PI * 0.5);
    jw.position.set(termX - 22, 0, jz);
    g.add(jw);
    if (hasPlane) {
      const gateTag = jz < 0 ? 'GateN' : 'GateS';
      const airliner = buildWidebodyAirliner(jz < 0 ? 0 : 1);
      airliner.name = `WidebodyAirliner_${gateTag}`;
      airliner.position.set(termX - 68, 0, jz - 3);
      airliner.rotation.y = Math.PI * 0.5;
      g.add(airliner);
      const tug = buildAirportTugAndCarts();
      tug.name = `AirportTug_${gateTag}`;
      tug.position.set(termX - 50, 0, jz + 18);
      tug.rotation.y = 0.25;
      g.add(tug);
    }
  }
  // Pesawat Widebody ke-3 antre siap lepas landas di holding point Runway 36
  const lineupPlane = buildWidebodyAirliner(2);
  lineupPlane.name = 'WidebodyAirliner_Runway';
  lineupPlane.position.set(-486, 0, -500);
  lineupPlane.rotation.y = -Math.PI * 0.5;
  g.add(lineupPlane);

  /* ── 3. Menara Kontrol Lalu Lintas Udara (ATC 58 m) beradar berputar ── */
  const atcX = -225;
  const atcZ = 205;
  addBox(g, precastMat, 22, 6.5, 22, atcX, 3.25, atcZ);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 5.2, 42, 16), precastMat);
  shaft.position.set(atcX, 27.5, atcZ);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 4.4, 3.5, 16), steelDarkMat);
  collar.position.set(atcX, 49.5, atcZ);
  collar.castShadow = true;
  g.add(collar);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 7.0, 5.2, 12), glassMat);
  cab.position.set(atcX, 53.8, atcZ);
  g.add(cab);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 9.0, 1.8, 12), steelMat);
  cap.position.set(atcX, 57.2, atcZ);
  cap.castShadow = true;
  g.add(cap);
  const radarHead = new THREE.Group();
  radarHead.position.set(atcX, 59.5, atcZ);
  radarHead.userData.noMerge = true;
  addBox(radarHead, steelDarkMat, 0.7, 2.6, 0.7, 0, 0, 0);
  addBox(radarHead, whiteMat, 6.2, 1.3, 0.45, 0, 1.6, 0);
  g.add(radarHead);
  refs.radarHead = radarHead;

  /* ── 4. Hanggar VIP Triliuner + 2 Jet Pribadi Eksekutif + Depot Avtur + Pemadam + Kargo ── */
  const hX = -235;
  const hZ = -330;
  addGroundStrip(ctx, epoxyMat, 58, 52, hX, hZ, 0.035, 4, 4);
  // Dinding hanggar utara, selatan, timur (sisi barat terbuka lebar ke VIP apron)
  addBox(g, shedMat, 8, 16.5, 52, hX + 27, 8.25, hZ);
  addBox(g, shedMat, 58, 16.5, 3, hX, 8.25, hZ - 26);
  addBox(g, shedMat, 58, 16.5, 3, hX, 8.25, hZ + 26);
  const hRoof = new THREE.Mesh(archRoofGeo(58, 52, 5.8, 0.9), roofMat);
  hRoof.position.set(hX, 16.5, hZ);
  hRoof.castShadow = true;
  hRoof.receiveShadow = true;
  g.add(hRoof);

  // Jet Pribadi #1 di dalam Hanggar VIP + Jet Pribadi #2 siap lepas landas di apron VIP
  const vipJetIn = buildExecutiveJet(0);
  vipJetIn.name = 'ExecutiveJet_Hangar';
  vipJetIn.position.set(hX - 2, 0.035, hZ);
  vipJetIn.rotation.y = -Math.PI * 0.5;
  g.add(vipJetIn);

  const vipJetApron = buildExecutiveJet(3);
  vipJetApron.name = 'ExecutiveJet_VIP';
  vipJetApron.position.set(-328, 0.025, -330);
  vipJetApron.rotation.y = -Math.PI * 0.72;
  g.add(vipJetApron);

  // Mobil SUV jemputan VIP hitam parkir rapi sejajar tepat di samping ujung karpet merah (tidak menginjak karpet!)
  const vipSuv = buildLuxurySUV(0x0f172a, 'VIP-TRANSFER');
  vipSuv.root.position.set(-322.8, 0.025, -342.2);
  vipSuv.root.rotation.y = -Math.PI * 0.22;
  g.add(vipSuv.root);

  // Unit Ground Power Unit (GPU) kuning + kerucut pengaman di sekitar sayap
  addBox(g, amberMat, 1.35, 1.05, 2.2, -338.8, 0.65, -337.0);
  addBox(g, steelDarkMat, 1.25, 0.16, 2.1, -338.8, 1.24, -337.0);
  for (const [cx, cz] of [[-344, -327], [-318, -321], [-334, -342], [-316, -336]] as const) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 10), redMat);
    cone.position.set(cx, 0.38, cz);
    cone.castShadow = true;
    g.add(cone);
  }

  // Depot Avtur Jet-A1 (3 tangki silinder besar + tanggul beton)
  addBox(g, concreteMat, 46, 2.2, 56, -230, 1.1, -510);
  for (const tz of [-526, -510, -494]) {
    const tk = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 11.5, 24), tankMat);
    tk.position.set(-230, 7.2, tz);
    tk.castShadow = true;
    tk.receiveShadow = true;
    g.add(tk);
  }

  // Pos Pemadam Bandara (3 pintu merah) & Terminal Kargo
  addBox(g, precastMat, 28, 8.5, 38, -235, 4.25, 315);
  for (const bz of [304, 315, 326]) addBox(g, redMat, 0.5, 5.4, 7.2, -249.2, 2.7, bz);
  addBox(g, shedMat, 34, 11.5, 62, -235, 5.75, 415);
  addBox(g, roofMat, 35, 0.6, 63, -235, 11.8, 415);

  // Menara lampu sorot apron tinggi 26 m
  for (const lz of [-380, -240, -110, 0, 110, 260]) {
    addBox(g, steelDarkMat, 0.9, 26, 0.9, -278, 13, lz);
    addBox(g, whiteMat, 1.4, 1.2, 4.8, -278, 26.2, lz);
  }

  return refs;
}
