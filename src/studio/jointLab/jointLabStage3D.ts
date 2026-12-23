/**
 * jointLabStage3D.ts — Indikator Anatomi & Biomekanika 3D Viewport untuk `Motion Review Lab`:
 *   1. 15 Titik Sendi Berwarna (`Pelvis`, `Chest`, `Head`, `Hip L/R`, `Knee L/R`, `Ankle L/R`,
 *      `Heel L/R`, `Toe L/R`, `Shoulder L/R`, `Elbow L/R`, `Hand L/R`).
 *   2. 8 Panah Arah & Orientasi Sendi (`Velocity/Heading Pelvis`, `Spine Lean/Bank`,
 *      `Arah Tekuk Lutut L/R`, `Arah Tekuk Siku L/R`, `Sudut Telapak Kaki L/R`).
 *   3. Cincin Tumpuan Kaki (`Stance` menyala tegas di tanah/anak tangga) + Target Pendaratan Ayunan (`Swing Land`).
 *   4. 5 Garis Jejak Ayunan (`Pelvis`, `Ankle L/R`, `Hand L/R`) untuk mengecek sinkronisasi tangan vs kaki berlawanan.
 *   5. Kamera Tracking Otomatis (`Samping Kanan`, `Samping Kiri`, `3/4 Depan`, `3/4 Belakang`, atau `Bebas Spectator`).
 */
import * as THREE from 'three';
import { DIM } from '../../sim/dims';
import type { Engine } from '../../sim/engine';
import type { WorldPose } from '../../sim/worldPose';
import type { JointLabStore } from './jointLabCases';

const UP = new THREE.Vector3(0, 1, 0);

interface ArrowNode {
  group: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}

function makeDot(sphGeo: THREE.BufferGeometry, ringGeo: THREE.BufferGeometry, hex: number, radius: number): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    sphGeo,
    new THREE.MeshBasicMaterial({
      color: hex,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.96,
    })
  );
  core.scale.setScalar(radius);
  core.renderOrder = 1002;

  const rim = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      color: 0x090b10,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    })
  );
  rim.scale.setScalar(radius * 1.28);
  rim.renderOrder = 1001;

  g.add(rim, core);
  return g;
}

function makeVectorArrow(cylGeo: THREE.BufferGeometry, coneGeo: THREE.BufferGeometry, hex: number): ArrowNode {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: hex,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.92,
  });
  const shaft = new THREE.Mesh(cylGeo, mat);
  shaft.renderOrder = 1004;
  const head = new THREE.Mesh(coneGeo, mat);
  head.renderOrder = 1004;
  group.add(shaft, head);
  return { group, shaft, head };
}

function setArrowFromDir(node: ArrowNode, origin: THREE.Vector3, dir: THREE.Vector3, length: number, thickness = 0.008) {
  if (length < 0.015 || dir.lengthSq() < 1e-6) {
    node.group.visible = false;
    return;
  }
  node.group.visible = true;
  node.group.position.copy(origin);
  const dNorm = dir.clone().normalize();
  node.group.quaternion.setFromUnitVectors(UP, dNorm);
  const headLen = Math.min(0.065, length * 0.34);
  const shaftLen = Math.max(0.005, length - headLen);
  node.shaft.position.set(0, shaftLen * 0.5, 0);
  node.shaft.scale.set(thickness, shaftLen, thickness);
  node.head.position.set(0, shaftLen + headLen * 0.5, 0);
  node.head.scale.set(thickness * 3.1, headLen, thickness * 3.1);
}

export class JointLabStage3D {
  readonly rootGroup = new THREE.Group();

  private dotsGroup = new THREE.Group();
  private arrowsGroup = new THREE.Group();
  private trailsGroup = new THREE.Group();
  private targetsGroup = new THREE.Group();

  // 15 Titik Sendi
  private dotPelvis: THREE.Group;
  private dotChest: THREE.Group;
  private dotHead: THREE.Group;
  private dotHip: [THREE.Group, THREE.Group];
  private dotKnee: [THREE.Group, THREE.Group];
  private dotAnkle: [THREE.Group, THREE.Group];
  private dotHeel: [THREE.Group, THREE.Group];
  private dotToe: [THREE.Group, THREE.Group];
  private dotShoulder: [THREE.Group, THREE.Group];
  private dotElbow: [THREE.Group, THREE.Group];
  private dotHand: [THREE.Group, THREE.Group];
  private allDots: THREE.Group[] = [];

  // 8 Panah Arah & Vektor
  private arrVelocity: ArrowNode;
  private arrSpine: ArrowNode;
  private arrKnee: [ArrowNode, ArrowNode];
  private arrElbow: [ArrowNode, ArrowNode];
  private arrFoot: [ArrowNode, ArrowNode];

  // Cincin kontak stance & target pendaratan swing
  private stanceRing: [THREE.Mesh, THREE.Mesh];
  private landRing: [THREE.Mesh, THREE.Mesh];

  // 5 Garis Trail
  private trailPelvis: THREE.Line;
  private trailAnkleL: THREE.Line;
  private trailAnkleR: THREE.Line;
  private trailHandL: THREE.Line;
  private trailHandR: THREE.Line;

  private tmpA = new THREE.Vector3();
  private tmpB = new THREE.Vector3();
  private tmpDir = new THREE.Vector3();

  constructor(
    readonly engine: Engine,
    readonly store: JointLabStore
  ) {
    this.rootGroup.name = 'MotionReviewIndicators3D';
    this.rootGroup.visible = false;
    engine.scene.add(this.rootGroup);
    this.rootGroup.add(this.trailsGroup, this.targetsGroup, this.arrowsGroup, this.dotsGroup);

    const sphGeo = new THREE.SphereGeometry(1, 16, 12);
    const ringGeo = new THREE.RingGeometry(0.78, 1.05, 20);
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
    const coneGeo = new THREE.ConeGeometry(1, 1, 12);

    const regDot = (hex: number, r: number) => {
      const d = makeDot(sphGeo, ringGeo, hex, r);
      this.dotsGroup.add(d);
      this.allDots.push(d);
      return d;
    };

    // Badan & Kepala
    this.dotPelvis = regDot(0xf59e0b, 0.036);
    this.dotChest = regDot(0x38bdf8, 0.032);
    this.dotHead = regDot(0xfacc15, 0.03);

    // Kaki Kiri (Emerald #10B981) & Kaki Kanan (Rose #F43F5E)
    this.dotHip = [regDot(0x10b981, 0.026), regDot(0xf43f5e, 0.026)];
    this.dotKnee = [regDot(0x34d399, 0.031), regDot(0xfb7185, 0.031)];
    this.dotAnkle = [regDot(0x10b981, 0.028), regDot(0xf43f5e, 0.028)];
    this.dotHeel = [regDot(0x059669, 0.021), regDot(0xe11d48, 0.021)];
    this.dotToe = [regDot(0x6ee7b7, 0.023), regDot(0xfda4af, 0.023)];

    // Lengan Kiri (Blue #60A5FA) & Lengan Kanan (Violet #C084FC)
    this.dotShoulder = [regDot(0x60a5fa, 0.025), regDot(0xc084fc, 0.025)];
    this.dotElbow = [regDot(0x93c5fd, 0.028), regDot(0xd8b4fe, 0.028)];
    this.dotHand = [regDot(0x3b82f6, 0.031), regDot(0xa855f7, 0.031)];

    // Panah Arah & Vektor
    this.arrVelocity = makeVectorArrow(cylGeo, coneGeo, 0xf59e0b);
    this.arrSpine = makeVectorArrow(cylGeo, coneGeo, 0x38bdf8);
    this.arrKnee = [
      makeVectorArrow(cylGeo, coneGeo, 0x34d399),
      makeVectorArrow(cylGeo, coneGeo, 0xfb7185),
    ];
    this.arrElbow = [
      makeVectorArrow(cylGeo, coneGeo, 0x60a5fa),
      makeVectorArrow(cylGeo, coneGeo, 0xc084fc),
    ];
    this.arrFoot = [
      makeVectorArrow(cylGeo, coneGeo, 0x6ee7b7),
      makeVectorArrow(cylGeo, coneGeo, 0xfda4af),
    ];
    this.arrowsGroup.add(
      this.arrVelocity.group,
      this.arrSpine.group,
      this.arrKnee[0].group,
      this.arrKnee[1].group,
      this.arrElbow[0].group,
      this.arrElbow[1].group,
      this.arrFoot[0].group,
      this.arrFoot[1].group
    );

    // Cincin Tumpuan Stance & Target Pijakan
    const flatRingGeo = new THREE.RingGeometry(0.09, 0.13, 28);
    flatRingGeo.rotateX(-Math.PI / 2);
    const targetRingGeo = new THREE.RingGeometry(0.05, 0.075, 20);
    targetRingGeo.rotateX(-Math.PI / 2);

    this.stanceRing = [
      new THREE.Mesh(
        flatRingGeo,
        new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })
      ),
      new THREE.Mesh(
        flatRingGeo,
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })
      ),
    ];
    this.landRing = [
      new THREE.Mesh(
        targetRingGeo,
        new THREE.MeshBasicMaterial({ color: 0x6ee7b7, side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false })
      ),
      new THREE.Mesh(
        targetRingGeo,
        new THREE.MeshBasicMaterial({ color: 0xfda4af, side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false })
      ),
    ];
    this.targetsGroup.add(this.stanceRing[0], this.stanceRing[1], this.landRing[0], this.landRing[1]);

    // 5 Garis Jejak Ayunan (Motion Trails)
    const mkTrail = (hex: number, opacity = 0.8) =>
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
        new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity })
      );
    this.trailPelvis = mkTrail(0xf59e0b, 0.65);
    this.trailAnkleL = mkTrail(0x10b981, 0.9);
    this.trailAnkleR = mkTrail(0xf43f5e, 0.9);
    this.trailHandL = mkTrail(0x60a5fa, 0.85);
    this.trailHandR = mkTrail(0xc084fc, 0.85);
    this.trailsGroup.add(this.trailPelvis, this.trailAnkleL, this.trailAnkleR, this.trailHandL, this.trailHandR);
  }

  setVisible(vis: boolean) {
    this.rootGroup.visible = vis;
    if (!vis) {
      this.engine.horseView.group.visible = false;
    }
  }

  private updateTrailLine(line: THREE.Line, pts: THREE.Vector3[]) {
    if (pts.length < 2) {
      line.visible = false;
      return;
    }
    line.visible = true;
    line.geometry.dispose();
    line.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  }

  private computeJointBendNormal(root: THREE.Vector3, mid: THREE.Vector3, end: THREE.Vector3, fallbackFwd: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    this.tmpA.subVectors(end, root);
    const len = this.tmpA.length();
    if (len < 1e-4) return out.copy(fallbackFwd);
    this.tmpA.multiplyScalar(1 / len);
    this.tmpB.subVectors(mid, root);
    this.tmpB.addScaledVector(this.tmpA, -this.tmpB.dot(this.tmpA));
    if (this.tmpB.lengthSq() < 1e-5) return out.copy(fallbackFwd);
    return out.copy(this.tmpB).normalize();
  }

  /** Posisikan kamera sesuai mode `sideRight` / `sideLeft` / `front34` / `back34` mengikuti karakter/kuda secara mulus! */
  applyTrackingCamera(wp: WorldPose, headingRad: number) {
    const mode = this.store.cameraMode;
    if (mode === 'free') return;

    const spec = this.store.currentSpec;
    const hasHorse = !!spec.horse;
    const focusHorse = !!spec.horse?.focusHorseOnly;
    const dist = hasHorse ? Math.max(this.store.cameraDist, 2.8) : this.store.cameraDist;
    let angleOffset = Math.PI * 0.5;
    let heightOffset = 0.25;
    switch (mode) {
      case 'sideRight':
        angleOffset = -Math.PI * 0.5;
        heightOffset = hasHorse ? 0.24 : 0.18;
        break;
      case 'sideLeft':
        angleOffset = Math.PI * 0.5;
        heightOffset = hasHorse ? 0.24 : 0.18;
        break;
      case 'front34':
        angleOffset = 0.68;
        heightOffset = hasHorse ? 0.42 : 0.38;
        break;
      case 'back34':
        angleOffset = Math.PI - 0.68;
        heightOffset = hasHorse ? 0.52 : 0.48;
        break;
    }

    // Pada case kuda, kunci azimut kamera ke heading kuda agar kamera tidak berputar liar saat badan koboi berputar naik/turun!
    const refHeading = hasHorse ? this.store.horseLoco.heading : headingRad;
    const camAngle = refHeading + angleOffset;
    const targetX = focusHorse ? this.engine.horseView.group.position.x : wp.pelvis.x;
    const targetZ = focusHorse ? this.engine.horseView.group.position.z : wp.pelvis.z;
    const lookY = focusHorse
      ? this.engine.horseView.group.position.y + 0.88
      : wp.pelvis.y + (hasHorse ? -0.04 : 0.06);

    const eye: [number, number, number] = [
      targetX + Math.sin(camAngle) * dist,
      lookY + heightOffset,
      targetZ + Math.cos(camAngle) * dist,
    ];
    const look: [number, number, number] = [targetX, lookY, targetZ];
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    this.engine.settings.follow = false;
    this.engine.cam.placeSpectator(eye, look);
  }

  focusCameraOnCharacterNow() {
    const wp = this.store.renderPose;
    const hasHorse = !!this.store.currentSpec.horse;
    const hRad = hasHorse ? this.store.horseLoco.heading : this.store.loco.heading;
    const camAngle = hRad - Math.PI * 0.42;
    const d = hasHorse ? Math.max(this.store.cameraDist, 3.2) : this.store.cameraDist;
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    this.engine.settings.follow = false;
    this.engine.cam.placeSpectator(
      [wp.pelvis.x + Math.sin(camAngle) * d, wp.pelvis.y + 0.25, wp.pelvis.z + Math.cos(camAngle) * d],
      [wp.pelvis.x, wp.pelvis.y + 0.05, wp.pelvis.z]
    );
  }

  update(now: number, showOverlays: boolean) {
    this.store.tick(now, this.engine.terrain);

    const wp = this.store.renderPose;
    const loco = this.store.loco;
    const rig = this.store.rig;
    const hasHorse = !!this.store.currentSpec.horse;

    // 0. Render Kuda (bila case melibatkan kuda) menggunakan interpolasi sub-tick `subTickAlpha` (100% mulus di 0.05x–0.2x slow-mo!)
    this.engine.horseView.group.visible = hasHorse;
    if (hasHorse) {
      this.engine.horseView.setTheme(this.engine.settings.theme);
      this.store.horseLoco.applyToModel(this.engine.horseView, this.store.subTickAlpha);
    }

    // 1. Render Karakter Utama menggunakan WorldPose ter-interpolasi (100% mulus di 0.1x slow-mo!)
    this.engine.view.group.visible = true;
    this.engine.view.setTheme(this.engine.settings.theme);
    this.engine.view.applyWorldPose(wp, rig, 'idle');

    // Jika user menggerakkan WASD saat di mode kamera terkunci, otomatis lepas ke mode Free Spectator
    const fly = this.engine.cam.flyInput;
    if (this.store.cameraMode !== 'free' && (fly.f !== 0 || fly.r !== 0 || fly.u !== 0)) {
      this.store.setCameraMode('free');
    }
    this.applyTrackingCamera(wp, loco.heading);

    this.rootGroup.visible = showOverlays;
    if (!showOverlays) return;

    const flags = this.store.indicators;
    const camQuat = this.engine.cam.camera.quaternion;

    // 2. Titik Sendi (15 Joint Dots)
    this.dotsGroup.visible = flags.showJointDots;
    if (flags.showJointDots) {
      this.dotPelvis.position.copy(wp.pelvis);
      this.dotChest.position.copy(wp.neckBase);
      this.dotHead.position.copy(wp.headC);

      for (let i = 0; i < 2; i++) {
        this.dotHip[i].position.copy(this.engine.view.hips[i].position);
        this.dotKnee[i].position.copy(wp.knee[i]);
        this.dotAnkle[i].position.copy(wp.ankle[i]);
        this.dotHeel[i].position.copy(wp.soleHeel[i]);
        this.dotToe[i].position.copy(wp.soleToe[i]);
        this.dotShoulder[i].position.copy(wp.shoulder[i]);
        this.dotElbow[i].position.copy(wp.elbow[i]);
        this.dotHand[i].position.copy(wp.hand[i]);
      }

      for (const d of this.allDots) {
        d.children[0].quaternion.copy(camQuat);
      }
    }

    // 3. Panah Arah & Vektor Sendi
    this.arrowsGroup.visible = flags.showDirectionArrows;
    if (flags.showDirectionArrows) {
      const hRad = loco.heading;
      const fwd = new THREE.Vector3(Math.sin(hRad), 0, Math.cos(hRad));

      // Panah Arah Gerak / Heading dari Pelvis
      const speed = Math.hypot(loco.vx, loco.vz);
      if (speed > 0.08) {
        this.tmpDir.set(loco.vx, 0, loco.vz).normalize();
      } else {
        this.tmpDir.copy(fwd);
      }
      setArrowFromDir(this.arrVelocity, wp.pelvis, this.tmpDir, 0.22 + Math.min(0.32, speed * 0.055), 0.009);

      // Panah Sumbu Punggung (Condong Maju + Banking Samping) dari Chest
      this.tmpDir.set(0, 1, 0).applyQuaternion(wp.torsoQ);
      setArrowFromDir(this.arrSpine, wp.neckBase, this.tmpDir, 0.24, 0.008);

      // Panah Arah Tekuk Lutut Kiri & Kanan
      for (let i = 0; i < 2; i++) {
        this.computeJointBendNormal(wp.hip[i], wp.knee[i], wp.ankle[i], fwd, this.tmpDir);
        setArrowFromDir(this.arrKnee[i], wp.knee[i], this.tmpDir, 0.19, 0.0075);

        // Panah Arah Tekuk Siku Kiri & Kanan
        const backDir = fwd.clone().negate();
        this.computeJointBendNormal(wp.shoulder[i], wp.elbow[i], wp.hand[i], backDir, this.tmpDir);
        setArrowFromDir(this.arrElbow[i], wp.elbow[i], this.tmpDir, 0.16, 0.007);

        // Panah Sudut Telapak Kaki (Heel -> Toe)
        this.tmpDir.subVectors(wp.soleToe[i], wp.soleHeel[i]);
        setArrowFromDir(this.arrFoot[i], wp.soleHeel[i], this.tmpDir, 0.22, 0.0065);
      }
    }

    // 4. Cincin Tumpuan Kaki (Stance) & Target Pendaratan Ayunan (Swing Land)
    this.targetsGroup.visible = flags.showFootTargets;
    if (flags.showFootTargets) {
      for (let i = 0; i < 2; i++) {
        const leg = loco.legs[i];
        const isStance = leg.mode === 'stance' && this.store.actions.state === 'grounded';
        this.stanceRing[i].visible = isStance;
        if (isStance) {
          this.stanceRing[i].position.set(wp.ankle[i].x, wp.soleAnkle[i].y - DIM.limbR * 0.8 + 0.008, wp.ankle[i].z);
        }
        const isSwing = leg.mode === 'swing' && this.store.actions.state === 'grounded';
        this.landRing[i].visible = isSwing;
        if (isSwing) {
          this.landRing[i].position.set(leg.land.x, leg.land.y - DIM.ankleH + 0.012, leg.land.z);
        }
      }
    }

    // 5. Jejak Ayunan Tangan & Kaki (Motion Trails)
    this.trailsGroup.visible = flags.showMotionTrails;
    if (flags.showMotionTrails) {
      const hist = this.store.trailHistory;
      this.updateTrailLine(this.trailPelvis, hist.map((h) => h.pelvis));
      this.updateTrailLine(this.trailAnkleL, hist.map((h) => h.lAnkle));
      this.updateTrailLine(this.trailAnkleR, hist.map((h) => h.rAnkle));
      this.updateTrailLine(this.trailHandL, hist.map((h) => h.lHand));
      this.updateTrailLine(this.trailHandR, hist.map((h) => h.rHand));
    }
  }

  onWheel(delta: number): boolean {
    if (this.store.cameraMode !== 'free') {
      this.store.setCameraDist(this.store.cameraDist + delta * 0.0028);
      return true;
    }
    return false;
  }

  dispose() {
    this.engine.scene.remove(this.rootGroup);
  }
}
