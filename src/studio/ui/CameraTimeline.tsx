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
import { ActorAnimRows } from './ActorAnimRows';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  allCamKeyLists,
  camKeysOf,
  CURVE_PRESETS,
  cutEndFrame,
  evalCurve,
  type BezierTuple,
  type CamChannel,
  type CurvePresetId,
  type CurveSpec,
  type RigmoCamera,
} from '../rigmoFormat';
import { keyRefToken, type KeyRef, type RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { listMotionScenes } from '../filmOverlay';
import { FPS, lineFrames, ragdollFrames } from '../scene';
import {
  IconCamera,
  IconChevronLeft,
  IconChevronRight,
  IconFly,
  IconKey,
  IconKeyNext,
  IconKeyPrev,
  IconMagnet,
  IconReset,
  IconZoomFit,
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
  IconTrash,
} from './BlenderIcons';
import type { InspectorTab } from './RightInspector';
import { GraphEditor } from './GraphEditor';
import { SceneRecButton } from './SceneRecControls';
import { BL_MENU_CLS, BlenderScrub, Btn } from './BlenderWidgets';
import { applyGroupEase, EaseGrid, EaseThumb, GROUP_LABEL, GROUP_TRACK, groupCurve, groupLabel, TRACK_GROUPS, type EaseGroup } from './EasePicker';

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
  { id: 'track', label: 'Tracking (Track To / Follow)', dotColor: '#D65DB1' },
  { id: 'smooth', label: 'Smoothness', dotColor: '#2EC4B6' },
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
  | {
      x: number;
      y: number;
      kind: 'motion2d';
      clipId: string;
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
  fill = false,
}: {
  session: RigmoSession;
  stage: RigmoStage;
  editorMode: 'dopesheet' | 'graph';
  setEditorMode: (m: 'dopesheet' | 'graph') => void;
  onOpenInspectorTab: (tab: InspectorTab) => void;
  heightPx: number;
  /** true = isi tinggi kontainer (layout portrait: timeline di samping viewport). */
  fill?: boolean;
}) {
  const [zoom, setZoom] = useState(1);
  const [showAllCameras, setShowAllCameras] = useState(false);
  const [expandedCams, setExpandedCams] = useState<Record<string, boolean>>({});
  const [ctxMenu, setCtxMenu] = useState<ContextMenuState>(null);
  /** drag region slow-mo (pratinjau lokal; retime baru dijalankan saat dilepas) */
  const [warpDrag, setWarpDrag] = useState<{ id: string; edge: 'f0' | 'f1' | 'move'; x0: number; f0: number; f1: number; base0: number; base1: number } | null>(null);
  const [motionDrag, setMotionDrag] = useState<{ id: string; edge: 'f0' | 'f1' | 'move'; x0: number; base0: number; base1: number } | null>(null);
  const [openMotionPicker, setOpenMotionPicker] = useState<{ action: 'append' | 'insert'; x: number; y: number } | null>(null);
  const [openTlMenu, setOpenTlMenu] = useState<'editor' | 'view' | 'key' | null>(null);
  /** popover easing Lokasi/Rotasi */
  const [easeMenu, setEaseMenu] = useState<{ x: number; y: number; cameraId: string; keyId: string; group: EaseGroup } | null>(null);
  /** Kotak seleksi Box Select (koordinat viewport fixed, dipotong ke batas scrollerRef) */
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const suppressNextKeyClickRef = useRef(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  /** Magnet: drag shot/key/slow-mo menempel ke playhead, awal/akhir shot, key & kejadian. Shift = sementara lepas. */
  const [magnet, setMagnet] = useState<boolean>(() => localStorage.getItem('rigmo.timeline.magnet') !== '0');
  useEffect(() => localStorage.setItem('rigmo.timeline.magnet', magnet ? '1' : '0'), [magnet]);
  const snapFor = (e: { shiftKey: boolean }) => (magnet ? !e.shiftKey : e.shiftKey);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  /** zoom & scroll waktu agar rentang [f0, f1] memenuhi lebar track (Graph Editor ▸ Shot) */
  const frameRange = (f0: number, f1: number) => {
    const dur = session.project.duration;
    const span = Math.max(12, f1 - f0);
    const pad = span * 0.06;
    const z = Math.max(1, Math.min(80, +(dur / (span + pad * 2)).toFixed(2)));
    setZoom(z);
    requestAnimationFrame(() => {
      const el = scrollerRef.current;
      if (!el) return;
      const trackW = el.scrollWidth - 232;
      el.scrollLeft = Math.max(0, ((f0 - pad) / dur) * trackW);
    });
  };

  useEffect(() => {
    if (!ctxMenu && !openTlMenu && !easeMenu && !openMotionPicker) return;
    const close = () => {
      setCtxMenu(null);
      setOpenTlMenu(null);
      setEaseMenu(null);
      setOpenMotionPicker(null);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [ctxMenu, openTlMenu, easeMenu, openMotionPicker]);

  const proj = session.project;
  const duration = proj.duration;
  const [workIn, workOut] = proj.workArea;

  const pct = (f: number) => `${(Math.max(0, Math.min(duration, f)) / duration) * 100}%`;
  // Selama play App tidak dirender ulang tiap frame → playhead/frame/timecode digeser langsung di DOM (murah).
  useEffect(() => {
    if (!session.playing) return;
    let raf = 0;
    const upd = () => {
      raf = 0;
      const left = `${(Math.max(0, Math.min(duration, session.exactFrame)) / duration) * 100}%`;
      const fr = String(session.frame);
      const tc = formatTimecode(session.frame);
      document.querySelectorAll<HTMLElement>('[data-ph]').forEach((e) => (e.style.left = left));
      document.querySelectorAll<HTMLElement>('[data-fr]').forEach((e) => (e.textContent = fr));
      document.querySelectorAll<HTMLElement>('[data-tc]').forEach((e) => (e.textContent = tc));
    };
    const unsub = session.subscribe(() => {
      if (!raf) raf = requestAnimationFrame(upd);
    });
    return () => {
      unsub();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [session, session.playing, duration]);

  const selectedKeyTokens = useMemo(
    () => new Set(session.selectedKeys.map(keyRefToken)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session.selectedKeys, session.selectedKeys.length]
  );

  /**
   * Drag keyframe berbasis `window` + snapshot `origFrame`:
   *   • Tidak pernah terlepas saat melewati key lain atau saat React memindahkan/mengganti DOM tombol diamond.
   *   • Otomatis menggeser seluruh grup seleksi (`selectedKeys`) bersama-sama dengan jarak frame relatif terjaga.
   *   • Mengecualikan frame key yang sedang diseret dari titik snap agar seretan terasa mulus tanpa lengket ke diri sendiri.
   */
  const startKeyDrag = (
    e: React.PointerEvent,
    clickedRefs: KeyRef[],
    anchorOrigFrame: number,
    onNoMoveClick?: () => void
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;

    if (e.shiftKey) {
      if (clickedRefs.length === 1) session.toggleKeySelection(clickedRefs[0]);
      else if (clickedRefs.length > 1) session.toggleSummaryFrameSelection(clickedRefs[0].cameraId, anchorOrigFrame);
      suppressNextKeyClickRef.current = true;
      setTimeout(() => {
        suppressNextKeyClickRef.current = false;
      }, 0);
      return;
    }

    const curSet = new Set(session.selectedKeys.map(keyRefToken));
    const isAlreadyInMulti =
      session.selectedKeys.length > 1 && clickedRefs.some((r) => curSet.has(keyRefToken(r)));
    const activeRefs = isAlreadyInMulti ? [...session.selectedKeys] : clickedRefs;
    if (!isAlreadyInMulti) {
      session.setSelectedKeys(clickedRefs, false);
    }

    const items: Array<KeyRef & { origFrame: number }> = [];
    const movingTokens = new Set<string>();
    for (const ref of activeRefs) {
      const cam = session.cameras.find((c) => c.id === ref.cameraId);
      if (!cam || cam.locked) continue;
      const k = camKeysOf(cam, ref.channel).find((x) => x.id === ref.keyId);
      if (!k) continue;
      items.push({ ...ref, origFrame: k.frame });
      movingTokens.add(keyRefToken(ref));
    }
    if (items.length === 0) {
      onNoMoveClick?.();
      return;
    }

    const dragSnaps = new Set<number>([0, duration, session.frame, workIn, workOut]);
    session.cuts.forEach((c, i) => {
      dragSnaps.add(c.frame);
      dragSnaps.add(cutEndFrame(session.cuts, i, duration));
    });
    for (const cam of session.cameras) {
      for (const ch of ['transform', 'lens', 'shake', 'optics', 'track', 'smooth'] as const) {
        for (const k of camKeysOf(cam, ch)) {
          if (!movingTokens.has(keyRefToken({ cameraId: cam.id, channel: ch, keyId: k.id }))) {
            dragSnaps.add(k.frame);
          }
        }
      }
    }
    const snapArr = [...dragSnaps];

    const startX = e.clientX;
    const sheetEl0 = sheetRef.current;
    const rect0 = sheetEl0?.getBoundingClientRect();
    const startPtrFrame = rect0
      ? Math.max(0, Math.min(duration, Math.round(((startX - rect0.left) / Math.max(1, rect0.width)) * duration)))
      : anchorOrigFrame;
    const grabOffset = anchorOrigFrame - startPtrFrame;

    let moved = false;
    let undoPushed = false;
    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;

    const onMove = (ev: PointerEvent) => {
      if (!moved && Math.abs(ev.clientX - startX) < 3) return;
      if (!moved) {
        moved = true;
        suppressNextKeyClickRef.current = true;
        document.body.style.cursor = 'grabbing';
        document.body.style.userSelect = 'none';
      }
      if (!undoPushed) {
        session.pushUndoSnapshot();
        undoPushed = true;
      }
      const el = sheetRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const rawPtr = Math.round(((ev.clientX - rect.left) / Math.max(1, rect.width)) * duration);
      let desiredAnchor = Math.max(0, Math.min(duration, rawPtr + grabOffset));
      const doSnap = magnet ? !ev.shiftKey : ev.shiftKey;
      if (doSnap) {
        let best = desiredAnchor;
        let minDiff = Math.max(1, (8 / Math.max(1, rect.width)) * duration);
        for (const p of snapArr) {
          const d = Math.abs(p - desiredAnchor);
          if (d <= minDiff) {
            minDiff = d;
            best = p;
          }
        }
        desiredAnchor = best;
      }
      const df = desiredAnchor - anchorOrigFrame;
      if (session.moveKeysFromSnapshot(items, df)) {
        stage.camManager.invalidatePaths();
      }
    };

    const finish = () => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', finish, true);
      window.removeEventListener('pointercancel', finish, true);
      window.removeEventListener('blur', finish);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      if (!moved) {
        onNoMoveClick?.();
      } else {
        setTimeout(() => {
          suppressNextKeyClickRef.current = false;
        }, 0);
      }
    };

    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', finish, true);
    window.addEventListener('pointercancel', finish, true);
    window.addEventListener('blur', finish);
  };

  /**
   * Box Select (Marquee) di area kosong Dope Sheet:
   *   • Klik biasa (< 4 px): hapus multi-seleksi & geser playhead ke posisi klik.
   *   • Klik + seret (≥ 4 px): gambar kotak biru & pilih semua keyframe (channel maupun ringkasan) yang disentuh kotak.
   *   • Tahan Shift saat box select = tambah ke seleksi yang sudah ada.
   */
  const startTrackBoxSelect = (
    e: React.PointerEvent,
    cameraIdForSelect?: string,
    onNoDragClick?: () => void
  ) => {
    if (e.target !== e.currentTarget || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const additive = e.shiftKey;
    const baseSelection = additive ? [...session.selectedKeys] : [];
    let dragging = false;
    let lastSig = '';
    const prevUserSelect = document.body.style.userSelect;

    const collectHits = (xA: number, yA: number, xB: number, yB: number): KeyRef[] => {
      const root = scrollerRef.current;
      if (!root) return [];
      const minX = Math.min(xA, xB);
      const maxX = Math.max(xA, xB);
      const minY = Math.min(yA, yB);
      const maxY = Math.max(yA, yB);
      const hits: KeyRef[] = [];

      root.querySelectorAll<HTMLElement>('[data-kf-id]').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.right >= minX && r.left <= maxX && r.bottom >= minY && r.top <= maxY) {
          const cameraId = el.dataset.kfCam;
          const channel = el.dataset.kfCh as CamChannel | undefined;
          const keyId = el.dataset.kfId;
          if (cameraId && channel && keyId) hits.push({ cameraId, channel, keyId });
        }
      });

      root.querySelectorAll<HTMLElement>('[data-sf-frame]').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.right >= minX && r.left <= maxX && r.bottom >= minY && r.top <= maxY) {
          const cameraId = el.dataset.sfCam;
          const frame = Number(el.dataset.sfFrame);
          if (cameraId && Number.isFinite(frame)) {
            hits.push(...session.getCameraKeyRefsAtFrame(cameraId, frame));
          }
        }
      });

      return hits;
    };

    const onMove = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 4) return;
      if (!dragging) {
        dragging = true;
        document.body.style.userSelect = 'none';
      }
      const scRect = scrollerRef.current?.getBoundingClientRect();
      const x1 = scRect ? Math.max(scRect.left + 232, Math.min(scRect.right, ev.clientX)) : ev.clientX;
      const y1 = scRect ? Math.max(scRect.top, Math.min(scRect.bottom, ev.clientY)) : ev.clientY;
      setMarquee({ x0: startX, y0: startY, x1, y1 });
      const hits = collectHits(startX, startY, x1, y1);
      const combined = additive ? [...baseSelection, ...hits] : hits;
      const sig = combined.map(keyRefToken).sort().join(';');
      if (sig !== lastSig) {
        lastSig = sig;
        session.setSelectedKeys(combined, false);
      }
    };

    const onBlur = () => finish();
    const finish = (ev?: PointerEvent) => {
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', finish, true);
      window.removeEventListener('pointercancel', finish, true);
      window.removeEventListener('blur', onBlur);
      document.body.style.userSelect = prevUserSelect;
      setMarquee(null);
      if (!dragging) {
        if (onNoDragClick) {
          onNoDragClick();
        } else {
          if (!additive) session.clearSelectedKeys();
          if (cameraIdForSelect) session.selectCamera(cameraIdForSelect);
          session.seek(clientXToFrame(ev?.clientX ?? startX, ev?.shiftKey ?? additive));
        }
      }
    };

    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', finish, true);
    window.addEventListener('pointercancel', finish, true);
    window.addEventListener('blur', onBlur);
  };

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && session.selectedKeys.length > 1) {
        session.clearSelectedKeys();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [session]);

  const snapPoints = useMemo(() => {
    const pts = new Set<number>([0, duration, session.frame, workIn, workOut]);
    session.cuts.forEach((c, i) => {
      pts.add(c.frame);
      pts.add(cutEndFrame(session.cuts, i, duration));
    });
    const sc = session.selectedCamera;
    for (const list of allCamKeyLists(sc)) list.forEach((k) => pts.add(k.frame));
    proj.aiStage.keys.forEach((k) => {
      if (k.kind !== 'move' && k.kind !== 'pose' && k.kind !== 'horseMove') pts.add(k.frame);
    });
    (proj.aiStage.fx ?? []).forEach((fx) => pts.add(fx.f0));
    return [...pts];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duration, session.frame, workIn, workOut, session.cuts, proj.aiStage.keys, session.selectedCamera, session.editRev]);

  const clientXToFrame = (clientX: number, snap = false): number => {
    const el = sheetRef.current;
    if (!el) return session.frame;
    const rect = el.getBoundingClientRect();
    const raw = Math.round(((clientX - rect.left) / Math.max(1, rect.width)) * duration);
    const clamped = Math.max(0, Math.min(duration, raw));
    if (!snap) return clamped;
    let best = clamped;
    // jangkauan magnet ±8 px di layar (bukan frame tetap) → terasa sama di zoom berapa pun
    let minDiff = Math.max(1, (8 / Math.max(1, rect.width)) * duration);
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
    : // hanya kamera SHOT AKTIF di playhead (keyframe shot lain tidak ditampilkan)
      session.cameras.filter((c) => c.id === activeCamId);

  const isExpanded = (camId: string) =>
    expandedCams[camId] ?? (camId === session.selectedCameraId || camId === activeCamId);

  const getChannelKeys = (cam: RigmoCamera, ch: CamChannel) => camKeysOf(cam, ch);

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

  /* lebar piksel area track (untuk memutuskan isi label blok shot) */
  const [trackPx, setTrackPx] = useState(800);
  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTrackPx(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* navigasi shot */
  const cutsSorted = session.cuts;
  let curShot = -1;
  for (let i = 0; i < cutsSorted.length; i++) if (cutsSorted[i].frame <= session.frame) curShot = i;
  const shotSpan = (i: number): [number, number] => [cutsSorted[i].frame, cutEndFrame(cutsSorted, i, duration)];
  const activeSpan = session.activeShotSpan();
  const goShot = (i: number) => {
    if (i < 0 || i >= cutsSorted.length) return;
    const c = cutsSorted[i];
    session.seek(c.frame);
    session.selectCamera(c.cameraId);
    session.selectTimelineItem({ kind: 'cut', cutId: c.id });
    if (zoom > 1.5) frameRange(...shotSpan(i));
  };
  const shotHue = (i: number) => `hsl(${(i * 47) % 360} 45% 52%)`;

  /* marker kejadian cerita (untuk menyelaraskan cut & key kamera) */
  const storyEvents = useMemo(() => {
    const st = proj.aiStage;
    const nameOf = (id: string) => st.actors.find((a) => a.id === id)?.name ?? st.horses?.find((h) => h.id === id)?.name ?? id;
    const out: Array<{ f: number; label: string; color: string; icon: string }> = [];
    for (const k of st.keys) {
      if (k.kind === 'ragdoll') out.push({ f: k.frame, label: `${nameOf(k.actor)} jatuh${k.fatal ? ' (fatal)' : ''}`, color: '#F06464', icon: '✖' });
      else if (k.kind === 'jump') out.push({ f: k.frame, label: `${nameOf(k.actor)} lompat`, color: '#8FD06A', icon: '⤒' });
      else if (k.kind === 'horseAction') out.push({ f: k.frame, label: `${nameOf(k.horse)} · ${k.action}`, color: '#E6A835', icon: '♞' });
      else if (k.kind === 'mount') out.push({ f: k.frame, label: `${nameOf(k.actor)} naik ${nameOf(k.horse)}`, color: '#6FB7F0', icon: '↑' });
      else if (k.kind === 'dismount') out.push({ f: k.frame, label: `${nameOf(k.actor)} turun`, color: '#6FB7F0', icon: '↓' });
      else if (k.kind === 'sound') out.push({ f: k.frame, label: `SFX ${k.sound}${k.from ? ` · ${nameOf(k.from)}` : ''}`, color: '#B48CF0', icon: '♪' });
    }
    for (const fx of st.fx ?? []) {
      if (fx.kind === 'bullet') out.push({ f: fx.f0, label: `Tembakan ${nameOf(fx.from)} → ${nameOf(fx.to)}`, color: '#FF8A3D', icon: '✸' });
      else out.push({ f: fx.f0, label: `Pintu ${fx.name}`, color: '#C9A36B', icon: '▭' });
    }
    return out.sort((a, b) => a.f - b.f);
  }, [proj.aiStage]);

  return (
    <section
      style={fill ? { height: '100%', minHeight: 0 } : { height: `${heightPx}px` }}
      aria-label="Camera Timeline and Graph Editor"
      onWheel={(e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          setZoom((z) => Math.max(1, Math.min(80, +(z * (e.deltaY < 0 ? 1.15 : 0.87)).toFixed(2))));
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
              <div className={`absolute left-0 top-[24px] z-50 w-[160px] ${BL_MENU_CLS}`}>
                <button
                  type="button"
                  onClick={() => {
                    setEditorMode('dopesheet');
                    setOpenTlMenu(null);
                  }}
                  className={`flex h-[22px] w-full cursor-pointer items-center justify-between rounded-[3px] px-[8px] text-left text-[11px] ${editorMode === 'dopesheet' ? 'bg-[#4772B3] text-white' : 'hover:bg-[#4772B3] hover:text-white'}`}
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
                  className={`flex h-[22px] w-full cursor-pointer items-center justify-between rounded-[3px] px-[8px] text-left text-[11px] ${editorMode === 'graph' ? 'bg-[#4772B3] text-white' : 'hover:bg-[#4772B3] hover:text-white'}`}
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
              <div className={`absolute left-0 top-[24px] z-50 w-[210px] ${BL_MENU_CLS}`}>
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
              <div className={`absolute left-0 top-[24px] z-50 w-[220px] ${BL_MENU_CLS}`}>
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
                <button
                  type="button"
                  onClick={() => {
                    setOpenTlMenu(null);
                    if (window.confirm('Reset semua keyframe kamera di shot ini? Hanya tersisa satu keyframe di awal shot.')) session.resetShotKeys();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 px-3 py-1 text-left text-[11px] hover:bg-[#4772B3] hover:text-white"
                >
                  <IconReset width={11} height={11} />
                  <span>Reset Keyframe Shot Ini</span>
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

          {/* Navigasi shot */}
          {cutsSorted.length > 0 && (
            <div className="ml-1 flex items-center gap-[4px]">
            <div className="flex items-center gap-px overflow-hidden rounded-[4px]">
              <button
                type="button"
                title="Shot sebelumnya"
                onClick={() => goShot(curShot - 1)}
                disabled={curShot <= 0}
                className="flex h-[20px] w-[20px] cursor-pointer items-center justify-center bg-[#545454] text-[10px] text-[#E6E6E6] hover:bg-[#656565] disabled:opacity-40"
              >
                <IconChevronLeft width={12} height={12} />
              </button>
              <span
                title={curShot >= 0 ? cutsSorted[curShot].label : ''}
                className="flex h-[20px] min-w-[54px] items-center justify-center bg-[#545454] px-[8px] text-[11px] tabular-nums text-[#E6E6E6]"
              >
                Shot {curShot + 1}/{cutsSorted.length}
              </span>
              <button
                type="button"
                title="Shot berikutnya"
                onClick={() => goShot(curShot + 1)}
                disabled={curShot >= cutsSorted.length - 1}
                className="flex h-[20px] w-[20px] cursor-pointer items-center justify-center bg-[#545454] text-[10px] text-[#E6E6E6] hover:bg-[#656565] disabled:opacity-40"
              >
                <IconChevronRight width={12} height={12} />
              </button>
            </div>
            <div data-shot-nav className="flex items-center gap-px overflow-hidden rounded-[4px]">
              <button type="button" data-shot-edge="start" title={`Ke frame awal shot aktif${activeSpan ? ` (f${activeSpan.start})` : ''}`} onClick={() => session.jumpShotEdge(-1)} className="flex h-[20px] w-[24px] cursor-pointer items-center justify-center bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]">
                <IconJumpStart width={12} height={12} />
              </button>
              <button type="button" data-shot-key="prev" title="Keyframe sebelumnya di shot aktif" onClick={() => session.jumpKeyInActiveShot(-1)} className="flex h-[20px] w-[24px] cursor-pointer items-center justify-center bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]">
                <IconKeyPrev width={13} height={13} />
              </button>
              <button type="button" data-shot-key="next" title="Keyframe berikutnya di shot aktif" onClick={() => session.jumpKeyInActiveShot(1)} className="flex h-[20px] w-[24px] cursor-pointer items-center justify-center bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]">
                <IconKeyNext width={13} height={13} />
              </button>
              <button type="button" data-shot-edge="end" title={`Ke frame terakhir shot aktif${activeSpan ? ` (f${activeSpan.last})` : ''}`} onClick={() => session.jumpShotEdge(1)} className="flex h-[20px] w-[24px] cursor-pointer items-center justify-center bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]">
                <IconJumpEnd width={12} height={12} />
              </button>
            </div>
            <div className="flex items-center gap-px overflow-hidden rounded-[4px]">
              <button
                type="button"
                title="Zoom timeline ke shot ini"
                onClick={() => curShot >= 0 && frameRange(...shotSpan(curShot))}
                className="flex h-[20px] w-[22px] cursor-pointer items-center justify-center bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]"
              >
                <IconZoomFit width={12} height={12} />
              </button>
              {zoom > 1 && (
                <button
                  type="button"
                  title="Kembali ke seluruh scene"
                  onClick={() => setZoom(1)}
                  className="flex h-[20px] cursor-pointer items-center justify-center bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
                >
                  Semua
                </button>
              )}
            </div>
            </div>
          )}
          {session.selectedKeys.length > 1 && (
            <div className="flex items-center gap-px overflow-hidden rounded-[4px]">
              <span className="flex h-[20px] items-center bg-[#545454] px-[8px] text-[11px] tabular-nums text-[#E6E6E6]">
                {session.selectedKeys.length} keys
              </span>
              <button
                type="button"
                title="Hapus semua keyframe yang terpilih (Delete / Backspace)"
                onClick={() => session.deleteSelectedKeys()}
                className="flex h-[20px] cursor-pointer items-center gap-1 bg-[#7A3434] px-[8px] text-[11px] text-white hover:bg-[#8C3D3D]"
              >
                <IconTrash width={10} height={10} />
                <span>Hapus</span>
              </button>
              <button
                type="button"
                title="Lepas seleksi"
                onClick={() => session.clearSelectedKeys()}
                className="flex h-[20px] w-[18px] cursor-pointer items-center justify-center bg-[#545454] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
              >
                ×
              </button>
            </div>
          )}
        </div>

        {/* Tengah: mode kamera + transport (grup tombol bergabung gaya header Timeline Blender) */}
        <div className="flex items-center gap-[8px]">
          <div className="flex items-center gap-[4px]">
            <Btn
              active={session.spectatorPositioning}
              onClick={() => session.setSpectatorPositioning(!session.spectatorPositioning)}
              title="Terbang: atur posisi kamera dengan W/A/S/D, Space/E naik, Q turun, Shift cepat; seret mouse di viewfinder = arah bidik"
            >
              <IconFly width={12} height={12} />
              Terbang
            </Btn>
            <Btn
              active={session.autoKey}
              onClick={() => session.setAutoKey(!session.autoKey)}
              title={
                session.autoKey
                  ? 'Auto-key kamera NYALA: setiap perubahan kamera tercatat sebagai key di playhead'
                  : 'Auto-key kamera MATI: perubahan kamera hanya pratinjau. Klik untuk mencatat.'
              }
            >
              <IconKey width={10} height={10} />
              Auto-key
            </Btn>
          </div>

          <SceneRecButton session={session} stage={stage} />

          <div className="flex items-center gap-px">
            <button type="button" title="Ke awal area kerja (Shift+←)" onClick={() => session.seek(workIn)} className="flex h-[20px] w-[24px] cursor-pointer items-center justify-center text-[#E6E6E6] rounded-l-[4px] bg-[#545454] hover:bg-[#656565]">
              <IconJumpStart width={12} height={12} />
            </button>
            <button
              type="button"
              title={session.animSel ? 'Key animasi sebelumnya (J)' : 'Keyframe kamera sebelumnya (J)'}
              onClick={() => (session.animSel ? session.stepAnimKey(-1) : session.stepToAdjacentKey(-1))}
              className="flex h-[20px] w-[24px] cursor-pointer items-center justify-center text-[#E6E6E6] bg-[#545454] hover:bg-[#656565]"
            >
              <IconKeyPrev width={13} height={13} />
            </button>
            <button
              type="button"
              title="Putar / jeda (Space)"
              onClick={() => session.togglePlay()}
              className={`flex h-[20px] w-[24px] cursor-pointer items-center justify-center text-[#E6E6E6] ${session.playing ? 'bg-[#4772B3] text-white hover:bg-[#5281C6]' : 'bg-[#545454] hover:bg-[#656565]'}`}
            >
              {session.playing ? <IconPause width={12} height={12} /> : <IconPlay width={12} height={12} />}
            </button>
            <button
              type="button"
              title={session.animSel ? 'Key animasi berikutnya (K)' : 'Keyframe kamera berikutnya (K)'}
              onClick={() => (session.animSel ? session.stepAnimKey(1) : session.stepToAdjacentKey(1))}
              className="flex h-[20px] w-[24px] cursor-pointer items-center justify-center text-[#E6E6E6] bg-[#545454] hover:bg-[#656565]"
            >
              <IconKeyNext width={13} height={13} />
            </button>
            <button type="button" title="Ke akhir area kerja (Shift+→)" onClick={() => session.seek(workOut)} className="flex h-[20px] w-[24px] cursor-pointer items-center justify-center text-[#E6E6E6] rounded-r-[4px] bg-[#545454] hover:bg-[#656565]">
              <IconJumpEnd width={12} height={12} />
            </button>
          </div>
        </div>

        {/* Kanan: frame (field Blender) + timecode + mute + snap + zoom */}
        <div className="flex items-center gap-[6px]">
          <span className="text-[11px] tabular-nums text-[#9E9E9E]" data-tc="1">
            {formatTimecode(session.frame)}
          </span>
          {session.playing ? (
            <div className="flex h-[20px] w-[64px] items-center justify-center rounded-[4px] bg-[#545454] text-[11px] tabular-nums text-[#E6E6E6]" data-fr="1">
              {session.frame}
            </div>
          ) : (
            <div className="w-[64px]">
              <BlenderScrub label="" title="Frame saat ini (seret / klik untuk ketik)" value={session.frame} min={0} max={duration} step={1} digits={0} perPx={0.5} onChange={(v) => session.seek(Math.round(v))} />
            </div>
          )}
          {/* Akhir scene (seperti End di header Timeline Blender): seret / ketik untuk memanjangkan scene */}
          <div className="w-[92px]" data-scene-end>
            <BlenderScrub
              label="Akhir"
              title={`Panjang scene: ${duration} f = ${(duration / FPS).toFixed(1)} dtk. Seret (1 px = 1 f, Ctrl per 10 f) atau klik untuk ketik, mis. 30*24 untuk 30 detik. Rekaman yang lewat akhir juga otomatis memanjangkan scene.`}
              value={duration}
              min={FPS}
              max={FPS * 300}
              step={1}
              digits={0}
              perPx={1}
              disabled={session.playing}
              onDragStart={() => session.pushUndoSnapshot()}
              onChange={(v) => session.updateProjectMeta(proj.id, { duration: Math.round(v) }, { history: false })}
            />
          </div>
          <span className="text-[11px] tabular-nums text-[#9E9E9E]">{(duration / FPS).toFixed(1)} dtk</span>

          <Btn active={session.muted} onClick={() => session.toggleMute()} title={session.muted ? 'Unmute Audio' : 'Mute Audio'} className="!px-[4px]">
            <IconSound width={12} height={12} muted={session.muted} />
          </Btn>
          <Btn
            active={magnet}
            onClick={() => setMagnet((v) => !v)}
            title={magnet ? 'Snap NYALA: drag shot/key menempel ke playhead, awal/akhir shot, key & kejadian (tahan Shift = lepas sementara)' : 'Snap MATI (tahan Shift = snap sementara)'}
            className="!px-[4px]"
          >
            <IconMagnet width={12} height={12} />
          </Btn>
          <div className="w-[72px]">
            <BlenderScrub label="" title="Zoom timeline (×), seret atau klik untuk ketik" value={zoom} min={1} max={80} step={0.5} digits={1} unit="×" perPx={0.1} resetTo={1} onChange={(v) => setZoom(v)} />
          </div>
        </div>
      </div>

      {/* ═══════════════════════ 2. TIMELINE / GRAPH SCROLLABLE WORKSHEET ═══════════════════════ */}
      <div ref={scrollerRef} className="flex min-h-0 flex-1 overflow-x-auto overflow-y-auto">
        <div className="flex min-w-full shrink-0 flex-col" style={{ width: `${Math.max(100, zoom * 100)}%` }}>
          {/* ─── A. STICKY RULER + WORK AREA BAR + MASTER CAMERA SWITCHER ─── */}
          <div className="sticky top-0 z-30 border-b border-[#161616] bg-[#242424]">
            {/* Baris Ruler + Draggable Work Area In/Out */}
            <div className="flex h-[25px] border-b border-[#181818]">
              <div className="sticky left-0 z-20 flex w-[232px] shrink-0 items-center justify-between gap-2 border-r border-[#161616] bg-[#282828] px-2.5 text-[10.5px] text-[#A6A6A6]">
                <span className="min-w-0 truncate">{editorMode === 'graph' ? `F-Curves · ${selectedCam.name}` : 'Channels'}</span>
                <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-[#808080]">{workIn}–{workOut}f</span>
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

                {/* Area hasil simulasi yang sudah ter-cache (playback & seek di sini ringan) */}
                {session.simCachedUpTo > 0 && (
                  <div
                    title={`Simulasi ter-cache 0–${session.simCachedUpTo}f (diisi otomatis saat idle)`}
                    style={{ left: 0, width: `${(Math.min(session.simCachedUpTo, duration) / duration) * 100}%` }}
                    className="pointer-events-none absolute bottom-0 h-[3px] bg-[#5FAF5F]/80"
                  />
                )}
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
                  data-ph="1" style={{ left: pct(session.exactFrame) }}
                  className="pointer-events-none absolute inset-y-0 z-30 -translate-x-1/2 flex flex-col items-center"
                >
                  <div className="rounded-[2px] bg-[#4772B3] px-1.5 py-[1px] font-mono text-[10px] font-medium leading-tight text-white shadow" data-fr="1">
                    {session.frame}
                  </div>
                  <div className="w-[1.5px] flex-1 bg-[#4772B3]" />
                </div>
              </div>
            </div>

            {/* Pinned Master Camera Switcher Track */}
            <div className="flex h-[36px] bg-[#252525]">
              <div className="sticky left-0 z-20 flex w-[232px] shrink-0 items-center justify-between border-r border-[#161616] bg-[#2A2A2A] px-2.5 text-[11px] font-medium text-[#DFDFDF]">
                <div className="flex items-center gap-1.5">
                  <IconMarkerCut width={12} height={12} className="text-[#57B87B]" />
                  <span>Shot kamera</span>
                </div>
                <span className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] text-[#8C8C8C]">{session.cuts.length}</span>
                  <button
                    type="button"
                    title="Buat KAMERA BARU tepat di pandangan viewport sekarang + SHOT 3 detik mulai di playhead (dipotong shot berikutnya). Atur dulu pandangan di viewport, lalu klik."
                    onClick={() => {
                      stage.addShotFromView(3);
                      onOpenInspectorTab('rig');
                    }}
                    className="h-[18px] cursor-pointer whitespace-nowrap rounded-[4px] bg-[#545454] px-1.5 text-[10px] text-[#E6E6E6] hover:bg-[#4772B3] hover:text-white"
                  >
                    + Shot
                  </button>
                </span>
              </div>

              <div
                title="Klik ganda: shot baru di sini (kamera terpilih; bila belum ada kamera → kamera dari pandangan viewport)"
                onDoubleClick={(e) => {
                  const f = clientXToFrame(e.clientX, true);
                  const real = session.cameras.find((c) => c.id === session.selectedCamera.id);
                  if (real) {
                    const nextStart = session.cuts.find((c) => c.frame > f)?.frame ?? duration;
                    session.bindCutAtFrame(f, real.id, undefined, Math.min(f + 3 * FPS, nextStart));
                  } else {
                    session.seek(f);
                    stage.addShotFromView(3);
                  }
                }}
                className="relative flex-1 bg-[#1E1E1E]"
              >
                {session.cuts.map((cut, idx) => {
                  const nextF = cutEndFrame(session.cuts, idx, duration);
                  const span = Math.max(1, nextF - cut.frame);
                  const camObj = session.cameras.find((c) => c.id === cut.cameraId) ?? session.cameras[0];
                  const isChosen =
                    session.selectedItem?.kind === 'cut' && session.selectedItem.cutId === cut.id;
                  const isCurrentShot =
                    session.exactFrame >= cut.frame && session.exactFrame < nextF;
                  const px = (span / duration) * trackPx;
                  const title = cut.label || camObj?.name || 'Shot';

                  return (
                    <div
                      key={cut.id}
                      style={{
                        left: pct(cut.frame),
                        width: `${(span / duration) * 100}%`,
                      }}
                      title={`#${idx + 1} · ${title}\nKamera: ${camObj?.name ?? '-'}\n${cut.frame}f–${nextF}f · ${(span / FPS).toFixed(1)} s\nKlik: pilih · Klik ganda: ke shot & edit kamera · Drag tepi KIRI = mulai, tepi KANAN = selesai (menempel ke playhead & kejadian bila Snap nyala; Shift = kebalikannya) · Klik kanan: akhiri/mulai di playhead`}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        session.selectTimelineItem({ kind: 'cut', cutId: cut.id });
                        setCtxMenu({ x: e.clientX, y: e.clientY, kind: 'cut', cutId: cut.id, frame: cut.frame });
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        session.selectTimelineItem({ kind: 'cut', cutId: cut.id });
                        session.selectCamera(cut.cameraId);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        session.seek(cut.frame);
                        session.selectCamera(cut.cameraId);
                        onOpenInspectorTab('rig');
                      }}
                      className={`absolute inset-y-[2px] flex cursor-pointer flex-col justify-center overflow-hidden rounded-[2px] border pl-[7px] pr-1 leading-tight ${
                        isChosen
                          ? 'border-[#FFAF29] bg-[#3E3A32] text-white'
                          : isCurrentShot
                            ? 'border-[#4772B3]/70 bg-[#2F3746] text-white'
                            : 'border-[#363636] bg-[#2B2B2B] text-[#CCCCCC] hover:bg-[#343434]'
                      }`}
                    >
                      {(
                        <div
                          title={`Drag: MULAI shot (${magnet ? "Shift = lepas snap" : "Shift = snap"})`}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            if (e.button !== 0) return;
                            session.pushUndoSnapshot();
                            e.currentTarget.setPointerCapture(e.pointerId);
                          }}
                          onPointerMove={(e) => {
                            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                            session.moveCut(cut.id, clientXToFrame(e.clientX, snapFor(e)));
                          }}
                          onPointerUp={(e) => {
                            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                              e.currentTarget.releasePointerCapture(e.pointerId);
                            }
                          }}
                          className="absolute inset-y-0 left-0 z-10 w-2.5 cursor-ew-resize bg-white/0 hover:bg-white/25"
                        />
                      )}
                      {/* tepi kanan: SELESAI shot (durasi) */}
                      <div
                        title={`Drag: SELESAI shot / durasi (${magnet ? "Shift = lepas snap" : "Shift = snap"})`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          if (e.button !== 0) return;
                          session.pushUndoSnapshot();
                          e.currentTarget.setPointerCapture(e.pointerId);
                        }}
                        onPointerMove={(e) => {
                          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                          session.setCutEnd(cut.id, clientXToFrame(e.clientX, snapFor(e)));
                        }}
                        onPointerUp={(e) => {
                          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
                        }}
                        className="absolute inset-y-0 right-0 z-10 w-2.5 cursor-ew-resize bg-white/10 hover:bg-white/40"
                      />

                      <span className="pointer-events-none absolute inset-y-0 left-0 w-[3px]" style={{ background: shotHue(idx) }} />
                      {px < 30 ? (
                        <span className="text-center font-mono text-[9.5px] font-semibold text-[#EEE]">{idx + 1}</span>
                      ) : (
                        <>
                          <span className="flex min-w-0 items-center gap-1 text-[10.5px]">
                            <span className="shrink-0 rounded-[2px] bg-black/35 px-[3px] font-mono text-[9.5px] font-semibold">{idx + 1}</span>
                            {px >= 60 && <span className="truncate">{title}</span>}
                          </span>
                          {px >= 60 && (
                            <span className="truncate font-mono text-[9px] text-[#9A9A9A]">
                              {(span / FPS).toFixed(1)}s · {cut.frame}f{camObj && cut.label && camObj.name !== cut.label ? ` · ${camObj.name}` : ''}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}

                <div
                  data-ph="1" style={{ left: pct(session.exactFrame) }}
                  className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]"
                />
              </div>
            </div>
          </div>

          {/* 2D / 2.5D Motion Track (Full 2D = skip render 3D biar ringan; bisa di-insert ripple-shift atau di-append di akhir timeline) */}
          <div className="flex h-[28px] border-t border-[#161616] bg-[#242428]">
            <div className="sticky left-0 z-20 flex w-[232px] shrink-0 items-center justify-between border-r border-[#161616] bg-[#2A2931] px-2.5 text-[11px] font-medium text-[#E4E0F5]">
              <span title="Segmen 2D / 2.5D Motion Graphics. Mode 2D FULL otomatis mematikan render 3D agar ringan!">
                Grafis 2D
              </span>
              <span className="flex items-center gap-1">
                <button
                  type="button"
                  title="Sisipkan klip 2D/2.5D di Playhead & geser (shift) shot 3D sesudahnya otomatis"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    const r = e.currentTarget.getBoundingClientRect();
                    setOpenMotionPicker({ action: 'insert', x: r.left, y: r.bottom + 4 });
                  }}
                  className="h-[18px] cursor-pointer whitespace-nowrap rounded-[4px] bg-[#545454] px-1.5 text-[10px] text-[#E6E6E6] hover:bg-[#4772B3] hover:text-white"
                >
                  + Sisip
                </button>
                <button
                  type="button"
                  title="Append klip 2D/2.5D baru di ujung akhir timeline"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    const r = e.currentTarget.getBoundingClientRect();
                    setOpenMotionPicker({ action: 'append', x: r.left, y: r.bottom + 4 });
                  }}
                  className="h-[18px] cursor-pointer whitespace-nowrap rounded-[4px] bg-[#545454] px-1.5 text-[10px] text-[#E6E6E6] hover:bg-[#4772B3] hover:text-white"
                >
                  + Di akhir
                </button>
              </span>
            </div>
            <div
              title="Double-click: sisipkan klip 2D/2.5D di titik ini (dengan timeline shift)"
              className="relative flex-1 bg-[#1B1A20]"
              onDoubleClick={(e) => {
                session.seek(clientXToFrame(e.clientX, true));
                session.insertMotionClipAtPlayhead(undefined, true);
              }}
            >
              {session.motionClips.map((mc) => {
                const span = Math.max(1, mc.f1 - mc.f0);
                const sel = session.selectedItem?.kind === 'motion2d' && session.selectedItem.clipId === mc.id;
                const isFull = mc.mode === 'full2d';
                const accent = mc.color ?? (isFull ? '#8B5CF6' : '#06B6D4');
                const startMcDrag = (edge: 'f0' | 'f1' | 'move') => (e: React.PointerEvent) => {
                  e.stopPropagation();
                  if (e.button !== 0) return;
                  session.selectTimelineItem({ kind: 'motion2d', clipId: mc.id });
                  session.pushUndoSnapshot();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setMotionDrag({ id: mc.id, edge, x0: e.clientX, base0: mc.f0, base1: mc.f1 });
                };
                return (
                  <div
                    key={mc.id}
                    title={`${mc.label}\nMode: ${isFull ? 'FULL 2D/2.5D (Render 3D OFF / Ringan)' : 'OVERLAY di atas 3D'}\n${mc.f0}f–${mc.f1}f (${(span / FPS).toFixed(1)}s)\nDrag badan = geser · Drag tepi = ubah durasi · Klik kanan = opsi mode/hapus`}
                    style={{
                      left: pct(mc.f0),
                      width: `${(span / duration) * 100}%`,
                      minWidth: 26,
                      backgroundColor: isFull ? 'rgba(109, 68, 198, 0.42)' : 'rgba(14, 148, 178, 0.28)',
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      session.selectTimelineItem({ kind: 'motion2d', clipId: mc.id });
                      setCtxMenu({ x: e.clientX, y: e.clientY, kind: 'motion2d', clipId: mc.id, frame: mc.f0 });
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      session.selectTimelineItem({ kind: 'motion2d', clipId: mc.id });
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      session.seek(mc.f0);
                    }}
                    onPointerDown={startMcDrag('move')}
                    onPointerMove={(e) => {
                      if (!motionDrag || motionDrag.id !== mc.id || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                      const df = clientXToFrame(e.clientX, snapFor(e)) - clientXToFrame(motionDrag.x0, false);
                      if (motionDrag.edge === 'move') {
                        const nf0 = Math.max(0, motionDrag.base0 + df);
                        session.updateMotionClip(mc.id, { f0: nf0, f1: nf0 + (motionDrag.base1 - motionDrag.base0) });
                      } else if (motionDrag.edge === 'f0') {
                        session.updateMotionClip(mc.id, { f0: Math.min(motionDrag.base1 - 6, Math.max(0, motionDrag.base0 + df)) });
                      } else {
                        session.updateMotionClip(mc.id, { f1: Math.max(motionDrag.base0 + 6, motionDrag.base1 + df) });
                      }
                    }}
                    onPointerUp={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
                      setMotionDrag(null);
                    }}
                    className={`absolute inset-y-[2px] flex cursor-grab items-center gap-1.5 overflow-hidden rounded-[2px] border pl-2 pr-1 text-[10px] text-white ${
                      sel ? 'border-[#FFAF29]' : isFull ? 'border-[#9F7AEA]/80' : 'border-[#22D3EE]/70'
                    }`}
                  >
                    <span className="pointer-events-none absolute inset-y-0 left-0 w-[3px]" style={{ background: accent }} />
                    <span
                      className={`shrink-0 rounded-[2px] px-1 py-[0.5px] font-mono text-[8.5px] font-bold ${
                        isFull ? 'bg-[#8B5CF6] text-white' : 'bg-[#0891B2] text-white'
                      }`}
                    >
                      {isFull ? '2D·3D OFF' : '3D·OVL'}
                    </span>
                    <span className="truncate font-medium">{mc.label}</span>
                    <span className="ml-auto shrink-0 font-mono text-[9px] text-white/75">{(span / FPS).toFixed(1)}s</span>
                    <div
                      title="Drag: ubah awal klip 2D"
                      onPointerDown={startMcDrag('f0')}
                      className="absolute inset-y-0 left-0 z-10 w-2 cursor-ew-resize bg-white/0 hover:bg-white/30"
                    />
                    <div
                      title="Drag: ubah akhir klip 2D"
                      onPointerDown={startMcDrag('f1')}
                      className="absolute inset-y-0 right-0 z-10 w-2 cursor-ew-resize bg-white/0 hover:bg-white/30"
                    />
                  </div>
                );
              })}
              <div data-ph="1" style={{ left: pct(session.exactFrame) }} className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]" />
            </div>
          </div>

          {/* Slow-Mo / Speed Ramp Track (milik user; edit = retime aksi, dialog, efek, audio & — opsional — kamera) */}
          <div className="flex h-[25px] border-t border-[#161616] bg-[#252525]">
            <div className="sticky left-0 z-20 flex w-[232px] shrink-0 items-center justify-between border-r border-[#161616] bg-[#2A2A2A] px-2.5 text-[11px] font-medium text-[#DFDFDF]">
              <span title="Slow-motion / speed ramp: ramp masuk/keluar dengan kurva masing-masing">Kecepatan (slow-mo)</span>
              <button
                type="button"
                title="Tambah slow-mo di playhead (2 detik, 0.25×, ramp 6f). Double-click lane juga bisa."
                onClick={() => session.addTimeWarpAtPlayhead(session.retimeCamerasOnWarp)}
                className="h-[18px] cursor-pointer whitespace-nowrap rounded-[4px] bg-[#545454] px-1.5 text-[10px] text-[#E6E6E6] hover:bg-[#4772B3] hover:text-white"
              >
                + Slow-Mo
              </button>
            </div>
            <div
              className="relative flex-1 bg-[#1E1E1E]"
              onDoubleClick={(e) => {
                session.seek(clientXToFrame(e.clientX, true));
                session.addTimeWarpAtPlayhead(session.retimeCamerasOnWarp);
                onOpenInspectorTab('curve');
              }}
            >
              {session.timeWarps.map((w) => {
                const dr = warpDrag?.id === w.id ? warpDrag : null;
                const f0 = dr ? dr.f0 : w.f0;
                const f1 = dr ? dr.f1 : w.f1;
                const a = f0 - w.rampIn;
                const b = f1 + w.rampOut;
                const sel = session.selectedItem?.kind === 'warp' && session.selectedItem.warpId === w.id;
                const total = Math.max(1, b - a);
                const startDrag = (edge: 'f0' | 'f1' | 'move') => (e: React.PointerEvent) => {
                  e.stopPropagation();
                  if (e.button !== 0) return;
                  session.selectTimelineItem({ kind: 'warp', warpId: w.id });
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setWarpDrag({ id: w.id, edge, x0: e.clientX, f0: w.f0, f1: w.f1, base0: w.f0, base1: w.f1 });
                };
                return (
                  <div
                    key={w.id}
                    title={`Slow-mo ${w.rate}× · ${f0}f–${f1}f · ramp ${w.rampIn}f/${w.rampOut}f · drag tepi/badan, klik untuk edit`}
                    style={{ left: pct(a), width: `${(total / duration) * 100}%`, minWidth: 30 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      session.selectTimelineItem({ kind: 'warp', warpId: w.id });
                      onOpenInspectorTab('curve');
                    }}
                    onPointerDown={startDrag('move')}
                    onPointerMove={(e) => {
                      if (!warpDrag || warpDrag.id !== w.id || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                      const df = clientXToFrame(e.clientX, snapFor(e)) - clientXToFrame(warpDrag.x0, false);
                      if (warpDrag.edge === 'move') setWarpDrag({ ...warpDrag, f0: warpDrag.base0 + df, f1: warpDrag.base1 + df });
                      else if (warpDrag.edge === 'f0') setWarpDrag({ ...warpDrag, f0: Math.min(warpDrag.base1 - 1, warpDrag.base0 + df) });
                      else setWarpDrag({ ...warpDrag, f1: Math.max(warpDrag.base0 + 1, warpDrag.base1 + df) });
                    }}
                    onPointerUp={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
                      if (warpDrag && warpDrag.id === w.id && (warpDrag.f0 !== w.f0 || warpDrag.f1 !== w.f1)) {
                        session.updateTimeWarp(w.id, { f0: warpDrag.f0, f1: warpDrag.f1 }, session.retimeCamerasOnWarp, true);
                      }
                      setWarpDrag(null);
                    }}
                    className={`absolute inset-y-[2px] cursor-grab overflow-hidden rounded-[2px] border ${sel ? 'border-[#FFAF29]' : 'border-[#7A5A2E]'}`}
                  >
                    {/* ramp in · tahan · ramp out */}
                    <div className="absolute inset-0 flex">
                      <div style={{ width: `${(w.rampIn / total) * 100}%`, background: 'linear-gradient(90deg, rgba(230,168,53,0.05), rgba(230,168,53,0.45))' }} />
                      <div className="flex flex-1 items-center justify-center bg-[#E6A835]/45 text-[10px] font-medium text-white">
                        {w.rate < 1 ? `${(1 / w.rate).toFixed(1)}× slow` : `${w.rate.toFixed(2)}×`}
                      </div>
                      <div style={{ width: `${(w.rampOut / total) * 100}%`, background: 'linear-gradient(90deg, rgba(230,168,53,0.45), rgba(230,168,53,0.05))' }} />
                    </div>
                    <div
                      title="Drag: awal slow-mo"
                      onPointerDown={startDrag('f0')}
                      style={{ left: `${(w.rampIn / total) * 100}%` }}
                      className="absolute inset-y-0 z-10 w-[5px] -translate-x-1/2 cursor-ew-resize bg-white/0 hover:bg-white/40"
                    />
                    <div
                      title="Drag: akhir slow-mo"
                      onPointerDown={startDrag('f1')}
                      style={{ left: `${((f1 - a) / total) * 100}%` }}
                      className="absolute inset-y-0 z-10 w-[5px] -translate-x-1/2 cursor-ew-resize bg-white/0 hover:bg-white/40"
                    />
                  </div>
                );
              })}
              <div data-ph="1" style={{ left: pct(session.exactFrame) }} className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]" />
            </div>
          </div>

          {/* Kejadian cerita: titik acuan untuk cut & key kamera (Shift saat drag = snap ke sini) */}
          <div className="flex h-[22px] border-t border-[#161616] bg-[#232323]">
            <div className="sticky left-0 z-20 flex w-[232px] shrink-0 items-center justify-between border-r border-[#161616] bg-[#2A2A2A] px-2.5 text-[11px] font-medium text-[#DFDFDF]">
              <span title="Kejadian dari koreografi: jatuh, aksi kuda, naik/turun kuda, tembakan, pintu, SFX. Klik = lompat ke frame.">Kejadian cerita</span>
              <span className="font-mono text-[10px] text-[#8C8C8C]">{storyEvents.length}</span>
            </div>
            <div
              className="relative flex-1 bg-[#1C1C1C]"
              onPointerDown={(e) => {
                if (e.target === e.currentTarget && e.button === 0) session.seek(clientXToFrame(e.clientX, true));
              }}
            >
              {storyEvents.map((ev, i) => {
                const nextPx = i + 1 < storyEvents.length ? ((storyEvents[i + 1].f - ev.f) / duration) * trackPx : 999;
                return (
                  <button
                    key={`${ev.f}_${i}`}
                    type="button"
                    title={`${ev.label} @ ${ev.f}f (${formatTimecode(ev.f)})`}
                    onClick={(e) => {
                      e.stopPropagation();
                      session.seek(ev.f);
                    }}
                    style={{ left: pct(ev.f), maxWidth: Math.max(12, nextPx - 2) }}
                    className="absolute inset-y-[2px] flex cursor-pointer items-center gap-[3px] overflow-hidden whitespace-nowrap border-l-2 pl-[2px] pr-1 text-[9.5px] text-[#DADADA] hover:bg-white/10"
                  >
                    <span style={{ color: ev.color }} className="shrink-0 text-[10px] leading-none">
                      {ev.icon}
                    </span>
                    {nextPx > 46 && <span className="truncate">{ev.label}</span>}
                    <span className="pointer-events-none absolute inset-y-0 left-[-2px] w-[2px]" style={{ background: ev.color }} />
                  </button>
                );
              })}
              <div data-ph="1" style={{ left: pct(session.exactFrame) }} className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]" />
            </div>
          </div>

          {/* ─── B1. MODE DOPE SHEET / MULTI-LAYER TRACKS ─── */}
          {editorMode === 'dopesheet' ? (
            <>
              {/* Keyframe sendi aktor buatan user (di atas track kamera agar langsung terlihat) */}
              <ActorAnimRows session={session} stage={stage} duration={duration} pct={pct} />
              {visibleCameras.map((cam) => {
                const open = isExpanded(cam.id);
                const isSelCam = cam.id === session.selectedCameraId;
                const isLiveCam = cam.id === activeCamId;

                const summaryFrames = [
                  ...new Set([
                    ...allCamKeyLists(cam).flatMap((l) => l.map((k) => k.frame)),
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
                        onPointerDown={(e) => startTrackBoxSelect(e, cam.id)}
                        className="relative flex-1 bg-[#252525]"
                      >
                        {summaryFrames.map((sf) => {
                          const frameRefs = session.getCameraKeyRefsAtFrame(cam.id, sf);
                          const selAllSum = frameRefs.length > 0 && frameRefs.every((r) => selectedKeyTokens.has(keyRefToken(r)));
                          const selPartSum = !selAllSum && frameRefs.some((r) => selectedKeyTokens.has(keyRefToken(r)));
                          const selSum = selAllSum || selPartSum;
                          return (
                          <button
                            key={sf}
                            type="button"
                            data-sf-cam={cam.id}
                            data-sf-frame={sf}
                            title={`Semua keyframe kamera @ ${sf}f · klik = pilih · Shift+klik = tambah seleksi · drag = geser · Del = hapus`}
                            style={{ left: pct(sf) }}
                            onPointerDown={(e) => {
                              session.selectCamera(cam.id);
                              startKeyDrag(e, frameRefs, sf, () => {
                                session.seek(sf);
                              });
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (suppressNextKeyClickRef.current) return;
                            }}
                            className={`absolute top-1/2 z-10 flex cursor-grab items-center justify-center active:cursor-grabbing ${
                              selAllSum
                                ? '-ml-[6px] -mt-[6px] h-3 w-3 text-[#FFAF29]'
                                : selPartSum
                                  ? '-ml-[6px] -mt-[6px] h-3 w-3 text-[#E5C07B]'
                                  : '-ml-[5px] -mt-[5px] h-2.5 w-2.5 text-[#BDBDBD] hover:text-white'
                            }`}
                          >
                            <svg width={selSum ? 12 : 9} height={selSum ? 12 : 9} viewBox="0 0 10 10">
                              <path d="M5 1L9 5L5 9L1 5Z" fill="currentColor" stroke="#141414" strokeWidth="1" />
                            </svg>
                          </button>
                          );
                        })}

                        <div
                          data-ph="1" style={{ left: pct(session.exactFrame) }}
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
                          <div key={ch.id}>
                          <div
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
                              onPointerDown={(e) => startTrackBoxSelect(e, cam.id)}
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
                                    onPointerDown={(e) =>
                                      startTrackBoxSelect(e, cam.id, () => {
                                        session.selectTimelineItem({
                                          kind: 'camKey',
                                          cameraId: cam.id,
                                          channel: ch.id,
                                          keyId: k.id,
                                        });
                                        onOpenInspectorTab('curve');
                                      })
                                    }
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
                                const ref: KeyRef = { cameraId: cam.id, channel: ch.id, keyId: k.id };
                                const isChosen = selectedKeyTokens.has(keyRefToken(ref));
                                return (
                                  <button
                                    key={k.id}
                                    type="button"
                                    data-kf-cam={cam.id}
                                    data-kf-ch={ch.id}
                                    data-kf-id={k.id}
                                    style={{ left: pct(k.frame) }}
                                    title={`${ch.label} @ ${k.frame}f · ${curveShortLabel(k.curve)} (Drag = geser · Shift+Klik = multi-pilih · Klik kanan = menu)`}
                                    onContextMenu={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      if (!isChosen || session.selectedKeys.length <= 1) {
                                        session.selectTimelineItem({
                                          kind: 'camKey',
                                          cameraId: cam.id,
                                          channel: ch.id,
                                          keyId: k.id,
                                        });
                                      }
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
                                      startKeyDrag(e, [ref], k.frame, () => {
                                        session.seek(k.frame);
                                      });
                                    }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (suppressNextKeyClickRef.current) return;
                                    }}
                                    className="absolute top-1/2 z-20 -ml-[5.5px] -mt-[5.5px] flex h-3 w-3 cursor-grab items-center justify-center active:cursor-grabbing"
                                  >
                                    <KeyDiamond curve={k.curve} selected={isChosen} />
                                  </button>
                                );
                              })}

                              <div
                                data-ph="1" style={{ left: pct(session.exactFrame) }}
                                className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]"
                              />
                            </div>
                          </div>
                          {TRACK_GROUPS[ch.id].map((g) => (
                              <div key={g} className="flex h-[24px] border-t border-[#1B1B1B] bg-[#1A1D22]">
                                <div className="sticky left-0 z-20 flex w-[232px] shrink-0 items-center gap-1.5 border-r border-[#161616] bg-[#23272E] pl-9 pr-2 text-[10.5px] text-[#B9C6DA]">
                                  <span>↳ Easing {GROUP_LABEL[g]}</span>
                                </div>
                                <div
                                  onPointerDown={(e) => startTrackBoxSelect(e, cam.id)}
                                  className="relative flex-1"
                                >
                                  {keys.length < 2 && ch.id !== 'transform' ? (
                                    <span className="absolute inset-y-0 left-2 flex items-center whitespace-nowrap text-[10px] text-[#6E7A8C]">
                                      Butuh minimal 2 keyframe {GROUP_LABEL[g]} untuk easing
                                    </span>
                                  ) : keys.length < 2 ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        session.selectCamera(cam.id);
                                        session.ensureShotStartEndKeys(cam.id);
                                      }}
                                      title="Easing butuh minimal 2 key Location & Aim (awal & akhir gerak). Klik untuk membuat key di awal & akhir shot kamera ini."
                                      style={{ left: pct(keys[0]?.frame ?? session.frame) }}
                                      className="absolute inset-y-[3px] ml-2 cursor-pointer whitespace-nowrap rounded-[3px] border border-dashed border-[#4772B3]/70 px-2 text-[10px] text-[#9DB6DE] hover:bg-[#4772B3]/25"
                                    >
                                      + Buat key awal & akhir shot (untuk gerak/easing)
                                    </button>
                                  ) : (
                                    keys.slice(0, -1).map((k, idx) => {
                                      const nk = keys[idx + 1];
                                      const spanF = nk.frame - k.frame;
                                      if (spanF <= 0) return null;
                                      const c = groupCurve(k, g);
                                      const wPx = (spanF / duration) * trackPx;
                                      const isOpen = easeMenu?.keyId === k.id && easeMenu.group === g;
                                      return (
                                        <button
                                          key={k.id}
                                          type="button"
                                          title={`Easing ${GROUP_LABEL[g]} f${k.frame} → f${nk.frame}: ${groupLabel(k, g)} · klik untuk ganti`}
                                          onPointerDown={(e) => e.stopPropagation()}
                                          onClick={(e) => {
                                            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                            session.selectTimelineItem({ kind: 'camKey', cameraId: cam.id, channel: GROUP_TRACK[g], keyId: k.id });
                                            setEaseMenu(isOpen ? null : { x: r.left + Math.min(r.width / 2, 120), y: r.top, cameraId: cam.id, keyId: k.id, group: g });
                                          }}
                                          style={{ left: pct(k.frame), width: `${(spanF / duration) * 100}%` }}
                                          className={`absolute inset-y-[2px] flex cursor-pointer items-center justify-center gap-1 overflow-hidden rounded-[3px] border px-1 text-[10px] ${
                                            isOpen ? 'border-[#FFAF29] bg-[#3E3A32] text-white' : 'border-[#34445E] bg-[#26324A]/70 text-[#D6E2F5] hover:bg-[#33466A]'
                                          }`}
                                        >
                                          {c && wPx > 34 && <EaseThumb curve={c} w={26} h={16} />}
                                          {wPx > 70 && <span className="truncate">{groupLabel(k, g)}</span>}
                                          {wPx > 70 && <span className="text-[9px] opacity-60">▾</span>}
                                        </button>
                                      );
                                    })
                                  )}
                                  <div data-ph="1" style={{ left: pct(session.exactFrame) }} className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]" />
                                </div>
                              </div>
                            ))}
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
                  onPointerDown={(e) => startTrackBoxSelect(e)}
                  className="relative flex-1"
                >
                  {proj.aiStage.keys
                    .filter((k) => k.kind === 'line' || k.kind === 'ragdoll' || k.kind === 'jump')
                    .map((k) => {
                      const span =
                        k.kind === 'line'
                          ? lineFrames(k.text, k.voice?.duration ?? k.dur)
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
                          title={`${text} (@ ${k.frame}f · Click to jump & frame actor)`}
                          className="absolute inset-y-[3px] flex cursor-pointer items-center overflow-hidden rounded-[2px] border border-[#383838] bg-[#292929] px-1.5 text-[10px] text-[#BDBDBD] hover:bg-[#343434] hover:text-white"
                        >
                          <span className="truncate">{text}</span>
                        </div>
                      );
                    })}

                  <div
                    data-ph="1" style={{ left: pct(session.exactFrame) }}
                    className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]"
                  />
                </div>
              </div>
              {/* Ruang kosong bawah Dope Sheet agar Box Select bisa dimulai dari bawah baris terakhir */}
              <div className="flex min-h-[32px] flex-1 bg-[#1B1B1B]">
                <div className="sticky left-0 z-20 w-[232px] shrink-0 border-r border-[#161616] bg-[#222222]" />
                <div
                  onPointerDown={(e) => startTrackBoxSelect(e)}
                  className="relative flex-1"
                >
                  <div
                    data-ph="1" style={{ left: pct(session.exactFrame) }}
                    className="pointer-events-none absolute inset-y-0 z-20 w-[1.5px] bg-[#4772B3]"
                  />
                </div>
              </div>
            </>
          ) : (
            <GraphEditor session={session} stage={stage} cam={selectedCam} duration={duration} onOpenInspectorTab={onOpenInspectorTab} onFrameRange={frameRange} />
          )}
        </div>
      </div>

      {/* Popover easing Lokasi / Rotasi */}
      {easeMenu &&
        (() => {
          const cam = session.cameras.find((c) => c.id === easeMenu.cameraId);
          const track = GROUP_TRACK[easeMenu.group];
          const arr = cam ? camKeysOf(cam, track) : undefined;
          const key = arr?.find((k) => k.id === easeMenu.keyId);
          if (!cam || !arr || !key) return null;
          const nk = arr[arr.indexOf(key) + 1];
          return (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              style={{ left: Math.max(8, Math.min(window.innerWidth - 330, easeMenu.x - 160)), top: Math.max(8, easeMenu.y - 150) }}
              className="fixed z-50 w-[320px] rounded-[5px] border border-[#111] bg-[#262626] p-2 text-[11px] text-[#E6E6E6] shadow-2xl"
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-medium">
                  Easing {GROUP_LABEL[easeMenu.group]} <span className="text-[#8E8E8E]">f{key.frame} → f{nk?.frame ?? '–'}</span>
                </span>
                <button type="button" onClick={() => setEaseMenu(null)} className="px-1 text-[#999] hover:text-white">
                  ✕
                </button>
              </div>
              <EaseGrid
                allowSmoothPath={track === 'transform'}
                current={groupCurve(key, easeMenu.group)}
                onPick={(id) => {
                  applyGroupEase(session, cam.id, key.id, easeMenu.group, id);
                  stage.camManager.invalidatePaths();
                }}
              />
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#8E8E8E]">
                <span>Tiap properti bisa beda easing.</span>
                <button
                  type="button"
                  onClick={() => {
                    session.selectTimelineItem({ kind: 'camKey', cameraId: cam.id, channel: track, keyId: key.id });
                    setEditorMode('graph');
                    setEaseMenu(null);
                  }}
                  className="text-[#7FA7E6] hover:underline"
                >
                  Atur manual di Graph Editor →
                </button>
              </div>
            </div>
          );
        })()}

      {/* Popover Pemilih Template Motion 2D / 2.5D (+ Shift di Playhead atau + Append di Akhir) */}
      {openMotionPicker && (
        <div
          style={{
            left: `${Math.min(window.innerWidth - 260, openMotionPicker.x)}px`,
            top: `${Math.min(window.innerHeight - 240, openMotionPicker.y)}px`,
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed z-50 w-[252px] overflow-hidden rounded-[4px] border border-[#121212] bg-[#25242C] py-1 text-[11px] text-[#E6E6E6] shadow-2xl"
        >
          <div className="border-b border-[#363442] px-3 py-1.5 text-[10.5px] font-semibold text-[#C4B5FD]">
            {openMotionPicker.action === 'append'
              ? 'Append 2D/2.5D di Akhir Timeline'
              : `Insert & Shift 2D/2.5D @ ${session.frame}f`}
          </div>
          {listMotionScenes().length === 0 ? (
            <div className="px-3 py-2 text-[10.5px] text-[#9E9E9E]">Belum ada template 2D terdaftar untuk paket ini.</div>
          ) : (
            listMotionScenes().map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  if (openMotionPicker.action === 'append') session.appendMotionClip(sc.id);
                  else session.insertMotionClipAtPlayhead(sc.id, true);
                  setOpenMotionPicker(null);
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-[#4772B3] hover:text-white"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: sc.color }} />
                  <span className="truncate">{sc.label}</span>
                </span>
                <span className="shrink-0 font-mono text-[9.5px] text-white/70">{sc.defaultSec}s</span>
              </button>
            ))
          )}
        </div>
      )}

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
                  if (session.selectedKeys.length > 1) session.deleteSelectedKeys();
                  else session.deleteChannelKey(ctxMenu.cameraId, ctxMenu.channel, ctxMenu.keyId);
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left text-[#F09898] hover:bg-[#4772B3] hover:text-white"
              >
                {session.selectedKeys.length > 1
                  ? `Delete ${session.selectedKeys.length} Keyframes (Del)`
                  : 'Delete Keyframe'}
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
              <div className="my-1 h-[1px] bg-[#363636]" />
              <button
                type="button"
                onClick={() => {
                  session.pushUndoSnapshot();
                  session.moveCut(ctxMenu.cutId, session.frame);
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
              >
                Mulai shot di playhead ({session.frame}f)
              </button>
              <button
                type="button"
                onClick={() => {
                  session.setCutEnd(ctxMenu.cutId, session.frame, true);
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
              >
                Akhiri shot di playhead ({session.frame}f)
              </button>
              <button
                type="button"
                onClick={() => {
                  session.setCutEnd(ctxMenu.cutId, null, true);
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
              >
                Sampai shot berikutnya (tanpa akhir)
              </button>
              <button
                type="button"
                onClick={() => {
                  session.deleteCut(ctxMenu.cutId);
                  setCtxMenu(null);
                }}
                className="block w-full cursor-pointer px-3 py-1 text-left text-[#F09898] hover:bg-[#4772B3] hover:text-white"
              >
                Hapus shot
              </button>
            </>
          )}

          {ctxMenu.kind === 'motion2d' && (() => {
            const mc = session.motionClips.find((x) => x.id === ctxMenu.clipId);
            if (!mc) return null;
            const isFull = mc.mode === 'full2d';
            return (
              <>
                <div className="border-b border-[#363636] px-3 py-1 text-[10.5px] font-medium text-[#C4B5FD]">
                  2D Motion · {mc.label}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    session.updateMotionClip(mc.id, { mode: isFull ? 'overlay3d' : 'full2d' }, true);
                    setCtxMenu(null);
                  }}
                  className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
                >
                  {isFull ? 'Ubah ke Overlay di atas 3D' : 'Ubah ke Full 2D (Matikan Render 3D)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    session.appendMotionClip(mc.sceneId, (mc.f1 - mc.f0) / FPS);
                    setCtxMenu(null);
                  }}
                  className="block w-full cursor-pointer px-3 py-1 text-left hover:bg-[#4772B3] hover:text-white"
                >
                  Duplikat & Append ke Akhir Timeline
                </button>
                <div className="my-1 h-[1px] bg-[#363636]" />
                <button
                  type="button"
                  onClick={() => {
                    session.deleteMotionClip(mc.id, true);
                    setCtxMenu(null);
                  }}
                  className="block w-full cursor-pointer px-3 py-1 text-left text-[#F09898] hover:bg-[#4772B3] hover:text-white"
                >
                  Hapus & Rapatkan Timeline (Ripple)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    session.deleteMotionClip(mc.id, false);
                    setCtxMenu(null);
                  }}
                  className="block w-full cursor-pointer px-3 py-1 text-left text-[#F09898] hover:bg-[#4772B3] hover:text-white"
                >
                  Hapus Klip Saja
                </button>
              </>
            );
          })()}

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

      {/* Kotak Marquee Box Select */}
      {marquee && (
        <div
          style={{
            left: Math.min(marquee.x0, marquee.x1),
            top: Math.min(marquee.y0, marquee.y1),
            width: Math.abs(marquee.x1 - marquee.x0),
            height: Math.abs(marquee.y1 - marquee.y0),
          }}
          className="pointer-events-none fixed z-50 border border-[#4772B3] bg-[#4772B3]/25"
        />
      )}
    </section>
  );
}
