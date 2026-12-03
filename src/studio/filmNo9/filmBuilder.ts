/**
 * filmBuilder.ts — DSL Penyutradaraan Sinematik untuk Film Long-Form Rigmo Max ("NO. 9 TO NOWHERE").
 *
 * Mempermudah blocking multi-aktor (Manusia + Kuda + Naik/Turun + Ragdoll + Lompat),
 * dialog terukur bebas tumpang-tindih, efek suara, dan sinematografi 16:9 YouTube
 * (dolly, crane, OTS, tracking aktor/kuda, rack-focus DoF, dan camera shake benturan).
 */
import type { Expression } from '../../sim/face';
import type { HorseCoatId } from '../../sim/horseModel';
import type { DismountVariant } from '../../sim/horseRider';
import type { Gesture, Sound } from '../cast';
import type { CinemaAudioMood } from '../cinemaAudio';
import {
  CAM_PALETTE,
  createDefaultCamera,
  makeCurve,
  type ActorTargetBone,
  type CamCut,
  type CameraAimMode,
  type CurvePresetId,
  type RigmoCamera,
  type RigmoProject,
} from '../rigmoFormat';
import {
  FPS,
  type Actor,
  type HorseActor,
  type SceneKey,
  type V3,
} from '../scene';

export interface ShotSpec {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
  eye: V3;
  target?: V3;
  toEye?: V3;
  toTarget?: V3;
  aimMode?: CameraAimMode;
  actorId?: string | null;
  actorBone?: ActorTargetBone;
  followOffset?: V3;
  toFollowOffset?: V3;
  followLocal?: boolean;
  aimYawOffset?: number;
  toAimYawOffset?: number;
  aimPitchOffset?: number;
  toAimPitchOffset?: number;
  focal?: number;
  toFocal?: number;
  roll?: number;
  toRoll?: number;
  aperture?: number;
  smoothness?: number;
  curve?: Exclude<CurvePresetId, 'custom'>;
  shakeAtSec?: Array<{ sec: number; amp: number; freq?: number }>;
}

export class SceneBuilder {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly durationSec: number;
  readonly durationFrames: number;
  readonly audioMood: CinemaAudioMood;

  private actors: Actor[] = [];
  private horses: HorseActor[] = [];
  private keys: SceneKey[] = [];
  private cameras: RigmoCamera[] = [];
  private cuts: CamCut[] = [];
  private seq = 1;
  private workEye: V3 = [0, 6, 12];
  private workTarget: V3 = [0, 1.5, 0];

  constructor(opts: {
    id: string;
    title: string;
    summary: string;
    durationSec: number;
    audioMood: CinemaAudioMood;
    workEye: V3;
    workTarget: V3;
  }) {
    this.id = opts.id;
    this.title = opts.title;
    this.summary = opts.summary;
    this.durationSec = opts.durationSec;
    this.durationFrames = Math.round(opts.durationSec * FPS);
    this.audioMood = opts.audioMood;
    this.workEye = opts.workEye;
    this.workTarget = opts.workTarget;
  }

  private uid(prefix: string): string {
    return `${this.id}_${prefix}_${this.seq++}`;
  }

  f(sec: number): number {
    return Math.max(0, Math.min(this.durationFrames, Math.round(sec * FPS)));
  }

  addActor(spec: {
    id: string;
    character: string;
    name: string;
    x: number;
    z: number;
    y?: number;
    heading: number;
    pose?: Gesture;
    expression?: Expression;
  }) {
    this.actors.push({
      id: spec.id,
      character: spec.character,
      name: spec.name,
      x: spec.x,
      z: spec.z,
      ...(spec.y !== undefined ? { y: spec.y } : {}),
      heading: spec.heading,
      pose: spec.pose ?? 'idle',
      expression: spec.expression ?? 'neutral',
      left: 0,
      right: 0,
      head: 0,
    });
    return this;
  }

  addHorse(spec: {
    id: string;
    name: string;
    coat: HorseCoatId;
    x: number;
    z: number;
    y?: number;
    heading: number;
    initialRider?: string;
  }) {
    this.horses.push({
      id: spec.id,
      name: spec.name,
      coat: spec.coat,
      x: spec.x,
      z: spec.z,
      ...(spec.y !== undefined ? { y: spec.y } : {}),
      heading: spec.heading,
      ...(spec.initialRider ? { initialRider: spec.initialRider } : {}),
    });
    return this;
  }

  /**
   * Catatan penting `RigmoStage`: keyframe `move` di `startSec` memulai langkah menuju `endSec` (`toX, toZ`).
   * Method `walk()` ini otomatis memasang anchor awal (bila perlu) & titik tujuan tepat di `endSec`!
   */
  move(actor: string, arriveSec: number, x: number, z: number, heading: number, y?: number) {
    this.keys.push({
      kind: 'move',
      id: this.uid('mv'),
      frame: this.f(arriveSec),
      actor,
      x,
      z,
      ...(y !== undefined ? { y } : {}),
      heading,
    });
    return this;
  }

  pose(actor: string, atSec: number, pose: Gesture, expression: Expression = 'neutral', head = 0) {
    this.keys.push({
      kind: 'pose',
      id: this.uid('ps'),
      frame: this.f(atSec),
      actor,
      pose,
      expression,
      left: 0,
      right: 0,
      head,
    });
    return this;
  }

  line(actor: string, atSec: number, text: string) {
    this.keys.push({
      kind: 'line',
      id: this.uid('ln'),
      frame: this.f(atSec),
      actor,
      text,
    });
    return this;
  }

  jump(actor: string, atSec: number, opts?: { height?: number; power?: number; toX?: number; toZ?: number }) {
    this.keys.push({
      kind: 'jump',
      id: this.uid('jp'),
      frame: this.f(atSec),
      actor,
      ...(opts ?? {}),
    });
    return this;
  }

  ragdoll(
    actor: string,
    atSec: number,
    impulse: V3,
    includeRevive = true,
    hitPointOffset?: V3
  ) {
    this.keys.push({
      kind: 'ragdoll',
      id: this.uid('rg'),
      frame: this.f(atSec),
      actor,
      impulse,
      ...(hitPointOffset ? { hitPointOffset } : {}),
      includeRevive,
    });
    return this;
  }

  horseMove(
    horse: string,
    atSec: number,
    x: number,
    z: number,
    speed: number,
    opts?: { directVelocity?: boolean; spur?: boolean }
  ) {
    this.keys.push({
      kind: 'horseMove',
      id: this.uid('hm'),
      frame: this.f(atSec),
      horse,
      x,
      z,
      speed,
      ...(opts ?? {}),
    });
    return this;
  }

  horseAction(
    horse: string,
    atSec: number,
    action: 'rear' | 'jump' | 'slidingStop' | 'ragdoll' | 'stop',
    normalX?: number,
    normalZ?: number
  ) {
    this.keys.push({
      kind: 'horseAction',
      id: this.uid('ha'),
      frame: this.f(atSec),
      horse,
      action,
      ...(normalX !== undefined ? { normalX } : {}),
      ...(normalZ !== undefined ? { normalZ } : {}),
    });
    return this;
  }

  mount(actor: string, horse: string, atSec: number, mode: 'standing' | 'running' | 'immediate' = 'standing') {
    this.keys.push({
      kind: 'mount',
      id: this.uid('mt'),
      frame: this.f(atSec),
      actor,
      horse,
      mode,
    });
    return this;
  }

  dismount(
    actor: string,
    horse: string,
    atSec: number,
    opts?: { variant?: DismountVariant; hasThrottle?: boolean; isBraking?: boolean }
  ) {
    this.keys.push({
      kind: 'dismount',
      id: this.uid('dm'),
      frame: this.f(atSec),
      actor,
      horse,
      ...(opts ?? {}),
    });
    return this;
  }

  sound(atSec: number, sound: Sound, gain = 0.85) {
    this.keys.push({
      kind: 'sound',
      id: this.uid('fx'),
      frame: this.f(atSec),
      sound,
      gain,
    });
    return this;
  }

  addShot(s: ShotSpec) {
    const f0 = this.f(s.startSec);
    const f1 = this.f(s.endSec);
    const color = CAM_PALETTE[this.cameras.length % CAM_PALETTE.length];
    const resolvedAimMode: CameraAimMode = s.aimMode ?? (s.actorId ? 'lookActor' : 'point');
    // PENTING: pada mode `lookActor`/`followActor`, `target` adalah offset dari pusat tulang -> WAJIB default `[0, 0, 0]` (objek tepat di tengah!), BUKAN `[0, 1.2, 0]`!
    const tgt: V3 = s.target ?? (resolvedAimMode === 'point' ? [0, 1.2, 0] : [0, 0, 0]);
    const focal0 = s.focal ?? 35;
    const cam = createDefaultCamera(
      `${this.id}_${s.id}`,
      s.label,
      color,
      s.eye,
      tgt,
      focal0
    );
    cam.aimMode = resolvedAimMode;
    cam.actorId = s.actorId ?? null;
    cam.actorBone = s.actorBone ?? 'chest';
    cam.followOffset = s.followOffset ?? [0, 2.2, 5.0];
    cam.followLocal = !!s.followLocal;
    cam.aimYawOffset = s.aimYawOffset ?? 0;
    cam.aimPitchOffset = s.aimPitchOffset ?? 0;
    cam.smoothness = s.smoothness ?? 0.22;
    cam.roll = s.roll ?? 0;
    cam.aperture = s.aperture ?? 0.35;
    cam.autoFocus = true;

    const curve = makeCurve(s.curve ?? 'cubicInOut');
    cam.transformKeys = [
      {
        id: this.uid('tk'),
        frame: f0,
        eye: [...s.eye] as V3,
        aimMode: cam.aimMode,
        target: [...tgt] as V3,
        followOffset: [...cam.followOffset] as V3,
        followLocal: cam.followLocal,
        actorId: cam.actorId,
        actorBone: cam.actorBone,
        aimYawOffset: cam.aimYawOffset,
        aimPitchOffset: cam.aimPitchOffset,
        smoothness: cam.smoothness,
        curve,
      },
      {
        id: this.uid('tk'),
        frame: f1,
        eye: [...(s.toEye ?? s.eye)] as V3,
        aimMode: cam.aimMode,
        target: [...(s.toTarget ?? tgt)] as V3,
        followOffset: [...(s.toFollowOffset ?? cam.followOffset)] as V3,
        followLocal: cam.followLocal,
        actorId: cam.actorId,
        actorBone: cam.actorBone,
        aimYawOffset: s.toAimYawOffset ?? cam.aimYawOffset,
        aimPitchOffset: s.toAimPitchOffset ?? cam.aimPitchOffset,
        smoothness: cam.smoothness,
        curve: makeCurve('hold'),
      },
    ];

    if (s.toFocal !== undefined || s.toRoll !== undefined) {
      cam.lensKeys = [
        {
          id: this.uid('lk'),
          frame: f0,
          focal: focal0,
          roll: s.roll ?? 0,
          projection: 'perspective',
          curve,
        },
        {
          id: this.uid('lk'),
          frame: f1,
          focal: s.toFocal ?? focal0,
          roll: s.toRoll ?? s.roll ?? 0,
          projection: 'perspective',
          curve: makeCurve('hold'),
        },
      ];
    }

    if (s.shakeAtSec && s.shakeAtSec.length > 0) {
      cam.shakeKeys = [
        { id: this.uid('sk'), frame: f0, shake: 0, shakeFreq: 3, curve: makeCurve('linear') },
      ];
      for (const sh of s.shakeAtSec) {
        const sf = this.f(sh.sec);
        cam.shakeKeys.push(
          { id: this.uid('sk'), frame: Math.max(f0, sf - 2), shake: 0, shakeFreq: sh.freq ?? 11, curve: makeCurve('expoOut') },
          { id: this.uid('sk'), frame: sf, shake: sh.amp, shakeFreq: sh.freq ?? 12, curve: makeCurve('cubicOut') },
          { id: this.uid('sk'), frame: Math.min(f1, sf + 18), shake: 0, shakeFreq: 4, curve: makeCurve('hold') }
        );
      }
      cam.shakeKeys.sort((a, b) => a.frame - b.frame);
    }

    this.cameras.push(cam);
    this.cuts.push({
      id: this.uid('cut'),
      frame: f0,
      cameraId: cam.id,
      label: s.label,
    });
    return this;
  }

  build(): RigmoProject {
    const dx = this.workTarget[0] - this.workEye[0];
    const dy = this.workTarget[1] - this.workEye[1];
    const dz = this.workTarget[2] - this.workEye[2];
    const dist = Math.max(2, Math.hypot(dx, dy, dz));
    const yaw = Math.atan2(-dx, -dz);
    const pitch = Math.atan2(-dy, Math.hypot(dx, dz));

    return {
      id: this.id,
      title: this.title,
      summary: this.summary,
      fps: FPS,
      duration: this.durationFrames,
      workArea: [0, this.durationFrames],
      audioMood: this.audioMood,
      aiStage: {
        actors: this.actors,
        horses: this.horses,
        keys: this.keys.sort((a, b) => a.frame - b.frame),
      },
      cinematography: {
        aspect: '16:9',
        passepartout: 0.92,
        guides: 'thirds',
        workCamera: {
          eye: this.workEye,
          yaw: +yaw.toFixed(3),
          pitch: +pitch.toFixed(3),
          dist: +dist.toFixed(2),
          target: this.workTarget,
        },
        cameras: this.cameras,
        cuts: this.cuts.sort((a, b) => a.frame - b.frame),
      },
    };
  }
}
