/** Perintah file yang dipakai menu, tombol panel, dan pintasan. Hasilnya diberitahukan ke user. */
import type { OpenedFile } from '../../desktop';
import { exportPart, exportProject, importFile, pickFiles, type PartId } from '../exchange';
import type { RigmoSession } from '../rigmoSession';
import { confirmDialog, tell } from './Dialogs';

const trust = (name: string) =>
  confirmDialog('This Project Contains Scripts', `${name} contains code that runs when the project is opened. Use it only if you trust the sender.`, 'Use Scripts', 'Open Without Scripts');

export async function openRigmoFiles(session: RigmoSession, files: OpenedFile[]) {
  for (const f of files) {
    try {
      session.setSceneRecResult(true, await importFile(session, f, trust));
    } catch (e) {
      tell(`${f.name} Could Not Be Opened`, e instanceof SyntaxError ? 'This is not a Rigmo file.' : e instanceof Error ? e.message : String(e));
    }
  }
}

/** `open` = buka atau impor, `project` = simpan salinan, selain itu ekspor bagian itu. */
export async function fileAction(session: RigmoSession, what: 'open' | 'project' | PartId, pick?: string) {
  if (what === 'open') return openRigmoFiles(session, await pickFiles());
  try {
    const said = await (what === 'project' ? exportProject(session) : exportPart(session, what, pick));
    if (said) session.setSceneRecResult(true, said);
  } catch (e) {
    tell('Not Saved', e instanceof Error ? e.message : String(e));
  }
}
