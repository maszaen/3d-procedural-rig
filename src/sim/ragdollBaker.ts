/**
 * ragdollBaker.ts — Offline / On-Demand Deterministic Ragdoll Keyframe Baker & O(1) Film Sampler.
 *
 * Mengapa modul ini penting untuk Produksi Film (`StudioStage` / Timeline 24fps):
 *  - Ragdoll di game berjalan maju real-time, sedangkan di editor film sutradara harus bisa menggeser jarum
 *    timeline (scrubbing) maju-mundur secara instan ke frame mana pun tanpa menghitung ulang fisika dari nol.
 *  - `bakeRagdollClip()` mengeksekusi `RagdollSim` (+ opsional `ReviveController`) secara deterministik pada
 *    120 Hz terhadap `Terrain` peta yang sebenarnya, lalu merekam `CompressedWorldPose` kompak di setiap frame
 *    film (default 24 fps).
 *  - `sampleBakedClip()` melakukan interpolasi mulus (`lerp` posisi + `slerp` kuaternion + preservasi panjang tulang)
 *    secara O(1) di frame berapa pun!
 */
import * as THREE from 'three';
import { FIXED_DT } from './engine';
import { Locomotion } from './locomotion';
import { Rig } from './rig';
import type { Terrain } from './terrain';
import { ActionMachine } from './actionMachine';
import { DEFAULT_ACTION_CONFIG, type ActionConfig } from './actionConfig';
import type { RestOrientation } from './ragdoll';
import {
  blendWorldPoses,
  createWorldPose,
  rebuildDerivedJoints,
  type WorldPose,
} from './worldPose';
import { clamp } from './mathx';

export type V3Tuple = [number, number, number];
export type Q4Tuple = [number, number, number, number];

/** Satu frame pose ragdoll terkompresi (dibulatkan 4 desimal agar file JSON film tetap ramping & presisi 0.1 mm). */
export interface BakedPoseFrame {
  pelvis: V3Tuple;
  torsoQ: Q4Tuple;
  headQ: Q4Tuple;
  kneeL: V3Tuple;
  kneeR: V3Tuple;
  ankleL: V3Tuple;
  ankleR: V3Tuple;
  toeL: V3Tuple;
  toeR: V3Tuple;
  elbowL: V3Tuple;
  elbowR: V3Tuple;
  handL: V3Tuple;
  handR: V3Tuple;
  groundY: number;
}

export interface BakedRagdollClip {
  fps: number;
  durationFrames: number;
  settleFrame: number;
  restOrientation: RestOrientation;
  includedRevive: boolean;
  /** Posisi & arah berdiri akhir setelah revive selesai (agar aktor film langsung nyambung jalan lagi!). */
  endPlacement: { x: number; z: number; y: number; heading: number };
  frames: BakedPoseFrame[];
}

export interface BakeRagdollParams {
  terrain: Terrain;
  startX: number;
  startZ: number;
  startY?: number;
  headingDeg?: number;
  initialVx?: number;
  initialVy?: number;
  initialVz?: number;
  impulse?: V3Tuple;
  hitPointOffset?: V3Tuple;
  includeRevive?: boolean;
  fatal?: boolean;
  fps?: number;
  maxSeconds?: number;
  config?: Partial<ActionConfig>;
  /** Opsional: bila membake langsung dari state aktor yang sedang berjalan di frame tertentu. */
  fromExistingPose?: WorldPose;
}

const r4 = (n: number) => Math.round(n * 10000) / 10000;
const packV3 = (v: THREE.Vector3): V3Tuple => [r4(v.x), r4(v.y), r4(v.z)];
const packQ4 = (q: THREE.Quaternion): Q4Tuple => [r4(q.x), r4(q.y), r4(q.z), r4(q.w)];

export function packWorldPose(wp: WorldPose): BakedPoseFrame {
  return {
    pelvis: packV3(wp.pelvis),
    torsoQ: packQ4(wp.torsoQ),
    headQ: packQ4(wp.headQ),
    kneeL: packV3(wp.knee[0]),
    kneeR: packV3(wp.knee[1]),
    ankleL: packV3(wp.ankle[0]),
    ankleR: packV3(wp.ankle[1]),
    toeL: packV3(wp.toe[0]),
    toeR: packV3(wp.toe[1]),
    elbowL: packV3(wp.elbow[0]),
    elbowR: packV3(wp.elbow[1]),
    handL: packV3(wp.hand[0]),
    handR: packV3(wp.hand[1]),
    groundY: r4(wp.groundY),
  };
}

export function unpackWorldPose(f: BakedPoseFrame, out: WorldPose): WorldPose {
  out.pelvis.set(f.pelvis[0], f.pelvis[1], f.pelvis[2]);
  out.torsoQ.set(f.torsoQ[0], f.torsoQ[1], f.torsoQ[2], f.torsoQ[3]).normalize();
  out.headQ.set(f.headQ[0], f.headQ[1], f.headQ[2], f.headQ[3]).normalize();
  out.knee[0].set(f.kneeL[0], f.kneeL[1], f.kneeL[2]);
  out.knee[1].set(f.kneeR[0], f.kneeR[1], f.kneeR[2]);
  out.ankle[0].set(f.ankleL[0], f.ankleL[1], f.ankleL[2]);
  out.ankle[1].set(f.ankleR[0], f.ankleR[1], f.ankleR[2]);
  out.toe[0].set(f.toeL[0], f.toeL[1], f.toeL[2]);
  out.toe[1].set(f.toeR[0], f.toeR[1], f.toeR[2]);
  out.elbow[0].set(f.elbowL[0], f.elbowL[1], f.elbowL[2]);
  out.elbow[1].set(f.elbowR[0], f.elbowR[1], f.elbowR[2]);
  out.hand[0].set(f.handL[0], f.handL[1], f.handL[2]);
  out.hand[1].set(f.handR[0], f.handR[1], f.handR[2]);
  out.groundY = f.groundY;
  rebuildDerivedJoints(out);
  return out;
}

const _poseA = createWorldPose();
const _poseB = createWorldPose();

/** Sampling O(1) klip ragdoll pada frame lokal pecahan `localFrame ∈ [0, clip.durationFrames]`. */
export function sampleBakedClip(clip: BakedRagdollClip, localFrame: number, out: WorldPose): WorldPose {
  const n = clip.frames.length;
  if (n === 0) return out;
  const f = clamp(localFrame, 0, n - 1);
  const i0 = Math.floor(f);
  const i1 = Math.min(n - 1, i0 + 1);
  const frac = f - i0;
  if (frac < 1e-4 || i0 === i1) {
    return unpackWorldPose(clip.frames[i0], out);
  }
  unpackWorldPose(clip.frames[i0], _poseA);
  unpackWorldPose(clip.frames[i1], _poseB);
  return blendWorldPoses(_poseA, _poseB, frac, out);
}

/**
 * Menjalankan simulasi ragdoll (+ opsional bangkit revive) secara headless & deterministik 120 Hz,
 * lalu mengembalikan objek `BakedRagdollClip` siap simpan ke file JSON scene / timeline keyframe!
 */
export function bakeRagdollClip(params: BakeRagdollParams): BakedRagdollClip {
  const fps = params.fps ?? 24;
  const includeRevive = params.includeRevive ?? !params.fatal;
  const maxSeconds = params.maxSeconds ?? 7.5;
  const ticksPerFrame = Math.max(1, Math.round(1 / (FIXED_DT * fps))); // 5 ticks @ 24fps

  const loco = new Locomotion(params.terrain);
  const headingRad = ((params.headingDeg ?? 0) * Math.PI) / 180;
  const g0 = params.startY ?? params.terrain.heightAt(params.startX, params.startZ, 0);
  loco.reset(params.startX, params.startZ, headingRad, g0);
  loco.vx = params.initialVx ?? 0;
  loco.vz = params.initialVz ?? 0;

  const rig = new Rig(loco);
  const machine = new ActionMachine(loco, rig);
  machine.config = {
    ...DEFAULT_ACTION_CONFIG,
    ...params.config,
    autoRevive: includeRevive,
    autoReviveFatal: includeRevive && !!params.fatal,
  };

  if (params.fromExistingPose) {
    unpackWorldPose(packWorldPose(params.fromExistingPose), machine.curWorldPose);
    unpackWorldPose(packWorldPose(params.fromExistingPose), machine.prevWorldPose);
  }

  // Bila startY berada di ketinggian di atas tanah (> 0.15 m), mulai dari udara/jatuh atau langsung ragdoll di udara!
  const floorUnder = params.terrain.heightAt(params.startX, params.startZ, 0);
  if (params.startY !== undefined && params.startY > floorUnder + 0.15) {
    machine.airX = params.startX;
    machine.airY = params.startY;
    machine.airZ = params.startZ;
    machine.airVx = params.initialVx ?? 0;
    machine.airVy = params.initialVy ?? 0;
    machine.airVz = params.initialVz ?? 0;
    machine.airHeading = headingRad;
    machine.state = 'airborne';
    // Geser curWorldPose naik setinggi startY - floorUnder
    const lift = params.startY - floorUnder;
    machine.curWorldPose.pelvis.y += lift;
    for (let i = 0; i < 2; i++) {
      machine.curWorldPose.knee[i].y += lift;
      machine.curWorldPose.ankle[i].y += lift;
      machine.curWorldPose.toe[i].y += lift;
      machine.curWorldPose.elbow[i].y += lift;
      machine.curWorldPose.hand[i].y += lift;
    }
    rebuildDerivedJoints(machine.curWorldPose);
  }

  const imp = params.impulse ?? [0, 0, 0];
  const hitPt: [number, number, number] | undefined = params.hitPointOffset
    ? [
        machine.curWorldPose.pelvis.x + params.hitPointOffset[0],
        machine.curWorldPose.pelvis.y + params.hitPointOffset[1],
        machine.curWorldPose.pelvis.z + params.hitPointOffset[2],
      ]
    : undefined;

  machine.applyImpact({
    vx: imp[0],
    vy: imp[1],
    vz: imp[2],
    hitPoint: hitPt,
    forceRagdoll: true,
    fatal: params.fatal,
  });

  const frames: BakedPoseFrame[] = [packWorldPose(machine.curWorldPose)];
  let settleFrame = -1;
  let restOrientation: RestOrientation = 'prone';
  const maxFrames = Math.ceil(maxSeconds * fps);

  for (let f = 1; f <= maxFrames; f++) {
    for (let k = 0; k < ticksPerFrame; k++) {
      machine.step(FIXED_DT);
      if (settleFrame < 0 && machine.ragdoll.settled) {
        settleFrame = f;
        restOrientation = machine.ragdoll.detectRestOrientation().orientation;
      }
    }
    frames.push(packWorldPose(machine.curWorldPose));

    if (includeRevive) {
      if (machine.state === 'grounded') break;
    } else if (machine.ragdoll.settled && settleFrame >= 0 && f >= settleFrame + Math.round(0.35 * fps)) {
      break;
    }
  }

  if (settleFrame < 0) {
    settleFrame = frames.length - 1;
    restOrientation = machine.ragdoll.detectRestOrientation().orientation;
  }

  const endHeadingDeg = Math.round((((loco.heading * 180) / Math.PI + 540) % 360) - 180);

  return {
    fps,
    durationFrames: frames.length - 1,
    settleFrame,
    restOrientation,
    includedRevive: includeRevive,
    endPlacement: {
      x: r4(loco.x),
      z: r4(loco.z),
      y: r4(loco.groundS.value),
      heading: endHeadingDeg,
    },
    frames,
  };
}
