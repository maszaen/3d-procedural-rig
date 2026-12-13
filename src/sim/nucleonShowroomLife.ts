/**
 * nucleonShowroomLife.ts — Interior Galeri Mewah Lengkap & 14 Pengunjung/Staf Hidup di Showroom Nucleon X-1.
 *
 * Membangun:
 *   • Meja Kasir & Resepsionis VIP (`KASIR & CONCIERGE`) marmer-walnut dengan 2 monitor kerja & mesin POS.
 *   • 2 Area Lounge Sofa Kulit Pahatan (bantal duduk, sandaran miring, armrest bulat, meja kopi kaca, cangkir espresso, majalah, karpet tenun).
 *   • Bar Espresso Italia dengan mesin kopi krom, etalase kue kaca, 3 bangku bar, & barista aktif.
 *   • Bilik Konsultasi Kaca VIP, 10 pot marmer pohon ficus indoor, panel dinding bilah kayu akustik, & lampu gantung cincin arsitektural.
 *   • Mobil pameran tambahan (`Nucleon X-1 Obsidian Edition` + `Solaris EV` pembanding) + podium spesifikasi digital.
 *   • 14 Karakter berartikulasi (`StickmanView` + `Wardrobe` + IK `solveTwoBone`): kasir, resepsionis, klien kasir,
 *     tamu duduk mengobrol di sofa, konsultan + klien VIP, barista, pengunjung inspeksi Ford 1958 & Obsidian X-1,
 *     serta 3 pengunjung berjalan santai dengan siklus langkah kaki & ayunan lengan realistis (100% deterministik).
 */
import * as THREE from 'three';
import { buildNucleonX1, buildElectricFastback } from './vehicles/nucleonVehicles';
import { concreteTex, steelTex, paintTex, barkTex, leafTex, texMat } from './vehicles/textures';
import { StickmanView } from './view';
import { FaceRig } from './face';
import type { Rig } from './rig';
import { solveTwoBone } from './mathx';
import { createWorldPose, rebuildDerivedJoints } from './worldPose';
import { CAST } from '../studio/cast';
import { Wardrobe } from '../studio/models';

export interface ShowroomLifeController {
  update: (t: number) => void;
}

interface CrowdAgent {
  update: (t: number) => void;
}

function makeRigShell(lookId: string) {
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
  const commitPose = () => {
    view.applyWorldPose(wp, rig);
    (rig.pose.pelvis as THREE.Vector3).copy(wp.pelvis);
    (rig.pose.neckBase as THREE.Vector3).copy(wp.neckBase);
    (rig.pose.torsoQ as THREE.Quaternion).copy(wp.torsoQ);
    for (let i = 0; i < 2; i++) {
      rig.pose.soleAnkle[i].copy(wp.soleAnkle[i]);
      rig.pose.soleToe[i].copy(wp.soleToe[i]);
    }
    wardrobe.update(rig);
  };
  return { view, wp, rig, commitPose };
}

/** Karakter duduk realistis di sofa/kursi (lutut menekuk 90°, kaki di lantai, tangan & kepala bergerak saat mengobrol). */
function createSeatedChatPerson(
  parent: THREE.Group,
  lookId: string,
  x: number,
  yFloor: number,
  z: number,
  headingRad: number,
  seatH: number,
  phase: number,
  gestureScale = 1.0
): CrowdAgent {
  const { view, wp, commitPose } = makeRigShell(lookId);
  parent.add(view.group);
  const up = new THREE.Vector3(0, 1, 0);
  const fwd = new THREE.Vector3(Math.sin(headingRad), 0, Math.cos(headingRad));
  const side = new THREE.Vector3(Math.cos(headingRad), 0, -Math.sin(headingRad));
  const handTarget = new THREE.Vector3();
  const poleL = new THREE.Vector3();
  const poleR = new THREE.Vector3();
  const qHead = new THREE.Quaternion();

  const update = (t: number) => {
    const breath = Math.sin(t * 2.1 + phase) * 0.012;
    const talk = Math.sin(t * 3.4 + phase) * gestureScale;
    const nod = Math.sin(t * 1.9 + phase * 1.7) * 0.12;
    const yawHead = Math.sin(t * 1.1 + phase) * 0.22;

    wp.pelvis.set(x, yFloor + seatH + 0.08 + breath, z);
    wp.torsoQ.setFromAxisAngle(up, headingRad);
    qHead.setFromEuler(new THREE.Euler(nod, yawHead, 0, 'YXZ'));
    wp.headQ.copy(wp.torsoQ).multiply(qHead);

    // Kaki menekuk duduk di atas sofa/kursi dengan telapak menapak lantai
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      wp.knee[i].set(
        x + side.x * s * 0.13 + fwd.x * 0.38,
        yFloor + seatH + 0.04,
        z + side.z * s * 0.13 + fwd.z * 0.38
      );
      wp.ankle[i].set(
        x + side.x * s * 0.13 + fwd.x * 0.42,
        yFloor + 0.05,
        z + side.z * s * 0.13 + fwd.z * 0.42
      );
      wp.toe[i].copy(wp.ankle[i]).addScaledVector(fwd, 0.16);
    }
    rebuildDerivedJoints(wp);

    // Lengan kiri santai di pangkuan/armrest, lengan kanan aktif berdialog
    handTarget.set(
      x + side.x * 0.24 + fwd.x * 0.24,
      yFloor + seatH + 0.26 + Math.sin(t * 2.0 + phase) * 0.03,
      z + side.z * 0.24 + fwd.z * 0.24
    );
    poleL.set(side.x * 0.6, -0.5, -fwd.z * 0.4).normalize();
    solveTwoBone(wp.shoulder[0], handTarget, 0.3, 0.28, poleL, wp.elbow[0], wp.hand[0]);

    handTarget.set(
      x - side.x * (0.18 + talk * 0.05) + fwd.x * (0.34 + Math.abs(talk) * 0.06),
      yFloor + seatH + 0.38 + talk * 0.08,
      z - side.z * (0.18 + talk * 0.05) + fwd.z * (0.34 + Math.abs(talk) * 0.06)
    );
    poleR.set(-side.x * 0.6, -0.45, -fwd.z * 0.4).normalize();
    solveTwoBone(wp.shoulder[1], handTarget, 0.3, 0.28, poleR, wp.elbow[1], wp.hand[1]);
    rebuildDerivedJoints(wp);
    commitPose();
  };

  update(0);
  return { update };
}

/** Karakter berdiri aktif (kasir bekerja, barista, tamu menginspeksi mobil lain, klien kasir). */
function createStandingActivePerson(
  parent: THREE.Group,
  lookId: string,
  x: number,
  yFloor: number,
  z: number,
  headingRad: number,
  role: 'cashier' | 'inspect' | 'chat' | 'barista',
  phase: number
): CrowdAgent {
  const { view, wp, commitPose } = makeRigShell(lookId);
  parent.add(view.group);
  const up = new THREE.Vector3(0, 1, 0);
  const fwd = new THREE.Vector3(Math.sin(headingRad), 0, Math.cos(headingRad));
  const side = new THREE.Vector3(Math.cos(headingRad), 0, -Math.sin(headingRad));
  const handL = new THREE.Vector3();
  const handR = new THREE.Vector3();
  const poleL = new THREE.Vector3();
  const poleR = new THREE.Vector3();
  const qHead = new THREE.Quaternion();

  const update = (t: number) => {
    const sway = Math.sin(t * 1.4 + phase) * 0.018;
    const act = Math.sin(t * 2.8 + phase);
    wp.pelvis.set(x + side.x * sway, yFloor + 0.94 + Math.abs(sway) * 0.25, z + side.z * sway);
    wp.torsoQ.setFromAxisAngle(up, headingRad + Math.sin(t * 0.9 + phase) * 0.06);
    qHead.setFromEuler(
      new THREE.Euler(
        role === 'cashier' ? 0.16 + Math.sin(t * 1.8 + phase) * 0.06 : Math.sin(t * 1.5 + phase) * 0.1,
        Math.sin(t * 0.85 + phase) * 0.24,
        0,
        'YXZ'
      )
    );
    wp.headQ.copy(wp.torsoQ).multiply(qHead);

    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      wp.ankle[i].set(x + side.x * s * 0.12, yFloor + 0.048, z + side.z * s * 0.12);
      wp.toe[i].copy(wp.ankle[i]).addScaledVector(fwd, 0.16);
      wp.knee[i].set(x + side.x * s * 0.12 + fwd.x * 0.04, yFloor + 0.49, z + side.z * s * 0.12 + fwd.z * 0.04);
    }
    rebuildDerivedJoints(wp);

    if (role === 'cashier' || role === 'barista') {
      // Kedua tangan di atas meja konter / keyboard / mesin espresso
      handL.set(x + side.x * 0.18 + fwd.x * 0.34, yFloor + 1.04 + act * 0.03, z + side.z * 0.18 + fwd.z * 0.34);
      handR.set(x - side.x * 0.18 + fwd.x * 0.36, yFloor + 1.05 - act * 0.03, z - side.z * 0.18 + fwd.z * 0.36);
    } else if (role === 'inspect') {
      // Tangan kanan menunjuk mobil pameran, tangan kiri di pinggang/santai
      handL.set(x + side.x * 0.23, yFloor + 0.92, z + side.z * 0.23);
      handR.set(
        x - side.x * 0.12 + fwd.x * 0.46,
        yFloor + 1.24 + act * 0.07,
        z - side.z * 0.12 + fwd.z * 0.46
      );
    } else {
      // Sedang berbincang aktif dengan staf / rekan
      handL.set(x + side.x * 0.2 + fwd.x * 0.18, yFloor + 0.98 + act * 0.04, z + side.z * 0.2 + fwd.z * 0.18);
      handR.set(x - side.x * 0.16 + fwd.x * 0.32, yFloor + 1.14 - act * 0.08, z - side.z * 0.16 + fwd.z * 0.32);
    }
    poleL.set(side.x * 0.55, -0.55, -fwd.z * 0.35).normalize();
    poleR.set(-side.x * 0.55, -0.55, -fwd.z * 0.35).normalize();
    solveTwoBone(wp.shoulder[0], handL, 0.3, 0.28, poleL, wp.elbow[0], wp.hand[0]);
    solveTwoBone(wp.shoulder[1], handR, 0.3, 0.28, poleR, wp.elbow[1], wp.hand[1]);
    rebuildDerivedJoints(wp);
    commitPose();
  };

  update(0);
  return { update };
}

/** Karakter berjalan santai melintasi galeri dengan siklus langkah kaki & ayunan lengan bipedal deterministik. */
function createStrollingVisitor(
  parent: THREE.Group,
  lookId: string,
  waypoints: Array<[number, number]>,
  yFloor: number,
  speedMps: number,
  timeOffset: number
): CrowdAgent {
  const { view, wp, commitPose } = makeRigShell(lookId);
  parent.add(view.group);
  const up = new THREE.Vector3(0, 1, 0);
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < waypoints.length; i++) {
    const a = waypoints[i];
    const b = waypoints[(i + 1) % waypoints.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segLens.push(d);
    totalLen += d;
  }

  const fwd = new THREE.Vector3();
  const side = new THREE.Vector3();
  const handTarget = new THREE.Vector3();
  const pole = new THREE.Vector3();

  const update = (t: number) => {
    const dist = (((t + timeOffset) * speedMps) % totalLen + totalLen) % totalLen;
    let acc = 0;
    let si = 0;
    for (; si < segLens.length - 1; si++) {
      if (dist <= acc + segLens[si]) break;
      acc += segLens[si];
    }
    const a = waypoints[si];
    const b = waypoints[(si + 1) % waypoints.length];
    const segL = Math.max(0.01, segLens[si]);
    const u = (dist - acc) / segL;
    const x = a[0] + (b[0] - a[0]) * u;
    const z = a[1] + (b[1] - a[1]) * u;
    const heading = Math.atan2(b[0] - a[0], b[1] - a[1]);

    fwd.set(Math.sin(heading), 0, Math.cos(heading));
    side.set(Math.cos(heading), 0, -Math.sin(heading));

    const stride = (t + timeOffset) * speedMps * 3.4;
    const bob = Math.abs(Math.sin(stride)) * 0.035;
    wp.pelvis.set(x, yFloor + 0.93 + bob, z);
    wp.torsoQ.setFromAxisAngle(up, heading);
    wp.headQ.copy(wp.torsoQ);

    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const ph = stride + (i === 1 ? Math.PI : 0);
      const stepFwd = Math.sin(ph) * 0.24;
      const lift = Math.max(0, Math.cos(ph)) * 0.09;
      wp.ankle[i].set(
        x + side.x * s * 0.11 + fwd.x * stepFwd,
        yFloor + 0.048 + lift,
        z + side.z * s * 0.11 + fwd.z * stepFwd
      );
      wp.toe[i].copy(wp.ankle[i]).addScaledVector(fwd, 0.16);
      wp.knee[i].set(
        x + side.x * s * 0.11 + fwd.x * (stepFwd * 0.6 + 0.07),
        yFloor + 0.49 + lift * 0.5,
        z + side.z * s * 0.11 + fwd.z * (stepFwd * 0.6 + 0.07)
      );
    }
    rebuildDerivedJoints(wp);

    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const ph = stride + (i === 0 ? Math.PI : 0);
      const swing = Math.sin(ph) * 0.22;
      handTarget.set(
        x + side.x * s * 0.22 + fwd.x * swing,
        yFloor + 0.91 + Math.abs(swing) * 0.1,
        z + side.z * s * 0.22 + fwd.z * swing
      );
      pole.set(side.x * s * 0.5, -0.55, -fwd.z * 0.35).normalize();
      solveTwoBone(wp.shoulder[i], handTarget, 0.3, 0.28, pole, wp.elbow[i], wp.hand[i]);
    }
    rebuildDerivedJoints(wp);
    commitPose();
  };

  update(0);
  return { update };
}

/** Sofa kulit desainer pahatan (bantal duduk terpisah, sandaran miring, armrest bulat, rangka walnut, kaki kuningan). */
function buildDesignerSofa(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  rotY: number,
  seats: 2 | 3,
  leatherMat: THREE.Material,
  pillowMat: THREE.Material,
  walnutMat: THREE.Material,
  brassMat: THREE.Material
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  parent.add(g);

  const W = seats === 3 ? 2.55 : 1.75;
  const D = 0.92;
  // Rangka walnut tipis bawah + 4 kaki kuningan miring
  const frame = new THREE.Mesh(new THREE.BoxGeometry(W, 0.11, D), walnutMat);
  frame.position.y = 0.22;
  frame.castShadow = true;
  frame.receiveShadow = true;
  g.add(frame);
  for (const lx of [-W / 2 + 0.12, W / 2 - 0.12]) {
    for (const lz of [-D / 2 + 0.12, D / 2 - 0.12]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.2, 10), brassMat);
      leg.position.set(lx, 0.1, lz);
      g.add(leg);
    }
  }
  // Bantal duduk individual dengan tepi halus
  const cw = (W - 0.28) / seats;
  for (let i = 0; i < seats; i++) {
    const cx = -((seats - 1) * 0.5) * cw + i * cw;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.04, 0.18, D - 0.16), leatherMat);
    seat.position.set(cx, 0.36, 0.04);
    seat.castShadow = true;
    seat.receiveShadow = true;
    g.add(seat);
    // Sandaran punggung miring ergonomis
    const back = new THREE.Mesh(new THREE.BoxGeometry(cw - 0.05, 0.44, 0.18), leatherMat);
    back.position.set(cx, 0.62, -D / 2 + 0.14);
    back.rotation.x = -0.16;
    back.castShadow = true;
    g.add(back);
  }
  // Armrest samping dengan guling silinder empuk di atasnya
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.36, D - 0.06), leatherMat);
    arm.position.set(sx * (W / 2 - 0.08), 0.45, 0);
    arm.castShadow = true;
    g.add(arm);
    const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, D - 0.1, 14), leatherMat);
    bolster.rotation.x = Math.PI / 2;
    bolster.position.set(sx * (W / 2 - 0.08), 0.63, 0);
    g.add(bolster);
  }
  // 2 Bantal aksen miring di kedua sudut sofa
  for (const sx of [-1, 1]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.11), pillowMat);
    pil.position.set(sx * (W / 2 - 0.34), 0.58, -D / 2 + 0.28);
    pil.rotation.set(-0.22, -sx * 0.32, sx * 0.12);
    pil.castShadow = true;
    g.add(pil);
  }
}

/** Pot tanaman arsitektural marmer dengan pohon ficus indoor berdaun berlapis. */
function buildIndoorPlanter(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  travMat: THREE.Material,
  barkMat: THREE.Material,
  leafMat: THREE.Material,
  scale = 1.0
) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  parent.add(g);

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.38, 0.68, 16), travMat);
  pot.position.y = 0.34;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 16), barkMat);
  soil.position.y = 0.67;
  g.add(soil);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 1.35, 10), barkMat);
  trunk.position.y = 1.32;
  trunk.castShadow = true;
  g.add(trunk);
  for (const [ox, oy, oz, r] of [
    [0, 2.05, 0, 0.56],
    [0.26, 1.82, 0.18, 0.42],
    [-0.24, 1.88, -0.16, 0.44],
    [0.14, 1.72, -0.24, 0.38],
  ] as const) {
    const foliage = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafMat);
    foliage.position.set(ox, oy, oz);
    foliage.castShadow = true;
    g.add(foliage);
  }
}

/** Papan canvas arsitektural (signage kasir, monitor POS, poster teknis dinding, totem spesifikasi). */
function makeCanvasPanel(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void,
  emissiveIntensity = 0.5,
  cw = 512,
  ch = 256
): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  draw(c.getContext('2d')!, cw, ch);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity,
      roughness: 0.22,
      metalness: 0.08,
    })
  );
}

/** Bangun seluruh interior realistis & 14 karakter hidup di dalam Showroom Nucleon X-1. */
export function buildShowroomInteriorLife(
  parent: THREE.Group,
  cx: number,
  cz: number,
  y0: number
): ShowroomLifeController {
  const g = new THREE.Group();
  g.name = 'ShowroomInteriorLife';
  g.userData.noMerge = true;
  parent.add(g);

  const leatherCognac = texMat(paintTex(0x6e4228, 0.08, 'sr_cognac'), { rough: 0.46, metal: 0.04 });
  const leatherCharcoal = texMat(paintTex(0x3a4250, 0.06, 'sr_charl'), { rough: 0.48, metal: 0.05 });
  const pillowCream = texMat(paintTex(0xe8dfd0, 0.05, 'sr_pilc'), { rough: 0.86, metal: 0.0 });
  const pillowTeal = texMat(paintTex(0x285f74, 0.05, 'sr_pilt'), { rough: 0.84, metal: 0.0 });
  const walnutMat = texMat(paintTex(0x694228, 0.08, 'sr_walnut'), { rough: 0.52, metal: 0.06 });
  const marbleWhite = texMat(concreteTex(), { color: 0xf1ece3, rough: 0.22, metal: 0.06, repeat: [3, 2] });
  const rugMat = texMat(concreteTex(), { color: 0x565f6d, rough: 0.94, metal: 0.0, repeat: [6, 6] });
  const brassMat = texMat(paintTex(0xd4a554, 0.05, 'sr_brass'), { rough: 0.22, metal: 0.9 });
  const chromeMat = texMat(steelTex(false), { color: 0xe6edf5, rough: 0.16, metal: 0.94 });
  const darkMetal = texMat(steelTex(true), { color: 0x465160, rough: 0.34, metal: 0.8 });
  const smokedGlass = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.46,
  });
  const warmCoveMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const cyanAccent = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.18,
  });
  const barkMat = texMat(barkTex(), { rough: 0.92, metal: 0 });
  const leafMat = texMat(leafTex(), { color: 0x2e6f40, rough: 0.72, metal: 0 });

  const agents: CrowdAgent[] = [];

  /* ── 1. PANEL DINDING BILAH KAYU WALNUT AKUSTIK & POSTER GALERI TEKNIS ── */
  // Dinding timur (di belakang area VIP & lounge) diberi bilah kayu akustik + pencahayaan cove hangat
  for (let sz = -26; sz <= 26; sz += 1.05) {
    if (Math.abs(sz + 8) < 6.4) continue; // ruang khusus untuk dinding TV Micro-LED 4K!
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 7.6, 0.32), walnutMat);
    slat.position.set(cx + 9.9, y0 + 3.9, cz + sz);
    slat.receiveShadow = true;
    g.add(slat);
  }
  // 2 Bingkai galeri teknis besar di dinding timur sisi utara & selatan
  for (const [pz, title, sub] of [
    [cz - 21, 'CHASSIS MONOCOQUE TITANIUM', 'DISTORSI NOL · AERODINAMIKA Cd 0,19'],
    [cz + 14, 'WARISAN VISI 1958 → 2035', 'FORD NUCLEON CONCEPT TO NUCLEON X-1'],
  ] as const) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.5, 4.4), darkMetal);
    frame.position.set(cx + 9.75, y0 + 3.2, pz);
    g.add(frame);
    const art = makeCanvasPanel(4.1, 2.2, (ctx, w, h) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 21px "Segoe UI", Arial';
      ctx.fillText('NUCLEON ENGINEERING ARCHIVE', 34, 62, w - 68);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 26px "Arial Black", Arial';
      ctx.fillText(title, 34, 128, w - 68);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 19px "Segoe UI", Arial';
      ctx.fillText(sub, 34, 178, w - 68);
    }, 0.45);
    art.position.set(cx + 9.65, y0 + 3.2, pz);
    art.rotation.y = -Math.PI / 2;
    g.add(art);
  }

  /* ── 2. MEJA KASIR & RESEPSIONIS VIP (`KASIR & CONCIERGE`, Barat-Utara x=95.5, z=216.5) ── */
  const cashX = cx - 14.5; // 95.5
  const cashZ = cz - 23.5; // 216.5
  const deskBody = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.08, 0.96), marbleWhite);
  deskBody.position.set(cashX, y0 + 0.54, cashZ);
  deskBody.castShadow = true;
  deskBody.receiveShadow = true;
  g.add(deskBody);
  const deskCounter = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.08, 1.12), walnutMat);
  deskCounter.position.set(cashX, y0 + 1.1, cashZ);
  deskCounter.castShadow = true;
  g.add(deskCounter);
  const deskPlinth = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.08, 0.98), warmCoveMat);
  deskPlinth.position.set(cashX, y0 + 0.05, cashZ + 0.02);
  g.add(deskPlinth);
  // Signage `KASIR · VIP CONCIERGE` menghadap masuk showroom (+z)
  const cashSign = makeCanvasPanel(3.4, 0.56, (ctx, w, h) => {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d4a554';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 44px "Arial Black", Arial';
    ctx.textAlign = 'center';
    ctx.fillText('KASIR · VIP CONCIERGE', w / 2, 118);
    ctx.fillStyle = '#d4a554';
    ctx.font = 'bold 26px "Segoe UI", Arial';
    ctx.fillText('PEMBAYARAN · REGISTRASI · TEST DRIVE', w / 2, 178);
  }, 0.55);
  cashSign.position.set(cashX, y0 + 0.62, cashZ + 0.5);
  g.add(cashSign);
  // 2 Monitor Kasir + Mesin POS kartu kredit di atas konter
  for (const mx of [cashX - 1.3, cashX + 1.2]) {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.1), darkMetal);
    stand.position.set(mx, y0 + 1.24, cashZ - 0.14);
    g.add(stand);
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.38, 0.04), darkMetal);
    mon.position.set(mx, y0 + 1.44, cashZ - 0.14);
    mon.rotation.x = -0.12;
    g.add(mon);
    const scr = makeCanvasPanel(0.6, 0.34, (ctx, w, h) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(16, 16, w - 32, 34);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(16, 70, 210, 140);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(246, 70, 240, 62);
      ctx.fillStyle = '#334155';
      ctx.fillRect(246, 148, 240, 62);
    }, 0.75);
    scr.position.set(mx, y0 + 1.44, cashZ - 0.17);
    scr.rotation.y = Math.PI;
    g.add(scr);
  }
  const posTerm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.22), darkMetal);
  posTerm.position.set(cashX + 0.05, y0 + 1.18, cashZ + 0.22);
  posTerm.rotation.x = 0.25;
  g.add(posTerm);
  // Lampu cincin kuningan menggantung di atas konter kasir
  const cashRing = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.045, 12, 36), brassMat);
  cashRing.rotation.x = Math.PI / 2;
  cashRing.position.set(cashX, y0 + 4.8, cashZ);
  g.add(cashRing);

  // 2 Staf Kasir/Resepsionis di belakang meja + 1 Klien di sisi kanan kasir (signage depan bersih 100%)
  agents.push(createStandingActivePerson(g, 'nw_sales', cashX - 1.2, y0, cashZ - 0.95, 0, 'cashier', 0.4));
  agents.push(createStandingActivePerson(g, 'clara', cashX + 1.35, y0, cashZ - 0.95, 0.25, 'cashier', 2.1));
  agents.push(createStandingActivePerson(g, 'nw_civ_a', cashX + 1.95, y0, cashZ + 1.05, Math.PI + 0.35, 'chat', 1.3));

  /* ── 3. AREA LOUNGE SOFA MEWAH #1 (Barat-Selatan x=94.8, z=252.0 — 4 Tamu Duduk Mengobrol!) ── */
  const l1X = cx - 15.2; // 94.8
  const l1Z = cz + 12.0; // 252.0
  const rug1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.03, 6.4), rugMat);
  rug1.position.set(l1X, y0 + 0.08, l1Z);
  rug1.receiveShadow = true;
  g.add(rug1);

  // 2 Sofa 3-dudukan saling berhadapan + 1 sofa 2-dudukan di sisi barat membentuk U-lounge
  buildDesignerSofa(g, l1X, y0 + 0.09, l1Z - 2.1, 0, 3, leatherCognac, pillowCream, walnutMat, brassMat);
  buildDesignerSofa(g, l1X, y0 + 0.09, l1Z + 2.1, Math.PI, 3, leatherCognac, pillowCream, walnutMat, brassMat);
  buildDesignerSofa(g, l1X - 2.35, y0 + 0.09, l1Z, Math.PI / 2, 2, leatherCharcoal, pillowTeal, walnutMat, brassMat);

  // Meja kopi kaca-marmer + cangkir espresso & majalah di tengah lounge
  const ct1Base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.34, 0.92), marbleWhite);
  ct1Base.position.set(l1X + 0.15, y0 + 0.26, l1Z);
  ct1Base.castShadow = true;
  g.add(ct1Base);
  const ct1Top = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.04, 1.14), smokedGlass);
  ct1Top.position.set(l1X + 0.15, y0 + 0.45, l1Z);
  g.add(ct1Top);
  for (const [ex, ez] of [[l1X - 0.35, l1Z - 0.22], [l1X + 0.55, l1Z + 0.18], [l1X + 0.2, l1Z - 0.25]] as const) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.08, 12), marbleWhite);
    cup.position.set(ex, y0 + 0.51, ez);
    g.add(cup);
  }
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.015, 0.24), pillowTeal);
  mag.position.set(l1X - 0.1, y0 + 0.48, l1Z + 0.24);
  mag.rotation.y = 0.28;
  g.add(mag);
  // Lampu gantung cincin hangat di atas lounge
  const l1Ring = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.045, 12, 36), warmCoveMat);
  l1Ring.rotation.x = Math.PI / 2;
  l1Ring.position.set(l1X, y0 + 4.9, l1Z);
  g.add(l1Ring);

  // 4 Tamu duduk nyaman di sofa lounge #1 sedang mengobrol & bergestur
  agents.push(createSeatedChatPerson(g, 'nw_civ_b', l1X - 0.65, y0 + 0.09, l1Z - 1.98, 0.18, 0.44, 0.2, 1.1));
  agents.push(createSeatedChatPerson(g, 'rosa', l1X + 0.68, y0 + 0.09, l1Z - 1.98, -0.22, 0.44, 1.8, 0.9));
  agents.push(createSeatedChatPerson(g, 'doc', l1X - 0.45, y0 + 0.09, l1Z + 1.98, Math.PI - 0.2, 0.44, 3.1, 1.0));
  agents.push(createSeatedChatPerson(g, 'eli', l1X - 2.22, y0 + 0.09, l1Z + 0.2, Math.PI / 2 - 0.15, 0.44, 4.5, 0.85));

  /* ── 4. BAR ESPRESSO ITALIA & BARISTA (Sisi Selatan x=106.5, z=265.2) ── */
  const barX = cx - 3.5; // 106.5
  const barZ = cz + 25.2; // 265.2
  const barBody = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.08, 0.9), marbleWhite);
  barBody.position.set(barX, y0 + 0.54, barZ);
  barBody.castShadow = true;
  g.add(barBody);
  const barTop = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.07, 1.08), walnutMat);
  barTop.position.set(barX, y0 + 1.1, barZ);
  g.add(barTop);
  // Mesin espresso krom Italia + etalase kue kaca
  const espBody = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.52, 0.52), chromeMat);
  espBody.position.set(barX - 1.2, y0 + 1.39, barZ + 0.05);
  espBody.castShadow = true;
  g.add(espBody);
  const pastryBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.46, 0.54), smokedGlass);
  pastryBox.position.set(barX + 1.35, y0 + 1.36, barZ);
  g.add(pastryBox);
  // 3 Bangku bar kulit berkaki krom
  for (const bx of [barX - 1.5, barX, barX + 1.5]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.72, 12), chromeMat);
    leg.position.set(bx, y0 + 0.36, barZ - 0.92);
    g.add(leg);
    const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.015, 8, 20), chromeMat);
    footRing.rotation.x = Math.PI / 2;
    footRing.position.set(bx, y0 + 0.26, barZ - 0.92);
    g.add(footRing);
    const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.08, 18), leatherCharcoal);
    stoolTop.position.set(bx, y0 + 0.74, barZ - 0.92);
    g.add(stoolTop);
  }
  agents.push(createStandingActivePerson(g, 'moe', barX - 0.4, y0, barZ + 0.95, Math.PI, 'barista', 1.2));

  /* ── 5. BILIK KONSULTASI KACA VIP (Timur-Selatan x=116.0, z=248.5 — 2 Orang Berdiskusi!) ── */
  const vipX = cx + 5.8; // 115.8 (tepat di depan dinding timur sisi selatan TV)
  const vipZ = cz + 9.5; // 249.5
  const vipDiv = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 0.08), smokedGlass);
  vipDiv.position.set(vipX, y0 + 1.6, vipZ - 2.6);
  g.add(vipDiv);
  const vipTable = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.06, 28), marbleWhite);
  vipTable.position.set(vipX, y0 + 0.76, vipZ);
  vipTable.castShadow = true;
  g.add(vipTable);
  const vipPed = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.74, 18), brassMat);
  vipPed.position.set(vipX, y0 + 0.37, vipZ);
  g.add(vipPed);
  for (const [ox, oz, ry] of [[-1.15, 0, Math.PI / 2], [1.15, 0, -Math.PI / 2]] as const) {
    const chSeat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.52), leatherCharcoal);
    chSeat.position.set(vipX + ox, y0 + 0.46, vipZ + oz);
    g.add(chSeat);
    const chBack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.44, 0.09), leatherCharcoal);
    chBack.position.set(vipX + ox - Math.sin(ry) * 0.24, y0 + 0.7, vipZ + oz - Math.cos(ry) * 0.24);
    chBack.rotation.y = ry;
    g.add(chBack);
    const chLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.14, 0.44, 12), chromeMat);
    chLeg.position.set(vipX + ox, y0 + 0.22, vipZ + oz);
    g.add(chLeg);
  }
  agents.push(createSeatedChatPerson(g, 'nw_sales', vipX + 1.1, y0, vipZ, -Math.PI / 2, 0.46, 0.7, 1.15));
  agents.push(createSeatedChatPerson(g, 'vance', vipX - 1.1, y0, vipZ, Math.PI / 2, 0.46, 2.5, 0.8));

  /* ── 6. MOBIL PAMERAN TAMBAHAN & PENGUNJUNG MENGINSPEKSI MOBIL LAIN ── */
  // A. `Nucleon X-1 Obsidian Edition` di Bay Timur-Utara (x=109.5, z=217.5)
  const obsX = cx - 0.5; // 109.5
  const obsZ = cz - 22.5; // 217.5
  const obsPad = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.1, 3.8), darkMetal);
  obsPad.position.set(obsX, y0 + 0.08, obsZ);
  obsPad.receiveShadow = true;
  g.add(obsPad);
  const obsTrim = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.03, 3.9), cyanAccent);
  obsTrim.position.set(obsX, y0 + 0.13, obsZ);
  g.add(obsTrim);
  const obsidianX1 = buildNucleonX1(0x283244, 'SHOWROOM-OBSIDIAN');
  obsidianX1.root.position.set(obsX, y0 + 0.13, obsZ);
  obsidianX1.root.rotation.y = -Math.PI * 0.62;
  g.add(obsidianX1.root);

  // Totem spesifikasi digital berdiri di samping Obsidian X-1
  const specStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.68, 0.78), darkMetal);
  specStand.position.set(obsX - 4.1, y0 + 0.84, obsZ + 1.2);
  g.add(specStand);
  const specScr = makeCanvasPanel(0.7, 1.2, (ctx, w, h) => {
    ctx.fillStyle = '#09111f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 28px Arial';
    ctx.fillText('OBSIDIAN EDITION', 28, 62);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 44px "Arial Black", Arial';
    ctx.fillText('0–100 KM/J', 28, 130);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '900 56px "Arial Black", Arial';
    ctx.fillText('2,1 DTK', 28, 198);
  }, 0.65, 320, 512);
  specScr.position.set(obsX - 4.18, y0 + 0.96, obsZ + 1.2);
  specScr.rotation.y = -Math.PI / 2;
  g.add(specScr);

  // Pengunjung menginspeksi Nucleon X-1 Obsidian Edition
  agents.push(createStandingActivePerson(g, 'mara', obsX - 1.6, y0, obsZ + 2.45, Math.PI - 0.35, 'inspect', 0.9));

  // B. 2 Pengunjung menginspeksi Ford Nucleon 1958 (di cz + 17 = 257) + papan info museum
  const fordLect = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.12, 0.92), darkMetal);
  fordLect.position.set(cx - 10.6, y0 + 0.56, cz + 17);
  g.add(fordLect);
  agents.push(createStandingActivePerson(g, 'walt', cx - 10.2, y0, cz + 14.2, 0.65, 'inspect', 1.7));
  agents.push(createStandingActivePerson(g, 'hank', cx - 10.2, y0, cz + 19.6, Math.PI - 0.55, 'chat', 3.4));

  // C. Mobil Listrik pembanding terparkir di sudut Timur-Selatan (x=114.5, z=261.0)
  const evComp = buildElectricFastback(0x0ea5e9, 'SHOWROOM-COMPARE');
  evComp.root.position.set(cx + 4.5, y0 + 0.08, cz + 21.0);
  evComp.root.rotation.y = -Math.PI * 0.42;
  g.add(evComp.root);

  /* ── 7. 10 POT TANAMAN INDOOR MARMER (FICUS BERLAPIS) ── */
  const planterCoords: Array<[number, number, number]> = [
    [cx - 18.4, cz - 12.2, 1.1],
    [cx - 18.4, cz - 3.8, 1.1],
    [cx - 18.4, cz - 25.5, 1.0],
    [cx - 18.4, cz + 25.5, 1.0],
    [cx - 10.5, cz - 25.5, 0.95],
    [cx + 7.5, cz - 25.5, 1.1],
    [cx + 7.5, cz - 14.8, 0.95],
    [cx + 7.5, cz - 1.2, 0.95],
    [cx + 7.5, cz + 25.5, 1.05],
    [cx - 10.5, cz + 25.5, 0.95],
  ];
  for (const [px, pz, sc] of planterCoords) {
    buildIndoorPlanter(g, px, y0 + 0.06, pz, marbleWhite, barkMat, leafMat, sc);
  }

  /* ── 8. 3 PENGUNJUNG BERJALAN SANTAI (STROLLING LOOP DI LUAR KORIDOR KAMERA HERO!) ── */
  // Pengunjung berjalan #1: Menyusuri koridor selatan (pintu masuk selatan ↔ lounge ↔ Ford 1958 ↔ bar espresso)
  agents.push(
    createStrollingVisitor(
      g,
      'de_cole',
      [
        [cx - 17.0, cz + 2.5],
        [cx - 11.5, cz + 5.5],
        [cx - 11.5, cz + 21.5],
        [cx - 4.0, cz + 22.0],
        [cx - 11.5, cz + 18.0],
        [cx - 17.0, cz + 18.0],
      ],
      y0 + 0.04,
      1.15,
      4.0
    )
  );
  // Pengunjung berjalan #2: Menyusuri koridor utara (kasir ↔ depan Obsidian X-1 ↔ lorong kaca utara)
  agents.push(
    createStrollingVisitor(
      g,
      'mine_geo',
      [
        [cx - 16.5, cz - 18.5],
        [cx - 8.0, cz - 19.0],
        [cx - 5.5, cz - 24.5],
        [cx - 16.5, cz - 24.5],
      ],
      y0 + 0.04,
      1.05,
      11.5
    )
  );
  // Pengunjung berjalan #3: Melintas di trotoar luar tepat di depan kaca fasad showroom (aktivitas kota hidup!)
  agents.push(
    createStrollingVisitor(
      g,
      'nw_civ_a',
      [
        [cx - 24.5, cz - 28.0],
        [cx - 24.5, cz + 28.0],
        [cx - 26.2, cz + 28.0],
        [cx - 26.2, cz - 28.0],
      ],
      y0,
      1.35,
      2.0
    )
  );

  const update = (t: number) => {
    for (const a of agents) a.update(t);
  };

  return { update };
}
