/**
 * rigmoFormat.ts — Bentuk data project Rigmo.
 *
 *   RigmoFile (project)  = judul + `maps` (map milik project) + `projects` (daftar scene)
 *   RigmoProject (scene) = pemeran, kejadian, kamera, animasi, look, dan `mapId` (map yang dipakai)
 *   RigmoMapSpec (map)   = dunia dasar + daftar perubahannya (lihat src/sim/customMap.ts, katalog di src/maps)
 *
 * Nama `RigmoProject` / `projects` di kode berarti SCENE. Di layar selalu ditulis "Scene".
 */
import type { AspectKey } from '../sim/engine';
import type { Projection } from '../sim/cameraRig';
import { fovFromFocal } from '../sim/cameraRig';
import type { RigmoMapSpec } from '../sim/customMap';
import type { MapBaseId } from '../sim/customMap';
import { baseMap } from '../maps/catalog';
import { validActorPath } from './actorPath';
import { FPS, type Actor, type HorseActor, type SceneKey, type V3 } from './scene';

export const RIGMO_FORMAT_ID = 'rigmo-max' as const;
export const RIGMO_VERSION = 3 as const;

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
  /** Slow-mo / speed ramp. Menggantikan `aiStage.timeWarp`. */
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

/** Satu scene di dalam project. */
export interface RigmoProject {
  id: string;
  title: string;
  /** Map yang dipakai scene ini (`RigmoFile.maps[].id`). Beberapa scene boleh memakai map yang sama. */
  mapId: string;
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

/** Satu project = satu film. */
export interface RigmoFile {
  format: typeof RIGMO_FORMAT_ID;
  version: typeof RIGMO_VERSION;
  savedAt: string;
  title: string;
  /** Map milik project ini. Dibuat dari base map, lalu bebas diubah tanpa menyentuh base map-nya. */
  maps: RigmoMapSpec[];
  customCurvePresets: CustomCurvePreset[];
  /** Scene yang terbuka. */
  activeProjectId: string;
  /** Scene, berurutan. */
  projects: RigmoProject[];
  /** Nama folder project di `projects/`. */
  docId?: string;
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

/* ═══════════════════════ 3. BACA, TULIS, DAN BUAT PROJECT ═══════════════════════ */

/** Id map di file versi 2 yang dunianya dikenali dari id, bukan dari `base`. */
const LEGACY_WORLDS: Record<string, MapBaseId> = {
  gold_mine: 'gold_mine', gold_mine_wp07: 'wpit07', gold_mine_wp07_film: 'wpit07', nucleon_metro: 'nucleon', np01_brain: 'np01',
};

/** Versi 2: satu file = satu `map` untuk semua scene. */
function upgradeV2(file: RigmoFile & { map?: RigmoMapSpec }) {
  const map = file.map;
  if (!map) throw new Error('Blok "map" tidak ditemukan di dalam file .rigmo.');
  map.base = LEGACY_WORLDS[map.id] ?? map.base;
  file.maps = [map];
  for (const p of file.projects) p.mapId = map.id;
  delete file.map;
}

export function parseRigmoJson(raw: string): RigmoFile {
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    throw new Error('File bukan JSON .rigmo yang valid.');
  }
  if (!obj || typeof obj !== 'object') throw new Error('Isi file .rigmo kosong.');
  const file = obj as RigmoFile;
  if (file.format !== RIGMO_FORMAT_ID) throw new Error('File ini bukan project Rigmo.');
  const version: number = file.version;
  if (version !== 2 && version !== RIGMO_VERSION) throw new Error(`Versi project ${version} belum didukung.`);
  if (!Array.isArray(file.projects) || file.projects.length === 0) throw new Error('Project harus punya minimal 1 scene.');
  if (version === 2) upgradeV2(file);
  file.version = RIGMO_VERSION;
  if (!file.maps?.length) throw new Error('Project tidak punya map.');
  for (const p of file.projects) if (!file.maps.some((m) => m.id === p.mapId)) p.mapId = file.maps[0].id;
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
  return JSON.stringify({ ...file, savedAt: new Date().toISOString() });
}

/** Salinan sebuah map untuk project: isinya bebas diubah, base map dan map asalnya tetap. */
export function copyMap(from: RigmoMapSpec, name = from.name): RigmoMapSpec {
  return { ...structuredClone(from), id: rigmoId('map'), name };
}

/** Scene kosong siap pakai di sebuah map. */
export function emptyScene(title: string, map: RigmoMapSpec): RigmoProject {
  const { x, y = 0, z } = map.spawn;
  const cam = createDefaultCamera('cam_1', 'Cam 01', CAM_PALETTE[0], [x - 5.5, y + 2.4, z + 7.5], [x, y + 1.25, z], 35);
  return {
    id: rigmoId('scn'),
    title,
    mapId: map.id,
    summary: '',
    fps: FPS,
    duration: 240,
    workArea: [0, 240],
    aiStage: { actors: [], keys: [] },
    cinematography: {
      aspect: '16:9',
      passepartout: 0.86,
      guides: 'thirds',
      workCamera: { yaw: 0.4, pitch: 0.42, dist: 13.5, target: [x, y + 1.2, z] },
      cameras: [cam],
      cuts: [{ id: rigmoId('cut'), frame: 0, cameraId: cam.id, label: 'Shot 1' }],
    },
  };
}

/** Project baru: satu map (dari base map) dan satu scene. */
export function emptyFile(title: string, map = copyMap(baseMap('parkour')!.spec)): RigmoFile {
  const scene = emptyScene('Scene 01', map);
  return {
    format: RIGMO_FORMAT_ID, version: RIGMO_VERSION, savedAt: '', title,
    maps: [map], customCurvePresets: [], activeProjectId: scene.id, projects: [scene],
  };
}

export function fovOfFocal(focalMm: number): number {
  return fovFromFocal(Math.max(5, Math.min(260, focalMm)));
}
