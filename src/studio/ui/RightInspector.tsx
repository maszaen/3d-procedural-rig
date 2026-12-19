/**
 * RightInspector.tsx — Outliner + Properties Editor Otentik Blender 4.2:
 *   • Resizable Outliner/Properties Split + Search Filter di Outliner
 *   • Ikon Vertikal Properties dengan Warna Semantik Blender Asli (`#E48A3C` Object, `#57B87B` Camera Data,
 *     `#5A8CE6` Constraint, `#E6A835` Curve, `#D86B6B` World) di atas permukaan abu-abu netral `#303030`
 *   • Workflow Shot Start -> End Cepat (`[◀ Shot Start]` · `[Setup Start→End Move]` · `[Shot End ▶]`)
 */
import { ActorRoute } from './ActorRoute';
import { useEffect, useRef, useState } from 'react';
import { AnimInspector } from './AnimInspector';
import { TRAIN_ID } from '../anim/animRig';
import { applyGroupEase, EaseGrid, GROUP_LABEL, groupCurve, TRACK_GROUPS, type EaseGroup } from './EasePicker';
import { cutEndFrame } from '../rigmoFormat';
import { FPS } from '../scene';
import { ASPECT_KEYS, type AspectKey } from '../../sim/engine';
import type { Projection } from '../../sim/cameraRig';
import { camKeysOf, CHANNELS_OF, CURVE_PRESETS, makeCurve, type ActorTargetBone, type CameraAimMode, type CamChannel, type CompositionGuide, type CurveSpec, type RigmoCamera } from '../rigmoFormat';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { BezierCurveEditor } from './BezierCurveEditor';
import { CastPanel } from './CastPanel';
import {
  IconActor,
  IconCamera,
  IconCameraSolid,
  IconCollection,
  IconConstraint,
  IconCurve,
  IconDuplicate,
  IconEye,
  IconHorse,
  IconHuman,
  IconTrain,
  IconObjectTransform,
  IconOutliner,
  IconOutput,
  IconPlus,
  IconScene,
  IconSearch,
  IconTrash,
  IconWorld,
} from './BlenderIcons';
import {
  BlenderCheck,
  BlenderPropRow,
  BlenderScrub,
  BlenderSection,
  Btn,
  KeyDiamondBtn,
} from './BlenderWidgets';

export type InspectorTab = 'rig' | 'tracking' | 'lens' | 'curve' | 'output' | 'world' | 'anim' | 'cast';

const FOCAL_PRESETS = [18, 24, 35, 50, 85, 135];

export function RightInspector({
  session,
  stage,
  widthPx,
  activeTab,
  setActiveTab,
  fill = false,
}: {
  session: RigmoSession;
  stage: RigmoStage;
  widthPx: number;
  activeTab: InspectorTab;
  setActiveTab: (t: InspectorTab) => void;
  /** true = selebar kontainer (layout portrait: right bar di atas timeline) — outliner & properties berdampingan. */
  fill?: boolean;
}) {
  const [outlinerWidth, setOutlinerWidth] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('rigmo.max.outlinerW.v1')) || 340;
    } catch {
      return 340;
    }
  });
  const [outlinerHeight, setOutlinerHeight] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem('rigmo.max.outlinerH.v1'));
      if (Number.isFinite(v) && v >= 110 && v <= 520) return v;
    } catch {
      // Abaikan
    }
    return 228;
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [outlinerSceneRootOpen, setOutlinerSceneRootOpen] = useState(true);
  const [outlinerCamsOpen, setOutlinerCamsOpen] = useState(true);
  const [outlinerGroupsClosed, setOutlinerGroupsClosed] = useState<Record<string, boolean>>({});
  const [renamingCamId, setRenamingCamId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [selectedActorId, setSelectedActorId] = useState<string | null>(null);
  // Memilih aktor untuk dianimasikan (viewport / timeline) → buka tab Animasi Aktor (kecuali sedang di tab Pemeran:
  // memilih pemeran di sana / pemeran baru hasil Tambah ke scene tidak boleh menutup panelnya)
  const animActorId = session.animSel?.actorId ?? null;
  useEffect(() => {
    if (animActorId) {
      setSelectedActorId(animActorId);
      if (activeTab !== 'cast') setActiveTab('anim');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animActorId]);

  const proj = session.project;
  const cam = session.selectedCamera;
  const activeCamAtPlayhead = session.activeCameraAtPlayhead;
  const evalPose = session.evalCameraAtCurrentFrame(cam.id);

  const hasTk = session.hasKeyAtFrame(cam.id, 'transform');
  const hasLk = session.hasKeyAtFrame(cam.id, 'lens');
  const hasSk = session.hasKeyAtFrame(cam.id, 'shake');
  const hasOk = session.hasKeyAtFrame(cam.id, 'optics');

  const selItem = session.selectedItem;
  const selectedCut =
    selItem?.kind === 'cut'
      ? session.cuts.find((c) => c.id === selItem.cutId) ?? null
      : null;

  const q = searchQuery.trim().toLowerCase();
  const filteredCameras = session.cameras.filter((c) => !q || c.name.toLowerCase().includes(q));
  const filteredActors = proj.aiStage.actors.filter((a) => !q || a.name.toLowerCase().includes(q));
  const filteredHorses = (proj.aiStage.horses ?? []).filter((h) => !q || h.name.toLowerCase().includes(q));

  return (
    <aside
      style={fill ? { width: '100%' } : { width: `${widthPx}px` }}
      className={`flex h-full min-h-0 shrink-0 bg-[#303030] text-[#E6E6E6] select-none ${fill ? 'flex-row' : 'flex-col'}`}
    >
      {/* ═══════════════════════ 1. MURNI BLENDER OUTLINER (SCENE OBJECT TREE ONLY!) ═══════════════════════ */}
      <div
        style={fill ? { width: `${outlinerWidth}px` } : { height: `${outlinerHeight}px` }}
        className="flex min-h-0 shrink-0 flex-col bg-[#282828]"
      >
        {/* Header Editor Outliner + Search Filter */}
        <div className="flex h-[28px] shrink-0 items-center gap-1.5 border-b border-[#1A1A1A] bg-[#2D2D2D] px-2 text-[11.5px]">
          <span className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[3px] bg-[#3D3D3D] text-[#D9D9D9]">
            <IconOutliner width={13} height={13} />
          </span>
          <div className="relative flex flex-1 items-center">
            <IconSearch width={11} height={11} className="pointer-events-none absolute left-2 text-[#8E8E8E]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kamera, aktor, kendaraan…"
              className="h-[20px] w-full rounded-[3px] bg-[#1D1D1D] pl-6 pr-2 text-[11px] text-[#E6E6E6] placeholder-[#7A7A7A] outline-none focus:ring-1 focus:ring-[#4772B3]"
            />
          </div>
        </div>

        {/* Pohon Objek Scene Collection (HANYA Entitas Objek Nyata — TANPA tombol aksi teleport!) */}
        <div className="flex-1 overflow-y-auto text-[11.5px]">
          {/* Root Scene Collection */}
          <div className="flex h-[22px] items-center justify-between bg-[#2D2D2D] px-2 text-[#EAEAEA]">
            <button
              type="button"
              onClick={() => setOutlinerSceneRootOpen((v) => !v)}
              className="flex flex-1 cursor-pointer items-center gap-1.5 text-left"
            >
              <span className="w-2.5 text-[9px] text-[#9E9E9E]">{outlinerSceneRootOpen ? '▾' : '▸'}</span>
              <IconScene width={12} height={12} className="text-[#D9D9D9]" />
              <span className="truncate font-medium">Isi scene</span>
            </button>
          </div>

          {outlinerSceneRootOpen && (
            <>
              {/* Sub-Collection 1: Cameras */}
              <div>
                <div className="flex h-[21px] items-center justify-between bg-[#2A2A2A] pl-4 pr-2 text-[#D9D9D9] hover:bg-[#333333]">
                  <button
                    type="button"
                    onClick={() => setOutlinerCamsOpen((v) => !v)}
                    className="flex flex-1 cursor-pointer items-center gap-1.5 text-left"
                  >
                    <span className="w-2.5 text-[9px] text-[#9E9E9E]">{outlinerCamsOpen ? '▾' : '▸'}</span>
                    <IconCollection width={12} height={12} className="text-[#57B87B]" />
                    <span>Kamera</span>
                    <span className="text-[10px] text-[#7A7A7A]">{filteredCameras.length}</span>
                  </button>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        const cp = stage.engine.cam.camera.position;
                        const fwd = stage.engine.cam.sTarget;
                        session.addCamera(
                          [+cp.x.toFixed(2), +cp.y.toFixed(2), +cp.z.toFixed(2)],
                          [+fwd.x.toFixed(2), +fwd.y.toFixed(2), +fwd.z.toFixed(2)],
                          35
                        );
                      }}
                      title="New Camera Object"
                      className="flex h-[17px] w-[17px] cursor-pointer items-center justify-center rounded-[2px] text-[#BDBDBD] hover:bg-[#454545] hover:text-white"
                    >
                      <IconPlus width={11} height={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => session.duplicateCamera(cam.id)}
                      title="Duplicate Camera Object"
                      className="flex h-[17px] w-[17px] cursor-pointer items-center justify-center rounded-[2px] text-[#BDBDBD] hover:bg-[#454545] hover:text-white"
                    >
                      <IconDuplicate width={11} height={11} />
                    </button>
                  </div>
                </div>

                {outlinerCamsOpen &&
                  filteredCameras.map((c, idx) => {
                    const isSel = c.id === cam.id && selectedActorId === null;
                    const isLive = c.id === activeCamAtPlayhead.id;
                    const isRenaming = renamingCamId === c.id;

                    return (
                      <div
                        key={c.id}
                        onClick={() => {
                          setSelectedActorId(null);
                          session.selectCamera(c.id);
                        }}
                        onDoubleClick={() => {
                          setRenamingCamId(c.id);
                          setRenameDraft(c.name);
                        }}
                        title="Click to select · Double-click to rename · Press [.] in Viewport to frame"
                        className={`group flex h-[21px] cursor-pointer items-center justify-between pl-7 pr-2 ${
                          isSel
                            ? 'bg-[#334D80] text-white'
                            : idx % 2 === 0
                              ? 'bg-[#262626] text-[#CCCCCC] hover:bg-[#313131]'
                              : 'bg-[#292929] text-[#CCCCCC] hover:bg-[#313131]'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          <IconCamera
                            width={12}
                            height={12}
                            className={isLive ? 'shrink-0 text-[#FFAF29]' : 'shrink-0 text-[#57B87B]'}
                          />
                          {isRenaming ? (
                            <input
                              type="text"
                              autoFocus
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onBlur={() => {
                                if (renameDraft.trim()) session.updateCameraMeta(c.id, { name: renameDraft.trim() });
                                setRenamingCamId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  if (renameDraft.trim()) session.updateCameraMeta(c.id, { name: renameDraft.trim() });
                                  setRenamingCamId(null);
                                } else if (e.key === 'Escape') {
                                  setRenamingCamId(null);
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                              className="h-[17px] w-full rounded-[2px] bg-[#181818] px-1 text-[11px] text-white outline-none ring-1 ring-[#4772B3]"
                            />
                          ) : (
                            <span className="truncate">{c.name}</span>
                          )}
                        </div>

                        {/* Kolom Pembatas Kanan Khas Blender Outliner (Active Render Camera & Viewport Eye) */}
                        <div onClick={(e) => e.stopPropagation()} className="ml-1 flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => session.bindCutAtFrame(session.frame, c.id)}
                            title={
                              isLive
                                ? 'Active Scene Camera at Current Frame'
                                : 'Set as Active Camera at Playhead (Ctrl+B)'
                            }
                            className={`flex h-[17px] w-[17px] cursor-pointer items-center justify-center rounded-[2px] ${
                              isLive
                                ? 'text-[#FFAF29]'
                                : 'text-[#787878] hover:text-[#DFDFDF]'
                            }`}
                          >
                            <IconCameraSolid width={11} height={11} />
                          </button>
                          <button
                            type="button"
                            onClick={() => session.updateCameraMeta(c.id, { visible: !c.visible })}
                            title="Hide / Show in Viewport"
                            className={`flex h-[17px] w-[17px] cursor-pointer items-center justify-center ${
                              c.visible ? 'text-[#C8C8C8] hover:text-white' : 'text-[#5A5A5A]'
                            }`}
                          >
                            <IconEye width={12} height={12} off={!c.visible} />
                          </button>
                          {session.cameras.length > 1 && (
                            <button
                              type="button"
                              onClick={() => session.deleteCamera(c.id)}
                              title="Delete Camera Object"
                              className="flex h-[17px] w-[17px] cursor-pointer items-center justify-center text-[#787878] opacity-0 group-hover:opacity-100 hover:text-white"
                            >
                              <IconTrash width={11} height={11} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>

              {/* Objek animasi, dikelompokkan per jenis */}
              {(
                [
                  { key: 'human', title: 'Karakter', Icon: IconHuman, color: 'text-[#E8A15A]', items: filteredActors.map((a) => ({ id: a.id, name: a.name })) },
                  { key: 'horse', title: 'Kuda', Icon: IconHorse, color: 'text-[#7FC48F]', items: filteredHorses.map((h) => ({ id: h.id, name: h.name })) },
                  {
                    key: 'vehicle',
                    title: 'Kendaraan',
                    Icon: IconTrain,
                    color: 'text-[#F1CB88]',
                    items: session.trainAvailable && (!q || 'kereta no. 27'.includes(q)) ? [{ id: TRAIN_ID, name: 'Kereta No. 27' }] : [],
                  },
                ] as const
              ).map((g) =>
                g.items.length === 0 ? null : (
                  <div key={g.key}>
                    <div className="flex h-[21px] items-center bg-[#2A2A2A] pl-4 pr-2 text-[#D9D9D9] hover:bg-[#333333]">
                      <button
                        type="button"
                        onClick={() => setOutlinerGroupsClosed((m) => ({ ...m, [g.key]: !m[g.key] }))}
                        className="flex flex-1 cursor-pointer items-center gap-1.5 text-left"
                      >
                        <span className="w-2.5 text-[9px] text-[#9E9E9E]">{outlinerGroupsClosed[g.key] ? '▸' : '▾'}</span>
                        <g.Icon width={12} height={12} className={g.color} />
                        <span>{g.title}</span>
                        <span className="text-[10px] text-[#7A7A7A]">{g.items.length}</span>
                      </button>
                    </div>
                    {!outlinerGroupsClosed[g.key] &&
                      g.items.map((it, idx) => {
                        const isSel = selectedActorId === it.id;
                        return (
                          <div
                            key={it.id}
                            onClick={() => {
                              setSelectedActorId(it.id);
                              session.selectAnimActor(it.id);
                              setActiveTab('anim');
                            }}
                            onDoubleClick={() => (g.key === 'vehicle' ? stage.focusAnimActor(it.id) : stage.focusWorkCameraOnActor(it.id))}
                            title="Klik: pilih untuk dianimasikan · Klik ganda: bingkai di viewport"
                            className={`flex h-[21px] cursor-pointer items-center gap-1.5 pl-7 pr-2 ${
                              isSel ? 'bg-[#334D80] text-white' : idx % 2 === 0 ? 'bg-[#262626] text-[#CCCCCC] hover:bg-[#313131]' : 'bg-[#292929] text-[#CCCCCC] hover:bg-[#313131]'
                            }`}
                          >
                            <g.Icon width={12} height={12} className={`shrink-0 ${g.color}`} />
                            <span className="truncate">{it.name}</span>
                          </div>
                        );
                      })}
                  </div>
                ),
              )}
            </>
          )}
        </div>
      </div>

      {/* Splitter Pembatas Outliner <-> Properties */}
      <div
        title={fill ? 'Drag to resize Outliner width' : 'Drag to resize Outliner height'}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const startY = e.clientY;
          const startX = e.clientX;
          const startH = outlinerHeight;
          const startW = outlinerWidth;
          const el = e.currentTarget;
          el.setPointerCapture(e.pointerId);
          const onMove = (ev: PointerEvent) => {
            if (fill) {
              const nw = Math.max(200, Math.min(700, startW + (ev.clientX - startX)));
              setOutlinerWidth(nw);
              try {
                localStorage.setItem('rigmo.max.outlinerW.v1', String(nw));
              } catch {
                // Abaikan
              }
              return;
            }
            const nh = Math.max(110, Math.min(440, startH + (ev.clientY - startY)));
            setOutlinerHeight(nh);
            try {
              localStorage.setItem('rigmo.max.outlinerH.v1', String(nh));
            } catch {
              // Abaikan
            }
          };
          const onUp = (ev: PointerEvent) => {
            if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
            el.removeEventListener('pointermove', onMove);
            el.removeEventListener('pointerup', onUp);
          };
          el.addEventListener('pointermove', onMove);
          el.addEventListener('pointerup', onUp);
        }}
        className={`shrink-0 bg-[#161616] hover:bg-[#4772B3] ${fill ? 'w-[3px] cursor-ew-resize' : 'h-[3px] cursor-ns-resize'}`}
      />

      {/* ═══════════════════════ 2. BLENDER PROPERTIES EDITOR (BOTTOM) ═══════════════════════ */}
      <div className="flex min-h-0 min-w-0 flex-1">
        {/* Rail tab berlabel: Aktor | Kamera | Proyek */}
        <nav aria-label="Tab properti" className="flex w-[32px] shrink-0 flex-col items-end gap-[2px] overflow-y-auto bg-[#1D1D1D] py-[6px] pl-[4px]">
          {(
            [
              { group: 'Aktor' },
              { id: 'cast', label: 'Pemeran', title: 'Tambah manusia & kuda ke scene, aset pemeran, kostum & bentuk badan', Icon: IconHuman },
              { id: 'anim', label: 'Animasi', title: 'Animasi aktor, kuda & kereta', Icon: IconActor },
              { group: 'Kamera' },
              { id: 'rig', label: 'Posisi', title: 'Posisi & gerak kamera terpilih', Icon: IconObjectTransform },
              { id: 'tracking', label: 'Ikuti', title: 'Kamera mengikuti / membidik aktor', Icon: IconConstraint },
              { id: 'lens', label: 'Lensa', title: 'Lensa, goyangan & fokus kamera', Icon: IconCamera },
              { id: 'curve', label: 'Kurva', title: 'Interpolasi & kurva keyframe kamera', Icon: IconCurve },
              { group: 'Proyek' },
              { id: 'world', label: 'Dunia', title: 'Dunia, scene & paket .rigmo', Icon: IconWorld },
              { id: 'output', label: 'Output', title: 'Format & render', Icon: IconOutput },
            ] as const
          ).map((t, i) => {
            if ('group' in t) {
              // grup tab dipisah jarak (seperti tab Properties Blender), nama grup ada di tooltip tab
              return i ? <div key={'g' + i} className="h-[8px] shrink-0" /> : null;
            }
            const on = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                title={`${t.label}: ${t.title}`}
                aria-label={t.label}
                onClick={() => setActiveTab(t.id)}
                className={`flex h-[26px] w-[28px] shrink-0 cursor-pointer items-center justify-center rounded-l-[4px] ${
                  on ? 'bg-[#303030] text-white' : 'bg-[#2B2B2B] text-[#CFCFCF] hover:bg-[#353535] hover:text-white'
                }`}
              >
                <t.Icon width={15} height={15} />
              </button>
            );
          })}
        </nav>

        {/* Isi Panel Properties */}
        <div className="flex-1 overflow-y-auto bg-[#303030] pb-3">
          {activeTab === 'anim' && <AnimInspector session={session} stage={stage} />}
          {activeTab === 'cast' && <CastPanel session={session} stage={stage} />}
          {activeTab !== 'anim' && activeTab !== 'cast' && proj.aiStage.actors.filter(a => a.id === selectedActorId).map(actor => (
            <ActorRoute key={proj.id + actor.id} actor={actor} session={session} />
          ))}
          {/* Context Breadcrumb Bar ala Blender */}
          {activeTab !== 'anim' && activeTab !== 'cast' && <div className="flex h-[27px] items-center justify-between border-b border-[#222222] bg-[#2A2A2A] px-2.5 text-[11.5px]">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <IconCamera width={13} height={13} className="shrink-0 text-[#57B87B]" />
              <input
                type="text"
                value={cam.name}
                onChange={(e) => session.updateCameraMeta(cam.id, { name: e.target.value })}
                className="h-[20px] min-w-0 flex-1 rounded-[4px] bg-[#1D1D1D] px-[8px] text-[11px] text-[#E6E6E6] outline-none selection:bg-[#4772B3] focus:bg-[#181818]"
              />
            </div>
            <span className="ml-2 shrink-0 text-[11px] tabular-nums text-[#9E9E9E]">
              f{session.frame}
            </span>
          </div>}

          {/* ────────── TAB: OBJECT TRANSFORM (MURNI TRANSFORM — TANPA TOMBOL DUPLIKAT) ────────── */}
          {activeTab === 'rig' && (
            <div>
              <BlenderSection
                title="Transform"
                rightSlot={
                  <KeyDiamondBtn
                    active={hasTk}
                    onClick={() => session.toggleChannelKeyAtPlayhead(cam.id, 'transform')}
                  />
                }
              >
                <BlenderPropRow
                  label={evalPose.aimMode === 'followActor' ? 'Follow Offset' : 'Location'}
                  alignTop
                >
                  {evalPose.aimMode === 'followActor' ? (
                    <div>
                      <BlenderScrub
                        unbounded
                        perPx={0.01}
                        label="X"
                        axis="x"
                        join="top"
                        keyed={hasTk}
                        value={evalPose.followOffset[0]}
                        min={-40}
                        max={40}
                        step={0.01}
                        unit=" m"
                        onDragStart={() => session.pushUndoSnapshot()}
                        onChange={(v) =>
                          session.updateCameraTransform(cam.id, {
                            followOffset: [v, evalPose.followOffset[1], evalPose.followOffset[2]],
                          })
                        }
                      />
                      <BlenderScrub
                        unbounded
                        perPx={0.01}
                        label="Y"
                        axis="y"
                        join="mid"
                        keyed={hasTk}
                        value={evalPose.followOffset[1]}
                        min={-5}
                        max={35}
                        step={0.01}
                        unit=" m"
                        onDragStart={() => session.pushUndoSnapshot()}
                        onChange={(v) =>
                          session.updateCameraTransform(cam.id, {
                            followOffset: [evalPose.followOffset[0], v, evalPose.followOffset[2]],
                          })
                        }
                      />
                      <BlenderScrub
                        unbounded
                        perPx={0.01}
                        label="Z"
                        axis="z"
                        join="bot"
                        keyed={hasTk}
                        value={evalPose.followOffset[2]}
                        min={-40}
                        max={40}
                        step={0.01}
                        unit=" m"
                        onDragStart={() => session.pushUndoSnapshot()}
                        onChange={(v) =>
                          session.updateCameraTransform(cam.id, {
                            followOffset: [evalPose.followOffset[0], evalPose.followOffset[1], v],
                          })
                        }
                      />
                    </div>
                  ) : (
                    <div>
                      <BlenderScrub
                        unbounded
                        perPx={0.01}
                        label="X"
                        axis="x"
                        join="top"
                        keyed={hasTk}
                        value={evalPose.rawEye[0]}
                        min={-200}
                        max={200}
                        step={0.01}
                        unit=" m"
                        onDragStart={() => session.pushUndoSnapshot()}
                        onChange={(v) =>
                          session.updateCameraTransform(cam.id, {
                            eye: [v, evalPose.rawEye[1], evalPose.rawEye[2]],
                          })
                        }
                      />
                      <BlenderScrub
                        unbounded
                        perPx={0.01}
                        label="Y"
                        axis="y"
                        join="mid"
                        keyed={hasTk}
                        value={evalPose.rawEye[1]}
                        min={0.15}
                        max={80}
                        step={0.01}
                        unit=" m"
                        onDragStart={() => session.pushUndoSnapshot()}
                        onChange={(v) =>
                          session.updateCameraTransform(cam.id, {
                            eye: [evalPose.rawEye[0], v, evalPose.rawEye[2]],
                          })
                        }
                      />
                      <BlenderScrub
                        unbounded
                        perPx={0.01}
                        label="Z"
                        axis="z"
                        join="bot"
                        keyed={hasTk}
                        value={evalPose.rawEye[2]}
                        min={-220}
                        max={200}
                        step={0.01}
                        unit=" m"
                        onDragStart={() => session.pushUndoSnapshot()}
                        onChange={(v) =>
                          session.updateCameraTransform(cam.id, {
                            eye: [evalPose.rawEye[0], evalPose.rawEye[1], v],
                          })
                        }
                      />
                    </div>
                  )}
                </BlenderPropRow>

                <BlenderPropRow label="Rotation" alignTop>
                  <div>
                    {(['X (tilt)', 'Y (pan)', 'Z (roll)'] as const).map((lab, i) => (
                      <BlenderScrub
                        unbounded={i !== 0}
                        perPx={0.25}
                        key={lab}
                        label={lab}
                        axis={(['x', 'y', 'z'] as const)[i]}
                        join={i === 0 ? 'top' : i === 1 ? 'mid' : 'bot'}
                        keyed={hasTk}
                        value={evalPose.rot[i]}
                        min={i === 0 ? -89 : -360}
                        max={i === 0 ? 89 : 360}
                        step={0.25}
                        digits={1}
                        unit="°"
                        onDragStart={() => session.pushUndoSnapshot()}
                        onChange={(v) => {
                          const r: [number, number, number] = [evalPose.rot[0], evalPose.rot[1], evalPose.rot[2]];
                          r[i] = v;
                          session.updateCameraTransform(cam.id, { rot: r });
                        }}
                      />
                    ))}
                    {evalPose.aimMode !== 'rotation' && (
                      <div className="mt-1 text-[10px] leading-snug text-[#8C8C8C]">
                        Nilai turunan dari mode {evalPose.aimMode === 'point' ? 'Free Aim' : evalPose.aimMode === 'lookActor' ? 'Track To' : 'Follow Rig'}. Menggeser
                        rotasi mengubah kamera ke mode Rotation XYZ tanpa lompatan.
                      </div>
                    )}
                  </div>
                </BlenderPropRow>

                {evalPose.aimMode !== 'rotation' && (
                <BlenderPropRow label={evalPose.aimMode === 'point' ? 'Aim Target' : 'Aim Offset'} alignTop>
                  <div>
                    <BlenderScrub
                      unbounded
                      perPx={0.01}
                      label="X"
                      axis="x"
                      join="top"
                      keyed={hasTk}
                      value={evalPose.aimMode === 'point' ? evalPose.rawTarget[0] : evalPose.targetOffset[0]}
                      min={evalPose.aimMode === 'point' ? -200 : -6}
                      max={evalPose.aimMode === 'point' ? 200 : 6}
                      step={0.01}
                      unit=" m"
                      onDragStart={() => session.pushUndoSnapshot()}
                      onChange={(v) => {
                        const b = evalPose.aimMode === 'point' ? evalPose.rawTarget : evalPose.targetOffset;
                        session.updateCameraTransform(cam.id, { target: [v, b[1], b[2]] });
                      }}
                    />
                    <BlenderScrub
                      unbounded
                      perPx={0.01}
                      label="Y"
                      axis="y"
                      join="mid"
                      keyed={hasTk}
                      value={evalPose.aimMode === 'point' ? evalPose.rawTarget[1] : evalPose.targetOffset[1]}
                      min={evalPose.aimMode === 'point' ? -5 : -3}
                      max={evalPose.aimMode === 'point' ? 60 : 4}
                      step={0.01}
                      unit=" m"
                      onDragStart={() => session.pushUndoSnapshot()}
                      onChange={(v) => {
                        const b = evalPose.aimMode === 'point' ? evalPose.rawTarget : evalPose.targetOffset;
                        session.updateCameraTransform(cam.id, { target: [b[0], v, b[2]] });
                      }}
                    />
                    <BlenderScrub
                      unbounded
                      perPx={0.01}
                      label="Z"
                      axis="z"
                      join="bot"
                      keyed={hasTk}
                      value={evalPose.aimMode === 'point' ? evalPose.rawTarget[2] : evalPose.targetOffset[2]}
                      min={evalPose.aimMode === 'point' ? -220 : -6}
                      max={evalPose.aimMode === 'point' ? 200 : 6}
                      step={0.01}
                      unit=" m"
                      onDragStart={() => session.pushUndoSnapshot()}
                      onChange={(v) => {
                        const b = evalPose.aimMode === 'point' ? evalPose.rawTarget : evalPose.targetOffset;
                        session.updateCameraTransform(cam.id, { target: [b[0], b[1], v] });
                      }}
                    />
                  </div>
                </BlenderPropRow>
                )}
              </BlenderSection>
              <ShotPanel session={session} stage={stage} cam={cam} />
              <MotionEasePanel session={session} cam={cam} onInvalidate={() => stage.camManager.invalidatePaths()} />
              <PropEasePanel session={session} cam={cam} track="lens" title="Easing Lensa (Focal & Roll)" />
              <PropEasePanel session={session} cam={cam} track="optics" title="Easing Depth of Field (Fokus, Aperture, Blur, Exposure)" />
              <PropEasePanel session={session} cam={cam} track="shake" title="Easing Camera Shake" />
            </div>
          )}

          {/* ────────── TAB: TRACKING & SMOOTHNESS — keyframe SENDIRI, terpisah dari key kamera ────────── */}
          {activeTab === 'tracking' &&
            (() => {
              const ts = session.evalTrackState(cam.id);
              const sv = session.evalSmoothState(cam.id);
              const hasTrk = session.hasKeyAtFrame(cam.id, 'track');
              const hasSm = session.hasKeyAtFrame(cam.id, 'smooth');
              const posOn = ts.follow >= 0.5;
              const trackOn = ts.aim >= 0.5;
              const tgl = (on: boolean) =>
                `h-[22px] cursor-pointer text-[11px] ${on ? 'bg-[#4772B3] font-medium text-white' : 'bg-[#545454] text-[#E0E0E0] hover:bg-[#656565]'}`;
              const setT = (patch: Parameters<typeof session.setTrackAt>[1], undo = true) => session.setTrackAt(cam.id, patch, undo);
              return (
                <div>
                  <BlenderSection
                    title="Tracking (keyframe sendiri)"
                    rightSlot={<KeyDiamondBtn active={hasTrk} onClick={() => session.toggleChannelKeyAtPlayhead(cam.id, 'track')} />}
                  >
                    <div className="px-3 pb-1.5 text-[10px] leading-snug text-[#8C8C8C]">
                      Setiap perubahan di sini = keyframe Tracking di frame {session.frame}. Keyframe kamera &amp; keyframe Tracking lain
                      tidak berubah. Masuk/lepas tracking antar key mengikuti easing (mulus).
                    </div>
                    <BlenderPropRow label="Objek">
                      <ObjectPickField
                        label={session.targetLabel(ts.actorId, ts.actorBone)}
                        picking={session.pickMode?.purpose === 'track' && session.pickMode.cameraId === cam.id}
                        onPick={() => session.setPickMode(session.pickMode?.purpose === 'track' ? null : { purpose: 'track', cameraId: cam.id })}
                      />
                    </BlenderPropRow>
                    <BlenderPropRow label="Mode">
                      <div className="grid grid-cols-2 gap-[1px] overflow-hidden rounded-[3px] bg-[#262626]">
                        <button type="button" className={tgl(posOn)} title="Posisi kamera ikut objek" onClick={() => session.setFollowToggles(cam.id, !posOn, trackOn)}>
                          Follow Position
                        </button>
                        <button type="button" className={tgl(trackOn)} title="Arah kamera membidik objek" onClick={() => session.setFollowToggles(cam.id, posOn, !trackOn)}>
                          Track To
                        </button>
                      </div>
                    </BlenderPropRow>
                    <BlenderPropRow label="Bobot" alignTop>
                      <div>
                        <BlenderScrub
                          label="Track To"
                          join="top"
                          keyed={hasTrk}
                          value={ts.aim}
                          min={0}
                          max={1}
                          step={0.01}
                          onDragStart={() => session.pushUndoSnapshot()}
                          onChange={(v) => setT({ aim: v }, false)}
                        />
                        <BlenderScrub
                          label="Follow"
                          join="bot"
                          keyed={hasTrk}
                          value={ts.follow}
                          min={0}
                          max={1}
                          step={0.01}
                          onDragStart={() => session.pushUndoSnapshot()}
                          onChange={(v) => setT({ follow: v }, false)}
                        />
                      </div>
                    </BlenderPropRow>
                    {ts.actorId && !ts.actorId.startsWith('world:') && (
                      <BlenderPropRow label="Target">
                        <select
                          value={ts.actorBone.startsWith('part:') ? ts.actorBone : ts.actorBone}
                          onChange={(e) => setT({ actorBone: e.target.value as ActorTargetBone })}
                          className="h-[22px] w-full rounded-[3px] bg-[#282828] px-2 text-[11.5px] text-[#E6E6E6] outline-none"
                        >
                          <option value="head" className="bg-[#242424]">Kepala</option>
                          <option value="chest" className="bg-[#242424]">Dada</option>
                          <option value="pelvis" className="bg-[#242424]">Pinggul</option>
                          {ts.actorBone.startsWith('part:') && (
                            <option value={ts.actorBone} className="bg-[#242424]">
                              Mesh: {session.targetLabel(ts.actorId, ts.actorBone).split(' › ').pop()}
                            </option>
                          )}
                        </select>
                      </BlenderPropRow>
                    )}
                    {ts.aim > 0.001 && (
                      <BlenderPropRow label="Offset Bidik" alignTop>
                        <div>
                          <BlenderScrub
                            label="Yaw (Kiri/Kanan)"
                            axis="y"
                            join="top"
                            keyed={hasTrk}
                            value={ts.aimYawOffset}
                            min={-75}
                            max={75}
                            step={0.25}
                            unit="°"
                            onDragStart={() => session.pushUndoSnapshot()}
                            onChange={(v) => setT({ aimYawOffset: v }, false)}
                          />
                          <BlenderScrub
                            label="Pitch (Atas/Bawah)"
                            axis="x"
                            join="bot"
                            keyed={hasTrk}
                            value={ts.aimPitchOffset}
                            min={-45}
                            max={45}
                            step={0.25}
                            unit="°"
                            onDragStart={() => session.pushUndoSnapshot()}
                            onChange={(v) => setT({ aimPitchOffset: v }, false)}
                          />
                          <button
                            type="button"
                            onClick={() => setT({ aimYawOffset: 0, aimPitchOffset: 0 })}
                            className="mt-1 h-[20px] w-full cursor-pointer rounded-[3px] bg-[#3A3A3A] text-[10.5px] text-[#D8D8D8] hover:bg-[#4B4B4B]"
                          >
                            Objek di tengah (0°, 0°)
                          </button>
                        </div>
                      </BlenderPropRow>
                    )}
                    {ts.follow > 0.001 && (
                      <>
                        <BlenderPropRow label="Offset Posisi" alignTop>
                          <div>
                            {(['X', 'Y', 'Z'] as const).map((ax, i) => (
                              <BlenderScrub
                                key={ax}
                                unbounded
                                perPx={0.01}
                                label={ax}
                                axis={ax.toLowerCase() as 'x' | 'y' | 'z'}
                                join={i === 0 ? 'top' : i === 2 ? 'bot' : 'mid'}
                                keyed={hasTrk}
                                value={ts.followOffset[i]}
                                min={-40}
                                max={40}
                                step={0.01}
                                unit=" m"
                                onDragStart={() => session.pushUndoSnapshot()}
                                onChange={(v) => {
                                  const o = [...ts.followOffset] as [number, number, number];
                                  o[i] = v;
                                  setT({ followOffset: o }, false);
                                }}
                              />
                            ))}
                          </div>
                        </BlenderPropRow>
                        <BlenderPropRow label="">
                          <BlenderCheck label="Ikut arah hadap objek" checked={ts.followLocal} onChange={(v) => setT({ followLocal: v })} />
                        </BlenderPropRow>
                      </>
                    )}
                    {!trackOn && (
                      <BlenderPropRow label="Arah Bebas">
                        <div className="grid grid-cols-2 gap-[1px] overflow-hidden rounded-[3px] bg-[#262626]">
                          {([
                            { id: 'point', label: 'Titik Bidik' },
                            { id: 'rotation', label: 'Rotasi XYZ' },
                          ] as Array<{ id: CameraAimMode; label: string }>).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              className={tgl(evalPose.aimMode === m.id)}
                              onClick={() => session.updateCameraTransform(cam.id, { aimMode: m.id }, { recordUndo: true })}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </BlenderPropRow>
                    )}
                  </BlenderSection>

                  <BlenderSection
                    title="Smoothness (keyframe sendiri)"
                    rightSlot={<KeyDiamondBtn active={hasSm} onClick={() => session.toggleChannelKeyAtPlayhead(cam.id, 'smooth')} />}
                  >
                    <BlenderPropRow label="Smoothing" alignTop>
                      <div>
                        <BlenderScrub
                          label="Posisi"
                          join="top"
                          keyed={hasSm}
                          value={sv.position}
                          min={0}
                          max={0.92}
                          step={0.01}
                          onDragStart={() => session.pushUndoSnapshot()}
                          onChange={(v) => session.setSmoothAt(cam.id, { position: v }, false)}
                        />
                        <BlenderScrub
                          label="Bidik"
                          join="bot"
                          keyed={hasSm}
                          value={sv.track}
                          min={0}
                          max={0.92}
                          step={0.01}
                          onDragStart={() => session.pushUndoSnapshot()}
                          onChange={(v) => session.setSmoothAt(cam.id, { track: v }, false)}
                        />
                      </div>
                    </BlenderPropRow>
                    <div className="px-3 pb-1 text-[10px] leading-snug text-[#8C8C8C]">
                      0 = tajam/instan · 0.5 = steadicam · 0.85+ = sangat berbobot. Keyframe sendiri, bisa naik-turun sepanjang shot.
                    </div>
                  </BlenderSection>

                  <PropEasePanel session={session} cam={cam} track="track" title="Easing Tracking (masuk / lepas tracking)" />
                  <PropEasePanel session={session} cam={cam} track="smooth" title="Easing Smoothness" />
                </div>
              );
            })()}

          {/* ────────── TAB: CAMERA DATA (LENS, SHAKE & DOF) ────────── */}
          {activeTab === 'lens' && (
            <div>
              <BlenderSection
                title="Lens"
                rightSlot={
                  <KeyDiamondBtn
                    active={hasLk}
                    onClick={() => session.toggleChannelKeyAtPlayhead(cam.id, 'lens')}
                  />
                }
              >
                <BlenderPropRow label="Type">
                  <select
                    value={evalPose.projection}
                    onChange={(e) =>
                      session.updateCameraLens(
                        cam.id,
                        { projection: e.target.value as Projection },
                        { recordUndo: true }
                      )
                    }
                    className="h-[22px] w-full rounded-[3px] bg-[#282828] px-2 text-[11.5px] text-[#E6E6E6] outline-none"
                  >
                    <option value="perspective" className="bg-[#242424]">Perspective</option>
                    <option value="orthographic" className="bg-[#242424]">Orthographic</option>
                  </select>
                </BlenderPropRow>

                <BlenderPropRow label="Focal Length">
                  <BlenderScrub
                    label=""
                    keyed={hasLk}
                    value={evalPose.focal}
                    min={5}
                    max={240}
                    step={1}
                    digits={0}
                    unit=" mm"
                    onDragStart={() => session.pushUndoSnapshot()}
                    onChange={(v) => session.updateCameraLens(cam.id, { focal: v })}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Primes">
                  <div className="grid grid-cols-6 gap-[1px] overflow-hidden rounded-[3px] bg-[#262626] font-mono text-[10px]">
                    {FOCAL_PRESETS.map((mm) => (
                      <button
                        key={mm}
                        type="button"
                        onClick={() => session.updateCameraLens(cam.id, { focal: mm }, { recordUndo: true })}
                        className={`h-[20px] cursor-pointer ${
                          Math.abs(evalPose.focal - mm) < 0.6
                            ? 'bg-[#4772B3] text-white'
                            : 'bg-[#545454] text-[#D9D9D9] hover:bg-[#656565]'
                        }`}
                      >
                        {mm}
                      </button>
                    ))}
                  </div>
                </BlenderPropRow>

                <BlenderPropRow label="Dutch Roll">
                  <BlenderScrub
                    label=""
                    keyed={hasLk}
                    value={evalPose.roll}
                    min={-60}
                    max={60}
                    step={0.5}
                    digits={1}
                    unit="°"
                    onDragStart={() => session.pushUndoSnapshot()}
                    onChange={(v) => session.updateCameraLens(cam.id, { roll: v })}
                  />
                </BlenderPropRow>
              </BlenderSection>

              <BlenderSection
                title="Camera Shake Behavior"
                rightSlot={
                  <KeyDiamondBtn
                    active={hasSk}
                    onClick={() => session.toggleChannelKeyAtPlayhead(cam.id, 'shake')}
                  />
                }
              >
                <BlenderPropRow label="Amplitude">
                  <BlenderScrub
                    label=""
                    keyed={hasSk}
                    value={evalPose.shake * 100}
                    min={0}
                    max={100}
                    step={1}
                    digits={0}
                    unit="%"
                    onDragStart={() => session.pushUndoSnapshot()}
                    onChange={(v) => session.updateCameraShake(cam.id, { shake: v / 100 })}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Frequency">
                  <BlenderScrub
                    label=""
                    keyed={hasSk}
                    value={evalPose.shakeFreq}
                    min={0.5}
                    max={24}
                    step={0.5}
                    digits={1}
                    unit=" Hz"
                    onDragStart={() => session.pushUndoSnapshot()}
                    onChange={(v) => session.updateCameraShake(cam.id, { shakeFreq: v })}
                  />
                </BlenderPropRow>

                <div className="pt-1 text-[11px] text-[#B8B8B8]">
                  Insert Start/Stop Envelope @ {session.frame}f
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => session.insertShakePresetAtPlayhead(cam.id, 'impact')}
                    className="h-[22px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
                  >
                    Impact Burst
                  </button>
                  <button
                    type="button"
                    onClick={() => session.insertShakePresetAtPlayhead(cam.id, 'handheld')}
                    className="h-[22px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
                  >
                    Handheld
                  </button>
                  <button
                    type="button"
                    onClick={() => session.insertShakePresetAtPlayhead(cam.id, 'tremor')}
                    className="h-[22px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
                  >
                    Rumble Swell
                  </button>
                  <button
                    type="button"
                    onClick={() => session.insertShakePresetAtPlayhead(cam.id, 'stop')}
                    className="h-[22px] cursor-pointer rounded-[3px] bg-[#545454] px-2 text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
                  >
                    Stop Shake (0%)
                  </button>
                </div>
              </BlenderSection>

              <BlenderSection
                title="Depth of Field & Shutter"
                rightSlot={
                  <KeyDiamondBtn
                    active={hasOk}
                    onClick={() => session.toggleChannelKeyAtPlayhead(cam.id, 'optics')}
                  />
                }
              >
                <BlenderPropRow label="">
                  <BlenderCheck
                    label="Auto-Focus"
                    checked={evalPose.autoFocus}
                    onChange={(v) => session.updateCameraOptics(cam.id, { autoFocus: v }, { recordUndo: true })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Focus Object">
                  <div className="flex w-full items-center gap-1">
                    <select
                      value={cam.focusObject ?? ''}
                      onChange={(e) => session.setFocusObject(cam.id, e.target.value || null)}
                      className="h-[22px] min-w-0 flex-1 rounded-[3px] bg-[#282828] px-2 text-[11.5px] text-[#E6E6E6] outline-none"
                    >
                      <option value="" className="bg-[#242424]">Titik bidik</option>
                      <option value="__smart__" className="bg-[#242424]">✦ Smart (subjek dominan)</option>
                      {proj.aiStage.actors.map((a) => (
                        <option key={a.id} value={a.id} className="bg-[#242424]">{a.name}</option>
                      ))}
                      {(proj.aiStage.horses ?? []).map((h) => (
                        <option key={h.id} value={h.id} className="bg-[#242424]">{h.name} (Horse)</option>
                      ))}
                      {cam.focusObject?.includes('|') && (
                        <option value={cam.focusObject} className="bg-[#242424]">
                          {session.targetLabel(cam.focusObject.split('|')[0], cam.focusObject.split('|')[1])}
                        </option>
                      )}
                    </select>
                    <EyedropperBtn
                      active={session.pickMode?.purpose === 'focus' && session.pickMode.cameraId === cam.id}
                      onClick={() =>
                        session.setPickMode(
                          session.pickMode?.purpose === 'focus' ? null : { purpose: 'focus', cameraId: cam.id }
                        )
                      }
                    />
                  </div>
                </BlenderPropRow>
                <BlenderPropRow label="Focus Dist">
                  <div className="flex w-full items-center gap-1">
                    <div className="min-w-0 flex-1">
                      <BlenderScrub
                        label=""
                        keyed={hasOk}
                        value={evalPose.resolvedFocusDist}
                        min={0.5}
                        max={180}
                        step={0.01}
                        digits={2}
                        unit=" m"
                        disabled={evalPose.autoFocus}
                        onDragStart={() => session.pushUndoSnapshot()}
                        onChange={(v) => session.updateCameraOptics(cam.id, { focusDist: v })}
                      />
                    </div>
                    <StepArrows
                      disabled={evalPose.autoFocus}
                      onStep={(dir, mult) => {
                        const cur = session.evalCameraAtCurrentFrame(cam.id).resolvedFocusDist;
                        session.updateCameraOptics(cam.id, { focusDist: +Math.max(0.4, cur + dir * 0.1 * mult).toFixed(2) });
                      }}
                      onStart={() => session.pushUndoSnapshot()}
                    />
                  </div>
                </BlenderPropRow>
                <BlenderPropRow label="Aperture">
                  <BlenderScrub
                    label=""
                    keyed={hasOk}
                    value={evalPose.aperture}
                    min={0}
                    max={50}
                    step={1}
                    digits={0}
                    onDragStart={() => session.pushUndoSnapshot()}
                    onChange={(v) => session.updateCameraOptics(cam.id, { aperture: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Motion Blur">
                  <BlenderScrub
                    label=""
                    keyed={hasOk}
                    value={evalPose.motionBlur}
                    min={0}
                    max={0.95}
                    step={0.02}
                    onDragStart={() => session.pushUndoSnapshot()}
                    onChange={(v) => session.updateCameraOptics(cam.id, { motionBlur: v })}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Exposure">
                  <BlenderScrub
                    label=""
                    keyed={hasOk}
                    value={evalPose.exposure}
                    min={-2.5}
                    max={2.5}
                    step={0.05}
                    unit=" EV"
                    onDragStart={() => session.pushUndoSnapshot()}
                    onChange={(v) => session.updateCameraOptics(cam.id, { exposure: v })}
                  />
                </BlenderPropRow>
              </BlenderSection>
            </div>
          )}

          {/* ────────── TAB: INTERPOLATION & CUSTOM BEZIER ────────── */}
          {activeTab === 'curve' && (
            <div>
              {selectedCut && (
                <BlenderSection title={`Marker Cut (${selectedCut.frame}f)`}>
                  <BlenderPropRow label="Shot Label">
                    <input
                      type="text"
                      value={selectedCut.label}
                      onChange={(e) => session.updateCut(selectedCut.id, { label: e.target.value })}
                      className="h-[22px] w-full rounded-[3px] bg-[#282828] px-2 text-[11.5px] text-white outline-none focus:ring-1 focus:ring-[#4772B3]"
                    />
                  </BlenderPropRow>
                  <BlenderPropRow label="Camera">
                    <select
                      value={selectedCut.cameraId}
                      onChange={(e) => session.updateCut(selectedCut.id, { cameraId: e.target.value })}
                      className="h-[22px] w-full rounded-[3px] bg-[#282828] px-2 text-[11.5px] text-white outline-none"
                    >
                      {session.cameras.map((c) => (
                        <option key={c.id} value={c.id} className="bg-[#242424]">
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </BlenderPropRow>
                </BlenderSection>
              )}

              <BlenderSection
                title={
                  selItem?.kind === 'camKey'
                    ? `Keyframe Interpolation (${selItem.channel})`
                    : 'Default Keyframe Interpolation'
                }
              >
                <BezierCurveEditor
                  curve={session.getSelectedKeyCurve()}
                  customPresets={session.file.customCurvePresets}
                  onChangeStart={() => session.pushUndoSnapshot()}
                  onChange={(next) => session.updateSelectedOrDefaultCurve(next)}
                  onSaveCustom={(name, bz) => session.saveCustomCurvePreset(name, bz)}
                  onDeleteCustom={(id) => session.deleteCustomCurvePreset(id)}
                />
              </BlenderSection>

              {selItem?.kind === 'camKey' && (
                <ChannelCurvesPanel session={session} cameraId={selItem.cameraId} channel={selItem.channel} keyId={selItem.keyId} />
              )}

              {selItem?.kind === 'warp' && <TimeWarpPanel session={session} warpId={selItem.warpId} />}
            </div>
          )}

          {/* ────────── TAB: OUTPUT & FORMAT ────────── */}
          {activeTab === 'output' && (
            <div>
              <BlenderSection title="Format & Composition Guides">
                <BlenderPropRow label="Aspect">
                  <select
                    value={proj.cinematography.aspect}
                    onChange={(e) =>
                      session.updateProjectMeta(proj.id, { aspect: e.target.value as AspectKey })
                    }
                    className="h-[22px] w-full rounded-[3px] bg-[#282828] px-2 font-mono text-[11px] text-white outline-none"
                  >
                    {ASPECT_KEYS.map((k) => (
                      <option key={k} value={k} className="bg-[#242424]">
                        {k.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </BlenderPropRow>

                <BlenderPropRow label="Passepartout">
                  <BlenderScrub
                    label=""
                    value={proj.cinematography.passepartout}
                    min={0}
                    max={0.98}
                    step={0.02}
                    digits={2}
                    onDragStart={() => session.pushUndoSnapshot()}
                    onChange={(v) => session.updateProjectMeta(proj.id, { passepartout: v }, { history: false })}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Guides">
                  <select
                    value={proj.cinematography.guides}
                    onChange={(e) =>
                      session.updateProjectMeta(proj.id, {
                        guides: e.target.value as CompositionGuide,
                      })
                    }
                    className="h-[22px] w-full rounded-[3px] bg-[#282828] px-2 text-[11.5px] text-white outline-none"
                  >
                    <option value="thirds" className="bg-[#242424]">Rule of Thirds</option>
                    <option value="center" className="bg-[#242424]">Center</option>
                    <option value="golden" className="bg-[#242424]">Golden Ratio</option>
                    <option value="none" className="bg-[#242424]">None</option>
                  </select>
                </BlenderPropRow>
              </BlenderSection>

              <BlenderSection title="Kepemilikan Kamera & Slow-Mo">
                <div className="space-y-1.5 px-3 py-1 text-[11px] leading-snug text-[#CFCFCF]">
                  {proj.cinematography.userEdited ? (
                    <>
                      <div>
                        <span className="font-medium text-[#FFAF29]">Milik kamu</span>: kamera, cut & slow-mo scene ini sudah diedit; build ulang
                        dari kode TIDAK menimpanya.
                      </div>
                      <div className="font-mono text-[10px] text-[#9E9E9E]">
                        cine/{proj.id}.json ·{' '}
                        {session.cineSaveState === 'saving'
                          ? 'menyimpan…'
                          : session.cineSaveState === 'error'
                            ? 'GAGAL simpan ke file (tersimpan lokal)'
                            : `tersimpan ${proj.cinematography.savedAt ? new Date(proj.cinematography.savedAt).toLocaleTimeString() : ''}`}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Buang semua edit kamera, cut & slow-mo scene ini dan kembali ke versi kode?')) void session.resetCinematographyToCode(proj.id);
                        }}
                        className="h-[22px] w-full cursor-pointer rounded-[3px] bg-[#5A2F2F] text-[11px] text-[#F0D0D0] hover:bg-[#6E3838]"
                      >
                        Reset ke versi kode
                      </button>
                    </>
                  ) : (
                    <div>
                      <span className="font-medium text-[#8FB8F0]">Versi kode</span>: edit apa pun pada kamera, cut atau slow-mo otomatis
                      menjadikannya milik kamu dan tersimpan ke <span className="font-mono">cine/{proj.id}.json</span>.
                    </div>
                  )}
                </div>
              </BlenderSection>

              <BlenderSection title="Frame Range">
                <BlenderPropRow label="Scene Name">
                  <input
                    type="text"
                    value={proj.title}
                    onChange={(e) => session.updateProjectMeta(proj.id, { title: e.target.value })}
                    className="h-[22px] w-full rounded-[3px] bg-[#282828] px-2 text-[11.5px] text-white outline-none focus:ring-1 focus:ring-[#4772B3]"
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Work Start">
                  <BlenderScrub
                    label=""
                    value={proj.workArea[0]}
                    min={0}
                    max={proj.workArea[1] - 1}
                    step={1}
                    digits={0}
                    unit=" f"
                    onChange={(v) => session.setWorkArea(v, proj.workArea[1])}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Work End">
                  <BlenderScrub
                    label=""
                    value={proj.workArea[1]}
                    min={proj.workArea[0] + 1}
                    max={proj.duration}
                    step={1}
                    digits={0}
                    unit=" f"
                    onChange={(v) => session.setWorkArea(proj.workArea[0], v)}
                  />
                </BlenderPropRow>
                <BlenderPropRow label="Duration">
                  <BlenderScrub
                    label=""
                    value={proj.duration}
                    min={24}
                    max={7200}
                    step={12}
                    digits={0}
                    unit=" f"
                    onDragStart={() => session.pushUndoSnapshot()}
                    onChange={(v) => session.updateProjectMeta(proj.id, { duration: v }, { history: false })}
                  />
                </BlenderPropRow>
              </BlenderSection>
            </div>
          )}

          {/* ────────── TAB: WORLD & .RIGMO PACK ────────── */}
          {activeTab === 'world' && (
            <div>
              <BlenderSection title="World Environment">
                <BlenderPropRow label="Sun / Sky">
                  <div className="grid grid-cols-2 gap-[1px] overflow-hidden rounded-[3px] bg-[#262626]">
                    <button
                      type="button"
                      onClick={() => session.setMapTheme('light')}
                      className={`h-[22px] cursor-pointer text-[11px] ${
                        session.file.map.theme === 'light'
                          ? 'bg-[#4772B3] font-medium text-white'
                          : 'bg-[#545454] text-[#E0E0E0] hover:bg-[#656565]'
                      }`}
                    >
                      Daylight
                    </button>
                    <button
                      type="button"
                      onClick={() => session.setMapTheme('dark')}
                      className={`h-[22px] cursor-pointer text-[11px] ${
                        session.file.map.theme === 'dark'
                          ? 'bg-[#4772B3] font-medium text-white'
                          : 'bg-[#545454] text-[#E0E0E0] hover:bg-[#656565]'
                      }`}
                    >
                      Night / Dark
                    </button>
                  </div>
                </BlenderPropRow>

                {session.file.map.base === 'arena' && (
                  <BlenderPropRow label="">
                    <BlenderCheck
                      label="Roaming Arena NPCs"
                      checked={!!session.file.map.arenaNpcs}
                      onChange={(v) => session.setMapFlags({ arenaNpcs: v })}
                    />
                  </BlenderPropRow>
                )}

                <textarea
                  rows={3}
                  value={proj.summary}
                  onChange={(e) => session.updateProjectMeta(proj.id, { summary: e.target.value })}
                  placeholder="Scene notes..."
                  className="mt-1 w-full resize-y rounded-[3px] bg-[#282828] p-2 text-[11px] leading-relaxed text-[#D9D9D9] outline-none focus:ring-1 focus:ring-[#4772B3]"
                />
              </BlenderSection>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

/** Dropdown kurva: "Default (kurva key)" + preset + preset kustom. */
function CurveSelect({
  session,
  value,
  allowDefault,
  onPick,
}: {
  session: RigmoSession;
  value: CurveSpec | undefined;
  allowDefault: boolean;
  onPick: (c: CurveSpec | null) => void;
}) {
  const cur = value ? (value.preset === 'custom' ? `custom:${value.customId ?? ''}` : value.preset) : '__default';
  return (
    <select
      value={cur}
      onChange={(e) => {
        const v = e.target.value;
        if (v === '__default') return onPick(null);
        if (v.startsWith('custom:')) {
          const cp = session.file.customCurvePresets.find((c) => `custom:${c.id}` === v);
          if (cp) onPick({ preset: 'custom', bezier: [...cp.bezier] as CurveSpec['bezier'], customId: cp.id });
          return;
        }
        onPick(makeCurve(v as Exclude<CurveSpec['preset'], 'custom'>));
      }}
      className="h-[22px] w-full rounded-[3px] bg-[#282828] px-1.5 text-[11px] text-[#E6E6E6] outline-none"
    >
      {allowDefault && <option value="__default" className="bg-[#242424]">Default (kurva key)</option>}
      {CURVE_PRESETS.map((p) => (
        <option key={p.id} value={p.id} className="bg-[#242424]">
          {p.label}
        </option>
      ))}
      {session.file.customCurvePresets.map((c) => (
        <option key={c.id} value={`custom:${c.id}`} className="bg-[#242424]">
          ★ {c.name}
        </option>
      ))}
      {value?.preset === 'custom' && !value.customId && <option value="custom:" className="bg-[#242424]">Custom (diedit)</option>}
    </select>
  );
}

/**
 * Kurva PER KANAL untuk key terpilih (dari key ini ke key berikutnya): Pos X/Y/Z, Rot X/Y/Z, Aim X/Y/Z, Focal, Roll, …
 * Kanal tanpa kurva sendiri mengikuti kurva default key (panel di atas).
 */
function ChannelCurvesPanel({ session, cameraId, channel, keyId }: { session: RigmoSession; cameraId: string; channel: CamChannel; keyId: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const key = session.findCamKey(cameraId, channel, keyId);
  if (!key) return null;
  const chans = CHANNELS_OF[channel];
  return (
    <BlenderSection title={`Per-Channel Curves (${channel} · f${key.frame} → key berikut)`}>
      <div className="space-y-1 px-1">
        {chans.map((c) => {
          const own = key.chCurves?.[c.id];
          return (
            <div key={c.id} className="rounded-[3px] bg-[#2A2A2A]">
              <div className="flex items-center gap-1.5 px-1.5 py-1">
                <span className={`w-[78px] shrink-0 text-[11px] ${own ? 'text-[#FFAF29]' : 'text-[#BDBDBD]'}`}>{c.label}</span>
                <div className="min-w-0 flex-1">
                  <CurveSelect
                    session={session}
                    value={own}
                    allowDefault
                    onPick={(cv) => session.setKeyChannelCurve(cameraId, channel, keyId, c.id, cv, true)}
                  />
                </div>
                <button
                  type="button"
                  title="Edit bezier kanal ini"
                  onClick={() => setOpen(open === c.id ? null : c.id)}
                  className={`h-[22px] w-[24px] shrink-0 cursor-pointer rounded-[3px] text-[11px] ${open === c.id ? 'bg-[#4772B3] text-white' : 'bg-[#3A3A3A] text-[#DADADA] hover:bg-[#474747]'}`}
                >
                  ✎
                </button>
              </div>
              {open === c.id && (
                <div className="px-1 pb-1.5">
                  <BezierCurveEditor
                    curve={own ?? key.curve}
                    customPresets={session.file.customCurvePresets}
                    onChangeStart={() => session.pushUndoSnapshot()}
                    onChange={(next) => session.setKeyChannelCurve(cameraId, channel, keyId, c.id, next)}
                    onSaveCustom={(name, bz) => session.saveCustomCurvePreset(name, bz)}
                    onDeleteCustom={(id) => session.deleteCustomCurvePreset(id)}
                  />
                </div>
              )}
            </div>
          );
        })}
        <div className="px-1 pt-1 text-[10px] leading-snug text-[#8C8C8C]">
          Oranye = kanal punya kurva sendiri. "Default" = ikut kurva key di atas.
        </div>
      </div>
    </BlenderSection>
  );
}

/** Editor slow-mo / speed ramp terpilih: rentang, laju, ramp masuk/keluar + kurvanya, retime kamera. */
function TimeWarpPanel({ session, warpId }: { session: RigmoSession; warpId: string }) {
  const [edit, setEdit] = useState<'in' | 'out' | null>(null);
  const w = session.timeWarps.find((q) => q.id === warpId);
  if (!w) return null;
  const rc = session.retimeCamerasOnWarp;
  const upd = (patch: Parameters<RigmoSession['updateTimeWarp']>[1]) => session.updateTimeWarp(w.id, patch, rc);
  const dur = (w.f1 - w.f0) / FPS;
  return (
    <BlenderSection title={`Slow-Mo / Speed Ramp (${w.f0}f – ${w.f1}f)`}>
      <BlenderPropRow label="Start">
        <BlenderScrub label="" value={w.f0} min={0} max={session.project.duration} step={1} digits={0} unit=" f" onDragStart={() => session.pushUndoSnapshot()} onChange={(v) => upd({ f0: v })} />
      </BlenderPropRow>
      <BlenderPropRow label="End">
        <BlenderScrub label="" value={w.f1} min={w.f0 + 1} max={session.project.duration} step={1} digits={0} unit=" f" onDragStart={() => session.pushUndoSnapshot()} onChange={(v) => upd({ f1: v })} />
      </BlenderPropRow>
      <BlenderPropRow label="Speed">
        <BlenderScrub label="" value={w.rate} min={0.02} max={4} step={0.01} digits={2} unit="×" onDragStart={() => session.pushUndoSnapshot()} onChange={(v) => upd({ rate: v })} />
      </BlenderPropRow>
      <div className="px-3 pb-1 text-[10px] text-[#8C8C8C]">
        {w.rate < 1 ? `${(1 / w.rate).toFixed(1)}× lebih lambat` : w.rate > 1 ? `${w.rate.toFixed(1)}× lebih cepat` : 'normal'} · tahan {dur.toFixed(2)} s film ·
        waktu cerita {((w.f1 - w.f0) * w.rate / FPS).toFixed(2)} s
      </div>
      <BlenderPropRow label="Ramp In">
        <BlenderScrub label="" value={w.rampIn} min={0} max={120} step={1} digits={0} unit=" f" onDragStart={() => session.pushUndoSnapshot()} onChange={(v) => upd({ rampIn: v })} />
      </BlenderPropRow>
      <BlenderPropRow label="Curve In">
        <div className="flex gap-1">
          <div className="min-w-0 flex-1">
            <CurveSelect session={session} value={w.curveIn} allowDefault={false} onPick={(c) => c && session.updateTimeWarp(w.id, { curveIn: c }, rc, true)} />
          </div>
          <button type="button" onClick={() => setEdit(edit === 'in' ? null : 'in')} className={`h-[22px] w-[24px] rounded-[3px] text-[11px] ${edit === 'in' ? 'bg-[#4772B3] text-white' : 'bg-[#3A3A3A] text-[#DADADA]'}`}>✎</button>
        </div>
      </BlenderPropRow>
      {edit === 'in' && (
        <div className="px-2 pb-1.5">
          <BezierCurveEditor curve={w.curveIn} customPresets={session.file.customCurvePresets} onChangeStart={() => session.pushUndoSnapshot()} onChange={(c) => upd({ curveIn: c })} onSaveCustom={(n, bz) => session.saveCustomCurvePreset(n, bz)} onDeleteCustom={(id) => session.deleteCustomCurvePreset(id)} />
        </div>
      )}
      <BlenderPropRow label="Ramp Out">
        <BlenderScrub label="" value={w.rampOut} min={0} max={120} step={1} digits={0} unit=" f" onDragStart={() => session.pushUndoSnapshot()} onChange={(v) => upd({ rampOut: v })} />
      </BlenderPropRow>
      <BlenderPropRow label="Curve Out">
        <div className="flex gap-1">
          <div className="min-w-0 flex-1">
            <CurveSelect session={session} value={w.curveOut} allowDefault={false} onPick={(c) => c && session.updateTimeWarp(w.id, { curveOut: c }, rc, true)} />
          </div>
          <button type="button" onClick={() => setEdit(edit === 'out' ? null : 'out')} className={`h-[22px] w-[24px] rounded-[3px] text-[11px] ${edit === 'out' ? 'bg-[#4772B3] text-white' : 'bg-[#3A3A3A] text-[#DADADA]'}`}>✎</button>
        </div>
      </BlenderPropRow>
      {edit === 'out' && (
        <div className="px-2 pb-1.5">
          <BezierCurveEditor curve={w.curveOut} customPresets={session.file.customCurvePresets} onChangeStart={() => session.pushUndoSnapshot()} onChange={(c) => upd({ curveOut: c })} onSaveCustom={(n, bz) => session.saveCustomCurvePreset(n, bz)} onDeleteCustom={(id) => session.deleteCustomCurvePreset(id)} />
        </div>
      )}
      <BlenderPropRow label="">
        <BlenderCheck label="Geser key kamera & cut ikut retime" checked={rc} onChange={(v) => session.setRetimeCamerasOnWarp(v)} />
      </BlenderPropRow>
      <div className="flex gap-1 px-3 pt-1">
        <button type="button" onClick={() => session.seek(Math.max(0, w.f0 - w.rampIn - 12))} className="h-[22px] flex-1 rounded-[3px] bg-[#3A3A3A] text-[11px] text-[#DADADA] hover:bg-[#474747]">
          Lompat ke awal
        </button>
        <button type="button" onClick={() => session.deleteTimeWarp(w.id, rc)} className="h-[22px] flex-1 rounded-[3px] bg-[#5A2F2F] text-[11px] text-[#F0D0D0] hover:bg-[#6E3838]">
          Hapus slow-mo
        </button>
      </div>
      <div className="px-3 pt-1.5 text-[10px] leading-snug text-[#8C8C8C]">
        Mengubah slow-mo me-retime semua aksi, dialog, efek & audio agar tetap sinkron
        {rc ? ', termasuk key kamera & cut.' : '. Key kamera & cut TIDAK digeser.'}
      </div>
    </BlenderSection>
  );
}

/** Easing gerak kamera di segmen playhead — Lokasi & Rotasi terpisah, satu klik. */
function MotionEasePanel({ session, cam, onInvalidate }: { session: RigmoSession; cam: RigmoCamera; onInvalidate: () => void }) {
  const ks = cam.transformKeys;
  let a = -1;
  for (let i = 0; i < ks.length; i++) if (ks[i].frame <= session.frame) a = i;
  if (a === ks.length - 1 && a > 0) a -= 1; // di/after key terakhir → segmen terakhir
  if (a < 0 && ks.length >= 2) a = 0;
  const k = ks[a];
  const nk = ks[a + 1];
  return (
    <BlenderSection title="Easing Gerak (Lokasi & Rotasi)">
      {k && nk ? (
        <div className="space-y-2 px-1 pb-1">
          <div className="flex items-center justify-between text-[10.5px] text-[#9E9E9E]">
            <span>
              Segmen key f{k.frame} → f{nk.frame}
            </span>
            <span className="flex gap-1">
              <button type="button" disabled={a <= 0} onClick={() => session.seek(ks[a - 1].frame)} className="rounded-[3px] bg-[#333] px-1.5 hover:bg-[#4772B3] disabled:opacity-40">
                ◀
              </button>
              <button type="button" disabled={a + 2 >= ks.length} onClick={() => session.seek(ks[a + 1].frame)} className="rounded-[3px] bg-[#333] px-1.5 hover:bg-[#4772B3] disabled:opacity-40">
                ▶
              </button>
            </span>
          </div>
          {(['loc', 'rot'] as EaseGroup[]).map((g) => (
            <div key={g}>
              <div className="mb-1 text-[10.5px] font-medium text-[#D6D6D6]">{GROUP_LABEL[g]}</div>
              <EaseGrid
                current={groupCurve(k, g)}
                onPick={(id) => {
                  applyGroupEase(session, cam.id, k.id, g, id);
                  onInvalidate();
                }}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-1.5 px-1 pb-1 text-[10.5px] text-[#A8A8A8]">
          <div>Kamera ini belum bergerak (key Location &amp; Aim kurang dari 2), jadi belum ada easing yang bisa diatur.</div>
          <button
            type="button"
            onClick={() => session.ensureShotStartEndKeys(cam.id)}
            className="w-full cursor-pointer rounded-[3px] border border-dashed border-[#4772B3] px-2 py-1 text-[#9DB6DE] hover:bg-[#4772B3]/25"
          >
            + Buat key awal &amp; akhir shot
          </button>
          <div className="text-[10px] text-[#7E7E7E]">Lalu ke key akhir, geser posisi/rotasi kamera, easing muncul di sini.</div>
        </div>
      )}
    </BlenderSection>
  );
}

/** Easing properti kamera selain gerak (lensa / DOF / shake) di segmen playhead — tiap properti terpisah, satu klik. */
function PropEasePanel({ session, cam, track, title }: { session: RigmoSession; cam: RigmoCamera; track: 'lens' | 'optics' | 'shake' | 'track' | 'smooth'; title: string }) {
  const ks = camKeysOf(cam, track);
  let a = -1;
  for (let i = 0; i < ks.length; i++) if (ks[i].frame <= session.frame) a = i;
  if (a === ks.length - 1 && a > 0) a -= 1;
  if (a < 0 && ks.length >= 2) a = 0;
  const k = ks[a];
  const nk = ks[a + 1];
  const rowName =
    track === 'lens' ? 'Focal Length & Roll' : track === 'optics' ? 'Depth of Field' : track === 'track' ? 'Tracking' : track === 'smooth' ? 'Smoothness' : 'Camera Shake';
  return (
    <BlenderSection title={title} defaultOpen={ks.length >= 2}>
      {k && nk ? (
        <div className="space-y-2 px-1 pb-1">
          <div className="flex items-center justify-between text-[10.5px] text-[#9E9E9E]">
            <span>
              Segmen key f{k.frame} → f{nk.frame}
            </span>
            <span className="flex gap-1">
              <button type="button" disabled={a <= 0} onClick={() => session.seek(ks[a - 1].frame)} className="rounded-[3px] bg-[#333] px-1.5 hover:bg-[#4772B3] disabled:opacity-40">
                ◀
              </button>
              <button type="button" disabled={a + 2 >= ks.length} onClick={() => session.seek(ks[a + 1].frame)} className="rounded-[3px] bg-[#333] px-1.5 hover:bg-[#4772B3] disabled:opacity-40">
                ▶
              </button>
            </span>
          </div>
          {TRACK_GROUPS[track].map((g: EaseGroup) => (
            <div key={g}>
              <div className="mb-1 text-[10.5px] font-medium text-[#D6D6D6]">{GROUP_LABEL[g]}</div>
              <EaseGrid allowSmoothPath={false} current={groupCurve(k, g)} onPick={(id) => applyGroupEase(session, cam.id, k.id, g, id)} />
            </div>
          ))}
        </div>
      ) : (
        <div className="px-1 pb-1 text-[10.5px] leading-snug text-[#A8A8A8]">
          Butuh minimal 2 keyframe di track {rowName} (mis. focal 24 mm di awal, 50 mm di akhir). Setelah itu pilihan easing muncul di sini.
        </div>
      )}
    </BlenderSection>
  );
}

/** Shot milik kamera terpilih: mulai / selesai / durasi (detik) bisa diketik; tambah, lompat, hapus. */
function ShotPanel({ session, stage, cam }: { session: RigmoSession; stage: RigmoStage; cam: RigmoCamera }) {
  const dur = session.project.duration;
  const isReal = session.cameras.some((c) => c.id === cam.id);
  const rows = session.cuts.map((c, i) => ({ c, i })).filter((r) => r.c.cameraId === cam.id);
  /** Field detik Blender (seret / klik ketik); undo satu langkah per seret. */
  const num = (label: string, value: number, onSet: (frame: number) => void, join: 'top' | 'mid' | 'bot') => (
    <BlenderScrub
      label={label}
      value={value / FPS}
      min={0}
      max={1e6}
      unbounded
      step={1 / FPS}
      digits={2}
      unit=" s"
      perPx={1 / FPS / 2}
      join={join}
      onDragStart={() => session.pushUndoSnapshot()}
      onChange={(v) => onSet(Math.max(0, Math.round(v * FPS)))}
    />
  );
  return (
    <BlenderSection title="Shot (kapan kamera ini dipakai)">
      <div className="flex flex-col gap-[8px] text-[11px] text-[#CFCFCF]">
        {!isReal ? (
          <div className="space-y-1.5">
            <div className="text-[#A8A8A8]">Belum ada kamera. Atur pandangan di viewport, lalu:</div>
            <button
              type="button"
              onClick={() => stage.addShotFromView(3)}
              className="flex h-[20px] w-full cursor-pointer items-center justify-center rounded-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
            >
              Kamera &amp; Shot dari pandangan (mulai di playhead, 3 dtk)
            </button>
          </div>
        ) : (
          <>
            {rows.length === 0 && <div className="text-[#A8A8A8]">Kamera ini belum dipakai di shot mana pun.</div>}
            {rows.map(({ c, i }) => {
              const end = cutEndFrame(session.cuts, i, dur);
              return (
                <div key={c.id} className="flex flex-col gap-[4px]">
                  <div className="flex h-[20px] items-center gap-[4px] text-[11px] text-[#E6E6E6]">
                    <span className="tabular-nums text-[#9E9E9E]">#{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{c.label}</span>
                    <Btn variant="ghost" title="Lompat ke awal shot" onClick={() => session.seek(c.frame)} className="!px-[5px]">
                      <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1L9 5L2 9Z" fill="currentColor" /></svg>
                    </Btn>
                    <Btn variant="ghost" title="Hapus shot" onClick={() => session.deleteCut(c.id)} className="!px-[5px]">
                      <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2L8 8M8 2L2 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
                    </Btn>
                  </div>
                  <div>
                    {num('Mulai', c.frame, (f) => session.moveCut(c.id, f, false), 'top')}
                    {num('Selesai', end, (f) => session.setCutEnd(c.id, f, false), 'mid')}
                    {num('Durasi', end - c.frame, (f) => session.setCutEnd(c.id, c.frame + Math.max(1, f), false), 'bot')}
                  </div>
                  <div className="relative">
                    <select
                      value={c.cameraId}
                      onChange={(e) => session.updateCut(c.id, { cameraId: e.target.value })}
                      className="h-[20px] w-full cursor-pointer appearance-none rounded-[4px] bg-[#282828] pl-[8px] pr-[20px] text-[11px] text-[#E6E6E6] outline-none hover:bg-[#323232]"
                    >
                      {session.cameras.map((cc) => (
                        <option key={cc.id} value={cc.id}>
                          Kamera: {cc.name}
                        </option>
                      ))}
                    </select>
                    <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true" className="pointer-events-none absolute right-[7px] top-[6px] text-[#E6E6E6]">
                      <path d="M1.2 2.6L4 5.4L6.8 2.6" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                </div>
              );
            })}
            <div className="flex gap-px">
              <button
                type="button"
                title="Shot baru dengan kamera INI, mulai di playhead, 3 detik (dipotong shot berikutnya)"
                onClick={() => {
                  const f = session.frame;
                  const nextStart = session.cuts.find((x) => x.frame > f)?.frame ?? dur;
                  session.bindCutAtFrame(f, cam.id, undefined, Math.min(f + 3 * FPS, nextStart));
                }}
                className="flex h-[20px] flex-1 cursor-pointer items-center justify-center rounded-l-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
              >
                Shot kamera ini di playhead
              </button>
              <button
                type="button"
                title="Kamera BARU dari pandangan viewport + shot di playhead"
                onClick={() => stage.addShotFromView(3)}
                className="flex h-[20px] cursor-pointer items-center justify-center rounded-r-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
              >
                Dari pandangan
              </button>
            </div>
            <div className="text-[11px] leading-[16px] text-[#9E9E9E]">
              Di timeline: tepi kiri blok shot = mulai, tepi kanan = selesai. Di luar shot = tanpa kamera.
            </div>
          </>
        )}
      </div>
    </BlenderSection>
  );
}

/** Tombol eyedropper ala Blender: aktif = klik objek/mesh di viewport (Esc batal). */
function EyedropperBtn({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      title={active ? 'Klik objek / mesh di viewport (Esc = batal)' : 'Eyedropper: pilih objek / mesh di viewport'}
      onClick={onClick}
      className={`flex h-[22px] w-[24px] shrink-0 cursor-pointer items-center justify-center rounded-[3px] ${
        active ? 'bg-[#4772B3] text-white' : 'bg-[#545454] text-[#E0E0E0] hover:bg-[#656565]'
      }`}
    >
      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M10.5 2.5l3 3-1.5 1.5-3-3z" />
        <path d="M9 4l-6.5 6.5L2 14l3.5-.5L12 7" />
      </svg>
    </button>
  );
}

/** Kolom objek (nama "Aktor › Bagian") + eyedropper. */
function ObjectPickField({ label, picking, onPick }: { label: string; picking: boolean; onPick: () => void }) {
  return (
    <div className="flex w-full items-center gap-1">
      <div className="flex h-[22px] min-w-0 flex-1 items-center truncate rounded-[3px] bg-[#282828] px-2 text-[11.5px] text-[#E6E6E6]" title={label}>
        {picking ? 'Klik objek di viewport…' : label}
      </div>
      <EyedropperBtn active={picking} onClick={onPick} />
    </div>
  );
}

/** Tombol ▲▼ presisi: klik = 1 langkah (Shift ×0.1, Ctrl ×10), tahan = berulang. */
function StepArrows({ disabled, onStep, onStart }: { disabled?: boolean; onStep: (dir: 1 | -1, mult: number) => void; onStart?: () => void }) {
  const timer = useRef<number | null>(null);
  const stop = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };
  const start = (dir: 1 | -1, e: React.PointerEvent) => {
    if (disabled) return;
    e.preventDefault();
    const mult = e.shiftKey ? 0.1 : e.ctrlKey ? 10 : 1;
    onStart?.();
    onStep(dir, mult);
    const rep = (delay: number) => {
      timer.current = window.setTimeout(() => {
        onStep(dir, mult);
        rep(60);
      }, delay);
    };
    rep(380);
  };
  const cls = `flex h-[10px] w-[18px] items-center justify-center text-[7px] leading-none ${
    disabled ? 'cursor-default bg-[#3a3a3a] text-[#666]' : 'cursor-pointer bg-[#545454] text-[#E0E0E0] hover:bg-[#656565]'
  }`;
  return (
    <div className="flex shrink-0 flex-col gap-[1px] overflow-hidden rounded-[3px]" title="Klik = ±0.1 m · Shift = ±0.01 m · Ctrl = ±1 m · tahan = berulang">
      <button type="button" className={cls} onPointerDown={(e) => start(1, e)} onPointerUp={stop} onPointerLeave={stop}>▲</button>
      <button type="button" className={cls} onPointerDown={(e) => start(-1, e)} onPointerUp={stop} onPointerLeave={stop}>▼</button>
    </div>
  );
}
