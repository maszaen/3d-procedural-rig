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
import type { CurveSpec, CustomCurvePreset } from './curves';
import type { SceneLook } from '../look/look';
import type { CameraTake, DroneSetup } from './cameraTake';
import { validActorPath } from './actorPath';
import { FPS, type Actor, type HorseActor, type SceneKey, type V3 } from './scene';

export const RIGMO_FORMAT_ID = 'rigmo-max' as const;
/** 4: posisi dan arah kamera punya key sendiri-sendiri, dan ada kamera drone. Aplikasi lama menolak membukanya, jadi tidak
 *  bisa menyimpan kamera yang kehilangan key-nya. */
export const RIGMO_VERSION = 4 as const;

export * from './curves';

/* ═══════════════════════ 1. KAMERA, SHOT, DAN SCENE ═══════════════════════ */

/** `rotation` = orientasi bebas langsung dari rotasi X (tilt), Y (pan), Z (roll) dalam derajat — tanpa titik bidik. */
export type CameraAimMode = 'point' | 'lookActor' | 'followActor' | 'rotation';
/** Titik target pada aktor/kuda: tulang baku, atau `part:<jalur indeks anak>` = mesh mana pun (dipilih lewat eyedropper). */
export type ActorTargetBone = 'head' | 'chest' | 'pelvis' | `part:${string}`;
export type CamChannel = 'position' | 'aim' | 'lens' | 'shake' | 'optics' | 'track' | 'smooth';
export type CompositionGuide = 'none' | 'thirds' | 'center' | 'golden';

/**
 * Kurva per kanal: kunci = nama kanal (lihat `CHANNELS_OF`), nilai = kurva transisi dari key ini ke key berikutnya.
 * Kanal tanpa entri memakai `curve` milik key (kurva default).
 */
export type ChannelCurves = Partial<Record<string, CurveSpec>>;

/** Kanal yang bisa diberi kurva sendiri, per jenis track. */
export const CHANNELS_OF: Record<CamChannel, Array<{ id: string; label: string }>> = {
  position: [
    { id: 'px', label: 'Pos X' },
    { id: 'py', label: 'Pos Y' },
    { id: 'pz', label: 'Pos Z' },
  ],
  aim: [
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
    { id: 'focusDist', label: 'Focus Distance' },
    { id: 'aperture', label: 'Aperture' },
    { id: 'motionBlur', label: 'Motion Blur' },
    { id: 'exposure', label: 'Exposure' },
  ],
  track: [
    { id: 'aim', label: 'Track To (aim)' },
    { id: 'follow', label: 'Follow Position' },
  ],
  smooth: [
    { id: 'smoothPos', label: 'Position Smoothing' },
    { id: 'smoothTrack', label: 'Aim Smoothing' },
  ],
};

/** Kamera yang menempel atau membidik aktor lewat key-nya sendiri. Dibuat `b.shot` di kode film. Di Studio ini tugas baris
 *  Tracking, dan kamera seperti ini dipindah ke sana begitu diedit. */
export interface ActorRig {
  actorId: string | null;
  actorBone: ActorTargetBone;
  /** Jarak kamera dari aktor. `followLocal` = ikut berputar mengikuti arah hadapnya. */
  followOffset: V3;
  followLocal: boolean;
  /** Kamera mengikuti posisi aktor sekian detik sebelumnya (operator bereaksi telat), bidikannya 35% dari itu. */
  followLag?: number;
  /** false = ikut posisinya saja, arah pandang tetap. */
  followTrack?: boolean;
}

/** Key posisi kamera. Berdiri sendiri, tidak terikat key arahnya. */
export interface CamPositionKey {
  id: string;
  frame: number;
  eye: V3;
  /** Posisinya dihitung dari aktor ini, bukan dari `eye`. */
  rig?: ActorRig;
  smoothness?: number;
  curve: CurveSpec;
  chCurves?: ChannelCurves;
}

/** Key arah kamera. `point` = menatap titik dunia `target`. `rotation` = putaran `rot`, tidak tergantung posisinya. */
export interface CamAimKey {
  id: string;
  frame: number;
  aimMode: CameraAimMode;
  /** Titik dunia. Pada `lookActor` dan `followActor` = geseran dari badan aktor. */
  target: V3;
  /** [tilt, pan, roll] derajat. Pan 0° menghadap +z, 90° menghadap +x. */
  rot?: V3;
  rig?: ActorRig;
  aimYawOffset?: number;
  aimPitchOffset?: number;
  smoothness?: number;
  trackSmoothness?: number;
  curve: CurveSpec;
  chCurves?: ChannelCurves;
}

/** Posisi dan arah dalam satu key: isi file format 3, dan yang ditulis `b.shot`. Selalu dipisah lewat `splitTransformKeys`. */
export interface CamTransformKey {
  id: string;
  frame: number;
  eye: V3;
  rot?: V3;
  chCurves?: ChannelCurves;
  aimMode: CameraAimMode;
  target: V3;
  followOffset: V3;
  followLocal: boolean;
  followLag?: number;
  followTrack?: boolean;
  trackSmoothness?: number;
  actorId: string | null;
  actorBone: ActorTargetBone;
  aimYawOffset?: number;
  aimPitchOffset?: number;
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
  positionKeys: CamPositionKey[];
  aimKeys: CamAimKey[];
  lensKeys: CamLensKey[];
  shakeKeys: CamShakeKey[];
  opticsKeys: CamOpticsKey[];
  /** Track Tracking (Track To / Follow) — kosong = perilaku lama (mode di key kamera). */
  trackKeys?: CamTrackKey[];
  /** Track Smoothness — kosong = perilaku lama (smoothness di key kamera). */
  smoothKeys?: CamSmoothKey[];
  /** Kamera yang diterbangkan. Kosong = kamera biasa. */
  drone?: DroneSetup;
  /** Penerbangan yang direkam (cameraTake.ts), tidak pernah bertumpuk. Di dalamnya posisi dan arah ikut rekaman. */
  takes?: CameraTake[];
  /**
   * Zoom otomatis ala siaran F1: focal dihitung dari jarak kamera→aktor agar subjek selalu mengisi `frameHeight` meter
   * tinggi bingkai (jauh = zoom in, dekat = zoom out). Hanya untuk `lookActor`/`followActor`; menimpa lens key.
   */
  autoZoom?: { frameHeight: number; min?: number; max?: number };
  /** f-stop lensa asli → DOF fisik (CoC dari focal, f-stop, jarak fokus). Kosong = model blur lama (`aperture`). */
  fstop?: number;
}

/** Semua kanal keyframe kamera (urutan tampilan timeline). */
export const CAM_CHANNELS: CamChannel[] = ['position', 'aim', 'lens', 'shake', 'optics', 'track', 'smooth'];
export type AnyCamKey = { id: string; frame: number; curve: CurveSpec; chCurves?: ChannelCurves };
/** Array key milik kanal (Tracking/Smoothness dibuat bila belum ada) — dimutasi langsung. */
export function camKeysOf(cam: RigmoCamera, ch: CamChannel): AnyCamKey[] {
  if (ch === 'position') return cam.positionKeys;
  if (ch === 'aim') return cam.aimKeys;
  if (ch === 'lens') return cam.lensKeys;
  if (ch === 'shake') return cam.shakeKeys;
  if (ch === 'optics') return cam.opticsKeys;
  if (ch === 'track') return (cam.trackKeys ??= []);
  return (cam.smoothKeys ??= []);
}
/** Semua daftar key kamera (tanpa membuat array baru) — untuk geser/retime/lompat keyframe. */
export function allCamKeyLists(cam: RigmoCamera): Array<Array<{ frame: number }>> {
  return [cam.positionKeys, cam.aimKeys, cam.lensKeys, cam.shakeKeys, cam.opticsKeys, cam.trackKeys ?? [], cam.smoothKeys ?? []];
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

/** `overlay3d` = di atas gambar 3D. `full2d` = menggantikannya, dan jam dunia 3D dijeda selama klip. */
export type MotionClipMode = 'full2d' | 'overlay3d';

/** Klip grafis di timeline. */
export interface MotionClip2D {
  id: string;
  /** Contoh grafis yang dipakai (src/graphics/clips.ts). */
  sceneId: string;
  label: string;
  mode: MotionClipMode;
  f0: number;
  f1: number;
  /** Isian klip. Yang kosong memakai nilai awal contohnya. */
  data?: Record<string, string | number>;
}

export interface RigmoCinematography {
  /** Slow-mo / speed ramp. Menggantikan `aiStage.timeWarp`. */
  timeWarps?: TimeWarp[];
  /** Klip grafis 2D di timeline. */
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
  /** Mix jadi: langsung ke keluaran, dan selama diputar suara lain diam. */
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
    /** Rekaman musik (mengecil saat dialog) dan suasana (diulang). Frame awal dan akhir, fade dalam detik. */
    music?: AudioTrack[];
    ambience?: AudioTrack[];
  };
  /** Level of the optional air rush driven by the active camera's travel speed. */
  cameraWind?: number;
  /** Cahaya, langit, kabut, dan filter warna scene ini (lihat src/look). */
  look?: SceneLook;
  /** Musik penanda tempo untuk scene yang belum punya musik (src/sound/library.ts). Kosong = hening. */
  audioMood?: import('../sound/library').MoodId;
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
    positionKeys: [],
    aimKeys: [],
    lensKeys: [],
    shakeKeys: [],
    opticsKeys: [],
  };
}

const POSITION_CH = new Set(CHANNELS_OF.position.map((c) => c.id));

/** Satu key posisi dan satu key arah dari tiap key gabungan, di frame yang sama. Gambarnya tidak berubah. */
export function splitTransformKeys(keys: CamTransformKey[]): Pick<RigmoCamera, 'positionKeys' | 'aimKeys'> {
  const curves = (k: CamTransformKey, position: boolean) => {
    const own = Object.entries(k.chCurves ?? {}).filter(([ch, c]) => c && POSITION_CH.has(ch) === position);
    return own.length ? { chCurves: Object.fromEntries(own) as ChannelCurves } : {};
  };
  const rig = (k: CamTransformKey): { rig: ActorRig } => ({
    rig: {
      actorId: k.actorId, actorBone: k.actorBone, followOffset: k.followOffset, followLocal: k.followLocal,
      ...(k.followLag ? { followLag: k.followLag } : {}), ...(k.followTrack === false ? { followTrack: false } : {}),
    },
  });
  return {
    positionKeys: keys.map((k) => ({
      id: k.id, frame: k.frame, eye: k.eye, ...(k.aimMode === 'followActor' ? { ...rig(k), smoothness: k.smoothness } : {}), curve: k.curve, ...curves(k, true),
    })),
    aimKeys: keys.map((k) => ({
      id: `${k.id}_a`, frame: k.frame, aimMode: k.aimMode, target: k.target,
      ...(k.aimMode === 'rotation' ? { rot: k.rot ?? [0, 0, 0] } : {}),
      ...(k.aimMode === 'lookActor' || k.aimMode === 'followActor'
        ? { ...rig(k), aimYawOffset: k.aimYawOffset ?? 0, aimPitchOffset: k.aimPitchOffset ?? 0, smoothness: k.smoothness, ...(k.trackSmoothness === undefined ? {} : { trackSmoothness: k.trackSmoothness }) }
        : {}),
      curve: structuredClone(k.curve), ...curves(k, false),
    })),
  };
}

/** Kamera dari file atau riwayat undo format 3 dibawa ke bentuk sekarang. */
export function upgradeCamera(cam: RigmoCamera & { transformKeys?: CamTransformKey[] }) {
  if (cam.transformKeys) {
    if (!cam.positionKeys?.length && !cam.aimKeys?.length) Object.assign(cam, splitTransformKeys(cam.transformKeys));
    delete cam.transformKeys;
  }
  for (const list of ['positionKeys', 'aimKeys', 'lensKeys', 'shakeKeys', 'opticsKeys'] as const) cam[list] ??= [];
  for (const list of allCamKeyLists(cam)) list.sort((a, b) => a.frame - b.frame);
  return cam;
}

/* ═══════════════════════ 2. BACA, TULIS, DAN BUAT PROJECT ═══════════════════════ */

/** Id map di file versi 2 yang dunianya dikenali dari id, bukan dari `base`. */
const LEGACY_WORLDS: Record<string, MapBaseId> = {
  gold_mine: 'gold_mine', gold_mine_wp07: 'wpit07', gold_mine_wp07_film: 'wpit07', nucleon_metro: 'nucleon', np01_brain: 'np01',
};

/** Versi 2: satu file = satu `map` untuk semua scene. */
function upgradeV2(file: RigmoFile & { map?: RigmoMapSpec }) {
  const map = file.map;
  if (!map) throw new Error('The "map" block is missing from the .rigmo file.');
  map.base = LEGACY_WORLDS[map.id] ?? map.base;
  file.maps = [map];
  for (const p of file.projects) p.mapId = map.id;
  delete file.map;
}

/** Dulu cahaya disimpan di map (`theme`, `look: 'wp07'`). Sekarang jadi preset look untuk scene di map itu. */
function upgradeLight(map: RigmoMapSpec & { theme?: string }) {
  if (map.look === 'wp07' || (map.base === 'wpit07' && !map.look)) map.look = 'wpit07';
  else if (map.theme === 'dark') map.look ??= 'malam';
  delete map.theme;
}

/** Dulu satu saklar per scene menyatakan musiknya mix jadi. Sekarang tercatat di rekamannya. */
function upgradeSound(p: RigmoProject & { previewRecordedMix?: boolean }) {
  if (p.previewRecordedMix) for (const t of p.aiStage?.music ?? []) t.direct = true;
  delete p.previewRecordedMix;
  // Dulu suara satu film disimpan bersama aset aplikasi. Sekarang di folder media project-nya.
  const own = (url: string) => url.replace(/^\/audio\/(?!music\/|sfx\/)[^/]+\//, 'media/');
  for (const t of [...(p.aiStage?.music ?? []), ...(p.aiStage?.ambience ?? [])]) t.url = own(t.url);
  for (const k of p.aiStage?.keys ?? []) if (k.kind === 'line' && k.voice) k.voice.src = own(k.voice.src);
}

export function parseRigmoJson(raw: string): RigmoFile {
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    throw new Error('The file is not valid .rigmo JSON.');
  }
  if (!obj || typeof obj !== 'object') throw new Error('The .rigmo file is empty.');
  const file = obj as RigmoFile;
  if (file.format !== RIGMO_FORMAT_ID) throw new Error('This file is not a Rigmo project.');
  const version: number = file.version;
  if (version !== 2 && version !== 3 && version !== RIGMO_VERSION) throw new Error(`This project was saved by a newer Rigmo (format ${version}). Update the app to open it.`);
  if (!Array.isArray(file.projects) || file.projects.length === 0) throw new Error('A project needs at least 1 scene.');
  if (version === 2) upgradeV2(file);
  for (const m of file.maps ?? []) upgradeLight(m);
  file.version = RIGMO_VERSION;
  if (!file.maps?.length) throw new Error('The project has no map.');
  for (const p of file.projects) {
    if (!file.maps.some((m) => m.id === p.mapId)) p.mapId = file.maps[0].id;
    upgradeSound(p);
  }
  if (!Array.isArray(file.customCurvePresets)) file.customCurvePresets = [];

  for (const p of file.projects) {
    for (const key of p.aiStage?.keys ?? []) {
      if (key.kind !== 'move' || key.path === undefined) continue;
      if (!validActorPath(key.path) || ![key.x, key.z, key.heading, key.frame].every(Number.isFinite)) {
        throw new Error('Invalid actor path at key ' + key.id);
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
    p.cinematography.cameras.forEach(upgradeCamera);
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

/** Batas panjang lensa (mm), di slider, Graph Editor, dan perhitungan kamera. */
export const FOCAL = { min: 5, max: 400 } as const;
export const clampFocal = (mm: number) => Math.max(FOCAL.min, Math.min(FOCAL.max, mm));

export function fovOfFocal(focalMm: number): number {
  return fovFromFocal(clampFocal(focalMm));
}
