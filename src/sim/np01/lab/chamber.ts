/**
 * np01/lab/chamber.ts — Tabung spesimen monumental di tengah lab (fokus utama Scene 2).
 * Platform melingkar 3 lapis → rakitan dasar berflens → silinder kaca tebal + cairan pengawet cyan pucat
 * (permukaan cairan, gelembung naik, partikel melayang) → rakitan atas (palka, roda engkol, pipa ke plafon).
 * Otak manusia terfiksasi 1:1 melayang bebas di tengah cairan (tidak menyentuh kaca/lantai).
 */
import * as THREE from 'three';
import type { LabMats } from './labMats';
import { bevelBox, lathe, merge, type P2 } from '../room/geo';
import { LAB } from './labArch';

export const CHAMBER = {
  cx: 0, cz: 0.2,
  platformTop: 0.25,
  baseTop: 0.56,
  glassR: 0.56,
  glassT: 0.028,
  glassTop: 2.5,
  liquidTop: 2.36,
  brainY: 1.52,
} as const;

function mk(g: THREE.BufferGeometry, m: THREE.Material, name: string, parent: THREE.Object3D, shadow = true) {
  const x = new THREE.Mesh(g, m);
  x.name = name;
  x.castShadow = shadow;
  x.receiveShadow = true;
  parent.add(x);
  return x;
}

/** baut heksagonal + ring */
function boltRing(r: number, y: number, n: number, size = 0.012) {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const h = new THREE.CylinderGeometry(size, size, size * 0.8, 6);
    h.translate(Math.cos(a) * r, y + size * 0.4, Math.sin(a) * r);
    const w = new THREE.CylinderGeometry(size * 1.35, size * 1.35, size * 0.18, 18);
    w.translate(Math.cos(a) * r, y + size * 0.09, Math.sin(a) * r);
    out.push(h, w);
  }
  return out;
}

export interface ChamberBuild {
  group: THREE.Group;
  /** grup tempat otak dipasang (posisi tengah cairan) */
  brainMount: THREE.Group;
  update: (t: number) => void;
}

export function buildChamber(M: LabMats): ChamberBuild {
  const group = new THREE.Group();
  group.name = 'Lab_SpecimenChamber';
  group.position.set(CHAMBER.cx, 0, CHAMBER.cz);
  const C = CHAMBER;

  /* ── platform melingkar berlapis ── */
  {
    const dark: THREE.BufferGeometry[] = [];
    const steel: THREE.BufferGeometry[] = [];
    const l1 = lathe([[0, 0], [1.6, 0], [1.6, 0.05], [1.57, 0.065], [0, 0.065]], 128);
    l1.translate(0, 0.012, 0);
    dark.push(l1);
    const l2 = lathe([[0, 0.065], [1.32, 0.065], [1.32, 0.15], [1.3, 0.162], [0, 0.162]], 128);
    l2.translate(0, 0.012, 0);
    steel.push(l2);
    const l3 = lathe([[0, 0.162], [1.0, 0.162], [1.0, 0.225], [0.98, 0.238], [0, 0.238]], 128);
    l3.translate(0, 0.012, 0);
    dark.push(l3);
    // cincin transisi logam di lantai
    const tr = new THREE.TorusGeometry(1.615, 0.012, 8, 160);
    tr.rotateX(Math.PI / 2);
    tr.translate(0, 0.014, 0);
    steel.push(tr);
    steel.push(...boltRing(1.45, 0.077, 48, 0.011), ...boltRing(1.16, 0.174, 36, 0.011), ...boltRing(0.86, 0.25, 30, 0.01));
    // panel akses di sisi lapis kedua (pelat lengkung + sekrup)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.26;
      const pnl = new THREE.CylinderGeometry(1.325, 1.325, 0.06, 24, 1, true, a - 0.12, 0.24);
      pnl.translate(0, 0.012 + 0.11, 0);
      dark.push(pnl);
      for (const da of [-0.1, 0.1]) for (const dy of [-0.02, 0.02]) {
        const sc = new THREE.CylinderGeometry(0.005, 0.005, 0.006, 8);
        sc.rotateZ(Math.PI / 2);
        sc.rotateY(-(a + da));
        sc.translate(Math.cos(a + da) * 1.33, 0.012 + 0.11 + dy, Math.sin(a + da) * 1.33);
        steel.push(sc);
      }
    }
    // braket penopang (gusset) 8 buah
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sh = new THREE.Shape();
      sh.moveTo(0, 0); sh.lineTo(0.22, 0); sh.lineTo(0, 0.28); sh.closePath();
      const gs = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
      gs.translate(0, 0, -0.009);
      gs.rotateY(-a);
      gs.translate(Math.cos(a) * 0.7, C.platformTop, Math.sin(a) * 0.7);
      steel.push(gs);
    }
    mk(merge(dark), M.darkMetal, 'Chamber_Platform_Dark', group);
    mk(merge(steel), M.steel, 'Chamber_Platform_Steel', group);
    dark.forEach((d) => d.dispose());
    steel.forEach((s) => s.dispose());
    const ledRing = new THREE.TorusGeometry(1.31, 0.008, 6, 160);
    ledRing.rotateX(Math.PI / 2);
    ledRing.translate(0, 0.012 + 0.155, 0);
    const ledRing2 = new THREE.TorusGeometry(0.99, 0.007, 6, 128);
    ledRing2.rotateX(Math.PI / 2);
    ledRing2.translate(0, 0.012 + 0.23, 0);
    mk(merge([ledRing, ledRing2]), M.ledCyan, 'Chamber_Platform_LED', group, false);
  }

  /* ── rakitan dasar berflens + pengunci ── */
  {
    const parts: THREE.BufferGeometry[] = [];
    const base = lathe([[0, 0], [0.7, 0], [0.72, 0.02], [0.72, 0.2], [0.69, 0.23], [0.64, 0.24], [0.64, 0.29], [0.62, 0.31], [0, 0.31]], 96);
    base.translate(0, C.platformTop, 0);
    parts.push(base);
    parts.push(...boltRing(0.67, C.platformTop + 0.24, 32, 0.01));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const latch = bevelBox(0.05, 0.11, 0.035, 0.006);
      latch.rotateY(-a + Math.PI / 2);
      latch.translate(Math.cos(a) * 0.62, C.baseTop + 0.03, Math.sin(a) * 0.62);
      const lever = new THREE.CylinderGeometry(0.006, 0.006, 0.08, 8);
      lever.rotateZ(Math.PI / 2 - 0.4);
      lever.rotateY(-a);
      lever.translate(Math.cos(a) * 0.65, C.baseTop + 0.05, Math.sin(a) * 0.65);
      parts.push(latch, lever);
    }
    mk(merge(parts), M.steel, 'Chamber_BaseAssembly', group);
    parts.forEach((p) => p.dispose());
    const band = new THREE.CylinderGeometry(0.722, 0.722, 0.025, 96, 1, true);
    band.translate(0, C.platformTop + 0.16, 0);
    mk(band, M.ledCyan, 'Chamber_BaseLED', group, false);
    // panel kontrol kecil di rakitan dasar (layar + tombol)
    const pg = new THREE.Group();
    pg.position.set(0, C.platformTop + 0.1, 0.72);
    group.add(pg);
    mk(bevelBox(0.22, 0.12, 0.02, 0.004), M.darkMetal, 'Chamber_ControlPanel', pg);
    mk(new THREE.PlaneGeometry(0.12, 0.06).translate(-0.03, 0.01, 0.0105), M.ledCyan, 'Chamber_PanelScreen', pg, false);
    for (let i = 0; i < 3; i++) mk(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 12).rotateX(Math.PI / 2).translate(0.07, 0.035 - i * 0.025, 0.012), i === 0 ? M.ledGreen : M.plasticDark, 'Chamber_PanelButton', pg, false);
  }

  /* ── silinder kaca tebal (dalam & luar) + cairan ── */
  {
    const H = C.glassTop - C.baseTop;
    const outer = new THREE.CylinderGeometry(C.glassR, C.glassR, H, 160, 1, true);
    outer.translate(0, C.baseTop + H / 2, 0);
    const inner = new THREE.CylinderGeometry(C.glassR - C.glassT, C.glassR - C.glassT, H, 160, 1, true);
    inner.translate(0, C.baseTop + H / 2, 0);
    const g = mk(outer, M.tankGlass, 'Chamber_Glass_Outer', group, false);
    g.renderOrder = 3;
    const gi = mk(inner, M.tankGlass, 'Chamber_Glass_Inner', group, false);
    gi.renderOrder = 2;
    const liquidH = C.liquidTop - C.baseTop;
    const liquid = new THREE.CylinderGeometry(C.glassR - C.glassT - 0.002, C.glassR - C.glassT - 0.002, liquidH, 128, 1, false);
    liquid.translate(0, C.baseTop + liquidH / 2, 0);
    const lq = mk(liquid, M.preserveFluid, 'Chamber_PreservationFluid', group, false);
    lq.renderOrder = 1;
    // meniskus: cincin tipis di tepi permukaan
    const men = new THREE.TorusGeometry(C.glassR - C.glassT - 0.004, 0.005, 6, 128);
    men.rotateX(Math.PI / 2);
    men.translate(0, C.liquidTop - 0.003, 0);
    mk(men, M.glassThin, 'Chamber_Meniscus', group, false);
  }

  /* ── rakitan atas: flens, tutup, palka, roda engkol, pipa ke plafon ── */
  {
    const parts: THREE.BufferGeometry[] = [];
    const cap = lathe([[0, 0], [0.62, 0], [0.64, 0.02], [0.64, 0.09], [0.6, 0.11], [0.5, 0.13], [0.48, 0.2], [0.36, 0.26], [0.2, 0.29], [0, 0.3]], 96);
    cap.translate(0, C.glassTop, 0);
    parts.push(cap);
    parts.push(...boltRing(0.6, C.glassTop + 0.09, 32, 0.01));
    const ringTop = new THREE.TorusGeometry(0.6, 0.022, 10, 96);
    ringTop.rotateX(Math.PI / 2);
    ringTop.translate(0, C.glassTop + 0.005, 0);
    parts.push(ringTop);
    // palka akses + roda engkol
    const hatch = lathe([[0, 0], [0.16, 0], [0.16, 0.03], [0.14, 0.04], [0, 0.04]], 48);
    hatch.translate(0.18, C.glassTop + 0.22, 0);
    parts.push(hatch);
    const wheel = new THREE.TorusGeometry(0.08, 0.008, 10, 48);
    wheel.rotateX(Math.PI / 2);
    wheel.translate(0.18, C.glassTop + 0.32, 0);
    parts.push(wheel);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.CylinderGeometry(0.005, 0.005, 0.16, 8);
      sp.rotateZ(Math.PI / 2);
      sp.rotateY((i / 4) * Math.PI);
      sp.translate(0.18, C.glassTop + 0.32, 0);
      parts.push(sp);
    }
    const hub = new THREE.CylinderGeometry(0.018, 0.018, 0.08, 16);
    hub.translate(0.18, C.glassTop + 0.28, 0);
    parts.push(hub);
    // pipa servis (3) ke plafon dengan klem
    for (const [x, z, r] of [[-0.25, -0.12, 0.035], [-0.1, 0.25, 0.028], [0.05, -0.3, 0.022]] as const) {
      const pipe = new THREE.CylinderGeometry(r, r, LAB.h - 0.32 - (C.glassTop + 0.25), 20);
      pipe.translate(x, (C.glassTop + 0.25 + LAB.h - 0.32) / 2, z);
      parts.push(pipe);
      for (const y of [C.glassTop + 0.5, 3.4]) {
        const clamp = new THREE.TorusGeometry(r + 0.006, 0.006, 6, 20);
        clamp.rotateX(Math.PI / 2);
        clamp.translate(x, y, z);
        parts.push(clamp);
      }
    }
    mk(merge(parts), M.steel, 'Chamber_TopAssembly', group);
    parts.forEach((p) => p.dispose());
    const topLed = new THREE.CylinderGeometry(0.642, 0.642, 0.02, 96, 1, true);
    topLed.translate(0, C.glassTop + 0.05, 0);
    mk(topLed, M.ledCyan, 'Chamber_TopLED', group, false);
  }

  /* ── gelembung & partikel melayang (deterministik terhadap waktu) ── */
  const NB = 140, NP = 420;
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), M.glassThin, NB);
  bubbles.name = 'Chamber_Bubbles';
  bubbles.frustumCulled = false;
  group.add(bubbles);
  const specks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#f3f6f2', roughness: 0.6, transparent: true, opacity: 0.55 }), NP);
  specks.name = 'Chamber_SuspendedParticles';
  specks.frustumCulled = false;
  group.add(specks);
  const rnd = (k: number) => {
    const x = Math.sin(k * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  // lampu internal: sorot dari atas + isian cyan lembut
  const spot = new THREE.SpotLight(0xe8fbff, 2.4, 3.2, 0.5, 0.7, 1.5);
  spot.position.set(0, C.glassTop + 0.15, 0);
  spot.target.position.set(0, C.brainY, 0);
  group.add(spot, spot.target);
  const fill = new THREE.PointLight(0xa8ecff, 0.9, 1.6, 2);
  fill.position.set(0, C.baseTop + 0.1, 0);
  group.add(fill);

  const brainMount = new THREE.Group();
  brainMount.name = 'Chamber_BrainMount';
  brainMount.position.set(0, C.brainY, 0);
  group.add(brainMount);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  const update = (t: number) => {
    const R = C.glassR - C.glassT - 0.04;
    for (let i = 0; i < NB; i++) {
      const sp = 0.06 + rnd(i) * 0.07;
      const life = (C.liquidTop - C.baseTop - 0.05) / sp;
      const ph = ((t + rnd(i + 7) * life) % life) / life;
      const a = rnd(i + 3) * Math.PI * 2 + ph * 2;
      const rr = Math.sqrt(rnd(i + 5)) * R * 0.9;
      pv.set(Math.cos(a) * rr + Math.sin(t * 2 + i) * 0.004, C.baseTop + 0.04 + ph * (C.liquidTop - C.baseTop - 0.06), Math.sin(a) * rr);
      // hindari volume otak
      const s = 0.0012 + rnd(i + 9) * 0.0022;
      const dB = pv.distanceTo(new THREE.Vector3(0, C.brainY, 0));
      m4.compose(pv, q, sv.setScalar(dB < 0.26 ? 0 : s));
      bubbles.setMatrixAt(i, m4);
    }
    bubbles.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NP; i++) {
      const a = rnd(i + 11) * Math.PI * 2 + t * (0.02 + rnd(i) * 0.03);
      const rr = Math.sqrt(rnd(i + 13)) * R;
      const y = C.baseTop + 0.05 + ((rnd(i + 17) * (C.liquidTop - C.baseTop - 0.1) + Math.sin(t * 0.3 + i) * 0.01) % (C.liquidTop - C.baseTop - 0.1));
      pv.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
      const s = 0.0005 + rnd(i + 19) * 0.0008;
      const dB = pv.distanceTo(new THREE.Vector3(0, C.brainY, 0));
      void 0;
      q.setFromEuler(new THREE.Euler(i, t * 0.5 + i, 0));
      m4.compose(pv, q, sv.setScalar(dB < 0.25 ? 0 : s));
      specks.setMatrixAt(i, m4);
    }
    specks.instanceMatrix.needsUpdate = true;
    // otak melayang: ayun & putar sangat pelan (tidak pernah menyentuh kaca)
    brainMount.position.y = C.brainY + Math.sin(t * 0.35) * 0.012;
    brainMount.rotation.y = 0.5 + t * 0.03;
    brainMount.rotation.z = Math.sin(t * 0.21) * 0.03;
  };
  update(0);
  return { group, brainMount, update };
}

export type { P2 };
