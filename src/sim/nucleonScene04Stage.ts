/**
 * nucleonScene04Stage.ts — Panggung Studio Analisis Ilmiah 3D Scene 4 ("Adu Kepadatan Energi: Baterai vs Bensin vs Nuklir" · 04:00–05:30).
 *
 * Seluruh 7 Shot naskah diwujudkan penuh dalam 3D deterministik bertekstur PBR di dalam Studio Gelap CAD Grid Act 2
 * (berlokasi terisolasi di `S04_ORIGIN` & hanya aktif saat proyek `wi01_s04_energy_density` dipilih):
 *   • Zona A (Meja Skala 1:1 — Shot 4.1, 4.2, 4.3, 4.5B):
 *       - Kiri: Paket baterai EV berbingkai aluminium 144 sel silinder 4680 + tutup hidrolik terangkat + bodi hologram EV +
 *               timbangan digital `500 KG` + kabel CCS + bar pengisian merayap (`30–45 MENIT`) + batang pendek `0,9 MJ/kg`.
 *       - Tengah: Tangki bensin 50 L tembus pandang + nozel SPBU mengalirkan cairan emas naik penuh 3 detik (`3 MENIT`) +
 *               timbangan turun `37 KG` + batang emas melesat 50× lebih tinggi (`45 MJ/kg`).
 *       - Kanan: Pelet keramik uranium hitam `10 GRAM` (1 cm) di atas plinth titanium + kolom cahaya cyan `82.000.000 MJ/kg` menembus atap!
 *   • Zona B (Ruang Kuantum Mikroskopis — Shot 4.4 & 4.5A):
 *       - Reaksi kimia: 2 atom dengan inti pusat diam tak berubah & elektron biru meloncat antar-kulit luar via busur listrik.
 *       - Fisi Uranium-235: gugus 140+ proton/neutron rapat ditabrak neutron tunggal → bergetar, terbelah dua (Ba-141 + Kr-92),
 *         ledakan gelombang panas menyilaukan + 3 neutron sekunder terpental dengan jejak komet cyan!
 *   • Zona C (Panggung Perbandingan Skala 1:1 Ekstrem — Shot 4.6):
 *       - Ujung jari manusia pahatan di samping pelet uranium 1 cm (`10 GRAM`), menarik mundur menampakkan gunungan nyata
 *         1 ton bongkahan batu bara (~160 bongkah) & dinding tumpukan 24 drum baja bensin 200 L setinggi gedung kecil!
 *   • Zona D (Tiga Jalur Uji Efisiensi Dyno — Shot 4.7 menuju Scene 5):
 *       - Tiga jalur uji bercahaya sejajar berisi siluet hologram 3D Mobil Baterai, Mobil Bensin, & Nucleon X-1 siap diadu.
 */
import * as THREE from 'three';
import {
  buildElectricFastback,
  buildGasolineSedan,
  buildNucleonX1,
} from './vehicles/nucleonVehicles';
import { steelTex, paintTex, concreteTex, rubberTex, texMat } from './vehicles/textures';

export const NW_S04_ID = 'wi01_s04_energy_density';

/** Titik asal terisolasi Studio Analisis Ilmiah Act 2 (100% terpisah dari kota, tol, gunung, & showroom). */
export const S04_ORIGIN = { x: -480, y: 80, z: 420 } as const;

/** Garis waktu bersama Scene 4 (108.0 detik = 2592 frame @ 24 fps, sinkron 100% tepat ke 9 kalimat VO verbatim!). */
export const NW_S04_T = {
  duration: 108.0,
  s41End: 8.75, // L1 (0.50→8.32): Tiga wadah turun sejajar di meja studio
  s42End: 34.95, // L2+L3 (9.17→34.53): Baterai EV 144 sel + bodi EV transparan + 500 KG + 0,9 MJ/kg + charger CCS
  s43End: 62.9, // L4+L5 (35.38→62.48): Tangki bensin 50 L + nozel 3 menit + 37 KG + batang 50× (45 MJ/kg)
  s44End: 71.9, // L6 (63.33→71.47): Macro kuantum reaksi kimia (elektron luar berpindah, inti diam)
  s45FissionEnd: 77.1, // L7 bagian A (72.33→77.10): Slow-mo fisi inti Uranium-235
  s45End: 79.8, // L7 bagian B (77.10→79.36): Whip-tilt kolom energi nuklir 82.000.000 MJ/kg menembus atap
  s46End: 89.7, // L8 (80.21→89.28): Macro ujung jari + pelet 10g → rapid zoom-out 1 ton batu bara & 24 drum bensin
  // Shot 4.7: 89.70 → 108.00 s (L9 90.13→106.16: 3 jalur uji dyno hologram EV vs Bensin vs Nucleon X-1)
} as const;

export interface Scene04Controller {
  group: THREE.Group;
  update: (t: number, isScene4: boolean) => void;
  dispose: () => void;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** Panel data 3D tipis yang menempel di dunia studio (nol overlay 2D layar). */
function makeStudioPlaque(
  title: string,
  bigVal: string,
  sub: string,
  w: number,
  h: number,
  accentHex: string
): { mesh: THREE.Mesh; tex: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 224;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(7,12,24,0.94)';
  ctx.fillRect(0, 0, 640, 224);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 7;
  ctx.strokeRect(6, 6, 628, 212);
  ctx.fillStyle = accentHex;
  ctx.fillRect(16, 20, 10, 184);
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 26px "Segoe UI", Arial';
  ctx.textAlign = 'left';
  ctx.fillText(title, 44, 58, 570);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 54px "Arial Black", Arial';
  ctx.fillText(bigVal, 44, 134, 570);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 24px "Segoe UI", Arial';
  ctx.fillText(sub, 44, 186, 570);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
  );
  return { mesh, tex };
}

/** Gambar layar timbangan digital LED hidup (bisa berubah angka `0 → 500 KG` atau `37 KG` atau `0,01 KG`). */
function drawScaleDisplay(
  ctx: CanvasRenderingContext2D,
  label: string,
  valStr: string,
  accentHex: string,
  extraLine?: string,
  barFrac?: number
) {
  const W = 512;
  const H = 192;
  ctx.fillStyle = '#060b16';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 22px "Segoe UI", Arial';
  ctx.textAlign = 'left';
  ctx.fillText(label, 24, 42);
  ctx.fillStyle = accentHex;
  ctx.font = '900 66px "Arial Black", Arial';
  ctx.fillText(valStr, 24, 118, 460);
  if (extraLine) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 22px "Segoe UI", Arial';
    ctx.fillText(extraLine, 24, 162, 290);
  }
  if (barFrac !== undefined) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(320, 140, 168, 26);
    ctx.fillStyle = accentHex;
    ctx.fillRect(323, 143, Math.max(4, Math.round(162 * clamp01(barFrac))), 20);
  }
}

/** Ubah seluruh mesh sebuah kendaraan menjadi siluet hologram transparan menyala halus. */
function makeCarHologram(root: THREE.Object3D, hex: number): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.35,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.material = mat;
      m.castShadow = false;
      m.receiveShadow = false;
    }
  });
  return mat;
}

/** Buat satu drum baja bensin 200 liter realistis (silinder beralur 2 cincin + tutup atas + label bahaya). */
function buildFuelDrum(
  drumMat: THREE.Material,
  stripeMat: THREE.Material,
  capMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.88, 16), drumMat);
  body.position.y = 0.44;
  body.castShadow = true;
  g.add(body);
  const midBand = new THREE.Mesh(new THREE.CylinderGeometry(0.296, 0.296, 0.24, 16), stripeMat);
  midBand.position.y = 0.44;
  g.add(midBand);
  for (const ry of [0.28, 0.60, 0.87, 0.015]) {
    const chime = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.014, 8, 18), capMat);
    chime.rotation.x = Math.PI / 2;
    chime.position.y = ry;
    g.add(chime);
  }
  const bung = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 10), capMat);
  bung.position.set(0.14, 0.89, 0.05);
  g.add(bung);
  return g;
}

export function buildNucleonScene04Stage(parent: THREE.Group): Scene04Controller {
  const root = new THREE.Group();
  root.name = 'NucleonScene04Studio';
  root.position.set(S04_ORIGIN.x, S04_ORIGIN.y, S04_ORIGIN.z);
  root.userData.noMerge = true;
  root.visible = false;
  parent.add(root);

  const disposableTex: THREE.Texture[] = [];

  // Material PBR studio teknis gelap bertekstur
  const darkMetal = texMat(steelTex(true), { color: 0x263142, rough: 0.34, metal: 0.84 });
  const brushedAl = texMat(steelTex(false), { color: 0xd8e3f0, rough: 0.24, metal: 0.9 });
  const copperMat = texMat(paintTex(0xd97742, 0.08, 's04_cu'), { rough: 0.28, metal: 0.86 });
  const rubberMat = texMat(rubberTex(), { rough: 0.84, metal: 0.06 });
  const tableTopMat = texMat(concreteTex(), { color: 0x1e2736, rough: 0.42, metal: 0.24, repeat: [6, 2] });
  const hvOrangeMat = texMat(paintTex(0xf97316, 0.05, 's04_hv'), { rough: 0.35, metal: 0.2 });
  const redPaint = texMat(paintTex(0xdc2626, 0.06, 's04_red'), { rough: 0.34, metal: 0.3 });
  const amberStripe = texMat(paintTex(0xf59e0b, 0.05, 's04_amb'), { rough: 0.38, metal: 0.2 });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.6,
    roughness: 0.16,
  });
  const amberGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const softboxMat = new THREE.MeshBasicMaterial({ color: 0xe2f1ff });

  /* ═══════════════════════ 0. RUANG STUDIO GELAP CAD GRID + RIM LIGHTING ═══════════════════════ */
  const hallW = 72;
  const hallH = 44;
  const hallD = 76;
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x070d19,
    roughness: 0.88,
    metalness: 0.1,
    side: THREE.BackSide,
  });
  const studioShell = new THREE.Mesh(new THREE.BoxGeometry(hallW, hallH, hallD), wallMat);
  studioShell.position.set(0, hallH * 0.5 - 0.05, 0);
  root.add(studioShell);

  // Lantai Grid Teknis CAD bercahaya cyan
  const gridC = document.createElement('canvas');
  gridC.width = 512;
  gridC.height = 512;
  const gCtx = gridC.getContext('2d')!;
  gCtx.fillStyle = '#070d19';
  gCtx.fillRect(0, 0, 512, 512);
  gCtx.strokeStyle = 'rgba(56,189,248,0.16)';
  gCtx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    gCtx.beginPath();
    gCtx.moveTo(i, 0);
    gCtx.lineTo(i, 512);
    gCtx.stroke();
    gCtx.beginPath();
    gCtx.moveTo(0, i);
    gCtx.lineTo(512, i);
    gCtx.stroke();
  }
  gCtx.strokeStyle = 'rgba(56,189,248,0.45)';
  gCtx.lineWidth = 4;
  gCtx.strokeRect(2, 2, 508, 508);
  const floorGridTex = new THREE.CanvasTexture(gridC);
  floorGridTex.wrapS = THREE.RepeatWrapping;
  floorGridTex.wrapT = THREE.RepeatWrapping;
  floorGridTex.repeat.set(22, 22);
  floorGridTex.colorSpace = THREE.SRGBColorSpace;
  disposableTex.push(floorGridTex);

  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(hallW - 0.5, hallD - 0.5),
    new THREE.MeshStandardMaterial({ map: floorGridTex, roughness: 0.45, metalness: 0.25 })
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // Strip lampu softbox arsitektural di langit-langit studio (diangkat tinggi ke y=20 agar bersih dari kolom energi!)
  for (const lz of [-22, -8, 10, 22]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(20, 0.14, 0.55), softboxMat);
    box.position.set(0, 20.5, lz);
    root.add(box);
  }
  // Cincin lubang plafon khusus tempat batang energi nuklir `82.000.000 MJ/kg` menembus atap!
  const ceilAperture = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.14, 12, 32), cyanGlowMat);
  ceilAperture.rotation.x = Math.PI / 2;
  ceilAperture.position.set(3.8, 16.2, -1.65);
  root.add(ceilAperture);

  // Pencahayaan studio lokal khusus (key + rim hangat + cyan fill agar logam & cairan berkilau dramatis)
  const keyLight = new THREE.PointLight(0xe0f2fe, 55, 36, 1.4);
  keyLight.position.set(-2, 7.5, 5.5);
  root.add(keyLight);
  const rimLight = new THREE.PointLight(0x38bdf8, 42, 34, 1.4);
  rimLight.position.set(5, 6.5, -5.5);
  root.add(rimLight);
  const quantumLight = new THREE.PointLight(0xfef3c7, 38, 22, 1.3);
  quantumLight.position.set(22, 7.5, 4.5);
  root.add(quantumLight);
  const scaleLight = new THREE.PointLight(0xfff1d6, 75, 42, 1.3);
  scaleLight.position.set(0, 10.0, 14.0);
  root.add(scaleLight);
  const dynoLight = new THREE.PointLight(0xbae6fd, 65, 36, 1.3);
  dynoLight.position.set(0, 8.5, -18.0);
  root.add(dynoLight);

  /* ═══════════════════════ 1. ZONA A — MEJA STUDIO PERBANDINGAN 1:1 (SHOT 4.1, 4.2, 4.3, 4.5B) ═══════════════════════ */
  const benchY = 1.0;
  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.18, 3.8), tableTopMat);
  benchTop.position.set(0, benchY - 0.09, 0);
  benchTop.receiveShadow = true;
  root.add(benchTop);
  const benchTrim = new THREE.Mesh(new THREE.BoxGeometry(13.28, 0.04, 3.88), cyanGlowMat);
  benchTrim.position.set(0, benchY - 0.19, 0);
  root.add(benchTrim);
  for (const lx of [-5.8, -1.9, 1.9, 5.8]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, benchY - 0.18, 2.8), darkMetal);
    leg.position.set(lx, (benchY - 0.18) * 0.5, 0);
    root.add(leg);
  }

  // ── A1. STASIUN KIRI (`x = -3.8`): PAKET BATERAI EV 500 KG (144 SEL SILINDER + TUTUP HIDROLIK + BODI EV HOLOGRAM + CHARGER CCS) ──
  const evBaseX = -3.8;
  const evModule = new THREE.Group();
  evModule.position.set(evBaseX, benchY, 0);
  root.add(evModule);

  // Rangka baki aluminium struktural (`2.15 × 0.22 × 1.48 m`)
  const batTray = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.14, 1.5), darkMetal);
  batTray.position.y = 0.08;
  evModule.add(batTray);
  // Dinding samping ber-sirip pendingin + konektor HV oranye
  for (const sz of [-0.73, 0.73]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.22, 0.06), brushedAl);
    rail.position.set(0, 0.15, sz);
    evModule.add(rail);
  }
  for (const sx of [-1.06, 1.06]) {
    const endWall = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 1.48), brushedAl);
    endWall.position.set(sx, 0.15, 0);
    evModule.add(endWall);
  }
  const hvPort = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.26), hvOrangeMat);
  hvPort.position.set(-1.14, 0.16, 0.25);
  evModule.add(hvPort);

  // 144 Sel Baterai Silinder 4680 Tersusun Rapat (18 × 8) + Jalur Busbar Tembaga!
  const cellGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.16, 10);
  const cellMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.26,
    metalness: 0.82,
  });
  const cellInst = new THREE.InstancedMesh(cellGeo, cellMat, 144);
  const dummy = new THREE.Object3D();
  let ci = 0;
  for (let ix = 0; ix < 18; ix++) {
    for (let iz = 0; iz < 8; iz++) {
      dummy.position.set(-0.92 + ix * 0.108, 0.18, -0.56 + iz * 0.16);
      dummy.updateMatrix();
      cellInst.setMatrixAt(ci++, dummy.matrix);
    }
  }
  cellInst.instanceMatrix.needsUpdate = true;
  evModule.add(cellInst);

  // 4 Batang Busbar Tembaga melintang di atas gugus sel baterai
  for (const bz of [-0.48, -0.16, 0.16, 0.48]) {
    const bus = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.018, 0.032), copperMat);
    bus.position.set(0, 0.265, bz);
    evModule.add(bus);
  }

  // Penutup Aluminium Atas Baterai (terangkat hidrolik pada Shot 4.2 menampakkan seluruh 144 sel!)
  const batLid = new THREE.Group();
  const lidPlate = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.045, 1.46), brushedAl);
  batLid.add(lidPlate);
  for (let rx = -0.8; rx <= 0.81; rx += 0.32) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, 1.38), darkMetal);
    rib.position.set(rx, 0.032, 0);
    batLid.add(rib);
  }
  batLid.position.y = 0.285;
  evModule.add(batLid);

  // Bodi Transparan Mobil Listrik 1:1 muncul sesaat di atas baterai menunjukkan baterai memenuhi seluruh dasar lantai!
  const ghostEvPack = buildElectricFastback(0x38bdf8, 'S04-GHOST-EV');
  ghostEvPack.root.rotation.y = Math.PI * 0.5;
  ghostEvPack.root.scale.setScalar(0.68);
  ghostEvPack.root.position.set(0, -0.14, 0);
  const ghostEvMat = makeCarHologram(ghostEvPack.root, 0x38bdf8);
  ghostEvMat.opacity = 0;
  ghostEvPack.root.visible = false;
  evModule.add(ghostEvPack.root);

  // Kabel Charger CCS + Konektor menancap ke sisi kiri baterai
  const ccsGroup = new THREE.Group();
  const ccsPlug = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.14), darkMetal);
  ccsPlug.position.set(-1.32, 0.16, 0.25);
  ccsGroup.add(ccsPlug);
  const ccsCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-1.42, 0.16, 0.25),
    new THREE.Vector3(-2.1, -0.42, 0.55),
    new THREE.Vector3(-2.45, -0.95, 0.85)
  );
  ccsGroup.add(new THREE.Mesh(new THREE.TubeGeometry(ccsCurve, 14, 0.035, 10, false), rubberMat));
  ccsGroup.visible = false;
  evModule.add(ccsGroup);

  // Timbangan Digital LED Stasiun EV (depan meja, miring ke kamera)
  const evScaleCanvas = document.createElement('canvas');
  evScaleCanvas.width = 512;
  evScaleCanvas.height = 192;
  const evScaleCtx = evScaleCanvas.getContext('2d')!;
  drawScaleDisplay(evScaleCtx, 'TIMBANGAN BATERAI EV', '0 KG', '#38bdf8', 'CHARGING: 0%', 0);
  const evScaleTex = new THREE.CanvasTexture(evScaleCanvas);
  evScaleTex.colorSpace = THREE.SRGBColorSpace;
  disposableTex.push(evScaleTex);
  const evScaleMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 0.66),
    new THREE.MeshBasicMaterial({ map: evScaleTex })
  );
  evScaleMesh.position.set(evBaseX, benchY + 0.34, 1.56);
  evScaleMesh.rotation.x = -0.35;
  root.add(evScaleMesh);

  // Batang Grafik Kepadatan Energi EV (`0,9 MJ/kg` — super pendek 0.18 m!)
  const evBarMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.4, roughness: 0.2 });
  const evBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.0, 0.56), evBarMat);
  evBar.position.set(evBaseX, benchY, -1.65);
  evBar.scale.y = 0.001;
  root.add(evBar);
  const evBarPlaque = makeStudioPlaque('BATERAI LITHIUM-ION', '0,9 MJ/kg', 'BERAT 400–600 KG · ISI 30–45 MNT', 2.2, 0.78, '#38bdf8');
  disposableTex.push(evBarPlaque.tex);
  evBarPlaque.mesh.position.set(evBaseX, benchY + 1.05, -1.65);
  evBarPlaque.mesh.visible = false;
  root.add(evBarPlaque.mesh);

  // ── A2. STASIUN TENGAH (`x = 0.0`): TANGKI BENSIN 50 LITER TEMBUS PANDANG + NOZEL SPBU + BATANG 50× (`45 MJ/kg`) ──
  const gasModule = new THREE.Group();
  gasModule.position.set(0, benchY, 0);
  root.add(gasModule);

  // Cangkang tangki polikarbonat 50 L tembus pandang + 2 sabuk pengikat baja + pipa pengisian
  const tankGlassMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const tankShell = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.58, 0.68), tankGlassMat);
  tankShell.position.y = 0.34;
  gasModule.add(tankShell);
  const tankEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.12, 0.58, 0.68)),
    new THREE.LineBasicMaterial({ color: 0xfbbf24 })
  );
  tankEdges.position.y = 0.34;
  gasModule.add(tankEdges);
  for (const sx of [-0.34, 0.34]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.61, 0.72), darkMetal);
    strap.position.set(sx, 0.34, 0);
    gasModule.add(strap);
  }
  const fillerNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.22, 16), brushedAl);
  fillerNeck.position.set(0.32, 0.72, 0);
  gasModule.add(fillerNeck);

  // Volume Cairan Bensin Kuning Keemasan di dalam tangki (naik mulus 0% → 100% dalam 3 detik simulasi!)
  const fuelLiquidMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.86,
  });
  const fuelLiquid = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.52, 0.62), fuelLiquidMat);
  fuelLiquid.position.y = 0.08;
  fuelLiquid.scale.y = 0.01;
  gasModule.add(fuelLiquid);

  // Nozel SPBU pahatan (gagang merah + moncong aluminium miring masuk lubang + aliran cairan emas!)
  const nozzleGroup = new THREE.Group();
  nozzleGroup.position.set(0.56, 1.05, 0);
  gasModule.add(nozzleGroup);
  const nozBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.08), redPaint);
  nozzleGroup.add(nozBody);
  const nozHandle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.05), darkMetal);
  nozHandle.position.set(0.04, -0.1, 0);
  nozzleGroup.add(nozHandle);
  const nozSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.34, 12), brushedAl);
  nozSpout.position.set(-0.22, -0.12, 0);
  nozSpout.rotation.z = -0.68;
  nozzleGroup.add(nozSpout);
  const pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.54, 10), amberGlowMat);
  pourStream.position.set(-0.26, -0.48, 0);
  pourStream.visible = false;
  nozzleGroup.add(pourStream);
  nozzleGroup.visible = false;

  // Timbangan Digital LED Stasiun Bensin (`37 KG · 50 LITER · ISI 3 MENIT!`)
  const gasScaleCanvas = document.createElement('canvas');
  gasScaleCanvas.width = 512;
  gasScaleCanvas.height = 192;
  const gasScaleCtx = gasScaleCanvas.getContext('2d')!;
  drawScaleDisplay(gasScaleCtx, 'TIMBANGAN TANGKI 50 LITER', '0 KG', '#f59e0b', 'ISI SPBU: 00:00 MNT', 0);
  const gasScaleTex = new THREE.CanvasTexture(gasScaleCanvas);
  gasScaleTex.colorSpace = THREE.SRGBColorSpace;
  disposableTex.push(gasScaleTex);
  const gasScaleMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 0.66),
    new THREE.MeshBasicMaterial({ map: gasScaleTex })
  );
  gasScaleMesh.position.set(0, benchY + 0.34, 1.56);
  gasScaleMesh.rotation.x = -0.35;
  root.add(gasScaleMesh);

  // Batang Grafik Kepadatan Energi Bensin (`45 MJ/kg` = 50× LEBIH TINGGI dari `0.18 m` = `9.0 m`!!)
  const gasBar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.0, 0.62), amberGlowMat);
  gasBar.position.set(0, benchY, -1.65);
  gasBar.scale.y = 0.001;
  root.add(gasBar);
  const gasBarPlaque = makeStudioPlaque('BENSIN · 50× BATERAI!', '45 MJ/kg', 'TANGKI 37 KG · 600–800 KM · 3 MENIT', 2.6, 0.92, '#f59e0b');
  disposableTex.push(gasBarPlaque.tex);
  gasBarPlaque.mesh.position.set(0, benchY + 9.7, -1.65);
  gasBarPlaque.mesh.visible = false;
  root.add(gasBarPlaque.mesh);

  // ── A3. STASIUN KANAN (`x = +3.8`): PELET KERAMIK URANIUM-235 (`10 GRAM`) + KOLOM ENERGI MENEMBUS ATAP (`82.000.000 MJ/kg`) ──
  const nucBaseX = 3.8;
  const nucModule = new THREE.Group();
  nucModule.position.set(nucBaseX, benchY, 0);
  root.add(nucModule);

  // Alas baja presisi bertingkat + cincin kalibrasi cyan
  const pedA = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.1, 28), darkMetal);
  pedA.position.y = 0.05;
  nucModule.add(pedA);
  const pedB = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 28), brushedAl);
  pedB.position.y = 0.14;
  nucModule.add(pedB);
  const pedGlow = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 10, 32), cyanGlowMat);
  pedGlow.rotation.x = Math.PI / 2;
  pedGlow.position.y = 0.18;
  nucModule.add(pedGlow);

  // Pelet keramik uranium hitam mungil (sedikit diperjelas di meja skala 1:1 dengan cincin sorot mikroskopis)
  const pelletMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.55 });
  const deskPellet = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.055, 18), pelletMat);
  deskPellet.position.y = 0.21;
  nucModule.add(deskPellet);

  const nucScaleCanvas = document.createElement('canvas');
  nucScaleCanvas.width = 512;
  nucScaleCanvas.height = 192;
  const nucScaleCtx = nucScaleCanvas.getContext('2d')!;
  drawScaleDisplay(nucScaleCtx, 'PELET URANIUM-235 (UO2)', '10 GRAM', '#38bdf8', 'SEUKURAN UJUNG JARI');
  const nucScaleTex = new THREE.CanvasTexture(nucScaleCanvas);
  nucScaleTex.colorSpace = THREE.SRGBColorSpace;
  disposableTex.push(nucScaleTex);
  const nucScaleMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 0.66),
    new THREE.MeshBasicMaterial({ map: nucScaleTex })
  );
  nucScaleMesh.position.set(nucBaseX, benchY + 0.34, 1.56);
  nucScaleMesh.rotation.x = -0.35;
  root.add(nucScaleMesh);

  // Kolom Energi Nuklir Raksasa menembus atap studio (`height → 28 m` pada Shot 4.5B!)
  const nucBeamMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.6,
    roughness: 0.1,
  });
  const nucBar = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 1.0, 24), nucBeamMat);
  nucBar.position.set(nucBaseX, benchY, -1.65);
  nucBar.scale.y = 0.001;
  root.add(nucBar);

  const nucBarPlaque = makeStudioPlaque('FISI INTI URANIUM-235', '82.000.000 MJ/kg', 'JUTAAN KALI LEBIH PADAT · MENEMBUS ATAP!', 4.2, 1.32, '#38bdf8');
  disposableTex.push(nucBarPlaque.tex);
  nucBarPlaque.mesh.position.set(nucBaseX + 2.75, benchY + 11.4, -0.8);
  nucBarPlaque.mesh.visible = false;
  root.add(nucBarPlaque.mesh);

  /* ═══════════════════════ 2. ZONA B — RUANG KUANTUM MIKROSKOPIS (`x = +22, y = 4.5, z = 0`, SHOT 4.4 & 4.5A) ═══════════════════════ */
  const qOrigin = new THREE.Group();
  qOrigin.position.set(22, 4.5, 0);
  root.add(qOrigin);

  // 2A. REAKSI KIMIA (Shot 4.4): 2 Atom dengan Inti Pusat Diam Tak Berubah & Elektron Biru Berpindah Antar-Kulit Luar!
  const chemGroup = new THREE.Group();
  qOrigin.add(chemGroup);

  const nucCoreStaticMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x9a3412, emissiveIntensity: 0.8, roughness: 0.3 });
  const orbitRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35 });
  const electronMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 2.2, roughness: 0.1 });

  const chemElectrons: Array<{ mesh: THREE.Mesh; cx: number; r: number; speed: number; phase: number; tiltX: number; tiltZ: number }> = [];
  for (const ax of [-1.25, 1.25]) {
    // Inti atom padat di tengah (100% diam!)
    const coreG = new THREE.Group();
    coreG.position.x = ax;
    chemGroup.add(coreG);
    for (let k = 0; k < 14; k++) {
      const phi = Math.acos(1 - (2 * (k + 0.5)) / 14);
      const th = k * 2.4;
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), k % 2 === 0 ? nucCoreStaticMat : darkMetal);
      sp.position.set(0.16 * Math.sin(phi) * Math.cos(th), 0.16 * Math.cos(phi), 0.16 * Math.sin(phi) * Math.sin(th));
      coreG.add(sp);
    }
    // 3 Cincin lintasan elektron miring + elektron bercahaya biru
    for (const [ri, [rad, tx, tz]] of ([
      [0.72, 0.35, 0.2],
      [1.05, -0.45, 0.55],
      [1.05, 0.52, -0.45],
    ] as const).entries()) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.012, 8, 48), orbitRingMat);
      ring.position.x = ax;
      ring.rotation.set(tx, 0, tz);
      chemGroup.add(ring);
      for (let e = 0; e < 2; e++) {
        const em = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), electronMat);
        chemGroup.add(em);
        chemElectrons.push({ mesh: em, cx: ax, r: rad, speed: 2.4 + ri * 0.7, phase: e * Math.PI + ri * 1.1 + ax, tiltX: tx, tiltZ: tz });
      }
    }
  }
  // 2 Elektron Valensi yang Melompat Bolak-Balik Antar-Molekul (menunjukkan ikatan kimia murni di kulit terluar!)
  const valenceA = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), electronMat);
  const valenceB = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), electronMat);
  chemGroup.add(valenceA, valenceB);
  const chemBridgeCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.32, 0.45, 0),
    new THREE.Vector3(0, 0.72, 0.18),
    new THREE.Vector3(0.32, 0.45, 0)
  );
  chemGroup.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(chemBridgeCurve, 18, 0.018, 8, false),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
    )
  );
  const chemPlaque = makeStudioPlaque('REAKSI KIMIA (BATERAI & BENSIN)', 'HANYA GESER ELEKTRON', 'INTI ATOM TETAP DIAM · ENERGI TERBATAS', 2.8, 0.85, '#38bdf8');
  disposableTex.push(chemPlaque.tex);
  chemPlaque.mesh.position.set(0, 1.62, 0);
  chemGroup.add(chemPlaque.mesh);

  // 2B. FISI INTI URANIUM-235 (Shot 4.5A): Gugus 128 Proton/Neutron → Ditabrak Neutron Tunggal → Terbelah + Shockwave!
  const fissionGroup = new THREE.Group();
  fissionGroup.visible = false;
  qOrigin.add(fissionGroup);

  const protonMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.9, roughness: 0.24 });
  const neutronMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, emissive: 0x1e3a5f, emissiveIntensity: 0.65, roughness: 0.28, metalness: 0.5 });

  // Dua belahan gugus inti (menyatu menjadi 1 gugus bulat U-235 sebelum tumbukan, lalu terbelah keras menjadi Ba-141 & Kr-92!)
  const halfLeft = new THREE.Group();
  const halfRight = new THREE.Group();
  fissionGroup.add(halfLeft, halfRight);
  const nucSphGeo = new THREE.SphereGeometry(0.115, 10, 10);
  for (let i = 0; i < 120; i++) {
    // Distribusi Fibonacci bulat rapat
    const layer = 0.18 + 0.56 * Math.cbrt((i + 0.5) / 120);
    const phi = Math.acos(1 - (2 * ((i * 7 + 3) % 120 + 0.5)) / 120);
    const th = i * 2.39996;
    const x = layer * Math.sin(phi) * Math.cos(th);
    const y = layer * Math.cos(phi);
    const z = layer * Math.sin(phi) * Math.sin(th);
    const sp = new THREE.Mesh(nucSphGeo, i % 3 === 0 ? protonMat : neutronMat);
    sp.position.set(x, y, z);
    if (x < 0) halfLeft.add(sp);
    else halfRight.add(sp);
  }

  // Neutron penembak tunggal melesat dari kiri menuju jantung inti
  const incNeutronMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x38bdf8, emissiveIntensity: 3.0 });
  const incNeutron = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 14), incNeutronMat);
  const incTrail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.08, 1.35, 10), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 }));
  incTrail.rotation.z = Math.PI / 2;
  incTrail.position.x = -0.68;
  incNeutron.add(incTrail);
  fissionGroup.add(incNeutron);

  // 3 Neutron baru hasil belahan terpental ke segala arah + Gelombang Ledakan Energi Panas
  const secNeutrons: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const sn = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), incNeutronMat);
    sn.visible = false;
    fissionGroup.add(sn);
    secNeutrons.push(sn);
  }
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0, depthWrite: false });
  const flashSphere = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 18), flashMat);
  fissionGroup.add(flashSphere);
  const shockMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.0, 48), shockMat);
  fissionGroup.add(shockRing);

  const fisPlaque = makeStudioPlaque('FISI INTI URANIUM-235', 'MEMBELAH INTI ATOM!', 'ENERGI MELEDAK JUTAAN KALI LIPAT', 2.9, 0.86, '#f59e0b');
  disposableTex.push(fisPlaque.tex);
  fisPlaque.mesh.position.set(0, 1.62, 0);
  fissionGroup.add(fisPlaque.mesh);

  /* ═══════════════════════ 3. ZONA C — SKALA 1:1 EKSTREM: JARI + PELET 10g vs 1 TON BATU BARA & 24 DRUM BENSIN (SHOT 4.6) ═══════════════════════ */
  const scaleGroup = new THREE.Group();
  scaleGroup.position.set(0, 0, 18);
  root.add(scaleGroup);

  // Alas makro depan (`z = -5.5` lokal → `z = 12.5` studio): Pelet Uranium 1 cm + Ujung Jari Manusia Pahatan!
  const macroPed = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.0, 24), darkMetal);
  macroPed.position.set(0, 0.5, -5.5);
  scaleGroup.add(macroPed);
  const macroTop = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.04, 24), brushedAl);
  macroTop.position.set(0, 1.02, -5.5);
  scaleGroup.add(macroTop);

  // Pelet keramik uranium hitam tepat 1,4 cm tinggi (`10 GRAM`) di atas plinth depan
  const macroPellet = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.022, 18), pelletMat);
  macroPellet.position.set(-0.022, 1.051, -5.5);
  scaleGroup.add(macroPellet);

  // Ujung jari telunjuk manusia berpahatan di sebelah pelet sebagai pembanding ukuran 1:1 nyata!
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe5b293, roughness: 0.62, metalness: 0.04 });
  const nailMat = new THREE.MeshStandardMaterial({ color: 0xf7d6c3, roughness: 0.26, metalness: 0.08 });
  const fingerG = new THREE.Group();
  fingerG.position.set(0.032, 1.055, -5.5);
  fingerG.rotation.z = 0.22;
  scaleGroup.add(fingerG);
  const fTip = new THREE.Mesh(new THREE.SphereGeometry(0.013, 14, 14), skinMat);
  fTip.position.set(-0.025, 0.008, 0);
  fingerG.add(fTip);
  const fSeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.075, 14), skinMat);
  fSeg1.rotation.z = Math.PI / 2;
  fSeg1.position.set(0.012, 0.008, 0);
  fingerG.add(fSeg1);
  const fNail = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.004, 0.014), nailMat);
  fNail.position.set(-0.02, 0.02, 0);
  fingerG.add(fNail);

  const pelletTinyPlaque = makeStudioPlaque('1 PELET URANIUM', '10 GRAM', 'SEUKURAN UJUNG JARI', 0.165, 0.058, '#38bdf8');
  disposableTex.push(pelletTinyPlaque.tex);
  pelletTinyPlaque.mesh.position.set(0, 1.115, -5.48);
  pelletTinyPlaque.mesh.rotation.y = Math.PI; // menghadap -Z ke arah kamera Shot 4.6 (nol teks terbalik!)
  scaleGroup.add(pelletTinyPlaque.mesh);

  // Gunungan Nyata 1 TON BATU BARA (`x = -4.6, z = +3.5` lokal) — 150 bongkah batu bara antrasit berkilau!
  const coalGroup = new THREE.Group();
  coalGroup.position.set(-4.6, 0, 3.2);
  scaleGroup.add(coalGroup);
  const coalPallet = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 5.4), darkMetal);
  coalPallet.position.y = 0.09;
  coalGroup.add(coalPallet);

  const coalGeo = new THREE.DodecahedronGeometry(0.38, 0);
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.48, metalness: 0.35 });
  const coalInst = new THREE.InstancedMesh(coalGeo, coalMat, 160);
  for (let i = 0; i < 160; i++) {
    const ring = Math.sqrt(i / 160);
    const ang = i * 2.39996;
    const r = ring * 2.85;
    const hMax = Math.max(0.25, 3.35 * (1 - ring * 0.88));
    const y = 0.22 + ((i * 17) % 100) / 100 * hMax;
    dummy.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r * 0.78);
    dummy.rotation.set(i * 0.7, i * 1.3, i * 0.4);
    dummy.scale.set(0.75 + (i % 5) * 0.18, 0.65 + (i % 3) * 0.22, 0.75 + (i % 4) * 0.17);
    dummy.updateMatrix();
    coalInst.setMatrixAt(i, dummy.matrix);
  }
  coalInst.instanceMatrix.needsUpdate = true;
  coalInst.castShadow = true;
  coalGroup.add(coalInst);

  const coalPlaque = makeStudioPlaque('SETARA DENGAN', '1 TON BATU BARA', '1.000 KG BAHAN BAKAR FOSIL PADAT', 4.6, 1.5, '#f59e0b');
  disposableTex.push(coalPlaque.tex);
  coalPlaque.mesh.position.set(0, 4.75, 0);
  coalPlaque.mesh.rotation.y = Math.PI;
  coalGroup.add(coalPlaque.mesh);

  // Dinding Tumpukan 24 DRUM BAJA BENSIN 200 LITER (`x = +4.6, z = +3.2` lokal — 4 baris × 3 tinggi × 2 lapis = 4.800 L!)
  const drumsGroup = new THREE.Group();
  drumsGroup.position.set(4.6, 0, 3.2);
  scaleGroup.add(drumsGroup);
  const drumPallet = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 3.2), darkMetal);
  drumPallet.position.y = 0.09;
  drumsGroup.add(drumPallet);
  for (let ly = 0; ly < 4; ly++) {
    const cols = 4 - Math.floor(ly / 2);
    for (let ix = 0; ix < cols; ix++) {
      for (let iz = 0; iz < 2; iz++) {
        const drum = buildFuelDrum(redPaint, amberStripe, brushedAl);
        drum.position.set(-((cols - 1) * 0.5) * 0.74 + ix * 0.74, 0.18 + ly * 0.89, -0.4 + iz * 0.8);
        drumsGroup.add(drum);
      }
    }
  }
  const drumPlaque = makeStudioPlaque('ATAU SETARA', 'RIBUAN LITER BENSIN', 'TUMPUKAN DRUM 200 L SETINGGI GEDUNG', 4.8, 1.5, '#ef4444');
  disposableTex.push(drumPlaque.tex);
  drumPlaque.mesh.position.set(0, 4.75, 0);
  drumPlaque.mesh.rotation.y = Math.PI;
  drumsGroup.add(drumPlaque.mesh);

  /* ═══════════════════════ 4. ZONA D — TIGA JALUR UJI EFISIENSI HOLOGRAM (SHOT 4.7 MENUJU SCENE 5!) ═══════════════════════ */
  const dynoGroup = new THREE.Group();
  dynoGroup.position.set(0, 0, -22);
  root.add(dynoGroup);

  const laneSpecs: Array<{ x: number; title: string; big: string; sub: string; hex: number; hexStr: string; build: () => { root: THREE.Group } }> = [
    { x: -5.2, title: 'JALUR UJI #1', big: 'MOBIL BATERAI', sub: '0,9 MJ/kg · MENGAPA RESPONSIF?', hex: 0x38bdf8, hexStr: '#38bdf8', build: () => buildElectricFastback(0x38bdf8, 'S04-DYNO-EV') },
    { x: 0.0, title: 'JALUR UJI #2', big: 'MOBIL BENSIN', sub: '45 MJ/kg · KE MANA ENERGINYA?', hex: 0xf59e0b, hexStr: '#f59e0b', build: () => buildGasolineSedan(0xf59e0b, 'S04-DYNO-GAS') },
    { x: 5.2, title: 'JALUR UJI #3', big: 'NUCLEON X-1', sub: '82.000.000 MJ/kg · SEPRAKTIS BATERAI?', hex: 0x22d3ee, hexStr: '#22d3ee', build: () => buildNucleonX1(0x22d3ee, 'S04-DYNO-NX') },
  ];

  const dynoHoloMats: THREE.MeshStandardMaterial[] = [];
  const dynoRollers: THREE.Mesh[] = [];
  for (const ls of laneSpecs) {
    const laneMat = new THREE.MeshBasicMaterial({ color: ls.hex, transparent: true, opacity: 0.85 });
    // Pita rel jalur uji kiri & kanan sepanjang 14 m
    for (const sx of [-1.45, 1.45]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 14.0), laneMat);
      strip.position.set(ls.x + sx, 0.025, 0);
      dynoGroup.add(strip);
    }
    // Rol dyno baja di bawah roda
    for (const rz of [-1.5, 1.5]) {
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 2.5, 16), brushedAl);
      roller.rotation.z = Math.PI / 2;
      roller.position.set(ls.x, 0.14, rz);
      dynoGroup.add(roller);
      dynoRollers.push(roller);
    }
    const built = ls.build();
    built.root.position.set(ls.x, 0.16, 0);
    const hm = makeCarHologram(built.root, ls.hex);
    dynoHoloMats.push(hm);
    dynoGroup.add(built.root);

    const pl = makeStudioPlaque(ls.title, ls.big, ls.sub, 3.6, 1.12, ls.hexStr);
    disposableTex.push(pl.tex);
    pl.mesh.position.set(ls.x, 3.15, -2.8);
    dynoGroup.add(pl.mesh);
  }

  /* ═══════════════════════ CONTROLLER ANIMASI DETERMINISTIK PER FRAME ═══════════════════════ */
  let lastEvScaleKey = '';
  let lastGasScaleKey = '';

  const update = (t: number, isScene4: boolean) => {
    root.visible = isScene4;
    if (!isScene4) return;

    // ── 1. Shot 4.1 (`0.0 → 8.75 s`): Tiga modul turun sejajar ke atas meja studio ──
    const dropEv = smooth(1.2, 2.8, t);
    const dropGas = smooth(3.0, 4.6, t);
    const dropNuc = smooth(4.8, 6.4, t);
    evModule.position.y = benchY + (1 - dropEv) * 4.5;
    gasModule.position.y = benchY + (1 - dropGas) * 4.5;
    nucModule.position.y = benchY + (1 - dropNuc) * 4.5;

    // ── 2. Shot 4.2 (`8.75 → 34.95 s`): Tutup baterai terangkat → 144 sel + Bodi EV transparan + 500 KG + 0,9 MJ/kg + Charger CCS ──
    const lidU = smooth(10.0, 13.0, t);
    batLid.position.y = 0.285 + lidU * 0.78;
    batLid.rotation.x = -lidU * 0.14;

    const ghostEvIn = smooth(19.5, 22.0, t) * (1 - smooth(31.2, 34.0, t));
    ghostEvPack.root.visible = ghostEvIn > 0.01;
    ghostEvMat.opacity = ghostEvIn * 0.34;

    const weightEvU = smooth(19.2, 23.8, t);
    const kgEv = Math.round(weightEvU * 500);
    const chargeU = smooth(25.0, 34.2, t);
    ccsGroup.visible = t >= 24.4 && t <= 36.0;
    const pctEv = Math.round(chargeU * 42);
    const evScaleKey = `${kgEv}_${pctEv}`;
    if (evScaleKey !== lastEvScaleKey) {
      drawScaleDisplay(
        evScaleCtx,
        'TIMBANGAN BATERAI EV',
        `${kgEv} KG`,
        kgEv >= 400 ? '#ef4444' : '#38bdf8',
        `ISI CCS: ${pctEv}% (30–45 MNT)`,
        chargeU * 0.42
      );
      evScaleTex.needsUpdate = true;
      lastEvScaleKey = evScaleKey;
    }

    const evBarU = smooth(13.2, 16.5, t);
    const evBarH = Math.max(0.002, evBarU * 0.24);
    evBar.scale.y = evBarH;
    evBar.position.y = benchY + evBarH * 0.5;
    evBarPlaque.mesh.visible = evBarU > 0.3;

    // ── 3. Shot 4.3 (`34.95 → 62.90 s`): Nozel SPBU mengisi 50 L cairan emas (3 dtk) + Timbangan `37 KG` + Batang 50× (`45 MJ/kg`) ──
    const nozIn = smooth(36.2, 38.2, t) * (1 - smooth(56.5, 59.0, t));
    nozzleGroup.visible = nozIn > 0.02;
    nozzleGroup.position.set(0.56 + (1 - nozIn) * 0.9, 1.05 + (1 - nozIn) * 0.65, 0);

    const fillU = smooth(38.6, 42.4, t); // 3.8 dtk simulasi = 3 MENIT SPBU penuh!
    pourStream.visible = t >= 38.6 && t <= 42.5;
    const liqH = Math.max(0.01, fillU);
    fuelLiquid.scale.y = liqH;
    fuelLiquid.position.y = 0.08 + liqH * 0.26;

    const kgGas = Math.round(fillU * 37);
    const minGas = Math.floor(fillU * 3);
    const secGas = Math.round((fillU * 3 - minGas) * 60) % 60;
    const gasScaleKey = `${kgGas}_${minGas}_${secGas}`;
    if (gasScaleKey !== lastGasScaleKey) {
      drawScaleDisplay(
        gasScaleCtx,
        'TANGKI BENSIN 50 LITER',
        `${kgGas} KG`,
        '#10b981',
        fillU >= 0.99 ? 'PENUH · 03:00 MENIT ✓' : `MENGISI: 0${minGas}:${String(secGas).padStart(2, '0')} MNT`,
        fillU
      );
      gasScaleTex.needsUpdate = true;
      lastGasScaleKey = gasScaleKey;
    }

    // Batang emas melesat 50× lebih tinggi (`9.0 m` vs `0.18 m`!) tepat saat "45 MJ/kg atau hampir 50 kali lebih padat!"
    const gasBarU = smooth(43.2, 48.5, t);
    const gasBarH = Math.max(0.002, gasBarU * 9.0);
    gasBar.scale.y = gasBarH;
    gasBar.position.y = benchY + gasBarH * 0.5;
    gasBarPlaque.mesh.visible = gasBarU > 0.55;

    // ── 4. Shot 4.4 (`62.90 → 71.90 s`): Animasi Elektron Mengorbit & Melompat Antar-Molekul (Inti Diam!) ──
    const inChem = t >= 62.0 && t <= 72.2;
    chemGroup.visible = inChem;
    if (inChem) {
      for (const el of chemElectrons) {
        const ang = t * el.speed + el.phase;
        const v = new THREE.Vector3(Math.cos(ang) * el.r, Math.sin(ang) * el.r, 0);
        v.applyEuler(new THREE.Euler(el.tiltX, 0, el.tiltZ));
        el.mesh.position.set(el.cx + v.x, v.y, v.z);
      }
      const arcU = (Math.sin(t * 3.4) + 1) * 0.5;
      valenceA.position.copy(chemBridgeCurve.getPoint(arcU));
      valenceB.position.copy(chemBridgeCurve.getPoint(1 - arcU));
      valenceB.position.y = -valenceB.position.y;
    }

    // ── 5. Shot 4.5 (`71.90 → 79.80 s`): Fisi Uranium-235 → Kolom Energi Nuklir Menembus Atap (`82.000.000 MJ/kg`) ──
    const inFission = t >= 71.8 && t <= 77.5;
    fissionGroup.visible = inFission;
    if (inFission) {
      const impactT = 74.1;
      if (t < impactT) {
        const uIn = smooth(72.0, impactT, t);
        incNeutron.visible = true;
        incNeutron.position.set(lerp(-4.2, -0.35, uIn), 0, 0);
        halfLeft.position.set(0, 0, 0);
        halfRight.position.set(0, 0, 0);
        flashMat.opacity = 0;
        shockMat.opacity = 0;
        secNeutrons.forEach((s) => (s.visible = false));
      } else {
        incNeutron.visible = false;
        const dtF = t - impactT;
        const splitU = smooth(0.18, 2.2, dtF);
        const vib = dtF < 0.35 ? Math.sin(dtF * 95) * 0.08 : 0;
        halfLeft.position.set(-splitU * 1.95 + vib, splitU * 0.25, 0);
        halfRight.position.set(splitU * 1.95 - vib, -splitU * 0.22, 0);
        halfLeft.rotation.y = splitU * 1.6;
        halfRight.rotation.y = -splitU * 1.8;

        const flashU = clamp01(1 - dtF / 1.35);
        flashMat.opacity = flashU * 0.92;
        flashSphere.scale.setScalar(0.55 + dtF * 2.1);

        const shockU = clamp01(1 - dtF / 1.9);
        shockMat.opacity = shockU * 0.85;
        shockRing.scale.setScalar(0.5 + dtF * 3.4);

        const dirs: Array<[number, number, number]> = [
          [2.8, 1.8, 0.5],
          [-2.4, 2.1, -0.4],
          [1.6, -2.3, 0.7],
        ];
        secNeutrons.forEach((sn, idx) => {
          sn.visible = dtF > 0.1;
          const d = dirs[idx];
          sn.position.set(d[0] * splitU * 1.45, d[1] * splitU * 1.45, d[2] * splitU * 1.45);
        });
      }
    }

    // Batang energi nuklir melesat vertikal menembus lubang plafon (`height → 28 m`)!
    const nucBarU = smooth(76.2, 78.4, t);
    const nucBarH = Math.max(0.002, nucBarU * 28.0);
    nucBar.scale.y = nucBarH;
    nucBar.position.y = benchY + nucBarH * 0.5;
    nucBarPlaque.mesh.visible = nucBarU > 0.45;

    // ── 6. Shot 4.6 (`79.80 → 89.70 s`): Gunungan 1 Ton Batu Bara & 24 Drum Bensin mendarat di belakang pelet 10g ──
    const landU = smooth(82.4, 84.6, t);
    coalGroup.position.y = (1 - landU) * 7.5;
    drumsGroup.position.y = (1 - landU) * 9.0;

    // ── 7. Shot 4.7 (`89.70 → 108.00 s`): Tiga Jalur Uji Efisiensi Dyno aktif berputar & berpendar halus ──
    const dynoPulse = 0.34 + 0.08 * Math.sin(t * 3.5);
    for (const hm of dynoHoloMats) hm.opacity = dynoPulse;
    for (const rl of dynoRollers) rl.rotation.x = t * 6.5;
  };

  const dispose = () => {
    for (const tex of disposableTex) tex.dispose();
  };

  return { group: root, update, dispose };
}
