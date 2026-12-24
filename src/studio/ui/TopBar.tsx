/** Bar paling atas, sekaligus bingkai jendela di aplikasi desktop: menu, ruang kerja, status, project, dan render. */
import { useEffect, useState } from 'react';
import { desktop } from '../../desktop';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { keyLabel } from '../shortcuts';
import { IconLock, IconRigmo } from './BlenderIcons';
import { fileMenu } from './FileMenu';
import { HeaderStatus } from './HeaderStatus';
import { Dropdown, MenuBar, type MenuList } from './Popup';
import { ProjectBar } from './ProjectBar';
import { openRenderDialog } from './RenderDialog';
import type { InspectorTab } from './RightInspector';

export type WorkspaceId = 'cinema' | 'layout' | 'curves' | 'playtest' | 'jointlab' | 'horselab';
const WORKSPACES: Array<{ id: WorkspaceId; label: string; name: string; lab?: boolean }> = [
  { id: 'cinema', label: 'Studio', name: 'Studio (Cinematography)' },
  { id: 'curves', label: 'Graph Editor', name: 'Graph Editor' },
  { id: 'playtest', label: 'Playtest', name: 'Playtest (Live Sandbox)' },
  { id: 'jointlab', label: 'Motion Review Lab', name: 'Motion Review Lab', lab: true },
  { id: 'horselab', label: 'Horse Model Lab', name: 'Horse Model Lab', lab: true },
];

interface Props {
  session?: RigmoSession;
  stage?: RigmoStage;
  workspace: WorkspaceId;
  onWorkspace: (id: WorkspaceId) => void;
  toolShelf: boolean;
  sidebar: boolean;
  onToolShelf: () => void;
  onSidebar: () => void;
  onHelp: () => void;
  openTab: (tab: InspectorTab) => void;
}

export function TopBar({ session, stage, workspace, onWorkspace, toolShelf, sidebar, onToolShelf, onSidebar, onHelp, openTab }: Props) {
  const app = desktop(), [home, setHome] = useState<{ path: string; fixed: boolean } | null>(null);
  useEffect(() => void app?.folder().then(setHome), [app]);
  if (!session || !stage) return <header className="app-bar relative z-40 flex h-[30px] shrink-0 items-center bg-[#181818] text-[11.5px]"><Brand /></header>;
  const studio = session.studioMode === 'animate', busy = !!stage.renderJob && ['rendering', 'audio', 'encoding'].includes(stage.renderJob.state);

  const edit = (): MenuList => [
    { label: 'Undo', meta: keyLabel('undo'), disabled: !session.canUndo, run: () => session.undo() },
    { label: 'Redo', meta: keyLabel('redo'), disabled: !session.canRedo, run: () => session.redo() },
    '-',
    { label: 'Copy Keyframe', meta: keyLabel('copy'), run: () => session.timeline.copy() },
    { label: 'Paste Keyframe', meta: keyLabel('paste'), run: () => session.timeline.paste() },
  ];
  const view = (): MenuList => [
    { label: 'Active Camera', meta: '0', on: session.viewMode === 'viewfinder', run: () => session.toggleViewfinder() },
    { label: 'Frame Selected Camera', meta: '.', run: () => stage.focusWorkCameraOnCameraEntity(session.selectedCamera.id) },
    { label: 'Align Active Camera to View', meta: keyLabel('alignCamera'), run: () => stage.alignSelectedCameraToWorkView() },
    { label: 'Lock Camera to View', on: session.lockCameraToView, run: () => session.setLockCameraToView(!session.lockCameraToView) },
    ...(session.mapTeleports.length ? ['-' as const, { heading: 'Move Spectator to Map Area' }] : []),
    ...session.mapTeleports.map((t) => ({ label: t.label.replace('▣ ', ''), run: () => stage.jumpSpectatorToSpot(t.x, t.y ?? 0, t.z, t.headingDeg) })),
  ];
  const add = (): MenuList => [
    {
      label: 'Camera (at Current View)',
      run: () => {
        const { position: p } = stage.engine.cam.camera, t = stage.engine.cam.sTarget;
        session.addCamera([+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], [+t.x.toFixed(2), +t.y.toFixed(2), +t.z.toFixed(2)], 35);
      },
    },
    { label: 'Split Shot + New Camera', run: () => session.splitShotAtPlayhead(true) },
    { label: 'Drone Camera', title: 'A camera you fly yourself, starting at this view. Its shot begins at the playhead', data: { 'data-add-drone': '1' }, run: () => { stage.addDrone(); openTab('drone'); } },
    '-',
    ...(['human', 'horse'] as const).map((kind) => ({
      label: `${kind === 'horse' ? 'Horse' : 'Person'} (Cast)`,
      title: 'Open the Cast tab: pick an asset, then add it to the scene',
      data: { 'data-add-cast': kind === 'horse' ? 'Horse' : 'Person' },
      run: () => { session.setCastPanelKind(kind); openTab('cast'); },
    })),
  ];
  const windows = (): MenuList => [
    { label: 'Toolbar', meta: 'T', on: toolShelf, run: onToolShelf },
    { label: 'Sidebar', meta: 'N', on: sidebar, run: onSidebar },
    { label: 'PiP Monitor', on: session.showPiP, run: () => session.setShowPiP(!session.showPiP) },
    '-',
    { label: 'Keyboard Shortcuts', meta: keyLabel('help'), run: onHelp },
  ];
  const spaces = (lab: boolean) => WORKSPACES.filter((w) => !!w.lab === lab).map((w) => ({ label: w.name, on: workspace === w.id, run: () => onWorkspace(w.id) }));

  return (
    <header className="app-bar relative z-40 flex h-[30px] shrink-0 items-center gap-2 bg-[#181818] text-[11.5px]">
      <div className="flex shrink-0 items-center gap-1">
        <Brand />
        <MenuBar
          menus={[
            { id: 'file', label: 'File', width: 270, items: () => fileMenu(session, stage, home) },
            { id: 'edit', label: 'Edit', width: 210, items: edit },
            ...(studio ? [{ id: 'view', label: 'View', width: 240, items: view }, { id: 'add', label: 'Add', width: 215, items: add }] : []),
            { id: 'window', label: 'Window', width: 210, items: windows },
          ]}
        />
        <span className="mx-1 h-[14px] w-px bg-[#333]" />
        <Dropdown label={WORKSPACES.find((w) => w.id === workspace)?.label ?? 'Studio'} width={200} items={() => [...spaces(false), '-', { heading: 'Inspection Labs' }, ...spaces(true)]} />
        {studio && session.lockCameraToView && (
          <button
            type="button"
            data-camera-lock="1"
            onClick={() => session.setLockCameraToView(false)}
            title="The camera is locked to the view: moving the viewport moves the camera. Click to release"
            className="ml-1 flex h-[20px] cursor-pointer items-center gap-[5px] rounded-[4px] px-[7px] text-[11px] text-[#E6E6E6] hover:bg-[#2E2E2E]"
          >
            <IconLock width={11} height={11} locked className="text-[#FFAF29]" />
            Camera Lock
          </button>
        )}
      </div>

      {/* Status mode (Terbang, Auto-key, Pratinjau, Eyedropper). Di sini, bukan banner di viewport. */}
      <div className="flex min-w-0 flex-1 justify-center overflow-hidden px-[12px]"><HeaderStatus session={session} /></div>

      <div className="flex shrink-0 items-center gap-[6px]">
        <ProjectBar session={session} />
        {studio && (
          <button
            type="button"
            disabled={busy}
            onClick={() => openRenderDialog(session, stage)}
            title="Render the film to MP4. You choose the range, size and location first"
            className="flex h-[20px] cursor-pointer items-center rounded-[4px] bg-[#545454] px-[9px] text-[11px] text-[#E6E6E6] hover:bg-[#656565] disabled:cursor-default disabled:opacity-50"
          >
            Render Film
          </button>
        )}
      </div>
    </header>
  );
}

const Brand = () => (
  <span title="Rigmo Max" className="flex shrink-0 items-center px-[6px] text-white"><IconRigmo role="img" aria-label="Rigmo" /></span>
);
