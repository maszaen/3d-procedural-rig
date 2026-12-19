/**
 * App.tsx — Rigmo Max (Blender 4.2 Window Manager × After Effects Camera Timeline)
 *
 * Struktur Lengkap Blender 4.2:
 *   • Topbar (`26px`, `#181818`): Menu Dropdown (`File`, `Edit`, `View`, `Add`), Workspace Tabs (`Cinematography`,
 *     `Layout`, `Graph Curves`, `Playtest`), dan Data-Block Selector (`Map` & `Scene`)
 *   • 3D Viewport: Header (`#282828`) + 4 Viewport Shading Spheres + Overlays + Top-Right Interactive 3D XYZ Axis Gizmo
 *     + Tombol Navigasi Bulat (`Pan`, `Camera View 0`, `Projection 5`, `PiP`) + Left `T` Toolbar
 *   • Resizable Right Column: Blender Outliner + 6-Tab Semantic Properties Editor
 *   • Resizable Bottom Editor: Dope Sheet / Graph Editor
 *   • Bottom Status Bar (`22px`, `#1D1D1D`): Petunjuk Mouse/Shortcut Kontekstual & Info Statistik Scene
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ASPECTS, Engine, pipSize, type CameraPresetId } from './sim/engine';
import { BUILTIN_PACKS, serializeRigmoFile } from './studio/rigmoFormat';
import { RigmoSession } from './studio/rigmoSession';
import { RigmoStage } from './studio/rigmoStage';
import { linesAt } from './studio/scene';
import {
  IconBlenderLogo,
  IconCamera,
  IconCursor,
  IconDuplicate,
  IconGridOrtho,
  IconMove,
  IconOverlays,
  IconPiP,
  IconPlus,
  IconScene,
  IconShadingMaterial,
  IconShadingRendered,
  IconShadingSolid,
  IconShadingWire,
  IconTarget,
  IconView3D,
} from './studio/ui/BlenderIcons';
import { SupplyJumpHint } from './studio/ui/SupplyJumpHint';
import { CameraTimeline } from './studio/ui/CameraTimeline';
import { BlenderScrub } from './studio/ui/BlenderWidgets';
import { HorseLabInspector } from './studio/horseLab/HorseLabInspector';
import type { HorseLabStore } from './studio/horseLab/horseLabStage3D';
import { JointLabInspector } from './studio/jointLab/JointLabInspector';
import { JointLabTimeline } from './studio/jointLab/JointLabTimeline';
import type { JointLabStore } from './studio/jointLab/jointLabCases';
import { PlaytestInspector } from './studio/ui/PlaytestInspector';
import { PlaytestInputLogOverlay } from './studio/ui/PlaytestInputLogOverlay';
import { TakeRecorderOverlay } from './studio/ui/TakeRecorderOverlay';
import { SceneRecOverlay } from './studio/ui/SceneRecOverlay';
import { MountAnomalyOverlay } from './studio/ui/MountAnomalyOverlay';
import { mountAnomalyLog } from './sim/mountAnomalyDetector';
import { RightInspector, type InspectorTab } from './studio/ui/RightInspector';
import { ViewportAxisGizmo } from './studio/ui/ViewportAxisGizmo';

declare global {
  interface Window {
    rigmo?: {
      session: RigmoSession;
      stage: RigmoStage;
      engine: Engine;
      exportJson: () => string;
      importJson: (raw: string) => void;
    };
    jointLab?: {
      store: JointLabStore;
    };
    horseLab?: {
      store: HorseLabStore;
    };
  }
}

type WorkspaceId = 'cinema' | 'layout' | 'curves' | 'playtest' | 'jointlab' | 'horselab';
type TopMenuId = 'file' | 'edit' | 'window' | 'workspace' | 'vpView' | 'vpAdd' | 'ptCam' | 'jlCam' | 'hlCam' | 'specSpeed' | null;
type ShadingSphereId = 'wire' | 'solid' | 'material' | 'rendered';

const APP_UI_STORAGE_KEY = 'rigmo.max.appUi.v3';

interface PersistedAppUi {
  workspace?: WorkspaceId;
  rightOpen?: boolean;
  rightWidth?: number;
  toolShelfOpen?: boolean;
  inspectorTab?: InspectorTab;
  timelineMode?: 'dopesheet' | 'graph';
  timelineHeight?: number;
  portraitVpWidth?: number;
  postFxFree?: boolean;
  shadingSphere?: ShadingSphereId;
}

function loadAppUi(): PersistedAppUi {
  try {
    const raw = localStorage.getItem(APP_UI_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PersistedAppUi) : {};
  } catch {
    return {};
  }
}

/** Loader viewport: tampil selama peta dibangun bertahap (label tahap + bar), membaca `engine.mapLoad` sendiri. */
function MapLoadOverlay({ engine }: { engine: Engine | null }) {
  const [st, setSt] = useState({ active: true, label: 'Menyiapkan', progress: 0 });
  useEffect(() => {
    if (!engine) return;
    const id = window.setInterval(() => {
      const m = engine.mapLoad;
      setSt((p) => (p.active === m.active && p.label === m.label && p.progress === m.progress ? p : { ...m }));
      if (!m.active) window.clearInterval(id);
    }, 100);
    return () => window.clearInterval(id);
  }, [engine]);
  if (!engine || !st.active) return null;
  const pct = Math.round(st.progress * 100);
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#151515]">
      <div className="w-[320px] max-w-[80%]">
        <div className="mb-2 flex items-baseline justify-between text-[12px] text-[#D9D9D9]">
          <span className="font-semibold">Memuat peta</span>
          <span className="font-mono tabular-nums text-[#9E9E9E]">{pct}%</span>
        </div>
        <div className="h-[6px] w-full overflow-hidden rounded-full bg-[#2A2A2A]">
          <div className="h-full rounded-full bg-[#4772B3] transition-[width] duration-150" style={{ width: `${Math.max(3, pct)}%` }} />
        </div>
        <div className="mt-2 truncate text-[11px] text-[#858585]">{st.label}…</div>
      </div>
    </div>
  );
}

/** Angka FPS status bar: memperbarui DOM-nya sendiri tiap 250 ms (tidak memicu render ulang App). */
function FpsLabel({ engine }: { engine: Engine | null }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!engine) return;
    const id = window.setInterval(() => {
      if (ref.current) ref.current.textContent = `${Math.round(engine.getTelemetry().fps)} FPS`;
    }, 250);
    return () => window.clearInterval(id);
  }, [engine]);
  return <span ref={ref}>-- FPS</span>;
}

export function App() {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const fileOpenRef = useRef<HTMLInputElement | null>(null);

  const studioRef = useRef<{
    engine: Engine;
    session: RigmoSession;
    stage: RigmoStage;
  } | null>(null);
  const [studio, setStudio] = useState<{
    engine: Engine;
    session: RigmoSession;
    stage: RigmoStage;
  } | null>(null);

  const [initUi] = useState<PersistedAppUi>(() => loadAppUi());
  const [workspace, setWorkspace] = useState<WorkspaceId>(() => initUi.workspace ?? 'playtest');
  const [openMenu, setOpenMenu] = useState<TopMenuId>(null);
  const [rightOpen, setRightOpen] = useState<boolean>(() => initUi.rightOpen ?? true);
  const [rightWidth, setRightWidth] = useState<number>(() => initUi.rightWidth ?? 338);
  const [toolShelfOpen, setToolShelfOpen] = useState<boolean>(() => initUi.toolShelfOpen ?? true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>(() => initUi.inspectorTab ?? 'rig');
  const [timelineMode, setTimelineMode] = useState<'dopesheet' | 'graph'>(() => initUi.timelineMode ?? 'dopesheet');
  const [timelineHeight, setTimelineHeight] = useState<number>(() => initUi.timelineHeight ?? 300);
  // Layout portrait (video tegak): lebar kolom viewport kiri; timeline mengisi tengah
  const [portraitVpWidth, setPortraitVpWidth] = useState<number>(
    () => initUi.portraitVpWidth ?? Math.round(((window.innerHeight - 110) * 9) / 16) + 24
  );
  const [winW, setWinW] = useState<number>(() => window.innerWidth);
  useEffect(() => {
    const on = () => setWinW(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const [postFxFree, setPostFxFree] = useState<boolean>(() => initUi.postFxFree ?? false);
  const [shadingSphere, setShadingSphere] = useState<ShadingSphereId>(() => initUi.shadingSphere ?? 'material');
  const [playtestHud, setPlaytestHud] = useState<{
    mouseLook: boolean;
    follow: boolean;
    preset: CameraPresetId;
    actorMode: 'human' | 'horse';
    rideState: string;
    supplyJump: import('./sim/saddleTransfer').TransferPrompt | null;
    canMount: boolean;
    horseDist: number;
    horseGait: string;
    horsePaceProgress: number;
    vehicle: import('./sim/vehicles/vehicleManager').VehicleHud | null;
    vehicleNear: string | null;
    riderState: string;
    horseLocked: boolean;
    train: { driving: boolean; near: boolean; mode: string; speedKmh: number; throttle: number; brake: number; nextStop: string | null; nextStopM: number | null; notice: string } | null;
  }>({
    mouseLook: false,
    follow: true,
    preset: 'tps',
    actorMode: 'human',
    rideState: 'unmounted',
    supplyJump: null,
    canMount: false,
    horseDist: 2.0,
    horseGait: 'idle',
    horsePaceProgress: 0,
    vehicle: null,
    vehicleNear: null,
    riderState: 'none',
    horseLocked: false,
    train: null,
  });
  const [vpSize, setVpSize] = useState({ w: 1280, h: 720 });

  // Dropdown <select> melepas fokus setelah dipilih: kalau tidak, tombol huruf (WASD dll.) memicu "ketik untuk memilih"
  // di dropdown itu (mis. W → "Wild West") sehingga peta/scene berganti diam-diam.
  useEffect(() => {
    const onChange = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (t && t.tagName === 'SELECT') (t as HTMLSelectElement).blur();
    };
    document.addEventListener('change', onChange, true);
    return () => document.removeEventListener('change', onChange, true);
  }, []);

  useEffect(() => {
    if (!openMenu) return;
    const close = () => setOpenMenu(null);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [openMenu]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const engine = new Engine(el, { deferMap: true });
    const session = new RigmoSession();
    // Sinkronkan workspace tersimpan dengan studioMode session agar refresh tetap konsisten 100%
    const savedUi = loadAppUi();
    if (session.project.id.startsWith('last_bloom_') && new URLSearchParams(window.location.search).get('film') === 'last_bloom') {
      session.setStudioMode('animate');
      session.viewMode = 'viewfinder';
      setWorkspace('cinema');
    } else if (savedUi.workspace === 'playtest' && session.studioMode !== 'playtest') {
      session.setStudioMode('playtest');
    } else if (savedUi.workspace === 'jointlab' && session.studioMode !== 'jointlab') {
      session.setStudioMode('jointlab');
    } else if (savedUi.workspace === 'horselab' && session.studioMode !== 'horselab') {
      session.setStudioMode('horselab');
    } else if (!savedUi.workspace && session.studioMode === 'horselab') {
      setWorkspace('horselab');
    } else if (!savedUi.workspace && session.studioMode === 'playtest') {
      setWorkspace('playtest');
    } else if (!savedUi.workspace && session.studioMode === 'jointlab') {
      setWorkspace('jointlab');
    }
    const stage = new RigmoStage(engine, session);
    const initShade = savedUi.shadingSphere ?? 'material';
    stage.viewportShading = initShade;
    engine.viewportShading = initShade;
    stage.previewPostFxInFree = stage.viewportShading === 'rendered';

    window.rigmo = {
      session,
      stage,
      engine,
      exportJson: () => serializeRigmoFile(session.file),
      importJson: (raw: string) => session.importRigmoText(raw),
    };
    window.jointLab = {
      store: stage.jointLabStore,
    };
    window.horseLab = {
      store: stage.horseLabStore,
    };
    (window as unknown as { rigmoAnomalyLog?: typeof mountAnomalyLog }).rigmoAnomalyLog = mountAnomalyLog;

    const inst = { engine, session, stage };
    studioRef.current = inst;
    setStudio(inst);

    const ro = new ResizeObserver(() => {
      setVpSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 });
      engine.layout();
    });
    ro.observe(el);
    setVpSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 });

    // HUD hanya di-set bila nilainya berubah: objek baru tiap 120 ms membuat SELURUH App dirender ulang terus
    let lastHud = '';
    const syncHud = () => {
      const tel = engine.getTelemetry();
      const s = engine.getSettings();
      // angka FPS di status bar digambar oleh <FpsLabel> sendiri (tanpa merender ulang App)
      if (session.studioMode !== 'playtest' && !stage.recLive) return;
      const hud = {
        mouseLook: tel.mouseLookActive,
        follow: s.follow,
        preset: s.cameraPreset,
        actorMode: tel.playtestMode,
        rideState: tel.rideState,
        supplyJump: tel.supplyJump,
        canMount: tel.canMountHorse,
        horseDist: tel.horseDistance,
        horseGait: tel.horseGait,
        horsePaceProgress: tel.horsePaceProgress,
        vehicle: tel.vehicle
          ? { ...tel.vehicle, speedKmh: Math.round(tel.vehicle.speedKmh), rpm: Math.round(tel.vehicle.rpm / 50) * 50, payloadT: Math.round(tel.vehicle.payloadT * 10) / 10 }
          : null,
        vehicleNear: tel.vehicleNear,
        riderState: tel.riderState,
        horseLocked: engine.horseLocked,
        train: tel.train
          ? {
              ...tel.train,
              speedKmh: Math.round(tel.train.speedKmh),
              throttle: Math.round(tel.train.throttle * 20) / 20,
              brake: Math.round(tel.train.brake * 20) / 20,
              nextStopM: tel.train.nextStopM === null ? null : Math.round(tel.train.nextStopM / 10) * 10,
            }
          : null,
      };
      const key = JSON.stringify(hud);
      if (key === lastHud) return;
      lastHud = key;
      setPlaytestHud(hud);
    };

    const fpsTimer = window.setInterval(syncHud, 120);
    document.addEventListener('pointerlockchange', syncHud);

    return () => {
      document.removeEventListener('pointerlockchange', syncHud);
      window.clearInterval(fpsTimer);
      ro.disconnect();
      stage.dispose();
      engine.dispose();
    };
  }, []);

  const subscribe = useCallback(
    (cb: () => void) => {
      if (!studio) return () => {};
      // Selama playback, UI (timeline, inspector, graph) cukup diperbarui ±7×/detik — viewport 3D tetap jalan penuh.
      // Saat berhenti / mengedit, notifikasi langsung diteruskan (tanpa jeda).
      let lastUi = 0;
      let pendingUi = 0;
      const throttled = () => {
        if (!studio.session.playing) {
          if (pendingUi) window.clearTimeout(pendingUi);
          pendingUi = 0;
          lastUi = performance.now();
          cb();
          return;
        }
        const now = performance.now();
        if (now - lastUi >= 140) {
          lastUi = now;
          cb();
        } else if (!pendingUi) {
          pendingUi = window.setTimeout(() => {
            pendingUi = 0;
            lastUi = performance.now();
            cb();
          }, 140 - (now - lastUi));
        }
      };
      const u1 = studio.session.subscribe(throttled);
      const u2 = studio.stage.jointLabStore.subscribe(cb);
      const u3 = studio.stage.horseLabStore.subscribe(cb);
      return () => {
        if (pendingUi) window.clearTimeout(pendingUi);
        u1();
        u2();
        u3();
      };
    },
    [studio]
  );
  // Selama PLAY: UI tidak dirender ulang tiap frame (pohon React besar = lag). Snapshot hanya berubah saat
  // subtitle / shot aktif berganti; playhead & timecode timeline digerakkan langsung lewat DOM (CameraTimeline).
  const playKey = () => {
    const s = studio!.session;
    const p = s.project;
    const ln = linesAt({ version: 1, map: 'town', title: p.title, duration: p.duration, actors: p.aiStage.actors, keys: p.aiStage.keys }, s.exactFrame)[0];
    return `play:${ln ? `${ln.actor}@${ln.frame}` : '-'}:${s.activeCameraAtPlayhead.id}`;
  };
  const getSnap = () =>
    studio
      ? `${studio.session.file.savedAt}|${studio.session.file.activeProjectId}|${studio.session.playing ? playKey() : studio.session.exactFrame.toFixed(2)}|${
          studio.session.playing
        }|${studio.session.viewMode}|${studio.session.studioMode}|${studio.session.lockCameraToView}|${
          studio.session.showPiP
        }|${studio.session.showOverlays}|${studio.session.gizmoMode}|${studio.session.autoKey}|${studio.session.spectatorPositioning}|${studio.session.spectatorSpeed}|${studio.session.spectatorShiftSpeed}|${studio.session.previewActive}|${JSON.stringify(studio.session.pickMode)}|${
          studio.session.selectedCameraId
        }|${JSON.stringify(studio.session.selectedItem)}|${studio.session.selectedKeys.map((k) => k.keyId).join(',')}|${JSON.stringify(
          studio.session.project.cinematography
        )}|${studio.session.file.projects.length}|${studio.session.file.map.theme}|${
          studio.session.playing ? '' : studio.session.simCachedUpTo}|${studio.stage.jointLabStore.selectedCaseId
        }|${studio.stage.jointLabStore.cameraMode}|${studio.stage.jointLabStore.playbackRate}|${studio.stage.horseLabStore.getSnapshotKey()}|${
          studio.session.sceneRecUiKey}|${studio.stage.takeRecorder.active}|${studio.session.takeLibrary.length}`
      : 'init';
  useSyncExternalStore(subscribe, getSnap);

  useEffect(() => {
    studio?.engine.layout();
  }, [studio, rightOpen, rightWidth, timelineHeight, portraitVpWidth, winW, studio?.session.project.cinematography.aspect]);

  useEffect(() => {
    try {
      const payload: PersistedAppUi = {
        workspace,
        rightOpen,
        rightWidth,
        toolShelfOpen,
        inspectorTab,
        timelineMode,
        timelineHeight,
        portraitVpWidth,
        postFxFree,
        shadingSphere,
      };
      localStorage.setItem(APP_UI_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Abaikan
    }
  }, [workspace, rightOpen, rightWidth, toolShelfOpen, inspectorTab, timelineMode, timelineHeight, portraitVpWidth, postFxFree, shadingSphere]);

  const switchWorkspace = (ws: WorkspaceId) => {
    setWorkspace(ws);
    const curStudio = studioRef.current ?? studio;
    if (!curStudio) return;
    const { session, stage, engine } = curStudio;
    if (ws === 'playtest') {
      session.setStudioMode('playtest');
      stage.enterPlaytestImmediately();
    } else if (ws === 'horselab') {
      engine.exitMouseLook();
      if (session.file.map.theme !== 'light') session.setMapTheme('light');
      session.setStudioMode('horselab');
      setRightOpen(true);
      setRightWidth((w) => Math.max(348, w));
    } else if (ws === 'jointlab') {
      engine.exitMouseLook();
      if (session.file.map.base !== 'arena') {
        const curTheme = session.file.map.theme;
        session.loadBuiltinPack('arena');
        if (session.file.map.theme !== curTheme) session.setMapTheme(curTheme);
      }
      session.setStudioMode('jointlab');
      setRightOpen(true);
      setRightWidth((w) => Math.max(352, w));
    } else {
      engine.exitMouseLook();
      session.setStudioMode('animate');
      if (ws === 'layout') {
        setTimelineMode('dopesheet');
        setTimelineHeight(175);
      } else if (ws === 'cinema') {
        setTimelineMode('dopesheet');
        setTimelineHeight(310);
      } else if (ws === 'curves') {
        setTimelineMode('graph');
        setTimelineHeight(360);
        setInspectorTab('curve');
      }
    }
  };

  // Global Blender × After Effects Keyboard Shortcuts
  useEffect(() => {
    if (!studio) return;
    const { session, stage } = studio;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isTyping =
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (tag === 'INPUT' && (target as HTMLInputElement).type !== 'range');
      if (isTyping) return;

      // Rekam di scene: F9 selesai, Backspace batal; pintasan Studio lain mati (Spasi = lompat, dst.)
      if (session.sceneRec) {
        if (e.key === 'F9' && !e.repeat) {
          e.preventDefault();
          stage.finishSceneRecording();
        } else if (e.key === 'Backspace' && !e.repeat) {
          e.preventDefault();
          stage.cancelSceneRecording();
        }
        return;
      }
      // F9 di Studio: rekam aktor/kuda/kereta terpilih langsung di scene, atau buka panel pilih subjek
      if (e.key === 'F9' && !e.repeat && session.studioMode === 'animate' && !stage.takeRecorder.active) {
        e.preventDefault();
        const subs = session.sceneRecSubjects();
        const want = session.sceneRecPicker ? session.sceneRecPick : session.animSel?.actorId;
        const subj = subs.find((x) => x.id === want);
        if (subj) stage.beginSceneRecording(subj);
        else session.setSceneRecPicker(true);
        return;
      }

      if (session.studioMode === 'jointlab') {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const jl = stage.jointLabStore;
        const ter = stage.engine.terrain;
        if (e.key === ' ') {
          e.preventDefault();
          jl.togglePlay(ter);
        } else if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          jl.restartCase(ter);
        } else if (e.key.toLowerCase() === 'f') {
          e.preventDefault();
          stage.jointLabStage.focusCameraOnCharacterNow();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          jl.stepTime(-0.02, ter);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          jl.stepTime(0.02, ter);
        } else if (e.key === '1') {
          e.preventDefault();
          jl.setPlaybackRate(0.1);
        } else if (e.key === '2') {
          e.preventDefault();
          jl.setPlaybackRate(0.2);
        } else if (e.key === '3') {
          e.preventDefault();
          jl.setPlaybackRate(0.5);
        } else if (e.key === '4') {
          e.preventDefault();
          jl.setPlaybackRate(1.0);
        } else if (e.key.toLowerCase() === 'n') {
          e.preventDefault();
          setRightOpen((v) => !v);
        }
        return;
      }

      if (e.ctrlKey && e.altKey && (e.key === '0' || e.code === 'Numpad0')) {
        e.preventDefault();
        stage.alignSelectedCameraToWorkView();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) session.redo();
        else session.undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        session.redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        session.bindCutAtFrame(session.frame, session.selectedCamera.id);
        return;
      }
      // Pose aktor (editor animasi): Ctrl+C salin, Ctrl+V tempel, Ctrl+Shift+V tempel cermin
      if ((e.ctrlKey || e.metaKey) && session.studioMode === 'animate' && session.animSel && !session.selectedKeys.length) {
        const k = e.key.toLowerCase();
        if (k === 'c' && session.copyAnimPose(session.animSel.actorId)) {
          e.preventDefault();
          return;
        }
        if (k === 'v' && session.pasteAnimPose(session.animSel.actorId, e.shiftKey)) {
          e.preventDefault();
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (session.copySelectedKey()) e.preventDefault();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (session.pasteKeyAtPlayhead()) e.preventDefault();
        return;
      }

      // F9: rekam take procedural di Playtest (juga menghentikan rekaman bila mode sudah berganti)
      if (e.key === 'F9' && !e.repeat && (session.studioMode === 'playtest' || stage.takeRecorder.active)) {
        e.preventDefault();
        stage.toggleTakeRecording();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Take terpasang terpilih: B = bake, Delete = buang take
      if (session.studioMode === 'animate' && session.animSelTake) {
        if (e.key.toLowerCase() === 'b') {
          e.preventDefault();
          session.bakeTake(session.animSelTake.actorId, session.animSelTake.takeId);
          return;
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          session.removeSelectedTake();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          session.selectTake(null);
          return;
        }
      }

      // Kontak terpilih: Delete = hapus kontak
      if (session.studioMode === 'animate' && session.animSelContact && (e.key === 'Delete' || e.key === 'Backspace') && !session.animSelKeys.length) {
        e.preventDefault();
        session.deleteAnimContact(session.animSelContact.actorId, session.animSelContact.contactId);
        return;
      }

      // Editor animasi aktor (keyframe sendi)
      if (session.studioMode === 'animate' && (session.animSel || session.animSelKeys.length)) {
        if (e.key === 'Escape') {
          e.preventDefault();
          if (session.animSelKeys.length) session.setAnimSelKeys([]);
          else if (session.animControl) session.selectAnimControl(null);
          else session.selectAnimActor(null);
          return;
        }
        if (e.key.toLowerCase() === 'i' && session.animSel && !e.shiftKey) {
          e.preventDefault();
          session.keyAnimControl(session.animSel.actorId, session.animControl);
          return;
        }
        if (e.key.toLowerCase() === 'o' && session.animSel && !e.shiftKey) {
          e.preventDefault();
          session.setAnimOnion({ on: !session.animOnion.on });
          return;
        }
        if (e.key.toLowerCase() === 'f' && session.animSel && !e.shiftKey) {
          e.preventDefault();
          stage.focusAnimActor(session.animSel.actorId);
          return;
        }
        if (e.shiftKey && (e.key.toLowerCase() === 'j' || e.key.toLowerCase() === 'k')) {
          e.preventDefault();
          session.stepAnimKey(e.key.toLowerCase() === 'k' ? 1 : -1);
          return;
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
          const camSel = session.selectedKeys.length > 0 || !!session.selectedItem;
          if (session.animSelKeys.length || !camSel) {
            e.preventDefault();
            session.deleteAnimKeys();
            return;
          }
        }
      }

      if ((e.key === '0' || e.code === 'Numpad0') && session.studioMode === 'animate') {
        e.preventDefault();
        session.toggleViewfinder();
      } else if ((e.key === '5' || e.code === 'Numpad5') && session.studioMode === 'animate') {
        e.preventDefault();
        const cur = session.evalCameraAtCurrentFrame(session.selectedCamera.id).projection;
        session.updateCameraLens(session.selectedCamera.id, {
          projection: cur === 'perspective' ? 'orthographic' : 'perspective',
        });
      } else if ((e.key === '.' || e.code === 'NumpadDecimal') && session.studioMode === 'animate') {
        e.preventDefault();
        stage.focusWorkCameraOnCameraEntity(session.selectedCamera.id);
      } else if (e.key === ' ' && session.studioMode === 'animate' && !session.spectatorPositioning) {
        // Bila tidak sedang menahan klik kanan terbang, Space menjalankan Play/Pause Timeline (Spectator: Space = naik)
        e.preventDefault();
        session.togglePlay();
      } else if (e.key.toLowerCase() === 'i' && session.studioMode === 'animate') {
        e.preventDefault();
        session.insertFullKeyframeOnSelected();
      } else if ((e.key.toLowerCase() === 'j' || e.key === '[') && session.studioMode === 'animate') {
        e.preventDefault();
        session.stepToAdjacentKey(-1);
      } else if ((e.key.toLowerCase() === 'k' || e.key === ']') && session.studioMode === 'animate') {
        e.preventDefault();
        session.stepToAdjacentKey(1);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && session.studioMode === 'animate') {
        if (session.selectedKeys.length > 0 || session.selectedItem) {
          e.preventDefault();
          session.deleteSelectedTimelineItem();
        }
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setRightOpen((v) => !v);
      } else if (e.key.toLowerCase() === 't' && session.studioMode === 'animate') {
        e.preventDefault();
        setToolShelfOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'g' && session.viewMode === 'free' && session.studioMode === 'animate') {
        e.preventDefault();
        session.setGizmoMode('moveEye');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [studio]);

  /* ───────── Fullscreen game mode (playtest) ───────── */
  const vpShellRef = useRef<HTMLDivElement | null>(null);
  const [gameFull, setGameFull] = useState(false);
  useEffect(() => {
    const onChange = () => {
      const on = !!vpShellRef.current && document.fullscreenElement === vpShellRef.current;
      setGameFull(on);
      studio?.engine.setGameMode(on);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [studio]);

  const session = studio?.session;
  const stage = studio?.stage;
  const proj = session?.project;

  const applyShading = (id: ShadingSphereId) => {
    if (!stage) return;
    stage.viewportShading = id;
    stage.engine.viewportShading = id;
    stage.previewPostFxInFree = id === 'rendered';
    setPostFxFree(id === 'rendered');
    setShadingSphere(id);
  };

  /** Masuk/keluar fullscreen: follow karakter utama (Third Person) bila belum aktif + shader Rendered + culling game. */
  const toggleGameFullscreen = () => {
    if (!stage || !vpShellRef.current) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    if (!stage.engine.getSettings().follow) stage.engine.applyCameraPreset('tps');
    applyShading('rendered');
    void vpShellRef.current.requestFullscreen().then(() => stage.engine.requestMouseLook()).catch(() => {});
  };

  const cin = proj?.cinematography;
  const ar = cin ? ASPECTS[cin.aspect] : null;
  /** Video tegak + layar lebar → viewport kiri setinggi penuh, timeline di tengah (bisa digeser kiri-kanan), right bar penuh. */
  const portraitLayout = !!(session && stage && session.studioMode === 'animate' && ar && ar < 1 && winW >= 1100);
  const vpColW = Math.max(260, Math.min(portraitVpWidth, winW - 560));
  let gateW = vpSize.w;
  let gateH = vpSize.h;
  if (ar && session?.viewMode === 'viewfinder') {
    if (vpSize.w / vpSize.h > ar) gateW = Math.round(vpSize.h * ar);
    else gateH = Math.round(vpSize.w / ar);
  }
  const gateLeft = Math.round((vpSize.w - gateW) / 2);
  const gateTop = Math.round((vpSize.h - gateH) / 2);

  // monitor PiP mengikuti rasio film (sama persis dengan yang dirender engine)
  const pipAspect = (proj ? ASPECTS[proj.cinematography.aspect] : null) ?? vpSize.w / Math.max(1, vpSize.h);
  const { w: pipW, h: pipH } = pipSize(vpSize.w, pipAspect);

  const activeSubtitle =
    proj && session?.studioMode === 'animate'
      ? linesAt(
          {
            version: 1,
            map: 'town',
            title: proj.title,
            duration: proj.duration,
            actors: proj.aiStage.actors,
            keys: proj.aiStage.keys,
          },
          session.exactFrame
        )[0]
      : undefined;
  const subtitleSpeaker = activeSubtitle
    ? proj?.aiStage.actors.find((a) => a.id === activeSubtitle.actor)?.name ?? ''
    : '';

  const activePose =
    session && proj ? session.evalCameraAtCurrentFrame(session.activeCameraAtPlayhead.id) : null;
  const selCamHasKeyNow =
    session &&
    (session.hasKeyAtFrame(session.selectedCamera.id, 'transform') ||
      session.hasKeyAtFrame(session.selectedCamera.id, 'lens') ||
      session.hasKeyAtFrame(session.selectedCamera.id, 'shake'));

  const activeBuiltinId =
    proj?.id.startsWith('last_bloom_') ? 'last_bloom' : BUILTIN_PACKS.find(
      (bp) =>
        (bp.id === 'wild_west' && session?.file.map.id === 'wild_west') ||
        (bp.id === 'town' && session?.file.map.id === 'town') ||
        (bp.id === 'arena' && session?.file.map.id === 'arena') ||
        (bp.id === 'minimarket' && session?.file.map.id === 'rigmo_mart_night') ||
        session?.file.map.id === bp.id
    )?.id ?? '';

  const effectiveWorkspace: WorkspaceId =
    session?.studioMode === 'playtest'
      ? 'playtest'
      : session?.studioMode === 'jointlab'
        ? 'jointlab'
        : session?.studioMode === 'horselab'
          ? 'horselab'
          : timelineMode === 'graph'
            ? 'curves'
            : 'cinema';

  const workspaceLabel: Record<WorkspaceId, string> = {
    cinema: 'Studio',
    layout: 'Studio',
    curves: 'Graph Editor',
    playtest: 'Playtest',
    jointlab: 'Motion Review Lab',
    horselab: 'Horse Model Lab',
  };

  const playtestCameraLabel = !playtestHud.follow
    ? 'Spectator'
    : playtestHud.preset === 'tps'
      ? 'Third Person'
      : playtestHud.preset === 'moba'
        ? 'MOBA 35mm'
        : playtestHud.preset === 'side'
          ? 'Side 50mm'
          : playtestHud.preset === 'cinema85'
            ? 'Cinema 85mm'
            : 'Ortho Top';

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#161616] text-[#E6E6E6]">
      {/* ═══════════════════════ 1. BLENDER 4.2 TOPBAR (CLEAN MENUS + WORKSPACE DROPDOWN + DATA-BLOCKS) ═══════════════════════ */}
      <header className="relative z-40 flex h-[27px] shrink-0 items-center justify-between gap-2 bg-[#181818] px-2 text-[11.5px]">
        {/* Kiri: Logo + Menu Native (`File`, `Edit`, `Window`) + Dropdown `Workspace` */}
        <div className="flex h-full min-w-0 items-center gap-1">
          <div className="flex shrink-0 items-center gap-1.5 px-1.5 font-medium text-[#EAEAEA]">
            <IconBlenderLogo width={14} height={14} />
            <span>Rigmo</span>
          </div>

          {session && stage && (
            <div onPointerDown={(e) => e.stopPropagation()} className="relative flex items-center gap-0.5">
              {(
                [
                  { id: 'file', label: 'File' },
                  { id: 'edit', label: 'Edit' },
                  { id: 'window', label: 'Window' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setOpenMenu(openMenu === m.id ? null : m.id)}
                  className={`h-[21px] cursor-pointer rounded-[3px] px-2 text-[11.5px] ${
                    openMenu === m.id
                      ? 'bg-[#4772B3] text-white'
                      : 'text-[#CCCCCC] hover:bg-[#2E2E2E] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}

              <div className="mx-1 h-3.5 w-[1px] bg-[#303030]" />

              {/* Workspace Dropdown (menggantikan deretan tab penuh warna yang meluber) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'workspace' ? null : 'workspace')}
                  className={`flex h-[21px] cursor-pointer items-center gap-1.5 rounded-[3px] border px-2.5 text-[11.5px] ${
                    openMenu === 'workspace'
                      ? 'border-[#4772B3] bg-[#4772B3] text-white'
                      : 'border-[#323232] bg-[#262626] text-[#EAEAEA] hover:bg-[#323232]'
                  }`}
                >
                  <span>{workspaceLabel[effectiveWorkspace]}</span>
                  <span className="text-[9px] opacity-75">▾</span>
                </button>

                {openMenu === 'workspace' && (
                  <div className="absolute left-0 top-[24px] z-50 w-[200px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                    {(
                      [
                        { id: 'cinema', label: 'Studio (Cinematography)' },
                        { id: 'curves', label: 'Graph Editor' },
                        { id: 'playtest', label: 'Playtest (Live Sandbox)' },
                      ] as Array<{ id: WorkspaceId; label: string }>
                    ).map((ws) => {
                      const active = effectiveWorkspace === ws.id;
                      return (
                        <button
                          key={ws.id}
                          type="button"
                          onClick={() => {
                            switchWorkspace(ws.id);
                            setOpenMenu(null);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-left text-[11.5px] hover:bg-[#4772B3] hover:text-white"
                        >
                          <span>{ws.label}</span>
                          {active && <span className="text-[10px] text-[#E6E6E6]">✓</span>}
                        </button>
                      );
                    })}
                    <div className="my-1 h-[1px] bg-[#383838]" />
                    <div className="px-3 py-0.5 text-[10px] text-[#969696]">Inspection Labs</div>
                    {(
                      [
                        { id: 'jointlab', label: 'Motion Review Lab' },
                        { id: 'horselab', label: 'Horse Model Lab' },
                      ] as Array<{ id: WorkspaceId; label: string }>
                    ).map((ws) => (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => {
                          switchWorkspace(ws.id);
                          setOpenMenu(null);
                        }}
                        className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-left text-[11.5px] hover:bg-[#4772B3] hover:text-white"
                      >
                        <span>{ws.label}</span>
                        {effectiveWorkspace === ws.id && <span className="text-[10px] text-[#E6E6E6]">✓</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {openMenu === 'file' && (
                <div className="absolute left-0 top-[24px] z-50 w-[230px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      fileOpenRef.current?.click();
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-left hover:bg-[#4772B3] hover:text-white"
                  >
                    <span>Open .rigmo...</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      session.exportRigmoDownload();
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-left hover:bg-[#4772B3] hover:text-white"
                  >
                    <span>Save / Export .rigmo</span>
                  </button>
                  <div className="my-1 h-[1px] bg-[#383838]" />
                  <div className="px-3 py-0.5 text-[10px] text-[#969696]">Built-in Projects</div>
                  {BUILTIN_PACKS.map((bp) => (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        session.loadBuiltinPack(bp.id);
                      }}
                      className="block w-full cursor-pointer px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                    >
                      {bp.label}
                    </button>
                  ))}
                </div>
              )}

              {openMenu === 'edit' && (
                <div className="absolute left-[38px] top-[24px] z-50 w-[210px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                  <button
                    type="button"
                    disabled={!session.canUndo}
                    onClick={() => {
                      session.undo();
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3] disabled:opacity-40"
                  >
                    <span>Undo</span>
                    <span className="font-mono text-[10px] text-[#9E9E9E]">Ctrl+Z</span>
                  </button>
                  <button
                    type="button"
                    disabled={!session.canRedo}
                    onClick={() => {
                      session.redo();
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3] disabled:opacity-40"
                  >
                    <span>Redo</span>
                    <span className="font-mono text-[10px] text-[#9E9E9E]">Ctrl+Shift+Z</span>
                  </button>
                  <div className="my-1 h-[1px] bg-[#383838]" />
                  <button
                    type="button"
                    onClick={() => {
                      session.copySelectedKey();
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3]"
                  >
                    <span>Copy Keyframe</span>
                    <span className="font-mono text-[10px] text-[#9E9E9E]">Ctrl+C</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      session.pasteKeyAtPlayhead();
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3]"
                  >
                    <span>Paste Keyframe</span>
                    <span className="font-mono text-[10px] text-[#9E9E9E]">Ctrl+V</span>
                  </button>
                </div>
              )}

              {openMenu === 'window' && (
                <div className="absolute left-[76px] top-[24px] z-50 w-[210px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setToolShelfOpen((v) => !v);
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3]"
                  >
                    <span>{toolShelfOpen ? '✓ ' : ''}Toolbar</span>
                    <span className="font-mono text-[10px] text-[#9E9E9E]">T</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRightOpen((v) => !v);
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3]"
                  >
                    <span>{rightOpen ? '✓ ' : ''}Sidebar</span>
                    <span className="font-mono text-[10px] text-[#9E9E9E]">N</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      session.setShowPiP(!session.showPiP);
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3]"
                  >
                    <span>{session.showPiP ? '✓ ' : ''}PiP Monitor</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <input
            ref={fileOpenRef}
            type="file"
            accept=".rigmo,.json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f || !session) return;
              try {
                session.importRigmoText(await f.text());
              } catch (err) {
                alert(err instanceof Error ? err.message : 'Invalid .rigmo file');
              }
            }}
          />
        </div>

        {/* Kanan: tiga pemilih berurutan Project → Map → Scene, lalu Render Film */}
        {session && proj && (
          <div className="flex shrink-0 items-center gap-1.5">
            <div className="flex h-[20px] items-center rounded-[3px] border border-[#333] bg-[#282828] px-1.5 text-[11px]">
              <span className="mr-1 text-[#969696]">Project</span>
              <select
                value={activeBuiltinId}
                onChange={(e) => {
                  const id = e.target.value as (typeof BUILTIN_PACKS)[number]['id'];
                  if (id) session.loadBuiltinPack(id);
                }}
                className="max-w-[165px] cursor-pointer truncate bg-transparent text-[#EAEAEA] outline-none"
              >
                {!activeBuiltinId && (
                  <option value="" className="bg-[#242424]">
                    {session.file.map.name}
                  </option>
                )}
                {BUILTIN_PACKS.map((bp) => (
                  <option key={bp.id} value={bp.id} className="bg-[#242424]">
                    {bp.label}
                  </option>
                ))}
              </select>
            </div>

            <div
              className="flex h-[20px] items-center rounded-[3px] border border-[#333] bg-[#282828] px-1.5 text-[11px]"
              title="Map yang dipakai proyek ini"
            >
              <span className="mr-1 text-[#969696]">Map</span>
              <select
                value={session.file.map.id}
                onChange={() => undefined}
                className="max-w-[150px] cursor-pointer truncate bg-transparent text-[#EAEAEA] outline-none"
              >
                <option value={session.file.map.id} className="bg-[#242424]">
                  {session.file.map.name}
                </option>
              </select>
            </div>

            {(
              <div className="flex h-[20px] items-center overflow-hidden rounded-[3px] border border-[#333] bg-[#282828] text-[11px]">
                <span className="flex h-full items-center bg-[#323232] px-1.5 text-[#D9D9D9]">
                  <IconScene width={12} height={12} />
                  <span className="ml-1 text-[#969696]">Scene</span>
                </span>
                <select
                  value={proj.id}
                  onChange={(e) => session.selectProject(e.target.value)}
                  className="max-w-[190px] cursor-pointer truncate bg-transparent px-1.5 text-[#EAEAEA] outline-none"
                >
                  {session.file.projects.map((p) => (
                    <option key={p.id} value={p.id} className="bg-[#242424]">
                      {p.title}
                    </option>
                  ))}
                </select>
                {session.studioMode === 'animate' && (
                <button
                  type="button"
                  onClick={() => session.duplicateProject(proj.id)}
                  title="Duplicate Scene"
                  className="flex h-full w-[20px] cursor-pointer items-center justify-center border-l border-[#383838] text-[#BDBDBD] hover:bg-[#3E3E3E] hover:text-white"
                >
                  <IconDuplicate width={11} height={11} />
                </button>
                )}
                {session.studioMode === 'animate' && (
                <button
                  type="button"
                  onClick={() => session.createProject()}
                  title="New Scene"
                  className="flex h-full w-[20px] cursor-pointer items-center justify-center border-l border-[#383838] text-[#BDBDBD] hover:bg-[#3E3E3E] hover:text-white"
                >
                  <IconPlus width={11} height={11} />
                </button>
                )}
              </div>
            )}
            {session.studioMode === 'animate' && stage && (
              <button
                type="button"
                disabled={!!stage.renderJob && ['rendering', 'audio', 'encoding'].includes(stage.renderJob.state)}
                onClick={() => {
                  const slug = (session.file.title || 'film').replace(/[^\w-]+/g, '_').slice(0, 40);
                  const job = `${slug}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}`;
                  stage.startFilmRender({ job, scope: 'all' }).catch((err) => alert(String(err)));
                }}
                title="Render seluruh scene (frame-baked, 1920×1080) ke renders/<job>/<job>.mp4"
                className="flex h-[20px] cursor-pointer items-center rounded-[3px] border border-[#333] bg-[#3A2A1E] px-2 text-[11px] text-[#F2D3B0] hover:bg-[#4A3526] disabled:cursor-default disabled:opacity-50"
              >
                Render Film
              </button>
            )}

          </div>
        )}
      </header>

      {/* ═══════════════════════ 2. MAIN WORKSPACE AREA (3D VIEWPORT + RESIZABLE RIGHT SIDEBAR) ═══════════════════════ */}
      <div className="flex min-h-0 flex-1 overflow-hidden border-t-[2px] border-[#111111]">
        {/* 3D VIEWPORT EDITOR */}
        <div
          className={`flex min-w-0 flex-col overflow-hidden bg-[#1D1D1D] ${portraitLayout ? 'shrink-0' : 'flex-1'}`}
          style={portraitLayout ? { width: `${vpColW}px` } : undefined}
        >
          {/* Blender 3D Viewport Header (`#2D2D2D`, 28px) — Murni Dropdown Native, Tanpa Tombol Redundan */}
          {session && stage && (
            <div className="flex h-[28px] shrink-0 items-center justify-between border-b border-[#161616] bg-[#2D2D2D] px-2 text-[11.5px]">
              {/* Kiri: Editor Icon + Dropdown Kontekstual */}
              <div onPointerDown={(e) => e.stopPropagation()} className="flex items-center gap-1">
                <span className="mr-0.5 flex h-[20px] w-[22px] items-center justify-center rounded-[3px] bg-[#3D3D3D] text-[#E6E6E6]">
                  <IconView3D width={13} height={13} />
                </span>

                {session.studioMode === 'playtest' && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenMenu(openMenu === 'ptCam' ? null : 'ptCam')}
                      className={`flex h-[20px] cursor-pointer items-center gap-1.5 rounded-[3px] px-2 text-[11px] ${
                        openMenu === 'ptCam'
                          ? 'bg-[#4772B3] text-white'
                          : 'bg-[#3D3D3D] text-[#EAEAEA] hover:bg-[#4A4A4A]'
                      }`}
                    >
                      <span>Camera: {playtestCameraLabel}</span>
                      <span className="text-[9px] opacity-75">▾</span>
                    </button>
                    {openMenu === 'ptCam' && (
                      <div className="absolute left-0 top-[24px] z-50 w-[185px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                        {(
                          [
                            {
                              id: 'tps',
                              label: 'Third Person',
                              active: playtestHud.follow && playtestHud.preset === 'tps',
                              onClick: () => {
                                stage.engine.applyCameraPreset('tps');
                                stage.engine.requestMouseLook();
                              },
                            },
                            {
                              id: 'spectator',
                              label: 'Spectator (Free Fly)',
                              active: !playtestHud.follow,
                              onClick: () => {
                                stage.engine.cam.setFollow(false);
                                stage.engine.set({ follow: false, projection: 'perspective', aspect: 'window' });
                                stage.engine.requestMouseLook();
                              },
                            },
                          ] as const
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              m.onClick();
                              setOpenMenu(null);
                            }}
                            className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                          >
                            <span>{m.label}</span>
                            {m.active && <span className="text-[10px]">✓</span>}
                          </button>
                        ))}
                        <div className="my-1 h-[1px] bg-[#383838]" />
                        <div className="px-3 py-0.5 text-[10px] text-[#969696]">Fixed Angle Presets</div>
                        {(
                          [
                            { id: 'moba', label: 'MOBA 35mm' },
                            { id: 'side', label: 'Side 50mm' },
                            { id: 'cinema85', label: 'Cinema 85mm' },
                            { id: 'orthoTop', label: 'Ortho Top' },
                          ] as const
                        ).map((m) => {
                          const active = playtestHud.follow && playtestHud.preset === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => {
                                stage.engine.applyCameraPreset(m.id);
                                setOpenMenu(null);
                              }}
                              className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                            >
                              <span>{m.label}</span>
                              {active && <span className="text-[10px]">✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {session.studioMode === 'animate' && (
                  <>
                    {/* Dropdown View khas 3D Viewport Blender */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOpenMenu(openMenu === 'vpView' ? null : 'vpView')}
                        className={`h-[20px] cursor-pointer rounded-[3px] px-2 text-[11px] ${
                          openMenu === 'vpView'
                            ? 'bg-[#4772B3] text-white'
                            : 'text-[#D4D4D4] hover:bg-[#3E3E3E] hover:text-white'
                        }`}
                      >
                        View
                      </button>
                      {openMenu === 'vpView' && (
                        <div className="absolute left-0 top-[24px] z-50 w-[235px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                          <button
                            type="button"
                            onClick={() => {
                              session.toggleViewfinder();
                              setOpenMenu(null);
                            }}
                            className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
                          >
                            <span>Active Camera</span>
                            <span className="font-mono text-[10px] text-[#9E9E9E]">0</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              stage.focusWorkCameraOnCameraEntity(session.selectedCamera.id);
                              setOpenMenu(null);
                            }}
                            className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
                          >
                            <span>Frame Selected Camera</span>
                            <span className="font-mono text-[10px] text-[#9E9E9E]">.</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              stage.alignSelectedCameraToWorkView();
                              setOpenMenu(null);
                            }}
                            className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
                          >
                            <span>Align Active Camera to View</span>
                            <span className="font-mono text-[10px] text-[#9E9E9E]">Ctrl+Alt+0</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              session.setLockCameraToView(!session.lockCameraToView);
                              setOpenMenu(null);
                            }}
                            className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
                          >
                            <span>{session.lockCameraToView ? '✓ ' : ''}Lock Camera to View</span>
                          </button>
                          {session.mapTeleports.length > 0 && (
                            <>
                              <div className="my-1 h-[1px] bg-[#383838]" />
                              <div className="px-3 py-0.5 text-[10px] text-[#969696]">
                                Move Spectator to Map Area
                              </div>
                              <div className="max-h-[210px] overflow-y-auto">
                                {session.mapTeleports.map((tp) => (
                                  <button
                                    key={tp.id}
                                    type="button"
                                    onClick={() => {
                                      stage.jumpSpectatorToSpot(tp.x, tp.y ?? 0, tp.z, tp.headingDeg);
                                      setOpenMenu(null);
                                    }}
                                    className="block w-full cursor-pointer px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                                  >
                                    {tp.label.replace('▣ ', '')}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Dropdown Add khas 3D Viewport Blender */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setOpenMenu(openMenu === 'vpAdd' ? null : 'vpAdd')}
                        className={`h-[20px] cursor-pointer rounded-[3px] px-2 text-[11px] ${
                          openMenu === 'vpAdd'
                            ? 'bg-[#4772B3] text-white'
                            : 'text-[#D4D4D4] hover:bg-[#3E3E3E] hover:text-white'
                        }`}
                      >
                        Add
                      </button>
                      {openMenu === 'vpAdd' && (
                        <div className="absolute left-0 top-[24px] z-50 w-[215px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                          <button
                            type="button"
                            onClick={() => {
                              const cp = stage.engine.cam.camera.position;
                              const tgt = stage.engine.cam.sTarget;
                              session.addCamera(
                                [+cp.x.toFixed(2), +cp.y.toFixed(2), +cp.z.toFixed(2)],
                                [+tgt.x.toFixed(2), +tgt.y.toFixed(2), +tgt.z.toFixed(2)],
                                35
                              );
                              setOpenMenu(null);
                            }}
                            className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
                          >
                            <span>Camera (at Current View)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              session.splitShotAtPlayhead(true);
                              setOpenMenu(null);
                            }}
                            className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
                          >
                            Split Shot + New Camera
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              session.createProject();
                              setOpenMenu(null);
                            }}
                            className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
                          >
                            New Scene in Map
                          </button>
                        </div>
                      )}
                    </div>

                    {session.lockCameraToView && (
                      <button
                        type="button"
                        onClick={() => session.setLockCameraToView(false)}
                        title="Camera to View is Locked — click to unlock"
                        className="ml-1 h-[19px] cursor-pointer rounded-[3px] bg-[#4772B3] px-1.5 text-[10px] font-medium text-white"
                      >
                        Camera Lock
                      </button>
                    )}
                  </>
                )}

                {session.studioMode === 'jointlab' && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenMenu(openMenu === 'jlCam' ? null : 'jlCam')}
                      className={`flex h-[20px] cursor-pointer items-center gap-1.5 rounded-[3px] px-2 text-[11px] ${
                        openMenu === 'jlCam'
                          ? 'bg-[#4772B3] text-white'
                          : 'bg-[#3D3D3D] text-[#EAEAEA] hover:bg-[#4A4A4A]'
                      }`}
                    >
                      <span>
                        Camera:{' '}
                        {stage.jointLabStore.cameraMode === 'sideRight'
                          ? 'Side Right'
                          : stage.jointLabStore.cameraMode === 'sideLeft'
                            ? 'Side Left'
                            : stage.jointLabStore.cameraMode === 'front34'
                              ? '3/4 Front'
                              : stage.jointLabStore.cameraMode === 'back34'
                                ? '3/4 Back'
                                : 'Free (WASD)'}
                      </span>
                      <span className="text-[9px] opacity-75">▾</span>
                    </button>
                    {openMenu === 'jlCam' && (
                      <div className="absolute left-0 top-[24px] z-50 w-[175px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                        {(
                          [
                            { id: 'sideRight', label: 'Side Right' },
                            { id: 'sideLeft', label: 'Side Left' },
                            { id: 'front34', label: '3/4 Front' },
                            { id: 'back34', label: '3/4 Back' },
                            { id: 'free', label: 'Free (WASD)' },
                          ] as const
                        ).map((cm) => (
                          <button
                            key={cm.id}
                            type="button"
                            onClick={() => {
                              stage.jointLabStore.setCameraMode(cm.id);
                              setOpenMenu(null);
                            }}
                            className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                          >
                            <span>{cm.label}</span>
                            {stage.jointLabStore.cameraMode === cm.id && <span className="text-[10px]">✓</span>}
                          </button>
                        ))}
                        <div className="my-1 h-[1px] bg-[#383838]" />
                        <button
                          type="button"
                          onClick={() => {
                            stage.jointLabStage.focusCameraOnCharacterNow();
                            setOpenMenu(null);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                        >
                          <span>Focus Character</span>
                          <span className="font-mono text-[10px] text-[#9E9E9E]">F</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {session.studioMode === 'horselab' && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenMenu(openMenu === 'hlCam' ? null : 'hlCam')}
                      className={`flex h-[20px] cursor-pointer items-center gap-1.5 rounded-[3px] px-2 text-[11px] ${
                        openMenu === 'hlCam'
                          ? 'bg-[#4772B3] text-white'
                          : 'bg-[#3D3D3D] text-[#EAEAEA] hover:bg-[#4A4A4A]'
                      }`}
                    >
                      <span>
                        Camera:{' '}
                        {stage.horseLabStore.camPreset === 'hero34'
                          ? '3/4 Hero'
                          : stage.horseLabStore.camPreset === 'front'
                            ? 'Front'
                            : stage.horseLabStore.camPreset === 'sideLeft'
                              ? 'Side Left'
                              : stage.horseLabStore.camPreset === 'sideRight'
                                ? 'Side Right'
                                : stage.horseLabStore.camPreset === 'rear'
                                  ? 'Rear'
                                  : stage.horseLabStore.camPreset === 'headClose'
                                    ? 'Head Detail'
                                    : stage.horseLabStore.camPreset === 'tackClose'
                                      ? 'Saddle Detail'
                                      : 'Free Orbit'}
                      </span>
                      <span className="text-[9px] opacity-75">▾</span>
                    </button>
                    {openMenu === 'hlCam' && (
                      <div className="absolute left-0 top-[24px] z-50 w-[180px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                        {(
                          [
                            { id: 'hero34', label: '3/4 Hero' },
                            { id: 'front', label: 'Front' },
                            { id: 'sideLeft', label: 'Side Left' },
                            { id: 'sideRight', label: 'Side Right' },
                            { id: 'rear', label: 'Rear' },
                            { id: 'headClose', label: 'Head Detail' },
                            { id: 'tackClose', label: 'Saddle Detail' },
                          ] as const
                        ).map((cm) => (
                          <button
                            key={cm.id}
                            type="button"
                            onClick={() => {
                              stage.horseLabStore.setCamPreset(cm.id);
                              stage.horseLabStage.applyCameraPresetNow(cm.id);
                              setOpenMenu(null);
                            }}
                            className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                          >
                            <span>{cm.label}</span>
                            {stage.horseLabStore.camPreset === cm.id && <span className="text-[10px]">✓</span>}
                          </button>
                        ))}
                        <div className="my-1 h-[1px] bg-[#383838]" />
                        <button
                          type="button"
                          onClick={() => {
                            stage.horseLabStore.setTurntable(!stage.horseLabStore.turntable);
                            setOpenMenu(null);
                          }}
                          className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                        >
                          <span>{stage.horseLabStore.turntable ? '✓ ' : ''}Auto-Turntable 360°</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Kanan: Kecepatan Spectator + Overlays + 4 Iconic Blender Viewport Shading Spheres! */}
              <div className="flex items-center gap-1.5">
                {(session.studioMode === 'animate' || session.studioMode === 'playtest') && (
                  <div className="relative" onPointerDown={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setOpenMenu(openMenu === 'specSpeed' ? null : 'specSpeed')}
                      title="Atur kecepatan Spectator (tanpa Shift & dengan Shift) — berlaku untuk Spectator bebas maupun Spectator kamera"
                      className={`flex h-[20px] cursor-pointer items-center gap-1 rounded-[3px] px-1.5 font-mono text-[10px] tabular-nums ${
                        openMenu === 'specSpeed'
                          ? 'bg-[#4772B3] text-white'
                          : 'bg-[#3D3D3D] text-[#DCDCDC] hover:bg-[#4D4D4D]'
                      }`}
                    >
                      <span>Speed {session.spectatorSpeed}</span>
                      <span className="opacity-55">/</span>
                      <span>⇧{session.spectatorShiftSpeed}</span>
                      <span className="text-[8.5px] opacity-75">▾</span>
                    </button>
                    {openMenu === 'specSpeed' && (
                      <div className="absolute right-0 top-[24px] z-50 w-[252px] rounded-[4px] border border-[#111] bg-[#282828] p-2.5 text-[11px] text-[#E6E6E6] shadow-xl">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="font-semibold text-[#F0F0F0]">Kecepatan Spectator</span>
                          <span className="font-mono text-[9.5px] text-[#9E9E9E]">m/detik</span>
                        </div>
                        <div className="mb-2.5 grid grid-cols-4 gap-1">
                          {(
                            [
                              ['Presisi', 2, 8],
                              ['Sedang', 12, 45],
                              ['Cepat', 32, 120],
                              ['Turbo', 70, 280],
                            ] as const
                          ).map(([lbl, n, sh]) => {
                            const active =
                              Math.abs(session.spectatorSpeed - n) < 0.05 &&
                              Math.abs(session.spectatorShiftSpeed - sh) < 0.05;
                            return (
                              <button
                                key={lbl}
                                type="button"
                                onClick={() => {
                                  session.setSpectatorSpeed(n, sh);
                                  stage.engine.cam.flySpeed = n;
                                  stage.engine.cam.flyShiftSpeed = sh;
                                }}
                                className={`cursor-pointer rounded-[3px] px-1 py-1 text-center text-[10px] font-medium ${
                                  active
                                    ? 'bg-[#4772B3] text-white'
                                    : 'bg-[#3A3A3A] text-[#D0D0D0] hover:bg-[#4A4A4A]'
                                }`}
                              >
                                {lbl}
                              </button>
                            );
                          })}
                        </div>
                        <div className="space-y-1.5">
                          <BlenderScrub
                            label="Tanpa Shift"
                            value={session.spectatorSpeed}
                            min={0.5}
                            max={250}
                            step={0.5}
                            digits={1}
                            unit=" m/s"
                            onChange={(v) => {
                              session.setSpectatorSpeed(v, undefined);
                              stage.engine.cam.flySpeed = v;
                            }}
                          />
                          <BlenderScrub
                            label="Dengan Shift"
                            value={session.spectatorShiftSpeed}
                            min={1}
                            max={600}
                            step={1}
                            digits={1}
                            unit=" m/s"
                            onChange={(v) => {
                              session.setSpectatorSpeed(undefined, v);
                              stage.engine.cam.flyShiftSpeed = v;
                            }}
                          />
                        </div>
                        <div className="mt-2 text-[9.5px] leading-snug text-[#969696]">
                          Berlaku untuk Spectator bebas (tanpa kamera) &amp; Spectator kamera (SPECTATOR). Geser atau klik angka untuk ketik presisi.
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {(session.studioMode === 'animate' || session.studioMode === 'jointlab') && (
                  <button
                    type="button"
                    onClick={() => session.setShowOverlays(!session.showOverlays)}
                    title="Show Overlays (Gizmos, Joint Handles & Motion Paths)"
                    className={`flex h-[20px] w-[24px] cursor-pointer items-center justify-center rounded-[3px] ${
                      session.showOverlays
                        ? 'bg-[#4772B3] text-white'
                        : 'bg-[#3D3D3D] text-[#BDBDBD] hover:bg-[#4D4D4D]'
                    }`}
                  >
                    <IconOverlays width={13} height={13} />
                  </button>
                )}

                {session.studioMode === 'playtest' && (
                  <button
                    type="button"
                    title="Fullscreen (mode game): kamera Third Person mengikuti karakter, shader Rendered, objek di luar layar & terlalu kecil tidak dirender. Esc untuk keluar."
                    onClick={toggleGameFullscreen}
                    className={`flex h-[20px] cursor-pointer items-center gap-1 rounded-[3px] px-1.5 text-[10.5px] ${
                      gameFull ? 'bg-[#4772B3] text-white' : 'bg-[#3D3D3D] text-[#E6E6E6] hover:bg-[#4E4E4E]'
                    }`}
                  >
                    <span className="text-[12px] leading-none">⛶</span>
                    Fullscreen
                  </button>
                )}

                {/* 4 mode shading viewport ala Blender (HANYA tampilan; tidak mengubah scene) + waktu scene terpisah */}
                <div className="flex items-center gap-[1px] overflow-hidden rounded-[3px] bg-[#1D1D1D]">
                  {(
                    [
                      ['wire', 'Wireframe — garis kerangka, bisa melihat tembus tembok (untuk posisi kamera/aktor di balik bangunan)', IconShadingWire],
                      ['solid', 'Solid — abu-abu polos tanpa tekstur, untuk blocking (sedikit lebih ringan dari Material)', IconShadingSolid],
                      ['material', 'Material Preview — tekstur & warna kerja cepat tanpa post-FX berat', IconShadingMaterial],
                      ['rendered', 'Rendered (Final Look) — Contact AO, Sunlight Bloom, IBL Reflections, Filmic Color Grading, DOF & Motion Blur', IconShadingRendered],
                    ] as const
                  ).map(([id, title, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      title={title}
                      onClick={() => applyShading(id)}
                      className={`flex h-[20px] w-[22px] cursor-pointer items-center justify-center ${
                        shadingSphere === id ? 'bg-[#4772B3] text-white' : 'bg-[#3D3D3D] text-[#CCCCCC] hover:bg-[#4E4E4E]'
                      }`}
                    >
                      <Icon width={13} height={13} />
                    </button>
                  ))}
                </div>
                <select
                  title="Waktu scene (siang/malam) — pengaturan scene, tersimpan di file"
                  value={session.file.map.theme}
                  onChange={(e) => {
                    const th = e.target.value as 'light' | 'dark';
                    session.setMapTheme(th);
                    stage.engine.set({ theme: th });
                  }}
                  className="h-[20px] cursor-pointer rounded-[3px] border border-[#2A2A2A] bg-[#3D3D3D] px-1 text-[10.5px] text-[#E6E6E6]"
                >
                  <option value="light">Siang</option>
                  <option value="dark">Malam</option>
                </select>
              </div>
            </div>
          )}

          {/* Kanvas 3D Viewport */}
          <div
            style={{
              backgroundColor:
                session?.viewMode === 'viewfinder'
                  ? `rgba(10, 10, 10, ${cin?.passepartout ?? 0.86})`
                  : '#1D1D1D',
            }}
            ref={vpShellRef}
            className="relative min-h-0 flex-1 overflow-hidden"
          >
            <div ref={viewportRef} className="absolute inset-0 overflow-hidden" />

            {session && stage && proj && (
              <>
                {/* Info Overlay Kiri-Atas persis Blender (`User Perspective` + `(Frame) CameraName`) — saat rekam diganti teks rekam */}
                <div
                  className={`pointer-events-none absolute top-2.5 z-10 ${stage.recLive ? 'hidden' : ''} space-y-0.5 text-[11px] leading-snug drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${
                    session.studioMode === 'animate' && session.viewMode === 'free' && toolShelfOpen
                      ? 'left-[48px]'
                      : 'left-3'
                  }`}
                >
                  <div className="text-[#E0E0E0]">
                    {session.studioMode === 'playtest'
                      ? !playtestHud.follow
                        ? 'Live Sandbox · Spectator'
                        : playtestHud.preset === 'tps'
                          ? 'Live Sandbox · Third Person'
                          : `Live Sandbox · Preset (${playtestHud.preset.toUpperCase()})`
                      : session.studioMode === 'jointlab'
                        ? `Motion Review [${stage.jointLabStore.currentSpec.code}] · ${stage.jointLabStore.currentSpec.title}`
                        : session.studioMode === 'horselab'
                          ? `Horse Model Lab · ${session.file.map.name}`
                          : session.viewMode === 'viewfinder' && activePose
                            ? `Camera Perspective · ${activePose.cameraName} (${Math.round(activePose.focal)}mm)`
                            : 'User Perspective (Spectator)'}
                  </div>
                  {session.studioMode === 'playtest' ? (
                    <div
                      className={
                        !playtestHud.follow || playtestHud.preset === 'tps'
                          ? playtestHud.mouseLook
                            ? 'text-[#57B87B]'
                            : 'text-[#FFAF29]'
                          : 'text-[#9E9E9E]'
                      }
                    >
                      {!playtestHud.follow || playtestHud.preset === 'tps'
                        ? playtestHud.mouseLook
                          ? '[Esc] Unlock Mouse Cursor'
                          : 'Mouse Mode — Click Viewport to Rotate Camera'
                        : 'Fixed Angle Preset (No Rotate / Pan)'}
                    </div>
                  ) : session.studioMode === 'jointlab' ? (
                    <div className="text-[#BDBDBD]">
                      Speed {stage.jointLabStore.playbackRate.toFixed(2)}× · [1-4] Slow-Mo · [Space] Play · [R] Restart
                    </div>
                  ) : session.studioMode === 'horselab' ? (
                    <div className="text-[#BDBDBD]">
                      Coat: {stage.horseLabStore.coatId} · Saddle: {stage.horseLabStore.tack.saddleStyle} · Mane: {stage.horseLabStore.hair.maneStyle}
                    </div>
                  ) : (
                    <div className={selCamHasKeyNow ? 'text-[#FFAF29]' : 'text-[#BDBDBD]'}>
                      ({session.frame}) {session.selectedCamera.name}
                    </div>
                  )}
                </div>

                {/* Left `T` Toolbar khas Blender */}
                {session.studioMode === 'animate' && session.viewMode === 'free' && toolShelfOpen && (
                  <div className="pointer-events-auto absolute left-2 top-2.5 z-20 flex flex-col gap-1 rounded-[4px] border border-[#181818] bg-[#282828]/90 p-1">
                    {(
                      [
                        { id: 'select', Icon: IconCursor, label: 'Select Box' },
                        { id: 'moveEye', Icon: IconMove, label: 'Move Camera (G)' },
                        { id: 'moveTarget', Icon: IconTarget, label: 'Move Aim Target' },
                      ] as const
                    ).map(({ id, Icon, label }) => {
                      const active = session.gizmoMode === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          title={label}
                          onClick={() => session.setGizmoMode(id)}
                          className={`flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-[3px] ${
                            active
                              ? 'bg-[#4772B3] text-white'
                              : 'bg-[#383838] text-[#CCCCCC] hover:bg-[#484848] hover:text-white'
                          }`}
                        >
                          <Icon width={15} height={15} />
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* TOP-RIGHT BLENDER 3D AXIS NAVIGATION GIZMO + ROUND VIEWPORT BUTTONS (TANPA PANNING!) */}
                <div className="pointer-events-none absolute right-2.5 top-2 z-20 flex flex-col items-center gap-1.5">
                  <ViewportAxisGizmo
                    getCamera={() =>
                      session.studioMode === 'animate' && session.viewMode === 'viewfinder'
                        ? stage.camManager.activePersp
                        : stage.engine.cam.camera
                    }
                    onOrbitDelta={(dx, dy) => {
                      if (session.studioMode === 'playtest' && !stage.engine.isPlaytestRotatable()) return;
                      if (
                        session.studioMode === 'animate' &&
                        session.viewMode === 'viewfinder' &&
                        !session.lockCameraToView
                      ) {
                        session.setViewMode('free', false);
                      }
                      stage.engine.cam.orbit(dx, dy);
                    }}
                    onSnapAxis={(axis) => {
                      if (session.studioMode === 'animate' || session.studioMode === 'jointlab') {
                        stage.snapSpectatorOrientation(axis);
                      } else if (stage.engine.isPlaytestRotatable()) {
                        const map: Record<typeof axis, [number, number]> = {
                          x: [Math.PI / 2, 0.2],
                          '-x': [-Math.PI / 2, 0.2],
                          z: [0, 0.2],
                          '-z': [Math.PI, 0.2],
                          y: [0, 1.2],
                          '-y': [0, -0.6],
                        };
                        const [yaw, pitch] = map[axis];
                        stage.engine.cam.setAngles(yaw, pitch, stage.engine.cam.dist, false);
                      }
                    }}
                  />

                  {session.studioMode === 'animate' && (
                    /* Deretan Tombol Bulat Kanan-Atas (`Camera 0`, `Ortho 5`, `PiP` — Panning dihapus!) */
                    <div className="pointer-events-auto flex flex-col items-center gap-1.5">
                      {/* Toggle Active Camera View (`0`) */}
                      <button
                        type="button"
                        onClick={() => session.toggleViewfinder()}
                        title="Toggle Camera View (Numpad 0)"
                        className={`flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-full transition-colors ${
                          session.viewMode === 'viewfinder'
                            ? 'bg-[#4772B3] text-white'
                            : 'bg-[#242424]/80 text-[#D9D9D9] hover:bg-[#3A3A3A]'
                        }`}
                      >
                        <IconCamera width={14} height={14} />
                      </button>

                      {/* Toggle Perspective / Orthographic (`5`) */}
                      <button
                        type="button"
                        onClick={() => {
                          const cur = session.evalCameraAtCurrentFrame(session.selectedCamera.id).projection;
                          session.updateCameraLens(session.selectedCamera.id, {
                            projection: cur === 'perspective' ? 'orthographic' : 'perspective',
                          });
                        }}
                        title="Switch Perspective / Orthographic (Numpad 5)"
                        className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-full bg-[#242424]/80 text-[#D9D9D9] hover:bg-[#3A3A3A]"
                      >
                        <IconGridOrtho width={13} height={13} />
                      </button>

                      {/* Toggle Mini PiP Monitor */}
                      {session.viewMode === 'free' && (
                        <button
                          type="button"
                          onClick={() => session.setShowPiP(!session.showPiP)}
                          title={session.showPiP ? 'Monitor kamera (PiP): NYALA — klik untuk mematikan (viewport lebih ringan)' : 'Monitor kamera (PiP): MATI — klik untuk menyalakan'}
                          className={`flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-full ${
                            session.showPiP
                              ? 'bg-[#4772B3] text-white'
                              : 'bg-[#242424]/80 text-[#D9D9D9] hover:bg-[#3A3A3A]'
                          }`}
                        >
                          <IconPiP width={13} height={13} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Bingkai Viewfinder Blender + Passepartout + Safe Guides */}
                {session.studioMode === 'animate' && session.viewMode === 'viewfinder' && cin && (
                  <div
                    style={{
                      left: `${gateLeft}px`,
                      top: `${gateTop}px`,
                      width: `${gateW}px`,
                      height: `${gateH}px`,
                    }}
                    className={`pointer-events-none absolute z-10 ${
                      session.lockCameraToView
                        ? 'border-[1.5px] border-dashed border-[#FFAF29]'
                        : 'border border-[#969696]/80'
                    }`}
                  >
                    {cin.guides === 'thirds' && (
                      <svg className="h-full w-full" preserveAspectRatio="none">
                        <line x1="33.33%" y1="0" x2="33.33%" y2="100%" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                        <line x1="66.66%" y1="0" x2="66.66%" y2="100%" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                        <line x1="0" y1="33.33%" x2="100%" y2="33.33%" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                        <line x1="0" y1="66.66%" x2="100%" y2="66.66%" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                      </svg>
                    )}
                    {cin.guides === 'golden' && (
                      <svg className="h-full w-full" preserveAspectRatio="none">
                        <line x1="38.2%" y1="0" x2="38.2%" y2="100%" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                        <line x1="61.8%" y1="0" x2="61.8%" y2="100%" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                        <line x1="0" y1="38.2%" x2="100%" y2="38.2%" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                        <line x1="0" y1="61.8%" x2="100%" y2="61.8%" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
                      </svg>
                    )}
                    {cin.guides === 'center' && (
                      <svg className="h-full w-full">
                        <line x1="50%" y1="45%" x2="50%" y2="55%" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
                        <line x1="47%" y1="50%" x2="53%" y2="50%" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
                      </svg>
                    )}
                  </div>
                )}

                {/* PiP Monitor Frame */}
                {session.studioMode === 'animate' && session.viewMode === 'free' && session.showPiP && (
                  <div
                    style={{
                      width: `${pipW}px`,
                      height: `${pipH}px`,
                      right: '14px',
                      bottom: '14px',
                    }}
                    onClick={() => session.setViewMode('viewfinder', false)}
                    title="Click to enter Active Camera View (0)"
                    className="pointer-events-auto absolute z-10 cursor-pointer border border-[#484848] hover:border-[#FFAF29]"
                  >
                    <div className="flex items-center justify-between gap-1 bg-[#1A1A1A]/85 px-2 py-0.5 text-[10px] text-[#E0E0E0]">
                      <span className="truncate">{activePose?.cameraName ?? 'Active Camera'}</span>
                      <span className="flex items-center gap-1.5">
                        <span className="font-mono text-[#9E9E9E]">[0]</span>
                        <button
                          type="button"
                          title="Matikan monitor kamera (tidak dirender lagi, viewport lebih ringan). Nyalakan lagi lewat tombol PiP di kolom ikon kanan atas."
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            session.setShowPiP(false);
                          }}
                          className="flex h-[14px] w-[14px] cursor-pointer items-center justify-center rounded-[2px] bg-[#3A3A3A] text-[10px] leading-none text-[#DDD] hover:bg-[#B33A3A] hover:text-white"
                        >
                          ✕
                        </button>
                      </span>
                    </div>
                  </div>
                )}

                {/* Detektor & Log Anomali Biomekanis Naik–Turun Kuda Real-Time (Layar + File logs/mount_anomalies.log) */}
                <MountAnomalyOverlay visible={session.studioMode === 'playtest' || session.studioMode === 'jointlab'} />

                {/* Perekam Input Keyboard Playtest (Opt-In, Harus Klik Aktifkan / F8 Dulu!) */}
                {/* Rekam langsung di scene: hitung mundur, HUD REC, notifikasi hasil */}
                {session.studioMode === 'animate' && studio && (
                  <SceneRecOverlay session={session} stage={stage!} left={session.viewMode === 'free' && toolShelfOpen ? 58 : 12} />
                )}

                {(session.studioMode === 'playtest' || !!stage?.recLive) && studio && (
                  <>
                    {session.studioMode === 'playtest' && <PlaytestInputLogOverlay engine={studio.engine} />}
                    {session.studioMode === 'playtest' && <TakeRecorderOverlay session={session} stage={stage!} />}

                    {/* HUD masinis kereta No. 27 */}
                    {playtestHud.train?.driving && (
                      <div
                        className={`pointer-events-none absolute z-20 flex w-[260px] flex-col gap-[4px] rounded-[6px] bg-[#181818]/90 p-[8px] text-[11px] text-[#E6E6E6] ${
                          // rekam di scene: panel masinis ditumpuk di bawah teks rekam (kolom kiri), tidak menimpanya
                          stage?.recLive ? `${session.viewMode === 'free' && toolShelfOpen ? 'left-[58px]' : 'left-3'} top-[104px]` : 'left-1/2 top-3 -translate-x-1/2'
                        }`}
                      >
                        <div className="flex items-center justify-between px-[2px]">
                          <span>Kereta No. 27</span>
                          <span className="tabular-nums">
                            {Math.abs(playtestHud.train.speedKmh)} km/h{playtestHud.train.speedKmh < 0 ? ' mundur' : ''}
                          </span>
                        </div>
                        <div className="flex flex-col gap-px">
                          {(
                            [
                              ['Gas', Math.max(0, playtestHud.train.throttle), 'top'],
                              ['Mundur', Math.max(0, -playtestHud.train.throttle), 'mid'],
                              ['Rem', Math.min(1, playtestHud.train.brake), 'bot'],
                            ] as const
                          ).map(([label, v, j]) => (
                            <div
                              key={label}
                              className={`relative h-[20px] overflow-hidden bg-[#545454] ${j === 'top' ? 'rounded-t-[4px]' : j === 'bot' ? 'rounded-b-[4px]' : ''}`}
                            >
                              <div className="absolute inset-y-0 left-0 bg-[#4772B3]" style={{ width: `${v * 100}%` }} />
                              <div className="relative flex h-full items-center justify-between px-[10px]">
                                <span>{label}</span>
                                <span className="tabular-nums">{Math.round(v * 100)}%</span>
                              </div>
                            </div>
                          ))}
                        </div>
                        {playtestHud.train.nextStop && (
                          <div className="px-[2px] text-[#CFCFCF]">
                            Stasiun berikut: {playtestHud.train.nextStop}
                            {playtestHud.train.nextStopM !== null && ` · ${playtestHud.train.nextStopM >= 1000 ? (playtestHud.train.nextStopM / 1000).toFixed(1) + ' km' : playtestHud.train.nextStopM + ' m'}`}
                          </div>
                        )}
                        {playtestHud.train.notice && <div className="px-[2px] text-[#E6A23C]">{playtestHud.train.notice}</div>}
                      </div>
                    )}

                    {/* HUD kendaraan (mengemudi) / prompt naik kendaraan */}
                    {playtestHud.vehicle ? (
                      <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-[6px] border border-[#333] bg-[#141414]/90 px-3 py-2 text-[#E6E6E6] shadow-lg">
                        <div className="flex items-baseline gap-3">
                          <span className="text-[11px] font-semibold text-[#F2B705]">{playtestHud.vehicle.label}</span>
                          <span className="text-[22px] font-bold tabular-nums">{playtestHud.vehicle.speedKmh}</span>
                          <span className="text-[11px] text-[#9A9A9A]">km/h</span>
                          <span className="rounded bg-[#2A2A2A] px-1.5 text-[12px] font-bold tabular-nums">{playtestHud.vehicle.gear}</span>
                          {playtestHud.vehicle.kind !== 'excavator' && <span className="text-[11px] tabular-nums text-[#9A9A9A]">{playtestHud.vehicle.rpm} rpm</span>}
                          {playtestHud.vehicle.kind !== 'pickup' && <span className="text-[11px] tabular-nums">Muatan {playtestHud.vehicle.payloadT} t</span>}
                          <span className="text-[11px] text-[#BDBDBD]">{playtestHud.vehicle.extra}</span>
                        </div>
                        <div className="mt-1 text-[10.5px] text-[#9A9A9A]">{playtestHud.vehicle.hint}</div>
                      </div>
                    ) : null}

                    {playtestHud.follow && playtestHud.supplyJump && (
                      <SupplyJumpHint jump={playtestHud.supplyJump} />
                    )}
                    {/* HUD Kontekstual Playtest minimalis — tanpa tombol duplikat atau emoji */}
                    {playtestHud.follow && (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="pointer-events-auto absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-[6px] bg-[#181818]/90 px-[6px] py-[4px] text-[11px] text-[#E6E6E6]"
                      >
                        {playtestHud.train?.driving ? (
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="text-[#E6E6E6]">Masinis No. 27</span>
                            <button
                              type="button"
                              onClick={() => studio.engine.interact()}
                              className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[#E6E6E6] hover:bg-[#656565]"
                            >
                              [E] Turun
                            </button>
                          </div>
                        ) : playtestHud.train?.near ? (
                          <button
                            type="button"
                            onClick={() => studio.engine.interact()}
                            className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
                          >
                            [E] Kemudikan kereta
                          </button>
                        ) : playtestHud.riderState !== 'none' ? (
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="text-[#E6E6E6]">{playtestHud.vehicle?.label ?? 'Kendaraan'}</span>
                            <span className="text-[#BDBDBD]">
                              {playtestHud.riderState === 'approach'
                                ? 'jalan ke kendaraan…'
                                : playtestHud.riderState === 'boarding'
                                  ? 'naik…'
                                  : playtestHud.riderState === 'exiting'
                                    ? 'turun…'
                                    : `${playtestHud.vehicle?.speedKmh ?? 0} km/h · ${playtestHud.vehicle?.gear ?? ''}`}
                            </span>
                            {playtestHud.riderState === 'seated' && (
                              <button
                                type="button"
                                onClick={() => studio.engine.interact()}
                                className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[#E6E6E6] hover:bg-[#656565]"
                              >
                                [E] Turun
                              </button>
                            )}
                          </div>
                        ) : playtestHud.actorMode === 'human' && playtestHud.vehicleNear && playtestHud.rideState === 'unmounted' ? (
                          <button
                            type="button"
                            onClick={() => studio.engine.interact()}
                            className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
                          >
                            [E] Naik {playtestHud.vehicleNear}
                          </button>
                        ) : playtestHud.actorMode === 'human' ? (
                          playtestHud.rideState === 'mounted' || playtestHud.rideState === 'dismount_braking' ? (
                            <div className="flex items-center gap-2 text-[11px]">
                              <button
                                type="button"
                                onClick={() => studio.engine.interactMountOrDismount()}
                                className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[#E6E6E6] hover:bg-[#656565]"
                              >
                                {playtestHud.rideState === 'dismount_braking' ? 'Dismounting...' : '[E] Dismount'}
                              </button>
                              <span className="font-medium text-[#E6E6E6]">
                                {playtestHud.horseGait.toUpperCase()}
                              </span>
                              <div className="relative h-1.5 w-20 overflow-hidden rounded-full bg-[#333333]">
                                <div
                                  style={{ width: `${Math.round(playtestHud.horsePaceProgress * 100)}%` }}
                                  className="h-full bg-[#4772B3] transition-[width] duration-75"
                                />
                              </div>
                              <span className="w-7 text-right text-[#A1A1AA]">
                                {Math.round(playtestHud.horsePaceProgress * 100)}%
                              </span>
                            </div>
                          ) : playtestHud.rideState === 'approaching' || playtestHud.rideState === 'running_mount' ? (
                            <button
                              type="button"
                              onClick={() => studio.engine.interactMountOrDismount()}
                              className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6]"
                            >
                              {playtestHud.rideState === 'running_mount'
                                ? `Mounting... (${playtestHud.horseDist.toFixed(1)}m)`
                                : `Approaching Horse (${playtestHud.horseDist.toFixed(1)}m · [E] Cancel)`}
                            </button>
                          ) : playtestHud.horseLocked ? (
                            <span className="px-[4px] text-[11px] text-[#CFCFCF]">Jalan kaki · tidak ada kuda di dekat subjek</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => studio.engine.interactMountOrDismount()}
                              className="cursor-pointer flex h-[20px] items-center rounded-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
                            >
                              {playtestHud.canMount
                                ? `[E] Mount Horse (${playtestHud.horseDist.toFixed(1)}m)`
                                : `[E] Call & Mount (${playtestHud.horseDist.toFixed(1)}m)`}
                            </button>
                          )
                        ) : (
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="text-[#9E9E9E]">Horse</span>
                            <span className="font-medium text-[#E6E6E6]">
                              {playtestHud.horseGait.toUpperCase()}
                            </span>
                            <div className="relative h-1.5 w-20 overflow-hidden rounded-full bg-[#333333]">
                              <div
                                style={{ width: `${Math.round(playtestHud.horsePaceProgress * 100)}%` }}
                                className="h-full bg-[#4772B3] transition-[width] duration-75"
                              />
                            </div>
                            <span className="w-7 text-right text-[#A1A1AA]">
                              {Math.round(playtestHud.horsePaceProgress * 100)}%
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {/* Progres Render Film */}
                {stage?.renderJob && stage.renderJob.state !== 'cancelled' && (
                  <div className="pointer-events-auto absolute left-1/2 top-3 z-40 -translate-x-1/2 rounded-[4px] border border-[#3A3A3A] bg-[#161616]/92 px-3 py-2 text-[11.5px] text-[#EAEAEA] shadow-lg">
                    <div className="flex items-center gap-3">
                      <span className="font-semibold">Render Film</span>
                      <span className="font-mono text-[#BDBDBD]">
                        {stage.renderJob.globalIndex}/{stage.renderJob.total} · {(stage.renderJob.progress * 100).toFixed(1)}%
                        {stage.renderJob.state === 'rendering' && ` · ETA ${Math.round(stage.renderJob.etaSec / 60)}m`}
                      </span>
                      {['rendering', 'audio'].includes(stage.renderJob.state) ? (
                        <button
                          type="button"
                          onClick={() => stage.renderJob?.cancel()}
                          className="cursor-pointer rounded bg-[#4A1D1D] px-1.5 py-0.5 text-[10px] text-[#FCA5A5] hover:bg-[#5E2525]"
                        >
                          Batal
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            stage.renderJob = null;
                            session?.notify();
                          }}
                          className="cursor-pointer rounded bg-[#333] px-1.5 py-0.5 text-[10px] hover:bg-[#444]"
                        >
                          Tutup
                        </button>
                      )}
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded bg-[#333]">
                      <div className="h-full bg-[#C9853F]" style={{ width: `${stage.renderJob.progress * 100}%` }} />
                    </div>
                    {stage.renderJob.message && <div className="mt-1 max-w-[520px] truncate text-[10.5px] text-[#A1A1AA]">{stage.renderJob.message}</div>}
                  </div>
                )}

                <MapLoadOverlay engine={studio?.engine ?? null} />

                {session.pickMode && (
                  <div className="pointer-events-none absolute left-1/2 top-11 z-30 -translate-x-1/2 rounded-[3px] bg-[#4772B3] px-2.5 py-1 text-[11px] font-semibold text-white shadow">
                    EYEDROPPER — klik objek / mesh di viewport untuk {session.pickMode.purpose === 'track' ? 'target Track/Follow' : 'Focus Object'} · Esc = batal
                  </div>
                )}

                {/* Status Spectator / Record / Pratinjau kamera */}
                {session.studioMode === 'animate' && !session.playing && (session.spectatorPositioning || session.previewActive || session.autoKey) && (() => {
                  const camId = session.activeCameraAtPlayhead.id;
                  const onKey = (['transform', 'lens', 'shake', 'optics'] as const).some((c) => session.hasKeyAtFrame(camId, c));
                  const [txt, col] = session.autoKey
                    ? [`● REC — perubahan dicatat di frame ${session.frame} (${onKey ? 'memperbarui key yang ada' : 'key baru'})`, '#C0392B']
                    : session.previewActive
                      ? ['PRATINJAU — belum tercatat · Play / geser playhead = batal · klik REC = simpan', '#C9853F']
                      : ['SPECTATOR — W/A/S/D gerak · Space naik · Alt turun · Shift cepat · seret mouse = arah bidik', '#4772B3'];
                  return (
                    <div className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-[3px] px-2.5 py-1 text-[11px] font-semibold text-white shadow" style={{ background: col }}>
                      {txt}
                    </div>
                  );
                })()}

                {/* Subtitle Dialog */}
                {activeSubtitle && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center px-8">
                    <div className="rounded-[3px] border border-[#363636] bg-[#141414]/88 px-3.5 py-1 text-center text-[12.5px] text-[#F2F2F2]">
                      {subtitleSpeaker && (
                        <span className="mr-1.5 font-semibold text-[#D9D9D9]">{subtitleSpeaker}:</span>
                      )}
                      <span>{activeSubtitle.text}</span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* LAYOUT PORTRAIT: splitter kiri-kanan + timeline mengisi kolom tengah setinggi penuh */}
        {portraitLayout && session && stage && (
          <>
            <div
              title="Geser untuk mengatur lebar viewport / timeline"
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                const startX = e.clientX;
                const startW = vpColW;
                const el = e.currentTarget;
                el.setPointerCapture(e.pointerId);
                const onMove = (ev: PointerEvent) => {
                  setPortraitVpWidth(Math.max(260, Math.round(startW + (ev.clientX - startX))));
                };
                const onUp = (ev: PointerEvent) => {
                  if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
                  el.removeEventListener('pointermove', onMove);
                  el.removeEventListener('pointerup', onUp);
                };
                el.addEventListener('pointermove', onMove);
                el.addEventListener('pointerup', onUp);
              }}
              className="w-[3px] shrink-0 cursor-ew-resize bg-[#161616] hover:bg-[#4772B3]"
            />
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              {rightOpen && (
                <>
                  <div className="flex min-h-0 flex-1 overflow-hidden">
                    <RightInspector
                      session={session}
                      stage={stage}
                      widthPx={rightWidth}
                      activeTab={inspectorTab}
                      setActiveTab={setInspectorTab}
                      fill
                    />
                  </div>
                  <div
                    title="Drag to resize Timeline height"
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      const startY = e.clientY;
                      const startH = timelineHeight;
                      const el = e.currentTarget;
                      el.setPointerCapture(e.pointerId);
                      const onMove = (ev: PointerEvent) => {
                        setTimelineHeight(Math.max(150, Math.min(Math.round(window.innerHeight * 0.8), startH - (ev.clientY - startY))));
                      };
                      const onUp = (ev: PointerEvent) => {
                        if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
                        el.removeEventListener('pointermove', onMove);
                        el.removeEventListener('pointerup', onUp);
                      };
                      el.addEventListener('pointermove', onMove);
                      el.addEventListener('pointerup', onUp);
                    }}
                    className="h-[3px] shrink-0 cursor-ns-resize bg-[#161616] hover:bg-[#4772B3]"
                  />
                </>
              )}
              <CameraTimeline
                session={session}
                stage={stage}
                editorMode={timelineMode}
                setEditorMode={setTimelineMode}
                onOpenInspectorTab={(t) => {
                  setRightOpen(true);
                  setInspectorTab(t);
                }}
                heightPx={timelineHeight}
                fill={!rightOpen}
              />
            </div>
          </>
        )}

        {/* VERTICAL SPLITTER + RIGHT BLENDER SIDEBAR */}
        {rightOpen && session && stage && !portraitLayout && (
          <>
            <div
              title="Drag to resize Right Sidebar width"
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                const startX = e.clientX;
                const startW = rightWidth;
                const el = e.currentTarget;
                el.setPointerCapture(e.pointerId);
                const onMove = (ev: PointerEvent) => {
                  setRightWidth(Math.max(285, Math.min(480, startW - (ev.clientX - startX))));
                };
                const onUp = (ev: PointerEvent) => {
                  if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
                  el.removeEventListener('pointermove', onMove);
                  el.removeEventListener('pointerup', onUp);
                };
                el.addEventListener('pointermove', onMove);
                el.addEventListener('pointerup', onUp);
              }}
              className="w-[3px] shrink-0 cursor-ew-resize bg-[#161616] hover:bg-[#4772B3]"
            />

            {session.studioMode === 'playtest' ? (
              <PlaytestInspector
                engine={studio.engine}
                session={session}
                widthPx={rightWidth}
              />
            ) : session.studioMode === 'horselab' ? (
              <HorseLabInspector
                store={stage.horseLabStore}
                widthPx={rightWidth}
              />
            ) : session.studioMode === 'jointlab' ? (
              <JointLabInspector
                store={stage.jointLabStore}
                terrain={studio.engine.terrain}
                widthPx={rightWidth}
              />
            ) : (
              <RightInspector
                session={session}
                stage={stage}
                widthPx={rightWidth}
                activeTab={inspectorTab}
                setActiveTab={setInspectorTab}
              />
            )}
          </>
        )}
      </div>

      {/* ═══════════════════════ 3. HORIZONTAL SPLITTER + BOTTOM TIMELINE / SEEK BAR ═══════════════════════ */}
      {session && stage && session.studioMode === 'jointlab' && (
        <JointLabTimeline
          store={stage.jointLabStore}
          terrain={studio.engine.terrain}
          onFocusCharacter={() => stage.jointLabStage.focusCameraOnCharacterNow()}
        />
      )}

      {session && stage && session.studioMode === 'animate' && !portraitLayout && (
        <>
          <div
            title="Drag to resize Timeline height"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              const startY = e.clientY;
              const startH = timelineHeight;
              const el = e.currentTarget;
              el.setPointerCapture(e.pointerId);
              const onMove = (ev: PointerEvent) => {
                setTimelineHeight(Math.max(150, Math.min(Math.round(window.innerHeight * 0.75), startH - (ev.clientY - startY))));
              };
              const onUp = (ev: PointerEvent) => {
                if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
                el.removeEventListener('pointermove', onMove);
                el.removeEventListener('pointerup', onUp);
              };
              el.addEventListener('pointermove', onMove);
              el.addEventListener('pointerup', onUp);
            }}
            className="h-[3px] shrink-0 cursor-ns-resize bg-[#161616] hover:bg-[#4772B3]"
          />

          <CameraTimeline
            session={session}
            stage={stage}
            editorMode={timelineMode}
            setEditorMode={setTimelineMode}
            onOpenInspectorTab={(t) => {
              setRightOpen(true);
              setInspectorTab(t);
            }}
            heightPx={timelineHeight}
          />
        </>
      )}

      {/* ═══════════════════════ 4. BLENDER BOTTOM STATUS BAR (`22px`, `#181818`) ═══════════════════════ */}
      <footer className="flex h-[22px] shrink-0 items-center justify-between border-t border-[#111111] bg-[#181818] px-3 text-[10.5px] text-[#9E9E9E]">
        <div className="flex items-center gap-4 truncate">
          {session?.studioMode === 'horselab' ? (
            <>
              <span>[MMB / RMB Drag] Putar Orbit 360°</span>
              <span>[Scroll] Zoom Dekat/Jauh</span>
              <span>[WASD + E/Q] Geser Fokus</span>
              <span>[Sidebar Kanan] Gaya Tungkai Stickman · Pelana · Pose</span>
            </>
          ) : session?.studioMode === 'jointlab' ? (
            <>
              <span>[1] 0.1x SlowMo</span>
              <span>[2] 0.2x</span>
              <span>[3] 0.5x</span>
              <span>[4] 1.0x</span>
              <span>[Space] Play/Pause</span>
              <span>[←/→] -/+0.02s</span>
              <span>[R] Ulang Case</span>
              <span>[Scroll] Zoom Jarak</span>
              <span>[RMB/MMB + WASD] Kamera Bebas</span>
            </>
          ) : session?.studioMode === 'playtest' ? (
            !playtestHud.follow ? (
              <>
                <span>[Mouse] Rotate Spectator</span>
                <span>[Esc] Unlock Mouse</span>
                <span>[Click 3D] Resume Rotate</span>
                <span>[WASD + E/Q] Fly</span>
                <span>[Shift] Fast Fly</span>
                <span>[Scroll] Fly Speed</span>
              </>
            ) : playtestHud.train?.driving ? (
              <>
                <span>[W] Gas</span>
                <span>[S] Rem / Mundur</span>
                <span>[Space] Rem Darurat</span>
                <span>[H] Peluit</span>
                <span>[E] Turun (saat berhenti)</span>
                <span>[F9] Rekam Take</span>
                <span>[Scroll] Jarak Kamera</span>
              </>
            ) : playtestHud.vehicle && playtestHud.riderState === 'seated' ? (
              playtestHud.vehicle.kind === 'excavator' ? (
                <>
                  <span>[W/S] Jalan</span>
                  <span>[A/D] Belok</span>
                  <span>[I/K] Boom</span>
                  <span>[J/L] Swing</span>
                  <span>[U/O] Stick</span>
                  <span>[N/M] Bucket</span>
                  <span>[E] Turun</span>
                  <span>[V] Ganti Objek</span>
                </>
              ) : (
                <>
                  <span>[W] Gas</span>
                  <span>[S] Rem / Mundur</span>
                  <span>[A/D] Setir</span>
                  <span>[Space] Rem Tangan</span>
                  {playtestHud.vehicle.kind === 'truck' && <span>[B/N] Bak Naik/Turun</span>}
                  <span>[E] Turun</span>
                  <span>[V] Ganti Objek</span>
                  <span>[Scroll] Jarak Kamera</span>
                </>
              )
            ) : playtestHud.preset === 'tps' ? (
              <>
                <span>[V] Ganti Objek (Manusia/Kuda/Kendaraan)</span>
                <span>[E] Naik/Turun Kuda & Kendaraan</span>
                <span>[H] Siul Kuda</span>
                <span>[WASD] Move</span>
                <span>[Ctrl] Walk · [Shift] Sprint/Gallop</span>
                <span>[Space] Jump / Rear-Up</span>
                <span>[C] Jongkok (+Shift lari) · [X] Mengendap · [F] Duduk · [R] Nyender</span>
                <span>[Scroll] Jarak Kamera</span>
              </>
            ) : (
              <>
                <span>[WASD] Move Player</span>
                <span>[Shift] Sprint</span>
                <span>[Space] Jump</span>
                <span>[C] Jongkok (+Shift lari) · [X] Mengendap · [F] Duduk · [R] Nyender</span>
                <span>[LMB] Click Floor / Grab Body</span>
                <span>Preset Angle Locked (No Rotate / Pan)</span>
              </>
            )
          ) : (
            <>
              <span>[LMB] Select / Gizmo</span>
              <span>[MMB / RMB] Rotate Spectator</span>
              <span>[WASD + E/Q] Fly Spectator</span>
              <span>[Shift] Fast Fly</span>
              <span>[0] Camera View</span>
              <span>[Ctrl+Alt+0] Align Cam</span>
              <span>[I] Insert Key</span>
            </>
          )}
        </div>
        {session && proj && (
          <div className="flex shrink-0 items-center gap-3 font-mono text-[10px] text-[#8E8E8E]">
            <span>{session.file.map.name}</span>
            <span>|</span>
            <span>Cams: {session.cameras.length}</span>
            <span>|</span>
            <span>Cast: {proj.aiStage.actors.length}</span>
            <span>|</span>
            <FpsLabel engine={studio?.engine ?? null} />
            <span>|</span>
            <span>Rigmo Max 2.0</span>
          </div>
        )}
      </footer>
    </div>
  );
}

export default App;
