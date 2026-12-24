/** Menu File: project, file keluar masuk, render, dan folder kerja. */
import { useEffect, useState } from 'react';
import { desktop } from '../../desktop';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { keyLabel } from '../shortcuts';
import { MenuItem, MenuLabel, MenuSep } from './BlenderWidgets';
import { openDialog } from './Dialogs';
import { fileAction } from './fileActions';
import { openRenderDialog } from './RenderDialog';

export const newProjectDialog = (session: RigmoSession) =>
  openDialog({ kind: 'map', title: 'Project baru', name: 'Project baru', ok: 'Buat project', withProject: false, onOk: (n, pick) => void session.newProject(n, pick.id) });

export function FileMenu({ session, stage, onClose }: { session: RigmoSession; stage: RigmoStage; onClose: () => void }) {
  const app = desktop(), [home, setHome] = useState<{ path: string; fixed: boolean } | null>(null);
  useEffect(() => void app?.folder().then(setHome), [app]);
  const act = (fn: () => unknown) => () => {
    onClose();
    fn();
  };
  return (
    <div data-file-menu="1" className="absolute left-0 top-[24px] z-50 w-[270px] rounded-[6px] bg-[#181818] p-[4px] shadow-[0_6px_20px_rgba(0,0,0,0.55)]">
      <MenuItem label="Project baru…" onClick={act(() => newProjectDialog(session))} />
      <MenuItem label="Buka atau impor…" meta={keyLabel('openFile')} title="Project, look, map, kamera, grafis, pemeran, atau rekaman gerak" onClick={act(() => fileAction(session, 'open'))} />
      <MenuItem label="Simpan" meta={keyLabel('save')} onClick={act(() => session.saveNow())} />
      <MenuItem label="Simpan salinan…" meta={keyLabel('saveCopy')} title="Satu file .rigmo berisi project ini lengkap dengan suara dan skripnya" onClick={act(() => fileAction(session, 'project'))} />
      <MenuSep />
      <MenuItem label="Ekspor look scene ini…" title="Slider, key, klip filter, dan preset buatan sendiri yang dipakai" onClick={act(() => fileAction(session, 'look'))} />
      <MenuItem label="Ekspor map scene ini…" title="Map beserta semua perubahannya" onClick={act(() => fileAction(session, 'map'))} />
      <MenuItem label="Ekspor kamera terpilih…" title={`${session.selectedCamera.name} beserta semua key-nya`} onClick={act(() => fileAction(session, 'kamera'))} />
      <MenuSep />
      <MenuItem label="Render film…" disabled={session.studioMode !== 'animate' || ['rendering', 'audio', 'encoding'].includes(stage.renderJob?.state ?? '')} onClick={act(() => openRenderDialog(session, stage))} />
      {home && (
        <>
          <MenuSep />
          <MenuLabel>Folder kerja</MenuLabel>
          <MenuItem label={<span dir="rtl" className="block max-w-[230px] truncate text-left" title={home.path}>{`\u200e${home.path}`}</span>} title="Buka di Explorer" onClick={act(() => app!.reveal())} />
          {!home.fixed && <MenuItem label="Ganti folder kerja…" title="Project, map, dan look dibaca dari folder ini. Rigmo dibuka ulang" onClick={act(() => app!.changeFolder())} />}
        </>
      )}
    </div>
  );
}
