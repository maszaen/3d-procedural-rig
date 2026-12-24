/** Baris yang sama di semua editor: ruler, shot, slow-mo, grafis 2D, kejadian cerita, dan dialog. */
import { useMemo, useState } from 'react';
import { listMotionScenes } from '../../filmOverlay';
import { cutEndFrame } from '../../rigmoFormat';
import { FPS, lineFrames, ragdollFrames } from '../../scene';
import { rulerStep } from '../../timeline/view';
import { IconAppend, IconFlag, IconGraphic, IconMarkerCut, IconSpeech, IconSpeed } from '../BlenderIcons';
import { BlenderScrub } from '../BlenderWidgets';
import type { MenuList } from '../Popup';
import { Bar, CLIP, CLIP_ON, Fade, LABEL_W, place, Row, RowBtn, TRACK, Trim, useLanes, useTools } from './parts';

export function timecode(frame: number) {
  const f = Math.max(0, Math.round(frame)), two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(f / (60 * FPS)))}:${two(Math.floor(f / FPS) % 60)}:${two(f % FPS)}`;
}

export const RULER_H = 34;
/** Jalur area kerja di atas ruler. Pegangannya hanya di sini, dan di luar rentangnya. */
const STRIP = 11;

export function Ruler({ sheetRef }: { sheetRef: React.RefObject<HTMLDivElement | null> }) {
  const tools = useTools(), { session, width, frameAt } = tools, { view } = session.timeline;
  const { duration, workArea: [a, b] } = session.project, px = width / view.span;
  const step = rulerStep(1 / Math.max(1e-6, px), FPS, 72), fine = [1, 2, 5, 10, 15, 30, 60, 150, 300, 900].find((s) => step % s === 0 && s * px >= 7) ?? step;
  const ticks: number[] = [];
  for (let f = Math.max(0, Math.ceil(view.f0 / step) * step); f <= Math.min(duration, view.f1); f += step) ticks.push(f);
  const handle = (which: 0 | 1) => {
    const at = which ? b : a;
    return (
      <span
        title={which ? 'Work area end. Drag to change, double-click for the entire scene' : 'Work area start. Drag to change, double-click for the entire scene'}
        data-work-edge={which ? 'end' : 'start'}
        style={{ left: `${view.x(at) * 100}%`, height: STRIP }}
        onPointerDown={(e) => tools.drag(e, { anchor: at, skip: [at], undo: false, cursor: 'ew-resize', move: (df) => (which ? session.setWorkArea(a, b + df) : session.setWorkArea(a + df, b)) })}
        onDoubleClick={(e) => { e.stopPropagation(); session.setWorkArea(0, duration); }}
        className={`absolute top-0 flex w-[11px] cursor-ew-resize items-center justify-center bg-[#8C99AB] hover:bg-[#D5DEEA] ${which ? 'rounded-r-[4px]' : '-translate-x-full rounded-l-[4px]'}`}
      >
        <span className="h-[5px] w-[3px] border-x border-black/45" />
      </span>
    );
  };
  return (
    <div className="flex shrink-0 border-b border-[#101010]" style={{ height: RULER_H }}>
      <div style={{ width: LABEL_W }} className="flex shrink-0 items-center justify-between gap-2 border-r border-[#101010] bg-[#212121] pl-3 pr-[6px]">
        <div className="min-w-0 leading-none">
          <div data-tc="1" className="tl-live text-[15px] font-medium tabular-nums tracking-[0.01em] text-[#EDEDED]">{timecode(session.frame)}</div>
          <div className="mt-[4px] truncate text-[9.5px] tabular-nums text-[#7D7D7D]" title="Work area: the range that plays in a loop">Work area {a} to {b}</div>
        </div>
        <div className="w-[62px] shrink-0">
          {session.playing
            ? <div data-fr="1" className="tl-live flex h-[20px] items-center justify-center rounded-[4px] bg-[#303030] text-[11px] tabular-nums text-[#E6E6E6]">{session.frame}</div>
            : <BlenderScrub label="" playhead title="Current frame. Drag, or click to type" value={session.frame} min={0} max={duration} step={1} digits={0} perPx={0.5} onChange={(v) => session.seek(Math.round(v))} />}
        </div>
      </div>
      <div
        ref={sheetRef}
        title="Drag to move the playhead. Shift = snap to keys and shots. Double-click = fit the entire scene"
        onDoubleClick={() => view.fit()}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          session.seek(frameAt(e.clientX, e.shiftKey));
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && session.seek(frameAt(e.clientX, e.shiftKey))}
        onContextMenu={(e) => tools.menu(e, 'Work Area', [
          { label: `Start at Playhead (${session.frame})`, run: () => session.setWorkArea(session.frame, Math.max(b, session.frame + 1)) },
          { label: `End at Playhead (${session.frame})`, run: () => session.setWorkArea(Math.min(a, session.frame - 1), session.frame) },
          { label: 'This Shot', run: () => { const s = session.activeShotSpan(); if (s) session.setWorkArea(s.start, s.last); } },
          { label: 'Entire Scene', run: () => session.setWorkArea(0, duration) },
        ])}
        className="relative min-w-0 flex-1 cursor-ew-resize overflow-hidden bg-[#1C1C1C]"
      >
        <div style={{ height: STRIP }} className="absolute inset-x-0 top-0 bg-[#141414]" />
        <div style={place(session, a, b)} className="absolute inset-y-0 bg-white/[0.045]"><div style={{ height: STRIP }} className="flex items-center"><div className="h-[5px] flex-1 bg-[#59667A]" /></div></div>
        {/* Garis halus di antara angka */}
        {fine < step && <div style={{ backgroundSize: `${fine * px}px 100%`, backgroundPositionX: view.x(0) * width - 0.5 }} className="pointer-events-none absolute inset-x-0 bottom-0 h-[5px] bg-[linear-gradient(to_right,#4A4A4A_1px,transparent_1px)]" />}
        {ticks.map((f) => (
          <div key={f} style={{ ...place(session, f), top: STRIP }} className="pointer-events-none absolute bottom-0 whitespace-nowrap border-l border-[#5A5A5A] pl-[5px] pt-[4px] text-[10px] tabular-nums leading-none text-[#B0B0B0]">
            {f}
            {step >= FPS && f > 0 && <span className="ml-[5px] text-[#6C6C6C]">{f % FPS ? (f / FPS).toFixed(1) : f / FPS}s</span>}
          </div>
        ))}
        {session.simCachedUpTo > 0 && (
          <div title="The green part is cached, so it plays and scrubs without waiting" style={place(session, 0, Math.min(session.simCachedUpTo, duration))} className="absolute bottom-0 h-[2px] bg-[#5FAF5F]/80" />
        )}
        {handle(0)}
        {handle(1)}
      </div>
    </div>
  );
}

export function ShotRow() {
  const tools = useTools(), { session, stage, width, frameAt } = tools, { view } = session.timeline, { duration } = session.project;
  const menu = (cut: (typeof session.cuts)[number]): MenuList => [
    { label: 'Add Start and End Keys to Shot', run: () => { session.seek(cut.frame); session.ensureShotStartEndKeys(); } },
    { label: 'Split Shot at Playhead', run: () => session.splitShotAtPlayhead(true) },
    { label: 'Zoom to This Shot', run: () => view.show(cut.frame, cutEndFrame(session.cuts, session.cuts.indexOf(cut), duration)) },
    '-',
    { label: `Start Shot at Playhead (${session.frame})`, run: () => { session.pushUndoSnapshot(); session.moveCut(cut.id, session.frame); } },
    { label: `End Shot at Playhead (${session.frame})`, run: () => session.setCutEnd(cut.id, session.frame, true) },
    { label: 'Extend to Next Shot', run: () => session.setCutEnd(cut.id, null, true) },
    '-',
    { label: 'Delete Shot', danger: true, run: () => session.deleteCut(cut.id) },
  ];
  const real = session.cameras.find((c) => c.id === session.selectedCamera.id);
  return (
    <Row
      h={38}
      tint={TRACK.shot}
      icon={<IconMarkerCut width={13} height={13} />}
      label="Shot"
      note={session.cuts.length}
      right={<RowBtn label="+ Shot" title="New camera at the current viewport view, with a 3 second shot from the playhead" onClick={() => { stage.addShotFromView(3); tools.openTab('rig'); }} />}
      onDoubleClick={(e) => {
        const f = frameAt(e.clientX, true), next = session.cuts.find((c) => c.frame > f)?.frame ?? duration;
        if (real) return session.bindCutAtFrame(f, real.id, undefined, Math.min(f + 3 * FPS, next));
        session.seek(f);
        stage.addShotFromView(3);
      }}
    >
      {session.cuts.map((cut, i) => {
        const end = cutEndFrame(session.cuts, i, duration), len = Math.max(1, end - cut.frame);
        if (!view.sees(cut.frame, end)) return null;
        const cam = session.cameras.find((c) => c.id === cut.cameraId), title = cut.label || cam?.name || 'Shot';
        const chosen = session.selectedItem?.kind === 'cut' && session.selectedItem.cutId === cut.id;
        const now = session.exactFrame >= cut.frame && session.exactFrame < end, px = (len / view.span) * width;
        const grab = (side: 'start' | 'end') => (e: React.PointerEvent) => {
          e.stopPropagation();
          const at = side === 'start' ? cut.frame : end;
          tools.drag(e, { anchor: at, skip: [at], cursor: 'ew-resize', move: (df) => (side === 'start' ? session.moveCut(cut.id, at + df) : session.setCutEnd(cut.id, at + df)) });
        };
        return (
          <div
            key={cut.id}
            data-clip="shot"
            style={{ ...place(session, cut.frame, end), background: TRACK.shot }}
            title={`${i + 1}. ${title}\nCamera: ${cam?.name ?? '-'}\nFrame ${cut.frame} to ${end} (${(len / FPS).toFixed(1)} s)\nClick: select. Double-click: open the shot. Drag an edge: start and end. Right-click: menu`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              session.selectTimelineItem({ kind: 'cut', cutId: cut.id });
              session.selectCamera(cut.cameraId);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              session.seek(cut.frame);
              session.selectCamera(cut.cameraId);
              tools.openTab('rig');
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              session.selectTimelineItem({ kind: 'cut', cutId: cut.id });
              tools.menu(e, `Shot ${i + 1}`, menu(cut));
            }}
            className={`${CLIP} cursor-pointer flex-col !items-stretch justify-center leading-[13px] ${px < 30 ? '' : 'pl-[9px] pr-[7px]'} ${chosen ? CLIP_ON : now ? 'brightness-[1.06]' : 'brightness-[0.78] hover:brightness-100'}`}
          >
            {px < 30 ? (
              <span className="text-center text-[10px] font-medium">{i + 1}</span>
            ) : (
              <>
                <span className="flex min-w-0 gap-[6px] font-medium"><span className="shrink-0 tabular-nums text-white/60">{i + 1}</span>{px >= 60 && <span className="truncate">{title}</span>}</span>
                {px >= 60 && <span className="truncate text-[9.5px] tabular-nums text-white/55">{(len / FPS).toFixed(1)} s{cam && cut.label && cam.name !== cut.label ? ` · ${cam.name}` : ''}</span>}
              </>
            )}
            <Trim side="left" onPointerDown={grab('start')} />
            <Trim side="right" onPointerDown={grab('end')} />
          </div>
        );
      })}
    </Row>
  );
}

export function SpeedRow() {
  const { session, frameAt, openTab } = useTools();
  /** Selama diseret cuma pratinjau. Gerak dihitung ulang sekali, saat dilepas. */
  const [draft, setDraft] = useState<{ id: string; f0: number; f1: number } | null>(null);
  const add = () => session.addTimeWarpAtPlayhead(session.retimeCamerasOnWarp);
  return (
    <Row
      h={26}
      tint={TRACK.speed}
      icon={<IconSpeed width={13} height={13} />}
      title="Parts that are slowed down or sped up, with their ramps in and out"
      label="Speed"
      right={<RowBtn label="+ Slow-mo" title="Add 2 seconds of slow motion at the playhead, at quarter speed" onClick={add} />}
      onDoubleClick={(e) => { session.seek(frameAt(e.clientX, true)); add(); openTab('curve'); }}
    >
      {session.timeWarps.map((w) => {
        const now = draft?.id === w.id ? draft : w, a = now.f0 - w.rampIn, b = now.f1 + w.rampOut, len = Math.max(1, b - a);
        return (
          <Bar
            key={w.id}
            f0={a}
            f1={b}
            minPx={30}
            tint={TRACK.speed}
            on={session.selectedItem?.kind === 'warp' && session.selectedItem.warpId === w.id}
            title={`Speed ${w.rate}×, frame ${now.f0} to ${now.f1}. Drag to move, double-click to edit`}
            onClick={() => session.selectTimelineItem({ kind: 'warp', warpId: w.id })}
            onDouble={() => openTab('curve')}
            min={w.rampIn + w.rampOut + 1}
            onMove={(n) => setDraft({ id: w.id, f0: n.f0 + w.rampIn, f1: n.f1 - w.rampOut })}
            onDrop={(n) => {
              const f0 = n.f0 + w.rampIn, f1 = n.f1 - w.rampOut;
              setDraft(null);
              if (f0 !== w.f0 || f1 !== w.f1) session.updateTimeWarp(w.id, { f0, f1 }, session.retimeCamerasOnWarp);
            }}
          >
            <Fade a={w.rampIn / len} b={w.rampOut / len} />
            <span className="relative flex-1 truncate px-2 text-center">{w.rate < 1 ? `${+(1 / w.rate).toFixed(1)}× slower` : `${w.rate.toFixed(2)}×`}</span>
          </Bar>
        );
      })}
    </Row>
  );
}

export function GraphicsRow() {
  const tools = useTools(), { session, frameAt } = tools, scenes = listMotionScenes(), { lanes, hold } = useLanes(session.motionClips);
  const pick = (end: boolean): MenuList => scenes.map((s) => ({ label: s.label, meta: `${s.sec} s`, run: () => session.addMotionClip(s.id, end) }));
  return lanes.map((lane, i) => (
    <Row
      key={i}
      h={26}
      tint={TRACK.graphics}
      title="Titles, callouts, data panels and captions. Click a clip to edit it"
      icon={!i && <IconGraphic width={13} height={13} />}
      label={i ? '' : 'Graphics'}
      note={!i && session.motionClips.length ? session.motionClips.length : ''}
      right={
        !i && (
          <>
            <RowBtn label="+ End Card" title="Add a full-screen graphic at the end of the timeline" onClick={(e) => tools.menu(e, 'Full Screen at the End', pick(true))}><IconAppend width={13} height={13} /></RowBtn>
            <RowBtn label="+ Graphic" title="Add a graphic at the playhead" onClick={(e) => tools.menu(e, 'Graphic at Playhead', pick(false))} />
          </>
        )
      }
      onDoubleClick={(e) => { session.seek(frameAt(e.clientX, true)); tools.menu(e, 'Graphic at Playhead', pick(false)); }}
    >
      {lane.map((c) => {
        const full = c.mode === 'full2d', name = String(c.data?.judul ?? c.data?.isi ?? '') || c.label;
        return (
          <Bar
            key={c.id}
            f0={c.f0}
            f1={c.f1}
            tint={full ? TRACK.full : TRACK.graphics}
            on={session.selectedItem?.kind === 'motion2d' && session.selectedItem.clipId === c.id}
            title={`${c.label}: ${name}, ${((c.f1 - c.f0) / FPS).toFixed(1)} s. ${full ? 'Replaces the 3D picture' : 'Over the 3D picture'}`}
            onClick={() => session.selectTimelineItem({ kind: 'motion2d', clipId: c.id })}
            onDouble={() => session.seek(c.f0)}
            onMenu={(e) => tools.menu(e, name, [
              { label: full ? 'Show Over the 3D Picture' : 'Replace the 3D Picture', run: () => session.updateMotionClip(c.id, { mode: full ? 'overlay3d' : 'full2d' }, true) },
              { label: 'Duplicate at Playhead', run: () => session.addMotionClip(c.sceneId, false, (c.f1 - c.f0) / FPS, { ...c.data }) },
              '-',
              ...(full ? [{ label: 'Delete and Close Gap', danger: true, run: () => session.deleteMotionClip(c.id, true) }] : []),
              { label: 'Delete', danger: true, run: () => session.deleteMotionClip(c.id, false) },
            ])}
            min={6}
            // Layar penuh boleh memanjangkan film. Yang di atas gambar 3D berhenti di akhir film.
            max={full ? undefined : session.project.duration}
            hold={hold}
            onMove={(n) => session.updateMotionClip(c.id, n)}
          >
            <span className="truncate px-[9px]">{name}</span>
          </Bar>
        );
      })}
    </Row>
  ));
}

/** Kejadian dari koreografi, sebagai patokan untuk shot dan key. */
export function StoryRow() {
  const { session, width } = useTools(), { view } = session.timeline, st = session.project.aiStage;
  const events = useMemo(() => {
    const name = (id: string) => st.actors.find((a) => a.id === id)?.name ?? st.horses?.find((h) => h.id === id)?.name ?? id;
    const out: Array<{ f: number; label: string; color: string; icon: string }> = [];
    for (const k of st.keys) {
      if (k.kind === 'ragdoll') out.push({ f: k.frame, label: `${name(k.actor)} falls`, color: '#D98080', icon: '✖' });
      else if (k.kind === 'jump') out.push({ f: k.frame, label: `${name(k.actor)} jumps`, color: '#94BD7F', icon: '⤒' });
      else if (k.kind === 'horseAction') out.push({ f: k.frame, label: `${name(k.horse)}: ${k.action}`, color: '#CDA65C', icon: '♞' });
      else if (k.kind === 'mount') out.push({ f: k.frame, label: `${name(k.actor)} mounts ${name(k.horse)}`, color: '#86AFCF', icon: '↑' });
      else if (k.kind === 'dismount') out.push({ f: k.frame, label: `${name(k.actor)} dismounts`, color: '#86AFCF', icon: '↓' });
      else if (k.kind === 'sound') out.push({ f: k.frame, label: `Sound ${k.sound}`, color: '#A996CF', icon: '♪' });
    }
    for (const fx of st.fx ?? []) out.push(fx.kind === 'bullet'
      ? { f: fx.f0, label: `${name(fx.from)} shoots ${name(fx.to)}`, color: '#D9955F', icon: '✸' }
      : { f: fx.f0, label: `Door ${fx.name}`, color: '#B79C78', icon: '▭' });
    return out.sort((a, b) => a.f - b.f);
  }, [st]);
  if (!events.length) return null;
  return (
    <Row tint="#6A6A6A" icon={<IconFlag width={13} height={13} />} title="Events from the story. Click to go there" label="Events" note={events.length}>
      {events.map((ev, i) => {
        const room = i + 1 < events.length ? ((events[i + 1].f - ev.f) / view.span) * width : 999;
        if (!view.sees(ev.f, ev.f + (view.span * 160) / Math.max(1, width))) return null;
        return (
          <button
            key={`${ev.f}_${i}`}
            type="button"
            title={`${ev.label}, frame ${ev.f}`}
            onClick={() => session.seek(ev.f)}
            style={{ ...place(session, ev.f), maxWidth: Math.max(12, room - 2), borderColor: ev.color }}
            className="absolute inset-y-[3px] flex cursor-pointer items-center gap-[4px] overflow-hidden whitespace-nowrap rounded-r-[3px] border-l-[1.5px] bg-white/[0.05] pl-[4px] pr-[6px] text-[10px] text-[#C4C4C4] hover:bg-white/[0.14] hover:text-white"
          >
            <span style={{ color: ev.color }} className="shrink-0 text-[10px] leading-none">{ev.icon}</span>
            {room > 46 && <span className="truncate">{ev.label}</span>}
          </button>
        );
      })}
    </Row>
  );
}

export function DialogRow() {
  const { session, stage } = useTools(), st = session.project.aiStage;
  const lines = st.keys.filter((k) => k.kind === 'line' || k.kind === 'ragdoll');
  if (!lines.length) return null;
  return (
    <Row h={26} tint={TRACK.dialog} icon={<IconSpeech width={13} height={13} />} label="Dialog" note={lines.length} title="Lines spoken by the cast. Click to go there">
      {lines.map((k) => {
        const len = k.kind === 'line' ? lineFrames(k.text, k.voice?.duration ?? k.dur) : ragdollFrames(k);
        if (!session.timeline.view.sees(k.frame, k.frame + len)) return null;
        const who = st.actors.find((a) => a.id === k.actor)?.name ?? '', text = k.kind === 'line' ? `${who}: ${k.text}` : `${who} falls`;
        return (
          <button
            key={k.id}
            type="button"
            title={text}
            style={{ ...place(session, k.frame, k.frame + len), background: TRACK.dialog }}
            onClick={() => { session.seek(k.frame); stage.focusWorkCameraOnActor(k.actor); }}
            className={`${CLIP} min-w-[10px] cursor-pointer px-[8px] hover:brightness-110`}
          >
            <span className="truncate">{text}</span>
          </button>
        );
      })}
    </Row>
  );
}
