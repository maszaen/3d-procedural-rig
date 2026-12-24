/** Menu File: project, file keluar masuk, render, dan folder kerja. */
import { desktop } from '../../desktop';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { keyLabel } from '../shortcuts';
import { openDialog } from './Dialogs';
import { fileAction } from './fileActions';
import type { MenuList } from './Popup';
import { openRenderDialog } from './RenderDialog';

export const newProjectDialog = (session: RigmoSession) =>
  openDialog({ kind: 'map', title: 'New Project', name: 'New Project', ok: 'Create Project', withProject: false, onOk: (n, pick) => void session.newProject(n, pick.id) });

/** `home` = folder kerja aplikasi desktop, null di browser. */
export const fileMenu = (session: RigmoSession, stage: RigmoStage, home: { path: string; fixed: boolean } | null): MenuList => [
  { label: 'New Project…', run: () => newProjectDialog(session) },
  { label: 'Open or Import…', meta: keyLabel('openFile'), title: 'Project, look, map, camera, graphics, cast or motion recording', run: () => void fileAction(session, 'open') },
  { label: 'Save', meta: keyLabel('save'), run: () => void session.saveNow() },
  { label: 'Save a Copy…', meta: keyLabel('saveCopy'), title: 'One .rigmo file with this whole project, including its audio and scripts', run: () => void fileAction(session, 'project') },
  '-',
  { label: 'Export Scene Look…', title: 'Sliders, keys, filter clips and the custom presets it uses', run: () => void fileAction(session, 'look') },
  { label: 'Export Scene Map…', title: 'The map with all its changes', run: () => void fileAction(session, 'map') },
  { label: 'Export Selected Camera…', title: `${session.selectedCamera.name} with all its keys`, run: () => void fileAction(session, 'kamera') },
  '-',
  { label: 'Render film…', disabled: session.studioMode !== 'animate' || ['rendering', 'audio', 'encoding'].includes(stage.renderJob?.state ?? ''), run: () => openRenderDialog(session, stage) },
  ...(home
    ? ([
        '-',
        { heading: 'Work Folder' },
        { label: <span dir="rtl" className="block truncate text-left" title={home.path}>{`\u200e${home.path}`}</span>, title: 'Show in Explorer', run: () => void desktop()!.reveal() },
        !home.fixed && { label: 'Change Work Folder…', title: 'Projects, maps and looks are read from this folder. Rigmo restarts', run: () => void desktop()!.changeFolder() },
      ] satisfies MenuList)
    : []),
];
