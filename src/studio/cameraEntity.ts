/**
 * cameraEntity.ts — Objek Kamera Wireframe 3D Otentik Blender (`BKE_camera_view_frame` exact geometry)
 *                   + 3D XYZ Translate Gizmo dengan Matematika Ray-to-Axis Closest-Point Presisi Tinggi.
 *
 * Geometri Kamera Blender Asli:
 *   • TANPA kotak tebal / silinder raksasa! Murni 5 titik piramida wireframe ramping (`drawSize = 0.50m`)
 *     + titik origin optik + segitiga arah atas (`Up Triangle`) sebidang dengan bingkai depan sensor.
 *   • Kedalaman piramida proporsional terhadap Focal Length: `d = drawSize * (focalMm / 36)` sehingga
 *     perubahan lensa wide (18mm) vs tele (85mm) terlihat akurat tanpa membuat ukuran kamera membengkak!
 */
import * as THREE from 'three';
import type { AspectKey } from '../sim/engine';
import type { ActorLocator, EvaluatedCameraPose } from './cameraEval';
import { evaluateSingleCamera } from './cameraEval';
import type { RigmoCamera } from './rigmoFormat';
import type { V3 } from './scene';
import { filmCameraClip } from '../sim/filmAnimators';

export type CameraGizmoMode = 'select' | 'moveEye' | 'moveTarget';
export type GizmoAxis = 'x' | 'y' | 'z' | 'free';

/** Lebar tampilan standar bingkai kamera di 3D Viewport (0.50 meter — proporsional dengan tinggi karakter 1.7m, persis Blender!). */
const BLENDER_CAM_DRAWSIZE = 0.50;
const UP_WORLD = new THREE.Vector3(0, 1, 0);

// Warna sumbu standar Blender 4.x (#FF3352 Merah X, #8BDC00 Hijau Y, #2890FF Biru Z)
const COL_AXIS_X = 0xff3352;
const COL_AXIS_Y = 0x8bdc00;
const COL_AXIS_Z = 0x2890ff;
const COL_BLENDER_ACTIVE = 0xffaf29;
const COL_BLENDER_SELECTED = 0xff8819;

interface CamVisualNode {
  id: string;
  root: THREE.Group;
  rigGroup: THREE.Group;
  frustumLine: THREE.LineSegments;
  upTriFill: THREE.Mesh;
  upTriWire: THREE.LineLoop;
  originDot: THREE.Mesh;
  hitProxy: THREE.Mesh;
  focusTickLine: THREE.Line;
  targetCross: THREE.Group;
  motionPath: THREE.Line;
  keyDotsGroup: THREE.Group;
  pickables: THREE.Object3D[];
}

function makeBlenderGizmoAxis(axis: 'x' | 'y' | 'z', colorHex: number): { group: THREE.Group; pickMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.95,
  });
  const len = 0.78;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, len, 10), mat);
  shaft.position.y = len / 2 + 0.08;
  shaft.renderOrder = 999;

  const head = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.17, 14), mat);
  head.position.y = len + 0.14;
  head.renderOrder = 999;

  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const pickMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, len + 0.26, 8), hitMat);
  pickMesh.position.y = (len + 0.22) / 2;
  pickMesh.userData.gizmoAxis = axis;

  g.add(shaft, head, pickMesh);
  if (axis === 'x') g.rotation.z = -Math.PI / 2;
  if (axis === 'z') g.rotation.x = Math.PI / 2;
  return { group: g, pickMesh };
}

/**
 * Titik terdekat sepanjang garis sumbu dunia `(origin, axisDir)` terhadap sinar mouse `ray`.
 * Menghasilkan geseran sumbu 3D yang 100% stabil dari sudut pandang mana pun (tidak melompat saat sumbu miring!).
 */
export function projectRayOntoAxisLine(
  ray: THREE.Ray,
  axisOrigin: THREE.Vector3,
  axisDir: THREE.Vector3
): number {
  const w0 = new THREE.Vector3().subVectors(axisOrigin, ray.origin);
  const b = axisDir.dot(ray.direction);
  const d = axisDir.dot(w0);
  const e = ray.direction.dot(w0);
  const denom = 1 - b * b;
  if (Math.abs(denom) < 1e-5) return -d;
  return (b * e - d) / denom;
}

export class SceneCameraManager3D {
  readonly helperGroup = new THREE.Group();
  readonly activePersp = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 850);
  readonly activeOrtho = new THREE.OrthographicCamera(-8, 8, 4.5, -4.5, 0.1, 850);

  private nodes = new Map<string, CamVisualNode>();
  private gizmoGroup = new THREE.Group();
  private gizmoPickables: THREE.Object3D[] = [];
  private tmpMat = new THREE.Matrix4();
  private tmpEye = new THREE.Vector3();
  private tmpTgt = new THREE.Vector3();
  private tmpFwd = new THREE.Vector3();
  private tmpUp = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();
  private lastPathSig = new Map<string, string>();

  constructor(scene: THREE.Scene) {
    this.helperGroup.name = 'RigmoCameraHelpers';
    scene.add(this.helperGroup);
    this.buildTransformGizmo();
  }

  private buildTransformGizmo() {
    this.gizmoGroup.visible = false;
    const axX = makeBlenderGizmoAxis('x', COL_AXIS_X);
    const axY = makeBlenderGizmoAxis('y', COL_AXIS_Y);
    const axZ = makeBlenderGizmoAxis('z', COL_AXIS_Z);

    // Cincin putih di pusat gizmo persis lingkaran Free-Move di Blender!
    const centerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.085, 0.11, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        opacity: 0.9,
      })
    );
    centerRing.name = 'CenterBillboardRing';
    centerRing.renderOrder = 1000;

    const centerHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 10, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    centerHit.userData.gizmoAxis = 'free';

    this.gizmoGroup.add(axX.group, axY.group, axZ.group, centerRing, centerHit);
    this.gizmoPickables = [centerHit, axX.pickMesh, axY.pickMesh, axZ.pickMesh];
    this.helperGroup.add(this.gizmoGroup);
  }

  private ensureNode(cam: RigmoCamera): CamVisualNode {
    const existing = this.nodes.get(cam.id);
    if (existing) return existing;

    const root = new THREE.Group();
    const rigGroup = new THREE.Group();
    root.add(rigGroup);

    // 1. Titik Origin Kamera (Nodal Point Blender)
    const originDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 10, 10),
      new THREE.MeshBasicMaterial({ color: COL_BLENDER_ACTIVE })
    );

    // 2. Piramida Wireframe 5-Titik Asli Blender (8 segmen garis: 4 rusuk dari (0,0,0) + 4 sisi bingkai sensor)
    const frustumGeo = new THREE.BufferGeometry();
    frustumGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
    const frustumLine = new THREE.LineSegments(
      frustumGeo,
      new THREE.LineBasicMaterial({ color: 0x181818, transparent: true, opacity: 0.95 })
    );

    // 3. Segitiga Penanda Arah Atas (`Up Triangle` Blender — rata sebidang di atas tepi atas bingkai)
    const triGeo = new THREE.BufferGeometry();
    triGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    const upTriFill = new THREE.Mesh(
      triGeo,
      new THREE.MeshBasicMaterial({
        color: COL_BLENDER_ACTIVE,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
      })
    );
    const upTriWire = new THREE.LineLoop(
      triGeo,
      new THREE.LineBasicMaterial({ color: 0x181818 })
    );

    // 4. Mesh klik tak-terlihat seukuran piramida agar kamera wireframe tetap gampang diklik di 3D Viewport!
    const hitGeo = new THREE.ConeGeometry(0.26, 0.52, 4);
    hitGeo.rotateY(Math.PI / 4);
    hitGeo.rotateX(Math.PI / 2);
    hitGeo.translate(0, 0, -0.26);
    const hitProxy = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
    hitProxy.userData.cameraId = cam.id;

    rigGroup.add(originDot, frustumLine, upTriFill, upTriWire, hitProxy);

    // 5. Garis bantu tipis menuju titik bidik (HANYA tampil saat kamera sedang dipilih & mode Move Aim aktif)
    const focusTickLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: COL_BLENDER_SELECTED, transparent: true, opacity: 0.45 })
    );
    focusTickLine.visible = false;

    const targetCross = new THREE.Group();
    const crossPts = [
      new THREE.Vector3(-0.12, 0, 0),
      new THREE.Vector3(0.12, 0, 0),
      new THREE.Vector3(0, -0.12, 0),
      new THREE.Vector3(0, 0.12, 0),
      new THREE.Vector3(0, 0, -0.12),
      new THREE.Vector3(0, 0, 0.12),
    ];
    const crossLines = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(crossPts),
      new THREE.LineBasicMaterial({ color: COL_BLENDER_SELECTED, depthTest: false })
    );
    crossLines.renderOrder = 995;
    const hitTarget = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitTarget.userData.cameraTargetId = cam.id;
    targetCross.add(crossLines, hitTarget);
    targetCross.visible = false;

    // 6. Lintasan Gerak Kamera (Motion Path tipis hanya bila kamera terpilih memiliki keyframe gerak)
    const motionPath = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: 0xbdbdbd, transparent: true, opacity: 0.55 })
    );
    const keyDotsGroup = new THREE.Group();

    root.add(focusTickLine, targetCross, motionPath, keyDotsGroup);
    this.helperGroup.add(root);

    const node: CamVisualNode = {
      id: cam.id,
      root,
      rigGroup,
      frustumLine,
      upTriFill,
      upTriWire,
      originDot,
      hitProxy,
      focusTickLine,
      targetCross,
      motionPath,
      keyDotsGroup,
      pickables: [hitProxy, hitTarget],
    };
    this.nodes.set(cam.id, node);
    return node;
  }

  /**
   * Matematika persis `BKE_camera_view_frame_ex` di source code Blender:
   * Lebar bingkai depan dikunci pada `BLENDER_CAM_DRAWSIZE` (0.50 m), sedangkan panjang kerucut `d`
   * dihitung dari rasio `focalMm / 36mm` sehingga ikon kamera selalu proporsional & tidak pernah raksasa!
   */
  private updateBlenderCameraWireframe(node: CamVisualNode, focalMm: number, aspect: number) {
    const safeAspect = Math.max(0.5, Math.min(3.0, aspect));
    const halfW = BLENDER_CAM_DRAWSIZE * 0.5;
    const halfH = halfW / safeAspect;
    const coneDepth = Math.max(0.18, Math.min(1.25, BLENDER_CAM_DRAWSIZE * (focalMm / 36.0)));
    const z = -coneDepth;

    const tl: V3 = [-halfW, halfH, z];
    const tr: V3 = [halfW, halfH, z];
    const br: V3 = [halfW, -halfH, z];
    const bl: V3 = [-halfW, -halfH, z];
    const o: V3 = [0, 0, 0];

    const segs: V3[] = [o, tl, o, tr, o, br, o, bl, tl, tr, tr, br, br, bl, bl, tl];
    const attr = node.frustumLine.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < segs.length; i++) {
      attr.setXYZ(i, segs[i][0], segs[i][1], segs[i][2]);
    }
    attr.needsUpdate = true;
    node.frustumLine.geometry.computeBoundingSphere();

    // Segitiga `Up` khas Blender: duduk tepat di atas garis bingkai atas dengan celah tipis
    const triHalfW = halfW * 0.7;
    const gap = halfH * 0.14;
    const triH = halfH * 0.52;
    const tAttr = node.upTriFill.geometry.attributes.position as THREE.BufferAttribute;
    tAttr.setXYZ(0, -triHalfW, halfH + gap, z);
    tAttr.setXYZ(1, triHalfW, halfH + gap, z);
    tAttr.setXYZ(2, 0, halfH + gap + triH, z);
    tAttr.needsUpdate = true;
    node.upTriFill.geometry.computeBoundingSphere();

    // Sesuaikan ukuran hitProxy tak-terlihat dengan panjang piramida
    node.hitProxy.scale.set(1, 1, coneDepth / 0.52);
  }

  private rebuildMotionPath(
    node: CamVisualNode,
    cam: RigmoCamera,
    duration: number,
    aspectKey: AspectKey,
    locateActor?: ActorLocator
  ) {
    const sig = JSON.stringify({
      tk: cam.transformKeys.map((k) => [
        k.frame,
        k.eye,
        k.target,
        k.followOffset,
        k.followLocal,
        k.aimMode,
        k.actorId,
        k.aimYawOffset ?? 0,
        k.aimPitchOffset ?? 0,
        k.curve,
      ]),
      eye: cam.eye,
      aim: cam.aimMode,
      act: cam.actorId,
      yaw: cam.aimYawOffset ?? 0,
      pitch: cam.aimPitchOffset ?? 0,
      dur: duration,
    });
    if (this.lastPathSig.get(cam.id) === sig) return;
    this.lastPathSig.set(cam.id, sig);

    while (node.keyDotsGroup.children.length > 0) {
      const ch = node.keyDotsGroup.children[0] as THREE.Mesh;
      ch.geometry?.dispose();
      node.keyDotsGroup.remove(ch);
    }

    const hasMotion = cam.transformKeys.length >= 2 || cam.aimMode === 'followActor';
    node.motionPath.visible = hasMotion;
    if (!hasMotion) return;

    const pts: THREE.Vector3[] = [];
    const step = Math.max(2, Math.round(duration / 96));
    for (let f = 0; f <= duration; f += step) {
      const p = evaluateSingleCamera(cam, f, aspectKey, locateActor, 0);
      pts.push(new THREE.Vector3(p.rawEye[0], p.rawEye[1], p.rawEye[2]));
    }
    node.motionPath.geometry.dispose();
    node.motionPath.geometry = new THREE.BufferGeometry().setFromPoints(pts);

    const dotGeo = new THREE.OctahedronGeometry(0.032, 0);
    const dotMat = new THREE.MeshBasicMaterial({ color: COL_BLENDER_ACTIVE });
    for (const tk of cam.transformKeys) {
      const p = evaluateSingleCamera(cam, tk.frame, aspectKey, locateActor, 0);
      const dot = new THREE.Mesh(dotGeo.clone(), dotMat);
      dot.position.set(p.rawEye[0], p.rawEye[1], p.rawEye[2]);
      node.keyDotsGroup.add(dot);
    }
    dotGeo.dispose();
  }

  sync(opts: {
    cameras: RigmoCamera[];
    activePose: EvaluatedCameraPose;
    selectedCameraId: string | null;
    exactFrame: number;
    duration: number;
    aspectKey: AspectKey;
    viewportAspect: number;
    gizmoMode: CameraGizmoMode;
    showOverlays: boolean;
    darkTheme: boolean;
    locateActor?: ActorLocator;
  }): THREE.Camera {
    const {
      cameras,
      activePose,
      selectedCameraId,
      exactFrame,
      duration,
      aspectKey,
      viewportAspect,
      gizmoMode,
      showOverlays,
      darkTheme,
      locateActor,
    } = opts;

    const aliveIds = new Set(cameras.map((c) => c.id));
    for (const [id, node] of this.nodes) {
      if (!aliveIds.has(id)) {
        this.helperGroup.remove(node.root);
        this.nodes.delete(id);
        this.lastPathSig.delete(id);
      }
    }

    const effAspect = activePose.aspectNumeric ?? viewportAspect;
    let selectedEval: EvaluatedCameraPose | null = null;
    // Di tema malam gelap, kamera tak-terpilih berwarna abu terang (#707070) agar terbaca; di siang terang berwarna hitam Blender (#141414)
    const passiveHex = darkTheme ? 0x737373 : 0x161616;

    for (const cam of cameras) {
      const node = this.ensureNode(cam);
      const isActive = cam.id === activePose.cameraId;
      const isSelected = cam.id === selectedCameraId;
      const pose = isActive ? activePose : evaluateSingleCamera(cam, exactFrame, aspectKey, locateActor, 0);
      if (isSelected) selectedEval = pose;

      node.root.visible = showOverlays && cam.visible;

      this.tmpEye.set(pose.eye[0], pose.eye[1], pose.eye[2]);
      this.tmpTgt.set(pose.target[0], pose.target[1], pose.target[2]);
      this.tmpFwd.subVectors(this.tmpTgt, this.tmpEye);
      if (this.tmpFwd.lengthSq() < 1e-6) this.tmpFwd.set(0, 0, -1);
      else this.tmpFwd.normalize();

      this.tmpUp.copy(UP_WORLD);
      if (Math.abs(pose.roll) > 1e-4) {
        this.tmpQuat.setFromAxisAngle(this.tmpFwd, (pose.roll * Math.PI) / 180);
        this.tmpUp.applyQuaternion(this.tmpQuat);
      }
      this.tmpMat.lookAt(this.tmpEye, this.tmpTgt, this.tmpUp);
      node.rigGroup.position.copy(this.tmpEye);
      node.rigGroup.quaternion.setFromRotationMatrix(this.tmpMat);

      const colHex = isSelected
        ? isActive
          ? COL_BLENDER_ACTIVE
          : COL_BLENDER_SELECTED
        : isActive
          ? 0xd97706
          : passiveHex;

      (node.originDot.material as THREE.MeshBasicMaterial).color.setHex(colHex);
      (node.frustumLine.material as THREE.LineBasicMaterial).color.setHex(colHex);
      (node.frustumLine.material as THREE.LineBasicMaterial).opacity = isSelected || isActive ? 0.98 : 0.72;
      (node.upTriFill.material as THREE.MeshBasicMaterial).color.setHex(colHex);
      node.upTriFill.visible = isActive; // Persis Blender: segitiga atas terisi HANYA untuk Active Camera!
      (node.upTriWire.material as THREE.LineBasicMaterial).color.setHex(colHex);

      this.updateBlenderCameraWireframe(node, pose.focal, effAspect);

      // Garis bidik & Empty Target Cross HANYA dimunculkan saat mengedit Aim Target agar viewport bersih seperti Blender!
      const showAimHelper = isSelected && gizmoMode === 'moveTarget';
      node.focusTickLine.visible = showAimHelper;
      node.targetCross.visible = showAimHelper;
      if (showAimHelper) {
        const sAttr = node.focusTickLine.geometry.attributes.position as THREE.BufferAttribute;
        sAttr.setXYZ(0, pose.eye[0], pose.eye[1], pose.eye[2]);
        sAttr.setXYZ(1, pose.target[0], pose.target[1], pose.target[2]);
        sAttr.needsUpdate = true;
        node.targetCross.position.set(pose.target[0], pose.target[1], pose.target[2]);
      }

      if (showOverlays && isSelected) {
        this.rebuildMotionPath(node, cam, duration, aspectKey, locateActor);
        node.keyDotsGroup.visible = true;
      } else {
        node.motionPath.visible = false;
        node.keyDotsGroup.visible = false;
      }
    }

    if (showOverlays && selectedEval && (gizmoMode === 'moveEye' || gizmoMode === 'moveTarget')) {
      this.gizmoGroup.visible = true;
      const p = gizmoMode === 'moveTarget' ? selectedEval.rawTarget : selectedEval.rawEye;
      this.gizmoGroup.position.set(p[0], p[1], p[2]);
    } else {
      this.gizmoGroup.visible = false;
    }

    // Sinkronisasi kamera Three.js untuk Viewfinder (0) & PiP
    this.tmpEye.set(activePose.eye[0], activePose.eye[1], activePose.eye[2]);
    this.tmpTgt.set(activePose.target[0], activePose.target[1], activePose.target[2]);
    this.tmpFwd.subVectors(this.tmpTgt, this.tmpEye);
    if (this.tmpFwd.lengthSq() < 1e-6) this.tmpFwd.set(0, 0, -1);
    else this.tmpFwd.normalize();
    this.tmpUp.copy(UP_WORLD);
    if (Math.abs(activePose.roll) > 1e-4) {
      this.tmpQuat.setFromAxisAngle(this.tmpFwd, (activePose.roll * Math.PI) / 180);
      this.tmpUp.applyQuaternion(this.tmpQuat);
    }

    if (activePose.projection === 'orthographic') {
      const dist = Math.max(1, this.tmpEye.distanceTo(this.tmpTgt));
      const halfH = Math.tan((activePose.fov * Math.PI) / 360) * dist;
      const halfW = halfH * effAspect;
      this.activeOrtho.left = -halfW;
      this.activeOrtho.right = halfW;
      this.activeOrtho.top = halfH;
      this.activeOrtho.bottom = -halfH;
      this.activeOrtho.position.copy(this.tmpEye);
      this.activeOrtho.up.copy(this.tmpUp);
      this.activeOrtho.lookAt(this.tmpTgt);
      this.activeOrtho.updateProjectionMatrix();
      this.activeOrtho.updateMatrixWorld();
      return this.activeOrtho;
    }

    this.activePersp.fov = activePose.fov;
    this.activePersp.aspect = effAspect;
    const autoClip = filmCameraClip.auto ? filmCameraClip.auto(this.tmpEye) : null;
    this.activePersp.near = autoClip?.near ?? filmCameraClip.near ?? 0.1;
    this.activePersp.far = autoClip?.far ?? filmCameraClip.far ?? 3800;
    this.activePersp.position.copy(this.tmpEye);
    this.activePersp.up.copy(this.tmpUp);
    this.activePersp.lookAt(this.tmpTgt);
    this.activePersp.updateProjectionMatrix();
    this.activePersp.updateMatrixWorld();
    return this.activePersp;
  }

  scaleGizmoForViewer(viewerCam: THREE.Camera) {
    if (!this.gizmoGroup.visible) return;
    const d = Math.max(0.8, viewerCam.position.distanceTo(this.gizmoGroup.position));
    const s = Math.min(2.4, Math.max(0.18, d * 0.115));
    this.gizmoGroup.scale.setScalar(s);
    const ring = this.gizmoGroup.getObjectByName('CenterBillboardRing');
    if (ring) ring.quaternion.copy(viewerCam.quaternion);
  }

  raycastHelpers(raycaster: THREE.Raycaster):
    | { kind: 'gizmo'; axis: GizmoAxis; origin: THREE.Vector3 }
    | { kind: 'camera'; cameraId: string }
    | { kind: 'cameraTarget'; cameraId: string }
    | null {
    if (!this.helperGroup.visible) return null;

    if (this.gizmoGroup.visible) {
      const gHits = raycaster.intersectObjects(this.gizmoPickables, false);
      if (gHits.length > 0) {
        const axis = gHits[0].object.userData.gizmoAxis as GizmoAxis;
        return { kind: 'gizmo', axis, origin: this.gizmoGroup.position.clone() };
      }
    }

    const allPickables: THREE.Object3D[] = [];
    for (const node of this.nodes.values()) {
      if (node.root.visible) allPickables.push(...node.pickables);
    }
    const hits = raycaster.intersectObjects(allPickables, false);
    if (hits.length > 0) {
      const ud = hits[0].object.userData;
      if (ud.cameraTargetId) return { kind: 'cameraTarget', cameraId: ud.cameraTargetId };
      if (ud.cameraId) return { kind: 'camera', cameraId: ud.cameraId };
    }
    return null;
  }

  invalidatePaths() {
    this.lastPathSig.clear();
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.helperGroup);
  }
}
