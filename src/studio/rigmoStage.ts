/**
 * rigmoStage.ts — Penghubung 3D Stage antara `Engine`, `RigmoSession`, `SceneCameraManager3D`, dan Aktor AI.
 *
 * Aturan Kamera Presisi:
 *   1) Mode `Free View` (Spectator): Origin rotasi MURNI berada di mata kamera user sendiri (`engine.cam.flyPos`),
 *      `follow = false`, `freeOrbitPivot = null`, dan scroll mouse TIDAK mengecilkan jarak ke origin semu mana pun!
 *   2) Saat keluar dari `Camera View (0)` -> `Free View`: Posisi & arah pandang Spectator langsung ditempatkan
 *      persis di lokasi kamera aktif tersebut (mundur 0.95m tepat di belakang bodi kamera saat tekan `0`, atau
 *      persis di titik mata kamera saat keluar via rotasi mouse) — TIDAK PERNAH terlempar jauh ke lokasi lain!
 *   3) 3D XYZ Translate Gizmo menggunakan `projectRayOntoAxisLine` (garis-ke-sinar 3D eksak) yang mulus di segala sudut.
 */
import * as THREE from 'three';
import { ActionMachine } from '../sim/actionMachine';
import { FIXED_DT, type Engine } from '../sim/engine';
import { Locomotion } from '../sim/locomotion';
import { NavSystem, NAV_R } from '../sim/nav';
import { sampleBakedClip, unpackWorldPose } from '../sim/ragdollBaker';
import { Rig, type LimbName } from '../sim/rig';
import { StickmanView } from '../sim/view';
import { copyWorldPose, createWorldPose, writeWorldPoseToRig } from '../sim/worldPose';
import {
  projectRayOntoAxisLine,
  SceneCameraManager3D,
  type GizmoAxis,
} from './cameraEntity';
import { evaluateActiveShot, type ActorPoseSample, type EvaluatedCameraPose } from './cameraEval';
import { CAST, type Sound } from './cast';
import { HorseLabStage3D, HorseLabStore } from './horseLab/horseLabStage3D';
import { JointLabStore } from './jointLab/jointLabCases';
import { JointLabStage3D } from './jointLab/jointLabStage3D';
import { disposeTree, Wardrobe } from './models';
import type { RigmoSession, StudioModeId } from './rigmoSession';
import {
  actorAt,
  FPS,
  lineFrames,
  type Acting,
  type Actor,
  type Film,
  type JumpKey,
  type Line,
  type Move,
  type PoseKey,
  type RagdollKey,
  type V3,
} from './scene';

const rad = Math.PI / 180;
const LIMBS: LimbName[] = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg'];

const MOBILE_POSES = new Set<Acting['pose']>(['wave', 'point', 'handsUp', 'hold', 'lantern', 'badge', 'draw']);

function applyRigActing(
  slot: StageActorSlot,
  allSlots: Iterable<StageActorSlot>,
  frameNum: number,
  atSec: number,
  exprChanged: boolean
) {
  const r = slot.rig;
  const l = slot.loco;
  const p = slot.curActing;
  const blend = 0.28;

  if (exprChanged) {
    r.face.setExpression(p.expression, 1, atSec);
  }

  // Saat aktor sedang berjalan/berlari aktif, lepaskan pose lengan statis (`idle`/`talk`/`fold`/`hips`)
  // agar ayunan tangan kontralateral alami dari sistem lokomosi 100% bekerja mulus (TIDAK kaku seperti robot!).
  const isMovingFast = l.speed > 0.32;
  if (isMovingFast && !MOBILE_POSES.has(p.pose) && !p.overrides) {
    r.clearLimb('leftArm', 0.24);
    r.clearLimb('rightArm', 0.24);
    r.clearLimb('leftLeg', 0.2);
    r.clearLimb('rightLeg', 0.2);
    if (!p.head) r.clearHead(0.25);
    return;
  }

  // Cek apakah aktor ini sedang berbicara pada frame ini (untuk ritme gestur bicara hidup!)
  const isSpeakingNow = slot.lines.some((ln) => frameNum >= ln.frame && frameNum < ln.frame + lineFrames(ln.text));
  const phaseSeed = slot.id.charCodeAt(0) * 1.37 + (slot.id.charCodeAt(1) || 0) * 0.73;
  const breath = Math.sin(atSec * 1.9 + phaseSeed);
  const talkWaveA = Math.sin(atSec * 6.4 + phaseSeed);
  const talkWaveB = Math.cos(atSec * 4.3 + phaseSeed * 0.7);
  const poseElapsed = Math.max(0, (frameNum - slot.poseStartFrame) / FPS);

  const arm = (name: LimbName, pitch: number, abduct = 12, flex = 20, bTime = blend) =>
    r.setLimb(name, { pitch, abduct, flex, blendTime: bTime });
  const hand = (name: LimbName, x: number, y: number, z: number, bTime = blend) =>
    r.setLimb(name, { target: [x, y, z], space: 'body', blendTime: bTime });
  const handWorld = (name: LimbName, wx: number, wy: number, wz: number, bTime = 0.16) =>
    r.setLimb(name, { target: [wx, wy, wz], space: 'world', blendTime: bTime });

  r.clearLimb('leftLeg', blend);
  r.clearLimb('rightLeg', blend);
  if (!p.left) r.clearLimb('leftArm', blend);
  if (!p.right) r.clearLimb('rightArm', blend);
  if (p.left) arm('leftArm', p.left);
  if (p.right) arm('rightArm', p.right);

  let autoHeadHandled = false;

  switch (p.pose) {
    case 'idle':
      if (isSpeakingNow && !p.left && !p.right) {
        // Saat bicara dalam keadaan santai, tangan sedikit hidup mengikuti intonasi kalimat (tidak mematung!)
        arm('rightArm', 18 + 9 * talkWaveA, 11 + 3 * talkWaveB, 52 + 10 * talkWaveB, 0.22);
        arm('leftArm', 8 - 5 * talkWaveB, 10, 28 + 6 * talkWaveA, 0.24);
      }
      break;
    case 'wave': {
      const waveOsc = Math.sin(atSec * 9.5) * 16;
      arm('rightArm', 148 + p.right, 26 + waveOsc, 36 - waveOsc * 0.4, 0.14);
      break;
    }
    case 'point':
      arm('rightArm', 84 + p.right + 2.5 * breath, 13, 9);
      break;
    case 'listen':
      arm('leftArm', 32 + p.left, 16, 101 + 2 * breath);
      break;
    case 'cheer': {
      const pump = Math.sin(atSec * 8.0) * 10;
      arm('leftArm', 146 + p.left + pump, 26, 22, 0.16);
      arm('rightArm', 154 + p.right - pump, 26, 22, 0.16);
      break;
    }
    case 'fold':
      arm('leftArm', 36 + p.left, 5, 98 + 1.5 * breath);
      arm('rightArm', 38 + p.right, 5, 98 + 1.5 * breath);
      break;
    case 'hips':
      hand('leftArm', 0.2, 0.93 + 0.006 * breath, 0.01);
      hand('rightArm', -0.2, 0.93 + 0.006 * breath, 0.01);
      break;
    case 'draw':
      hand('rightArm', -0.21, 0.84 + 0.008 * breath, 0.08);
      arm('leftArm', 14, 16, 28);
      break;
    case 'tip':
      hand('rightArm', -0.15, 1.68, 0.17);
      break;
    case 'talk': {
      const emph = isSpeakingNow ? 1 : 0.35;
      arm('rightArm', 30 + p.right + 12 * emph * talkWaveA, 12 + 5 * emph * talkWaveB, 70 + 12 * emph * talkWaveB, 0.18);
      arm('leftArm', 18 + p.left - 8 * emph * talkWaveB, 11 + 4 * emph * talkWaveA, 46 + 10 * emph * talkWaveA, 0.2);
      break;
    }
    case 'shrug':
      arm('leftArm', 20 + 3 * breath, 42, 84);
      arm('rightArm', 20 + 3 * breath, 42, 84);
      break;
    case 'handsUp':
      hand('leftArm', 0.35, 1.72 + 0.012 * breath, 0.06);
      hand('rightArm', -0.35, 1.72 + 0.012 * breath, 0.06);
      break;
    case 'hold':
      hand('leftArm', 0.11, 1.06 + 0.008 * breath, 0.27);
      hand('rightArm', -0.11, 1.06 + 0.008 * breath, 0.27);
      break;
    case 'handshake': {
      // Jabat tangan 2 karakter interaktif di ruang dunia nyata + ayunan genggaman 3x alami!
      let partner: StageActorSlot | null = null;
      let bestD = 2.5;
      for (const other of allSlots) {
        if (other.id === slot.id) continue;
        const d = Math.hypot(other.loco.x - l.x, other.loco.z - l.z);
        if (d < bestD) {
          bestD = d;
          partner = other;
        }
      }
      const pump = 0.042 * Math.sin(poseElapsed * 12.5) * Math.exp(-poseElapsed * 0.95);
      if (partner) {
        const mx = 0.5 * (l.x + partner.loco.x);
        const mz = 0.5 * (l.z + partner.loco.z);
        const my = 0.5 * (l.groundS.value + partner.loco.groundS.value) + 1.01 + pump;
        // Geser sedikit ke titik temu genggaman tangan kanan kedua karakter
        const reachX = l.x + (mx - l.x) * 0.94;
        const reachZ = l.z + (mz - l.z) * 0.94;
        handWorld('rightArm', reachX, my, reachZ, 0.15);
        arm('leftArm', 10, 11, 24);
        if (!p.head && !p.overrides?.head) {
          r.setHead({
            lookAt: [partner.loco.x, partner.loco.groundS.value + 1.56, partner.loco.z],
            weight: 0.88,
            blendTime: 0.22,
          });
          autoHeadHandled = true;
        }
      } else {
        hand('rightArm', -0.05, 1.02 + pump, 0.42, 0.16);
      }
      break;
    }
    case 'inspect': {
      // Membungkuk alami memeriksa bukti/jejak di lantai atau meja dengan lirikan mata mencari petunjuk
      const scan = Math.sin(atSec * 2.3 + phaseSeed) * 8;
      hand('rightArm', -0.08 + 0.03 * Math.sin(atSec * 2.3), 0.76, 0.34, 0.22);
      hand('leftArm', 0.18, 0.92, 0.08, 0.24);
      if (!p.head && !p.overrides?.head) {
        r.setHead({ pitch: -27, yaw: scan, roll: -3, blendTime: 0.24 });
        autoHeadHandled = true;
      }
      break;
    }
    case 'lantern': {
      const sway = Math.sin(atSec * 2.6 + phaseSeed) * 0.014;
      hand('rightArm', -0.19 + sway, 1.46 + 0.01 * breath, 0.31, 0.2);
      break;
    }
    case 'whisper': {
      hand('leftArm', 0.085, 1.49, 0.19, 0.2);
      arm('rightArm', 16, 12, 36, 0.24);
      if (!p.head && !p.overrides?.head) {
        r.setHead({ pitch: -5, yaw: p.head || 8, roll: 6, blendTime: 0.22 });
        autoHeadHandled = true;
      }
      break;
    }
    case 'shockBack': {
      const tremble = Math.sin(poseElapsed * 22) * Math.exp(-poseElapsed * 2.2) * 0.016;
      hand('leftArm', 0.22, 1.33 + tremble, 0.22, 0.14);
      hand('rightArm', -0.22, 1.33 - tremble, 0.22, 0.14);
      if (!p.head && !p.overrides?.head) {
        r.setHead({ pitch: 6, yaw: 0, roll: -4, blendTime: 0.16 });
        autoHeadHandled = true;
      }
      break;
    }
    case 'badge': {
      hand('rightArm', -0.05, 1.24 + 0.008 * breath, 0.36, 0.2);
      arm('leftArm', 14, 12, 30, 0.24);
      break;
    }
  }

  if (p.head) {
    r.setHead({ yaw: p.head + (isSpeakingNow ? 2.5 * talkWaveB : 0), pitch: isSpeakingNow ? -2 * Math.abs(talkWaveA) : 0, blendTime: blend });
  } else if (!autoHeadHandled && !p.overrides?.head) {
    // Kontak mata otomatis alami: saat ada lawan bicara sedang mengucapkan dialog di dekatnya (<= 6.5m), tolehkan pandangan secara halus!
    let activeSpeaker: StageActorSlot | null = null;
    let bestSpkDist = 6.5;
    for (const other of allSlots) {
      if (other.id === slot.id) continue;
      const speaking = other.lines.some((ln) => frameNum >= ln.frame && frameNum < ln.frame + lineFrames(ln.text));
      if (!speaking) continue;
      const d = Math.hypot(other.loco.x - l.x, other.loco.z - l.z);
      if (d < bestSpkDist) {
        bestSpkDist = d;
        activeSpeaker = other;
      }
    }
    if (activeSpeaker && l.speed < 0.25) {
      r.setHead({
        lookAt: [activeSpeaker.loco.x, activeSpeaker.loco.groundS.value + 1.56, activeSpeaker.loco.z],
        weight: 0.62,
        blendTime: 0.3,
      });
    } else if (isSpeakingNow) {
      r.setHead({ yaw: 3 * talkWaveA, pitch: -2.2 * Math.abs(talkWaveB), blendTime: 0.24 });
    } else {
      r.clearHead(0.32);
    }
  }

  if (p.overrides) {
    for (const name of LIMBS) {
      if (p.overrides[name]) r.setLimb(name, { blendTime: blend, ...p.overrides[name]! });
    }
    if (p.overrides.head) r.setHead({ blendTime: blend, ...p.overrides.head });
  }
}

interface StageActorSlot {
  id: string;
  spec: Actor;
  wardrobe?: Wardrobe;
  loco: Locomotion;
  rig: Rig;
  actions: ActionMachine;
  view: StickmanView;
  scale: number;
  frame: number;
  signature: string;
  curActing: Acting;
  poseStartFrame: number;
  targetHeadingRad: number | null;
  moves: Move[];
  poses: PoseKey[];
  lines: Line[];
  jumps: JumpKey[];
  ragdolls: RagdollKey[];
  commands: Map<number, Move>;
  gestures: Map<number, Acting>;
  jumpMap: Map<number, JumpKey>;
  ragdollMap: Map<number, RagdollKey>;
}

export class RigmoStage {
  readonly camManager: SceneCameraManager3D;
  readonly jointLabStore: JointLabStore;
  readonly jointLabStage: JointLabStage3D;
  readonly horseLabStore: HorseLabStore;
  readonly horseLabStage: HorseLabStage3D;
  lastEvaluatedShot: EvaluatedCameraPose | null = null;
  /** Bila aktif (`Rendered` shading sphere di header viewport), PostFX DoF juga dipratinjau penuh. */
  previewPostFxInFree = false;

  private slots = new Map<string, StageActorSlot>();
  private sharedStageNav: NavSystem | null = null;
  private raycaster = new THREE.Raycaster();
  private scratchPose = createWorldPose();
  private audioCtx: AudioContext | null = null;
  private prevSoundFrame = -1;
  private prevMapHash = '';
  private prevProjectId = '';
  private prevStudioMode: StudioModeId = 'animate';

  private activeGizmoDrag: {
    axis: GizmoAxis;
    cameraId: string;
    targetMode: 'eye' | 'target';
    axisOrigin: THREE.Vector3;
    axisDir: THREE.Vector3;
    startScalar: number;
    startPlanePt: THREE.Vector3;
    freePlane: THREE.Plane;
    startValue: V3;
  } | null = null;

  private lockedViewDrag: 'none' | 'orbit' = 'none';

  constructor(
    readonly engine: Engine,
    readonly session: RigmoSession
  ) {
    this.camManager = new SceneCameraManager3D(engine.scene);
    this.jointLabStore = new JointLabStore();
    this.jointLabStage = new JointLabStage3D(engine, this.jointLabStore);
    this.horseLabStore = new HorseLabStore();
    this.horseLabStage = new HorseLabStage3D(engine, this.horseLabStore);
    session.actorLocator = this.locateActor;

    const mapGeomHash = (m: typeof session.file.map) => {
      const { theme: _theme, ...rest } = m;
      return JSON.stringify(rest);
    };

    session.onExitViewfinderToFree = (stepBack) => {
      this.placeSpectatorAtActiveCamera(stepBack);
    };

    session.onMapReloadNeeded = (file) => {
      this.clearStageActors();
      this.sharedStageNav = null;
      this.engine.loadMapSpec(file.map);
      this.prevMapHash = mapGeomHash(file.map);
      if (this.session.studioMode === 'playtest') {
        const sp = file.map.spawn;
        this.engine.cam.freeOrbitPivot = null;
        if (!this.engine.restorePlaytestSnapshotForCurrentMap()) {
          this.engine.teleportTo(sp.x, sp.z, sp.headingDeg, sp.y ?? 0);
          if (this.engine.settings.follow) {
            this.engine.applyCameraPreset(
              this.engine.settings.cameraPreset,
              (sp.headingDeg * Math.PI) / 180 + Math.PI
            );
          }
        }
        this.engine.schedulePersist();
      } else if (this.session.studioMode === 'jointlab') {
        this.jointLabStage.focusCameraOnCharacterNow();
      } else if (this.session.studioMode === 'horselab') {
        this.horseLabStage.applyCameraPresetNow();
      } else {
        this.restoreWorkCameraFromProject();
      }
      this.camManager.invalidatePaths();
    };

    if (session.studioMode === 'jointlab' && session.file.map.base !== 'arena') {
      const prevTheme = session.file.map.theme;
      session.loadBuiltinPack('arena');
      if (session.file.map.theme !== prevTheme) {
        session.setMapTheme(prevTheme);
      }
    } else if (
      (session.studioMode === 'horselab' || session.studioMode === 'playtest') &&
      session.file.map.theme !== 'light'
    ) {
      session.file.map.theme = 'light';
    }

    this.engine.loadMapSpec(session.file.map);
    this.prevMapHash = mapGeomHash(session.file.map);
    this.prevProjectId = session.project.id;
    this.prevStudioMode = session.studioMode;
    if (session.studioMode === 'playtest') {
      this.engine.cam.freeOrbitPivot = null;
      if (!this.engine.restorePlaytestSnapshotForCurrentMap()) {
        const sp = session.file.map.spawn;
        this.engine.teleportTo(sp.x, sp.z, sp.headingDeg, sp.y ?? 0);
        if (this.engine.settings.follow) {
          this.engine.applyCameraPreset(
            this.engine.settings.cameraPreset,
            (sp.headingDeg * Math.PI) / 180 + Math.PI
          );
        }
      }
    } else if (session.studioMode === 'jointlab') {
      this.jointLabStage.setVisible(session.showOverlays);
      this.jointLabStage.focusCameraOnCharacterNow();
    } else if (session.studioMode === 'horselab') {
      this.horseLabStage.setVisible(true);
      this.horseLabStage.applyCameraPresetNow();
    } else {
      this.restoreWorkCameraFromProject();
    }

    engine.timeline = {
      beforeFrame: (now) => this.beforeFrame(now),
      drivesActor: () => this.session.studioMode !== 'playtest',
      afterPose: () => this.afterPose(),
      beforeCamera: () => this.beforeCamera(),
      resolveRenderCamera: (dt, vpAspect) => this.resolveRenderCamera(dt, vpAspect),
      onViewportPointerDown: (e, ndc, dom) => this.onPointerDown(e, ndc, dom),
      onViewportPointerMove: (e, ndc, dx, dy, fh) => this.onPointerMove(e, ndc, dx, dy, fh),
      onViewportPointerUp: (e) => this.onPointerUp(e),
      onViewportWheel: (delta) => this.onWheel(delta),
    };
  }

  /**
   * Dipanggil langsung dari event klik user saat masuk ke `Playtest` agar browser langsung mengizinkan
   * `requestPointerLock()` pada milidetik pertama tanpa menunggu frame berikutnya!
   */
  enterPlaytestImmediately() {
    this.prevStudioMode = 'playtest';
    this.engine.director.cancel();
    this.engine.world.targetMarker.visible = false;
    this.engine.cam.freeOrbitPivot = null;
    if (!this.engine.restorePlaytestSnapshotForCurrentMap()) {
      const sp = this.session.file.map.spawn;
      this.engine.teleportTo(sp.x, sp.z, sp.headingDeg, sp.y ?? 0);
      if (this.engine.settings.follow) {
        this.engine.applyCameraPreset(
          this.engine.settings.cameraPreset,
          (sp.headingDeg * Math.PI) / 180 + Math.PI
        );
      }
    }
    this.engine.schedulePersist();
    this.engine.requestMouseLook();
  }

  /**
   * Tempatkan kamera bebas (Spectator — origin di mata user) tepat di posisi Kamera Aktif saat ini!
   * Bila `stepBack === true` (tekan `0`), mundur 0.95m persis di belakang kamera tersebut agar user
   * langsung melihat piramida kamera itu di depannya di lokasi yang sama!
   */
  placeSpectatorAtActiveCamera(stepBack: boolean) {
    const cin = this.session.project.cinematography;
    const shot = evaluateActiveShot(cin, this.session.exactFrame, this.locateActor);
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    this.engine.settings.follow = false;

    if (!stepBack) {
      this.engine.cam.placeSpectator(shot.eye, shot.target);
      return;
    }

    const dx = shot.eye[0] - shot.target[0];
    const dy = shot.eye[1] - shot.target[1];
    const dz = shot.eye[2] - shot.target[2];
    const len = Math.max(0.001, Math.hypot(dx, dy, dz));
    const behindEye: V3 = [
      +(shot.eye[0] + (dx / len) * 0.95).toFixed(2),
      +(shot.eye[1] + 0.18).toFixed(2),
      +(shot.eye[2] + (dz / len) * 0.95).toFixed(2),
    ];
    this.engine.cam.placeSpectator(behindEye, shot.target);
  }

  private restoreWorkCameraFromProject() {
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    this.engine.settings.follow = false;

    const wc = this.session.project.cinematography.workCamera;
    if (wc?.eye) {
      this.engine.cam.placeSpectator(wc.eye, wc.target);
      return;
    }
    // Fallback cerdas: tempatkan tepat di belakang kamera pembuka project ini!
    this.placeSpectatorAtActiveCamera(true);
  }

  saveWorkCameraToProject() {
    const wc = this.session.project.cinematography.workCamera;
    const p = this.engine.cam.flyPos;
    const t = this.engine.cam.sTarget;
    wc.eye = [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)];
    wc.target = [+t.x.toFixed(2), +t.y.toFixed(2), +t.z.toFixed(2)];
    wc.yaw = +this.engine.cam.yaw.toFixed(3);
    wc.pitch = +this.engine.cam.pitch.toFixed(3);
  }

  /** Putar arah pandang Spectator ke sumbu kardinal saat klik bola sumbu X/Y/Z di pojok kanan atas Viewport! */
  snapSpectatorOrientation(axis: 'x' | '-x' | 'y' | '-y' | 'z' | '-z') {
    if (this.session.viewMode === 'viewfinder') {
      this.session.setViewMode('free', true);
    }
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    const map: Record<typeof axis, [number, number]> = {
      x: [Math.PI / 2, 0],
      '-x': [-Math.PI / 2, 0],
      z: [0, 0],
      '-z': [Math.PI, 0],
      y: [0, 1.44],
      '-y': [0, -1.44],
    };
    const [yaw, pitch] = map[axis];
    this.engine.cam.setAngles(yaw, pitch, this.engine.cam.dist, false);
  }

  locateActor = (actorId: string, exactFrame: number): ActorPoseSample | null => {
    const proj = this.session.project;
    const spec = proj.aiStage.actors.find((a) => a.id === actorId);
    if (!spec) return null;
    const look = CAST.find((c) => c.id === spec.character);
    const scale = look?.scale ?? 1;

    const slot = this.slots.get(actorId);
    if (slot && Math.abs(exactFrame - this.session.exactFrame) < 0.08 && this.session.studioMode === 'animate') {
      return {
        x: slot.loco.x,
        y: slot.loco.groundS.value,
        z: slot.loco.z,
        headingRad: slot.loco.heading,
        scale: slot.scale,
      };
    }

    for (const k of proj.aiStage.keys) {
      if (
        k.kind === 'ragdoll' &&
        k.actor === actorId &&
        k.baked &&
        exactFrame >= k.frame &&
        exactFrame < k.frame + k.baked.durationFrames
      ) {
        sampleBakedClip(k.baked, exactFrame - k.frame, this.scratchPose);
        const gy = this.engine.terrain.heightAt(
          this.scratchPose.pelvis.x,
          this.scratchPose.pelvis.z,
          this.scratchPose.pelvis.y
        );
        return {
          x: this.scratchPose.pelvis.x,
          y: Math.min(this.scratchPose.pelvis.y, gy),
          z: this.scratchPose.pelvis.z,
          headingRad: spec.heading * rad,
          scale,
        };
      }
    }

    const filmShim: Film = {
      version: 1,
      map: 'town',
      title: proj.title,
      duration: proj.duration,
      actors: proj.aiStage.actors,
      keys: proj.aiStage.keys,
    };
    const st = actorAt(filmShim, spec, exactFrame);
    const y = st.y ?? this.engine.terrain.heightAt(st.x, st.z, 0);
    return {
      x: st.x,
      y,
      z: st.z,
      headingRad: st.heading * rad,
      scale,
    };
  };

  /** Pindahkan mata Spectator tepat 2.6m di depan wajah aktor sambil tetap mempertahankan origin di mata kamera user! */
  focusWorkCameraOnActor(actorId: string) {
    const sample = this.locateActor(actorId, this.session.exactFrame);
    if (!sample) return;
    this.session.setViewMode('free', false);
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    const headY = sample.y + 1.42 * sample.scale;
    const eye: V3 = [
      +(sample.x + Math.sin(sample.headingRad + 0.35) * 2.8).toFixed(2),
      +(headY + 0.25).toFixed(2),
      +(sample.z + Math.cos(sample.headingRad + 0.35) * 2.8).toFixed(2),
    ];
    this.engine.cam.placeSpectator(eye, [sample.x, headY - 0.1, sample.z]);
  }

  /** Pindahkan mata Spectator tepat 1.0m di belakang objek Kamera 3D pilihan agar langsung terlihat di depan mata! */
  focusWorkCameraOnCameraEntity(cameraId: string) {
    const pose = this.session.evalCameraAtCurrentFrame(cameraId);
    this.session.setViewMode('free', false);
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    const dx = pose.rawEye[0] - pose.rawTarget[0];
    const dy = pose.rawEye[1] - pose.rawTarget[1];
    const dz = pose.rawEye[2] - pose.rawTarget[2];
    const len = Math.max(0.001, Math.hypot(dx, dy, dz));
    const eye: V3 = [
      +(pose.rawEye[0] + (dx / len) * 1.05).toFixed(2),
      +(pose.rawEye[1] + 0.2).toFixed(2),
      +(pose.rawEye[2] + (dz / len) * 1.05).toFixed(2),
    ];
    this.engine.cam.placeSpectator(eye, pose.rawTarget);
  }

  /** Pindahkan mata Spectator ke lokasi zona peta tertentu. */
  jumpSpectatorToSpot(x: number, y: number, z: number, headingDeg = 0) {
    this.session.setViewMode('free', false);
    this.engine.cam.freeOrbitPivot = null;
    this.engine.cam.setFollow(false);
    const hRad = headingDeg * rad;
    const eye: V3 = [x - Math.sin(hRad) * 4.5, y + 1.85, z - Math.cos(hRad) * 4.5];
    const tgt: V3 = [x + Math.sin(hRad) * 2.0, y + 1.35, z + Math.cos(hRad) * 2.0];
    this.engine.cam.placeSpectator(eye, tgt);
  }

  /** Blender `Ctrl + Alt + 0`: Pindahkan kamera terpilih persis ke posisi & arah pandang Spectator saat ini! */
  alignSelectedCameraToWorkView() {
    const cam = this.session.selectedCamera;
    if (!cam) return;
    const cp = this.engine.cam.camera.position;
    const fwd = new THREE.Vector3();
    this.engine.cam.camera.getWorldDirection(fwd);
    const dist = 6.0;
    const eye: V3 = [+cp.x.toFixed(2), +cp.y.toFixed(2), +cp.z.toFixed(2)];
    const tgt: V3 = [
      +(cp.x + fwd.x * dist).toFixed(2),
      +(cp.y + fwd.y * dist).toFixed(2),
      +(cp.z + fwd.z * dist).toFixed(2),
    ];
    this.session.updateCameraTransform(
      cam.id,
      { eye, aimMode: 'point', target: tgt },
      { forceKey: this.session.autoKey, recordUndo: true }
    );
    this.session.setViewMode('viewfinder', false);
  }

  /* ═══════════════════════ SIMULASI KARAKTER PANGGUNG AI ═══════════════════════ */

  private clearStageActors() {
    for (const s of this.slots.values()) {
      this.engine.scene.remove(s.view.group);
      disposeTree(s.view.group);
    }
    this.slots.clear();
  }

  private findActiveBaked(a: StageActorSlot, frame: number): RagdollKey | undefined {
    for (const rk of a.ragdolls) {
      if (!rk.baked) continue;
      if (frame >= rk.frame && frame < rk.frame + rk.baked.durationFrames) return rk;
    }
    return undefined;
  }

  private rebuildSlot(a: StageActorSlot) {
    const start = a.moves.find((k) => k.frame === 0) ?? a.spec;
    if (!this.sharedStageNav) {
      this.sharedStageNav = new NavSystem(
        this.engine.terrain,
        this.engine.activeMapSpec?.navBounds ?? { x0: -170, z0: -215, x1: 135, z1: 60 },
        NAV_R
      );
    }
    a.loco = new Locomotion(this.engine.terrain);
    a.loco.nav = this.sharedStageNav;
    a.loco.reset(start.x, start.z, start.heading * rad, start.y);
    a.targetHeadingRad = start.heading * rad;
    a.view.face.invalidate();
    a.rig = new Rig(a.loco);
    a.rig.face.setScript(a.lines.map((l) => ({ text: l.text, start: l.frame / FPS })));
    a.curActing = a.gestures.get(0) ?? a.spec;
    a.poseStartFrame = 0;
    applyRigActing(a, this.slots.values(), 0, 0, true);
    a.rig.update(1, 0);
    a.actions = new ActionMachine(a.loco, a.rig);
    a.actions.config = { ...this.engine.actions.config };
    a.frame = 0;
  }

  private stepSlotSingleFrame(a: StageActorSlot, f: number, targetIntFrame: number) {
    const bk = this.findActiveBaked(a, f);
    if (bk?.baked) {
      const endFrame = bk.frame + bk.baked.durationFrames;
      if (f + 1 === endFrame) {
        const wp = a.actions.curWorldPose;
        const ep = bk.baked.endPlacement;
        unpackWorldPose(bk.baked.frames[bk.baked.frames.length - 1], wp);
        copyWorldPose(a.actions.prevWorldPose, wp);
        a.loco.handoffFromExternal({
          x: ep.x,
          z: ep.z,
          y: ep.y,
          vx: 0,
          vz: 0,
          heading: ep.heading * rad,
          leftAnkle: { x: wp.ankle[0].x, z: wp.ankle[0].z },
          rightAnkle: { x: wp.ankle[1].x, z: wp.ankle[1].z },
        });
        a.targetHeadingRad = ep.heading * rad;
        a.actions.state = 'grounded';
        a.rig.face.sampleAt((f + 1) / FPS);
        writeWorldPoseToRig(wp, a.loco, a.rig);
      } else if (f + 1 === targetIntFrame) {
        const wp = a.actions.curWorldPose;
        sampleBakedClip(bk.baked, f + 1 - bk.frame, wp);
        copyWorldPose(a.actions.prevWorldPose, wp);
        a.actions.syncLocoRootToWorldPose(wp);
        a.rig.face.sampleAt((f + 1) / FPS);
        writeWorldPoseToRig(wp, a.loco, a.rig);
      }
      a.frame = f + 1;
      return;
    }

    const to = a.commands.get(f);
    if (to) {
      const l = a.loco;
      const dist = Math.hypot(to.x - l.x, to.z - l.z);
      a.targetHeadingRad = to.heading * rad;
      if (dist > 8.5 && to.frame - f <= 2) {
        // Reposisi antar-lokasi instan saat pergantian kamera adegan (0 lari tembus dinding!)
        l.reset(to.x, to.z, to.heading * rad, to.y);
        l.faceTo(to.heading * rad);
      } else if (dist > 0.2) {
        // PENTING: Selama berjalan/berlari menuju titik tujuan, biarkan `faceYaw = null` sehingga karakter
        // menggunakan 100% algoritma jalan, lari, belok tajam, & berhenti sinkron alami (BUKAN jalan kepiting/mundur)!
        l.faceTo(null);
        l.moveTo(to.x, to.z, ((dist * FPS) / Math.max(1, to.frame - f)) * 1.15, false, to.y);
      } else {
        l.stopCommand();
        l.faceTo(to.heading * rad);
      }
    }

    // Begitu tiba di titik tujuan (`cmd.mode === 'none'`), putar hadap badan secara alami ke `targetHeadingRad`!
    if (a.loco.cmd.mode === 'none' && a.targetHeadingRad !== null) {
      a.loco.faceTo(a.targetHeadingRad);
    }

    const jk = a.jumpMap.get(f);
    if (jk) a.actions.triggerJump({ height: jk.height, power: jk.power, toX: jk.toX, toZ: jk.toZ });

    const rk = a.ragdollMap.get(f);
    if (rk && !rk.baked) {
      a.actions.config.autoRevive = rk.includeRevive;
      a.actions.config.autoReviveFatal = rk.includeRevive && !!rk.fatal;
      const wp = a.actions.curWorldPose;
      a.actions.applyImpact({
        vx: rk.impulse[0],
        vy: rk.impulse[1],
        vz: rk.impulse[2],
        hitPoint: rk.hitPointOffset
          ? [
              wp.pelvis.x + rk.hitPointOffset[0],
              wp.pelvis.y + rk.hitPointOffset[1],
              wp.pelvis.z + rk.hitPointOffset[2],
            ]
          : undefined,
        forceRagdoll: true,
        fatal: rk.fatal,
      });
    }

    const pNext = a.gestures.get(f + 1);
    let exprChanged = false;
    if (pNext) {
      exprChanged = pNext.expression !== a.curActing.expression;
      if (pNext.pose !== a.curActing.pose) a.poseStartFrame = f + 1;
      a.curActing = pNext;
    }

    applyRigActing(a, this.slots.values(), f + 1, (f + 1) / FPS, exprChanged);

    for (let tick = 1; tick <= 5; tick++) {
      a.actions.step(FIXED_DT, undefined, (f + tick / 5) / FPS);
    }
    if (a.actions.state === 'grounded') {
      a.rig.face.sampleAt((f + 1) / FPS);
      a.rig.update(FIXED_DT, (f + 1) / FPS);
    }
    a.frame = f + 1;
  }

  private advanceAllSlotsToFrame(targetIntFrame: number) {
    const slotList = [...this.slots.values()];
    if (slotList.length === 0) return;

    let needRebuild = false;
    for (const a of slotList) {
      if (targetIntFrame < a.frame || a.frame < 0) {
        needRebuild = true;
        break;
      }
    }
    if (needRebuild) {
      for (const a of slotList) this.rebuildSlot(a);
    }

    if (targetIntFrame === 0) {
      for (const a of slotList) {
        const bk0 = this.findActiveBaked(a, 0);
        if (bk0?.baked) {
          sampleBakedClip(bk0.baked, 0, a.actions.curWorldPose);
          copyWorldPose(a.actions.prevWorldPose, a.actions.curWorldPose);
          a.actions.syncLocoRootToWorldPose(a.actions.curWorldPose);
          writeWorldPoseToRig(a.actions.curWorldPose, a.loco, a.rig);
        }
      }
      return;
    }

    let minFrame = Infinity;
    for (const a of slotList) if (a.frame < minFrame) minFrame = a.frame;
    for (let f = minFrame; f < targetIntFrame; f++) {
      for (const a of slotList) {
        if (a.frame <= f) this.stepSlotSingleFrame(a, f, targetIntFrame);
      }
    }
  }

  private syncStageActors(forceRebuild: boolean) {
    const proj = this.session.project;
    const actors = proj.aiStage.actors;
    const keys = proj.aiStage.keys;

    for (const [id, slot] of this.slots) {
      if (actors.find((x) => x.id === id)?.character === slot.spec.character) continue;
      this.engine.scene.remove(slot.view.group);
      disposeTree(slot.view.group);
      this.slots.delete(id);
    }

    for (const spec of actors) {
      let a = this.slots.get(spec.id);
      const moves = keys.filter((k): k is Move => k.kind === 'move' && k.actor === spec.id).sort((x, y) => x.frame - y.frame);
      const poses = keys.filter((k): k is PoseKey => k.kind === 'pose' && k.actor === spec.id).sort((x, y) => x.frame - y.frame);
      const lines = keys.filter((k): k is Line => k.kind === 'line' && k.actor === spec.id).sort((x, y) => x.frame - y.frame);
      const jumps = keys.filter((k): k is JumpKey => k.kind === 'jump' && k.actor === spec.id).sort((x, y) => x.frame - y.frame);
      const ragdolls = keys.filter((k): k is RagdollKey => k.kind === 'ragdoll' && k.actor === spec.id).sort((x, y) => x.frame - y.frame);

      const sig = JSON.stringify([
        spec,
        moves,
        poses,
        lines,
        jumps,
        ragdolls.map((r) => [r.id, r.frame, r.impulse, r.includeRevive, r.fatal, r.baked?.durationFrames]),
      ]);

      if (!a) {
        const view = new StickmanView();
        view.setTheme(this.engine.settings.theme);
        const look = CAST.find((c) => c.id === spec.character);
        const wardrobe = look ? new Wardrobe(look, view) : undefined;
        this.engine.scene.add(view.group);
        const loco = new Locomotion(this.engine.terrain);
        const rig = new Rig(loco);
        const actions = new ActionMachine(loco, rig);
        a = {
          id: spec.id,
          spec,
          wardrobe,
          view,
          loco,
          rig,
          actions,
          scale: look?.scale ?? 1,
          frame: -1,
          signature: '',
          curActing: spec,
          poseStartFrame: 0,
          targetHeadingRad: spec.heading * rad,
          moves,
          poses,
          lines,
          jumps,
          ragdolls,
          commands: new Map(),
          gestures: new Map(),
          jumpMap: new Map(),
          ragdollMap: new Map(),
        };
        this.slots.set(spec.id, a);
      }

      if (sig !== a.signature || forceRebuild) {
        a.spec = spec;
        a.moves = moves;
        a.poses = poses;
        a.lines = lines;
        a.jumps = jumps;
        a.ragdolls = ragdolls;
        a.signature = sig;
        a.commands = new Map();
        let begin = 0;
        for (const m of moves) {
          if (m.frame > 0) a.commands.set(begin, m);
          begin = m.frame;
        }
        a.gestures = new Map(poses.map((p) => [p.frame, p]));
        a.jumpMap = new Map(jumps.map((j) => [j.frame, j]));
        a.ragdollMap = new Map(ragdolls.map((r) => [r.frame, r]));
        a.frame = -1;
      }
    }
  }

  private playSoundEffect(sound: Sound) {
    if (this.session.muted) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!this.audioCtx) this.audioCtx = new Ctx();
      const ctx = this.audioCtx;
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = ctx.currentTime;
      const freqMap: Record<Sound, number> = { bell: 880, whistle: 1320, click: 420, tap: 240 };
      osc.type = sound === 'bell' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freqMap[sound] ?? 520, t0);
      gain.gain.setValueAtTime(0.09, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.17);
    } catch {
      // Audio belum diizinkan browser
    }
  }

  /* ═══════════════════════ SIKLUS FRAME ENGINE ═══════════════════════ */

  beforeFrame(now: number) {
    let mapReloaded = false;
    const { theme: _mapTheme, ...mapGeomOnly } = this.session.file.map;
    const curMapHash = JSON.stringify(mapGeomOnly);
    if (curMapHash !== this.prevMapHash) {
      this.clearStageActors();
      this.sharedStageNav = null;
      this.engine.loadMapSpec(this.session.file.map);
      this.prevMapHash = curMapHash;
      this.camManager.invalidatePaths();
      mapReloaded = true;
    } else if (this.engine.settings.theme !== this.session.file.map.theme) {
      this.engine.set({ theme: this.session.file.map.theme });
    }

    if (this.session.project.id !== this.prevProjectId) {
      this.prevProjectId = this.session.project.id;
      this.clearStageActors();
      this.restoreWorkCameraFromProject();
      this.camManager.invalidatePaths();
    }

    const targetAspect =
      this.session.studioMode === 'animate' && this.session.viewMode === 'viewfinder'
        ? this.session.project.cinematography.aspect
        : 'window';
    if (this.engine.settings.aspect !== targetAspect) {
      this.engine.set({ aspect: targetAspect, letterbox: true });
    }

    // Transisi bersih saat berpindah antara Object/Camera Mode <-> Playtest <-> Joint Lab <-> Horse Lab
    if (this.session.studioMode !== this.prevStudioMode) {
      const prev = this.prevStudioMode;
      this.prevStudioMode = this.session.studioMode;
      this.engine.director.cancel();
      this.engine.world.targetMarker.visible = false;
      if (prev === 'jointlab') {
        this.jointLabStage.setVisible(false);
      }
      if (prev === 'horselab') {
        this.horseLabStage.setVisible(false);
        this.engine.cam.freeOrbitPivot = null;
      }
      if (this.session.studioMode === 'playtest') {
        this.engine.cam.freeOrbitPivot = null;
        if (!this.engine.restorePlaytestSnapshotForCurrentMap()) {
          const sp = this.session.file.map.spawn;
          this.engine.teleportTo(sp.x, sp.z, sp.headingDeg, sp.y ?? 0);
          if (this.engine.settings.follow) {
            this.engine.applyCameraPreset(
              this.engine.settings.cameraPreset,
              (sp.headingDeg * Math.PI) / 180 + Math.PI
            );
          }
        }
        this.engine.schedulePersist();
        this.engine.requestMouseLook();
      } else if (this.session.studioMode === 'jointlab') {
        this.engine.exitMouseLook();
        this.jointLabStage.setVisible(this.session.showOverlays);
        this.jointLabStage.focusCameraOnCharacterNow();
      } else if (this.session.studioMode === 'horselab') {
        this.engine.exitMouseLook();
        this.horseLabStage.setVisible(true);
        this.horseLabStage.applyCameraPresetNow();
      } else {
        this.engine.exitMouseLook();
        this.restoreWorkCameraFromProject();
      }
    }

    if (this.session.studioMode === 'playtest') {
      this.jointLabStage.setVisible(false);
      this.horseLabStage.setVisible(false);
      this.engine.cam.freeOrbitPivot = null;
      this.engine.view.group.visible = true;
      this.engine.horseView.group.visible = true;
      for (const s of this.slots.values()) s.view.group.visible = false;
      return;
    }

    this.engine.horseView.group.visible = false;

    if (this.session.studioMode === 'horselab') {
      this.jointLabStage.setVisible(false);
      this.engine.view.group.visible = false;
      for (const s of this.slots.values()) s.view.group.visible = false;
      this.horseLabStage.setVisible(true);
      this.horseLabStage.update(now);
      return;
    }

    // Di mode Studio & Joint Lab, Spectator MURNI berporos di mata kamera user sendiri (`follow = false`, `freeOrbitPivot = null`)!
    this.engine.cam.freeOrbitPivot = null;
    if (this.engine.cam.follow) {
      this.engine.cam.setFollow(false);
      this.engine.settings.follow = false;
    }

    if (this.session.studioMode === 'jointlab') {
      this.horseLabStage.setVisible(false);
      for (const s of this.slots.values()) s.view.group.visible = false;
      this.jointLabStage.update(now, this.session.showOverlays);
      return;
    }

    this.jointLabStage.setVisible(false);
    this.horseLabStage.setVisible(false);
    this.engine.view.group.visible = false;

    this.session.tick(now);
    this.syncStageActors(mapReloaded);

    const targetIntFrame = Math.floor(this.session.exactFrame);
    for (const s of this.slots.values()) {
      s.view.group.visible = true;
      s.view.setTheme(this.engine.settings.theme);
    }
    this.advanceAllSlotsToFrame(targetIntFrame);

    if (this.session.playing && targetIntFrame !== this.prevSoundFrame) {
      this.prevSoundFrame = targetIntFrame;
      for (const k of this.session.project.aiStage.keys) {
        if (k.kind === 'sound' && k.frame === targetIntFrame) this.playSoundEffect(k.sound);
      }
    }
  }

  afterPose() {
    if (this.session.studioMode !== 'animate') return;
    for (const s of this.slots.values()) {
      s.view.apply(s.loco, s.rig, 'idle');
      s.wardrobe?.update(s.rig);
    }
  }

  beforeCamera() {
    if (this.session.studioMode === 'animate' && this.session.viewMode === 'free') {
      this.saveWorkCameraToProject();
    }
  }

  resolveRenderCamera(_dt: number, viewportAspect: number) {
    if (this.session.studioMode === 'playtest') {
      this.camManager.helperGroup.visible = false;
      return null;
    }

    if (this.session.studioMode === 'jointlab' || this.session.studioMode === 'horselab') {
      this.camManager.helperGroup.visible = false;
      return {
        mainCamera: this.engine.cam.camera,
        pipCamera: null,
        dofFocus: 10,
        dofAperture: 0,
        motionBlur: 0,
        exposure: 0.1,
      };
    }

    const cin = this.session.project.cinematography;
    const activeShot = evaluateActiveShot(cin, this.session.exactFrame, this.locateActor);
    this.lastEvaluatedShot = activeShot;

    const showHelpersInFree = this.session.viewMode === 'free' && this.session.showOverlays;
    const activeThreeCam = this.camManager.sync({
      cameras: cin.cameras,
      activePose: activeShot,
      selectedCameraId: this.session.selectedCameraId,
      exactFrame: this.session.exactFrame,
      duration: this.session.project.duration,
      aspectKey: cin.aspect,
      viewportAspect,
      gizmoMode: this.session.gizmoMode,
      showOverlays: showHelpersInFree,
      darkTheme: this.session.file.map.theme === 'dark',
      locateActor: this.locateActor,
    });
    this.camManager.helperGroup.visible = showHelpersInFree;
    if (showHelpersInFree) {
      this.camManager.scaleGizmoForViewer(this.engine.cam.camera);
    }

    if (this.session.viewMode === 'viewfinder') {
      return {
        mainCamera: activeThreeCam,
        pipCamera: null,
        dofFocus: activeShot.resolvedFocusDist,
        dofAperture: activeShot.aperture,
        motionBlur: activeShot.motionBlur,
        exposure: activeShot.exposure,
      };
    }

    return {
      mainCamera: this.engine.cam.camera,
      pipCamera: this.session.showPiP ? activeThreeCam : null,
      dofFocus: activeShot.resolvedFocusDist,
      dofAperture: this.previewPostFxInFree ? activeShot.aperture : 0,
      motionBlur: 0,
      exposure: 0.1,
      hideHelpersForShot: (hidden: boolean) => {
        this.camManager.helperGroup.visible = hidden ? false : showHelpersInFree;
      },
    };
  }

  /* ═══════════════════════ INTERAKSI 3D VIEWPORT ═══════════════════════ */

  private onPointerDown(e: PointerEvent, ndc: THREE.Vector2, domEl: HTMLElement): boolean {
    if (this.session.studioMode === 'playtest') return false;

    if (this.session.studioMode === 'horselab') {
      if (e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey)) {
        if (this.horseLabStore.camPreset !== 'free') {
          this.horseLabStore.setCamPreset('free');
        }
        return false;
      }
      return true;
    }

    if (this.session.studioMode === 'jointlab') {
      if (e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey)) {
        if (this.jointLabStore.cameraMode !== 'free') {
          this.jointLabStore.setCameraMode('free');
        }
        return false;
      }
      return true;
    }

    const isOrbitBtn = e.button === 1 || e.button === 2 || (e.button === 0 && e.altKey);
    if (this.session.viewMode === 'viewfinder' && isOrbitBtn) {
      if (this.session.lockCameraToView) {
        e.preventDefault();
        this.session.pushUndoSnapshot();
        this.lockedViewDrag = 'orbit';
        domEl.setPointerCapture(e.pointerId);
        return true;
      } else {
        // Keluar dari kamera tepat di titik kamera aktif itu sendiri (`stepBack = false`), lalu langsung rotasi Spectator!
        this.session.setViewMode('free', false);
        return false;
      }
    }

    if (this.session.viewMode === 'free' && e.button === 0 && !e.altKey) {
      this.raycaster.setFromCamera(ndc, this.engine.cam.camera);
      const hit = this.camManager.raycastHelpers(this.raycaster);
      if (hit) {
        if (hit.kind === 'camera') {
          this.session.selectCamera(hit.cameraId);
          if (this.session.gizmoMode === 'select') this.session.setGizmoMode('moveEye');
          return true;
        }
        if (hit.kind === 'cameraTarget') {
          this.session.selectCamera(hit.cameraId);
          this.session.setGizmoMode('moveTarget');
          return true;
        }
        if (hit.kind === 'gizmo' && this.session.selectedCameraId) {
          const camId = this.session.selectedCameraId;
          const pose = this.session.evalCameraAtCurrentFrame(camId);
          const targetMode = this.session.gizmoMode === 'moveTarget' ? 'target' : 'eye';
          const startValue: V3 =
            targetMode === 'target'
              ? pose.aimMode === 'point'
                ? ([...pose.rawTarget] as V3)
                : ([...this.session.selectedCamera.target] as V3)
              : pose.aimMode === 'followActor'
                ? ([...this.session.selectedCamera.followOffset] as V3)
                : ([...pose.rawEye] as V3);

          const axisDir =
            hit.axis === 'x'
              ? new THREE.Vector3(1, 0, 0)
              : hit.axis === 'y'
                ? new THREE.Vector3(0, 1, 0)
                : new THREE.Vector3(0, 0, 1);

          const camDir = new THREE.Vector3();
          this.engine.cam.camera.getWorldDirection(camDir);
          const freePlane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir.negate(), hit.origin);
          const startPlanePt = new THREE.Vector3();
          if (!this.raycaster.ray.intersectPlane(freePlane, startPlanePt)) startPlanePt.copy(hit.origin);

          const startScalar =
            hit.axis === 'free' ? 0 : projectRayOntoAxisLine(this.raycaster.ray, hit.origin, axisDir);

          this.session.pushUndoSnapshot();
          this.activeGizmoDrag = {
            axis: hit.axis,
            cameraId: camId,
            targetMode,
            axisOrigin: hit.origin.clone(),
            axisDir,
            startScalar,
            startPlanePt,
            freePlane,
            startValue,
          };
          domEl.setPointerCapture(e.pointerId);
          return true;
        }
      }

      for (const slot of this.slots.values()) {
        if (!slot.view.group.visible) continue;
        if (this.raycaster.intersectObjects(slot.view.pickables, false).length > 0) {
          if (e.detail >= 2) this.focusWorkCameraOnActor(slot.id);
          return true;
        }
      }
      return true;
    }

    return false;
  }

  private onPointerMove(_e: PointerEvent, ndc: THREE.Vector2, dx: number, dy: number, _frameH: number): boolean {
    if (this.session.studioMode === 'jointlab' || this.session.studioMode === 'horselab') {
      return false;
    }

    if (this.lockedViewDrag !== 'none') {
      const activeCam = this.session.activeCameraAtPlayhead;
      const pose = this.session.evalCameraAtCurrentFrame(activeCam.id);
      const eye = new THREE.Vector3(...pose.rawEye);
      const tgt = new THREE.Vector3(...pose.rawTarget);

      // Putar arah pandang langsung dari titik mata kamera (First-Person Camera Look — tanpa panning!)
      const fwd = tgt.clone().sub(eye);
      const sph = new THREE.Spherical().setFromVector3(fwd);
      sph.theta -= dx * 0.0048;
      sph.phi = Math.max(0.08, Math.min(Math.PI - 0.08, sph.phi + dy * 0.0048));
      fwd.setFromSpherical(sph);
      const nextTgt: V3 = [
        +(eye.x + fwd.x).toFixed(2),
        +(eye.y + fwd.y).toFixed(2),
        +(eye.z + fwd.z).toFixed(2),
      ];
      this.session.updateCameraTransform(activeCam.id, {
        aimMode: 'point',
        eye: [eye.x, eye.y, eye.z],
        target: nextTgt,
      });
      this.camManager.invalidatePaths();
      return true;
    }

    if (this.activeGizmoDrag) {
      const gd = this.activeGizmoDrag;
      this.raycaster.setFromCamera(ndc, this.engine.cam.camera);
      const delta = new THREE.Vector3();

      if (gd.axis === 'free') {
        const curPt = new THREE.Vector3();
        if (!this.raycaster.ray.intersectPlane(gd.freePlane, curPt)) return true;
        delta.subVectors(curPt, gd.startPlanePt);
      } else {
        const curScalar = projectRayOntoAxisLine(this.raycaster.ray, gd.axisOrigin, gd.axisDir);
        delta.copy(gd.axisDir).multiplyScalar(curScalar - gd.startScalar);
      }

      const nextVal: V3 = [
        +(gd.startValue[0] + delta.x).toFixed(2),
        +(gd.startValue[1] + delta.y).toFixed(2),
        +(gd.startValue[2] + delta.z).toFixed(2),
      ];
      const cam = this.session.cameras.find((c) => c.id === gd.cameraId);
      if (cam) {
        if (gd.targetMode === 'target') {
          this.session.updateCameraTransform(cam.id, { target: nextVal });
        } else if (cam.aimMode === 'followActor') {
          this.session.updateCameraTransform(cam.id, { followOffset: nextVal });
        } else {
          this.session.updateCameraTransform(cam.id, { eye: nextVal });
        }
        this.camManager.invalidatePaths();
      }
      return true;
    }

    return false;
  }

  private onPointerUp(_e: PointerEvent): boolean {
    if (this.session.studioMode === 'jointlab' || this.session.studioMode === 'horselab') {
      return false;
    }
    if (this.lockedViewDrag !== 'none') {
      this.lockedViewDrag = 'none';
      return true;
    }
    if (this.activeGizmoDrag) {
      this.activeGizmoDrag = null;
      return true;
    }
    return false;
  }

  private onWheel(delta: number): boolean {
    if (this.session.studioMode === 'playtest' || this.session.studioMode === 'horselab') return false;
    if (this.session.studioMode === 'jointlab') {
      return this.jointLabStage.onWheel(delta);
    }

    // Di dalam Camera Viewfinder (0) saat Lock Camera to View = ON: scroll maju-mundur (dolly) kamera sepanjang arah bidiknya
    if (this.session.viewMode === 'viewfinder' && this.session.lockCameraToView) {
      const activeCam = this.session.activeCameraAtPlayhead;
      const pose = this.session.evalCameraAtCurrentFrame(activeCam.id);
      const eye = new THREE.Vector3(...pose.rawEye);
      const tgt = new THREE.Vector3(...pose.rawTarget);
      const fwd = tgt.clone().sub(eye).normalize();
      const step = -delta * 0.0045;
      eye.addScaledVector(fwd, step);
      tgt.addScaledVector(fwd, step);
      this.session.updateCameraTransform(activeCam.id, {
        aimMode: 'point',
        eye: [+eye.x.toFixed(2), +eye.y.toFixed(2), +eye.z.toFixed(2)],
        target: [+tgt.x.toFixed(2), +tgt.y.toFixed(2), +tgt.z.toFixed(2)],
      });
      this.camManager.invalidatePaths();
      return true;
    }

    // Di mode Spectator (`Free View`), origin berada di kamera user sendiri (`flyPos`), BUKAN entitas target —
    // sehingga scroll TIDAK melakukan zoom ke origin mana pun!
    return true;
  }

  dispose() {
    this.clearStageActors();
    this.jointLabStage.dispose();
    this.horseLabStage.dispose();
    this.camManager.dispose(this.engine.scene);
    if (this.engine.timeline) this.engine.timeline = null;
  }
}
