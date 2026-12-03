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
import { ASPECTS, Engine, type CameraPresetId } from './sim/engine';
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
  IconLock,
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
import { CameraTimeline } from './studio/ui/CameraTimeline';
import { HorseLabInspector } from './studio/horseLab/HorseLabInspector';
import type { HorseLabStore } from './studio/horseLab/horseLabStage3D';
import { JointLabInspector } from './studio/jointLab/JointLabInspector';
import { JointLabTimeline } from './studio/jointLab/JointLabTimeline';
import type { JointLabStore } from './studio/jointLab/jointLabCases';
import { PlaytestInspector } from './studio/ui/PlaytestInspector';
import { PlaytestInputLogOverlay } from './studio/ui/PlaytestInputLogOverlay';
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
type TopMenuId = 'file' | 'edit' | 'view' | 'add' | 'vpView' | null;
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
  const [timelineHeight, setTimelineHeight] = useState<number>(() => initUi.timelineHeight ?? 248);
  const [postFxFree, setPostFxFree] = useState<boolean>(() => initUi.postFxFree ?? false);
  const [shadingSphere, setShadingSphere] = useState<ShadingSphereId>(() => initUi.shadingSphere ?? 'solid');
  const [fpsDisplay, setFpsDisplay] = useState(60);
  const [playtestHud, setPlaytestHud] = useState<{
    mouseLook: boolean;
    follow: boolean;
    preset: CameraPresetId;
    actorMode: 'human' | 'horse';
    rideState: string;
    canMount: boolean;
    horseDist: number;
    horseGait: string;
    horsePaceProgress: number;
  }>({
    mouseLook: false,
    follow: true,
    preset: 'tps',
    actorMode: 'human',
    rideState: 'unmounted',
    canMount: false,
    horseDist: 2.0,
    horseGait: 'idle',
    horsePaceProgress: 0,
  });
  const [vpSize, setVpSize] = useState({ w: 1280, h: 720 });

  useEffect(() => {
    if (!openMenu) return;
    const close = () => setOpenMenu(null);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [openMenu]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const engine = new Engine(el);
    const session = new RigmoSession();
    // Sinkronkan workspace tersimpan dengan studioMode session agar refresh tetap konsisten 100%
    const savedUi = loadAppUi();
    if (savedUi.workspace === 'playtest' && session.studioMode !== 'playtest') {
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
    stage.previewPostFxInFree = !!savedUi.postFxFree;
    if (savedUi.shadingSphere === 'wire') {
      engine.scene.overrideMaterial = null;
    }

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

    const inst = { engine, session, stage };
    studioRef.current = inst;
    setStudio(inst);

    const ro = new ResizeObserver(() => {
      setVpSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 });
      engine.layout();
    });
    ro.observe(el);
    setVpSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 });

    const syncHud = () => {
      const tel = engine.getTelemetry();
      const s = engine.getSettings();
      setFpsDisplay(tel.fps);
      setPlaytestHud({
        mouseLook: tel.mouseLookActive,
        follow: s.follow,
        preset: s.cameraPreset,
        actorMode: tel.playtestMode,
        rideState: tel.rideState,
        canMount: tel.canMountHorse,
        horseDist: tel.horseDistance,
        horseGait: tel.horseGait,
        horsePaceProgress: tel.horsePaceProgress,
      });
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
      const u1 = studio.session.subscribe(cb);
      const u2 = studio.stage.jointLabStore.subscribe(cb);
      const u3 = studio.stage.horseLabStore.subscribe(cb);
      return () => {
        u1();
        u2();
        u3();
      };
    },
    [studio]
  );
  const getSnap = () =>
    studio
      ? `${studio.session.file.savedAt}|${studio.session.file.activeProjectId}|${studio.session.exactFrame.toFixed(2)}|${
          studio.session.playing
        }|${studio.session.viewMode}|${studio.session.studioMode}|${studio.session.lockCameraToView}|${
          studio.session.showPiP
        }|${studio.session.showOverlays}|${studio.session.gizmoMode}|${studio.session.autoKey}|${
          studio.session.selectedCameraId
        }|${JSON.stringify(studio.session.selectedItem)}|${JSON.stringify(
          studio.session.project.cinematography
        )}|${studio.session.file.projects.length}|${studio.session.file.map.theme}|${
          studio.stage.jointLabStore.selectedCaseId
        }|${studio.stage.horseLabStore.getSnapshotKey()}`
      : 'init';
  useSyncExternalStore(subscribe, getSnap);

  useEffect(() => {
    studio?.engine.layout();
  }, [studio, rightOpen, rightWidth, timelineHeight]);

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
        postFxFree,
        shadingSphere,
      };
      localStorage.setItem(APP_UI_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Abaikan
    }
  }, [workspace, rightOpen, rightWidth, toolShelfOpen, inspectorTab, timelineMode, timelineHeight, postFxFree, shadingSphere]);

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
        setTimelineHeight(252);
      } else if (ws === 'curves') {
        setTimelineMode('graph');
        setTimelineHeight(290);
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
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (session.copySelectedKey()) e.preventDefault();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (session.pasteKeyAtPlayhead()) e.preventDefault();
        return;
      }
      if (e.shiftKey && e.key.toLowerCase() === 'd' && session.selectedItem?.kind === 'camKey') {
        e.preventDefault();
        session.duplicateSelectedKey(12);
        return;
      }
      if (e.shiftKey && e.key.toLowerCase() === 'a' && session.studioMode === 'animate') {
        e.preventDefault();
        const cp = stage.engine.cam.camera.position;
        const tgt = stage.engine.cam.sTarget;
        session.addCamera(
          [+cp.x.toFixed(2), +cp.y.toFixed(2), +cp.z.toFixed(2)],
          [+tgt.x.toFixed(2), +tgt.y.toFixed(2), +tgt.z.toFixed(2)],
          35
        );
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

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
      } else if (e.key === ' ' && session.studioMode === 'animate') {
        // Bila tidak sedang menahan klik kanan terbang, Space menjalankan Play/Pause Timeline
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
        if (session.selectedItem) {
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

  const session = studio?.session;
  const stage = studio?.stage;
  const proj = session?.project;

  const cin = proj?.cinematography;
  const ar = cin ? ASPECTS[cin.aspect] : null;
  let gateW = vpSize.w;
  let gateH = vpSize.h;
  if (ar && session?.viewMode === 'viewfinder') {
    if (vpSize.w / vpSize.h > ar) gateW = Math.round(vpSize.h * ar);
    else gateH = Math.round(vpSize.w / ar);
  }
  const gateLeft = Math.round((vpSize.w - gateW) / 2);
  const gateTop = Math.round((vpSize.h - gateH) / 2);

  const pipW = Math.round(Math.min(288, Math.max(180, vpSize.w * 0.25)));
  const pipH = Math.round((pipW * 9) / 16);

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
    BUILTIN_PACKS.find(
      (bp) =>
        (bp.id === 'town' && session?.file.map.id === 'town') ||
        (bp.id === 'arena' && session?.file.map.id === 'arena') ||
        (bp.id === 'minimarket' && session?.file.map.id === 'rigmo_mart_night')
    )?.id ?? '';

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#161616] text-[#E6E6E6]">
      {/* ═══════════════════════ 1. BLENDER 4.2 TOPBAR (MENUS + WORKSPACE TABS + SCENE PILLS) ═══════════════════════ */}
      <header className="relative z-40 flex h-[27px] shrink-0 items-center justify-between bg-[#181818] px-2 text-[11.5px]">
        {/* Kiri: Logo + Native Menus + Workspace Tabs */}
        <div className="flex h-full items-center gap-1">
          <div className="flex items-center gap-1.5 px-1.5 font-medium text-[#EAEAEA]">
            <IconBlenderLogo width={15} height={15} />
            <span>Rigmo Max</span>
          </div>

          {/* Native Dropdown Menus ala Blender (`File`, `Edit`, `View`, `Add`) */}
          {session && stage && (
            <div onPointerDown={(e) => e.stopPropagation()} className="relative flex items-center">
              {(
                [
                  { id: 'file', label: 'File' },
                  { id: 'edit', label: 'Edit' },
                  { id: 'view', label: 'View' },
                  { id: 'add', label: 'Add' },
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

              {openMenu === 'file' && (
                <div className="absolute left-0 top-[24px] w-[230px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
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
                  <div className="px-3 py-0.5 text-[10px] text-[#969696]">Built-in Map Packs</div>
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
                <div className="absolute left-[38px] top-[24px] w-[210px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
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

              {openMenu === 'view' && (
                <div className="absolute left-[76px] top-[24px] w-[240px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      session.toggleViewfinder();
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3]"
                  >
                    <span>Toggle Active Camera</span>
                    <span className="font-mono text-[10px] text-[#9E9E9E]">Numpad 0</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stage.alignSelectedCameraToWorkView();
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3]"
                  >
                    <span>Align Active Camera to View</span>
                    <span className="font-mono text-[10px] text-[#9E9E9E]">Ctrl+Alt+0</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stage.focusWorkCameraOnCameraEntity(session.selectedCamera.id);
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3]"
                  >
                    <span>Go to Selected Camera</span>
                    <span className="font-mono text-[10px] text-[#9E9E9E]">.</span>
                  </button>
                  <div className="my-1 h-[1px] bg-[#383838]" />
                  <button
                    type="button"
                    onClick={() => {
                      setToolShelfOpen((v) => !v);
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3]"
                  >
                    <span>Toggle Toolbar</span>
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
                    <span>Toggle Sidebar</span>
                    <span className="font-mono text-[10px] text-[#9E9E9E]">N</span>
                  </button>
                </div>
              )}

              {openMenu === 'add' && (
                <div className="absolute left-[118px] top-[24px] w-[210px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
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
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3]"
                  >
                    <span>Camera (at Current View)</span>
                    <span className="font-mono text-[10px] text-[#9E9E9E]">Shift+A</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      session.splitShotAtPlayhead(true);
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3]"
                  >
                    <span>Split Shot + New Camera</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      session.createProject();
                      setOpenMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1.5 hover:bg-[#4772B3]"
                  >
                    <span>New Scene in Map</span>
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

          {/* BLENDER WORKSPACE TABS */}
          <div className="ml-3 flex h-full items-end gap-[2px]">
            {(
              [
                { id: 'layout', label: 'Layout' },
                { id: 'cinema', label: 'Cinematography' },
                { id: 'curves', label: 'Graph & Curves' },
                { id: 'playtest', label: 'Playtest' },
                { id: 'jointlab', label: '★ Motion Review Lab' },
                { id: 'horselab', label: '🐎 Horse Model Lab' },
              ] as Array<{ id: WorkspaceId; label: string }>
            ).map((ws) => {
              const active = workspace === ws.id;
              const isSpecial = ws.id === 'jointlab' || ws.id === 'horselab';
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => switchWorkspace(ws.id)}
                  className={`h-[23px] cursor-pointer rounded-t-[4px] px-3 text-[11.5px] transition-colors ${
                    active
                      ? ws.id === 'horselab'
                        ? 'bg-[#059669] font-semibold text-white'
                        : isSpecial
                        ? 'bg-[#B45309] font-semibold text-white'
                        : 'bg-[#2D2D2D] font-medium text-white'
                      : ws.id === 'horselab'
                      ? 'bg-[#15382B] font-medium text-[#6EE7B7] hover:bg-[#1E4E3C] hover:text-white'
                      : isSpecial
                      ? 'bg-[#3A2614] font-medium text-[#FCD34D] hover:bg-[#52351B] hover:text-white'
                      : 'bg-[#202020] text-[#9E9E9E] hover:bg-[#262626] hover:text-[#DFDFDF]'
                  }`}
                >
                  {ws.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Kanan: Blender Data-Block Selectors (`Map` & `Scene`) */}
        {session && proj && (
          <div className="flex items-center gap-2">
            {/* Map Pack Data-Block */}
            <div className="flex h-[20px] items-center rounded-[3px] bg-[#282828] px-2 text-[11px] border border-[#333]">
              <span className="mr-1.5 text-[#969696]">Map:</span>
              <select
                value={activeBuiltinId}
                onChange={(e) => {
                  const id = e.target.value as (typeof BUILTIN_PACKS)[number]['id'];
                  if (id) session.loadBuiltinPack(id);
                }}
                className="cursor-pointer bg-transparent text-[#EAEAEA] outline-none"
              >
                {!activeBuiltinId && (
                  <option value="" className="bg-[#242424]">
                    {session.file.map.name} (.rigmo)
                  </option>
                )}
                {BUILTIN_PACKS.map((bp) => (
                  <option key={bp.id} value={bp.id} className="bg-[#242424]">
                    {bp.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Blender Scene Data-Block (`[Icon] SceneName [Dup] [+]`) */}
            <div className="flex h-[20px] items-center overflow-hidden rounded-[3px] border border-[#333] bg-[#282828] text-[11px]">
              <span className="flex h-full items-center bg-[#323232] px-1.5 text-[#D9D9D9]">
                <IconScene width={12} height={12} />
              </span>
              <select
                value={proj.id}
                onChange={(e) => {
                  session.selectProject(e.target.value);
                  if (session.studioMode === 'playtest') {
                    session.setStudioMode('animate');
                    setWorkspace('cinema');
                  }
                }}
                className="max-w-[200px] cursor-pointer bg-transparent px-2 text-[#EAEAEA] outline-none"
              >
                {session.file.projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#242424]">
                    {p.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => session.duplicateProject(proj.id)}
                title="Duplicate Scene"
                className="flex h-full w-[20px] cursor-pointer items-center justify-center border-l border-[#383838] text-[#BDBDBD] hover:bg-[#3E3E3E] hover:text-white"
              >
                <IconDuplicate width={11} height={11} />
              </button>
              <button
                type="button"
                onClick={() => session.createProject()}
                title="New Scene"
                className="flex h-full w-[20px] cursor-pointer items-center justify-center border-l border-[#383838] text-[#BDBDBD] hover:bg-[#3E3E3E] hover:text-white"
              >
                <IconPlus width={11} height={11} />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ═══════════════════════ 2. MAIN WORKSPACE AREA (3D VIEWPORT + RESIZABLE RIGHT SIDEBAR) ═══════════════════════ */}
      <div className="flex min-h-0 flex-1 overflow-hidden border-t-[2px] border-[#111111]">
        {/* 3D VIEWPORT EDITOR */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#1D1D1D]">
          {/* Blender 3D Viewport Header (`#2D2D2D`, 28px) */}
          {session && stage && (
            <div className="flex h-[28px] shrink-0 items-center justify-between border-b border-[#161616] bg-[#2D2D2D] px-2 text-[11.5px]">
              {/* Kiri: Editor Type Icon + Interaction Mode + Operator Buttons */}
              <div className="flex items-center gap-1.5">
                <span className="flex h-[20px] w-[22px] items-center justify-center rounded-[3px] bg-[#3D3D3D] text-[#E6E6E6]">
                  <IconView3D width={13} height={13} />
                </span>

                <select
                  value={session.studioMode}
                  onChange={(e) => {
                    const m = e.target.value as 'animate' | 'playtest' | 'jointlab';
                    if (m === 'jointlab') {
                      switchWorkspace('jointlab');
                    } else if (m === 'playtest') {
                      switchWorkspace('playtest');
                    } else {
                      stage.engine.exitMouseLook();
                      session.setStudioMode('animate');
                      if (workspace === 'playtest' || workspace === 'jointlab') setWorkspace('cinema');
                    }
                  }}
                  className="h-[20px] cursor-pointer rounded-[3px] bg-[#3D3D3D] px-2 text-[11px] font-medium text-[#EAEAEA] outline-none hover:bg-[#4A4A4A]"
                >
                  <option value="animate" className="bg-[#242424]">Object / Camera Mode</option>
                  <option value="playtest" className="bg-[#242424]">Live Sandbox Mode</option>
                  <option value="jointlab" className="bg-[#242424]">Motion Review Lab (Slow-Mo 24 Case)</option>
                </select>

                {session.studioMode === 'playtest' && (
                  <>
                    <div className="mx-0.5 h-3.5 w-[1px] bg-[#3E3E3E]" />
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
                          label: 'Spectator',
                          active: !playtestHud.follow,
                          onClick: () => {
                            stage.engine.cam.setFollow(false);
                            stage.engine.set({ follow: false, projection: 'perspective', aspect: 'window' });
                            stage.engine.requestMouseLook();
                          },
                        },
                        {
                          id: 'moba',
                          label: 'MOBA 35mm',
                          active: playtestHud.follow && playtestHud.preset === 'moba',
                          onClick: () => stage.engine.applyCameraPreset('moba'),
                        },
                        {
                          id: 'side',
                          label: 'Side 50mm',
                          active: playtestHud.follow && playtestHud.preset === 'side',
                          onClick: () => stage.engine.applyCameraPreset('side'),
                        },
                        {
                          id: 'cinema85',
                          label: 'Cinema 85mm',
                          active: playtestHud.follow && playtestHud.preset === 'cinema85',
                          onClick: () => stage.engine.applyCameraPreset('cinema85'),
                        },
                        {
                          id: 'orthoTop',
                          label: 'Ortho Top',
                          active: playtestHud.follow && playtestHud.preset === 'orthoTop',
                          onClick: () => stage.engine.applyCameraPreset('orthoTop'),
                        },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={m.onClick}
                        className={`h-[20px] cursor-pointer rounded-[3px] px-2 text-[11px] ${
                          m.active
                            ? 'bg-[#4772B3] font-medium text-white'
                            : 'text-[#CCCCCC] hover:bg-[#3E3E3E] hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </>
                )}

                {session.studioMode === 'animate' && (
                  <>
                    <div className="mx-0.5 h-3.5 w-[1px] bg-[#3E3E3E]" />

                    {/* Menu Navigasi View & Lokasi Peta (di tempat semestinya: Viewport Header, BUKAN di Outliner!) */}
                    <div onPointerDown={(e) => e.stopPropagation()} className="relative">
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
                          {(session.file.map.teleports ?? []).length > 0 && (
                            <>
                              <div className="my-1 h-[1px] bg-[#383838]" />
                              <div className="px-3 py-0.5 text-[10px] text-[#969696]">
                                Move Spectator to Map Area
                              </div>
                              <div className="max-h-[210px] overflow-y-auto">
                                {(session.file.map.teleports ?? []).map((tp) => (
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
                      }}
                      className="h-[20px] cursor-pointer rounded-[3px] px-2 text-[11px] text-[#D4D4D4] hover:bg-[#3E3E3E] hover:text-white"
                    >
                      Add Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => stage.alignSelectedCameraToWorkView()}
                      title="Ctrl+Alt+0: Snap Selected Camera to Current View"
                      className="h-[20px] cursor-pointer rounded-[3px] px-2 text-[11px] text-[#D4D4D4] hover:bg-[#3E3E3E] hover:text-white"
                    >
                      Align Camera to View
                    </button>
                    <button
                      type="button"
                      onClick={() => session.setLockCameraToView(!session.lockCameraToView)}
                      title="When enabled inside Camera View (0), rotating/panning moves the Active Camera"
                      className={`flex h-[20px] cursor-pointer items-center gap-1 rounded-[3px] px-2 text-[11px] ${
                        session.lockCameraToView
                          ? 'bg-[#4772B3] text-white'
                          : 'bg-[#3D3D3D] text-[#CCCCCC] hover:bg-[#4A4A4A]'
                      }`}
                    >
                      <IconLock width={11} height={11} locked={session.lockCameraToView} />
                      <span>Camera to View</span>
                    </button>
                  </>
                )}
              </div>

              {/* Kanan: Overlays + 4 Iconic Blender Viewport Shading Spheres! */}
              <div className="flex items-center gap-1.5">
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

                {/* 4 Bola Viewport Shading khas Blender 4.2 */}
                <div className="flex items-center gap-[1px] overflow-hidden rounded-[3px] bg-[#1D1D1D]">
                  <button
                    type="button"
                    title="Wireframe / Minimal Overlays"
                    onClick={() => {
                      session.setShowOverlays(true);
                      session.setMapTheme('dark');
                      stage.engine.set({ theme: 'dark' });
                      stage.previewPostFxInFree = false;
                      setPostFxFree(false);
                      setShadingSphere('wire');
                    }}
                    className={`flex h-[20px] w-[22px] cursor-pointer items-center justify-center ${
                      shadingSphere === 'wire' && session.file.map.theme === 'dark' && !postFxFree
                        ? 'bg-[#4772B3] text-white'
                        : 'bg-[#3D3D3D] text-[#CCCCCC] hover:bg-[#4E4E4E]'
                    }`}
                  >
                    <IconShadingWire width={13} height={13} />
                  </button>
                  <button
                    type="button"
                    title="Solid Studio Dark"
                    onClick={() => {
                      session.setMapTheme('dark');
                      stage.engine.set({ theme: 'dark' });
                      stage.previewPostFxInFree = false;
                      setPostFxFree(false);
                      setShadingSphere('solid');
                    }}
                    className={`flex h-[20px] w-[22px] cursor-pointer items-center justify-center ${
                      shadingSphere !== 'wire' && session.file.map.theme === 'dark' && !postFxFree
                        ? 'bg-[#4772B3] text-white'
                        : 'bg-[#3D3D3D] text-[#CCCCCC] hover:bg-[#4E4E4E]'
                    }`}
                  >
                    <IconShadingSolid width={13} height={13} />
                  </button>
                  <button
                    type="button"
                    title="Material Daylight"
                    onClick={() => {
                      session.setMapTheme('light');
                      stage.engine.set({ theme: 'light' });
                      stage.previewPostFxInFree = false;
                      setPostFxFree(false);
                      setShadingSphere('material');
                    }}
                    className={`flex h-[20px] w-[22px] cursor-pointer items-center justify-center ${
                      session.file.map.theme === 'light' && !postFxFree
                        ? 'bg-[#4772B3] text-white'
                        : 'bg-[#3D3D3D] text-[#CCCCCC] hover:bg-[#4E4E4E]'
                    }`}
                  >
                    <IconShadingMaterial width={13} height={13} />
                  </button>
                  <button
                    type="button"
                    title="Rendered (Full Bokeh Depth of Field Preview)"
                    onClick={() => {
                      const next = !postFxFree;
                      stage.previewPostFxInFree = next;
                      setPostFxFree(next);
                      setShadingSphere(next ? 'rendered' : session.file.map.theme === 'light' ? 'material' : 'solid');
                    }}
                    className={`flex h-[20px] w-[22px] cursor-pointer items-center justify-center ${
                      postFxFree
                        ? 'bg-[#4772B3] text-white'
                        : 'bg-[#3D3D3D] text-[#CCCCCC] hover:bg-[#4E4E4E]'
                    }`}
                  >
                    <IconShadingRendered width={13} height={13} />
                  </button>
                </div>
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
            className="relative min-h-0 flex-1 overflow-hidden"
          >
            <div ref={viewportRef} className="absolute inset-0 overflow-hidden" />

            {session && stage && proj && (
              <>
                {/* Info Overlay Kiri-Atas persis Blender (`User Perspective` + `(Frame) CameraName`) */}
                <div
                  className={`pointer-events-none absolute top-2.5 z-10 space-y-0.5 text-[11px] leading-snug drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${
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
                    <div className="text-[#FCD34D]">
                      Slow-Mo {stage.jointLabStore.playbackRate.toFixed(2)}x · [1]=0.1x [2]=0.2x [3]=0.5x [4]=1.0x · [Space] Play/Pause · [R] Ulang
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
                          title="Toggle Picture-in-Picture Camera Monitor"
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
                    <div className="flex items-center justify-between bg-[#1A1A1A]/85 px-2 py-0.5 text-[10px] text-[#E0E0E0]">
                      <span className="truncate">{activePose?.cameraName ?? 'Active Camera'}</span>
                      <span className="font-mono text-[#9E9E9E]">[0]</span>
                    </div>
                  </div>
                )}

                {/* Perekam Input Keyboard Playtest (Opt-In, Harus Klik Aktifkan / F8 Dulu!) */}
                {session.studioMode === 'playtest' && studio && (
                  <>
                    <PlaytestInputLogOverlay engine={studio.engine} />

                    {/* HUD Kontekstual Playtest RDR2: Ganti Mode Manusia/Kuda [V] + Prompt Naik/Turun/Siul [E/H] */}
                    {playtestHud.follow && (
                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="pointer-events-auto absolute bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-[#3B3B3B] bg-[#161618]/88 px-3.5 py-1 text-[11px] text-[#EFEFEF] shadow-lg backdrop-blur-sm"
                      >
                        <button
                          type="button"
                          onClick={() => studio.engine.setPlaytestMode('human')}
                          className={`cursor-pointer rounded-full px-2.5 py-0.5 font-medium transition-colors ${
                            playtestHud.actorMode === 'human'
                              ? 'bg-[#4772B3] font-semibold text-white'
                              : 'text-[#B5B5B5] hover:bg-[#2B2B2E] hover:text-white'
                          }`}
                        >
                          🤠 Manusia
                        </button>
                        <button
                          type="button"
                          onClick={() => studio.engine.setPlaytestMode('horse')}
                          className={`cursor-pointer rounded-full px-2.5 py-0.5 font-medium transition-colors ${
                            playtestHud.actorMode === 'horse'
                              ? 'bg-[#059669] font-semibold text-white'
                              : 'text-[#B5B5B5] hover:bg-[#2B2B2E] hover:text-white'
                          }`}
                        >
                          🐎 Kuda Mandiri
                        </button>

                        <span className="h-3.5 w-[1px] bg-[#3A3A3A]" />

                        {playtestHud.actorMode === 'human' ? (
                          playtestHud.rideState === 'mounted' || playtestHud.rideState === 'dismount_braking' ? (
                            <div className="flex items-center gap-2 font-mono text-[10.5px]">
                              <button
                                type="button"
                                onClick={() => studio.engine.interactMountOrDismount()}
                                className="cursor-pointer rounded bg-[#B45309] px-2 py-0.5 font-semibold text-white hover:bg-[#D97706]"
                              >
                                {playtestHud.rideState === 'dismount_braking' ? 'Mengerem Turun...' : '[E] Turun'}
                              </button>
                              <span className="font-semibold text-[#6EE7B7]">
                                {playtestHud.horseGait.toUpperCase()}
                              </span>
                              <div
                                title="Shift Progress: Klik kecil -> Trot/Jog terkunci sampai lepas WASD; klik terus -> Canter/Gallop"
                                className="relative h-2 w-24 overflow-hidden rounded-full bg-[#2A2A2E]"
                              >
                                <div
                                  style={{ width: `${Math.round(playtestHud.horsePaceProgress * 100)}%` }}
                                  className={`h-full transition-[width] duration-75 ${
                                    playtestHud.horsePaceProgress >= 0.72
                                      ? 'bg-[#EF4444]'
                                      : playtestHud.horsePaceProgress >= 0.42
                                      ? 'bg-[#F59E0B]'
                                      : playtestHud.horsePaceProgress >= 0.14
                                      ? 'bg-[#10B981]'
                                      : 'bg-[#60A5FA]'
                                  }`}
                                />
                                <span className="pointer-events-none absolute top-0 left-[14%] h-full w-[1px] bg-white/40" />
                                <span className="pointer-events-none absolute top-0 left-[42%] h-full w-[1px] bg-white/40" />
                                <span className="pointer-events-none absolute top-0 left-[72%] h-full w-[1px] bg-white/40" />
                              </div>
                              <span className="w-8 text-right text-[#A1A1AA]">
                                {Math.round(playtestHud.horsePaceProgress * 100)}%
                              </span>
                              <span className="text-[#D4D4D8]">
                                [Shift] Jog/Pacu · [Ctrl] Rem/Skid · [Space] Jump/Rear
                              </span>
                            </div>
                          ) : playtestHud.rideState === 'approaching' || playtestHud.rideState === 'running_mount' ? (
                            <button
                              type="button"
                              onClick={() => studio.engine.interactMountOrDismount()}
                              className="cursor-pointer rounded bg-[#D97706] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-white hover:bg-[#F59E0B]"
                            >
                              {playtestHud.rideState === 'running_mount'
                                ? `Berlari Naik Kuda... (${playtestHud.horseDist.toFixed(1)}m)`
                                : `Menghampiri Kuda... (${playtestHud.horseDist.toFixed(1)}m · [E] Batal)`}
                            </button>
                          ) : playtestHud.canMount ? (
                            <button
                              type="button"
                              onClick={() => studio.engine.interactMountOrDismount()}
                              className="cursor-pointer rounded bg-[#059669] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-white hover:bg-[#10B981]"
                            >
                              [E] Naik Kuda ({playtestHud.horseDist.toFixed(1)}m)
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => studio.engine.interactMountOrDismount()}
                              className="cursor-pointer rounded bg-[#323236] px-2.5 py-0.5 font-mono text-[10.5px] text-[#FCD34D] hover:bg-[#424248]"
                            >
                              [E] Panggil & Naik 90:10 ({playtestHud.horseDist.toFixed(1)}m)
                            </button>
                          )
                        ) : (
                          <div className="flex items-center gap-2 font-mono text-[10.5px]">
                            <span className="font-semibold text-[#6EE7B7]">
                              {playtestHud.horseGait.toUpperCase()}
                            </span>
                            <div
                              title="Shift Progress: Tahan untuk tahan pace, klik terus naik Trot -> Canter -> Gallop"
                              className="relative h-2 w-24 overflow-hidden rounded-full bg-[#2A2A2E]"
                            >
                              <div
                                style={{ width: `${Math.round(playtestHud.horsePaceProgress * 100)}%` }}
                                className={`h-full transition-[width] duration-75 ${
                                  playtestHud.horsePaceProgress >= 0.72
                                    ? 'bg-[#EF4444]'
                                    : playtestHud.horsePaceProgress >= 0.42
                                    ? 'bg-[#F59E0B]'
                                    : playtestHud.horsePaceProgress >= 0.14
                                    ? 'bg-[#10B981]'
                                    : 'bg-[#60A5FA]'
                                }`}
                              />
                              <span className="pointer-events-none absolute top-0 left-[14%] h-full w-[1px] bg-white/40" />
                              <span className="pointer-events-none absolute top-0 left-[42%] h-full w-[1px] bg-white/40" />
                              <span className="pointer-events-none absolute top-0 left-[72%] h-full w-[1px] bg-white/40" />
                            </div>
                            <span className="w-8 text-right text-[#A1A1AA]">
                              {Math.round(playtestHud.horsePaceProgress * 100)}%
                            </span>
                            <span className="text-[#D4D4D8]">
                              [Shift] Klik/Tahan · [Ctrl] Turun/Rem · [Space] Rear/Jump
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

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

        {/* VERTICAL SPLITTER + RIGHT BLENDER SIDEBAR */}
        {rightOpen && session && stage && (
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
                stage3d={stage.horseLabStage}
                session={session}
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

      {session && stage && session.studioMode === 'animate' && (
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
                setTimelineHeight(Math.max(150, Math.min(500, startH - (ev.clientY - startY))));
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
            ) : playtestHud.preset === 'tps' ? (
              <>
                <span>[V] Ganti Manusia/Kuda</span>
                <span>[E] Naik/Turun Kuda</span>
                <span>[H] Siul Kuda</span>
                <span>[WASD] Move</span>
                <span>[Ctrl] Walk · [Shift] Sprint/Gallop</span>
                <span>[Space] Jump / Rear-Up</span>
                <span>[Scroll] Jarak Kamera</span>
              </>
            ) : (
              <>
                <span>[WASD] Move Player</span>
                <span>[Shift] Sprint</span>
                <span>[Space] Jump</span>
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
            <span>{fpsDisplay} FPS</span>
            <span>|</span>
            <span>Rigmo Max 2.0</span>
          </div>
        )}
      </footer>
    </div>
  );
}

export default App;
