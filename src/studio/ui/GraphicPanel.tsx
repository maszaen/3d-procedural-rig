/** Panel Grafis: isi klip yang terpilih di baris Grafis timeline. Isiannya datang dari katalog (src/graphics/clips.ts). */
import { clipData, getMotionScene, listMotionScenes, type ClipField } from '../filmOverlay';
import type { RigmoSession } from '../rigmoSession';
import { FPS } from '../scene';
import { fileAction } from './fileActions';
import { BlenderColor, BlenderPropRow, BlenderScrub, BlenderSection, BlenderSelect, Btn } from './BlenderWidgets';

const box = 'h-[20px] w-full rounded-[4px] bg-[#1D1D1D] px-[8px] text-[11px] text-[#E6E6E6] outline-none focus:ring-1 focus:ring-[#4772B3]';

export function GraphicPanel({ session }: { session: RigmoSession }) {
  const sel = session.selectedItem, clip = sel?.kind === 'motion2d' ? session.motionClips.find((c) => c.id === sel.clipId) : undefined;
  const spec = clip && getMotionScene(clip.sceneId);
  if (!clip || !spec) {
    return (
      <BlenderSection title="Add a graphic at the playhead">
        <div className="flex flex-col gap-[3px]">
          {listMotionScenes().map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => session.addMotionClip(s.id)}
              className="cursor-pointer rounded-[4px] bg-[#3D3D3D] px-2 py-[5px] text-left hover:bg-[#4A4A4A]"
            >
              <div className="text-[11px] text-[#E6E6E6]">{s.label}</div>
              <div className="text-[10.5px] leading-[14px] text-[#A0A0A0]">{s.about}</div>
            </button>
          ))}
        </div>
      </BlenderSection>
    );
  }
  const data = clipData(spec, clip);
  const set = (id: string, value: string | number) => session.updateMotionClip(clip.id, { data: { ...clip.data, [id]: value } });
  const undo = () => session.pushUndoSnapshot(), { duration } = session.project;

  const widget = (f: ClipField) => {
    if (f.kind === 'text') return <input type="text" title={f.hint} aria-label={f.label} value={String(data[f.id])} onFocus={undo} onChange={(e) => set(f.id, e.target.value)} className={box} />;
    if (f.kind === 'color') return <BlenderColor title={f.hint} value={String(data[f.id])} onChange={(c) => set(f.id, c)} />;
    if (f.kind === 'choice') return <BlenderSelect title={f.hint} value={String(data[f.id])} onChange={(v) => { undo(); set(f.id, v); }} items={f.options} />;
    if (f.kind === 'number') {
      const wide = f.max - f.min >= 2000;
      return (
        <BlenderScrub
          label=""
          title={f.hint}
          value={Number(data[f.id])}
          min={f.min}
          max={f.max}
          step={f.step}
          digits={f.step < 0.1 ? 2 : f.step < 1 ? 1 : 0}
          unit={f.unit ? ` ${f.unit}` : ''}
          slider={!wide}
          unbounded={wide}
          perPx={wide ? Math.max(0.02, f.step) : undefined}
          resetTo={f.base}
          onDragStart={undo}
          onChange={(v) => set(f.id, v)}
        />
      );
    }
    const pick = session.pickMode, on = pick?.purpose === 'graphic' && pick.field === f.id, who = String(data[f.id]), part = String(data[`${f.id}Bagian`] ?? '');
    return (
      <div className="flex w-full items-center gap-[4px]" title={f.hint}>
        <div className="min-w-0 flex-1 truncate rounded-[4px] bg-[#1D1D1D] px-[8px] text-[11px] leading-[20px] text-[#E6E6E6]">
          {on ? 'Click an object in the viewport' : who ? session.targetLabel(who, part ? `part:${part}` : null) : 'Point X Y Z'}
        </div>
        <Btn onClick={() => session.setPickMode(on ? null : { purpose: 'graphic', clipId: clip.id, field: f.id })} active={on}>Pick</Btn>
        {who && <Btn title="Back to the point X Y Z" onClick={() => { undo(); set(f.id, ''); }}>Release</Btn>}
      </div>
    );
  };
  const frames = (label: string, value: number, min: number, max: number, set2: (f: number) => void) => (
    <BlenderPropRow label={label}>
      <BlenderScrub label="" value={value} min={min} max={max} step={1} digits={0} perPx={0.5} onDragStart={undo} onChange={(v) => set2(Math.round(v))} />
    </BlenderPropRow>
  );
  // Titik X Y Z tidak dipakai selama grafisnya menunjuk benda.
  const fields = spec.fields.filter((f) => !(data.ke && ['x', 'y', 'z'].includes(f.id)));

  return (
    <div>
      <BlenderSection title={spec.label}>
        {fields.map((f) => (
          <BlenderPropRow key={f.id} label={f.label}>
            {widget(f)}
          </BlenderPropRow>
        ))}
      </BlenderSection>
      <BlenderSection title="Time">
        {frames('Start', clip.f0, 0, Math.max(0, duration - clip.f1 + clip.f0), (f0) => session.updateMotionClip(clip.id, { f0, f1: f0 + clip.f1 - clip.f0 }))}
        {frames('Length', clip.f1 - clip.f0, 6, Math.max(6, duration - clip.f0), (len) => session.updateMotionClip(clip.id, { f1: clip.f0 + len }))}
        <div className="px-1 text-[10.5px] text-[#9E9E9E]">{((clip.f1 - clip.f0) / FPS).toFixed(2)} seconds</div>
        <BlenderPropRow label="Display">
          <BlenderSelect
            value={clip.mode}
            onChange={(mode) => session.updateMotionClip(clip.id, { mode }, true)}
            items={[{ id: 'overlay3d', label: 'Over the 3D Picture' }, { id: 'full2d', label: 'Replace the 3D Picture' }]}
          />
        </BlenderPropRow>
      </BlenderSection>
      <div className="flex gap-[4px] px-2.5 pt-1">
        <Btn onClick={() => session.selectTimelineItem(null)}>Add another graphic</Btn>
        <Btn title="Save this graphic to a file, for another project" onClick={() => void fileAction(session, 'grafis', clip.id)}>Export</Btn>
        <Btn onClick={() => session.deleteMotionClip(clip.id)}>Delete</Btn>
      </div>
    </div>
  );
}
