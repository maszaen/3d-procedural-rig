/**
 * Yang bisa diminta lewat perintah `rigmo` (scripts/rigmo.mjs) dari aplikasi yang sedang terbuka. Dipakai AI dan skrip:
 * melihat keadaan, mengambil gambar, mengubah project dengan kode, dan merender.
 */
import type { Bundle } from '../../server/scripts';
import { activeCutAt } from './cameraEval';
import type { RigmoSession } from './rigmoSession';
import type { RigmoStage } from './rigmoStage';
import { FPS } from './scene';
import { runBundle } from './scripts';
import type { FilmTap } from './tap';

interface Refs {
  session: RigmoSession;
  stage: RigmoStage;
  film: FilmTap;
}
type Args = Record<string, unknown>;

const jobOf = (stage: RigmoStage) => {
  const j = stage.renderJob;
  return j && { state: j.state, progress: Math.round(j.progress * 1000) / 10, out: j.out, message: j.message };
};

export const COMMANDS: Record<string, (refs: Refs, args: Args) => unknown> = {
  /** Apa yang sedang terbuka. */
  status({ session: s, stage }) {
    const { project: p } = s, cut = activeCutAt(s.cuts, s.exactFrame);
    return {
      project: s.docId, title: s.file.title, scene: p.id, sceneTitle: p.title, frame: s.frame, seconds: +(s.exactFrame / FPS).toFixed(2), frames: p.duration, fps: FPS, mode: s.studioMode,
      camera: s.activeCameraAtPlayhead.name, shot: cut ? s.cuts.indexOf(cut) + 1 : null, saved: s.saveState, script: s.scriptError || 'baik', render: jobOf(stage),
    };
  },

  /** Semua project dan scene-nya. */
  list: ({ session: s }) => ({ projects: s.projectList().map((d) => ({ id: d.docId, title: d.title, scenes: d.sceneIds, map: d.mapName })) }),

  async open({ session: s }, { project, scene }) {
    if (project && !(await s.openDoc(String(project)))) throw new Error(`Project ${project} does not exist. See: rigmo daftar`);
    await s.scripts;
    if (scene && !s.file.projects.some((p) => p.id === scene)) throw new Error(`Scene ${scene} does not exist. Options: ${s.file.projects.map((p) => p.id).join(', ')}`);
    if (scene) s.selectProject(String(scene));
    s.setStudioMode('animate');
    return { project: s.docId, scene: s.project.id };
  },

  /** Gambar film pada bingkai tertentu, tanpa mengganggu yang sedang dikerjakan user. */
  picture({ film }, { project = '', scene = '', frames = [], seconds = [], width = 1280, sheet = false }) {
    return film.borrow(String(project), String(scene), Number(width), (info) => {
      const list = [...(frames as number[]), ...(seconds as number[]).map((s) => Math.round(s * info.fps))].map((f) => Math.max(0, Math.min(info.frames - 1, Math.round(f))));
      if (!list.length) list.push(...info.shots.map((x) => Math.round((x.from + x.to) / 2)));
      return { ...info, pictures: sheet ? [{ name: 'lembar', data: film.sheet(list) }] : list.map((f) => ({ name: String(f).padStart(5, '0'), data: film.frame(f, 0.92, true) })) };
    });
  },

  /** Jalankan `export default ({ session, stage }) => ...` dari satu berkas. Seluruh hasilnya satu langkah undo. */
  async run({ session: s, stage }, { script, file }) {
    const { default: edit } = (await runBundle(script as Bundle, String(file))) as { default?: (refs: { session: RigmoSession; stage: RigmoStage; engine: RigmoStage['engine'] }) => unknown };
    if (typeof edit !== 'function') throw new Error('The file must have an `export default` that is a function.');
    s.pushUndoSnapshot();
    const result = await edit({ session: s, stage, engine: stage.engine });
    s.commit();
    return { result: result ?? null, saved: await s.saveNow() };
  },

  /** Mulai merender. Kemajuannya dibaca lewat `status`. */
  async render({ session: s, stage }, { out, size = 1080, scope = 'all', from, to, smooth = true }) {
    const tall = s.project.cinematography.aspect === '9:16', short = Number(size), long = Math.round((short * 16) / 9 / 2) * 2;
    const job = await stage.startFilmRender({
      job: `${s.docId.slice(0, 40)}-${Date.now().toString(36)}`, out: out as string | undefined, scope: scope === 'all' ? 'all' : 'current',
      range: from === undefined ? undefined : [Number(from), Number(to ?? s.project.duration)], width: tall ? short : long, height: tall ? long : short, smooth: smooth !== false,
    });
    return { out: job.out, frames: job.total };
  },
};
