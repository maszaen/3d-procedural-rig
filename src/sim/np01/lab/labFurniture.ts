/**
 * np01/lab/labFurniture.ts — Furnitur & alat berdiri laboratorium (lokal lab, sisi +z terbuka).
 * Meja kerja (rangka stainless, worktop epoxy, lemari & laci, backsplash + stopkontak), lemari dinding berkaca,
 * wastafel lab, fume hood, biosafety cabinet, kulkas lab, freezer −80 °C, autoclave, rak server, pemurni air,
 * pompa vakum, rak pengering glassware, meja monitoring.
 */
import * as THREE from 'three';
import type { LabMats } from './labMats';
import { drawTexture } from './labMats';
import { bevelBox, lathe, merge } from '../room/geo';
import { LAB } from './labArch';

type V3 = [number, number, number];
function mk(g: THREE.BufferGeometry, m: THREE.Material, name: string, parent: THREE.Object3D, shadow = true) {
  const x = new THREE.Mesh(g, m);
  x.name = name;
  x.castShadow = shadow;
  x.receiveShadow = true;
  parent.add(x);
  return x;
}
function placed(parent: THREE.Object3D, name: string, pos: V3, rotY: number) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(...pos);
  g.rotation.y = rotY;
  parent.add(g);
  return g;
}

/** gagang tarik bar stainless */
function barHandle(len: number, out = 0.035) {
  const bar = new THREE.CylinderGeometry(0.006, 0.006, len, 12);
  bar.rotateZ(Math.PI / 2);
  bar.translate(0, 0, out);
  const parts: THREE.BufferGeometry[] = [bar];
  for (const s of [-1, 1]) {
    const post = new THREE.CylinderGeometry(0.005, 0.005, out, 10);
    post.rotateX(Math.PI / 2);
    post.translate(s * (len / 2 - 0.01), 0, out / 2);
    parts.push(post);
  }
  return merge(parts);
}

/** Layar LCD tekstur (angka/grafik) */
export function displayTexture(key: string, lines: string[], color = '#5ef2ff', bg = '#05131a') {
  return drawTexture(key, 256, 128, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = color;
    g.font = 'bold 34px Consolas, monospace';
    g.textAlign = 'left';
    lines.forEach((l, i) => g.fillText(l, 12, 42 + i * 40));
  });
}

/**
 * Meja kerja lab sepanjang `len` (sumbu lokal x), menghadap +z. Lemari/laci di bawah, kaki leveling.
 * `sinkAt` = posisi x wastafel (opsional).
 */
function workbench(M: LabMats, parent: THREE.Object3D, name: string, pos: V3, rotY: number, len: number, opts: { sinkAt?: number; upper?: boolean } = {}) {
  const g = placed(parent, name, pos, rotY);
  const D = 0.75, H = 0.9, T = 0.032;
  // worktop resin epoxy dengan bibir depan bevel
  const top = bevelBox(len, T, D, 0.006, 3);
  top.translate(0, H - T / 2, D / 2);
  mk(top, M.epoxyTop, 'Bench_EpoxyTop', g);
  // rangka stainless: kaki + palang
  const frame: THREE.BufferGeometry[] = [];
  const nLeg = Math.max(2, Math.round(len / 1.2) + 1);
  for (let i = 0; i < nLeg; i++) {
    const x = -len / 2 + 0.04 + (i / (nLeg - 1)) * (len - 0.08);
    for (const z of [0.06, D - 0.06]) {
      const leg = bevelBox(0.04, H - T - 0.04, 0.04, 0.004);
      leg.translate(x, (H - T - 0.04) / 2 + 0.04, z);
      frame.push(leg);
      const foot = lathe([[0, 0], [0.025, 0], [0.025, 0.012], [0.008, 0.02], [0.008, 0.04], [0, 0.04]], 16);
      foot.translate(x, 0.012, z);
      frame.push(foot);
    }
  }
  const rail = bevelBox(len - 0.04, 0.04, 0.04, 0.004);
  rail.translate(0, H - T - 0.02, D - 0.06);
  frame.push(rail);
  mk(merge(frame), M.steel, 'Bench_SteelFrame', g);
  frame.forEach((f) => f.dispose());
  // lemari bawah (pintu & laci bergantian), pintu powder-coat putih + gagang bar
  const cabW = 0.6;
  const nCab = Math.floor((len - 0.1) / cabW);
  const handles: THREE.BufferGeometry[] = [];
  for (let i = 0; i < nCab; i++) {
    const x = -len / 2 + 0.05 + cabW * (i + 0.5);
    if (opts.sinkAt !== undefined && Math.abs(x - opts.sinkAt) < 0.45) continue;
    const box = bevelBox(cabW - 0.01, H - T - 0.12, D - 0.12, 0.004);
    box.translate(x, (H - T - 0.12) / 2 + 0.1, (D - 0.12) / 2 + 0.03);
    mk(box, M.powderWhite, 'Bench_Cabinet', g);
    if (i % 2 === 0) {
      // 3 laci
      const dh = (H - T - 0.14) / 3;
      for (let k = 0; k < 3; k++) {
        const y = 0.11 + dh * (k + 0.5);
        const fr = bevelBox(cabW - 0.03, dh - 0.012, 0.02, 0.004);
        fr.translate(x, y, D - 0.08);
        mk(fr, M.powderWhite, 'Bench_Drawer', g);
        const hd = barHandle(0.16, 0.025);
        hd.translate(x, y + dh * 0.25, D - 0.07);
        handles.push(hd);
      }
    } else {
      const door = bevelBox(cabW - 0.03, H - T - 0.15, 0.02, 0.004);
      door.translate(x, (H - T - 0.15) / 2 + 0.11, D - 0.08);
      mk(door, M.powderWhite, 'Bench_Door', g);
      const hd = barHandle(0.14, 0.025);
      hd.rotateZ(Math.PI / 2);
      hd.translate(x + cabW / 2 - 0.06, H - T - 0.2, D - 0.07);
      handles.push(hd);
    }
  }
  if (handles.length) mk(merge(handles), M.steel, 'Bench_Handles', g);
  handles.forEach((h) => h.dispose());
  // backsplash + stopkontak dupleks
  const bs = bevelBox(len, 0.18, 0.02, 0.004);
  bs.translate(0, H + 0.09, 0.01);
  mk(bs, M.epoxyTop, 'Bench_Backsplash', g);
  const outlets: THREE.BufferGeometry[] = [];
  const holes: THREE.BufferGeometry[] = [];
  for (let x = -len / 2 + 0.4; x < len / 2 - 0.2; x += 0.9) {
    const plate = bevelBox(0.075, 0.12, 0.008, 0.003);
    plate.translate(x, H + 0.1, 0.024);
    outlets.push(plate);
    for (const dy of [-0.025, 0.025]) {
      const face = new THREE.CylinderGeometry(0.016, 0.016, 0.004, 20);
      face.rotateX(Math.PI / 2);
      face.translate(x, H + 0.1 + dy, 0.029);
      outlets.push(face);
      for (const dx of [-0.006, 0.006]) {
        const hole = new THREE.CylinderGeometry(0.0022, 0.0022, 0.002, 8);
        hole.rotateX(Math.PI / 2);
        hole.translate(x + dx, H + 0.1 + dy, 0.0315);
        holes.push(hole);
      }
    }
  }
  mk(merge(outlets), M.plasticWhite, 'Bench_Outlets', g, false);
  mk(merge(holes), M.rubber, 'Bench_OutletHoles', g, false);
  outlets.forEach((o) => o.dispose());
  holes.forEach((h) => h.dispose());
  // wastafel lab (bak resin + keran leher angsa + pemanas)
  if (opts.sinkAt !== undefined) {
    const sx = opts.sinkAt;
    const basinOuter = bevelBox(0.5, 0.25, 0.42, 0.01);
    basinOuter.translate(sx, H - 0.13, D / 2);
    mk(basinOuter, M.epoxyTop, 'Sink_Basin', g);
    const inside = bevelBox(0.44, 0.005, 0.36, 0.004);
    inside.translate(sx, H - 0.235, D / 2);
    mk(inside, M.rubber, 'Sink_Bottom', g, false);
    const drain = new THREE.CylinderGeometry(0.025, 0.025, 0.004, 24);
    drain.translate(sx, H - 0.23, D / 2);
    mk(drain, M.steel, 'Sink_Drain', g, false);
    const neck = new THREE.CatmullRomCurve3([new THREE.Vector3(sx, H, 0.06), new THREE.Vector3(sx, H + 0.32, 0.06), new THREE.Vector3(sx, H + 0.4, 0.15), new THREE.Vector3(sx, H + 0.33, 0.28)]);
    const faucet: THREE.BufferGeometry[] = [new THREE.TubeGeometry(neck, 40, 0.012, 14, false)];
    for (const s of [-1, 1]) {
      const knob = lathe([[0, 0], [0.018, 0], [0.02, 0.02], [0.01, 0.03], [0, 0.03]], 16);
      knob.translate(sx + s * 0.1, H, 0.06);
      const wing = bevelBox(0.07, 0.008, 0.012, 0.003);
      wing.translate(sx + s * 0.1, H + 0.034, 0.06);
      faucet.push(knob, wing);
    }
    mk(merge(faucet), M.chrome, 'Sink_GooseneckFaucet', g);
  }
  // lemari dinding atas berkaca
  if (opts.upper) {
    const uy = 1.5, uh = 0.72, ud = 0.36;
    const n = Math.floor(len / 0.9);
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + 0.9 * (i + 0.5) + (len - n * 0.9) / 2;
      const body = bevelBox(0.88, uh, ud, 0.006);
      body.translate(x, uy + uh / 2, ud / 2);
      mk(body, M.powderWhite, 'UpperCabinet_Body', g);
      const inner = new THREE.BoxGeometry(0.84, uh - 0.04, 0.02);
      inner.translate(x, uy + uh / 2, ud - 0.005);
      for (const s of [-1, 1]) {
        const fr = bevelBox(0.43, uh - 0.02, 0.022, 0.004);
        fr.translate(x + s * 0.22, uy + uh / 2, ud + 0.011);
        const frameMesh = mk(fr, M.powderWhite, 'UpperCabinet_DoorFrame', g);
        frameMesh.scale.set(1, 1, 1);
        const gl = new THREE.BoxGeometry(0.37, uh - 0.08, 0.004);
        gl.translate(x + s * 0.22, uy + uh / 2, ud + 0.024);
        mk(gl, M.glass, 'UpperCabinet_Glass', g, false);
        const hd = barHandle(0.12, 0.02);
        hd.rotateZ(Math.PI / 2);
        hd.translate(x + s * 0.03, uy + 0.18, ud + 0.025);
        mk(hd, M.steel, 'UpperCabinet_Handle', g);
      }
      inner.dispose();
      const shelf = bevelBox(0.84, 0.01, ud - 0.04, 0.002);
      shelf.translate(x, uy + uh / 2, ud / 2);
      mk(shelf, M.glassThin, 'UpperCabinet_Shelf', g, false);
    }
  }
  return g;
}

export interface FurnitureLab {
  group: THREE.Group;
  /** titik penting (lokal lab) untuk penempatan instrumen & karakter */
  anchors: Record<string, THREE.Vector3>;
  update: (t: number) => void;
}

export function buildLabFurniture(M: LabMats): FurnitureLab {
  const group = new THREE.Group();
  group.name = 'NP01_Lab_Furniture';
  const anchors: Record<string, THREE.Vector3> = {};

  // dinding kiri: dua meja (menghadap +x)
  workbench(M, group, 'Bench_L1', [LAB.x0 + 0.0, 0, 1.85], Math.PI / 2, 2.9, { sinkAt: -1.05, upper: true });
  workbench(M, group, 'Bench_L2', [LAB.x0 + 0.0, 0, -1.15], Math.PI / 2, 1.8, { upper: true });
  anchors.microscope = new THREE.Vector3(LAB.x0 + 0.42, 0.9, 1.15);
  anchors.digitalScope = new THREE.Vector3(LAB.x0 + 0.42, 0.9, -0.75);
  anchors.centrifuge = new THREE.Vector3(LAB.x0 + 0.4, 0.9, -1.6);
  anchors.spectro = new THREE.Vector3(LAB.x0 + 0.4, 0.9, 2.15);
  anchors.balance = new THREE.Vector3(LAB.x0 + 0.38, 0.9, 0.6);
  anchors.stirrer = new THREE.Vector3(LAB.x0 + 0.45, 0.9, 1.75);
  anchors.vortex = new THREE.Vector3(LAB.x0 + 0.45, 0.9, 1.95);
  anchors.glassL1 = new THREE.Vector3(LAB.x0 + 0.4, 0.9, 2.6);
  anchors.scientistSeat = new THREE.Vector3(LAB.x0 + 1.12, 0, 1.15);
  // dinding kanan: meja spesimen (menghadap −x)
  workbench(M, group, 'Bench_R1', [LAB.x1, 0, 2.6], -Math.PI / 2, 1.7, { upper: false });
  anchors.specimens = new THREE.Vector3(LAB.x1 - 0.4, 0.9, 2.6);

  /* ── fume hood (dinding belakang kiri) ── */
  {
    const g = placed(group, 'FumeHood', [-3.25, 0, LAB.z0], 0);
    const W = 1.4, D = 0.85;
    const base = bevelBox(W, 0.86, D - 0.05, 0.006);
    base.translate(0, 0.43, (D - 0.05) / 2);
    mk(base, M.powderWhite, 'FumeHood_BaseCabinet', g);
    const work = bevelBox(W, 0.03, D, 0.005);
    work.translate(0, 0.875, D / 2);
    mk(work, M.epoxyTop, 'FumeHood_WorkSurface', g);
    const sides: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const side = bevelBox(0.08, 1.35, D, 0.006);
      side.translate(s * (W / 2 - 0.04), 0.89 + 0.675, D / 2);
      sides.push(side);
    }
    const hoodTop = bevelBox(W, 0.36, D, 0.008);
    hoodTop.translate(0, 0.89 + 1.35 + 0.18, D / 2);
    sides.push(hoodTop);
    const back = new THREE.BoxGeometry(W - 0.16, 1.35, 0.02);
    back.translate(0, 0.89 + 0.675, 0.03);
    sides.push(back);
    mk(merge(sides), M.powderWhite, 'FumeHood_Body', g);
    sides.forEach((s) => s.dispose());
    // sash kaca geser (setengah terbuka) + bingkai + gagang
    const sash = new THREE.BoxGeometry(W - 0.18, 0.75, 0.008);
    sash.translate(0, 1.55 + 0.375 - 0.1, D - 0.03);
    mk(sash, M.glass, 'FumeHood_SashGlass', g, false);
    const sashFrame = bevelBox(W - 0.16, 0.05, 0.03, 0.004);
    sashFrame.translate(0, 1.43, D - 0.03);
    mk(sashFrame, M.steel, 'FumeHood_SashFrame', g);
    const sh = barHandle(0.9, 0.03);
    sh.translate(0, 1.43, D - 0.01);
    mk(sh, M.steel, 'FumeHood_SashHandle', g);
    // panel kontrol aliran udara + lampu interior
    const panel = new THREE.PlaneGeometry(0.16, 0.08).translate(0.5, 2.38, D + 0.001);
    mk(panel, new THREE.MeshStandardMaterial({ map: displayTexture('fh_flow', ['FLOW 0.5m/s', 'SASH OK'], '#7dff9a'), emissive: '#ffffff', emissiveMap: displayTexture('fh_flow', ['FLOW 0.5m/s', 'SASH OK'], '#7dff9a'), emissiveIntensity: 0.9 }), 'FumeHood_FlowMonitor', g, false);
    const lamp = new THREE.BoxGeometry(W - 0.25, 0.02, 0.06);
    lamp.translate(0, 2.22, 0.2);
    mk(lamp, M.ledWhite, 'FumeHood_InteriorLight', g, false);
    // keran gas/air di dalam hood
    for (const x of [-0.5, 0.5]) {
      const v = lathe([[0, 0], [0.015, 0], [0.015, 0.05], [0.008, 0.06], [0.008, 0.1], [0, 0.1]], 12);
      v.rotateX(Math.PI / 2);
      v.translate(x, 1.0, 0.05);
      mk(v, M.chrome, 'FumeHood_ServiceValve', g);
    }
    // saluran buang ke plafon
    const exhaust = new THREE.CylinderGeometry(0.12, 0.12, LAB.h - 2.6 - 0.3, 24);
    exhaust.translate(0, 2.6 + (LAB.h - 2.9) / 2, D / 2 - 0.1);
    mk(exhaust, M.steel, 'FumeHood_Exhaust', g);
    anchors.fumeHood = new THREE.Vector3(-3.25, 0.9, LAB.z0 + 0.45);
  }

  /* ── lemari tinggi berkaca (dinding belakang tengah) ── */
  for (const [i, x] of [[0, -1.58], [1, -0.86]] as const) {
    const g = placed(group, `TallCabinet_${i}`, [x, 0, LAB.z0], 0);
    const W = 0.7, H = 2.1, D = 0.45;
    const body = bevelBox(W, H, D, 0.008);
    body.translate(0, H / 2 + 0.012, D / 2);
    mk(body, i === 0 ? M.powderWhite : M.steel, 'TallCabinet_Body', g);
    for (const s of [-1, 1]) {
      const gl = new THREE.BoxGeometry(W / 2 - 0.06, H - 0.36, 0.005);
      gl.translate(s * W / 4, H / 2 + 0.1, D + 0.004);
      mk(gl, M.glass, 'TallCabinet_Glass', g, false);
      const hd = barHandle(0.2, 0.025);
      hd.rotateZ(Math.PI / 2);
      hd.translate(s * 0.04, 1.1, D + 0.008);
      mk(hd, M.steel, 'TallCabinet_Handle', g);
    }
    for (let k = 1; k < 5; k++) {
      const sf = bevelBox(W - 0.06, 0.012, D - 0.06, 0.002);
      sf.translate(0, 0.25 + k * 0.38, D / 2);
      mk(sf, M.glassThin, 'TallCabinet_Shelf', g, false);
    }
    anchors[`tallCab${i}`] = new THREE.Vector3(x, 0, LAB.z0 + 0.22);
  }

  /* ── biosafety cabinet kelas II (dinding belakang kanan) ── */
  {
    const g = placed(group, 'BiosafetyCabinet', [1.27, 0, LAB.z0], 0);
    const W = 1.3, D = 0.8;
    const stand = bevelBox(W, 0.72, D - 0.05, 0.006);
    stand.translate(0, 0.37, (D - 0.05) / 2);
    mk(stand, M.steelDark, 'BSC_Stand', g);
    const body = bevelBox(W, 1.4, D, 0.01);
    body.translate(0, 0.74 + 0.7, D / 2);
    mk(body, M.powderWhite, 'BSC_Body', g);
    const opening = new THREE.BoxGeometry(W - 0.14, 0.42, 0.02);
    opening.translate(0, 0.74 + 0.33, D - 0.005);
    mk(opening, M.darkMetal, 'BSC_WorkOpening', g, false);
    const sash = new THREE.BoxGeometry(W - 0.12, 0.6, 0.008);
    sash.rotateX(-0.18);
    sash.translate(0, 0.74 + 0.85, D + 0.03);
    mk(sash, M.glass, 'BSC_Sash', g, false);
    const lcd = displayTexture('bsc', ['CLASS II A2', 'DOWNFLOW OK'], '#9cf7ff');
    mk(new THREE.PlaneGeometry(0.3, 0.1).translate(0, 0.74 + 1.3, D + 0.001), new THREE.MeshStandardMaterial({ map: lcd, emissive: '#ffffff', emissiveMap: lcd, emissiveIntensity: 0.9 }), 'BSC_Display', g, false);
    const uv = new THREE.BoxGeometry(W - 0.3, 0.015, 0.03);
    uv.translate(0, 0.74 + 0.52, 0.4);
    mk(uv, M.ledWhite, 'BSC_Light', g, false);
    anchors.bsc = new THREE.Vector3(1.27, 0.75, LAB.z0 + 0.45);
  }

  /* ── rak server (sudut belakang kanan) dengan LED berkedip ── */
  const serverLeds: THREE.Mesh[] = [];
  for (const [i, x] of [[0, 2.95], [1, 3.6]] as const) {
    const g = placed(group, `ServerRack_${i}`, [x, 0, LAB.z0], 0);
    const body = bevelBox(0.6, 2.0, 1.0, 0.008);
    body.translate(0, 1.0 + 0.012, 0.5);
    mk(body, M.darkMetal, 'ServerRack_Body', g);
    const door = new THREE.BoxGeometry(0.54, 1.88, 0.01);
    door.translate(0, 1.012, 1.005);
    const perf = drawTexture('perf', 256, 512, (gg, w, h) => {
      gg.fillStyle = '#16191d'; gg.fillRect(0, 0, w, h);
      gg.fillStyle = '#05070a';
      for (let yy = 4; yy < h; yy += 9) for (let xx = 4 + ((yy / 9) % 2) * 4; xx < w; xx += 9) { gg.beginPath(); gg.arc(xx, yy, 3, 0, Math.PI * 2); gg.fill(); }
    });
    mk(door, new THREE.MeshStandardMaterial({ map: perf, metalness: 0.7, roughness: 0.45 }), 'ServerRack_PerforatedDoor', g, false);
    for (let k = 0; k < 18; k++) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.004), k % 5 === 0 ? M.ledAmber : M.ledGreen);
      led.position.set(-0.22 + (k % 3) * 0.02, 0.3 + Math.floor(k / 3) * 0.28, 1.012);
      led.name = 'ServerRack_LED';
      g.add(led);
      serverLeds.push(led);
    }
  }

  /* ── dinding kanan: freezer −80, kulkas lab, autoclave, pemurni air ── */
  {
    // freezer −80 °C
    const f = placed(group, 'Freezer_ULT', [LAB.x1, 0, -2.35], -Math.PI / 2);
    const fb = bevelBox(0.8, 1.95, 0.85, 0.012);
    fb.translate(0, 0.975 + 0.012, 0.425);
    mk(fb, M.powderWhite, 'Freezer_Body', f);
    const fd = bevelBox(0.76, 1.55, 0.07, 0.012);
    fd.translate(0, 0.88, 0.88);
    mk(fd, M.powderWhite, 'Freezer_InsulatedDoor', f);
    const lt = bevelBox(0.04, 0.5, 0.06, 0.008);
    lt.translate(0.32, 1.2, 0.93);
    mk(lt, M.steel, 'Freezer_LatchHandle', f);
    const dsp = displayTexture('ult', ['-80.2 °C', 'ALARM OFF'], '#ff5a4a');
    mk(new THREE.PlaneGeometry(0.2, 0.1).translate(0, 1.82, 0.852), new THREE.MeshStandardMaterial({ map: dsp, emissive: '#ffffff', emissiveMap: dsp, emissiveIntensity: 1 }), 'Freezer_TempDisplay', f, false);
    const grille: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 12; k++) {
      const s = new THREE.BoxGeometry(0.6, 0.008, 0.01);
      s.translate(0, 0.06 + k * 0.012, 0.855);
      grille.push(s);
    }
    mk(merge(grille), M.darkMetal, 'Freezer_VentGrille', f);
    const warn = drawTexture('warn_cold', 256, 128, (g, w, h) => { g.fillStyle = '#ffd400'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = 'bold 30px Arial'; g.textAlign = 'center'; g.fillText('-80°C  CRYOGENIC', w / 2, 55); g.font = '22px Arial'; g.fillText('Wear insulated gloves', w / 2, 95); });
    mk(new THREE.PlaneGeometry(0.22, 0.11).translate(0, 1.35, 0.917), new THREE.MeshStandardMaterial({ map: warn, roughness: 0.5 }), 'Freezer_WarningLabel', f, false);
    // kulkas lab pintu kaca
    const r = placed(group, 'Refrigerator_Lab', [LAB.x1, 0, -0.85], -Math.PI / 2);
    const rb = bevelBox(0.72, 1.9, 0.75, 0.012);
    rb.translate(0, 0.95 + 0.012, 0.375);
    mk(rb, M.powderWhite, 'Fridge_Body', r);
    const rg = new THREE.BoxGeometry(0.6, 1.5, 0.01);
    rg.translate(0, 0.98, 0.756);
    mk(rg, M.glass, 'Fridge_GlassDoor', r, false);
    const rh = barHandle(0.5, 0.03);
    rh.rotateZ(Math.PI / 2);
    rh.translate(0.3, 1.0, 0.76);
    mk(rh, M.steel, 'Fridge_Handle', r);
    for (let k = 0; k < 4; k++) {
      const sh = new THREE.BoxGeometry(0.62, 0.008, 0.6);
      sh.translate(0, 0.45 + k * 0.38, 0.38);
      mk(sh, M.steel, 'Fridge_WireShelf', r, false);
    }
    const rd = displayTexture('fridge', ['+4.0 °C'], '#7dff9a');
    mk(new THREE.PlaneGeometry(0.14, 0.06).translate(0, 1.82, 0.756), new THREE.MeshStandardMaterial({ map: rd, emissive: '#ffffff', emissiveMap: rd, emissiveIntensity: 1 }), 'Fridge_Display', r, false);
    const rl = new THREE.BoxGeometry(0.5, 0.01, 0.02);
    rl.translate(0, 1.72, 0.7);
    mk(rl, M.ledWhite, 'Fridge_InteriorLight', r, false);
    anchors.fridge = new THREE.Vector3(LAB.x1 - 0.4, 0.45, -0.85);
    // autoclave (silinder berpintu bundar, panel)
    const a = placed(group, 'Autoclave', [LAB.x1, 0, 0.35], -Math.PI / 2);
    const ab = bevelBox(0.7, 1.05, 0.7, 0.012);
    ab.translate(0, 0.525 + 0.012, 0.35);
    mk(ab, M.steel, 'Autoclave_Body', a);
    const door = lathe([[0, 0], [0.26, 0], [0.27, 0.02], [0.24, 0.05], [0, 0.06]], 48);
    door.rotateX(Math.PI / 2);
    door.translate(0, 0.72, 0.7);
    mk(door, M.steel, 'Autoclave_Door', a);
    const wheel = new THREE.TorusGeometry(0.1, 0.012, 10, 48);
    wheel.translate(0, 0.72, 0.78);
    mk(wheel, M.chrome, 'Autoclave_LockWheel', a);
    const gauge = lathe([[0, 0], [0.045, 0], [0.045, 0.02], [0, 0.02]], 24);
    gauge.rotateX(Math.PI / 2);
    gauge.translate(-0.24, 0.98, 0.7);
    mk(gauge, M.chrome, 'Autoclave_PressureGauge', a);
    const gf = drawTexture('gauge', 128, 128, (g, w, h) => { g.fillStyle = '#f4f4f0'; g.beginPath(); g.arc(w / 2, h / 2, 60, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 3; for (let i = 0; i <= 10; i++) { const an = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5; g.beginPath(); g.moveTo(w / 2 + Math.cos(an) * 46, h / 2 + Math.sin(an) * 46); g.lineTo(w / 2 + Math.cos(an) * 56, h / 2 + Math.sin(an) * 56); g.stroke(); } g.strokeStyle = '#c00'; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + 40, h / 2 - 20); g.stroke(); });
    mk(new THREE.CircleGeometry(0.04, 32).translate(-0.24, 0.98, 0.721), new THREE.MeshStandardMaterial({ map: gf, roughness: 0.3 }), 'Autoclave_GaugeFace', a, false);
    const ad = displayTexture('autoclave', ['121°C 15min', 'READY'], '#9cf7ff');
    mk(new THREE.PlaneGeometry(0.2, 0.1).translate(0.15, 0.98, 0.701), new THREE.MeshStandardMaterial({ map: ad, emissive: '#ffffff', emissiveMap: ad, emissiveIntensity: 0.9 }), 'Autoclave_Display', a, false);
    // pemurni air (dinding, di atas autoclave)
    const w = placed(group, 'WaterPurifier', [LAB.x1, 1.45, 0.35], -Math.PI / 2);
    mk(bevelBox(0.36, 0.5, 0.2, 0.02).translate(0, 0.25, 0.1), M.plasticWhite, 'Purifier_Body', w);
    const wd = displayTexture('purifier', ['18.2 MΩ·cm', 'TYPE I'], '#5ef2ff');
    mk(new THREE.PlaneGeometry(0.16, 0.08).translate(0, 0.36, 0.201), new THREE.MeshStandardMaterial({ map: wd, emissive: '#ffffff', emissiveMap: wd, emissiveIntensity: 0.9 }), 'Purifier_Display', w, false);
    const disp = new THREE.CatmullRomCurve3([new THREE.Vector3(0.1, 0.1, 0.2), new THREE.Vector3(0.1, 0.05, 0.3), new THREE.Vector3(0.1, -0.05, 0.32)]);
    mk(new THREE.TubeGeometry(disp, 16, 0.008, 10, false), M.plasticWhite, 'Purifier_Dispenser', w);
    for (const x of [-0.11, 0]) {
      const cart = lathe([[0, 0], [0.04, 0], [0.04, 0.3], [0.03, 0.32], [0, 0.32]], 24);
      cart.translate(x, -0.33, 0.08);
      mk(cart, M.plasticDark, 'Purifier_Cartridge', w);
    }
  }

  /* ── pompa vakum (di bawah meja spesimen) & rak pengering glassware (di atas wastafel) ── */
  {
    const p = placed(group, 'VacuumPump', [LAB.x1 - 0.45, 0, 3.2], -Math.PI / 2);
    mk(bevelBox(0.38, 0.22, 0.2, 0.02).translate(0, 0.13, 0), M.powderGrey, 'Pump_Motor', p);
    const fins: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 9; k++) fins.push(new THREE.CylinderGeometry(0.09, 0.09, 0.006, 24).rotateZ(Math.PI / 2).translate(-0.12 + k * 0.012, 0.15, 0));
    mk(merge(fins), M.steelDark, 'Pump_CoolingFins', p);
    mk(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 16).translate(0.12, 0.27, 0), M.chrome, 'Pump_Port', p);
    const hose = new THREE.CatmullRomCurve3([new THREE.Vector3(0.12, 0.3, 0), new THREE.Vector3(0.15, 0.6, 0.1), new THREE.Vector3(0.05, 0.86, 0.3)]);
    mk(new THREE.TubeGeometry(hose, 24, 0.009, 10, false), M.rubber, 'Pump_Hose', p);
    const rk = placed(group, 'GlassDryingRack', [LAB.x0 + 0.02, 1.08, 2.9], Math.PI / 2);
    mk(bevelBox(0.5, 0.42, 0.02, 0.006).translate(0, 0.21, 0.01), M.plasticWhite, 'DryingRack_Board', rk);
    const pegs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
      const pg = new THREE.CylinderGeometry(0.005, 0.005, 0.12, 8);
      pg.rotateX(Math.PI / 2 - 0.35);
      pg.translate(-0.2 + i * 0.08, 0.06 + j * 0.1, 0.06);
      pegs.push(pg);
    }
    mk(merge(pegs), M.plasticWhite, 'DryingRack_Pegs', rk);
    anchors.dryingRack = new THREE.Vector3(LAB.x0 + 0.08, 1.08, 2.9);
  }

  /* ── meja monitoring menghadap tabung ── */
  {
    const g = placed(group, 'MonitoringStation', [2.55, 0, 2.15], Math.atan2(-2.55, -1.95));
    const top = bevelBox(1.5, 0.035, 0.72, 0.008, 3);
    top.translate(0, 0.74, 0);
    mk(top, M.epoxyTop, 'Monitor_DeskTop', g);
    const legs: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      const l = bevelBox(0.06, 0.72, 0.6, 0.006);
      l.translate(s * 0.68, 0.36 + 0.012, 0);
      legs.push(l);
    }
    const modesty = bevelBox(1.3, 0.35, 0.02, 0.004);
    modesty.translate(0, 0.5, -0.28);
    legs.push(modesty);
    mk(merge(legs), M.darkMetal, 'Monitor_DeskFrame', g);
    legs.forEach((l) => l.dispose());
    anchors.monitorDesk = new THREE.Vector3(2.55, 0.757, 2.15);
    anchors.monitorDeskYaw = new THREE.Vector3(Math.atan2(-2.55, -1.95), 0, 0);
  }

  const update = (t: number) => {
    serverLeds.forEach((l, i) => {
      l.visible = Math.sin(t * (3 + (i % 5)) + i * 1.7) > -0.3;
    });
  };
  return { group, anchors, update };
}
