/**
 * CameraTimeline.tsx — Editor Timeline Kamera Gaya After Effects × Blender 4.2 (Dope Sheet + Graph Editor)!
 *
 * Fitur Pengeditan Kelas Produksi:
 *   • Switcher Mode Editor: `Dope Sheet` (Multi-Layer Track) <-> `Graph Editor` (Kurva Nilai & Kecepatan Penuh)
 *   • Filter Cerdas `Active & Selected` vs `All Cameras` agar scene dengan belasan kamera tetap super rapi
 *   • Work Area Bar (`In` / `Out`) dengan gagang geser kiri-kanan ala After Effects
 *   • Menu Klik-Kanan Kontekstual Lengkap pada Keyframe, Shot Cut, maupun Ruang Track Kosong
 *   • `Ctrl + Scroll` Zoom, `Split Shot`, `Copy/Paste/Duplicate Keyframe`, & `Setup Start->End Move`
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CURVE_PRESETS,
  evalCurve,
  type BezierTuple,
  type CamChannel,
  type CurvePresetId,
  type CurveSpec,
  type RigmoCamera,
} from '../rigmoFormat';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { FPS, lineFrames, ragdollFrames } from '../scene';
import {
  IconCamera,
  IconCurve,
  IconDopeSheet,
  IconJumpEnd,
  IconJumpStart,
  IconLock,
  IconMarkerCut,
  IconPause,
  IconPlay,
  IconScissors,
  IconSound,
  IconStepNext,
  IconStepPrev,
  IconTrash,
} from './BlenderIcons';
import type { InspectorTab } from './RightInspector';

export function formatTimecode(frame: number): string {
  const f = Math.max(0, Math.round(frame));
  const mins = Math.floor(f / (60 * FPS));
  const secs = Math.floor(f / FPS) % 60;
  const rem = f % FPS;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const CHANNELS: Array<{ id: CamChannel; label: string; dotColor: string }> = [
  { id: 'transform', label: 'Location & Aim', dotColor: '#E48A3C' },
  { id: 'lens', label: 'Focal Length & Roll', dotColor: '#57B87B' },
  { id: 'shake', label: 'Camera Shake', dotColor: '#E6A835' },
  { id: 'optics', label: 'Depth of Field', dotColor: '#5A8CE6' },
];

function curveShortLabel(c: CurveSpec): string {
  if (c.preset === 'hold') return 'Constant';
  if (c.preset === 'linear') return 'Linear';
  if (c.preset === 'custom') return 'Custom';
  return c.preset.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
}

function KeyDiamond({ curve, selected }: { curve: CurveSpec; selected: boolean }) {
  const fill = selected ? '#FFAF29' : '#D9D9D9';
  if (curve.preset === 'hold') {
    return (
      <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
        <rect x="2.2" y="2.2" width="7.6" height="7.6" fill={fill} stroke="#121212" strokeWidth="1.3" />
      </svg>
    );
  }
  if (curve.preset !== 'linear') {
    // Ikon Bezier Ease khas After Effects / Blender Smooth Keyframe
    return (
      <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
        <circle cx="6" cy="6" r="4.3" fill={fill} stroke="#121212" strokeWidth="1.35" />
      </svg>
    );
  }
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M6 1L11 6L6 11L1 6Z" fill={fill} stroke="#121212" strokeWidth="1.3" />
    </svg>
  );
}

type ContextMenuState =
  | {
      x: number;
      y: number;
      kind: 'key';
      cameraId: string;
      channel: CamChannel;
      keyId: string;
      frame: number;
    }
  | {
      x: number;
      y: number;
      kind: 'cut';
      cutId: string;
      frame: number;
    }
  | {
      x: number;
      y: number;
      kind: 'track';
      cameraId: string;
      channel: CamChannel;
      frame: number;
    }
  | null;

export function CameraTimeline({
  session,
  stage,
  editorMode,
  setEditorMode,
  onOpenInspectorTab,
  heightPx,
}: {
  session: RigmoSession;
  stage: RigmoStage;
  editorMode: 'dopesheet' | 'graph';
  setEditorMode: (m: 'dopesheet' | 'graph') => void;
  onOpenInspectorTab: (tab: InspectorTab) => void;
  heightPx: number;
}) {
  const [zoom, setZoom] = useState(1);
  const [showAllCameras, setShowAllCameras] = useState(false);
  const [expandedCams, setExpandedCams] = useState<Record<string, boolean>>({});
  const [ctxMenu, setCtxMenu] = useState<ContextMenuState>(null);
  const [openTlMenu, setOpenTlMenu] = useState<'editor' | 'view' | 'key' | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ctxMenu && !openTlMenu) return;
    const close = () => {
      setCtxMenu(null);
      setOpenTlMenu(null);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [ctxMenu, openTlMenu]);

  const proj = session.project;
  const duration = proj.duration;
  const [workIn, workOut] = proj.workArea;

  const pct = (f: number) => `${(Math.max(0, Math.min(duration, f)) / duration) * 100}%`;

  const snapPoints = useMemo(() => {
    const pts = new Set<number>([0, duration, session.frame, workIn, workOut]);
    session.cuts.forEach((c) => pts.add(c.frame));
    proj.aiStage.keys.forEach((k) => pts.add(k.frame));
    return [...pts];
  }, [duration, session.frame, workIn, workOut, session.cuts, proj.aiStage.keys]);

  const clientXToFrame = (clientX: number, snap = false): number => {
    const el = sheetRef.current;
    if (!el) return session.frame;
    const rect = el.getBoundingClientRect();
    const raw = Math.round(((clientX - rect.left) / Math.max(1, rect.width)) * duration);
    const clamped = Math.max(0, Math.min(duration, raw));
    if (!snap) return clamped;
    let best = clamped;
    let minDiff = 3;
    for (const p of snapPoints) {
      const d = Math.abs(p - clamped);
      if (d < minDiff) {
        minDiff = d;
        best = p;
      }
    }
    return best;
  };

  const stepSec = Math.max(0.5, Math.ceil(duration / FPS / (14 * zoom)));
  const stepFrames = Math.max(12, Math.round(stepSec * FPS));
  const rulerTicks: number[] = [];
  for (let f = 0; f <= duration; f += stepFrames) rulerTicks.push(f);

  const activeCamId = session.activeCameraAtPlayhead.id;
  const visibleCameras = showAllCameras
    ? session.cameras
    : session.cameras.filter(
        (c) => c.id === session.selectedCameraId || c.id === activeCamId
      );

  const isExpanded = (camId: string) =>
    expandedCams[camId] ?? (camId === session.selectedCameraId || camId === activeCamId);

  const getChannelKeys = (cam: RigmoCamera, ch: CamChannel) => {
    if (ch === 'transform') return cam.transformKeys;
    if (ch === 'lens') return cam.lensKeys;
    if (ch === 'shake') return cam.shakeKeys;
    return cam.opticsKeys;
  };

  const buildShakeEnvelopePolygon = (cam: RigmoCamera, h = 22): string | null => {
    if (cam.shakeKeys.length === 0 && cam.shake <= 0.005) return null;
    const samples = Math.min(180, Math.max(56, Math.round(duration / 2)));
    const pts: string[] = [`0,${h}`];
    for (let i = 0; i <= samples; i++) {
      const f = (i / samples) * duration;
      let val = cam.shake;
      const ks = cam.shakeKeys;
      if (ks.length > 0) {
        if (f <= ks[0].frame) val = ks[0].shake;
        else if (f >= ks[ks.length - 1].frame) val = ks[ks.length - 1].shake;
        else {
          for (let j = 0; j < ks.length - 1; j++) {
            if (f >= ks[j].frame && f <= ks[j + 1].frame) {
              const u = (f - ks[j].frame) / Math.max(1e-5, ks[j + 1].frame - ks[j].frame);
              const k = evalCurve(u, ks[j].curve);
              val = ks[j].shake + (ks[j + 1].shake - ks[j].shake) * k;
              break;
            }
          }
        }
      }
      const x = ((i / samples) * 1000).toFixed(1);
      const y = (h - Math.max(0, Math.min(1, val)) * (h - 4)).toFixed(1);
      pts.push(`${x},${y}`);
    }
    pts.push(`1000,${h}`);
    return pts.join(' ');
  };

  const selectedCam = session.selectedCamera;

  return (
    <section
      style={{ height: `${heightPx}px` }}
      aria-label="Camera Timeline and Graph Editor"
      onWheel={(e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          setZoom((z) => Math.max(1, Math.min(10, +(z * (e.deltaY < 0 ? 1.15 : 0.87)).toFixed(2))));
        }
      }}
      className="relative flex shrink-0 flex-col bg-[#1D1D1D] text-[#E6E6E6] select-none"
    >
      {/* ═══════════════════════ 1. BLENDER TIMELINE HEADER BAR (`#2D2D2D`) ═══════════════════════ */}
      <div className="flex h-[28px] shrink-0 items-center justify-between border-b border-[#161616] bg-[#2D2D2D] px-2">
        {/* Kiri: Editor Switcher Dropdown + View & Key Dropdowns (Autentik Blender) */}
        <div onPointerDown={(e) => e.stopPropagation()} className="flex items-center gap-1">
          {/* Editor Mode Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenTlMenu(openTlMenu === 'editor' ? null : 'editor')}
              className={`flex h-[20px] cursor-pointer items-center gap-1.5 rounded-[3px] px-2 text-[11px] ${
                openTlMenu === 'editor'
                  ? 'bg-[#4772B3] text-white'
                  : 'bg-[#3D3D3D] text-[#EAEAEA] hover:bg-[#4A4A4A]'
              }`}
            >
              {editorMode === 'dopesheet' ? <IconDopeSheet width={12} height={12} /> : <IconCurve width={12} height={12} />}
              <span>{editorMode === 'dopesheet' ? 'Dope Sheet' : 'Graph Editor'}</span>
              <span className="text-[9px] opacity-75">▾</span>
            </button>
            {openTlMenu === 'editor' && (
              <div className="absolute left-0 top-[24px] z-50 w-[160px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    setEditorMode('dopesheet');
                    setOpenTlMenu(null);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                >
                  <span>Dope Sheet</span>
                  {editorMode === 'dopesheet' && <span className="text-[10px]">✓</span>}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditorMode('graph');
                    setOpenTlMenu(null);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                >
                  <span>Graph Editor</span>
                  {editorMode === 'graph' && <span className="text-[10px]">✓</span>}
                </button>
              </div>
            )}
          </div>

          {/* View Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenTlMenu(openTlMenu === 'view' ? null : 'view')}
              className={`h-[20px] cursor-pointer rounded-[3px] px-2 text-[11px] ${
                openTlMenu === 'view'
                  ? 'bg-[#4772B3] text-white'
                  : 'text-[#D4D4D4] hover:bg-[#3E3E3E] hover:text-white'
              }`}
            >
              View
            </button>
            {openTlMenu === 'view' && (
              <div className="absolute left-0 top-[24px] z-50 w-[210px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                {editorMode === 'dopesheet' && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllCameras((v) => !v);
                      setOpenTlMenu(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                  >
                    <span>{showAllCameras ? '✓ ' : ''}Show All Cameras ({session.cameras.length})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setOpenTlMenu(null);
                  }}
                  className="block w-full cursor-pointer px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                >
                  Frame Full Scene (Fit)
                </button>
                {session.file.projects.length > 1 && (
                  <>
                    <div className="my-1 h-[1px] bg-[#383838]" />
                    <button
                      type="button"
                      onClick={() => {
                        session.setAutoAdvanceScenes(!session.autoAdvanceScenes);
                        setOpenTlMenu(null);
                      }}
                      className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                    >
                      <span>{session.autoAdvanceScenes ? '✓ ' : ''}Auto-Advance Scenes</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Key Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenTlMenu(openTlMenu === 'key' ? null : 'key')}
              className={`h-[20px] cursor-pointer rounded-[3px] px-2 text-[11px] ${
                openTlMenu === 'key'
                  ? 'bg-[#4772B3] text-white'
                  : 'text-[#D4D4D4] hover:bg-[#3E3E3E] hover:text-white'
              }`}
            >
              Key
            </button>
            {openTlMenu === 'key' && (
              <div className="absolute left-0 top-[24px] z-50 w-[220px] rounded-[4px] border border-[#111] bg-[#282828] py-1 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    session.insertFullKeyframeOnSelected();
                    setOpenTlMenu(null);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                >
                  <span>Insert Keyframe</span>
                  <span className="font-mono text-[10px] text-[#9E9E9E]">I</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    session.ensureShotStartEndKeys(selectedCam.id);
                    setOpenTlMenu(null);
                  }}
                  className="block w-full cursor-pointer px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                >
                  Create Shot Start→End Keys
                </button>
                <button
                  type="button"
                  onClick={() => {
                    session.splitShotAtPlayhead(true);
                    setOpenTlMenu(null);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                >
                  <IconScissors width={11} height={11} />
                  <span>Split Shot + New Camera</span>
                </button>
                {session.selectedItem && (
                  <>
                    <div className="my-1 h-[1px] bg-[#383838]" />
                    <button
                      type="button"
                      onClick={() => {
                        session.deleteSelectedTimelineItem();
                        setOpenTlMenu(null);
                      }}
                      className="flex w-full cursor-pointer items-center justify-between px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                    >
                      <span className="flex items-center gap-2">
                        <IconTrash width={11} height={11} />
                        <span>Delete Selected</span>
                      </span>
                      <span className="font-mono text-[10px] text-[#9E9E9E]">Del</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Tengah: Transport Controls + Auto-Keying */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => session.setAutoKey(!session.autoKey)}
            title="Auto Keying (Record Camera Adjustments Automatically)"
            className={`flex h-[20px] w-[22px] cursor-pointer items-center justify-center rounded-[3px] ${
              session.autoKey ? 'bg-[#4772B3] text-white' : 'bg-[#424242] text-[#9E9E9E] hover:bg-[#545454]'
            }`}
          >
            <span className="h-[7px] w-[7px] rounded-full bg-current" />
          </button>

          <div className="flex items-center gap-[1px] overflow-hidden rounded-[3px] bg-[#1A1A1A]">
            <button
              type="button"
              title="Jump to Work Area Start"
              onClick={() => session.seek(workIn)}
              className="flex h-[20px] w-[22px] cursor-pointer items-center justify-center bg-[#424242] text-[#D9D9D9] hover:bg-[#565656]"
            >
              <IconJumpStart width={12} height={12} />
            </button>
            <button
              type="button"
              title="Previous Keyframe (J)"
              onClick={() => session.stepToAdjacentKey(-1)}
              className="flex h-[20px] w-[22px] cursor-pointer items-center justify-center bg-[#424242] text-[#D9D9D9] hover:bg-[#565656]"
            >
              <IconStepPrev width={12} height={12} />
            </button>
            <button
              type="button"
              title="Play / Pause (Space)"
              onClick={() => session.togglePlay()}
              className={`flex h-[20px] w-[28px] cursor-pointer items-center justify-center ${
                session.playing
                  ? 'bg-[#4772B3] text-white'
                  : 'bg-[#424242] text-white hover:bg-[#565656]'
              }`}
            >
              {session.playing ? <IconPause width={12} height={12} /> : <IconPlay width={12} height={12} />}
            </button>
            <button
              type="button"
              title="Next Keyframe (K)"
              onClick={() => session.stepToAdjacentKey(1)}
              className="flex h-[20px] w-[22px] cursor-pointer items-center justify-center bg-[#424242] text-[#D9D9D9] hover:bg-[#565656]"
            >
              <IconStepNext width={12} height={12} />
            </button>
            <button
              type="button"
              title="Jump to Work Area End"
              onClick={() => session.seek(workOut)}
              className="flex h-[20px] w-[22px] cursor-pointer items-center justify-center bg-[#424242] text-[#D9D9D9] hover:bg-[#565656]"
            >
              <IconJumpEnd width={12} height={12} />
            </button>
          </div>
        </div>

        {/* Kanan: Timecode + Mute + Zoom */}
        <div className="flex items-center gap-1.5">
          <div className="flex h-[20px] items-center gap-1.5 rounded-[3px] bg-[#212121] px-2 font-mono text-[11px] tabular-nums text-[#EAEAEA]">
            <span>{formatTimecode(session.frame)}</span>
            <span className="text-[#606060]">|</span>
            <span>{session.frame}</span>
            <span className="text-[#858585]">/ {duration}</span>
          </div>

          <button
            type="button"
            onClick={() => session.toggleMute()}
            title={session.muted ? 'Unmute Audio' : 'Mute Audio'}
            className="flex h-[20px] w-[22px] cursor-pointer items-center justify-center rounded-[3px] bg-[#424242] text-[#CCCCCC] hover:bg-[#545454] hover:text-white"
          >
            <IconSound width={12} height={12} muted={session.muted} />
          </button>

          <div className="flex items-center gap-1 text-[10.5px] text-[#9E9E9E]">
            <input
              type="range"
              min={1}
              max={10}
              step={0.5}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="h-1 w-[56px] cursor-pointer accent-[#4772B3]"
            />
            <span className="w-5 font-mono text-[10px]">{zoom}×</span>
          </div>
        </div>
      </div>

      {/* ═══════════════════════ 2. TIMELINE / GRAPH SCROLLABLE WORKSHEET ═══════════════════════ */}
      <div className="flex min-h-0 flex-1 overflow-x-auto overflow-y-auto">
        <div className="flex min-w-full flex-col" style={{ width: `${Math.max(100, zoom * 100)}%` }}>
          {/* ─── A. STICKY RULER + WORK AREA BAR + MASTER CAMERA SWITCHER ─── */}
          <div className="sticky top-0 z-30 border-b border-[#161616] bg-[#242424]">
            {/* Baris Ruler + Draggable Work Area In/Out */}
            <div className="flex h-[25px] border-b border-[#181818]">
              <div className="sticky left-0 z-20 flex w-[232px] shrink-0 items-center justify-between border-r border-[#161616] bg-[#282828] px-2.5 text-[10.5px] text-[#A6A6A6]">
                <span>{editorMode === 'graph' ? `F-Curves · ${selectedCam.name}` : 'Channels'}</span>
                <span className="font-mono text-[10px] text-[#808080]">{workIn}–{workOut}f</span>
              </div>

              <div
                ref={sheetRef}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  session.seek(clientXToFrame(e.clientX, e.shiftKey));
                }}
                onPointerMove={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    session.seek(clientXToFrame(e.clientX, e.shiftKey));
                  }
                }}
                className="relative flex-1 cursor-ew-resize bg-[#202020]"
              >
                {/* Work Area Loop Bar ala After Effects */}
                <div
                  style={{
                    left: pct(workIn),
                    width: `${((workOut - workIn) / duration) * 100}%`,
                  }}
                  className="absolute inset-y-0 bg-white/[0.05] border-t-[2px] border-[#4772B3]/80"
                >
                  {/* Gagang Kiri Work Area In */}
                  <div
                    title="Drag Work Area Start (In)"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                      session.setWorkArea(clientXToFrame(e.clientX, false), workOut);
                    }}
                    onPointerUp={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                        e.currentTarget.releasePointerCapture(e.pointerId);
                      }
                    }}
                    className="absolute inset-y-0 left-0 w-2 cursor-ew-resize bg-[#4772B3]/60 hover:bg-[#4772B3]"
                  />
                  {/* Gagang Kanan Work Area Out */}
                  <div
                    title="Drag Work Area End (Out)"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                      session.setWorkArea(workIn, clientXToFrame(e.clientX, false));
                    }}
                    onPointerUp={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                        e.currentTarget.releasePointerCapture(e.pointerId);
                      }
                    }}
                    className="absolute inset-y-0 right-0 w-2 cursor-ew-resize bg-[#4772B3]/60 hover:bg-[#4772B3]"
                  />
                </div>

                {rulerTicks.map((f) => (
                  <div
                    key={f}
                    style={{ left: pct(f) }}
                    className="pointer-events-none absolute inset-y-0 border-l border-[#2F2F2F] pl-1 pt-1 font-mono text-[10px] text-[#9E9E9E]"
                  >
                    {f}
                  </div>
                ))}

                {/* Playhead Pill Biru Blender (`#4772B3`) */}
                <div
                  style={{ left: pct(session.exactFrame) }}
                  className="pointer-events-none absolute inset-y-0 z-30 -translate-x-1/2 flex flex-col items-center"
                >
                  <div className="rounded-[2px] bg-[#4772B3] px-1.5 py-[1px] font-mono text-[10px] font-medium leading-tight text-white shadow">
                    {session.frame}
                  </div>
                  <div className="w-[1.5px] flex-1 bg-[#4772B3]" />
                </div>
              </div>
            </div>

            {/* Pinned Master Camera Switcher Track */}
            <div className="flex h-[25px] bg-[#252525]">
              <div className="sticky left-0 z-20 flex w-[232px] shrink-0 items-center justify-between border-r border-[#161616] bg-[#2A2A2A] px-2.5 text-[11px] font-medium text-[#DFDFDF]">
                <div className="flex items-center gap-1.5">
                  <IconMarkerCut width={12} height={12} className="text-[#57B87B]" />
                  <span>Camera Switcher</span>
                </div>
                <span className="font-mono text-[10px] text-[#8C8C8C]">{session.cuts.length} shots</span>
              </div>

              <div
                onDoubleClick={(e) => {
                  const f = clientXToFrame(e.clientX, true);
                  session.bindCutAtFrame(f, session.selectedCamera.id);
                }}
                className="relative flex-1 bg-[#1E1E1E]"
              >
                {session.cuts.map((cut, idx) => {
                  const nextF = session.cuts[idx + 1]?.frame ?? duration;
                  const span = Math.max(1, nextF - cut.frame);
                  const camObj = session.cameras.find((c) => c.id === cut.cameraId) ?? session.cameras[0];
                  const isChosen =
                    session.selectedItem?.kind === 'cut' && session.selectedItem.cutId === cut.id;
                  const isCurrentShot =
                    session.exactFrame >= cut.frame && session.exactFrame < nextF;

                  return (
                    <div
                      key={cut.id}
                      style={{
                        left: pct(cut.frame),
                        width: `${(span / duration) * 100}%`,
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        session.selectTimelineItem({ kind: 'cut', cutId: cut.id });
                        setCtxMenu({ x: e.clientX, y: e.clientY, kind: 'cut', cutId: cut.id, frame: cut.frame });
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        session.selectTimelineItem({ kind: 'cut', cutId: cut.id });
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        session.seek(cut.frame);
                        session.selectCamera(cut.cameraId);
                        onOpenInspectorTab('rig');
                      }}
                      className={`absolute inset-y-[2px] flex cursor-pointer items-center justify-between overflow-hidden rounded-[2px] border px-2 text-[10.5px] ${
                        isChosen
                          ? 'border-[#FFAF29] bg-[#3E3A32] text-white'
                          : isCurrentShot
                            ? 'border-[#4772B3]/70 bg-[#2F3746] text-white'
                            : 'border-[#363636] bg-[#2B2B2B] text-[#CCCCCC] hover:bg-[#343434]'
                      }`}
                    >
                      {idx > 0 && (
                        <div
                          title="Drag to adjust Cut timing (Hold Shift to Snap)"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            if (e.button !== 0) return;
                            session.pushUndoSnapshot();
                            e.currentTarget.setPointerCapture(e.pointerId);
                          }}
                          onPointerMove={(e) => {
                            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                            session.moveCut(cut.id, clientXToFrame(e.clientX, e.shiftKey));
                          }}
                          onPointerUp={(e) => {
                            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                              e.currentTarget.releasePointerCapture(e.pointerId);
                            }
                          }}
                          className="absolute inset-y-0 left-0 w-2.5 cursor-ew-resize bg-white/0 hover:bg-white/25"
                        />
                      )}

                      <span className="truncate">
                        {camObj?.name ?? 'Camera'}{' '}
                        <span className="text-[#969696]">· {cut.label}</span>
                      </span>
                      <span className="ml-1 shrink-0 font-mono text-[9.5px] text-[#8E8E8E]">
                        {cut.frame}
                      </span>
                    </div>
                  );
                })}

                <div
                  style={{ left: pct(session.exactFrame) }}
                  className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]"
                />
              </div>
            </div>
          </div>

          {/* ─── B1. MODE DOPE SHEET / MULTI-LAYER TRACKS ─── */}
          {editorMode === 'dopesheet' ? (
            <>
              {visibleCameras.map((cam) => {
                const open = isExpanded(cam.id);
                const isSelCam = cam.id === session.selectedCameraId;
                const isLiveCam = cam.id === activeCamId;

                const summaryFrames = [
                  ...new Set([
                    ...cam.transformKeys.map((k) => k.frame),
                    ...cam.lensKeys.map((k) => k.frame),
                    ...cam.shakeKeys.map((k) => k.frame),
                    ...cam.opticsKeys.map((k) => k.frame),
                  ]),
                ].sort((a, b) => a - b);

                const shakePoly = open ? buildShakeEnvelopePolygon(cam, 22) : null;

                return (
                  <div key={cam.id} className="border-b border-[#181818]">
                    {/* Camera Summary Row */}
                    <div className="flex h-[24px]">
                      <div
                        onClick={() => session.selectCamera(cam.id)}
                        className={`sticky left-0 z-20 flex w-[232px] shrink-0 cursor-pointer items-center justify-between border-r border-[#161616] px-2 text-[11.5px] ${
                          isSelCam
                            ? 'bg-[#334D80] font-medium text-white'
                            : 'bg-[#2B2B2B] text-[#D9D9D9] hover:bg-[#333333]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedCams((prev) => ({ ...prev, [cam.id]: !open }));
                            }}
                            className="w-3 cursor-pointer text-left text-[9px] text-[#BDBDBD]"
                          >
                            {open ? '▾' : '▸'}
                          </button>
                          <IconCamera
                            width={12}
                            height={12}
                            className={isLiveCam ? 'text-[#FFAF29]' : 'text-[#57B87B]'}
                          />
                          <span className="truncate">{cam.name}</span>
                        </div>

                        <div onClick={(e) => e.stopPropagation()} className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => session.updateCameraMeta(cam.id, { locked: !cam.locked })}
                            title={cam.locked ? 'Unlock Track' : 'Lock Track'}
                            className={`flex h-[16px] w-[16px] cursor-pointer items-center justify-center ${
                              cam.locked ? 'text-white' : 'text-[#8C8C8C] hover:text-white'
                            }`}
                          >
                            <IconLock width={11} height={11} locked={cam.locked} />
                          </button>
                        </div>
                      </div>

                      <div
                        onPointerDown={(e) => {
                          if (e.target === e.currentTarget && e.button === 0) {
                            session.selectCamera(cam.id);
                            session.seek(clientXToFrame(e.clientX, e.shiftKey));
                          }
                        }}
                        className="relative flex-1 bg-[#252525]"
                      >
                        {summaryFrames.map((sf) => (
                          <button
                            key={sf}
                            type="button"
                            title={`Summary Keyframes @ ${sf}f (Drag to shift all channels together)`}
                            style={{ left: pct(sf) }}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              if (e.button !== 0 || cam.locked) return;
                              session.selectCamera(cam.id);
                              session.pushUndoSnapshot();
                              e.currentTarget.dataset.startFrame = String(sf);
                              e.currentTarget.setPointerCapture(e.pointerId);
                            }}
                            onPointerMove={(e) => {
                              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                              const fromF = Number(e.currentTarget.dataset.startFrame ?? sf);
                              const toF = clientXToFrame(e.clientX, e.shiftKey);
                              if (toF !== fromF) {
                                session.moveSummaryKeysAtFrame(cam.id, fromF, toF);
                                e.currentTarget.dataset.startFrame = String(toF);
                              }
                            }}
                            onPointerUp={(e) => {
                              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                                e.currentTarget.releasePointerCapture(e.pointerId);
                              }
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              session.seek(sf);
                            }}
                            className="absolute top-1/2 z-10 -ml-[5px] -mt-[5px] flex h-2.5 w-2.5 cursor-grab items-center justify-center text-[#BDBDBD] hover:text-white active:cursor-grabbing"
                          >
                            <svg width="9" height="9" viewBox="0 0 10 10">
                              <path d="M5 1L9 5L5 9L1 5Z" fill="currentColor" stroke="#141414" strokeWidth="1" />
                            </svg>
                          </button>
                        ))}

                        <div
                          style={{ left: pct(session.exactFrame) }}
                          className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]"
                        />
                      </div>
                    </div>

                    {/* 4 Independent Sub-Tracks */}
                    {open &&
                      CHANNELS.map((ch, chIdx) => {
                        const keys = getChannelKeys(cam, ch.id);
                        const hasAtCur = keys.some((k) => k.frame === session.frame);

                        return (
                          <div
                            key={ch.id}
                            className={`flex h-[22px] border-t border-[#1B1B1B] ${
                              chIdx % 2 === 0 ? 'bg-[#1E1E1E]' : 'bg-[#212121]'
                            }`}
                          >
                            <div className="sticky left-0 z-20 flex w-[232px] shrink-0 items-center justify-between border-r border-[#161616] bg-[#252525] pl-6 pr-2 text-[11px] text-[#C4C4C4]">
                              <div className="flex items-center gap-1.5 truncate">
                                <span
                                  className="h-[5px] w-[5px] shrink-0 rounded-full"
                                  style={{ backgroundColor: ch.dotColor }}
                                />
                                <span className="truncate">{ch.label}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => session.toggleChannelKeyAtPlayhead(cam.id, ch.id)}
                                title="Insert / Remove Keyframe at Playhead"
                                className={`cursor-pointer px-1 text-[10px] ${
                                  hasAtCur ? 'text-[#FFAF29]' : 'text-[#757575] hover:text-white'
                                }`}
                              >
                                {hasAtCur ? '◆' : '•'}
                              </button>
                            </div>

                            <div
                              onPointerDown={(e) => {
                                if (e.target === e.currentTarget && e.button === 0) {
                                  session.seek(clientXToFrame(e.clientX, e.shiftKey));
                                }
                              }}
                              onDoubleClick={(e) => {
                                const f = clientXToFrame(e.clientX, true);
                                session.seek(f);
                                session.toggleChannelKeyAtPlayhead(cam.id, ch.id);
                              }}
                              onContextMenu={(e) => {
                                e.preventDefault();
                                const f = clientXToFrame(e.clientX, false);
                                setCtxMenu({
                                  x: e.clientX,
                                  y: e.clientY,
                                  kind: 'track',
                                  cameraId: cam.id,
                                  channel: ch.id,
                                  frame: f,
                                });
                              }}
                              className="relative flex-1"
                            >
                              {ch.id === 'shake' && shakePoly && (
                                <svg
                                  viewBox="0 0 1000 22"
                                  preserveAspectRatio="none"
                                  className="pointer-events-none absolute inset-0 h-full w-full"
                                >
                                  <polygon points={shakePoly} fill="rgba(230, 168, 53, 0.16)" />
                                  <polyline
                                    points={shakePoly}
                                    fill="none"
                                    stroke="#E6A835"
                                    strokeWidth="1.15"
                                    opacity="0.8"
                                  />
                                </svg>
                              )}

                              {keys.slice(0, -1).map((k, idx) => {
                                const nextK = keys[idx + 1];
                                const spanF = nextK.frame - k.frame;
                                if (spanF <= 0) return null;
                                const isSelectedSpan =
                                  session.selectedItem?.kind === 'camKey' &&
                                  session.selectedItem.keyId === k.id;

                                return (
                                  <div
                                    key={`span_${k.id}`}
                                    style={{
                                      left: pct(k.frame),
                                      width: `${(spanF / duration) * 100}%`,
                                    }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      session.selectTimelineItem({
                                        kind: 'camKey',
                                        cameraId: cam.id,
                                        channel: ch.id,
                                        keyId: k.id,
                                      });
                                      onOpenInspectorTab('curve');
                                    }}
                                    onContextMenu={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      session.selectTimelineItem({
                                        kind: 'camKey',
                                        cameraId: cam.id,
                                        channel: ch.id,
                                        keyId: k.id,
                                      });
                                      setCtxMenu({
                                        x: e.clientX,
                                        y: e.clientY,
                                        kind: 'key',
                                        cameraId: cam.id,
                                        channel: ch.id,
                                        keyId: k.id,
                                        frame: k.frame,
                                      });
                                    }}
                                    title={`Interpolation: ${curveShortLabel(k.curve)} (Click to edit curve · Right-click for presets)`}
                                    className={`absolute inset-y-[4px] flex cursor-pointer items-center justify-center overflow-hidden rounded-[1px] ${
                                      isSelectedSpan
                                        ? 'bg-[#FFAF29]/22 border-y border-[#FFAF29]/60'
                                        : k.curve.preset === 'hold'
                                          ? 'bg-[#3F3F3F]/75'
                                          : 'bg-white/[0.06] hover:bg-white/[0.12]'
                                    }`}
                                  >
                                    {spanF / duration > 0.06 && (
                                      <span className="pointer-events-none truncate px-1 font-mono text-[9px] text-[#A8A8A8]">
                                        {curveShortLabel(k.curve)}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}

                              {keys.map((k) => {
                                const isChosen =
                                  session.selectedItem?.kind === 'camKey' &&
                                  session.selectedItem.keyId === k.id;
                                return (
                                  <button
                                    key={k.id}
                                    type="button"
                                    style={{ left: pct(k.frame) }}
                                    title={`${ch.label} @ ${k.frame}f · ${curveShortLabel(k.curve)} (Right-Click for Menu)`}
                                    onContextMenu={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      session.selectTimelineItem({
                                        kind: 'camKey',
                                        cameraId: cam.id,
                                        channel: ch.id,
                                        keyId: k.id,
                                      });
                                      setCtxMenu({
                                        x: e.clientX,
                                        y: e.clientY,
                                        kind: 'key',
                                        cameraId: cam.id,
                                        channel: ch.id,
                                        keyId: k.id,
                                        frame: k.frame,
                                      });
                                    }}
                                    onPointerDown={(e) => {
                                      e.stopPropagation();
                                      if (e.button !== 0) return;
                                      session.selectTimelineItem({
                                        kind: 'camKey',
                                        cameraId: cam.id,
                                        channel: ch.id,
                                        keyId: k.id,
                                      });
                                      if (!cam.locked) {
                                        session.pushUndoSnapshot();
                                        e.currentTarget.setPointerCapture(e.pointerId);
                                      }
                                    }}
                                    onPointerMove={(e) => {
                                      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                                      const nf = clientXToFrame(e.clientX, e.shiftKey);
                                      session.moveChannelKey(cam.id, ch.id, k.id, nf);
                                      stage.camManager.invalidatePaths();
                                    }}
                                    onPointerUp={(e) => {
                                      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                                        e.currentTarget.releasePointerCapture(e.pointerId);
                                      }
                                    }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      session.seek(k.frame);
                                      session.selectTimelineItem({
                                        kind: 'camKey',
                                        cameraId: cam.id,
                                        channel: ch.id,
                                        keyId: k.id,
                                      });
                                    }}
                                    className="absolute top-1/2 z-20 -ml-[5.5px] -mt-[5.5px] flex h-3 w-3 cursor-grab items-center justify-center active:cursor-grabbing"
                                  >
                                    <KeyDiamond curve={k.curve} selected={isChosen} />
                                  </button>
                                );
                              })}

                              <div
                                style={{ left: pct(session.exactFrame) }}
                                className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]"
                              />
                            </div>
                          </div>
                        );
                      })}
                  </div>
                );
              })}

              {/* AI Stage Reference Strip */}
              <div className="flex h-[24px] border-b border-[#181818] bg-[#1B1B1B]">
                <div className="sticky left-0 z-20 flex w-[232px] shrink-0 items-center justify-between border-r border-[#161616] bg-[#242424] px-2.5 text-[10.5px] text-[#9A9A9A]">
                  <span>Stage Action & Dialogue</span>
                  <span className="font-mono text-[9px] text-[#6E6E6E]">AI Ref</span>
                </div>

                <div
                  onPointerDown={(e) => {
                    if (e.target === e.currentTarget && e.button === 0) {
                      session.seek(clientXToFrame(e.clientX, e.shiftKey));
                    }
                  }}
                  className="relative flex-1"
                >
                  {proj.aiStage.keys
                    .filter((k) => k.kind === 'line' || k.kind === 'ragdoll' || k.kind === 'jump')
                    .map((k) => {
                      const span =
                        k.kind === 'line'
                          ? lineFrames(k.text)
                          : k.kind === 'ragdoll'
                            ? ragdollFrames(k)
                            : 14;
                      const actorName =
                        proj.aiStage.actors.find((a) => 'actor' in k && a.id === k.actor)?.name ?? '';
                      const text =
                        k.kind === 'line'
                          ? `${actorName}: "${k.text}"`
                          : k.kind === 'ragdoll'
                            ? `${actorName} · Ragdoll`
                            : `${actorName} · Jump`;

                      return (
                        <div
                          key={k.id}
                          style={{
                            left: pct(k.frame),
                            width: `${Math.max(1.2, (span / duration) * 100)}%`,
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            session.seek(k.frame);
                            if ('actor' in k) stage.focusWorkCameraOnActor(k.actor);
                          }}
                          title={`${text} (@ ${k.frame}f — Click to jump & frame actor)`}
                          className="absolute inset-y-[3px] flex cursor-pointer items-center overflow-hidden rounded-[2px] border border-[#383838] bg-[#292929] px-1.5 text-[10px] text-[#BDBDBD] hover:bg-[#343434] hover:text-white"
                        >
                          <span className="truncate">{text}</span>
                        </div>
                      );
                    })}

                  <div
                    style={{ left: pct(session.exactFrame) }}
                    className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]"
                  />
                </div>
              </div>
            </>
          ) : (
            /* ─── B2. DEDICATED FULL GRAPH EDITOR VIEW (BLENDER / AE F-CURVE CANVAS) ─── */
            <div className="flex min-h-[150px] flex-1">
              {/* Legenda Channel Kiri Graph Editor */}
              <div className="sticky left-0 z-20 flex w-[232px] shrink-0 flex-col justify-between border-r border-[#161616] bg-[#252525] p-2.5 text-[11px]">
                <div className="space-y-1.5">
                  <div className="font-medium text-[#E6E6E6]">{selectedCam.name}</div>
                  <div className="flex items-center gap-1.5 text-[#CCCCCC]">
                    <span className="h-2 w-2 rounded-full bg-[#E48A3C]" />
                    <span>Location Transition Progress</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[#CCCCCC]">
                    <span className="h-2 w-2 rounded-full bg-[#57B87B]" />
                    <span>Focal Length (12–140mm)</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[#CCCCCC]">
                    <span className="h-2 w-2 rounded-full bg-[#E6A835]" />
                    <span>Camera Shake Envelope (%)</span>
                  </div>
                </div>
                <div className="text-[10px] text-[#8E8E8E]">
                  Click keyframe point to edit Bezier handles in Properties ▸ Curve tab.
                </div>
              </div>

              {/* Kanvas SVG F-Curve Sepanjang Durasi Scene */}
              <div
                onPointerDown={(e) => {
                  if (e.target === e.currentTarget && e.button === 0) {
                    session.seek(clientXToFrame(e.clientX, e.shiftKey));
                  }
                }}
                className="relative flex-1 bg-[#1B1B1B]"
              >
                <svg
                  viewBox="0 0 1000 140"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  {[0.25, 0.5, 0.75].map((g) => (
                    <line
                      key={g}
                      x1="0"
                      y1={140 * g}
                      x2="1000"
                      y2={140 * g}
                      stroke="#292929"
                      strokeWidth="1"
                    />
                  ))}

                  {/* Kurva 1: Amplop Camera Shake (%) */}
                  {(() => {
                    const poly = buildShakeEnvelopePolygon(selectedCam, 132);
                    return poly ? (
                      <>
                        <polygon points={poly} fill="rgba(230, 168, 53, 0.12)" />
                        <polyline points={poly} fill="none" stroke="#E6A835" strokeWidth="1.6" />
                      </>
                    ) : null;
                  })()}

                  {/* Kurva 2: Focal Length (mm) */}
                  {selectedCam.lensKeys.length >= 2 && (
                    <polyline
                      fill="none"
                      stroke="#57B87B"
                      strokeWidth="1.6"
                      points={Array.from({ length: 121 }, (_, idx) => {
                        const f = (idx / 120) * duration;
                        const pose = session.evalCameraAtCurrentFrame(selectedCam.id);
                        void pose;
                        let focal = selectedCam.focal;
                        const ks = selectedCam.lensKeys;
                        if (f <= ks[0].frame) focal = ks[0].focal;
                        else if (f >= ks[ks.length - 1].frame) focal = ks[ks.length - 1].focal;
                        else {
                          for (let j = 0; j < ks.length - 1; j++) {
                            if (f >= ks[j].frame && f <= ks[j + 1].frame) {
                              const u = (f - ks[j].frame) / Math.max(1e-5, ks[j + 1].frame - ks[j].frame);
                              focal = ks[j].focal + (ks[j + 1].focal - ks[j].focal) * evalCurve(u, ks[j].curve);
                              break;
                            }
                          }
                        }
                        const norm = Math.max(0, Math.min(1, (focal - 12) / 128));
                        return `${((idx / 120) * 1000).toFixed(1)},${(128 - norm * 114).toFixed(1)}`;
                      }).join(' ')}
                    />
                  )}

                  {/* Kurva 3: S-Curve Transisi Antar Keyframe Location */}
                  {selectedCam.transformKeys.slice(0, -1).map((k, idx) => {
                    const nextK = selectedCam.transformKeys[idx + 1];
                    const span = nextK.frame - k.frame;
                    if (span <= 0) return null;
                    const pts = Array.from({ length: 33 }, (_, sIdx) => {
                      const u = sIdx / 32;
                      const f = k.frame + u * span;
                      const v = evalCurve(u, k.curve);
                      return `${((f / duration) * 1000).toFixed(1)},${(126 - v * 110).toFixed(1)}`;
                    }).join(' ');
                    return <polyline key={k.id} fill="none" stroke="#E48A3C" strokeWidth="2" points={pts} />;
                  })}
                </svg>

                {/* Titik Keyframe Interaktif di atas Graph */}
                {selectedCam.transformKeys.map((k) => {
                  const chosen =
                    session.selectedItem?.kind === 'camKey' && session.selectedItem.keyId === k.id;
                  return (
                    <button
                      key={k.id}
                      type="button"
                      style={{ left: pct(k.frame), bottom: '12px' }}
                      title={`Transform Key @ ${k.frame}f (${curveShortLabel(k.curve)})`}
                      onClick={() => {
                        session.seek(k.frame);
                        session.selectTimelineItem({
                          kind: 'camKey',
                          cameraId: selectedCam.id,
                          channel: 'transform',
                          keyId: k.id,
                        });
                        onOpenInspectorTab('curve');
                      }}
                      className={`absolute z-20 -ml-[5px] h-2.5 w-2.5 cursor-pointer rounded-full border border-[#111] ${
                        chosen ? 'bg-[#FFAF29] scale-125' : 'bg-[#E48A3C]'
                      }`}
                    />
                  );
                })}

                <div
                  style={{ left: pct(session.exactFrame) }}
                  className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ═══════════════════════ 3. RIGHT-CLICK CONTEXT MENU (BLENDER POPUP STYLE) ═══════════════════════ */}
      {ctxMenu && (
        <div
          style={{
            left: `${Math.min(window.innerWidth - 210, ctxMenu.x)}px`,
            top: `${Math.max(40, ctxMenu.y - 190)}px`,
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed z-50 w-[204px] overflow-hidden rounded-[4px] border border-[#121212] bg-[#282828] py-1 text-[11.5px] text-[#E6E6E6] shadow-xl"
        >
          {ctxMenu.kind === 'key' && (
            <>
              <div className="border-b border-[#363636] px-3 py-1 text-[10.5px] font-medium text-[#9E9E9E]">
                Keyframe @ {ctxMenu.frame}f
              </div>
              {[
                { id: 'hold', label: 'Interpolation: Constant (Hold)' },
                { id: 'linear', label: 'Interpolation: Linear' },
                { id: 'cubicInOut', label: 'Ease: Cubic In-Out' },
                { id: 'expoOut', label: 'Ease: Expo Out (Whip Stop)' },
                { id: 'backOut', label: 'Ease: Overshoot' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    const preset = CURVE_PRESETS.find((p) => p.id === item.id);
                    if (preset) {
                      session.updateSelectedOrDefaultCurve(
                        { preset: preset.id as CurvePresetId, bezier: [...preset.bezier] as BezierTuple },
                        true
                      );
                    }
                    setCtxMenu(null);
                  }}
                  className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
                >
                  {item.label}
                </button>
              ))}
              <div className="my-1 h-[1px] bg-[#363636]" />
              <button
                type="button"
                onClick={() => {
                  onOpenInspectorTab('curve');
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
              >
                Open Custom Bezier Graph...
              </button>
              <button
                type="button"
                onClick={() => {
                  session.copySelectedKey();
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
              >
                Copy Keyframe (Ctrl+C)
              </button>
              <button
                type="button"
                onClick={() => {
                  session.duplicateSelectedKey(12);
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
              >
                Duplicate (+12f)
              </button>
              <button
                type="button"
                onClick={() => {
                  session.deleteChannelKey(ctxMenu.cameraId, ctxMenu.channel, ctxMenu.keyId);
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left text-[#F09898] hover:bg-[#4772B3] hover:text-white"
              >
                Delete Keyframe
              </button>
            </>
          )}

          {ctxMenu.kind === 'cut' && (
            <>
              <div className="border-b border-[#363636] px-3 py-1 text-[10.5px] font-medium text-[#9E9E9E]">
                Camera Shot @ {ctxMenu.frame}f
              </div>
              <button
                type="button"
                onClick={() => {
                  session.seek(ctxMenu.frame);
                  session.ensureShotStartEndKeys();
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
              >
                Setup Start → End Move Keys
              </button>
              <button
                type="button"
                onClick={() => {
                  session.splitShotAtPlayhead(true);
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
              >
                Split Shot at Playhead
              </button>
              {session.cuts.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    session.deleteCut(ctxMenu.cutId);
                    setCtxMenu(null);
                  }}
                  className="block w-full cursor-pointer px-3 py-1 text-left text-[#F09898] hover:bg-[#4772B3] hover:text-white"
                >
                  Delete Shot Cut
                </button>
              )}
            </>
          )}

          {ctxMenu.kind === 'track' && (
            <>
              <div className="border-b border-[#363636] px-3 py-1 text-[10.5px] font-medium text-[#9E9E9E]">
                Frame {ctxMenu.frame}
              </div>
              <button
                type="button"
                onClick={() => {
                  session.seek(ctxMenu.frame);
                  session.selectCamera(ctxMenu.cameraId);
                  session.toggleChannelKeyAtPlayhead(ctxMenu.cameraId, ctxMenu.channel);
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
              >
                Insert Keyframe Here
              </button>
              <button
                type="button"
                onClick={() => {
                  session.seek(ctxMenu.frame);
                  session.pasteKeyAtPlayhead(ctxMenu.cameraId);
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
              >
                Paste Keyframe (Ctrl+V)
              </button>
              <button
                type="button"
                onClick={() => {
                  session.seek(ctxMenu.frame);
                  session.insertShakePresetAtPlayhead(ctxMenu.cameraId, 'impact');
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
              >
                Insert Impact Shake Burst
              </button>
              <button
                type="button"
                onClick={() => {
                  session.bindCutAtFrame(ctxMenu.frame, ctxMenu.cameraId);
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
              >
                Bind Camera Switcher Cut Here
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
