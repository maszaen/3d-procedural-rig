/**
 * np01/lab/labInstruments.ts — Instrumen, glassware, komputer & spesimen (semua geometri nyata, lokal lab).
 */
import * as THREE from 'three';
import type { LabMats } from './labMats';
import { drawTexture } from './labMats';
import { bevelBox, lathe, merge, type P2 } from '../room/geo';
import { displayTexture } from './labFurniture';
import { LAB } from './labArch';
import { CHAMBER } from './chamber';

type V3 = [number, number, number];
function mk(g: THREE.BufferGeometry, m: THREE.Material, name: string, parent: THREE.Object3D, shadow = true) {
  const x = new THREE.Mesh(g, m);
  x.name = name;
  x.castShadow = shadow;
  x.receiveShadow = true;
  parent.add(x);
  return x;
}
function at(parent: THREE.Object3D, name: string, p: THREE.Vector3 | V3, rotY = 0) {
  const g = new THREE.Group();
  g.name = name;
  if (Array.isArray(p)) g.position.set(...p); else g.position.copy(p);
  g.rotation.y = rotY;
  parent.add(g);
  return g;
}
function emissiveScreen(t: THREE.Texture, k = 1) {
  return new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: k, roughness: 0.25 });
}

/* ─────────── glassware ─────────── */
/** Profil luar → lathe dinding kaca bertebal (luar + dalam) dan cairan sampai `fill` (0..1 tinggi). */
function vessel(parent: THREE.Object3D, M: LabMats, name: string, outer: P2[], wall: number, fill: number, liquid: THREE.Material | null, pos: V3, opts: { cap?: THREE.Material; capH?: number; grad?: boolean } = {}) {
  const g = at(parent, name, pos);
  const inner = outer.map(([r, y]) => [Math.max(0, r - wall), y + (y < 0.002 ? wall : 0)] as P2);
  const prof = [...outer, ...inner.slice().reverse()];
  mk(lathe(prof, 40), M.glass, `${name}_Glass`, g, false);
  const H = outer[outer.length - 1][1];
  if (liquid && fill > 0) {
    const yTop = H * fill;
    const lp: P2[] = [[0, wall + 0.0005]];
    for (const [r, y] of inner) if (y > wall && y < yTop) lp.push([Math.max(0, r - 0.0006), y]);
    const rTop = interpR(inner, yTop) - 0.0006;
    lp.push([rTop, yTop], [0, yTop]);
    mk(lathe(lp, 36), liquid, `${name}_Liquid`, g, false);
  }
  if (opts.grad) {
    // gradasi ukur: garis cetak putih pada kaca (geometri tipis)
    const lines: THREE.BufferGeometry[] = [];
    for (let i = 1; i < 10; i++) {
      const y = H * 0.1 + (H * 0.75 * i) / 10;
      const r = interpR(outer, y) + 0.0004;
      const w = i % 5 === 0 ? 0.6 : 0.35;
      lines.push(new THREE.TorusGeometry(r, 0.0004, 3, 24, w).rotateX(Math.PI / 2).translate(0, y, 0));
    }
    mk(merge(lines), new THREE.MeshBasicMaterial({ color: '#ffffff' }), `${name}_Graduations`, g, false);
  }
  if (opts.cap) {
    const rTop = outer[outer.length - 1][0];
    const ch = opts.capH ?? 0.025;
    const cap = lathe([[0, 0], [rTop + 0.003, 0], [rTop + 0.003, ch], [rTop - 0.002, ch + 0.003], [0, ch + 0.003]], 24);
    cap.translate(0, H - 0.004, 0);
    mk(cap, opts.cap, `${name}_Cap`, g);
  }
  return g;
}
function interpR(p: P2[], y: number) {
  for (let i = 1; i < p.length; i++) if (p[i][1] >= y) { const t = (y - p[i - 1][1]) / Math.max(1e-6, p[i][1] - p[i - 1][1]); return p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t; }
  return p[p.length - 1][0];
}
const PROF = {
  erlenmeyer: (s: number): P2[] => [[0, 0], [0.042 * s, 0], [0.045 * s, 0.006 * s], [0.016 * s, 0.1 * s], [0.014 * s, 0.13 * s], [0.016 * s, 0.135 * s]],
  beaker: (s: number): P2[] => [[0, 0], [0.033 * s, 0], [0.035 * s, 0.004 * s], [0.035 * s, 0.09 * s], [0.038 * s, 0.095 * s]],
  cylinder: (s: number): P2[] => [[0, 0], [0.03 * s, 0], [0.03 * s, 0.008 * s], [0.011 * s, 0.012 * s], [0.011 * s, 0.25 * s], [0.014 * s, 0.255 * s]],
  volumetric: (s: number): P2[] => [[0, 0], [0.03 * s, 0], [0.042 * s, 0.03 * s], [0.04 * s, 0.06 * s], [0.012 * s, 0.09 * s], [0.008 * s, 0.1 * s], [0.008 * s, 0.2 * s], [0.01 * s, 0.205 * s]],
  bottle: (s: number): P2[] => [[0, 0], [0.032 * s, 0], [0.034 * s, 0.006 * s], [0.034 * s, 0.11 * s], [0.024 * s, 0.135 * s], [0.014 * s, 0.14 * s], [0.014 * s, 0.155 * s]],
  jar: (s: number): P2[] => [[0, 0], [0.06 * s, 0], [0.062 * s, 0.006 * s], [0.062 * s, 0.16 * s], [0.058 * s, 0.168 * s], [0.058 * s, 0.175 * s]],
  tube: (): P2[] => [[0, 0.004], [0.004, 0.0005], [0.0075, 0.006], [0.0075, 0.15]],
};

function testTubeRack(parent: THREE.Object3D, M: LabMats, name: string, pos: V3, rotY: number, liquids: THREE.Material[]) {
  const g = at(parent, name, pos, rotY);
  const parts: THREE.BufferGeometry[] = [];
  for (const y of [0.0, 0.06]) {
    const plate = bevelBox(0.26, 0.006, 0.07, 0.002);
    plate.translate(0, y + 0.003, 0);
    parts.push(plate);
  }
  for (const s of [-1, 1]) {
    const side = bevelBox(0.006, 0.075, 0.07, 0.002);
    side.translate(s * 0.13, 0.037, 0);
    parts.push(side);
  }
  mk(merge(parts), M.plasticWhite, `${name}_Rack`, g);
  const capMats = [M.ledGreen, M.plasticDark, M.liquidRed, M.plasticWhite];
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 2; j++) {
      if ((i + j * 3) % 7 === 6) continue;
      const tx = -0.115 + i * 0.0255, tz = -0.018 + j * 0.036;
      const tg = vessel(g, M, 'TestTube', PROF.tube(), 0.0007, 0.35 + ((i * 7 + j) % 5) * 0.1, liquids[(i + j) % liquids.length], [tx, 0.004, tz]);
      const cap = lathe([[0, 0], [0.0085, 0], [0.0085, 0.014], [0.006, 0.016], [0, 0.016]], 16);
      cap.translate(0, 0.148, 0);
      mk(cap, (capMats[(i + j) % capMats.length] as THREE.Material), 'TestTube_Cap', tg);
      // label kecil
      const lab = new THREE.CylinderGeometry(0.0078, 0.0078, 0.025, 16, 1, true, 0, Math.PI);
      lab.translate(0, 0.1, 0);
      mk(lab, M.paper, 'TestTube_Label', tg, false);
    }
  }
  return g;
}

/* ─────────── instrumen ─────────── */
function microscope(parent: THREE.Object3D, M: LabMats, name: string, pos: THREE.Vector3, rotY: number, digital: boolean) {
  const g = at(parent, name, pos, rotY);
  const body = M.powderWhite;
  // basis + iluminator
  mk(bevelBox(0.2, 0.05, 0.26, 0.014).translate(0, 0.025, 0.02), body, 'Microscope_Base', g);
  mk(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 24).translate(0, 0.056, 0.05), M.glass, 'Microscope_FieldLens', g, false);
  mk(new THREE.CylinderGeometry(0.018, 0.018, 0.003, 24).translate(0, 0.0525, 0.05), M.ledWhite, 'Microscope_Illuminator', g, false);
  // lengan melengkung
  const arm = new THREE.Shape();
  arm.moveTo(-0.03, 0); arm.lineTo(0.03, 0); arm.bezierCurveTo(0.05, 0.12, 0.02, 0.26, -0.04, 0.33); arm.lineTo(-0.1, 0.33); arm.bezierCurveTo(-0.04, 0.24, -0.02, 0.12, -0.03, 0);
  const ag = new THREE.ExtrudeGeometry(arm, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 16 });
  ag.rotateY(Math.PI / 2);
  ag.translate(-0.035, 0.05, -0.07);
  mk(ag, body, 'Microscope_Arm', g);
  // meja spesimen + klip + stage mekanis
  mk(bevelBox(0.15, 0.012, 0.14, 0.003).translate(0, 0.17, 0.05), M.darkMetal, 'Microscope_Stage', g);
  const slide = bevelBox(0.075, 0.0012, 0.025, 0.0004);
  slide.translate(0, 0.1767, 0.055);
  mk(slide, M.glassThin, 'Microscope_GlassSlide', g, false);
  // sampel ter-Golgi di slide (bercak amber)
  mk(new THREE.CircleGeometry(0.008, 24).rotateX(-Math.PI / 2).translate(0, 0.1775, 0.055), new THREE.MeshStandardMaterial({ color: '#b5722a', roughness: 0.6, transparent: true, opacity: 0.85 }), 'Microscope_StainedSection', g, false);
  for (const s of [-1, 1]) mk(bevelBox(0.03, 0.003, 0.006, 0.001).translate(s * 0.03, 0.1785, 0.07), M.chrome, 'Microscope_StageClip', g);
  for (const dx of [0.0, 0.016]) mk(new THREE.CylinderGeometry(0.012 - dx * 0.25, 0.012 - dx * 0.25, 0.012, 20).rotateZ(Math.PI / 2).translate(0.085 + dx, 0.155, 0.08), M.plasticDark, 'Microscope_StageKnob', g);
  // kondensor
  mk(new THREE.CylinderGeometry(0.022, 0.018, 0.035, 24).translate(0, 0.145, 0.055), M.darkMetal, 'Microscope_Condenser', g);
  // revolver + 4 objektif
  mk(new THREE.CylinderGeometry(0.035, 0.04, 0.025, 32).rotateX(0.35).translate(0, 0.255, 0.04), M.chrome, 'Microscope_Nosepiece', g);
  const colors = ['#c43a31', '#e3b505', '#2a9d4b', '#1e63b8'];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const obj = lathe([[0, 0], [0.006, 0], [0.008, 0.01], [0.009, 0.03], [0.011, 0.04], [0, 0.04]], 20);
    obj.rotateX(Math.PI);
    obj.translate(Math.cos(a) * 0.02, 0.245, 0.055 + Math.sin(a) * 0.02 - 0.01);
    mk(obj, M.chrome, 'Microscope_Objective', g);
    mk(new THREE.TorusGeometry(0.0095, 0.0012, 4, 20).rotateX(Math.PI / 2).translate(Math.cos(a) * 0.02, 0.222, 0.045 + Math.sin(a) * 0.02), new THREE.MeshStandardMaterial({ color: colors[i] }), 'Microscope_ObjectiveBand', g, false);
  }
  // kepala binokular + 2 okuler
  mk(bevelBox(0.07, 0.06, 0.11, 0.012).rotateX(-0.5).translate(0, 0.31, 0.0), body, 'Microscope_Head', g);
  for (const s of [-1, 1]) {
    const ep = lathe([[0, 0], [0.011, 0], [0.011, 0.05], [0.014, 0.055], [0.014, 0.07], [0.009, 0.072], [0, 0.072]], 20);
    ep.rotateX(-0.75);
    ep.translate(s * 0.024, 0.335, -0.035);
    mk(ep, M.plasticDark, 'Microscope_Eyepiece', g);
  }
  // knop fokus kasar & halus (kedua sisi)
  for (const s of [-1, 1]) {
    mk(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 28).rotateZ(Math.PI / 2).translate(s * 0.052, 0.12, -0.04), M.plasticDark, 'Microscope_CoarseFocus', g);
    mk(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 24).rotateZ(Math.PI / 2).translate(s * 0.066, 0.12, -0.04), M.chrome, 'Microscope_FineFocus', g);
  }
  if (digital) {
    mk(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 20).translate(0, 0.37, 0.02), M.darkMetal, 'Microscope_TrinocularPort', g);
    mk(bevelBox(0.05, 0.05, 0.05, 0.008).translate(0, 0.42, 0.02), M.plasticDark, 'Microscope_Camera', g);
    const cable = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.44, 0.045), new THREE.Vector3(0.03, 0.45, 0.12), new THREE.Vector3(0.1, 0.05, 0.18), new THREE.Vector3(0.18, 0.005, 0.15)]);
    mk(new THREE.TubeGeometry(cable, 32, 0.003, 8, false), M.rubber, 'Microscope_CameraCable', g, false);
  }
  return g;
}

function centrifuge(parent: THREE.Object3D, M: LabMats, pos: THREE.Vector3, rotY: number) {
  const g = at(parent, 'Centrifuge', pos, rotY);
  mk(bevelBox(0.42, 0.24, 0.5, 0.04, 4).translate(0, 0.12, 0), M.plasticWhite, 'Centrifuge_Body', g);
  const lid = lathe([[0, 0], [0.17, 0], [0.17, 0.01], [0.14, 0.04], [0, 0.05]], 48);
  lid.translate(0, 0.24, -0.04);
  mk(lid, M.powderGrey, 'Centrifuge_Lid', g);
  mk(new THREE.CircleGeometry(0.07, 32).rotateX(-Math.PI / 2).translate(0, 0.291, -0.04), M.glass, 'Centrifuge_Window', g, false);
  const rotor = lathe([[0, 0], [0.06, 0], [0.065, 0.015], [0.03, 0.025], [0, 0.025]], 32);
  rotor.translate(0, 0.23, -0.04);
  const rot = mk(rotor, M.steel, 'Centrifuge_Rotor', g);
  rot.userData.spin = true;
  const panel = displayTexture('centrifuge', ['4000 RPM', '05:00'], '#9cf7ff');
  mk(new THREE.PlaneGeometry(0.16, 0.07).rotateX(-0.6).translate(0, 0.22, 0.235), emissiveScreen(panel), 'Centrifuge_Display', g, false);
  for (let i = 0; i < 3; i++) mk(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 16).rotateX(Math.PI / 2 - 0.6).translate(-0.06 + i * 0.06, 0.18, 0.25), i === 0 ? M.ledGreen : M.plasticDark, 'Centrifuge_Button', g, false);
  const vents: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) vents.push(new THREE.BoxGeometry(0.004, 0.08, 0.3).translate(0.211, 0.12, -0.15 + i * 0.04));
  mk(merge(vents), M.plasticDark, 'Centrifuge_Vents', g, false);
  return rot;
}

function spectrophotometer(parent: THREE.Object3D, M: LabMats, pos: THREE.Vector3, rotY: number) {
  const g = at(parent, 'Spectrophotometer', pos, rotY);
  mk(bevelBox(0.45, 0.16, 0.36, 0.02, 3).translate(0, 0.08, 0), M.plasticWhite, 'Spectro_Body', g);
  mk(bevelBox(0.14, 0.03, 0.14, 0.01).translate(-0.12, 0.175, -0.05), M.plasticDark, 'Spectro_SampleLid', g);
  const sc = drawTexture('spectro', 256, 160, (c, w, h) => {
    c.fillStyle = '#071820'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#5ef2ff'; c.lineWidth = 3; c.beginPath();
    for (let x = 0; x < w; x++) { const y = h - 20 - 100 * Math.exp(-((x - 120) ** 2) / 900) - 30 * Math.exp(-((x - 190) ** 2) / 400); x ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke(); c.fillStyle = '#5ef2ff'; c.font = '18px Consolas'; c.fillText('A=0.842  λ 562nm', 10, 22);
  });
  mk(new THREE.PlaneGeometry(0.16, 0.1).rotateX(-0.5).translate(0.1, 0.15, 0.13), emissiveScreen(sc), 'Spectro_Display', g, false);
  for (let i = 0; i < 12; i++) mk(bevelBox(0.016, 0.006, 0.014, 0.002).rotateX(-0.5).translate(0.04 + (i % 4) * 0.024, 0.12 - Math.floor(i / 4) * 0.012, 0.165 + Math.floor(i / 4) * 0.008), M.plasticDark, 'Spectro_Key', g, false);
  const cuv = vessel(g, M, 'Cuvette', [[0, 0], [0.006, 0], [0.006, 0.045]], 0.0008, 0.7, M.liquidBlue, [-0.25, 0.0, 0.12]);
  void cuv;
}

function balance(parent: THREE.Object3D, M: LabMats, pos: THREE.Vector3, rotY: number) {
  const g = at(parent, 'AnalyticalBalance', pos, rotY);
  mk(bevelBox(0.22, 0.08, 0.34, 0.012).translate(0, 0.04, 0), M.plasticWhite, 'Balance_Body', g);
  mk(new THREE.CylinderGeometry(0.045, 0.045, 0.004, 32).translate(0, 0.1, -0.03), M.steel, 'Balance_Pan', g);
  // draft shield kaca + bingkai
  for (const [w, h, d, x, y, z] of [[0.2, 0.22, 0.004, 0, 0.19, -0.16], [0.2, 0.004, 0.24, 0, 0.3, -0.04], [0.004, 0.22, 0.24, 0.1, 0.19, -0.04], [0.004, 0.22, 0.24, -0.1, 0.19, -0.04], [0.2, 0.22, 0.004, 0, 0.19, 0.08]] as const)
    mk(new THREE.BoxGeometry(w, h, d).translate(x, y, z), M.glass, 'Balance_DraftShield', g, false);
  const bd = displayTexture('balance', ['0.2416 g'], '#7dff9a');
  mk(new THREE.PlaneGeometry(0.12, 0.04).rotateX(-0.4).translate(0, 0.07, 0.165), emissiveScreen(bd), 'Balance_Display', g, false);
  const boat = bevelBox(0.03, 0.006, 0.03, 0.002);
  boat.translate(0, 0.105, -0.03);
  mk(boat, M.plasticWhite, 'Balance_WeighBoat', g);
}

function stirrer(parent: THREE.Object3D, M: LabMats, pos: THREE.Vector3, rotY: number) {
  const g = at(parent, 'MagneticStirrer', pos, rotY);
  mk(bevelBox(0.18, 0.09, 0.26, 0.012).translate(0, 0.045, 0), M.plasticWhite, 'Stirrer_Body', g);
  mk(bevelBox(0.16, 0.008, 0.16, 0.004).translate(0, 0.094, -0.03), new THREE.MeshPhysicalMaterial({ color: '#e8e6e0', roughness: 0.2, clearcoat: 0.8 }), 'Stirrer_CeramicTop', g);
  for (const x of [-0.04, 0.04]) mk(new THREE.CylinderGeometry(0.014, 0.016, 0.02, 20).rotateX(Math.PI / 2).translate(x, 0.05, 0.135), M.plasticDark, 'Stirrer_Knob', g);
  mk(new THREE.CircleGeometry(0.004, 12).translate(0, 0.075, 0.131), M.ledRed, 'Stirrer_HeatLED', g, false);
  vessel(g, M, 'Stirrer_Beaker', PROF.beaker(1.2), 0.0015, 0.6, M.liquidAmber, [0, 0.098, -0.03], { grad: true });
  const bar = new THREE.CapsuleGeometry(0.004, 0.025, 4, 8);
  bar.rotateZ(Math.PI / 2);
  bar.translate(0, 0.106, 0);
  const sb = mk(bar, M.plasticWhite, 'Stirrer_StirBar', g);
  sb.position.z = -0.03;
  sb.geometry.translate(0, 0, 0);
  sb.userData.spin = true;
  return sb;
}

function vortex(parent: THREE.Object3D, M: LabMats, pos: THREE.Vector3, rotY: number) {
  const g = at(parent, 'VortexMixer', pos, rotY);
  mk(bevelBox(0.13, 0.08, 0.16, 0.02, 3).translate(0, 0.04, 0), M.plasticWhite, 'Vortex_Base', g);
  mk(lathe([[0, 0], [0.025, 0], [0.03, 0.015], [0.02, 0.025], [0, 0.02]], 24).translate(0, 0.08, 0), M.rubber, 'Vortex_Cup', g);
  mk(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 20).rotateX(Math.PI / 2).translate(0, 0.04, 0.081), M.plasticDark, 'Vortex_Dial', g);
}

function instrumentTray(parent: THREE.Object3D, M: LabMats, pos: THREE.Vector3, rotY: number) {
  const g = at(parent, 'InstrumentTray', pos, rotY);
  const tray = new THREE.Shape();
  tray.moveTo(-0.16, -0.1); tray.lineTo(0.16, -0.1); tray.lineTo(0.16, 0.1); tray.lineTo(-0.16, 0.1); tray.closePath();
  mk(new THREE.ExtrudeGeometry(tray, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, 0.004, 0), M.steel, 'Tray_Steel', g);
  // pinset, gunting, skalpel
  const tools: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) tools.push(new THREE.BoxGeometry(0.004, 0.003, 0.13).rotateY(s * 0.04).translate(-0.08 + s * 0.004, 0.018, 0));
  const blade = new THREE.Shape(); blade.moveTo(0, 0); blade.lineTo(0.03, 0.004); blade.lineTo(0.03, -0.004); blade.closePath();
  tools.push(new THREE.BoxGeometry(0.008, 0.004, 0.09).translate(0.02, 0.018, 0.0));
  tools.push(new THREE.ExtrudeGeometry(blade, { depth: 0.0008, bevelEnabled: false }).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(0.02, 0.019, 0.075));
  for (const s of [-1, 1]) {
    tools.push(new THREE.BoxGeometry(0.003, 0.003, 0.08).rotateY(s * 0.08).translate(0.09, 0.018, -0.01));
    tools.push(new THREE.TorusGeometry(0.01, 0.002, 6, 16).rotateX(Math.PI / 2).translate(0.09 + s * 0.012, 0.018, 0.045));
  }
  mk(merge(tools), M.chrome, 'Tray_Instruments', g);
}

/* ─────────── tengkorak (model anatomi) ─────────── */
function skull(parent: THREE.Object3D, M: LabMats, pos: THREE.Vector3, rotY: number) {
  const g = at(parent, 'AnatomicalSkull', pos, rotY);
  const cr = new THREE.SphereGeometry(0.075, 64, 48);
  const p = cr.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const nx = x / 0.075, ny = y / 0.075, nz = z / 0.075;
    x *= 0.82; z *= 1.08;
    // wajah: bagian depan-bawah menyempit & rata
    const face = Math.max(0, nz) * Math.max(0, -ny + 0.2);
    z -= face * 0.02; x *= 1 - face * 0.25;
    // rongga mata
    for (const s of [-1, 1]) {
      const d = Math.hypot(nx - s * 0.36, ny + 0.05, nz - 0.86);
      const k = Math.exp(-(d * d) / 0.035);
      x -= x * 0.0; z -= k * 0.022; y += k * 0.002;
    }
    // rongga hidung
    const dn = Math.hypot(nx, ny + 0.38, nz - 0.9);
    z -= Math.exp(-(dn * dn) / 0.012) * 0.016;
    // tulang pipi
    for (const s of [-1, 1]) { const dz = Math.hypot(nx - s * 0.7, ny + 0.25, nz - 0.55); x += s * Math.exp(-(dz * dz) / 0.03) * 0.008; }
    if (ny < -0.55) y = -0.55 * 0.075 + (y + 0.55 * 0.075) * 0.3;
    p.setXYZ(i, x, y, z);
  }
  cr.computeVertexNormals();
  cr.translate(0, 0.1, 0);
  mk(cr, M.bone, 'Skull_Cranium', g);
  // rahang bawah
  const jaw = new THREE.TorusGeometry(0.042, 0.011, 12, 32, Math.PI);
  jaw.rotateX(Math.PI / 2);
  jaw.scale(1, 1, 1.2);
  jaw.translate(0, 0.05, 0.022);
  mk(jaw, M.bone, 'Skull_Mandible', g);
  const teeth: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * 0.12 + (i / 13) * Math.PI * 0.76;
    teeth.push(bevelBox(0.006, 0.009, 0.006, 0.002).translate(Math.cos(a) * 0.04, 0.066, 0.022 + Math.sin(a) * 0.048));
  }
  mk(merge(teeth), new THREE.MeshStandardMaterial({ color: '#efe8d6', roughness: 0.35 }), 'Skull_Teeth', g);
  // dudukan
  mk(lathe([[0, 0], [0.06, 0], [0.06, 0.012], [0.012, 0.02], [0.01, 0.04], [0, 0.04]], 32), M.walnut, 'Skull_Stand', g);
}

/* ─────────── layar & komputer ─────────── */
function screenTexture(kind: 'chamber' | 'graph' | 'mri' | 'neuron' | 'data', key: string) {
  return drawTexture(key, 1024, 576, (c, w, h) => {
    c.fillStyle = '#071019'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#0d2233'; c.fillRect(0, 0, w, 44);
    c.fillStyle = '#9cf7ff'; c.font = 'bold 26px Segoe UI, Arial';
    const title = { chamber: 'SPECIMEN CHAMBER 01 · PRESERVATION MONITOR', graph: 'ELECTROPHYSIOLOGY · LFP', mri: 'MRI · T1 SAGITTAL', neuron: 'CONFOCAL · GOLGI STAIN', data: 'SAMPLE INVENTORY' }[kind];
    c.fillText(title, 20, 30);
    if (kind === 'chamber') {
      const rows: Array<[string, string, string]> = [['TEMPERATURE', '4.0 °C', '#7dff9a'], ['FIXATIVE', '10% NBF', '#9cf7ff'], ['LIQUID LEVEL', '96.4 %', '#7dff9a'], ['pH', '7.21', '#7dff9a'], ['TURBIDITY', '0.3 NTU', '#9cf7ff'], ['SEAL PRESSURE', '1.02 bar', '#ffd27a']];
      rows.forEach(([k, v, col], i) => {
        const y = 100 + i * 70;
        c.fillStyle = '#5a7d93'; c.font = '24px Segoe UI'; c.fillText(k, 40, y);
        c.fillStyle = col; c.font = 'bold 40px Consolas'; c.fillText(v, 330, y + 4);
        c.fillStyle = '#12283a'; c.fillRect(600, y - 26, 380, 30);
        c.fillStyle = col; c.fillRect(600, y - 26, 380 * (0.4 + ((i * 37) % 50) / 100), 30);
      });
    } else if (kind === 'graph') {
      for (let ch = 0; ch < 6; ch++) {
        c.strokeStyle = ['#5ef2ff', '#7dff9a', '#ffd27a', '#ff8fa3', '#b79cff', '#9cf7ff'][ch]; c.lineWidth = 2; c.beginPath();
        for (let x = 0; x < w; x += 2) { const y = 90 + ch * 80 + Math.sin(x * 0.05 + ch) * 12 + Math.sin(x * 0.17 + ch * 3) * 6 + (x % 230 < 6 ? -40 : 0); x ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.stroke();
      }
    } else if (kind === 'mri') {
      const grd = c.createRadialGradient(w / 2, h / 2 + 20, 20, w / 2, h / 2, 230);
      grd.addColorStop(0, '#bdbdbd'); grd.addColorStop(0.6, '#6d6d6d'); grd.addColorStop(1, '#111');
      c.fillStyle = grd; c.beginPath(); c.ellipse(w / 2, h / 2 + 20, 230, 200, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#2a2a2a'; c.lineWidth = 4;
      for (let i = 0; i < 40; i++) { const a = i * 0.5; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 60, h / 2 + 20 + Math.sin(a) * 50); c.quadraticCurveTo(w / 2 + Math.cos(a + 0.3) * 150, h / 2 + 20 + Math.sin(a) * 150, w / 2 + Math.cos(a) * 210, h / 2 + 20 + Math.sin(a) * 180); c.stroke(); }
    } else if (kind === 'neuron') {
      c.fillStyle = '#c9893a'; c.fillRect(0, 44, w, h - 44);
      c.strokeStyle = '#1a0f05'; c.fillStyle = '#1a0f05'; c.lineWidth = 3;
      for (let n = 0; n < 5; n++) {
        const cx = 150 + n * 180, cy = 330 + (n % 2) * 60;
        c.beginPath(); c.moveTo(cx - 10, cy); c.lineTo(cx + 10, cy); c.lineTo(cx, cy - 22); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(cx, cy - 22); c.lineTo(cx + 6, 60); c.stroke();
        for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(k) * 70, cy + 30 + Math.sin(k * 2) * 40); c.stroke(); }
      }
    } else {
      c.font = '22px Consolas';
      for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#9cf7ff' : '#5a7d93'; c.fillText(`NP-${String(1040 + i).padStart(5, '0')}   cortex.M1   -80°C   rack ${1 + (i % 4)}   OK`, 30, 90 + i * 30); }
    }
  });
}

function workstation(parent: THREE.Object3D, M: LabMats, name: string, pos: THREE.Vector3, rotY: number, screens: Array<'chamber' | 'graph' | 'mri' | 'neuron' | 'data'>) {
  const g = at(parent, name, pos, rotY);
  const n = screens.length;
  screens.forEach((kind, i) => {
    const x = (i - (n - 1) / 2) * 0.58;
    const ang = (i - (n - 1) / 2) * -0.35;
    const mg = at(g, `${name}_Monitor${i}`, [x, 0, -0.18 + Math.abs(i - (n - 1) / 2) * 0.08], ang);
    mk(bevelBox(0.56, 0.33, 0.025, 0.006).translate(0, 0.33, 0), M.plasticDark, 'Monitor_Bezel', mg);
    mk(new THREE.PlaneGeometry(0.54, 0.305).translate(0, 0.33, 0.0128), emissiveScreen(screenTexture(kind, `${name}_${kind}_${i}`), 0.95), 'Monitor_Screen', mg, false);
    mk(bevelBox(0.05, 0.16, 0.03, 0.006).translate(0, 0.1, -0.03), M.steelDark, 'Monitor_Neck', mg);
    mk(bevelBox(0.22, 0.012, 0.16, 0.004).translate(0, 0.006, -0.03), M.steelDark, 'Monitor_Foot', mg);
  });
  // keyboard dengan tuts individual (instanced) + mouse
  const kb = at(g, `${name}_Keyboard`, [0, 0, 0.12], 0);
  mk(bevelBox(0.44, 0.018, 0.14, 0.006).translate(0, 0.009, 0), M.plasticDark, 'Keyboard_Base', kb);
  const keyG = bevelBox(0.016, 0.008, 0.016, 0.002);
  const keys = new THREE.InstancedMesh(keyG, M.plasticDark, 15 * 5);
  const m4 = new THREE.Matrix4();
  let k = 0;
  for (let r = 0; r < 5; r++) for (let c2 = 0; c2 < 15; c2++) { m4.makeTranslation(-0.2 + c2 * 0.0285, 0.022, -0.055 + r * 0.0275); keys.setMatrixAt(k++, m4); }
  keys.name = 'Keyboard_Keys';
  kb.add(keys);
  const mouse = new THREE.SphereGeometry(0.03, 20, 12);
  mouse.scale(0.6, 0.35, 1);
  mouse.translate(0.3, 0.01, 0.12);
  mk(mouse, M.plasticDark, 'Mouse', g);
  return g;
}

export interface InstrumentsBuild { group: THREE.Group; update: (t: number) => void }

export function buildLabInstruments(M: LabMats, A: Record<string, THREE.Vector3>): InstrumentsBuild {
  const group = new THREE.Group();
  group.name = 'NP01_Lab_Instruments';
  const faceRight = -Math.PI / 2 + Math.PI; // meja kiri: instrumen menghadap +x
  const R = Math.PI / 2;
  // mikroskop: sisi okuler (pengamat) ada di −z lokal → rotasi −90° agar pengamat duduk di sisi ruang (+x)
  const scope = microscope(group, M, 'Microscope_Main', A.microscope, -R, false);
  group.userData.mainScope = scope;
  microscope(group, M, 'Microscope_Digital', A.digitalScope, -R, true);
  const rotor = centrifuge(group, M, A.centrifuge, R);
  spectrophotometer(group, M, A.spectro, R);
  balance(group, M, A.balance, R);
  const stirBar = stirrer(group, M, A.stirrer, R);
  vortex(group, M, A.vortex, R);
  void faceRight;

  // workstation kecil di samping mikroskop digital (layar Golgi) & monitoring menghadap tabung (3 layar)
  workstation(group, M, 'Workstation_Scope', new THREE.Vector3(LAB.x0 + 0.35, 0.9, -1.25), R, ['neuron']);
  const md = A.monitorDesk;
  workstation(group, M, 'MonitoringStation_Screens', md, A.monitorDeskYaw.x, ['graph', 'chamber', 'mri']);
  const pc = bevelBox(0.2, 0.42, 0.42, 0.01);
  pc.translate(0, 0.21 + 0.012, 0);
  const pcg = at(group, 'Workstation_Tower', new THREE.Vector3(md.x + 0.45, 0, md.z + 0.2), A.monitorDeskYaw.x);
  mk(pc, M.plasticDark, 'Tower_Case', pcg);
  mk(new THREE.CircleGeometry(0.005, 12).translate(0.0, 0.38, 0.211), M.ledCyan, 'Tower_PowerLED', pcg, false);

  // glassware di meja L1 (dekat wastafel) & di dalam lemari
  const gl = A.glassL1;
  const L = [M.liquidBlue, M.liquidAmber, M.liquidGreen, M.liquidClear, M.liquidRed];
  vessel(group, M, 'Erlenmeyer_250', PROF.erlenmeyer(1.2), 0.0016, 0.45, M.liquidBlue, [gl.x + 0.05, gl.y, gl.z + 0.1], { grad: true });
  vessel(group, M, 'Erlenmeyer_100', PROF.erlenmeyer(0.85), 0.0014, 0.4, M.liquidGreen, [gl.x - 0.05, gl.y, gl.z + 0.22]);
  vessel(group, M, 'Beaker_500', PROF.beaker(1.6), 0.0016, 0.55, M.liquidClear, [gl.x + 0.12, gl.y, gl.z - 0.12], { grad: true });
  vessel(group, M, 'Beaker_100', PROF.beaker(1.0), 0.0014, 0.3, M.liquidAmber, [gl.x - 0.1, gl.y, gl.z - 0.05], { grad: true });
  vessel(group, M, 'GradCylinder', PROF.cylinder(1.1), 0.0013, 0.62, M.liquidBlue, [gl.x + 0.2, gl.y, gl.z + 0.05], { grad: true });
  vessel(group, M, 'Volumetric_250', PROF.volumetric(1.1), 0.0013, 0.4, M.liquidClear, [gl.x - 0.16, gl.y, gl.z + 0.12], { cap: M.plasticWhite, capH: 0.02 });
  testTubeRack(group, M, 'TestTubeRack_A', [gl.x + 0.05, gl.y, gl.z - 0.32], R, L);
  // corong + batang pengaduk + cawan petri
  const fun = lathe([[0.004, 0], [0.004, 0.06], [0.006, 0.065], [0.045, 0.11], [0.047, 0.112]], 32);
  const fg = at(group, 'Funnel', [gl.x - 0.2, gl.y + 0.13, gl.z - 0.12]);
  mk(fun, M.glass, 'Funnel_Glass', fg, false);
  mk(new THREE.CylinderGeometry(0.003, 0.003, 0.24, 10).rotateZ(1.25).translate(gl.x + 0.0, gl.y + 0.025, gl.z + 0.0), M.glass, 'StirringRod', group, false);
  for (let i = 0; i < 4; i++) {
    const pd = at(group, 'PetriDish', [gl.x - 0.02 + (i % 2) * 0.1, gl.y + Math.floor(i / 2) * 0.016, gl.z + 0.33]);
    mk(lathe([[0, 0], [0.045, 0], [0.045, 0.012], [0.043, 0.012], [0.043, 0.0015], [0, 0.0015]], 40), M.glassThin, 'PetriDish_Base', pd, false);
    mk(new THREE.CylinderGeometry(0.042, 0.042, 0.003, 32).translate(0, 0.003, 0), new THREE.MeshStandardMaterial({ color: '#d9c27a', transparent: true, opacity: 0.85, roughness: 0.3 }), 'PetriDish_Agar', pd, false);
  }
  // kondensor berjaket pada statif + klem + selang
  {
    const st = at(group, 'RetortStand_Condenser', [A.fumeHood.x + 0.2, A.fumeHood.y, A.fumeHood.z + 0.05]);
    mk(bevelBox(0.18, 0.012, 0.26, 0.004).translate(0, 0.006, 0), M.darkMetal, 'Stand_Base', st);
    mk(new THREE.CylinderGeometry(0.006, 0.006, 0.7, 12).translate(-0.06, 0.35, -0.08), M.chrome, 'Stand_Rod', st);
    const cond = new THREE.Group();
    cond.position.set(0.02, 0.38, -0.02);
    cond.rotation.z = 0.5;
    st.add(cond);
    mk(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 24, 1, true), M.glass, 'Condenser_Jacket', cond, false);
    mk(new THREE.CylinderGeometry(0.006, 0.006, 0.42, 16, 1, true), M.glass, 'Condenser_InnerTube', cond, false);
    for (const y of [-0.13, 0.13]) mk(new THREE.CylinderGeometry(0.005, 0.005, 0.04, 12).rotateZ(Math.PI / 2).translate(0.03, y, 0), M.glass, 'Condenser_Port', cond, false);
    mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.12, 0.25, -0.02), new THREE.Vector3(0.2, 0.15, 0.05), new THREE.Vector3(0.25, 0.01, 0.1)]), 20, 0.006, 8), M.rubber, 'Condenser_Tubing', st, false);
    mk(bevelBox(0.08, 0.02, 0.02, 0.004).translate(-0.02, 0.4, -0.06), M.darkMetal, 'Stand_Clamp', st);
    vessel(st, M, 'RoundBottomFlask', [[0, 0.0], [0.03, 0.01], [0.045, 0.045], [0.03, 0.08], [0.012, 0.095], [0.012, 0.13]], 0.0015, 0.35, M.liquidAmber, [0.12, 0.08, 0.06]);
  }
  // botol reagen di lemari tinggi (amber & bening, berlabel)
  for (const [ci, cab] of [A.tallCab0, A.tallCab1].entries()) {
    for (let s = 0; s < 4; s++) {
      for (let i = 0; i < 6; i++) {
        const x = cab.x - 0.28 + i * 0.11, y = 0.25 + (s + 1) * 0.38 + 0.008;
        const amber = (i + s + ci) % 3 === 0;
        const bg = vessel(group, M, 'ReagentBottle', PROF.bottle(0.9 + ((i * 3 + s) % 3) * 0.12), 0.0018, 0.6 + ((i + s) % 3) * 0.1, amber ? M.liquidAmber : L[(i + s) % L.length], [x, y, cab.z], { cap: amber ? M.plasticDark : M.plasticWhite, capH: 0.022 });
        if (amber) bg.children.forEach((c) => { if ((c as THREE.Mesh).name.endsWith('_Glass')) (c as THREE.Mesh).material = new THREE.MeshPhysicalMaterial({ color: '#8a4a12', roughness: 0.05, transmission: 0.85, thickness: 0.004, transparent: true }); });
        const lab = new THREE.CylinderGeometry(0.0308, 0.0308, 0.05, 24, 1, true, -0.8, 1.6);
        lab.translate(0, 0.06, 0);
        mk(lab, M.paper, 'ReagentBottle_Label', bg, false);
      }
    }
  }
  // pipet: mikropipet di dudukan + pipet kaca
  {
    const pg = at(group, 'PipetteStand', [A.balance.x + 0.02, A.balance.y, A.balance.z + 0.32], R);
    mk(bevelBox(0.16, 0.012, 0.08, 0.004).translate(0, 0.006, 0), M.plasticWhite, 'PipetteStand_Base', pg);
    mk(bevelBox(0.012, 0.3, 0.012, 0.003).translate(0, 0.15, -0.03), M.plasticWhite, 'PipetteStand_Post', pg);
    for (let i = 0; i < 4; i++) {
      const mp = lathe([[0, 0], [0.0015, 0], [0.004, 0.04], [0.007, 0.05], [0.009, 0.15], [0.012, 0.17], [0.009, 0.19], [0.006, 0.205], [0, 0.21]], 16);
      mp.translate(-0.06 + i * 0.04, 0.03, -0.012);
      mk(mp, i % 2 ? M.plasticWhite : M.powderGrey, 'Micropipette', pg);
      mk(new THREE.CylinderGeometry(0.0045, 0.0045, 0.012, 10).translate(-0.06 + i * 0.04, 0.245, -0.012), [M.ledRed, M.ledGreen, M.liquidBlue, M.ledAmber][i], 'Micropipette_Plunger', pg, false);
    }
  }
  instrumentTray(group, M, new THREE.Vector3(A.specimens.x - 0.05, A.specimens.y, A.specimens.z + 0.55), -R);

  // area spesimen: toples bersegel berisi spesimen + tengkorak + model otak + rak tabung
  {
    const sp = A.specimens;
    for (let i = 0; i < 4; i++) {
      const jg = vessel(group, M, 'SpecimenJar', PROF.jar(1 + (i % 2) * 0.25), 0.003, 0.88, M.liquidClear, [sp.x - 0.05, sp.y, sp.z - 0.55 + i * 0.17], { cap: M.steel, capH: 0.03 });
      const org = new THREE.SphereGeometry(0.035 + (i % 2) * 0.01, 32, 20);
      const pp = org.getAttribute('position') as THREE.BufferAttribute;
      for (let v = 0; v < pp.count; v++) {
        const x = pp.getX(v), y = pp.getY(v), z = pp.getZ(v);
        const n = 1 + 0.08 * Math.sin(x * 120 + y * 80) * Math.sin(z * 100);
        pp.setXYZ(v, x * n * 1.1, y * n * 0.8, z * n);
      }
      org.computeVertexNormals();
      org.translate(0, 0.08, 0);
      mk(org, new THREE.MeshPhysicalMaterial({ color: ['#d8c4a6', '#c9a98a', '#d2b79a', '#bfa083'][i], roughness: 0.55, clearcoat: 0.3 }), 'SpecimenJar_Tissue', jg);
      const tag = new THREE.CylinderGeometry(0.0625, 0.0625, 0.05, 24, 1, true, -0.6, 1.2);
      tag.translate(0, 0.05, 0);
      mk(tag, M.paper, 'SpecimenJar_Label', jg, false);
    }
    skull(group, M, new THREE.Vector3(sp.x - 0.15, sp.y, sp.z + 0.12), -R - 0.4);
    testTubeRack(group, M, 'TestTubeRack_Specimen', [sp.x - 0.25, sp.y, sp.z + 0.32], -R, [M.liquidRed, M.liquidAmber, M.liquidClear]);
  }

  // kursi lab (stool) di mikroskop utama: dudukan + tiang gas + kaki bintang beroda + cincin kaki
  {
    const s = at(group, 'LabStool', A.scientistSeat, 0);
    mk(lathe([[0, 0], [0.19, 0], [0.2, 0.02], [0.19, 0.06], [0.15, 0.075], [0, 0.08]], 40).translate(0, 0.62, 0), M.plasticDark, 'Stool_Seat', s);
    mk(new THREE.CylinderGeometry(0.025, 0.03, 0.42, 20).translate(0, 0.4, 0), M.chrome, 'Stool_GasLift', s);
    mk(new THREE.TorusGeometry(0.2, 0.01, 8, 40).rotateX(Math.PI / 2).translate(0, 0.3, 0), M.chrome, 'Stool_FootRing', s);
    const star: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      star.push(bevelBox(0.28, 0.03, 0.05, 0.01).translate(0.14, 0.09, 0).rotateY(a));
      star.push(new THREE.SphereGeometry(0.025, 14, 10).translate(Math.cos(a) * 0.28, 0.03, -Math.sin(a) * 0.28));
    }
    mk(merge(star), M.plasticDark, 'Stool_StarBase', s);
  }

  // model otak anatomi di meja spesimen ditaruh oleh dunia (pakai geometri otak), titik dudukan:
  group.userData.brainModelAt = new THREE.Vector3(A.specimens.x - 0.1, A.specimens.y + 0.06, A.specimens.z - 0.95);
  void CHAMBER;

  const update = (t: number) => {
    rotor.rotation.y = t * 40;
    stirBar.rotation.y = t * 12;
  };
  return { group, update };
}
