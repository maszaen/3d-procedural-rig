/** Pilihan sebelum merender film: bagian mana, seberapa besar, dan disimpan di mana. */
import { useState } from 'react';
import { desktop, fileName } from '../../desktop';
import type { RigmoSession } from '../rigmoSession';
import type { RigmoStage } from '../rigmoStage';
import { FPS } from '../scene';
import { BlenderCheck, BlenderPropRow, BlenderSelect, Btn, Segmented } from './BlenderWidgets';
import { openDialog, tell } from './Dialogs';

type Scope = 'all' | 'current' | 'range';
interface Choice { scope: Scope; size: string; subtitle: boolean; smooth: boolean }
const KEY = 'rigmo.render.v1', SIZES = { '720': '720p, for previews', '1080': '1080p Full HD', '1440': '1440p', '2160': '4K Ultra HD' };

const usual: Choice = { scope: 'all', size: '1080', subtitle: true, smooth: true };
const last = (): Choice => {
  try {
    return { ...usual, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Choice>) };
  } catch {
    return usual;
  }
};

function RenderForm({ session, stage, close }: { session: RigmoSession; stage: RigmoStage; close: () => void }) {
  const [c, set] = useState(last), { file, project } = session, [from, to] = project.workArea;
  const frames = c.scope === 'range' ? to - from : c.scope === 'current' ? project.duration : file.projects.reduce((n, p) => n + p.duration, 0);
  const short = Number(c.size), long = Math.round((short * 16) / 9 / 2) * 2, tall = (c.scope === 'all' ? file.projects[0] : project).cinematography.aspect === '9:16';
  const [width, height] = tall ? [short, long] : [long, short];
  const start = async () => {
    localStorage.setItem(KEY, JSON.stringify(c));
    const title = c.scope === 'all' || file.projects.length === 1 ? file.title : `${file.title} ${project.title}`;
    const out = await desktop()?.saveAs({ title: 'Save Film', label: 'Video MP4', ext: ['mp4'], name: fileName(title, 'mp4') });
    if (out === null) return;
    close();
    const job = `${title.replace(/[^\w-]+/g, '_').slice(0, 40)}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}`;
    stage.startFilmRender({ job, out, width, height, scope: c.scope === 'all' ? 'all' : 'current', range: c.scope === 'range' ? [from, to] : undefined, burnSubtitles: c.subtitle, smooth: c.smooth })
      .catch((e) => tell('Render Could Not Start', e instanceof Error ? e.message : String(e)));
  };
  return (
    <>
      <div className="flex flex-col gap-[6px]">
        <BlenderPropRow label="Range">
          <Segmented<Scope>
            items={[{ id: 'all', label: file.projects.length > 1 ? `All (${file.projects.length} scenes)` : 'Entire film' }, ...(file.projects.length > 1 ? [{ id: 'current' as const, label: 'This Scene' }] : []), { id: 'range', label: 'Work Area' }]}
            value={c.scope === 'current' && file.projects.length === 1 ? 'all' : c.scope}
            onChange={(scope) => set({ ...c, scope })}
          />
        </BlenderPropRow>
        <BlenderPropRow label="Size">
          <BlenderSelect value={c.size} onChange={(size) => set({ ...c, size })} items={Object.entries(SIZES).map(([id, label]) => ({ id, label }))} />
        </BlenderPropRow>
        {c.size !== '2160' && (
          <BlenderPropRow label="Edges">
            <BlenderCheck label="Smooth: draw larger, then scale down" hint="Clean edges on a big screen. Turn it off for a faster render." checked={c.smooth} onChange={(smooth) => set({ ...c, smooth })} />
          </BlenderPropRow>
        )}
        <BlenderPropRow label="Subtitle">
          <BlenderCheck label="Burn dialogue into the picture" checked={c.subtitle} onChange={(subtitle) => set({ ...c, subtitle })} />
        </BlenderPropRow>
      </div>
      <div className="text-[10.5px] text-[#9E9E9E]">{frames} frames, {(frames / FPS).toFixed(1)} seconds, {width}×{height}{desktop() ? '' : `. Saved in the renders folder`}</div>
      <div className="mt-[2px] flex justify-end gap-[4px]">
        <Btn onClick={close}>Cancel</Btn>
        <Btn active onClick={() => void start()}>{desktop() ? 'Choose Location and Render' : 'Render'}</Btn>
      </div>
    </>
  );
}

export const openRenderDialog = (session: RigmoSession, stage: RigmoStage) =>
  openDialog({ kind: 'custom', title: 'Render film', body: (close) => <RenderForm session={session} stage={stage} close={close} /> });
