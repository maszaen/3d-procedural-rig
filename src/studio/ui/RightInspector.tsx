/**
 * Panel kanan: pohon isi scene (Outliner.tsx) dan properti, gaya Blender 4.2.
 *   • Resizable Outliner/Properties Split + Search Filter di Outliner
 *   • Ikon Vertikal Properties dengan Warna Semantik Blender Asli (`#E48A3C` Object, `#57B87B` Camera Data,
 *     `#5A8CE6` Constraint, `#E6A835` Curve, `#D86B6B` World) di atas permukaan abu-abu netral `#303030`
 *   • Workflow Shot Start -> End Cepat (`[◀ Shot Start]` · `[Setup Start→End Move]` · `[Shot End ▶]`)
 */
import { ActorRoute } from './ActorRoute';
import { useEffect, useRef, useState } from 'react';
import { AnimInspector } from './AnimInspector';
import { applyGroupEase, EaseGrid, GROUP_LABEL, groupCurve, TRACK_GROUPS, type EaseGroup } from './EasePicker';
import { cutEndFrame, FOCAL } from '../rigmoFormat';
import { FPS } from '../scene';
import { ASPECT_KEYS, type AspectKey } from '../../sim/engine';
import type { Projection } from '../../sim/cameraRig';
import { camKeysOf, CHANNELS_OF, CURVE_PRESETS, makeCurve, type ActorTargetBone, type CameraAimMode, type CamChannel, type CompositionGuide, type CurveSpec, type RigmoCamera } from '../rigmoFormat';
import { still, useLive } from './live';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { BezierCurveEditor } from './BezierCurveEditor';
import { CastPanel } from './CastPanel';
import {
  IconBone,
  IconCamera,
  IconConstraint,
  IconCurve,
  IconGraphic,
  IconHuman,
  IconObjectTransform,
  IconOutput,
  IconSun,
  IconWorld,
} from './BlenderIcons';
import { GraphicPanel } from './GraphicPanel';
import { LookPanel } from './LookPanel';
import { Outliner } from './Outliner';
import {
  BlenderCheck,
  BlenderPropRow,
  BlenderScrub,
  BlenderSection,
  BlenderSelect,
  Btn,
  KeyDiamondBtn,
} from './BlenderWidgets';

export type InspectorTab = 'rig' | 'tracking' | 'lens' | 'curve' | 'output' | 'world' | 'anim' | 'cast' | 'look' | 'graphic';
/** Tab yang tidak membahas kamera terpilih. */
const NO_CAMERA: InspectorTab[] = ['anim', 'cast', 'look', 'graphic'];

const FOCAL_PRESETS = [18, 24, 35, 50, 85, 135];

export const RightInspector = still(function RightInspector({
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
  const box = useLive<HTMLElement>(session, {
    held: () => `${session.docId}|${session.playing ? session.activeCameraAtPlayhead.id : session.exactFrame}|${session.animUiKey}|${session.selectedCameraId}|${JSON.stringify(session.selectedItem)}`,
  });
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
    return 176;
  });
  const [selectedActorId, setSelectedActorId] = useState<string | null>(null);
  // Memilih aktor untuk dianimasikan (viewport / timeline) → buka tab Animasi Aktor (kecuali sedang di tab Pemeran:
  // memilih pemeran di sana / pemeran baru hasil Tambah ke scene tidak boleh menutup panelnya)
  const animActorId = session.animSel?.actorId ?? null;
  useEffect(() => {
    if (animActorId) {
      setSelectedActorId(animActorId);
      if (activeTab !== 'cast' && activeTab !== 'look') setActiveTab('anim');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animActorId]);

  // Klip grafis dipilih di timeline: isinya langsung terbuka.
  const graphic = session.selectedItem?.kind === 'motion2d' ? session.selectedItem.clipId : null;
  useEffect(() => {
    if (graphic) setActiveTab('graphic');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graphic]);

  const proj = session.project;
  const cam = session.selectedCamera;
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

  return (
    <aside
      ref={box}
      data-live="panel"
      style={fill ? { width: '100%' } : { width: `${widthPx}px` }}
      className={`flex h-full min-h-0 shrink-0 bg-[#303030] text-[#E6E6E6] select-none ${fill ? 'flex-row' : 'flex-col'}`}
    >
      <Outliner session={session} stage={stage} size={fill ? outlinerWidth : outlinerHeight} fill={fill} actorId={selectedActorId} onActor={setSelectedActorId} setActiveTab={setActiveTab} />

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
        {/* Rail tab berlabel: Aktor | Kamera | Proyek (Blender 4.2 semantic icons, inactive transparan) */}
        <nav aria-label="Properties tabs" className="flex w-[32px] shrink-0 flex-col items-end gap-[1px] overflow-y-auto bg-[#1D1D1D] py-[4px] pl-[4px]">
          {(
            [
              { group: 'Actor' },
              { id: 'cast', label: 'Cast', title: 'Add people and horses to the scene, cast assets, costumes and body shape', Icon: IconHuman, color: 'text-[#C48BE8]' },
              { id: 'anim', label: 'Animation', title: 'Animation of actors, horses and the train', Icon: IconBone, color: 'text-[#56C2C2]' },
              { group: 'Camera' },
              { id: 'rig', label: 'Transform', title: 'Position and motion of the selected camera', Icon: IconObjectTransform, color: 'text-[#E48A3C]' },
              { id: 'tracking', label: 'Follow', title: 'The camera follows or aims at an actor', Icon: IconConstraint, color: 'text-[#5A8CE6]' },
              { id: 'lens', label: 'Lens', title: 'Lens, shake and camera focus', Icon: IconCamera, color: 'text-[#57B87B]' },
              { id: 'curve', label: 'Curves', title: 'Interpolation and curves of camera keyframes', Icon: IconCurve, color: 'text-[#E6A835]' },
              { group: 'Project' },
              { id: 'look', label: 'Look', title: 'Light, sky, fog and color grading of the scene', Icon: IconSun, color: 'text-[#E6C335]' },
              { id: 'graphic', label: 'Graphics', title: 'Titles, 3D callouts, data panels and captions', Icon: IconGraphic, color: 'text-[#8FC7D6]' },
              { id: 'world', label: 'World', title: 'World contents and scene notes', Icon: IconWorld, color: 'text-[#D86B6B]' },
              { id: 'output', label: 'Output', title: 'Format & render', Icon: IconOutput, color: 'text-[#D9D9D9]' },
            ] as const
          ).map((t, i) => {
            if ('group' in t) {
              // grup tab dipisah jarak (seperti tab Properties Blender), nama grup ada di tooltip tab
              return i ? <div key={'g' + i} className="h-[4px] shrink-0" /> : null;
            }
            const on = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                title={`${t.label}: ${t.title}`}
                aria-label={t.label}
                aria-pressed={on}
                onClick={() => setActiveTab(t.id)}
                className={`flex h-[22px] w-[28px] shrink-0 cursor-pointer items-center justify-center rounded-l-[4px] ${t.color} ${
                  on ? 'bg-[#303030] opacity-100' : 'opacity-70 hover:bg-[#2A2A2A] hover:opacity-100'
                }`}
              >
                <t.Icon width={14} height={14} />
              </button>
            );
          })}
        </nav>

        {/* Isi Panel Properties */}
        <div className="flex-1 overflow-y-auto bg-[#303030] pb-3">
          {activeTab === 'anim' && <AnimInspector session={session} stage={stage} />}
          {activeTab === 'cast' && <CastPanel session={session} stage={stage} />}
          {activeTab === 'look' && <LookPanel session={session} />}
          {activeTab === 'graphic' && <GraphicPanel session={session} />}
          {!NO_CAMERA.includes(activeTab) && proj.aiStage.actors.filter(a => a.id === selectedActorId).map(actor => (
            <ActorRoute key={proj.id + actor.id} actor={actor} session={session} />
          ))}
          {/* Context Breadcrumb Bar ala Blender */}
          {!NO_CAMERA.includes(activeTab) && <div className="flex h-[27px] items-center justify-between border-b border-[#222222] bg-[#2A2A2A] px-2.5 text-[11.5px]">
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
                        perPx={0.12}
                        key={lab}
                        label={lab}
                        axis={(['x', 'y', 'z'] as const)[i]}
                        join={i === 0 ? 'top' : i === 1 ? 'mid' : 'bot'}
                        keyed={hasTk}
                        value={evalPose.rot[i]}
                        min={i === 0 ? -89 : -360}
                        max={i === 0 ? 89 : 360}
                        step={0.05}
                        digits={2}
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
                        Derived from the mode {evalPose.aimMode === 'point' ? 'Free Aim' : evalPose.aimMode === 'lookActor' ? 'Track To' : 'Follow Rig'}. Changing the
                     rotation switches the camera to Rotation XYZ mode without a jump.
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
              <PropEasePanel session={session} cam={cam} track="lens" title="Lens Easing (Focal & Roll)" />
              <PropEasePanel session={session} cam={cam} track="optics" title="Depth of Field Easing (Focus, Aperture, Blur, Exposure)" />
              <PropEasePanel session={session} cam={cam} track="shake" title="Easing Camera Shake" />
            </div>
          )}

          {/* ────────── TAB: TRACKING & SMOOTHNESS — Follow Position & Track To dengan objek terpisah ────────── */}
          {activeTab === 'tracking' &&
            (() => {
              const ts = session.evalTrackState(cam.id);
              const sv = session.evalSmoothState(cam.id);
              const hasTrk = session.hasKeyAtFrame(cam.id, 'track');
              const hasSm = session.hasKeyAtFrame(cam.id, 'smooth');
              const posOn = ts.follow >= 0.5;
              const trackOn = ts.aim >= 0.5;
              const tgl = (on: boolean) =>
                `h-[22px] cursor-pointer rounded-[4px] px-2 text-[11px] ${on ? 'bg-[#4772B3] font-medium text-white' : 'bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]'}`;
              const setT = (patch: Parameters<typeof session.setTrackAt>[1], undo = true) => session.setTrackAt(cam.id, patch, undo);
              const boneItems = (actorId: string, bone: ActorTargetBone) => [
                { id: 'head', label: 'Head' },
                { id: 'chest', label: 'Chest' },
                { id: 'pelvis', label: 'Hips' },
                ...(bone.startsWith('part:')
                  ? [{ id: bone, label: `Mesh: ${session.targetLabel(actorId, bone).split(' › ').pop()}` }]
                  : []),
              ];
              return (
                <div>
                  <BlenderSection
                    title="Follow Position (Camera Position)"
                    rightSlot={<KeyDiamondBtn active={hasTrk} onClick={() => session.toggleChannelKeyAtPlayhead(cam.id, 'track')} />}
                  >
                    <div className="pb-1 text-[10px] leading-snug text-[#8C8C8C]">
                      Key at frame {session.frame}. The position object is separate from Track To (camera rotation).
                    </div>
                    <BlenderPropRow label="Enabled">
                      <button
                        type="button"
                        className={`w-full ${tgl(posOn)}`}
                        title="The camera eye follows this object"
                        onClick={() => session.setFollowToggles(cam.id, !posOn, trackOn)}
                      >
                        {posOn ? 'Follow Position: On' : 'Follow Position: Off'}
                      </button>
                    </BlenderPropRow>
                    <BlenderPropRow label="Follow Object">
                      <ObjectPickField
                        label={session.targetLabel(ts.followActorId, ts.followActorBone)}
                        picking={session.pickMode?.purpose === 'follow' && session.pickMode.cameraId === cam.id}
                        onPick={() => session.setPickMode(session.pickMode?.purpose === 'follow' ? null : { purpose: 'follow', cameraId: cam.id })}
                      />
                    </BlenderPropRow>
                    {ts.followActorId && !ts.followActorId.startsWith('world:') && (
                      <BlenderPropRow label="Body Part">
                        <BlenderSelect
                          value={ts.followActorBone}
                          onChange={(v) => setT({ followActorBone: v as ActorTargetBone })}
                          items={boneItems(ts.followActorId, ts.followActorBone)}
                        />
                      </BlenderPropRow>
                    )}
                    <BlenderPropRow label="Weight">
                      <BlenderScrub
                        label="Follow"
                        keyed={hasTrk}
                        value={ts.follow}
                        min={0}
                        max={1}
                        step={0.01}
                        onDragStart={() => session.pushUndoSnapshot()}
                        onChange={(v) => setT({ follow: v }, false)}
                      />
                    </BlenderPropRow>
                    {ts.follow > 0.001 && (
                      <>
                        <BlenderPropRow label="Position Offset" alignTop>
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
                          <BlenderCheck label="Use the object's facing direction" checked={ts.followLocal} onChange={(v) => setT({ followLocal: v })} />
                        </BlenderPropRow>
                      </>
                    )}
                  </BlenderSection>

                  <BlenderSection
                    title="Track To (Rotation / Aim)"
                    rightSlot={<KeyDiamondBtn active={hasTrk} onClick={() => session.toggleChannelKeyAtPlayhead(cam.id, 'track')} />}
                  >
                    <BlenderPropRow label="Enabled">
                      <button
                        type="button"
                        className={`w-full ${tgl(trackOn)}`}
                        title="The camera rotates to look at this object"
                        onClick={() => session.setFollowToggles(cam.id, posOn, !trackOn)}
                      >
                        {trackOn ? 'Track To: On' : 'Track To: Off'}
                      </button>
                    </BlenderPropRow>
                    <BlenderPropRow label="Aim Object">
                      <ObjectPickField
                        label={session.targetLabel(ts.actorId, ts.actorBone)}
                        picking={session.pickMode?.purpose === 'track' && session.pickMode.cameraId === cam.id}
                        onPick={() => session.setPickMode(session.pickMode?.purpose === 'track' ? null : { purpose: 'track', cameraId: cam.id })}
                      />
                    </BlenderPropRow>
                    {ts.actorId && !ts.actorId.startsWith('world:') && (
                      <BlenderPropRow label="Body Part">
                        <BlenderSelect
                          value={ts.actorBone}
                          onChange={(v) => setT({ actorBone: v as ActorTargetBone })}
                          items={boneItems(ts.actorId, ts.actorBone)}
                        />
                      </BlenderPropRow>
                    )}
                    <BlenderPropRow label="Weight">
                      <BlenderScrub
                        label="Track To"
                        keyed={hasTrk}
                        value={ts.aim}
                        min={0}
                        max={1}
                        step={0.01}
                        onDragStart={() => session.pushUndoSnapshot()}
                        onChange={(v) => setT({ aim: v }, false)}
                      />
                    </BlenderPropRow>
                    {ts.aim > 0.001 && (
                      <BlenderPropRow label="Aim Offset" alignTop>
                        <div>
                          <BlenderScrub
                            label="Yaw (Left/Right)"
                            axis="y"
                            join="top"
                            keyed={hasTrk}
                            value={ts.aimYawOffset}
                            min={-75}
                            max={75}
                            step={0.05}
                            unit="°"
                            onDragStart={() => session.pushUndoSnapshot()}
                            onChange={(v) => setT({ aimYawOffset: v }, false)}
                          />
                          <BlenderScrub
                            label="Pitch (Up/Down)"
                            axis="x"
                            join="bot"
                            keyed={hasTrk}
                            value={ts.aimPitchOffset}
                            min={-45}
                            max={45}
                            step={0.05}
                            unit="°"
                            onDragStart={() => session.pushUndoSnapshot()}
                            onChange={(v) => setT({ aimPitchOffset: v }, false)}
                          />
                          <button
                            type="button"
                            onClick={() => setT({ aimYawOffset: 0, aimPitchOffset: 0 })}
                            className="mt-1 h-[20px] w-full cursor-pointer rounded-[4px] bg-[#545454] text-[10.5px] text-[#E6E6E6] hover:bg-[#656565]"
                          >
                            Center the object (0°, 0°)
                          </button>
                        </div>
                      </BlenderPropRow>
                    )}
                    {!trackOn && (
                      <BlenderPropRow label="Free Aim">
                        <div className="grid grid-cols-2 gap-px">
                          {([
                            { id: 'point', label: 'Aim Point' },
                            { id: 'rotation', label: 'Rotation XYZ' },
                          ] as Array<{ id: CameraAimMode; label: string }>).map((m, i) => (
                            <button
                              key={m.id}
                              type="button"
                              className={`h-[20px] cursor-pointer text-[11px] ${i === 0 ? 'rounded-l-[4px]' : 'rounded-r-[4px]'} ${
                                evalPose.aimMode === m.id ? 'bg-[#4772B3] font-medium text-white' : 'bg-[#545454] text-[#E6E6E6] hover:bg-[#656565]'
                              }`}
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
                    title="Smoothness (has its own keyframes)"
                    rightSlot={<KeyDiamondBtn active={hasSm} onClick={() => session.toggleChannelKeyAtPlayhead(cam.id, 'smooth')} />}
                  >
                    <BlenderPropRow label="Smoothing" alignTop>
                      <div>
                        <BlenderScrub
                          label="Position"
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
                          label="Aim"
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
                      0 = sharp and instant · 0.5 = steadicam · 0.85+ = very heavy. It has its own keyframes, so it can rise and fall during a shot.
                    </div>
                  </BlenderSection>

                  <PropEasePanel session={session} cam={cam} track="track" title="Tracking Easing (in and out of tracking)" />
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
                  <BlenderSelect
                    value={evalPose.projection}
                    onChange={(v) =>
                      session.updateCameraLens(
                        cam.id,
                        { projection: v as Projection },
                        { recordUndo: true }
                      )
                    }
                    items={[
                      { id: 'perspective', label: 'Perspective' },
                      { id: 'orthographic', label: 'Orthographic' },
                    ]}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Focal Length">
                  <BlenderScrub
                    label=""
                    keyed={hasLk}
                    value={evalPose.focal}
                    min={FOCAL.min}
                    max={FOCAL.max}
                    step={0.1}
                    digits={1}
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
                    step={0.05}
                    digits={2}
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
                    step={0.1}
                    digits={1}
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
                    step={0.05}
                    digits={2}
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
                    <div className="min-w-0 flex-1">
                      <BlenderSelect
                        value={cam.focusObject ?? ''}
                        onChange={(v) => session.setFocusObject(cam.id, v || null)}
                        items={[
                          { id: '', label: 'Aim point' },
                          { id: '__smart__', label: '✦ Smart (dominant subject)' },
                          ...proj.aiStage.actors.map((a) => ({ id: a.id, label: a.name, group: 'Characters' })),
                          ...(proj.aiStage.horses ?? []).map((h) => ({ id: h.id, label: `${h.name} (Horse)`, group: 'Horses' })),
                          ...(cam.focusObject?.includes('|')
                            ? [{ id: cam.focusObject, label: session.targetLabel(cam.focusObject.split('|')[0], cam.focusObject.split('|')[1]) }]
                            : []),
                        ]}
                      />
                    </div>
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
                <BlenderPropRow label="Focus Distance">
                  <div className="flex w-full items-center gap-1">
                    <div className="min-w-0 flex-1">
                      <BlenderScrub
                        label=""
                        keyed={hasOk}
                        value={evalPose.resolvedFocusDist}
                        min={0.4}
                        max={250}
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
                    title={`Background blur. 0 = everything sharp${cam.fstop === undefined ? '' : ', 3 = f/4.2, 6 = f/2.4, 11 = f/1.4'}`}
                    value={evalPose.aperture}
                    min={0}
                    // Kamera ber-f-stop sudah f/1 di angka 16. Lebih dari itu tidak ada bedanya.
                    max={cam.fstop === undefined ? 50 : 16}
                    step={0.01}
                    soft={0.5}
                    digits={2}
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
                    step={0.005}
                    digits={3}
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
                    step={0.01}
                    digits={2}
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
                    <BlenderSelect
                      value={selectedCut.cameraId}
                      onChange={(v) => session.updateCut(selectedCut.id, { cameraId: v })}
                      items={session.cameras.map((c) => ({ id: c.id, label: c.name }))}
                    />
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
                  // Kurva bawaan untuk key baru bukan isi film: tidak ada yang perlu di-Undo.
                  onChangeStart={() => selItem?.kind === 'camKey' && session.pushUndoSnapshot()}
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
                  <BlenderSelect
                    value={proj.cinematography.aspect}
                    onChange={(v) =>
                      session.updateProjectMeta(proj.id, { aspect: v as AspectKey })
                    }
                    items={ASPECT_KEYS.map((k) => ({ id: k, label: k.toUpperCase() }))}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Passepartout">
                  <BlenderScrub
                    label=""
                    value={proj.cinematography.passepartout}
                    min={0}
                    max={0.98}
                    step={0.01}
                    digits={2}
                    onDragStart={() => session.pushUndoSnapshot()}
                    onChange={(v) => session.updateProjectMeta(proj.id, { passepartout: v }, { history: false })}
                  />
                </BlenderPropRow>

                <BlenderPropRow label="Guides">
                  <BlenderSelect
                    value={proj.cinematography.guides}
                    onChange={(v) =>
                      session.updateProjectMeta(proj.id, {
                        guides: v as CompositionGuide,
                      })
                    }
                    items={[
                      { id: 'thirds', label: 'Rule of Thirds' },
                      { id: 'center', label: 'Center' },
                      { id: 'golden', label: 'Golden Ratio' },
                      { id: 'none', label: 'None' },
                    ]}
                  />
                </BlenderPropRow>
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
                    step={1}
                    perPx={1}
                    digits={0}
                    unit=" f"
                    onDragStart={() => session.pushUndoSnapshot()}
                    onChange={(v) => session.updateProjectMeta(proj.id, { duration: v }, { history: false })}
                  />
                </BlenderPropRow>
              </BlenderSection>
            </div>
          )}

          {/* ────────── TAB: DUNIA ────────── */}
          {activeTab === 'world' && (
            <div>
              <BlenderSection title="World Environment">
                {session.map.base === 'arena' && (
                  <BlenderPropRow label="">
                    <BlenderCheck
                      label="Roaming Arena NPCs"
                      checked={!!session.map.arenaNpcs}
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
});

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
  const items: Array<{ id: string; label: string; group?: string }> = [
    ...(allowDefault ? [{ id: '__default', label: 'Default (key curve)' }] : []),
    ...CURVE_PRESETS.map((p) => ({ id: p.id, label: p.label })),
    ...session.file.customCurvePresets.map((c) => ({ id: `custom:${c.id}`, label: `★ ${c.name}`, group: 'Custom' })),
    ...(value?.preset === 'custom' && !value.customId ? [{ id: 'custom:', label: 'Custom (edited)' }] : []),
  ];
  return (
    <BlenderSelect
      value={cur}
      items={items}
      onChange={(v) => {
        if (v === '__default') return onPick(null);
        if (v.startsWith('custom:')) {
          const cp = session.file.customCurvePresets.find((c) => `custom:${c.id}` === v);
          if (cp) onPick({ preset: 'custom', bezier: [...cp.bezier] as CurveSpec['bezier'], customId: cp.id });
          return;
        }
        onPick(makeCurve(v as Exclude<CurveSpec['preset'], 'custom'>));
      }}
    />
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
    <BlenderSection title={`Per-Channel Curves (${channel} · f${key.frame} → next key)`}>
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
                  title="Edit the bezier of this channel"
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
          Orange = the channel has its own curve. "Default" = follows the key curve above.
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
        {w.rate < 1 ? `${(1 / w.rate).toFixed(1)}× slower` : w.rate > 1 ? `${w.rate.toFixed(1)}× faster` : 'normal'} · hold {dur.toFixed(2)} s of film ·
         story time {((w.f1 - w.f0) * w.rate / FPS).toFixed(2)} s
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
        <BlenderCheck label="Retime camera keys and cuts as well" checked={rc} onChange={(v) => session.setRetimeCamerasOnWarp(v)} />
      </BlenderPropRow>
      <div className="flex gap-1 px-3 pt-1">
        <button type="button" onClick={() => session.seek(Math.max(0, w.f0 - w.rampIn - 12))} className="h-[22px] flex-1 rounded-[3px] bg-[#3A3A3A] text-[11px] text-[#DADADA] hover:bg-[#474747]">
          Go to start
        </button>
        <button type="button" onClick={() => session.deleteTimeWarp(w.id, rc)} className="h-[22px] flex-1 rounded-[3px] bg-[#5A2F2F] text-[11px] text-[#F0D0D0] hover:bg-[#6E3838]">
          Delete slow motion
        </button>
      </div>
      <div className="px-3 pt-1.5 text-[10px] leading-snug text-[#8C8C8C]">
        Changing slow motion retimes every action, line, effect and sound so they stay in sync
        {rc ? ', including camera keys and cuts.' : '. Camera keys and cuts do NOT move.'}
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
    <BlenderSection title="Motion Easing (Position & Rotation)">
      {k && nk ? (
        <div className="space-y-2 px-1 pb-1">
          <div className="flex items-center justify-between text-[10.5px] text-[#9E9E9E]">
            <span>
              Segment key f{k.frame} → f{nk.frame}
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
          <div>This camera does not move yet (fewer than 2 Location &amp; Aim keys), so there is no easing to set.</div>
          <button
            type="button"
            onClick={() => session.ensureShotStartEndKeys(cam.id)}
            className="w-full cursor-pointer rounded-[3px] border border-dashed border-[#4772B3] px-2 py-1 text-[#9DB6DE] hover:bg-[#4772B3]/25"
          >
            + Add start and end keys to the shot
          </button>
          <div className="text-[10px] text-[#7E7E7E]">Then go to the end key and change the camera position or rotation. The easing options appear here.</div>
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
              Segment key f{k.frame} → f{nk.frame}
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
          Needs at least 2 keyframes on the {rowName} track (for example focal 24 mm at the start and 50 mm at the end). Easing options then appear here.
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
  const num = (label: string, value: number, lo: number, hi: number, onSet: (frame: number) => void, join: 'top' | 'mid' | 'bot') => (
    <BlenderScrub
      label={label}
      value={value / FPS}
      min={lo / FPS}
      max={hi / FPS}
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
    <BlenderSection title="Shots (when this camera is used)">
      <div className="flex flex-col gap-[8px] text-[11px] text-[#CFCFCF]">
        {!isReal ? (
          <div className="space-y-1.5">
            <div className="text-[#A8A8A8]">No camera yet. Set the view in the viewport, then:</div>
            <button
              type="button"
              onClick={() => stage.addShotFromView(3)}
              className="flex h-[20px] w-full cursor-pointer items-center justify-center rounded-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
            >
              Camera &amp; shot from view (from the playhead, 3 s)
            </button>
          </div>
        ) : (
          <>
            {rows.length === 0 && <div className="text-[#A8A8A8]">This camera is not used in any shot yet.</div>}
            {rows.map(({ c, i }) => {
              const end = cutEndFrame(session.cuts, i, dur), limit = session.cuts[i + 1]?.frame ?? dur;
              return (
                <div key={c.id} className="flex flex-col gap-[4px]">
                  <div className="flex h-[20px] items-center gap-[4px] text-[11px] text-[#E6E6E6]">
                    <span className="tabular-nums text-[#9E9E9E]">#{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{c.label}</span>
                    <Btn variant="ghost" title="Go to the start of the shot" onClick={() => session.seek(c.frame)} className="!px-[5px]">
                      <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1L9 5L2 9Z" fill="currentColor" /></svg>
                    </Btn>
                    <Btn variant="ghost" title="Delete shot" onClick={() => session.deleteCut(c.id)} className="!px-[5px]">
                      <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2L8 8M8 2L2 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
                    </Btn>
                  </div>
                  <div>
                    {num('Start', c.frame, 0, dur - 1, (f) => session.moveCut(c.id, f, false), 'top')}
                    {num('End', end, c.frame + 1, limit, (f) => session.setCutEnd(c.id, f, false), 'mid')}
                    {num('Duration', end - c.frame, 1, limit - c.frame, (f) => session.setCutEnd(c.id, c.frame + Math.max(1, f), false), 'bot')}
                  </div>
                  <BlenderSelect
                    value={c.cameraId}
                    onChange={(v) => session.updateCut(c.id, { cameraId: v })}
                    items={session.cameras.map((cc) => ({ id: cc.id, label: `Camera: ${cc.name}` }))}
                  />
                </div>
              );
            })}
            <div className="flex gap-px">
              <button
                type="button"
                title="New shot with THIS camera from the playhead, 3 seconds (cut short by the next shot)"
                onClick={() => {
                  const f = session.frame;
                  const nextStart = session.cuts.find((x) => x.frame > f)?.frame ?? dur;
                  session.bindCutAtFrame(f, cam.id, undefined, Math.min(f + 3 * FPS, nextStart));
                }}
                className="flex h-[20px] flex-1 cursor-pointer items-center justify-center rounded-l-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
              >
                Shot of this camera at the playhead
              </button>
              <button
                type="button"
                title="NEW camera from the viewport view + a shot at the playhead"
                onClick={() => stage.addShotFromView(3)}
                className="flex h-[20px] cursor-pointer items-center justify-center rounded-r-[4px] bg-[#545454] px-[8px] text-[11px] text-[#E6E6E6] hover:bg-[#656565]"
              >
                From view
              </button>
            </div>
            <div className="text-[11px] leading-[16px] text-[#9E9E9E]">
              In the timeline: left edge of a shot = start, right edge = end. Outside every shot = no camera.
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
      title={active ? 'Click an object or mesh in the viewport (Esc = cancel)' : 'Eyedropper: pick an object or mesh in the viewport'}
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
        {picking ? 'Click an object in the viewport…' : label}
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
    <div className="flex shrink-0 flex-col gap-[1px] overflow-hidden rounded-[3px]" title="Click = ±0.1 m · Shift = ±0.01 m · Ctrl = ±1 m · hold = repeat">
      <button type="button" className={cls} onPointerDown={(e) => start(1, e)} onPointerUp={stop} onPointerLeave={stop}>▲</button>
      <button type="button" className={cls} onPointerDown={(e) => start(-1, e)} onPointerUp={stop} onPointerLeave={stop}>▼</button>
    </div>
  );
}
