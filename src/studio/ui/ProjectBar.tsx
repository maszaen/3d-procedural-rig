/**
 * ProjectBar.tsx — Dua pemilih di kanan atas:
 *
 *   Project ▾  = satu film. Baru, duplikat, ganti nama, hapus, buka / ekspor .rigmo, simpan.
 *   Scene ▾    = scene di dalam project. Tiap scene memakai satu map project.
 *
 * Map dipilih saat membuat project dan scene. Base map selalu disalin, jadi tidak pernah berubah. Map project bisa
 * dipakai bersama beberapa scene atau diduplikat (yang disalin hanya daftar perubahannya).
 */
import type { RigmoSession } from '../rigmoSession';
import { FPS } from '../scene';
import { keyLabel } from '../shortcuts';
import { openDialog } from './Dialogs';
import { fileAction } from './fileActions';
import { newProjectDialog } from './FileMenu';
import { useLive } from './live';
import { Dropdown, type MenuList } from './Popup';

const Plus = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
    <path d="M5 1.5V8.5M1.5 5H8.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

const SAVE_TEXT = { saving: 'Saving…', saved: 'Saved', local: 'Saved in Browser', error: 'Could Not Save', conflict: 'Changed on Disk' } as const;

/** Menyegarkan dirinya sendiri: tersimpan tidak perlu menggambar ulang seluruh halaman. */
function StatusText({ session }: { session: RigmoSession }) {
  useLive(session, { calm: () => `${session.saveState}|${session.lastSavedAt}` });
  const st = session.saveState;
  const at = session.lastSavedAt ? new Date(session.lastSavedAt).toLocaleTimeString() : '';
  const tip = {
    saving: 'Saving to the browser and to disk…',
    saved: `Saved automatically at ${at} in projects/${session.docId}/`,
    local: 'The dev server is out of reach. Your edits are safe in the browser and go to disk as soon as it is back.',
    error: 'Browser storage is full and the server is out of reach. Export a .rigmo file to keep your work safe.',
    conflict: 'The project files on disk changed since you opened them. Choose which version to keep in the Project menu.',
  }[st];
  return (
    <span data-save-state={st} title={tip} className={`whitespace-nowrap text-[11px] ${st === 'error' || st === 'conflict' ? 'text-[#E6A23C]' : 'text-[#9E9E9E]'}`}>
      {SAVE_TEXT[st]}
    </span>
  );
}

export function ProjectBar({ session }: { session: RigmoSession }) {
  const { file, project: scene, map } = session;
  const nextScene = `Scene ${String(file.projects.length + 1).padStart(2, '0')}`;
  const mapOf = (id: string) => file.maps.find((m) => m.id === id)?.name ?? '';

  const project = (): MenuList => [
    ...(session.saveState === 'conflict'
      ? ([
          { heading: 'This project changed on disk' },
          { label: 'Load Disk Version', meta: 'drops your edits here', run: () => void session.resolveConflict('disk') },
          { label: 'Overwrite with This Version', run: () => void session.resolveConflict('mine') },
          '-',
        ] satisfies MenuList)
      : []),
    ...session.projectList().map((d) => ({ label: d.title, meta: `${d.sceneIds.length} ${d.sceneIds.length === 1 ? 'scene' : 'scenes'}`, title: d.mapName, on: d.docId === session.docId, run: () => void session.openDoc(d.docId) })),
    '-',
    { label: 'New Project…', icon: <Plus />, run: () => newProjectDialog(session) },
    { label: 'Duplicate Project…', run: () => openDialog({ kind: 'name', title: 'Duplicate Project', value: `${file.title} (copy)`, ok: 'Duplicate', onOk: (v) => void session.duplicateDoc(v) }) },
    { label: 'Rename Project…', run: () => openDialog({ kind: 'name', title: 'Rename Project', value: file.title, ok: 'Rename', onOk: (v) => session.renameDoc(v) }) },
    {
      label: 'Delete Project…',
      run: () => openDialog({
        kind: 'confirm', title: 'Delete Project', ok: 'Delete', danger: true,
        body: <>Delete "{file.title}" and its {file.projects.length === 1 ? 'scene' : `${file.projects.length} scenes`}? The folder moves to rigmo-data/trash.</>,
        onOk: () => void session.deleteDoc(session.docId),
      }),
    },
    '-',
    { label: 'Open or Import…', meta: keyLabel('openFile'), title: 'Project, look, map, camera, graphics, cast or motion recording', run: () => void fileAction(session, 'open') },
    { label: 'Save a Copy…', meta: keyLabel('saveCopy'), title: 'One .rigmo file with this whole project, including its audio and scripts', run: () => void fileAction(session, 'project') },
    { label: 'Save Now', meta: keyLabel('save'), run: () => void session.saveNow() },
  ];

  const scenes = (): MenuList => [
    ...file.projects.map((p) => ({ label: p.title, meta: `${mapOf(p.mapId)} · ${(p.duration / FPS).toFixed(1)} s`, on: p.id === scene.id, run: () => session.selectProject(p.id) })),
    '-',
    { label: 'New Scene…', icon: <Plus />, run: () => openDialog({ kind: 'map', title: 'New Scene', name: nextScene, ok: 'Create Scene', withProject: true, onOk: (n, pick) => session.createProject(n, pick) }) },
    { label: 'Duplicate Scene', run: () => session.duplicateProject(scene.id) },
    { label: 'Rename Scene…', run: () => openDialog({ kind: 'name', title: 'Rename Scene', value: scene.title, ok: 'Rename', onOk: (v) => session.updateProjectMeta(scene.id, { title: v }) }) },
    { label: 'Move Up', disabled: file.projects[0]?.id === scene.id, run: () => session.reorderProject(scene.id, -1) },
    { label: 'Move Down', disabled: file.projects[file.projects.length - 1]?.id === scene.id, run: () => session.reorderProject(scene.id, 1) },
    {
      label: 'Delete Scene…', disabled: file.projects.length <= 1,
      run: () => openDialog({ kind: 'confirm', title: 'Delete Scene', body: <>Delete the scene "{scene.title}"? You can undo this with Ctrl+Z.</>, ok: 'Delete', danger: true, onOk: () => session.deleteProject(scene.id) }),
    },
    '-',
    { heading: `Scene map: ${map.name}` },
    { label: 'Change Map…', run: () => openDialog({ kind: 'map', title: `Map for ${scene.title}`, ok: 'Use Map', withProject: true, onOk: (_n, pick) => session.setSceneMap(pick) }) },
    { label: 'Rename Map…', run: () => openDialog({ kind: 'name', title: 'Rename Map', value: map.name, ok: 'Rename', onOk: (v) => session.renameMap(v) }) },
    {
      label: 'Save as Base Map…', title: 'Makes this map available in every project. Later changes in this project are not included.',
      run: () => openDialog({ kind: 'name', title: 'Save as Base Map', value: map.name, ok: 'Save', onOk: (v) => void session.saveAsBaseMap(v) }),
    },
    { label: 'Export Map…', title: 'This scene map as a file, for another computer or project', run: () => void fileAction(session, 'map') },
    ...session.mapLib.items.map((a) => ({
      label: `Delete Base Map ${a.name}…`,
      run: () => openDialog({ kind: 'confirm', title: 'Delete Base Map', body: <>Delete the base map "{a.name}"? Projects that already use it stay the same.</>, ok: 'Delete', danger: true, onOk: () => void session.deleteBaseMap(a.id) }),
    })),
  ];

  return (
    <div className="flex shrink-0 items-center gap-[6px]">
      {session.scriptError && <span title={session.scriptError} className="whitespace-nowrap text-[11px] text-[#E6A23C]">Script error</span>}
      <StatusText session={session} />
      <Dropdown prefix="Project" label={file.title} width={280} align="right" items={project} data={{ 'data-pbar': 'project' }} menuData={{ 'data-pbar-menu': 'project' }} />
      <Dropdown prefix="Scene" label={scene.title} title={`Map: ${map.name}`} width={280} align="right" items={scenes} data={{ 'data-pbar': 'scene' }} menuData={{ 'data-pbar-menu': 'scene' }} />
    </div>
  );
}
