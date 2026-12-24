/**
 * miningBlastAssets.ts — Pustaka Aset 3D Modular & Berartikulasi Mekanis Penuh untuk Operasi Drilling & Blasting
 *                        (Zero-Waste Reusable Assets: dapat dipakai lintas map, Playtest, maupun episode film).
 *
 * Komponen:
 *   1. `buildBlastholeDrillRig` : Rotary Blasthole Drill Rig kelas industri (crawler track bersepatu grouser aktif,
 *      outrigger jack hidrolik, kabin FOPS, cyclone dust-collector + rubber dust skirt, lattice drill mast 13,4 m,
 *      feed cable & silinder feed, top-drive rotary head, drill string terhubung mekanis, & 3-cone tricone drill bit).
 *   2. `buildAnfoLoadingTruck`  : Mobile Manufacturing Unit (MMU) / Truk Pengisi Peledak Curah 6×4 dengan tangki
 *      hopper stainless V-body, rambu keselamatan, lampu suar, & lengan auger pengisian berartikulasi.
 *   3. `buildSeismographStation`: Instrumen Pemantau Getaran Blasting (tripod survei, unit monitor seismograf kuning,
 *      antena telemetri, kabel sensor, & geophone 3-sumbu tertancap di tanah).
 *   4. `buildFracturedRockGeo`  : Generator geometri bongkahan batuan terfragmentasi dengan bidang belah (cleavage planes)
 *      geologis non-uniform (bukan bola dan bukan duplikat seragam).
 */
import * as THREE from 'three';
import { FILM_FONT } from '../../graphics/font';
import {
  paintTex,
  paintBump,
  steelTex,
  glassTex,
  rubberTex,
  rockTex,
  texMat,
} from './textures';

function seeded(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

interface AssetMats {
  yellow: THREE.MeshStandardMaterial;
  yellowDark: THREE.MeshStandardMaterial;
  charcoal: THREE.MeshStandardMaterial;
  slate: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  stainless: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  white: THREE.MeshStandardMaterial;
  orange: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  beacon: THREE.MeshStandardMaterial;
  screen: THREE.MeshStandardMaterial;
}

let sharedMats: AssetMats | null = null;
function getMats(): AssetMats {
  if (sharedMats) return sharedMats;
  const pb = paintBump();
  sharedMats = {
    yellow: texMat(paintTex(0xe8a818, 0.72, 'mbaY'), { rough: 0.48, metal: 0.22, bump: pb, bumpScale: 0.35 }),
    yellowDark: texMat(paintTex(0xb88110, 0.78, 'mbaYd'), { rough: 0.56, metal: 0.24, bump: pb, bumpScale: 0.3 }),
    // Albedo gelap dijaga >= #454A52 agar detail siluet & mekanis selalu terbaca jelas
    charcoal: texMat(paintTex(0x464b53, 0.85, 'mbaCh'), { rough: 0.72, metal: 0.32 }),
    slate: texMat(steelTex(true), { rough: 0.52, metal: 0.55, color: 0x565d68 }),
    rubber: texMat(rubberTex(), { rough: 0.92, metal: 0.04, color: 0x484c52 }),
    steel: texMat(steelTex(false), { rough: 0.42, metal: 0.65 }),
    stainless: texMat(steelTex(false), { rough: 0.30, metal: 0.78, color: 0xd8e0e8 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xeef3f8, roughness: 0.14, metalness: 0.92 }),
    glass: texMat(glassTex(), { rough: 0.08, metal: 0.65 }),
    white: texMat(paintTex(0xedeff2, 0.45, 'mbaW'), { rough: 0.46, metal: 0.15, bump: pb, bumpScale: 0.2 }),
    orange: texMat(paintTex(0xee6b1e, 0.45, 'mbaO'), { rough: 0.52, metal: 0.16 }),
    red: texMat(paintTex(0xc9382b, 0.45, 'mbaR'), { rough: 0.52, metal: 0.18 }),
    beacon: new THREE.MeshStandardMaterial({ color: 0xffaa1d, emissive: 0xff8800, emissiveIntensity: 1.6, roughness: 0.2 }),
    screen: new THREE.MeshStandardMaterial({ color: 0x16324a, emissive: 0x22b8cf, emissiveIntensity: 0.85, roughness: 0.25 }),
  };
  return sharedMats;
}

function addMesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Profil stadium/kapsul 2D ter-ekstrusi untuk rangka crawler track (bukan kotak kaku). */
function stadiumExtrude(length: number, height: number, width: number, bevel = 0.06): THREE.BufferGeometry {
  const r = height * 0.5;
  const halfFlat = Math.max(0.05, length * 0.5 - r);
  const sh = new THREE.Shape();
  sh.absarc(halfFlat, 0, r, -Math.PI / 2, Math.PI / 2, false);
  sh.absarc(-halfFlat, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 14,
  });
  g.translate(0, 0, -width * 0.5);
  // Putar agar panjang sepanjang Z, tinggi sepanjang Y, tebal sepanjang X
  g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

/** Label nomor unit kendaraan pada pelat samping. */
function badgeTex(code: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#262b33';
  g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#f4b41a';
  g.lineWidth = 8;
  g.strokeRect(6, 6, 244, 84);
  g.fillStyle = '#f8fafc';
  g.font = `700 54px ${FILM_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(code, 128, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ═══════════════════════ 1. ROTARY BLASTHOLE DRILL RIG ═══════════════════════ */

export interface BlastholeDrillRig {
  root: THREE.Group;
  mast: THREE.Group;
  rotaryHead: THREE.Group;
  drillString: THREE.Group;
  triconeBit: THREE.Group;
  dustSkirt: THREE.Mesh;
  beacon: THREE.Mesh;
  /** Posisi lokal collar pengeboran di permukaan tanah (x=0, y=0, z=2.85). */
  readonly collarLocal: THREE.Vector3;
  /** Sinkronkan kedalaman penetrasi mata bor (meter), rotasi batang bor, outrigger jack, & gerak rantai track. */
  setDrillState(opts: {
    depthMeters: number;
    rpmAngle: number;
    jackDeploy?: number;
    trackMeters?: number;
  }): void;
}

export function buildBlastholeDrillRig(code = 'DR 01'): BlastholeDrillRig {
  const M = getMats();
  const root = new THREE.Group();
  root.name = `BlastholeDrillRig_${code}`;

  const TRACK_LEN = 4.9;
  const TRACK_H = 0.88;
  const TRACK_W = 0.72;
  const TRACK_X = 1.42;
  const TRACK_Y = 0.52;

  // ── 1) Undercarriage & Sepatu Rantai Crawler Berartikulasi
  const trackFrameGeo = stadiumExtrude(TRACK_LEN - 0.35, TRACK_H * 0.74, TRACK_W * 0.72, 0.05);
  const shoeGeo = new THREE.BoxGeometry(TRACK_W, 0.075, 0.28);
  const grouserGeo = new THREE.BoxGeometry(TRACK_W * 0.94, 0.045, 0.045);
  const rollerGeo = new THREE.CylinderGeometry(0.16, 0.16, TRACK_W * 0.86, 14);
  rollerGeo.rotateZ(Math.PI / 2);
  const sprocketGeo = new THREE.CylinderGeometry(0.41, 0.41, TRACK_W * 0.84, 18);
  sprocketGeo.rotateZ(Math.PI / 2);

  const trackShoes: Array<{ mesh: THREE.Group; side: number; idx: number }> = [];
  const trackSprockets: THREE.Mesh[] = [];
  const SHOES_PER_SIDE = 28;
  const halfFlat = (TRACK_LEN - TRACK_H) * 0.5;
  const radLoop = TRACK_H * 0.5;
  const loopPerim = 4 * halfFlat + 2 * Math.PI * radLoop;

  function sampleTrackLoop(sNorm: number, outPos: THREE.Vector3): number {
    let d = ((sNorm % 1) + 1) % 1 * loopPerim;
    // Atas: belakang (-halfFlat) -> depan (+halfFlat)
    if (d < 2 * halfFlat) {
      outPos.set(0, radLoop, -halfFlat + d);
      return 0;
    }
    d -= 2 * halfFlat;
    // Busur depan (+halfFlat)
    const arcLen = Math.PI * radLoop;
    if (d < arcLen) {
      const a = d / radLoop; // 0..PI (atas ke bawah lewat +Z)
      outPos.set(0, Math.cos(a) * radLoop, halfFlat + Math.sin(a) * radLoop);
      return a;
    }
    d -= arcLen;
    // Bawah: depan (+halfFlat) -> belakang (-halfFlat)
    if (d < 2 * halfFlat) {
      outPos.set(0, -radLoop, halfFlat - d);
      return Math.PI;
    }
    d -= 2 * halfFlat;
    // Busur belakang (-halfFlat)
    const a = d / radLoop; // 0..PI (bawah ke atas lewat -Z)
    outPos.set(0, -Math.cos(a) * radLoop, -halfFlat - Math.sin(a) * radLoop);
    return Math.PI + a;
  }

  for (const side of [-1, 1]) {
    const sideGrp = new THREE.Group();
    sideGrp.position.set(side * TRACK_X, TRACK_Y, -0.15);
    root.add(sideGrp);
    addMesh(sideGrp, trackFrameGeo, M.charcoal, 0, 0, 0);
    // Drive sprocket belakang & front idler depan + 6 bottom rollers
    const spBack = addMesh(sideGrp, sprocketGeo, M.yellowDark, 0, 0, -halfFlat);
    const spFront = addMesh(sideGrp, sprocketGeo, M.slate, 0, 0, halfFlat);
    trackSprockets.push(spBack, spFront);
    for (let r = 0; r < 6; r++) {
      const rz = -halfFlat + 0.42 + r * ((2 * halfFlat - 0.84) / 5);
      addMesh(sideGrp, rollerGeo, M.steel, 0, -radLoop + 0.14, rz);
    }
    // Balok cross-beam sasis penghubung ke tengah
    addMesh(root, new THREE.BoxGeometry(TRACK_X * 2 - 0.4, 0.34, 0.55), M.charcoal, 0, TRACK_Y + 0.08, -1.1);
    addMesh(root, new THREE.BoxGeometry(TRACK_X * 2 - 0.4, 0.34, 0.55), M.charcoal, 0, TRACK_Y + 0.08, 0.95);

    for (let i = 0; i < SHOES_PER_SIDE; i++) {
      const sg = new THREE.Group();
      addMesh(sg, shoeGeo, M.slate, 0, 0, 0);
      addMesh(sg, grouserGeo, M.steel, 0, 0.055, -0.06);
      addMesh(sg, grouserGeo, M.steel, 0, 0.055, 0.07);
      sideGrp.add(sg);
      trackShoes.push({ mesh: sg, side, idx: i });
    }
  }

  // ── 2) Outrigger Leveling Jacks (4 kaki hidrolik penstabil saat mengebor)
  const jackPads: THREE.Group[] = [];
  for (const [jx, jz] of [
    [-1.65, -2.35],
    [1.65, -2.35],
    [-1.65, 2.25],
    [1.65, 2.25],
  ] as const) {
    addMesh(root, new THREE.CylinderGeometry(0.15, 0.16, 1.05, 14), M.yellowDark, jx, 1.32, jz);
    const piston = new THREE.Group();
    piston.position.set(jx, 0.55, jz);
    addMesh(piston, new THREE.CylinderGeometry(0.095, 0.095, 0.95, 12), M.chrome, 0, 0.35, 0);
    addMesh(piston, new THREE.CylinderGeometry(0.28, 0.32, 0.10, 16), M.slate, 0, -0.10, 0);
    root.add(piston);
    jackPads.push(piston);
  }

  // ── 3) Deck Utama, Rumah Mesin, Kisi Radiator, & Kabin Operator FOPS
  // Platform dek baja
  addMesh(root, new THREE.BoxGeometry(3.45, 0.24, 5.65), M.charcoal, 0, 1.16, -0.05);
  // Bodi mesin belakang bertingkat dengan bevel atas (chamfered)
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-1.95, 0);
  hoodShape.lineTo(1.35, 0);
  hoodShape.lineTo(1.35, 1.48);
  hoodShape.lineTo(1.05, 1.72);
  hoodShape.lineTo(-1.72, 1.72);
  hoodShape.lineTo(-1.95, 1.45);
  hoodShape.closePath();
  const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
    depth: 2.08,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.05,
    bevelSegments: 2,
  });
  hoodGeo.translate(0, 0, -1.04);
  hoodGeo.rotateY(Math.PI / 2);
  addMesh(root, hoodGeo, M.yellow, 0.32, 1.28, -0.82);

  // Kisi-kisi louver radiator samping & belakang
  for (let k = 0; k < 7; k++) {
    addMesh(root, new THREE.BoxGeometry(0.04, 0.08, 1.65), M.charcoal, 1.41, 1.58 + k * 0.16, -1.25);
    addMesh(root, new THREE.BoxGeometry(1.42, 0.07, 0.05), M.charcoal, 0.32, 1.56 + k * 0.16, -2.82);
  }
  // Dua cerobong knalpot + kompresor udara
  for (const ex of [-0.15, 0.55]) {
    addMesh(root, new THREE.CylinderGeometry(0.09, 0.10, 0.95, 12), M.slate, ex, 3.42, -1.65);
    addMesh(root, new THREE.CylinderGeometry(0.14, 0.11, 0.06, 12), M.steel, ex, 3.92, -1.65);
  }
  // Pelat nomor unit
  const badgeMat = new THREE.MeshStandardMaterial({ map: badgeTex(code), roughness: 0.5 });
  addMesh(root, new THREE.BoxGeometry(0.03, 0.34, 0.88), badgeMat, 1.40, 2.52, -0.05);
  addMesh(root, new THREE.BoxGeometry(0.03, 0.34, 0.88), badgeMat, -1.68, 1.72, -1.45);

  // Kabin Operator di sisi kiri depan (x = -1.02, z = 0.85) dengan kaca miring & pelindung atap FOPS
  const cab = new THREE.Group();
  cab.position.set(-1.04, 1.28, 0.82);
  root.add(cab);
  addMesh(cab, new THREE.BoxGeometry(1.24, 0.72, 1.66), M.yellow, 0, 0.36, 0);
  addMesh(cab, new THREE.BoxGeometry(1.22, 1.08, 1.56), M.charcoal, 0, 1.24, -0.03);
  addMesh(cab, new THREE.BoxGeometry(1.12, 0.94, 0.06), M.glass, 0, 1.24, 0.75); // kaca depan menghadap meja bor!
  addMesh(cab, new THREE.BoxGeometry(0.06, 0.92, 1.32), M.glass, -0.59, 1.24, -0.02);
  addMesh(cab, new THREE.BoxGeometry(0.06, 0.92, 1.32), M.glass, 0.59, 1.24, -0.02);
  addMesh(cab, new THREE.BoxGeometry(1.34, 0.11, 1.78), M.yellowDark, 0, 1.84, 0.02); // kanopi FOPS
  // Lampu sorot kerja & suar keselamatan di atap kabin
  for (const lx of [-0.42, 0.42]) {
    addMesh(cab, new THREE.BoxGeometry(0.18, 0.12, 0.12), M.beacon, lx, 1.93, 0.84);
  }
  const beacon = addMesh(cab, new THREE.CylinderGeometry(0.09, 0.11, 0.18, 14), M.beacon, 0, 1.98, -0.45);

  // Pagar pengaman (safety handrail) di sekeliling catwalk kanan & belakang
  const railGeoLong = new THREE.CylinderGeometry(0.026, 0.026, 4.4, 8);
  railGeoLong.rotateX(Math.PI / 2);
  addMesh(root, railGeoLong, M.yellow, 1.66, 2.28, -0.1);
  addMesh(root, railGeoLong, M.yellow, 1.66, 1.82, -0.1);
  for (let p = 0; p < 5; p++) {
    addMesh(root, new THREE.CylinderGeometry(0.028, 0.028, 1.04, 8), M.yellow, 1.66, 1.78, -2.1 + p * 1.0);
  }

  // ── 4) Sistem Dust Collector & Rubber Dust-Suppression Skirt di Meja Pengeboran
  const COLLAR_Z = 2.85;
  // Tabung siklon pengumpul debu di kanan-depan + pipa hisap melengkung ke tudung collar
  addMesh(root, new THREE.CylinderGeometry(0.46, 0.46, 1.65, 18), M.yellowDark, 1.05, 2.25, 1.65);
  addMesh(root, new THREE.CylinderGeometry(0.46, 0.14, 0.62, 18), M.slate, 1.05, 1.12, 1.65);
  const ductCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.05, 2.65, 1.65),
    new THREE.Vector3(0.75, 2.15, 2.35),
    new THREE.Vector3(0.28, 1.12, COLLAR_Z - 0.1),
  ]);
  addMesh(root, new THREE.TubeGeometry(ductCurve, 14, 0.14, 10, false), M.rubber);
  // Meja bor depan (drill deck) + tirai karet penahan debu (dust skirt) menyentuh permukaan batuan
  addMesh(root, new THREE.BoxGeometry(1.95, 0.22, 1.15), M.charcoal, 0, 1.16, COLLAR_Z - 0.1);
  const dustSkirt = addMesh(
    root,
    new THREE.CylinderGeometry(0.46, 0.56, 0.78, 20, 1, true, Math.PI * 0.32, Math.PI * 1.36),
    M.rubber,
    0,
    0.65,
    COLLAR_Z
  );
  (dustSkirt.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;

  // ── 5) Vertical Lattice Drill Mast (12.8 m), Silinder Pengangkat Mast, Feed System, Rotary Head, Drill String & Tricone Bit
  const mast = new THREE.Group();
  mast.position.set(0, 1.28, COLLAR_Z);
  root.add(mast);

  const MAST_H = 12.4;
  const MX = 0.46;
  const MZ = 0.42;
  // 4 Tiang sudut mast baja
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // Sisi depan (+Z) terbuka sebagai rel luncur rotary head; belakang & samping bertruss penuh
      addMesh(mast, new THREE.BoxGeometry(0.11, MAST_H, 0.11), M.yellow, sx * MX, MAST_H * 0.5, sz * MZ - 0.36);
    }
  }
  // Rangka silang Warren truss sepanjang mast
  const RUNGS = 11;
  const stepH = MAST_H / RUNGS;
  const diagLen = Math.hypot(MX * 2, stepH);
  const diagAng = Math.atan2(MX * 2, stepH);
  for (let i = 0; i < RUNGS; i++) {
    const y0 = i * stepH + stepH * 0.5;
    // Palang horizontal belakang & samping
    addMesh(mast, new THREE.BoxGeometry(MX * 2, 0.07, 0.07), M.yellowDark, 0, i * stepH + 0.2, -MZ - 0.36);
    for (const sx of [-1, 1]) {
      addMesh(mast, new THREE.BoxGeometry(0.07, 0.07, MZ * 2), M.yellowDark, sx * MX, i * stepH + 0.2, -0.36);
      const dSide = addMesh(mast, new THREE.BoxGeometry(0.055, Math.hypot(MZ * 2, stepH), 0.055), M.yellowDark, sx * MX, y0, -0.36);
      dSide.rotation.x = (i % 2 === 0 ? 1 : -1) * Math.atan2(MZ * 2, stepH);
    }
    const dBack = addMesh(mast, new THREE.BoxGeometry(0.06, diagLen, 0.06), M.yellowDark, 0, y0, -MZ - 0.36);
    dBack.rotation.z = (i % 2 === 0 ? 1 : -1) * diagAng;
  }
  // Crown block & puli kabel feed di puncak mast
  addMesh(mast, new THREE.BoxGeometry(1.22, 0.42, 1.18), M.yellowDark, 0, MAST_H + 0.18, -0.26);
  const sheaveGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.09, 18);
  sheaveGeo.rotateZ(Math.PI / 2);
  addMesh(mast, sheaveGeo, M.slate, -0.26, MAST_H + 0.38, -0.04);
  addMesh(mast, sheaveGeo, M.slate, 0.26, MAST_H + 0.38, -0.04);

  // Dua silinder hidrolik penopang mast dari dek mesin ke punggung mast
  for (const sx of [-0.62, 0.62]) {
    const pA = new THREE.Vector3(sx, 1.42, 0.65);
    const pB = new THREE.Vector3(sx * 0.78, 5.85, COLLAR_Z - 0.78);
    const dir = pB.clone().sub(pA);
    const L = dir.length();
    const mid = pA.clone().lerp(pB, 0.32);
    const rodMid = pA.clone().lerp(pB, 0.72);
    const qCyl = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const barrel = addMesh(root, new THREE.CylinderGeometry(0.11, 0.11, L * 0.58, 14), M.yellowDark, mid.x, mid.y, mid.z);
    barrel.quaternion.copy(qCyl);
    const rod = addMesh(root, new THREE.CylinderGeometry(0.068, 0.068, L * 0.56, 12), M.chrome, rodMid.x, rodMid.y, rodMid.z);
    rod.quaternion.copy(qCyl);
  }

  // Silinder Feed Hidrolik & Kabel Baja Penarik (Feed System) di dalam mast
  addMesh(mast, new THREE.CylinderGeometry(0.085, 0.085, MAST_H - 0.6, 12), M.slate, 0, MAST_H * 0.5, -0.34);
  for (const cx of [-0.26, 0.26]) {
    addMesh(mast, new THREE.CylinderGeometry(0.018, 0.018, MAST_H, 8), M.steel, cx, MAST_H * 0.5, 0.0);
  }

  // Top-Drive Rotary Head Carriage (meluncur vertikal di sepanjang rel depan mast)
  const rotaryHead = new THREE.Group();
  const HEAD_TOP_Y = 9.35; // pada mast.y=1.28 -> world y = 10.63
  rotaryHead.position.set(0, HEAD_TOP_Y, 0);
  mast.add(rotaryHead);
  addMesh(rotaryHead, new THREE.BoxGeometry(0.96, 1.05, 0.62), M.orange, 0, 0.42, -0.06);
  addMesh(rotaryHead, new THREE.CylinderGeometry(0.28, 0.32, 0.78, 18), M.charcoal, 0, 0.98, 0.02); // motor penggerak putar atas
  addMesh(rotaryHead, new THREE.CylinderGeometry(0.19, 0.22, 0.38, 16), M.steel, 0, -0.12, 0); // chuck gearbox

  // Drill String (Batang Pipa Bor Baja) terhubung kaku ke bawah Rotary Head!
  // Panjang pipa = HEAD_TOP_Y + 1.28 - 0.22 = 10.41 m, sehingga saat depth=0 ujung mata bor tepat menyentuh batu (y = 0.04 m)!
  const STRING_LEN = HEAD_TOP_Y + 1.24;
  const drillString = new THREE.Group();
  drillString.position.set(0, 0, 0);
  rotaryHead.add(drillString);
  addMesh(drillString, new THREE.CylinderGeometry(0.115, 0.115, STRING_LEN, 18), M.steel, 0, -STRING_LEN * 0.5, 0);
  // Ulir sambungan sub-saver & stabilizer fins di atas mata bor
  addMesh(drillString, new THREE.CylinderGeometry(0.145, 0.145, 0.42, 16), M.slate, 0, -STRING_LEN + 0.55, 0);
  for (let f = 0; f < 3; f++) {
    const fin = addMesh(drillString, new THREE.BoxGeometry(0.04, 0.52, 0.32), M.chrome, 0, -STRING_LEN + 0.52, 0);
    fin.rotation.y = (f * Math.PI * 2) / 3;
  }

  // Sculpted 3-Cone Rotary Tricone Drill Bit di ujung bawah Drill String
  const triconeBit = new THREE.Group();
  triconeBit.position.set(0, -STRING_LEN, 0);
  drillString.add(triconeBit);
  addMesh(triconeBit, new THREE.CylinderGeometry(0.15, 0.21, 0.24, 16), M.slate, 0, 0.14, 0);
  const bitCones: THREE.Group[] = [];
  for (let c = 0; c < 3; c++) {
    const arm = new THREE.Group();
    arm.rotation.y = (c * Math.PI * 2) / 3;
    triconeBit.add(arm);
    // Lengan bit miring luar lalu kerucut bergigi tungsten mengarah ke pusat lubang
    const leg = addMesh(arm, new THREE.BoxGeometry(0.075, 0.22, 0.09), M.slate, 0, 0.06, 0.14);
    leg.rotation.x = 0.25;
    const conePivot = new THREE.Group();
    conePivot.position.set(0, -0.02, 0.12);
    conePivot.rotation.x = -0.68;
    arm.add(conePivot);
    addMesh(conePivot, new THREE.ConeGeometry(0.105, 0.19, 12), M.steel, 0, 0, 0);
    // Cincin gigi tungsten-carbide pada kerucut tricone
    for (let ring = 0; ring < 2; ring++) {
      const rRing = 0.082 - ring * 0.026;
      const yRing = -0.04 + ring * 0.055;
      for (let t = 0; t < 6; t++) {
        const ta = (t * Math.PI * 2) / 6 + ring * 0.5;
        addMesh(
          conePivot,
          new THREE.SphereGeometry(0.018, 6, 6),
          M.chrome,
          Math.cos(ta) * rRing,
          yRing,
          Math.sin(ta) * rRing
        );
      }
    }
    bitCones.push(conePivot);
  }

  const tmpShoePos = new THREE.Vector3();
  const collarLocal = new THREE.Vector3(0, 0, COLLAR_Z);

  const setDrillState: BlastholeDrillRig['setDrillState'] = ({
    depthMeters,
    rpmAngle,
    jackDeploy = 1,
    trackMeters = 0,
  }) => {
    const dep = Math.max(-0.6, Math.min(8.4, depthMeters));
    rotaryHead.position.y = HEAD_TOP_Y - dep;
    drillString.rotation.y = rpmAngle;
    for (const bc of bitCones) bc.rotation.y = -rpmAngle * 1.75;
    const jd = Math.max(0, Math.min(1, jackDeploy));
    for (const jp of jackPads) jp.position.y = 0.55 - jd * 0.45;
    // Update rotasi mekanis sepatu rantai crawler & sprocket (diam total bila trackMeters tetap!)
    const sShift = trackMeters / loopPerim;
    for (const sp of trackSprockets) sp.rotation.x = trackMeters / Math.max(0.1, radLoop);
    for (const item of trackShoes) {
      const ang = sampleTrackLoop(item.idx / SHOES_PER_SIDE + sShift, tmpShoePos);
      item.mesh.position.copy(tmpShoePos);
      item.mesh.rotation.x = ang;
    }
  };

  setDrillState({ depthMeters: 0, rpmAngle: 0, jackDeploy: 1, trackMeters: 0 });
  return { root, mast, rotaryHead, drillString, triconeBit, dustSkirt, beacon, collarLocal, setDrillState };
}

/* ═══════════════════════ 2. ANFO BULK EXPLOSIVE LOADING TRUCK (MMU) ═══════════════════════ */

export interface AnfoLoadingTruck {
  root: THREE.Group;
  augerYaw: THREE.Group;
  augerBoom: THREE.Group;
  beacon: THREE.Mesh;
  setTruckState(opts: { wheelMeters?: number; boomYaw?: number; boomPitch?: number }): void;
}

export function buildAnfoLoadingTruck(code = 'MMU 04'): AnfoLoadingTruck {
  const M = getMats();
  const root = new THREE.Group();
  root.name = `AnfoLoadingTruck_${code}`;

  // Sasis baja 6×4
  addMesh(root, new THREE.BoxGeometry(0.92, 0.26, 7.6), M.charcoal, 0, 0.76, -0.1);
  // Bumper depan + lampu utama
  addMesh(root, new THREE.BoxGeometry(2.42, 0.34, 0.36), M.slate, 0, 0.68, 3.68);
  for (const sx of [-0.88, 0.88]) {
    addMesh(root, new THREE.BoxGeometry(0.28, 0.16, 0.08), M.beacon, sx, 0.72, 3.86);
  }

  // Kabin depan truk (putih bersih industri + garis keselamatan oranye & kaca depan miring)
  const cab = new THREE.Group();
  cab.position.set(0, 0.90, 2.55);
  root.add(cab);
  addMesh(cab, new THREE.BoxGeometry(2.34, 1.05, 2.02), M.white, 0, 0.52, 0);
  addMesh(cab, new THREE.BoxGeometry(2.36, 0.20, 2.05), M.orange, 0, 0.36, 0); // sabuk high-vis
  addMesh(cab, new THREE.BoxGeometry(2.26, 0.88, 1.72), M.white, 0, 1.44, -0.12);
  addMesh(cab, new THREE.BoxGeometry(2.06, 0.72, 0.08), M.glass, 0, 1.46, 0.74);
  for (const sx of [-1.14, 1.14]) {
    addMesh(cab, new THREE.BoxGeometry(0.07, 0.68, 1.15), M.glass, sx, 1.46, -0.05);
  }
  addMesh(cab, new THREE.BoxGeometry(1.52, 0.54, 0.08), M.charcoal, 0, 0.62, 1.02); // grille radiator
  const beacon = addMesh(cab, new THREE.CylinderGeometry(0.10, 0.12, 0.20, 14), M.beacon, 0, 2.00, -0.15);

  // Tangki Hopper V-Body Stainless Steel (2 kompartemen emulsi / prill ANFO)
  const hopShape = new THREE.Shape();
  hopShape.moveTo(-1.18, 0.85);
  hopShape.lineTo(-1.18, 1.95);
  hopShape.lineTo(-0.92, 2.22);
  hopShape.lineTo(0.92, 2.22);
  hopShape.lineTo(1.18, 1.95);
  hopShape.lineTo(1.18, 0.85);
  hopShape.lineTo(0.42, 0.05);
  hopShape.lineTo(-0.42, 0.05);
  hopShape.closePath();
  const hopGeo = new THREE.ExtrudeGeometry(hopShape, {
    depth: 4.55,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 2,
  });
  hopGeo.translate(0, 0, -4.55);
  addMesh(root, hopGeo, M.stainless, 0, 0.90, 1.25);

  // Rusuk penguat samping & plakat diamond oranye keselamatan
  for (let r = 0; r < 4; r++) {
    const rz = 0.8 - r * 1.25;
    addMesh(root, new THREE.BoxGeometry(2.44, 1.12, 0.10), M.steel, 0, 2.22, rz);
  }
  const placardGeo = new THREE.BoxGeometry(0.04, 0.36, 0.36);
  for (const sx of [-1.23, 1.23]) {
    const pl = addMesh(root, placardGeo, M.orange, sx, 2.32, -1.05);
    pl.rotation.x = Math.PI / 4;
  }
  const badgeMat = new THREE.MeshStandardMaterial({ map: badgeTex(code), roughness: 0.5 });
  addMesh(root, new THREE.BoxGeometry(0.04, 0.32, 0.84), badgeMat, 1.23, 2.34, 0.25);
  addMesh(root, new THREE.BoxGeometry(0.04, 0.32, 0.84), badgeMat, -1.23, 2.34, 0.25);

  // Lengan Auger Pengisian Berartikulasi + Selang Pengisian Fleksibel di belakang
  const augerYaw = new THREE.Group();
  augerYaw.position.set(0, 3.12, -3.22);
  root.add(augerYaw);
  addMesh(augerYaw, new THREE.CylinderGeometry(0.22, 0.26, 0.34, 16), M.yellowDark, 0, 0.12, 0);
  const augerBoom = new THREE.Group();
  augerBoom.position.set(0, 0.26, 0);
  augerYaw.add(augerBoom);
  const tubeGeo = new THREE.CylinderGeometry(0.11, 0.11, 3.6, 14);
  tubeGeo.rotateX(Math.PI / 2);
  addMesh(augerBoom, tubeGeo, M.yellow, 0, 0, -1.8);
  // Selang pengisian turun dari ujung lengan menuju mulut lubang bor
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -3.55),
    new THREE.Vector3(0, -1.05, -3.72),
    new THREE.Vector3(0, -2.65, -3.75),
  ]);
  addMesh(augerBoom, new THREE.TubeGeometry(hoseCurve, 14, 0.048, 8, false), M.orange);

  // 6 Roda Karet Berulir (1 gandar depan + 2 gandar tandem belakang)
  const wheels: THREE.Group[] = [];
  const tireGeo = new THREE.CylinderGeometry(0.54, 0.54, 0.36, 22);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.38, 16);
  rimGeo.rotateZ(Math.PI / 2);
  const lugGeo = new THREE.BoxGeometry(0.40, 0.10, 0.10);
  for (const az of [2.55, -1.55, -2.85]) {
    for (const sx of [-1.06, 1.06]) {
      const wg = new THREE.Group();
      wg.position.set(sx, 0.54, az);
      addMesh(wg, tireGeo, M.rubber, 0, 0, 0);
      addMesh(wg, rimGeo, M.steel, 0, 0, 0);
      addMesh(wg, lugGeo, M.yellowDark, 0, 0.18, 0);
      addMesh(wg, lugGeo, M.yellowDark, 0, -0.18, 0);
      root.add(wg);
      wheels.push(wg);
    }
  }

  const setTruckState: AnfoLoadingTruck['setTruckState'] = ({
    wheelMeters = 0,
    boomYaw = 0.45,
    boomPitch = -0.08,
  }) => {
    const spin = wheelMeters / 0.54;
    for (const w of wheels) w.rotation.x = spin;
    augerYaw.rotation.y = boomYaw;
    augerBoom.rotation.x = boomPitch;
  };
  setTruckState({});
  return { root, augerYaw, augerBoom, beacon, setTruckState };
}

/* ═══════════════════════ 3. BLAST VIBRATION SEISMOGRAPH & GEOPHONE STATION ═══════════════════════ */

export function buildSeismographStation(): THREE.Group {
  const M = getMats();
  const root = new THREE.Group();
  root.name = 'BlastSeismographStation';

  // Tripod survei aluminium 3 kaki menapak kokoh
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.35;
    const top = new THREE.Vector3(Math.cos(a) * 0.08, 0.96, Math.sin(a) * 0.08);
    const bot = new THREE.Vector3(Math.cos(a) * 0.48, 0.0, Math.sin(a) * 0.48);
    const dir = top.clone().sub(bot);
    const L = dir.length();
    const mid = bot.clone().lerp(top, 0.5);
    const leg = addMesh(root, new THREE.CylinderGeometry(0.022, 0.016, L, 8), M.stainless, mid.x, mid.y, mid.z);
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  }
  addMesh(root, new THREE.CylinderGeometry(0.14, 0.15, 0.06, 16), M.charcoal, 0, 0.98, 0);

  // Koper Instrumen Seismograf Lapangan (Pelicase Kuning + Layar Waveform + Antena Telemetri)
  const unit = new THREE.Group();
  unit.position.set(0, 1.02, 0);
  root.add(unit);
  addMesh(unit, new THREE.BoxGeometry(0.44, 0.16, 0.34), M.yellow, 0, 0.08, 0);
  const lid = new THREE.Group();
  lid.position.set(0, 0.16, -0.16);
  lid.rotation.x = -1.08;
  unit.add(lid);
  addMesh(lid, new THREE.BoxGeometry(0.44, 0.05, 0.34), M.yellowDark, 0, 0.025, 0.17);
  addMesh(lid, new THREE.BoxGeometry(0.34, 0.015, 0.24), M.screen, 0, -0.005, 0.17);
  // Antena telemetri vertikal + lampu indikator hijau/kuning
  addMesh(unit, new THREE.CylinderGeometry(0.008, 0.012, 0.62, 8), M.charcoal, 0.18, 0.45, -0.12);
  addMesh(unit, new THREE.SphereGeometry(0.026, 10, 10), M.beacon, -0.15, 0.18, 0.11);

  // Geophone 3-Axis Sensor Puck tertancap di permukaan batuan + kabel sinyal
  const geoPos = new THREE.Vector3(0.68, 0.05, 0.36);
  addMesh(root, new THREE.CylinderGeometry(0.11, 0.12, 0.10, 16), M.orange, geoPos.x, geoPos.y, geoPos.z);
  addMesh(root, new THREE.CylinderGeometry(0.03, 0.03, 0.06, 10), M.steel, geoPos.x, geoPos.y + 0.07, geoPos.z);
  const cable = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, 1.02, 0.12),
    new THREE.Vector3(0.32, 0.38, 0.24),
    new THREE.Vector3(0.48, 0.04, 0.30),
    new THREE.Vector3(geoPos.x - 0.08, 0.05, geoPos.z),
  ]);
  addMesh(root, new THREE.TubeGeometry(cable, 16, 0.012, 6, false), M.charcoal);

  return root;
}

/* ═══════════════════════ 4. FRACTURED POLYHEDRAL ROCK GENERATOR ═══════════════════════ */

/**
 * Menghasilkan geometri bongkahan batuan patahan geologis non-uniform (dengan bidang belah datar & rusuk tajam,
 * bukan bola mulus dan bebas duplikasi).
 */
export function buildFracturedRockGeo(
  seed: number,
  rx = 1,
  ry = 0.78,
  rz = 0.92,
  subdiv = 2
): THREE.BufferGeometry {
  const rnd = seeded(seed);
  const g = new THREE.IcosahedronGeometry(1, subdiv);
  const pos = g.attributes.position as THREE.BufferAttribute;

  // 8 bidang belah acak (fracture cleavage planes) untuk memotong permukaan menjadi faset batuan alami
  const planes: Array<{ nx: number; ny: number; nz: number; d: number }> = [];
  for (let p = 0; p < 8; p++) {
    const th = rnd() * Math.PI * 2;
    const ph = Math.acos(2 * rnd() - 1);
    const nx = Math.sin(ph) * Math.cos(th);
    const ny = Math.cos(ph);
    const nz = Math.sin(ph) * Math.sin(th);
    planes.push({ nx, ny, nz, d: 0.68 + rnd() * 0.28 });
  }

  const p0 = rnd() * 6.28;
  const p1 = rnd() * 6.28;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Pemotongan faset bidang belah (planar rock cleavage)
    for (const pl of planes) {
      const dot = x * pl.nx + y * pl.ny + z * pl.nz;
      if (dot > pl.d) {
        const excess = (dot - pl.d) * 0.82;
        x -= pl.nx * excess;
        y -= pl.ny * excess;
        z -= pl.nz * excess;
      }
    }
    // Lapisan kekasaran mikro & asimetri batuan
    const crag =
      1 +
      0.11 * Math.sin(x * 4.3 + p0) * Math.cos(z * 3.9 + p1) +
      0.06 * Math.sin(y * 7.1 - x * 5.2);
    // Dasar agak lebih rata agar bongkahan menapak stabil di tanah/muckpile (tidak melayang bulat)
    const flatBase = y < -0.52 ? -0.52 + (y + 0.52) * 0.28 : y;
    pos.setXYZ(i, x * rx * crag, flatBase * ry * crag, z * rz * crag);
  }
  g.computeVertexNormals();
  return g;
}

export function makeRockVariantMat(toneHex: number, seedTag: string): THREE.MeshStandardMaterial {
  return texMat(rockTex(), { rough: 0.94, metal: 0.03, color: toneHex, bump: paintBump(), bumpScale: 0.55 + (seedTag.length % 3) * 0.1 });
}
