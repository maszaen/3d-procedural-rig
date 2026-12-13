/**
 * np01/lab/labArch.ts — Arsitektur laboratorium klasik (3 sisi tertutup, sisi +z terbuka ke kamera).
 * Lokal lab: x ∈ [−4.5, 4.5], z ∈ [−3.8, 3.8], lantai y = 0, plafon y = 4.4.
 */
import * as THREE from 'three';
import type { LabMats } from './labMats';
import { drawTexture } from './labMats';
import { bevelBox, lathe, merge, sweepProfile, PROFILES, rectPath, type P2 } from '../room/geo';
import { worldUV, frameOnWall } from '../room/architecture';
import { noise2 } from '../room/tex';

export const LAB = { x0: -4.5, x1: 4.5, z0: -3.8, z1: 3.8, h: 4.4, wallT: 0.3 } as const;
/** pintu lab (dinding kiri) */
export const LAB_DOOR = { z0: -3.35, z1: -2.25, h: 2.3 } as const;

function mk(g: THREE.BufferGeometry, m: THREE.Material, name: string, parent: THREE.Object3D, shadow = true) {
  const x = new THREE.Mesh(g, m);
  x.name = name;
  x.castShadow = shadow;
  x.receiveShadow = true;
  parent.add(x);
  return x;
}

export function buildLabArchitecture(M: LabMats) {
  const group = new THREE.Group();
  group.name = 'NP01_Lab_Architecture';
  const UP = new THREE.Vector3(0, 1, 0);

  /* ── lantai: ubin 60 cm bergeometri + nat + drainase + panel akses ── */
  {
    const S = 0.6, T = 0.012, gap = 0.004;
    const tpl = bevelBox(S - gap, T, S - gap, 0.0025, 2);
    const parts: THREE.BufferGeometry[] = [];
    let k = 0;
    for (let x = LAB.x0; x < LAB.x1 - 1e-3; x += S) {
      for (let z = LAB.z0; z < LAB.z1 - 1e-3; z += S) {
        const w = Math.min(S, LAB.x1 - x), d = Math.min(S, LAB.z1 - z);
        const g = tpl.clone();
        g.scale(w / S, 1, d / S);
        g.translate(x + w / 2, T / 2 + noise2(x * 3.1, z * 2.7, 41) * 0.0004, z + d / 2);
        // UV per ubin, rotasi acak 90° agar tidak berulang
        const uv = g.getAttribute('uv') as THREE.BufferAttribute;
        const p = g.getAttribute('position') as THREE.BufferAttribute;
        const rot = Math.floor((noise2(k * 1.3, 0.2, 42) * 0.5 + 0.5) * 4) % 4;
        for (let i = 0; i < p.count; i++) {
          let u = (p.getX(i) - x) / S, v = (p.getZ(i) - z) / S;
          for (let r = 0; r < rot; r++) [u, v] = [v, 1 - u];
          uv.setXY(i, u, v);
        }
        parts.push(g);
        k++;
      }
    }
    mk(merge(parts), M.tile, 'Lab_FloorTiles', group, false);
    parts.forEach((p) => p.dispose());
    tpl.dispose();
    const grout = new THREE.BoxGeometry(LAB.x1 - LAB.x0, 0.01, LAB.z1 - LAB.z0);
    grout.translate(0, 0.004, 0);
    mk(grout, M.grout, 'Lab_Grout', group, false);
    const slab = new THREE.BoxGeometry(LAB.x1 - LAB.x0 + LAB.wallT * 2, 0.4, LAB.z1 - LAB.z0 + LAB.wallT);
    slab.translate(0, -0.2, -LAB.wallT / 2);
    mk(slab, M.darkMetal, 'Lab_FloorSlab', group, false);
    // saluran drainase stainless di depan fume hood (kisi berlubang)
    const drain: THREE.BufferGeometry[] = [];
    const frame = bevelBox(2.0, 0.006, 0.14, 0.002);
    frame.translate(-1.2, 0.0145, -2.95);
    drain.push(frame);
    for (let i = 0; i < 64; i++) {
      const bar = bevelBox(0.01, 0.004, 0.1, 0.001);
      bar.translate(-2.17 + i * 0.0305, 0.0175, -2.95);
      drain.push(bar);
    }
    mk(merge(drain), M.steel, 'Lab_TrenchDrain', group);
    drain.forEach((d) => d.dispose());
    const drainDark = new THREE.BoxGeometry(1.94, 0.002, 0.1);
    drainDark.translate(-1.2, 0.0152, -2.95);
    mk(drainDark, M.rubber, 'Lab_TrenchDrain_Void', group, false);
    // panel akses lantai (pelat checker + pegangan cekung)
    const panels: THREE.BufferGeometry[] = [];
    for (const [x, z] of [[-2.1, 1.2], [2.1, 1.2], [-2.1, -1.0], [2.1, -1.0]]) {
      const pl = bevelBox(0.58, 0.004, 0.58, 0.0015);
      pl.translate(x, 0.0142, z);
      panels.push(pl);
      for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) {
        if ((i + j) % 2) continue;
        const bump = new THREE.BoxGeometry(0.018, 0.0012, 0.006);
        bump.rotateY((i % 2 ? 1 : -1) * 0.7);
        bump.translate(x - 0.26 + i * 0.04, 0.0167, z - 0.26 + j * 0.04);
        panels.push(bump);
      }
      for (const s of [-1, 1]) {
        const h = new THREE.TorusGeometry(0.018, 0.003, 6, 16, Math.PI);
        h.rotateX(-Math.PI / 2);
        h.translate(x + s * 0.2, 0.0165, z);
        panels.push(h);
      }
    }
    mk(merge(panels), M.steelDark, 'Lab_FloorAccessPanels', group);
    panels.forEach((p) => p.dispose());
  }

  /* ── dinding (bukaan pintu kiri) ── */
  {
    const T = LAB.wallT, H = LAB.h;
    const boxes: THREE.BufferGeometry[] = [];
    const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
      const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
      b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      boxes.push(b);
    };
    box(LAB.x0 - T, LAB.x1 + T, 0, H, LAB.z0 - T, LAB.z0);
    box(LAB.x0 - T, LAB.x0, 0, H, LAB_DOOR.z1, LAB.z1);
    box(LAB.x0 - T, LAB.x0, 0, H, LAB.z0, LAB_DOOR.z0);
    box(LAB.x0 - T, LAB.x0, LAB_DOOR.h, H, LAB_DOOR.z0, LAB_DOOR.z1);
    box(LAB.x1, LAB.x1 + T, 0, H, LAB.z0, LAB.z1);
    mk(merge(boxes.map((b) => worldUV(b, 0.4))), M.plaster, 'Lab_Walls', group, true);
    boxes.forEach((b) => b.dispose());
    const ceil = new THREE.BoxGeometry(LAB.x1 - LAB.x0 + T * 2, 0.3, LAB.z1 - LAB.z0 + T);
    ceil.translate(0, H + 0.15, -T / 2);
    mk(worldUV(ceil, 0.4), M.plaster, 'Lab_Ceiling', group, false);
  }

  /* ── molding klasik: baseboard tinggi, chair rail, panel wainscot, crown + frieze ── */
  {
    const tg: THREE.BufferGeometry[] = [];
    const runU = (pts: THREE.Vector3[], prof: P2[]) => {
      const d = new THREE.Vector3().subVectors(pts[1], pts[0]);
      const out = new THREE.Vector3().crossVectors(UP, d).normalize();
      const toRoom = new THREE.Vector3(0, pts[0].y, 0).sub(pts[0].clone().lerp(pts[1], 0.5));
      return sweepProfile(out.dot(toRoom) < 0 ? pts.slice().reverse() : pts, prof, UP, false);
    };
    const U = (y: number, zEndL = LAB.z1) => [
      new THREE.Vector3(LAB.x0 + 0.0005, y, zEndL), new THREE.Vector3(LAB.x0 + 0.0005, y, LAB.z0 + 0.0005),
      new THREE.Vector3(LAB.x1 - 0.0005, y, LAB.z0 + 0.0005), new THREE.Vector3(LAB.x1 - 0.0005, y, LAB.z1),
    ];
    tg.push(runU(U(LAB.h - 0.26), PROFILES.crown()));
    // frieze (lis kedua di bawah crown)
    tg.push(runU(U(LAB.h - 0.62), PROFILES.chairRail()));
    const base = PROFILES.baseboard().map(([x, y]) => [x * 1.2, y * 1.35] as P2);
    tg.push(runU([new THREE.Vector3(LAB.x0 + 0.0005, 0.012, LAB.z1), new THREE.Vector3(LAB.x0 + 0.0005, 0.012, LAB_DOOR.z1 + 0.12)], base));
    tg.push(runU([new THREE.Vector3(LAB.x0 + 0.0005, 0.012, LAB_DOOR.z0 - 0.12), new THREE.Vector3(LAB.x0 + 0.0005, 0.012, LAB.z0 + 0.0005), new THREE.Vector3(LAB.x1 - 0.0005, 0.012, LAB.z0 + 0.0005), new THREE.Vector3(LAB.x1 - 0.0005, 0.012, LAB.z1)], base));
    // panel bingkai atas (di atas area meja, 2.25–3.6 m)
    const panelRow = (o: THREE.Vector3, dir: THREE.Vector3, n: THREE.Vector3, s0: number, s1: number, y0: number, y1: number, target: number) => {
      const span = s1 - s0, cnt = Math.max(1, Math.round(span / target)), gap = 0.18, pw = (span - gap * (cnt + 1)) / cnt;
      for (let i = 0; i < cnt; i++) {
        const sa = s0 + gap + i * (pw + gap);
        const path = rectPath(o.clone().addScaledVector(dir, sa).addScaledVector(UP, y0).addScaledVector(n, 0.0008), dir, UP, pw, y1 - y0);
        tg.push(frameOnWall(path, n, PROFILES.panelFrame()));
      }
    };
    panelRow(new THREE.Vector3(LAB.x0, 0, LAB.z1), new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), 0.3, LAB.z1 - LAB_DOOR.z1 - 0.2, 2.3, 3.55, 1.4);
    panelRow(new THREE.Vector3(LAB.x0, 0, LAB.z0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), 0.2, 9 - 0.2, 2.75, 3.55, 1.5);
    panelRow(new THREE.Vector3(LAB.x1, 0, LAB.z0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0), 0.2, 7.6 - 0.3, 2.3, 3.55, 1.4);
    mk(merge(tg), M.trim, 'Lab_Moldings', group, true);
    tg.forEach((g) => g.dispose());
  }

  /* ── pilaster klasik & dua kolom bundar mengapit area tabung ── */
  {
    const pil: THREE.BufferGeometry[] = [];
    const pilaster = (p: THREE.Vector3, n: THREE.Vector3) => {
      const g = new THREE.Group();
      const shaft = bevelBox(0.34, LAB.h - 0.9, 0.08, 0.01);
      shaft.translate(0, 0.45 + (LAB.h - 0.9) / 2, 0.04);
      const baseB = bevelBox(0.42, 0.45, 0.12, 0.012);
      baseB.translate(0, 0.235, 0.06);
      const cap = bevelBox(0.44, 0.16, 0.13, 0.014);
      cap.translate(0, LAB.h - 0.45 + 0.08 - 0.62 + 0.16, 0.065);
      // galur (fluting) sebagai alur cekung — 5 alur
      const parts: THREE.BufferGeometry[] = [shaft, baseB, cap];
      for (let i = 0; i < 5; i++) {
        const fl = new THREE.CylinderGeometry(0.018, 0.018, LAB.h - 1.5, 10, 1, false, Math.PI, Math.PI);
        fl.translate(-0.12 + i * 0.06, 0.6 + (LAB.h - 1.5) / 2, 0.081);
        parts.push(fl);
      }
      const m = merge(parts);
      parts.forEach((x) => x.dispose());
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      m.applyMatrix4(new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1)));
      pil.push(m);
      void g;
    };
    for (const z of [-1.5, 1.4]) pilaster(new THREE.Vector3(LAB.x0, 0, z), new THREE.Vector3(1, 0, 0));
    for (const z of [-1.5, 1.4]) pilaster(new THREE.Vector3(LAB.x1, 0, z), new THREE.Vector3(-1, 0, 0));
    for (const x of [-2.2, 2.2]) pilaster(new THREE.Vector3(x, 0, LAB.z0), new THREE.Vector3(0, 0, 1));
    // kolom bundar (dua) di belakang kiri & kanan tabung
    const colProf: P2[] = [[0, 0], [0.26, 0], [0.26, 0.08], [0.23, 0.1], [0.24, 0.16], [0.2, 0.2], [0.19, 0.3], [0.175, LAB.h - 0.6], [0.2, LAB.h - 0.5], [0.24, LAB.h - 0.42], [0.27, LAB.h - 0.38], [0.27, LAB.h - 0.3], [0, LAB.h - 0.3]];
    for (const x of [-2.75, 2.75]) {
      const c = lathe(colProf, 48);
      c.translate(x, 0.012, -2.4);
      pil.push(c);
      const abacus = bevelBox(0.6, 0.12, 0.6, 0.01);
      abacus.translate(x, LAB.h - 0.24, -2.4);
      pil.push(abacus);
    }
    mk(merge(pil), M.trim, 'Lab_Pilasters_Columns', group, true);
    pil.forEach((p) => p.dispose());
  }

  /* ── plafon coffered: balok + panel + lampu LED linear + ring light di atas tabung ── */
  const lightRig = new THREE.Group();
  lightRig.name = 'Lab_CeilingLights';
  group.add(lightRig);
  {
    const beams: THREE.BufferGeometry[] = [];
    const xs = [-3.0, -1.5, 0, 1.5, 3.0];
    for (const x of xs) {
      const b = bevelBox(0.26, 0.32, LAB.z1 - LAB.z0, 0.012);
      b.translate(x, LAB.h - 0.16, 0);
      beams.push(b);
    }
    for (const z of [-2.55, -1.3, 0, 1.3, 2.55]) {
      const b = bevelBox(LAB.x1 - LAB.x0, 0.22, 0.2, 0.01);
      b.translate(0, LAB.h - 0.11, z);
      beams.push(b);
    }
    mk(merge(beams.map((b) => worldUV(b, 0.4))), M.trim, 'Lab_CofferBeams', group, false);
    beams.forEach((b) => b.dispose());
    // troffer LED linear di tiap coffer (bingkai aluminium + diffuser bercahaya)
    const frames: THREE.BufferGeometry[] = [];
    const diff: THREE.BufferGeometry[] = [];
    for (let i = 0; i < xs.length - 1; i++) {
      for (const z of [-1.92, -0.65, 0.65, 1.92]) {
        const x = (xs[i] + xs[i + 1]) / 2;
        if (Math.abs(x) < 1 && Math.abs(z) < 1) continue; // area ring light
        const f = bevelBox(1.0, 0.04, 0.22, 0.004);
        f.translate(x, LAB.h - 0.02, z);
        frames.push(f);
        const d = new THREE.BoxGeometry(0.94, 0.006, 0.16);
        d.translate(x, LAB.h - 0.043, z);
        diff.push(d);
      }
    }
    mk(merge(frames), M.steel, 'Lab_LED_Troffers', lightRig, false);
    mk(merge(diff), M.ledWhite, 'Lab_LED_Diffusers', lightRig, false);
    frames.forEach((f) => f.dispose());
    diff.forEach((d) => d.dispose());
    // ring light di atas tabung
    const ring = new THREE.TorusGeometry(0.95, 0.05, 12, 96);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, LAB.h - 0.36, 0.2);
    mk(ring, M.steelDark, 'Lab_RingLight_Housing', lightRig);
    const ringLed = new THREE.TorusGeometry(0.95, 0.022, 8, 96);
    ringLed.rotateX(Math.PI / 2);
    ringLed.translate(0, LAB.h - 0.405, 0.2);
    mk(ringLed, M.ledCyan, 'Lab_RingLight_LED', lightRig, false);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const rod = new THREE.CylinderGeometry(0.008, 0.008, 0.3, 8);
      rod.translate(Math.cos(a) * 0.95, LAB.h - 0.2, 0.2 + Math.sin(a) * 0.95);
      mk(rod, M.steel, 'Lab_RingLight_Hanger', lightRig);
    }
  }

  /* ── saluran ventilasi spiral + diffuser bundar + cable tray ── */
  {
    const duct: THREE.BufferGeometry[] = [];
    const seams: THREE.BufferGeometry[] = [];
    const runDuct = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
      const len = a.distanceTo(b);
      const c = new THREE.CylinderGeometry(r, r, len, 32, 1, true);
      const q = new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize());
      c.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), q, new THREE.Vector3(1, 1, 1)));
      duct.push(c);
      // kampuh spiral sebagai cincin rapat
      const n = Math.floor(len / 0.12);
      for (let i = 0; i <= n; i++) {
        const t = new THREE.TorusGeometry(r + 0.002, 0.003, 4, 32);
        t.rotateX(Math.PI / 2);
        t.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, i / n), q, new THREE.Vector3(1, 1, 1)));
        seams.push(t);
      }
    };
    const yD = LAB.h - 0.6;
    runDuct(new THREE.Vector3(LAB.x0 + 0.45, yD, LAB.z1 - 0.2), new THREE.Vector3(LAB.x0 + 0.45, yD, LAB.z0 + 0.6), 0.16);
    runDuct(new THREE.Vector3(LAB.x1 - 0.45, yD, LAB.z1 - 0.2), new THREE.Vector3(LAB.x1 - 0.45, yD, LAB.z0 + 0.6), 0.16);
    mk(merge(duct), M.steel, 'Lab_SpiralDucts', group);
    mk(merge(seams), M.steelDark, 'Lab_DuctSeams', group, false);
    duct.forEach((d) => d.dispose());
    seams.forEach((s) => s.dispose());
    // diffuser bundar (cone konsentris) pada duct
    const dif: THREE.BufferGeometry[] = [];
    for (const x of [LAB.x0 + 0.45, LAB.x1 - 0.45]) {
      for (const z of [-2.4, -0.4, 1.6]) {
        const neck = new THREE.CylinderGeometry(0.08, 0.08, 0.12, 24);
        neck.translate(x, yD - 0.2, z);
        dif.push(neck);
        for (let k = 0; k < 4; k++) {
          const cone = new THREE.CylinderGeometry(0.1 + k * 0.035, 0.12 + k * 0.035, 0.02, 32, 1, true);
          cone.translate(x, yD - 0.27 - k * 0.012, z);
          dif.push(cone);
        }
      }
    }
    mk(merge(dif), M.powderWhite, 'Lab_Diffusers', group);
    dif.forEach((d) => d.dispose());
    // cable tray berlubang + bundel kabel sepanjang dinding belakang
    const trayParts: THREE.BufferGeometry[] = [];
    const yT = LAB.h - 0.95, zT = LAB.z0 + 0.32;
    const bottom = new THREE.BoxGeometry(LAB.x1 - LAB.x0 - 1.2, 0.004, 0.3);
    bottom.translate(0, yT, zT);
    trayParts.push(bottom);
    for (const s of [-1, 1]) {
      const side = new THREE.BoxGeometry(LAB.x1 - LAB.x0 - 1.2, 0.08, 0.004);
      side.translate(0, yT + 0.04, zT + s * 0.15);
      trayParts.push(side);
    }
    for (let x = LAB.x0 + 0.8; x < LAB.x1 - 0.6; x += 1.2) {
      const hanger = new THREE.CylinderGeometry(0.006, 0.006, LAB.h - yT, 8);
      hanger.translate(x, yT + (LAB.h - yT) / 2, zT);
      trayParts.push(hanger);
    }
    mk(merge(trayParts), M.steelDark, 'Lab_CableTray', group);
    trayParts.forEach((t) => t.dispose());
    const cables: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 7; i++) {
      const pts: THREE.Vector3[] = [];
      for (let x = LAB.x0 + 0.62; x <= LAB.x1 - 0.62; x += 0.4) pts.push(new THREE.Vector3(x, yT + 0.012 + (i % 3) * 0.011, zT - 0.1 + i * 0.03 + noise2(x, i, 43) * 0.006));
      cables.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.006 + (i % 2) * 0.003, 6, false));
    }
    const cableMat = new THREE.MeshStandardMaterial({ color: '#2b3a55', roughness: 0.6 });
    mk(merge(cables), cableMat, 'Lab_Cables', group, false);
    cables.forEach((c) => c.dispose());
  }

  /* ── pintu lab baja dengan kaca & push bar (dinding kiri) ── */
  {
    const dg = new THREE.Group();
    dg.name = 'Lab_Door';
    dg.position.set(LAB.x0, 0, (LAB_DOOR.z0 + LAB_DOOR.z1) / 2);
    group.add(dg);
    const W = LAB_DOOR.z1 - LAB_DOOR.z0, H = LAB_DOOR.h;
    const frameParts: THREE.BufferGeometry[] = [];
    for (const [w, h, y, z] of [[0.06, H, H / 2, -W / 2 - 0.03], [0.06, H, H / 2, W / 2 + 0.03], [W + 0.12, 0.06, H + 0.03, 0]] as const) {
      const b = bevelBox(0.12, h, w, 0.004);
      b.translate(0.0, y, z);
      frameParts.push(b);
    }
    mk(merge(frameParts), M.steelDark, 'Lab_DoorFrame', dg);
    frameParts.forEach((f) => f.dispose());
    const leafShape = new THREE.Shape();
    leafShape.moveTo(-W / 2, 0); leafShape.lineTo(W / 2, 0); leafShape.lineTo(W / 2, H - 0.01); leafShape.lineTo(-W / 2, H - 0.01); leafShape.closePath();
    const win = new THREE.Path();
    win.moveTo(-0.18, 1.35); win.lineTo(0.18, 1.35); win.lineTo(0.18, 1.95); win.lineTo(-0.18, 1.95); win.closePath();
    leafShape.holes.push(win);
    const leaf = new THREE.ExtrudeGeometry(leafShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 });
    leaf.rotateY(Math.PI / 2);
    leaf.translate(-0.06, 0, 0);
    mk(leaf, M.powderGrey, 'Lab_DoorLeaf', dg);
    const vision = new THREE.BoxGeometry(0.01, 0.6, 0.36);
    vision.translate(-0.035, 1.65, 0);
    mk(vision, M.glass, 'Lab_DoorVision', dg, false);
    const bar = new THREE.CylinderGeometry(0.018, 0.018, W * 0.8, 16);
    bar.rotateX(Math.PI / 2);
    bar.translate(0.06, 1.0, 0);
    const brackets: THREE.BufferGeometry[] = [bar];
    for (const s of [-1, 1]) {
      const br = bevelBox(0.07, 0.04, 0.03, 0.005);
      br.translate(0.03, 1.0, s * W * 0.38);
      brackets.push(br);
    }
    const closer = bevelBox(0.06, 0.06, 0.32, 0.008);
    closer.translate(0.06, H - 0.08, -W * 0.25);
    brackets.push(closer);
    mk(merge(brackets), M.steel, 'Lab_DoorHardware', dg);
    brackets.forEach((b) => b.dispose());
  }

  /* ── tanda keselamatan, diagram anatomi berbingkai, stopkontak, tombol darurat ── */
  {
    const sign = (key: string, text: string, sub: string, bg: string, fg: string, icon: 'bio' | 'lock' | 'safety') =>
      drawTexture(key, 512, 360, (g, w, h) => {
        g.fillStyle = bg; g.fillRect(0, 0, w, h);
        g.fillStyle = fg; g.fillRect(0, 0, w, 70);
        g.fillStyle = bg; g.font = 'bold 42px Arial'; g.textAlign = 'center'; g.fillText(icon === 'bio' ? 'WARNING' : icon === 'lock' ? 'NOTICE' : 'CAUTION', w / 2, 50);
        g.fillStyle = fg; g.font = 'bold 44px Arial'; g.fillText(text, w / 2, 250);
        g.font = '26px Arial'; g.fillText(sub, w / 2, 300);
        g.strokeStyle = fg; g.lineWidth = 8;
        if (icon === 'bio') {
          for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 26, 150 + Math.sin(a) * 26, 30, 0, Math.PI * 2); g.stroke(); }
          g.beginPath(); g.arc(w / 2, 150, 12, 0, Math.PI * 2); g.stroke();
        } else if (icon === 'lock') {
          g.strokeRect(w / 2 - 30, 140, 60, 50); g.beginPath(); g.arc(w / 2, 140, 22, Math.PI, 0); g.stroke();
        } else {
          g.beginPath(); g.moveTo(w / 2, 100); g.lineTo(w / 2 + 50, 190); g.lineTo(w / 2 - 50, 190); g.closePath(); g.stroke(); g.fillRect(w / 2 - 4, 130, 8, 34); g.fillRect(w / 2 - 4, 172, 8, 8);
        }
      });
    const plates: Array<{ tex: THREE.Texture; pos: THREE.Vector3; rotY: number; w: number; h: number }> = [
      { tex: sign('sg_bio', 'BIOHAZARD', 'Authorized handling only', '#ffffff', '#c8102e', 'bio'), pos: new THREE.Vector3(1.05, 2.2, LAB.z0 + 0.012), rotY: 0, w: 0.34, h: 0.24 },
      { tex: sign('sg_auth', 'AUTHORIZED', 'PERSONNEL ONLY', '#ffffff', '#0b4f8a', 'lock'), pos: new THREE.Vector3(LAB.x0 + 0.012, 1.75, LAB_DOOR.z1 + 0.32), rotY: Math.PI / 2, w: 0.34, h: 0.24 },
      { tex: sign('sg_safe', 'LAB SAFETY', 'Goggles & gloves required', '#fff4c2', '#1a1a1a', 'safety'), pos: new THREE.Vector3(LAB.x1 - 0.012, 2.2, 2.9), rotY: -Math.PI / 2, w: 0.34, h: 0.24 },
    ];
    const diagram = (key: string, kind: 'brain' | 'neuron' | 'synapse') =>
      drawTexture(key, 768, 1024, (g, w, h) => {
        g.fillStyle = '#f3ecdb'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#3b2f25'; g.fillStyle = '#3b2f25'; g.lineWidth = 3;
        g.font = 'bold 40px Georgia'; g.textAlign = 'center';
        g.fillText(kind === 'brain' ? 'CEREBRUM — LATERAL VIEW' : kind === 'neuron' ? 'PYRAMIDAL NEURON' : 'CHEMICAL SYNAPSE', w / 2, 70);
        if (kind === 'brain') {
          g.beginPath(); g.ellipse(w / 2, 470, 300, 210, 0, 0, Math.PI * 2); g.stroke();
          for (let i = 0; i < 26; i++) { g.beginPath(); const a = i * 0.7; g.moveTo(w / 2 + Math.cos(a) * 80, 470 + Math.sin(a) * 60); g.bezierCurveTo(w / 2 + Math.cos(a) * 160, 470 + Math.sin(a * 1.3) * 160, w / 2 + Math.cos(a + 0.4) * 230, 470 + Math.sin(a) * 120, w / 2 + Math.cos(a + 0.2) * 285, 470 + Math.sin(a + 0.2) * 195); g.stroke(); }
          g.font = '28px Georgia'; ['Frontal lobe', 'Parietal lobe', 'Temporal lobe', 'Occipital lobe', 'Cerebellum'].forEach((t, i) => g.fillText(t, 160 + (i % 3) * 230, 780 + Math.floor(i / 3) * 60));
        } else if (kind === 'neuron') {
          g.beginPath(); g.moveTo(w / 2 - 30, 560); g.lineTo(w / 2 + 30, 560); g.lineTo(w / 2, 470); g.closePath(); g.fill();
          g.beginPath(); g.moveTo(w / 2, 470); g.lineTo(w / 2, 150); g.stroke();
          for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(w / 2, 180 + i * 32); g.lineTo(w / 2 + (i % 2 ? 1 : -1) * (60 + i * 8), 150 + i * 30); g.stroke(); }
          for (let i = 0; i < 6; i++) { const a = Math.PI * 0.15 + (i / 5) * Math.PI * 0.7; g.beginPath(); g.moveTo(w / 2, 560); g.lineTo(w / 2 + Math.cos(a) * 160, 560 + Math.sin(a) * 120); g.stroke(); }
          g.beginPath(); g.moveTo(w / 2, 560); g.lineTo(w / 2, 900); g.stroke();
          g.font = '28px Georgia'; g.fillText('Apical dendrite', 250, 260); g.fillText('Soma', 500, 520); g.fillText('Basal dendrites', 200, 720); g.fillText('Axon', 470, 860);
        } else {
          g.beginPath(); g.arc(w / 2, 330, 200, Math.PI * 0.15, Math.PI * 0.85, true); g.stroke();
          for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(w / 2 - 120 + (i % 5) * 60, 300 + Math.floor(i / 5) * 55, 18, 0, Math.PI * 2); g.stroke(); }
          g.beginPath(); g.moveTo(w / 2 - 220, 600); g.quadraticCurveTo(w / 2, 520, w / 2 + 220, 600); g.stroke();
          for (let i = 0; i < 9; i++) g.fillRect(w / 2 - 160 + i * 40, 545 + Math.abs(i - 4) * 4, 14, 22);
          g.font = '28px Georgia'; g.fillText('Synaptic vesicles', w / 2, 230); g.fillText('Synaptic cleft (20 nm)', w / 2, 500); g.fillText('Receptors', w / 2, 650);
        }
        g.font = 'italic 22px Georgia'; g.fillText('Plate ' + (kind === 'brain' ? 'I' : kind === 'neuron' ? 'II' : 'III'), w / 2, h - 50);
      });
    const frames = [
      { tex: diagram('dg_brain', 'brain'), pos: new THREE.Vector3(-1.6, 3.1, LAB.z0 + 0.03), rotY: 0 },
      { tex: diagram('dg_neuron', 'neuron'), pos: new THREE.Vector3(1.6, 3.1, LAB.z0 + 0.03), rotY: 0 },
      { tex: diagram('dg_syn', 'synapse'), pos: new THREE.Vector3(LAB.x1 - 0.03, 3.0, -0.05), rotY: -Math.PI / 2 },
    ];
    for (const f of frames) {
      const gg = new THREE.Group();
      gg.position.copy(f.pos);
      gg.rotation.y = f.rotY;
      group.add(gg);
      const w = 0.6, h = 0.8;
      const pm = new THREE.MeshStandardMaterial({ map: f.tex, roughness: 0.7 });
      mk(new THREE.PlaneGeometry(w, h).translate(0, 0, 0.012), pm, 'Lab_Diagram', gg, false);
      const glassP = new THREE.PlaneGeometry(w, h).translate(0, 0, 0.02);
      mk(glassP, M.glassThin, 'Lab_DiagramGlass', gg, false);
      const path = rectPath(new THREE.Vector3(-w / 2, -h / 2, 0.01), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), w, h);
      mk(frameOnWall(path, new THREE.Vector3(0, 0, 1), PROFILES.panelFrame().map(([x, y]) => [x * 1.1, y * 1.2] as P2)), M.walnut, 'Lab_DiagramFrame', gg);
    }
    for (const p of plates) {
      const gg = new THREE.Group();
      gg.position.copy(p.pos);
      gg.rotation.y = p.rotY;
      group.add(gg);
      const sm = new THREE.MeshStandardMaterial({ map: p.tex, roughness: 0.4 });
      const plate = bevelBox(p.w, p.h, 0.006, 0.004);
      const face = new THREE.PlaneGeometry(p.w - 0.01, p.h - 0.01).translate(0, 0, 0.0035);
      mk(plate, M.plasticWhite, 'Lab_SignPlate', gg);
      mk(face, sm, 'Lab_SignFace', gg, false);
      for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
        const sc = new THREE.CylinderGeometry(0.005, 0.005, 0.003, 10).rotateX(Math.PI / 2).translate(x * (p.w / 2 - 0.015), y * (p.h / 2 - 0.015), 0.005);
        mk(sc, M.chrome, 'Lab_SignScrew', gg, false);
      }
    }
    // tombol pemutus darurat (kotak kuning + jamur merah) & stopkontak
    const em = new THREE.Group();
    em.position.set(LAB.x0 + 0.01, 1.45, LAB_DOOR.z1 + 0.32);
    em.rotation.y = Math.PI / 2;
    group.add(em);
    const yel = new THREE.MeshStandardMaterial({ color: '#f2c200', roughness: 0.4 });
    const red = new THREE.MeshPhysicalMaterial({ color: '#d0101a', roughness: 0.25, clearcoat: 0.6 });
    mk(bevelBox(0.12, 0.12, 0.06, 0.008).translate(0, 0, 0.03), yel, 'Lab_Emergency_Box', em);
    mk(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 20).rotateX(Math.PI / 2).translate(0, 0, 0.07), M.darkMetal, 'Lab_Emergency_Stem', em);
    mk(new THREE.SphereGeometry(0.035, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, 0.078), red, 'Lab_Emergency_Mushroom', em);
  }

  return { group, lightRig };
}

/** Stopkontak dupleks bergeometri (dipakai di backsplash meja). */
export function outletGeometry() {
  const parts: THREE.BufferGeometry[] = [bevelBox(0.07, 0.115, 0.008, 0.003)];
  return merge(parts);
}
