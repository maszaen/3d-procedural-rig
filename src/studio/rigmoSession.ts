/**
 * rigmoSession.ts — State Manager Utama untuk Rigmo Max (`.rigmo` Map Pack, Project List,
 *                   Multi-Channel Camera Keyframing, Custom Bezier Presets, Undo/Redo, & Autosave).
 */
import type { AspectKey } from '../sim/engine';
import type { Projection } from '../sim/cameraRig';
import type { SceneTheme } from '../sim/world';
import type { CameraGizmoMode } from './cameraEntity';
import { activeCutAt, evaluateSingleCamera, noCameraFallback, rotOfDir, type ActorLocator } from './cameraEval';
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
import { FPS, type V3 } from './scene';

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
  return JSON.stringify(rest);
}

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
  | { kind: 'warp'; warpId: string }
  | { kind: 'motion2d'; clipId: string }
  | null;

export class RigmoSession {
  file: RigmoFile;
  /** Mode studio: `animate` = Kamera/Timeline; `playtest` = sandbox fisika WASD + Kuda RDR2; `jointlab` = Pose Lab; `horselab` = Model Kuda 3D */
  studioMode: StudioModeId = 'playtest';
  /** Mode pandang viewport ala Blender: `free` (Work Camera + Entitas Kamera 3D) vs `viewfinder` (Numpad 0) */
  viewMode: 'free' | 'viewfinder' = 'viewfinder';
  /** Frame terakhir hasil simulasi yang sudah ter-cache bersambung dari 0 (diisi stage; −1 = kosong). */
  simCachedUpTo = -1;
  lockCameraToView = false;
  showPiP = true;
  showOverlays = true;
  gizmoMode: CameraGizmoMode = 'moveEye';
  /** RECORD: OFF (default) = perubahan kamera hanya pratinjau; ON = tiap perubahan tercatat di playhead. */
  autoKey = false;
  /** Spectator Positioning: W/A/S/D/Q/E (+Shift) menggerakkan kamera shot aktif di viewfinder (tidak saat play). */
  spectatorPositioning = false;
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

  private listeners = new Set<() => void>();
  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private playPrevNow = 0;
  private saveTimer: number | null = null;

  constructor() {
    this.file = this.loadInitialFile();
    if (typeof window !== 'undefined') void this.syncCineFromRepo();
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

  flushFileSave() {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.detectCineEdits();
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
        // Paket Wild West dibangun dari kode (scene film = sumber kebenaran di src/studio/ww_ep01): selalu muat versi
        // terbaru agar simpanan lokal lama (mis. hanya "Scene 01" kosong) tidak menutupi scene episode.
        const pack = BUILTIN_PACKS.find((b) => b.id === parsed.map.id);
        if (pack) {
          const fresh = pack.build();
          if (fresh.projects.some((p) => p.id === parsed.activeProjectId)) fresh.activeProjectId = parsed.activeProjectId;
          // koreografi dari kode, KAMERA/CUT/SLOW-MO milik user (bila sudah diedit) dipertahankan
          this.applyCineOverrides(fresh, parsed);
          return fresh;
        }
        // Paket lama "NO. 9 TO NOWHERE" sudah dihapus: ganti dengan paket Wild West autentik.
        if (parsed.map.id !== 'no9_film') return parsed;
      }
    } catch {
      // Gunakan paket bawaan bila penyimpanan lokal kosong / korup
    }
    const first = BUILTIN_PACKS[0].build();
    this.applyCineOverrides(first);
    return first;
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
      this.cineBaseline.set(p.id, cineSig(p));
    }
  }

  /** Muat override dari file proyek (async, setelah start) — bila lebih baru dari yang sedang terbuka, terapkan. */
  private async syncCineFromRepo() {
    try {
      const res = await fetch('/__rigmo_cine');
      if (!res.ok) return;
      this.cineRepo = (await res.json()) as typeof this.cineRepo;
    } catch {
      return; // build produksi / tanpa dev server
    }
    const pack = BUILTIN_PACKS.find((b) => b.id === this.file.map.id);
    if (!pack) return;
    const newer = this.file.projects.some((p) => {
      const r = this.cineRepo[p.id]?.cinematography;
      return !!r?.userEdited && (!p.cinematography.userEdited || (r.savedAt ?? '') > (p.cinematography.savedAt ?? ''));
    });
    if (!newer) return;
    const fresh = pack.build();
    fresh.activeProjectId = this.file.activeProjectId;
    this.applyCineOverrides(fresh, this.file);
    this.file = fresh;
    this.ensureValidSelection();
    this.flushFileSave();
    this.notify();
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
      this.postCine(p);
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
    const pack = BUILTIN_PACKS.find((b) => b.id === this.file.map.id);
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
    this.applyCineOverrides(this.file);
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
    const list = (
      channel === 'transform' ? cam.transformKeys : channel === 'lens' ? cam.lensKeys : channel === 'shake' ? cam.shakeKeys : cam.opticsKeys
    ) as Array<{ id: string; frame: number; curve: CurveSpec; chCurves?: Partial<Record<string, CurveSpec>> }>;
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
      for (const list of [cam.transformKeys, cam.lensKeys, cam.shakeKeys, cam.opticsKeys] as Array<Array<{ frame: number }>>) {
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
    else if (this.selectedItem.kind === 'warp') this.deleteTimeWarp(this.selectedItem.warpId);
    else if (this.selectedItem.kind === 'motion2d') this.deleteMotionClip(this.selectedItem.clipId, true);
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
  /* ───────── Eyedropper objek / mesh (Track-Follow & Focus) ───────── */
  /** Mode eyedropper aktif: klik objek/mesh di viewport mengisi target kamera ini. */
  pickMode: { purpose: 'track' | 'focus'; cameraId: string } | null = null;
  /** Nama tampilan "Aktor › Bagian" untuk target mesh — dipasang oleh stage. */
  partLabeler: ((actorId: string, part: string) => string) | null = null;

  setPickMode(m: { purpose: 'track' | 'focus'; cameraId: string } | null) {
    this.pickMode = m;
    this.notify();
  }

  /** Label objek target: nama aktor/kuda, plus bagian mesh bila `part:`. */
  targetLabel(actorId: string | null, bone?: string | null): string {
    if (!actorId) return '—';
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
  setTrackTarget(cameraId: string, actorId: string, bone: ActorTargetBone) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    if (!this.beginCamEdit(cam, false)) return;
    this.pushUndoSnapshot();
    const keys = cam.transformKeys;
    const frames = keys.length ? keys.map((k) => k.frame) : [this.frame];
    const before = frames.map((f) => this.evalCameraAt(cameraId, f).rawEye);
    for (const k of keys) {
      k.actorId = actorId;
      k.actorBone = bone;
    }
    cam.actorId = actorId;
    cam.actorBone = bone;
    const fixKey = (o: { followOffset: V3; followLocal: boolean; aimMode: CameraAimMode }, f: number, i: number) => {
      if (o.aimMode !== 'followActor') return;
      const after = this.evalCameraAt(cameraId, f).rawEye;
      let dx = before[i][0] - after[0];
      const dy = before[i][1] - after[1];
      let dz = before[i][2] - after[2];
      if (o.followLocal) {
        const h = this.actorLocator?.(actorId, f)?.headingRad ?? 0;
        const c = Math.cos(h);
        const sn = Math.sin(h);
        [dx, dz] = [dx * c - dz * sn, dx * sn + dz * c];
      }
      o.followOffset = [+(o.followOffset[0] + dx).toFixed(3), +(o.followOffset[1] + dy).toFixed(3), +(o.followOffset[2] + dz).toFixed(3)];
    };
    if (keys.length) keys.forEach((k, i) => fixKey(k, k.frame, i));
    else fixKey(cam, this.frame, 0);
    this.commit(false);
  }

  /**
   * Menu Follow Object: dua toggle. Follow Position ON → kamera ikut posisi objek; Track To ON → selalu membidik objek.
   * ON+ON = Follow Rig penuh, ON+OFF = ikut posisi dengan arah pandang tetap, OFF+ON = Track To (kamera diam),
   * OFF+OFF = bidik bebas. Arah pandang tiap key dipertahankan saat Track To dimatikan (tanpa lompatan).
   */
  setFollowToggles(cameraId: string, pos: boolean, track: boolean) {
    const cam = this.cameras.find((c) => c.id === cameraId);
    if (!cam || cam.locked) return;
    if (!this.beginCamEdit(cam, false)) return;
    this.pushUndoSnapshot();
    const cur = this.evalCameraAtCurrentFrame(cameraId);
    const lookVec = (f: number): V3 => {
      const p = this.evalCameraAt(cameraId, f);
      return [+(p.rawTarget[0] - p.rawEye[0]).toFixed(4), +(p.rawTarget[1] - p.rawEye[1]).toFixed(4), +(p.rawTarget[2] - p.rawEye[2]).toFixed(4)];
    };
    const before = new Map<number, V3>(cam.transformKeys.map((k) => [k.frame, lookVec(k.frame)]));
    const curVec = lookVec(this.frame);
    const free: CameraAimMode = cur.aimMode === 'rotation' ? 'rotation' : 'point';
    const mode: CameraAimMode = pos ? 'followActor' : track ? 'lookActor' : free;
    if (mode !== cur.aimMode) this.updateCameraTransform(cameraId, { aimMode: mode });
    if (mode === 'followActor') {
      const apply = (o: { followTrack?: boolean; target: V3 }, vec: V3) => {
        const was = o.followTrack !== false;
        o.followTrack = track;
        if (!track) o.target = [...vec] as V3;
        else if (!was) o.target = [0, 0, 0];
      };
      for (const k of cam.transformKeys) apply(k, before.get(k.frame) ?? curVec);
      apply(cam, curVec);
    }
    this.commit(false);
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
    const cuts = [...this.cuts].sort((a, b) => a.frame - b.frame);
    const cur = this.frame;
    let ci = 0;
    for (let i = 0; i < cuts.length; i++) if (cuts[i].frame <= cur) ci = i;
    if (!cuts[ci]) return;
    const end = ci + 1 < cuts.length ? cuts[ci + 1].frame - 1 : this.project.duration;
    this.seek(dir < 0 ? cuts[ci].frame : end);
  }

  setSpectatorPositioning(v: boolean) {
    this.spectatorPositioning = v;
    if (v) {
      if (this.viewMode !== 'viewfinder') this.setViewMode('viewfinder', false);
      if (!this.lockCameraToView) this.setLockCameraToView(true);
    }
    this.notify();
  }

  /** Loncat ke keyframe sebelumnya/berikutnya milik kamera SHOT AKTIF, hanya di dalam rentang shot itu. */
  jumpKeyInActiveShot(dir: -1 | 1) {
    const cuts = [...this.cuts].sort((a, b) => a.frame - b.frame);
    const cur = this.frame;
    let ci = 0;
    for (let i = 0; i < cuts.length; i++) if (cuts[i].frame <= cur) ci = i;
    const cut = cuts[ci];
    if (!cut) return;
    const end = ci + 1 < cuts.length ? cuts[ci + 1].frame - 1 : this.project.duration;
    const cam = this.cameras.find((c) => c.id === cut.cameraId);
    if (!cam) return;
    const pts = new Set<number>();
    for (const arr of [cam.transformKeys, cam.lensKeys, cam.shakeKeys, cam.opticsKeys]) for (const k of arr) if (k.frame >= cut.frame && k.frame <= end) pts.add(k.frame);
    const sorted = [...pts].sort((a, b) => a - b);
    const to = dir > 0 ? sorted.find((f) => f > cur) : [...sorted].reverse().find((f) => f < cur);
    if (to !== undefined) this.seek(to);
  }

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
