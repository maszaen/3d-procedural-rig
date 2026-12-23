/**
 * rigmoFormat.ts — Format File Mandiri `.rigmo` v2 ("1 File = 1 Map + Project List")
 *                  + Mesin Kurva Transisi Kamera (Easing Presets & Custom Cubic-Bezier)
 *                  + Paket Contoh Bawaan (Frontier Town, Parkour Stunt Arena, & Custom Rigmo Mart).
 */
import type { AspectKey } from '../sim/engine';
import type { Projection } from '../sim/cameraRig';
import { focalFromFov, fovFromFocal } from '../sim/cameraRig';
import type { RigmoMapSpec } from '../sim/customMap';
import { MAP_INFO, buildTerrain } from '../sim/world';
import { bakeRagdollClip } from '../sim/ragdollBaker';
import { buildSumbuTerakhir20mPack } from './sumbuTerakhir20m';
import { buildLastBloomPack, buildWildWestPack, buildBlackwoodPack, buildBeforeTheRopePack } from './wildWestPack';
import { buildDeadEyePack } from './deadEyePack';
import { buildGoldMinePack } from './goldMinePack';
import { buildWP07Pack, buildWP07FilmPack, WP07_FILM_TITLE } from './wPit07Pack';
import { buildNucleonWorldPack } from './nucleonWorldPack';
import { buildNp01Pack } from './np01Pack';
import { buildAssetLabPack } from './assetLabPack';
import { validActorPath } from './actorPath';
import { FPS, type Actor, type Film, type HorseActor, type SceneKey, type V3 } from './scene';

export const RIGMO_FORMAT_ID = 'rigmo-max' as const;
export const RIGMO_VERSION = 2 as const;

/* ═══════════════════════ 1. KURVA TRANSISI & CUBIC-BEZIER ═══════════════════════ */

export type CurvePresetId =
  | 'hold'
  | 'linear'
  | 'sineIn'
  | 'sineOut'
  | 'sineInOut'
  | 'cubicIn'
  | 'cubicOut'
  | 'cubicInOut'
  | 'quartOut'
  | 'expoIn'
  | 'expoOut'
  | 'expoInOut'
  | 'backOut'
  | 'smoothPath'
  | 'custom';

export type BezierTuple = [number, number, number, number];

export interface CurveSpec {
  preset: CurvePresetId;
  bezier: BezierTuple;
  customId?: string;
}

export interface CustomCurvePreset {
  id: string;
  name: string;
  bezier: BezierTuple;
}

export const CURVE_PRESETS: Array<{ id: Exclude<CurvePresetId, 'custom'>; label: string; group: string; bezier: BezierTuple }> = [
  { id: 'hold', label: 'Hold (Instant Cut)', group: 'Cut', bezier: [0, 0, 0, 0] },
  { id: 'linear', label: 'Linear', group: 'Basic', bezier: [0.0, 0.0, 1.0, 1.0] },
  { id: 'sineInOut', label: 'Sine In-Out', group: 'Smooth', bezier: [0.37, 0.0, 0.63, 1.0] },
  { id: 'sineOut', label: 'Sine Out', group: 'Smooth', bezier: [0.61, 1.0, 0.88, 1.0] },
  { id: 'sineIn', label: 'Sine In', group: 'Smooth', bezier: [0.12, 0.0, 0.39, 0.0] },
  { id: 'smoothPath', label: 'Smooth Path (Spline)', group: 'Cinema', bezier: [0.0, 0.0, 1.0, 1.0] },
  { id: 'cubicInOut', label: 'Cubic In-Out', group: 'Cinema', bezier: [0.65, 0.0, 0.35, 1.0] },
  { id: 'cubicOut', label: 'Cubic Out', group: 'Cinema', bezier: [0.33, 1.0, 0.68, 1.0] },
  { id: 'cubicIn', label: 'Cubic In', group: 'Cinema', bezier: [0.32, 0.0, 0.67, 0.0] },
  { id: 'quartOut', label: 'Quart Out (Brake)', group: 'Snappy', bezier: [0.25, 1.0, 0.5, 1.0] },
  { id: 'expoOut', label: 'Expo Out (Whip Stop)', group: 'Snappy', bezier: [0.16, 1.0, 0.3, 1.0] },
  { id: 'expoInOut', label: 'Expo In-Out', group: 'Snappy', bezier: [0.87, 0.0, 0.13, 1.0] },
  { id: 'expoIn', label: 'Expo In (Whip Start)', group: 'Snappy', bezier: [0.7, 0.0, 0.84, 0.0] },
  { id: 'backOut', label: 'Overshoot (Handheld)', group: 'Organic', bezier: [0.34, 1.38, 0.64, 1.0] },
];

export function makeCurve(preset: Exclude<CurvePresetId, 'custom'> = 'cubicInOut'): CurveSpec {
  const found = CURVE_PRESETS.find((p) => p.id === preset) ?? CURVE_PRESETS[5];
  return { preset: found.id, bezier: [...found.bezier] as BezierTuple };
}

/** Evaluator Cubic-Bezier 1D waktu -> progres menggunakan Newton-Raphson + bisection fallback (presisi After Effects / CSS). */
export function evalCubicBezier(t: number, [x1, y1, x2, y2]: BezierTuple): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sampleDerivX = (u: number) => (3 * ax * u + 2 * bx) * u + cx;
  const sampleY = (u: number) => ((ay * u + by) * u + cy) * u;

  let u = t;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(u) - t;
    if (Math.abs(err) < 1e-6) return sampleY(u);
    const d = sampleDerivX(u);
    if (Math.abs(d) < 1e-6) break;
    u = Math.min(1, Math.max(0, u - err / d));
  }
  let lo = 0;
  let hi = 1;
  u = t;
  for (let i = 0; i < 12; i++) {
    const x = sampleX(u);
    if (Math.abs(x - t) < 1e-6) break;
    if (t > x) lo = u;
    else hi = u;
    u = 0.5 * (lo + hi);
  }
  return sampleY(u);
}

export function evalCurve(t: number, curve: CurveSpec | undefined): number {
  if (!curve) return t;
  if (curve.preset === 'hold') return t >= 1 ? 1 : 0;
  if (curve.preset === 'linear' || curve.preset === 'smoothPath') return Math.max(0, Math.min(1, t));
  return evalCubicBezier(Math.max(0, Math.min(1, t)), curve.bezier);
}

/* ═══════════════════════ 2. SKEMA SINEMATOGRAFI MULTI-CHANNEL ═══════════════════════ */

/** `rotation` = orientasi bebas langsung dari rotasi X (tilt), Y (pan), Z (roll) dalam derajat — tanpa titik bidik. */
export type CameraAimMode = 'point' | 'lookActor' | 'followActor' | 'rotation';
/** Titik target pada aktor/kuda: tulang baku, atau `part:<jalur indeks anak>` = mesh mana pun (dipilih lewat eyedropper). */
export type ActorTargetBone = 'head' | 'chest' | 'pelvis' | `part:${string}`;
export type CamChannel = 'transform' | 'lens' | 'shake' | 'optics' | 'track' | 'smooth';
export type CompositionGuide = 'none' | 'thirds' | 'center' | 'golden';

/**
 * Kurva per kanal: kunci = nama kanal (lihat `CHANNELS_OF`), nilai = kurva transisi dari key ini ke key berikutnya.
 * Kanal tanpa entri memakai `curve` milik key (kurva default).
 */
export type ChannelCurves = Partial<Record<string, CurveSpec>>;

/** Kanal yang bisa diberi kurva sendiri, per jenis track. */
export const CHANNELS_OF: Record<CamChannel, Array<{ id: string; label: string }>> = {
  transform: [
    { id: 'px', label: 'Pos X' },
    { id: 'py', label: 'Pos Y' },
    { id: 'pz', label: 'Pos Z' },
    { id: 'rx', label: 'Rot X (tilt)' },
    { id: 'ry', label: 'Rot Y (pan)' },
    { id: 'rz', label: 'Rot Z (roll)' },
    { id: 'tx', label: 'Aim X' },
    { id: 'ty', label: 'Aim Y' },
    { id: 'tz', label: 'Aim Z' },
  ],
  lens: [
    { id: 'focal', label: 'Focal' },
    { id: 'roll', label: 'Dutch Roll' },
  ],
  shake: [
    { id: 'shake', label: 'Amplitude' },
    { id: 'shakeFreq', label: 'Frequency' },
  ],
  optics: [
    { id: 'focusDist', label: 'Focus Dist' },
    { id: 'aperture', label: 'Aperture' },
    { id: 'motionBlur', label: 'Motion Blur' },
    { id: 'exposure', label: 'Exposure' },
  ],
  track: [
    { id: 'aim', label: 'Track To (bidik)' },
    { id: 'follow', label: 'Follow Position' },
  ],
  smooth: [
    { id: 'smoothPos', label: 'Smooth Posisi' },
    { id: 'smoothTrack', label: 'Smooth Bidik' },
  ],
};

export interface CamTransformKey {
  id: string;
  frame: number;
  eye: V3;
  /** Rotasi kamera [X tilt, Y pan, Z roll] derajat — dipakai saat `aimMode === 'rotation'`. Y 0° = menghadap +z. */
  rot?: V3;
  chCurves?: ChannelCurves;
  aimMode: CameraAimMode;
  /** Saat `point` = koordinat dunia target; saat `lookActor`/`followActor` = offset posisi (m) terhadap pusat tulang aktor (default `[0,0,0]` = tepat di tengah). */
  target: V3;
  /** Offset posisi kamera terhadap aktor saat `followActor`. */
  followOffset: V3;
  /** Bila true, `followOffset` ikut berputar mengikuti arah hadap aktor. */
  followLocal: boolean;
  /** Time offset follow (detik): kamera mengikuti posisi aktor `followLag` detik sebelumnya (operator bereaksi telat), bidikan 35% dari itu. */
  followLag?: number;
  /** Follow Position TANPA Track To: arah pandang tetap = `target` sebagai vektor relatif dari mata. Default true. */
  followTrack?: boolean;
  /** Track Smoothness (peredaman arah bidik) 0..0.95; kosong = turunan `smoothness` (perilaku lama). */
  trackSmoothness?: number;
  actorId: string | null;
  actorBone: ActorTargetBone;
  /** Offset rotasi horizontal bidikan kamera (derajat, `0°` = objek tepat di tengah horizontal; `+` geser kamera kiri -> objek ke kanan frame). */
  aimYawOffset?: number;
  /** Offset rotasi vertikal bidikan kamera (derajat, `0°` = objek tepat di tengah vertikal; `+` kamera mendongak -> objek ke bawah frame). */
  aimPitchOffset?: number;
  /** Kelembutan / redaman gerak kamera (0 = instan tajam, 0.85 = sangat berbobot / floating). */
  smoothness: number;
  curve: CurveSpec;
}

export interface CamLensKey {
  id: string;
  frame: number;
  focal: number;
  roll: number;
  projection: Projection;
  curve: CurveSpec;
  chCurves?: ChannelCurves;
}

export interface CamShakeKey {
  id: string;
  frame: number;
  /** 0 = tenang, 1 = guncangan kuat */
  shake: number;
  /** Frekuensi getaran Hz (mis. 2.5 = handheld dokumenter, 14 = benturan keras / ledakan) */
  shakeFreq: number;
  curve: CurveSpec;
  chCurves?: ChannelCurves;
}

export interface CamOpticsKey {
  id: string;
  frame: number;
  autoFocus: boolean;
  focusDist: number;
  aperture: number;
  motionBlur: number;
  exposure: number;
  curve: CurveSpec;
  chCurves?: ChannelCurves;
}

/**
 * Key TRACKING (track sendiri, terpisah dari key kamera): kamera dihitung dulu dari key kamera (posisi & arah bebas),
 * lalu dicampur ke objek sesuai bobot — `aim` (Track To: arah membidik objek) & `follow` (posisi ikut objek).
 * Bobot diinterpolasi dengan kurva antar key → masuk/lepas tracking mulus.
 */
export interface CamTrackKey {
  id: string;
  frame: number;
  /** 0 = arah bebas (ikut key kamera), 1 = membidik objek penuh */
  aim: number;
  /** 0 = posisi bebas (ikut key kamera), 1 = posisi ikut objek penuh */
  follow: number;
  /** Target Track To (rotasi/arah bidik); sekaligus fallback Follow Position untuk key lama. */
  actorId: string | null;
  actorBone: ActorTargetBone;
  /** Target khusus Follow Position (opsional; undefined = ikut `actorId` untuk kompatibilitas file lama). */
  followActorId?: string | null;
  followActorBone?: ActorTargetBone;
  /** Offset posisi kamera terhadap objek saat follow (m); `followLocal` = ikut arah hadap objek. */
  followOffset: V3;
  followLocal: boolean;
  /** Offset rotasi bidikan (derajat) saat Track To — objek bisa ditaruh di luar tengah frame. */
  aimYawOffset: number;
  aimPitchOffset: number;
  curve: CurveSpec;
  chCurves?: ChannelCurves;
}

/** Key SMOOTHNESS (track sendiri): peredaman gerak posisi & arah bidik kamera (0 = tajam … 0.92 = sangat berbobot). */
export interface CamSmoothKey {
  id: string;
  frame: number;
  position: number;
  track: number;
  curve: CurveSpec;
  chCurves?: ChannelCurves;
}

export interface RigmoCamera {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  locked: boolean;
  /* Nilai dasar ketika channel terkait belum punya keyframe */
  eye: V3;
  /** Rotasi dasar [X tilt, Y pan, Z roll] derajat (mode `rotation`). */
  rot?: V3;
  aimMode: CameraAimMode;
  target: V3;
  followOffset: V3;
  followLocal: boolean;
  followLag?: number;
  /** Follow Position TANPA Track To: arah pandang tetap = `target` sebagai vektor relatif dari mata. Default true. */
  followTrack?: boolean;
  /** Track Smoothness (peredaman arah bidik) 0..0.95; kosong = turunan `smoothness` (perilaku lama). */
  trackSmoothness?: number;
  actorId: string | null;
  actorBone: ActorTargetBone;
  /** Offset rotasi bidikan (derajat) saat `followActor`/`lookActor` agar objek bisa ditaruh di luar tengah frame (`0, 0` = center). */
  aimYawOffset?: number;
  aimPitchOffset?: number;
  smoothness: number;
  focal: number;
  roll: number;
  projection: Projection;
  shake: number;
  shakeFreq: number;
  /**
   * Objek fokus untuk Auto-Focus: `null` = titik bidik; `aktorId` (kepala); `aktorId|part:<jalur>` = mesh tertentu;
   * `__smart__` = otomatis memilih subjek paling dominan di frame.
   */
  focusObject?: string | null;
  autoFocus: boolean;
  focusDist: number;
  aperture: number;
  motionBlur: number;
  exposure: number;
  /* 4 Track Keyframe Independen */
  transformKeys: CamTransformKey[];
  lensKeys: CamLensKey[];
  shakeKeys: CamShakeKey[];
  opticsKeys: CamOpticsKey[];
  /** Track Tracking (Track To / Follow) — kosong = perilaku lama (mode di key kamera). */
  trackKeys?: CamTrackKey[];
  /** Track Smoothness — kosong = perilaku lama (smoothness di key kamera). */
  smoothKeys?: CamSmoothKey[];
  /**
   * Zoom otomatis ala siaran F1: focal dihitung dari jarak kamera→aktor agar subjek selalu mengisi `frameHeight` meter
   * tinggi bingkai (jauh = zoom in, dekat = zoom out). Hanya untuk `lookActor`/`followActor`; menimpa lens key.
   */
  autoZoom?: { frameHeight: number; min?: number; max?: number };
  /** f-stop lensa asli → DOF fisik (CoC dari focal, f-stop, jarak fokus). Kosong = model blur lama (`aperture`). */
  fstop?: number;
}

/** Semua kanal keyframe kamera (urutan tampilan timeline). */
export const CAM_CHANNELS: CamChannel[] = ['transform', 'lens', 'shake', 'optics', 'track', 'smooth'];
export type AnyCamKey = { id: string; frame: number; curve: CurveSpec; chCurves?: ChannelCurves };
/** Array key milik kanal (Tracking/Smoothness dibuat bila belum ada) — dimutasi langsung. */
export function camKeysOf(cam: RigmoCamera, ch: CamChannel): AnyCamKey[] {
  if (ch === 'transform') return cam.transformKeys;
  if (ch === 'lens') return cam.lensKeys;
  if (ch === 'shake') return cam.shakeKeys;
  if (ch === 'optics') return cam.opticsKeys;
  if (ch === 'track') return (cam.trackKeys ??= []);
  return (cam.smoothKeys ??= []);
}
/** Semua daftar key kamera (tanpa membuat array baru) — untuk geser/retime/lompat keyframe. */
export function allCamKeyLists(cam: RigmoCamera): Array<Array<{ frame: number }>> {
  return [cam.transformKeys, cam.lensKeys, cam.shakeKeys, cam.opticsKeys, cam.trackKeys ?? [], cam.smoothKeys ?? []];
}

export interface CamCut {
  id: string;
  /** frame mulai shot */
  frame: number;
  /** frame selesai (eksklusif); kosong = sampai shot berikutnya / akhir scene. Di luar shot = tanpa kamera. */
  end?: number;
  cameraId: string;
  label: string;
}

/** Frame selesai efektif shot ke-i (eksklusif): `end` bila diisi, dibatasi awal shot berikutnya & durasi scene. */
export function cutEndFrame(cuts: CamCut[], i: number, duration: number) {
  const next = cuts[i + 1]?.frame ?? duration;
  return Math.max(cuts[i].frame + 1, Math.min(cuts[i].end ?? next, next));
}

export interface WorkCameraState {
  eye?: V3;
  yaw: number;
  pitch: number;
  dist: number;
  target: V3;
}

/**
 * Slow-motion / speed ramp milik user (frame FILM). Laju simulasi turun dari 1 ke `rate` selama `rampIn` frame sebelum
 * `f0` (mengikuti `curveIn`), tahan `rate` di [f0, f1], lalu naik kembali ke 1 selama `rampOut` frame (`curveOut`).
 */
export interface TimeWarp {
  id: string;
  f0: number;
  f1: number;
  /** laju waktu simulasi (0.1 = 10× lebih lambat; 1 = normal; >1 = dipercepat) */
  rate: number;
  rampIn: number;
  rampOut: number;
  curveIn: CurveSpec;
  curveOut: CurveSpec;
  label?: string;
}

/**
 * Klip konten motion 2D / 2.5D pada Timeline:
 *   • `full2d`   : layar penuh 2D/2.5D — engine melewati render 3D sepenuhnya (`hide3D: true`, ringan) & menjeda jam simulasi 3D selama klip berlangsung sehingga klip bisa di-insert/shift/append tanpa merusak sinkronisasi kamera 3D.
 *   • `overlay3d`: motion grafis / HUD / callout 2D yang digambar transparan di atas render 3D aktif.
 */
export type MotionClipMode = 'full2d' | 'overlay3d';

export interface MotionClip2D {
  id: string;
  sceneId: string;
  label: string;
  mode: MotionClipMode;
  f0: number;
  f1: number;
  color?: string;
}

export interface RigmoCinematography {
  /** true = kamera/cut/slow-mo sudah diedit user → build ulang dari kode TIDAK menimpanya (override disimpan). */
  userEdited?: boolean;
  /** ISO waktu simpan override user (untuk memilih versi terbaru lokal vs file proyek). */
  savedAt?: string;
  /** Tanda tangan kamera KODE saat override user dibuat: bila kode berubah sesudahnya, versi kode yang dipakai. */
  codeSig?: string;
  /** Slow-mo / speed ramp (milik user; dari kode bila belum diedit). Menggantikan `aiStage.timeWarp`. */
  timeWarps?: TimeWarp[];
  /** Daftar klip motion 2D / 2.5D di timeline (bisa digeser, di-trim, di-insert shift, atau di-append di akhir). */
  motionClips?: MotionClip2D[];
  aspect: AspectKey;
  passepartout: number;
  guides: CompositionGuide;
  workCamera: WorkCameraState;
  cameras: RigmoCamera[];
  cuts: CamCut[];
}

export interface AudioTrack {
  url: string;
  /** Route this recording directly to the output, bypassing ducking and master dynamics. */
  direct?: boolean;
  f0: number;
  f1: number;
  gain: number;
  fadeIn: number;
  fadeOut: number;
  /** mulai dari detik ke-n di dalam file */
  offset?: number;
}

export interface RigmoProject {
  id: string;
  title: string;
  /** Judul scene diganti user (menang atas judul dari kode untuk scene bawaan). */
  titleEdited?: boolean;
  summary: string;
  fps: number;
  duration: number;
  workArea: [number, number];
  /** Koreografi panggung buatan AI (dipisahkan aman dari kamera agar revisi AI tidak menimpa kamera user!). */
  aiStage: {
    actors: Actor[];
    horses?: HorseActor[];
    keys: SceneKey[];
    /** Slow-motion: [frame awal, frame akhir, laju waktu simulasi (0.1 = 10×lebih lambat)]. */
    timeWarp?: Array<[number, number, number]>;
    /** Efek peluru: ditembakkan dari kuda/aktor `from` di frame `f0`, mengenai `to` di frame `f1` (bisa diikuti kamera sebagai aktor 'bullet'). */
    fx?: Array<
      | { kind: 'bullet'; f0: number; f1: number; from: string; to: string }
      /** Geser mesh bernama (mis. daun pintu kandang) sejauh dz (sumbu z dunia) dari frame f0 ke f1. */
      | { kind: 'slideDoor'; f0: number; f1: number; name: string; dz: number }
    >;
    /** Trek audio rekaman (render film): musik (ikut duck saat dialog) & ambience. Frame awal/akhir, fade (detik). */
    music?: AudioTrack[];
    ambience?: AudioTrack[];
  };
  /** Play a premixed soundtrack in the viewport in place of procedural scoring. */
  previewRecordedMix?: boolean;
  /** Level of the optional air rush driven by the active camera's travel speed. */
  cameraWind?: number;
  /** Mood soundtrack & atmosfer opsional untuk Cinema Audio Engine per scene. */
  audioMood?: 'frontier' | 'ranch' | 'chase' | 'mystery' | 'saloon' | 'mine' | 'climax' | 'epilogue';
  /** 100% kontrol penuh sinematografi milik User. */
  cinematography: RigmoCinematography;
  /** Keyframe sendi buatan USER per aktor (offset di atas pose procedural) — lihat `anim/animRig.ts`. */
  actorAnim?: import('./anim/animRig').ProjectActorAnim;
}

export interface RigmoFile {
  format: typeof RIGMO_FORMAT_ID;
  version: typeof RIGMO_VERSION;
  savedAt: string;
  title: string;
  map: RigmoMapSpec;
  customCurvePresets: CustomCurvePreset[];
  activeProjectId: string;
  projects: RigmoProject[];
  /** Id project (dokumen) di penyimpanan: `pack:<packId>` = project bawaan, `doc_…` = project buatan user. */
  docId?: string;
  /** Project bawaan dari paket kode: scene kode dibangun ulang tiap dibuka lalu digabung dengan simpanan user. */
  packId?: string;
  /** Judul project diganti user (menang atas judul dari kode). */
  userTitle?: boolean;
  /** Map project diganti user dari aset map (menang atas map dari kode). */
  mapOverride?: boolean;
  /** Scene bawaan yang dihapus user (tidak dimunculkan lagi saat paket dibangun ulang). */
  removedSceneIds?: string[];
  /** Aset pemeran custom yang dipakai di project ini (salinan, agar tampil sama di komputer lain). */
  castAssets?: import('./castAssets').CastAsset[];
}

export const CAM_PALETTE = ['#B8B8B8', '#A6A6A6', '#969696', '#C4C4C4', '#8A8A8A', '#B0B0B0'];

let uidSeq = 1;
export function rigmoId(prefix = 'rm'): string {
  return `${prefix}_${Date.now().toString(36)}_${(uidSeq++).toString(36)}`;
}

export function createDefaultCamera(
  id: string,
  name: string,
  color: string,
  eye: V3 = [-6.5, 2.4, 8.5],
  target: V3 = [0, 1.25, 0],
  focal = 35
): RigmoCamera {
  const dist = Math.hypot(eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]) || 8;
  return {
    id,
    name,
    color,
    visible: true,
    locked: false,
    eye: [...eye] as V3,
    aimMode: 'point',
    target: [...target] as V3,
    followOffset: [-2.5, 1.6, 4.5],
    followLocal: false,
    actorId: null,
    actorBone: 'chest',
    aimYawOffset: 0,
    aimPitchOffset: 0,
    smoothness: 0.18,
    focal,
    roll: 0,
    projection: 'perspective',
    shake: 0,
    shakeFreq: 6,
    autoFocus: true,
    focusDist: +dist.toFixed(2),
    aperture: 6,
    motionBlur: 0,
    exposure: 0.1,
    transformKeys: [],
    lensKeys: [],
    shakeKeys: [],
    opticsKeys: [],
  };
}

/* ═══════════════════════ 3. KONVERSI FILM LEGACY -> RIGMO PROJECT ═══════════════════════ */

export function convertLegacyFilmToProject(film: Film, idOverride?: string, summary = ''): RigmoProject {
  const camKeys = film.keys
    .filter((k): k is Extract<SceneKey, { kind: 'camera' }> => k.kind === 'camera')
    .sort((a, b) => a.frame - b.frame);
  const nonCamKeys = film.keys.filter((k) => k.kind !== 'camera');

  const cameras: RigmoCamera[] = [];
  const cuts: CamCut[] = [];
  let aspect: AspectKey = '16:9';

  if (camKeys.length === 0) {
    const firstActor = film.actors[0];
    const tx = firstActor ? firstActor.x : 0;
    const ty = (firstActor?.y ?? 0) + 1.25;
    const tz = firstActor ? firstActor.z : 0;
    const cam = createDefaultCamera('cam_1', 'Cam 01 · Main', CAM_PALETTE[0], [tx - 4.5, ty + 1.2, tz + 6.5], [tx, ty, tz], 35);
    cameras.push(cam);
    cuts.push({ id: rigmoId('cut'), frame: 0, cameraId: cam.id, label: 'Main Wide' });
  } else {
    const firstLens = camKeys[0].lens;
    aspect = !firstLens || firstLens.aspect === 'window' ? '16:9' : firstLens.aspect;

    // Setiap shot mendapat Entitas Kamera 3D tersendiri yang bersih agar keyframe Start -> End
    // masing-masing shot tidak pernah saling tumpang-tindih lintas lokasi!
    camKeys.forEach((ck, idx) => {
      const nextFrame = camKeys[idx + 1]?.frame ?? film.duration;
      const endF = Math.max(ck.frame + 1, nextFrame - 1);
      const focalStart = +focalFromFov(ck.fov).toFixed(1);
      const camNum = String(idx + 1).padStart(2, '0');
      const shortName = ck.label.split('·')[0].trim();

      const cam = createDefaultCamera(
        `cam_${idx + 1}`,
        `Camera.${camNum} (${shortName})`,
        CAM_PALETTE[idx % CAM_PALETTE.length],
        ck.eye,
        ck.target,
        Math.round(focalStart)
      );
      cam.roll = ck.lens?.roll ?? 0;
      cam.aperture = ck.lens?.aperture ?? 6;
      cam.focusDist = ck.lens?.focusDist ?? 8;
      cam.autoFocus = ck.lens?.autoFocus ?? false;
      cam.exposure = ck.lens?.exposure ?? 0.1;
      cameras.push(cam);

      cuts.push({
        id: `cut_${idx + 1}`,
        frame: ck.frame,
        cameraId: cam.id,
        label: ck.label,
      });

      const hasMove = !!ck.to;
      cam.transformKeys.push({
        id: rigmoId('ctk'),
        frame: ck.frame,
        eye: [...ck.eye] as V3,
        aimMode: 'point',
        target: [...ck.target] as V3,
        followOffset: [-2.5, 1.5, 4.0],
        followLocal: false,
        actorId: null,
        actorBone: 'head',
        smoothness: 0.14,
        curve: hasMove ? makeCurve('cubicInOut') : makeCurve('hold'),
      });

      if (ck.to && endF > ck.frame) {
        cam.transformKeys.push({
          id: rigmoId('ctk'),
          frame: endF,
          eye: [...ck.to.eye] as V3,
          aimMode: 'point',
          target: [...ck.to.target] as V3,
          followOffset: [-2.5, 1.5, 4.0],
          followLocal: false,
          actorId: null,
          actorBone: 'head',
          smoothness: 0.14,
          curve: makeCurve('hold'),
        });
        const focalEnd = +focalFromFov(ck.to.fov).toFixed(1);
        if (Math.abs(focalEnd - focalStart) > 0.3) {
          cam.lensKeys.push(
            {
              id: rigmoId('clk'),
              frame: ck.frame,
              focal: focalStart,
              roll: ck.lens?.roll ?? 0,
              projection: ck.lens?.projection ?? 'perspective',
              curve: makeCurve('cubicInOut'),
            },
            {
              id: rigmoId('clk'),
              frame: endF,
              focal: focalEnd,
              roll: ck.lens?.roll ?? 0,
              projection: ck.lens?.projection ?? 'perspective',
              curve: makeCurve('hold'),
            }
          );
        }
      }
    });
  }

  // Posisi awal Spectator (Free View) diletakkan tepat 1.2m di belakang Kamera Pembuka (`cameras[0]`),
  // sehingga saat keluar dari kamera (0), user langsung berdiri di tempat yang SAMA melihat wujud kamera di depannya!
  const c0 = cameras[0];
  const dx0 = c0.eye[0] - c0.target[0];
  const dy0 = c0.eye[1] - c0.target[1];
  const dz0 = c0.eye[2] - c0.target[2];
  const len0 = Math.max(0.001, Math.hypot(dx0, dy0, dz0));
  const initWorkEye: V3 = [
    +(c0.eye[0] + (dx0 / len0) * 1.25).toFixed(2),
    +(c0.eye[1] + 0.28).toFixed(2),
    +(c0.eye[2] + (dz0 / len0) * 1.25).toFixed(2),
  ];

  // Bila ini adalah scene stunt, tambahkan contoh keyframe Camera Shake saat benturan ragdoll agar siap diedit user!
  const ragKey = nonCamKeys.find((k) => k.kind === 'ragdoll');
  if (ragKey) {
    const activeCut = [...cuts].reverse().find((c) => c.frame <= ragKey.frame) ?? cuts[0];
    const hitCam = cameras.find((c) => c.id === activeCut?.cameraId) ?? cameras[0];
    if (hitCam) {
      const fHit = ragKey.frame;
      hitCam.shakeKeys.push(
        { id: rigmoId('csk'), frame: Math.max(0, fHit - 2), shake: 0, shakeFreq: 14, curve: makeCurve('linear') },
        { id: rigmoId('csk'), frame: fHit + 2, shake: 0.68, shakeFreq: 15, curve: makeCurve('expoOut') },
        { id: rigmoId('csk'), frame: fHit + 24, shake: 0, shakeFreq: 8, curve: makeCurve('hold') }
      );
    }
  }

  return {
    id: idOverride ?? rigmoId('prj'),
    title: film.title,
    summary: summary || `Koreografi AI (${film.actors.length} aktor · ${(film.duration / FPS).toFixed(1)}s)`,
    fps: FPS,
    duration: film.duration,
    workArea: [0, film.duration],
    aiStage: {
      actors: structuredClone(film.actors),
      keys: structuredClone(nonCamKeys),
    },
    cinematography: {
      aspect,
      passepartout: 0.86,
      guides: 'thirds',
      workCamera: {
        eye: initWorkEye,
        yaw: 0,
        pitch: 0.25,
        dist: 6,
        target: [...c0.target] as V3,
      },
      cameras,
      cuts,
    },
  };
}

/* ═══════════════════════ 4. TIGA PAKET MAP `.rigmo` BAWAAN ═══════════════════════ */

export function buildTownRigmoPack(): RigmoFile {
  return buildSumbuTerakhir20mPack();
}

export function buildArenaRigmoPack(): RigmoFile {
  const terrain = buildTerrain('arena');
  const bakedDrop = bakeRagdollClip({
    terrain,
    startX: 10.6,
    startZ: -3.45,
    startY: 1.62,
    headingDeg: 90,
    impulse: [5.2, 1.2, 0.2],
    includeRevive: true,
    fps: FPS,
  });

  // Scene 1 Arena: Parkour Tangga, Lompat, & Ragdoll Benturan
  const sc1Cam1 = createDefaultCamera('cam_1', 'Cam 01 · Tracking Tangga', CAM_PALETTE[0], [1.2, 2.3, 1.8], [6.5, 1.4, -4.2], 35);
  sc1Cam1.transformKeys = [
    {
      id: 'arena_tk1',
      frame: 0,
      eye: [1.5, 2.1, 1.5],
      aimMode: 'lookActor',
      target: [0, 0.1, 0],
      followOffset: [-3.5, 1.6, 4.5],
      followLocal: false,
      actorId: 'walt',
      actorBone: 'head',
      smoothness: 0.22,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'arena_tk2',
      frame: 96,
      eye: [6.8, 3.2, 2.2],
      aimMode: 'lookActor',
      target: [0, 0.05, 0],
      followOffset: [-3.5, 1.6, 4.5],
      followLocal: false,
      actorId: 'walt',
      actorBone: 'chest',
      smoothness: 0.22,
      curve: makeCurve('expoOut'),
    },
  ];

  const sc1Cam2 = createDefaultCamera('cam_2', 'Cam 02 · Low Angle Impact', CAM_PALETTE[1], [14.8, 1.15, 1.2], [12.2, 1.1, -3.4], 50);
  sc1Cam2.aperture = 10;
  sc1Cam2.transformKeys = [
    {
      id: 'arena_tk3',
      frame: 96,
      eye: [15.4, 1.05, 1.4],
      aimMode: 'lookActor',
      target: [0, 0, 0],
      followOffset: [2.4, 0.9, 3.6],
      followLocal: false,
      actorId: 'walt',
      actorBone: 'pelvis',
      smoothness: 0.15,
      curve: makeCurve('quartOut'),
    },
    {
      id: 'arena_tk4',
      frame: 210,
      eye: [13.8, 1.65, -0.4],
      aimMode: 'lookActor',
      target: [0, 0.1, 0],
      followOffset: [2.4, 0.9, 3.6],
      followLocal: false,
      actorId: 'walt',
      actorBone: 'head',
      smoothness: 0.18,
      curve: makeCurve('hold'),
    },
  ];
  sc1Cam2.shakeKeys = [
    { id: 'arena_sk1', frame: 108, shake: 0, shakeFreq: 14, curve: makeCurve('linear') },
    { id: 'arena_sk2', frame: 114, shake: 0.78, shakeFreq: 16, curve: makeCurve('expoOut') },
    { id: 'arena_sk3', frame: 142, shake: 0, shakeFreq: 8, curve: makeCurve('hold') },
  ];

  const sc1: RigmoProject = {
    id: 'arena_sc01',
    title: 'SC01 · Parkour Dek & Jatuh Ragdoll',
    summary: 'Walt berlari menaiki tangga dek +1.62m lalu terpental jatuh dalam Baked Ragdoll dan bangkit kembali.',
    fps: FPS,
    duration: 240,
    workArea: [0, 240],
    aiStage: {
      actors: [
        { id: 'walt', character: 'walt', name: 'Walt', x: 3.2, z: -4.77, heading: 90, pose: 'idle', expression: 'focus', left: 0, right: 0, head: 0 },
        { id: 'eli', character: 'eli', name: 'Eli', x: 8.8, z: -1.6, y: 1.62, heading: 180, pose: 'wave', expression: 'excited', left: 0, right: 0, head: 0 },
      ],
      keys: [
        { kind: 'move', id: 'am1', frame: 0, actor: 'walt', x: 3.2, z: -4.77, heading: 90 },
        { kind: 'move', id: 'am2', frame: 96, actor: 'walt', x: 10.6, z: -3.45, y: 1.62, heading: 90 },
        { kind: 'line', id: 'al1', frame: 18, actor: 'eli', text: 'Ayo naik kemari, Walt!' },
        { kind: 'ragdoll', id: 'ar1', frame: 100, actor: 'walt', impulse: [5.2, 1.2, 0.2], includeRevive: true, baked: bakedDrop },
        {
          kind: 'move',
          id: 'am3',
          frame: 100 + bakedDrop.durationFrames + 2,
          actor: 'walt',
          x: bakedDrop.endPlacement.x,
          z: bakedDrop.endPlacement.z,
          y: bakedDrop.endPlacement.y,
          heading: -90,
        },
        { kind: 'line', id: 'al2', frame: Math.min(205, 104 + bakedDrop.durationFrames), actor: 'walt', text: 'Pendaratan yang lumayan keras!' },
      ],
    },
    cinematography: {
      aspect: '16:9',
      passepartout: 0.86,
      guides: 'thirds',
      workCamera: { yaw: 0.52, pitch: 0.48, dist: 14.5, target: [8.5, 1.3, -3.5] },
      cameras: [sc1Cam1, sc1Cam2],
      cuts: [
        { id: 'acut1', frame: 0, cameraId: 'cam_1', label: 'Tracking Naik Tangga' },
        { id: 'acut2', frame: 96, cameraId: 'cam_2', label: 'Impact & Revive Low' },
      ],
    },
  };

  // Scene 2 Arena: Balapan Teras Bertingkat
  const sc2Cam1 = createDefaultCamera('cam_chase', 'Cam 01 · Follow Chase Rig', CAM_PALETTE[2], [-9.5, 2.2, 18.5], [0, 0, 0], 28);
  sc2Cam1.aimMode = 'followActor';
  sc2Cam1.actorId = 'jack';
  sc2Cam1.actorBone = 'chest';
  sc2Cam1.followOffset = [-2.2, 1.45, 4.2];
  sc2Cam1.smoothness = 0.32;

  const sc2: RigmoProject = {
    id: 'arena_sc02',
    title: 'SC02 · Sprint Teras & Lompatan',
    summary: 'Jack dan Billy berlari melintasi teras bertingkat; contoh Follow Camera dengan redaman mulus.',
    fps: FPS,
    duration: 180,
    workArea: [0, 180],
    aiStage: {
      actors: [
        { id: 'jack', character: 'jack', name: 'Jack', x: -8.2, z: 14.5, heading: 90, pose: 'idle', expression: 'smirk', left: 0, right: 0, head: 0 },
        { id: 'billy', character: 'billy', name: 'Billy', x: -9.4, z: 15.4, heading: 90, pose: 'cheer', expression: 'excited', left: 0, right: 0, head: 0 },
      ],
      keys: [
        { kind: 'move', id: 'bm1', frame: 0, actor: 'jack', x: -8.2, z: 14.5, heading: 90 },
        { kind: 'move', id: 'bm2', frame: 120, actor: 'jack', x: 2.6, z: 14.5, heading: 90 },
        { kind: 'move', id: 'bm3', frame: 8, actor: 'billy', x: -9.4, z: 15.4, heading: 90 },
        { kind: 'move', id: 'bm4', frame: 138, actor: 'billy', x: 1.4, z: 15.4, heading: 90 },
        { kind: 'line', id: 'bl1', frame: 18, actor: 'billy', text: 'Tunggu aku, Jack!' },
      ],
    },
    cinematography: {
      aspect: '2.39:1',
      passepartout: 0.88,
      guides: 'thirds',
      workCamera: { yaw: 0.25, pitch: 0.44, dist: 12.0, target: [-2.5, 1.1, 14.5] },
      cameras: [sc2Cam1],
      cuts: [{ id: 'bcut1', frame: 0, cameraId: 'cam_chase', label: 'Side Chase Follow' }],
    },
  };

  return {
    format: RIGMO_FORMAT_ID,
    version: RIGMO_VERSION,
    savedAt: new Date().toISOString(),
    title: 'Parkour & Stunt Lab · Arena Pack',
    map: {
      id: 'arena',
      name: 'Parkour & Stunt Arena',
      base: 'arena',
      groundStyle: 'grid',
      theme: 'dark',
      navBounds: MAP_INFO.arena.nav,
      spawn: MAP_INFO.arena.spawn,
      teleports: MAP_INFO.arena.teleports,
      hazards: true,
      arenaNpcs: false,
      elements: [],
    },
    customCurvePresets: [{ id: 'impact_brake', name: 'Impact Brake', bezier: [0.15, 1.0, 0.28, 1.0] }],
    activeProjectId: sc1.id,
    projects: [sc1, sc2],
  };
}

/** Map Custom 100% Deklaratif di dalam `.rigmo` (`base: 'empty'`) — Bukti nyata 1 File = 1 Map Mandiri! */
export function buildMinimarketRigmoPack(): RigmoFile {
  const mapSpec: RigmoMapSpec = {
    id: 'rigmo_mart_night',
    name: 'Rigmo Mart · Parkiran Malam',
    base: 'empty',
    groundStyle: 'asphalt',
    theme: 'dark',
    navBounds: { x0: -38, z0: -28, x1: 38, z1: 32 },
    spawn: { x: 0, z: 9.5, headingDeg: 180 },
    hazards: false,
    arenaNpcs: false,
    teleports: [
      { id: 'parking', label: 'Parkiran Depan', x: 0, z: 9.5, headingDeg: 180 },
      { id: 'inside', label: '▣ Dalam Minimarket', x: 0, z: -3.5, headingDeg: 0, y: 0.18 },
      { id: 'alley', label: 'Gang Samping & Tangga', x: 11.5, z: -2.0, headingDeg: 0 },
      { id: 'rooftop', label: 'Atap Gedung Samping', x: 14.5, z: -5.5, headingDeg: -90, y: 2.16 },
    ],
    elements: [
      { kind: 'road', rect: [-36, 11, 36, 21] },
      // Trotoar depan minimarket
      { kind: 'deck', x: 0, z: 6.2, w: 32, d: 3.4, h: 0.16, mat: 'plaza', tag: 'curb' },
      // Gedung Utama RIGMO MART (bisa dimasuki lewat pintu depan!)
      {
        kind: 'building',
        id: 'rigmo_mart',
        x: 0,
        z: -3.6,
        w: 13.5,
        d: 9.2,
        h: 4.1,
        floorY: 0.18,
        wall: 'wallWhite',
        roof: 'roofDark',
        sign: 'RIGMO MART 24H',
        signStyle: 'gold',
        doorX: 0,
        openDoor: true,
        windows: true,
      },
      // Gudang samping + tangga naik ke dek atas untuk adegan lompat/stunt
      { kind: 'deck', x: 14.5, z: -5.5, w: 7.2, d: 7.6, h: 2.16, mat: 'stone', tag: 'deck' },
      { kind: 'stairs', x: 10.9, z: 1.9, yaw: 90, steps: 12, rise: 0.18, tread: 0.32, width: 2.4, mat: 'stone' },
      // Dinding gang sebelah barat
      { kind: 'wall', x: -10.5, z: -3.5, w: 0.45, d: 9.5, h: 3.4, mat: 'brick' },
      // Lampu jalan & properti gang
      { kind: 'prop', prop: 'lamp', x: -7.2, z: 7.4 },
      { kind: 'prop', prop: 'lamp', x: 7.2, z: 7.4 },
      { kind: 'prop', prop: 'bench', x: -4.5, z: 5.4, yaw: 0 },
      { kind: 'prop', prop: 'crate', x: 8.2, z: 0.4, size: 0.85 },
      { kind: 'prop', prop: 'barrel', x: 9.1, z: -0.5 },
      { kind: 'prop', prop: 'tree', x: -13.5, z: 7.5, size: 1.0 },
      { kind: 'prop', prop: 'tree', x: 16.5, z: 7.5, size: 1.05 },
    ],
  };

  const camEstablish = createDefaultCamera('cam_1', 'Cam 01 · Crane Parkiran', CAM_PALETTE[0], [-9.5, 4.2, 18.2], [0, 1.7, 0.5], 32);
  camEstablish.aperture = 4;
  camEstablish.transformKeys = [
    {
      id: 'mm_tk1',
      frame: 0,
      eye: [-10.2, 4.6, 18.8],
      aimMode: 'point',
      target: [0, 1.9, -1.5],
      followOffset: [-2.5, 1.5, 4.5],
      followLocal: false,
      actorId: null,
      actorBone: 'head',
      smoothness: 0.2,
      curve: makeCurve('cubicInOut'),
    },
    {
      id: 'mm_tk2',
      frame: 84,
      eye: [-3.4, 1.75, 11.4],
      aimMode: 'lookActor',
      target: [0, 0.05, 0],
      followOffset: [-2.5, 1.5, 4.5],
      followLocal: false,
      actorId: 'eli',
      actorBone: 'head',
      smoothness: 0.2,
      curve: makeCurve('hold'),
    },
  ];

  const camDoor = createDefaultCamera('cam_2', 'Cam 02 · Pintu Minimarket OTS', CAM_PALETTE[1], [2.1, 1.65, 5.8], [-0.2, 1.55, -1.2], 50);
  camDoor.aperture = 10;
  camDoor.transformKeys = [
    {
      id: 'mm_tk3',
      frame: 84,
      eye: [2.2, 1.62, 6.2],
      aimMode: 'lookActor',
      target: [0, 0, 0],
      followOffset: [1.8, 1.4, 3.2],
      followLocal: false,
      actorId: 'jack',
      actorBone: 'head',
      smoothness: 0.16,
      curve: makeCurve('expoOut'),
    },
    {
      id: 'mm_tk4',
      frame: 180,
      eye: [1.35, 1.48, 3.8],
      aimMode: 'lookActor',
      target: [0, 0, 0],
      followOffset: [1.8, 1.4, 3.2],
      followLocal: false,
      actorId: 'jack',
      actorBone: 'head',
      smoothness: 0.16,
      curve: makeCurve('hold'),
    },
  ];
  camDoor.lensKeys = [
    { id: 'mm_lk1', frame: 84, focal: 45, roll: 0, projection: 'perspective', curve: makeCurve('cubicInOut') },
    { id: 'mm_lk2', frame: 168, focal: 68, roll: -2.5, projection: 'perspective', curve: makeCurve('hold') },
  ];

  const sc1: RigmoProject = {
    id: 'mart_sc01',
    title: 'EP01 · SC01 · Pertemuan Tengah Malam',
    summary: 'Eli tiba di depan Rigmo Mart 24H saat Jack keluar dari pintu membawa kabar mendadak.',
    fps: FPS,
    duration: 204,
    workArea: [0, 204],
    aiStage: {
      actors: [
        { id: 'eli', character: 'eli', name: 'Eli', x: -1.8, z: 12.5, heading: 180, pose: 'idle', expression: 'neutral', left: 0, right: 0, head: 0 },
        { id: 'jack', character: 'jack', name: 'Jack', x: 0, z: -2.2, y: 0.18, heading: 0, pose: 'idle', expression: 'smirk', left: 0, right: 0, head: 0 },
      ],
      keys: [
        { kind: 'move', id: 'mm_m1', frame: 0, actor: 'eli', x: -1.8, z: 12.5, heading: 180 },
        { kind: 'move', id: 'mm_m2', frame: 78, actor: 'eli', x: -0.6, z: 4.8, y: 0.16, heading: 180 },
        { kind: 'move', id: 'mm_m3', frame: 30, actor: 'jack', x: 0, z: -2.2, y: 0.18, heading: 0 },
        { kind: 'move', id: 'mm_m4', frame: 102, actor: 'jack', x: 0.2, z: 2.0, y: 0.18, heading: 0 },
        { kind: 'line', id: 'mm_l1', frame: 86, actor: 'eli', text: 'Jack?! Kukira toko ini sudah tutup!' },
        { kind: 'pose', id: 'mm_p1', frame: 86, actor: 'eli', pose: 'point', expression: 'surprise', left: 0, right: 0, head: 0 },
        { kind: 'line', id: 'mm_l2', frame: 138, actor: 'jack', text: 'Masuklah. Ada sesuatu yang harus kau lihat.' },
      ],
    },
    cinematography: {
      aspect: '2.39:1',
      passepartout: 0.88,
      guides: 'thirds',
      workCamera: { yaw: 0.36, pitch: 0.42, dist: 15.5, target: [0, 1.5, 3] },
      cameras: [camEstablish, camDoor],
      cuts: [
        { id: 'mm_c1', frame: 0, cameraId: 'cam_1', label: 'Crane Turun ke Parkiran' },
        { id: 'mm_c2', frame: 84, cameraId: 'cam_2', label: 'OTS Pintu Minimarket' },
      ],
    },
  };

  const camRoof = createDefaultCamera('cam_roof', 'Cam 01 · Gang & Atap Gudang', CAM_PALETTE[3], [7.2, 2.0, 7.6], [0, 0, 0], 35);
  camRoof.aimMode = 'lookActor';
  camRoof.actorId = 'walt';
  camRoof.actorBone = 'chest';
  camRoof.smoothness = 0.24;

  const sc2: RigmoProject = {
    id: 'mart_sc02',
    title: 'EP01 · SC02 · Kejar ke Atap Samping',
    summary: 'Walt berlari menaiki tangga gang samping menuju dek atap +2.16m.',
    fps: FPS,
    duration: 168,
    workArea: [0, 168],
    aiStage: {
      actors: [
        { id: 'walt', character: 'walt', name: 'Walt', x: 10.9, z: 4.5, heading: 180, pose: 'idle', expression: 'focus', left: 0, right: 0, head: 0 },
      ],
      keys: [
        { kind: 'move', id: 'mm2_m1', frame: 0, actor: 'walt', x: 10.9, z: 4.5, heading: 180 },
        { kind: 'move', id: 'mm2_m2', frame: 96, actor: 'walt', x: 13.8, z: -4.8, y: 2.16, heading: 180 },
        { kind: 'line', id: 'mm2_l1', frame: 108, actor: 'walt', text: 'Jejaknya mengarah ke atap ini!' },
      ],
    },
    cinematography: {
      aspect: '2.39:1',
      passepartout: 0.88,
      guides: 'thirds',
      workCamera: { yaw: -0.45, pitch: 0.44, dist: 13.5, target: [12, 1.8, -1.5] },
      cameras: [camRoof],
      cuts: [{ id: 'mm2_c1', frame: 0, cameraId: 'cam_roof', label: 'Pan Naik Tangga Samping' }],
    },
  };

  return {
    format: RIGMO_FORMAT_ID,
    version: RIGMO_VERSION,
    savedAt: new Date().toISOString(),
    title: 'Episode 01 · Insiden Rigmo Mart (.rigmo Custom Map)',
    map: mapSpec,
    customCurvePresets: [
      { id: 'thriller_push', name: 'Thriller Push-In', bezier: [0.2, 0.95, 0.32, 1.0] },
    ],
    activeProjectId: sc1.id,
    projects: [sc1, sc2],
  };
}

export const BUILTIN_PACKS = [
  { id: 'np01_brain', label: 'NP01 · Your Brain Can Literally Rewire Itself (Neuroplasticity, 16:9)', build: buildNp01Pack },
  { id: 'nucleon_metro', label: 'WHAT IF · Mobil Tenaga Nuklir (Scene 01 + Open World)', build: buildNucleonWorldPack },
  { id: 'wild_west', label: 'Wild West', build: buildWildWestPack },
  { id: 'last_bloom', label: 'The Last Bloom', build: buildLastBloomPack },
  { id: 'before_the_rope', label: 'Before the Rope', build: buildBeforeTheRopePack },
  { id: 'blackwood', label: 'Dead or Alive? Preferably Alive. · Scenes 01–03', build: buildBlackwoodPack },
  { id: 'dead_eye', label: 'Dead Eye (Series)', build: buildDeadEyePack },
  { id: 'gold_mine', label: 'Tambang Terbuka · Drilling & Blasting (9:16)', build: buildGoldMinePack },
  { id: 'gold_mine_wp07_film', label: WP07_FILM_TITLE, build: buildWP07FilmPack },
  { id: 'gold_mine_wp07', label: 'Gold Mine · Settling Pond W.Pit 07', build: buildWP07Pack },
  { id: 'town', label: 'SUMBU TERAKHIR · Scene 01/10 (2 min, WIP)', build: buildTownRigmoPack },
  { id: 'arena', label: 'Parkour Stunt Arena (2 Scenes)', build: buildArenaRigmoPack },
  { id: 'minimarket', label: 'Rigmo Mart 24H (Custom Map · 2 Scenes)', build: buildMinimarketRigmoPack },
  { id: 'asset_lab', label: 'LAB · Uji Aset glb (Rumah Vintage)', build: buildAssetLabPack },
] as const;

/* ═══════════════════════ 5. PARSER & VALIDATOR FILE `.rigmo` (+ MIGRASI V1) ═══════════════════════ */

export function parseRigmoJson(raw: string): RigmoFile {
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    throw new Error('File bukan JSON .rigmo yang valid.');
  }
  if (!obj || typeof obj !== 'object') throw new Error('Isi file .rigmo kosong.');
  const rec = obj as Record<string, unknown>;

  // Dukungan kompatibilitas mundur otomatis untuk file `.scene.json` versi 1
  if (rec.version === 1 && Array.isArray(rec.actors) && Array.isArray(rec.keys)) {
    const legacy = rec as unknown as Film;
    const basePack = legacy.map === 'arena' ? buildArenaRigmoPack() : buildTownRigmoPack();
    const converted = convertLegacyFilmToProject(legacy, rigmoId('imported'), 'Diimpor dari format legacy v1');
    basePack.projects = [converted];
    basePack.activeProjectId = converted.id;
    basePack.title = legacy.title || 'Imported Legacy Scene';
    return basePack;
  }

  if (rec.format !== RIGMO_FORMAT_ID || rec.version !== RIGMO_VERSION) {
    throw new Error('Header format bukan "rigmo-max" versi 2.');
  }
  if (!rec.map || typeof rec.map !== 'object') throw new Error('Blok "map" tidak ditemukan di dalam file .rigmo.');
  if (!Array.isArray(rec.projects) || rec.projects.length === 0) {
    throw new Error('File .rigmo harus memiliki minimal 1 project di dalam daftar projects.');
  }

  const file = structuredClone(rec) as unknown as RigmoFile;
  if (!Array.isArray(file.customCurvePresets)) file.customCurvePresets = [];

  for (const p of file.projects) {
    for (const key of p.aiStage?.keys ?? []) {
      if (key.kind !== 'move' || key.path === undefined) continue;
      if (!validActorPath(key.path) || ![key.x, key.z, key.heading, key.frame].every(Number.isFinite)) {
        throw new Error('Jalur aktor tidak valid pada key ' + key.id);
      }
    }
    p.fps = FPS;
    p.duration = Math.max(FPS, Math.round(p.duration || FPS * 10));
    if (!Array.isArray(p.workArea) || p.workArea.length !== 2) p.workArea = [0, p.duration];
    p.workArea = [
      Math.max(0, Math.min(p.duration - 1, Math.round(p.workArea[0]))),
      Math.max(1, Math.min(p.duration, Math.round(p.workArea[1]))),
    ];
    // Project boleh TANPA kamera & shot (user menyutradarai sendiri dari nol) — jangan sisipkan kamera otomatis.
    // Shot juga hanya ada bila dibuat user (tanpa "Main Shot" otomatis sepanjang durasi).
    if (!p.cinematography.cameras?.length) p.cinematography.cameras = [];
    if (!p.cinematography.cuts?.length) p.cinematography.cuts = [];
    p.cinematography.cuts.sort((a, b) => a.frame - b.frame);
    for (const c of p.cinematography.cameras) {
      c.transformKeys = (c.transformKeys ?? []).sort((a, b) => a.frame - b.frame);
      c.lensKeys = (c.lensKeys ?? []).sort((a, b) => a.frame - b.frame);
      c.shakeKeys = (c.shakeKeys ?? []).sort((a, b) => a.frame - b.frame);
      c.opticsKeys = (c.opticsKeys ?? []).sort((a, b) => a.frame - b.frame);
      if (c.trackKeys) c.trackKeys.sort((a, b) => a.frame - b.frame);
      if (c.smoothKeys) c.smoothKeys.sort((a, b) => a.frame - b.frame);
    }
  }

  if (!file.projects.some((p) => p.id === file.activeProjectId)) {
    file.activeProjectId = file.projects[0].id;
  }
  return file;
}

export function serializeRigmoFile(file: RigmoFile): string {
  const out: RigmoFile = {
    ...file,
    savedAt: new Date().toISOString(),
  };
  return JSON.stringify(out, null, 2);
}

export function fovOfFocal(focalMm: number): number {
  return fovFromFocal(Math.max(5, Math.min(260, focalMm)));
}
