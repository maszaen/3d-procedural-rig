/**
 * App.tsx: susunan layar Rigmo Max.
 *   TopBar        menu, ruang kerja, status, project, render. Di desktop sekaligus bingkai jendelanya
 *   ViewportBar   sedang melihat lewat kamera apa, kecepatan terbang, overlay, shading, suasana
 *   viewport 3D   di sampingnya panel kanan (outliner dan properti)
 *   Timeline      Dope Sheet dan Graph Editor
 *   StatusBar     pintasan yang berlaku dan ringkasan scene
 */
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { ASPECTS, Engine, pipSize } from './sim/engine';
import { serializeRigmoFile } from './studio/rigmoFormat';
import { RigmoSession } from './studio/rigmoSession';
import { RigmoStage } from './studio/rigmoStage';
import { subtitleAt } from './studio/scene';
import { FilmTap } from './studio/tap';
import {
  IconCamera,
  IconCursor,
  IconGridOrtho,
  IconMove,
  IconPiP,
  IconTarget,
} from './studio/ui/BlenderIcons';
import { desktop, isDesktop } from './desktop';
import { reportBoot } from './studio/boot';
import { listenOutside } from './studio/outside';
import { DialogHost } from './studio/ui/Dialogs';
import { openRigmoFiles } from './studio/ui/fileActions';
import { TopBar, type WorkspaceId } from './studio/ui/TopBar';
import { ViewportBar, type ShadingId } from './studio/ui/ViewportBar';
import { useEscape } from './studio/ui/escape';
import { ShortcutHelp } from './studio/ui/ShortcutHelp';
import { StatusBar } from './studio/ui/StatusBar';
import { Timeline } from './studio/ui/timeline/Timeline';
import { keyContexts, useShortcuts } from './studio/ui/useShortcuts';
import { Live, RefreshContext, Signal, Watch, watchAll } from './studio/ui/live';
import { hint } from './studio/shortcuts';
import { HorseLabInspector } from './studio/horseLab/HorseLabInspector';
import type { HorseLabStore } from './studio/horseLab/horseLabStage3D';
import type { JointLabStore } from './studio/jointLab/jointLabCases';
import { JointLabInspector } from './studio/jointLab/JointLabInspector';
import { JointLabTimeline } from './studio/jointLab/JointLabTimeline';
import { PlaytestInspector } from './studio/ui/PlaytestInspector';
import { HUD_START, PlaytestHudView, type PlaytestHud } from './studio/ui/PlaytestHud';
import { PlaytestInputLogOverlay } from './studio/ui/PlaytestInputLogOverlay';
import { TakeRecorderOverlay } from './studio/ui/TakeRecorderOverlay';
import { SceneRecOverlay } from './studio/ui/SceneRecOverlay';
import { MountAnomalyOverlay } from './studio/ui/MountAnomalyOverlay';
import { mountAnomalyLog } from './sim/mountAnomalyDetector';
import { RightInspector, type InspectorTab } from './studio/ui/RightInspector';
import { ViewportAxisGizmo } from './studio/ui/ViewportAxisGizmo';

declare global {
  interface Window {
    /** Pegangan untuk konsol dan skrip uji. */
    rigmo?: {
      session: RigmoSession;
      stage: RigmoStage;
      engine: Engine;
      film: FilmTap;
      exportJson: () => string;
      importJson: (raw: string) => void;
    };
    jointLab?: { store: JointLabStore };
    horseLab?: { store: HorseLabStore };
  }
}


const APP_UI_STORAGE_KEY = 'rigmo.max.appUi.v3';

interface PersistedAppUi {
  workspace?: WorkspaceId;
  rightOpen?: boolean;
  rightWidth?: number;
  toolShelfOpen?: boolean;
  inspectorTab?: InspectorTab;
  timelineHeight?: number;
  portraitVpWidth?: number;
  postFxFree?: boolean;
  shadingSphere?: ShadingId;
}

function loadAppUi(): PersistedAppUi {
  try {
    const raw = localStorage.getItem(APP_UI_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PersistedAppUi) : {};
  } catch {
    return {};
  }
}

/** Loader viewport: tampil setiap kali sebuah peta dibangun dan shadernya disiapkan. Membaca `engine.loading` sendiri. */
function MapLoadOverlay({ engine }: { engine: Engine | null }) {
  const [st, setSt] = useState({ active: true, label: 'Preparing', progress: 0 });
  useEffect(() => {
    if (!engine) return;
    const id = window.setInterval(() => {
      const m = engine.loading;
      setSt((p) => (p.active === m.active && p.label === m.label && p.progress === m.progress ? p : { ...m }));
    }, 100);
    return () => window.clearInterval(id);
  }, [engine]);
  if (!engine || !st.active) return null;
  const pct = Math.round(st.progress * 100);
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#151515]">
      <div className="w-[320px] max-w-[80%]">
        <div className="mb-2 flex items-baseline justify-between text-[12px] text-[#D9D9D9]">
          <span className="font-semibold">Loading map</span>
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

export function App() {
  const viewportRef = useRef<HTMLDivElement | null>(null);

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
  const [rightOpen, setRightOpen] = useState<boolean>(() => initUi.rightOpen ?? true);
  const [rightWidth, setRightWidth] = useState<number>(() => initUi.rightWidth ?? 338);
  const [toolShelfOpen, setToolShelfOpen] = useState<boolean>(() => initUi.toolShelfOpen ?? true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>(() => initUi.inspectorTab ?? 'rig');
  const [helpOpen, setHelpOpen] = useState(false);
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
  const [shadingSphere, setShadingSphere] = useState<ShadingId>(() => initUi.shadingSphere ?? 'material');
  /** Berubah berkali-kali tiap detik selama Playtest, jadi hanya yang membacanya yang disegarkan. */
  const [hud] = useState(() => new Signal(HUD_START));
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
    const el = viewportRef.current;
    if (!el) return;
    const engine = new Engine(el);
    engine.ctrlSafe = isDesktop();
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
    const initShade = savedUi.shadingSphere ?? 'material';
    stage.viewportShading = initShade;
    engine.viewportShading = initShade;
    stage.previewPostFxInFree = stage.viewportShading === 'rendered';

    window.rigmo = {
      session,
      stage,
      engine,
      film: new FilmTap(session, stage, engine),
      exportJson: () => serializeRigmoFile(session.recorded()),
      importJson: (raw: string) => session.importRigmoText(raw),
    };
    window.jointLab = {
      store: stage.jointLabStore,
    };
    window.horseLab = {
      store: stage.horseLabStore,
    };
    (window as unknown as { rigmoAnomalyLog?: typeof mountAnomalyLog }).rigmoAnomalyLog = mountAnomalyLog;

    const deaf = listenOutside(session, stage, window.rigmo.film);
    const quiet = reportBoot(session, engine);
    desktop()?.onFile((f) => void session.ready.then(() => openRigmoFiles(session, [f])));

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
      const next: PlaytestHud = {
        mouseLook: tel.mouseLookActive,
        aiming: engine.loco.aiming,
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
              cruiseKmh: tel.train.cruiseKmh === null ? null : Math.round(tel.train.cruiseKmh),
            }
          : null,
      };
      const key = JSON.stringify(next);
      if (key === lastHud) return;
      lastHud = key;
      hud.set(next);
    };

    const fpsTimer = window.setInterval(syncHud, 120);
    document.addEventListener('pointerlockchange', syncHud);

    return () => {
      deaf();
      quiet();
      document.removeEventListener('pointerlockchange', syncHud);
      window.clearInterval(fpsTimer);
      ro.disconnect();
      stage.dispose();
      engine.dispose();
    };
  }, []);

  /** Selama film diputar cukup saat dialog atau shot-nya berganti. */
  const playKey = () => {
    const s = studio!.session, line = subtitleAt(s.project, s.exactFrame);
    return `play:${line ? `${line.actor}@${line.frame}` : '-'}:${s.activeCameraAtPlayhead.id}`;
  };
  const getSnap = () => {
    if (!studio) return 'init';
    const { session: s, stage: g } = studio, { playing } = s;
    return [
      s.docId, s.file.activeProjectId, s.editRev, s.saveState === 'conflict', s.scriptError, playing ? playKey() : s.exactFrame.toFixed(2), playing,
      s.viewMode, s.studioMode, s.lockCameraToView, s.showPiP, s.showOverlays, s.gizmoMode, s.autoKey, s.muted, s.previewActive,
      s.spectatorPositioning, s.spectatorSpeed, s.spectatorShiftSpeed, JSON.stringify(s.pickMode), s.selectedCameraId, JSON.stringify(s.selectedItem),
      s.selectedKeys.map((k) => k.keyId).join(), s.timeline.uiKey, playing ? '' : s.simCachedUpTo, playing ? '' : s.animUiKey, s.sceneRecUiKey, s.drone.uiKey, s.castPanelKind,
      g.jointLabStore.selectedCaseId, g.jointLabStore.cameraMode, g.jointLabStore.playbackRate, g.horseLabStore.getSnapshotKey(), g.takeRecorder.active, s.takeLibrary.length, s.docs.length, s.mapLib.items.length,
    ].join('|');
  };
  // Kapan halaman disegarkan diatur `watchAll`. Yang bergerak terus (playhead, panel, tulisan di viewport) menyegarkan
  // dirinya sendiri, lihat live.tsx.
  const [refreshed, refresh] = useReducer((n: number) => n + 1, 0), snap = useRef({ get: getSnap, shown: '' });
  useLayoutEffect(() => void (snap.current = { get: getSnap, shown: getSnap() }));
  useEffect(() => {
    if (!studio) return;
    const see = () => snap.current.get() !== snap.current.shown && refresh(), { stage: g } = studio;
    const offs = [watchAll(studio.session, see), g.jointLabStore.subscribe(see), g.horseLabStore.subscribe(see)];
    return () => offs.forEach((off) => off());
  }, [studio]);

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
        timelineHeight,
        portraitVpWidth,
        postFxFree,
        shadingSphere,
      };
      localStorage.setItem(APP_UI_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Abaikan
    }
  }, [workspace, rightOpen, rightWidth, toolShelfOpen, inspectorTab, timelineHeight, portraitVpWidth, postFxFree, shadingSphere]);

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
      session.setStudioMode('horselab');
      setRightOpen(true);
      setRightWidth((w) => Math.max(348, w));
    } else if (ws === 'jointlab') {
      engine.exitMouseLook();
      session.setStudioMode('jointlab');
      setRightOpen(true);
      setRightWidth((w) => Math.max(352, w));
    } else {
      engine.exitMouseLook();
      session.setStudioMode('animate');
      if (ws === 'layout') {
        session.timeline.set({ mode: 'dope' });
        setTimelineHeight(175);
      } else if (ws === 'cinema') {
        session.timeline.set({ mode: 'dope' });
        setTimelineHeight(310);
      } else if (ws === 'curves') {
        session.timeline.set({ mode: 'graph' });
        setTimelineHeight(360);
      }
    }
  };

  const openTab = useCallback((t: InspectorTab) => {
    setRightOpen(true);
    setInspectorTab(t);
  }, []);
  useShortcuts(studio, {
    toggleHelp: () => setHelpOpen((v) => !v),
    togglePanel: () => setRightOpen((v) => !v),
    toggleToolShelf: () => setToolShelfOpen((v) => !v),
    notify: (ok, text) => studio?.session.setSceneRecResult(ok, text),
  });
  // Paling bawah di antrean Esc: batal memilih objek, lalu lepas pilihan di timeline.
  useEscape(!!studio, () => {
    const s = studio!.session;
    if (s.pickMode) return s.setPickMode(null);
    // Sedang merekam: Esc hanya melepas mouse. Selain itu drone mendarat.
    if (s.drone.flight) return studio!.stage.pilot.escape();
    return s.studioMode === 'animate' && !s.sceneRec ? s.timeline.clear() : false;
  });

  /* ───────── Fullscreen game mode (playtest) ───────── */
  const vpShellRef = useRef<HTMLDivElement | null>(null);
  const [gameFull, setGameFull] = useState(false);
  useEffect(() => {
    const onChange = () => {
      const on = !!vpShellRef.current && document.fullscreenElement === vpShellRef.current;
      setGameFull(on);
      // Di layar penuh, Chrome mengizinkan halaman memegang Ctrl+W dan Esc sendiri.
      const keys = (navigator as Navigator & { keyboard?: { lock?: (k: string[]) => Promise<void>; unlock?: () => void } }).keyboard;
      if (on) void keys?.lock?.(['KeyW', 'KeyN', 'KeyT', 'Escape']).then(() => studio && (studio.engine.ctrlSafe = true), () => undefined);
      else {
        keys?.unlock?.();
        if (studio) studio.engine.ctrlSafe = isDesktop();
      }
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, [studio]);

  const session = studio?.session;
  const stage = studio?.stage;
  const proj = session?.project;

  const applyShading = (id: ShadingId) => {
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

  const effectiveWorkspace: WorkspaceId =
    session?.studioMode === 'playtest'
      ? 'playtest'
      : session?.studioMode === 'jointlab'
        ? 'jointlab'
        : session?.studioMode === 'horselab'
          ? 'horselab'
          : session?.timeline.mode === 'graph'
            ? 'curves'
            : 'cinema';

  return (
    <RefreshContext value={refreshed}>
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#161616] text-[#E6E6E6]">
      <TopBar
        session={session}
        stage={stage}
        workspace={effectiveWorkspace}
        onWorkspace={switchWorkspace}
        toolShelf={toolShelfOpen}
        sidebar={rightOpen}
        onToolShelf={() => setToolShelfOpen((v) => !v)}
        onSidebar={() => setRightOpen((v) => !v)}
        onHelp={() => setHelpOpen(true)}
        openTab={openTab}
      />

      {/* ═══════════════════════ 2. MAIN WORKSPACE AREA (3D VIEWPORT + RESIZABLE RIGHT SIDEBAR) ═══════════════════════ */}
      {/* `isolate`: lapisan di dalam viewport dan panel tidak pernah menutupi menu. */}
      <div className="isolate flex min-h-0 flex-1 overflow-hidden border-t border-[#0E0E0E]">
        {/* 3D VIEWPORT EDITOR */}
        <div
          className={`flex min-w-0 flex-col overflow-hidden bg-[#1D1D1D] ${portraitLayout ? 'shrink-0' : 'flex-1'}`}
          style={portraitLayout ? { width: `${vpColW}px` } : undefined}
        >
          {session && stage && (
            <ViewportBar session={session} stage={stage} hud={hud} shading={shadingSphere} onShading={applyShading} fullscreen={gameFull} onFullscreen={toggleGameFullscreen} />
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
            data-live="viewport"
            className="relative min-h-0 flex-1 overflow-hidden"
          >
            <div ref={viewportRef} className="absolute inset-0 overflow-hidden" />

            {session && stage && proj && (
              <>
                {/* Left `T` Toolbar khas Blender (tombol tidak aktif transparan) */}
                {session.studioMode === 'animate' && session.viewMode === 'free' && toolShelfOpen && (
                  <div className="pointer-events-auto absolute left-2 top-2.5 z-20 flex flex-col gap-0.5 rounded-[4px] bg-[#282828]/90 p-1 shadow-[0_2px_8px_rgba(0,0,0,0.35)]">
                    {(
                      [
                        { id: 'select', Icon: IconCursor, label: 'Select Box' },
                        { id: 'moveEye', Icon: IconMove, label: hint('moveTool', 'Move camera') },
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
                          className={`flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-[4px] ${
                            active
                              ? 'bg-[#4772B3] text-white'
                              : 'text-[#CCCCCC] hover:bg-[#3A3A3A] hover:text-white'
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
                        title={hint('cameraView')}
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
                        title={hint('ortho')}
                        className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded-full bg-[#242424]/80 text-[#D9D9D9] hover:bg-[#3A3A3A]"
                      >
                        <IconGridOrtho width={13} height={13} />
                      </button>

                      {/* Toggle Mini PiP Monitor */}
                      {session.viewMode === 'free' && (
                        <button
                          type="button"
                          onClick={() => session.setShowPiP(!session.showPiP)}
                          title={session.showPiP ? 'Camera monitor (PiP): ON. Click to turn it off (lighter viewport)' : 'Camera monitor (PiP): OFF. Click to turn it on'}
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
                      <Live session={session} watch={() => session.activeCameraAtPlayhead.name}>{() => <span className="truncate">{session.activeCameraAtPlayhead.name}</span>}</Live>
                      <span className="flex items-center gap-1.5">
                        <span className="font-mono text-[#9E9E9E]">[0]</span>
                        <button
                          type="button"
                          title="Turn the camera monitor off (it is no longer rendered, so the viewport is lighter). Turn it back on with the PiP button in the icon column at the top right."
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

                    <Watch of={hud}>
                      {(h) => <PlaytestHudView hud={h} engine={studio.engine} trainPlace={stage.recLive ? `${session.viewMode === 'free' && toolShelfOpen ? 'left-[58px]' : 'left-3'} top-[104px]` : 'left-1/2 top-3 -translate-x-1/2'} />}
                    </Watch>
                  </>
                )}

                {/* Progres Render Film */}
                <Live session={session} watch={() => { const j = stage.renderJob; return j ? `${j.state}|${j.globalIndex}|${j.message}` : ''; }}>{() => stage?.renderJob && stage.renderJob.state !== 'cancelled' && (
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
                          Cancel
                        </button>
                      ) : (
                        <>
                          {stage.renderJob.state === 'done' && desktop() && (
                            <button type="button" onClick={() => void desktop()!.reveal(stage.renderJob!.out)} className="cursor-pointer rounded bg-[#333] px-1.5 py-0.5 text-[10px] hover:bg-[#444]">
                              Show file
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              stage.renderJob = null;
                              session?.notify();
                            }}
                            className="cursor-pointer rounded bg-[#333] px-1.5 py-0.5 text-[10px] hover:bg-[#444]"
                          >
                            Close
                          </button>
                        </>
                      )}
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded bg-[#333]">
                      <div className="h-full bg-[#4772B3]" style={{ width: `${stage.renderJob.progress * 100}%` }} />
                    </div>
                    {stage.renderJob.message && <div className="mt-1 max-w-[520px] truncate text-[10.5px] text-[#A1A1AA]">{stage.renderJob.message}</div>}
                  </div>
                )}</Live>

                <MapLoadOverlay engine={studio?.engine ?? null} />

                {/* Subtitle Dialog */}
                <Live session={session} watch={() => subtitleAt(session.project, session.exactFrame)?.text ?? ''}>{() => {
                  const activeSubtitle = session.studioMode === 'animate' ? subtitleAt(session.project, session.exactFrame) : undefined;
                  const subtitleSpeaker = session.project.aiStage.actors.find((a) => a.id === activeSubtitle?.actor)?.name;
                  return activeSubtitle && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center px-8">
                    <div className="rounded-[3px] border border-[#363636] bg-[#141414]/88 px-3.5 py-1 text-center text-[12.5px] text-[#F2F2F2]">
                      {subtitleSpeaker && (
                        <span className="mr-1.5 font-semibold text-[#D9D9D9]">{subtitleSpeaker}:</span>
                      )}
                      <span>{activeSubtitle.text}</span>
                    </div>
                  </div>
                );
                }}</Live>
              </>
            )}
          </div>
        </div>

        {/* LAYOUT PORTRAIT: splitter kiri-kanan + timeline mengisi kolom tengah setinggi penuh */}
        {portraitLayout && session && stage && (
          <>
            <div
              title="Drag to set the viewport / timeline width"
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
              <Timeline
                session={session}
                stage={stage}
                onOpenInspectorTab={openTab}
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

          <Timeline
            session={session}
            stage={stage}
            onOpenInspectorTab={openTab}
            heightPx={timelineHeight}
          />
        </>
      )}

      {studio && session && <StatusBar session={session} engine={studio.engine} contexts={keyContexts(studio)} onHelp={() => setHelpOpen(true)} />}
      {helpOpen && <ShortcutHelp onClose={() => setHelpOpen(false)} />}
      {session && <DialogHost session={session} />}
    </div>
    </RefreshContext>
  );
}

export default App;
