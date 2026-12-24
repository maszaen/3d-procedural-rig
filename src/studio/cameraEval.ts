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
import { smoothNoise } from '../sim/mathx';
import type { Projection } from '../sim/cameraRig';
import {
  createDefaultCamera,
  evalCurve,
  fovOfFocal,
  type ActorRig,
  type ActorTargetBone,
  type CamAimKey,
  type CamCut,
  type CamLensKey,
  type CamPositionKey,
  type CamSmoothKey,
  type CamTrackKey,
  type CamOpticsKey,
  type CamShakeKey,
  type CameraAimMode,
  type ChannelCurves,
  type CurveSpec,
  type RigmoCamera,
  type RigmoCinematography,
} from './rigmoFormat';
import { aimsAround, positionsAround, takeAt, takePose } from './cameraTake';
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

/** Posisi dunia sebuah mesh aktor/kuda (`part` = jalur indeks anak) pada frame itu — dipasang oleh stage. */
export type PartLocator = (actorId: string, part: string, exactFrame: number, root: ActorPoseSample) => V3 | null;
let partLocator: PartLocator | null = null;
export function setPartLocator(fn: PartLocator | null) {
  partLocator = fn;
}
/** Daftar kandidat subjek untuk Smart Focus: [id, tinggi titik fokus relatif tanah (m, sebelum skala)]. */
let focusCandidates: (() => Array<[string, number]>) | null = null;
export function setFocusCandidates(fn: (() => Array<[string, number]>) | null) {
  focusCandidates = fn;
}

/** Titik jangkar target pada aktor: tulang baku (offset tinggi) atau mesh tertentu (`part:`). */
function anchorOf(actorId: string, bone: ActorTargetBone, frame: number, act: ActorPoseSample): V3 {
  if (bone.startsWith('part:') && partLocator) {
    const p = partLocator(actorId, bone.slice(5), frame, act);
    if (p) return p;
    return [act.x, act.y + 1.22 * act.scale, act.z];
  }
  return [act.x, act.y + boneOffsetY(bone, act.scale), act.z];
}

/** Titik yang dibidik pada sebuah benda, dan arah hadapnya (derajat). */
export function spotOf(actorId: string, bone: ActorTargetBone, frame: number, locate: ActorLocator): { at: V3; heading: number } | null {
  const act = locate(actorId, frame);
  return act ? { at: anchorOf(actorId, bone, frame, act), heading: (act.headingRad * 180) / Math.PI } : null;
}

/** Jarak fokus ke `focusObject` (aktor / mesh / Smart). null = tidak bisa ditentukan → pakai titik bidik. */
function focusObjectDist(obj: string, eye: V3, target: V3, focal: number, aspect: number, frame: number, locate?: ActorLocator): number | null {
  if (!locate) return null;
  const dist = (p: V3) => Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]);
  if (obj !== '__smart__') {
    const [id, bone] = obj.split('|');
    const act = locate(id, frame);
    if (!act) return null;
    return Math.max(0.4, dist(anchorOf(id, (bone as ActorTargetBone) || 'head', frame, act)));
  }
  // SMART: subjek paling dominan = paling dekat (besar di frame) × paling dekat ke tengah, dan berada DALAM frame
  const cands = focusCandidates?.() ?? [];
  const f = [target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]];
  const fl = Math.hypot(f[0], f[1], f[2]) || 1;
  f[0] /= fl; f[1] /= fl; f[2] /= fl;
  // kanan = f × up(0,1,0) → (−fz, 0, fx) dinormalisasi; atas = kanan × f
  let rx = -f[2], rz = f[0];
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl; rz /= rl;
  const ux = -rz * f[1], uy = rz * f[0] - rx * f[2], uz = rx * f[1];
  const tanV = 12 / Math.max(1, focal);
  const tanH = tanV * aspect;
  let best: { score: number; d: number } | null = null;
  for (const [id, h] of cands) {
    const act = locate(id, frame);
    if (!act) continue;
    const p: V3 = [act.x, act.y + h * act.scale, act.z];
    const v = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
    const depth = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
    if (depth < 0.3) continue;
    const nx = (v[0] * rx + v[2] * rz) / (depth * tanH);
    const ny = (v[0] * ux + v[1] * uy + v[2] * uz) / (depth * tanV);
    if (Math.abs(nx) > 1 || Math.abs(ny) > 1.15) continue;
    const center = 1 - 0.55 * Math.min(1, Math.hypot(nx * 0.85, ny));
    const score = center / depth;
    if (!best || score > best.score) best = { score, d: Math.hypot(v[0], v[1], v[2]) };
  }
  return best ? Math.max(0.4, best.d) : null;
}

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
  /** Track Smoothness efektif (−1 = otomatis dari `smoothness`). */
  trackSmoothness: number;
  /** Follow Rig: kamera juga membidik objek (Track To). */
  followTrack: boolean;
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

/* ───────── Posisi dan arah: dua baris key yang berdiri sendiri ───────── */

const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const from = (eye: V3, d: V3, dist = ROT_AIM_DIST): V3 => [eye[0] + d[0] * dist, eye[1] + d[1] * dist, eye[2] + d[2] * dist];

/** Aktor yang ditempel kamera. Bidikannya bereaksi lebih cepat daripada posisi kameranya. */
function rigAt(rig: ActorRig, follows: boolean, now: number, locate?: ActorLocator) {
  if (!rig.actorId || !locate) return null;
  const lag = follows ? Math.max(0, rig.followLag ?? 0) * 24 : 0, aimF = Math.max(0, now - lag * 0.35), posF = Math.max(0, now - lag);
  const act = locate(rig.actorId, aimF), body = lag > 0 ? locate(rig.actorId, posF) ?? act : act;
  return act && body ? { id: rig.actorId, act, aimF, body, posF } : null;
}

/** Posisi mata satu key pada frame `now`. */
function eyeOf(k: { eye: V3; rig?: ActorRig }, now: number, locate?: ActorLocator): V3 {
  const { rig } = k, at = rig ? rigAt(rig, true, now, locate) : null;
  if (!rig || !at) return [...k.eye];
  const [ox, oy, oz] = rig.followOffset, c = Math.cos(at.body.headingRad), s = Math.sin(at.body.headingRad);
  // Menempel pada satu bagian badan: ikut bagian itu, bukan akar aktornya.
  const base: V3 = rig.actorBone.startsWith('part:') ? anchorOf(at.id, rig.actorBone, at.posF, at.body) : [at.body.x, at.body.y, at.body.z];
  return add3(base, rig.followLocal ? [ox * c + oz * s, oy, -ox * s + oz * c] : [ox, oy, oz]);
}

/** Pengaturan aktor yang tersimpan di kamera itu sendiri, dipakai selama belum ada key. */
const baseRig = (cam: RigmoCamera): ActorRig => ({ actorId: cam.actorId, actorBone: cam.actorBone, followOffset: cam.followOffset, followLocal: cam.followLocal, followLag: cam.followLag, followTrack: cam.followTrack });

/** Rantai Smooth Path: kurva waktu yang melewati semua key tanpa berhenti. Kecepatan nol hanya di ujung rantainya. */
function spline<K extends { frame: number }>(keys: K[], ia: number, u: number, smooth: (i: number) => boolean, value: (i: number) => V3): V3 {
  const a = keys[ia], b = keys[ia + 1], va = value(ia), vb = value(ia + 1), span = b.frame - a.frame;
  const slope = (i: number): V3 => {
    if (i < 1 || i + 1 >= keys.length || !smooth(i - 1) || !smooth(i)) return [0, 0, 0];
    const p = i - 1 === ia ? va : value(i - 1), n = i + 1 === ia + 1 ? vb : value(i + 1), dt = Math.max(1e-6, keys[i + 1].frame - keys[i - 1].frame);
    return [(n[0] - p[0]) / dt, (n[1] - p[1]) / dt, (n[2] - p[2]) / dt];
  };
  const ma = slope(ia), mb = slope(ia + 1), u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = (u3 - 2 * u2 + u) * span, h01 = -2 * u3 + 3 * u2, h11 = (u3 - u2) * span;
  return [0, 1, 2].map((i) => h00 * va[i] + h10 * ma[i] + h01 * vb[i] + h11 * mb[i]) as V3;
}
const curveOf = (k: { curve: CurveSpec; chCurves?: ChannelCurves }, ch: string) => k.chCurves?.[ch] ?? k.curve;

/** Kamera yang sedang diterbangkan. Posenya langsung dari pilot, belum ada di data. */
export interface LiveCamera {
  id: string;
  eye: V3;
  /** tilt, pan, roll */
  rot: V3;
}
let live: LiveCamera | null = null;
export const setLiveCamera = (cam: LiveCamera | null) => void (live = cam);
/** Hitungan yang disimpan untuk nanti (suara angin, jalur kamera) memakai isi project, bukan pose yang sedang diterbangkan. */
export function fromProject<T>(run: () => T): T {
  const was = live;
  live = null;
  try {
    return run();
  } finally {
    live = was;
  }
}

/** Posisi kamera menurut baris Position pada frame `at`. Aktor yang ditempel dilihat pada frame `now`. */
export function eyeAt(cam: RigmoCamera, at: number, locate?: ActorLocator, now = at): V3 {
  if (live?.id === cam.id) return [...live.eye];
  const take = takeAt(cam, at);
  if (take) return takePose(take, at).eye;
  const keys = positionsAround(cam), br = bracketKeys<CamPositionKey>(keys, at);
  if (!br) return eyeOf({ eye: cam.eye, rig: cam.aimMode === 'followActor' ? baseRig(cam) : undefined }, now, locate);
  const { a, b, u } = br;
  if (a === b || u <= 0) return eyeOf(a, now, locate);
  if (curveOf(a, 'px').preset === 'smoothPath') return spline(keys, keys.indexOf(a), u, (i) => curveOf(keys[i], 'px').preset === 'smoothPath', (i) => eyeOf(keys[i], now, locate));
  const pa = eyeOf(a, now, locate), pb = eyeOf(b, now, locate);
  return [lerp(pa[0], pb[0], chK(u, a, 'px')), lerp(pa[1], pb[1], chK(u, a, 'py')), lerp(pa[2], pb[2], chK(u, a, 'pz'))];
}

type AimSource = Omit<CamAimKey, 'id' | 'frame' | 'curve'>;
/** Titik yang ditatap satu key. `own` = posisi kamera di frame key itu. */
function targetOf(k: AimSource, now: number, locate: ActorLocator | undefined, own: () => V3): V3 {
  if (k.aimMode === 'rotation') return from(own(), dirOfRot(k.rot?.[0] ?? 0, k.rot?.[1] ?? 0));
  const follows = k.aimMode === 'followActor', at = k.rig && k.aimMode !== 'point' ? rigAt(k.rig, follows, now, locate) : null;
  if (!k.rig || !at) return [...k.target];
  return follows && k.rig.followTrack === false ? add3(own(), k.target) : add3(anchorOf(at.id, k.rig.actorBone, at.aimF, at.act), k.target);
}

interface FreeAim {
  target: V3;
  rot: V3;
  targetOffset: V3;
  aimYawOffset: number;
  aimPitchOffset: number;
  smoothness: number;
  trackSmoothness: number;
  followTrack: boolean;
  aimMode: CameraAimMode;
  actorId: string | null;
  actorBone: ActorTargetBone;
}

/** Arah kamera menurut baris Aim pada frame `f`, dilihat dari `eye`. */
function aimAt(cam: RigmoCamera, f: number, eye: V3, locate?: ActorLocator): FreeAim {
  const keys = aimsAround(cam), br = bracketKeys<CamAimKey>(keys, f), take = takeAt(cam, f);
  const one = (k: AimSource): FreeAim => {
    const rot: V3 = [...(k.rot ?? [0, 0, 0])];
    return {
      target: targetOf(k, f, locate, () => eye), rot, targetOffset: [...k.target], aimYawOffset: k.aimYawOffset ?? 0, aimPitchOffset: k.aimPitchOffset ?? 0,
      smoothness: k.smoothness ?? cam.smoothness, trackSmoothness: k.trackSmoothness ?? -1, followTrack: k.rig?.followTrack !== false,
      aimMode: k.aimMode, actorId: k.rig ? k.rig.actorId : cam.actorId, actorBone: k.rig ? k.rig.actorBone : cam.actorBone,
    };
  };
  if (live?.id === cam.id) return one({ aimMode: 'rotation', target: [0, 0, 0], rot: live.rot });
  if (take && !take.aimByKeys) return one({ aimMode: 'rotation', target: [0, 0, 0], rot: takePose(take, f).rot });
  if (!br) return one({ ...cam, rig: baseRig(cam) });
  const { a, b, u } = br;
  if (a === b || u <= 0) return one(a);
  const k = evalCurve(u, a.curve), krx = chK(u, a, 'rx'), kry = chK(u, a, 'ry'), src = one(k >= 0.999 ? b : a);
  const ownEye = (q: CamAimKey) => eyeAt(cam, q.frame, locate, f), spot = (q: CamAimKey) => targetOf(q, f, locate, () => ownEye(q));
  const ra = a.rot ?? [0, 0, 0], rb = b.rot ?? [0, 0, 0], free = (q: CamAimKey) => q.aimMode === 'point' || q.aimMode === 'rotation';
  let rot: V3 = [lerp(ra[0], rb[0], krx), lerpDeg(ra[1], rb[1], kry), lerp(ra[2], rb[2], chK(u, a, 'rz'))], target: V3;
  const smooth = (i: number) => curveOf(keys[i], 'tx').preset === 'smoothPath', ia = keys.indexOf(a);
  if (a.aimMode === 'rotation' && b.aimMode === 'rotation') {
    if (smooth(ia)) {
      // Sudutnya yang dialirkan, jadi arahnya tetap benar walau posisinya berbelok di antara dua key.
      const open = (i: number): V3 => { const r = keys[i].rot ?? [0, 0, 0]; return [r[0], lerpDeg(ra[1], r[1], 1), r[2]]; };
      rot = spline(keys, ia, u, (i) => smooth(i) && keys[i].aimMode === 'rotation' && keys[i + 1].aimMode === 'rotation', open);
    }
    target = from(eye, dirOfRot(rot[0], rot[1]));
  } else if ((a.chCurves?.rx || a.chCurves?.ry) && free(a) && free(b)) {
    // Kurva Tilt dan Pan milik sendiri: arah pandang di kedua key yang dicampur, sama persis dengan kurva di Graph Editor.
    const ea = ownEye(a), eb = ownEye(b), ta = targetOf(a, f, locate, () => ea), tb = targetOf(b, f, locate, () => eb);
    const [axr, ayr] = rotOfDir(ea, ta), [bxr, byr] = rotOfDir(eb, tb), far = (p: V3, q: V3) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    target = from(eye, dirOfRot(lerp(axr, bxr, krx), lerpDeg(ayr, byr, kry)), Math.max(0.05, lerp(far(ea, ta), far(eb, tb), k)));
  } else {
    const ta = spot(a), tb = spot(b);
    target = [lerp(ta[0], tb[0], chK(u, a, 'tx')), lerp(ta[1], tb[1], chK(u, a, 'ty')), lerp(ta[2], tb[2], chK(u, a, 'tz'))];
  }
  if (smooth(ia) && !(a.aimMode === 'rotation' && b.aimMode === 'rotation')) {
    target = spline(keys, ia, u, smooth, (i) => spot(keys[i]));
    const [rx, ry] = rotOfDir(eye, target);
    rot = [rx, rot[1] + ((((ry - rot[1]) % 360) + 540) % 360) - 180, rot[2]];
  }
  const mix = (x: number | undefined, y: number | undefined, t: number, none = 0) => lerp(x ?? none, y ?? none, t);
  return {
    ...src, target, rot,
    targetOffset: [lerp(a.target[0], b.target[0], chK(u, a, 'tx')), lerp(a.target[1], b.target[1], chK(u, a, 'ty')), lerp(a.target[2], b.target[2], chK(u, a, 'tz'))],
    aimYawOffset: mix(a.aimYawOffset, b.aimYawOffset, kry), aimPitchOffset: mix(a.aimPitchOffset, b.aimPitchOffset, krx), smoothness: mix(a.smoothness, b.smoothness, k, cam.smoothness),
    trackSmoothness: a.trackSmoothness === undefined && b.trackSmoothness === undefined ? -1 : mix(a.trackSmoothness ?? b.trackSmoothness, b.trackSmoothness ?? a.trackSmoothness, k),
  };
}

/** Pose bebas kamera: posisi dan arah dari key-nya sendiri, sebelum Tracking, peredaman, dan guncangan. */
export function evalRawTransformAt(cam: RigmoCamera, exactFrame: number, locateActor?: ActorLocator): FreeAim & { eye: V3; followOffset: V3; followLocal: boolean } {
  const eye = eyeAt(cam, exactFrame, locateActor), br = bracketKeys<CamPositionKey>(cam.positionKeys, exactFrame);
  const ra = br?.a.rig ?? baseRig(cam), rb = br?.b.rig ?? ra, u = br && br.a !== br.b && br.u > 0 ? br : null;
  const offset = (i: number, ch: string) => lerp(ra.followOffset[i], rb.followOffset[i], u ? chK(u.u, u.a, ch) : 0);
  return { ...aimAt(cam, exactFrame, eye, locateActor), eye, followOffset: [offset(0, 'px'), offset(1, 'py'), offset(2, 'pz')], followLocal: ra.followLocal };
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
/* ───────── Track Tracking & Smoothness (keyframe sendiri, terpisah dari key kamera) ───────── */

export interface TrackState {
  aim: number;
  follow: number;
  /** Target Track To (rotasi/arah bidik kamera). */
  actorId: string | null;
  actorBone: ActorTargetBone;
  /** Target Follow Position (posisi mata kamera), independen dari Track To. */
  followActorId: string | null;
  followActorBone: ActorTargetBone;
  followOffset: V3;
  followLocal: boolean;
  aimYawOffset: number;
  aimPitchOffset: number;
}

/** Target Follow Position efektif pada satu key Tracking (key lama tanpa `followActorId` jatuh ke `actorId`). */
export function resolveFollowTarget(
  k: Pick<CamTrackKey, 'actorId' | 'actorBone' | 'followActorId' | 'followActorBone'>
): { actorId: string | null; actorBone: ActorTargetBone } {
  if (k.followActorId !== undefined) {
    return { actorId: k.followActorId, actorBone: k.followActorBone ?? 'chest' };
  }
  return { actorId: k.actorId, actorBone: k.actorBone };
}

/** Nilai Tracking terinterpolasi di frame itu (null = kamera belum punya key Tracking). */
export function evalTrackStateAt(cam: RigmoCamera, frame: number): TrackState | null {
  const br = bracketKeys<CamTrackKey>(cam.trackKeys ?? [], frame);
  if (!br) return null;
  const { a, b, u } = br;
  const one = a === b || u <= 0;
  const ka = one ? 0 : chK(u, a, 'aim');
  const kf = one ? 0 : chK(u, a, 'follow');
  const k = one ? 0 : evalCurve(u, a.curve);
  const pick = k >= 0.5 ? b : a;
  const fa = resolveFollowTarget(a);
  const fb = resolveFollowTarget(b);
  const fp = k >= 0.5 ? fb : fa;
  return {
    aim: lerp(a.aim, b.aim, ka),
    follow: lerp(a.follow, b.follow, kf),
    actorId: pick.actorId ?? a.actorId ?? b.actorId,
    actorBone: pick.actorId ? pick.actorBone : a.actorId ? a.actorBone : b.actorBone,
    followActorId: fp.actorId ?? fa.actorId ?? fb.actorId,
    followActorBone: fp.actorId ? fp.actorBone : fa.actorId ? fa.actorBone : fb.actorBone,
    followOffset: [lerp(a.followOffset[0], b.followOffset[0], kf), lerp(a.followOffset[1], b.followOffset[1], kf), lerp(a.followOffset[2], b.followOffset[2], kf)],
    followLocal: pick.followLocal,
    aimYawOffset: lerp(a.aimYawOffset, b.aimYawOffset, ka),
    aimPitchOffset: lerp(a.aimPitchOffset, b.aimPitchOffset, ka),
  };
}

/** Nilai Smoothness terinterpolasi di frame itu (0/0 bila belum ada key). */
export function evalSmoothAt(cam: RigmoCamera, frame: number): { position: number; track: number } {
  const br = bracketKeys<CamSmoothKey>(cam.smoothKeys ?? [], frame);
  if (!br) return { position: 0, track: 0 };
  const { a, b, u } = br;
  const one = a === b || u <= 0;
  return {
    position: one ? a.position : lerp(a.position, b.position, chK(u, a, 'smoothPos')),
    track: one ? a.track : lerp(a.track, b.track, chK(u, a, 'smoothTrack')),
  };
}

/** Titik bidik objek milik satu key Tracking (null = tanpa objek / objek tak ditemukan). */
function trackAimPoint(k: CamTrackKey, frame: number, locate?: ActorLocator): V3 | null {
  if (!k.actorId || !locate) return null;
  const act = locate(k.actorId, frame);
  return act ? anchorOf(k.actorId, k.actorBone, frame, act) : null;
}

/** Posisi kamera saat Follow untuk satu key Tracking = objek Follow + offset (ikut arah hadap bila `followLocal`). */
export function trackFollowEye(
  k: Pick<CamTrackKey, 'actorId' | 'actorBone' | 'followActorId' | 'followActorBone' | 'followOffset' | 'followLocal'>,
  frame: number,
  locate?: ActorLocator
): V3 | null {
  const tgt = resolveFollowTarget(k);
  if (!tgt.actorId || !locate) return null;
  const act = locate(tgt.actorId, frame);
  if (!act) return null;
  const base: V3 = tgt.actorBone.startsWith('part:') ? anchorOf(tgt.actorId, tgt.actorBone, frame, act) : [act.x, act.y, act.z];
  let [ox, oy, oz] = k.followOffset;
  if (k.followLocal) {
    const c = Math.cos(act.headingRad);
    const sn = Math.sin(act.headingRad);
    [ox, oz] = [ox * c + oz * sn, -ox * sn + oz * c];
  }
  return [base[0] + ox, base[1] + oy, base[2] + oz];
}

/** Arah dari `eye`: campur arah bebas `freeVec` ke arah objek `pt` dengan bobot `w` (putar mulus, bukan lompat). */
function blendAim(eye: V3, freeVec: V3, pt: V3, w: number): V3 {
  const tv: V3 = [pt[0] - eye[0], pt[1] - eye[1], pt[2] - eye[2]];
  const lf = Math.hypot(freeVec[0], freeVec[1], freeVec[2]) || 1;
  const lt = Math.hypot(tv[0], tv[1], tv[2]) || 1;
  const fa: V3 = [freeVec[0] / lf, freeVec[1] / lf, freeVec[2] / lf];
  const ta: V3 = [tv[0] / lt, tv[1] / lt, tv[2] / lt];
  const dot = Math.max(-1, Math.min(1, fa[0] * ta[0] + fa[1] * ta[1] + fa[2] * ta[2]));
  const ang = Math.acos(dot);
  let d: V3;
  if (ang < 1e-4) d = ta;
  else {
    const sA = Math.sin(ang);
    const w0 = Math.sin((1 - w) * ang) / sA;
    const w1 = Math.sin(w * ang) / sA;
    d = [fa[0] * w0 + ta[0] * w1, fa[1] * w0 + ta[1] * w1, fa[2] * w0 + ta[2] * w1];
  }
  const dist = lerp(lf, lt, w);
  return [eye[0] + d[0] * dist, eye[1] + d[1] * dist, eye[2] + d[2] * dist];
}

/** Pose sebelum peredaman: key kamera (bebas) lalu dicampur Tracking (follow → posisi, aim → arah). */
function rawAimAt(cam: RigmoCamera, frame: number, locate?: ActorLocator): { eye: V3; target: V3; aimW: number; yaw: number; pitch: number } {
  const r = evalRawTransformAt(cam, frame, locate);
  const freeVec: V3 = [r.target[0] - r.eye[0], r.target[1] - r.eye[1], r.target[2] - r.eye[2]];
  const br = bracketKeys<CamTrackKey>(cam.trackKeys ?? [], frame);
  if (!br) return { eye: r.eye, target: r.target, aimW: 0, yaw: 0, pitch: 0 };
  const { a, b, u } = br;
  const one = a === b || u <= 0;
  const ka = one ? 0 : chK(u, a, 'aim');
  const kf = one ? 0 : chK(u, a, 'follow');
  const aimW = Math.max(0, Math.min(1, lerp(a.aim, b.aim, ka)));
  const folW = Math.max(0, Math.min(1, lerp(a.follow, b.follow, kf)));
  let eye: V3 = r.eye;
  if (folW > 0.0001) {
    const fa = trackFollowEye(a, frame, locate);
    const fb = one ? fa : trackFollowEye(b, frame, locate);
    const fe = fa && fb ? ([lerp(fa[0], fb[0], kf), lerp(fa[1], fb[1], kf), lerp(fa[2], fb[2], kf)] as V3) : fa ?? fb;
    if (fe) eye = [lerp(r.eye[0], fe[0], folW), lerp(r.eye[1], fe[1], folW), lerp(r.eye[2], fe[2], folW)];
  }
  let target: V3 = [eye[0] + freeVec[0], eye[1] + freeVec[1], eye[2] + freeVec[2]];
  if (aimW > 0.0001) {
    const ta = trackAimPoint(a, frame, locate);
    const tb = one ? ta : trackAimPoint(b, frame, locate);
    const pt = ta && tb ? ([lerp(ta[0], tb[0], ka), lerp(ta[1], tb[1], ka), lerp(ta[2], tb[2], ka)] as V3) : ta ?? tb;
    if (pt) target = blendAim(eye, freeVec, pt, aimW);
  }
  return {
    eye,
    target,
    aimW,
    yaw: lerp(a.aimYawOffset, b.aimYawOffset, ka),
    pitch: lerp(a.aimPitchOffset, b.aimPitchOffset, ka),
  };
}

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

  const newTracking = !!(cam.trackKeys?.length || cam.smoothKeys?.length);
  if (newTracking) {
    // Sistem baru: key kamera = posisi/arah BEBAS; track Tracking & Smoothness punya keyframe sendiri.
    const now = rawAimAt(cam, exactFrame, locateActor);
    rawEye = now.eye;
    rawTarget = now.target;
    const sks = cam.smoothKeys ?? [];
    if (sks.some((k) => k.position > 0.01 || k.track > 0.01)) {
      const startF = Math.max(0, Math.floor(cutStartFrame));
      const endInt = Math.floor(exactFrame);
      const simFrom = Math.max(startF, endInt - 180);
      const init = rawAimAt(cam, simFrom, locateActor);
      let sx = init.eye[0], sy = init.eye[1], sz = init.eye[2];
      let tx = init.target[0], ty = init.target[1], tz = init.target[2];
      for (let f = simFrom + 1; f <= endInt; f++) {
        const st = rawAimAt(cam, f, locateActor);
        const sv = evalSmoothAt(cam, f);
        const aE = 1 - Math.pow(Math.max(0, Math.min(0.95, sv.position)), 0.32);
        const aT = 1 - Math.pow(Math.max(0, Math.min(0.95, sv.track)), 0.32);
        sx += (st.eye[0] - sx) * aE;
        sy += (st.eye[1] - sy) * aE;
        sz += (st.eye[2] - sz) * aE;
        tx += (st.target[0] - tx) * aT;
        ty += (st.target[1] - ty) * aT;
        tz += (st.target[2] - tz) * aT;
      }
      if (endInt >= simFrom + 1) {
        rawEye = [sx, sy, sz];
        rawTarget = [tx, ty, tz];
      }
    }
    if (now.aimW > 0.001 && (now.yaw || now.pitch)) {
      rawTarget = applyAimRotationOffset(rawEye, rawTarget, now.yaw * now.aimW, now.pitch * now.aimW);
    }
  } else {
    const sm = Math.max(0, Math.min(0.95, rawNow.smoothness));
    const tsm = rawNow.trackSmoothness >= 0 ? Math.min(0.95, rawNow.trackSmoothness) : -1;
    if ((sm > 0.01 || tsm > 0.01) && (rawNow.aimMode === 'followActor' || rawNow.aimMode === 'lookActor')) {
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
      // Track Smoothness terpisah (bila diisi) — kurva sama dengan posisi; kosong = perilaku lama (turunan smoothness)
      const alphaTgt = tsm >= 0 ? 1 - Math.pow(tsm, 0.32) : Math.min(1, 1 - Math.pow(sm, 0.65) * 0.65);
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
    if ((rawNow.aimMode === 'followActor' && rawNow.followTrack) || rawNow.aimMode === 'lookActor') {
      rawTarget = applyAimRotationOffset(rawEye, rawTarget, rawNow.aimYawOffset, rawNow.aimPitchOffset);
    }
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
  let resolvedFocusDist = autoFocus ? distToTarget : Math.max(0.4, focusDist);
  if (autoFocus && cam.focusObject) {
    const d = focusObjectDist(cam.focusObject, eye, target, focal, ASPECTS[aspect] ?? 16 / 9, exactFrame, locateActor);
    if (d !== null) resolvedFocusDist = d;
  }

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
    trackSmoothness: rawNow.trackSmoothness,
    followTrack: rawNow.followTrack,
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
    noCamCache = { key, cam: createDefaultCamera('__no_camera__', 'No camera yet', '#888888', w?.eye ?? [0, 3, 8], w?.target ?? [0, 1, 0]) };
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
  // Yang sedang diterbangkan selalu yang terlihat, walau shot-nya milik kamera lain.
  const flown = live && cin.cameras.find((c) => c.id === live?.id);
  const cam = flown || (cut && cin.cameras.find((c) => c.id === cut.cameraId)) || noCameraFallback(cin);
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
