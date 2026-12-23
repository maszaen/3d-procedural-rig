/**
 * rigmoSession.ts — State Manager Utama untuk Rigmo Max (`.rigmo` Map Pack, Project List,
 *                   Multi-Channel Camera Keyframing, Custom Bezier Presets, Undo/Redo, & Autosave).
 */
import type { AspectKey } from '../sim/engine';
import { PersistentUndo } from './undoStore';
import {
  diskDelete,
  diskDeleteMapAsset,
  diskGet,
  diskList,
  diskMapAssets,
  diskPut,
  diskPutMapAsset,
  idbGet,
  idbPut,
  readActiveDocId,
  readIndex,
  readLocalDoc,
  readLocalMapAssets,
  removeLocalDoc,
  savedAtOf,
  tidyLabel,
  writeActiveDocId,
  writeIndex,
  writeLocalDoc,
  writeLocalMapAssets,
  type DocMeta,
  type MapAsset,
} from './docStore';
import type { RigmoMapSpec } from '../sim/customMap';
import { bakeTakeToPoseKeys, carveTakes, HORSE_FLOATS, HUMAN_FLOATS, IDENTITY_XF, rebaseHorseRoot, rebaseHumanRoot, releaseBakedTake, summarizeTake, takeEnd, type PlacedTake, type TakeClip, type TakeSummary } from './anim/takes';
import { HORSE_PACES, type HorsePace, type ProceduralHorseMove } from './anim/proceduralMove';
import {
  BASE_LAYER,
  chKey,
  controlDef,
  controlsOf,
  layerCh,
  layerWeight,
  layersOf,
  pinAround,
  sampleLayer,
  sampleTrack,
  trainKeyedS,
  fixTrainLaps,
  evalKeys as evalAnimKeys,
  upsertKey,
  mirrorValues,
  type ActorAnimTrack,
  type AnimContact,
  type AnimInterp,
  type AnimKey,
  type AnimRigKind,
  type ChannelValues,
  type ProjectActorAnim,
  TRAIN_CH,
  TRAIN_ID,
} from './anim/animRig';
import { allCamKeyLists, CAM_CHANNELS, camKeysOf } from './rigmoFormat';
import type { Projection } from '../sim/cameraRig';
import { MAP_INFO, type SceneTheme } from '../sim/world';
import type { CameraGizmoMode } from './cameraEntity';
import {
  activeCutAt,
  evalRawTransformAt,
  evalSmoothAt,
  evalTrackStateAt,
  resolveFollowTarget,
  evaluateSingleCamera,
  noCameraFallback,
  rotOfDir,
  trackFollowEye,
  type ActorLocator,
  type TrackState,
} from './cameraEval';
import {
  BUILTIN_PACKS,
  RIGMO_FORMAT_ID,
  RIGMO_VERSION,
  CAM_PALETTE,
  createDefaultCamera,
  makeCurve,
  cutEndFrame,
  parseRigmoJson,
  rigmoId,
  serializeRigmoFile,
  type ActorTargetBone,
  type BezierTuple,
  type CamChannel,
  type CamCut,
  type CamLensKey,
  type CamOpticsKey,
  type CamShakeKey,
  type CamTrackKey,
  type CamTransformKey,
  type CameraAimMode,
  type CompositionGuide,
  type CurveSpec,
  type CustomCurvePreset,
  type MotionClip2D,
  type MotionClipMode,
  type RigmoCamera,
  type RigmoCinematography,
  type RigmoFile,
  type RigmoProject,
  type TimeWarp,
} from './rigmoFormat';
import { getMotionScene, listMotionScenes } from './filmOverlay';
import { makeTimeWarp, retimeProject, warpsOf } from './timeWarp';
import { FPS, type Actor, type HorseActor, type Move, type Placement, type V3 } from './scene';
import {
  findCastAsset,
  isBuiltinAsset,
  onCastAssetsChange,
  registerEmbeddedCastAssets,
  syncCastAssetsFromDisk,
  type CastAsset,
} from './castAssets';
import { ROUTE_LENGTH } from '../sim/railway';

const STORAGE_KEY = 'rigmo.max.pack.v6';
const SESSION_UI_STORAGE_KEY = 'rigmo.max.sessionUi.v4';
const MAX_HISTORY = 50;

/** Tanda tangan sinematografi milik user (tanpa penanda simpan & kamera kerja viewport). */
function cineSig(p: RigmoProject) {
  const { userEdited: _u, savedAt: _s, workCamera: _w, codeSig: _c, ...rest } = p.cinematography;
  void _u;
  void _s;
  void _w;
  void _c;
  // Track kosong ditambahkan sendiri oleh app saat proyek dibuka. Itu bukan editan user.
  return JSON.stringify(rest, (key, value) =>
    (key === 'trackKeys' || key === 'smoothKeys') && Array.isArray(value) && !value.length ? undefined : value);
}

const POSE_LIB_KEY = 'rigmo.animPoseLib.v1';
/** Pose tersimpan: nilai kontrol (offset) + opsional pose penuh packed (manusia 42 float). */
export interface AnimPoseEntry {
  id: string;
  name: string;
  rig: AnimRigKind;
  values: ChannelValues;
  full?: number[];
  createdAt: string;
}

export type StudioModeId = 'animate' | 'playtest' | 'jointlab' | 'horselab';

export interface KeyRef {
  cameraId: string;
  channel: CamChannel;
  keyId: string;
}

export function keyRefToken(r: KeyRef): string {
  return `${r.cameraId}|${r.channel}|${r.keyId}`;
}

interface PersistedSessionUi {
  studioMode?: StudioModeId;
  viewMode?: 'free' | 'viewfinder';
  lockCameraToView?: boolean;
  showPiP?: boolean;
  showOverlays?: boolean;
  gizmoMode?: CameraGizmoMode;
  autoKey?: boolean;
  timelineCurveView?: boolean;
  muted?: boolean;
  selectedCameraId?: string | null;
  exactFrame?: number;
}

export type SelectedTimelineItem =
  | { kind: 'camKey'; cameraId: string; channel: CamChannel; keyId: string }
  /** diamond baris ringkasan kamera = semua key kamera itu di satu frame */
  | { kind: 'camFrame'; cameraId: string; frame: number }
  | { kind: 'cut'; cutId: string }
  | { kind: 'warp'; warpId: string }
  | { kind: 'motion2d'; clipId: string }
  | null;

/* ───────── Rekam langsung di scene ───────── */
export type SceneRecKind = 'actor' | 'horse' | 'train';
export interface SceneRecSubject {
  kind: SceneRecKind;
  id: string;
  name: string;
}
export interface SceneRecOptions {
  /** Hitung mundur sebelum rekam (detik). */
  countdownSec: number;
  /** Frame mulai: playhead atau awal shot yang sedang aktif. */
  startFrom: 'playhead' | 'shotStart';
  /** Berhenti otomatis di akhir shot / akhir work area, atau manual (F9). */
  autoStop: 'none' | 'shotEnd' | 'workEnd';
  /** Kamera selama rekam: kamera orang ketiga di belakang subjek, atau kamera shot (viewfinder). */
  camera: 'follow' | 'shot';
  /** Pemeran lain selama rekam: ikut main (take/procedural) atau disembunyikan. */
  others: 'play' | 'hide';
  /** Sesudah rekaman berakhir: tahan pose terakhir, atau kembali (blend) ke gerak sebelumnya. */
  after: 'hold' | 'return';
  /** Panjang blend di sambungan (frame). */
  blend: number;
  /** Kecepatan awal jalan kaki: ikut gerak scene di frame mulai, diam, jalan, atau lari. */
  startFoot: SceneRecFootStart;
  /** Kecepatan awal kuda (subjek kuda / karakter berkuda): ikut scene, diam, jalan, trot, canter, gallop. */
  startHorse: SceneRecHorseStart;
  /** Karakter yang belum berkuda langsung duduk di pelana: '' = seperti di scene, '*' = kuda terdekat, selain itu id kuda. */
  mount: string;
}
export type SceneRecFootStart = 'scene' | 'stop' | 'walk' | 'run';
export type SceneRecHorseStart = 'scene' | 'stop' | 'walk' | 'trot' | 'canter' | 'gallop';
export const SCENE_REC_DEFAULTS: SceneRecOptions = {
  countdownSec: 5,
  startFrom: 'playhead',
  autoStop: 'none',
  camera: 'follow',
  others: 'play',
  after: 'hold',
  blend: 8,
  startFoot: 'scene',
  startHorse: 'scene',
  mount: '',
};
const SCENE_REC_KEY = 'rigmo.max.sceneRec.v1';
export interface SceneRecState {
  subject: SceneRecSubject;
  startFrame: number;
  /** Frame berhenti otomatis (null = manual). */
  stopFrame: number | null;
  /** prep = menunggu frame mulai tergambar; countdown = subjek sudah diambil alih, scene diam; recording = jalan. */
  phase: 'prep' | 'countdown' | 'recording';
  countdownEndsAt: number;
  /** Kuda yang ditunggangi subjek (sejak awal atau naik selama rekam). */
  horseId: string | null;
}
/** Ringkasan rekaman terakhir (untuk notifikasi di viewport). */
export interface SceneRecResult {
  ok: boolean;
  text: string;
  at: number;
}

export class RigmoSession {
  file: RigmoFile;

  /* ───────── project (dokumen) & penyimpanan permanen ───────── */
  /** Project yang terbuka: `pack:<packId>` (bawaan) atau `doc_…` (buatan user). */
  docId = '';
  /** Semua project yang dikenal (indeks lokal + disk). */
  docs: DocMeta[] = [];
  /** Aset map milik user (permanen, dipakai ulang lintas project). */
  mapAssets: MapAsset[] = [];
  /** Status simpan: tersimpan di disk / sedang menyimpan / hanya di browser / gagal. */
  saveState: 'saved' | 'saving' | 'local' | 'error' = 'saved';
  lastSavedAt = '';
  /** savedAt versi yang sedang terbuka (untuk memilih simpanan terbaru dari browser / disk). */
  private loadedSavedAt = '';
  private diskTimer: number | null = null;
  private pendingDiskText: string | null = null;
  /** Scene buatan user yang hanya tersisa di `cine/` / `actor-anim/` (scenenya hilang) — bisa dipulihkan. */
  orphanScenes: Array<{ id: string; title: string; cams: number; cuts: number; animTracks: number }> = [];
  /** Mode studio: `animate` = Kamera/Timeline; `playtest` = sandbox fisika WASD + Kuda RDR2; `jointlab` = Pose Lab; `horselab` = Model Kuda 3D */
  studioMode: StudioModeId = 'playtest';
  /** Mode pandang viewport ala Blender: `free` (Work Camera + Entitas Kamera 3D) vs `viewfinder` (Numpad 0) */
  viewMode: 'free' | 'viewfinder' = 'viewfinder';
  /** Frame terakhir hasil simulasi yang sudah ter-cache bersambung dari 0 (diisi stage; −1 = kosong). */
  simCachedUpTo = -1;
  lockCameraToView = false;
  /** keadaan lock sebelum Terbang dinyalakan, dikembalikan saat Terbang dimatikan */
  private lockBeforeFly = false;
  showPiP = true;
  showOverlays = true;
  gizmoMode: CameraGizmoMode = 'moveEye';
  /** RECORD: OFF (default) = perubahan kamera hanya pratinjau; ON = tiap perubahan tercatat di playhead. */
  autoKey = false;
  /** Spectator Positioning: W/A/S/D/Space/Alt (+Shift) menggerakkan kamera shot aktif di viewfinder (tidak saat play). */
  spectatorPositioning = false;
  /** Kecepatan gerak Spectator (tanpa Shift & dengan Shift, m/s) — berlaku untuk Free Spectator & Spectator Kamera. */
  spectatorSpeed = 32;
  spectatorShiftSpeed = 120;
  /** Cadangan kamera selama pratinjau (Record OFF) — dipulihkan saat play / seek / ganti proyek. */
  private camPreview = new Map<string, { frame: number; projectId: string; cam: RigmoCamera }>();
  timelineCurveView = false;
  muted = false;

  exactFrame = 0;
  playing = false;
  /** Bila true, saat memutar film multi-scene sampai ujung scene otomatis lanjut mulus ke scene berikutnya (Full Film 21+ Menit!). */
  autoAdvanceScenes = true;
  selectedCameraId: string | null = null;
  selectedItem: SelectedTimelineItem = null;
  /** Multi-seleksi keyframe di Timeline (Box Select / Shift+Click) untuk seret & hapus massal. */
  selectedKeys: KeyRef[] = [];
  defaultNewKeyCurve: CurveSpec = makeCurve('cubicInOut');

  /** Diisi oleh RigmoStage agar perubahan mode bidik (`lookActor` / `followActor`) bisa membaca posisi aktor. */
  actorLocator?: ActorLocator;
  onMapReloadNeeded?: (file: RigmoFile) => void;
  /** Dipanggil tepat saat keluar dari `viewfinder` -> `free` agar Spectator ditaruh persis di posisi kamera aktif! */
  onExitViewfinderToFree?: (stepBack: boolean) => void;
  private copiedKeyClipboard: { channel: CamChannel; payload: string } | null = null;
  /** Tanda tangan sinematografi saat dimuat/disimpan per proyek (deteksi edit user). */
  private cineBaseline = new Map<string, string>();
  /** tanda tangan kamera hasil build kode per proyek (untuk mendeteksi kode berubah) */
  private codeSigs = new Map<string, string>();
  /** Override sinematografi user dari file proyek `cine/<id>.json` (dev server). */
  private cineRepo: Record<string, { cinematography?: RigmoCinematography }> = {};
  private cinePostTimer: number | null = null;
  /** Status penyimpanan override kamera ke file proyek (ditampilkan di UI). */
  cineSaveState: 'idle' | 'saving' | 'saved' | 'error' = 'idle';

  /* ───────── Animasi aktor buatan user (control rig + keyframe) ───────── */
  /** Aktor/kuda yang sedang dianimasikan (dipilih di viewport / outliner). */
  animSel: { actorId: string; rig: AnimRigKind } | null = null;
  /** Kontrol sendi terpilih (mis. `hand_L`). */
  animControl: string | null = null;
  /** Auto-key animasi: ON = setiap ubah pose langsung jadi key di playhead. OFF = pratinjau sampai ditekan I. */
  animAutoKey = true;
  /** Move berlaku hanya selama aktor ini dipilih. Mode bebas tetap memakai key Root. */
  animMove = false;
  animProcedural = true;
  animMovePace: 'walk' | 'run' = 'walk';
  animHorsePace: HorsePace = 'walk';
  /** Frame dan revisi yang sudah dihitung rig untuk angka sudut di inspector. */
  animPoseKey = '';
  /** Nilai belum di-key (Auto-key OFF) — dibuang saat playhead pindah / play. */
  animPreview: { projectId: string; frame: number; actorId: string; values: ChannelValues } | null = null;
  /** Key animasi terpilih di timeline (`control` kosong = baris ringkasan aktor). */
  animSelKeys: Array<{ actorId: string; control: string | null; frame: number }> = [];
  private animBaseline = new Map<string, string>();
  private animRepo: Record<string, { actorAnim?: ProjectActorAnim }> = {};
  private animPostTimer: number | null = null;
  animSaveState: 'idle' | 'saving' | 'saved' | 'error' = 'idle';
  /** Jangkauan edit lokal (frame): key baru memudar kembali ke animasi lama sejauh ini. 0 = global. */
  animEditFalloff = 12;
  /** Toleransi bake take → pose key (cm). */
  animBakeTolCm = 1.5;
  /** Library take rekaman Playtest (ringkasan). */
  takeLibrary: TakeSummary[] = [];
  private takeCache = new Map<string, TakeClip>();
  /** Take terpasang yang dipilih di timeline. */
  animSelTake: { actorId: string; takeId: string } | null = null;
  /** Layer tujuan edit (id layer, `edit` = layer dasar). */
  animLayerId: string = BASE_LAYER;
  /** Kontak terpilih di timeline. */
  animSelContact: { actorId: string; contactId: string } | null = null;
  /** Onion skin: ghost pose ±count × step frame dari playhead (aktor terpilih). */
  animOnion = { on: false, count: 2, step: 3 };
  setAnimOnion(patch: Partial<RigmoSession['animOnion']>) {
    this.animOnion = { ...this.animOnion, ...patch };
    this.notify();
  }
  /** Library pose (disimpan di localStorage + `actor-anim/poses.json`). */
  poseLib: AnimPoseEntry[] = [];
  /** Clipboard pose (Ctrl+C / Ctrl+V / Ctrl+Shift+V). */
  animClipboard: { rig: AnimRigKind; values: ChannelValues } | null = null;
  /** Pesan singkat untuk panel animasi (mis. layer bobot 0 tidak bisa diedit). */
  animNotice = '';

  /** Opsi rekam di scene (tersimpan antar sesi). */
  sceneRecOpts: SceneRecOptions = (() => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SCENE_REC_KEY) : null;
      if (raw) return { ...SCENE_REC_DEFAULTS, ...(JSON.parse(raw) as Partial<SceneRecOptions>) };
    } catch {
      // abaikan
    }
    return { ...SCENE_REC_DEFAULTS };
  })();
  /** Rekaman yang sedang berjalan (null = tidak merekam). */
  sceneRec: SceneRecState | null = null;
  /** Panel pilih subjek rekam terbuka. */
  sceneRecPicker = false;
  /** Subjek terpilih di panel pilih rekam (id aktor / kuda / kereta). */
  sceneRecPick: string | null = null;
  /** Hasil rekaman terakhir (notifikasi). */
  sceneRecResult: SceneRecResult | null = null;
  /** Jam film eksternal selama rekam (frame dari waktu simulasi), menggantikan jam dinding di `tick`. */
  recClock: (() => number) | null = null;

  setSceneRecOpts(patch: Partial<SceneRecOptions>) {
    const o = { ...this.sceneRecOpts, ...patch };
    o.countdownSec = Math.max(0, Math.min(30, Math.round(o.countdownSec)));
    o.blend = Math.max(0, Math.min(48, Math.round(o.blend)));
    this.sceneRecOpts = o;
    try {
      localStorage.setItem(SCENE_REC_KEY, JSON.stringify(o));
    } catch {
      // abaikan
    }
    this.notify();
  }

  setSceneRecPicker(open: boolean) {
    this.sceneRecPicker = open;
    if (open) {
      const subs = this.sceneRecSubjects();
      const pref = this.animSel?.actorId;
      if (!subs.some((x) => x.id === this.sceneRecPick)) this.sceneRecPick = subs.find((x) => x.id === pref)?.id ?? subs[0]?.id ?? null;
      if (pref && subs.some((x) => x.id === pref)) this.sceneRecPick = pref;
    }
    this.notify();
  }

  setSceneRecPick(id: string | null) {
    this.sceneRecPick = id;
    this.notify();
  }

  /** Kunci UI untuk render ulang (status rekam). */
  /**
   * Gabung key kereta hasil rekaman ke key lama: rekaman disejajarkan ke putaran rute kurva lama di frame awalnya,
   * lalu loncatan putaran yang tersisa disambung (lihat `fixTrainLaps`).
   */
  private mergeTrainKeys(keep: AnimKey[], rec: AnimKey[]): AnimKey[] {
    let add = rec;
    if (keep.length && rec.length) {
      const ref = evalAnimKeys(keep, rec[0].f);
      const n = Math.round((ref - rec[0].v) / ROUTE_LENGTH);
      if (n) add = rec.map((k) => ({ ...k, v: +(k.v + n * ROUTE_LENGTH).toFixed(3) }));
    }
    const merged = [...keep, ...add].sort((x, y) => x.f - y.f);
    return fixTrainLaps(merged, ROUTE_LENGTH, FPS) ?? merged;
  }

  /**
   * Kecepatan TETAP segmen key kereta f0→f1 (km/h, minus = mundur): key f1 dipindah agar segmen linear dengan
   * kecepatan itu, key penahan di dalam segmen dibuang, key sesudah f1 ikut bergeser (gerak sesudahnya tidak berubah).
   */
  setTrainLegSpeed(f0: number, f1: number, kmh: number, history = false) {
    const tr = this.animTrack(TRAIN_ID);
    const keys = tr?.ch[TRAIN_CH];
    if (!tr || !keys || this.playing) return;
    const ia = keys.findIndex((k) => k.f === f0);
    const ib = keys.findIndex((k) => k.f === f1);
    if (ia < 0 || ib <= ia) return;
    if (history) this.pushUndoSnapshot();
    const want = keys[ia].v + (kmh / 3.6) * ((f1 - f0) / FPS);
    const delta = want - keys[ib].v;
    const next: AnimKey[] = [];
    keys.forEach((k, i) => {
      if (i === ia) next.push({ ...k, i: 'linear', pin: undefined });
      else if (i > ia && i < ib) return;
      else if (i >= ib) next.push({ ...k, v: +(k.v + delta).toFixed(3) });
      else next.push(k);
    });
    tr.ch[TRAIN_CH] = next;
    if (this.animPreview?.actorId === TRAIN_ID) this.animPreview = null;
    this.commit();
  }

  /** Perbaiki loncatan putaran rute di key kereta project aktif (data lama). true bila ada yang diubah. */
  repairTrainLaps(): boolean {
    const tr = this.project.actorAnim?.tracks?.[TRAIN_ID];
    const keys = tr?.ch[TRAIN_CH];
    if (!tr || !keys?.length) return false;
    const fixed = fixTrainLaps(keys, ROUTE_LENGTH, FPS);
    if (!fixed) return false;
    tr.ch[TRAIN_CH] = fixed;
    this.commit(false);
    return true;
  }

  /* ═══════════════════════ PEMERAN (spawn manusia & kuda dari aset) ═══════════════════════ */

  /** Jenis yang sedang dibuka di tab Pemeran (menu Add bisa langsung membuka bagian kuda). */
  castPanelKind: 'human' | 'horse' = 'human';
  setCastPanelKind(k: 'human' | 'horse') {
    this.castPanelKind = k;
    this.notify();
  }

  /** Nama unik di scene: "Walt", "Walt 2", ... */
  private uniqueCastName(base: string) {
    const st = this.project.aiStage;
    const taken = new Set([...st.actors.map((a) => a.name), ...(st.horses ?? []).map((h) => h.name)]);
    if (!taken.has(base)) return base;
    for (let i = 2; ; i++) if (!taken.has(`${base} ${i}`)) return `${base} ${i}`;
  }
  private uniqueCastId(prefix: string) {
    const st = this.project.aiStage;
    const taken = new Set([...st.actors.map((a) => a.id), ...(st.horses ?? []).map((h) => h.id)]);
    const base = prefix.replace(/[^\w]+/g, '_').toLowerCase().slice(0, 24) || 'pemeran';
    if (!taken.has(base)) return base;
    for (let i = 2; ; i++) if (!taken.has(`${base}_${i}`)) return `${base}_${i}`;
  }

  /** Salin aset custom ke file project (aset bawaan tidak perlu disalin). */
  private embedCastAsset(assetId: string) {
    if (isBuiltinAsset(assetId)) return;
    const a = findCastAsset(assetId);
    if (!a) return;
    const list = (this.file.castAssets ?? []).filter((x) => x.id !== a.id);
    this.file.castAssets = [...list, structuredClone(a)];
  }

  /** Aset custom diubah di panel Pemeran → salinan di file & kuda yang memakainya ikut diperbarui. */
  private refreshEmbeddedCastAssets() {
    let changed = false;
    if (this.file.castAssets?.length) {
      this.file.castAssets = this.file.castAssets.map((x) => {
        const cur = findCastAsset(x.id);
        if (cur && cur.savedAt !== x.savedAt) {
          changed = true;
          return structuredClone(cur);
        }
        return x;
      });
    }
    for (const p of this.file.projects) {
      for (const h of p.aiStage.horses ?? []) {
        const a = h.asset ? findCastAsset(h.asset) : undefined;
        if (a?.kind !== 'horse') continue;
        if (h.coat !== a.coat || JSON.stringify([h.tack, h.hair]) !== JSON.stringify([a.tack, a.hair])) {
          h.coat = a.coat;
          h.tack = { ...a.tack };
          h.hair = { ...a.hair };
          changed = true;
        }
      }
    }
    if (changed) this.commit(false);
    else this.notify();
  }

  /** Tambah manusia dari aset ke scene aktif di `at`. Mengembalikan id aktor. */
  spawnHuman(assetId: string, at: Placement): string | null {
    const a = findCastAsset(assetId);
    if (!a || a.kind !== 'human' || this.playing) return null;
    this.pushUndoSnapshot();
    const id = this.uniqueCastId(a.name);
    const actor: Actor = {
      id,
      character: a.id,
      name: this.uniqueCastName(a.name),
      x: +at.x.toFixed(2),
      z: +at.z.toFixed(2),
      ...(at.y !== undefined ? { y: +at.y.toFixed(2) } : {}),
      heading: Math.round(at.heading),
      pose: 'idle',
      expression: 'neutral',
      left: 0,
      right: 0,
      head: 0,
    };
    this.project.aiStage.actors.push(actor);
    this.embedCastAsset(a.id);
    this.commit();
    return id;
  }

  /** Tambah kuda dari aset ke scene aktif di `at`. Mengembalikan id kuda. */
  spawnHorse(assetId: string, at: Placement): string | null {
    const a = findCastAsset(assetId);
    if (!a || a.kind !== 'horse' || this.playing) return null;
    this.pushUndoSnapshot();
    const id = this.uniqueCastId(a.name);
    const h: HorseActor = {
      id,
      name: this.uniqueCastName(a.name),
      coat: a.coat,
      tack: { ...a.tack },
      hair: { ...a.hair },
      asset: a.id,
      x: +at.x.toFixed(2),
      z: +at.z.toFixed(2),
      heading: Math.round(at.heading),
    };
    (this.project.aiStage.horses ??= []).push(h);
    this.embedCastAsset(a.id);
    this.commit();
    return id;
  }

  /** Ganti aset (kostum / bulu) pemeran yang sudah ada di scene; gerak & animasinya tetap. */
  setCastMemberAsset(memberId: string, assetId: string) {
    const a = findCastAsset(assetId);
    if (!a) return;
    const st = this.project.aiStage;
    const actor = st.actors.find((x) => x.id === memberId);
    const horse = (st.horses ?? []).find((x) => x.id === memberId);
    if (a.kind === 'human' && actor) {
      if (actor.character === a.id) return;
      this.pushUndoSnapshot();
      actor.character = a.id;
    } else if (a.kind === 'horse' && horse) {
      this.pushUndoSnapshot();
      horse.coat = a.coat;
      horse.tack = { ...a.tack };
      horse.hair = { ...a.hair };
      horse.asset = a.id;
    } else return;
    this.embedCastAsset(a.id);
    this.commit();
  }

  renameCastMember(memberId: string, name: string) {
    const st = this.project.aiStage;
    const m = st.actors.find((x) => x.id === memberId) ?? (st.horses ?? []).find((x) => x.id === memberId);
    const n = name.trim();
    if (!m || !n || m.name === n) return;
    this.pushUndoSnapshot();
    m.name = n;
    this.commit();
  }

  /** Hapus pemeran dari scene beserta kunci gerak & animasinya (bisa di-undo). */
  removeCastMember(memberId: string) {
    const st = this.project.aiStage;
    const isActor = st.actors.some((x) => x.id === memberId);
    const isHorse = (st.horses ?? []).some((x) => x.id === memberId);
    if (!isActor && !isHorse) return;
    this.pushUndoSnapshot();
    st.actors = st.actors.filter((x) => x.id !== memberId);
    if (st.horses) {
      st.horses = st.horses.filter((x) => x.id !== memberId);
      for (const h of st.horses) if (h.initialRider === memberId) delete h.initialRider;
    }
    st.keys = st.keys.filter((k) => {
      const r = k as { actor?: string; horse?: string };
      return r.actor !== memberId && r.horse !== memberId;
    });
    if (this.project.actorAnim?.tracks?.[memberId]) delete this.project.actorAnim.tracks[memberId];
    if (this.animSel?.actorId === memberId) this.animSel = null;
    this.commit();
  }

  /** Aset custom yang dipakai di project ini (untuk ditampilkan / ekspor). */
  get embeddedCastAssets(): CastAsset[] {
    return this.file.castAssets ?? [];
  }

  /** Kunci render ulang panel animasi: nilai pratinjau / key (editRev), pilihan aktor/kontrol/key/take/layer. */
  get animUiKey(): string {
    const sel = this.animSel ? `${this.animSel.actorId}:${this.animSel.rig}` : '-';
    const keys = this.animSelKeys.map((k) => `${k.actorId}/${k.control ?? ''}/${k.frame}`).join(',');
    return `${this.editRev}|${sel}|${this.animControl ?? ''}|${keys}|${this.animSelTake?.takeId ?? ''}|${this.animLayerId}|${
      this.animSelContact?.contactId ?? ''
    }|${this.animPoseKey}|${this.animAutoKey}|${this.animMove}|${this.animProcedural}|${this.animMovePace}|${this.animHorsePace}|${this.animNotice}|${this.animSaveState}|${this.animPreview ? this.animPreview.actorId : ''}`;
  }

  get sceneRecUiKey(): string {
    const r = this.sceneRec;
    return `${r ? `${r.phase}:${r.subject.id}:${r.horseId ?? ''}` : '-'}|${this.sceneRecPicker}:${this.sceneRecPick}|${this.sceneRecResult?.at ?? 0}|${JSON.stringify(this.sceneRecOpts)}`;
  }

  /** Daftar pemeran yang bisa direkam di scene ini. */
  sceneRecSubjects(): SceneRecSubject[] {
    const st = this.project.aiStage;
    const out: SceneRecSubject[] = [];
    for (const a of st.actors) out.push({ kind: 'actor', id: a.id, name: a.name || a.id });
    for (const h of st.horses ?? []) out.push({ kind: 'horse', id: h.id, name: h.name || h.id });
    if (this.trainAvailable) out.push({ kind: 'train', id: TRAIN_ID, name: 'Kereta No. 27' });
    return out;
  }

  placeProceduralMove(actorId: string, f0: number, samples: number[]) {
    const name = this.animMovePace === 'walk' ? 'Jalan' : 'Lari';
    const clip = { id: rigmoId('move'), name, createdAt: new Date().toISOString(), n: samples.length / HUMAN_FLOATS, human: samples };
    const { f1 } = this.applySceneRecording({
      f0, clip, parts: [{ actorId, part: 'human', cutIn: true }], blend: 4, after: 'hold',
    });
    this.animNotice = `${name} tersimpan di f${f0}–${f1}. Ctrl+Z untuk membatalkan.`;
    this.seek(f1);
  }

  placeHorseMove(move: ProceduralHorseMove, f0: number) {
    const name = HORSE_PACES[move.pace].label + (move.rider ? ' · Berkuda' : ' · Kuda');
    const clip: TakeClip = {
      id: rigmoId('move'), name, createdAt: new Date().toISOString(), n: move.samples.length / HORSE_FLOATS,
      horse: move.samples, human: move.rider ? move.riderSamples : undefined, mounted: !!move.rider,
    };
    const parts: Parameters<RigmoSession['applySceneRecording']>[0]['parts'] = [
      { actorId: move.horseId, part: 'horse', cutIn: true },
    ];
    if (move.rider) parts.push({ actorId: move.rider.id, part: 'human', cutIn: true });
    const { f1 } = this.applySceneRecording({ f0, clip, parts, blend: 4, after: 'hold', riderInSeatSpace: true });
    this.animNotice = `${name} tersimpan di f${f0}–${f1}. Ctrl+Z untuk membatalkan.`;
    this.seek(f1);
  }

  /**
   * Terapkan hasil rekam di scene sebagai SATU langkah undo: klip disalin ke proyek, take dipasang tepat di
   * `f0` tanpa penyelarasan, rentang lama dikosongkan (take dipotong/dipecah, pose key bake di tengah dibuang),
   * sambungan diberi blend, dan sesudahnya pose ditahan (atau kembali ke gerak lama). Key kereta di rentang diganti.
   */
  applySceneRecording(a: {
    f0: number;
    clip: TakeClip;
    /** `cutIn` = tanpa blend masuk (subjek dipindah jauh di frame mulai, mis. langsung naik kuda lain). */
    parts: Array<{ actorId: string; part: 'human' | 'horse'; cutIn?: boolean }>;
    trainKeys?: AnimKey[];
    blend: number;
    after: 'hold' | 'return';
    /** IK pelana Move dihitung sebelum offset Root milik penunggang. */
    riderInSeatSpace?: boolean;
  }): { f1: number; takeIds: string[] } {
    this.pushUndoSnapshot();
    const p = this.project;
    const f0 = a.f0;
    const f1 = f0 + a.clip.n - 1;
    p.actorAnim ??= { tracks: {} };
    p.actorAnim.clips ??= {};
    if (a.parts.length) {
      const clip = p.actorAnim.clips[a.clip.id] = structuredClone(a.clip);
      const horse = a.parts.find((part) => part.part === 'horse');
      const track = horse && this.animTrack(horse.actorId);
      if (track) rebaseHorseRoot(clip, track, f0);
    }
    // rekaman melewati akhir scene → scene diperpanjang (work area ikut bila menempel di akhir)
    if (f1 > p.duration) {
      const atEnd = p.workArea[1] >= p.duration - 1;
      p.duration = f1 + 1;
      if (atEnd) p.workArea = [p.workArea[0], p.duration];
    }
    const blend = Math.max(0, Math.min(Math.floor((f1 - f0) / 3), a.blend));
    const link = a.parts.length > 1 ? rigmoId('link') : undefined;
    const takeIds: string[] = [];
    for (const part of a.parts) {
      const rig = this.animRigOf(part.actorId);
      if (!rig) continue;
      const tr = this.ensureAnimTrack(part.actorId, rig);
      const human = p.actorAnim.clips[a.clip.id].human;
      if (part.part === 'human' && human && !a.riderInSeatSpace) rebaseHumanRoot(human, tr, f0);
      // Bila Rekam dimulai tepat di ujung Move, jangan blend kembali ke lokasi simulasi lama
      // setelah sampel terakhir take kiri habis.
      const left = tr.takes?.slice().reverse().find((t) => t.f0 < f0 && takeEnd(t) >= f0);
      const blendIn = left?.hold ? Math.min(blend, takeEnd(left) - f0 + 1) : blend;
      const cut = carveTakes(tr.takes ?? [], f0, f1, blend, () => rigmoId('pt'));
      let hasAfter = cut.hasAfter;
      const pk = tr.poseKeys ?? [];
      if (pk.length) {
        const lo = f0 + blend;
        const hi = f1 - blend;
        if (pk[0].f <= f1 + 1 && pk[pk.length - 1].f >= f1 + 1) hasAfter = true;
        tr.poseKeys = pk.filter((k) => k.f < lo || k.f > hi);
        // tahan pose dari bake lama berakhir saat rekaman baru mulai
        const last = tr.poseKeys[tr.poseKeys.length - 1];
        if (last && last.h && last.f < f0) delete last.h;
      }
      const take: PlacedTake = {
        id: rigmoId('pt'),
        clip: a.clip.id,
        name: a.clip.name,
        part: part.part,
        f0,
        inF: 0,
        outF: a.clip.n - 1,
        xf: { ...IDENTITY_XF },
        link,
        blendIn: part.cutIn ? 0 : blendIn,
        blendOut: hasAfter || a.after === 'return' ? blend : 0,
        hold: !hasAfter && a.after === 'hold',
        source: 'scene',
      };
      tr.takes = [...cut.takes, take];
      takeIds.push(take.id);
    }
    if (a.trainKeys?.length && this.trainAvailable) {
      const tr = this.ensureAnimTrack(TRAIN_ID, 'train');
      const lo = a.trainKeys[0].f;
      const hi = a.trainKeys[a.trainKeys.length - 1].f;
      const old = tr.ch[TRAIN_CH] ?? [];
      // rekaman pertama: gerak asli kereta sebelum rekaman dipertahankan (key tidak menahan ke belakang)
      if (!old.length) tr.keyHold = { before: false, after: a.after === 'hold' };
      const keep = old.filter((k) => k.f < lo || k.f > hi);
      tr.ch[TRAIN_CH] = this.mergeTrainKeys(keep, a.trainKeys);
    }
    this.gcTakeClips();
    if (a.parts.length && takeIds.length) this.animSelTake = { actorId: a.parts[0].actorId, takeId: takeIds[0] };
    this.commit();
    return { f1, takeIds };
  }

  /** Catat hasil rekam untuk notifikasi viewport. */
  setSceneRecResult(ok: boolean, text: string) {
    this.sceneRecResult = { ok, text, at: Date.now() };
    this.notify();
  }

  private listeners = new Set<() => void>();
  private undoStack: string[] = [];
  private redoStack: string[] = [];
  /** Salinan riwayat Undo/Redo di IndexedDB → tetap bisa Ctrl+Z setelah refresh. */
  private undoPersist = new PersistentUndo();
  private playPrevNow = 0;
  private saveTimer: number | null = null;

  constructor() {
    this.file = this.loadInitialFile();
    registerEmbeddedCastAssets(this.file.castAssets);
    onCastAssetsChange(() => this.refreshEmbeddedCastAssets());
    if (typeof window !== 'undefined') void this.syncFromStores().finally(() => this.restoreUndoHistory());
    const proj = this.project;
    this.selectedCameraId = proj.cinematography.cameras[0]?.id ?? null;
    this.loadSessionUi();
    try {
      const rawSpd = localStorage.getItem('rigmo.spectatorSpeed.v1');
      if (rawSpd) {
        const parsed = JSON.parse(rawSpd) as { normal?: number; shift?: number };
        if (typeof parsed.normal === 'number' && Number.isFinite(parsed.normal)) {
          this.spectatorSpeed = +Math.max(0.5, Math.min(250, parsed.normal)).toFixed(1);
        }
        if (typeof parsed.shift === 'number' && Number.isFinite(parsed.shift)) {
          this.spectatorShiftSpeed = +Math.max(1, Math.min(600, parsed.shift)).toFixed(1);
        }
      }
    } catch {}
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this.flushFileSave(true);
        this.saveSessionUi();
      });
      // tab disembunyikan / ditutup → simpan ke disk sekarang (bukan menunggu debounce)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.flushFileSave(true);
      });
    }
  }

  /**
   * Isi file untuk sidik riwayat undo = bagian yang BENAR-BENAR dibawa lintas refresh: peta + sinematografi tiap
   * proyek (kamera, cut, slow-mo). Koreografi dibangun ulang dari kode tiap start, jadi tidak ikut dihitung.
   */
  private undoHeadJson(): string {
    return JSON.stringify([this.file.map.id, this.file.projects.map((p) => [p.id, p.cinematography])]);
  }

  /** Setelah start & sinkron file cine: pulihkan riwayat undo tersimpan bila isi file masih sama persis. */
  private async restoreUndoHistory() {
    const got = await this.undoPersist.restore(this.undoHeadJson());
    if (got && !this.undoStack.length && !this.redoStack.length) {
      this.undoStack = got.undo;
      this.redoStack = got.redo;
      this.notify();
      return;
    }
    // ada edit sebelum restore selesai / riwayat lama tidak cocok → simpan riwayat yang sedang berjalan
    if (this.undoStack.length || this.redoStack.length) this.undoPersist.seed(this.undoStack, this.redoStack, this.undoHeadJson());
  }

  private loadSessionUi() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SESSION_UI_STORAGE_KEY) : null;
      if (!raw) return;
      const ui = JSON.parse(raw) as PersistedSessionUi;
      if (!ui || typeof ui !== 'object') return;
      if (
        ui.studioMode === 'animate' ||
        ui.studioMode === 'playtest' ||
        ui.studioMode === 'jointlab' ||
        ui.studioMode === 'horselab'
      ) {
        this.studioMode = ui.studioMode;
      }
      if (ui.viewMode === 'free' || ui.viewMode === 'viewfinder') this.viewMode = ui.viewMode;
      // Lock Camera to View selalu mulai MATI (seperti Record): lock yang tertinggal dari sesi lalu menggeser kamera shot diam-diam
      if (typeof ui.showPiP === 'boolean') this.showPiP = ui.showPiP;
      if (typeof ui.showOverlays === 'boolean') this.showOverlays = ui.showOverlays;
      if (ui.gizmoMode === 'select' || ui.gizmoMode === 'moveEye' || ui.gizmoMode === 'moveTarget') {
        this.gizmoMode = ui.gizmoMode;
      }
      // Record selalu mulai OFF (tidak dimuat dari sesi lalu) agar tidak ada keyframe tercatat tanpa sengaja
      if (typeof ui.timelineCurveView === 'boolean') this.timelineCurveView = ui.timelineCurveView;
      if (typeof ui.muted === 'boolean') this.muted = ui.muted;
      if (typeof ui.exactFrame === 'number' && Number.isFinite(ui.exactFrame)) {
        this.exactFrame = Math.max(0, Math.min(this.project.duration, ui.exactFrame));
      }
      if (ui.selectedCameraId && this.cameras.some((c) => c.id === ui.selectedCameraId)) {
        this.selectedCameraId = ui.selectedCameraId;
      }
    } catch {
      // Abaikan bila localStorage kosong / korup
    }
  }

  private saveSessionUi() {
    try {
      if (typeof localStorage === 'undefined') return;
      const payload: PersistedSessionUi = {
        studioMode: this.studioMode,
        viewMode: this.viewMode,
        lockCameraToView: this.lockCameraToView,
        showPiP: this.showPiP,
        showOverlays: this.showOverlays,
        gizmoMode: this.gizmoMode,
        autoKey: this.autoKey,
        timelineCurveView: this.timelineCurveView,
        muted: this.muted,
        selectedCameraId: this.selectedCameraId,
        exactFrame: Math.round(this.exactFrame),
      };
      localStorage.setItem(SESSION_UI_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Abaikan
    }
  }

  flushFileSave(final = false) {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.detectCineEdits();
    this.detectAnimEdits();
    this.undoPersist.setHead(this.undoHeadJson());
    this.persistDoc(final);
  }

  private loadInitialFile(): RigmoFile {
    this.docs = readIndex();
    this.mapAssets = readLocalMapAssets();
    let active = readActiveDocId();
    // migrasi simpanan lama (satu file `rigmo.max.pack.v6`) → project di penyimpanan baru
    if (!active) {
      try {
        const legacy = localStorage.getItem(STORAGE_KEY);
        if (legacy) {
          const parsed = parseRigmoJson(legacy);
          const key = parsed.activeProjectId?.startsWith('last_bloom_') ? 'last_bloom' : parsed.map.id;
          const pack = BUILTIN_PACKS.find((b) => b.id === key);
          const id = pack ? `pack:${pack.id}` : rigmoId('doc');
          parsed.docId = id;
          if (pack) parsed.packId = pack.id;
          writeLocalDoc(id, serializeRigmoFile(parsed));
          active = id;
        }
      } catch {
        // simpanan lama rusak: abaikan
      }
    }
    if (!active && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('film') === 'last_bloom') {
      active = 'pack:last_bloom';
    }
    if (active) {
      const f = this.buildDoc(active, readLocalDoc(active));
      if (f) return f;
    }
    return this.buildDoc(`pack:${BUILTIN_PACKS[0].id}`, null)!;
  }

  /**
   * Susun project dari simpanan (teks .rigmo) — project bawaan digabung dengan paket kode terbaru.
   * Mengembalikan null bila project user tidak punya simpanan.
   */
  private buildDoc(docId: string, savedText: string | null): RigmoFile | null {
    let saved: RigmoFile | null = null;
    if (savedText) {
      try {
        saved = parseRigmoJson(savedText);
      } catch {
        saved = null;
      }
    }
    const packId = docId.startsWith('pack:') ? docId.slice(5) : null;
    let file: RigmoFile | null;
    if (packId) {
      if (!BUILTIN_PACKS.some((b) => b.id === packId)) return null;
      file = this.mergeBuiltin(packId, saved);
    } else file = saved;
    if (!file) return null;
    // aset pemeran custom yang ikut tersimpan di file (project dari komputer / browser lain)
    registerEmbeddedCastAssets(file.castAssets);
    file.title = tidyLabel(file.title);
    if (file.map?.name) file.map.name = tidyLabel(file.map.name);
    for (const p of file.projects) p.title = tidyLabel(p.title);
    file.docId = docId;
    if (packId) file.packId = packId;
    else delete file.packId;
    this.docId = docId;
    this.loadedSavedAt = saved?.savedAt ?? '';
    return file;
  }

  /**
   * Project bawaan = scene dari kode (selalu versi terbaru) + simpanan user:
   *  • kamera/cut/slow-mo & animasi aktor hasil edit user (lokal / `cine/` / `actor-anim/`, terbaru menang);
   *  • scene yang DITAMBAHKAN user (tidak ada di kode) dipertahankan utuh, urutan scene mengikuti simpanan;
   *  • judul project/scene & map yang diganti user, serta scene bawaan yang dihapus user.
   */
  private mergeBuiltin(packId: string, saved: RigmoFile | null): RigmoFile {
    const pack = BUILTIN_PACKS.find((b) => b.id === packId)!;
    const fresh = pack.build();
    this.applyCineOverrides(fresh, saved ?? undefined);
    if (!saved) return fresh;
    const removed = new Set(saved.removedSceneIds ?? []);
    const byId = new Map(fresh.projects.map((p) => [p.id, p] as const));
    const out: RigmoProject[] = [];
    for (const sp of saved.projects) {
      const fp = byId.get(sp.id);
      if (fp) {
        if (sp.titleEdited) {
          fp.title = sp.title;
          fp.titleEdited = true;
        }
        out.push(fp);
        byId.delete(sp.id);
      } else if (!removed.has(sp.id)) out.push(this.withRepoOverrides(sp));
    }
    for (const fp of fresh.projects) if (byId.has(fp.id) && !removed.has(fp.id)) out.push(fp);
    if (out.length) fresh.projects = out;
    if (saved.removedSceneIds?.length) fresh.removedSceneIds = [...saved.removedSceneIds];
    if (saved.userTitle) {
      fresh.title = saved.title;
      fresh.userTitle = true;
    }
    if (saved.mapOverride) {
      fresh.map = saved.map;
      fresh.mapOverride = true;
    }
    if (saved.customCurvePresets?.length) fresh.customCurvePresets = saved.customCurvePresets;
    // aset pemeran custom yang dipakai scene project ini (agar tampil sama di komputer lain)
    if (saved.castAssets?.length) fresh.castAssets = saved.castAssets;
    if (fresh.projects.some((p) => p.id === saved.activeProjectId)) fresh.activeProjectId = saved.activeProjectId;
    else fresh.activeProjectId = fresh.projects[0].id;
    return fresh;
  }

  /** Scene user di project bawaan: kamera/animasi dari `cine/` & `actor-anim/` bila lebih baru dari simpanan. */
  private withRepoOverrides(sp: RigmoProject): RigmoProject {
    const rc = this.cineRepo[sp.id]?.cinematography;
    if (rc?.userEdited && (!sp.cinematography.userEdited || (rc.savedAt ?? '') > (sp.cinematography.savedAt ?? ''))) {
      sp.cinematography = structuredClone(rc);
    }
    const ra = this.animRepo[sp.id]?.actorAnim;
    if (ra?.userEdited && (ra.savedAt ?? '') > (sp.actorAnim?.savedAt ?? '')) sp.actorAnim = structuredClone(ra);
    this.cineBaseline.set(sp.id, cineSig(sp));
    this.animBaseline.set(sp.id, JSON.stringify(sp.actorAnim?.tracks ?? {}));
    return sp;
  }

  /* ───────── override sinematografi milik user (kamera, cut, slow-mo) ───────── */

  /**
   * Terapkan override user ke file hasil build dari kode: sumber = simpanan lokal (`local`) & file proyek `cine/`
   * (yang terbaru menang). Key panggung di-retime dari slow-mo kode ke slow-mo user agar aksi tetap sinkron.
   */
  private applyCineOverrides(fresh: RigmoFile, local?: RigmoFile) {
    for (const p of fresh.projects) {
      // Kamera hasil edit USER selalu menang atas kamera kode — tidak pernah dibuang otomatis walau kode berubah.
      // (Kembali ke versi kode hanya lewat "Reset to Code" yang diklik user sendiri.)
      this.codeSigs.set(p.id, cineSig(p));
      const cands = [local?.projects.find((q) => q.id === p.id)?.cinematography, this.cineRepo[p.id]?.cinematography].filter(
        (c): c is RigmoCinematography => !!c?.userEdited
      );
      if (cands.length) {
        const best = cands.sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))[0];
        if (best.timeWarps) retimeProject(p, best.timeWarps, false);
        p.cinematography = structuredClone(best);
      }
      // Restore only explicitly edited routes over a refreshed built-in pack.
      let appended = false;
      const keys = p.aiStage.keys;
      for (const k of local?.projects.find(q => q.id === p.id)?.aiStage.keys ?? []) {
        if (k.kind !== 'move' || !k.editedPath || !p.aiStage.actors.some(a => a.id === k.actor)) continue;
        const i = keys.findIndex(m => m.kind === 'move' && m.actor === k.actor && m.frame === k.frame);
        if (i >= 0) keys[i] = { ...structuredClone(k), id: keys[i].id };
        else if (k.id.startsWith('route_') && k.frame <= p.duration) {
          keys.push(structuredClone(k));
          appended = true;
        }
      }
      if (appended) keys.sort((a, b) => a.frame - b.frame);
      this.cineBaseline.set(p.id, cineSig(p));
      // Animasi aktor buatan user: versi terbaru (lokal vs file `anim/`) selalu menang atas kode.
      const animCands = [local?.projects.find((q) => q.id === p.id)?.actorAnim, this.animRepo[p.id]?.actorAnim].filter(
        (a): a is ProjectActorAnim => !!a?.userEdited
      );
      if (animCands.length) {
        p.actorAnim = structuredClone(animCands.sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))[0]);
      }
      this.animBaseline.set(p.id, JSON.stringify(p.actorAnim?.tracks ?? {}));
    }
  }

  /**
   * Sinkron async sesudah start: muat `cine/` & `actor-anim/`, daftar project & aset map di disk, lalu buka simpanan
   * project aktif yang paling baru (browser / IndexedDB / disk). Scene yatim (hanya tersisa di disk) dideteksi.
   */
  private async syncFromStores() {
    try {
      const ra = await fetch('/__rigmo_anim');
      if (ra.ok) this.animRepo = (await ra.json()) as typeof this.animRepo;
    } catch {
      // tanpa dev server
    }
    try {
      const res = await fetch('/__rigmo_cine');
      if (res.ok) this.cineRepo = (await res.json()) as typeof this.cineRepo;
    } catch {
      // build produksi / tanpa dev server
    }
    const [dl, dm] = await Promise.all([diskList(), diskMapAssets(), syncCastAssetsFromDisk()]);
    if (dl) {
      const byId = new Map(this.docs.map((d) => [d.docId, d] as const));
      for (const d of dl) {
        const cur = byId.get(d.docId);
        if (!cur || (d.savedAt ?? '') > (cur.savedAt ?? '')) byId.set(d.docId, { ...d, sceneIds: d.sceneIds ?? [] });
      }
      this.docs = [...byId.values()];
      writeIndex(this.docs);
    }
    if (dm) {
      const byId = new Map(this.mapAssets.map((a) => [a.id, a] as const));
      for (const a of dm) if (!byId.has(a.id) || (a.savedAt ?? '') > (byId.get(a.id)!.savedAt ?? '')) byId.set(a.id, a);
      this.mapAssets = [...byId.values()];
      writeLocalMapAssets(this.mapAssets);
    }
    await this.reloadActiveFromStores();
    this.computeOrphans();
    this.notify();
  }

  /** Buka ulang project aktif dari simpanan terbaru (browser / IndexedDB / disk) + override `cine/` & `actor-anim/`. */
  private async reloadActiveFromStores() {
    const id = this.docId;
    const cands = [readLocalDoc(id), await idbGet(id), await diskGet(id)].filter((t): t is string => !!t);
    cands.sort((x, y) => savedAtOf(y).localeCompare(savedAtOf(x)));
    const best = cands[0] ?? null;
    const newerSaved = !!best && savedAtOf(best) > this.loadedSavedAt;
    const repoNewer = this.file.projects.some((p) => {
      const r = this.cineRepo[p.id]?.cinematography;
      const a = this.animRepo[p.id]?.actorAnim;
      return (
        (!!r?.userEdited && (!p.cinematography.userEdited || (r.savedAt ?? '') > (p.cinematography.savedAt ?? ''))) ||
        (!!a?.userEdited && (a.savedAt ?? '') > (p.actorAnim?.savedAt ?? ''))
      );
    });
    if (id !== this.docId || (!newerSaved && !(repoNewer && this.file.packId))) {
      this.flushFileSave();
      return;
    }
    const active = this.file.activeProjectId;
    const next = this.buildDoc(id, newerSaved ? best : serializeRigmoFile(this.file));
    if (!next) return;
    if (next.projects.some((p) => p.id === active)) next.activeProjectId = active;
    const mapChanged = JSON.stringify(next.map) !== JSON.stringify(this.file.map);
    this.file = next;
    this.ensureValidSelection();
    if (mapChanged) this.onMapReloadNeeded?.(this.file);
    this.flushFileSave();
    this.notify();
  }

  /** Deteksi edit animasi aktor → tandai milik user & simpan ke `actor-anim/<projectId>.json`. */
  private detectAnimEdits() {
    for (const p of this.file.projects) {
      const sig = JSON.stringify(p.actorAnim?.tracks ?? {});
      const base = this.animBaseline.get(p.id);
      if (base === undefined) {
        this.animBaseline.set(p.id, sig);
        continue;
      }
      if (base === sig) continue;
      this.animBaseline.set(p.id, sig);
      p.actorAnim ??= { tracks: {} };
      p.actorAnim.userEdited = true;
      p.actorAnim.savedAt = new Date().toISOString();
      // `actor-anim/` khusus scene project bawaan (override kode); project user disimpan utuh di filenya sendiri
      if (this.file.packId) this.postAnim(p);
    }
  }

  private postAnim(p: RigmoProject) {
    if (this.animPostTimer !== null) window.clearTimeout(this.animPostTimer);
    this.animSaveState = 'saving';
    const id = p.id;
    this.animPostTimer = window.setTimeout(async () => {
      this.animPostTimer = null;
      const proj = this.file.projects.find((q) => q.id === id);
      if (!proj) return;
      try {
        const res = await fetch(`/__rigmo_anim?project=${encodeURIComponent(id)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId: id, title: proj.title, actorAnim: proj.actorAnim }, null, 1),
        });
        this.animSaveState = res.ok ? 'saved' : 'error';
        if (res.ok) this.animRepo[id] = { actorAnim: structuredClone(proj.actorAnim) };
      } catch {
        this.animSaveState = 'error';
      }
      this.notify();
    }, 600);
  }

  /** Deteksi edit sinematografi (dipanggil saat autosave) → tandai milik user & simpan ke file proyek. */
  private detectCineEdits() {
    for (const p of this.file.projects) {
      const sig = cineSig(p);
      const base = this.cineBaseline.get(p.id);
      if (base === undefined) {
        this.cineBaseline.set(p.id, sig);
        continue;
      }
      if (base === sig) continue;
      this.cineBaseline.set(p.id, sig);
      p.cinematography.userEdited = true;
      p.cinematography.savedAt = new Date().toISOString();
      p.cinematography.codeSig = this.codeSigs.get(p.id);
      // `cine/` khusus scene project bawaan (override kode); project user disimpan utuh di filenya sendiri
      if (this.file.packId) this.postCine(p);
    }
  }

  private postCine(p: RigmoProject) {
    if (this.cinePostTimer !== null) window.clearTimeout(this.cinePostTimer);
    this.cineSaveState = 'saving';
    const id = p.id;
    this.cinePostTimer = window.setTimeout(async () => {
      this.cinePostTimer = null;
      const proj = this.file.projects.find((q) => q.id === id);
      if (!proj) return;
      try {
        const res = await fetch(`/__rigmo_cine?project=${encodeURIComponent(id)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId: id, title: proj.title, cinematography: proj.cinematography }, null, 1),
        });
        this.cineSaveState = res.ok ? 'saved' : 'error';
      } catch {
        this.cineSaveState = 'error';
      }
      this.notify();
    }, 700);
  }

  /** Buang override user untuk scene ini → kamera, cut & slow-mo kembali ke versi kode. */
  async resetCinematographyToCode(projectId = this.project.id) {
    this.pushUndoSnapshot();
    try {
      await fetch(`/__rigmo_cine?project=${encodeURIComponent(projectId)}`, { method: 'DELETE' });
    } catch {
      // tanpa dev server: cukup lokal
    }
    delete this.cineRepo[projectId];
    const pack = BUILTIN_PACKS.find((b) => b.id === this.file.packId);
    const fresh = pack?.build().projects.find((q) => q.id === projectId);
    const idx = this.file.projects.findIndex((q) => q.id === projectId);
    if (!fresh || idx < 0) return;
    this.file.projects[idx] = fresh;
    this.cineBaseline.set(projectId, cineSig(fresh));
    this.codeSigs.set(projectId, cineSig(fresh));
    this.ensureValidSelection();
    this.commit(true, true);
  }

  get project(): RigmoProject {
    return (
      this.file.projects.find((p) => p.id === this.file.activeProjectId) ??
      this.file.projects[0]
    );
  }

  get frame(): number {
    return Math.round(this.exactFrame);
  }

  get cameras(): RigmoCamera[] {
    return this.project.cinematography.cameras;
  }

  get cuts(): CamCut[] {
    return this.project.cinematography.cuts;
  }

  get selectedCamera(): RigmoCamera {
    return (
      this.cameras.find((c) => c.id === this.selectedCameraId) ??
      this.cameras[0] ??
      noCameraFallback(this.project.cinematography)
    );
  }

  get activeCameraAtPlayhead(): RigmoCamera {
    const cut = activeCutAt(this.cuts, this.exactFrame);
    return (cut && this.cameras.find((c) => c.id === cut.cameraId)) || noCameraFallback(this.project.cinematography);
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  notify() {
    if (this.camPreview.size) this.revertStalePreview();
    const ap = this.animPreview;
    if (ap && (this.playing || ap.frame !== this.frame || ap.projectId !== this.file.activeProjectId)) this.animPreview = null;
    this.followActiveShot();
    this.listeners.forEach((fn) => fn());
  }

  private followFrame = -1;
  private followProject = '';
  /**
   * Kamera terpilih (inspector, REC, baris keyframe timeline) MENGIKUTI shot aktif di playhead setiap kali playhead
   * pindah (seek/play). Memilih kamera lain tanpa memindah playhead tetap dihormati sampai playhead bergerak lagi.
   */
  private followActiveShot() {
    const f = this.frame;
    const pid = this.file.activeProjectId;
    if (f === this.followFrame && pid === this.followProject) return;
    this.followFrame = f;
    this.followProject = pid;
    if (this.studioMode !== 'animate') return;
    const id = this.activeCameraAtPlayhead?.id;
    if (!id || id === this.selectedCameraId) return;
    this.selectedCameraId = id;
    if (this.selectedItem?.kind === 'camKey' && this.selectedItem.cameraId !== id) this.selectedItem = null;
  }

  /** Pratinjau kamera (Record OFF) dibatalkan begitu play / playhead pindah / ganti proyek → kamera kembali ke posisinya. */
  private revertStalePreview() {
    for (const [id, p] of [...this.camPreview]) {
      if (!this.playing && this.frame === p.frame && this.file.activeProjectId === p.projectId) continue;
      this.camPreview.delete(id);
      const arr = this.file.projects.find((q) => q.id === p.projectId)?.cinematography.cameras;
      const i = arr ? arr.findIndex((c) => c.id === id) : -1;
      if (arr && i >= 0) arr[i] = p.cam;
      if (this.selectedItem?.kind === 'camKey' && this.selectedItem.cameraId === id) this.selectedItem = null;
      this.scheduleSave();
    }
  }

  /** Status pratinjau kamera aktif untuk indikator UI. */
  get previewActive(): boolean {
    return this.camPreview.size > 0;
  }

  /**
   * Penjaga SETIAP edit kamera: ditolak selama play (tak ada keyframe tercatat beruntun). Record OFF → kamera
   * dicadangkan SEKALI per frame lalu perubahan ditulis di playhead sebagai pratinjau. Record ON atau key eksplisit
   * (I / ◆) → cadangan dibuang = perubahan tercatat (key yang ada di playhead diperbarui, atau satu key baru).
   */
  private beginCamEdit(cam: RigmoCamera, explicit: boolean): boolean {
    if (this.playing) return false;
    if (explicit || this.autoKey) {
      this.camPreview.delete(cam.id);
      return true;
    }
    const p = this.camPreview.get(cam.id);
    if (!p || p.frame !== this.frame || p.projectId !== this.file.activeProjectId) {
      this.camPreview.set(cam.id, { frame: this.frame, projectId: this.file.activeProjectId, cam: structuredClone(cam) });
    }
    return true;
  }

  private scheduleSave() {
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      this.detectCineEdits();
      this.detectAnimEdits();
      this.undoPersist.setHead(this.undoHeadJson());
      this.persistDoc();
    }, 220);
  }

  /** Simpan snapshot sebelum mutasi besar (atau awal drag) untuk Undo/Redo. */
  pushUndoSnapshot() {
    const snap = JSON.stringify(this.file);
    if (this.undoStack[this.undoStack.length - 1] !== snap) {
      this.undoStack.push(snap);
      const dropped = this.undoStack.length > MAX_HISTORY ? 1 : 0;
      if (dropped) this.undoStack.shift();
      this.redoStack.length = 0;
      this.undoPersist.pushUndo(snap, dropped);
    }
  }

  /** naik tiap ada perubahan data (untuk memo UI seperti Graph Editor) */
  editRev = 0;

  private commit(recordHistory = true, immediate = false) {
    this.editRev++;
    if (immediate) this.flushFileSave();
    else if (recordHistory) this.scheduleSave();
    else this.scheduleSave();
    this.saveSessionUi();
    this.notify();
  }

  undo() {
    if (!this.undoStack.length) return;
    this.animNotice = '';
    const prevMapId = this.file.map.id;
    const cur = JSON.stringify(this.file);
    this.redoStack.push(cur);
    this.undoPersist.undo(cur);
    this.file = JSON.parse(this.undoStack.pop()!) as RigmoFile;
    this.ensureValidSelection();
    if (this.file.map.id !== prevMapId) this.onMapReloadNeeded?.(this.file);
    this.commit(false);
  }

  redo() {
    if (!this.redoStack.length) return;
    const prevMapId = this.file.map.id;
    const cur = JSON.stringify(this.file);
    this.undoStack.push(cur);
    this.undoPersist.redo(cur);
    this.file = JSON.parse(this.redoStack.pop()!) as RigmoFile;
    this.ensureValidSelection();
    if (this.file.map.id !== prevMapId) this.onMapReloadNeeded?.(this.file);
    this.commit(false);
  }

  private ensureValidSelection() {
    if (!this.file.projects.some((p) => p.id === this.file.activeProjectId)) {
      this.file.activeProjectId = this.file.projects[0].id;
    }
    const cams = this.project.cinematography.cameras;
    if (!cams.some((c) => c.id === this.selectedCameraId)) {
      this.selectedCameraId = cams[0]?.id ?? null;
    }
    if (this.animSel && !this.animRigOf(this.animSel.actorId)) {
      this.animSel = null;
      this.animMove = false;
      this.animControl = null;
    }
    const [inF, outF] = this.project.workArea;
    this.exactFrame = Math.max(0, Math.min(this.project.duration, this.exactFrame));
    if (inF >= outF) this.project.workArea = [0, this.project.duration];
  }

  /* ═══════════════════════ ANIMASI AKTOR (CONTROL RIG) ═══════════════════════ */

  /** Jenis rig sebuah id aktor di proyek aktif (null = bukan aktor/kuda). */
  animRigOf(actorId: string): AnimRigKind | null {
    if (actorId === TRAIN_ID) return this.trainAvailable ? 'train' : null;
    const st = this.project.aiStage;
    if (st.actors.some((a) => a.id === actorId)) return 'human';
    if ((st.horses ?? []).some((h) => h.id === actorId)) return 'horse';
    return null;
  }

  animTrack(actorId: string): ActorAnimTrack | undefined {
    return this.project.actorAnim?.tracks[actorId];
  }

  private ensureAnimTrack(actorId: string, rig: AnimRigKind): ActorAnimTrack {
    const p = this.project;
    p.actorAnim ??= { tracks: {} };
    return (p.actorAnim.tracks[actorId] ??= { rig, ch: {} });
  }

  selectAnimActor(actorId: string | null) {
    const rig = actorId ? this.animRigOf(actorId) : null;
    if (this.animSel?.actorId !== actorId || !rig) {
      this.animMove = false;
      this.animNotice = '';
    }
    if (!actorId || !rig) {
      this.animSel = null;
      this.animControl = null;
    } else if (this.animSel?.actorId !== actorId) {
      this.animSel = { actorId, rig };
      this.animControl = null;
    }
    this.notify();
  }

  selectAnimControl(control: string | null) {
    this.animMove = false;
    this.animControl = control;
    this.notify();
  }

  setAnimMove(on: boolean, procedural = this.animProcedural, pace = this.animMovePace, horsePace = this.animHorsePace) {
    if (!this.animSel || this.animSel.rig === 'train' || this.sceneRec || this.playing) return;
    this.animMove = on;
    this.animProcedural = procedural;
    this.animMovePace = pace;
    this.animHorsePace = horsePace;
    this.animControl = on ? 'root' : null;
    this.animNotice = '';
    this.notify();
  }

  setAnimAutoKey(v: boolean) {
    this.animAutoKey = v;
    this.notify();
  }

  /** Nilai channel aktor di frame (default playhead), termasuk pratinjau yang belum di-key. */
  animValues(actorId: string, frame = this.exactFrame): ChannelValues {
    const ap = this.animPreview;
    const prev =
      ap && ap.actorId === actorId && ap.projectId === this.file.activeProjectId && Math.round(frame) === ap.frame
        ? ap.values
        : undefined;
    const out = sampleTrack(this.animTrack(actorId), frame, prev);
    // kereta: kanal absolut; tanpa key / di luar rentang key yang ditahan = posisi kereta yang sedang tampil
    // (jadwal / film set); sesudah rekaman yang menahan = meluncur dengan kecepatan terakhir
    if (actorId === TRAIN_ID && prev?.[TRAIN_CH] === undefined) {
      const tr = this.animTrack(TRAIN_ID);
      const at = trainKeyedS(tr?.ch[TRAIN_CH], tr?.keyHold, frame);
      out[TRAIN_CH] = at ?? this.trainBaseS;
    }
    return out;
  }

  /** Peta punya kereta No. 27 (diisi stage). */
  trainAvailable = false;
  /** Posisi kereta yang tampil di playhead sebelum ada key (m sepanjang rute, diisi stage). */
  trainBaseS = 0;

  /** Hapus semua key kereta → kereta kembali ke gerak bawaan (jadwal / film set). */
  clearTrainKeys() {
    const p = this.project;
    if (!p.actorAnim?.tracks[TRAIN_ID] || this.playing) return;
    this.pushUndoSnapshot();
    delete p.actorAnim.tracks[TRAIN_ID];
    this.animSelKeys = this.animSelKeys.filter((k) => k.actorId !== TRAIN_ID);
    if (this.animPreview?.actorId === TRAIN_ID) this.animPreview = null;
    this.commit();
  }

  /** Ada key di channel ini tepat di playhead? */
  animHasKey(actorId: string, ch: string, frame = this.frame) {
    const tr = this.animTrack(actorId);
    return !!tr && !!layerCh(tr, this.activeLayer(tr))[ch]?.some((k) => k.f === frame);
  }

  /**
   * Ubah nilai channel sebuah kontrol di playhead. Auto-key ON (atau `explicit`) → ditulis sebagai key,
   * OFF → pratinjau. `history` = dorong snapshot undo (sekali per gestur, mis. awal drag).
   */
  /** Batas anatomi sendi (dipasang stage): offset dibatasi agar sudut sendi akhir di dalam batas. */
  animClamp: ((actorId: string, values: ChannelValues) => ChannelValues) | null = null;

  setAnimValues(actorId: string, values: ChannelValues, opts: { explicit?: boolean; history?: boolean } = {}) {
    if (this.playing) return;
    const rig = this.animRigOf(actorId);
    if (!rig) return;
    if (this.animClamp) values = this.animClamp(actorId, values);
    if (this.animAutoKey || opts.explicit) {
      if (opts.history) this.pushUndoSnapshot();
      const tr = this.ensureAnimTrack(actorId, rig);
      const lv = this.toLayerValues(actorId, tr, values);
      if (!lv) return;
      for (const id in lv) this.writeAnimKey(tr, id, lv[id]);
      const ap = this.animPreview;
      if (ap && ap.actorId === actorId) for (const id in values) delete ap.values[id];
      this.commit();
      return;
    }
    const ap = this.animPreview;
    if (!ap || ap.actorId !== actorId || ap.frame !== this.frame || ap.projectId !== this.file.activeProjectId) {
      this.animPreview = { projectId: this.file.activeProjectId, frame: this.frame, actorId, values: { ...values } };
    } else Object.assign(ap.values, values);
    this.editRev++;
    this.notify();
  }

  /** I: key semua channel kontrol terpilih (atau seluruh kontrol aktor) dengan nilai saat ini di playhead. */
  keyAnimControl(actorId: string, control: string | null = null) {
    const rig = this.animRigOf(actorId);
    if (!rig || this.playing) return;
    this.pushUndoSnapshot();
    const v = this.animValues(actorId);
    const tr = this.ensureAnimTrack(actorId, rig);
    const ch = layerCh(tr, this.activeLayer(tr));
    const defs = control ? [controlDef(rig, control)].filter(Boolean) : controlsOf(rig);
    const want: ChannelValues = {};
    for (const d of defs) {
      for (const c of d!.channels) {
        const id = chKey(d!.id, c.id);
        // Tanpa kontrol terpilih: hanya kontrol yang sudah dianimasikan / sedang diubah (jangan banjiri semua channel)
        if (!control && !ch[id] && !(id in v)) continue;
        want[id] = v[id] ?? 0;
      }
    }
    const lv = this.toLayerValues(actorId, tr, want);
    if (lv) for (const id in lv) this.writeAnimKey(tr, id, lv[id]);
    this.animPreview = null;
    this.commit();
  }

  /** Klik diamond channel di inspector: ada key di playhead → hapus, belum → buat. */
  toggleAnimChannelKey(actorId: string, ch: string) {
    const rig = this.animRigOf(actorId);
    if (!rig || this.playing) return;
    this.pushUndoSnapshot();
    const tr = this.ensureAnimTrack(actorId, rig);
    const lc = layerCh(tr, this.activeLayer(tr));
    const arr = lc[ch] ?? [];
    if (arr.some((k) => k.f === this.frame)) {
      lc[ch] = arr.filter((k) => k.f !== this.frame);
      if (!lc[ch].length) delete lc[ch];
    } else {
      const v = rig === 'train' ? this.animValues(actorId)[ch] : sampleLayer(tr, this.activeLayer(tr), this.exactFrame)[ch];
      this.writeAnimKey(tr, ch, v ?? 0);
    }
    this.commit();
  }

  /** Tulis key di playhead dengan edit lokal (pin di ±jangkauan bila sisi itu belum punya key nyata). */
  private writeAnimKey(tr: ActorAnimTrack, id: string, v: number) {
    const F = this.frame;
    const ch = layerCh(tr, this.activeLayer(tr));
    // kereta: nilai absolut → tanpa pin edit lokal (pin bernilai 0 = melompat ke awal rute)
    const base = tr.rig === 'train' ? ch[id] ?? [] : pinAround(ch[id] ?? [], F, this.animEditFalloff, this.project.duration);
    ch[id] = upsertKey(base, F, v);
  }

  /** Layer aktif yang valid untuk track ini. */
  activeLayer(tr: ActorAnimTrack): string {
    return this.animLayerId === BASE_LAYER || tr.layers?.some((l) => l.id === this.animLayerId) ? this.animLayerId : BASE_LAYER;
  }

  /**
   * Nilai gabungan yang diinginkan → nilai untuk layer aktif: layer = (target − kontribusi layer lain) / bobot.
   * null bila layer aktif berbobot 0 (di-mute / tidak solo) — tidak bisa diedit.
   */
  private toLayerValues(actorId: string, tr: ActorAnimTrack, target: ChannelValues): ChannelValues | null {
    const L = this.activeLayer(tr);
    const w = layerWeight(tr, L);
    if (w < 1e-3) {
      this.animNotice = 'Layer aktif di-mute / bobot 0 / bukan solo. Aktifkan dulu untuk mengedit.';
      this.notify();
      return null;
    }
    this.animNotice = '';
    const all = sampleTrack(tr, this.exactFrame);
    const mine = sampleLayer(tr, L, this.exactFrame);
    const out: ChannelValues = {};
    for (const id in target) {
      const others = (all[id] ?? 0) - w * (mine[id] ?? 0);
      out[id] = (target[id] - others) / w;
    }
    void actorId;
    return out;
  }

  /* ───────── Pose library & clipboard ───────── */

  async loadPoseLib() {
    try {
      const raw = localStorage.getItem(POSE_LIB_KEY);
      if (raw) this.poseLib = JSON.parse(raw) as AnimPoseEntry[];
    } catch {
      // abaikan
    }
    try {
      const r = await fetch('/__rigmo_anim?poses=1');
      if (r.ok) {
        const disk = (await r.json()) as AnimPoseEntry[];
        const ids = new Set(this.poseLib.map((p) => p.id));
        this.poseLib = [...this.poseLib, ...disk.filter((p) => !ids.has(p.id))];
      }
    } catch {
      // tanpa dev server
    }
    this.notify();
  }

  private savePoseLib() {
    try {
      localStorage.setItem(POSE_LIB_KEY, JSON.stringify(this.poseLib));
    } catch {
      // kuota
    }
    void fetch('/__rigmo_anim?poses=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(this.poseLib),
    }).catch(() => undefined);
    this.notify();
  }

  addPoseToLib(entry: Omit<AnimPoseEntry, 'id' | 'createdAt'>) {
    this.poseLib = [{ ...entry, id: `pose_${Date.now().toString(36)}`, createdAt: new Date().toISOString() }, ...this.poseLib];
    this.savePoseLib();
  }

  renamePose(id: string, name: string) {
    this.poseLib = this.poseLib.map((p) => (p.id === id ? { ...p, name } : p));
    this.savePoseLib();
  }

  removePose(id: string) {
    this.poseLib = this.poseLib.filter((p) => p.id !== id);
    this.savePoseLib();
  }

  /** Terapkan nilai kontrol pose (offset) di playhead — mengikuti Auto-key. */
  applyPoseValues(actorId: string, values: ChannelValues, mirror = false) {
    const rig = this.animRigOf(actorId);
    if (!rig) return;
    const v = mirror ? mirrorValues(rig, values) : values;
    // channel yang dianimasikan tapi tidak ada di pose → kembali 0 agar pose utuh
    const cur = this.animValues(actorId);
    const full: ChannelValues = {};
    for (const id in cur) if (Math.abs(cur[id]) > 1e-6) full[id] = 0;
    Object.assign(full, v);
    this.setAnimValues(actorId, full, { history: true });
  }

  copyAnimPose(actorId: string, control: string | null = this.animControl): boolean {
    const rig = this.animRigOf(actorId);
    if (!rig) return false;
    const all = this.animValues(actorId);
    const values: ChannelValues = {};
    for (const id in all) if (!control || id.startsWith(control + '.')) values[id] = all[id];
    if (control) for (const c of controlDef(rig, control)?.channels ?? []) values[chKey(control, c.id)] ??= 0;
    this.animClipboard = { rig, values };
    this.animNotice = `Pose disalin (${control ? controlDef(rig, control)?.label : 'semua kontrol'}). Ctrl+V tempel, Ctrl+Shift+V tempel cermin.`;
    this.notify();
    return true;
  }

  pasteAnimPose(actorId: string, mirror = false): boolean {
    const cb = this.animClipboard;
    if (!cb || this.animRigOf(actorId) !== cb.rig) return false;
    const v = mirror ? mirrorValues(cb.rig, cb.values) : cb.values;
    this.setAnimValues(actorId, v, { history: true });
    return true;
  }

  /** Sisipkan / ganti pose key penuh di playhead (lapisan dasar bake). */
  insertPoseKey(actorId: string, packed: number[]) {
    const rig = this.animRigOf(actorId);
    if (!rig || this.playing) return;
    this.pushUndoSnapshot();
    const tr = this.ensureAnimTrack(actorId, rig);
    const f = this.frame;
    tr.poseKeys = [...(tr.poseKeys ?? []).filter((k) => k.f !== f), { f, p: packed.map((x) => +x.toFixed(4)) }].sort((a, b) => a.f - b.f);
    this.commit();
  }

  /* ───────── Layer ───────── */

  setAnimLayer(id: string) {
    this.animLayerId = id;
    this.notify();
  }

  addAnimLayer(actorId: string, name?: string) {
    const rig = this.animRigOf(actorId);
    if (!rig) return;
    this.pushUndoSnapshot();
    const tr = this.ensureAnimTrack(actorId, rig);
    const id = `ly_${Date.now().toString(36)}`;
    tr.layers = [...(tr.layers ?? []), { id, name: name ?? `Layer ${(tr.layers?.length ?? 0) + 1}`, ch: {} }];
    this.animLayerId = id;
    this.commit();
  }

  setAnimLayerProps(actorId: string, layerId: string, patch: { name?: string; muted?: boolean; solo?: boolean; weight?: number }, history = true) {
    const tr = this.animTrack(actorId);
    if (!tr) return;
    if (history) this.pushUndoSnapshot();
    if (layerId === BASE_LAYER) tr.base = { ...(tr.base ?? {}), ...patch };
    else tr.layers = (tr.layers ?? []).map((l) => (l.id === layerId ? { ...l, ...patch } : l));
    this.commit();
  }

  deleteAnimLayer(actorId: string, layerId: string) {
    const tr = this.animTrack(actorId);
    if (!tr || layerId === BASE_LAYER) return;
    this.pushUndoSnapshot();
    tr.layers = (tr.layers ?? []).filter((l) => l.id !== layerId);
    if (this.animLayerId === layerId) this.animLayerId = BASE_LAYER;
    this.commit();
  }

  /** Gabungkan layer ke layer dasar (nilai efektif dipertahankan per key frame). */
  mergeAnimLayerDown(actorId: string, layerId: string) {
    const tr = this.animTrack(actorId);
    const l = tr?.layers?.find((x) => x.id === layerId);
    if (!tr || !l) return;
    this.pushUndoSnapshot();
    const w = l.weight ?? 1;
    const ids = new Set([...Object.keys(l.ch), ...Object.keys(tr.ch)]);
    for (const id of ids) {
      const frames = new Set<number>([...(tr.ch[id] ?? []).map((k) => k.f), ...(l.ch[id] ?? []).map((k) => k.f)]);
      const merged: AnimKey[] = [...frames]
        .sort((a, b) => a - b)
        .map((f) => ({ f, v: +((sampleLayer(tr, BASE_LAYER, f)[id] ?? 0) + w * (sampleLayer(tr, layerId, f)[id] ?? 0)).toFixed(5) }));
      tr.ch[id] = merged;
    }
    tr.layers = tr.layers!.filter((x) => x.id !== layerId);
    if (this.animLayerId === layerId) this.animLayerId = BASE_LAYER;
    this.commit();
  }

  /* ───────── Kontak (space switching tangan/kaki) ───────── */

  addAnimContact(actorId: string, c: Omit<AnimContact, 'id'>) {
    const rig = this.animRigOf(actorId);
    if (rig !== 'human' || this.playing) return;
    this.pushUndoSnapshot();
    const tr = this.ensureAnimTrack(actorId, rig);
    const id = `ct_${Date.now().toString(36)}`;
    tr.contacts = [...(tr.contacts ?? []), { ...c, id }];
    this.animSelContact = { actorId, contactId: id };
    this.commit();
  }

  /** Kontak kontrol ini yang aktif di playhead. */
  contactAt(actorId: string, control: string, f = this.frame): AnimContact | undefined {
    return this.animTrack(actorId)?.contacts?.find((c) => c.control === control && f >= c.f0 && f <= c.f1);
  }

  /** Lepas kontak di playhead (akhir kontak = frame ini). */
  releaseAnimContact(actorId: string, contactId: string) {
    const c = this.animTrack(actorId)?.contacts?.find((x) => x.id === contactId);
    if (!c) return;
    this.pushUndoSnapshot();
    c.f1 = Math.max(c.f0, this.frame);
    this.commit();
  }

  setAnimContactProps(actorId: string, contactId: string, patch: Partial<Pick<AnimContact, 'f0' | 'f1' | 'blend'>>, history = true) {
    const tr = this.animTrack(actorId);
    const c = tr?.contacts?.find((x) => x.id === contactId);
    if (!c) return;
    if (history) this.pushUndoSnapshot();
    Object.assign(c, patch);
    if (c.f1 < c.f0) c.f1 = c.f0;
    this.commit();
  }

  deleteAnimContact(actorId: string, contactId: string) {
    const tr = this.animTrack(actorId);
    if (!tr?.contacts) return;
    this.pushUndoSnapshot();
    tr.contacts = tr.contacts.filter((x) => x.id !== contactId);
    if (this.animSelContact?.contactId === contactId) this.animSelContact = null;
    this.commit();
  }

  selectAnimContact(sel: { actorId: string; contactId: string } | null) {
    this.animSelContact = sel;
    if (sel) {
      this.animSelKeys = [];
      this.animSelTake = null;
    }
    this.notify();
  }

  setAnimEditFalloff(n: number) {
    this.animEditFalloff = Math.max(0, Math.min(240, Math.round(n)));
    this.notify();
  }

  setAnimBakeTol(cm: number) {
    this.animBakeTolCm = Math.max(0.2, Math.min(10, cm));
    this.notify();
  }

  /* ───────── Take (rekaman procedural) ───────── */

  async loadTakeLibrary() {
    try {
      const r = await fetch('/__rigmo_anim?takes=1');
      if (!r.ok) return;
      const list = (await r.json()) as TakeSummary[];
      const local = this.takeLibrary.filter((t) => !list.some((x) => x.id === t.id));
      this.takeLibrary = [...local, ...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      this.notify();
    } catch {
      // tanpa dev server: hanya take sesi ini
    }
  }

  async getTakeClip(id: string): Promise<TakeClip | null> {
    const c = this.takeCache.get(id);
    if (c) return c;
    try {
      const r = await fetch(`/__rigmo_anim?take=${encodeURIComponent(id)}`);
      if (!r.ok) return null;
      const clip = (await r.json()) as TakeClip;
      this.takeCache.set(id, clip);
      return clip;
    } catch {
      return null;
    }
  }

  /** Take baru dari perekam Playtest → library (memori + file `actor-anim/takes/`). */
  addRecordedTake(clip: TakeClip) {
    this.takeCache.set(clip.id, clip);
    this.takeLibrary = [summarizeTake(clip), ...this.takeLibrary.filter((t) => t.id !== clip.id)];
    this.notify();
    void this.postTake(clip);
  }

  private async postTake(clip: TakeClip) {
    try {
      await fetch(`/__rigmo_anim?take=${encodeURIComponent(clip.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(clip),
      });
    } catch {
      // tanpa dev server
    }
  }

  async renameTake(id: string, name: string) {
    const clip = await this.getTakeClip(id);
    if (!clip) return;
    clip.name = name;
    this.takeLibrary = this.takeLibrary.map((t) => (t.id === id ? { ...t, name } : t));
    this.notify();
    void this.postTake(clip);
  }

  /** Buang take dari library (file dipindah ke `takes/trash`, tidak dihapus permanen). */
  async removeTakeFromLibrary(id: string) {
    this.takeLibrary = this.takeLibrary.filter((t) => t.id !== id);
    this.takeCache.delete(id);
    this.notify();
    try {
      await fetch(`/__rigmo_anim?take=${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch {
      // tanpa dev server
    }
  }

  /** Pasang take (satu atau pasangan penunggang+kuda) ke track aktor. Klip disalin ke proyek. */
  placeTakes(entries: Array<{ actorId: string; take: PlacedTake }>, clip: TakeClip, trainKeys?: AnimKey[]) {
    if (this.playing || !entries.length) return;
    this.pushUndoSnapshot();
    const p = this.project;
    p.actorAnim ??= { tracks: {} };
    p.actorAnim.clips ??= {};
    p.actorAnim.clips[clip.id] = structuredClone(clip);
    if (trainKeys?.length && this.trainAvailable) {
      // gerak kereta dari take masinis: ganti key kereta di rentang take
      const tr = this.ensureAnimTrack(TRAIN_ID, 'train');
      const a = trainKeys[0].f;
      const b = trainKeys[trainKeys.length - 1].f;
      const keep = (tr.ch[TRAIN_CH] ?? []).filter((k) => k.f < a || k.f > b);
      tr.ch[TRAIN_CH] = this.mergeTrainKeys(keep, trainKeys);
    }
    for (const e of entries) {
      const rig = this.animRigOf(e.actorId);
      if (!rig) continue;
      const tr = this.ensureAnimTrack(e.actorId, rig);
      (tr.takes ??= []).push(e.take);
    }
    this.animSelTake = { actorId: entries[0].actorId, takeId: entries[0].take.id };
    this.commit();
  }

  /** Take terpasang + pasangannya (link) di semua track. */
  linkedTakes(actorId: string, takeId: string, tracks = this.project.actorAnim?.tracks): Array<{ actorId: string; take: PlacedTake }> {
    const t = tracks?.[actorId]?.takes?.find((x) => x.id === takeId);
    if (!t || !tracks) return [];
    if (!t.link) return [{ actorId, take: t }];
    const out: Array<{ actorId: string; take: PlacedTake }> = [];
    for (const [aid, tr] of Object.entries(tracks)) for (const x of tr.takes ?? []) if (x.link === t.link) out.push({ actorId: aid, take: x });
    return out;
  }

  selectTake(sel: { actorId: string; takeId: string } | null) {
    this.animSelTake = sel;
    if (sel) {
      this.animSelContact = null;
      this.animSelKeys = [];
      this.selectedKeys = [];
      this.selectedItem = null;
    }
    this.notify();
  }

  /** Geser take (dan pasangannya) sejauh `df` frame dari snapshot awal drag. */
  moveTake(orig: Record<string, ActorAnimTrack>, actorId: string, takeId: string, df: number) {
    const p = this.project;
    if (!p.actorAnim) return;
    const tracks = structuredClone(orig);
    for (const e of this.linkedTakes(actorId, takeId, tracks)) e.take.f0 = Math.max(-(e.take.outF - e.take.inF), Math.min(p.duration, e.take.f0 + df));
    p.actorAnim.tracks = tracks;
    this.commit();
  }

  /** Potong awal/akhir take (frame klip), pasangan ikut. */
  trimTake(orig: Record<string, ActorAnimTrack>, actorId: string, takeId: string, edge: 'in' | 'out', df: number) {
    const p = this.project;
    if (!p.actorAnim) return;
    const tracks = structuredClone(orig);
    for (const e of this.linkedTakes(actorId, takeId, tracks)) {
      const t = e.take;
      const n = p.actorAnim.clips?.[t.clip]?.n ?? t.outF + 1;
      if (edge === 'in') {
        const d = Math.max(-t.inF, Math.min(t.outF - t.inF - 1, df));
        t.inF += d;
        t.f0 += d;
      } else {
        t.outF = Math.max(t.inF + 1, Math.min(n - 1, t.outF + df));
      }
    }
    p.actorAnim.tracks = tracks;
    this.commit();
  }

  removeSelectedTake(): boolean {
    const sel = this.animSelTake;
    if (!sel) return false;
    const group = this.linkedTakes(sel.actorId, sel.takeId);
    if (!group.length) return false;
    this.pushUndoSnapshot();
    for (const e of group) {
      const tr = this.animTrack(e.actorId);
      if (tr?.takes) tr.takes = tr.takes.filter((x) => x.id !== e.take.id);
    }
    this.gcTakeClips();
    this.animSelTake = null;
    this.commit();
    return true;
  }

  private gcTakeClips() {
    const a = this.project.actorAnim;
    if (!a?.clips) return;
    const used = new Set<string>();
    for (const tr of Object.values(a.tracks)) for (const t of tr.takes ?? []) used.add(t.clip);
    for (const id of Object.keys(a.clips)) if (!used.has(id)) delete a.clips[id];
  }

  /**
   * BAKE: take (dan pasangannya) → pose key jarang di track masing-masing. Pose key lama di rentang yang sama diganti.
   * Mengembalikan jumlah pose key yang dibuat.
   */
  bakeTake(actorId: string, takeId: string, tolCm = this.animBakeTolCm): number {
    const a = this.project.actorAnim;
    const group = this.linkedTakes(actorId, takeId);
    if (!a || !group.length || this.playing) return 0;
    this.pushUndoSnapshot();
    let made = 0;
    for (const e of group) {
      const clip = a.clips?.[e.take.clip];
      const tr = this.animTrack(e.actorId);
      if (!clip || !tr) continue;
      // blend masuk/keluar ikut di-bake (isi di bawah take dibaca dari track sebelum take dilepas)
      const keys = bakeTakeToPoseKeys(e.take, clip, tolCm, 3, { takes: tr.takes, poseKeys: tr.poseKeys, clips: a.clips }).filter(
        (k) => k.f >= 0 && k.f <= this.project.duration
      );
      if (!keys.length) continue;
      // take yang menahan pose terakhir → pose key terakhir ikut menahan (aktor tidak kembali ke gerak lama)
      if (e.take.hold) keys[keys.length - 1].h = 1;
      const f0 = keys[0].f;
      const f1 = keys[keys.length - 1].f;
      tr.poseKeys = [...(tr.poseKeys ?? []).filter((k) => k.f < f0 || k.f > f1), ...keys].sort((x, y) => x.f - y.f);
      // sisa take lama yang ditutupi take ini (sumber blend) dipangkas → pose key hasil bake yang tampil di sana
      tr.takes = releaseBakedTake(tr.takes ?? [], e.take, a.clips, () => rigmoId('pt'));
      made += keys.length;
    }
    this.gcTakeClips();
    this.animSelTake = null;
    this.commit();
    return made;
  }

  /** Rentang film [awal, akhir] take terpasang. */
  takeRange(t: PlacedTake): [number, number] {
    return [t.f0, takeEnd(t)];
  }

  /** Kembalikan kontrol ke pose procedural (offset 0) di playhead. */
  resetAnimControl(actorId: string, control: string) {
    const rig = this.animRigOf(actorId);
    const d = rig ? controlDef(rig, control) : undefined;
    if (!d) return;
    const vals: ChannelValues = {};
    for (const c of d.channels) vals[chKey(control, c.id)] = 0;
    this.setAnimValues(actorId, vals, { history: true, explicit: !!this.animTrack(actorId) && this.animAutoKey });
  }

  /** Record channel yang dioperasikan: baris ringkasan (null) = semua layer, baris kontrol = layer aktif. */
  private chSets(tr: ActorAnimTrack, control: string | null): Array<Record<string, AnimKey[]>> {
    return control === null ? layersOf(tr).map((l) => l.ch) : [layerCh(tr, this.activeLayer(tr))];
  }

  private animChannelsIn(ch: Record<string, AnimKey[]>, control: string | null) {
    return Object.keys(ch).filter((id) => !control || id.startsWith(control + '.'));
  }

  setAnimSelKeys(sel: RigmoSession['animSelKeys'], additive = false) {
    if (!additive) this.animSelKeys = sel;
    else {
      const tok = (s: RigmoSession['animSelKeys'][number]) => `${s.actorId}|${s.control}|${s.frame}`;
      const cur = new Map(this.animSelKeys.map((s) => [tok(s), s]));
      for (const s of sel) {
        if (cur.has(tok(s))) cur.delete(tok(s));
        else cur.set(tok(s), s);
      }
      this.animSelKeys = [...cur.values()];
    }
    if (sel.length) {
      this.selectedKeys = [];
      this.selectedItem = null;
      this.animSelContact = null;
    }
    this.notify();
  }

  /** Hapus key animasi terpilih (timeline) — atau, bila kosong, key kontrol terpilih di playhead. */
  deleteAnimKeys(): boolean {
    let sel = this.animSelKeys;
    if (!sel.length && this.animSel) sel = [{ actorId: this.animSel.actorId, control: this.animControl, frame: this.frame }];
    let touched = false;
    for (const s of sel) {
      const tr = this.animTrack(s.actorId);
      if (!tr) continue;
      if ((s.control === null || s.control === '__pose') && tr.poseKeys?.some((k) => k.f === s.frame)) {
        if (!touched) this.pushUndoSnapshot();
        touched = true;
        tr.poseKeys = tr.poseKeys.filter((k) => k.f !== s.frame);
      }
      if (s.control === '__pose') continue;
      for (const ch of this.chSets(tr, s.control)) {
        for (const id of this.animChannelsIn(ch, s.control)) {
          const before = ch[id].length;
          const next = ch[id].filter((k) => k.f !== s.frame);
          if (next.length === before) continue;
          if (!touched) this.pushUndoSnapshot();
          touched = true;
          if (next.length) ch[id] = next;
          else delete ch[id];
        }
      }
    }
    this.animSelKeys = [];
    if (touched) this.commit();
    return touched;
  }

  /**
   * Geser key terpilih sejauh `df` frame (dari snapshot `orig` saat drag dimulai agar tidak menumpuk pembulatan).
   * Key yang tertimpa di frame tujuan diganti oleh key yang digeser.
   */
  moveAnimKeys(orig: { tracks: Record<string, ActorAnimTrack>; sel: RigmoSession['animSelKeys'] }, df: number) {
    const p = this.project;
    if (!p.actorAnim) return;
    const dur = p.duration;
    const tracks = structuredClone(orig.tracks);
    const byActor = new Map<string, Array<{ control: string | null; frame: number }>>();
    for (const s of orig.sel) {
      const a = byActor.get(s.actorId) ?? [];
      a.push(s);
      byActor.set(s.actorId, a);
    }
    for (const [actorId, sels] of byActor) {
      const tr = tracks[actorId];
      if (!tr) continue;
      if (tr.poseKeys) {
        const movingP = (k: { f: number }) => sels.some((s) => s.frame === k.f && (s.control === null || s.control === '__pose'));
        const moved = tr.poseKeys.filter(movingP).map((k) => ({ ...k, f: Math.max(0, Math.min(dur, k.f + df)) }));
        const mf = new Set(moved.map((k) => k.f));
        tr.poseKeys = [...tr.poseKeys.filter((k) => !movingP(k) && !mf.has(k.f)), ...moved].sort((a, b) => a.f - b.f);
      }
      if (sels.every((s) => s.control === '__pose')) continue;
      const active = layerCh(tr, this.activeLayer(tr));
      for (const l of layersOf(tr)) {
        const ch = l.ch;
        for (const id of Object.keys(ch)) {
          // baris ringkasan = semua layer; baris kontrol = layer aktif saja
          const moving = (k: { f: number }) =>
            sels.some((s) => s.frame === k.f && (s.control === null || (s.control !== '__pose' && ch === active && id.startsWith(s.control + '.'))));
          const stay = ch[id].filter((k) => !moving(k));
          const moved = ch[id].filter(moving).map((k) => ({ ...k, f: Math.max(0, Math.min(dur, k.f + df)) }));
          const movedF = new Set(moved.map((k) => k.f));
          ch[id] = [...stay.filter((k) => !movedF.has(k.f)), ...moved].sort((a, b) => a.f - b.f);
        }
      }
    }
    p.actorAnim.tracks = tracks;
    this.animSelKeys = orig.sel.map((s) => ({ ...s, frame: Math.max(0, Math.min(dur, s.frame + df)) }));
    this.commit();
  }

  /** Interpolasi key terpilih (atau kontrol terpilih di playhead). */
  setAnimInterp(mode: AnimInterp) {
    let sel = this.animSelKeys;
    if (!sel.length && this.animSel) sel = [{ actorId: this.animSel.actorId, control: this.animControl, frame: this.frame }];
    this.pushUndoSnapshot();
    for (const s of sel) {
      const tr = this.animTrack(s.actorId);
      if (!tr) continue;
      for (const ch of this.chSets(tr, s.control)) {
        for (const id of this.animChannelsIn(ch, s.control)) {
          ch[id] = ch[id].map((k) => (k.f === s.frame ? { ...k, i: mode === 'auto' ? undefined : mode } : k));
        }
      }
    }
    this.commit();
  }

  /** Lompat ke key animasi berikut/sebelumnya milik aktor (kontrol) terpilih. */
  stepAnimKey(dir: 1 | -1): boolean {
    if (!this.animSel) return false;
    const tr = this.animTrack(this.animSel.actorId);
    if (!tr) return false;
    const fs = new Set<number>();
    for (const ch of this.chSets(tr, this.animControl)) for (const id of this.animChannelsIn(ch, this.animControl)) for (const k of ch[id]) if (!k.pin) fs.add(k.f);
    if (!this.animControl) for (const c of tr.contacts ?? []) fs.add(c.f0).add(c.f1);
    if (!this.animControl) for (const k of tr.poseKeys ?? []) fs.add(k.f);
    const arr = [...fs].sort((a, b) => a - b);
    const cur = this.frame;
    const next = dir > 0 ? arr.find((f) => f > cur) : [...arr].reverse().find((f) => f < cur);
    if (next === undefined) return false;
    this.seek(next);
    return true;
  }

  /** Hapus seluruh animasi aktor (kembali 100% procedural). */
  clearAnimTrack(actorId: string) {
    const p = this.project;
    if (!p.actorAnim?.tracks[actorId]) return;
    this.pushUndoSnapshot();
    delete p.actorAnim.tracks[actorId];
    this.animSelKeys = this.animSelKeys.filter((s) => s.actorId !== actorId);
    this.commit();
  }

  /* ═══════════════════════ 1. FILE `.rigmo` & MAP PACKS ═══════════════════════ */

  /* ───────── simpan permanen (browser + IndexedDB + disk) ───────── */

  /** Tulis project aktif ke localStorage, IndexedDB, dan (debounce 1 dtk) disk. `final` = halaman ditutup. */
  private persistDoc(final = false) {
    if (!this.docId || typeof window === 'undefined') return;
    const text = serializeRigmoFile(this.file);
    const at = savedAtOf(text);
    this.file.savedAt = at;
    this.loadedSavedAt = at;
    const okLocal = writeLocalDoc(this.docId, text);
    void idbPut(this.docId, text);
    writeActiveDocId(this.docId);
    this.updateIndexEntry(at);
    this.pendingDiskText = text;
    if (this.diskTimer !== null) window.clearTimeout(this.diskTimer);
    const id = this.docId;
    const push = async () => {
      this.diskTimer = null;
      const t = this.pendingDiskText;
      if (!t) return;
      this.pendingDiskText = null;
      const ok = await diskPut(id, t, final);
      this.saveState = ok ? 'saved' : okLocal ? 'local' : 'error';
      if (ok) this.lastSavedAt = savedAtOf(t);
      this.notify();
    };
    if (final) void push();
    else {
      if (this.saveState !== 'saving') {
        this.saveState = 'saving';
        this.notify();
      }
      this.diskTimer = window.setTimeout(() => void push(), 1000);
    }
  }

  private updateIndexEntry(savedAt: string) {
    const meta: DocMeta = {
      docId: this.docId,
      packId: this.file.packId,
      title: this.file.title,
      mapName: this.file.map.name,
      savedAt,
      sceneIds: this.file.projects.map((p) => p.id),
    };
    const i = this.docs.findIndex((d) => d.docId === this.docId);
    if (i >= 0) this.docs[i] = meta;
    else this.docs.push(meta);
    writeIndex(this.docs);
  }

  /** Simpan sekarang (Ctrl+S): browser + IndexedDB + disk langsung, tunggu hasil disk. */
  async saveNow(): Promise<boolean> {
    this.flushFileSave();
    if (this.diskTimer !== null) window.clearTimeout(this.diskTimer);
    this.diskTimer = null;
    const t = this.pendingDiskText ?? serializeRigmoFile(this.file);
    this.pendingDiskText = null;
    const ok = await diskPut(this.docId, t);
    this.saveState = ok ? 'saved' : 'local';
    if (ok) this.lastSavedAt = savedAtOf(t);
    this.notify();
    return ok;
  }

  /* ───────── project (dokumen) ───────── */

  /** Project bawaan dari paket kode + project user, untuk menu Project. */
  projectList(): { builtin: Array<{ docId: string; label: string; edited: boolean }>; user: DocMeta[] } {
    const known = new Map(this.docs.map((d) => [d.docId, d] as const));
    return {
      builtin: BUILTIN_PACKS.map((b) => ({ docId: `pack:${b.id}`, label: b.label, edited: known.has(`pack:${b.id}`) })),
      user: this.docs.filter((d) => !d.docId.startsWith('pack:')).sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? '')),
    };
  }

  /** Ganti project aktif ke `docId` (project sekarang disimpan dulu). Simpanan terbaru browser/disk dipakai. */
  async openDoc(docId: string): Promise<boolean> {
    if (docId === this.docId) return true;
    this.pause();
    this.flushFileSave(true);
    const cands = [readLocalDoc(docId), await idbGet(docId), await diskGet(docId)].filter((t): t is string => !!t);
    cands.sort((x, y) => savedAtOf(y).localeCompare(savedAtOf(x)));
    const prevDoc = this.docId;
    const next = this.buildDoc(docId, cands[0] ?? null);
    if (!next) {
      this.docId = prevDoc;
      return false;
    }
    this.switchFileTo(next);
    return true;
  }

  /** Pasang file project baru sebagai yang aktif (riwayat undo per project, map dimuat ulang). */
  private switchFileTo(next: RigmoFile) {
    registerEmbeddedCastAssets(next.castAssets);
    this.file = next;
    this.undoStack = [];
    this.redoStack = [];
    this.exactFrame = this.project.workArea?.[0] ?? 0;
    this.selectedItem = null;
    this.animSel = null;
    this.animMove = false;
    this.ensureValidSelection();
    this.onMapReloadNeeded?.(this.file);
    this.flushFileSave();
    this.computeOrphans();
    this.commit(false, true);
  }

  /**
   * Buka project secara sinkron dari simpanan browser (dipakai alur yang langsung lanjut mengubah file, mis.
   * workspace Joint Lab), lalu menyusul versi yang lebih baru dari IndexedDB / disk bila ada.
   */
  openDocSync(docId: string): boolean {
    if (docId === this.docId) return true;
    this.pause();
    this.flushFileSave(true);
    const prevDoc = this.docId;
    const next = this.buildDoc(docId, readLocalDoc(docId));
    if (!next) {
      this.docId = prevDoc;
      return false;
    }
    this.switchFileTo(next);
    void this.reloadActiveFromStores();
    return true;
  }

  loadBuiltinPack(packId: (typeof BUILTIN_PACKS)[number]['id']) {
    this.openDocSync(`pack:${packId}`);
  }

  /** Project baru milik user: nama + map (aset / map bawaan), berisi satu scene kosong. */
  async newProject(title: string, mapId: string): Promise<void> {
    const spec = this.mapSpecById(mapId) ?? structuredClone(this.file.map);
    this.pause();
    this.flushFileSave(true);
    const sp = spec.spawn;
    const cam = createDefaultCamera('cam_1', 'Cam 01 · Main', CAM_PALETTE[0], [sp.x - 5.5, (sp.y ?? 0) + 2.4, sp.z + 7.5], [sp.x, (sp.y ?? 0) + 1.25, sp.z], 35);
    const scene: RigmoProject = {
      id: rigmoId('prj'),
      title: 'Scene 01',
      summary: '',
      fps: FPS,
      duration: 240,
      workArea: [0, 240],
      aiStage: { actors: [], keys: [] },
      cinematography: {
        aspect: '16:9',
        passepartout: 0.86,
        guides: 'thirds',
        workCamera: { yaw: 0.4, pitch: 0.42, dist: 13.5, target: [sp.x, (sp.y ?? 0) + 1.2, sp.z] },
        cameras: [cam],
        cuts: [{ id: rigmoId('cut'), frame: 0, cameraId: cam.id, label: 'Opening Shot' }],
      },
    };
    const docId = rigmoId('doc');
    const file: RigmoFile = {
      format: RIGMO_FORMAT_ID,
      version: RIGMO_VERSION,
      savedAt: new Date().toISOString(),
      title: title.trim() || 'Project Baru',
      map: structuredClone(spec),
      customCurvePresets: [],
      activeProjectId: scene.id,
      projects: [scene],
      docId,
    };
    this.docId = docId;
    this.loadedSavedAt = '';
    this.switchFileTo(file);
    await this.saveNow();
  }

  /** Duplikat project aktif sebagai project user baru (scene & isinya disalin utuh). */
  async duplicateDoc(title?: string): Promise<void> {
    this.flushFileSave(true);
    const copy = structuredClone(this.file);
    const docId = rigmoId('doc');
    copy.docId = docId;
    delete copy.packId;
    delete copy.removedSceneIds;
    copy.title = title?.trim() || `${this.file.title} (salinan)`;
    copy.userTitle = true;
    this.docId = docId;
    this.loadedSavedAt = '';
    this.switchFileTo(copy);
    await this.saveNow();
  }

  renameDoc(title: string) {
    const t = title.trim();
    if (!t || t === this.file.title) return;
    this.pushUndoSnapshot();
    this.file.title = t;
    this.file.userTitle = true;
    this.commit(true, true);
  }

  /**
   * Hapus project user (browser, IndexedDB, disk). Project bawaan tidak bisa dihapus: simpanan user-nya dibuang
   * (kembali ke versi kode). Bila yang dihapus sedang terbuka → buka project lain.
   */
  async deleteDoc(docId: string): Promise<void> {
    removeLocalDoc(docId);
    await idbPut(docId, null);
    await diskDelete(docId);
    this.docs = this.docs.filter((d) => d.docId !== docId);
    writeIndex(this.docs);
    if (docId !== this.docId) {
      this.notify();
      return;
    }
    const fallback = docId.startsWith('pack:') ? docId : this.docs.find((d) => !d.docId.startsWith('pack:'))?.docId ?? `pack:${BUILTIN_PACKS[0].id}`;
    const next = this.buildDoc(fallback, docId.startsWith('pack:') ? null : readLocalDoc(fallback));
    if (next) this.switchFileTo(next);
  }

  /* ───────── aset map ───────── */

  private packMapCache: Array<{ id: string; name: string; packId: string; spec: RigmoMapSpec }> | null = null;

  /** Map dari paket bawaan (dibangun sekali, unik per id map). */
  builtinMaps(): Array<{ id: string; name: string; packId: string; mapId: string }> {
    if (!this.packMapCache) {
      const seen = new Set<string>();
      this.packMapCache = [];
      for (const b of BUILTIN_PACKS) {
        try {
          const spec = b.id === this.file.packId && !this.file.mapOverride ? this.file.map : b.build().map;
          if (seen.has(spec.id)) continue;
          seen.add(spec.id);
          this.packMapCache.push({ id: `packmap:${b.id}`, name: spec.name, packId: b.id, spec: structuredClone(spec) });
        } catch {
          // paket gagal dibangun: lewati
        }
      }
    }
    // nama kembar (map berbeda dari paket berbeda) → sebut paketnya agar tidak tertukar
    const count = new Map<string, number>();
    for (const m of this.packMapCache) count.set(m.name, (count.get(m.name) ?? 0) + 1);
    return this.packMapCache.map(({ id, name, packId, spec }) => ({
      id,
      name: (count.get(name) ?? 0) > 1 ? `${name} · ${BUILTIN_PACKS.find((b) => b.id === packId)?.label ?? packId}` : name,
      packId,
      mapId: spec.id,
    }));
  }

  mapSpecById(id: string): RigmoMapSpec | null {
    const a = this.mapAssets.find((x) => x.id === id);
    if (a) return structuredClone(a.spec);
    this.builtinMaps();
    const b = this.packMapCache?.find((x) => x.id === id);
    return b ? structuredClone(b.spec) : null;
  }

  /** Daftarkan map (bawaan: map project aktif) sebagai aset permanen yang bisa dipakai di project mana pun. */
  async registerMapAsset(name: string, spec: RigmoMapSpec = this.file.map): Promise<MapAsset> {
    const asset: MapAsset = {
      id: rigmoId('map'),
      name: name.trim() || spec.name,
      spec: structuredClone(spec),
      savedAt: new Date().toISOString(),
      source: this.file.title,
    };
    this.mapAssets = [...this.mapAssets, asset];
    writeLocalMapAssets(this.mapAssets);
    await diskPutMapAsset(asset);
    this.notify();
    return asset;
  }

  /** Impor map dari file .rigmo (map project di dalamnya) atau file spesifikasi map (.json) → aset. */
  async importMapAssetText(text: string, fallbackName = 'Map impor'): Promise<MapAsset> {
    const obj = JSON.parse(text) as Record<string, unknown>;
    let spec: RigmoMapSpec | null = null;
    let name = fallbackName;
    if (obj && typeof obj === 'object' && obj.format === RIGMO_FORMAT_ID) {
      const f = parseRigmoJson(text);
      spec = f.map;
      name = f.map.name || f.title;
    } else if (obj && typeof obj === 'object' && (obj as { spec?: unknown }).spec) {
      spec = (obj as { spec: RigmoMapSpec }).spec;
      name = (obj as { name?: string }).name ?? spec.name;
    } else if (obj && typeof obj === 'object' && typeof obj.base === 'string' && typeof obj.id === 'string') {
      spec = obj as unknown as RigmoMapSpec;
      name = spec.name || fallbackName;
    }
    if (!spec || !spec.base || !spec.spawn) throw new Error('File tidak berisi map Rigmo yang valid.');
    return this.registerMapAsset(name, spec);
  }

  async deleteMapAsset(id: string): Promise<void> {
    this.mapAssets = this.mapAssets.filter((a) => a.id !== id);
    writeLocalMapAssets(this.mapAssets);
    await diskDeleteMapAsset(id);
    this.notify();
  }

  async renameMapAsset(id: string, name: string): Promise<void> {
    const a = this.mapAssets.find((x) => x.id === id);
    if (!a || !name.trim()) return;
    a.name = name.trim();
    a.savedAt = new Date().toISOString();
    writeLocalMapAssets(this.mapAssets);
    await diskPutMapAsset(a);
    this.notify();
  }

  /** Pakai map lain untuk project aktif (semua scene memakai map yang sama). */
  setProjectMap(mapId: string): boolean {
    const spec = this.mapSpecById(mapId);
    if (!spec) return false;
    this.pushUndoSnapshot();
    this.pause();
    this.file.map = spec;
    this.file.mapOverride = true;
    this.onMapReloadNeeded?.(this.file);
    this.commit(true, true);
    return true;
  }

  /* ───────── scene yatim (pemulihan) ───────── */

  /** Scene buatan user (`prj_…`) yang hanya tersisa di `cine/` / `actor-anim/` dan tidak ada di project mana pun. */
  computeOrphans() {
    const known = new Set<string>();
    for (const d of this.docs) for (const id of d.sceneIds ?? []) known.add(id);
    for (const p of this.file.projects) known.add(p.id);
    const ids = new Set([...Object.keys(this.cineRepo), ...Object.keys(this.animRepo)].filter((id) => id.startsWith('prj_') && !known.has(id)));
    this.orphanScenes = [...ids].map((id) => {
      const c = this.cineRepo[id] as { title?: string; cinematography?: RigmoCinematography } | undefined;
      const a = this.animRepo[id] as { title?: string; actorAnim?: ProjectActorAnim } | undefined;
      return {
        id,
        title: c?.title || a?.title || id,
        cams: c?.cinematography?.cameras?.length ?? 0,
        cuts: c?.cinematography?.cuts?.length ?? 0,
        animTracks: Object.keys(a?.actorAnim?.tracks ?? {}).length,
      };
    });
  }

  /**
   * Pulihkan scene yatim ke project aktif dari `cine/` (kamera, cut, slow-mo) & `actor-anim/` (animasi aktor, take).
   * Pemeran disalin dari scene aktif (seperti "Scene baru"); kejadian cerita yang tidak pernah tersimpan di disk tidak ada.
   */
  recoverOrphanScene(id: string): boolean {
    const c = this.cineRepo[id] as { title?: string; cinematography?: RigmoCinematography } | undefined;
    const a = this.animRepo[id] as { title?: string; actorAnim?: ProjectActorAnim } | undefined;
    if (!c && !a) return false;
    this.pushUndoSnapshot();
    const sp = this.file.map.spawn;
    const cine: RigmoCinematography = c?.cinematography
      ? structuredClone(c.cinematography)
      : {
          aspect: '16:9',
          passepartout: 0.86,
          guides: 'thirds',
          workCamera: { yaw: 0.4, pitch: 0.42, dist: 13.5, target: [sp.x, (sp.y ?? 0) + 1.2, sp.z] },
          cameras: [],
          cuts: [],
        };
    // rapikan data kamera dari disk (file lama / setengah rusak): field wajib key transform dilengkapi dari kamera
    cine.cameras = (cine.cameras ?? []).map((cam) => ({
      ...cam,
      transformKeys: (cam.transformKeys ?? []).map((k, i) => ({
        ...k,
        id: k.id ?? `${cam.id}_tk${i}`,
        aimMode: k.aimMode ?? cam.aimMode ?? 'point',
        eye: k.eye ?? cam.eye,
        target: k.target ?? cam.target,
        followOffset: k.followOffset ?? cam.followOffset ?? [0, 2, -5],
        followLocal: k.followLocal ?? cam.followLocal ?? true,
      })),
      lensKeys: cam.lensKeys ?? [],
      shakeKeys: cam.shakeKeys ?? [],
      opticsKeys: cam.opticsKeys ?? [],
    }));
    cine.cuts = (cine.cuts ?? []).filter((ct) => cine.cameras.some((cam) => cam.id === ct.cameraId));
    let end = 240;
    for (const cut of cine.cuts ?? []) end = Math.max(end, cut.frame + FPS * 3);
    for (const cam of cine.cameras ?? []) for (const list of allCamKeyLists(cam)) for (const k of list) end = Math.max(end, k.frame + 1);
    const anim = a?.actorAnim ? structuredClone(a.actorAnim) : undefined;
    for (const tr of Object.values(anim?.tracks ?? {})) {
      for (const t of tr.takes ?? []) end = Math.max(end, takeEnd(t) + 1);
      for (const k of tr.poseKeys ?? []) end = Math.max(end, k.f + 1);
      for (const ch of Object.values(tr.ch ?? {})) for (const k of ch) end = Math.max(end, k.f + 1);
    }
    const scene: RigmoProject = {
      id,
      title: c?.title || a?.title || 'Scene pulihan',
      summary: 'Dipulihkan dari disk (cine/ + actor-anim/).',
      fps: FPS,
      duration: end,
      workArea: [0, end],
      aiStage: { actors: structuredClone(this.project?.aiStage.actors ?? []), keys: [] },
      cinematography: cine,
      ...(anim ? { actorAnim: anim } : {}),
    };
    this.file.projects.push(scene);
    this.file.activeProjectId = id;
    this.exactFrame = 0;
    this.ensureValidSelection();
    this.computeOrphans();
    this.commit(true, true);
    return true;
  }

  /** Buka file .rigmo sebagai PROJECT BARU (project yang terbuka tidak ditimpa). */
  importRigmoText(jsonText: string) {
    const parsed = parseRigmoJson(jsonText);
    this.pause();
    this.flushFileSave(true);
    const docId = rigmoId('doc');
    parsed.docId = docId;
    delete parsed.packId;
    parsed.title = tidyLabel(parsed.title);
    for (const p of parsed.projects) p.title = tidyLabel(p.title);
    // judul kembar dengan project yang sudah ada → tandai agar tidak tertukar di menu Project
    const taken = new Set([...this.docs.map((d) => d.title), ...BUILTIN_PACKS.map((b) => b.label)]);
    if (taken.has(parsed.title)) {
      parsed.title = `${parsed.title} (impor)`;
      parsed.userTitle = true;
    }
    this.docId = docId;
    this.loadedSavedAt = '';
    this.switchFileTo(parsed);
    void this.saveNow();
  }

  exportRigmoDownload() {
    const slug = (this.file.map.id || this.file.title || 'project')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([serializeRigmoFile(this.file)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'studio'}.rigmo`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  setMapTheme(theme: SceneTheme) {
    this.pushUndoSnapshot();
    this.file.map.theme = theme;
    this.commit(true, true);
  }

  setMapFlags(patch: { hazards?: boolean; arenaNpcs?: boolean; townExtras?: boolean; title?: string }) {
    this.pushUndoSnapshot();
    if (patch.hazards !== undefined) this.file.map.hazards = patch.hazards;
    if (patch.townExtras !== undefined) this.file.map.townExtras = patch.townExtras;
    if (patch.arenaNpcs !== undefined) this.file.map.arenaNpcs = patch.arenaNpcs;
    if (patch.title !== undefined) this.file.title = patch.title;
    this.commit(true, true);
  }

  /* ═══════════════════════ 2. PROJECT LIST CRUD (DALAM 1 MAP) ═══════════════════════ */

  selectProject(projectId: string) {
    if (!this.file.projects.some((p) => p.id === projectId)) return;
    this.pause();
    this.file.activeProjectId = projectId;
    this.exactFrame = this.project.workArea[0] ?? 0;
    this.selectedItem = null;
    this.selectedCameraId = this.project.cinematography.cameras[0]?.id ?? null;
    this.commit(false, true);
  }

  createProject(title?: string) {
    this.pushUndoSnapshot();
    const idx = this.file.projects.length + 1;
    const sp = this.file.map.spawn;
    const cam = createDefaultCamera(
      'cam_1',
      'Cam 01 · Main',
      CAM_PALETTE[0],
      [sp.x - 5.5, (sp.y ?? 0) + 2.4, sp.z + 7.5],
      [sp.x, (sp.y ?? 0) + 1.25, sp.z],
      35
    );
    const prevActors = this.project?.aiStage.actors;
    const np: RigmoProject = {
      id: rigmoId('prj'),
      title: title?.trim() || `SC0${idx} · Scene Baru`,
      summary: 'Scene siap diisi koreografi AI & sinematografi kamera.',
      fps: FPS,
      duration: 240,
      workArea: [0, 240],
      aiStage: {
        actors: prevActors?.length ? structuredClone(prevActors) : [],
        keys: [],
      },
      cinematography: {
        aspect: '16:9',
        passepartout: 0.86,
        guides: 'thirds',
        workCamera: { yaw: 0.4, pitch: 0.42, dist: 13.5, target: [sp.x, (sp.y ?? 0) + 1.2, sp.z] },
        cameras: [cam],
        cuts: [{ id: rigmoId('cut'), frame: 0, cameraId: cam.id, label: 'Opening Shot' }],
      },
    };
    this.file.projects.push(np);
    this.file.activeProjectId = np.id;
    this.exactFrame = 0;
    this.selectedCameraId = cam.id;
    this.selectedItem = null;
    this.commit();
  }

  duplicateProject(projectId: string) {
    const src = this.file.projects.find((p) => p.id === projectId);
    if (!src) return;
    this.pushUndoSnapshot();
    const copy = structuredClone(src);
    copy.id = rigmoId('prj');
    copy.title = `${src.title} (Take 2)`;
    const idx = this.file.projects.findIndex((p) => p.id === projectId);
    this.file.projects.splice(idx + 1, 0, copy);
    this.file.activeProjectId = copy.id;
    this.selectedItem = null;
    this.ensureValidSelection();
    this.commit();
  }

  /** `history: false` = pemanggil (field seret) sudah mendorong satu snapshot undo per gestur. */
  updateProjectMeta(
    projectId: string,
    patch: { title?: string; summary?: string; duration?: number; aspect?: AspectKey; passepartout?: number; guides?: CompositionGuide },
    opts: { history?: boolean } = {}
  ) {
    const p = this.file.projects.find((x) => x.id === projectId);
    if (!p) return;
    if (opts.history !== false) this.pushUndoSnapshot();
    if (patch.title !== undefined) {
      p.title = patch.title;
      p.titleEdited = true;
    }
    if (patch.summary !== undefined) p.summary = patch.summary;
    if (patch.duration !== undefined) {
      const d = Math.max(FPS, Math.min(FPS * 300, Math.round(patch.duration)));
      // work area menempel di akhir (durasi atau durasi - 1) → ikut memanjang / memendek
      const wasFull = p.workArea[1] >= p.duration - 1;
      p.duration = d;
      p.workArea[0] = Math.min(p.workArea[0], d - 1);
      p.workArea[1] = wasFull ? d : Math.min(d, Math.max(p.workArea[0] + 1, p.workArea[1]));
      if (this.exactFrame > d) this.exactFrame = d;
    }
    if (patch.aspect !== undefined) p.cinematography.aspect = patch.aspect;
    if (patch.passepartout !== undefined) p.cinematography.passepartout = Math.max(0, Math.min(1, patch.passepartout));
    if (patch.guides !== undefined) p.cinematography.guides = patch.guides;
    this.commit();
  }

  setWorkArea(inFrame: number, outFrame: number) {
    const p = this.project;
    const a = Math.max(0, Math.min(p.duration - 1, Math.round(inFrame)));
    const b = Math.max(a + 1, Math.min(p.duration, Math.round(outFrame)));
    p.workArea = [a, b];
    this.commit(false);
  }

  reorderProject(projectId: string, dir: -1 | 1) {
    const idx = this.file.projects.findIndex((p) => p.id === projectId);
    const next = idx + dir;
    if (idx < 0 || next < 0 || next >= this.file.projects.length) return;
    this.pushUndoSnapshot();
    const [item] = this.file.projects.splice(idx, 1);
    this.file.projects.splice(next, 0, item);
    this.commit();
  }

  deleteProject(projectId: string) {
    if (this.file.projects.length <= 1) return;
    this.pushUndoSnapshot();
    // scene bawaan (dari kode) diingat sebagai dihapus agar tidak muncul lagi saat paket dibangun ulang
    if (this.file.packId && !projectId.startsWith('prj_')) this.file.removedSceneIds = [...new Set([...(this.file.removedSceneIds ?? []), projectId])];
    this.file.projects = this.file.projects.filter((p) => p.id !== projectId);
    this.ensureValidSelection();
    this.commit();
  }

  /* ═══════════════════════ 3. TRANSPORT & VIEWPORT MODES ═══════════════════════ */

  play() {
    const [inF, outF] = this.project.workArea;
    if (this.exactFrame >= outF - 0.01 || this.exactFrame < inF) this.exactFrame = inF;
    this.playing = true;
    this.studioMode = 'animate';
    this.playPrevNow = performance.now();
    this.notify();
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    this.exactFrame = Math.round(this.exactFrame);
    this.notify();
  }

  saveActorRoute(move: Move) {
    const keys = this.project.aiStage.keys;
    const index = keys.findIndex(k => k.kind === 'move' && k.id === move.id && k.actor === move.actor);
    this.pushUndoSnapshot();
    if (index >= 0) keys[index] = structuredClone(move);
    else keys.push(structuredClone(move));
    keys.sort((a, b) => a.frame - b.frame);
    this.commit();
  }

  togglePlay() {
    if (this.sceneRec) return;
    if (this.playing) this.pause();
    else this.play();
  }

  seek(frame: number) {
    if (this.sceneRec && this.sceneRec.phase !== 'prep') return;
    this.playing = false;
    this.exactFrame = Math.max(0, Math.min(this.project.duration, Math.round(frame)));
    this.saveSessionUi();
    this.notify();
  }

  tick(now: number) {
    if (!this.playing) return;
    if (this.recClock) {
      // rekam di scene: playhead mengikuti waktu simulasi (subjek & pemeran lain selalu sinkron)
      this.exactFrame = this.recClock();
      this.playPrevNow = now;
      this.notify();
      return;
    }
    const dt = Math.min(0.1, Math.max(0, (now - this.playPrevNow) / 1000));
    this.playPrevNow = now;
    const [inF, outF] = this.project.workArea;
    const next = this.exactFrame + dt * FPS;
    if (next >= outF) {
      const curIdx = this.file.projects.findIndex((p) => p.id === this.project.id);
      const isFullScenePlay = inF === 0 && outF >= this.project.duration - 1;
      if (this.autoAdvanceScenes && isFullScenePlay && curIdx >= 0 && curIdx < this.file.projects.length - 1) {
        const nextProj = this.file.projects[curIdx + 1];
        this.file.activeProjectId = nextProj.id;
        this.exactFrame = 0;
        this.selectedCameraId = nextProj.cinematography.cameras[0]?.id ?? null;
        this.selectedItem = null;
        this.playPrevNow = now;
      } else {
        // Loop di dalam Work Area seperti After Effects!
        this.exactFrame = inF;
      }
    } else {
      this.exactFrame = next;
    }
    this.notify();
  }

  setAutoAdvanceScenes(enabled: boolean) {
    this.autoAdvanceScenes = enabled;
    this.notify();
  }

  /** Total durasi seluruh scene dalam file `.rigmo` saat ini (dalam detik). */
  get totalFilmSeconds(): number {
    return this.file.projects.reduce((acc, p) => acc + p.duration / FPS, 0);
  }

  /** Waktu kumulatif global (detik) posisi playhead saat ini di dalam film multi-scene. */
  get globalFilmTimeSec(): number {
    let acc = 0;
    for (const p of this.file.projects) {
      if (p.id === this.project.id) return acc + this.exactFrame / FPS;
      acc += p.duration / FPS;
    }
    return this.exactFrame / FPS;
  }

  /** File lama menyimpan daftar spot sendiri. Tambah lokasi baru hanya di UI,
   * tanpa mengganti koordinat sutradara atau mengubah file saat dibuka. */
  get mapTeleports() {
    const map = this.file.map;
    const saved = map.teleports ?? [];
    if (map.base !== 'town') return saved;
    const ids = new Set(saved.map((spot) => spot.id));
    const spots = saved.map(spot => {
      if (spot.id === 'pier' && spot.label === 'Dermaga') return { ...spot, label: 'Gardu Pandang Willow' };
      // Hanya pindahkan titik lama yang masih di lokasi bawaan.
      if ((spot.id === 'willowCreek' && spot.x === -82 && spot.z === 206) ||
          (spot.id === 'cedarFalls' && spot.x === -65 && spot.z === -148) ||
          (spot.id === 'redFalls' && spot.x === 136.5 && spot.z === -129)) {
        const current = MAP_INFO.town.teleports.find(t => t.id === spot.id);
        if (current) return { ...current, label: spot.label };
      }
      return spot;
    });
    return [...spots, ...MAP_INFO.town.teleports.filter((spot) => !ids.has(spot.id))];
  }

  setStudioMode(mode: StudioModeId) {
    if (mode !== 'animate') this.animMove = false;
    if (mode !== 'animate') this.pause();
    this.studioMode = mode;
    this.saveSessionUi();
    this.notify();
  }

  toggleViewfinder() {
    if (this.viewMode === 'viewfinder') {
      this.onExitViewfinderToFree?.(true);
      this.viewMode = 'free';
    } else {
      this.viewMode = 'viewfinder';
    }
    this.saveSessionUi();
    this.notify();
  }

  setViewMode(mode: 'free' | 'viewfinder', stepBackOnExit = true) {
    if (this.viewMode === mode) return;
    if (this.viewMode === 'viewfinder' && mode === 'free') {
      this.onExitViewfinderToFree?.(stepBackOnExit);
    }
    this.viewMode = mode;
    this.saveSessionUi();
    this.notify();
  }

  setLockCameraToView(v: boolean) {
    this.lockCameraToView = v;
    // Terbang butuh lock: membuka lock = selesai Terbang (tanpa menyalakan lock lagi)
    if (!v && this.spectatorPositioning) {
      this.spectatorPositioning = false;
      this.lockBeforeFly = false;
    }
    this.saveSessionUi();
    this.notify();
  }

  setShowPiP(v: boolean) {
    this.showPiP = v;
    this.saveSessionUi();
    this.notify();
  }

  setShowOverlays(v: boolean) {
    this.showOverlays = v;
    this.saveSessionUi();
    this.notify();
  }

  setGizmoMode(m: CameraGizmoMode) {
    this.gizmoMode = m;
    this.saveSessionUi();
    this.notify();
  }

  setAutoKey(v: boolean) {
    this.autoKey = v;
    // Record dinyalakan = "posisi ini bagus" → pratinjau yang sedang tampil langsung tercatat
    if (v && this.camPreview.size) {
      this.camPreview.clear();
      this.commit(false);
    }
    this.saveSessionUi();
    this.notify();
  }

  setTimelineCurveView(v: boolean) {
    this.timelineCurveView = v;
    this.saveSessionUi();
    this.notify();
  }

  toggleMute() {
    this.muted = !this.muted;
    this.saveSessionUi();
    this.notify();
  }

  /* ═══════════════════════ 4. ENTITAS KAMERA & MULTI-CAM SWITCHER ═══════════════════════ */

  selectCamera(cameraId: string) {
    if (!this.cameras.some((c) => c.id === cameraId)) return;
    this.selectedCameraId = cameraId;
    this.saveSessionUi();
    this.notify();
  }

  addCamera(eye?: V3, target?: V3, focal = 35): RigmoCamera {
    this.pushUndoSnapshot();
    const n = this.cameras.length + 1;
    const cur = this.activeCameraAtPlayhead;
    const e: V3 = eye ?? [cur.eye[0] + 2.2, cur.eye[1] + 0.4, cur.eye[2] + 1.5];
    const t: V3 = target ?? [...cur.target] as V3;
    const cam = createDefaultCamera(
      rigmoId('cam'),
      `Cam ${String(n).padStart(2, '0')} · Shot`,
      CAM_PALETTE[(n - 1) % CAM_PALETTE.length],
      e,
      t,
      focal
    );
    this.cameras.push(cam);
    this.selectedCameraId = cam.id;
    this.commit();
    return cam;
  }

  duplicateCamera(cameraId: string) {
    const src = this.cameras.find((c) => c.id === cameraId);
    if (!src) return;
    this.pushUndoSnapshot();
    const copy = structuredClone(src);
    copy.id = rigmoId('cam');
    copy.name = `${src.name} Copy`;
    copy.color = CAM_PALETTE[this.cameras.length % CAM_PALETTE.length];
    copy.transformKeys.forEach((k) => (k.id = rigmoId('ctk')));
    copy.lensKeys.forEach((k) => (k.id = rigmoId('clk')));
    copy.shakeKeys.forEach((k) => (k.id = rigmoId('csk')));
    copy.opticsKeys.forEach((k) => (k.id = rigmoId('cok')));
    copy.trackKeys?.forEach((k) => (k.id = rigmoId('ctr')));
    copy.smoothKeys?.forEach((k) => (k.id = rigmoId('csm')));
    this.cameras.push(copy);
    this.selectedCameraId = copy.id;
    this.commit();
  }

  deleteCamera(cameraId: string) {
    if (this.cameras.length <= 1) return;
    this.pushUndoSnapshot();
    this.project.cinematography.cameras = this.cameras.filter((c) => c.id !== cameraId);
    const fallbackId = this.project.cinematography.cameras[0].id;
    for (const cut of this.cuts) {
      if (cut.cameraId === cameraId) cut.cameraId = fallbackId;
    }
    this.ensureValidSelection();
    this.commit();
  }

  updateCameraMeta(cameraId: string, patch: { name?: string; visible?: boolean; locked?: boolean; color?: string }) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam) return;
    this.pushUndoSnapshot();
    if (patch.name !== undefined) cam.name = patch.name;
    if (patch.visible !== undefined) cam.visible = patch.visible;
    if (patch.locked !== undefined) cam.locked = patch.locked;
    if (patch.color !== undefined) cam.color = patch.color;
    this.commit();
  }

  /** Tambahkan atau ganti Cut pada Camera Switcher di frame tertentu (`Ctrl+B` ala Blender Bind Camera to Marker!). */
  bindCutAtFrame(frame: number, cameraId: string, label?: string, endFrame?: number) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam) return;
    this.pushUndoSnapshot();
    const f = Math.max(0, Math.min(this.project.duration - 1, Math.round(frame)));
    const end = endFrame !== undefined ? Math.max(f + 1, Math.min(this.project.duration, Math.round(endFrame))) : undefined;
    const existing = this.cuts.find((c) => c.frame === f);
    if (existing) {
      existing.cameraId = cameraId;
      if (label !== undefined) existing.label = label;
      if (end !== undefined) existing.end = end;
      this.selectedItem = { kind: 'cut', cutId: existing.id };
    } else {
      const cut: CamCut = {
        id: rigmoId('cut'),
        frame: f,
        cameraId,
        label: label ?? cam.name,
        ...(end !== undefined ? { end } : {}),
      };
      this.cuts.push(cut);
      this.cuts.sort((a, b) => a.frame - b.frame);
      this.selectedItem = { kind: 'cut', cutId: cut.id };
    }
    this.selectedCameraId = cameraId;
    this.commit();
  }

  moveCut(cutId: string, toFrame: number, recordUndo = false) {
    const idx = this.cuts.findIndex((c) => c.id === cutId);
    if (idx < 0) return;
    if (recordUndo) this.pushUndoSnapshot();
    const cut = this.cuts[idx];
    const f = Math.max(0, Math.min(this.project.duration - 1, Math.round(toFrame)));
    if (this.cuts.some((c) => c.id !== cutId && c.frame === f)) return;
    cut.frame = f;
    // akhir shot tetap di tempatnya; bila awal melewatinya, akhir ikut terdorong
    if (cut.end !== undefined && cut.end <= f) cut.end = Math.min(this.project.duration, f + 1);
    this.cuts.sort((a, b) => a.frame - b.frame);
    this.commit(false);
  }

  /** Atur akhir shot (frame eksklusif); null = sampai shot berikutnya / akhir scene. */
  setCutEnd(cutId: string, endFrame: number | null, recordUndo = false) {
    const idx = this.cuts.findIndex((c) => c.id === cutId);
    if (idx < 0) return;
    if (recordUndo) this.pushUndoSnapshot();
    const cut = this.cuts[idx];
    if (endFrame === null) delete cut.end;
    else {
      const limit = this.cuts[idx + 1]?.frame ?? this.project.duration;
      cut.end = Math.max(cut.frame + 1, Math.min(limit, Math.round(endFrame)));
    }
    this.commit(false);
  }

  updateCut(cutId: string, patch: { cameraId?: string; label?: string }) {
    const cut = this.cuts.find((c) => c.id === cutId);
    if (!cut) return;
    this.pushUndoSnapshot();
    if (patch.cameraId !== undefined) cut.cameraId = patch.cameraId;
    if (patch.label !== undefined) cut.label = patch.label;
    this.commit();
  }

  deleteCut(cutId: string) {
    const idx = this.cuts.findIndex((c) => c.id === cutId);
    if (idx < 0) return;
    this.pushUndoSnapshot();
    this.cuts.splice(idx, 1);
    if (this.selectedItem?.kind === 'cut' && this.selectedItem.cutId === cutId) this.selectedItem = null;
    this.commit();
  }

  /* ═══════════════════════ 5. MULTI-CHANNEL KEYFRAMING & LIVE SCRUBBING ═══════════════════════ */

  /** Evaluasi pose kamera saat ini agar scrubbing properti selalu dimulai dari nilai aktual di playhead. */
  evalCameraAtCurrentFrame(cameraId: string) {
    const cam = this.cameras.find((c) => c.id === cameraId) ?? this.selectedCamera;
    return evaluateSingleCamera(cam, this.exactFrame, this.project.cinematography.aspect, this.actorLocator, 0);
  }

  updateCameraTransform(
    cameraId: string,
    patch: Partial<{
      eye: V3;
      aimMode: CameraAimMode;
      target: V3;
      followOffset: V3;
      followLocal: boolean;
      actorId: string | null;
      actorBone: ActorTargetBone;
      aimYawOffset: number;
      aimPitchOffset: number;
      smoothness: number;
      /** rotasi [X tilt, Y pan, Z roll] derajat (mode `rotation`) */
      rot: V3;
      /** Follow Rig: ikut membidik objek (Track To) */
      followTrack: boolean;
      /** Track Smoothness 0..0.95 */
      trackSmoothness: number;
    }>,
    opts: { forceKey?: boolean; recordUndo?: boolean } = {}
  ) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    if (!this.beginCamEdit(cam, opts.forceKey === true)) return;
    opts = { ...opts, forceKey: true };
    if (opts.recordUndo) this.pushUndoSnapshot();
    // mengedit rotasi pada kamera non-rotasi → beralih ke mode Rotation XYZ (arah pandang saat ini dipertahankan)
    if (patch.rot && !patch.aimMode && this.evalCameraAtCurrentFrame(cameraId).aimMode !== 'rotation') patch = { ...patch, aimMode: 'rotation' };

    const f = this.frame;
    const curPose = this.evalCameraAtCurrentFrame(cameraId);
    const existing = cam.transformKeys.find((k) => k.frame === f);

    // Ambil basis nilai saat ini pada playhead
    let eye: V3 = patch.eye ? ([...patch.eye] as V3) : existing ? ([...existing.eye] as V3) : ([...curPose.rawEye] as V3);
    let aimMode: CameraAimMode = patch.aimMode ?? existing?.aimMode ?? curPose.aimMode;
    let actorId: string | null = patch.actorId !== undefined ? patch.actorId : existing ? existing.actorId : curPose.actorId;
    let actorBone: ActorTargetBone = patch.actorBone ?? existing?.actorBone ?? curPose.actorBone;
    let target: V3 = patch.target
      ? ([...patch.target] as V3)
      : existing
        ? ([...existing.target] as V3)
        : aimMode === 'point'
          ? ([...curPose.rawTarget] as V3)
          : ([...curPose.targetOffset] as V3);
    let followOffset: V3 = patch.followOffset
      ? ([...patch.followOffset] as V3)
      : existing
        ? ([...existing.followOffset] as V3)
        : ([...curPose.followOffset] as V3);
    let followLocal = patch.followLocal ?? existing?.followLocal ?? curPose.followLocal;
    let aimYawOffset = patch.aimYawOffset ?? existing?.aimYawOffset ?? curPose.aimYawOffset;
    let aimPitchOffset = patch.aimPitchOffset ?? existing?.aimPitchOffset ?? curPose.aimPitchOffset;
    const smoothness = patch.smoothness ?? existing?.smoothness ?? curPose.smoothness;
    const followTrack = patch.followTrack ?? (existing ? existing.followTrack !== false : curPose.followTrack);
    const trackSmoothness: number | undefined =
      patch.trackSmoothness ?? existing?.trackSmoothness ?? (curPose.trackSmoothness >= 0 ? curPose.trackSmoothness : undefined);
    let rot: V3 = patch.rot ? ([...patch.rot] as V3) : existing?.rot ? ([...existing.rot] as V3) : ([...curPose.rot] as V3);
    // mode Rotation: menggeser titik bidik (gizmo/inspector) = memutar kamera ke arah titik itu
    if (aimMode === 'rotation' && patch.target && !patch.rot) {
      const [rx, ry] = rotOfDir(eye, patch.target);
      rot = [rx, ry, rot[2]];
    }

    const switchedMode = Boolean(patch.aimMode && patch.aimMode !== curPose.aimMode);

    // Transisi pintar ketika user mengganti Aim Mode:
    //  • `followActor` & `lookActor` default mengunci objek TEPAT DI TENGAH (`target = [0, 0, 0]`, `aimYawOffset = 0°`, `aimPitchOffset = 0°`)!
    if (switchedMode) {
      if ((patch.aimMode === 'lookActor' || patch.aimMode === 'followActor') && !actorId) {
        actorId = this.project.aiStage.actors[0]?.id ?? this.project.aiStage.horses?.[0]?.id ?? null;
      }
      if (patch.aimMode === 'point') {
        if (patch.eye === undefined) eye = [...curPose.rawEye] as V3;
        if (patch.target === undefined) target = [...curPose.rawTarget] as V3;
        if (patch.aimYawOffset === undefined) aimYawOffset = 0;
        if (patch.aimPitchOffset === undefined) aimPitchOffset = 0;
      } else if (patch.aimMode === 'lookActor') {
        if (patch.eye === undefined) eye = [...curPose.rawEye] as V3;
        if (patch.target === undefined) target = [0, 0, 0];
        if (patch.aimYawOffset === undefined) aimYawOffset = 0;
        if (patch.aimPitchOffset === undefined) aimPitchOffset = 0;
      } else if (patch.aimMode === 'rotation') {
        // dari mode apa pun: posisi & arah pandang saat ini dibekukan jadi Rotation XYZ (tanpa lompatan)
        if (patch.eye === undefined) eye = [...curPose.rawEye] as V3;
        if (patch.rot === undefined) rot = [...curPose.rot] as V3;
        target = [...curPose.rawTarget] as V3;
        aimYawOffset = 0;
        aimPitchOffset = 0;
      } else if (patch.aimMode === 'followActor') {
        if (patch.target === undefined) target = [0, 0, 0];
        if (patch.aimYawOffset === undefined) aimYawOffset = 0;
        if (patch.aimPitchOffset === undefined) aimPitchOffset = 0;
        if (patch.followLocal === undefined) followLocal = false;
        if (patch.followOffset === undefined && actorId && this.actorLocator) {
          const act = this.actorLocator(actorId, this.exactFrame);
          if (act) {
            const dx = curPose.rawEye[0] - act.x;
            const dy = curPose.rawEye[1] - act.y;
            const dz = curPose.rawEye[2] - act.z;
            const horiz = Math.hypot(dx, dz);
            if (horiz < 0.8 || horiz > 32) {
              followOffset = [-2.5, 1.85, 4.5];
            } else {
              followOffset = [+dx.toFixed(2), +Math.max(0.8, Math.min(18, dy)).toFixed(2), +dz.toFixed(2)];
            }
          }
        }
      }
    }

    // Jika user mengubah `followLocal`, konversi `followOffset` agar posisi kamera di viewport tidak melompat!
    if (patch.followLocal !== undefined && patch.followLocal !== curPose.followLocal && aimMode === 'followActor' && actorId && this.actorLocator) {
      const act = this.actorLocator(actorId, this.exactFrame);
      if (act) {
        const c = Math.cos(act.headingRad);
        const s = Math.sin(act.headingRad);
        const [ox, oy, oz] = followOffset;
        if (patch.followLocal) {
          // World -> Local: inversi rotasi (+heading)
          followOffset = [+(ox * c - oz * s).toFixed(2), oy, +(ox * s + oz * c).toFixed(2)];
        } else {
          // Local -> World
          followOffset = [+(ox * c + oz * s).toFixed(2), oy, +(-ox * s + oz * c).toFixed(2)];
        }
      }
    }

    // Selalu simpan juga ke state dasar kamera
    cam.eye = [...eye] as V3;
    cam.aimMode = aimMode;
    cam.target = [...target] as V3;
    cam.followOffset = [...followOffset] as V3;
    cam.followLocal = followLocal;
    cam.actorId = actorId;
    cam.actorBone = actorBone;
    cam.aimYawOffset = aimYawOffset;
    cam.aimPitchOffset = aimPitchOffset;
    cam.smoothness = smoothness;
    cam.followTrack = followTrack;
    if (trackSmoothness !== undefined) cam.trackSmoothness = trackSmoothness;
    cam.rot = [...rot] as V3;

    // Saat mengganti mode constraint (`point <-> lookActor <-> followActor`), sinkronkan keyframe yang ada pada kamera ini
    // agar keyframe ujung shot lama tidak menarik kamera kembali ke koordinat `point` lama!
    if (switchedMode && cam.transformKeys.length > 0) {
      for (const k of cam.transformKeys) {
        if (aimMode === 'rotation' && k.aimMode !== 'rotation') {
          // key lama: arah pandangnya sendiri → rotasi (eye tetap)
          const [rx, ry] = k.aimMode === 'point' ? rotOfDir(k.eye, k.target) : [rot[0], rot[1]];
          k.rot = [rx, ry, 0];
        }
        k.aimMode = aimMode;
        k.actorId = actorId;
        k.actorBone = actorBone;
        k.followLocal = followLocal;
        if (aimMode !== 'point' && aimMode !== 'rotation') {
          k.target = [0, 0, 0];
          k.aimYawOffset = 0;
          k.aimPitchOffset = 0;
          if (aimMode === 'followActor') {
            k.followOffset = [...followOffset] as V3;
          }
        }
      }
    }

    if (opts.forceKey || existing || (this.autoKey && cam.transformKeys.length > 0) || (this.autoKey && opts.forceKey !== false)) {
      if (existing) {
        existing.eye = [...eye] as V3;
        existing.aimMode = aimMode;
        existing.target = [...target] as V3;
        existing.followOffset = [...followOffset] as V3;
        existing.followLocal = followLocal;
        existing.actorId = actorId;
        existing.actorBone = actorBone;
        existing.aimYawOffset = aimYawOffset;
        existing.aimPitchOffset = aimPitchOffset;
        existing.smoothness = smoothness;
        existing.followTrack = followTrack;
        if (trackSmoothness !== undefined) existing.trackSmoothness = trackSmoothness;
        existing.rot = [...rot] as V3;
        this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'transform', keyId: existing.id };
      } else if (opts.forceKey || this.autoKey) {
        const nk: CamTransformKey = {
          id: rigmoId('ctk'),
          frame: f,
          eye: [...eye] as V3,
          aimMode,
          target: [...target] as V3,
          followOffset: [...followOffset] as V3,
          followLocal,
          actorId,
          actorBone,
          aimYawOffset,
          aimPitchOffset,
          smoothness,
          followTrack,
          ...(trackSmoothness !== undefined ? { trackSmoothness } : {}),
          rot: [...rot] as V3,
          curve: structuredClone(this.defaultNewKeyCurve),
        };
        cam.transformKeys.push(nk);
        cam.transformKeys.sort((a, b) => a.frame - b.frame);
        this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'transform', keyId: nk.id };
      }
    } else if (cam.transformKeys.length > 0) {
      // Auto-Key OFF di antara keyframe: perbarui properti yang diubah user pada keyframe agar langsung terasa di viewport!
      const single = cam.transformKeys.length === 1;
      for (const k of cam.transformKeys) {
        if (patch.actorId !== undefined) k.actorId = actorId;
        if (patch.actorBone !== undefined) k.actorBone = actorBone;
        if (patch.followLocal !== undefined) {
          k.followLocal = followLocal;
          k.followOffset = [...followOffset] as V3;
        }
        if (patch.smoothness !== undefined) k.smoothness = smoothness;
        if (patch.aimYawOffset !== undefined) k.aimYawOffset = aimYawOffset;
        if (patch.aimPitchOffset !== undefined) k.aimPitchOffset = aimPitchOffset;
        if (patch.followOffset !== undefined) k.followOffset = [...followOffset] as V3;
        if (patch.target !== undefined && (single || aimMode !== 'point')) k.target = [...target] as V3;
        if (patch.eye !== undefined && single) k.eye = [...eye] as V3;
        if (patch.rot !== undefined && single) k.rot = [...rot] as V3;
      }
    }
    this.commit(false);
  }

  updateCameraLens(
    cameraId: string,
    patch: Partial<{ focal: number; roll: number; projection: Projection }>,
    opts: { forceKey?: boolean; recordUndo?: boolean } = {}
  ) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    if (!this.beginCamEdit(cam, opts.forceKey === true)) return;
    opts = { ...opts, forceKey: true };
    if (opts.recordUndo) this.pushUndoSnapshot();
    const f = this.frame;
    const cur = this.evalCameraAtCurrentFrame(cameraId);
    const existing = cam.lensKeys.find((k) => k.frame === f);

    const focal = Math.max(5, Math.min(240, patch.focal ?? existing?.focal ?? cur.focal));
    const roll = Math.max(-90, Math.min(90, patch.roll ?? existing?.roll ?? cur.roll));
    const projection = patch.projection ?? existing?.projection ?? cur.projection;

    cam.focal = focal;
    cam.roll = roll;
    cam.projection = projection;

    if (existing) {
      existing.focal = focal;
      existing.roll = roll;
      existing.projection = projection;
      this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'lens', keyId: existing.id };
    } else if (opts.forceKey || this.autoKey) {
      const nk: CamLensKey = {
        id: rigmoId('clk'),
        frame: f,
        focal,
        roll,
        projection,
        curve: structuredClone(this.defaultNewKeyCurve),
      };
      cam.lensKeys.push(nk);
      cam.lensKeys.sort((a, b) => a.frame - b.frame);
      this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'lens', keyId: nk.id };
    }
    this.commit(false);
  }

  updateCameraShake(
    cameraId: string,
    patch: Partial<{ shake: number; shakeFreq: number }>,
    opts: { forceKey?: boolean; recordUndo?: boolean } = {}
  ) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    if (!this.beginCamEdit(cam, opts.forceKey === true)) return;
    opts = { ...opts, forceKey: true };
    if (opts.recordUndo) this.pushUndoSnapshot();
    const f = this.frame;
    const cur = this.evalCameraAtCurrentFrame(cameraId);
    const existing = cam.shakeKeys.find((k) => k.frame === f);

    const shake = Math.max(0, Math.min(1, patch.shake ?? existing?.shake ?? cur.shake));
    const shakeFreq = Math.max(0.5, Math.min(24, patch.shakeFreq ?? existing?.shakeFreq ?? cur.shakeFreq));

    cam.shake = shake;
    cam.shakeFreq = shakeFreq;

    if (existing) {
      existing.shake = shake;
      existing.shakeFreq = shakeFreq;
      this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'shake', keyId: existing.id };
    } else if (opts.forceKey || this.autoKey) {
      const nk: CamShakeKey = {
        id: rigmoId('csk'),
        frame: f,
        shake,
        shakeFreq,
        curve: structuredClone(this.defaultNewKeyCurve),
      };
      cam.shakeKeys.push(nk);
      cam.shakeKeys.sort((a, b) => a.frame - b.frame);
      this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'shake', keyId: nk.id };
    }
    this.commit(false);
  }

  /* ───────── kurva per kanal ───────── */

  /** Key kamera berdasarkan track & id. */
  findCamKey(cameraId: string, channel: CamChannel, keyId: string) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam) return null;
    const list = camKeysOf(cam, channel);
    return list.find((k) => k.id === keyId) ?? null;
  }

  /**
   * Kurva kanal tertentu (mis. 'px', 'rx', 'focal') dari key ini ke key berikutnya. `curve = null` = ikuti kurva default key.
   */
  setKeyChannelCurve(cameraId: string, channel: CamChannel, keyId: string, ch: string, curve: CurveSpec | null, recordUndo = false) {
    const key = this.findCamKey(cameraId, channel, keyId);
    if (!key) return;
    if (recordUndo) this.pushUndoSnapshot();
    if (curve) key.chCurves = { ...(key.chCurves ?? {}), [ch]: structuredClone(curve) };
    else if (key.chCurves) {
      const next = { ...key.chCurves };
      delete next[ch];
      key.chCurves = Object.keys(next).length ? next : undefined;
    }
    this.commit(false);
  }

  /** Pose kamera hasil evaluasi pada frame tertentu (tanpa smoothing riwayat). */
  evalCameraAt(cameraId: string, frame: number) {
    const cam = this.cameras.find((c) => c.id === cameraId) ?? this.selectedCamera;
    return evaluateSingleCamera(cam, frame, this.project.cinematography.aspect, this.actorLocator, 0);
  }

  /**
   * Ubah nilai SATU kanal pada satu key (Graph Editor). Kanal rotasi pada key non-rotasi mengubah key itu ke mode
   * Rotation (arah pandang dibekukan dulu agar tidak melompat). Kembalikan false bila kanal tidak berlaku di key itu.
   */
  setKeyChannelValue(cameraId: string, channel: CamChannel, keyId: string, ch: string, value: number, recordUndo = false): boolean {
    const cam = this.cameras.find((c) => c.id === cameraId);
    const key = this.findCamKey(cameraId, channel, keyId) as Record<string, unknown> | null;
    if (!cam || cam.locked || !key || !Number.isFinite(value)) return false;
    if (recordUndo) this.pushUndoSnapshot();
    const v3 = (name: string, i: number) => {
      const arr = [...((key[name] as V3 | undefined) ?? [0, 0, 0])] as V3;
      arr[i] = value;
      key[name] = arr;
    };
    if (channel === 'transform') {
      const tk = key as unknown as CamTransformKey;
      const axis = { x: 0, y: 1, z: 2 }[ch[1] as 'x' | 'y' | 'z'];
      if (ch === 'oyaw' || ch === 'opitch') {
        if (tk.aimMode !== 'lookActor' && tk.aimMode !== 'followActor') return false;
        if (ch === 'oyaw') tk.aimYawOffset = value;
        else tk.aimPitchOffset = value;
      } else if (ch[0] === 'p') {
        v3(tk.aimMode === 'followActor' ? 'followOffset' : 'eye', axis);
      } else if (ch[0] === 'r') {
        if (tk.aimMode !== 'rotation') {
          if (tk.aimMode !== 'point') return false;
          const [rx, ry] = rotOfDir(tk.eye, tk.target);
          tk.rot = [rx, ry, 0];
          tk.aimMode = 'rotation';
        }
        v3('rot', axis);
      } else if (ch[0] === 't') {
        if (tk.aimMode === 'rotation') return false;
        v3('target', axis);
      } else return false;
    } else {
      if (typeof key[ch] !== 'number') return false;
      key[ch] = value;
      // jarak fokus diatur manual → auto-focus key ini dimatikan (kalau tidak, nilainya diabaikan)
      if (ch === 'focusDist' && channel === 'optics') key.autoFocus = false;
    }
    this.commit(false);
    return true;
  }

  /* ───────── slow-motion / speed ramp (milik user, retime otomatis) ───────── */

  private warpEditBase: RigmoProject | null = null;
  private warpEditTimer: number | null = null;
  /** Saat slow-mo diubah, key kamera & cut ikut di-retime (default ya). */
  retimeCamerasOnWarp = true;
  setRetimeCamerasOnWarp(v: boolean) {
    this.retimeCamerasOnWarp = v;
    this.notify();
  }

  get timeWarps(): TimeWarp[] {
    return warpsOf(this.project);
  }

  /** Sisipkan slow-mo di playhead (default 2 detik film, laju 0.25, ramp 6 frame). */
  addTimeWarpAtPlayhead(retimeCameras = true) {
    const f = this.frame;
    const list = this.timeWarps.map((w) => ({ ...w }));
    if (list.some((w) => f >= w.f0 - w.rampIn && f < w.f1 + w.rampOut)) return;
    const w = makeTimeWarp(f, f + 2 * FPS, 0.25);
    w.rampIn = 6;
    w.rampOut = 6;
    list.push(w);
    list.sort((a, b) => a.f0 - b.f0);
    this.pushUndoSnapshot();
    retimeProject(this.project, list, retimeCameras);
    this.selectedItem = { kind: 'warp', warpId: w.id };
    this.commit(true, true);
  }

  /**
   * Ubah region slow-mo. Semua key panggung (aksi, dialog, efek, audio) di-retime agar tetap sinkron; `retimeCameras`
   * = key kamera & cut ikut bergeser (matikan bila kamera sudah ditata untuk durasi baru).
   */
  updateTimeWarp(warpId: string, patch: Partial<Omit<TimeWarp, 'id'>>, retimeCameras = true, recordUndo = false) {
    // retime selalu dihitung dari keadaan SEBELUM rangkaian edit (drag slider) agar pembulatan frame tidak menumpuk
    const p = this.project;
    const list = this.timeWarps.map((w) => ({ ...w })); // nilai terkini (akumulasi edit), sebelum dikembalikan ke basis
    if (!this.warpEditBase || this.warpEditBase.id !== p.id) this.warpEditBase = structuredClone(p);
    else {
      const base = structuredClone(this.warpEditBase);
      p.aiStage = base.aiStage;
      p.duration = base.duration;
      p.workArea = base.workArea;
      p.cinematography.timeWarps = base.cinematography.timeWarps;
      p.cinematography.cuts = base.cinematography.cuts;
      p.cinematography.cameras = base.cinematography.cameras;
    }
    if (this.warpEditTimer !== null) window.clearTimeout(this.warpEditTimer);
    this.warpEditTimer = window.setTimeout(() => {
      this.warpEditBase = null;
      this.warpEditTimer = null;
    }, 900);
    const w = list.find((q) => q.id === warpId);
    if (!w) return;
    if (recordUndo) this.pushUndoSnapshot();
    Object.assign(w, patch);
    w.f0 = Math.max(0, Math.round(w.f0));
    w.f1 = Math.max(w.f0 + 1, Math.round(w.f1));
    w.rate = Math.max(0.02, Math.min(4, w.rate));
    w.rampIn = Math.max(0, Math.round(w.rampIn));
    w.rampOut = Math.max(0, Math.round(w.rampOut));
    retimeProject(this.project, list, retimeCameras);
    this.commit(false);
  }

  deleteTimeWarp(warpId: string, retimeCameras = true) {
    const list = this.timeWarps.filter((w) => w.id !== warpId).map((w) => ({ ...w }));
    this.pushUndoSnapshot();
    retimeProject(this.project, list, retimeCameras);
    if (this.selectedItem?.kind === 'warp') this.selectedItem = null;
    this.commit(true, true);
  }

  /* ═══════════════════════ 5b. KLIP MOTION 2D / 2.5D TIMELINE (APPEND, INSERT SHIFT, TRIM, TOGGLE 3D OFF) ═══════════════════════ */

  get motionClips(): MotionClip2D[] {
    return this.project.cinematography.motionClips ?? [];
  }

  private shiftTimelineAfter(fromFrame: number, deltaFrames: number, skipClipId?: string) {
    if (deltaFrames === 0) return;
    const p = this.project;
    const shiftF = (f: number) => (f >= fromFrame && f > 0 ? Math.max(fromFrame, f + deltaFrames) : f);
    for (const c of p.cinematography.cuts) {
      if (c.frame >= fromFrame && c.frame > 0) c.frame = Math.max(0, c.frame + deltaFrames);
      if (c.end !== undefined && c.end > fromFrame) c.end = Math.max(c.frame + 1, c.end + deltaFrames);
    }
    for (const cam of p.cinematography.cameras) {
      for (const list of allCamKeyLists(cam)) {
        for (const k of list) k.frame = shiftF(k.frame);
        list.sort((a, b) => a.frame - b.frame);
      }
    }
    for (const k of p.aiStage.keys) k.frame = shiftF(k.frame);
    for (const mc of p.cinematography.motionClips ?? []) {
      if (mc.id === skipClipId) continue;
      if (mc.f0 >= fromFrame) {
        mc.f0 = Math.max(0, mc.f0 + deltaFrames);
        mc.f1 = Math.max(mc.f0 + 1, mc.f1 + deltaFrames);
      } else if (mc.f1 > fromFrame) {
        mc.f1 = Math.max(mc.f0 + 1, mc.f1 + deltaFrames);
      }
    }
    const wasFullWork = p.workArea[1] >= p.duration - 1;
    p.duration = Math.max(FPS, p.duration + deltaFrames);
    p.workArea = [
      Math.min(p.workArea[0], p.duration - 1),
      wasFullWork ? p.duration : Math.max(1, Math.min(p.duration, p.workArea[1] + (p.workArea[1] > fromFrame ? deltaFrames : 0))),
    ];
  }

  /** Append klip motion 2D / 2.5D tepat di ujung akhir timeline (memperpanjang durasi project secara otomatis). */
  appendMotionClip(sceneId?: string, durSec?: number): MotionClip2D | null {
    const scenes = listMotionScenes();
    const spec = (sceneId ? getMotionScene(sceneId) : scenes[0]) ?? scenes[0];
    if (!spec) return null;
    this.pushUndoSnapshot();
    const p = this.project;
    const f0 = p.duration;
    const df = Math.max(FPS, Math.round((durSec ?? spec.defaultSec) * FPS));
    const clip: MotionClip2D = {
      id: rigmoId('mc'),
      sceneId: spec.id,
      label: spec.label,
      mode: 'full2d',
      f0,
      f1: f0 + df,
      color: spec.color,
    };
    p.cinematography.motionClips = [...this.motionClips, clip].sort((a, b) => a.f0 - b.f0);
    const wasFullWork = p.workArea[1] >= p.duration - 1;
    p.duration = f0 + df;
    if (wasFullWork) p.workArea = [p.workArea[0], p.duration];
    this.selectedItem = { kind: 'motion2d', clipId: clip.id };
    this.seek(f0);
    this.commit(true, true);
    return clip;
  }

  /**
   * Sisipkan klip motion 2D / 2.5D di Playhead.
   * Bila `rippleShift` true dan mode `full2d`, seluruh shot & key sesudah playhead digeser maju sehingga adegan 3D tetap sinkron!
   */
  insertMotionClipAtPlayhead(sceneId?: string, rippleShift = true, modeOverride?: MotionClipMode, durSec?: number): MotionClip2D | null {
    const scenes = listMotionScenes();
    const spec = (sceneId ? getMotionScene(sceneId) : scenes[0]) ?? scenes[0];
    if (!spec) return null;
    this.pushUndoSnapshot();
    const p = this.project;
    const f0 = this.frame;
    const df = Math.max(12, Math.round((durSec ?? spec.defaultSec) * FPS));
    const mode = modeOverride ?? spec.defaultMode;
    if (rippleShift && mode === 'full2d') {
      this.shiftTimelineAfter(f0, df);
    } else if (f0 + df > p.duration) {
      const wasFullWork = p.workArea[1] >= p.duration - 1;
      p.duration = f0 + df;
      if (wasFullWork) p.workArea = [p.workArea[0], p.duration];
    }
    const clip: MotionClip2D = {
      id: rigmoId('mc'),
      sceneId: spec.id,
      label: spec.label,
      mode,
      f0,
      f1: f0 + df,
      color: spec.color,
    };
    p.cinematography.motionClips = [...this.motionClips, clip].sort((a, b) => a.f0 - b.f0);
    this.selectedItem = { kind: 'motion2d', clipId: clip.id };
    this.commit(true, true);
    return clip;
  }

  updateMotionClip(clipId: string, patch: Partial<Omit<MotionClip2D, 'id'>>, recordUndo = false) {
    const p = this.project;
    const list = this.motionClips;
    const c = list.find((x) => x.id === clipId);
    if (!c) return;
    if (recordUndo) this.pushUndoSnapshot();
    Object.assign(c, patch);
    c.f0 = Math.max(0, Math.round(c.f0));
    c.f1 = Math.max(c.f0 + 6, Math.round(c.f1));
    if (patch.sceneId) {
      const sp = getMotionScene(patch.sceneId);
      if (sp && !patch.label) c.label = sp.label;
      if (sp && !patch.color) c.color = sp.color;
    }
    if (c.f1 > p.duration) {
      const wasFullWork = p.workArea[1] >= p.duration - 1;
      p.duration = c.f1;
      if (wasFullWork) p.workArea = [p.workArea[0], p.duration];
    }
    list.sort((a, b) => a.f0 - b.f0);
    this.commit(false);
  }

  deleteMotionClip(clipId: string, rippleClose = false) {
    const p = this.project;
    const c = this.motionClips.find((x) => x.id === clipId);
    if (!c) return;
    this.pushUndoSnapshot();
    const span = c.f1 - c.f0;
    const f0 = c.f0;
    p.cinematography.motionClips = this.motionClips.filter((x) => x.id !== clipId);
    if (rippleClose && c.mode === 'full2d' && span > 0) {
      this.shiftTimelineAfter(f0, -span);
    }
    if (this.selectedItem?.kind === 'motion2d' && this.selectedItem.clipId === clipId) {
      this.selectedItem = null;
    }
    this.commit(true, true);
  }

  /** Preset kilat: sisipkan amplop mulai-puncak-berhenti Camera Shake tepat di Playhead! */
  insertShakePresetAtPlayhead(cameraId: string, kind: 'impact' | 'handheld' | 'tremor' | 'stop') {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    this.pushUndoSnapshot();
    const f = this.frame;
    const dur = this.project.duration;

    const put = (frame: number, shake: number, shakeFreq: number, curve: CurveSpec) => {
      const cf = Math.max(0, Math.min(dur, Math.round(frame)));
      const ex = cam.shakeKeys.find((k) => k.frame === cf);
      if (ex) {
        ex.shake = shake;
        ex.shakeFreq = shakeFreq;
        ex.curve = curve;
        return ex;
      }
      const nk: CamShakeKey = { id: rigmoId('csk'), frame: cf, shake, shakeFreq, curve };
      cam.shakeKeys.push(nk);
      return nk;
    };

    if (kind === 'stop') {
      const k = put(f, 0, 6, makeCurve('hold'));
      this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'shake', keyId: k.id };
    } else if (kind === 'impact') {
      if (f > 0) put(f - 1, 0, 15, makeCurve('linear'));
      const peak = put(f + 1, 0.82, 16, makeCurve('expoOut'));
      put(f + 22, 0, 8, makeCurve('hold'));
      this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'shake', keyId: peak.id };
    } else if (kind === 'handheld') {
      const start = put(f, 0.18, 2.4, makeCurve('linear'));
      put(Math.min(dur, f + 72), 0.18, 2.4, makeCurve('sineOut'));
      this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'shake', keyId: start.id };
    } else if (kind === 'tremor') {
      if (f > 0) put(f - 2, 0, 10, makeCurve('sineIn'));
      const mid = put(f + 10, 0.48, 11, makeCurve('sineInOut'));
      put(f + 42, 0, 7, makeCurve('hold'));
      this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'shake', keyId: mid.id };
    }
    cam.shakeKeys.sort((a, b) => a.frame - b.frame);
    this.commit();
  }

  updateCameraOptics(
    cameraId: string,
    patch: Partial<{ autoFocus: boolean; focusDist: number; aperture: number; motionBlur: number; exposure: number }>,
    opts: { forceKey?: boolean; recordUndo?: boolean } = {}
  ) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    if (!this.beginCamEdit(cam, opts.forceKey === true)) return;
    opts = { ...opts, forceKey: true };
    if (opts.recordUndo) this.pushUndoSnapshot();
    const f = this.frame;
    const cur = this.evalCameraAtCurrentFrame(cameraId);
    const existing = cam.opticsKeys.find((k) => k.frame === f);

    const autoFocus = patch.autoFocus ?? existing?.autoFocus ?? cur.autoFocus;
    const focusDist = Math.max(0.4, Math.min(250, patch.focusDist ?? existing?.focusDist ?? cur.focusDist));
    const aperture = Math.max(0, Math.min(60, patch.aperture ?? existing?.aperture ?? cur.aperture));
    const motionBlur = Math.max(0, Math.min(1, patch.motionBlur ?? existing?.motionBlur ?? cur.motionBlur));
    const exposure = Math.max(-2.5, Math.min(2.5, patch.exposure ?? existing?.exposure ?? cur.exposure));

    cam.autoFocus = autoFocus;
    cam.focusDist = focusDist;
    cam.aperture = aperture;
    cam.motionBlur = motionBlur;
    cam.exposure = exposure;

    if (existing) {
      existing.autoFocus = autoFocus;
      existing.focusDist = focusDist;
      existing.aperture = aperture;
      existing.motionBlur = motionBlur;
      existing.exposure = exposure;
      this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'optics', keyId: existing.id };
    } else if (opts.forceKey || this.autoKey) {
      const nk: CamOpticsKey = {
        id: rigmoId('cok'),
        frame: f,
        autoFocus,
        focusDist,
        aperture,
        motionBlur,
        exposure,
        curve: structuredClone(this.defaultNewKeyCurve),
      };
      cam.opticsKeys.push(nk);
      cam.opticsKeys.sort((a, b) => a.frame - b.frame);
      this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'optics', keyId: nk.id };
    }
    this.commit(false);
  }

  private getChannelArray(cam: RigmoCamera, channel: CamChannel) {
    return camKeysOf(cam, channel);
  }

  hasKeyAtFrame(cameraId: string, channel: CamChannel, frame = this.frame): boolean {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam) return false;
    return this.getChannelArray(cam, channel).some((k) => k.frame === frame);
  }

  /** Tombol berlian `◆` ala Blender/After Effects: pasang atau lepas keyframe pada frame aktif! */
  toggleChannelKeyAtPlayhead(cameraId: string, channel: CamChannel) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    const f = this.frame;
    const arr = this.getChannelArray(cam, channel);
    const existing = arr.find((k) => k.frame === f);
    if (existing) {
      this.deleteChannelKey(cameraId, channel, existing.id);
      return;
    }
    this.pushUndoSnapshot();
    if (channel === 'transform') this.updateCameraTransform(cameraId, {}, { forceKey: true });
    else if (channel === 'lens') this.updateCameraLens(cameraId, {}, { forceKey: true });
    else if (channel === 'shake') this.updateCameraShake(cameraId, {}, { forceKey: true });
    else if (channel === 'track') this.setTrackAt(cameraId, {});
    else if (channel === 'smooth') this.setSmoothAt(cameraId, {});
    else this.updateCameraOptics(cameraId, {}, { forceKey: true });
  }

  /** Shortcut `I` (Insert Keyframe): rekam keyframe Transform + Lens pada kamera terpilih! */
  insertFullKeyframeOnSelected() {
    const cam = this.selectedCamera;
    if (!cam || cam.locked) return;
    this.pushUndoSnapshot();
    this.updateCameraTransform(cam.id, {}, { forceKey: true });
    this.updateCameraLens(cam.id, {}, { forceKey: true });
  }

  /** Ambil semua referensi keyframe milik satu kamera pada frame tertentu lintas semua channel. */
  getCameraKeyRefsAtFrame(cameraId: string, frame: number): KeyRef[] {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam) return [];
    const out: KeyRef[] = [];
    for (const ch of CAM_CHANNELS) {
      for (const k of camKeysOf(cam, ch)) {
        if (k.frame === frame) out.push({ cameraId, channel: ch, keyId: k.id });
      }
    }
    return out;
  }

  selectTimelineItem(item: SelectedTimelineItem) {
    this.selectedItem = item;
    if (item?.kind === 'camKey') {
      this.selectedCameraId = item.cameraId;
      this.selectedKeys = [{ cameraId: item.cameraId, channel: item.channel, keyId: item.keyId }];
    } else if (item?.kind === 'camFrame') {
      this.selectedCameraId = item.cameraId;
      this.selectedKeys = this.getCameraKeyRefsAtFrame(item.cameraId, item.frame);
    } else {
      this.selectedKeys = [];
      if (item?.kind === 'cut') {
        const c = this.cuts.find((x) => x.id === item.cutId);
        if (c) this.selectedCameraId = c.cameraId;
      }
    }
    this.notify();
  }

  /** Tetapkan daftar multi-seleksi keyframe (dipakai Box Select / Shift+Box Select). */
  setSelectedKeys(refs: KeyRef[], additive = false) {
    const map = new Map<string, KeyRef>();
    if (additive) {
      for (const r of this.selectedKeys) map.set(keyRefToken(r), r);
    }
    for (const r of refs) map.set(keyRefToken(r), r);
    this.selectedKeys = [...map.values()];
    if (this.selectedKeys.length > 0) {
      const first = this.selectedKeys[0];
      this.selectedItem = { kind: 'camKey', cameraId: first.cameraId, channel: first.channel, keyId: first.keyId };
      this.selectedCameraId = first.cameraId;
    } else if (this.selectedItem?.kind === 'camKey' || this.selectedItem?.kind === 'camFrame') {
      this.selectedItem = null;
    }
    this.notify();
  }

  /** Toggle satu keyframe di dalam multi-seleksi (Shift+Click pada diamond keyframe). */
  toggleKeySelection(ref: KeyRef) {
    const tok = keyRefToken(ref);
    const exists = this.selectedKeys.some((r) => keyRefToken(r) === tok);
    if (exists) {
      this.setSelectedKeys(this.selectedKeys.filter((r) => keyRefToken(r) !== tok), false);
    } else {
      this.setSelectedKeys([ref], true);
    }
  }

  /** Toggle seluruh keyframe pada satu frame ringkasan kamera (Shift+Click pada diamond ringkasan). */
  toggleSummaryFrameSelection(cameraId: string, frame: number) {
    const refs = this.getCameraKeyRefsAtFrame(cameraId, frame);
    if (refs.length === 0) return;
    const curSet = new Set(this.selectedKeys.map(keyRefToken));
    const allIn = refs.every((r) => curSet.has(keyRefToken(r)));
    if (allIn) {
      const drop = new Set(refs.map(keyRefToken));
      this.setSelectedKeys(this.selectedKeys.filter((r) => !drop.has(keyRefToken(r))), false);
    } else {
      this.setSelectedKeys(refs, true);
    }
  }

  clearSelectedKeys() {
    if (this.selectedKeys.length === 0 && !this.selectedItem) return;
    this.selectedKeys = [];
    if (this.selectedItem?.kind === 'camKey' || this.selectedItem?.kind === 'camFrame') {
      this.selectedItem = null;
    }
    this.notify();
  }

  /**
   * Geser sekelompok keyframe berdasarkan snapshot `origFrame` + delta frame eksak.
   * Menjaga jarak relatif antar keyframe, tidak pernah drift saat melewati key lain, dan aman terhadap batas `[0, duration]`.
   */
  moveKeysFromSnapshot(items: Array<KeyRef & { origFrame: number }>, deltaFrames: number): boolean {
    if (items.length === 0) return false;
    const dur = this.project.duration;
    let minOrig = Infinity;
    let maxOrig = -Infinity;
    for (const it of items) {
      if (it.origFrame < minOrig) minOrig = it.origFrame;
      if (it.origFrame > maxOrig) maxOrig = it.origFrame;
    }
    const df = Math.max(-minOrig, Math.min(dur - maxOrig, Math.round(deltaFrames)));

    // Kumpulkan id key yang sedang ikut digeser per (cameraId|channel) agar tidak dianggap tabrakan dengan sesama grup
    const movingByBucket = new Map<string, Set<string>>();
    const touchedCams = new Set<string>();
    const resolved: Array<{ arr: Array<{ id: string; frame: number }>; key: { id: string; frame: number }; target: number; camId: string }> = [];

    for (const it of items) {
      const cam = this.cameras.find((c) => c.id === it.cameraId);
      if (!cam || cam.locked) continue;
      const arr = this.getChannelArray(cam, it.channel);
      const key = arr.find((k) => k.id === it.keyId);
      if (!key) continue;
      const bKey = `${it.cameraId}|${it.channel}`;
      let s = movingByBucket.get(bKey);
      if (!s) {
        s = new Set();
        movingByBucket.set(bKey, s);
      }
      s.add(it.keyId);
      touchedCams.add(cam.id);
      resolved.push({ arr, key, target: it.origFrame + df, camId: cam.id });
    }
    if (resolved.length === 0) return false;

    // Cek apakah posisi target sudah sama persis (hindari commit tak perlu)
    let anyChange = false;
    for (const r of resolved) {
      if (r.key.frame !== r.target) {
        anyChange = true;
        break;
      }
    }
    if (!anyChange) return false;

    // Pastikan tidak ada key yang menimpa key LAIN (di luar grup seleksi) pada channel yang sama
    for (const r of resolved) {
      const movingIds = movingByBucket.get(`${r.camId}|${items.find((x) => x.keyId === r.key.id && x.cameraId === r.camId)?.channel ?? ''}`);
      if (r.arr.some((k) => k.frame === r.target && !movingIds?.has(k.id))) {
        return false;
      }
    }

    const sortedArrs = new Set<Array<{ id: string; frame: number }>>();
    for (const r of resolved) {
      r.key.frame = r.target;
      sortedArrs.add(r.arr);
    }
    for (const arr of sortedArrs) arr.sort((a, b) => a.frame - b.frame);
    for (const cid of touchedCams) this.camPreview.delete(cid);
    this.commit(false);
    return true;
  }

  /** Hapus seluruh keyframe dalam `selectedKeys` dalam 1 langkah Undo. */
  deleteSelectedKeys() {
    if (this.selectedKeys.length === 0) return;
    const byBucket = new Map<string, { camId: string; channel: CamChannel; ids: Set<string> }>();
    for (const ref of this.selectedKeys) {
      const cam = this.cameras.find((c) => c.id === ref.cameraId);
      if (!cam || cam.locked) continue;
      const bk = `${ref.cameraId}|${ref.channel}`;
      let entry = byBucket.get(bk);
      if (!entry) {
        entry = { camId: ref.cameraId, channel: ref.channel, ids: new Set() };
        byBucket.set(bk, entry);
      }
      entry.ids.add(ref.keyId);
    }
    if (byBucket.size === 0) return;
    this.pushUndoSnapshot();
    for (const { camId, channel, ids } of byBucket.values()) {
      const cam = this.cameras.find((c) => c.id === camId);
      if (!cam) continue;
      const arr = camKeysOf(cam, channel);
      for (let i = arr.length - 1; i >= 0; i--) {
        if (ids.has(arr[i].id)) arr.splice(i, 1);
      }
      this.camPreview.delete(camId);
    }
    this.selectedKeys = [];
    this.selectedItem = null;
    this.commit();
  }

  moveChannelKey(cameraId: string, channel: CamChannel, keyId: string, toFrame: number) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    const arr = this.getChannelArray(cam, channel);
    const key = arr.find((k) => k.id === keyId);
    if (!key) return;
    const f = Math.max(0, Math.min(this.project.duration, Math.round(toFrame)));
    if (arr.some((k) => k.id !== keyId && k.frame === f)) return;
    key.frame = f;
    arr.sort((a, b) => a.frame - b.frame);
    this.commit(false);
  }

  /** Geser seluruh keyframe di semua 4 channel milik kamera yang berada di `fromFrame` sekaligus (Summary Row Drag!). */
  moveSummaryKeysAtFrame(cameraId: string, fromFrame: number, toFrame: number) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    const f = Math.max(0, Math.min(this.project.duration, Math.round(toFrame)));
    if (f === fromFrame) return;
    const channels: CamChannel[] = CAM_CHANNELS;
    for (const ch of channels) {
      const arr = this.getChannelArray(cam, ch);
      if (arr.some((k) => k.frame === f)) return;
    }
    for (const ch of channels) {
      const arr = this.getChannelArray(cam, ch);
      const k = arr.find((x) => x.frame === fromFrame);
      if (k) {
        k.frame = f;
        arr.sort((a, b) => a.frame - b.frame);
      }
    }
    this.commit(false);
  }

  deleteChannelKey(cameraId: string, channel: CamChannel, keyId: string) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    this.pushUndoSnapshot();
    const arr = camKeysOf(cam, channel);
    const at = arr.findIndex((k) => k.id === keyId);
    if (at >= 0) arr.splice(at, 1);

    this.selectedKeys = this.selectedKeys.filter((r) => !(r.cameraId === cameraId && r.channel === channel && r.keyId === keyId));
    if (this.selectedItem?.kind === 'camKey' && this.selectedItem.keyId === keyId) {
      this.selectedItem = null;
    }
    this.commit();
  }

  /** Hapus SEMUA key kamera (transform/lens/shake/optics) di satu frame — diamond baris ringkasan. */
  deleteCameraKeysAtFrame(cameraId: string, frame: number) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    this.pushUndoSnapshot();
    const removedIds = new Set<string>();
    for (const ch of CAM_CHANNELS) {
      const arr = camKeysOf(cam, ch);
      for (let i = arr.length - 1; i >= 0; i--) {
        if (arr[i].frame === frame) {
          removedIds.add(arr[i].id);
          arr.splice(i, 1);
        }
      }
    }
    this.selectedKeys = this.selectedKeys.filter((r) => !(r.cameraId === cameraId && removedIds.has(r.keyId)));
    this.selectedItem = null;
    this.camPreview.delete(cam.id);
    this.commit();
  }

  deleteSelectedTimelineItem() {
    if (this.selectedKeys.length > 0) {
      this.deleteSelectedKeys();
      return;
    }
    if (!this.selectedItem) return;
    if (this.selectedItem.kind === 'cut') this.deleteCut(this.selectedItem.cutId);
    else if (this.selectedItem.kind === 'warp') this.deleteTimeWarp(this.selectedItem.warpId);
    else if (this.selectedItem.kind === 'motion2d') this.deleteMotionClip(this.selectedItem.clipId, true);
    else if (this.selectedItem.kind === 'camFrame') this.deleteCameraKeysAtFrame(this.selectedItem.cameraId, this.selectedItem.frame);
    else this.deleteChannelKey(this.selectedItem.cameraId, this.selectedItem.channel, this.selectedItem.keyId);
  }

  /* ═══════════════════════ 6. KURVA TRANSISI & CUSTOM BEZIER PRESETS ═══════════════════════ */

  getSelectedKeyCurve(): CurveSpec {
    const sel = this.selectedItem;
    if (sel?.kind === 'camKey') {
      const cam = this.cameras.find((c) => c.id === sel.cameraId);
      if (cam) {
        const arr = this.getChannelArray(cam, sel.channel);
        const k = arr.find((x) => x.id === sel.keyId);
        if (k) return k.curve;
      }
    }
    return this.defaultNewKeyCurve;
  }

  updateSelectedOrDefaultCurve(curve: CurveSpec, recordUndo = false) {
    if (recordUndo) this.pushUndoSnapshot();
    const cloned = structuredClone(curve);
    this.defaultNewKeyCurve = cloned;
    const sel = this.selectedItem;
    if (sel?.kind === 'camKey') {
      const cam = this.cameras.find((c) => c.id === sel.cameraId);
      if (cam && !cam.locked) {
        const arr = this.getChannelArray(cam, sel.channel);
        const k = arr.find((x) => x.id === sel.keyId);
        if (k) k.curve = structuredClone(cloned);
      }
    }
    this.commit(false);
  }

  saveCustomCurvePreset(name: string, bezier: BezierTuple): CustomCurvePreset {
    this.pushUndoSnapshot();
    const p: CustomCurvePreset = {
      id: rigmoId('crv'),
      name: name.trim() || `Custom Curve ${this.file.customCurvePresets.length + 1}`,
      bezier: [...bezier] as BezierTuple,
    };
    this.file.customCurvePresets.push(p);
    this.updateSelectedOrDefaultCurve({ preset: 'custom', bezier: [...bezier] as BezierTuple, customId: p.id });
    this.commit();
    return p;
  }

  deleteCustomCurvePreset(id: string) {
    this.pushUndoSnapshot();
    this.file.customCurvePresets = this.file.customCurvePresets.filter((c) => c.id !== id);
    this.commit();
  }

  /** Rentang frame Shot aktif tempat playhead berada `[startFrame, endFrame]`. */
  getActiveShotRange(): { cut: CamCut; startFrame: number; endFrame: number } {
    const sp = this.activeShotSpan();
    if (!sp) return { cut: this.cuts[0], startFrame: 0, endFrame: Math.max(1, this.project.duration - 1) };
    return { cut: sp.cut, startFrame: sp.start, endFrame: sp.last };
  }

  /**
   * Shot aktif di playhead: shot terakhir yang mulai di atau sebelum playhead (di celah tanpa kamera = shot yang baru
   * selesai). `last` = frame TERAKHIR yang masih menampilkan shot itu, memakai batas `end` shot bila diisi
   * (shot bisa selesai sebelum shot berikutnya mulai), bukan sekadar awal shot berikutnya.
   */
  activeShotSpan(): { i: number; cut: CamCut; start: number; last: number } | null {
    const cuts = [...this.cuts].sort((a, b) => a.frame - b.frame);
    if (!cuts.length) return null;
    let i = 0;
    for (let k = 0; k < cuts.length; k++) if (cuts[k].frame <= this.exactFrame + 1e-4) i = k;
    const start = cuts[i].frame;
    const last = Math.max(start, cutEndFrame(cuts, i, this.project.duration) - 1);
    return { i, cut: cuts[i], start, last };
  }

  /**
   * Reset keyframe SHOT AKTIF: semua key kamera shot itu (transform/lens/shake/optics) di rentang shot dihapus,
   * disisakan SATU key transform di frame awal shot = pose kamera saat itu (lens/optics/shake: nilai yang berlaku
   * di awal shot, kalau kanalnya punya key). Key di luar rentang shot tidak disentuh. Bisa di-undo.
   */
  resetShotKeys() {
    const { cut, startFrame, endFrame } = this.getActiveShotRange();
    if (!cut) return;
    const cam = this.cameras.find((c) => c.id === cut.cameraId);
    if (!cam || cam.locked || this.playing) return;
    this.pushUndoSnapshot();
    this.camPreview.delete(cam.id);
    const p = evaluateSingleCamera(cam, startFrame, this.project.cinematography.aspect, this.actorLocator, 0);
    // Key milik kamera ini setelah akhir shot (mis. key tepat di frame cut berikutnya) tetap memengaruhi interpolasi
    // shot ini → ikut dihapus, sampai cut berikutnya yang MEMAKAI kamera yang sama (key shot itu tidak disentuh).
    const nextSameCam = this.cuts
      .filter((c) => c.cameraId === cam.id && c.frame > startFrame)
      .reduce((m, c) => Math.min(m, c.frame), Infinity);
    const upTo = Math.max(endFrame, nextSameCam - 1);
    const inShot = (f: number) => f >= startFrame && f <= upTo;
    const lastAtStart = <K extends { frame: number }>(arr: K[]): K | undefined => {
      const s = [...arr].sort((a, b) => a.frame - b.frame);
      return [...s].reverse().find((k) => k.frame <= startFrame) ?? s.find((k) => inShot(k.frame));
    };
    const resetCh = <K extends { id: string; frame: number }>(arr: K[], pre: string): K[] => {
      if (!arr.some((k) => inShot(k.frame))) return arr;
      const src = lastAtStart(arr);
      const kept = arr.filter((k) => !inShot(k.frame));
      if (src) kept.push({ ...structuredClone(src), id: rigmoId(pre), frame: startFrame });
      return kept.sort((a, b) => a.frame - b.frame);
    };
    cam.lensKeys = resetCh(cam.lensKeys, 'clk');
    cam.shakeKeys = resetCh(cam.shakeKeys, 'csk');
    cam.opticsKeys = resetCh(cam.opticsKeys, 'cok');
    if (cam.trackKeys) cam.trackKeys = resetCh(cam.trackKeys, 'ctr');
    if (cam.smoothKeys) cam.smoothKeys = resetCh(cam.smoothKeys, 'csm');
    cam.transformKeys = cam.transformKeys.filter((k) => !inShot(k.frame));
    cam.transformKeys.push({
      id: rigmoId('ctk'),
      frame: startFrame,
      eye: [...p.rawEye] as V3,
      aimMode: p.aimMode,
      target: p.aimMode === 'point' ? ([...p.rawTarget] as V3) : ([...p.targetOffset] as V3),
      followOffset: [...p.followOffset] as V3,
      followLocal: p.followLocal,
      actorId: p.actorId,
      actorBone: p.actorBone,
      aimYawOffset: p.aimYawOffset,
      aimPitchOffset: p.aimPitchOffset,
      smoothness: p.smoothness,
      rot: [...p.rot] as V3,
      curve: makeCurve('cubicInOut'),
    });
    cam.transformKeys.sort((a, b) => a.frame - b.frame);
    this.selectedItem = null;
    this.seek(startFrame);
    this.commit();
  }

  /** Buat pasangan keyframe Awal (First Position) & Akhir (End Position) pada rentang Shot aktif! */
  ensureShotStartEndKeys(cameraId = this.selectedCamera.id) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    const { startFrame, endFrame } = this.getActiveShotRange();
    this.pushUndoSnapshot();

    const pStart = evaluateSingleCamera(cam, startFrame, this.project.cinematography.aspect, this.actorLocator, 0);
    const pEnd = evaluateSingleCamera(cam, endFrame, this.project.cinematography.aspect, this.actorLocator, 0);

    if (!cam.transformKeys.some((k) => k.frame === startFrame)) {
      cam.transformKeys.push({
        id: rigmoId('ctk'),
        frame: startFrame,
        eye: [...pStart.rawEye] as V3,
        aimMode: pStart.aimMode,
        target: pStart.aimMode === 'point' ? ([...pStart.rawTarget] as V3) : ([...pStart.targetOffset] as V3),
        followOffset: [...pStart.followOffset] as V3,
        followLocal: pStart.followLocal,
        actorId: pStart.actorId,
        actorBone: pStart.actorBone,
        aimYawOffset: pStart.aimYawOffset,
        aimPitchOffset: pStart.aimPitchOffset,
        smoothness: pStart.smoothness,
        rot: [...pStart.rot] as V3,
        curve: makeCurve('cubicInOut'),
      });
    } else {
      const k0 = cam.transformKeys.find((k) => k.frame === startFrame)!;
      if (k0.curve.preset === 'hold') k0.curve = makeCurve('cubicInOut');
    }

    if (endFrame > startFrame && !cam.transformKeys.some((k) => k.frame === endFrame)) {
      cam.transformKeys.push({
        id: rigmoId('ctk'),
        frame: endFrame,
        eye: [...pEnd.rawEye] as V3,
        aimMode: pEnd.aimMode,
        target: pEnd.aimMode === 'point' ? ([...pEnd.rawTarget] as V3) : ([...pEnd.targetOffset] as V3),
        followOffset: [...pEnd.followOffset] as V3,
        followLocal: pEnd.followLocal,
        actorId: pEnd.actorId,
        actorBone: pEnd.actorBone,
        aimYawOffset: pEnd.aimYawOffset,
        aimPitchOffset: pEnd.aimPitchOffset,
        smoothness: pEnd.smoothness,
        rot: [...pEnd.rot] as V3,
        curve: makeCurve('hold'),
      });
    }
    cam.transformKeys.sort((a, b) => a.frame - b.frame);
    this.commit();
  }

  /** Split Shot di Playhead + otomatis duplikat kamera bila diminta agar bebas mengatur sudut baru! */
  splitShotAtPlayhead(createNewCamera = true) {
    const f = this.frame;
    if (f <= 0 || f >= this.project.duration) return;
    this.pushUndoSnapshot();
    let targetCamId = this.activeCameraAtPlayhead.id;
    if (createNewCamera) {
      const src = this.activeCameraAtPlayhead;
      const pose = this.evalCameraAtCurrentFrame(src.id);
      const n = this.cameras.length + 1;
      const nc = createDefaultCamera(
        rigmoId('cam'),
        `Camera.${String(n).padStart(2, '0')}`,
        CAM_PALETTE[(n - 1) % CAM_PALETTE.length],
        pose.rawEye,
        pose.rawTarget,
        Math.round(pose.focal)
      );
      nc.roll = pose.roll;
      nc.aperture = pose.aperture;
      nc.focusDist = pose.focusDist;
      nc.autoFocus = pose.autoFocus;
      nc.smoothness = pose.smoothness;
      this.cameras.push(nc);
      targetCamId = nc.id;
    }
    this.bindCutAtFrame(f, targetCamId, `Shot @ ${f}f`);
  }

  copySelectedKey(): boolean {
    const sel = this.selectedItem;
    if (sel?.kind !== 'camKey') return false;
    const cam = this.cameras.find((c) => c.id === sel.cameraId);
    if (!cam) return false;
    const arr = this.getChannelArray(cam, sel.channel);
    const k = arr.find((x) => x.id === sel.keyId);
    if (!k) return false;
    this.copiedKeyClipboard = { channel: sel.channel, payload: JSON.stringify(k) };
    return true;
  }

  pasteKeyAtPlayhead(targetCameraId = this.selectedCamera.id): boolean {
    if (!this.copiedKeyClipboard) return false;
    const cam = this.cameras.find((c) => c.id === targetCameraId);
    if (!cam || cam.locked) return false;
    this.pushUndoSnapshot();
    const ch = this.copiedKeyClipboard.channel;
    const f = this.frame;
    const cloned = JSON.parse(this.copiedKeyClipboard.payload);
    cloned.id = rigmoId('cpk');
    cloned.frame = f;
    {
      const arr = camKeysOf(cam, ch);
      for (let i = arr.length - 1; i >= 0; i--) if (arr[i].frame === f) arr.splice(i, 1);
      arr.push(cloned);
      arr.sort((a, b) => a.frame - b.frame);
    }
    this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: ch, keyId: cloned.id };
    this.commit();
    return true;
  }

  /** Loncat ke keyframe / cut sebelum atau sesudah playhead (`J` / `K` ala After Effects). */
  /* ───────── Eyedropper objek / mesh (Track-Follow & Focus) ───────── */
  /** Mode eyedropper aktif: klik objek/mesh di viewport mengisi target kamera ini. */
  pickMode: { purpose: 'track' | 'follow' | 'focus'; cameraId: string } | null = null;
  /** Nama tampilan "Aktor › Bagian" untuk target mesh — dipasang oleh stage. */
  partLabeler: ((actorId: string, part: string) => string) | null = null;

  setPickMode(m: { purpose: 'track' | 'follow' | 'focus'; cameraId: string } | null) {
    this.pickMode = m;
    this.notify();
  }

  /** Label objek target: nama aktor/kuda, plus bagian mesh bila `part:`. */
  targetLabel(actorId: string | null, bone?: string | null): string {
    if (!actorId) return '-';
    if (actorId.startsWith('world:')) {
      const part = bone && bone.startsWith('part:') ? bone.slice(5) : '';
      return this.partLabeler?.(actorId, part) ?? actorId.slice(6).replace(/_/g, ' ');
    }
    const p = this.project;
    const name = p.aiStage.actors.find((a) => a.id === actorId)?.name ?? (p.aiStage.horses ?? []).find((h) => h.id === actorId)?.name ?? actorId;
    if (bone && bone.startsWith('part:')) return `${name} › ${this.partLabeler?.(actorId, bone.slice(5)) ?? bone.slice(5)}`;
    if (bone === 'head') return `${name} › Kepala`;
    if (bone === 'chest') return `${name} › Dada`;
    if (bone === 'pelvis') return `${name} › Pinggul`;
    return name;
  }

  /**
   * Ganti OBJEK TARGET Track/Follow untuk seluruh key kamera ini. Pada Follow, offset tiap key dikoreksi agar posisi
   * kamera di frame key itu tidak melompat (kamera lalu ikut gerak objek/mesh baru, mis. tangan).
   */
  /* ───────── Tracking & Smoothness: track keyframe SENDIRI (terpisah dari key kamera) ───────── */

  /**
   * Kamera lama (mode Track To / Follow tersimpan di key kamera) → pindahkan ke track Tracking & Smoothness sekali,
   * tanpa mengubah hasil gambar di frame key: key kamera jadi posisi/arah bebas (pose yang sama), mode → key Tracking.
   */
  private migrateLegacyTracking(cam: RigmoCamera) {
    if (cam.trackKeys?.length || cam.smoothKeys?.length) return;
    const src: CamTransformKey[] | RigmoCamera[] = cam.transformKeys.length ? cam.transformKeys : [cam];
    const legacy = (src as Array<{ aimMode: CameraAimMode }>).some((k) => k.aimMode === 'lookActor' || k.aimMode === 'followActor');
    if (!legacy) return;
    const aspect = this.project.cinematography.aspect;
    const frames = cam.transformKeys.length ? cam.transformKeys.map((k) => k.frame) : [this.frame];
    // pose sebelum konversi (tanpa peredaman: cutStart = frame itu sendiri)
    const poses = frames.map((f) => evaluateSingleCamera(cam, f, aspect, this.actorLocator, f));
    const list = src as Array<CamTransformKey | RigmoCamera>;
    cam.trackKeys = list.map((k, i) => ({
      id: rigmoId('ctr'),
      frame: frames[i],
      aim: k.aimMode === 'lookActor' || (k.aimMode === 'followActor' && k.followTrack !== false) ? 1 : 0,
      follow: k.aimMode === 'followActor' ? 1 : 0,
      actorId: k.actorId ?? cam.actorId,
      actorBone: k.actorBone ?? cam.actorBone,
      followOffset: [...k.followOffset] as V3,
      followLocal: k.followLocal,
      aimYawOffset: k.aimYawOffset ?? 0,
      aimPitchOffset: k.aimPitchOffset ?? 0,
      curve: structuredClone('curve' in k && k.curve ? k.curve : makeCurve('cubicInOut')),
    }));
    // peredaman lama → key Smoothness (lama: posisi hanya diredam saat Follow; bidik turunan `smoothness` bila kosong)
    const derivTrack = (sm: number) => Math.pow(Math.min(0.999, Math.pow(Math.max(0, Math.min(0.95, sm)), 0.65) * 0.65), 1 / 0.32);
    const smooth = list.map((k, i) => ({
      id: rigmoId('csm'),
      frame: frames[i],
      position: k.aimMode === 'followActor' ? k.smoothness : 0,
      track: k.aimMode === 'lookActor' || k.aimMode === 'followActor' ? (k.trackSmoothness !== undefined && k.trackSmoothness >= 0 ? k.trackSmoothness : derivTrack(k.smoothness)) : 0,
      curve: makeCurve('linear'),
    }));
    if (smooth.some((k) => k.position > 0.01 || k.track > 0.01)) cam.smoothKeys = smooth;
    list.forEach((k, i) => {
      if (k.aimMode !== 'lookActor' && k.aimMode !== 'followActor') return;
      k.aimMode = 'point';
      k.eye = [...poses[i].rawEye] as V3;
      k.target = [...poses[i].rawTarget] as V3;
      k.followTrack = undefined;
    });
    if (cam.transformKeys.length && (cam.aimMode === 'lookActor' || cam.aimMode === 'followActor')) cam.aimMode = 'point';
  }

  /** Nilai Tracking efektif di playhead (kamera lama: diturunkan dari mode di key kamera). */
  evalTrackState(cameraId: string, frame = this.exactFrame): TrackState {
    const cam = this.cameras.find((c) => c.id === cameraId) ?? this.selectedCamera;
    const st = evalTrackStateAt(cam, frame);
    if (st) return st;
    const p = this.evalCameraAt(cam.id, frame);
    return {
      aim: p.aimMode === 'lookActor' || (p.aimMode === 'followActor' && p.followTrack) ? 1 : 0,
      follow: p.aimMode === 'followActor' ? 1 : 0,
      actorId: p.actorId,
      actorBone: p.actorBone,
      followActorId: p.actorId,
      followActorBone: p.actorBone,
      followOffset: [...p.followOffset] as V3,
      followLocal: p.followLocal,
      aimYawOffset: p.aimYawOffset,
      aimPitchOffset: p.aimPitchOffset,
    };
  }

  /** Nilai Smoothness efektif di playhead (kamera lama: dari key kamera). */
  evalSmoothState(cameraId: string, frame = this.exactFrame): { position: number; track: number } {
    const cam = this.cameras.find((c) => c.id === cameraId) ?? this.selectedCamera;
    if (cam.smoothKeys?.length || cam.trackKeys?.length) return evalSmoothAt(cam, frame);
    const p = this.evalCameraAt(cam.id, frame);
    return { position: p.smoothness, track: p.trackSmoothness < 0 ? 0 : p.trackSmoothness };
  }

  /** Pose BEBAS dari key kamera saja (tanpa Tracking/peredaman) — dasar untuk memutar arah bebas di viewport. */
  evalFreeTransform(cameraId: string, frame = this.exactFrame): { eye: V3; target: V3 } {
    const cam = this.cameras.find((c) => c.id === cameraId) ?? this.selectedCamera;
    const r = evalRawTransformAt(cam, frame, this.actorLocator);
    return { eye: r.eye, target: r.target };
  }

  /** Kamera memakai track Tracking/Smoothness baru. */
  usesTrackKeys(cameraId: string): boolean {
    const cam = this.cameras.find((c) => c.id === cameraId);
    return !!(cam?.trackKeys?.length || cam?.smoothKeys?.length);
  }

  /**
   * Ubah Tracking di PLAYHEAD = buat / perbarui SATU key Tracking di frame ini (key lain & key kamera tidak disentuh).
   * Menyalakan Follow / ganti objek saat Follow → offset dihitung agar kamera tetap di tempatnya (tanpa lompatan).
   */
  setTrackAt(cameraId: string, patch: Partial<Omit<CamTrackKey, 'id' | 'frame' | 'curve' | 'chCurves'>>, recordUndo = true) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked || this.playing) return;
    if (recordUndo) this.pushUndoSnapshot();
    const f = this.frame;
    const eyeBefore = this.evalCameraAt(cam.id, f).rawEye;
    const cur = this.evalTrackState(cam.id, f);
    this.migrateLegacyTracking(cam);
    const ks = (cam.trackKeys ??= []);
    let k = ks.find((x) => x.frame === f);
    if (!k) {
      k = {
        id: rigmoId('ctr'),
        frame: f,
        aim: cur.aim,
        follow: cur.follow,
        actorId: cur.actorId,
        actorBone: cur.actorBone,
        followActorId: cur.followActorId,
        followActorBone: cur.followActorBone,
        followOffset: [...cur.followOffset] as V3,
        followLocal: cur.followLocal,
        aimYawOffset: cur.aimYawOffset,
        aimPitchOffset: cur.aimPitchOffset,
        curve: makeCurve('cubicInOut'),
      };
      ks.push(k);
      ks.sort((a, b) => a.frame - b.frame);
    }
    // Kompatibilitas key lama: bila objek Track To diubah sebelum Follow pernah dipisah, bekukan target Follow lama agar tidak ikut berpindah
    if (
      k.followActorId === undefined &&
      (patch.actorId !== undefined || patch.actorBone !== undefined) &&
      patch.followActorId === undefined &&
      patch.followActorBone === undefined
    ) {
      k.followActorId = k.actorId;
      k.followActorBone = k.actorBone;
    }
    const prevFollow = resolveFollowTarget(k);
    const prevFollowOn = k.follow > 0.001;
    const prevFollowLocal = k.followLocal;
    Object.assign(k, patch);
    if (patch.followOffset) k.followOffset = [...patch.followOffset] as V3;
    const nextFollow = resolveFollowTarget(k);
    const keepEye =
      !patch.followOffset &&
      k.follow > 0.001 &&
      !!nextFollow.actorId &&
      (!prevFollowOn ||
        nextFollow.actorId !== prevFollow.actorId ||
        nextFollow.actorBone !== prevFollow.actorBone ||
        k.followLocal !== prevFollowLocal);
    if (keepEye && nextFollow.actorId) {
      const base = trackFollowEye(
        { actorId: nextFollow.actorId, actorBone: nextFollow.actorBone, followOffset: [0, 0, 0], followLocal: false },
        f,
        this.actorLocator
      );
      if (base && base.every(Number.isFinite)) {
        let dx = eyeBefore[0] - base[0];
        const dy = eyeBefore[1] - base[1];
        let dz = eyeBefore[2] - base[2];
        if (k.followLocal) {
          const h = this.actorLocator?.(nextFollow.actorId, f)?.headingRad ?? 0;
          const c = Math.cos(h);
          const sn = Math.sin(h);
          [dx, dz] = [dx * c - dz * sn, dx * sn + dz * c];
        }
        if (Number.isFinite(dx) && Number.isFinite(dy) && Number.isFinite(dz)) {
          k.followOffset = [+dx.toFixed(3), +dy.toFixed(3), +dz.toFixed(3)];
        }
      }
    }
    k.aim = Math.max(0, Math.min(1, k.aim));
    k.follow = Math.max(0, Math.min(1, k.follow));
    this.camPreview.delete(cam.id);
    this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'track', keyId: k.id };
    this.commit();
  }

  /** Ubah Smoothness di PLAYHEAD = buat / perbarui SATU key Smoothness di frame ini. */
  setSmoothAt(cameraId: string, patch: Partial<{ position: number; track: number }>, recordUndo = true) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked || this.playing) return;
    if (recordUndo) this.pushUndoSnapshot();
    const f = this.frame;
    const cur = this.evalSmoothState(cam.id, f);
    this.migrateLegacyTracking(cam);
    const ks = (cam.smoothKeys ??= []);
    let k = ks.find((x) => x.frame === f);
    if (!k) {
      k = { id: rigmoId('csm'), frame: f, position: cur.position, track: cur.track, curve: makeCurve('linear') };
      ks.push(k);
      ks.sort((a, b) => a.frame - b.frame);
    }
    if (patch.position !== undefined) k.position = Math.max(0, Math.min(0.92, patch.position));
    if (patch.track !== undefined) k.track = Math.max(0, Math.min(0.92, patch.track));
    this.camPreview.delete(cam.id);
    this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: 'smooth', keyId: k.id };
    this.commit();
  }

  /** Eyedropper Track To (rotasi kamera): ganti objek bidik di key Tracking playhead tanpa mengubah target Follow Position. */
  setTrackTarget(cameraId: string, actorId: string, bone: ActorTargetBone) {
    const st = this.evalTrackState(cameraId, this.frame);
    this.setTrackAt(cameraId, { actorId, actorBone: bone, ...(st.aim < 0.5 ? { aim: 1 } : {}) });
  }

  /** Eyedropper Follow Position: ganti objek posisi kamera di key Tracking playhead tanpa mengubah target Track To. */
  setFollowTarget(cameraId: string, actorId: string, bone: ActorTargetBone) {
    const st = this.evalTrackState(cameraId, this.frame);
    this.setTrackAt(cameraId, { followActorId: actorId, followActorBone: bone, ...(st.follow < 0.5 ? { follow: 1 } : {}) });
  }

  /**
   * Menu Follow Object: dua toggle independen di key Tracking PLAYHEAD.
   * Follow Position → posisi kamera ikut `followActorId`; Track To → arah kamera membidik `actorId`.
   */
  setFollowToggles(cameraId: string, pos: boolean, track: boolean) {
    const st = this.evalTrackState(cameraId, this.frame);
    this.setTrackAt(cameraId, { follow: pos ? 1 : 0, aim: track ? 1 : 0 });
    if (pos && !st.followActorId && (!track || st.actorId)) this.setPickMode({ purpose: 'follow', cameraId });
    else if (track && !st.actorId) this.setPickMode({ purpose: 'track', cameraId });
  }

  /** Objek fokus Auto-Focus (`null` = titik bidik, `__smart__`, `aktor`, `aktor|part:…`) — mengikuti aturan REC/pratinjau. */
  setFocusObject(cameraId: string, obj: string | null) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    if (!this.beginCamEdit(cam, false)) return;
    this.pushUndoSnapshot();
    cam.focusObject = obj;
    if (obj) {
      cam.autoFocus = true;
      for (const k of cam.opticsKeys) k.autoFocus = true;
    }
    this.commit(false);
  }

  /** Loncat ke frame AWAL (−1) atau AKHIR (+1) shot aktif di playhead. */
  jumpShotEdge(dir: -1 | 1) {
    const sp = this.activeShotSpan();
    if (sp) this.seek(dir < 0 ? sp.start : sp.last);
  }

  /**
   * Terbang menyalakan Lock Camera to View; saat Terbang dimatikan lock dikembalikan ke keadaan sebelum Terbang
   * (dulu lock dibiarkan nyala, jadi orbit/geser viewport diam-diam menggeser kamera shot).
   */
  setSpectatorPositioning(v: boolean) {
    if (v === this.spectatorPositioning) return this.notify();
    this.spectatorPositioning = v;
    if (v) {
      this.lockBeforeFly = this.lockCameraToView;
      if (this.viewMode !== 'viewfinder') this.setViewMode('viewfinder', false);
      if (!this.lockCameraToView) this.setLockCameraToView(true);
    } else if (!this.lockBeforeFly && this.lockCameraToView) {
      this.setLockCameraToView(false);
    }
    this.notify();
  }

  /** Atur kecepatan gerak Spectator tanpa Shift & dengan Shift (m/s) lalu simpan ke localStorage. */
  setSpectatorSpeed(normal?: number, shift?: number) {
    if (normal !== undefined && Number.isFinite(normal)) {
      this.spectatorSpeed = +Math.max(0.5, Math.min(250, normal)).toFixed(1);
    }
    if (shift !== undefined && Number.isFinite(shift)) {
      this.spectatorShiftSpeed = +Math.max(1, Math.min(600, shift)).toFixed(1);
    }
    try {
      localStorage.setItem(
        'rigmo.spectatorSpeed.v1',
        JSON.stringify({ normal: this.spectatorSpeed, shift: this.spectatorShiftSpeed })
      );
    } catch {}
    this.notify();
  }

  /** Loncat ke keyframe sebelumnya/berikutnya milik kamera SHOT AKTIF, hanya di dalam rentang shot itu. */
  jumpKeyInActiveShot(dir: -1 | 1) {
    const sp = this.activeShotSpan();
    if (!sp) return;
    const cur = this.frame;
    const cam = this.cameras.find((c) => c.id === sp.cut.cameraId);
    if (!cam) return;
    const pts = new Set<number>();
    for (const arr of allCamKeyLists(cam)) for (const k of arr) if (k.frame >= sp.start && k.frame <= sp.last) pts.add(k.frame);
    const sorted = [...pts].sort((a, b) => a - b);
    const to = dir > 0 ? sorted.find((f) => f > cur) : [...sorted].reverse().find((f) => f < cur);
    if (to !== undefined) this.seek(to);
  }

  stepToAdjacentKey(dir: -1 | 1) {
    const cam = this.selectedCamera;
    const pts = new Set<number>([0, this.project.duration]);
    for (const c of this.cuts) pts.add(c.frame);
    if (cam) {
      for (const arr of allCamKeyLists(cam)) arr.forEach((k) => pts.add(k.frame));
    }
    const sorted = [...pts].sort((a, b) => a - b);
    const cur = this.frame;
    if (dir > 0) {
      const next = sorted.find((f) => f > cur);
      if (next !== undefined) this.seek(next);
    } else {
      const prev = [...sorted].reverse().find((f) => f < cur);
      if (prev !== undefined) this.seek(prev);
    }
  }
}
