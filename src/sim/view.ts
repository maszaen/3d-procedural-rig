/**
 * view.ts — Mesh Stickman 3D bergaya Toon Cel-Shaded + Garis Tinta Inverted-Hull (#101218).
 *
 * Desain karakter:
 *  - Kepala bulat berkontur tinta, rambut 3D, dan fitur wajah yang mengikuti pose rig.
 *  - Badan kapsul/tabung padat berisi (pill torso) dengan garis tepi tinta, TANPA pipa T bahu/pinggul telanjang.
 *  - Tungkai batang tinta pekat (#101218) dengan lutut & siku patah tajam satu arah.
 *  - Ujung tangan bola bulat bersih ber-outline tinta tanpa jari.
 *  - Kaki bawah huruf "L" tegas menapak rapat di tanah + bayangan kontak bulat di lantai.
 */
import * as THREE from 'three';
import { DIM } from './dims';
import { smoothstep } from './mathx';
import { Locomotion } from './locomotion';
import { Rig, YOKE_N } from './rig';

const rigYokeN = () => YOKE_N;
import { SceneTheme } from './world';
import { FaceView } from './faceView';
import { makeHeadTexture } from './headTexture';
import { makeHair } from './hair';
import { makeEarGeometry, shapeHead } from './headShape';
import { captureWorldPose, copyWorldPose, createWorldPose, type WorldPose } from './worldPose';

const UP = new THREE.Vector3(0, 1, 0);
const INK_HEX = 0x101218;

function makeToonGradient(smooth = false): THREE.DataTexture {
  const data = new Uint8Array([
    176, 182, 194, 255, // bayangan cel dingin bersih
    238, 240, 245, 255, // warna tengah rata
    255, 255, 255, 255, // sorot cahaya atas
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** How far down the trunk (m), and how close to its middle, the drawn thigh starts once the leg is folded up. */
const SEAT_DROP = 0.105;
const SEAT_INSET = 0.52;
const _side = new THREE.Vector3();
/**
 * Where a drawn thigh leaves the trunk. The joint sits deep inside it, which is hidden while the leg hangs down.
 * Folded up from there, the leg would come out halfway and leave the seat hanging far below the thighs.
 */
export function thighRoot(
  pelvis: THREE.Vector3, chest: THREE.Quaternion, hip: THREE.Vector3, knee: THREE.Vector3, out: THREE.Vector3,
) {
  out.set(0, -1, 0).applyQuaternion(chest);
  const fold = _side.subVectors(knee, hip).angleTo(out);
  out.multiplyScalar(SEAT_DROP * smoothstep(0.35, 1.1, fold)).add(pelvis);
  // The trunk narrows down there. Only a leg folded further than in a run has to move in with it.
  return out.addScaledVector(_side.subVectors(hip, pelvis), 1 + (SEAT_INSET - 1) * smoothstep(0.85, 1.35, fold));
}

/** Radius bola tangan yang digambar (m); fisika/ragdoll tetap memakai DIM.handR. */
const HAND_VIS_R = 0.03;
/** Tinggi puncak lemparan koin (m) — lama terbang di rigmoStage diturunkan dari ini lewat gravitasi. */
export const COIN_APEX = 0.22;

export class StickmanView {
  group = new THREE.Group();
  pickables: THREE.Object3D[] = [];
  /** Pose dunia dasar terakhir yang digambar (sebelum animasi user di-overlay) — dibaca editor animasi. */
  readonly baseWP: WorldPose = createWorldPose();
  /** Rig wajah dari gambar dasar terakhir (dipakai ulang saat menggambar ulang dengan animasi user). */
  baseFace: Pick<Rig, 'face'> | null = null;
  /** Naik setiap kali pose dasar digambar ulang. */
  baseRev = 0;

  private unitCyl = new THREE.CylinderGeometry(1, 1, 1, 24, 1, false);
  private sph = new THREE.SphereGeometry(1, 32, 24);

  private gradMap = makeToonGradient();
  private bodyFillMat = new THREE.MeshToonMaterial({
    color: 0xf8fafc,
    gradientMap: this.gradMap,
  });
  private torsoFillMat = new THREE.MeshToonMaterial({
    color: 0x3b82f6,
    gradientMap: this.gradMap,
  });
  private inkMat = new THREE.MeshBasicMaterial({ color: INK_HEX });
  private outlineMat = new THREE.MeshBasicMaterial({ color: INK_HEX, side: THREE.BackSide });
  private customShirtHex: number | null = null;
  private shadowMat = new THREE.MeshBasicMaterial({
    color: INK_HEX,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  private selectRingMat = new THREE.MeshBasicMaterial({
    color: 0xff5500,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Bagian-bagian tubuh
  torsoCyl: THREE.Mesh;
  torsoOutCyl: THREE.Mesh;
  pelvisCap: THREE.Mesh;
  pelvisOutCap: THREE.Mesh;
  chestCap: THREE.Mesh;
  chestOutCap: THREE.Mesh;

  headGroup = new THREE.Group();
  headBall: THREE.Mesh;
  headOutline: THREE.Mesh;
  face: FaceView;

  contactShadow: THREE.Mesh;
  selectRing: THREE.Mesh;

  thigh: THREE.Mesh[] = [];
  shin: THREE.Mesh[] = [];
  ankleDrop: THREE.Mesh[] = [];
  foot: THREE.Mesh[] = [];
  upper: THREE.Mesh[] = [];
  fore: THREE.Mesh[] = [];

  knees: THREE.Mesh[] = [];
  ankles: THREE.Mesh[] = [];
  elbows: THREE.Mesh[] = [];
  heels: THREE.Mesh[] = [];
  toes: THREE.Mesh[] = [];
  hips: THREE.Mesh[] = [];
  shoulders: THREE.Mesh[] = [];
  /** kuk bahu ┐: ruas batang tinta + bola sambungan (per lengan) */
  yokeRods: THREE.Mesh[][] = [[], []];
  yokeBalls: THREE.Mesh[][] = [[], []];
  hands: THREE.Mesh[] = [];
  /** Revolver di tangan kanan (muncul saat penunggang membidik). */
  gunVisible = false;
  readonly gun: THREE.Group = (() => {
    const g = new THREE.Group();
    // Revolver single-action: laras panjang, silinder beralur, rangka, pelatuk + pelindung, gagang kayu melengkung.
    // Sumbu +Z = arah laras, +Y = atas; titik asal = genggaman (telapak tangan).
    const metal = new THREE.MeshStandardMaterial({ color: 0x3a3b40, metalness: 0.85, roughness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1d1d21, metalness: 0.6, roughness: 0.45 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.75 });
    const add = (m: THREE.Mesh, x: number, y: number, z: number, rx = 0) => {
      m.position.set(x, y, z);
      m.rotation.x = rx;
      g.add(m);
      return m;
    };
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.16, 12), metal), 0, 0.052, 0.13, Math.PI / 2); // laras
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 8), dark), 0, 0.036, 0.125, Math.PI / 2); // batang ejector
    add(new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.009, 0.006), dark), 0, 0.064, 0.205); // pejera depan
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.045, 6), metal), 0, 0.045, 0.03, Math.PI / 2); // silinder
    add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.07), dark), 0, 0.042, 0.0); // rangka
    add(new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.02, 0.012), dark), 0, 0.07, -0.03, -0.5); // hammer
    add(new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0025, 6, 12, Math.PI), dark), 0, 0.016, 0.01, 0).rotation.set(0, Math.PI / 2, Math.PI); // pelindung pelatuk
    add(new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.016, 0.004), dark), 0, 0.016, 0.006); // pelatuk
    add(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.075, 0.032), wood), 0, -0.006, -0.032, 0.32); // gagang
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 10), wood), 0, -0.04, -0.044, 0).rotation.z = Math.PI / 2; // ujung gagang
    g.visible = false;
    return g;
  })();
  private gunDir = new THREE.Vector3();
  private tmpV = new THREE.Vector3();
  /** Barang kecil di tangan kanan (apel, koin, sikat kuda). */
  heldProp: 'apple' | 'coin' | 'brush' | null = null;
  /** Koin dilempar-tangkap: tinggi lempar 0..1 & sudut putar (rad). */
  /** Lemparan koin: progres terbang 0..1 (−1 = koin diam di telapak) & nomor siklus lemparan (diisi stage tiap frame). */
  coinFlightS = -1;
  coinCycle = 0;
  /** Titik lepas koin (ruang grup) — direkam saat lemparan siklus ini dimulai; koin terbang lepas dari tangan. */
  private coinLaunch = new THREE.Vector3();
  private coinLaunchCycle = -1;
  private readonly propMeshes: Record<'apple' | 'coin' | 'brush', THREE.Object3D> = (() => {
    const apple = new THREE.Group();
    const skin = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.45 }));
    skin.scale.set(1, 0.92, 1);
    apple.add(skin);
    const bite = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf1e2b3, roughness: 0.8 }));
    bite.position.set(0.031, 0.008, 0.014);
    bite.scale.set(0.5, 1, 1);
    apple.add(bite);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.003, 0.018, 5), new THREE.MeshStandardMaterial({ color: 0x4a3320 }));
    stem.position.y = 0.044;
    apple.add(stem);
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.0045, 28),
      new THREE.MeshStandardMaterial({ color: 0xd6b25a, metalness: 0.85, roughness: 0.25 }),
    );
    const brush = new THREE.Group();
    brush.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.15), new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.7 })));
    const bristle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.025, 0.14), new THREE.MeshStandardMaterial({ color: 0x2b2520, roughness: 1 }));
    bristle.position.y = -0.026;
    brush.add(bristle);
    for (const o of [apple, coin, brush]) o.visible = false;
    return { apple, coin, brush };
  })();
  handOutlines: THREE.Mesh[] = [];

  private a = new THREE.Vector3();
  private waistAngle = 0;
  private waistRings: { mesh: THREE.Mesh; rest: THREE.BufferAttribute }[] = [];
  private alignPelvis(hips: THREE.Vector3[], chest: THREE.Quaternion) {
    const q = this.pelvisCap.quaternion.copy(chest);
    const axis = this.a.subVectors(hips[0], hips[1]).applyQuaternion(q.invert());
    q.copy(chest);
    const angle = Math.atan2(-axis.z, axis.x);
    this.pelvisCap.rotateY(angle);
    this.pelvisOutCap.quaternion.copy(q);
    // Match both elliptical rims to their caps. Twist in scaled coordinates
    // so the waist doesn't narrow or leave a seam on the ink outline.
    if (Math.abs(angle - this.waistAngle) < 0.002) return;
    this.waistAngle = angle;
    for (const { mesh, rest } of this.waistRings) {
      const pos = mesh.geometry.getAttribute('position');
      const ratio = mesh.scale.z / mesh.scale.x;
      for (let i = 0; i < rest.count; i++) {
        const turn = angle * smoothstep(0.4, -0.5, rest.getY(i));
        const c = Math.cos(turn), s = Math.sin(turn);
        const x = rest.getX(i), z = rest.getZ(i);
        pos.setX(i, c * x + s * z * ratio);
        pos.setZ(i, c * z - s * x / ratio);
      }
      pos.needsUpdate = true;
      if (mesh === this.torsoCyl) mesh.geometry.computeVertexNormals();
    }
  }
  private mid = new THREE.Vector3();

  constructor() {
    const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, castShadow = true, pickable = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = castShadow;
      m.receiveShadow = false;
      this.group.add(m);
      if (pickable) this.pickables.push(m);
      return m;
    };

    const inkRod = () => addMesh(this.unitCyl, this.inkMat, true, true);
    const inkJoint = (r: number) => {
      const m = addMesh(this.sph, this.inkMat, true, true);
      m.scale.setScalar(r);
      return m;
    };

    const outT = 0.018; // ketebalan garis tinta inverted-hull seragam

    // 1. BADAN TABUNG KAPSUL (Pill Torso + Inverted-Hull Ink Outline), tutup bahu agak pipih
    const rBot = DIM.torsoR;
    const rTop = DIM.torsoR;
    const torsoGeo = new THREE.CylinderGeometry(rTop, rBot, 1, 28, 5, false);
    const torsoOutGeo = new THREE.CylinderGeometry(rTop + outT, rBot + outT, 1, 28, 5, true);
    this.torsoCyl = addMesh(torsoGeo, this.torsoFillMat, true, true);
    this.torsoOutCyl = addMesh(torsoOutGeo, this.outlineMat, false, false);
    for (const mesh of [this.torsoCyl, this.torsoOutCyl]) {
      this.waistRings.push({ mesh, rest: mesh.geometry.getAttribute('position').clone() as THREE.BufferAttribute });
    }
    this.pelvisCap = addMesh(this.sph, this.torsoFillMat, true, true);
    this.pelvisCap.scale.set(rBot * DIM.torsoWidth, rBot, rBot * DIM.torsoDepth);
    this.pelvisOutCap = addMesh(this.sph, this.outlineMat, false, false);
    this.pelvisOutCap.scale.set(rBot * DIM.torsoWidth + outT, rBot + outT, rBot * DIM.torsoDepth + outT);
    this.chestCap = addMesh(this.sph, this.torsoFillMat, true, true);
    this.chestCap.scale.set(rTop * DIM.torsoWidth, rTop * DIM.shoulderCapY, rTop * DIM.torsoDepth);
    this.chestOutCap = addMesh(this.sph, this.outlineMat, false, false);
    this.chestOutCap.scale.set(rTop * DIM.torsoWidth + outT, rTop * DIM.shoulderCapY + outT, rTop * DIM.torsoDepth + outT);

    // 2. Kepala dengan kontur halus, kulit dan poni yang mengikuti bola.
    this.group.add(this.headGroup);
    const headGeo = new THREE.SphereGeometry(1, 64, 48, -Math.PI / 2);
    shapeHead(headGeo);
    const faceGradient = makeToonGradient(true);
    const headMat = new THREE.MeshToonMaterial({ map: makeHeadTexture(), gradientMap: faceGradient });
    this.headBall = new THREE.Mesh(headGeo, headMat);
    this.headBall.scale.setScalar(DIM.headR);
    this.headBall.castShadow = true;
    const headInk = new THREE.MeshBasicMaterial({ color: 0x432f3c, side: THREE.BackSide });
    this.headOutline = new THREE.Mesh(headGeo, headInk);
    this.headOutline.scale.setScalar(DIM.headR * 1.022);
    const hair = makeHair(DIM.headR, faceGradient);
    this.headGroup.add(this.headBall, this.headOutline, hair);
    this.pickables.push(this.headBall, hair);
    const earGeo = makeEarGeometry();
    const earMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: faceGradient });
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, earMat);
      ear.name = 'Ear';
      ear.scale.set(side * DIM.headR, DIM.headR, DIM.headR);
      ear.castShadow = true;
      this.headGroup.add(ear);
      this.pickables.push(ear);
    }

    // wajah prosedural (mata, alis, mulut) sebagai kulit tekstur di depan kepala
    this.face = new FaceView(DIM.headR, faceGradient);
    this.headGroup.add(this.face.mesh);

    // 3. BAYANGAN KONTAK BULAT DI TANAH & CINCIN SELEKSI DRAG
    this.contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.32, 32), this.shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.group.add(this.contactShadow);

    this.selectRing = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.375, 40), this.selectRingMat);
    this.selectRing.rotation.x = -Math.PI / 2;
    this.group.add(this.selectRing);

    // 4. TUNGKAI KAKI L & TANGAN BOLA BER-OUTLINE
    const R = DIM.limbR;
    const footR = R * 0.95;

    for (let i = 0; i < 2; i++) {
      this.thigh.push(inkRod());
      this.shin.push(inkRod());
      this.ankleDrop.push(inkRod());
      this.foot.push(inkRod());
      this.upper.push(inkRod());
      this.fore.push(inkRod());

      this.hips.push(inkJoint(R * 1.05));
      this.knees.push(inkJoint(R * 1.06));
      this.ankles.push(inkJoint(footR * 1.04));
      this.heels.push(inkJoint(footR));
      this.toes.push(inkJoint(footR * 1.02));

      this.shoulders.push(inkJoint(R * 0.95));
      const nY = rigYokeN();
      for (let k = 0; k < nY - 1; k++) this.yokeRods[i].push(inkRod());
      for (let k = 0; k < nY; k++) this.yokeBalls[i].push(inkJoint(R * 0.95));
      this.elbows.push(inkJoint(R * 1.02));

      // ukuran TAMPILAN tangan (lebih kecil dari radius fisika DIM.handR agar tidak terlihat seperti bola besar)
      const hand = addMesh(this.sph, this.bodyFillMat, true, true);
      hand.scale.setScalar(HAND_VIS_R);
      const handOut = addMesh(this.sph, this.outlineMat, false, false);
      handOut.scale.setScalar(HAND_VIS_R + 0.01);
      this.hands.push(hand);
      this.handOutlines.push(handOut);
    }
  }

  setShirtColor(hex: number | null) {
    this.customShirtHex = hex;
    if (hex !== null) this.torsoFillMat.color.setHex(hex);
  }

  setTheme(theme: SceneTheme) {
    if (theme === 'dark') {
      this.bodyFillMat.color.setHex(0xf8fafc);
      this.torsoFillMat.color.setHex(this.customShirtHex ?? 0x3b82f6);
      // Di panggung gelap, batang tungkai diberi abu-gelap kebiruan pekat dengan kontras lantai agar tetap terbaca tajam
      this.inkMat.color.setHex(0x0b0d12);
      this.outlineMat.color.setHex(0x090b10);
      this.shadowMat.opacity = 0.38;
    } else {
      this.bodyFillMat.color.setHex(0xffffff);
      this.torsoFillMat.color.setHex(this.customShirtHex ?? 0x2563eb);
      this.inkMat.color.setHex(INK_HEX);
      this.outlineMat.color.setHex(INK_HEX);
      this.shadowMat.opacity = 0.2;
    }
  }

  private setSeg(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, r: number, lenPad = 0) {
    this.a.subVectors(b, a);
    const len = this.a.length();
    this.mid.addVectors(a, b).multiplyScalar(0.5);
    m.position.copy(this.mid);
    if (len > 1e-6) {
      this.a.multiplyScalar(1 / len);
      m.quaternion.setFromUnitVectors(UP, this.a);
    }
    m.scale.set(r, Math.max(len + lenPad, 1e-4), r);
  }

  apply(loco: Locomotion, rig: Rig, interactionState: 'idle' | 'hover' | 'drag' = 'idle') {
    captureWorldPose(loco, rig, this.baseWP);
    this.baseFace = rig;
    this.baseRev++;
    const P = rig.pose;
    this.group.position.set(loco.x, 0, loco.z);
    this.group.rotation.y = loco.heading;

    const R = DIM.limbR;
    const footR = R * 0.95;

    // Torso kapsul + outline
    // badan gepeng depan-belakang: orientasi = rotasi badan (sumbu z lokal = arah depan), skala z = torsoDepth
    const tLen = DIM.torsoLen;
    const rT = DIM.torsoR;
    const oT = 0.018;
    this.mid.addVectors(P.pelvis, P.neckBase).multiplyScalar(0.5);
    for (const [m, pad, zs, xs] of [
      [this.torsoCyl, 0, DIM.torsoDepth, DIM.torsoWidth],
      [this.torsoOutCyl, 0.01, (rT * DIM.torsoDepth + oT) / (rT + oT), (rT * DIM.torsoWidth + oT) / (rT + oT)],
    ] as const) {
      m.position.copy(this.mid);
      m.quaternion.copy(P.torsoQ);
      m.scale.set(xs, tLen + pad, zs);
    }
    this.pelvisCap.position.copy(P.pelvis);
    this.pelvisOutCap.position.copy(P.pelvis);
    this.alignPelvis(P.hip, P.torsoQ);
    this.chestCap.position.copy(P.neckBase);
    this.chestOutCap.position.copy(P.neckBase);
    this.chestCap.quaternion.copy(P.torsoQ);
    this.chestOutCap.quaternion.copy(P.torsoQ);

    // Kepala + wajah (kedip, ekspresi & ucapan dihitung FaceRig di simulasi)
    this.headGroup.position.copy(P.headC);
    this.headGroup.quaternion.copy(P.headQ);
    this.face.draw(rig.face.p, rig.face.version);

    // Bayangan kontak di tanah (mengikuti posisi pelvis aktual & mengecil sesuai tinggi melayang di atas lantai)
    const airHeight = Math.max(0, P.pelvis.y - (loco.groundS.value + DIM.ankleH + DIM.L * 0.5));
    const airShrink = Math.max(0.32, 1 - Math.max(0, airHeight - 0.45) * 0.28);
    this.contactShadow.position.set(P.pelvis.x, loco.groundS.value + 0.006, P.pelvis.z);
    this.contactShadow.scale.setScalar(airShrink);
    this.shadowMat.opacity = Math.max(0.05, 0.22 * airShrink);

    this.selectRing.position.set(P.pelvis.x, loco.groundS.value + 0.012, P.pelvis.z);
    this.selectRingMat.opacity = interactionState === 'drag' ? 0.9 : interactionState === 'hover' ? 0.45 : 0;

    for (let i = 0; i < 2; i++) {
      const root = thighRoot(P.pelvis, P.torsoQ, P.hip[i], P.knee[i], this.hips[i].position);
      this.setSeg(this.thigh[i], root, P.knee[i], R * 1.05);
      this.setSeg(this.shin[i], P.knee[i], P.ankle[i], R);
      this.setSeg(this.ankleDrop[i], P.ankle[i], P.soleAnkle[i], footR);
      this.setSeg(this.foot[i], P.soleHeel[i], P.soleToe[i], footR);

      this.knees[i].position.copy(P.knee[i]);
      this.ankles[i].position.copy(P.ankle[i]);
      this.heels[i].position.copy(P.soleHeel[i]);
      this.toes[i].position.copy(P.soleToe[i]);

      const yk = P.yoke[i];
      for (let k = 0; k < yk.length - 1; k++) this.setSeg(this.yokeRods[i][k], yk[k], yk[k + 1], R * 0.95);
      for (let k = 0; k < yk.length; k++) this.yokeBalls[i][k].position.copy(yk[k]);
      const armStart = yk[yk.length - 1];
      this.setSeg(this.upper[i], armStart, P.elbow[i], R * 0.95);
      this.setSeg(this.fore[i], P.elbow[i], P.hand[i], R * 0.9);
      this.shoulders[i].position.copy(armStart);
      this.elbows[i].position.copy(P.elbow[i]);
      this.hands[i].position.copy(P.hand[i]);
      this.handOutlines[i].position.copy(P.hand[i]);
    }
    this.updateProps(P.hand[1], P.elbow[1]);
  }

  /** Barang di tangan kanan: posisi di telapak (ruang grup), koin dilempar, sikat searah lengan bawah. */
  private updateProps(hand: THREE.Vector3, elbow: THREE.Vector3) {
    for (const k of ['apple', 'coin', 'brush'] as const) {
      const m = this.propMeshes[k];
      const on = this.heldProp === k;
      m.visible = on;
      if (!on) continue;
      if (m.parent !== this.group) this.group.add(m);
      this.gunDir.subVectors(hand, elbow).normalize();
      // apel digenggam di atas kepalan (lebih besar dari tangan) — barang lain di telapak
      m.position.copy(hand).addScaledVector(this.gunDir, k === 'apple' ? 0.05 : 0.03);
      if (k === 'apple') {
        // saat digigit (kepalan dekat kepala): apel berada DI ANTARA kepalan & mulut agar terlihat dari depan
        const head = this.headGroup.position;
        const d = hand.distanceTo(head);
        if (d < 0.34) {
          this.tmpV.subVectors(head, hand).normalize();
          m.position.copy(hand).addScaledVector(this.tmpV, 0.055);
        }
      }
      if (k === 'coin') {
        // diam: rebah di atas telapak/kepalan. Terbang: lepas dari titik lempar, lintasan parabola (setara gravitasi,
        // puncak COIN_APEX) menuju telapak saat ini (ditangkap), berputar 3 putaran penuh → mendarat rata kembali.
        this.tmpV.copy(hand);
        this.tmpV.y += HAND_VIS_R + 0.006;
        if (this.coinFlightS < 0) {
          m.position.copy(this.tmpV);
          m.rotation.set(0, 0, 0);
        } else {
          if (this.coinLaunchCycle !== this.coinCycle) {
            this.coinLaunch.copy(this.tmpV);
            this.coinLaunchCycle = this.coinCycle;
          }
          const sF = this.coinFlightS;
          m.position.lerpVectors(this.coinLaunch, this.tmpV, sF);
          m.position.y += COIN_APEX * 4 * sF * (1 - sF);
          // 3 putaran (±108°/frame di 24 fps): putaran terbaca jelas — 5 putaran = ±180°/frame → tampak berkedip (stroboskop)
          m.rotation.set(sF * Math.PI * 2 * 3, 0, 0);
        }
      } else if (k === 'brush') {
        const gx = new THREE.Vector3(0, 1, 0).cross(this.gunDir);
        if (gx.lengthSq() < 1e-6) gx.set(1, 0, 0);
        gx.normalize();
        const gy = new THREE.Vector3().crossVectors(this.gunDir, gx).normalize();
        m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(gx, gy, this.gunDir));
      }
    }
  }

  /**
   * Render langsung dari `WorldPose` ter-interpolasi (`alpha = acc / FIXED_DT` di antara dua tick 120Hz)
   * tanpa memutasi state simulasi `loco` / `rig` sedikit pun → 100% bebas judder di layar 60Hz/75Hz/144Hz/165Hz!
   */
  applyWorldPose(
    wp: WorldPose,
    rig: Pick<Rig, 'face'>,
    interactionState: 'idle' | 'hover' | 'drag' = 'idle',
    /** true = gambar ulang hasil animasi user (pose dasar tidak ditimpa) */
    animOverlay = false
  ) {
    if (!animOverlay) {
      if (wp !== this.baseWP) copyWorldPose(this.baseWP, wp);
      this.baseFace = rig;
      this.baseRev++;
    }
    // Pose dunia ditulis dalam koordinat dunia ke anak-anak grup. Bila grup diskala (tinggi badan per karakter, mis. 1.04),
    // pusat skala harus di pelvis — bukan titik asal dunia — agar tubuh tidak bergeser sejauh (skala−1)×jarak ke origin
    // (bug penunggang terlepas beberapa meter dari pelana / ragdoll melayang jauh dari titik jatuh).
    const s = this.group.scale.x;
    this.group.position.set(wp.pelvis.x * (1 - s), wp.pelvis.y * (1 - s), wp.pelvis.z * (1 - s));
    this.group.rotation.y = 0;

    const R = DIM.limbR;
    const footR = R * 0.95;
    const tLen = DIM.torsoLen;
    const rT = DIM.torsoR;
    const oT = 0.018;

    this.mid.addVectors(wp.pelvis, wp.neckBase).multiplyScalar(0.5);
    for (const [m, pad, zs, xs] of [
      [this.torsoCyl, 0, DIM.torsoDepth, DIM.torsoWidth],
      [this.torsoOutCyl, 0.01, (rT * DIM.torsoDepth + oT) / (rT + oT), (rT * DIM.torsoWidth + oT) / (rT + oT)],
    ] as const) {
      m.position.copy(this.mid);
      m.quaternion.copy(wp.torsoQ);
      m.scale.set(xs, tLen + pad, zs);
    }
    this.pelvisCap.position.copy(wp.pelvis);
    this.pelvisOutCap.position.copy(wp.pelvis);
    this.alignPelvis(wp.hip, wp.torsoQ);
    this.chestCap.position.copy(wp.neckBase);
    this.chestOutCap.position.copy(wp.neckBase);
    this.chestCap.quaternion.copy(wp.torsoQ);
    this.chestOutCap.quaternion.copy(wp.torsoQ);

    this.headGroup.position.copy(wp.headC);
    this.headGroup.quaternion.copy(wp.headQ);
    this.face.draw(rig.face.p, rig.face.version);

    const airHeight = Math.max(0, wp.pelvis.y - (wp.groundY + DIM.ankleH + DIM.L * 0.5));
    const airShrink = Math.max(0.32, 1 - Math.max(0, airHeight - 0.45) * 0.28);
    this.contactShadow.position.set(wp.pelvis.x, wp.groundY + 0.006, wp.pelvis.z);
    this.contactShadow.scale.setScalar(airShrink);
    this.shadowMat.opacity = Math.max(0.05, 0.22 * airShrink);

    this.selectRing.position.set(wp.pelvis.x, wp.groundY + 0.012, wp.pelvis.z);
    this.selectRingMat.opacity = interactionState === 'drag' ? 0.9 : interactionState === 'hover' ? 0.45 : 0;

    for (let i = 0; i < 2; i++) {
      const root = thighRoot(wp.pelvis, wp.torsoQ, wp.hip[i], wp.knee[i], this.hips[i].position);
      this.setSeg(this.thigh[i], root, wp.knee[i], R * 1.05);
      this.setSeg(this.shin[i], wp.knee[i], wp.ankle[i], R);
      this.setSeg(this.ankleDrop[i], wp.ankle[i], wp.soleAnkle[i], footR);
      this.setSeg(this.foot[i], wp.soleHeel[i], wp.soleToe[i], footR);

      this.knees[i].position.copy(wp.knee[i]);
      this.ankles[i].position.copy(wp.ankle[i]);
      this.heels[i].position.copy(wp.soleHeel[i]);
      this.toes[i].position.copy(wp.soleToe[i]);

      const yk = wp.yoke[i];
      for (let k = 0; k < yk.length - 1; k++) this.setSeg(this.yokeRods[i][k], yk[k], yk[k + 1], R * 0.95);
      for (let k = 0; k < yk.length; k++) this.yokeBalls[i][k].position.copy(yk[k]);
      const armStart = yk[yk.length - 1];
      this.setSeg(this.upper[i], armStart, wp.elbow[i], R * 0.95);
      this.setSeg(this.fore[i], wp.elbow[i], wp.hand[i], R * 0.9);
      this.shoulders[i].position.copy(armStart);
      this.elbows[i].position.copy(wp.elbow[i]);
      this.hands[i].position.copy(wp.hand[i]);
      this.handOutlines[i].position.copy(wp.hand[i]);
    }
    this.gun.visible = this.gunVisible;
    if (this.gunVisible) {
      if (this.gun.parent !== this.group) this.group.add(this.gun);
      this.gun.position.copy(wp.hand[1]);
      // Laras searah lengan bawah (lengan lurus saat membidik); gagang tegak ke bawah (tanpa roll miring).
      this.gunDir.subVectors(wp.hand[1], wp.elbow[1]).normalize();
      const gx = new THREE.Vector3(0, 1, 0).cross(this.gunDir);
      if (gx.lengthSq() < 1e-6) gx.set(1, 0, 0);
      gx.normalize();
      const gy = new THREE.Vector3().crossVectors(this.gunDir, gx).normalize();
      this.gun.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(gx, gy, this.gunDir));
    }
    this.updateProps(wp.hand[1], wp.elbow[1]);
  }
}
