/**
 * rigmoSession.ts — State Manager Utama untuk Rigmo Max (`.rigmo` Map Pack, Project List,
 *                   Multi-Channel Camera Keyframing, Custom Bezier Presets, Undo/Redo, & Autosave).
 */
import type { AspectKey } from '../sim/engine';
import type { Projection } from '../sim/cameraRig';
import type { SceneTheme } from '../sim/world';
import type { CameraGizmoMode } from './cameraEntity';
import { activeCutAt, evaluateSingleCamera, type ActorLocator } from './cameraEval';
import {
  BUILTIN_PACKS,
  CAM_PALETTE,
  createDefaultCamera,
  makeCurve,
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
  type CamTransformKey,
  type CameraAimMode,
  type CompositionGuide,
  type CurveSpec,
  type CustomCurvePreset,
  type RigmoCamera,
  type RigmoFile,
  type RigmoProject,
} from './rigmoFormat';
import { FPS, type V3 } from './scene';

const STORAGE_KEY = 'rigmo.max.pack.v6';
const SESSION_UI_STORAGE_KEY = 'rigmo.max.sessionUi.v4';
const MAX_HISTORY = 50;

export type StudioModeId = 'animate' | 'playtest' | 'jointlab' | 'horselab';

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
  | { kind: 'cut'; cutId: string }
  | null;

export class RigmoSession {
  file: RigmoFile;
  /** Mode studio: `animate` = Kamera/Timeline; `playtest` = sandbox fisika WASD + Kuda RDR2; `jointlab` = Pose Lab; `horselab` = Model Kuda 3D */
  studioMode: StudioModeId = 'playtest';
  /** Mode pandang viewport ala Blender: `free` (Work Camera + Entitas Kamera 3D) vs `viewfinder` (Numpad 0) */
  viewMode: 'free' | 'viewfinder' = 'viewfinder';
  lockCameraToView = false;
  showPiP = true;
  showOverlays = true;
  gizmoMode: CameraGizmoMode = 'moveEye';
  autoKey = true;
  timelineCurveView = false;
  muted = false;

  exactFrame = 0;
  playing = false;
  /** Bila true, saat memutar film multi-scene sampai ujung scene otomatis lanjut mulus ke scene berikutnya (Full Film 21+ Menit!). */
  autoAdvanceScenes = true;
  selectedCameraId: string | null = null;
  selectedItem: SelectedTimelineItem = null;
  defaultNewKeyCurve: CurveSpec = makeCurve('cubicInOut');

  /** Diisi oleh RigmoStage agar perubahan mode bidik (`lookActor` / `followActor`) bisa membaca posisi aktor. */
  actorLocator?: ActorLocator;
  onMapReloadNeeded?: (file: RigmoFile) => void;
  /** Dipanggil tepat saat keluar dari `viewfinder` -> `free` agar Spectator ditaruh persis di posisi kamera aktif! */
  onExitViewfinderToFree?: (stepBack: boolean) => void;
  private copiedKeyClipboard: { channel: CamChannel; payload: string } | null = null;

  private listeners = new Set<() => void>();
  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private playPrevNow = 0;
  private saveTimer: number | null = null;

  constructor() {
    this.file = this.loadInitialFile();
    const proj = this.project;
    this.selectedCameraId = proj.cinematography.cameras[0]?.id ?? null;
    this.loadSessionUi();
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this.flushFileSave();
        this.saveSessionUi();
      });
    }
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
      if (typeof ui.lockCameraToView === 'boolean') this.lockCameraToView = ui.lockCameraToView;
      if (typeof ui.showPiP === 'boolean') this.showPiP = ui.showPiP;
      if (typeof ui.showOverlays === 'boolean') this.showOverlays = ui.showOverlays;
      if (ui.gizmoMode === 'select' || ui.gizmoMode === 'moveEye' || ui.gizmoMode === 'moveTarget') {
        this.gizmoMode = ui.gizmoMode;
      }
      if (typeof ui.autoKey === 'boolean') this.autoKey = ui.autoKey;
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

  flushFileSave() {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, serializeRigmoFile(this.file));
      }
    } catch {
      // Kuota penuh — abaikan dengan aman
    }
  }

  private loadInitialFile(): RigmoFile {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = parseRigmoJson(saved);
        // Paket lama "NO. 9 TO NOWHERE" sudah dihapus: ganti dengan paket Wild West autentik.
        if (parsed.map.id !== 'no9_film') return parsed;
      }
    } catch {
      // Gunakan paket bawaan bila penyimpanan lokal kosong / korup
    }
    return BUILTIN_PACKS[0].build();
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
      this.cameras[0]
    );
  }

  get activeCameraAtPlayhead(): RigmoCamera {
    const cut = activeCutAt(this.cuts, this.exactFrame);
    return this.cameras.find((c) => c.id === cut?.cameraId) ?? this.cameras[0];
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
    this.listeners.forEach((fn) => fn());
  }

  private scheduleSave() {
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      try {
        localStorage.setItem(STORAGE_KEY, serializeRigmoFile(this.file));
      } catch {
        // Kuota penuh — abaikan dengan aman
      }
    }, 220);
  }

  /** Simpan snapshot sebelum mutasi besar (atau awal drag) untuk Undo/Redo. */
  pushUndoSnapshot() {
    const snap = JSON.stringify(this.file);
    if (this.undoStack[this.undoStack.length - 1] !== snap) {
      this.undoStack.push(snap);
      if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
      this.redoStack.length = 0;
    }
  }

  private commit(recordHistory = true, immediate = false) {
    if (immediate) this.flushFileSave();
    else if (recordHistory) this.scheduleSave();
    else this.scheduleSave();
    this.saveSessionUi();
    this.notify();
  }

  undo() {
    if (!this.undoStack.length) return;
    const prevMapId = this.file.map.id;
    this.redoStack.push(JSON.stringify(this.file));
    this.file = JSON.parse(this.undoStack.pop()!) as RigmoFile;
    this.ensureValidSelection();
    if (this.file.map.id !== prevMapId) this.onMapReloadNeeded?.(this.file);
    this.commit(false);
  }

  redo() {
    if (!this.redoStack.length) return;
    const prevMapId = this.file.map.id;
    this.undoStack.push(JSON.stringify(this.file));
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
    const [inF, outF] = this.project.workArea;
    this.exactFrame = Math.max(0, Math.min(this.project.duration, this.exactFrame));
    if (inF >= outF) this.project.workArea = [0, this.project.duration];
  }

  /* ═══════════════════════ 1. FILE `.rigmo` & MAP PACKS ═══════════════════════ */

  loadBuiltinPack(packId: (typeof BUILTIN_PACKS)[number]['id']) {
    const found = BUILTIN_PACKS.find((b) => b.id === packId);
    if (!found) return;
    this.pushUndoSnapshot();
    this.pause();
    this.file = found.build();
    this.exactFrame = 0;
    this.selectedItem = null;
    this.ensureValidSelection();
    this.onMapReloadNeeded?.(this.file);
    this.commit(true, true);
  }

  importRigmoText(jsonText: string) {
    const parsed = parseRigmoJson(jsonText);
    this.pushUndoSnapshot();
    this.pause();
    this.file = parsed;
    this.exactFrame = 0;
    this.selectedItem = null;
    this.ensureValidSelection();
    this.onMapReloadNeeded?.(this.file);
    this.commit(true, true);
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

  setMapFlags(patch: { hazards?: boolean; arenaNpcs?: boolean; title?: string }) {
    this.pushUndoSnapshot();
    if (patch.hazards !== undefined) this.file.map.hazards = patch.hazards;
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
      title: title?.trim() || `SC0${idx} — Scene Baru`,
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

  updateProjectMeta(projectId: string, patch: { title?: string; summary?: string; duration?: number; aspect?: AspectKey; passepartout?: number; guides?: CompositionGuide }) {
    const p = this.file.projects.find((x) => x.id === projectId);
    if (!p) return;
    this.pushUndoSnapshot();
    if (patch.title !== undefined) p.title = patch.title;
    if (patch.summary !== undefined) p.summary = patch.summary;
    if (patch.duration !== undefined) {
      const d = Math.max(FPS, Math.min(FPS * 300, Math.round(patch.duration)));
      const wasFull = p.workArea[1] >= p.duration;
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

  togglePlay() {
    if (this.playing) this.pause();
    else this.play();
  }

  seek(frame: number) {
    this.playing = false;
    this.exactFrame = Math.max(0, Math.min(this.project.duration, Math.round(frame)));
    this.saveSessionUi();
    this.notify();
  }

  tick(now: number) {
    if (!this.playing) return;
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

  setStudioMode(mode: StudioModeId) {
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
  bindCutAtFrame(frame: number, cameraId: string, label?: string) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam) return;
    this.pushUndoSnapshot();
    const f = Math.max(0, Math.min(this.project.duration, Math.round(frame)));
    const existing = this.cuts.find((c) => c.frame === f);
    if (existing) {
      existing.cameraId = cameraId;
      if (label !== undefined) existing.label = label;
      this.selectedItem = { kind: 'cut', cutId: existing.id };
    } else {
      const cut: CamCut = {
        id: rigmoId('cut'),
        frame: f,
        cameraId,
        label: label ?? cam.name,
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
    // Cut pertama di frame 0 tetap mengawal awal scene kecuali ada cut lain di frame 0
    if (idx === 0 && this.cuts.length === 1) return;
    if (recordUndo) this.pushUndoSnapshot();
    const f = idx === 0 ? 0 : Math.max(1, Math.min(this.project.duration - 1, Math.round(toFrame)));
    if (this.cuts.some((c) => c.id !== cutId && c.frame === f)) return;
    this.cuts[idx].frame = f;
    this.cuts.sort((a, b) => a.frame - b.frame);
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
    if (this.cuts.length <= 1) return;
    this.pushUndoSnapshot();
    const idx = this.cuts.findIndex((c) => c.id === cutId);
    if (idx < 0) return;
    this.cuts.splice(idx, 1);
    if (this.cuts[0].frame > 0) this.cuts[0].frame = 0;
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
    }>,
    opts: { forceKey?: boolean; recordUndo?: boolean } = {}
  ) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    if (opts.recordUndo) this.pushUndoSnapshot();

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

    // Saat mengganti mode constraint (`point <-> lookActor <-> followActor`), sinkronkan keyframe yang ada pada kamera ini
    // agar keyframe ujung shot lama tidak menarik kamera kembali ke koordinat `point` lama!
    if (switchedMode && cam.transformKeys.length > 0) {
      for (const k of cam.transformKeys) {
        k.aimMode = aimMode;
        k.actorId = actorId;
        k.actorBone = actorBone;
        k.followLocal = followLocal;
        if (aimMode !== 'point') {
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
    if (opts.recordUndo) this.pushUndoSnapshot();
    const f = this.frame;
    const cur = this.evalCameraAtCurrentFrame(cameraId);
    const existing = cam.lensKeys.find((k) => k.frame === f);

    const focal = Math.max(12, Math.min(240, patch.focal ?? existing?.focal ?? cur.focal));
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
    if (channel === 'transform') return cam.transformKeys;
    if (channel === 'lens') return cam.lensKeys;
    if (channel === 'shake') return cam.shakeKeys;
    return cam.opticsKeys;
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

  selectTimelineItem(item: SelectedTimelineItem) {
    this.selectedItem = item;
    if (item?.kind === 'camKey') this.selectedCameraId = item.cameraId;
    else if (item?.kind === 'cut') {
      const c = this.cuts.find((x) => x.id === item.cutId);
      if (c) this.selectedCameraId = c.cameraId;
    }
    this.notify();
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
    const channels: CamChannel[] = ['transform', 'lens', 'shake', 'optics'];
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
    if (channel === 'transform') cam.transformKeys = cam.transformKeys.filter((k) => k.id !== keyId);
    else if (channel === 'lens') cam.lensKeys = cam.lensKeys.filter((k) => k.id !== keyId);
    else if (channel === 'shake') cam.shakeKeys = cam.shakeKeys.filter((k) => k.id !== keyId);
    else cam.opticsKeys = cam.opticsKeys.filter((k) => k.id !== keyId);

    if (this.selectedItem?.kind === 'camKey' && this.selectedItem.keyId === keyId) {
      this.selectedItem = null;
    }
    this.commit();
  }

  deleteSelectedTimelineItem() {
    if (!this.selectedItem) return;
    if (this.selectedItem.kind === 'cut') this.deleteCut(this.selectedItem.cutId);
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
    const cuts = this.cuts;
    let idx = 0;
    for (let i = 0; i < cuts.length; i++) {
      if (cuts[i].frame <= this.exactFrame + 1e-4) idx = i;
      else break;
    }
    const cut = cuts[idx] ?? cuts[0];
    const startFrame = cut?.frame ?? 0;
    const endFrame = Math.max(startFrame + 1, (cuts[idx + 1]?.frame ?? this.project.duration) - 1);
    return { cut, startFrame, endFrame };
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
    if (ch === 'transform') {
      cam.transformKeys = cam.transformKeys.filter((k) => k.frame !== f);
      cam.transformKeys.push(cloned);
      cam.transformKeys.sort((a, b) => a.frame - b.frame);
    } else if (ch === 'lens') {
      cam.lensKeys = cam.lensKeys.filter((k) => k.frame !== f);
      cam.lensKeys.push(cloned);
      cam.lensKeys.sort((a, b) => a.frame - b.frame);
    } else if (ch === 'shake') {
      cam.shakeKeys = cam.shakeKeys.filter((k) => k.frame !== f);
      cam.shakeKeys.push(cloned);
      cam.shakeKeys.sort((a, b) => a.frame - b.frame);
    } else {
      cam.opticsKeys = cam.opticsKeys.filter((k) => k.frame !== f);
      cam.opticsKeys.push(cloned);
      cam.opticsKeys.sort((a, b) => a.frame - b.frame);
    }
    this.selectedItem = { kind: 'camKey', cameraId: cam.id, channel: ch, keyId: cloned.id };
    this.commit();
    return true;
  }

  duplicateSelectedKey(offsetFrames = 12) {
    if (!this.copySelectedKey()) return;
    const sel = this.selectedItem;
    if (sel?.kind !== 'camKey') return;
    const cam = this.cameras.find((c) => c.id === sel.cameraId);
    if (!cam) return;
    const arr = this.getChannelArray(cam, sel.channel);
    const orig = arr.find((x) => x.id === sel.keyId);
    if (!orig) return;
    this.seek(Math.min(this.project.duration, orig.frame + offsetFrames));
    this.pasteKeyAtPlayhead(cam.id);
  }

  /** Loncat ke keyframe / cut sebelum atau sesudah playhead (`J` / `K` ala After Effects). */
  stepToAdjacentKey(dir: -1 | 1) {
    const cam = this.selectedCamera;
    const pts = new Set<number>([0, this.project.duration]);
    for (const c of this.cuts) pts.add(c.frame);
    if (cam) {
      cam.transformKeys.forEach((k) => pts.add(k.frame));
      cam.lensKeys.forEach((k) => pts.add(k.frame));
      cam.shakeKeys.forEach((k) => pts.add(k.frame));
      cam.opticsKeys.forEach((k) => pts.add(k.frame));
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
