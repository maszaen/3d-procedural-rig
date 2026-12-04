/**
 * cameraEval.ts — Evaluator Deterministik Multi-Channel untuk Kamera Rigmo Max.
 *
 * Mengevaluasi 4 channel independen pada frame pecahan `exactFrame`:
 *   1) Transform & Aim (`eye`, `aimMode`: point / lookActor / followActor, + Steadicam `smoothness` deterministik)
 *   2) Lens & Roll (`focal` mm <-> `fov`, `roll` deg, `projection`)
 *   3) Camera Shake (`shake` intensity 0..1, `shakeFreq` Hz dengan noise deterministik bebas kedip acak)
 *   4) Optics & Bokeh (`autoFocus`, `focusDist`, `aperture`, `motionBlur`, `exposure`)
 */
import { ASPECTS, type AspectKey } from '../sim/engine';
import type { Projection } from '../sim/cameraRig';
import {
  evalCurve,
  fovOfFocal,
  type ActorTargetBone,
  type CamCut,
  type CamLensKey,
  type CamOpticsKey,
  type CamShakeKey,
  type CamTransformKey,
  type CameraAimMode,
  type RigmoCamera,
  type RigmoCinematography,
} from './rigmoFormat';
import { FPS, type V3 } from './scene';

/** Tinggi sensor (mm) — sama dengan `SENSOR_H` di cameraRig (fov = 2·atan(H/2f)). */
const AUTOZOOM_SENSOR_H = 24;

export interface ActorPoseSample {
  x: number;
  y: number;
  z: number;
  headingRad: number;
  scale: number;
}

export type ActorLocator = (actorId: string, exactFrame: number) => ActorPoseSample | null;

export interface EvaluatedCameraPose {
  cameraId: string;
  cameraName: string;
  cutId: string;
  cutLabel: string;
  eye: V3;
  target: V3;
  rawEye: V3;
  rawTarget: V3;
  aimMode: CameraAimMode;
  actorId: string | null;
  actorBone: ActorTargetBone;
  followOffset: V3;
  followLocal: boolean;
  targetOffset: V3;
  aimYawOffset: number;
  aimPitchOffset: number;
  smoothness: number;
  focal: number;
  fov: number;
  roll: number;
  projection: Projection;
  shake: number;
  shakeFreq: number;
  autoFocus: boolean;
  focusDist: number;
  resolvedFocusDist: number;
  aperture: number;
  /** f-stop lensa fisik (undefined = model blur lama). */
  fstop?: number;
  motionBlur: number;
  exposure: number;
  aspect: AspectKey;
  aspectNumeric: number | null;
}

const DEG2RAD = Math.PI / 180;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Terapkan offset rotasi kamera (`yawDeg`, `pitchDeg`) mengelilingi titik mata `eye` sehingga objek yang diikuti bisa digeser bebas dari pusat frame. */
function applyAimRotationOffset(eye: V3, centerTarget: V3, yawDeg: number, pitchDeg: number): V3 {
  if (Math.abs(yawDeg) < 1e-4 && Math.abs(pitchDeg) < 1e-4) return centerTarget;
  const dx = centerTarget[0] - eye[0];
  const dy = centerTarget[1] - eye[1];
  const dz = centerTarget[2] - eye[2];
  const dist = Math.max(0.05, Math.hypot(dx, dy, dz));
  const baseYaw = Math.atan2(dx, dz);
  const basePitch = Math.asin(Math.max(-0.999, Math.min(0.999, dy / dist)));
  const finalYaw = baseYaw + yawDeg * DEG2RAD;
  const finalPitch = Math.max(-1.46, Math.min(1.46, basePitch + pitchDeg * DEG2RAD));
  const cp = Math.cos(finalPitch);
  return [
    eye[0] + cp * Math.sin(finalYaw) * dist,
    eye[1] + Math.sin(finalPitch) * dist,
    eye[2] + cp * Math.cos(finalYaw) * dist,
  ];
}

function boneOffsetY(bone: ActorTargetBone, scale: number): number {
  if (bone === 'head') return 1.53 * scale;
  if (bone === 'chest') return 1.22 * scale;
  return 0.94 * scale;
}

/** Cari pasangan keyframe pengapit `frame` pada array terurut. */
function bracketKeys<T extends { frame: number }>(keys: T[], frame: number): { a: T; b: T; u: number } | null {
  if (keys.length === 0) return null;
  if (frame <= keys[0].frame || keys.length === 1) return { a: keys[0], b: keys[0], u: 0 };
  const last = keys[keys.length - 1];
  if (frame >= last.frame) return { a: last, b: last, u: 0 };
  let lo = 0;
  let hi = keys.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].frame <= frame) lo = mid;
    else hi = mid;
  }
  const a = keys[lo];
  const b = keys[hi];
  const span = Math.max(1e-6, b.frame - a.frame);
  return { a, b, u: (frame - a.frame) / span };
}

/** Hitung posisi dunia `eye` & `target` dari sebuah sampel transform kamera (sebelum smoothing & shake). */
function resolveTransformSample(
  sample: {
    eye: V3;
    aimMode: CameraAimMode;
    target: V3;
    followOffset: V3;
    followLocal: boolean;
    actorId: string | null;
    actorBone: ActorTargetBone;
  },
  exactFrame: number,
  locateActor?: ActorLocator
): { eye: V3; target: V3 } {
  if ((sample.aimMode === 'lookActor' || sample.aimMode === 'followActor') && sample.actorId && locateActor) {
    const act = locateActor(sample.actorId, exactFrame);
    if (act) {
      const anchorY = act.y + boneOffsetY(sample.actorBone, act.scale);
      const tgt: V3 = [
        act.x + sample.target[0],
        anchorY + sample.target[1],
        act.z + sample.target[2],
      ];
      if (sample.aimMode === 'followActor') {
        const [ox, oy, oz] = sample.followOffset;
        let wx = ox;
        let wz = oz;
        if (sample.followLocal) {
          const c = Math.cos(act.headingRad);
          const s = Math.sin(act.headingRad);
          wx = ox * c + oz * s;
          wz = -ox * s + oz * c;
        }
        return {
          eye: [act.x + wx, act.y + oy, act.z + wz],
          target: tgt,
        };
      }
      return { eye: [...sample.eye] as V3, target: tgt };
    }
  }
  return { eye: [...sample.eye] as V3, target: [...sample.target] as V3 };
}

function evalRawTransformAt(
  cam: RigmoCamera,
  exactFrame: number,
  locateActor?: ActorLocator
): {
  eye: V3;
  target: V3;
  followOffset: V3;
  followLocal: boolean;
  targetOffset: V3;
  aimYawOffset: number;
  aimPitchOffset: number;
  smoothness: number;
  aimMode: CameraAimMode;
  actorId: string | null;
  actorBone: ActorTargetBone;
} {
  const br = bracketKeys<CamTransformKey>(cam.transformKeys, exactFrame);
  if (!br) {
    const res = resolveTransformSample(cam, exactFrame, locateActor);
    return {
      eye: res.eye,
      target: res.target,
      followOffset: [...cam.followOffset] as V3,
      followLocal: cam.followLocal,
      targetOffset: [...cam.target] as V3,
      aimYawOffset: cam.aimYawOffset ?? 0,
      aimPitchOffset: cam.aimPitchOffset ?? 0,
      smoothness: cam.smoothness,
      aimMode: cam.aimMode,
      actorId: cam.actorId,
      actorBone: cam.actorBone,
    };
  }
  const { a, b, u } = br;
  if (a === b || u <= 0) {
    const res = resolveTransformSample(a, exactFrame, locateActor);
    return {
      eye: res.eye,
      target: res.target,
      followOffset: [...a.followOffset] as V3,
      followLocal: a.followLocal,
      targetOffset: [...a.target] as V3,
      aimYawOffset: a.aimYawOffset ?? 0,
      aimPitchOffset: a.aimPitchOffset ?? 0,
      smoothness: a.smoothness,
      aimMode: a.aimMode,
      actorId: a.actorId,
      actorBone: a.actorBone,
    };
  }
  const k = evalCurve(u, a.curve);
  const posA = resolveTransformSample(a, exactFrame, locateActor);
  const posB = resolveTransformSample(b, exactFrame, locateActor);
  const pickB = k >= 0.999;
  const src = pickB ? b : a;
  return {
    eye: lerp3(posA.eye, posB.eye, k),
    target: lerp3(posA.target, posB.target, k),
    followOffset: lerp3(a.followOffset, b.followOffset, k),
    followLocal: src.followLocal,
    targetOffset: lerp3(a.target, b.target, k),
    aimYawOffset: lerp(a.aimYawOffset ?? 0, b.aimYawOffset ?? 0, k),
    aimPitchOffset: lerp(a.aimPitchOffset ?? 0, b.aimPitchOffset ?? 0, k),
    smoothness: lerp(a.smoothness, b.smoothness, k),
    aimMode: src.aimMode,
    actorId: src.actorId,
    actorBone: src.actorBone,
  };
}

/** Noise nilai mulus deterministik untuk Camera Shake (bebas random acak saat scrubbing!). */
function hash1(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return (x - Math.floor(x)) * 2 - 1;
}

function smoothNoise(t: number, seed: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash1(i + seed * 57.0), hash1(i + 1 + seed * 57.0), u);
}

function fbmShake(t: number, seed: number): number {
  return smoothNoise(t, seed) * 0.65 + smoothNoise(t * 2.13, seed + 11) * 0.35;
}

function stringSeed(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return (Math.abs(h) % 997) * 0.13;
}

/** Cari cut kamera yang aktif pada `exactFrame`. */
export function activeCutAt(cuts: CamCut[], exactFrame: number): CamCut | null {
  if (cuts.length === 0) return null;
  let chosen = cuts[0];
  for (const c of cuts) {
    if (c.frame <= exactFrame + 1e-5) chosen = c;
    else break;
  }
  return chosen;
}

/** Evaluasi satu `RigmoCamera` secara deterministik pada `exactFrame`. */
export function evaluateSingleCamera(
  cam: RigmoCamera,
  exactFrame: number,
  aspect: AspectKey,
  locateActor?: ActorLocator,
  cutStartFrame = 0,
  cutId = '',
  cutLabel = ''
): EvaluatedCameraPose {
  // 1. Evaluasi Transform + Steadicam Damping Deterministik (dimulai bersih sejak awal cut agar tidak menyeret kamera dari shot sebelumnya!)
  const rawNow = evalRawTransformAt(cam, exactFrame, locateActor);
  let rawEye = rawNow.eye;
  let rawTarget = rawNow.target;

  const sm = Math.max(0, Math.min(0.95, rawNow.smoothness));
  if (sm > 0.01 && (rawNow.aimMode === 'followActor' || rawNow.aimMode === 'lookActor')) {
    const startF = Math.max(0, Math.floor(cutStartFrame));
    const endInt = Math.floor(exactFrame);
    // Jendela filter 180 frame agar mulus sempurna bahkan pada smoothness tinggi (0.85+) & tetap instan (< 0.05 ms)
    const simFrom = Math.max(startF, endInt - 180);
    const init = evalRawTransformAt(cam, simFrom, locateActor);
    let sx = init.eye[0], sy = init.eye[1], sz = init.eye[2];
    let tx = init.target[0], ty = init.target[1], tz = init.target[2];
    // Boom kamera (`eye`) mengikuti lembut ala Steadicam, sementara gimbal head (`target`) lebih responsif
    // sehingga objek yang sedang berlari/berpacu tetap terkunci rapi di tengah (bebas keluar bingkai!)
    const alphaEye = 1 - Math.pow(sm, 0.32);
    const alphaTgt = Math.min(1, 1 - Math.pow(sm, 0.65) * 0.65);
    for (let f = simFrom + 1; f <= endInt; f++) {
      const st = evalRawTransformAt(cam, f, locateActor);
      if (rawNow.aimMode === 'followActor') {
        sx += (st.eye[0] - sx) * alphaEye;
        sy += (st.eye[1] - sy) * alphaEye;
        sz += (st.eye[2] - sz) * alphaEye;
      } else {
        sx = st.eye[0];
        sy = st.eye[1];
        sz = st.eye[2];
      }
      tx += (st.target[0] - tx) * alphaTgt;
      ty += (st.target[1] - ty) * alphaTgt;
      tz += (st.target[2] - tz) * alphaTgt;
    }
    rawEye = [sx, sy, sz];
    rawTarget = [tx, ty, tz];
  }

  // Terapkan Rotation Offset (Yaw° / Pitch°) setelah damping agar pusat tracking tetap halus,
  // lalu kamera memutar bingkai sesuai offset rotasi (default 0°, 0° = objek tepat di tengah kamera!).
  if (rawNow.aimMode === 'followActor' || rawNow.aimMode === 'lookActor') {
    rawTarget = applyAimRotationOffset(rawEye, rawTarget, rawNow.aimYawOffset, rawNow.aimPitchOffset);
  }

  // 2. Evaluasi Lens & Roll
  let focal = cam.focal;
  let roll = cam.roll;
  let projection = cam.projection;
  const brLens = bracketKeys<CamLensKey>(cam.lensKeys, exactFrame);
  if (brLens) {
    const { a, b, u } = brLens;
    const k = a === b ? 0 : evalCurve(u, a.curve);
    focal = lerp(a.focal, b.focal, k);
    roll = lerp(a.roll, b.roll, k);
    projection = (k >= 0.999 ? b : a).projection;
  }

  // 2b. Zoom otomatis berdasarkan jarak (gaya kamera siaran F1)
  if (cam.autoZoom && cam.autoZoom.frameHeight > 0 && (rawNow.aimMode === 'lookActor' || rawNow.aimMode === 'followActor')) {
    const d = Math.max(0.5, Math.hypot(rawEye[0] - rawTarget[0], rawEye[1] - rawTarget[1], rawEye[2] - rawTarget[2]));
    const want = (AUTOZOOM_SENSOR_H * d) / cam.autoZoom.frameHeight;
    focal = Math.max(cam.autoZoom.min ?? 14, Math.min(cam.autoZoom.max ?? 260, want));
  }

  // 3. Evaluasi Camera Shake
  let shake = cam.shake;
  let shakeFreq = cam.shakeFreq;
  const brShake = bracketKeys<CamShakeKey>(cam.shakeKeys, exactFrame);
  if (brShake) {
    const { a, b, u } = brShake;
    const k = a === b ? 0 : evalCurve(u, a.curve);
    shake = Math.max(0, lerp(a.shake, b.shake, k));
    shakeFreq = Math.max(0.5, lerp(a.shakeFreq, b.shakeFreq, k));
  }

  // 4. Evaluasi Optics & Bokeh DoF
  let autoFocus = cam.autoFocus;
  let focusDist = cam.focusDist;
  let aperture = cam.aperture;
  let motionBlur = cam.motionBlur;
  let exposure = cam.exposure;
  const brOpt = bracketKeys<CamOpticsKey>(cam.opticsKeys, exactFrame);
  if (brOpt) {
    const { a, b, u } = brOpt;
    const k = a === b ? 0 : evalCurve(u, a.curve);
    autoFocus = (k >= 0.5 ? b : a).autoFocus;
    focusDist = lerp(a.focusDist, b.focusDist, k);
    aperture = lerp(a.aperture, b.aperture, k);
    motionBlur = lerp(a.motionBlur, b.motionBlur, k);
    exposure = lerp(a.exposure, b.exposure, k);
  }

  // Terapkan Trauma / Handheld Shake Deterministik pada eye, target, & roll
  let eye: V3 = [...rawEye] as V3;
  let target: V3 = [...rawTarget] as V3;
  let finalRoll = roll;
  if (shake > 0.002) {
    const sec = exactFrame / FPS;
    const phase = sec * shakeFreq;
    const seed = stringSeed(cam.id);
    const ampPos = shake * shake * 0.22;
    const ampAim = shake * 0.28;
    const nx = fbmShake(phase, seed + 1.1);
    const ny = fbmShake(phase * 1.17, seed + 4.7);
    const nz = fbmShake(phase * 0.91, seed + 8.3);
    const nr = fbmShake(phase * 1.31, seed + 13.9);
    eye = [rawEye[0] + nx * ampPos, rawEye[1] + ny * ampPos * 0.85, rawEye[2] + nz * ampPos];
    target = [rawTarget[0] + nx * ampAim * 0.6, rawTarget[1] + ny * ampAim, rawTarget[2] + nz * ampAim * 0.6];
    finalRoll += nr * shake * 4.2;
  }

  const distToTarget = Math.max(0.4, Math.hypot(eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]));
  const resolvedFocusDist = autoFocus ? distToTarget : Math.max(0.4, focusDist);

  return {
    cameraId: cam.id,
    cameraName: cam.name,
    cutId,
    cutLabel,
    eye,
    target,
    rawEye,
    rawTarget,
    aimMode: rawNow.aimMode,
    actorId: rawNow.actorId,
    actorBone: rawNow.actorBone,
    followOffset: rawNow.followOffset,
    followLocal: rawNow.followLocal,
    targetOffset: rawNow.targetOffset,
    aimYawOffset: rawNow.aimYawOffset,
    aimPitchOffset: rawNow.aimPitchOffset,
    smoothness: rawNow.smoothness,
    focal,
    fov: fovOfFocal(focal),
    roll: finalRoll,
    projection,
    shake,
    shakeFreq,
    autoFocus,
    focusDist,
    resolvedFocusDist,
    aperture,
    fstop: cam.fstop,
    motionBlur,
    exposure,
    aspect,
    aspectNumeric: ASPECTS[aspect],
  };
}

/** Evaluasi kamera aktif berdasarkan `cinematography.cuts` pada `exactFrame`. */
export function evaluateActiveShot(
  cin: RigmoCinematography,
  exactFrame: number,
  locateActor?: ActorLocator
): EvaluatedCameraPose {
  const cut = activeCutAt(cin.cuts, exactFrame);
  const cam = cin.cameras.find((c) => c.id === cut?.cameraId) ?? cin.cameras[0];
  return evaluateSingleCamera(
    cam,
    exactFrame,
    cin.aspect,
    locateActor,
    cut?.frame ?? 0,
    cut?.id ?? '',
    cut?.label ?? cam.name
  );
}
