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
  createDefaultCamera,
  evalCurve,
  fovOfFocal,
  type ActorTargetBone,
  type CamCut,
  type CamLensKey,
  type CamOpticsKey,
  type CamShakeKey,
  type CamTransformKey,
  type CameraAimMode,
  type ChannelCurves,
  type CurveSpec,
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
  /** Rotasi kamera efektif [X tilt, Y pan, Z roll] derajat (mode apa pun; mode `rotation` = nilai key). */
  rot: V3;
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
/** Progres kurva kanal `ch` (kurva kanal bila ada, selain itu kurva key). */
const chK = (u: number, key: { curve: CurveSpec; chCurves?: ChannelCurves }, ch: string) => evalCurve(u, key.chCurves?.[ch] ?? key.curve);
/** lerp sudut (derajat) lewat jalur terpendek */
const lerpDeg = (a: number, b: number, t: number) => a + (((((b - a) % 360) + 540) % 360) - 180) * t;
/** Arah pandang dari rotasi X (tilt, + = mendongak) & Y (pan, 0° = +z, 90° = +x). */
export function dirOfRot(rotX: number, rotY: number): V3 {
  const p = Math.max(-89.5, Math.min(89.5, rotX)) * DEG2RAD;
  const y = rotY * DEG2RAD;
  return [Math.cos(p) * Math.sin(y), Math.sin(p), Math.cos(p) * Math.cos(y)];
}
/** Rotasi X/Y (derajat) dari vektor eye→target. */
export function rotOfDir(eye: V3, target: V3): [number, number] {
  const dx = target[0] - eye[0];
  const dy = target[1] - eye[1];
  const dz = target[2] - eye[2];
  const h = Math.hypot(dx, dz);
  return [Math.atan2(dy, Math.max(1e-6, h)) / DEG2RAD, Math.atan2(dx, dz) / DEG2RAD];
}
/** Jarak titik bidik virtual mode `rotation` (untuk fokus otomatis & gizmo). */
const ROT_AIM_DIST = 12;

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
    followLag?: number;
    actorId: string | null;
    actorBone: ActorTargetBone;
    rot?: V3;
  },
  exactFrame: number,
  locateActor?: ActorLocator
): { eye: V3; target: V3 } {
  if (sample.aimMode === 'rotation') {
    const r = sample.rot ?? [0, 0, 0];
    const d = dirOfRot(r[0], r[1]);
    const e = sample.eye;
    return { eye: [...e] as V3, target: [e[0] + d[0] * ROT_AIM_DIST, e[1] + d[1] * ROT_AIM_DIST, e[2] + d[2] * ROT_AIM_DIST] };
  }
  if ((sample.aimMode === 'lookActor' || sample.aimMode === 'followActor') && sample.actorId && locateActor) {
    // time offset follow: bidikan (gimbal) bereaksi lebih cepat dari posisi kamera (boom/kendaraan)
    const lagF = sample.aimMode === 'followActor' ? Math.max(0, sample.followLag ?? 0) * 24 : 0;
    const act = locateActor(sample.actorId, Math.max(0, exactFrame - lagF * 0.35));
    const actEye = lagF > 0 ? locateActor(sample.actorId, Math.max(0, exactFrame - lagF)) ?? act : act;
    if (act && actEye) {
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
          const c = Math.cos(actEye.headingRad);
          const s = Math.sin(actEye.headingRad);
          wx = ox * c + oz * s;
          wz = -ox * s + oz * c;
        }
        return {
          eye: [actEye.x + wx, actEye.y + oy, actEye.z + wz],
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
  rot: V3;
} {
  const br = bracketKeys<CamTransformKey>(cam.transformKeys, exactFrame);
  const single = (src: RigmoCamera | CamTransformKey) => {
    const res = resolveTransformSample(src, exactFrame, locateActor);
    return {
      eye: res.eye,
      target: res.target,
      followOffset: [...src.followOffset] as V3,
      followLocal: src.followLocal,
      targetOffset: [...src.target] as V3,
      aimYawOffset: src.aimYawOffset ?? 0,
      aimPitchOffset: src.aimPitchOffset ?? 0,
      smoothness: src.smoothness,
      aimMode: src.aimMode,
      actorId: src.actorId,
      actorBone: src.actorBone,
      rot: [...(src.rot ?? [0, 0, 0])] as V3,
    };
  };
  if (!br) return single(cam);
  const { a, b, u } = br;
  if (a === b || u <= 0) return single(a);
  // progres TIAP KANAL dengan kurvanya sendiri (posisi X/Y/Z, rotasi X/Y/Z, bidik X/Y/Z)
  const kx = chK(u, a, 'px');
  const ky = chK(u, a, 'py');
  const kz = chK(u, a, 'pz');
  const ktx = chK(u, a, 'tx');
  const kty = chK(u, a, 'ty');
  const ktz = chK(u, a, 'tz');
  const krx = chK(u, a, 'rx');
  const kry = chK(u, a, 'ry');
  const krz = chK(u, a, 'rz');
  const k = evalCurve(u, a.curve);
  const posA = resolveTransformSample(a, exactFrame, locateActor);
  const posB = resolveTransformSample(b, exactFrame, locateActor);
  const pickB = k >= 0.999;
  const src = pickB ? b : a;
  const ra = a.rot ?? [0, 0, 0];
  const rb = b.rot ?? [0, 0, 0];
  const rot: V3 = [lerp(ra[0], rb[0], krx), lerpDeg(ra[1], rb[1], kry), lerp(ra[2], rb[2], krz)];
  const eye: V3 = [lerp(posA.eye[0], posB.eye[0], kx), lerp(posA.eye[1], posB.eye[1], ky), lerp(posA.eye[2], posB.eye[2], kz)];
  let target: V3;
  if (a.aimMode === 'rotation' && b.aimMode === 'rotation') {
    // dua key rotasi: arah pandang dari rotasi yang diinterpolasi per kanal (bukan lerp titik bidik)
    const d = dirOfRot(rot[0], rot[1]);
    target = [eye[0] + d[0] * ROT_AIM_DIST, eye[1] + d[1] * ROT_AIM_DIST, eye[2] + d[2] * ROT_AIM_DIST];
  } else if (
    (a.chCurves?.rx || a.chCurves?.ry) &&
    (a.aimMode === 'point' || a.aimMode === 'rotation') &&
    (b.aimMode === 'point' || b.aimMode === 'rotation')
  ) {
    // segmen Free Aim / Rotation dengan kurva Rot X/Y milik user: arah pandang = rotasi key A → key B diinterpolasi
    // per kanal (sama persis dengan kurva di Graph Editor). Mode ikut-aktor memakai Framing Offset (kurva yang sama).
    const [axr, ayr] = rotOfDir(posA.eye, posA.target);
    const [bxr, byr] = rotOfDir(posB.eye, posB.target);
    const dA = Math.hypot(posA.target[0] - posA.eye[0], posA.target[1] - posA.eye[1], posA.target[2] - posA.eye[2]);
    const dB = Math.hypot(posB.target[0] - posB.eye[0], posB.target[1] - posB.eye[1], posB.target[2] - posB.eye[2]);
    const dist = Math.max(0.05, lerp(dA, dB, k));
    const d = dirOfRot(lerp(axr, bxr, krx), lerpDeg(ayr, byr, kry));
    target = [eye[0] + d[0] * dist, eye[1] + d[1] * dist, eye[2] + d[2] * dist];
  } else {
    target = [lerp(posA.target[0], posB.target[0], ktx), lerp(posA.target[1], posB.target[1], kty), lerp(posA.target[2], posB.target[2], ktz)];
  }
  return {
    eye,
    target,
    followOffset: [lerp(a.followOffset[0], b.followOffset[0], kx), lerp(a.followOffset[1], b.followOffset[1], ky), lerp(a.followOffset[2], b.followOffset[2], kz)],
    followLocal: src.followLocal,
    targetOffset: [lerp(a.target[0], b.target[0], ktx), lerp(a.target[1], b.target[1], kty), lerp(a.target[2], b.target[2], ktz)],
    aimYawOffset: lerp(a.aimYawOffset ?? 0, b.aimYawOffset ?? 0, kry),
    aimPitchOffset: lerp(a.aimPitchOffset ?? 0, b.aimPitchOffset ?? 0, krx),
    smoothness: lerp(a.smoothness, b.smoothness, k),
    aimMode: src.aimMode,
    actorId: src.actorId,
    actorBone: src.actorBone,
    rot,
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
/** Shot yang aktif di frame ini; null = di luar shot mana pun (sebelum shot pertama / setelah `end`) → tanpa kamera. */
export function activeCutAt(cuts: CamCut[], exactFrame: number): CamCut | null {
  let idx = -1;
  for (let i = 0; i < cuts.length; i++) {
    if (cuts[i].frame <= exactFrame + 1e-5) idx = i;
    else break;
  }
  if (idx < 0) return null;
  const c = cuts[idx];
  const nextStart = cuts[idx + 1]?.frame ?? Infinity;
  const end = Math.min(c.end ?? Infinity, nextStart);
  return exactFrame < end - 1e-5 ? c : null;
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
    focal = lerp(a.focal, b.focal, a === b ? 0 : chK(u, a, 'focal'));
    roll = lerp(a.roll, b.roll, a === b ? 0 : chK(u, a, 'roll'));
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
    const same = a === b;
    shake = Math.max(0, lerp(a.shake, b.shake, same ? 0 : chK(u, a, 'shake')));
    shakeFreq = Math.max(0.5, lerp(a.shakeFreq, b.shakeFreq, same ? 0 : chK(u, a, 'shakeFreq')));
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
    const same = a === b;
    const k = same ? 0 : evalCurve(u, a.curve);
    autoFocus = (k >= 0.5 ? b : a).autoFocus;
    focusDist = lerp(a.focusDist, b.focusDist, same ? 0 : chK(u, a, 'focusDist'));
    aperture = lerp(a.aperture, b.aperture, same ? 0 : chK(u, a, 'aperture'));
    motionBlur = lerp(a.motionBlur, b.motionBlur, same ? 0 : chK(u, a, 'motionBlur'));
    exposure = lerp(a.exposure, b.exposure, same ? 0 : chK(u, a, 'exposure'));
  }

  // Mode rotation: roll Z dari rotasi (ditambah dutch roll lensa)
  if (rawNow.aimMode === 'rotation') roll += rawNow.rot[2];
  const [effRotX, effRotY] = rawNow.aimMode === 'rotation' ? [rawNow.rot[0], rawNow.rot[1]] : rotOfDir(rawEye, rawTarget);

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
    rot: [effRotX, effRotY, rawNow.aimMode === 'rotation' ? rawNow.rot[2] : roll],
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
    // kamera ber-f-stop fisik: key Aperture (kekuatan blur) menggerakkan f-stop (kebalikan fstopToBlur: blur = 17/N − 1.06)
    fstop:
      cam.fstop === undefined
        ? undefined
        : cam.opticsKeys.length === 0 || Math.abs(aperture - Math.max(0, 17 / Math.max(1, cam.fstop) - 1.06)) < 0.01
          ? cam.fstop
          : Math.max(1, Math.min(32, 17 / (Math.max(0, aperture) + 1.06))),
    motionBlur,
    exposure,
    aspect,
    aspectNumeric: ASPECTS[aspect],
  };
}

/** Evaluasi kamera aktif berdasarkan `cinematography.cuts` pada `exactFrame`. */
/** Project tanpa kamera: kamera maya dari pandangan kerja (tidak disimpan, tidak muncul di daftar). */
let noCamCache: { key: string; cam: RigmoCamera } | null = null;
export function noCameraFallback(cin: RigmoCinematography): RigmoCamera {
  const w = cin.workCamera;
  const key = JSON.stringify([w?.eye, w?.target]);
  if (!noCamCache || noCamCache.key !== key) {
    noCamCache = { key, cam: createDefaultCamera('__no_camera__', 'Belum ada kamera', '#888888', w?.eye ?? [0, 3, 8], w?.target ?? [0, 1, 0]) };
  }
  return noCamCache.cam;
}

export function evaluateActiveShot(
  cin: RigmoCinematography,
  exactFrame: number,
  locateActor?: ActorLocator
): EvaluatedCameraPose {
  const cut = activeCutAt(cin.cuts, exactFrame);
  // di luar shot = tanpa kamera (pandangan kerja), bukan kamera pertama
  const cam = (cut && cin.cameras.find((c) => c.id === cut.cameraId)) || noCameraFallback(cin);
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
