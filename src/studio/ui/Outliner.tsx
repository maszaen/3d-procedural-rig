/** Pohon isi scene di atas panel kanan: kamera, pemeran, kuda, kereta, kendaraan. */
import { useState } from 'react';
import { TRAIN_ID } from '../anim/animRig';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { IconCamera, IconCameraSolid, IconCollection, IconDuplicate, IconEye, IconHorse, IconHuman, IconOutliner, IconPlus, IconScene, IconSearch, IconTrain, IconTrash } from './BlenderIcons';
import { still, useLive } from './live';
import type { InspectorTab } from './RightInspector';

export const Outliner = still(function Outliner({ session, stage, size, fill, actorId, onActor, setActiveTab }: {
  session: RigmoSession;
  stage: RigmoStage;
  /** Tinggi, atau lebar kalau `fill`. */
  size: number;
  fill: boolean;
  actorId: string | null;
  onActor: (id: string | null) => void;
  setActiveTab: (t: InspectorTab) => void;
}) {
  const box = useLive<HTMLDivElement>(session, { held: () => `${session.docId}|${session.animUiKey}|${session.activeCameraAtPlayhead.id}|${session.selectedCameraId}|${JSON.stringify(session.selectedItem)}` });
  const [searchQuery, setSearchQuery] = useState('');
  const [outlinerSceneRootOpen, setOutlinerSceneRootOpen] = useState(true);
  const [outlinerCamsOpen, setOutlinerCamsOpen] = useState(true);
  const [outlinerGroupsClosed, setOutlinerGroupsClosed] = useState<Record<string, boolean>>({});
  const [renamingCamId, setRenamingCamId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const proj = session.project, cam = session.selectedCamera, activeCamAtPlayhead = session.activeCameraAtPlayhead;
  const q = searchQuery.trim().toLowerCase();
  const filteredCameras = session.cameras.filter((c) => !q || c.name.toLowerCase().includes(q));
  const filteredActors = proj.aiStage.actors.filter((a) => !q || a.name.toLowerCase().includes(q));
  const filteredHorses = (proj.aiStage.horses ?? []).filter((h) => !q || h.name.toLowerCase().includes(q));

  return (
    <div
      ref={box}
      style={fill ? { width: size } : { height: size }}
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
            placeholder="Search cameras, actors, vehicles…"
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
            <span className="truncate font-medium">Scene contents</span>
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
                  <IconCollection width={12} height={12} className="text-[#D9D9D9]" />
                  <span>Cameras</span>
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
                  const isSel = c.id === cam.id && actorId === null;
                  const isLive = c.id === activeCamAtPlayhead.id;
                  const isRenaming = renamingCamId === c.id;

                  return (
                    <div
                      key={c.id}
                      onClick={() => {
                        onActor(null);
                        session.pickCamera(c.id);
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
                { key: 'human', title: 'Characters', Icon: IconHuman, color: 'text-[#E8A15A]', items: filteredActors.map((a) => ({ id: a.id, name: a.name })) },
                { key: 'horse', title: 'Horses', Icon: IconHorse, color: 'text-[#7FC48F]', items: filteredHorses.map((h) => ({ id: h.id, name: h.name })) },
                {
                  key: 'vehicle',
                  title: 'Vehicles',
                  Icon: IconTrain,
                  color: 'text-[#F1CB88]',
                  items: session.trainAvailable && (!q || 'train no. 27'.includes(q)) ? [{ id: TRAIN_ID, name: 'Train No. 27' }] : [],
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
                      const isSel = actorId === it.id;
                      return (
                        <div
                          key={it.id}
                          onClick={() => {
                            onActor(it.id);
                            session.selectAnimActor(it.id);
                            setActiveTab('anim');
                          }}
                          onDoubleClick={() => (g.key === 'vehicle' ? stage.focusAnimActor(it.id) : stage.focusWorkCameraOnActor(it.id))}
                          title="Click: select to animate · Double-click: frame it in the viewport"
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
  );
});
