/** Toolbar timeline: editor dan tampilannya, navigasi shot, putar, rekam, dan pengaturan waktu. Turun baris bila sempit. */
import type { ReactNode } from 'react';
import { cutEndFrame } from '../../rigmoFormat';
import { FPS } from '../../scene';
import { hint, keyLabel } from '../../shortcuts';
import { EDITORS } from '../../timeline/edit';
import {
  IconChevronLeft, IconChevronRight, IconClose, IconCurve, IconDopeSheet, IconDrone, IconFly, IconJumpEnd, IconJumpStart, IconKey, IconKeyNext, IconKeyPrev, IconMagnet, IconPause, IconPlay, IconSound, IconTrash, IconZoomFit,
} from '../BlenderIcons';
import { BlenderScrub } from '../BlenderWidgets';
import { Dropdown, type MenuList } from '../Popup';
import { SceneRecButton } from '../SceneRecControls';
import { useTools } from './parts';

type Data = Record<`data-${string}`, string>;

/** Tombol datar: tanpa kotak sampai ditunjuk. `on` = menyala, `tone` = warna ikonnya saat menyala. */
export function Tool({ children, title, onClick, disabled, on, tone, name, ...rest }: {
  children: ReactNode;
  title: string;
  onClick: () => void;
  disabled?: boolean;
  on?: boolean;
  tone?: string;
  /** Tombol bertulisan dibaca dari tulisannya, tombol ikon dari `title`. */
  name?: 'text';
} & Data) {
  return (
    <button
      type="button"
      {...rest}
      title={title}
      aria-label={name ? undefined : title}
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-[22px] shrink-0 cursor-pointer items-center justify-center gap-[5px] rounded-[4px] text-[11px] disabled:cursor-default disabled:opacity-35 ${name ? 'px-[8px]' : 'w-[24px]'} ${
        on ? `bg-[#3B3B3B] ${tone ?? 'text-[#8DB4F2]'}` : 'text-[#BDBDBD] enabled:hover:bg-[#363636] enabled:hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}
const Rule = () => <span className="mx-[3px] h-[16px] w-px shrink-0 bg-[#3A3A3A]" />;
/** Pilihan yang berdampingan dalam satu wadah gelap. */
const Tabs = ({ children, ...rest }: { children: ReactNode; role?: string; 'aria-label'?: string } & Data) => (
  <div {...rest} className="flex shrink-0 items-center gap-px rounded-[5px] bg-[#161616] p-[2px]">{children}</div>
);
const Tab = ({ children, title, on, onClick }: { children: ReactNode; title: string; on: boolean; onClick: () => void }) => (
  <button type="button" role="tab" aria-selected={on} title={title} onClick={onClick} className={`flex h-[19px] min-w-[26px] cursor-pointer items-center justify-center gap-[5px] rounded-[3.5px] px-[8px] text-[11px] ${on ? 'bg-[#3F3F3F] text-white' : 'text-[#9C9C9C] hover:text-white'}`}>
    {children}
  </button>
);

export function Header() {
  const { session, stage } = useTools(), { timeline, project, cuts } = session, { view } = timeline, { duration, workArea } = project;
  const span = session.activeShotSpan();
  let shot = -1;
  cuts.forEach((c, i) => { if (c.frame <= session.frame) shot = i; });
  const goShot = (i: number) => {
    const c = cuts[i];
    if (!c) return;
    session.seek(c.frame);
    session.selectCamera(c.cameraId);
    session.selectTimelineItem({ kind: 'cut', cutId: c.id });
    if (!view.isWhole) view.show(c.frame, cutEndFrame(cuts, i, duration));
  };
  const handle = timeline.mode === 'graph' && timeline.handle;
  const n = timeline.mode === 'graph' ? timeline.points.length : timeline.editor === 'camera' ? session.selectedKeys.length : timeline.editor === 'motion' ? session.animSelKeys.length : timeline.lookKeys.length;
  const auto = timeline.editor === 'motion' ? session.animAutoKey : session.autoKey, what = timeline.editor === 'motion' ? 'Pose' : 'Camera';

  const viewMenu = (): MenuList => [
    { label: 'Entire Scene', meta: keyLabel('fitTimeline'), run: () => view.fit() },
    { label: 'This Shot', run: () => span && view.show(span.start, span.last) },
    { label: 'Work Area', run: () => view.show(...workArea) },
    '-',
    { label: 'All Cameras', on: timeline.allCameras, run: () => timeline.set({ allCameras: !timeline.allCameras }) },
    { heading: 'Visible Tracks' },
    { label: 'Speed', on: timeline.shows('speed'), run: () => timeline.toggleRow('speed') },
    { label: '2D Graphics', on: timeline.shows('graphics'), run: () => timeline.toggleRow('graphics') },
    { label: 'Audio', on: timeline.shows('sound'), run: () => timeline.toggleRow('sound') },
    { label: 'Events', on: timeline.shows('story'), run: () => timeline.toggleRow('story') },
    { label: 'Dialog', on: timeline.shows('dialog'), run: () => timeline.toggleRow('dialog') },
    session.file.projects.length > 1 && '-',
    session.file.projects.length > 1 && { label: 'Continue to Next Scene Automatically', on: session.autoAdvanceScenes, run: () => session.setAutoAdvanceScenes(!session.autoAdvanceScenes) },
  ];
  const keyMenu = (): MenuList => [
    { label: 'Insert Keyframe', meta: keyLabel('insertKey'), run: () => timeline.insertKey() },
    { label: 'Copy', meta: keyLabel('copy'), run: () => timeline.copy() },
    { label: 'Paste at Playhead', meta: keyLabel('paste'), run: () => timeline.paste() },
    timeline.editor === 'motion' && { label: 'Paste Mirrored', meta: keyLabel('pasteMirror'), run: () => timeline.paste(true) },
    { label: 'Select All', meta: keyLabel('selectAll'), run: () => timeline.selectAll() },
    { label: n > 1 ? `Delete ${n} Selected` : 'Delete Selected', meta: keyLabel('remove'), danger: true, run: () => timeline.remove() },
    ...(timeline.editor === 'camera'
      ? (['-',
          { label: 'Add Start and End Keys to Shot', run: () => session.ensureShotStartEndKeys(session.selectedCamera.id) },
          { label: 'Split Shot with New Camera', run: () => session.splitShotAtPlayhead(true) },
          { label: 'Clear Camera Keys in This Shot', danger: true, run: () => { if (window.confirm('Clear all camera keys in this shot? One key stays at the start of the shot. You can undo this with Ctrl+Z.')) session.resetShotKeys(); } }] satisfies MenuList)
      : []),
  ];

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-[2px] border-b border-[#101010] bg-[#282828] px-2 py-[4px]">
      <div className="flex items-center gap-[4px]">
        <Tabs role="tablist" aria-label="Editor timeline">
          {EDITORS.map((e) => <Tab key={e.id} title={`${e.about} (${keyLabel({ camera: 'editorCamera', motion: 'editorMotion', look: 'editorLook' }[e.id] as 'editorCamera')})`} on={timeline.editor === e.id} onClick={() => timeline.open(e.id)}>{e.label}</Tab>)}
        </Tabs>
        <Tabs data-timeline-mode="1">
          <Tab on={timeline.mode === 'dope'} title={hint('graph', 'Dope Sheet: set the timing of every key')} onClick={() => timeline.open(timeline.editor, 'dope')}><IconDopeSheet width={12} height={12} /></Tab>
          <Tab on={timeline.mode === 'graph'} title={hint('graph', 'Graph Editor: set values and the shape of the motion')} onClick={() => timeline.open(timeline.editor, 'graph')}><IconCurve width={12} height={12} /></Tab>
        </Tabs>
        <Dropdown look="bare" label="View" width={235} items={viewMenu} />
        <Dropdown look="bare" label="Key" width={250} items={keyMenu} />
        {(n > 1 || handle) && (
          <span className="flex items-center rounded-[4px] bg-[#343434] pl-[8px] text-[11px] tabular-nums text-[#E6E6E6]">
            {handle ? 'Handle selected' : `${n} selected`}
            <span className="w-[4px]" />
            <Tool title={hint('remove')} onClick={() => timeline.remove()}><IconTrash width={12} height={12} /></Tool>
            <Tool title="Clear selection (Esc)" onClick={() => timeline.clear()}><IconClose width={11} height={11} /></Tool>
          </span>
        )}
      </div>

      <div className="flex items-center gap-[4px]">
        {cuts.length > 0 && (
          <div data-shot-nav="1" className="flex items-center">
            <Tool data-shot-edge="start" title={`First frame of this shot${span ? ` (${span.start})` : ''}`} onClick={() => session.jumpShotEdge(-1)}><IconJumpStart width={12} height={12} /></Tool>
            <Tool data-shot-key="prev" title="Previous key in this shot" onClick={() => session.jumpKeyInActiveShot(-1)}><IconKeyPrev width={13} height={13} /></Tool>
            <Tool title="Previous shot" disabled={shot <= 0} onClick={() => goShot(shot - 1)}><IconChevronLeft width={12} height={12} /></Tool>
            <span title={cuts[shot]?.label} className="min-w-[58px] px-[2px] text-center text-[11px] tabular-nums text-[#DADADA]">Shot {shot + 1}/{cuts.length}</span>
            <Tool title="Next shot" disabled={shot >= cuts.length - 1} onClick={() => goShot(shot + 1)}><IconChevronRight width={12} height={12} /></Tool>
            <Tool data-shot-key="next" title="Next key in this shot" onClick={() => session.jumpKeyInActiveShot(1)}><IconKeyNext width={13} height={13} /></Tool>
            <Tool data-shot-edge="end" title={`Last frame of this shot${span ? ` (${span.last})` : ''}`} onClick={() => session.jumpShotEdge(1)}><IconJumpEnd width={12} height={12} /></Tool>
            <Rule />
          </div>
        )}
        <div data-transport="1" className="flex items-center gap-px">
          <Tool title={hint('toStart')} onClick={() => session.seek(workArea[0])}><IconJumpStart width={13} height={13} /></Tool>
          <Tool title={hint('keyBack')} onClick={() => timeline.stepKey(-1)}><IconKeyPrev width={14} height={14} /></Tool>
          <button type="button" title={hint('play')} aria-label={hint('play')} onClick={() => session.togglePlay()} className={`mx-[3px] flex h-[24px] w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full ${session.playing ? 'bg-[#4772B3] text-white hover:bg-[#5281C6]' : 'bg-[#DADADA] text-[#1A1A1A] hover:bg-white'}`}>
            {session.playing ? <IconPause width={13} height={13} /> : <IconPlay width={13} height={13} />}
          </button>
          <Tool title={hint('keyNext')} onClick={() => timeline.stepKey(1)}><IconKeyNext width={14} height={14} /></Tool>
          <Tool title={hint('toEnd')} onClick={() => session.seek(workArea[1])}><IconJumpEnd width={13} height={13} /></Tool>
        </div>
        <Rule />
        <Tool name="text" on={session.spectatorPositioning || !!session.drone.flight} onClick={() => stage.toggleFly()} title={`${hint('fly')}: ${keyLabel('flyMove')} to move, ${keyLabel('flyUp')} up, ${keyLabel('flyDown')} down, Shift for speed. ${session.selectedCamera.drone ? 'The mouse aims the drone' : 'Drag the viewport to aim'}`}>
          {session.selectedCamera.drone ? <IconDrone width={12} height={12} /> : <IconFly width={12} height={12} />}Fly
        </Tool>
        <Tool
          name="text"
          on={auto}
          tone="text-[#FFAF29]"
          onClick={() => (timeline.editor === 'motion' ? session.setAnimAutoKey(!auto) : session.setAutoKey(!auto))}
          title={auto ? `${what} changes are recorded as keys at the playhead` : `${what} changes are only a preview until you insert a key. Click to record them automatically`}
        >
          <IconKey width={10} height={10} />Auto-key
        </Tool>
        <SceneRecButton session={session} stage={stage} />
      </div>

      <div className="flex items-center gap-[4px]">
        <Tool on={session.muted} tone="text-[#E6A23C]" onClick={() => session.toggleMute()} title={session.muted ? 'Unmute' : 'Mute'}><IconSound width={13} height={13} muted={session.muted} /></Tool>
        <Tool on={timeline.magnet} onClick={() => timeline.set({ magnet: !timeline.magnet })} title={timeline.magnet ? 'Snapping on: dragged items stick to the playhead, shots and keys. Hold Shift to release' : 'Snapping off. Hold Shift to snap for a moment'}><IconMagnet width={13} height={13} /></Tool>
        <Rule />
        {cuts.length > 0 && <Tool title="Zoom to this shot" onClick={() => shot >= 0 && view.show(cuts[shot].frame, cutEndFrame(cuts, shot, duration))}><IconZoomFit width={13} height={13} /></Tool>}
        <Tool name="text" title={hint('fitTimeline')} disabled={view.isWhole} onClick={() => view.fit()}>Fit</Tool>
        <div className="w-[58px]"><BlenderScrub label="" title="Timeline zoom, down to 3 frames. Faster: Alt+scroll over the timeline" value={view.zoom} min={1} max={Math.max(2, view.maxZoom)} step={0.1} digits={1} unit="×" slider={false} resetTo={1} onChange={(v) => view.setZoom(v, session.exactFrame)} /></div>
        <Rule />
        <div className="w-[92px]" data-scene-end="1">
          <BlenderScrub label="End" title={`Scene length ${duration} frames = ${(duration / FPS).toFixed(1)} seconds. Drag, or type for example 30*24 for 30 seconds`} value={duration} min={FPS} max={FPS * 300} step={1} digits={0} perPx={1} disabled={session.playing} onDragStart={() => session.pushUndoSnapshot()} onChange={(v) => session.updateProjectMeta(project.id, { duration: Math.round(v) }, { history: false })} />
        </div>
        <span className="min-w-[46px] text-right text-[11px] tabular-nums text-[#8E8E8E]">{(duration / FPS).toFixed(1)} s</span>
      </div>
    </div>
  );
}
