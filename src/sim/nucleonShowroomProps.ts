/**
 * nucleonShowroomProps.ts — Interior Galeri Mewah Lengkap, TV Micro-LED 4K Live 3D Render-to-Texture,
 * & Properti 3D Deterministik Scene 2 ("Membeli Mobil di Showroom").
 *
 * Fitur utama:
 *   • TV Micro-LED 4K arsitektural (recessed di dinding bilah kayu walnut dengan cove backlight hangat,
 *     bezel gunmetal tipis, soundbar, credenza marmer) yang merender TAYANGAN 3D LANGSUNG (`WebGLRenderTarget`)
 *     dari kamera virtual 3D ke: (a) Studio 3D Nucleon X-1, (b) SPBU 3D nyata berhujan & asap knalpot 3D,
 *     (c) Studio 3D cutaway mobil listrik & paket baterai lantai 500 KG berisi 48 sel silinder menyala merah,
 *     dan (d) EV Supercharger Hub 3D nyata — tanpa gambar 2D clipart murahan!
 *   • Interior lengkap & 14 karakter hidup dari `nucleonShowroomLife.ts` (kasir, barista, sofa lounge + tamu mengobrol,
 *     bilik konsultasi VIP, mobil pameran tambahan, 10 pot tanaman marmer, & pengunjung berjalan bolak-balik).
 *   • Seluruh animasi 100% deterministik terhadap waktu film `t` (aman di-scrub) dan nol overlay 2D layar.
 */
import * as THREE from 'three';
import {
  buildBillionaireGT,
  buildElectricFastback,
  buildGasolineSedan,
  buildNucleonX1,
  buildFordNucleon1958,
} from './vehicles/nucleonVehicles';
import { concreteTex, steelTex, paintTex, texMat } from './vehicles/textures';
import { preRenderHooks, type PreRenderHook } from './filmAnimators';
import { buildShowroomInteriorLife } from './nucleonShowroomLife';

export const SHOWROOM_POS = { x: 110, z: 240, y0: 0.25 } as const;
export const NW_S02_ID = 'wi01_s02_showroom';

export interface ShowroomController {
  group: THREE.Group;
  update: (t: number, isScene2: boolean) => void;
  dispose: () => void;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (a: number, b: number, x: number) => {
  const u = clamp01((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** Papan label tipografi 3D tipis untuk dunia nyata (meja, kapsul, penggaris 5 m, hologram). */
function makeWorldLabel(
  title: string,
  sub: string,
  w: number,
  h: number,
  accentHex = '#38bdf8',
  bgHex = 'rgba(10,16,28,0.88)'
): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 148);
  ctx.fillStyle = accentHex;
  ctx.fillRect(18, 22, 8, 116);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(title, 44, 78);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 21px "Segoe UI", Arial, sans-serif';
  ctx.fillText(sub, 44, 122);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.42,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      side: THREE.DoubleSide,
    })
  );
}

/** Pahat kapsul energi `NUCLEON CORE MODULE` ber-Lathe titanium, 12 sirip pendingin radial, 3 cincin cyan, & baut hex. */
function buildSculptedNucleonCore(): {
  root: THREE.Group;
  rings: THREE.MeshStandardMaterial;
} {
  const root = new THREE.Group();
  root.name = 'NucleonCoreCapsule';

  const tiMat = texMat(steelTex(false), { color: 0xdbe4ef, rough: 0.22, metal: 0.88 });
  const tiDark = texMat(steelTex(true), { color: 0x64748b, rough: 0.34, metal: 0.82 });
  const copperMat = texMat(paintTex(0xc27848, 0.08, 'core_cu'), { rough: 0.28, metal: 0.85 });
  const rings = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.8,
    roughness: 0.14,
    metalness: 0.2,
  });

  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.58),
    new THREE.Vector2(0.14, -0.58),
    new THREE.Vector2(0.24, -0.52),
    new THREE.Vector2(0.29, -0.44),
    new THREE.Vector2(0.29, -0.34),
    new THREE.Vector2(0.25, -0.31),
    new THREE.Vector2(0.25, 0.31),
    new THREE.Vector2(0.29, 0.34),
    new THREE.Vector2(0.29, 0.44),
    new THREE.Vector2(0.24, 0.52),
    new THREE.Vector2(0.14, 0.58),
    new THREE.Vector2(0.0, 0.58),
  ];
  const shell = new THREE.Mesh(new THREE.LatheGeometry(pts, 36), tiMat);
  shell.castShadow = true;
  root.add(shell);

  const finGeo = new THREE.BoxGeometry(0.028, 0.56, 0.11);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, tiDark);
    fin.position.set(Math.sin(a) * 0.275, 0, Math.cos(a) * 0.275);
    fin.rotation.y = a;
    fin.castShadow = true;
    root.add(fin);
  }

  for (const ry of [-0.21, 0, 0.21]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.022, 12, 36), rings);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    root.add(ring);
  }

  const boltGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.035, 6);
  for (const sy of [-1, 1]) {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.045, 28), tiDark);
    flange.position.y = sy * 0.39;
    root.add(flange);
    const coupler = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.11, 16), copperMat);
    coupler.position.y = sy * 0.62;
    root.add(coupler);
    for (let b = 0; b < 8; b++) {
      const a = (b / 8) * Math.PI * 2;
      const bolt = new THREE.Mesh(boltGeo, tiMat);
      bolt.position.set(Math.sin(a) * 0.265, sy * 0.42, Math.cos(a) * 0.265);
      root.add(bolt);
    }
  }

  return { root, rings };
}

/** Pahat kunci titanium `NX-1` (bentuk wedge bevel + tombol logo cyan + gantungan). */
function buildSculptedKeyfob(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'NucleonTitaniumKeyfob';

  const tiBrushed = texMat(steelTex(false), { color: 0xe2e8f0, rough: 0.2, metal: 0.9 });
  const darkTrim = texMat(steelTex(true), { color: 0x526072, rough: 0.35, metal: 0.75 });
  const cyanBtn = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
    roughness: 0.15,
  });

  const shape = new THREE.Shape();
  shape.moveTo(-0.042, -0.075);
  shape.quadraticCurveTo(-0.052, 0.0, -0.036, 0.078);
  shape.quadraticCurveTo(0, 0.095, 0.036, 0.078);
  shape.quadraticCurveTo(0.052, 0.0, 0.042, -0.075);
  shape.quadraticCurveTo(0, -0.09, -0.042, -0.075);

  const fobGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 3,
  });
  fobGeo.center();
  const body = new THREE.Mesh(fobGeo, tiBrushed);
  body.rotation.x = Math.PI / 2;
  body.castShadow = true;
  g.add(body);

  const inset = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.008, 0.105), darkTrim);
  inset.position.y = 0.013;
  g.add(inset);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.009, 20), cyanBtn);
  btn.position.set(0, 0.016, -0.012);
  g.add(btn);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 8, 20), tiBrushed);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.002, 0.098);
  g.add(ring);

  return g;
}

function applyHoloGhostMaterial(root: THREE.Object3D, hex: number): THREE.MeshStandardMaterial {
  const holoMat = new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: 0.75,
    roughness: 0.18,
    metalness: 0.3,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.material = holoMat;
      m.castShadow = false;
      m.receiveShadow = false;
    }
  });
  return holoMat;
}

/**
 * Bangun mini-studio 3D privat untuk TV Micro-LED 4K:
 *   • Mode Studio Nucleon X-1: model 3D Nucleon X-1 berputar di panggung gelap dengan rim light dramatis.
 *   • Mode Cutaway EV 500 KG: bodi ElectricFastback transparan 3D + paket baterai lantai 3D menyala merah
 *     berisi 48 sel litium silinder, busbar tembaga, & 3 panah gravitasi 3D berdenyut ke bawah!
 */
function buildTvStudioMiniScenes() {
  // ── A. Studio 3D Nucleon X-1 Prestige ──
  const nxScene = new THREE.Scene();
  nxScene.background = new THREE.Color(0x0b1322);
  nxScene.add(new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 1.4));
  const nxKey = new THREE.DirectionalLight(0xf8fafc, 2.4);
  nxKey.position.set(5, 8, 6);
  nxScene.add(nxKey);
  const nxRim = new THREE.DirectionalLight(0x38bdf8, 2.2);
  nxRim.position.set(-6, 4, -5);
  nxScene.add(nxRim);

  const nxStage = new THREE.Group();
  nxScene.add(nxStage);
  const nxFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.4, 0.16, 48),
    new THREE.MeshStandardMaterial({ color: 0x162033, roughness: 0.22, metalness: 0.65 })
  );
  nxFloor.position.y = -0.08;
  nxStage.add(nxFloor);
  const nxRing = new THREE.Mesh(
    new THREE.TorusGeometry(4.25, 0.05, 10, 64),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.0 })
  );
  nxRing.rotation.x = Math.PI / 2;
  nxStage.add(nxRing);
  const nxCar = buildNucleonX1(0xe2e8f0, 'TV-STUDIO');
  nxStage.add(nxCar.root);

  // ── B. Studio 3D Cutaway Mobil Listrik & Baterai Lantai 500 KG (48 Sel Silinder + Panah Gravitasi 3D) ──
  const evScene = new THREE.Scene();
  evScene.background = new THREE.Color(0x09111e);
  evScene.add(new THREE.HemisphereLight(0xbae6fd, 0x0f172a, 1.3));
  const evKey = new THREE.DirectionalLight(0xffffff, 2.2);
  evKey.position.set(6, 7, 5);
  evScene.add(evKey);
  const evRedLight = new THREE.PointLight(0xff2b3a, 5.5, 10);
  evRedLight.position.set(0, 0.7, 0);
  evScene.add(evRedLight);

  const evGrid = new THREE.GridHelper(16, 20, 0x1e3a5f, 0x13233b);
  evScene.add(evGrid);

  const evStage = new THREE.Group();
  evScene.add(evStage);

  const evShell = buildElectricFastback(0x38bdf8, 'TV-CUTAWAY');
  const shellGlass = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  evShell.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.material = shellGlass;
  });
  evStage.add(evShell.root);

  // Paket baterai lantai 500 KG nyata (casing aluminium + 48 sel silinder menyala merah-oranye + busbar tembaga)
  const packFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 0.18, 2.48),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.8 })
  );
  packFrame.position.set(0, 0.34, 0);
  evStage.add(packFrame);

  const cellMat = new THREE.MeshStandardMaterial({
    color: 0xff3b47,
    emissive: 0xef4444,
    emissiveIntensity: 1.9,
    roughness: 0.22,
    metalness: 0.4,
  });
  const cellGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.22, 12);
  for (let ix = 0; ix < 6; ix++) {
    for (let iz = 0; iz < 8; iz++) {
      const cell = new THREE.Mesh(cellGeo, cellMat);
      cell.position.set(-0.56 + ix * 0.224, 0.38, -0.98 + iz * 0.28);
      evStage.add(cell);
    }
  }
  const busMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.25 });
  for (const bx of [-0.45, 0, 0.45]) {
    const bus = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 2.35), busMat);
    bus.position.set(bx, 0.5, 0);
    evStage.add(bus);
  }

  // 3 Panah Gravitasi 3D Merah Berdenyut ke Bawah di bawah paket baterai
  const arrowGroup = new THREE.Group();
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xff2b3a,
    emissive: 0xff1e2d,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  for (const az of [-0.72, 0, 0.72]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 12), arrowMat);
    shaft.position.set(0.95, 0.55, az);
    arrowGroup.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 12), arrowMat);
    tip.rotation.x = Math.PI;
    tip.position.set(0.95, 0.28, az);
    arrowGroup.add(tip);
  }
  evStage.add(arrowGroup);

  return { nxScene, nxStage, evScene, evStage, cellMat, arrowGroup };
}

/**
 * Gambar HANYA lapisan HUD siaran kaca transparan tipis di depan tayangan 3D langsung TV Micro-LED 4K
 * (nol ilustrasi 2D clipart — 80% layar menampilkan footage 3D WebGL langsung!).
 */
function drawTvBroadcastHud(
  ctx: CanvasRenderingContext2D,
  mode: 0 | 1 | 2 | 3,
  progress: number,
  slashed: boolean
) {
  const W = 1024;
  const H = 512;
  ctx.clearRect(0, 0, W, H);

  // Vignette pinggir layar tipis agar terasa seperti TV Micro-LED 4K nyata + kilap kaca diagonal halus
  const gloss = ctx.createLinearGradient(0, 0, W * 0.7, H * 0.6);
  gloss.addColorStop(0, 'rgba(255,255,255,0.06)');
  gloss.addColorStop(0.45, 'rgba(255,255,255,0.0)');
  gloss.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = gloss;
  ctx.fillRect(0, 0, W, H);

  if (mode === 0 || mode === 3) {
    // Lower-third prestige tipis di kiri bawah (membiarkan 3D Nucleon X-1 mendominasi penuh!)
    ctx.fillStyle = 'rgba(8,14,26,0.72)';
    ctx.fillRect(36, 366, 610, 110);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(36, 366, 8, 110);
    ctx.font = 'bold 20px "Segoe UI", Arial';
    ctx.textAlign = 'left';
    ctx.fillText(mode === 0 ? 'PRIVATE GALLERY · EXCLUSIVE PREVIEW' : 'ERA BARU ENERGI OTOMOTIF', 62, 400);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 44px "Arial Black", Arial';
    ctx.fillText('NUCLEON X-1', 62, 444);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 18px "Segoe UI", Arial';
    ctx.fillText(
      mode === 0 ? 'THE NEXT GENERATION OF AUTOMOTIVE ENERGY' : '1 KAPSUL ENERGI · PULUHAN TAHUN · NOL SPBU · NOL CHARGING',
      62,
      468
    );
    return;
  }

  if (mode === 1) {
    // ── MODE 1: HUD SIARAN LANGSUNG SERANGAN SPBU ──
    // Pill atas kiri: LIVE FEED
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(32, 26, 420, 46);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(56, 49, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px "Segoe UI", Arial';
    ctx.textAlign = 'left';
    ctx.fillText('KOMPETITOR #1 · KENDARAAN BENSIN', 76, 56);

    // Lower-third kaca gelap ramping di bagian bawah layar (tidak menutupi 3D SPBU!)
    ctx.fillStyle = 'rgba(9,14,24,0.84)';
    ctx.fillRect(32, 362, 960, 118);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(32, 362, 960, 4);

    const price = Math.round(14500 + progress * 5300);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px "Segoe UI", Arial';
    ctx.fillText('HARGA BBM TERUS MERANGKAK NAIK', 56, 396);
    ctx.fillStyle = '#ef4444';
    ctx.font = '900 46px "Arial Black", Arial';
    ctx.fillText(`Rp ${price.toLocaleString('id-ID')} / L`, 56, 450);

    // Mini sparkline kenaikan harga
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(430, 452);
    for (let i = 1; i <= 8; i++) {
      const f = i / 8;
      if (f > Math.max(0.12, progress)) break;
      ctx.lineTo(430 + f * 170, 452 - Math.pow(f, 1.3) * 62);
    }
    ctx.stroke();

    ctx.fillStyle = '#fecaca';
    ctx.font = 'bold 18px "Segoe UI", Arial';
    ctx.fillText('• 52× ANTRE SPBU / TAHUN', 620, 412, 355);
    ctx.fillText('• ~70% ENERGI TERBUANG JADI PANAS & ASAP', 620, 448, 355);
    return;
  }

  // ── MODE 2: HUD SIARAN LANGSUNG SERANGAN MOBIL LISTRIK (BATERAI 500 KG & WAKTU CHARGE) ──
  ctx.fillStyle = 'rgba(15,23,42,0.82)';
  ctx.fillRect(32, 26, 460, 46);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(56, 49, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px "Segoe UI", Arial';
  ctx.textAlign = 'left';
  ctx.fillText('KOMPETITOR #2 · MOBIL LISTRIK BATERAI (BEV)', 76, 56);

  ctx.fillStyle = 'rgba(9,14,24,0.86)';
  ctx.fillRect(32, 362, 960, 118);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(32, 362, 960, 4);

  const rangeKm = Math.round(500 - progress * 190);
  const mins = Math.round(progress * 45);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 17px "Segoe UI", Arial';
  ctx.fillText('BEBAN PAKET BATERAI', 56, 396);
  ctx.fillStyle = '#ef4444';
  ctx.font = '900 44px "Arial Black", Arial';
  ctx.fillText('500 KG', 56, 448);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 17px "Segoe UI", Arial';
  ctx.fillText('JARAK TEMPUH SAAT HUJAN/MACET', 284, 396);
  ctx.fillStyle = '#f59e0b';
  ctx.font = '900 38px "Arial Black", Arial';
  ctx.fillText(`${rangeKm} KM  ↓ -38%`, 284, 446);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 17px "Segoe UI", Arial';
  ctx.fillText('WAKTU TUNGGU CHARGING', 670, 396);
  ctx.fillStyle = '#ef4444';
  ctx.font = '900 42px "Arial Black", Arial';
  ctx.fillText(`00:${String(mins).padStart(2, '0')} MNT`, 670, 448);
  void slashed;
}

/** Gambar ulang tablet kontrak pembelian kaca transparan dengan tanda tangan animasi + stempel TERKONFIRMASI. */
function drawContractTablet(ctx: CanvasRenderingContext2D, signProg: number, confirmed: boolean) {
  const W = 512;
  const H = 360;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(10,18,32,0.94)';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 18px "Segoe UI", Arial';
  ctx.textAlign = 'left';
  ctx.fillText('NUCLEON AUTOMOTIVE · PRIVATE ACQUISITION', 28, 44);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 30px "Arial Black", Arial';
  ctx.fillText('KONTRAK PEMBELIAN', 28, 82);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 18px "Segoe UI", Arial';
  ctx.fillText('MODEL     :  NUCLEON X-1 (UNIT #001)', 28, 122);
  ctx.fillText('PEMBELI   :  TRILIUNER · VIP CONCIERGE', 28, 150);
  ctx.fillText('NILAI     :  US$ 12.500.000  (LUNAS)', 28, 178);

  ctx.fillStyle = 'rgba(30,41,59,0.75)';
  ctx.fillRect(28, 200, 456, 118);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 200, 456, 118);
  ctx.fillStyle = '#64748b';
  ctx.font = '600 14px Arial';
  ctx.fillText('TANDA TANGAN DIGITAL PEMBELI', 42, 222);

  if (signProg > 0.01) {
    const pts: Array<[number, number]> = [
      [58, 286], [84, 240], [104, 290], [136, 246], [166, 284],
      [204, 250], [238, 282], [284, 256], [336, 274], [398, 268],
    ];
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    const maxSeg = signProg * (pts.length - 1);
    for (let i = 1; i < pts.length; i++) {
      if (i <= maxSeg) {
        ctx.lineTo(pts[i][0], pts[i][1]);
      } else {
        const rem = maxSeg - (i - 1);
        if (rem > 0) {
          ctx.lineTo(
            pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * rem,
            pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * rem
          );
        }
        break;
      }
    }
    ctx.stroke();
  }

  if (confirmed) {
    ctx.save();
    ctx.translate(362, 260);
    ctx.rotate(-0.12);
    ctx.fillStyle = 'rgba(16,185,129,0.92)';
    ctx.fillRect(-118, -26, 236, 52);
    ctx.strokeStyle = '#ecfdf5';
    ctx.lineWidth = 3;
    ctx.strokeRect(-118, -26, 236, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 23px "Arial Black", Arial';
    ctx.textAlign = 'center';
    ctx.fillText('TERKONFIRMASI ✓', 0, 8);
    ctx.restore();
  }
}

/**
 * Bangun seluruh interior Showroom Nucleon X-1 (termasuk TV Micro-LED 4K Live 3D & 14 pengunjung/staf aktif).
 */
export function buildNucleonShowroomStage(
  parent: THREE.Group,
  cx: number,
  cz: number,
  y0: number
): ShowroomController {
  const root = new THREE.Group();
  root.name = 'NucleonShowroomStage';
  root.userData.noMerge = true;
  parent.add(root);

  const floorConcrete = texMat(concreteTex(), { color: 0x3b4554, rough: 0.28, metal: 0.14, repeat: [10, 14] });
  const titaniumMat = texMat(steelTex(false), { color: 0xd8e2ee, rough: 0.24, metal: 0.85 });
  const steelDarkMat = texMat(steelTex(true), { color: 0x455060, rough: 0.34, metal: 0.82 });
  const travertineMat = texMat(concreteTex(), { color: 0xe6dfd3, rough: 0.62, metal: 0.04, repeat: [6, 4] });
  const walnutMat = texMat(paintTex(0x6b4328, 0.08, 'sr_tvwalnut'), { rough: 0.5, metal: 0.05 });
  const cedarMat = texMat(paintTex(0x8e5c38, 0.08, 'sr_cedar'), { rough: 0.66, metal: 0.04 });
  const velvetMat = texMat(paintTex(0x1f2735, 0.04, 'sr_velvet'), { rough: 0.92, metal: 0.02 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.26,
  });
  const glassCaseMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.05,
    metalness: 0.16,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const coldStripMat = new THREE.MeshStandardMaterial({
    color: 0xf0f9ff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.75,
    roughness: 0.12,
  });
  const warmCoveMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const cyanLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.65,
    roughness: 0.16,
  });
  const redLaserMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 1.05,
    roughness: 0.16,
  });

  const addBox = (
    mat: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    rz = 0
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (rz) m.rotation.z = rz;
    m.castShadow = mat !== glassMat && mat !== glassCaseMat;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const addCyl = (
    mat: THREE.Material,
    rt: number,
    rb: number,
    h: number,
    x: number,
    y: number,
    z: number,
    seg = 24
  ) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  /* ── 1. Arsitektur Galeri Modern: Lantai Beton Poles Gelap, Atap Sayap Titanium, & Strip Lampu Dingin ── */
  addBox(floorConcrete, 44, 0.08, 60, cx - 2, y0 + 0.04, cz);
  addBox(titaniumMat, 46, 0.9, 68, cx - 2, y0 + 9.2, cz, 0, -0.04);
  addBox(cedarMat, 44, 0.28, 66, cx - 2, y0 + 8.65, cz, 0, -0.04);
  for (const lz of [-20, -14, -8, -2, 6, 14]) {
    addBox(steelDarkMat, 34, 0.14, 0.48, cx - 3, y0 + 8.42, cz + lz);
    addBox(coldStripMat, 33.4, 0.06, 0.26, cx - 3, y0 + 8.33, cz + lz);
  }
  for (const px of [cx - 21, cx - 4, cx + 14]) {
    for (const pz of [cz - 28, cz + 28]) addCyl(titaniumMat, 0.42, 0.36, 9.0, px, y0 + 4.5, pz, 16);
  }
  addBox(travertineMat, 12, 9.0, 62, cx + 16, y0 + 4.5, cz);
  for (const sz of [-1, 1]) addBox(glassMat, 36, 8.4, 0.18, cx - 2, y0 + 4.2, cz + sz * 29);

  /* ── 2. Fasad Kaca Depan & Pintu Kaca Geser Otomatis 5 Meter (Shot 2.1) ── */
  const doorZCenter = cz - 8; // 232
  const doorX = cx - 20; // 90
  addBox(glassMat, 0.16, 8.4, 17.8, doorX, y0 + 4.2, doorZCenter - 12.1);
  addBox(glassMat, 0.16, 8.4, 33.8, doorX, y0 + 4.2, doorZCenter + 20.1);
  addBox(glassMat, 0.16, 3.2, 6.4, doorX, y0 + 6.8, doorZCenter);
  addBox(steelDarkMat, 0.32, 0.22, 13.4, doorX, y0 + 5.26, doorZCenter);
  for (const dz of [-3.25, 3.25]) addBox(titaniumMat, 0.18, 5.25, 0.14, doorX, y0 + 2.62, doorZCenter + dz);

  const makeSlidingDoorLeaf = (side: -1 | 1) => {
    const leaf = new THREE.Group();
    const baseZ = doorZCenter + side * 1.6;
    leaf.position.set(doorX, y0, baseZ);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 5.12, 3.16), glassMat);
    pane.position.y = 2.58;
    leaf.add(pane);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 3.18), titaniumMat);
    topRail.position.y = 5.1;
    leaf.add(topRail);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 3.18), titaniumMat);
    botRail.position.y = 0.08;
    leaf.add(botRail);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 12), titaniumMat);
    handle.position.set(-0.08, 1.45, -side * 1.38);
    leaf.add(handle);
    root.add(leaf);
    return { leaf, baseZ };
  };
  const doorLeft = makeSlidingDoorLeaf(-1);
  const doorRight = makeSlidingDoorLeaf(1);

  /* ── 3. Papan Nama Atas Showroom `NUCLEON X-1 SHOWROOM` ── */
  const signTex = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const ctx2 = c.getContext('2d')!;
    ctx2.fillStyle = '#0f172a';
    ctx2.fillRect(0, 0, 512, 96);
    ctx2.fillStyle = '#38bdf8';
    ctx2.font = 'bold 40px "Arial Black", Arial';
    ctx2.textAlign = 'center';
    ctx2.fillText('NUCLEON X-1 SHOWROOM', 256, 62);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 4.2),
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.35,
      roughness: 0.3,
    })
  );
  signMesh.position.set(cx - 24.8, y0 + 9.4, cz);
  signMesh.rotation.y = -Math.PI / 2;
  root.add(signMesh);

  /* ── 4. Panggung Putar Utama `Nucleon X-1` + Cincin LED Cyan ── */
  const stageX = cx - 6; // 104
  const stageZ = cz - 8; // 232
  addCyl(steelDarkMat, 6.45, 6.75, 0.32, stageX, y0 + 0.16, stageZ, 48);
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(6.54, 0.045, 12, 64), cyanLedMat);
  haloRing.rotation.x = Math.PI / 2;
  haloRing.position.set(stageX, y0 + 0.32, stageZ);
  root.add(haloRing);

  const heroCar = buildNucleonX1(0xe2e8f0, 'SHOWROOM-DISPLAY');
  heroCar.root.position.set(stageX, y0 + 0.32, stageZ);
  heroCar.root.rotation.y = -Math.PI * 0.5;
  root.add(heroCar.root);

  /* ── 5. Galeri Sejarah: Ford Nucleon (1958) di Panggung Sekunder ── */
  addCyl(texMat(paintTex(0xd97706, 0.06, 'sr_amber'), { rough: 0.36, metal: 0.2 }), 4.6, 4.9, 0.26, cx - 5, y0 + 0.13, cz + 17, 36);
  const ford58 = buildFordNucleon1958(1.0);
  ford58.position.set(cx - 5, y0 + 0.26, cz + 17);
  ford58.rotation.y = -Math.PI * 0.42;
  root.add(ford58);

  /* ── 6. TV MICRO-LED 4K REALISTIS (Dinding Bilah Kayu Walnut + Cove Backlight + Live 3D Render-to-Texture!) ── */
  const wallX = cx + 4.4; // 114.4
  const wallY = y0 + 3.05; // 3.30
  const wallZ = stageZ; // 232
  const wallGroup = new THREE.Group();
  wallGroup.name = 'Showroom_PresentationWall';
  wallGroup.position.set(wallX, wallY, wallZ);
  wallGroup.rotation.y = -Math.PI / 2;
  root.add(wallGroup);

  // Dinding arsitektural marmer-gelap + bilah kayu walnut akustik mengapit TV
  const featureBacking = new THREE.Mesh(new THREE.BoxGeometry(12.6, 7.6, 0.32), steelDarkMat);
  featureBacking.position.set(0, 0.65, -0.34);
  featureBacking.receiveShadow = true;
  wallGroup.add(featureBacking);
  for (let wx = -6.0; wx <= 6.0; wx += 0.34) {
    if (Math.abs(wx) < 4.55) continue; // ruang khusus untuk TV Micro-LED di tengah
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 7.4, 0.16), walnutMat);
    slat.position.set(wx, 0.65, -0.12);
    wallGroup.add(slat);
  }
  // Cove backlight hangat di sekeliling bingkai belakang TV
  const coveTop = new THREE.Mesh(new THREE.BoxGeometry(8.95, 0.07, 0.06), warmCoveMat);
  coveTop.position.set(0, 2.34, -0.14);
  wallGroup.add(coveTop);
  const coveBot = new THREE.Mesh(new THREE.BoxGeometry(8.95, 0.07, 0.06), warmCoveMat);
  coveBot.position.set(0, -2.34, -0.14);
  wallGroup.add(coveBot);
  for (const sx of [-4.48, 4.48]) {
    const coveSide = new THREE.Mesh(new THREE.BoxGeometry(0.07, 4.72, 0.06), warmCoveMat);
    coveSide.position.set(sx, 0, -0.14);
    wallGroup.add(coveSide);
  }

  // Bodi & bezel gunmetal tipis TV Micro-LED 4K (`8.80 × 4.56 m`)
  const tvChassis = new THREE.Mesh(new THREE.BoxGeometry(8.84, 4.58, 0.14), steelDarkMat);
  tvChassis.position.z = -0.06;
  tvChassis.castShadow = true;
  wallGroup.add(tvChassis);
  const bezelTrim = new THREE.Mesh(new THREE.BoxGeometry(8.88, 4.62, 0.03), titaniumMat);
  bezelTrim.position.z = -0.01;
  wallGroup.add(bezelTrim);

  // Soundbar Dolby arsitektural + Credenza media marmer melayang di bawah TV
  const soundbar = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.18, 0.2), steelDarkMat);
  soundbar.position.set(0, -2.56, 0.08);
  wallGroup.add(soundbar);
  const credenza = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.48, 0.72), travertineMat);
  credenza.position.set(0, -2.84, 0.22);
  credenza.castShadow = true;
  credenza.receiveShadow = true;
  wallGroup.add(credenza);
  const credTop = new THREE.Mesh(new THREE.BoxGeometry(8.28, 0.05, 0.76), walnutMat);
  credTop.position.set(0, -2.59, 0.22);
  wallGroup.add(credTop);

  // RenderTarget 3D langsung (`1024 × 512`) + Lapisan HUD kaca transparan di depan
  const tvTarget = new THREE.WebGLRenderTarget(1024, 512, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  });
  tvTarget.texture.colorSpace = THREE.SRGBColorSpace;
  const tvScreenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8.56, 4.28),
    new THREE.MeshBasicMaterial({ map: tvTarget.texture })
  );
  tvScreenMesh.position.z = 0.025;
  wallGroup.add(tvScreenMesh);

  const hudCanvas = document.createElement('canvas');
  hudCanvas.width = 1024;
  hudCanvas.height = 512;
  const hudCtx = hudCanvas.getContext('2d')!;
  drawTvBroadcastHud(hudCtx, 0, 0, false);
  const hudTex = new THREE.CanvasTexture(hudCanvas);
  hudTex.colorSpace = THREE.SRGBColorSpace;
  hudTex.anisotropy = 4;
  const hudMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8.56, 4.28),
    new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, depthWrite: false })
  );
  hudMesh.position.z = 0.045;
  wallGroup.add(hudMesh);

  // 2 Balok Laser 3D Silang Merah Fisik + Stempel 3D `DITINGGALKAN` bersih tepat di depan perpotongan X
  const slashA = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.13, 0.06), redLaserMat);
  slashA.position.z = 0.11;
  slashA.rotation.z = -0.44;
  slashA.visible = false;
  wallGroup.add(slashA);
  const slashB = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.13, 0.06), redLaserMat);
  slashB.position.z = 0.14;
  slashB.rotation.z = 0.44;
  slashB.visible = false;
  wallGroup.add(slashB);

  const stampCanvas = document.createElement('canvas');
  stampCanvas.width = 512;
  stampCanvas.height = 128;
  const sCtx = stampCanvas.getContext('2d')!;
  sCtx.fillStyle = '#b91c1c';
  sCtx.fillRect(0, 0, 512, 128);
  sCtx.strokeStyle = '#fecaca';
  sCtx.lineWidth = 8;
  sCtx.strokeRect(8, 8, 496, 112);
  sCtx.fillStyle = '#ffffff';
  sCtx.font = '900 54px "Arial Black", Arial';
  sCtx.textAlign = 'center';
  sCtx.fillText('DITINGGALKAN', 256, 84);
  const stampTex = new THREE.CanvasTexture(stampCanvas);
  stampTex.colorSpace = THREE.SRGBColorSpace;
  const slashStamp = new THREE.Mesh(
    new THREE.PlaneGeometry(3.05, 0.72),
    new THREE.MeshBasicMaterial({ map: stampTex })
  );
  slashStamp.position.set(0, 0.08, 0.21);
  slashStamp.visible = false;
  wallGroup.add(slashStamp);

  // Efek 3D hujan & kepulan asap knalpot khusus saat TV merekam SPBU 3D nyata di peta
  const spbuTvFx = new THREE.Group();
  spbuTvFx.name = 'SpbuTvWeatherFx';
  spbuTvFx.visible = false;
  root.add(spbuTvFx);
  const rainDrops: THREE.Mesh[] = [];
  const rainMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.48 });
  const rainGeo = new THREE.BoxGeometry(0.025, 0.95, 0.025);
  for (let i = 0; i < 55; i++) {
    const rd = new THREE.Mesh(rainGeo, rainMat);
    rd.position.set(-59 + (i % 11) * 1.4, 0.6 + Math.floor(i / 11) * 1.1, 146 + ((i * 7) % 16));
    rd.rotation.z = 0.16;
    spbuTvFx.add(rd);
    rainDrops.push(rd);
  }
  const smokePuffs: THREE.Mesh[] = [];
  const smokeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95, transparent: true, opacity: 0.55 });
  const smokeGeo = new THREE.IcosahedronGeometry(0.32, 1);
  for (let i = 0; i < 12; i++) {
    const sm = new THREE.Mesh(smokeGeo, smokeMat);
    sm.position.set(-62.2, 0.6, 152.5);
    spbuTvFx.add(sm);
    smokePuffs.push(sm);
  }

  const tvStudios = buildTvStudioMiniScenes();
  const tvCam = new THREE.PerspectiveCamera(42, 2.0, 0.2, 900);

  /* ── 7. Etalase Kaca Antipeluru & Kapsul Pahatan `NUCLEON CORE MODULE` (Shot 2.5) ── */
  const pedX = cx - 10; // 100
  const pedZ = cz + 3; // 243
  const pedGroup = new THREE.Group();
  pedGroup.name = 'NucleonCoreDisplay';
  pedGroup.position.set(pedX, y0, pedZ);
  root.add(pedGroup);

  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 0.18, 8), steelDarkMat);
  pedBase.position.y = 0.09;
  pedGroup.add(pedBase);
  const pedMid = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.06, 0.84, 8), titaniumMat);
  pedMid.position.y = 0.6;
  pedMid.castShadow = true;
  pedGroup.add(pedMid);
  const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.028, 10, 32), cyanLedMat);
  pedRing.rotation.x = Math.PI / 2;
  pedRing.position.y = 1.04;
  pedGroup.add(pedRing);

  const corePlaque = makeWorldLabel('NUCLEON CORE MODULE', 'U-235 MICRO-CELL · TITANIUM CASING', 1.15, 0.34);
  corePlaque.position.set(-0.99, 0.68, 0);
  corePlaque.rotation.y = -Math.PI / 2;
  corePlaque.rotation.x = 0.16;
  pedGroup.add(corePlaque);

  const coreCapsule = buildSculptedNucleonCore();
  coreCapsule.root.position.y = 1.84;
  pedGroup.add(coreCapsule.root);

  const glassCube = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.62, 1.52), glassCaseMat);
  glassCube.position.y = 1.86;
  pedGroup.add(glassCube);
  for (const sx of [-0.76, 0.76]) {
    for (const sz of [-0.76, 0.76]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.64, 0.055), steelDarkMat);
      post.position.set(sx, 1.86, sz);
      pedGroup.add(post);
    }
  }
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.08, 1.58), steelDarkMat);
  topCap.position.y = 2.71;
  pedGroup.add(topCap);
  const spotCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.92, 2.35, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  spotCone.position.y = 1.65;
  pedGroup.add(spotCone);

  /* ── 8. Meja Kontrak VIP, Tablet Kaca Digital + Stylus + Kunci Titanium (Shot 2.6) ── */
  const deskX = cx - 9.5; // 100.5
  const deskZ = cz - 18.5; // 221.5
  const deskGroup = new THREE.Group();
  deskGroup.name = 'ShowroomContractDesk';
  deskGroup.position.set(deskX, y0, deskZ);
  root.add(deskGroup);

  const deskBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.96, 1.24), steelDarkMat);
  deskBase.position.y = 0.48;
  deskBase.castShadow = true;
  deskGroup.add(deskBase);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 1.54), titaniumMat);
  deskTop.position.y = 0.99;
  deskTop.castShadow = true;
  deskGroup.add(deskTop);
  const deskGlow = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.025, 1.56), cyanLedMat);
  deskGlow.position.y = 0.955;
  deskGroup.add(deskGlow);

  const tabCanvas = document.createElement('canvas');
  tabCanvas.width = 512;
  tabCanvas.height = 360;
  const tabCtx = tabCanvas.getContext('2d')!;
  drawContractTablet(tabCtx, 0, false);
  const tabTex = new THREE.CanvasTexture(tabCanvas);
  tabTex.colorSpace = THREE.SRGBColorSpace;
  tabTex.anisotropy = 4;

  const tabletPivot = new THREE.Group();
  tabletPivot.position.set(0, 1.055, -0.22);
  tabletPivot.rotation.z = 0.18;
  deskGroup.add(tabletPivot);

  const tabBezel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.016, 0.48), steelDarkMat);
  tabletPivot.add(tabBezel);
  const tabScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.45, 0.32),
    new THREE.MeshStandardMaterial({
      map: tabTex,
      emissiveMap: tabTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.65,
      roughness: 0.12,
    })
  );
  tabScreen.rotation.order = 'YXZ';
  tabScreen.rotation.set(-Math.PI / 2, -Math.PI / 2, 0);
  tabScreen.position.y = 0.01;
  tabletPivot.add(tabScreen);

  const stylus = new THREE.Group();
  const styShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.18, 12), titaniumMat);
  styShaft.position.y = 0.09;
  stylus.add(styShaft);
  const styTip = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.022, 10), cyanLedMat);
  styTip.rotation.x = Math.PI;
  styTip.position.y = 0.011;
  stylus.add(styTip);
  stylus.rotation.set(0.18, 0, -0.35);
  stylus.position.set(-0.08, 0.015, 0.14);
  tabletPivot.add(stylus);

  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.3), velvetMat);
  tray.position.set(0, 1.03, 0.34);
  deskGroup.add(tray);
  const keyfob = buildSculptedKeyfob();
  keyfob.position.set(0, 1.055, 0.34);
  keyfob.rotation.y = Math.PI * 0.5;
  deskGroup.add(keyfob);

  /* ── 9. Mistar Dimensi 3D `5,0 METER` & Siluet Hologram Mobil Bensin + EV (Shot 2.7) ── */
  const rulerGroup = new THREE.Group();
  rulerGroup.name = 'Showroom_DimensionRuler';
  rulerGroup.position.set(stageX, y0 + 0.38, stageZ + 2.15);
  rulerGroup.visible = false;
  root.add(rulerGroup);

  const rulerBar = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.032, 0.032), coldStripMat);
  rulerGroup.add(rulerBar);
  for (const sx of [-2.5, 2.5]) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.32, 0.035), cyanLedMat);
    tick.position.set(sx, 0.12, 0);
    rulerGroup.add(tick);
  }
  const rulerPlaque = makeWorldLabel('5,0 METER', 'PANJANG TOTAL SEDAN · DI MANA REAKTOR?', 1.72, 0.48);
  rulerPlaque.position.set(0, 0.44, 0.05);
  rulerGroup.add(rulerPlaque);

  const ghostGroup = new THREE.Group();
  ghostGroup.name = 'Showroom_GhostComparison';
  ghostGroup.visible = false;
  root.add(ghostGroup);

  const ghostGas = buildGasolineSedan(0xef4444, 'GHOST-GAS');
  ghostGas.root.position.set(stageX + 0.55, y0 + 0.05, stageZ - 6.8);
  ghostGas.root.rotation.y = -Math.PI * 0.5;
  const gasHoloMat = applyHoloGhostMaterial(ghostGas.root, 0xf87171);
  ghostGroup.add(ghostGas.root);
  const gasLabel = makeWorldLabel('MOBIL BENSIN', 'TANGKI 40 KG · ISI 3 MENIT', 2.2, 0.62, '#f87171');
  gasLabel.position.set(stageX + 0.55, y0 + 2.68, stageZ - 6.8);
  gasLabel.rotation.y = -Math.PI / 2;
  ghostGroup.add(gasLabel);

  const ghostEv = buildElectricFastback(0x38bdf8, 'GHOST-EV');
  ghostEv.root.position.set(stageX, y0 + 0.05, stageZ + 6.8);
  ghostEv.root.rotation.y = -Math.PI * 0.5;
  const evHoloMat = applyHoloGhostMaterial(ghostEv.root, 0x38bdf8);
  ghostGroup.add(ghostEv.root);
  const evLabel = makeWorldLabel('MOBIL LISTRIK', 'BATERAI LANTAI 500 KG · 85–90% EFISIEN', 2.4, 0.62, '#38bdf8');
  evLabel.position.set(stageX, y0 + 2.35, stageZ + 6.8);
  evLabel.rotation.y = -Math.PI / 2;
  ghostGroup.add(evLabel);

  /* ── 10. Kontinuitas Scene 1: Aurelia GT V12 Parkir di Halaman Depan Showroom (Khusus Scene 2) ── */
  const parkedGt = buildBillionaireGT(0x132238, 'SHOWROOM-PARKED');
  parkedGt.root.position.set(cx - 28.5, y0, cz - 17.5);
  parkedGt.root.rotation.y = 0.34;
  parkedGt.root.visible = false;
  root.add(parkedGt.root);

  /* ── 11. Interior Lengkap & 14 Karakter Hidup Showroom (Kasir, Sofa Lounge, Bar Espresso, Pengunjung!) ── */
  const lifeCtrl = buildShowroomInteriorLife(root, cx, cz, y0);

  /* ── State TV Live 3D Render-to-Texture ── */
  let tvState = { active: false, mode: 0 as 0 | 1 | 2 | 3, t: 0, prog: 0 };

  const preRenderTv: PreRenderHook = (renderer, mainScene) => {
    if (!tvState.active) return;
    const prevTarget = renderer.getRenderTarget();
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevAutoClear = renderer.autoClear;
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = true;
    renderer.setRenderTarget(tvTarget);

    const { mode, t, prog } = tvState;
    if (tvStudios.nxScene.environment !== mainScene.environment) {
      tvStudios.nxScene.environment = mainScene.environment;
      tvStudios.evScene.environment = mainScene.environment;
    }
    if (mode === 0 || mode === 3) {
      // Studio 3D Nucleon X-1 berputar elegan dengan rim-light cyan
      tvStudios.nxStage.rotation.y = 0.55 + t * 0.28;
      tvCam.fov = 34;
      tvCam.position.set(4.8, 1.9, 5.2);
      tvCam.lookAt(0, 0.72, 0);
      tvCam.updateProjectionMatrix();
      renderer.render(tvStudios.nxScene, tvCam);
    } else if (mode === 1) {
      // Tayangan 3D langsung dari SPBU nyata di peta + efek 3D hujan deras & asap knalpot!
      spbuTvFx.visible = true;
      for (let i = 0; i < rainDrops.length; i++) {
        rainDrops[i].position.y = 5.6 - (((t * 11.5 + i * 0.37) % 5.2) + 5.2) % 5.2;
      }
      for (let i = 0; i < smokePuffs.length; i++) {
        const u = ((t * 1.15 + i / smokePuffs.length) % 1 + 1) % 1;
        smokePuffs[i].position.set(-61.8 + u * 2.4, 0.65 + u * 2.1, 152.2 - u * 1.8 + Math.sin(t * 2 + i) * 0.2);
        smokePuffs[i].scale.setScalar(0.55 + u * 1.9);
      }
      const prevVis = tvScreenMesh.visible;
      tvScreenMesh.visible = false;
      tvCam.fov = 38;
      tvCam.position.set(lerp(-47.5, -55.2, prog), lerp(4.2, 2.25, prog), lerp(139.5, 148.0, prog));
      tvCam.lookAt(-62.4, lerp(2.1, 1.45, prog), lerp(158.0, 156.2, prog));
      tvCam.updateProjectionMatrix();
      renderer.render(mainScene, tvCam);
      tvScreenMesh.visible = prevVis;
      spbuTvFx.visible = false;
    } else {
      // Mode 2 (EV): Paruh pertama = Studio 3D Cutaway Baterai Lantai 500 KG (48 sel silinder);
      // Paruh kedua = Tayangan 3D langsung dari EV Supercharger Hub nyata di peta!
      if (prog < 0.56) {
        const u = prog / 0.56;
        tvStudios.evStage.rotation.y = -0.65 + u * 1.45;
        tvStudios.cellMat.emissiveIntensity = 1.65 + 0.55 * Math.sin(t * 7.0);
        tvStudios.arrowGroup.position.y = -Math.abs(Math.sin(t * 5.2)) * 0.16;
        tvCam.fov = 34;
        tvCam.position.set(3.9, 1.95, 4.1);
        tvCam.lookAt(0, 0.58, 0);
        tvCam.updateProjectionMatrix();
        renderer.render(tvStudios.evScene, tvCam);
      } else {
        const u = (prog - 0.56) / 0.44;
        const prevVis = tvScreenMesh.visible;
        tvScreenMesh.visible = false;
        tvCam.fov = 38;
        tvCam.position.set(lerp(-54.2, -49.8, u), lerp(2.25, 2.7, u), lerp(251.5, 260.5, u));
        tvCam.lookAt(-66.6, 1.35, 245.5);
        tvCam.updateProjectionMatrix();
        renderer.render(mainScene, tvCam);
        tvScreenMesh.visible = prevVis;
      }
    }

    renderer.setRenderTarget(prevTarget);
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    renderer.autoClear = prevAutoClear;
  };
  preRenderHooks.add(preRenderTv);

  /* ── Controller Animasi Deterministik per Frame ── */
  let lastHudKey = '';
  let lastTabKey = '';

  const update = (t: number, isScene2: boolean) => {
    parkedGt.root.visible = isScene2;
    lifeCtrl.update(t);

    if (!isScene2) {
      tvState = { active: false, mode: 0, t, prog: 0 };
      doorLeft.leaf.position.z = doorLeft.baseZ;
      doorRight.leaf.position.z = doorRight.baseZ;
      slashA.visible = false;
      slashB.visible = false;
      slashStamp.visible = false;
      rulerGroup.visible = false;
      ghostGroup.visible = false;
      coreCapsule.root.rotation.y = t * 0.5;
      return;
    }

    // 1. Pintu kaca geser otomatis terbuka mulus (0.8 → 3.4 dtk)
    const openU = smooth(0.8, 3.4, t);
    doorLeft.leaf.position.z = doorLeft.baseZ - openU * 3.05;
    doorRight.leaf.position.z = doorRight.baseZ + openU * 3.05;

    // 2. Kapsul `NUCLEON CORE MODULE` berputar halus + denyut cincin Cherenkov
    coreCapsule.root.rotation.y = t * 0.72;
    coreCapsule.rings.emissiveIntensity = 1.65 + 0.4 * Math.sin(t * 3.2);

    // 3. State TV Micro-LED 4K Live 3D + HUD siaran kaca + balok laser silang merah 3D
    let mode: 0 | 1 | 2 | 3 = 0;
    let prog = 0;
    let slashU = 0;
    if (t >= 25.2 && t < 39.8) {
      mode = 1;
      prog = smooth(25.8, 36.8, t);
      slashU = smooth(36.6, 38.2, t);
    } else if (t >= 39.8 && t < 51.8) {
      mode = 2;
      prog = smooth(40.2, 49.4, t);
      slashU = smooth(49.2, 50.8, t);
    } else if (t >= 51.8) {
      mode = 3;
      prog = 1;
    }
    tvState = { active: true, mode, t, prog };

    const slashed = slashU > 0.65;
    const hudKey = `${mode}_${Math.round(prog * 24)}_${slashed ? 1 : 0}`;
    if (hudKey !== lastHudKey) {
      drawTvBroadcastHud(hudCtx, mode, prog, slashed);
      hudTex.needsUpdate = true;
      lastHudKey = hudKey;
    }
    const showSlash = slashU > 0.02;
    slashA.visible = showSlash;
    slashB.visible = slashU > 0.35;
    slashStamp.visible = slashed;
    if (showSlash) {
      slashA.scale.x = Math.max(0.01, clamp01(slashU * 1.8));
      slashB.scale.x = Math.max(0.01, clamp01((slashU - 0.35) * 1.8));
      if (slashed) {
        const pop = 0.85 + 0.15 * clamp01((slashU - 0.65) / 0.25);
        slashStamp.scale.setScalar(pop);
      }
    }

    // 4. Tablet kontrak tanda tangan hidup + stylus + serah kunci titanium (Shot 2.6: 59.0 → 68.9 dtk)
    const signU = smooth(60.2, 63.8, t);
    const confirmed = t >= 64.0;
    const tabKey = `${Math.round(signU * 28)}_${confirmed ? 1 : 0}`;
    if (tabKey !== lastTabKey) {
      drawContractTablet(tabCtx, signU, confirmed);
      tabTex.needsUpdate = true;
      lastTabKey = tabKey;
    }
    stylus.visible = t >= 59.0 && t <= 66.2;
    if (stylus.visible) {
      const sz = -0.14 + signU * 0.28;
      const sx = -0.055 + Math.sin(signU * Math.PI * 6) * 0.022;
      const liftY = t > 63.9 ? smooth(63.9, 65.1, t) * 0.14 : 0;
      stylus.position.set(sx, 0.014 + liftY, sz);
    }
    const keyU = smooth(65.0, 67.8, t);
    keyfob.position.set(
      -keyU * 0.28,
      1.055 + Math.sin(keyU * Math.PI * 0.85) * 0.16 + keyU * 0.06,
      0.34 - keyU * 0.05
    );
    keyfob.rotation.set(0, Math.PI * 0.5 + keyU * 0.45, keyU * 0.18);

    // 5. Mistar dimensi 3D `5,0 METER` & Siluet Hologram Mobil Bensin + EV (Shot 2.7: 68.9 → 95.0 dtk)
    const rulerU = smooth(71.5, 74.2, t);
    rulerGroup.visible = rulerU > 0.01;
    if (rulerGroup.visible) {
      rulerBar.scale.x = Math.max(0.01, rulerU);
      rulerPlaque.scale.setScalar(0.7 + 0.3 * rulerU);
    }

    const ghostU = smooth(78.5, 82.8, t);
    ghostGroup.visible = ghostU > 0.01;
    if (ghostGroup.visible) {
      gasHoloMat.opacity = ghostU * 0.38;
      evHoloMat.opacity = ghostU * 0.38;
      gasLabel.scale.setScalar(ghostU);
      evLabel.scale.setScalar(ghostU);
    }
  };

  const dispose = () => {
    preRenderHooks.delete(preRenderTv);
    tvTarget.dispose();
    hudTex.dispose();
    stampTex.dispose();
    tabTex.dispose();
    signTex.dispose();
  };

  return { group: root, update, dispose };
}
